import * as T from './vendor/three/three.module.js';

// Rigify exports use normalized event time. Compile once per source mesh,
// retaining shared typed arrays, never references to a particular actor.
const required=['idle','move','turn','attack','work','hurt','death'];
const clamp=t=>Math.max(0,Math.min(1,t)),wrap=t=>t-Math.floor(t);
export function figureClips(mesh,animations){
  const bones=mesh.skeleton.bones;
  const index=new Map(bones.map((b,i)=>[b.name,i]));
  const clips=Object.create(null);
  for(const {name,duration,tracks} of animations){
    if(!(duration>0)||!tracks.length)throw Error('Empty figure clip '+name);
    const groups=new Map(),fixed=[],present=new Set();
    for(const tr of tracks){
      const dot=tr.name.lastIndexOf('.'),bone=index.get(tr.name.slice(0,dot)),key=tr.name.slice(dot+1);
      const rot=key==='quaternion',width=rot?4:3,v=tr.values,times=tr.times;
      if(bone===undefined||!['position','scale','quaternion'].includes(key)||!times.length||
        times.length*width!==v.length)throw Error('Invalid figure track '+tr.name);
      present.add(tr.name);
      const channel={bone,key,rot,v};
      let i=width;
      while(i<v.length&&v[i]===v[i%width])i++;
      if(i===v.length){fixed.push(channel);continue;}
      // Many joints share one time base. An arrow's STEP visibility track
      // may have irregular times, unlike its uniformly sampled bow.
      if(!groups.has(times)){
        const last=times.length-1;
        const regular=times.every((x,i)=>Math.abs(x-duration*i/last)<1e-6);
        groups.set(times,{times,last,regular,tracks:[]});
      }
      channel.step=tr.getInterpolation()===T.InterpolateDiscrete;
      groups.get(times).tracks.push(channel);
    }
    // Some clips omit channels (e.g. a prop's scale). Reset them when
    // changing clips, so a previous action cannot leak into this one.
    bones.forEach((b,bone)=>{
      for(const key of ['position','quaternion','scale'])if(!present.has(b.name+'.'+key))
        fixed.push({bone,key,rot:key==='quaternion',v:b[key].toArray()});
    });
    clips[name]={duration,fixed,groups:[...groups.values()]};
  }
  for(const name of required)if(!clips[name])throw Error('Missing figure clip '+name);
  // Flat Rigify exports allow gait to be applied below the hips without
  // separating a second hand from the weapon during the approach.
  if(mesh.userData.swing){
    const leg=({bone})=>/^DEF-(thigh|shin|knee|foot|toe)/.test(bones[bone].name);
    const gait=clips.move;
    gait.steps={duration:gait.duration,fixed:gait.fixed.filter(leg),
      groups:gait.groups.map(g=>({...g,tracks:g.tracks.filter(leg)})).filter(g=>g.tracks.length)};
  }
  return clips;
}

const rotation=new Float32Array(4),target=new T.Quaternion(),point=new T.Vector3();
function sample(mesh,clip,phase,amount){
  const bones=mesh.skeleton.bones;
  const blend=amount<1;
  if(mesh.lastClip!==clip||blend)for(const {bone,key,rot,v} of clip.fixed){
    const dst=bones[bone][key];
    if(!blend)dst.fromArray(v);
    else if(rot)dst.slerp(target.fromArray(v),amount);
    else dst.lerp(point.fromArray(v),amount);
  }
  mesh.lastClip=blend?null:clip;
  for(const group of clip.groups){
    const {times,last}=group;
    const frame=phase*last,time=phase*clip.duration;
    let i=0,t;
    if(group.regular){
      i=Math.min(last-1,Math.floor(frame));t=frame-i;
    }else{
      while(i<last-1&&times[i+1]<=time)i++;
      t=clamp((time-times[i])/(times[i+1]-times[i]||1));
    }
    for(const {bone,key,rot,v,step} of group.tracks){
      const dst=bones[bone][key];
      if(step){dst.fromArray(v,(rot?4:3)*(i+(t>=1-1e-7?1:0)));continue;}
      if(rot){
        T.Quaternion.slerpFlat(rotation,0,v,4*i,v,4*i+4,t);
        if(blend)dst.slerp(target.fromArray(rotation),amount);
        else dst.fromArray(rotation);
      }else{
        const k=3*i,q=1-t;
        const out=blend?point:dst;
        out.set(q*v[k]+t*v[k+3],q*v[k+1]+t*v[k+4],q*v[k+2]+t*v[k+5]);
        if(blend)dst.lerp(out,amount);
      }
    }
  }
}

export function poseFigure(mesh,action,phase,weight,rest,stridePhase){
  const clips=mesh.clips;
  const selected=clips[action]||clips.idle;
  const p=selected===clips.move||selected===clips.idle?wrap(phase):clamp(phase);
  const amount=selected===clips.move?clamp(weight):1;
  if(amount<1)sample(mesh,clips.idle,wrap(rest),1);
  if(amount>0)sample(mesh,selected,p,amount);
  // Preserve the authored swing across contact, but step into and back out
  // of melee by the distance covered by the existing presentation path.
  if(selected===clips.attack&&stridePhase!==null&&weight>0){
    const stride=weight*(1-T.MathUtils.smoothstep(p,.21,.42)+T.MathUtils.smoothstep(p,.60,.81));
    if(stride>0)sample(mesh,clips.move.steps||clips.move,wrap(stridePhase),stride);
  }
}

// Local-space channels for the hierarchical pilot. Use Three's native
// interpolants, including glTF cubic splines and discrete morph keys.
// An empty animation list is a valid rest-only rig.
const bindings=Symbol('figure bindings');
function lowerBody(node){
  for(let b=node;b;b=b.parent){
    const name=b.name.toLowerCase().replace(/^def[-_]/,'');
    if(/^(spine0*[1-9]|chest|shoulder|neck|upper_arm|hand|head)/.test(name))return false;
    if(/^(root$|hips?$|pelvis|spine$|thigh|shin|knee|toe|foot|tasset|skirt|calf|leg)/.test(name))return true;
  }
  return false;
}
export function localClips(nodes,animations){
  const clips=Object.create(null),unique=new Map();
  for(const animation of animations){
    const name=animation.name.split('|').at(-1).toLowerCase();
    if(!required.includes(name)&&name!=='work_pick')throw Error('Unknown pilot action '+animation.name);
    if(clips[name]||!(animation.duration>0)||!animation.tracks.length)throw Error('Invalid pilot clip '+name);
    const clip={name,duration:animation.duration,tracks:[]};
    for(const track of animation.tracks){
      const dot=track.name.lastIndexOf('.'),key=track.name.slice(dot+1),node=nodes.get(track.name.slice(0,dot));
      if(!node||!['position','quaternion','scale','morphTargetInfluences'].includes(key)||!node[key])
        throw Error('Unbound local track '+track.name);
      if(!unique.has(track.name)){
        const defaults=node[key].toArray?.()??Array.from(node[key]);
        unique.set(track.name,{index:unique.size,node:node.name,key,defaults,lower:lowerBody(node)});
      }
      const slot=unique.get(track.name);
      if(clip.tracks[slot.index])throw Error('Duplicate pilot channel '+track.name);
      const sampler=track.createInterpolant();
      if(sampler.evaluate(0).length!==slot.defaults.length)throw Error('Invalid local channel '+track.name);
      clip.tracks[slot.index]=sampler;
    }
    clips[name]=clip;
  }
  clips[bindings]=[...unique.values()];
  return clips;
}

export function bindPlayback(actor){
  const channels=actor.clips[bindings].map(slot=>({
    ...slot,target:actor.joints[slot.node][slot.key],from:slot.defaults.slice(),value:slot.defaults.slice()
  }));
  actor.playback={channels,last:null,started:null};
}

function interpolate(slot,a,b,t){
  if(slot.key==='quaternion')T.Quaternion.slerpFlat(slot.value,0,a,0,b,0,t);
  else for(let i=0;i<slot.value.length;i++)slot.value[i]=a[i]+(b[i]-a[i])*t;
}

// A missing clock means an exact seek, used by previews, reduced motion,
// event calibration and offline checks. Live clocks are in seconds.
export function poseLocal(actor,action,phase,weight=1,rest=0,stridePhase=null,seconds){
  const {clips,playback}=actor;
  if(!playback.channels.length)return;
  const current=clips[action]||clips.idle;
  const time=current?current.duration*(current===clips.idle||current===clips.move?wrap(phase):clamp(phase)):0;
  const gait=clips.move;
  const crossing=current&&current===clips.attack&&gait&&stridePhase!=null&&weight>0;
  const walk=current&&current===gait&&weight<1;
  const other=crossing?gait:walk?clips.idle:null;
  const auxTime=other?other.duration*wrap(crossing?stridePhase:rest):0;
  if(!Number.isFinite(seconds)||seconds<playback.started)playback.started=null;
  if(playback.last!==current){
    playback.started=Number.isFinite(seconds)&&playback.last?seconds:null;
    if(playback.started!=null)for(const slot of playback.channels)
      for(let j=0;j<slot.value.length;j++)slot.from[j]=slot.value[j];
    playback.last=current;
  }
  // Keep the first reaction visible on short turn and hit cues.
  const ramp=action==='turn'?.032:action==='hurt'?.043:action==='death'?.068:
    action==='attack'?.082:action==='move'?.096:.14;
  const fade=playback.started==null?1:T.MathUtils.smoothstep(seconds-playback.started,0,ramp);
  if(fade===1)playback.started=null;
  let blend=walk?1-clamp(weight):0;
  if(crossing){
    // Plant the lead foot through impact before resuming the travel gait.
    const contact=actor.events?.attack?.impactPhase??.5;
    const travel=1-T.MathUtils.smoothstep(phase,contact-.208,contact-.068)+
      T.MathUtils.smoothstep(phase,contact+.09,contact+.277);
    blend=clamp(weight)*travel;
  }
  for(const slot of playback.channels){
    const {index,key,value,target,defaults}=slot;
    const active=current?.tracks[index]?.evaluate(time)??defaults;
    if(walk||crossing&&slot.lower){
      const base=other?.tracks[index]?.evaluate(auxTime)??defaults;
      interpolate(slot,active,base,blend);
    }else for(let j=0;j<value.length;j++)value[j]=active[j];
    if(fade<1)interpolate(slot,slot.from,value,fade);
    if(key==='morphTargetInfluences'){
      for(let j=0;j<value.length;j++)target[j]=value[j];
    }else target.fromArray(value);
  }
  actor.lastClip=current;
}
