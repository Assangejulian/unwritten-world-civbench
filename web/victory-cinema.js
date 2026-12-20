// All dimensions are local to the miniature. Time is supplied by the theater.
import * as T from './vendor/three/three.module.js';
import {noiseField,planet,random,sky,smooth} from './space-landscapes.js';
import {buildHall} from './victory-halls.js';
import {timelineFor} from './victory-chronicle.js';

const {sin,cos,PI}=Math,TAU=2*PI;
const V=(...v)=>new T.Vector3(...v);
const gold=0xe7af50,silver=0xcad5da,brass=0x946337,basalt=0x162334;
function group(parent,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
}
function mesh(parent,shape,mat,x=0,y=0,z=0){
  const m=new T.Mesh(shape,mat.isMaterial?mat:new T.MeshStandardMaterial({color:mat}));
  parent.add(m);m.position.set(x,y,z);return m;
}
const lit=color=>new T.MeshBasicMaterial({color});
const metal=color=>new T.MeshStandardMaterial({color,roughness:.29,metalness:.43});
const band=(p,r,w,m,y=0)=>{const b=mesh(p,new T.TorusGeometry(r,w,10,96),m,0,y);b.rotation.x=PI/2;return b;};
const column=(p,r,h,m,y=0,x=0,z=0)=>mesh(p,new T.CylinderGeometry(r,r,h,64),m,x,y,z);

// Batch repeating architectural elements without flattening the moving assemblies.
function parts(parent,shape,material=0xffffff){
  const transforms=[],colors=[],tmp=new T.Object3D();
  function put(x,y,z,w,h,d,c,rx=0,ry=0,rz=0){
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(rx,ry,rz,'YXZ');
    tmp.updateMatrix();transforms.push(tmp.matrix.clone());colors.push(new T.Color(c));
  }
  put.finish=()=>{
    const m=new T.InstancedMesh(shape,material.isMaterial?material:new T.MeshStandardMaterial({color:material}),transforms.length);
    transforms.forEach((a,i)=>{m.setMatrixAt(i,a);m.setColorAt(i,colors[i]);});
    parent.add(m);return m;
  };
  return put;
}
const boxes=(p,m)=>parts(p,new T.BoxGeometry(),m);
function studio(scene,ambient,key,rim){
  scene.add(new T.HemisphereLight(ambient,0x826354,1.1));
  for(const [c,i,x,y,z] of [[key,3.6,-7,9,5],[rim,5,3,5,-7],[0x89bfff,.62,5,2,4]]){
    const lamp=new T.DirectionalLight(c,i);lamp.position.set(x,y,z);scene.add(lamp);
  }
}
function frame(camera,eye,focus,angle,minAspect=1.1){
  camera.position.copy(eye).sub(focus).multiplyScalar(Math.max(1,minAspect/camera.aspect)).add(focus);
  camera.fov=angle;camera.lookAt(focus);
}
function shine(p,hex,scale,x,y,z){
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d'),gradient=g.createRadialGradient(64,64,0,64,64,64);
  for(const [at,a] of [[0,1],[.06,.73],[.22,.25],[.53,.055],[1,0]])gradient.addColorStop(at,'rgba(255,255,255,'+a+')');
  g.fillStyle=gradient;g.fillRect(0,0,128,128);
  const f=new T.Sprite(new T.SpriteMaterial({color:hex,map:new T.CanvasTexture(c),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  f.position.set(x,y,z);f.scale.setScalar(scale);p.add(f);return f;
}
function motes(scene,span,n,fall){
  const rand=random(818),tmp=new T.Object3D(),dust=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({color:0xffda82,side:T.DoubleSide}),n);
  scene.add(dust);dust.frustumCulled=false;
  const data=Array.from({length:n},()=>[rand(),rand(),rand(),rand()]);
  return t=>{
    data.forEach(([u,v,w,k],i)=>{
      const s=(fall?.028:.006)+k*(fall?.085:.024);
      tmp.position.set((u-.5)*span+sin(k*9+t*1.7)*span*.038,
        ((v+t*(fall?-.1:.037)*(.5+k)+3)%1)*span*.64-(fall?0:span*.27),(w-.5)*span+(fall?7:0));
      tmp.scale.set(s,s*(fall?1.9:1),s);tmp.rotation.set(v*9+t*3,w*7+t*4,u*5+t*2);
      tmp.updateMatrix();dust.setMatrixAt(i,tmp.matrix);
    });dust.instanceMatrix.needsUpdate=true;
  };
}

// The horizon rolls into view from between the spokes of a rotating orbital city.
function orbital(scene,camera){
  const field=noiseField(),sun=V(-.6,.32,-1).normalize();
  const backdrop=sky(scene,field,'arrival',sun),spin=planet(scene,field,[34,-78,-133],91);
  studio(scene,0x94b8db,0xffedd6,0x70c9ff);
  const hub=group(scene);hub.rotation.set(.95,.12,-.44);
  const rotor=group(hub),body=boxes(rotor,metal(0xffffff)),light=boxes(rotor,lit(0xffffff));
  const navy=0x284576;
  for(const r of [6.85,8.25]){
    band(rotor,r,.19,metal(silver));
    for(const h of [-.48,.48])band(rotor,r,.038,lit(0x75e8ff),h);
  }
  for(let i=0;i<96;i++){
    const a=i*TAU/96;
    const at=(put,r,h,w,b,d,c)=>put(r*sin(a),h,r*cos(a),w,b,d,c,0,a);
    at(body,7.55,0,.483,i%4?.91:1.17,1.42,i%4?silver:0x586273);
    at(body,7.56,.5,.41,.14,1.1,i%8?navy:gold);
    for(let j=-1;j<=1;j+=2)at(light,8.28,j*.214,.36,.103,.035,i%9?0xb8efff:0xffba4d);
    if(i%12===0){
      at(body,3.95,0,.42,.43,6.12,silver);
      at(light,4,.23,.074,.02,6,0x56dafa);
      at(body,9.15,0,.14,.14,2,brass);
      for(const k of [-1,1])for(let j=0;j<4;j++){
        const r=9.34+j*.52;
        body(r*sin(a)+k*.73*cos(a),0,r*cos(a)-k*.73*sin(a),1.34,.064,.49,0x253976,0,a);
      }
    }
  }
  body.finish();light.finish();
  column(hub,.87,6.1,metal(silver));
  for(const s of [-1,1]){
    for(const [r,h,y,c] of [[1.28,.42,1.4,navy],[1.19,.17,1.74,gold],[1.35,.6,2.66,silver],[.41,2.25,4.1,basalt],[.65,.65,4.75,silver]]){
      column(hub,r,h,metal(c),s*y);
    }
    band(hub,1.37,.07,lit(0x7eecff),s*2.7);
    shine(hub,0x53cbff,3,0,s*5.15,0);
  }
  const fleet=[];
  for(let i=0;i<5;i++){
    const ship=group(scene);
    mesh(ship,new T.ConeGeometry(.21,1.2,5),silver).rotation.x=-PI/2;
    for(const s of [-1,1])mesh(ship,new T.BoxGeometry(.43,.05,.34),navy,s*.32,0,.23);
    shine(ship,0x6de9ff,1.5,0,0,.58);
    fleet.push(ship);
  }
  shine(scene,0xffe2ae,67,-62,21,-136);
  return t=>{
    const u=smooth(0,9.8,t)*.66+t*.034;
    rotor.rotation.y=-.27*t;hub.rotation.z=-.44+.19*u;
    for(const [i,ship] of fleet.entries()){
      ship.position.set(7.1+i*1.35-t*.17,3.2+i*.52+t*.34,15-t*4.6-Math.abs(i-2)*2.6);
    }
    frame(camera,V(-7+13*u,6-3*u,9.3+22*u),V(-4+7*u,1-2*u,1-u),54-10*u,1.12);
    camera.rotateZ(.16*(1-u));backdrop(camera,t);spin(t);
  };
}

// A double bulb empties over the engraved dial. Sand in both cones is
// proportional to elapsed time by volume, including at the last grain.
function chronometer(scene,camera,info){
  scene.background=new T.Color(0x050c1c);scene.fog=new T.FogExp2(0x081223,.037);
  studio(scene,0xb7c7ff,0xffd5a1,0xffb357);
  const goldMat=metal(gold),dark=metal(basalt),ivory=lit(0xffd997),glint=shine(scene,0xffa73e,4,0,0,0);
  const dial=group(scene),scale=boxes(dial,metal(0xffffff));
  for(const y of [-1,1]){
    for(const [r,h,d,m] of [[1.95,.19,2.98,goldMat],[2.02,.19,3.16,dark],[1.84,.1,3.29,goldMat],[1.73,.18,3.42,dark]]){
      column(scene,r,h,m,y*d);
    }
    band(scene,2.02,.043,ivory,y*3.2);
  }
  for(let i=0;i<6;i++){
    const a=i*TAU/6+.51,x=1.76*sin(a),z=1.76*cos(a);
    column(scene,.068,6,goldMat,0,x,z);
    for(const y of [-1,1])for(const [r,h,d] of [[.119,.61,2.51],[.153,.107,2.22],[.19,.19,2.87],[.095,.15,1.96]]){
      column(scene,r,h,goldMat,y*d,x,z);
    }
  }
  const glass=new T.MeshPhongMaterial({color:0x5ad9ff,transparent:true,opacity:.156,specular:0xffffff,shininess:60,side:T.DoubleSide,depthWrite:false});
  const points=[[.078,0],[.11,.18],[.39,.51],[.96,1.04],[1.32,1.57],[1.46,2.13],[1.44,2.53],[1.28,2.9]].map(([x,y])=>new T.Vector2(x,y));
  const curve=new T.SplineCurve(points).getPoints(54);
  for(const s of [-1,1])mesh(scene,new T.LatheGeometry(curve,80),glass).rotation.z=s<0?PI:0;
  const sand=new T.MeshStandardMaterial({color:0xf2b048,emissive:0x813808,metalness:.21,roughness:.68});
  const upper=mesh(scene,new T.CylinderGeometry(1.18,.051,1,72),sand);
  const lower=mesh(scene,new T.ConeGeometry(1.29,1,72),sand);
  const stream=column(scene,.032,1,ivory);
  for(const [r,h] of [[2.8,-3.56],[3.62,-3.88],[5.3,-4.1],[14,-4.38]]){
    column(scene,r,.35,dark,h);band(scene,r,.045,goldMat,h+.15);
  }
  for(let i=0;i<120;i++){
    const a=i*TAU/120;
    scale(4.52*sin(a),-3.91,4.52*cos(a),i%5?.04:.105,.054,i%5?.22:.71,gold,0,a);
  }
  scale.finish();
  const back=group(scene,0,0,-6);back.rotation.x=PI/2;
  for(let i=0;i<6;i++)band(back,4.7+i*.44,i%2?.019:.059,i===4?ivory:goldMat);
  const rays=boxes(back);
  for(let i=0;i<144;i++){
    const a=i*TAU/144;
    rays(6*sin(a),0,6*cos(a),i%12?.039:.145,.052,i%12?.27:1.55,gold,0,a);
  }
  rays.finish();
  // The winning score drives the alignment of the outer scale.
  const dust=motes(scene,15,510,false);
  return t=>{
    const k=Math.min(1,t/8.7),u=smooth(0,10,t),h=1.77*Math.cbrt(1-k),b=1.45*Math.cbrt(k);
    upper.scale.set(h/1.77,h,h/1.77);upper.position.y=h/2;upper.visible=k<1;
    lower.scale.set(b/1.45,b,b/1.45);lower.position.y=b/2-2.9;
    stream.position.y=(b-2.9)/2;stream.scale.y=2.9-b;
    stream.scale.x=stream.scale.z=1-smooth(8.4,8.8,t);stream.visible=t<8.8;
    glint.scale.setScalar(2+.33*sin(4*t)+3*smooth(7.8,8.8,t));
    dial.rotation.y=t*.21+(info.score||0)%12*PI/6;back.rotation.y=-t*.06;
    dust(t);
    const a=-.96*(1-u)+.11*t/10,r=6.8+6.4*u;
    frame(camera,V(r*sin(a),1.1*cos(t*.49),r*cos(a)),V(0,-.12-.45*u,0),49-6*u,.84);
  };
}

// A processional way leads from rows of standards to an inscribed triumphal arch.
function triumph(scene,camera,info){
  const field=noiseField(),sun=V(-.29,.38,-1).normalize(),backdrop=sky(scene,field,'satellite',sun);
  scene.fog=new T.FogExp2(0xc9ab83,.015);
  scene.add(new T.HemisphereLight(0xe0eaff,0xdc9351,1.07));
  const key=new T.DirectionalLight(0xffe4b7,3.8);
  key.target.position.set(0,0,12);key.position.set(-24,36,30);
  Object.assign(key.shadow.camera,{left:-26,right:26,top:24,bottom:-24,near:5,far:92});
  key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.035;key.shadow.bias=-.00021;
  key.castShadow=true;scene.add(key,key.target);
  const rim=new T.DirectionalLight(0xffac46,2.12);
  rim.position.set(1,2,-5);scene.add(rim);
  const block=boxes(scene),stone=0xe4c596,rand=random(523),gilt=metal(gold);
  const tint=new T.Color(info.color).lerp(new T.Color(0xb02115),.45);
  const floor=mesh(scene,new T.PlaneGeometry(160,180),0xbbaa98);
  floor.rotation.x=-PI/2;floor.position.y=-.08;
  for(let i=-8;i<35;i++){
    for(let j=-5;j<=5;j++)block(j*1.56,.004,i*1.36,1.54,.1,1.33,new T.Color(0xc6b698).multiplyScalar(.85+.15*rand()));
    block(0,.075,i*1.36,3,.035,1.36,tint);
    for(const s of [-1,1])block(1.38*s,.1,i*1.36,.054,.024,1.36,gold);
  }
  for(let i=0;i<160;i++){
    const x=(rand()>.5?1:-1)*(14+rand()*57),z=rand()*85-57,h=4+rand()*10;
    block(x,h/2,z,5,h,6,0xbca583);
    block(x,h,z,5.46,.42,6.48,stone);
  }
  const arc=new T.Shape();arc.moveTo(-4,5);arc.absarc(0,5,4,PI,0,true);arc.lineTo(4,10.6);arc.lineTo(-4,10.6);
  mesh(scene,new T.ExtrudeGeometry(arc,{depth:4,bevelEnabled:false,curveSegments:40}),stone,0,0,-2);
  for(let i=0;i<27;i++){
    const a=(i+.5)*PI/27;
    block(4.42*cos(a),5+4.42*sin(a),2.12,.82,.489,.27,i%2?0xbb9160:stone,0,0,a);
  }
  for(const s of [-1,1]){
    block(6.54*s,5.3,0,5.08,10.6,4,stone);
    for(const x of [4.96,8.08]){
      column(scene,.43,8.9,0xe8d5aa,5,x*s,2.31);
      for(const [y,r,h] of [[.55,.67,1.1],[1.13,.58,.14],[9.19,.51,.23],[9.46,.66,.3],[9.75,.72,.2]]){
        column(scene,r,h,gilt,y,x*s,2.31);
      }
      for(let j=0;j<12;j++){
        const a=TAU*j/12;
        block(x*s+.42*sin(a),5.17,2.31+.42*cos(a),.05,7.8,.043,0xf6dfaf,0,a);
      }
    }
    for(let i=0;i<10;i++)block(6.54*s,i+.35,2.02,4.99,.06,.05,0xbc9265);
    for(let i=0;i<9;i++){
      const z=i*4.5-3;
      block(10.5*s,3.4,z,1.61,6.9,1.7,stone);
      block(10.5*s,7,z,2.45,.55,4.6,stone);
      block(10.5*s,7.5,z,2.3,.22,4.6,brass);
    }
  }
  for(const [w,h,y,c,d] of [[18.6,.33,10.05,brass,5.66],[19.1,.51,10.48,stone,6.1],[18.4,1.98,11.6,0xc89f70,4.56],[19.4,.42,12.77,stone,5.37],[19.8,.17,13.06,gold,5.64],[14.05,1.37,11.66,basalt,4.75]]){
    block(0,y,0,w,h,d,c);
  }
  const wreath=group(scene,0,11.62,2.65);
  mesh(wreath,new T.TorusGeometry(1.24,.145,10,48),gilt);
  const leaves=parts(wreath,new T.SphereGeometry(1,7,5),metal(0xffffff));
  for(let i=0;i<28;i++){
    const a=i*TAU/28;
    leaves(1.31*cos(a),1.31*sin(a),.09,.37,.128,.105,gold,0,0,a+(cos(a)>0?1:-1)*.84);
    if(i<18)block((i%9*.52+1.92)*(i<9?-1:1),11.66,2.41,.28,.56,.11,gold,0,0,.785);
  }
  leaves.finish();
  const crest=mesh(wreath,new T.OctahedronGeometry(.78),gilt);
  const textiles=[];
  function standard(x,z,y,size){
    const s=Math.sign(x)||1;
    block(x,y/2,z,.086,y,.086,brass);
    block(x,y-.21,z,1.9*size,.09,.09,gold);
    block(x,y+.07,z,.26,.26,.26,gold,0,0,PI/4);
    const cloth=new T.PlaneGeometry(1.66*size,3.64*size,32,48);
    mesh(scene,cloth,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.85}),x,y-.24-1.82*size,z);
    const pos=cloth.attributes.position,uv=cloth.attributes.uv;
    const dye=[];
    for(let i=0;i<pos.count;i++){
      const u=uv.getX(i),v=uv.getY(i);
      const border=u<.05||u>.95||v<.03||Math.abs(Math.abs(u-.5)+Math.abs(v-.53)*1.6-.32)<.07;
      dye.push(...(border?new T.Color(gold):tint).toArray());
      if(v<.12)pos.setY(i,pos.getY(i)+size*(.5-Math.abs(u-.5))*(1-v/.12));
    }
    cloth.setAttribute('color',new T.Float32BufferAttribute(dye,3));
    textiles.push({pos,uv,cloth,z,s,size});
  }
  for(const s of [-1,1]){
    standard(6.52*s,2.84,9.5,1.37);
    for(let i=0;i<8;i++){
      const z=6+i*4.42;standard(4.72*s,z,5.41,1);
      block(4.72*s,.36,z,.82,.75,.82,basalt);block(4.72*s,.77,z,.86,.1,.86,gold);
    }
  }
  block.finish();
  scene.traverse(o=>{if(o.isMesh&&!o.material.isShaderMaterial)o.castShadow=o.receiveShadow=true;});
  const flare=shine(scene,0xffde82,33,.4,6,-28);
  const confetti=motes(scene,28,680,true);
  return t=>{
    const q=t/10,u=.4*q+.6*smooth(0,10,t);
    for(const {pos,uv,cloth,z,s,size} of textiles){
      for(let i=0;i<pos.count;i++){
        const v=1-uv.getY(i),u=uv.getX(i);
        pos.setZ(i,size*v*(.29*sin(8*u-3*t+z+3*v)+.17*sin(t*5-v*6+u*12)+.4*s));
      }
      pos.needsUpdate=true;cloth.computeVertexNormals();
    }
    const a=sin(u*PI);
    frame(camera,V(-2.68+6*u,1.12+5.4*u,35-17.6*u),V(0,4.4+3.35*u+a,0),46+7*u,1.07);
    flare.material.opacity=.5+.19*a;crest.rotation.y=t*.71;
    confetti(t);backdrop(camera,t);
  };
}

export function makeFinale(canvas,kind,info){
  const {duration,titleAt}=timelineFor(kind);
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(46,1,.08,3000);
  function dispose(){
    const assets=new Set();
    scene.traverse(node=>{
      if(node.isInstancedMesh)assets.add(node);
      if(node.shadow)assets.add(node.shadow);
      if(node.geometry)assets.add(node.geometry);
      for(const m of [].concat(node.material||[])){
        assets.add(m);
        for(const value of Object.values(m))if(value?.isTexture)assets.add(value);
        for(const {value} of Object.values(m.uniforms||{}))if(value?.isTexture)assets.add(value);
      }
    });
    for(const asset of assets)asset.dispose();
    renderer.dispose();renderer.forceContextLoss();
  }
  try{
    renderer.shadowMap.enabled=kind==='domination';
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    const tick=kind==='science'?orbital(scene,camera):kind==='score'?chronometer(scene,camera,info):
      kind==='domination'?triumph(scene,camera,info):buildHall(scene,camera,kind,info);
    function draw(t){
      const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
      const scale=Math.min(devicePixelRatio||1,Math.sqrt(2100000/(w*h)));
      const width=Math.round(w*scale),height=Math.round(h*scale);
      if(width!==canvas.width||height!==canvas.height)renderer.setSize(width,height,false);
      camera.aspect=w/h;
      // The fallback rigs use ten local seconds. Keep audio at its native speed.
      tick(t*10/duration);camera.updateProjectionMatrix();
      renderer.render(scene,camera);
    }
    return {duration,titleAt,draw,dispose};
  }catch(e){dispose();throw e;}
}
