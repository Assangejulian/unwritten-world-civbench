import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {beginWar} from '../src/warfare.mjs';
import {executeDriver} from '../src/drivers.mjs';
import {field} from './imperial-fixture.mjs';

// A friendly advance reveals a swordsman adjacent to a second unit's route.
// Only the endpoint and the intermediate waypoint are visible at decision time.
function setup(hidden){
  const {g,p,q,tile}=field();
  p.manual=false;
  beginWar(g,p,q,E.event);
  for(const t of [tile(10,10),tile(11,10),tile(11,11),tile(12,11)])t.feature='forest';
  tile(11,10).hill=true;
  E.addUnit(g,p.id,'warrior',tile(12,8).id);
  const lead=E.addUnit(g,p.id,'warriormonk',tile(10,10).id);
  const rear=E.addUnit(g,p.id,'warriormonk',tile(10,11).id);
  const enemy=tile(12,11).id;
  if(hidden)E.addUnit(g,q.id,'swordsman',enemy);
  E.refreshVisibility(g);
  assert(!p.visible.includes(enemy));
  const obs=E.observation(g,p);
  const to=tile(12,10).id,stop=tile(11,11).id,advance=tile(11,10).id;
  const moves=obs.legalActions.filter(a=>a.type==='move');
  const get=(unit,target)=>moves.find(a=>a.unit===unit.id&&a.tile===target);
  const first=get(lead,advance),long=get(rear,to),short=get(rear,stop);
  assert(first&&long&&short);
  return {g,p,obs,enemy,first,long,short};
}
const {g,p,obs,enemy,first,long,short}=setup(true);
const empty=setup(false);
assert.deepEqual(long.hint.exposedTransit,empty.long.hint.exposedTransit);
assert(long.hint.exposedTransit?.includes(short.tile));
// Pin decision order without altering the movement constraints emitted by the engine.
first.hint.defenseDuty=true;
first.hint.homeDefenseProgress=1;
for(const move of [short,long])Object.assign(move.hint,{routeProgress:1,defenseDuty:true,homeDefenseProgress:move===long?2:1});
obs.legalActions=[first,long,short];
const result=await executeDriver(p,obs);
const selected=result.orders.filter(a=>a.type==='move');
assert.deepEqual(selected.map(a=>a.tile),[first.tile,short.tile]);
E.applyAction(g,p,selected[0]);
assert(p.visible.includes(enemy));
assert.throws(()=>E.applyAction(g,p,long),/不可到达/);
E.applyAction(g,p,selected[1]);
assert.equal(g.units.find(u=>u.id===short.unit).tile,short.tile);
console.log('PASS native orders avoid an exposed waypoint after an adjacent advance, without reading fogged units');

// Two missionaries may see the same legal conversion before the batch runs.
{
  const f=field();
  f.p.religion='wisdom';
  f.p.manual=false;
  for(const t of [f.tile(4,3),f.tile(3,4)]){
    const missionary=E.addUnit(f.g,f.p.id,'missionary',t.id);
    missionary.religionOwner=f.p.id;
  }
  E.refreshVisibility(f.g);
  const state=E.observation(f.g,f.p);
  state.legalActions=state.legalActions.filter(a=>a.type==='spread'&&a.targetCity===f.home.id);
  assert.equal(state.legalActions.length,2);
  const {orders}=await executeDriver(f.p,state);
  assert.equal(orders.length,1);
  assert.equal(orders[0].type,'spread');
  E.applyAction(f.g,f.p,orders[0]);
  assert.equal(f.home.religion,f.p.id);
  console.log('PASS only one missionary spends a charge to convert the same city per batch');
}

// Dispatching a peace envoy and marching into the capital look legal separately.
// Verify the march is a real candidate before requiring a different destination.
{
  const {g,p,q,tile,home}=field();
  p.manual=false;
  beginWar(g,p,q,E.event);
  E.addUnit(g,p.id,'scout',tile(26,3).id);
  const medic=E.addUnit(g,p.id,'herbalist',tile(4,3).id);
  E.addUnit(g,p.id,'warrior',tile(2,3).id).hp=40;
  E.refreshVisibility(g);
  const state=E.observation(g,p);
  const send=state.legalActions.find(a=>a.type==='sendEnvoy'&&a.player===q.id);
  const march=state.legalActions.find(a=>a.type==='move'&&a.unit===medic.id&&a.tile===home.tile);
  assert(send&&march);
  assert.equal(send.hint.deploymentTile,home.tile);
  send.hint.peaceIntent=true;
  const control=await executeDriver(p,{...state,legalActions:[march]});
  assert(control.orders.some(a=>a.type==='move'&&a.tile===home.tile));
  const {orders}=await executeDriver(p,{...state,legalActions:[send,march]});
  assert.deepEqual(orders.map(a=>a.type),['sendEnvoy']);
  E.applyAction(g,p,orders[0]);
  assert(g.units.some(u=>u.type==='envoy'&&u.tile===home.tile));
  assert.throws(()=>E.applyAction(g,p,march),/不可到达/);
  console.log('PASS a newly dispatched envoy reserves its deployment tile before a friendly march');
}
