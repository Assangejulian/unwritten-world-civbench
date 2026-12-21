import {navalTile,navalStepAllowed} from './waterworks.mjs';
import {unitDetected} from './movement-rules.mjs';
import {canShareUnitTile,UNITS,DIRECTIONS,canonicalTileKey,dist,isWater,canEmbark,oceanTech,leaderFor,unitTransport,occupationUnit} from './rules.mjs';
import {canEnterTerritory,protectedEnvoy} from './warfare.mjs';

const hostile=(p,owner)=>owner===-1||p.relations[owner]?.status==='war';
const power=u=>Math.max(5,UNITS[u.type].ranged||UNITS[u.type].strength||0)*u.hp/100;
export function defenseSituation(g,p,c,visible=new Set(p.visible)){
  const center=g.map.tiles[c.tile];
  const threats=g.units.filter(u=>u.hp>0&&u.owner!==p.id&&hostile(p,u.owner)&&(visible.has(u.tile)&&unitDetected(g,u,p.id))&&!UNITS[u.type].civilian&&!UNITS[u.type].navalOnly&&!protectedEnvoy(u)&&dist(center,g.map.tiles[u.tile],g.map)<=5);
  const close=threats.filter(u=>dist(center,g.map.tiles[u.tile],g.map)<=3);
  const defenders=g.units.filter(u=>u.hp>20&&u.owner===p.id&&!UNITS[u.type].civilian&&UNITS[u.type].domain!=='air'&&!isWater(g.map.tiles[u.tile])&&dist(center,g.map.tiles[u.tile],g.map)<=3);
  const threatPower=threats.reduce((s,u)=>s+power(u)*(dist(center,g.map.tiles[u.tile],g.map)<=3?1:.4),0);
  const defensivePower=defenders.reduce((s,u)=>s+power(u),0)+(c.walls>0?14:0);
  const shortfall=Math.max(0,threatPower*1.15-defensivePower);
  const urgency=threats.length&&shortfall>0?Math.min(3,(close.length?1:0.4)+shortfall/35+(c.hp<100?.6:0)):0;
  return {urgency,shortfall,threatPower,defensivePower,frontline:defenders.filter(u=>!UNITS[u.type].ranged&&!UNITS[u.type].siege&&u.hp>35).length,minStrength:Math.max(0,...threats.map(u=>(UNITS[u.type].strength||0)*.7)),close:close.length,required:Math.max(1,Math.ceil(threatPower/25)),threats:threats.map(u=>u.id)};
}
export function campaignPosture(g,p,plan){
  const visible=new Set(p.visible),army=g.units.filter(u=>u.owner===p.id&&u.hp>0&&!UNITS[u.type].civilian);
  const wars=Object.entries(p.relations).filter(([,r])=>r.status==='war').map(([id])=>+id);
  const spotted=g.units.filter(u=>wars.includes(u.owner)&&(visible.has(u.tile)&&unitDetected(g,u,p.id))&&!UNITS[u.type].civilian);
  const known=Object.values(p.knownCities||{}).filter(c=>wars.includes(c.owner));
  const ourPower=army.reduce((s,u)=>s+power(u),0),theirPower=Math.max(35,spotted.reduce((s,u)=>s+power(u),0)+known.length*12);
  const ratio=ourPower/theirPower,health=army.length?army.reduce((s,u)=>s+u.hp,0)/army.length/100:0;
  const temperament=leaderFor(p).weights?.aggression||0;
  const temperature=Math.max(.18,Math.min(.92,.42+temperament*.14+(ratio-1)*.16+(health-.7)*.2-(p.warWeariness||0)*.008-(p.gold<20?.12:0)-(wars.length>1?.08:0)+(plan.goal==='domination'?.1:0)));
  return {temperature:Number(temperature.toFixed(2)),stance:!wars.length?'peace':ratio<.7||health<.45?'recover':temperature>.6?'assault':'advance',ratio:Number(ratio.toFixed(2)),knownTargets:known.length};
}

// Rebuild posts from the current board. A capture or a relief can occur between
// economic turns. Neither the previous occupier nor a lost city owns a stale post.
export function occupationPosts(g,p){
  const posts=new Map();
  if(p.manual)return posts;
  const own=g.cities.filter(c=>c.owner===p.id),front=own.filter(c=>c.occupationPlan||c.occupation>0);
  if(!front.length)return posts;
  const tile=u=>g.map.tiles[u.tile],gap=(a,b)=>dist(tile(a),tile(b),g.map),visible=new Set(p.visible);
  const troops=g.units.filter(u=>{
    const spec=UNITS[u.type];
    return u.owner===p.id&&u.hp>0&&spec.strength>0&&!spec.civilian&&!spec.airOnly&&(spec.domain||'land')==='land'&&
      !isWater(tile(u))&&!unitTransport(u,tile(u));
  });
  const active=new Set((p.aiState?.ops||[]).filter(op=>p.knownCities?.[op.city]?.owner===op.enemy&&
    p.relations[op.enemy]?.status==='war').flatMap(op=>op.members));
  const mobile=troops.filter(u=>u.hp>=.65*(UNITS[u.type].maxHp||100)&&u.linkedUnit==null&&!UNITS[u.type].siege&&
    u.type!=='scout'&&!own.some(c=>c.tile===u.tile)&&!active.has(u.id)&&!p.aiState?.fallbackUnits?.[u.id]);
  const fronts=front.map(city=>{
    const threats=new Set(defenseSituation(g,p,city,visible).threats);
    const contacts=g.units.filter(u=>threats.has(u.id)),hostiles=Object.values(p.knownCities||{}).filter(c=>hostile(p,c.owner));
    const canEnter=u=>occupationUnit(u.type)&&!unitTransport(u,tile(u));
    const urgency=u=>gap(u,city)-(canEnter(u)&&gap(u,city)<=2?4:0);
    contacts.sort((a,b)=>urgency(a)-urgency(b)||a.id-b.id);
    const axis=contacts[0]||hostiles.sort((a,b)=>gap(a,city)-gap(b,city)||a.id-b.id)[0];
    const breachRisk=contacts.some(u=>canEnter(u)&&gap(u,city)<=2);
    const flank=breachRisk&&contacts.find(u=>u!==axis&&gap(u,city)<=3);
    return {city,axis,flank,breachRisk,pressure:contacts.length,guard:troops.find(u=>u.tile===city.tile)};
  }).sort((a,b)=>b.pressure-a.pressure||a.city.loyalty-b.city.loyalty||a.city.id-b.city.id);
  // Cover all centers first. A reserve stands one tile back and a screen
  // intercepts on the second ring toward a detected threat or remembered city.
  for(const role of ['guard','reserve','screen','flank'])for(const f of fronts){
    if(role==='screen'&&(!f.axis||!f.pressure&&!(f.city.occupation>0)))continue;
    if(role==='flank'&&!f.flank)continue;
    const axis=role==='flank'?f.flank:f.axis;
    const cost=u=>gap(u,f.city)*12-power(u)*.15+(UNITS[u.type].ranged&&role!=='guard'?4:0)+
      (axis?gap(u,axis)*(role==='reserve'?-2:2):0);
    const unit=role==='guard'&&f.guard||mobile.filter(u=>!posts.has(u.id)&&gap(u,f.city)<=5)
      .sort((a,b)=>cost(a)-cost(b)||a.id-b.id)[0];
    if(unit)posts.set(unit.id,{...f,axis,role});
  }
  return posts;
}

export function postPosition(map,post,here,dest,progress){
  const center=map.tiles[post.city.tile],axis=post.axis&&map.tiles[post.axis.tile];
  const radius=post.role==='guard'?0:post.role==='reserve'||post.breachRisk?1:2;
  const gap=t=>dist(t,center,map);
  const penalty=t=>Math.abs(gap(t)-radius)*3+(axis&&radius?(post.role==='reserve'?-1:2.5)*dist(t,axis,map):0);
  const far=gap(here)>3&&gap(dest)>2;
  const gain=far?progress:penalty(here)-penalty(dest);
  return {frontRole:post.role,atPost:gap(dest)===radius,frontGain:gain,
    ...(radius===0&&here.id===center.id?{holdsPost:true}:{})};
}

// New theater orders use observed defenses only. Once a column is moving,
// changes in score cannot drag it from one objective to the next.
export function theaterObjective(g,p,targets,own,army,command,visible){
  const gap=(a,b)=>dist(g.map.tiles[a.tile],g.map.tiles[b.tile],g.map);
  return targets.map(c=>{
    const base=own.reduce((best,m)=>gap(m,c)<gap(best,c)?m:best);
    const live=visible.has(c.tile)&&g.cities.find(v=>v.id===c.id&&v.owner===c.owner);
    const walls=live?Math.min(5,live.walls/50):(p.cityAppearances?.[c.id]?.wallLevel||0)*1.5;
    const breach=live&&live.hp<=0&&live.walls<=0;
    const pressure=Math.min(5,army.filter(u=>gap(u,c)<=4).length);
    const finish=breach?12:live&&live.hp<100?4:0;
    const retry=command?.city===c.id?command.failures<2?-6:6:0;
    const score=gap(base,c)+walls+retry-(c.isCapital?3:0)-pressure-finish;
    return {c,base,score};
  }).sort((a,b)=>a.score-b.score||a.c.id-b.c.id)[0];
}

// A moving rendezvous is an occupied friendly tile. Capping each contribution
// prevents a lone scout or a distant replacement from steering the whole army.
export function marchCenter(map,members,target){
  const gap=(a,b)=>dist(map.tiles[a],map.tiles[b],map);
  let best;
  for(const u of members){
    const score=members.reduce((n,v)=>n+Math.min(6,gap(u.tile,v.tile)),0)+gap(u.tile,target)*.5;
    if(!best||score<best.score||score===best.score&&u.id<best.id)best={id:u.id,tile:u.tile,score};
  }
  return best?.tile;
}

// Reverse Dijkstra fields use remembered terrain only. Dynamic occupancy stays
// in authoritative reachable(), so a moving friendly unit cannot seal a corridor.
export const CAMPAIGN_LIMITS=Object.freeze({fieldsPerNation:24});
export function settlementGuidance(g,p,u,sites){
  if(sites.length){
    const best=Math.max(...sites.map(site=>site.score));
    const route=routeGuidance(g,p,u,sites.map(site=>({tile:site.t.id,cost:(best-site.score)*.12})),{explore:false});
    if(route.distance(u.tile)<900)return {route,exploring:false};
  }
  // Discover land from reachable remembered frontiers, without inspecting what
  // lies beyond the fog. An isolated nation must not wait for a known colony.
  const tiles=p.knownTiles||{},goals=Object.values(tiles).filter(t=>DIRECTIONS.some(([dq,dr])=>{
    const next=g.map.index[canonicalTileKey(t.q+dq,t.r+dr,g.map)];return next&&!tiles[next.id];
  })).map(t=>({tile:t.id}));
  const route=routeGuidance(g,p,u,goals,{explore:false});
  return {route:route&&route.distance(u.tile)<900?route:null,exploring:true};
}
const caches=new WeakMap();
const knowledgeVersions=new WeakMap();
const neighborCaches=new WeakMap();
function routeNeighbors(map){
 let cache=neighborCaches.get(map);const geometry=[map.width,map.height,map.wrapX,map.tiles.length].join(':');
 if(!cache||cache.index!==map.index||cache.geometry!==geometry){
  cache={index:map.index,geometry,ids:map.tiles.map(t=>DIRECTIONS.map(([dq,dr])=>map.index[canonicalTileKey(t.q+dq,t.r+dr,map)]?.id).filter(id=>id!==undefined))};neighborCaches.set(map,cache);
 }
 return cache.ids;
}
export function routeKnowledgeChanged(g,p){let versions=knowledgeVersions.get(g);if(!versions){versions=new Map();knowledgeVersions.set(g,versions);}versions.set(p.id,(versions.get(p.id)||0)+1);}
export function routeGuidance(g,p,u,goals,{explore=true,avoidOccupied=false}={}){
  if(!goals.length)return null;
  let nations=caches.get(g);if(!nations){nations=new Map();caches.set(g,nations);}
  const revision=[g.turn,p.planRevision||0,p.techs.length,p.explored.length,knowledgeVersions.get(g)?.get(p.id)||0,JSON.stringify(p.relations)].join(':');
  let cache=nations.get(p.id);if(!cache||cache.revision!==revision||cache.visible!==p.visible||cache.known!==p.knownTiles){cache={revision,visible:p.visible,known:p.knownTiles,fields:new Map()};nations.set(p.id,cache);}
  const visibleTiles=cache.visibleSet||(cache.visibleSet=new Set(p.visible));
  const paired=avoidOccupied&&u.linkedUnit!==undefined&&g.units.some(v=>v.id===u.linkedUnit&&v.tile===u.tile&&v.hp>0);
  const contacts=avoidOccupied?g.units.filter(v=>v.hp>0&&(v.owner===p.id?paired||!canShareUnitTile(u,v):visibleTiles.has(v.tile)&&unitDetected(g,v,p.id))):[];
  const occupancy=contacts.map(v=>v.id+','+v.owner+','+v.tile).join(';');
  const embark=canEmbark(p,u.type,g),sea=UNITS[u.type].domain==='sea',deepSea=p.techs.includes(oceanTech(g));
  const key=[UNITS[u.type].domain||'land',embark,u.veteranTraits?.includes('terrain'),u.borderExitOwner,u.envoy?.capital,explore,avoidOccupied,occupancy,goals.map(t=>t.tile+','+(t.range||0)+','+(t.cost||0)+','+!!t.capture).sort().join(';')].join(':');
  if(cache.fields.has(key))return cache.fields.get(key);
  const captureGoals=new Set(goals.filter(goal=>goal.capture).map(goal=>goal.tile)),tiles=p.knownTiles||{},neighbors=routeNeighbors(g.map),observed=t=>tiles[t.id],shipEdge=(from,to)=>!sea||navalStepAllowed(g,from,to,observed),blocked=new Set(contacts.filter(v=>!captureGoals.has(v.tile)).map(v=>v.tile)),pass=t=>!!t&&!blocked.has(t.id)&&t.terrain!=='mountain'&&canEnterTerritory(g,u,t)&&(sea?navalTile(g,t,observed):!isWater(t)||embark)&&(t.terrain!=='ocean'||deepSea)&&(t.cityId==null||t.owner===p.id||captureGoals.has(t.id)||sea&&p.relations[t.owner]?.status==='war'||u.type==='envoy'&&u.envoy?.capital===t.cityId);
  const adjacent=t=>neighbors[t.id].map(id=>tiles[id]).filter(Boolean);
  // Traversability is invariant for a field build; evaluate each known tile once.
  // Keep the public closure's pass() uncached because cached fields can outlive this call.
  const passDuringBuild=new Uint8Array(g.map.tiles.length);
  const traversable=t=>{const entry=passDuringBuild[t.id];if(entry)return entry===1;const result=pass(t);passDuringBuild[t.id]=result?1:2;return result;};
  const terrainTrained=u.veteranTraits?.includes('terrain'),engineering=p.techs.includes('engineering');
  const costs=new Float64Array(g.map.tiles.length).fill(Infinity),targets=new Int32Array(g.map.tiles.length).fill(-1),heap=[];
  const push=(id,cost,target)=>{costs[id]=cost;targets[id]=target;let i=heap.length;heap.push({id,cost,target});while(i){const parent=(i-1)>>1;if(heap[parent].cost<=cost)break;heap[i]=heap[parent];i=parent;}heap[i]={id,cost,target};};
  const pop=()=>{const first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let child=i*2+1;if(child+1<heap.length&&heap[child+1].cost<heap[child].cost)child++;if(heap[child].cost>=last.cost)break;heap[i]=heap[child];i=child;}heap[i]=last;}return first;};
  for(const goal of goals){const center=tiles[goal.tile];if(!center)continue;const seeds=[center],seen=new Set([center.id]);for(let i=0;i<seeds.length;i++)if(dist(center,seeds[i],g.map)<(goal.range||0))for(const t of adjacent(seeds[i]))if(!seen.has(t.id)){seen.add(t.id);seeds.push(t);}for(const t of seeds)if(traversable(t)&&(goal.cost||0)<costs[t.id])push(t.id,goal.cost||0,goal.tile);}
  while(heap.length){const node=pop();if(node.cost!==costs[node.id])continue;const to=tiles[node.id],water=isWater(to),base=1+(!water&&(to.hill||to.feature)&&!terrainTrained?1:0),river=!water&&to.river&&!engineering,road=to.road&&!to.roadPillaged;
    for(const id of neighbors[to.id]){const from=tiles[id];if(!from||!traversable(from)||!shipEdge(from,to))continue;let step=base+(river&&!from.river?1:0);if(road&&from.road&&!from.roadPillaged)step*=.6;const next=node.cost+step;if(next<costs[from.id])push(from.id,next,node.target);}
  }
  let frontier,frontierChecked=false;
  // Occupancy must not turn an already reached attack ring into another move goal.
  const reachedGoal=id=>avoidOccupied&&blocked.has(id)&&tiles[id]&&canEnterTerritory(g,u,tiles[id])?goals.filter(goal=>(goal.range||0)>0&&tiles[goal.tile]&&dist(tiles[id],tiles[goal.tile],g.map)<=goal.range).reduce((best,goal)=>!best||(goal.cost||0)<(best.cost||0)?goal:best,null):null;
  const distance=id=>{
    if(Number.isFinite(costs[id]))return costs[id];
    const reached=reachedGoal(id);if(reached)return reached.cost||0;
    // A shared field excludes occupied transit tiles; each unit reads its source
    // through a free neighboring cell without a separate field per unit.
    if(avoidOccupied&&blocked.has(id)){const best=Math.min(999,...adjacent(tiles[id]).filter(t=>pass(t)&&shipEdge(tiles[id],t)).map(to=>costs[to.id]+(isWater(to)?1:1+((to.hill||to.feature)&&!u.veteranTraits?.includes('terrain')?1:0))));if(best<999)return best;}
    // A remembered capital can be separated by unexplored terrain. Approach a
    // reachable exploration frontier instead of reading live hidden geography.
    if(explore&&!frontierChecked){frontierChecked=true;const frontiers=Object.values(tiles).filter(t=>pass(t)&&DIRECTIONS.some(([dq,dr])=>{const next=g.map.index[canonicalTileKey(t.q+dq,t.r+dr,g.map)];return next&&!tiles[next.id];})).map(t=>({tile:t.id,cost:Math.min(...goals.map(goal=>dist(t,g.map.tiles[goal.tile],g.map)))*1.4}));frontier=frontiers.length?routeGuidance(g,p,u,frontiers,{explore:false,avoidOccupied}):null;}
    return frontier?.distance(id)??999;
  };
  const result={distance,progress:(from,to)=>distance(from)-distance(to),target:id=>{if(targets[id]>=0)return targets[id];const reached=reachedGoal(id);if(reached)return reached.tile;if(avoidOccupied&&blocked.has(id)){const best=adjacent(tiles[id]).filter(t=>pass(t)&&shipEdge(tiles[id],t)).reduce((a,t)=>!a||costs[t.id]<costs[a.id]?t:a,null);if(best&&Number.isFinite(costs[best.id]))return targets[best.id];}return undefined;}};
  if(cache.fields.size>=CAMPAIGN_LIMITS.fieldsPerNation)cache.fields.delete(cache.fields.keys().next().value);cache.fields.set(key,result);return result;
}
