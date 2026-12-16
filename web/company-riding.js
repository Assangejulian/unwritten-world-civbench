// Two-link leg solve in the mount frame. Stance travels at constant speed,
// swing changes direction with a continuous velocity at both contacts.
import * as T from './vendor/three/three.module.js';
const pi=Math.PI,tau=pi*2;
const acos=x=>Math.acos(T.MathUtils.clamp(x,-1,1));
const angle=v=>Math.atan2(v.z,-v.y);
function leg(hip,knee,hoof,phase,walk,stance,delta,lift,stride,contact){
  const step=(phase%1+1)%1;
  const swing=Math.max(0,(step-contact)/(1-contact));
  const clearance=Math.sin(pi*swing)**2;
  const progression=swing-Math.sin(tau*swing)/tau;
  const x=(.5-step/contact+progression/contact)*stride*walk+stance*(1-walk);
  const a=knee.rest,b=hoof.rest,al=Math.hypot(a.y,a.z),bl=Math.hypot(b.y,b.z);
  const height=-a.y-b.y+delta-lift*clearance*walk;
  const z=a.z+b.z+x;
  const length=Math.min(al+bl-.0001,Math.hypot(z,height));
  const phi=Math.atan2(z,height),f=hip.name.startsWith('fore')?1:-1;
  const upper=phi+f*acos((length*length+al*al-bl*bl)/(2*length*al));
  const lower=phi-f*acos((length*length+bl*bl-al*al)/(2*length*bl));
  hip.rotation.x=angle(a)-upper;
  knee.rotation.x=angle(b)-lower-hip.rotation.x;
  hoof.rotation.x=-hip.rotation.x-knee.rotation.x+.62*walk*clearance*(1-swing);
}
// Bridle nod, fore and hind stance, and the angle of the tail at rest.
const carriage={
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

function gait(j,suffix,phase,walk,beat,work,heavy,size){
  const actor=j.root.parent,key=actor.name;
  const egypt=key==='maryannu_chariot',pair=!!j.mount_T;
  const m=j['mount'+suffix],lead=suffix?(egypt?-.272:key==='heavychariot'?-.149:-.201):0;
  const cycle=phase+lead,d=cycle*tau;
  const delta=size*(-.059+(-.226+.044*Math.cos(2*d+.381))*walk);
  m.position.y=m.rest.y+delta;
  const head=j['bridle'+suffix],tail=j['tail'+suffix];
  const stance=carriage[key];
  head.rotation.x=(stance?.[0]??0)+(heavy?.028:.073)+(heavy?.024:.039)*beat+.091*walk*Math.cos(2*d+.479)+.133*work;
  head.rotation.y=.041*Math.sin(d+.729)*(1-.571*walk);
  if(key==='heavychariot'){
    head.rotation.x+=suffix?-.057:.089;
    head.rotation.y+=suffix?.167:.212;
  }
  if(tail){
    tail.rotation.x=(stance?.[3]??.053)+.249*walk+.087*Math.cos(d-.593);
    tail.rotation.z=.171*Math.sin(d+.427)+.089*walk*Math.cos(2*d);
    if(pair)tail.rotation.z+=suffix?.202:-.159;
  }
  const order=heavy?[0,.5,.25,.75]:[0,.5,.064,.564];
  for(const [i,key] of ['foreL','foreR','hindR','hindL'].entries()){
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
    leg(j[key+suffix],j[key+'Leg'+suffix],j[key+'Hoof'+suffix],
      cycle+order[i],walk,rest*size,delta-high*size,
      (heavy?.533:egypt?1.167:1.031)*size,(heavy?2.31:2.883)*size,heavy?.657:.548);
  }
}

function inRoot(b,root,p=new T.Vector3()){
  while(b!==root){p.applyQuaternion(b.quaternion).add(b.position);b=b.parent;}
  return p;
}

// Sections in the mount frame. The two traces run outside the chariot
// team. A single-handed rider gathers the far rein over the withers.
const traceWidth=[0,.982,1.342,1.623,1.641,1.616,1.403,.648,0];
const traceRise=[0,.231,.598,.992,1.196,1.066,.934,.663,0];
const cheek=[0,.883,1.126,1.301,1.387,1.434,1.383,1.231,0];
const gather=[0,.112,.269,.434,.591,.738,.872,.958,1];
const backwards=new T.Vector3(0,0,-1);
function cords(j,side,target,suffix=''){
  const start=j['bit'+side+suffix],m=j['mount'+suffix];
  if(!start)return;
  const bit=inRoot(start,m),end=target.clone().sub(inRoot(m,j.root));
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
      p.y+=traceRise[n]*(heavy?.852:name==='maryannu_chariot'?1.122:.612);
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
  knight:[2.522,.196,1.681,1.167,1.612,-.03,.291,.777],
  camelrider:[2.268,.62,1.827,-.367,1.517,-.041,.061,.823],
  mamluk_knight:[2.301,.633,2.295,.281,2.069,.399,.541,.872],
  cavalry:[2.584,.226,1.496,.345,2.492,.984,.132,.858],
};

// For upright silhouettes the roll is relative to the animated prop,
// allowing the bent wrist to follow the elbow through the entire turn.
const outriders={
  han_cavalry:[3.236,0.51,0.552,-0.076,0.283,0.157,0.21,0.143,0.876,0.014,-0.324],
  xuanjia_knight:[2.126,0.945,2.223,-0.34,-0.284,0.187,0.218,0.226,0.589,-0.175,-0.475],
  hetairoi:[2.654,0.983,1.756,0.097,-0.213,0.125,0.257,0.139,0.231,-0.038,0.069],
  cossack:[2.776,1.499,2.084,0.081,-0.318,0.036,0.261,0.185,0.343,0.045,-0.085],
  mandekalu_cavalry:[1.396,1.416,2.462,0.25,-0.483,0.327,0.258,0.245,-0.369,-0.165,-0.084],
  keshig:[2.977,0.274,0.548,1.179,0.616,-0.507,-0.146,0.075,1.152,-0.021,0.042],
};

// Shoulder turn and pitch, sight line, and resting nod. The scouts sit
// forward above the hips while the parade riders stay upright in the stirrups.
const seat={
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

function ride(mesh,t,walk,work,swing,recoil,fall,reach){
  const j=mesh.joints,id=mesh.name,a=mesh.company;
  const beat=Math.sin(t+mesh.cadence);
  const size=-j.footL.rest.y/1.867,free=1-Math.max(recoil,fall);
  j.pelvis.position.y=j.pelvis.rest.y+walk*size*(.068-.086*Math.cos(2*t));
  j.pelvis.rotation.set(.018+.044*walk,.036*beat,-.034*Math.cos(t)*walk);
  const [turn,lean,look,raise]=seat[id];
  const near=mesh.scale.x<0?1:-1;
  j.chest.rotation.x=lean+(.091+.043*beat)*walk+.187*swing+.168*work-.182*recoil;
  j.chest.rotation.y=near*turn-.127*swing+.026*beat;
  // Let the gaze settle on the path before the shoulders complete each turn.
  const focus=1-.72*Math.max(walk,swing,recoil,work);
  j.head.rotation.x=raise-lean-.069*walk+.092*work+.026*Math.sin(t+.761);
  j.head.rotation.y=near*(look-turn-.138*swing)+(.029+.064*focus)*Math.sin(t+.483);
  j.head.rotation.z=near*(.021+.026*Math.cos(t-.772))*focus;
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
  const far=j.held?.parent===j.handL;
  const shield=id==='knight'||id==='camelrider'||id==='mandekalu_cavalry';
  const knight=id==='knight',emir=id==='mamluk_knight';
  const left=new T.Quaternion().setFromEuler(new T.Euler(.091,knight?-.259:shield?id==='camelrider'?-.288:-.446:.161,shield?.082:1.176));
  const grip=knight?new T.Vector3(-2.653,1.271,.565):emir?new T.Vector3(-1.916,1.202,1.478):
    shield?new T.Vector3(id==='camelrider'?-2.348:-2.217,1.038,.614):
    id==='cossack'?new T.Vector3(-2.109,.89,1.514):
    id==='cuirassier'?new T.Vector3(-2.023,1.096,1.244):
    id==='cavalry'?new T.Vector3(-2.022,1.033,1.34):
    id==='hetairoi'?new T.Vector3(-2.258,1.146,1.193):
    id==='keshig'?new T.Vector3(-1.887,1.023,1.422):
    id==='xuanjia_knight'?new T.Vector3(-1.566,.927,1.672):
    new T.Vector3(-1.837,1.021,1.358);
  grip.y+=.047*beat-.121*work;
  grip.z+=.089*walk;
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
  reach(j,far?'R':'L',grip.multiplyScalar(size),left,shield?1-fall:1,size,emir?1.113:knight?.508:shield?0:id==='cossack'||id==='cuirassier'?.158:.303);
  const lift=outriders[id];
  if(lift){
    const [x,y,z,room,tilt,side,rise,sweep,roll,bend,cant]=lift;
    const f=far?-1:1;
    const p=new T.Vector3(f*(x+.097*swing),y+.052*beat+.31*swing+.162*work+.083*recoil,
      z+.184*swing-.088*recoil).multiplyScalar(size);
    const orientation=new T.Quaternion().setFromEuler(new T.Euler(tilt+rise*swing+.106*work,
      -.072*f*swing,f*(side+sweep*swing+.028*walk*beat)));
    const palm=orientation.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(bend,roll*f,cant*f)));
    reach(j,far?'L':'R',p,palm,1,size,room);
    j.held.quaternion.copy(palm).invert().multiply(orientation);
  }else{
    const carry=saddlePose[id];
    const p=carry?new T.Vector3(carry[0],carry[1],carry[2]):
      id==='cuirassier'?new T.Vector3(1.681,.394,1.912):new T.Vector3(1.177,.819,1.864);
    if(id==='cavalry')p.x+=.294*recoil;
    p.y+=.065*beat+swing*.57+work*.34;
    p.z+=.341*swing;
    const rot=new T.Quaternion().setFromEuler(new T.Euler(.068,-.152,
      id==='cavalry'||id==='cuirassier'?-.097:!j.held?-1.01:-.073));
    reach(j,'R',p.multiplyScalar(size),rot,carry?1:free,size,carry?.[3]??.201);
    if(j.held&&carry){
      const dir=new T.Euler(carry[4]-carry[7]*swing-.344*work,carry[5]-.081*swing,carry[6],'YXZ');
      j.held.quaternion.copy(rot).invert().multiply(new T.Quaternion().setFromEuler(dir));
    }
  }
  for(const side of ['L','R']){
    const right=far||(side==='R'&&!j.held);
    const hand=inRoot(right?j.handR:j.handL,j.root,
      new T.Vector3(right?-.001:.001,-.143,.137).multiplyScalar(size));
    cords(j,side,hand);
  }
}

function elephant(j,t,walk,work,swing,recoil,reach){
  const beat=Math.sin(t),taste=Math.cos(t),signal=Math.max(work,swing),royal=!!j.root_C;
  j.bridle.rotation.x=.021*beat+.036*walk*Math.cos(2*t)-.098*signal;
  j.trunk.rotation.x=-.033+.044*Math.cos(t-.238)-.319*signal;
  j.trunk.rotation.z=.069*Math.sin(t+.414);
  for(let i=1;i<=3;i++){
    const joint=j['trunk'+i];
    joint.rotation.x=-.059+.108*Math.cos(t-.594*i)-(.107+.044*i)*signal;
    joint.rotation.z=.043*Math.sin(t-.367*i);
  }
  for(const [side,f] of [['L',-1],['R',1]]){
    const ear=j['ear'+side];
    ear.rotation.y=f*(.043+.093*Math.sin(t+.479*f)+.058*signal);
    ear.rotation.z=f*(.049*beat-.047*signal);
    const size=royal?.711:.782,raised=!royal&&side==='R';
    j['shin'+side].rotation.x=(royal?.129:.174)+.021*beat+.037*signal;
    j['foot'+side].rotation.x=-.116;
    const rot=new T.Quaternion().setFromEuler(new T.Euler(raised?.092:.231,-.183*f,raised?-.116:-.214*f));
    const target=new T.Vector3(raised?1.534:f*1.271,(raised?1.928:royal?.924:.878)+.116*walk*beat+.437*signal,
      (raised?1.714:1.541)+.113*walk);
    const shoulder=j['arm'+side];
    shoulder.position.x=shoulder.rest.x+.103*f*size;
    reach(j,side,target.multiplyScalar(size),rot,1-.198*recoil,size,.161);
    if(royal){
      const p=new T.Vector3(f===1?1.793:-1.17,f===1?1.341:1.437,f===1?1.094:2.027);
      p.y+=.084*beat+.241*signal;
      const q=new T.Quaternion().setFromEuler(new T.Euler(f===1?.086:-.092,f===1?0:-.29,f===1?.313:.069));
      reach(j,side+'_C',p.multiplyScalar(.598),q,1,.598);
    }
  }
  j.chest.rotation.x=(royal?.276:.238)+.082*walk*taste+.098*signal-.287*recoil;
  j.chest.rotation.y=(royal?-.282:-.415)+.043*beat;
  j.head.rotation.x=(royal?-.209:-.176)-.062*beat;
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
    }
    j.chest_C.rotation.x=.034*beat+.061*walk-.113*signal;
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

function chariot(mesh,t,walk,work,swing,recoil,fall,reach){
  const j=mesh.joints,beat=Math.sin(t),size=-j.footL.rest.y/2.056;
  if(j.mount_T)gait(j,'_T',t/tau,walk,Math.sin(t-.107),work,false,j.mount_T.rest.y/5);
  const egypt=mesh.name==='maryannu_chariot',solo=!j.head_C;
  j.chest.rotation.x=(egypt?.584:solo?.334:.247)+.081*walk*Math.cos(2*t)+.198*work-.21*recoil;
  j.chest.rotation.y=(egypt?-.073:solo?.167:.054)+.041*beat;
  j.head.rotation.x=(egypt?-.501:solo?-.278:-.219)-.027*beat;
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
    const staff=new T.Quaternion().setFromEuler(new T.Euler(-.364+.13*work+.291*swing,.086,-.056-.033*beat));
    const grip=new T.Vector3(-2.133,2.904+.083*beat+.116*swing,1.466+.234*swing);
    reach(j,'L',grip.multiplyScalar(size),staff,1,size,.487);
  }else{
    const guard=-j.footL_C.rest.y/2.056;
    j.chest_C.rotation.x=(egypt?.009:.024)+.117*swing+.067*walk*Math.sin(2*t);
    j.chest_C.rotation.y=(egypt?.119:.086)-.054*Math.cos(t-.176)+.136*swing;
    j.pelvis_C.rotation.y=-.072;
    j.head_C.rotation.y=(egypt?-.167:.062)+.089*beat;
    j.head_C.rotation.x=(egypt?-.063:-.117)-.046*beat;
    for(const [side,f] of [['L',-1],['R',1]]){
      j['thigh'+side+'_C'].rotation.z=f*.033;
      j['foot'+side+'_C'].rotation.z=-f*.033;
    }
    // Lower the Nile archer's bow alongside the near wheel. The second
    // archer holds it ahead of his shoulder on a separate plane.
    const left=new T.Quaternion().setFromEuler(new T.Euler(
      (egypt?-.183:.046)+.112*work+.118*swing,egypt?.365:.427,(egypt?-.213:-.309)-.042*beat));
    const hand=new T.Vector3(egypt?-2.604:-2.831,(egypt?.648:1.406)+.104*beat+.352*swing,
      (egypt?.226:1.862)+.051*walk+.344*swing);
    // Keep the lowering hand off the elbow axis throughout the lift.
    // Leave room for the Nile guard's flared bronze breastplate on both sides.
    if(egypt)for(const [arm,side] of [[j.armL_C,-1],[j.armR_C,1]])
      arm.position.x=arm.rest.x+side*.303*guard;
    reach(j,'L_C',hand.multiplyScalar(guard),left,1,guard,egypt?.254:.481);
    j.armR_C.rotation.set(.197-.106*beat*walk,.084,egypt?.291:.154);
    j.elbowR_C.rotation.x=egypt?-.551+.064*beat:-.633-.106*swing;
    j.handR_C.rotation.set(.076,.043,-.211);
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
      const offset=(solo?.294:.289)+(f>0?.057:.021);
      j['arm'+side].position.x=j['arm'+side].rest.x+offset*f*size;
    }
    reach(j,side,hand.multiplyScalar(size),rot,1,size,(egypt||solo)?.712:.191);
    const palm=inRoot(j['hand'+side],j.root,new T.Vector3(-.001*f,-.143,.137).multiplyScalar(size));
    if(solo||f<0)cords(j,'L',palm);
    if(f>0){
      if(j.mount_T)cords(j,j.bitR_T?'R':'L',palm,'_T');
      else cords(j,'R',palm);
    }
  }
}

export function rideCompany(mesh,t,walk,work,swing,recoil,fall,reach){
  const j=mesh.joints;
  const cart=mesh.company.family==='chariot';
  gait(j,'',t/tau,walk,Math.sin(t),work,!!j.trunk,cart?j.mount.rest.y/5:1);
  if(cart)chariot(mesh,t,walk,work,swing,recoil,fall,reach);
  if(j.trunk)elephant(j,t,walk,work,swing,recoil,reach);
  if(mesh.company.family==='ride')ride(mesh,t,walk,work,swing,recoil,fall,reach);
}
