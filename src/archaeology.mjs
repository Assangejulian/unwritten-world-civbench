// Archaeological deposits never share the early-game ruin reward flag.
// Seeded once independently of combat/map RNG; only player knowledge is projected.
import {dist,isWater} from './rules.mjs';
import {random,seedNumber} from './world.mjs';

const defined=t=>!!t&&t.terrain!=='mountain'&&!t.naturalWonder&&!t.cityState&&t.cityId==null&&!t.district;
export const liveArchaeology=(g,t)=>defined(t)?g.archaeology?.sites[t.id]:undefined;
export const canSeeArchaeology=(p,kind)=>!p||(kind==='relicSite'?p.civics.includes('naturalhistory'):kind==='shipwreck'?p.civics.includes('conservation'):false);
export function archaeologyAt(g,p,t,{live=true}={}){
 const kind=live?liveArchaeology(g,t):t.archaeology;
 return canSeeArchaeology(p,kind)?kind:undefined;
}
export function initializeArchaeology(g){
 if(g.archaeology){
   const {version,sites}=g.archaeology;
   if(version!==1||!sites||typeof sites!=='object'||Array.isArray(sites)||Object.entries(sites).some(([key,v])=>!/^\d+$/.test(key)||String(+key)!==key||!g.map.tiles[key]||!['relicSite','shipwreck'].includes(v)))throw Error('Invalid archaeology.');
   return;
 }
 const sites={};
 const rng=random(seedNumber(g.seed+':archaeology-v1'));
 const pool=g.map.tiles.filter(defined).map(t=>({t,rank:rng()})).sort((a,b)=>a.rank-b.rank||a.t.id-b.t.id);
 const land=pool.filter(({t})=>!isWater(t));
 const sea=pool.filter(({t})=>t.terrain==='coast');
 const placed=[];
 const put=(t,kind)=>{sites[t.id]=kind;placed.push(t);};
 for(const id of g.map.starts||[]){
   const candidate=land.find(({t})=>t.id!==id&&dist(t,g.map.tiles[id],g.map)>=3&&dist(t,g.map.tiles[id],g.map)<=7&&placed.every(other=>dist(t,other,g.map)>=3));
   if(candidate)put(candidate.t,'relicSite');
 }
 const fill=(set,limit,kind)=>{let count=0;for(const {t}of set)if(count<limit&&placed.every(other=>dist(t,other,g.map)>=3)){put(t,kind);count++;}};
 fill(land,Math.max(8,Math.floor(land.length/80)),'relicSite');
 fill(sea,Math.max(4,Math.floor(sea.length/80)),'shipwreck');
 g.archaeology={version:1,sites};
}
