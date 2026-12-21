import {automated,UNITS,PROJECTS,PRODUCTION,TECHS,CIVICS,RESOURCES} from './rules.mjs';
import {suzerain,CITY_STATE_TYPES} from './city-states.mjs';
import {operationalBuilding} from './leader-events.mjs';

// Civ6-style strategic stockpiles, enabled for new worlds by settings.strategicStock=1. Every effective
// supply copy (improved deposit, import, village gift, suzerain city-state deposit) adds perCopy units of
// the resource each economy period, up to the national cap. Training, purchasing and upgrading into a
// resource unit spends its stock cost; queued units commit their cost so other cities cannot spend it.
// Buildings that need a resource (oil power plant) keep the supply gate. Older saves keep the legacy
// rule (any copy unlocks the unit) and never gain fields.
export const STOCK_RULES={version:1,perCopy:2,baseCap:50,barracksCap:10,barracksLimit:5,hubCap:10,hubLimit:4,eraCost:[10,10,15,15,20,20,25,25,40],itemCost:{drone:5,ambulance:10,nuclearsubmarine:25,atomicbomb:30,hydrogenbomb:45,orbital_laser:15}};
export const STRATEGIC_KEYS=Object.keys(RESOURCES).filter(k=>RESOURCES[k].category==='strategic');
export const stockRules=g=>g?.settings?.strategicStock===1;

export function stockCost(item,p){
 const base=baseStockCost(item);
 return p?.ageEffects?.arms?Math.ceil(base*.7):base;
}
function baseStockCost(item){
 const spec=PRODUCTION[item];if(!spec?.resource||RESOURCES[spec.resource]?.category!=='strategic'||!(UNITS[item]||PROJECTS[item]))return 0;
 const fixed=STOCK_RULES.itemCost[item]??STOCK_RULES.itemCost[spec.replaces];if(fixed!==undefined)return fixed;
 const era=TECHS[spec.tech]?.era??CIVICS[spec.civic]?.era??0;return STOCK_RULES.eraCost[Math.max(0,Math.min(STOCK_RULES.eraCost.length-1,era))];
}
const USERS_BY_RESOURCE=Object.fromEntries(STRATEGIC_KEYS.map(key=>[key,Object.entries(PRODUCTION).filter(([item,spec])=>spec.resource===key&&stockCost(item)&&!spec.replaces&&!spec.leader).map(([item,spec])=>({item,name:spec.name,cost:stockCost(item)}))]));
export const stockOf=(p,key)=>Math.max(0,p?.strategicStock?.[key]||0);
export function stockCap(g,p){
 let barracks=0,hubs=0;
 for(const c of g.cities){
  if(c.owner!==p.id)continue;
  if(operationalBuilding(g,c,'barracks'))barracks++;
  if(operationalBuilding(g,c,'harbor')||operationalBuilding(g,c,'airport'))hubs++;
 }
 return STOCK_RULES.baseCap+STOCK_RULES.barracksCap*Math.min(STOCK_RULES.barracksLimit,barracks)+STOCK_RULES.hubCap*Math.min(STOCK_RULES.hubLimit,hubs);
}
export function committedStockMap(g,p){
 const totals={};
 for(const c of g.cities){if(c.owner!==p.id||!c.production)continue;const cost=stockCost(c.production.item,p);if(cost){const k=PRODUCTION[c.production.item].resource;totals[k]=(totals[k]||0)+cost;}}
 // In realtime mode, in-flight and queued upgrades also hold their target unit's stock cost.
 if(g.realtime&&g.settings?.playMode!=='turns'){
  const upgrades=new Map();
  for(const u of g.units)if(u.owner===p.id&&u.hp>0&&u.activity?.action.type==='upgrade')upgrades.set(u.id,u.activity.action.item);
  for(const q of g.realtime.queues?.[p.id]||[])if(q.action?.type==='upgrade'&&!upgrades.has(q.action.unit))upgrades.set(q.action.unit,q.action.item);
  for(const item of upgrades.values()){const cost=stockCost(item,p);if(cost){const k=PRODUCTION[item].resource;totals[k]=(totals[k]||0)+cost;}}
 }
 return totals;
}
// Queued resource units hold their cost until they complete; except leaves one city's own queue out.
export function committedStock(g,p,key,except=null,cachedTotals=null){
 if(cachedTotals){
  const ownHeld=except?.production&&PRODUCTION[except.production.item]?.resource===key?stockCost(except.production.item,p):0;
  return Math.max(0,(cachedTotals[key]||0)-ownHeld);
 }
 let n=0;for(const c of g.cities)if(c.owner===p.id&&c.id!==except?.id&&c.production&&PRODUCTION[c.production.item]?.resource===key)n+=stockCost(c.production.item,p);
 if(g.realtime&&g.settings?.playMode!=='turns'){
  const upgrades=new Map();
  for(const u of g.units)if(u.owner===p.id&&u.hp>0&&u.activity?.action.type==='upgrade')upgrades.set(u.id,u.activity.action.item);
  for(const q of g.realtime.queues?.[p.id]||[])if(q.action?.type==='upgrade'&&!upgrades.has(q.action.unit))upgrades.set(q.action.unit,q.action.item);
  for(const item of upgrades.values())if(PRODUCTION[item]?.resource===key)n+=stockCost(item,p);
 }
 return n;
}
export const availableStock=(g,p,key,except=null,cachedTotals=null)=>stockOf(p,key)-committedStock(g,p,key,except,cachedTotals);
// Empty when the legacy rule applies or the item costs no stock; otherwise the player-facing shortfall.
export function stockShortfall(g,p,item,except=null,cachedTotals=null){
 if(!stockRules(g))return '';const cost=stockCost(item,p);if(!cost)return '';const key=PRODUCTION[item].resource,held=committedStock(g,p,key,except,cachedTotals),have=stockOf(p,key)-held;
 if(have>=cost)return '';
 return `${RESOURCES[key].name}储备不足：可用 ${Math.max(0,have)} / 需要 ${cost}${held?`（${except?'其他城市的生产队列':'生产队列'}已预留 ${held}）`:''}`;
}
export function spendStock(g,p,item){
 if(!stockRules(g))return 0;const cost=stockCost(item,p);if(!cost)return 0;const key=PRODUCTION[item].resource;
 p.strategicStock??={};p.strategicStock[key]=Math.max(0,stockOf(p,key)-cost);return cost;
}

const revealed=(p,key)=>{const tech=RESOURCES[key]?.tech;return !tech||!!p.techs?.includes(tech)||!!p.civics?.includes(tech);};
// A suzerain draws one copy from every unpillaged strategic deposit inside the city-state's territory.
export function cityStateSupplies(g,p){
 const totals={},sources=[];if(!stockRules(g)||!p?.alive)return {totals,sources};
 for(const s of g.cityStates?.states||[]){if(suzerain(g,s)!==p.id)continue;
  for(const id of s.territory||[]){const t=g.map.tiles[id],key=t?.resource;if(!key||RESOURCES[key]?.category!=='strategic'||t.pillaged||t.owner!==null||!revealed(p,key))continue;
   totals[key]=(totals[key]||0)+1;const row=sources.find(r=>r.state===s.id&&r.key===key);if(row)row.n++;else sources.push({kind:'cityState',key,state:s.id,name:s.name,type:s.type,color:CITY_STATE_TYPES[s.type]?.color||null,n:1});}}
 return {totals,sources};
}

// Model recurring late-era logistics separately from the one-time build bill.
const maintainedUnits=new Set(['tank','modernarmor','mechanized','artillery','destroyer','assaultship','aircraftcarrier','submarine','ironclad','battleship','nuclearsubmarine','giantdeathrobot','fighter','jetfighter','stealthfighter','bomber','stealthbomber','helicopter']);
export function maintenanceResource(type,p){if(p?.ageEffects?.automata&&automated(type))return null;const spec=UNITS[type],base=spec?.replaces||type;return maintainedUnits.has(base)?spec.resource:null;}
export function maintenanceDemand(g,p){
 const totals={};if(!stockRules(g)||!p?.alive)return totals;
 for(const u of g.units){const key=u.owner===p.id&&u.hp>0&&maintenanceResource(u.type,p);if(key)totals[key]=(totals[key]||0)+1;}
 return totals;
}
export function supplyPolicy(g,p){
 if(!stockRules(g)||g.settings.supplyOrder!==1)return undefined;
 return p.supplyOrder||'auto';
}
export function checkSupplyOrder(g,choice){
 if(choice!==undefined&&(!stockRules(g)||g.settings.supplyOrder!==1||!['auto','front','veterans','oldest'].includes(choice)))throw Error('补给顺序无效。');
}
export function orderedForSupply(g,p){
 const own=g.units.filter(u=>u.owner===p.id&&u.hp>0),choice=supplyPolicy(g,p)||'oldest';
 if(choice==='oldest')return own.sort((a,b)=>a.id-b.id);
 // Only own formation membership and the ground occupied by each unit matter.
 const deployed=new Set((p.aiState?.ops||[]).filter(o=>o.state==='march'||o.state==='siege').flatMap(o=>o.members));
 const mode=choice==='auto'?(deployed.size?'front':'oldest'):choice;
 const grade=u=>mode==='veterans'?(u.level||0)*10000+Math.min(9999,u.xp||0):
   mode==='front'?(deployed.has(u.id)?2:0)+(g.map.tiles[u.tile]?.owner!==p.id?1:0):0;
 return own.sort((a,b)=>grade(b)-grade(a)||a.id-b.id);
}
export function settleUnitMaintenance(g,p,emit){
 if(!stockRules(g)||!p?.alive)return;
 const held=committedStockMap(g,p),stock=p.strategicStock??={},changed=new Set();
 // Ties and legacy games use permanent IDs.
 // A production commitment remains covered; short supply cannot deadlock it.
 for(const u of orderedForSupply(g,p)){
  const key=maintenanceResource(u.type,p);
  if(!key){delete u.supplyShortage;continue;}
  if(stockOf(p,key)>(held[key]||0)){stock[key]=stockOf(p,key)-1;delete u.supplyShortage;}
  else{if(!u.supplyShortage)changed.add(key);u.supplyShortage=true;}
 }
 if(changed.size)emit?.(g,'military','补给不足：'+[...changed].map(k=>RESOURCES[k].name).join('、')+'。受影响的部队本周期战斗力 −8。',p.id,null);
}

function stockIncome(p,key,supplies){
 const base=(supplies?.[key]||0)*STOCK_RULES.perCopy;
 return key!=='uranium'?base:base*(p.ageEffects?.fallout?2:1)+(p.ageEffects?.automata?2:0);
}
export function settleStock(g,p,supplies){
 if(!stockRules(g)||!p.alive)return;const cap=stockCap(g,p),stock=p.strategicStock??={};
 for(const key of STRATEGIC_KEYS){const income=stockIncome(p,key,supplies),have=stockOf(p,key);if(income>0&&have<cap)stock[key]=Math.min(cap,have+income);}
}

export function stockPressure(g,p,supplies,cachedTotals=null,demand=maintenanceDemand(g,p)){
 const out={};if(!stockRules(g)||!p?.alive)return out;
 const cap=stockCap(g,p),totals=cachedTotals||committedStockMap(g,p);
 const maxNeeded={};
 for(const key of STRATEGIC_KEYS){
  let peak=0;
  for(const u of USERS_BY_RESOURCE[key]){
   const spec=PRODUCTION[u.item];
   if((!spec.tech||p.techs?.includes(spec.tech))&&(!spec.civic||p.civics?.includes(spec.civic))&&stockCost(u.item,p)>peak)peak=stockCost(u.item,p);
  }
  maxNeeded[key]=peak;
 }
 for(const key of STRATEGIC_KEYS){
  const have=stockOf(p,key),avail=availableStock(g,p,key,null,totals),income=stockIncome(p,key,supplies)-(demand[key]||0),need=maxNeeded[key];
  if(!revealed(p,key)){out[key]=0;continue;}
  if(have>=cap*.9&&income>=0){out[key]=0;continue;}
  if(!need){out[key]=income<0?Math.min(100,40-income*12):income===0?15:0;continue;}
  const deficit=Math.max(0,need*2-avail),rateGap=Math.max(0,need-income*5);
  out[key]=Math.min(100,Math.round(deficit*1.2+rateGap*.8+(income<=0?25:0)));
 }
 return out;
}

// Compact national view for observations (native drivers budget one response against it).
export function stockSummary(g,p,supplies,cachedTotals=null){
 if(!stockRules(g))return undefined;const totals=cachedTotals||committedStockMap(g,p),demand=maintenanceDemand(g,p),out={...(supplyPolicy(g,p)?{order:supplyPolicy(g,p)}:{}),cap:stockCap(g,p),perCopy:STOCK_RULES.perCopy,stock:{},available:{},income:{},upkeep:{},net:{},pressure:stockPressure(g,p,supplies,totals,demand)};
 for(const key of STRATEGIC_KEYS){out.stock[key]=stockOf(p,key);out.available[key]=availableStock(g,p,key,null,totals);out.income[key]=stockIncome(p,key,supplies);out.upkeep[key]=demand[key]||0;out.net[key]=out.income[key]-out.upkeep[key];}
 return out;
}
// Presentation ledger for the owner: stock, cap, net income per period and every source of a copy.
export function stockLedger(g,p,supplies,trace,csOverride=null,cachedTotals=null){
 if(!stockRules(g))return undefined;const summary=stockSummary(g,p,supplies,cachedTotals),cs=csOverride||cityStateSupplies(g,p),items={};
 const rows=[...(trace||[]),...cs.sources].filter(r=>RESOURCES[r.key]?.category==='strategic');
 for(const key of STRATEGIC_KEYS){
  const sources=rows.filter(r=>r.key===key).map(r=>({...r,perPeriod:r.n*STOCK_RULES.perCopy*(key==='uranium'&&p.ageEffects?.fallout?2:1)}));
  items[key]={stock:summary.stock[key],income:summary.income[key],upkeep:summary.upkeep[key],net:summary.net[key],available:summary.available[key],committed:summary.stock[key]-summary.available[key],sources,users:p.ageEffects?.arms?USERS_BY_RESOURCE[key].map(u=>({...u,cost:stockCost(u.item,p)})):USERS_BY_RESOURCE[key]};
 }
 return {cap:summary.cap,perCopy:STOCK_RULES.perCopy,items,...(summary.order?{order:summary.order}:{})};
}
