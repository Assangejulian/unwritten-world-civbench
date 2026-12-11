// The engine already records one chronological public-review sample per settlement.
// Do not include the private rival timeline in live state, or modify replay/save hashes.
const MAX_REVIEW_POINTS = 241;
export const BASE_REVIEW_KEYS = ['score', 'science', 'culture', 'gold', 'cities', 'population', 'military'];
// Positional slots are a save-format contract. Add new slots via a new version.
export const EXTRA_REVIEW_KEYS = ['food','production','faithRate','netGold','faith','techs','civics','districts','buildings','wonders','trade','tourism','domestic','visiting','diplomacy','space','wars','era','greatPeople','governors','religion'];
const REVIEW_VERSION = 1;
const MAX_EXTRA_SAMPLES = MAX_REVIEW_POINTS; // Do not persist more points than a chart can use.
const number = n=>Number.isFinite(n)&&Math.abs(n)<=1e12;

export function extraReviewDue(g) {
  if(g.winner && g.turn > g.winner.turn + 1) return false;
  const ledger=g.reviewMetrics;
  return !ledger || !!g.winner || (g.turn-1)%ledger.stride===0;
}
export function recordExtraReview(g,players) {
  const ledger=g.reviewMetrics??={version:REVIEW_VERSION,stride:Math.max(1,Math.ceil((g.maxTurns||2000)/(MAX_EXTRA_SAMPLES-2))),rows:[]};
  const row=[g.turn,...players];
  if(ledger.rows.at(-1)?.[0]===g.turn)ledger.rows[ledger.rows.length-1]=row;
  else if(ledger.rows.length>=MAX_EXTRA_SAMPLES)ledger.rows[ledger.rows.length-1]=row;
  else ledger.rows.push(row);
}
// Historical metrics affect no rules; an invalid or unknown ledger cannot block a save.
export function validateExtraReview(g) {
  const l=g.reviewMetrics;
  if(l===undefined)return;
  if(!l||l.version!==REVIEW_VERSION||!Number.isSafeInteger(l.stride)||l.stride<1||l.stride>20||
    !Array.isArray(l.rows)||l.rows.length>MAX_EXTRA_SAMPLES||l.rows.some((r,i)=>
      !Array.isArray(r)||r.length!==g.players.length+1||!Number.isSafeInteger(r[0])||r[0]<1||r[0]>g.turn||
      (i>0&&r[0]<=l.rows[i-1][0])||
      r.slice(1).some(p=>!Array.isArray(p)||p.length!==EXTRA_REVIEW_KEYS.length||p.some(n=>n!==null&&!number(n)))))delete g.reviewMetrics;
}
function sample(all) {
  return all.length <= MAX_REVIEW_POINTS ? all : Array.from({length:MAX_REVIEW_POINTS}, (_, i) => all[Math.round(i * (all.length - 1) / (MAX_REVIEW_POINTS - 1))]);
}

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
      for (const key of BASE_REVIEW_KEYS) if (number(p[key])) point[key] = p[key];
      if (Object.keys(point).length > 1) players.set(p.id, point);
    }
    if (players.size) turns.set(turn, {turn, players:[...players.values()]});
  }
  const all = [...turns.values()].sort((a,b)=>a.turn-b.turn);
  const byTurn=new Map(sample(all).map(row=>[row.turn,row]));
  // Sample original and new historical data independently: the added metrics may
  // start mid-match after upgrading an old save, and pre-upgrade values are unknown.
  const extra=game.reviewMetrics?.version===REVIEW_VERSION ? game.reviewMetrics.rows : [];
  for(const row of sample(extra.filter(r=>r[0]-1<=end))){
    const turn=row[0]-1;
    const values=new Map((turns.get(turn)?.players||[]).map(p=>[p.id,p]));
    const players=game.players.map(({id},i)=>{
      const p={...values.get(id),id};
      EXTRA_REVIEW_KEYS.forEach((k,j)=>{if(number(row[i+1]?.[j]))p[k]=row[i+1][j];});
      return p;
    });
    byTurn.set(turn,{turn,players});
  }
  const rows=[...byTurn.values()].sort((a,b)=>a.turn-b.turn);
  return {rows, end, total:all.length};
}
