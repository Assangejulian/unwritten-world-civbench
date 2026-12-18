// Detached player snapshots only. Exercise both sides of the unit -> route handoff.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {addUnit,applyAction,foundCity,refreshVisibility,snapshot} from '../src/engine.mjs';
import {civilianFigure,animateCivilian,releaseCivilian,trainStride} from '../web/civilian-motion.js';
import {Vector3} from '../web/vendor/three/three.module.js';
import {field} from './imperial-fixture.mjs';
import runtime from './browser-runtime.cjs';
import {missingFigureSkins} from './procedural-fixture.mjs';

const root=path.resolve(import.meta.dirname,'..'),out=path.resolve(root,process.env.HCX_CHECK_OUTPUT||'output/playwright/wayfarers');
await mkdir(out,{recursive:true});
const types=['scout','horseman','trader','missionary','galley'];
const ground=(x,z)=>.075*z+.016*x;
for(const type of types){
  const m=civilianFigure(type);
  const b=m.joints;
  const contacts=new Set(),travel=new Map();
  const pose=(action,p)=>{
    animateCivilian(m,action,p,1,ground);
    m.updateMatrixWorld();
    assert(m.skeleton.bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)));
  };
  for(let frame=0;frame<24;frame++){
    pose('move',frame/24);
    if(b.muzzle){
      const feet=Object.entries(b).filter(([key])=>key.startsWith('foot')).map(([,joint])=>joint.position);
      const contact=feet.filter(p=>Math.abs(p.y-ground(p.x,p.z))<.05);
      if(type==='trader'){
        assert(contact.length>=2,'unplanted lead camel');
        const grip=new Vector3(0,5.884,0).applyMatrix4(b.staff.matrixWorld);
        assert(grip.distanceTo(b.hand1.position)<1e-5,'guide detached from staff');
        const axle=b.wheels.position;
        const radius=axle.y-ground(axle.x,axle.z);
        assert(Math.abs(b.wheels.rotation.x*radius-trainStride*frame/24)<1e-6,'slipping wagon wheel');
        for(const [key,joint] of Object.entries(b)){
          if(!/^(mate_)?foot/.test(key))continue;
          const p=joint.position;
          if(p.y-ground(p.x,p.z)>.03101){travel.delete(key);continue;}
          const z=p.z+frame*trainStride/24;
          if(travel.has(key))assert(Math.abs(z-travel.get(key))<1e-5,'sliding hoof '+key);
          travel.set(key,z);
        }
        const other=b.barrel.mate;
        const hooves=Object.entries(other).filter(([k])=>k.startsWith('foot')).map(([,v])=>v.position);
        assert.equal(hooves.length,4);
        assert(hooves.filter(p=>Math.abs(p.y-ground(p.x,p.z))<.05).length>=2,'unplanted companion');
        assert([...hooves,...feet].every(p=>p.y>=ground(p.x,p.z)-1e-5),'camel below slope');
        assert(b.barrel.position.x<-2&&other.barrel.position.x>2,'pack train lane separation');
        for(const [sign,animal] of [[-1,b],[1,other]]){
          const strap=b['trace'+sign];
          const point=(bone,x,y,z)=>new Vector3(x,y,z).applyMatrix4(bone.matrixWorld);
          assert(point(strap,0,0,0).distanceTo(point(b.cart,sign*1.572,.316,1.913))<1e-5);
          assert(point(strap,0,1,0).distanceTo(point(animal.saddle,sign*.079,-1.113,-1.659))<1e-5);
          for(const side of [-1,1]){
            const start=point(animal['line'+side+':0'],0,0,0);
            assert(start.distanceTo(point(animal.muzzle,side*.57,-.324,.66))<1e-5);
            const end=point(animal['line'+side+':1'],0,1,0);
            assert(end.distanceTo(point(b['hand-1'],0,0,0))<1e-5);
          }
        }
      }else{
        contacts.add(contact.length);
        assert(feet.every(p=>p.y>=ground(p.x,p.z)),'hoof below terrain');
        feet.forEach((p,i)=>{
          if(!travel.has(i))travel.set(i,[]);
          travel.get(i).push(p.z);
        });
      }
      for(const s of [-1,1]){
        const line=b[`line${s}:1`],tip=new Vector3(0,1,0).applyMatrix4(line.matrixWorld);
        assert(tip.distanceTo(b[type==='trader'?'hand-1':'hand1'].position)<1e-5);
      }
    }
    if(b.shoe1&&type!=='horseman'){
      assert([b.shoe1,b['shoe-1']].some(({position:p})=>Math.abs(p.y-ground(p.x,p.z))<.05));
    }
  }
  if(type==='horseman'){
    assert(contacts.has(0)&&contacts.has(1)&&contacts.has(2),'missing suspension, landing or push');
    for(const z of travel.values())assert(Math.max(...z)-Math.min(...z)>4,'stride too short');
  }
  pose('idle',0);
  const hip=b.coat?.position.y;
  pose('work',.61);
  if(type==='scout'){
    assert(hip-b.coat.position.y>1.9);
    assert(b['wrist-1'].position.x<b.head.position.x-.8,'elbow cuts through cowl');
    for(const action of ['idle','work','move','attack','hurt'])for(let i=0;i<=48;i++){
      pose(action,i/48);
      const wrist=b['wrist-1'],disc=b.roundel;
      const socket=new Vector3(0,-.582*wrist.scale.y,0).applyQuaternion(wrist.quaternion).add(wrist.position);
      const anchor=new Vector3(.418,0,0).applyQuaternion(disc.quaternion).add(disc.position);
      assert(anchor.distanceTo(socket)<1e-6,'roundel left the cuff');
      assert(Math.abs(disc.scale.x-.344)<1e-6);
    }
  }
  if(type==='missionary'){
    assert(b.hand1.position.y>b.head.position.y);
    assert(b['hand-1'].position.distanceTo(b['cover-1'].position)<.97);
    assert(b.thumb1.quaternion.angleTo(b.hand1.quaternion)>.7,'staff hand stays clenched');
    pose('work',.32);assert(b.page.scale.x>0);
    pose('work',.427);
    const planted=b.pilgrim.position.clone();
    for(let i=0;i<=52;i++){
      pose('work',.427+.419*i/52);
      assert(b.pilgrim.position.distanceTo(planted)<1e-6,'the released staff slid on the slope');
      const base=b.pilgrim.position;
      assert(Math.abs(base.y-ground(base.x,base.z))<1e-6,'staff above the ground');
      assert(new Vector3(0,1,0).applyQuaternion(b.pilgrim.quaternion).y>.99999,'unbalanced staff');
    }
  }
  if(type==='galley'){
    const angle=b['bank1:0.6'].quaternion.clone(),wind=b.sail.scale.z;
    pose('move',.234);
    assert(angle.angleTo(b['bank1:0.6'].quaternion)>.1&&Math.abs(wind-b.sail.scale.z)>.05);
  }
  releaseCivilian(m);
}
// A grip belongs to the oar. Its two elbow bones must end at the same sockets
// throughout the stroke, including on the smaller formation mesh.
for(const field of [false,true]){
  const boat=civilianFigure('galley',field);
  const {skinIndex,position}=boat.geometry.attributes;
  const joints=boat.joints;
  const grips=[];
  for(const [key,bank] of Object.entries(joints).filter(([name])=>name.startsWith('bank'))){
    const side=Math.sign(bank.position.x),index=boat.skeleton.bones.indexOf(bank);
    for(const sign of [-1,1]){
      const x=side*(-1.314+sign*.241);
      const palm=new Vector3(x,-.483*x*side-.093,0);
      let found=false;
      for(let i=0;i<position.count;i++){
        if(skinIndex.getX(i)!==index||position.getZ(i)<.106)continue;
        if(new Vector3().fromBufferAttribute(position,i).distanceTo(palm)<.17){found=true;break;}
      }
      assert(found,'missing palm on '+key+'/'+sign);
      grips.push({bank,palm,arm:joints['elbow'+key.slice(4)+':'+sign]});
    }
  }
  assert.equal(grips.length,20);
  for(const step of [0,.2,.43,.74,.89]){
    animateCivilian(boat,'move',step);
    boat.updateMatrixWorld();
    for(const {bank,palm,arm} of grips){
      const target=palm.clone().applyMatrix4(bank.matrixWorld);
      assert(target.distanceTo(new Vector3(0,1,0).applyMatrix4(arm.matrixWorld))<1e-5,arm.name);
    }
  }
  releaseCivilian(boat);
}
console.log('PASS slopes, planted feet and hooves, reins, crouch, page, gesture, grips, oars and wind');

const {g,p,tile,home}=field();
const dest=foundCity(g,p,addUnit(g,0,'settler',tile(9,3).id));
p.techs.push('trade');
const scout=addUnit(g,0,'scout',tile(5,3).id);
const rider=addUnit(g,0,'horseman',tile(7,3).id);
const trader=addUnit(g,0,'trader',tile(4,5).id);
trader.tradeHome=home.id;
const monk=addUnit(g,0,'missionary',tile(4,3).id);
monk.charges=1;p.religion='wisdom';
for(let i=5;i<=9;i++)tile(i,6).terrain='coast';
const boat=addUnit(g,0,'galley',tile(7,6).id);
const state=()=>{refreshVisibility(g);return structuredClone(snapshot(g,0));};
const before=state();
applyAction(g,p,{type:'fortify',unit:scout.id});
applyAction(g,p,{type:'spread',unit:monk.id,targetCity:home.id});
const sermon=state();
applyAction(g,p,{type:'trade',unit:trader.id,city:home.id,targetCity:dest.id});
const route=state();
assert.equal(route.routes[0].trader,trader.id);
assert(!route.units.some(u=>u.id===trader.id));
applyAction(g,p,{type:'move',unit:rider.id,tile:tile(8,3).id});
applyAction(g,p,{type:'move',unit:boat.id,tile:tile(8,6).id});
const moved=state();
const server=spawn(process.execPath,[path.join(root,'art-source/map-3d/preview.mjs'),'0'],{stdio:['ignore','pipe','inherit']});
let browser;
try{
  const url=String((await once(server.stdout,'data'))[0]).trim(),errors=[];
  browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  await missingFigureSkins(page);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-240));});
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:`<style>body{margin:0}canvas{position:absolute;width:100%;height:100%}#mini{display:none}</style><canvas id="map"></canvas><canvas id="mini"></canvas>`}));
  await page.goto(url);
  const init=async world=>{
    const {MapRenderer}=await import('/map3d.js');
    const r=window.r=new MapRenderer(document.querySelector('#map'),document.querySelector('#mini'),()=>{},()=>{});
    r.menuOpen=true;r.setState(world);r.zoom=2.8;r.cam=r.position(world.map.tiles[4*32+6]);
    r.targetCam=null;r.mapFx.daylight=0;r.mapFx.weather=0;
    window.draw=(time=r.time)=>{
      r.time=time;r.menuOpen=false;r.unitFrame=true;
      try{r.render();}finally{r.menuOpen=true;}
    };
    window.rigs=()=>[...r.civilians.figures.values()].filter(m=>m.visible);
    window.hits=()=>r.unitHits.filter(h=>h.kind==='sprite');
    window.rig=name=>rigs().find(m=>m.name===name);
    draw(1);await window.awaitProceduralFallback(r,()=>draw(1));
  };
  await page.evaluate(init,before);
  await page.waitForFunction(()=>r.modelsReady&&r.textureReady&&r.biomeReady&&r.civilians.art&&!r.riverlands.pending.size);
  const picks=await page.evaluate(async()=>{
    const {Vector3}=await import('/vendor/three/three.module.js');
    draw();
    const still=()=>JSON.stringify(rigs().map(m=>m.skeleton.bones.map(b=>b.matrixWorld.elements)));
    const first=still();draw(4);
    const bodies=hits().map(h=>{
      const name=h.unit.type;
      const picked=h.model.party.every(({joints})=>{
        const targets=name==='galley'?[['sail',0,-3.6,1.7]]:name==='trader'?
          [['coat',0,1.816,0],['barrel',0,0,0],['cart',0,3.9,0]]:[['coat',0,1.816,0]];
        return targets.every(([key,x,y,z])=>{
          const p=new Vector3(x,y,z).applyMatrix4(joints[key].matrixWorld).project(r.camera);
          return r.hitUnit((1+p.x)*r.width/2,(1-p.y)*r.height/2)?.id===h.unit.id;
        });
      });
      return [name,picked];
    });
    return {bodies:Object.fromEntries(bodies),badges:r.unitHits.filter(h=>h.kind==='badge').length,
      frozen:first===still(),shadows:r.unitShadows.stats.casters};
  });
  assert.deepEqual(picks.bodies,Object.fromEntries(types.map(t=>[t,true])));
  assert.equal(picks.badges,5);assert(picks.frozen);assert(picks.shadows>=8);
  await page.screenshot({path:path.join(out,'player.png')});
  console.log('PASS five selectable units, including companions, cart, animal and sail; shadow casters:',picks.shadows);
  const result=await page.evaluate(({sermon,route,moved})=>{
    r.reduced=false;r.setState(sermon);
    const work=r.effects.find(e=>e.action==='spread');
    draw(work.started+work.duration*.62);
    const b=rig('missionary').joints;
    const blessing=b.hand1.position.y>b.head.position.y&&!r.unitHits.some(h=>h.unit.type==='missionary');
    const crouch=rig('scout').joints.coat.position.y<3.4;
    draw(r.time+2);
    const retired=!rig('missionary');
    r.setState(route);draw();
    const unitCount=hits().length,noGhost=rigs().filter(m=>m.name==='trader').length===1&&
      !r.unitHits.some(h=>h.unit.type==='trader');
    const routeInfo=r.game.routes[0],start=rig('trader').position.x;
    routeInfo.step=1;draw();
    const frame=r.staticFrames;
    draw(r.time+.18);
    const rolling=rig('trader').joints.wheels.rotation.x>0&&rig('trader').position.x>start;
    const cached=r.staticFrames===frame;
    draw(r.time+.6);
    const plot=r.game.map.tiles[routeInfo.path[1]];
    plot.visible=false;draw();
    const memory=!rig('trader');plot.visible=true;
    r.setState(moved);
    const j=r.unitJourneys.get(moved.units.find(u=>u.type==='horseman').id);
    draw(j.started+j.turn+.41*j.travel);
    const riding=hits().some(h=>h.unit.type==='horseman'&&h.model&&h.pose.action==='move');
    draw(j.started+j.duration+2);
    r.zoom=1.38;r.dirty=true;draw();
    const distant=rigs().length>0&&hits().length===unitCount&&hits().every(h=>h.model?.isSkinnedMesh);
    return {blessing,crouch,retired,noGhost,rolling,cached,memory,riding,distant};
  },{sermon,route,moved});
  assert.deepEqual(result,{blessing:true,crouch:true,retired:true,noGhost:true,rolling:true,cached:true,memory:true,riding:true,distant:true});
  console.log('PASS fortify, last spread, route conversion, cart movement, static reuse, memory, mounted journey and LOD');
  assert.deepEqual(errors,[]);
  let blocked=false;
  await page.route('**/pack-train.js',r=>{blocked=true;return r.abort();});
  await page.reload();await page.evaluate(init,before);
  assert(blocked);
  const fallback=await page.evaluate(()=>{
    draw();
    const badges=r.unitHits.filter(h=>h.kind==='badge');
    return {failed:!!r.civilians.loadError,bodies:hits().length,painted:r.unitHits.some(h=>h.art),
      picks:badges.map(h=>r.hitUnit(h.x+h.width/2,h.y+h.height/2)?.type).sort()};
  });
  assert.deepEqual(fallback,{failed:true,bodies:0,painted:false,picks:[...types].sort()});
  assert.deepEqual(errors.filter(s=>!s.includes('ERR_FAILED')),[]);
  console.log('PASS missing mount module leaves five selectable badges and no painted substitutes');
}finally{await browser?.close();server.kill();}
