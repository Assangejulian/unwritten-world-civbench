import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import {createGame,observation,applyOrders,victoryProgress,militaryFinance} from '../../../../../src/engine.mjs';
import {GameSimulation} from '../../../../../src/turns.mjs';
import {NativeDriverPool} from '../../../../../src/driver-pool.mjs';
import {runProcess} from '../../../../../src/drivers.mjs';

if(!process.env.KIMI_SKIP_BUILD)await import('./build.mjs');
const here=path.dirname(fileURLToPath(import.meta.url));
const binary=path.join(here,'../bin','KIMI_OVERMIND'+(process.platform==='win32'?'.exe':''));
const compare=process.argv.includes('--compare');
const rounds=Number(process.argv.find((v,i)=>process.argv[i-1]==='--rounds')||60);
assert(Number.isInteger(rounds)&&rounds>=10&&rounds<=200,'--rounds must be 10..200');
const report={bot:'KIMI_OVERMIND',author:'Kimi K3.1 Pro Max',checks:[],soaks:[],comparisons:[]};

async function execute(obs){
  const result=await runProcess(binary,[],{input:JSON.stringify(obs)+'\n',timeout:2000,minimalEnv:true});
  assert.equal(result.code,0,result.stderr||'Native driver failed');
  const response=JSON.parse(result.stdout.trim());
  assert(Array.isArray(response.orders)&&response.orders.length<=128);
  assert(Buffer.byteLength(JSON.stringify(response.memory??null))<=32768,'Memory exceeds protocol cap');
  return {...response,ms:result.ms};
}

for(let i=0;i<8;i++){
  const g=createGame({players:2,size:'small',seed:'KIMI-PROTOCOL-'+i,barbarians:i%2===1,playMode:'turns',autosaveEnabled:false});
  const p=g.players[1],obs=observation(g,p);
  const first=await execute(obs),second=await execute(obs);
  assert.deepEqual(first.orders,second.orders,'Orders must be deterministic');
  assert.equal(first.memory?.overmind?.id,'KIMI_OVERMIND');
  assert(first.ms<2000,'Driver exceeded its decision deadline');
  assert(first.orders.some(a=>a.type==='found'),'Opening must found a city');
  applyOrders(g,p,first.orders);
  assert(g.cities.some(c=>c.owner===p.id),'Opening orders did not found a real city');
}
report.checks.push('8 opening observations: deterministic, signed, within 2 seconds, and founded real cities');

{
  const g=createGame({players:2,size:'small',seed:'KIMI-STREAM',barbarians:false,playMode:'turns',autosaveEnabled:false});
  const input=JSON.stringify(observation(g,g.players[0]))+'\n'+JSON.stringify(observation(g,g.players[1]))+'\n';
  const result=await runProcess(binary,[],{input,timeout:2000,minimalEnv:true,env:{CIV_DRIVER_STREAM:'1'}});
  assert.equal(result.code,0,result.stderr);
  const lines=result.stdout.trim().split(/\r?\n/);
  assert.equal(lines.length,2);
  for(const line of lines)assert(Array.isArray(JSON.parse(line).orders));
}
report.checks.push('Persistent stream protocol handles two observations in one process');

async function soak(seed,{candidate}){
  const g=createGame({players:4,size:'small',seed,playMode:'turns',nativeTurns:true,barbarians:true,autosaveEnabled:false});
  const seat=g.players[1];
  if(candidate)seat.driver.file='KIMI_OVERMIND.cpp';
  const pool=new NativeDriverPool(),rejected=[];
  let calls=0,maxMs=0,lastObs=null;
  const researchOrders=[];
  const simulation=new GameSimulation(g,{
    execute:async(p,obs)=>{
      if(candidate&&p.id===seat.id){
        calls++;lastObs=obs;const response=await execute(obs);maxMs=Math.max(maxMs,response.ms);
        const research=response.orders.find(a=>a.type==='research');
        if(research&&researchOrders.at(-1)?.item!==research.item)researchOrders.push({turn:obs.turn,item:research.item,current:obs.player.research,science:obs.player.yields.science});
        return response;
      }
      return pool.execute(p,obs);
    },
    onRejected:entry=>rejected.push({type:entry.type,stage:entry.stage})
  });
  try{
    for(let round=0;round<rounds&&!g.winner;round++){
      await simulation.stepNativeRound();
      for(const p of g.players)assert(Number.isFinite(p.gold)&&p.gold>=0,`Invalid treasury for player ${p.id}`);
      for(const u of g.units)assert(Number.isFinite(u.hp)&&u.hp>0,`Invalid unit health for ${u.id}`);
    }
    assert(calls>=(!candidate||g.winner?0:1));
    const cities=g.cities.filter(c=>c.owner===seat.id).length;
    const finance=militaryFinance(g,seat);
    const result={
      seed,candidate,turn:g.turn,winner:g.winner,calls,maxMs,rejected:rejected.length,
      rejectionSample:rejected.slice(0,8),cities,alive:seat.alive,techs:seat.techs.length,civics:seat.civics.length,
      units:g.units.filter(u=>u.owner===seat.id).length,gold:seat.gold,
      score:victoryProgress(g,seat).score,arrears:finance.arrears,projectedUpkeep:finance.projectedUpkeep,grossGold:finance.grossGold,
      research:seat.research,researchProgress:seat.researchProgress,researchOrders,lastYields:lastObs?.player?.yields??null
    };
    if(candidate)console.log('SOAK-STATE '+JSON.stringify(result));
    assert(!candidate||cities>0||!seat.alive,'Candidate vanished while still alive');
    assert(!candidate||!seat.alive||seat.techs.length>=1,'Surviving candidate failed to research');
    return result;
  }finally{simulation.dispose();pool.dispose();}
}

for(const seed of ['KIMI-SOAK-A','KIMI-SOAK-B']){
  const result=await soak(seed,{candidate:true});
  report.soaks.push(result);
  console.log('SOAK '+JSON.stringify(result));
}
report.checks.push(`${report.soaks.length} real ${rounds}-round native/engine games completed with finite economies and health`);

if(compare){
  for(const seed of ['KIMI-PAIR-A','KIMI-PAIR-B','KIMI-PAIR-C']){
    const baseline=await soak(seed,{candidate:false}),candidateResult=await soak(seed,{candidate:true});
    report.comparisons.push({seed,baseline,candidate:candidateResult,delta:{
      score:candidateResult.score-baseline.score,cities:candidateResult.cities-baseline.cities,
      techs:candidateResult.techs-baseline.techs,civics:candidateResult.civics-baseline.civics,
      units:candidateResult.units-baseline.units,rejected:candidateResult.rejected-baseline.rejected
    }});
    console.log('PAIR '+JSON.stringify(report.comparisons.at(-1)));
  }
  report.comparisonScope='Three fixed-seed descriptive openings against the Legion seat. Not Elo or statistical proof of universal superiority.';
}

report.passed=true;
await mkdir(path.join(here,'../Records'),{recursive:true});
await writeFile(path.join(here,'../Records/latest-test.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({passed:true,checks:report.checks,comparisonRuns:report.comparisons.length},null,2));
