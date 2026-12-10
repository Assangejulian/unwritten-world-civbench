import {CIVICS, TECHS, researchCost} from './rules.mjs';

// Estimates the next settlement using only the published player projection.
// scienceBank/cultureBank there already include the corresponding heritage reserve.
export function estimateResearch(game, player, key, civic = false) {
  const catalogue = civic ? CIVICS : TECHS;
  const spec = Object.hasOwn(catalogue, key) ? catalogue[key] : null;
  const income = player.yields?.[civic ? 'culture' : 'science'] || 0;
  if (!spec) return {spec: null, income, turns: null};
  const progress = player[civic ? 'civicProgress' : 'researchProgress']?.[key] || 0;
  const boosted = (player[civic ? 'inspirations' : 'boosts'] || []).includes(key);
  const cost = researchCost(game, key, civic, boosted);
  const remaining = Math.max(0, cost - progress);
  const unfunded = Math.max(0, remaining - (player[civic ? 'cultureBank' : 'scienceBank'] || 0));
  // Even fully funded research settles at the next cycle, never at the current instant.
  const turns = unfunded === 0 ? 1 : income > 0 ? Math.max(1, Math.ceil(unfunded / income)) : null;
  return {spec, progress, boosted, cost, remaining, income, turns};
}
