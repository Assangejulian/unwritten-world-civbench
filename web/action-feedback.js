// Presentation receipts use the refreshed player view, never infer acceptance from a click.
import {markMarchStop} from './march-presentation.js';
import {TECHS,CIVICS,PRODUCTION,UNITS} from '/rules.mjs';
const courtNames={requestPromise:'外交承诺',friendship:'友谊',delegation:'使团',embassy:'大使馆',typedAlliance:'同盟',tradeDeal:'交易',demand:'索取'};
export function actionReceipt(action,before,after,player,queued=false){
 if(queued)return {message:queued==='running'?'军令已封缄呈递，候命施行。':'指令已入军簿，恢复推演后即行。',tone:'confirm'};
 const name=PRODUCTION[action.item]?.name||action.item||'',other=after.players.find(p=>p.id===action.player);
 if(action.type==='governCity'){
  const city=after.cities.find(c=>c.id===action.city&&c.owner===player);
  if(city?.occupationPlan?.policy===action.item)return {message:city.name+' 已推行'+city.loyaltyStatus.governance.policy,tone:'confirm'};
 }
 if(courtNames[action.type]){
  const previous=new Set((before.court?.offers||[]).map(o=>o.id));
  const offer=(after.court?.offers||[]).findLast(o=>o.from===player&&o.to===action.player&&o.kind===action.type&&!previous.has(o.id));
  if(offer)return {message:offer.status==='accepted'?`${other?.short||'对方'}已用印应允${courtNames[action.type]}`:offer.status==='rejected'?`${other?.short||'对方'}婉拒了${courtNames[action.type]}`:`${courtNames[action.type]}国书已递出，候其回音`,tone:offer.status==='rejected'?'decline':'confirm'};
 }
 if(action.type==='fortRelief'){
  const origin=before.units.find(u=>u.id===action.unit&&u.owner===player)?.tile;
  const fort=after.map.tiles[origin]?.fort;
  if(fort&&after.units.some(u=>u.id===action.targetUnit&&u.tile===origin)){
   const wait=fort.reliefUntilTurn?`${fort.reliefUntilTurn-after.turn} 回合`:`${Math.ceil(fort.reliefUntilTime-after.realtime.time)} 秒`;
   return {message:'换防完成 · 堡垒冷却 '+wait,tone:'confirm'};
  }
 }
 if(action.type==='route'){
  const u=after.units.find(v=>v.id===action.unit&&v.owner===player);
  if(u?.tile===action.tile)return {message:'大军已抵预定行军之地',tone:'confirm'};
  if(u?.moveOrder?.destination===action.tile)return {message:'行军路线已画押，余程将于回合初自动续进。',tone:'confirm'};
  return {message:markMarchStop(before,after,player,u?.tile)?.text||'前路受阻，暂且驻跸以待改道。',tone:'decline'};
 }
 if(action.type==='produce'&&action.queue)return {message:`已列入工坊队列：${name}`,tone:'confirm'};
 if(action.type==='joinDisasterRelief')return {message:action.choice==='join'?'已发赈济车队赴灾区驰援':'已辞谢此番救灾号召',tone:'confirm'};
 if(action.type==='donateDisasterRelief')return {message:`已拨银 ${action.amount} 金币助赈`,tone:'confirm'};
 if(action.type==='dequeue')return {message:'已自生产队列撤下',tone:'confirm'};
 if(['research','civic'].includes(action.type)){const cat=action.type==='research'?TECHS:CIVICS,me=after.players.find(p=>p.id===player),current=me?.[action.type],queue=me?.[action.type==='research'?'researchQueue':'civicQueue'];if(current&&current!==action.item&&queue?.length)return {message:`研究路线：${cat[action.item]?.name||action.item}（共 ${queue.length+1} 项），先研${cat[current]?.name||current}`,tone:'confirm'};}
 if(['acceptCourt','rejectCourt'].includes(action.type))return {message:action.type==='acceptCourt'?'国书已用印生效':'已将对方国书退回',tone:'confirm'};
 const messages={produce:`已起造／征召：${name}`,research:`展卷研读：${TECHS[action.item]?.name||name}`,civic:`立议颁行：${CIVICS[action.item]?.name||name}`,buy:`已出资采买：${name}`,purchase:`已出资采买：${name}`,buyTile:'已辟土并入疆界',setCityWorkTile:'市民分配已更新',setCityWorkFocus:'已调整市民偏好',recover:'驻防至痊愈',liberateCity:'城门重开，已归还原主',faithPurchase:`奉召请出：${name}`,recruitFaith:`奉召请出：${name}`,trainSpy:'密使已受印待遣',found:'新筑城郭，立定社稷',denounce:'诏告四方，公开谴责',formalWar:'战书既下，依礼出师',surpriseWar:'烽烟骤起，奇袭兴兵',fortify:'全军就地结营固守',alert:'哨探四出，进入警戒',sleep:'暂且歇甲待命',explore:'轻骑出发，自动勘图',wake:'击鼓唤醒，整装听令',skip:'本回合按兵不动',improve:'工役已落成设施',harvestResource:'已收获资源',removeImprovement:'已拆除改良设施',chop:'林木已清理',plantForest:'已完成人工植林',clearMarsh:'沼泽已清除，食物入城',repair:'设施已修缮复原',buildDepot:'前线补给站已建成',buildRailroad:'铁轨贯通原野',buildTunnel:'穿山石道已贯通',upgrade:`换装精械${UNITS[action.item]?'：'+UNITS[action.item].name:''}`,cancelRoute:'已收回连续行军令',move:'部队已依令进驻',swap:'两军换防就位',mergeCorps:'大军合编为军团／军队',attack:'已奉令接战',cityAttack:'城防炮火轰鸣压制',rebase:'战机已转场驻泊',link:'护卫与随行已成编队',unlink:'编队已拆散分头行事'};
 return {message:messages[action.type]||'政令已施行',tone:'confirm'};
}

export function markCommandPending(button){
 if(!button?.isConnected)return ()=>{};
 const disabled=button.disabled;button.disabled=true;button.setAttribute('aria-busy','true');button.classList.add('command-pending');
 return success=>{if(!button.isConnected)return;button.disabled=disabled;button.removeAttribute('aria-busy');button.classList.remove('command-pending');if(success){button.classList.add('command-confirmed');setTimeout(()=>button.classList.remove('command-confirmed'),550);}};
}
