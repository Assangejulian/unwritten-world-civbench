import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as E from '../src/engine.mjs';
import {spyActions,spyCapacity} from '../src/espionage.mjs';
import {MAX_CIVILIZATIONS} from '../src/rules.mjs';
import {refreshAllEpoch} from '../src/epoch.mjs';
import {field} from './imperial-fixture.mjs';

// These seats deliberately have no leader spy bonus; this fixture tests the literal 48→49 boundary.
const CAPACITY_FIXTURE_LEADERS=['sejong','alexander','taizong','mansa-musa','pericles','elizabeth','ashoka','peter','qin','han-wudi','cleopatra','tokugawa','caesar','augustus','cyrus','darius'];
const playerSpies=(g,p)=>g.espionage.agents.filter(s=>s.owner===p.id&&s.status!=='dead');
function advancedSpies(p){p.civics=['diplomacy','ideology','coldwar','exploration'];p.gold=10000;p.manual=true;}
function buildCapacityWonder(g,p,c,item='forbidden'){
  E.refreshVisibility(g);
  const plot=E.productionOptions(g,p,c,{allSites:true}).find(x=>x.item===item&&!x.clearResource&&!x.blocked);assert(plot);
  E.applyAction(g,p,{type:'produce',city:c.id,item,tile:plot.tile});
  c.production.progress=c.production.cost;E.finishTurn(g);assert.equal(g.wonders[item].city,c.id);
}
const hire=(g,p,n)=>{for(let i=0;i<n;i++)E.applyAction(g,p,{type:'recruitSpy'});};

test('the 49th legal spy in a 16-civ world does not invalidate the turn or saved game',()=>{
  const g=E.createGame({players:MAX_CIVILIZATIONS,size:'huge',seed:'SPY-CAPACITY-16',barbarians:false,leaders:CAPACITY_FIXTURE_LEADERS});
  for(const p of g.players){advancedSpies(p);E.foundCity(g,p,g.units.find(u=>u.type==='settler'&&u.owner===p.id));}
  // Terrain-biased starts do not guarantee a flat site beside the first capital.
  E.refreshVisibility(g);
  const p=g.players.find(seat=>E.productionOptions(g,seat,g.cities.find(c=>c.owner===seat.id),{allSites:true})
    .some(x=>x.item==='forbidden'&&!x.clearResource&&!x.blocked));
  assert(p,'Expected a legal Forbidden City site');
  buildCapacityWonder(g,p,g.cities.find(c=>c.owner===p.id));
  assert.deepEqual(g.players.map(seat=>spyCapacity(seat,g)),g.players.map(seat=>seat===p?4:3));
  for(const p of g.players)hire(g,p,3);
  assert.equal(E.restore(E.serialize(g)).espionage.agents.length,48);
  assert(spyActions(g,p).some(a=>a.type==='recruitSpy'));hire(g,p,1);
  assert.equal(g.espionage.agents.length,49);assert(!spyActions(g,p).some(a=>a.type==='recruitSpy'));
  assert.throws(()=>hire(g,p,1),/间谍名额或金币不足/);
  E.finishTurn(g);
  const loaded=E.restore(E.serialize(g));assert.equal(loaded.espionage.agents.length,49);
  assert.equal(playerSpies(loaded,loaded.players[p.id]).length,4);
});

test('agents survive successive losses of both capacity wonders, including the Wu Zetian bonus',()=>{
  const g=E.createGame({players:MAX_CIVILIZATIONS,size:'huge',seed:'SPY-CAPACITY-16',barbarians:false});
  for(const seat of g.players){
    advancedSpies(seat);
    E.foundCity(g,seat,g.units.find(u=>u.type==='settler'&&u.owner===seat.id));
  }
  const city=g.cities[0],owner=city.owner;
  for(const key of ['forbidden','topkapi_palace'])g.wonders[key]={city:city.id,owner,tile:city.tile,birthGranted:true};
  // Isolate ownership changes. The following test exercises an actual transfer by treaty.
  for(const seat of g.players){
    city.owner=seat.id;refreshAllEpoch(g);
    const cap=5+Number(seat.leaderKey==='wu-zetian');
    assert.equal(spyCapacity(seat,g),cap);
    hire(g,seat,cap);assert.equal(playerSpies(g,seat).length,cap);
    assert(!spyActions(g,seat).some(a=>a.type==='recruitSpy'));
  }
  city.owner=owner;refreshAllEpoch(g);
  const loaded=E.restore(E.serialize(g));assert.equal(loaded.espionage.agents.length,5*MAX_CIVILIZATIONS+1);
  const malformed=JSON.parse(E.serialize(loaded));
  malformed.espionage.agents.push({...malformed.espionage.agents[0],id:malformed.espionage.nextId++});
  assert.throws(()=>E.restore(JSON.stringify(malformed)),/Invalid espionage/);
});

test('capturing the capacity wonder does not claw back already hired agents or grant the former owner new slots',()=>{
  const {g,p,q,tile}=field();for(const seat of g.players)advancedSpies(seat);
  const c=E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile(11,4).id));
  buildCapacityWonder(g,p,c);hire(g,p,4);hire(g,q,3);
  E.applyAction(g,p,{type:'tradeDeal',player:q.id,deal:{give:{cities:[c.id]},receive:{gold:100}}});
  E.applyAction(g,q,{type:'acceptCourt',offer:g.court.offers.at(-1).id});
  assert.equal(c.owner,q.id);assert.equal(spyCapacity(p,g),3);assert.equal(spyCapacity(q,g),4);
  assert.equal(playerSpies(g,p).length,4);assert(!spyActions(g,p).some(a=>a.type==='recruitSpy'));
  assert.throws(()=>hire(g,p,1),/间谍名额或金币不足/);hire(g,q,1);
  E.finishTurn(g);const loaded=E.restore(E.serialize(g));
  for(const seat of loaded.players.slice(0,2))assert.equal(playerSpies(loaded,seat).length,4);
});

test('Wu Zetian, Forbidden City and Topkapi each grant a spy slot through recruitment and save restoration',()=>{
  const {g,p,q,home,tile}=field();
  p.leaderKey='wu-zetian';p.techs=['gunpowder'];
  for(const seat of g.players)advancedSpies(seat);
  const coast=tile(4,3);coast.terrain='coast';
  tile(4,4).hill=true;
  assert.equal(spyCapacity(q,g),3);
  assert.equal(spyCapacity(p,g),4);
  buildCapacityWonder(g,p,home);
  assert.equal(spyCapacity(p,g),5);
  buildCapacityWonder(g,p,home,'topkapi_palace');
  assert.equal(spyCapacity(p,g),6);
  hire(g,p,6);
  assert.throws(()=>hire(g,p,1),/间谍名额或金币不足/);
  const loaded=E.restore(E.serialize(g));
  assert.equal(spyCapacity(loaded.players[0],loaded),6);
  assert.equal(playerSpies(loaded,loaded.players[0]).length,6);
});
