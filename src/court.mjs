import {activeGovernor} from './governors.mjs';
import {RESOURCES,CIVICS,TECHS,UNITS,leaderFor} from './rules.mjs';
import {lendableSupply,lendableResourceCatalogues,cessionTiles} from './peace-terms.mjs';
import {transferCityTerritory} from './territory.mjs';
import {workSlots} from './heritage.mjs';
import {strategicBalance} from './geopolitics.mjs';
import {stockRules,stockPressure,stockCap,stockOf} from './strategic-stock.mjs';

export const ALLIANCES={military:{name:'军事同盟',icon:'⚔',description:'共同敌人面前 +5 战力；互相开放边界与防御协约。'},research:{name:'科研同盟',icon:'⚗',description:'双方商路每条 +2 科技；升级后额外获得伙伴已研究科技的尤里卡。'},culture:{name:'文化同盟',icon:'♬',description:'双方商路每条 +2 文化；升级后各首都额外 +2/+4 旅游。'},economic:{name:'贸易同盟',icon:'⚖',description:'双方商路每条 +4 金币；升级后各首都额外 +3/+6 金币。'},religious:{name:'宗教同盟',icon:'☼',description:'双方商路每条 +2 信仰；升级后各首都额外 +2/+4 信仰。'}};
export const COURT_RULES={duration:600,renewalWindow:100,proposal:100,cooldown:120,denounce:600,formalWait:100,delegationCost:25,embassyCost:50};
const now=g=>g.realtime?.time??g.turn*20;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const num=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
const active=(g,d)=>d.status==='active'&&d.endsAt>now(g)&&g.players[d.from]?.alive&&g.players[d.to]?.alive&&g.players[d.from].relations[d.to]?.status!=='war';
const relation=(g,a,b)=>g.players[a]?.relations?.[b];
const occupied=(g,id)=>g.cities.find(c=>c.id===id);
const ownerOf=(g,w)=>occupied(g,w.city)?.owner;
export function initializeCourt(g){
 g.court??={version:1,nextId:1,offers:[],deals:[],dialogues:[],ready:{}};
 const d=g.court;if(d.version!==1||!num(d.nextId,1e9)||d.nextId<1||!Array.isArray(d.offers)||d.offers.length>64||!Array.isArray(d.deals)||d.deals.length>64||!Array.isArray(d.dialogues)||d.dialogues.length>80||!d.ready||typeof d.ready!=='object'||Array.isArray(d.ready))throw Error('Invalid court state.');
 for(const p of g.players)for(const [id,r] of Object.entries(p.relations)){if(!num(+id,g.players.length-1))throw Error('Invalid court party.');for(const k of ['friendUntil','denouncedUntil','denouncedAt','embassy','delegation','allianceUntil','alliancePoints'])if(r[k]!==undefined&&(!Number.isFinite(r[k])||r[k]<0))throw Error('Invalid diplomatic state.');if(r.allianceResearchTurn!==undefined&&!num(r.allianceResearchTurn,g.turn))throw Error('Invalid alliance research period.');if(r.allianceType!==undefined&&!ALLIANCES[r.allianceType])throw Error('Invalid alliance type.');if(r.status==='alliance'&&!r.allianceType){r.allianceType='military';r.allianceUntil=now(g)+COURT_RULES.duration;r.alliancePoints=0;}}
 for(const o of d.offers){if(!num(o.id,1e9)||!g.players[o.from]||!g.players[o.to]||o.from===o.to||!['friendship','delegation','embassy','typedAlliance','tradeDeal','demand'].includes(o.kind)||!['pending','accepted','rejected','expired'].includes(o.status)||![o.createdAt,o.expiresAt].every(v=>Number.isFinite(v)&&v>=0)||o.expiresAt<o.createdAt)throw Error('Invalid court offer.');if(o.kind==='typedAlliance'&&(!ALLIANCES[o.allianceType]||o.renewal!==undefined&&typeof o.renewal!=='boolean'))throw Error('Invalid alliance offer.');if(['tradeDeal','demand'].includes(o.kind))normalizeDeal(o.deal);}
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
  if(b.openBorders)q.relations[from].openBorders=true;
  if(b.goldPerTurn||b.resources.length)g.court.deals.push({id:g.court.nextId++,from,to,goldPerTurn:b.goldPerTurn,resources:b.resources,startsAt:now(g),endsAt:now(g)+d.durationTurns*20,status:'active',paid:0,lastTurn:g.turn});
  p.planRevision++;q.planRevision++;
 }
 for(const c of g.cities)c.worked=(c.worked||[]).filter(id=>g.map.tiles[id].owner===c.owner);g.routes=g.routes.filter(r=>occupied(g,r.from)?.owner===r.owner);
 g.court.deals=g.court.deals.filter(d=>d.status==='active').slice(-64);
}
const MOTIFS={'han-wudi':'汉家的边塞与社稷',taizong:'长安的礼数与百姓的安宁','wu-zetian':'神都的礼制与民心',tokugawa:'江户的秩序与家门的信义',cyrus:'宽容的王国与驿道',hatshepsut:'尼罗河的商旅与神殿',ramesses:'神庙铭文与王国的永恒',chandragupta:'孔雀王朝的疆土与王法','mansa-musa':'商旅的安宁与黄金之路',qin_shi_huang:'大秦的法度与山河',wu_zetian:'神都的礼制与民心',augustus:'元老院与罗马的长久安宁',caesar:'罗马军团的荣誉',sejong:'学宫的灯火与百姓的生计',genghis:'长生天之下的草原誓约',tokimune:'镰仓与武士的信义',hojo:'列岛与家族的荣誉',saladin:'信义与求知之路',mansa_musa:'商旅的安宁与黄金之路',suleiman:'帝国的秩序与海峡',peter:'波罗的海与求学之志',elizabeth:'王国与远洋的航路',victoria:'港口与王国的繁荣',catherine:'宫廷的耳语与法兰西的荣光',cleopatra:'尼罗河的馈赠与王冠',ramses:'神庙铭文与尼罗河的永恒',alexander:'远征者的荣誉与疆土',pericles:'雅典公民的自由与城邦',ashoka:'人民的安宁与正法',darius:'王家大道与帝国的秩序',trajan:'道路与罗马人民的福祉',pachacuti:'群山的道路与太阳之民',montezuma:'太阳与勇士的誓言',shaka:'族人的盾与战士的勇气',kupe:'海洋的航迹与祖先',qin:'法度与山河',tang:'长安的礼数',han:'丝路与社稷',rome:'元老院与罗马',egypt:'尼罗河与王冠',greece:'城邦的荣耀',macedon:'远征与荣誉',arabia:'学问与信义',mali:'商旅与黄金',ottoman:'帝国的秩序',russia:'广阔的疆土',england:'王国与远洋',france:'宫廷与荣光',japan:'礼与武士之道',korea:'学宫与百姓',mongolia:'草原与誓约',inca:'群山与道路',aztec:'太阳与勇气',zulu:'族人的盾与矛',maori:'海洋与祖先',india:'人民与信念'};
export function leaderLine(p,kind,accepted=true){const l=leaderFor(p),motif=MOTIFS[l.key]||l.origin||'我们的人民';const yes={tradeDeal:'这份契约公平，双方就此落印。',demand:'为保全眼下的和平，我接受这次要求。',friendship:'愿这份友谊经得起岁月的考验。',typedAlliance:'让彼此的力量在盟约之下汇合。',delegation:'使者将受到款待，请带来善意。',embassy:'愿常驻使节让两国不再隔阂。',denounce:'你选择了谴责，我会记住。',war:'既然如此，我们将在战场上答复。'};const no={tradeDeal:'你开出的条件，无法让我们信服。',demand:'我们的财富不因威胁而易主。',friendship:'友谊应当由行动证明，此刻还不够。',typedAlliance:'这样的盟约还不符合我们的利益。',delegation:'现在并非接待使者的时机。',embassy:'我们还不能为你的使节敞开常驻之门。'};return `${l.name}：「${accepted?yes[kind]||'我们同意。':no[kind]||'此事不能答应。'}${motif}，值得我们慎重相待。」`;}
function dialogue(g,from,to,kind,accepted){g.court.dialogues.unshift({id:g.court.nextId++,from,to,kind,accepted,turn:g.turn,text:leaderLine(g.players[from],kind,accepted)});g.court.dialogues.length=Math.min(80,g.court.dialogues.length);}
export const isFriend=(g,a,b)=>Math.min(relation(g,a,b)?.friendUntil||0,relation(g,b,a)?.friendUntil||0)>now(g);
export const denounced=(g,a,b)=>(relation(g,a,b)?.denouncedUntil||0)>now(g);
export const allianceLevel=r=>1+Math.min(2,Math.floor((r.alliancePoints||0)/30));
function allianceAvailable(g,a,b,key){return !!ALLIANCES[key]&&isFriend(g,a.id,b.id)&&[a,b].every((p)=>p.civics.includes('civilservice')&&Object.values(p.relations).filter(r=>r.status==='alliance').length<5&&!Object.entries(p.relations).some(([id,r])=>+id!==(p.id===a.id?b.id:a.id)&&r.status==='alliance'&&r.allianceType===key));}
function renewableAlliance(g,a,b,key){
 const at=now(g),x=a.relations[b.id],y=b.relations[a.id];
 return !!ALLIANCES[key]&&[x,y].every(r=>r?.status==='alliance'&&r.allianceType===key&&r.allianceUntil>at&&r.allianceUntil-at<=COURT_RULES.renewalWindow);
}
function permitted(g,a,b,kind,type){if(!a?.alive||!b?.alive||a.id===b.id||!a.met.includes(b.id)||a.relations[b.id]?.status==='war')return false;const r=a.relations[b.id];if(['friendship','typedAlliance','delegation','embassy'].includes(kind)&&(denounced(g,a.id,b.id)||denounced(g,b.id,a.id)))return false;if(kind==='friendship')return r.status==='peace'&&!isFriend(g,a.id,b.id);if(kind==='typedAlliance')return renewableAlliance(g,a,b,type)||r.status==='peace'&&allianceAvailable(g,a,b,type);if(kind==='delegation')return !r.delegation&&!r.embassy&&a.gold>=25;if(kind==='embassy')return !r.embassy&&a.civics.includes('diplomacy')&&a.gold>=50;return true;}
function assetValue(g,p,b){
 const pressure=stockRules(g)&&b.resources.length?stockPressure(g,p,{}):null;
 const resVal=r=>{
  if(pressure&&RESOURCES[r.key]?.category==='strategic')return r.amount*Math.round(18+Math.min(55,(pressure[r.key]||0)*.6));
  return r.amount*(courtLendable(g,p.id,r.key)?22:65);
 };
 return b.gold+b.faith*.65+(b.favor||0)*(p.strategy==='diplomacy'||p.focus==='diplomacy'?4:1.8)+b.goldPerTurn*20+b.cities.reduce((n,id)=>n+250+(p.knownCities?.[id]?.population||occupied(g,id)?.owner===p.id&&occupied(g,id)?.population||1)*35,0)+b.works.length*180+b.prisoners.length*100+b.resources.reduce((n,r)=>n+resVal(r),0)+(b.openBorders?15:0);
}
export function courtAssessment(g,p,o){const r=p.relations[o.from],tension=(r.grievances||0)+(r.borderPressure||0)+(r.militaryPressure||0),op=p.attitudes?.[o.from]?.opinion??30-tension;if(!permitted(g,g.players[o.from],p,o.kind,o.allianceType))return {accept:false,utility:-1000};
 if(['tradeDeal','demand'].includes(o.kind)){try{validateDeal(g,o);}catch{return {accept:false,utility:-1000};}const received=assetValue(g,p,o.deal.give),given=assetValue(g,p,o.deal.receive);if(o.kind==='demand'){const power=strategicBalance(g,p,g.players[o.from]);const threatened=power.powerRatio<.65&&g.units.some(u=>u.owner===o.from&&p.visible.includes(u.tile)&&UNITS[u.type]?.strength>0);return {accept:threatened&&given<=Math.max(20,p.gold*.1)&&!o.deal.receive.cities.length&&!o.deal.receive.works.length,utility:threatened?5:-100};}return {accept:received>=given*(tension>60?1.25:1.05),utility:received-given};}
 const threshold={friendship:15,typedAlliance:o.renewal?0:28,delegation:-25,embassy:-10}[o.kind]??0;return {accept:op>=threshold&&tension<90,utility:op-threshold};
}
export function answerCourt(g,p,id,accept,emit){const o=g.court?.offers.find(o=>o.id===id&&o.to===p.id&&o.status==='pending');if(!o||o.expiresAt<=now(g))throw Error('外交文书已失效。');const a=g.players[o.from],b=p;if(accept&&(!permitted(g,a,b,o.kind,o.allianceType)||o.renewal&&!renewableAlliance(g,a,b,o.allianceType)))throw Error('外交条件已经变化。');if(accept&&['tradeDeal','demand'].includes(o.kind))fulfillDeal(g,o);
 if(accept){for(const [x,y]of [[a,b],[b,a]]){const r=x.relations[y.id];if(o.kind==='friendship')r.friendUntil=now(g)+600;if(o.kind==='typedAlliance'){r.status='alliance';r.openBorders=true;r.allianceType=o.allianceType;if(o.renewal)r.allianceUntil+=COURT_RULES.duration;else {r.allianceUntil=now(g)+COURT_RULES.duration;r.alliancePoints=0;r.since=g.turn;delete r.allianceResearchTurn;}}x.planRevision++;}const r=a.relations[b.id];if(o.kind==='delegation'){a.gold-=25;r.delegation=1;}if(o.kind==='embassy'){a.gold-=50;r.delegation=0;r.embassy=1;}if(o.kind==='friendship')for(const x of [a,b])if(x.attitudes?.[x===a?b.id:a.id]){const att=x.attitudes[x===a?b.id:a.id];att.friendAt=now(g);att.friendSeq=(att.friendSeq||0)+1;}}
 o.status=accept?'accepted':'rejected';o.answeredAt=now(g);dialogue(g,b.id,a.id,o.kind,accept);emit(g,'diplomacy',`${b.short} ${accept?'接受':'拒绝'}了 ${a.short} 的${{friendship:'友谊',typedAlliance:ALLIANCES[o.allianceType]?.name,delegation:'使团',embassy:'大使馆',tradeDeal:'交易',demand:'索取'}[o.kind]}。`,a.id);return o;
}
export function courtActions(g,p){const out=[];for(const id of p.met){const b=g.players[id];if(!b?.alive||!p.relations[id])continue;const r=p.relations[id];if(r.status==='war')continue;const ready=(g.court?.ready[p.id+':'+id]||0)<=now(g),pending=g.court?.offers.some(o=>o.from===p.id&&o.to===id&&o.status==='pending');
 if(ready&&!pending)for(const kind of ['friendship','delegation','embassy'])if(permitted(g,p,b,kind))out.push({type:kind,player:id,hint:{utility:courtAssessment(g,b,{from:p.id,to:id,kind}).accept?(kind==='friendship'?70:35):-100}});
 if(ready&&!pending)for(const key of Object.keys(ALLIANCES))if(permitted(g,p,b,'typedAlliance',key))out.push({type:'typedAlliance',player:id,allianceType:key,hint:{utility:(r.status==='alliance'?(courtAssessment(g,b,{from:p.id,to:id,kind:'typedAlliance',allianceType:key,renewal:true}).accept?120:-100):key==={science:'research',culture:'culture',faith:'religious',religion:'religious',commerce:'economic',economy:'economic',domination:'military'}[p.strategy]?95:60)}});
 if(ready&&!denounced(g,p.id,id)&&!isFriend(g,p.id,id)&&r.status==='peace')out.push({type:'denounce',player:id,hint:{utility:(r.grievances||0)>=65?45:-100}});
 if(ready&&!pending){
  const cap=stockRules(g)?stockCap(g,p):0,myPressure=stockRules(g)?stockPressure(g,p,{}):null;
  const spare=k=>courtLendable(g,p.id,k)>1||stockRules(g)&&RESOURCES[k]?.category==='strategic'&&courtLendable(g,p.id,k)>0&&stockOf(p,k)>=cap*.85;
  const needs=k=>courtLendable(g,p.id,k)===0||stockRules(g)&&RESOURCES[k]?.category==='strategic'&&(myPressure?.[k]||0)>=25;
  const surplus=Object.keys(RESOURCES).find(k=>spare(k)&&(courtLendable(g,id,k)===0||stockRules(g)&&RESOURCES[k]?.category==='strategic'));
  const want=Object.keys(RESOURCES).find(k=>k!==surplus&&courtLendable(g,id,k)>1&&needs(k));
  if(surplus&&want){const deal=normalizeDeal({give:{resources:[{key:surplus,amount:1}]},receive:{resources:[{key:want,amount:1}]}});out.push({type:'tradeDeal',player:id,deal,hint:{utility:50}});}
  else if((p.strategy==='diplomacy'||p.focus==='diplomacy')&&(p.diplomaticFavor||0)<60&&p.gold>=180&&(b.diplomaticFavor||0)>=40&&b.strategy!=='diplomacy'&&b.focus!=='diplomacy'){
   const deal=normalizeDeal({give:{gold:45},receive:{favor:15}});
   if(courtAssessment(g,b,{from:p.id,to:id,kind:'tradeDeal',deal}).accept)out.push({type:'tradeDeal',player:id,deal,hint:{utility:46,goldCost:45}});
  }
  if((r.grievances||0)>70&&strategicBalance(g,p,b).powerRatio>1.8)out.push({type:'demand',player:id,deal:normalizeDeal({receive:{gold:20}}),hint:{utility:22}});
 }
 }return out;}
export function applyCourtAction(g,p,a,{emit,beginWar,allowBorderExit}){
 if(!['friendship','delegation','embassy','typedAlliance','tradeDeal','demand','denounce','formalWar','surpriseWar','acceptCourt','rejectCourt'].includes(a.type))return false;initializeCourt(g);
 if(a.type==='acceptCourt'||a.type==='rejectCourt'){answerCourt(g,p,a.offer,a.type==='acceptCourt',emit);return true;}
 const b=g.players[a.player],r=p.relations[a.player];if(!b?.alive||!p.alive||b.id===p.id||!p.met.includes(b.id)||!r)throw Error('尚未与此国建立联系。');
 if(['formalWar','surpriseWar'].includes(a.type)){if(isFriend(g,p.id,b.id))throw Error('友谊有效期内不能宣战。');if(a.type==='formalWar'&&(!denounced(g,p.id,b.id)||now(g)-(r.denouncedAt??now(g))<100))throw Error('正式战争须先谴责并等待五个经济周期。');beginWar(g,p,b,emit,{kind:'standard'});r.declaration=a.type;b.relations[p.id].grievances=clamp(b.relations[p.id].grievances+(a.type==='surpriseWar'?35:0),0,200);dialogue(g,b.id,p.id,'war',true);r.delegation=r.embassy=0;b.relations[p.id].delegation=b.relations[p.id].embassy=0;return true;}
 if((g.court.ready[p.id+':'+b.id]||0)>now(g))throw Error('此国会晤仍在冷却。');
 if(a.type==='denounce'){if(r.status!=='peace'||isFriend(g,p.id,b.id)||denounced(g,p.id,b.id))throw Error('当前不能谴责。');r.denouncedAt=now(g);r.denouncedUntil=now(g)+600;r.condemnedUntil=r.denouncedUntil;b.relations[p.id].grievances=clamp((b.relations[p.id].grievances||0)+15,0,200);if(p.attitudes?.[b.id]){p.attitudes[b.id].denouncedAt=now(g);p.attitudes[b.id].denounceSeq=(p.attitudes[b.id].denounceSeq||0)+1;}dialogue(g,b.id,p.id,'denounce',true);emit(g,'diplomacy',`${p.short} 公开谴责 ${b.short}。`,null);}
 else{if(!permitted(g,p,b,a.type,a.allianceType))throw Error('当前条件不允许这项交往。');if(g.court.offers.some(o=>o.from===p.id&&o.to===b.id&&o.status==='pending'))throw Error('已有文书等待答复。');const o={id:g.court.nextId,from:p.id,to:b.id,kind:a.type,createdAt:now(g),expiresAt:now(g)+100,status:'pending',...(a.type==='typedAlliance'?{allianceType:a.allianceType,...(r.status==='alliance'?{renewal:true}:{})}:{}),...(['tradeDeal','demand'].includes(a.type)?{deal:normalizeDeal(a.deal)}:{})};if(o.deal)validateDeal(g,o);g.court.nextId++;g.court.offers.push(o);g.court.offers=g.court.offers.slice(-64);emit(g,'diplomacy',`${p.short} 向 ${b.short} 递交了外交文书。`,b.id);}
 // Built-in opponents can answer now; human and external-agent decisions remain pending.
 const offer=g.court.offers.findLast(o=>o.from===p.id&&o.to===b.id&&o.status==='pending');
 if(offer&&offer.kind===a.type&&!b.manual&&(!b.controller||b.controller.kind==='native'))answerCourt(g,b,offer.id,courtAssessment(g,b,offer).accept,emit);
 g.court.ready[p.id+':'+b.id]=now(g)+120;p.planRevision++;return true;
}
export function courtTurn(g,emit,{allowBorderExit,boost}={}){initializeCourt(g);const t=now(g);for(const d of g.court.deals){if(!active(g,d)){d.status='ended';continue;}if(d.lastTurn>=g.turn)continue;d.lastTurn=g.turn;const p=g.players[d.from],paid=Math.min(d.goldPerTurn,Math.max(0,p.gold));p.gold-=paid;g.players[d.to].gold+=paid;d.paid+=paid;if(paid<d.goldPerTurn){d.status='ended';g.players[d.to].relations[d.from].grievances=clamp(g.players[d.to].relations[d.from].grievances+10,0,200);emit(g,'diplomacy',`${p.short} 未能履行分期付款，条约终止。`,d.to);}}
 for(const p of g.players)for(const [id,r]of Object.entries(p.relations)){if(r.status==='alliance'&&r.allianceUntil){if(r.allianceUntil<=t||!g.players[id]?.alive){r.status='peace';r.openBorders=false;r.truceUntil=Math.max(r.truceUntil||0,t+80);allowBorderExit?.(g,p.id,+id);p.planRevision++;}else r.alliancePoints=(r.alliancePoints||0)+(1+g.routes.filter(route=>route.owner===p.id&&occupied(g,route.to)?.owner===+id).length*.5)*(activeGovernor(g,p,'gov_diplomat','a')?1.25:1);}}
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
 return {rules:COURT_RULES,alliances:ALLIANCES,ready:Object.fromEntries(Object.entries(g.court?.ready||{}).filter(([key])=>view<0||key.startsWith(view+':'))),
  offers:(g.court?.offers||[]).filter(participant),deals:(g.court?.deals||[]).filter(participant),dialogues:(g.court?.dialogues||[]).filter(participant),
  relations:players.flatMap(a=>players.filter(b=>b.id>a.id&&(view<0||a.id===view||b.id===view)).map(b=>({from:a.id,to:b.id,a:{...a.relations[b.id]},b:{...b.relations[a.id]}}))),
  catalogues:players.map(p=>({player:p.id,gold:Math.floor(p.gold),faith:Math.floor(p.faith),favor:p.diplomaticFavor||0,resources:resources.get(p.id),
   cities:g.cities.filter(c=>c.owner===p.id&&!c.isCapital&&!g.players.some(o=>o.capital===c.id||o.originalCapital===c.id)&&(view<0||p.id===view||g.players[view].knownCities?.[c.id])).map(c=>({id:c.id,name:c.name})),
   prisoners:(g.espionage?.agents||[]).filter(s=>s.status==='captured'&&s.captor===p.id&&(view<0||s.owner===view||p.id===view)).map(s=>({id:s.id,owner:s.owner})),
   works:(g.heritage?.works||[]).filter(w=>ownerOf(g,w)===p.id&&!w.transfer).map(w=>({id:w.id,title:w.title,type:w.type})),
   slots:g.cities.filter(c=>c.owner===p.id).flatMap(c=>workSlots(g,c)).filter(s=>s.active&&!g.heritage.works.some(w=>w.slot===s.id||w.transfer?.slot===s.id)).map(s=>({type:s.type}))
  }))};
}
