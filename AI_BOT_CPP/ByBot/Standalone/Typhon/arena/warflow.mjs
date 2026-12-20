// Condensed war diary from dumped observations: one line per dumped pass.
// Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh.
//   node warflow.mjs <dump-dir> <seat>
import fs from 'node:fs';
import path from 'node:path';

const [dir, seatText] = process.argv.slice(2);
const seat = Number(seatText);
const dist = (a, b, W) => { const m = s => (Math.abs(a.q - b.q - s) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r - s)) / 2; return Math.min(m(0), m(W), m(-W)); };
const files = fs.readdirSync(dir).map(f => /^obs-t(\d+)-p(\d+)-n(\d+)\.json$/.exec(f)).filter(m => m && +m[2] === seat)
  .map(m => ({turn: +m[1], pass: +m[3], file: m[0]})).sort((a, b) => a.turn - b.turn || a.pass - b.pass);
let previous = new Map();
for (const {turn, pass, file} of files) {
  const o = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  const outFile = path.join(dir, file.replace('obs-', 'out-'));
  const r = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : {orders: [], memory: {}};
  const m = r.memory || {}, W = o.world.width, T = new Map(o.tiles.map(t => [t.id, t]));
  const remembered = o.rememberedCities.find(c => c.id === m.wc);
  const seen = o.opponents.flatMap(p => p.cities.map(c => ({...c, owner: p.id}))).find(c => c.id === m.wc);
  const ot = remembered ? T.get(remembered.tile) : null;
  const fighters = o.units.filter(u => u.strength > 0 && !['settler', 'builder', 'trader', 'great_person', 'great_admiral', 'envoy'].includes(u.type) && u.domain === 'land' && !['scout'].includes(u.type));
  const bands = [0, 0, 0, 0]; let ranged = 0, siege = 0;
  for (const u of fighters) {
    if (u.siege) siege++; else if (u.ranged) ranged++;
    if (!ot) continue;
    const d = dist(T.get(u.tile), ot, W);
    bands[d <= 2 ? 0 : d <= 4 ? 1 : d <= 8 ? 2 : 3]++;
  }
  const now = new Map(fighters.map(u => [u.id, u]));
  const lost = [...previous.keys()].filter(id => !now.has(id)).map(id => previous.get(id).type);
  if (pass === 1) previous = now;
  const kinds = {};
  for (const x of r.orders) {
    const key = x.type === 'attack' ? (x.targetCity !== undefined ? 'hitCity' : 'hitUnit') : x.type;
    kinds[key] = (kinds[key] || 0) + 1;
  }
  const foes = o.enemies.filter(e => e.strength > 0 && ot && dist(T.get(e.tile) || ot, ot, W) <= 4).length;
  const picked = ['hitCity', 'hitUnit', 'move', 'fortify', 'pillage', 'upgrade', 'purchase', 'produce', 'war', 'sendEnvoy', 'mergeCorps'].filter(k => kinds[k]).map(k => k + ':' + kinds[k]).join(' ');
  console.log(`T${String(turn).padEnd(3)} n${pass} ${String(r.stderr || '').replace(/^.*\| t\d+ /, '').trim().padEnd(48)} stage ${m.sa} obj ${m.wc}${seen ? ` hp ${Math.round(seen.hp)} walls ${Math.round(seen.walls)}/${seen.wallMax} pop ${seen.population}` : remembered ? ' (unseen)' : ''}`
    + ` | army ${fighters.length} (bows ${ranged} guns ${siege}) d<=2:${bands[0]} 3-4:${bands[1]} 5-8:${bands[2]} far:${bands[3]} | foes near ${foes}`
    + ` | gold ${Math.round(o.player.gold)} net ${Math.round(o.player.finance.projectedNet)} | ${picked}${lost.length && pass === 1 ? ' | LOST ' + lost.join(',') : ''}`);
}
