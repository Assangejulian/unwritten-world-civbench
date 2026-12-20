import {routeGuidance} from './campaign.mjs';
import {operationFor} from './ai.mjs';
import {DIRECTIONS,canonicalTileKey,dist,isWater,oceanTech,researchPath,TECHS,UNITS} from './rules.mjs';

// The only information about an unseen hex is whether it exists on the board.
// Route fields use remembered terrain. Moves still come from the legal action list.
export function contactExploration(g,p,obs){
  if(p.manual||!p.alive||p.met.length>=g.players.length-1||!obs.cities.length)return;
  const isolated=!p.met.length;
  const peace=!obs.opponents.some(o=>o.alive&&o.relation?.status==='war');
  const known=p.knownTiles,home=known[obs.cities[0].tile];
  let water=0;
  for(const id of p.explored)if(known[id]&&isWater(known[id]))water++;
  // A single neighbour on the same island tells us nothing about the next ocean.
  // Keep investing in maritime contact where water dominates the explored map.
  const maritime=water>=20&&(isolated||water*2>=p.explored.length);
  const ocean=oceanTech(g);
  if(maritime&&p.explored.length>=100&&!p.techs.includes(ocean)){
    const path=new Set(researchPath(TECHS,p.techs,ocean));
    for(const a of obs.legalActions)if(a.type==='research'&&path.has(a.item))a.hint.strategicValue+=32;
  }
  const surveyors=new Map();
  for(const u of obs.units){
    const s=UNITS[u.type];
    if(u.hp<70||u.linkedUnit!=null||u.moveOrder||operationFor(g,p,u.id))continue;
    if(u.type==='scout'||s.recon||(peace||maritime)&&s.domain==='sea'&&!s.civilian&&!s.airCapacity&&!s.submarine)surveyors.set(u.id,u);
  }
  const moves=[],ships=[];
  for(const a of obs.legalActions){
    const h=a.hint;
    // A distant enemy city can produce a generic siege path even for an unassigned
    // scout. Never divert a defender, a fleet, or troops close to the fighting.
    if(a.type==='move'&&h&&surveyors.has(a.unit)&&!h.defenseDuty&&!h.fleetActive&&
       (h.siegeDistance>=900||maritime&&h.siegeDistance>10&&!h.localCombat&&!h.danger&&!h.incomingDamage))moves.push(a);
    if(maritime&&peace&&a.type==='produce'&&h?.domain==='sea'&&!h.carrier&&!h.submarine&&!h.obsolete)ships.push(a);
  }
  if(!moves.length&&!ships.length)return;
  const goals=[];
  for(const id of p.explored){
    const t=known[id];if(!t)continue;
    let frontier=0;
    for(const [dq,dr] of DIRECTIONS){
      const n=g.map.index[canonicalTileKey(t.q+dq,t.r+dr,g.map)];
      if(n&&!known[n.id])frontier++;
    }
    // Prefer wide openings and avoid repeatedly circling small gaps near home.
    if(frontier)goals.push({tile:id,cost:(frontier===1?3:0)+(home?Math.max(0,12-dist(t,home,g.map))*.4:0)});
  }
  if(!goals.length)return;
  const routes=new Map();
  for(const a of moves){
    const u=surveyors.get(a.unit);
    if(!routes.has(u.id))routes.set(u.id,routeGuidance(g,p,u,goals,{explore:false,avoidOccupied:true}));
    const route=routes.get(u.id);
    if(route.distance(u.tile)<900&&route.distance(a.tile)<900)a.hint.surveyProgress=route.progress(u.tile,a.tile);
  }
  if(ships.length){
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
