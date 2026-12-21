// Local coordinates in map units. Each profile gives an actual sloping surface.
// Colors are baked at the vertices so the ink, wet rock and glints stay legible
// at strategy zoom. No per-tile textures, random global state or animation loops.
const TAU=Math.PI*2;
export function reliefFacets(tile,triangle){
 const reef=tile.feature==='reef';
 let seed=(tile.id*2654435761+tile.variant*31+743)|0;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 const turn=rand()*TAU;
 const vertex=(x,z,h,col,alpha=1)=>[x,h,z,col,alpha];
 const bridge=(a,b)=>{for(let i=1;i<a.length;i++){
  triangle(a[i-1],b[i-1],a[i]);triangle(a[i],b[i-1],b[i]);
 }};
 // Joined, irregular nested contours allow sharp rims without z-fighting.
 function island(x,z,w,d,yaw,profile,rough=.13,steps=22){
  const p=rand()*TAU,ca=Math.cos(yaw),sa=Math.sin(yaw);
  const edges=Array.from({length:steps},(_,i)=>{
   const a=i*TAU/steps,r=1+rough*(.53*Math.cos(3*a+p)+.34*Math.cos(5*a-p)+.31*Math.sin(8*a+turn)+rand()*.4);
   const u=w*Math.cos(a)*r,v=d*Math.sin(a)*r;
   return [u*ca-v*sa,u*sa+v*ca,Math.cos(a+yaw+1.03),rand()-.5];
  });
  let prev;
  for(const [radius,h,col,lit=col,uneven=0,opacity=1] of profile){
   const pts=edges.map(([dx,dz,l,n])=>vertex(x+dx*radius,z+dz*radius,h+n*uneven,l<-.14?lit:col,opacity));
   pts.push(pts[0]);
   if(prev)bridge(prev,pts);
   prev=pts;
  }
  const [r,h,c,light=c]=profile.at(-1),center=vertex(x,z,h+.035,light);
  for(let j=1;j<prev.length;j++)triangle(prev[j-1],prev[j],center);
 }
 function strip(points,width,color,shade=color){
  const left=[],right=[];
  points.forEach(([x,z,h],i)=>{
   const a=points[i-1]||points[i],b=points[i+1]||points[i],dx=b[0]-a[0],dz=b[1]-a[1];
   const k=width*(1-.84*i/(points.length-1))/(Math.hypot(dx,dz)||1);
   left.push(vertex(x-dz*k,z+dx*k,h,color));right.push(vertex(x+dz*k,z-dx*k,h,shade));
  });
  bridge(left,right);
 }
 if(reef){
  // A broken barrier shelters a lagoon. Leave the water visible between spurs.
  const angle=turn,stretch=.76+.24*rand(),bend=rand()*4-2;
  const pose=(x,z)=>[x*Math.cos(angle)-z*Math.sin(angle),x*Math.sin(angle)+z*Math.cos(angle)];
  const shape=rand();
  const chain=shape<.36?
   [[-17,-4,4,3],[-11,-6,6,5],[-4,-4,7,5],[3,1,5,4],[9,4,6,4],[16,5,4,4],[10,-8,4,3],[-12,7,4,3]]:
   shape<.68?
   [[-12,1,7,6],[-11,-7,5,4],[-6,7,6,6],[3,12,5,4],[9,-9,6,5],[14,-3,6,5],[13,5,4,3]]:
   [[-15,5,5.2,4.3],[-14,-3,7.1,6.8],[-8,-9,8.1,6.4],[1,-12,6.3,4.7],[10,-10,7.6,6.8],[16,-4,6.3,5.2],[15,3,4.6,3.1],[11,9,4.3,3.2],[-9,9,3.5,2.4]];
  const spurs=chain.map(([u,v,w,d])=>[
    u*(.92+rand()*.11),v*stretch+bend+rand()*2-1,w*(.78+.28*rand()),d*(.79+.24*rand())
  ]);
  for(const [u,v,w,d] of spurs){
   const [x,z]=pose(u,v);
   island(x,z,w,d,angle+rand(),[[1.4,.035,'#439698','#55b5b0',0,0],[1.09,.09,'#62c9be','#8ad9c3',0,.39],[.83,.17,'#388f89','#4ca797',0,.77],[.62,.31,'#276e74','#408d87'],[.38,.62,'#255960','#3b8270']],.24,14);
  }
  for(let i=0;i<26;i++){
   const [u,v,w,d]=spurs[i%spurs.length],a=rand()*TAU,k=rand()*1.1+.38;
   const [x,z]=pose(u+Math.cos(a)*w*.91,v+Math.sin(a)*d*.92);
   island(x,z,k,k*.78,a,[[1,.19,'#397870'],[.76,.41,'#438477','#65a999'],[.51,.78,'#7cae99','#d4d3a0']],.12,6);
  }
  // Broad limestone shelves and bright growing tips on branches.
  function antler(x,z,h,span,height,base,tip,a){
   const axis=(s,b,k)=>[x+Math.cos(a)*s-Math.sin(a)*b,z+Math.sin(a)*s+Math.cos(a)*b,h+k];
   // Tapered branch segments with a lit leading edge and a shaded root.
   function branch(start,end,r0,r1,cap){
    let root=[],top=[];
    for(let j=0;j<5;j++){
     const b=j*TAU/5,dx=Math.cos(b),dz=Math.sin(b);
     root.push(vertex(start[0]+r0*dx,start[1]+r0*dz,start[2],j<2?'#9e4b40':base));
     top.push(vertex(end[0]+r1*dx,end[1]+r1*dz,end[2],cap||j>2?tip:base));
    }
    root.push(root[0]);top.push(top[0]);bridge(root,top);
    if(cap)for(let i=1;i<4;i++)triangle(top[0],top[i],top[i+1]);
   }
   const trunk=axis(0,0,.37*height);
   branch(axis(0,0,0),trunk,.63,.52,false);
   for(let i=-1;i<=1;i++){
    const fork=axis(i*span*.69,i*.23,height*(.55+.1*rand()));
    branch(trunk,fork,.41,.34,false);
    branch(fork,axis(i*span+.32,.38,height*(.76+rand()*.26)),.32,.18,true);
    branch(fork,axis(i*span-.46,-.37,height*(.72+rand()*.33)),.35,.15,true);
   }
  }
  for(const [i,[u,v,w,d]] of spurs.entries()){
   const [x,z]=pose(u,v);
   for(let j=0;j<5;j++){
    const a=j*2.4+turn+i,k=1.05+rand()*.97,dx=x+Math.cos(a)*w*.52,dz=z+Math.sin(a)*d*.51;
    const [base,mid,top]=[['#846544','#c39858','#f4d993'],['#773a37','#b5563d','#eb8864'],['#504379','#926597','#cf8baf'],['#4a7561','#a5b364','#efe296']][(j+i)%4];
    const y=.52+.21*rand()+.08*j;
    island(dx,dz,k,k*.81,a,[[.92,.23,base],[1,y+.33,mid,top,.28],[.54,y+.72,top,mid]],.18,8);
    if(j%2===0)island(dx+.35,dz-.36,k*.73,k*.58,a,[[.74,y+.27,base],[1,y+1.04,top,top,.24],[.55,y+1.12,mid]],.18,7);
   }
   const [base,tip]=[['#c5423d','#ffd0a1'],['#e08540','#fff5bf'],['#b33f65','#ffb595']][i%3];
   antler(x,z,.72,1.7+rand(),3.45+rand()*1.95,base,tip,.26+rand()*.6);
   if(i%3!==2)antler(x+1.9,z+1.45,.5,1.6,2.7,'#c34933','#ffa574',-.55);
   const a=Math.atan2(z,x);
   for(let j=0;j<3;j++){
    const r=.95+j*.12,k=a+(j-1)*.48;
    strip(Array.from({length:5},(_,l)=>[x+w*r*Math.cos(k+l*.085),z+d*r*Math.sin(k+l*.085),.36]),.28,'#d3fff1','#90e6de');
   }
  }
  return;
 }
 // A mineral spring sits on the fault. Concentric sinter ledges drain into
 // smaller pools. Steam fades out geometrically above two active vents.
 const tilt=(rand()-.5)*.54;
 const locate=(x,z)=>[x*Math.cos(tilt)-z*Math.sin(tilt),x*Math.sin(tilt)+z*Math.cos(tilt)];
 for(const side of [-1,1]){
  const fault=Array.from({length:8},(_,i)=>[...locate(side*(13+i*1.57),side*(-3.5-i*.71)+rand()*3.8),.28]);
  strip(fault,1.83,'#a46d44','#c7975a');
  strip(fault.map(([x,z,h])=>[x,z,h+.08]),.83,'#403831','#783e28');
  const fork=fault.slice(2,6).map(([x,z,h],i)=>[x+i*.63,z+i*side*1.9,h+.09]);
  strip(fork,.45,'#683f2c');
  for(const i of [1,2,3,4,5]){
   const [x,z]=fault[i],k=.43+rand()*1.25;
   island(x,z+(i%2?1:-1)*k,k*1.23,k,side*rand(),[[1,.12,'#513e2d'],[.74,k*.85,'#82614a','#967559'],[.35,k*1.21,'#bb9773']],.31,7);
  }
 }
 for(let i=0;i<18;i++){
  const a=i*2.4+turn,[x,z]=locate(15*Math.cos(a)+rand()*4-2,10*Math.sin(a)+rand()*3-2);
  const w=.65+rand()*1.32;
  island(x,z,w,.83*w,a,[[1,.025,'#59473b'],[.82,w*.69,'#80624b','#948371',.5],[.45,w*1.29,'#907a63','#c0a17b',.64]],.22,6);
 }
 const pools=[[-11,3,6.4,5.3,.5],[11,-3,7.5,5.6,.35],[9,5.4,4,3.1,.45],[-1,-1,10.7,8,1.18]];
 for(const [u,v,w,d,h] of pools){
  const [x,z]=locate(u,v),yaw=tilt-.23;
  island(x,z,w,d,yaw,[[1.36,.02,'#976440','#b19562',.16],[1.22,h*.57,'#a15b34','#d17936',.39],[1.14,h*.82,'#d7772c','#e29037',.24],
   [1.04,h+.2,'#e0a650','#f0ba53',.3],[.9,h+.42,'#bf854e','#e8c278',.39],[.87,h+.82,'#ac7544','#d2a359',.41],[.85,h+1.16,'#f7d695','#ffeec5',.36],
   [.76,h+1.1,'#dcad64','#ffebbc'],[.73,h+.7,'#956342','#b8824a'],[.71,h+.67,'#a8e6cb','#b6eee3'],[.56,h+.67,'#48cec7','#63e3cb'],
   [.32,h+.68,'#188fa9','#19acb6'],[.15,h+.68,'#135379','#0f7091']],.2,w>8?42:24);
  for(let j=0;j<4;j++){
   const a=turn+j*1.53,k=.33+rand()*.3;
   strip(Array.from({length:6},(_,l)=>[x+w*k*Math.cos(a+l*.081),z+d*k*Math.sin(a+l*.081),h+.79]),.15,'#dbffff');
  }
 }
 for(let i=0;i<46;i++){
  const a=i*2.4+turn,[x,z]=locate((17+rand()*3)*Math.cos(a),(8+rand()*4)*Math.sin(a)-.33);
  const k=.3+rand()*.87;
  island(x,z,k,.73*k,a,[[1,.08,'#745442'],[.81,k*.46,'#925b37','#be8950'],[.5,k*.89,'#cd995f','#edc68b']],.2,5);
 }
 for(const [u,v,h] of [[-4,-2,13],[1,-1,17],[11,-4,10]]){
  const [x,z]=locate(u,v),phase=rand()*TAU;
  const left=[],center=[],right=[];
  for(let i=0;i<=11;i++){
   const t=i/11,y=2+t*h,w=.54+2.78*t,s=x+Math.sin(t*7+phase)*(1+t)*.72+t*t*3.4;
   const opacity=.63*Math.pow(1-t,.85);
   left.push(vertex(s-w,z,y,'#fff9e7',0));right.push(vertex(s+w,z,y,'#f4fafb',0));center.push(vertex(s,z,y,'#ffffff',opacity));
  }
  bridge(left,center);bridge(center,right);
 }
}
