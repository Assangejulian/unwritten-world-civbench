import {FREE_CITY_OWNER} from './free-city-owner.mjs';
import {heritageEffects} from './heritage.mjs';
import {BUILDINGS,dist} from './rules.mjs';
import {baseItem} from './unique-content.mjs';
import {operationalBuilding} from './leader-events.mjs';
// Ranking incentives, not yield multipliers. Unfocused cities retain the previous scores.
export const CITY_WORK_FOCUS=Object.freeze({food:1.8,production:2.2,gold:1.5,science:2,culture:2,faith:2});
// Single positive preferences keep the original save format. Other combinations
// are sparse signed maps. Never accept unknown yields or user-defined weights.
export function validWorkFocus(focus){
 if(typeof focus==='string')return Object.hasOwn(CITY_WORK_FOCUS,focus);
 if(!focus||typeof focus!=='object'||Array.isArray(focus))return false;
 const entries=Object.entries(focus);
 return entries.length>0&&entries.length<=6&&entries.every(([k,n])=>Object.hasOwn(CITY_WORK_FOCUS,k)&&(n===1||n===-1));
}
export function workWeights(focus){
 if(!focus)return null;
 return typeof focus==='string'?[[focus,CITY_WORK_FOCUS[focus]]]:Object.keys(CITY_WORK_FOCUS).filter(k=>Object.hasOwn(focus,k)).map(k=>[k,focus[k]*CITY_WORK_FOCUS[k]]);
}
export function focusScore(weights,value){
 let extra=0;
 if(weights)for(const [key,weight] of weights)extra+=(value[key]||0)*weight;
 return extra;
}
export const SPECIALISTS={campus:{name:'学者',yields:{science:2}},holy:{name:'教士',yields:{faith:2}},barracks:{name:'军官',yields:{production:1,gold:2}},harbor:{name:'船长',yields:{food:1,gold:2}},commercial:{name:'商人',yields:{gold:4}},industrial:{name:'工程师',yields:{production:2}},theater:{name:'艺人',yields:{culture:2}}};
const SPECIALIST_SCORES=Object.fromEntries(Object.entries(SPECIALISTS).map(([k,spec])=>[k,Object.entries(spec.yields).reduce((n,[yk,v])=>n+v*({food:1.5,production:1.3,gold:.4,science:1,culture:.8,faith:.8}[yk]||1),0)]));
const BUILDING_SPECIALIST_ROLE=Object.create(null);
for(const key of Object.keys(BUILDINGS)){
  let parent=BUILDINGS[key]?.building;const seen=new Set();
  while(parent&&!seen.has(parent)){const r=baseItem(parent);if(SPECIALISTS[r]){BUILDING_SPECIALIST_ROLE[key]=r;break;}seen.add(parent);parent=BUILDINGS[parent]?.building;}
}
export function specialistSlots(g,c){
  const result={};let anyPillaged=false,activeCount=0;
  for(const d of c.districts){
    if(g.map.tiles[d.tile]?.pillaged){anyPillaged=true;continue;}
    const role=baseItem(d.item);if(SPECIALISTS[role]){if(!(role in result))activeCount++;result[role]=0;}
  }
  if(!activeCount)return result;
  for(const key of c.buildings){
    const role=BUILDING_SPECIALIST_ROLE[key];if(!role||!(role in result))continue;
    if(anyPillaged&&!operationalBuilding(g,c,key))continue;
    if(result[role]<3)result[role]++;
  }
  return result;
}
export function assignSpecialists(g,c,tileScores,readOnly=false,reserved=0){const slots=specialistSlots(g,c),assigned={},draft=c.specialists||{},left=Math.max(0,c.population-reserved),flat={};let remaining=left;
 if(c.specialistMode==='manual'){for(const [key,n]of Object.entries(draft)){const count=Math.max(0,Math.min(remaining,slots[key]||0,n));assigned[key]=count;remaining-=count;}}
 else{const options=[],weights=workWeights(c.workFocus);for(const [key,n]of Object.entries(slots))for(let i=0;i<n;i++)options.push({key,score:SPECIALIST_SCORES[key]+focusScore(weights,SPECIALISTS[key].yields)});const all=[...tileScores.map(score=>({score})),...options].sort((a,b)=>b.score-a.score).slice(0,left);for(const x of all)if(x.key){assigned[x.key]=(assigned[x.key]||0)+1;remaining--;}}
 for(const [key,n]of Object.entries(assigned))for(const [yieldKey,v]of Object.entries(SPECIALISTS[key].yields))flat[yieldKey]=(flat[yieldKey]||0)+n*v;flat.gold=(flat.gold||0)+(assigned.commercial||0)*(heritageEffects(g,c).commercialSpecialistGold||0);if(!readOnly)c.specialistsAssigned=assigned;return {remaining,flat,slots,assigned};}
export function setSpecialists(g,p,a){const c=g.cities.find(c=>c.id===a.city&&c.owner===p.id);if(!c||!['auto','manual'].includes(a.mode)||!a.assignments||typeof a.assignments!=='object'||Array.isArray(a.assignments))throw Error('专家分配无效。');const slots=specialistSlots(g,c);if(Object.entries(a.assignments).some(([k,n])=>!SPECIALISTS[k]||!Number.isInteger(n)||n<0||n>(slots[k]||0))||Object.values(a.assignments).reduce((n,v)=>n+v,0)>c.population)throw Error('专家岗位或人口不足。');c.specialistMode=a.mode;c.specialists={...a.assignments};p.planRevision++;}
export function initializeTourism(g){for(const p of g.players){p.tourists??={version:1,domesticBase:Math.floor((p.cultureTotal||0)/100),visiting:Object.fromEntries((p.met||[]).filter(id=>g.players[id]?.alive).map(id=>[id,(p.tourism||0)/(200*Math.max(1,g.players.length-1))])),lastTourism:p.tourism||0};const s=p.tourists;
 // Older concerts could book a venue just after its city revolted. A free
 // city cannot supply foreign tourists. Preserve every real origin and total.
 const stray=s.visiting?.[FREE_CITY_OWNER];
 if(Number.isFinite(stray)&&stray>=0)delete s.visiting[FREE_CITY_OWNER];
 if(s.version!==1||!Number.isFinite(s.domesticBase)||s.domesticBase<0||!Number.isFinite(s.lastTourism)||s.lastTourism<0||!s.visiting||typeof s.visiting!=='object'||Array.isArray(s.visiting)||Object.entries(s.visiting).some(([id,n])=>!g.players[id]||+id===p.id||!Number.isFinite(n)||n<0))throw Error('Invalid tourism ledger.');}}
export function domesticTourists(p,g){const departures=g?g.players.filter(o=>o.id!==p.id).reduce((n,o)=>n+Math.floor(o.tourists?.visiting[p.id]||0),0):0;return Math.max(0,Math.floor((p.cultureTotal||0)/100)-departures);}
export function visitingTourists(p){return Object.values(p.tourists?.visiting||{}).reduce((n,v)=>n+Math.floor(v),0);}
export function culturallyDominant(g,a,b){return (a.tourists?.visiting[b.id]||0)>=1&&(a.tourists.visiting[b.id]||0)>domesticTourists(b,g);}
const EARLY_GOVS=new Set(['chiefdom','republic','oligarchy','autocracy']);
export function tourismTurn(g){initializeTourism(g);for(const p of g.players){const s=p.tourists,delta=Math.max(0,(p.tourism||0)-s.lastTourism);s.lastTourism=p.tourism||0;if(!p.alive)continue;for(const id of p.met){const other=g.players[id];if(!other?.alive)continue;const r=p.relations[id];if(r?.status==='war')continue;const trade=g.routes.some(v=>v.owner===p.id&&g.cities.find(c=>c.id===v.to)?.owner===id),govPenalty=p.government&&other.government&&p.government!==other.government&&!EARLY_GOVS.has(p.government)&&!EARLY_GOVS.has(other.government)?-.2:0,modifier=Math.max(.2,1+(r?.openBorders?.25:0)+(trade?.25:0)+govPenalty);s.visiting[id]=(s.visiting[id]||0)+delta*modifier/(200*Math.max(1,g.players.length-1));}}}
export function tourismView(g,view){return g.players.filter(p=>view<0||p.id===view||g.players[view]?.met.includes(p.id)).map(p=>({player:p.id,domestic:domesticTourists(p,g),visiting:visitingTourists(p),...(view<0||p.id===view?{byOrigin:{...p.tourists?.visiting}}:{})}));}
