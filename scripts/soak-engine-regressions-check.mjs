import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as E from '../src/engine.mjs';
import * as G from '../src/governors.mjs';
import * as N from '../src/natural-wonders.mjs';
import * as W from '../src/warfare.mjs';
import {GOVERNOR_TITLE_CIVICS,GOVERNORS} from '../src/governor-data.mjs';
import {neighbors} from '../src/world.mjs';
import {initializeCityStates} from '../src/city-states.mjs';
import {field} from './imperial-fixture.mjs';
import {prepareSite} from './natural-wonders-fixture.mjs';

function wonder(f,key,site){
  delete f.g.naturalWonders;f.g.settings.naturalWondersEnabled=true;
  N.initializeNaturalWonders(f.g);prepareSite(f.g,key,site);return N.placeNaturalWonder(f.g,key,site.id);
}

test('route passage still works without paving the landmark; other road plots still work',()=>{
  const f=field(),{g,p,home,other,tile}=f;
  const famous=wonder(f,'eye_of_the_sahara',tile(12,8)),road=neighbors(g.map,famous).find(t=>t.terrain!=='mountain');
  // Legacy non-caravan route, which still shares the periodic infrastructure writer.
  g.routes.push({id:g.nextId++,owner:p.id,from:home.id,to:other.id,remaining:25,path:[home.tile,famous.id,road.id]});
  E.finishTurn(g);assert.equal(g.routes[0].step,1);assert(!famous.road);assert(!famous.roadPillaged);
  E.finishTurn(g);assert(road.road);assert(!famous.road);
  W.connectRoad(g,famous.id,road.id,p.id);assert(!famous.road);
  const loaded=E.restore(E.serialize(g));assert.equal(loaded.map.tiles[famous.id].naturalWonder,'eye_of_the_sahara');assert(!loaded.map.tiles[famous.id].road);
});

test('adjacent engineers never drill a protected mountain but may drill another mountain',()=>{
  const f=field(),{g,p,tile}=f;
  const mountain=wonder(f,'mount_everest',tile(12,8)),origin=neighbors(g.map,mountain)[0];
  Object.assign(origin,{terrain:'grass',owner:p.id});
  for(const n of neighbors(g.map,origin))if(n!==mountain)Object.assign(n,{terrain:'grass',owner:p.id});
  p.techs.push('steel');const engineer=E.addUnit(g,p.id,'militaryengineer',origin.id);
  assert(!W.fieldActions(g,p,engineer).some(a=>a.type==='buildTunnel'));
  assert.throws(()=>W.applyFieldAction(g,p,engineer,'buildTunnel',E.event));
  const regular=neighbors(g.map,origin).find(t=>t!==mountain);
  regular.terrain='mountain';
  W.applyFieldAction(g,p,engineer,'buildTunnel',E.event);
  assert(regular.tunnel&&regular.road);assert(!mountain.road&&!mountain.tunnel);
});

test('V1 transport damage heals precisely; current, unrelated or prohibited state rejects',()=>{
  const f=field(),{g,p,tile}=f;const t=wonder(f,'eye_of_the_sahara',tile(12,8));
  p.explored.push(t.id);E.refreshVisibility(g);assert(p.naturalDiscoveries.includes(t.naturalWonder));
  const base=JSON.parse(E.serialize(g));
  const bad=structuredClone(base);Object.assign(bad.map.tiles[t.id],{road:true,roadPillaged:false});
  assert.throws(()=>E.restore(JSON.stringify(bad)),/Invalid natural wonder state/);
  bad.naturalWonders.version=1;
  const loaded=E.restore(JSON.stringify(bad)),saved=E.serialize(loaded);
  assert(!loaded.map.tiles[t.id].road);assert(loaded.players[0].naturalDiscoveries.includes(t.naturalWonder));
  assert.deepEqual(JSON.parse(E.serialize(E.restore(saved))),JSON.parse(saved));
  for(const addon of [{railroad:true},{tunnel:true},{resource:'wheat'}]){
    const sample=structuredClone(bad);Object.assign(sample.map.tiles[t.id],addon);
    assert.throws(()=>E.restore(JSON.stringify(sample)),/Invalid natural wonder state/);
  }
});

function buildPlaza(g,p,c){
  const quote=E.productionOptions(g,p,c,{allSites:true}).find(row=>row.item==='govplaza'&&!row.blocked&&Number.isInteger(row.tile));assert(quote);
  E.applyAction(g,p,{type:'produce',city:c.id,item:'govplaza',tile:quote.tile});c.production.progress=c.production.cost;
  E.finishTurn(g);assert(c.buildings.includes('govplaza'));return g.map.tiles[quote.tile];
}
const governorCessions=(g,from,to,c)=>{
  E.applyAction(g,from,{type:'tradeDeal',player:to.id,deal:{give:{cities:[c.id]},receive:{gold:100}}});
  E.applyAction(g,to,{type:'acceptCourt',offer:g.court.offers.at(-1).id});
  assert.equal(c.owner,to.id);
};

test('production grants a real title; pillage, cession, recapture, and reload do not retract or duplicate it',()=>{
  const {g,p,q,tile}=field(),c=E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile(11,4).id));
  p.civics=p.civics.filter(x=>!GOVERNOR_TITLE_CIVICS.includes(x));p.governors.earned=[];
  const plot=buildPlaza(g,p,c),rival=G.governorTitles(q);assert.equal(G.governorTitles(p),1);
  E.applyAction(g,p,{type:'appointGovernor',governor:'gov_warlord'});
  plot.pillaged=true;assert.equal(G.governorTitles(p),0);assert.equal(c.districts.find(x=>x.item==='govplaza').tile,plot.id);
  governorCessions(g,p,q,c);assert.equal(G.governorTitles(p),0);assert.equal(G.governorTitles(q),rival);
  assert.equal(G.grantGovernorPlazaTitle(g,q,c),false);
  governorCessions(g,q,p,c);assert.equal(G.grantGovernorPlazaTitle(g,p,c),false);
  const loaded=E.restore(E.serialize(g));assert.deepEqual(loaded.players[0].governors.plazaGrants,[c.id]);assert.equal(G.governorTitles(loaded.players[0]),0);
});

test('V1 captured plaza ledger restores its supported historical owner but still rejects unexplained spending',()=>{
  const {g,p,q,tile}=field(),c=E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile(11,4).id));
  p.civics=p.civics.filter(x=>!GOVERNOR_TITLE_CIVICS.includes(x));p.governors.earned=[];
  buildPlaza(g,p,c);E.applyAction(g,p,{type:'appointGovernor',governor:'gov_warlord'});governorCessions(g,p,q,c);
  const legacy=JSON.parse(E.serialize(g));legacy.events.splice(0);for(const player of legacy.players){player.governors.version=1;delete player.governors.plazaGrants;}
  const restored=E.restore(JSON.stringify(legacy));
  assert.deepEqual(restored.players[0].governors.plazaGrants,[c.id]);assert.deepEqual(restored.players[1].governors.plazaGrants,[]);
  const invalid=JSON.parse(E.serialize(restored));invalid.players[0].governors.roster[GOVERNORS.find(x=>x.key!=='gov_warlord').key]={promotions:[],city:null,establishedAt:0};
  assert.throws(()=>E.restore(JSON.stringify(invalid)),/Overspent governor titles/);
  const duplicate=JSON.parse(E.serialize(restored));duplicate.players[1].governors.plazaGrants.push(c.id);
  assert.throws(()=>E.restore(JSON.stringify(duplicate)),/Invalid governor plaza grants/);
});

test('migration preserves sunk legacy capture spending without creating another plaza credit',()=>{
  const {g,p,q,tile}=field(),c=E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile(11,4).id));
  for(const player of [p,q]){player.civics=player.civics.filter(x=>!GOVERNOR_TITLE_CIVICS.includes(x));player.governors.earned=[];}
  buildPlaza(g,p,c);E.applyAction(g,p,{type:'appointGovernor',governor:'gov_warlord'});governorCessions(g,p,q,c);
  const legacy=JSON.parse(E.serialize(g));
  // Both sides could previously spend against this plaza when it was operational for them.
  legacy.players[1].governors.roster.gov_warlord={promotions:[],city:null,establishedAt:0};
  for(const player of legacy.players){player.governors.version=1;delete player.governors.plazaGrants;}
  const restored=E.restore(JSON.stringify(legacy)),a=restored.players[0],b=restored.players[1];
  assert.deepEqual(a.governors.plazaGrants,[c.id]);assert.deepEqual(b.governors.plazaGrants,[]);
  assert.equal(b.governors.legacyPlazaSpent,1);assert.equal(G.governorTitles(b),0);
  assert(!G.governorActions(restored,b).some(x=>x.type==='appointGovernor'||x.type==='promoteGovernor'));
  // More legacy spending than V1 permitted remains malformed without historical evidence.
  legacy.players[1].governors.roster.gov_agrarian={promotions:[],city:null,establishedAt:0};
  assert.throws(()=>E.restore(JSON.stringify(legacy)),/Overspent governor titles/);
});

test('liberating a city-state clears only pending heritage records for the removed city',()=>{
  const {g,p,home,tile}=field(),center=tile(12,10);
  const state={id:1,name:'Geneva',tile:center.id,type:'science',hp:1,envoys:{},met:[p.id],wars:[],capturedBy:null,levyUntil:0};
  g.cityStates.states.push(state);center.cityState=state.id;initializeCityStates(g);
  const warrior=E.addUnit(g,p.id,'warrior',tile(12,9).id);E.refreshVisibility(g);
  E.applyAction(g,p,{type:'warCityState',state:state.id});
  E.applyAction(g,p,{type:'attackCityState',state:state.id,unit:warrior.id});
  const removed=g.cities.find(c=>c.cityStateOrigin===state.id);assert(removed);
  const other={owner:p.id,city:home.id,type:'builder'};
  g.heritage.pendingGrants=[{...other,city:removed.id},other];
  g.heritage.legacyOrders={[removed.id]:{owner:p.id,item:'pyramids',tile:removed.tile}};
  assert.doesNotThrow(()=>E.restore(E.serialize(g)));
  E.applyAction(g,p,{type:'liberateCityState',state:state.id});
  assert.equal(state.capturedBy,null);assert(!g.cities.some(c=>c.id===removed.id));
  assert.deepEqual(g.heritage.pendingGrants,[other]);
  assert.equal(g.heritage.legacyOrders[removed.id],undefined);
  const once=E.serialize(E.restore(E.serialize(g)));
  assert.equal(E.serialize(E.restore(once)),once);
});
