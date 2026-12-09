// Annotations never enter a simulation snapshot, replay, API call, or shared save.
// The engine's per-new-game ID survives saves, unlike the seed which is reusable.
export const MAX_TACKS=256,MAX_LABEL=52;
export function tackScope(game,session,view){
  if(!game?.id||!session||!Number.isInteger(view)||view< -1||(view>=0&&!game.players?.[view])||game.visuals?.view!==view)return null;
  const role=session?.role;
  if(role==='seat'&&session.seat!==view)return null;
  // A host/observer looking through a civilization's fog is *not* that player.
  const player=view>=0&&game.players?.[view]?.manual&&role!=='host'&&role!=='observer';
  return 'hex-civ:map-tacks:v1:'+encodeURIComponent(game.id)+':'+(player?'seat:':'observer:')+view;
}
export const cleanLabel=s=>Array.from(typeof s==='string'?s.trim():'').slice(0,MAX_LABEL).join('');
export function readTacks(raw,hasType){
  const empty={shown:true,pins:[]};if(!raw)return empty;
  try{
    const data=JSON.parse(raw);if(!data||!Array.isArray(data.pins))return empty;
    const seen=new Set(),pins=[];
    for(const row of data.pins){
      if(pins.length>=MAX_TACKS)break;
      if(!row||!Number.isSafeInteger(row.tile)||row.tile<0||seen.has(row.tile)||!hasType(row.type))continue;
      seen.add(row.tile);pins.push({tile:row.tile,type:row.type,label:cleanLabel(row.label)});
    }
    return {shown:data.shown!==false,pins};
  }catch{return empty;}
}
