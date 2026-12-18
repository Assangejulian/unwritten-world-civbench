import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createGame,addUnit,foundCity,refreshVisibility,observation,attackTargets,applyAction,event,restore,serialize,shelvedProgress} from '../src/engine.mjs';
import {neighbors} from '../src/world.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {NativeDriverPool} from '../src/driver-pool.mjs';
import {CIVS,UNITS,dist,occupationUnit} from '../src/rules.mjs';
import {beginWar,ACTION_LIMITS} from '../src/warfare.mjs';

const checks=[],metrics={},pass=name=>{checks.push(name);console.log('PASS '+name);};
function field(){
 const g=createGame({players:2,size:'small',seed:'COMBAT-AI-READINESS',barbarians:false});g.units=[];
 for(const t of g.map.tiles)Object.assign(t,{terrain:'grass',hill:false,feature:null,resource:null,improvement:null,district:null,cityId:null,owner:null,river:false,riverEdges:[],camp:false,ruin:false});
 const tile=(col,row)=>g.map.tiles[row*g.map.width+col];
 for(const p of g.players){p.manual=true;p.gold=800;p.met=[1-p.id];p.techs=['mining','masonry','bronze','iron','archery','machinery','engineering'];foundCity(g,p,addUnit(g,p.id,'settler',tile(10+p.id*8,12).id));}
 g.units=[];g.turn=40;const sim=new RealtimeSimulation(g);beginWar(g,g.players[0],g.players[1],event);
 return {g,sim,p:g.players[0],q:g.players[1],home:g.cities[0],city:g.cities[1],tile};
}
function see(g){
 refreshVisibility(g);
 for(const p of g.players){p.visible=g.map.tiles.map(t=>t.id);p.explored=[...p.visible];p.knownTiles=Object.fromEntries(g.map.tiles.map(t=>[t.id,{...t}]));p.knownCities=Object.fromEntries(g.cities.map(c=>[c.id,{id:c.id,name:c.name,owner:c.owner,tile:c.tile}]));}
}
const pool=new NativeDriverPool();
async function combatBaseline(){
 const source='output/combat-ai-save-input.json';
 try{return {source,g:restore(await readFile(new URL('../'+source,import.meta.url),'utf8'))};}
 catch(error){if(error.code!=='ENOENT')throw error;}
 // No player saves are inspected. Restore a deterministic in-memory battle instead.
 const seed='COMBAT-AI-ISOLATED-12';
 const g=createGame({players:12,size:'large',playMode:'realtime',seed,barbarians:false,naturalWondersEnabled:false});
 const p=g.players[5],q=g.players[6],free=t=>['grass','plains'].includes(t.terrain)&&!g.units.some(u=>u.tile===t.id)&&!t.cityId;
 const from=g.map.tiles.find(t=>free(t)&&neighbors(g.map,t).some(free));
 const to=neighbors(g.map,from).find(free);
 p.met=[...new Set([...p.met,q.id])];q.met=[...new Set([...q.met,p.id])];
 addUnit(g,p.id,'crossbow',from.id);addUnit(g,q.id,'warrior',to.id);
 const sim=new RealtimeSimulation(g);
 try{
  beginWar(g,p,q,event);refreshVisibility(g);
  return {source:'generated '+seed,g:restore(serialize(g))};
 }finally{sim.dispose();}
}
async function decide(g,p,file,filter){p.driver.file=file;const obs=observation(g,p);if(filter)obs.legalActions=obs.legalActions.filter(filter);const result=await pool.execute(p,obs);p.memory=result.memory;return result.orders;}
try{
 const shots=[];
 for(const civ of CIVS){
  const {g,sim,p,city,tile}=field();city.buildings=['walls'];city.walls=100;const u=addUnit(g,0,'crossbow',tile(16,12).id);see(g);
  const choose=async()=>(await decide(g,p,civ.file,a=>a.unit===u.id)).find(a=>a.unit===u.id);
  assert.notEqual((await choose())?.type,'attack',civ.file+' should save fire against an intact wall');
  const manual=observation(g,p).legalActions.find(a=>a.unit===u.id&&a.type==='attack'&&a.targetCity===city.id);
  assert.equal(manual.hint.wallDamage,1);sim.enqueue(p,[manual],{manual:true});
  sim.tick(.05);assert.equal(u.activity?.action.type,'attack');assert.equal(city.walls,100);sim.tick(1.2);assert.equal(city.walls,99);assert.equal(city.hp,200);assert(u.attackUntil>g.realtime.time);
  assert(!attackTargets(g,p,u).some(a=>a.targetCity===city.id));sim.tick(Math.max(0,u.attackUntil-g.realtime.time)+.1);see(g);
  assert.notEqual((await choose())?.type,'attack');
  city.walls=1;see(g);const action=await choose();assert.equal(action?.type,'attack');assert.equal(action.targetCity,city.id);
  sim.enqueue(p,[{type:'fortify',unit:u.id}]);const queueId=g.realtime.queues[0][0].id;sim.enqueue(p,[action]);assert.equal(g.realtime.queues[0][0].id,queueId);assert.equal(g.realtime.queues[0][0].action.type,'attack');
  sim.tick(.05);sim.tick(1.2);assert.equal(city.walls,0);assert.equal(city.hp,200);shots.push({driver:civ.file,manualDamage:1,breachDamage:1});sim.dispose();
 }
 metrics.shots=shots;pass('Eight native drivers skip ineffective wall fire and breach the last wall point. A manual shot still deals one damage and respects cooldown');
 {
  const {g,sim,p,tile}=field(),u=addUnit(g,0,'crossbow',tile(16,12).id),v=addUnit(g,1,'warrior',tile(17,12).id);see(g);
  sim.enqueue(p,[{type:'fortify',unit:u.id}],{manual:true});sim.enqueue(p,[{type:'attack',unit:u.id,targetUnit:v.id}]);assert.equal(g.realtime.queues[0][0].action.type,'fortify');sim.cancel(p,u.id);
  sim.enqueue(p,[{type:'attack',unit:u.id,targetUnit:v.id}]);sim.tick(.05);const active=u.activity;sim.enqueue(p,[{type:'fortify',unit:u.id}]);assert.equal(u.activity,active);sim.tick(1.2);assert(v.hp<100);sim.dispose();
  pass('Native replacement preserves queue position, explicit human orders and already-running attack work');
 }
 {
  const {g,sim,p,tile}=field(),v=addUnit(g,1,'warrior',tile(16,12).id);v.hp=1;const a=addUnit(g,0,'crossbow',tile(15,12).id),b=addUnit(g,0,'crossbow',tile(16,13).id);see(g);
  const orders=await decide(g,p,CIVS[0].file,x=>[a.id,b.id].includes(x.unit));assert.equal(orders.filter(x=>x.type==='attack'&&x.targetUnit===v.id).length,1);sim.dispose();pass('Safe fire still reserves lethal damage once rather than assigning every shooter to the same dying target');
 }
 const captures=[];
 for(const civ of CIVS){
  const {g,sim,p,city,tile}=field();city.hp=0;city.walls=0;const u=addUnit(g,0,'warrior',tile(14,12).id);see(g);let commands=0;
  for(let cycle=0;cycle<16&&city.owner===1;cycle++){
   see(g);const orders=await decide(g,p,civ.file,a=>a.unit===u.id);if(orders.length){sim.enqueue(p,orders);commands++;}sim.tick(1);
  }
  assert.equal(city.owner,0,civ.file+' must enter the breached city');assert.equal(u.tile,city.tile);assert.equal(sim.stats.rejected,0);captures.push({driver:civ.file,commands,seconds:g.realtime.time});sim.dispose();
 }
 metrics.captures=captures;pass('Eight native drivers march from four tiles away and actually occupy a zero-HP city through timed movement');
 const recruitment=[];
 for(const civ of CIVS){
  const {g,sim,p,home,city,tile}=field();p.gold=2000;city.hp=0;home.production={item:'settler',progress:12,tile:null};addUnit(g,0,'crossbow',tile(16,12).id);
  for(let i=0;i<33;i++){const t=tile(25+i%10,25+Math.floor(i/10));t.terrain='coast';addUnit(g,0,'galley',t.id);}see(g);
  const command=(await decide(g,p,civ.file,a=>a.city===home.id&&a.type==='produce')).find(a=>a.type==='produce');assert(command&&occupationUnit(command.item)&&(UNITS[command.item].domain||'land')==='land'&&command.item!=='scout',civ.file+' must recruit ground occupation troops despite its fleet');
  applyAction(g,p,command);assert.equal(home.production.progress,0);assert.equal(shelvedProgress(home,'settler'),12);
  assert.equal(g.units.filter(u=>u.owner===0&&(UNITS[u.type].domain||'land')==='land'&&!UNITS[u.type].ranged&&!UNITS[u.type].civilian).length,0);
  const next=observation(g,p);assert.equal(next.cities[0].productionDomain,'land');assert(!next.legalActions.some(a=>a.type==='produce'&&a.city===home.id));recruitment.push({driver:civ.file,item:command.item});sim.dispose();
 }
 metrics.recruitment=recruitment;pass('Eight drivers queue ground occupation troops without counting naval melee, preserve all settler progress separately and avoid repeated switching');
 {
  const {g,sim,p,city,tile}=field();const u=addUnit(g,0,'warrior',tile(14,12).id);see(g);p.visible=p.visible.filter(id=>dist(g.map.tiles[id],g.map.tiles[city.tile],g.map)>1);
  const before=observation(g,p).legalActions.filter(a=>a.unit===u.id||a.type==='produce');city.hp=0;city.walls=0;
  assert.deepEqual(observation(g,p).legalActions.filter(a=>a.unit===u.id||a.type==='produce'),before);p.visible=g.map.tiles.map(t=>t.id);const guard=addUnit(g,1,'warrior',city.tile);see(g);
  const approach=()=>observation(g,p).legalActions.some(a=>a.unit===u.id&&a.hint?.captureProgress>0);
  assert(approach());city.walls=1;see(g);assert(!approach());
  u.tile=tile(17,12).id;city.walls=0;see(g);
  assert(attackTargets(g,p,u).some(a=>a.targetCity===city.id));
  assert(!attackTargets(g,p,u).some(a=>a.targetUnit===guard.id));
  p.relations[1].status=g.players[1].relations[0].status='peace';see(g);
  assert(!attackTargets(g,p,u).some(a=>a.targetCity===city.id));
  p.relations[1].status=g.players[1].relations[0].status='war';see(g);
  applyAction(g,p,{type:'attack',unit:u.id,targetCity:city.id});assert.equal(city.owner,p.id);assert(!g.units.includes(guard));sim.dispose();
  pass('Hidden damage stays hidden, walls and peace prevent entry, and a sheltered garrison falls with a breached city');
 }
 {
  const {g,source}=await combatBaseline(),p=g.players[5],obs=observation(g,p),ready=new Set(obs.legalActions.filter(a=>a.type==='attack'&&a.hint.ranged&&a.hint.retaliation===0&&a.hint.expectedDamage>0).map(a=>a.unit));
  assert.equal(g.players.length,12);
  const result=await pool.execute(p,obs);const shots=result.orders.filter(a=>a.type==='attack'&&ready.has(a.unit));assert(shots.length>0);metrics.frozen={source,world:g.id,period:g.turn,readyShooters:ready.size,chosenShots:shots.length,nativeMilliseconds:result.ms};
  assert.equal(ACTION_LIMITS.active,24);assert.equal(ACTION_LIMITS.moving,16);assert.equal(ACTION_LIMITS.perNation,4);pass('Restored twelve-nation world selects available attacks under unchanged scheduler limits ('+source+')');
 }
 await writeFile(new URL('../output/combat-ai-checks.json',import.meta.url),JSON.stringify({passed:true,checks,metrics,activeSaveWritten:false,gameLaunched:false},null,2)+'\n');
}finally{pool.dispose();}
