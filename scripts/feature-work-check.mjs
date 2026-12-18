import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {CIVICS,TECHS,featureWork,improvementFor,tileAppeal,tileYield} from '../src/rules.mjs';
import {generateMap,neighbors} from '../src/world.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {playerTasks} from '../src/player-tasks.mjs';
import {actionSpec} from '../src/environment/catalog.mjs';
import {runProcess} from '../src/drivers.mjs';
import {wetlandSite} from '../web/terrain-relief.js';

const marshes=map=>map.tiles.filter(t=>t.feature==='marsh');
const world=abundance=>generateMap('wetland-20',84,54,4,'random',true,{resourceAbundance:abundance});
const m=world('standard'),plots=marshes(m);
assert(plots.length);
for(const t of plots)assert(t.terrain==='grass'&&!t.resource&&!t.hill&&!t.camp&&!m.starts.includes(t.id));
assert.deepEqual(plots.map(t=>t.id),marshes(world('abundant')).map(t=>t.id));
assert(TECHS.irrigation.description.includes('沼泽')&&CIVICS.conservation.description.includes('植林'));
console.log('PASS deterministic wetland generation and unlocks',plots.length,'/',m.tiles.length);

const seed=E.createGame({players:2,seed:'R53-LAND-15',barbarians:false,size:'small',playMode:'turns',autosaveEnabled:false});
const owner=seed.players[0];owner.manual=true;
E.applyAction(seed,owner,{type:'found',unit:1});
const tile=seed.map.tiles.find(t=>t.territoryCity===seed.cities[0].id&&t.cityId==null&&!seed.units.some(u=>u.tile===t.id));
const builder=E.addUnit(seed,0,'builder',tile.id);
owner.techs.push('mining','irrigation','machinery','massproduction');
owner.civics.push('conservation');
function scenario(type,resource=null){
  const g=structuredClone(seed),p=g.players[0],u=g.units.find(u=>u.id===builder.id),t=g.map.tiles[tile.id],c=g.cities[0];
  const drain=type==='clearMarsh';
  Object.assign(t,{terrain:drain?'grass':'tundra',feature:drain?'marsh':null,resource,improvement:null,
    hill:false,road:true,railroad:true,roadPillaged:true,pillaged:false});
  E.refreshVisibility(g);
  return {g,p,u,t,c};
}

{
  const {g,p,u,t}=scenario('plantForest'),other=g.players[1];
  const scout=g.units.find(v=>v.owner===1&&v.type==='warrior');
  const front=g.map.index[(t.q+1)+','+t.r],back=g.map.index[(t.q-1)+','+t.r];
  scout.tile=front.id;front.hill=false;
  E.refreshVisibility(g);
  assert(other.visible.includes(back.id));
  const sim=new GameSimulation(g);
  const order=E.featureOrder(g,p,u);
  assert.equal(order.turn,g.turn);
  assert.throws(()=>sim.command(p,{...order,turn:g.turn-1}));
  sim.command(p,order);
  assert(!other.visible.includes(back.id));
  scout.tile=g.units.find(v=>v.type==='settler'&&v.owner===1).tile;
  E.refreshVisibility(g);
  assert(!other.visible.includes(t.id));
  u.acted=false;u.moves=2;
  sim.command(p,{type:'chop',unit:u.id});
  assert.equal(t.feature,null);
  const memory=E.snapshot(g,other.id).map.tiles[t.id];
  assert(memory.feature==='forest'&&memory.plantedForest);
  scout.tile=front.id;E.refreshVisibility(g);
  assert(other.visible.includes(back.id));
  assert.equal(other.knownTiles[t.id].feature,null);
  sim.dispose();
  console.log('PASS turn clock, opposing sight blocked and restored, fog retains prior forest');
}
{
  const {g,p,t,u}=scenario('clearMarsh');
  Object.assign(t,{feature:null,improvement:'farm'});
  const sim=new GameSimulation(g),order=E.removalOrder(g,p,u);
  assert.equal(order.turn,g.turn);
  assert.throws(()=>sim.command(p,{...order,turn:g.turn-1}));
  sim.command(p,order);
  assert.equal(t.improvement,null);
  sim.dispose();
  console.log('PASS demolition quotes bind to the live turn even with the shared real-time clock');
}

for(const type of ['plantForest','clearMarsh']){
  const {g,p,t,c,u}=scenario(type),plant=type==='plantForest';
  const before=tileYield(t,p,g),food=c.food;
  const obs=E.observation(g,p),order=obs.legalActions.find(a=>a.unit===u.id&&a.type===type);
  assert(order?.hint?.work===type);
  const {hint,...a}=order;
  assert.deepEqual(a,E.featureOrder(g,p,u));
  assert(Object.keys(a).every(k=>k==='type'||actionSpec(type).fields.includes(k)));
  assert(playerTasks(g,p.id).unitActions[u.id].some(a=>a.command===type));
  assert(!improvementFor(p,t));
  for(const tamper of [{unit:-1},{tile:-1},{city:-1},{turn:0},plant?{type:'clearMarsh'}:{amount:999}]){
    assert.throws(()=>E.applyAction(g,p,{...a,...tamper}));
  }
  const unlock=plant?'civics':'techs';
  for(const [target,changes] of [
    [p,{[unlock]:[]}],
    [u,{type:'settler',owner:1,tile:c.tile,hp:0,charges:0,acted:true,moves:0}],
    [t,{terrain:'snow',owner:1,territoryCity:null,feature:'jungle',improvement:'farm',pillaged:true,district:{},cityId:c.id,fort:{},construction:{},naturalWonder:'x',hidden:true,visible:false}],
    [c,{capturePending:true,production:{tile:t.id},productionQueue:{items:[{tile:t.id}]}}]
  ])for(const [key,value] of Object.entries(changes)){
    const saved=target[key];target[key]=value;
    assert.throws(()=>E.applyAction(g,p,a),type+' '+key);
    target[key]=saved;
  }
  const left=u.charges;
  assert.equal(wetlandSite({...t,road:false},[]),!plant);
  E.applyAction(g,p,a);
  assert.equal(u.charges,left-1);
  assert(u.acted&&!u.moves&&t.road&&t.railroad&&t.roadPillaged);
  assert.equal(c.food,food+(plant?0:a.amount));
  assert.equal(t.feature,plant?'forest':null);
  assert.equal(p.knownTiles[t.id].feature,t.feature);
  assert.equal(E.snapshot(g,p.id).map.tiles[t.id].feature,t.feature);
  assert.equal(wetlandSite({...t,road:false,riverEdges:[0]},[{terrain:'coast'}]),false);
  assert.throws(()=>E.applyAction(g,p,a));
  const restored=E.restore(E.serialize(g)),saved=restored.map.tiles[t.id];
  assert.equal(saved.feature,t.feature);
  assert.equal(!!saved.plantedForest,plant);
  assert.equal(restored.cities[0].food,c.food);
  const after=tileYield(t,p,g);
  if(plant){
    assert.equal(after.production,before.production+1);
    assert.equal(improvementFor(p,t),'lumbermill');
    assert.equal(tileAppeal(g,t)+1,tileAppeal(g,{...t,plantedForest:false}));
    const initial=c.storedProduction;
    u.moves=2;u.acted=false;
    const chop=E.legalActions(g,p).find(a=>a.type==='chop'&&a.unit===u.id);
    assert.equal(chop.hint.production,0);
    E.applyAction(g,p,chop);
    assert.equal(c.storedProduction,initial);
    assert(!t.feature&&!t.plantedForest);
  }else{
    assert.equal(after.food,before.food-1);
    assert.equal(improvementFor(p,t),'farm');
  }
  console.log('PASS',type,'observation, task, forged orders, gates, cost, yields, save, follow-up',a);
}
{
  const {g,p,t,u}=scenario('clearMarsh');
  const unit=g.units.find(v=>v.owner===0&&v.type==='warrior');
  u.tile=g.cities[0].tile;unit.tile=t.id;
  const defense=E.unitCombatProfile(g,unit,true);
  assert(defense.modifiers.some(m=>m.key==='marsh'&&m.value===-2));
  const n=neighbors(g.map,t).find(v=>v.terrain==='grass'||v.terrain==='plains')||g.map.tiles[g.cities[0].tile];
  const dest={...t,road:false,railroad:false};
  unit.tile=n.id;
  assert.equal(E.movementCost(g,p,unit,n,dest),1+E.movementCost(g,p,unit,n,{...dest,feature:null}));
  console.log('PASS marsh defense and movement');
}
for(const type of ['plantForest','clearMarsh']){
  const probe=resource=>{
    const {g,p,t,u}=scenario(type,resource);
    p.techs=p.techs.filter(k=>k!=='animal');
    const a=E.featureOrder(g,p,u);
    assert.equal(a.type,type);
    if(type==='plantForest')assert.equal(featureWork(p,{...t,resource:'wheat'}),null);
    u.charges=1;
    E.applyAction(g,p,a);
    assert(!g.units.includes(u));
    assert.equal(t.resource,resource);
    assert(!E.snapshot(g,p.id).map.tiles[t.id].resource);
    return [a,g.events.at(-1)];
  };
  assert.deepEqual(probe('horses'),probe(null));
  for(const change of [false,true]){
    const {g,p,c,t,u}=scenario(type),sim=new RealtimeSimulation(g);
    const a=E.featureOrder(g,p,u),before=[c.food,u.charges,t.feature];
    assert.throws(()=>sim.start(p,{...a,tile:-1}));
    assert(sim.start(p,a));
    assert.deepEqual([c.food,u.charges,t.feature],before);
    if(change)t.district={item:'campus'};
    sim.advance(4);
    assert.equal(sim.stats.rejected,Number(change));
    assert.deepEqual([c.food,u.charges,t.feature],change?before:[before[0]+(a.amount||0),before[1]-1,type==='plantForest'?'forest':null]);
    sim.dispose();
  }
  console.log('PASS',type,'last charge, hidden deposits, realtime admission and impact revalidation');
}

if(process.argv[2])for(const type of ['plantForest','clearMarsh']){
  const {g,p,t,u}=scenario(type);
  // Leave all legal actions in the observation, with surrounding plots already developed.
  p.manual=false;t.roadPillaged=false;
  for(const n of g.map.tiles)if(n.owner===p.id&&n.cityId==null&&n.id!==t.id)
    Object.assign(n,{feature:null,resource:null,terrain:'plains',hill:false,improvement:'farm'});
  u.tile=neighbors(g.map,t).find(n=>n.owner===p.id&&n.improvement==='farm').id;
  E.refreshVisibility(g);
  const decide=async obs=>{
    const response=await runProcess(process.argv[2],[],{input:JSON.stringify(obs)+'\n',timeout:8000,minimalEnv:true});
    assert.equal(response.code,0,response.stderr);
    return JSON.parse(response.stdout).orders.find(a=>a.unit===u.id);
  };
  const step=await decide(E.observation(g,p));
  assert.equal(step?.type,'move',JSON.stringify(step));
  assert.equal(step.tile,t.id);
  E.applyAction(g,p,step);
  E.finishTurn(g);
  const obs=E.observation(g,p);
  const order=await decide(obs);
  assert.equal(order?.type,type,JSON.stringify(order));
  E.applyAction(g,p,order);
  assert.equal(t.feature,type==='plantForest'?'forest':null);
  console.log('PASS native AI moved',JSON.stringify(step),'then chose and executed',JSON.stringify(order),'from',obs.legalActions.length,'legal actions');
}
