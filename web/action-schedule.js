// Presentation reservations also cover snapshots received after a slow/hidden tab.
const defaultDuration=event=>event.kind==='move'?3:event.kind==='attack'?1.95:1.25;
export const spectatorActionDuration=event=>event.kind==='move'?.84:event.kind==='attack'?1.1:event.duration??1.25;

export function scheduleActions(events,now,occupied=[],{limit=3,gap=.12,rest=0,latest=Infinity,duration=defaultDuration}={}){
  const ends=occupied.filter(end=>end+rest>now).sort((a,b)=>a-b),starts=new Map(),actorEnds=new Map();let cursor=now;
  for(const event of events){
    if(!['move','attack','work'].includes(event.kind))continue;
    cursor=Math.max(cursor,actorEnds.get(event.actor?.id)||now);
    while(ends.length&&ends[0]+rest<=cursor)ends.shift();
    while(ends.length>=limit){cursor=ends[0]+rest;while(ends.length&&ends[0]+rest<=cursor)ends.shift();}
    if(cursor>latest)break;
    starts.set(event.id,cursor);const end=cursor+duration(event);if(event.actor?.id!==undefined)actorEnds.set(event.actor.id,end+rest);ends.push(end);ends.sort((a,b)=>a-b);cursor+=gap;
  }
  return starts;
}
