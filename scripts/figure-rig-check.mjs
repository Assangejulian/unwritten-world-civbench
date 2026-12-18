// In-memory local-transform tests only. No geometry or animations are
// written to disk, mounted as game assets or displayed as captured motion.
import assert from 'node:assert/strict';
import * as T from '../web/vendor/three/three.module.js';
import {castCompany,hasCompany,poseCompany} from '../web/company-models.js';
import {rigSource} from '../web/figure-rig.js';
import {attackTiming} from '../web/unit-combat.js';
import {releaseCivilian} from '../web/civilian-motion.js';
import {plantInterview} from '../web/interview-crew.js';

const near=(a,b)=>assert(Math.abs(a-b)<1e-5,a+' != '+b);
const scene=new T.Group(),armature=new T.Group(),model=new T.Group();
scene.add(model,armature);
armature.userData.schemaVersion=5;
armature.userData.strideMeters=1.28;
armature.userData.events={attack:{releasePhase:.23,impactPhase:.64,weaponTipBone:'tip.R'}};
const names=['root','DEF-spine','DEF-spine001','DEF-thighR','DEF-footR','DEF-handR','socket_R','tipR','DEF-spine006'];
const bones=names.map(name=>Object.assign(new T.Bone(),{name}));
const [root,hip,torso,thigh,foot,palm,socket,tip,head]=bones;
armature.add(root);root.add(hip);hip.add(torso,thigh);thigh.add(foot);
torso.add(head,palm);palm.add(socket);socket.add(tip);
head.position.y=1;tip.position.z=1;armature.scale.setScalar(2);
scene.updateMatrixWorld(true);
const skin=new T.Skeleton(bones),map=new T.Texture();
for(let i=0;i<2;i++){
  const g=new T.BoxGeometry();
  const size=g.attributes.position.count;
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(4*size),4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(new Float32Array(4*size).map((_,i)=>i%4===0?1:0),4));
  const mesh=new T.SkinnedMesh(g,new T.MeshStandardMaterial({map}));
  mesh.bind(skin,new T.Matrix4());model.add(mesh);
}
const names7=['idle','move','attack','work','hurt','death','turn'];
const translation=(joint,amplitude)=>new T.VectorKeyframeTrack(joint.name+'.position',[0,1],[0,0,0,amplitude,0,0]);
const rotation=(joint,axis)=>new T.QuaternionKeyframeTrack(joint.name+'.quaternion',[0,1],[0,0,0,1,...axis,0]);
const clips=names7.map((name,i)=>new T.AnimationClip(name,1,[
  translation(root,i),translation(hip,i),rotation(thigh,[1,0,0]),rotation(torso,[0,1,0])
]));
const source=rigSource({scene,animations:clips});
near(source.stride,2.56);
const actor=castCompany('infantry',source);
const other=castCompany('infantry',source);
const j=actor.joints;
assert.equal(actor.schemaVersion,5);
assert.equal(j.head.parent,j['DEF-spine001']);
assert.equal(j.tipR.parent,j.socket_R);
assert.equal(actor.parts.length,2);
assert(actor.parts.every(p=>p.skeleton===actor.skeleton&&p.material.map===map));
assert.notEqual(actor.skeleton,other.skeleton);
assert.notEqual(actor.parts[0].material,other.parts[0].material);
assert.equal(actor.parts[0].geometry,other.parts[0].geometry);
assert.equal(actor.events.attack.weaponTipBone,'tipR');
const timing=attackTiming('infantry','bullet',actor.events.attack);
near(timing.release,.23);near(timing.impact,.64);near(timing.flight,.41);
near(attackTiming('hatamoto_samurai','melee',actor.events.attack).impact,.64);
const run=(name,t,now,stride=null)=>poseCompany(actor,name,t,1,false,stride,0,now);
run('attack',.29,undefined,.2);
near(j.root.position.x,.2);near(j['DEF-spine'].position.x,.2);
const axis=node=>2*Math.acos(node.quaternion.w)/Math.PI;
near(axis(j['DEF-thighR']),.2);near(axis(j['DEF-spine001']),.29);
// Through impact the lower body must plant instead of following travel.
run('attack',.7,undefined,.2);
near(j.root.position.x,1.4);near(j['DEF-spine'].position.x,1.4);
near(axis(j['DEF-thighR']),.7);near(axis(j['DEF-spine001']),.7);
near(other.joints.root.position.x,0);
run('idle',0);
for(const [i,name] of names7.entries()){
  const prev=j.root.position.x;
  run(name,.5,i);near(j.root.position.x,prev);
  const ramp=[.14,.096,.082,.14,.043,.068,.032][i];
  run(name,.5,i+ramp*.5);near(j.root.position.x,(prev+i*.5)*.5);
  run(name,.5,i+.14);near(j.root.position.x,i*.5);
}
run('move',.25,7);
run('move',.25,7.045);
const mid=j.root.position.x;
run('hurt',.51,7.045);near(j.root.position.x,mid);
poseCompany(actor,'death',.9,1,true);near(j.root.position.x,0);
actor.ghostOpacity(.38);assert(actor.parts.every(p=>p.material.opacity===.38));
assert(other.parts.every(p=>p.material.opacity===1));
assert.equal(actor.scale.x,1);
const rest=castCompany('roman_legion',rigSource({scene,animations:[]}));
rest.updateMatrixWorld(true);const matrices=rest.skeleton.bones.map(b=>b.matrixWorld.clone());
for(const action of names7){
  poseCompany(rest,action,.68);rest.updateMatrixWorld(true);
  assert(rest.skeleton.bones.every((b,i)=>b.matrixWorld.equals(matrices[i])));
}
assert.equal(Object.keys(rest.clips).length,0);
// Reuse the in-memory transform fixture as two independent skins. No
// recording is created or mounted for any pilot asset.
const crew=castCompany('journalist',{...source,operatorSource:source});
const camera=crew.operator;
assert.equal(camera.name,'journalist_operator');
assert.equal(camera.parent,crew);
assert.equal(crew.formation[0],camera);
assert.notEqual(camera.joints.root,crew.joints.root);
assert.notEqual(camera.skeleton,crew.skeleton);
assert.notEqual(camera.parts[0].material,crew.parts[0].material);
assert.equal(camera.parts[0].geometry,crew.parts[0].geometry);
assert(hasCompany('journalist_operator'));
for(const [i,action] of names7.entries()){
  for(const offset of [0,.07,.14]){
    poseCompany(crew,action,.57,1,false,.24,.13,i+offset);
    crew.updateMatrixWorld(true);
    crew.traverse(node=>assert(node.matrixWorld.determinant()>0));
    near(crew.joints.root.position.x,camera.joints.root.position.x);
    near(axis(crew.joints['DEF-thighR']),axis(camera.joints['DEF-thighR']));
    near(axis(crew.joints['DEF-spine001']),axis(camera.joints['DEF-spine001']));
    assert.equal(camera.lastClip,camera.clips[action]);
    assert.equal(crew.lastClip,crew.clips[action]);
  }
}
const ground={surfaceHeight:(x,z)=>x*.31-z*.22,tileAtWorld:()=>({visible:true})};
crew.scale.setScalar(1.68);crew.rotation.y=-.779;
crew.position.set(7,ground.surfaceHeight(7,9),9);
plantInterview(crew,ground,7,9,crew.position.y,crew.scale.x);
for(const person of [crew.reporter,camera]){
  const p=person.getWorldPosition(new T.Vector3());
  near(p.y,ground.surfaceHeight(p.x,p.z));
}
crew.ghostOpacity(.26);
for(const person of [crew,camera])assert(person.parts.every(p=>p.material.transparent&&p.material.opacity===.26));
let disposed=0;
const resources=[crew,camera].flatMap(person=>[person.skeleton,...person.parts.map(p=>p.material)]);
for(const resource of resources){
  const dispose=resource.dispose.bind(resource);
  resource.dispose=()=>{disposed++;dispose();};
}
releaseCivilian(crew);
assert.equal(disposed,resources.length);
console.log('PASS interview pair, two skins, independent playback, shared clock, fades, terrain and cleanup');
for(const m of [rest,actor,other])releaseCivilian(m);
const worker=castCompany('builder',source);
assert.equal(worker.schemaVersion,5);
releaseCivilian(worker);
assert.throws(()=>castCompany('horseman',source),/Unknown figure role/);
armature.scale.x=-1;
assert.throws(()=>rigSource({scene,animations:[]}),/Reflected/);
console.log('PASS local transforms, two primitives, isolated skeletons, PBR, bind pose, event metadata, lower body mask and per-action fades');
