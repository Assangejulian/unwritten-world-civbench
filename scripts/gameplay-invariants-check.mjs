// Focused regressions for production, formation ownership, fog and turn boundaries.
import assert from 'node:assert/strict';
import {field} from './imperial-fixture.mjs';
import {beginWar} from '../src/warfare.mjs';
import {envoyBudget} from '../src/peace-terms.mjs';
import * as E from '../src/engine.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {unitRoute} from '../src/player-planning.mjs';
import {cityStateOwner} from '../src/city-states.mjs';
import {developmentPlan} from '../src/strategy.mjs';
import {civilianMissionActions} from '../src/civilian-missions.mjs';
import {dist,isWater,TECHS} from '../src/rules.mjs';
import {tilesInRange,neighbors} from '../src/world.mjs';
import {assignController} from '../src/environment/controllers.mjs';

const make=(seed,options={})=>E.createGame({players:2,size:'small',barbarians:false,playMode:'turns',seed,...options});
function found(g,p){
  const settler=g.units.find(u=>u.owner===p.id&&u.type==='settler');
  E.applyAction(g,p,{type:'found',unit:settler.id});
  return g.cities.find(c=>c.owner===p.id);
}
const freeLand=(g,c)=>tilesInRange(g.map,g.map.tiles[c.tile],1).filter(t=>t.owner===c.owner&&t.cityId==null&&!isWater(t)&&t.terrain!=='mountain'&&!t.naturalWonder&&!t.resource);

{
  const g=make('CIVBENCH-ECON-SPACE'),[p,q]=g.players;
  const a=found(g,p);found(g,q);
  const tile=g.map.tiles.find(t=>dist(g.map.tiles[a.tile],t,g.map)===5&&E.canSettle(g,p,t)&&!g.units.some(u=>u.tile===t.id));
  const b=E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile.id));
  p.techs=Object.keys(TECHS);
  for(const c of [a,b]){
    const [t]=freeLand(g,c);
    c.buildings.push('spaceport');c.districts.push({item:'spaceport',tile:t.id});
    t.district={kind:'district',city:c.id,item:'spaceport'};c.population=5;
  }
  E.refreshVisibility(g);
  const produce=(c,item,queue=false)=>E.applyAction(g,p,{type:'produce',item,city:c.id,queue});
  produce(a,'builder');produce(a,'satellite',true);
  assert(!E.buildable(g,p,b,'satellite'));
  assert.throws(()=>produce(b,'satellite'),/预留/);
  E.applyAction(g,p,{type:'dequeue',city:a.id,index:0});
  assert(E.buildable(g,p,b,'satellite'));
  produce(a,'satellite');
  assert(!E.productionOptions(g,p,b).some(op=>op.item==='satellite'));
  assert.throws(()=>produce(b,'satellite'),/预留/);
  // Reconstruct an old save where a second city had already paid for part of the same launch.
  b.production={...a.production,progress:79};
  produce(b,'builder',true);
  a.production.progress=a.production.cost;
  E.finishTurn(g,{actions:false});
  assert.equal(p.spaceStage,1);
  assert.equal(b.production.item,'builder');
  assert(b.production.progress>=79);
  assert(E.buildable(g,p,b,'moon'));
  console.log('PASS national stage reservation, cancellation, duplicate recovery and queue continuation');
}
{
  const g=make('CIVBENCH-ECON-SPACE'),[p,q]=g.players,c=found(g,p);found(g,q);
  p.manual=true;p.techs.push('writing');p.civics.push('conservation');
  const [a,b]=freeLand(g,c),n=E.addUnit(g,0,'naturalist',a.id);
  const allowed=()=>civilianMissionActions(g,p,n,{buildable:E.buildable}).some(x=>x.type==='establishPark');
  const establish=()=>E.applyAction(g,p,{type:'establishPark',unit:n.id,city:c.id});
  E.refreshVisibility(g);
  assert(allowed());
  a.resource='wheat';assert(!allowed());assert.throws(establish);a.resource=null;
  E.applyAction(g,p,{type:'produce',city:c.id,item:'campus',tile:a.id});
  assert(!allowed());assert.throws(establish);
  n.tile=b.id;assert(!allowed());
  c.population=5;assert(allowed());
  n.tile=a.id;assert(!allowed());
  n.tile=b.id;establish();
  assert.equal(c.production.item,'campus');
  assert.equal(b.district.item,'nationalpark');
  console.log('PASS naturalist respects occupied plots, resources and capacity');
}
{
  const g=make('MASK-0'),sim=new GameSimulation(g),p=g.players[0];
  const horse=E.addUnit(g,p.id,'horseman',179),builder=E.addUnit(g,p.id,'builder',179);
  E.refreshVisibility(g);
  sim.command(p,{type:'linkUnits',unit:horse.id,targetUnit:builder.id});
  const options=E.observation(g,p,{pathsForUnit:horse.id}).legalActions.filter(a=>a.type==='separate'&&a.unit===horse.id);
  assert(options.length>0&&!p.visible.includes(107));
  assert(options.every(m=>p.visible.includes(m.tile)&&(!m.path||m.path.every(id=>p.visible.includes(id)))));
  assert.throws(()=>sim.command(p,{type:'separate',unit:horse.id,tile:107}),/可见/);
  assert.equal(horse.linkedUnit,builder.id);
  sim.command(p,options[0]);assert.equal(horse.linkedUnit,undefined);sim.dispose();
  console.log('PASS detach respects fog in preview and execution');
}
{
  const g=make('WAR-AUDIT',{players:3,climateEnabled:false});
  for(const p of g.players)found(g,p);
  const p=g.players[0],s=g.cityStates.states[0];p.gold=1000;p.civics.push('nationalism');s.met=[0,1];p.envoys=3;
  for(let i=0;i<3;i++)E.applyAction(g,p,{type:'sendCityEnvoy',state:s.id});
  const borrowed=E.addUnit(g,cityStateOwner(s.id),'warrior',s.tile);borrowed.cityState=s.id;
  const own=g.units.find(u=>u.owner===0&&u.type==='warrior');
  E.applyAction(g,p,{type:'levyCityState',state:s.id});
  E.finishTurn(g,{actions:true});
  own.tile=neighbors(g.map,g.map.tiles[borrowed.tile]).find(t=>!isWater(t)&&t.terrain!=='mountain'&&!g.units.some(u=>u.tile===t.id)).id;
  for(const [u,v] of [[own,borrowed],[borrowed,own]]){
    assert(!E.canMergeCorps(g,p,u,v));
    assert.throws(()=>E.applyAction(g,p,{type:'mergeCorps',unit:u.id,targetUnit:v.id}));
  }
  own.levied={...borrowed.levied};assert(E.canMergeCorps(g,p,own,borrowed));
  own.levied.until++;assert(!E.canMergeCorps(g,p,own,borrowed));
  console.log('PASS merge cannot transfer or erase a levy contract');
}
{
  const g=make('ORDER-BUG-1',{climateEnabled:false}),p=g.players[0],s=g.cityStates.states[0];
  const guard=E.addUnit(g,cityStateOwner(s.id),'warrior',s.tile);guard.cityState=s.id;
  const scout=g.units.find(u=>u.type==='scout'&&u.owner===p.id);
  scout.tile=neighbors(g.map,g.map.tiles[s.tile]).find(t=>!isWater(t)&&t.terrain!=='mountain'&&!g.units.some(u=>u.tile===t.id)).id;
  E.refreshVisibility(g);
  const sim=new GameSimulation(g);assert(p.visible.includes(guard.tile)&&!E.atWar(g,p.id,guard.owner));
  sim.command(p,{type:'alert',unit:scout.id});sim.beginPlayer();assert.equal(scout.stance,'alert');
  s.wars.push(p.id);sim.beginPlayer();assert.equal(scout.stance,undefined);sim.dispose();
  console.log('PASS peaceful guards do not trigger alerts, hostile guards do');
}
{
  const g=make('ORDER-BUG-1',{climateEnabled:false,maxTurns:40,victories:['score']}),[p,q]=g.players;
  assignController(q,'human');let count=0;
  const sim=new GameSimulation(g,{onEconomy:()=>count++});
  for(const player of [p,q]){found(g,player);await sim.endTurn(player.id);}
  for(let n=1;n<39;n++){await sim.endTurn(p.id);await sim.endTurn(q.id);}
  const u=g.units.find(v=>v.type==='scout'&&v.owner===p.id);
  // The known terrain changes with start bias. Find a real multi-turn order.
  const destination=p.explored.find(id=>unitRoute(g,p,u,id)?.turns>1);
  assert.notEqual(destination,undefined);
  sim.command(p,{type:'route',unit:u.id,tile:destination});await sim.endTurn(p.id);
  assert(u.moveOrder);
  const last=u.tile;
  await sim.endTurn(q.id);
  assert.equal(count,40);assert.equal(g.winner.turn,40);assert.equal(u.tile,last);
  assert.deepEqual(E.restore(E.serialize(g)).winner,g.winner);sim.dispose();
  console.log('PASS final economy callback exactly once and no post-victory movement');
}
{
  const g=make('GOAL-TEST',{gameSpeed:'blitz'}),p=g.players[0];found(g,p);
  p.strategy='adaptive';
  assert.notEqual(developmentPlan(g,p).rawGoal,'diplomacy');
  p.diplomaticPoints=19;assert.equal(developmentPlan(g,p).rawGoal,'diplomacy');
  p.strategy='science';assert.equal(developmentPlan(g,p).rawGoal,'science');
  p.strategy='adaptive';g.settings.victories=['science','score'];assert.notEqual(developmentPlan(g,p).rawGoal,'diplomacy');
  const sim=new GameSimulation(g);
  p.research='pottery';const action={type:'research',item:'pottery'};
  assert.equal(sim.applyNativeBatch(p,[action],new Set()),false);
  p.researchQueue=['writing'];assert.equal(sim.applyNativeBatch(p,[action],new Set()),true);
  assert.equal(p.researchQueue,undefined);sim.dispose();
  console.log('PASS adaptive diplomacy, disabled victory, study re-selection and explicit queue clearing');
}
{
  const {g,p,q,home,other}=field();
  g.settings.playMode='turns';
  const sim=new GameSimulation(g);
  p.knownCities[other.id]={id:other.id,owner:q.id,name:other.name,tile:other.tile,isCapital:true};
  beginWar(g,p,q,E.event);
  const center=g.map.tiles[home.tile];
  const plots=[center,...neighbors(g.map,center)].filter(t=>t.owner===p.id);
  const dest=plots.at(-1);
  // Military garrisons leave the civilian slot open for an envoy.
  for(const t of plots)E.addUnit(g,p.id,'warrior',t.id);
  for(const t of plots.slice(0,-1))E.addUnit(g,p.id,'builder',t.id);
  const outside=neighbors(g.map,dest).find(t=>!plots.includes(t)&&t.owner==null);
  const unit=E.addUnit(g,p.id,'builder',outside.id);
  E.refreshVisibility(g);
  const send={type:'sendEnvoy',player:q.id,terms:{}};
  const move={type:'move',unit:unit.id,tile:dest.id};
  assert(E.legalActions(g,p).some(a=>a.type===send.type&&a.player===q.id));
  const funds=p.gold;
  sim.applyNativeBatch(p,[move,send],new Set());
  assert.equal(unit.tile,dest.id);
  assert.equal(sim.stats.stale,1);assert.equal(sim.stats.rejected,0);
  assert.equal(p.gold,funds);assert.equal(envoyBudget(g,p.id,q.id).cooldown,0);
  sim.dispose();
  console.log('PASS simultaneous movement filling the last envoy plot costs no gold or cooldown');
}

{
  // Two missionaries look at the same pre-conversion city. The second one must
  // retain its charge and its move, then be eligible for this turn's next pass.
  const {g,p,q,other}=field();
  g.settings.playMode='turns';p.religion='wisdom';q.religion='art';
  other.population=5;other.faithPressure={secular:10};other.religion=null;
  const [a,b]=neighbors(g.map,g.map.tiles[other.tile]).slice(0,2).map(t=>E.addUnit(g,p.id,'missionary',t.id));
  E.refreshVisibility(g);
  const issues=[],sim=new GameSimulation(g,{onRejected:e=>issues.push(e)}),retry=new Set();
  const spread=u=>({type:'spread',unit:u.id,targetCity:other.id});
  const before=[b.moves,b.charges,b.acted];
  assert.equal(E.legalActions(g,p).filter(a=>a.type==='spread'&&a.targetCity===other.id).length,2);
  assert(sim.applyNativeBatch(p,[spread(a),spread(b)],retry));
  assert.equal(other.religion,p.id);
  assert.deepEqual([b.moves,b.charges,b.acted],before);
  assert.equal(sim.stats.stale,1);assert.equal(sim.stats.rejected,0);
  assert(retry.has('u'+b.id));assert.equal(issues[0].stage,'stale');
  assert(!E.legalActions(g,p).some(a=>a.type==='spread'&&a.targetCity===other.id));
  sim.applyNativeBatch(p,[{type:'fortify',unit:b.id}],retry);
  assert.equal(sim.stats.reselected,1);
  assert.equal(b.charges,before[1]);
  // A request that was invalid from the start must still report an error.
  const c=E.addUnit(g,p.id,'missionary',neighbors(g.map,g.map.tiles[other.tile])[2].id);
  sim.applyNativeBatch(p,[spread(c)],new Set());
  assert.equal(sim.stats.rejected,1);assert.match(issues.at(-1).reason,/传播信条/);
  sim.dispose();
  console.log('PASS converted city releases a pending missionary to replan without spending a charge');
}
{
  // Do not deduplicate by city. A contested city can need more than one use.
  const {g,p,other}=field();g.settings.playMode='turns';p.religion='wisdom';
  other.population=10;other.faithPressure={secular:10000};other.religion=null;
  const units=neighbors(g.map,g.map.tiles[other.tile]).slice(0,2).map(t=>E.addUnit(g,p.id,'missionary',t.id));
  E.refreshVisibility(g);
  const sim=new GameSimulation(g),before=units.map(u=>u.charges);
  sim.applyNativeBatch(p,units.map(u=>({type:'spread',unit:u.id,targetCity:other.id})),new Set());
  assert.deepEqual(units.map(u=>u.charges),before.map(n=>n-1));
  assert.equal(sim.stats.stale,0);assert.equal(sim.stats.rejected,0);
  sim.dispose();
  console.log('PASS multiple spreads still resolve when the first did not convert the city');
}
