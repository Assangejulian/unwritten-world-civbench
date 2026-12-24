// A renderer-only queue. Snapshot units remain authoritative; there are no commands,
// save fields, synthetic route steps, or simulation timers in this module.
import {createJourney,initialHeading,sampleJourney,UNIT_RIGS} from './unit-animation.js';

export const SPECTATOR_MOTION_BUDGET=10; // full pose costs 2, static-pose glide costs 1
const STALL=.4,MAX_FRAME=.05,FULL_POSE_RADIUS=.85,CATCH_UP_THRESHOLD=6;
const sig=path=>path.join(',');
const last=a=>a.at(-1);

export function continuousPoints(path,point,period=0){
  const points=path.map(id=>({...point(id)}));
  if(period>0&&points.length){
    const end=last(points).x;
    for(let i=1;i<points.length;i++)points[i].x+=Math.round((points[i-1].x-points[i].x)/period)*period;
    // The end shares the authoritative tile's world copy when this journey is retired.
    const shift=end-last(points).x;
    for(const p of points)p.x+=shift;
  }
  return points;
}

export function pointAtStep(points,step){
  if(!points.length)return null;
  const progress=Math.max(0,Math.min(points.length-1,step));
  const i=Math.floor(progress),f=progress-i,a=points[i],b=points[i+1];
  return !b||!f?{...a}:{x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};
}

export function motionInViewport(points,{x,y,width,height,zoom,sy=.6,period=0,padding=36}){
  return points.some(p=>{
    let dx=p.x-x;
    if(period)dx-=Math.round(dx/period)*period;
    return Math.abs(dx)*zoom<=width/2+padding&&Math.abs(p.y-y)*zoom*sy<=height/2+padding;
  });
}

export function movementRecord(event,{map,view,adjacent,isAir=()=>false}){
  const actor=event.actor,path=event.path;
  if(event.kind!=='move'||!actor||!UNIT_RIGS[actor.type]||!Array.isArray(path)||path.length<2||
    event.from!==path[0]||actor.tile!==last(path))return null;
  const foreign=view>=0&&actor.owner!==view;
  if(path.some((id,i)=>{
    const t=map.tiles[id],p=map.tiles[path[i-1]];
    if(!Number.isInteger(id)||!t||t.hidden||foreign&&t.visible===false)return true;
    return i>0&&(!p||p.id===id||!adjacent(p,t)&&(foreign||!(event.jump||isAir(actor.type))));
  }))return null;
  return {id:event.id,path,foreign,partial:event.partial===true,jump:event.jump===true,paired:event.linkedWith};
}

const tail=track=>last(track.waiting)?.path.at(-1)??track.active?.clip.path.at(-1);
const pendingPose=(track,point)=>({
  position:point(track.waiting[0].path[0]),heading:track.heading,stage:'idle',weight:0,phase:0,done:false
});
const clipDuration=(clip,cheap)=>{
  const legs=clip.path.length-1;
  return clip.jump ? .68 : cheap ? .28+.12*(legs-1) : .75+.14*(legs-1);
};
function timeJourney(journey,started,duration,glide){
  // A static sprite has no turn-in-place or settling animation. Give its entire
  // existing slot to the eased glide, without delaying any later action.
  if(glide)return {...journey,started,duration,turn:0,travel:duration,stop:0};
  const ratio=duration/journey.duration;
  return {...journey,started,duration,turn:journey.turn*ratio,travel:journey.travel*ratio,stop:journey.stop*ratio};
}

export class SpectatorMotion {
  constructor(){
    this.tracks=new Map();this.clock=0;this.nextOrder=0;this.paused=false;
    this.resetFrameTiming();
  }
  resetFrameTiming(){this.lastFrame=null;this.lastFrameWasStall=false;}
  setPaused(paused){
    if(this.paused===paused)return;
    this.paused=paused;this.resetFrameTiming();
  }
  clear(){
    const changed=this.tracks.size>0;
    this.tracks.clear();this.clock=0;this.nextOrder=0;this.resetFrameTiming();return changed;
  }
  get size(){return this.tracks.size;}
  ids(){return this.tracks.keys();}
  sample(id,point){
    const track=this.tracks.get(id);if(!track)return null;
    if(!track.active)return pendingPose(track,point);
    const {journey,cheap,clip}=track.active,pose=sampleJourney(journey,this.clock);
    if(cheap){pose.weight=0;pose.cheap=true;}
    if(clip.jump&&!pose.done)pose.jumpProgress=Math.max(0,Math.min(1,(this.clock-journey.started)/journey.duration));
    return pose;
  }
  stats(){
    let full=0,cheap=0,waiting=0;
    for(const track of this.tracks.values()){if(track.active){if(track.active.cheap)cheap++;else full++;}else waiting++;}
    return {full,cheap,waiting,weight:full*2+cheap};
  }
  sync(game,previous,pending,ctx){
    const units=new Map(game.units.map(u=>[u.id,u])),view=game.visuals?.view;
    // Same-sequence seat snapshots can change visibility and shorten/revoke earlier
    // moves. Check that any retained foreign clip is still exactly authorized.
    const allowed=view>=0&&this.size?new Map((game.visuals?.events||[]).filter(e=>e.kind==='move'&&e.actor.owner!==view).map(e=>[e.id,sig(e.path||[])])):null;
    const valid=clip=>!clip.foreign||clip.refs.every(([id,path])=>allowed?.get(id)===path);
    for(const [id,track]of this.tracks){
      const u=units.get(id);
      if(!u||u.owner!==track.owner||u.type!==track.type||u.returnSequence!==track.returnSequence||
        track.active&&!valid(track.active.clip)||!track.waiting.every(valid))this.tracks.delete(id);
    }

    const groups=new Map(),moves=new Map();
    for(const event of pending){
      if(event.kind!=='move')continue;
      const r=movementRecord(event,{map:game.map,view,adjacent:ctx.adjacent,isAir:ctx.isAir}),id=event.actor?.id,u=units.get(id),old=previous.get(id);
      if(!r||!u||u.owner!==event.actor.owner||u.type!==event.actor.type||old&&old.returnSequence!==u.returnSequence)continue;
      if(!moves.has(id))moves.set(id,[]);
      moves.get(id).push(r);
      if(Number.isInteger(r.paired)&&units.has(r.paired)){
        groups.set(id,r.paired);groups.set(r.paired,r.paired);
      }
    }
    for(const [id,records]of moves){
      const u=units.get(id),old=previous.get(id);let track=this.tracks.get(id);
      let endpoint=track?tail(track):old?.tile;
      const accepted=[];
      for(const r of records){
        if(endpoint===undefined||r.path[0]===endpoint){accepted.push(r);endpoint=last(r.path);continue;}
        // An authorized foreign suffix can start after a stretch we are not
        // entitled to show. Do not stitch it to an older route across the gap.
        if(r.foreign&&r.partial){accepted.length=0;accepted.push(r);endpoint=last(r.path);this.tracks.delete(id);track=null;}
      }
      if(!accepted.length||endpoint!==u.tile)continue;
      if(!track&&!accepted.some(r=>ctx.visible(continuousPoints(r.path,ctx.point,ctx.period))))continue;
      if(!track){
        track={id,owner:u.owner,type:u.type,returnSequence:u.returnSequence,heading:ctx.heading(id)??initialHeading(u.type),order:this.nextOrder++,waiting:[],active:null};
        this.tracks.set(id,track);
      }
      for(const r of accepted){
        const group=groups.get(id)??id,end=last(track.waiting),ref=[r.id,sig(r.path)];
        // Merge only connected recorded paths of the same kind, retaining
        // every waypoint and authorization token for later revalidation.
        if(end&&end.group===group&&!end.jump&&!r.jump&&end.foreign===r.foreign&&last(end.path)===r.path[0]){
          end.path.push(...r.path.slice(1));end.refs.push(ref);end.points=continuousPoints(end.path,ctx.point,ctx.period);
        }else track.waiting.push({group,path:r.path.slice(),points:continuousPoints(r.path,ctx.point,ctx.period),jump:r.jump,foreign:r.foreign,refs:[ref]});
      }
    }
    // Discontinuous/unrecorded changes reconcile to the snapshot instead of
    // drawing an invented line from the previous tile.
    for(const [id,t]of this.tracks)if(tail(t)!==units.get(id)?.tile)this.tracks.delete(id);
  }
  tick(frame,ctx){
    this.setPaused(ctx.paused===true);
    if(!this.tracks.size)return false;
    const elapsed=this.lastFrame===null?0:frame-this.lastFrame;this.lastFrame=frame;
    // Slow frames still advance the presentation a little. Only the first
    // isolated long gap holds the last pose; repeated long frames must not
    // freeze the map either. Discard all excess time instead of paying it back.
    const stall=elapsed>STALL,skip=stall&&!this.lastFrameWasStall;
    this.lastFrameWasStall=stall;
    const {waiting}=this.stats(),rate=ctx.rate??1;
    const catchUp=rate>=1&&waiting>CATCH_UP_THRESHOLD?1.30:1;
    const delta=!this.paused&&elapsed>0&&!skip?Math.min(MAX_FRAME,elapsed*catchUp)*rate:0;
    this.clock+=delta;
    let changed=false;
    for(const track of this.tracks.values()){
      if(track.active&&this.clock>=track.active.journey.started+track.active.journey.duration){
        track.heading=last(track.active.journey.headings);ctx.finish(track.id,track.heading);track.active=null;changed=true;
      }
      const active=track.active,waitingVisible=()=>track.waiting.some(c=>ctx.visible(c.points));
      if(active){
        const pose=sampleJourney(active.journey,this.clock),remainder=[pose.position,...active.journey.points.slice(pose.stage==='stop'?active.journey.points.length:(pose.segment??0)+1)];
        if(ctx.visible(remainder)||waitingVisible())continue;
        ctx.finish(track.id,last(active.journey.headings));
      }else if(track.waiting.length&&waitingVisible())continue;
      // The camera left the track (or it finished). Re-enter at current truth;
      // this does not delete the underlying movement from the journal.
      this.tracks.delete(track.id);changed=true;
    }
    if(ctx.paused)return changed;

    // Always retire offscreen/completed tracks first, even when no new pose can start.
    const {weight:inUse,full:activeFull,waiting:waitingCount}=this.stats();
    if(!waitingCount||inUse>=SPECTATOR_MOTION_BUDGET)return changed||delta>0&&this.tracks.size>0;
    const activeGroups=new Set(),groups=new Map();
    let weight=inUse,full=activeFull;
    for(const track of this.tracks.values()){
      if(track.active){activeGroups.add(track.active.clip.group);continue;}
      const clip=track.waiting[0];
      if(!groups.has(clip.group))groups.set(clip.group,[]);
      groups.get(clip.group).push(track);
    }
    const priority=track=>{
      // A unit coming into focus should not race across the middle just because
      // it started near the edge. Use only authorized, already-projected steps.
      const points=track.waiting[0].points;
      let score=ctx.priority(track.id,points[0]);
      // Never lengthen an accelerated burst or a unit's backed-up queue.
      if(score>FULL_POSE_RADIUS&&waitingCount<=CATCH_UP_THRESHOLD&&track.waiting.length===1){
        for(let i=1;i<points.length;i++)score=Math.min(score,ctx.priority(track.id,points[i]));
      }
      return score-(this.nextOrder-track.order)*.007;
    };
    const choices=[...groups.entries()].map(([group,members])=>({group,members,priority:Math.min(...members.map(priority))})).sort((a,b)=>a.priority-b.priority);
    const fullLimit=waitingCount>8?3:5;
    for(const {group,members,priority}of choices){
      if(activeGroups.has(group))continue;
      if(weight+members.length>SPECTATOR_MOTION_BUDGET)break;
      const cheap=full+members.length>fullLimit||weight+2*members.length>SPECTATOR_MOTION_BUDGET||priority>FULL_POSE_RADIUS;
      const duration=Math.max(...members.map(track=>clipDuration(track.waiting[0],cheap)));
      for(const track of members){
        const clip=track.waiting.shift(),points=clip.points;
        const journey=createJourney(track.type,points,track.heading,this.clock);
        if(!journey){
          if(!track.waiting.length)this.tracks.delete(track.id);
          continue;
        }
        track.active={clip,journey:timeJourney(journey,this.clock,duration,cheap&&!clip.jump),cheap};
        weight+=cheap?1:2;if(!cheap)full++;changed=true;
      }
    }
    return changed||delta>0&&this.tracks.size>0;
  }
}
