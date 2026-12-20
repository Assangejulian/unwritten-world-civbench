// Head-to-head benchmark: run a real turn-based native game with the authoritative engine.
// Selected seats are played by a compiled bot executable; all other seats keep their built-in drivers.
// Example:
//   node AI_BOT_CPP/Tools/bench.mjs --bot AI_BOT_CPP/ByBot/Standalone/Leviathan/bin/devin_leviathan.exe --seats 0 --players 6 --turns 150 --seed T1
import {spawn} from 'node:child_process';
import {StringDecoder} from 'node:string_decoder';
import {writeFileSync,mkdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..');
const load=f=>import(pathToFileURL(path.join(ROOT,f)).href);
const E=await load('src/engine.mjs');
const {GameSimulation}=await load('src/turns.mjs');
const {NativeDriverPool}=await load('src/driver-pool.mjs');
const {ObservationPool}=await load('src/observation-pool.mjs');
const {UNITS}=await load('src/rules.mjs');

const args=Object.fromEntries(process.argv.slice(2).reduce((acc,v,i,all)=>{if(v.startsWith('--'))acc.push([v.slice(2),all[i+1]&&!all[i+1].startsWith('--')?all[i+1]:'1']);return acc;},[]));
const cfg={seed:args.seed||'TITAN-BENCH',players:Number(args.players||6),size:args.size||'small',mapType:args.map||'random',
  gameSpeed:args.speed||'blitz',maxTurns:Number(args.maxTurns||args.turns||150),turns:Number(args.turns||150),
  barbarians:args.barbarians==='1'||args.barbarians==='true',bot:args.bot||null,
  seats:(args.seats??'0').split(',').filter(Boolean).map(Number),dump:(args.dump||'').split(',').filter(Boolean).map(Number),
  dumpSeat:Number(args.dumpSeat??0),dumpWar:Number(args.dumpWar||0),out:args.out||null,quiet:!!args.quiet,drivers:args.drivers?args.drivers.split(','):null};

class BotRunner{
  constructor(exe){this.exe=path.resolve(exe);this.children=new Map();this.stats={calls:0,maxMs:0,totalMs:0,timeouts:0,errors:0,orders:0};}
  child(seat){
    let c=this.children.get(seat);if(c&&!c.closed)return c;
    const proc=spawn(this.exe,[],{cwd:ROOT,windowsHide:true,stdio:['pipe','pipe','pipe'],env:{...process.env,CIV_DRIVER_STREAM:'1'}});
    c={proc,buffer:'',dec:new StringDecoder('utf8'),pending:null,closed:false,stderr:''};
    proc.stdout.on('data',b=>{c.buffer+=c.dec.write(b);let i;while((i=c.buffer.indexOf('\n'))>=0){const line=c.buffer.slice(0,i);c.buffer=c.buffer.slice(i+1);const r=c.pending;c.pending=null;if(r){clearTimeout(r.timer);r.resolve(line);}}});
    proc.stderr.on('data',b=>{c.stderr=(c.stderr+b.toString()).slice(-4000);});
    proc.on('close',code=>{c.closed=true;if(c.pending){const r=c.pending;c.pending=null;clearTimeout(r.timer);r.reject(new Error('bot exited '+code+' '+c.stderr));}});
    this.children.set(seat,c);return c;
  }
  async execute(p,obs){
    const c=this.child(p.id),started=performance.now();
    const line=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{this.stats.timeouts++;c.proc.kill();reject(new Error('bot timeout > 2000ms'));},2000);c.pending={resolve,reject,timer};c.proc.stdin.write(JSON.stringify(obs)+'\n');});
    const ms=performance.now()-started;this.stats.calls++;this.stats.totalMs+=ms;this.stats.maxMs=Math.max(this.stats.maxMs,ms);
    let response;try{response=JSON.parse(line);}catch(e){this.stats.errors++;throw new Error('bot produced invalid JSON: '+line.slice(0,200));}
    if(!Array.isArray(response.orders)||response.orders.length>128)throw new Error('bad orders');
    if(Buffer.byteLength(JSON.stringify(response.memory??null))>32768)throw new Error('memory > 32KB');
    this.stats.orders+=response.orders.length;
    return {orders:response.orders,memory:response.memory??null,ms:Math.round(ms),stderr:c.stderr};
  }
  dispose(){for(const c of this.children.values())if(!c.closed)c.proc.kill();}
}

const g=E.createGame({seed:cfg.seed,players:cfg.players,size:cfg.size,mapType:cfg.mapType,gameSpeed:cfg.gameSpeed,maxTurns:cfg.maxTurns,
  playMode:'turns',nativeTurns:true,autosaveEnabled:false,barbarians:cfg.barbarians});
if(cfg.drivers)g.players.forEach((p,i)=>{if(cfg.drivers[i])p.driver.file=cfg.drivers[i];});
const bot=cfg.bot?new BotRunner(cfg.bot):null,botSeats=new Set(bot?cfg.seats:[]);
const pool=new NativeDriverPool(),obsPool=new ObservationPool(2);
const rejected={},stale={},accepted={};
let dumpDir=null,warDumps=0,lastWarDump=-99;if(cfg.dump.length||cfg.dumpWar){dumpDir=path.join(ROOT,'output','bot-bench','dumps');mkdirSync(dumpDir,{recursive:true});}
const dumped=new Set();
const sim=new GameSimulation(g,{
  execute:async(p,obs)=>{
    if(dumpDir&&p.id===cfg.dumpSeat&&cfg.dump.includes(obs.turn)&&!dumped.has(obs.turn)){dumped.add(obs.turn);writeFileSync(path.join(dumpDir,`obs-${cfg.seed}-s${p.id}-t${obs.turn}.json`),JSON.stringify(obs));}
    if(dumpDir&&p.id===cfg.dumpSeat&&warDumps<cfg.dumpWar&&obs.turn-lastWarDump>=4&&obs.legalActions.some(a=>a.type==='attack')){warDumps++;lastWarDump=obs.turn;writeFileSync(path.join(dumpDir,`war-${cfg.seed}-s${p.id}-t${obs.turn}.json`),JSON.stringify(obs));}
    return botSeats.has(p.id)?bot.execute(p,obs):pool.execute(p,obs);
  },
  prepareObservation:(game,p)=>obsPool.prepare(game,p),observationIsolated:true,nativeDeadlineMs:Number(args.deadline||20000),
  onRejected:e=>{const bucket=e.stage==='stale'?stale:rejected;bucket[e.owner]=(bucket[e.owner]||0)+1;if(botSeats.has(e.owner)&&e.stage!=='stale'&&process.env.BENCH_SHOW_REJECTS)console.log('REJECT',g.turn,e.type,e.reason);}
});
const command=sim.command.bind(sim);sim.command=(p,a)=>{const r=command(p,a);accepted[p.id]=(accepted[p.id]||0)+1;return r;};
const strength=u=>(UNITS[u.type]?.strength||0)+(UNITS[u.type]?.ranged||0);
const summary=()=>g.players.map(p=>{const cities=g.cities.filter(c=>c.owner===p.id),units=g.units.filter(u=>u.owner===p.id&&!UNITS[u.type]?.civilian);
  return {id:p.id,bot:botSeats.has(p.id),driver:botSeats.has(p.id)?path.basename(cfg.bot):p.driver.file,leader:p.leaderKey,alive:p.alive,score:E.score(g,p),cities:cities.length,
    capitals:cities.filter(c=>c.isCapital||g.players.some(o=>o.originalCapital===c.id)).length,pop:cities.reduce((n,c)=>n+c.population,0),techs:p.techs.length,civics:p.civics.length,
    military:units.length,power:Math.round(units.reduce((n,u)=>n+strength(u)*u.hp/100,0)),gold:Math.round(p.gold),failures:p.driver.failures,msg:p.driver.failures?p.driver.message.slice(0,200):undefined,
    accepted:accepted[p.id]||0,rejected:rejected[p.id]||0,stale:stale[p.id]||0,space:p.spaceStage||0};});
const started=performance.now();
try{
  while(!g.winner&&g.turn<=cfg.turns){
    const failsBefore=g.players.map(p=>p.driver.failures);
    await sim.stepNativeRound();
    g.players.forEach((p,i)=>{if(p.driver.failures>failsBefore[i])console.log(`FAIL T${g.turn} seat ${p.id}: ${p.driver.message.slice(0,300)}`);});
    if(!cfg.quiet&&(g.turn%25===0||g.winner)){
      const s=summary();console.log(`T${g.turn} `+s.map(r=>`${r.bot?'*':''}${r.id}:${r.alive?'':'X'}sc${r.score}/c${r.cities}/p${r.pop}/t${r.techs}/m${r.military}`).join(' ')+(bot?` | bot avg ${(bot.stats.totalMs/Math.max(1,bot.stats.calls)).toFixed(0)}ms max ${bot.stats.maxMs.toFixed(0)}ms`:''));
    }
  }
}finally{sim.dispose();obsPool.dispose();pool.dispose();bot?.dispose();}
const result={config:cfg,turn:g.turn,winner:g.winner,seconds:Math.round((performance.now()-started)/1000),bot:bot?.stats??null,players:summary()};
const ranked=[...result.players].sort((a,b)=>b.score-a.score);result.ranking=ranked.map(r=>r.id);
if(cfg.out){mkdirSync(path.dirname(path.resolve(cfg.out)),{recursive:true});writeFileSync(cfg.out,JSON.stringify(result,null,1));}
console.log('RESULT '+JSON.stringify({seed:cfg.seed,turn:result.turn,winner:result.winner,seconds:result.seconds,ranking:result.ranking,bot:result.bot&&{calls:result.bot.calls,avgMs:Math.round(result.bot.totalMs/Math.max(1,result.bot.calls)),maxMs:Math.round(result.bot.maxMs),timeouts:result.bot.timeouts},players:result.players.map(r=>({id:r.id,bot:r.bot,alive:r.alive,score:r.score,cities:r.cities,pop:r.pop,techs:r.techs,mil:r.military,power:r.power,rej:r.rejected,fail:r.failures}))}));
