import assert from 'node:assert/strict';
import {createGame,applyAction,finishTurn,serialize,restore,snapshot} from '../src/engine.mjs';
import {congressOpeningLabel} from '../src/congress.mjs';
import {TECHS} from '../src/rules.mjs';
function world(){
 const g=createGame({seed:'CONGRESS-PACING',players:2,size:'small',barbarians:false,victories:['score']});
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
