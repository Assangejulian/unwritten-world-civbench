// Never merge a delta from another world, perspective or revision.
export function mergeStateDelta(game,delta,revision,view){
  if(!game||delta.id!==game.id||delta.baseRevision!==revision||delta.view!==view)throw new Error('State delta requires a fresh snapshot.');
  const next={...game,...delta.fields};
  if(delta.visualAppend!==undefined){
    const old=game.visuals,patch=delta.visualAppend;
    if(view!==-1||old?.view!==view||!patch||Object.hasOwn(delta.fields,'visuals')||
      patch.epoch!==old.epoch||patch.baseSequence!==old.sequence||!Array.isArray(old.events)||
      !Number.isSafeInteger(patch.drop)||patch.drop<0||patch.drop>old.events.length||
      (old.events.length>0&&patch.drop===old.events.length)||
      !Array.isArray(patch.events)||!patch.events.length||!Number.isSafeInteger(patch.sequence)||
      patch.sequence!==old.sequence+patch.events.length||
      patch.events.some((event,i)=>event?.id!==old.sequence+i+1)||
      old.events.length-patch.drop+patch.events.length>1024)
      throw new Error('Visual history requires a fresh snapshot.');
    next.visuals={...old,sequence:patch.sequence,events:[...old.events.slice(patch.drop),...patch.events]};
  }
  if(delta.tiles.length){const tiles=game.map.tiles.slice();for(const tile of delta.tiles){if(!Number.isInteger(tile.id)||tile.id<0||tile.id>=tiles.length)throw new Error('Invalid tile delta.');tiles[tile.id]=tile;}next.map={...game.map,tiles};}
  return next;
}
