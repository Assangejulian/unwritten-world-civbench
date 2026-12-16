import * as T from './vendor/three/three.module.js';

const {sin,cos,PI}=Math;
const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const blend=T.MathUtils.lerp;
const V=T.Vector3,Q=T.Quaternion;
const axisX=new V(1,0,0),axisY=new V(0,1,0);
const sole=.792;
export const titanStride=8;

// Place the knee on the circle between the hip and the ankle. The two
// knee guides point outwards by different amounts in the painted stance.
function bend(hip,knee,ankle,reach,pole){
  const a=knee.rest.length(),b=ankle.rest.length();
  const d=reach.length(),along=(a*a-b*b+d*d)/(2*d);
  const axis=reach.clone().normalize();
  const joint=pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    .multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(axis,along);
  const shank=reach.sub(joint).normalize();
  hip.quaternion.setFromUnitVectors(knee.rest.clone().normalize(),joint.normalize());
  knee.quaternion.copy(hip.quaternion).invert()
    .multiply(new Q().setFromUnitVectors(ankle.rest.clone().normalize(),shank));
}

function stamp(j,n,t,walk,close){
  const hip=j['leg'+n],knee=j['knee'+n],ankle=j['pad'+n];
  const u=t/(2*PI)+(n<0?.78:.28),cycle=u-Math.floor(u);
  const step=ease(.56,1,cycle),lift=sin(PI*step)*walk;
  const advance=(.28-cycle+step)*titanStride;
  const reach=new V(blend(n<0?-3.303:2.59,n*2.368,walk),sole+(close?.709:1.06)*lift,
                     blend(n<0?-.211:.589,advance,walk)).sub(j.root.position).sub(hip.rest);
  bend(hip,knee,ankle,reach,new V(blend(n<0?-.224:.313,.398*n,walk),0,1));
  ankle.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert()
    .multiply(new Q().setFromAxisAngle(axisY,blend(n<0?-.211:.256,n*.052,walk)))
    .multiply(new Q().setFromAxisAngle(axisX,.239*lift*cos(PI*step)));
}

// Distance from the ankle to the support plane along the toe bevel.
function toeHeight(c,s){
  return Math.max(sole*c+1.807*s,.729*c+2.215*s,.71*c+2.304*s,.594*c+2.338*s);
}

function plantKnee(j,p,dip,tip){
  const hip=j['leg-1'],knee=j['knee-1'],pad=j['pad-1'];
  const fold=ease(.115,.405,p);
  const pitch=blend(-.197,1.057,tip);
  const lower=hip.quaternion.clone().multiply(knee.quaternion);
  const foot=lower.clone().multiply(pad.quaternion);
  hip.quaternion.slerp(new Q().setFromAxisAngle(axisX,pitch),dip);
  lower.slerp(new Q().setFromAxisAngle(axisX,1.623),fold);
  foot.slerp(new Q().setFromAxisAngle(axisX,1.571),ease(.209,.405,p));
  knee.quaternion.copy(hip.quaternion).invert().multiply(lower);
  pad.quaternion.copy(lower).invert().multiply(foot);
  const cap=knee.rest.clone().applyQuaternion(hip.quaternion).add(hip.rest);
  const ankle=pad.rest.clone().applyQuaternion(lower).add(cap);
  const y=axisY.clone().applyQuaternion(foot.invert());
  const soleHeight=toeHeight(y.y,-y.z)+.982*Math.abs(y.x);
  j.root.position.y=-Math.min(ankle.y-soleHeight,cap.y-1.267);
  j.root.position.z+=dip*(1.18-cap.z);
}

// The opposite foot reaches forward and sweeps around the torso. Once
// it lands, synchronize the two knee pivots for the forward roll.
function trailKnee(j,p,buckle,lunge){
  const {leg1:hip,knee1:knee,pad1:pad}=j;
  const roll=ease(.514,.685,p);
  const angle=roll*PI/2;
  const height=toeHeight(cos(angle),sin(angle));
  const slide=sin(lunge*PI)*.337+sin(buckle*PI)*.182+.244*sin(PI*ease(.57,.677,p));
  const sweep=1.131*sin(buckle*PI)+1.04*sin(PI*ease(.413,.691,p));
  const target=new V(blend(2.59+1.126*lunge,1.971,buckle)+sweep,height+slide,
                     blend(.589+2.653*lunge,-1.949,buckle));
  const orient=new Q().setFromAxisAngle(axisY,.256*(1-buckle))
    .multiply(new Q().setFromAxisAngle(axisX,angle));
  const lower=new Q().setFromAxisAngle(axisX,1.623+.035*sin(PI*ease(.59,.688,p)));
  const thigh=j['leg-1'].quaternion;
  const lateral=.663*sin(PI*buckle)+.227*sin(PI*ease(.522,.663,p));
  const guide=new V(blend(.313+.795*lunge,-.12,ease(.314,.614,p))+lateral,0,1);
  bend(hip,knee,pad,target.sub(j.root.position).sub(hip.rest),guide);
  const land=ease(.564,.696,p);
  const shank=hip.quaternion.clone().multiply(knee.quaternion).slerp(lower,land);
  hip.quaternion.slerp(thigh,land);
  knee.quaternion.copy(hip.quaternion).invert().multiply(shank);
  pad.quaternion.copy(shank).invert().multiply(orient);
}

// Roll over the toes onto the knee cups, then pitch forward over the
// planted knees. The torso and shoulder stops arrive at separate times.
function collapse(j,p){
  const dip=ease(.083,.423,p),tip=ease(.507,.942,p);
  const buckle=ease(.338,.689,p),lunge=ease(.045,.358,p);
  const stop=ease(.855,.94,p)*(1-ease(.94,1,p));
  const roll=1.484*tip+.014*stop;
  plantKnee(j,p,dip,tip);
  trailKnee(j,p,buckle,lunge);
  j.body.rotation.x+=roll-.278*ease(.013,.152,p)*(1-ease(.152,.276,p))+.245*dip*(1-tip);
  j.body.rotation.y*=1-dip;
  j.body.position.x-=.186*lunge*(1-buckle);
  j.head.rotation.x+=.315*dip-.586*tip;
  for(const n of [-1,1]){
    const arm=j['arm'+n],hinge=j['hinge'+n];
    const over=ease(n<0?.152:.085,n<0?.467:.334,p);
    const catchFall=tip**(n<0?1.59:1.44);
    const spread=n<0?.23*tip:blend(.669,.08,tip);
    const shoulder=new T.Euler(-.271-tip*(n<0?1.398:1.423),n*.025,n*(.049+spread));
    arm.quaternion.slerp(new Q().setFromEuler(shoulder),over);
    const palm=new T.Euler(n<0?-.133-1.111*catchFall:-.332-.518*catchFall,
                            (n<0?.41:-.161)*tip,n*.028,'YXZ');
    const frame=j.body.quaternion.clone().multiply(arm.quaternion);
    hinge.quaternion.slerp(frame.invert().multiply(new Q().setFromEuler(palm)),over);
  }
}

export function strideMachine(j,t,walk,action,p,recoil){
  // Keep the iris free during a close strike. During the pulse the
  // bracing arm arrives a fraction later and clears the lens first.
  const pulse=action==='attack'||action==='work';
  const brace=pulse?ease(.014,.343,p)*(1-ease(.753,.992,p)):0;
  const close=action==='strike';
  const punch=close?ease(.237,.412,p)*(1-ease(.453,.819,p)):0;
  const gather=close?ease(.034,.189,p)*(1-ease(.232,.426,p)):0;
  const down=action==='death';
  const beat=sin(t),sway=walk*cos(t),stride=walk*beat;
  const settle=down?ease(.025,.411,p):0;
  const idle=1-Math.max(walk,brace,punch,gather,recoil,settle);
  const {root,body}=j;
  root.position.y+=-.446+walk*(-.346+.16*cos(2*t))-.271*brace-.226*gather-.094*punch-.248*recoil;
  root.position.x-=.277*sway+.277*gather-.211*punch;
  root.position.z+=.206*punch-.201*gather;
  body.position.y-=.019;
  body.position.z+=.209;
  body.rotation.y=.065*idle+.052*beat*(1-.87*brace)+.141*stride+.457*brace+.39*punch-.204*gather;
  body.rotation.x=.078+.024*sin(2*t)*(1-.812*brace)-.018*brace-.246*recoil+.157*punch-.077*gather;
  body.rotation.z=.038*sway+.102*recoil+.024*brace;
  j.head.position.y+=.062;
  j.head.position.z+=.054;
  j.head.rotation.y=.133*sin(t+.518)-body.rotation.y*(.64+.204*brace)-.087*idle;
  j.head.rotation.x=.033*cos(t)-.044+.055*walk-.046*brace-.14*punch;
  for(const n of [-1,1]){
    stamp(j,n,t,walk,close);
    const hand=n<0,arm=j['arm'+n],elbow=j['hinge'+n];
    arm.position.y+=(hand?.204:-.199)*idle;
    arm.position.x+=n*.332*brace;
    arm.position.z+=(hand?1.267:.584)*brace;
    arm.rotation.set(
      (hand?.247:.048)+.295*n*stride+.052*sin(t+.38*n)+(hand?-.921*punch+.327*gather:.241*punch),
      hand?-.026:-.03,
      (hand?-.154:.085)+n*(.214*gather-.047*punch));
    elbow.rotation.set((hand?-.616:-.156)-.063*sin(t-.217*n)-(hand?.623*gather+.349*punch:0),0,hand?-.174:.051);
    if(brace){
      const lift=hand?ease(.046,.368,p)*(1-ease(.702,.962,p)):brace;
      arm.quaternion.slerp(new Q().setFromEuler(hand?
        new T.Euler(-1.498,.294,.472):new T.Euler(-1.46,-.073,-.24)),lift);
      elbow.quaternion.slerp(new Q().setFromEuler(hand?
        new T.Euler(-.253,.627,.38):new T.Euler(.18,-.59,-.07)),lift);
    }
    if(hand){
      j['clutch-1'].rotation.y=-.137-.091*cos(t)-.133*brace+.316*punch;
      for(let i=0;i<4;i++){
        j['knuckle'+i].rotation.z=.026+.065*i+.067*sin(t-.371*i)+.397*punch-.074*gather;
      }
    }else{
      for(let i=0;i<6;i++)j['iris'+i].position.multiplyScalar(1+.382*brace);
    }
  }
  if(down)collapse(j,p);
}
