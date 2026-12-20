// NEMESIS verification: protocol determinism, streaming mode, memory cap, deadline,
// and a real turn-based native game against the bundled drivers.
//
//   node AI_BOT_CPP/ByBot/SDK/Nemesis/tools/verify.mjs
//   node AI_BOT_CPP/ByBot/SDK/Nemesis/tools/verify.mjs --rounds 50 --seed VERIFY-NEMESIS
import assert from 'node:assert/strict';
import {spawn, spawnSync} from 'node:child_process';
import {StringDecoder} from 'node:string_decoder';
import {writeFile, mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as E from '../../../../../src/engine.mjs';
import {GameSimulation} from '../../../../../src/turns.mjs';
import {NativeDriverPool} from '../../../../../src/driver-pool.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../../..');
const exe = path.join(here, '../bin', 'DEEPSEEK_V41_NEMESIS' + (process.platform === 'win32' ? '.exe' : ''));
const arg = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i >= 0 ? process.argv[i + 1] : fallback; };
const rounds = Number(arg('rounds', 40));
const seed = arg('seed', 'VERIFY-NEMESIS');
const report = {bot: 'NEMESIS', author: 'Devin (Cognition AI) · DeepSeek V4.1 Flash 1214 High', checks: [], soak: null};

function runOnce(obs) {
  const t = performance.now();
  const r = spawnSync(exe, [], {input: JSON.stringify(obs) + '\n', encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 2000});
  const ms = performance.now() - t;
  assert.equal(r.status, 0, r.stderr || 'driver exited non-zero');
  const out = JSON.parse(r.stdout.trim());
  assert(Array.isArray(out.orders) && out.orders.length <= 128, 'orders must be an array of <=128');
  assert(Buffer.byteLength(JSON.stringify(out.memory ?? null)) <= 32768, 'memory exceeds 32KB');
  assert(ms < 2000, 'decision exceeded 2000ms');
  return {out, ms};
}

// 1. Determinism + protocol on opening observations from several worlds.
for (let i = 0; i < 6; i++) {
  const g = E.createGame({players: 2, size: 'small', seed: `${seed}-OPEN-${i}`, barbarians: i % 2 === 1, playMode: 'turns', autosaveEnabled: false});
  const p = g.players[1], obs = E.observation(g, p);
  const a = runOnce(obs), b = runOnce(obs);
  assert.deepEqual(a.out.orders, b.out.orders, 'orders must be deterministic');
  assert.deepEqual(a.out.memory, b.out.memory, 'memory must be deterministic');
  assert.equal(a.out.memory?.nemesis?.bot, 'NEMESIS');
  assert.equal(a.out.memory?.nemesis?.author, report.author);
  assert(a.out.orders.some(o => o.type === 'found'), 'opening must found the capital');
  E.applyOrders(g, p, a.out.orders);
  assert(g.cities.some(c => c.owner === p.id), 'opening did not found a real city');
}
report.checks.push('6 opening worlds: deterministic, signed, within deadline, founded a real capital');

// 2. Streaming protocol: two observations in one persistent process.
{
  const g = E.createGame({players: 2, size: 'small', seed: `${seed}-STREAM`, playMode: 'turns', autosaveEnabled: false});
  const obs = E.observation(g, g.players[1]);
  const child = spawn(exe, [], {cwd: root, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], env: {...process.env, CIV_DRIVER_STREAM: '1'}});
  const dec = new StringDecoder('utf8');
  let buffer = '', pending = [];
  child.stdout.on('data', b => {
    buffer += dec.write(b);
    let i;
    while ((i = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, i); buffer = buffer.slice(i + 1);
      const r = pending.shift(); if (r) r(line);
    }
  });
  const ask = line => new Promise(resolve => { pending.push(resolve); child.stdin.write(line + '\n'); });
  const first = await ask(JSON.stringify(obs));
  const second = await ask(JSON.stringify(obs));
  child.stdin.end();
  assert.deepEqual(JSON.parse(first).orders, JSON.parse(second).orders);
  report.checks.push('Persistent stream protocol answered two observations in one process');
}

// 3. Real engine soak: NEMESIS in seat 0 against bundled native drivers.
{
  const g = E.createGame({seed, players: 4, size: 'small', gameSpeed: 'blitz', maxTurns: 120, barbarians: false, playMode: 'turns', nativeTurns: true, autosaveEnabled: false});
  const pool = new NativeDriverPool();
  let calls = 0, maxMs = 0, rejected = 0, stale = 0, failures = 0;
  const sim = new GameSimulation(g, {
    execute: async (p, obs) => {
      if (p.id !== 0) return pool.execute(p, obs);
      const t = performance.now();
      const r = spawnSync(exe, [], {input: JSON.stringify(obs) + '\n', encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 2000});
      maxMs = Math.max(maxMs, performance.now() - t); calls++;
      if (r.status !== 0) { failures++; throw new Error(r.stderr || 'driver failed'); }
      const out = JSON.parse(r.stdout.trim());
      assert(Array.isArray(out.orders) && out.orders.length <= 128);
      assert(Buffer.byteLength(JSON.stringify(out.memory ?? null)) <= 32768);
      return {orders: out.orders, memory: out.memory ?? null, ms: Math.round(performance.now() - t), stderr: r.stderr};
    },
    onRejected: e => { if (e.owner === 0) { if (e.stage === 'stale') stale++; else rejected++; } }
  });
  try {
    for (let r = 0; r < rounds && !g.winner; r++) await sim.stepNativeRound();
    const p = g.players[0];
    assert.equal(failures, 0, 'driver failed during soak');
    assert(p.driver.failures === 0, 'engine recorded driver failures');
    assert(g.cities.some(c => c.owner === 0), 'NEMESIS must own cities');
    assert(Number.isFinite(p.gold) && p.gold >= 0, 'gold must stay finite and non-negative');
    report.soak = {seed, rounds, turn: g.turn, winner: g.winner, calls, maxMs: Math.round(maxMs), rejected, stale,
      cities: g.cities.filter(c => c.owner === 0).length, techs: p.techs.length, civics: p.civics.length,
      units: g.units.filter(u => u.owner === 0).length, gold: Math.round(p.gold), score: E.score(g, p)};
    report.checks.push('Real engine soak completed with a live, solvent empire and no driver failures');
  } finally { sim.dispose(); pool.dispose(); }
}

await mkdir(path.join(here, '../Records'), {recursive: true});
await writeFile(path.join(here, '../Records/latest-test.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
