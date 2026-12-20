// 追踪天启每回合的研究选择与进度（定位科研卡死）
// 用法: node AI_BOT_CPP/ByBot/SDK/Apocalypse/tools/test_trace.mjs [种子] [回合] [天启座位]
import * as E from '../../../../../src/engine.mjs';
import {GameSimulation} from '../../../../../src/turns.mjs';
import {NativeDriverPool} from '../../../../../src/driver-pool.mjs';

const seed = process.argv[2] || 'STAT-F';
const rounds = Number(process.argv[3] || 40);
const apoSeat = Number(process.argv[4] || 3);
const files = ['01_astra.cpp'];
{ const others = ['02_legion.cpp', '08_foundry.cpp']; let oi = 0;
  for (let seat = 1; seat <= 3; seat++) files[seat] = seat === apoSeat ? '09_apocalypse.cpp' : others[oi++]; }
const game = E.createGame({players: 4, size: 'small', seed, playMode: 'turns', barbarians: false, autosaveEnabled: false});
game.players.forEach((p, i) => { p.driver.file = files[i]; });
const drivers = new NativeDriverPool();
const sim = new GameSimulation(game, {
  execute: async (p, obs) => {
    const r = await drivers.execute(p, obs);
    if (p.id === apoSeat) {
      const study = r.orders.filter(a => a.type === 'research' || a.type === 'civic');
      console.log(`t${obs.turn} apo yields=${JSON.stringify(obs.player.yields)} research=${obs.player.research} prog=${JSON.stringify(obs.player.researchProgress)} civic=${obs.player.civic} -> ${JSON.stringify(study)}`);
    }
    return r;
  },
  onRejected: () => {},
});
try { for (let r = 0; r < rounds && !game.winner; r++) await sim.endTurn(0, {force: true}); }
finally { sim.dispose(); drivers.dispose(); }
const apo = game.players[apoSeat];
console.log('final techs:', apo.techs.join(','), ' research:', apo.research, ' progress:', JSON.stringify(apo.researchProgress));
