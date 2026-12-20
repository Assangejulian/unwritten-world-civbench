// Run a batch of arena games in parallel and print one summary line per game.
// Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh.
//
//   node AI_BOT_CPP/ByBot/Standalone/Typhon/arena/league.mjs --label v2 [--set core|wide|rt] [--parallel 6] [--bot <exe>]
//
// The bot binary is snapshotted first, so rebuilding during a league is safe.
// Reports go to %TEMP%/typhon-arena/<label>/ (never into the project or saves/).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MINE = path.resolve(HERE, '..'), ROOT = path.resolve(MINE, '../../../..');
const arg = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i >= 0 ? process.argv[i + 1] : fallback; };
const label = arg('label', 'run-' + Date.now().toString(36));
const out = path.join(os.tmpdir(), 'typhon-arena', label);
fs.mkdirSync(out, {recursive: true});
const source = path.resolve(arg('bot', path.join(MINE, 'bin', 'CLAUDE_FABLE52_TYPHON.exe')));
const snapshot = path.join(out, 'bot.exe');
fs.copyFileSync(source, snapshot);

// seed, players, seat, mode, mapType, size, extra flags
const SETS = {
  core: [
    ['L-A1', 6, 0, 'turns', 'random', 'small'],
    ['L-B2', 6, 3, 'turns', 'pangaea', 'small'],
    ['L-C3', 8, 5, 'turns', 'continents', 'small'],
    ['L-D4', 8, 2, 'turns', 'random', 'standard'],
    ['L-E5', 6, 1, 'realtime', 'random', 'small'],
    ['L-F6', 8, 7, 'turns', 'random', 'small', ['--barbarians']],
  ],
  wide: [
    ['W-A1', 8, 1, 'turns', 'random', 'small'],
    ['W-B2', 8, 4, 'turns', 'pangaea', 'small'],
    ['W-C3', 8, 6, 'turns', 'continents', 'standard'],
    ['W-D4', 6, 2, 'turns', 'random', 'small'],
    ['W-E5', 6, 4, 'turns', 'pangaea', 'small', ['--barbarians']],
    ['W-F6', 8, 3, 'realtime', 'random', 'small'],
  ],
  quick: [
    ['Q-A1', 6, 0, 'turns', 'random', 'small'],
    ['Q-B2', 6, 2, 'turns', 'pangaea', 'small'],
    ['Q-C3', 6, 4, 'turns', 'continents', 'small'],
  ],
};
const games = SETS[arg('set', 'core')];
if (!games) throw new Error('unknown set');
const parallel = Number(arg('parallel', 6)), stopTurn = arg('stopTurn', null);

function run(game) {
  const [seed, players, seat, mode, mapType, size, extra = []] = game;
  const report = path.join(out, seed + '.json'), log = path.join(out, seed + '.log');
  const args = [path.join(HERE, 'arena.mjs'), '--bot', seat + '=' + snapshot, '--seed', seed, '--players', String(players), '--size', size,
    '--mapType', mapType, '--mode', mode, '--timeout', '6000', '--out', report, ...(stopTurn ? ['--stopTurn', stopTurn] : []), ...extra];
  return new Promise(resolve => {
    const started = Date.now(), stream = fs.createWriteStream(log);
    const child = spawn(process.execPath, args, {cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true});
    child.stdout.pipe(stream); child.stderr.pipe(stream);
    child.on('close', code => {
      let line = `${seed.padEnd(6)} ${mode.padEnd(8)} ${String(players)}p seat ${seat}  `;
      try {
        const r = JSON.parse(fs.readFileSync(report, 'utf8')), me = r.nations[seat], bot = r.bots[seat];
        const best = Math.max(...r.nations.filter(n => n.id !== seat).map(n => n.score));
        const won = r.winner?.player === seat;
        line += `${won ? 'WIN ' : r.winner ? 'loss' : 'open'} ${String(r.winner?.type || '-').padEnd(10)} t${String(r.winner?.turn ?? r.turn).padEnd(4)} rank ${bot.rank}/${players}`
          + `  score ${me.score} (best other ${best})  cities ${me.cities}  caps ${me.capitals}  techs ${me.techs}  mil ${me.military}`
          + `  alive ${me.alive}  fail ${bot.failures}  rej ${bot.rejected.total}  ms avg ${bot.avgMs} max ${bot.maxMs}  [${Math.round((Date.now() - started) / 1000)}s]`;
        resolve({seed, won, rank: bot.rank, players, line, report: r});
      } catch (error) { resolve({seed, won: false, rank: players, players, line: line + `FAILED (exit ${code}) ${error.message}`}); }
      console.log(line);
    });
  });
}
const queue = [...games], results = [];
await Promise.all(Array.from({length: Math.min(parallel, queue.length)}, async () => { while (queue.length) results.push(await run(queue.shift())); }));
const wins = results.filter(r => r.won).length;
console.log(`\n${label}: ${wins}/${results.length} wins, mean rank ${(results.reduce((n, r) => n + r.rank, 0) / results.length).toFixed(2)}  -> ${out}`);
