import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import * as E from '../src/engine.mjs';
import {supplyNetwork,supplyReport} from '../src/supply-lines.mjs';
import {field} from './imperial-fixture.mjs';

const driver=process.argv[2];
function setup(start=10,extent=18){
 const f=field(),{g,p,q,home,tile}=f;
 g.turn=60;
 p.manual=false;
 p.techs=['apprenticeship','steam','bronze'];
 p.civics=[];
 p.relations[q.id].status=q.relations[p.id].status='war';
 p.strategicStock={coal:12};
 home.buildings.push('barracks');
 const lane=Array.from({length:24},(_,i)=>tile(i+3,3));
 const troop=E.addUnit(g,p.id,'swordsman',lane[extent].id);
 const eng=start==null?null:E.addUnit(g,p.id,'militaryengineer',lane[start].id);
 const observe=()=>{
  E.refreshVisibility(g);
  p.visible=p.explored=lane.map(t=>t.id);
  p.knownTiles=Object.fromEntries(lane.map(t=>[t.id,structuredClone(t)]));
  return E.observation(g,p,{nativeRoutes:true});
 };
 const select=(match,obs=observe())=>{
  const orders=driver?JSON.parse(execFileSync(driver,[],{input:JSON.stringify(obs),encoding:'utf8',windowsHide:true})).orders:
   obs.legalActions.filter(a=>a.hint?.engineerPriority>0).sort((a,b)=>b.hint.engineerPriority-a.hint.engineerPriority);
  return orders.find(match);
 };
 const decide=()=>select(a=>a.unit===eng.id);
 return {...f,lane,eng,troop,observe,select,decide};
}

{
 const {home,select}=setup(null);
 const produce=a=>a.type==='produce'&&a.city===home.id;
 assert.equal(select(produce).item,'militaryengineer');
 home.buildings=home.buildings.filter(b=>b!=='barracks');
 assert.equal(select(produce).item,'barracks');
 console.log('PASS expedition recruits the worker or its prerequisite');
}
{
 const {g,p,lane,eng,troop,decide}=setup(0);
 const trace=[],cost=()=>supplyReport(supplyNetwork(g,p),troop.tile).cost;
 for(let i=0;i<12;i++){
  // Freeze the rest of the map and give only the engineer another turn.
  eng.acted=false;eng.moves=2;
  const order=decide();
  if(!i)assert.equal(cost(),18);
  assert.ok(order&&['move','buildDepot','buildRoad'].includes(order.type));
  const from=eng.tile;
  E.applyAction(g,p,order);
  if(order.type==='move')assert.ok(eng.tile>from);
  if(order.type==='buildDepot'){
   assert.ok(from>=lane[8].id&&from<troop.tile);
   assert.ok(cost()<=12);
  }
  trace.push(order.type+'@'+(eng.tile-lane[0].id));
  g.turn++;
 }
 assert.equal(eng.charges,2);
 assert.equal(lane.filter(t=>t.depot).length,1);
 assert.ok(lane.some((t,i)=>t.road&&lane[i+1]?.road));
 console.log('PASS corridor cost 18 ->',cost(),trace.join(' '));
}
{
 const {g,p,lane,eng,decide}=setup();
 for(const t of lane)t.railroad=t.road=true;
 lane[10].roadPillaged=true;
 const repair=decide();
 assert.equal(repair.type,'repair');
 E.applyAction(g,p,repair);
 assert.equal(eng.charges,3);
 assert.equal(lane[10].roadPillaged,false);
 lane[10].railroad=false;
 eng.moves=2;eng.acted=false;g.turn++;
 const rail=decide();
 assert.equal(rail.type,'buildRailroad');
 E.applyAction(g,p,rail);
 assert.equal(lane[10].railroad,true);
 assert.equal(p.strategicStock.coal,11);
 console.log('PASS repair neutral rail without a charge and bridge a gap for one coal');
}
{
 const {lane,p,decide}=setup();
 lane[8].road=true;lane[8].depot={owner:p.id};
 assert.notEqual(decide()?.type,'buildDepot');
 lane[8].roadPillaged=true;
 assert.equal(decide().tile,lane[8].id);
 const poor=setup();poor.p.gold=35;
 assert.equal(poor.decide().type,'buildRoad');
 const near=setup(2,6);
 assert.equal(near.decide().type,'buildRoad');
 console.log('PASS avoid a duplicate depot, restore the broken one, reserve payroll and pave short lines');
}
{
 const {g,q,eng,lane,decide,observe}=setup();
 E.addUnit(g,q.id,'warrior',lane[11].id);
 const retreat=decide();
 assert.equal(retreat.type,'move');
 assert.ok(retreat.tile<=lane[8].id);
 assert.ok(!observe().legalActions.some(a=>a.unit===eng.id&&a.hint?.engineerPriority>0&&a.type!=='move'));
 const flank=setup();
 E.addUnit(flank.g,flank.q.id,'knight',flank.lane[14].id);
 assert.ok(flank.decide().tile<flank.eng.tile);
 console.log('PASS withdraw from visible interception before starting field work');
}
{
 const {g,p,home,other,troop,eng,lane,decide,observe}=setup(4,6);
 p.aiState={ops:[{id:1,enemy:other.owner,city:other.id,tile:other.tile,rally:home.tile,state:'march',members:[troop.id]}]};
 for(const t of lane)t.railroad=t.road=true;
 assert.equal(decide(),undefined);
 lane[4].road=lane[4].railroad=false;
 assert.equal(decide().type,'buildRailroad');
 delete g.settings.fieldLogistics;
 assert.ok(!observe().legalActions.some(a=>a.unit===eng.id&&a.hint?.engineerPriority!=null));
 console.log('PASS hold a connected short front, close a local gap, preserve legacy hints');
}
{
 const {p,home,other,troop,eng,lane,decide,observe}=setup(0,21);
 p.aiState={ops:[{id:1,enemy:other.owner,city:other.id,tile:other.tile,rally:home.tile,state:'march',members:[troop.id]}]};
 for(const t of lane)t.road=true;
 p.strategicStock.coal=1;p.gold=20;
 assert.equal(decide().tile,lane[2].id);
 assert.ok(observe().legalActions.some(a=>a.unit===eng.id&&a.hint?.engineerTask==='follow'));
 p.memory={visits:{[eng.id]:[lane[2].id,lane[1].id,lane[0].id]}};
 assert.equal(decide(),undefined);
 p.memory={};p.aiState.ops[0].state='retreat';
 assert.equal(decide(),undefined);
 console.log('PASS support a march without spending the final coal, reversing recent steps or chasing a retreat');
}
{
 const {g,p,lane,observe,select}=setup();
 const second=E.addUnit(g,p.id,'militaryengineer',lane[12].id);
 const obs=observe(),eligible=obs.legalActions.filter(a=>a.type==='buildDepot'&&a.hint.engineerPriority>0);
 assert.deepEqual(eligible.map(a=>a.unit),[second.id]);
 assert.equal(select(a=>a.type==='buildDepot',obs).unit,second.id);
 console.log('PASS two engineers reserve only one depot on the same approach');
}
{
 const {p,g,lane,q,eng,observe}=setup();
 observe();
 p.visible=lane.slice(0,13).map(t=>t.id);
 const hints=()=>E.legalActions(g,p).filter(a=>a.unit===eng.id).map(a=>[a.type,a.tile,a.hint?.engineerPriority,a.hint?.engineerTarget]);
 const before=hints();
 lane[13].depot={owner:p.id};lane[13].road=true;
 E.addUnit(g,q.id,'cavalry',lane[13].id);
 assert.deepEqual(hints(),before);
 console.log('PASS unseen depot and cavalry cannot change observed engineering decisions');
}
