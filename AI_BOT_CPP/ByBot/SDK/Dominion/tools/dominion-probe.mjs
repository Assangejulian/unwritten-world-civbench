import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGame, observation, applyOrders} from '../../../../../src/engine.mjs';
import {runProcess, ROOT} from '../../../../../src/drivers.mjs';

const binary = path.join(ROOT, 'AI_BOT_CPP', 'ByBot/SDK/Dominion/bin', 'GROK_XHIGH_DOMINION.exe');
const rounds = Number(process.argv[2] || 1);
if (process.argv.includes('--stream')) {
  const {spawn} = await import('node:child_process');
  const {once} = await import('node:events');
  const {createInterface} = await import('node:readline');
  const {GameSimulation} = await import('../../../../../src/turns.mjs');
  const {NativeDriverPool} = await import('../../../../../src/driver-pool.mjs');
  const {driverEnv} = await import('../../../../../src/drivers.mjs');
  const g = createGame({players: 4, size: 'small', seed: 'DOMINION-STREAM', mapType: 'pangaea', gameSpeed: process.argv.includes('--blitz') ? 'blitz' : 'standard', playMode: 'turns', nativeTurns: true, autosaveEnabled: false, barbarians: true});
  const seat = g.players[1];
  const bot = spawn(binary, [], {windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'], env: driverEnv({CIV_DRIVER_STREAM: '1'})});
  const lines = createInterface({input: bot.stdout});
  const pool = new NativeDriverPool();
  let maxMs = 0, calls = 0;
  const rejected = [];
  const sim = new GameSimulation(g, {
    execute: async (p, obs) => {
      if (p.id !== seat.id) return pool.execute(p, obs);
      const started = performance.now();
      const next = once(lines, 'line', {signal: AbortSignal.timeout(2500)});
      bot.stdin.write(JSON.stringify(obs) + '\n');
      const [line] = await next;
      maxMs = Math.max(maxMs, Math.round(performance.now() - started));
      calls++;
      const response = JSON.parse(line);
      assert.ok(response.orders.length <= 128);
      return response;
    },
    onRejected: entry => rejected.push(entry.stage + ':' + entry.type)
  });
  try { for (let n = 0; n < rounds && !g.winner; n++) await sim.stepNativeRound(); }
  finally { sim.dispose(); pool.dispose(); bot.kill(); }
  console.log(JSON.stringify({mode: 'stream', turn: g.turn, calls, maxMs, cities: g.cities.filter(c => c.owner === seat.id).length, techs: seat.techs.length, units: g.units.filter(u => u.owner === seat.id).length, rejected: rejected.length, sample: rejected.slice(0, 6)}));
  process.exit(0);
}
if (process.argv.includes('--once')) {
  const g = createGame({players: 2, size: 'small', seed: 'DOMINION-ONCE', playMode: 'turns', autosaveEnabled: false});
  const obs = JSON.stringify(observation(g, g.players[1]));
  const started = performance.now();
  const result = await runProcess(binary, [], {input: obs + '\n', timeout: 4000, minimalEnv: true});
  console.log(JSON.stringify({spawnMs: Math.round(performance.now() - started), driverMs: result.ms, bytes: obs.length, code: result.code, stderr: result.stderr.slice(0, 300)}));
  process.exit(result.code || 0);
}

async function ask(obs) {
  const result = await runProcess(binary, [], {input: JSON.stringify(obs) + '\n', timeout: 2000, minimalEnv: true});
  if (result.code !== 0) throw new Error(result.stderr || `exit ${result.code}`);
  const line = result.stdout.trim();
  const response = JSON.parse(line);
  assert.ok(Array.isArray(response.orders) && response.orders.length <= 128, 'orders');
  assert.ok(Buffer.byteLength(JSON.stringify(response.memory ?? null)) <= 32768, 'memory');
  return {...response, ms: result.ms, bytes: Buffer.byteLength(line)};
}

for (let i = 0; i < 4; i++) {
  const g = createGame({players: 2, size: 'small', seed: 'DOMINION-OPEN-' + i, playMode: 'turns', autosaveEnabled: false, barbarians: false});
  const p = g.players[1];
  const obs = observation(g, p);
  const a = await ask(obs), b = await ask(obs);
  assert.deepEqual(a.orders, b.orders, 'deterministic');
  assert.ok(a.ms < 2000, 'deadline');
  assert.ok(a.orders.some(x => x.type === 'found'), 'must found');
  applyOrders(g, p, a.orders);
  assert.ok(g.cities.some(c => c.owner === p.id), 'city exists');
  console.log('OPEN', i, 'ms', a.ms, 'orders', a.orders.map(x => x.type + (x.item ? ':' + x.item : '')).join(','));
}

if (rounds > 1 && process.argv.includes('--normal')) {
  const {GameSimulation} = await import('../../../../../src/turns.mjs');
  const {NativeDriverPool} = await import('../../../../../src/driver-pool.mjs');
  const g = createGame({players: 4, size: 'small', seed: 'DOMINION-NORMAL', mapType: 'pangaea', gameSpeed: 'standard', playMode: 'turns', nativeTurns: true, barbarians: true, autosaveEnabled: false});
  const seat = g.players[1];
  const pool = new NativeDriverPool();
  const rejected = [];
  let maxMs = 0;
  const sim = new GameSimulation(g, {
    execute: async (p, obs) => {
      if (p.id !== seat.id) { const response = await pool.execute(p, obs); return response; }
      const response = await ask(obs); maxMs = Math.max(maxMs, response.ms); return response;
    },
    onRejected: entry => rejected.push(entry.stage + ':' + entry.type)
  });
  try { for (let n = 0; n < rounds && !g.winner; n++) await sim.stepNativeRound(); }
  finally { sim.dispose(); pool.dispose(); }
  console.log('NORMAL', JSON.stringify({turn: g.turn, cities: g.cities.filter(c => c.owner === seat.id).length, techs: seat.techs.length, civics: seat.civics.length, units: g.units.filter(u => u.owner === seat.id).length, gold: Math.round(seat.gold), maxMs, rejected: rejected.length, sample: rejected.slice(0, 8)}));
}

if (rounds > 1) {
  const {GameSimulation} = await import('../../../../../src/turns.mjs');
  const {NativeDriverPool} = await import('../../../../../src/driver-pool.mjs');
  const g = createGame({players: 4, size: 'small', seed: 'DOMINION-SOAK', playMode: 'turns', nativeTurns: true, barbarians: true, autosaveEnabled: false});
  const seat = g.players[1];
  const pool = new NativeDriverPool();
  const rejected = [];
  let calls = 0, maxMs = 0;
  const sim = new GameSimulation(g, {
    execute: async (p, obs) => {
      if (p.id !== seat.id) return pool.execute(p, obs);
      calls++;
      const response = await ask(obs);
      maxMs = Math.max(maxMs, response.ms);
      return response;
    },
    onRejected: entry => rejected.push(entry.stage + ':' + entry.type)
  });
  try {
    for (let n = 0; n < rounds && !g.winner; n++) await sim.stepNativeRound();
  } finally { sim.dispose(); pool.dispose(); }
  const cities = g.cities.filter(c => c.owner === seat.id).length;
    console.log('TECHS', seat.techs.join(','), 'NOW', seat.research, seat.researchProgress?.[seat.research], 'CIVICS', seat.civics.join(','));
  console.log(JSON.stringify({turn: g.turn, calls, maxMs, cities, alive: seat.alive, techs: seat.techs.length, gold: Math.round(seat.gold), rejected: rejected.slice(0, 12), rejectedN: rejected.length}));
}
