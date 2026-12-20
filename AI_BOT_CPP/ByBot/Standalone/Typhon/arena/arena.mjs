// Headless arena for external C++ bots.
// Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh.
//
// Runs a complete game between the bundled native drivers and one or more
// external bot executables. It imports the game engine read-only, never binds
// a port and never writes into saves/, players/ or bin/.
//
//   node AI_BOT_CPP/ByBot/Standalone/Typhon/arena/arena.mjs --bot 0=AI_BOT_CPP/ByBot/Standalone/Typhon/bin/CLAUDE_FABLE52_TYPHON.exe --seed S1 --players 8
//
// Options (all optional):
//   --bot <seat>=<exe>     put an external executable in a seat (repeatable)
//   --seed <text>          world seed                      (ARENA-1)
//   --players <n>          number of civilizations         (8)
//   --size <key>           duel|tiny|small|standard|...    (small)
//   --mapType <key>        random|pangaea|continents|...   (random)
//   --speed <key>          blitz|online|quick|standard     (blitz)
//   --maxTurns <n>         score-limit round               (speed default)
//   --mode turns|realtime  host scheduling model           (turns)
//   --decision <seconds>   realtime planning cadence       (5)
//   --barbarians           enable barbarians
//   --timeout <ms>         per-decision limit for --bot    (2000, the host limit)
//   --stream               keep bots alive with CIV_DRIVER_STREAM=1
//   --dump <dir>           write observations of --dumpSeat at --dumpTurns
//   --dumpSeat <n> --dumpTurns 1,20,60
//   --out <file.json>      final report
//   --stopTurn <n>         stop early (for smoke tests)
//   --catalog <file.json>  accumulate every action type / hint field seen by any seat
//   --quiet
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../../..');
const load = file => import(pathToFileURL(path.join(ROOT, file)).href);

function parseArgs(argv) {
  const o = {bots: new Map(), seed: 'ARENA-1', players: 8, size: 'small', mapType: 'random', speed: 'blitz', mode: 'turns',
    decision: 5, barbarians: false, timeout: 2000, stream: false, dumpSeat: 0, dumpTurns: [], quiet: false};
  for (let i = 2; i < argv.length; i++) {
    const key = argv[i];
    if (key === '--barbarians') { o.barbarians = true; continue; }
    if (key === '--stream') { o.stream = true; continue; }
    if (key === '--quiet') { o.quiet = true; continue; }
    const value = argv[++i];
    if (value === undefined) throw new Error('Missing value for ' + key);
    if (key === '--bot') { const m = /^(\d+)=(.+)$/.exec(value); if (!m) throw new Error('--bot expects seat=exe'); o.bots.set(Number(m[1]), path.resolve(m[2])); }
    else if (key === '--seed') o.seed = value;
    else if (key === '--players') o.players = Number(value);
    else if (key === '--size') o.size = value;
    else if (key === '--mapType') o.mapType = value;
    else if (key === '--speed') o.speed = value;
    else if (key === '--maxTurns') o.maxTurns = Number(value);
    else if (key === '--mode') o.mode = value;
    else if (key === '--decision') o.decision = Number(value);
    else if (key === '--timeout') o.timeout = Number(value);
    else if (key === '--dump') o.dump = path.resolve(value);
    else if (key === '--dumpSeat') o.dumpSeat = Number(value);
    else if (key === '--dumpTurns') o.dumpTurns = value.split(',').map(Number);
    else if (key === '--out') o.out = path.resolve(value);
    else if (key === '--stopTurn') o.stopTurn = Number(value);
    else if (key === '--leaders') o.leaders = value.split(',');
    else if (key === '--catalog') o.catalog = path.resolve(value);
    else throw new Error('Unknown argument ' + key);
  }
  return o;
}
const opt = parseArgs(process.argv);
for (const exe of opt.bots.values()) if (!fs.existsSync(exe)) throw new Error('Bot executable not found: ' + exe);

const E = await load('src/engine.mjs');
const {GameSimulation} = await load('src/turns.mjs');
const {RealtimeSimulation, developmentAIOrders} = await load('src/realtime.mjs');
const {NativeDriverPool} = await load('src/driver-pool.mjs');
const {ObservationPool} = await load('src/observation-pool.mjs');
const {UNITS} = await load('src/rules.mjs');

// ---- external bot runner: same contract as the host (stdin JSON -> stdout JSON) ----
const minimalEnv = extra => {
  const env = {};
  for (const key of ['PATH', 'Path', 'SYSTEMROOT', 'SystemRoot', 'COMSPEC', 'ComSpec', 'TEMP', 'TMP', 'HOME', 'USERPROFILE'])
    if (process.env[key] !== undefined) env[key] = process.env[key];
  return {...env, ...extra};
};
const botStats = new Map();
const statFor = seat => {
  let s = botStats.get(seat);
  if (!s) botStats.set(seat, s = {calls: 0, failures: 0, totalMs: 0, maxMs: 0, overLimit: 0, orders: 0, maxOrders: 0, lastError: ''});
  return s;
};
function validate(response) {
  if (!response || !Array.isArray(response.orders)) throw new Error('response must contain an orders array');
  if (response.orders.length > 128) throw new Error('more than 128 orders');
  if (response.memory !== undefined && Buffer.byteLength(JSON.stringify(response.memory)) > 32768) throw new Error('memory above 32 KB');
  return response;
}
function oneShot(exe, obs) {
  return new Promise((resolve, reject) => {
    const started = performance.now();
    const child = spawn(exe, [], {cwd: ROOT, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], env: minimalEnv({TYPHON_DEBUG: '1'})});
    let stdout = '', stderr = '', done = false;
    const finish = (error, value) => { if (done) return; done = true; clearTimeout(timer); error ? reject(error) : resolve(value); };
    const timer = setTimeout(() => { child.kill(); finish(new Error('decision exceeded ' + opt.timeout + 'ms')); }, opt.timeout);
    child.on('error', finish);
    child.stdout.on('data', chunk => { stdout += chunk; if (stdout.length > 256 * 1024) { child.kill(); finish(new Error('output above 256 KB')); } });
    child.stderr.on('data', chunk => { if (stderr.length < 6000) stderr += chunk; });
    child.on('close', code => {
      const ms = Math.round(performance.now() - started);
      if (code !== 0) return finish(new Error(stderr || 'exit code ' + code));
      try {
        const response = validate(JSON.parse(stdout.trim()));
        finish(null, {orders: response.orders, memory: response.memory ?? null, ms, stderr});
      } catch (error) { finish(new Error('bad response: ' + error.message + ' :: ' + stdout.slice(0, 300))); }
    });
    child.stdin.on('error', () => {});
    child.stdin.end(JSON.stringify(obs) + '\n');
  });
}
const streams = new Map();
function streamed(seat, exe, obs) {
  let entry = streams.get(seat);
  if (!entry || entry.closed) {
    const child = spawn(exe, [], {cwd: ROOT, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], env: minimalEnv({CIV_DRIVER_STREAM: '1', TYPHON_DEBUG: '1'})});
    entry = {child, buffer: '', stderr: '', pending: null, closed: false};
    streams.set(seat, entry);
    const fail = error => {
      entry.closed = true;
      if (entry.pending) { clearTimeout(entry.pending.timer); entry.pending.reject(error); entry.pending = null; }
      try { child.kill(); } catch {}
    };
    entry.fail = fail;
    child.stdout.on('data', chunk => {
      entry.buffer += chunk; let index;
      while ((index = entry.buffer.indexOf('\n')) >= 0) {
        const text = entry.buffer.slice(0, index); entry.buffer = entry.buffer.slice(index + 1);
        const request = entry.pending; if (!request) return fail(new Error('unrequested output'));
        entry.pending = null; clearTimeout(request.timer);
        try {
          const response = validate(JSON.parse(text));
          request.resolve({orders: response.orders, memory: response.memory ?? null, ms: Math.round(performance.now() - request.started), stderr: entry.stderr});
          entry.stderr = '';
        } catch (error) { request.reject(new Error('bad response: ' + error.message)); fail(error); }
      }
    });
    child.stderr.on('data', chunk => { entry.stderr = (entry.stderr + chunk).slice(-1500); });
    child.on('error', fail); child.on('close', code => fail(new Error('bot exited: ' + code + ' ' + entry.stderr)));
    child.stdin.on('error', fail);
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => entry.fail(new Error('decision exceeded ' + opt.timeout + 'ms')), opt.timeout);
    entry.pending = {resolve, reject, timer, started: performance.now()};
    entry.child.stdin.write(JSON.stringify(obs) + '\n');
  });
}

const config = {seed: opt.seed, players: opt.players, size: opt.size, mapType: opt.mapType, gameSpeed: opt.speed, barbarians: opt.barbarians,
  autosaveEnabled: false, ...(opt.maxTurns ? {maxTurns: opt.maxTurns} : {}), ...(opt.leaders ? {leaders: opt.leaders} : {}),
  ...(opt.mode === 'turns' ? {playMode: 'turns', nativeTurns: true} : {playMode: 'realtime'})};
const g = E.createGame(config);
for (const seat of opt.bots.keys()) {
  if (!g.players[seat]) throw new Error('No such seat ' + seat);
  // Same shape as a driver imported through the lobby (players/user_<stamp>_<name>.cpp).
  g.players[seat].driver.file = 'user_arena_' + path.basename(opt.bots.get(seat)).replace(/\.exe$/i, '').replace(/[^A-Za-z0-9_-]/g, '_') + '.cpp';
}
const pool = new NativeDriverPool();
const passCounter = new Map();
const catalog = {};
function accumulate(obs) {
  for (const a of obs.legalActions || []) {
    const entry = catalog[a.type] ??= {count: 0, keys: {}, hints: {}, items: {}};
    entry.count++;
    if (typeof a.item === 'string' && Object.keys(entry.items).length < 400) entry.items[a.item] = (entry.items[a.item] || 0) + 1;
    for (const [k, v] of Object.entries(a)) {
      if (k === 'hint') continue;
      const slot = entry.keys[k] ??= {n: 0, samples: []};
      slot.n++;
      if (slot.samples.length < 4) { const text = String(JSON.stringify(v)).slice(0, 160); if (!slot.samples.includes(text)) slot.samples.push(text); }
    }
    for (const [k, v] of Object.entries(a.hint || {})) {
      const slot = entry.hints[k] ??= {n: 0, samples: []};
      slot.n++;
      if (slot.samples.length < 8) { const text = String(JSON.stringify(v)).slice(0, 220); if (!slot.samples.includes(text)) slot.samples.push(text); }
    }
  }
}
async function execute(player, obs) {
  if (opt.catalog) accumulate(obs);
  const dumping = opt.dump && player.id === opt.dumpSeat && opt.dumpTurns.includes(obs.turn);
  let pass = 0;
  if (dumping) {
    fs.mkdirSync(opt.dump, {recursive: true});
    const key = obs.turn + ':' + player.id; pass = (passCounter.get(key) || 0) + 1; passCounter.set(key, pass);
    fs.writeFileSync(path.join(opt.dump, `obs-t${obs.turn}-p${player.id}-n${pass}.json`), JSON.stringify(obs));
  }
  const exe = opt.bots.get(player.id);
  if (!exe) {
    const response = await pool.execute(player, obs);
    if (dumping) fs.writeFileSync(path.join(opt.dump, `out-t${obs.turn}-p${player.id}-n${pass}.json`), JSON.stringify(response, null, 1));
    return response;
  }
  const stats = statFor(player.id);
  stats.calls++;
  try {
    const response = await (opt.stream ? streamed(player.id, exe, obs) : oneShot(exe, obs));
    stats.totalMs += response.ms; stats.maxMs = Math.max(stats.maxMs, response.ms); if (response.ms > 2000) stats.overLimit++;
    stats.orders += response.orders.length; stats.maxOrders = Math.max(stats.maxOrders, response.orders.length);
    if (dumping) fs.writeFileSync(path.join(opt.dump, `out-t${obs.turn}-p${player.id}-n${pass}.json`), JSON.stringify(response, null, 1));
    return response;
  } catch (error) { stats.failures++; stats.lastError = String(error.message || error).slice(0, 600); throw error; }
}

const rejected = new Map();   // seat -> {total, byType, samples}
const noteRejected = entry => {
  if (entry.stage === 'stale') return;
  let r = rejected.get(entry.owner); if (!r) rejected.set(entry.owner, r = {total: 0, byType: {}, samples: []});
  r.total++;
  const key = entry.type + ' :: ' + String(entry.code || entry.reason || '').slice(0, 80);
  r.byType[key] = (r.byType[key] || 0) + 1;
  if (r.samples.length < 40 && opt.bots.has(entry.owner)) r.samples.push({turn: g.turn, ...entry});
};

const nation = p => {
  const cities = g.cities.filter(c => c.owner === p.id), units = g.units.filter(u => u.owner === p.id);
  const v = E.victoryProgress(g, p);
  return {id: p.id, name: p.name, leader: p.leaderKey, driver: p.driver.file, bot: opt.bots.has(p.id), alive: p.alive, score: E.score(g, p),
    cities: cities.length, population: cities.reduce((n, c) => n + c.population, 0), techs: p.techs.length, civics: p.civics.length,
    military: units.filter(u => !UNITS[u.type].civilian).length, units: units.length, gold: Math.round(p.gold),
    science: Math.round(p.scienceTotal || 0), culture: Math.round(p.cultureTotal || 0), space: p.spaceStage,
    tourists: v.culture.tourism, touristTarget: v.culture.target, diplo: v.diplomacy.points,
    capitals: v.domination.owned, wars: Object.entries(p.relations).filter(([, r]) => r.status === 'war').map(([id]) => +id),
    failures: p.driver.failures, driverMessage: p.driver.status === 'error' ? String(p.driver.message).slice(0, 200) : ''};
};
const line = () => g.players.map(p => {
  const n = nation(p);
  return `${n.bot ? '*' : ''}${p.id}:${n.alive ? '' : 'X'}${n.score}/${n.cities}c/${n.techs}t/${n.military}m`;
}).join('  ');
const started = performance.now();
const timeline = [];
const log = (...a) => { if (!opt.quiet) console.log(...a); };
const limit = opt.stopTurn || Infinity;
const mark = () => {
  log(`T${g.turn - 1} ${Math.round((performance.now() - started) / 1000)}s  ${line()}`);
  timeline.push({turn: g.turn - 1, nations: g.players.map(nation)});
};
let sim, obsPool;
try {
  if (opt.mode === 'turns') {
    obsPool = new ObservationPool(2);
    sim = new GameSimulation(g, {execute, prepareObservation: (game, p) => obsPool.prepare(game, p), observationIsolated: true,
      onRejected: noteRejected, nativeDeadlineMs: 60000});
    while (!g.winner && g.turn <= g.maxTurns && g.turn < limit) {
      await sim.stepNativeRound();
      if ((g.turn - 1) % 10 === 0 || g.winner) mark();
    }
  } else {
    sim = new RealtimeSimulation(g, {onRejected: noteRejected});
    let lastTurn = g.turn;
    while (!g.winner && g.turn <= g.maxTurns && g.turn < limit) {
      for (let slice = 0; slice < 20 / opt.decision && !g.winner; slice++) {
        const players = g.players.filter(p => p.alive), offset = (g.turn + slice) % players.length;
        const ordered = players.slice(offset).concat(players.slice(0, offset));
        for (let i = 0; i < ordered.length; i += 2) {
          const batch = ordered.slice(i, i + 2);
          const prepared = batch.map(p => {
            const obs = E.observation(g, p), extra = developmentAIOrders(obs);
            const committedFaith = extra.reduce((n, a) => n + (a.hint?.faithCost || 0), 0);
            return {p, extra, obs: {...obs, player: {...obs.player, committedFaith}}};
          });
          const responses = await Promise.all(prepared.map(({p, obs}) => execute(p, obs).catch(error => {
            p.driver.failures++; p.driver.status = 'error'; p.driver.message = String(error.message || error); return null;
          })));
          for (let j = 0; j < batch.length; j++) {
            const {p, extra} = prepared[j], response = responses[j];
            if (!response || !p.alive || g.winner) continue;
            p.memory = response.memory; p.driver.calls++;
            sim.enqueue(p, response.orders); sim.enqueue(p, extra);
          }
        }
        for (let step = 0; step < opt.decision / .25 && !g.winner; step++) sim.tick(.25);
      }
      if (g.turn !== lastTurn) { lastTurn = g.turn; if ((g.turn - 1) % 10 === 0 || g.winner) mark(); }
    }
  }
} finally {
  try { sim?.dispose(); } catch {}
  try { obsPool?.dispose(); } catch {}
  pool.dispose();
  for (const entry of streams.values()) { entry.closed = true; try { entry.child.kill(); } catch {} }
}
const nations = g.players.map(nation), ranking = [...nations].sort((a, b) => b.score - a.score).map(n => n.id);
const report = {config, mode: opt.mode, turn: g.turn, winner: g.winner, ms: Math.round(performance.now() - started), ranking, nations,
  bots: Object.fromEntries([...opt.bots.keys()].map(seat => {
    const s = statFor(seat);
    return [seat, {exe: opt.bots.get(seat), ...s, avgMs: s.calls ? Math.round(s.totalMs / s.calls) : 0, rank: ranking.indexOf(seat) + 1, rejected: rejected.get(seat) || {total: 0}}];
  })),
  rejectedTotals: Object.fromEntries([...rejected].map(([seat, r]) => [seat, r.total])), stats: sim?.stats, timeline};
if (opt.out) { fs.mkdirSync(path.dirname(opt.out), {recursive: true}); fs.writeFileSync(opt.out, JSON.stringify(report, null, 1)); }
if (opt.catalog) { fs.mkdirSync(path.dirname(opt.catalog), {recursive: true}); fs.writeFileSync(opt.catalog, JSON.stringify(catalog, null, 1)); }
log('FINAL ' + JSON.stringify({turn: g.turn, winner: g.winner, ranking, ms: report.ms}));
for (const n of nations)
  log(`  ${n.bot ? '*' : ' '}${n.id} ${String(n.leader).padEnd(12)} ${String(n.driver).padEnd(28)} alive=${n.alive} score=${n.score} cities=${n.cities} pop=${n.population} techs=${n.techs} civics=${n.civics} mil=${n.military} caps=${n.capitals} fail=${n.failures}`);
for (const [seat, s] of Object.entries(report.bots))
  log(`  bot seat ${seat}: rank ${s.rank}/${nations.length} calls=${s.calls} avg=${s.avgMs}ms max=${s.maxMs}ms failures=${s.failures} rejected=${s.rejected.total} ${s.lastError}`);
process.exit(0);
