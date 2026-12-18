// Native spectator game. No hosted server, player commands, scenario edits or autosaves.
import {createGame,serialize,restore} from '../src/engine.mjs';
import {supplyNetwork,supplyReport} from '../src/supply-lines.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {NativeDriverPool} from '../src/driver-pool.mjs';
import {ObservationPool} from '../src/observation-pool.mjs';
import {dist,UNITS,occupationUnit} from '../src/rules.mjs';
import {driverInfo} from '../src/drivers.mjs';
import {mkdirSync,writeFileSync,appendFileSync,readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import path from 'node:path';
import assert from 'node:assert/strict';

const [seed='MARCH-5',limit='325',run='duel',speed='online']=process.argv.slice(2);
assert(/^[\w-]+$/.test(run));
const out=path.resolve('output/figures-r53/stage23',run);
mkdirSync(out,{recursive:true});
const options={seed,players:2,size:'small',mapType:'pangaea',playMode:'turns',nativeTurns:true,
  gameSpeed:speed,strategies:['domination','domination'],doctrines:['mobilization','mobilization'],
  victories:['domination','score'],autosaveEnabled:false};
const resume=process.argv[6];
const g=resume?restore(gunzipSync(readFileSync(resume)).toString('utf8')):createGame(options);
assert(g.seed===seed&&g.players.length===2&&g.settings.nativeTurns,'Invalid starting checkpoint');
const drivers=new NativeDriverPool(),views=new ObservationPool(1);
const log=path.join(out,'turns.jsonl'),dump=(file,obj)=>writeFileSync(path.join(out,file),JSON.stringify(obj,null,2)+'\n');
writeFileSync(log,'');
const files=await Promise.all(g.players.map(p=>driverInfo(p.driver.file)));
assert(files.every(d=>d.status==='ready'),'Build both seat drivers first');
const distance=(a,b)=>dist(g.map.tiles[a],g.map.tiles[b],g.map);
const info={...(resume?{resumedTurn:g.turn,source:path.basename(resume)}:{}),options,settings:g.settings,players:g.players.map((p,i)=>[p.short,p.driver.file,files[i].hash]),startDistance:distance(...g.map.starts)};
dump('settings.json',info);
const transfers=[],rejected=[],captures=[],battles=[],ops=new Map(),wars=[],routes=[],repairs=[],actionCounts={};
const supply=g.players.map(()=>({linked:0,strained:0,cut:0})),arrivals=[],governance=[],rosters=new Map();
const logistics=[],frontOrders=[],fire=[],lost=[],staging=new Map();
const unit=id=>g.units.find(u=>u.id===id);
const sim=new GameSimulation(g,{observationIsolated:true,prepareObservation:(w,p)=>views.prepare(w,p),
  execute:(p,obs)=>{
    for(const u of obs.units)if(u.supply){
      supply[p.id][u.supply.state]++;
    }
    return drivers.execute(p,obs);
  },nativeDeadlineMs:30000,
  onRejected:r=>{if(rejected.length<1200)rejected.push({turn:g.turn,...r});}});
const original=sim.command.bind(sim);
sim.command=(p,a)=>{
  const c=a.type==='attack'&&a.targetCity!=null?g.cities.find(c=>c.id===a.targetCity):
    a.type==='move'&&g.map.tiles[a.tile]?.cityId!=null?g.cities.find(c=>c.tile===a.tile&&c.owner!==p.id):null;
  const u=c&&unit(a.unit),op=u&&p.aiState?.ops?.find(o=>o.city===c.id&&o.members.includes(u.id));
  const hit=u&&{action:a.type,turn:g.turn,player:p.id,city:c.id,name:c.name,unit:u.id,type:u.type,op:op?.id,
    at:u.tile,range:distance(u.tile,c.tile),hp:c.hp,walls:c.walls,enemy:c.owner};
  const actor=unit(a.unit),target=unit(a.targetUnit);
  const construction=['buildDepot','buildRoad','buildRailroad','repair','destroyRoad','buildTunnel'].includes(a.type);
  const request=construction||actor?.type==='militaryengineer'||a.item==='militaryengineer'?
    {turn:g.turn,seat:p.id,action:a.type,unit:a.unit,kind:actor?.type,from:actor?.tile,to:a.tile,city:a.city,item:a.item}:null;
  const operation=actor&&p.aiState?.ops?.find(o=>o.members.includes(actor.id));
  const shot=a.type==='attack'&&actor?{turn:g.turn,seat:p.id,id:actor.id,type:actor.type,op:operation?.id,at:actor.tile,target:a.targetUnit,enemy:target?.type,city:a.targetCity}:null;
  const result=original(p,a);
  if(shot)fire.push(shot);
  if(request)logistics.push(request);
  if(a.type==='swap')frontOrders.push({turn:g.turn,seat:p.id,unit:a.unit,partner:a.targetUnit});
  if(target&&a.type==='attack'&&(target.hp<=0||!unit(target.id)))lost.push({turn:g.turn,seat:target.owner,unit:target.id,type:target.type});
  actionCounts[a.type]=(actionCounts[a.type]||0)+1;
  if(hit){
    const after=g.cities.find(x=>x.id===c.id);
    Object.assign(hit,{after:after?.hp,wallAfter:after?.walls,owner:after?.owner});
    if(a.type==='attack')battles.push(hit);
    if(hit.owner===p.id&&hit.enemy!==p.id)captures.push(hit);
  }
  if(a.type==='governCity')governance.push({turn:g.turn,seat:p.id,city:a.city,item:a.item});
  if(a.type==='trade')routes.push({turn:g.turn,seat:p.id,from:a.city,to:a.targetCity});
  if(a.type==='produce'&&a.item==='repair_outer_defenses')repairs.push({turn:g.turn,seat:p.id,city:a.city});
  return result;
};
function sample(p,op){
  const key=p.id+'-'+op.id,units=op.members.map(unit).filter(u=>u?.owner===p.id&&u.hp>0);
  const roster=rosters.get(key);
  if(roster){
    for(const u of units)if(!roster.has(u.id)){
      roster.add(u.id);
      arrivals.push({key,turn:g.turn,unit:u.id,type:u.type,state:op.state,range:distance(u.tile,op.tile)});
    }
  }else rosters.set(key,new Set(units.map(u=>u.id)));
  const net=staging.get(p.id);
  const links=units.map(u=>net?supplyReport(net,u.tile):null);
  const march={key,via:links.map(v=>v?.via),supply:links.map(v=>v?.state),hubs:links.map(v=>v?.hub),turn:g.turn,state:op.state,city:op.city,range:distance(op.tile,op.rally),
    group:units.map(u=>[u.id,u.type,distance(u.tile,op.tile),u.tile]),
    close:units.filter(u=>distance(u.tile,op.tile)<=3).length,
    melee:units.filter(u=>occupationUnit(u.type)).length,fire:units.filter(u=>UNITS[u.type].ranged).length,
    support:op.support==null?null:op.support,aidRange:unit(op.support)?distance(unit(op.support).tile,op.tile):null};
  if(!ops.has(key))ops.set(key,{key,city:op.city,seat:p.id,start:g.turn,range:march.range,target:op.tile,rally:op.rally,states:[],peak:0,close:0});
  const r=ops.get(key);r.end=g.turn;
  if(!r.states.includes(op.state))r.states.push(op.state);
  r.peak=Math.max(r.peak,units.length);r.close=Math.max(r.close,march.close);
  if(march.melee&&march.fire){r.mixed=Math.max(r.mixed||0,units.length);if(op.state!=='gather')r.marchedMixed=Math.max(r.marchedMixed||0,units.length);}
  return march;
}
const started=Date.now();
function report(){
  const summary={completed:rounds,elapsedSeconds:Math.round((Date.now()-started)/1000),winner:g.winner,stats:sim.stats,players:g.players.map(p=>({id:p.id,driver:p.driver,cities:g.cities.filter(c=>c.owner===p.id).length})),actionCounts,logistics,frontOrders,fire,lost,wars,transfers,supply,arrivals,governance,sites:g.archaeology?.battles,ops:[...ops.values()],battles,captures,routes,repairs,rejected};
  dump('report.json',summary);
  console.log(JSON.stringify({rounds,seconds:summary.elapsedSeconds,cities:g.cities.length,units:g.units.length,atWar,ops:ops.size,hits:battles.length,captures:captures.length,reject:sim.stats.rejected,winner:g.winner}));
}
let atWar=g.players[0].relations[1]?.status==='war',rounds=0;
if(atWar)wars.push({turn:g.turn,war:true,ongoing:true});
try{
  while(rounds<Number(limit)&&!g.winner){
    for(const p of g.players)staging.set(p.id,supplyNetwork(g,p));
    const depots=g.map.tiles.filter(t=>t.depot).map(t=>[t.id,t.depot.owner,staging.get(t.depot.owner)?.active.includes(t.id)??false,!!t.roadPillaged]);
    const theaters=g.players.map(p=>structuredClone(p.aiState?.theaters||{}));
    const engineers=g.units.filter(u=>u.type==='militaryengineer').map(u=>[u.id,u.owner,u.tile,u.charges]);
    const posts=g.cities.filter(c=>c.occupationPlan).map(c=>[c.id,c.owner,c.loyalty,c.occupationPlan.remaining,
      g.units.filter(u=>u.owner===c.owner&&!UNITS[u.type].civilian&&!UNITS[u.type].navalOnly&&distance(u.tile,c.tile)<=3).map(u=>[u.id,distance(u.tile,c.tile)])]);
    const round=g.turn,prior=battles.length,teams=g.players.flatMap(p=>(p.aiState?.ops||[]).map(op=>sample(p,op)));
    const owners=new Map(g.cities.map(c=>[c.id,c.owner]));
    await sim.stepNativeRound();rounds++;
    for(const c of g.cities)if(owners.has(c.id)&&owners.get(c.id)!==c.owner)
      transfers.push({round,city:c.id,name:c.name,from:owners.get(c.id),to:c.owner});
    const war=g.players[0].relations[1]?.status==='war';
    if(war!==atWar){wars.push({turn:round,war});atWar=war;}
    appendFileSync(log,JSON.stringify({round,war,teams,depots,posts,theaters,engineers,hits:battles.slice(prior),cities:g.cities.map(c=>[c.id,c.owner,c.tile,c.hp,c.walls,c.loyalty,c.occupation,c.occupationPlan?.policy]),forces:g.players.map(p=>g.units.filter(u=>u.owner===p.id&&!UNITS[u.type].civilian).length)})+'\n');
    if(rounds%10===0||rounds===1||prior!==battles.length&&!prior)report();
    for(const p of g.players)assert(!p.driver.failures,p.driver.message);
    if(rounds%40===0||prior!==battles.length&&!prior||g.winner||rounds>=Number(limit)){
      const save=serialize(g);writeFileSync(path.join(out,!prior&&battles.length?'first-strike.json.gz':'checkpoint.json.gz'),gzipSync(save));
      assert.equal(restore(save).turn,g.turn);
    }
  }
}finally{report();sim.dispose();views.dispose();drivers.dispose();}
