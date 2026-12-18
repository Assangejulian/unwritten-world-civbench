// Archaeological deposits never share the early-game ruin reward flag.
// Seed deposits independently of combat RNG. Later battles add dated finds.
import {dist,isWater,civilizationEra,UNITS,ERAS} from './rules.mjs';
import {random,seedNumber,neighbors} from './world.mjs';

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
   validateFieldRecords(g);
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
 for(const w of g.heritage?.works||[])if(w.type==='artifact'&&Number.isInteger(w.site))delete sites[w.site];
 g.archaeology={version:1,sites};
 validateFieldRecords(g);
}
const artifacts={battle:'残损兵器',capital:'城防残碑',shipwreck:'舰船残骸',nuclear:'熔融玻璃'};
const known=(p,id)=>!p||id===p.id||p.met.includes(id);
const origins=(g,ids)=>[...new Set(ids.filter(id=>Number.isInteger(id)&&g.players[id]))];
const siteKey=(g,key)=>String(+key)===key&&Number.isInteger(+key)&&!!g.map.tiles[key];

// Keep the impact separate from the find. A city center cannot itself be excavated.
// No map RNG, order hints or combat notifications depend on undiscovered deposits.
export function recordBattlefield(g,kind,impact,ids){
 const origin=g.map.tiles[impact],participants=origins(g,ids);
 if(!g.archaeology||!origin||!participants.length)return;
 const records=g.archaeology.battles??={};
 const nearby=[origin,...neighbors(g.map,origin)];
 const available=t=>defined(t)&&!records[t.id]&&!g.heritage.works.some(w=>w.type==='artifact'&&w.site===t.id);
 if(nearby.some(t=>records[t.id]?.kind===kind&&(kind==='battle'||records[t.id].impact===impact)))return;
 const site=nearby.find(t=>available(t)&&isWater(t)===(kind==='shipwreck'))||
  (kind==='nuclear'&&nearby.find(available));
 if(!site)return;
 records[site.id]={kind,impact,turn:g.turn,era:Math.max(...participants.map(id=>civilizationEra(g.players[id]))),participants};
 g.archaeology.sites[site.id]=isWater(site)?'shipwreck':'relicSite';
}

export function recordCombatLoss(g,casualty,opponent){
 const spec=UNITS[casualty.type],site=g.map.tiles[casualty.tile];
 if(casualty.hp>0||spec.civilian||spec.domain==='air'||spec.consumable||isWater(site)&&spec.domain!=='sea')return;
 recordBattlefield(g,spec.domain==='sea'?'shipwreck':'battle',site.id,[casualty.owner,opponent.owner]);
}

function publicBattle(p,b){
 const {kind,turn,era,impact,participants}=b;
 return {kind,turn,era,participants:participants.filter(id=>known(p,id)),
  ...(Number.isInteger(impact)&&(!p||p.explored.includes(impact))?{impact}:{})};
}
export function battlefieldAt(g,p,t,{live=true}={}){
 const b=live?g.archaeology?.battles?.[t.id]:t.battlefield;
 if(b&&(!live||!p||p.visible.includes(t.id))&&archaeologyAt(g,p,t,{live}))return publicBattle(p,b);
}

// Seeded cultures and actual civilizations have independent identity spaces.
export const artifactSource=w=>w.battlefield?'civ:'+w.maker:'culture:'+w.maker;
export function artifactView(p,w){
 if(!w.battlefield){
  if(w.type!=='artifact'||w.site===undefined||p.explored.includes(w.site))return w;
  const {site,...work}=w;
  return {...work,title:w.title.replace(/ · \d+,\d+$/,'')};
 }
 // A museum can change hands before its new owner has met either combatant.
 const {battlefield,maker,site,...work}=w;
 return {...work,battlefield:publicBattle(p,battlefield),...(known(p,maker)?{maker}:{}),...(p.explored.includes(site)?{site}:{})};
}
export function artifactTitle(b){
 return artifacts[b.kind]+' · 第'+b.turn+'回合';
}

function validBattle(g,b,site,memory=false){
 return b&&typeof b==='object'&&!Array.isArray(b)&&typeof b.kind==='string'&&Object.hasOwn(artifacts,b.kind)
  &&Object.keys(b).every(k=>['kind','impact','turn','era','participants'].includes(k))
  &&Number.isInteger(b.turn)&&b.turn>=0&&b.turn<=g.turn&&Number.isInteger(b.era)&&!!ERAS[b.era]
  &&(memory&&b.impact===undefined||Number.isInteger(b.impact)&&g.map.tiles[b.impact]&&dist(g.map.tiles[b.impact],site,g.map)<=1)
  &&Array.isArray(b.participants)&&(memory||b.participants.length>0)&&b.participants.length<=g.players.length
  &&origins(g,b.participants).length===b.participants.length;
}
function validateFieldRecords(g){
 const {sites,battles={}}=g.archaeology;
 if(!battles||typeof battles!=='object'||Array.isArray(battles))throw Error('Invalid battlefield index.');
 for(const [key,b] of Object.entries(battles)){
  if(!siteKey(g,key)||!sites[key]||!validBattle(g,b,g.map.tiles[key])||
   (b.kind!=='nuclear'&&(sites[key]==='shipwreck')!==(b.kind==='shipwreck')))throw Error('Invalid battlefield.');
 }
 const dug=new Set();
 for(const w of g.heritage?.works||[])if(w.battlefield!==undefined){
  const b=w.battlefield;
  // Normalize the exact title used by early field-history saves before validation.
  if(b?.kind==='battle'&&w.title==='战场残兵器 · 第'+b.turn+'回合')w.title=artifactTitle(b);
  if(w.type!=='artifact'||!Number.isInteger(w.site)||!validBattle(g,b,g.map.tiles[w.site])||b.era!==w.era||
   !b.participants.includes(w.maker)||w.title!==artifactTitle(b)||sites[w.site]||dug.has(w.site))throw Error('Invalid battlefield artifact.');
  dug.add(w.site);
 }
 for(const p of g.players||[])for(const [key,t] of Object.entries(p.knownTiles||{}))if(t?.battlefield!==undefined){
  if(!siteKey(g,key)||!canSeeArchaeology(p,t.archaeology)||!validBattle(g,t.battlefield,g.map.tiles[key],true)||
   t.battlefield.participants.some(id=>!known(p,id))||t.battlefield.impact!==undefined&&!p.explored.includes(t.battlefield.impact))throw Error('Invalid remembered battlefield.');
 }
}
