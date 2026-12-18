import {UNITS,isWater,oceanTech} from './rules.mjs';
import {baseItem} from './unique-content.mjs';
import {neighbors} from './world.mjs';
import {canEnterTerritory} from './warfare.mjs';
import {ownersAtWar} from './city-states.mjs';
import {unitDetected} from './movement-rules.mjs';

// Distances use quarter tiles. A broken trace is only a diagnostic, never a route.
const FULL=48, LIMIT=96, BREAK=1<<20;
const harbor=t=>!t.pillaged&&baseItem(t.district?.item)==='harbor';
const road=t=>!!t.road&&!t.roadPillaged;
export function fieldUnit(u){
 const s=UNITS[u.type];
 return u.owner>=0&&u.hp>0&&s&&s.domain!=='air'&&!s.recon&&baseItem(u.type)!=='scout'&&(!s.civilian||s.support==='ram'||s.support==='tower');
}
export const supplyPenalty=u=>u.supplyDebt>=3?-4:u.supplyDebt===2?-2:0;

export function supplyNetwork(g,p){
 if(g.settings.supplyLines!==1||!p?.alive)return null;
 const cities=g.cities.filter(c=>c.owner===p.id);
 if(!cities.length)return null;
 const map=g.map,n=map.tiles.length,visible=new Set(p.visible),known=p.knownTiles||{};
 const seen=id=>visible.has(id)?map.tiles[id]:known[id];
 const depots=[],ships=new Set(),blocked=new Set(),ports=new Set(),enemy=new Set(),access=new Map();
 const afloat=p.techs.includes('sailing')||p.techs.includes('shipbuilding'),deep=p.techs.includes(oceanTech(g));
 for(const u of g.units){
  const s=UNITS[u.type];
  if(u.hp<=0||s.civilian||s.domain==='air')continue;
  if(u.owner===p.id){if(s.navalOnly||s.domain==='sea')ships.add(u.tile);}
  else if(visible.has(u.tile)&&ownersAtWar(g,p.id,u.owner)&&unitDetected(g,u,p.id))blocked.add(u.tile);
 }
 for(const c of cities)if(afloat)ports.add(c.tile);
 // Only consult remembered terrain outside sight. Closed borders cannot disclose
 // a change in an unseen minor state's population or the identity of a new seat.
 for(const id of p.explored){
  const t=seen(id);
  if(!t)continue;
  if(t.owner===p.id&&harbor(t))ports.add(id);
  if(g.settings.fieldLogistics===1&&t.depot?.owner===p.id&&road(t)&&(t.owner==null||t.owner===p.id))depots.push(id);
  if(t.cityState||t.cityId!=null&&t.owner!==p.id)blocked.add(id);
  if(t.cityStateTerritory&&visible.has(id)&&!canEnterTerritory(g,{owner:p.id},t))blocked.add(id);
  if(t.owner==null||t.owner===p.id||t.owner<0)continue;
  if(!access.has(t.owner))access.set(t.owner,p.met.includes(t.owner)&&canEnterTerritory(g,{owner:p.id},{owner:t.owner}));
  if(!access.get(t.owner))blocked.add(id);
  else if(ownersAtWar(g,p.id,t.owner))enemy.add(id);
 }
 const cost=new Float64Array(n).fill(Infinity),prev=new Int32Array(n).fill(-1),hub=new Int32Array(n).fill(-1);
 const heap=[],via=new Int32Array(n).fill(-1);
 function offer(id,d,parent,city,relay=-1){
  if(d>=cost[id])return;
  cost[id]=d;prev[id]=parent;hub[id]=city;via[id]=relay;
  let i=heap.length;
  while(i>0){const up=(i-1)>>1;if(heap[up][0]<=d)break;heap[i]=heap[up];i=up;}
  heap[i]=[d,id];
 }
 function spread(){
  while(heap.length){
   const [d,id]=heap[0],tail=heap.pop();
   if(heap.length){
    let i=0;
    while(i*2+1<heap.length){
     let k=i*2+1;if(k+1<heap.length&&heap[k+1][0]<heap[k][0])k++;
     if(heap[k][0]>=tail[0])break;heap[i]=heap[k];i=k;
    }
    heap[i]=tail;
   }
   if(d!==cost[id])continue;
   const from=seen(id);if(!from)continue;
   const wet=isWater(from);
   for(const raw of neighbors(map,map.tiles[id])){
    const j=raw.id,t=seen(j);if(!t||cost[j]<=d||t.terrain==='ocean'&&!deep)continue;
    const water=isWater(t);
    if(t.terrain==='mountain'&&!t.tunnel)continue;
    if(!wet&&water&&!ports.has(id)&&!ports.has(j))continue;
    if(wet&&!water&&!ports.has(id)&&!ports.has(j)&&!ships.has(id))continue;
    const rail=from.railroad&&t.railroad;
    let step=water?3:road(from)&&road(t)?rail?1:2:t.hill||t.feature==='forest'||t.feature==='jungle'||t.feature==='marsh'?6:4;
    if(enemy.has(j))step++;
    if(blocked.has(j)||t.tunnel&&t.roadPillaged)step+=BREAK;
    offer(j,d+step,id,hub[id],via[id]);
   }
  }
 }
 for(const c of cities)offer(c.tile,c.occupation>0?64:0,-1,c.id);
 spread();
 // Only bases reached by a real city convoy may forward supplies. Keep a
 // separate predecessor tree for the city leg, even where relay paths cross.
 const active=depots.filter(id=>cost[id]<=LIMIT&&!blocked.has(id));
 const rawCost=active.length?cost.slice():cost,rawPrev=active.length?prev.slice():prev;
 for(const id of active)offer(id,Math.max(0,rawCost[id]-FULL),-1,hub[id],id);
 if(active.length)spread();
 return {cost,prev,hub,via,rawCost,rawPrev,blocked,seen,active};
}
export const supplyRank=(net,id)=>net.cost[id]<=FULL?2:net.cost[id]<=LIMIT?1:0;
export function supplyReport(net,id,trace=false){
 const d=net.cost[id],rank=supplyRank(net,id);
 const info={state:['cut','strained','linked'][rank],hub:net.hub[id]<0?null:net.hub[id],cost:d>=BREAK?null:d/4};
 const relay=net.via[id];
 if(relay>=0)info.via=relay;
 if(trace){
  info.path=[];
  let tree=net.prev;
  for(let i=id;i>=0;i=tree[i]){
   if(i===relay)tree=net.rawPrev;
   info.path.push(i);
   const t=net.seen(i);
   if(net.blocked.has(i)||t?.tunnel&&t.roadPillaged)info.blockedAt=i;
  }
 }
 return info;
}
export function settleSupply(g){
 if(g.settings.supplyLines!==1)return;
 const recovery=new Map(),networks=new Map();
 for(const u of g.units){
  if(!fieldUnit(u)){delete u.supplyDebt;continue;}
  if(!networks.has(u.owner))networks.set(u.owner,supplyNetwork(g,g.players[u.owner]));
  const net=networks.get(u.owner);
  const rank=net?supplyRank(net,u.tile):2;
  if(u.fortified)recovery.set(u.id,1+rank*2);
  if(rank>0)delete u.supplyDebt;
  else u.supplyDebt=Math.min(3,(u.supplyDebt||0)+1);
 }
 return recovery;
}
