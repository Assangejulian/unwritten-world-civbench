import {removeTradeRoutes} from './traders.mjs';
// Independent cities keep their canonical IDs, assets and local economies.
import {FREE_CITY_OWNER,isFreeCity} from './free-city-owner.mjs';
import {civilizationEra,dist,gamePace,UNITS,CITY_MAX_HP,cityWallCapacity,tileYield} from './rules.mjs';
import {tilesInRange} from './world.mjs';
import {cityUnderSiege} from './movement-rules.mjs';
import {transferCityTerritory} from './territory.mjs';

export const FREE_CITY_RULES=Object.freeze({minimumTurns:5,allegianceLimit:100,minimumLead:1,range:2});
const STAFF=Object.freeze({id:FREE_CITY_OWNER,techs:[],civics:[],policies:[]});
const time=g=>g.realtime?.time??g.turn*20;
const n=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const ownerKnown=(g,view,id)=>view<0||id===view||!!g.players[view]?.met.includes(id);

export function validateFreeCities(g){
  const owners=new Set(g.players.map(p=>p.id));
  const byId=new Map(g.cities.filter(isFreeCity).map(c=>[c.id,c]));
  for(const c of g.cities){
    const f=c.freeCity;
    if(!isFreeCity(c)){if(f!==undefined)throw Error('Invalid free city owner.');continue;}
    if(!f||typeof f!=='object'||Array.isArray(f)||f.version!==1||!owners.has(f.formerOwner)||!n(f.sinceTurn,1,g.turn)||!n(f.era,0,8)||
      !n(f.treasury,0,200)||!n(f.progress,0,FREE_CITY_RULES.allegianceLimit)||
      (f.claimant===null?f.progress!==0:!owners.has(f.claimant))||c.production||c.productionQueue||c.partialProduction||c.capturePending||c.activity||
      !g.map.tiles[c.tile]||g.map.tiles[c.tile].owner!==FREE_CITY_OWNER||g.map.tiles[c.tile].cityId!==c.id)throw Error('Invalid free city state.');
  }
  for(const t of g.map.tiles)if(t.owner===FREE_CITY_OWNER&&!byId.has(t.territoryCity??t.cityId??t.district?.city))throw Error('Invalid independent territory.');
}

export function secedeCity(g,c,ctx){
  const old=g.players[c.owner];if(!old)return;
  const era=civilizationEra(old);
  c.owner=FREE_CITY_OWNER;
  c.freeCity={version:1,formerOwner:old.id,sinceTurn:g.turn,era,treasury:16,claimant:null,progress:0};
  c.loyalty=0;c.occupation=0;delete c.specialists;delete c.specialistsAssigned;delete c.specialistMode;c.worked=[];
  transferCityTerritory(g,c,FREE_CITY_OWNER);
  if(g.heritage?.legacyOrders)delete g.heritage.legacyOrders[c.id];
  updateMinorCityOrigin(g,c);
  dropRouteAndPost(g,c);
  ctx.evict(g,c,FREE_CITY_OWNER);
  // The former ruler explicitly witnessed the political loss, even if no unit
  // remains nearby. This is remembered state, not continuing economic sight.
  old.knownCities[c.id]={id:c.id,name:c.name,owner:FREE_CITY_OWNER,tile:c.tile,isCapital:!!c.isCapital};
  for(const t of tilesInRange(g.map,g.map.tiles[c.tile],5))if(t.territoryCity===c.id&&old.knownTiles?.[t.id])old.knownTiles[t.id]={...old.knownTiles[t.id],owner:FREE_CITY_OWNER};
  old.planRevision=(old.planRevision||0)+1;ctx.knowledgeChanged?.(g,old);
  ctx.event(g,'conquest',c.name+' 脱离了 '+old.short+'，成为自由城市。',old.id,c.tile);
}
function updateMinorCityOrigin(g,c){
  const s=c.cityStateOrigin&&g.cityStates?.states.find(s=>s.id===c.cityStateOrigin);
  if(s)s.capturedBy=c.owner;
}
function dropRouteAndPost(g,c){
  removeTradeRoutes(g,r=>r.from===c.id||r.to===c.id);
  for(const s of g.espionage?.agents||[]){
    if(s.status==='mission'&&s.city===c.id){s.status='idle';s.city=null;s.mission=null;delete s.targetOwner;s.readyAt=time(g)+20;}
    if(s.sourcesCity===c.id){delete s.sourcesCity;delete s.sourcesUntil;}
  }
  for(const u of g.units)if(u.type==='envoy'&&u.envoy?.capital===c.id){
    u.envoy.protected=false;u.envoy.state='cancelled';delete u.activity;delete u.moveOrder;
  }
}

export function freeCityEconomy(g,c){
  const center=g.map.tiles[c.tile],sites=tilesInRange(g.map,center,3).filter(t=>t.territoryCity===c.id&&t.owner===FREE_CITY_OWNER&&t.id!==c.tile&&t.terrain!=='mountain'&&!t.district);
  const yields={food:3,production:0,gold:1,science:0,culture:0,faith:0,tourism:0,amenities:0};
  for(const work of sites.map(t=>({id:t.id,...tileYield(t,STAFF)})).sort((a,b)=>(b.food-a.food)*2+b.gold-a.gold+b.production-a.production||a.id-b.id).slice(0,c.population)){
    for(const key of ['food','production','gold'])yields[key]+=work[key]||0;
  }
  const staples=Math.max(1,Math.ceil(c.population*1.5));
  return {...yields,netFood:yields.food-staples};
}

const alignTime=g=>Math.max(4,Math.round(FREE_CITY_RULES.minimumTurns*gamePace(g).factor));
export const freeCityDefense=c=>35+(c.freeCity?.era||0)*6;
export function settleFreeCities(g,pressure,ctx){
  for(const c of g.cities.filter(isFreeCity)){
    const f=c.freeCity;if(f.sinceTurn>=g.turn)continue;
    const y=freeCityEconomy(g,c),center=g.map.tiles[c.tile];
    f.treasury=Math.min(200,f.treasury+Math.max(1,Math.floor(y.gold)));
    c.food=Math.max(0,Math.min(120,c.food+y.netFood));
    const growth=12+c.population*4;
    if(c.food>=growth&&c.population<20){c.food-=growth;c.population++;ctx.updateFollowers(g,c);}
    else if(c.food<=0&&y.netFood<0&&c.population>1&&g.turn%4===0){c.population--;ctx.updateFollowers(g,c);}
    const threats=g.units.filter(u=>u.owner>=0&&u.hp>0&&!UNITS[u.type]?.civilian&&UNITS[u.type]?.domain!=='air'&&!UNITS[u.type]?.submarine&&
      dist(g.map.tiles[u.tile],center,g.map)<=FREE_CITY_RULES.range&&!ctx.sheltered(g,u)&&ctx.visibleShot(g,center,g.map.tiles[u.tile]));
    if(c.hp>0&&c.walls>0&&threats.length){
      const target=threats.sort((a,b)=>dist(g.map.tiles[a.tile],center,g.map)-dist(g.map.tiles[b.tile],center,g.map)||a.hp-b.hp||a.id-b.id)[0];
      ctx.fire(g,c,target,freeCityDefense(c));
    }
    const recent=time(g)-(c.lastAttackedAt??-1000)<40;
    if(f.treasury>=4&&!cityUnderSiege(g,c)){
      const hp=Math.min(CITY_MAX_HP,c.hp+8),walls=recent?c.walls:Math.min(cityWallCapacity(c),c.walls+5);
      if(hp!==c.hp||walls!==c.walls){f.treasury-=4;c.hp=hp;c.walls=walls;}
    }
    // A rival must hold a sustained lead in real neighboring civilian pressure.
    // Withdrawn pressure can erase progress; active assaults stop affiliation.
    const seats=(pressure.get(c.id)?.foreignPressures||[]).filter(s=>g.players[s.owner]?.alive).sort((a,b)=>b.pressure-a.pressure||a.owner-b.owner);
    const lead=(seats[0]?.pressure||0)-(seats[1]?.pressure||0);
    if(recent||lead<FREE_CITY_RULES.minimumLead){
      f.progress=Math.max(0,f.progress-12);if(!f.progress)f.claimant=null;continue;
    }
    if(f.claimant!==seats[0].owner){f.claimant=seats[0].owner;f.progress=0;}
    f.progress=Math.min(FREE_CITY_RULES.allegianceLimit,f.progress+Math.min(25,Math.ceil(5+lead*2)));
    if(f.progress<FREE_CITY_RULES.allegianceLimit||g.turn-f.sinceTurn<alignTime(g))continue;
    const next=g.players[f.claimant];
    c.owner=next.id;c.loyalty=78;c.occupation=0;delete c.freeCity;
    transferCityTerritory(g,c,next.id);updateMinorCityOrigin(g,c);ctx.evict(g,c,next.id);
    next.planRevision=(next.planRevision||0)+1;
    ctx.event(g,'conquest',c.name+' 自愿加入了 '+next.short+'。',next.id,c.tile);
  }
}
export function freeCityView(g,c,view){
  const f=c.freeCity;if(!isFreeCity(c)||!f)return undefined;
  const claimant=ownerKnown(g,view,f.claimant)?f.claimant:null;
  return {sinceTurn:f.sinceTurn,era:f.era,minimumTurnsRemaining:Math.max(0,f.sinceTurn+alignTime(g)-g.turn),
    formerOwner:ownerKnown(g,view,f.formerOwner)?f.formerOwner:null,claimant,progress:claimant==null?undefined:f.progress,
    ...(view<0?{treasury:f.treasury}:{}),};
}
