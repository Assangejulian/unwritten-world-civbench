// ECLIPSE test bench | Devin (Cognition) / GPT-6.3 Astra XHigh Thinking
// Runs a fresh in-memory game. No server, import, save, or driver replacement.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {createGame, observation, score} from '../../../../../src/engine.mjs';
import {UNITS} from '../../../../../src/rules.mjs';
import {GameSimulation} from '../../../../../src/turns.mjs';
import {driverEnv, runProcess} from '../../../../../src/drivers.mjs';
import {NativeDriverPool} from '../../../../../src/driver-pool.mjs';

const [seed='ECLIPSE-01', seatArg='1', mapType='pangaea', gameSpeed='blitz',
  limit='650', count='2', mode='all'] = process.argv.slice(2);
const seat = Number(seatArg);
const options = {seed, players:Number(count), size:'small', mapType, gameSpeed,
  playMode:'turns', nativeTurns:true, autosaveEnabled:false, barbarians:true};
if (mode === 'war') {
  options.victories = ['domination','score'];
  options.strategies = Array(options.players).fill('domination');
}
const g = createGame(options);
assert.ok(g.players[seat] && g.settings.nativeTurns && !g.settings.autosaveEnabled);
const name = 'GPT63_ASTRA_ECLIPSE';
const binary = fileURLToPath(new URL(`../bin/${name}${process.platform === 'win32' ? '.exe' : ''}`, import.meta.url));
g.players[seat].driver.file = `user_test_${name}.cpp`;
const pool = new NativeDriverPool({traceDir:null});
const bot = spawn(binary, [], {windowsHide:true, stdio:['pipe','pipe','inherit'],
  env:driverEnv({CIV_DRIVER_STREAM:'1'})});
const lines = createInterface({input:bot.stdout});
let calls = 0, maxMs = 0, orders = 0, attacks = 0, cityHits = 0, captures = 0;
const errors = [], stale = [], first = new Map();
async function execute(p, obs) {
  if (p.id !== seat) return pool.execute(p, obs);
  const input = JSON.stringify(obs) + '\n';
  const start = performance.now();
  const next = once(lines, 'line', {signal:AbortSignal.timeout(2000)});
  bot.stdin.write(input);
  const [line] = await next;
  const ms = Math.ceil(performance.now() - start);
  maxMs = Math.max(maxMs, ms);
  const result = JSON.parse(line);
  assert.ok(Array.isArray(result.orders) && result.orders.length <= 128);
  assert.ok(Buffer.byteLength(line) <= 256 * 1024 && Buffer.byteLength(JSON.stringify(result.memory)) <= 32768);
  if (!calls) {
    const single = await runProcess(binary, [], {input,timeout:2000,minimalEnv:true});
    assert.equal(single.code, 0, single.stderr);
    assert.deepEqual(JSON.parse(single.stdout), result);
  }
  ++calls;
  orders += result.orders.length;
  return {...result, ms, stderr:''};
}
const sim = new GameSimulation(g, {execute, observationIsolated:true, prepareObservation:observation,
  onRejected:r => (r.stage === 'stale' ? stale : errors).push([g.turn,r.owner,r.type,r.code ?? r.reason])});
const command = sim.command.bind(sim);
sim.command = (p, a) => {
  const target = p.id !== seat ? null : a.type === 'attack' && a.targetCity != null ?
    g.cities.find(c=>c.id===a.targetCity) : a.type === 'move' ? g.cities.find(c=>c.tile===a.tile) : null;
  const before = target?.owner;
  const out = command(p, a);
  if (p.id === seat) {
    if (a.type === 'attack' || a.type === 'cityAttack') attacks++;
    if (a.type === 'attack' && a.targetCity != null) cityHits++;
    if (target && before !== seat && target.owner === seat) captures++;
    if (['produce','war','found','research','civic'].includes(a.type)) {
      const key = `${a.type}:${a.city ?? ''}:${a.item ?? a.player ?? a.unit}`;
      if (!first.has(key)) first.set(key, g.turn);
    }
  }
  return out;
};
const status = p => {
  const cities = g.cities.filter(c=>c.owner===p.id);
  return {id:p.id, score:score(g,p), cities:cities.length, pop:cities.reduce((n,c)=>n+c.population,0),
    tech:p.techs.length, civics:p.civics.length, gold:Math.floor(p.gold),
    army:g.units.filter(u=>u.owner===p.id && !UNITS[u.type].civilian).length,
    dip:p.diplomaticPoints, space:p.spaceStage, war:Object.values(p.relations).some(r=>r.status==='war')};
};
try {
  console.log(JSON.stringify({options,seat,drivers:g.players.map(p=>[p.leaderKey,p.driver.file])}));
  while (!g.winner && g.turn <= Number(limit)) {
    await sim.stepNativeRound();
    for (const p of g.players) assert.equal(p.driver.failures, 0,
      `${p.driver.file} at turn ${g.turn}: ${p.driver.message} (Eclipse peak ${maxMs} ms)`);
    if ((g.turn-1) % 40 === 0) console.log(g.turn-1, JSON.stringify(g.players.map(status)));
  }
  console.log(JSON.stringify({seed,seat,round:g.turn-1,winner:g.winner,players:g.players.map(status),
    calls,orders,maxMs,attacks,cityHits,captures,rejected:errors.filter(r=>r[1]===seat).length,
    stale:stale.filter(r=>r[1]===seat).length,examples:errors.filter(r=>r[1]===seat).slice(0,5)}));
  if (process.env.ECLIPSE_DETAIL) {
    console.log(Array.from(first, ([key,t])=>`${t}:${key}`).join(' '));
    console.log(g.players[seat].techs, g.players[seat].civics);
  }
} finally {
  bot.stdin.end();
  lines.close();
  pool.dispose();
  sim.dispose();
}
