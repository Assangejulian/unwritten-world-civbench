import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import * as E from '../src/engine.mjs';
import {GAME_SPEEDS, gamePace, standardRounds, calendarYear, researchCost, productionCost, purchaseCost, cityGrowth, unitMovement} from '../src/rules.mjs';
import {agePeriods} from '../src/ages.mjs';
import {greatPersonCandidate, recruitmentTerms} from '../src/heritage.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';

const results = [];
const reference = E.createGame({players: 2, size: 'small', seed: 'PACE-CHECK', barbarians: false, gameSpeed: 'standard'});
reference.turn = 121;
const nearScaled = (actual, expected, label, rounding = 2) => assert.ok(Math.abs(actual - expected) <= rounding, `${label}: ${actual} vs ${expected}`);
for (const [key, pace] of Object.entries(GAME_SPEEDS)) {
  const game = E.createGame({players: 2, size: 'small', seed: 'PACE-CHECK', barbarians: false, gameSpeed: key});
  assert.equal(game.maxTurns, pace.maxTurns);
  const [first, second, limit, oldLimit] = {
    blitz: [30, 23, 186, 163], online: [40, 35, 340, 325], quick: [48, 44, 445, 433],
    standard: [60, 60, 650, 650], epic: [90, 90, 975, 975], marathon: [180, 180, 1950, 1950]
  }[key];
  const opening = first / 60;
  assert.equal(game.maxTurns, limit);
  assert.equal(game.ages.length, first);
  assert.equal(standardRounds(game, first), 60);
  assert.equal(standardRounds(game, first + second), 120);
  assert.equal(standardRounds(game, first + second + 60 * pace.factor), 180);
  const legacy = E.restore(E.serialize(game));
  delete legacy.settings.openingPace;
  legacy.maxTurns = oldLimit;
  legacy.ages.length = 60 * pace.factor;
  const original = E.restore(E.serialize(legacy));
  assert.equal(original.settings.openingPace, undefined);
  assert.equal(gamePace(original).maxTurns, oldLimit);
  assert.equal(agePeriods(original), 60 * pace.factor);
  assert.equal(productionCost(original, 'settler'), Math.ceil(108 * pace.factor));
  assert.equal(productionCost(game, 'settler'), Math.ceil(108 * opening));
  const city = {owner: 0, population: 3, food: 0}, yields = {netFood: 5, housing: 10};
  const capacity = cityGrowth(reference, city, yields).capacity;
  assert.equal(cityGrowth(game, city, yields).capacity, capacity * opening);
  game.turn = 1 + first;
  assert.equal(cityGrowth(game, city, yields).capacity, capacity * (second / 60));
  game.turn = 1 + first + second;
  assert.equal(calendarYear(game), calendarYear(reference));
  assert.ok(Number.isInteger(game.turn));
  assert.equal(gamePace(game).factor, pace.factor);
  for (const tech of ['mining', 'writing']) nearScaled(researchCost(game, tech), researchCost(reference, tech) * opening, key + '/' + tech);
  nearScaled(researchCost(game, 'currency'), researchCost(reference, 'currency') * second / 60, key + '/classical');
  nearScaled(researchCost(game, 'computers'), researchCost(reference, 'computers') * pace.factor, key + '/late');
  for (const civic of ['code', 'empire']) nearScaled(researchCost(game, civic, true), researchCost(reference, civic, true) * opening, key + '/' + civic);
  for (const item of ['warrior', 'granary', 'campus', 'pyramids', 'satellite']) {
    assert.ok(productionCost(reference, item) > 0, item + ' must be a real production key');
    nearScaled(productionCost(game, item), productionCost(reference, item) * (item === 'satellite' ? pace.factor : opening), key + '/' + item);
  }
  nearScaled(purchaseCost(game, 'warrior'), purchaseCost(reference, 'warrior') * opening, key + '/purchase', 5 * Math.max(1, pace.factor));
  assert.equal(cityGrowth(game, city, yields).capacity, cityGrowth(reference, city, yields).capacity * pace.factor);
  assert.equal(agePeriods(game), Math.round(60 * pace.factor));
  const candidate = greatPersonCandidate(game, 'scientist');
  assert.ok(candidate);
  nearScaled(recruitmentTerms(game, game.players[0], candidate.key).threshold, recruitmentTerms(reference, reference.players[0], candidate.key).threshold * opening, key + '/great-person');
  const unit = game.units.find(unit => unit.owner === 0 && unit.type === 'warrior');
  const originalUnit = reference.units.find(unit => unit.owner === 0 && unit.type === 'warrior');
  assert.equal(unitMovement(unit, game.players[0]), unitMovement(originalUnit, reference.players[0]));
  assert.ok(game.encounters.nextCampTurn - 1 >= Math.max(1, Math.round(18 * opening)));
  assert.ok(game.encounters.nextCampTurn - 1 <= Math.round(30 * opening));
  const restored = E.restore(E.serialize(game));
  assert.equal(restored.settings.gameSpeed, key);
  assert.equal(restored.maxTurns, game.maxTurns);
  results.push({key, factor: pace.factor, defaultRounds: pace.maxTurns, passed: true});
}
// Two cities can train settlers at once. The first completion should update
// the other city's order without changing invested production or charging twice.
{
  const g=E.createGame({players:2,size:'small',seed:'PACE-QUOTES',gameSpeed:'blitz',playMode:'turns',barbarians:false});
  const p=g.players[0];
  const home=E.foundCity(g,p,g.units.find(u=>u.owner===0&&u.type==='settler'));
  const site=g.map.tiles.find(t=>E.canSettle(g,p,t)&&!g.units.some(u=>u.tile===t.id));
  const second=E.foundCity(g,p,E.addUnit(g,p.id,'settler',site.id));
  p.gold=10000;
  home.population=second.population=7;
  home.food=second.food=15;
  const train=c=>E.applyAction(g,p,{type:'produce',city:c.id,item:'settler'});
  const buy=(c,item='settler',type='purchase')=>E.applyAction(g,p,{type,city:c.id,item});
  const quote=(c,item,currency)=>{
    const city=E.snapshot(g,p.id).cities.find(x=>x.id===c.id);
    return (currency?city.purchases:city.options).find(o=>o.item===item&&o.currency===currency);
  };
  assert.equal(p.unitsTrained?.settler,undefined);
  assert.deepEqual(quote(home,'settler').recruitment,{count:0,nextCost:75});
  train(home);train(second);
  home.production.progress=54;
  second.production.progress=4;
  E.finishTurn(g,{actions:false});
  assert.equal(home.population,6);
  assert.equal(p.unitsTrained.settler,1);
  const progress=second.production.progress;
  assert.ok(progress>4);
  assert.equal(second.production.cost,75);  // The completion settled on round 1.
  assert.equal(quote(second,'settler').cost,second.production.cost);
  const gold=quote(home,'settler','gold'),balance=p.gold;
  buy(home);
  assert.equal(p.gold,balance-gold.cost);
  assert.equal(quote(home,'settler','gold').cost,gold.recruitment.nextCost);
  assert.equal(second.production.progress,progress);
  assert.equal(second.production.cost,productionCost(g,'settler',p));
  const roundTrip=E.restore(E.serialize(g));
  assert.equal(roundTrip.players[p.id].unitsTrained.settler,2);
  assert.equal(roundTrip.cities.find(c=>c.id===second.id).production.cost,second.production.cost);
  p.ageEffects={monument:true};
  for(const item of ['settler','builder']){
    const faith=quote(second,item,'faith'),stock=10000,training=productionCost(g,item,p);
    p.faith=0;
    assert.throws(()=>buy(second,item,'recruitFaith'));
    assert.equal(quote(second,item,'faith').cost,faith.cost);
    p.faith=stock;
    buy(second,item,'recruitFaith');
    assert.equal(p.faith,stock-faith.cost);
    assert.equal(quote(second,item,'faith').cost,faith.recruitment.nextCost);
    if(item==='builder')assert.equal(productionCost(g,item,p),training);
  }
  assert.equal(p.unitsTrained.settler,3);
  assert.equal(second.production.cost,productionCost(g,'settler',p));
  assert.equal(p.buildersPurchased,1);
  assert.equal(E.snapshot(g,1).cities.find(c=>c.id===home.id)?.options,undefined);
  console.log('PASS cross-city repricing, earned progress, private previews, gold and faith settlement');
}

const runtime = await MatchRuntime.create({players: 2, size: 'small', seed: 'PACE-ENV', gameSpeed: 'blitz', maxTurns: 200, barbarians: false, seats: [{seat: 0, kind: 'agent', displayName: 'Pace test'}]});
assert.equal(runtime.game.maxTurns, 200);
const card = runtime.connectionCard(), token = card.seats[0].token;
const session = await runtime.session(token);
assert.equal(session.pace.factor, .25);
assert.deepEqual(session.pace.opening, [30, 23]);
assert.equal(session.maxTurns, 200);
const self = runtime.game.players[0];
const foreignTile = runtime.game.map.tiles.find(tile => self.visible.includes(tile.id) && !['ocean', 'coast', 'mountain'].includes(tile.terrain) && !runtime.game.units.some(unit => unit.tile === tile.id));
E.addUnit(runtime.game, 1, 'warrior', foreignTile.id);
E.refreshVisibility(runtime.game);
const observed = await runtime.observe(token);
assert.equal(observed.value.counts.ownUnits, runtime.game.units.filter(unit => unit.owner === 0).length);
assert.ok(observed.value.counts.visibleUnits > observed.value.counts.ownUnits);
const observer = await runtime.observe(card.observerToken);
assert.equal(observer.value.counts.ownUnits, null);
await mkdir(new URL('../output/game-pace-20261027/', import.meta.url), {recursive: true});
await writeFile(new URL('../output/game-pace-20261027/rules.json', import.meta.url), JSON.stringify({passed: true, profiles: results, customRoundLimit: 200, ownershipCounts: true, productionSavesWritten: false}, null, 2));
console.log('PASS six pace profiles, equivalent-age costs, growth, great people, eras, encounters, unchanged movement, save restore, custom score limit and private ownership counts');
