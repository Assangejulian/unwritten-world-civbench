import assert from 'node:assert/strict';
import {field} from './imperial-fixture.mjs';
import * as E from '../src/engine.mjs';
import {supplyNetwork,supplyReport} from '../src/supply-lines.mjs';
import {fieldActions,depotSite} from '../src/warfare.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {GameSimulation} from '../src/turns.mjs';

function highway(){
 const f=field(),{p,q,tile}=f;
 const line=Array.from({length:24},(_,i)=>tile(i+3,3));
 p.visible=p.explored=line.map(t=>t.id);p.knownTiles={};
 p.relations[q.id].status=q.relations[p.id].status='war';
 return {...f,line};
}
{
 const {g,p,q,line,home}=highway(),end=line[22];
 const report=()=>supplyReport(supplyNetwork(g,p),end.id,true);
 assert.equal(report().cost,22);
 const a=line[10],b=line[17];
 for(const t of [a,b])Object.assign(t,{road:true,depot:{owner:p.id}});
 assert.equal(report().via,b.id);
 assert.equal(report().cost,10);
 assert.equal(report().hub,home.id);
 assert.deepEqual(report().path,line.slice(0,23).reverse().map(t=>t.id));
 b.roadPillaged=true;
 assert.equal(report().via,a.id);
 assert.equal(report().cost,12);
 a.roadPillaged=true;
 assert.equal(report().state,'strained');
 a.roadPillaged=b.roadPillaged=false;
 const raider=E.addUnit(g,q.id,'warrior',line[4].id);
 assert.equal(report().state,'cut');assert.equal(report().blockedAt,raider.tile);
 assert.deepEqual(supplyNetwork(g,p).active,[]);
 raider.hp=0;
 for(const t of line.slice(1,18))t.hill=true;
 assert.equal(supplyNetwork(g,p).rawCost[b.id],102);
 assert.deepEqual(supplyNetwork(g,p).active,[a.id]);
 assert.equal(report().via,a.id);
 assert.equal(report().cost,18.5);
 p.visible=p.visible.filter(i=>i!==a.id);p.knownTiles[a.id]={...a};
 a.roadPillaged=true;
 assert.equal(report().via,a.id);
 p.visible=[...p.visible,a.id];
 assert.equal(report().via,undefined);
 console.log('PASS two relay candidates, no chaining, cut corridor, disruption and fog memory');
}
{
 const {g,p,q,tile}=field();
 const t=tile(9,3),crew=E.addUnit(g,p.id,'militaryengineer',t.id);
 const act=type=>E.applyAction(g,p,{type,unit:crew.id});
 const next=()=>{crew.moves=2;crew.acted=false;};
 E.refreshVisibility(g);p.gold=34;
 assert(depotSite(t,p.id));
 assert(!fieldActions(g,p,crew).some(a=>a.type==='buildDepot'));
 assert.throws(()=>act('buildDepot'));
 p.gold=70;act('buildRoad');assert.equal(crew.charges,3);
 next();act('buildDepot');assert.equal(crew.charges,2);assert.equal(p.gold,35);
 assert.equal(t.depot.owner,p.id);
 next();assert.throws(()=>act('buildDepot'));assert.equal(p.gold,35);
 const enemy=E.addUnit(g,q.id,'warrior',tile(10,3).id);
 E.refreshVisibility(g);
 assert.equal(E.snapshot(g,p.id).map.tiles[t.id].depotOnline,true);
 const projected=E.snapshot(g,q.id).map.tiles[t.id];
 assert(projected.depot&&projected.depotOnline===undefined);
 assert(!('depotOnline' in t));
 crew.tile=tile(8,3).id;enemy.tile=t.id;
 const raid=()=>E.applyAction(g,q,{type:'destroyRoad',unit:enemy.id});
 assert.throws(raid);p.relations[q.id].status=q.relations[p.id].status='war';raid();
 assert(t.roadPillaged);
 enemy.tile=tile(10,3).id;crew.tile=t.id;act('repair');
 assert.equal(t.roadPillaged,false);assert.equal(crew.charges,2);
 const copy=E.restore(E.serialize(g));assert.equal(copy.map.tiles[t.id].depot.owner,p.id);
 const broken=JSON.parse(E.serialize(g));broken.map.tiles[t.id].depot.owner=90;
 assert.throws(()=>E.restore(JSON.stringify(broken)),/depot/);
 t.owner=q.id;E.refreshVisibility(g);assert.equal(t.depot.owner,q.id);
 t.improvement='farm';E.refreshVisibility(g);assert(!t.depot);
 console.log('PASS price, charges, duplicate, hostile raid, repair, private status, save, transfer and redevelopment');
}
{
 const {g,p,tile}=field();
 const crew=E.addUnit(g,p.id,'militaryengineer',tile(6,3).id);crew.charges=1;
 E.refreshVisibility(g);p.gold=50;
 const sim=new RealtimeSimulation(g);
 try{
  sim.enqueue(p,[{type:'buildDepot',unit:crew.id}],{manual:true});
  sim.tick(.05);assert(crew.activity);assert.equal(p.gold,50);
  const resumed=E.restore(E.serialize(g)),live=new RealtimeSimulation(resumed);
  try{
   live.tick(6);assert.equal(resumed.players[0].gold,15);
   assert.equal(resumed.map.tiles[crew.tile].depot.owner,p.id);
   assert(!resumed.units.some(u=>u.id===crew.id));
  }finally{live.dispose();}
 }finally{sim.dispose();}
 console.log('PASS timed action, mid-build reload, single payment and worker retirement');
}
{
 const {g,p,q,tile,home}=field();
 const guard=E.addUnit(g,p.id,'modernat',home.tile);
 const score=()=>E.cityScreen(g,home);
 const alone=score();assert(alone>0);
 const reserve=E.addUnit(g,p.id,'warrior',tile(5,3).id);
 assert.equal(score(),alone);
 const screen=E.addUnit(g,p.id,'warrior',tile(4,3).id);
 assert.equal(score(),alone+6);
 E.addUnit(g,p.id,'warrior',tile(4,4).id);assert.equal(score(),alone+6);
 q.visible=[home.tile];assert.equal(E.cityScreen(g,home,q.id),alone);
 reserve.hp=18;assert.equal(score(),alone+3);
 guard.hp=40;assert(score()<alone);
 guard.hp=0;assert.equal(score(),0);
 screen.tile=home.tile;assert(score()>0);
 delete g.settings.fieldLogistics;
 assert.equal(score(),0);
 console.log('PASS center, screening line and reserve, wounded troops, no stacking, hidden defenders, legacy behavior');
}
{
 const {g,p,tile}=field();
 const aid=E.addUnit(g,p.id,'fieldmedic',tile(6,3).id);
 const soldier=E.addUnit(g,p.id,'warrior',tile(7,3).id);
 soldier.hp=66;E.refreshVisibility(g);
 const sim=new GameSimulation(g);
 try{
  sim.enterTurns();
  assert(E.healingTargets(g,p,aid).length);
  const retry=new Set();
  sim.applyNativeBatch(p,[{type:'move',unit:soldier.id,tile:tile(8,3).id},{type:'heal',unit:aid.id,targetUnit:soldier.id}],retry);
  assert.equal(sim.stats.stale,1);assert.equal(sim.stats.rejected,0);
  assert(retry.has('u'+aid.id));assert.equal(soldier.hp,66);
 }finally{sim.dispose();}
 console.log('PASS treatment re-planned after the patient moves outside range');
}
