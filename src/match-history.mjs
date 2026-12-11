// The engine already records one chronological public-review sample per settlement.
// Do not include the private rival timeline in live state, or modify replay/save hashes.
const MAX_REVIEW_POINTS = 241;
const KEYS = ['score', 'science', 'culture', 'gold', 'cities', 'population', 'military'];

export function matchHistoryView(game) {
  if (!game.winner) return null;
  const end = Number.isSafeInteger(game.winner.turn) ? game.winner.turn : -1;
  const ids = new Set(game.players.map(p => p.id));
  const turns = new Map();
  for (const entry of Array.isArray(game.history) ? game.history : []) {
    // g.turn is incremented before recording: start=1, settled round 1=2.
    const turn = entry?.turn - 1;
    if (!Number.isSafeInteger(entry?.turn) || turn < 0 || turn > end || !Array.isArray(entry.players)) continue;
    const players = new Map();
    for (const p of entry.players) {
      if (!ids.has(p?.id) || players.has(p.id)) continue;
      const point = {id:p.id};
      for (const key of KEYS) if (Number.isFinite(p[key]) && Math.abs(p[key]) <= 1e12) point[key] = p[key];
      if (Object.keys(point).length > 1) players.set(p.id, point);
    }
    if (players.size) turns.set(turn, {turn, players:[...players.values()]});
  }
  const all = [...turns.values()].sort((a,b)=>a.turn-b.turn);
  const rows = all.length <= MAX_REVIEW_POINTS ? all : Array.from({length:MAX_REVIEW_POINTS}, (_, i) => all[Math.round(i * (all.length - 1) / (MAX_REVIEW_POINTS - 1))]);
  return {rows, end, total:all.length};
}
