// Verify the baked skin sampler against Three.js' per-track interpolation.
// Installed and preview models use the browser. --legacy is for R4 checkouts.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {GLTFLoader} from '../web/vendor/three/addons/loaders/GLTFLoader.js';
import {Box3,Matrix4,Vector3} from '../web/vendor/three/three.module.js';
import {figureClips} from '../web/figure-clips.js';
import {figures,shotPoints,strikes} from '../web/figure-profiles.js';
import {cameraSource} from '../web/interview-crew.js';
import {castCompany,poseCompany,hasCompany} from '../web/company-models.js';
import {releaseCivilian} from '../web/civilian-motion.js';
import {checkPilot,pilotArgs} from './figure-pilot-check.mjs';

// Left grip x,y,z (right mirrors x) and millimetres per unit.
// Use the rig bind wrist, the mean of the first four finger joints and
// the palm normal to reconstruct the original FK grasp marker.
const palms={
  infantry:[-.12318891,-.39870049,.39275215,155.481255],
  ranger:[-.12135616,-.39982497,.39217919,175.542538],
  specops:[-.12089264,-.40019764,.39194216,169.246575],
  qin_crossbow:[-.12264325,-.39964481,.39196237,151.885364]
};
function checkGrip(m,tier){
  const [x,y,z,mm]=palms[m.name];
  const left=m.joints['DEF-handL'],right=m.joints['DEF-handR'];
  const a=new Vector3(),b=new Vector3(),marker=new Vector3(),toHand=new Matrix4();
  const {skinIndex,skinWeight,_alloy}=m.geometry.attributes;
  const fingertips=[];
  for(let i=0;i<skinIndex.count;i++){
    const bone=m.skeleton.bones[skinIndex.getX(i)];
    if(/^DEF-(?:thumb|f_\w+)03L$/.test(bone.name)&&skinWeight.getX(i)>.5&&Math.round(_alloy.getY(i)*255)===38)
      fingertips.push({i,start:new Vector3()});
  }
  assert(fingertips.length>0);
  poseCompany(m,'idle',0);m.updateMatrixWorld(true);
  marker.set(x,y,z).applyMatrix4(left.matrixWorld).applyMatrix4(toHand.copy(right.matrixWorld).invert());
  let palm=0,tip=0;
  for(let i=0;i<=240;i++){
    poseCompany(m,'attack',i/240);m.updateMatrixWorld(true);
    a.set(x,y,z).applyMatrix4(left.matrixWorld);
    b.copy(marker).applyMatrix4(right.matrixWorld);
    palm=Math.max(palm,a.distanceTo(b)*mm);
    toHand.copy(right.matrixWorld).invert().multiply(m.matrixWorld);
    for(const f of fingertips){
      m.getVertexPosition(f.i,a).applyMatrix4(toHand);
      if(i===0)f.start.copy(a);
      tip=Math.max(tip,a.distanceTo(f.start)*mm);
    }
  }
  // Relative slip in the weapon frame, not penetration depth.
  assert(palm<1&&tip<1.25,m.name+' '+tier+' support grip slipped '+palm+'/'+tip+' mm');
  console.log(m.name,tier,fingertips.length,'fingertip vertices, drift (mm) palm',palm.toFixed(3),'tip',tip.toFixed(3));
}

function checkContact(m,tier){
  // At .375 the nocked arrow is already hidden. Inspect its final
  // visible instant, or the instant of melee impact for a close strike.
  const shot=shotPoints[m.name],point=new Vector3(...(shot||m.swing?.strike||strikes[m.name]));
  poseCompany(m,'attack',shot ? .3749999 : .5);
  m.updateMatrixWorld(true);
  let distance=Infinity;
  const p=new Vector3();
  for(let i=0;i<m.geometry.attributes.position.count;i++){
    m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld);
    distance=Math.min(distance,point.distanceToSquared(p));
  }
  assert(distance<.18**2,m.name+' '+tier+' contact misses the mesh by '+Math.sqrt(distance));
  if(m.name==='zulu_impi')assert(distance<.01**2,tier+' Impi strike must track the blade tip');
  return Math.sqrt(distance);
}

const loader=new GLTFLoader();
async function read(name){
  const b=await fs.readFile(new URL('../web/assets/'+name+'.glb',import.meta.url));
  return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
}
const args=process.argv.slice(2),legacy=args.includes('--legacy');
const {keys,batch,pilot}=pilotArgs(args.filter(arg=>arg!=='--legacy'));
assert(!(legacy&&pilot));
if(!legacy)await checkPilot(keys,batch,{installed:!pilot});
const ids=legacy?(keys.length?keys:Object.keys(figures)):[];
const box=new Box3(),unit=new Vector3();
let samples=0,worst=0,models=0,normals=0,contacts=0,maxGap=0;
for(const id of ids)for(const tier of id==='herbalist'?['inspection']:['field','gallery']){
  assert(hasCompany(id));
  const {scene,animations}=await read('figures/'+tier+'/'+id);
  const source=scene.children[0];
  const {position,normal}=source.geometry.attributes;
  assert.equal(normal.count,position.count);
  for(let i=0;i<normal.count;i++){
    if(!(Math.abs(unit.fromBufferAttribute(normal,i).lengthSq()-1)<.0001))
      assert.fail(id+' '+tier+' invalid normal at vertex '+i);
  }
  normals+=normal.count;
  source.clips=figureClips(source,animations);
  if(id==='journalist'){
    const press=await read('companies/'+(tier==='field'?'field/':'')+id);
    source.cameraSource=cameraSource(press.scene.children[0]);
  }
  const actor=castCompany(id,source);
  assert(actor.joints.head,id+' lacks a portrait anchor');
  assert.equal(actor.company.style,'rigify');
  assert.equal(animations.length,7);
  models++;
  for(const {name,duration,tracks} of animations){
    const channels=tracks.map(track=>{
      const ix=track.name.lastIndexOf('.');
      const dst=actor.joints[track.name.slice(0,ix)][track.name.slice(ix+1)];
      return {dst,get:track.createInterpolant(),name:track.name};
    });
    const values=[];
    for(const t of [0,.2,.5,.8,.99]){
      poseCompany(actor,name,t);
      actor.updateMatrixWorld(true);actor.skeleton.update();
      assert(actor.skeleton.boneMatrices.every(Number.isFinite));
      assert.equal(actor.scale.x,-1);
      samples++;
      for(const channel of channels){
        const reference=channel.get.evaluate(t*duration);
        channel.dst.toArray(values);
        const sign=reference.length===4&&reference.reduce((s,x,i)=>s+x*values[i],0)<0?-1:1;
        for(let i=0;i<reference.length;i++){
          const error=Math.abs(values[i]-sign*reference[i]);
          if(error>worst)worst=error;
          if(!(error<.0001))assert.fail([tier,id,name,t,channel.name,error].join(' '));
        }
      }
      if(actor.operator){
        assert.equal(actor.operator.joints.root_B,undefined);
        assert(actor.operator.joints.press);
        assert.equal(actor.operator.scale.x,-1);
        if(name!=='death'&&name!=='hurt'){
          const bounds=box.setFromObject(actor,true);
          assert(bounds.min.y>-.05&&bounds.min.y<.06,JSON.stringify([tier,id,name,t,bounds.min.y]));
        }
      }
    }
  }
  poseCompany(actor,'move',.3,.4);
  poseCompany(actor,'attack',.4,1,true);
  actor.updateMatrixWorld(true);actor.skeleton.update();
  const first=actor.skeleton.boneMatrices.slice();
  poseCompany(actor,'death',.8);
  poseCompany(actor,'idle',.18);
  actor.updateMatrixWorld(true);actor.skeleton.update();
  assert.deepEqual(actor.skeleton.boneMatrices,first,id+' must reset to the reduced pose');
  if(palms[id])checkGrip(actor,tier);
  if(shotPoints[id]||strikes[id]||actor.swing?.strike){
    contacts++;
    maxGap=Math.max(maxGap,checkContact(actor,tier));
  }
  releaseCivilian(actor);
}
if(contacts)console.log('PASS',contacts,'contact points, max nearest-vertex distance',maxGap.toFixed(4));
if(models)console.log('PASS',models,'models,',normals,'normals,',samples,'poses, max channel error',worst);
