// Neutral ownership is intentionally not a playable seat. Map and inspector
// share the published heraldry without inserting a synthetic player.
export const cityOwnerView=(game,owner)=>game?.players?.[owner]||(game?.freeCityFaction?.id===owner?game.freeCityFaction:undefined);
