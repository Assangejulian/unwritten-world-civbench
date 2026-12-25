import * as E from './engine.mjs';
import {UNITS,isWater,dist,RESOURCES,resourceRevealed,tileYield} from './rules.mjs';
import {neighbors,indexMap,tilesInRange,terrainAffinity,START_PREFERENCES} from './world.mjs';
import {unitDetected,zocField,movementBlocked} from './movement-rules.mjs';
import {protectedEnvoy} from './warfare.mjs';

// Planning reads remembered geography and visible occupancy, never hidden live entities.
function planningWorld(g,p){
 const known=new Set(p.explored),visible=new Set(p.visible),tiles=g.map.tiles.map(t=>visible.has(t.id)?{...t}:known.has(t.id)&&p.knownTiles?.[t.id]?{...p.knownTiles[t.id]}:{id:t.id,q:t.q,r:t.r,col:t.col,row:t.row,terrain:'mountain',owner:null,cityId:null,hidden:true});
 const cities=[...g.cities.filter(c=>c.owner===p.id||visible.has(c.tile)),...Object.values(p.knownCities||{}).filter(c=>c.owner!==p.id&&!visible.has(c.tile)).map(c=>({...c,hp:200,walls:100,buildings:[],districts:[]}))];
 return {...g,map:indexMap({...g.map,tiles}),cities,units:g.units.filter(u=>u.owner===p.id||visible.has(u.tile)&&unitDetected(g,u,p.id)),known};
}
// A lens is advice, not an order. Never probe whether a remote fogged city exists.
export function settlementLens(g,p,unitId){
 const world=planningWorld(g,p),visible=new Set(p.visible);
 const settler=world.units.find(u=>u.owner===p.id&&u.type==='settler'&&(unitId===undefined||u.id===unitId));
 const origin=settler&&world.map.tiles[settler.tile],siteCache=new Map(),harvest=new Map();
 const profile=START_PREFERENCES[p.leaderKey];
 const foodAndIndustry=t=>{
  if(!harvest.has(t.id))harvest.set(t.id,tileYield(t,p,world));
  return harvest.get(t.id);
 };
 // Only met city-states block projected sites. In fog retain their last known centre;
 // a hidden capture (or a new hidden city) must not change a player's overlay.
 const states=(g.cityStates?.states||[]).filter(st=>st.met.includes(p.id)&&(!visible.has(st.tile)||st.capturedBy===null));
 world.cityStates={...g.cityStates,states:states.map(st=>({...st,capturedBy:null}))};
 const publicFound=new Set(world.units.filter(u=>p.alive&&!g.winner&&u.owner===p.id&&u.type==='settler'&&u.hp>0&&u.moves>0&&!u.acted&&!u.activity&&!E.receivingTreatment(g,u)&&E.canSettle(g,p,g.map.tiles[u.tile])).map(u=>u.tile));
 const sites=[];
 for(const t of world.map.tiles){
  if(!visible.has(t.id)||t.hidden)continue;
  if(!E.canSettle(world,p,t)){
   const reason=isWater(t)?'水域不可建城':t.terrain==='mountain'?'山脉不可建城':t.naturalWonder?'自然奇观不可建城':t.cityState||t.cityStateTerritory?'城邦领地不可建城':t.owner!=null&&t.owner!==p.id?'其他文明的领地':t.fort||t.district?'地块已有设施':'与已知城市或城邦不足四格';
   sites.push({tile:t.id,tier:'blocked',legal:false,score:null,reason});continue;
  }
  // A known permanent water/mountain/wonder cannot hide a founded city. For other
  // fogged sites we withhold a judgment rather than peeking at the real world.
  // The settler's own offered "Found" action already certifies its current tile.
  const uncertain=!publicFound.has(t.id)&&tilesInRange(world.map,t,3).some(n=>!visible.has(n.id)&&(!world.known.has(n.id)||n.hidden||!(isWater(n)||n.terrain==='mountain'||n.naturalWonder)));
  if(uncertain){sites.push({tile:t.id,tier:'unscored',legal:null,score:null,reason:'周边三格仍有未确认地带，尚不能核实城市间距'});continue;}
  // Compare the first workable plots, not just the sum of two full rings.
  // No path or resource queries against hidden tiles are needed.
  let score=E.settlementValue(world,p,t,world.known,false,siteCache);
  const first=neighbors(world.map,t).filter(n=>world.known.has(n.id)&&!n.hidden);
  let food=0,industry=0,overlap=0,oasis=false;
  const luxuries=new Set(),reasons=[];
  for(const n of first){
   if(n.owner!=null&&n.owner!==p.id||n.territoryCity!=null||n.district){overlap++;continue;}
   const y=foodAndIndustry(n);
   food=Math.max(food,y.food);industry=Math.max(industry,y.production);
   oasis||=n.feature==='oasis';
   if(resourceRevealed(n.resource,p)&&RESOURCES[n.resource].category==='luxury')luxuries.add(n.resource);
  }
  const steps=origin?dist(t,origin,world.map):0;
  score+=Math.min(4,food)*3+Math.min(3,industry)*3+Math.min(2,luxuries.size)*6-overlap*5;
  score-=Math.min(24,steps*1.6)+(food<2?9:0)+(industry<1?6:0);
  if(t.river||oasis){score+=5;reasons.push(t.river?'临河':'绿洲');}
  // Reuse the map generator's preferences, with only remembered neighbours.
  // Food and production take precedence over matching a favourite biome.
  const fit=terrainAffinity(profile,t,first,world.map.height);
  score+=Math.min(10,fit*.2);
  if(t.terrain==='desert'&&(profile==='desert'||profile==='oasis')&&(t.river||oasis||food>=3))score+=12;
  if(fit>=40)reasons.push('适宜本文明');
  if(luxuries.size)reasons.push('奢侈资源');
  if(food>=3&&industry>=2)reasons.push('粮产兼备');
  if(overlap>=2)reasons.push('可用地少');
  sites.push({tile:t.id,tier:'legal',legal:true,score:Math.round(score*10)/10,reason:reasons.slice(0,2).join(' · ')});
 }
 // A lone confirmed tile is often just the settler's feet. Never present it as a comparison.
 const ranked=sites.filter(s=>s.legal===true).sort((a,b)=>b.score-a.score||a.tile-b.tile);
 const picks=[];
 if(ranked.length>1)for(const s of ranked){
  if(s.score<ranked[0].score-Math.max(10,Math.abs(ranked[0].score)*.18))break;
  const t=world.map.tiles[s.tile];
  if(picks.every(other=>dist(t,other,world.map)>=4)){
   s.tier='recommended';picks.push(t);
   if(picks.length===3)break;
  }
 }
 return sites;
}
class Queue{
 constructor(){this.nodes=[];}
 push(node){const a=this.nodes;a.push(node);let i=a.length-1;while(i>0){const j=(i-1)>>1;if(a[j].rank<=node.rank)break;a[i]=a[j];i=j;}a[i]=node;}
 pop(){const a=this.nodes,first=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1].rank<a[j].rank)j++;if(a[j].rank>=last.rank)break;a[i]=a[j];i=j;}a[i]=last;}return first;}
}
export function unitRoute(g,p,u,destination){
 if(!u||u.owner!==p.id||u.hp<=0||u.type==='trader'||UNITS[u.type].domain==='air'||(u.type==='envoy'&&u.envoy?.state!=='travelling')||!Number.isInteger(destination)||!p.explored.includes(destination))return null;
 const route=routeSearch(g,p,u,tile=>tile===destination);return route&&{...route,destination,...(marchHostileNear(g,p,u)?{nearbyHostile:true}:{})};
}
// Shared remembered-geography search: the first (cheapest) tile accepted by goal(tile, world).
function routeSearch(g,p,u,goal){
 const w=planningWorld(g,p),actor=w.units.find(v=>v.id===u.id),partner=E.linkedPartner(w,actor),escort=partner?.tile===actor.tile,limit=Math.min(E.movementAllowance(w,actor),escort?E.movementAllowance(w,partner):Infinity),controls=zocField(w,actor),otherControls=escort?zocField(w,partner):new Set();
 if(!Number.isFinite(limit)||limit<=0)return null;
 const remaining=u.acted||movementBlocked(g,u)?0:Math.min(u.moves,escort?partner.moves:Infinity,limit),round=remaining>0?0:1,start={tile:u.tile,round,remaining:remaining||limit,steps:0,parent:null,rank:round*(limit+1)},queue=new Queue(),best=new Map();queue.push(start);let reached;
 // Continuous routes issue a validated move for each edge. A single
 // move's range cap does not limit the number of affordable road edges.
 // An earlier arrival can always wait for the same future budget.
 best.set(start.tile,start.rank);
 for(let visited=0;queue.nodes.length&&visited<Math.min(120000,g.map.tiles.length*40);visited++){
  const n=queue.pop();if(n.rank>best.get(n.tile)+1e-9)continue;if(n.tile!==u.tile&&goal(n.tile,w)){reached=n;break;}if(n.round>=100)continue;
  const from=w.map.tiles[n.tile];if(n.tile!==u.tile&&from.cityId!==null&&from.owner!==p.id)continue;
  for(const raw of neighbors(w.map,from)){const to=w.map.tiles[raw.id];if(!w.known.has(to.id))continue;const step=Math.max(E.movementCost(w,p,actor,from,to),escort?E.movementCost(w,p,partner,from,to):0);if(!Number.isFinite(step)||step>limit+1e-9)continue;
   let turn=n.round,left=n.remaining,steps=n.steps;if(step>left+1e-9){turn++;left=limit;steps=0;}
   left=Math.max(0,left-step);steps++;if(controls.has(to.id)||otherControls.has(to.id)||w.units.some(v=>v.tile===to.id&&E.canCaptureCivilian(w,actor,v)))left=0;
   const next={tile:to.id,round:turn,remaining:left,steps,step,parent:n,rank:turn*(limit+1)+limit-left+steps*.00001},k=next.tile;if(next.rank>=(best.get(k)??Infinity)-1e-9)continue;best.set(k,next.rank);queue.push(next);
  }
 }
 if(!reached)return null;
 const nodes=[];
 for(let n=reached;n;n=n.parent)nodes.push(n);
 nodes.reverse();
 const route={path:nodes.map(n=>n.tile),arrivals:nodes.map(n=>n.round+1),turns:reached.round+1,destination:reached.tile,knownOnly:true};
 // Quote only what the owner's remembered map predicted, not a hidden tile.
 const stop=nodes.find(n=>n.round===1&&n.parent?.round===0);
 if(stop?.parent.remaining>1e-9)route.budgetStop={remaining:stop.parent.remaining,cost:stop.step};
 return route;
}

// Civ6 automated exploration: the cheapest reachable remembered tile that borders unexplored ground and is free of
// visible units. Only explored geography and visible occupancy are read.
export function explorationRoute(g,p,u){
 if(!u||u.owner!==p.id||u.hp<=0||UNITS[u.type].domain==='air'||u.type==='envoy'||u.type==='trader')return null;
 const explored=new Set(p.explored),frontier=id=>neighbors(g.map,g.map.tiles[id]).some(n=>!explored.has(n.id));
 return routeSearch(g,p,u,(tile,w)=>frontier(tile)&&!w.units.some(v=>v.tile===tile&&v.hp>0&&v.id!==u.id)&&w.map.tiles[tile].cityId==null);
}
const hostileNear=(g,p,u)=>!protectedEnvoy(u)&&g.units.some(v=>v.owner!==p.id&&!UNITS[v.type].civilian&&v.hp>0&&p.visible.includes(v.tile)&&unitDetected(g,v,p.id)&&E.atWar(g,p.id,v.owner)&&dist(g.map.tiles[v.tile],g.map.tiles[u.tile],g.map)<=2);
// Spends the unit's movement on successive frontier legs; stops (and hands the unit back) when nothing is left to
// explore, the way is blocked or a hostile unit is close.
export function advanceExploration(g,p,u,command){
 for(let leg=0;leg<6&&u.stance==='explore'&&!u.acted&&u.moves>0&&g.units.includes(u);leg++){
  if(hostileNear(g,p,u)){delete u.stance;delete u.moveOrder;E.event(g,'military','附近发现敌对单位，自动探索已停止。',p.id,u.tile);return;}
  if(!u.moveOrder){const route=explorationRoute(g,p,u);if(!route){delete u.stance;E.event(g,'explore',UNITS[u.type].name+' 附近已没有可抵达的未探索区域，等待新命令。',p.id,u.tile);return;}u.moveOrder={destination:route.destination,issuedTurn:g.turn,explore:true};}
  const before=u.tile;advanceMoveOrder(g,p,u,command);
  if(u.tile===before){delete u.moveOrder;break;}
 }
}
const marchHostileNear=(g,p,u)=>!protectedEnvoy(u)&&g.units.some(v=>v.hp>0&&v.owner!==p.id&&!UNITS[v.type].civilian&&p.visible.includes(v.tile)&&unitDetected(g,v,p.id)&&E.atWar(g,p.id,v.owner)&&dist(g.map.tiles[v.tile],g.map.tiles[u.tile],g.map)<=2);
// This flag describes the existing owner-addressed event only; no hidden actor or route is attached.
function haltMarch(g,p,u,message){
 const explicit=!u.moveOrder?.explore;delete u.moveOrder;E.event(g,'military',message,p.id,u.tile);if(explicit)g.events[0].marchStopped=true;
}
// Each leg is admitted again using the real engine, including new blockers and fog discoveries.
export function advanceMoveOrder(g,p,u,command){
 if(!u.moveOrder||u.acted||u.moves<=0)return false;
 const enemyNear=()=>marchHostileNear(g,p,u);
 if(enemyNear()){haltMarch(g,p,u,'发现附近敌军，连续行军已停止；请重新下令。');return false;}
 const route=unitRoute(g,p,u,u.moveOrder.destination);if(!route){haltMarch(g,p,u,'已知地形上已无通路，连续行军已停止；请重新下令。');return false;}
 let moved=false;for(let i=1;i<route.path.length;i++){if(u.acted||u.moves<=0||route.arrivals[i]>1)break;if(i>1&&enemyNear()){haltMarch(g,p,u,'发现附近敌军，连续行军已停止；请重新下令。');break;}const tile=route.path[i];if(!E.reachable(g,p,u).some(v=>v.tile===tile)){haltMarch(g,p,u,'下一步暂时无法通行，连续行军已停止；请重新下令。');break;}command({type:'move',unit:u.id,tile,continueRoute:true});moved=true;if(u.tile===route.destination){delete u.moveOrder;break;}}
 return moved;
}
