import * as T from './vendor/three/three.module.js';
import {launchTerrain} from './launch-terrain.js';

const tau=2*Math.PI;
export const clamp=x=>Math.max(0,Math.min(1,x));
export function smooth(a,b,x){
  const t=clamp((x-a)/(b-a));
  return t*t*(3-2*t);
}
export function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

// One repeatable noise field for the terrain, weather and planet shaders.
export function noiseField(){
  const next=random(707),bytes=Uint8Array.from({length:256*256},()=>Math.floor(next()*256));
  const tex=new T.DataTexture(bytes,256,256,T.RedFormat);
  tex.minFilter=tex.magFilter=T.LinearFilter;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;
  const v=(i,j)=>bytes[(i&255)+(j&255)*256]/255;
  const at=(x,y)=>{
    const i=Math.floor(x),j=Math.floor(y),s=smooth(0,1,x-i),t=smooth(0,1,y-j);
    return (v(i,j)*(1-s)+v(i+1,j)*s)*(1-t)+(v(i,j+1)*(1-s)+v(i+1,j+1)*s)*t;
  };
  return {tex,at};
}

const noise=`
uniform sampler2D grain;
float n(vec2 p){
  vec2 a=floor(p),s=fract(p);
  return texture2D(grain,(a+s*s*(3.-2.*s)+.5)/256.).r;
}
float fbm(vec2 p){
  mat2 b=mat2(1.68,1.23,-1.23,1.68);
  float a=.5,r=0.;
  for(int i=0;i<6;i++){r+=a*n(p);a*=.5;p=b*p+7.7;}
  return r;
}
`;

export function sky(scene,field,world,sun){
  const daylight=world==='satellite'||world==='mars_colony';
  const dome=new T.Mesh(new T.SphereGeometry(1500,48,32),new T.ShaderMaterial({
    uniforms:{grain:{value:field.tex},lightDir:{value:sun},clock:{value:0}},
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:noise+`
      varying vec3 dir;
      uniform vec3 lightDir;
      uniform float clock;
      void main(){
        vec3 d=normalize(dir);
        float sun=max(dot(lightDir,d),0.);
        vec3 c;
        `+(daylight?`
          float h=pow(clamp(d.y+.01,0.,1.),.53);
          vec3 horizon=${world==='satellite'?'vec3(1.,.85,.67)':'vec3(1.,.79,.54)'};
          vec3 noon=${world==='satellite'?'vec3(.065,.215,.42)':'vec3(.41,.245,.265)'};
          c=mix(horizon,noon,h);
          vec2 uv=d.xz/max(.08,d.y+.07);
          float w=fbm(uv*2.6+vec2(1.+clock*.011,1.));
          float veil=smoothstep(.46,.78,w)*smoothstep(.0,.16,d.y);
          c=mix(c,vec3(1.,.942,.855)*(.7+.45*w),veil*${world==='satellite'?'.83':'.27'});
          c+=vec3(1.,.68,.33)*(.57*pow(sun,9.)+.5*pow(sun,220.)+2.*pow(sun,3800.));
        `:`
          vec2 p=vec2(d.x+.327*d.z,d.y-d.x*.31);
          float w=fbm(4.4*p+2.)+.2*fbm(39.*p);
          float lane=exp(-6.*abs(p.y-.23+.23*w));
          c=vec3(.009,.019,.05)+vec3(.12,.245,.37)*lane*pow(w,2.);
          c+=vec3(.38,.16,.09)*pow(max(0.,w-.47)*2.,2.)*lane;
          c+=vec3(.66,.8,1.)*(.42*pow(sun,35.)+.86*pow(sun,640.));
        `)+`
        c+=(texture2D(grain,gl_FragCoord.xy/256.).r-.5)*.012;
        gl_FragColor=vec4(c,1.);
      }`
  }));
  dome.renderOrder=-100;scene.add(dome);
  let stars;
  if(!daylight){
    const next=random(41),pos=[],color=[];
    for(let i=0;i<12500;i++){
      const a=next()*tau,y=next()*2-1,r=Math.sqrt(1-y*y);
      pos.push(r*Math.cos(a)*1300,y*1300,r*Math.sin(a)*1300);
      const b=.19+next()**6*1.15;
      color.push(b*(.57+next()*.56),b*.85,b*(.7+next()*.52));
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(color,3));
    stars=new T.Points(g,new T.PointsMaterial({vertexColors:true,size:1.22,sizeAttenuation:false,transparent:true,opacity:.82,depthWrite:false,toneMapped:false}));
    stars.renderOrder=-80;scene.add(stars);
  }
  return (camera,t)=>{dome.position.copy(camera.position);stars?.position.copy(camera.position);dome.material.uniforms.clock.value=t;};
}

// Planetary scenery stays in world space. The apparent horizon and terminator
// move with the camera. The clouds and the surface rotate at different rates.
export function planet(scene,field,center,radius,alien=false,ring=false){
  const group=new T.Group();scene.add(group);group.position.set(...center);
  const material=new T.ShaderMaterial({
    uniforms:{grain:{value:field.tex},clock:{value:0},alien:{value:alien}},
    vertexShader:`varying vec3 localDir,normalW,eye;
      void main(){
        localDir=position;
        normalW=mat3(modelMatrix)*normal;
        vec4 wp=modelMatrix*vec4(position,1.);
        eye=cameraPosition-wp.xyz;
        gl_Position=projectionMatrix*viewMatrix*wp;
      }`,
    fragmentShader:noise+`
    varying vec3 localDir,normalW,eye;
    uniform float clock;
    uniform bool alien;
    void main(){
      vec3 p=normalize(localDir),v=normalize(eye),norm=normalize(normalW);
      vec3 sun=normalize(vec3(-.93,.53,.19));
      float mu=max(dot(norm,v),0.),nl=dot(norm,sun);
      vec2 uv=vec2(atan(p.z,p.x),asin(p.y))*vec2(3.9,3.6)+(alien?5.9:2.);
      float w=fbm(uv*.74)+.10*fbm(uv*18.);
      float land=smoothstep(.517,.543,w);
      vec3 sea=mix(vec3(.025,.14,.29),alien?vec3(.08,.67,.63):vec3(.13,.51,.65),smoothstep(.37,.53,w));
      vec3 ground=mix(alien?vec3(.25,.215,.083):vec3(.14,.25,.155),vec3(.86,.68,.39),smoothstep(.47,.84,fbm(uv*1.8)));
      vec3 base=mix(sea,ground,land);
      base=mix(base,vec3(.94),smoothstep(.78,1.,abs(p.y)+.15*w));
      float clouds=fbm(uv*2.+vec2(w*1.7+clock*.017,0.));
      clouds=smoothstep(.42,.76,clouds+.10*fbm(uv*18.));
      base=mix(base,vec3(1.,.975,.95),clouds*.95);
      base+=vec3(.87,.94,1.)*pow(max(0.,dot(norm,normalize(v+sun))),46.)*(1.-land)*.59;
      vec3 atmo=alien?vec3(.15,.95,.79):vec3(.25,.63,1.);
      vec3 c=mix(vec3(.009,.026,.06),base*1.25,smoothstep(-.21,.84,nl));
      c+=atmo*pow(1.-mu,3.)*(.28+1.2*smoothstep(-.64,.6,nl));
      if(!alien)c+=vec3(1.,.73,.34)*land*smoothstep(.80,.95,n(uv*49.))*(1.-smoothstep(-.33,0.,nl))*.57;
      gl_FragColor=vec4(c,1.);
    }`
  });
  const globe=new T.Mesh(new T.SphereGeometry(radius,112,72),material);
  group.add(globe);
  const halo=new T.Mesh(new T.SphereGeometry(radius*1.063,112,72),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.BackSide,blending:T.AdditiveBlending,
    vertexShader:`varying vec3 n,v;
      void main(){n=normalMatrix*normal;vec4 mv=modelViewMatrix*vec4(position,1.);v=mv.xyz;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying vec3 n,v;
      void main(){float h=abs(dot(normalize(n),normalize(v)));
      gl_FragColor=vec4(${alien?'vec3(.19,.89,.77)':'vec3(.15,.52,1.)'},pow(clamp(h/.34,0.,1.),4.)*.68);}`
  }));
  group.add(halo);
  if(ring){
    const belt=new T.Mesh(new T.RingGeometry(radius*1.2,radius*1.98,256),new T.ShaderMaterial({
      side:T.DoubleSide,transparent:true,depthWrite:false,
      vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 p;void main(){
        float f=(length(p)/${radius.toFixed(3)}-1.2)/.78;
        float a=.3+.19*cos(f*13.)+.07*sin(f*223.)+.044*sin(540.*f);
        a*=step(.021,abs(f-.41))*smoothstep(.0,.09,f)*(1.-smoothstep(.74,1.,f));
        gl_FragColor=vec4(.96,.8,.57,a);
      }`
    }));
    belt.rotation.order='ZXY';belt.rotation.x=1.32;belt.rotation.z=.31;group.add(belt);
  }
  return t=>{material.uniforms.clock.value=t;globe.rotation.y=-.97+t*.009;};
}

// A dense foreground on an expanding grid, with cast shadows and a second
// spatial frequency of detail under the landing legs.
export function landscape(scene,field,world,site){
  const moon=world==='moon',mars=world==='mars_colony',coast=!moon&&!mars;
  const next=random(141),at=field.at;
  const local=coast&&site?launchTerrain(scene,site,field,next):null;
  const extent=local?990:coast?680:335,flat=coast?48:mars?24:5;
  const craters=Array.from({length:27},()=>{
    const a=next()*tau,r=12+next()*65;
    return [Math.cos(a)*r,Math.sin(a)*r,1+next()*Math.min(14,r*.45)];
  });
  function height(x,z){
    const r=Math.hypot(x,z);
    const a=at(x*.018,z*.018),k=at(x*.041,z*.041);
    let h=(a*.71+k*.29)*smooth(42,160,r)*(coast?49:mars?42:24);
    h+=(at(x*.15,z*.15)-.34)*1.9+at(x*.38,z*.38)*.67;
    if(moon&&r<94)for(const [cx,cz,s] of craters){
      const t=Math.hypot(cx-x,cz-z)/s;
      if(t<1.48)h+=s*(.128*Math.exp(-((t-.94)**2)*32)-.215*(1-smooth(.3,.92,t)));
    }
    h*=smooth(flat,flat*2,r);
    if(coast){
      const apron=Math.hypot(Math.max(0,Math.abs(x+55)-115),Math.max(0,Math.abs(z+27)-80));
      h=h*.45*smooth(5,64,apron)-smooth(73,132,x+24*k)*15;
    }
    return h-.017+(!coast?(at(x*1.22,z*1.22)-.5)*.128*smooth(2,flat,r):0);
  }
  const size=224,mesh=new T.PlaneGeometry(2,2,size,size),pos=mesh.getAttribute('position'),colors=[];
  const curve=f=>local?f*(380+Math.abs(f)*(extent-380)):f*(12+Math.pow(Math.abs(f),2.13)*(extent-12));
  const color=new T.Color(),base=new T.Color(moon?0x96949a:mars?0xba633d:0x72734c);
  for(let i=0;i<pos.count;i++){
    const x=curve(pos.getX(i)),z=curve(-pos.getY(i)),y=local?local.sample(x,z,base):height(x,z);
    pos.setXYZ(i,x,y,z);
    const k=.53+.22*at(x*1.2,z*1.2)+.64*at(x*.16,z*.16)+.27*at(x*.04,z*.04);
    color.copy(base).multiplyScalar(k);
    if(coast&&!local)color.lerp(new T.Color(0x274233),smooth(2,7,y));
    colors.push(color.r,color.g,color.b);
  }
  mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3));mesh.computeVertexNormals();
  const ground=new T.MeshStandardMaterial({vertexColors:true,roughness:.95});
  ground.onBeforeCompile=s=>{
    s.uniforms.grain={value:field.tex};
    s.vertexShader='varying vec3 groundP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngroundP=position;');
    s.fragmentShader=noise+'\nvarying vec3 groundP;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 p=groundP.xz;
      float dist=length(cameraPosition-groundP);
      float f=fbm(p*1.2)+n(p*22.)*.28*(1.-smoothstep(15.,80.,dist));
      diffuseColor.rgb*=.57+.73*f;
      diffuseColor.rgb*=1.-.33*(1.-smoothstep(1.,${(flat*1.22).toFixed(2)},length(p)));
    `);
  };
  const floor=new T.Mesh(mesh,ground);floor.receiveShadow=true;scene.add(floor);
  scene.fog=new T.FogExp2(moon?0x363645:mars?0xe09163:0xfadaba,moon?.0027:mars?.0076:.00245);
  if(coast){
    const water=new T.Mesh(new T.PlaneGeometry(1900,1900),new T.MeshStandardMaterial({color:0x246277,roughness:.48}));
    water.rotation.x=-Math.PI/2;water.position.y=local?.sea??-1;scene.add(water);
    if(local){
      scene.fog.density=.00104;
      const time={value:0};
      local.update=t=>{time.value=t;};
      water.material.onBeforeCompile=s=>{
        s.uniforms.grain={value:field.tex};s.uniforms.time=time;
        s.vertexShader='varying vec2 waterXY;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwaterXY=position.xy;');
        s.fragmentShader=noise+'\nuniform float time;varying vec2 waterXY;\n'+s.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 wave=waterXY*vec2(.32,.13);
          float light=fbm(wave+time*.31);
          diffuseColor.rgb*=.38+light*1.23;
          diffuseColor.rgb+=vec3(.08,.11,.12)*smoothstep(.58,.83,light);
        `);
      };
    }
    launchSite(scene,next,local);return local;
  }
  const count=1350,stoneGeo=new T.IcosahedronGeometry(1,0);
  const rocks=new T.InstancedMesh(stoneGeo,new T.MeshStandardMaterial({color:moon?0x8d8983:0x90432b,flatShading:true}),count);
  const helper=new T.Object3D();
  for(let i=0;i<count;i++){
    const a=next()*tau,r=(mars?8:3.3)+next()**2*67,x=r*Math.cos(a),z=r*Math.sin(a);
    const lane=mars&&((Math.abs(x)<15&&z<10&&z>-7)||(z>10&&z<16&&Math.abs(x)<20));
    const size=(.024+next()**5*.62)*Math.min(r*.108,2.75)*(lane?.036:1);
    helper.position.set(x,height(x,z),z);
    helper.rotation.set(next()*.33,a,next()*.48);helper.scale.set(size,size*(.26+next()*.66),size*(.54+next()));
    helper.updateMatrix();rocks.setMatrixAt(i,helper.matrix);
    rocks.setColorAt(i,color.setScalar(.34+next()*.82));
  }
  rocks.castShadow=rocks.receiveShadow=true;scene.add(rocks);
}

function launchSite(scene,next,local){
  const posts=[];
  const box=(x,y,z,w,h,d,c)=>posts.push([x,y,z,w,h,d,c]);
  box(0,.02,0,71,.08,61,0x808583);
  if(local)box(-8,.1,16,88,.11,9,0x41454a);
  else{
    box(-60,.1,16,173,.11,9,0x41454a);
    box(-142,.11,-33,9,.11,101,0x41454a);
    box(-79,.11,-81,130,.11,9,0x41454a);
    box(-18,.11,-50,9,.11,66,0x41454a);
  }
  for(let i=local?-10:-28;i<5;i++)box(i*5,.175,16,2.9,.03,.24,0xf9c264);
  for(let i=-4;i<=4;i++){
    box(i*7,.08,-4,.07,.03,45,0x53575a);box(0,.08,i*6,68,.03,.07,0x53575a);
  }
  for(const side of [-1,1]){
    box(side*21,.11,-5,.38,.03,44,0xf9c264);
    for(let i=0;i<8;i++)box(side*24,.12,i*4-24,5,.03,.28,0xdcd9ca);
    for(let i=0;i<4;i++){
      const x=side*(29+i*.65);
      box(x,1+i*.12,-23,.47,.47,43,0xb0bcc0);
      for(let j=0;j<5;j++)box(x,.51,-4-j*9,.37,.92,.43,0x4b545b);
    }
  }
  if(!local)for(let i=0;i<9;i++){
    const x=-120+i%3*28,z=-9-Math.floor(i/3)*24,h=i===7?18:6+next()*6;
    box(x,h/2,z,20,h,14,0x929994);box(x,h,z,20.7,.7,14.6,0xc7c8be);
    box(x,h-2.1,z+7,18,1.4,.18,0x253949);
    box(x+10,h-2.1,z,.18,1.4,12,0x253949);
    box(x-4,h+.78,z,5,1.25,3,0x646e76);
    for(let j=0;j<5;j++)box(x+3,h+.44,z-4+j*2,5,.24,1.64,0x32435c);
  }
  for(let i=0;i<24;i++){
    const x=(i%8)*5-26,z=-29+Math.floor(i/8)*2;
    box(x,1.62,z,4.99,.38,.38,0x77838b);
    box(x-2,.81,z,.28,1.61,.27,0x323841);
  }
  const blocks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.77}),posts.length);
  posts.forEach(([x,y,z,w,h,d,c],i)=>{
    blocks.setMatrixAt(i,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));blocks.setColorAt(i,new T.Color(c));
  });
  blocks.castShadow=blocks.receiveShadow=true;scene.add(blocks);
  if(!local){
    const trees=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({color:0x3e572e}),1600);
    for(let i=0;i<trees.count;i++){
      const x=39+next()*12,z=next()*150-76,s=1+next()*2.45;
      const a=i<600?x:next()*190-151,b=i<600?z:i<1080?29+next()*20:-103+next()*9;
      trees.setMatrixAt(i,new T.Matrix4().makeScale(s*.75,s,s*.71).setPosition(a,s*.74,b));
      trees.setColorAt(i,new T.Color().setScalar(.72+next()*.67));
    }
    trees.castShadow=trees.receiveShadow=true;scene.add(trees);
  }
  const tank=new T.CylinderGeometry(4,4,12,28),shell=new T.MeshStandardMaterial({color:0xb5c1c0,metalness:.26});
  const rim=new T.TorusGeometry(4.03,.17,6,28),stripe=new T.MeshStandardMaterial({color:0x8a4430});
  for(let i=0;i<6;i++){
    const x=-30+i*11,z=-39;
    const bin=new T.Mesh(tank,shell);bin.position.set(x,6,z);bin.castShadow=true;scene.add(bin);
    for(const y of [2,9,10]){
      const band=new T.Mesh(rim,stripe);band.position.set(x,y,z);band.rotation.x=Math.PI/2;scene.add(band);
    }
  }
}
