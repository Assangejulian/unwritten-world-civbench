import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import * as E from '../src/engine.mjs';
import * as R from '../src/rules.mjs';
import {ROOT,compileDriver} from '../src/drivers.mjs';
import {NativeDriverPool} from '../src/driver-pool.mjs';

const manifest='output/air-recruitment-inspection.json';
const report=new URL('../output/air-recruitment-replay-checks.json',import.meta.url);
const air=a=>['bomber','drone'].includes(a.item);
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');

async function loadInput(){
  const input=JSON.parse(await readFile(path.join(ROOT,manifest),'utf8'));
  assert(typeof input?.file==='string'&&input.file.trim(),'Expected a save path in '+manifest);
  assert.match(input.sha256,/^[a-f0-9]{64}$/,'Invalid SHA-256 in '+manifest);
  const bytes=await readFile(path.resolve(ROOT,input.file));
  assert.equal(sha256(bytes),input.sha256,'Historical save SHA-256 mismatch');
  return {input,bytes};
}

// Only the restored in-memory world changes. Never substitute a live autosave.
async function replay({input,bytes}){
  const g=E.restore(bytes.toString('utf8')),p=g.players[2];
  assert(p?.driver?.file,'Missing historical player 2 or driver');
  await compileDriver(p.driver.file);
  const pool=new NativeDriverPool();
  async function decide(){
    const obs=E.observation(g,p);
    obs.legalActions=obs.legalActions.filter(a=>a.type==='produce');
    return {obs,orders:(await pool.execute(p,obs)).orders};
  }
  try{
    const original=await decide();
    assert(!original.orders.some(air),'The original isolated airports must not trigger useless aircraft');
    const targets=Object.values(p.knownCities||{}).filter(c=>c.owner!==p.id&&E.atWar(g,p.id,c.owner))
      .map(c=>g.map.tiles[c.tile]);
    const candidate=g.cities.filter(c=>c.owner===p.id).flatMap(c=>E.productionOptions(g,p,c)
      .filter(o=>o.item==='airport'&&E.deploymentFree(g,o.tile))
      .map(o=>({c,o,distance:Math.min(...targets.map(t=>R.dist(g.map.tiles[o.tile],t,g.map)))})))
      .sort((a,b)=>a.distance-b.distance)[0];
    assert(candidate&&candidate.distance<=R.UNITS.drone.range,'No legal forward site in drone range');
    const {c,o,distance}=candidate;
    E.applyAction(g,p,{type:'produce',city:c.id,item:'airport',tile:o.tile});
    c.production.progress=E.orderCost(g,c)-1;
    E.finishTurn(g,{actions:false});
    assert(E.operationalAirport(g,p,g.map.tiles[o.tile]),'Forward airport did not complete');

    const {obs,orders}=await decide(),planes=orders.filter(air),finance=obs.player.finance;
    assert(planes.length<=3);
    assert(obs.legalActions.some(a=>air(a)&&a.hint.airTargets>0),
      'The completed airport must create a mission independently of affordability');
    if(finance.arrears>.01||finance.projectedUpkeep>finance.grossGold)
      assert.equal(planes.length,0,'The insolvent historical army must not expand');
    assert(planes.every(a=>a.item==='drone'));
    assert(!orders.some(a=>['rocketartillery','modernarmor'].includes(a.item)));
    assert(planes.every(a=>obs.legalActions.some(l=>l.city===a.city&&l.item===a.item&&l.hint.airTargets>0)));
    return {world:g.id,input:input.file,sha256:input.sha256,periodAtInput:input.turn,
      before:input.rows.find(r=>r.player===2),originalOrders:original.orders,
      scenario:'Frozen Tang save with one legally completed forward airport in memory',
      finance,forwardAirport:{city:c.id,tile:o.tile,distance},planes,orders};
  }finally{pool.dispose();}
}

await mkdir(new URL('.',report),{recursive:true});
const result={suite:'air-recruitment-replay',passed:false,status:'not-run',manifest,
  gameLaunched:false,activeSaveWritten:false};
let fixture;
try{
  fixture=await loadInput();
}catch(error){
  if(error.code==='ENOENT'){
    result.reason='Missing historical input: '+path.relative(ROOT,error.path);
    process.exitCode=2;
  }else{
    result.status='failed';
    result.reason=error.message;
    process.exitCode=1;
  }
}
if(fixture){
  try{
    result.metrics={actualWorld:await replay(fixture)};
    result.status='passed';
    result.passed=true;
  }catch(error){
    result.status='failed';
    result.reason=error.message;
    process.exitCode=1;
  }
}
await writeFile(report,JSON.stringify(result,null,2)+'\n');
if(result.passed)console.log('PASS Historical Tang save, forward airport, reachable missions and payroll constraints');
else console.error(result.status==='not-run'?'NOT RUN':'FAIL','Historical replay:',result.reason);
