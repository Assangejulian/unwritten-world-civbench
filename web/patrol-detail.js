import * as T from './vendor/three/three.module.js';

// Cluster the original field sculptures in bind space. Never weld across a
// joint or another member of the party. Keep all special shader attributes.
const simplified=new WeakMap();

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
