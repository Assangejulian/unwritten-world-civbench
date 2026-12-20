// Human-readable summary of dumped observations and the orders the bot gave.
// Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh.
//   node inspect.mjs <dump-dir> <seat> <turn>[,<turn>...] [pass]
import fs from 'node:fs';
import path from 'node:path';

const [dir, seatText, turnsText, passText] = process.argv.slice(2);
const seat = Number(seatText), pass = Number(passText || 1);
const dist = (a, b, W) => { const m = s => (Math.abs(a.q - b.q - s) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r - s)) / 2; return Math.min(m(0), m(W), m(-W)); };
for (const turn of turnsText.split(',').map(Number)) {
  const obsFile = path.join(dir, `obs-t${turn}-p${seat}-n${pass}.json`), outFile = path.join(dir, `out-t${turn}-p${seat}-n${pass}.json`);
  if (!fs.existsSync(obsFile)) { console.log('missing ' + obsFile); continue; }
  const o = JSON.parse(fs.readFileSync(obsFile, 'utf8')), r = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : {orders: [], memory: {}};
  const W = o.world.width, T = new Map(o.tiles.map(t => [t.id, t])), m = r.memory || {};
  const f = o.player.finance;
  console.log(`\n===== T${turn} pass ${pass}  gold ${Math.round(o.player.gold)} net ${Math.round(f.projectedNet)} gross ${Math.round(f.grossGold)} upkeep ${Math.round(f.projectedUpkeep)}  sci ${Math.round(o.player.yields.science)} cul ${Math.round(o.player.yields.culture)}  techs ${o.player.techs.length} civics ${o.player.civics.length}  research ${o.player.research} civic ${o.player.civic} gov ${o.player.government}`);
  console.log(`  memory: victim ${m.v} phase ${m.wp} stage ${m.sa} warCity ${m.wc} staging ${m.sg} since ${m.ws} gain ${m.lg} | settle ${JSON.stringify(m.st)} work ${JSON.stringify(m.wk)} post ${JSON.stringify(m.po)}`);
  console.log(`  stderr: ${String(r.stderr || '').trim()}`);
  console.log(`  rivals: ${o.opponents.map(p => `#${p.id}:${p.relation.status}${p.alive ? '' : '(dead)'} score ${p.score}`).join('  ')}`);
  const cityOrders = new Map(r.orders.filter(x => x.city !== undefined && x.unit === undefined).map(x => [x.city + ':' + x.type, x]));
  for (const c of o.cities) {
    const produce = cityOrders.get(c.id + ':produce'), buy = cityOrders.get(c.id + ':purchase');
    const options = o.legalActions.filter(a => a.type === 'produce' && a.city === c.id).map(a => a.item + ':' + a.hint.turns);
    console.log(`  city ${c.id} ${c.name} pop ${c.population} hp ${c.hp} walls ${c.walls} loy ${Math.round(c.loyalty)} prod ${Math.round(c.yields.production)} food+${Math.round(c.yields.netFood)} house ${c.yields.housing} amen ${c.yields.amenities} | now ${c.production ? c.production.item + ' ' + Math.round(c.production.progress) + '/' + c.production.cost : '-'}${produce ? ' => ' + produce.item : ''}${buy ? ' BUY ' + buy.item : ''} | d: ${c.districts.map(d => d.item).join(',')} | b: ${c.buildings.length}${options.length ? ' | opts ' + [...new Set(options)].join(' ').slice(0, 330) : ''}`);
  }
  const unitOrders = new Map(r.orders.filter(x => x.unit !== undefined).map(x => [x.unit, x]));
  const objective = o.rememberedCities.find(c => c.id === m.wc), ot = objective ? T.get(objective.tile) : null;
  for (const u of o.units) {
    const ut = T.get(u.tile), od = unitOrders.get(u.id);
    const acts = [...new Set(o.legalActions.filter(a => a.unit === u.id).map(a => a.type))].join(',');
    const text = od ? od.type + (od.tile !== undefined ? '->' + od.tile : '') + (od.item ? ' ' + od.item : '') + (od.targetUnit !== undefined ? ' U' + od.targetUnit : '') + (od.targetCity !== undefined ? ' C' + od.targetCity : '') : '-';
    console.log(`   ${String(u.id).padStart(5)} ${u.type.padEnd(14)} hp ${String(Math.round(u.hp)).padStart(3)} str ${String(Math.round(u.strength)).padStart(3)} @${u.tile}${ot ? ' dObj ' + dist(ut, ot, W) : ''}${m.po?.[u.id] !== undefined ? ' post ' + m.po[u.id] : ''}${u.linkedUnit !== undefined ? ' link ' + u.linkedUnit : ''} | ${text} | ${acts}`);
  }
  const foes = o.enemies.filter(e => e.strength > 0);
  console.log(`  foes (${foes.length}): ${foes.map(e => `${e.owner}:${e.type}@${e.tile}/${Math.round(e.hp)}`).join(' ').slice(0, 700)}`);
  const kinds = {}; for (const x of r.orders) kinds[x.type] = (kinds[x.type] || 0) + 1;
  console.log(`  orders: ${JSON.stringify(kinds)}`);
}
