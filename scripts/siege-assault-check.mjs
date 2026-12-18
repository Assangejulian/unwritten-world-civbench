// Exercise rules and the stock driver on isolated in-memory battlefields.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {driverInfo} from '../src/drivers.mjs';
import * as E from '../src/engine.mjs';
import * as R from '../src/rules.mjs';
import {field} from './imperial-fixture.mjs';
import {neighbors} from '../src/world.mjs';
import {beginWar} from '../src/warfare.mjs';
import {cityUnderSiege,riverBlocks} from '../src/movement-rules.mjs';
import {siegeSupport} from '../src/civilian-missions.mjs';
import {operationReadiness} from '../src/ai.mjs';
import {initializeClimate} from '../src/climate.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';

let checks=0;
function pass(name,details={}){checks++;console.log('PASS',name,JSON.stringify(details));}
function front(level=2){
 const {g,p,q,other:c,tile}=field();
 initializeClimate(g);beginWar(g,p,q,E.event);
 p.techs=['masonry','construction','bronze','mining','ironwork','engineering'];p.gold=100;
 const ring=neighbors(g.map,g.map.tiles[c.tile]);
 c.buildings=R.WALL_TIERS.slice(1,level+1).map(t=>t.building);c.walls=R.cityWallCapacity(c);c.hp=12;
 const add=(kind,t,owner=p.id)=>E.addUnit(g,owner,kind,t.id);
 const attack=u=>({type:'attack',unit:u.id,targetCity:c.id});
 const preview=u=>{E.refreshVisibility(g);return E.observation(g,p).legalActions.find(a=>a.type==='attack'&&a.unit===u.id&&a.targetCity===c.id);};
 return {g,p,q,c,tile,ring,add,attack,preview};
}
{
 const {g,p,q,c,tile,ring,add,preview,attack}=front();
 const foot=add('swordsman',ring[0]),tower=add('siegetower',tile(30,3));
 assert.equal(R.dist(g.map.tiles[tower.tile],ring[0],g.map),1);
 assert.equal(preview(foot).hint.wallDamage,1,'A support behind the attacker is out of position');
 tower.tile=ring[3].id;assert.equal(R.dist(g.map.tiles[tower.tile],ring[0],g.map),2);
 const strike=preview(foot);assert.equal(strike.health,c.hp);assert.equal(strike.hint.siegeAid,'tower');
 assert.equal(strike.hint.wallDamage,0);assert.equal(strike.hint.cityDamage,c.hp);assert.equal(strike.hint.occupationEligible,true);
 const garrison=add('warrior',g.map.tiles[c.tile],q.id);E.applyAction(g,p,attack(foot));
 assert.equal(c.owner,p.id);assert.equal(foot.tile,c.tile);assert.equal(c.hp,100);assert.equal(c.walls,0);
 assert(!g.units.includes(garrison));assert.equal(c.capturePending.previousOwner,q.id);
 assert.equal(E.restore(E.serialize(g)).cities.find(x=>x.id===c.id).owner,p.id);
 pass('Tower on the far side bypasses intact medieval walls, defeats the garrison and transfers the city',{effectiveHealth:strike.health,cityDamage:strike.hint.cityDamage,wallDamage:strike.hint.wallDamage,owner:c.owner});
}
{
 const {g,p,q,c,ring,add,preview,attack}=front(1);
 const foot=add('spearman',ring[0]),ram=add('batteringram',ring[3]);
 c.hp=200;const hit=preview(foot).hint;assert.equal(hit.siegeAid,'ram');assert.equal(hit.wallMultiplier,1);assert(hit.wallDamage>1);assert.equal(hit.cityDamage,0);
 add('batteringram',ring[4]);assert.equal(preview(foot).hint.wallMultiplier,1);
 const tower=add('siegetower',ring[5]);assert.equal(preview(foot).hint.siegeAid,'tower');
 tower.owner=q.id;assert.equal(preview(foot).hint.siegeAid,'ram');
 E.applyAction(g,p,attack(foot));assert(c.walls<99&&c.hp===200&&c.owner===q.id);
 assert.equal(R.cityAttackDamage('warrior',{...c,wallLevel:2},50,p,{ram:true}).wallDamage,1);
 for(const kind of ['archer','knight','tank','scout','galley','bomber','builder'])assert.equal(R.cityAttackDamage(kind,c,50,p,{tower:true,ram:true}).cityDamage,0);
 assert(R.siegeSupportEligible('roman_legion')&&R.siegeSupportEligible('zulu_impi'));
 assert.equal(R.cityAttackDamage('swordsman',{...c,wallLevel:3},50,p,{tower:true}).wallDamage,1);
 g.map.tiles[ram.tile].terrain='coast';g.units=g.units.filter(v=>v.type!=='batteringram'||v===ram);assert.deepEqual(siegeSupport(g,foot,c),{});
 pass('Ancient ram, anti-cavalry, unique infantry, no stacking and exclusions',{actualWalls:c.walls});
}
{
 const {g,p,q,c,ring,add,attack,preview}=front();
 c.hp=1;
 const doomed=add('warrior',ring[0]),tower=add('siegetower',ring[3]);doomed.hp=1;
 E.refreshVisibility(g);E.applyAction(g,p,attack(doomed));assert(!g.units.includes(doomed));assert.equal(c.hp,0);assert.equal(c.walls,200);assert.equal(c.owner,q.id);
 const foot=add('pikeman',ring[1]),cavalry=add('horseman',ring[5]);assert(preview(foot).hint.captureNow);assert.equal(preview(foot).hint.retaliation,0);
 assert(!E.canOccupyCity(g,cavalry,c));assert(E.canOccupyCity(g,foot,c));assert(E.reachable(g,p,foot).some(m=>m.tile===c.tile));
 tower.hp=0;assert(!E.canOccupyCity(g,foot,c));assert.throws(()=>E.applyAction(g,p,{type:'move',unit:foot.id,tile:c.tile}));
 tower.hp=100;E.applyAction(g,p,{type:'move',unit:foot.id,tile:c.tile});assert.equal(c.owner,p.id);
 pass('Fatal retaliation leaves walls standing and zero HP, entry requires a live adjacent tower and eligible occupier');
}
{
 const {g,p,q,c,ring,add,preview,attack}=front(1);
 const archer=add('archer',ring[0]),siege=add('catapult',ring[1]),tower=add('siegetower',ring[3]);
 assert.equal(preview(archer).hint.wallDamage,1);assert.equal(preview(archer).hint.cityDamage,0);
 assert(E.canCityAttackUnit(g,q,c,tower));E.applyAction(g,q,{type:'cityAttack',city:c.id,targetUnit:archer.id});assert(!E.canCityAttackUnit(g,q,c,siege));
 c.attacked=false;c.hp=c.walls=1;const aim=preview(siege).hint;assert.equal(aim.wallDamage,1);assert.equal(aim.cityDamage,1);assert.equal(aim.occupationEligible,false);
 E.applyAction(g,p,attack(siege));assert.equal(c.owner,q.id);assert.equal(c.walls+c.hp,0);assert(!E.canCityAttackUnit(g,q,c,siege));
 assert(!E.attackTargets(g,p,archer).some(a=>a.targetCity===c.id));assert(!E.canOccupyCity(g,tower,c));
 pass('Archer chips walls, siege breaks both pools, city fire requires live walls and resets separately, ranged cannot occupy');
}
{
 const {g,p,q,c,ring,add}=front();
 const foot=add('swordsman',ring[0]),tower=add('siegetower',ring[0]);foot.linkedUnit=tower.id;tower.linkedUnit=foot.id;
 E.refreshVisibility(g);assert(!E.canCityAttackUnit(g,q,c,tower));assert(E.canCityAttackUnit(g,q,c,foot));
 assert(!E.observation(g,q).legalActions.some(a=>a.type==='cityAttack'&&a.targetUnit===tower.id));
 const sim=new RealtimeSimulation(g);
 try{
  sim.enqueue(p,[{type:'attack',unit:foot.id,targetCity:c.id}]);sim.tick(.2);
  assert.equal(c.owner,q.id);assert(foot.activity);
  const clone=E.restore(E.serialize(g)),copy=new RealtimeSimulation(clone);
  try{sim.tick(9);copy.tick(9);assert.equal(c.owner,p.id);assert.equal(clone.cities.find(x=>x.id===c.id).owner,p.id);const a=JSON.parse(E.serialize(g)),b=JSON.parse(E.serialize(clone));assert.deepEqual(a,b);}finally{copy.dispose();}
 }finally{sim.dispose();}
 pass('Stacked support has escort protection and timed tower capture survives save and resume');
}
{
 const {g,p,q,c,tile,ring,add}=front();
 const foot=add('pikeman',ring[0]),tower=add('siegetower',ring[3]);
 E.refreshVisibility(g);const sim=new RealtimeSimulation(g);
 try{
  sim.enqueue(p,[{type:'attack',unit:foot.id,targetCity:c.id}]);sim.tick(.2);assert(foot.activity);
  tower.tile=tile(30,3).id;sim.tick(9);
  assert.equal(c.hp,12);assert.equal(c.walls,199);assert.equal(c.owner,q.id);
 }finally{sim.dispose();}
 pass('Withdrawing the tower during wind-up invalidates the bypass at impact');
}
{
 const {g,p,q,c,ring,add}=front(1);delete g.settings.wallRepair; // Legacy automatic recovery.
 const sim=new RealtimeSimulation(g);
 try{
  g.realtime.time=100;g.realtime.nextEconomy=120;c.hp=70;c.walls=40;c.lastAttackedAt=100;
  add('warrior',ring[0]);E.refreshVisibility(g);assert(!cityUnderSiege(g,c));E.finishTurn(g,{actions:false});
  assert.equal(c.hp,80);assert.equal(c.walls,40);
  const second=add('warrior',ring[3]);g.realtime.time=120;g.realtime.nextEconomy=140;E.refreshVisibility(g);
  assert(cityUnderSiege(g,c));assert(E.snapshot(g,q.id).cities.find(v=>v.id===c.id).underSiege);
  assert(!('underSiege' in E.snapshot(g,p.id).cities.find(v=>v.id===c.id)));
  E.finishTurn(g,{actions:false});assert.equal(c.hp,80);assert.equal(c.walls,40);
  second.type='archer';assert(!cityUnderSiege(g,c));E.finishTurn(g,{actions:false});assert.equal(c.hp,90);assert.equal(c.walls,45);
  second.type='warrior';ring[3].riverEdges=[0,1,2,3,4,5];assert(riverBlocks(g,ring[3],ring[4]));assert(!cityUnderSiege(g,c));
  ring[3].riverEdges=[];ring[4].terrain='coast';assert(!cityUnderSiege(g,c));const boat=add('galley',ring[4]);assert(cityUnderSiege(g,c));
  g.units=g.units.filter(v=>v!==boat);ring[4].terrain='mountain';assert(cityUnderSiege(g,c));ring[4].tunnel=true;
  ring[3].riverEdges=[0,1,2,3,4,5];ring[2].terrain='mountain';assert(!cityUnderSiege(g,c));
  pass('Partial blockade heals, complete encirclement freezes both pools, rivers, coast, mountains and tunnels affect control',{afterRelief:[c.hp,c.walls]});
 }finally{sim.dispose();}
}
{
 const {g,p,c,tile,ring,add}=front();
 const foot=add('warrior',ring[0]),op={members:[foot.id],city:c.id,tile:c.tile,enemy:c.owner};
 E.refreshVisibility(g);assert(!operationReadiness(g,p,op).wallReady);
 const ram=add('batteringram',tile(30,3));assert(!operationReadiness(g,p,op).wallReady);
 ram.type='siegetower';assert(operationReadiness(g,p,op).wallReady);
 pass('Campaign readiness distinguishes support against the observed wall tier');
}
if(!process.argv.includes('--rules-only')){
 const driver=process.argv.find(a=>a.startsWith('--driver='))?.slice(9)||(await driverInfo('01_astra.cpp')).binary;
 const choose=(g,p)=>{
  E.refreshVisibility(g);const obs=E.observation(g,p),child=spawnSync(driver,[],{input:JSON.stringify(obs)+'\n',encoding:'utf8',maxBuffer:8e6,timeout:8000});
  assert.equal(child.status,0,child.error?.message||child.stderr);const response=JSON.parse(child.stdout);
  p.memory=response.memory;return response.orders;
 };
 for(const [level,expected] of [[1,'batteringram'],[2,'siegetower']]){
  const {g,p,ring,add}=front(level);
  if(level===1)p.techs=['masonry','bronze','mining'];
  add('swordsman',ring[0]);add('warrior',ring[3]);
  const production=choose(g,p).find(a=>a.type==='produce');assert.equal(production?.item,expected);
  E.applyAction(g,p,production);assert.equal(g.cities.find(x=>x.id===production.city).production.item,expected);
  pass('Stock driver orders effective siege equipment',{level,production:expected});
 }
 {
  const {g,p,c,tile,ring,add}=front();
  const first=add('swordsman',ring[0]),other=add('warrior',tile(26,3)),tower=add('siegetower',tile(28,5));
  const firstOrders=choose(g,p).filter(a=>a.unit!=null);
  assert(firstOrders.some(a=>a.unit===first.id&&a.type==='fortify'));
  assert(firstOrders.some(a=>a.unit===other.id&&a.type==='move'&&a.tile===ring[3].id));
  assert(firstOrders.some(a=>a.unit===tower.id&&a.type==='move'));
  for(const a of firstOrders)E.applyAction(g,p,a);
  assert(cityUnderSiege(g,c));assert.equal(R.dist(g.map.tiles[tower.tile],g.map.tiles[c.tile],g.map),1);
  E.finishTurn(g);assert.equal(c.hp,12);
  const strike=choose(g,p).find(a=>a.type==='attack'&&a.targetCity===c.id);assert(strike);
  E.applyAction(g,p,strike);assert.equal(c.owner,p.id);assert(g.units.some(v=>v.id===strike.unit&&v.tile===c.tile));
  pass('Stock driver positions a tower, closes the last exit, then attacks and captures',{firstOrders:firstOrders.map(a=>[a.type,a.unit,a.tile]),strike:[strike.unit,strike.targetCity],owner:c.owner});
 }
}
console.log('PASS total',checks);
