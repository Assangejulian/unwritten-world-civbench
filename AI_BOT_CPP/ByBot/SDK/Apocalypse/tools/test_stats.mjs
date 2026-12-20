// 多局统计：天启轮换座位 vs 三个原版强 Bot，统计名次/分数
// 用法: node AI_BOT_CPP/ByBot/SDK/Apocalypse/tools/test_stats.mjs [回合数] [种子1,种子2,...]
import * as E from '../../../../../src/engine.mjs';
import {GameSimulation} from '../../../../../src/turns.mjs';
import {NativeDriverPool} from '../../../../../src/driver-pool.mjs';

const rounds = Number(process.argv[2] || 120);
const seeds = (process.argv[3] || 'STAT-A,STAT-B,STAT-C').split(',');
const rivals = ['01_astra.cpp', '02_legion.cpp', '08_foundry.cpp'];
const drivers = new NativeDriverPool();
const rows = [];
try {
  for (let si = 0; si < seeds.length; si++) {
    // 天启座位随局轮换（1..3，避开 0 号决策座）
    const apoSeat = 1 + (si % 3);
    const files = ['01_astra.cpp'];
    let ri = 0;
    for (let seat = 1; seat <= 3; seat++) files[seat] = seat === apoSeat ? '09_apocalypse.cpp' : rivals[ri++ % rivals.length === 0 ? 0 : ri - 1] && rivals[(seat + si) % 3];
    // 简单确定：座位1..3 依次放 天启/对手 轮换
    const order = ['09_apocalypse.cpp', '02_legion.cpp', '08_foundry.cpp'];
    for (let seat = 1; seat <= 3; seat++) files[seat] = order[(seat - 1 + si) % 3];
    const game = E.createGame({players: 4, size: 'small', seed: seeds[si], playMode: 'turns', barbarians: false, autosaveEnabled: false});
    game.players.forEach((p, i) => { p.driver.file = files[i]; });
    const sim = new GameSimulation(game, {execute: async (p, obs) => drivers.execute(p, obs), onRejected: () => {}});
    for (let r = 0; r < rounds && !game.winner; r++) await sim.endTurn(0, {force: true});
    sim.dispose();
    const scored = game.players.slice(1).map(p => ({file: files[p.id], score: E.score(game, p), cities: game.cities.filter(c => c.owner === p.id).length, techs: p.techs.length, civics: p.civics.length, alive: p.alive})).sort((a, b) => b.score - a.score);
    const rank = scored.findIndex(x => x.file === '09_apocalypse.cpp') + 1;
    rows.push({seed: seeds[si], apoSeat: files.indexOf('09_apocalypse.cpp'), rank, winner: game.winner, scored});
    console.log(`\n### seed=${seeds[si]} 天启座位=${files.indexOf('09_apocalypse.cpp')} 名次=${rank}/3 winner=${JSON.stringify(game.winner)}`);
    for (const s of scored) console.log('   ', JSON.stringify(s));
  }
} finally { drivers.dispose(); }
const ranks = rows.map(r => r.rank);
console.log('\n=== 汇总 ===');
console.log('天启名次:', ranks.join(','), ' 平均名次:', (ranks.reduce((a, b) => a + b, 0) / ranks.length).toFixed(2), ' 夺冠局:', ranks.filter(r => r === 1).length + '/' + ranks.length);
