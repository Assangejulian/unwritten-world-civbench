import {routeGuidance} from './campaign.mjs';
import {DIRECTIONS,canonicalTileKey,dist,isWater,oceanTech,researchPath,TECHS,UNITS} from './rules.mjs';

// The only information about an unseen hex is whether it exists on the board.
// Route fields use remembered terrain. Moves still come from the legal action list.
export function contactExploration(g,p,obs){
  if(p.manual||!p.alive||p.met.length>=g.players.length-1||!obs.cities.length)return;
  const isolated=!p.met.length;
  const peace=!obs.opponents.some(o=>o.alive&&o.relation?.status==='war');
  const units=new Map(obs.units.map(u=>[u.id,u]));
  const surveyor=u=>{
    const s=UNITS[u.type];
    return u.hp>=70&&u.linkedUnit==null&&!u.moveOrder&&
      (u.type==='scout'||s.recon||peace&&s.domain==='sea'&&!s.civilian&&!s.airCapacity&&!s.submarine);
  };
  const moves=[],ships=[];
  for(const a of obs.legalActions){
    const h=a.hint;
    if(a.type==='move'&&h&&!h.defenseDuty&&!h.fleetActive&&h.siegeDistance>=900&&surveyor(units.get(a.unit)))moves.push(a);
    if(isolated&&peace&&a.type==='produce'&&h?.domain==='sea'&&!h.carrier&&!h.submarine&&!h.obsolete)ships.push(a);
  }
  const ocean=oceanTech(g),chart=isolated&&p.explored.length>=100&&!p.techs.includes(ocean);
  if(!moves.length&&!ships.length&&!chart)return;
  const known=p.knownTiles,home=known[obs.cities[0].tile],goals=[];
  let water=0;
  for(const id of p.explored){
    const t=known[id];if(!t)continue;
    if(isWater(t))water++;
    if(!moves.length&&!ships.length)continue;
    let frontier=0;
    for(const [dq,dr] of DIRECTIONS){
      const n=g.map.index[canonicalTileKey(t.q+dq,t.r+dr,g.map)];
      if(n&&!known[n.id])frontier++;
    }
    // Prefer wide openings and avoid repeatedly circling small gaps near home.
    if(frontier)goals.push({tile:id,cost:(frontier===1?3:0)+(home?Math.max(0,12-dist(t,home,g.map))*.4:0)});
  }
  if(chart&&water>=20){
    const path=new Set(researchPath(TECHS,p.techs,ocean));
    for(const a of obs.legalActions)if(a.type==='research'&&path.has(a.item))a.hint.strategicValue+=32;
  }
  if(!goals.length)return;
  const routes=new Map();
  for(const a of moves){
    const u=units.get(a.unit);
    if(!routes.has(u.id))routes.set(u.id,routeGuidance(g,p,u,goals,{explore:false}));
    const route=routes.get(u.id);
    if(route.distance(u.tile)<900&&route.distance(a.tile)<900)a.hint.surveyProgress=route.progress(u.tile,a.tile);
  }
  if(ships.length&&water>=20){
    const coast=goals.filter(goal=>isWater(known[goal.tile]));
    if(!coast.length)return;
    const ship={owner:p.id,type:ships[0].item,tile:obs.cities[0].tile};
    const route=routeGuidance(g,p,ship,coast,{explore:false});
    for(const a of ships){
      const city=obs.cities.find(c=>c.id===a.city);
      if(route.distance(city.tile)<900)a.hint.surveyVoyage=true;
    }
  }
}
