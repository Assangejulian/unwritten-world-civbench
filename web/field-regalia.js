import * as T from './vendor/three/three.module.js';

const bronze=0xbe7528,gold=0xf3bd56,oxblood=0x531f29,jade=0x116268;
const steel=0x88a5b3,glint=0xe0f3eb,blue=0x43576c;
const v=(x,y,z)=>new T.Vector3(x,y,z);

// Graphic silhouettes for the two companies. The pale and blue facets
// keep the sweep visible against both grass and sand at tabletop scale.
export function carveRegalia({part,form,oval,rod,strap,panel,field},rider,role){
  const enamel=role?oxblood:jade;
  part('crescent');
  if(rider){
    // A long diagonal in the miniature separates the arm from the horse's neck.
    rod([0,-3.947,0],[0,4.196,0],.088,0x713c23,.073,12);
    for(const y of [-3.952,-.427,.274,3.672,3.869]){
      rod([0,y,0],[0,y+.158,0],.114,bronze,.118,11);
    }
    form([[4.172,.117,.121],[4.751,.157,.367],[5.162,.118,.274],
      [6.491,.014,.013]],0x7b8281,8);
    for(const s of [-1,1])rod([s*.13,4.298,0],[s*.036,6.381,0],.029,gold,.016,7);
    return;
  }
  const length=2.46;
  const blade=(u,t)=>{
    const width=(rider?.258:.219)*(field?1.34:1)*(1-.29*t)*(1-t**7);
    const curve=rider?.77*t*t:.089*t;
    return v(.117*(1-t**5)*(1-Math.abs(u)),.462+length*t,curve+width*u);
  };
  const rows=[0,.042,.163,.362,.543,.697,.803,.889,.945,1];
  for(const s of [-1,1])for(const [lo,hi,color] of [[-1,-.84,glint],[-.84,0,blue],[0,.72,steel],[.72,1,glint]]){
    panel(rows,4,color,(u,t)=>{
      const p=blade(lo+(hi-lo)*u,t);
      p.x*=s;p.tint=.81+.216*Math.sin(4*t+u*.41)+.206*t;
      return p;
    });
  }
  rod([0,-.593,0],[0,.466,0],.105,oxblood,.107);
  for(const s of [-1,1]){
    rod([0,.379,0],[0,.426+s*.071,s*.578],.133,bronze,.079);
    oval(0,.427+s*.072,s*.578,.119,.113,.097,gold,7);
    if(!field)strap([[s*.118,.52,0],[s*.112,1.077,.041],[s*.09,1.64,.072]],.021,gold);
  }
  oval(0,-.582,0,.158,.162,.151,gold,8);
  oval(0,.415,0,.179,.173,.158,gold,8);
  oval(0,.415,0,.207,.112,.099,enamel,8);
  part('roundel');
  // A padded hub meets the leather cuff. Its axis stays normal to the
  // forearm, with a constant diameter through every stance.
  rod([.052,0,0],[.691,0,0],.537,0x553224,.451,15);
  rod([.104,0,0],[.176,0,0],.821,0x956843,.798,field?15:30);
  const round=(x,r,c)=>rod([x+.112,0,0],[x,0,0],r,c,r,field?22:36);
  round(0,1.026,oxblood);
  round(-.075,1.053,bronze);
  round(-.129,.962,gold);
  round(-.148,.881,role?0x66352a:0x15483e);
  for(let i=0;i<8;i++){
    const a=i*Math.PI*.25,y=Math.cos(a),z=Math.sin(a);
    panel([0,.4,1],4,gold,(u,t)=>{
      const h=.182+.574*t,w=(u-.5)*.289*(1-Math.abs(t-.4)/.6);
      return v(-.179,h*y+w*z,h*z-w*y);
    });
    if(!field)oval(-.166,.932*y,.932*z,.052,.052,.052,bronze,6);
  }
  oval(-.189,0,0,.177,.357,.357,bronze,14);
  oval(-.29,0,0,.135,.218,.218,gold,12);
}

export function regaliaPose(b,rider,beat,walk,watch){
  const {gather,strike,sweep,brace,recoil,buckle,fall}=beat;
  const hand=b[rider?'hand-1':'hand1'],blade=b.crescent;
  blade.position.copy(hand.position);
  const up=rider?.593:2.127;
  blade.rotation.set(up-(rider?1.518:2.116)*gather+(rider?.518:-.281)*strike+(rider?.934:.214)*sweep+
    (rider?.126:-.804)*walk-1.54*brace+(rider?.218:-.296)*recoil+.81*buckle-.331*watch,
    (rider?.087:-.056)+.418*gather-.137*strike-.557*sweep,
    (rider?-.099:-.113)+.123*gather-.063*strike-.111*sweep-.466*fall,'YXZ');
  hand.quaternion.copy(blade.quaternion);
}

export function forearmGuard(b,beat,walk,watch){
  const {strike,brace,buckle}=beat;
  const guard=b.roundel,arm=b['wrist-1'];
  const along=v(0,1,0).applyQuaternion(arm.quaternion);
  guard.rotation.set(-.28+.43*walk,.386+.966*brace+.479*strike-.195*watch,
    .132+.218*brace-.287*watch+.357*buckle,'YXZ');
  const outward=v(-1,0,0).applyQuaternion(guard.quaternion);
  const side=outward.addScaledVector(along,-along.dot(outward));
  if(side.lengthSq()<1e-7)side.set(-1,0,0).applyQuaternion(arm.quaternion);
  side.normalize();
  const radial=side.clone().negate();
  guard.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(radial,along,radial.clone().cross(along)));
  guard.scale.setScalar(.344);
  guard.position.copy(arm.position).addScaledVector(along,-.582*arm.scale.y);
  guard.position.addScaledVector(side,.418);
}
