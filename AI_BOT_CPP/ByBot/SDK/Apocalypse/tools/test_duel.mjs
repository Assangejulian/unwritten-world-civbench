// 临时实测脚本（验证用）：照 scripts/ai-unified-check.mjs 的 soak 结构
// 用法: node AI_BOT_CPP/ByBot/SDK/Apocalypse/tools/test_duel.mjs [回合数] [种子] [座位文件,逗号分隔]
import * as E from '../../../../../src/engine.mjs';
import {GameSimulation} from '../../../../../src/turns.mjs';
import {NativeDriverPool} from '../../../../../src/driver-pool.mjs';

const rounds = Number(process.argv[2] || 80);
const seed = process.argv[3] || 'APOCALYPSE-TEST-1';
// 注意：0 号是决策座（每回合 force 跳过，不跑 native driver），只当陪跑；
// 真正的 native 座位从 1 号开始。天启放 1 号位。
const files = (process.argv[4] || '01_astra.cpp,09_apocalypse.cpp,02_legion.cpp,08_foundry.cpp').split(',');
const game = E.createGame({players: files.length, size: 'small', seed, playMode: 'turns', barbarians: false, autosaveEnabled: false});
game.players.forEach((p, i) => { if (files[i]) p.driver.file = files[i]; });
const drivers = new NativeDriverPool();
const rejected = [];
const sim = new GameSimulation(game, {
  execute: async (p, obs) => drivers.execute(p, obs),
  onRejected: e => rejected.push(e?.type || 'unknown'),
});
const report = tag => {
  console.log(`-- ${tag} turn ${game.turn} winner=${JSON.stringify(game.winner)} --`);
  for (const p of game.players) console.log('  ', JSON.stringify({
    file: files[p.id], alive: p.alive,
    cities: game.cities.filter(c => c.owner === p.id).length,
    techs: p.techs.length, civics: p.civics.length,
    units: game.units.filter(u => u.owner === p.id).length,
    score: E.score(game, p), gold: Math.round(p.gold), failures: p.driver.failures,
  }));
};
try {
  for (let r = 0; r < rounds && !game.winner; r++) {
    await sim.endTurn(0, {force: true});
    if ((r + 1) % 20 === 0) report(`round ${r + 1}`);
  }
  report('final');
  console.log('rejected orders:', rejected.length);
} finally { sim.dispose(); drivers.dispose(); }
