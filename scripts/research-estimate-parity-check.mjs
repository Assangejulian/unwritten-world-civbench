import assert from 'node:assert/strict';
import {applyAction, finishTurn, snapshot} from '../src/engine.mjs';
import {CIVICS, TECHS, researchCost} from '../src/rules.mjs';
import {estimateResearch} from '../src/research-estimate.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';

const subjects = [
  {type: 'research', item: 'pottery', civic: false, output: 'science', bank: 'scienceBank', reserve: 'heritageScienceReserve',
    done: 'techs', boosts: 'boosts', catalogue: TECHS, progress: 'researchProgress'},
  {type: 'civic', item: 'craftsmanship', civic: true, output: 'culture', bank: 'cultureBank', reserve: 'heritageCultureReserve',
    done: 'civics', boosts: 'inspirations', catalogue: CIVICS, progress: 'civicProgress'}
];

async function fixture() {
  const runtime = await MatchRuntime.create({seed: 'ETA-PARITY-SETTLEMENT', players: 2, size: 'small', gameSpeed: 'quick',
    barbarians: false, seats: [{seat: 0, kind: 'agent', displayName: 'ETA check'}, {seat: 1, kind: 'inactive'}]});
  const game = runtime.game, player = game.players[0], token = runtime.connectionCard().seats[0].token;
  return {runtime, game, player, token};
}

async function parity(f, assertValues) {
  const ui = snapshot(f.game, 0), player = ui.players[0];
  const research = await f.runtime.observe(f.token, {section: 'research'});
  const summary = await f.runtime.observe(f.token);
  assert.equal(summary.observation_token, research.observation_token);
  for (const subject of subjects) {
    const {type, item, civic, output, catalogue} = subject;
    const api = research.value.techs[0][output];
    assert.deepEqual(summary.value.self[type], api);
    assert.equal(Object.hasOwn(research.value.techs[1], output), false);
    const quote = estimateResearch(ui, player, player[type], civic);
    if (!player[type]) {
      assert.deepEqual(api, {current: null, income: quote.income, needsChoice: true});
      continue;
    }
    assert.equal(quote.spec, catalogue[item]);
    const {progress, cost, remaining, boosted, income, turns} = quote;
    assert.deepEqual(api, {current: item, name: catalogue[item].name, progress, cost, remaining, income, boosted, turns, needsChoice: false});
    assertValues(quote, subject, player);
  }
}

function startResearch({game, player}) {
  for (const {type, item} of subjects) {
    applyAction(game, player, {type, item});
    assert.equal(player[type], item);
  }
}

const founded = await fixture();
founded.player.research = founded.player.civic = null;
await parity(founded);
const founder = founded.game.units.find(u => u.owner === 0 && u.type === 'settler');
applyAction(founded.game, founded.player, {type: 'found', unit: founder.id});
assert.ok(founded.game.cities.some(city => city.owner === 0));
startResearch(founded);
const openingYields = snapshot(founded.game, 0).players[0].yields;
for (const {item, civic, boosts, output, progress} of subjects) {
  const cost = researchCost(founded.game, item, civic, founded.player[boosts].includes(item));
  assert.ok(openingYields[output] > 0);
  founded.player[progress][item] = cost - openingYields[output] * 2.25;
  assert.ok(founded.player[progress][item] >= 0);
}
await parity(founded, q => assert.equal(q.turns, 3));
for (const {output, bank, reserve} of subjects) {
  founded.player[bank] = openingYields[output] * 0.5;
  founded.player[reserve] = openingYields[output] * 0.8;
}
await parity(founded, (q, {bank, reserve}, p) => {
  assert.equal(q.turns, 1);
  assert.equal(p[bank], founded.player[bank] + founded.player[reserve], 'projection must supply the reserve exactly once');
});
finishTurn(founded.game, {actions: false});
for (const {item, done} of subjects) assert.ok(founded.player[done].includes(item), 'forecast must agree with actual settlement');
console.log('PASS late-progress bank and heritage reserve change the authenticated API/browser quote from three cycles to one, then settle');

const zero = await fixture();
startResearch(zero);
for (const {item, civic, boosts, progress, bank, reserve} of subjects) {
  const cost = researchCost(zero.game, item, civic, zero.player[boosts].includes(item));
  zero.player[progress][item] = cost - 8;
  zero.player[bank] = 2;
  zero.player[reserve] = 5;
}
await parity(zero, q => {assert.equal(q.income, 0); assert.equal(q.turns, null);});
finishTurn(zero.game, {actions: false});
for (const {item, civic, boosts, progress, done, reserve} of subjects) {
  assert.ok(!zero.player[done].includes(item));
  assert.equal(zero.player[progress][item], researchCost(zero.game, item, civic, zero.player[boosts].includes(item)) - 1);
  zero.player[reserve] = 2;
}
await parity(zero, q => {assert.equal(q.income, 0); assert.equal(q.turns, 1);});
finishTurn(zero.game, {actions: false});
for (const {item, done, reserve} of subjects) {
  assert.ok(zero.player[done].includes(item));
  assert.equal(zero.player[reserve], 1, 'unspent heritage reserve must survive settlement');
}
console.log('PASS zero-income research remains unknown while underfunded and completes in one cycle when funded');
