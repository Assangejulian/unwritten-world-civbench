import assert from 'node:assert/strict';
import {addUnit,applyAction,attackTargets,createGame,refreshVisibility,serialize,restore,observation as projectObservation} from '../src/engine.mjs';
import {GameSimulation,validSavedTurnOrder} from '../src/turns.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {field} from './imperial-fixture.mjs';
const setup=(opts={})=>createGame({players:3,size:'small',seed:'NATIVE-TURN-CHECK',barbarians:false,playMode:'turns',nativeTurns:true,autosaveEnabled:false,...opts});
const noop=()=>({orders:[],memory:null,ms:0,stderr:''});

{
 const {g,p,q,tile,other}=field();
 p.techs=['archery'];
 const archer=addUnit(g,p.id,'archer',tile(6,5).id),second=addUnit(g,p.id,'archer',tile(7,6).id);
 const defender=addUnit(g,q.id,'warrior',tile(7,5).id);
 const strike={type:'attack',unit:archer.id,targetUnit:defender.id};
 refreshVisibility(g);
 assert.throws(()=>applyAction(g,p,strike),{code:'attack.peace'});
 p.relations[q.id].status=q.relations[p.id].status='war';
 assert(attackTargets(g,p,archer).some(target=>target.targetUnit===defender.id));
 defender.tile=tile(10,5).id;p.visible=[...new Set([...p.visible,defender.tile])];
 assert.throws(()=>applyAction(g,p,strike),{code:'attack.range'});
 p.visible=p.visible.filter(id=>id!==defender.tile);
 assert.throws(()=>applyAction(g,p,strike),{code:'attack.hidden'});
 assert.throws(()=>applyAction(g,p,{...strike,targetUnit:99999}),{code:'attack.hidden'});
 defender.tile=tile(7,5).id;refreshVisibility(g);
 applyAction(g,p,strike);
 assert(defender.hp<100&&defender.hp>0);
 applyAction(g,p,{...strike,unit:second.id});
 assert(second.acted);

 const siege=addUnit(g,p.id,'archer',tile(27,3).id);
 other.hp=other.walls=0;refreshVisibility(g);
 assert.throws(()=>applyAction(g,p,{type:'attack',unit:siege.id,targetCity:other.id}),{code:'attack.breached'});
 console.log('PASS attack rejection reasons, hidden target parity and legal focus fire');
}

{
 const {g,p,q}=field();
 assignController(q,'native');
 p.relations[q.id].friendUntil=q.relations[p.id].friendUntil=600;
 const rejections=[],sim=new GameSimulation(g,{onRejected:entry=>rejections.push(entry)});
 q.attitudes={...q.attitudes,[p.id]:{...q.attitudes?.[p.id],opinion:80}};
 const open={type:'openBorders',player:q.id};
 sim.applyNativeBatch(p,[{type:'typedAlliance',player:q.id,allianceType:'military'},open],new Set());
 assert.equal(p.relations[q.id].status,'alliance');
 assert.equal(p.relations[q.id].openBorders,true);
 assert.equal(sim.stats.rejected,0);
 assert.deepEqual(rejections.map(entry=>[entry.stage,entry.code]),[['stale','diplomacy.alreadyOpen']]);
 sim.dispose();
 console.log('PASS an accepted alliance makes a subsequent same-batch border request redundant');
}
const observation=async(g,p)=>({player:{id:p.id,faith:0,beliefs:{}},legalActions:[],units:[],cities:[],greatPeople:{candidates:[]}});
const calls=[];
const g=setup(),s=new GameSimulation(g,{prepareObservation:observation,execute:async p=>{calls.push(p.id);return noop();}});
assert(s.autonomousTurns&&!s.stalled);
const nativeObservation=projectObservation(g,g.players[0]);
assert.equal(nativeObservation.playMode,'turns');
assert.equal(nativeObservation.realtime.time,g.realtime.time);
assert(g.players.every(p=>!p.manual));
assert.deepEqual((await s.stepNativeRound()).visited,[0,1,2]);
assert.deepEqual((await s.stepNativeRound()).visited,[0,1,2]);
assert.deepEqual(calls,[0,1,2,0,1,2]);
assert.equal(g.turn,3);
assert.equal(s.activePlayer,0);
const h=restore(serialize(g)),reloaded=new GameSimulation(h,{prepareObservation:observation,execute:async()=>noop()});
assert(reloaded.autonomousTurns&&!reloaded.stalled&&!reloaded.leaveTurns());
assert.equal(reloaded.activePlayer,0);
assert.deepEqual((await reloaded.stepNativeRound()).visited,[0,1,2]);assert.equal(h.turn,4);
assert(validSavedTurnOrder(h));
assert(validSavedTurnOrder({...h,turnOrder:undefined}));
// A failed settlement may leave a stale round number or an exhausted cursor.
// Neither replay control may run another economy pass on that state.
for(const [round,index] of [[3,0],[4,h.turnOrder.order.length]]){
  Object.assign(h.turnOrder,{round,index});
  assert(!validSavedTurnOrder(h));
  assert.throws(()=>new GameSimulation(restore(serialize(h))),/Invalid saved turn order/);
  assert(reloaded.state().roundInterrupted);
  assert.throws(()=>reloaded.play(),/回合结算中断/);
  await assert.rejects(reloaded.stepNativeRound(),/回合结算中断/);
  assert.equal(h.turn,4);assert.equal(reloaded.running,false);
}
reloaded.dispose();s.dispose();

const timeoutGame=setup();let attempted=[],lateExecute=0;
const timeout=new GameSimulation(timeoutGame,{nativeDeadlineMs:20,prepareObservation:async (world,p)=>{
 if(p.id===0)await new Promise(resolve=>setTimeout(resolve,70));
 return observation(world,p);
},execute:async p=>{attempted.push(p.id);if(p.id===0)lateExecute++;return noop();}});
const finished=await timeout.stepNativeRound();
assert.equal(finished.turn,2);assert.deepEqual(finished.visited,[0,1,2]);assert.deepEqual(attempted,[1,2]);
assert.equal(timeoutGame.players[0].driver.failures,1);
await new Promise(resolve=>setTimeout(resolve,80));assert.equal(lateExecute,0);
timeout.dispose();

const auto=setup();assignController(auto.players[1],'inactive');
const skips=new GameSimulation(auto,{prepareObservation:observation,execute:async()=>noop()});
assert.deepEqual((await skips.stepNativeRound()).visited,[0,2]);assert.equal(auto.turn,2);skips.dispose();

const pausedGame=setup(),decisionCalls=[];
let finishDecision,beginDecision;
const began=new Promise(resolve=>{beginDecision=resolve;}),hold=new Promise(resolve=>{finishDecision=resolve;});
const stoppable=new GameSimulation(pausedGame,{prepareObservation:observation,execute:async p=>{
 decisionCalls.push(p.id);
 if(decisionCalls.length===1){beginDecision();await hold;return {...noop(),orders:[{type:'research',item:'pottery'}]};}
 return noop();
}});
stoppable.play();
const interruptedRound=stoppable.stepNativeRound({continuous:true});
await began;
stoppable.pause();
assert(!stoppable.state().running&&stoppable.state().presentationPaused);
finishDecision();
assert.deepEqual((await interruptedRound).visited,[0]);
assert.deepEqual(decisionCalls,[0]);
assert.equal(pausedGame.turn,1);
assert.equal(stoppable.activePlayer,1);
assert.deepEqual((await stoppable.stepNativeRound()).visited,[1,2]);
assert.equal(pausedGame.turn,2);
assert(!stoppable.state().presentationPaused);
stoppable.dispose();

const pacedGame=setup(),seats=[];
const paced=new GameSimulation(pacedGame,{prepareObservation:observation,execute:async p=>{seats.push(p.id);return noop();}});
paced.rate=.125; paced.play();
const watching=paced.stepNativeRound({continuous:true});
await new Promise(resolve=>setTimeout(resolve,110));
assert.deepEqual(seats,[0],'At slow speed the first civilization stays on screen');
paced.pause();
assert.deepEqual((await watching).visited,[0]);
assert.equal(paced.activePlayer,1);
assert.deepEqual((await paced.stepNativeRound()).visited,[1,2]);
paced.dispose();

const turn=setup({nativeTurns:false});
const manual=new GameSimulation(turn,{prepareObservation:observation,execute:async()=>noop()});
assert(manual.turnBased&&!manual.autonomousTurns&&turn.players[0].manual);
await manual.endTurn(0);assert.equal(turn.turn,2);assert.equal(manual.activePlayer,0);manual.dispose();
const real=setup({playMode:'realtime',nativeTurns:false}),realMode=new GameSimulation(real);
assert(!realMode.turnBased&&!realMode.autonomousTurns&&!realMode.state().running);realMode.dispose();
assert.throws(()=>setup({playMode:'realtime'}),/native turn/);
console.log('PASS initial seat and all later seats; round/save boundaries; timeout and late promises; inactive seats and existing modes');
const isolated=setup();
const original=isolated.players.map(p=>p.gold);
const copies=new GameSimulation(isolated,{
 prepareObservation:async(world,p)=>{p.gold=-999;return observation(world,p);},execute:async()=>noop()
});
await copies.stepNativeRound();
assert(isolated.players.every((p,i)=>p.gold>=0&&original[i]>=0));
copies.play();assert(copies.state().running&&copies.state().autonomous);copies.pause();assert(!copies.state().running);copies.dispose();
console.log('PASS native observation cannot mutate the live game and mode reports play/pause');
