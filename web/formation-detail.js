// Collapse only edges of the same connected surface. Face, hair, cloth and
// equipment can occupy the same cell and even be bound to the same joint.
// Keep original vertex indices so normals, paint and animation stay intact.
export function formationIndices({position,normal,joints,weights,index,threshold,protectedBones},density){
  const count=position.length/3,keys=new Float64Array(count),parent=new Uint32Array(count);
  const distance=new Float32Array(count);
  for(let i=0;i<count;i++){
    parent[i]=i;
    const a=joints[i*4],b=weights[i*4+1]>threshold?1+joints[i*4+1]:0;
    if(protectedBones?.[a]){keys[i]=NaN;continue;}
    const px=position[i*3]*density,py=position[i*3+1]*density,pz=position[i*3+2]*density;
    const x=Math.round(px),y=Math.round(py),z=Math.round(pz);
    if(a>=1024||b>=1024||Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>=512)return null;
    keys[i]=(((x*1024+y)*1024+z)*1024+a)*1024+b;
    distance[i]=(px-x)**2+(py-y)**2+(pz-z)**2;
  }
  function root(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  function join(a,b){
    if(keys[a]!==keys[b])return;
    a=root(a);b=root(b);
    if(a===b)return;
    const i=a*3,j=b*3;
    if(normal&&normal[i]*normal[j]+normal[i+1]*normal[j+1]+normal[i+2]*normal[j+2]<.58)return;
    if(distance[a]>distance[b])parent[a]=b;
    else parent[b]=a;
  }
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2];
    join(a,b);join(b,c);join(c,a);
  }
  for(let i=0;i<count;i++)parent[i]=root(i);
  const out=new index.constructor(index.length);
  let n=0;
  for(let i=0;i<index.length;i+=3){
    const a=parent[index[i]],b=parent[index[i+1]],c=parent[index[i+2]];
    if(a===b||b===c||a===c)continue;
    out[n++]=a;out[n++]=b;out[n++]=c;
  }
  return n>=120&&n<index.length*.90?out.slice(0,n):null;
}

if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
  self.onmessage=({data})=>{
    const levels=[formationIndices(data,2.15),formationIndices(data,3.65)];
    self.postMessage({id:data.id,levels},levels.filter(Boolean).map(a=>a.buffer));
  };
}
