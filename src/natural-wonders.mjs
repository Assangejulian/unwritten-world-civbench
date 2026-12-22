// Immutable landmarks, independently seeded placement and view-filtered local bonuses.
import {NATURAL_WONDERS,UNITS,naturalAuraYield,isWater,dist,developmentFactor} from './rules.mjs';
import {neighbors,tilesInRange,random} from './world.mjs';
const caches=new WeakMap();
const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
const fail=()=>{throw Error('Invalid natural wonder state.');};
const sourceKnown=(p,key)=>!p||(p.naturalDiscoveries||[]).includes(key);
const land=t=>!isWater(t)&&t.terrain!=='mountain';
export const canBuildTransportOn=t=>!!t&&!t.naturalWonder;
const WONDER_VERSION=2;

function rebuild(g){
  const landmarks=g.map.tiles.filter(t=>NATURAL_WONDERS[t.naturalWonder]),plots=new Map();
  for(const t of g.map.tiles)if(Object.hasOwn(t,'naturalAuras'))delete t.naturalAuras;
  for(const source of landmarks)if(NATURAL_WONDERS[source.naturalWonder].aura)for(const t of neighbors(g.map,source)){
    if(!plots.has(t.id))plots.set(t.id,[]);plots.get(t.id).push(source.naturalWonder);
  }
  for(const [id,keys]of plots){keys.sort();Object.defineProperty(g.map.tiles[id],'naturalAuras',{value:keys,enumerable:false,configurable:true});}
  const movement=landmarks.filter(t=>NATURAL_WONDERS[t.naturalWonder].perk?.unitMove);
  const result={landmarks,plots,movement};caches.set(g.map.tiles,result);return result;
}
const geometry=g=>caches.get(g.map.tiles)||rebuild(g);

function eligible(g,key,t){
  const spec=NATURAL_WONDERS[key];if(!spec?.terrains.includes(t.terrain))return false;
  const ns=neighbors(g.map,t),rule=spec.placement||{};
  if(rule.hill!==undefined&&!!t.hill!==rule.hill)return false;
  if(rule.river&&!t.river||rule.noRiver&&t.river)return false;
  if(rule.minLand&&ns.filter(land).length<rule.minLand||rule.minWater&&ns.filter(isWater).length<rule.minWater)return false;
  if(rule.minRock&&ns.filter(n=>n.hill||n.terrain==='mountain').length<rule.minRock)return false;
  if(rule.minTemperate&&ns.filter(n=>['grass','plains'].includes(n.terrain)||n.feature==='jungle').length<rule.minTemperate)return false;
  if(rule.minFlat&&ns.filter(n=>land(n)&&!n.hill).length<rule.minFlat)return false;
  if(rule.noWater&&ns.some(isWater))return false;
  if(rule.connectedRiver&&!ns.some(n=>n.river&&land(n)))return false;
  if(rule.nearRiver&&!t.river&&!ns.some(n=>n.river&&land(n)))return false;
  if(rule.nearCold&&!ns.some(n=>['snow','tundra','mountain'].includes(n.terrain)))return false;
  if(rule.nearDesert&&!ns.some(n=>n.terrain==='desert'))return false;
  if(rule.nearValley&&!t.river&&!ns.some(n=>n.river||['forest','jungle'].includes(n.feature)))return false;
  if(rule.nearWoodOrHill&&!ns.some(n=>n.hill||['forest','jungle'].includes(n.feature)))return false;
  if(rule.coastWithin&&!tilesInRange(g.map,t,rule.coastWithin).some(n=>n.terrain==='coast'))return false;
  return true;
}

// Host-side generation/test primitive; never registered as a player action.
export function placeNaturalWonder(g,key,id){
  const t=g.map.tiles[id];
  if(!g.naturalWonders?.enabled||!t||!eligible(g,key,t)||geometry(g).landmarks.some(n=>n.naturalWonder===key)||t.naturalWonder||t.cityId!=null||t.district||t.construction||t.improvement||t.fort||t.road||t.railroad||t.tunnel||t.roadPillaged||t.resource||t.camp||t.village||t.ruin||t.cityState||t.cityStateTerritory)throw Error('Invalid natural wonder placement.');
  t.naturalWonder=key;
  if(g.climate?.geography){const origins=g.climate.geography.volcanoes;if(NATURAL_WONDERS[key].volcano){if(!origins.includes(id))origins.push(id);}else g.climate.geography.volcanoes=origins.filter(value=>value!==id);}
  rebuild(g);return t;
}

export function initializeNaturalWonders(g,{populate=false,legacy=false}={}){
  if(g.naturalWonders){rebuild(g);return g.naturalWonders;}
  if(legacy)return undefined;
  const enabled=!legacy&&g.settings.naturalWondersEnabled!==false;
  g.naturalWonders={version:WONDER_VERSION,enabled};
  for(const p of g.players)p.naturalDiscoveries=[];
  if(populate&&enabled){
    const rng=random(g.seed+':natural-wonders:real35:v1'),keys=Object.keys(NATURAL_WONDERS);
    for(let i=keys.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[keys[i],keys[j]]=[keys[j],keys[i]];}
    const target=Math.max(2,Math.min(8,Math.round(Math.sqrt(g.map.tiles.length)/14)));
    const candidates=g.map.tiles.filter(t=>t.owner==null&&!t.cityState&&!t.cityStateTerritory&&!t.cityId&&!t.district&&!t.construction&&!t.improvement&&!t.fort&&!t.resource&&!t.camp&&!t.village&&!t.ruin&&g.map.starts.every(id=>dist(t,g.map.tiles[id],g.map)>5)&&!g.units.some(u=>u.tile===t.id));
    let count=0;
    for(const key of keys){
      if(count>=target)break;
      const available=candidates.filter(t=>eligible(g,key,t)&&!t.naturalWonder&&geometry(g).landmarks.every(n=>dist(t,n,g.map)>=8));
      if(available.length){placeNaturalWonder(g,key,available[Math.floor(rng()*available.length)].id);count++;}
    }
  }
  rebuild(g);return g.naturalWonders;
}

// The great majority of tiles have neither an aura nor a landmark. Expose
// the same keys (including redaction by undefined), without calculating an
// empty aura yield or spreading an entire tile into a temporary object.
const noNaturalTile=Object.freeze({naturalWonder:undefined,naturalYield:undefined});
export function naturalTileProjection(g,p,tile){
  if(!g.naturalWonders?.enabled)return {};
  const original=g.map.tiles[tile.id],auras=original?.naturalAuras;
  const key=original?.naturalWonder;
  if(!auras?.length&&!key)return noNaturalTile;
  const naturalWonder=key&&sourceKnown(p,key)?key:undefined;
  const keys=auras?.filter(k=>sourceKnown(p,k));
  if(!keys?.length)return naturalWonder?{naturalWonder,naturalYield:undefined}:noNaturalTile;
  const naturalYield=naturalAuraYield({...tile,naturalYield:undefined,naturalAuras:keys},p||{});
  return {naturalWonder,naturalYield:Object.keys(naturalYield).length?naturalYield:undefined};
}

export function discoverNaturalWonders(g,p,known,{event,era}={}){
  if(!g.naturalWonders?.enabled)return [];
  const found=geometry(g).landmarks.filter(t=>known.has(t.id)&&(!p.knownTiles?.[t.id]?.surveyed||p.visible.includes(t.id))&&!p.naturalDiscoveries.includes(t.naturalWonder));
  for(const t of found){
    const key=t.naturalWonder;p.naturalDiscoveries.push(key);
    p.cultureBank=(p.cultureBank||0)+Math.round(10*developmentFactor(g));
    era?.(g,p,key);event?.(g,'natural_wonder',`${p.short} 发现了自然奇观：${NATURAL_WONDERS[key].name}。`,p.id,t.id);
  }
  if(found.length)refreshNaturalKnowledge(g,p);
  return found.map(t=>t.naturalWonder);
}

function refreshNaturalKnowledge(g,p){
  if(!p.knownTiles)return;
  for(const id of geometry(g).plots.keys())if(p.knownTiles[id])Object.assign(p.knownTiles[id],naturalTileProjection(g,p,p.knownTiles[id]));
  for(const t of geometry(g).landmarks)if(p.knownTiles[t.id])Object.assign(p.knownTiles[t.id],naturalTileProjection(g,p,p.knownTiles[t.id]));
}

export function naturalAdjacency(g,p,tile,item){
  if(!g.naturalWonders?.enabled)return 0;
  return Math.min(4,neighbors(g.map,tile).reduce((sum,t)=>sum+(sourceKnown(p,t.naturalWonder)?NATURAL_WONDERS[t.naturalWonder]?.adjacency?.[item]||0:0),0));
}

export function cityHasNaturalWonder(g,p,city){
  return !!g.naturalWonders?.enabled&&geometry(g).landmarks.some(t=>sourceKnown(p,t.naturalWonder)&&t.owner===p.id&&dist(t,g.map.tiles[city.tile],g.map)<=3);
}

export function naturalUnitCombat(g,u,defending,opponent,viewer=null){
  // A viewer can estimate a civilization's bonuses, but cannot grant discoveries to a non-civilization.
  if(!g?.naturalWonders?.enabled||!g.players[u?.owner]||UNITS[u.type]?.civilian)return 0;
  const vp=viewer===null?g.players[u.owner]:g.players[viewer],ut=g.map.tiles[u.tile],spec=UNITS[u.type];
  if(!vp||!ut)return 0;
  let best=0;
  for(const t of geometry(g).landmarks){
    if(!sourceKnown(vp,t.naturalWonder)||dist(t,ut,g.map)>2)continue;
    const rule=NATURAL_WONDERS[t.naturalWonder]?.perk?.unitCombat;if(!rule)continue;
    if(rule.domain&&(spec.domain||'land')!==rule.domain)continue;
    if(rule.defending!==undefined&&!!defending!==rule.defending)continue;
    if(rule.hill&&!ut.hill)continue;
    if(rule.bonus>best)best=rule.bonus;
  }
  return best;
}

export function naturalUnitMove(g,u){
  if(!g?.naturalWonders?.enabled||!u||u.owner<0)return 0;
  const p=g.players[u.owner],ut=g.map.tiles[u.tile],spec=UNITS[u.type];
  if(!p||!ut||!spec)return 0;
  let best=0;
  for(const t of geometry(g).movement){
    if(!sourceKnown(p,t.naturalWonder)||dist(t,ut,g.map)>2)continue;
    const rule=NATURAL_WONDERS[t.naturalWonder]?.perk?.unitMove;if(!rule)continue;
    if(rule.domain&&(spec.domain||'land')!==rule.domain)continue;
    if(rule.kind==='religiousOrRecon'&&!(spec.religious||spec.recon||u.type==='scout'))continue;
    if(rule.bonus>best)best=rule.bonus;
  }
  return best;
}

export function naturalUnitHeal(g,u){
  if(!g?.naturalWonders?.enabled||!u||u.owner<0||UNITS[u.type]?.civilian)return 0;
  const p=g.players[u.owner],ut=g.map.tiles[u.tile];
  if(!p||!ut)return 0;
  let best=0;
  for(const t of geometry(g).landmarks){
    if(!sourceKnown(p,t.naturalWonder)||dist(t,ut,g.map)>2)continue;
    const h=NATURAL_WONDERS[t.naturalWonder]?.perk?.unitHeal||0;
    if(h>best)best=h;
  }
  return best;
}

const EMPTY_CITY_PERK=Object.freeze({flat:{},mult:{},housing:0,amenities:0,loyalty:0,cityHeal:0,cleanPower:0,religiousResistance:0,wonderAndDistrictProd:0,militaryProd:0,navalProd:0,spaceProd:0,routeBonus:null});
export function naturalCityBonuses(g,p,c){
  if(!g?.naturalWonders?.enabled||!p||!c)return EMPTY_CITY_PERK;
  const ct=g.map.tiles[c.tile];
  let out=null;
  for(const t of geometry(g).landmarks){
    if(t.owner!==p.id||!sourceKnown(p,t.naturalWonder))continue;
    const owns=t.territoryCity!=null?t.territoryCity===c.id:dist(t,ct,g.map)<=3;
    if(!owns)continue;
    const perk=NATURAL_WONDERS[t.naturalWonder]?.perk;if(!perk)continue;
    out??={flat:{},mult:{},housing:0,amenities:0,loyalty:0,cityHeal:0,cleanPower:0,religiousResistance:0,wonderAndDistrictProd:0,militaryProd:0,navalProd:0,spaceProd:0,routeBonus:null};
    for(const [k,v]of Object.entries(perk.cityFlat||{}))out.flat[k]=(out.flat[k]||0)+v;
    for(const [k,v]of Object.entries(perk.cityMult||{}))out.mult[k]=(out.mult[k]||0)+v;
    if(perk.housing)out.housing+=perk.housing;
    if(perk.amenities)out.amenities+=perk.amenities;
    if(perk.loyalty)out.loyalty+=perk.loyalty;
    if(perk.cityHeal)out.cityHeal+=perk.cityHeal;
    if(perk.cleanPower)out.cleanPower+=perk.cleanPower;
    if(perk.religiousResistance)out.religiousResistance=Math.min(.75,out.religiousResistance+perk.religiousResistance);
    if(perk.wonderAndDistrictProd)out.wonderAndDistrictProd+=perk.wonderAndDistrictProd;
    if(perk.militaryProd)out.militaryProd+=perk.militaryProd;
    if(perk.navalProd)out.navalProd+=perk.navalProd;
    if(perk.spaceProd)out.spaceProd+=perk.spaceProd;
    if(perk.routeBonus){out.routeBonus??={};for(const [k,v]of Object.entries(perk.routeBonus))out.routeBonus[k]=(out.routeBonus[k]||0)+v;}
  }
  return out||EMPTY_CITY_PERK;
}

const EMPTY_NAT_PERK=Object.freeze({compute:0,emissionCut:0,gp:{}});
export function naturalNationalBonuses(g,p){
  if(!g?.naturalWonders?.enabled||!p)return EMPTY_NAT_PERK;
  let out=null;
  for(const t of geometry(g).landmarks){
    if(t.owner!==p.id||!sourceKnown(p,t.naturalWonder))continue;
    const perk=NATURAL_WONDERS[t.naturalWonder]?.perk;if(!perk)continue;
    out??={compute:0,emissionCut:0,gp:{}};
    if(perk.compute)out.compute+=perk.compute;
    if(perk.emissionCut)out.emissionCut+=perk.emissionCut;
    if(perk.gp)for(const [k,v]of Object.entries(perk.gp))out.gp[k]=(out.gp[k]||0)+v;
  }
  return out||EMPTY_NAT_PERK;
}

export function naturalWonderView(g,view=-1){
  const p=view>=0?g.players[view]:null,enabled=!!g.naturalWonders?.enabled;
  return {enabled,discovered:p?(p.naturalDiscoveries||[]).length:null,discoveryReward:{culture:Math.round(10*developmentFactor(g)),eraPoints:2},landmarks:enabled?geometry(g).landmarks.filter(t=>sourceKnown(p,t.naturalWonder)).map(t=>({key:t.naturalWonder,tile:t.id,...NATURAL_WONDERS[t.naturalWonder]})):[]};
}

export function validateNaturalWonders(g){
  if(g.settings.naturalWondersEnabled!==undefined&&typeof g.settings.naturalWondersEnabled!=='boolean')fail();
  const state=g.naturalWonders,seen=new Set();
  if(state!==undefined&&(!plain(state)||![1,WONDER_VERSION].includes(state.version)||typeof state.enabled!=='boolean'))fail();
  for(const t of g.map.tiles){
    if(Object.hasOwn(t,'naturalYield')||Object.getOwnPropertyDescriptor(t,'naturalAuras')?.enumerable)fail();
    if(t.naturalWonder==null)continue;
    if(!state?.enabled||!NATURAL_WONDERS[t.naturalWonder]||seen.has(t.naturalWonder)||!NATURAL_WONDERS[t.naturalWonder].terrains.includes(t.terrain)||t.cityId!=null||t.district||t.construction||t.improvement||t.fort||t.resource||t.camp||t.village||t.ruin||t.cityState)fail();
    if(t.road||t.railroad||t.tunnel||t.roadPillaged){
      // V1 merchants could pave land landmarks and engineers could tunnel into mountain
      // landmarks from adjacent plots. Repair only shapes those two writers could produce.
      if(state.version!==1||t.road!==true||t.railroad||t.roadPillaged||!(land(t)&&!t.tunnel||t.terrain==='mountain'&&t.tunnel===true))fail();
      delete t.road;delete t.roadPillaged;delete t.tunnel;
      for(const p of g.players){const known=p.knownTiles?.[t.id];if(known){known.road=false;known.roadPillaged=false;delete known.tunnel;}}
    }
    seen.add(t.naturalWonder);
  }
  for(const p of g.players){
    if(!state){if(p.naturalDiscoveries!==undefined)fail();continue;}
    if(!Array.isArray(p.naturalDiscoveries)||new Set(p.naturalDiscoveries).size!==p.naturalDiscoveries.length||p.naturalDiscoveries.some(key=>!seen.has(key)))fail();
  }
  if(state?.enabled&&g.settings.naturalWondersEnabled===false)fail();
  if(state){state.version=WONDER_VERSION;rebuild(g);for(const p of g.players)refreshNaturalKnowledge(g,p);}
}
