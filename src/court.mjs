import {reconcileIdleTraders} from './traders.mjs';
import {activeGovernor} from './governors.mjs';
import {RESOURCES,CIVICS,TECHS,UNITS,leaderFor,dist} from './rules.mjs';
import {lendableSupply,lendableResourceCatalogues,cessionTiles} from './peace-terms.mjs';
import {transferCityTerritory} from './territory.mjs';
import {workSlots} from './heritage.mjs';
import {strategicBalance} from './geopolitics.mjs';
import {unitDetected} from './movement-rules.mjs';
import {tilesInRange} from './world.mjs';
import {leaderAgendaViews} from './leader-agendas.mjs';
import {stockRules,stockPressure,stockCap,stockOf} from './strategic-stock.mjs';

export const ALLIANCES={military:{name:'军事同盟',icon:'⚔',description:'互相开放边界，对共同敌人作战时 +5 战力。'},research:{name:'科研同盟',icon:'⚗',description:'双方商路每条 +2 科技；升级后额外获得伙伴已研究科技的尤里卡。'},culture:{name:'文化同盟',icon:'♬',description:'双方商路每条 +2 文化；升级后各首都额外 +2/+4 旅游。'},economic:{name:'贸易同盟',icon:'⚖',description:'双方商路每条 +4 金币；升级后各首都额外 +3/+6 金币。'},religious:{name:'宗教同盟',icon:'☼',description:'双方商路每条 +2 信仰；升级后各首都额外 +2/+4 信仰。'}};
export const COURT_RULES={duration:600,renewalWindow:100,proposal:100,cooldown:120,denounce:600,formalWait:100,delegationCost:25,embassyCost:50};
const now=g=>g.realtime?.time??g.turn*20;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const num=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
const peaceDeal=(g,d)=>d.status==='active'&&g.players[d.from]?.alive&&g.players[d.to]?.alive&&g.players[d.from].relations[d.to]?.status!=='war';
const active=(g,d)=>d.endsAt>now(g)&&peaceDeal(g,d);
const relation=(g,a,b)=>g.players[a]?.relations?.[b];
const occupied=(g,id)=>g.cities.find(c=>c.id===id);
const ownerOf=(g,w)=>occupied(g,w.city)?.owner;
// The requester is "from". Only evidence available to that party can enable a
// request or establish a breach. Agreements outlive the rolling offer history.
const PROMISES={
 withdrawal:{name:'边境撤军',terms:'3 回合内撤军，此后不得在对方边境 2 格内集结 3 支可见部队。驻守本国境内的部队不计。'},
 settlement:{name:'停止近邻建城',terms:'不得在对方城市 6 格内新建对方可见的城市。',evidence:'settledNearTurn'},
 conversion:{name:'停止主动传教',terms:'不得向对方城市主动传教。自然传播不计。',evidence:'convertedByTurn'},
 intrusion:{name:'停止间谍与网攻',terms:'停止针对对方的间谍与网络行动。以间谍被捕或攻击被溯源为据。',evidence:'intrusionTurn'}
};
const promiseKey=k=>typeof k==='string'&&Object.hasOwn(PROMISES,k);
const promiseDuration=30,breachPenalty=25;
function borderArmies(g,p){
 const visible=new Set(p.visible),counts=new Map();
 for(const u of g.units){
  const spec=UNITS[u.type],t=g.map.tiles[u.tile];
  if(u.owner===p.id||!g.players[u.owner]?.alive||u.hp<=0||spec?.civilian||!(spec?.strength||spec?.ranged)||!visible.has(u.tile)||t.owner===u.owner||!unitDetected(g,u,p.id))continue;
  if(tilesInRange(g.map,t,2).some(n=>n.owner===p.id))counts.set(u.owner,(counts.get(u.owner)||0)+1);
 }
 return counts;
}
function promiseRequests(g,p){
 const requests=[];
 if(!p?.alive||!g.court?.pledges||!p.met.length)return requests;
 let border;
 for(const id of p.met){
  const r=p.relations[id];
  if(!g.players[id]?.alive||id===p.id||r?.status!=='peace')continue;
  for(const [item,spec]of Object.entries(PROMISES)){
   if(spec.evidence){
    const turn=r[spec.evidence];
    if(!num(turn,g.turn)||g.turn-turn>=10)continue;
   }else if(isFriend(g,p.id,id)||((border??=borderArmies(g,p)).get(id)||0)<3)continue;
   if(g.court.pledges.some(o=>o.from===p.id&&o.to===id&&o.item===item)
    ||g.court.offers.some(o=>o.kind==='requestPromise'&&o.from===p.id&&o.to===id&&o.item===item&&now(g)-o.createdAt<200))continue;
   requests.push({player:id,item});
  }
 }
 return requests;
}
function breakPromise(g,o,emit){
 const a=g.players[o.from],b=g.players[o.to],r=a.relations[b.id];
 r.grievances=clamp((r.grievances||0)+breachPenalty,0,200);
 a.planRevision++;b.planRevision++;
 emit?.(g,'diplomacy',`${b.short} 违反了「${PROMISES[o.item].name}」的承诺，${a.short} 对其不满 +${breachPenalty}。`,a.id,null,[b.id]);
}
export function promised(g,p,id,item){
 return g.court?.pledges?.some(o=>o.to===p.id&&o.from===id&&o.item===item&&o.until>g.turn&&p.relations[id]?.status!=='war');
}
// Keep manual and agent order validation unchanged. Native planners avoid
// knowingly breaking their word, using only terrain and cities they have seen.
export function honorPromises(g,p,obs){
 if(!g.court?.pledges?.length||p.manual||p.controller&&p.controller.kind!=='native'||!obs?.legalActions)return obs;
 const owed=g.court.pledges.filter(o=>o.to===p.id&&o.until>g.turn&&p.relations[o.from]?.status!=='war');
 if(!owed.length)return obs;
 const cities=Object.values(p.knownCities||{}),near=cities.filter(c=>owed.some(o=>o.item==='settlement'&&o.from===c.owner));
 const withdrawal=new Set(owed.filter(o=>o.item==='withdrawal'&&p.relations[o.from]?.status==='peace'&&!isFriend(g,p.id,o.from)).map(o=>o.from));
 const army=withdrawal.size?new Set(g.units.filter(u=>u.owner===p.id&&!UNITS[u.type]?.civilian).map(u=>u.id)):null;
 const keep=a=>{
  if(a.type==='found'&&near.length){
   const unit=g.units.find(u=>u.owner===p.id&&u.id===a.unit);
   if(unit&&near.some(c=>dist(g.map.tiles[c.tile],g.map.tiles[unit.tile],g.map)<=6))return false;
  }
  if(a.type==='move'&&army?.has(a.unit)&&p.knownTiles[a.tile]?.owner!==p.id&&tilesInRange(g.map,g.map.tiles[a.tile],2).some(t=>withdrawal.has(p.knownTiles[t.id]?.owner)))return false;
  if(a.type==='spread')return !promised(g,p,p.knownCities[a.targetCity]?.owner,'conversion');
  if(a.type==='spyMission')return !promised(g,p,p.knownCities[a.city]?.owner,'intrusion');
  if(a.type==='cyberOp')return !promised(g,p,a.player,'intrusion');
  return true;
 };
 return {...obs,legalActions:obs.legalActions.filter(keep)};
}
export function promiseIncident(g,victim,actor,item,emit){
 const list=g.court?.pledges;
 if(!list||g.players[victim]?.relations[actor]?.status==='war')return;
 const index=list.findIndex(o=>o.from===victim&&o.to===actor&&o.item===item&&g.turn<o.until);
 if(index!==-1)breakPromise(g,list.splice(index,1)[0],emit);
}
export function noticeSettlement(g,p,city,emit){
 if(!g.court?.pledges||city.isCapital)return;
 for(const other of g.players){
  if(other.id===p.id||!other.alive||!other.met.includes(p.id)||!other.visible.includes(city.tile))continue;
  if(!g.cities.some(c=>c.owner===other.id&&dist(g.map.tiles[c.tile],g.map.tiles[city.tile],g.map)<=6))continue;
  other.relations[p.id].settledNearTurn=g.turn;
  promiseIncident(g,other.id,p.id,'settlement',emit);
 }
}
function settlePromises(g,emit){
 if(!g.court.pledges?.length)return;
 const borders=new Map();
 g.court.pledges=g.court.pledges.filter(o=>{
  const a=g.players[o.from],b=g.players[o.to],r=a.relations[b.id];
  if(!a.alive||!b.alive||r.status==='war')return false;
  if(g.turn>=o.until){
   emit(g,'diplomacy',`${b.short} 履行了对 ${a.short} 的「${PROMISES[o.item].name}」承诺。`,a.id,null,[b.id]);
   return false;
  }
  if(o.item==='withdrawal'&&g.turn>=o.since+3&&r.status==='peace'&&!isFriend(g,a.id,b.id)){
   if(!borders.has(a.id))borders.set(a.id,borderArmies(g,a));
   if(borders.get(a.id).get(b.id)>=3){breakPromise(g,o,emit);return false;}
  }
  return true;
 });
}
export function initializeCourt(g,{promises=false}={}){
 g.court??={version:1,nextId:1,offers:[],deals:[],dialogues:[],ready:{}};
 if(promises)g.court.pledges??=[];
 const list=g.court.pledges;
 if(list!==undefined){
  if(!Array.isArray(list)||list.length>g.players.length*(g.players.length-1)*Object.keys(PROMISES).length)throw Error('Invalid diplomatic promises.');
  const keys=new Set();
  for(const o of list){
   const key=o&&[o.from,o.to,o.item].join(':');
   if(!o||!num(o.from,g.players.length-1)||!num(o.to,g.players.length-1)||o.from===o.to||!promiseKey(o.item)||!num(o.since,g.turn)||o.until!==o.since+promiseDuration||keys.has(key))throw Error('Invalid diplomatic promise.');
   keys.add(key);
  }
 }
 const d=g.court;if(d.version!==1||!num(d.nextId,1e9)||d.nextId<1||!Array.isArray(d.offers)||d.offers.length>64||!Array.isArray(d.deals)||d.deals.length>64||!Array.isArray(d.dialogues)||d.dialogues.length>80||!d.ready||typeof d.ready!=='object'||Array.isArray(d.ready))throw Error('Invalid court state.');
 for(const p of g.players)for(const [id,r] of Object.entries(p.relations)){if(!num(+id,g.players.length-1))throw Error('Invalid court party.');for(const k of ['friendUntil','denouncedUntil','denouncedAt','embassy','delegation','allianceUntil','alliancePoints','tradeBorderUntil'])if(r[k]!==undefined&&(!Number.isFinite(r[k])||r[k]<0))throw Error('Invalid diplomatic state.');if(r.allianceResearchTurn!==undefined&&!num(r.allianceResearchTurn,g.turn))throw Error('Invalid alliance research period.');if(r.allianceType!==undefined&&!ALLIANCES[r.allianceType])throw Error('Invalid alliance type.');if(r.status==='alliance'&&!r.allianceType){r.allianceType='military';r.allianceUntil=now(g)+COURT_RULES.duration;r.alliancePoints=0;}}
 for(const o of d.offers){if(!num(o.id,1e9)||!g.players[o.from]||!g.players[o.to]||o.from===o.to||!['friendship','delegation','embassy','typedAlliance','tradeDeal','demand','requestPromise'].includes(o.kind)||o.kind==='requestPromise'&&(!list||!promiseKey(o.item))||!['pending','accepted','rejected','expired'].includes(o.status)||![o.createdAt,o.expiresAt].every(v=>Number.isFinite(v)&&v>=0)||o.expiresAt<o.createdAt)throw Error('Invalid court offer.');if(o.kind==='typedAlliance'&&(!ALLIANCES[o.allianceType]||o.renewal!==undefined&&typeof o.renewal!=='boolean'))throw Error('Invalid alliance offer.');if(['tradeDeal','demand'].includes(o.kind))normalizeDeal(o.deal);}
 for(const d of g.court.deals)if(!g.players[d.from]||!g.players[d.to]||d.from===d.to||!['active','ended'].includes(d.status)||!Number.isFinite(d.endsAt)||!Number.isFinite(d.startsAt)||d.endsAt<=d.startsAt||!num(d.goldPerTurn,500)||!Array.isArray(d.resources)||d.resources.some(r=>!RESOURCES[r.key]||!num(r.amount,3)||!r.amount))throw Error('Invalid trade obligation.');
 for(const v of Object.values(d.ready))if(!Number.isFinite(v)||v<0)throw Error('Invalid court cooldown.');
 return d;
}
export function normalizeBundle(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['gold','goldPerTurn','faith','favor','cities','works','resources','openBorders','prisoners'].includes(k)))throw Error('无效的资产条款。');
 const b={gold:input.gold??0,goldPerTurn:input.goldPerTurn??0,faith:input.faith??0,favor:input.favor??0,cities:input.cities??[],works:input.works??[],prisoners:input.prisoners??[],resources:input.resources??[],openBorders:input.openBorders??false};
 if(!num(b.gold,1000000)||!num(b.faith,1000000)||!num(b.favor,10000)||!num(b.goldPerTurn,500)||typeof b.openBorders!=='boolean'||!Array.isArray(b.cities)||b.cities.length>3||!Array.isArray(b.works)||b.works.length>6||!Array.isArray(b.prisoners)||b.prisoners.length>6||!Array.isArray(b.resources)||b.resources.length>Object.keys(RESOURCES).length||[b.cities,b.works,b.prisoners].some(a=>new Set(a).size!==a.length||a.some(v=>!num(v,1e9)))||new Set(b.resources.map(r=>r?.key)).size!==b.resources.length||b.resources.some(r=>!r||!RESOURCES[r.key]||!num(r.amount,3)||r.amount<1))throw Error('资产条款超出范围。');
 return {...b,cities:[...b.cities],works:[...b.works],prisoners:[...b.prisoners],resources:b.resources.map(r=>({key:r.key,amount:r.amount}))};
}
export function normalizeDeal(input={}){if(!input||typeof input!=='object'||Array.isArray(input)||!num(input.durationTurns??30,30)||(input.durationTurns??30)<10)throw Error('条约期限须为 10–30 周期。');return {give:normalizeBundle(input.give),receive:normalizeBundle(input.receive),durationTurns:input.durationTurns??30};}
const hasAssets=b=>b.gold||b.faith||b.favor||b.goldPerTurn||b.cities.length||b.works.length||b.prisoners.length||b.resources.length||b.openBorders;
export function courtLendable(g,id,key,excluded=new Set()){
 return lendableSupply(g,id,key,excluded);
}
export function courtSupplies(g,raw){const result=raw.map(r=>({...r}));for(const d of g.court?.deals||[])if(active(g,d))for(const r of d.resources){const n=Math.min(r.amount,result[d.from][r.key]||0);result[d.from][r.key]=(result[d.from][r.key]||0)-n;result[d.to][r.key]=(result[d.to][r.key]||0)+n;}return result;}
function workDestinations(g,id,ids,excluded=new Set()){
 const slots=g.cities.filter(c=>c.owner===id&&!excluded.has(c.id)).flatMap(c=>workSlots(g,c)).filter(s=>s.active&&!g.heritage.works.some(w=>w.slot===s.id||w.transfer?.slot===s.id)),assign=[];
 for(const workId of ids){const w=g.heritage.works.find(w=>w.id===workId),idx=slots.findIndex(s=>s.type===w?.type||s.type==='wildcard'||s.type==='religious'&&['art','relic'].includes(w?.type));if(idx<0)throw Error('接收方没有空闲的相容巨作槽位。');assign.push({work:w,slot:slots.splice(idx,1)[0]});}return assign;
}
export function validateDeal(g,offer){
 const d=normalizeDeal(offer.deal),a=g.players[offer.from],b=g.players[offer.to];if(!a?.alive||!b?.alive||a.id===b.id||!a.met.includes(b.id)||relation(g,a.id,b.id)?.status==='war')throw Error('当前不能进行和平谈判。');
 if([a,b].some((p,i)=>(p.diplomaticFavor||0)+(i?d.give.favor-d.receive.favor:d.receive.favor-d.give.favor)>1e7))throw Error('交易后外交支持超出上限。');
 if(offer.kind==='demand'&&(hasAssets(d.give)||!hasAssets(d.receive)))throw Error('索取只能要求对方的资产。');if(!hasAssets(d.give)&&!hasAssets(d.receive))throw Error('请选择谈判资产。');
 for(const [payer,to,bundle]of [[a,b,d.give],[b,a,d.receive]]){
  if(payer.gold<bundle.gold||payer.faith<bundle.faith)throw Error('资产已变化，金币或信仰不足。');
  if((payer.diplomaticFavor||0)<bundle.favor)throw Error('资产已变化，外交支持不足。');
  if(bundle.cities.some(id=>{const c=occupied(g,id);return !c||c.owner!==payer.id||c.isCapital||g.players.some(p=>p.capital===id||p.originalCapital===id)||payer.id!==offer.from&&!to.knownCities?.[id];})||bundle.cities.length>0&&g.cities.filter(c=>c.owner===payer.id).length<=bundle.cities.length)throw Error('只能交易双方已知的非首都城市，且必须保留至少一城。');
  const excluded=cessionTiles(g,bundle.cities,payer.id);for(const r of bundle.resources)if(courtLendable(g,payer.id,r.key,excluded)<r.amount)throw Error('本土可出借资源不足，借入资源不能转借。');
  if(bundle.works.some(id=>{const w=g.heritage.works.find(w=>w.id===id);return !w||ownerOf(g,w)!==payer.id||w.transfer||bundle.cities.includes(w.city);}))throw Error('巨作不属于出让方、正在转移或已随城市转让。');
  if(bundle.prisoners.some(id=>!g.espionage?.agents.some(s=>s.id===id&&s.status==='captured'&&s.captor===payer.id&&s.owner===to.id)))throw Error('只能释放本国拘押的对方间谍。');
  workDestinations(g,to.id,bundle.works,new Set((payer.id===a.id?d.receive:d.give).cities));
  const outgoing=(g.court.deals||[]).filter(v=>active(g,v)&&v.from===payer.id).reduce((n,v)=>n+v.goldPerTurn,0);if(outgoing+bundle.goldPerTurn>500)throw Error('分期付款承诺超过上限。');
 }
 if(g.court.deals.filter(d=>active(g,d)).length+2>64)throw Error('现有条约已达上限。');return d;
}
function fulfillDeal(g,o){
 const d=validateDeal(g,o),moves=[];for(const [from,to,bundle]of [[o.from,o.to,d.give],[o.to,o.from,d.receive]])moves.push({from,to,bundle,tiles:cessionTiles(g,bundle.cities,from),works:workDestinations(g,to,bundle.works,new Set((from===o.from?d.receive:d.give).cities))});
 // Validate both sides before any mutation; incoming assets never finance outgoing promises.
 for(const {from,to,bundle:b,tiles,works}of moves){const p=g.players[from],q=g.players[to];p.gold-=b.gold;q.gold+=b.gold;p.faith-=b.faith;q.faith+=b.faith;p.diplomaticFavor=(p.diplomaticFavor||0)-b.favor;q.diplomaticFavor=(q.diplomaticFavor||0)+b.favor;
  for(const id of tiles){const t=g.map.tiles[id];t.owner=to;if(t.fort)t.fort.owner=to;}
  for(const id of b.cities){const c=occupied(g,id);c.owner=to;transferCityTerritory(g,c,to);c.production=null;c.activity=null;c.occupation=0;c.loyalty=Math.max(70,c.loyalty);delete c.loyaltyStatus;for(const w of Object.values(g.wonders).filter(w=>w.city===id))w.owner=to;}
  for(const {work:w,slot:s}of works){w.city=s.city;w.slot=s.id;}
  for(const id of b.prisoners){const spy=g.espionage.agents.find(s=>s.id===id);spy.status='idle';spy.city=null;spy.mission=null;spy.readyAt=now(g)+20;delete spy.captor;}
  // Travel permission belongs to the visitor. Do not shorten an existing permanent agreement.
  if(b.openBorders){
   const r=q.relations[from];
   if(!r.openBorders||r.tradeBorderUntil!==undefined||r.status==='alliance')r.tradeBorderUntil=Math.max(r.tradeBorderUntil||0,now(g)+d.durationTurns*20);
   r.openBorders=true;
  }
  if(b.goldPerTurn||b.resources.length)g.court.deals.push({id:g.court.nextId++,from,to,goldPerTurn:b.goldPerTurn,resources:b.resources,startsAt:now(g),endsAt:now(g)+d.durationTurns*20,status:'active',paid:0,lastTurn:g.turn});
  p.planRevision++;q.planRevision++;
 }
 for(const c of g.cities)c.worked=(c.worked||[]).filter(id=>g.map.tiles[id].owner===c.owner);
 if(d.give.cities.length||d.receive.cities.length)reconcileIdleTraders(g,{cession:true});
 g.court.deals=g.court.deals.filter(d=>d.status==='active').slice(-64);
}
const LEADER_VOICE={
 qin:{tradeDeal:'契约已录于竹简，两邦依约通商。',demand:'六合之内，莫非王命，此物朕收下了。',friendship:'秦与贵邦修好，当勒石以志。',typedAlliance:'誓书既定，共筑长策。',delegation:'远使入咸阳，按礼仪款待。',embassy:'筑馆设驿，互通声息。',denounce:'天下已议汝之失道，好自为之。',war:'既不尊王化，唯铁骑与强弩答之。',noTrade:'此约亏于大秦法度，恕难从命。',noDemand:'寸土尺帛皆关国体，岂容胁索。'},
 'han-wudi':{tradeDeal:'关市既通，胡汉商旅皆得其利。',demand:'既知汉威远播，姑纳此贡以息兵戈。',friendship:'愿与贵邦结交，共护万里丝路。',typedAlliance:'既结同袍之盟，当共清边尘。',delegation:'张骞所通之处，皆大汉宾客。',embassy:'长安设馆相待，往来无阻。',denounce:'犯强汉礼数者，朝野共斥之。',war:'叩关绝和，唯天兵直指王庭！',noTrade:'斤斤较利于末节，非朕所求。',noDemand:'汉室府库虽丰，岂惧他人空言挟制！'},
 taizong:{tradeDeal:'市舶互利，正合贞观休养生息之道。',friendship:'长安朱雀大街，永远向友邦敞开。',typedAlliance:'兼听则明，盟好亦然，愿携手共济。',delegation:'四夷宾服，远使入唐，厚赐还朝。',embassy:'鸿胪寺已有馆舍，请常驻节钺。',denounce:'失信于天下，朕不得不直言相谏。',war:'既绝礼义，玄甲军自当兴问罪之师。',noTrade:'条件有失公允，难令百官心服。'},
 'wu-zetian':{tradeDeal:'既定契约，铜匦之下字字作数。',friendship:'神都灯火万千，愿与友邦共照四海。',typedAlliance:'朝堂重器不可轻予，既诺则不渝。',delegation:'来使才学若堪一观，神都自当款待。',embassy:'明堂议政之时，亦留贵使一席。',denounce:'天下耳目皆在，此等行径岂能遮掩？',war:'莫怪神都铁令无情，战场上见高下。',noTrade:'所献未称朕意，且带回去再议。',noDemand:'区区胁迫，也想动摇洛阳社稷？'},
 sejong:{tradeDeal:'此约利于民生市井，可即用印。',friendship:'礼乐教化之道，愿与友邦共勉。',typedAlliance:'以信立盟，方可惠及百代黎民。',delegation:'集贤殿诸儒愿迎远客，共论典籍。',embassy:'设常驻使馆，使音书文字相通。',denounce:'失礼背信至此，非贤君所为。',war:'保民护土不得已而用兵，勿悔。',noTrade:'于民无益之约，寡人不能应允。'},
 tokugawa:{tradeDeal:'印信既落，如江户町约般一丝不苟。',friendship:'天下既安，当以信义守此邦交。',typedAlliance:'盟誓如家徽，一旦挂起便绝不轻弃。',delegation:'远客入城，依礼仪迎候于本丸之外。',embassy:'既准常驻，一切皆循法度而行。',denounce:'傲慢失礼之徒，难入江户之门。',war:'刀既出鞘，便没有再收回的道理。',noTrade:'商道讲求均衡，此约尚欠火候。',noDemand:'武士可折，国土与家财寸步不让。'},
 alexander:{tradeDeal:'就当是为下一场远征备粮，签了吧！',friendship:'能与你举杯共饮，是我此行罕见的乐事。',typedAlliance:'好！真正的英雄就该并肩踏破天涯。',delegation:'把你们的美酒和好马带到军帐里来！',embassy:'建一座让各方学者争辩的使馆吧。',denounce:'怯懦与背信，连配做我对手都不够。',war:'终于要拔剑了？这才是王者的对话！',noTrade:'这点零头也想打发马其顿的方阵？',noDemand:'向我索贡？你怕是找错了对象！'},
 caesar:{tradeDeal:'既已落笔，即如军令般照章执行。',friendship:'罗马敬重可堪信赖的对手与朋友。',typedAlliance:'双鹰同行之处，必无敢挡者。',delegation:'使节入城，元老院将闻知你的诚意。',embassy:'于卡皮托利山下为贵邦立驻使之馆。',denounce:'高卢人尚知信义，你的所为却令罗马蒙羞。',war:'骰子已经掷下，渡过卢比孔河吧！',noTrade:'罗马军团的算盘从不这样打。',noDemand:'想要罗马的金币，自己来营门前取。'},
 augustus:{tradeDeal:'元老院核准此约，愿贸易长续和平。',friendship:'尼罗河与莱茵河之外，难得如此稳妥的友谊。',typedAlliance:'罗马的和平需要真正的柱石，欢迎入盟。',delegation:'按罗马公民礼仪接待远使。',embassy:'驻使既立，诸行省当知两国修好。',denounce:'秩序不容挑衅，罗马将铭记你的僭越。',war:'既破坏罗马和平，军团必将重建秩序。',noTrade:'元首与元老院均无法批准这份草约。'},
 pericles:{tradeDeal:'雅典城邦乐见商船与自由市集的繁荣。',friendship:'比雷埃夫斯港的风，常为真正的朋友吹拂。',typedAlliance:'提洛同盟的誓言，由自由公民共同见证。',delegation:'请欣赏卫城的戏剧，并带回雅典的问候。',embassy:'在广场议事厅旁，为贵使留一席之地。',denounce:'暴政与骄横，正是城邦自由最痛恨之敌。',war:'既威胁雅典市民的自由，全邦自当迎战。',noTrade:'公民大会不会投票通过这桩不公交易。'},
 cyrus:{tradeDeal:'万民各得其所，契约当令商旅安心。',friendship:'以宽容立国者，最惜远道而来的友人。',typedAlliance:'四方王庭合力，比刀剑更能护持大地。',delegation:'御道畅通，贵使将得波斯厚礼相迎。',embassy:'波斯波利斯的柱廊下，常留友邦席位。',denounce:'背弃宽厚与信约，万民皆将唾弃。',war:'若你执意点燃战火，不死军便只能奉陪。',noTrade:'公平是一切的基石，此约尚需斟酌。'},
 darius:{tradeDeal:'行省税收与官道账册，已记下此笔契约。',friendship:'王道如驿道般笔直，愿两国交好如一。',typedAlliance:'帝国总督已接奉谕旨，视贵邦为盟国。',delegation:'大流克金币已备作馈赠，请入王庭。',embassy:'设馆通信，令二十行省皆知此友好。',denounce:'擅越秩序者，大流士王廷不容姑息。',war:'战车轮毂已响，帝国铁骑必直抵尔境。',noTrade:'这笔账在帝国财政官眼里站不住脚。',noDemand:'波斯征四方之贡，从不向他人低头。'},
 cleopatra:{tradeDeal:'尼罗河的帆影与金币，只与聪慧者交易。',friendship:'愿这杯美酒与诗篇，替我们记住今夜的默契。',typedAlliance:'王冠与王冠相辉映，谁敢轻视这份盟约？',delegation:'请来亚历山大港的宫廷赴宴，勿负良宵。',embassy:'在缪斯学园旁建使馆，才配得上你的诚意。',denounce:'傲慢却无真材实料，实在令人厌倦。',war:'既敢轻慢尼罗河的女王，便尝尝舰队的锋芒。',noTrade:'想要讨埃及女皇欢心，这点筹码远远不够。'},
 hatshepsut:{tradeDeal:'庞特的香料与雪松，正该如此公平交换。',friendship:'阿蒙神见证，和平贸易胜过百场空战。',typedAlliance:'愿我们的商队与方尖碑，共载彼此声名。',delegation:'红海归航的香料已备好，欢迎贵使品鉴。',embassy:'在底比斯圣殿区设馆，永续邦交。',denounce:'阻断商旅、背信弃义者，难逃神庙铭文斥责。',war:'法老虽好和平，却绝不任人欺凌神殿疆土。',noTrade:'这笔买卖换不来一船上等乳香，重谈吧。'},
 ramesses:{tradeDeal:'契约将如卡纳克石柱般清清楚楚，两不亏欠。',friendship:'神庙日光照耀之处，皆知你是法老的朋友。',typedAlliance:'双王并立，即如赫梯与埃及的永恒和约。',delegation:'见识一下阿布辛贝的宏伟，再回报你的君主。',embassy:'法老宫阙外，准立贵邦常驻使节牌匾。',denounce:'连神明见证的礼数都不顾，真是可笑。',war:'战车已上弦，我要把你的溃败刻上神庙外墙！',noTrade:'你是在拿几块碎石换埃及的黄金吗？'},
 ashoka:{tradeDeal:'互利生计而不伤民力，正合正法之意。',friendship:'愿两邦百姓同享安乐，不闻刀兵之声。',typedAlliance:'法敕所至，愿与贵邦共护众生安宁。',delegation:'石柱刻下善意，贵使尽管安然入朝。',embassy:'使节常驻，使正法与和平长流两境。',denounce:'贪暴好战之举，终究难安于天地人心。',war:'若非护民止暴，朕岂愿见生灵涂炭。',noTrade:'此约恐增百姓负担，恕难从命。'},
 chandragupta:{tradeDeal:'买卖讲利亦讲规矩，此约我认了。',friendship:'孔雀旗帜之下，真正的朋友从不受委屈。',typedAlliance:'誓约既立，咱们的战象将朝同一方向冲锋。',delegation:'进宫坐坐，先看清孔雀王朝的气度再谈正事。',embassy:'驻使落脚于华氏城，礼遇绝不会少。',denounce:'藏头露尾的算计，骗不过我们的耳目。',war:'废话少说，战象与刀锋已经在路上了！',noTrade:'当我看不出这账里藏着几分吃亏吗？',noDemand:'想从孔雀手中强抢？先问问象阵答不答应！'},
 saladin:{tradeDeal:'真主喜悦诚实公平的契约，我签字作保。',friendship:'君子之交以信为本，愿岁月鉴此深情。',typedAlliance:'学者与骑士同行，同盟必令双方蒙福。',delegation:'大马士革的清泉与书卷，静候贵使光临。',embassy:'常设使馆，愿彼此消弭误解、共求真知。',denounce:'违约背信之徒，休想再以大义自居。',war:'既逼人太甚，马穆鲁克铁骑自当迎敌到底。',noTrade:'此约有失公义，无法在臣民面前交代。'},
 suleiman:{tradeDeal:'依帝国律法与海关税则，此约准行。',friendship:'博斯普鲁斯的涛声里，留有给朋友的航道。',typedAlliance:'新月与王玺共证，从此两邦休戚与共。',delegation:'托普卡帕宫门已开，迎候远使献礼。',embassy:'于帝国京畿设使馆，凡事可直达御前。',denounce:'违逆大义者，海峡内外皆传你的恶名。',war:'亲兵炮阵已就位，等着听帝国的号角吧！',noTrade:'这等条件，休想过御前会议这一关。'},
 genghis:{tradeDeal:'长生天在上，讲好价钱便一拍两散，痛快！',friendship:'草原汉子认了你这朋友，马酒随时管够！',typedAlliance:'好！你的敌人就是黄金家族的敌人！',delegation:'骑上好马进斡耳朵大帐，让我瞧瞧你的使者。',embassy:'在汗庭旁搭起你的毡帐，消息随时直通。',denounce:'缩头畏尾、背信弃义，草原上最瞧不起这种人！',war:'磨亮马刀吧！长生天会看着谁配活下去！',noTrade:'绕那么多弯子作甚？拿不出诚意就滚回去！',noDemand:'向草原讨贡？小心明天城墙外全是怯薛骑兵！'},
 'mansa-musa':{tradeDeal:'黄金与盐砖称重公平，成交！愿商路长流如河。',friendship:'廷巴克图的满城书香与黄金，愿与挚友同享。',typedAlliance:'商队所通之地，便是我们共同守护的绿洲。',delegation:'撒哈拉的风沙辛苦了，快请使节入城歇息、领赏！',embassy:'于商市中心另建使馆，让两邦钱庄日日互通。',denounce:'吝啬与贪婪只会毁掉黄金之路，令人遗憾。',war:'别以为商人不懂兵器——雇佣军与曼德卡鲁骑兵随时听令！',noTrade:'我懂每一块金锭的成色，这笔账太亏了。'},
 shaka:{tradeDeal:'这交换公平，像牛角合围一样结实！',friendship:'你是有胆色的首领，祖鲁敬重真正的朋友。',typedAlliance:'盾牌挨着盾牌，谁也别想撕破我们的阵线！',denounce:'懦夫才只会在背后嘀咕！',war:'举起短矛与牛皮盾吧，战场自会分出胜负！',noTrade:'换不到牛群与精铁的条件，别拿来糊弄祖鲁！',noDemand:'想要祖鲁的牛群和土地？你得先从战士身上踩过去！'},
 elizabeth:{tradeDeal:'只要海图清晰、分红明确，英格兰乐意签字。',friendship:'海上多风浪，有个可靠的盟友总是好事。',typedAlliance:'双舰齐发之时，世间将无海路不可畅行。',delegation:'欢迎造访白厅宫廷，带来四海的新鲜见闻。',embassy:'在泰晤士河畔批一块地，常驻通信吧。',denounce:'海上的规矩不容践踏，英格兰记住这笔账了。',war:'风向正好，我的船坞和海狗舰队早已等不及了！',noTrade:'精明的伦敦商人可不会签这种亏本契约。',noDemand:'英格兰的国库只靠舰队和贸易，从不靠施舍或割肉！'},
 peter:{tradeDeal:'契约签下，波罗的海又多了几艘互通有无的船。',friendship:'愿我们的大学与船坞，永远迎候贵邦使者。',typedAlliance:'真正的强者彼此借力，一同走向现代化的彼岸。',delegation:'带着科学仪器和造船图纸进圣彼得堡吧！',embassy:'新都石柱旁留好使馆地基，请入驻。',denounce:'愚昧与顽固才是最大的敌人，别挡在历史的航路上。',war:'既然不愿在谈判桌前醒悟，那就让火炮替历史说话！',noTrade:'这份草约里，看不出半点利于帝国革新的分量。'},
 pachacuti:{tradeDeal:'群山驿道早已修妥，这桩交换对两邦皆宜。',friendship:'愿太阳神的暖意，也落进友邦的梯田与粮仓。',typedAlliance:'以安第斯的岩石立誓，同盟稳固如库斯科城墙。',delegation:'踩过云端吊桥而来的客人，理当受最高款待。',embassy:'在黄金庭院旁为贵使砌好石屋，随时对话。',denounce:'贪欲蒙蔽了双眼，连群山的规矩都不敬畏。',war:'敢窥伺安第斯的城垣，就尝尝投石索与山岩的怒火！',noTrade:'这笔交易换不回梯田一季的收成，不行。'}
};
export function leaderLine(p,kind,accepted=true){
 const l=leaderFor(p),v=LEADER_VOICE[l.key]||{};
 const noMap={requestPromise:'这项要求，恕我方无法应允。',tradeDeal:v.noTrade||'你开出的条件，无法让我们信服。',demand:v.noDemand||'我们的国库与山河，从不因威胁而易主。',friendship:v.noFriend||'友谊须以诚意与时间证之，此刻尚浅。',typedAlliance:v.noAlliance||'这样的同盟还不符合眼下的社稷之利。',delegation:'此刻朝事纷繁，并非迎候使者的良机。',embassy:'常驻使馆兹事体大，暂不能敞开大门。'};
 const yesFallback={requestPromise:'我们将遵守约定，愿两国重归安宁。',tradeDeal:'这份契约公平稳妥，双方就此落印。',demand:'为顾大局，眼下姑且应下这桩条件。',friendship:'愿这份友谊经得起岁月考验。',typedAlliance:'彼此既已盟誓，自当守望相助。',delegation:'远使光临，自当按礼款待。',embassy:'设馆常驻，令两国消息再无隔阂。',denounce:'你今日之举动，各国朝野皆看在眼里。',war:'既然无法折冲于樽俎之间，便唯有兵戎相见。'};
 const line=accepted?(v[kind]||yesFallback[kind]||'此事本国同意。'):(noMap[kind]||'此事碍难从命。');
 return `${l.name}：「${line}」`;
}
function dialogue(g,from,to,kind,accepted){g.court.dialogues.unshift({id:g.court.nextId++,from,to,kind,accepted,turn:g.turn,text:leaderLine(g.players[from],kind,accepted)});g.court.dialogues.length=Math.min(80,g.court.dialogues.length);}
export const isFriend=(g,a,b)=>Math.min(relation(g,a,b)?.friendUntil||0,relation(g,b,a)?.friendUntil||0)>now(g);
export const denounced=(g,a,b)=>(relation(g,a,b)?.denouncedUntil||0)>now(g);
export const allianceLevel=r=>1+Math.min(2,Math.floor((r.alliancePoints||0)/30));
function allianceAvailable(g,a,b,key){return !a.ageEffects?.corsair&&!b.ageEffects?.corsair&&!!ALLIANCES[key]&&isFriend(g,a.id,b.id)&&[a,b].every((p)=>p.civics.includes('civilservice')&&Object.values(p.relations).filter(r=>r.status==='alliance').length<5&&!Object.entries(p.relations).some(([id,r])=>+id!==(p.id===a.id?b.id:a.id)&&r.status==='alliance'&&r.allianceType===key));}
function renewableAlliance(g,a,b,key){
 if(a.ageEffects?.corsair||b.ageEffects?.corsair)return false;
 const at=now(g),x=a.relations[b.id],y=b.relations[a.id];
 return !!ALLIANCES[key]&&[x,y].every(r=>r?.status==='alliance'&&r.allianceType===key&&r.allianceUntil>at&&r.allianceUntil-at<=COURT_RULES.renewalWindow);
}
function permitted(g,a,b,kind,type){if(!a?.alive||!b?.alive||a.id===b.id||!a.met.includes(b.id)||a.relations[b.id]?.status==='war')return false;const r=a.relations[b.id];if(['friendship','typedAlliance','delegation','embassy'].includes(kind)&&(denounced(g,a.id,b.id)||denounced(g,b.id,a.id)))return false;if(kind==='friendship')return r.status==='peace'&&!isFriend(g,a.id,b.id);if(kind==='typedAlliance')return renewableAlliance(g,a,b,type)||r.status==='peace'&&allianceAvailable(g,a,b,type);if(kind==='delegation')return !r.delegation&&!r.embassy&&a.gold>=25;if(kind==='embassy')return !r.embassy&&a.civics.includes('diplomacy')&&a.gold>=50;return true;}
function assetValue(g,p,b,durationTurns){
 const pressure=stockRules(g)&&b.resources.length?stockPressure(g,p,{}):null;
 const resVal=r=>{
  if(pressure&&RESOURCES[r.key]?.category==='strategic')return r.amount*Math.round(18+Math.min(55,(pressure[r.key]||0)*.6));
  return r.amount*(courtLendable(g,p.id,r.key)?22:65);
 };
 return b.gold+b.faith*.65+(b.favor||0)*(p.strategy==='diplomacy'||p.focus==='diplomacy'?4:1.8)+b.goldPerTurn*durationTurns+b.cities.reduce((n,id)=>n+250+(p.knownCities?.[id]?.population||occupied(g,id)?.owner===p.id&&occupied(g,id)?.population||1)*35,0)+b.works.length*180+b.prisoners.length*100+b.resources.reduce((n,r)=>n+resVal(r),0)+(b.openBorders?15:0);
}
export function courtAssessment(g,p,o){const r=p.relations[o.from],tension=(r.grievances||0)+(r.borderPressure||0)+(r.militaryPressure||0),op=p.attitudes?.[o.from]?.opinion??30-tension;if(!permitted(g,g.players[o.from],p,o.kind,o.allianceType))return {accept:false,utility:-1000};
 if(o.kind==='requestPromise'){
  const bias=o.item==='intrusion'?12:o.item==='withdrawal'?8:0;
  const utility=op-bias+(p.strategy==='diplomacy'?15:0);
  return {accept:utility>=0&&tension<75&&r.status==='peace'&&promiseKey(o.item),utility};
 }
 if(['tradeDeal','demand'].includes(o.kind)){let deal;try{deal=validateDeal(g,o);}catch{return {accept:false,utility:-1000};}const received=assetValue(g,p,deal.give,deal.durationTurns),given=assetValue(g,p,deal.receive,deal.durationTurns);if(o.kind==='demand'){const power=strategicBalance(g,p,g.players[o.from]);const threatened=power.powerRatio<.65&&g.units.some(u=>u.owner===o.from&&p.visible.includes(u.tile)&&UNITS[u.type]?.strength>0);return {accept:threatened&&given<=Math.max(20,p.gold*.1)&&!deal.receive.cities.length&&!deal.receive.works.length,utility:threatened?5:-100};}return {accept:received>=given*(tension>60?1.25:1.05),utility:received-given};}
 const threshold={friendship:15,typedAlliance:o.renewal?0:28,delegation:-25,embassy:-10}[o.kind]??0;return {accept:op>=threshold&&tension<90,utility:op-threshold};
}
export function answerCourt(g,p,id,accept,emit){const o=g.court?.offers.find(o=>o.id===id&&o.to===p.id&&o.status==='pending');if(!o||o.expiresAt<=now(g))throw Error('外交文书已失效。');const a=g.players[o.from],b=p;if(accept&&(!permitted(g,a,b,o.kind,o.allianceType)||o.renewal&&!renewableAlliance(g,a,b,o.allianceType)))throw Error('外交条件已经变化。');if(accept&&['tradeDeal','demand'].includes(o.kind))fulfillDeal(g,o);
 if(accept&&o.kind==='requestPromise'){
  if(!g.court.pledges||!promiseKey(o.item)||a.relations[b.id].status!=='peace'||g.court.pledges.some(x=>x.from===o.from&&x.to===o.to&&x.item===o.item))throw Error('承诺条件已变化。');
  g.court.pledges.push({from:a.id,to:b.id,item:o.item,since:g.turn,until:g.turn+promiseDuration});
 }
 if(accept){for(const [x,y]of [[a,b],[b,a]]){const r=x.relations[y.id];if(o.kind==='friendship')r.friendUntil=now(g)+600;if(o.kind==='typedAlliance'){r.status='alliance';r.openBorders=true;r.allianceType=o.allianceType;if(o.renewal)r.allianceUntil+=COURT_RULES.duration;else {r.allianceUntil=now(g)+COURT_RULES.duration;r.alliancePoints=0;r.since=g.turn;delete r.allianceResearchTurn;}}x.planRevision++;}const r=a.relations[b.id];if(o.kind==='delegation'){a.gold-=25;r.delegation=1;}if(o.kind==='embassy'){a.gold-=50;r.delegation=0;r.embassy=1;}if(o.kind==='friendship')for(const x of [a,b])if(x.attitudes?.[x===a?b.id:a.id]){const att=x.attitudes[x===a?b.id:a.id];att.friendAt=now(g);att.friendSeq=(att.friendSeq||0)+1;}}
 o.status=accept?'accepted':'rejected';o.answeredAt=now(g);dialogue(g,b.id,a.id,o.kind,accept);emit(g,'diplomacy',`${b.short} ${accept?'接受':'拒绝'}了 ${a.short} 的${{friendship:'友谊',typedAlliance:ALLIANCES[o.allianceType]?.name,delegation:'使团',embassy:'大使馆',tradeDeal:'交易',demand:'索取',requestPromise:PROMISES[o.item]?.name+'要求'}[o.kind]}。`,a.id,null,o.kind==='requestPromise'?[b.id]:null);return o;
}
// One local supply index per decision. Preserve RESOURCES order for both
// first-match ties; accepting a deal still revalidates against live tiles.
function exchangeOptions(g,p){
 const players=[p,...p.met.map(id=>g.players[id]).filter(other=>other?.alive)];
 const supplies=lendableResourceCatalogues(g,players);
 const mine=supplies.get(p.id),stock=stockRules(g);
 const cap=stock?stockCap(g,p):0,pressure=stock?stockPressure(g,p,{}):null;
 const strategic=k=>stock&&RESOURCES[k].category==='strategic';
 // The catalogue contains only positive quantities, in RESOURCES order.
 const spare=mine.filter(({key,amount})=>amount>1||strategic(key)&&stockOf(p,key)>=cap*.85);
 const has=(rows,k)=>rows.some(row=>row.key===k);
 return id=>{
  const theirs=supplies.get(id);
  const surplus=spare.find(({key})=>!has(theirs,key)||strategic(key))?.key;
  const want=theirs.find(({key,amount})=>key!==surplus&&amount>1&&(!has(mine,key)||strategic(key)&&pressure[key]>=25))?.key;
  return {surplus,want};
 };
}
export function courtActions(g,p){
 const requests=promiseRequests(g,p);
 let exchange;
 const out=[];for(const id of p.met){const b=g.players[id];if(!b?.alive||!p.relations[id])continue;const r=p.relations[id];if(r.status==='war')continue;const ready=(g.court?.ready[p.id+':'+id]||0)<=now(g),pending=g.court?.offers.some(o=>o.from===p.id&&o.to===id&&o.status==='pending');
 if(ready&&!pending)for(const request of requests)if(request.player===id)out.push({type:'requestPromise',...request,hint:{utility:request.item==='intrusion'?85:74}});
 if(ready&&!pending)for(const kind of ['friendship','delegation','embassy'])if(permitted(g,p,b,kind))out.push({type:kind,player:id,hint:{utility:courtAssessment(g,b,{from:p.id,to:id,kind}).accept?(kind==='friendship'?70:35):-100}});
 if(ready&&!pending)for(const key of Object.keys(ALLIANCES))if(permitted(g,p,b,'typedAlliance',key))out.push({type:'typedAlliance',player:id,allianceType:key,hint:{utility:(r.status==='alliance'?(courtAssessment(g,b,{from:p.id,to:id,kind:'typedAlliance',allianceType:key,renewal:true}).accept?120:-100):key==={science:'research',culture:'culture',faith:'religious',religion:'religious',commerce:'economic',economy:'economic',domination:'military'}[p.strategy]?95:60)}});
 if(ready&&!denounced(g,p.id,id)&&!isFriend(g,p.id,id)&&r.status==='peace')out.push({type:'denounce',player:id,hint:{utility:(r.grievances||0)>=65?45:-100}});
 if(ready&&!pending){
  exchange??=exchangeOptions(g,p);
  const {surplus,want}=exchange(b.id);
  if(surplus&&want){const deal=normalizeDeal({give:{resources:[{key:surplus,amount:1}]},receive:{resources:[{key:want,amount:1}]}});out.push({type:'tradeDeal',player:id,deal,hint:{utility:50}});}
  else if((p.strategy==='diplomacy'||p.focus==='diplomacy')&&(p.diplomaticFavor||0)<60&&p.gold>=180&&(b.diplomaticFavor||0)>=40&&b.strategy!=='diplomacy'&&b.focus!=='diplomacy'){
   const deal=normalizeDeal({give:{gold:45},receive:{favor:15}});
   if(courtAssessment(g,b,{from:p.id,to:id,kind:'tradeDeal',deal}).accept)out.push({type:'tradeDeal',player:id,deal,hint:{utility:46,goldCost:45}});
  }
  if((r.grievances||0)>70&&strategicBalance(g,p,b).powerRatio>1.8)out.push({type:'demand',player:id,deal:normalizeDeal({receive:{gold:20}}),hint:{utility:22}});
 }
 }return out;}
export function applyCourtAction(g,p,a,{emit,beginWar,allowBorderExit}){
 if(!['friendship','delegation','embassy','typedAlliance','tradeDeal','demand','requestPromise','denounce','formalWar','surpriseWar','acceptCourt','rejectCourt'].includes(a.type))return false;initializeCourt(g);
 if(a.type==='acceptCourt'||a.type==='rejectCourt'){answerCourt(g,p,a.offer,a.type==='acceptCourt',emit);return true;}
 const b=g.players[a.player],r=p.relations[a.player];if(!b?.alive||!p.alive||b.id===p.id||!p.met.includes(b.id)||!r)throw Error('尚未与此国建立联系。');
 if(['formalWar','surpriseWar'].includes(a.type)){if(isFriend(g,p.id,b.id))throw Error('友谊有效期内不能宣战。');if(a.type==='formalWar'&&(!denounced(g,p.id,b.id)||now(g)-(r.denouncedAt??now(g))<100))throw Error('正式战争须先谴责并等待五个经济周期。');beginWar(g,p,b,emit,{kind:'standard'});r.declaration=a.type;if(a.type==='surpriseWar')r.surpriseTurn=g.turn;b.relations[p.id].grievances=clamp(b.relations[p.id].grievances+(a.type==='surpriseWar'?35:0),0,200);dialogue(g,b.id,p.id,'war',true);r.delegation=r.embassy=0;b.relations[p.id].delegation=b.relations[p.id].embassy=0;return true;}
 if((g.court.ready[p.id+':'+b.id]||0)>now(g))throw Error('此国会晤仍在冷却。');
 if(a.type==='denounce'){if(r.status!=='peace'||isFriend(g,p.id,b.id)||denounced(g,p.id,b.id))throw Error('当前不能谴责。');r.denouncedAt=now(g);r.denouncedUntil=now(g)+600;r.condemnedUntil=r.denouncedUntil;b.relations[p.id].grievances=clamp((b.relations[p.id].grievances||0)+15,0,200);if(p.attitudes?.[b.id]){p.attitudes[b.id].denouncedAt=now(g);p.attitudes[b.id].denounceSeq=(p.attitudes[b.id].denounceSeq||0)+1;}dialogue(g,b.id,p.id,'denounce',true);emit(g,'diplomacy',`${p.short} 公开谴责 ${b.short}。`,null,null,null,[p.id,b.id]);}
 else if(a.type==='requestPromise'&&!promiseRequests(g,p).some(x=>x.player===b.id&&x.item===a.item))throw Error('当前没有提出此项要求的依据。');
 else{if(!permitted(g,p,b,a.type,a.allianceType))throw Error('当前条件不允许这项交往。');if(g.court.offers.some(o=>o.from===p.id&&o.to===b.id&&o.status==='pending'))throw Error('已有文书等待答复。');const o={id:g.court.nextId,from:p.id,to:b.id,kind:a.type,createdAt:now(g),expiresAt:now(g)+100,status:'pending',...(a.type==='requestPromise'?{item:a.item}:{}),...(a.type==='typedAlliance'?{allianceType:a.allianceType,...(r.status==='alliance'?{renewal:true}:{})}:{}),...(['tradeDeal','demand'].includes(a.type)?{deal:normalizeDeal(a.deal)}:{})};if(o.deal)validateDeal(g,o);g.court.nextId++;g.court.offers.push(o);g.court.offers=g.court.offers.slice(-64);emit(g,'diplomacy',`${p.short} 向 ${b.short} 递交了外交文书。`,b.id);}
 // Built-in opponents can answer now; human and external-agent decisions remain pending.
 const offer=g.court.offers.findLast(o=>o.from===p.id&&o.to===b.id&&o.status==='pending');
 if(offer&&offer.kind===a.type&&!b.manual&&(!b.controller||b.controller.kind==='native'))answerCourt(g,b,offer.id,courtAssessment(g,b,offer).accept,emit);
 g.court.ready[p.id+':'+b.id]=now(g)+120;p.planRevision++;return true;
}
export function courtTurn(g,emit,{allowBorderExit,boost}={}){
 initializeCourt(g);const t=now(g);
 settlePromises(g,emit);
 // No payment on signing. The final completed period is due at the exact end boundary.
 for(const d of g.court.deals){
  if(!peaceDeal(g,d)||d.endsAt<t){d.status='ended';continue;}
  if(d.lastTurn>=g.turn)continue;
  d.lastTurn=g.turn;
  const p=g.players[d.from],paid=Math.min(d.goldPerTurn,Math.max(0,p.gold));
  p.gold-=paid;g.players[d.to].gold+=paid;d.paid+=paid;
  if(d.endsAt===t)d.status='ended';
  if(paid<d.goldPerTurn){
   d.status='ended';g.players[d.to].relations[d.from].grievances=clamp(g.players[d.to].relations[d.from].grievances+10,0,200);
   emit(g,'diplomacy',`${p.short} 未能履行分期付款，条约终止。`,d.to);
  }
 }
 for(const p of g.players)for(const [id,r]of Object.entries(p.relations)){
  if(r.tradeBorderUntil!==undefined&&r.tradeBorderUntil<=t){
   delete r.tradeBorderUntil;
   if(r.status==='peace'){r.openBorders=false;allowBorderExit?.(g,p.id,+id);p.planRevision++;g.players[id].planRevision++;}
  }
  if(r.status==='alliance'&&r.allianceUntil){
   if(r.allianceUntil<=t||!g.players[id]?.alive){
    r.status='peace';r.openBorders=r.tradeBorderUntil>t&&g.players[id].alive;r.truceUntil=Math.max(r.truceUntil||0,t+80);
    if(!r.openBorders)allowBorderExit?.(g,p.id,+id);
    p.planRevision++;
   }else r.alliancePoints=(r.alliancePoints||0)+(1+g.routes.filter(route=>route.owner===p.id&&occupied(g,route.to)?.owner===+id).length*.5)*(activeGovernor(g,p,'gov_diplomat','a')?1.25:1);
  }
 }
 // A rolling, per-pair interval survives renewal. Only actually known partner
 // technologies provide a boost, never the other's unrevealed research queue.
 if(boost)for(const p of g.players)for(const [id,r]of Object.entries(p.relations)){
  const partner=g.players[id];if(!p.alive||!partner.alive||r.status!=='alliance'||r.allianceType!=='research'||allianceLevel(r)<2||r.allianceUntil<=t)continue;
  const interval=allianceLevel(r)===3?10:20;
  if(g.turn<(r.allianceResearchTurn??r.since??g.turn)+interval)continue;
  const item=partner.techs.filter(k=>TECHS[k]&&!p.techs.includes(k)&&!p.boosts.includes(k)&&TECHS[k].requires.every(v=>p.techs.includes(v)||p.civics.includes(v))).sort((a,b)=>TECHS[a].cost-TECHS[b].cost||a.localeCompare(b))[0];
  if(item){r.allianceResearchTurn=g.turn;boost(g,p,item);emit(g,'science',partner.short+' 的科研同盟触发「'+TECHS[item].name+'」尤里卡。',p.id);}
 }
 for(const o of g.court.offers)if(o.status==='pending'){if(o.expiresAt<=t||!g.players[o.from]?.alive||!g.players[o.to]?.alive||relation(g,o.from,o.to)?.status==='war'){o.status='expired';continue;}const p=g.players[o.to];if(!p.manual){const decision=courtAssessment(g,p,o);try{answerCourt(g,p,o.id,decision.accept,emit);}catch{o.status='expired';}}}
 for(const p of g.players)if(p.alive&&!p.manual){const options=courtActions(g,p).filter(a=>a.hint.utility>0).sort((a,b)=>b.hint.utility-a.hint.utility||a.player-b.player);if(options[0])try{applyCourtAction(g,p,options[0],{emit});}catch{}}
}
export function allianceCityBonus(g,c){const p=g.players[c.owner],flat={science:0,culture:0,faith:0,gold:0,tourism:0};for(const [id,r]of Object.entries(p.relations)){if(r.status!=='alliance'||!ALLIANCES[r.allianceType]||r.allianceUntil<=now(g))continue;const n=g.routes.filter(v=>v.owner===p.id&&v.from===c.id&&occupied(g,v.to)?.owner===+id).length,level=allianceLevel(r),capital=c.id===p.capital;if(r.allianceType==='research')flat.science+=n*2;if(r.allianceType==='culture'){flat.culture+=n*2;if(capital)flat.tourism+=(level-1)*2;}if(r.allianceType==='religious')flat.faith+=n*2+(capital?(level-1)*2:0);if(r.allianceType==='economic')flat.gold+=n*4+(capital?(level-1)*3:0);}return flat;}
export function allianceCombat(g,p,enemy){return p&&enemy>=0&&Object.entries(p.relations).some(([id,r])=>r.status==='alliance'&&r.allianceType==='military'&&r.allianceUntil>now(g)&&g.players[id]?.relations[enemy]?.status==='war')?5:0;}
export function courtView(g,view=-1){
 const players=g.players.filter(p=>view<0||view===p.id||g.players[view]?.met.includes(p.id));
 const participant=o=>view<0||o.from===view||o.to===view,resources=lendableResourceCatalogues(g,players);
 return {rules:COURT_RULES,alliances:ALLIANCES,agendas:leaderAgendaViews(g,view,players),ready:Object.fromEntries(Object.entries(g.court?.ready||{}).filter(([key])=>view<0||key.startsWith(view+':'))),
  ...(g.court?.pledges?{promiseTypes:PROMISES,promiseDuration,breachPenalty,pledges:g.court.pledges.filter(participant),requests:promiseRequests(g,g.players[view])}:{}),
  offers:(g.court?.offers||[]).filter(participant),deals:(g.court?.deals||[]).filter(participant),dialogues:(g.court?.dialogues||[]).filter(participant),
  relations:players.flatMap(a=>players.filter(b=>b.id>a.id&&(view<0||a.id===view||b.id===view)).map(b=>({from:a.id,to:b.id,a:{...a.relations[b.id]},b:{...b.relations[a.id]}}))),
  catalogues:players.map(p=>({player:p.id,gold:Math.floor(p.gold),faith:Math.floor(p.faith),favor:p.diplomaticFavor||0,resources:resources.get(p.id),
   cities:g.cities.filter(c=>c.owner===p.id&&!c.isCapital&&!g.players.some(o=>o.capital===c.id||o.originalCapital===c.id)&&(view<0||p.id===view||g.players[view].knownCities?.[c.id])).map(c=>({id:c.id,name:c.name})),
   prisoners:(g.espionage?.agents||[]).filter(s=>s.status==='captured'&&s.captor===p.id&&(view<0||s.owner===view||p.id===view)).map(s=>({id:s.id,owner:s.owner})),
   works:(g.heritage?.works||[]).filter(w=>ownerOf(g,w)===p.id&&!w.transfer).map(w=>({id:w.id,title:w.title,type:w.type})),
   slots:g.cities.filter(c=>c.owner===p.id).flatMap(c=>workSlots(g,c)).filter(s=>s.active&&!g.heritage.works.some(w=>w.slot===s.id||w.transfer?.slot===s.id)).map(s=>({type:s.type}))
  }))};
}
