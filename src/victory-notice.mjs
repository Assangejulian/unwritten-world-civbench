// Only consume a save's public snapshot, never the authoritative world. In
// particular, a rival's exact culture target can encode unmet players' culture.
import {VICTORY_TYPES,victoryWindowOpen} from './victory-rules.mjs';

const names = {culture:'文化',science:'科技',diplomacy:'外交',religion:'宗教',domination:'征服',score:'分数'};
const finite = (...values) => values.every(Number.isFinite);
const knownTo = (players, self) => players.filter(p => !self || p.id === self.id || self.met?.includes(p.id));
const metric = (label, value) => ({label, value});
const progress = (label, value, target) => metric(label, `${value} / ${target}`);

function cultureBounds(state, rival, known) {
  const other = state.players.filter(p => p.alive && p.id !== rival.id);
  const visiting = state.tourism?.find(t => t.player === rival.id)?.visiting;
  const defenders = state.tourism?.filter(t => known.some(p => p.id === t.player) && other.some(p => p.id === t.player)) || [];
  if (!Number.isFinite(visiting) || !defenders.length) return null;
  const complete = other.length === defenders.length;
  return {visiting, topDefense: Math.max(...defenders.map(t => t.domestic)), complete};
}

export function victoryThreatFor(state, view, paceFactor = 1) {
  if (view < 0 || state.winner) return null;
  const self = state.players.find(p => p.id === view);
  if (!self?.alive) return null;
  const known = knownTo(state.players, self);
  const enabled = new Set(state.settings?.victories || VICTORY_TYPES);
  const candidates = [];
  const add = (rival, type, amount, target, severity, unit) => {
    if (!enabled.has(type)) return;
    const remaining = Math.max(0, target - amount);
    candidates.push({player:rival.id, name:rival.name, type, label:names[type], current:amount, target, remaining, unit, severity});
  };
  for (const rival of known) {
    if (rival.id === view || !rival.alive || !rival.victory) continue;
    const v = rival.victory, {diplomacy,domination,religion,science} = v;
    if (enabled.has('culture') && victoryWindowOpen('culture',state.turn,paceFactor)) {
      const c = cultureBounds(state, rival, known);
      if (c) {
        const target = c.topDefense + 1;
        if (c.visiting >= 2 && 3 * c.visiting >= 2 * target && target - c.visiting <= 4) add(rival,'culture',c.visiting,target,Math.min(c.complete?1.1:.84,c.visiting / target),c.complete?'tourists':'known-tourists');
      }
    }
    const signal = state.scienceRace?.signals?.find(s => s.player === rival.id);
    const warnRounds = state.scienceRace?.warningRounds;
    if (signal && finite(warnRounds, signal.remaining, signal.distance, signal.target) && signal.remaining <= warnRounds) {
      add(rival,'science',signal.distance,signal.target,1.05 - .28 * signal.remaining / Math.max(1,warnRounds),'distance');
      if (enabled.has('science')) Object.assign(candidates.at(-1),{eta:signal.remaining,clock:state.settings?.playMode==='turns'?'turns':'periods'});
    } else if (!state.scienceRace && science && science.total >= 3 && science.stage >= science.total - 1) add(rival,'science',science.stage,science.total,.8,'projects');
    if (diplomacy?.target > 0 && diplomacy.points >= diplomacy.target-3) add(rival,'diplomacy',diplomacy.points,diplomacy.target,diplomacy.points/diplomacy.target,'points');
    if (domination?.owned >= 2 && domination.total > 1 && domination.owned / domination.total >= .75) add(rival,'domination',domination.owned,domination.total,domination.owned/domination.total,'capitals');
    if (victoryWindowOpen('religion',state.turn,paceFactor) && religion?.converted >= 2 && religion.total > 1 && religion.converted / religion.total >= .75) add(rival,'religion',religion.converted,religion.total,religion.converted/religion.total,'civilizations');
  }
  candidates.sort((a,b) => b.severity - a.severity || a.player - b.player || a.type.localeCompare(b.type));
  if (!candidates.length) return null;
  const {severity,...notice}=candidates[0];
  return notice;
}

export function victoryOutcomeFor(state, view) {
  if (!state.winner) return null;
  const winner = state.players.find(p => p.id === state.winner.player);
  const self = state.players.find(p => p.id === view);
  const known = knownTo(state.players, self);
  // The winner is publicly announced; unseen standings are not inferred.
  if (!winner || !known.some(p => p.id === winner.id)) return null;
  const {type,score} = state.winner, v = winner.victory;
  if (type === 'culture') {
    const culture = cultureBounds(state, winner, known);
    if (culture) {
      const {visiting,topDefense,complete} = culture;
      const domestic = self && self.id !== winner.id && state.tourism?.find(t => t.player === self.id)?.domestic;
      const useSelf = Number.isFinite(domestic) && (!complete || domestic === topDefense);
      return {
        primary:metric('外来游客',visiting),
        comparison:metric(useSelf?'我方国内游客':complete?'对手最高国内游客':'已知对手最高国内游客',useSelf?domestic:topDefense),
        note:complete?'外来游客超过所有对手的国内游客。':null
      };
    }
  } else if (type === 'science') {
    const e = v?.science?.expedition;
    if (e && finite(e.distance,e.target)) return {primary:progress('星际远征航程',e.distance,e.target),note:'星际远征抵达目的地。'};
    if (v?.science) return {primary:progress('太空项目',v.science.stage,v.science.total)};
  } else if (type === 'diplomacy' && v?.diplomacy) {
    return {primary:progress('外交胜利点',v.diplomacy.points,v.diplomacy.target)};
  } else if (type === 'religion' && v?.religion) {
    return {primary:progress('已转化文明',v.religion.converted,v.religion.total)};
  } else if (type === 'domination' && v?.domination) {
    const {owned,total} = v.domination;
    return owned === total ? {primary:progress('控制的原始首都',owned,total)} :
      {primary:metric('存续文明',state.players.filter(p => p.alive).length),note:'最后存续的文明赢得征服胜利。'};
  } else if (type === 'score') {
    const rival = known.filter(p => p.id !== winner.id && p.alive && Number.isFinite(p.score)).sort((a,b) => b.score - a.score || a.id - b.id)[0];
    return {primary:metric('最终分数',score),...(rival?{comparison:metric(`${rival.name}得分`,rival.score)}:{}), note:`已到达 ${state.winner.turn} 回合上限。`};
  }
  return {primary:metric('最终分数',score)};
}
