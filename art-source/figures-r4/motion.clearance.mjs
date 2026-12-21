// Offline swept-weapon validation. The weapon is rigid in the bind
// frame. Transform sampled body triangles into that frame and test both
// sets of triangle edges. Fingers and wrists intentionally meet the grip.
import * as T from '../../web/vendor/three/three.module.js';
import {GLTFLoader} from '../../web/vendor/three/addons/loaders/GLTFLoader.js';
import {figureClips} from '../../web/figure-clips.js';
import {castCompany,poseCompany} from '../../web/company-models.js';
import path from 'node:path';
import fs from 'node:fs/promises';

const [root,tier='field',n='120',...ids]=process.argv.slice(2);
const output=process.env.HCX_CHECK_OUTPUT||'output/figures-r4';
const roster=ids.length?ids:['hatamoto_samurai','builder','swordsman','manatarms','wuju_guard','roman_legion','praetorian_guard'];
const v=()=>new T.Vector3(),ray=new T.Ray(),hit=v();
function cross(a,b,p,q,r){
  ray.origin.copy(a);ray.direction.subVectors(b,a);
  return ray.intersectTriangle(p,q,r,false,hit)&&hit.distanceToSquared(a)<ray.direction.lengthSq();
}
function intersects(a,b,c,p,q,r){
  return cross(a,b,p,q,r)||cross(b,c,p,q,r)||cross(c,a,p,q,r)||
    cross(p,q,a,b,c)||cross(q,r,a,b,c)||cross(r,p,a,b,c);
}
function partition(set){
  const box=new T.Box3();
  for(const tri of set)for(const p of tri)box.expandByPoint(p);
  if(set.length<=8)return {box,set};
  const size=box.getSize(v());
  const dim=size.x>size.y&&size.x>size.z?'x':size.y>size.z?'y':'z';
  const value=tri=>tri[0][dim]+tri[1][dim]+tri[2][dim];
  set.sort((a,b)=>value(a)-value(b));
  const mid=set.length>>1;
  return {box,l:partition(set.slice(0,mid)),r:partition(set.slice(mid))};
}
function clash(tree,box,a,b,c){
  if(!box.intersectsBox(tree.box))return false;
  if(!tree.set)return clash(tree.l,box,a,b,c)||clash(tree.r,box,a,b,c);
  for(const [p,q,r] of tree.set)if(intersects(a,b,c,p,q,r))return true;
  return false;
}
const results=[];
for(const id of roster){
  const file=path.join(root,tier,id+'.glb'),data=await fs.readFile(file);
  const {scene,animations}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  const model=scene.children[0];model.clips=figureClips(model,animations);
  if(!model.userData.swing)throw Error('Missing motion pass for '+id+' '+tier);
  const m=castCompany(id,model),bones=m.skeleton.bones;
  const {skinIndex,skinWeight,_alloy,position}=m.geometry.attributes;
  const grip=m.joints.held||m.joints['DEF-handR'],joint=bones.indexOf(grip),parts=[];
  for(let i=0;i<skinIndex.count;i++)if(skinIndex.getX(i)===joint&&skinWeight.getX(i)===1&&
    (m.joints.held||Math.round(_alloy.getY(i)*255)===95)){
    if(parts.at(-1)?.at(-1)!==i-1)parts.push([]);
    parts.at(-1).push(i);
  }
  const prop=new Set(parts.sort((a,b)=>b.length-a.length)[0]);
  const idx=m.geometry.index.array,body=[],tool=[],xyz=[],vertices=new Set();
  function region(i){
    const j=bones[skinIndex.getX(i)].name;
    if(/^DEF-(hand|thumb|f_|palm)/.test(j)){
      return j==='DEF-handL'&&skinWeight.getX(i)===1&&Math.round(_alloy.getY(i)*255)===95?'shield':'';
    }
    if(/forearm|elbow/.test(j))return '';
    return /spine00[56]|ear|jaw|lid|temple|eye|chin|nose|cheek|brow|lip|forehead|teeth/.test(j)?'head':j;
  }
  for(let i=0;i<idx.length;i+=3){
    const tri=[idx[i],idx[i+1],idx[i+2]];
    if(tri.every(v=>prop.has(v)))tool.push(tri.map(k=>v().fromBufferAttribute(position,k)));
    else if(tri.every(region)){
      body.push(tri);for(const k of tri)vertices.add(k);
    }
  }
  for(const i of vertices)xyz[i]=v();
  const tree=partition(tool),bbox=new T.Box3(),toTool=new T.Matrix4(),clock=Number(n);
  const record={id,tier,frames:2*(clock+1),intersections:{}};
  for(const clip of ['attack','work'])for(let i=0;i<=clock;i++){
    const t=i/clock;
    poseCompany(m,clip,t);m.updateMatrixWorld(true);
    toTool.multiplyMatrices(grip.matrixWorld,m.skeleton.boneInverses[joint]).invert().multiply(m.matrixWorld);
    for(const k of vertices)m.getVertexPosition(k,xyz[k]).applyMatrix4(toTool);
    for(const tri of body){
      const a=xyz[tri[0]],b=xyz[tri[1]],c=xyz[tri[2]];
      bbox.min.copy(a).min(b).min(c);bbox.max.copy(a).max(b).max(c);
      if(clash(tree,bbox,a,b,c)){
        const name=clip+'-'+region(tri[0]);
        const item=record.intersections[name]??={first:i,last:i};
        item.last=i;
      }
    }
  }
  console.log(id,JSON.stringify(record.intersections));
  results.push(record);
}
await fs.mkdir(output,{recursive:true});
await fs.writeFile(path.join(output,'clearance-'+tier+'.json'),JSON.stringify(results,null,2)+'\n');
if(results.some(r=>Object.keys(r.intersections).length))process.exitCode=1;
