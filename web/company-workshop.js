import * as T from './vendor/three/three.module.js';
import {secondActor,walking} from './company-groups.js';

const TAU=Math.PI*2;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const attitude=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'));

// Left and right track links share a centre-line bone. Each full revolution
// advances an integer number of shoes, so the tread closes without a seam.
export function crawler(joints,{span,radius,base,links,travel}){
  const halfArc=Math.PI*radius,flat=2*span,back=flat+halfArc;
  const length=2*back,pitch=length/links;
  const nodes=Array.from({length:links},(_,i)=>joints['link'+i]);
  const rest=new Float64Array(links);
  function place(offset,bind){
    for(let i=0;i<links;i++){
      const bone=nodes[i],distance=(i-offset+links)*pitch;
      const d=distance>=length?distance-length:distance;
      let angle;
      if(d<flat){
        angle=0;
        bone.position.set(0,base,d-span);
      }else if(d>=back&&d<back+flat){
        angle=Math.PI;
        bone.position.set(0,base+2*radius,span+back-d);
      }else{
        const front=d<back;
        angle=(front?0:Math.PI)+(d-flat-(front?0:back))/radius;
        bone.position.set(0,base+radius*(1-Math.cos(angle)),(front?span:-span)+radius*Math.sin(angle));
      }
      if(bind)rest[i]=angle;
      bone.rotation.x=rest[i]-angle;
    }
  }
  place(0,true);
  return {stride:travel*pitch,advance(phase){place((phase%1)*travel,false);}};
}

function toChest(actor,p){
  for(const b of [actor.root,actor.pelvis,actor.chest])p.sub(b.position).applyQuaternion(b.quaternion.clone().invert());
  return p;
}

function actorPose(mesh,slot,phase,walk,work,swing,recoil,fall,reach){
  const actor=mesh.operators[slot];
  const {root,pelvis,chest,head,armL,armR,elbowL,elbowR}=actor;
  const push=mesh.name==='batteringram'||mesh.name==='siegetower';
  const tower=mesh.name==='siegetower',c=slot==='C';
  const sentry=tower&&!c;
  const stand=sentry||mesh.name==='trebuchet'&&!c;
  const scale=-actor.shinL.rest.y/1.959;
  const cycle=(phase+(c?0:.473))%1,t=TAU*cycle,beat=Math.sin(t);
  walking(actor,cycle,stand?0:walk,scale);
  if(mesh.name==='ambulance'||mesh.name==='balloon'){
    // Keep the bulky trouser cuffs in separate lanes through mid-stride.
    const lane=(mesh.name==='ambulance'?.077:.053)*walk;
    for(const [side,sign] of [['L',-1],['R',1]]){
      actor['thigh'+side].rotation.z+=sign*lane;
      actor['foot'+side].rotation.z-=sign*lane;
    }
  }
  pelvis.position.y-=.093*scale;
  chest.rotation.x=.024*beat+.075*walk-.232*recoil+.59*fall;
  head.rotation.y=.138*Math.sin(t+1.15);
  head.rotation.x=.026*beat+.156*work;
  armL.rotation.set(-.164+.23*beat*walk,0,-.146);
  armR.rotation.set(-.142-.23*beat*walk,0,.152);
  elbowL.rotation.x=-.382-.055*beat;
  elbowR.rotation.x=-.325+.044*beat;
  const seatFeet=()=>{
    const deck=sentry?6.924:stand?1.742:.016;
    let floor=Infinity;
    for(const side of ['L','R'])for(const z of [-.32,.78]){
      const p=v(0,-.432*scale,z*scale);
      for(let bone=actor['foot'+side];bone!==mesh.joints.root;bone=bone.parent){
        p.applyQuaternion(bone.quaternion).add(bone.position);
      }
      floor=Math.min(p.y,floor);
    }
    pelvis.position.y+=deck-floor;
  };
  seatFeet();
  // Express the actual grasp axis in the moving chest frame. The centre of
  // the curled fingers sits in front of the anatomical palm landmark.
  const grip=(side,p,yaw,roll,room=.27,amount=1)=>{
    const turn=root.quaternion.clone().multiply(pelvis.quaternion).multiply(chest.quaternion);
    const rotation=turn.invert().multiply(attitude(0,yaw,roll));
    const goal=toChest(actor,p).add(v(0,.012,-.109).multiplyScalar(scale).applyQuaternion(rotation));
    reach(actor,side,goal,rotation,amount*(1-fall),scale,room);
  };
  if(sentry){
    const far=slot==='E';
    root.rotation.y=far?-1.536:-3.097;
    head.rotation.y+=(far?.187:-.219)+.41*work;
    chest.rotation.x=.119+.078*work-.082*recoil+.021*beat;
    for(const [side,f] of [['L',-1],['R',1]]){
      const bar=far?v(-1.561,8.978,.449+f*.389):v(.279-f*.389,8.978,-1.517);
      grip(side,bar,far?-Math.PI/2:-Math.PI,f*Math.PI/2,.214);
    }
  }else if(push){
    const h=tower?2.807:3.04,z=tower?-3.062:-4.459;
    const effort=.053*beat*walk+.121*work+.137*swing;
    pelvis.position.z+=.049+effort*.174;
    chest.rotation.x=.286+effort-.097*recoil+.023*beat;
    head.rotation.x-=.172+.117*effort;
    for(const [side,f] of [['L',-1],['R',1]]){
      grip(side,v(root.position.x+f*scale*1.18,h,z),0,f*Math.PI/2,.179);
    }
  }else if(mesh.name==='trebuchet'){
    chest.rotation.x=.179+.044*beat+.167*work-.098*recoil;
    root.rotation.y=c?.056:.014;
    head.rotation.y+=c?.247:-.18;
    head.rotation.x+=c?.171*work:-.218-.164*Math.cos(t);
    for(const [side,f] of [['L',-1],['R',1]]){
      const bar=c?v(-.834+.524*f,2.594,-4.316):v(-2.538+.473*f,4.11,1.541);
      grip(side,bar,0,f*Math.PI/2,.281);
    }
  }else if(mesh.name==='hwacha'){
    if(c){
      root.rotation.y=-1.373+.162*walk;
      chest.rotation.x+=.086+.123*work;
      head.rotation.y-=.192*(1-walk);
      head.rotation.x-=.071+.066*work;
      for(const [side,f] of [['L',-1],['R',1]]){
        grip(side,v(-1.189,3.665,-5.268+.824*f),-Math.PI/2,f*Math.PI/2,.467);
      }
    }else{
      root.rotation.y=-1.659*(1-walk)-.341*walk;
      head.rotation.y+=.152-.279*work;
      const raise=.051*beat+.344*work;
      reach(actor,'R',v(.817,.486+raise,1.67).multiplyScalar(scale),attitude(-.071-.18*work,.158,-.637-.263*work),1-.211*walk,scale,.139);
      reach(actor,'L',v(-1.193,.244-raise*.417,1.476).multiplyScalar(scale),attitude(.511,.158,-.516),1-.592*walk,scale,.347);
    }
  }else if(mesh.name==='balloon'){
    if(c){
      const lift=work*(2-work);
      root.rotation.y=.364*(1-walk)+.373*lift;
      head.rotation.x-=.143+.272*lift;
      // The eyepieces and grips are part of a single frame. Interpolate the
      // glass itself, then solve the hands to the handles at that instant.
      const glass=actor.fieldglass;
      if(glass){
        const eye=v(0,.641,1.282).multiplyScalar(scale).applyQuaternion(head.quaternion).add(head.position);
        glass.rotation.x=.718-.193*walk+.035*beat;
        glass.position.z+=.106*scale;
        glass.position.lerp(eye,lift);
        glass.position.z+=.287*scale*lift*(1-lift);
        glass.quaternion.slerp(head.quaternion,lift);
        for(const [side,f] of [['L',-1],['R',1]]){
          const palm=v(.583*f,-.071,.107).multiplyScalar(scale).applyQuaternion(glass.quaternion).add(glass.position);
          const rot=glass.quaternion.clone().multiply(attitude(0,-f*.374,0));
          palm.add(v(0,.012,-.109).multiplyScalar(scale).applyQuaternion(rot));
          reach(actor,side,palm,rot,1-fall,scale,.367);
        }
      }
    }else{
      root.rotation.y=-Math.PI/2+.012*walk;
      head.rotation.x+=.047+.153*work;
      head.rotation.y+=.241*beat;
      const effort=.174+.078*work+.041*walk*beat;
      chest.rotation.x+=effort;
      for(const [side,f] of [['L',-1],['R',1]]){
        grip(side,v(3.809,2.506,.61+.589*f),-Math.PI/2,f*Math.PI/2,.089);
      }
    }
  }else if(mesh.name==='ambulance'){
    root.rotation.y=1.099*(1-walk);
    head.rotation.y+=.261;
    armR.rotation.set(.229*beat*walk,0,.366);
    elbowR.rotation.x=-.083-.056*work;
    armL.rotation.x+=.093-.619*work;
    elbowL.rotation.x+=.311-1.236*work;
    const bag=attitude(.042*beat-.133*walk,.748+.342*walk,-.051*beat*walk);
    const arm=pelvis.quaternion.clone().multiply(chest.quaternion).multiply(armR.quaternion).multiply(elbowR.quaternion);
    const fingers=bag.clone().multiply(attitude(0,0,Math.PI/2));
    actor.handR.quaternion.copy(arm.invert()).multiply(fingers);
    actor.case.quaternion.copy(fingers.invert()).multiply(bag);
  }
  for(const side of ['L','R']){
    const lid=actor['lid'+side];
    if(lid)lid.scale.y=Math.max(.039,Math.min(1,35*Math.abs(cycle-.763))*(1-.67*recoil-.952*fall));
    const pupil=actor['pupil'+side],brow=actor['brow'+side];
    if(pupil){
      pupil.position.x+=scale*.009*Math.sin(t+.623);
      pupil.position.y+=scale*(.003*beat+.003*work);
      brow.position.y+=scale*(.005*beat-.007*recoil);
    }
    for(let i=0;i<4;i++){
      const digit=actor['digit'+i+side];
      if(digit)digit.rotation.x=-.099-(push?.23:0)-.118*Math.sin(.72*i+t)*work;
    }
  }
}

export function workshop(mesh,phase,walk,work,swing,recoil,fall,reach){
  const j=mesh.joints,t=TAU*phase,beat=Math.sin(t);
  if(j.root_C){
    if(!mesh.operators){
      mesh.operators={};
      for(const slot of ['C','D','E'])if(j['root_'+slot])mesh.operators[slot]=secondActor(j,slot);
    }
    for(const slot of Object.keys(mesh.operators))actorPose(mesh,slot,phase,walk,work,swing,recoil,fall,reach);
  }
  if(j.envelope){
    j.envelope.rotation.z=.024*Math.sin(t+.582)+.061*work;
    j.envelope.rotation.x=.022*beat-.128*walk;
  }
  if(j.armature)j.armature.rotation.x=(mesh.name==='catapult'?.355:-.403)*(swing+.366*work)+.024*beat*walk;
  if(j.effigy)j.effigy.position.z+=.201*beat*walk+.642*swing+.232*work;
  if(j.lattice)j.lattice.rotation.x=-.057*work-.023*swing;
  if(j.head_cab){
    const heavy=mesh.name==='modernarmor';
    const gaze=.393*Math.sin(t-.211)+(heavy?-.171:-.264)+.469*work;
    const dip=.069*swing+.034*recoil+.018*walk*(1-beat);
    j.head_cab.rotation.set(.047*beat+.106*walk-.161*recoil,gaze,-.059*beat);
    j.chest_cab.rotation.set(.101+.027*beat+.134*swing+.057*walk,.091*gaze,0);
    j.chest_cab.position.y-=dip;
    for(const [side,f] of [['L',-1],['R',1]]){
      if(j.armL_cab){
        // Rim and hand share the pivot, so both stay seated through turns.
        const inverse=j.chest_cab.quaternion.clone().invert();
        const palm=inverse.clone().multiply(attitude(0,0,f*Math.PI/2));
        const p=v(f*.312,1.575,.429).sub(j.chest_cab.position).applyQuaternion(inverse);
        p.add(v(0,.012,-.109).multiplyScalar(.248).applyQuaternion(palm));
        reach(j,side+'_cab',p,palm,1,.248,.693);
      }
      const lid=j['lid'+side+'_cab'];
      if(lid)lid.scale.y=Math.max(.036,Math.min(1,37*Math.abs(phase-.584))*(1-.76*recoil-.96*fall));
      const pupil=j['pupil'+side+'_cab'];
      if(pupil)pupil.position.x+=.0027*Math.sin(t+.679);
    }
  }
  if(j.sensor)j.sensor.rotation.y=t-(mesh.name==='sam'?.723:.538);
  if(j.pivot){
    const fixed=mesh.company.style==='cart';
    j.pivot.rotation.y=fixed?0:.114*beat+.284*work;
    j.pivot.rotation.x=-.066*swing;
    j.pivot.position.z-=.092*swing;
  }
}
