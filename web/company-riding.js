// Two-link leg solve in the mount frame. Stance travels at constant speed,
// swing changes direction with a continuous velocity at both contacts.
import * as T from './vendor/three/three.module.js';
import {mergeGeometries} from './vendor/three/addons/utils/BufferGeometryUtils.js';
const pi=Math.PI,tau=pi*2;
const smooth=T.MathUtils.smoothstep;

// The two original unarmed casts have a complete hand rig. Add a rigid
// weapon to the shared skin once, including the existing metal and AO
// channels. It shares normals, shadows, LOD and the casualty draw.
export function armRider(type,source){
  const light=type==='courser';
  if(!light&&type!=='cuirassier')return;
  const sk=source.skeleton;
  if(sk.getBoneByName('held'))return;
  const hand=sk.getBoneByName('handR'),held=new T.Bone();
  held.name='held';
  held.position.set(-.001,-.143,.137).multiplyScalar(light?.87:.853);
  const bind=sk.boneInverses[sk.bones.indexOf(hand)].clone().invert();
  bind.multiply(new T.Matrix4().makeTranslation(...held.position));
  const verts=[],colors=[],stock=[],indices=[];
  const steel=0xa3bbca,gold=0xe5be75,edge=0xf4fbff;
  function panel(a,b,c,d,color){
    const base=verts.length/3;
    const rgb=new T.Color(color);
    for(const p of [a,b,c,d]){
      verts.push(...p);
      colors.push(rgb.r*65535,rgb.g*65535,rgb.b*65535,65535);
      stock.push(color===0x472d26?8:190,0,color===edge?225:0,248);
    }
    indices.push(base,base+1,base+2,base,base+2,base+3);
  }
  // Tapered spine, central fuller and a bright ground edge. The light
  // sabre curves forward, the heavy sword retains a straight point.
  const blade=light?[[.36,.15,0],[1.53,.159,.08],[2.68,.178,.34],[3.48,.16,.71],[4.08,.006,1.06]]:
    [[.36,.189,0],[1.28,.177,0],[3.47,.144,0],[4.12,.095,0],[4.47,.005,0]];
  const bevel=[[-1,.01],[-.76,.29],[-.22,.44],[0,.27],[.22,.44],[.76,.29],[1,.01]];
  for(const f of [-1,1])for(let i=1;i<blade.length;i++){
    const section=(i,k)=>{
      const [y,w,z]=blade[i],[u,r]=bevel[f===1?k:6-k];
      return [f*r*w,y,z+u*w];
    };
    for(let k=0;k<6;k++)panel(section(i-1,k),section(i,k),section(i,k+1),section(i-1,k+1),
      [edge,steel,0x526d83,0x7894ac,steel,edge][k]);
  }
  function ring(y,z,r,w,h,color){
    const at=(i,side)=>[Math.cos(i*pi/6)*r,y+side*h*.5,z+Math.sin(i*pi/6)*w];
    for(let i=0;i<12;i++)panel(at(i,-1),at(i,1),at(i+1,1),at(i+1,-1),color);
  }
  ring(.029,0,.063,.063,.723,0x472d26);
  for(let i=-3;i<=4;i++)ring(i*.082,0,.071,.071,.017,0xb18752);
  ring(-.307,0,.097,.097,.096,gold);
  ring(-.368,0,.059,.059,.049,steel);
  ring(.335,0,.143,.416,.095,gold);
  ring(.421,0,.101,.241,.085,steel);
  // Bow guard and its ferrules.
  for(let k=0;k<12;k++){
    const at=(i,s)=>[s*.052,.352-.055*i,.32+.18*Math.sin(i*pi/12)-.22*(i/12)**3];
    panel(at(k,-1),at(k+1,-1),at(k+1,1),at(k,1),k%3?gold:0xc89346);
  }
  const geo=new T.BufferGeometry(),n=verts.length/3;
  geo.setIndex(indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geo.setAttribute('color',new T.Uint16BufferAttribute(colors,4,true));
  geo.setAttribute('_alloy',new T.Uint8BufferAttribute(stock,4,true));
  const bones=new Uint8Array(n*4),weights=new Uint8Array(n*4);
  for(let i=0;i<n*4;i+=4){bones[i]=sk.bones.length;weights[i]=255;}
  geo.setAttribute('skinIndex',new T.Uint8BufferAttribute(bones,4));
  geo.setAttribute('skinWeight',new T.Uint8BufferAttribute(weights,4,true));
  geo.computeVertexNormals();
  geo.rotateX(light?.151:.42);
  geo.applyMatrix4(bind);
  source.geometry=mergeGeometries([source.geometry,geo]);
  source.geometry.computeBoundingBox();
  hand.add(held);
  source.skeleton=new T.Skeleton([...sk.bones,held],[...sk.boneInverses,bind.invert()]);
}

// Forward support of the head at rest, and the point in held-bone space.
// For a short weapon the horse leads the charge. Never use a sword's
// length to place the animal inside the opposite line.
const riders={
  horseman:[5.84,5.08],knight:[6.94],courser:[6.65],
  cuirassier:[6.59],cavalry:[6.76],camelrider:[8.37],
  han_cavalry:[7.21,5.78],xuanjia_knight:[7.05,5.82],hetairoi:[5.77,6.67],
  mamluk_knight:[6.29],keshig:[6.44],mandekalu_cavalry:[6.78,5.41],
  cossack:[6.59,5.22]
};
export function ridingFront(type,attacking=false){
  const [nose,length]=riders[type];
  return attacking&&length?Math.max(nose,length+1.48):nose;
}
export function ridingImpact(mesh,attack,phase){
  // Leave the spark at the strike after the horses wheel away. Keep the
  // world point, so a camera pan still projects it onto the contact.
  if(phase>.5&&mesh.riderStrike===attack)return mesh.riderPoint;
  const [,length]=riders[mesh.name];
  const [y,z]=bladeTips[mesh.name]??[length,0];
  const point=mesh.riderPoint??=new T.Vector3();
  mesh.riderStrike=phase>=.5?attack:null;
  return mesh.joints.held.localToWorld(point.set(0,y,z));
}

const bladeTips={
  knight:[3.84,2.12],courser:[3.874,1.662],cuirassier:[4.082,1.823],
  cavalry:[3.14,1.2],camelrider:[3.19,1.22],mamluk_knight:[3.29,1.26]
};
export function riderContact(mesh,attack,phase,r,off){
  const project=v=>{
    const p=r.projectGround(v.x-off,v.z);
    p.y-=.8*r.zoom*(v.y-r.surfaceHeight(v.x-off,v.z));
    return p;
  };
  const [,length]=riders[mesh.name],blade=bladeTips[mesh.name];
  const hit=project(ridingImpact(mesh,attack,phase));
  const held=mesh.joints.held;
  const grip=project(held.getWorldPosition(new T.Vector3()));
  const tip=phase<=.5?{...hit}:project(held.localToWorld(new T.Vector3(0,blade?.[0]??length,blade?.[1]??0)));
  return {...hit,kind:blade?'slash':'thrust',grip,tip};
}

// Longitudinal clearance, lateral separation and a last small turn
// towards the enemy. A pair of riders passes shoulder to shoulder.
const passing={
  horseman:[7.19,-5.73,-.128],knight:[4.86,5.61,.232],courser:[5.56,5.57,.188],
  cuirassier:[5.1,5.57,.237],cavalry:[3.82,5.36,.217],camelrider:[4.16,5.68,.218],
  han_cavalry:[7.61,-5.58,-.121],xuanjia_knight:[7.38,5.69,.119],hetairoi:[8.37,5.54,.166],
  mamluk_knight:[4.68,5.52,.215],mandekalu_cavalry:[7.29,5.97,.126],cossack:[7.01,5.49,.158]
};
export function riderPass(type,target){
  const lane=passing[type];
  if(!lane||target===type)return lane;
  // Respect a raised lance on the approach side, and leave room for
  // the shield and higher seat when approaching a camel rider.
  const [gap,side,yaw]=lane;
  const shield=side<0&&['knight','camelrider','mandekalu_cavalry'].includes(target);
  const pole=riders[target][1]&&Math.sign(side)===Math.sign(passing[target][1]);
  const reach=shield?.81:target==='camelrider'&&bladeTips[type]?.58:0;
  const clearance=pole?(bladeTips[type]?1.91:1.23):0;
  return [gap+reach,side+Math.sign(side)*clearance,yaw];
}

// Keep the return lanes fixed to the line of attack. If the escort inherits
// the leader's half-turn it orbits through the enemy and swaps sides twice.
export function rideThrough(state,home,dx,dz,size,advance,pass){
  const f=state.beat;
  const out=!state.advance&&state.state!=='death';
  const turn=out?pi*((pass?smooth(f,.615,.764):smooth(f,.535,.714))-smooth(f,.824,.998)):0;
  const heading=Math.atan2(dz,dx);
  const face=f<.5?state.heading:heading+Math.atan2(Math.sin(home-heading),Math.cos(home-heading))*smooth(f,.823,1);
  const lane=pass?smooth(f,.095,.366)-smooth(f,.631,.859):0;
  const bend=(Math.sin(turn)*3.36+(pass?pass[1]*lane:0))*size;
  // Take the shock on the forelegs before wheeling or following through.
  const check=pass?size*8.25*(smooth(f,.503,.683)-smooth(f,.683,.892)):
    .64*size*(smooth(f,.5,.554)-smooth(f,.554,.675));
  state.position.x+=bend*Math.sin(face)-check*Math.cos(face);
  state.position.y-=bend*Math.cos(face)+check*Math.sin(face);
  state.lane=face;
  state.turnOut=turn;
  state.heading=face-turn+(pass?pass[2]*(smooth(f,.325,.481)-smooth(f,.501,.621)):0);
  state.passing=pass?.[1]>0?lane:0;
  if(state.retreat)state.phase=advance*Math.hypot(dx,dz)*pi*.5-state.phase;
  if(pass){
    // Account for the space gained on the exit arc before the normal
    // return journey starts advancing its distance clock.
    state.phase+=check*pi*.25;
    const gather=smooth(f,.54,.622)-smooth(f,.622,.706);
    state.weight=Math.max(state.weight,.63*gather);
  }
}

export function ridingWing(pose,heading,size,phase,attack){
  const lane=pose.lane??heading,turn=pose.turnOut||0;
  const spread=pose.lane!=null?smooth(phase,.075,.385)-smooth(phase,.666,.966):
    attack?smooth(phase,.09,.38)-smooth(phase,.63,.969):pose.guard||0;
  const flank=-size*(8.12+1.67*spread+3.18*(pose.passing||pose.guard||0)+5.76*Math.sin(turn));
  const trail=size*(-5.07+3.2*spread);
  return {x:flank*Math.sin(lane)+trail*Math.cos(lane),
    z:-flank*Math.cos(lane)+trail*Math.sin(lane),
    yaw:pi*.5-lane-turn+.048*spread};
}
const acos=x=>Math.acos(T.MathUtils.clamp(x,-1,1));
const angle=v=>Math.atan2(v.z,-v.y);
function leg(hip,knee,hoof,phase,walk,stance,delta,lift,stride,contact){
  const step=(phase%1+1)%1;
  const swing=Math.max(0,(step-contact)/(1-contact));
  const clearance=Math.sin(pi*swing)**2;
  const progression=swing-Math.sin(tau*swing)/tau;
  const x=(.5-step/contact+progression/contact)*stride*walk+stance*(1-walk);
  placeLeg(hip,knee,hoof,x,delta-lift*clearance*walk,.62*walk*clearance*(1-swing),0);
}

function placeLeg(hip,knee,hoof,x,delta,curl,pitch,margin=0){
  const a=knee.rest,b=hoof.rest,al=Math.hypot(a.y,a.z),bl=Math.hypot(b.y,b.z);
  const height=-a.y-b.y+delta;
  const z=a.z+b.z+x;
  const max=al+bl-.0001,requested=Math.hypot(z,height);
  // Round off near full extension in the airborne arc. Avoid a sharp
  // change of knee velocity where the straight leg reaches its limit.
  const length=margin&&requested>max-margin?
    max-margin*margin/(requested-max+2*margin):Math.min(max,requested);
  const phi=Math.atan2(z,height),f=hip.name.startsWith('fore')?1:-1;
  const upper=phi+f*acos((length*length+al*al-bl*bl)/(2*length*al));
  const lower=phi-f*acos((length*length+bl*bl-al*al)/(2*length*bl));
  hip.rotation.x=angle(a)-upper-pitch;
  knee.rotation.x=angle(b)-lower-hip.rotation.x-pitch;
  hoof.rotation.x=-hip.rotation.x-knee.rotation.x-pitch+curl;
}

// Footfalls in fore L, fore R, hind R, hind L order. The leading fore
// leaves at .803. The trailing hind takes the next load at 1.0.
const gallop=[.586,.395,.195,0],canter=[.713,.47,.235,0];
const pace=[.174,.674,.5,0],elephantStep=[0,.5,.25,.75];
const legs=['foreL','foreR','hindR','hindL'];
export function horseStride(m,charge){
  if(m.name==='camelrider')return 9.58;
  const size=m.joints.mount_T?m.joints.mount.rest.y/5:1;
  return size*(charge?14.6:11.47);
}

// Feet sweep at ground speed in stance. Cubic swing matches the same
// velocity at both ends and allows the toe to trail the fetlock on lift.
// Solve in level ground coordinates, independent of the barrel's pitch.
function horseLeg(hip,knee,hoof,phase,walk,rest,delta,size,fast,front,pitch,sin,cos,camel){
  const u=phase-Math.floor(phase);
  const contact=fast?.217:camel?.347:.293;
  const swing=Math.max(0,(u-contact)/(1-contact));
  const fold=Math.sin(pi*swing)**2;
  const advance=swing*swing*(3-2*swing);
  const travel=(contact*.5-u+advance)*(fast?14.6:camel?9.58:11.47);
  const reach=fast?.42*fold*Math.sin(tau*(swing-.5)):0;
  const lift=fast?(front?2.24:1.88)*(1.24-.48*swing):camel?1.14:1.48;
  const curl=(front?.99:.71)*fold*(1.18-swing)*walk;
  const x=rest*(1-walk)+size*(travel+reach)*walk;
  const y=delta-size*lift*fold*walk;
  const h=hip.rest;
  placeLeg(hip,knee,hoof,x-h.y*sin-h.z*(cos-1),y+h.y*(cos-1)-h.z*sin,curl,pitch,
    size*walk*.17*smooth(fold,0,.034));
}
// Bridle nod, fore and hind stance, and the angle of the tail at rest.
const carriage={
  horseman:[-.035,.46,.114,-.07],
  knight:[.076,.503,-.099,-.066],
  courser:[-.120,.030,-.221,.030],
  cuirassier:[-.124,.623,.647,-.066],
  cavalry:[-.134,.809,-.221,-.066],
  camelrider:[.136,-.025,.213,-.066],
  han_cavalry:[.010,-.121,.370,-.066],
  xuanjia_knight:[.057,.893,-.221,-.061],
  hetairoi:[-.063,.149,-.163,-.065],
  mamluk_knight:[.042,.358,-.101,-.066],
  keshig:[.136,.397,-.221,-.066],
  mandekalu_cavalry:[.042,.071,-.212,-.066],
  cossack:[-.110,.091,.243,-.066],
  heavychariot:[.195,.212,.486,-.183],
  scythed_chariot:[-.079,.214,-.116,-.092],
  maryannu_chariot:[-.091,.582,.676,-.117],
};

function gait(j,suffix,phase,walk,beat,work,heavy,size,fall=0,charge=false){
  const actor=j.root.parent,key=actor.name;
  const egypt=key==='maryannu_chariot',pair=!!j.mount_T;
  const m=j['mount'+suffix],lead=suffix?(egypt?-.272:key==='heavychariot'?-.149:-.201):0;
  const cycle=phase+lead,d=cycle*tau;
  // Fold the knees before lowering the load. The leg solve keeps each
  // planted hoof on its ground plane, including the second horse.
  const camel=key==='camelrider',horse=!heavy&&!camel;
  const fast=horse&&charge;
  const pitch=horse?-(pair?.37:1)*(fast?.082:.037)*Math.cos(d-1.07)*walk:0;
  const sin=Math.sin(pitch),cos=Math.cos(pitch);
  const compression=fast?-.497+.186*Math.cos(2*d+.716)+.121*Math.cos(d+.625):
    horse?-.407+.084*Math.cos(2*d+.619):camel?-.346+.056*Math.cos(2*d+.381):-.226+.044*Math.cos(2*d+.381);
  const delta=size*(-.059+compression*walk-(heavy?.342:pair?.454:0)*fall);
  m.position.y=m.rest.y+delta;
  m.rotation.x=pitch;
  const head=j['bridle'+suffix],tail=j['tail'+suffix];
  const stance=carriage[key];
  head.rotation.x=(stance?.[0]??0)+(heavy?.028:.073)+(heavy?.024:.039)*beat+.091*walk*Math.cos(2*d+.479)+.133*work;
  head.rotation.y=.041*Math.sin(d+.729)*(1-.571*walk);
  if(horse){
    head.rotation.x+=walk*(.029-(fast?.136:.049)*Math.cos(d-.85));
    head.position.z+=size*walk*(fast?.312:.128)*(.59-.41*Math.cos(d-.46));
  }
  if(pair)head.rotation.x+=.277*fall;
  if(key==='heavychariot'){
    head.rotation.x+=suffix?-.057:.089;
    head.rotation.y+=suffix?.167:.212;
  }
  if(tail){
    tail.rotation.x=(stance?.[3]??.053)+.249*walk+.087*Math.cos(d-.593);
    tail.rotation.z=.171*Math.sin(d+.427)+.089*walk*Math.cos(2*d);
    if(pair)tail.rotation.z+=suffix?.202:-.159;
  }
  const order=heavy?elephantStep:camel?pace:fast?gallop:canter;
  for(const [i,key] of legs.entries()){
    const sign=i%2===0?-1:1;
    const front=i<2;
    const side=actor.scale.x<0?-1:1;
    let rest=(heavy?front?-.677:-.62:front?(stance?.[1]??.558):-(stance?.[2]??.528))*sign*side;
    let high=0;
    if(pair){
      if(suffix)rest*=-.841;
      if(egypt){
        // One near foreleg held mid-step in the Egyptian processional pose.
        const lifted=front&&(suffix?i===1:i===0);
        rest=lifted?.981:front?-.673:rest;
        if(lifted)high=(.619+.073*Math.cos(d))*(1-walk);
      }else if(!suffix)rest*=.77;
    }
    const hip=j[key+suffix],knee=j[key+'Leg'+suffix],hoof=j[key+'Hoof'+suffix];
    if(heavy)leg(hip,knee,hoof,cycle+order[i],walk,rest*size,delta,.533*size,2.31*size,.657);
    else horseLeg(hip,knee,hoof,cycle-order[i],walk,rest*size,delta-high*size,
      size,fast,front,pitch,sin,cos,camel);
  }
}

function inRoot(b,root,p=new T.Vector3()){
  while(b!==root){p.applyQuaternion(b.quaternion).add(b.position);b=b.parent;}
  return p;
}

// Sections in the mount frame. The two traces run outside the chariot
// team. A single-handed rider gathers the far rein over the withers.
const traceWidth=[0,.948,1.326,1.521,1.586,1.579,1.45,.948,0];
const traceRise=[0,.196,.433,.638,.779,.843,.876,.624,0];
const cheek=[0,.883,1.126,1.301,1.387,1.434,1.383,1.231,0];
const gather=[0,.112,.269,.434,.591,.738,.872,.958,1];
const backwards=new T.Vector3(0,0,-1);
function cords(j,side,target,suffix=''){
  const start=j['bit'+side+suffix],m=j['mount'+suffix];
  if(!start)return;
  const bit=inRoot(start,m),end=target.clone().sub(inRoot(m,j.root));
  if(m.rotation.x)end.applyQuaternion(m.quaternion.clone().invert());
  const sign=side==='L'?-1:1,pair=!!j.mount_T;
  const name=j.root.parent.name;
  const camel=name==='camelrider';
  const plate=['knight','xuanjia_knight','mamluk_knight','mandekalu_cavalry'].includes(name);
  const across=sign*end.x<0,base='rein'+side;
  for(let n=0;n<=8;n++){
    const p=j[base+n+suffix].position;
    p.lerpVectors(bit,end,pair?n*.125:gather[n]);
    if(!n||n===8)continue;
    if(pair){
      // Rise next to the neck and bend into a single, smooth curve over
      // the rump. Both straps converge in one palm on the heavy chariot.
      const heavy=name==='heavychariot';
      const u=Math.max(0,(n-4)*.25);
      const lane=sign*traceWidth[n]+(n===1?.29*(bit.x-sign*.441):0);
      p.x=T.MathUtils.lerp(lane,end.x,u*u*(2-u));
      p.y+=traceRise[n]*(heavy?.846:name==='maryannu_chariot'?1.106:.527);
    }else{
      const w=camel?1.093:plate?1.129:1;
      const u=n*.125,hand=across?Math.max(0,n-5)*.327:Math.max(0,n-4)*.25;
      const x=sign*w*cheek[n]+(bit.x-sign*.527)*Math.max(0,1-n*.212);
      p.x=T.MathUtils.lerp(x,end.x,hand);
      p.y-=Math.sin(u*pi)*(camel?.663:.373);
      if(across){
        const blend=n===4?.286:n===5?.889:n>=6?1:0;
        const height=camel?3.628:plate?3.353:name==='hetairoi'?4.079:3.89;
        p.y=T.MathUtils.lerp(p.y,Math.max(height,end.y-.42*(8-n)),blend);
        const highHand=name==='keshig'||name==='han_cavalry';
        const z=camel?2.354:plate?1.969:highHand?2.122:name==='hetairoi'?1.613:1.784;
        if(n===6)p.z=highHand?z:Math.min(p.z,z);
        if(n===7)p.z=highHand?.371*end.z+.629*z:(end.z+Math.min(end.z+(bit.z-end.z)*.128,z))*.5;
        if(n===6&&highHand)p.y+=.123;
        if(name==='horseman'){
          if(n===6){p.z=1.902;p.y=Math.max(p.y,4.372);}
          if(n===7){p.z=Math.max(p.z,1.952);p.y=Math.max(p.y,3.912);}
        }
      }
    }
  }
  // Transport each cross section along the animated leather strip.
  const tangent=new T.Vector3();
  for(let n=0;n<=8;n++){
    const a=j[base+Math.max(0,n-1)+suffix],b=j[base+Math.min(8,n+1)+suffix];
    j[base+n+suffix].quaternion.setFromUnitVectors(backwards,tangent.subVectors(b.position,a.position).normalize());
  }
}

// Wrist targets and the angular arc of the follow-through. These are
// authored in the rider's chest frame so a step never changes the grip.
const saddlePose={
  knight:[2.822,.663,1.481,.141,.699,-.03,-.071],
  camelrider:[2.768,.72,1.627,.005,.517,-.041,.061],
  mamluk_knight:[2.877,.633,1.865,-.031,.569,.099,-.041],
  cavalry:[2.844,.522,1.561,.104,.588,.06,-.124],
  courser:[2.581,.784,1.652,.104,.422,-.063,-.139],
  cuirassier:[2.738,.656,1.429,.169,.576,.046,-.139],
};

// For upright silhouettes the roll is relative to the animated prop,
// allowing the bent wrist to follow the elbow through the entire turn.
const outriders={
  horseman:[2.56,.92,1.72,.20,.494,-.061,.576,-.141,.6,-.079,.026],
  han_cavalry:[3.236,0.51,0.552,-0.076,0.283,0.157,0.21,0.143,0.876,0.014,-0.324],
  xuanjia_knight:[2.337,0.945,2.223,-0.184,-0.284,0.231,0.218,0.226,0.589,-0.175,-0.475],
  hetairoi:[2.654,0.983,1.756,0.097,-0.213,0.125,0.257,0.139,0.231,-0.038,0.069],
  cossack:[2.776,1.499,2.084,0.081,-0.318,0.036,0.261,0.185,0.343,0.045,-0.085],
  mandekalu_cavalry:[1.396,1.416,2.462,0.25,-0.483,0.327,0.258,0.245,-0.369,-0.165,-0.084],
  keshig:[3.295,0.344,0.728,1.179,0.604,-0.418,-0.146,0.075,1.152,-0.021,0.042],
};

// Palm rotation, offset from carry and elbow tuck for the couched lance.
const couch={
  han_cavalry:[-.757,1.256,.508,.977,.165,-.171,0],
  xuanjia_knight:[-.664,.666,.788,1.292,.478,-.887,1.098],
  mandekalu_cavalry:[-.757,1.256,.508,1.856,.165,-.465,0],
  cossack:[-.71,.809,-.138,0,0,0,0],
  hetairoi:[.15,1.23,.32,0,0,0,0]
};

// Shoulder turn and pitch, sight line, and resting nod. The scouts sit
// forward above the hips while the parade riders stay upright in the stirrups.
const seat={
  horseman:[.247,.239,.258,.046],
  knight:[.479,.196,.427,.123],
  courser:[.337,.328,.431,.105],
  cuirassier:[.417,.066,.372,.036],
  cavalry:[.312,.107,.339,.028],
  camelrider:[.423,.207,.309,.052],
  han_cavalry:[.336,.125,.339,.045],
  xuanjia_knight:[.373,.135,.321,.063],
  hetairoi:[.408,.082,.231,.022],
  mamluk_knight:[.464,.107,.353,.014],
  keshig:[.497,.209,.649,.072],
  mandekalu_cavalry:[.372,.182,.416,.078],
  cossack:[.415,.117,.589,.077],
};

function ride(mesh,t,walk,work,swing,recoil,fall,reach,phase,turnWrist,charge){
  const j=mesh.joints,id=mesh.name;
  const blade=bladeTips[id],lance=riders[id][1];
  const attacking=swing>0;
  // Each weapon has an independent preparation, contact and exit. Keep
  // attack time separate from the distance-driven gait under the saddle.
  const guard=attacking?smooth(phase,.025,.319)*(1-smooth(phase,.544,.88)):0;
  const cut=attacking?smooth(phase,.276,.645):0;
  const draw=attacking?smooth(phase,.031,.268)*(1-smooth(phase,.27,.487)):0;
  const drive=attacking?smooth(phase,.277,.5)*(1-smooth(phase,.501,.765)):0;
  if(blade)swing=drive;
  else if(lance)swing=attacking?smooth(phase,.063,.496)*(1-smooth(phase,.503,.878)):0;
  const beat=Math.sin(t+mesh.cadence);
  const size=-j.footL.rest.y/1.867;
  // A light seat absorbs the second lift a little behind the withers.
  const camel=id==='camelrider',press=camel?.044:.071;
  const race=charge&&!camel?walk:0;
  const suspension=walk*(.065-press*Math.cos(2*t-.331))+race*(.038-.046*Math.cos(t-.29));
  j.pelvis.position.y=j.pelvis.rest.y+size*(suspension+.023*swing-.028*recoil);
  j.pelvis.position.x=j.pelvis.rest.x+size*(camel?.081:.043)*walk*Math.sin(t-.127);
  j.pelvis.position.z=j.pelvis.rest.z+size*(.032*walk*Math.sin(2*t-.412)+.051*swing);
  j.bridle.rotation.x+=.048*swing-.064*recoil;
  j.bridle.rotation.z=(camel?.048:.019)*Math.sin(t+.528)*(1-.59*walk);
  const earSignal=.102*Math.sin(t-.158)-.156*swing+.104*recoil;
  for(const f of [-1,1]){
    const ear=j[f<0?'pollL':'pollR'];
    if(ear)ear.rotation.set(earSignal+.068*Math.sin(2*t+.733*f),f*.117*Math.sin(t+.58*f),-.047*f*beat);
    const lid=j[f<0?'orbitL':'orbitR'];
    if(lid){
      const gap=Math.abs(Math.sin(.5*t+.743));
      lid.scale.y=Math.max(.012,T.MathUtils.smoothstep(gap,.021,.124)*(1-.88*fall-.62*recoil));
    }
  }
  j.pelvis.rotation.set(.018+.044*walk,.036*beat,-.034*Math.cos(t)*walk);
  if(fall){
    // Fold the legs under the body. The later heavy-actor root tilt would
    // otherwise bury the downhill hooves; keep the roll above the pasterns.
    j.root.rotation.x+=fall*.155;
    j.root.rotation.z-=fall*.223;
    j.root.position.y+=fall*.33;
    const sink=fall*(camel?.737:.851);
    const delta=j.mount.position.y-j.mount.rest.y-sink;
    j.mount.position.y-=sink;
    for(const name of ['foreL','foreR','hindR','hindL']){
      const out=name.startsWith('fore')?.391:-.309;
      leg(j[name],j[name+'Leg'],j[name+'Hoof'],0,0,out*fall,delta,0,0,.548);
    }
    j.bridle.rotation.x+=.093*fall;
    j.tail.rotation.x+=.197*fall;
  }
  const [turn,lean,look,raise]=seat[id];
  const near=mesh.scale.x<0?1:-1;
  // A rider in short armour lifts away from the pommel as he leans in.
  if(['horseman','courser','knight','keshig','mandekalu_cavalry'].includes(id))
    j.chest.position.y+=size*(.127+.073*Math.max(swing,work,walk));
  else j.chest.position.y+=size*(.268*walk*swing+(id==='xuanjia_knight'?.062*walk:0));
  j.chest.rotation.x=lean+(.091+.043*beat)*walk+.187*swing+.168*work-.182*recoil;
  j.chest.rotation.y=near*turn-.127*swing+.026*beat;
  if(race){
    // Stand a little in the stirrups while the saddle comes up. The
    // hands and the eyes lead, then the torso rises ahead of contact.
    j.chest.rotation.x+=race*(.083+.044*Math.sin(t-.28));
    j.pelvis.position.z+=race*.081*Math.sin(t+.35);
    j.chest.position.y+=.117*race;
  }
  if(attacking&&blade){
    j.chest.position.y+=.116*guard;
    j.chest.rotation.x+=-.237*draw+.153*cut*guard;
    j.chest.rotation.y+=(.193-.526*cut)*guard;
    j.chest.rotation.z+=(-.115+.264*cut)*guard;
  }else if(attacking&&lance){
    j.chest.position.y+=.067*draw;
    j.chest.rotation.x+=-.161*draw+.059*drive;
    j.chest.rotation.y+=(id==='han_cavalry'?-1:1)*(.138*draw-.067*drive);
  }
  // Let the gaze settle on the path before the shoulders complete each turn.
  const focus=1-.72*Math.max(walk,swing,recoil,work);
  j.head.rotation.x=raise-lean-.069*walk+.092*work+.026*Math.sin(t+.761);
  j.head.rotation.x-=race*.095;
  j.head.rotation.y=near*(look-turn-.138*swing)+(.029+.064*focus)*Math.sin(t+.483);
  j.head.rotation.z=near*(.021+.026*Math.cos(t-.772))*focus;
  if(attacking&&blade){
    j.head.rotation.x+=.169*draw-.104*cut*guard;
    j.head.rotation.y-=(.19-.478*cut)*guard;
  }
  if(j.streamer){
    j.streamer.rotation.set(.041+.152*walk+.082*Math.sin(t+.131),.073+.093*beat,.158*Math.sin(t-.326));
  }
  if(j.pennon){
    const flutter=.072+.116*walk+.067*work;
    j.tassel.rotation.x=flutter*Math.sin(t+.451)-.107*swing;
    j.tassel.rotation.y=.061*beat;
    j.pennon.rotation.set(2.19*flutter*Math.sin(t*2-.619),.16*Math.cos(t-.447),.119*Math.sin(2*t));
  }
  if(j.drape){
    // The clasp follows the shoulders while the folds trail over the croup.
    const breeze=.032+.054*walk,coat=id==='mamluk_knight';
    j.drape.rotation.set(-.021-j.chest.rotation.x*.664+.024*Math.sin(t),
      -j.chest.rotation.y*.917-(coat?.059:.042)*near,.039*Math.sin(t-.391));
    if(j.drapeFold){
      j.drapeFold.rotation.set(.041*walk+breeze*Math.sin(t-.831),
        -.026*near+.029*Math.sin(t-.986),.033*Math.cos(2*t-.566));
      j.drapeHem.rotation.set(.047*walk+breeze*1.26*Math.sin(t-1.673),
        .041*Math.sin(t-1.709),.052*Math.cos(2*t-1.421));
    }
  }
  for(const [side,f] of [['L',-1],['R',1]]){
    j['thigh'+side].rotation.z=f*(.086+.011*beat*walk);
    j['thigh'+side].rotation.x=.023*beat*walk;
    j['shin'+side].rotation.x=.108-.04*beat*walk;
    j['foot'+side].rotation.set(-.056+.037*beat*walk,.157*f,-.047*f);
  }
  const scout=id==='horseman';
  const spacing={horseman:.229,knight:.387,keshig:.219,han_cavalry:.289,hetairoi:.245,camelrider:.119,xuanjia_knight:.361}[id];
  if(spacing){
    for(const f of [-1,1]){
      const shoulder=j[f<0?'armL':'armR'];
      shoulder.position.x=shoulder.rest.x+f*spacing*size;
      if(id==='han_cavalry'&&f<0)shoulder.position.x-=.168*swing;
    }
  }
  const far=j.held?.parent===j.handL;
  if(blade)j.armR.position.x+=.296*guard+(id==='courser'?.225:id==='mamluk_knight'?.097:0);
  const shield=id==='knight'||id==='camelrider'||id==='mandekalu_cavalry';
  const knight=id==='knight',emir=id==='mamluk_knight';
  const left=new T.Quaternion().setFromEuler(new T.Euler(.091,knight?-.259:shield?id==='camelrider'?-.288:-.446:.161,shield?.082:1.176));
  const grip=knight?new T.Vector3(-2.653,1.271,.565):emir?new T.Vector3(-1.916,1.202,1.478):
    shield?new T.Vector3(id==='camelrider'?-2.348:-2.217,1.038,.614):
    id==='cossack'?new T.Vector3(-2.109,.89,1.514):
    id==='cuirassier'?new T.Vector3(-2.023,1.096,1.244):
    id==='cavalry'?new T.Vector3(-2.022,1.033,1.34):
    scout?new T.Vector3(-2.184,1.038,1.639):
    id==='hetairoi'?new T.Vector3(-2.258,1.146,1.193):
    id==='keshig'?new T.Vector3(-1.887,1.023,1.422):
    id==='xuanjia_knight'?new T.Vector3(-1.566,.927,1.672):
    new T.Vector3(-1.837,1.021,1.358);
  grip.y+=.047*beat-.121*work;
  grip.z+=.089*walk;
  if(race&&!far){
    // Keep the rein wrist to the outside as the neck comes back on
    // the last beat. Draw both traces back with the hand.
    grip.x-=(id==='mandekalu_cavalry'?.421:.291)*race;
    grip.z-=.284*race;
  }
  if(id==='courser'||id==='cuirassier'||id==='cossack'){
    // Keep the rein hand beside the crest when the horse raises its neck.
    const room=id==='courser'?.339:id==='cuirassier'?.273:.172;
    const rise=id==='courser'?Math.max(walk,work):walk;
    grip.x-=room*rise;
    grip.z-=(.116+.452*room)*rise;
    grip.y+=.103*rise;
  }
  if(far){
    const bow=id==='keshig';
    grip.set(bow?1.398:1.736,(bow?.687:.803)+.036*beat-.063*work,(bow?2.116:2.081)+.143*walk);
    left.setFromEuler(new T.Euler(.086,.073,-.479));
  }
  reach(j,far?'R':'L',grip.multiplyScalar(size),left,1,size,emir?1.113:knight?.508:shield?0:id==='cossack'||id==='cuirassier'?.158:.303);
  const lift=outriders[id];
  if(lift){
    const [x,y,z,room,tilt,side,rise,sweep,roll,bend,cant]=lift;
    const f=far?-1:1;
    const p=new T.Vector3(f*(x+.097*swing),y+.052*beat+.31*swing+.162*work+.083*recoil,
      z+.184*swing-.088*recoil).multiplyScalar(size);
    if(scout){
      // Anchor the palm outside the right knee regardless of camera reflection.
      p.set(2.984+.205*swing,.723+.211*swing+.051*beat,1.211+.746*swing).multiplyScalar(size);
      p.applyQuaternion(j.chest.quaternion.clone().invert());
    }
    if(lance){
      p.z+=(scout?.148:far?-.226:.201)*drive-(scout?.534:id==='mandekalu_cavalry'?.118:.292)*draw;
      p.y+=.243*draw-.064*drive;
      p.x+=f*((far?.222:.119)*drive+.071*draw);
    }
    const orientation=new T.Quaternion().setFromEuler(new T.Euler(tilt+rise*swing+.106*work,
      -.072*f*swing,f*(side+sweep*swing+.028*walk*beat)));
    if(id==='horseman'){
      // Counter the torso's yaw so the lance stays outside the poll.
      const shaft=new T.Vector3(-.132+.062*swing,.727-.851*swing+.25*draw,.694+.306*swing-.47*draw).normalize();
      shaft.applyQuaternion(j.pelvis.quaternion.clone().invert());
      shaft.applyQuaternion(j.chest.quaternion.clone().invert());
      orientation.setFromUnitVectors(new T.Vector3(0,1,0),shaft);
    }
    const wrist=new T.Quaternion().setFromEuler(new T.Euler(bend,roll*f,cant*f));
    let tuck=0;
    if(swing&&couch[id]){
      // Lower the shaft outside the bridle. Invert the two parent rotations
      // so the point keeps its line through the rider's forward weight shift.
      const aim=new T.Vector3(-.125*f,-.139,1).normalize()
        .applyQuaternion(j.pelvis.quaternion.clone().invert())
        .applyQuaternion(j.chest.quaternion.clone().invert());
      const leveled=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),aim);
      orientation.slerp(leveled,swing);
      // Turn the palm with the falling shaft, keeping the rear half of
      // the lance clear of the vambrace as the forearm extends.
      const [rx,ry,rz,dx,dy,dz,elbow]=couch[id];
      p.x+=f*dx*swing;
      p.y+=dy*swing;
      p.z+=dz*swing;
      tuck=elbow*swing;
      wrist.slerp(new T.Quaternion().setFromEuler(new T.Euler(rx,ry*f,rz*f)),smooth(swing,0,.71));
    }
    const palm=orientation.clone().multiply(wrist);
    reach(j,far?'L':'R',p,palm,1,size,room-tuck);
    j.held.quaternion.copy(palm).invert().multiply(orientation);
  }else{
    const carry=saddlePose[id];
    const p=new T.Vector3(carry[0],carry[1],carry[2]);
    if(id==='cavalry')p.x+=.294*recoil;
    p.y+=.065*beat+swing*.57+work*.34;
    p.z+=.341*swing;
    const rot=new T.Quaternion().setFromEuler(new T.Euler(.151,-.081,-.151));
    p.multiplyScalar(size);
    if(j.held){
      const dir=new T.Euler(carry[4]-.344*work,carry[5],carry[6],'YXZ');
      const grip=new T.Quaternion().setFromEuler(dir);
      if(guard){
        // The point starts behind the shoulder and passes outside the
        // poll on a descending diagonal before the edge turns out.
        const extension=Math.sin(pi*cut);
        const inv=j.chest.quaternion.clone().invert();
        const at=new T.Vector3(2.99+.187*extension+.576*cut,
          3.17-2.21*cut,.342+.747*cut+1.013*extension).applyQuaternion(inv);
        p.lerp(at,guard);
        const offset=Math.atan2(blade[1],blade[0]);
        const pitch=-.536+3.08*cut-offset+.063*drive;
        const arc=new T.Quaternion().setFromEuler(new T.Euler(pitch,-.331+.084*drive,-.155+.392*cut,'YZX'));
        const orientation=inv.multiply(arc);
        grip.slerp(orientation,guard);
        const hand=new T.Quaternion().setFromEuler(new T.Euler(.543*pitch,.132,.129));
        rot.slerp(hand,guard);
      }
      j.held.quaternion.copy(rot).invert().multiply(grip);
    }
    // Ease into full extension before the elbow straightens, including
    // the frame in which the arm passes the shoulder on the backswing.
    const wrist=new T.Vector3(-.001,-.143,.137).multiplyScalar(size).applyQuaternion(rot);
    const delta=p.clone().sub(wrist).sub(j.armR.position);
    const span=j.elbowR.rest.length()+j.handR.rest.length(),d=delta.length();
    const limit=span*.781;
    if(d>limit){
      const softened=limit+span*.198*(1-Math.exp(-(d-limit)/(span*.198)));
      p.addScaledVector(delta,softened/d-1);
    }
    reach(j,'R',p,rot,1,size,carry[3]);
    turnWrist(j,true);
  }
  for(const side of ['L','R']){
    const right=far||(side==='R'&&(id==='courser'||id==='cuirassier'));
    const hand=inRoot(right?j.handR:j.handL,j.root,
      new T.Vector3(right?-.001:.001,-.143,.137).multiplyScalar(size));
    cords(j,side,hand);
  }
}

function elephant(j,t,walk,work,swing,recoil,reach,fall){
  const beat=Math.sin(t),taste=Math.cos(t),signal=Math.max(work,swing),royal=!!j.root_C;
  j.bridle.rotation.x=.021*beat+.036*walk*Math.cos(2*t)-.113*signal-.044*fall;
  j.bridle.rotation.y+=.076*recoil-.052*swing;
  j.trunk.rotation.x=-.033+.044*Math.cos(t-.238)-.484*signal-.502*fall;
  j.trunk.rotation.z=.043*Math.sin(t+.414)*(1-signal)+.077*recoil;
  for(let i=1;i<=3;i++){
    const joint=j['trunk'+i];
    joint.rotation.x=-.059+.108*Math.cos(t-.594*i)-(.152+.041*i)*signal+.094*fall;
    joint.rotation.z=.043*Math.sin(t-.367*i);
  }
  for(const [side,f] of [['L',-1],['R',1]]){
    const ear=j['ear'+side];
    ear.rotation.y=f*(.043+.093*Math.sin(t+.479*f)+.058*signal);
    ear.rotation.z=f*(.049*beat-.047*signal);
    const size=royal?.711:.782,raised=!royal&&side==='R';
    j['shin'+side].rotation.x=(royal?.129:.174)+.021*beat+.037*signal;
    j['foot'+side].rotation.x=-.116;
    const rot=new T.Quaternion().setFromEuler(new T.Euler(raised?.092+1.112*swing:.231,
        raised?.309*swing:-.183*f,raised?-.116-.021*swing:-.214*f));
    const target=new T.Vector3(raised?1.534:f*1.271,(raised?1.928:royal?.924:.878)+.116*walk*beat+.437*signal,
      (raised?1.714:1.541)+.113*walk);
    const shoulder=j['arm'+side];
    shoulder.position.x=shoulder.rest.x+(raised?.268:.157)*f*size;
    if(raised){
      target.x+=.279*swing;
      target.y+=.261*swing;
      target.z+=.771*swing;
    }
    reach(j,side,target.multiplyScalar(size),rot,1-.198*recoil,size,raised?.694:.281);
    if(royal){
      const p=new T.Vector3(f===1?1.793:-1.17,f===1?1.341:1.437,f===1?1.094:2.027);
      p.y+=.084*beat+.241*signal;
      const upper=j['arm'+side+'_C'];
      upper.position.x=upper.rest.x+f*.207*.598;
      if(f>0){p.y+=.552*swing;p.z+=.674*swing;}
      const q=new T.Quaternion().setFromEuler(new T.Euler(f===1?.086+.47*swing:-.092,f===1?.183*swing:-.29,f===1?.313-.179*swing:.069));
      reach(j,side+'_C',p.multiplyScalar(.598),q,1,.598,.542);
    }
  }
  j.chest.rotation.x=(royal?.276:.238)+.082*walk*taste+.098*signal-.287*recoil+.109*fall;
  j.chest.rotation.y=(royal?-.282:-.415)+.043*beat;
  j.head.rotation.x=(royal?-.209:-.176)-.062*beat+.197*fall;
  j.head.rotation.y=.203+.082*Math.sin(t-.59);
  if(j.root_C){
    j.pelvis_C.rotation.y=-1.435+.061*beat;
    // Lower the knees onto the footboard arc. Keep the shins and soles
    // at their original pitch while the hips turn with the passenger.
    const hipPitch=-1.534;
    for(const [side,f] of [['L',-1],['R',1]]){
      j['thigh'+side+'_C'].rotation.set(hipPitch,.054*f,.058*f);
      j['shin'+side+'_C'].rotation.x=.244-hipPitch;
      j['foot'+side+'_C'].rotation.set(-.244,.099*f,-.058*f);
      j['foot'+side+'_C'].position.y+=.0016;
    }
    j.chest_C.rotation.x=.034*beat+.061*walk-.113*signal+.223*fall;
    j.head_C.rotation.y=.942-.116*Math.cos(t);
  }
  // The elephant's head leads the lower end of the cord independently
  // of the mahout. Keep the attachment clear of the moving ear flap.
  for(const [side,f] of [['L',-1],['R',1]]){
    const lead=j['lead'+side];
    if(!lead)continue;
    const size=royal?.711:.782,base='cord'+side;
    const start=inRoot(lead,j.mount);
    const hand=inRoot(j['hand'+side],j.mount,new T.Vector3(-.001*f,-.143,.137).multiplyScalar(size));
    for(let i=0;i<8;i++){
      const u=i/7,turn=Math.sin(u*pi);
      const p=j[base+i].position.lerpVectors(start,hand,u);
      p.x+=f*turn*(.341+.096*beat);
      p.y+=turn*(.127-.048*beat);
      p.z-=turn*.052;
    }
    const tangent=new T.Vector3();
    for(let i=0;i<8;i++){
      const a=j[base+Math.max(0,i-1)],b=j[base+Math.min(7,i+1)];
      j[base+i].quaternion.setFromUnitVectors(backwards,tangent.subVectors(b.position,a.position).normalize());
    }
  }
}

function chariot(mesh,t,walk,work,swing,recoil,fall,reach,phase,charge){
  const j=mesh.joints,beat=Math.sin(t),size=-j.footL.rest.y/2.056;
  if(j.mount_T)gait(j,'_T',t/tau,walk,Math.sin(t-.107),work,false,j.mount_T.rest.y/5,fall,charge);
  const egypt=mesh.name==='maryannu_chariot',solo=!j.head_C;
  j.chest.rotation.x=(egypt?.584:solo?.334:.247)+.081*walk*Math.cos(2*t)+.198*work-.21*recoil+.312*fall;
  j.chest.rotation.y=(egypt?-.073:solo?.167:.054)+.041*beat;
  j.head.rotation.x=(egypt?-.501:solo?-.278:-.219)-.027*beat+.267*fall;
  j.head.rotation.y=(egypt?-.063:solo?-.107:.155)+.076*Math.sin(t-.427);
  j.pelvis.position.copy(j.pelvis.rest);
  j.pelvis.rotation.set(0,-.117,0);
  let sole=Infinity;
  for(const [side,f] of [['L',-1],['R',1]]){
    const knee=(egypt?.264:solo?.349:.192)+.037*beat*walk+.032*swing;
    j['thigh'+side].rotation.set(-knee-.127*f,0,.081*f);
    j['shin'+side].rotation.x=2*knee;
    j['foot'+side].rotation.set(.127*f-knee,f*.133,-.081*f);
    sole=Math.min(sole,inRoot(j['foot'+side],j.root,new T.Vector3(0,-.441*size,0)).y);
  }
  if(solo){
    const staff=new T.Quaternion().setFromEuler(new T.Euler(-.264+.13*work+1.236*swing,.031,-.056-.033*beat));
    const grip=new T.Vector3(-2.133-.356*swing,2.904+.083*beat+.162*swing,1.466+.857*swing);
    j.armL.position.x=j.armL.rest.x-(.128+.079*swing)*size;
    reach(j,'L',grip.multiplyScalar(size),staff,1,size,.751);
  }else{
    const guard=-j.footL_C.rest.y/2.056;
    j.pelvis_C.position.y-=egypt?.041:.034;
    j.chest_C.rotation.x=(egypt?.009:.024)+.054*swing+.067*walk*Math.sin(2*t)+.149*fall;
    j.chest_C.rotation.y=(egypt?.119:.086)-.054*Math.cos(t-.176)+.128*swing;
    j.pelvis_C.rotation.y=-.072;
    j.head_C.rotation.y=(egypt?-.167:.062)+.089*beat-.688*swing;
    j.head_C.rotation.x=(egypt?-.063:-.117)-.046*beat;
    for(const [side,f] of [['L',-1],['R',1]]){
      j['thigh'+side+'_C'].rotation.z=f*.033;
      j['foot'+side+'_C'].rotation.z=-f*.033;
    }
    // Lower the Nile archer's bow alongside the near wheel. The second
    // archer holds it ahead of his shoulder on a separate plane.
    const left=new T.Quaternion().setFromEuler(new T.Euler(
      (egypt?-.183:.046)+.112*work+.118*swing,egypt?.365:.427,(egypt?-.213:-.309)-.042*beat));
    const hand=new T.Vector3(egypt?-2.951:-3.006,(egypt?1.219:1.406)+.104*beat+.352*swing,
      (egypt?.226:1.862)+.051*walk+.344*swing);
    if(j.nock_C){
      // Raise the arrow outside the driver. Bring the string back toward
      // the cheek while the archer turns the leading shoulder forward.
      hand.lerp(new T.Vector3(-3.172,egypt?2.851:3.312,2.149),swing);
      hand.x-=1.316*swing*(1-swing);
      hand.y+=.918*swing*(1-swing);
      left.slerp(new T.Quaternion().setFromEuler(new T.Euler(egypt?-.314:-.438,-1.601,-.051,'YXZ')),swing);
    }
    // Keep the lowering hand off the elbow axis throughout the lift.
    // Leave room for the Nile guard's flared bronze breastplate on both sides.
    if(egypt)for(const [arm,side] of [[j.armL_C,-1],[j.armR_C,1]])
      arm.position.x=arm.rest.x+side*.303*guard;
    j.armL_C.position.x-=(egypt?.316:.345)*swing*guard;
    j.armR_C.position.x+=(egypt?.153*swing:.239+.246*swing)*guard;
    reach(j,'L_C',hand.multiplyScalar(guard),left,1,guard,egypt?.327:.481);
    j.armR_C.rotation.set(.197-.106*beat*walk,.084,egypt?.291:.154);
    j.elbowR_C.rotation.x=egypt?-.551+.064*beat:-.633-.106*swing;
    j.handR_C.rotation.set(.076,.043,-.211);
    if(j.nock_C){
      const release=T.MathUtils.smoothstep(phase,.399,.496);
      const pull=swing*(1-release);
      const nock=j.nock_C;
      nock.position.z=nock.rest.z-guard*2.606*pull;
      const at=inRoot(nock,j.chest_C,new T.Vector3(0,0,-2.606*guard*swing*release));
      const gripPoint=new T.Vector3(egypt?.192:.024,2.129,1.96).multiplyScalar(guard);
      at.lerp(gripPoint,1-T.MathUtils.smoothstep(swing,.859,1));
      at.z+=.273*(1-swing)*guard;
      at.x+=.059*T.MathUtils.smoothstep(phase,.413,.631)*swing*guard;
      const wrist=new T.Quaternion().setFromEuler(new T.Euler(-.124,-.481,.056));
      // The drawing elbow swings around the ribcage, with a forward pole
      // that keeps the wrist clear of the collar while the string rises.
      const upper=j.armR_C,fore=j.elbowR_C,palm=j.handR_C;
      const pivot=new T.Vector3(-.001,-.143,.137).multiplyScalar(guard).applyQuaternion(wrist);
      const delta=at.clone().sub(pivot).sub(upper.position);
      const a=fore.position.length(),b=palm.position.length();
      const length=T.MathUtils.clamp(delta.length(),Math.abs(a-b)+.014*guard,a+b-.018*guard);
      delta.normalize();
      const along=(a*a+length*length-b*b)/(2*length);
      const pole=new T.Vector3(1.426,-.634,1.976);
      pole.addScaledVector(delta,-pole.dot(delta)).normalize();
      const joint=delta.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
      const top=new T.Quaternion().setFromUnitVectors(fore.position.clone().normalize(),joint.clone().normalize());
      const end=delta.multiplyScalar(length).sub(joint).applyQuaternion(top.clone().invert());
      const lower=new T.Quaternion().setFromUnitVectors(palm.position.clone().normalize(),end.normalize());
      const grasp=top.clone().multiply(lower).invert().multiply(wrist);
      upper.quaternion.slerp(top,swing);
      fore.quaternion.slerp(lower,swing);
      palm.quaternion.slerp(grasp,swing);
      // The projectile leaves the hand on the release beat. The battle
      // renderer owns the long flight and target hit.
      const arrow=j.shaft_C;
      arrow.position.z=guard*.728*release*swing;
      const show=T.MathUtils.smoothstep(swing,.726,.941)*(1-T.MathUtils.smoothstep(release,.37,.989));
      arrow.scale.setScalar(.0001+.9999*show);
    }
  }
  j.pelvis.position.y+=1.973-sole;
  for(const [side,f] of [['L',-1],['R',1]]){
    if(solo&&f<0)continue;
    const rot=new T.Quaternion().setFromEuler(new T.Euler(-.119,-.244*f,-.076*f));
    const hand=new T.Vector3(solo?1.623:f*1.033-(egypt?(f>0?.286:.445):.253),
      (solo?1.164:egypt?1.414:1.183)+.079*beat+.229*work,
      (solo?2.717:egypt?2.481:2.426)+.132*walk);
    if(egypt||solo){
      // Move the driver's shoulders over the sleeves while leaving the
      // elbow crease visible between the armband and the breastplate.
      const offset=.317+(f>0?.096:.029);
      j['arm'+side].position.x=j['arm'+side].rest.x+offset*f*size;
    }
    reach(j,side,hand.multiplyScalar(size),rot,1,size,(egypt||solo)?.817:.251);
    const palm=inRoot(j['hand'+side],j.root,new T.Vector3(-.001*f,-.143,.137).multiplyScalar(size));
    if(solo||f<0)cords(j,'L',palm);
    if(f>0){
      if(j.mount_T)cords(j,j.bitR_T?'R':'L',palm,'_T');
      else cords(j,'R',palm);
    }
  }
}

export function rideCompany(mesh,t,walk,work,swing,recoil,fall,reach,phase=t/tau,turnWrist,charge){
  const j=mesh.joints;
  const cart=mesh.company.family==='chariot';
  gait(j,'',t/tau,walk,Math.sin(t),work,!!j.trunk,cart?j.mount.rest.y/5:1,fall,charge);
  if(cart)chariot(mesh,t,walk,work,swing,recoil,fall,reach,phase,charge);
  if(j.trunk)elephant(j,t,walk,work,swing,recoil,reach,fall);
  if(mesh.company.family==='ride')ride(mesh,t,walk,work,swing,recoil,fall,reach,phase,turnWrist,charge);
}
