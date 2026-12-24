import * as T from './vendor/three/three.module.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const brass=0xe0a74a,linen=0xffe3ac,hide=0x61301f,ink=0x321e18,indigo=0x694633;
const stations=[-3.8,-1.6,.6,2.8,5];
const oarlock=z=>2.601-.014*z*z;
const seat=z=>oarlock(z)-1.285;
const gripHeight=(grip,side)=>-.483*grip*side-.093;
const local=(bone,x,y,z)=>v(x,y,z).applyQuaternion(bone.quaternion).add(bone.position);
const up=v(0,1,0);

function sailor({form,rod,oval,field,sailorHead},x,skin,cloth,band,helmsman=false){
  const d=1;
  form([[-.196,.324,.281,0,x],[.088,.384,.286,0,x],[.218,.346,.249,0,x],
    [.551,.378,.262,.034*d,x],[.866,.472,.319,.123*d,x],
    [1.033,.494,.284,.145*d,x],[1.157,.311,.216,.151*d,x],
    [1.218,.148,.156,.154*d,x]],cloth,field?10:18,.024);
  form([[.139,.379,.285,0,x],[.243,.382,.281,0,x]],hide,11);
  form([[1.082,.339,.258,.165*d,x],[1.199,.248,.194,.181*d,x],
    [1.236,.172,.172,.171*d,x]],band,11);
  const fitted=sailorHead(x,skin);
  if(fitted)form([[1.146,.137,.134,.158,x],[1.377,.127,.143,.203,x],[1.461,.14,.15,.18,x]],skin,12);
  else form([[1.146,.137,.134,.158*d,x],[1.379,.127,.143,.203*d,x],
    [1.409,.164,.177,.24*d,x],[1.534,.203,.232,.222*d,x],
    [1.721,.211,.232,.213*d,x],[1.844,.171,.184,.159*d,x]],skin,14);
  form([[1.468,.176,.122,.071*d,x],[1.685,.244,.239,.174*d,x],
    [1.868,.233,.232,.161*d,x],[1.971,.113,.141,.122*d,x]],ink,14,.031);
  form([[1.678,.249,.277,.192*d,x],[1.741,.247,.271,.186*d,x],
    [1.828,.232,.246,.157*d,x]],band,14,.016);
  rod([x+.142,1.701,-.039*d],[x+.327,1.52,-.156*d],.073,band,.028);
  if(!field){
    if(!fitted)rod([x,1.638,.427*d],[x,1.507,.497*d],.032,skin,.052);
    for(const s of [-1,1]){
      rod([x+s*.046,1.611,.434*d],[x+s*.163,1.624,.367*d],.019,ink);
      if(!fitted)oval(x+s*.217,1.525,.18*d,.044,.078,.043,skin,6);
      if(!fitted||helmsman)rod([x+s*.128,1.473,.329*d],[x,1.357,.433*d],.063,ink,.079);
    }
    rod([x-.338,1.07,.326*d],[x+.292,.345,.215*d],.043,hide);
    oval(x-.226,.931,.388*d,.069,.072,.041,brass,7);
  }
}

function limb({form,field},skin,cuff){
  form([[0,.116,.12],[.19,.154,.149],[.35,.138,.143],
    [.49,.129,.134,0,0,skin],[.89,.103,.103,0,0,skin],[1,.103,.102,0,0,skin]],
    cuff,field?7:10);
}

export function carveCrew(kit){
  const {part,rod,box,form,oval,field}=kit;
  // Feet and bent legs stay on the deck. The two rowers on a bench share
  // the hip pivot; the grips and sleeves are driven by their own oarlocks.
  for(const z of stations){
    const w=oarlock(z);
    box(0,2.176,z-.762,w*1.786,.172,.697,0x8c4526);
    for(const s of [-1,1]){
      const x=seat(z)*s;
      box(x,2.016,z-.769,.266,.378,.341,hide);
      for(const h of [-1,1]){
        const a=x+h*.18;
        rod([a,2.361,z-.736],[a,2.538,z-.156],.195,0x805543,.148);
        rod([a,2.538,z-.156],[a,1.984,z+.117],.136,hide,.109);
        oval(a,1.948,z+.233,.117,.104,.238,hide,8);
      }
    }
  }
  // Two silhouettes on the forecastle, separate from the seated benches.
  for(const s of [-1,1]){
    const x=s*.628;
    for(const side of [-1,1]){
      const a=x+.218*side;
      rod([a,2.731,6.738+.306*side],[a,3.532,6.913+.21*side],.118,hide,.146);
      rod([a,3.407,6.913+.21*side],[a,4.011,6.71],.18,linen,.221);
      oval(a,2.786,6.866+.306*side,.156,.127,.266,hide,7);
    }
  }
  // A standing helmsman breaks the repeated bench silhouette.
  for(const s of [-1,1]){
    const x=-.451+.224*s;
    rod([x,2.711,-6.542],[x,3.586,-6.491],.128,hide,.161);
    oval(x,2.844,-6.392,.157,.122,.337,hide,9);
    rod([x,3.523,-6.49],[x,4.186,-6.6],.193,linen,.232);
    rod([x+.202*s,5.138,-6.493],[x+.223*s,4.613,-6.167],.158,indigo,.119);
    rod([x+.223*s,4.613,-6.167],[-.733+.322*s,4.792,-5.842],.118,0xbd6d43,.094);
  }
  rod([-.183,4.862,-5.68],[-2.682,3.896,-6.557],.093,hide);
  rod([-2.682,3.896,-6.557],[-4.278,-.038,-9.131],.105,0x86532e,.126);
  form([[-.026,.089,.208,-9.023,-4.264],[.136,.123,.304,-8.91,-4.18],
    [.941,.162,.246,-8.402,-3.872],[1.81,.132,.144,-7.867,-3.504]],0x9a6c43,11);
  part('helm');
  sailor(kit,-.451,0xc28052,indigo,0xaf3726,true);
  for(const s of [-1,1]){
    const cloth=s>0?indigo:0x9d3926;
    part('watch'+s);
    sailor(kit,0,0xc77b49,cloth,0xdda843,true);
    rod([.347,1,.125],[.317,.739,.626],.159,cloth,.14);
    rod([.317,.739,.626],[.173,1.074,.781],.123,0xc77b49,.089);
    part('arc'+s);
    rod([0,0,0],[0,1,0],.12,cloth,.086);
    form([[.897,.141,.133],[1,.154,.14],[1.097,.102,.086]],0xc77b49,8);
    part('bow'+s);
    kit.strap([[0,-1.113,-.446],[0,-.921,-.118],[0,-.517,.08],[0,0,0],
      [0,.517,.08],[0,.921,-.118],[0,1.113,-.446]],.062,hide);
    rod([0,-1.113,-.446],[0,1.113,-.446],.014,linen);
    rod([0,-.196,0],[0,.196,0],.083,brass);
  }

  for(const [i,z] of stations.entries()){
    part('crew'+z);
    const cloth=[0x6b4230,0x6f492e,0x815037,0x705043,0x684334][i];
    for(const s of [-1,1])sailor(kit,s*seat(z),s<0?0xd38b54:0xc07446,cloth,i%2?0x926440:0xb88358);
    for(const s of [-1,1]){
      const key=`${s}:${z}`,skin=s<0?0xd38b54:0xc07446;
      part('bank'+key);
      rod([-s*1.818,.777,0],[s*3.833,-1.946,0],.078,0xbb6c37,.103);
      rod([-s*1.723,.739,0],[-s*.751,.273,0],.092,hide,.092);
      form([[-2.76,.118,.216,-.043,s*5.371],[-2.688,.153,.297,-.022,s*5.267],
        [-2.51,.161,.291,0,s*4.928],[-2.09,.116,.214,0,s*4.108],
        [-1.895,.078,.091,0,s*3.729]],0xce8043,8);
      for(const h of [-1,1]){
        const grip=s*(-1.314+h*.241);
        // Model both hands before switching from the oar to the sleeve bones.
        const y=gripHeight(grip,s);
        oval(grip,y,.027,.146,.133,.111,skin,10);
        if(!kit.field)for(let k=-1;k<=1;k++){
          const u=grip+k*.062;
          const top=gripHeight(u,s);
          rod([u,top+.079,.083],[u,top+.103,-.047],.04,skin,.034,7);
          rod([u,top+.103,-.047],[u,top+.034,-.11],.034,skin,.029,7);
        }
      }
      for(const h of [-1,1]){
        part('sleeve'+key+':'+h);
        limb(kit,skin,cloth);
        part('elbow'+key+':'+h);
        form([[0,.109,.109],[.323,.119,.117],[.81,.084,.084],
          [.91,.092,.093,0,0,hide],[1,.084,.081]],skin,field?7:10);
      }
    }
  }
}

function between(b,a,end){
  const d=end.clone().sub(a);
  b.position.copy(a);b.scale.y=d.length();
  b.quaternion.setFromUnitVectors(up,d.normalize());
}

export function bladeContacts(joints){
  return [-1,1].flatMap(s=>stations.map(z=>({
    bone:joints['bank'+s+':'+z],tip:v(s*5.278,-2.699,-.022)
  })));
}

export function rowCrew(b,attach,t,walk,turn,fall,recoil,volley){
  attach(b.helm,0,4.184,-6.603);
  b.helm.rotateX(.156+.046*Math.sin(t)+.029*walk);
  for(const s of [-1,1]){
    const f=volley-(s>0?.047:0);
    const signal=T.MathUtils.smoothstep(f,0,.127)-T.MathUtils.smoothstep(f,.189,.388);
    const watch=b['watch'+s],bow=b['bow'+s];
    attach(watch,.628*s,3.681,6.71);
    watch.rotateX(.078-.252*signal+.43*fall);
    const hand=local(watch,-.338,.562+1.016*signal,1.126+.314*signal);
    between(b['arc'+s],local(watch,-.416,.974,.082),hand);
    bow.position.copy(hand);bow.quaternion.copy(watch.quaternion);
    bow.rotateX(.317-.644*signal);
  }
  for(const z of stations){
    const cycle=t+.046*z,stroke=walk*Math.sin(cycle);
    const crew=b['crew'+z];
    attach(crew,0,2.268,z-.769+.116*stroke);
    crew.rotateX(.441+.187*stroke+.419*fall-.121*recoil);
    for(const s of [-1,1]){
      const key=`${s}:${z}`,bank=b['bank'+key];
      attach(bank,s*oarlock(z),2.521,z);
      bank.rotateY(s*(.461+.363*stroke+.127*turn));
      bank.rotateZ(s*(.052+.139*walk*Math.cos(cycle)+.099*turn*s+.301*fall));
      for(const h of [-1,1]){
        const grip=s*(-1.314+h*.241);
        const hand=local(bank,grip,gripHeight(grip,s),0);
        const shoulder=local(crew,s*(seat(z)+.407*h),.972,.142);
        const elbow=shoulder.clone().lerp(hand,.49);
        const bend=Math.sqrt(Math.max(.008,.418-.25*hand.distanceToSquared(shoulder)));
        elbow.addScaledVector(v(s*h*.425,-.648,-.591).applyQuaternion(crew.quaternion),bend);
        between(b['sleeve'+key+':'+h],shoulder,elbow);
        between(b['elbow'+key+':'+h],elbow,hand);
      }
    }
  }
}
