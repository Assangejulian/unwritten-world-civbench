// 舆论辐射 (public opinion radiation). Every city emits opinion from its population, cultural buildings,
// wonders and great works; it radiates to cities within the owner's era-based range and falls off with
// distance. A city whose own camp out-shouts every foreign camp gains amenities; one drowned out by a
// foreign camp loses loyalty each period. Population-based loyalty flips are unchanged; opinion alone never
// selects a new owner. Computed once per period and stored on each city (c.opinion).
import {accord,BUILDINGS,nationalEffects,civilizationEra,dist} from './rules.mjs';
import {OPINION_RULES} from './epoch-data.mjs';
import {buildingOperational,baseItem} from './unique-content.mjs';
import {cyberOpinion} from './cyber.mjs';

const time=g=>g.realtime?.time??g.turn*20;
function localOpinion(g,c,effects){
 let base=c.population*OPINION_RULES.population;
 for(const key of c.buildings){const b=baseItem(key),value=OPINION_RULES.buildings[b]??BUILDINGS[key]?.opinion??0;if(value&&buildingOperational(g,c,key,BUILDINGS))base+=value*(b==='mediahub'&&effects.postcard?1.4:1);}
 for(const w of Object.values(g.wonders||{}))if(w.city===c.id)base+=OPINION_RULES.wonder;
 for(const w of g.heritage?.works||[])if(w.city===c.id&&w.slot!=null&&!w.transfer)base+=OPINION_RULES.greatWork;
 return Math.max(0,base*(1+(effects.opinion||0))*(effects.flower?1.5:1)+cyberOpinion(g,c));
}
function compute(g){
 const effects=new Map(g.players.map(p=>[p.id,nationalEffects(p,time(g))])),local=new Map(),range=new Map();
 for(const p of g.players)range.set(p.id,(OPINION_RULES.range[civilizationEra(p)]??2)+(effects.get(p.id).opinionRange||0));
 for(const c of g.cities)local.set(c.id,localOpinion(g,c,effects.get(c.owner)||{}));
 const map=new Map();
 for(const c of g.cities){const totals=new Map(),t=g.map.tiles[c.tile],resist=accord(g,'digital',c.owner)>0?1:Math.min(.8,effects.get(c.owner)?.opinionResistance||0);
  for(const o of g.cities){const r=range.get(o.owner)??2,d=o.id===c.id?0:dist(g.map.tiles[o.tile],t,g.map);if(d>r)continue;
   const weight=Math.max(0,1-d/(r+1)),value=local.get(o.id)*weight*(o.owner===c.owner?1:(1-resist)*(accord(g,'digital',o.owner)<0?.65:1));if(value>0)totals.set(o.owner,(totals.get(o.owner)||0)+value);}
  const own=totals.get(c.owner)||0;let foreign=0,foreignOwner=null;for(const [owner,v]of totals)if(owner!==c.owner&&(v>foreign||v===foreign&&foreignOwner!==null&&owner<foreignOwner)){foreign=v;foreignOwner=owner;}
  const r1=n=>Math.round(n*10)/10;map.set(c.id,{local:r1(local.get(c.id)),own:r1(own),foreign:r1(foreign),foreignOwner,net:r1(own-foreign)});}
 return map;
}
// Recomputed once per economic period and stored on each city so saves resume identically.
export function updateOpinion(g){const map=compute(g);for(const c of g.cities){const o=map.get(c.id);c.opinion={local:o.local,own:o.own,foreign:o.foreign,foreignOwner:o.foreignOwner,net:o.net};}}
export function cityOpinion(g,c){return c.opinion||{local:0,own:0,foreign:0,foreignOwner:null,net:0};}
export function projectCityOpinion(g,c,view){
 const o=c.opinion;
 if(!o||view>=0&&c.owner!==view)return undefined;
 return {...o,foreignOwner:view<0||g.players[view]?.met.includes(o.foreignOwner)?o.foreignOwner:null};
}
export function opinionLoyalty(g,c){
 const o=cityOpinion(g,c);if(o.net>=0)return {amenities:Math.min(OPINION_RULES.amenityCap,Math.floor(o.net/6)),loyalty:0};
 return {amenities:0,loyalty:-Math.min(OPINION_RULES.loyaltyCap,Math.round(-o.net/3*10)/10)};
}
// Own cities only; foreign opinion camps are identified only when already met.
export function opinionView(g,view){
 if(!Number.isInteger(view))return [];
 return g.cities.filter(c=>view<0||c.owner===view).map(c=>({city:c.id,name:c.name,owner:c.owner,...(projectCityOpinion(g,c,view)||cityOpinion(g,c)),...opinionLoyalty(g,c)}));
}
