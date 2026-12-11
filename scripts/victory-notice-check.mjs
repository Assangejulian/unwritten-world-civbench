import assert from 'node:assert/strict';
import {snapshot,finishTurn} from '../src/engine.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {StateTransport} from '../src/state-transport.mjs';
import {mergeStateDelta} from '../web/state-sync.js';
import {victoryThreatFor,victoryOutcomeFor} from '../src/victory-notice.mjs';
import {field} from './imperial-fixture.mjs';

const {g,p,q,z}=field();
g.settings.playMode='turns';
g.settings.gameSpeed='blitz';
g.settings.victories=['culture','diplomacy'];
g.turn=73;
p.cultureTotal=1800;
q.tourists.visiting[p.id]=8;
q.tourists.lastTourism=q.tourism;
z.cultureTotal=700;
const seated=()=>snapshot(g,p.id,{manualOptionsOnly:true,isolateWorld:true});
const known={player:q.id,name:q.name,type:'culture',label:'文化',current:8,target:11,remaining:3,unit:'tourists'};
assert.deepEqual(seated().victoryThreat,known);
// Real R75 had 9 visitors vs 12 domestic before the following transition to 12–10.
q.tourists.visiting[p.id]=9;
p.cultureTotal=2100;
assert.deepEqual(seated().victoryThreat,{...known,current:9,target:13,remaining:4},
  'the last actionable turn warns during the archived sudden surge');
q.tourists.visiting[p.id]=8;
p.cultureTotal=1800;
assert.equal(snapshot(g,-1,{manualOptionsOnly:true}).victoryThreat,undefined,'full observer has no seat-relative warning');
g.turn=16;assert.equal(seated().victoryThreat,null,'do not warn before the paced culture timing rule');g.turn=73;
g.settings.victories=['diplomacy'];assert.equal(seated().victoryThreat,null,'do not warn about disabled paths');g.settings.victories=['culture','diplomacy'];

p.met=[q.id];
const partial={...known,unit:'known-tourists'};
assert.deepEqual(seated().victoryThreat,partial,'label incomplete rankings as a known defense, not a confirmed global target');
z.cultureTotal=90000;z.diplomaticPoints=19;
assert.deepEqual(seated().victoryThreat,partial,'an unseen third civilization or its culture never affects reported metrics');
q.diplomaticPoints=19;
assert.equal(seated().victoryThreat.type,'diplomacy','render only the most urgent known path');
q.diplomaticPoints=0;
p.met=[];
assert.equal(seated().victoryThreat,null,'an unmet rival is never identified by the warning');
console.log('PASS player projection: one compact, paced, fog-safe warning');

p.met=[q.id,z.id];
z.cultureTotal=700;z.diplomaticPoints=0;
const makeSnapshot=()=>seated();
const t=new StateTransport();
const initial=t.response(g.id,1,p.id,-1,null,makeSnapshot).game;
assert.deepEqual(initial.victoryThreat,known);
q.tourists.visiting[p.id]=5;
const cleared=t.response(g.id,2,p.id,1,g.id,makeSnapshot).delta;
assert.equal(cleared.fields.victoryThreat,null);
assert.equal(mergeStateDelta(initial,cleared,1,p.id).victoryThreat,null,'the HUD can clear using incremental state');
console.log('PASS warning clears over a real state delta');

q.tourists.visiting[p.id]=12;
p.cultureTotal=2200;
assert.equal(seated().tourism.find(row=>row.player===p.id).domestic,10);
finishTurn(g,{actions:false});
assert.equal(g.winner?.type,'culture');
assert.equal(g.winner?.player,q.id);
const final=seated();
assert.equal(final.victoryThreat,null);
assert.deepEqual(final.victoryOutcome,{
  primary:{label:'外来游客',value:12},
  comparison:{label:'我方国内游客',value:10},
  note:'外来游客超过所有对手的国内游客。'
});
p.met=[];
assert.equal(seated().victoryOutcome,undefined,'the public terminal result does not disclose unrevealed scoreboard details');
console.log('PASS natural cultural settlement explains 12 vs 10 without leaking unknown rivals');

const runtime=await MatchRuntime.create({players:2,size:'small',gameSpeed:'blitz',seed:'VICTORY-DISPATCH',barbarians:false,
  seats:[{seat:0,kind:'agent',displayName:'Player'}]
});
try {
  const seat=runtime.connectionCard().seats.find(s=>s.seat===0).token;
  const self=runtime.game.players[0],other=runtime.game.players[1];
  runtime.game.turn=73;self.met=[other.id];self.cultureTotal=2000;
  other.tourists.visiting[0]=10;
  const full=await runtime.observe(seat,{section:'full'});
  const summary=await runtime.observe(seat,{section:'summary'});
  assert.deepEqual(summary.value.victoryThreat,full.value.victoryThreat);
  assert.deepEqual(summary.value.victoryThreat,{player:1,name:other.name,type:'culture',label:'文化',current:10,target:11,remaining:1,unit:'tourists'});
  self.met=[];
  const noWarning=await runtime.observe(seat,{section:'summary'});
  assert.equal(noWarning.value.victoryThreat,undefined,'normal MCP summary sends no empty payload and no anonymous identity');
} finally {runtime.simulation.dispose();}
console.log('PASS normal MCP observation uses the same compact public warning');

const s={turn:75,maxTurns:163,players:[{id:0,alive:true,met:[1],name:'我方'},{id:1,alive:true,name:'对手',
  victory:{science:{stage:4,total:4,expedition:{distance:50,target:50}},religion:{converted:2,total:2},domination:{owned:2,total:2},diplomacy:{points:20,target:20}}}],
  scienceRace:{warningRounds:5,signals:[{player:1,distance:42,target:50,remaining:4}]},settings:{victories:['science'],playMode:'turns'}};
assert.deepEqual(victoryThreatFor(s,0),{player:1,name:'对手',type:'science',label:'科技',current:42,target:50,remaining:8,unit:'distance',eta:4,clock:'turns'});
s.scienceRace.signals[0].player=null;assert.equal(victoryThreatFor(s,0),null,'anonymous signals never produce a named warning');
for(const [type,label] of Object.entries({science:'星际远征航程',religion:'已转化文明',domination:'控制的原始首都',diplomacy:'外交胜利点',score:'最终分数'})){
  s.winner={player:1,type,turn:75,score:999};
  assert.equal(victoryOutcomeFor(s,0).primary.label,label);
}
console.log('PASS space countdown and all six settlement styles');
