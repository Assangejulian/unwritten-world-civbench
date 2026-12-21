import {UNITS,dist,isWater} from './rules.mjs';
import {neighbors} from './world.mjs';
import {depotSite,DEPOT_COST} from './warfare.mjs';
import {fieldUnit,supplyReport} from './supply-lines.mjs';
import {availableStock,stockRules} from './strategic-stock.mjs';
import {routeGuidance} from './campaign.mjs';
import {baseItem} from './unique-content.mjs';

// Plan from friendly positions and the same remembered supply tree shown to this seat.
// A distant objective justifies recruitment, but engineers never scout ahead of the column.
export function engineerPlan(g,p,{units,own,actions,enemies,enemyCities,finance,network:net}){
 if(!net)return;
 const map=g.map,gap=(a,b)=>dist(map.tiles[a],map.tiles[b],map);
 const engineers=units.filter(u=>UNITS[u.type].engineer&&u.hp>0);
 const orders=actions.filter(a=>a.type==='produce'||a.type==='purchase');
 const recruitment=orders.filter(a=>UNITS[a.item]?.engineer);
 for(const a of recruitment)a.hint.engineerPriority=0;
 if(!engineers.length&&!recruitment.length&&!orders.some(a=>a.hint.baseItem==='barracks'))return;
 const war=Object.values(p.relations).some(r=>r.status==='war');
 const columns=new Map(),retreating=new Set();
 if(war)for(const op of p.aiState?.ops||[])for(const id of op.members){
  if(op.cancelled||op.state==='retreat')retreating.add(id);
  else if(p.relations[op.enemy]?.status==='war')columns.set(id,op);
 }
 const fronts=[];
 if(war)for(const u of units){
  const s=UNITS[u.type];
  if(!fieldUnit(u)||s.domain==='sea'||s.navalOnly||isWater(net.seen(u.tile))||
    retreating.has(u.id)||p.aiState?.fallbackUnits?.[u.id]?.until>g.turn)continue;
  const op=columns.get(u.id),cost=net.cost[u.tile];
  if(!op&&cost<20||net.hub[u.tile]<0)continue;
  const score=(op?60:0)+(s.siege?12:0)+Math.min(100,cost)+(u.supplyDebt||0)*7;
  fronts.push({tile:u.tile,score,op});
 }
 fronts.sort((a,b)=>b.score-a.score);
 const front=fronts[0],pending=own.some(c=>UNITS[c.production?.item]?.engineer);
 const expedition=front&&(net.cost[front.tile]>=20||front.op&&gap(front.op.rally,front.op.tile)>=6);
 if(expedition&&!engineers.length&&!pending){
  // Select one productive, safe city. Do not displace urgent defense or a planned capturer.
  const trained=own.some(c=>c.buildings.some(b=>baseItem(b)==='barracks')||baseItem(c.production?.item)==='barracks');
  const candidates=trained?recruitment:orders.filter(a=>a.hint.baseItem==='barracks');
  const merit=a=>a.hint.turns*2+gap(own.find(c=>c.id===a.city).tile,front.tile)+(a.hint.placementLoss||0)*4;
  const choice=candidates.filter(a=>a.type==='produce'&&!a.hint.defenseUrgency&&!a.hint.captureNeeded&&!a.hint.strategicDeposit)
   .sort((a,b)=>merit(a)-merit(b))[0];
  if(choice)choice.hint.engineerPriority=trained?(net.cost[front.tile]>48?305:220):225;
 }
 if(!engineers.length)return;

 const threats=enemies.filter(u=>!UNITS[u.type].civilian);
 const risk=id=>{
  const t=net.seen(id);
  if(t?.cityId!=null&&t.owner===p.id)return 0;
  let value=enemyCities.some(c=>gap(id,c.tile)<=2)?4:0;
  for(const e of threats){
   const s=UNITS[e.type],d=gap(e.tile,id);
   if(d<=Math.max(s.range||1,s.class==='cavalry'?s.moves:2))value+=Math.max(1,6-d);
  }
  return value;
 };
 const eligible=t=>t&&(t.owner===p.id||t.owner==null)&&!t.cityState&&!t.cityStateTerritory&&!t.naturalWonder&&
  (!t.depot||t.depot.owner===p.id)&&!isWater(t)&&t.terrain!=='mountain'&&!net.blocked.has(t.id);
 const jobs=new Map(),depots=[],occupied=new Set(units.filter(u=>u.hp>0&&UNITS[u.type].civilian&&!UNITS[u.type].engineer).map(u=>u.tile));
 function offer(t,type,priority){
  if(!eligible(t)||occupied.has(t.id)||risk(t.id)>0||priority<=(jobs.get(t.id)?.priority||0))return;
  jobs.set(t.id,{tile:t.id,type,priority});
 }
 for(const id of p.explored){
  const t=net.seen(id);
  if(t?.depot?.owner===p.id)depots.push(id);
  if(t?.roadPillaged&&(t.owner===p.id||t.depot?.owner===p.id))offer(t,'repair',t.depot?340:t.railroad?280:130);
 }
 const stock=stockRules(g),coal=stock?availableStock(g,p,'coal'):0;
 const budget=finance.arrears>.01?0:p.gold-finance.projectedUpkeep*2;
 const rail=p.techs.includes('steam')&&(stock?coal>=2:budget>=DEPOT_COST+15);
 // Use the column's shared approaches. A single moving battery must not
 // redirect road crews every time its nearest supply city changes.
 const routes=fronts.filter(f=>front.op?f.op===front.op:gap(f.tile,front.tile)<=4).slice(0,16);
 const traffic=new Map();
 for(const f of routes){
  const report=supplyReport(net,f.tile,true),path=report.path;
  const far=net.cost[f.tile]>=40||f.op&&net.cost[f.tile]>=32;
  for(let i=1;i<path.length;i++){
   const id=path[i],t=net.seen(id);
   if(!t||isWater(t))break;
   traffic.set(id,(traffic.get(id)||0)+1);
   const around=neighbors(map,map.tiles[id]).map(n=>net.seen(n.id)).filter(Boolean);
   // A detour around a broken rail or depot must not hide the repair.
   for(const n of [t,...around])if(n.roadPillaged&&n.road)offer(n,'repair',n.depot?385:n.railroad?370:335);
   if(!eligible(t)||t.roadPillaged)continue;
   const raw=net.rawCost[id];
   if(report.via==null&&far&&budget>=DEPOT_COST&&raw>=32&&raw<=88&&depotSite(t,p.id)&&
     depots.every(j=>gap(id,j)>=6)&&own.every(c=>gap(id,c.tile)>=5))
    offer(t,'buildDepot',300-Math.abs(raw-48)/2);
   const links=around.filter(n=>n.road&&!n.roadPillaged);
   const connect=links.length>=2?36:links.length?18:0;
   if(!t.road)offer(t,'buildRoad',160+connect);
   if(rail&&!t.railroad&&(links.some(n=>n.railroad)||t.cityId!=null&&links.length))
    offer(t,'buildRailroad',t.road?110:185+connect);
   if(f===front&&f.op&&raw>=24&&i<=4&&t.cityId==null)offer(t,'follow',70-i*5);
  }
 }
 const claimed=new Set();
 engineers.sort((a,b)=>(jobs.get(b.tile)?.priority||0)-(jobs.get(a.tile)?.priority||0));
 for(const u of engineers){
  const moves=actions.filter(a=>a.unit===u.id),here=risk(u.tile);
  if(!moves.length)continue;
  const visits=p.memory?.visits?.[u.id]||[];
  const rank=j=>j.priority+Math.min(20,(traffic.get(j.tile)||0)*4)-
   (j.type==='buildDepot'?6:12)*gap(u.tile,j.tile)+(u.tile===j.tile?55:0);
  const job=[...jobs.values()].filter(j=>!claimed.has(j.tile)&&
   (j.type!=='follow'||gap(u.tile,j.tile)>4&&!visits.includes(j.tile))&&
   (u.tile!==j.tile||moves.some(a=>a.type===j.type)))
   .sort((a,b)=>rank(b)-rank(a))[0];
  if(job){
   claimed.add(job.tile);
   if(job.type==='buildDepot')for(const j of jobs.values())if(j.type==='buildDepot')claimed.add(j.tile);
  }
  const route=job&&job.tile!==u.tile?routeGuidance(g,p,u,[job],{explore:false,avoidOccupied:true}):null;
  for(const a of moves){
   const h=a.hint??={},t=net.seen(a.tile??u.tile);
   let priority=0;
   if(a.type==='move'||a.type==='jump'){
    const danger=risk(a.tile),shelter=t.cityId!=null&&t.owner===p.id;
    const safe=!danger&&!h.danger&&!h.rangedThreat&&!h.hazardDamage;
    if((here||h.currentHazardDamage)&&(safe||danger<here&&!h.hazardDamage)){
     priority=480+Number(shelter)*40+Number(t.owner===p.id)*15-danger*32-Math.min(100,net.cost[a.tile])*.1;
     h.engineerTask='withdraw';
    }
    else if(safe&&!isWater(t)&&(t.owner==null||t.owner===p.id)&&!h.transit?.slice(1,-1).some(id=>risk(id)>0)){
     const gain=route&&route.distance(u.tile)<900?route.progress(u.tile,a.tile):job?gap(u.tile,job.tile)-gap(a.tile,job.tile):0;
     const backtrack=visits.slice(-3).includes(a.tile)&&job?.tile!==a.tile;
     if(gain>0&&(!backtrack||job.type!=='follow'))priority=120+gain*30+(job.tile===a.tile?35:backtrack?-75:0);
     else if(h.trafficYield&&job?.tile!==u.tile&&!visits.includes(a.tile))priority=85;
    }
   }else if(!here&&!h.currentHazardDamage){
    if(job?.tile===u.tile&&a.type===job.type)priority=job.priority;
    else if(!job&&a.type==='repair')priority=100;
    else if(!job&&a.type==='buildFort'&&h.frontier&&!h.resource&&war)priority=95;
    else if(a.type==='fortify'&&u.hp<65)priority=210;
   }
   if(a.type==='buildRailroad'&&stock)Object.assign(h,{stockResource:'coal',stockCost:1,stockAvailable:coal});
   h.engineerPriority=priority;
   if(priority>0&&job&&!h.engineerTask){h.engineerTask=job.type;h.engineerTarget=job.tile;}
  }
 }
}
