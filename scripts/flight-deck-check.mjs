// Isolated match. Test both placement slots, alternate headings and detail levels.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import * as E from '../src/engine.mjs';
import {isWater,TECHS,CIVICS} from '../src/rules.mjs';
import {neighbors} from '../src/world.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {listen} from '../src/environment/http.mjs';
import runtime from './browser-runtime.cjs';

const out=process.env.HCX_CHECK_OUTPUT||'output/playwright/flightdeck';
await mkdir(out,{recursive:true});
const g=E.createGame({players:2,size:'small',seed:'MORNING-WATCH',naturalWondersEnabled:false,
  playMode:'turns',autosaveEnabled:false,strategicStock:false,barbarians:false});
const p=g.players[0];
p.techs=Object.keys(TECHS);p.civics=Object.keys(CIVICS);
p.research=null;p.civic=null;
const sea=g.map.tiles.find(t=>isWater(t)&&t.col>5&&t.col<g.map.width-6&&t.row>4&&t.row<g.map.height-5&&
  !t.resource&&neighbors(g.map,t).every(isWater));
assert(sea);
const fore=E.addUnit(g,p.id,'jetfighter',sea.id);
const hull=E.addUnit(g,p.id,'aircraftcarrier',sea.id);
const aft=E.addUnit(g,p.id,'fighter',sea.id);
const escort=E.addUnit(g,p.id,'destroyer',neighbors(g.map,sea).find(t=>t.row===sea.row&&t.col>sea.col).id);
fore.carrierId=aft.carrierId=hull.id;
for(const player of g.players)assignController(player,player===p?'human':'native');
E.refreshVisibility(g);
const group={hull:hull.id,fore:fore.id,aft:aft.id,tile:sea.id};
const match=await MatchRuntime.create({players:2,size:'small',seats:[{seat:0,kind:'human'},{seat:1,kind:'native'}]});
await match.hostLoad(match.hostToken,E.serialize(g),{record:false});
const {token}=await match.reassign(match.hostToken,0,{kind:'human'},{record:false});
const host=await listen(match,{port:0});
function mapReady(mode){
  // During startup and reload the UI can still expose the lazy renderer.
  const r=window.__civ?.renderer;
  return r?.mode===mode&&r.modelsReady&&typeof r.position==='function'&&
    !r.targetCam&&!r.menuOpen&&!window.__civ.menuShown;
}
function checkBadges(ids){
  const r=window.__civ.renderer;
  const markers=ids.map(id=>{
    const hit=r.unitHits.find(h=>h.kind==='badge'&&h.unit.id===id);
    if(!hit)throw Error('Missing badge for '+id);
    const x=hit.x+hit.width/2,y=hit.y+hit.height/2;
    if(r.hitUnit(x,y,true)?.id!==id)throw Error('Wrong badge pick for '+id);
    return {x,y};
  });
  for(const [i,a] of markers.entries())for(const b of markers.slice(i+1)){
    if(Math.hypot(a.x-b.x,a.y-b.y)<33)throw Error('Overlapping flight deck markers: '+JSON.stringify(markers));
  }
}
let browser;
try{
  browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
    args:process.env.HCX_CHECK_GPU?['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu','--force_high_performance_gpu']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const data=[],errors=[];
  for(const mode of ['3d','2d']){
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(mode=>{
      localStorage.setItem('hex-civilizations-renderer',mode);
      localStorage.setItem('hex-civilizations-audio',JSON.stringify({muted:true}));
    },mode);
    await page.goto(host.url+'/?access='+token);
    await page.waitForFunction(mapReady,mode,{timeout:90000});
    // The starting settler's planning lens paints every blocked sea tile red.
    await page.keyboard.press('Escape');
    assert(await page.evaluate(()=>!__civ.selection&&!__civ.renderer.settlementLens?.size));
    await page.evaluate(({hull,tile})=>{
      const r=__civ.renderer;
      const set=r.setState.bind(r);
      r.setState=(g,...args)=>set({...g,units:g.units.map(u=>window.types?.[u.id]?{...u,type:window.types[u.id]}:u)},...args);
      const pose=r.unitPose.bind(r);
      r.unitPose=(u,t)=>u.id===hull?{...pose(u,t),heading:window.angle??0}:pose(u,t);
      r.targetCam=null;r.cam=r.position(r.game.map.tiles[tile]);
    },group);
    const pairs=[['jetfighter','fighter',0],['stealthfighter','bomber',Math.PI],['stealthbomber','stealthfighter',.48],
      ['fighter','stealthbomber',1.57],['bomber','jetfighter',-1.96]];
    for(const zoom of [4.3,1.18]){
      for(const [a,b,angle] of pairs){
        await page.evaluate(({a,b,angle,zoom,group:{fore,aft,tile}})=>{
          const r=__civ.renderer;
          window.types={[fore]:a,[aft]:b};window.angle=angle;
          r.setState(r.game);r.zoom=zoom;r.targetCam=null;r.cam=r.position(r.game.map.tiles[tile]);
          r.markCameraDirty();r.render();
        },{a,b,angle,zoom,group});
        await page.waitForFunction(({mode,group:{hull,fore,aft},a,b})=>{
          const r=__civ.renderer;
          r.render();
          return [[hull,'aircraftcarrier'],[fore,a],[aft,b]].every(([id,key])=>r.unitHits.some(h=>
            h.unit.id===id&&h.unit.type===key&&(mode==='3d'?h.model?.name===key:h.art?.frame?.resolution===(id===hull?640:320))));
        },{mode,group,a,b},{timeout:35000});
        await page.waitForTimeout(460);
        if(zoom>3){
          await page.screenshot({path:join(out,mode+'-'+a+'-'+b+'.jpg'),quality:94,
            clip:{x:442,y:163,width:396,height:306}});
        }
        const measured=await page.evaluate(async({mode,group:{hull,fore,aft}})=>{
          const r=__civ.renderer;
          const hits=[hull,fore,aft].map(id=>r.unitHits.find(h=>h.unit.id===id&&h.kind==='sprite'));
          if(mode==='2d')return hits.map(h=>{
            const a=h.art,n=a.frame.resolution;
            let x=0,y=0,best=Infinity;
            for(let k=0;k<n*n;k++)if(a.frame.alpha[k]>=225){
              const i=k%n,j=Math.floor(k/n),d=Math.hypot(i-n/2,j-n/2);
              if(d<best){x=i;y=j;best=d;}
            }
            const px=a.anchor.x+a.scaleX*(a.left+(x+.5)*a.size/n);
            const py=a.anchor.y+a.top+(y+.5)*a.size/n;
            return [h.unit.type,h.ground,h.worldDepth,n,a.scaleX,r.hitUnit(px,py,true)?.id===h.unit.id];
          });
          const T=await import('/vendor/three/three.module.js');
          const ship=hits[0].model;
          ship.updateMatrixWorld(true);
          const relative=ship.joints.root.matrixWorld.clone().invert();
          return hits.slice(1).map(({model:m})=>{
            m.updateMatrixWorld(true);
            const local=relative.clone().multiply(m.matrixWorld);
            const box=new T.Box3(),v=new T.Vector3();
            let inside=0;
            for(let i=0;i<m.geometry.attributes.position.count;i++){
              m.getVertexPosition(i,v).applyMatrix4(local);
              box.expandByPoint(v);
              // Clearance for both window balconies and the deck tug.
              if((v.x < -2.938&&v.z > -4.34&&v.z < 1.31)||
                (v.x > 3.634&&v.z > -.813&&v.z < .703&&v.y<4.315))inside++;
            }
            return {type:m.name,field:m.field,clearance:box.min.y-3.528,inside,
              roll:local.elements[1],z:[box.min.z,box.max.z],width:box.max.x-box.min.x,
              wash:m.children.some(c=>c.name==='Rotor sweep'&&c.visible)};
          });
        },{mode,group});
        if(mode==='3d'&&zoom>4&&a==='jetfighter'){
          // Magnified review crop. Keep the ordinary camera scale in the metrics.
          await page.evaluate(()=>{
            const r=__civ.renderer;
            r.zoom=9;window.angle=.24;r.markCameraDirty();r.render();
          });
          await page.waitForTimeout(650);
          await page.screenshot({path:join(out,'flight-deck.jpg'),quality:95,
            clip:{x:332,y:100,width:616,height:442}});
        }
        console.log(mode,zoom,a,b);
        data.push({mode,zoom,a,b,angle,measured});
      }
    }
    if(mode==='3d'){
      const ids=[hull.id,fore.id,aft.id,escort.id];
      await page.waitForFunction(id=>__civ.renderer.unitHits.some(h=>h.unit.id===id&&h.model),escort.id);
      for(const [yaw,pitch] of [[0,32],[.83,54],[1.5,26],[-1.57,48],[Math.PI,32]]){
        await page.evaluate(([yaw,pitch])=>{
          const r=__civ.renderer;
          window.angle=.26;r.setViewAngle(yaw,pitch);r.dirty=true;r.render();
        },[yaw,pitch]);
        await page.evaluate(checkBadges,ids);
      }
      // A fresh module graph is essential: previously decoded hulls are shared.
      await page.route(/\/companies\/(?:field\/)?aircraftcarrier\.glb$/,route=>route.abort());
      await page.reload();
      await page.waitForFunction(mapReady,mode);
      await page.evaluate(({tile})=>{
        const r=__civ.renderer;
        r.targetCam=null;r.cam=r.position(r.game.map.tiles[tile]);r.zoom=1.18;r.dirty=true;r.render();
      },group);
      await page.waitForFunction(id=>{
        const r=__civ.renderer;
        return r.civilians.companies.unavailable('aircraftcarrier')&&r.unitHits.some(h=>h.unit.id===id&&h.model);
      },escort.id);
      await page.evaluate(checkBadges,ids);
      assert(!await page.evaluate(ids=>__civ.renderer.unitHits.some(h=>h.model&&ids.includes(h.unit.id)),ids.slice(0,3)));
      console.log('PASS independent carrier, aircraft and escort badges after orbit and loss of both hull LODs');
    }
    await page.close();
  }
  await writeFile(join(out,'deck-measurements.json'),JSON.stringify(data,null,2)+'\n');
  assert.deepEqual(errors,[]);
  for(const {mode,zoom,measured} of data){
    if(mode==='2d'){
      const [ship,first,second]=measured;
      // onHit receives normalized clip-space depth (near = 0, far = 1).
      assert.equal(ship[4],first[4]);assert.equal(ship[4],second[4]);
      assert(first[2]<ship[2]&&second[2]<ship[2]);
      for(const h of measured)assert(h[5],h[0]+' visible pixel pick');
      assert((first[1].x-ship[1].x)*(second[1].x-ship[1].x)<0);
      continue;
    }
    for(const m of measured){
      assert.equal(m.field,zoom<2,m.type+' detail level');
      assert(m.clearance>.04&&m.clearance<.12,m.type+' tyre height');
      assert.equal(m.inside,0,m.type+' superstructure clearance');
      assert(Math.abs(m.roll)<1e-5,m.type+' deck roll');
      assert(!m.wash&&m.width>7.5&&m.width<11);
      assert(m.z[0]>-12.14&&m.z[1]<12.24);
    }
    assert(measured[0].z[0]>measured[1].z[1]+.6);
  }
  console.log('PASS carrier deck contact, heading, separation and painted depth');
}finally{
  await browser?.close();
  host.server.closeAllConnections();
  await new Promise(resolve=>host.server.close(resolve));
}
