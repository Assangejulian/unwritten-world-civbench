import assert from 'node:assert/strict';
import {field} from './imperial-fixture.mjs';
import * as E from '../src/engine.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {supplyNetwork,supplyReport,settleSupply,supplyPenalty} from '../src/supply-lines.mjs';

function corridor(){
 const f=field(),{g,p,q,home,tile}=f;
 const lane=Array.from({length:24},(_,i)=>tile(i+3,3));
 p.visible=p.explored=lane.map(t=>t.id);p.knownTiles={};
 p.relations[q.id].status=q.relations[p.id].status='war';
 const u=E.addUnit(g,p.id,'warrior',lane[22].id);
 const report=()=>supplyReport(supplyNetwork(g,p),u.tile,true);
 assert.equal(report().hub,home.id);
 assert.equal(report().cost,22);
 return {...f,lane,u,report};
}

{
 const {g,p,u,home,lane,report}=corridor();
 assert.equal(report().state,'strained');
 u.fortified=true;
 assert.equal(settleSupply(g).get(u.id),3);
 for(const t of lane)t.road=true;
 assert.equal(report().cost,11);
 assert.equal(settleSupply(g).get(u.id),5);
 for(const t of lane)t.railroad=true;
 assert.equal(report().cost,5.5);
 lane[8].roadPillaged=true;
 assert.equal(report().cost,7);
 lane[8].terrain='mountain';
 assert.equal(report().hub,null);
 lane[8].tunnel=true;
 assert.equal(report().blockedAt,lane[8].id);
 lane[8].roadPillaged=false;
 assert.equal(report().cost,5.5);
 home.occupation=1;
 assert.equal(report().cost,21.5);
 assert.equal(report().state,'strained');
 const old=lane[10];
 p.knownTiles[old.id]={...old};p.visible=p.visible.filter(id=>id!==old.id);
 old.terrain='mountain';
 assert.equal(report().cost,21.5);
 p.visible=[...p.visible,old.id];
 assert.equal(report().state,'cut');
 console.log('PASS roads, rail, tunnels, damage, recovery, occupation and terrain memory');
}
{
 const {g,p,q,u,lane,report}=corridor();
 const e=E.addUnit(g,q.id,'warrior',lane[10].id);
 assert.equal(report().blockedAt,e.tile);
 assert.equal(report().cost,null);
 assert.equal(settleSupply(g).get(u.id),undefined);
 assert.equal(supplyPenalty(u),0);
 u.fortified=true;
 assert.equal(settleSupply(g).get(u.id),1);
 assert.equal(supplyPenalty(u),-2);
 settleSupply(g);
 assert.equal(supplyPenalty(u),-4);
 const effects=viewer=>E.unitCombatProfile(g,u,false,null,{viewer}).modifiers.filter(m=>m.key==='fieldSupply');
 assert.equal(effects(p.id)[0].value,-4);
 assert.equal(effects(q.id).length,0);
 p.visible=p.visible.filter(id=>id!==e.tile);p.knownTiles[e.tile]={...lane[10]};
 assert.equal(report().state,'strained');
 settleSupply(g);assert.equal(u.supplyDebt,undefined);
 p.visible=[...p.visible,e.tile];e.hp=0;
 lane[10].owner=q.id;p.relations[q.id].status='peace';
 assert.equal(report().state,'cut');
 p.relations[q.id].openBorders=true;
 assert.equal(report().state,'strained');
 console.log('PASS visible interruption, debt, concealment, border access and recovery');
}
{
 const {g,p,u,home,lane,report}=corridor();
 for(const t of lane.slice(1,20))t.terrain='coast';
 assert.equal(report().state,'cut');
 Object.assign(lane[1],{owner:p.id,district:{city:home.id,item:'harbor'}});
 const escort=E.addUnit(g,0,'galley',lane[19].id);
 assert.equal(report().state,'strained');
 lane[1].pillaged=true;assert.equal(report().state,'cut');
 p.techs.push('sailing');
 assert.equal(report().state,'strained');
 lane[6].terrain='ocean';assert.equal(report().state,'cut');
 p.techs.push('cartography','celestial');
 assert.equal(report().state,'strained');
 escort.tile=lane[17].id;assert.equal(report().state,'cut');
 u.tile=lane[17].id;
 assert.equal(report().state,'strained');
 console.log('PASS harbor, coastal shipment, deep water and escorted landing');
}
{
 const {g,p,q,z,home,tile}=field();
 const u=E.addUnit(g,p.id,'warrior',tile(15,3).id);
 E.addUnit(g,q.id,'warrior',tile(16,4).id);
 E.refreshVisibility(g);
 const before=E.serialize(g);
 E.snapshot(g,p.id,{isolateWorld:true});
 assert.equal(E.serialize(g),before);
 const obs=E.observation(g,p);
 assert.equal(obs.units.find(x=>x.id===u.id).supply.state,'cut');
 assert(obs.legalActions.some(a=>a.unit===u.id&&a.type==='move'&&a.hint.supplyState===0));
 for(let i=0;i<3;i++)settleSupply(g);
 const saved=E.serialize(g),loaded=E.restore(saved);
 assert.equal(loaded.units.find(x=>x.id===u.id).supplyDebt,3);
 const foreign=E.snapshot(g,q.id).units.find(x=>x.id===u.id);
 assert(foreign&&!('supply' in foreign)&&!('supplyDebt' in foreign));
 assert(!E.snapshot(g,z.id).units.some(x=>x.id===u.id));
 const broken=JSON.parse(saved);broken.units.find(x=>x.id===u.id).supplyDebt=8;
 assert.throws(()=>E.restore(JSON.stringify(broken)),/supply debt/);
 delete g.settings.fieldLogistics;delete g.settings.supplyLines;for(const v of g.units)delete v.supplyDebt;
 const old=E.restore(E.serialize(g));
 assert(!E.snapshot(old,0).units.some(v=>v.supply));
 assert(!E.legalActions(old,old.players[0]).some(a=>a.hint?.supplyState!=null));
 console.log('PASS observation, AI hints, isolation, privacy, save validation and unmarked legacy saves');
}
{
 const {g,p,tile}=field();
 const u=E.addUnit(g,p.id,'warrior',tile(4,3).id);
 const escort=E.addUnit(g,p.id,'builder',tile(6,3).id);
 escort.linkedUnit=u.id;u.linkedUnit=escort.id;
 const log=[],sim=new GameSimulation(g,{onRejected:e=>log.push(e)});
 const rest={type:'fortify',unit:u.id};
 try{
  sim.enterTurns();
  u.acted=true;u.cooldownUntil=g.realtime.time+5;
  sim.command(p,{type:'move',unit:escort.id,tile:tile(7,3).id});
  assert(u.acted,'A distant partner moving must not reset cooldown');
  assert(!E.legalActions(g,p).some(a=>a.unit===u.id&&a.type==='move'));
  delete u.cooldownUntil;u.acted=false;
  sim.applyNativeBatch(p,[rest,{...rest}],new Set());
  assert.equal(log[0].code,'fortify.spent');
  assert.equal(sim.stats.rejected,0);
  sim.applyNativeBatch(p,[rest],new Set());
  assert.equal(sim.stats.rejected,1);
 }finally{sim.dispose();}
 console.log('PASS orders spent inside a batch are stale, illegal initial orders remain rejected');
}

{
 const {g,p,tile}=field();
 p.techs=['fusion','futuretech'];
 const walker=E.addUnit(g,p.id,'giantdeathrobot',tile(8,8).id);
 const guard=E.addUnit(g,p.id,'warrior',tile(11,8).id);
 E.refreshVisibility(g);
 const log=[],sim=new GameSimulation(g,{onRejected:e=>log.push(e)});
 try{
  sim.enterTurns();
  const target=tile(10,8).id;
  assert(E.jumpTargets(g,p,walker).some(a=>a.tile===target));
  const retry=new Set();
  sim.applyNativeBatch(p,[{type:'move',unit:guard.id,tile:target},{type:'jump',unit:walker.id,tile:target}],retry);
  assert.equal(guard.tile,target);
  assert.equal(walker.tile,tile(8,8).id);
  assert.equal(sim.stats.rejected,0);
  assert.equal(log[0].code,'shared.conditionsChanged');
  assert(retry.has('u'+walker.id));
 }finally{sim.dispose();}
 console.log('PASS re-plan a jump after a previous order occupies the landing tile');
}

{
 const {g,p,home}=field();
 const sim=new GameSimulation(g);
 try{
  sim.enterTurns();
  const row=E.cityPurchases(g,p,home).find(r=>r.item==='warrior'&&r.available);
  p.gold=row.cost;
  const retry=new Set();
  sim.applyNativeBatch(p,[row.action,{...row.action}],retry);
  assert.equal(p.gold,0);
  assert.equal(sim.stats.accepted,1);
  assert.equal(sim.stats.stale,1);
  assert.equal(sim.stats.rejected,0);
  assert(retry.has('c'+home.id));
 }finally{sim.dispose();}
 console.log('PASS re-quote the second purchase after its budget changes');
}

{
 const {g,p,q,other,tile}=field();
 p.relations[q.id].status=q.relations[p.id].status='war';
 other.hp=other.walls=0;
 const road=tile(29,3);road.road=true;
 assert.equal(road.owner,q.id);
 const foot=E.addUnit(g,p.id,'warrior',tile(27,3).id);
 const raider=E.addUnit(g,p.id,'warrior',road.id);
 E.refreshVisibility(g);
 const sim=new GameSimulation(g);
 try{
  sim.enterTurns();
  const retry=new Set();
  sim.applyNativeBatch(p,[{type:'move',unit:foot.id,tile:other.tile},{type:'destroyRoad',unit:raider.id}],retry);
  assert.equal(road.owner,p.id);
  assert(!road.roadPillaged);
  assert.equal(sim.stats.rejected,0);
  assert(retry.has('u'+raider.id));
 }finally{sim.dispose();}
 console.log('PASS re-plan road sabotage when the target changes hands');
}
