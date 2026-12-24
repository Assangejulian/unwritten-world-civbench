// Exercise both detail levels through the real map, including a blocked asset and seat fog.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import {companies} from '../web/company-catalog.js';
import {addUnit,refreshVisibility,snapshot,restore,serialize} from '../src/engine.mjs';
import {field} from './imperial-fixture.mjs';
import runtime from './browser-runtime.cjs';
const root=path.resolve(import.meta.dirname,'..'),dir=path.resolve(root,process.env.HCX_CHECK_OUTPUT||'output/playwright/company-map');
await fs.mkdir(dir,{recursive:true});
const server=spawn(process.execPath,[path.join(root,'art-source/map-3d/preview.mjs'),'0'],{stdio:['ignore','pipe','inherit']});
let browser;
try{
  const url=String((await once(server.stdout,'data'))[0]).trim();
  browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1120,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))errors.push(m.text().slice(0,240));});
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}canvas{position:absolute;width:100%;height:100%}#mini{display:none}</style><canvas id="map"></canvas><canvas id="mini"></canvas>'}));
  await page.goto(url);
  await page.evaluate(async()=>{
    const {MapRenderer}=await import('/map3d.js');
    window.r=new MapRenderer(document.querySelector('#map'),document.querySelector('#mini'),()=>{},()=>{});
    r.menuOpen=true;r.mapFx.daylight=0;r.mapFx.weather=0;
    window.draw=zoom=>{
      r.cam=r.position(r.game.map.tiles[32*10+15]);r.targetCam=null;r.zoom=zoom;r.time=3.62;
      r.menuOpen=false;r.unitFrame=true;r.dirty=true;
      try{r.render();}finally{r.menuOpen=true;}
      return r.unitHits.filter(h=>h.kind==='sprite').map(h=>({id:h.unit.id,type:h.unit.type,field:h.model?.field,paint:!!h.art,mesh:!!h.model}));
    };
  });
  const roster=Object.keys(companies);
  const reports=[];
  for(let i=0;i<roster.length;i+=12){
    const group=roster.slice(i,i+12);
    const {g,tile}=field();
    for(const [n,key] of group.entries()){
      const t=tile(13+n%4,8+2*Math.floor(n/4));
      if(companies[key].family==='fleet')t.terrain='coast';
      const unit=addUnit(g,0,key,t.id);
      if(key==='envoy')unit.envoy={target:1,capital:g.cities.find(c=>c.owner===1).id,protected:true,state:'travelling'};
    }
    refreshVisibility(g);
    const world=snapshot(g,0);
    if(i===0)assert.equal(restore(serialize(g)).units.length,g.units.length);
    await page.evaluate(world=>{r.clearMovementPresentation();r.setState(world);draw(2.8);},world);
    for(const zoom of [2.8,1.04,.48,1.51,2.8]){
      await page.evaluate(z=>draw(z),zoom);
      await page.waitForFunction(()=>!r.civilians.companies.pending.size&&r.biomeReady&&r.textureReady&&r.modelsReady);
      const hits=await page.evaluate(z=>draw(z),zoom);
      assert.deepEqual(hits.filter(h=>h.mesh&&!h.paint).map(h=>h.type).sort(),[...group].sort(),JSON.stringify({i,zoom,hits,errors}));
      assert(hits.every(h=>h.field===(zoom<1.62)));
    }
    if(i===0){
      const detail=await page.evaluate(()=>{
        r.setMapFx('detail',0,false);const lite=draw(2.8);
        r.setMapFx('detail',2,false);const full=draw(1.85);
        r.setMapFx('detail',1,false);const medium=draw(1.85);
        draw(2.8);
        const sprites=performance.getEntriesByType('resource').filter(x=>/\/unit-(extra-)?atlas\.png/.test(x.name));
        return [lite.length, lite.every(h=>h.mesh&&h.field),full.every(h=>h.mesh&&!h.field),
          medium.every(h=>h.mesh&&h.field),sprites.length];
      });
      assert.deepEqual(detail,[group.length,true,true,true,0]);
      const check=await page.evaluate(()=>{
        const h=r.unitHits.find(hit=>hit.model),tile=r.game.map.tiles[h.unit.tile];
        const pick=r.hitUnit.bind(r);
        let ok=false;
        for(let y=h.y;y<h.y+h.height&&!ok;y+=3)for(let x=h.x;x<h.x+h.width&&!ok;x+=3)ok=pick(x,y)?.id===h.unit.id;
        tile.visible=false;const memory=!draw(1.2).some(v=>v.id===h.unit.id);
        tile.visible=true;tile.hidden=true;const hidden=!draw(2.8).some(v=>v.id===h.unit.id);
        tile.hidden=false;r.reduced=true;const still=draw(2.8).every(v=>v.mesh);
        const paused=r.unitHits.find(hit=>hit.unit.type==='herbalist')?.model;
        const joints=paused?.joints;
        // The old procedural thigh angle was a proxy for a posed actor.
        // Check the restored Rigify feet in world space and sample its actual chest.
        const ankle=side=>joints['DEF-foot'+side].getWorldPosition(paused.position.clone()).y;
        const planted=paused?.schemaVersion===5&&paused.lastClip===paused.clips.idle&&
          ['L','R'].every(side=>Math.abs(ankle(side)-paused.position.y)<.7*paused.scale.y)&&
          Math.abs(ankle('L')-ankle('R'))<.1*paused.scale.y;
        const chest=joints['DEF-spine003'],frozen=chest.quaternion.clone();
        draw(2.8);
        const stable=chest.quaternion.equals(frozen);
        r.reduced=false;draw(2.8);
        return {ok,memory,hidden,still,planted,stable};
      });
      assert.deepEqual(check,{ok:true,memory:true,hidden:true,still:true,planted:true,stable:true});
    }
    await page.screenshot({path:path.join(dir,'map-'+i+'.jpg'),quality:89});
    if(i===0){
      const close=await page.evaluate(()=>{draw(5.2);return {zoom:r.zoom,visible:r.unitHits.filter(h=>h.model).length};});
      assert(close.zoom===5.2&&close.visible>=2);
      await page.screenshot({path:path.join(dir,'close.jpg'),quality:91});
      const night=await page.evaluate(()=>{
        r.setMapFx('daylight',2,false);draw(5.2);
        return r.sky.state.value.y;
      });
      assert(night>.9);
      await page.screenshot({path:path.join(dir,'night.jpg'),quality:91});
      await page.evaluate(()=>{r.setMapFx('daylight',0,false);draw(5.2);});
      const transit=await page.evaluate(async()=>{
        const u=r.game.units[0],t=r.game.map.tiles[u.tile],ground=t.terrain;
        t.terrain='coast';draw(1.1);
        while(r.civilians.companies.pending.size)await new Promise(resolve=>setTimeout(resolve,30));
        draw(1.1);
        const transport=r.unitHits.find(h=>h.unit.id===u.id&&h.model);
        t.terrain=ground;draw(1.1);
        return [transport?.model.name,transport?.pose.transport,r.unitHits.find(h=>h.unit.id===u.id&&h.model)?.model.name];
      });
      assert.deepEqual(transit,['passage-wood','wood',group[0]]);
    }
    if(group.includes('giantdeathrobot')){
      const jump=await page.evaluate(()=>{
        const actor=()=>r.unitHits.find(h=>h.unit.type==='giantdeathrobot')?.model;
        const ground=actor().position.y,original=r.unitPose;
        r.unitPose=function(u){const pose=original.call(this,u);return u.type==='giantdeathrobot'?{...pose,jumpProgress:.5}:pose;};
        draw(2.8);const lifted=actor()?.position.y;
        r.unitPose=original;draw(2.8);
        return lifted>ground+1&&Math.abs(actor().position.y-ground)<.01;
      });
      assert(jump,'The flight arc must preserve the 3D actor');
    }
    if(group.includes('tank')){
      const cargo=await page.evaluate(async()=>{
        const u=r.game.units.find(v=>v.type==='tank'),t=r.game.map.tiles[u.tile],terrain=t.terrain;
        t.terrain='coast';draw(2.8);
        while(r.civilians.companies.pending.size)await new Promise(resolve=>setTimeout(resolve,30));
        draw(2.8);
        const ship=r.unitHits.find(v=>v.unit.id===u.id)?.model?.name;
        t.terrain=terrain;draw(2.8);
        return ship;
      });
      assert.equal(cargo,'passage-cargo');
    }
    reports.push(group);console.log('PASS',i,group.length);
  }
  assert.deepEqual(errors,[]);
  await fs.writeFile(path.join(dir,'checked.json'),JSON.stringify(reports,null,2));
}finally{await browser?.close();server.kill();}
