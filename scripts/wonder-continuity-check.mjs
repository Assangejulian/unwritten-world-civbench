import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {nationalEffects,productionCost} from '../src/rules.mjs';
import {initializeNaturalWonders,placeNaturalWonder} from '../src/natural-wonders.mjs';
import {field} from './imperial-fixture.mjs';
import {prepareSite} from './natural-wonders-fixture.mjs';

for(const item of ['knossos_palace','topkapi_palace','sagrada_familia']){
  const {g,p,home,tile}=field(),site=tile(4,3);
  p.techs=['sailing','gunpowder'];
  if(item!=='sagrada_familia'){site.terrain='coast';site.hill=item==='topkapi_palace';}
  const order={type:'produce',city:home.id,item,tile:site.id};
  assert.throws(()=>E.applyAction(g,p,order));
  const cost=productionCost(g,item,p);
  home.production={item,tile:site.id,cost,progress:cost-1};
  delete g.heritage.placementRules;
  const restored=E.restore(E.serialize(g)),saved=E.serialize(restored);
  const resumed=E.restore(saved),city=resumed.cities.find(c=>c.id===home.id);
  E.applyAction(resumed,resumed.players[0],{type:'produce',city:city.id,item:'builder',queue:true});
  E.finishTurn(resumed,{actions:false});
  assert.equal(resumed.wonders[item]?.tile,site.id);
  assert.equal(city.production?.item,'builder');
  assert(!resumed.heritage.legacyOrders[city.id]);

  const lost=E.restore(saved);lost.map.tiles[site.id].owner=1;
  E.finishTurn(lost,{actions:false});assert(!lost.wonders[item]);
  E.applyAction(restored,restored.players[0],{type:'produce',city:home.id,item:'builder'});
  const restarted=E.restore(E.serialize(restored));
  assert.throws(()=>E.applyAction(restarted,restarted.players[0],order));
}
console.log('PASS Old sites finish across reload and release the queue; lost land and restarted orders get no exemption');

{
  const {g,p,home,tile}=field(),site=tile(4,3);
  g.wonders.louvre={item:'louvre',owner:p.id,city:home.id,tile:site.id,birthGranted:true};
  site.district={item:'louvre',kind:'wonder',city:home.id};home.buildings.push('louvre');
  p.epochWonder={sig:'louvre',national:{},tiles:[]};
  const previous=nationalEffects(p).opinion||0,loaded=E.restore(E.serialize(g));
  assert.equal(loaded.players[0].epochWonder.national.opinion,.2);
  assert(Math.abs(nationalEffects(loaded.players[0]).opinion-previous-.2)<1e-8);
  const saved=E.serialize(loaded);
  assert.equal(E.serialize(E.restore(saved)),saved);
}
console.log('PASS A previously completed Louvre applies the new national effect immediately and reloads idempotently');

{
  const {g,p,q,home,tile}=field(),key='tsingy_de_bemaraha';
  g.settings.naturalWondersEnabled=true;delete g.naturalWonders;initializeNaturalWonders(g);
  home.walls=100;home.buildings.push('walls');
  const defender=E.addUnit(g,q.id,'warrior',tile(5,3).id);
  const site=prepareSite(g,key,tile(7,3));placeNaturalWonder(g,key,site.id);
  p.relations[q.id].status=q.relations[p.id].status='war';E.refreshVisibility(g);
  assert(p.visible.includes(defender.tile)&&!p.explored.includes(site.id));
  assert(q.naturalDiscoveries.includes(key)&&!p.naturalDiscoveries.includes(key));
  const hint=()=>E.legalActions(g,p).find(a=>a.type==='cityAttack'&&a.targetUnit===defender.id).hint;
  const withBonus=hint(),strength=E.unitStrength(g,defender,true,home);
  q.naturalDiscoveries=q.naturalDiscoveries.filter(k=>k!==key);
  assert.deepEqual(hint(),withBonus);
  assert.equal(strength-E.unitStrength(g,defender,true,home),4);
  p.naturalDiscoveries.push(key);
  const barb=E.addUnit(g,-1,'warrior',defender.tile);
  for(const viewer of [null,p.id])
    assert(!E.unitCombatProfile(g,barb,true,home,{viewer}).modifiers.some(m=>m.key==='natural'));
}
console.log('PASS City-fire hints do not reveal hidden landmarks; discoveries still matter in combat and never buff barbarians');
