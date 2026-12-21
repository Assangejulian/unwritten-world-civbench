import {unitDetected} from './movement-rules.mjs';
import {UNITS,dist,nuclearFootprint} from './rules.mjs';
import {protectedEnvoy} from './warfare.mjs';
import {fleetRange,fleetStrength,fleetReach,carrierFor} from './carrier-groups.mjs';
import {ownersAtWar as atWar} from './city-states.mjs';

export const maxUnitHp = type => UNITS[type]?.maxHp || 100;
export const attackRange = (g,u) => fleetRange(g,u);
export const canAttackUnit = (type,targetType) => UNITS[targetType]?.submarine ? !!UNITS[type]?.submarine || !!UNITS[type]?.antiSubmarine || UNITS[type]?.domain==='air'&&!UNITS[type]?.airOnly : UNITS[targetType]?.domain==='air' ? !!UNITS[type]?.antiAir : !UNITS[type]?.airOnly;
export {nuclearStock,nuclearRange,nuclearFootprint} from './rules.mjs';
export function cityAirBase(g,owner,tile){
  return tile?.cityId!=null&&tile.owner===owner&&g.cities.some(c=>c.id===tile.cityId&&c.tile===tile.id&&c.owner===owner);
}
export function airDefenders(g,owner,target,{visibleOnly=false,ballistic=false}={}){
  const time=g.realtime?.time??g.turn*20,p=g.players[owner];
  return g.units.filter(u=>{
    const spec=UNITS[u.type];if(u.hp<=0||!spec?.antiAir||!atWar(g,owner,u.owner)||u.activity||(u.attackUntil||0)>time||visibleOnly&&!p.visible.includes(u.tile))return false;
    if(ballistic)return spec.missileDefense&&dist(g.map.tiles[u.tile],target,g.map)<=spec.range;
    if(spec.domain!=='air')return dist(g.map.tiles[u.tile],target,g.map)<=spec.range;
    const base=g.map.tiles[u.tile],carrier=carrierFor(g,u),range=attackRange(g,u);
    const based=cityAirBase(g,u.owner,base)||base.owner===u.owner&&base.district?.item==='airport'&&!base.pillaged;
    if(visibleOnly)return (carrier||based)&&fleetReach(g,u,target,owner);
    if(carrier)return !carrier.activity&&fleetReach(g,u,target);
    const city=g.cities.find(c=>c.id===u.airPatrolCity&&c.owner===u.owner);
    return city&&based&&dist(base,g.map.tiles[city.tile],g.map)<=range&&dist(g.map.tiles[city.tile],target,g.map)<=3&&dist(base,target,g.map)<=range;
  }).sort((a,b)=>(UNITS[b.type].ranged||0)+fleetStrength(g,b,visibleOnly?owner:null)-(UNITS[a.type].ranged||0)-fleetStrength(g,a,visibleOnly?owner:null)||a.id-b.id).slice(0,3);
}
export function nuclearPreview(g,p,tile,item){
  const footprint=nuclearFootprint(g,tile,item),visible=new Set(p.visible),own=u=>u.owner===p.id,seen=u=>own(u)||(visible.has(u.tile)&&unitDetected(g,u,p.id));
  const units=g.units.filter(u=>footprint.includes(u.tile)&&u.hp>0&&UNITS[u.type].domain!=='air'&&!u.greatPerson&&!protectedEnvoy(u)&&seen(u));
  const cities=g.cities.filter(c=>footprint.includes(c.tile)&&seen(c));
  const facilities=footprint.map(id=>g.map.tiles[id]).filter(t=>(t.owner===p.id||visible.has(t.id))&&(t.improvement||t.district||t.fort)&&!t.pillaged);
  return {enemyCityValue:cities.filter(c=>!own(c)&&atWar(g,p.id,c.owner)).reduce((n,c)=>n+c.walls+c.hp*.5,0),friendlyFacilities:facilities.filter(t=>t.owner===p.id).length,footprint,friendlyUnits:units.filter(own).length,friendlyCities:cities.filter(own).length,
    neutral:facilities.some(t=>t.owner>=0&&t.owner!==p.id&&!atWar(g,p.id,t.owner))||units.some(u=>u.owner>=0&&!own(u)&&!atWar(g,p.id,u.owner))||cities.some(c=>!own(c)&&!atWar(g,p.id,c.owner)),
    enemyUnits:units.filter(u=>!own(u)&&atWar(g,p.id,u.owner)).length,enemyCities:cities.filter(c=>!own(c)&&atWar(g,p.id,c.owner)).length};
}
