// 单步调试：生成真实 observation 直接喂给 09 号驱动，打印 stderr 与耗时
import * as E from '../../../../../src/engine.mjs';
import {spawn} from 'node:child_process';
import {ROOT} from '../../../../../src/drivers.mjs';

const game = E.createGame({players: 4, size: 'small', seed: 'APOCALYPSE-TEST-1', playMode: 'turns', barbarians: false, autosaveEnabled: false});
const p = game.players[1];
p.driver.file = '09_apocalypse.cpp';
const obs = E.observation(game, p);
console.log('obs bytes:', JSON.stringify(obs).length, 'legalActions:', obs.legalActions.length, 'units:', obs.units.map(u => u.type));

for (const exe of ['bin/09_apocalypse.exe', 'bin/01_astra.exe']) {
  const t0 = Date.now();
  const r = await new Promise(resolve => {
    const child = spawn(exe, [], {cwd:ROOT, windowsHide:true, stdio: ['pipe', 'pipe', 'pipe']});
    let out = '', err = '';
    child.stdout.on('data', d => out += d);
    child.stderr.on('data', d => err += d);
    child.on('close', code => resolve({code, out, err}));
    child.stdin.end(JSON.stringify(obs) + '\n');
  });
  console.log(`\n=== ${exe} === ms=${Date.now() - t0} code=${r.code}`);
  console.log('stderr:', r.err.slice(0, 2000));
  console.log('stdout head:', r.out.slice(0, 600));
  try { const j = JSON.parse(r.out.trim()); console.log('orders:', j.orders.length, JSON.stringify(j.orders).slice(0, 400)); } catch (e) { console.log('JSON parse fail:', e.message); }
}
