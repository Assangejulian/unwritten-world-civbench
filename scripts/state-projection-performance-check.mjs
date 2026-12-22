// Exact before/after parity plus opt-in timings for local desktop state delivery.
// Usage: node scripts/state-projection-performance-check.mjs /path/to/base [save.json ...]
// Inputs are copied in memory only. No running server, drivers or save writes.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as engine from '../src/engine.mjs';
import {StateTransport} from '../src/state-transport.mjs';
import {mergeStateDelta} from '../web/state-sync.js';
import {indexMap,tilesInRange} from '../src/world.mjs';
import {dist} from '../src/rules.mjs';

const [baseline,...paths]=process.argv.slice(2);
assert(baseline,'Pass the baseline checkout as the first argument.');
const load=name=>import(pathToFileURL(join(resolve(baseline),'src',name)));
const oldEngine=await load('engine.mjs'),{StateTransport:OldTransport}=await load('state-transport.mjs');
const fixtures=await Promise.all(paths.map(async path=>({label:path.split(/[\\/]/).at(-1),save:await readFile(path,'utf8')})));
if(!fixtures.length){
  // Keep generated worlds out of both compared modules' visual epoch counters.
  const fixtureEngine=await import(new URL('../src/engine.mjs?fixture-generator',import.meta.url));
  for(const [size,players] of [['standard',8],['massive',16]]){
    const g=fixtureEngine.createGame({size,players,seed:'STATE-PROJECTION-VERIFY-01',playMode:'turns',barbarians:true,maxTurns:500});
    for(const p of g.players){
      const u=g.units.find(u=>u.owner===p.id&&u.type==='settler');
      if(u){
        fixtureEngine.applyAction(g,p,{type:'found',unit:u.id});
        assert(g.cities.some(city=>city.owner===p.id));
      }
    }
    fixtureEngine.finishTurn(g,{actions:false});
    fixtures.push({label:'generated-'+size,save:fixtureEngine.serialize(g)});
  }
}

const types=['projection','projection+delta+JSON'];
const pairCount=Number(process.env.CIV_STATE_PERF_PAIRS||52);
assert(Number.isInteger(pairCount)&&pairCount>12);
const stats=(samples,p)=>samples.map(values=>+values.toSorted((a,b)=>a-b)[Math.floor(values.length*p)].toFixed(3));
const bytes=JSON.stringify;
for(const {label,save} of fixtures)for(const type of types)for(const view of [-1,0]){
  const engines=[oldEngine,engine],games=engines.map(e=>e.restore(save)),memos=[new Map(),new Map()];
  const transports=[new OldTransport(),new StateTransport()],times=[[],[]];
  const configs=memos.map(memo=>({manualOptionsOnly:true,isolateWorld:true,memo}));
  for(let i=0;i<pairCount;i++){
    const results=[];
    for(const j of i%2?[1,0]:[0,1]){
      const g=games[j],entity=g.units[0],tile=g.map.tiles[(i*7919)%g.map.tiles.length];
      // Change one unit and one tile without touching rule evaluation or requesting a new perspective.
      if(entity)entity.hp=33+i%17;
      tile.pillaged=i%2===0;
      const make=()=>engines[j].snapshot(g,view,configs[j]),start=performance.now();
      if(type==='projection')results[j]=make();
      else results[j]=bytes(transports[j].response(g.id,i+1,view,i,g.id,make,{visualAppend:true}));
      if(i>=12)times[j].push(performance.now()-start);
    }
    const [before,after]=type==='projection'?results.map(bytes):results;
    if(before!==after){
      let p=0;while(p<Math.min(before.length,after.length)&&before[p]===after[p])p++;
      throw Error(label+' '+type+' view '+view+' sample '+i+' offset '+p+
        '\nbaseline '+before.slice(Math.max(0,p-90),p+120)+'\ncandidate '+after.slice(Math.max(0,p-90),p+120));
    }
  }
  console.log(JSON.stringify({fixture:label,type,view,turn:games[0].turn,civs:games[0].players.length,tiles:games[0].map.tiles.length,pairs:pairCount,p50:stats(times,.5),p95:stats(times,.95),exactBytes:true}));
}

// Optional JS values must not produce phantom tile deltas, and stored snapshots
// must be detached from engine references, including nested visual state.
const state=new StateTransport(),tile={id:0,hill:false,nested:{road:true},x:undefined,list:[,1]};
const build=()=>({id:'wire',map:{width:1,tiles:[tile]}});
const before=state.response('wire',1,-1,null,null,build).game;
delete tile.x;
assert.deepEqual(state.response('wire',2,-1,1,'wire',build).delta.tiles,[]);
tile.nested.road=false;
const delta=state.response('wire',3,-1,2,'wire',build).delta;
assert.equal(before.map.tiles[0].nested.road,true);
assert.deepEqual(delta.tiles,[{id:0,hill:false,nested:{road:false},list:[null,1]}]);
assert.equal(mergeStateDelta(before,delta,2,-1).map.tiles[0].nested.road,false);
console.log('PASS projected bytes, omitted keys, and detached nested transport deltas');
{
  const wire=new StateTransport(),mask={id:0,q:-1,r:2,col:0,row:2,hidden:true};
  const send=(n,t)=>wire.response('fog',n,0,n-1,'fog',()=>({id:'fog',map:{tiles:[t]}}));
  send(1,{...mask});
  assert.deepEqual(send(2,{...mask}).delta.tiles,[]);
  for(const [n,t] of [
    [3,{...mask,q:0}],[4,{...mask,explored:true}],
    [5,{...mask}],[6,{...mask,hidden:false,resource:'silver'}],[7,{...mask}]
  ])assert.deepEqual(send(n,t).delta.tiles,[t]);
}
console.log('PASS fog position, key changes, reveal and concealment remain distinct');

// The city-state view now looks up a radius-four hex ring directly. Check
// exact ordering and membership at both edges and around wrapped seams.
for(const width of [1,4,9,26,84,128])for(const wrapX of [true,false]){
  const height=8,map=indexMap({width,height,wrapX,tiles:Array.from({length:width*height},(_,id)=>{
    const r=Math.floor(id/width),col=id%width;
    return {id,q:col-Math.floor(r/2),r};
  })});
  for(const tile of map.tiles){
    const byScan=map.tiles.filter(other=>dist(other,tile,map)<=4).map(other=>other.id);
    assert.deepEqual(tilesInRange(map,tile,4).map(other=>other.id),byScan);
  }
}
console.log('PASS 4032 city-state view centers on wrapped and flat maps, exact ids and order');
