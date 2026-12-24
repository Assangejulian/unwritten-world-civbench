import * as T from './vendor/three/three.module.js';

// Cluster the original field sculptures in bind space. Never weld across a
// joint or another member of the party. Keep all special shader attributes.
const simplified=new WeakMap();
const formations=new WeakMap(),jobs=new Map();
let worker,nextId=0,disabled=false;
function stop(){
  worker?.terminate();worker=null;
}
function failed(){
  stop();jobs.clear();disabled=true;
}
function buildLevels(source,actor){
  const levels=[];
  formations.set(source,levels);
  const {position,normal,skinIndex,skinWeight}=source.attributes,index=source.index;
  if(disabled||!index||index.count<18000||!(normal?.array instanceof Float32Array)||normal.isInterleavedBufferAttribute||!skinIndex||!skinWeight||source.groups.length||
    Object.keys(source.morphAttributes).length||[position,skinIndex,skinWeight].some(a=>a.isInterleavedBufferAttribute)||
    typeof Worker==='undefined')return levels;
  try{
    if(!worker){
      worker=new Worker(new URL('./formation-detail.js',import.meta.url),{type:'module'});
      worker.onerror=worker.onmessageerror=failed;
      worker.onmessage=({data})=>{
        const source=jobs.get(data.id);
        jobs.delete(data.id);
        const target=formations.get(source);
        data.levels.forEach((indices,i)=>{
          if(!indices)return;
          // Share the source's vertex buffers, including custom shader attributes.
          const g=new T.BufferGeometry();
          for(const [name,attr] of Object.entries(source.attributes))g.setAttribute(name,attr);
          g.setIndex(new T.BufferAttribute(indices,1));
          g.boundingSphere=source.boundingSphere;g.boundingBox=source.boundingBox;
          target[i]=g;
        });
        if(!jobs.size)stop();
      };
    }
    const id=++nextId;
    jobs.set(id,source);
    const scale=skinWeight.normalized?(skinWeight.array.BYTES_PER_ELEMENT===1?255:65535):1;
    const protectedBones=actor.skeleton?.bones.map(b=>/^(head|hand[LR]|pouch|face|held|study)$/i.test(b.name));
    worker.postMessage({id,position:position.array,normal:normal.array,protectedBones,joints:skinIndex.array,weights:skinWeight.array,
      threshold:scale*.07,index:index.array});
  }catch{failed();}
  return levels;
}

// Hysteresis avoids changing meshes every frame near a zoom boundary.
export function formationDetail(r,actor,source){
  const zoom=r.zoom;
  if(r.mapFx?.detail==null||r.mapFx.detail===2||zoom>=(actor.smallFormation?1.97:1.82)){
    actor.smallFormation=0;
    return source;
  }
  // Small foot parties already have a hand-authored field mesh. Keep their
  // props and clothing, even when the camera is moving.
  if(actor.company?.family==='foot'&&source.index?.count<=66000)return source;
  const levels=formations.get(source)||buildLevels(source,actor);
  actor.smallFormation=zoom<(actor.smallFormation===1?1.34:1.22)?1:2;
  return levels[actor.smallFormation-1]||levels[1]||source;
}

// Reattach the worker's transferred arrays without another vertex copy.
export function restorePatrol(source,detail){
  function unpack({index,attributes}){
    const g=new T.BufferGeometry();
    g.setIndex(new T.BufferAttribute(index,1));
    for(const [name,array,size,normalized] of attributes)
      g.setAttribute(name,new T.BufferAttribute(array,size,normalized));
    return g;
  }
  const geometry=unpack(source);
  simplified.set(geometry,unpack(detail));
  return geometry;
}

export function patrolDetail(source){
  let geometry=simplified.get(source);
  if(geometry)return geometry;
  const {position,skinIndex,skinWeight}=source.attributes;
  const groups=new Map(),keep=[],remap=new Uint32Array(position.count),best=[];
  for(let i=0;i<position.count;i++){
    const px=position.getX(i)*3.4,py=position.getY(i)*3.4,pz=position.getZ(i)*3.4;
    const x=Math.round(px),y=Math.round(py),z=Math.round(pz);
    const joint=skinIndex.getX(i),other=skinWeight.getY(i)>.07?skinIndex.getY(i)+1:0;
    const code=joint+256*(other+256*((x+128)+256*((y+128)+256*(z+128))));
    const d=(px-x)**2+(py-y)**2+(pz-z)**2;
    let q=groups.get(code);
    if(q===undefined){q=keep.length;groups.set(code,q);keep.push(i);best.push(d);}
    else if(d<best[q]){keep[q]=i;best[q]=d;}
    remap[i]=q;
  }
  geometry=new T.BufferGeometry();
  for(const [name,attribute] of Object.entries(source.attributes)){
    const n=attribute.itemSize,values=new attribute.array.constructor(n*keep.length);
    for(let i=0;i<keep.length;i++)for(let k=0;k<n;k++)values[n*i+k]=attribute.array[n*keep[i]+k];
    geometry.setAttribute(name,new T.BufferAttribute(values,n,attribute.normalized));
  }
  const indices=[],v=source.index.array;
  for(let i=0;i<v.length;i+=3){
    const a=remap[v[i]],b=remap[v[i+1]],c=remap[v[i+2]];
    if(a!==b&&b!==c&&c!==a)indices.push(a,b,c);
  }
  geometry.setIndex(indices);
  simplified.set(source,geometry);
  return geometry;
}
