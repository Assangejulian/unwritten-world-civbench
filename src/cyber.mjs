import {ageRecord} from './ages.mjs';
import {promiseIncident,promised} from './court.mjs';
// 网络攻防 (cyber operations) and 算力 (compute). Operations are national, model-free like strategic spies:
// each occupies one capacity slot for its duration, then resolves against the target's cyber defense.
// Failed operations may be traced (grievances, 'cyberDefended' for the defender). Native AIs pick
// operations here in JavaScript; humans and model players use the 'cyberOp' action.
import {accord,UNITS,BUILDINGS,TECHS,nationalEffects,civilizationEra} from './rules.mjs';
import {CYBER_OPS} from './epoch-data.mjs';
import {buildingOperational} from './unique-content.mjs';
import {epochHooks} from './epoch-hooks.mjs';
import {naturalNationalBonuses} from './natural-wonders.mjs';

const time=g=>g.realtime?.time??g.turn*20;
const roll=g=>{g.cyber.rng=(Math.imul(g.cyber.rng,1664525)+1013904223)>>>0;return g.cyber.rng/4294967296;};
export function initializeCyber(g){
 g.cyber??={version:1,nextId:1,rng:((g.rngState||7)^0x5bd1e995)>>>0,ops:[],effects:[],reports:[]};const s=g.cyber;
 if(s.version!==1||!Number.isInteger(s.rng)||!Number.isInteger(s.nextId)||s.nextId<1||!Array.isArray(s.ops)||s.ops.length>96||!Array.isArray(s.effects)||s.effects.length>160||!Array.isArray(s.reports)||s.reports.length>80)throw Error('Invalid cyber state.');
 for(const o of s.ops)if(!Number.isInteger(o.id)||!g.players[o.owner]||!CYBER_OPS[o.op]||!g.players[o.target]||!Number.isFinite(o.readyAt)||o.city!==undefined&&o.city!==null&&!Number.isInteger(o.city))throw Error('Invalid cyber operation.');
 for(const e of s.effects)if(!['sigint','firewall','opinion','blackout','jam'].includes(e.kind)||!Number.isFinite(e.until)||!g.players[e.owner])throw Error('Invalid cyber effect.');
 return s;
}
const count=(g,p,key)=>g.cities.filter(c=>c.owner===p.id&&buildingOperational(g,c,key,BUILDINGS)).length;
export function computeOf(g,p){return Math.max(0,Math.round(((nationalEffects(p,time(g)).compute||0)+naturalNationalBonuses(g,p).compute+count(g,p,'datacenter')*(BUILDINGS.datacenter?.compute||6))*(p.ageEffects?.eye?1.5:1)*(accord(g,'digital',p.id)>0?1.2:1)));}
const active=(g,kind,pred)=>(g.cyber?.effects||[]).filter(e=>e.kind===kind&&e.until>time(g)&&pred(e));
export function cyberPower(g,p){const e=nationalEffects(p,time(g));return Math.round((e.cyberPower||0)+count(g,p,'cybercommand')*(BUILDINGS.cybercommand?.cyberPower||3)+Math.floor(computeOf(g,p)/6));}
export function cyberDefense(g,p){const e=nationalEffects(p,time(g)),base=(e.cyberDefense||0)+(accord(g,'digital',p.id)>0?6:0)+count(g,p,'cybercommand')*(BUILDINGS.cybercommand?.cyberDefense||4)+Math.floor(computeOf(g,p)/8);return Math.round(base*(active(g,'firewall',x=>x.owner===p.id).length?1.5:1)*10)/10;}
const opUnlocked=(p,op)=>!!CYBER_OPS[op]&&p.techs.includes(CYBER_OPS[op].tech);
export function cyberCapacity(g,p){if(!Object.keys(CYBER_OPS).some(op=>opUnlocked(p,op)))return 0;return Math.min(p.ageEffects?.cipher?5:4,1+(nationalEffects(p,time(g)).cyberCapacity||0)+Math.floor(cyberPower(g,p)/12));}
export function cyberChance(g,p,op,target){const spec=CYBER_OPS[op];if(spec.target==='self')return 1;
 const law=accord(g,'digital',target.id);
 if(op==='disinformation'&&law>0)return 0;
 return Math.max(.1,Math.min(.95,spec.base+(law<0?.25:0)+(cyberPower(g,p)-cyberDefense(g,target))*.03));}
function knownCities(g,p,target,op){
 const visible=new Set(p.visible);
 const cities=g.cities.filter(c=>c.owner===target.id&&visible.has(c.tile));
 if(op==='gridstrike')return cities.filter(c=>['factory','coalplant','oilplant','powerplant','hydroplant','windplant','solarplant'].some(k=>c.buildings.includes(k)));
 const remembered=Object.values(p.knownCities||{}).filter(c=>c.owner===target.id&&!visible.has(c.tile));
 return [...cities,...remembered];
}
function periods(g,p,spec,target){
 const accelerate=target!==p.id&&accord(g,'digital',target)<0;
 return spec.periods*(p.ageEffects?.cipher?.7:1)*(accelerate?.5:1);
}
export function cyberActions(g,p){
 const out=[],cap=cyberCapacity(g,p),mine=(g.cyber?.ops||[]).filter(o=>o.owner===p.id);if(!cap||mine.length>=cap)return out;
 const war=id=>p.relations[id]?.status==='war',friendly=id=>p.relations[id]?.status==='alliance'||(p.relations[id]?.friendUntil||0)>time(g);
 const targets=(p.met||[]).map(id=>g.players[id]).filter(o=>o?.alive&&o.id!==p.id);
 for(const [op,spec]of Object.entries(CYBER_OPS)){if(!opUnlocked(p,op))continue;
  if(spec.target==='self'){if(!mine.some(o=>o.op===op)&&!active(g,'firewall',e=>e.owner===p.id).length)out.push({type:'cyberOp',op,player:p.id,hint:{utility:p.epochState?.flags?.cyberAttacked?40:8,chance:1,periods:periods(g,p,spec,p.id)}});continue;}
  for(const o of targets){if(friendly(o.id)||op==='c2jam'&&!war(o.id)||mine.some(x=>x.op===op&&x.target===o.id))continue;const chance=cyberChance(g,p,op,o);if(!chance)continue;
   const base=war(o.id)?{gridstrike:60,c2jam:70,disinformation:45,sigint:40,datatheft:35,financial:35}[op]:{datatheft:p.strategy==='science'?30:18,sigint:10,financial:p.gold<150?20:6,disinformation:4,gridstrike:-100}[op];
   if(spec.target==='city'){const size=c=>c.population||0;for(const c of knownCities(g,p,o,op).sort((a,b)=>size(b)-size(a)||a.id-b.id).slice(0,3))out.push({type:'cyberOp',op,player:o.id,city:c.id,hint:{utility:base*chance+size(c),chance:Math.round(chance*100)/100,periods:periods(g,p,spec,o.id)}});}
   else out.push({type:'cyberOp',op,player:o.id,hint:{utility:(base+(op==='datatheft'?Math.max(0,o.techs.length-p.techs.length)*3:0))*chance,chance:Math.round(chance*100)/100,periods:periods(g,p,spec,o.id)}});}
 }
 return out;
}
export function applyCyberAction(g,p,a,event){
 if(a.type!=='cyberOp')return false;const spec=CYBER_OPS[a.op];
 if(!spec||!opUnlocked(p,a.op))throw Error('尚未掌握此网络行动所需科技。');
 if(!cyberActions(g,p).some(x=>x.op===a.op&&x.player===a.player&&(x.city??null)===(a.city??null)))throw Error('网络行动名额不足、目标无效或同类行动已在进行。');
 initializeCyber(g);
 g.cyber.ops.push({id:g.cyber.nextId++,owner:p.id,op:a.op,target:a.player,city:a.city??null,startedAt:time(g),readyAt:time(g)+periods(g,p,spec,a.player)*20});
 p.planRevision=(p.planRevision||0)+1;event?.(g,'cyber',`${p.short} 的网络部门开始执行「${spec.name}」。`,p.id);return true;
}
function report(g,player,text,success){g.cyber.reports.unshift({id:g.cyber.nextId++,player,turn:g.turn,text,success});g.cyber.reports.length=Math.min(80,g.cyber.reports.length);}
function resolve(g,o,ctx){
 const p=g.players[o.owner],target=g.players[o.target],spec=CYBER_OPS[o.op],c=o.city!==null?g.cities.find(c=>c.id===o.city&&c.owner===o.target):null,now=time(g),era=civilizationEra(p);
 if(!p.alive||!target.alive||spec.target==='city'&&!c||o.op==='c2jam'&&p.relations[target.id]?.status!=='war'){report(g,p.id,`「${spec.name}」目标已失效，行动取消。`,false);return;}
 const success=spec.target==='self'||roll(g)<cyberChance(g,p,o.op,target);
 ageRecord(g,success?p:target,[success?'operation':'defense'],'cyber:'+o.id);
 if(success){let text=`「${spec.name}」成功`;
  if(o.op==='sigint')g.cyber.effects.push({kind:'sigint',owner:p.id,target:target.id,until:now+160});
  if(o.op==='datatheft'){const key=target.techs.find(k=>!p.techs.includes(k)&&!p.boosts.includes(k)&&TECHS[k]?.requires.every(r=>p.techs.includes(r)));if(key){ctx.boost?ctx.boost(g,p,key):p.boosts.push(key);text+=`，获得《${TECHS[key].name}》尤里卡`;}else{p.scienceBank=(p.scienceBank||0)+40*(1+era);text+=`，获得 ${40*(1+era)} 科技`;}}
  if(o.op==='financial'){const n=Math.floor(Math.min(target.gold*.12,60*(1+era)));target.gold-=n;p.gold+=n;text+=`，转移 ${n} 金币`;}
  if(o.op==='firewall'){g.cyber.effects.push({kind:'firewall',owner:p.id,target:p.id,until:now+200});g.cyber.effects=g.cyber.effects.filter(e=>!(e.kind==='blackout'&&g.cities.find(c=>c.id===e.city)?.owner===p.id));}
  if(o.op==='disinformation'){g.cyber.effects.push({kind:'opinion',owner:p.id,target:target.id,city:c.id,value:-10,until:now+160});c.loyalty=Math.max(0,c.loyalty-12);delete c.loyaltyStatus;}
  if(o.op==='gridstrike')g.cyber.effects.push({kind:'blackout',owner:p.id,target:target.id,city:c.id,until:now+80});
  if(o.op==='c2jam')g.cyber.effects.push({kind:'jam',owner:p.id,target:target.id,value:4,until:now+120});
  report(g,p.id,text+'。',true);epochHooks.fire?.(g,p.id,'cyberSuccess',{op:o.op},ctx);
  if(spec.target!=='self'){epochHooks.fire?.(g,target.id,'cyberHit',{op:o.op},ctx);report(g,target.id,`本国遭受网络攻击：「${spec.name}」${c?'（'+c.name+'）':''}。`,false);ctx.event?.(g,'cyber',`${target.short} 遭受网络攻击：「${spec.name}」。`,target.id);}
 }else{const traced=roll(g)<.5;report(g,p.id,`「${spec.name}」失败${traced?'，行动被溯源':''}。`,false);
  epochHooks.fire?.(g,target.id,'cyberDefended',{op:o.op},ctx);report(g,target.id,`网络防御挫败了一次「${spec.name}」${traced?'，攻击来源：'+p.short:''}。`,true);
  if(traced&&target.relations[p.id]){target.relations[p.id].intrusionTurn=g.turn;promiseIncident(g,target.id,p.id,'intrusion',ctx.event);target.relations[p.id].grievances=Math.min(200,(target.relations[p.id].grievances||0)+15);ctx.event?.(g,'cyber',`${target.short} 溯源到 ${p.short} 的网络入侵。`,target.id);}}
}
export function cyberTurn(g,ctx={}){
 initializeCyber(g);const now=time(g),due=g.cyber.ops.filter(o=>o.readyAt<=now);g.cyber.ops=g.cyber.ops.filter(o=>o.readyAt>now);
 for(const o of due)resolve(g,o,ctx);g.cyber.effects=g.cyber.effects.filter(e=>e.until>now).slice(-160);
 for(const p of g.players)if(p.alive&&!p.manual){const best=cyberActions(g,p).filter(a=>a.hint.utility>12&&!promised(g,p,a.player,'intrusion')).sort((a,b)=>b.hint.utility-a.hint.utility||a.op.localeCompare(b.op))[0];if(best)try{applyCyberAction(g,p,best,ctx.event);}catch{}}
}
export function cyberCityEffects(g,c){return active(g,'blackout',e=>e.city===c.id).length?{production:-.5}:{};}
export function cyberUnitPenalty(g,u){let n=0;for(const e of g.cyber?.effects||[])if(e.kind==='jam'&&e.target===u.owner&&e.until>time(g))n=Math.max(n,e.value||0);return n;}
export function cyberOpinion(g,c){if(accord(g,'digital',c.owner)>0)return 0;let n=0;for(const e of g.cyber?.effects||[])if(e.kind==='opinion'&&e.city===c.id&&e.until>time(g))n+=e.value||0;return n;}
export function cyberIntel(g,owner,other){return active(g,'sigint',e=>e.owner===owner&&e.target===other).length?2:0;}
export function cyberView(g,view){
 const p=g.players[view],state=g.cyber||{ops:[],effects:[],reports:[]};
 const self=p?{power:cyberPower(g,p),defense:cyberDefense(g,p),compute:computeOf(g,p),capacity:cyberCapacity(g,p)}:null;
 return {operations:CYBER_OPS,self,ops:state.ops.filter(o=>view<0||o.owner===view).map(o=>({...o})),
  effects:state.effects.filter(e=>view<0||e.owner===view||e.target===view).map(e=>e.owner===view||view<0?{...e}:{kind:e.kind,target:e.target,city:e.city,until:e.until}),
  reports:state.reports.filter(r=>view<0||r.player===view).slice(0,30)};
}
