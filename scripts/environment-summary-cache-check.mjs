import assert from 'node:assert/strict';
import {MatchRuntime} from '../src/environment/match.mjs';
import {readSection} from '../src/environment/projection.mjs';

const match = await MatchRuntime.create({seed: 'SUMMARY-CACHE-PARITY', profile: 'benchmark', players: 2, size: 'small',
  barbarians: false, seats: [{seat: 0, kind: 'agent', displayName: 'Seat zero'}, {seat: 1, kind: 'agent', displayName: 'Seat one'}]});
const {hostToken, observerToken, seats} = match.connectionCard();
let seat0 = seats[0].token;
const seat1 = seats[1].token;

async function verifySource(token, query = {}) {
  const first = await match.observe(token, query);
  const sameObservation = {...query, observation_token: first.observation_token};
  const repeated = await match.observe(token, sameObservation);
  const hot = await match.observe(token, sameObservation);
  const full = await match.observe(token, {...sameObservation, section: 'full'});
  assert.deepEqual(repeated, first);
  assert.deepEqual(hot, first);
  assert.equal(first.observation_token, full.observation_token);
  const expected = readSection(full.value, 'summary', query.cursor || 0, query.limit || 12);
  for (const key of Object.keys(expected)) assert.deepEqual(first[key], expected[key]);
  return first;
}

const own = await verifySource(seat0, {limit: 1});
const secondPage = await verifySource(seat0, {limit: 1, cursor: own.value.tasksPage.next, observation_token: own.observation_token});
assert.notEqual(secondPage.value.tasks[0].id, own.value.tasks[0].id);
const canonicalOwn = structuredClone(own);
const continuation = {limit: 1, observation_token: own.observation_token};
const hotOwn = await match.observe(seat0, continuation);
hotOwn.value.tasks[0].title = 'mutated response';
hotOwn.value.controllers[0].displayName = 'mutated response';
assert.deepEqual(await match.observe(seat0, continuation), canonicalOwn);
console.log('PASS explicit-observation summary pages match bare and full projections, with detached cached results');

const other = await verifySource(seat1);
const observer = await verifySource(observerToken);
const sameView = await verifySource(observerToken, {view: 0, limit: 1});
assert.equal(sameView.observation_token, canonicalOwn.observation_token);
assert.notEqual(other.observation_token, canonicalOwn.observation_token);
assert.notEqual(observer.observation_token, other.observation_token);
assert.deepEqual(canonicalOwn.value.controllers[1], {seat: 1, known: false});
assert.equal(observer.value.controllers[1].displayName, 'Seat one');
assert.equal(other.value.controllers[1].displayName, 'Seat one');
assert.equal(observer.value.seed, null);
await assert.rejects(match.observe(seat0, {view: 1}), {code: 'forbidden'});
await assert.rejects(match.observe('not-a-grant'), {code: 'unauthorized'});
console.log('PASS per-view authorization and benchmark visibility, including cache eviction and reacquisition');

const warm = await verifySource(seat0);
const revision = match.actionRevision;
await match.read(() => {match.game.players[0].gold += 7;});
assert.equal(match.actionRevision, revision, 'a projection input can change without an action revision');
await assert.rejects(match.observe(seat0, {observation_token: warm.observation_token}), {code: 'stale_observation'});
const changed = await verifySource(seat0);
assert.equal(changed.value.self.gold, warm.value.self.gold + 7);
assert.notEqual(changed.observation_token, warm.observation_token);
const move = {type: 'research', item: 'mining'};
await assert.rejects(match.act(seat0, {observation_token: warm.observation_token, action: move}), {code: 'stale_observation'});
const action = await match.act(seat0, {observation_token: changed.observation_token, action: move});
assert.equal(action.status, 'applied');
assert.equal((await verifySource(seat0)).observation_token, action.next_observation_token);
console.log('PASS exact snapshot witness notices unversioned state changes; stale reads and actions remain rejected');

const beforeContact = await verifySource(seat0);
await match.read(() => {match.game.players[0].met.push(1);});
assert.deepEqual(beforeContact.value.controllers[1], {seat: 1, known: false});
const afterContact = await verifySource(seat0);
assert.equal(afterContact.value.controllers[1].displayName, 'Seat one');
assert.notEqual(afterContact.observation_token, beforeContact.observation_token);
const pass = await match.endTurn(seat0, {observation_token: afterContact.observation_token, force: true});
assert.equal(pass.status, 'applied');
assert.equal((await verifySource(seat0)).value.activePlayer, 1);
console.log('PASS contacts and active-seat transitions are reflected on the next summary');

const seat0Replacement = await match.reassign(hostToken, 0, {kind: 'agent', displayName: 'Reassigned', agentId: 'replacement'});
await assert.rejects(match.observe(seat0), {code: 'stale_controller'});
seat0 = seat0Replacement.token;
const reassigned = await verifySource(seat0);
assert.equal(reassigned.value.controllers[0].displayName, 'Reassigned');
const {save} = await match.hostSave(hostToken);
save.players[0].gold += 19;
await match.hostLoad(hostToken, save);
seat0 = match.connectionCard().seats[0].token;
const loaded = await verifySource(seat0);
assert.notEqual(loaded.world_epoch, reassigned.world_epoch);
assert.equal(loaded.value.self.gold, reassigned.value.self.gold + 19);
assert.notEqual(loaded.observation_token, reassigned.observation_token);
console.log('PASS seat reassignment and actual save reload cannot reuse a stale summary');
