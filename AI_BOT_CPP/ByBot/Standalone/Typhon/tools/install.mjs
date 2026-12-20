// Install TYPHON into the game as a selectable native driver.
// Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh.
//
//   node AI_BOT_CPP/ByBot/Standalone/Typhon/tools/install.mjs            copy + compile
//   node AI_BOT_CPP/ByBot/Standalone/Typhon/tools/install.mjs --remove   uninstall
//
// It copies the single-file source to players/claude_fable52_typhon.cpp and
// compiles it with the game's own driver pipeline (src/drivers.mjs), exactly
// as the lobby's "import .cpp" button would. Nothing else in players/ or bin/
// is touched, and the eight stock drivers are left alone.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED = path.resolve(HERE, '..'), ROOT = path.resolve(SHARED, '../../../..');
const SOURCE = path.join(SHARED, 'CLAUDE_FABLE52_TYPHON.cpp');
const FILE = 'claude_fable52_typhon.cpp';
const target = path.join(ROOT, 'players', FILE);

if (process.argv.includes('--remove')) {
  // Only files that carry our own name: the source in players/ and every artefact the host built from it.
  const bin = path.join(ROOT, 'bin');
  const built = fs.existsSync(bin) ? fs.readdirSync(bin).filter(f => f.startsWith('claude_fable52_typhon.')).map(f => path.join(bin, f)) : [];
  for (const file of [target, ...built]) if (fs.existsSync(file)) { fs.rmSync(file); console.log('removed ' + path.relative(ROOT, file)); }
  process.exit(0);
}
if (!fs.existsSync(SOURCE)) throw new Error('Missing ' + SOURCE + ' - run tools/build.mjs first.');
if (fs.existsSync(target) && !fs.readFileSync(target, 'utf8').includes('TYPHON (提丰)')) throw new Error(target + ' exists and is not TYPHON; refusing to overwrite.');
fs.copyFileSync(SOURCE, target);
console.log('copied to ' + path.relative(ROOT, target));
const {compileDriver} = await import(pathToFileURL(path.join(ROOT, 'src', 'drivers.mjs')).href);
const info = await compileDriver(FILE, true);
console.log(`compiled: status=${info.status}${info.ms ? ' in ' + info.ms + ' ms' : ''}`);
console.log('Select "' + FILE + '" as the driver of any AI seat in the lobby.');
