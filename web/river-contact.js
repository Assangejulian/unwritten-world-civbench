// Artwork-only river index. It contains only segments painted in this view;
// one build per visible topology change, constant-neighbour queries.
const SIZE=32;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const pos=(x,z)=>`${x},${z}`;
export function createRiverContactIndex(period=0){
  const buckets=new Map(),cells=(x,z)=>[Math.floor(x/SIZE),Math.floor(z/SIZE)];
  function add(a,b){
    const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
    if(length<.01)return;
    const segment={a,b,dx,dz,length,tx:dx/length,tz:dz/length},[i,j]=cells(Math.min(a.x,b.x),Math.min(a.z,b.z)),[u,v]=cells(Math.max(a.x,b.x),Math.max(a.z,b.z));
    for(let x=i;x<=u;x++)for(let z=j;z<=v;z++){
      const key=pos(x,z),local=buckets.get(key);
      if(local)local.push(segment);else buckets.set(key,[segment]);
    }
  }
  function query(x,z,expectedX=0,expectedZ=0,radius=12){
    radius=clamp(radius,0,18);
    let closest=null;
    for(const off of period?[-period,0,period]:[0]){
      const q=x-off,[i,j]=cells(q-radius,z-radius),[u,v]=cells(q+radius,z+radius);
      for(let cellX=i;cellX<=u;cellX++)for(let cellZ=j;cellZ<=v;cellZ++){
        for(const s of buckets.get(pos(cellX,cellZ))||[]){
          const fit=Math.abs(s.tx*expectedX+s.tz*expectedZ);
          if((expectedX||expectedZ)&&fit<.52)continue;
          const t=clamp(((q-s.a.x)*s.tx+(z-s.a.z)*s.tz)/s.length,0,1),px=s.a.x+s.dx*t,pz=s.a.z+s.dz*t,d=Math.hypot(px-q,pz-z);
          if(d>radius)continue;
          const score=d+(expectedX||expectedZ?(1-fit)*5:0);
          if(!closest||score<closest.score){
            const widthA=Math.hypot(s.a.nx,s.a.nz),widthB=Math.hypot(s.b.nx,s.b.nz);
            closest={x:px+off,z:pz,tx:s.tx,tz:s.tz,halfWidth:widthA+(widthB-widthA)*t,distance:d,score};
          }
        }
      }
    }
    return closest;
  }
  return {add,query};
}

// Meet the *painted* channel rather than the theoretical hex-edge midpoint.
export function roadRiverCrossing(sample,mid,dir){
  const reach=sample?.(mid.x,mid.z,-dir.z,dir.x,10);
  if(!reach)return null;
  const dot=dir.x*reach.tz-dir.z*reach.tx;
  if(Math.abs(dot)<.55)return null;
  const shift=((reach.x-mid.x)*reach.tz-(reach.z-mid.z)*reach.tx)/dot;
  if(Math.abs(shift)>8)return null;
  return {x:mid.x+dir.x*shift,z:mid.z+dir.z*shift,halfDeck:clamp(reach.halfWidth/Math.abs(dot)+1.5,4.2,9)};
}
