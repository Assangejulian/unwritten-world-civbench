import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import * as E from '../src/engine.mjs';
import {CIVS,TECHS,dist} from '../src/rules.mjs';
import {beginWar} from '../src/warfare.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {NativeDriverPool} from '../src/driver-pool.mjs';
import {routeGuidance} from '../src/campaign.mjs';
const replay=process.argv[2]==='--replay';
if(process.argv.length!==(replay?3:2))throw Error('Usage: node scripts/armor-ai-check.mjs [--replay]');
await mkdir(new URL('../output/',import.meta.url),{recursive:true});
const checks=[],metrics={},pass=s=>{checks.push(s);console.log('PASS '+s);};
function field(){
 const g=E.createGame({players:2,size:'small',seed:'ARMOR-AI-TACTICS',barbarians:false});g.units=[];
 for(const t of g.map.tiles)Object.assign(t,{terrain:'grass',hill:false,feature:null,resource:null,improvement:null,district:null,cityId:null,territoryCity:null,owner:null,river:false,riverEdges:[],camp:false,ruin:false});
 const tile=(x,y)=>g.map.tiles[y*g.map.width+x];
 for(const p of g.players){p.manual=true;p.gold=2000;p.met=[1-p.id];p.techs=Object.keys(TECHS);E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile(10+p.id*8,12).id));}
 g.units=[];g.turn=80;const sim=new RealtimeSimulation(g);beginWar(g,g.players[0],g.players[1],E.event);
 return {g,p:g.players[0],q:g.players[1],home:g.cities[0],city:g.cities[1],sim,tile};
}
function see(g){E.refreshVisibility(g);for(const p of g.players){p.visible=g.map.tiles.map(t=>t.id);p.explored=[...p.visible];p.knownTiles=Object.fromEntries(g.map.tiles.map(t=>[t.id,{...t}]));p.knownCities=Object.fromEntries(g.cities.map(c=>[c.id,{id:c.id,name:c.name,owner:c.owner,tile:c.tile}]));}}
const pool=new NativeDriverPool();
async function decision(g,p,file,unit){p.driver.file=file;const o=E.observation(g,p);o.legalActions=o.legalActions.filter(a=>a.unit===unit.id);const r=await pool.execute(p,o);p.memory=r.memory;return r.orders.find(a=>a.unit===unit.id);}
async function replayInput(){
 try{
  const input=JSON.parse(await readFile(new URL('../output/armor-ai-inspection.json',import.meta.url),'utf8'));
  assert.equal(typeof input.file,'string','Missing file field in armor manifest');
  assert(input.file.trim(),'Empty file field in armor manifest');
  const bytes=await readFile(new URL('../'+input.file,import.meta.url),'utf8');
  return {input,g:E.restore(bytes)};
 }catch(error){
  if(error.code!=='ENOENT')throw error;
  console.error('NOT RUN: missing armor replay input',error.path);
  process.exitCode=2;
  return null;
 }
}
async function run(){
 if(!replay){
 metrics.invasion=[];for(const civ of CIVS){const {g,p,sim,tile}=field(),u=E.addUnit(g,p.id,'tank',tile(13,12).id),enemy=E.addUnit(g,1,'rifleman',tile(11,12).id);see(g);const initial=u.tile,action=await decision(g,p,civ.file,u);assert(action&&['move','attack'].includes(action.type),civ.file+' must engage the invader');assert(action.priority>=2000);sim.enqueue(p,[action]);for(let step=0;step<6&&enemy.hp===100;step++){sim.tick(3);see(g);if(!u.activity){const next=await decision(g,p,civ.file,u);if(next)sim.enqueue(p,[next]);}}assert(u.tile!==initial);assert(enemy.hp<100||!g.units.includes(enemy));assert(u.hp>0);metrics.invasion.push({driver:civ.file,action,enemyHp:enemy.hp});sim.dispose();}pass('All eight actual drivers move tanks to intercept a visible homeland invader and complete real counterattacks');
 for(const civ of CIVS){
  for(const x of [10,12]){
   const {g,p,sim,tile}=field();
   try{
    const u=E.addUnit(g,p.id,'warrior',tile(x,12).id);
    E.addUnit(g,-1,'warrior',tile(x-1,12).id);
    E.addUnit(g,-1,'warrior',tile(x,11).id);
    see(g);
    assert.equal((await decision(g,p,civ.file,u))?.type,'attack',civ.file+' healthy guard');
    u.hp=20;p.memory=null;
    const actions=E.observation(g,p).legalActions.filter(a=>a.unit===u.id);
    const incoming=actions.find(a=>a.type==='fortify').hint.currentIncomingDamage;
    const response=await decision(g,p,civ.file,u);
    if(x===10){
     assert.equal(incoming,0,'The city protects its garrison');
     assert.equal(response?.type,'fortify',civ.file+' wounded garrison');
    }else{
     assert(incoming>=u.hp,'Field guard faces lethal fire');
     assert.equal(response?.type,'move',civ.file+' exposed guard');
     assert(actions.find(a=>a.type==='move'&&a.tile===response.tile).hint.incomingDamage<u.hp);
    }
   }finally{sim.dispose();}
  }
 }
 pass('All eight drivers distinguish protected garrisons from exposed wounded guards');
 metrics.cityAssault=[];for(const civ of CIVS){const {g,p,q,city,sim,tile}=field();q.techs=['mining'];city.population=3;const u=E.addUnit(g,0,'modernarmor',tile(17,12).id);see(g);const before=city.hp,action=await decision(g,p,civ.file,u);assert.equal(action?.type,'attack',civ.file+' favorable armor engagement must beat city-side rest');assert.equal(action.targetCity,city.id);sim.enqueue(p,[action]);sim.tick(4);assert(city.hp<before);assert(u.hp>0);metrics.cityAssault.push({driver:civ.file,cityHp:city.hp,hp:u.hp});sim.dispose();}pass('All eight drivers use advanced armor against unwalled cities when the actual damage exchange is favorable, with timed damage and retaliation');
 {const {g,p,q,city,sim,tile}=field();q.techs=['mining'];city.population=3;city.buildings=['walls'];city.walls=100;const u=E.addUnit(g,0,'modernarmor',tile(17,12).id);see(g);const route=routeGuidance(g,p,u,[{tile:city.tile,range:1}],{avoidOccupied:true});assert.equal(route.distance(u.tile),0);assert.equal(route.target(u.tile),city.tile);const o=E.observation(g,p),moves=o.legalActions.filter(a=>a.unit===u.id&&a.type==='move');assert(moves.every(a=>a.hint.siegeProgress<=0));for(const civ of CIVS){p.memory=null;const a=await decision(g,p,civ.file,u);assert(!a||a.type!=='move','An already reached assault ring must not cause pointless lateral marching');}sim.dispose();pass('Occupied-source routing recognizes the reached city attack ring and all eight drivers avoid fictitious lateral siege progress');}
 metrics.withdrawal=[];for(const civ of CIVS){const {g,p,city,sim,tile}=field();city.population=16;city.buildings=['walls','steelwalls'];city.walls=450;const u=E.addUnit(g,0,'tank',tile(17,12).id);u.hp=40;see(g);const o=E.observation(g,p),fire=o.legalActions.find(a=>a.unit===u.id&&a.type==='fortify').hint.currentIncomingDamage,action=await decision(g,p,civ.file,u);assert(fire>0);assert.equal(action?.type,'move',civ.file+' must leave lethal city fire rather than rest');const h=o.legalActions.find(a=>a.unit===u.id&&a.type==='move'&&a.tile===action.tile).hint;assert(h.incomingDamage<fire*.65);assert(action.priority>=2450);sim.enqueue(p,[action]);sim.tick(8);assert(dist(g.map.tiles[u.tile],g.map.tiles[city.tile],g.map)>2);assert(u.hp>0);metrics.withdrawal.push({driver:civ.file,fire,destination:u.tile});sim.dispose();}pass('All eight drivers withdraw damaged tanks from visible strong-city bombardment without suiciding into walls or healing in place');
 {
  const {g,p,sim,tile}=field(),u=E.addUnit(g,0,'tank',tile(13,12).id);u.hp=55;E.addUnit(g,1,'artillery',tile(16,12).id);see(g);const o=E.observation(g,p),a=o.legalActions.find(a=>a.unit===u.id&&a.type==='fortify');assert(a.hint.currentIncomingDamage>0);assert.equal(a.hint.danger,false);for(const civ of CIVS){p.memory=null;const action=await decision(g,p,civ.file,u);assert.equal(action?.type,'move');const h=o.legalActions.find(a=>a.unit===u.id&&a.type==='move'&&a.tile===action.tile).hint;assert(h.incomingDamage<a.hint.currentIncomingDamage*.65);}
  const hidden=E.addUnit(g,1,'modernarmor',tile(14,12).id);p.visible=p.visible.filter(id=>id!==hidden.tile);const without=E.observation(g,p).legalActions.find(a=>a.unit===u.id&&a.type==='fortify').hint;g.units=g.units.filter(v=>v!==hidden);assert.deepEqual(E.observation(g,p).legalActions.find(a=>a.unit===u.id&&a.type==='fortify').hint,without);sim.dispose();
  pass('Visible long-range weapons enter tactical exposure while unseen hostile units do not change current exposure hints');
 }
 }else{
  const loaded=await replayInput();
  if(!loaded)return;
  const {input,g}=loaded,p=g.players[input.player],sim=new RealtimeSimulation(g);
  try{
   const u=g.units.find(u=>u.id===1369);assert(u);const obs=E.observation(g,p),r=await pool.execute(p,obs),a=r.orders.find(a=>a.unit===u.id),hint=obs.legalActions.find(x=>x.unit===u.id&&x.type===a.type&&x.tile===a.tile)?.hint;assert(a&&a.type==='move');assert(hint.localCombat&&hint.routeProgress>0,'Actual tank must intercept its nearby hostile artillery instead of moving toward a distant city');assert(a.priority>=2000);sim.enqueue(p,r.orders);const initial=u.tile;for(let step=0;step<32&&u.tile===initial;step++)sim.tick(5);assert(u.tile!==initial,'The actual tank physically leaves its recorded idle tile under the existing large-army limits');metrics.frozen={world:g.id,period:g.turn,input:input.file,action:a,hint,units:obs.units.length,initial,destination:u.tile};pass('The captured twelve-nation Tang tank selects local interception and physically moves despite its 111-unit army');
  }finally{sim.dispose();}
 }
 await writeFile(new URL(replay?'../output/armor-ai-replay-checks.json':'../output/armor-ai-checks.json',import.meta.url),JSON.stringify({passed:true,checks,metrics,activeSaveWritten:false,gameLaunched:false},null,2)+'\n');
}
try{await run();}finally{pool.dispose();}
