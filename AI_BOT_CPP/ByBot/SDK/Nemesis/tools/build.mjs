// Build NEMESIS: amalgamate the readable sources into one self-contained .cpp,
// compile it with the project's bundled Zig C++ compiler, and optionally install
// a copy into players/ so it appears in the lobby's C++ driver list.
//
//   node AI_BOT_CPP/ByBot/SDK/Nemesis/tools/build.mjs            amalgamate + compile
//   node AI_BOT_CPP/ByBot/SDK/Nemesis/tools/build.mjs --install  also refresh players/10_nemesis.cpp
//   node AI_BOT_CPP/ByBot/SDK/Nemesis/tools/build.mjs --no-compile
import path from 'node:path';
import {readFile, writeFile, unlink, copyFile, mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {compiler, runProcess, ROOT} from '../../../../../src/drivers.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = new Set(process.argv.slice(2));
const botSource = (await readFile(path.join(here, '../src', 'nemesis_bot.cpp'), 'utf8')).replace(/\r\n/g, '\n');
const dataSource = (await readFile(path.join(here, '../src', 'nemesis_data.hpp'), 'utf8')).replace(/\r\n/g, '\n');

const dataInline = dataSource
  .replace(/^\/\/ Auto-generated.*\r?\n/, '')
  .replace(/^#pragma once\r?\n/m, '')
  .replace(/^#include <(string|vector|unordered_map|unordered_set)>\r?\n/gm, '');

const marker = '#else\n#include "nemesis_data.hpp"\n#endif';
if (!botSource.includes(marker)) throw new Error('amalgamation marker not found in nemesis_bot.cpp');
const single = botSource
  .replace('#include "civ.hpp"\n#ifdef NEMESIS_AMALGAMATED', '#include "civ.hpp"\n#define NEMESIS_AMALGAMATED 1\n#ifdef NEMESIS_AMALGAMATED')
  .replace(marker, '\n' + dataInline + '\n#endif');

const outCpp = path.join(here, '..', 'DEEPSEEK_V41_NEMESIS.cpp');
const outExe = path.join(here, '../bin', 'DEEPSEEK_V41_NEMESIS' + (process.platform === 'win32' ? '.exe' : ''));
await writeFile(outCpp, single, 'utf8');
console.log('amalgamated ->', outCpp, `(${(Buffer.byteLength(single) / 1024).toFixed(1)} KB)`);

if (args.has('--install')) {
  await mkdir(path.join(ROOT, 'players'), {recursive: true});
  const target = path.join(ROOT, 'players', '10_nemesis.cpp');
  await copyFile(outCpp, target);
  console.log('installed  ->', target);
}

if (!args.has('--no-compile')) {
  await mkdir(path.dirname(outExe), {recursive: true});
  const tool = await compiler();
  const result = await runProcess(tool.executable, [
    ...tool.prefix, '-std=c++17', '-O2', '-g0', '-DNDEBUG', '-I', path.join(ROOT, 'sdk'), outCpp, '-o', outExe
  ], {
    timeout: 300000, maxOutput: 256 * 1024,
    env: {ZIG_LOCAL_CACHE_DIR: path.join(ROOT, 'tools', 'cache'), ZIG_GLOBAL_CACHE_DIR: path.join(ROOT, 'tools', 'global-cache')}
  });
  if (result.code !== 0) throw new Error(result.stderr || result.stdout || `Compiler exited with ${result.code}`);
  for (const ext of ['.lib', '.pdb']) await unlink(outExe.replace(/\.exe$/i, '') + ext).catch(() => {});
  console.log(JSON.stringify({bot: 'NEMESIS', author: 'Devin (Cognition AI) · DeepSeek V4.1 Flash 1214 High', binary: outExe, ms: result.ms}, null, 2));
}
