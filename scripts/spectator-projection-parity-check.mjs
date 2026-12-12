// Isolated MatchRuntime observer, not the separate local desktop StateTransport.
// Use --bench for paired timings. No network, external models or save files.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {applyAction, finishTurn} from '../src/engine.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {observationToken, projectSeat} from '../src/environment/projection.mjs';

// Before the optimization every object was independently sorted and rebuilt.
function reference(value) {
  if (Array.isArray(value)) return value.map(reference);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, reference(value[key])]));
}
const oldToken = value => 'ot1_' + createHash('sha256').update(JSON.stringify(reference(value))).digest('hex');

const proto = Object.create({inherited: 'ignored'});
proto.a = 'own';
proto.toJSON = function () { return [this.a, this.inherited, Object.keys(this)]; };
const mixed = [
  {z: 1, a: 0}, {z: 2, a: null}, {a: 3, z: 4}, {a: 3, x: 4}, {a: undefined}, {}, null,
  [[{b: [1, 2], a: 1}, {b: [3, 4], a: 2}], , [[], -0, Infinity, '雪山']],
  {'10': 1, '2': 2, '01': 3}, proto, JSON.parse('{"__proto__":{"x":1},"constructor":null}'),
  Object.assign(Object.create(null), {y: 2, x: 1})
];
assert.equal(observationToken(mixed), oldToken(mixed));
assert.equal(observationToken([{a: 1, b: 2}]), observationToken([{b: 2, a: 1}]));
assert.notEqual(observationToken([{a: null}]), observationToken([{}]));

const runtime = await MatchRuntime.create({
  profile: 'benchmark', seed: 'SPECTATOR-PARITY-ASTRA63', players: 8, size: 'standard', barbarians: false,
  seats: [{seat: 0, kind: 'agent', displayName: 'Projection'}], execute: async () => ({orders: []})
});
const g = runtime.game;
const oldObserver = () => runtime.read(() => {
  const session = {...runtime.simulation.state(-1), canAct: false};
  const projected = projectSeat(g, -1, {profile: runtime.profile, session});
  return {projected, token: oldToken(projected)};
});
async function checked(view) {
  const {token, projected} = await runtime.projection(view);
  assert.equal(token, oldToken(projected));
  assert.equal(projected.seed, null);
  assert.equal(projected.environment.seat, view);
  return {projected, token};
}
try {
  for (const p of g.players) {
    const settler = g.units.find(u => u.type === 'settler' && u.owner === p.id);
    applyAction(g, p, {type: 'found', unit: settler.id});
  }
  const initial = runtime.gameplayHash();
  const full = await checked(-1), first = await checked(0), second = await checked(1);
  assert.notEqual(first.token, second.token);
  const hidden = g.map.tiles.find(t => t.hill === false && t.terrain === 'grass' && t.owner == null && first.projected.map.tiles[t.id].hidden);
  assert(hidden);
  // Same revision, same shape, different value. Only the observer sees it.
  hidden.hill = true;
  assert.notEqual((await checked(-1)).token, full.token);
  assert.equal((await checked(0)).token, first.token);
  hidden.hill = false;
  assert.equal((await checked(-1)).token, full.token);
  assert.equal(runtime.gameplayHash(), initial);
  finishTurn(g);
  for (const view of [1, -1, 0]) await checked(view);
  const previous = await oldObserver(), current = await checked(-1);
  assert(Buffer.from(JSON.stringify(previous)).equals(Buffer.from(JSON.stringify(current))));
  console.log('PASS mixed records, fog, unversioned change, turn and exact observer bytes');

  if (process.argv.includes('--bench')) {
    const timings = [[], []], runs = [oldObserver, () => runtime.projection(-1)];
    for (let i = 0; i < 28; i++) {
      for (const index of i % 2 ? [1, 0] : [0, 1]) {
        const start = performance.now();
        const result = await runs[index]();
        const elapsed = performance.now() - start;
        assert.equal(result.token, current.token);
        if (i >= 4) timings[index].push(elapsed);
      }
    }
    const median = times => {
      times.sort((a, b) => a - b);
      const middle = times.length / 2;
      return (times[middle - 1] + times[middle]) / 2;
    };
    console.log({tiles: g.map.tiles.length, pairs: timings[0].length,
      beforeMs: median(timings[0]), afterMs: median(timings[1])});
  }
} finally {
  await runtime.closeWhen(() => {});
}
