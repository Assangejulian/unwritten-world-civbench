// Opt-in paired benchmark. Use a baseline checkout and nonterminal save(s):
// node scripts/settlement-performance-check.mjs /path/to/baseline ./save.json
// No drivers, sockets or persistence. It measures settlement, not AI wait or FPS.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {basename,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as current from '../src/engine.mjs';
import {citizenPressures} from '../src/domestic.mjs';

const [baseline,...fixtures]=process.argv.slice(2);
assert(baseline&&fixtures.length,'Pass a baseline checkout and one or more nonterminal saves.');
const load=name=>import(pathToFileURL(join(resolve(baseline),'src',name)));
const original=await load('engine.mjs'),oldPressure=(await load('domestic.mjs')).citizenPressures;
const actions=Object.freeze({actions:false});
const pressureFns=[oldPressure,citizenPressures],engines=[original,current];
const rounds=Number(process.env.CIV_SETTLEMENT_BENCH_PAIRS||28),warmup=4;
assert(Number.isInteger(rounds)&&rounds>warmup&&rounds<=200,'Expected 5–200 paired rounds.');
const digest=data=>createHash('sha256').update(data).digest('hex');
const percentile=(values,fraction)=>+values.toSorted((a,b)=>a-b)[Math.floor(values.length*fraction)].toFixed(3);
const summarize=times=>({p50:times.map(t=>percentile(t,.5)),p95:times.map(t=>percentile(t,.95))});
function timed(fn){const start=performance.now(),output=fn();return [output,performance.now()-start];}

for(const file of fixtures){
  const raw=await readFile(file,'utf8'),games=engines.map(e=>e.restore(raw)),base=games[0];
  const fixture={name:basename(file),turn:base.turn,cities:base.cities.length,civilizations:base.players.length,tiles:base.map.tiles.length};
  const pressure=[[],[]],settlement=[[],[]];
  assert.deepEqual(pressureFns[0](games[0]),pressureFns[1](games[1]),'initial pressure results differ');
  for(let i=0;i<144;i++)for(const j of i%4<2?[0,1]:[1,0]){
    const [,ms]=timed(()=>pressureFns[j](games[j]));
    if(i>=24)pressure[j].push(ms);
  }
  for(let i=0;i<rounds;i++){
    assert(games.every(g=>!g.winner),fixture.name+' ended too early to benchmark more active rounds.');
    for(const j of i%4<2?[0,1]:[1,0]){
      const [,ms]=timed(()=>engines[j].finishTurn(games[j],actions));
      if(i>=warmup)settlement[j].push(ms);
    }
    const hashes=games.map((g,j)=>digest(engines[j].serialize(g)));
    assert.equal(hashes[0],hashes[1],fixture.name+' diverged at round '+games[0].turn);
  }
  console.log(JSON.stringify({fixture,pressurePairs:120,settlementPairs:rounds-warmup,exactRoundSaves:rounds,pressureMs:summarize(pressure),settlementMs:summarize(settlement)}));
}
