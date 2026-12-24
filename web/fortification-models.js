// Compact painted architecture for the map's shared instanced batches.
// Coordinates use map units, with +Y up and the gateway facing +Z.
import * as T from './vendor/three/three.module.js';

const tau=2*Math.PI;
const timber=0x795037,beam=0x523626,reed=0xd0a068,shadow=0x281f1c,brass=0xdca955;
const pigments=new Map();
function pigment(rgb){
  if(!pigments.has(rgb))pigments.set(rgb,new T.Color(rgb));
  return pigments.get(rgb);
}

// Lower courses are darker where the sun cannot reach between buildings.
// Meshes are baked once per style and distance, never per tile or frame.
class Masonry {
  constructor(near){
    this.near=near;
    this.points=[];
    this.colors=[];
    this.seed=405;
  }
  random(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    return this.seed/4294967296;
  }
  face(a,b,c,rgb,light=1,base=light,side=light){
    const p=pigment(rgb);
    this.points.push(...a,...b,...c);
    this.colors.push(p.r*base,p.g*base,p.b*base,p.r*light,p.g*light,p.b*light,p.r*side,p.g*side,p.b*side);
  }
  strip(lo,hi,rgb,cap=true,dapple=0){
    const n=lo.length;
    for(let i=0;i<n;i++){
      const j=(i+1)%n,l=1-dapple*this.random();
      this.face(lo[i],hi[i],lo[j],rgb,l,l*.72,l*.72);
      this.face(lo[j],hi[i],hi[j],rgb,l,l*.72);
      if(cap&&i>0&&i<n-1)this.face(hi[0],hi[j],hi[i],rgb);
    }
  }
  box(x,z,y,w,d,h,rgb,taper=1,yaw=0){
    const s=Math.sin(yaw),c=Math.cos(yaw);
    const ring=(a,r)=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([i,j])=>
      [x+(i*w*c+j*d*s)*r/2,a,z+(j*d*c-i*w*s)*r/2]);
    this.strip(ring(y,1),ring(y+h,taper),rgb);
  }
  round(x,z,y,r,h,rgb,top=r,n=8,cap=true){
    const ring=(a,b)=>Array.from({length:n},(_,i)=>[x+Math.sin(i*tau/n)*b,a,z-Math.cos(i*tau/n)*b]);
    if(!top){
      const lo=ring(y,r),point=[x,y+h,z];
      for(let i=0;i<n;i++)this.face(lo[i],point,lo[(i+1)%n],rgb,1,.76,.76);
      return;
    }
    this.strip(ring(y,r),ring(y+h,top),rgb,cap,.14);
  }
  // A horizontal lintel, cord or inclined rafter between arbitrary points.
  bar(a,b,r,rgb){
    const p=new T.Vector3(...a),q=new T.Vector3(...b),dir=q.clone().sub(p).normalize();
    const u=new T.Vector3(0,1,0).cross(dir);
    if(u.lengthSq()<.01)u.set(1,0,0);
    u.normalize().multiplyScalar(r);
    const v=u.clone().cross(dir);
    const ring=point=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([i,j])=>
      point.clone().addScaledVector(u,i).addScaledVector(v,j).toArray());
    this.strip(ring(p),ring(q),rgb);
  }
  lintel(x,z,y,w,h,rgb){
    this.box(x,z,y,w,.27,h,shadow);
    if(!this.near)return;
    for(const f of [-1,1])this.box(x+f*w*.51,z+.1,y,.18,.24,h,rgb);
    this.box(x,z+.12,y+h-.09,w*1.26,.31,.26,rgb);
  }
  finish(yaw,depth=1){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(this.points,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    geometry.rotateY(yaw);
    if(depth!==1)geometry.scale(1,1,depth);
    geometry.computeVertexNormals();
    // Bake reflected light into shaded façades. The shared map sun is behind
    // the buildings, so the vertical gate faces receive little direct light.
    const {normal,color}=geometry.attributes;
    for(let i=0;i<normal.count;i++){
      const up=normal.getY(i);
      const bounce=1+.72*(1-up)+Math.max(0,.61*normal.getX(i)+.83*normal.getZ(i)-.76*up);
      color.setXYZ(i,color.getX(i)*bounce,color.getY(i)*bounce,color.getZ(i)*bounce);
    }
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return {geometry,material:new T.MeshLambertMaterial({vertexColors:true})};
  }
}

// Each thatch course overlaps the one below. Small variations at the eaves
// expose the ends of the reed bundles while leaving the crown intact.
function thatch(m,x,z,b,r){
  const profile=[[1,.264],[.947,.535],[.793,.788],[.601,1.003],[.379,1.171],[.169,1.27],[0,1.313]];
  const straw=[0xc69256,0xd7a45e,0xad7241,0xce9252,0xe1b571,0xc28b50];
  for(let k=1;k<profile.length;k++){
    const [s,y]=profile[k-1],[t,h]=profile[k];
    const count=Math.max(10,Math.round(r*s*8.4));
    const low=[],high=[];
    for(let i=0;i<count;i++){
      const a=(i+.46*k)*tau/count;
      const point=(angle,radius,height)=>[x+Math.sin(angle)*radius*r,b+height*r,z-Math.cos(angle)*radius*r];
      low.push(point(a,s*(1.012+.03*m.random()),y-.049*m.random()));
      high.push(point(a+.022,t*.952,h+(t?.046:0)));
    }
    for(let i=0;i<count;i++){
      const j=(i+1)%count,c=straw[Math.floor(m.random()*straw.length)];
      const tip=.48+.23*m.random();
      m.face(low[i],high[i],low[j],c,1.14,tip,tip+.09);
      if(t)m.face(low[j],high[i],high[j],c,1.14,tip+.09,1.02);
      if(k<5&&i%2===0){
        // A loose straw tip descends over the darker, recessed course.
        const a=low[i],d=low[j],p=high[i];
        const end=[a[0]*.69+d[0]*.31,b+(y-.093)*r,a[2]*.69+d[2]*.31];
        const stem=[.68*a[0]+.32*p[0],.68*a[1]+.32*p[1],.68*a[2]+.32*p[2]];
        m.face(a,stem,end,0x976238,1.15,.81,.49);
      }
    }
  }
}

function home(m,x,z,r,yurt=false){
  const n=m.near?(r>5?20:14):6;
  const b=.74;
  m.round(x,z,b-.08,r*.91,r*.49,yurt?0xcbb18b:0x8b5e39,r*.88,n,false);
  if(yurt){
    m.round(x,z,b+.39*r,r,.58*r,0xeee1c3,.32*r,n);
    m.round(x,z,b+.94*r,.34*r,.18*r,beam,.25*r,n);
    if(m.near)for(const k of [.1,.36])m.round(x,z,b+k*r,r*.925,.22,beam,r*.926,n,false);
  }else if(m.near)thatch(m,x,z,b,r);
  else{
    const courses=[[1,.28],[.79,.77],[.36,1.12],[.06,1.28]];
    for(let i=1;i<courses.length;i++){
      const [s,y]=courses[i-1],[t,top]=courses[i];
      m.round(x,z,b+y*r,s*r*1.036,(top-y+.012)*r,0xcf9c5a,t*r*.944,n,i===courses.length-1);
    }
  }
  const d=z+r*1.066;
  if(m.near)m.box(x,z+r*.932,b,.429*r,.315*r,.387*r,timber,.92);
  m.lintel(x,d,b,.305*r,.346*r,timber);
  if(m.near){
    m.box(x,d-.148*r,b+.383*r,.39*r,.35*r,.138*r,timber,.618);
    m.box(x,d+.05,b+.31*r,.29*r,.19,.127*r,shadow,.74);
  }
}

function homestead(m){
  const berm=Array.from({length:32},(_,i)=>{
    const a=i*tau/32,r=20.86+Math.cos(4*a)*.67+m.random()*.63;
    return [r*Math.sin(a),-.86,-r*Math.cos(a)];
  });
  m.strip(berm,berm.map(([x,,z])=>[x*.96,.73,z*.96]),0xa36e43,true,.32);
  m.round(0,0,.68,19.4,.13,0xb17a47,18.72,18);
  const near=m.near,count=near?98:36;
  // An irregular double-bound stockade with larger posts at the entrance.
  const radius=17.62;
  for(let i=0;i<count;i++){
    const a=i*tau/count;
    if(Math.min(a,tau-a)<.18)continue;
    const x=Math.sin(a)*radius,z=Math.cos(a)*radius;
    const h=4.88+m.random()*1.06,r=.586;
    if(near){
      m.round(x,z,.65,r,h,[0x995d34,0x794529,0xb77b49,0x97633c][i%4],r*.94,6,false);
      m.round(x,z,h+.65,r*.94,1.33+.43*m.random(),i%3?0xd9a46b:0xc5894e,0,6);
    }else m.box(x,z,.67,3.26,1.55,h+.96,i%2?timber:0x956039,.91,a);
  }
  if(near){
    for(const y of [2.12,2.61,4.77]){
      for(let i=0;i<24;i++){
        const point=a=>[18.32*Math.sin(a),y,18.32*Math.cos(a)];
        m.bar(point(.18+i*(tau-.36)/24),point(.18+(i+1)*(tau-.36)/24),.147,reed);
      }
    }
    for(let i=1;i<=11;i++){
      const a=i*tau/12;
      const x=18.24*Math.sin(a),z=18.24*Math.cos(a);
      m.round(x,z,.67,.81,6.7,timber,.633,6,false);
      m.round(x,z,7.37,.633,1.08,reed,0,6);
    }
    for(let i=0;i<26;i++){
      const a=.32+i*.226,r=19+.75*m.random();
      m.round(r*Math.sin(a),r*Math.cos(a),.61,.42+.58*m.random(),.49+.48*m.random(),0xb08a5c,.21,5);
    }
  }
  // Broad panels, cross rails and rope wraps distinguish the gate at map scale.
  m.box(0,17.54,.64,6.8,.64,5.4,beam);
  for(const f of [-1,1]){
    m.round(f*3.29,17.67,.67,.785,7.54,timber,.59,7);
    m.round(f*3.29,17.67,8.19,.6,.96,reed,.105,7);
    if(near){
      for(let i=0;i<4;i++)m.box(f*(.42+i*.654),17.94,.8,.586,.24,5.03,i%2?0xa56636:0x93552c);
      m.bar([f*.24,1.5,18.22],[f*2.6,5.13,18.22],.148,reed);
      for(const y of [2.17,2.64,6.09,6.53])m.round(f*3.29,17.67,y,.821,.185,reed,.821,7,false);
      m.box(f*4.95,17.88,1.22,1.46,.51,5.28,0x993e23);
      for(const y of [2.16,3.51,4.87])m.box(f*4.95,18.16,y,1.46,.17,.26,0xe6b365);
      m.box(f*4.95,18.2,1.11,.18,.17,5.36,beam);
    }
  }
  for(const y of [1.46,5.46,6.21])m.box(0,18.11,y,6.8,.49,.33,timber);
  if(near)m.box(0,18.22,1,.29,.56,5.16,timber);
  home(m,-1.18,-8.32,6.55);
  home(m,9.59,-7.11,3.67);
  if(near)home(m,-11.61,-5.73,2.79);
  home(m,10.26,1.9,4.39);
  home(m,-10.29,2.86,4.48);
  home(m,-4.16,10.58,4.53);
  if(near){
    for(let i=0;i<12;i++){
      const a=i*tau/12;
      m.round(2.52+2.29*Math.sin(a),1.49+2.29*Math.cos(a),.78,.59,.48+m.random()*.25,0xb5a17e,.42,5);
    }
    m.round(2.52,1.49,.79,2.04,.19,0x473429,1.76,10);
    for(const f of [-1,1])m.bar([2.52+f*1.55,.91,1.03],[2.52-f*.44,4.55,1.42],.16,timber);
    m.bar([2.52,.91,2.92],[2.52,4.63,1.23],.155,beam);
    m.box(1.78,12.96,.805,3.88,7.46,.09,0xc18751,1,-.35);
    for(let i=0;i<14;i++){
      const a=2.95+i*.089;
      m.round(-4.39+5.41*Math.sin(a),-7.31-6.61*Math.cos(a),.78,.34,1.96+m.random()*.45,timber,.245,5);
    }
  }
  return m.finish(.319,.873);
}
// Family, wall, coping, roof, woodwork or cloth, and façade orientation.
// Keep the full leader key: owner indices can differ from the campaign roster.
const designs={
  shaka:['homestead'],
  qin:['gatehouse',0xc6a377,0xe8c491,0x394451,0x933f2c,.49],
  'han-wudi':['gatehouse',0xc09961,0xefcc88,0x4f3c39,0xaa4a34,.56],
  taizong:['gatehouse',0xceae84,0xebd1aa,0x3b4248,0xad5030,-.59],
  'wu-zetian':['gatehouse',0xdbbd97,0xe8c887,0x3b4352,0xac3520,.56],
  sejong:['gatehouse',0x968979,0xd4c8b2,0x364956,0x306764,-.49],
  tokugawa:['gatehouse',0x898273,0xf6e5bd,0x38424a,0x563c31,-.52],
  alexander:['classical',0xd0b590,0xf6dec2,0xb4764b,0x3b587c,.52],
  pericles:['classical',0xe0cfac,0xffebd1,0xba6234,0x345987,.49],
  augustus:['classical',0xc9a877,0xf1d7a3,0xa84927,0x852f27,-.52],
  caesar:['stockade',0x816445,0xc49b67,0xae5431,0xb82f22,-.56],
  genghis:['stockade',0x806342,0xb7915f,0x604330,0x442f25,-.46],
  cyrus:['persian',0xd6a56d,0xfcd097,0x94704d,0x29898e,-.58],
  darius:['persian',0xc79961,0xf2ca82,0xb47835,0x234b76,-.57],
  cleopatra:['pylon',0xd4c1a8,0xffebc8,0x63748a,0x447582,.55],
  hatshepsut:['pylon',0xd5a56e,0xf1d293,0x8d482d,0xb45432,.49],
  ramesses:['pylon',0xdab078,0xffdb9e,0x79332a,0xa12d1e,.42],
  ashoka:['cupola',0xbe8d54,0xf6ce8a,0xd8af72,0x794936,.50],
  chandragupta:['cupola',0x9f5337,0xe2aa79,0xca7755,0x743d2a,-.58],
  saladin:['round',0xc9ae82,0xebd4a2,0xa9895f,0x2b5940,.55],
  suleiman:['round',0xb9a78b,0xe6ceb2,0x536071,0x81282d,.51],
  'mansa-musa':['adobe',0xba7340,0xe5a763,0x805233,0x304574,-.47],
  elizabeth:['citadel',0x91897b,0xdbbd94,0x725546,0xa94e33,-.49],
  peter:['citadel',0xceb99b,0xfae2bd,0x386457,0xae5039,.53],
  pachacuti:['terraces',0x868176,0xb6a37c,0xd3a958,0x86713a,.51]
};

export function fortStyle(fort,defaults){
  if(Object.hasOwn(designs,fort.style))return fort.style;
  const key=defaults[fort.owner];
  return Object.hasOwn(designs,key)?key:'qin';
}

// Swept ridges and flared corners of the eastern gate pavilions.
function eaves(m,x,z,y,w,d,h,roof,trim){
  if(!m.near){
    m.box(x,z,y,w,d,h,roof,.23);
    return;
  }
  const corners=[[1,1],[.52,1],[0,1],[-.52,1],[-1,1],[-1,0],[-1,-1],[-.52,-1],[0,-1],[.52,-1],[1,-1],[1,0]];
  const ring=(width,depth,b,rise)=>corners.map(([u,v])=>[x+width*u*.5,b+rise*(u*v)**4,z+depth*v*.5]);
  const low=ring(w,d,y,.24*h),mid=ring(.65*w,.58*d,y+.28*h,.106*h);
  m.strip(ring(w,d,y-.25,.24*h),low,trim,false);
  m.strip(low,mid,roof,false,.08);
  m.strip(mid,ring(w*.48,.34,y+h,.08*h),roof,true,.06);
  m.box(x,z,y+h-.025,w*.594,.4,.34,roof);
  for(const f of [-1,1]){
    m.box(x+f*w*.284,z,y+h+.22,.36,.42,.5,trim,.42);
    for(let i=-3;i<=3;i+=2){
      const u=i/4;
      m.bar([x+u*w*.244,y+h+.06,z+f*.17],[x+u*w*.325,y+.3*h,z+f*d*.29],.072,0x807c78);
      m.bar([x+u*w*.325,y+.3*h,z+f*d*.29],[x+u*w*.5,y+.24*h*u**4,z+f*d*.5],.072,0x807c78);
    }
  }
}

function pavilion(m,x,z,y,w,d,stories,roof,accent,face){
  for(let k=0;k<stories;k++){
    const h=3.02,base=y+k*4.42;
    m.box(x,z,base,w,d,h,face);
    if(m.near){
      for(const f of [-1,1]){
        m.box(x,z+f*d*.5,base+.16,w+.28,.29,.35,accent);
        for(let i=-2;i<=2;i++){
          m.box(x+i*w*.238,z+f*d*.49,base,.32,.44,h,accent);
          if(i<2)m.box(x+(i+.5)*w*.238,z+f*d*.505,base+.83,w*.137,.14,1.16,beam);
        }
      }
      m.box(x,z,base+h-.45,w+.62,d+.62,.53,accent);
      m.box(x,z,base+h-.67,w+.33,d+.42,.25,brass);
    }
    eaves(m,x,z,base+h,w+2.8,d+2.37,2.04,roof,accent);
    w*=.75;d*=.74;
  }
}
function crown(m,x,z,y,r,roof,cap){
  const n=m.near?12:6;
  m.round(x,z,y,r,.41,cap,r*1.04,n);
  m.round(x,z,y+.39,r,.52*r,roof,r*.84,n,false);
  m.round(x,z,y+.38+.52*r,r*.84,r*.44,roof,r*.29,n);
  m.round(x,z,y+.3+.95*r,.17,.98,brass,.077,5);
}
function banner(m,x,z,y,c,h=3.68){
  m.box(x,z,y,1.43,.21,h,c);
  if(m.near){
    m.box(x,z+.09,y+.24,1.37,.13,.174,brass);
    m.box(x,z,y+h,1.88,.33,.24,beam);
    m.box(x,z+.15,y+h*.53,.61,.08,.61,brass,1,Math.PI*.25);
  }
}
function hall(m,x,z,w,d,h,rgb,roof,cap,classical=false){
  m.box(x,z,.62,w,d,h,rgb);
  m.box(x,z,h+.56,w+.62,d+.58,.38,cap);
  m.box(x,z,h+.94,w+1.04,d+1.04,2.56,roof,.156);
  if(!m.near)return;
  m.lintel(x,z+d*.5,.74,1.61,3.57,beam);
  for(const f of [-1,1]){
    for(let i=-1;i<=1;i++)m.box(x+f*w*.5,z+d*.28*i,h*.51,.24,.65,1.45,shadow);
    m.box(x+f*w*.295,z+d*.51,h*.51,1.02,.19,1.5,shadow);
  }
  if(classical){
    m.box(x,z+d*.5,.68,w,2.88,.58,cap);
    for(const i of [-3,-1,1,3])m.round(x+i*w*.133,z+d*.5+1.06,1.2,.379,h-.65,cap,.313,7);
    m.box(x,z+d*.5,h+.46,w+.5,3.46,.67,cap);
    m.box(x,z+d*.5,h+1.13,w+.88,3.44,1.58,roof,.145);
  }
}

function terrace(m,stone,top,roof,yaw){
  for(let i=0;i<3;i++){
    const w=32-6.35*i,d=26-5.5*i,y=i*3.18;
    m.box(0,i*-2,y-1.08,w,d,4.31,stone,.89);
    m.box(0,i*-2,y+3.17,w*.9,d*.9,.34,top);
    if(m.near)for(let j=-4;j<=4;j++){
      m.box(w*j*.094,i*-2+d*.449,y+2.61,w*.085,.45,.57,j%3?top:stone);
      for(const f of [-1,1])m.box(w*f*.465,i*-2+j*d*.093,y+1.19,.62,d*.086,1.24,j%3?stone:top);
    }
  }
  for(const f of [-1,1]){
    m.box(12.16*f,9.34,.04,6.7,8.68,7.3,stone,.78);
    m.box(f*3.2,11,.44,3,6,7.96,top,.77);
    m.box(f*8.03,5.08,6.53,4.25,4.57,2.63,stone);
    m.box(f*8.03,5.08,9.11,5.27,5.34,1.89,roof,.34);
    if(m.near){
      m.lintel(f*8.03,7.41,6.57,1.09,2.15,timber);
      m.box(f*4.13,-1.47,10.28,1.47,.53,2.26,shadow);
      for(let i=0;i<5;i++)m.box(f*12.16,13.22-i*.124,.57+1.33*i,5.74,.36,.27,top);
    }
  }
  m.box(0,11,7.61,9.04,5,1.78,top);
  m.lintel(0,10,.5,4.11,7.16,timber);
  m.box(-1,-5,9.49,11.42,6.85,3.79,stone);
  m.box(-1,-5,13.2,12.49,7.72,3.41,roof,.41);
  if(m.near){
    m.lintel(-1,-1.54,9.56,2.07,3.22,timber);
    for(let i=0;i<8;i++)m.box(0,8.33-i*.825,6.21+i*.46,4.93,.862,.483,top);
  }
  return m.finish(yaw);
}
function bastion(m,x,z,style,family,wall,top,roof,accent){
  const east=family==='gatehouse',round=family==='round'||family==='cupola';
  const tall=family==='classical'||family==='persian';
  const h=tall?9.78:family==='citadel'?6.65:family==='adobe'?8.97:7.16;
  const w=family==='citadel'?7.25:round?6.31:5.35;
  const r=w*.5;
  function course(y,width,height,c,taper=1){
    if(round)m.round(x,z,y,width*.5,height,c,width*.5*taper,m.near?12:7);
    else m.box(x,z,y,width,width,height,c,taper);
  }
  course(.28,w,h-.26,wall,family==='citadel'?.79:.92);
  course(h-.02,w*.978,.63,top,1.03);
  if(m.near){
    course(.51,w*1.046,.72,top,.962);
    course(h-1.09,w*.959,.34,top);
    for(const f of [-1,1]){
      m.box(x+f*r*.939,z,h-3.5,.29,.41,1.61,shadow);
      m.box(x,z+f*r*.939,h-3.5,.41,.29,1.61,shadow);
    }
  }
  if(east||family==='stockade'||style==='peter'){
    const timbered=family==='stockade'||style==='peter';
    const cap=style==='peter'?3.32:1.55;
    m.box(x,z,h+.49,w*.69,w*.69,cap,style==='peter'?accent:timbered?timber:top);
    if(m.near)for(const f of [-1,1])m.box(x,z+f*w*.35,h+cap*.5,w*.46,.24,.86,shadow);
    if(timbered)m.box(x,z,h+cap+.41,w*.96,w*.96,style==='peter'?4.21:2.2,roof,.15);
    else eaves(m,x,z,h+cap+.36,w*1.16,w*1.16,1.92,roof,accent);
  }else if(family==='cupola'){
    course(h+.6,w*.762,1.22,wall);
    crown(m,x,z,h+1.81,r*.89,roof,top);
  }else if(m.near){
    if(round){
      for(let i=0;i<10;i++)m.box(x+r*.795*Math.sin(i*tau/10),z+r*.795*Math.cos(i*tau/10),h+.56,.983,1.19,1.15,wall,1,i*tau/10);
    }else{
      for(const f of [-1,1])for(const g of [-1,1]){
        m.box(x+f*r*.77,z+g*r*.77,h+.54,1.19,1.19,1.23,wall);
      }
      for(const f of [-1,1]){
        m.box(x+f*r*.77,z,h+.54,1.21,1.05,1.23,wall);
        m.box(x,z+f*r*.77,h+.54,1.05,1.21,1.23,wall);
      }
    }
  }
  if(m.near&&(style==='pericles'||style==='alexander'||style==='ramesses'))banner(m,x+.72,z+r*.99,h-4.16,accent);
  if(m.near&&style==='ramesses'){
    m.box(x,z,h+.63,w*.49,w*.49,1.94,top);
    m.box(x,z,h+2.51,w*.58,w*.58,.71,roof);
  }
}

function curtain(m,wood,adobe,wall,top){
  for(let side=0;side<4;side++){
    const yaw=side*Math.PI/2,s=Math.sin(yaw),c=Math.cos(yaw);
    const box=(x,z,y,w,d,h,rgb,taper=1)=>m.box(x*c+z*s,z*c-x*s,y,w,d,h,rgb,taper,yaw);
    for(const f of side===0?[-1,1]:[0]){
      const width=f?10.5:24.8,center=f*7.58;
      box(center,12.08,.34,width,3.22,5.66,wall,.948);
      box(center,12.08,5.87,width,3.35,.57,top);
      if(!m.near)continue;
      box(center,13.61,.51,width,.62,.93,top,.88);
      box(center,13.64,4.89,width,.37,.29,top);
      if(!wood&&!adobe){
        // Short, staggered seams and wedge-shaped buttresses break the long
        // runs of stone without building a mesh for every masonry block.
        for(const sign of [-1,1]){
          const px=center+sign*width*.235;
          box(px,13.72,.52,1.06,1.13,4.47,wall,.55);
          box(px,13.77,4.7,.83,.81,.29,top);
        }
        for(let row=0;row<4;row++){
          const y=1.5+.85*row;
          const point=(x,h)=>[x*c+13.714*s,h,13.714*c-x*s];
          for(let x=center-width*.5+(row%2?.66:1.86);x<center+width*.5-1;x+=2.7){
            const a=point(x,y),b=point(x+1.98,y),d=point(x,y+.71);
            m.face(a,b,point(x,y+.09),wall,.49,.6,.82);
            m.face(a,point(x+.09,y),d,wall,.59,.55,.73);
          }
        }
      }
      const count=f?6:13;
      for(let i=0;i<count;i++){
        const p=center+width*((i+.5)/count-.5);
        if(wood){
          for(const delta of [-.49,.49])box(p+delta,13.59,.57,.83,.64,5.78+m.random()*.72,i%2?timber:0x875b3b,.94);
          box(p,13.99,2.15,width/count,.17,.26,reed);
        }else{
          box(p,13.12,6.24,1.12,1.24,adobe?1.67:1.02,wall,adobe?.34:.96);
          if(i%3===1)box(p,13.63,2.89,.34,.19,1.28,shadow);
          if(adobe&&i%2)box(p,13.68,.58,.91,1.42,6.68,wall,.51);
        }
      }
    }
  }
}

// Recesses are painted on the vertical face. The arch trim sits proud of
// the wall, with a pointed crown and alternating voussoirs.
function lancet(m,x,z,y,w,h,yaw,trim,band){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const pt=(u,v,t)=>[x+u*c+t*s,y+v,z-u*s+t*c];
  const loop=[[.5,0],[.5,.63],[.36,.83],[0,1],[-.36,.83],[-.5,.63],[-.5,0]];
  const inner=loop.map(([u,v])=>pt(u*w,v*h,.064));
  const outer=loop.map(([u,v])=>pt(u*w*1.26,v*h*1.12,.146));
  for(let j=1;j<loop.length;j++){
    const color=j%2?trim:band;
    m.face(inner[j-1],inner[j],pt(0,h*.42,.064),shadow,.94,.62,.68);
    m.face(inner[j-1],outer[j-1],inner[j],color);
    m.face(inner[j],outer[j-1],outer[j],color);
  }
  m.face(inner[6],inner[0],pt(0,h*.42,.064),shadow);
  m.box(x,z,y-.09,w*1.46,.45,.24,trim,1,yaw);
}

// Drum, ribbed lead roof and arcaded keep, shared by the domed styles.
function domedKeep(m,style,wall,top,roof,accent){
  const z=-3.83,band=style==='suleiman'?0x995442:accent;
  m.box(0,z,.61,11.01,9.43,9.66,wall);
  m.box(0,z,8.79,11.45,9.88,.51,band);
  m.box(0,z,10.19,11.81,10.23,.61,top);
  m.round(0,z,10.79,4.78,1.98,wall,4.64,m.near?16:8);
  const y=12.72,r=4.61;
  crown(m,0,z,y,r,roof,top);
  for(const f of [-1,1])hall(m,f*7.33,4.72,4.84,5.41,3.37,wall,roof,top);
  if(!m.near){
    for(const f of [-1,1]){
      m.box(f*5.48,z,6.07,.26,1.51,2.13,shadow);
      m.box(f*2.53,.88,6.07,1.41,.26,2.13,shadow);
    }
    return;
  }
  m.box(0,z,5.1,11.43,9.92,.41,top);
  m.box(0,z,9.42,11.51,10.02,.36,band);
  for(const f of [-1,1])for(const g of [-1,1]){
    m.box(f*5.36,z+g*4.58,.64,.93,.94,9.84,top);
    m.box(f*5.36,z+g*4.58,10.23,1.19,1.17,1.32,band);
    m.round(f*5.36,z+g*4.58,11.53,.86,1.38,roof,.13,6);
  }
  for(let side=0;side<4;side++){
    const a=side*tau/4,c=Math.cos(a),s=Math.sin(a),d=side%2?5.505:4.715;
    for(let j=-1;j<=1;j++){
      const offset=j*(side%2?2.64:3.1),x=c*offset+s*d,t=z-s*offset+c*d;
      lancet(m,x,t,5.93,1.32,2.42,a,top,band);
      if(side===0&&j===0)lancet(m,x,t,.82,2.36,3.83,a,top,band);
      else lancet(m,x,t,2.21,1.06,2.13,a,top,top);
    }
  }
  for(let j=0;j<12;j++){
    const a=j*tau/12,c=Math.cos(a),s=Math.sin(a);
    m.box(4.58*s,z+4.58*c,11.16,.68,.36,1.26,shadow,1,a);
    const pt=(radius,h)=>[radius*s,y+h,z+radius*c];
    m.bar(pt(r,.43),pt(r*.84,.39+.52*r),.095,0x9babb0);
    m.bar(pt(r*.84,.39+.52*r),pt(r*.29,.38+r*.96),.086,0x9babb0);
  }
  m.round(0,z,y+4.68,.62,.81,brass,.16,8);
  m.round(0,z,y+5.41,.14,1.14,brass,.021,6);
  for(let j=0;j<4;j++)m.box(0,2.84-j*.5,.68,3.47,.52,.1+j*.14,top);
  for(const f of [-1,1]){
    m.box(3.04*f,3.46,.7,.49,.48,3.61,beam);
    m.box(3.04*f,3.46,4.24,.92,.95,.37,brass);
  }
}

function gateway(m,style,family,wall,top,roof,accent){
  const east=family==='gatehouse',adobe=family==='adobe';
  const egypt=family==='pylon',persian=family==='persian';
  const high=egypt||persian||family==='citadel';
  const h=high?11.24:7.68;
  const gate=family==='citadel'||style==='qin'||style==='han-wudi'?accent:wall;
  // Leave a true recess between the two gate piers.
  for(const f of [-1,1]){
    const x=f*(high?4.19:3.9),w=high?4.45:3.29;
    m.box(x,12.49,.48,w,5.45,h,gate,egypt?.82:.96);
    m.box(x,12.49,h+.29,w*1.05,5.71,.65,top);
    if(m.near){
      m.box(x,12.49,.56,w*1.04,5.63,.83,top);
      m.box(x,15.16,3.54,.51,.24,1.66,shadow);
      if(egypt||persian||adobe||style==='suleiman'||style==='saladin'||style==='alexander')
        banner(m,x,15.19,h-5.73,accent,4.65);
      if(egypt||persian){
        m.box(x,14.96,h-.72,w,.37,.63,accent);
        m.box(f*2.41,15.51,.61,.81,.99,h-.81,top,.87);
      }
      if(adobe)for(let i=0;i<4;i++)m.box(x,15.39,3+i*1.55,.31,1.73,.36,beam);
    }
  }
  m.box(0,11.42,.54,5.69,.73,5.84,shadow);
  m.box(0,12.44,5.94,5.15,5.26,h-5.13,gate);
  m.box(0,12.46,h+.28,5.23,5.44,.71,top);
  m.box(0,14.2,-2.45,4.49,2.92,3.14,wall);
  if(m.near)for(let i=0;i<5;i++)m.box(0,19.47-i*.87,-2.47,4.65,.92,2.68+.124*i,top);
  else m.box(0,17.8,-2.45,4.49,4.44,2.87,top);
  if(m.near){
    for(const f of [-1,1]){
      m.box(f*1.05,11.91,.69,2.02,.26,4.85,timber);
      for(const y of [1.54,3.92])m.box(f*1.05,12.11,y,1.99,.22,.31,beam);
      m.box(f*2.24,15.13,.69,.44,.69,5.35,top);
      if(east||family==='citadel')for(let i=0;i<2;i++)
        m.box(f*(3.21+1.92*i),15.18,.77,.43,.38,h-.49,east?accent:top);
    }
    m.box(0,15.09,5.86,5.31,.52,.63,top);
    m.box(0,15.09,6.55,3.36,.46,.61,accent);
  }
  if(east){
    pavilion(m,0,12.37,h+.91,9.48,4.69,1,roof,accent,top);
  }else if(family==='cupola'||style==='peter'){
    m.box(0,12.42,h+.89,6.24,5.67,2.85,gate);
    if(style==='peter')m.box(0,12.42,h+3.67,7.42,6.74,6.11,roof,.091);
    else crown(m,0,12.42,h+3.67,3.45,roof,top);
  }else if(family==='round'){
    // A projecting watch gallery and a pair of roofed corner sentries.
    m.box(0,12.49,h+.88,11.96,6.01,.48,roof);
    for(const f of [-1,1]){
      m.round(f*4.12,12.62,h+1.29,1.93,2.37,wall,1.86,8);
      m.round(f*4.12,12.62,h+3.59,2.33,3.62,roof,.12,8);
      if(m.near){
        m.round(f*4.12,12.62,h+7.17,.18,.87,brass,.04,6);
        m.box(f*4.12,14.44,h+1.81,.52,.28,1.34,shadow);
        m.box(f*5.96,12.62,h+1.81,.27,.55,1.34,shadow);
      }
    }
    if(m.near){
      for(let i=-2;i<=2;i++)m.box(i*.97,14.64,h+1.22,.61,1.08,1.11,top);
      for(let i=-3;i<=3;i++){
        const a=i*.36;
        m.box(2.05*Math.sin(a),15.16,4.02+2.05*Math.cos(a),.81,.96,.54,i%2?top:wall,1);
      }
    }
  }else if(style==='elizabeth'){
    m.box(0,12.34,h+.92,8.25,5.03,2.26,accent);
    m.box(0,12.34,h+3.11,9.32,5.91,3.37,roof,.47);
    for(const f of [-1,1])m.box(f*3.1,12.76,h+3.16,.91,1.43,3.62,accent);
  }else if(m.near){
    for(let i=-4;i<=4;i++)m.box(i*1.36,14.5,h+.91,.81,1.04,1.09,wall,adobe?.46:.95);
  }
}

// Military districts have a courtyard or a recessed hatch even at map scale.
// Build them on the same footprint as the other district miniatures.
export function militaryDistrict(key,near){
  const m=new Masonry(near);
  if(key==='barracks'){
    const wall=0xc09e70,stone=0xe5c997,roof=0x873829;
    m.box(0,0,-3,34,28,3.77,0x947750,.96);
    m.box(0,0,.74,31,25,.31,0xc2a06c);
    hall(m,-3,-6,14,7,6.6,stone,roof,beam,true);
    for(const side of [-1,1]){
      m.box(side*15,0,.7,1.35,25,3.4,wall);
      m.box(side*8.85,12,.7,12.5,1.6,3.8,wall);
      m.box(side*8.85,12,4.5,12.9,1.88,.48,stone);
      for(const z of [-11,11]){
        const x=side*14;
        m.box(x,z,.7,4.6,4.6,6.8,wall,.86);
        m.box(x,z,7.5,4.8,4.8,1.84,beam);
        m.box(x,z,9.3,5.8,5.8,2.45,roof,.21);
        if(near)for(const f of [-1,1])m.box(x+f*.96,z+2.41,8.09,.56,.12,.95,shadow);
      }
      for(const z of [-2,3.7]){
        const x=side*10.2;
        m.box(x,z,1,6,4.32,2.76,0xede0bd,.26);
        if(near)m.box(x,z+1.67,1,1.52,.77,2.1,beam,.13);
      }
      m.box(side*3.1,12,.76,1.42,2.56,5.26,stone);
      if(near){
        banner(m,side*4.95,13,1.6,0x9c3024,2.76);
        for(let i=0;i<5;i++)m.box(side*(5.9+i*1.6),12,4.94,1,1.55,.86,wall);
        for(let i=0;i<4;i++)m.box(side*5.4,i*2.1,1,.24,.24,2.86,timber);
        m.box(side*5.4,3.1,2.62,.4,7.44,.42,timber);
      }
    }
    m.box(0,12,5.75,7.74,2.75,.94,beam);
    m.box(0,12,6.68,8.7,3.3,1.6,roof,.45);
    m.box(0,-12,.67,28,1,3.2,wall);
    m.round(1,1,1,.24,12.7,beam);
    m.round(1,1,13.7,.46,.79,brass,.12);
    m.box(3.5,1,10.35,5,.2,3.1,0xb92e19);
    m.box(3.5,1.12,11.66,5,.09,.27,brass);
    if(near)for(let i=0;i<5;i++)m.box(0,3+i*1.9,1.05,3.7,1.73,.09,i%2?0xcdb385:0xe2cda4);
  }else{
    const ring=near?32:14,steel=0x596772,rim=0xb0b0a2;
    m.round(0,0,-3,18,4.1,0x68735a,17,ring);
    m.round(-1,2,1,11.5,.61,steel,11.2,ring);
    m.round(-1,2,1.61,10.8,.31,rim,10.8,ring);
    m.round(-1,2,1.92,8.64,.3,0x242e32,8.64,ring);
    m.round(-1,2,2.23,7.2,.8,0x777f75,6.9,ring);
    m.box(-1,2,3,.25,13,.11,0x242831);
    m.box(5,-10,1,12,6.7,4.74,0x7d846e,.88);
    m.box(5,-10,5.7,11.8,6.6,.5,rim);
    m.box(5,-6.82,3.1,9,.29,1.33,0x1b3740);
    m.round(7,-10,6.2,.31,7,steel);
    m.round(7,-10,13.2,.46,.64,0xd04c32);
    // A raised maintenance gallery and fenced service spur break up the
    // circular embankment without covering the animated hatch centre.
    m.box(-8.5,-8,1,6,5,2.85,0x77857e,.85);
    m.box(-8.5,-8,3.85,6.17,5.28,.51,rim);
    m.box(-1,13.27,1.14,5.38,6.13,.16,steel);
    m.box(5,-6.49,4.48,10,.94,.46,0xe79645);
    for(const x of [-13,11])m.box(x,0,1,2.1,9,2.37,rim);
    if(near){
      for(let i=-2;i<=2;i++)m.box(5+i*1.81,-6.55,3.13,.23,.26,1.41,rim);
      for(const x of [1.61,4.18]){
        m.box(x,-9.44,6.18,2.07,3.21,.72,0x48545a);
        for(let i=-1;i<=1;i++)m.box(x+i*.51,-9.44,6.91,.24,2.89,.16,rim);
      }
      for(const x of [-9.85,-7.11]){
        m.round(x,-8,4.26,1.09,1.32,steel);
        m.round(x,-8,5.58,1.14,.37,0xf1bb4c);
        m.round(x,-8,5.95,.81,.12,shadow);
      }
      for(const s of [-1,1]){
        for(let i=0;i<5;i++)m.box(-1+s*(1.03+i*1.13),2,3.06,.17,11.3-i*.92,.14,steel);
        m.box(-1+s*5.94,2,3.08,.74,3.02,.31,0xde9f41);
        m.box(-1+s*2.43,13.36,1.31,.25,5.54,.14,0xe4c35c);
        m.round(-1+s*3.64,12.76,1.04,.3,1.54,steel);
        m.round(-1+s*3.64,12.76,2.58,.36,.44,0xff7439);
      }
      for(let i=0;i<27;i++){
        const a=.32+i*(tau-.64)/26,x=Math.sin(a)*15.45,z=Math.cos(a)*15.45;
        m.box(x,z,1.09,.23,.27,2.29,rim,1,a);
        m.box(x,z,3.38,.33,.38,.28,i%3?steel:0xec7a3e,1,a);
        if(!i)continue;
        const b=a-(tau-.64)/26;
        for(const h of [1.64,3.04])m.bar([Math.sin(b)*15.45,h,Math.cos(b)*15.45],[x,h,z],.106,steel);
      }
      for(let i=0;i<24;i++){
        const a=i*tau/24;
        m.box(-1+Math.sin(a)*9.42,2+Math.cos(a)*9.42,1.93,1.49,.84,.13,i%2?0xedb340:0x35373a,1,a);
      }
      for(let i=0;i<4;i++)m.box(7,-10,8+i*1.04,3.74-i*.42,.18,.2,rim);
      for(const x of [-13,11])for(let i=-2;i<=2;i++)m.box(x,i*1.42,3.37,1.4,.75,.11,steel);
    }
  }
  return m.finish(key==='barracks'?-.37:.24);
}

// A timber quartermaster's store, canvas roof, signal pennant and cargo.
// Reuse the map's batched architecture shader and the same mesh for the sprite.
export function depotModel(near,damaged=false){
  const m=new Masonry(near),roof=damaged?0x4e4842:0x276c66,edge=damaged?0x776351:0xecbb66;
  m.round(0,0,-1.2,15,1.85,0x846548,13.7,12);
  m.round(0,0,.64,13.3,.23,0xb59261,13,12);
  m.box(-2,-2,1,19,12,1.4,beam);
  m.box(-2,-2,2.4,17.7,10.6,6.8,damaged?0x755040:0x99643b);
  m.box(-2,3.45,2.35,8,.26,6.91,shadow);
  for(const x of [-10.8,-6,2,6.8])m.box(x,3.58,2,.52,.58,7.3,timber);
  for(const z of [-7,-2,3])m.box(7,z,2.2,.56,.56,7,beam);
  for(let i=0;i<3;i++)m.box(-2,4.42+i*.77,1,8.8,.84,1.32-i*.43,0xa7794c);
  const top=damaged?2.35:5.25;
  m.box(-2,-2,9.05,21,14,.46,edge);
  m.strip([[8.5,9.5,5],[-12.5,9.5,5],[-12.5,9.5,-9],[8.5,9.5,-9]],
          [[6,9.5+top,-1.6],[-10,9.5+top,-1.6],[-10,9.5+top,-2.4],[6,9.5+top,-2.4]],roof);
  m.box(-2,-2,9.5+top,16.9,1,.36,edge);
  if(near){
    for(const x of [-9,-5,1,5])m.bar([x,-0.01+9.5+top,-2],[x,9.6,5.16],.095,0xe6cd95);
    for(const x of [-10.6,-5.85,1.86,6.6]){
      m.bar([x,8.87,4],[x+(x<0?-1:1),6.6,4],.15,beam);
      m.box(x,3.55,2,.79,.85,.53,brass);
    }
    for(const side of [-1,1])for(let i=0;i<4;i++)m.box(-2+side*6.54,3.5,3+i*1.26,4.06,.14,.16,beam);
    m.box(-2,3.95,7.74,6.5,.38,1.21,0x713922);
    m.box(-2,4.2,8.12,4,.23,.42,edge);
  }
  const crate=(x,z,h)=>{
    m.box(x,z,h,3.5,3.3,3.3,0xbb7840);
    for(const s of [-1,1]){
      m.box(x+s*1.36,z,h,.32,3.44,3.46,beam);
      m.box(x,z+1.69,h+1.51+s*1.38,3.44,.18,.31,0xe5b16f);
    }
    if(near)m.bar([x-1.35,h+.3,z+1.8],[x+1.35,h+3,z+1.8],.18,0xe7bc85);
  };
  for(const [x,z,h] of [[4,6,1],[8,6,1],[6.3,6,4.46],[-9,6,1],[-4,2,2.34]])crate(x,z,h);
  for(const [x,z] of [[10,-3],[10,1],[-9,9],[-5.4,9.15]]){
    m.round(x,z,1,1.48,1.77,timber,1.73);m.round(x,z,2.77,1.73,1.77,0xa46a3b,1.48);
    for(const h of [1.6,3.79])m.round(x,z,h,1.65,.27,0x454347);
    if(near)m.round(x,z,4.55,1.34,.08,0xd09a5c);
  }
  const mast=damaged?7:19;
  m.round(9,-6,.85,.39,mast,beam,.25);
  m.round(9,-6,mast+.82,.59,.77,brass,.35);
  if(!damaged){
    m.box(11.15,-6,15.5,4.45,.3,3.52,0x962f20);
    m.box(15.11,-5.39,15.33,3.76,.23,3.55,0xce4f29,1,-.32);
    m.bar([10,16.35,-5.77],[11.24,17.94,-5.77],.31,0xffde92);
    m.bar([11.24,17.94,-5.77],[12.5,16.35,-5.77],.31,0xffde92);
  }else for(const z of [-5,0,5])m.bar([9,1.5,z],[12,1,z+3],.41,shadow);
  return m.finish(-.34);
}

export function fortificationModel(style,near){
  const m=new Masonry(near);
  const [family,wall,top,roof,accent,yaw]=designs[style];
  if(family==='homestead')return homestead(m);
  if(family==='terraces')return terrace(m,wall,top,roof,yaw);
  m.box(0,0,-2.65,30.47,30.47,3.29,0x907254,.98);
  m.box(0,0,.57,27.63,27.63,.144,0xc4a574);
  curtain(m,family==='stockade',family==='adobe',wall,top);
  for(const f of [-1,1])for(const g of [-1,1])bastion(m,f*12,g*12,style,family,wall,top,roof,accent);
  gateway(m,style,family,wall,top,roof,accent);
  if(family==='gatehouse'){
    const high=style==='han-wudi'||style==='tokugawa'||style==='wu-zetian';
    const x=style==='han-wudi'?-3.24:0;
    m.box(x,-4.34,.67,high?10.46:14.48,9.24,high?6.12:3.66,wall,.851);
    pavilion(m,x,-4.34,high?6.73:4.28,high?8.27:12.44,7.46,style==='tokugawa'?3:high?2:1,roof,accent,top);
    for(const f of [-1,1])hall(m,f*6.59,4.19,4.68,6.04,2.72,top,roof,accent);
  }else if(style==='genghis'){
    home(m,-5.42,-3.82,4.44,true);
    home(m,4.32,3.05,4.39,true);
    m.box(5.26,-5.36,.69,5.91,4.99,10.18,timber,.83);
    m.box(5.26,-5.36,10.8,6.15,5.32,2.58,top);
    m.box(5.26,-5.36,13.29,7.17,6.23,2.97,roof,.11);
  }else if(family==='cupola'||family==='round'){
    domedKeep(m,style,wall,top,roof,accent);
  }else if(family==='adobe'){
    for(let i=-1;i<=1;i++){
      const h=i?9.07:13.67;
      m.box(i*5.13,-4.07,.65,5.43,7.31,h,wall,.66);
      if(m.near)for(let k=1;k<=4;k++)m.box(i*5.13,-.66,k*h/5,4.84,1.63,.32,beam);
      m.box(i*5.13,-4.07,h+.64,4.13,5.15,2.22,top,.24);
    }
  }else{
    const classical=family==='classical'||family==='persian';
    hall(m,0,-4.77,11.51,7.32,style==='caesar'?4.1:style==='pericles'?9.37:7.44,top,roof,wall,classical);
    for(const f of [-1,1])hall(m,f*6.84,3.85,5.25,7.54,3.81,wall,roof,top);
    if(m.near&&family==='stockade')for(const f of [-1,1])banner(m,f*11.99,14.88,3.64,accent);
    if(m.near&&family==='persian'){
      for(let i=-2;i<=2;i++)m.box(i*2.51,-4.73,8.71,1.88,6.73,1.68,wall);
    }
    if(m.near&&family==='pylon'){
      for(const f of [-1,1])for(let i=-1;i<=1;i++)
        m.box(f*13.61,i*5.08,.61,2.46,2.12,6.54,wall,.48);
    }
    if(m.near&&style==='elizabeth'){
      for(const f of [-1,1]){
        m.box(f*4.57,-5.86,7.95,1.38,1.65,3.79,accent);
        m.box(f*4.57,-5.86,11.69,1.63,1.91,.5,top);
      }
    }
  }
  return m.finish(yaw,.919);
}
