import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import * as Candidate from '../src/engine.mjs';
import {ObservationPool as CandidatePool} from '../src/observation-pool.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {epochPlayerSpecs} from '../src/rules.mjs';

const [basePath,driverPath,...saves]=process.argv.slice(2);
assert(basePath&&driverPath&&saves.length,'Usage: node scripts/native-candidate-parity.mjs BASE_CHECKOUT DRIVER_DIR SAVE[.gz]...');
const baseImport=f=>import(pathToFileURL(path.resolve(basePath,'src',f)));
const Base=await baseImport('engine.mjs'),{ObservationPool:BasePool}=await baseImport('observation-pool.mjs');
function decision(p,obs){
  const driver=path.join(driverPath,p.driver.file.replace(/\.cpp$/,'')+(process.platform==='win32'?'.exe':'')),run=spawnSync(driver,{input:JSON.stringify(obs),encoding:'utf8',maxBuffer:20*1024*1024});
  assert.equal(run.status,0,driver+' '+run.stderr);return JSON.parse(run.stdout);
}
function load(file){const bytes=readFileSync(file);return (file.endsWith('.gz')?gunzipSync(bytes):bytes).toString();}
const groups=saves.map(file=>{
  const raw=load(file);
  return {file,base:Base.restore(raw),candidate:Candidate.restore(raw)};
});
const pools=[new BasePool(1,{timeout:60000}),new CandidatePool(1,{timeout:60000})];
const seatOrder=g=>g.players.filter(p=>p.alive).map(p=>p.id);
try{
  const fresh=Candidate.createGame({seed:'NATIVE-OBS-LIVE',size:'small',players:2,nativeTurns:true,playMode:'turns',autosaveEnabled:false,barbarians:false});
  const first=fresh.players[0],baseline=epochPlayerSpecs(first);
  Candidate.observation(fresh,first);
  first.techs.push('animal');
  assert.notEqual(epochPlayerSpecs(first).sig,baseline.sig,'No scoped cache leaks across authoritative mutation');
  first.techs.pop();
  const sim=new GameSimulation(fresh,{prepareObservation:(g,p)=>pools[1].prepare(g,p),observationIsolated:true,execute:async(p,obs)=>({...decision(p,obs),ms:0,stderr:''})});
  try{
    const progressed=await sim.stepNativeRound();
    assert.deepEqual(progressed.visited,[0,1]);assert.equal(progressed.turn,2);
    assert(fresh.players.every(p=>p.driver.calls>0&&p.driver.failures===0));
    assert.equal(Candidate.restore(Candidate.serialize(fresh)).turn,2);
    console.log(JSON.stringify({nativeRound:progressed.round,advancedTo:progressed.turn,driverCalls:fresh.players.map(p=>p.driver.calls)}));
  }finally{sim.dispose();}

  for(const {file,base,candidate} of groups){
    let actionCount=0;
    for(const id of seatOrder(base)){
      const prev=await pools[0].prepare(base,base.players[id]),next=await pools[1].prepare(candidate,candidate.players[id]);
      // JSON is the exact input to a native stdin driver; array and key order must match.
      assert.equal(JSON.stringify(next),JSON.stringify(prev),file+' seat '+id+' driver input');
      assert.deepEqual(decision(candidate.players[id],next),decision(base.players[id],prev),file+' seat '+id+' driver decision');
      const options={pathsForUnit:candidate.units.find(u=>u.owner===id&&!u.acted)?.id,nativeRoutes:false};
      assert.equal(JSON.stringify(Candidate.legalActions(candidate,candidate.players[id],options)),JSON.stringify(Base.legalActions(base,base.players[id],options)),file+' seat '+id+' non-native ordered actions');
      actionCount+=next.legalActions.length;
    }
    console.log(JSON.stringify({save:path.basename(file),round:base.turn,seats:seatOrder(base).length,actions:actionCount}));
  }
  // Alternating isolated workers avoids warming only one checkout or comparing different seeds.
  const timings=[[],[]],repeats=Number(process.env.CIV_BENCH_SAMPLES)||4;
  for(let i=0;i<repeats;i++)for(const n of i%2?[1,0]:[0,1]){
    const pool=pools[n],before=pool.stats.computeMs;
    for(const group of groups){const game=n?group.candidate:group.base;for(const id of seatOrder(game))await pool.prepare(game,game.players[id]);}
    timings[n].push(pool.stats.computeMs-before);
  }
  const median=seq=>{const sorted=seq.slice().sort((a,b)=>a-b);return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2;};
  console.log(JSON.stringify({metric:'worker compute only, all save seats per sample',baseMs:timings[0].map(Math.round),candidateMs:timings[1].map(Math.round),baseMedianMs:Math.round(median(timings[0])),candidateMedianMs:Math.round(median(timings[1]))}));
}finally{for(const p of pools)p.dispose();}
