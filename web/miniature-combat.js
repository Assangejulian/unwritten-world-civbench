const ease=(t,a,b)=>{
  const x=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return x*x*(3-2*x);
};
const fraction=(now,event)=>Math.min(1,Math.max(0,(now-event.started)/event.duration));
const angleDelta=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
const reach={scout:.773,horseman:.727,galley:.472,warrior:.792,spearman:.691,swordsman:.751};
export const hasCharge=type=>Object.hasOwn(reach,type);

// Integrate a smooth acceleration ramp, a cruise and its mirrored brake.
// Unlike sqrt(sin(progress)), the gait also eases into and out of rest.
function travel(f,start,end){
  const t=Math.max(0,Math.min(1,(f-start)/(end-start))),ramp=.32;
  const u=Math.min(1,Math.min(t,1-t)/ramp);
  const distance=(u<1?ramp*u*u*u*(1-.5*u):Math.min(t,1-t)-ramp*.5)/(1-ramp);
  return {distance:t>.5?1-distance:distance,weight:u*u*(3-2*u)};
}

// The journal records the old tile, while the projected unit may already
// occupy the destination. Never add this displacement to a sampled journey.
export function clashStep(type,f,advance=false,contact=reach[type]){
  const out=type==='galley'?travel(f,.205,.499):travel(f,.042,.489);
  const pivot=type==='horseman'&&!advance;
  const back=pivot?travel(f,.646,.938):travel(f,.584,.987);
  const leg=advance?1-contact:-contact;
  const weight=out.weight+back.weight*(advance?.83:1);
  return {progress:contact*out.distance+leg*back.distance,distance:contact*out.distance+Math.abs(leg)*back.distance,
    weight,retreat:!advance&&back.distance>0,
    turn:pivot?Math.PI*(ease(f,.533,.754)+ease(f,.834,.998)):0,
    face:ease(f,0,.182),drive:ease(f,.058,.26)-ease(f,.789,1)};
}

// Read only a visible incoming cue. Facing and anticipation live solely
// on the render pose, never on the defender or the simulation journal.
export function greetClash(r,pose,incoming){
  const f=fraction(r.actionTime,incoming);
  const from=r.game.map.tiles[incoming.actor.tile],to=r.game.map.tiles[incoming.target.tile];
  if(!from||!to||from.hidden||to.hidden||from.visible===false||to.visible===false)return;
  const a=r.position(from),b=r.position(to),period=r.cameraBounds?.period;
  let dx=a.x-b.x;
  if(r.game.map.wrapX&&period)dx-=Math.round(dx/period)*period;
  const angle=Math.atan2(a.y-b.y,dx);
  pose.guard=ease(f,.062,.346)-ease(f,.486,.797);
  pose.answer=ease(f,.482,.622)-ease(f,.624,.873);
  // Keep a casualty facing the encounter after the shorter cue expires.
  pose.drive=pose.state==='death'?1:ease(f,.063,.318)-ease(f,.739,.999);
  pose.heading+=angleDelta(pose.heading,angle)*pose.drive;
}

export function battlePose(r,u,pose,attack,hurt,death,contact=reach[u.type]){
  const now=r.actionTime;
  const falling=death&&now>=death.started;
  const charge=attack??death?.charge;
  const state=falling?'death':attack?'attack':hurt?'hurt':'idle';
  const phase=falling?fraction(now,death):attack?attack.playhead??fraction(now,attack):hurt?fraction(now,hurt):0;
  const result={...pose,state,beat:phase,drive:0,weight:0,stage:state,phase:0};
  if(falling&&hurt&&hurt.started<=death.started)result.hitPhase=fraction(death.started,hurt);
  if(death?.facing!==undefined)result.heading=death.facing;
  if(!charge||contact===undefined)return result;
  const from=r.game.map.tiles[charge.actor.tile],to=r.game.map.tiles[charge.target.tile];
  if(!from||!to||from.hidden||to.hidden||from.visible===false||to.visible===false)return result;
  const a=r.position(from),b=r.position(to),period=r.cameraBounds?.period;
  let dx=b.x-a.x;
  if(r.game.map.wrapX&&period)dx-=Math.round(dx/period)*period;
  const dz=b.y-a.y,heading=Math.atan2(dz,dx);
  const advance=!death&&u.tile===to.id;
  // An attacker lost to retaliation stays at contact, even after the attack
  // clip has expired. Its non-interactive death clip owns the remaining time.
  const f=falling?.5:Math.min(death?.5:1,charge.playhead??fraction(now,charge));
  const step=clashStep(u.type,f,advance,contact);
  const start=charge.facing??pose.heading;
  result.heading=start+angleDelta(start,heading)*step.face+step.turn;
  if(!death)result.heading+=angleDelta(heading,pose.heading)*ease(f,.804,1);
  if(falling)result.interrupted=fraction(death.started,charge);
  result.clipSeconds=charge.duration;
  result.position={x:a.x+dx*step.progress,y:a.y+dz*step.progress};
  result.advance=advance;
  result.drive=step.drive;
  result.retreat=step.retreat;
  result.weight=step.weight;
  result.stage=step.weight>.03?'move':state;
  result.phase=step.progress*Math.hypot(dx,dz)*Math.PI/4;
  return result;
}

// Only defer the visual follow-through, not the real move or the damage
// clock. The defeated hull must clear the surface before the next arrives.
export function followThrough(r,u,attack,death){
  if(death||!attack||attack.target.tile!==u.tile||u.type!=='galley')return attack;
  const wreck=r.effects.find(e=>e.kind==='death'&&e.actor.id===attack.target.id);
  if(!wreck)return attack;
  const contact=attack.started+.56*attack.duration;
  const start=wreck.started+.414*wreck.duration;
  const end=wreck.started+.79*wreck.duration;
  if(r.actionTime<=contact||end<=start)return attack;
  return {...attack,playhead:.56+.44*ease(r.actionTime,start,end)};
}

export function reaction(action,phase,role,pose){
  const d=action==='death'?phase:0;
  const carry=1-ease(d,0,.168);
  const a=(action==='attack'?phase:pose?.interrupted??0)-role*.044;
  const h=action==='hurt'?phase:pose?.hitPhase??0;
  const flinch=ease(h,0,.153)-ease(h,.153,.814);
  const recoil=ease(d,0,.127)-ease(d,.127,.379);
  return {
    volley:a*carry,
    gather:(ease(a,.086,.329)-ease(a,.329,.495))*carry,
    strike:(ease(a,.326,.494)-ease(a,.494,.633)+(pose?.answer||0))*carry,
    sweep:(ease(a,.494,.633)-ease(a,.633,.874))*carry,
    brace:(pose?.guard||0)*carry,
    recoil:flinch*carry+(1-flinch*carry)*.83*recoil,
    stumble:ease(d,.038,.231)-ease(d,.231,.461),
    buckle:ease(d,.106,.472),
    catch:ease(d,.201,.427)-ease(d,.458,.698),
    fall:ease(d,.347,.758),
    sink:ease(d,.252,.979),
    settle:Math.sin(Math.PI*ease(d,.737,.903)),
    slack:ease(d,.634,.937)
  };
}
