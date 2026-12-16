// Sample the full breathing and stride cycles in each character's own frame.
// Measuring local Euler angles would miss stacked chest and neck rotations.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {Vector3} from '../web/vendor/three/three.module.js';
import {GLTFLoader} from '../web/vendor/three/addons/loaders/GLTFLoader.js';
import {civilianFigure,animateCivilian,releaseCivilian} from '../web/civilian-motion.js';
import {castCompany,poseCompany} from '../web/company-models.js';

const degrees=180/Math.PI,loader=new GLTFLoader();
const dir=process.env.COMPANY_OUTPUT||'web/assets/companies';
let frames=0;
function check(mesh,pose,label){
  const {head,chest,coat,pelvis}=mesh.joints;
  const axis=(bone,y,z)=>mesh.worldToLocal(bone.localToWorld(new Vector3(0,y,z)))
    .sub(mesh.worldToLocal(bone.localToWorld(new Vector3()))).normalize();
  const pitch=bone=>{
    const up=axis(bone,1,0);
    return Math.atan2(up.z,up.y)*degrees;
  };
  let workBend=0;
  const scout=mesh.name==='scout';
  for(const action of ['idle','move','work'])for(let i=0;i<24;i++){
    pose(mesh,action,i/24);
    mesh.updateMatrixWorld(true);
    const lean=pitch(chest||coat),lift=Math.asin(axis(head,0,1).y)*degrees;
    const at=label+'/'+action+'/'+i;
    frames++;
    assert(Number.isFinite(lean+lift),at);
    if(action==='work'){
      workBend=Math.max(workBend,lean);
      continue;
    }
    // The scout keeps a low running stance. The other walkers stay closer
    // to upright, even when a carry gesture rotates the shoulders.
    const maximum=action==='idle'?(scout?6:4.5):(scout?13:7.5);
    assert(lean>-2&&lean<maximum,at+' trunk pitch '+lean);
    assert(lift<9&&lift>(scout?-16:-9),at+' gaze elevation '+lift);
    if(pelvis)assert(Math.abs(pitch(pelvis))<1,at+' pitched pelvis');
  }
  assert(workBend>8,label+' flattened work gesture');
}
for(const key of ['builder','settler','missionary','scout']){
  const mesh=civilianFigure(key);
  check(mesh,animateCivilian,key);
  releaseCivilian(mesh);
}
for(const key of ['surgeon','fieldmedic','herbalist','great_person','visitor_artist','visitor_musician',
  'visitor_writer','visitor_engineer','visitor_merchant','visitor_general','visitor_scientist']){
  for(const level of ['','field']){
    const file=join(dir,level,key+'.glb'),raw=await readFile(file);
    const {scene}=await loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
    check(castCompany(key,scene.children[0]),poseCompany,file);
  }
}
console.log('PASS trunk, pelvis, gaze and work gestures across',frames,'poses');
