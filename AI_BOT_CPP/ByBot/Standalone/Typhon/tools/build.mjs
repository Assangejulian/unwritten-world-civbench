// Build TYPHON.
// Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh.
//
//   node AI_BOT_CPP/ByBot/Standalone/Typhon/tools/build.mjs              amalgamate + compile
//   node AI_BOT_CPP/ByBot/Standalone/Typhon/tools/build.mjs --no-compile
//   node AI_BOT_CPP/ByBot/Standalone/Typhon/tools/build.mjs --out <exe>  extra copy (frozen version for A/B matches)
//
// 1. Joins src/*.hpp + src/main.cpp into the single file the game imports:
//      AI_BOT_CPP/ByBot/Standalone/Typhon/CLAUDE_FABLE52_TYPHON.cpp
// 2. Compiles that single file exactly the way the game does (bundled Zig,
//    -std=c++17 -O2 -g0 -DNDEBUG) into the bot-local bin directory.
//
// This script only ever writes files whose name starts with CLAUDE_FABLE52_TYPHON.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const NAME = 'CLAUDE_FABLE52_TYPHON';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const MINE = path.resolve(HERE, '..'), ROOT = path.resolve(MINE, '../../../..');
const SRC = path.join(MINE, 'src'), SINGLE = path.join(MINE, NAME + '.cpp');
const EXT = process.platform === 'win32' ? '.exe' : '';
const args = process.argv.slice(2);
if (path.basename(MINE) !== 'Typhon') throw new Error('Unexpected folder layout: ' + MINE);

function amalgamate() {
  const seen = new Set(), system = new Set(), body = [];
  const visit = file => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = fs.readFileSync(path.join(SRC, file), 'utf8').replace(/\r\n/g, '\n');
    const out = [];
    for (const line of text.split('\n')) {
      const local = /^\s*#include\s+"([^"]+)"/.exec(line);
      if (local) { visit(local[1]); continue; }
      const sys = /^\s*#include\s+<([^>]+)>/.exec(line);
      if (sys) { system.add(sys[1]); continue; }
      if (/^\s*#pragma\s+once/.test(line)) continue;
      out.push(line);
    }
    body.push(`// ---------------------------------------------------------------- ${file}`, out.join('\n').trim(), '');
  };
  visit('main.cpp');
  const head = [
    '// ============================================================================',
    '//  TYPHON (提丰) - native C++ opponent for Unwritten World / CivBench',
    '//',
    '//  Author / 署名: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh',
    '//',
    '//  Single-file build. Import this file in the lobby (C++ players panel), or run',
    '//  `node AI_BOT_CPP/ByBot/Standalone/Typhon/tools/install.mjs`. The readable sources',
    '//  live in AI_BOT_CPP/ByBot/Standalone/Typhon/src; regenerate this file with',
    '//  `node AI_BOT_CPP/ByBot/Standalone/Typhon/tools/build.mjs` instead of editing it.',
    '//',
    '//  Original work: no code from the bundled SDK brain (sdk/civ.hpp), from the',
    '//  stock drivers or from any other bot is used. Only the wire protocol is shared.',
    '// ============================================================================',
    '#ifdef _WIN32', '#include <fcntl.h>', '#include <io.h>', '#endif',
    ...[...system].filter(h => h !== 'fcntl.h' && h !== 'io.h').sort().map(h => `#include <${h}>`), ''];
  let text = head.join('\n') + '\n' + body.join('\n');
  // The platform block is hoisted above; drop the emptied copy left inside main.cpp.
  text = text.replace(/\n#ifdef _WIN32\n#endif\n/g, '\n');
  // Never clobber a file that is not ours (several sessions share AI_BOT_CPP).
  if (fs.existsSync(SINGLE) && !fs.readFileSync(SINGLE, 'utf8').includes('TYPHON (提丰)')) throw new Error(SINGLE + ' exists and is not a TYPHON build; refusing to overwrite.');
  fs.writeFileSync(SINGLE, text);
  return text;
}
function compiler() {
  if (process.env.CIV_CPP_COMPILER) return {exe: process.env.CIV_CPP_COMPILER, prefix: []};
  const tools = path.join(ROOT, 'tools');
  const folder = fs.existsSync(tools) && fs.readdirSync(tools).find(d => d.startsWith('zig-windows-x86_64-') || d.startsWith('zig-x86_64-windows-'));
  if (!folder) throw new Error('No C++ compiler: run Setup-Compiler.ps1 or set CIV_CPP_COMPILER.');
  return {exe: path.join(tools, folder, 'zig.exe'), prefix: ['c++']};
}

const text = amalgamate();
console.log(`amalgamated ${path.relative(ROOT, SINGLE)} (${text.length} bytes, ${text.split('\n').length} lines)`);
if (Buffer.byteLength(text) > 512 * 1024) throw new Error('Single file exceeds the 512 KB import limit.');
if (!args.includes('--no-compile')) {
  const tool = compiler(), outDir = path.join(MINE, 'bin');
  fs.mkdirSync(outDir, {recursive: true});
  // Link under a temporary name first: a running arena may hold the previous binary open.
  const exe = path.join(outDir, NAME + EXT), fresh = path.join(outDir, NAME + '.next' + EXT);
  const started = Date.now();
  const result = spawnSync(tool.exe, [...tool.prefix, '-std=c++17', '-O2', '-g0', '-DNDEBUG', '-I', path.join(ROOT, 'sdk'), SINGLE, '-o', fresh], {
    cwd: ROOT, encoding: 'utf8',
    env: {...process.env, ZIG_LOCAL_CACHE_DIR: path.join(ROOT, 'tools', 'cache'), ZIG_GLOBAL_CACHE_DIR: path.join(ROOT, 'tools', 'global-cache')}});
  for (const extra of ['.pdb', '.lib']) fs.rmSync(path.join(outDir, NAME + '.next' + extra), {force: true});
  if (result.status !== 0) { console.error(result.stderr || result.stdout); process.exit(1); }
  if (result.stderr.trim()) console.log(result.stderr.trim());
  try { fs.rmSync(exe, {force: true}); fs.renameSync(fresh, exe); }
  catch (error) { console.error(`could not replace ${exe} (${error.code}); the new binary is ${fresh}`); process.exit(2); }
  console.log(`compiled ${path.relative(ROOT, exe)} in ${Date.now() - started} ms`);
  const copy = args.indexOf('--out');
  if (copy >= 0 && args[copy + 1]) { fs.mkdirSync(path.dirname(path.resolve(args[copy + 1])), {recursive: true}); fs.copyFileSync(exe, path.resolve(args[copy + 1])); console.log('copied to ' + args[copy + 1]); }
}
