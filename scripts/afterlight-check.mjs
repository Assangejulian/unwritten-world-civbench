import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {NativeDriverPool} from '../src/driver-pool.mjs';
import {field} from './imperial-fixture.mjs';
import {soundForEvent,TURN_LAUNCH_SECONDS} from '../web/unit-sounds.js';
import {CIVS,TECHS,UNITS,CIVICS,researchUnlocks,NUCLEAR_FLIGHT_SECONDS} from '../src/rules.mjs';
import {battlefield,see} from './air-warfare-check.mjs';
import {RealtimeSimulation,migrateRealtime} from '../src/realtime.mjs';
import {nuclearFootprint} from '../src/air-warfare.mjs';
import {sceneCues,selectionCue,CUES} from '../web/soundscape.js';

const game=E.createGame({players:2,seed:'AFTERLIGHT-CIVICS',size:'small'});
for(const p of game.players){
  assert.deepEqual(p.civics,['code']);assert.equal(p.civic,null);
  const options=E.legalActions(game,p).filter(a=>a.type==='civic');
  assert(options.length&&options.every(a=>a.item!=='code'&&CIVICS[a.item]));
}
for(const [tech,keys] of [['nuclearfission',['manhattan','atomicbomb']],['fusion',['ivy','hydrogenbomb']]]){
  const rewards=researchUnlocks(tech);
  for(const item of keys)assert(rewards.some(u=>u.k==='project'&&u.id===item));
}
for(const type of Object.keys(UNITS))assert(CUES[selectionCue({type})],type);
console.log('PASS code of laws, next civic, research tree and selection samples');
{
  const {g,p,q,home,other,tile}=field();
  for(const [player,city,t] of [[p,home,tile(4,3)],[q,other,tile(29,3)]]){
    player.techs=Object.keys(TECHS);player.spaceStage=0;
    Object.assign(t,{owner:player.id,territoryCity:city.id,district:{kind:'district',item:'spaceport',city:city.id}});
    city.buildings.push('spaceport');city.districts.push({item:'spaceport',tile:t.id});
  }
  E.refreshVisibility(g);
  for(const item of ['satellite','moon']){
    for(const [player,city] of [[q,other],[p,home]]){
      const before=E.snapshot(g,p.id).worldFirsts;
      E.applyAction(g,player,{type:'produce',city:city.id,item});
      assert.equal(city.production.item,item);
      city.production.progress=E.orderCost(g,city);
      E.finishTurn(g,{actions:false});
      assert.equal(player.spaceStage,item==='moon'?2:1);
      assert.equal(g.worldFirsts.length,before.length+Number(player===q));
      assert.deepEqual(E.snapshot(g,p.id).worldFirsts,g.worldFirsts);
    }
  }
  assert.deepEqual(g.worldFirsts,['satellite','moon']);
  const copy=E.restore(E.serialize(g));
  assert.deepEqual(copy.worldFirsts,g.worldFirsts);
  delete copy.worldFirsts;
  assert.deepEqual(E.restore(E.serialize(copy)).worldFirsts,g.worldFirsts);
  copy.worldFirsts=['moon','moon'];assert.throws(()=>E.restore(E.serialize(copy)),/milestones/);
  console.log('PASS world-first flight, second nation, moon landing and save migration');
}

{
  const {g,p,home}=battlefield();
  function complete(item){
    assert(E.buildable(g,p,home,item),item);
    E.applyAction(g,p,{type:'produce',city:home.id,item});
    home.production.progress=E.orderCost(g,home)-1;
    E.finishTurn(g,{actions:false});
    assert.notEqual(home.production?.item,item);
  }
  for(const k of ['atomicbomb','ivy','hydrogenbomb'])assert(!E.buildable(g,p,home,k),k);
  complete('manhattan');assert(!E.buildable(g,p,home,'manhattan'));
  assert.deepEqual(g.worldFirsts,[]);
  complete('atomicbomb');assert.equal(p.nuclearStockpile,1);
  assert.deepEqual(g.worldFirsts,['atomicbomb']);
  assert.deepEqual(E.snapshot(g,1).worldFirsts,g.worldFirsts);
  p.techs=p.techs.filter(t=>t!=='fusion');assert(!E.buildable(g,p,home,'ivy'));
  p.techs=Object.keys(TECHS);complete('ivy');complete('hydrogenbomb');
  assert.deepEqual(p.nuclearProjects,['manhattan','ivy']);
  assert.equal(p.thermonuclearStockpile,1);
  const restored=E.restore(E.serialize(g));
  assert.deepEqual(restored.players[0].nuclearProjects,['manhattan','ivy']);
  assert.equal(restored.players[0].thermonuclearStockpile,1);
  assert.deepEqual(restored.worldFirsts,['atomicbomb']);
  delete restored.worldFirsts;
  assert.deepEqual(E.restore(E.serialize(restored)).worldFirsts,['atomicbomb']);
  p.thermonuclearStockpile=4;assert.throws(()=>E.restore(E.serialize(g)),/stockpile/);
  console.log('PASS real production, national gates, inventories and save validation');
}
function arsenal(){
  const b=battlefield(),{g,p,tile,home,enemy}=b;
  const silo=tile(11,15);silo.owner=0;silo.district={item:'missilesilo',city:home.id};
  home.buildings.push('missilesilo');home.districts.push({item:'missilesilo',tile:silo.id});
  p.nuclearProjects=['manhattan','ivy'];p.thermonuclearStockpile=1;p.nuclearStockpile=1;
  see(g);
  return {...b,order:{type:'nuke',item:'hydrogenbomb',city:home.id,tile:enemy.tile}};
}
{
  assert.equal(TURN_LAUNCH_SECONDS,NUCLEAR_FLIGHT_SECONDS);
  const {g,p,order,home,tile}=arsenal(),silo=tile(11,15),edge=tile(35,15),outside=tile(36,15);
  for(const t of [edge,outside])E.addUnit(g,1,'warrior',t.id);
  see(g);
  const targets=()=>E.nuclearTargets(g,p,home).map(a=>a.tile);
  assert(targets().includes(edge.id)); // The city center is 25 hexes away.
  assert(!targets().includes(outside.id));
  assert.throws(()=>E.applyAction(g,p,{...order,tile:outside.id}));
  silo.pillaged=true;
  assert.deepEqual(targets(),[]);
  assert.throws(()=>E.applyAction(g,p,order));
  silo.pillaged=false;silo.district.city++;
  assert.deepEqual(targets(),[]);
  assert.equal(p.thermonuclearStockpile,1);
  console.log('PASS silo radius, district ownership, damage and inventory');
}
{
  const {g,p,enemy,order,home,tile}=arsenal();
  const targets=E.nuclearTargets(g,p,home).filter(a=>a.tile===enemy.tile);
  assert.deepEqual(targets.map(a=>a.hint.footprint.length),[19,37]);
  assert.equal(nuclearFootprint(g,tile(0,15).id,'hydrogenbomb').length,37);
  assert.equal(nuclearFootprint(g,tile(0,0).id,'hydrogenbomb').length,22);
  const neutral=E.addUnit(g,2,'warrior',tile(21,16).id);
  assert.throws(()=>E.applyAction(g,p,order),/未交战/);assert.equal(p.thermonuclearStockpile,1);
  g.units=g.units.filter(u=>u.id!==neutral.id);
  const inside=E.addUnit(g,1,'infantry',tile(19,17).id);
  const edge=E.addUnit(g,1,'infantry',tile(20,17).id);
  const safe=E.addUnit(g,1,'infantry',tile(21,17).id);see(g);
  assert.throws(()=>E.applyAction(g,p,{...order,item:'invalid'}));
  E.applyAction(g,p,order);
  assert.equal(p.nuclearStockpile,1);assert.equal(p.thermonuclearStockpile,0);
  assert(!g.units.includes(inside));assert.equal(edge.hp,5);assert.equal(safe.hp,100);
  assert.equal(enemy.population,3);assert.equal(enemy.walls,0);
  const shot=E.snapshot(g).visuals.events.find(e=>e.kind==='nuke');
  assert.equal(shot.item,'hydrogenbomb');
  const world={...g,realtime:null},r={width:640,height:360,screen:()=>({x:320,y:180})};
  const cues=sceneCues(world,{},r,[shot],[]);
  assert.deepEqual(cues.map(c=>c.id),['alert-launch','alert-fusion']);
  assert.equal(cues[1].delay,5.6);
  assert.equal(shot.actor.tile,home.districts.find(d=>d.item==='missilesilo').tile);
  console.log('PASS wrapped radii, neutral gate, outer band, independent spend and turn cue order');
}
{
  const {g,p,enemy,order,home,tile}=arsenal(),sim=new RealtimeSimulation(g);
  assert(sim.start(p,order));
  assert.equal(p.thermonuclearStockpile,0);assert.equal(p.nuclearStockpile,1);
  const copy=E.restore(E.serialize(g));migrateRealtime(copy);
  const replay=new RealtimeSimulation(copy);replay.advance(3.2);
  assert.equal(copy.cities.find(c=>c.id===enemy.id).population,12);
  replay.advance(2.6);
  assert.equal(copy.cities.find(c=>c.id===enemy.id).population,3);
  assert.equal(copy.players[0].nuclearStockpile,1);replay.dispose();
  E.addUnit(g,2,'warrior',tile(21,16).id);sim.advance(5.8);
  assert.equal(p.thermonuclearStockpile,1);assert.equal(p.nuclearStockpile,1);
  assert.equal(enemy.population,12);assert(!home.activity);sim.dispose();
  console.log('PASS real-time reservation, restoration and correct refund when a neutral enters');
}

{
  const {g,p,home,tile}=field(),farm=tile(4,3);
  farm.owner=p.id;farm.territoryCity=home.id;
  const builder=E.addUnit(g,p.id,'builder',farm.id);builder.charges=1;
  E.applyAction(g,p,{type:'improve',unit:builder.id,item:'farm'});
  assert(!g.units.includes(builder));
  const sound=()=>E.snapshot(g,p.id).visuals.events.map(soundForEvent);
  assert(sound().includes('gear-hoe'));assert(sound().includes('city-found'));
  for(const [item,expected] of [['monument','city-building'],['warrior','city-recruit']]){
    E.applyAction(g,p,{type:'produce',city:home.id,item});
    home.production.progress=E.orderCost(g,home)-1;E.finishTurn(g,{actions:false});
    assert(sound().includes(expected),expected);
  }
  console.log('PASS founded city, last builder charge, building and unit completion in projected gameplay');
}
{
  const pool=new NativeDriverPool();
  try{
    for(const civ of CIVS){
      const {g,p}=arsenal();p.driver.file=civ.file;p.nuclearStockpile=0;
      const obs=E.observation(g,p);obs.legalActions=obs.legalActions.filter(a=>a.type==='nuke');
      const orders=(await pool.execute(p,obs)).orders;
      assert.equal(orders.length,1,civ.file);assert.equal(orders[0].item,'hydrogenbomb');
      const sim=new RealtimeSimulation(g);assert(sim.start(p,orders[0]));assert.equal(p.thermonuclearStockpile,0);sim.dispose();
    }
  }finally{pool.dispose();}
  console.log('PASS all native players spend the selected payload when only fusion is stocked');
}
