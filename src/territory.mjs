import {returnWarhead} from './rules.mjs';
import {FREE_CITY_OWNER} from './free-city-owner.mjs';
import {dist} from './rules.mjs';
import {epochHooks} from './epoch-hooks.mjs';
import {reconcileCapitalWorkSlots} from './heritage.mjs';

export function initializeTerritories(g){
  const cities=new Map(g.cities.map(c=>[c.id,c]));
  for(const t of g.map.tiles){
    const pinned=t.cityId??t.district?.city;
    if(pinned!=null&&cities.has(pinned)){t.territoryCity=pinned;t.owner=cities.get(pinned).owner;if(t.fort)t.fort.owner=t.owner;continue;}
    if(t.owner==null)continue;
    if(t.territoryCity!=null){if(!cities.has(t.territoryCity))throw Error('Invalid territorial city.');t.owner=cities.get(t.territoryCity).owner;if(t.fort)t.fort.owner=t.owner;continue;}
    const nearest=g.cities.map(c=>({c,d:dist(t,g.map.tiles[c.tile],g.map)})).sort((a,b)=>a.d-b.d||a.c.id-b.c.id);
    // Repair old partial conquests only inside the captured city's nearest area.
    const captured=nearest[0];
    const city=captured?.d<=3&&captured.c.originalOwner===t.owner?captured.c:nearest.find(x=>x.c.owner===t.owner)?.c;
    if(city){t.territoryCity=city.id;t.owner=city.owner;if(t.fort)t.fort.owner=city.owner;}
  }
}
export function relocateCapital(g,playerId){
  const p=g.players[playerId];if(!p)return;
  const orig=p.originalCapital??(p.capital!==null&&g.cities.some(c=>c.id===p.capital&&c.isCapital&&c.originalOwner===p.id)?p.capital:null);
  if(orig!==null&&g.cities.some(c=>c.id===orig&&c.owner===playerId)){p.capital=orig;return;}
  if(p.capital!==null&&g.cities.some(c=>c.id===p.capital&&c.owner===playerId))return;
  const next=g.cities.filter(c=>c.owner===playerId).sort((a,b)=>b.population-a.population||a.id-b.id)[0];
  if(next)p.capital=next.id;
}
export function transferCityTerritory(g,city,newOwner){
  // An incoming owner keeps the city, not the former owner's work orders or per-item investments.
  city.production=null;delete city.productionQueue;delete city.partialProduction;
  delete city.workFocus;delete city.workLocks;
  delete city.loyaltyStatus;
  delete city.capturePending;
  delete city.occupationPlan;
  if(city.activity?.nuclearReserved){const launcher=g.players[city.activity.owner];if(launcher)returnWarhead(launcher,city.activity.action);}delete city.activity;city.attacked=false;
  for(const t of g.map.tiles)if(t.territoryCity===city.id||t.cityId===city.id||t.district?.city===city.id){t.owner=newOwner;t.territoryCity=city.id;if(t.fort)t.fort.owner=newOwner;}
  const wonderOwners=new Set();
  for(const w of Object.values(g.wonders))if(w.city===city.id){wonderOwners.add(w.owner);w.owner=newOwner;}
  if(wonderOwners.size){wonderOwners.add(newOwner);for(const owner of wonderOwners)epochHooks.refreshWonders?.(g,owner);}
  for(const p of g.players)for(const r of Object.values(p.governors?.roster||{}))if(r.city===city.id){r.city=null;r.establishedAt=0;}
  for(const u of g.units)if(u.airPatrolCity===city.id)delete u.airPatrolCity;
  for(const w of g.heritage?.works||[])if(w.transfer&&(w.transfer.city===city.id||w.city===city.id))delete w.transfer;
  for(const u of g.units)if(u.owner>=0&&u.owner!==newOwner&&g.players[u.owner]?.alive&&newOwner!==FREE_CITY_OWNER&&g.players[u.owner]?.relations?.[newOwner]?.status!=='war'&&g.map.tiles[u.tile]?.owner===newOwner)u.borderExitOwner=newOwner;
  for(const p of g.players)relocateCapital(g,p.id);
  reconcileCapitalWorkSlots(g);
}
