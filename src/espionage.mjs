import {ageRecord,ageBoost} from './ages.mjs';
import {promiseIncident,promised} from './court.mjs';
import {TECHS,dist,nationalEffects,MAX_CIVILIZATIONS} from './rules.mjs';
import {governorHas} from './governors.mjs';
import {canDelayExpedition,delayExpedition,expeditionProgress} from './space-race.mjs';
export const SPY_MISSIONS={sources:{name:'建立线人',turns:8,chance:1},listening:{name:'监听哨',turns:8,chance:1},funds:{name:'窃取资金',turns:8,chance:.56,building:'commercial'},technology:{name:'窃取尤里卡',turns:8,chance:.35,building:'campus'},sabotage:{name:'破坏生产',turns:8,chance:.35,building:'industrial'},unrest:{name:'煽动不满',turns:8,chance:.56},governor:{name:'驱逐总督',turns:8,chance:.35},rocketry:{name:'干扰航天地面支援',turns:4,chance:.62,building:'spaceport'},counterspy:{name:'反间谍',turns:16,chance:1}};
const time=g=>g.realtime?.time??g.turn*20;
// Three civic slots and two wonder slots (Forbidden City and Topkapi Palace)
// can be retained by each former owner. Wu Zetian is unique across the lobby.
const MAX_SAVED_AGENTS=5*MAX_CIVILIZATIONS+1;
const canRecruitSpy=(g,p,own)=>
 own<spyCapacity(p,g)&&p.gold>=120&&(g.espionage?.agents||[]).filter(a=>a.status!=='dead').length<MAX_SAVED_AGENTS;
const roll=g=>{g.espionage.rng=(Math.imul(g.espionage.rng,1664525)+1013904223)>>>0;return g.espionage.rng/4294967296;};
export function initializeEspionage(g){g.espionage??={version:1,nextId:1,rng:((g.rngState||1)^0xa12909)>>>0,agents:[],reports:[]};const s=g.espionage;if(s.version!==1||!Number.isInteger(s.rng)||!Number.isInteger(s.nextId)||s.nextId<1||!Array.isArray(s.agents)||s.agents.length>MAX_SAVED_AGENTS||!Array.isArray(s.reports)||s.reports.length>80)throw Error('Invalid espionage.');const ids=new Set();for(const a of s.agents){if(!Number.isInteger(a.id)||ids.has(a.id)||!g.players[a.owner]||!['idle','mission','captured','dead'].includes(a.status)||!Number.isInteger(a.level)||a.level<0||a.level>3||a.city!==null&&!Number.isInteger(a.city)||!Number.isFinite(a.readyAt)||a.readyAt<0||a.status==='mission'&&(!SPY_MISSIONS[a.mission]||a.mission==='rocketry'&&(!Number.isInteger(a.city)||!g.players[a.targetOwner]||a.owner===a.targetOwner))||a.status==='captured'&&!g.players[a.captor])throw Error('Invalid spy.');ids.add(a.id);if(a.city!==null&&!(a.status==='mission'&&a.mission==='rocketry')&&!g.cities.some(c=>c.id===a.city)){a.city=null;a.mission=null;if(a.status==='mission')a.status='idle';}}}
export const spyCapacity=(p,g)=>p.civics.includes('diplomacy')?1+Math.max(0,Math.round(nationalEffects(p,g?.realtime?.time??(g?.turn||0)*20).spyCapacity||0))+Number(!!g?.wonders.forbidden&&g.cities.some(c=>c.id===g.wonders.forbidden.city&&c.owner===p.id)):0;
function portOperational(g,c){
 return c.districts?.some(d=>d.item==='spaceport'&&g.map.tiles[d.tile]?.owner===c.owner&&!g.map.tiles[d.tile]?.pillaged);
}
function rocketryTargets(g,p,tiles=null){
 if(!p?.alive)return [];
 const required=SPY_MISSIONS.rocketry.turns*(p.ageEffects?.cipher?.7:1),pending=new Set((g.espionage?.agents||[]).filter(s=>s.owner===p.id&&s.status==='mission'&&s.mission==='rocketry').map(s=>s.targetOwner));
 const rivals=new Set(g.players.filter(q=>q.id!==p.id&&p.met?.includes(q.id)&&p.relations[q.id]?.status!=='alliance'&&!pending.has(q.id)&&
   canDelayExpedition(g,q)&&expeditionProgress(g,q).remaining>=required).map(q=>q.id));
 if(!rivals.size)return [];
 // Use remembered ports, not the ground-truth launching city or newly changed foreign tiles.
 const found=new Set((tiles||Object.values(p.knownTiles||{})).filter(t=>rivals.has(t.owner)&&t.district?.item==='spaceport'&&!t.pillaged).map(t=>t.district.city));
 return Object.values(p.knownCities||{}).filter(c=>rivals.has(c.owner)&&found.has(c.id));
}
export function spyActions(g,p,{reassign=false}={}){
 const actions=[],agents=(g.espionage?.agents||[]).filter(a=>a.owner===p.id&&a.status!=='dead'),tiles=Object.values(p.knownTiles||{});
 const targets=rocketryTargets(g,p,tiles),wanted=canDelayExpedition(g,p),friends=g.cities.filter(c=>c.owner===p.id),
   fortified=new Set(agents.filter(s=>s.status==='mission'&&s.mission==='counterspy').map(s=>s.city)),
   spaceports=new Set(wanted?friends.filter(c=>portOperational(g,c)).map(c=>c.id):[]),
   unguarded=[...spaceports].some(id=>!fortified.has(id)),idle=agents.filter(a=>a.status==='idle'),
   canRecruit=canRecruitSpy(g,p,agents.length);
 if(canRecruit)actions.push({type:'recruitSpy',hint:{utility:targets.length||wanted?125:65,goldCost:120}});
 if(reassign&&!canRecruit&&!idle.length){
   // A peacetime counterspy can stay in place forever. Reassign one low-priority
   // posting when its replacement has time to matter; never strip a guarded active port.
   const canIntercept=targets.some(c=>expeditionProgress(g,g.players[c.owner]).remaining>SPY_MISSIONS.rocketry.turns*(p.ageEffects?.cipher?.7:1));
   const replacement=(unguarded||canIntercept)&&agents.find(a=>a.status==='mission'&&a.mission!=='rocketry'&&
     !(a.mission==='counterspy'&&spaceports.has(a.city)));
   if(replacement)actions.push({type:'recallSpy',spy:replacement.id,hint:{utility:175}});
 }
 for(const spy of idle.filter(a=>a.readyAt<=time(g))){
   for(const c of friends)actions.push({type:'spyMission',spy:spy.id,city:c.id,mission:'counterspy',hint:{utility:spaceports.has(c.id)&&!fortified.has(c.id)?233:40+c.population}});
   for(const c of targets)actions.push({type:'spyMission',spy:spy.id,city:c.id,mission:'rocketry',hint:{utility:190+Math.max(0,26-expeditionProgress(g,g.players[c.owner]).remaining),raceDelay:true}});
   for(const record of Object.values(p.knownCities||{}).filter(c=>c.owner>=0&&c.owner!==p.id&&p.relations[c.owner]?.status!=='alliance'))for(const mission of ['sources','listening','funds','technology','sabotage','unrest','governor']){
     const req=SPY_MISSIONS[mission].building,hasDistrict=!req||tiles.some(t=>t.district?.city===record.id&&t.district.item===req);
     actions.push({type:'spyMission',spy:spy.id,city:record.id,mission,hint:{utility:!hasDistrict?-100:mission==='listening'?45:mission==='sources'?spy.sourcesCity===record.id&&spy.sourcesUntil>time(g)?-100:50:mission==='funds'?p.gold<150?60:30:mission==='technology'&&p.strategy==='science'?55:20}});
   }
 }
 return actions;
}
export function applySpyAction(g,p,a,event){
 if(!['recruitSpy','spyMission','recallSpy'].includes(a.type))return false;
 initializeEspionage(g);
 if(a.type==='recruitSpy'){
   if(!canRecruitSpy(g,p,g.espionage.agents.filter(a=>a.owner===p.id&&a.status!=='dead').length))throw Error('间谍名额或金币不足。');
   p.gold-=120;g.espionage.agents=g.espionage.agents.filter(a=>a.status!=='dead');
   g.espionage.agents.push({id:g.espionage.nextId++,owner:p.id,status:'idle',city:null,mission:null,readyAt:0,level:0,successes:0});
 }else{
   const spy=g.espionage.agents.find(s=>s.id===a.spy&&s.owner===p.id);
   if(!spy||!['idle','mission'].includes(spy.status))throw Error('间谍不可调遣。');
   if(a.type==='recallSpy'){spy.status='idle';spy.city=null;spy.mission=null;spy.readyAt=time(g)+20;}
   else{
     if(spy.status!=='idle'||spy.readyAt>time(g))throw Error('间谍尚未就绪。');
     const m=SPY_MISSIONS[a.mission],known=p.knownCities?.[a.city],rocketry=a.mission==='rocketry';
     // Don't use command acceptance to disclose capture, destruction or a pillage under fog.
     const target=rocketry?rocketryTargets(g,p).find(c=>c.id===a.city):g.cities.find(c=>c.id===a.city);
     if(rocketry&&!target)throw Error('须已侦察到仍在竞赛的非同盟文明的航天中心，并留足任务时间。');
     if(!m||!target||target.owner<0||!rocketry&&(a.mission==='counterspy'?target.owner!==p.id:!known||known.owner!==target.owner||target.owner===p.id||p.relations[target.owner]?.status==='alliance'))
       throw Error('只能派往本国或已知非同盟城市。');
     spy.status='mission';spy.city=target.id;spy.targetOwner=target.owner;spy.mission=a.mission;spy.readyAt=time(g)+m.turns*(p.ageEffects?.cipher?14:20);
   }
 }
 p.planRevision++;event(g,'espionage','情报部门已接收新的调遣文书。',p.id);return true;
}
export function counterspyStrength(g,c){const agents=(g.espionage?.agents||[]).filter(s=>s.owner===c.owner&&s.status==='mission'&&s.mission==='counterspy'&&s.city===c.id),governor=g.cities.some(o=>o.owner===c.owner&&governorHas(g,o,'gov_diplomat','bb')&&dist(g.map.tiles[o.tile],g.map.tiles[c.tile],g.map)<=4),dq=c.districts?.some(d=>d.item==='diplomatic_quarter'&&!g.map.tiles[d.tile]?.pillaged),cons=dq&&c.buildings?.includes('consulate');return {penalty:(agents.length?.25:0)+(dq?.18:0)+(cons?.12:0),multiplier:(governor?.5:1)*(g.wonders.forbidden?.city===c.id?.8:1),capture:(agents.length?.15:0)+(governor?.15:0)+(dq?.12:0)+(cons?.10:0)};}
function spyReport(g,spy,event,success,text){
 g.espionage.reports.unshift({id:g.espionage.nextId++,player:spy.owner,spy:spy.id,city:spy.city,turn:g.turn,success,text});
 g.espionage.reports.length=Math.min(80,g.espionage.reports.length);event(g,'espionage',text,spy.owner);
}
export function espionageTurn(g,event){initializeEspionage(g);for(const spy of g.espionage.agents){if(spy.status==='captured'&&!g.players[spy.captor]?.alive){spy.status='idle';spy.city=null;spy.mission=null;delete spy.captor;spy.readyAt=time(g)+20;continue;}if(spy.status!=='mission'||spy.readyAt>time(g))continue;const p=g.players[spy.owner],c=g.cities.find(c=>c.id===spy.city),m=SPY_MISSIONS[spy.mission];if(!p.alive||!c||c.owner<0||c.owner!==spy.targetOwner||spy.mission!=='counterspy'&&p.relations[c.owner]?.status==='alliance'){if(p.alive&&spy.mission==='rocketry'){
   spyReport(g,spy,event,false,'任务未能成功。');spy.readyAt=time(g)+20;
 }
 spy.status='idle';spy.city=null;spy.mission=null;continue;}if(spy.mission==='counterspy'){spy.readyAt=time(g)+320;continue;}const defended=counterspyStrength(g,c),valid=spy.mission==='rocketry'?canDelayExpedition(g,g.players[c.owner])&&portOperational(g,c):!m.building||c.buildings.some(k=>k===m.building)||c.districts.some(d=>d.item===m.building),chance=Math.max(.05,Math.min(.95,(m.chance+spy.level*.08+(spy.sourcesCity===c.id&&spy.sourcesUntil>time(g)?.15:0))*defended.multiplier-defended.penalty)),success=valid&&(m.chance===1||roll(g)<chance);let text='任务未能成功。';
 if(valid)ageRecord(g,success?p:g.players[c.owner],[success?'operation':'defense'],'spy:'+spy.id+':'+spy.readyAt);
 if(success){text=m.name+'成功。';if(spy.mission==='rocketry')text+=' 对方远征将晚 '+delayExpedition(g,g.players[c.owner],event)+' 轮抵达。';if(spy.mission==='sources'){spy.sourcesCity=c.id;spy.sourcesUntil=time(g)+600;}if(spy.mission==='listening'){spy.listeningOwner=c.owner;spy.listeningUntil=time(g)+200;}if(spy.mission==='funds'){const n=Math.min(g.players[c.owner].gold,100+spy.level*40);g.players[c.owner].gold-=n;p.gold+=n;text+=` 获得 ${Math.floor(n)} 金币。`;}if(spy.mission==='technology'){const keys=g.players[c.owner].techs.filter(k=>!p.techs.includes(k)&&!p.boosts.includes(k)&&TECHS[k]?.requires.every(r=>p.techs.includes(r)));if(keys[0]){p.boosts.push(keys[0]);ageBoost(g,p,keys[0]);}else text+=' 没有可窃取的新尤里卡。';}if(spy.mission==='sabotage'){if(c.production)c.production.progress=Math.max(0,c.production.progress-40-20*spy.level);}if(spy.mission==='unrest'){c.loyalty=Math.max(0,c.loyalty-15);delete c.loyaltyStatus;}if(spy.mission==='governor'){const gov=Object.values(g.players[c.owner].governors?.roster||{}).find(r=>r.city===c.id);if(gov)gov.establishedAt=Math.max(gov.establishedAt,time(g)+100);}spy.successes++;spy.level=Math.min(3,Math.floor(spy.successes/2));}
 else if(roll(g)<Math.min(.8,.2+defended.capture)){spy.status='captured';spy.captor=c.owner;if(g.players[c.owner]?.relations[p.id])g.players[c.owner].relations[p.id].intrusionTurn=g.turn;promiseIncident(g,c.owner,p.id,'intrusion',event);text='间谍被捕，可通过外交交易交换。';const chancery=g.cities.some(o=>o.owner===c.owner&&o.buildings?.includes('chancery')&&o.districts?.some(d=>d.item==='diplomatic_quarter'&&!g.map.tiles[d.tile]?.pillaged));if(chancery)g.players[c.owner].scienceBank=(g.players[c.owner].scienceBank||0)+50;event(g,'espionage','反谍部门拘捕了境外间谍'+(chancery?'（大使办公厅 +50 科技）':'')+'。',c.owner,c.tile);}else if(roll(g)<.15){spy.status='dead';text='间谍在撤离时失踪。';}
 if(!['captured','dead'].includes(spy.status))spy.status='idle';spy.readyAt=time(g)+20;spyReport(g,spy,event,success,text);}
 for(const p of g.players)if(p.alive&&!p.manual){const best=spyActions(g,p,{reassign:true}).filter(a=>a.hint.utility>0&&!promised(g,p,p.knownCities[a.city]?.owner,'intrusion')).sort((a,b)=>b.hint.utility-a.hint.utility)[0];if(best)try{applySpyAction(g,p,best,event);}catch{}}
}
export function espionageView(g,view){const {rocketry,...regular}=SPY_MISSIONS,targets=rocketryTargets(g,g.players[view]).map(c=>c.id);return {missions:targets.length||g.espionage?.agents.some(a=>a.mission==='rocketry'&&(view<0||a.owner===view))?SPY_MISSIONS:regular,rocketryTargets:targets,agents:(g.espionage?.agents||[]).filter(a=>view<0||a.owner===view||a.status==='captured'&&a.captor===view).map(a=>a.owner===view||view<0?{...a}:{id:a.id,owner:a.owner,captor:a.captor,status:'captured'}),reports:(g.espionage?.reports||[]).filter(r=>view<0||r.player===view)};}
