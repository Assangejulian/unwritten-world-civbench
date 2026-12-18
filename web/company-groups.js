import {soles} from './company-soles.js';
import * as T from './vendor/three/three.module.js';
import {gaitAt} from './field-stride.js';

const tau=2*Math.PI;
const hand=(reach,j,side,x,y,z,rx,ry,rz,amount=1,room=0)=>{
  const attitude=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
  reach(j,side,new T.Vector3(x,y,z),attitude,amount,1,room);
};
export function secondActor(j,slot='B'){
  const result={};
  for(const [key,bone] of Object.entries(j))if(key.endsWith('_'+slot))result[key.slice(0,-2)]=bone;
  return result;
}

export function walking(j,phase,weight,size){
  const beat=Math.sin(phase*tau);
  const pelvis=j.pelvis;
  pelvis.position.y+=weight*(.055*Math.cos(phase*tau*2)+gaitAt(phase,8))*size;
  pelvis.position.x+=weight*.068*beat;
  pelvis.rotation.y=.086*beat*weight;
  for(const [side,f] of [['L',-1],['R',1]]){
    const index=side==='L'?0:3;
    const a=gaitAt(phase,index)*weight-f*.156*(1-weight);
    const b=gaitAt(phase,index+1)*weight;
    j['thigh'+side].rotation.set(a,0,f*.076*(1-weight));
    j['shin'+side].rotation.x=b;
    j['foot'+side].rotation.set(-a-b+.742*gaitAt(phase,index+2)*weight,f*.138*(1-weight),-f*.076*(1-weight));
  }
}

// Positions remain in the common root frame, including the assistant's offset.
function followPack(a,b,side,modern,walk){
  // Pull away from the raised handles before swinging past the side pockets.
  const clear=modern?T.MathUtils.smoothstep(walk,0,.307):0;
  const p=new T.Vector3((.681+.541*clear)*side,1.139-1.241*clear,modern?-2.249-.719*clear:-1.964);
  for(const bone of [a.chest,a.pelvis])p.applyQuaternion(bone.quaternion).add(bone.position);
  for(const bone of [b.root,b.pelvis,b.chest])p.sub(bone.position).applyQuaternion(bone.quaternion.clone().invert());
  return p;
}

// Relative to the front rank. The first row places the kneeling figure,
// the second places the helper. All angles are in the same frame as gaitAt.
const blocking={
  machinegun:[.214,.977,-.024,.485,-.064,-.146,-.807,.15,1.422,.536,
              .12,.992,.504,.017,.097,2.317,.223,3.78,.439,-.251,-.176],
  atcrew:[-.673,1.195,-.004,.539,.063,.088,-.575,.073,1.562,.554,
          .934,1.36,.431,-.101,.205,1.418,.632,3.525,.218,-.248,-.328],
  modernat:[.177,.849,.234,.49,-.068,.164,-.433,.187,.755,.526,
            .613,1.407,.579,-.162,0,1.428,-.065,3.476,.421,-.336,.129],
};

function crew(mesh,phase,walk,work,swing,recoil,fall,reach,roll){
  const j=mesh.joints,b=mesh.partner;
  const early=mesh.name==='machinegun',modern=mesh.name==='modernat';
  const t=phase*tau,beat=Math.sin(t);
  // The rim is wider between the two flat resting orientations. Account
  // for that arc before computing the front actor's hand positions.
  const rise=modern?walk*.627:early?.0002:.0004+Math.min(.025,.116*Math.abs(Math.sin(roll)));
  const sit=1-walk;
  const charge=.173*swing+.254*recoil;
  j.pelvis.position.y=2.481+walk*2.069+.038*Math.cos(2*t)*walk-.244*fall;
  const [x,depth,turn,tilt,twist,gaze,knee,width,elbow,forward,
    rearX,rearDepth,rearLean,rearTwist,rearGaze,rearElbow,toe,height,trail,nod,lateral]=blocking[mesh.name];
  j.pelvis.position.x+=.083*walk*beat+x*sit;
  // Lower the pelvis only as far as the bent supporting leg permits.
  const lowerRise=(Math.cos(.252)-Math.cos(knee-.043))*1.936;
  // The cloth over the supporting knee extends below the joint. Blend out
  // its measured thickness before the shoes take the full load.
  const kneePad=early?0:modern?.016:.027;
  j.pelvis.position.y+=sit*(kneePad*sit-lowerRise);
  j.pelvis.position.z-=sit*depth;
  j.pelvis.rotation.y=turn*sit;
  const lean=sit*tilt+walk*(modern?.382:early?.505:.629);
  j.chest.rotation.set(.034+lean-.179*charge+.072*swing-.102*recoil+.934*fall,twist*sit+.052*beat*walk,-.623*fall);
  j.head.rotation.set(.037-lean*.666+.083*work+.052*beat,gaze-.128*swing+.061*beat,0);
  for(const [side,f] of [['L',-1],['R',1]]){
    const index=side==='L'?0:3;
    const raised=side==='R'&&!modern;
    const hip=raised?-1.607-.514*lowerRise:knee+.043*f;
    const shin=raised?-.031:modern&&f>0?1.525:1.496;
    const upper=j['thigh'+side],lower=j['shin'+side],shoe=j['foot'+side];
    const bend=modern?.13:early?.211:.309;
    upper.rotation.set(hip*sit+(gaitAt(phase,index)*.636-bend)*walk,(modern?-.209:f>0?.389:0)*f*sit,f*(width*sit+.066*walk),'YXZ');
    lower.rotation.x=(shin-hip)*sit+(.812*gaitAt(phase,index+1)+2*bend)*walk;
    shoe.rotation.set((raised?-shin:2.696-shin)*sit+walk*(.74*gaitAt(phase,index+2)-
      .636*gaitAt(phase,index)-.812*gaitAt(phase,index+1)-bend),f*.096*sit,-f*(width*sit+.066*walk));
    if(raised&&sit){
      // The standing foot takes weight across the whole ball of the foot.
      // Undo the knee's sideways turn before blending into the rolling step.
      const flat=j.pelvis.quaternion.clone().multiply(upper.quaternion)
        .multiply(lower.quaternion).invert().multiply(new T.Quaternion()
          .setFromAxisAngle(new T.Vector3(0,1,0),turn+.418));
      shoe.quaternion.slerp(flat,sit);
    }
  }
  if(!fall)plant(j,walk,1);
  j.pivot.position.z-=charge*.48;
  j.pivot.rotation.x=-.094*swing+.044*work+walk*(modern?.068:early?.361:.631);
  j.dais.position.y+=rise;
  j.dais.position.x+=lateral*sit;
  j.dais.position.z+=forward*sit+(modern?1.038:1.225)*walk;
  // Compute the reach against the stable hold. During collapse the hands
  // let go before the torso pitches past the elbow pole.
  const basis=new T.Quaternion().setFromEuler(new T.Euler(
    j.chest.rotation.x-.934*fall,j.chest.rotation.y,j.chest.rotation.z+.623*fall));
  for(const [side,f] of [['L',-1],['R',1]]){
    const point=new T.Vector3(.626*f,-.053+.071*f-.058*work,-1.904)
      .applyQuaternion(j.pivot.quaternion).add(j.pivot.position).add(j.dais.position)
      .sub(j.pelvis.position).applyQuaternion(j.pelvis.quaternion.clone().invert())
      .sub(j.chest.position).applyQuaternion(basis.clone().invert());
    j['arm'+side].rotation.set(walk*(.344*f*beat-.216),0,.318*f);
    j['elbow'+side].rotation.x=-.772;
    hand(reach,j,side,point.x,point.y,point.z,-.559-lean,-f*.387,f*.283,1-T.MathUtils.smoothstep(fall,0,.784),elbow);
  }
  const cycle=phase+.484;
  walking(b,cycle,walk,.968);
  b.pelvis.position.y-=sit*(b.pelvis.position.y-height);
  b.pelvis.position.x-=sit*rearX;
  b.pelvis.position.z-=sit*rearDepth+.628*walk;
  b.chest.rotation.set(.104+.053*beat+.056*work-.038*recoil+.612*fall+sit*rearLean,
                        rearTwist+.093*Math.sin(t+.636),.049-.338*fall);
  b.head.rotation.set(nod*sit+.075*work+.083*Math.sin(t+.881)-.042*walk,rearGaze+.132*beat,0);
  // Solve each planted ankle independently from the helper's hip height.
  const leadHip=-Math.acos((height-.436-1.978)/1.936);
  const trailingShin=Math.acos((height-.442-1.92*Math.cos(trail))/1.988);
  for(const [side,f] of [['L',-1],['R',1]]){
    const hip=f>0?trail:leadHip;
    const shin=f>0?trailingShin:.157;
    if(f<0){
      const turn=b['thigh'+side].rotation;
      turn.set(turn.x,toe*sit,turn.z,'YXZ');
    }
    b['thigh'+side].rotation.z+=.054*f*walk;
    b['foot'+side].rotation.z-=.054*f*walk;
    b['thigh'+side].rotation.x+=sit*(hip+f*.156);
    b['shin'+side].rotation.x+=(shin-hip)*sit;
    b['foot'+side].rotation.x+=sit*(-shin-f*.156);
  }
  // Settle both actors before solving the helper's grip on the pack.
  if(!fall)plant(b,1,.968);
  for(const [side,f] of [['L',-1],['R',1]]){
    b['arm'+side].rotation.z=f*(.142+.092*walk);
    b['arm'+side].rotation.x+=walk*(.227*f*beat-.116);
    b['elbow'+side].rotation.x-=.529;
    const release=modern?T.MathUtils.smoothstep(walk,.053,.706):T.MathUtils.smoothstep(walk,0,.63);
    const join=(1-T.MathUtils.smoothstep(fall,0,.573))*(1-release);
    const point=followPack(j,b,f,modern,walk);
    hand(reach,b,side,point.x,point.y,point.z,-1.014,-.326*f,.359*f,join,rearElbow);
  }
}

// A kneeling boot rolls from the upper edge of its toe box onto its sole.
const boot={heel:[.405,.757,.3175,-.4304],toe:[
  [0,-.4005,1.1465],[.054,-.4,1.141],[0,-.324,1.155],[.055,-.324,1.149],
  [0,-.279,1.152],[.055,-.279,1.146],[.081,-.252,1.135],[0,-.137,1.135],
  [.077,-.137,1.123],[.098,-.137,1.115],[.192,-.137,1.055],
  [.221,-.137,1.027],[.07,-.038,.971],[.09,-.038,.964],[.175,-.038,.911],[.202,-.038,.886]]};
// Maintain a ground contact through the short carrying step. Both ankle
// frames are local to the actor, including the scaled assistant.
function plant(actor,amount,scale){
  const low=shoeContact(actor,actor.root,boot,scale);
  // An intermediate pose must already clear the ground on the way up.
  actor.pelvis.position.y-=Math.min(low,amount*low);
}

// The two dress shoes have different heel widths and raised toe boxes.
// Use one ankle-space profile per shoe at both zoom levels. The heel is an
// ellipse, the toe samples are the outer edges of the curved forefoot.
const oxford={heel:[.3058,.3022,-.220,-.4481],toe:[
  [.2852,-.4333,.6559],[.2484,-.4338,.7607],[.2051,-.4297,.8511],[.1573,-.4233,.9245]]};
const pump={heel:[.2000,.2010,-.2138,-.4356],toe:[
  [.1757,-.4158,.8273],[.1348,-.4106,.8986]]};
export function soleContact(mesh,actor){
  // Allow for the last digit in the quantized support points.
  if(!mesh.joints.press)return shoeContact(actor,mesh,soles[mesh.name]??boot,1)-.000012;
  return shoeContact(actor,mesh,actor===mesh.partner?pump:oxford,1);
}
function shoeContact(actor,frame,profile,scale){
  const {heel,toe}=profile;
  const origin=new T.Vector3(),up=new T.Vector3(),rotation=new T.Quaternion();
  let low=Infinity;
  for(const side of ['L','R']){
    origin.set(0,0,0);
    rotation.identity();
    for(let b=actor['foot'+side];b!==frame;b=b.parent){
      origin.applyQuaternion(b.quaternion).add(b.position);
      rotation.premultiply(b.quaternion);
    }
    // Project world up into the ankle frame to include lateral roll.
    up.set(0,1,0).applyQuaternion(rotation.invert());
    let edge=Infinity;
    if(heel){
      const [width,depth,center,height]=heel;
      edge=height*up.y+center*up.z-Math.hypot(width*up.x,depth*up.z);
    }
    for(const [x,y,z] of toe)edge=Math.min(edge,y*up.y+z*up.z-x*Math.abs(up.x));
    low=Math.min(low,origin.y+scale*edge);
  }
  return low;
}

function interview(mesh,phase,walk,work,swing,recoil,fall,reach){
  const j=mesh.joints,b=mesh.partner;
  const t=phase*tau,v=Math.sin(t+.54),focus=work+.648*swing;
  const lift=.114*focus+.052*v-.129*recoil-.172*walk;
  const quiet=1-walk;
  j.pelvis.rotation.y-=.167*quiet;
  j.pelvis.position.x-=.286*walk;
  j.chest.rotation.y-=.271*quiet;
  j.head.rotation.y=.285+.052*v-.211*walk;
  j.head.rotation.x=-.169+.036*v-.093*focus;
  j.press.scale.setScalar(.842);
  j.press.position.set(.629+v*.014,3.812+lift,1.741+.091*walk);
  j.press.rotation.set(-.085-.074*focus+.098*walk,.266+.042*v-.173*walk,.01*v,'YXZ');
  for(let i=0;i<2;i++)j['reel'+i].rotation.x=-t*2;
  // Local crank and grip centres follow the rotating camera through each take.
  for(const [side,x,y,z] of [['L',-1.053,-1.362,-.26],['R',.566,-.985,-.078]]){
    const target=new T.Vector3(x,y,z).multiply(j.press.scale)
      .applyQuaternion(j.press.quaternion).add(j.press.position);
    const left=side==='L';
    const grip=left?new T.Quaternion(-.197,.186,.686,.675):new T.Quaternion(-.1381,-.3472,-.0698,.92495);
    if(!left)grip.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-.421));
    reach(j,side,target,grip.normalize().premultiply(j.press.quaternion),1-.67*fall,1,left?.19:.239);
  }
  if(!b)return; // The Rigify interview party supplies its own reporter.
  b.root.position.x+=1.047+.24*walk;b.root.position.z-=1.204+.017*walk;
  walking(b,phase+.389,walk,.972);
  b.pelvis.rotation.y-=.231*quiet;
  for(const [side,f] of [['L',-1],['R',1]]){
    b['thigh'+side].rotation.x+=.093*f*quiet;
    b['foot'+side].rotation.x-=.093*f*quiet;
  }
  b.head.rotation.set(-.143+.041*v+.102*walk,.253+.087*v+.083*focus,-.034+.026*v);
  b.chest.rotation.set(-.013+.069*walk-.126*recoil,-.176+.057*v+.169*walk,.017*v);
  const voice=1-.61*fall;
  const up=new T.Quaternion().setFromEuler(new T.Euler(-.237-.078*focus,.016,-.399));
  const hold=up.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),1.381));
  const palm=new T.Vector3(.064,2.034+.076*v+.162*work-.173*walk,1.653);
  reach(b,'L',palm,hold,voice,1,.764);
  b.voice.position.set(.001,-.143,.137);
  b.voice.quaternion.copy(hold.invert()).multiply(up);
  b.voice.scale.y=1.328;
  b.armR.rotation.x=(.476*v-.19)*walk;
  b.armR.rotation.z=.142*walk;
  b.elbowR.rotation.x=-.322;
  hand(reach,b,'R',2.046+.158*v+.193*focus,1.772+.194*v+.281*focus,1.114+.256*work,
      -.081+.142*v,2.187+.129*v,-1.488+.161*focus,voice*(1-.936*walk));
  for(let i=0;i<4;i++){
    const finger=b['digit'+i+'R'];
    if(finger){
      finger.rotation.z=.103-.061*i-.134*Math.sin(t+.296*i);
      finger.rotation.x=-.131+.078*i;
    }
  }
}

export function animateGroup(mesh,phase,walk,work,swing,recoil,fall,reach,roll=phase*tau*walk){
  const j=mesh.joints;
  if(j.dais)crew(mesh,phase,walk,work,swing,recoil,fall,reach,roll);
  if(j.press)interview(mesh,phase,walk,work,swing,recoil,fall,reach);
}
