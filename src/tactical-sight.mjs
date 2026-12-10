import {canonicalTileKey, UNITS, dist, isWater, unitTransport} from './rules.mjs';

export const TACTICAL_SIGHT_RULES=1;
export const terrainSightEnabled=g=>g.settings?.tacticalSightRules===TACTICAL_SIGHT_RULES;
const wooded=t=>t?.feature==='forest'||t?.feature==='jungle';
const height=t=>t?.terrain==='mountain'?3:Number(!!t?.hill)+Number(wooded(t));

function roundCube(q,r,s){
  let x=Math.round(q),y=Math.round(r),z=Math.round(s);
  if(Math.abs(q-x)>Math.abs(r-y)&&Math.abs(q-x)>Math.abs(s-z))x=-y-z;
  else if(Math.abs(r-y)>Math.abs(s-z))y=-x-z;
  return [x,y];
}

// Hex line of sight. Use the short wrapped image (both when tied), and
// test both sides of an exactly shared edge to avoid directional bias.
export function clearTerrainSight(map,from,to){
  if(!from||!to)return false;
  let best=Infinity,images=[];
  for(const shift of map.wrapX?[0,map.width,-map.width]:[0]){
    const q=to.q+shift,dq=q-from.q,dr=to.r-from.r,steps=Math.max(Math.abs(dq),Math.abs(dr),Math.abs(dq+dr));
    if(steps<best){best=steps;images=[q];}else if(steps===best)images.push(q);
  }
  if(best<=1)return true;
  const eye=from.hill?1:0;
  for(const targetQ of images){
    for(const epsilon of [1e-6,-1e-6]){
      let clear=true;
      for(let i=1;i<best;i++){
        const q=from.q+(targetQ-from.q)*i/best,r=from.r+(to.r-from.r)*i/best;
        const [x,y]=roundCube(q+epsilon,r+epsilon,-q-r-2*epsilon);
        const between=map.index?.[canonicalTileKey(x,y,map)];
        if(!between||height(between)>eye){clear=false;break;}
      }
      if(clear)return true;
    }
  }
  return false;
}

export const aerialSight=unit=>UNITS[unit.type]?.domain==='air'||UNITS[unit.type]?.support==='spotter';

// Ordinary direct fire must use the firing piece's own sight, not any ally's
// reveal. Keep the game's distinct aircraft/fleet strikes and its spotter role.
export function clearFiringLine(g,unit,target,viewer){
  if(!terrainSightEnabled(g)||UNITS[unit.type]?.domain==='air')return true;
  const from=g.map.tiles[unit.tile],map=g.map;
  if(clearTerrainSight(map,from,target))return true;
  if(!UNITS[unit.type]?.siege||UNITS[unit.type]?.domain==='sea')return false;
  return g.units.some(v=>v.owner===unit.owner&&v.hp>0&&UNITS[v.type]?.support==='spotter'&&!isWater(map.tiles[v.tile])&&
    !unitTransport(v,map.tiles[v.tile])&&(viewer==null||v.owner===viewer||g.players[viewer]?.visible.includes(v.tile))&&dist(from,map.tiles[v.tile],map)<=1);
}
