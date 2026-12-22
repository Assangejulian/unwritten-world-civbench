import assert from 'node:assert/strict';
import {extraDrivers,challenges} from '../src/opponents.mjs';
import {compileDriver,listDrivers} from '../src/drivers.mjs';
import {NativeDriverPool} from '../src/driver-pool.mjs';
import {createGame,serialize,restore} from '../src/engine.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {CIVS} from '../src/rules.mjs';

const files=[extraDrivers[0],CIVS[1].file,...extraDrivers.slice(1)];
const catalogue=await listDrivers();
assert.equal(catalogue.filter(d=>d.challenge).length,8);
assert.equal(new Set(challenges.map(c=>c.portrait)).size,8);
for(const file of files)assert.equal((await compileDriver(file)).status,'ready');
const g=createGame({seed:'SEAT-OPPONENTS-11',players:files.length,size:'huge',playMode:'turns',nativeTurns:true});
assert.equal(g.players.length,11);
for(const p of g.players)p.driver.file=files[p.id];
const pool=new NativeDriverPool(),calls=new Map();
const sim=new GameSimulation(g,{execute:async(p,obs)=>{
  const r=await pool.execute(p,obs);
  calls.set(p.driver.file,(calls.get(p.driver.file)||0)+r.orders.length);
  return r;
}});
try{
  for(let turn=0;turn<8;turn++)await sim.stepNativeRound();
  const loaded=restore(serialize(g));
  assert.deepEqual(loaded.players.map(p=>p.driver.file),files);
  for(const p of loaded.players){
    const orders=calls.get(p.driver.file);
    console.log(p.driver.file,p.driver.calls,orders,p.driver.failures);
    assert.equal(p.driver.failures,0,p.driver.message);
    assert(orders>0&&p.driver.calls>=8);
  }
  assert.equal(pool.spawnCount,11);
  console.log('PASS 11 local opponents, streaming reuse, eight rounds and save recovery');
}finally{sim.dispose();pool.dispose();}
