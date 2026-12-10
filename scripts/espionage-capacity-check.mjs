import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as E from '../src/engine.mjs';
import {spyActions,spyCapacity} from '../src/espionage.mjs';
import {MAX_CIVILIZATIONS} from '../src/rules.mjs';
import {field} from './imperial-fixture.mjs';

const playerSpies=(g,p)=>g.espionage.agents.filter(s=>s.owner===p.id&&s.status!=='dead');
function advancedSpies(p){p.civics=['diplomacy','ideology','coldwar','exploration'];p.gold=10000;p.manual=true;}
function buildForbiddenCity(g,p,c){
  E.refreshVisibility(g);
  const plot=E.productionOptions(g,p,c,{allSites:true}).find(x=>x.item==='forbidden'&&!x.clearResource&&!x.blocked);assert(plot);
  E.applyAction(g,p,{type:'produce',city:c.id,item:'forbidden',tile:plot.tile});
  c.production.progress=c.production.cost;E.finishTurn(g);assert.equal(g.wonders.forbidden.city,c.id);
}
const hire=(g,p,n)=>{for(let i=0;i<n;i++)E.applyAction(g,p,{type:'recruitSpy'});};

test('the 49th legal spy in a 16-civ world does not invalidate the turn or saved game',()=>{
  const g=E.createGame({players:MAX_CIVILIZATIONS,size:'huge',seed:'SPY-CAPACITY-16',barbarians:false});
  for(const p of g.players){advancedSpies(p);E.foundCity(g,p,g.units.find(u=>u.type==='settler'&&u.owner===p.id));}
  const p=g.players[0];buildForbiddenCity(g,p,g.cities.find(c=>c.owner===p.id));
  assert.deepEqual(g.players.map(p=>spyCapacity(p,g)),[4,...Array(15).fill(3)]);
  for(const p of g.players)hire(g,p,3);
  assert.equal(E.restore(E.serialize(g)).espionage.agents.length,48);
  assert(spyActions(g,p).some(a=>a.type==='recruitSpy'));hire(g,p,1);
  assert.equal(g.espionage.agents.length,49);assert(!spyActions(g,p).some(a=>a.type==='recruitSpy'));
  assert.throws(()=>hire(g,p,1),/间谍名额或金币不足/);
  E.finishTurn(g);
  const loaded=E.restore(E.serialize(g));assert.equal(loaded.espionage.agents.length,49);
  assert.equal(playerSpies(loaded,loaded.players[0]).length,4);
  const malformed=JSON.parse(E.serialize(loaded));
  while(malformed.espionage.agents.length<4*MAX_CIVILIZATIONS+1)malformed.espionage.agents.push({...malformed.espionage.agents[0],id:malformed.espionage.nextId++});
  assert.throws(()=>E.restore(JSON.stringify(malformed)),/Invalid espionage/);
});

test('capturing the capacity wonder does not claw back already hired agents or grant the former owner new slots',()=>{
  const {g,p,q,tile}=field();for(const seat of g.players)advancedSpies(seat);
  const c=E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile(11,4).id));
  buildForbiddenCity(g,p,c);hire(g,p,4);hire(g,q,3);
  E.applyAction(g,p,{type:'tradeDeal',player:q.id,deal:{give:{cities:[c.id]},receive:{gold:100}}});
  E.applyAction(g,q,{type:'acceptCourt',offer:g.court.offers.at(-1).id});
  assert.equal(c.owner,q.id);assert.equal(spyCapacity(p,g),3);assert.equal(spyCapacity(q,g),4);
  assert.equal(playerSpies(g,p).length,4);assert(!spyActions(g,p).some(a=>a.type==='recruitSpy'));
  assert.throws(()=>hire(g,p,1),/间谍名额或金币不足/);hire(g,q,1);
  E.finishTurn(g);const loaded=E.restore(E.serialize(g));
  for(const seat of loaded.players.slice(0,2))assert.equal(playerSpies(loaded,seat).length,4);
});
