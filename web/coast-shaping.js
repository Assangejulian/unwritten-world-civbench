// Directed land edges wind with water on the right. Round each connected joint
// with a quadratic arc; open/fog ends are left alone.
export function roundCoastEdges(edges,period=0){
  const at=new Map(),end=new Map(),wrap=x=>period?((x%period)+period)%period:x;
  const key=(x,z)=>{let q=Math.round(wrap(x)*100);if(period&&Math.abs(q-Math.round(period*100))<=1)q=0;return q+':'+Math.round(z*100);};
  const keys=edges.map(e=>[key(e.ax,e.az),key(e.bx,e.bz)]);
  const put=(m,k,i)=>{m.set(k,m.has(k)?-1:i);};
  keys.forEach(([a,b],i)=>{put(at,a,i);put(end,b,i);});
  const segment=(a,b)=>({ax:a[0],az:a[1],bx:b[0],bz:b[1]});
  const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const pieces=[];
  // Take most of each side into the two neighbouring bends. Keep a short
  // straight interval around the midpoint for crossings and river outlets.
  const trim=.465;
  for(let i=0;i<edges.length;i++){
    const {ax,az,bx,bz}=edges[i],a=[ax,az],b=[bx,bz],prev=end.get(keys[i][0]),next=at.get(keys[i][1]);
    const joinedStart=prev>=0&&prev!==i,joinedEnd=next>=0&&next!==i;
    pieces.push(segment(joinedStart?lerp(a,b,trim):a,joinedEnd?lerp(a,b,1-trim):b));
    if(!joinedEnd)continue;
    const n=edges[next],delta=period?Math.round((bx-n.ax)/period)*period:0,exit=lerp(b,[n.bx+delta,n.bz],trim),entry=lerp(a,b,1-trim);
    let pt=entry;
    for(let k=1;k<=4;k++){
      const t=k/4,arc=lerp(lerp(entry,b,t),lerp(b,exit,t),t);
      pieces.push(segment(pt,arc));pt=arc;
    }
  }
  return pieces;
}

// Protect only visible water-to-water passages bracketed by known land on
// separated sides. A continuous centerline keeps the shores visually apart
// without cutting a straight trench through uncoastal water.
export function narrowPassageField(tiles,neighbors,position,{period=0,cell=96,isWet=t=>t.water}={}){
  const bins=new Map(),seen=new Set(),cache=new Map();
  let channelSegments=0;
  for(const t of tiles){
    if(t.hidden||!isWet(t))continue;
    const around=neighbors(t),land=[],water=[];
    for(let i=0;i<6;i++){
      const n=around[i];
      if(!n||n.hidden)continue;
      if(isWet(n))water.push(n);else land.push(i);
    }
    if(water.length<2||!land.some((a,i)=>land.slice(i+1).some(b=>Math.min(Math.abs(a-b),6-Math.abs(a-b))>=2)))continue;
    const a=position(t);
    for(const n of water){
      const id=[t.id,n.id].sort((a,b)=>a-b).join(':');if(seen.has(id))continue;seen.add(id);
      const b=position(n),dx=b.x-a.x-(period?Math.round((b.x-a.x)/period)*period:0),dz=b.y-a.y,den=dx*dx+dz*dz;
      if(!den)continue;
      channelSegments++;
      for(const shift of period?[-period,0,period]:[0]){
        const x=a.x+shift,z=a.y,e={x,z,dx,dz,den};
        for(let i=Math.floor((Math.min(x,x+dx)-16)/cell);i<=Math.floor((Math.max(x,x+dx)+16)/cell);i++)for(let j=Math.floor((Math.min(z,z+dz)-16)/cell);j<=Math.floor((Math.max(z,z+dz)+16)/cell);j++){
          const k=i+':'+j;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(e);
        }
      }
    }
  }
  return {channelSegments,sample(x,z){
    const k=Math.round(x*100)+':'+Math.round(z*100);
    if(cache.has(k))return cache.get(k);
    let d2=256;
    for(const e of bins.get(Math.floor(x/cell)+':'+Math.floor(z/cell))||[]){
      const ox=x-e.x,oz=z-e.z,u=Math.max(0,Math.min(1,(ox*e.dx+oz*e.dz)/e.den));
      d2=Math.min(d2,(ox-u*e.dx)**2+(oz-u*e.dz)**2);
    }
    const t=Math.max(0,Math.min(1,(16-Math.sqrt(d2))/9));
    const strength=t*t*(3-2*t);
    cache.set(k,strength);return strength;
  }};
}
