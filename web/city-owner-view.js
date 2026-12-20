// Neutral ownership is intentionally not a playable seat. Map and inspector
// share the published heraldry without inserting a synthetic player.
export const cityOwnerView=(game,owner)=>game?.players?.[owner]||(game?.freeCityFaction?.id===owner?game.freeCityFaction:undefined);

// Units can stand on foreign soil. Only use their own projected allegiance.
export function unitFactionName(game,unit,view=game.visuals?.view){
  const owner=unit.owner;
  if(owner===-1)return unit.mutiny?'叛军':'蛮族';
  if(game.freeCityFaction?.id===owner)return game.freeCityFaction.name;
  if(owner<0){
    const state=game.cityStates?.states.find(s=>-s.id-1===owner&&s.capturedBy==null);
    if(!state||view==null||view>=0&&state.met&&!state.met.includes(view))return '未知城邦';
    return state.name+'城邦';
  }
  const player=game.players[owner];
  if(!player||view==null||view>=0&&view!==owner&&!game.players[view]?.met?.includes(owner))return '未相遇文明';
  return player.short||player.name;
}
