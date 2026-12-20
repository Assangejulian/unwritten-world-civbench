import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {IMPROVEMENTS} from '../src/rules.mjs';
import {playerTasks} from '../src/player-tasks.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {actionSpec} from '../src/environment/catalog.mjs';

const seed=E.createGame({players:2,barbarians:false,size:'small',seed:'R53-LAND-15',playMode:'turns',autosaveEnabled:false});
const owner=seed.players[0];
owner.manual=true;
E.applyAction(seed,owner,{type:'found',unit:1});
const tile=seed.map.tiles.find(t=>t.territoryCity===seed.cities[0].id&&t.cityId==null&&!seed.units.some(u=>u.tile===t.id));
const builder=E.addUnit(seed,0,'builder',tile.id);
builder.charges=1;
owner.techs.push('masonry');
E.refreshVisibility(seed);
function scenario(item='quarry',resource='stone'){
  const g=structuredClone(seed),p=g.players[0],c=g.cities[0],t=g.map.tiles[tile.id],u=g.units.find(u=>u.id===builder.id);
  Object.assign(t,{resource,improvement:item,terrain:item==='fishery'?'coast':'grass',hill:false,
    feature:item==='lumbermill'?'forest':null,road:true,railroad:true,roadPillaged:true,pillaged:item==='mine'});
  return {g,p,c,t,u};
}
for(const [damaged,road] of [[true,false],[false,true],[true,true]]){
  const {g,p,t,u}=scenario('mine','copper');
  t.pillaged=damaged;
  t.roadPillaged=road;
  E.applyAction(g,p,{type:'repair',unit:u.id});
  assert(!t.roadPillaged&&!t.pillaged);
  assert.equal(u.charges,1);
  assert(g.units.includes(u)&&u.acted&&!u.moves);
  assert.equal(E.restore(E.serialize(g)).units.find(unit=>unit.id===u.id).charges,1);
  assert.throws(()=>E.applyAction(g,p,{type:'repair',unit:u.id}));
}
{
  const {g,p,t,u}=scenario('fishery','fish');
  Object.assign(t,{road:false,railroad:false,roadPillaged:false,pillaged:true});
  const sim=new RealtimeSimulation(g);
  assert(sim.start(p,{type:'repair',unit:u.id}));
  sim.advance(3);
  assert(!t.pillaged&&g.units.includes(u));
  assert.equal(u.charges,1);
  sim.dispose();
}
for(const kind of ['road','fort','district','engineer']){
  const {g,p,t,u}=scenario();
  if(kind==='road')Object.assign(t,{road:false,railroad:false,roadPillaged:false});
  if(kind==='fort')t.fort={hp:80,owner:p.id};
  if(kind==='district')Object.assign(t,{district:{item:'campus'},improvement:null,pillaged:true});
  if(kind==='engineer'){
    u.type='militaryengineer';
    const road=scenario();
    road.u.type='militaryengineer';
    E.applyAction(road.g,road.p,{type:'repair',unit:road.u.id});
    assert(!road.t.roadPillaged&&road.g.units.includes(road.u));
    assert.equal(road.u.charges,1,'road-only repair is free for engineers');
    t.pillaged=true;
  }
  E.applyAction(g,p,{type:kind==='road'?'buildRoad':'repair',unit:u.id});
  assert.equal(u.charges,0,kind);
  assert(!g.units.includes(u),kind);
}
console.log('PASS last charge survives road, mine and real-time fishery repairs, without changing construction, structural or military costs');
for(const item of Object.keys(IMPROVEMENTS)){
  const {g,p,t,u}=scenario(item,({quarry:'stone',fishery:'fish',mine:'copper',well:'oil',camp:'deer',
    plantation:'silk',pasture:'cattle',farm:'wheat',lumbermill:null})[item]);
  const a=E.removalOrder(g,p,u),before=structuredClone(t);
  assert(a,item);
  assert.equal(a.item,item);
  E.applyAction(g,p,a);
  assert.deepEqual(t,{...before,improvement:null,pillaged:false});
  assert.equal(u.charges,1);
  assert(g.units.includes(u)&&u.acted&&!u.moves);
  assert.throws(()=>E.applyAction(g,p,a));
}
console.log('PASS every improvement, pillaged mine, fishery, feature, rail and damaged road preservation');
{
  const {g,p,u,t}=scenario('well','oil');
  p.techs.push('combustion');
  p.strategicStock={...p.strategicStock,oil:12};
  const supply=()=>E.playerResources(g,p).oil||0,before=supply();
  assert(before>0);
  E.applyAction(g,p,E.removalOrder(g,p,u));
  assert.equal(supply(),before-1);
  assert.equal(p.strategicStock.oil,12);
  assert.equal(t.resource,'oil');
  console.log('PASS demolition stops fresh oil supply without spending the stockpile');
}
{
  const {g,p,c,t,u}=scenario();
  const a=E.observation(g,p).legalActions.find(a=>a.type==='removeImprovement'&&a.unit===u.id);
  assert.deepEqual(a,E.removalOrder(g,p,u));
  assert(Object.keys(a).every(k=>k==='type'||actionSpec(a.type).fields.includes(k)));
  assert(playerTasks(g,p.id).unitActions[u.id].some(a=>a.command==='removeImprovement'));
  assert(!E.harvestOrder(g,p,u));
  for(const tamper of [{city:-1},{tile:c.tile},{unit:-1},{item:'mine'},{turn:0},{pillaged:true}]){
    assert.throws(()=>E.applyAction(g,p,{...a,...tamper}));
  }
  for(const [target,changes] of [[t,{owner:1,territoryCity:null,improvement:'farm',pillaged:true,district:{},cityId:c.id,fort:{},construction:{},naturalWonder:'x'}],
    [c,{capturePending:true,production:{tile:t.id},productionQueue:{items:[{tile:t.id}]}}],
    [u,{type:'settler',owner:1,tile:c.tile,acted:true,moves:0}]]){
    for(const [key,value] of Object.entries(changes)){
      const saved=target[key];target[key]=value;
      assert.throws(()=>E.applyAction(g,p,a),key);
      target[key]=saved;
    }
  }
  const before=[p.gold,c.food,c.storedProduction,u.charges];
  E.applyAction(g,p,a);
  assert.deepEqual([p.gold,c.food,c.storedProduction,u.charges],before);
  assert(!E.legalActions(g,p).some(a=>a.type==='harvestResource'&&a.unit===u.id));
  const save=E.restore(E.serialize(g));
  assert.equal(save.map.tiles[t.id].improvement,null);
  assert.equal(save.map.tiles[t.id].resource,'stone');
  E.finishTurn(g);
  const harvest=E.legalActions(g,p).find(a=>a.type==='harvestResource'&&a.unit===u.id);
  assert(harvest);
  E.applyAction(g,p,harvest);
  assert(!t.resource&&!g.units.includes(u));
  console.log('PASS task, observation, stale and forged orders, save round trip and next-turn harvest');
}
{
  const probe=resource=>{
    const {g,p,t,u}=scenario('pasture',resource);
    p.techs=p.techs.filter(k=>k!=='animal');
    const a=E.removalOrder(g,p,u),task=playerTasks(g,p.id).unitActions[u.id].find(v=>v.command===a.type);
    E.applyAction(g,p,a);
    assert.equal(t.resource,resource);
    assert(!E.snapshot(g,p.id).map.tiles[t.id].resource);
    return [a,task,g.events.at(-1)];
  };
  assert.deepEqual(probe('horses'),probe(null));
  console.log('PASS hidden horses and empty pasture yield identical order, label and event');
}
for(const change of [false,true]){
  const {g,p,t,u}=scenario(),sim=new RealtimeSimulation(g);
  const a=E.removalOrder(g,p,u);
  assert.throws(()=>sim.start(p,{...a,item:'mine'}));
  assert(sim.start(p,a));
  if(change)t.improvement='farm';
  sim.advance(3);
  assert.equal(t.improvement,change?'farm':null);
  assert.equal(sim.stats.rejected,Number(change));
  assert.equal(u.charges,1);
  sim.dispose();
}
console.log('PASS realtime admission, normal completion and changed target at impact');
