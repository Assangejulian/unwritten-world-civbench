// Reproducible save/restore test; no historical reports, working saves or API credentials.
import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import {applyAction, createGame, finishTurn, restore, serialize} from '../src/engine.mjs';
import {compileDriver, driverInfo} from '../src/drivers.mjs';
import {NativeDriverPool} from '../src/driver-pool.mjs';
import {ObservationPool} from '../src/observation-pool.mjs';
import {GameSimulation} from '../src/turns.mjs';

const args=process.argv.slice(2);
if(args.length>1||args.some(a=>a!=='--native'))throw Error('Usage: node scripts/release-save-smoke.mjs [--native]');
const native=args.includes('--native'),seed='CIVBENCH-RELEASE-SCORE-V1',lateRound=145,maxTurns=160;
const scratch=await mkdtemp(path.join(os.tmpdir(),'civbench-release-save-'));
const started=performance.now(),checkpoints=[];
let game=createGame({seed,size:'small',players:2,playMode:'turns',gameSpeed:'quick',maxTurns,barbarians:false,victories:['score'],autosaveEnabled:false,...(native?{nativeTurns:true}:{})});
let sim,pool,observations;

function installSimulation(){
  sim?.dispose();
  sim=new GameSimulation(game,{
    execute:(player,obs)=>pool.execute(player,obs),
    prepareObservation:(world,player)=>observations.prepare(world,player),
    observationIsolated:true,
  });
  assert(sim.autonomousTurns,'native smoke must use the real sequential observer mode');
}
async function step(){
  const before=game.turn;
  if(native){
    const result=await sim.stepNativeRound();
    assert(result.visited.length>0&&game.players.every(p=>!p.alive||result.visited.includes(p.id)),'all remaining native seats must get a decision');
    for(const player of game.players)assert.equal(player.driver.failures,0,`R${before}, seat ${player.id}: ${player.driver.message}`);
  }else finishTurn(game,{actions:false});
  assert.equal(game.turn,before+1,'a live step must advance one full round');
}
async function readBack(label){
  const encoded=serialize(game),file=path.join(scratch,label+'.json');
  await writeFile(file,encoded,{flag:'wx'});
  const read=await readFile(file,'utf8');assert.equal(read,encoded,'checkpoint file must be exact before restore');
  const loaded=restore(read),roundTrip=JSON.parse(serialize(loaded));
  assert.deepEqual(roundTrip,JSON.parse(encoded),label+' must retain the persisted state');
  checkpoints.push({label,round:loaded.turn,bytes:Buffer.byteLength(read),sha256:createHash('sha256').update(read).digest('hex')});
  return loaded;
}

try{
  if(native){
    for(const player of game.players){
      await compileDriver(player.driver.file);
      const ready=await driverInfo(player.driver.file);
      assert.equal(ready.status,'ready',player.driver.file+' must match the current source and SDK');
    }
    pool=new NativeDriverPool();
    observations=new ObservationPool(2);
    installSimulation();
  }else{
    // Use authoritative opening actions and ordinary economic settlement on a
    // deterministic board. The fast gate deliberately tests saves, not AI.
    for(const player of game.players){
      const founder=game.units.find(u=>u.owner===player.id&&u.type==='settler');
      applyAction(game,player,{type:'found',unit:founder.id});
      applyAction(game,player,{type:'research',item:'pottery'});
      const capital=game.cities.find(c=>c.owner===player.id);
      applyAction(game,player,{type:'produce',city:capital.id,item:'monument'});
    }
  }
  while(game.turn<lateRound&&!game.winner){
    await step();
    if(native&&game.turn%32===0)console.log(`Native smoke reached R${game.turn}`);
  }
  assert.equal(game.turn,lateRound);
  assert.equal(game.winner,null,'late checkpoint must still be a live game');
  const uninterrupted=game;
  game=await readBack('late');
  if(native)installSimulation();
  await step();
  if(!native){
    finishTurn(uninterrupted,{actions:false});
    assert.deepEqual(JSON.parse(serialize(game)),JSON.parse(serialize(uninterrupted)),'one late turn after reload must match uninterrupted settlement');
  }
  while(game.turn<=maxTurns&&!game.winner)await step();
  assert.equal(game.winner?.type,'score','a turn cap without an official winner is not a pass');
  assert.equal(game.winner.turn,maxTurns);
  assert.equal(game.turn,maxTurns+1);
  assert(game.players[game.winner.player]?.alive);
  assert.equal(game.events.filter(event=>event.type==='victory').length,1);
  const terminal=await readBack('winner');
  assert.deepEqual(terminal.winner,game.winner);
  if(native)assert(game.players.every(p=>p.driver.calls>0&&p.driver.failures===0));
  console.log(JSON.stringify({passed:true,seed,mode:native?'native-serial':'controlled-economic',players:game.players.length,maxTurns,
    checkpoints,winner:terminal.winner,terminalRound:terminal.turn,nativeCalls:native?game.players.map(p=>p.driver.calls):null,
    ms:Math.round(performance.now()-started)}));
}finally{
  sim?.dispose();
  observations?.dispose();
  pool?.dispose();
  await rm(scratch,{recursive:true,force:true});
}
