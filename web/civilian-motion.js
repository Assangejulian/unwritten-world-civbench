import * as T from './vendor/three/three.module.js';
import {civilianShape} from './civilian-figure.js';
import {GLTFLoader} from './vendor/three/addons/loaders/GLTFLoader.js';
import {restorePatrol} from './patrol-detail.js';
export {trainStride} from './pack-train.js';
import {moveMount,tieReins,guideX,guideZ,plantedStep} from './pack-train.js';
import {hullWash} from './company-marine.js';
import {sailGalley} from './galley.js';
import {bladeContacts} from './galley-crew.js';
import {clashStep,reaction,hasCharge} from './miniature-combat.js';
import {regaliaPose,forearmGuard} from './field-regalia.js';
import {paintFinish,shadeSeams} from './miniature-finish.js';
import {march,parade} from './infantry.js';
import {measurements,malletSeat,malletTilt} from './figure-tailoring.js';

const shapes=new Map(),tau=2*Math.PI;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const mix=T.MathUtils.lerp;
const ease=(p,a,b)=>T.MathUtils.smoothstep(p,a,b);
const local=(bone,x,y,z)=>v(x,y,z).applyQuaternion(bone.quaternion).add(bone.position);

// Bake MPFB portraits into the party buffers without extra draw calls.
const portraitBuffers=new Map(),pendingPortraits=new Map();
function portraitKey(type,field){
  if(type==='trader')return field?'field':'gallery';
  if(type==='galley'&&!field)return 'sailor';
}
export function preparePortrait(type,field=false){
  const key=portraitKey(type,field);
  if(!key)return;
  if(!pendingPortraits.has(key)){
    const file='/assets/figures/guide/'+key+'.glb';
    pendingPortraits.set(key,new GLTFLoader().loadAsync(file).then(({scene})=>{
      const head=scene.children[0],g=head.geometry;
      const {position,color,skinIndex,_alloy}=g.attributes;
      const bones=head.skeleton.bones.map(b=>b.name);
      if((type==='trader'&&!bones.includes('head'))||!position||!color||!skinIndex||!_alloy||!g.index)
        throw Error('Incomplete '+type+' portrait');
      portraitBuffers.set(key,{vertices:position.array,colors:color.array,joints:skinIndex.array,
        finish:_alloy.array,index:g.index.array,bones});
      head.skeleton.dispose();g.dispose();head.material.dispose();
    }).catch(error=>console.warn('['+type+' portrait fallback]',error)));
  }
  return pendingPortraits.get(key);
}

// Build the first visible parties off the rendering thread. Only geometry
// and bind data are shared. Each actor still gets an independent skeleton.
export async function prepareParties(requested){
  const types=[...requested].filter(type=>!shapes.has(type+':party'));
  if(types.includes('trader'))await preparePortrait('trader',true);
  if(!types.length||typeof Worker==='undefined')return;
  let worker,timeout;
  try{
    worker=new Worker(new URL('./patrol-worker.js',import.meta.url),{type:'module'});
    const parties=await new Promise((resolve,reject)=>{
      worker.onmessage=event=>resolve(event.data);
      worker.onerror=event=>{event.preventDefault();reject(event.error);};
      worker.onmessageerror=reject;
      timeout=setTimeout(reject,5000);
      worker.postMessage({types,guide:types.includes('trader')?portraitBuffers.get('field'):null});
    });
    for(const {type,detail,geometry,...party} of parties){
      const key=type+':party';
      if(!shapes.has(key))shapes.set(key,{...party,geometry:restorePatrol(geometry,detail)});
    }
  }catch{
    // A restricted worker context falls through to civilianFigure's
    // synchronous build using the same carving functions and buffers.
  }finally{
    clearTimeout(timeout);
    worker?.terminate();
  }
}

export function civilianFigure(type,field=false){
  const key=field?type+':party':type;
  const fresh=!shapes.has(key);
  if(fresh)shapes.set(key,civilianShape(type,field,portraitBuffers.get(portraitKey(type,field))));
  const {geometry,names,bindY,members}=shapes.get(key);
  const mesh=new T.SkinnedMesh(geometry,new T.MeshStandardMaterial({
    roughness:.88,vertexColors:true,side:T.DoubleSide,forceSinglePass:true
  }));
  mesh.name=type;
  if(type!=='galley')mesh.material.defines.FIGURE_LAND=1;
  mesh.material.onBeforeCompile=paintFinish;
  const bones=names.map((name,i)=>{
    const bone=new T.Bone();
    bone.name=name;bone.position.y=bindY[i];
    return bone;
  });
  mesh.party=members.map((start,i)=>{
    const root=new T.Group(),balance=new T.Group(),parts=bones.slice(start,members[i+1]);
    const mount=type==='trader'?parts.findIndex(b=>b.name==='barrel'):-1;
    if(mount>=0){
      balance.add(...parts.slice(0,mount));
      root.add(...parts.slice(mount));
    }else balance.add(...parts);
    root.add(balance);mesh.add(root);
    const joints=Object.fromEntries(parts.map(b=>[b.name,b]));
    const cut=measurements(type,i);
    if(cut)joints.coat.userData.cut=cut;
    return {root,balance,joints};
  });
  mesh.bind(new T.Skeleton(bones));
  mesh.joints=mesh.party[0].joints;
  if(type==='galley'){
    const breadths=Array.from({length:25},(_,i)=>1.94*Math.sqrt(1-((i-12)/12)**2));
    mesh.bowWash=hullWash(mesh,{length:8.33,breadths,hull:mesh.joints.hull,blades:bladeContacts(mesh.joints)});
  }
  // The vertices are local to their own joints, so a bind-pose sphere
  // calculated from the raw position buffer would clip raised hands.
  mesh.boundingSphere=new T.Sphere(v(0,5,0),field?21:type==='trader'?19:16);
  mesh.receiveShadow=true;
  animateCivilian(mesh,'idle',0);
  if(fresh&&!field)shadeSeams(mesh);
  return mesh;
}

export function releaseCivilian(mesh){
  mesh.removeFromParent();
  if(mesh.releaseRig)return mesh.releaseRig();
  mesh.skeleton.dispose();
  mesh.material.dispose();
  if(mesh.operator)releaseCivilian(mesh.operator);
}

function segment(b,a,end,axis){
  const delta=end.clone().sub(a);
  b.position.copy(a);
  b.scale.y=delta.length();
  const up=delta.normalize().negate();
  // Floor support can move the joint out of its original bend plane.
  // Re-orthogonalize before converting to a quaternion.
  const forward=v(0,0,0).crossVectors(axis,up).normalize();
  b.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(up.clone().cross(forward),up,forward));
}

// Solve from a planted sole or a grip, not from the shoulder. The pole
// selects which way the knee/elbow folds, including on the recovery beat.
function hinge(upper,lower,start,end,pole,length,support){
  const dir=end.clone().sub(start),reach=dir.length();
  dir.normalize();
  pole.addScaledVector(dir,-pole.dot(dir)).normalize();
  // A soft extension limit keeps the elbow moving through a full reach.
  const bend=length*length-reach*reach*.25-.012;
  const h=Math.sqrt(.012+.5*(bend+Math.hypot(bend,.246)));
  const joint=start.clone().lerp(end,.5).addScaledVector(pole,h);
  if(support)support(joint);
  // Transport a common transverse axis through the bend. Solving the two
  // rotations independently twists the blended elbow when the grip lifts.
  const axis=pole.cross(dir).normalize();
  segment(upper,start,joint,axis);
  segment(lower,joint,end,axis);
}

// A grasp is authored at the centre of the prop. The end of the forearm
// belongs at the heel of the palm, offset from that centre even on the
// recovery beat. Preserve the prop's orientation while the palm rolls.
function graspArm(b,s,socket,pole,guide,roll=0,weight=1,support=null){
  const upper=b['arm'+s],lower=b['wrist'+s],hand=b['hand'+s];
  hinge(upper,lower,socket,hand.position,pole.clone(),1.704);
  const up=v(0,1,0).applyQuaternion(guide);
  const normal=hand.position.clone().sub(lower.position);
  normal.addScaledVector(up,-normal.dot(up));
  // The forearm can pass the prop axis. Retain an authored palm direction
  // there so a vanishing projection cannot flip all five fingers together.
  const hint=v(Math.sin(roll),0,Math.cos(roll)).applyQuaternion(guide);
  normal.addScaledVector(hint,Math.max(1.903,normal.length()*1.236)).normalize();
  const cross=up.clone().cross(normal).normalize();
  const pose=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(cross,up,normal));
  hand.quaternion.slerp(pose,weight);
  const end=hand.position.clone().addScaledVector(normal,-.397*weight);
  if(weight<1){
    const heel=v(-.212,0,-.221).applyQuaternion(hand.quaternion);
    end.addScaledVector(heel,1-weight);
  }
  hinge(upper,lower,socket,end,pole,mix(1.704,1.656,weight),support);
}

// The knuckle and middle joint each drive a short run of the same
// finger surface. A nail rides the last joint, including while scrubbing.
function poseDigits(b,spread){
  if(!b.thumb1)return;
  const palm=b.hand1;
  const pivot=(joint,parent,x,y,z,arc,splay)=>{
    const point=v(x,y,z).multiplyScalar(1.213);
    joint.position.copy(point).applyQuaternion(parent.quaternion).add(parent.position);
    joint.quaternion.copy(parent.quaternion).multiply(new T.Quaternion().setFromEuler(
      new T.Euler(0,arc*spread,splay*spread,'ZYX')));
    joint.position.sub(point.applyQuaternion(joint.quaternion));
  };
  for(let j=0;j<4;j++){
    const proximal=b['knuckle'+j],distal=b['finger'+j],y=.142-.093*j;
    pivot(proximal,palm,.16,y,-.073,1.045-.052*j,.117-.074*j);
    pivot(distal,proximal,.088,y,.108,1.13-.065*j,.024-.014*j);
  }
  pivot(b.thumb1,palm,-.114,.147,-.096,-1.097,-.616);
}

const shoulder=(coat,s)=>local(coat,coat.userData.cut.shoulder*s,2.867,.026);
const hipWidth=.546;
const down=v(0,-1,0);

function drapeSkirt(b,type){
  if(!b.skirt)return;
  b.skirt.position.copy(b.coat.position);
  b.skirt.quaternion.copy(b.coat.quaternion);
  if(type==='builder'||type==='scout'||type==='settler'){
    // The waistband sits on the pelvis. Do not fold it into the raised
    // thigh when the torso bends over the knee.
    b.skirt.quaternion.slerp(new T.Quaternion(),.87*ease(Math.abs(b.coat.rotation.x),.08,.41));
  }
  for(const s of [-1,1]){
    const pleat=b['pleat'+s],thigh=b['thigh'+s];
    const direction=b['calf'+s].position.clone().sub(thigh.position).normalize();
    // Follow the leg's swing but not the roll of its IK bend plane.
    pleat.quaternion.setFromUnitVectors(down,direction);
    pleat.position.set(-s*hipWidth,0,0).applyQuaternion(pleat.quaternion).add(thigh.position);
  }
}

// Times are fractions of one actual work event. Both hands follow the same
// haft through the gather, lift, accelerating downstroke, bite and extraction.
const stroke=[
  // time, grip x/y/z, pitch, body lean, hip drop, sideways roll
  [0,-1.876,4.451,.465,2.542,.022,0,-.116],
  [.14,-.8,4.59,2.06,1.57,.32,.42,.17],
  [.32,-.68,7.03,2.32,.34,.038,.13,.24],
  [.47,-.61,8.61,1.62,-.57,-.188,-.12,.26],
  [.53,-.42,8.31,1.84,-.22,-.093,-.09,.18],
  [.612,-.24,5.94,2.66,1.12,.43,.31,.08],
  [.682,-.18,2.43,2.91,2.08,.981,.83,0],
  [.749,-.18,2.44,2.91,2.08,1.023,.91,0],
  [.87,-.63,3.773,2.37,1.76,.59,.53,.035],
  [1,-1.876,4.451,.465,2.542,.022,0,-.116]
];
function strike(p){
  const j=Math.max(1,stroke.findIndex(row=>row[0]>=p)),a=stroke[j-1],b=stroke[j];
  const f=(p-a[0])/(b[0]-a[0]);
  const u=j===5||j===6||j===7?f:ease(f,0,1);
  return a.map((k,i)=>mix(k,b[i],u));
}

function mattock(b,beat,p,walk,swing,ground){
  const [,x,y,z,pitch,,,roll]=beat||stroke[0];
  const contact=ease(p,.51,.68)-ease(p,.747,.965);
  b.tool.position.set(x,y+walk*.3+contact*(ground+.064),z-walk*swing*.764);
  const carry=(1-walk)*(1-ease(p,0,.154)+ease(p,.923,1));
  b.tool.position.x-=.363*carry;
  b.tool.position.z+=.281*(ease(p,.036,.122)-ease(p,.128,.237))-.317*carry;
  b.tool.position.z+=.093*contact+.148*(ease(p,.746,.783)-ease(p,.784,.85));
  b.tool.rotation.set(pitch-walk*(.606+.141*swing)-.421*carry,-.054*carry,roll-.167*carry,'YXZ');
  const t=(p-.673)/.31;
  for(let j=0;j<6;j++){
    const dirt=b['soil'+j],fly=t>0&&t<1;
    const a=j*2.417,r=(1.71+j*.24)*t;
    dirt.scale.setScalar(fly?1-t:.0001);
    dirt.position.set(fly?r*Math.sin(a):0,fly?ground+(.173+(4+j*.71)*t)*(1-t):.512,fly?4.66+r*Math.cos(a):0);
    dirt.rotation.set(j+t*7,t*8,0);
  }
}

function staff(b,p,walk,swing,lift,kneel,surface,still){
  const raise=ease(p,.06,.24)-ease(p,.24,.42);
  const x=1.998+kneel*.116-.194*still,z=1.923+.304*still+walk*(swing*1.761-.551)+1.826*kneel;
  b.tool.position.set(x,surface(x,z)+.048+raise*1.194+lift*.959,z);
  b.tool.rotation.set(-.035-walk*(.204*swing-.149)-.111*raise+.035*kneel+.004*still,0,-.048*(1-kneel)-.004*still);
  b.pennant.position.copy(local(b.tool,0,7.294,0));
  const spread=ease(p,.393,.583)-ease(p,.831,1);
  b.pennant.rotation.set(0,-.21+Math.sin(p*tau*4)*.146,-1.43*(1-spread));
  b.pennant.scale.set(.129+1.021*spread,.13+.956*spread,1);
}

function readBook(b,open,turn,rest){
  const spine=local(b.coat,-1.747+.95*open,-1.282+open*3.09,
    .967+open*1.428+.51*Math.sin(Math.PI*open));
  spine.addScaledVector(v(-.164,-.062,-.253),rest);
  const angle=1.398-1.126*open;
  for(const s of [-1,1]){
    const cover=b['cover'+s];
    cover.position.copy(spine);
    cover.scale.set(1+.421*(1-open),1,1+.244*(1-open));
    cover.rotation.set(.481*open,.248*(1-open)-.048*rest,s*angle);
  }
  b.page.position.copy(spine);
  b.page.rotation.set(.482,0,mix(angle,Math.PI-angle,turn));
  b.page.scale.setScalar(Math.sin(turn*Math.PI)>.002?1:0);
}

// Resting poses are offsets from the moving skeleton, registered against
// the painted head, belt, palms and planted feet. Fade them with the step.
const portraits={
  builder:{shift:.039,lift:.021,lean:-.014,twist:.096,tilt:-.023,nod:.047,
    stride:-.152,step:-.051,splay:.053},
  settler:{shift:.106,lift:.114,lean:-.021,twist:-.066,tilt:-.024,nod:.024,
    stride:-.124,step:-.052,splay:.097},
  scout:{shift:-.047,lift:.069,lean:.008,twist:.065,tilt:.005,nod:.09,
    stride:0,step:-.016,splay:.146},
  missionary:{shift:-.045,lift:0,lean:.025,twist:-.09,tilt:-.074,nod:-.02,
    stride:-.01,step:-.075,splay:.015}
};
function restingPose(hips,pose,weight){
  if(!pose||!weight)return;
  hips.position.x+=pose.shift*weight;
  hips.position.y+=pose.lift*weight;
  const r=hips.rotation;
  r.set(r.x+pose.lean*weight,r.y+pose.twist*weight,r.z+pose.tilt*weight,'YXZ');
}

function traveller(b,type,action,phase,walk,ground,role,beat,balance){
  const footman=parade[type],club=type==='warrior',polearm=type==='spearman';
  const scout=type==='scout',monk=type==='missionary',rider=type==='horseman',camel=type==='trader';
  const idle=action==='idle',t=phase*tau,swing=Math.sin(t),breath=idle?swing:0;
  const p=action==='work'?phase:0;
  const hold=(a,b,c,d)=>ease(p,a,b)-ease(p,c,d);
  if(footman&&action==='work'){
    beat.brace=hold(.081,.371,.725,.987);
    beat.gather=(club?.634:polearm?.128:.338)*hold(.166,.397,.484,.769);
    beat.sweep=(club?.286:polearm?.686:.143)*hold(.371,.587,.697,.929);
  }
  const {strike,gather,recoil,buckle,fall,sweep,brace}=beat;
  const watch=scout?hold(.015,.162,.768,.995)+(idle&&!role?.896*holdIdle(phase):0):0;
  const crouch=footman?buckle+.226*brace+.113*gather+.156*sweep+.097*strike:
    scout?hold(role?.029:.313,role?.278:.55,.722,.962)+buckle+.155*gather+.346*brace+.184*sweep:0;
  const read=monk?hold(.012,.221,.837,1):0;
  const bless=monk&&!role?hold(.427,.592,.694,.846):0;
  const bow=monk?hold(role?.398:.715,role?.559:.855,.897,1):0;
  const check=camel?hold(.017,.293,.737,.995):0;
  const urge=rider?hold(.01,.325,.621,1)+strike:0;
  const stride=scout?2.039:monk?1.13:footman?polearm?1.498:1.757:1.489;
  const mount=rider||camel?moveMount(b,camel,t,walk,breath,check+urge,ground,beat):null;
  const origin=camel?v(guideX,ground(guideX,guideZ),guideZ):v(0,0,0);
  const slope=walk?T.MathUtils.clamp((ground(origin.x,origin.z+2)-ground(origin.x,origin.z-2))*.25,-.27,.27):0;
  const hips=b.coat;
  const cut=hips.userData.cut;
  const settle=(1-walk)*(1-Math.min(1,buckle+strike+gather+brace+sweep));
  const support=rider&&fall?floorSupport(balance,ground):null;
  const lean=settle*(footman?footman.lean:monk?-.043:scout?.022:rider?.04:camel?.09:0)+(scout?.049:monk?.027:rider?.142:-.008)+.46*crouch+.331*bow+.013*breath+
    (rider?.256+.102*Math.sin(t-.733):scout?.151:monk?.045:.087)*walk+slope*.629+urge*.262+
    (scout?.43:footman?club?.376:polearm?.241:.277:0)*strike-
    .201*gather-.317*recoil+.278*buckle+.166*sweep+.117*brace;
  const bounce=walk*(scout?.389:.209)*(.3-Math.sin(t-.177)**2);
  const foldKnees=(monk||camel)?1.392*buckle:0;
  hips.position.copy(origin).add(v(.093*walk*Math.cos(t)+(footman?.shift??.092)*settle,
    4.887-(footman?footman.drop:scout?.118:.096)*settle-2.15*crouch+bounce+.022*breath-foldKnees,.292*crouch));
  if(rider){
    const slip=role?1:-1;
    hips.position.copy(mount).add(v(-.317*strike+.223*slip*fall,
      .058-.137*settle+walk*(.181-.169*Math.cos(t-.548))-.765*fall,.06*settle+.158*urge+.223*walk+1.101*buckle));
  }
  const twist=(rider?-1:polearm?.509:1)*(.667*gather-.404*strike-.707*sweep+.388*brace);
  hips.rotation.set(lean,-.162*swing*walk+.226*watch-check*.663-.13*read+twist+(footman?footman.twist:scout?-.141:rider?-.359:camel?.108:0)*settle,
    walk*.046*Math.cos(t)+.13*recoil+.178*strike+(rider?(role?1:-1)*.219*fall:(footman?footman.tilt:scout?.044:camel?-.06:.021)*settle),'YXZ');
  const portrait=portraits[type],rest=settle*(1-read)*(1-watch)*(1-Math.min(1,crouch));
  restingPose(hips,portrait,rest);
  b.head.position.copy(local(hips,0,3.789,.139+(footman?.277:scout?.081:rider?.162:0)*settle));
  if(club)b.head.scale.set(1.171,1.124,1.19);
  else if(polearm)b.head.scale.set(1.176,1.145,1.20);
  else if(footman)b.head.scale.set(1.188,1.14,1.214);
  else if(scout)b.head.scale.set(1.214,1.179,1.249);
  else if(monk)b.head.scale.set(1.107,1.084,1.139);
  else b.head.scale.set(1.186,1.145,1.221);
  b.head.rotation.set(lean*.46-.037+(footman?footman.nod:scout?.149:monk?.064:rider?-.052:camel?-.241:0)*settle+.384*read+.181*bow-.504*bless-.131*watch+.359*buckle+.236*beat.slack-
    .049*walk*Math.cos(2*t-.526),
    (footman?club?-.656:polearm?-.491:-.514:scout?-.319:monk?.208:rider?-.423:camel?.157:.047)*settle+.133*breath+.046*swing*walk+watch*(-.233+.438*Math.sin(t+.437))+
    -1.907*check+.246*read-.519*bless-.526*urge,.043*breath,'YXZ');
  if(portrait)b.head.rotation.x+=portrait.nod*rest;
  if(monk||scout)b.head.rotation.y+=(monk?.091:-.068)*rest;
  if(polearm)b.head.rotation.x-=.052*rest;
  b.cape.position.copy(local(hips,0,2.984,-.624));
  b.cape.scale.set(1,1,1);
  if(rider)b.cape.scale.y-=.128*fall;
  if(rider)b.cape.scale.x-=.113*fall;
  b.cape.rotation.set(.137+walk*(rider?.955:.367)+crouch*.366+.057*breath+.14*walk*Math.cos(t-.573)+
    .194*strike+.144*sweep,hips.rotation.y*.718+.148*walk*Math.sin(t-.951)+.123*gather+.138*strike,
    .041*breath+.057*walk*Math.cos(t-.361),'YXZ');
  if(scout){
    b.cape.scale.x+=.103*rest;
    b.cape.scale.y-=.026*crouch;
  }
  if(rider){
    b.cape.rotation.x-=.092*(1-walk)-.068*rest;
    b.cape.scale.x-=.272*sweep;
  }
  if(monk){
    b.cape.rotation.x-=.156*rest;
    b.cape.rotation.z+=.056*rest;
    b.cape.scale.x-=.137*rest;
    b.cape.scale.y+=.028*rest;
  }
  if(b.robe){
    b.robe.position.copy(hips.position);
    b.robe.scale.y=1-foldKnees*.189;
    b.robe.rotation.z=0;
  }
  if(monk){
    readBook(b,read,ease(p,.247,.432)-ease(p,.876,.997),rest);
    // Plant the ferrule before the fingers open. The same spot on the
    // terrain anchors it until the hand has closed around the staff again.
    const planted=role?0:hold(.296,.425,.849,.982);
    const x=mix(2.067+.233*walk+.438*bow+.242*rest,3.126,planted);
    const z=mix(1.423+1.247*walk*swing+.177*rest,1.685,planted);
    b.pilgrim.position.set(x,ground(x,z)+.067*(1-planted)+.493*walk*Math.max(0,Math.cos(t)),z);
    b.pilgrim.rotation.set((.052-.182*walk*swing-.012*rest)*(1-planted),0,
      (.041+.037*bow-.016*rest)*(1-planted));
  }
  if(camel){
    const x=guideX+2.466+.261*check,z=guideZ+.419+1.037*walk*swing+.191*check;
    b.staff.position.set(x,ground(x,z)+.067+.488*walk*Math.max(0,Math.cos(t)),z);
    b.staff.rotation.set(.182-.178*walk*swing-.071*check,0,.082+.017*check);
    b.cape.rotation.x+=.025*rest-.171*walk-.052*rest;
    b.cape.rotation.y+=.016*(1-check);
  }
  if(footman)march(b,type,beat,walk,t,breath);
  for(const s of [-1,1]){
    const shoe=b['shoe'+s],hip=hips.position.clone().add(v(s*hipWidth,0,0));
    const step=Math.max(0,-s*Math.cos(t))*walk;
    const x=origin.x+s*(.593+.234*crouch-.128*walk+((footman?.stance??cut.stance)-.593)*settle);
    const z=origin.z+(footman?.step??0)*settle+((portrait?.step??0)+s*(portrait?.stride??0))*rest+s*(.228+(footman?footman.stride:scout?-.962:camel?1.333:.397)*settle+1.443*crouch-(camel?plantedStep(t):stride*swing)*walk+.993*strike);
    const rock=step*(.129+.516*s*swing)+(s<0?.493*crouch:0);
    const toe=rock>0?.974*rock:-.484*rock;
    shoe.position.set(x,ground(x,z)+.047+Math.max(toe,step*((scout?1.334:.681)+Math.max(0,slope)*2)),z);
    shoe.rotation.set(rock,s*(.171-.153*walk+(footman?.splay??0)*settle+(portrait?.splay??0)*rest),0);
    const rideFlex=rider?Math.min(1,gather+strike+sweep+brace+walk+recoil):0;
    if(rider){
      // Lead the boot forward as the saddle rolls under the rider.
      shoe.position.copy(mount).add(v(s*(2.22+.221*rideFlex+.091*gather-.724*fall),-3.912-.112*rest+.171*walk*Math.cos(t*2-.862)+1.054*fall,
        .283+.225*rest+.254*rideFlex+(.414+s*.816)*fall));
      shoe.rotation.set(.092+.513*fall,s*.159,0);
    }
    hinge(b['thigh'+s],b['calf'+s],hip,local(shoe,0,.477,0),v(s*(rider?(1.17+.377*walk+.508*rideFlex+.58*gather)*(1-fall):.28),0,1),2.225,
      support?knee=>support(knee,.591):null);
    if(b.robe){
      const fold=b['fold'+s];
      fold.rotation.z=0;
      shoe.scale.setScalar(1);
      fold.position.copy(hips.position);
      fold.scale.y=b.robe.scale.y;
      fold.position.z+=.039+.856*(z-origin.z-s*.197*settle)+.09*walk*Math.cos(t-.569);
      if(monk)fold.position.z+=.69*step;
      fold.position.y+=.561*(shoe.position.y-origin.y)-bounce;
    }
    const hand=b['hand'+s],socket=shoulder(hips,s);
    if(footman){
      if(s===1){
        const roll=club?.186-1.24*(gather+strike)-.54*sweep-.46*brace:
          polearm?-.084-.613*strike-.737*sweep:.237-.838*gather-1.217*strike-.374*sweep;
        const turn=action==='attack'?strike+.706*sweep:0;
        const elbow=club?v(.644+.122*turn,-.133+.064*turn,-.753+.11*turn):
          polearm?v(.456+.064*turn,-.043+.156*turn,-.889+.046*turn):v(.122+.315*sweep+.232*turn,.162,-.847);
        if(!club&&!polearm)elbow.lerp(v(.571,-.174,-.824),ease(sweep,.28,1));
        elbow.lerp(v(...footman.elbow),settle);
        graspArm(b,s,socket,elbow,b.emblem.quaternion,roll+turn*(club?.413:polearm?-.214:0));
        if(!polearm){
          b.emblem.quaternion.copy(hand.quaternion);
          b.emblem.rotateY(club?-.632:-.691);
        }
      }
      else graspArm(b,s,socket,polearm?v(-.654,-.637,-.877):v(-.73,-.678,-1),
        b.crest.quaternion,polearm?.091:-.637);
      continue;
    }
    hand.position.copy(local(hips,s*(cut.shoulder+.373),-.331+walk*(scout?1.142:.491),
      .747+(scout?.826*walk:0)+s*1.36*swing*walk));
    if(scout){
      if(s<0){
        hand.position.lerp(local(b.head,-.873,.773,1.136),watch);
        const arc=Math.sin(Math.PI*watch);
        hand.position.z+=.729*arc;
        hand.position.x-=.324*arc+.287;
      }
      else hand.position.lerp(local(hips,2.197,-.118,1.756),crouch);
      if(s>0)hand.position.addScaledVector(v(.318,-.087,-.437),settle);
      if(s>0)hand.position.lerp(local(hips,2.101,1.081,1.46),walk)
        .lerp(local(hips,2.629,3.713,-.408),gather)
        .lerp(local(hips,1.42,2.896,3.016),strike)
        .lerp(local(hips,.714,1.339,2.531),sweep)
        .lerp(local(hips,1.718,2.232,1.31),brace);
      else hand.position.lerp(local(hips,-1.596,1.761,1.543),Math.max(gather,strike,sweep))
        .lerp(local(hips,-1.069,2.596,2.03),brace);
      hand.position.lerp(local(hips,s*(s>0?1.935:1.336),1.582,1.291),.694*recoil);
      if(s>0)hand.position.x+=.21*gather;
    }else if(monk){
      if(s>0){
        hand.position.copy(local(b.pilgrim,0,5.713-.372*bow-.306*rest,0))
          .lerp(local(hips,1.584,4.231,2.826),bless);
        hand.position.z+=.72*Math.sin(bless*Math.PI);
        hand.position.x-=.601*Math.sin(bless*Math.PI);
      }else{
        const page=local(b['cover-1'],-1.296+.657*read,-.354+.13*read,-.433+.093*read-.236*Math.sin(Math.PI*read));
        hand.position.copy(page);
      }
    }else if(rider){
      if(s>0)hand.position.copy(hips.position).add(v(1.251+.178*urge+.253*recoil+.411*sweep,1.484-.304*urge+.072*recoil+.303*sweep+.171*walk,1.825+.279*walk+.223*sweep));
      else hand.position.copy(hips.position).add(v(-2.295,.747+.861*walk,1.992+.271*walk))
        .lerp(local(hips,-2.398,4.56,-.587),gather)
        .lerp(hips.position.clone().add(v(-2.107,2.17,3.563)),strike)
        .lerp(hips.position.clone().add(v(-2.561,.264,2.392)),sweep)
        .lerp(local(hips,-1.667,2.716,1.769),brace);
    }
    else if(camel){
      if(s>0)hand.position.copy(local(b.staff,0,5.884,0));
      else hand.position.copy(hips.position).add(v(-2.833+.289*walk,.729+.379*walk*swing,-1.126+.382*walk*swing))
        .lerp(origin.clone().add(v(-2.771,6.364,-2.157)),check);
    }
    if(rider){
      // Keep the elbow on the outside of the shaft throughout the sweep.
      if(s<0)hand.position.add(v(-.034*strike-.205*gather,-.037*strike+.011*gather,.036*gather));
      // The raised saddle leaves the resting arm lower against the hip.
      hand.position.addScaledVector(s>0?v(-.037,-.229,-.084):v(.033,-.316,.134),rest*(1-urge));
      if(s>0&&sweep){
        const front=v(0,0,1).applyQuaternion(hips.quaternion);
        const distance=hand.position.clone().sub(hips.position).dot(front);
        hand.position.addScaledVector(front,Math.max(0,1.764-distance)*ease(sweep,0,.413));
      }
      hand.position.lerp(local(hips,s*1.119,.718,.989+s*.471),buckle);
    }
    hand.rotation.set(s<0?watch*1.496:0,s*.38,-.17*s+(s<0?watch*1.483-bless*2.781:0),'YZX');
    const pole=v(s*.738,-.67,-1);
    if(scout&&s>0)pole.x+=1.582*recoil;
    if(scout&&s<0)pole.set(-.962,-.158,-.079);
    if(rider&&s<0)pole.set(-.439+.662*strike-.07*gather,-.397-.33*strike-.034*gather,-.864);
    if(camel)pole.set(s>0?1:-.484,-1.215,s>0?-.78:.351);
    if(scout)hand.position.addScaledVector(s>0?v(.123,-.1,-.021):v(.003,-.162,-.026),rest*(1-recoil));
    if(support)support(hand.position,.37);
    if(monk&&s<0)hand.rotation.set(-.196-1.045*read,.478-.514*read,.119*(1-read));
    if(scout&&s>0||rider&&s<0){
      regaliaPose(b,rider,beat,walk,watch);
      if(rider){
        b.crescent.rotation.x+=.024*gather-.007*strike-.074*rest;
        b.crescent.rotation.y+=.138*rest+.031*gather+.089*strike;
        b.crescent.rotation.z+=.051*rest-.186*(1-fall)-.011*strike-.115*gather;
      }else{
        b.crescent.rotation.x+=.042*rest-1.179*recoil;
        b.crescent.rotation.z+=.084*rest;
      }
      if(support){
        // Roll the long silhouette onto the ground as the mount settles.
        const q=b.crescent.quaternion;
        const vertical=v(0,1,0).applyQuaternion(balance.quaternion.clone().invert());
        const axis=v(0,1,0).applyQuaternion(q);
        const flat=axis.clone().addScaledVector(vertical,-vertical.dot(axis)).normalize();
        q.premultiply(new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(axis,flat),ease(fall,0,.782)));
        const dy=axis.set(0,1,0).applyQuaternion(q).dot(vertical);
        support(hand.position,.422+Math.max(dy*4.04,-dy*(rider?6.554:6.036)));
        b.crescent.position.copy(hand.position);
      }
      graspArm(b,s,socket,pole,b.crescent.quaternion,rider?.28+.418*gather-1.163*strike:-.152-.582*strike-.916*sweep,1,
        support?elbow=>support(elbow,.464):null);
    }else if(camel){
      const angle=s>0?b.staff.quaternion:new T.Quaternion().setFromEuler(new T.Euler(.164,-1.587,-.25));
      hand.quaternion.copy(angle);
      graspArm(b,s,socket,pole,angle,s>0?-.326:-.016);
    }else if(monk&&s<0){
      // Draw the wrist back as the covers swing apart over the palm.
      const heel=hand.position.clone().add(v(0,.131,-.238-.187*Math.sin(Math.PI*read)).applyQuaternion(hand.quaternion));
      hinge(b['arm'+s],b['wrist'+s],socket,heel,v(-.764,-.757,-.813),1.68);
    }else if(monk&&s>0){
      const fingers=v(.288,.593,.752).normalize();
      const across=v(0,1,0).cross(fingers).normalize();
      hand.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(fingers,across,fingers.clone().cross(across)));
      pole.x-=1.321*bow;
      graspArm(b,s,socket,pole,b.pilgrim.quaternion,-.233,1-bless);
    }
    else hinge(b['arm'+s],b['wrist'+s],socket,hand.position,pole,1.704,
      support?elbow=>support(elbow,.464):null);
  }
  if(scout){
    b.crescent.quaternion.copy(b.hand1.quaternion);
    b.crescent.rotateY(.806);
    forearmGuard(b,beat,walk,watch);
  }
  if(monk)poseDigits(b,ease(bless,.036,.829));
  if(mount)tieReins(b,camel);
}

function holdIdle(phase){
  const f=phase-Math.floor(phase);
  return ease(f,.112,.341)-ease(f,.631,.915);
}

// Constrain joints in the same ground coordinates as planted feet, even
// when the character's local axes have rolled through a quarter turn.
function floorSupport(balance,ground){
  const inverse=balance.quaternion.clone().invert();
  return (point,clearance)=>{
    const p=point.clone().applyQuaternion(balance.quaternion).add(balance.position);
    const dy=ground(p.x,p.z)+clearance-p.y;
    if(dy>0)point.add(v(0,dy,0).applyQuaternion(inverse));
  };
}

// Roll about the pelvis, not the origin of the stand. Feet and the
// supporting palm are solved back into the tilted member's local space.
function collapse(member,type,beat,ground,side){
  const {joints:b,balance}=member,hip=b.coat.position,cart=type==='trader';
  const {recoil,stumble,buckle,catch:brace,fall,settle,slack}=beat;
  const x=cart?guideX:0,z=cart?guideZ:0;
  const back=cart?-1:1;
  const tilt=side*(.091*recoil+.139*buckle+1.352*fall-.077*settle);
  balance.rotation.set(-.123*recoil,cart?-1.246*fall:.15*side*fall,tilt,'YZX');
  const at=(dx,y,dz)=>v(x+dx,y+ground(x+dx,z+dz),z+dz);
  const depth=1.532+1.61*(b.coat.userData.cut.chest-1)+(type==='builder'?.399:type==='settler'?.121:type==='scout'?.369:type==='missionary'?.481:cart?.272:type==='swordsman'?.197:b.crest?.151:0);
  const pelvis=at(-side*(.156*stumble+.383*brace+.939*fall),
    mix(hip.y-ground(x,z)-.197*brace,depth-.046*slack+.078*settle,fall),
    hip.z-z-.459*stumble+.177*brace+.391*fall);
  balance.position.copy(pelvis).sub(hip.clone().applyQuaternion(balance.quaternion));
  const inverse=balance.quaternion.clone().invert();
  const unroll=p=>p.sub(balance.position).applyQuaternion(inverse);
  const lay=(bone,end,rotation,f)=>{
    if(!f)return;
    bone.position.lerp(unroll(end),f);
    // The moving torso can carry the grip through a half-turn. Keep the
    // authored quaternion sign throughout the drop, even when scrubbing.
    const q=bone.quaternion,target=inverse.clone().multiply(new T.Quaternion().setFromEuler(rotation));
    q.set(mix(q.x,target.x,f),mix(q.y,target.y,f),mix(q.z,target.z,f),mix(q.w,target.w,f)).normalize();
  };
  const support=floorSupport(balance,ground);
  const lift=(bone,clearance)=>support(bone.position,clearance);
  b.head.rotateX(.271*brace+.204*slack);
  b.head.position.x-=side*.706*fall;
  b.head.rotateY(side*(.282*stumble-.241*fall));
  if(b.pack)b.pack.rotateX(.328*brace-.134*settle);
  if(b.cape){
    b.cape.rotateX(.371*brace+.213*settle);
    if(type==='scout'||type==='missionary'||cart){
      const fold=ease(buckle,.32,1)*(1-ease(fall,.49,1));
      b.cape.scale.y-=(cart?.481:.276)*fold;
      b.cape.scale.x-=(cart?.524:.326)*fold;
      if(cart){
        b.cape.scale.x-=.213*fall;
        b.cape.scale.z-=.233*fall;
      }
    }
    // Let the hem fan out behind the shoulder instead of rolling the
    // whole strip edge-first into the floor with the torso.
    b.cape.rotateZ(.164*side*fall);
    const flat=new T.Euler(-Math.PI/2,side*(Math.PI/2+.269)+(cart?-1.246:.15*side),0,'YXZ');
    b.cape.quaternion.slerp(inverse.clone().multiply(new T.Quaternion().setFromEuler(flat)),ease(fall,.219,1));
  }
  if(b.robe)for(const part of [b.robe,b['fold-1'],b.fold1]){
    part.scale.y=1-(b.pilgrim?.578:.551)*buckle+(b.pilgrim?.529:.507)*slack;
    part.rotation.z=.226*side*fall;
  }
  for(const s of [-1,1]){
    const planted=s===side;
    const shoe=b['shoe'+s],hand=b['hand'+s];
    const foot=at(s*(.568+.373*buckle),.046+.335*stumble*(planted?0:1),
      s*.239+(planted?.98:-1.842)*buckle-.732*stumble);
    foot.lerp(at(side*(planted?2.553:1.841),planted?.314:.528,planted?-.584:-2.089),fall);
    if(!b.robe){
      shoe.position.copy(unroll(foot));
      shoe.rotation.set(planted?.054:1.041*buckle,s*.138,0);
      shoe.quaternion.premultiply(inverse).slerp(new T.Quaternion().setFromEuler(
        new T.Euler(.913,.273*s,-.447*side)),fall);
      lift(shoe,buckle*mix(planted?.127:1.022,.637,fall)+.128*Math.sin(fall*Math.PI));
      hinge(b['thigh'+s],b['calf'+s],hip.clone().add(v(s*hipWidth,0,0)),
        local(shoe,0,.477,0),v(s*.3,planted?0:.395*buckle*(1-fall),1),2.225,
        knee=>support(knee,.526+.219*fall));
    }else{
      shoe.position.lerp(local(b.robe,s*.48,-3.201,.11),buckle);
      shoe.scale.setScalar(1-.98*ease(buckle,.29,.97));
      lift(shoe,Math.max(.147*buckle,.105*recoil));
      b['calf'+s].scale.y*=1-(cart?.511:.43)*buckle;
    }
    const reach=planted?brace:.37*brace;
    const palm=at(-side*(planted?2.573:1.423),planted?.364:1.565,planted?1.58:1.93);
    hand.position.lerp(unroll(palm),reach);
    hand.position.lerp(unroll(at(-side*(planted?4.519:2.661),planted?.306:.481,
      back*(planted?2.806:2.223))),fall);
    lift(hand,(b.pilgrim?.591:b.mallet?.523:s<0&&(b.crescent||b.robe)?.523:b.crest?.494:type==='settler'?.485:.389)*buckle);
    const pole=v(s*.69,-.824,-.756).lerp(v(.856*side,-.48,-.788),fall);
    hinge(b['arm'+s],b['wrist'+s],shoulder(b.coat,s),hand.position,pole,1.704);
  }
  if(b.crescent){
    b.crescent.position.copy(b.hand1.position);
    lay(b.crescent,at(-1.898,.25,2.77),new T.Euler(0,-.377,1.562,'YXZ'),fall);
    lay(b.roundel,at(-3.867*side,.282,.164),new T.Euler(0,.4,-1.564,'YXZ'),fall);
    const disc=v(1,0,0).applyQuaternion(b.roundel.quaternion).applyQuaternion(balance.quaternion);
    lift(b.roundel,1.072*Math.hypot(disc.x,disc.z)+.115);
    const blade=v(0,1,0).applyQuaternion(b.crescent.quaternion).applyQuaternion(balance.quaternion);
    const across=v(0,0,1).applyQuaternion(b.crescent.quaternion).applyQuaternion(balance.quaternion);
    lift(b.crescent,Math.max(.349+Math.max(blade.y*.754,-blade.y*2.967),
      .254+Math.abs(across.y)*.617-blade.y*.401));
  }
  if(b.emblem){
    const drop=ease(buckle,.53,1)*.36+.64*fall;
    b.emblem.position.copy(b.hand1.position);
    lay(b.emblem,at(-1.467,.258,3.174),new T.Euler(0,-.447,1.571,'YXZ'),drop);
    const frame=balance.quaternion.clone().multiply(b.emblem.quaternion);
    const up=v(0,1,0).applyQuaternion(frame),across=v(0,0,1).applyQuaternion(frame);
    const pole=type==='spearman',club=type==='warrior';
    const edges=pole?.195:club?.152+.596*Math.abs(across.y)-.269*up.y:
      .169+.766*Math.abs(across.y)-.378*up.y;
    lift(b.emblem,Math.max(edges,(club?.486:.258)+
      Math.max(up.y*(pole?5.417:.762),-up.y*(pole?6.104:club?4.237:4.76))));
    lay(b.crest,at(-3.664*side,.212,-.787),new T.Euler(0,.34,-1.571,'YXZ'),fall);
    const disc=v(1,0,0).applyQuaternion(b.crest.quaternion).applyQuaternion(balance.quaternion);
    lift(b.crest,(club?2.242:pole?2.558:3.005)*Math.hypot(disc.x,disc.z)+.571);
  }
  if(b.pilgrim){
    // Fold the covers together and set the book down beside its owner.
    const opening=ease(fall,.077,.931);
    for(const s of [-1,1]){
      const cover=b['cover'+s];
      lay(cover,at(-side*2.791,.233,2.726),new T.Euler(0,-.471,s<0?0:Math.PI,'YXZ'),opening);
      const q=balance.quaternion.clone().multiply(cover.quaternion);
      const edge=v(s*1.004*cover.scale.x,0,0).applyQuaternion(q);
      const width=v(0,0,.689*cover.scale.z).applyQuaternion(q);
      lift(cover,.186+Math.abs(width.y)+Math.max(0,-edge.y));
    }
    b.page.position.copy(b['cover-1'].position);
    lay(b.pilgrim,at(-side*.899,.431,1.662),new T.Euler(0,.089,side*1.571,'YXZ'),fall);
    const end=v(0,7.773,0).applyQuaternion(b.pilgrim.quaternion).applyQuaternion(balance.quaternion);
    lift(b.pilgrim,Math.max(.17,.373-end.y));
  }
  if(b.staff){
    lay(b.staff,at(-side*1.172,.426,1.684),new T.Euler(0,.136,side*1.571,'YXZ'),fall);
    const end=v(0,6.853,0).applyQuaternion(b.staff.quaternion).applyQuaternion(balance.quaternion);
    lift(b.staff,Math.max(.134,.257-end.y));
  }
  if(b.tool){
    const builder=type==='builder';
    if(b.mallet){
      b.mallet.position.copy(b.hand1.position);
      lay(b.mallet,at(-side*3.621,.331,1.709),new T.Euler(0,.117,-side*1.56,'YXZ'),fall);
      const vertical=v(0,1,0).applyQuaternion(b.mallet.quaternion).applyQuaternion(balance.quaternion);
      const cross=v(0,0,1).applyQuaternion(b.mallet.quaternion).applyQuaternion(balance.quaternion);
      lift(b.mallet,Math.max(.163+.528*vertical.y,.281-1.069*vertical.y+.459*Math.abs(cross.y)));
    }
    lay(b.tool,at(-side*.889,.181,2.746),new T.Euler(0,-.408,side*1.571,'YXZ'),fall);
    let clearance=builder?.259:.343;
    for(const pt of builder?[[0,3.234,0],[0,-.886,0],[0,2.77,-1.236],[0,2.77,1.236]]:[[0,7.823,0]]){
      clearance=Math.max(clearance,.182-v(...pt).applyQuaternion(b.tool.quaternion).applyQuaternion(balance.quaternion).y);
    }
    lift(b.tool,clearance);
    if(b.pennant)b.pennant.position.copy(local(b.tool,0,7.294,0));
    if(!builder)b['hand-1'].rotateX(.79*brace);
  }
}

export function animateCivilian(mesh,action,phase,weight=1,terrain=null,role=0,pose=null){
  const {balance,joints}=mesh.party[role],type=mesh.name,sea=type==='galley';
  if(action==='attack'&&!hasCharge(type))action='idle';
  const delay=action==='death'?role*.105:action==='hurt'?role*.06:0;
  const p=delay?T.MathUtils.clamp((phase-delay)/(1-delay),0,1):phase;
  const beat=reaction(action,p,role,pose);
  const {recoil,buckle,fall,settle}=beat;
  const side=role%2===0?1:-1;
  const rider=type==='horseman',cart=type==='trader';
  const tilt=.096*recoil+(rider?.149*buckle+1.361*fall-.09*settle:0);
  balance.rotation.set(sea?0:-.073*recoil,0,sea?0:side*tilt);
  balance.position.set(0,rider?.312*buckle+.376*recoil+1.681*(fall+.166*settle):0,0);
  if(action==='attack'){
    const step=clashStep(type,p,pose?.advance);
    // Use a shorter cadence for the condensed journal clip. Foot parties
    // face the encounter on the return, so reverse their stride as well.
    const cycles=Math.min(sea?3.5:rider?1.787:3.42,(pose?.clipSeconds??1.84)*1.861);
    phase=(sea||rider?step.distance:step.progress)*cycles+role*.287;
    weight=step.weight;
  }
  poseCivilian(mesh,action,phase,weight,terrain,role,beat);
  if(action==='hurt'&&!rider&&!sea){
    // Rotate around the planted boot, including the outer edge of the sole.
    for(const s of [-1,1]){
      const shoe=joints['shoe'+s],rest=shoe.position.y;
      for(const x of [-.337,.337])for(const z of [-.456,.921]){
        const toe=local(shoe,x,0,z).applyQuaternion(balance.quaternion);
        balance.position.y=Math.max(balance.position.y,rest-toe.y-.017);
      }
    }
  }
  if(action==='death'&&!rider&&!sea)collapse(mesh.party[role],type,beat,terrain||(()=>0),side);
  if(type==='builder'){
    const release=action==='work'?ease(p,.038,.102)-ease(p,.111,.197)+ease(p,.841,.916)-ease(p,.918,.993):0;
    poseDigits(joints,.523*release+.412*fall);
  }
  if(type==='missionary'&&action==='death')poseDigits(joints,fall*.773);
  if(joints.lids){
    const {head,lids}=joints;
    const close=Math.max(beat.slack,action==='idle'?ease(Math.cos(tau*(p-.537-.174*role)),.957,.998):0);
    lids.position.copy(local(head,0,.502*head.scale.y,0));
    lids.quaternion.copy(head.quaternion);
    lids.scale.copy(head.scale);
    const focus=type==='scout'||type==='warrior'||type==='swordsman';
    lids.scale.y*=(1-.939*close)*(1-.42*recoil-(focus?.13:.055)*beat.strike);
    if(joints.irisL){
      // Move the eyes before the head turns, then settle on the work.
      const working=action==='work'?ease(p,.056,.223)-ease(p,.716,.963):0;
      const lead=ease(p,.098,.148)-ease(p,.316,.383)-.67*(ease(p,.568,.621)-ease(p,.78,.847));
      const scan=action==='idle'?lead:action==='move'?.46*Math.sin(tau*p+.471):0;
      const shift=(.011*scan+.006*beat.gather)*(1-close);
      const down=working*(type==='scout'?-.003:.006);
      for(const s of [-1,1]){
        const iris=s<0?joints.irisL:joints.irisR;
        iris.quaternion.copy(lids.quaternion);
        iris.scale.copy(lids.scale);
        iris.position.copy(local(lids,shift*lids.scale.x,-down*lids.scale.y,
          (.001-.34*s*shift)*lids.scale.z));
      }
    }
  }
  // The cloth over the shoulder compresses against the ground. Only
  // the outside edge carries this weight. Collar and chest stay put.
  if(joints.shawl){
    const {shawl,coat}=joints;
    shawl.position.copy(coat.position);
    shawl.quaternion.copy(coat.quaternion);
    shawl.scale.set(1-.284*fall,1-.046*fall,1-.106*fall);
  }
  drapeSkirt(joints,type);
  if(type==='builder'||type==='settler'||type==='spearman'){
    // The outer pleat flattens when the hip rolls onto its side. Compress
    // the cloth alone, keeping feet and shoulders on the existing contact arc.
    const flat=ease(fall,.111,.841)*(type==='settler'?.241:type==='builder'?.076:.112);
    for(const side of [-1,1])joints['pleat'+side].scale.x=1-flat;
  }
  if(rider){
    for(const bone of [joints.skirt,joints['pleat1'],joints['pleat-1']]){
      bone.scale.x=1-.471*fall;
      bone.scale.y=1-.134*fall;
    }
  }
  if(cart)for(const key of ['trace-1','trace1']){
    const line=mesh.joints[key];line.scale.x=line.scale.z=1-buckle;
  }
  if(cart)for(const s of [-1,1])for(let i=0;i<2;i++)
    for(const prefix of ['','mate_']){
      const line=mesh.joints[prefix+'line'+s+':'+i];
      line.scale.x=line.scale.z=1-buckle;
    }
}

function poseCivilian(mesh,action,phase,weight,terrain,role,reaction){
  const b=mesh.party[role].joints,builder=mesh.name==='builder',doing=action==='work';
  const walk=action==='move'||action==='attack'?weight:0,p=doing?T.MathUtils.clamp(phase,0,1):0;
  const t=phase*tau,swing=Math.sin(t),breath=action==='idle'?swing:0;
  const kneel=builder||role?0:ease(p,.066,.456)-ease(p,.735,.988);
  const rest=builder||!role?0:ease(p,.043,.395)-ease(p,.797,1);
  const set=builder?ease(p,.02,.297)-ease(p,.788,.998):kneel;
  const beat=builder&&doing?strike(p):null;
  const lift=s=>Math.max(0,s*Math.cos(t))*walk;
  const offset=terrain||(()=>0);
  if(mesh.name==='galley'){
    sailGalley(b,t,walk,p,reaction);
    return mesh.bowWash(phase,walk,reaction.fall);
  }
  if(!builder&&mesh.name!=='settler')return traveller(b,mesh.name,action,phase,walk,offset,role,reaction,mesh.party[role].balance);
  // Coat and pelvis are one piece. Keep its pivot over the feet and let
  // the authored swing and kneel take over as the resting stance releases.
  const lean=(beat?beat[5]:builder?.043:.069+.367*kneel+.101*rest)+(.037+.012*Math.cos(2*t-.42))*walk+.012*breath+
    .477*reaction.buckle-.247*reaction.recoil;
  const drop=beat?beat[6]*1.24:2.174*kneel+.302*rest+1.936*reaction.buckle;
  const hips=b.coat,cut=hips.userData.cut;
  const settle=(1-walk)*(1-set)*(1-reaction.buckle);
  hips.position.set(.101*walk*Math.cos(t)-.157*set-.093*settle,
    4.887-.092*settle-drop-.263*walk*swing*swing+.022*breath,.142*set);
  hips.rotation.set(lean,-.193*walk*swing+.153*set*(builder?1:-1),
    .073*walk*Math.cos(t)+(builder?.035:-.038)*breath,'YXZ');
  const portrait=portraits[mesh.name],still=role?0:settle;
  restingPose(hips,portrait,still);
  b.head.position.copy(local(hips,0,3.793-(builder?.044:.022)*still,.125+(builder?.077:.122)*still));
  if(builder)b.head.scale.set(1.253,1.188,1.246);
  else b.head.scale.set(1.241,1.183,1.223);
  b.head.rotation.set(lean*.61-.082-.032*breath+.109*rest+portrait.nod*still,
    .342*settle+(builder?.214:-.128)*still+.084*breath+.076*swing*walk-.127*set+(role===1?.528:-.29)*rest,.024*breath);
  if(builder){
    mattock(b,beat,p,walk,swing,doing?offset(-.18,4.72):0);
    b.tool.position.x-=.085*walk;
    b.tool.position.addScaledVector(v(.226,-.319,.046),still);
    // Clear the hem on both transitions between rest and the two-hand hold.
    const draw=ease(p,.011,.063)-ease(p,.151,.244)+ease(p,.796,.903)-ease(p,.965,1);
    b.tool.position.addScaledVector(v(-.783,.057,.691),draw);
    const r=b.tool.rotation;
    r.set(r.x-.113*still,r.y-.19*still,r.z+.207*still,'YXZ');
    b.tool.rotateY(-.783*still);
  }else{
    b.pack.position.copy(local(hips,0,1.997+.132*walk*Math.cos(2*t-1.047),-1.677));
    b.pack.rotation.set(lean-.077+.069*walk*Math.sin(2*t-.82),
      -.159*Math.sin(t-.456)*walk,.108*walk*Math.sin(t-.968));
    b.pack.scale.setScalar(role===2?1.054:role?.963:1.051);
    if(!role){
      staff(b,p,walk,swing,lift(1),kneel,offset,still);
      b.pack.position.addScaledVector(v(0,-.322,-.087),still);
      b.pack.rotation.z-=.038*still;
      b.pack.scale.multiplyScalar(1+.072*still);
    }
  }
  for(const s of [-1,1]){
    const shoe=b['shoe'+s],hip=hips.position.clone().add(v(s*hipWidth,0,0));
    const x=s*(.591+.221*set-.126*walk+(cut.stance-.591)*settle);
    const z=(portrait.step+s*portrait.stride)*still+s*(.243+.714*settle+(builder?.736:1.857)*set-1.566*walk*swing);
    const step=lift(-s);
    const pitch=step*(.162+.369*s*swing)+(s<0?.604*kneel:0);
    shoe.position.set(x,offset(x,z)+.046+Math.max(step*.803,.963*Math.sin(pitch)),z);
    shoe.rotation.set(pitch,s*(.161-.14*walk+portrait.splay*still),0);
    hinge(b['thigh'+s],b['calf'+s],hip,local(shoe,0,.477,0),v(s*.28,0,1),2.225);

    const hand=b['hand'+s];
    const free=v(s*(cut.shoulder+.739),4.614-drop*.52+Math.abs(swing)*.278*walk,
      .731+s*1.213*swing*walk+.076*breath);
    if(!role&&s<0&&!builder){
      free.y-=.231*settle;
      free.z+=.132+.439*kneel;
      free.x+=.172*settle;
    }
    free.addScaledVector(builder?v(-.159,-.316,-.031):v(-.068,-.017,-.153),still);
    if(!builder&&s<0)free.x-=.074*walk;
    const grasp=builder?ease(p,.108,.221)-ease(p,.813,.916):0;
    const rack=builder?ease(p,.014,.067)-ease(p,.948,.991):0;
    const release=builder?ease(p,.064,.125)-ease(p,.889,.945):0;
    if(builder){
      if(s>0&&b.mallet){
        const loop=malletSeat.clone().applyQuaternion(hips.quaternion).add(hips.position);
        free.x+=.099+.398*walk+.408*(ease(p,0,.015)-ease(p,.985,1));free.y-=.173*settle;free.z-=.066;
        free.y+=.792*(ease(p,0,.015)-ease(p,.985,1));
        b.mallet.position.copy(free).lerp(loop,rack);
        b.mallet.position.x+=.551*Math.sin(Math.PI*rack);
        b.mallet.rotation.set(.139-.073*walk*swing,.14,.519,'YXZ');
        const hook=hips.quaternion.clone().multiply(malletTilt);
        b.mallet.quaternion.slerp(hook,rack);
        b.mallet.rotateX(Math.PI);
        free.copy(b.mallet.position);
        free.y+=.481*release+.935*Math.sin(Math.PI*grasp);
        free.z+=1.327*release+.816*Math.sin(Math.PI*grasp);
        free.x+=.32*release+.32*Math.sin(Math.PI*release);
      }
      hand.position.copy(s<0?local(b.tool,0,0,0):free.lerp(local(b.tool,0,1.082,0),grasp));
    }else if(role){
      const hold=role===1?s<0:s>0;
      hand.position.copy(hold?local(hips,.802*s,2.037,.801):free);
    }else{
      hand.position.copy(s>0?local(b.tool,0,5.693-kneel*1.739+.427*still,0):
        free.lerp(v(-.62,2.94,2.566),kneel));
    }
    hand.rotation.set(builder&&s<0?b.tool.rotation.x-.188:0,s*.38,-.17*s);
    const socket=shoulder(hips,s),pole=v(s*.738,-.67,-1);
    if(!builder&&!role&&s>0)pole.lerp(v(.031,-1.055,-.521),still);
    if(builder&&s>0&&b.mallet&&release<1){
      const frame=b.mallet.quaternion.clone().multiply(new T.Quaternion(1,0,0,0));
      graspArm(b,s,socket,pole,frame,-.053,1-release);
    }else if(builder&&s>0&&grasp>0){
      pole.lerp(v(.703,-.527,-.477),grasp);
      pole.x+=.786*Math.sin(Math.PI*grasp);
      graspArm(b,s,socket,pole,b.tool.quaternion,-.73,grasp);
    }else if(builder&&s<0)graspArm(b,s,socket,pole,b.tool.quaternion,-.378*walk+.873*grasp);
    else if(!builder&&!role&&s>0)graspArm(b,s,socket,pole,b.tool.quaternion);
    else hinge(b['arm'+s],b['wrist'+s],socket,hand.position,pole,1.704);
  }
}
