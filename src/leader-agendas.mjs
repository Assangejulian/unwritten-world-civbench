// Diplomatic preferences use public standings, bilateral records and the
// judging leader's own observations. Never return the evidence behind a verdict.
import {UNITS,WONDERS,RESOURCES,civilizationEra,isWater,nationalEffects,unitRoleClass,developedLuxury} from './rules.mjs';
import {unitDetected} from './movement-rules.mjs';
import {scoreBreakdown} from './geopolitics.mjs';
import {baseItem} from './unique-content.mjs';
import {effectiveSupplies} from './peace-terms.mjs';
import {random} from './world.mjs';

const now=g=>g.realtime?.time??g.turn*20;
const met=(a,b)=>a.id!==b.id&&a.met?.includes(b.id);
const embassy=r=>!!(r?.delegation||r?.embassy);
const either=(r,a,b)=>r.from===a&&r.to===b||r.from===b&&r.to===a;
const ongoing=(g,d)=>d.status==='active'&&(d.endsAt??Infinity)>now(g);
function connects(g,r,a,b){
  if(r.owner!==a.id&&r.owner!==b.id)return false;
  const destination=r.destinationOwner??g.cities.find(c=>c.id===r.to)?.owner;
  return destination===(r.owner===a.id?b.id:a.id);
}

export function diplomaticAccess(g,viewer,other){
  const accessSources=[];
  const add=(label,value=1)=>accessSources.push({label,value});
  if(met(viewer,other)){
    const r=viewer.relations[other.id],time=now(g);
    add('相遇');
    if(viewer.techs.includes('printing'))add('印刷术');
    if(r?.status!=='war'){
      if(r?.embassy)add('大使馆',2);
      else if(r?.delegation)add('使团');
      if(r?.status==='alliance')add('同盟');
      if(g.routes?.some(t=>connects(g,t,viewer,other)))add('商路');
    }
    if(g.espionage?.agents?.some(s=>s.owner===viewer.id&&(
      s.status==='mission'&&s.targetOwner===other.id&&s.mission!=='counterspy'||
      s.listeningOwner===other.id&&s.listeningUntil>time)))add('间谍');
    if(g.cyber?.effects?.some(e=>e.kind==='sigint'&&e.owner===viewer.id&&e.target===other.id&&e.until>time))add('信号情报');
    const bonus=nationalEffects(viewer,time).intelligenceBonus||0;
    if(bonus>0)add('情报加成',bonus);
  }
  return {accessLevel:Math.min(4,accessSources.reduce((s,x)=>s+x.value,0)),accessSources};
}

function rule(id,name,likesText,dislikesText,up,down,judge,voice){
  return {id,name,likesText,dislikesText,voice,
    eval(g,p,o,context=agendaContext(g)){
      const [like,dislike]=judge(context.pair(p,o));
      const delta=dislike?-down:like?up:0;
      return {delta,status:delta<0?'disliked':delta>0?'liked':'neutral',reason:dislike||like||'暂未触发'};
    }};
}

// Each test returns a short public explanation, never a hidden unit count,
// another nation's name, or a precise location. Objections take precedence.
export const HISTORICAL_AGENDAS=Object.fromEntries([
  rule('qin','六合丰碑','不与秦争造奇观','奇观数量追平或超过秦',8,12,
    f=>[f.b.wonders<f.a.wonders&&'奇观少于秦',f.b.wonders>0&&f.b.wonders>=f.a.wonders&&'竞造奇观'],
    ['山河之间，尚有朕立碑之地。','天下丰碑，难道都要刻上你的名字？']),
  rule('han-wudi','凿空西域','和平通商','陈兵边境或劫掠汉朝商路',10,12,
    f=>[f.peace&&f.trade&&'商路畅通',f.plunder?'劫掠商路':f.pressure&&'边境陈兵'],
    ['道路既通，百货可至。','朕的使者带着丝帛，却遇见了刀兵。']),
  rule('taizong','天可汗仪','互派使团，守信睦邻','屡行突袭或积怨深重',10,12,
    f=>[f.peace&&f.grief<30&&embassy(f.r)&&embassy(f.rev)&&'互派使团',
      f.grief>=45?'积怨深重':f.surprises>=2&&'屡次突袭'],
    ['使节相望，四海可安。','失信于邻邦，何以服天下？']),
  rule('wu-zetian','铜匦明察','以使团或商路公开往来','间谍渗透被查获或网络攻击被溯源',8,14,
    f=>[f.peace&&(f.trade||embassy(f.rev)||embassy(f.r))&&'公开往来',f.exposed&&'敌对行动暴露'],
    ['明堂自有接待贵使的座席。','铜匦中的密报，朕已亲自看过。']),
  rule('sejong','训民格致','科技产出位居前列','科技长期落后却大举用兵',10,10,
    f=>[f.high('science')&&'科技领先',f.scienceLag>=3&&f.units.count>=Math.max(3,f.b.cities*2)&&'轻学重武'],
    ['愿两国的学者共观天象。','兵器再多，也不能代替学问。']),
  rule('tokugawa','锁国安澜','远离幕府边境，尊重本土信仰','近境筑城、传教或施加忠诚压力',8,12,
    f=>[!f.edges&&f.peace&&!f.pressure&&'相安无事',f.converted?'异教传入':f.close||f.r.loyaltyPressure>0?'近境施压':false],
    ['各守其境，正合我意。','幕府的宁静容不得这番侵扰。']),
  rule('alexander','短命英雄','正与第三国交战','长久远离战场',10,8,
    f=>[f.wars.some(o=>o.id!==f.p.id)&&'征战他国',f.tranquil&&'久未出征'],
    ['终于有人愿意与我共赴战场！','你的剑在鞘里生锈了吗？']),
  rule('caesar','高卢铁鹰','积极扩张且军力强盛','城池稀少且军力薄弱',10,10,
    f=>[(f.expanding||f.occupation)&&f.ratio>=1&&'开疆拓土',f.b.cities<=2&&f.ratio<.5&&'城少兵弱'],
    ['你的军团正在书写自己的战记。','几座孤城，能抵挡几支军团？']),
  rule('augustus','罗马和平','城邑繁荣、建设完备且国境安宁','疆域狭小却频繁发动突袭',10,10,
    f=>[f.high('cities')&&f.b.buildings>=f.b.cities*2&&!f.wars.length&&'盛世安邦',
      f.b.cities<=2&&f.surprises&&'边小好战'],
    ['我在你们的市集中看到了和平的果实。','先把城里的道路修好，再谈远征吧。']),
  rule('pericles','提洛同盟','尊重城邦和雅典的宗主权','争夺宗主权或攻打城邦',10,14,
    f=>[f.states.known&&f.peace&&'尊重城邦',f.states.hostile?'攻打城邦':f.states.rival&&'争夺宗主权'],
    ['诸城愿与你共商大事。','自由的城邦岂是任人争夺的战利品？']),
  rule('cyrus','御道枭雄','敢于突袭，并与波斯通商','长期避战又拒绝往来',10,8,
    f=>[f.surprises&&f.trade&&'果决通商',f.tranquil&&(!f.trade||f.denounced)&&'闭关避战'],
    ['你的决断比驿骑更快。','御道尽头，竟只有一扇紧闭的门。']),
  rule('darius','二十行省','商业兴旺、商路繁忙且国库充盈','国库入不敷出或劫掠商路',10,10,
    f=>[f.land.market&&f.trade&&f.b.gold>=100&&f.b.income>0&&'商贸兴盛',f.plunder?'劫掠商路':f.b.income<0&&f.b.gold<50&&'国库拮据'],
    ['我的总督愿向你请教理财之道。','行省的账册可不会掩饰亏空。']),
  rule('cleopatra','尼罗艳后','军力超过埃及','军备孱弱',10,10,
    f=>[f.ratio>=1.15&&'兵强马壮',f.ratio<.65&&'军备薄弱'],
    ['尼罗河畔欢迎强大的盟友。','我看见了你的旗帜，你的军队呢？']),
  rule('hatshepsut','蓬特香航','建立商路或交易奢侈品','拒绝贸易，敌视埃及或抢建奇观',10,10,
    f=>[f.trade||f.luxury?'互通有无':false,!f.trade&&!f.luxury&&(!f.peace||f.denounced||f.b.wonders>f.a.wonders)&&'商贸受阻'],
    ['让香料与乳香装满归航的船。','商船空载而归，殊为可惜。']),
  rule('ramesses','卡纳克神碑','盛世文化繁荣，和平往来','黑暗时代仍在边境陈兵',10,12,
    f=>[f.peace&&['golden','heroic'].includes(f.o.age?.tier)&&f.high('culture')&&'盛世文华',
      f.o.age?.tier==='dark'&&f.pressure&&'衰世陈兵'],
    ['你的盛世值得刻在神庙长廊上。','黑暗中的刀兵，照不亮你的国度。']),
  rule('ashoka','法轮止戈','长期和平、安民且善待城邦','侵略他国、占城或制造深重积怨',12,14,
    f=>[f.tranquil&&f.happy&&!f.states.hostile&&'安民止戈',f.aggressor||f.occupation?'侵略占城':f.grief>=40&&'积怨深重'],
    ['百姓安居，胜过千次征服。','我曾见过你这条路的尽头，那里只有哀哭。']),
  rule('chandragupta','政事方略','与远方国家为友','领土直接接壤',8,12,
    f=>[!f.edges&&f.peace&&'远方友邦',f.edges&&'领土接壤'],
    ['山川相隔，恰是两国友好的根基。','两国的疆界，已经靠得太近了。']),
  rule('saladin','信义圣城','尊重共同信仰或和平共处','向圣城传播异教或攻打同教邦国',10,14,
    f=>[f.sameFaith||f.peace&&f.b.faith>=100?'尊重信仰':false,
      f.converted?'异教传入':f.holyWar&&'攻打同教邦国'],
    ['愿信义护佑两国的朝圣者。','你让圣城的信徒不得安宁。']),
  rule('suleiman','帝国敕令','城市忠诚，边境安定','忠诚动摇或引发边境争端',8,12,
    f=>[f.loyalty>=80&&f.peace&&'国境安定',f.loyalty!=null&&f.loyalty<50?'忠诚动摇':f.pressure||f.states.rival?'边境争端':false],
    ['治国有方，堪为邻邦。','你的争端已传到我的宫廷。']),
  rule('genghis','铁骑天穹','倚重步兵与弓手','骑兵数量追平或超过蒙古',8,14,
    f=>[f.units.foot>f.units.horse&&'倚重步兵',f.units.horse>0&&f.units.horse>=f.own.horse&&'骑兵争锋'],
    ['让你的步兵守城，草原留给我。','我听见了另一支骑军的蹄声。']),
  rule('mansa-musa','黄金商队','收入居前且乐于交易','国库增长落后',10,10,
    f=>[f.high('income')&&(f.trade||f.luxury)&&'金贸兴旺',f.low('income')&&'收入落后'],
    ['愿两国的商队在绿洲相逢。','商路上怎么听不见你的驼铃？']),
  rule('shaka','牛角阵魄','善用军团与精锐步兵','具备编组能力却仍兵力分散',10,10,
    f=>[f.units.formations&&f.units.foot&&'军团精锐',f.b.era>=4&&f.units.count>=2&&!f.units.formations&&f.ratio<.8&&'军阵散乱'],
    ['你的军阵有了牛角的锋芒。','散兵游勇，怎挡得住我军的合围？']),
  rule('elizabeth','日不落帆','经海路与英格兰通商','大举造舰争夺制海权',10,12,
    f=>[f.seaTrade&&'海路通商',f.units.fleet>=2&&f.units.navy>=f.own.navy&&'海权争锋'],
    ['港口已为你的商船备好泊位。','我在海平线上看见了太多你的战旗。']),
  rule('peter','西化之窗','科技或文化领先俄罗斯','科技和文化双双落后',10,10,
    f=>[f.b.tech>f.a.tech||f.b.civics>f.a.civics?'学术领先':false,
      f.b.tech<f.a.tech&&f.b.civics<f.a.civics&&'学术落后'],
    ['愿我的使团从你们的学堂满载而归。','向世界打开一扇窗吧。']),
  rule('pachacuti','云端梯田','少占山地与丘陵','大举在山地圈地建城',8,12,
    f=>[f.land.tiles>=5&&f.land.hills/f.land.tiles<.2&&'平原定居',
      f.land.hills>=4&&f.land.hills/f.land.tiles>=.4&&'争夺山地'],
    ['群山之下，愿你耕耘丰饶的平原。','你把界碑立到了云端。'])
].map(a=>[a.id,a]));

export const HIDDEN_AGENDAS=[
  rule('patrons','伟人仰慕者','让贤于他国','招募的伟人超过本国',6,8,
    f=>[f.b.greatPeople<f.a.greatPeople&&'礼让贤才',f.b.greatPeople>f.a.greatPeople&&'争夺伟人']),
  rule('pioneers','拓荒先锋','疆域辽阔，城市众多','城市稀少',6,6,
    f=>[f.b.cities>=4&&f.high('cities')&&'疆域辽阔',f.b.cities===1&&f.a.cities>=3&&'城市稀少']),
  rule('restraint','藏锋守拙','长期不主动挑起战争','频繁侵略扩张',6,8,
    f=>[f.tranquil&&'长期克制',f.aggressor||f.surprises>=2?'主动侵略':false]),
  rule('luxuries','财阀主义','交易多种奢侈品','拥有多种奢侈品却拒绝交易',6,6,
    f=>[f.luxury&&'奢侈品贸易',!f.luxury&&f.land.luxuries.size>=3&&f.refusal&&'拒绝交易']),
  rule('protector','城邦护卫','派遣使者保护城邦','吞并城邦',6,8,
    f=>[f.states.support&&!f.states.hostile&&'支持城邦',f.states.annexed&&'吞并城邦']),
  rule('culture','文化灯塔','文化繁荣、艺术兴盛','文化产出落后',6,6,
    f=>[f.high('culture')&&'文化繁荣',f.low('culture')&&'文化落后']),
  rule('industry','工业狂热','兴建工业区、发展制造业','只有农田，没有工业',6,6,
    f=>[f.land.industry>=2&&'工业兴旺',f.b.era>=4&&!f.land.industry&&f.land.farms>=3&&'工业落后']),
  rule('network','暗影情报网','外交渠道广泛或善用间谍','长期闭关自守',6,6,
    f=>[f.exposed||f.r.embassy||f.trade&&f.r.delegation?'情报往来':false,
      f.tranquil&&!f.trade&&!embassy(f.r)&&!embassy(f.rev)&&'外交封闭']),
  rule('deterrence','核威慑论','现代起，尊重展现过核威慑力的国家','缺少可信核威慑却挑衅',6,8,
    f=>[f.a.era>=5&&f.r.nuclearWitness&&'展示核威慑',f.a.era>=5&&!f.r.nuclearWitness&&f.pressure&&'冒险挑衅']),
  rule('conservation','生态守望者','工业时代起，保护自然景观','大量开采化石燃料，破坏生态',6,8,
    f=>[f.a.era>=4&&f.land.preserve&&f.land.fuel===0&&'保护生态',
      f.a.era>=4&&f.land.fuel>=3&&'倚重化石燃料']),
  rule('monuments','万邦博览','兴建世界奇观','进入中世纪仍没有奇观',6,6,
    f=>[f.b.wonders>=2&&'奇观林立',f.b.era>=2&&f.b.wonders===0&&'缺少奇观']),
  rule('watchful','严守国门','长期和平，互设外交使团','间谍行动被查获',6,8,
    f=>[f.tranquil&&embassy(f.r)&&embassy(f.rev)&&!f.exposed&&'互派使团',f.exposed&&'侦获渗透'])
];

const conflicts={
  qin:['monuments'],'han-wudi':['watchful'],alexander:['restraint'],cyrus:['restraint'],caesar:['restraint','pioneers'],augustus:['pioneers'],
  pericles:['protector'],ashoka:['restraint','protector'],tokugawa:['network'],chandragupta:['pioneers'],
  hatshepsut:['luxuries'],darius:['luxuries'],'mansa-musa':['luxuries'],ramesses:['culture'],
  'wu-zetian':['network','watchful'],pachacuti:['conservation']
};
// Derive without advancing the simulation RNG or requiring a save migration.
export function hiddenAgenda(g,p){
  // Keep the old seed-to-agenda mapping for campaigns in progress.
  const legacy=g.settings?.agendaRules!==2;
  const pool=HIDDEN_AGENDAS.filter((a,i)=>(!legacy||i<10)&&!conflicts[p.leaderKey]?.includes(a.id));
  return pool[Math.floor(random(g.seed+':court:'+p.id+':'+p.leaderKey)()*pool.length)];
}

const side=(g,p,o)=>{
  const r=p.relations[o.id],s=o.relations[p.id],t=now(g);
  if(r.status==='war'||r.status==='alliance')return r.status;
  if(r.friendUntil>t||s.friendUntil>t)return 'friendship';
  if(r.denouncedUntil>t||s.denouncedUntil>t)return 'denounced';
  return 'peace';
};
const group=(map,id,fn)=>{if(!map.has(id))map.set(id,fn());return map.get(id);};
const emptyUnits=()=>({count:0,power:0,foot:0,horse:0,navy:0,fleet:0,formations:0});
const emptyLand=()=>({tiles:0,hills:0,market:0,industry:0,farms:0,preserve:0,fuel:0,luxuries:new Set()});

// Bounded by one pass per observer per economic period. No full-map scans
// in the render path, and never enumerate an opponent's unobserved military.
function observed(g,p){
  const seen=new Set(p.visible),armies=new Map(),lands=new Map();
  for(const u of g.units){
    const s=UNITS[u.type];
    if(!s||s.civilian||u.hp<=0||u.owner<0||u.owner!==p.id&&(!seen.has(u.tile)||!unitDetected(g,u,p.id)))continue;
    const army=group(armies,u.owner,emptyUnits),kind=unitRoleClass(u.type);
    const power=Math.max(s.strength||0,s.ranged||0)*u.hp/(s.maxHp||100);
    army.count++;army.power+=power;
    if(kind==='melee'||kind==='ranged')army.foot++;
    if(s.class==='cavalry')army.horse++;
    if(kind==='naval'){army.fleet++;army.navy+=power;}
    if(u.formation)army.formations++;
  }
  const land=id=>group(lands,id,emptyLand);
  let mapped=false;
  return {armies,seen,land(id){
    if(!mapped){
      for(const t of Object.values(p.knownTiles||{})){
        if(t.owner==null||t.owner<0||t.owner===p.id)continue;
        const a=land(t.owner);
        if(developedLuxury(t))a.luxuries.add(t.resource);
        if(isWater(t))continue;
        a.tiles++;
        if(t.hill||t.terrain==='mountain')a.hills++;
        if(t.pillaged)continue;
        const district=t.district?.item&&baseItem(t.district.item);
        if(district==='commercial')a.market++;
        if(district==='industrial')a.industry++;
        if(district==='preserve'||t.improvement==='nationalpark')a.preserve++;
        if(t.improvement==='farm')a.farms++;
        const spec=RESOURCES[t.resource];
        if(!spec||!t.improvement||spec.tech&&!p.techs.includes(spec.tech))continue;
        if(['coal','oil'].includes(t.resource))a.fuel++;
      }
      mapped=true;
    }
    return land(id);
  }};
}

function knownStates(g,p,o){
  const facts={};
  for(const s of g.cityStates?.states||[]){
    if(!s.met?.includes(p.id)||!s.met?.includes(o.id))continue;
    facts.known=true;
    if(s.capturedBy===o.id)facts.annexed=true;
    if(s.capturedBy===o.id||s.wars?.includes(o.id))facts.hostile=true;
    if(s.envoys?.[o.id]>0)facts.support=true;
    if(s.envoys?.[p.id]>0&&s.envoys?.[o.id]>=3&&s.envoys[o.id]>=s.envoys[p.id])facts.rival=true;
  }
  return facts;
}

// Only rank countries known to both parties. Gold and faith holdings are
// public in the exchange catalogue. Track changes rather than hidden budgets.
export function agendaContext(g,ctx={}){
  const totals=new Map(),views=new Map();
  // A signed contract with no goods left to deliver does not count as trade.
  // Resolve deliveries once per context, and only for relevant contracts.
  let luxuryDeals;
  function luxuryTrade(p,o){
    if(!luxuryDeals){
      luxuryDeals=new Set();
      if(g.court?.deals?.some(d=>ongoing(g,d)&&d.resources?.some(x=>RESOURCES[x.key]?.category==='luxury'))){
        effectiveSupplies(g,null,{luxuryDeals});
      }
    }
    for(const d of luxuryDeals)if(either(d,p.id,o.id))return true;
    return false;
  }
  function summary(p){
    return group(totals,p.id,()=>{
      const y=ctx.yields?.(p)||{};
      const counts=Object.fromEntries(scoreBreakdown(g,p).parts.map(x=>[x.key,x.count]));
      return {...counts,tech:p.techs.length,era:civilizationEra(p),gold:Math.floor(p.gold),faith:Math.floor(p.faith),
        income:p.agendaLedger?.income,science:y.science,culture:y.culture};
    });
  }
  return {pair(p,o){
    const a=summary(p),b=summary(o),r=p.relations[o.id],rev=o.relations[p.id];
    const intel=group(views,p.id,()=>observed(g,p)),own=intel.armies.get(p.id)||emptyUnits(),units=intel.armies.get(o.id)||emptyUnits();
    const known=g.players.filter(q=>q.alive&&(q===p||q===o||met(p,q)&&met(o,q)));
    const rank=(key,high)=>{
      const values=known.map(q=>summary(q)[key]).filter(Number.isFinite);
      if(values.length<2||!Number.isFinite(b[key])||Math.min(...values)===Math.max(...values))return false;
      return values.filter(n=>high?n>b[key]:n<b[key]).length<Math.ceil(values.length/3);
    };
    const wars=known.filter(q=>q!==o&&o.relations[q.id]?.status==='war');
    const rec=p.attitudes?.[o.id]?.agenda;
    const routes=(g.routes||[]).filter(t=>connects(g,t,p,o));
    const rivals=g.cities.filter(c=>c.owner===o.id&&intel.seen.has(c.tile));
    const since=rec?.turn===g.turn?0:1;
    const calm=wars.length?0:(rec?.calm||0)+since;
    const scienceLag=rank('science',false)?(rec?.scienceLag||0)+since:0;
    return {p,o,a,b,r,rev,calm,scienceLag,own,units,wars,peace:r.status!=='war',grief:r.grievances||0,
      high:key=>rank(key,true),low:key=>rank(key,false),
      get land(){return intel.land(o.id);},
      get states(){return knownStates(g,p,o);},
      ratio:units.count?units.power/Math.max(1,own.power):NaN,
      pressure:r.militaryPressure>=6,close:r.cityProximity>=6,edges:r.sharedEdges>0,
      plunder:r.plunderedTurn>=g.turn-12,denounced:rev.denouncedUntil>now(g),
      exposed:r.intrusionTurn>=g.turn-12||g.espionage?.agents?.some(s=>s.owner===o.id&&s.status==='captured'&&s.captor===p.id),
      trade:routes.length>0,
      get seaTrade(){return routes.some(t=>t.path?.some(id=>isWater(g.map.tiles[id])));},
      get luxury(){return luxuryTrade(p,o);},
      get refusal(){return g.court?.offers?.some(d=>d.from===p.id&&d.to===o.id&&d.kind==='tradeDeal'&&d.status==='rejected');},
      tranquil:calm>=10,aggressor:wars.some(q=>o.relations[q.id].aggressor===o.id),
      surprises:known.filter(q=>q!==o&&o.relations[q.id]?.surpriseTurn>=g.turn-20).length,
      occupation:rivals.some(c=>c.originalOwner!=null&&c.originalOwner!==o.id&&c.occupation>0),
      expanding:b.cities>(rec?.cities??b.cities)||rec?.expansionTurn>=g.turn-7,
      converted:g.cities.some(c=>c.owner===p.id&&c.religion===o.id),
      happy:rivals.length&&rivals.every(c=>c.loyalty>=80&&c.population>=3),
      sameFaith:!!p.religion&&rivals.some(c=>c.religion===p.id),
      holyWar:!!p.religion&&wars.some(q=>q!==p&&g.cities.some(c=>c.owner===q.id&&intel.seen.has(c.tile)&&c.religion===p.id)),
      loyalty:rivals.length?rivals.reduce((n,c)=>n+c.loyalty,0)/rivals.length:null};
  }};
}

export function prepareAgendaTurn(g,ctx){
  for(const p of g.players){
    const last=p.agendaLedger;
    if(!p.alive||last?.turn===g.turn)continue;
    const gold=Math.floor(p.gold);
    p.agendaLedger={turn:g.turn,gold,...(last?.turn===g.turn-1?{income:gold-last.gold}:{})};
  }
  return agendaContext(g,ctx);
}

export function evaluateAgendas(g,p,o,context){
  const fixed=HISTORICAL_AGENDAS[p.leaderKey];
  if(!fixed||!met(p,o))return null;
  const facts=(context||agendaContext(g)).pair(p,o);
  const pair={pair:()=>facts};
  const historical=fixed.eval(g,p,o,pair),hidden=hiddenAgenda(g,p).eval(g,p,o,pair);
  const old=p.attitudes?.[o.id]?.agenda,changed=old?.historical.status!==historical.status;
  const announced=changed&&historical.delta&&(old?.quoteTurn??-Infinity)<=g.turn-6;
  const expansionTurn=facts.b.cities>(old?.cities??facts.b.cities)?g.turn:old?.expansionTurn;
  return {turn:g.turn,historical,hidden,calm:facts.calm,scienceLag:facts.scienceLag,cities:facts.b.cities,
    ...(expansionTurn!=null?{expansionTurn}:{}),
    ...(announced?{quoteTurn:g.turn,quoteStatus:historical.status}:old?.quoteTurn!=null?{quoteTurn:old.quoteTurn,quoteStatus:old.quoteStatus}:{})};
}

export function publicModifiers(rec,unlocked,secret){
  const mods=(rec?.mods||[]).map(({key,label,value})=>({
    label:key==='hiddenAgenda'?(unlocked&&secret?'隐藏议程「'+secret.name+'」':'未公开的偏好'):label,value}));
  const remainder=Math.round(((rec?.opinion||0)-mods.reduce((s,m)=>s+m.value,0))*100)/100;
  if(remainder)mods.push({label:Math.abs(rec.opinion)===100?'态度上限':'其他影响',value:remainder});
  return mods;
}

function describe(rule,verdict){
  if(!rule)return null;
  const {id,name,likesText,dislikesText}=rule;
  return {id,name,likesText,dislikesText,...(verdict||{status:'neutral',delta:0,reason:''})};
}

// Render only settled judgments. Visibility, treaty status and access credentials
// are live, and changing seats or losing access never reuses a prior projection.
// Reveal only shared wonder races and an assessment directed at the viewer.
// Never send a build queue, hidden location or third-party war plan.
function diplomaticSignals(g,viewer,other,level,races){
  if(level<2||viewer===other||!other.alive)return [];
  const signals=[];
  if(level>=3&&!other.manual&&viewer.relations[other.id]?.status==='peace'){
    const intent=other.attitudes?.[viewer.id]?.intent;
    if(intent==='prepare'||intent==='declare')
      signals.push(intent==='declare'?'对我战争风险很高':'可能正对我备战');
  }
  if(races.size)for(const c of g.cities){
    if(c.owner!==other.id||!races.has(c.production?.item))continue;
    const work=c.production;
    const stage=level===4&&work.cost>0?['开工','在建','过半','接近完工'][Math.min(3,Math.floor(4*work.progress/work.cost))]:'';
    signals.push('竞建'+WONDERS[work.item].name+(stage?' · '+stage:''));
  }
  return signals;
}
export function leaderAgendaViews(g,view,players){
  const viewer=g.players[view],out={};
  if(!viewer)return out;
  const races=new Set(g.cities.filter(c=>c.owner===view&&WONDERS[c.production?.item]).map(c=>c.production.item));
  for(const other of players){
    const self=viewer===other;
    if(!self&&!met(viewer,other))continue;
    const fixed=HISTORICAL_AGENDAS[other.leaderKey];
    const rec=self?null:other.attitudes?.[view],info=rec?.agenda;
    const access=diplomaticAccess(g,viewer,other),unlocked=!self&&fixed&&access.accessLevel>=2;
    const secret=unlocked?hiddenAgenda(g,other):null;
    const relations=players.filter(t=>t!==viewer&&t!==other&&t.alive&&met(other,t)&&met(viewer,t))
      .map(t=>({player:t.id,status:side(g,other,t)}));
    const quote=info?.quoteTurn!=null&&g.turn-info.quoteTurn<5&&info.quoteStatus===info.historical.status?
      fixed?.voice[info.quoteStatus==='liked'?0:1]:'';
    const signals=diplomaticSignals(g,viewer,other,access.accessLevel,races);
    out[other.id]={...(signals.length?{signals}:{}),historical:describe(fixed,info?.historical),hidden:describe(secret,info?.hidden),...access,
      relations,mods:publicModifiers(rec,unlocked,secret),total:rec?.opinion||0,quote:quote||''};
  }
  return out;
}
