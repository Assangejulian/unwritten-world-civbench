export const MAP_FX_STORAGE='hex-civilizations-map-fx';
export const MAP_FX_DEFAULTS={water:2,blend:2,contact:2,lighting:1,panScale:0,detail:1,daylight:3,weather:1};
export const MAP_FX_KEYS=Object.keys(MAP_FX_DEFAULTS);
export const validEffect=(key,value)=>MAP_FX_KEYS.includes(key)&&Number.isInteger(value)&&
  value>=0&&value<=(key==='daylight'||key==='weather'?3:2);

// Both levels are real animated meshes. The two thresholds keep the
// currently loaded figure stable when a wheel gesture straddles the cutoff.
export function useFieldDetail(r,field=false){
  const detail=r.mapFx?.detail;
  if(detail===0)return true;
  if(detail===2||detail===undefined)return r.zoom<(field?1.62:1.43);
  if(r.movingCamera&&r.zoom<3.3)return true;
  return r.zoom<(field?2.32:2.1);
}

export function loadMapFx(){
  const fx={...MAP_FX_DEFAULTS};
  try{
    const saved=JSON.parse(localStorage.getItem(MAP_FX_STORAGE)||'null');
    for(const key of MAP_FX_KEYS)if(validEffect(key,saved?.[key]))fx[key]=saved[key];
  }catch{}
  return fx;
}
