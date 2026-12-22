import {nuclearTotal,accord,addUnitExperience,developedLuxury} from './rules.mjs';
import {effectiveSupplies} from './peace-terms.mjs';
import {ageHeritage} from './ages.mjs';
import {WONDERS} from './rules.mjs';
// 纪元律典 runtime: collects effect sources (technologies, civics, policy cards and combos, government and
// government legacies, leader signatures, wonder legends, Great Person legacies, timed buffs), evaluates
// conditions and scalers, applies bounded triggered rewards and runs the per-period bookkeeping
// (legacies, era moments, data-driven eurekas/inspirations, public opinion and cyber operations).
import {tradeDestination,countsForTrade} from './trade-destinations.mjs';
import {TECHS,CIVICS,POLICIES,GOVERNMENTS,UNITS,BUILDINGS,RESOURCES,POWER_PLANTS,civilizationEra,dist,nationalEffects,epochPlayerSpecs,militaryPolicyMultiplier,resourceRevealed} from './rules.mjs';
import {GOVERNMENT_DESIGN} from './epoch-data.mjs';
import {LEADER_SIGNATURES,WONDER_DESIGN,NEW_GREAT_PEOPLE,GP_EPOCH_LEGACIES} from './epoch-content.mjs';
import {GREAT_PEOPLE} from './heritage-data.mjs';
import {hasBuilding,baseItem,buildingOperational,uniqueEnabled} from './unique-content.mjs';
import {neighbors} from './world.mjs';
import {suzerain} from './city-states.mjs';
import {cityOpinion,opinionLoyalty,updateOpinion} from './opinion.mjs';
import {initializeCyber,cyberTurn,cyberCityEffects,cyberUnitPenalty,computeOf} from './cyber.mjs';

const time=g=>g.realtime?.time??g.turn*20;
const water=t=>t&&(t.terrain==='coast'||t.terrain==='ocean');
const GP_LEGACY=new Map([...NEW_GREAT_PEOPLE.filter(v=>v.epoch).map(v=>[v.key,v.epoch]),...Object.entries(GP_EPOCH_LEGACIES)]);
const RENEWABLE=['powerplant','hydroplant','windplant','solarplant'];
const EMPTY=Object.freeze({});
const BLANK=Object.freeze({version:1,legacies:Object.freeze([]),buffs:Object.freeze([]),counters:Object.freeze({}),cool:Object.freeze({}),flags:Object.freeze({}),govPeriods:Object.freeze({}),partners:Object.freeze([]),era:null,fired:Object.freeze({})});
// Read paths never create state, so restoring an old save is byte-stable until the next real event.
export const readEpochState=p=>p.epochState||BLANK;
export function epochState(p){
 const s=p.epochState??={version:1,legacies:[],buffs:[],counters:{},cool:{},flags:{},govPeriods:{},partners:[],era:null,fired:{}};
 s.legacies??=[];s.buffs??=[];s.counters??={};s.cool??={};s.flags??={};s.govPeriods??={};s.partners??=[];s.fired??={};return s;
}
export function validateEpoch(g){
 for(const p of g.players){const s=p.epochState;if(s===undefined)continue;
  const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v),num=v=>Number.isFinite(v)&&Math.abs(v)<1e9;
  if(!object(s)||s.version!==1||!Array.isArray(s.legacies)||s.legacies.length>64||s.legacies.some(k=>typeof k!=='string'||k.length>80)||!Array.isArray(s.buffs)||s.buffs.length>24||
   [s.counters,s.cool,s.flags,s.govPeriods,s.fired].some(o=>o!==undefined&&(!object(o)||Object.keys(o).length>400||Object.values(o).some(v=>!num(v)&&typeof v!=='boolean')))||
   s.buffs.some(b=>!object(b)||typeof b.id!=='string'||!num(b.until)||!object(b.spec))||!Array.isArray(s.partners)||s.partners.length>32)throw Error('Invalid epoch rules state.');
  for(const c of g.cities)if(c.owner===p.id&&c.epochPerm!==undefined&&(!object(c.epochPerm)||Object.values(c.epochPerm).some(v=>!num(v)||v<0||v>60)))throw Error('Invalid permanent city yields.');
  if(p.epochWonder!==undefined&&(!object(p.epochWonder)||typeof p.epochWonder.sig!=='string'||!object(p.epochWonder.national)||!Array.isArray(p.epochWonder.tiles)||p.epochWonder.tiles.length>32))throw Error('Invalid epoch wonder share.');
  for(const c of g.cities)if(c.owner===p.id&&c.opinion!==undefined&&(!object(c.opinion)||['local','own','foreign','net'].some(k=>!num(c.opinion[k]))))throw Error('Invalid city opinion.');
 }
 if(g.cyber!==undefined)initializeCyber(g);
}
// ------------------------------------------------------------------ sources
function ownedWonders(g,p){const out=[];for(const [key,w]of Object.entries(g.wonders||{})){if(!WONDER_DESIGN[key])continue;const c=g.cities.find(c=>c.id===w.city);if(c&&c.owner===p.id)out.push(key);}return out;}
const sourceCache=new WeakMap();
export function epochSources(g,p){
 const s=readEpochState(p),now=time(g),wonders=ownedWonders(g,p),buffs=s.buffs.filter(b=>b.until>now);
 const key=[p.techs.join(),p.civics.join(),p.policies.join(),p.government,s.legacies.join(),buffs.map(b=>b.id).join(),wonders.join(),p.leaderKey,p.leaderRulesVersion].join('|');
 const hit=sourceCache.get(p);if(hit&&hit.key===key)return hit.list;
 const list=[],add=(id,label,spec,militaryPolicy=false)=>{if(spec)list.push({id,label,spec,militaryPolicy});};
 for(const k of p.techs)add('t:'+k,TECHS[k]?.name,TECHS[k]?.epoch);
 for(const k of p.civics)add('c:'+k,CIVICS[k]?.name,CIVICS[k]?.epoch);
 for(const k of p.policies){const spec=POLICIES[k];if(!spec)continue;const military=spec.type==='military';add('p:'+k,spec.name,spec.epoch,military);if(spec.combo&&spec.combo.with.every(w=>p.policies.includes(w)))add('combo:'+k,spec.combo.name,spec.combo.epoch,military);}
 add('g:'+p.government,GOVERNMENTS[p.government]?.name,GOVERNMENTS[p.government]?.epoch);
 for(const legacy of s.legacies){const [kind,id]=legacy.split(':');if(kind==='gov')add(legacy,GOVERNMENT_DESIGN[id]?.legacy?.name,GOVERNMENT_DESIGN[id]?.legacy?.e);if(kind==='gp')add(legacy,id,GP_LEGACY.get(id));}
 if(uniqueEnabled(p)&&LEADER_SIGNATURES[p.leaderKey])add('l:'+p.leaderKey,LEADER_SIGNATURES[p.leaderKey].name,LEADER_SIGNATURES[p.leaderKey].e);
 for(const w of wonders)add('w:'+w,w,WONDER_DESIGN[w]);
 for(const b of buffs)add('b:'+b.id,b.name,b.spec);
 sourceCache.set(p,{key,list});return list;
}
// ------------------------------------------------------------------ national context
// Suzerain is a view projection, not an authoritative field. Resolve only
// when a rule needs it: envoy and war orders can change it within a turn.
function suzerainCount(g,p){
 let count=0;
 for(const state of g.cityStates?.states||[])if(suzerain(g,state)===p.id)count++;
 return count;
}
function nation(g,p){
 const entry=scope&&scope.g===g?scope:null;
 const sig=(p.met||[]).length+'|'+p.techs.length+'|'+p.civics.length+'|'+p.policies.join()+'|'+p.government+'|'+Object.values(p.relations||{}).map(r=>r.status[0]).join('')+'|'+(p.religion??'');let n=entry?.map.get(p.id);if(n&&n.sig===sig)return n;
 const rel=Object.entries(p.relations||{}),own=g.cities.filter(c=>c.owner===p.id);
 const wars=rel.filter(([,r])=>r.status==='war').length,now=time(g);
 const friendly=rel.filter(([id,r])=>r.status==='alliance'||Math.min(r.friendUntil||0,g.players[id]?.relations?.[p.id]?.friendUntil||0)>now).length;
 const foreignRoutes=g.routes.filter(r=>r.owner===p.id&&countsForTrade(g,r,'foreignRoute')).length;
 const capital=own.find(c=>c.id===p.capital)||own[0];
 n={war:wars>0,wars,friends:friendly,allies:rel.filter(([,r])=>r.status==='alliance').length,met:(p.met||[]).length,foreignRoutes,cities:own.length,
  era:civilizationEra(p),allLoyal:own.length>0&&own.every(c=>c.loyalty>=75),noAlliance:!rel.some(([,r])=>r.status==='alliance'),
  greatPeople:(p.greatPeople?.retired||[]).length,
  naval:g.units.filter(u=>u.owner===p.id&&u.hp>0&&UNITS[u.type]?.domain==='sea'&&!UNITS[u.type].civilian).length,
  aheadCivs:(p.met||[]).filter(id=>g.players[id]?.alive&&g.players[id].techs.length>p.techs.length).length,nukes:nuclearTotal(p),
  capital,compute:computeOf(g,p),tier:p.age?.tier||'normal',
  cards:{military:0,economic:0,diplomatic:0,wildcard:0},sig};
 for(const k of p.policies){const t=POLICIES[k]?.type;if(t)n.cards[t]++;}
 entry?.map.set(p.id,n);return n;
}
// ------------------------------------------------------------------ city conditions and scalers
function cityContext(g,p,c){const t=g.map.tiles[c.tile];return {g,p,c,t,n:nation(g,p)};}
function cityCondition(x,w){
 const {g,p,c,t,n}=x;if(w.startsWith('!'))return !cityCondition(x,w.slice(1));
 if(w.startsWith('b:'))return buildingOperational(g,c,w.slice(2),BUILDINGS);
 if(w.startsWith('gov:'))return p.government===w.slice(4);if(w.startsWith('policy:'))return p.policies.includes(w.slice(7));
 switch(w){
  case 'capital':return c.id===p.capital;case 'coast':return neighbors(g.map,t).some(water);case 'river':return !!t.river;case 'hill':return !!t.hill;
  case 'peace':return !n.war;case 'war':return n.war;case 'religion':return !!p.religion&&c.religion===p.id;case 'occupied':return c.occupation>0;case 'settled':return !(c.occupation>0);
  case 'loyal':return c.loyalty>=75;case 'unrest':return c.loyalty<50;case 'big':return c.population>=10;case 'small':return c.population<=6;
  case 'frontier':return g.cities.some(o=>o.owner!==p.id&&dist(g.map.tiles[o.tile],t,g.map)<=4);
  case 'core':return !!n.capital&&dist(g.map.tiles[n.capital.tile],t,g.map)<=6;case 'remote':return !!n.capital&&dist(g.map.tiles[n.capital.tile],t,g.map)>=9;
  case 'wonder':return Object.values(g.wonders||{}).some(v=>v.city===c.id);case 'greatWork':return (g.heritage?.works||[]).some(v=>v.city===c.id&&v.slot!=null&&!v.transfer);
  case 'powered':return POWER_PLANTS.some(k=>buildingOperational(g,c,k,BUILDINGS));case 'renewable':return RENEWABLE.some(k=>buildingOperational(g,c,k,BUILDINGS));
  case 'garrison':return g.units.some(u=>u.owner===p.id&&u.hp>0&&u.tile===c.tile&&!UNITS[u.type]?.civilian);
  case 'governor':return Object.values(p.governors?.roster||{}).some(r=>r?.city===c.id&&(r.establishedAt??0)<=time(g));
  case 'golden':return n.tier==='golden'||n.tier==='heroic';case 'dark':return n.tier==='dark';
  case 'mountain':return neighbors(g.map,t).some(v=>v.terrain==='mountain');case 'desert':return t.terrain==='desert';case 'tundra':return t.terrain==='tundra'||t.terrain==='snow';
  case 'allLoyal':return n.allLoyal;case 'noAlliance':return n.noAlliance;case 'noForeignRoutes':return n.foreignRoutes===0;case 'many':return c.districts.length>=4;
  case 'campusMountain':return c.districts.some(d=>baseItem(d.item)==='campus'&&!g.map.tiles[d.tile].pillaged&&neighbors(g.map,g.map.tiles[d.tile]).some(v=>v.terrain==='mountain'));
 }
 return false;
}
const WORKED={mine:t=>t.improvement==='mine',farm:t=>t.improvement==='farm',pasture:t=>t.improvement==='pasture',plantation:t=>t.improvement==='plantation',camp:t=>t.improvement==='camp',
 fishery:t=>t.improvement==='fishery',quarry:t=>t.improvement==='quarry',lumbermill:t=>t.improvement==='lumbermill',hill:t=>!!t.hill,forest:t=>t.feature==='forest',jungle:t=>t.feature==='jungle',
 luxury:developedLuxury,strategic:t=>RESOURCES[t.resource]?.category==='strategic'&&!!t.improvement,oil:t=>t.resource==='oil'&&!!t.improvement,coast:water};
function scalar(x,per){
 const {g,p,c,t,n}=x;
 if(per.startsWith('worked:')){const f=WORKED[per.slice(7)];return f?(c.worked||[]).filter(id=>{const v=g.map.tiles[id];return v&&!v.pillaged&&f(v);}).length:0;}
 if(per.startsWith('counter:'))return readEpochState(p).counters[per.slice(8)]||0;
 if(per.startsWith('cards:'))return n.cards[per.slice(6)]||0;
 switch(per){
  case 'luxuries':{
   // National bonuses count distinct available goods, including imported and
   // shared supplies. A local building still requires a local development.
   if(n.luxuries===undefined){
    const goods=x.supplies??(scope?.g===g&&scope.resources?scope.resources(g,p):effectiveSupplies(g)[p.id]);
    n.luxuries=Object.keys(goods).filter(k=>goods[k]>0&&RESOURCES[k]?.category==='luxury').length;
   }
   return n.luxuries;
  }
  case 'population':return c.population;case 'districts':return c.districts.filter(d=>!g.map.tiles[d.tile].pillaged).length;case 'buildings':return c.buildings.length;
  case 'wonders':return Object.values(g.wonders||{}).filter(v=>v.city===c.id).length;case 'greatWorks':return (g.heritage?.works||[]).filter(v=>v.city===c.id&&v.slot!=null&&!v.transfer).length;
  case 'routes':case 'domesticRoutes':case 'foreignRoutes':return g.routes.filter(r=>r.owner===p.id&&r.from===c.id&&countsForTrade(g,r,per)).length;
  case 'adjMountains':return neighbors(g.map,t).filter(v=>v.terrain==='mountain').length;
  case 'specialists':return Object.values(c.specialistsAssigned||{}).reduce((a,b)=>a+(b||0),0);
  case 'opinion':return Math.floor(cityOpinion(g,c).local);
  case 'suzerain':return suzerainCount(g,p);
  default:return n[per]??0;
 }
}
// Returns {flat, multipliers, housing, amenities, loyalty, opinion} for one city.
export function epochCityBonuses(g,c,supplies){
 const p=g.players[c.owner];const out={flat:{},multipliers:{},housing:0,amenities:0,loyalty:0,opinion:0};if(!p)return out;
 const x=cityContext(g,p,c);x.supplies=supplies;
 for(const src of epochSources(g,p))for(const rule of src.spec.city||[]){
  const when=Array.isArray(rule.when)?rule.when:rule.when?[rule.when]:[];if(!when.every(w=>cityCondition(x,w)))continue;
  let k=1;if(rule.per){k=Math.floor(scalar(x,rule.per)/(rule.every||1));if(rule.cap)k=Math.min(rule.cap,k);}if(k<=0)continue;
  for(const [key,v]of Object.entries(rule.flat||EMPTY))out.flat[key]=(out.flat[key]||0)+v*k;
  for(const [key,v]of Object.entries(rule.mult||EMPTY))out.multipliers[key]=(out.multipliers[key]||0)+v*k;
  out.housing+=(rule.housing||0)*k;out.amenities+=(rule.amenities||0)*k;out.loyalty+=(rule.loyalty||0)*k;out.opinion+=(rule.opinion||0)*k;
 }
 for(const [key,v]of Object.entries(c.epochPerm||EMPTY))out.flat[key]=(out.flat[key]||0)+v;
 const cyber=cyberCityEffects(g,c);if(cyber.production)out.multipliers.production=(out.multipliers.production||0)+cyber.production;
 const op=opinionLoyalty(g,c);out.amenities+=op.amenities;out.loyalty+=op.loyalty;
 if(nuclearTotal(p)>0)out.loyalty+=(nationalEffects(p,time(g)).nukeLoyalty||0);
 return out;
}
// ------------------------------------------------------------------ units
function unitCondition(g,u,w,defending,opponent){
 if(w.startsWith('!'))return !unitCondition(g,u,w.slice(1),defending,opponent);
 const s=UNITS[u.type],t=g.map.tiles[u.tile],land=(s.domain||'land')==='land',cavalry=s.class==='cavalry';
 switch(w){
  case 'melee':return land&&!s.ranged&&!s.siege&&!cavalry&&baseItem(u.type)!=='scout'&&!s.civilian;case 'cavalry':return cavalry;case 'ranged':return !!s.ranged&&!s.siege&&land;
  case 'siege':return !!s.siege;case 'naval':return s.domain==='sea';case 'air':return s.domain==='air';case 'land':return land&&!s.civilian;case 'antiCavalry':return !!s.antiCavalry;
  case 'recon':return baseItem(u.type)==='scout'||!!s.recon;case 'attack':return !defending;case 'defend':return defending;
  case 'home':return t.owner===u.owner;case 'foreign':return t.owner!==null&&t.owner!==undefined&&t.owner!==u.owner;
  case 'nearCity':return g.cities.some(c=>c.owner===u.owner&&dist(g.map.tiles[c.tile],t,g.map)<=2);
  case 'enemyCity':{const p=g.players[u.owner];return g.cities.some(c=>p?.relations[c.owner]?.status==='war'&&dist(g.map.tiles[c.tile],t,g.map)<=2);}
  case 'vsBarbarian':return opponent?.owner===-1;case 'vsCityState':return Number.isInteger(opponent?.owner)&&opponent.owner<=-2;
  case 'rough':return !!t.hill||t.feature==='forest'||t.feature==='jungle';case 'open':return land&&!t.hill&&!t.feature&&!water(t);
  case 'wounded':return u.hp<50;case 'veteran':return (u.level||0)>=2;case 'fortified':return !!u.fortified;
  case 'vsStronger':return !!opponent&&(UNITS[opponent.type]?.strength||0)>(s.strength||0);
  case 'escorted':return g.units.some(v=>v.owner===u.owner&&v.id!==u.id&&v.hp>0&&!UNITS[v.type]?.civilian&&dist(g.map.tiles[v.tile],t,g.map)===1);
 }
 return false;
}
export function epochUnitCombat(g,u,defending=false,opponent=null){
 const p=g.players[u.owner],s=UNITS[u.type];if(!p||!s||s.civilian)return 0;let total=0;
 const policyMultiplier=militaryPolicyMultiplier(p);
 for(const src of epochSources(g,p))for(const rule of src.spec.unit||[]){const when=Array.isArray(rule.when)?rule.when:rule.when?[rule.when]:[];if(when.every(w=>unitCondition(g,u,w,defending,opponent)))total+=(rule.combat||0)*(src.militaryPolicy?policyMultiplier:1);}
 const barb=nationalEffects(p,time(g)).barbarianCombat||0;if(barb&&opponent?.owner===-1)total+=barb;
 const terrain=s.terrainCombat?.[g.map.tiles[u.tile]?.terrain];if(terrain)total+=terrain;
 return total-cyberUnitPenalty(g,u);
}
// ------------------------------------------------------------------ national effects and tile rules
// Only the wonder share of national/tile effects needs the world; it is persisted so a restored save and a
// continuing session evaluate identically. Everything else is derived from the player in rules.mjs.
export function refreshEpoch(g,p,{restored=false}={}){
 if(!p||!g.players.includes(p))return;const wonders=ownedWonders(g,p),sig=wonders.join(',');
 // A saved holding list does not encode which edition of the wonder catalogue produced its bonuses.
 if(restored&&!p.epochWonder&&!wonders.length)return;
 delete p.epochEffects;delete p.epochTiles;
 if(!restored&&p.epochWonder?.sig===sig)return;
 const national={},tiles=[];
 for(const w of wonders){const spec=WONDER_DESIGN[w];for(const [k,v]of Object.entries(spec.national||EMPTY))national[k]=Math.round(((national[k]||0)+v)*1000)/1000;for(const t of spec.tiles||[])tiles.push(t);}
 p.epochWonder={sig,national,tiles};
}
export function refreshAllEpoch(g,{restored=false}={}){for(const p of g.players){if(!restored)epochState(p);refreshEpoch(g,p,{restored});}if(!restored)updateOpinion(g);}
// Evaluation scope cache (mirrors engine.evaluate): national summaries are reused only while no state changes.
let scope=null;export function epochScope(g,on,resources){scope=on?{g,resources,map:new Map()}:scope?.g===g?null:scope;}
// ------------------------------------------------------------------ triggers
function matchEvent(g,p,e,event,payload){
 if(e.event!==event)return false;
 if(e.k){const keys=Array.isArray(e.k)?e.k:[e.k];if(!keys.includes(baseItem(payload.item||''))&&!keys.includes(payload.item))return false;}
 if(!e.when)return true;const n=nation(g,p),u=payload.unit&&UNITS[payload.unit.type];
 switch(e.when){
  case 'firstOfEra':return !!payload.firstOfEra;case 'foreign':return payload.foreign===true;case 'domestic':return payload.foreign===false;case 'newPartner':return !!payload.newPartner;
  case 'cavalry':return u?.class==='cavalry';case 'naval':return u?.domain==='sea';case 'siege':return !!u?.siege;case 'land':return !!u&&(u.domain||'land')==='land'&&!u.civilian;
  case 'melee':return !!u&&(u.domain||'land')==='land'&&!u.ranged&&!u.siege&&u.class!=='cavalry'&&!u.civilian;
  case 'barbarian':return payload.enemy?.owner===-1;case 'war':return n.war;case 'peace':return !n.war;case 'big':return (payload.city?.population||0)>=10;
  case 'allLoyal':return n.allLoyal;case 'noAlliance':return n.noAlliance;
 }
 return false;
}
function pickBoost(p,catalog,done,boosted){let best=null;for(const [k,s]of Object.entries(catalog)){if(done.includes(k)||boosted.includes(k)||!s.requires.every(r=>done.includes(r)))continue;if(!best||s.cost<catalog[best].cost||s.cost===catalog[best].cost&&k<best)best=k;}return best;}
export function applyReward(g,p,r,payload={},ctx={},label=''){
 const scale=r.scale==='flat'?1:1+civilizationEra(p)*.5,city=payload.city&&g.cities.find(c=>c.id===payload.city.id)||g.cities.find(c=>c.id===p.capital);
 if(r.science)p.scienceBank=(p.scienceBank||0)+r.science*scale;if(r.culture)p.cultureBank=(p.cultureBank||0)+r.culture*scale;
 if(r.gold)p.gold+=r.gold*scale;if(r.faith)p.faith+=r.faith*scale;if(r.tourism)p.tourism=(p.tourism||0)+r.tourism*scale;
 if(r.production)for(const c of r.target==='all'?g.cities.filter(c=>c.owner===p.id):city&&city.owner===p.id?[city]:[]){if(c.production)c.production.progress+=r.production*scale;else c.storedProduction=(c.storedProduction||0)+r.production*scale;}
 if(r.gp&&p.greatPeople)for(const [k,v]of Object.entries(r.gp)){
  const law=accord(g,'scholars',k);
  if(law>=0)p.greatPeople.points[k]=(p.greatPeople.points[k]||0)+v*scale*(law>0?1.5:1);
 }
 if(r.heal){const list=r.healScope==='self'?[payload.unit].filter(Boolean):g.units.filter(u=>u.owner===p.id&&u.hp>0&&!UNITS[u.type]?.civilian&&(r.healScope!=='home'||g.map.tiles[u.tile].owner===p.id));for(const u of list)if(u.hp>0)u.hp=Math.min(UNITS[u.type]?.maxHp||100,u.hp+r.heal);}
 if(r.xp&&payload.unit&&payload.unit.hp>0&&!UNITS[payload.unit.type]?.civilian){
  if(ctx.gainExperience&&payload.enemy)ctx.gainExperience(g,payload.unit,r.xp,{fixed:true});
  else addUnitExperience(payload.unit,r.xp);
 }
 if(r.loyalty)for(const c of r.scope==='all'?g.cities.filter(c=>c.owner===p.id):city&&city.owner===p.id?[city]:[]){c.loyalty=Math.min(100,c.loyalty+r.loyalty);delete c.loyaltyStatus;}
 for(let i=0;i<(r.eureka||0);i++){const k=pickBoost(p,TECHS,p.techs,p.boosts);if(k)ctx.boost?ctx.boost(g,p,k):p.boosts.push(k);}
 for(let i=0;i<(r.inspiration||0);i++){const k=pickBoost(p,CIVICS,p.civics,p.inspirations);if(k)ctx.inspire?ctx.inspire(g,p,k):p.inspirations.push(k);}
 if(r.envoys)p.envoys=Math.min(100,(p.envoys||0)+r.envoys);
 if(r.eraScore){
  const [kind,key]=label.split(':');
  const source=kind==='gp'?GREAT_PEOPLE.find(person=>person.key===key):WONDERS[key];
  ageHeritage(g,p,r.eraScore,source?.name||'历史传承');
 }
 if(r.builderCharges)for(const u of g.units)if(u.owner===p.id&&u.hp>0&&baseItem(u.type)==='builder')u.charges=Math.min(9,(u.charges||0)+r.builderCharges);
 if(r.cityPerm&&city&&city.owner===p.id){city.epochPerm??={};for(const [k,v]of Object.entries(r.cityPerm))city.epochPerm[k]=Math.min(60,(city.epochPerm[k]||0)+v);}
 const s=epochState(p);
 if(r.counter){const c=r.counter;s.counters[c.key]=c.set!==undefined?c.set:Math.min(c.max??Infinity,(s.counters[c.key]||0)+(c.add||1));}
 if(r.buff){const id=label+':'+r.buff.name;s.buffs=s.buffs.filter(b=>b.id!==id&&b.until>time(g));s.buffs.push({id,name:r.buff.name,until:time(g)+r.buff.periods*20,spec:r.buff.spec});s.buffs=s.buffs.slice(-16);refreshEpoch(g,p);ctx.event?.(g,'epoch',`${p.short} 进入「${r.buff.name}」状态（${r.buff.periods} 周期）。`,p.id);}
}
export function epochEvent(g,p,event,payload={},ctx={}){
 if(!p?.alive&&event!=='period')return;const s=epochState(p);let fired=0;
 for(const src of epochSources(g,p)){(src.spec.on||[]).forEach((e,i)=>{
  if(!matchEvent(g,p,e,event,payload))return;const id=src.id+'#'+i;
  if(e.every>1&&event==='period'&&g.turn%e.every!==0)return;
  if(e.cd&&(s.cool[id]||-Infinity)>g.turn-e.cd)return;if(e.max&&(s.fired[id]||0)>=e.max)return;
  s.cool[id]=g.turn;s.fired[id]=(s.fired[id]||0)+1;fired++;applyReward(g,p,e.reward,payload,ctx,src.id);
 });}
 const flag={kill:payload.enemy?.owner===-1?'barbarian':null,cityCaptured:'cityCaptured',peace:'peace',warDeclared:'war',warReceived:'war',cyberDefended:'cyberAttacked',cyberHit:'cyberAttacked',greatPerson:'greatPerson',naturalWonder:'naturalWonder'}[event];
 if(flag)s.flags[flag]=true;if(event==='kill')s.flags.kill=true;if(event==='cyberSuccess')s.counters.cyberOps=(s.counters.cyberOps||0)+1;
 return fired;
}
export function recordTradeRoute(g,p,route){
 const other=tradeDestination(g,route.to),foreign=!!other&&other.owner!==p.id,s=epochState(p),newPartner=foreign&&!s.partners.includes(other.owner);
 if(newPartner)s.partners=[...s.partners,other.owner].slice(-32);
 return {city:g.cities.find(c=>c.id===route.from),foreign,newPartner,route};
}
export function registerLegacy(g,p,key,ctx={},label){const s=epochState(p);if(s.legacies.includes(key))return false;s.legacies.push(key);refreshEpoch(g,p);if(label)ctx.event?.(g,'epoch',`${p.short} 获得永久传承「${label}」。`,p.id);return true;}
// ------------------------------------------------------------------ boosts (eurekas / inspirations)
function boostStats(g,p){
 const own=g.cities.filter(c=>c.owner===p.id),units=g.units.filter(u=>u.owner===p.id&&u.hp>0),n=nation(g,p);
 const tiles=g.map.tiles.filter(t=>t.owner===p.id),buildings={},improvements={},resources={},seen={},typeCount={},classCount={military:0,naval:0,cavalry:0,siege:0,ranged:0,air:0};
 for(const c of own)for(const b of c.buildings){const k=baseItem(b);buildings[k]=(buildings[k]||0)+1;}
 for(const t of tiles){if(t.improvement&&!t.pillaged){improvements[t.improvement]=(improvements[t.improvement]||0)+1;if(t.resource)resources[t.resource]=(resources[t.resource]||0)+1;}}
 for(const id of p.visible||[]){const r=g.map.tiles[id]?.resource;if(r&&resourceRevealed(r,p))seen[r]=true;}
 for(const u of units){const s=UNITS[u.type],k=baseItem(u.type);typeCount[k]=(typeCount[k]||0)+1;if(s.civilian)continue;classCount.military++;if(s.domain==='sea')classCount.naval++;if(s.domain==='air')classCount.air++;if(s.class==='cavalry')classCount.cavalry++;if(s.siege)classCount.siege++;else if(s.ranged)classCount.ranged++;}
 const terrain={hill:tiles.filter(t=>t.hill).length,mountain:tiles.filter(t=>t.terrain==='mountain').length,forest:tiles.filter(t=>t.feature==='forest').length,jungle:tiles.filter(t=>t.feature==='jungle').length,desert:tiles.filter(t=>t.terrain==='desert').length,tundra:tiles.filter(t=>t.terrain==='tundra').length};
 const opinionMax=Math.max(0,...own.map(c=>cityOpinion(g,c).local));
 return {own,buildings,improvements,resources,seen,typeCount,classCount,terrain,n,opinionMax,improvementTotal:Object.values(improvements).reduce((a,b)=>a+b,0),
  population:own.reduce((a,c)=>a+c.population,0),coastal:own.filter(c=>neighbors(g.map,g.map.tiles[c.tile]).some(water)).length,
  districts:own.reduce((a,c)=>a+c.districts.length,0),routes:g.routes.filter(r=>r.owner===p.id).length,
  wonders:Object.values(g.wonders||{}).filter(w=>own.some(c=>c.id===w.city)).length,greatWorks:(g.heritage?.works||[]).filter(w=>own.some(c=>c.id===w.city)).length};
}
function boostMet(g,p,b,st,yields){
 const n=b.n||1,s=readEpochState(p);
 switch(b.c){
  case 'building':return (st.buildings[b.k]||0)>=n;case 'improvement':return (b.k?st.improvements[b.k]||0:st.improvementTotal)>=n;
  case 'resource':return [].concat(b.k).some(k=>(st.resources[k]||0)>=n);case 'seeResource':return [].concat(b.k).some(k=>st.seen[k]);
  case 'unit':return (b.k?st.typeCount[b.k]||0:st.classCount[b.cls]||0)>=n;case 'cities':return st.own.length>=n;case 'coastalCities':return st.coastal>=n;
  case 'population':return st.population>=n;case 'cityPop':return st.own.some(c=>c.population>=n);case 'met':return st.n.met>=n;case 'routes':return st.routes>=n;
  case 'foreignRoutes':return st.n.foreignRoutes>=n;case 'wonders':return st.wonders>=n;case 'districts':return st.districts>=n;case 'greatPeople':return st.n.greatPeople>=n;
  case 'greatWorks':return st.greatWorks>=n;case 'yield':return (yields?.[b.k]||0)>=n;case 'gold':return p.gold>=n;case 'tiles':return (st.terrain[b.k]||0)>=n;
  case 'campusMountain':return st.own.some(c=>cityCondition(cityContext(g,p,c),'campusMountain'));case 'friends':return st.n.friends>=n;case 'allies':return st.n.allies>=n;
  case 'suzerain':return suzerainCount(g,p)>=n;case 'compute':return st.n.compute>=n;case 'cyber':return (s.counters.cyberOps||0)>=n;case 'opinion':return st.opinionMax>=n;
  case 'spaceStage':return (p.spaceStage||0)>=n;case 'nukes':return (nuclearTotal(p))>=n;case 'wars':return st.n.wars>=n;
  case 'flag':return !!s.flags[b.k]||(b.k==='religion'&&!!p.religion)||(b.k==='pantheon'&&!!p.pantheon)||(b.k==='war'&&st.n.war)||(b.k==='alliance'&&st.n.allies>0)||(b.k==='spy'&&(g.espionage?.agents||[]).some(a=>a.owner===p.id));
 }
 return false;
}
export function evaluateBoosts(g,p,ctx,yields){
 const st=boostStats(g,p);
 const grant=(k,register,list)=>{if(register)register(g,p,k);else{list.push(k);epochEvent(g,p,'boost',{item:k},ctx);}};
 for(const [k,s]of Object.entries(TECHS))if(s.boost&&!p.techs.includes(k)&&!p.boosts.includes(k)&&boostMet(g,p,s.boost,st,yields))grant(k,ctx.boost,p.boosts);
 for(const [k,s]of Object.entries(CIVICS))if(s.boost&&!p.civics.includes(k)&&!p.inspirations.includes(k)&&boostMet(g,p,s.boost,st,yields))grant(k,ctx.inspire,p.inspirations);
}
// ------------------------------------------------------------------ period
export function epochPeriod(g,p,ctx={},yields=null){
 if(!p.alive)return;const s=epochState(p),now=time(g);
 s.buffs=s.buffs.filter(b=>b.until>now);
 const gov=p.government;s.govPeriods[gov]=(s.govPeriods[gov]||0)+1;const legacy=GOVERNMENT_DESIGN[gov]?.legacy;
 if(legacy&&s.govPeriods[gov]>=legacy.p)registerLegacy(g,p,'gov:'+gov,ctx,legacy.name);
 const era=civilizationEra(p);if(s.era===null||s.era===undefined)s.era=era;
 while(s.era<era){s.era++;epochEvent(g,p,'eraAdvance',{era:s.era},ctx);}
 epochEvent(g,p,'period',{},ctx);
 evaluateBoosts(g,p,ctx,yields);
 refreshEpoch(g,p);
}
export function epochWorldPeriod(g,ctx={}){cyberTurn(g,ctx);for(const p of g.players)if(p.alive)refreshEpoch(g,p);updateOpinion(g);}
// ------------------------------------------------------------------ AI utility of an effect spec (policies, governments, research hints)
const YW={food:1,production:1.3,gold:.6,science:1.1,culture:1,faith:.7,tourism:.6};
export function specUtility(g,p,spec,weights={}){
 if(!spec)return 0;const cities=g.cities.filter(c=>c.owner===p.id),n=nation(g,p),w=k=>(YW[k]||1)*(weights[k]||1);let v=0;
 for(const rule of spec.city||[])for(const c of cities){const x=cityContext(g,p,c),when=Array.isArray(rule.when)?rule.when:rule.when?[rule.when]:[];if(!when.every(k=>cityCondition(x,k)))continue;
  let k=1;if(rule.per){k=Math.floor(scalar(x,rule.per)/(rule.every||1));if(rule.cap)k=Math.min(rule.cap,k);}if(k<=0)continue;
  for(const [y,a]of Object.entries(rule.flat||EMPTY))v+=a*k*w(y);for(const [y,a]of Object.entries(rule.mult||EMPTY))v+=a*k*w(y)*Math.max(4,c.population*2.2);
  v+=((rule.housing||0)*.8+(rule.amenities||0)*2+(rule.loyalty||0)*.8)*k;}
 const units=g.units.filter(u=>u.owner===p.id&&u.hp>0&&!UNITS[u.type]?.civilian).length;
 for(const rule of spec.unit||[])v+=(rule.combat||0)*units*(n.war?.45:.12)*(rule.when?.length?.6:1)*(weights.aggression||1);
 const total=cities.reduce((a,c)=>a+c.population,0);
 for(const [k,a]of Object.entries(spec.national||EMPTY)){
  if(YW[k])v+=a*total*1.6*w(k);
  else if(/Production$/.test(k))v+=a*(k==='militaryProduction'||k==='earlyMilitaryProduction'?(n.war?40:12)*(weights.aggression||1):k==='wonderProduction'?18*(weights.culture||1):20);
  else if(k==='combat'||k==='barbarianCombat')v+=a*units*(n.war?.45:.12);
  else if(k==='upkeepDiscount')v+=a*units*6;else if(k==='tradeCapacity'||k==='routeGold')v+=a*Math.max(1,g.routes.filter(r=>r.owner===p.id).length)*3;
  else if(k==='congressVotes')v+=a*10;else if(k==='builderCharges')v+=a*8;else if(k==='compute')v+=a*1.5;else if(['cyberPower','cyberDefense'].includes(k))v+=a*(n.war?3:1.5);
  else if(['opinion','tourism'].includes(k))v+=a*20*(weights.culture||1);else if(k==='xpMultiplier')v+=a*units*.4;else v+=Math.abs(a)*4;
 }
 for(const e of spec.on||[])v+=e.event==='period'?6:4;
 return v;
}
export {cityOpinion};
// Own-perspective summary for the policy codex, leader page and model players.
export function epochView(g,p){
 const s=readEpochState(p),now=time(g),gov=GOVERNMENT_DESIGN[p.government];
 return {version:1,legacies:s.legacies.map(k=>{const [kind,id]=k.split(':');return kind==='gov'?{key:k,kind,name:GOVERNMENT_DESIGN[id]?.legacy?.name||id,source:GOVERNMENT_DESIGN[id]?.name||id}:{key:k,kind,name:GREAT_PEOPLE.find(v=>v.key===id)?.name||id,source:'伟人'};}),
  buffs:s.buffs.filter(b=>b.until>now).map(b=>({id:b.id,name:b.name,remaining:Math.max(1,Math.ceil((b.until-now)/20))})),
  government:{key:p.government,periods:s.govPeriods[p.government]||0,legacy:gov?.legacy?{name:gov.legacy.name,periods:gov.legacy.p,earned:s.legacies.includes('gov:'+p.government)}:null},
  combos:p.policies.filter(k=>POLICIES[k]?.combo&&POLICIES[k].combo.with.every(w=>p.policies.includes(w))).map(k=>({card:k,name:POLICIES[k].combo.name})),
  counters:{...s.counters},compute:nation(g,p).compute,effects:{...epochPlayerSpecs(p,now).national}};
}
// Vocabulary actually implemented above; scripts/epoch-rules-check.mjs proves every content key is covered.
export const EPOCH_VOCABULARY={
 city:['capital','coast','river','hill','peace','war','religion','occupied','settled','loyal','unrest','big','small','frontier','core','remote','wonder','greatWork','powered','renewable','garrison','governor','golden','dark','mountain','desert','tundra','allLoyal','noAlliance','noForeignRoutes','many','campusMountain'],
 per:['population','districts','buildings','wonders','greatWorks','routes','domesticRoutes','foreignRoutes','adjMountains','specialists','opinion','luxuries','met','friends','allies','suzerain','wars','cities','era','greatPeople','naval','aheadCivs','nukes','compute',...Object.keys(WORKED).map(k=>'worked:'+k),'cards:military','cards:economic','cards:diplomatic','cards:wildcard'],
 unit:['melee','cavalry','ranged','siege','naval','air','land','antiCavalry','recon','attack','defend','home','foreign','nearCity','enemyCity','vsBarbarian','vsCityState','rough','open','wounded','veteran','fortified','vsStronger','escorted'],
 events:['researchComplete','civicComplete','cityFounded','cityGrown','cityCaptured','kill','wonderBuilt','districtBuilt','buildingBuilt','unitTrained','greatPerson','warDeclared','warReceived','peace','tradeRoute','eraAdvance','boost','cyberSuccess','cyberDefended','naturalWonder','period'],
 eventWhen:['firstOfEra','foreign','domestic','newPartner','cavalry','naval','siege','land','melee','barbarian','war','peace','big','allLoyal','noAlliance'],
 rewards:['science','culture','gold','faith','tourism','production','target','gp','heal','healScope','xp','loyalty','scope','eureka','inspiration','envoys','eraScore','builderCharges','cityPerm','counter','buff','scale'],
 boosts:['building','improvement','resource','seeResource','unit','cities','coastalCities','population','cityPop','met','routes','foreignRoutes','wonders','districts','greatPeople','greatWorks','yield','gold','tiles','campusMountain','friends','allies','suzerain','compute','cyber','opinion','spaceStage','nukes','wars','flag'],
 national:['science','culture','gold','production','food','faith','tourism','tourismBoost','militaryProduction','navalProduction','cavalryProduction','builderProduction','settlerProduction','wonderProduction','districtProduction','projectProduction','commercialProduction','harborProduction','earlyMilitaryProduction','wallProduction','airProduction','spaceProduction','xpMultiplier','upgradeDiscount','tilePurchaseDiscount','chopMultiplier','upkeepDiscount','opinion','opinionResistance','opinionRange','gpRate','flankingMultiplier','patronDiscount','builderCharges','missionaryCharges','housing','tradeCapacity','combat','navalCombat','landMove','cavalryMove','navalMove','intelligenceBonus','congressVotes','routeGold','killGold','killScience','killCulture','captureRelief','cyberPower','cyberDefense','cyberCapacity','compute','spyCapacity','envoysPerPeriod','campusAdjacency','barbarianCombat','gpScientist','gpEngineer','gpMerchant','gpWriter','gpArtist','gpMusician','gpGeneral','gpAdmiral','gpProphet','emissionCut','homeHeal','nukeLoyalty']
};
