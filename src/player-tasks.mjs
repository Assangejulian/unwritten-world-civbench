import {maxUnitHp} from './air-warfare.mjs';
import {movementBlocked} from './movement-rules.mjs';
import {governorActions} from './governors.mjs';
import {tradeDestinations} from './trade-destinations.mjs';
import {usesTraders,traderSlotsUsed} from './traders.mjs';
import {coastalWorkBlocked} from './climate.mjs';
import * as E from './engine.mjs';
import {cityStateEnvoyBlock,UNITS,RESOURCES,IMPROVEMENTS,dist,isWater,unitTransport,veteranChoices,improvementFor,improvementName,canChop} from './rules.mjs';
import {religionActions,religionTargets} from './religion.mjs';
import {fieldActions} from './warfare.mjs';
import {civilianMissionActions} from './civilian-missions.mjs';

// Owner-scoped, derived UI work. There is no saved task queue and no foreign army scan.
export const TASK_RANK={capture:0,defense:1,age:2,pantheon:3,production:4,research:5,civic:6,congress:7,governor:8,envoy:9,trade:10,unit:11};

// One reminder per decision, not per potential office, city-state or market.
function councilTasks(g,p,tasks){
 const options=governorActions(g,p);
 const assign=options.find(a=>a.type==='assignGovernor');
 const appoint=options.find(a=>a.type==='appointGovernor');
 const promote=options.find(a=>a.type==='promoteGovernor');
 const choice=assign||appoint||promote;
 if(choice)tasks.push({id:'governor',kind:'governor',modal:'governors',governor:choice.governor,
  title:assign?'派驻总督':appoint&&promote?'使用总督头衔':appoint?'任命总督':'晋升总督'});
 const state=g.cityStates?.states.find(s=>s.capturedBy===null&&s.met.includes(p.id)&&!cityStateEnvoyBlock(s,p.id,p.envoys,g));
 if(state)tasks.push({id:'envoy',kind:'envoy',modal:'worldsystems',state:state.id,title:'派遣使节'});
}

function tradeTasks(g,p,cities,traders,tasks){
 const staffed=usesTraders(g);
 if(!p.techs.includes('trade')&&!p.civics.includes('trade'))return;
 const capacity=E.tradeCapacity(g,p);
 if(g.routes.filter(r=>r.owner===p.id).length>=capacity)return;
 const vacancies=staffed?capacity-traderSlotsUsed(g,p):0;
 if(staffed&&!traders.length&&vacancies<=0)return;
 const markets=tradeDestinations(g,p),known=new Set(p.explored),viable=new Map();
 const hasRoute=c=>{
  if(!viable.has(c.id))viable.set(c.id,markets.some(target=>E.tradeQuote(g,p,c,target,known,true)));
  return viable.get(c.id);
 };
 if(!staffed){
  for(const c of cities)if(hasRoute(c))tasks.push({id:'trade:city:'+c.id,kind:'trade',city:c.id,tile:c.tile,title:'建立贸易路线',subtitle:c.name});
  return;
 }
 let dispatchable=false;
 for(const u of traders){
  const home=cities.find(c=>c.id===u.tradeHome);
  if(!home)continue;
  const direct=hasRoute(home);
  if(!direct&&!cities.some(c=>c!==home&&E.unitDeployment(g,p,c,'trader')&&hasRoute(c)))continue;
  dispatchable=true;
  tasks.push({id:'trade:'+u.id,kind:'trade',unit:u.id,tile:u.tile,title:direct?'建立贸易路线':'商人改驻',subtitle:home.name});
 }
 // A vacant slot needs a trader first. Offer one viable workshop, never
 // an empty ledger or a duplicate of an order already in the queue.
 if(!dispatchable&&vacancies>0){
  const city=cities.find(c=>!c.capturePending&&E.buildable(g,p,c,'trader')&&hasRoute(c));
  if(city)tasks.push({id:'trade:train',kind:'trade',city:city.id,tile:city.tile,command:'trainTrader',vacancies,
   title:'商路空缺 · 训练商人',subtitle:city.name});
 }
}
export function playerTasks(g,view){
 return (E.evaluate||((_,fn)=>fn()))(g,()=>{
 const p=g.players[view],time=g.realtime?.time??g.turn*20;
 const active=!!p?.manual&&p.alive&&(!g.turnOrder||g.turnOrder.order[g.turnOrder.index]===view);
 const result={player:view,active,tasks:[],unitActions:{}};if(!active||g.winner)return result;
 const own=g.cities.filter(c=>c.owner===view),traders=[];
 const offer=p.age?.pending;
 if(offer)result.tasks.push({id:'age:'+offer.index,kind:'age',modal:'age',title:'时代献礼'});
 councilTasks(g,p,result.tasks);
 for(const c of E.cityDispositionOptions(g,p))result.tasks.push({id:'capture:'+c.city,kind:'capture',city:c.city,tile:c.tile,title:'城市占领处置',subtitle:c.name,choices:[{label:'占领城市',action:{type:'keepCity',city:c.city}},...(c.canLiberate?[{label:'解放归还 '+c.originalName,action:{type:'liberateCity',city:c.city}}]:[]),{label:'摧毁城市',disabled:!c.canRaze,reason:c.reason||'摧毁城市及其中的建筑、巨作，原有领土恢复无主。',action:{type:'razeCity',city:c.city}}]});
 if(religionActions(g,p).some(a=>a.type==='pantheon'))result.tasks.push({id:'pantheon',kind:'pantheon',title:'选择万神殿',subtitle:'信仰已足够',modal:'religion'});
 for(const c of own){
  if(c.walls>0&&!c.attacked&&!c.capturePending){
   const targets=g.units.filter(u=>u.owner!==view&&!UNITS[u.type].civilian&&E.canCityAttackUnit(g,p,c,u));
   if(targets.length)result.tasks.push({id:'defense:'+c.id,kind:'defense',city:c.id,tile:c.tile,title:'城市可攻击',subtitle:c.name,command:'cityAttack',targets:targets.map(u=>u.id)});
  }
  if(!c.capturePending&&!c.production&&E.productionOptions(g,p,c).length)result.tasks.push({id:'production:'+c.id,kind:'production',city:c.id,tile:c.tile,title:'选择城市生产',subtitle:c.name});
 }
 for(const u of g.units.filter(u=>u.owner===view&&u.hp>0)){
  const s=UNITS[u.type],t=g.map.tiles[u.tile],ready=!u.activity&&!u.acted&&u.moves>0&&(u.cooldownUntil||0)<=time&&!movementBlocked(g,u),actions=[];
  if(u.type==='trader'){
   if(ready){traders.push(u);actions.push({label:'商路与驻地',icon:'trade',command:'trader'});}
   result.unitActions[u.id]=actions;continue;
  }
  if(ready&&!u.moveOrder){
   if(!s.civilian)actions.push({label:'警戒待命',icon:'alert',action:{type:'alert',unit:u.id}});
   if(!s.civilian&&u.hp<maxUnitHp(u.type)&&(s.domain!=='air'||E.operationalAirBase(g,p,u)))
     actions.push({label:'驻防至痊愈',icon:'recover',action:{type:'recover',unit:u.id}});
   actions.push({label:'休眠待命',icon:'sleep',action:{type:'sleep',unit:u.id}});
   if(s.domain!=='air'&&u.type!=='envoy'&&!s.religious)actions.push({label:'自动探索',icon:'explore',action:{type:'explore',unit:u.id}});
   if(u.type==='settler'&&!unitTransport(u,t)&&E.canSettle(g,p,t))actions.push({label:'建造城市',icon:'capture',action:{type:'found',unit:u.id}});
   for(const op of E.unitUpgradeOptions(g,p,u).filter(o=>o.available))actions.push({label:'升级为'+UNITS[op.item].name,icon:'upgrade',action:{type:'upgrade',unit:u.id,item:op.item,expectedCost:op.goldCost}});
   for(const key of veteranChoices(u))if(E.canTrainVeteran(g,p,u,key))actions.push({label:'专长晋升',icon:'promotion',command:'trainVeteran',item:key});
   if(u.type==='builder'&&!unitTransport(u,t)&&t.owner===view&&!coastalWorkBlocked(g,t)){const item=improvementFor(p,t);if(item)actions.push({label:'建造'+improvementName(t,item),icon:'production',action:{type:'improve',unit:u.id,item}});for(const item of E.patronSiteOptions(g,p,t))actions.push({label:'建造'+improvementName(t,item),icon:'production',action:{type:'improve',unit:u.id,item}});if(canChop(p,t)&&own.some(c=>dist(t,g.map.tiles[c.tile],g.map)<=3))actions.push({label:'清理地貌',icon:'work',command:'chop'});}
   const work=E.featureOrder(g,p,u);
   if(work)actions.push({label:work.type==='plantForest'?'人工植林':'清除沼泽',icon:'work',command:work.type});
   const removal=E.removalOrder(g,p,u);
   if(removal)actions.push({label:'拆除'+IMPROVEMENTS[removal.item].name,icon:'work',command:'removeImprovement'});
   const harvest=E.harvestOrder(g,p,u);
   if(harvest)actions.push({label:'收获'+RESOURCES[harvest.item].name,icon:'work',command:'harvestResource'});
   for(const a of fieldActions(g,p,u))if(a.type!=='repair'||!coastalWorkBlocked(g,t))actions.push({label:{buildFort:'建造堡垒',buildRoad:'铺设道路',buildDepot:'补给站 · 35 金',buildRailroad:a.hint?.goldCost?'铺设铁路 · 15 金':'铺设铁路 · 1 煤',buildTunnel:'开凿穿山隧道',repair:'修复设施',pillage:'掠夺',destroyRoad:'拆除道路',destroyFort:'拆除堡垒'}[a.type]||a.type,icon:'work',action:{type:a.type,unit:u.id}});
   const mergeMate=g.units.find(v=>E.canMergeCorps(g,p,u,v));if(mergeMate)actions.push({label:'整编为'+(u.formation==='corps'||mergeMate.formation==='corps'?(s.domain==='sea'?'无敌舰队':'军队'):(s.domain==='sea'?'舰队':'军团')),icon:'promotion',action:{type:'mergeCorps',unit:u.id,targetUnit:mergeMate.id}});
   for(const a of civilianMissionActions(g,p,u,{buildable:E.buildable}))actions.push({label:{report:'采访报道',excavate:'发掘文物'+(a.provenance!==undefined?' · '+g.players[a.provenance].short:'')+(a.hint?.themeProgress===3?' ×2':''),establishPark:'建立国家公园',concert:'举办巡演',theologicalDuel:'神学辩论',religiousHeal:'治疗宗教单位'}[a.type],icon:'work',action:a});
   if(s.religious&&!s.religiousHealer&&religionTargets(g,p,u).length)actions.push({label:'传播信仰',icon:'pantheon',command:'spread'});
   if(s.medical&&E.healingTargets(g,p,u).length)actions.push({label:'治疗伤员',icon:'work',command:'heal'});
   if((s.jumpTech||s.dropRange)&&E.jumpTargets(g,p,u).length)actions.push({label:s.dropRange?'空投':'动力跳跃',icon:s.dropRange?'paradrop':'jump',command:'jump'});
   result.tasks.push({id:'unit:'+u.id,kind:'unit',unit:u.id,tile:u.tile,title:'单位需要命令',subtitle:s.name,moves:u.moves,actions});
  }
  if(u.moveOrder)actions.push({label:'取消行军',icon:'unit',action:{type:'cancelRoute',unit:u.id}});if(['alert','sleep','recover','explore'].includes(u.stance))actions.push({label:u.stance==='recover'?'停止休整':u.stance==='sleep'?'唤醒单位':u.stance==='explore'?'停止探索':'解除警戒',icon:'unit',action:{type:'wake',unit:u.id}});result.unitActions[u.id]=actions;
 }
 tradeTasks(g,p,own,traders,result.tasks);
 if(!p.research)result.tasks.push({id:'research',kind:'research',title:'选择科技',modal:'tech'});
 if(!p.civic)result.tasks.push({id:'civic',kind:'civic',title:'选择市政',modal:'civic'});
 const congress=g.congress?.current;if(congress?.participants.includes(view)&&congress.agenda.some(a=>a.ballots[view]===undefined))result.tasks.push({id:'congress:'+congress.id,kind:'congress',title:'大会等待投票',subtitle:'第 '+congress.closesTurn+' 回合截止',modal:'congress'});
 // Decisions that block the empire come before ordinary idle units (stable within each kind).
 result.tasks.sort((a,b)=>(TASK_RANK[a.kind]??99)-(TASK_RANK[b.kind]??99));
 return result;
 });
}
