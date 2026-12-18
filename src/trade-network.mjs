import {isWater,dist,gamePace,DIRECTIONS,canonicalTileKey} from './rules.mjs';
import {usesStateTrade,tradeDestination,tradeContact} from './trade-destinations.mjs';
import {neighbors} from './world.mjs';

const LAND_RANGE=15,SEA_RANGE=30;
const harbor=t=>!t?.pillaged&&['harbor','royalnavydockyard','cothon'].includes(t?.district?.item);
const wet=t=>!!t&&(isWater(t)||(!t.pillaged&&['canal','panama_canal'].includes(t.district?.item)));

function searchWithPosts(starts,seen,map,canStep,max,posts){
 const first=new Map(),budget=new Map(),queue=starts.map(id=>({id,left:max,n:0,prev:null}));
 for(const entry of queue){first.set(entry.id,entry);budget.set(entry.id,max);}
 for(let i=0;i<queue.length;i++){
  const v=queue[i];if(v.left<1||v.n>=60)continue;
  for(const t of neighbors(map,map.tiles[v.id])){
   if(!canStep(seen(t.id),seen(v.id)))continue;
   const left=posts.has(t.id)?max:v.left-1;
   if((budget.get(t.id)??-1)>=left)continue;
   // Replenishing a route must actually pass through a post; do not build a loop.
   let seenOnPath=false;for(let n=v;n;n=n.prev)if(n.id===t.id){seenOnPath=true;break;}
   if(seenOnPath)continue;
   const next={id:t.id,left,n:v.n+1,prev:v};budget.set(t.id,left);if(!first.has(t.id))first.set(t.id,next);queue.push(next);
  }
 }
 return dest=>{if(!first.has(dest))return null;const path=[];for(let n=first.get(dest);n;n=n.prev)path.push(n.id);return path.reverse();};
}
function search(starts,seen,map,canStep,max,posts=null){
 if(posts?.size)return searchWithPosts(starts,seen,map,canStep,max,posts);
 const queue=starts.map(id=>[id,0]),parent=new Map(starts.map(id=>[id,null]));
 for(let i=0;i<queue.length;i++){
  const [id,n]=queue[i];if(n>=max)continue;
  for(const t of neighbors(map,map.tiles[id])){
   if(parent.has(t.id)||!canStep(seen(t.id),seen(id)))continue;
   parent.set(t.id,id);queue.push([t.id,n+1]);
  }
 }
 return dest=>{if(!parent.has(dest))return null;const path=[];for(let i=dest;i!=null;i=parent.get(i))path.push(i);return path.reverse();};
}

export function tradeGeometry(g,p,from,seen,hasCartography){
 const hostile=new Set(usesStateTrade(g)?g.cityStates.states.filter(s=>s.met.includes(p.id)&&s.wars.includes(p.id)).map(s=>s.id):[]);
 const open=t=>!hostile.has(t.cityStateTerritory)&&!hostile.has(t.cityState);
 const onLand=t=>!!t&&open(t)&&!isWater(t)&&(t.terrain!=='mountain'||!!t.tunnel)&&!(t.owner>=0&&p.relations[t.owner]?.status==='war');
 const seaTile=t=>wet(t)&&open(t)&&!(t.owner>=0&&p.relations[t.owner]?.status==='war')&&(t.terrain!=='ocean'||hasCartography);
 const portAllows=(t,next)=>!t?.district?.canalPorts||t.district.canalPorts.some(d=>{
  const [q,r]=DIRECTIONS[d]||[];return g.map.index?.[canonicalTileKey(t.q+q,t.r+r,g.map)]?.id===next?.id;
 });
 const onSea=(t,previous)=>seaTile(t)&&portAllows(t,previous)&&portAllows(previous,t);
 const posts=(p.tradingPosts||[]).map(id=>tradeDestination(g,id)).filter(c=>c&&seen(c.tile)&&
   (c.state?tradeContact(c,p):c.owner===p.id||p.knownCities?.[c.id]?.tile===c.tile));
 const land=search([from.tile],seen,g.map,onLand,LAND_RANGE,new Set(posts.map(c=>c.tile)));
 // Prefer a through line only inside the normal range and a small detour.
 const running=t=>onLand(t)&&t.road&&t.railroad&&!t.roadPillaged;
 const rail=running(seen(from.tile))?search([from.tile],seen,g.map,running,LAND_RANGE):null;
 const ports=city=>{
  const center=g.map.tiles[city.tile],out=[];
  if(seen(center.id))for(const t of neighbors(g.map,center))if(onSea(seen(t.id),seen(center.id)))out.push({tile:t.id,prefix:[center.id]});
  // A harbor can link an inland city to the sea. Foreign facilities are taken
  // only from current observations or same-city remembered tiles.
  for(const raw of neighborsWithinThree(g.map,center)){
   const t=seen(raw.id);if(!t||!harbor(t)||t.district.city!==city.id||!seaTile(t))continue;
   const approach=search([center.id],seen,g.map,onLand,3),near=neighbors(g.map,raw).map(n=>approach(n.id)).filter(Boolean).sort((a,b)=>a.length-b.length)[0];
   if(near)out.push({tile:t.id,prefix:near});
  }
  return out;
 };
 const sea=new Map(ports(from).map(entry=>[entry.tile,entry])),seaPosts=sea.size?new Set(posts.flatMap(c=>ports(c).map(v=>v.tile))):null,seaRoute=sea.size?search([...sea.keys()],seen,g.map,onSea,SEA_RANGE-1,seaPosts):null;
 return to=>{
  const direct=land(to.tile);let winner=direct&&{kind:'land',path:direct};
  if(sea.size&&dist(g.map.tiles[from.tile],g.map.tiles[to.tile],g.map)<=(seaPosts?.size?66:SEA_RANGE+6)){
   for(const exit of ports(to)){
    const atSea=seaRoute(exit.tile);if(!atSea)continue;
    const path=[...sea.get(atSea[0]).prefix,...atSea,...exit.prefix.slice().reverse()].filter((v,i,a)=>i===0||v!==a[i-1]);
    if(!winner||path.length<winner.path.length)winner={kind:'sea',path};
   }
  }
  const express=rail?.(to.tile);
  if(winner&&express?.length>=4&&express.length<=winner.path.length+2)winner={kind:'land',path:express};
  if(winner){
   const gold=railwayService(g.map,winner.path,seen).gold;
   if(gold)winner.railGold=gold;
  }
  return winner;
 };
}

function neighborsWithinThree(map,center){
 const out=[],known=new Set([center.id]);let front=[center];
 for(let i=0;i<3;i++){const next=[];for(const t of front)for(const n of neighbors(map,t))if(!known.has(n.id)){known.add(n.id);next.push(n);out.push(n);}front=next;}
 return out;
}

export function newTradeDuration(g,path){
 const needed=2*Math.max(1,path.length-1),base=Math.max(12,Math.round(25*gamePace(g).factor));
 return Math.ceil(base/needed)*needed;
}
// Re-evaluate the actual route at settlement. A broken line may still have local service.
export function railwayService(map,path,seen=id=>map.tiles[id]){
 let links=0,run=0,longest=0,previous=null;
 for(const id of path){
  const t=seen(id);
  if(!t?.road||!t.railroad||t.roadPillaged||isWater(t)){previous=null;run=0;continue;}
  if(previous&&dist(previous,map.tiles[id],map)===1){
   links++;longest=Math.max(longest,++run);
  }else run=0;
  previous=map.tiles[id];
 }
 const direct=links>=3&&links===path.length-1;
 return {links,longest,direct,gold:direct?5:longest>=3?3:links?2:0};
}
export function tradeCanalGold(path,seen){
 const canal=path.some(id=>{
  const t=seen(id);
  return !!t&&!t.pillaged&&['canal','panama_canal'].includes(t.district?.item);
 });
 return Number(canal)*2;
}
export function infrastructureTradeGold(g,route){
 if(!route.routing)return null;
 return tradeCanalGold(route.path,id=>g.map.tiles[id])+railwayService(g.map,route.path).gold;
}
