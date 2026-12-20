import {createGame,observation,applyOrders,serialize,restore} from '../../src/engine.mjs';
import {GameSimulation} from '../../src/turns.mjs';
import {compiler, runProcess, ROOT} from '../../src/drivers.mjs';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

const dir = fileURLToPath(new URL('../ByBot/', import.meta.url));
const suffix = process.platform === 'win32' ? '.exe' : '';
const entries = [];
for (const group of ['SDK', 'Standalone']) {
  for (const folder of fs.readdirSync(path.join(dir, group), {withFileTypes:true})) {
    if (!folder.isDirectory()) continue;
    const home = path.join(dir, group, folder.name);
    const sources = fs.readdirSync(home).filter(name => name.endsWith('.cpp'));
    assert.equal(sources.length, 1, home);
    const name = path.basename(sources[0], '.cpp');
    const src = path.join(home, sources[0]);
    entries.push({name, src, exe:path.join(home, 'bin', name + suffix)});
  }
}
entries.sort((a,b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
assert.equal(entries.length, 8);
const tool = await compiler();
for (const {name,src,exe} of entries) {
  fs.mkdirSync(path.dirname(exe), {recursive:true});
  const args = [...tool.prefix, '-std=c++17', '-O2', '-g0', '-DNDEBUG', '-I', path.join(ROOT, 'sdk'), src, '-o', exe];
  const result = await runProcess(tool.executable, args, {timeout:300000});
  assert.equal(result.code, 0, name + ' ' + result.stderr);
  console.log('Built', name);
}
const hash = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const rows = entries.map(({name,src,exe},seat) => ({
  name,seat,sha256:hash(src),exeSha256:hash(exe),opens:0,stream:0,calls:0,orders:0,msMax:0,rejected:0,stale:0
}));

async function ask(i,obs,stream=false){
 const input=obs.map(o=>JSON.stringify(o)+'\n').join('');
 const result=await runProcess(entries[i].exe,[],{input,timeout:stream?4000:2000,maxOutput:512*1024,minimalEnv:true,env:stream?{CIV_DRIVER_STREAM:'1'}:{}});
 assert.equal(result.code,0,entries[i].name+' '+result.stderr);
 const lines=result.stdout.trim().split(/\r?\n/);
 assert.equal(lines.length,obs.length,entries[i].name);
 return lines.map(line=>{
  const x=JSON.parse(line);assert(Array.isArray(x.orders)&&x.orders.length<=128);
  assert(Buffer.byteLength(JSON.stringify(x.memory??null))<=32768);
  return {orders:x.orders,memory:x.memory??null,ms:result.ms,stderr:result.stderr};
 });
}
const opts={size:'small',playMode:'turns',nativeTurns:true,autosaveEnabled:false};
for(let k=0;k<2;k++){
 const world=createGame({...opts,seed:'BOT-ARCHIVE-OPEN-'+k,players:2,barbarians:!!k});
 const save=serialize(world);
 for(const row of rows){
  const i=row.seat;
  const g=restore(save),p=g.players[0],obs=observation(g,p);
  const [reply]=await ask(i,[obs]);
  const result=applyOrders(g,p,reply.orders);
  row.firstCities=(row.firstCities||0)+Number(g.cities.some(c=>c.owner===p.id));
  if(!g.cities.some(c=>c.owner===p.id))console.log('Delayed opening',row.name,k,reply.orders.map(a=>a.type));assert(result.accepted>0,row.name);
  assert.equal(result.rejected.length,0,row.name+JSON.stringify(result.rejected));
  row.opens++;
  if(!k){
   const streamed=await ask(i,[obs,observation(world,world.players[1])],true);
   assert.deepEqual(streamed[0].orders,reply.orders,row.name);
   row.stream=streamed.length;
  }
 }
}
const rounds=16,seed='BOT-ARCHIVE-EIGHT-20261221';
const g=createGame({...opts,players:8,seed,barbarians:false});
assert.equal(g.players.length,8);
const errors=[];
const sim=new GameSimulation(g,{
 execute:async(p,obs)=>{
  const row=rows[p.id];const [ans]=await ask(p.id,[obs]);row.calls++;row.orders+=ans.orders.length;
  row.msMax=Math.max(row.msMax,ans.ms);return ans;
 },
 onRejected:e=>{if(rows[e.owner])rows[e.owner][e.stage==='stale'?'stale':'rejected']++;if(errors.length<12)errors.push({seat:e.owner,turn:g.turn,action:e.type,stage:e.stage})}
});
try{
 for(let j=0;j<rounds&&!g.winner;j++)await sim.stepNativeRound();
 for(const r of rows){const p=g.players[r.seat];r.cities=g.cities.filter(c=>c.owner===r.seat).length;r.failures=p.driver.failures||0;
 console.log(r.name,r.calls,r.orders,r.cities,r.failures,r.rejected,r.stale);}
 restore(serialize(g));
 const report={seed,rounds:g.turn-1,rows,errors};
 assert.equal(report.rounds, rounds);
 fs.mkdirSync(path.join(ROOT,'output'),{recursive:true});
 fs.writeFileSync(path.join(ROOT,'output','challenge-bots.json'),JSON.stringify(report,null,2));
 assert(rows.every(r=>r.calls>0&&r.failures===0&&r.cities>0&&r.rejected===0));
}finally{sim.dispose()}
