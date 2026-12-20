import {unitDetected} from './movement-rules.mjs';
import {heritageRangeBonus} from './heritage.mjs';
import {UNITS,carrierCapacity,dist,isWater,unitTransport} from './rules.mjs';

export const FLEET_RULES={radius:3,strength:20,range:2};
const caches=new WeakMap();
export function invalidateFleets(g){caches.delete(g);}
export function carrierFor(g,u){return u?.carrierId===undefined?null:g.units.find(c=>c.id===u.carrierId&&c.owner===u.owner&&c.hp>0&&UNITS[c.type]?.airCapacity&&c.tile===u.tile)||null;}
export function deckAircraft(g,c){return g.units.filter(u=>u.hp>0&&u.owner===c.owner&&u.carrierId===c.id&&u.tile===c.tile&&UNITS[u.type]?.domain==='air');}
export function carrierBusy(g,c){return !!c.activity||deckAircraft(g,c).some(u=>u.activity)||g.units.some(u=>u.hp>0&&u.activity?.action.type==='rebase'&&u.activity.action.carrier===c.id);}
export function freeDeckSlots(g,c,except=-1){
 if(!c||c.hp<=0||!UNITS[c.type]?.airCapacity||c.activity||!isWater(g.map.tiles[c.tile]))return 0;
 const parked=deckAircraft(g,c).filter(u=>u.id!==except).length;
 const inbound=g.units.filter(u=>u.id!==except&&u.hp>0&&u.activity?.action.type==='rebase'&&u.activity.action.carrier===c.id).length;
 return Math.max(0,carrierCapacity(c)-parked-inbound);
}
export function deckAvailable(g,c,except=-1){return freeDeckSlots(g,c,except)>0;}
export function fleetGroups(g,viewer=null){
 let views=caches.get(g);if(!views){views=new Map();caches.set(g,views);}if(views.has(viewer))return views.get(viewer);
 const visible=viewer===null?null:new Set(g.players[viewer]?.visible||[]),seen=u=>!visible||u.owner===viewer||(visible.has(u.tile)&&unitDetected(g,u,viewer));
 const units=g.units.filter(u=>u.hp>0&&u.owner>=0&&seen(u)),assigned=new Set(),groups=[];
 for(const c of units.filter(u=>UNITS[u.type]?.airCapacity&&isWater(g.map.tiles[u.tile])).sort((a,b)=>a.id-b.id)){
  const nearby=units.filter(u=>u.owner===c.owner&&!assigned.has(u.id)&&UNITS[u.type]?.domain==='sea'&&isWater(g.map.tiles[u.tile])&&dist(g.map.tiles[c.tile],g.map.tiles[u.tile],g.map)<=FLEET_RULES.radius);
  const aircraft=units.filter(u=>u.owner===c.owner&&u.carrierId===c.id&&u.tile===c.tile&&UNITS[u.type]?.domain==='air'&&!UNITS[u.type].consumable);
  // The existing destroyer successor retains its escort role in later eras.
  if(!aircraft.length||!nearby.some(u=>['missilecruiser','battleship'].includes(u.type))||!nearby.some(u=>['destroyer','assaultship'].includes(u.type))||!nearby.some(u=>UNITS[u.type].submarine))continue;
  const members=[...nearby.filter(u=>!UNITS[u.type].airCapacity||u.id===c.id),...aircraft],group={carrier:c.id,owner:c.owner,members:members.map(u=>u.id)};
  members.forEach(u=>assigned.add(u.id));groups.push(group);
 }
 views.set(viewer,groups);return groups;
}
export function groupFor(g,u,viewer=null){
 if(!Number.isInteger(u.id)||!['sea','air'].includes(UNITS[u.type]?.domain))return null;
 const groups=fleetGroups(g,viewer),group=groups.find(group=>group.members.includes(u.id));if(!group)return null;
 const actual=g.units.find(v=>v.id===u.id);
 if(actual&&actual.tile!==u.tile&&UNITS[u.type]?.domain==='sea'&&g.units.some(v=>UNITS[v.type]?.airCapacity))return fleetGroups({...g,units:g.units.map(v=>v.id===u.id?u:v)},viewer).find(group=>group.members.includes(u.id))||null;
 return group;
}
export function fleetStrength(g,u,viewer=null){return groupFor(g,u,viewer)?FLEET_RULES.strength:0;}
export function baseRange(g,u){if(UNITS[u.type]?.rangedTech&&!g.players[u.owner]?.techs.includes(UNITS[u.type].rangedTech))return 1;return u.type==='drone'&&(g.players[u.owner]?.spaceLaunchDone||g.players[u.owner]?.spaceStage>0)?24:UNITS[u.type]?.range||1;}
export function fleetRange(g,u,viewer=null){const s=UNITS[u.type],spotter=s?.siege&&!['sea','air'].includes(s.domain)&&g.units.some(v=>v.owner===u.owner&&v.hp>0&&UNITS[v.type]?.support==='spotter'&&!unitTransport(v,g.map.tiles[v.tile])&&dist(g.map.tiles[u.tile],g.map.tiles[v.tile],g.map)<=1&&(viewer===null||v.owner===viewer||g.players[viewer]?.visible.includes(v.tile)));return baseRange(g,u)+Math.max(heritageRangeBonus(g,u,viewer),spotter?1:0)+(groupFor(g,u,viewer)?FLEET_RULES.range:0);}
// Resolve overlapping firing disks once for a whole targeting overlay.
export function fleetDisks(g,u,viewer=null){
 const group=groupFor(g,u,viewer);
 const disk=v=>({origin:g.map.tiles[v.tile],radius:fleetRange(g,v,viewer)});
 if(!group)return [disk(u)];
 const disks=g.units.filter(v=>group.members.includes(v.id)).map(v=>({...disk(v),id:v.id}));
 const connected=new Set([u.id]);
 let changed=true;
 while(changed){
  changed=false;
  for(const d of disks)if(!connected.has(d.id)&&disks.some(w=>connected.has(w.id)&&dist(d.origin,w.origin,g.map)<=d.radius+w.radius)){
   connected.add(d.id);changed=true;
  }
 }
 return disks.filter(d=>connected.has(d.id));
}
export function fleetReach(g,u,target,viewer=null){
 if(dist(g.map.tiles[u.tile],target,g.map)<=fleetRange(g,u,viewer))return true;
 if(!groupFor(g,u,viewer))return false;
 return fleetDisks(g,u,viewer).some(d=>dist(d.origin,target,g.map)<=d.radius);
}
export function fleetStatus(g,u,viewer=null){const group=groupFor(g,u,viewer);return group?{carrier:group.carrier,members:group.members,strength:FLEET_RULES.strength,range:FLEET_RULES.range,radius:FLEET_RULES.radius}:null;}
export function validateDecks(g){
 for(const u of g.units)if(u.carrierId!==undefined&&(!Number.isInteger(u.carrierId)||UNITS[u.type]?.domain!=='air'||!carrierFor(g,u)))throw Error('Invalid aircraft carrier assignment.');
 for(const c of g.units.filter(u=>UNITS[u.type]?.airCapacity))if(deckAircraft(g,c).length+g.units.filter(u=>u.hp>0&&u.activity?.action.type==='rebase'&&u.activity.action.carrier===c.id).length>carrierCapacity(c))throw Error('Aircraft carrier deck is over capacity.');
}
