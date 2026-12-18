// Battery components share the game's immutable R5.3 skins and clips. Each
// cast gets its own pose channels, IK and material state, including ghosts.
import * as T from './vendor/three/three.module.js';
import {castRig} from './figure-rig.js';
import {poseLocal} from './figure-clips.js';

const crews={
  cannon:['pikeandshot','musket'],
  bombard:['pikeman','janissary'],
  artillery:['militaryengineer','rifleman'],
  catapult:['builder','skirmisher'],
  trebuchet:['builder','crossbow']
};
const TAU=Math.PI*2,step=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const cropped=new WeakMap();
let ignition;

// The battle layer owns projectiles and map effects. The gallery has no
// battle layer, so give it one short, depth-tested flash at the rigged lip.
function primer(mesh){
  if(!ignition){
    const n=96,pixels=new Uint8Array(4*n*n);
    for(let i=0;i<n*n;i++){
      const x=(i%n+.5)/n*2-1,y=(Math.floor(i/n)+.5)/n*2-1;
      const q=Math.atan2(y,x);
      const r=Math.hypot(x,y);
      const spark=(.37+.63*Math.pow(.5+.5*Math.cos(9*q+.7*Math.sin(4*q)),7));
      const energy=(1-step(r,.04,.96))**3+.53*(1-step(r,0,spark))**2;
      pixels.set([255,Math.max(65,255-555*r),Math.max(8,224-870*r),Math.min(255,energy*282)],i*4);
    }
    ignition=new T.DataTexture(pixels,n,n);
    ignition.magFilter=T.LinearFilter;ignition.needsUpdate=true;
  }
  const flash=new T.Sprite(new T.SpriteMaterial({map:ignition,blending:T.AdditiveBlending,
    depthWrite:false,transparent:true,toneMapped:false}));
  flash.position.z=.38;
  flash.visible=false;
  mesh.material.addEventListener('dispose',()=>flash.material.dispose());
  (mesh.joints.bore||mesh.joints.rackLift).add(flash);
  if(mesh.launchOffset)flash.position.copy(mesh.launchOffset);
  mesh.flash=flash;
}

// Remove carried weapons only. Reindex all attributes and any morph deltas
// so exact gallery framing cannot include invisible spear and bow vertices.
function unarmed(part){
  const original=part.geometry;
  if(cropped.has(original))return cropped.get(original);
  const {skinIndex:ids,skinWeight:weights}=original.attributes;
  const prop=part.skeleton.bones.map(b=>/^(socket|tip)_/.test(b.name));
  const map=new Int32Array(ids.count).fill(-1),keep=[],index=[];
  for(let i=0;i<ids.count;i++){
    let owned=0;
    for(let k=0;k<4;k++)if(prop[ids.getComponent(i,k)])owned+=weights.getComponent(i,k);
    if(owned<.5){map[i]=keep.length;keep.push(i);}
  }
  const tri=original.index.array;
  for(let i=0;i<tri.length;i+=3){
    const a=map[tri[i]],b=map[tri[i+1]],c=map[tri[i+2]];
    if(a>=0&&b>=0&&c>=0)index.push(a,b,c);
  }
  if(!index.length||index.length===tri.length)throw Error('Unrecognized battery uniform '+part.name);
  const geom=new T.BufferGeometry();
  const compact=attr=>{
    const n=attr.itemSize,result=new attr.array.constructor(n*keep.length);
    const raw=attr.array,stride=attr.data?.stride??n,offset=attr.offset??0;
    for(let i=0;i<keep.length;i++)
      for(let k=0;k<n;k++)result[n*i+k]=raw[keep[i]*stride+offset+k];
    const out=new T.BufferAttribute(result,n,attr.normalized);
    out.name=attr.name;
    return out;
  };
  geom.setIndex(index);
  for(const [name,a] of Object.entries(original.attributes))geom.setAttribute(name,compact(a));
  geom.morphTargetsRelative=original.morphTargetsRelative;
  for(const [name,attrs] of Object.entries(original.morphAttributes))geom.morphAttributes[name]=attrs.map(compact);
  geom.computeBoundingBox();
  cropped.set(original,geom);
  return geom;
}

export async function loadGunners(type,source,field,load){
  const roles=crews[type];
  if(!roles||!source.skeleton.getBoneByName('battery'))return source;
  try{
    source.gunCrew=await Promise.all(roles.map(async role=>{
      const rig=await load(role,field);
      if(!rig.schemaVersion)throw Error('Missing battery uniform '+role);
      return {role,rig,geometries:rig.parts.map(unarmed)};
    }));
  }catch(err){
    // The carriage remains usable during an interrupted asset update.
    console.warn('[battery crew]',err);
  }
  return source;
}

export function castGunners(mesh,source,sky){
  if(!mesh.joints.battery)return;
  mesh.events={attack:{releasePhase:release,weaponTipBone:mesh.joints.bore?'bore':mesh.joints.stone?'stone':'rackLift'}};
  if(mesh.joints.rackLift)mesh.launchOffset=v(1.43,1.477,5.68);
  if(!sky&&(mesh.joints.bore||mesh.joints.rackLift))primer(mesh);
  // Fit the action envelope once when the operator changes gallery clips.
  const tall=!!mesh.joints.sling,siege=!!mesh.joints.armature;
  const bounds={};
  if(siege){
    bounds.attack=[-4.9,0,-7.1,4.9,tall?13.25:12.84,7.5];
    bounds.work=[-4.9,0,-7.1,4.9,tall?8.41:7.52,7.5];
  }else if(mesh.joints.rackLift){
    bounds.attack=[-3,0,-4.85,3,8.23,4.85];
    bounds.work=[-3,0,-4.85,3,7.5,4.85];
  }
  if(!mesh.joints.rackLift)bounds.death=[-8.1,0,-7.1,8.1,5.45,7.5];
  mesh.swing={bounds};
  if(!source.gunCrew)return;
  const gunners=mesh.gunners=source.gunCrew.map(({role,rig,geometries},i)=>{
    const actor=castRig(role,rig,{},sky);
    const side=i?1:-1;
    actor.parts.forEach((part,k)=>{
      part.geometry=geometries[k];
      part.castShadow=true;
    });
    actor.scale.setScalar((siege?.433:.466)+(i?.006:0));
    actor.station=side;
    const wide=role==='crossbow'||role==='janissary';
    actor.offset=(siege?.958:1.042)-(i&&!wide?.192:0);
    actor.retreat=role==='crossbow'?1.647:.712;
    if(i)actor.carry=v();
    actor.arms=['R','L'].map((suffix,k)=>{
      const j=actor.joints;
      const sign=k?1:-1,upper=j['DEF-upper_arm'+suffix];
      const palm=v(-sign*.015,.097,-.032);
      let scale=1;
      for(let b=upper.parent;b;b=b.parent)scale*=b.scale.x;
      return {sign,upper,lower:j['DEF-forearm'+suffix],hand:j['DEF-hand'+suffix],
        palm,grip:palm.length(),goal:v(),inverseScale:1/scale};
    });
    mesh.add(actor);
    return actor;
  });
  const hit=T.SkinnedMesh.prototype.raycast;
  mesh.raycast=function(ray,hits){
    hit.call(this,ray,hits);
    const n=hits.length;
    for(const member of gunners)member.raycast(ray,hits);
    for(let i=n;i<hits.length;i++)hits[i].object=this;
    return false;
  };
  mesh.ghostOpacity=value=>{
    mesh.material.transparent=true;mesh.material.opacity=value;
    for(const member of gunners)member.ghostOpacity(value);
  };
  mesh.releaseRig=()=>{
    mesh.skeleton.dispose();mesh.material.dispose();
    for(const member of gunners)member.releaseRig();
  };
}

// All crew rigs have uniform conversion scales. Solve in the upper arm's
// parent frame so a long Blender hierarchy is traversed only once per arm.
// The gallery's split twist bones become ordinary offsets in the field rig.
const axis=v(),bend=v(),elbow=v(),upperSpan=v(),foreSpan=v(),direction=v();
const inverse=new T.Quaternion(),rotation=new T.Quaternion();
function turn(bone,offset,target,weight){
  direction.copy(offset).normalize().applyQuaternion(bone.quaternion);
  rotation.setFromUnitVectors(direction,target.normalize()).multiply(bone.quaternion);
  bone.quaternion.slerp(rotation,weight);
}
function span(out,child,parent){
  out.copy(child.position);
  if(child.parent!==parent)out.applyQuaternion(child.parent.quaternion).add(child.parent.position);
}
function descend(bone,offset,child){
  axis.applyQuaternion(inverse.copy(bone.quaternion).invert()).sub(offset);
  if(child.parent!==bone)axis.applyQuaternion(inverse.copy(child.parent.quaternion).invert());
}
function grasp(mesh,actor,arm,weight){
  const {upper,lower,hand,sign,goal,palm}=arm;
  inverse.identity();
  direction.copy(upper.position);
  for(let b=upper.parent;b!==mesh;b=b.parent){
    direction.multiply(b.scale).applyQuaternion(b.quaternion).add(b.position);
    inverse.premultiply(b.quaternion);
  }
  inverse.invert();
  axis.subVectors(goal,direction).multiplyScalar(arm.inverseScale).applyQuaternion(inverse);
  span(upperSpan,lower,upper);
  span(foreSpan,hand,lower);
  const a=upperSpan.length(),b=foreSpan.length()+arm.grip;
  const d=T.MathUtils.clamp(axis.length(),Math.abs(b-a)+.0001,a+b-.0001);
  elbow.copy(axis).normalize();
  const open=actor.take||0;
  bend.set(.178*actor.station,-.841+1.062*open,sign*actor.station*(.638+.45*open)).applyQuaternion(inverse);
  bend.addScaledVector(elbow,-bend.dot(elbow)).normalize();
  const along=(a*a+d*d-b*b)/(2*d);
  elbow.multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
  turn(upper,upperSpan,elbow,weight);
  descend(upper,upperSpan,lower);
  turn(lower,foreSpan,elbow.copy(axis),weight);
  descend(lower,foreSpan,hand);
  turn(hand,palm,axis,weight);
}

function serve(mesh,actor,action,phase,walk,legTime,seconds,kick,load,flinch){
  const j=mesh.joints,f=actor.station;
  const slot=f>0?j.feed:j.brake;
  const timed=action==='hurt'||action==='death';
  const down=action==='death'?step(phase,.025,.22):0;
  const clip=timed?action:walk?'move':'idle';
  const time=timed?Math.min(1,phase*(f<0?1.047:1)):((walk?legTime:phase)+(f<0?.346:0))%1;
  poseLocal(actor,clip,time,walk||1,0,null,seconds);
  actor.rotation.y=-f*(Math.PI/2-1.311*walk-.249*down);
  if(!timed){
    // Both detail tiers animate spine001, but only the gallery has spine002.
    actor.joints['DEF-spine001'].rotateX(.028+(f>0?.164:.063)*load-.09*kick);
    actor.joints.head.rotateZ(f*(.209+.146*load-.083*kick));
  }
  actor.position.set(slot.rest.x+f*(actor.offset+.657*walk+.753*down+actor.retreat*flinch),.009,slot.rest.z);
  const active=(1-down)*(1-walk)*(1-flinch);
  if(active<=0)return;
  for(const arm of actor.arms){
    const {goal,sign}=arm;
    goal.set(0,0,sign*f*.553).applyQuaternion(slot.quaternion).add(slot.position);
    if(f>0&&actor.take){
      direction.copy(actor.carry).add(slot.position);
      direction.z+=sign*(mesh.name==='artillery'?.285:.306);
      direction.x+=mesh.name==='artillery'?.205:.156;
      direction.y-=.032;
      goal.lerp(direction,actor.take);
      // Clear the cradle rim before reaching in or withdrawing.
      goal.y+=.927*actor.take*(1-actor.take);
    }
    goal.add(j.root.position);
    grasp(mesh,actor,arm,active);
  }
}

const pulse=(t,a,b,c,d)=>step(t,a,b)*(1-step(t,c,d));
const release=.375;
const shock=t=>pulse(t,release,.407,.407,.57)-.112*pulse(t,.564,.603,.603,.673);

// The tray and its round have separate joints. Transfer the round out of
// its seat before traversing. Work is a reversible lift and inspection.
// The returning siege arm must be low before the next stone can land.
function reload(mesh,t,attack,work,load){
  const j=mesh.joints,feed=j.feed,round=j.charge,loader=mesh.gunners?.[1];
  const siege=!!j.stone;
  // Fit the rough rock inside the cup floor or the sling's two cords.
  const stoneScale=j.sling?.563:.58;
  // Rest the spare on top of the annular seat, clear of the support post.
  const shell=mesh.name==='artillery';
  const seat=shell?.417:.512;
  round.position.y=seat;
  if(!work&&!attack){
    if(loader)loader.take=0;
    if(siege)j.stone.scale.setScalar(stoneScale);
    round.scale.setScalar(1);
    return;
  }
  const take=attack?pulse(t,.466,.567,.68,.797):pulse(t,.094,.251,.741,.916);
  const lift=attack?step(t,.569,.655):pulse(t,.258,.46,.54,.734);
  const push=attack?step(t,.628,.711):.58*pulse(t,.416,.499,.534,.644);
  feed.position.x-=(mesh.name==='bombard'?.113:.22)*load;
  const p=round.position;
  p.y+=.486*lift;
  p.x-=(j.sling?.081:.151)*push;
  p.z+=(siege?(j.sling?1:-1)*.294:-.111)*push;
  if(loader){
    loader.take=take;
    if(take)loader.carry.copy(p);
  }
  // At the handoff the fingers open and return above the handles.
  const travel=attack?step(t,.681,siege?.879:.797):0;
  const fresh=attack?step(t,.926,.996):1;
  if(attack&&t>.681&&t<.926){
    if(siege){
      const u=(t-.681)/.198;
      const high=!!j.sling;
      const z=j.armature.rest.z+(high?j.sling.rest.z:0)+j.stone.rest.z;
      const y=j.armature.rest.y+(high?j.sling.rest.y:0)+j.stone.rest.y;
      // Stay outside the diagonal brace until the stone clears the A-frame.
      p.x+=(-feed.position.x-p.x)*(high?step(t,.747,.836):travel);
      p.y+=(y-feed.position.y-p.y)*travel+(high?4.36:5.71)*u*Math.max(0,1-u);
      p.z+=(z-feed.position.z-p.z)*(high?step(t,.699,.879):travel);
    }else{
      // The breech is closed geometry. Trim only the portion of the
      // round still exposed behind its end plane during the ram stroke.
      const ram=step(t,.795,.895);
      const back=shell?2.443:mesh.name==='bombard'?2.522:2.702;
      const reach=(back+.011+(shell?.481:.348)*(1-ram)+.16*(1-step(t,.772,.836)))*.99276;
      p.x+=(-feed.position.x-p.x)*travel;
      p.y+=(j.pivot.rest.y-.121*reach-feed.position.y-p.y)*travel;
      p.z+=(j.pivot.rest.z-reach-feed.position.z-p.z)*travel;
      round.rotation.x=-.12*travel;
    }
  }else if(attack&&t>=.926)p.set(round.rest.x,seat,round.rest.z);
  if(siege){
    // Swap at coincident centres and radii. A second fading stone would
    // appear to float above the cup during the descending stroke.
    const landed=attack&&t>=.879;
    const empty=attack&&!landed?step(t,release,.386):0;
    j.stone.scale.setScalar(stoneScale*(1-.999*empty));
    const radius=1+(j.sling?.043:.558)*travel*travel;
    round.scale.setScalar(landed?.001+.999*fresh:radius);
  }else{
    const ram=attack?step(t,.795,.895)-fresh:0;
    const width=1-.999*step(ram,.35,1);
    round.scale.set(width,width,1-.999*ram);
  }
}

export function poseGunners(mesh,action,phase,walk,legTime,seconds){
  const j=mesh.joints,attack=action==='attack',work=action==='work';
  const aim=attack?pulse(phase,.052,.336,.449,.69):work?pulse(phase,.046,.408,.474,.912)*.64:0;
  const kick=attack?shock(phase):0;
  const load=attack?pulse(phase,.448,.611,.72,.87):work?pulse(phase,.083,.424,.586,.94):0;
  const damage=action==='hurt'?Math.sin(phase*Math.PI)*(1-phase)*1.56:0;
  const fall=action==='death'?step(phase,.137,.806):0;
  if(mesh.flash){
    const size=attack?pulse(phase,.353,release,.384,.487):0;
    mesh.flash.visible=size>0;
    mesh.flash.scale.setScalar((mesh.name==='bombard'?4.63:3.68)*size);
    mesh.flash.material.opacity=size;
  }
  j.root.rotation.set(0,0,0);j.root.position.copy(j.root.rest);
  if(j.rackLift){
    j.pivot.rotation.set(0,.091*aim-.051*damage,0);
    j.pivot.position.copy(j.pivot.rest);
    j.rackLift.rotation.x=-.531*aim+.024*kick;
    j.rackLift.rotation.z=.053*fall;
    if(j.hydraulic){
      const reach=direction.set(0,.054,3.522).applyQuaternion(j.rackLift.quaternion)
        .add(j.rackLift.position).sub(j.hydraulic.position);
      j.hydraulic.rotation.x=-Math.atan2(reach.y,reach.z);
      j.hydraulic.scale.z=reach.length();
    }
    return;
  }
  if(j.tube){
    const field=mesh.name==='artillery';
    // The old rigid carriage rolls back on its tyres. The field gun takes
    // most of the impulse on the slide and returns to battery more slowly.
    const slide=attack?pulse(phase,release,.425,.425,.657):0;
    const rollback=slide*(field?.068:mesh.name==='bombard'?.213:.227);
    if(rollback){
      j.root.position.z-=rollback;
      for(const wheel of mesh.movingParts)wheel.rotation.x-=rollback/(wheel.rest.y-.031);
    }
    j.pivot.position.copy(j.pivot.rest);
    j.pivot.rotation.x=-(field?.171:.052)*aim-.026*kick+.276*fall;
    j.tube.position.z-=(field?.637:.04)*slide+.089*damage;
    j.tube.position.y+=j.tube.position.z*.121;
  }else{
    const high=!!j.weight;
    const stroke=attack?pulse(phase,.144,release,.444,.779):work?.242*load:0;
    j.armature.rotation.x=(high?-1.055:1.123)*stroke+.012*walk*Math.sin(TAU*legTime);
    if(high){
      // A short hanger leaves the winch clear at the bottom of the drop.
      j.weight.scale.y=.714;
      const swing=attack?pulse(phase,.263,.455,.455,.642)-.47*pulse(phase,.642,.761,.761,.936):0;
      j.weight.rotation.x=-j.armature.rotation.x+.231*swing;
      j.sling.rotation.x=-j.armature.rotation.x-.59*stroke+.269*kick;
    }
  }
  j.brake.rotation.x=.49*aim-.882*load+.412*damage+.715*fall;
  reload(mesh,phase,attack,work,load);
  if(mesh.gunners)for(const member of mesh.gunners)
    serve(mesh,member,action,phase,walk,legTime,seconds,kick,load,damage);
}
