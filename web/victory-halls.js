import * as T from './vendor/three/three.module.js';

const {PI,sin,cos,abs,max,min}=Math,TAU=2*PI;
const V=(...p)=>new T.Vector3(...p);
function ease(a,b,t){
  const u=max(0,min(1,(t-a)/(b-a)));return u*u*(3-2*u);
}
function texture(w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
function gradient(c,r,stops){
  const g=c.createRadialGradient(r,r,0,r,r,r);
  stops.forEach(([n,color])=>g.addColorStop(n,color));c.fillStyle=g;c.fillRect(0,0,2*r,2*r);
}

// Batch architectural repeats by shape, finish and local frame. Only the moving
// textiles, lights and ceremonial objects change after the hall is assembled.
function workshop(scene,seed){
  const materials=new Map(),shapes=new Map(),batches=new Map();
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function finish(color,shine=0,glow=false){
    const id=[color,shine,glow].join('/');
    if(!materials.has(id))materials.set(id,glow?new T.MeshBasicMaterial({color}):
      new T.MeshPhongMaterial({color,shininess:shine||10,specular:shine?0xc49c60:0x110d09}));
    return materials.get(id);
  }
  const brass=finish(0xcd8536,38),gold=finish(0xffc567,65),bronze=finish(0x704121,28),
    dark=finish(0x141520),wood=finish(0x4b2119),lamp=finish(0xffdf97,0,true),ivory=finish(0xf8deb0);
  const boxGeo=new T.BoxGeometry(),cylGeo=new T.CylinderGeometry(1,1,1,20),
    orbGeo=new T.SphereGeometry(1,10,6),stubGeo=new T.CylinderGeometry(1,1,1,7);
  const frame=(parent,x=0,y=0,z=0)=>{const group=new T.Group();parent.add(group);group.position.set(x,y,z);return group;};
  function mesh(parent,geometry,material,x=0,y=0,z=0){
    const m=new T.Mesh(geometry,material);parent.add(m);m.position.set(x,y,z);return m;
  }
  function put(parent,geo,mat,x,y,z,w,h,d,rot){
    const id=parent.id+'/'+geo.id+'/'+mat.id;
    if(!batches.has(id))batches.set(id,{parent,geo,mat,matrices:[]});
    const q=rot?.isQuaternion?rot:new T.Quaternion().setFromEuler(new T.Euler(...(rot||[])));
    batches.get(id).matrices.push(new T.Matrix4().compose(V(x,y,z),q,V(w,h,d)));
  }
  function assemble(){
    for(const {parent,geo,mat,matrices} of batches.values()){
      const m=new T.InstancedMesh(geo,mat,matrices.length);
      matrices.forEach((x,i)=>m.setMatrixAt(i,x));parent.add(m);
    }
    batches.clear();
  }
  const box=(g,m,x,y,z,w,h,d,r)=>put(g,boxGeo,m,x,y,z,w,h,d,r);
  const cyl=(g,m,x,y,z,r,h)=>put(g,cylGeo,m,x,y,z,r,h,r);
  const orb=(g,m,x,y,z,r,h=r,d=r)=>put(g,orbGeo,m,x,y,z,r,h,d);
  function rod(g,m,a,b,r){
    const start=V(...a),end=V(...b),center=start.clone().lerp(end,.5),len=start.distanceTo(end);
    const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),end.sub(start).normalize());
    put(g,stubGeo,m,center.x,center.y,center.z,r,len,r,q);
  }
  function ring(g,m,x,y,z,r,w,flat=false,arc=TAU){
    const id=[r,w,arc].join('|');
    if(!shapes.has(id))shapes.set(id,new T.TorusGeometry(r,w,7,r>3?96:54,arc));
    put(g,shapes.get(id),m,x,y,z,1,1,1,flat?[PI/2,0,0]:null);
  }
  const haze=texture(128,128,c=>gradient(c,64,[[0,'#fff'],[.15,'#ffffff9c'],[.43,'#ffffff40'],[1,'#ffffff00']]));
  const glows=new Map();
  function halo(parent,x,y,z,color,size){
    if(!glows.has(color))glows.set(color,new T.SpriteMaterial({map:haze,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    const s=new T.Sprite(glows.get(color));s.position.set(x,y,z);s.scale.setScalar(size);parent.add(s);return s;
  }
  const shaftMap=texture(128,256,(c,w,h)=>{
    for(let i=0;i<w;i++){
      const grad=c.createLinearGradient(0,0,0,h),a=sin(i*PI/w)**2*(.57+rnd()*.43);
      for(const [k,v] of [[0,0],[.1,1],[.4,.75],[1,0]])grad.addColorStop(k,'rgba(255,255,255,'+v*a+')');
      c.fillStyle=grad;c.fillRect(i,0,1,h);
    }
  });
  function beam(parent,color,start,end,width,power){
    const m=new T.MeshBasicMaterial({map:shaftMap,color,opacity:power,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    const shape=new T.PlaneGeometry(1,1);
    for(const i of [0,1])shape.attributes.position.setX(i,shape.attributes.position.getX(i)*.24);
    const light=mesh(parent,shape,m);
    function aim(a,b){
      const origin=V(...a),target=V(...b);
      light.position.copy(origin).lerp(target,.5);light.scale.set(width,origin.distanceTo(target),1);
      light.quaternion.setFromUnitVectors(V(0,1,0),origin.sub(target).normalize());
    }
    aim(start,end);return {aim,light};
  }
  function pillar(g,x,z,h,r,stone){
    cyl(g,stone,x,h*.5,z,r,h);
    for(let i=0;i<12;i++){const a=i*TAU/12;cyl(g,stone,x+r*cos(a),h*.5,z+r*sin(a),r*.095,h-1);}
    for(const side of [0,1])for(const [y,scale,height,m] of [[.12,1.68,.24,bronze],[.31,1.48,.15,brass],[.46,1.25,.15,stone],[.58,1.24,.06,gold],[.77,1.08,.05,brass]])
      cyl(g,m,x,side?h-y:y,z,r*scale,height);
  }
  function candle(parent,x,y,z,r=.065){
    cyl(parent,brass,x,y+.12,z,r,.24);orb(parent,lamp,x,y+.32,z,r*.65,.12);
    halo(parent,x,y+.32,z,0xff922d,r*17);
  }
  function dais(g,r,count,h,m){
    const shade=texture(128,128,c=>gradient(c,64,[[0,'#000'],[.74,'#000d'],[1,'#0000']]));
    const contact=mesh(g,new T.PlaneGeometry(r*2.52,r*2.52),
      new T.MeshBasicMaterial({map:shade,depthWrite:false,transparent:true}),0,.035,0);
    contact.rotation.x=-PI/2;
    for(let i=0;i<count;i++){
      const rad=r-i*.32,y=(i+.5)*h;
      cyl(g,m,0,y,0,rad,h);ring(g,brass,0,y+h*.35,0,rad,.045,true);
    }
  }
  function point(g,color,energy,x,y,z){
    const l=new T.PointLight(color,energy,24,1.7);l.position.set(x,y,z);g.add(l);return l;
  }
  return {scene,rnd,finish,brass,gold,bronze,dark,wood,lamp,ivory,frame,mesh,box,cyl,orb,rod,ring,halo,beam,pillar,candle,dais,point,assemble,haze};
}

// Curved pleats retain their full depth as the two drapes are pulled apart.
function velvet(h,g,side){
  const geo=new T.PlaneGeometry(1,1,96,36),pos=geo.attributes.position;
  const map=texture(256,512,(c,w,height)=>{
    c.fillStyle='#a30c25';c.fillRect(0,0,w,height);
    for(let i=0;i<5500;i++){c.fillStyle=i%2?'#fcae751f':'#24051325';c.fillRect(h.rnd()*w,h.rnd()*height,1,3);}
    c.fillStyle='#fabe53';for(const x of [1,6,247,253])c.fillRect(x,0,2,height);
    for(const y of [487,492,503])c.fillRect(0,y,w,3);
    for(let i=0;i<=32;i++){c.beginPath();c.arc(i*8,498,2,0,TAU);c.fill();}
  });
  const m=new T.MeshPhongMaterial({map,side:T.DoubleSide,shininess:24,specular:0x613027});
  const cloth=h.mesh(g,geo,m);cloth.frustumCulled=false;
  return t=>{
    const opened=ease(.35,5.85,t);
    for(let j=0;j<=36;j++)for(let i=0;i<=96;i++){
      const u=i/96,v=j/36;
      const edge=-.085+opened*(5.44+1.1*sin(v*PI*.8)+.35*sin(v*PI*2-1));
      const fold=u*TAU*9+.45*sin(6*v+u*3+t*.9)+opened*1.7*v;
      const x=side*(edge+u*(8.55-edge)),y=11.95-v*(11.13-.36*opened*(1-u))+.058*v*cos(fold);
      pos.setXYZ(j*97+i,x,y,1.57+.2*sin(fold)+.13*cos(v*3+t+u*6)*opened);
    }
    pos.needsUpdate=true;geo.computeVertexNormals();
  };
}
function theatre(h){
  const {scene,finish,box,cyl,orb,rod,ring,pillar,halo,beam,point,rnd,brass,gold,bronze,wood,dark,lamp,ivory}=h;
  const red=finish(0x760d22),blue=finish(0x10152c),silver=finish(0xe5c594,80),mahogany=finish(0x411619,18);
  box(scene,dark,0,-.2,2,44,.4,54);box(scene,blue,0,7,-6.1,28,18,.4);
  box(scene,mahogany,0,.43,-1,21,.86,10);
  for(let i=0;i<24;i++)box(scene,i%2?wood:mahogany,0,.861,-5.7+i*.41,20,.025,.405);
  for(const y of [.18,.64,.82])box(scene,brass,0,y,4.03,21,.055,.07);
  for(let i=-14;i<=14;i++){
    const x=.63*i;orb(scene,lamp,x,.85,3.8,.088);
    if(!(i%2))halo(scene,x,.87,3.8,0xff8f36,.95);
  }
  // Organ façade, with flared pipe towers, recessed mouths and three manuals.
  for(let i=-23;i<=23;i++){
    const x=i*.259,k=abs(i),height=3.05+2.6*(1+cos(k*.33))*.5+1.1*(1-k/24);
    const z=-3.78+.22*cos(k*.33);
    cyl(scene,k%3?brass:silver,x,2.45+height*.5,z,.118,height);
    cyl(scene,gold,x,2.45+height,z,.14,.11);cyl(scene,bronze,x,2.53+height,z,.11,.05);
    box(scene,dark,x,3.02+.12*cos(k*.33),z+.112,.13,.25,.022);
    box(scene,gold,x,3.16+.12*cos(k*.33),z+.121,.16,.036,.04);
    cyl(scene,gold,x,2.66,z,.13,.075);
  }
  box(scene,wood,0,1.68,-3.58,13,1.65,1.9);
  for(const y of [1,1.2,2.28,2.53])box(scene,brass,0,y,-2.58,13,.085,.18);
  for(let i=-11;i<=11;i++)box(scene,bronze,i*.55,1.73,-2.57,.09,1.06,.12);
  for(let i=0;i<3;i++){
    box(scene,dark,0,1.6+i*.2,-1.83-i*.24,4.7,.18,.35);
    for(let k=-24;k<24;k++){
      box(scene,ivory,k*.094,1.7+i*.2,-1.79-i*.24,.087,.07,.28);
      if(![0,3].includes((k+28)%7))box(scene,dark,k*.094+.05,1.76+i*.2,-1.88-i*.24,.047,.07,.17);
    }
  }
  for(const s of [-1,1]){
    box(scene,mahogany,s*11,6,-.42,7,15,1.45);
    for(const x of [7.4,8.6,10.5])pillar(scene,s*x,.65,11.5,.41,mahogany);
    for(const x of [6.43,6.99])pillar(scene,s*x,-3.2,10.7,.21,mahogany);
    for(let j=0;j<28;j++){
      const a=PI*j/56,y=4.9+6.2*cos(a),x=6.96*sin(a);
      rod(scene,j%4?bronze:brass,[x*s*.58,y*.58+1.42,-5.52],[x*s,y,-5.52],j%4?.023:.065);
      orb(scene,brass,x*s,y,-5.5,.086);
    }
    for(let j=0;j<2;j++){
      const y=3.75+j*3.75;
      box(scene,red,s*10.2,y,10,3.6,1.14,17);
      for(const y0 of [-.54,-.34,.44,.62])box(scene,gold,s*8.35,y+y0,10,.15,.1,17);
      for(let i=0;i<22;i++){const z=1.9+i*.76;orb(scene,brass,s*8.35,y,z,.08,.28,.19);}
      for(let i=0;i<4;i++)h.candle(scene,s*8.45,y+.7,3+i*3.5,.115);
    }
    for(let j=0;j<11;j++)for(let i=0;i<10;i++){
      const x=s*(1.45+i*.74),z=5.48+j*1.1+.018*x*x,y=.49+.21*j;
      box(scene,red,x,y,z,.65,.82,.18,[-.13,0,0]);orb(scene,red,x,y+.4,z-.055,.33,.155,.095);
      box(scene,wood,x,y-.31,z-.29,.71,.14,.63);
      box(scene,bronze,x+.34,y-.04,z-.24,.07,.12,.54);
    }
    for(let i=0;i<4;i++)h.candle(scene,s*(4.8+i*.4),.88,.55,.08);
  }
  const curtains=[velvet(h,scene,-1),velvet(h,scene,1)];
  box(scene,red,0,12.18,1.78,18,2.6,.54);
  for(let i=-2;i<=2;i++){
    const x=i*3.44;
    for(let j=0;j<=26;j++){
      const a=j/26,drop=sin(a*PI)*.87,y=10.95-drop;
      orb(scene,red,x+(a-.5)*3.44,y+.65,2.15+.1*cos(j*PI),.18,.76,.21);
      orb(scene,gold,x+(a-.5)*3.44,y-.08,2.27,.09);
    }
    orb(scene,brass,x,10,2.36,.19,.34,.1);
  }
  const key=point(scene,0xffbd6b,70,0,5,.7);
  const beams=[-1,1].map(s=>beam(scene,0xffd786,[s*6.1,11,2],[0,.86,-1],4,.37));
  for(let j=0;j<8;j++){const a=j*PI/4;orb(scene,gold,1.53*cos(a),5.22+1.53*sin(a),-1.86,.084);}
  // Gilded lyre against a velvet medallion.
  orb(scene,blue,0,5.22,-2.2,1.59,1.59,.23);
  for(const r of [1.48,1.62])ring(scene,gold,0,5.22,-1.9,r,.048);
  for(const s of [-1,1]){
    const arm=[[0,4.33],[s*.5,4.43],[s*.78,4.91],[s*.71,5.36],[s*.57,5.84],[s*.78,6.19]];
    for(let i=1;i<arm.length;i++)rod(scene,gold,[...arm[i-1],-1.74],[...arm[i],-1.74],.1);
    orb(scene,gold,s*.78,6.19,-1.74,.14);
  }
  box(scene,gold,0,5.9,-1.73,1.38,.11,.16);
  for(let i=-3;i<=3;i++)box(scene,lamp,i*.125,5.13,-1.72,.026,1.54,.04);
  const paper=new T.InstancedMesh(new T.BoxGeometry(.062,.13,.018),gold,210),dummy=new T.Object3D();
  const flight=Array.from({length:paper.count},()=>[rnd()*14-7,rnd()*12+10,rnd()*5-1,rnd()+1.7,rnd()*10]);
  scene.add(paper);paper.frustumCulled=false;
  return {
    path:[[-5.3,5.7,19],[3.5,3.25,14],[4.6,2.7,9.1],[1.7,3.8,11.3],[0,3.13,14.8]],
    aim:[[0,5.2,.5],[0,4.55,-.6],[0,5.02,-2],[0,4.2,-1],[0,4.1,-1.4]],fov:45,
    update(t){
      curtains.forEach(draw=>draw(t));key.intensity=16+64*ease(1,5,t);
      beams.forEach((ray,i)=>{const s=i?1:-1;ray.aim([s*6,11,2],[s*(3.5-7*ease(.4,6,t)+sin(t*1.3)),.8,-1.9]);});
      paper.visible=t>3;
      if(paper.visible)flight.forEach(([x,y,z,s,p],i)=>{
        dummy.position.set(x+.65*sin(2*t+p),max(.92,y-s*(t-3)),z+.5*cos(p+t));
        dummy.rotation.set(t*s,p+3*t,p+t);dummy.updateMatrix();paper.setMatrixAt(i,dummy.matrix);
      });
      paper.instanceMatrix.needsUpdate=true;
    }
  };
}

// Radial leadwork is painted at high resolution. The ribs, mullions and stone
// roses in front of it are solid, so that the tracery separates under parallax.
function roseWindow(){
  return texture(1024,1024,(c,w)=>{
    c.translate(w/2,w/2);
    const palette=['#2247a9','#4fd9ff','#2284dd','#ffb750','#e34242','#c9f4ff','#f9de88','#853cbb'];
    c.fillStyle='#162452';c.fillRect(-512,-512,w,w);
    c.strokeStyle='#0d1129';c.lineWidth=5;
    function circle(x,y,r,color){
      c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill();c.stroke();
    }
    function petal(x,len,width,color){
      c.beginPath();c.moveTo(x,0);c.quadraticCurveTo(x+len*.58,width,x+len,0);
      c.quadraticCurveTo(x+len*.58,-width,x,0);c.fillStyle=color;c.fill();c.stroke();
    }
    for(let r=504,j=0;r>=5;r-=38,j++){
      const n=r>330?48:r>190?32:16;
      for(let i=0;i<n;i++){
        const a=i*TAU/n,b=(i+1)*TAU/n;
        c.beginPath();c.arc(0,0,r,a,b);c.arc(0,0,max(2,r-38),b,a,true);
        c.closePath();c.fillStyle=palette[(j*3+(i%4)*2)%8];c.fill();c.stroke();
      }
    }
    for(let i=0;i<16;i++){
      c.rotate(TAU/16);petal(88,350,105,'#e5cef8');petal(113,300,85,i%2?'#177ad3':'#cc3950');
      petal(147,201,41,'#ffcd65');circle(377,0,17,'#fdedb2');circle(461,0,25,'#6ecaff');
      c.save();c.rotate(PI/16);circle(342,0,35,'#ffe4a3');circle(342,0,22,'#1d52ae');circle(342,0,12,'#94f3fa');c.restore();
    }
    circle(0,0,114,'#f3e5b9');circle(0,0,101,'#207bdb');
    for(let i=0;i<12;i++){c.rotate(TAU/12);petal(7,86,36,'#fff2a1');}
    circle(0,0,32,'#fff9d4');
  });
}
function sanctuary(h){
  const {scene,finish,frame,mesh,box,cyl,orb,rod,ring,halo,beam,point,rnd,brass,gold,bronze,dark,lamp}=h;
  const basalt=finish(0x252c46),marble=finish(0x596381),slate=finish(0x25283e),azure=finish(0x103b68),lead=finish(0x13152a);
  const window=roseWindow(),glass=new T.MeshBasicMaterial({map:window});
  box(scene,basalt,0,9,-8,32,20,.8);
  for(let i=-7;i<=7;i++)for(let k=-5;k<14;k++)
    box(scene,(i+k)%2?basalt:slate,1.7*i,-.11,1.7*k,1.697,.2,1.697);
  // Paired aisles and the transverse ribs of the stone vault.
  for(const s of [-1,1]){
    box(scene,basalt,11*s,8,5,.65,20,30);
    for(let j=0;j<7;j++){
      const z=-7.2+j*4.45;
      h.pillar(scene,s*7.25,z,10.2,.56,marble);
      box(scene,bronze,s*7.25,10.2,z,1.85,.4,1.86);
      for(let k=0;k<2;k++){
        let last=[s*(7.2-k*.29),10.34,z];
        for(let l=1;l<=14;l++){
          const a=l/14*PI/2;
          const p=[s*(7.2-k*.29)*cos(a),10.34+(5.8-k*.3)*sin(a),z];
          rod(scene,k?brass:marble,last,p,k?.055:.25);last=p;
        }
      }
      if(j<6){
        const y=10.22;
        for(let i=0;i<14;i++){
          const p=a=>[s*7.25,y+2.9*sin(PI*a),z+4.45*a];
          rod(scene,marble,p(i/14),p((i+1)/14),.19);
        }
        // A narrow pane sits behind the aisle pillars.
        const pane=mesh(scene,new T.PlaneGeometry(2.85,9.2),glass,10.56*s,7,z+2.2);
        pane.rotation.y=-s*PI/2;
        for(const y0 of [3,6,9,11.6])box(scene,brass,s*10.43,y0,z+2.2,.16,.12,3.1);
        for(let l=-1;l<=1;l++)box(scene,lead,s*10.42,7,z+2.2+l*1.48,.22,9.5,.083);
      }
      if(j<5){
        rod(scene,brass,[s*7,1.5,z],[s*6.41,1.86,z],.058);
        cyl(scene,brass,s*6.41,1.85,z,.23,.07);
        h.candle(scene,s*6.41,1.87,z,.13);
      }
    }
    for(const x of [2.84,3.1,4.8])box(scene,brass,s*x,.01,9,.05,.024,32);
    for(const x of [5.7,6.35]){
      box(scene,azure,s*x,8,-7.44,.45,13,.26);
      for(const y of [3.7,8.3,12.8])orb(scene,lamp,s*x,y,-7.23,.073,.24,.08);
    }
  }
  box(scene,slate,0,16.55,4,25,.7,36);
  const centerY=9.22;
  mesh(scene,new T.CircleGeometry(4.77,112),glass,0,centerY,-7.42);
  for(const [r,w,m] of [[.41,.045,brass],[1.06,.055,lead],[4.14,.07,lead],[4.7,.13,brass],[4.92,.17,marble],[5.11,.06,gold]])
    ring(scene,m,0,centerY,-7.21,r,w);
  for(let i=0;i<32;i++){
    const a=TAU*i/32,x=sin(a),y=cos(a);
    orb(scene,i%2?brass:gold,x*4.92,centerY+y*4.92,-7.04,.105);
    if(i%2===1)rod(scene,lead,[x*1.05,centerY+y*1.05,-7.29],[x*4.69,centerY+y*4.69,-7.29],.044);
  }
  const bloom=halo(scene,0,centerY,-6.92,0xffe3a0,8.7);
  const rays=[];
  for(let i=0;i<13;i++){
    const a=i*TAU/13,x=sin(a),y=cos(a);
    rays.push(beam(scene,[0xffe7ad,0x8bdfff,0xffc063][i%3],[x*2.84,centerY+y*3.32,-7],[x*5.5,-1,2+y*5],2.3+rnd()*1.8,.18).light);
  }
  const caustics=mesh(scene,new T.CircleGeometry(5.5,80),
    new T.MeshBasicMaterial({map:window,transparent:true,depthWrite:false,opacity:.24,blending:T.AdditiveBlending}),0,.028,2.8);
  caustics.rotation.x=-PI/2;caustics.scale.y=1.38;
  h.dais(scene,4.55,5,.23,slate);
  for(const s of [-1,1]){
    for(let j=0;j<5;j++){
      const x=s*(3.7+j*.55),z=-1.8+j*.63,y=2.6-j*.39;
      cyl(scene,bronze,x,y*.5,z,.105,y);cyl(scene,gold,x,y,z,.29,.09);
      for(let k=-1;k<=1;k++)h.candle(scene,x+.17*k,y+.14*(k===0),z,.068);
    }
    for(let j=0;j<9;j++){
      const a=.26+j*.16;h.candle(scene,s*3.58*sin(a),.92,3.58*cos(a));
    }
  }
  for(const [y,r,d,m] of [[1.29,1.78,.29,brass],[1.66,1.5,.49,azure],[1.97,1.75,.14,gold],[2.16,1.39,.28,bronze],[2.39,1.57,.16,brass],[2.49,1.3,.05,lamp]])
    cyl(scene,m,0,y,0,r,d);
  for(let i=0;i<20;i++){
    const a=i*TAU/20;orb(scene,gold,1.5*sin(a),1.66,1.5*cos(a),.096,.205,.096);
  }
  const icon=frame(scene),aureole=frame(icon),jewel=frame(icon);
  ring(aureole,gold,0,0,0,1.68,.047);ring(aureole,lamp,0,0,0,1.49,.027);
  for(let i=0;i<40;i++){
    const a=i*TAU/40,r=i%5===0?2.21:i%2?1.79:1.99;
    rod(aureole,i%2?lamp:gold,[1.34*cos(a),1.34*sin(a),0],[r*cos(a),r*sin(a),0],i%2?.014:.039);
    if(!(i%5))orb(aureole,lamp,r*cos(a),r*sin(a),0,.083);
  }
  const crystal=mesh(jewel,new T.OctahedronGeometry(1),new T.MeshPhongMaterial({color:0x2184b2,emissive:0x053063,specular:0x8ce4ff,shininess:35,flatShading:true}));
  crystal.scale.set(.64,1.29,.64);
  for(let i=0;i<4;i++){
    const a=i*PI/2,p=[.645*sin(a),0,.645*cos(a)];
    for(const d of [-1,1])rod(jewel,lamp,p,[0,1.29*d,0],.016);
    rod(jewel,gold,p,[.645*cos(a),0,-.645*sin(a)],.022);
  }
  const spark=halo(icon,0,0,-.16,0xffdd72,4.3);
  const radiance=point(icon,0xffc166,25,-1.5,1.7,1.9);
  const column=beam(scene,0xffeebd,[0,16,-1],[0,1.67,0],2.36,.39).light;
  const swirls=[];
  for(let i=0;i<3;i++){
    const g=frame(scene);
    for(let j=0;j<65;j++){
      const a=j*TAU/65,r=1.14+.29*i;
      orb(g,lamp,r*cos(a),.17*sin(a*3),r*sin(a),.02+j%3*.008);
    }
    swirls.push(g);
  }
  return {
    path:[[3.2,11.1,3.1],[5.3,6.9,8.3],[.7,1.32,11.1],[-3.5,2.48,9.4],[-.32,5.32,12.07]],
    aim:[[0,9,-7],[0,6.78,-4],[0,4.59,0],[0,5.56,-.8],[0,5.31,-.72]],fov:54,
    update(t){
      const rise=ease(1.3,6.6,t);
      icon.position.y=2.41+rise*2.95+.11*sin(2*t);icon.scale.setScalar(.13+.87*rise);
      aureole.rotation.z=-t*.14;jewel.rotation.y=t*.71;
      column.material.opacity=.52-.31*rise+.13*cos(2*t);
      radiance.intensity=11+26*rise+3*sin(t*3);
      spark.scale.setScalar(4.6+.4*cos(t*2));bloom.scale.setScalar(8.15+sin(t*1.3));
      rays.forEach((m,i)=>m.material.opacity=.19+.07*sin(i*13+t*.72));
      swirls.forEach((g,i)=>{g.position.y=2.7+rise*(.22+i*.48)+.11*cos(t*1.7+i);g.rotation.y=t*(1.14-i*.19);g.rotation.x=.12*cos(t+i);});
    }
  };
}

// A gilded atlas on dark enamel. The coastlines use equirectangular coordinates
// so the grid follows the sphere rather than a rotating flat emblem.
function atlas(){
  return texture(1536,768,(c,w,h)=>{
    c.fillStyle='#073953';c.fillRect(0,0,w,h);
    c.scale(w/360,-h/180);c.translate(180,-90);
    const continents=[
      [[-168,67],[-155,72],[-132,69],[-114,72],[-89,69],[-80,62],[-95,57],[-81,53],[-65,61],[-55,49],[-69,44],[-77,37],[-81,26],[-86,31],[-97,28],[-95,19],[-87,22],[-83,10],[-78,9],[-83,7],[-98,16],[-106,22],[-117,33],[-124,42],[-125,52],[-139,60],[-149,61],[-162,56],[-155,64],[-168,64]],
      [[-80,8],[-71,12],[-61,10],[-51,4],[-48,0],[-35,-7],[-39,-17],[-42,-22],[-49,-25],[-54,-34],[-62,-40],[-66,-51],[-64,-55],[-73,-52],[-75,-37],[-71,-21],[-80,-8]],
      [[-73,79],[-38,84],[-19,78],[-29,69],[-46,59],[-54,66],[-53,74]],
      [[-16,16],[-12,28],[-5,36],[10,37],[21,32],[31,31],[35,20],[42,12],[51,12],[48,4],[42,-2],[40,-12],[36,-18],[34,-25],[26,-33],[18,-35],[10,-16],[13,-7],[8,4],[-5,5],[-14,10]],
      [[-10,36],[-8,44],[-1,44],[-5,48],[8,54],[11,57],[19,57],[10,61],[20,70],[30,70],[26,63],[38,67],[43,69],[57,68],[66,71],[72,69],[93,77],[104,76],[110,72],[122,73],[143,71],[162,69],[178,66],[172,61],[158,62],[155,53],[142,58],[139,51],[133,43],[126,40],[129,35],[123,38],[122,30],[116,23],[107,21],[109,12],[104,9],[98,17],[101,4],[96,10],[92,21],[87,22],[78,8],[73,18],[68,24],[57,26],[50,30],[55,20],[44,13],[35,29],[34,37],[28,41],[15,45],[16,38],[10,44],[3,42],[-5,36]],
      [[113,-22],[122,-17],[131,-12],[138,-16],[143,-10],[153,-26],[150,-36],[141,-39],[134,-33],[126,-33],[116,-35]],
      [[47,-13],[51,-15],[47,-25],[44,-23]],[[137,35],[144,44],[143,37],[132,32]],[[103,1],[114,-5],[106,-6],[96,4]],
      [[109,3],[116,7],[119,0],[114,-4],[108,-3]],[[130,-3],[141,-3],[150,-9],[143,-10]],[[166,-45],[177,-37],[172,-44]],
      [[-7,50],[-6,57],[-3,59],[1,51]],[[9,58],[5,61],[13,68],[23,71],[21,63],[16,56]]
    ];
    // Subdivide the coastlines with fixed, scale-dependent headlands.
    let state=901;
    function coast(x,y,u,v,depth=0){
      if(depth>=4||Math.hypot(x-u,y-v)<1.3){c.lineTo(u,v);return;}
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      const e=(state/4294967296-.5)*.34,mx=(x+u)*.5+(v-y)*e,my=(y+v)*.5+(x-u)*e;
      coast(x,y,mx,my,depth+1);coast(mx,my,u,v,depth+1);
    }
    for(const points of continents){
      c.beginPath();c.moveTo(...points[0]);
      points.forEach(([x,y],i)=>coast(x,y,...points[(i+1)%points.length]));c.closePath();
      c.fillStyle='#e7b969';c.fill();c.strokeStyle='#ffe8a2';c.lineWidth=.73;c.stroke();
    }
    c.strokeStyle='#a2d5c873';c.lineWidth=.22;c.beginPath();
    for(let i=-180;i<=180;i+=15){c.moveTo(i,89);c.lineTo(i,-89);}
    for(let i=-75;i<=75;i+=15){c.moveTo(-180,i);c.lineTo(180,i);}
    c.stroke();
  });
}
function banner(h,parent,color,second,style){
  const g=h.frame(parent),geo=new T.PlaneGeometry(1,1,16,30),pos=geo.attributes.position;
  const map=texture(128,256,c=>{
    c.fillStyle=color;c.fillRect(0,0,128,256);
    c.fillStyle=second;c.strokeStyle='#f3ce73';c.lineWidth=3;
    if(style%3===0){c.fillRect(0,0,25,256);c.fillRect(103,0,25,256);}
    if(style%3===1){c.fillRect(0,0,128,38);c.fillRect(0,198,128,58);}
    if(style%3===2){c.beginPath();c.moveTo(0,0);c.lineTo(128,178);c.lineTo(128,246);c.lineTo(0,73);c.fill();}
    c.strokeRect(5,5,118,246);
    c.translate(64,115);c.beginPath();c.arc(0,0,35,0,TAU);c.fillStyle=color;c.fill();c.stroke();
    const n=style%3+5;c.beginPath();
    for(let j=0;j<2*n;j++){const r=j%2?12:28;c.lineTo(sin(j*PI/n)*r,cos(j*PI/n)*r);}
    c.closePath();c.fillStyle='#ffe38a';c.fill();
  });
  const cloth=h.mesh(g,geo,new T.MeshPhongMaterial({map,side:T.DoubleSide,shininess:12,specular:0x19131a}));
  cloth.frustumCulled=false;
  return (t,r,a,y)=>{
    g.position.set(r*sin(a),y,-r*cos(a));g.rotation.y=-a;
    for(let j=0;j<=30;j++)for(let i=0;i<=16;i++){
      const u=i/16,v=j/30;
      const ripple=.14*sin(u*10.4+v*3.7+t*1.52+style)*v+.063*sin(u*25+v+t)*(.33+v);
      pos.setXYZ(j*17+i,(u-.5)*1.38,-v*(4.6-.4*(1-abs(2*u-1))*v),ripple);
    }
    pos.needsUpdate=true;geo.computeVertexNormals();
  };
}
function assembly(h,info){
  const {scene,frame,mesh,box,orb,cyl,rod,ring,finish,halo,point,brass,bronze,gold,dark,lamp,ivory}=h;
  const stone=finish(0x406579),navy=finish(0x072539),walnut=finish(0x573221),green=finish(0x194548);
  const coats=[finish(0x262945),navy,finish(0x573c31),green],skin=[finish(0xcc8357),finish(0x89482c),finish(0xe5ab76)];
  cyl(scene,navy,0,-.28,0,26,.54);
  for(let i=0;i<32;i++){
    const a=TAU*i/32,s=sin(a),c=cos(a),x=16*s,z=-16*c;
    box(scene,i%2?navy:stone,x,6.25,z,3.16,13,.26,[0,-a,0]);
    h.pillar(scene,15.62*s,15.62*-c,12.35,.34,stone);
    for(const y of [6,10,11.7]){
      box(scene,lamp,15.51*s,y,-15.51*c,1.85,.09,.06,[0,-a,0]);
    }
    rod(scene,brass,[15.8*s,12,-15.8*c],[6*s,16,-6*c],.083);
    rod(scene,stone,[15.8*s,12.12,-15.8*c],[6*s,16.12,-6*c],.19);
  }
  for(const y of [4.3,5,9.4,11.9,12.4])ring(scene,brass,0,y,0,15.54,.12,true);
  ring(scene,gold,0,15.93,0,6,.19,true);
  for(let i=0;i<3;i++){
    const r=8.2+2.36*i,y=.45+i*.85,n=34+10*i;
    for(let j=0;j<n;j++){
      const a=j*TAU/n,s=sin(a),c=cos(a);
      if(abs(s)<.185||abs(c)<.09)continue;
      const at=(mat,d,dy,w,b,depth)=>box(scene,mat,(r+d)*s,y+dy,-(r+d)*c,w,b,depth,[0,-a,0]);
      at(navy,.65,-y*.5,1.86,y,2.27);at(walnut,0,.33,1.5,.68,.74);
      at(brass,-.4,.38,1.46,.07,.07);at(i%2?bronze:walnut,0,.72,1.53,.12,1);
      at(green,0,.79,1.21,.03,.68);at(ivory,-.03,.82,.47,.024,.33);
      at(gold,-.32,.88,.41,.17,.052);
      const d=r+1.04,px=d*s,pz=-d*c;
      at(dark,1.39,.84,.78,1.16,.19);
      const coat=coats[(i+j)%4];
      orb(scene,coat,px,y+.89,pz,.38,.47,.38);
      at(ivory,.709,1.14,.155,.25,.07);at(i%2?green:bronze,.66,1.13,.057,.207,.054);
      for(const side of [-1,1]){
        const arm=(length,offset,height)=>[(r+length)*s+side*offset*c,y+height,-(r+length)*c+side*offset*s];
        rod(scene,coat,arm(1,.28,1.13),arm(.62,.34,.88),.122);
        rod(scene,coat,arm(.62,.34,.88),arm(.25,.2,.91),.09);
        orb(scene,skin[j%3],...arm(.22,.18,.91),.077);
      }
      orb(scene,skin[j%3],px,y+1.45,pz,.19,.242,.19);
      orb(scene,j%3?dark:bronze,px,y+1.58,pz,.2,.14,.2);
      rod(scene,brass,[(r-.2)*s,y+.77,-(r-.2)*c],[(r+.05)*s,y+1.13,-(r+.05)*c],.018);
      orb(scene,lamp,(r+.05)*s,y+1.13,-(r+.05)*c,.042);
    }
  }
  for(const r of [4.97,5.2,6.85,7.07])ring(scene,brass,0,.02,0,r,.036,true);
  for(let i=0;i<56;i++){
    const a=i*TAU/56;
    box(scene,i%4?bronze:gold,6*sin(a),.01,-6*cos(a),.051,.026,i%4?.74:1.36,[0,-a,0]);
  }
  h.dais(scene,4.54,5,.24,stone);
  for(const [y,r,b,m] of [[1.3,2.8,.25,bronze],[1.58,2.47,.35,navy],[1.81,2.58,.14,gold],[1.96,2.29,.17,green],[2.07,2.22,.05,lamp]])
    cyl(scene,m,0,y,0,r,b);
  const globe=frame(scene),carrier=frame(globe);
  const earth=mesh(carrier,new T.SphereGeometry(2.59,84,56),
    new T.MeshPhongMaterial({map:atlas(),shininess:24,specular:0x4d6d77,emissive:0x011720}));
  carrier.rotation.z=-.285;
  ring(carrier,brass,0,0,0,2.83,.069);
  ring(carrier,gold,0,0,0,2.66,.043,true);
  for(const s of [-1,1])orb(carrier,gold,0,s*2.87,0,.13);
  const arcs=[];
  for(let i=0;i<3;i++){
    const arc=frame(globe);arcs.push(arc);
    ring(arc,i===0?gold:brass,0,0,0,3.07+i*.25,.036,true,1.73*PI);
    orb(arc,lamp,3.07+i*.25,0,0,.092);halo(arc,3.07+i*.25,0,0,0xfde48f,.87);
  }
  // Messages of light travel from every delegation to the common centre.
  const colors=['#276abb','#b63441','#228453','#e9b243','#912b41','#335599',info.color||'#164c9b','#136f75','#c45622','#6b3093','#257bba','#146033','#bc3955'];
  const flags=colors.map((shade,i)=>banner(h,scene,shade,['#fcdfac','#8f2337','#193655'][i%3],i));
  const signals=frame(scene),signalColors=finish(0x86ecff,0,true);
  for(let i=0;i<13;i++){
    const a=(i-6)*.198,r=9.63,s=sin(a),c=cos(a);
    cyl(scene,brass,r*s,5.43,-r*c,.059,10);
    orb(scene,gold,r*s,10.63,-r*c,.15,.3,.15);
    box(scene,gold,9.31*s,10.25,-9.31*c,1.55,.079,.11,[0,-a,0]);
    orb(signals,signalColors,r*s,0,-r*c,.115);
  }
  const burst=halo(scene,0,5.7,-3.2,0x5ae9ff,12.7);
  const key=point(scene,0x7adeff,35,2.7,6,4.35);
  for(const s of [-1,1])point(scene,0xffc68c,30,6.1*s,6,-4.7);
  return {
    path:[[6.1,14.8,4.7],[-2,11.2,12.6],[-6.8,5.7,11.5],[-3.4,3.14,10.8],[1.6,3.7,12.9]],
    aim:[[0,3.6,0],[0,4.55,0],[0,4.85,-.57],[0,4.91,-.5],[0,4.94,-.7]],fov:50,
    update(t){
      const rise=ease(.58,5.5,t);
      globe.position.y=4.04+1.54*rise+.08*sin(1.6*t);
      globe.scale.setScalar(.64+.36*rise);earth.rotation.y=-t*.47+2.1;
      arcs.forEach((g,i)=>{g.rotation.set(.35+i*.56+t*.16,t*(.53+i*.13),i*.62);});
      flags.forEach((draw,i)=>{
        const u=ease(.3+abs(i-6)*.28,4.9+abs(i-6)*.24,t);
        draw(t,9.25,(i-6)*.198,6.9+u*3.34);
      });
      const converge=ease(1.5,5.76,t);
      signals.scale.setScalar(1-.96*converge);signals.position.y=1.6+4*converge;
      const pulse=Math.exp(-((t-5.6)**2)/.49);
      burst.scale.setScalar(12.7+pulse*7.5);key.intensity=25+pulse*41;
    }
  };
}

export function buildHall(scene,camera,kind,info={}){
  const faith=kind==='religion',culture=kind==='culture',h=workshop(scene,6219);
  const mist=culture?0x160b15:faith?0x0d1730:0x0b2233;
  scene.background=new T.Color(mist);scene.fog=new T.FogExp2(mist,culture?.032:.028);
  const sky=new T.HemisphereLight(culture?0xffdfb4:0xb9dcff,culture?0x522138:0x312949,1.33);
  const key=new T.DirectionalLight(0xffe5b6,1.88),rim=new T.DirectionalLight(culture?0xff955c:0x95caff,1.6);
  key.position.set(-6,9,4);rim.position.set(5,3,-6);scene.add(sky,key,rim);
  const hall=culture?theatre(h):faith?sanctuary(h):assembly(h,info);
  h.assemble();
  const path=new T.CatmullRomCurve3(hall.path.map(p=>V(...p))),focus=new T.CatmullRomCurve3(hall.aim.map(p=>V(...p)));
  const motes=new Float32Array(600*3);
  for(let i=0;i<motes.length;i+=3){
    motes[i]=h.rnd()*16-8;motes[i+1]=h.rnd()*14-1.8;motes[i+2]=h.rnd()*12-6;
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(motes,3));
  const dust=new T.Points(geo,new T.PointsMaterial({map:h.haze,color:culture?0xffd274:0xffedae,size:.102,opacity:.8,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  scene.add(dust);
  const target=V();
  function tick(seconds){
    const t=max(0,min(10,seconds)),u=t/10,progress=u*(1.24-.24*u);
    path.getPoint(progress,camera.position);focus.getPoint(progress,target);
    const aspect=max(.36,camera.aspect);
    const zoomOut=min(1.77,max(1,1.24/aspect));
    camera.fov=360/PI*Math.atan(Math.tan(hall.fov*PI/360)*zoomOut);
    camera.near=.09;camera.far=95;camera.updateProjectionMatrix();
    camera.lookAt(target);dust.rotation.y=.057*t;dust.position.y=.17*t;
    hall.update(t);
  }
  tick(0);return tick;
}
