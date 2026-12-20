// A declaration is an explicit part of one map order, never a side effect of a preview.
import assert from 'node:assert/strict';
import {field} from './imperial-fixture.mjs';
import {addUnit,applyAction,atWar,legalActions,refreshVisibility} from '../src/engine.mjs';
import {cityStateOwner,initializeCityStates} from '../src/city-states.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';

function setup(state=false){
  const f=field(),{g,p,q,tile}=f;
  g.turn=9;
  const a=addUnit(g,p.id,'warrior',tile(10,10).id);
  if(state){
    const s={id:1,name:'Test',tile:tile(12,10).id,type:'science',hp:200,envoys:{},met:[p.id],wars:[],capturedBy:null,levyUntil:0};
    g.cityStates.states.push(s);g.map.tiles[s.tile].cityState=s.id;initializeCityStates(g);
  }
  const b=addUnit(g,state?cityStateOwner(1):q.id,'warrior',tile(11,10).id);
  if(state)b.cityState=1;
  refreshVisibility(g);
  const preview=(includeNeutralAttacks=true)=>legalActions(g,p,{pathsForUnit:a.id,includeNeutralAttacks})
    .find(op=>op.type==='attack'&&op.targetUnit===b.id);
  return {...f,a,b,preview};
}
for(const state of [false,true]){
  const {g,p,a,b,preview}=setup(state);
  assert.equal(preview(false),undefined);
  assert.throws(()=>applyAction(g,p,{type:'attack',unit:a.id,targetUnit:b.id}));
  const {hint,...command}=preview();
  assert.equal(command.declareAgainst,b.owner);
  assert(hint.strength>0&&hint.expectedDamage>0);
  assert(!atWar(g,p.id,b.owner));
  applyAction(g,p,command);
  assert(atWar(g,p.id,b.owner));
  assert(b.hp<100&&a.acted);
}
for(const invalidate of [
  ({p,q})=>p.relations[q.id].truceUntil=9999,
  ({p,q})=>p.relations[q.id].friendUntil=q.relations[p.id].friendUntil=9999,
  ({p,q})=>p.relations[q.id].status=q.relations[p.id].status='alliance',
  ({p,q,g})=>p.relations[q.id].since=g.turn,
  ({p,b})=>p.visible=p.visible.filter(id=>id!==b.tile),
  ({b,tile})=>b.tile=tile(22,15).id,
  ({a})=>a.acted=true,
  ({p})=>p.manual=false,
]){
  const f=setup(),{g,p,q,b,preview}=f,{hint,...command}=preview();
  invalidate(f);
  assert.equal(preview(),undefined);
  assert.throws(()=>applyAction(g,p,command));
  assert(!atWar(g,p.id,q.id));
  assert.equal(b.hp,100);
}
for(const moved of [false,true]){
  const {g,p,q,b,preview,tile}=setup(),sim=new RealtimeSimulation(g);
  try{
    const {hint,...command}=preview();
    sim.enqueue(p,[command],{manual:true});sim.tick(.05);
    assert(!atWar(g,p.id,q.id));
    if(moved)b.tile=tile(10,11).id;
    sim.tick(3.2);
    assert.equal(atWar(g,p.id,q.id),!moved);
    assert.equal(b.hp<100,!moved);
  }finally{sim.dispose();}
}
console.log('PASS neutral strikes, city-state guards, protected peace, fog and stale orders');
