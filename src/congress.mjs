import {activeGovernor} from './governor-data.mjs';
import {POLICIES,UNITS,BUILDINGS,RELIGIONS,RESOURCES,PLANT_FUEL,CITY_STATE_TYPES,DISTRICT_LEVELS,usesSpecialtySlot,resourceRevealed,developedResource,removeTradeRoutes,unitRoleClass,leaderFor,nationalEffects,civilizationEra,gamePace} from './rules.mjs';
import {GREAT_PERSON_CLASSES} from './heritage-data.mjs';
import {awardDiplomaticPoints,victoryEnabled} from './victory-rules.mjs';

export const CONGRESS_RULES={interval:40,votingPeriods:4,effectPeriods:20,history:4,maxExtraVotes:10};
// Version 1 worlds keep their existing 40/4/20 calendar, including any open vote.
// The shortest calendar still leaves two voting turns and time to rebuild favor.
export function congressSchedule(g,version=g.congress?.version){
 if(version!==2&&version!==3)return CONGRESS_RULES;
 const factor=gamePace(g).factor,interval=Math.max(15,Math.round(CONGRESS_RULES.interval*factor));
 return {interval,votingPeriods:Math.max(2,Math.round(CONGRESS_RULES.votingPeriods*factor)),effectPeriods:Math.round(interval/2)};
}
const legacyTopics={
  science:{name:'国际科研协作',description:'各国科技 +15%，生产力 −5%。',effects:{science:.15,production:-.05}},
  trade:{name:'全球贸易协定',description:'各国城市金币 +15%（不干涉既有战事或边境管制）。',effects:{gold:.15}},
  heritage:{name:'世界文化交流',description:'各国文化 +15%、旅游 +10%。',effects:{culture:.15,tourism:.1}},
  relief:{name:'民生重建计划',description:'各国食物 +15%，军备生产 −10%。',effects:{food:.15,militaryProduction:-.1}},
  mercenaries:{name:'雇佣兵法案',description:'各国金币买兵费用降低 30%。',effects:{unitPurchaseDiscount:.3}},
  urbanization:{name:'城市建设法案',description:'各国区域建造效率 +25%。',effects:{districtProduction:.25}},
  disarmament:{name:'核裁军协议',description:'原子弹与发射井造价提高 50%，科研 +5%。',effects:{nuclearCostPenalty:.5,science:.05}},
  luxury_ban:{name:'节俭与工业动员令',description:'各国生产力 +10%、金币 +10%、食物 −5%。',effects:{production:.1,gold:.1,food:-.05}}
};
function motion(name,targetType,era,optionA,optionB){
 return {name,targetType,era,optionA,optionB,description:optionA+' / '+optionB};
}
// Government, congress and the player UI share this catalogue. Legacy keys remain
// distinct so saved rounds never acquire new ballot semantics halfway through.
const motions={
 charter:motion('贸易宪章','civ',2,'通往该国的国际商路双方金币 +4，该国商路容量 +1。','立即中止并禁止该国的所有国际商路。'),
 luxuries:motion('奢侈品管制','luxury',2,'该奢侈品额外一份复本可供应宜居度。','该奢侈品不再提供宜居度。'),
 patronage:motion('城市赞助法案','district',2,'区域及配套建筑生产 +35%，区域建成时扩张一圈领土。','禁止新建该区域，已有区域照常运作。'),
 arms:motion('佣兵与军备法案','arm',2,'该类部队金币购买及升级费用 −40%。','该类部队建造与购买费用 +50%，维护费 +35%。'),
 doctrine:motion('宗教公议','religion',2,'神学辩论战力 +8，信奉该教的城市信仰 +20%。','传播压力 −50%，各国可在和平时驱逐该教传教士。'),
 scholars:motion('伟人赞助令','person',4,'该类伟人点 +50%，赞助费用 −25%。','该类伟人点停止增长，已有进度保留。'),
 borders:motion('边境与移民主权','civ',4,'该国城市人口增长 +25%，忠诚 +4。','该国非首都城市忠诚 −4，全境禁止购买地块。'),
 forces:motion('军种条约','force',4,'该军种战斗力 +4。','该军种战斗力 −4。'),
 fuel:motion('能源与工业公约','fuel',4,'此类电站发电上限翻倍，单位耗燃料减半，所在城市生产 +15%。','禁止新建此类电站，已有电站燃料消耗和碳排放翻倍。'),
 protection:motion('城邦保护法','state',4,'此类城邦的宗主国享受使节和宗主产出 +50%。','冻结向此类城邦派遣使节，宣战招致谴责和额外厌战。'),
 nonproliferation:motion('核不扩散条约','civ',6,'保留该国核武，其他国家核武制造费用 +50%。','销毁该国一半核弹头。若无库存则禁止制造核武及发射井。'),
 digital:motion('数字主权与网络公约','civ',6,'该国算力 +20%，网络防御 +6，免疫舆论渗透。','针对该国的网络攻击成功率 +25%，耗时减半。其旅游与舆论辐射 −35%。'),
 leadership:motion('世界领袖决议','civ',5,'授予该国 2 点外交胜利积分。','扣除该国 2 点外交胜利积分。')
};
export const CONGRESS_TOPICS={...legacyTopics,...motions};
const names=catalogue=>Object.fromEntries(Object.entries(catalogue).map(([k,v])=>[k,v.name]));
const roleNames={melee:'近战',cavalry:'骑兵',ranged:'远程',siege:'攻城',naval:'海军',recon:'侦察',air:'空军'};
const roles=new Set(Object.keys(UNITS).filter(k=>!UNITS[k].civilian).map(unitRoleClass));
const arm=Object.fromEntries(Object.entries(roleNames).filter(([k])=>roles.has(k)));
const labels={
 arm,force:{...arm,land:'陆军'}, // Older sessions used a single land service.
 state:names(CITY_STATE_TYPES),
 person:Object.fromEntries(GREAT_PERSON_CLASSES.map(c=>[c.key,c.name])),
 fuel:Object.fromEntries(Object.values(PLANT_FUEL).filter(k=>k!=='uranium').map(k=>[k,RESOURCES[k].name])),
 district:Object.fromEntries(Object.keys(DISTRICT_LEVELS).filter(usesSpecialtySlot).map(k=>[k,BUILDINGS[k].name])),
 religion:names(RELIGIONS),
 luxury:names(Object.fromEntries(Object.entries(RESOURCES).filter(([,r])=>r.category==='luxury')))
};
export function congressTargetName(topic,target){
 return labels[motions[topic]?.targetType]?.[target]??'';
}
function targets(g,topic,participants){
 const type=motions[topic].targetType;
 if(type==='civ')return participants.slice();
 const keys=Object.keys(labels[type]);
 if(type==='religion')return keys.filter(k=>g.players.some(p=>p.religion===k));
 if(type==='fuel')return keys.filter(k=>participants.some(id=>resourceRevealed(k,g.players[id])));
 if(type==='arm'||type==='force'){
  const modern=participants.some(id=>civilizationEra(g.players[id])>=5);
  return keys.filter(k=>k!=='land'&&(k!=='air'||modern));
 }
 return keys;
}
export const extraVoteCost=n=>5*n*(n+1);
const ballot=v=>typeof v==='string'?{choice:v,extra:0,cost:0}:v;
export function initializeCongress(g,{eraGate=false,paced=false}={}){
 const version=paced?3:1;
 g.congress??={version,sequence:0,nextTurn:g.turn+congressSchedule(g,version).interval,current:null,resolutions:[],history:[],...(eraGate?{eraGate:1}:{})};
 for(const c of [g.congress.current,...g.congress.history].filter(Boolean))for(const a of c.agenda)for(const [id,v]of Object.entries(a.ballots))a.ballots[id]=ballot(v);
 return g.congress;
}
export function congressEffects(g){const effects={};for(const r of g.congress?.resolutions||[])if(r.expires>g.turn)for(const [key,n]of Object.entries(CONGRESS_TOPICS[r.topic]?.effects||{}))effects[key]=(effects[key]||0)+n;return effects;}
export function diplomaticFavorIncome(g,p,suzerain=()=>null){
 const time=g.realtime?.time??g.turn*20;
 const tiers={chiefdom:0,republic:1,oligarchy:1,autocracy:1,merchant:2,monarchy:2,theocracy:2,democracy:3,communism:3,fascism:3,digital:4,synthetic:4,technocracy:4};
 const government=tiers[p.government]||0;
 let cityStates=0,patrons=0;
 for(const s of g.cityStates?.states||[])if(suzerain(g,s)===p.id){
   patrons++;
   cityStates+=s.envoys?.[p.id]>=9?2:1;
 }
 const alliances=Object.entries(p.relations).filter(([id,r])=>g.players[id]?.alive&&r.status==='alliance'&&r.allianceUntil>time).reduce((n,[,r])=>n+Math.min(3,1+Math.floor((r.alliancePoints||0)/30)),0);
 const occupiedCapitals=g.players.filter(o=>o.id!==p.id&&(o.originalCapital??o.capital)!==null&&g.cities.find(c=>c.id===(o.originalCapital??o.capital))?.owner===p.id).length,occupation=occupiedCapitals?-5*occupiedCapitals:0;
 const dqCity=g.cities.find(c=>c.owner===p.id&&c.districts?.some(d=>d.item==='diplomatic_quarter'&&!g.map.tiles[d.tile]?.pillaged));
 const diplomaticDistrict=dqCity?(1+(dqCity.buildings?.includes('consulate')?1:0)+(dqCity.buildings?.includes('chancery')?1:0)):0;
 const league=p.ageEffects?.league?patrons:0;
 return {government,cityStates,alliances,occupation,...(league?{league}:{}),...(diplomaticDistrict?{diplomaticDistrict}:{}),total:p.ageEffects?.fallout?0:government+cityStates+alliances+occupation+diplomaticDistrict+league};
}
export function settleDiplomaticFavor(g,suzerain){for(const p of g.players)if(p.alive)p.diplomaticFavor=p.ageEffects?.fallout?0:Math.min(1e7,Math.max(0,(p.diplomaticFavor||0)+diplomaticFavorIncome(g,p,suzerain).total));}
const congressGoal=p=>p.strategy==='adaptive'?(p.aiState?.goal==='diplomacy'?'diplomacy':p.focus):p.strategy;
function votePreference(g,p,topic){
 const wars=Object.values(p.relations).filter(r=>r.status==='war').length,units=g.units.filter(u=>u.owner===p.id&&!UNITS[u.type].civilian),wounded=units.filter(u=>u.hp<65).length,cities=g.cities.filter(c=>c.owner===p.id),goal=congressGoal(p),bonuses=leaderFor(p).effects||{};
 let score=1;
 if(topic==='science')score+=['science','scientific'].includes(goal)?6:0,score-=wars?4:0,score+=(bonuses.science||0)*5;
 if(topic==='trade')score+=p.gold<100?5:1,score+=['gold','commerce','economy','diplomacy'].includes(goal)?5:0,score+=(bonuses.gold||0)*5;
 if(topic==='heritage')score+=['culture','diplomacy'].includes(goal)?6:0,score+=(bonuses.culture||0)*5;
 if(topic==='relief')score+=cities.some(c=>c.food<5)||wounded>units.length*.35?5:0,score-=wars&&wounded<units.length*.25?6:0;
 if(topic==='mercenaries')score+=wars||p.gold>400?5:-1;
 if(topic==='urbanization')score+=cities.length>=3?5:2;
 if(topic==='disarmament')score+=(p.nuclearStockpile>0||p.thermonuclearStockpile>0)?-6:4;
 if(topic==='luxury_ban')score+=wars||goal==='industry'?4:-1;
 return score>0?'support':score<0?'oppose':'abstain';
}
function selectTarget(g,p,a,resources){
 const t=a.targets,goal=congressGoal(p),war=id=>p.relations[id]?.status==='war';
 if(motions[a.topic].targetType==='civ'){
  const rival=t.find(id=>p.met.includes(id)&&g.players[id]?.alive&&war(id));
  return rival!==undefined?['oppose',rival]:['support',p.id];
 }
 const own=g.cities.filter(c=>c.owner===p.id);
 const best=score=>t.slice().sort((a,b)=>score(b)-score(a))[0];
 let target=t[0],choice='support';
 if(a.topic==='doctrine'){
  if(t.includes(p.religion))target=p.religion;else choice='oppose';
 }else if(a.topic==='luxuries'){
  // The browser imports this module for ballot labels. Inject the engine's
  // live inventory only when scoring a luxury. Standalone callers can still
  // rank domestic deposits without pulling in server-side simulation modules.
  const goods=resources?resources(g,p):{};
  if(!resources)for(const tile of g.map.tiles){
    if(tile.owner===p.id&&t.includes(tile.resource)&&developedResource(tile)&&resourceRevealed(tile.resource,p))
      goods[tile.resource]=(goods[tile.resource]||0)+1;
  }
  target=t.find(k=>goods[k]>1)??t.find(k=>goods[k]>0)??t[0];
  if(!goods[target])choice='oppose';
 }else if(a.topic==='arms'||a.topic==='forces'){
  target=best(k=>g.units.filter(u=>u.owner===p.id&&!UNITS[u.type].civilian&&service(u.type,t)===k).length);
 }else if(a.topic==='patronage'){
  target=({science:'campus',culture:'theater',gold:'commercial',naval:'harbor',industry:'industrial',faith:'holy',military:'barracks'})[goal]||best(k=>own.filter(c=>c.production?.item===k).length);
 }else if(a.topic==='fuel'){
  const n=k=>own.filter(c=>c.buildings.includes(k+'plant')).length;
  target=best(n);if(!n(target))choice='oppose';
 }else if(a.topic==='scholars'){
  target=best(k=>p.greatPeople?.points?.[k]||0);
 }else if(a.topic==='protection'){
  target=best(k=>(g.cityStates?.states||[]).filter(s=>s.type===k&&s.met.includes(p.id)).length);
 }
 return [choice,target];
}
function service(item,choices){
 const role=unitRoleClass(item);
 return choices.includes('land')&&!['air','naval','siege'].includes(role)?'land':role;
}
function recommend(g,p,c,a,budget,resources){
 let [choice,target]=a.targets&&a.topic!=='leadership'?selectTarget(g,p,a,resources):[votePreference(g,p,a.topic),undefined];
 if(a.topic==='leadership'){
  const leader=c.participants.filter(id=>g.players[id].alive&&id!==p.id&&(!a.targets||p.met.includes(id))).sort((a,b)=>(g.players[b].diplomaticPoints||0)-(g.players[a].diplomaticPoints||0)||a-b)[0];
  const threat=leader!==undefined&&(g.players[leader].diplomaticPoints||0)>=14;
  choice=threat?'lose':'gain';target=threat?leader:p.id;
 }
 const goal=congressGoal(p)==='diplomacy',desired=a.topic==='leadership'?goal||choice==='lose'?4:2:goal?2:1;
 let extra=0;while(extra<desired&&extraVoteCost(extra+1)<=budget)extra++;
 if(choice==='abstain')extra=0;
 return {type:'voteCongress',congress:c.id,topic:a.topic,choice,...(target!==undefined?{target}:{}),extra,hint:{votes:c.weights[p.id]+extra,favorCost:extraVoteCost(extra),utility:a.topic==='leadership'?160:80}};
}
export function congressActions(g,p,resources){
 const c=g.congress?.current;if(!c||c.closesTurn<=g.turn||!p.alive||!c.participants.includes(p.id))return [];
 let budget=p.diplomaticFavor||0;return c.agenda.filter(a=>a.ballots[p.id]===undefined).map(a=>{const v=recommend(g,p,c,a,budget,resources);budget-=v.hint.favorCost;return v;});
}
// The player menu enumerates legal choices; native recommendations stay separate.
export function congressPlayerActions(g,p){
 const c=g.congress?.current;if(!c||c.closesTurn<=g.turn||!p.alive||!c.participants.includes(p.id))return [];
 const actions=[];
 for(const a of c.agenda.filter(a=>a.ballots[p.id]===undefined)){
  actions.push({type:'voteCongress',congress:c.id,topic:a.topic,choice:'abstain',extra:0,hint:{votes:c.weights[p.id],favorCost:0,currency:'diplomaticFavor'}});
  const lead=a.topic==='leadership',targets=a.targets?.filter(id=>motions[a.topic].targetType!=='civ'||g.players[id].alive)??(lead?c.participants.filter(id=>g.players[id].alive):[undefined]);
  for(const choice of lead?['gain','lose']:['support','oppose'])for(const target of targets)for(let extra=0;extra<=CONGRESS_RULES.maxExtraVotes&&extraVoteCost(extra)<=(p.diplomaticFavor||0);extra++){
   actions.push({type:'voteCongress',congress:c.id,topic:a.topic,choice,...(target===undefined?{}:{target}),extra,hint:{votes:c.weights[p.id]+extra,favorCost:extraVoteCost(extra),currency:'diplomaticFavor'}});
  }
 }
 return actions;
}
function checkedBallot(g,p,c,agenda,a){
 const extra=a.extra??0,choices=agenda.topic==='leadership'?['gain','lose','abstain']:['support','oppose','abstain'];
 if(!choices.includes(a.choice)||!Number.isInteger(extra)||extra<0||extra>CONGRESS_RULES.maxExtraVotes||a.choice==='abstain'&&extra!==0||agenda.topic==='leadership'&&a.choice!=='abstain'&&(!Number.isInteger(a.target)||!c.participants.includes(a.target)||!g.players[a.target].alive))throw Error('大会投票选项无效。');
 if(agenda.targets&&(a.choice==='abstain'?a.target!==undefined:
    !agenda.targets.includes(a.target)||motions[agenda.topic].targetType==='civ'&&!g.players[a.target]?.alive))throw Error('本议题需要有效的表决对象。');
 if(agenda.ballots[p.id]!==undefined)throw Error('本项议题已经投票。');
 return {choice:a.choice,extra,cost:extraVoteCost(extra),...((agenda.targets||agenda.topic==='leadership')&&a.choice!=='abstain'?{target:a.target}:{})};
}
function commit(g,p,c,agenda,a){
 const v=checkedBallot(g,p,c,agenda,a);
 if(v.cost>(p.diplomaticFavor||0))throw Error('外交支持不足。');
 p.diplomaticFavor-=v.cost;agenda.ballots[p.id]=v;
}
export function castCongressVote(g,p,a){
 const c=g.congress?.current;
 if(!c||c.id!==a.congress||!c.participants.includes(p.id)||!p.alive||g.turn>=c.closesTurn)throw Error('大会投票无效或已经截止。');
 // Native players can still file one motion at a time. A signed slate is atomic.
 if(a.votes===undefined){
  const agenda=c.agenda.find(x=>x.topic===a.topic);
  if(!agenda)throw Error('大会议题无效。');
  return commit(g,p,c,agenda,a);
 }
 const open=c.agenda.filter(x=>x.ballots[p.id]===undefined);
 if(!Array.isArray(a.votes)||!open.length||a.votes.length!==open.length)throw Error('待投议题已变化，请核对选票。');
 const pending=open.map(x=>{
  const entry=a.votes.find(v=>v?.topic===x.topic);
  if(!entry)throw Error('请为每项议题表决或选择弃权。');
  return [x,checkedBallot(g,p,c,x,entry)];
 });
 const cost=pending.reduce((n,[,v])=>n+v.cost,0);
 if(cost>(p.diplomaticFavor||0))throw Error('外交支持不足。');
 p.diplomaticFavor-=cost;
 for(const [x,v] of pending)x.ballots[p.id]=v;
}
function enact(g,r){
 if(r.choice!=='oppose')return;
 if(r.topic==='charter')removeTradeRoutes(g,route=>{
  const to=route.to<0?-1:g.cities.find(c=>c.id===route.to)?.owner;
  return to!==route.owner&&(to===r.target||route.owner===r.target);
 });
 if(r.topic==='nonproliferation'){
  const p=g.players[r.target],n=p.nuclearStockpile||0,h=p.thermonuclearStockpile||0;
  if(n+h===0){r.embargo=true;return;}
  const count=Math.ceil((n+h)/2),hydrogen=Math.min(h,count);
  p.thermonuclearStockpile=h-hydrogen;p.nuclearStockpile=n-(count-hydrogen);
 }
}
function aggregateTargets(c,a,eligible){
 const options=a.targets??(a.topic==='leadership'?c.participants:null);
 if(!options)return;
 const counts=Object.fromEntries(options.map(k=>[k,[0,0]]));
 for(const id of eligible){
  const v=ballot(a.ballots[id]);
  if(!v||v.choice==='abstain'||!Object.hasOwn(counts,v.target))continue;
  counts[v.target][v.choice==='gain'||v.choice==='support'?0:1]+=c.weights[id]+v.extra;
 }
 return counts;
}
function resolveAgenda(g,c,a,event,effectPeriods,record){
 const eligible=c.participants.filter(id=>g.players[id].alive),lead=a.topic==='leadership',sides=lead?['gain','lose']:['support','oppose'],tally=Object.fromEntries([...sides,'abstain'].map(k=>[k,0]));
 let total=0;
 for(const id of eligible){const v=ballot(a.ballots[id]),weight=c.weights[id]+(v?.extra||0);total+=weight;tally[v?.choice||'abstain']+=weight;}
 const counts=aggregateTargets(c,a,eligible);
 if(counts)a.targetTally=counts;
 const cast=tally[sides[0]]+tally[sides[1]],quorum=total>0&&cast>=Math.ceil(total/2);
 let choice=quorum&&tally[sides[0]]!==tally[sides[1]]?(tally[sides[0]]>tally[sides[1]]?sides[0]:sides[1]):null;
 let target=null;
 if((lead||a.targets)&&choice){
  const targets=new Map(),order=a.targets||c.participants;
  for(const id of eligible){
   const v=ballot(a.ballots[id]);
   if(v?.choice!==choice||motions[a.topic].targetType==='civ'&&!eligible.includes(v.target))continue;
   const n=targets.get(v.target)||{votes:0,nations:0};
   n.votes+=c.weights[id]+v.extra;n.nations++;targets.set(v.target,n);
  }
  target=[...targets].sort((a,b)=>b[1].votes-a[1].votes||b[1].nations-a[1].nations||order.indexOf(a[0])-order.indexOf(b[0]))[0]?.[0]??null;
  if(target===null)choice=null;
  if(lead&&target!==null)awardDiplomaticPoints(g,g.players[target],choice==='gain'?2:-2,'congress:'+c.id+':leadership:target','世界领袖决议');
 }
 const passed=a.targets?target!==null:choice===sides[0]&&(!lead||target!==null);Object.assign(a,{tally,passed,result:{choice,target,quorum}});
 if(!lead&&passed){
  const r={congress:c.id,topic:a.topic,...(a.targets?{choice,target}:{}),expires:g.turn+effectPeriods};
  enact(g,r);
  g.congress.resolutions.push(r);
 }
 for(const id of eligible){const v=ballot(a.ballots[id]);if(!v||v.choice==='abstain')continue;const won=choice!==null&&v.choice===choice&&(!(a.targets||lead)||v.target===target);
  if(won)record?.(g,g.players[id],['resolution'],'resolution:'+c.id+':'+a.topic);
  if(won){
   const p=g.players[id],before=p.diplomaticPoints;
   awardDiplomaticPoints(g,p,1,'congress:'+c.id+':'+a.topic+':'+id,'大会同案投票');
   v.points=p.diplomaticPoints-before;
  }
  else if(v.cost){const refund=(lead||a.targets)&&target!==null&&v.choice===choice?Math.floor(v.cost/2):v.cost;const p=g.players[id],before=p.diplomaticFavor;p.diplomaticFavor=p.ageEffects?.fallout?0:Math.min(1e7,before+refund);v.refund=Math.max(0,p.diplomaticFavor-before);}
 }
 if(a.targets&&!lead){
  const what=motions[a.topic].targetType==='civ'?'代表团 #'+(target+1):congressTargetName(a.topic,target);
  event(g,'congress',`国际大会：${motions[a.topic].name} · ${passed?(choice==='support'?'扶持':'制裁')+' · '+what:'未形成有效结果'}（${tally.support} / ${tally.oppose}）。`,null);
  return;
 }
 event(g,'congress',lead?`世界领袖决议：${choice&&target!==null?(choice==='gain'?'授予':'扣除')+'匿名代表团 #'+(target+1)+' 2 点外交胜利积分':'未形成有效结果'}。`:`国际大会：${CONGRESS_TOPICS[a.topic].name}${passed?'通过':'未通过'}（赞成 ${tally.support} / 反对 ${tally.oppose} / 弃权 ${tally.abstain}）。`,null);
}
export function congressOpeningLabel(state,unit='周期'){
 return state?.waitingForMedieval?'中世纪后召开':Number.isInteger(state?.nextTurn)?'第 '+state.nextTurn+' '+unit+'召开':'待召开';
}
function congressParticipants(g){return g.players.filter(p=>p.alive&&g.cities.some(c=>c.owner===p.id));}
function firstCongressWaiting(g,state,participants=congressParticipants(g)){
 return state.eraGate===1&&state.sequence===0&&(!participants.some(p=>civilizationEra(p)>=2)||participants.length<2);
}
function weight(g,id){
 const p=g.players[id];
 return Math.min(8,1+(activeGovernor(g,p,'gov_diplomat','aa')?2:0)
  +(nationalEffects(p,g.realtime?.time??g.turn*20).congressVotes||0)
  +(g.wonders.potala_palace&&g.cities.some(c=>c.id===g.wonders.potala_palace.city&&c.owner===id)?1:0)
  +p.policies.reduce((s,k)=>s+(POLICIES[k]?.congressVotes||0),0));
}
function agendaFor(g,s,id,participants){
 const era=Math.max(2,...participants.map(k=>civilizationEra(g.players[k]))),v3=s.version===3;
 let topics=[];
 if(v3){
  const pool=era>=6?['nonproliferation','digital']:era>=4?['scholars','borders','forces','fuel','protection']:['charter','luxuries','patronage','arms','doctrine'];
  // Rotate deterministically and skip motions with no valid targets at opening.
  for(let i=0;i<pool.length&&topics.length<2;i++){
   const topic=pool[((id-1)*2+i)%pool.length];
   if(targets(g,topic,participants).length)topics.push(topic);
  }
 }else{
  const keys=Object.keys(legacyTopics),start=((id-1)*2)%keys.length;
  topics=[keys[start],keys[(start+1)%keys.length]];
 }
 if(era>=5&&victoryEnabled(g,'diplomacy'))topics.push('leadership');
 return topics;
}
export function congressTurn(g,event,record,resources){
 const state=initializeCongress(g),schedule=congressSchedule(g);state.resolutions=state.resolutions.filter(r=>r.expires>g.turn);const current=state.current;
 if(current&&g.turn>=current.closesTurn){
  for(const id of current.participants){const p=g.players[id];if(p.alive&&!p.manual)for(const a of current.agenda)if(a.ballots[id]===undefined)commit(g,p,current,a,recommend(g,p,current,a,p.diplomaticFavor||0,resources));}
  for(const a of current.agenda)resolveAgenda(g,current,a,event,schedule.effectPeriods,record);
  state.history.unshift({...current,finishedTurn:g.turn});state.history=state.history.slice(0,CONGRESS_RULES.history);state.current=null;
 }
 if(!state.current&&g.turn>=state.nextTurn){
  const eligible=congressParticipants(g);
  // The first scheduled congress also requires Medieval progress. Retry next economic round.
  if(firstCongressWaiting(g,state,eligible)){state.nextTurn=g.turn+1;return;}
  state.nextTurn=g.turn+schedule.interval;const participants=eligible.map(p=>p.id);if(participants.length<2)return;
  const id=++state.sequence,topics=agendaFor(g,state,id,participants);
  state.current={id,openedTurn:g.turn,closesTurn:g.turn+schedule.votingPeriods,participants,
   weights:Object.fromEntries(participants.map(id=>[id,weight(g,id)])),
   agenda:topics.map(topic=>({topic,...(state.version===3?{targets:targets(g,topic,participants)}:{}),ballots:{}}))};
  event(g,'congress',`第 ${id} 届国际大会召开，${participants.length} 国代表出席，第 ${state.current.closesTurn} 回合投票截止。`,null);
 }
}
// Return aggregate facts only. A target can be public without revealing its owners.
function motionFacts(g,a,view,fuelUse){
 const type=motions[a.topic]?.targetType;
 if(type==='luxury'){
  const developed=new Set(),count=Object.keys(labels.luxury).length;
  for(const t of g.map.tiles){
   if(t.resource&&(t.owner!=null&&t.owner>=0||t.cityStateTerritory)&&labels.luxury[t.resource]&&developedResource(t))developed.add(t.resource);
   if(developed.size===count)break;
  }
  return {developed:[...developed]};
 }
 if(type==='state'){
  const counts={};
  for(const s of g.cityStates?.states||[])if(!s.razed&&s.capturedBy===null)counts[s.type]=(counts[s.type]||0)+1;
  return {stateCounts:counts};
 }
 if(type==='fuel'&&view>=0){
  const operating={};
  for(const {fuel,units} of fuelUse?.()?.values()||[])if(units>0)operating[fuel]=(operating[fuel]||0)+1;
  return {operating};
 }
 if(type==='religion'&&view>=0){
  const cities=g.cities.filter(c=>c.owner===view);
  return {majority:a.targets?.find(k=>cities.filter(c=>g.players[c.religion]?.religion===k).length>cities.length/2)};
 }
 return {};
}
export function congressView(g,view=-1,fuelUse){
 const s=g.congress||{version:1,sequence:0,nextTurn:g.turn+CONGRESS_RULES.interval,current:null,resolutions:[],history:[]};
 const c=s.current,ids=(c?.participants||congressParticipants(g).map(p=>p.id)).filter(id=>g.players[id].alive);
 const known=id=>view<0||id===view||g.players[view]?.met?.includes(id);
 const seats=ids.map(id=>({id,known:known(id),points:known(id)?g.players[id].diplomaticPoints||0:null}));
 // Do not forward raw voter records, including to spectators. Only the owner
 // may see a receipt. The resolver freezes aggregates before anyone is eliminated.
 function session(x,finished){
  const participants=finished?x.participants:ids;
  const weights=view>=0&&x.weights[view]!=null?{[view]:x.weights[view]}:{};
  const agenda=x.agenda.map(a=>{
   const own=view>=0?ballot(a.ballots[view]):null;
   const targets=!finished&&motions[a.topic]?.targetType==='civ'&&a.targets?participants:a.targets;
   const row={topic:a.topic,...(targets?{targets}:{}),ballots:own?{[view]:{...own}}:{}};
   if(!finished)return {...row,...motionFacts(g,a,view,fuelUse)};
   return {...row,tally:a.tally,result:a.result,passed:a.passed,targetTally:a.targetTally??aggregateTargets(x,a,x.participants)};
  });
  return {id:x.id,openedTurn:x.openedTurn,closesTurn:x.closesTurn,participants,weights,agenda,
   ...(finished?{finishedTurn:x.finishedTurn}:{standings:Object.fromEntries(seats.filter(d=>d.known).map(d=>[d.id,d.points]))})};
 }
 return {version:s.version,sequence:s.sequence,nextTurn:s.nextTurn,eraGate:s.eraGate,resolutions:s.resolutions,seats,
  modern:g.players.some(p=>p.alive&&civilizationEra(p)>=4),upcoming:agendaFor(g,s,s.sequence+1,ids),
  ...(firstCongressWaiting(g,s)?{waitingForMedieval:true}:{}),
  current:c?session(c,false):null,history:s.history.map(x=>session(x,true))};
}
export function validateCongress(g){
 const s=g.congress;if(s===undefined)return;
 const {interval,votingPeriods}=congressSchedule(g);
 const period=n=>Number.isInteger(n)&&n>=1&&n<=g.turn+(s?.version>=2?interval:60),player=id=>Number.isInteger(id)&&!!g.players[id];
 const v3=s?.version===3;
 const validTarget=(topic,target,ids)=>motions[topic]?.targetType==='civ'?ids.includes(target):
  typeof target==='string'&&Object.hasOwn(labels[motions[topic]?.targetType]||{},target);
 const validTargets=(a,c)=>v3?Object.hasOwn(motions,a.topic)&&Array.isArray(a.targets)&&a.targets.length>0&&
   new Set(a.targets).size===a.targets.length&&a.targets.every(t=>validTarget(a.topic,t,c.participants)):
   (Object.hasOwn(legacyTopics,a.topic)||a.topic==='leadership')&&a.targets===undefined;
 const validResolution=r=>!!r&&(v3?Object.hasOwn(motions,r.topic)&&r.topic!=='leadership'&&
   ['support','oppose'].includes(r.choice)&&validTarget(r.topic,r.target,g.players.map(p=>p.id))&&
   (r.embargo===undefined||r.embargo===true&&r.topic==='nonproliferation'&&r.choice==='oppose'):
   Object.hasOwn(legacyTopics,r.topic))&&Number.isInteger(r.congress)&&r.congress>=1&&r.congress<=s.sequence&&period(r.expires);
 function validVote(a,id,raw,c){
  const v=ballot(raw),lead=a.topic==='leadership';
  if(!c.participants.includes(+id)||String(+id)!==id||!v||typeof v!=='object')return false;
  const options=lead?['gain','lose','abstain']:['support','oppose','abstain'];
  if(!options.includes(v.choice)||!Number.isInteger(v.extra)||v.extra<0||v.extra>CONGRESS_RULES.maxExtraVotes||v.cost!==extraVoteCost(v.extra))return false;
  if(v.points!==undefined&&v.points!==0&&v.points!==1)return false;
  if(v.refund!==undefined&&(!Number.isInteger(v.refund)||v.refund<0||v.refund>v.cost))return false;
  if(v.choice==='abstain')return v.extra===0&&(!v3||v.target===undefined);
  return v3?a.targets.includes(v.target):!lead||c.participants.includes(v.target);
 }
 function validSession(c,finished=false){
  if(!c||!Number.isInteger(c.id)||c.id<1||c.id>s.sequence||!period(c.openedTurn)||!period(c.closesTurn)||c.closesTurn!==c.openedTurn+votingPeriods)return false;
  if(!Array.isArray(c.participants)||c.participants.length<2||c.participants.length>16||new Set(c.participants).size!==c.participants.length||!c.participants.every(player))return false;
  if(!c.weights||Object.keys(c.weights).length!==c.participants.length||!c.participants.every(id=>Number.isInteger(c.weights[id])&&c.weights[id]>=1&&c.weights[id]<=8))return false;
  if(!Array.isArray(c.agenda)||![2,3].includes(c.agenda.length)||new Set(c.agenda.map(a=>a?.topic)).size!==c.agenda.length)return false;
  if(v3&&(c.agenda.length===3)!==(c.agenda.at(-1)?.topic==='leadership'))return false;
  for(const a of c.agenda){
   if(!a||!validTargets(a,c)||!a.ballots||typeof a.ballots!=='object'||Array.isArray(a.ballots))return false;
   if(!Object.entries(a.ballots).every(([id,v])=>validVote(a,id,v,c)))return false;
   if(a.targetTally!==undefined){
    const options=a.targets??(a.topic==='leadership'?c.participants:null);
    if(!finished||!options||!a.targetTally||Object.keys(a.targetTally).length!==options.length)return false;
    for(const k of options){
     const counts=a.targetTally[k];
     if(!Array.isArray(counts)||counts.length!==2||!counts.every(n=>Number.isInteger(n)&&n>=0))return false;
    }
   }
   if(v3){
    const type=motions[a.topic].targetType;
    if(type==='civ'&&a.targets.length!==c.participants.length)return false;
    // Targets are frozen at opening. Retain pre-expansion lists in saves.
    if(['state','person'].includes(type)&&a.targets.length!==Object.keys(labels[type]).length)return false;
    if(finished&&(!a.result||a.result.target!==null&&!a.targets.includes(a.result.target)))return false;
   }
  }
  return !finished||period(c.finishedTurn);
 }
 if(!s||![1,2,3].includes(s.version)||s.eraGate!==undefined&&s.eraGate!==1||!Number.isInteger(s.sequence)||s.sequence<0||
    !period(s.nextTurn)||s.current&&!validSession(s.current)||!Array.isArray(s.history)||s.history.length>CONGRESS_RULES.history||
    s.history.some(c=>!validSession(c,true))||!Array.isArray(s.resolutions)||s.resolutions.length>4||s.resolutions.some(r=>!validResolution(r))||
    new Set(s.resolutions.map(r=>r.topic)).size!==s.resolutions.length)throw Error('Invalid world congress state.');
}
