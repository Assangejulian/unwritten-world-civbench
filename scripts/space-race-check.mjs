import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {CIVS,TECHS,CIVICS} from '../src/rules.mjs';
import {developmentPlan} from '../src/strategy.mjs';
import {compileDriver,executeDriver} from '../src/drivers.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {disruptionRounds,expeditionProgress,expeditionRounds,scienceComplete,advanceExpeditions,delayExpedition} from '../src/space-race.mjs';
import {SPY_MISSIONS,spyActions} from '../src/espionage.mjs';
import {projectSeat,summarize} from '../src/environment/projection.mjs';
import {refreshAllEpoch} from '../src/epoch.mjs';
import {field} from './imperial-fixture.mjs';

const checks=[];
function check(name,fn){fn();checks.push(name);console.log('PASS '+name);}
function tick(g,n=1){for(let i=0;i<n&&!g.winner;i++)E.finishTurn(g,{actions:false});}
function port(c,t){Object.assign(t,{owner:c.owner,territoryCity:c.id,district:{item:'spaceport',kind:'district',city:c.id}});c.districts.push({item:'spaceport',tile:t.id});if(!c.buildings.includes('spaceport'))c.buildings.push('spaceport');return t;}
const recruit=(g,p)=>{E.applyAction(g,p,{type:'recruitSpy'});return g.espionage.agents.at(-1);};
const dispatch=(g,p,a)=>E.applyAction(g,p,a);
const op=(spy,c)=>({type:'spyMission',spy:spy.id,city:c.id,mission:'rocketry'});
const guard=(spy,c)=>({type:'spyMission',spy:spy.id,city:c.id,mission:'counterspy'});
function scenario({pace='standard',throughSpace=false,legacy=false,noScience=false,delay=0,scout=false}={}){
  const f=field(),{g,p,q,home,other,tile}=f;
  g.settings.playMode='turns';g.settings.gameSpeed=pace;g.settings.victories=noScience?['score']:['science','score'];
  g.settings.autosaveEnabled=false;g.maxTurns=500;g.turn=200;
  if(legacy)delete g.settings.spaceRace;else g.settings.spaceRace=1;
  const site=port(other,tile(27,3));q.techs=['pottery','satellites','nanotech'];q.spaceStage=2;q.spaceLaunchDone=true;
  // Only fixture state is seeded; the final project is ordered and completed by the engine.
  if(scout)E.addUnit(g,p.id,'scout',tile(27,4).id);
  if(throughSpace){p.techs=['nanotech'];p.spaceStage=2;p.spaceLaunchDone=true;port(home,tile(4,3));}
  E.refreshVisibility(g);E.applyAction(g,q,{type:'produce',city:other.id,item:'colony'});
  other.production.progress=E.orderCost(g,other);
  if(throughSpace){E.applyAction(g,p,{type:'produce',city:home.id,item:'colony'});home.production.progress=E.orderCost(g,home);}
  tick(g,1+delay);return {...f,site};
}
function selectRoll(target){for(let seed=0;seed<1e6;seed++){
  const n=((Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  if(n>=target&&n<target+.001)return seed;
}throw Error('Unreachable deterministic fixture roll.');}
const attacks=(g,p)=>spyActions(g,p).filter(a=>a.mission==='rocketry');
const identified=(g,viewer,id)=>E.snapshot(g,viewer).scienceRace.signals.find(s=>s.player===id);

check('The third real project starts a trip; only subsequent whole rounds count and arrival wins once',()=>{
  const {g,q}=scenario({pace:'blitz'}),n=expeditionRounds(g);
  assert.equal(n,10);assert.equal(q.spaceStage,3);assert.equal(q.spaceExpedition.launchedRound,200);assert.equal(q.spaceExpedition.travel,0);
  assert.equal(g.winner,null);assert.equal(identified(g,q.id,q.id).remaining,n);
  advanceExpeditions(g);assert.equal(q.spaceExpedition.travel,0);
  tick(g,n-1);assert.equal(g.winner,null);assert.deepEqual(expeditionProgress(g,q),{distance:45,target:50,remaining:1,delayed:0,arrived:false,disruptions:0});
  tick(g);assert.equal(g.winner?.type,'science');assert.equal(g.winner.player,q.id);assert.equal(g.winner.turn,210);
  const completed=E.serialize(g);assert.equal(E.serialize(E.restore(completed)),completed);tick(g);assert.equal(E.serialize(g),completed);
});

check('Quick games scale the expedition; legacy saves and already won worlds retain their original finish',()=>{
  const quick=scenario({pace:'quick'});assert.equal(expeditionRounds(quick.g),27);assert.equal(quick.g.winner,null);
  const legacy=scenario({legacy:true});assert.equal(legacy.g.winner.type,'science');assert.equal(legacy.g.winner.turn,200);assert.equal(legacy.q.spaceExpedition,undefined);
  const serialized=E.serialize(legacy.g),restored=E.restore(serialized);
  assert.equal(restored.settings.spaceRace,undefined);assert.deepEqual(restored.winner,legacy.g.winner);assert.equal(E.serialize(restored),serialized);
  const disabled=scenario({noScience:true,pace:'blitz'});tick(disabled.g,expeditionRounds(disabled.g));assert.equal(disabled.g.winner,null);
  assert.equal(E.snapshot(disabled.g,0).scienceRace,undefined);
  assert.equal(scienceComplete(disabled.g,disabled.q),true);
});

check('Reaching the destination on the final allowed round still outranks a score victory',()=>{
  const racing=scenario({pace:'blitz',delay:9});racing.g.maxTurns=racing.g.turn;
  tick(racing.g);assert.equal(racing.g.winner.type,'science');
  const unfinished=scenario({pace:'blitz',delay:8});unfinished.g.maxTurns=unfinished.g.turn;
  tick(unfinished.g);assert.equal(unfinished.g.winner.type,'score');
});

check('New saves require distinct Mars and exoplanet projects; arrival and accelerators remain separate',()=>{
  const {g,p,q,home,tile}=field(),stages=['satellite','moon','mars_colony','exoplanet'];
  g.settings.playMode='turns';g.settings.gameSpeed='blitz';g.settings.victories=['science','score'];g.maxTurns=500;g.turn=200;
  assert.equal(g.settings.spaceRace,2);
  const site=port(home,tile(4,3));
  p.techs=['satellites','lasers'];home.buildings.push('windplant');
  const settle=item=>{const action={type:'produce',city:home.id,item};E.applyAction(g,p,action);home.production.progress=E.orderCost(g,home);tick(g);};
  assert.equal(E.snapshot(g,p.id).players[p.id].victory.science.total,4);
  assert.equal(E.buildable(g,p,home,'exoplanet'),false);
  for(const item of stages.slice(0,2))settle(item);
  assert.equal(E.buildable(g,p,home,'mars_colony'),false,'Mars requires Robotics');
  p.techs.push('robotics','nanotech');
  assert.equal(E.buildable(g,p,home,'colony'),false,'v1 key cannot skip a v2 stage');
  assert.equal(E.buildable(g,p,home,'exoplanet'),false,'nanotechnology cannot skip Mars');
  settle('mars_colony');
  assert.equal(p.spaceStage,3);assert.equal(p.spaceExpedition,undefined);assert.equal(g.winner,null);
  assert.equal(E.buildable(g,p,home,'ground_laser'),false);
  assert.equal(E.snapshot(g,p.id).scienceRace.signals.length,0);
  assert(E.snapshot(g,-1).visuals.events.some(e=>e.kind==='launch'&&e.project==='mars_colony'));
  const marsSave=E.serialize(g),marsClone=E.restore(marsSave);
  assert.equal(E.serialize(marsClone),marsSave);
  const actor=marsClone.players[p.id],hub=marsClone.cities.find(c=>c.id===home.id);
  assert(E.buildable(marsClone,actor,hub,'exoplanet'));
  site.pillaged=true;assert.equal(E.buildable(g,p,home,'exoplanet'),false);site.pillaged=false;
  settle('exoplanet');
  assert.equal(p.spaceStage,4);assert(p.spaceExpedition);assert.equal(g.winner,null);
  assert.equal(E.snapshot(g,p.id).scienceRace.signals[0].distance,0);
  assert(E.buildable(g,p,home,'ground_laser'));
  const corrupt=JSON.parse(E.serialize(g));delete corrupt.players[p.id].spaceExpedition;
  assert.throws(()=>E.restore(JSON.stringify(corrupt)),/Missing launched expedition/);
  const delayed=delayExpedition(g,p);assert(delayed>0);
  settle('ground_laser');
  assert.equal(p.spaceExpedition.hold,delayed-1);assert.equal(p.spaceExpedition.travel,0);
  const blue=E.serialize(g),restore=E.restore(blue);
  assert.equal(E.serialize(restore),blue);
  tick(restore,40);assert.equal(restore.winner?.type,'science');assert.equal(restore.winner?.player,p.id);
  assert.equal(restore.players[q.id].spaceStage,0);
});

check('Powered ground and supplied orbital projects shorten a launched flight without erasing spy delays',()=>{
  const {g,p,q,other,site}=scenario(),project=item=>({type:'produce',city:other.id,item});
  const time0=expeditionProgress(g,q).remaining,resources=q.strategicStock;
  q.techs.push('lasers','fusion');resources.aluminum=30;
  assert.equal(E.buildable(g,q,other,'ground_laser'),false,'ground station needs electric power');
  assert.equal(E.buildable(g,q,other,'orbital_laser'),true,'orbital station can use stock without local power');
  assert.equal(E.buildable(g,p,g.cities.find(c=>c.owner===p.id),'orbital_laser'),false,'new expeditions cannot install');
  other.buildings.push('windplant');site.pillaged=true;
  assert.equal(E.buildable(g,q,other,'ground_laser'),false);
  assert.equal(E.buildable(g,q,other,'orbital_laser'),false);
  site.pillaged=false;
  const select=E.observation(g,q).legalActions.find(a=>a.item==='ground_laser');
  assert.equal(select.hint.spaceSupportSlots,1);assert.equal(select.hint.spaceRemaining,time0);
  E.applyAction(g,q,project('ground_laser'));other.production.progress=E.orderCost(g,other);tick(g);
  assert.equal(E.snapshot(g,q.id).scienceRace.support.speed,2);
  assert.equal(E.snapshot(g,p.id).scienceRace.support,undefined);
  assert.equal(E.buildable(g,q,other,'ground_laser'),false,'one national station');
  const held=delayExpedition(g,q);assert.equal(held,5);
  const heldAt=q.spaceExpedition.travel;
  E.applyAction(g,q,project('orbital_laser'));other.production.progress=E.orderCost(g,other);tick(g);
  assert.equal(q.spaceExpedition.travel,heldAt);assert.equal(q.spaceExpedition.hold,held-1);assert.equal(resources.aluminum,15);
  assert.equal(E.snapshot(g,q.id).scienceRace.support.speed,3);
  assert(expeditionProgress(g,q).remaining<time0);
  const saved=E.serialize(g),restored=E.restore(saved);
  assert.equal(E.serialize(restored),saved);
  const broken=JSON.parse(saved);broken.players[q.id].spaceExpedition.boosts.ground=2;
  assert.throws(()=>E.restore(JSON.stringify(broken)),/expedition record/);
  E.applyAction(g,q,project('orbital_laser'));other.production.progress=E.orderCost(g,other);tick(g);
  assert.equal(resources.aluminum,0);assert.equal(E.snapshot(g,q.id).scienceRace.support.speed,4);
  resources.aluminum=30;
  assert.equal(E.buildable(g,q,other,'orbital_laser'),false);
  tick(g,30);assert.equal(g.winner.type,'science');assert(g.winner.turn<g.players[q.id].spaceExpedition.launchedRound+time0);
});

check('Known rivals show ETA; undiscovered rivals never show identity, coordinates, conquest data or spy targets',()=>{
  const {g,p,q,site,other}=scenario();const publicState=E.snapshot(g,p.id),clock=publicState.scienceRace;
  assert.equal(clock.signals[0].player,q.id);assert.equal(clock.signals[0].remaining,40);
  p.met=p.met.filter(id=>id!==q.id);delete p.contacts?.[q.id];
  const unknown=projectSeat(g,p.id,{profile:'benchmark'}),signal=unknown.scienceRace.signals[0];
  assert.deepEqual(signal,{player:null,distance:0,target:50,remaining:40,delayed:0,arrived:false});
  assert.deepEqual(summarize(unknown).scienceRace,unknown.scienceRace);
  assert.equal(unknown.players.find(o=>o.id===q.id).victory,undefined);
  assert.equal(unknown.map.tiles[site.id].district??null,null);
  assert.equal(unknown.events.some(e=>e.player===q.id&&e.text.includes('远征')),false);
  assert.equal(unknown.espionage.rocketryTargets.includes(other.id),false);
  assert.equal(unknown.visuals.events.some(e=>e.kind==='launch'),false);
  assert(E.snapshot(g,-1).visuals.events.some(e=>e.kind==='launch'));
  assert.deepEqual(E.observation(g,p).scienceRace,unknown.scienceRace);
  assert.equal(E.snapshot(g,-1).scienceRace.signals[0].player,q.id);
});

check('Missions require a previously scouted port, cannot be duplicated or hit an ally, and respect the launch window',()=>{
  const {g,p,q,other,site,tile}=scenario(),spy=recruit(g,p),a=op(spy,other);
  assert.equal(attacks(g,p).length,0);assert.throws(()=>dispatch(g,p,a));
  const scout=E.addUnit(g,p.id,'scout',tile(27,4).id);E.refreshVisibility(g);
  assert.equal(p.knownTiles[site.id].district.item,'spaceport');assert.equal(attacks(g,p).length,1);
  p.relations[q.id].status='alliance';assert.equal(attacks(g,p).length,0);assert.throws(()=>dispatch(g,p,a));p.relations[q.id].status='peace';
  scout.hp=0;E.refreshVisibility(g);assert.equal(p.visible.includes(site.id),false);
  // Hidden updates must not change what targeting reveals; the real condition is re-checked on arrival.
  site.pillaged=true;assert.equal(attacks(g,p).length,1);dispatch(g,p,a);assert.equal(attacks(g,p).length,0);
  tick(g,SPY_MISSIONS.rocketry.turns);assert.equal(q.spaceExpedition.disruptions,0);assert.equal(g.espionage.reports[0].success,false);
  const late=scenario({pace:'blitz',delay:7,scout:true});const repl=recruit(late.g,late.p);
  assert.equal(attacks(late.g,late.p).length,0);assert.throws(()=>dispatch(late.g,late.p,op(repl,late.other)));
});

check('An out-of-sight capture does not change mission admission or expose the new owner before resolution',()=>{
  const {g,p,q,z,other,tile}=scenario(),scout=E.addUnit(g,p.id,'scout',tile(27,4).id),spy=recruit(g,p);
  E.refreshVisibility(g);scout.hp=0;E.refreshVisibility(g);other.owner=z.id;
  assert.equal(attacks(g,p).length,1);dispatch(g,p,op(spy,other));assert.equal(spy.targetOwner,q.id);assert.equal(spy.status,'mission');
  tick(g,SPY_MISSIONS.rocketry.turns);
  assert.equal(g.espionage.reports[0].success,false);assert.equal(g.espionage.reports[0].text,'任务未能成功。');
});

check('A real operation delays the rival exactly five standard rounds; save/restore preserves progress and bounds delays',()=>{
  const {g,p,q,other}=scenario({scout:true}),spy=recruit(g,p);E.refreshVisibility(g);
  const launch=q.spaceExpedition.launchedRound,n=expeditionRounds(g),delay=disruptionRounds(g),trips=SPY_MISSIONS.rocketry.turns;
  dispatch(g,p,op(spy,other));g.espionage.rng=selectRoll(.12);tick(g,trips);
  assert.equal(g.espionage.reports[0].success,true);assert.equal(q.spaceExpedition.hold,delay-1);assert.equal(q.spaceExpedition.travel,trips-1);
  assert.equal(identified(g,p.id,q.id).remaining,n-(trips-1)+(delay-1));
  const saved=E.serialize(g),reopened=E.restore(saved),defender=reopened.players[q.id],attacker=reopened.players[p.id],agent=reopened.espionage.agents.find(s=>s.owner===p.id);
  assert.equal(E.serialize(reopened),saved);assert.equal(defender.spaceExpedition.hold,delay-1);
  tick(reopened,delay);assert.equal(identified(reopened,p.id,q.id).delayed,0);
  dispatch(reopened,attacker,op(agent,other));reopened.espionage.rng=selectRoll(.12);tick(reopened,trips+delay);
  assert.equal(defender.spaceExpedition.disruptions,2);assert.equal(attacks(reopened,attacker).length,0);
  assert.throws(()=>dispatch(reopened,attacker,op(agent,other)));
  tick(reopened,n+2*delay);assert.equal(reopened.winner.type,'science');assert.equal(reopened.winner.turn,launch+n+2*delay);
  const malformed=JSON.parse(E.serialize(reopened));malformed.players[q.id].spaceExpedition.hold=-1;assert.throws(()=>E.restore(JSON.stringify(malformed)),/expedition record/);
  const badClock=JSON.parse(E.serialize(reopened));badClock.settings.spaceRace=99;assert.throws(()=>E.restore(JSON.stringify(badClock)),/space race rules/);
});

check('A defender counterspy materially changes the outcome for the same deterministic chance roll',()=>{
  for(const defended of [false,true]){
    const {g,p,q,other}=scenario({scout:true}),spy=recruit(g,p);E.refreshVisibility(g);
    if(defended)dispatch(g,q,guard(recruit(g,q),other));dispatch(g,p,op(spy,other));
    g.espionage.rng=selectRoll(.48);tick(g,SPY_MISSIONS.rocketry.turns);
    assert.equal(g.espionage.reports[0].success,!defended);
    assert.equal(q.spaceExpedition.disruptions,defended?0:1);
  }
});

check('Built-in players reassign a routine counterspy, but do not strip their sole active launch guard',()=>{
  const {g,p,q,other,home,tile}=scenario({scout:true});
  for(const actor of [p,q])actor.civics=['code','diplomacy'];refreshAllEpoch(g);
  const spy=recruit(g,p);
  dispatch(g,p,guard(spy,home));p.manual=false;
  tick(g);assert.equal(spy.status,'idle');assert.equal(spy.mission,null);
  tick(g);assert.equal(spy.mission,'rocketry');assert.equal(spy.city,other.id);
  const rear=E.foundCity(g,q,E.addUnit(g,q.id,'settler',tile(17,11).id)),defender=recruit(g,q);
  dispatch(g,q,guard(defender,rear));q.manual=false;
  tick(g);assert.equal(defender.status,'idle');tick(g);assert.equal(defender.mission,'counterspy');assert.equal(defender.city,other.id);
  tick(g);assert.equal(defender.mission,'counterspy');assert.equal(defender.city,other.id);
});

check('Competing travel advances concurrently and a successful disruption can change the winner',()=>{
  const {g,p,q,z,other,tile}=scenario({throughSpace:true,scout:true});
  // A third civilization can see and target the second spaceport without launching its own ship.
  E.addUnit(g,z.id,'scout',tile(27,4).id);E.refreshVisibility(g);dispatch(g,z,op(recruit(g,z),other));
  g.espionage.rng=selectRoll(.12);const n=expeditionRounds(g);
  tick(g,n-1);assert.equal(g.winner,null);assert.equal(identified(g,p.id,q.id).remaining,1+disruptionRounds(g));
  tick(g);assert.equal(g.winner.player,p.id);
});

{
  const name='Serial seats and parallel realtime share exactly one expedition tick per completed economy round';
  const serial=scenario({pace:'blitz',delay:9}),human=new GameSimulation(serial.g);
  try{
    for(const seat of [serial.p.id,serial.q.id]){
      await human.endTurn(seat);
      assert.equal(serial.g.winner,null);assert.equal(expeditionProgress(serial.g,serial.q).remaining,1);
    }
    await human.endTurn(serial.z.id);assert.equal(serial.g.winner.type,'science');
  }finally{human.dispose();}
  const parallel=scenario({pace:'blitz',delay:9});parallel.g.settings.playMode='realtime';
  const realtime=new RealtimeSimulation(parallel.g);
  try{
    const span=parallel.g.realtime.nextEconomy-parallel.g.realtime.time;
    realtime.advance(span-.05);assert.equal(parallel.g.winner,null);assert.equal(expeditionProgress(parallel.g,parallel.q).remaining,1);
    realtime.advance(.05);assert.equal(parallel.g.winner.type,'science');
  }finally{realtime.dispose();}
  checks.push(name);console.log('PASS '+name);
}

{
  const name='The serial player command rejects skipping Mars, then advances to the separate launch in two rounds';
  const {g,p,q,z,home,tile}=field();
  g.turn=200;g.settings.playMode='turns';g.settings.autosaveEnabled=false;
  p.spaceStage=2;p.spaceLaunchDone=true;p.techs=['robotics','nanotech'];
  port(home,tile(4,3));
  const sim=new GameSimulation(g);
  try{
    const lastRound=async()=>{for(const seat of [p,q,z])await sim.endTurn(seat.id);};
    assert.throws(()=>sim.command(p,{type:'produce',city:home.id,item:'exoplanet'}));
    sim.command(p,{type:'produce',city:home.id,item:'mars_colony'});home.production.progress=E.orderCost(g,home);
    await lastRound();assert.equal(p.spaceStage,3);assert.equal(p.spaceExpedition,undefined);
    sim.command(p,{type:'produce',city:home.id,item:'exoplanet'});home.production.progress=E.orderCost(g,home);
    await lastRound();assert.equal(p.spaceStage,4);assert.equal(p.spaceExpedition.launchedRound,201);
  }finally{sim.dispose();}
  checks.push(name);console.log('PASS '+name);
}

check('Disabled science cannot be retained as a victory target or add a race bonus to the research focus',()=>{
  const {g,p}=field();
  p.strategy='science';g.settings.victories=['culture'];
  const directed=developmentPlan(g,p);
  assert.equal(directed.strategy,'science');assert.equal(directed.goal,'culture');
  assert(directed.weights.science>0);
  p.strategy='adaptive';p.aiState={...p.aiState,goal:'science'};
  const before=developmentPlan(g,p);p.spaceStage=2;
  const after=developmentPlan(g,p);
  assert.equal(after.goal,'culture');assert.equal(after.rawGoal,'culture');
  assert.equal(after.weights.science,before.weights.science);
  g.settings.victories=['score'];assert.equal(developmentPlan(g,p).goal,'economy');
  g.settings.victories=['science'];assert.equal(developmentPlan(g,p).goal,'science');
});

// Play the same production sequence in both matches to compare each stage,
// even when the native planner prefers another order. No candidate filtering.
for(const enabled of [false,true]){
  const victories=enabled?['culture','science']:['culture'];
  const g=E.createGame({seed:'RACE63',players:2,size:'small',playMode:'turns',barbarians:false,
    naturalWondersEnabled:false,climateEnabled:false,gameSpeed:'blitz',victories,strategies:['adaptive','culture']});
  for(const p of g.players){
    p.manual=true;E.applyAction(g,p,{type:'found',unit:g.units.find(u=>u.owner===p.id&&u.type==='settler').id});
  }
  const p=g.players[0],city=g.cities.find(c=>c.owner===p.id);
  p.techs=Object.keys(TECHS);p.civics=Object.keys(CIVICS);p.manual=false;p.gold=p.faith=0;city.population=12;
  if(process.argv.includes('--native-astra'))await compileDriver(p.driver.file);
  for(const t of g.map.tiles.filter(t=>t.owner===p.id&&t.cityId==null&&!['coast','ocean','mountain'].includes(t.terrain)).slice(0,3)){
    E.addUnit(g,p.id,'builder',t.id);
  }
  const stages=['spaceport','satellite','moon','mars_colony','exoplanet'];
  for(const item of stages){
    const obs=E.observation(g,p),opt=obs.legalActions.find(a=>a.type==='produce'&&a.item===item);
    assert(opt,item+' remains legal');assert.equal(opt.hint.scienceGoal,enabled);
    assert.equal(obs.player.plan.scienceVictory,enabled?undefined:false);
    if(process.argv.includes('--native')||process.argv.includes('--native-astra')){
      const response=await executeDriver(p,obs);
      const chosen=response.orders.find(a=>a.type==='produce'&&a.city===city.id);
      assert(chosen);assert.equal(chosen.item===item,enabled,item+' race priority');
    }
    E.applyAction(g,p,{type:'produce',city:city.id,item,...(opt.tile!=null?{tile:opt.tile}:{})});
    city.production.progress=E.orderCost(g,city);tick(g);
  }
  assert.equal(p.spaceLaunchDone,true);assert.equal(p.spaceStage,4);
  const message=g.events.find(e=>e.type==='space'&&e.player===p.id&&e.text.includes('星际远征已启航'));
  assert.match(message.text,enabled?/抵达目标星系后才结算科技胜利/:/未启用科技胜利/);
  tick(g,expeditionRounds(g));assert.equal(expeditionProgress(g,p).arrived,true);
  assert.equal(g.winner?.type,enabled?'science':undefined);
  const name='Space project eligibility, feedback and result: science '+(enabled?'enabled':'disabled');
  checks.push(name);console.log('PASS '+name);
}

if(process.argv.includes('--native')){
  for(const algorithm of ['A','B']){
    const results=[];
    for(const civ of CIVS){
      const {g,p,q,other}=scenario({scout:true});g.settings.aiAlgorithm=algorithm;
      p.driver.file=q.driver.file=civ.file;
      const spy=recruit(g,p),defender=recruit(g,q);
      const send=async(actor,key,target,agent)=>{
        const obs=E.observation(g,actor);
        const response=await executeDriver(actor,obs),a=response.orders.find(a=>a.spy===agent.id&&a.mission===key&&a.city===target.id);
        assert(a,`${civ.file}/${algorithm} did not select ${key}: ${JSON.stringify(response.orders)}`);
        E.applyAction(g,actor,a);return a;
      };
      assert.equal(attacks(g,p).length,1);
      await send(p,'rocketry',other,spy);await send(q,'counterspy',other,defender);results.push(civ.file);
    }
    console.log('PASS native '+algorithm+': attacked and defended with '+results.join(', '));
  }
}
console.log(JSON.stringify({checked:checks.length,native:process.argv.includes('--native'),nativeAstra:process.argv.includes('--native-astra')}));
