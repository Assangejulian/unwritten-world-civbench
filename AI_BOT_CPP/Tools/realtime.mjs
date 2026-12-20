// Realtime smoke/benchmark: decisions every N simulated seconds, bot in chosen seats.
// node AI_BOT_CPP/Tools/realtime.mjs --bot AI_BOT_CPP/ByBot/Standalone/Leviathan/bin/devin_leviathan.exe --seats 0 --players 4 --periods 60
import {spawn} from 'node:child_process';
import {StringDecoder} from 'node:string_decoder';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..');
const load=f=>import(pathToFileURL(path.join(ROOT,f)).href);
const E=await load('src/engine.mjs'),{RealtimeSimulation}=await load('src/realtime.mjs'),{NativeDriverPool}=await load('src/driver-pool.mjs');
const args=Object.fromEntries(process.argv.slice(2).reduce((acc,v,i,all)=>{if(v.startsWith('--'))acc.push([v.slice(2),all[i+1]&&!all[i+1].startsWith('--')?all[i+1]:'1']);return acc;},[]));
const seats=new Set((args.seats??'0').split(',').map(Number)),periods=Number(args.periods||60),step=Number(args.step||5);
const g=E.createGame({seed:args.seed||'LEV-RT',players:Number(args.players||4),size:args.size||'small',gameSpeed:args.speed||'blitz',playMode:'realtime',autosaveEnabled:false,barbarians:false});
const procs=new Map();const stats={calls:0,maxMs:0,rejected:0,admitted:0,errors:0};
function bot(seat){let c=procs.get(seat);if(c)return c;const proc=spawn(path.resolve(args.bot),[],{stdio:['pipe','pipe','pipe'],env:{...process.env,CIV_DRIVER_STREAM:'1'}});c={proc,buf:'',dec:new StringDecoder('utf8'),pending:null};proc.stdout.on('data',b=>{c.buf+=c.dec.write(b);let i;while((i=c.buf.indexOf('\n'))>=0){const line=c.buf.slice(0,i);c.buf=c.buf.slice(i+1);const r=c.pending;c.pending=null;r?.(line);}});proc.stderr.on('data',d=>process.stderr.write(d));procs.set(seat,c);return c;}
const pool=new NativeDriverPool();
const sim=new RealtimeSimulation(g,{maxDrivers:6,decisionInterval:0,onRejected:e=>{if(seats.has(e.owner)){stats.rejected++;if(args.verbose)console.log('REJ',e.stage,e.type,e.reason);}},
  execute:async(p,obs)=>{if(!seats.has(p.id))return pool.execute(p,obs);const c=bot(p.id),t=performance.now();const line=await new Promise(r=>{c.pending=r;c.proc.stdin.write(JSON.stringify(obs)+'\n');});const ms=performance.now()-t;stats.calls++;stats.maxMs=Math.max(stats.maxMs,ms);const r=JSON.parse(line);return {orders:r.orders,memory:r.memory,ms:Math.round(ms),stderr:''};}});
const startStart=sim.start.bind(sim);sim.start=(p,a)=>{const r=startStart(p,a);if(r&&seats.has(p.id))stats.admitted++;return r;};
sim.running=true;
try{while(!g.winner&&g.turn<=periods){await sim.plan({force:true});sim.advance(step);if(g.turn%10===0&&Math.abs(g.realtime.time%20)<step)console.log('P'+g.turn,g.players.map(p=>`${seats.has(p.id)?'*':''}${p.id}:sc${E.score(g,p)}/c${g.cities.filter(c=>c.owner===p.id).length}/f${p.driver.failures}`).join(' '));}}
finally{sim.dispose();pool.dispose();for(const c of procs.values())c.proc.kill();}
console.log('RT-RESULT',JSON.stringify({turn:g.turn,winner:g.winner,stats,players:g.players.map(p=>({id:p.id,bot:seats.has(p.id),score:E.score(g,p),cities:g.cities.filter(c=>c.owner===p.id).length,techs:p.techs.length,failures:p.driver.failures,msg:p.driver.failures?p.driver.message.slice(0,200):undefined}))}));
