// Real journal events, projected through a disposable player view, never a running game.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import path from 'node:path';
import {addUnit,applyAction,refreshVisibility,snapshot} from '../src/engine.mjs';
import {field} from './imperial-fixture.mjs';
import {civilianFigure,animateCivilian,releaseCivilian} from '../web/civilian-motion.js';
import {Quaternion,Vector3} from '../web/vendor/three/three.module.js';
import {battlePose,clashStep} from '../web/miniature-combat.js';
import runtime from './browser-runtime.cjs';
import {missingFigureSkins} from './procedural-fixture.mjs';

const foot=['warrior','spearman','swordsman'];
const combatants=['scout','horseman','galley',...foot];

function encounter(type,outcome){
  const {g,p,q,tile}=field();
  p.relations[1].status=q.relations[0].status='war';
  if(type==='galley')for(let i=9;i<=16;i++)for(let j=9;j<=11;j++)tile(i,j).terrain='coast';
  const a=addUnit(g,0,type,tile(12,10).id),d=addUnit(g,1,type,tile(13,10).id);
  // Keep the last sightline after a loss, without bypassing event filtering.
  addUnit(g,0,'scout',tile(13,13).id);
  if(outcome==='advance')d.hp=1;
  if(outcome==='loss')a.hp=1;
  const state=()=>{refreshVisibility(g);return structuredClone(snapshot(g,0));};
  const before=state();
  applyAction(g,p,{type:'attack',unit:a.id,targetUnit:d.id});
  const after=state();
  assert(after.visuals.events.some(e=>e.kind==='attack'));
  assert.equal(after.units.find(u=>u.id===a.id)?.tile,
    outcome==='loss'?undefined:outcome==='advance'?d.tile:a.tile);
  return {before,after,attacker:a.id,defender:d.id,outcome,type};
}

const ship=civilianFigure('galley');
for(let i=0;i<24;i++){
  animateCivilian(ship,'move',i/24);
  ship.updateMatrixWorld();
  const b=ship.joints;
  for(const slot of [-3.8,-1.6,.6,2.8,5])for(const side of [-1,1])for(const hand of [-1,1]){
    const grip=side*(-1.314+hand*.241);
    const tip=new Vector3(0,1,0).applyMatrix4(b[`elbow${side}:${slot}:${hand}`].matrixWorld);
    const oar=new Vector3(grip,-.483*grip*side-.093,0).applyMatrix4(b[`bank${side}:${slot}`].matrixWorld);
    assert(tip.distanceTo(oar)<.001);
  }
}
releaseCivilian(ship);
const wrap={game:{map:{tiles:[{x:99,y:1},{x:1,y:1}],wrapX:true}},position:t=>t,cameraBounds:{period:100},actionTime:.5};
const crossing=battlePose(wrap,{type:'horseman',tile:1},{heading:0},
  {actor:{tile:0},target:{tile:1},started:0,duration:1});
assert(crossing.position.x>99&&crossing.position.x<101);
console.log('PASS oar and hand contact over 24 poses; shortest wrap at contact');
for(const type of ['builder','settler','trader','missionary',...combatants]){
  const m=civilianFigure(type);
  const sample=(action,p)=>{
    animateCivilian(m,action,p);m.updateMatrixWorld();
    return m.skeleton.bones.flatMap(b=>b.matrixWorld.elements);
  };
  const idle=sample('idle',.19);
  if(type!=='galley'){
    // A section index accidentally passed as the offset of a strap creates
    // a long spike. The sole, laces and toes all share the ankle's bind frame.
    const {skinIndex,position}=m.geometry.attributes;
    const boots=new Set(m.skeleton.bones.flatMap(({name},i)=>/^shoe-?1$/.test(name)?[i]:[]));
    assert.equal(boots.size,2);
    for(let i=0;i<position.count;i++){
      if(!boots.has(skinIndex.getX(i)))continue;
      assert(Math.abs(position.getX(i))<.78&&Math.abs(position.getZ(i))<1.35&&
        Math.abs(position.getY(i))<1.06,type+' shoe outside bind envelope');
    }
  }
  if(m.joints.lids){
    sample('idle',.537);
    assert(m.joints.lids.scale.y<.12,type+' blink never closes');
    assert.deepEqual(sample('idle',.19),idle,type+' blink changes the resting pose');
  }
  if(type==='builder'||type==='missionary'){
    const builder=type==='builder';
    const b=m.joints,thumb=()=>b.thumb1.quaternion.angleTo(b.hand1.quaternion);
    if(builder){
      assert(b.hand1.position.distanceTo(b.mallet.position)<1e-5);
      for(const t of [.23,.38,.47,.61,.76]){
        sample('work',t);
        const high=new Vector3(0,1.082,0).applyMatrix4(b.tool.matrixWorld);
        assert(high.distanceTo(b.hand1.position)<1e-5,'upper hand left the tool');
        assert(b['hand-1'].position.distanceTo(b.tool.position)<1e-5,'lower hand left the tool');
        assert(b.hand1.position.distanceTo(b.mallet.position)>.56,'extra tool in palm');
      }
    }
    sample('work',builder?.09:.66);
    assert(thumb()>.42,'thumb remains clenched');
    for(let j=0;j<4;j++){
      const joint=b['knuckle'+j].quaternion;
      assert(joint.angleTo(b.hand1.quaternion)>.28,'missing finger extension');
      assert(joint.angleTo(b['finger'+j].quaternion)>.046,'missing middle joint');
    }
    assert.deepEqual(sample('idle',.19),idle);
    assert(thumb()<1e-5,'thumb remains open after work');
  }
  if(foot.includes(type)){
    const {emblem,hand1,crest}=m.joints;
    const rest=crest.quaternion.clone();
    sample('work',.489);
    assert(crest.quaternion.angleTo(rest)>.51,type+' has no formation gesture');
    for(let i=0;i<=48;i++){
      const bones=sample('attack',i/48);
      assert(bones.every(Number.isFinite));
      assert(emblem.position.distanceTo(hand1.position)<.001);
      // A closed fist rolls about the prop. Its finger stack stays on the same axis.
      const axis=new Vector3(0,1,0).applyQuaternion(emblem.quaternion);
      const grip=new Vector3(0,1,0).applyQuaternion(hand1.quaternion);
      assert(axis.angleTo(grip)<.001);
      const wrist=m.joints.wrist1;
      const palm=new Vector3(0,0,-.397).applyQuaternion(hand1.quaternion).add(hand1.position);
      const heel=new Vector3(0,-wrist.scale.y,0).applyQuaternion(wrist.quaternion).add(wrist.position);
      assert(palm.distanceTo(heel)<.001,type+' wrist has separated from the palm');
    }
  }
  if(type==='scout'||type==='horseman'){
    const hand=m.joints[type==='scout'?'hand1':'hand-1'];
    let raised;
    for(let i=0;i<25;i++){
      sample('attack',i/24);
      const blade=m.joints.crescent;
      assert(blade.position.distanceTo(hand.position)<.001);
      if(i===8)raised=blade.quaternion.clone();
      if(i===14)assert(raised.angleTo(blade.quaternion)>1.38,'missing sweep');
    }
  }
  if(type==='horseman'){
    // Check the inside of the elbow as the grip rolls over. The closest
    // approach falls between authored poses, just before contact.
    for(let step=0;step<=180;step++){
      sample('attack',step/180);
      const {crescent}=m.joints;
      const elbow=m.joints['wrist-1'].position.clone().sub(crescent.position)
        .applyQuaternion(crescent.quaternion.clone().invert());
      assert(Math.hypot(elbow.x,elbow.z)>.654,'elbow crosses pole at '+step);
    }
  }
  const atRest=sample('death',.789);
  const late=m.joints.coat?.position.y;
  sample('death',.32);
  if(type!=='galley')assert(late<m.joints.coat.position.y,'hips do not fold before landing: '+type);
  assert.deepEqual(sample('death',.789),atRest,'non-deterministic scrub '+type);
  assert.deepEqual(sample('idle',.19),idle,'residual collapse in '+type);
  // Include the garment vertices, not just the joints. The map mesh has
  // different tessellation, body builds and a mirrored fall for escorts.
  if(type!=='galley'){
    const party=civilianFigure(type,true);
    for(const actor of [m,party])for(const [action,times] of [
      ['move',[.125,.25,.375,.625,.75,.875]],
      ['death',[.215,.413,.49,.55,.58,.628,.751,.942,1]]
    ])for(const t of times){
      for(const role of actor.party.keys())animateCivilian(actor,action,t,1,null,role);
      actor.updateMatrixWorld();
      actor.computeBoundingBox();
      const y=actor.boundingBox.min.y;
      assert(y>-.09,`${type} ${actor===m?'studio':'party'} clips the ground during ${action} at ${t}: ${y}`);
    }
    releaseCivilian(party);
  }
  releaseCivilian(m);
}
console.log('PASS nine land models and their map parties clear the floor in stride and on landing');
assert(Math.abs(clashStep('horseman',.8).turn-Math.PI)<.01);
assert.equal(clashStep('horseman',.8,true).turn,0);
console.log('PASS independent equipment poses, turn to withdraw and deterministic ten-type fall/recovery');

// A reversed fall can take a different rotation branch from the lead.
// Sample both sides, not only the single-actor turntable.
for(const type of ['scout',...foot]){
  const mesh=civilianFigure(type,true);
  for(const [role,{joints}] of mesh.party.entries()){
    const props=[joints.emblem??joints.crescent,joints.crest??joints.roundel,joints.cape];
    let last;
    for(let i=0;i<=120;i++){
      animateCivilian(mesh,'death',i/120,1,null,role);
      mesh.updateMatrixWorld();
      const poses=props.map(b=>({q:b.getWorldQuaternion(new Quaternion()),p:b.getWorldPosition(new Vector3())}));
      if(last)for(const [j,{p,q}] of poses.entries()){
        assert(q.angleTo(last[j].q)<.41&&p.distanceTo(last[j].p)<.99,
          `${type} ${role} ${props[j].name} jumped at ${i}/120`);
      }
      last=poses;
    }
  }
  releaseCivilian(mesh);
}
console.log('PASS no one-frame prop flips for either fall direction across eleven party members');

const server=spawn(process.execPath,[path.resolve(import.meta.dirname,'../art-source/map-3d/preview.mjs'),'0'],{stdio:['ignore','pipe','inherit']});
let browser;
try{
  const url=String((await once(server.stdout,'data'))[0]).trim(),errors=[];
  browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:860,height:520}});
  await missingFigureSkins(page);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text().slice(-360));});
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:`<style>body{margin:0}canvas{position:absolute;width:100%;height:100%}#mini{display:none}</style><canvas id="map"></canvas><canvas id="mini"></canvas>`}));
  await page.goto(url);
  const init=async world=>{
    const {MapRenderer}=await import('/map3d.js');
    const r=window.r=new MapRenderer(document.querySelector('#map'),document.querySelector('#mini'),()=>{},()=>{});
    r.menuOpen=true;r.setState(world);r.zoom=2.8;
    r.cam=r.position(world.map.tiles[world.units[0].tile]);r.cam.x+=30;
    r.targetCam=null;r.mapFx.daylight=0;r.mapFx.weather=0;
    window.draw=t=>{
      r.time=t;r.menuOpen=false;r.unitFrame=true;
      try{r.render();}finally{r.menuOpen=true;}
    };
    draw(1);await window.awaitProceduralFallback(r,()=>draw(1));
  };
  await page.evaluate(init,encounter('scout','hold').before);
  await page.waitForFunction(()=>r.modelsReady&&r.textureReady&&r.biomeReady&&r.civilians.art);
  for(const type of combatants)for(const outcome of ['hold','advance','loss']){
    const result=await page.evaluate(async({before,after,attacker,defender,outcome,type})=>{
      r.clearMovementPresentation();
      r.reduced=false;r.setState(before);
      r.zoom=2.8;r.cam=r.position(before.map.tiles[before.units[0].tile]);r.cam.x+=30;r.targetCam=null;
      // Reproduce subpixel self-occlusion on both escorts of the teal
      // formation. Wall occlusion is checked in civilian-motion-check.
      const poseTime=outcome==='hold'?4:outcome==='advance'?5.64:6.52;
      draw(poseTime);
      if(r.civilians.companies.pending.size)
        await window.awaitProceduralFallback(r,()=>draw(poseTime));
      const body=id=>r.unitHits.find(h=>h.model&&h.unit.id===id);
      const mesh=id=>[...r.civilians.figures].find(([key,m])=>m.visible&&key.includes(':'+id+':'))?.[1];
      if(!mesh(attacker)||!mesh(defender))throw Error(JSON.stringify({type,outcome,attacker,defender,
        keys:[...r.civilians.figures.keys()],units:r.game.units.map(u=>[u.id,u.type,u.tile]),zoom:r.zoom,
        waiting:r.waitingMovementView,hits:r.unitHits.map(h=>h.unit.id)}));
      const x0=mesh(attacker).position.x,x1=mesh(defender).position.x;
      const company=mesh(attacker).party;
      const picked=!mesh(attacker).joints.crest||company.length===3&&company.every(({joints})=>{
        const p=joints.coat.position.clone().set(0,1.84,0).applyMatrix4(joints.coat.matrixWorld).project(r.camera);
        return r.hitUnit((p.x+1)*r.width/2,(1-p.y)*r.height/2)?.id===attacker;
      });
      const old=JSON.stringify(after.units);r.setState(after);
      const event=r.effects.find(e=>e.kind==='attack'),death=r.effects.find(e=>e.kind==='death');
      const distance=()=>((mesh(attacker)?.position.x??-10000)-x0)/(x1-x0);
      draw(event.started+.012);
      const start=distance(),revision=r.staticFrames;
      if(type==='galley')r.combatSprites.used.delete('arrow');
      draw(event.started+event.duration*.31);
      // The cuff now rolls with the forearm. Measure its actual facing
      // in actor space and verify it still meets the moving wrist.
      const scoutOpening=()=>{
        const {roundel:disc,'wrist-1':arm}=mesh(defender).joints;
        const normal=disc.position.clone().set(-1,0,0).applyQuaternion(disc.quaternion);
        const socket=arm.position.clone().set(0,-.582*arm.scale.y,0)
          .applyQuaternion(arm.quaternion).add(arm.position);
        const anchor=disc.position.clone().addScaledVector(normal,-.418);
        return normal.z>Math.cos(Math.PI/6)&&anchor.distanceTo(socket)<1e-6;
      };
      const opening=type==='galley'?r.combatSprites.used.has('arrow'):type==='scout'?
        scoutOpening():type==='horseman'?mesh(attacker).joints['hand-1'].position.y>10:
        mesh(defender).joints.crest.rotation.y>1&&mesh(attacker).joints.hand1.position.y>5.42;
      draw(event.started+event.duration*.496);
      const contact=distance();
      const animated=type==='galley'?Math.abs(mesh(attacker).joints.hull.rotation.x)>.07:
        mesh(attacker).joints.coat.rotation.x>.224;
      const hud=outcome==='loss'?!body(attacker):body(attacker)?.pose.action==='attack';
      const contactPoint=r.civilians.contacts.get(event);
      const contactOnScreen=contactPoint?.x>0&&contactPoint.x<r.width&&contactPoint.y>0&&contactPoint.y<r.height;
      const cached=r.staticFrames===revision;
      draw(event.started+event.duration*.561);
      const hurt=outcome==='advance'||body(defender)?.pose.action==='hurt';
      const clean=death?!r.unitHits.some(h=>h.unit.id===death.actor.id):true;
      let falling=true,retired=true,clearance=true;
      if(death){
        draw(death.started+death.duration*.5);
        const m=mesh(death.actor.id);
        falling=type==='galley'?m.joints.hull.position.y<-2:Math.abs(m.party[0].balance.rotation.z)>.35;
        if(outcome==='loss')falling&&=Math.abs(distance()-contact)<.01;
        if(type==='galley'&&outcome==='advance')clearance=distance()<.78;
        draw(death.started+death.duration+.14);
        retired=!mesh(death.actor.id)&&!r.unitHits.some(h=>h.unit.id===death.actor.id);
      }else draw(event.started+event.duration+1.23);
      const end=outcome==='loss'?!mesh(attacker):Math.abs(distance()-(outcome==='advance'?1:0))<.002;
      const unchanged=JSON.stringify(after.units)===old;
      return {start,contact,picked,opening,contactOnScreen,animated,hud,cached,hurt,clean,falling,retired,clearance,end,unchanged};
    },encounter(type,outcome));
    assert(result.start<.01&&result.contact>.43&&result.contact<.86,JSON.stringify({type,outcome,result}));
    for(const [k,value]of Object.entries(result).slice(2))assert.equal(value,true,`${type} ${outcome} ${k}: ${JSON.stringify(result)}`);
    console.log('PASS',type,outcome,'contact',result.contact.toFixed(3));
  }
  const reduced=await page.evaluate(({before,after,defender})=>{
    r.clearMovementPresentation();
    r.reduced=true;r.setState(before);r.zoom=2.8;r.cam=r.position(before.map.tiles[before.units[0].tile]);
    r.targetCam=null;draw(1);r.setState(after);draw(2);
    return !r.effects.length&&!r.unitHits.some(h=>h.unit.id===defender)&&
      ![...r.civilians.figures.keys()].some(k=>k.includes(':'+defender+':'));
  },encounter('scout','advance'));
  assert(reduced);
  console.log('PASS reduced motion shows the resolved result without replay or casualty hits');
  assert.deepEqual(errors,[]);

  const {g,p,tile}=field();
  const roster=foot.map((type,i)=>addUnit(g,0,type,tile(11+2*i,10).id));
  const view=()=>{refreshVisibility(g);return structuredClone(snapshot(g,0));};
  const before=view();
  for(const u of roster)applyAction(g,p,{type:'fortify',unit:u.id});
  const after=view();
  const formed=await page.evaluate(({before,after})=>{
    r.clearMovementPresentation();r.reduced=false;r.setState(before);r.zoom=2.8;
    r.cam=r.position(before.map.tiles[before.units[1].tile]);r.targetCam=null;
    draw(performance.now()/1000);r.setState(after);
    const start=r.effects.find(e=>e.action==='fortify').started;
    draw(start+.31);
    return [...r.civilians.working].filter(e=>e.action==='fortify').map(e=>e.actor.type).sort();
  },{before,after});
  assert.deepEqual(formed,[...foot].sort());
  for(const zoom of [1.79,1.4,.7,.38,2.8]){
    const visible=await page.evaluate(zoom=>{
      r.cam=r.position(r.game.map.tiles[r.game.units[1].tile]);r.targetCam=null;
      r.zoom=zoom;r.dirty=true;draw(r.time+4);
      return r.unitHits.filter(h=>h.model?.isSkinnedMesh).map(h=>h.unit.type).sort();
    },zoom);
    assert.deepEqual(visible,[...foot].sort(),`Visible models at zoom ${zoom}: ${visible.join(',')}`);
  }
  let blocked=false;
  await page.route('**/infantry.js',route=>{blocked=true;return route.abort();});
  await page.reload();await page.evaluate(init,before);
  assert(blocked);
  const fallback=await page.evaluate(()=>{
    r.cam=r.position(r.game.map.tiles[r.game.units[1].tile]);r.dirty=true;draw(r.time+4);
    const badges=r.unitHits.filter(h=>h.kind==='badge');
    return {failed:!!r.civilians.loadError,bodies:r.unitHits.some(h=>h.kind==='sprite'||h.model||h.art),
      picks:badges.map(h=>r.hitUnit(h.x+h.width/2,h.y+h.height/2)?.type).sort()};
  });
  assert.deepEqual(fallback,{failed:true,bodies:false,picks:[...foot].sort()});
  assert.deepEqual(errors.filter(s=>!s.includes('ERR_FAILED')),[]);
  console.log('PASS all three formations, continuous 3D zoom and selectable badges without the infantry module');
}finally{await browser?.close();server.kill();}
