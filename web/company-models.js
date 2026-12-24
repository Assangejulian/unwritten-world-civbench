import * as T from './vendor/three/three.module.js';
import {GLTFLoader} from './vendor/three/addons/loaders/GLTFLoader.js';
import {streetRank,useFieldDetail} from './map-effects.js';
import {formationDetail} from './patrol-detail.js';
import {deckAircraftSpan,deckSocket,runwayAircraftSpan} from './structure-layout.js';
import {hullWash,rowCrew} from './company-marine.js';
import {flightGlow,rotorWash} from './company-rotors.js';
import {crawler,workshop} from './company-workshop.js';
import {armRider,horseStride,rideCompany,rideThrough,ridingFront,riderContact,ridingWing,riderPass} from './company-riding.js';
import {loadGunners,castGunners,poseGunners} from './company-gunners.js';
import {animateGroup,soleContact,secondActor} from './company-groups.js';
import {companyView} from './company-views.js';
import {battlePose,greetClash} from './miniature-combat.js';
import {UNIT_MOTIONS} from './visuals.js';
import {strideMachine,titanStride} from './company-titan.js';
import {projectRadiance,reactor} from './company-radiance.js';
import {fieldFinish} from './company-finish.js';
import {gaitAt} from './field-stride.js';
import {unitModelKey} from './great-person-art.js';
import {companies,visitors,passages} from './company-catalog.js';
import {figures,shotPoints,strikes} from './figure-profiles.js';
import {figureClips,poseFigure,poseLocal} from './figure-clips.js';
import {pilotRoles,figureSchema,rigSource,castRig} from './figure-rig.js';
import {cameraSource,pairInterview,plantInterview} from './interview-crew.js';

const original={...companies,...visitors,...passages};
const wardrobe={...original,...figures};
const sources=new Map(),requests=new Map();
const preview=new URLSearchParams(globalThis.location?.search).get('figures')==='r5-pilot';
const legacyPath=(type,field)=>'/assets/companies/'+(field?'field/':'')+type+'.glb';
const pathFor=(type,field,pilot=preview)=>figures[type]||type==='journalist_operator'?
  (pilot&&type!=='herbalist'&&pilotRoles.has(type)?'/__figures-r5/':'/assets/figures/')+(field?'field/':'gallery/')+type+'.glb':legacyPath(type,field);
export function attackEvents(type){
  if(type==='maryannu_chariot')return {releasePhase:.45};
  if(!pilotRoles.has(type))return;
  return (sources.get(pathFor(type,false))||sources.get(pathFor(type,true)))?.events?.attack;
}
const step=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const pi=Math.PI,tau=pi*2;
export const hasCompany=type=>type==='journalist_operator'||(Object.hasOwn(wardrobe,type)&&!Object.hasOwn(passages,type));
export const proceduralBackup=type=>Object.hasOwn(figures,type)&&!Object.hasOwn(original,type);

async function readSource(key,baked,pilot=false){
  const data=await new GLTFLoader().loadAsync(key);
  if(pilot||(baked&&figureSchema(data)>=5))return rigSource(data);
  const {scene,animations}=data;
  const mesh=scene.children[0];
  if(!mesh?.isSkinnedMesh||!mesh.geometry.attributes._alloy||!mesh.geometry.attributes.color)
    throw Error('Incomplete company '+key);
  mesh.geometry.computeBoundingBox();
  if(baked)mesh.clips=figureClips(mesh,animations);
  return mesh;
}

async function readCompany(type,field,key){
  if(key.startsWith('/__figures-r5/'))return readSource(key,true,true);
  if(type==='journalist_operator')return readSource(key,true);
  if(!figures[type])return loadGunners(type,await readSource(key,false),field,loadCompany);
  try{
    const mesh=await readSource(key,true);
    if(type==='journalist'&&!mesh.schemaVersion){
      try{mesh.cameraSource=cameraSource(await readSource(legacyPath(type,field),false));}
      catch(error){console.warn('[press crew]',error);}
    }
    return mesh;
  }catch(error){
    if(!original[type])throw error;
    console.warn('[company fallback]',error);
    return readSource(legacyPath(type,field),false);
  }
}

export function loadCompany(type,field=false,{pilot=preview,solo=false,inspection=false}={}){
  if(!Object.hasOwn(wardrobe,type)&&type!=='journalist_operator')throw Error('Unknown company');
  // Only the inspection dialog requests the original finger and facial rig.
  // Never block a map frame on the high-resolution study.
  const closeup=inspection&&type==='herbalist'&&!field;
  const file=closeup?'/assets/figures/inspection/herbalist.glb':pathFor(type,field,pilot);
  const interview=type==='journalist'&&!solo;
  const key=type==='journalist'&&solo?file+'#solo':file;
  if(!requests.has(key)){
    // Decoding the two skins once serves standalone portraits and every
    // paired cast. A failed companion must not leave a half-pair cached.
    const decoded=closeup?readSource(file,true).catch(error=>{
      console.warn('[inspection fallback]',error);
      return loadCompany(type,false,{pilot});
    }):interview?loadCompany(type,field,{pilot,solo:true}).then(async reporter=>{
      if(!reporter.schemaVersion)return reporter;
      const operatorSource=await loadCompany('journalist_operator',field,{pilot});
      return {...reporter,operatorSource};
    }):readCompany(type,field,file);
    const request=decoded.then(mesh=>{
      sources.set(key,mesh);
      return mesh;
    }).catch(error=>{requests.delete(key);throw error;});
    requests.set(key,request);
  }
  return requests.get(key);
}

function companyMaterial(sky,painted=false){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,side:T.DoubleSide,forceSinglePass:true});
  // Inspection models already carry detailed vertex colour. The woven
  // field noise aliases on cheeks and fabric at portrait magnification.
  if(!painted)material.onBeforeCompile=sky?shader=>fieldFinish(shader,sky):shader=>fieldFinish(shader);
  return material;
}

// Only geometry and rest transforms are shared. Skeletons and playback belong to one actor.
export function castCompany(type,source,sky=null,initialPose=true){
  armRider(type,source);
  if(source.schemaVersion>=5){
    if(!pilotRoles.has(type))throw Error('Unknown figure role '+type);
    const profile=type==='journalist_operator'?{...figures.journalist,prop:'camera'}:figures[type];
    const actor=castRig(type,source,profile,sky);
    if(source.operatorSource)pairInterview(actor,castCompany('journalist_operator',source.operatorSource,sky,false));
    if(initialPose)poseCompany(actor,'idle',0);
    return actor;
  }
  const material=companyMaterial(sky,type==='herbalist'&&!!source.clips);
  const mesh=new T.SkinnedMesh(source.geometry,material);
  mesh.name=type;mesh.receiveShadow=true;
  mesh.cadence=Array.from(type).reduce((v,c)=>v*7%97+c.charCodeAt(0),0)%71/71*tau;
  const bones=source.skeleton.bones.map(b=>b.clone(false)),joints={};
  const parents=new Map(source.skeleton.bones.map((b,i)=>[b,bones[i]]));
  bones.forEach((b,i)=>{
    const parent=parents.get(source.skeleton.bones[i].parent);
    (parent??mesh).add(b);joints[b.name]=b;
    b.rest=b.position.clone();
  });
  mesh.bind(new T.Skeleton(bones,source.skeleton.boneInverses.map(m=>m.clone())),new T.Matrix4());
  mesh.joints=joints;
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,5,0),24);
  if(source.clips){
    mesh.clips=source.clips;
    mesh.swing=source.userData.swing;
    const count=source.geometry.index.count/3;
    mesh.company={...figures[type],bones:bones.length,triangles:count};
    joints.head=joints['DEF-spine006'];
    if(source.cameraSource)pairInterview(mesh,castCompany(type,source.cameraSource,sky,false));
    if(initialPose)poseCompany(mesh,'idle',0);
    return mesh;
  }
  mesh.movingParts=bones.filter(b=>/^(paddle|wheel|rotor|fan|prop|sweep|canvas|pod)/.test(b.name));
  if(type==='autonomousinfantry')material.defines.COMPANY_ANDROID=1;
  if(type==='specops')material.defines.COMPANY_SCOUT=1;
  if(joints.radiance){
    mesh.power={value:new T.Vector3(1,0,0)};
    material.defines.COMPANY_TITAN=1;
    material.onBeforeCompile=sky?shader=>fieldFinish(shader,sky,mesh.power):shader=>fieldFinish(shader,null,mesh.power);
  }
  if(wardrobe[type].family==='works'&&!joints.body){
    material.defines.COMPANY_GROUND=1;
    if(source.userData.tracks)mesh.tracks=crawler(joints,source.userData.tracks);
    if(joints.wheel0L)material.defines.COMPANY_MOTOR=1;
  }
  if(wardrobe[type].family==='air'){
    material.defines.COMPANY_FLIGHT=1;
    if(type.startsWith('stealth'))material.defines.COMPANY_MATTE=1;
    if(type==='helicopter')material.defines.COMPANY_CABIN=1;
    if(joints.rotor0||joints.prop0){
      mesh.shutter={value:1};
      material.defines.COMPANY_ROTOR=1;
      material.onBeforeCompile=shader=>fieldFinish(shader,sky,null,mesh.shutter);
      mesh.wash=rotorWash(mesh);
    }
    if(joints.trail)mesh.flightGlow=flightGlow(mesh,sky);
  }
  if(source.userData.water){
    mesh.bowWash=hullWash(mesh,source.userData.water,sky);
    if(source.userData.water.rowHandles)mesh.oars=rowCrew(joints,source.userData.water);
    material.defines.COMPANY_HULL=1;
    if(source.userData.water.steel)material.defines.COMPANY_STEEL=1;
    if(source.userData.water.submerged)material.defines.COMPANY_SUBMERGED=1;
  }
  if(joints.root_B)mesh.partner=secondActor(joints);
  mesh.company=original[type];
  castGunners(mesh,source,sky);
  if(type==='maryannu_chariot'&&joints.shaft_C)mesh.events={attack:{weaponTipBone:'shaft_C',releasePhase:.45}};
  if(initialPose)poseCompany(mesh,'idle',0);
  return mesh;
}

// Solve from the palm contact point, keeping both segment lengths and a
// consistent bend direction as a target passes across the torso.
function reach(j,side,target,rotation,amount,scale=1,room=0){
  if(amount<.001)return;
  const sign=side.startsWith('L')?-1:1;
  const upper=j['arm'+side],fore=j['elbow'+side],palm=j['hand'+side];
  const wrist=new T.Vector3(-.001*sign,-.143,.137).multiplyScalar(scale).applyQuaternion(rotation);
  const dir=target.clone().sub(wrist).sub(upper.position),a=fore.position.length(),b=palm.position.length();
  const d=T.MathUtils.clamp(dir.length(),Math.abs(a-b)+.014*scale,a+b-.018*scale);
  dir.normalize();
  const distance=(a*a+d*d-b*b)/(2*d);
  const pole=new T.Vector3((.69+room)*sign,-1+.42*room,-.34+.616*room);
  pole.addScaledVector(dir,-pole.dot(dir)).normalize();
  const elbow=dir.clone().multiplyScalar(distance).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-distance*distance)));
  const top=new T.Quaternion().setFromUnitVectors(fore.position.clone().normalize(),elbow.clone().normalize());
  const end=dir.multiplyScalar(d).sub(elbow).applyQuaternion(top.clone().invert());
  const bend=new T.Quaternion().setFromUnitVectors(palm.position.clone().normalize(),end.normalize());
  const grasp=top.clone().multiply(bend).invert().multiply(rotation);
  upper.quaternion.slerp(top,amount);
  fore.quaternion.slerp(bend,amount);
  palm.quaternion.slerp(grasp,amount);
}

// Rest angles, dominant palm position and elbow clearance in the chest frame.
const twoHanded={
  musket:[.237,-1.156,-1.476,1.065,.709,1.632,-.161,2.201,-.997,.125,.216,-.099],
  rifleman:[.699,-1.31,-1.185,.491,.778,1.43,.529,2.101,-1.641,1.318,.271,-.025],
  infantry:[.72,-1.213,-1.054,.731,1.151,1.965,.09,1.743,-1.811,1.41,.196,.015],
  specops:[.756,-1.21,-.723,.715,1.078,1.89,.616,2.595,-1.725,1.312,.213,.027],
  autonomousinfantry:[.713,-1.387,-1.389,.889,.837,1.438,.208,2.166,-1.468,.699,.332,-.003],
  crossbow:[.282,-1.075,-.839,.739,.984,1.771,.379,1.17,-1.308,.029,.149,.008],
  qin_crossbow:[.319,-1.259,-1.356,.903,.9,1.761,.379,2.59,-1.283,.027,.182,.004],
  ranger:[1.45,-1.074,-1.617,.011,1.241,1.744,1.296,1.731,-1.191,1.719,.139,.053],
};
function supportGrip(j,anchor,palm,room){
  const target=anchor.clone(),rotation=palm.clone();
  for(let bone=j.held;bone!==j.chest;bone=bone.parent){
    target.applyQuaternion(bone.quaternion).add(bone.position);
    rotation.premultiply(bone.quaternion);
  }
  reach(j,'L',target,rotation,1,1,room);
}

function look(j,key,v,guard,action,phase,work,swing,recoil,fall){
  const t=phase*tau,breath=Math.sin(t+v),focus=Math.sin(t-v);
  if(j.lidL){
    const gap=Math.abs(((phase+.36+.21*v)%1)-.5);
    const blink=step(.002,.027,gap);
    const opening=action==='idle'?blink:1;
    for(const side of ['L','R'])j['lid'+side].scale.y=Math.max(.058,opening*(1-.79*recoil-.41*swing-.93*fall));
  }
  if(j.pupilL){
    // Look first, then turn the head. A small pair of glances is anchored
    // to this actor's own cadence. Pupils inherit lid closure during a blink.
    const u=(phase+v/tau)%1;
    const glance=step(.079,.127,u)*(1-step(.321,.374,u))
      -.79*step(.612,.662,u)*(1-step(.748,.806,u));
    const reading=!!j.study||key==='naturalist'||key==='herbalist';
    const singer=key==='rockband';
    const watch=guard||key==='ranger'||key==='fieldmedic';
    const shift=((watch?.014:.012)*glance*(1-.7*work)+.003*swing)*(1-fall);
    const attention=(reading?1:0)*step(.036,.224,phase)*(1-step(.714,.931,phase))*(action==='work'?1:0);
    const down=(key==='visitor_scientist'?-.0045:.0051)*attention+.0018*breath-.002*glance;
    const raised=reading?.005*work:watch?-.005*swing:.002*focus;
    const accent=(singer?.007*Math.sin(t*4+v):reading?.004*focus:.002*breath)*(1-fall);
    for(const sign of [-1,1]){
      const side=sign<0?'L':'R',pupil=j['pupil'+side],brow=j['brow'+side];
      pupil.position.x+=shift;
      pupil.position.y-=down;
      pupil.position.z+=.0012-.36*sign*shift;
      brow.position.y+=raised+.004*sign*glance+.005*breath-.009*recoil+accent*(1+.36*sign);
      brow.position.z+=.001;
      brow.rotation.z=sign*(.042*swing+.075*recoil-.016*focus+.034*attention)+.017*glance;
    }
    const voice=singer?(.023+.106*work+.077*swing)*(.53+.47*Math.sin(t*4+v)):
      key==='reporter'?(.058+.116*work+.085*swing)*(.69+.31*Math.sin(5*t+v)):
      (key==='envoy'||key==='inquisitor'||key==='apostle')?.046*work*(.52+.48*Math.sin(t*3+v)):
      (guard?.07:.038)*swing;
    j.jaw.rotation.x=(.003+.002*breath+voice+.039*recoil)*(1-fall);
  }
}

function expression(mesh,action,phase,walk,work,swing,recoil,fall){
  const j=mesh.joints,a=mesh.company,key=mesh.name;
  const t=phase*tau,rest=action==='idle'?1:0;
  const v=mesh.cadence;
  const breath=Math.sin(t+v),focus=Math.sin(t-v);
  const upright=1-Math.max(walk,work,recoil,fall,swing);
  const guard=['scutum','blade','oval','pole'].includes(a.prop);
  const calm=rest*(.5-.5*Math.cos(t));
  look(j,key,v,guard,action,phase,work,swing,recoil,fall);
  for(const [side,sign] of [['L',-1],['R',1]]){
    const hand=j['hand'+side];
    const open=side==='R'?['camera','lens','basket'].includes(a.prop):
      !['scutum','oval','long','cross','tube','tripod','guitar'].includes(a.prop)&&
      (a.prop!=='blade'||['hatamoto_samurai','cavalry','cuirassier','cossack','camelrider','mamluk_knight'].includes(key));
    if(!open)continue;
    for(let n=0;n<4;n++){
      const finger=j['digit'+n+side];
      if(!finger)break;
      const gather=(key==='slinger'||key==='warakaq')?.281+.051*n:0;
      const curl=gather+.061+.043*n+.086*walk+.096*calm+.061*Math.sin(t+.45*n+v)+.304*recoil+.228*swing;
      const tip=j['digitTip'+n+side];
      if(tip)tip.rotation.z=-sign*(.138+.028*n+.44*curl+.057*work);
      finger.rotation.z=-sign*(curl+work*(key==='envoy'&&n===0?-.209:.162));
      finger.rotation.x=(n-1.5)*(.013+.017*calm);
    }
    hand.rotation.y+=sign*(.19+.094*focus+.164*walk);
    hand.rotation.z-=sign*.137*upright;
    hand.rotation.x+=.076*breath+.176*walk;
  }
  // Lead with the eyes and sternum. Let wrists and fabric trail the hips.
  j.chest.rotation.x-=.046*upright;
  j.chest.rotation.y+=.041*breath*rest+.069*focus*work;
  j.head.rotation.x-=.046*upright+.037*breath*rest;
  j.head.rotation.y+=.124*calm*focus+.132*work*Math.sin(t+.45);
  j.pelvis.position.x+=.067*rest*focus+.052*walk*Math.sin(t+.65);
  j.pelvis.rotation.z+=.026*breath*walk;
  j.chest.rotation.z-=.047*walk*Math.sin(t+.41);
  if(j.drape){
    j.drape.rotation.y+=.064*breath*walk+.136*swing;
    j.drape.rotation.z+=.055*focus;
  }
  if(guard){
    j.chest.rotation.y+=.102*work*Math.cos(t-.42);
    j.head.rotation.y+=.069*upright;
  }
  if(key==='crossbow'||key==='qin_crossbow'||key==='wuju_guard'){
    j.head.rotation.y+=(key==='wuju_guard'?.136:.093)*upright;
    j.head.rotation.x+=(key==='qin_crossbow'?-.093:.034)*upright;
  }
  if(key==='hatamoto_samurai'){
    j.armL.rotation.z-=.257*upright;j.elbowL.rotation.z+=.738*upright;
    j.elbowL.rotation.x-=.241*upright;
    j.head.rotation.y-=.216*calm;
  }else if(key==='roman_legion'||key==='praetorian_guard'){
    j.armL.rotation.x-=.169*upright;
    j.handL.rotation.y+=(key==='roman_legion'?.38:.173)*upright;
    j.head.rotation.y+=(key==='roman_legion'?.147:-.156)*calm;
  }else if(key==='zulu_impi'||key==='slinger'){
    j.armR.rotation.z+=.129*upright;
    j.chest.rotation.y-=.125*upright;
    j.armL.rotation.z-=.104*upright;
    j.head.rotation.x-=.048*upright;
  }else if(key==='archer'||key==='skirmisher'){
    j.armL.rotation.x-=.113*upright;
    j.elbowR.rotation.x-=(key==='archer'?.177:.35)*upright;
    j.head.rotation.y+=.297*focus*calm;
  }else if(key==='warriormonk'||key==='guru'){
    reach(j,'L',new T.Vector3(-.434,1.289+.119*breath,1.319),
      new T.Quaternion().setFromEuler(new T.Euler(.067,.49,2.991)),(.91-.37*work)*upright);
  }else if(key==='archaeologist'||key==='envoy'||key==='great_person'){
    j.head.rotation.x+=.18*calm;
    j.elbowR.rotation.x-=.217*calm;
    j.armL.rotation.z-=.239*upright;
    j.elbowL.rotation.z+=.561*upright;
  }else if(key==='herbalist'||key==='fieldmedic'||key==='surgeon'){
    reach(j,'L',new T.Vector3(-.81,1.483+.102*breath,1.054),
      new T.Quaternion().setFromEuler(new T.Euler(.298,-.345,2.786)),upright*.914);
  }else if(a.prop==='guitar'){
    j.chest.rotation.z+=.111*Math.cos(t*2);
    j.head.rotation.x+=.14*Math.sin(t*2-.46);
  }else if(a.prop==='lens'||a.prop==='camera'){
    for(const [side,sign] of [['R',1],['L',-1]])
      reach(j,side,new T.Vector3(.744*sign,1.001,1.159),
        new T.Quaternion().setFromEuler(new T.Euler(.088,sign*.24,-sign*1.857)),.95*(1-fall)*(1-.381*walk));
    j.head.rotation.x+=.151*work;
  }else if(a.prop==='bag')j.handR.rotation.x-=.212*walk*Math.sin(t);
}

function posture(mesh,walk,work,swing,recoil,fall,beat){
  const j=mesh.joints,a=mesh.company,prop=a.prop;
  const guard=prop==='scutum'||prop==='oval'||prop==='blade';
  const shield=guard&&!['hatamoto_samurai','cossack','cuirassier','cavalry','camelrider','mamluk_knight'].includes(mesh.name);
  const long=['long','cross','tube','tripod'].includes(prop);
  const ready=1-Math.max(work,swing,recoil,fall);
  const calm=Math.max(0,ready*(1-walk));
  const seated=a.family==='ride';
  if(a.family==='foot'){
    const step=guard?.132:long?.098:.077;
    j.pelvis.position.x-=(guard?.122:.087)*calm;
    j.pelvis.rotation.z+=.023*calm;
    j.chest.rotation.z-=(guard?.039:.036)*calm;
    j.chest.rotation.x+=(long?.044:guard?.023:.016)*calm;
    j.head.rotation.x+=.012*calm;
    j.head.rotation.y+=calm*(prop==='bow'?.187:guard?-.138:-.073);
    j.head.rotation.z+=calm*(.041+.027*beat);
    for(const [side,f] of [['L',-1],['R',1]]){
      const front=f>0,flex=(front?step:step*.36)*calm;
      j['thigh'+side].rotation.x-=flex;
      j['thigh'+side].rotation.z+=f*(guard?.04:.003)*calm;
      j['shin'+side].rotation.x+=2*flex;
      j['foot'+side].rotation.x-=flex;
      j['foot'+side].rotation.z-=f*(guard?.04:.003)*calm+.047*calm;
      j['foot'+side].rotation.y+=f*(front?.091:.173)*calm;
    }
  }
  if(seated){
    j.chest.rotation.x+=.058+.063*walk;
    j.head.rotation.x-=.072;
    j.armL.rotation.z+=.253*ready;
    j.elbowL.rotation.x+=.143*ready;
  }else if(!long&&prop!=='guitar'){
    j.armL.rotation.x+=(shield?.23:.452)*calm;
    j.elbowL.rotation.x+=(shield?.069:.208)*calm;
    j.armL.rotation.z+=.025*calm;
  }
  if(shield){
    j.handL.rotation.x+=.133*ready;
    j.handL.rotation.y-=.207*ready;
    j.handL.rotation.z+=.119*ready;
  }
  if(prop==='blade'||prop==='scutum'||prop==='oval'){
    j.armR.rotation.x+=.173*calm;
    j.elbowR.rotation.x-=.121*calm;
    j.armR.rotation.z+=.087*calm;
    if(j.held){
      j.held.rotation.x=(seated?.851:1.433)*(1-swing);
      j.held.rotation.z=-.15;
    }
  }else if(long&&j.held){
    // Pose both palms in the chest frame. The prop stays fixed to the
    // dominant palm, so the other wrist can solve to its actual contact point.
    const [pitch,yaw,tilt,x,y,z,right,left,roll=-.45,turn=0,padX=0,padY=0]=twoHanded[mesh.name]??[.024,-1.318,-.063,.849,1.087,1.291,0,0];
    const direction=new T.Quaternion().setFromEuler(new T.Euler(
      pitch+.039*beat-.167*swing-.091*work,yaw+.158*swing+.038*walk,tilt,'YXZ'));
    const pad=new T.Vector3(padX,padY,0);
    const quarter=new T.Quaternion().setFromEuler(new T.Euler(-pi/2,0,turn,'ZXY'));
    const frame=direction.clone().multiply(quarter);
    const anchor=j.support?.rest??new T.Vector3(0,prop==='cross'?.167:.114,prop==='cross'?1.156:1.895);
    const palm=j.support?new T.Quaternion().setFromEuler(new T.Euler(-pi/2,0,roll,'ZXY')):quarter;
    const lifted=direction.clone().multiply(palm);
    const brace=mesh.name==='specops'||mesh.name==='ranger';
    const center=new T.Vector3(x+(brace?-.048:.128)*recoil,
      y+.042*beat+.219*swing+.136*work+.037*walk-.19*recoil-.36*fall,
      z+.136*swing+.091*work+(mesh.name==='specops'?.197:mesh.name==='ranger'?.127:0)*recoil);
    // Project the carry onto both arm spans before posing either wrist.
    // Prefer raising the hands to sliding the supporting palm along a prop.
    for(const side of ['L','R']){
      const reachLimit=j['elbow'+side].position.length()+j['hand'+side].position.length()-.048;
      const reference=new T.Vector3(side==='L'?.001:-.001,-.143,.137)
        .applyQuaternion(side==='L'?lifted:frame).add(j['arm'+side].position);
      if(side==='L')reference.sub(anchor.clone().sub(pad).applyQuaternion(direction));
      const span=reachLimit*reachLimit-(center.x-reference.x)**2;
      const dy=Math.sqrt(Math.max(.001,span-(center.z-reference.z)**2));
      center.y=Math.max(center.y,reference.y-dy);
    }
    reach(j,'R',center,frame,1,1,right);
    j.held.quaternion.copy(quarter).invert();
    j.held.position.sub(pad.applyQuaternion(j.held.quaternion));
    supportGrip(j,anchor,palm,left);
  }else if(['staff','pole'].includes(prop)){
    j.armR.rotation.x+=.019*calm;
    j.elbowR.rotation.x-=.312*calm;
    if(j.held){
      const staff=prop==='staff';
      j.held.rotation.x=.372*calm+work*(staff?1.107:.298);
      j.held.rotation.z=-.087*calm-(staff?.184:0)*work;
    }
  }else if(prop==='bow'){
    j.armR.rotation.x+=.129*calm;
    if(j.held){j.held.rotation.x=.567*calm;j.held.rotation.z=-.299*calm;}
  }else if(!['book','guitar','camera','lens','beads'].includes(prop)){
    j.armR.rotation.x+=.413*calm;
    j.elbowR.rotation.x+=.099*calm;
    if(prop==='bag')j.handR.rotation.x-=.34*calm;
  }
}

// Work in the elbow frame so the wrist can bend without the trailing
// silhouette cutting through the cuff. The corrective arc is independent
// of the mirror flag, mount scale and the rotation of the upper arm.
// Distribute axial rotation up the forearm without moving the wrist or its
// grip. Fade near the branch cut to keep full-turn gestures continuous.
function pronate(j,side){
  const hand=j['hand'+side],axis=hand.position.clone().normalize();
  const q=hand.quaternion;
  const v=axis.x*q.x+axis.y*q.y+axis.z*q.z;
  const angle=2*Math.atan2(q.w<0?-v:v,Math.abs(q.w));
  if(Math.abs(angle)<.001)return;
  const roll=.644*angle*(1-step(2.71,pi,Math.abs(angle)));
  const twist=new T.Quaternion().setFromAxisAngle(axis,roll);
  j['elbow'+side].quaternion.multiply(twist);
  q.premultiply(twist.invert());
}

function turnWrist(j,rider=false){
  const hand=j.handR,prop=j.held;
  const rotation=hand.quaternion.clone().multiply(prop.quaternion);
  const axis=new T.Vector3(0,.876,.482).normalize().applyQuaternion(rotation);
  const arm=hand.position.clone().normalize();
  const cosine=axis.dot(arm);
  const right=axis.clone().addScaledVector(arm,-cosine);
  const swing=right.length();
  if(swing<.0001)return;
  right.divideScalar(swing);
  const limit=rider?.608:.661;
  const amount=T.MathUtils.clamp(cosine,-limit,limit);
  const corrected=arm.clone().multiplyScalar(amount).addScaledVector(right,Math.sqrt(1-amount*amount));
  rotation.premultiply(new T.Quaternion().setFromUnitVectors(axis,corrected));
  const wrist=prop.position.clone().normalize().applyQuaternion(hand.quaternion);
  const target=arm.addScaledVector(corrected,(rider?-.89:-.83)*amount).normalize();
  hand.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(wrist,target));
  prop.quaternion.copy(hand.quaternion).invert().multiply(rotation);
}

// Angles in radians, measured from the first painted pose. The first two
// set leg spread and stride, followed by hip, torso and gaze yaw, chest
// and head inclination, then front and rear knee flexion.
const ordinary=[.079,.117,.068,.197,.109,-.005,-.041,.061,.053];
const footStance={
  journalist:[.073,.183,.068,.197,.109,.026,-.041,.116,.124],
  herbalist:[.114,.138,.17,.091,.228,.028,.035,.077,.031],
  surgeon:[.09,.102,.012,.225,.329,.033,.051,.155,.06],
  fieldmedic:[.04,.118,.112,.152,.121,.031,.026,.051,.038],
  envoy:[.034,.154,.131,.316,.435,.031,-.011,.15,.047],
  archer:[.168,.114,-.075,-.027,.438,.013,.052,.214,.031],
  crossbow:[.151,.137,-.193,-.033,.594,.04,-.013,.155,.054],
  musket:[.22,.21,-.054,-.024,.464,.04,.042,.225,.053],
  rifleman:[.086,.175,-.082,-.063,.578,.04,.007,.214,.122],
  slinger:[.14,.129,-.012,-.086,.617,.04,.021,.129,.129],
  pikeman:[.057,.087,-.139,.072,.2,.001,.012,.111,.018],
  manatarms:[.218,.182,.034,.049,.467,.04,.026,.251,.123],
  infantry:[.074,.117,-.051,.05,.398,.04,.05,.211,.049],
  apostle:[.092,.102,.091,.102,.238,-.042,-.147,.066,.027],
  inquisitor:[.111,.217,.068,.09,.328,.033,.063,.147,.047],
  skirmisher:[.119,.326,-.193,-.176,.392,.04,.152,.232,.023],
  ranger:[.137,.155,-.113,-.027,.176,.04,.086,.265,.031],
  specops:[.094,.307,-.022,.176,.183,.04,.136,.284,.129],
  pikeandshot:[.131,.139,.209,.078,.445,.034,.176,.132,.152],
  militaryengineer:[.093,.156,-.001,.231,.04,.034,.015,.052,.029],
  archaeologist:[.123,.224,.061,.077,.137,.043,.016,.063,.025],
  naturalist:[.119,.189,-.016,.156,.171,.022,.028,.049,.028],
  rockband:[.083,.185,-.015,.132,.339,.032,-.031,.083,.093],
  guru:[.071,.126,.017,.096,.138,.02,.072,.091,.074],
  warriormonk:[.187,.129,.156,.154,.593,.037,.032,.07,.075],
  autonomousinfantry:[.162,.258,-.087,-.023,.263,.033,.151,.28,.154],
  qin_crossbow:[.22,.171,-.099,-.126,.54,.034,.087,.318,.048],
  wuju_guard:[.192,.079,-.013,.162,.413,.009,-.026,.093,.153],
  hatamoto_samurai:[.113,.156,-.164,.112,.391,.038,.037,.14,.018],
  roman_legion:[.166,.334,-.062,-.061,.369,.04,.043,.246,.115],
  praetorian_guard:[.195,.214,-.046,.01,.623,.025,-.015,.113,.042],
  persian_immortal:[.082,.079,.205,-.112,.686,.04,.018,.091,.169],
  janissary:[.117,.113,.097,.372,.313,-.014,.087,.023,.136],
  zulu_impi:[.077,.225,.04,.378,.401,.024,-.074,.253,.018],
  warakaq:[.14,.189,-.113,-.034,.464,.04,.115,.093,.018],
  great_person:[.124,.13,.082,.12,.206,.008,-.062,.058,.031],
  visitor_general:[.106,.142,.167,.232,.432,.004,-.056,.065,.027],
  visitor_engineer:[.121,.18,.016,.066,.384,.025,-.012,.047,.071],
  visitor_merchant:[.107,.089,.093,.109,.377,.021,-.039,.049,.037],
  visitor_writer:[.111,.167,.111,.114,.531,.022,-.009,.052,.034],
  visitor_artist:[.136,.179,.094,.234,.295,.036,-.046,.047,.038],
  visitor_musician:[.138,.132,.039,.054,.631,.023,-.081,.046,.034],
  visitor_scientist:[.113,.135,.071,.197,.443,.013,-.137,.055,.041],
  visitor_scientist_renaissance:[.037,.117,.069,-.127,.239,.021,-.057,.059,.044],
  visitor_scientist_modern:[.046,.127,.059,-.101,.12,.041,-.007,.051,.04],
};

// Resolve the height of both ankles in the hip frame. The pelvis takes the
// slope between them and the spine counters it to preserve the line of sight.
// Cancelling the leg chain at each ankle levels the whole sole, heel to toe.
const hipAxis=new T.Vector3(0,0,1),up=new T.Vector3(0,1,0);
const legTurn=new T.Quaternion(),soleTurn=new T.Quaternion();
const leftAnkle=new T.Vector3(),rightAnkle=new T.Vector3();
function plantFeet(j,amount,mirror,toe=.059){
  if(amount<=0)return;
  for(const side of ['L','R']){
    const thigh=j['thigh'+side],shin=j['shin'+side];
    const point=side==='L'?leftAnkle:rightAnkle;
    point.copy(j['foot'+side].position).applyQuaternion(shin.quaternion)
      .add(shin.position).applyQuaternion(thigh.quaternion).add(thigh.position);
  }
  const span=rightAnkle.sub(leftAnkle);
  const slope=T.MathUtils.clamp(-Math.atan2(span.y,span.x),-.094,.094);
  const hip=j.pelvis;
  legTurn.setFromAxisAngle(up,hip.rotation.y)
    .multiply(soleTurn.setFromAxisAngle(hipAxis,slope));
  legTurn.premultiply(soleTurn.copy(hip.quaternion).invert());
  soleTurn.identity().slerp(legTurn,amount);
  hip.quaternion.multiply(soleTurn);
  j.chest.quaternion.premultiply(soleTurn.invert());
  for(const sign of [-1,1]){
    const side=sign<0?'L':'R',foot=j['foot'+side];
    const yaw=hip.rotation.y+sign*(sign*mirror<0?.241:toe);
    legTurn.copy(hip.quaternion).multiply(j['thigh'+side].quaternion)
      .multiply(j['shin'+side].quaternion).invert()
      .multiply(soleTurn.setFromAxisAngle(up,yaw));
    foot.quaternion.slerp(legTurn,amount);
  }
}

// Ease the painted pose into the foot contacts of the walk cycle.
function stance(mesh,action,t,walk,work,swing,fall,recoil){
  const j=mesh.joints,id=mesh.name;
  const mirror=companyView(id)?.[2]??1;
  const pose=1-Math.max(walk,fall,recoil);
  const rest=pose*(1-.29*work-.47*swing),breath=Math.sin(t+mesh.cadence);
  const [width,stride,torque,frame,focus,lean,nod,lead,trail]=footStance[id]??ordinary;
  const adjust=(bone,axis,r,amount=rest)=>{bone.rotation[axis]+=amount*(r-bone.rotation[axis]);};
  adjust(j.pelvis,'y',mirror*torque);
  adjust(j.chest,'y',mirror*(frame-torque+.036*breath));
  adjust(j.chest,'x',lean+.015*breath,rest*(1-work));
  adjust(j.head,'y',mirror*(focus+.048*Math.sin(t-.64)),rest*(1-work));
  adjust(j.head,'x',nod,rest*(1-work));
  if(walk&&(j.study||j.pouch||id==='surgeon'||id==='great_person')){
    // Absorb the paired footfalls above the waist, keeping the gaze level
    // and the leg pose intact. Both grips are solved in this frame below.
    const pitch=walk*(.013*Math.cos(2*t-.42)-(j.study||id==='great_person'?.021:.007));
    j.chest.rotation.x+=pitch;
    j.head.rotation.x-=pitch*.78;
  }
  for(const [side,f] of [['L',-1],['R',1]]){
    const ahead=f*mirror;
    const knee=ahead>0?lead:trail;
    const thigh=j['thigh'+side],lower=j['shin'+side],foot=j['foot'+side];
    const step=stride*ahead;
    const clearance=((id==='roman_legion'||id==='janissary')?.063:id==='warriormonk'?.038:id==='musket'?.047:id==='zulu_impi'?.061:.027)*walk;
    thigh.rotation.z+=f*clearance;
    foot.rotation.z-=f*clearance;
    adjust(thigh,'x',-knee-step,pose);
    adjust(thigh,'z',f*width,pose);
    adjust(lower,'x',2*knee,pose);
    adjust(foot,'x',step-knee,pose);
    adjust(foot,'y',(ahead<0?.241:.059)*f,pose);
    adjust(foot,'z',-f*width-j.pelvis.rotation.z,pose);
    if(id==='visitor_scientist_modern'||id==='visitor_scientist_renaissance'){
      const modern=id==='visitor_scientist_modern';
      const rate=pose*(1-.44*work-.854*swing);
      if(f===1){
        adjust(thigh,'x',modern?-.451:-.46,rate);
        adjust(lower,'x',modern?1.293:1.251,rate);
        adjust(foot,'x',modern?-.24:-.237,rate);
      }else{
        adjust(thigh,'x',modern?-.055:-.061,rate);
        adjust(lower,'x',.069,rate);
        adjust(foot,'x',modern?-.014:-.008,rate);
        adjust(foot,'y',-.113,rate);
      }
    }
  }
  if(!j.press&&id!=='visitor_scientist_modern'&&id!=='visitor_scientist_renaissance'){
    const turnOut=['slinger','warakaq','musket','pikeman','manatarms','roman_legion','hatamoto_samurai','rifleman'].includes(id);
    plantFeet(j,pose,mirror,turnOut?.317:.059);
  }
}

const carryAngles={
  zulu_impi:[-.587,-.426],
  roman_legion:[-.403,-.266],
  praetorian_guard:[-.115,-1.258],
  wuju_guard:[-.464,-.623],
  manatarms:[-.836,-.675],
};

// Authored contact points in the chest frame. Each grip is solved on the
// animated chest, leaving the shoulder, elbow and wrist free to follow it.
function gestures(mesh,action,t,walk,work,swing,fall,recoil,phase){
  const key=mesh.name,a=mesh.company,j=mesh.joints;
  const free=1-Math.max(fall,recoil);
  const rest=free*(1-Math.max(.82*walk,.91*work,.957*swing));
  const carry=free*(1-Math.max(.29*walk,.93*work,.891*swing));
  const breath=Math.sin(t+mesh.cadence),b=.044*breath;
  let grasp;
  const hand=(side,x,y,z,rx=0,ry=0,rz=0,amount=rest,room=0)=>{
    const rot=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
    if(side==='R')grasp=rot;
    reach(j,side,new T.Vector3(x,y,z),rot,amount,1,room);
  };
  const prop=(rotation,blend=carry)=>{
    if(!j.held||blend===0)return;
    const frame=grasp?.clone()??new T.Quaternion();
    j.held.quaternion.slerp(frame.invert().multiply(rotation),blend);
  };
  const orient=(x,y,z,amount=carry)=>prop(new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ')),amount);
  if(j.study){
    // Desks, books, instruments and the parchment share the animated chest
    // frame. Move both palms with the object even while the torso is turning.
    const job=key.slice(8),u=j.study,read=work*free;
    u.position.y+=.073*breath+read*(job==='musician'?.068:.221);
    u.position.z+=.103*read;
    u.rotation.x=-.122*read+.012*breath;
    u.rotation.z=(job==='musician'?.09*Math.sin(t*3):-.037)*read;
    const touch=(side,x,y,z,ax,ay,az,room=0)=>{
      const p=new T.Vector3(x,y-6.187,z-1.423).applyQuaternion(u.quaternion).add(u.position);
      const rot=new T.Quaternion().setFromEuler(new T.Euler(ax,ay,az,'YXZ')).premultiply(u.quaternion);
      reach(j,side,p,rot,1,1,room);
    };
    const step=walk*.523*Math.sin(t);
    if(j.coatTail){
      j.coatTail.rotation.x=.019+.031*Math.sin(t-.934)+.038*walk+.039*work;
      j.coatTail.rotation.z=.023*breath+.049*walk*Math.sin(t*2);
    }
    if(job==='writer')u.position.z+=.188;
    // Keep the book bottom on the supporting fingers. Each binding has a
    // different spine, tilt and sleeve clearance in the original portrait.
    if(job==='merchant'){
      u.position.x-=.087;
      u.position.y+=.154;
      u.position.z+=.952;
      u.rotation.x+=.14;
      u.rotation.y-=.474;
      u.rotation.z-=.016;
      touch('L',-1.758,5.168,1.065,.273,.267,1.736,.617);
    }else if(job==='scientist'){
      u.position.x-=.59;
      u.position.y+=.333;
      u.position.z+=1.091;
      u.rotation.x+=.258;
      u.rotation.y-=.294;
      u.rotation.z+=.278;
      touch('L',-1.567,5.067,.908,.163,.17,1.576,.488);
    }else if(job==='scientist_modern'){
      u.position.x-=.921;
      u.position.y-=.126;
      u.position.z+=1.019;
      u.rotation.x+=.233;
      u.rotation.y-=.467;
      u.rotation.z-=.033;
      touch('L',-1.789,5.342,1.146,-.743,.423,.376,-.011);
    }
    if(job==='engineer'){
      u.position.x+=.574;
      u.position.y-=.143;
      u.position.z+=.544;
      u.rotation.x-=.072;
      u.rotation.y+=.063;
      u.rotation.z-=.176;
      touch('L',-1.136,6.134,1.33,-.101,.651,.243,.714);
      hand('R',2.154,.851+.183*work,1.973,.054,-.493,.006,1-fall,.514);
    }else if(job==='artist'){
      u.position.x-=.069;
      u.position.y+=.099;
      u.position.z+=.113;
      u.rotation.x+=.086;
      u.rotation.y-=.181;
      u.rotation.z+=.133;
      touch('R',1.385,6.111,1.782,-1.131,.009,-1.565,-.175);
      hand('L',-1.106+.266*read,.963+b+.263*read,1.924+.276*read,.153,.269,.346+.642*read,1-fall,.351);
    }else if(job==='merchant'||job.startsWith('scientist')&&job!=='scientist_renaissance'){
      if(job==='merchant')hand('R',1.991,1.153+b+.187*work,1.828,-.052,-.214,-.045,1-fall,.529);
      else if(job==='scientist'){
        hand('R',1.845,2.688+b+.184*read,1.419,-.009,-.434,-.118,1-fall,.328);
        if(j.dial)j.dial.rotation.y=-.139-.473*read+.081*breath;
      }
      else hand('R',1.83,-.297,.514-step,.296,-.079,.127,free);
    }else if(job==='writer'){
      u.position.x-=.007;
      u.position.y+=.017;
      u.position.z+=.03;
      u.rotation.x+=.037;
      u.rotation.y-=.036;
      u.rotation.z+=.052;
      touch('R',1.135,5.847,1.58,-.094,-.068,-1.109,-.331);
      hand('L',-1.242+.548*read,1.079+b+.05*Math.sin(t*8),1.893+.221*read,.064,.028,.654-1.361*read,1-fall,.392);
    }else if(job==='musician'){
      u.position.x+=.496;
      u.position.y+=.182;
      u.position.z+=.413;
      u.rotation.x-=.467;
      u.rotation.y-=.548;
      u.rotation.z+=.083;
      const playing=Math.max(.044*(1-walk),read);
      const note=Math.sin(t*6)*playing;
      touch('R',1.342-.156*read,6.969-.087*read,1.485,-.673,-.16,-.667,-.358);
      touch('L',-1.113-.084*note,5.911+.011*breath+.069*note,1.952,-.526,1.421,.071,4.75);
      for(let n=0;n<4;n++){
        const digit=j['digit'+n+'L'];
        if(!digit)break;
        const pick=playing*Math.sin(6*t-n*.98);
        digit.rotation.z=-.021+.016*n-.035*pick;
        digit.rotation.x=-.097-.012*n+.031*pick;
        j['digitTip'+n+'L'].rotation.z=.03+.011*n+.077*pick;
      }
    }else if(job==='general'){
      hand('R',1.662,.096+b+.727*read,1.605,.435-.196*read,.324,-.313-.176*read,1-fall,.697);
      hand('L',-2.002,-.371+.143*b,.572+.37*step,.182,.141,.239,free,.199);
    }else{
      hand('L',-1.084,1.226+b+.389*read,1.751,.416-.211*read,.314,-.428-.154*read,1-fall,.118);
      hand('R',1.561,-.468,.719-step+.311*read,.088,.134,.173,carry);
    }
    for(const [side,sign] of [['L',-1],['R',1]]){
      const cuff=j['sleeve'+side];
      if(!cuff)continue;
      const frame=j['arm'+side].quaternion.clone().multiply(j['elbow'+side].quaternion);
      const swing=.062*Math.sin(2*t+.43*sign)*walk+.033*breath+.097*read;
      const weight=new T.Quaternion().setFromEuler(new T.Euler(swing,-.18*sign,sign*(.13+.051*read)));
      cuff.quaternion.slerp(frame.invert().multiply(weight),1-.49*fall);
    }
    // Idle gaze is authored in footStance. Only tilt the head again as
    // the object is raised, without adding a second resting tilt.
    j.head.rotation.x+=read*(job==='scientist'?-.206:job==='general'?-.104:.226);
    return;
  }
  if(a.prop==='long'||a.prop==='cross')return;
  if(j.pouch){
    j.pouch.rotation.x=-.062+.067*Math.sin(t*2)*walk+.079*work;
    j.pouch.rotation.z=(key==='herbalist'?.038:.025)+.105*walk+.037*Math.sin(t*4+.21)*walk;
  }
  if(key==='herbalist'){
    hand('R',.439,1.204+.109*b,1.148,-.156,-.823,.781,1-fall,.563);
    hand('L',-1.764,-.421+b,.459,.477,.194,.076,free,.245);
  }else if(key==='surgeon'||key==='fieldmedic'){
    if(key==='fieldmedic'){
      hand('R',1.993,-.366+b+.241*work,.934+.086*breath+.451*work+.139*walk,.194,.266,.073,1-fall,.258);
    }else{
      const frame=new T.Quaternion().setFromEuler(new T.Euler(.062*breath+.162*work,1.416+.118*walk,.021,'YXZ'));
      const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-pi/2);
      reach(j,'R',new T.Vector3(2.061+.058*work,-.278+b+.213*work,.667+.381*work+.191*walk),frame.multiply(turn),1-fall,1,.358);
      j.held.quaternion.copy(turn).invert();
      j.held.position.z+=.106;
    }
    hand('L',-1.642,-.398+b,.496,.483,.042,-.062,free,.242);
  }else if(key==='envoy'||key==='archaeologist'){
    const dig=key==='archaeologist';
    const pitch=(dig?2.078:1.817)-.294*work-.218*swing;
    const yaw=dig?.741:-.491;
    const arm=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,.098,'YXZ'));
    const turn=new T.Quaternion().setFromEuler(new T.Euler(0,dig?-.773:.664,pi,'YXZ'));
    const palm=new T.Vector3(dig?1.974:1.917,-.346+b+.561*work+.42*swing,
      (dig?1.173:1.246)+.511*work+.319*walk+.245*swing);
    reach(j,'R',palm,arm.multiply(turn),free,1,dig?.691:.22);
    j.held.quaternion.copy(turn).invert();
    if(dig){
      hand('L',-1.877,-.428+b+.762*work,.824+.475*work,-.811-.397*work,.013,.299,1-fall,.381);
    }else hand('L',-1.816,-.504,.461,.452,-.33,-.117,rest);
    j.held.position.z+=.138;
  }else if(key==='archer'){
    const shot=action==='attack';
    const lift=shot?step(.011,.303,phase)*(1-step(.508,.924,phase)):.737*work,fixed=1-fall;
    const stretch=shot?step(.052,.298,phase)*(1-step(.346,.525,phase)):0;
    hand('R',1.914-.556*lift+.239*walk,-.216+b+2.105*lift+.379*walk+.24*recoil,1.428+.937*lift+.27*walk,
      -.292+.217*lift,.31-.236*lift,.185-.171*lift,fixed,-.33);
    orient(.418+.037*breath-.406*lift,.982+.375*lift,-.551+.48*lift,fixed);
    if(j.tension){
      // Blend through an intermediate elbow pose before the hand reaches
      // the moving string. Keep both transitions independent of stride time.
      j.tension.position.z-=1.681*stretch;
      const target=new T.Vector3();
      for(let node=j.tension;node!==j.chest;node=node.parent)
        target.applyQuaternion(node.quaternion).add(node.position);
      const palm=shot?step(0,.293,phase)*(1-step(.43,.81,phase)):0;
      const touch=shot?step(.213,.301,phase)*(1-step(.346,.434,phase)):0;
      const point=new T.Vector3(-1.803+1.373*palm,-.434+2.37*palm,.886+1.311*palm+.431*Math.sin(pi*palm));
      point.lerp(target,touch);
      hand('L',point.x,point.y,point.z,.386-.822*palm,.258+.154*palm,-.055+.773*palm,Math.max(rest,palm));
    }else hand('L',-1.803,-.434,.886,.386,.258,-.055);
    j.head.rotation.y+=.143*rest+.309*lift;
  }else if(key==='skirmisher'){
    const lift=Math.max(swing,.447*work),fixed=1-fall;
    hand('R',1.499+.292*walk+.573*lift,.731+b+.233*walk+.574*lift,1.483+.497*lift,
      -.11,-.102,.016,fixed);
    hand('L',-1.823-.208*lift,.028+.562*lift,1.383+.343*lift,.042,-.896+.082*lift,.051,fixed,.557);
    orient(.063+.871*lift+.086*walk,-.096-.302*lift,.011+.237*lift,fixed);
  }else if(key==='slinger'||key==='warakaq'){
    const sun=key==='warakaq';
    j.head.rotation.x-=(sun?.131:.117)*rest;
    j.head.rotation.y+=(sun?.19:.022)*rest;
    // One man carries the loop close to his knee. The longer tunic leaves
    // the other wrist outside the woven panels.
    if(sun){
      hand('R',1.8,-.503,1.017,.108,-.061,-.023,carry,-.28);
      hand('L',-1.943,-.531+b,.837,.133,.298,-.171,rest,-.149);
    }else{
      hand('R',1.698,-.609,.759,.108,-.061,-.023,carry,-.28);
      hand('L',-1.73,-.561+b,.906,.133,.298,-.171,rest,.127);
    }
    orient(.073+.045*breath,-.39,sun?.176:.035);
    j.held.position.z+=.134;
  }else if(key==='pikeman'||key==='pikeandshot'){
    if(key==='pikeman'){
      hand('R',1.513+.073*walk,-.464+b+.147*walk+.127*swing+.194*recoil,1.205+.205*swing,.227,-.469,.65,1,.199);
      orient(.349-.191*swing+.057*recoil,-.249,.967+.049*walk+.186*swing+.078*work+.049*recoil,1);
      const target=j.support?.rest.clone()??new T.Vector3(0,3.612,0);
      for(let bone=j.held;bone!==j.chest;bone=bone.parent)target.applyQuaternion(bone.quaternion).add(bone.position);
      const rotation=new T.Quaternion().setFromEuler(new T.Euler(-.129,.157,1.258));
      reach(j,'L',target,rotation,1,1,-.136);
    }else{
      hand('R',1.806,.885+b+.264*walk,1.594,-.161,.063,.029,free);
      hand('L',-1.782,-.348+b+.16*walk,.598+.35*walk,.194,-.417,.133,free,.338);
      orient(.013-.16*swing,.112,-.017-.179*work,free);
    }
  }else if(key==='militaryengineer'){
    hand('R',1.889,.044+b+.458*walk+.42*swing+.355*work+.197*recoil,1.589+.437*swing+.36*work,
      -.061-.23*swing-.33*work,-.311,.119+.113*walk,free);
    hand('L',-1.951,-.393+b,1.126,.282,.039,-.037,free);
    j.held.position.z+=.167;
  }else if(key==='naturalist'){
    const book=j.pages,read=work*(1-fall),write=Math.sin(t*5)*read;
    book.position.y+=b+.284*read-.107-.165*fall;
    book.position.z+=.489+.119*walk-.226*fall;
    book.rotation.set(-.598-.148*read-.032*breath,.127-.103*read,.023+.082*walk*Math.sin(t),'YXZ');
    const at=(x,y,z)=>new T.Vector3(x,y,z).applyQuaternion(book.quaternion).add(book.position);
    const support=book.quaternion.clone().multiply(new T.Quaternion().setFromEuler(
      new T.Euler(.037,.477,1.66,'YXZ')));
    reach(j,'L',at(-1.04,-.07,-.382),support,1,1,.981);
    // The pencil is parented to the knuckles. Solve the wrist from the
    // graphite point, so tiny writing movements stay on the sloped page.
    const x=.39+.138*write+.063*read;
    const nib=at(x,.255*x+.184,.062+.246*read+.054*Math.sin(3*t)*read);
    const axis=new T.Vector3(.178,1.01,.196).normalize();
    const frame=book.quaternion.clone().multiply(new T.Quaternion().setFromUnitVectors(
      new T.Vector3(0,1,0),axis)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-1.281));
    const palm=nib.sub(new T.Vector3(0,-.423,.108).applyQuaternion(frame));
    reach(j,'R',palm,frame,1,1,.867);
    j.head.rotation.x+=.061+.19*read;
    j.head.rotation.y-=.124+.049*read;
  }else if(key==='inquisitor'){
    hand('R',2.067,-.287+b+.131*swing,1.049,.063,-.105,.036,free);
    // The book is bound to the chest. Carry it through recoil and the fall.
    hand('L',-.681,1.267,1.581,-.256,-.563,1.187,1);
    orient(.059*breath-.214*swing,-.071,.126+.153*walk,free);
  }else if(key==='rockband'){
    const play=Math.sin(4*t),intensity=Math.max(.38,work,swing);
    if(j.guitar){
      const body=j.guitar;
      body.position.y+=.077*Math.cos(2*t)+.108*walk;
      body.rotation.z=-.111+.032*breath+.093*work+.078*swing;
      body.rotation.x=.029*play-.062*work;
      const fret=3.464+.192*Math.sin(t)+.31*work*Math.sin(2*t);
      const pick=.119+play*(.113+.083*intensity);
      const onStrings=(side,x,y,z,base)=>{
        const target=new T.Vector3(x,y,z).applyAxisAngle(new T.Vector3(0,0,1),.392)
          .applyQuaternion(body.quaternion).add(body.position);
        const rot=new T.Quaternion().setFromEuler(base).premultiply(body.quaternion);
        reach(j,side,target,rot,1-fall,1,side==='L'?1.498:.468);
      };
      onStrings('R',fret,.044,.224,new T.Euler(.109,-.208,-1.118));
      onStrings('L',.087,pick,.336,new T.Euler(.181+.166*play,.165,1.169+.158*play));
      j.head.rotation.z+=.081*Math.sin(t+.67);
      j.head.rotation.x+=.097+.06*Math.sin(2*t+.6);
      for(let i=0;i<4;i++){
        const pad=j['digitTip'+i+'R'];
        if(!pad)continue;
        const lift=.5+.5*Math.sin(4*t+1.886*i);
        pad.rotation.y=.041-.516*lift*intensity;
        j['digit'+i+'R'].rotation.y=.066-.181*lift*intensity;
      }
    }
  }else if(key==='janissary'){
    hand('R',1.736,1.135+b+.324*swing,1.573,-.281,.213,-.054,free,.841);
    hand('L',-.541,.591+b,1.636,-.228,-.246,.817,carry,1.173);
    orient(-.055-.046*work,0,.008,free);
  }else if(a.prop==='staff'||key==='great_person'||key==='persian_immortal'){
    const monk=key==='warriormonk',guru=key==='guru',persian=key==='persian_immortal';
    const hold=free;
    const lifting=.312*walk+.447*work+.466*swing;
    hand('R',persian?1.709:monk?1.751-.183*work:1.523-.287*work,(monk?.913:guru?.851:key==='great_person'?1.544:persian?.949:1.183)+b+lifting,1.573+.166*swing,-.039,.047,.027,hold);
    const writing=key==='great_person';
    if(persian)hand('L',-1.828-.141*recoil,-.103+.185*recoil,1.431+.101*recoil,-.031,-1.009,.056,1-fall,1.481);
    else if(monk)hand('L',-1.167-.215*recoil,.091+b+.418*work+.173*recoil,1.547+.289*work,.138,-.446,.854,1-fall,1.21);
    else if(guru)hand('L',-1.024,.314+b+.356*work+.134*recoil,1.716+.127*walk,-.236,.129,1.439,1-fall,.56);
    else if(writing)hand('L',-.844,.893+b+.237*work+.173*recoil,1.749,.017,.226,-.892,1-fall,.242);
    else if(j.folio){
      const lift=.41*work+.086*swing+.139*walk;
      hand('L',-1.583,.091+b+lift,1.659+.116*work,.159,-.106,1.52,1-fall,.945);
      const frame=j.armL.quaternion.clone().multiply(j.elbowL.quaternion).multiply(j.handL.quaternion);
      j.folio.quaternion.copy(frame).invert().multiply(new T.Quaternion().setFromEuler(
        new T.Euler(.216-.141*lift,-.269+.141*work,-.092+.038*breath,'YXZ')));
    }
    else hand('L',-1.659,-.217+b+.479*work,.99+.275*work,-.173,-.228,.489,free,.344);
    orient((monk?.027:-.049)+.241*swing+.087*work+.043*walk,.023,(monk?.069:.051)+.225*work+.151*swing+.092*walk,hold);
  }else if(['blade','scutum','oval'].includes(a.prop)){
    const samurai=key==='hatamoto_samurai',zulu=key==='zulu_impi';
    const legion=key==='roman_legion',guard=key==='praetorian_guard',mail=key==='manatarms';
    const draw=samurai?1:carry;
    if(samurai){
      hand('R',2.273+.418*swing+.123*recoil,-.002+.382*work+.456*swing+b,.3+1.722*swing+1.003*work,.217,-.43,.089,draw,.205);
      hand('L',-2.09,-.345+b,.27,-.301,.121,.414,draw,.639);
    }else if(legion||guard||mail){
      // Keep the arm extended around the rim when the shoulder moves. The
      // centre of the shield follows the same grip throughout the recoil.
      const lift=.241*swing+.119*work+.295*recoil;
      if(legion){
        hand('R',2.245,-.418+b,.446,.177,-.519,.049,draw,1.062);
        hand('L',-1.615-.11*swing,-.471+b+lift,1.38+.172*swing,.044,-.328-.198*work,.046,1-fall,1.248);
      }else if(guard){
        hand('R',2.268,-.284+b,.592,.112,-.373,.011,draw,.498);
        hand('L',-1.746,-.338+b+lift,1.575+.194*swing,.067,-.27-.127*swing,.017,1-fall,1.416);
      }else{
        hand('R',2.292,-.497+b,.679,.364,-.296,.103,draw,.89);
        hand('L',-1.331-.089*swing,-.087+b+lift,1.141+.14*swing,-.094,-.541-.156*swing,.124,1-fall,1.219);
      }
    }else{
      hand('R',zulu?2.423:2.077,(zulu?-.154:-.353)+b,zulu?.385:.424,.217,-.43,.089,draw,zulu?.284:0);
      hand('L',zulu?-1.826:-1.973,(zulu?.123:.109)+b,zulu?1.791:1.623,zulu?.066:.045,zulu?.377:-.277,zulu?.073:.041,zulu?carry:1-fall,1.143);
    }
    const blade=new T.Vector3(0,2.934,1.615).normalize();
    const [tipX,tipY]=carryAngles[key]??[-.463,-.413];
    const tip=new T.Vector3(tipX,tipY,.817).normalize();
    if(samurai){
      // Sweep along the outside of the elbow. The shortest path from the
      // resting pose to the high pose would flip the wrist halfway through.
      const arc=.761*work+.937*swing;
      const outward=new T.Vector3(.549+.371*Math.sin(Math.PI*arc),-.539+1.189*arc,-.765+1.926*arc).normalize();
      prop(new T.Quaternion().setFromUnitVectors(blade,outward),1);
    }else prop(new T.Quaternion().setFromUnitVectors(blade,tip),carry);
    const angle=Math.atan2(1.615,2.934);
    const follow=j.held.quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),angle));
    j.handR.quaternion.multiply(follow);
    j.held.quaternion.setFromAxisAngle(new T.Vector3(1,0,0),-angle);
    j.held.position.z+=.114;
  }
}

// A companion rig is used for a figure who travels with his vessel.
function captain(j,t,walk,work,swing,recoil,fall,reach){
  // Brace the raised boot on the forward step, with the back foot on the thwart.
  j.pelvis_C.position.x+=.185;
  j.pelvis_C.position.z+=.638;
  const head=j.head_C,beat=Math.sin(t),turn=.126*Math.sin(t-.17)+.314*work;
  j.pelvis_C.rotation.y=.196;
  j.pelvis_C.position.y-=.312;
  j.chest_C.rotation.set(.174-.121*recoil,-.469+.071*beat,.041);
  head.rotation.set(-.184+.073*Math.sin(t-.316),.373+turn,.034);
  j.thighL_C.rotation.x=-1.23925;
  j.shinL_C.rotation.x=1.19099;
  j.footL_C.rotation.x=.04826;
  j.thighR_C.rotation.x=.13668;
  j.shinR_C.rotation.x=.44213;
  j.footR_C.rotation.x=-.57881;
  const fold=.057*Math.cos(t)+.251*recoil+.43*fall;
  const face=head.quaternion;
  const turnGrip=new T.Quaternion().setFromEuler(new T.Euler(-pi*.5,0,.456+fold,'ZXY'));
  const palm=face.clone().multiply(turnGrip);
  const center=new T.Vector3(.227,.64,1.472).applyQuaternion(face).add(head.position);
  center.sub(new T.Vector3(0,-.02,.117).multiplyScalar(.983).applyQuaternion(palm));
  reach(j,'R_C',center,palm,1-fall,.983,-.067);
  const idle=new T.Vector3(-1.93-.06*beat,-.621,-.881+.173*beat);
  reach(j,'L_C',idle,new T.Quaternion().setFromEuler(new T.Euler(.494,.263,.013)),1-fall,.983,.341);
  if(j.lidL_C){
    const blink=step(.003,.037,Math.abs(t/tau-.629));
    j.lidL_C.scale.y=Math.max(.04,(.422+.072*beat)*blink*(1-fall));
    j.lidR_C.scale.y=Math.max(.04,blink*(1-fall));
    j.browL_C.position.y-=.038;
  }
}

// The grounded end stays in the same place during a breath. The palm follows
// the moving rib cage on a walk and picks up the full object for a gesture.
const grounded={
  // Map-local resting grip X/Z, forward and lateral lean, elbow clearance.
  apostle:[1.803,1.791,-.041,-.004,.271],
  great_person:[1.682,2.004,-.051,-.031,.184],
  guru:[1.733,1.751,-.001,.008,.141],
  warriormonk:[1.399,2.032,-.12,-.135,-.058],
  janissary:[1.684,1.607,.012,.007,.659],
  persian_immortal:[1.692,1.591,-.087,-.004,.829],
  skirmisher:[1.59,1.43,-.009,.027,.314],
  pikeandshot:[1.776,1.958,.018,.05,.381],
};
function groundHandle(mesh,walk,work,swing,recoil,fall,beat){
  const j=mesh.joints;
  const [x,z,lean,angle,elbow]=grounded[mesh.name];
  const torso=new T.Quaternion(),origin=new T.Vector3();
  for(let b=j.chest;b!==mesh;b=b.parent){
    origin.applyQuaternion(b.quaternion).add(b.position);
    torso.premultiply(b.quaternion);
  }
  const depth=mesh.name==='janissary'?.207:mesh.name==='pikeandshot'?.197:.123;
  j.held.position.z+=depth;
  const turn=j.held.quaternion.clone(),grip=j.held.position.clone();
  for(let b=j.handR;b!==j.chest;b=b.parent){
    grip.applyQuaternion(b.quaternion).add(b.position);
    turn.premultiply(b.quaternion);
  }
  const settled=1-Math.max(walk,work,swing,recoil,fall);
  turn.premultiply(torso).slerp(new T.Quaternion().setFromEuler(new T.Euler(lean,0,angle)),settled);
  const base=j.plant.rest.clone().applyQuaternion(turn);
  grip.applyQuaternion(torso).add(origin);
  const floor=.019-base.y;
  grip.lerp(new T.Vector3(x,floor,z),settled);
  grip.y=Math.max(grip.y,floor+(.375+.091*beat)*walk+.329*swing+.241*work+.187*recoil);
  torso.invert();
  turn.premultiply(torso).multiply(j.held.quaternion.clone().invert());
  const target=grip.sub(origin).applyQuaternion(torso);
  target.sub(new T.Vector3(0,0,depth).applyQuaternion(turn));
  reach(j,'R',target,turn,1-fall,1,elbow*(.41+.59*settled));
}

const sailTrim={
  quadrireme:-.214,caravel:[-.049,.201,.092],frigate:[-.318,-.409,-.409,-.409,-.364,-.364,.039,-.013],
  privateer:[-.058,.017,.02],sea_dog:[-.246,-.164,-.164,-.141,-.141],
  athenian_trireme:-.208,ptolemaic_flagship:-1.882,punt_expedition_ship:-.673
};

export function poseCompany(mesh,action,phase,weight=1,still=false,stridePhase=null,rest=0,seconds){
  const a=mesh.company,j=mesh.joints;
  // Reduced motion freezes an authored stance instead of displaying the bind pose.
  if(still){action='idle';phase=.18;weight=0;}
  // A field escort and a gallery leader can come from different asset revisions.
  if(action==='work_pick'&&!mesh.clips?.work_pick)action='work';
  if(mesh.rigSource){
    poseLocal(mesh,action,phase,weight,rest,stridePhase,still?undefined:seconds);
    if(mesh.operator)poseLocal(mesh.operator,action,phase,weight,rest,stridePhase,still?undefined:seconds);
    return;
  }
  if(mesh.clips||companyView(mesh.name)?.[2]===-1)mesh.scale.x=-Math.abs(mesh.scale.x);
  if(mesh.clips){
    poseFigure(mesh,action,phase,weight,rest,stridePhase);
    if(mesh.operator)poseCompany(mesh.operator,action,phase,weight,still,stridePhase);
    return;
  }
  for(const b of mesh.skeleton.bones){b.position.copy(b.rest);b.rotation.set(0,0,0);}
  const crossing=stridePhase!==null&&!still;
  const legTime=crossing?stridePhase:phase;
  const t=legTime*tau,beat=Math.sin(t),cos=Math.cos(t);
  const walk=action==='move'||crossing?weight:0,work=action==='work'?Math.sin(phase*pi):0;
  const swing=action==='attack'?step(.025,.325,phase)*(1-step(.46,.88,phase)):0;
  const recoil=action==='hurt'?Math.sin(pi*phase)*(1-phase)*1.42:0;
  const fall=action==='death'?step(.09,.84,phase):0;
  const ship=a.family==='fleet',air=a.family==='air',ride=a.family==='ride',root=j.root;
  if(j.pelvis&&!j.dais){
    const mounted=!!j.mount;
    const stroll=a.family==='foot',rest=1-Math.max(walk,work,swing,recoil,fall);
    const studious=['camera','lens','book','scroll','brush','beads'].includes(a.prop);
    const guard=['scutum','oval','blade'].includes(a.prop);
    const turn=stroll?(guard?.224:studious?-.08:.114):0;
    j.pelvis.position.y+=(ride?.11:.059)*Math.cos(2*t)*walk-.41*recoil-(stroll?.084:0);
    j.pelvis.rotation.y=turn*(1-walk);
    j.pelvis.position.x+=.07*beat*walk;
    if(j.trunk)j.pelvis.position.copy(j.pelvis.rest);
    if(stroll)j.pelvis.position.y+=walk*gaitAt(legTime,8);
    j.chest.rotation.x=.016*beat+.062*walk+(.159+.111*Math.sin(t-.31))*work+.174*swing-.306*recoil;
    j.chest.rotation.y=.128*beat*walk-.33*swing-1.9*turn*(1-walk);
    j.head.rotation.y=.094*Math.sin(t+.86)-j.chest.rotation.y*.46;
    j.head.rotation.x=-.022*beat-.061*walk+.15*work+(studious?.049:guard?-.017:0)*rest;
    if(studious)j.head.rotation.y+=.224*rest;
    j.chest.position.y+=.025*beat*rest;
    if(j.drape)j.drape.rotation.x=.072+walk*(.22+.09*Math.sin(2*t))+.027*cos;
    for(const [side,sign] of [['L',-1],['R',1]]){
      const w=mounted?0:walk;
      const index=side==='L'?0:3;
      const stance=stroll?(1-walk)*sign:0;
      j['thigh'+side].rotation.z=stance*.091;
      const hip=gaitAt(legTime,index)*w,knee=gaitAt(legTime,index+1)*w;
      j['thigh'+side].rotation.x=hip-stance*.157;
      j['foot'+side].rotation.z=-stance*.091;
      j['foot'+side].rotation.y=stance*.177;
      j['shin'+side].rotation.x=knee;
      j['foot'+side].rotation.x=-hip-knee+stance*.157+.74*w*gaitAt(legTime,index+2);
      const arm=j['arm'+side],elbow=j['elbow'+side];
      const fixed=['bow','pole','long','tube','tripod','cross','staff'].includes(a.prop)&&sign===1;
      arm.rotation.x=gaitAt(legTime,index?7:6)*w*(fixed?.38:1.68)-(mounted?.351:0)-.25*recoil+.029*beat;
      arm.rotation.z=sign*(.088+.082*work+.138*recoil);
      elbow.rotation.x=-.039*(1+cos)-.18*walk-(sign<0?.329:.153);
      if(sign===1&&fixed)j.handR.rotation.x=.215;
      if(studious&&sign===1){
        arm.rotation.x-=.278*rest;elbow.rotation.x-=.739*rest;
        elbow.rotation.z-=.84*rest;j.handR.rotation.y+=.47*rest;
      }
      if(guard&&sign===-1)elbow.rotation.x-=.278*rest;
      if(fixed&&sign===1)elbow.rotation.x-=.118*rest;
      if(sign===1){
        const lift=['camera','lens','book','scroll','brush','hammer','staff','bag','beads'].includes(a.prop);
        arm.rotation.x-=(lift?.713:.362)*work+(fixed?.162:.812)*swing;
        elbow.rotation.x-=(lift?.842:.188)*work+.241*swing;
        j.handR.rotation.x+=(fixed?.332:0)*swing+.17*work;
        if(a.prop==='guitar')elbow.rotation.z=-.68-.18*beat;
      }else if(a.prop==='guitar'){arm.rotation.x=-.813;elbow.rotation.z=.737;}
    }
    posture(mesh,walk,work,swing,recoil,fall,beat);
    expression(mesh,action,phase,walk,work,swing,recoil,fall);
    if(stroll){
      stance(mesh,action,t,walk,work,swing,fall,recoil);
      gestures(mesh,action,t,walk,work,swing,fall,recoil,phase);
      if(j.tuftR)for(const side of ['L','R']){
        const band=j['tuft'+side],upper=j['arm'+side];
        band.quaternion.slerp(upper.quaternion.clone().invert(),.784-.443*fall);
        band.rotation.x+=.047*walk*Math.sin(t+.6)+.119*swing;
      }
    }
  }
  if(j.root_B||j.press){
    animateGroup(mesh,phase,walk,work,swing,recoil,fall,reach,walk*t);
    if(j.dais)look(j,mesh.name,mesh.cadence,true,action,phase,work,swing,recoil,fall);
    if(mesh.partner)look(mesh.partner,j.press?'reporter':'assistant',mesh.cadence+2.091,!!j.dais,action,phase,work,swing,recoil,fall);
  }
  if(a.family==='foot'&&!j.dais&&!fall){
    // The lower sole sets the common pelvis height, without cancelling swing clearance.
    root.position.y-=soleContact(mesh,j);
    if(j.press&&mesh.partner)mesh.partner.root.position.y-=soleContact(mesh,mesh.partner);
  }
  if(j.streamer)j.streamer.rotation.y=-.275+.061*beat+.104*walk*Math.sin(2*t)+.146*swing;
  if(j.plant)groundHandle(mesh,walk,work,swing,recoil,fall,beat);
  if(j.sleeveL&&!j.study){
    for(const side of ['L','R']){
      const sign=side==='R'?1:-1;
      const frame=new T.Quaternion();
      for(let b=j['elbow'+side];b!==mesh;b=b.parent)frame.premultiply(b.quaternion);
      const wave=.051*cos+.139*walk*Math.sin(t+.299*sign)+.104*swing-.13*work;
      const gravity=new T.Quaternion().setFromEuler(new T.Euler(wave,-.137*sign,.157*sign));
      j['sleeve'+side].quaternion.slerp(frame.clone().invert().multiply(gravity),1-.54*fall);
      if(side==='L'&&j.rosary){
        const swing=new T.Quaternion().setFromEuler(new T.Euler(.036*beat+.208*walk*cos+.253*work,.118,.061*cos+.154*walk*beat));
        j.rosary.quaternion.slerp(frame.multiply(j.handL.quaternion).invert().multiply(swing),1-.54*fall);
      }
    }
  }
  if(j.foreLHoof)rideCompany(mesh,t,walk,work,swing,recoil,fall,reach,phase,turnWrist,crossing);
  else if(j.mount){
    j.mount.position.y+=walk*.154*Math.sin(2*t);
    j.bridle.rotation.x=.049*beat+walk*.145*cos+.219*work;
    if(j.trunk)j.trunk.rotation.x=.141*cos-.616*work;
    for(const [i,k] of ['foreL','foreR','hindR','hindL'].entries()){
      const u=t+(i%2)*pi+(i>1?.451:0);
      j[k].rotation.x=.43*walk*Math.sin(u);
      j[k+'Leg'].rotation.x=walk*(i>1?-.429:.524)*(.5+.5*Math.cos(u));
    }
  }
  if(!ride&&j.held&&(a.prop==='blade'||a.prop==='scutum'||a.prop==='oval'))turnWrist(j);
  if(j.charter)pronate(j,j.charter.parent===j.handR?'R':'L');
  if(mesh.name==='naturalist'){pronate(j,'L');pronate(j,'R');}
  if(mesh.name==='archaeologist')pronate(j,'L');
  if(mesh.name==='archaeologist'||mesh.name==='envoy'||a.prop==='blade'||a.prop==='scutum'||a.prop==='oval')pronate(j,'R');
  if(j.body){
    strideMachine(j,t,walk,action,phase,recoil);
    reactor(mesh,action,phase);
  }
  if(ship){
    root.rotation.z=.033*beat+.073*recoil;
    root.position.y=.107*cos;
    if(j.scope_C)captain(j,t,walk,work,swing,recoil,fall,reach);
    if(j.oars){j.oars.rotation.x=.139*beat;j.oars.rotation.y=.062*cos;}
    if(j.scanner)j.scanner.rotation.y=t;
  }
  if(air&&!j.station0){
    const sky=mesh.name;
    const heavy=sky==='stealthbomber'||sky==='bomber';
    const hovering=sky==='helicopter';
    const sweep=action==='attack'?step(.037,.331,phase)*(1-step(.481,.967,phase)):0;
    // A broad wing holds a shallow bank. Shorter planes roll out before
    // they settle, and the cabin inclines forward under a rotor disc.
    const bank=heavy?.083:hovering?.119:.258;
    const turn=walk*beat+(heavy?.69:1.044)*sweep;
    root.position.y=(hovering?.226:heavy?.108:.159)*beat+.073*walk*Math.sin(2*t)-.224*sweep;
    const trim=sky==='stealthfighter'?-.076:sky==='jetfighter'?-.031:0;
    root.rotation.z=(hovering?-.039:heavy?.019:.037)*cos+trim*(1-walk)+bank*turn+.249*recoil;
    root.rotation.x=hovering?.023+.105*walk+.071*swing+.037*beat:
      (.042*Math.sin(t+.21)-.029)*walk+(heavy?.043:.123)*sweep-.091*recoil;
    root.rotation.y=(hovering?.143:heavy?.034:.069)*walk*beat+.078*swing;
  }
  if(j.station0)for(let i=0;j['pod'+i];i++){
    const unit=j['pod'+i],phase=t+1.827*i;
    const optics=j['optics'+i],screen=j['monitor'+i];
    unit.position.y+=.297*Math.sin(phase)+.47*walk+.312*work;
    unit.rotation.set(.037*Math.cos(phase)+.149*walk,.111*Math.sin(phase)+.201*work,.044*Math.cos(phase+.77)+.147*recoil);
    const grouped=mesh.name==='swarmdrone',hover=1-walk;
    unit.rotation.z-=(grouped?.055:.049)*hover;
    unit.rotation.y+=(grouped?-.113:.039)*hover;
    unit.rotation.x+=(grouped?-.024:.091)*hover;
    optics.rotation.x=.042+.094*Math.sin(phase)+.297*work;
    const fork=j['pan'+i]??optics;
    fork.rotation.y=(mesh.name==='observationdrone'?.283:.211)*Math.sin(phase+.212)+.326*work+(grouped?.185:.254)*hover;
    if(screen)screen.rotation.x=-.212+.027*beat+1.724*walk;
    j['station'+i].rotation.y=screen?-1.118:.183;
  }
  if(a.family==='works'&&!j.body)workshop(mesh,phase,walk,work,swing,recoil,fall,reach);
  if(mesh.tracks&&walk)mesh.tracks.advance(walk*legTime);
  for(const b of mesh.movingParts){
    if(b.name.startsWith('paddle'))b.rotation.x=t*walk+.111*beat;
    if(b.name.startsWith('wheel'))b.rotation.x=walk*t;
    if(b.name.startsWith('rotor'))b.rotation.y=(Number(b.name.slice(5))%2?-1:1)*t*7;
    if(b.name.startsWith('fan'))b.rotation.x=t*8;
    if(b.name.startsWith('prop'))b.rotation.z=ship?5*t*walk+.087*beat:t*6;
    if(b.name.startsWith('sweep')){
      const turn=b.name[5]==='L'?-1:1;
      const paddle=Number(b.name.slice(6))*.073;
      b.rotation.y=turn*(.04+(mesh.oars?.352:.417)*walk)*Math.sin(t+paddle);
      b.rotation.z=turn*(.018+(mesh.oars?.178:.226)*walk)*Math.cos(t+paddle);
    }
    if(b.name.startsWith('canvasFlag'))b.rotation.y=.18*Math.sin(2*t)+.041*beat;
    else if(b.name.startsWith('canvas')){
      const trim=sailTrim[mesh.name]??-.396;
      const yaw=Array.isArray(trim)?trim[Number(b.name.slice(6))]:trim;
      b.rotation.y=yaw+(mesh.name==='caravel'?.049:.106)*beat;
    }
    if(b.name.startsWith('pod')&&!j.station0)b.position.y+=.315*Math.sin(t+Number(b.name.slice(3)));
  }
  if(fall&&!j.dais&&!j.body&&!j.mount_T&&!j.trunk){
    const heavy=['chariot','works','elephant','ride'].includes(a.family);
    root.rotation.x-=fall*(ship?.29:heavy?.155:1.465);
    root.rotation.z+=fall*(ship?1.34:heavy?.223:.155);
    root.position.y+=fall*(ship?-3:air?1.52:a.family==='foot'?.93:-.33);
    if(j.press&&!mesh.partner){
      // Flatten the cameraman's staggered stance as he falls backwards.
      root.rotation.z=0;j.pelvis.rotation.y*=1-fall;
      for(const limb of [j.thighL,j.thighR,j.footL,j.footR]){
        limb.rotation.x*=1-fall;limb.rotation.z*=1-fall;
      }
      root.position.y+=.04*fall-soleContact(mesh,j);
    }
  }
  if(j.battery)poseGunners(mesh,action,phase,walk,legTime,still?undefined:seconds);
  mesh.wash?.(still);
  mesh.flightGlow?.(t,walk,recoil,fall,still);
  mesh.oars?.();
  mesh.bowWash?.(legTime,walk,fall,still);
}

// Longest horizontal axis [normal, overview cap]. The flight deck corners
// sweep a 28.89 radius at 57, inside the 30.31 apothem at any bearing.
const flightAndFleetSpans={
  quadrireme:[31,36],athenian_trireme:[31,36],ptolemaic_flagship:[32,37],
  punt_expedition_ship:[31,36],caravel:[30,35],great_admiral:[20,25],
  frigate:[35,41],privateer:[34,40],sea_dog:[35,41],ironclad:[36,42],
  submarine:[33,39],nuclearsubmarine:[36,42],destroyer:[38,44],
  missilecruiser:[42,48],assaultship:[45,50],battleship:[47,52],aircraftcarrier:[57,57],
  'passage-wood':[22,28],'passage-cargo':[25,30],
  // A drone includes its ground station and rotors. Keep the body readable.
  drone:[18.5,22],observationdrone:[18.5,22],swarmdrone:[21,25],helicopter:[29,35],
  fighter:[24,31],jetfighter:[25,32],stealthfighter:[26,33],bomber:[35,39],stealthbomber:[37,41]
};
function flightOrFleetSize(type,card,compensation){
  const [span,limit]=flightAndFleetSpans[type]??(card.family==='fleet'?[35,41]:[24,31]);
  return Math.min(limit,span*compensation)/card.width;
}
// Use a common human rig scale. Weapon tips, banners and the availability of
// a legacy fallback say nothing about the actor's stature.
const sizeFor={foot:1.6,ride:1.58,chariot:1.43,elephant:1.42,fleet:1.48,air:1.39,works:1.65};
// Long axis on a 60.62-wide hex, independent of the sculpt's authoring scale.
// For vehicles the other two measurements are axle and tyre offsets in rig
// space, not the bounds of the barrel, antennas or open rear doors.
const chassis={
  tank:[31,3.32,1.84],modernarmor:[34,3.79,2.24],mechanized:[27,3.41,2.16],
  rocketartillery:[27.5,3.71,2.16],antiair:[24,3.71,2.16],sam:[25,3.71,2.16],
  ambulance:[22,3.42,1.86]
};
const groundSpans={
  catapult:22,trebuchet:22.5,cannon:22,bombard:22,artillery:24,
  siegetower:15.5,giantdeathrobot:29
};
export function motorVehicle(type){return !!chassis[type];}
function mapSize(type,card,zoom){
  const compensation=Math.min(1.49,Math.sqrt(Math.max(1,1.29/zoom)));
  if(card.family==='fleet'||card.family==='air')return flightOrFleetSize(type,card,compensation);
  const span=chassis[type]?.[0]??groundSpans[type];
  // Leave room for adjoining ranks. Larger vehicles need less help at
  // overview distance and should retain their relative silhouettes.
  const boost=Math.min(chassis[type]?1.16:1.24,compensation);
  return (span?span/card.width:sizeFor[card.family])*boost;
}

function seatChassis(r,m,x,z,y,heading,size,axles){
  const last=m.axlePlane;
  if(!last||last.x!==x||last.z!==z||last.size!==size||last.heading!==heading||
      last.terrain!==r.terrainRevision||last.fog!==r.unitShadowFogRevision){
    const length=axles[1]*size,beam=axles[2]*size,c=Math.cos(heading),s=Math.sin(heading);
    const probe=(along,side)=>{
      const px=x+along*c+side*s,pz=z+along*s-side*c,t=r.tileAtWorld(px,pz);
      if(!t||t.hidden||t.visible===false||t.terrain==='ocean'||t.terrain==='coast')return 0;
      return T.MathUtils.clamp(r.surfaceHeight(px,pz)-y,-length*.3,length*.3);
    };
    const a=probe(length,beam),b=probe(length,-beam),d=probe(-length,beam),e=probe(-length,-beam);
    // A rigid hull rides the higher diagonal on a twisted roadbed.
    m.axlePlane={x,z,heading,size,terrain:r.terrainRevision,fog:r.unitShadowFogRevision,
      pitch:Math.atan((d+e-a-b)/(4*length)),roll:Math.atan((a+d-b-e)/(4*beam)),
      lift:Math.max(0,(a+e)*.5,(b+d)*.5)};
  }
  const plane=m.axlePlane;
  m.position.y+=plane.lift;
  m.rotateX(plane.pitch);m.rotateZ(plane.roll);
}
export function companyCharge(actor){
  if(!hasCompany(actor.type))return false;
  if(actor.type==='giantdeathrobot')return actor.ranged===false;
  return ['melee','cavalry','naval'].includes(UNIT_MOTIONS[actor.type]?.family);
}

// Scale the free space between silhouettes with their actual map LOD.
// A camera change may enlarge the figures, but must not bury either actor.
function encounter(r,u,mesh,pose,event,ghost,size){
  const a=mesh.company,kind=a.family;
  const start=r.game.map.tiles[event.actor.tile],end=r.game.map.tiles[event.target.tile];
  if(!start||!end||start.hidden||end.hidden||start.visible===false||end.visible===false)return;
  const src=r.position(start),dst=r.position(end),period=r.cameraBounds?.period;
  let dx=dst.x-src.x;
  if(r.game.map.wrapX&&period)dx-=Math.round(dx/period)*period;
  const distance=Math.hypot(dx,dst.y-src.y);
  if(distance<.01)return;
  const target=wardrobe[event.target.type];
  const strike=mesh.clips&&!mesh.rigSource&&(mesh.swing?.strike||strikes[mesh.name]);
  const front=mesh.reach>0?mesh.reach:strike?strike[2]:mesh.joints.radiance?5.594:kind==='foot'?(a.prop==='pole'?6.42:4.08):
    kind==='ride'?ridingFront(mesh.name,true):kind==='fleet'?9.1:kind==='elephant'?8.72:chassis[mesh.name]?a.width*.56:10.61;
  const other=target?.family;
  const radius=other==='fleet'||event.target.type==='galley'?8.39:
    other==='ride'?ridingFront(event.target.type):other==='works'?4.44:
    other==='chariot'||other==='elephant'?6.91:event.target.id==null?5.81:kind==='ride'&&other==='foot'?3.86:2.61;
  const pass=kind==='ride'&&other==='ride'&&!ghost&&u.tile!==end.id?riderPass(mesh.name,event.target.type):null;
  const relative=target?mapSize(event.target.type,target,r.zoom)/size:null;
  const gap=pass?pass[0]:front+radius*(relative??1.7/sizeFor[kind]);
  const advance=T.MathUtils.clamp(1-size*gap/distance,.126,pass?.955:.878);
  let cue=event;
  const impact=mesh.events?.attack?.impactPhase;
  if(!ghost&&impact>0&&impact<1){
    const f=event.playhead??T.MathUtils.clamp((r.actionTime-event.started)/event.duration,0,1);
    // Remap only the visual approach. The attack clip, journal and
    // simulation keep their own time base.
    cue={...event,playhead:f<impact ? .5*f/impact : .5+.5*(f-impact)/(1-impact)};
  }
  const state=battlePose(r,u,pose,ghost?null:cue,null,ghost,advance);
  if(kind==='ride'&&!ghost)rideThrough(state,pose.heading,dx,dst.y-src.y,size,advance,pass);
  const height=target?.height||10;
  const rise=height*.566*(relative??1.64/sizeFor[kind]);
  return {pose:state,front,rise,strike};
}

// Use the journey's signed yaw. The GLB carries the two weight shifts,
// not a second copy of the map rotation. Work only on the presentation.
function pivotFoot(m,turn,phase){
  if(!m.rigSource||!turn||phase<=0||phase>=1)return;
  const delta=(turn.headings?.[0]??turn.to)-(turn.heading??turn.from);
  const arc=-Math.atan2(Math.sin(delta),Math.cos(delta));
  if(!Number.isFinite(arc)||Math.abs(arc)<.03)return;
  const j=m.joints,side=m.rigSource.pivotFoot??'R';
  const a=j['DEF-foot'+(side==='L'?'R':'L')],b=j['DEF-foot'+side];
  if(!a||!b)return;
  const u=step(0,1,phase),exchange=step(.315,.69,phase);
  const up=new T.Vector3(0,1,0),o=m.getWorldPosition(new T.Vector3());
  const lock=(foot,angle)=>{
    const v=foot.getWorldPosition(new T.Vector3()).sub(o);v.y=0;
    return v.clone().applyAxisAngle(up,angle).sub(v);
  };
  const drift=lock(a,-arc*u).lerp(lock(b,arc*(1-u)),exchange);
  m.position.add(drift.clampLength(0,1.1*m.scale.x));
  // The eyes lead the shoulders. Re-evaluating poseLocal resets both joints.
  const glance=T.MathUtils.clamp(arc,-1.4,1.4)*(step(0,.24,phase)-step(.34,.91,phase));
  for(const [part,f] of [[j['DEF-spine003'],.085],[j.head,.157]]){
    if(!part)continue;
    const axis=up.clone().applyQuaternion(part.parent.getWorldQuaternion(new T.Quaternion()).invert());
    part.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,glance*f));
  }
}

// Give each escort its own preparation and recovery. The leader still owns
// projectile origin and damage. Keep both event times and the clip seam exact.
function rankPhase(wing,action,phase,id,slot,still){
  if(action==='move'||action==='idle')return phase+.274*(slot+1);
  if(still||!wing.rigSource||!(phase>0&&phase<1)||
     (action!=='attack'&&action!=='work'&&action!=='work_pick'))return phase;
  const cue=wing.events?.[action];
  let start=0,end=1;
  for(const t of [cue?.releasePhase,cue?.impactPhase??.5]){
    if(t>start&&t<=phase)start=t;
    else if(t<end&&t>phase)end=t;
  }
  const span=end-start,x=(phase-start)/span;
  // Stable across camera culling, frame rate, replay seeks and detail swaps.
  const seed=Math.imul(id|0,0x9e3779b1)>>>0;
  const amount=.04+.02*((seed>>>(slot*8))&255)/255;
  const sign=(slot^(seed>>>31))?-1:1;
  const envelope=4*x*(1-x);
  return phase+sign*Math.min(amount,span*.17)*envelope*envelope;
}

// Three normally walks every bone even when only the camera changed.
// Reuse a complete world transform only for an identical sampled idle pose.
// Root and parent checks cover zoom scaling, world wraps and recycled actors.
export function cacheStandingRig(actor){
  const update=actor.updateMatrixWorld,local=new T.Matrix4(),parent=new T.Matrix4();
  let ready=false,poseVersion=0;
  if(!actor.rigSource&&actor.skeleton&&!actor.operator&&!actor.gunners){
    // Pure bone branches still update their transforms, but need no traversal
    // when Three builds its visible mesh list for the main and shadow passes.
    for(const root of actor.children)if(root.isBone){
      let bonesOnly=true;
      root.traverse(node=>{if(!node.isBone)bonesOnly=false;});
      if(bonesOnly)root.visible=false;
    }
    const upload=actor.skeleton.update;
    let uploaded=-1;
    actor.skeleton.update=function(){
      if(uploaded===poseVersion&&this.boneTexture&&actor.reusePose)return;
      upload.call(this);
      uploaded=poseVersion;
    };
  }
  actor.updateMatrixWorld=function(force){
    if(this.idlePhase!=null&&this.parent){
      this.updateMatrix();
      if(ready&&this.reusePose&&!this.operator&&local.equals(this.matrix)&&parent.equals(this.parent.matrixWorld)){
        this.matrixWorldNeedsUpdate=false;
        return;
      }
      local.copy(this.matrix);parent.copy(this.parent.matrixWorld);ready=true;
    }else ready=false;
    poseVersion++;
    update.call(this,force);
  };
}
function mapPose(mesh,action,phase,weight,still,crossing,rest,seconds){
  const family=mesh.company.family;
  mesh.reusePose=false;
  if((family==='foot'||family==='ride'||family==='elephant'||family==='chariot'||mesh.joints.battery)&&(still||action==='idle'&&crossing===null)){
    const idle=still?.18:phase;
    if(mesh.idlePhase===idle&&mesh.playback?.started==null&&mesh.operator?.playback?.started==null&&
       !mesh.gunners?.some(g=>g.playback?.started!=null)){
      mesh.reusePose=true;
      if(!mesh.rigSource&&(mesh.clips||companyView(mesh.name)?.[2]===-1))mesh.scale.x=-Math.abs(mesh.scale.x);
      return;
    }
    mesh.idlePhase=idle;
  }else mesh.idlePhase=null;
  poseCompany(mesh,action,phase,weight,still,crossing,rest,seconds);
}

// Keep bonus workers staggered on both sides of the leader. The same
// slots persist after every improvement, so nobody jumps across the tile.
const crewSlots=[[-9.35,-6.3],[9.5,-4.2],[-5.3,9.5],[6.2,10.4],[-3.4,-16],[7.9,-15.4],[-16,3.1],[17,4.3]];
const sameSource=(m,source)=>m.rigSource?m.rigSource===source:(m.fieldGeometry||m.geometry)===source.geometry;
// Fixed-wing aircraft have a parking socket, a one-plane city circuit or
// an actual deck. Resolve the endpoint once from the journey, never from a
// random airfield underneath the aircraft halfway through the route.
function airApproach(layer,u,pose,attack,plot,ground,span){
  const r=layer.r,off=r.renderOffset||0,time=r.actionTime;
  let site=plot,progress=0;
  if(attack){
    // Match the outbound, strike and inbound legs in MapRenderer.drawUnits.
    const f=(time-attack.started)/1.1;
    progress=r.reduced?0:Math.max(0,Math.min(f/.375,(1-f)/.3));
    site=r.game.map.tiles[u.tile];
  }else if(pose.stage==='move'){
    const move=u.activity,journey=r.unitJourneys.get(u.id);
    if(move?.action.type==='rebase'){
      const p=(time-move.started)/Math.max(.001,move.ends-move.started);
      progress=Math.min(p,1-p);
      site=r.game.map.tiles[p<.5?move.from:move.to];
    }else if(journey){
      const p=(time-journey.started-journey.turn)/journey.travel;
      progress=Math.min(p,1-p);
      const point=journey.points.at(p<.5?0:-1);
      site=r.tileAtWorld(point.x,point.y);
    }else return;
  }
  if(progress>=.25||!site||site.hidden||site.visible===false)return;
  // Cover at most one tile, even for the longest strategic bomber sortie.
  const center=r.position(site),period=r.game.map.wrapX&&r.cameraBounds?.period;
  if(period)center.x+=Math.round((ground.x-center.x)/period)*period;
  const reach=Math.hypot(ground.x-center.x,ground.y-center.y);
  const ascent=step(0,1,Math.max(progress*4,reach/46));
  if(ascent>=1)return;
  if(site.cityId!=null){
    // The tallest information-era city spires reach 46.9 world units.
    // Keep the complete circuit and its wings within the hosting hex.
    const angle=r.reduced?0:time*.6+u.id*1.731;
    return {ascent,x:center.x+10*Math.cos(angle),z:center.y+9*Math.sin(angle),
      y:r.heightAt(site)+53,heading:angle+pi*.5,span:Math.min(31,span),circuit:true};
  }
  const pad=site.district?.item==='airport'&&r.riverlands?.runways?.get(site.id);
  if(pad)return {ascent,x:center.x+pad.x,z:center.y+pad.z,y:pad.y,heading:0,span:pad.unit*runwayAircraftSpan(u.type)};
  const units=r.unitIndex.get(site.id),host=units?.find(v=>v.type==='aircraftcarrier'&&v.owner===u.owner);
  if(!host)return;
  const hull=layer.live.get(off+':'+host.id+':aircraftcarrier:false');
  if(!hull)return;
  const stern=units.some(v=>v.carrierId===host.id&&v.id<u.id);
  hull.updateMatrix();hull.joints.root.updateMatrix();
  const socket=new T.Vector3(.24,3.593,deckSocket(stern)).applyMatrix4(hull.joints.root.matrix).applyMatrix4(hull.matrix);
  let x=socket.x-off;
  if(period)x+=Math.round((ground.x-x)/period)*period;
  return {ascent,x,z:socket.z,y:socket.y,heading:pi*.5-hull.rotation.y,span:hull.scale.y*deckAircraftSpan(u.type)};
}

export class CompanyLayer{
  constructor(renderer){
    this.r=renderer;this.live=new Map();this.pending=new Set();this.failed=new Set();
    this.spares=[];
    this.fadePrograms=new Map();
  }
  // When the view first reaches the coast, synchronous linking of a new hull
  // and wake can stall a drag. Rotorcraft also use a dedicated cabin shader.
  prepareFleet(layer){
    const r=this.r,{gpu,game}=r;
    if(r.wheelZooming||r.isDragging||!gpu?.compile||!game||!gpu.extensions?.has('KHR_parallel_shader_compile')||
       r.time<(this.nextFleetCheck||0))return;
    this.nextFleetCheck=r.time+3;
    this.fleetLayouts??=new Set();
    for(const u of game.units){
      const tile=game.map.tiles[u.tile];
      if(!tile||tile.hidden||tile.visible===false)continue;
      const type=unitModelKey(u),profile=wardrobe[type];
      if(type!=='galley'&&type!=='helicopter'&&profile?.family!=='fleet')continue;
      const style=profile?.style;
      const kind=type==='galley'||type==='helicopter'?type:['sail','lateen','reed'].includes(style)?'sail':
        ['oar','sub'].includes(style)?style:'steel';
      if(this.fleetLayouts.has(kind))continue;
      this.fleetLayouts.add(kind);
      const task=type==='galley'?layer.prepareGalley():
        loadCompany(type,true).then(src=>!r.disposed&&castCompany(type,src,r.sky.state,false));
      task.then(mesh=>{
        if(!mesh)return;
        if(r.disposed||r.contextLost){mesh.skeleton.dispose();mesh.material.dispose();return;}
        const previous=gpu.getRenderTarget();
        try{
          gpu.setRenderTarget(r.contactPass.target);
          // Hold the material (and the wake disposed with it) across culling.
          this.fadePrograms.set('fleet:'+kind,mesh.material);
          const materials=gpu.compile(mesh,r.camera,r.scene);
          for(const mat of materials)this.reflectProgram(mat,'fleet:'+kind,mesh.material);
        }finally{gpu.setRenderTarget(previous);mesh.skeleton.dispose();}
      }).catch(()=>{ /* The visible unit retains its normal loading and fallback path. */ });
    }
  }
  // Reflect only after a parallel link has completed. Cache entries own the
  // program lifetime, including auxiliary meshes such as the bow wake.
  reflectProgram(mat,key,owner){
    const gpu=this.r.gpu;
    const program=gpu.properties?.get(mat)?.currentProgram;
    if(!program?.isReady||!program.getUniforms||!gpu.extensions.has('KHR_parallel_shader_compile'))return;
    const prepare=()=>{
      if(this.r.disposed||this.r.contextLost||this.fadePrograms.get(key)!==owner)return;
      if(!program.isReady()){setTimeout(prepare,50);return;}
      program.getUniforms();
    };
    setTimeout(prepare,50);
  }
  // Link casualty variants while their opaque counterparts enter the scene.
  // Keep a material per shader layout, never another copy of the meshes.
  warmVariant(m,transparent=true){
    const {gpu,camera,scene}=this.r;
    if(!gpu?.compile||!scene||!camera)return;
    m.traverse(part=>{
      if(!part.isSkinnedMesh||part.material.transparent)return;
      const src=part.material;
      // Rigs with identical textures can still have different morph layouts.
      // Three bakes both the target count and the attribute stride into GLSL.
      const morph=part.geometry.morphAttributes;
      const key=[transparent,src.type,src.customProgramCacheKey(),JSON.stringify(src.defines),src.side,
        src.vertexColors,!!src.map,!!src.normalMap,!!src.aoMap,!!src.roughnessMap,!!src.metalnessMap,
        part.geometry.attributes.color?.itemSize,!!part.geometry.attributes.tangent,
        morph.position?.length,morph.normal?.length,morph.color?.length].join('|');
      if(this.fadePrograms.has(key))return;
      const mat=src.clone();mat.onBeforeCompile=src.onBeforeCompile;mat.transparent=transparent;
      // MeshStandardMaterial.copy resets application-specific shader defines.
      mat.defines={...src.defines};
      const keyProgram=src.customProgramCacheKey();
      mat.customProgramCacheKey=()=>keyProgram;
      const sample=new T.SkinnedMesh(part.geometry,mat);
      this.fadePrograms.set(key,mat);
      // World lighting is linear in the contact pass. Compiling against the
      // display buffer would create a different, unused sRGB program.
      const previous=gpu.getRenderTarget();
      try{
        gpu.setRenderTarget(this.r.contactPass.target);
        gpu.compile(sample,camera,scene);
        this.reflectProgram(mat,key,mat);
      }finally{gpu.setRenderTarget(previous);}
    });
  }
  // Keep a small strip of recently culled ranks off the scene graph.
  // They neither animate nor participate in selection until placed again.
  retire(m){
    m.removeFromParent();
    if(m.formation)m.formation.length=0;
    if(!m.material.transparent&&(m.idlePhase!=null||m.company?.family==='air'||m.company?.family==='fleet')){
      this.spares.push(m);
      if(this.spares.length<=18)return;
      m=this.spares.shift();
    }
    if(m.releaseRig)return m.releaseRig();
    m.skeleton.dispose();m.material.dispose();
    if(m.operator){m.operator.skeleton.dispose();m.operator.material.dispose();}
  }
  acquire(type,source,ghost){
    if(!ghost){
      const slot=this.spares.findIndex(m=>sameSource(m,source));
      if(slot>=0)return this.spares.splice(slot,1)[0];
    }
    // The first map pose is applied immediately after placement.
    const m=castCompany(type,source,this.r.sky.state,false);
    cacheStandingRig(m);
    if(!ghost){
      // Padded culling can place an actor outside the actual frustum.
      // Link the opaque shader too, before the wheel exposes that actor.
      this.warmVariant(m,false);
      this.warmVariant(m);
    }
    if(m.ghostOpacity){if(ghost)m.ghostOpacity(1);}
    else m.material.transparent=!!ghost;
    if(m.operator&&!m.rigSource)m.operator.material.transparent=!!ghost;
    return m;
  }
  begin(){
    if(!this.basePrepared&&this.r.gpu?.compile&&this.r.contactPass){
      this.basePrepared=true;
      // Mounted and earlier troop models use packed RGBA vertex colors. Link
      // both layouts before first contact, without loading any unseen unit.
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('color',new T.BufferAttribute(new Uint8Array(0),4,true));
      const sample=new T.SkinnedMesh(geometry,companyMaterial(this.r.sky.state));
      this.warmVariant(sample,false);this.warmVariant(sample);
      sample.material.dispose();geometry.dispose();
    }
    for(const m of this.live.values())m.visible=false;
  }
  end(){
    for(const [key,m] of this.live)if(!m.visible){
      this.retire(m);this.live.delete(key);
    }
  }
  unavailable(type){
    return this.failed.has(pathFor(type,true))&&this.failed.has(pathFor(type,false));
  }
  source(type,field){
    const key=pathFor(type,field);
    if(!sources.has(key)&&!this.pending.has(key)&&!this.failed.has(key)){
      this.pending.add(key);
      loadCompany(type,field).then(()=>{this.r.unitFrame=true;},
        ()=>{
          this.failed.add(key);
          if(!this.r.disposed&&!this.failed.has(pathFor(type,!field)))this.source(type,!field);
          this.r.unitFrame=true;
        }).finally(()=>this.pending.delete(key));
    }
    return sources.get(key)||sources.get(pathFor(type,!field));
  }
  place(u,pose,p,action,phase,work,ghost,active,scale,projection,attack,hurt,opts){
    const r=this.r,type=opts.transport?'passage-'+opts.transport:unitModelKey(u),off=r.renderOffset||0;
    const {ground,altitude=0,deck=false}=opts;
    const plot=r.tileAtWorld(ground.x,ground.y);
    if(!plot||plot.hidden||plot.visible===false)return null;
    const key=off+':'+u.id+':'+type+':'+!!ghost;
    let m=this.live.get(key);
    // Avoid downloading and compiling every intermediate LOD crossed by a
    // scroll. Existing actors keep their rig; newly exposed tiles use badges.
    if(r.wheelZooming&&!m&&!active&&!attack&&!ghost)return null;
    const field=r.wheelZooming&&m?m.field:useFieldDetail(r,m?.field);
    const source=this.source(type,field);
    if(!source)return null;
    if(m&&!sameSource(m,source)){
      this.retire(m);this.live.delete(key);m=null;
    }
    if(!m){
      m=this.acquire(type,source,ghost);this.live.set(key,m);
      m.field=source===sources.get(pathFor(type,true));
      r.worldSprites.group.add(m);
    }
    if(m.field&&!m.rigSource)m.geometry=formationDetail(r,m,m.fieldGeometry??=m.geometry);
    if(work)this.working?.add(work);
    const a=m.company;
    const crew=type==='builder'||type==='settler';
    // The one-way drone stays airborne while its control station sits on
    // the apron. The observation unit is ground support, without a socket.
    const parked=plot.district?.item==='airport'&&runwayAircraftSpan(type)&&(!altitude||type==='drone')&&!deck&&
      !attack&&!ghost&&pose.stage!=='move'&&r.riverlands?.runways?.get(plot.id);
    // Size against the actual flight deck, independently of camera distance.
    // The catalogue width is the longer horizontal axis (span or length).
    const cruise=mapSize(type,a,r.zoom);
    const fixedWing=!deck&&!parked&&!ghost&&runwayAircraftSpan(type)&&!m.joints.station0;
    const approach=fixedWing&&(attack||pose.stage==='move'||plot.cityId!=null)&&
      airApproach(this,u,pose,attack,plot,ground,cruise*a.width);
    const size=parked?parked.unit*runwayAircraftSpan(type)/a.width:deck?deck.ship.scale.y*deckAircraftSpan(type)/a.width:
      approach?T.MathUtils.lerp(approach.span/a.width,cruise,approach.ascent):cruise;
    const event=ghost?.kind==='death'?ghost.charge:action==='attack'?attack:null;
    const contact=event?.target&&!r.reduced&&companyCharge(event.actor)&&!opts.transport
      ?encounter(r,u,m,pose,event,ghost,size):null;
    const incoming=!r.reduced&&!attack&&!opts.transport&&r.civilians.incoming.get(u.id);
    if(contact)pose=contact.pose;
    else if(incoming){
      pose={...pose,state:ghost?.kind};
      greetClash(r,pose,incoming);
    }
    const placed=r.world(p.x,p.y,r.surfaceHeight(ground.x,ground.y));
    let x=placed.x-off,z=placed.y;
    if(contact){
      x+=pose.position.x-ground.x;z+=pose.position.y-ground.y;
    }
    // Only an advancing melee winner occupies the casualty's tile.
    // Clear a landing path in the direction of the blow before it arrives.
    const blow=(m.rigSource||a.family==='ride')&&ghost?.kind==='death'&&ghost.received;
    const occupied=blow&&companyCharge(blow.actor)&&r.game.units.some(v=>v.id===blow.actor.id&&v.tile===u.tile);
    if(occupied){
      const src=r.position(r.game.map.tiles[blow.actor.tile]),dst=r.position(r.game.map.tiles[u.tile]);
      let dx=dst.x-src.x;
      const period=r.cameraBounds?.period;
      if(period&&r.game.map.wrapX)dx-=Math.round(dx/period)*period;
      const dz=dst.y-src.y,span=Math.max(.01,Math.hypot(dx,dz));
      const mounted=a.family==='ride';
      const retreat=step(0,mounted?.22:.27,(r.actionTime-ghost.started)/ghost.duration)*size*(mounted?15.55:9.5);
      x+=retreat*dx/span;z+=retreat*dz/span;
    }
    if(parked){
      const center=r.position(plot);
      x=center.x+parked.x;z=center.y+parked.z;
    }else if(approach){
      x=T.MathUtils.lerp(approach.x,x,approach.ascent);
      z=T.MathUtils.lerp(approach.z,z,approach.ascent);
    }
    const shifted=r.tileAtWorld(x,z);
    if(!shifted||shifted.visible===false||shifted.hidden){x=ground.x;z=ground.y;}
    const surface=r.surfaceHeight(x,z);
    let lift=parked?parked.y-surface:(plot.road&&!plot.roadPillaged?.48:.11)+altitude/(.8*r.zoom);
    if(parked&&type==='drone')lift+=altitude/(.8*r.zoom);
    // Screen-space altitude alone can put an approaching plane inside
    // a tower as the player zooms in. Maintain clearance in world space.
    if(fixedWing&&(attack||pose.stage==='move'))lift=Math.max(lift,53);
    if(approach)lift=T.MathUtils.lerp(approach.y-surface,lift,Math.sqrt(approach.ascent));
    const px=size*r.zoom;
    m.visible=true;m.scale.setScalar(size);m.position.set(x+off,surface+lift,z);
    let heading=parked?0:pose.heading;
    if(!contact&&attack?.target&&!r.reduced){
      const dest=r.game.map.tiles[attack.target.tile];
      if(dest&&!dest.hidden&&dest.visible!==false){
        // The hull turns in board space. A screen-space bearing would turn
        // a stationary turret a second time when the player orbits the map.
        const q=r.position(dest),period=r.cameraBounds?.period;
        let dx=q.x-x;
        if(r.game.map.wrapX&&period)dx-=Math.round(dx/period)*period;
        if(Math.hypot(dx,q.y-z)>1)heading=Math.atan2(q.y-z,dx);
      }
    }
    if(approach){
      const delta=heading-approach.heading;
      heading=approach.heading+Math.atan2(Math.sin(delta),Math.cos(delta))*approach.ascent;
    }
    m.rotation.set(0,pi*.5-heading,approach?.circuit&&!r.reduced?-.17*(1-approach.ascent):0);
    const axles=chassis[type];
    if(axles)seatChassis(r,m,x,z,surface,heading,size,axles);
    if(type==='builder'&&action==='work'&&work?.action==='improve'){
      // A restored realtime activity may precede the first journal event.
      const item=work.item??u.activity?.action?.item??plot.improvement;
      if(item==='mine'||item==='quarry'||item==='well')action='work_pick';
    }
    if(type==='settler'&&action==='work'&&!r.reduced){
      const plant=step(.04,.42,phase)-step(.78,1,phase);
      m.rotation.y+=Math.atan2(Math.sin(.34-m.rotation.y),Math.cos(.34-m.rotation.y))*.55*plant;
    }
    if(ghost?.kind==='death'){
      action='death';
      const fall=(r.actionTime-ghost.started)/ghost.duration;
      phase=occupied?step(0,.61,fall):step(0,1,fall);
    }
    else if(hurt&&!attack){action='hurt';phase=step(0,1,(r.actionTime-hurt.started)/hurt.duration);}
    if(ghost){
      const opacity=1-step(.73,1,phase);
      if(m.ghostOpacity)m.ghostOpacity(opacity);
      else m.material.opacity=opacity;
    }
    const rankShadows=projection||r.mapFx?.lighting===1&&r.mapSurfaceLight&&r.zoom>.44&&!window.__noRelight&&!ghost&&!deck&&!opts.transport;
    if(m.operator){
      if(!m.rigSource)m.operator.material.opacity=m.material.opacity;
      plantInterview(m,r,x,z,surface,size,rankShadows?(actor,wx,wz)=>{
        const camera=actor===m.operator;
        r.unitShadows.add(camera?'operator:'+u.id:u.id,wx,wz,false,off,false,
          {kind:'walker',height:size*a.height*(camera?1.05:1)});
      }:null);
    }
    let pivot;
    if(m.clips&&action==='idle'&&pose.stage==='turn'&&!r.reduced){
      const turn=r.unitTurns?.get(u.id)||r.unitJourneys?.get(u.id);
      if(turn){
        pivot=turn;
        action='turn';
        phase=(r.actionTime-turn.started)/Math.max(.00001,turn.turn??turn.duration);
      }
    }
    const stride=a.family==='foot'?(m.rigSource?.stride??6.93):
      a.family==='ride'||a.family==='chariot'?horseStride(m,!!contact):
      a.family==='elephant'?9.1:m.joints.body?titanStride:m.tracks?.stride??8;
    const rest=r.actionTime*.24+u.id*.173;
    // Distant actors cover only a few pixels. Reuse the idle pose between
    // samples while still placing the actor every frame during camera motion.
    const samples=r.zoom<1?36:r.zoom<1.8?56:88;
    const cycle=action==='move'?pose.phase/tau*61/(1.7*stride*size):
      action==='idle'&&(m.field||r.zoom<2.1)?Math.floor(phase*samples)/samples:phase;
    const melee=m.joints.radiance&&action==='attack'&&attack?.actor.ranged===false;
    const crossing=contact&&!ghost?pose.phase*4/(pi*stride*size):null;
    const shot=m.clips&&!m.rigSource&&attack&&!ghost&&action==='attack'&&shotPoints[type];
    if(shot)m.rotation.y-=shot[3]*(step(0,.26,cycle)-step(.68,1,cycle));
    mapPose(m,melee?'strike':action,cycle,pose.weight,r.reduced,crossing,rest,r.actionTime);
    if(deck){
      // Draw in the same world layer as the hull, preserving the independent
      // pick target. Derive pitch, roll and heave from the mirrored hull rig.
      const hull=deck.ship,root=hull.joints.root;
      hull.updateMatrix();root.updateMatrix();
      m.matrix.multiplyMatrices(hull.matrix,root.matrix);
      m.position.set(.24,3.593,deckSocket(deck.stern)).applyMatrix4(m.matrix);
      m.quaternion.copy(hull.quaternion);
      m.rotateZ(root.rotation.z*Math.sign(hull.scale.x));
      x=m.position.x-off;z=m.position.z;
      lift=m.position.y-r.surfaceHeight(x,z);
    }
    // Settle the landing gear in its host's frame and stop the propellers.
    if((parked||deck)&&m.joints.root){
      m.joints.root.position.y=0;
      m.joints.root.rotation.set(0,0,0);
      for(const bone of m.movingParts)if(bone.name.startsWith('prop'))bone.rotation.z=0;
      m.wash?.(true);
      if(m.flightGlow)m.joints.trail.getObjectByName('Flight glow').visible=false;
    }
    if(pivot)pivotFoot(m,pivot,phase);
    const events=m.events?.attack;
    if(events&&attack&&!ghost&&action==='attack'){
      const bone=m.joints[events.weaponTipBone];
      let tip=bone?.localToWorld(m.launchOffset?.clone()??new T.Vector3());
      // Once released, a projectile must not follow the recoiling tube,
      // returning sling or bow. Keep its start in local space across camera pans.
      if(tip&&!contact&&(m.joints.battery||m.joints.shaft_C)){
        if(cycle<events.releasePhase)m.launched=null;
        else if(m.launched===attack)tip=m.localToWorld(m.launchPoint.clone());
        else {m.launched=attack;m.launchPoint=m.worldToLocal(tip.clone());}
      }
      if(tip){
        const point=r.project(tip.x,tip.z,tip.y);
        r.civilians.contacts.set(attack,contact?{...point,events}:{origin:point,events});
      }else if(!contact)r.civilians.contacts.set(attack,{events});
    }
    if(shot){
      const tip=m.localToWorld(new T.Vector3(-shot[0],shot[1],shot[2]));
      const origin=r.project(tip.x,tip.z,tip.y);
      r.civilians.contacts.set(attack,{origin});
    }
    if(contact&&!ghost&&a.family==='ride'){
      r.civilians.contacts.set(attack,riderContact(m,attack,cycle,r,off));
    }else if(contact&&!ghost&&!events?.weaponTipBone){
      if(melee){
        const arm=m.joints['arm-1'];
        const reach=step(.166,.438,cycle)*(1-step(.533,.846,cycle));
        const drop=T.MathUtils.clamp((7.35-contact.rise)/5.04,-.16,.43);
        arm.rotation.x+=drop*reach;
        arm.rotation.z+=.219*reach;
      }
      // Place the flash on the gauntlet, not on a fixed fraction of a tile.
      const tip=melee?m.joints['clutch-1'].localToWorld(new T.Vector3(0,-.863,.392)):
        contact.strike?m.localToWorld(new T.Vector3(-contact.strike[0],contact.strike[1],contact.front)):
        m.localToWorld(new T.Vector3(0,a.family==='fleet'?2.91:5.93,contact.front));
      const point=r.project(tip.x,tip.z,tip.y);
      r.civilians.contacts.set(attack,events?{...point,events}:point);
    }
    if(m.joints.station0){
      for(let i=0;m.joints['station'+i];i++){
        m.joints['station'+i].position.y-=altitude/(.8*r.zoom*size);
      }
    }
    if(m.joints.radiance)projectRadiance(r,m,!ghost&&action==='attack'?attack:null,cycle);
    // Extra ranks are visual members, sharing the leader's single logical pick and badge.
    const escortsAllowed=!u.linkedUnit&&!deck&&!opts.transport;
    // One visible worker per remaining charge, including governor and wonder bonuses.
    const count=type==='builder'?(escortsAllowed?Math.max(0,Math.min(crewSlots.length,(u.charges??3)-1)):0):
      crew&&escortsAllowed?2:type==='missionary'&&escortsAllowed?1:
      opts.formation&&a.family==='foot'&&!m.partner&&!m.operator?(type==='scout'||type==='swordsman'?1:2):
      opts.formation&&a.family==='ride'?1:0;
    const wingSource=count?(r.zoom>=2.8?source:this.source(type,true)):null;
    const escorts=(m.formation??=[]);escorts.length=0;
    if(m.operator)escorts.push(m.operator);
    for(let i=0;i<count&&wingSource;i++){
      const f=i===0?-1:1;
      const sideView=Math.abs(Math.cos(heading))**4;
      const flank=count===1?-9:f*(10.45+sideView);
      const trail=count===1?-8.5:-5.94-(4.25+4.25*f)*sideView;
      const ride=a.family==='ride'?ridingWing(pose,heading,size,cycle,action==='attack'&&!r.reduced):null;
      let dx=ride?ride.x:crew?crewSlots[i][0]:flank*Math.sin(heading)+trail*Math.cos(heading);
      let dz=ride?ride.z:crew?crewSlots[i][1]:-flank*Math.cos(heading)+trail*Math.sin(heading);
      if(opts.frontage&&opts.formation&&!attack&&!ghost)[dx,dz]=streetRank(r.viewAngle,opts.frontage,f,dx,dz);
      const wx=x+dx,wz=z+dz;
      const t=r.tileAtWorld(wx,wz);
      if(!t||t.hidden||t.visible===false||t.terrain==='coast'||t.terrain==='ocean')continue;
      const id=key+':wing'+i;
      let wing=this.live.get(id);
      if(!wing||!sameSource(wing,wingSource)){
        if(wing)this.retire(wing);
        wing=this.acquire(type,wingSource,ghost);
        wing.field=wingSource===sources.get(pathFor(type,true));
        this.live.set(id,wing);
        r.worldSprites.group.add(wing);
      }
      if(wing.field&&!wing.rigSource)wing.geometry=formationDetail(r,wing,wing.fieldGeometry??=wing.geometry);
      wing.visible=true;
      if(wing.ghostOpacity){if(ghost)wing.ghostOpacity(m.material.opacity);}
      else wing.material.opacity=m.material.opacity;
      wing.position.set(wx+off,r.surfaceHeight(wx,wz)+(t.road&&!t.roadPillaged?.474:.093),wz);
      wing.rotation.y=ride?ride.yaw:m.rotation.y+(crew?(i%2?-.32:.38):f*.128)*(1-pose.weight);
      wing.scale.setScalar(size*(i?.971:.938));
      const delay=.274*(i+1);
      const timing=rankPhase(wing,action,cycle,u.id,i,r.reduced);
      const wingStep=ride&&crossing!==null?crossing/.938+delay:crossing;
      mapPose(wing,action,timing,pose.weight,r.reduced,wingStep,rest+delay,r.actionTime);
      if(pivot)pivotFoot(wing,pivot,phase);
      escorts.push(wing);
      if(rankShadows)r.unitShadows.add('rank:'+u.id+':'+i,wx,wz,!!ride,off,false,{kind:'walker',height:wing.scale.y*a.height});
    }
    const sea=a.family==='fleet',air=a.family==='air';
    if(rankShadows&&!deck&&!m.operator)r.unitShadows.add(u.id,x,z,a.family==='ride'||a.family==='elephant',off,a.style==='tracks',
      {kind:air?'air':sea?'sea':'walker',height:air?lift:sea?0:size*a.height,heading,hull:size*a.width*.5,vehicle:a.family!=='ride'&&a.family!=='foot',
        keel:sea,trackLength:axles?size*axles[1]*1.32:0,trackBreadth:axles?size*axles[2]*1.54:0});
    const foot=r.projectGround(x,z),top=r.project(x+off,z,m.position.y+a.height*size).y-.22*a.width*px-(count?5*r.zoom:0);
    if(!ghost&&(active||u.hp<(u.maxHp||100))){
      const rad=axles?a.width*.78*px:13*px;
      r.worldSprites.draw('dynamic','foot:'+u.id,{x,y:z},{x:foot.x-rad,y:foot.y-rad,width:2*rad,height:2*rad},ctx=>{
        if(active){ctx.strokeStyle='#ffe0a0';ctx.lineWidth=1.6;ctx.beginPath();ctx.ellipse(foot.x,foot.y,rad*.79,rad*.48,0,0,tau);ctx.stroke();}
        if(u.hp<(u.maxHp||100)){
          ctx.fillStyle='#472728';ctx.fillRect(foot.x-9*scale,foot.y+6*scale,18*scale,2.6*scale);
          ctx.fillStyle='#bed878';ctx.fillRect(foot.x-9*scale,foot.y+6*scale,18*scale*u.hp/(u.maxHp||100),2.6*scale);
        }
      },{bottom:3});
    }
    // Keep the marker above the terminal even for a low-profile flying wing.
    const badgeTop=parked?foot.y-16.5*parked.unit*r.zoom:top;
    return {mesh:m,foot,px,top,badgeTop,pose,action};
  }
}
