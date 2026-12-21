import assert from 'node:assert/strict';
import {createGame,applyAction,finishTurn,serialize,restore,snapshot} from '../src/engine.mjs';
import {congressOpeningLabel,congressSchedule,congressTurn,castCongressVote} from '../src/congress.mjs';
import {TECHS} from '../src/rules.mjs';
function world(gameSpeed='standard'){
 const g=createGame({seed:'CONGRESS-PACING',gameSpeed,players:2,size:'small',barbarians:false,victories:['score']});
 for(const p of g.players){
  const founder=g.units.find(u=>u.owner===p.id&&u.type==='settler');
  applyAction(g,p,{type:'found',unit:founder.id});
 }
 return g;
}
const g=world();
for(let i=0;i<40;i++) finishTurn(g,{actions:false});
assert.equal(g.turn,41);
assert.equal(g.congress.current,null);
assert.equal(g.congress.nextTurn,42);
assert.equal(congressOpeningLabel(snapshot(g,0).congress),'中世纪后召开');
const copy=restore(serialize(g));assert.deepEqual(copy.congress,g.congress);
const medieval=Object.entries(TECHS).find(([,spec])=>spec.era===2)[0];
copy.players[1].techs.push(medieval);
finishTurn(copy,{actions:false});
assert.equal(copy.congress.current.openedTurn,42);
assert.equal(copy.congress.current.closesTurn,46);
assert.equal(copy.congress.nextTurn,82);
assert.equal(snapshot(copy,0).congress.waitingForMedieval,undefined);
assert.equal(restore(serialize(copy)).congress.current.id,copy.congress.current.id);

const legacy=world();delete legacy.congress.eraGate;
legacy.congress.nextTurn=legacy.turn+1;
finishTurn(legacy,{actions:false});
assert.equal(legacy.congress.current.openedTurn,2,'legacy saved schedules remain unchanged');
assert.equal(restore(serialize(legacy)).congress.eraGate,undefined);
const invalid=JSON.parse(serialize(g));invalid.congress.eraGate=2;
assert.throws(()=>restore(JSON.stringify(invalid)));
console.log('PASS Medieval eligibility; Ancient postponement, quick recheck, exact roundtrip, and unchanged legacy congress');

// Check every speed including the longest save horizon and the minimum player response window.
for(const [speed,interval,voting,effect] of [
 ['blitz',15,2,8],['online',20,2,10],['quick',27,3,14],
 ['standard',40,4,20],['epic',60,6,30],['marathon',120,12,60]
]){
 const h=world(speed);
 assert.equal(h.congress.nextTurn,1+interval);
 assert.deepEqual(congressSchedule(snapshot(h,0)),{interval,votingPeriods:voting,effectPeriods:effect});
 h.turn=h.congress.nextTurn;
 congressTurn(h,()=>{});
 assert.equal(h.congress.current,null);
 assert.equal(h.congress.nextTurn,h.turn+1);
 h.players[0].techs.push(medieval);h.turn++;
 congressTurn(h,()=>{});
 const c=h.congress.current;
 assert.equal(c.closesTurn,h.turn+voting);
 assert.equal(h.congress.nextTurn,h.turn+interval);
 for(const p of h.players)castCongressVote(h,p,{congress:c.id,topic:c.agenda[0].topic,choice:'support',target:c.agenda[0].targets[0]});
 const active=restore(serialize(h));
 assert.deepEqual(active.congress,h.congress);
 active.turn=c.closesTurn;congressTurn(active,()=>{});
 assert.equal(active.congress.resolutions[0].expires,active.turn+effect);
 assert.deepEqual(restore(serialize(active)).congress,active.congress);
 h.congress.current.closesTurn++;
 assert.throws(()=>restore(serialize(h)),/Invalid world congress/);
}
// A pre-pacing blitz save can contain an open, four-round session.
const old=world('blitz');
old.congress.version=1;old.congress.nextTurn=41;
old.players[0].techs.push(medieval);
old.turn=41;congressTurn(old,()=>{});
const resumed=restore(serialize(old));
assert.equal(resumed.congress.current.closesTurn,45);
assert.equal(resumed.congress.nextTurn,81);
resumed.turn=45;congressTurn(resumed,()=>{});
resumed.turn=81;congressTurn(resumed,()=>{});
assert.equal(resumed.congress.current.closesTurn,85);
assert.equal(resumed.congress.nextTurn,121);
console.log('PASS Six game speeds, save validation, legacy blitz vote and schedule');
