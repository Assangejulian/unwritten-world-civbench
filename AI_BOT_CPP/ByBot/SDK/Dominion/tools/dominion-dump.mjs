import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGame, observation, applyOrders} from '../../../../../src/engine.mjs';
import {GameSimulation} from '../../../../../src/turns.mjs';
import {NativeDriverPool} from '../../../../../src/driver-pool.mjs';
import {runProcess, ROOT} from '../../../../../src/drivers.mjs';

const binary = path.join(ROOT, 'AI_BOT_CPP', 'ByBot/SDK/Dominion/bin', 'GROK_XHIGH_DOMINION.exe');
const watch = new Set((process.argv[2] || '6,12,18,24,30').split(',').map(Number));
const g = createGame({players: 4, size: 'small', seed: 'DOMINION-SOAK', playMode: 'turns', nativeTurns: true, barbarians: true, autosaveEnabled: false});
const seat = g.players[1];
const pool = new NativeDriverPool();
async function ask(obs) {
  const result = await runProcess(binary, [], {input: JSON.stringify(obs) + '\n', timeout: 2000, minimalEnv: true});
  return JSON.parse(result.stdout.trim());
}
const sim = new GameSimulation(g, {
  execute: async (p, obs) => {
    if (p.id !== seat.id) return pool.execute(p, obs);
    const response = await ask(obs);
    if (watch.has(obs.turn)) {
      const cities = obs.cities.map(c => ({
        id: c.id, pop: c.population, prod: c.production?.item, progress: c.production?.progress,
        yields: c.yields, loyalty: c.loyalty
      }));
      const produce = {};
      for (const a of obs.legalActions.filter(a => a.type === 'produce')) {
        const k = a.city;
        const row = {item: a.hint?.baseItem || a.item, turns: a.hint?.turns, urgency: a.hint?.defenseUrgency};
        (produce[k] ||= []).push(row);
      }
      const top = Object.fromEntries(Object.entries(produce).map(([k, rows]) => [k, rows.sort((a, b) => a.turns - b.turns).slice(0, 8)]));
      const units = obs.units.filter(u => ['scout','builder','settler','warrior','slinger'].includes(u.type)).map(u => {
        const acts = obs.legalActions.filter(a => a.unit === u.id);
        if (u.type === 'settler') {
          const sample = acts.slice(0, 4).map(a => ({type: a.type, keys: Object.keys(a.hint || {}).slice(0, 18), hint: a.hint}));
          return {id: u.id, type: u.type, tile: u.tile, n: acts.length, sample};
        }
        const kinds = [...new Set(acts.map(a => a.type))];
        const moves = acts.filter(a => a.type === 'move').map(a => ({
          tile: a.tile,
          exp: a.hint?.exploration, prog: a.hint?.improveProgress ?? a.hint?.settleProgress, dist: a.hint?.improveDistance ?? a.hint?.settleDistance,
          danger: a.hint?.danger, survey: a.hint?.surveyProgress
        })).sort((a, b) => (b.exp || 0) + (b.prog || 0) * 5 - ((a.exp || 0) + (a.prog || 0) * 5)).slice(0, 3);
        return {id: u.id, type: u.type, tile: u.tile, kinds, top: moves, chosen: response.orders.find(o => o.unit === u.id)?.type};
      });
      console.log(JSON.stringify({
        turn: obs.turn,
        gold: obs.player.gold, science: obs.player.yields?.science, culture: obs.player.yields?.culture,
        research: obs.player.research, civic: obs.player.civic,
        orders: response.orders.map(a => a.type + (a.item ? ':' + a.item : '') + (a.city != null ? '@' + a.city : '') + (a.unit != null ? '#u' + a.unit : '')),
        cities, units
      }));
    }
    return response;
  }
});
try {
  for (let n = 0; n < 45 && !g.winner; n++) await sim.stepNativeRound();
} finally { sim.dispose(); pool.dispose(); }
