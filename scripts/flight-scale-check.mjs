// Render real assets and pick targets against an isolated map. No live match or autosave.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import runtime from './browser-runtime.cjs';
import {field} from './imperial-fixture.mjs';
import {addUnit,refreshVisibility,snapshot} from '../src/engine.mjs';

const out=path.resolve(process.env.HCX_CHECK_OUTPUT||'output/playwright/flight-scale');
await mkdir(out,{recursive:true});
const {g,tile,home}=field();
for(const t of g.map.tiles)if(t.row<10)t.terrain='coast';
const unit=(type,x,y)=>addUnit(g,0,type,tile(x,y).id);
const ship=unit('aircraftcarrier',14,8);
for(const type of ['fighter','stealthbomber'])unit(type,14,8).carrierId=ship.id;
const reserve=unit('aircraftcarrier',17,8);
for(const type of ['bomber','jetfighter','fighter','jetfighter','fighter'])unit(type,17,8).carrierId=reserve.id;
for(const [i,type] of ['galley','frigate','destroyer','missilecruiser','assaultship','battleship'].entries())unit(type,12+i,6);
for(const [i,type] of ['drone','observationdrone','swarmdrone','fighter','bomber'].entries())unit(type,13+i,14);
home.buildings.push('airport','hangar','terminal');
for(const [i,type] of ['fighter','jetfighter','stealthfighter','bomber','stealthbomber'].entries()){
  const t=tile(11+i*2,11);
  t.district={item:'airport',city:home.id,kind:'district'};
  t.owner=0;
  unit(type,11+i*2,11);
}
for(let i=0;i<7;i++)unit('bomber',11,11);
refreshVisibility(g);
const world=snapshot(g,-1);
for(const [i,key] of ['airport','hangar','terminal'].entries())world.map.tiles[32*11+13+2*i].district.stage=key;
const server=spawn(process.execPath,['art-source/map-3d/preview.mjs','0'],{stdio:['ignore','pipe','inherit']});
let browser;
try{
  const url=String((await once(server.stdout,'data'))[0]).trim(),errors=[];
  const flags=process.env.HCX_CHECK_GPU?['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu']:['--use-angle=swiftshader','--enable-unsafe-swiftshader'];
  browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),args:flags});
  for(const mode of ['3d','2d']){
    const page=await browser.newPage({viewport:{width:1440,height:1000}});
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
    await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}canvas{position:absolute;width:100%;height:100%}#mini{display:none}</style><canvas id="map"></canvas><canvas id="mini"></canvas>'}));
    await page.goto(url);
    await page.evaluate(async ({mode,world})=>{
      const {MapRenderer}=await import('/map'+mode+'.js');
      window.r=new MapRenderer(document.querySelector('#map'),document.querySelector('#mini'),()=>{},()=>{});
      r.menuOpen=true;r.mapFx.daylight=0;r.mapFx.weather=0;r.setState(world);r.showUnitNames=false;
      for(const u of world.units)r.unitFacings.set(u.id,-.16);
      window.draw=zoom=>{
        r.cam=r.position(r.game.map.tiles[32*10+15]);r.targetCam=null;r.zoom=zoom;r.time=3.62;
        r.menuOpen=false;r.unitFrame=true;r.dirty=true;
        try{r.render();}finally{r.menuOpen=true;}
      };
      window.measure=()=>r.unitHits.filter(h=>h.kind==='sprite').map(h=>{
        const m=h.model,b=r.unitBadges.find(v=>v.unit.id===h.unit.id);
        // A circular bound covers every heading including turns at the seam.
        let radius=0;
        if(m?.name==='aircraftcarrier'){
          const points=m.geometry.attributes.position;
          for(let i=0;i<points.count;i++)radius=Math.max(radius,Math.hypot(points.getX(i),points.getZ(i))*m.scale.y);
        }
        return {type:h.unit.type,id:h.unit.id,tile:h.unit.tile,host:h.unit.carrierId,
          span:m?(m.company?.width??20.933)*m.scale.y:0,resting:h.art?.size,
          count:r.parkedCounts.get(h.unit.id),radius,
          picked:b&&r.hitUnit(b.x,b.y)?.id===h.unit.id};
      });
    },{mode,world});
    for(const zoom of mode==='3d'?[1.98,.65]:[1.98]){
      // The small test board cannot reach 0.65 at full window width.
      if(zoom===.65)await page.setViewportSize({width:1240,height:850});
      for(let i=0;i<3;i++){
        await page.evaluate(z=>draw(z),zoom);
        await page.waitForFunction(()=>r.biomeReady&&r.textureReady&&r.modelsReady&&!r.civilians?.companies?.pending.size&&!r.riverlands?.pending.size);
        await page.waitForTimeout(230);
      }
      assert(Math.abs(await page.evaluate(()=>r.zoom)-zoom)<.001,'Unexpected camera clamp');
      const hits=await page.evaluate(()=>measure());
      await page.screenshot({path:path.join(out,mode+'-'+zoom+'.png')});
      const onDeck=hits.filter(h=>h.host===ship.id),landed=hits.filter(h=>h.tile>=352&&h.tile<384);
      assert.equal(onDeck.length,2);
      assert.equal(landed.length,5);
      assert.equal(hits.find(h=>h.host===reserve.id)?.count,5);
      assert.equal(landed.find(h=>h.type==='fighter')?.count,8);
      for(const h of [...onDeck,...landed])assert(h.picked,h.type+' badge');
      if(mode==='3d'){
        const span=type=>hits.find(h=>h.type===type&&!h.host&&!landed.includes(h)).span;
        for(const group of [['galley','frigate','destroyer','missilecruiser','assaultship','battleship','aircraftcarrier'],['drone','swarmdrone','fighter','bomber']]){
          for(let i=1;i<group.length;i++)assert(span(group[i])>span(group[i-1]),group[i]);
        }
        const hull=hits.find(h=>h.id===ship.id);
        assert(hull.radius>0&&hull.radius<35*Math.sqrt(3)/2,'Deck corners clear adjacent tiles');
        for(const h of onDeck)assert(h.span>16&&h.span<23,h.type);
        for(const h of landed)assert(h.span>=20&&h.span<30,h.type);
        assert(landed[0].span<=span('fighter')&&landed[0].span>onDeck[0].span);
        console.log('Zoom',zoom,'hull radius',hull.radius.toFixed(3),'airfield spans',landed.map(h=>h.span.toFixed(1)));
      }else{
        for(const h of [...onDeck,...landed])assert(h.resting>0,h.type+' sprite');
        assert(landed.find(h=>h.type==='fighter').resting<landed.find(h=>h.type==='bomber').resting);
      }
    }
    if(mode==='3d'){
      // Close-up plate and three consecutive real rendered sockets.
      await page.setViewportSize({width:1460,height:730});
      await page.evaluate(()=>{
        r.cam=r.position(r.game.map.tiles[32*11+15]);r.targetCam=null;
        r.zoom=4.5;r.time=4;r.menuOpen=false;r.unitFrame=true;r.dirty=true;
        try{r.render();}finally{r.menuOpen=true;}
      });
      await page.waitForTimeout(250);
      await page.evaluate(()=>{
        r.menuOpen=false;r.unitFrame=true;r.dirty=true;
        try{r.render();}finally{r.menuOpen=true;}
      });
      await page.waitForTimeout(200);
      await page.screenshot({path:path.join(out,'military-airports.png')});
      const result=await page.evaluate(()=>{
        Object.defineProperty(r,'actionTime',{value:0,writable:true});
        const layer=r.civilians.companies,from=32*11+13,to=32*11+15;
        const stages=['airport','hangar','terminal'].map((key,i)=>
          r.riverlands.sites.get(key)?.some(s=>s.id===from+2*i)??false);
        const u={...r.game.units.find(v=>v.tile===from&&v.type==='jetfighter')};
        const src=r.position(r.game.map.tiles[from]),dst=r.position(r.game.map.tiles[to]);
        const place=(ground,stage)=>{
          const pose={position:ground,stage,heading:0,phase:0,weight:stage==='move'?1:0};
          const {mesh}=layer.place(u,pose,r.projectGround(ground.x,ground.y),'idle',0,null,null,false,1,false,null,null,
            {ground,altitude:stage==='move'?48:0});
          return {span:mesh.scale.y*mesh.company.width,height:mesh.position.y,x:mesh.position.x,z:mesh.position.z};
        };
        const socket=place(src,'idle');
        const drone=r.game.units.find(v=>v.type==='drone');
        const {mesh:airframe}=layer.place({...drone,tile:from},{position:src,stage:'idle',heading:0,phase:0,weight:0},
          r.projectGround(src.x,src.y),'idle',0,null,null,false,1,false,null,null,{ground:src,altitude:64});
        const patrolHeight=airframe.position.y-socket.height;
        const droneAtSocket=airframe.position.x===socket.x&&airframe.position.z===socket.z;
        u.activity={action:{type:'rebase'},from,to,started:0,ends:2};
        const legs=[0,.05,.12,.25,.5,.75,.88,.95,1].map(f=>{
          r.actionTime=f*2;
          return place({x:src.x+(dst.x-src.x)*f,y:src.y+(dst.y-src.y)*f},'move');
        });
        delete u.activity;
        const landing=place(dst,'idle');
        const city=r.game.map.tiles.find(t=>t.cityId!=null),position=r.position(city);
        const first=place(position,'idle');
        r.actionTime+=2;
        const second=place(position,'idle');
        r.reduced=true;
        const still=place(position,'idle');
        r.actionTime+=2;
        const frozen=place(position,'idle');
        return {stages,socket,legs,landing,first,second,still,frozen,cityRoof:r.heightAt(city)+47,patrolHeight,droneAtSocket};
      });
      assert(result.stages.every(Boolean),'Three distinct military airfields');
      assert(result.droneAtSocket&&result.patrolHeight>0,'Drone hovers above its runway station');
      assert.deepEqual(result.legs[0],result.socket);
      assert.deepEqual(result.legs.at(-1),result.landing);
      for(const key of ['height','span']){
        assert(result.legs[0][key]<result.legs[1][key]&&result.legs[1][key]<result.legs[4][key],key);
        assert(result.legs[4][key]>result.legs[7][key]&&result.legs[7][key]>result.legs[8][key],key);
      }
      assert(result.first.height>result.cityRoof);
      assert.notEqual(result.first.x,result.second.x);
      assert.deepEqual(result.still,result.frozen);
      console.log('PASS airport stages, approach sockets, city clearance and reduced motion');
    }
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS fleet hierarchy, deck targets, airfield span and parked counts');
}finally{await browser?.close();server.kill();}
