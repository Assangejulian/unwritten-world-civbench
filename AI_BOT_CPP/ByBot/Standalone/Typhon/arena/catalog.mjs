// Catalogue the action types and hint fields found in dumped observations.
// Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh.
//   node AI_BOT_CPP/ByBot/Standalone/Typhon/arena/catalog.mjs <dump-dir> [type-filter]
import fs from 'node:fs';
import path from 'node:path';

const [dir, filter] = process.argv.slice(2);
if (!dir) throw new Error('usage: catalog.mjs <dump-dir> [type]');
const types = new Map();
const describe = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
for (const file of fs.readdirSync(dir).filter(f => /^obs-.*\.json$/.test(f))) {
  const obs = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  for (const a of obs.legalActions) {
    let entry = types.get(a.type);
    if (!entry) types.set(a.type, entry = {count: 0, keys: new Map(), hints: new Map(), items: new Set()});
    entry.count++;
    if (typeof a.item === 'string') entry.items.add(a.item);
    for (const [k, v] of Object.entries(a)) {
      if (k === 'hint') continue;
      const slot = entry.keys.get(k) || {n: 0, kinds: new Set(), sample: v};
      slot.n++; slot.kinds.add(describe(v)); entry.keys.set(k, slot);
    }
    for (const [k, v] of Object.entries(a.hint || {})) {
      const slot = entry.hints.get(k) || {n: 0, kinds: new Set(), samples: new Set()};
      slot.n++; slot.kinds.add(describe(v));
      if (slot.samples.size < 6) slot.samples.add(JSON.stringify(v).slice(0, 60));
      entry.hints.set(k, slot);
    }
  }
}
for (const [type, entry] of [...types].sort((a, b) => a[0].localeCompare(b[0]))) {
  if (filter && type !== filter) continue;
  console.log(`\n== ${type}  (${entry.count})`);
  console.log('  keys: ' + [...entry.keys].map(([k, s]) => `${k}<${[...s.kinds].join('|')}>`).join(', '));
  if (entry.items.size) console.log('  items(' + entry.items.size + '): ' + [...entry.items].slice(0, filter ? 400 : 60).join(' '));
  for (const [k, s] of [...entry.hints].sort((a, b) => a[0].localeCompare(b[0])))
    console.log(`  hint.${k} <${[...s.kinds].join('|')}> x${s.n}  e.g. ${[...s.samples].join(' ; ')}`);
}
