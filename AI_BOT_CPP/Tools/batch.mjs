// Paired A/B batch: every seed is played twice — once with the built-in driver in the tested seat
// (baseline) and once with the bot in that seat (candidate). All other seats keep built-in drivers.
// Example:
//   node AI_BOT_CPP/Tools/batch.mjs --bot AI_BOT_CPP/ByBot/Standalone/Leviathan/bin/devin_leviathan.exe --seeds A,B,C --seats 0,3,5 --players 6 --turns 200 --jobs 6 --out output/leviathan-batch
import {spawn} from 'node:child_process';
import {mkdirSync, existsSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..', '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, all) => { if (v.startsWith('--')) acc.push([v.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : '1']); return acc; }, []));
const seeds = (args.seeds || 'LEV-A,LEV-B').split(','), seats = (args.seats || '0').split(',').map(Number);
const out = path.resolve(args.out || 'output/leviathan-batch'), jobs = Number(args.jobs || 4);
const common = ['--players', args.players || '6', '--turns', args.turns || '200', '--maxTurns', args.maxTurns || args.turns || '200',
  '--size', args.size || 'small', '--map', args.map || 'random', '--speed', args.speed || 'blitz', '--quiet', '1'];
if (args.barbarians) common.push('--barbarians', args.barbarians);
mkdirSync(out, {recursive: true});
const tasks = [];
for (const seed of seeds) {
  tasks.push({key: `${seed}-base`, argv: ['--seed', seed, '--out', path.join(out, `${seed}-base.json`)]});
  for (const seat of seats) tasks.push({key: `${seed}-s${seat}`, argv: ['--seed', seed, '--bot', args.bot, '--seats', String(seat), '--out', path.join(out, `${seed}-s${seat}.json`)]});
}
let next = 0;
const runOne = task => new Promise(resolve => {
  const file = task.argv[task.argv.indexOf('--out') + 1];
  if (existsSync(file) && !args.force) return resolve();
  const child = spawn(process.execPath, [path.join(HERE, 'bench.mjs'), ...common, ...task.argv], {cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe']});
  let log = '';
  child.stdout.on('data', d => { log += d; }); child.stderr.on('data', d => { log += d; });
  child.on('close', code => { if (code) console.log(`! ${task.key} exited ${code}\n${log.slice(-800)}`); else console.log(`done ${task.key}`); resolve(); });
});
if (!args.summary) await Promise.all(Array.from({length: Math.min(jobs, tasks.length)}, async () => { while (next < tasks.length) await runOne(tasks[next++]); }));

const load = f => existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
const rows = [];
let wins = 0, baseWins = 0, rankSum = 0, baseRankSum = 0, n = 0;
for (const seed of seeds) {
  const base = load(path.join(out, `${seed}-base.json`));
  for (const seat of seats) {
    const cand = load(path.join(out, `${seed}-s${seat}.json`));
    if (!base || !cand) continue;
    const rank = r => r.ranking.indexOf(seat) + 1;
    const p = r => r.players.find(x => x.id === seat);
    const best = r => Math.max(...r.players.filter(x => x.id !== seat).map(x => x.score));
    const won = r => r.winner && r.winner.player === seat;
    rows.push({seed, seat, leader: p(base).leader, base: `${won(base) ? 'WIN ' : ''}#${rank(base)} sc${p(base).score} c${p(base).cities} t${p(base).techs}`,
      bot: `${won(cand) ? 'WIN ' : ''}#${rank(cand)} sc${p(cand).score} c${p(cand).cities} t${p(cand).techs} cap${p(cand).capitals} alive${p(cand).alive ? 1 : 0}`,
      winner: cand.winner ? `${cand.winner.player}:${cand.winner.type}@${cand.winner.turn}` : `none@${cand.turn}`,
      baseWinner: base.winner ? `${base.winner.player}:${base.winner.type}@${base.winner.turn}` : `none@${base.turn}`,
      ratio: (p(cand).score / Math.max(1, best(cand))).toFixed(2), rej: p(cand).rejected, maxMs: cand.bot?.maxMs?.toFixed?.(0)});
    wins += won(cand) ? 1 : 0; baseWins += won(base) ? 1 : 0; rankSum += rank(cand); baseRankSum += rank(base); n++;
  }
}
console.table(rows);
if (n) console.log(`bot wins ${wins}/${n}  (baseline seat wins ${baseWins}/${n})  avg rank ${(rankSum / n).toFixed(2)} vs baseline ${(baseRankSum / n).toFixed(2)}`);
