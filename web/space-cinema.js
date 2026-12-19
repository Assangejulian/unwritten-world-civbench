import * as T from './vendor/three/three.module.js';
import * as craft from './spacecraft.js';
import {clamp,smooth,random,noiseField,sky,planet,landscape} from './space-landscapes.js';

const V=(...p)=>new T.Vector3(...p);
const TAU=Math.PI*2;

function studio(scene,sun,world){
  const mars=world==='mars_colony',coast=world==='satellite',surface=mars||world==='moon'||coast;
  const key=new T.DirectionalLight(mars?0xffdeb5:coast?0xffe2bf:0xfff1df,surface?3.6:4.8);
  key.position.copy(sun).multiplyScalar(190);
  const span=coast?72:mars?33:14;
  if(surface){
    key.castShadow=true;
    key.shadow.mapSize.set(2048,2048);
    Object.assign(key.shadow.camera,{left:-span,right:span,bottom:-span,top:span,near:5,far:350});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias=span*.00085;key.shadow.bias=-.00014;
  }
  const rim=new T.DirectionalLight(mars?0xffac76:0x8bbeff,surface?.67:1.84);
  rim.position.set(2,1,-2);
  const hemi=new T.HemisphereLight(coast?0xcae8ff:mars?0xffddbe:0xabcaff,mars?0xea794b:coast?0xe2c3a1:0x4e516c,coast?1.29:mars?1.05:.58);
  scene.add(key,rim,hemi);
}

function hazeTexture(){
  const ctx=Object.assign(document.createElement('canvas'),{width:128,height:128}).getContext('2d');
  const grad=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [r,a] of [[0,1],[.28,.72],[.54,.32],[.83,.054],[1,0]])grad.addColorStop(r,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  const map=new T.CanvasTexture(ctx.canvas);
  return map;
}

// Impinging exhaust spreads laterally. The fast grains of lunar regolith stay
// close to the surface; water vapour at the launch site rises in turbulent folds.
function particles(scene,moon,mars){
  const seed=random(93),N=moon?100:mars?51:192,clouds=[],map=hazeTexture();
  for(let i=0;i<N;i++){
    const ash=seed();
    const color=new T.Color(moon?0xd7d2cf:mars?0xffb585:0xffefe3).multiplyScalar(.43+.74*ash);
    const sprite=new T.Sprite(new T.SpriteMaterial({map,color,transparent:true,depthWrite:false,rotation:seed()*TAU}));
    scene.add(sprite);
    clouds.push({sprite,phi:seed()*TAU,delay:seed(),k:.54+seed()*.73});
  }
  return (t,power)=>{
    for(const {sprite,phi,delay,k} of clouds){
      const u=(delay+t*(moon?.64:mars?.053:.24)*k)%1,a=u*u;
      const r=moon?(.18+u*14)*k:mars?23:((1+u*26)*k);
      const y=moon?.08+Math.sin(u*Math.PI)*.34:mars?.3+1.3*k:1+k*(2.3+17*a);
      const size=moon?(1.1+8*u)*k:mars?8+k*18:(8+22*u)*k;
      sprite.position.set(mars?(u-.5)*98:r*Math.cos(phi),y,mars?-28+Math.sin(phi)*23:r*Math.sin(phi));
      sprite.scale.set(size,moon?size*.14:mars?size*.26:size,1);
      sprite.material.opacity=power*Math.sin(Math.PI*u)*(moon?.28:mars?.19:.68);
      sprite.visible=sprite.material.opacity>.004;
    }
  };
}

function engines(ship,type){
  const space=type==='ion',moon=type==='moon',nozzles=ship.userData.nozzles;
  const radius=space?1.4:moon?.4:.85,span=space?14:moon?4:33;
  const geo=new T.CylinderGeometry(radius*.98,radius*(space?1.85:2.44),1,28,12,true);
  geo.translate(0,-.5,0);
  const mat=new T.ShaderMaterial({
    uniforms:{time:{value:0},power:{value:0}},transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:`varying vec2 p;uniform float time;
      void main(){
        p=uv;vec3 v=position;
        v.xz*=.91+.085*sin(uv.y*29.+time*21.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader:`varying vec2 p;uniform float time,power;
      void main(){
        float shock=pow(.5+.5*cos(p.y*43.+time*3.),4.);
        float fade=pow(p.y,1.65)*(.87+.13*sin(p.x*93.+time*15.+p.y*9.));
        vec3 c=mix(${space?'vec3(.07,.34,1.)':'vec3(1.,.16,.024)'},${space?'vec3(.53,.97,1.)':'vec3(1.,.92,.49)'},pow(p.y,2.)+.32*shock);
        gl_FragColor=vec4(c,fade*power);
      }`
  });
  const heads=[],map=hazeTexture();
  for(const xyz of nozzles){
    const engine=new T.Group();
    engine.position.set(...xyz);
    if(space)engine.rotation.x=Math.PI/2;
    const plume=new T.Mesh(geo,mat);
    const glow=new T.Sprite(new T.SpriteMaterial({map,color:space?0x5bbdff:0xff8427,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    engine.add(plume,glow);ship.add(engine);heads.push({engine,plume,glow});
  }
  const torch=new T.PointLight(space?0x5dafff:0xff762c,0,space?20:moon?6:54,1.7);
  torch.position.set(...nozzles[0]);if(space)torch.position.z-=.86;else torch.position.y-=.25;
  ship.add(torch);
  return (t,power,length=1)=>{
    mat.uniforms.time.value=t;mat.uniforms.power.value=power;
    torch.intensity=(space?55:moon?14:2000)*power;
    for(const [i,{engine,plume,glow}] of heads.entries()){
      engine.visible=power>.005;
      plume.scale.y=span*length*(.96+.045*Math.cos(t*36+i*72));
      glow.position.y=-radius*1.1;
      glow.scale.setScalar(radius*(space?8:12)*power);
    }
  };
}

function path(points){
  const spline=new T.CatmullRomCurve3(points.map(p=>V(...p)),false,'catmullrom',.45);
  return u=>spline.getPoint(clamp(u));
}

function launch(scene,local){
  const pad=craft.createLaunchPad(T),rocket=craft.createLaunchVehicle(T);
  scene.add(pad,rocket);pad.position.y=4;
  const boost=engines(rocket,'fire'),smoke=particles(scene,false,false);
  const cameraLine=path([[58,126,-20],[55,83,26],[33,47,59],[7,16,77],[-19,10,84],[-45,10,68],[-63,-9,44]]);
  return (t,u,camera,target)=>{
    const climb=Math.max(0,t-4.1),height=4+3.48*climb**2+.163*climb**3;
    const power=smooth(2.86,4.16,t);
    rocket.position.y=height;pad.userData.open(smooth(.26,3.08,t));
    boost(t,power,.28+.72*power);
    smoke(t,smooth(2.74,3.98,t)*(1-smooth(6.5,10.7,t)));
    camera.position.copy(cameraLine(u));
    const overview=local?1-smooth(0,3.95,t):0;
    camera.position.y+=265*overview;
    camera.position.x+=78*overview;
    camera.position.z+=34*overview;
    camera.position.y+=Math.max(0,height-4)*.76;
    target.set(0,height+31.5-11*smooth(4.7,10.5,t)-20*overview,0);
    const rumble=power*(1-smooth(4.25,6.5,t));
    camera.position.x+=Math.sin(t*38)*.062*rumble;
    camera.position.y+=Math.cos(t*45)*.09*rumble;
    return 55-15*smooth(4,10.8,t);
  };
}

function landing(scene,field){
  const lander=craft.createLander(T);scene.add(lander);
  const boost=engines(lander,'moon'),dust=particles(scene,true,false);
  const earth=planet(scene,field,[-184,109,-450],44);
  const cameraLine=path([[-15,24,9],[-8,12,13],[3.8,5,13],[6.2,1.45,10.6],[1,1.82,12.7],[-2,2.55,12.2]]);
  return (t,u,camera,target)=>{
    const left=Math.max(0,1-t/6.65);
    lander.position.set(-4.3*left**2,17.4*left**1.67,.9*left);
    lander.rotation.z=-.059*left;
    const power=1-smooth(6.12,6.68,t);
    boost(t,power,.27+.72*smooth(0,6,lander.position.y));
    dust(t,smooth(2.2,5.1,t)*(1-smooth(6.45,7.63,t)));
    earth(t);
    camera.position.copy(cameraLine(u));
    target.set(lander.position.x-1.35*smooth(6,10,t),lander.position.y+2.56,.2);
    return 44-6*smooth(0,9.4,t);
  };
}

function settlement(scene){
  const base=craft.createHabitat(T),rover=craft.createRover(T);
  scene.add(base,rover);
  rover.rotation.y=Math.PI/2;
  const wind=particles(scene,false,true);
  const orbit=path([[54,31,-12],[42,19,13],[32,6.4,26],[14,3.2,38],[-8,6.8,44],[-22,10.4,42]]);
  return (t,u,camera,target)=>{
    camera.position.copy(orbit(u));
    target.set(1.6-2.1*u,3.5+.93*Math.sin(Math.PI*u),0);
    wind(t,.61);
    base.getObjectByName('tracking-antenna').rotation.y=.73-.083*t;
    const distance=1.64*t;
    rover.position.set(-10.5+distance,0,12.3);
    rover.userData.drive(distance);
    return 39+4*Math.sin(Math.PI*u);
  };
}

function expedition(scene,field,arrival){
  const probe=craft.createProbe(T);scene.add(probe);
  const drive=engines(probe,'ion');
  const orbit=arrival?path([[14,9,-23],[24,6,-6],[27,3,12],[19,7,24],[4,13,32],[-15,16,42]]):
    path([[-6,15,37],[-19,10,21],[-22,6,4],[-17,4,-12],[-10,8,-26],[3,12,-39]]);
  const spin=arrival?planet(scene,field,[-61,-34,-170],81,true,true):planet(scene,field,[52,-82,134],97);
  const moon=arrival?planet(scene,field,[80,27,-229],12):null;
  return (t,u,camera,target)=>{
    const speed=smooth(1.8,6.9,t);
    probe.position.set(0,-4,-2.45*t-(arrival?0:Math.max(t-4,0)**2*.62));
    probe.rotation.y=Math.PI;
    probe.rotation.z=.045*Math.cos(u*3.);
    probe.userData.deploy(arrival?1:smooth(.2,4.4,t));
    drive(t,arrival?.31:.26+.74*speed,.21+.78*(arrival?.45:speed));
    spin(t);moon?.(t);
    camera.position.copy(orbit(u));camera.position.z+=probe.position.z;
    target.set(arrival?-6*smooth(5,10,t):0,(arrival?-2.7:-1.75)*smooth(6,10,t),probe.position.z);
    return 46-8*smooth(5,10,t);
  };
}

// Only allocated for a live cutaway, independent from the user's map camera.
export function makeCinema(canvas,world,site=null){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,1,.15,3000);
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  const field=noiseField(),target=V(0,0,0),space=world==='exoplanet'||world==='arrival';
  const sun=world==='mars_colony'?V(-.85,.43,.2):world==='satellite'?V(.8,.44,.48):V(-.86,.43,.39);
  sun.normalize();
  let local;
  const dispose=()=>{
    local?.close();
    const assets=new Set([field.tex]);
    scene.traverse(node=>{
      if(node.isInstancedMesh)assets.add(node);
      if(node.geometry)assets.add(node.geometry);
      if(node.shadow)assets.add(node.shadow);
      if(node.skeleton)assets.add(node.skeleton);
      for(const mat of [].concat(node.material||[])){
        assets.add(mat);
        for(const value of Object.values(mat))if(value?.isTexture)assets.add(value);
      }
    });
    for(const a of assets){a.image?.close?.();a.dispose();}
    renderer.dispose();renderer.forceContextLoss();
  };
  try{
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=space?1.22:1.13;
    renderer.shadowMap.enabled=!space;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    studio(scene,sun,world);
    const backdrop=sky(scene,field,world,sun);
    if(!space)local=landscape(scene,field,world,site);
    const run=world==='satellite'?launch(scene,local):world==='moon'?landing(scene,field):
      world==='mars_colony'?settlement(scene):expedition(scene,field,world==='arrival');
    const duration=world==='satellite'?11.6:world==='moon'?10.4:10;
    function draw(time){
      const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight);
      const scale=Math.min(window.devicePixelRatio||1,Math.sqrt(2200000/(width*height)));
      const w=Math.round(width*scale),h=Math.round(height*scale);
      if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false);
      const u=clamp(time/duration),v=u*.54+smooth(0,1,u)*.46;
      camera.aspect=width/height;
      const fov=run(time,v,camera,target);
      local?.update(time);
      const safe=world==='satellite'?.87:world==='moon'?1.12:1.41;
      if(camera.aspect<safe){
        camera.position.sub(target).multiplyScalar(Math.min(2.95,safe/camera.aspect)).add(target);
        if(!space)camera.position.y=Math.max(1.45,camera.position.y);
      }
      camera.fov=fov;
      camera.lookAt(target);camera.updateProjectionMatrix();backdrop(camera,time);
      renderer.render(scene,camera);
    }
    return {duration,draw,dispose,ready:local?.ready,siteStats:local?.stats};
  }catch(error){dispose();throw error;}
}
