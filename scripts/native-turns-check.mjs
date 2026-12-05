import assert from 'node:assert/strict';
import {createGame,serialize,restore,observation as projectObservation} from '../src/engine.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {assignController} from '../src/environment/controllers.mjs';
const setup=(opts={})=>createGame({players:3,size:'small',seed:'NATIVE-TURN-CHECK',barbarians:false,playMode:'turns',nativeTurns:true,autosaveEnabled:false,...opts});
const noop=()=>({orders:[],memory:null,ms:0,stderr:''});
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
