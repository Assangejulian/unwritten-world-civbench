// Presentation timing only. Never advance the authoritative game clock here.
export const FRAME_INTERVAL=1000/60;

// Sample only continuous motion. Ambient updates intentionally run at 12–30 Hz.
// Keep the learned budget between gestures, but restore native pixels at rest.
export function motionBudget(state,now,moving){
  if(!moving){
    state.start=undefined;
    return now-state.last<.42?state.level||0:0;
  }
  const dt=now-state.last;
  state.last=now;
  if(state.start===undefined||!(dt>0&&dt<.18)){
    state.start=now;state.count=state.slow=state.fast=0;
  }else{
    state.count++;
    if(dt>.027)state.slow++;
    if(dt<.018)state.fast++;
    if(state.count>=8&&now-state.start>=.28){
      const ms=(now-state.start)*1000/state.count;
      const level=state.level||0;
      if(state.slow>=state.count*.6&&ms>28){
        state.level=ms>38||level>=1?2:1;
        state.raiseAfter=now+2;
      }else if(level&&state.fast>state.count*.88&&now>state.raiseAfter){
        state.level=level-1;state.raiseAfter=now+2;
      }
      state.start=now;state.count=state.slow=state.fast=0;
    }
  }
  return state.level||0;
}
export function frameDeadline(previous,now,interval=FRAME_INTERVAL){
  const steps=Math.floor((now-previous+.1)/interval);
  return steps>0?previous+steps*interval:null;
}
export function cameraElapsed(previous,now){return Math.max(0,Math.min(.1,now-(previous??now-1/30)));}
export function cameraEase(seconds){return 1-Math.pow(.87,seconds*30);}
