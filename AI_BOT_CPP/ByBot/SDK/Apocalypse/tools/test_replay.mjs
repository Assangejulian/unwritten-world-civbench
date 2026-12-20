// 弱局复盘：逐回合跟踪天启的曲线与战争状态
// 用法: node AI_BOT_CPP/ByBot/SDK/Apocalypse/tools/test_replay.mjs [种子] [回合]
import * as E from '../../../../../src/engine.mjs';
import {GameSimulation} from '../../../../../src/turns.mjs';
import {NativeDriverPool} from '../../../../../src/driver-pool.mjs';

const seed = process.argv[2] || 'STAT-D';
const rounds = Number(process.argv[3] || 120);
const apoSeat = Number(process.argv[4] || 1);  // 天启座位（1..3），其余按 02/08 填充
const files = ['01_astra.cpp'];
{
  const others = ['02_legion.cpp', '08_foundry.cpp'];
  let oi = 0;
  for (let seat = 1; seat <= 3; seat++) files[seat] = seat === apoSeat ? '09_apocalypse.cpp' : others[oi++];
}
const game = E.createGame({players: 4, size: 'small', seed, playMode: 'turns', barbarians: false, autosaveEnabled: false});
game.players.forEach((p, i) => { p.driver.file = files[i]; });
const drivers = new NativeDriverPool();
const sim = new GameSimulation(game, {execute: async (p, obs) => drivers.execute(p, obs), onRejected: () => {}});
try {
  for (let r = 0; r < rounds && !game.winner; r++) {
    await sim.endTurn(0, {force: true});
    if ((r + 1) % 10 === 0) {
      const line = game.players.slice(1).map(p => {
        const wars = Object.entries(p.relations || {}).filter(([, v]) => v?.status === 'war').map(([k]) => k).join('+');
        return `${files[p.id].slice(0, 2)}:城${game.cities.filter(c => c.owner === p.id).length}/兵${game.units.filter(u => u.owner === p.id && !(u.type === 'settler' || u.type === 'builder')).length}/科${p.techs.length}/政${p.civics.length}/分${E.score(game, p)}/金${Math.round(p.gold)}${wars ? '/战' + wars : ''}`;
      }).join('  ');
      console.log(`t${game.turn} ${line}`);
    }
  }
  console.log('winner:', JSON.stringify(game.winner));
  // 天启城市明细
  const apo = game.players[apoSeat];
  for (const c of game.cities.filter(c => c.owner === apo.id)) console.log('  apo city', c.name, 'pop', c.population, 'prod', c.production?.item);
  console.log('apo techs:', apo.techs.join(','));
  console.log('apo civics:', apo.civics.join(','));
  console.log('apo yields:', JSON.stringify(E.empireYields ? {} : {}));
} finally { sim.dispose(); drivers.dispose(); }
