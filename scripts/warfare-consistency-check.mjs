import assert from 'node:assert/strict';
import test from 'node:test';
import * as E from '../src/engine.mjs';
import {cityStateOwner} from '../src/city-states.mjs';
import {FREE_CITY_OWNER} from '../src/free-city-owner.mjs';
import {settleUnitMaintenance,stockCost} from '../src/strategic-stock.mjs';
import {beginWar} from '../src/warfare.mjs';
import {gameRandom} from '../src/world.mjs';
import {field} from './imperial-fixture.mjs';

test('mutiny clears national supply penalties and preserves a loadable world',()=>{
  const {g,p,tile}=field();
  for(let i=0;i<6;i++)E.addUnit(g,p.id,'tank',tile(4+i,5).id);
  p.gold=0;p.unpaidPeriods=3;p.militaryArrears=100;
  settleUnitMaintenance(g,p);
  assert(g.units.every(u=>u.supplyShortage));
  for(let seed=1;seed<1000;seed++){
    if(gameRandom({rngState:seed})<.25){g.rngState=seed;break;}
  }
  E.finishTurn(g,{actions:false});
  const rebels=g.units.filter(u=>u.mutiny);
  assert(rebels.length>0);
  assert(rebels.every(u=>u.owner===-1&&u.supplyShortage===undefined));
  assert(g.units.some(u=>u.owner===p.id&&u.supplyShortage));
  const restored=E.restore(E.serialize(g));
  assert.deepEqual(restored.units,g.units);
});

test('nuclear previews recognize independent enemies and respect fog and neutral cities',()=>{
  const {g,p,other,tile}=field();
  other.owner=FREE_CITY_OWNER;
  const sea=tile(21,4);sea.terrain='coast';
  const carrier=E.addUnit(g,p.id,'nuclearsubmarine',sea.id);
  g.cityStates.states.push({id:1,capturedBy:null,wars:[p.id]});
  const guard=E.addUnit(g,cityStateOwner(1),'warrior',tile(27,3).id);
  p.nuclearStockpile=1;
  p.visible=[other.tile,guard.tile,carrier.tile];
  const preview=()=>E.nuclearTargets(g,p,carrier).find(t=>t.tile===other.tile)?.hint;
  const hit=preview();
  assert.equal(hit.enemyCities,1);
  assert.equal(hit.enemyUnits,1);
  assert.equal(hit.neutral,false);
  p.visible=[other.tile,carrier.tile];
  assert.equal(preview().enemyUnits,0);
  p.visible=[other.tile,guard.tile,carrier.tile];
  other.owner=1;
  const adjacent=E.nuclearTargets(g,p,carrier).find(t=>t.tile===guard.tile);
  assert.equal(adjacent.hint.neutral,true);
  assert.equal(adjacent.hint.enemyCities,0);
});

test('airport mission hints rank only aircraft with a usable resource budget',()=>{
  const {g,p,q,tile,home}=field();
  p.techs=['flight','combustion'];home.population=8;
  beginWar(g,p,q,E.event);
  E.addUnit(g,q.id,'warrior',tile(8,3).id);
  p.visible=g.map.tiles.map(t=>t.id);p.explored=[...p.visible];
  const site=tile(2,3);
  const expectMission=expected=>{
    const options=E.legalActions(g,p).filter(a=>a.type==='produce'&&a.item==='airport'&&a.city===home.id);
    assert(options.length);
    assert(options.every(a=>a.hint.airfield===expected));
    assert.equal(options.some(a=>a.hint.airTargets>0),expected);
  };
  Object.assign(site,{owner:p.id,resource:'oil',improvement:'well'});
  assert(E.playerResources(g,p).oil>0);
  p.strategicStock={oil:50};expectMission(false);
  Object.assign(site,{resource:null,improvement:null});
  p.strategicStock={aluminum:stockCost('bomber')};expectMission(true);
  p.strategicStock.aluminum--;expectMission(false);
  p.techs.push('robotics');
  p.strategicStock.aluminum=stockCost('drone');expectMission(true);
  p.strategicStock.aluminum=0;expectMission(false);
  delete g.settings.strategicStock;
  Object.assign(site,{resource:'aluminum',improvement:'mine'});expectMission(true);
  Object.assign(site,{resource:null,improvement:null});expectMission(false);
  p.techs.push('ai');expectMission(true);
});
