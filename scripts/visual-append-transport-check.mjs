import assert from 'node:assert/strict';
import {StateTransport} from '../src/state-transport.mjs';
import {mergeStateDelta} from '../web/state-sync.js';
import {createGame,snapshot,visual} from '../src/engine.mjs';

const suite=new StateTransport(),game=createGame({seed:'VISUAL-WIRE-DELTA',size:'small',players:2});
const actor=game.units.find(x=>x.owner===0);
const view=-1;
const make=()=>snapshot(game,view,{manualOptionsOnly:true});
const bytes=x=>Buffer.byteLength(JSON.stringify(x));
for(let i=0;i<1024;i++)visual(game,'move',actor,{from:actor.tile});
const full=suite.response(game.id,1,view,null,null,make).game;
for(let i=0;i<8;i++)visual(game,'move',actor,{from:actor.tile});
const legacy=suite.response(game.id,2,view,1,game.id,make).delta;
const compact=suite.response(game.id,2,view,1,game.id,make,{visualAppend:true}).delta;
assert.equal(legacy.fields.visuals.events.length,1024);
assert.equal(compact.visualAppend.events.length,8);
assert.equal(compact.visualAppend.drop,8);
assert.equal(Object.hasOwn(compact.fields,'visuals'),false);
const reconstructed=mergeStateDelta(full,compact,1,view),ordinary=mergeStateDelta(full,legacy,1,view);
assert.deepEqual(reconstructed,ordinary);
assert.equal(full.visuals.sequence,1024,'merging must not mutate the prior game reference');
assert(bytes(compact)*10<bytes(legacy),'bounded journal updates should be substantially smaller');
console.log(JSON.stringify({case:'eight recorded engine events',legacyBytes:bytes(legacy),compactBytes:bytes(compact)}));

function wire(old,next,v=-1){
 const t=new StateTransport();
 const base=t.response(game.id,1,v,null,null,()=>old).game;
 const delta=t.response(game.id,2,v,1,game.id,()=>next,{visualAppend:true}).delta;
 const golden=t.response(game.id,2,v,null,null,()=>next).game;
 assert.deepEqual(mergeStateDelta(base,delta,1,v),golden);
 return {base,delta};
}
const setVisuals=(state,value)=>({...state,visuals:{...state.visuals,...value}});
const playerOld=setVisuals(full,{view:0}),playerNew=setVisuals(reconstructed,{view:0});
assert.equal(wire(playerOld,playerNew,0).delta.visualAppend,undefined,'seated views must preserve all redactions');
assert.equal(wire(full,setVisuals(reconstructed,{epoch:full.visuals.epoch+1})).delta.visualAppend,undefined,'new epoch gets a full visual baseline');
const changed=reconstructed.visuals.events.slice();
changed[0]={...changed[0],from:999};
assert.equal(wire(full,setVisuals(reconstructed,{events:changed})).delta.visualAppend,undefined,'history correction must not be silently dropped');
const future=reconstructed.visuals.events.map(({id,...e})=>({...e,id:id+1024}));
assert.equal(wire(full,setVisuals(reconstructed,{sequence:reconstructed.visuals.sequence+1024,events:future})).delta.visualAppend,undefined,'no overlap must use full visual state');
const blank=setVisuals(full,{sequence:0,events:[]}),first=setVisuals(full,{sequence:1,events:full.visuals.events.slice(0,1)});
assert.equal(wire(blank,first).delta.visualAppend.events.length,1);
assert.throws(()=>mergeStateDelta(full,compact,2,-1),/fresh snapshot/);
assert.throws(()=>mergeStateDelta(full,compact,1,0),/fresh snapshot/);
assert.throws(()=>mergeStateDelta(full,{...compact,visualAppend:{...compact.visualAppend,baseSequence:0}},1,-1),/fresh snapshot/);
assert.throws(()=>mergeStateDelta(full,{...compact,visualAppend:{...compact.visualAppend,drop:1024}},1,-1),/fresh snapshot/);
assert.throws(()=>mergeStateDelta(full,{...compact,visualAppend:{...compact.visualAppend,events:[{id:17}]}},1,-1),/fresh snapshot/);
assert.throws(()=>mergeStateDelta(full,{...compact,fields:{visuals:first.visuals}},1,-1),/fresh snapshot/);

const evicted=new StateTransport(1);
evicted.response(game.id,1,view,null,null,()=>full);
assert(evicted.response(game.id,2,view,1,game.id,()=>reconstructed,{visualAppend:true}).game,'evicted revision requires full game');
console.log('PASS opt-in, bounded reconstruction, regression/redaction, epoch reset, malformed input and history eviction');
