// Deterministic checks for motion resolution and field model simplification.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {boardView,cameraPan,projectBoard} from '../web/world-camera.js';
import {motionBudget} from '../web/frame-pacing.js';
import {formationIndices} from '../web/formation-detail.js';
import {MAP_FX_DEFAULTS,validEffect} from '../web/map-effects.js';

assert.equal(MAP_FX_DEFAULTS.panScale,3);
for(const value of [0,1,2,3])assert(validEffect('panScale',value));
assert(!validEffect('panScale',4));
assert(!validEffect('detail',3));
const state={};
let time=0;
function advance(interval,n,moving=true){
  return Array.from({length:n},()=>motionBudget(state,time+=interval,moving));
}
assert(advance(1/60,90).every(x=>x===0));
advance(.13,1);
assert(advance(1/60,45).every(x=>x===0),'A single stall must not lower quality');
advance(.5,1,false);
assert.equal(advance(1/30,12).at(-1),1);
assert.equal(advance(1/30,15).at(-1),2);
assert(advance(1/30,100).every(x=>x===2),'Stable slow motion must not reallocate the drawing buffer');
assert.equal(advance(.1,6,false).at(-1),0,'Restore native pixels when idle');
assert.equal(advance(.1,1)[0],2,'Resume with the learned budget');
assert.equal(advance(.012,410).at(-1),0,'Recover quality after sustained fast frames');

// Recover the cached raster coordinate at the actual depth, including
// a tilted and rotated camera, with no drift on a reverse drag.
for(const yaw of [0,.72,-1.2])for(const h of [0,25,128])for(const direction of [-1,1]){
  const r={width:1440,height:900,focal:4770,zoom:1.18,cam:{x:75,y:43},viewAngle:boardView(yaw,36)};
  const x=240,z=312,origin=r.cam,prev=projectBoard(r,x,z,h);
  r.cam={x:origin.x+direction*73,y:origin.y-direction*54};
  const current=projectBoard(r,x,z,h),shift=cameraPan(r,origin);
  const {c,s,run,rise}=r.viewAngle;
  const inverse=1/(1-((s*(x-r.cam.x)+c*(z-r.cam.y))*run+h*rise)*r.zoom/r.focal);
  for(const [key,center] of [['x',r.width/2],['y',r.height/2]]){
    const original=center+(current[key]-center-shift[key]*inverse)/(1+shift.depth*inverse);
    assert(Math.abs(original-prev[key])<1e-8,'Depth-correct pan must preserve ground marks');
  }
}

// Disconnected parts with the same joints must not borrow vertex indices,
// even inside the same grid cell. Each isolated quad sheds just one face.
{
  const position=[],index=[];
  for(let i=0;i<48;i++){
    const j=4*i;
    position.push(0,0,0,.01,0,0,1,0,0,0,1,0);
    index.push(j,j+1,j+2,j+1,j+2,j+3);
  }
  const geometry={position,index:new Uint16Array(index),joints:new Uint8Array(4*192),weights:new Uint8Array(4*192),threshold:.07};
  const reduced=formationIndices(geometry,2);
  assert.equal(reduced.length,48*3);
  reduced.forEach((v,i)=>assert.equal(Math.floor(v/4),Math.floor(i/3)));
  assert.equal(formationIndices({...geometry,protectedBones:[true]},2),null);
}

const bytes=readFileSync(new URL('../web/assets/companies/field/knight.glb',import.meta.url));
const length=bytes.readUInt32LE(12),gltf=JSON.parse(bytes.subarray(20,20+length));
const mesh=gltf.meshes[0].primitives[0];
function read(id){
  const a=gltf.accessors[id],view=gltf.bufferViews[a.bufferView];
  assert(!view.byteStride);
  const ArrayType=({5126:Float32Array,5121:Uint8Array,5123:Uint16Array,5125:Uint32Array})[a.componentType];
  return new ArrayType(bytes.buffer,bytes.byteOffset+28+length+(view.byteOffset||0)+(a.byteOffset||0),
    a.count*({VEC3:3,VEC4:4,SCALAR:1}[a.type]));
}
const data={index:read(mesh.indices),position:read(mesh.attributes.POSITION),normal:read(mesh.attributes.NORMAL),joints:read(mesh.attributes.JOINTS_0),
  weights:read(mesh.attributes.WEIGHTS_0),threshold:.07*255};
const before=data.index.slice();
const tiers=[2.15,3.65].map(density=>formationIndices(data,density));
assert.deepEqual(data.index,before,'Full-detail source must remain intact');
assert(tiers[0].length<tiers[1].length&&tiers[1].length<before.length);
for(const indices of tiers){
  assert.equal(indices.length%3,0);
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    assert(Math.max(a,b,c)<data.position.length/3&&a!==b&&b!==c&&a!==c);
  }
}
console.log('PASS motion pacing, full-detail retention, knight triangles',before.length/3,tiers.map(t=>t.length/3));
