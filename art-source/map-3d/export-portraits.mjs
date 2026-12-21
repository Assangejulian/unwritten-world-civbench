// Offline portrait library. The game continues to load one skinned unit per LOD.
// Run from the checkout with node art-source/map-3d/export-portraits.mjs.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {Box3,Vector3,Matrix4} from '../../web/vendor/three/three.module.js';
import {GLTFLoader} from '../../web/vendor/three/addons/loaders/GLTFLoader.js';
import {companies,visitors} from '../../web/company-catalog.js';
import {civilianFigure,releaseCivilian} from '../../web/civilian-motion.js';

const out=resolve(process.env.PORTRAIT_OUTPUT||join(import.meta.dirname,'portraits'));
const loader=new GLTFLoader();
const clients=['builder','settler','scout','missionary','trader','horseman','warrior','swordsman','spearman'];
const cast=Object.entries({...companies,...visitors})
  .filter(([,e])=>['foot','ride','elephant','chariot'].includes(e.family)).map(([k])=>k);
const keys=process.argv.length>2?process.argv.slice(2):[...clients,...cast];
const parse=async bytes=>(await loader.parseAsync(
  bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')).scene;
await mkdir(out,{recursive:true});

function pack(doc,data){
  // The two GLB chunks start on 4-byte boundaries.
  const json=Buffer.from(JSON.stringify(doc));
  const n=(json.length+3)&~3;
  const result=Buffer.alloc(28+n+data.length,32);
  result.write('glTF');result.writeUInt32LE(2,4);result.writeUInt32LE(result.length,8);
  result.writeUInt32LE(n,12);result.write('JSON',16);json.copy(result,20);
  result.writeUInt32LE(data.length,20+n);result.write('BIN\0',24+n);data.copy(result,28+n);
  return result;
}

function portrait(key,mesh,client){
  const {bones,boneInverses}=mesh.skeleton,g=mesh.geometry;
  const head=client?mesh.joints.head:bones.find(b=>b.name==='head');
  if(!head)return null;
  // The client eyelids are siblings in the posing solver. Restore local
  // relationships from the inverse bind transforms, never from an idle pose.
  const selected=[];
  head.traverse(b=>{if(b.isBone)selected.push(b)});
  if(client)for(const k of ['lids','irisL','irisR'])if(mesh.joints[k])selected.push(mesh.joints[k]);
  const remap=bones.map(b=>selected.indexOf(b));
  const pivots=selected.map(b=>new Vector3().setFromMatrixPosition(boneInverses[bones.indexOf(b)].clone().invert()));
  const {position,normal,skinIndex,skinWeight,color}=g.attributes;
  const ids=new Int32Array(position.count).fill(-1);
  const positions=[],colors=[],normals=[],joints=[],weights=[],indices=[],finish=[];
  const detail=g.attributes._alloy||g.attributes.finish;
  const point=new Vector3(),box=new Box3();
  function vertex(i){
    if(ids[i]!==-1)return ids[i];
    for(let c=0;c<4;c++){
      if(skinWeight.getComponent(i,c)>0&&remap[skinIndex.getComponent(i,c)]<0)return ids[i]=-2;
    }
    ids[i]=positions.length/3;
    point.fromBufferAttribute(position,i).sub(pivots[0]);box.expandByPoint(point);
    positions.push(point.x,point.y,point.z);
    point.fromBufferAttribute(normal,i).normalize();
    if(point.lengthSq()<.5)point.set(0,1,0);
    normals.push(point.x,point.y,point.z);
    for(let c=0;c<4;c++){
      joints.push(Math.max(0,remap[skinIndex.getComponent(i,c)]));
      weights.push(skinWeight.getComponent(i,c));
      colors.push(Math.round(65535*(c===3?1:Math.min(1,color.getComponent(i,c)))));
      if(detail)finish.push(c<detail.itemSize?detail.getComponent(i,c):0);
    }
    return ids[i];
  }
  for(let i=0;i<g.index.count;i+=3){
    const a=vertex(g.index.getX(i));
    if(a<0)continue;
    const b=vertex(g.index.getX(i+1)),c=vertex(g.index.getX(i+2));
    if(b>=0&&c>=0)indices.push(a,b,c);
  }
  if(!indices.length)return null;
  const views=[],accessors=[],parts=[];
  let offset=0;
  function add(array,type,componentType,components,extra={}){
    const buf=Buffer.from(array.buffer,array.byteOffset,array.byteLength);
    assert.equal(buf.length%4,0);
    const bufferView=views.push({buffer:0,byteOffset:offset,byteLength:buf.length})-1;
    offset+=buf.length;parts.push(buf);
    return accessors.push({bufferView,componentType,type,count:array.length/components,...extra})-1;
  }
  const attributes={
    POSITION:add(new Float32Array(positions),'VEC3',5126,3,{min:box.min.toArray(),max:box.max.toArray()}),
    NORMAL:add(new Float32Array(normals),'VEC3',5126,3),
    COLOR_0:add(new Uint16Array(colors),'VEC4',5123,4,{normalized:true}),
    JOINTS_0:add(new Uint8Array(joints),'VEC4',5121,4),
    WEIGHTS_0:add(new Float32Array(weights),'VEC4',5126,4)
  };
  if(detail)attributes[client?'_FINISH':'_ALLOY']=add(new Float32Array(finish),'VEC4',5126,4);
  const primitive={attributes,indices:add(new Uint32Array(indices),'SCALAR',5125,1),material:0};
  const nodes=[{name:key,children:[1,2]},{name:key+'_portrait',mesh:0,skin:0}];
  const inverse=[];
  for(const [i,b] of selected.entries()){
    const parent=client&&b.name.startsWith('iris')?selected.indexOf(mesh.joints.lids):
      Math.max(0,selected.indexOf(b.parent));
    const translation=pivots[i].clone().sub(pivots[parent]).toArray();
    nodes.push({name:b.name,translation});
    if(i)(nodes[2+parent].children??=[]).push(i+2);
    const v=pivots[0].clone().sub(pivots[i]);
    inverse.push(...new Matrix4().makeTranslation(v.x,v.y,v.z).elements);
  }
  const skin={skeleton:2,joints:selected.map((b,i)=>i+2),inverseBindMatrices:add(new Float32Array(inverse),'MAT4',5126,16)};
  const bytes=pack({asset:{version:'2.0',generator:'CivBench portraits'},scene:0,scenes:[{nodes:[0]}],
    nodes,meshes:[{primitives:[primitive]}],skins:[skin],materials:[{doubleSided:true,
      pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.82}}],
    buffers:[{byteLength:offset}],bufferViews:views,accessors},Buffer.concat(parts));
  return {bytes,entry:{file:key+'.glb',source:client?'client':'company',anchor:pivots[0].toArray(),
    bones:selected.map(b=>b.name),triangles:indices.length/3,bounds:[box.min.toArray(),box.max.toArray()]}};
}

const entries={};
for(const key of keys){
  assert(clients.includes(key)||cast.includes(key),key);
  const client=clients.includes(key);
  const m=client?civilianFigure(key):(await parse(await readFile(join(import.meta.dirname,'../../web/assets/companies',key+'.glb')))).children[0];
  const item=portrait(key,m,client);
  if(client)releaseCivilian(m);
  if(!item)continue;
  const {bytes,entry}=item;
  // Re-import through the production loader and check neutral deformation.
  const model=await parse(bytes);
  model.updateMatrixWorld(true);
  let part;
  model.traverse(o=>{if(o.isSkinnedMesh)part=o});
  assert(part&&part.skeleton.bones.length===entry.bones.length,key);
  const p=new Vector3(),q=new Vector3(),pos=part.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i);
    part.applyBoneTransform(i,q.copy(p));
    assert(p.distanceTo(q)<.0001,key+' bind '+i);
  }
  for(const b of part.skeleton.bones)if(b.name.startsWith('lid'))b.scale.y=.075;
  model.updateMatrixWorld(true);
  for(let i=0;i<pos.count;i+=13){
    part.applyBoneTransform(i,p.fromBufferAttribute(pos,i));
    assert(Number.isFinite(p.lengthSq()),key+' blink '+i);
  }
  await writeFile(join(out,entry.file),bytes);
  entries[key]=entry;
}
if(process.argv.length===2)await writeFile(join(out,'index.json'),JSON.stringify(entries,null,2)+'\n');
console.log('PASS',Object.keys(entries).length,'portrait rigs reloaded and posed');
