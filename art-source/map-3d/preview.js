import * as T from '/vendor/three/three.module.js';
import {companies as roster,visitors} from '/company-catalog.js';
import {GREAT_PERSON_MODELS} from '/great-person-art.js';
const companies={...roster,...visitors};
import {figureGround} from '/figure-ground.js';
import {companyView} from '/company-views.js';
import {radiance} from '/company-radiance.js';
import {hasCompany,loadCompany,castCompany,poseCompany} from '/company-models.js';
import {UNITS,BUILDINGS,NATURAL_WONDERS} from '/rules.mjs';
import {hearthMaterial,loadVillageMesh} from '/village-art.js';
import {loadRiverland} from '/riverlands.js';
import {INVENTORY} from '/riverlands-catalog.js';
import {animateCivilian,civilianFigure,releaseCivilian} from '/civilian-motion.js';
import {createJourney} from '/unit-animation.js';
import {hasCharge} from '/miniature-combat.js';

const $=selector=>document.querySelector(selector);
const canvas=$('#studio'),message=$('output'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const gpu=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
gpu.toneMapping=T.ACESFilmicToneMapping;
gpu.shadowMap.enabled=true;
gpu.shadowMap.type=T.PCFSoftShadowMap;
gpu.shadowMap.autoUpdate=false;
const scene=new T.Scene(),camera=new T.OrthographicCamera(-32,32,24,-24,.1,250);
let view='studio',yaw=0,pitch=.64,scale=1,drag,last=0,dirty=true,map,pending,skylineCenter;
const entries=[{id:'016',key:'village',name:'芦火村',group:'聚落'},...INVENTORY].sort((a,b)=>a.id-b.id);
const actors={
  builder:{name:'建造者',gesture:'挥镐整地',event:'improve'},
  settler:{name:'开拓者',gesture:'立旗定址',event:'found'},
  scout:{name:'斥候',gesture:'伏身眺望',event:'fortify',move:'奔跑',cycle:.74},
  trader:{name:'商人',gesture:'回身安抚',event:'lead',move:'驼队行进',size:2.32,aim:11.8,angle:1.06},
  missionary:{name:'传教士',gesture:'翻书布道',event:'spread'},
  horseman:{name:'骑手',gesture:'俯身催马',event:'fortify',move:'纵马飞奔',size:2.71,aim:18.4,angle:-1.17,cycle:.675},
  galley:{name:'桨帆船',gesture:'转舵迎风',event:'tack',move:'划桨航行',size:2.24,aim:14.26,angle:-.81},
  warrior:{name:'勇士',gesture:'举盾振威',event:'fortify',move:'阔步疾行',angle:-.586,cycle:.879},
  spearman:{name:'矛兵',gesture:'列队驻守',event:'fortify',move:'持旌行进',angle:-.629,cycle:.945,size:3.23,aim:19.7},
  swordsman:{name:'剑士',gesture:'肃立致意',event:'fortify',move:'披甲行军',angle:-.518,cycle:.917}
};
for(const [index,key] of Object.keys(actors).entries())
  entries.push({id:`U0${index+1}`,key,name:actors[key].name,group:'行旅人物'});
const sections={foot:'人物',ride:'骑乘',elephant:'象队',chariot:'车乘',works:'工械',fleet:'舰船',air:'航空'};
for(const [index,[key,card]] of Object.entries(companies).entries()){
  const size=Math.min(3.68,38/card.height,34/card.width);
  actors[key]={name:GREAT_PERSON_MODELS[key]??UNITS[key].name,gesture:'行动',move:card.family==='air'?'飞行':card.family==='fleet'?'航行':'行进',size,aim:card.height*size*.482,angle:card.family==='foot'?-.589:-.94};
  entries.push({id:'U'+String(index+11).padStart(3,'0'),key,name:actors[key].name,group:visitors[key]?'伟人':sections[card.family]});
}
const picker=$('#edition'),clock={value:0};
const waterPlots=new Set(['fishery','shipwreck','harbor','seaport','shipyard','lighthouse','sydney_opera',
  'royal_dockyard','golden_gate','brooklyn_bridge','great_lighthouse','statue_of_liberty','colossus',
  'torre_de_belem','venetian_arsenal','mont_saint_michel','dam','quay','watermill','skerries',
  ...Object.keys(NATURAL_WONDERS).filter(k=>NATURAL_WONDERS[k].terrains.includes('coast'))]);
let active,revision=0,elevation=3;
const portraitRise={mount_rushmore:3.6,cristo_redentor:10.8,colossus:11.8,statue_of_liberty:10.25};
const carvedPortrait=()=>Object.hasOwn(portraitRise,picker.value);
const civilian=()=>Object.hasOwn(actors,picker.value);
const motion=$('#motion'),scrub=$('#scrub'),play=$('#play');
let playing=!reduced,progress=0;
function playback(on){
  playing=on;
  play.textContent=on?'暂停':'播放';
  last=performance.now();dirty=true;
}
motion.onchange=()=>{progress=reduced?.46:0;playback(!reduced);};
scrub.oninput=()=>{progress=Number(scrub.value)/1000;playback(false);};
play.onclick=()=>playback(!playing);
function rehearse(dt){
  const cycle=actors[active.name].cycle??1.13;
  const mode=motion.selectedIndex,duration=[7.6,4.2,cycle,2.34,1.84,1.2,2.94][mode];
  if(playing)progress=(progress+dt/duration)%1;
  scrub.value=Math.round(progress*1000);
  studioFrame(mode,progress*duration,progress);
  gpu.shadowMap.needsUpdate=true;
}
function studioFrame(mode,t,progress){
  const cycle=actors[active.name].cycle??1.13;
  const action=mode|| (t<1.87?1:t<5.26?2:3);
  const phase=mode?progress:action===1?t/1.87:action===2?(t-1.87)/cycle:(t-5.26)/2.34;
  const stride=mode?1:T.MathUtils.smoothstep(Math.min(t-1.87,5.26-t),0,.394);
  const clip=active.joints.radiance&&action===4?'strike':['','idle','move','work','attack','hurt','death'][action];
  (active.company?poseCompany:animateCivilian)(active,clip,phase,stride);
  if(active.joints.radiance)radiance(active,action===3?phase:0);
}
// Match the authored idle pose, then hold one framing throughout each clip.
const compare=$('#compare'),painting=$('#painting'),pair=$('#pair');
let comparing=new URLSearchParams(location.search).get('compare')==='1';
let portrait,frameBox,pendingPainting,clipPoints;
const paired=()=>comparing&&view==='studio'&&civilian();
compare.onclick=()=>{
  comparing=!comparing;
  const url=new URL(location.href);
  if(comparing)url.searchParams.set('compare','1');
  else url.searchParams.delete('compare');
  history.replaceState(null,'',url);
  studioPose();
};
async function picture(key){
  if(portrait?.key===key)return;
  pendingPainting?.abort();
  const request=new AbortController();
  pendingPainting=request;
  try{
    const response=await fetch('/paintings/'+key,{signal:request.signal});
    if(!response.ok)throw Error('Missing idle cell');
    const bounds=response.headers.get('X-Pose-Bounds').split(',').map(Number);
    const atlas=await response.blob();
    if(request.signal.aborted)return;
    const crop=await createImageBitmap(atlas,...bounds);
    try{
      if(request.signal.aborted||!paired()||key!==picker.value)return;
      painting.width=crop.width;painting.height=crop.height;
      painting.getContext('2d').drawImage(crop,0,0);
      portrait={key,w:crop.width,h:crop.height};
      dirty=true;
    }finally{crop.close();}
  }catch(error){
    if(request.signal.aborted)return;
    console.warn('Studio reference',key,error);
    compare.click();
    message.textContent='原画未载入';message.hidden=false;
  }
}
function pairing(){
  pendingPainting?.abort();
  compare.setAttribute('aria-pressed',String(comparing));
  frameBox=clipPoints=null;pair.hidden=true;
  document.body.classList.toggle('paired',paired());
  canvas.style.clipPath='';
  if(paired()){
    motion.selectedIndex=1;
    progress=0;playback(false);
    picture(picker.value);
  }
}
// A press party has two independent rig roots. Fit their combined silhouette.
function studioSkins(actor){
  if(!actor.rigSource)return [actor];
  return actor.operator?[...actor.parts,...actor.operator.parts]:actor.parts;
}
function measurePose(){
  studioFrame(1,0,0);
  const box=new T.Box3(),point=new T.Vector3();
  const [angle,tilt]=companyView(active.name)??[-yaw,pitch];
  const project=new T.Matrix4().makeRotationX(tilt).multiply(new T.Matrix4().makeRotationY(angle));
  active.updateMatrixWorld(true);
  for(const skin of studioSkins(active)){
    const matrix=project.clone().multiply(skin.matrixWorld);
    for(let i=0;i<skin.geometry.attributes.position.count;i++)
      box.expandByPoint(skin.getVertexPosition(i,point).applyMatrix4(matrix));
  }
  const center=box.getCenter(point);
  rehearse(0);
  return {w:box.max.x-box.min.x,h:box.max.y-box.min.y,x:center.x,y:center.y,angle,tilt};
}
// Cache a sparse sample of the posed surface once per selected clip. A
// crouch, fall or outstretched hand can reach far outside the standing box.
// Projecting the same points on orbit also keeps the camera still on scrub.
function motionBox(){
  const mode=motion.selectedIndex;
  if(mode===1&&Math.abs(yaw+frameBox.angle)<1e-5&&Math.abs(pitch-frameBox.tilt)<1e-5)return frameBox;
  const point=new T.Vector3();
  if(clipPoints?.mode!==mode){
    const points=[],skins=studioSkins(active);
    const total=skins.reduce((n,skin)=>n+skin.geometry.attributes.position.count,0);
    const step=Math.ceil(total/2200),frames=mode===1?2:mode===0?20:12;
    for(let i=0;i<=frames;i++){
      const t=i/frames;
      studioFrame(mode,t*7.6,t);
      active.updateMatrixWorld(true);
      for(const skin of skins)for(let j=0;j<skin.geometry.attributes.position.count;j+=step)
        skin.getVertexPosition(j,point).applyMatrix4(skin.matrixWorld).toArray(points,points.length);
    }
    clipPoints={mode,points};
    rehearse(0);
  }
  const project=new T.Matrix4().makeRotationX(pitch).multiply(new T.Matrix4().makeRotationY(-yaw));
  const box=new T.Box3(),{points}=clipPoints;
  for(let i=0;i<points.length;i+=3)box.expandByPoint(point.fromArray(points,i).applyMatrix4(project));
  const center=box.getCenter(point);
  return {x:center.x,y:center.y,w:box.max.x-box.min.x,h:box.max.y-box.min.y};
}
function framePair(){
  if(!(active?.isSkinnedMesh||active?.rigSource)||active.name!==picker.value)return;
  frameBox??=measurePose();
  if(!portrait||portrait.key!==picker.value)return;
  const top=Math.max($('#catalog').getBoundingClientRect().bottom,scrub.getBoundingClientRect().bottom)+9;
  const nav=$('nav').getBoundingClientRect();
  const bottom=Math.max(top+82,Math.min(nav.top,$('#hint').offsetHeight?$('#hint').getBoundingClientRect().top:nav.top)-10);
  const w=innerWidth*.931,h=bottom-top,divider=innerWidth<580?18:35;
  const pose=motionBox(),long=Math.max(frameBox.w,frameBox.h),edge=Math.max(portrait.w,portrait.h);
  const boundW=Math.max(portrait.w/edge,pose.w/long),boundH=Math.max(portrait.h/edge,pose.h/long);
  const aspect=boundW/boundH;
  const stack=Math.min(w/aspect,(h-divider)/2)>Math.min((w-divider)/(2*aspect),h);
  const wide=stack?w:(w-divider)*.5,tall=stack?(h-divider)*.5:h;
  const cx=innerWidth*.5,cy=(top+bottom)*.5;
  const spacing=Math.min(wide,Math.max(tall*.69,tall*aspect*1.156));
  const dx=stack?0:(spacing+divider)*.5,dy=stack?(tall+divider)*.5:0;
  const photo=$('#paper'),seam=$('#seam');
  pair.hidden=false;
  pair.classList.toggle('stack',stack);
  const clip=stack?wide:spacing;
  Object.assign(photo.style,{width:clip+'px',height:tall+'px',left:(cx-dx-clip/2)+'px',top:(cy-dy-tall/2)+'px'});
  // Use the same long edge, keeping the original proportions on each side.
  const span=(pose===frameBox ? .933 : .876)*scale*Math.min(wide/boundW,tall/boundH);
  const size=span/edge;
  Object.assign(painting.style,{width:size*portrait.w+'px',height:size*portrait.h+'px'});
  Object.assign(seam.style,{left:cx+'px',top:cy+'px',width:(stack?wide:tall)*.84+'px'});
  canvas.style.clipPath=stack?'inset('+cy+'px 0 0 0)':'inset(0 0 0 50%)';
  const factor=long/span;
  const x=pose.x-(cx+dx)*factor,y=pose.y+(cy+dy)*factor;
  camera.left=x;camera.right=x+innerWidth*factor;
  camera.top=y;camera.bottom=y-innerHeight*factor;
  camera.position.set(Math.sin(yaw)*95*Math.cos(pitch),95*Math.sin(pitch),Math.cos(yaw)*95*Math.cos(pitch));
  camera.lookAt(0,0,0);camera.updateProjectionMatrix();
}

function studioPose(){
  const stone=carvedPortrait();
  yaw=civilian()?actors[picker.value].angle??-.72:stone?0:.24;pitch=civilian()?.265:stone?.21:Math.asin(.6);
  scale=stone?(picker.value==='mount_rushmore'?Math.min(1.76,1.32*Math.max(1,innerWidth/innerHeight)):1.43):1;
  $('#rehearsal').hidden=!civilian();
  if(civilian()){
    pitch=picker.value==='galley'?.344:.265;
    const view=companyView(picker.value);
    if(view){yaw=-view[0];pitch=view[1];}
    while(motion.options.length>4)motion.remove(4);
    const attack=new Option(({giantdeathrobot:'重拳',scout:'举盾挥刃',horseman:'策马交锋',galley:'船首交锋',
      warrior:'跃步交锋',spearman:'列阵交锋',swordsman:'转身交锋'})[picker.value]??'交锋回撤');
    attack.disabled=attack.hidden=!hasCharge(picker.value)&&(!companies[picker.value]||!UNITS[picker.value]||UNITS[picker.value].civilian);
    motion.append(attack,new Option('受击'),new Option(picker.value==='galley'?'倾覆沉没':'阵亡'));
    motion.options[2].textContent=actors[picker.value].move??'行走';
    motion.options[3].textContent=picker.value==='giantdeathrobot'?'光束':actors[picker.value].gesture;
    motion.selectedIndex=0;motion.onchange();
  }
  pairing();dirty=true;
}

const earth=figureGround(),pedestal=new T.Group();
earth.position.y=-1.1;earth.scale.setScalar(15.7);earth.visible=false;
scene.add(earth,pedestal);
function turntable(){
  const disk=document.createElement('canvas');
  disk.width=disk.height=1536;
  const c=disk.getContext('2d');
  c.translate(768,768);
  const field=c.createRadialGradient(0,0,220,0,0,766);
  field.addColorStop(0,'#808245');field.addColorStop(.56,'#626b3a');
  field.addColorStop(.83,'#303e2e');field.addColorStop(.86,'#1e3431');field.addColorStop(1,'#132a2c');
  c.fillStyle=field;c.fillRect(-768,-768,1536,1536);
  const seed=n=>Math.abs(Math.sin(n*311.73)*43758.54)%1;
  for(let i=0;i<48000;i++){
    c.fillStyle=i%2?'#ebcc8425':'#0d2a1844';
    c.fillRect(seed(i)*1536-768,seed(i+47001)*1536-768,1+seed(i+100000)*8,2+seed(i+150000)*3);
  }
  c.strokeStyle='#d7b977';c.fillStyle='#d7b977';
  for(const r of [675,682,744,759]){
    c.lineWidth=r===759?5:2;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
  }
  for(let i=0;i<180;i++){
    c.rotate(Math.PI/90);c.fillRect(-1.5,695,3,i%5?10:26);
    if(i%15===0){c.save();c.translate(0,730);c.rotate(Math.PI/4);c.fillRect(-5,-5,10,10);c.restore();}
  }
  const texture=new T.CanvasTexture(disk);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
  const surface=new T.MeshStandardMaterial({map:texture,roughness:.96});
  // Flood the recessed part of the stand for coastal pieces. Keep the water
  // still so it never competes with the working nets, sails or moving buoys.
  const sea=document.createElement('canvas');
  sea.width=sea.height=1024;
  const pen=sea.getContext('2d'),bay=pen.createRadialGradient(550,780,20,512,512,630);
  bay.addColorStop(0,'#184763');bay.addColorStop(.44,'#19647a');
  bay.addColorStop(.79,'#428c89');bay.addColorStop(.99,'#173d4e');
  pen.fillStyle=bay;pen.fillRect(0,0,1024,1024);
  for(let i=0;i<8400;i++){
    const x=seed(i+1)*1024,y=seed(i+18562)*1024,len=seed(i+328)*44+4;
    pen.strokeStyle=i%9===0?'#ace5d9a0':i%3?'#8ac5b64b':'#16384840';
    pen.lineWidth=.8+seed(i+70)*1.87;
    pen.beginPath();pen.moveTo(x,y);
    pen.quadraticCurveTo(x+len*.43,y+6*seed(i+130),x+len,y+seed(i+200)*5-2);
    pen.stroke();
  }
  const seaMap=new T.CanvasTexture(sea);
  seaMap.colorSpace=T.SRGBColorSpace;seaMap.anisotropy=4;
  const water=new T.Mesh(new T.CircleGeometry(23.4,128),new T.MeshStandardMaterial({map:seaMap,roughness:.69}));
  water.rotation.x=-Math.PI/2;water.position.y=.04;water.receiveShadow=true;water.name='water';
  water.visible=false;scene.add(water);
  const brass=new T.MeshStandardMaterial({color:0xbd8f4d,metalness:.35,roughness:.51});
  const enamel=new T.MeshStandardMaterial({color:0x14282a,roughness:.55});
  for(const [y,r,h,material] of [[-1.43,28,.66,[enamel,surface,enamel]],[-1.86,28.04,.22,brass],
    [-2.53,27.86,1.12,enamel],[-3.16,27.74,.18,brass],[-3.5,27.38,.6,enamel]]){
    const base=new T.Mesh(new T.CylinderGeometry(r,r,h,160),material);
    base.position.y=y;base.receiveShadow=true;pedestal.add(base);
  }
  // Clip only the buried part of the GLB, not the rim of the stand.
  gpu.localClippingEnabled=true;
  const shadow=new T.Mesh(new T.PlaneGeometry(83,83),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){gl_FragColor=vec4(.0,.008,.009,.85*(1.-smoothstep(.22,.49,length(v))));}`
  }));
  shadow.rotation.x=-Math.PI/2;shadow.position.set(1,-4.7,0);pedestal.add(shadow);
}

function studioLight(){
  const sun=new T.DirectionalLight(0xffebca,3.35);
  sun.position.set(-37,49,25);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:1,far:130});
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.065;sun.shadow.bias=-.0003;
  const rim=new T.DirectionalLight(0xffdb91,2.72);
  rim.position.set(13,20,-38);
  const glow=new T.PointLight(0xff6d17,43,12);
  glow.position.set(0,3,4.25);
  const bounce=new T.DirectionalLight(0xb7d7ff,1.15);
  bounce.position.set(24,18,38);
  const sky=new T.HemisphereLight(0xedf4ff,0xb4a17d,1.85);
  scene.add(sun,rim,bounce,glow,sky);
  const up=new T.Vector3(0,1,0);
  studioLight.portrait=on=>{
    // The inspection gallery turns its actor under a fixed key. The studio
    // orbits the camera. Match the incident light in camera space.
    gpu.toneMapping=on?T.NoToneMapping:T.ACESFilmicToneMapping;
    sun.intensity=on?2.52:3.35;
    sun.color.set(on?0xffe1b5:0xffebca);
    sun.shadow.normalBias=on?.061:.065;
    sun.shadow.bias=on?-.00018:-.0003;
    sky.intensity=on?1.39:1.85;
    sky.color.set(on?0xe7edf4:0xedf4ff);
    sky.groundColor.set(on?0xe9bc92:0xb4a17d);
    rim.intensity=on?2.65:2.72;
    rim.color.set(on?0xb7d8ff:0xffdb91);
    bounce.intensity=on?0:1.15;
    if(!on){sun.position.set(-37,49,25);rim.position.set(13,20,-38);}
    gpu.shadowMap.needsUpdate=true;
  };
  studioLight.orbit=()=>{
    sun.position.set(-33,42,36).applyAxisAngle(up,yaw);
    rim.position.set(24,30,-27).applyAxisAngle(up,yaw);
    gpu.shadowMap.needsUpdate=true;
  };
  gpu.shadowMap.needsUpdate=true;
  const fire=new T.Mesh(new T.PlaneGeometry(16,20).translate(0,6,0),hearthMaterial());
  fire.position.set(0,2.14,4.25);scene.add(fire);
  glow.name='hearth';return fire;
}

function resize(){
  gpu.setPixelRatio(Math.min(devicePixelRatio,1.8,Math.sqrt(2900000/(innerWidth*innerHeight))));
  gpu.setSize(innerWidth,innerHeight,false);
  dirty=true;
}
function frame(now){
  if(walkingTour(view)&&map&&displayed===view&&!document.hidden)rehearseMap();
  const performing=active?.isSkinnedMesh||active?.rigSource;
  const animated=performing?playing:!reduced&&(fire.visible||active?.geometry.hasAttribute('motionTag')||active?.children.length);
  if(view!=='studio'||document.hidden||(!dirty&&(!animated||now-last<1000/30)))return;
  if(performing)rehearse(Math.max(0,Math.min(.1,(now-last)/1000)));
  last=now;
  if(dirty){
    const aspect=innerWidth/innerHeight;
    let extent=civilian()?Math.max(innerHeight<500?35:30,24/aspect):Math.max(innerHeight<500?36:33,32/aspect);
    let center=innerHeight/2;
    // Reserve headroom for the raised tool, not just the resting silhouette.
    if(civilian()&&innerWidth<=760&&innerHeight>560){
      const top=scrub.getBoundingClientRect().bottom+8,bottom=$('#hint').getBoundingClientRect().top-29;
      extent=Math.max(extent,innerHeight*23.75/Math.max(120,bottom-top));
      center=(top+bottom)/2;
    }
    const h=extent/scale,offset=(center*2/innerHeight-1)*h;
    camera.left=-h*aspect;camera.right=h*aspect;camera.top=h+offset;camera.bottom=-h+offset;
    const focus=carvedPortrait()?Math.min(1,Math.max(0,(scale-1.56)/2)):0;
    const deathView=civilian()&&motion.selectedIndex===6&&picker.value!=='galley'&&picker.value!=='trader';
    // A fallen titan extends forward beyond its knees. Keep the whole
    // sweep in the frame, including the last frame of a paused clip.
    const fallen=deathView&&picker.value==='giantdeathrobot';
    const aim=elevation+focus*(portraitRise[picker.value]??0)-
      (picker.value==='galley'?6.55*clamp((scale-1)/.94,0,1):deathView?5.6:0);
    const centerX=deathView&&!fallen?-7.6:0;
    const centerZ=fallen?actors.giantdeathrobot.size*3.56:0;
    earth.position.z=centerZ;
    earth.scale.setScalar(fallen?23.8:15.7);
    camera.position.set(centerX+Math.sin(yaw)*95*Math.cos(pitch),95*Math.sin(pitch)+aim,centerZ+Math.cos(yaw)*95*Math.cos(pitch));
    camera.lookAt(centerX,aim,centerZ);camera.updateProjectionMatrix();fire.quaternion.copy(camera.quaternion);
    if(civilian())studioLight.orbit();
    if(paired())framePair();
    dirty=false;
  }
  clock.value=fire.material.uniforms.clock.value=reduced?0:now/1000;
  if(paired()){
    const sea=scene.getObjectByName('water');
    const surface=[earth,pedestal,sea].filter(obj=>obj.visible);
    for(const item of surface)item.visible=false;
    gpu.render(scene,camera);
    for(const item of surface)item.visible=true;
  }else gpu.render(scene,camera);
}

// A second, coastal diorama on the same spectator map, far from both village
// cameras. Only this page's in-memory projection gets the exhibition cities.
function stageSkyline(world){
  const tile=(x,y)=>world.map.tiles[(22+y)*world.map.width+52+x];
  for(let y=-3;y<=3;y++){
    for(let x=-5;x<=3;x++){
      const t=tile(x,y);
      if(!t.hill&&t.terrain!=='coast')t.terrain=y===-3?'plains':'grass';
    }
  }
  for(const [x,y] of [[0,1],[0,2],[1,2],[2,2],[0,3],[1,3],[2,3],[3,3]]){
    Object.assign(tile(x,y),{terrain:'coast',hill:false,feature:null,resource:null,ruin:false,village:false});
  }
  const cityIds=[];
  for(const [x,era,name] of [[-2,5,'金穗城'],[2,7,'云帆港']]){
    const t=tile(x,0),id=100+era;
    Object.assign(t,{cityId:id,owner:0,road:true,terrain:'grass',resource:null});
    cityIds.push(id);
    world.cities.push({...world.cities[0],id,name,tile:t.id,visualEra:era,isCapital:false,population:era+9});
  }
  const plots=[
    [-3,0,'campus','university'],[-1,0,'commercial','exchange'],[0,0,'theater','broadcast'],
    [1,0,'campus','lab'],[3,0,'theater','opera'],[0,1,'harbor','harbor'],
    [-2,1,'entertainment','stadium'],[-1,1,'govplaza','govplaza'],[1,1,'neighborhood','neighborhood'],
    [0,-1,'spaceport','spaceport'],[2,2,'harbor','lighthouse'],[-3,1,'commercial','market'],
    [2,1,'diplomatic_quarter','diplomatic_quarter'],[3,1,'industrial','factory']
  ];
  for(const [x,y,item,stage] of plots){
    const water=item==='harbor';
    Object.assign(tile(x,y),{terrain:water?'coast':'grass',feature:null,resource:null,owner:0,road:!water,
      district:{kind:'district',item,stage,city:cityIds[x>0?1:0]}});
  }
  for(const [x,y] of [[-4,0],[-4,1],[-3,-1],[-4,-1],[-2,2],[-1,2],[1,-1],[4,-2],[3,-2],[-1,-3],[-2,-3]]){
    Object.assign(tile(x,y),{terrain:'grass',feature:'forest',resource:null,ruin:false});
  }
  for(const [x,y] of [[-2,-1],[3,-1],[-1,3]]){
    Object.assign(tile(x,y),{improvement:'farm',resource:null,feature:null,owner:0,hill:false});
  }
  Object.assign(tile(-1,-1),{terrain:'grass',hill:false,feature:null,resource:null,improvement:null,
    road:true,owner:0,district:{kind:'wonder',item:'empire_state',city:cityIds[0]}});
  Object.assign(tile(2,-1),{terrain:'grass',hill:false,feature:null,resource:'oil',improvement:'well',owner:0});
  return tile(0,0).id;
}

// Assemble the coast only when requested: a large camera must not prefetch
// the wonder exhibition while inspecting the river or the original skyline.
function exhibition(world){
  const at=(x,y)=>world.map.tiles[(23+y)*world.map.width+26+x];
  const city={...world.cities[0],id:205,name:'万象港',visualEra:5,population:11,
    isCapital:false,tile:at(0,0).id,buildings:[],districts:[]};
  world.cities.push(city);
  for(let y=-5;y<=4;y++)for(let x=-7;x<=7;x++){
    const terrain=y>=3||y===2&&Math.abs(x)<=2?'coast':
      y===-2&&x<=-2?'desert':y<=-2?'plains':'grass';
    Object.assign(at(x,y),{terrain,hill:false,feature:null,resource:null,owner:null,road:false,
      river:false,riverEdges:[],ruin:false,village:false,naturalWonder:null,improvement:null,
      cityId:null,district:null,archaeology:null});
  }
  const rows=[
    [-3,['great_ziggurat','teotihuacan_sun_pyramid','chichen_itza','dayan_pagoda','temple_of_heaven']],
    [-2,['pyramids','hanging_gardens','oracle','parthenon','stonehenge']],
    [-1,['greatlibrary','colosseum','pantheon_rome','brandenburg_gate','louvre']],
    [0,['big_ben','eiffel',null,'empire_state','burj_khalifa']]
  ];
  for(const [y,names] of rows)names.forEach((item,i)=>{
    const t=at(y===-1?[-3,-2,-1,2,3][i]:i-2,y);
    Object.assign(t,{owner:0,road:y>=-1});
    if(!item)t.cityId=city.id;
    else t.district={kind:'wonder',city:city.id,item};
  });
  for(const x of [0,1])Object.assign(at(x,-1),{owner:0,feature:'forest'});
  for(const [x,item,stage] of [[-2,'commercial','exchange'],[-1,'campus','university'],
    [0,'harbor','harbor'],[1,'theater','broadcast'],[2,'neighborhood','neighborhood']]){
    const t=at(x,1),port=item==='harbor';
    Object.assign(t,{owner:0,terrain:port?'coast':'grass',road:!port,district:{kind:'district',city:city.id,item,stage}});
  }
  Object.assign(at(0,2),{owner:0,district:{kind:'wonder',item:'sydney_opera',city:city.id}});
  for(const s of [-1,1]){
    for(let j=-4;j<=1;j++)at(s*(3+(j%2===0?0:1)),j).feature='forest';
    for(const j of [-3,1])at(s*3,j).improvement='farm';
  }
  return at(0,-1).id;
}
// Keep the seeded ridge and the ruin's actual neighbours. Dress the slopes
// around it on a copy only; the original valley is still available for QA.
function woodland(world){
  const {tiles,width}=world.map;
  const site=tiles.find(t=>t.ruin&&t.hill&&t.variant===691);
  const at=(x,y)=>tiles[site.id+x+y*width];
  for(const [x,y] of [[-2,-1],[-1,0],[-2,1],[-1,1],[-2,2],[-1,2],[0,2],[-1,3],[0,3],[0,4],[0,-2],[1,-1]]){
    at(x,y).feature='forest';
  }
  for(const [x,y] of [[2,-2],[3,-2],[4,-2],[2,-1],[1,0],[2,0],[3,0],[4,0],
                        [1,1],[2,1],[3,1],[1,2],[3,2],[4,2],[1,3],[2,3],[3,3],[2,4]]){
    at(x,y).feature='jungle';
  }
  for(const [x,y] of [[-2,2],[-1,2],[0,1],[1,1],[1,0],[2,0],[3,0],[4,0],[5,0]])at(x,y).road=true;
  at(-2,2).improvement='lumbermill';
  return site.id;
}

// The exhibition coast is a disposable copy. Its changing valleys, islands
// and cities must never become neighbours of the standard river/skyline shots.
function showcase(world,heritage){
  world.units=[];
  const at=(x,y)=>world.map.tiles[(22+y)*world.map.width+29+x];
  for(let y=-9;y<=8;y++)for(let x=-12;x<=12;x++){
    const water=y>=(heritage?3:2)+(x<-4?1:0);
    const terrain=water?'coast':!heritage&&x<-3?'desert':y<=-5&&!heritage?'tundra':'grass';
    Object.assign(at(x,y),{terrain,hill:!water&&y<-2&&Math.abs(x+2*y)%3===1,
      feature:terrain==='grass'&&Math.abs(x*5+y*3)%4===1?'forest':null,resource:null,owner:null,road:false,
      river:false,riverEdges:[],ruin:false,village:false,naturalWonder:null,improvement:null,
      cityId:null,district:null,archaeology:null,camp:false,fort:null,construction:null});
  }
  if(!heritage){
    const sites=[
      [-3,-2,'mount_kilimanjaro'],[-1,-3,'mount_everest'],[1,-2,'mount_fuji'],[3,-3,'mount_roraima'],
      [-3,0,'grand_canyon'],[-2,1,'grand_prismatic_spring'],[-1,-1,'zhangjiajie'],
      [0,1,'victoria_falls'],[1,0,'li_river_karst'],[3,0,'iguazu_falls'],
      [-3,2,'giants_causeway'],[-1,3,'great_barrier_reef'],[1,3,'ha_long_bay'],[3,2,'milford_sound'],
      [-5,1,'uluru'],[-6,-1,'eye_of_the_sahara'],[-8,0,'namib_sand_sea'],[-7,2,'lencois_maranhenses'],
      [-6,3,'dallol'],[-8,-2,'salar_de_uyuni'],[-6,5,'dead_sea'],[-4,-5,'mount_bromo'],
      [-2,-6,'vatnajokull_glacier'],[0,-6,'lena_pillars'],[2,-6,'torres_del_paine'],[5,-5,'mount_etna'],
      [5,-2,'mount_vesuvius'],[6,0,'yosemite_valley'],[7,-3,'tsingy_de_bemaraha'],[6,2,'lake_baikal'],
      [5,4,'lake_titicaca'],[5,1,'pamukkale'],[8,1,'niagara_falls'],[8,-1,'chocolate_hills'],
      [9,-3,'blyde_river_canyon']
    ];
    for(const [x,y,key] of sites){
      const def=NATURAL_WONDERS[key];
      Object.assign(at(x,y),{terrain:def.terrains[0],hill:false,feature:null,naturalWonder:key});
    }
    for(const [x,y] of [[-2,-2],[0,-2],[-2,0],[0,-1],[2,-1],[2,1],[-1,1],[4,0],[1,-1],[0,0],[3,-1],[4,-2],[-2,-1],[-4,-2]]){
      Object.assign(at(x,y),{terrain:'grass',feature:'forest'});
    }
    for(const [x,y] of [[-3,-4],[-2,-3],[-1,-4],[1,-4],[2,-4],[4,-3],[3,-5]]){
      Object.assign(at(x,y),{terrain:'mountain',feature:null});
    }
    for(const [x,y] of [[-1,2],[2,2],[-2,3],[0,4]]){
      Object.assign(at(x,y),{terrain:'grass',hill:true,feature:'forest'});
    }
  }else{
    const seats=[];
    const cities=[[-2,0,'洛京','great_wall_bastion'],[2,0,'白鹭城','tenshu_keep'],
      [-6,0,'七丘城','triumphal_forum'],[6,0,'日轮城','obelisk'],[-2,-5,'鹿苑','edict_pillar'],
      [3,-5,'月泉','maurya_stepwell'],[9,0,'云岭','inca_tambo']];
    for(const [x,y,name,key] of cities){
      const tile=at(x,y),id=300+seats.length,wallLevel=BUILDINGS[key].wallLevel||0;
      Object.assign(tile,{cityId:id,terrain:'grass',owner:0,feature:null,road:true,hill:false});
      const city={...world.cities[0],id,name,isCapital:false,visualEra:1,population:7,tile:tile.id,
        walls:wallLevel?100:0,wallMax:100,wallLevel,buildings:[key],districts:[]};
      world.cities.push(city);seats.push(city);
    }
    for(const [x,y,key,i] of [
      [-3,-1,'salt_iron_office',0],[-1,-2,'mingtang_hall',0],[-1,0,'honglu_pavilion',0],
      [1,-1,'jiphyeonjeon',1],[3,-2,'mongol_ordu',1],[3,0,'peter_arsenal',1],
      [-3,1,'acropolis_odeon',0],[-1,1,'pairidaeza_garden',0],[0,0,'satraps_court',0],
      [1,1,'ayyubid_madrasa',1],[2,1,'grand_bazaar',1],[0,2,'royal_dockyard',1],
      [-5,1,'roman_bath',2],[-6,-1,'basilikoi_paides',2],[5,-1,'ptolemaic_mouseion',3],
      [5,1,'mortuary_temple',3],[7,1,'suguba_market',3],[8,-1,'ikanda',6]
    ]){
      let item=key;
      while(BUILDINGS[item].kind==='building')item=BUILDINGS[item].building;
      const tile=at(x,y),city=seats[i],water=key==='royal_dockyard';
      Object.assign(tile,{terrain:water?'coast':'grass',owner:0,road:!water,feature:null,hill:false,
        district:{kind:'district',item,stage:key,city:city.id}});
      city.districts.push({item,tile:tile.id});
    }
    for(const [x,y,item,stage,i] of [[-2,1,'commercial','market',0],[1,0,'theater','opera',1],
      [0,-1,'holy','shrine',0],[-1,-1,'campus','library',0],[2,-1,'commercial','bank',1],
      [0,1,'commercial','market',0],[-4,0,'campus','library',0],[3,1,'theater','theater',1],
      [-4,2,'harbor','harbor',0],[3,3,'harbor','lighthouse',1]]){
      const port=item==='harbor';
      Object.assign(at(x,y),{terrain:port?'coast':'grass',owner:0,road:!port,feature:null,hill:false,
        district:{kind:'district',item,stage,city:seats[i].id}});
    }
    for(const [x,y] of [[-3,2],[-1,2],[1,2],[2,2],[-3,-2],[1,-2],[0,-2],[-4,-1],[4,0]]){
      Object.assign(at(x,y),{feature:null,improvement:'farm'});
    }
    for(const [x,y] of [[-2,-2],[2,-2],[-4,-2],[-2,2],[3,2],[-3,-3],[1,-3],[4,-1],[-4,1],[0,-3]]){
      at(x,y).feature='forest';
    }
  }
  return at(0,0).id;
}
const journeys={
  anchorage:'蓝湾舰队',motorpool:'装甲纵队',aerodrome:'滨海空港',
  standards:'麦野会阵',
  clash:'海岸交锋',
  cavalcade:'草径交锋',oars:'帆影交锋',
  wayfarers:'驼铃渡口',
  pioneers:'拓荒小径',
  portraits:'山海雕廊',citadel:'四代城郭',
  jade:'山乡梯田',fork:'双溪汇流',raising:'万象营造',embers:'烽烟旧城',
  vesper:'暮色星港',orchards:'四季田园',cyclone:'风眼之海',caldera:'熔火群峰',
  spate:'洪峰过境',sirocco:'沙海长风',whiteout:'北境暴雪',parched:'旱季荒原',
  estuary:'白崖潮汐',divide:'雪岭流沙',meridian:'子午线港',
  harvest:'金穗河湾',railway:'群峰列车',oldtown:'四城春秋',works:'炉火海岸',
  ice:'风与冰的边境',grandtour:'山河万国',frontier:'长河新城'
};
const damage=['完好','受损','修复'],stormPhases=['平静','强盛','消散'];
const landBeats=['驻足','连贯演示','交锋回撤','胜后进占','反击退场','斥候出击'];
const phases={raising:['开工','兴建','落成'],embers:damage,citadel:damage,
  standards:['驻足','连贯演示','整队驻守','勇士出阵','矛兵出阵','剑士出阵','胜后进占','反击退场'],
  clash:landBeats,cavalcade:landBeats,oars:[...landBeats.slice(0,-1),'对岸来袭'],
  wayfarers:['驻足','连贯演示','往返行进','各显身手'],
  pioneers:['驻足','连贯演示','往返行走','整地立旗'],
  sirocco:stormPhases,whiteout:stormPhases,parched:stormPhases};
let nextCue=0,beat=0;
const skirmish=name=>name==='clash'||name==='cavalcade'||name==='oars'||name==='standards';
const walkingTour=name=>name==='pioneers'||name==='wayfarers'||skirmish(name);
const harborTour=name=>name==='anchorage'||name==='motorpool'||name==='aerodrome';
const outward=type=>['builder','scout','trader','galley'].includes(type)?-1:1;
let cast=[];
function orientCast(){
  for(const [i,u] of cast.entries())
    map.unitFacings.set(u.id,view==='standards'?[.32,Math.PI-.27,-1.161][i]:i%2?Math.PI:0);
}
function resetWalk(){
  if(skirmish(view))map.setState({...map.game,units:cast});
  map.unitJourneys.clear();
  map.unitTurns.clear();
  map.effects=[];
  nextCue=beat=0;
  for(const u of map.game.units)map.unitFacings.set(u.id,outward(u.type)<0?.454:Math.PI-.454);
  if(skirmish(view))orientCast();
  map.unitFrame=true;
}
function rehearseClash(mode,now){
  const trio=view==='standards';
  if(trio)mode=mode===1?2+beat++%6:mode;
  if(trio&&mode===2){
    resetCastWork(now);
    return;
  }
  const solo=trio?(mode-3)%3:0;
  if(trio)mode=mode<6?2:mode-3;
  const result=mode===1?beat++%4:mode-2;
  const duration=view==='clash'?1.82:2.42;
  const units=[],effects=[];
  const pairs=trio?[cast[solo],cast[(solo+1)%3]]:cast;
  if(trio)units.push(cast[(solo+2)%3]);
  for(let i=0;i<pairs.length;i+=2){
    const reverse=result===3;
    const actor=pairs[i+(reverse?1:0)],target=pairs[i+(reverse?0:1)];
    const attack={kind:'attack',actor,target,started:now,duration,facing:map.unitFacings.get(actor.id)};
    effects.push(attack);
    if(result===0||reverse)effects.push({kind:'hurt',actor:target,started:now+duration*.5,duration:.83,damage:23});
    else effects.push({kind:'death',actor:result===1?target:actor,started:now+duration*.5+.135,
      duration:2.023,charge:result===2?attack:null,received:result===1?attack:null,pursuit:result===1?attack:null});
    if(result!==2)units.push(result===1?{...actor,tile:target.tile}:actor);
    if(result!==1)units.push(target);
  }
  map.setState({...map.game,units});
  map.unitJourneys.clear();map.unitTurns.clear();
  orientCast();
  map.effects=effects;
  map.unitFrame=true;nextCue=now+duration+(result===1||result===2?2.35:1.14);
}
function resetCastWork(now){
  map.setState({...map.game,units:cast});
  orientCast();
  map.effects=cast.map((actor,i)=>({kind:'work',action:'fortify',actor,started:now+i*.235,duration:2.317}));
  map.unitFrame=true;nextCue=now+3.53;
}
// Display-only cues; no commands or events are sent to a match.
function rehearseMap(){
  const mode=$('#phase').selectedIndex,now=map.actionTime;
  if(map.menuOpen||map.reduced||!mode||now<nextCue)return;
  if(skirmish(view))return rehearseClash(mode,now);
  const cue=(mode===2?['out','back']:mode===3?['work']:['work','out','back']);
  const stage=cue[beat++%cue.length];
  for(const actor of map.game.units){
    if(stage==='work'){
      map.effects.push({kind:'work',action:actors[actor.type].event,
        actor,started:now+(outward(actor.type)<0?0:.29),duration:2.34});
    }else{
      const p=map.position(map.game.map.tiles[actor.tile]);
      const from={x:p.x+outward(actor.type)*(actor.type==='galley'?46:actor.type==='horseman'?42:23),y:p.y-(view==='pioneers'?11.2:0)};
      const route=stage==='out'?[p,from]:[from,p];
      const heading=map.unitJourneys.get(actor.id)?.headings.at(-1)??map.unitFacings.get(actor.id);
      const j=createJourney(actor.type,route,heading,now);
      // Keep the outbound end planted until the return journey takes over;
      // the read-only actor's logical tile is always its home.
      j.turn=.58;j.travel=1.73;j.duration=stage==='out'?Infinity:j.turn+j.travel+j.stop;
      map.unitJourneys.set(actor.id,j);
    }
  }
  map.unitFrame=true;
  nextCue=now+(stage==='work'?3.76:2.71);
}
function itinerary(world,name,phase=1){
  const {tiles,width}=world.map,at=(x,y)=>tiles[(22+y)*width+34+x];
  world.units=[];
  // Staged landscapes are detached from the sample world's hazard locations.
  world.climate={enabled:true,risks:[],inundated:[],disasters:[],rainfall:57};
  const blank={ruin:false,camp:false,archaeology:null,tunnel:false,construction:null,pillaged:false,
    cityId:null,owner:null,village:false,cityState:null,feature:null,district:null,road:false,roadPillaged:false,
    railroad:false,river:false,hill:false,hidden:false,visible:true,improvement:null,naturalWonder:null,resource:null};
  for(let y=-10;y<=9;y++)for(let x=-13;x<=13;x++){
    const polar=name==='ice',high=y<-2&&Math.abs(x+y*2)%4!==1;
    const coast=y>=(name==='works'?2:4)||name==='grandtour'&&y>=2;
    const terrain=coast?'coast':high?'mountain':polar?'tundra':x<-5?'plains':'grass';
    Object.assign(at(x,y),blank,{terrain,riverEdges:[],hill:!coast&&!high&&y===-2,
      feature:!coast&&!high&&(y===-2||Math.abs(x*7+13*y)%5<2)?'forest':null});
  }
  const put=(x,y,props)=>Object.assign(at(x,y),{terrain:'grass',feature:null,hill:false,owner:0},props);
  function town(x,y,name,era,buildings=[]){
    const id=420+world.cities.length,t=put(x,y,{cityId:id,road:true});
    world.cities.push({...world.cities[0],tile:t.id,name,id,visualEra:era,population:9,
      isCapital:false,buildings,districts:[],walls:buildings.includes('walls')?100:0,wallMax:100});
    return id;
  }
  const district=(x,y,city,item,stage=item,extra={})=>put(x,y,{district:{city,kind:'district',item,stage},...extra});
  const wonder=(x,y,city,item,terrain='grass')=>put(x,y,{terrain,district:{city,item,kind:'wonder'}});
  function river(x,end=3){
    // Follow actual hex edges, including the alternating half-column offset.
    for(let y=-3;y<=end;y++){
      const left=at(x,y),right=at(x+1,y);
      left.river=right.river=true;
      left.riverEdges.push(0);right.riverEdges.push(3);
      if(y===end)continue;
      if(left.r%2===0){right.riverEdges.push(4);at(x,y+1).riverEdges.push(1);}
      else{left.riverEdges.push(5);at(x+1,y+1).riverEdges.push(2);}
    }
  }
  function storm(type,x,y,radius){
    const center=at(x,y),ids=[];
    for(const t of tiles){
      const dx=t.q-center.q,dy=t.r-center.r;
      if(Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dx+dy))<=radius)ids.push(t.id);
    }
    world.climate.disasters.push({id:1,type,severity:3,tiles:ids,center:center.id});
  }
  if(harborTour(name)){
    // One disposable projection, with the same turn, coastline and light
    // across the three stops. The two deck aircraft are independent units.
    for(let y=-3;y<=6;y++)for(let x=-7;x<=7;x++){
      const edge=Math.abs(x)>3?3:x===-3||x===2?2:1;
      if(y>=edge)put(x,y,{terrain:y>edge+2?'ocean':'coast',owner:null});
      else if(y===0)put(x,y,{road:true});
    }
    const city=town(-3,-1,'蓝湾',6);
    district(-2,-1,city,'industrial','factory',{road:true});
    district(-1,-1,city,'airport');
    district(0,-1,city,'campus','lab',{road:true});
    district(-3,1,city,'harbor','seaport',{terrain:'coast'});
    district(2,1,city,'harbor','lighthouse',{terrain:'coast'});
    put(1,-1,{improvement:'farm'});put(2,-1,{feature:'forest',hill:true});
    put(-2,0,{road:true,railroad:true});put(-3,0,{road:true,railroad:true});
    const station=(type,x,y,carrierId)=>{
      const unit={id:5400+world.units.length,owner:0,type,tile:at(x,y).id,hp:100,maxHp:100,
        moves:2,level:0,xp:0,acted:false,fortified:false};
      if(carrierId)unit.carrierId=carrierId;
      world.units.push(unit);
      return unit.id;
    };
    const deck=station('aircraftcarrier',0,2);
    station('jetfighter',0,2,deck);station('fighter',0,2,deck);
    station('assaultship',-1,2);station('destroyer',1,2);
    station('battleship',-2,3);station('submarine',1,3);
    station('tank',-1,0);station('modernarmor',0,0);station('mechanized',1,0);
    station('rocketartillery',2,0);station('bomber',-1,-1);
    return name==='anchorage'?at(0,2).id:name==='aerodrome'?at(-1,-1).id:at(0,0).id;
  }else if(name==='standards'){
    for(let y=-3;y<=3;y++)for(let x=-5;x<=5;x++){
      const edge=Math.abs(x+.5)>1.5;
      const wood=edge&&(x+y)%3!==0||y===-2;
      put(x,y,{road:y===0,feature:wood?'forest':null,hill:wood&&y<0,
        improvement:!wood&&(y===2||y===-1||edge)?'farm':null});
    }
    put(-1,-1,{village:true,improvement:null});
    put(-2,1,{improvement:'farm'});
    put(0,1,{improvement:'farm'});
    for(const [type,x,y] of [['warrior',-1,0],['spearman',0,0],['swordsman',-1,1]]){
      world.units.push({id:5300+world.units.length,owner:0,type,tile:at(x,y).id,hp:100,maxHp:100,
        moves:2,level:0,xp:0,acted:false,fortified:false});
    }
    cast=world.units;
  }else if(name==='wayfarers'||skirmish(name)){
    for(let y=-3;y<=3;y++)for(let x=-6;x<=6;x++){
      const bay=y>=1&&Math.abs(x)<4,woods=y<=-2&&(x<-1||x>1)||Math.abs(x)>=3;
      put(x,y,{terrain:bay?'coast':'grass',hill:!bay&&y===-3,feature:!bay&&woods?'forest':null,
        road:y===0,improvement:!woods&&y===-2?'farm':null});
    }
    put(-1,-2,{village:true,improvement:null});
    put(-2,-1,{feature:'forest',hill:true});
    put(1,-1,{improvement:'farm',resource:'wheat'});
    put(2,0,{improvement:'plantation'});
    put(-3,0,{improvement:'farm'});
    const land=[['horseman',-1,0],['scout',0,0]],sea=[['galley',-1,1],['galley',0,1]];
    const roster=name==='cavalcade'?land:name==='oars'?sea:name==='clash'?[...land,...sea]:
      [['scout',-1,-1],['horseman',0,-1],['trader',-1,0],['missionary',0,0],['galley',-1,1]];
    if(skirmish(name)){
      put(-1,-1,{village:true});put(0,-1,{feature:'forest'});
      put(-1,-2,{improvement:'farm',village:false});
    }
    for(const [type,x,y] of roster){
      world.units.push({id:5200+world.units.length,owner:0,type,tile:at(x,y).id,hp:100,maxHp:100,
        moves:2,charges:3,level:0,xp:0,acted:false,fortified:false});
    }
    if(skirmish(name))cast=world.units;
  }else if(name==='pioneers'){
    for(let y=-2;y<=2;y++)for(let x=-6;x<=5;x++){
      const trees=y<0&&(y===-2||x<-1||x>0)||y===1&&Math.abs(x+1)>2;
      put(x,y,{hill:y===-2,feature:trees?'forest':null,road:y===0,
        improvement:!trees&&y!==0?'farm':null,resource:y===1?'wheat':null});
    }
    put(-1,-1,{village:true,improvement:null});
    river(1);
    for(const [i,type]of ['builder','settler'].entries()){
      world.units.push({id:5100+i,owner:0,type,tile:at(i-1,0).id,hp:100,maxHp:100,
        moves:2,charges:i?0:3,level:0,xp:0,acted:false,fortified:false});
    }
  }else if(name==='portraits'){
    for(let y=-2;y<=3;y++)for(let x=-7;x<=7;x++)
      put(x,y,{terrain:y>=1?'coast':'grass',feature:y<0||y===0&&Math.abs(x)>2?'forest':null,hill:y<0});
    const city=town(-3,0,'石湾',4);
    wonder(-1,0,city,'mount_rushmore');
    wonder(1,0,city,'cristo_redentor');
    wonder(-1,1,city,'colossus','coast');
    wonder(0,1,city,'statue_of_liberty','coast');
    river(-4,0);
  }else if(name==='citadel'){
    for(let x=-7;x<=7;x++)for(let y=-2;y<=3;y++)
      put(x,y,{feature:Math.abs(y)>1?'forest':null,hill:Math.abs(y)>1,road:y===0});
    for(const [j,wall] of ['walls','medievalwalls','renaissancewalls','steelwalls'].entries()){
      const x=j*2-3,id=town(x,0,['沙垒','岚堡','铜门','白港'][j],[0,2,3,5][j],j?['walls',wall]:['walls']);
      Object.assign(world.cities.find(c=>c.id===id),{wallLevel:j+1,walls:phase===1?(j===3?0:42):100});
      put(x,1,{road:true});put(x,-1,{improvement:'farm'});
    }
  }else if(name==='jade'||name==='fork'){
    const fields=name==='jade';
    for(let y=-3;y<=3;y++)for(let x=-8;x<=8;x++){
      const hillside=y<2&&y>=-2&&(Math.abs(x)<3||y<0);
      const rice=fields&&hillside&&x!==-3&&(y!==-1||x!==1);
      const forest=!rice&&y!==2&&(x<-1||x>1||y<0)&&Math.sin(x*21+y*4)>.01;
      put(x,y,{terrain:y===-3&&x%3?'mountain':'grass',hill:hillside&&(fields||Math.abs(x)>2),
        improvement:rice?'farm':null,feature:forest?'forest':null,road:y===2});
    }
    if(fields){
      put(1,-1,{village:true,hill:true});
      put(-2,2,{road:true,improvement:'plantation'});
    }else{
      // A second upstream branch joins the south-east corner of the centre plot.
      for(let x=-5;x<=0;x++)for(const dir of [4,5]){
        const a=at(x,0),b=at(dir===5?x:x-1,1);
        a.river=b.river=true;a.riverEdges.push(dir);b.riverEdges.push(dir-3);
      }
      put(2,2,{village:true,road:true});
      put(2,1,{improvement:'farm'});
    }
    river(0);
  }else if(name==='raising'||name==='embers'){
    for(let y=-2;y<=3;y++)for(let x=-8;x<=8;x++){
      const edge=Math.abs(x)>3||y===-2||y===3;
      put(x,y,{feature:edge&&(x+y*2)%3?'forest':null,hill:edge,road:y===0});
    }
    const city=town(-2,0,'岚京',2,['walls']);
    if(name==='raising'){
      const works=[[-3,-1,'pyramids'],[-1,-1,'colosseum'],[1,-1,'big_ben'],[3,-1,'burj_khalifa'],
        [-1,0,'campus'],[0,0,'temple_of_heaven'],[1,0,'industrial'],[2,0,'eiffel'],
        [-3,1,'holy'],[-2,1,'greatlibrary'],[0,1,'govplaza'],[1,1,'theater'],[2,1,'commercial']];
      for(const [x,y,item] of works){
        const kind=BUILDINGS[item]?.kind==='district'?'district':'wonder';
        if(phase<2)put(x,y,{construction:{city,item,kind,stage:phase?'building':'started'}});
        else if(kind==='wonder')wonder(x,y,city,item);
        else district(x,y,city,item);
      }
    }else{
      const damaged=phase===1;
      const second=town(1,0,'长津',5,['tenshu_keep','walls']);
      world.cities.find(c=>c.id===city).hp=damaged?119:200;
      Object.assign(world.cities.find(c=>c.id===second),{hp:damaged?52:200,walls:damaged?0:100});
      for(const [x,y,item,stage] of [[-3,-1,'campus','university'],[-1,-1,'industrial','factory'],
        [0,-1,'commercial','bank'],[2,-1,'holy','temple'],[-1,0,'govplaza'],[0,0,'diplomatic_quarter'],
        [2,0,'theater','opera'],[-2,1,'campus','library'],[0,1,'commercial','market'],[1,1,'industrial','workshop']])
        district(x,y,x<0?city:second,item,stage,{pillaged:damaged&&(x!==-1||y!==0),road:y===0});
      for(const [x,y,improvement] of [[-3,1,'farm'],[-1,1,'mine'],[2,1,'well'],[3,0,'pasture']])
        put(x,y,{improvement,pillaged:damaged,road:false});
      wonder(1,-1,second,'parthenon');
    }
    river(-4);
  }else if(name==='cyclone'){
    for(let y=-7;y<=9;y++)for(let x=-13;x<=13;x++){
      const outer=Math.abs(x)+Math.abs(y)*.55;
      if(y<=-4||outer>6&&y<=0)put(x,y,{hill:true,feature:'forest'});
      else put(x,y,{terrain:y<-2||outer>5?'coast':'ocean'});
    }
    const port=town(-2,-4,'望潮',5);
    district(-3,-3,port,'harbor','lighthouse',{terrain:'coast'});
    district(-2,-3,port,'harbor','shipyard',{terrain:'coast'});
    storm('hurricane',0,0,2);
  }else if(name==='caldera'){
    for(let y=-4;y<=3;y++)for(let x=-6;x<=6;x++){
      const peak=y<-1||!y&&Math.abs(x)<4&&x%2===0||y===-1&&x%3===-1;
      put(x,y,peak?{terrain:'mountain'}:{terrain:'plains',hill:y<2,
        feature:y>1&&x%3||y>0&&Math.abs(x)>=2||y===-1&&x%2?'forest':null});
    }
    for(const x of [-2,0,2])world.climate.risks.push({tile:at(x,0).id,volcano:true});
    put(3,1,{naturalWonder:'mount_etna',terrain:'mountain'});
    storm('eruption',0,0,1);
  }else if(name==='sirocco'||name==='whiteout'||name==='parched'){
    const ice=name==='whiteout',dry=name==='parched';
    for(let y=-3;y<=4;y++)for(let x=-10;x<=10;x++){
      put(x,y,{terrain:ice?(y<0?'snow':'tundra'):dry?'plains':'desert',hill:Math.abs(y)>1&&x%3===0,
        feature:ice&&Math.abs(x)>1?'forest':null,improvement:dry&&y===1&&x%3?'farm':null});
    }
    put(-2,0,{village:true,terrain:ice?'tundra':dry?'plains':'desert'});
    if(phase===1)storm(ice?'blizzard':dry?'drought':'duststorm',0,0,1);
  }else if(name==='orchards'||name==='spate'){
    for(let x=-8;x<=8;x++){
      for(let y=-2;y<=2;y++)put(x,y,{improvement:'farm',hill:y===-2&&x<1});
      put(x,3,{feature:x%3?'forest':null});
    }
    for(let x=-6;x<=6;x++)put(x,-1,{road:true,improvement:null});
    const market=town(2,-1,'青园',2);
    district(3,-1,market,'commercial','market');
    river(0);
    if(name==='spate')storm('flood',0,0,1);
  }else if(name==='vesper'){
    for(let y=-3;y<=5;y++)for(let x=-8;x<=8;x++){
      if(y>0)put(x,y,{terrain:y>2?'ocean':'coast'});
      else put(x,y,{road:y===0,feature:y<0?'forest':null,hill:y<-1});
    }
    const id=town(0,0,'星港',6);
    wonder(-1,0,id,'big_ben');wonder(0,1,id,'statue_of_liberty','coast');
    wonder(1,-1,id,'empire_state');wonder(2,0,id,'burj_khalifa');wonder(-3,-1,id,'eiffel');
    district(1,0,id,'commercial','exchange');district(-2,0,id,'theater','opera');
    district(2,1,id,'harbor','lighthouse',{terrain:'coast'});
    district(-2,1,id,'harbor','shipyard',{terrain:'coast'});
    district(-1,-1,id,'campus','lab');district(0,-1,id,'industrial','factory');
  }else if(name==='estuary'||name==='meridian'){
    const city=name==='meridian';
    for(let x=-13;x<=13;x++){
      const cape=Math.round(1.1*Math.sin(x*.81)-.61*Math.cos(x*.54));
      const tide=city?1:1+cape;
      for(let y=-6;y<=9;y++){
        const headland=!city&&y>=tide-2&&(x<=-2||x>=3);
        const high=y<-2&&(Math.sin(x*1.34+y*.53)>.27||y<-4);
        if(y>=tide)put(x,y,{terrain:y>=tide+2?'ocean':'coast'});
        else if(high||headland&&x<-2&&y===tide-1)put(x,y,{terrain:'mountain'});
        else if(!city&&x>=-1&&x<=1&&y>=-2)put(x,y,{});
        else put(x,y,{hill:headland||y<-1,feature:y<-1||headland&&x%2?'forest':null});
      }
    }
    if(city){
      for(let x=-5;x<=5;x++)put(x,0,{road:true});
      const id=town(-3,0,'星港',6);
      wonder(-2,-1,id,'cern_lhc');wonder(2,-1,id,'iter_reactor');
      wonder(-1,0,id,'big_ben');wonder(0,1,id,'statue_of_liberty','coast');
      district(2,0,id,'campus','nuclear',{road:true});
      district(-3,1,id,'harbor','shipyard',{terrain:'coast'});
      district(2,1,id,'harbor','lighthouse',{terrain:'coast'});
      for(const x of [-5,-1,1,4])put(x,-1,{feature:'forest'});
    }else{
      for(let x=-1;x<=1;x++)for(let y=-2;y<=0;y++)put(x,y,{});
      for(const x of [-1,0,1])put(x,1,{terrain:'coast'});
      river(-1,0);
      put(2,-1,{village:true});
    }
  }else if(name==='divide'){
    for(let x=-13;x<=13;x++)for(let y=-8;y<=8;y++){
      const line=y+.46*x+.64*Math.sin(x*1.34),ridge=Math.abs(line+2.26);
      const terrain=ridge<.85?'mountain':line<-3.76?'snow':line<-.98?'tundra':
        line<.65?'grass':line<1.49?'plains':'desert';
      put(x,y,{terrain,hill:terrain!=='mountain'&&(ridge<1.6||Math.sin(x*.91-y*1.32)>.62),
        feature:line<.21&&ridge>=.85&&line>-3.5&&x%3?'forest':null});
    }
  }else if(name==='frontier'){
    const west=town(-2,0,'星台',2,['walls','medievalwalls']),east=town(1,0,'长河港',6,['floodbarrier']);
    river(-1,1);
    for(const x of [-3,-1,0,2,3])put(x,0,{road:true});
    for(const [x,y,key] of [
      [-3,-1,'observatory'],[-2,-1,'terracotta_army'],[-4,0,'great_zimbabwe'],[-3,1,'sankore_madrasa'],
      [0,-1,'hoover_dam'],[1,-1,'ruhr_valley'],[2,-2,'mount_rushmore'],[3,-1,'cern_lhc'],
      [2,1,'iter_reactor'],[-1,1,'three_gorges_dam'],[0,1,'broadway'],[2,0,'bletchley_park'],
      [1,2,'panama_canal'],[-2,2,'cristo_redentor']
    ])wonder(x,y,x<-1?west:east,key);
    for(let x=-5;x<=5;x++){
      if(x!==-2&&x!==1)put(x,2,{terrain:'coast'});
      put(x,3,{terrain:'coast'});
    }
    district(1,1,east,'commercial','exchange',{road:true});
    district(-2,1,west,'campus','university',{road:true});
    district(0,2,east,'harbor','shipyard',{terrain:'coast'});
    district(3,2,east,'harbor','lighthouse',{terrain:'coast'});
    for(const x of [-4,-1,2])put(x,-1,{feature:'forest'});
    put(-4,1,{improvement:'farm'});
  }else if(name==='grandtour'){
    const id=town(-5,0,'海丝',5);
    const rows=[
      ['machu_picchu','himeji_castle','potala_palace','mont_saint_michel','sagrada_familia','fast_telescope','svalbard_vault'],
      ['petra','weiyang_palace','forbidden','summer_palace','angkor_wat','mahabodhi_temple','nalanda'],
      ['oxford','notre_dame','taj_mahal','saint_basil','hagia_sophia','st_peters','hermitage'],
      ['alhambra','topkapi_palace','borobudur','knossos_palace','temple_of_artemis','karnak','halicarnassus'],
      ['torre_de_belem','great_lighthouse','golden_gate','statue_of_liberty','brooklyn_bridge','venetian_arsenal','colossus']
    ];
    rows.forEach((row,j)=>row.forEach((key,i)=>wonder(i-3,j-2,id,key,j===4?'coast':'grass')));
  }else if(name==='oldtown'){
    const eras=['陶谷','白石城','钟楼镇','雾都'];
    for(let j=0;j<4;j++){
      const x=j*2-3,city=town(x,0,eras[j],[0,1,2,4][j],j===2?['walls','medievalwalls']:['monument','granary']);
      const [item,stage]=[['commercial','market'],['campus','library'],['campus','university'],['theater','opera']][j];
      district(x,-1,city,item,stage);
      put(x+1,0,{road:true});
      if(j<3)put(x,1,{improvement:['farm','pasture','plantation'][j]});
      else put(x,1,{construction:{kind:'wonder',city,item:'eiffel',stage:'building'}});
    }
    for(let i=-5;i<5;i++)put(i,2,{road:true,railroad:true});
    put(-2,1,{camp:true});
  }else if(name==='works'){
    const city=town(0,0,'铸湾',5);
    ['windplant','solarplant','powerplant','hydroplant','coalplant','oilplant','factory'].forEach((key,i)=>district(i-3,-1,city,'industrial',key));
    for(let i=-4;i<=4;i++)Object.assign(at(i,0),{road:true,feature:null,owner:0,railroad:true});
    district(-3,1,city,'airport');district(-2,1,city,'industrial','workshop');
    district(-1,1,city,'commercial','bank');district(0,1,city,'theater','archaeological_museum');
    district(1,1,city,'entertainment');district(2,1,city,'campus','nuclear');
    district(3,1,city,'preserve');district(-1,2,city,'harbor','shipyard',{terrain:'coast'});
    district(1,2,city,'harbor','lighthouse',{terrain:'coast'});
    put(2,0,{construction:{kind:'wonder',city,item:'eiffel',stage:'building'},road:false,railroad:false});
  }else if(name==='ice'){
    const rows=[
      ['mount_kilimanjaro','mount_everest','milford_sound','vatnajokull_glacier','lake_baikal'],
      ['grand_canyon','yosemite_valley','pamukkale','chocolate_hills','uluru'],
      ['mount_bromo','mount_vesuvius','mount_etna','namib_sand_sea','lencois_maranhenses']
    ];
    rows.forEach((row,j)=>row.forEach((key,i)=>put(i-2,j-1,{naturalWonder:key,terrain:NATURAL_WONDERS[key].terrains[0]})));
    for(let x=-5;x<=5;x++)put(x,2,{terrain:'coast',naturalWonder:x===0?'great_barrier_reef':null});
    for(let x=-6;x<=6;x++)put(x,3,{terrain:'coast'});
  }else{
    const rail=name==='railway';
    for(let x=-6;x<=6;x++){
      put(x,0,{road:true,railroad:rail});
      if(!rail)for(const y of [-1,1,2]){
        if(Math.abs(x)>4||x===-4&&y===-1||x===3&&y===2)continue;
        put(x,y,{improvement:'farm',hill:y===-1&&x<=-1});
      }
      if(rail&&x%3===0)put(x,1,{terrain:'plains',feature:'forest'});
    }
    if(rail){
      for(let x=-5;x<=5;x++)if(x!==0&&x!==1)put(x,-2,{terrain:'mountain',tunnel:x===-1,road:x===-1});
      put(2,-1,{improvement:'mine',hill:true});put(-4,1,{camp:true});
      const id=town(3,0,'松岚站',4);
      at(3,0).railroad=true;
      at(3,0).road=true;
      const west=town(-5,0,'云隘',4);
      at(-5,0).railroad=true;
      world.routes=[{id:761,owner:0,from:west,to:id,path:Array.from({length:9},(_,i)=>at(i-5,0).id),routing:1}];
      district(3,1,id,'industrial','factory');
      put(-1,-1,{road:true,railroad:true});
    }else{
      const id=town(1,0,'穗川',2,['watermill','granary']);
      put(-2,2,{improvement:'plantation',resource:'silk'});
      put(2,2,{improvement:'pasture',resource:'horses'});
      put(0,1,{improvement:null});
      put(0,-1,{improvement:'farm'});
      put(-1,0,{improvement:'farm',road:false});
      put(-2,1,{road:true,improvement:null});
      put(-1,1,{road:true,improvement:null});
      district(2,0,id,'commercial','market',{road:true});
      put(2,-1,{improvement:null,feature:'forest'});
      put(3,0,{road:true,feature:'forest'});
      put(-2,3,{terrain:'grass',feature:'jungle'});
      put(-3,-1,{improvement:'plantation',resource:'spices'});
      put(-3,2,{improvement:'pasture',resource:'cattle'});
      put(3,1,{improvement:'farm',hill:true});
      put(-3,0,{road:true,village:true});
      for(let x=-4;x<=4;x++)for(let y=-1;y<=2;y++){
        const t=at(x,y);
        if(t.improvement==='farm'&&x!==0)t.resource='wheat';
      }
    }
    river(0);
  }
  return at(0,0).id;
}

let valley,displayed='',showcaseCenter;
async function openMap(){
  const [{MapRenderer},world]=await Promise.all([import('/map3d.js'),fetch('/valley.json').then(r=>r.json())]);
  const renderer=new MapRenderer($('#map'),$('#mini'),()=>{},()=>{});
  const badges=renderer.drawUnitBadges.bind(renderer);
  renderer.drawUnitBadges=ctx=>{if(view!=='wayfarers'&&!skirmish(view)&&!harborTour(view))badges(ctx);};
  const banners=renderer.drawCityOverlay.bind(renderer);
  renderer.drawCityOverlay=(ctx,city)=>{
    if(!journeys[view])banners(ctx,city);
  };
  skylineCenter=stageSkyline(world);
  valley=world;
  renderer.menuOpen=true;
  renderer.setState(world);
  return renderer;
}
async function select(name){
  if(map&&walkingTour(view)&&name!==view)resetWalk();
  view=name;
  if(name!=='studio')pendingPainting?.abort();
  const phase=$('#phase');
  phase.setAttribute('aria-label',walkingTour(name)?'单位动作':stormPhases===phases[name]?'灾害状态':'建筑状态');
  phase.hidden=!phases[name];
  if(!phase.hidden&&name!==displayed){
    phase.replaceChildren(...phases[name].map(label=>new Option(label)));
    phase.selectedIndex=name==='citadel'?0:1;
  }
  $('#tour').value=journeys[name]?name:'';
  history.replaceState(null,'','#'+(name==='studio'?picker.value:name));
  document.body.classList.toggle('map',name!=='studio');
  $('#rehearsal').hidden=true;
  for(const button of document.querySelectorAll('[data-scene]'))button.setAttribute('aria-pressed',button.dataset.scene===name);
  const verb=name==='studio'?'旋转':'平移';
  $('#hint').textContent=matchMedia('(pointer:coarse)').matches?`单指${verb} · 双指缩放`:`拖动${verb} · 滚轮缩放`;
  message.hidden=true;
  if(name==='studio'){
    if(map)map.menuOpen=true;
    studioPose();
    if(active?.name===picker.value)title();
    else show();
    return;
  }
  const skyline=name==='skyline',special=['wonders','landscape','heritage','grove',...Object.keys(journeys)].includes(name)?name:'';
  $('h1').textContent=journeys[name]||({wonders:'万象港 · 二十奇观',skyline:'双城海湾',river:'河谷聚落',
    hill:'林间山坡',grove:'密林古道',landscape:'山海长卷',heritage:'万国街市'})[name];
  $('#folio').textContent='/ '+(special||skyline?name.toUpperCase():'GOLDEN REED');
  if(!map){
    message.textContent='正在展开地图…';message.hidden=false;
    try{map=await (pending??=openMap());}
    catch(error){pending=null;message.textContent=error.message;return;}
    if(view!==name)return;
    message.hidden=true;
  }
  if(special!==displayed){
    map.mapFx={...map.mapFx,daylight:name==='vesper'?2:name==='caldera'?1:0,
      weather:name==='spate'?2:name==='whiteout'?3:0};
    $('#sunlight').selectedIndex=map.mapFx.daylight;
    $('#weather').selectedIndex=map.mapFx.weather;
    const world=special?structuredClone(valley):valley;
    if(special)showcaseCenter=journeys[name]?itinerary(world,name,phase.selectedIndex):special==='grove'?woodland(world):
      special==='wonders'?exhibition(world):showcase(world,special==='heritage');
    map.setState(world);
    displayed=special;
  }
  const tile=special?map.game.map.tiles[showcaseCenter]:skyline?map.game.map.tiles[skylineCenter]:
    map.game.map.tiles.find(t=>t.village&&(name==='river'?t.terrain==='grass'&&t.river&&!t.hill:t.hill&&t.feature==='forest'));
  map.menuOpen=false;map.targetCam=null;
  // Inspection zoom is confined to these read-only exhibits.
  map.zoomLimit=walkingTour(name)||['portraits','citadel','raising','embers'].includes(name)?11:['railway','harvest'].includes(name)?5.2:2.8;
  map.showBorders=map.showResources=!journeys[name];
  map.zoom=journeys[name]?clamp(innerWidth/(name==='ice'?368:480),name==='harvest'||name==='railway'?1.98:1.78,2.8):name==='grove'?clamp(innerWidth/405,1.98,2.8):
    special?clamp(Math.min(innerWidth/(name==='wonders'?372:507),innerHeight/304),1.45,2.8):
    skyline?clamp(innerWidth/403,1.6,2.8):name==='river'?clamp(innerWidth/285,1.8,2.8):2.8;
  map.cam=map.position(tile);
  if(harborTour(name)){
    const narrow=innerWidth<650;
    // Frame both tank generations on a phone and all four vehicles on desktop.
    const span=name==='motorpool'?(narrow?110:233):narrow?102:218;
    map.zoomLimit=11;
    map.zoom=clamp(Math.min(innerWidth/span,innerHeight/118),2.2,5.2);
    if(name==='motorpool')map.cam.x+=(narrow?-1:1)*35*Math.sqrt(3)/2;
    map.cam.y-=name==='aerodrome'?8:2;
  }
  if(walkingTour(name)){
    resetWalk();
    map.zoom=clamp(Math.min(innerWidth/141,innerHeight/96),2.2,9);
    map.cam.x-=35*Math.sqrt(3)/2;
    map.cam.y-=6;
    if(name==='wayfarers'){
      map.zoom=clamp(Math.min(innerWidth/203,innerHeight/143),1.82,8);
      map.cam.x+=15;map.cam.y+=6;
    }
    if(name==='standards'){
      map.zoom=clamp(Math.min(innerWidth/118,innerHeight/88),1.87,11);
      map.cam.y+=28;
    }else if(name==='clash'){
      map.zoom=clamp(Math.min(innerWidth/169,innerHeight/105),1.89,10);
      map.cam.x+=15;map.cam.y+=27;
    }else if(name==='cavalcade'||name==='oars'){
      const a=map.position(map.game.map.tiles[cast[0].tile]),b=map.position(map.game.map.tiles[cast[1].tile]);
      map.zoom=clamp(Math.min(innerWidth/(name==='oars'?109:93),innerHeight/56),1.89,11);
      map.cam={x:(a.x+b.x)*.5,y:a.y-(name==='oars'?8:4)};
    }
  }
  if(name==='railway'||name==='harvest')map.cam.x+=29;
  if(name==='grove')map.cam.y+=47;
  if(skyline&&innerWidth<650)map.cam.x+=61;
  map.cam.y-=map.heightAt(tile)*.8/.6+(special==='wonders'?-16:skyline?-12:6);map.dirty=true;map.render();
}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const pointers=new Map();
function pointerPose(){
  const [a,b]=pointers.values();
  return a&&{x:a.clientX,y:a.clientY,distance:b?Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY):0};
}
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);drag=pointerPose();
};
canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId);drag=pointerPose();};
canvas.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  pointers.set(e.pointerId,e);
  const next=pointerPose();
  if(drag.distance)scale=clamp(scale*next.distance/drag.distance,.65,carvedPortrait()?5:2.5);
  else{
    yaw-=(next.x-drag.x)*.009;
    pitch=clamp(pitch+(next.y-drag.y)*.005,civilian()?.015:.15,1.48);
  }
  drag=next;dirty=true;
};
canvas.onwheel=e=>{e.preventDefault();scale=clamp(scale*Math.exp(-e.deltaY*.0012),.65,carvedPortrait()?5:2.5);dirty=true;};
canvas.onkeydown=e=>{
  if(!e.key.startsWith('Arrow'))return;
  e.preventDefault();
  yaw+=e.key==='ArrowLeft'?.2:e.key==='ArrowRight'?-.2:0;
  pitch=clamp(pitch+(e.key==='ArrowUp'?.12:e.key==='ArrowDown'?-.12:0),civilian()?.015:.15,1.48);dirty=true;
};
addEventListener('resize',resize);
addEventListener('visibilitychange',()=>{dirty=true;});
for(const button of document.querySelectorAll('[data-scene]'))button.onclick=()=>select(button.dataset.scene);
$('#reset').onclick=()=>select(view);
resize();
turntable();
const fire=studioLight();
function title(){
  const entry=entries.find(e=>e.key===picker.value);
  $('h1').textContent=entry.name;
  $('#folio').textContent=civilian()?'':`/ ${entry.id}`;
}
function discard(mesh){
  if(mesh.isSkinnedMesh||mesh.rigSource){releaseCivilian(mesh);return;}
  for(const child of mesh.children){child.geometry.dispose();child.material.dispose();}
  scene.remove(mesh);mesh.geometry.dispose();mesh.material.map.image.close();mesh.material.map.dispose();mesh.material.dispose();
}
async function show(){
  const key=picker.value,id=++revision,village=key==='village';
  studioLight.portrait(civilian());
  earth.visible=civilian()&&key!=='galley'&&companies[key]?.family!=='fleet';
  pedestal.visible=!earth.visible;
  title();
  message.textContent='正在展开沙盘…';message.hidden=false;
  if(active){discard(active);active=null;}
  fire.visible=scene.getObjectByName('hearth').visible=false;dirty=true;
  try{
    if(civilian()){
      if(hasCompany(key)){
        const source=await loadCompany(key);
        if(id!==revision||view!=='studio')return;
        active=castCompany(key,source);
      }else active=civilianFigure(key);
      const actor=actors[key];
      active.scale.setScalar(actor.size??3.61);active.position.y=key==='galley'?.05:-1.1;active.castShadow=true;
      if(!active.company&&companyView(key)?.[2]===-1)active.scale.x*=-1;
      elevation=actor.aim??17.6;scene.add(active);dirty=true;
      scene.getObjectByName('water').visible=key==='galley'||companies[key]?.family==='fleet';
      message.hidden=true;
      return;
    }
    const mesh=await (village?loadVillageMesh():loadRiverland(key,clock,true));
    if(id!==revision){discard(mesh);return;}
    const box=mesh.geometry.boundingBox,sz=box.getSize(new T.Vector3());
    const positions=mesh.geometry.getAttribute('position');
    let radialExtent=0;
    for(let i=0;i<positions.count;i++)radialExtent=Math.max(radialExtent,Math.hypot(positions.getX(i),positions.getZ(i)));
    const size=village?1:Math.min(45/sz.x,42/sz.z,31/box.max.y,22.8/radialExtent,2);
    mesh.scale.setScalar(size);
    elevation=Math.max(2,box.max.y*size*.21,(box.max.y*size-16)*.61);
    if(carvedPortrait())elevation=picker.value==='mount_rushmore'?10.2:14.2;
    mesh.material.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),1.1)];
    mesh.material.map.anisotropy=8;mesh.castShadow=mesh.receiveShadow=true;
    active=mesh;active.name=key;scene.add(mesh);
    scene.getObjectByName('water').visible=waterPlots.has(key);
    fire.visible=scene.getObjectByName('hearth').visible=village;
    gpu.shadowMap.needsUpdate=dirty=true;
    if(view==='studio'){
      message.hidden=true;
      canvas.classList.remove('changed');void canvas.offsetWidth;canvas.classList.add('changed');
    }
  }catch(error){
    if(id===revision&&view==='studio'){message.hidden=false;message.textContent=`模型未载入：${error.message}`;}
  }
}
for(const [key,label] of Object.entries(journeys))$('#tour').append(new Option(label,key));
$('#tour').onchange=e=>select(e.target.value);
$('#phase').onchange=e=>{
  if(!map||!phases[view])return;
  if(walkingTour(view)){resetWalk();return;}
  const world=structuredClone(valley);
  itinerary(world,view,e.target.selectedIndex);
  map.setState(world);
  map.dirty=true;
};
for(const [selector,key] of [['#sunlight','daylight'],['#weather','weather']]){
  $(selector).onchange=e=>{
    if(!map)return;
    map.setMapFx(key,e.target.selectedIndex,false);
  };
}
for(const group of new Set(entries.map(e=>e.group))){
  const options=document.createElement('optgroup');options.label=group;
  for(const e of entries.filter(e=>e.group===group))options.append(new Option(actors[e.key]?e.name:`${e.id}  ${e.name}`,e.key));
  picker.append(options);
}
const initial=location.hash.slice(1);
picker.value=entries.find(e=>e.key===initial)?.key||(initial==='skyline'?'broadcast':'mine');
picker.onchange=()=>{history.replaceState(null,'','#'+picker.value);studioPose();show();};
function step(delta){
  picker.selectedIndex=(picker.selectedIndex+delta+entries.length)%entries.length;
  picker.onchange();
}
$('#back').onclick=()=>step(-1);$('#next').onclick=()=>step(1);
function visit(key){
  if(['skyline','river','hill','grove','wonders','landscape','heritage',...Object.keys(journeys)].includes(key))return select(key);
  if(entries.some(e=>e.key===key))picker.value=key;
  select('studio');
}
addEventListener('hashchange',()=>visit(location.hash.slice(1)));
visit(initial);
gpu.setAnimationLoop(frame);
