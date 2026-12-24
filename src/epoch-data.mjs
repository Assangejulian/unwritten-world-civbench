// 纪元律典 (Epoch Codex) — ruleset 3. Public, dependency-free data and the effect language shared by the
// engine (src/epoch.mjs) and both research/policy interfaces. Every player-facing line is generated from the
// same objects the engine evaluates, so descriptions cannot drift from rules.
//
// Effect spec:
//  city:    [{when, per, every, cap, flat:{yield:n}, mult:{yield:r}, housing, amenities, loyalty, opinion}]
//  unit:    [{when, combat}]
//  national:{key:n}            merged into nationalEffects() (production multipliers, charges, capacities ...)
//  tiles:   [{imp|feature|terrain|resource, river?, flat}]
//  on:      [{event, when?, k?, reward, cd?, max?, every?}]   bounded triggered rewards (event 'period' = each period)
//  combo:   {with:[cards], spec}  (policy cards only: active while every listed card is also slotted)
export const EPOCH_RULES_VERSION=3;
export const YIELD_NAMES={food:'食物',production:'生产力',gold:'金币',science:'科技',culture:'文化',faith:'信仰',tourism:'旅游'};
export const CITY_WHEN={
 capital:'首都',coast:'沿海城市',river:'沿河城市',hill:'丘陵城市',peace:'和平时期',war:'战争时期',religion:'信奉本国宗教的城市',
 occupied:'占领中的城市',settled:'未被占领的城市',loyal:'忠诚 ≥ 75 的城市',unrest:'忠诚 < 50 的城市',frontier:'边境城市（4 格内有外国城市）',
 core:'首都 6 格内的城市',remote:'距首都 9 格以上的城市',big:'人口 ≥ 10 的城市',small:'人口 ≤ 6 的城市',wonder:'拥有奇观的城市',
 greatWork:'藏有巨作的城市',powered:'拥有发电站的城市',garrison:'有驻军的城市',governor:'有总督驻守的城市',golden:'黄金或英雄时代',dark:'黑暗时代',
 mountain:'与山脉相邻的城市',desert:'沙漠城市',tundra:'冻土或雪原城市',allLoyal:'所有城市忠诚 ≥ 75 时',noAlliance:'没有任何同盟时',
 noForeignRoutes:'没有国外商路时',campusMountain:'学院与山脉相邻的城市',renewable:'洁净供电城市',many:'拥有 4 个以上区域的城市'
};
export const UNIT_WHEN={melee:'近战单位',cavalry:'骑兵',ranged:'远程单位',siege:'攻城单位',naval:'海军',air:'空军',land:'陆地军事单位',
 antiCavalry:'反骑兵单位',recon:'侦察单位',attack:'进攻时',defend:'防守时',home:'在本国领土',foreign:'在外国领土',nearCity:'己方城市 2 格内',
 enemyCity:'敌方城市 2 格内',vsBarbarian:'对蛮族',vsCityState:'对城邦',rough:'丘陵或林地中',open:'开阔地形上',wounded:'生命低于 50% 时',
 veteran:'老兵（等级 ≥ 2）',fortified:'驻守中',vsStronger:'对抗基础战力更强的敌人时',escorted:'相邻有友军时'};
export const PER_NAMES={population:'人口',districts:'座区域',buildings:'座建筑',wonders:'座奇观',greatWorks:'件巨作',routes:'条商路',
 domesticRoutes:'条国内商路',foreignRoutes:'条国外商路',adjMountains:'块相邻山脉',luxuries:'种奢侈资源',met:'个已结识文明',friends:'个友好或同盟文明',
 allies:'个同盟文明',suzerain:'个宗主城邦',wars:'场进行中的战争',cities:'座城市',era:'个时代',greatPeople:'位已激活伟人',compute:'点算力',
 specialists:'名专家',amenities:'点宜居度',naval:'艘海军舰船',aheadCivs:'个科技领先于你的已结识文明',nukes:'枚核弹头',opinion:'点本地舆论',
 'cards:military':'张军事政策卡','cards:economic':'张经济政策卡','cards:diplomatic':'张外交政策卡','cards:wildcard':'张通配政策卡',
 'worked:mine':'块工作中的矿山','worked:farm':'块工作中的农场','worked:pasture':'块工作中的牧场','worked:plantation':'块工作中的种植园',
 'worked:camp':'块工作中的营地','worked:fishery':'块工作中的渔场','worked:quarry':'块工作中的采石场','worked:lumbermill':'块工作中的伐木场',
 'worked:hill':'块工作中的丘陵','worked:forest':'块工作中的树林','worked:jungle':'块工作中的雨林','worked:luxury':'块工作中的奢侈资源',
 'worked:strategic':'块工作中的战略资源','worked:oil':'块工作中的石油','worked:coast':'块工作中的海域'};
const pct=n=>(n>=0?'+':'−')+Math.round(Math.abs(n)*100)+'%',sgn=n=>(n>=0?'+':'−')+Math.abs(Math.round(n*100)/100);
export const NATIONAL_NAMES={
 tilePurchaseDiscount:'购地折扣',
 science:'全国科技',culture:'全国文化',gold:'全国金币',production:'全国生产力',food:'全国食物',faith:'全国信仰',tourism:'全国旅游',
 militaryProduction:'军事单位生产',navalProduction:'海军生产',cavalryProduction:'骑兵生产',builderProduction:'建造者生产',settlerProduction:'开拓者生产',
 wonderProduction:'奇观生产',districtProduction:'区域生产',projectProduction:'城市项目生产',commercialProduction:'商业中心生产',harborProduction:'港口生产',
 earlyMilitaryProduction:'远古与古典陆军生产',wallProduction:'城墙生产',airProduction:'空军生产',spaceProduction:'太空项目生产',
 xpMultiplier:'战斗经验',upgradeDiscount:'单位升级花费降低',chopMultiplier:'砍伐收益',upkeepDiscount:'军饷降低',opinion:'城市舆论辐射',
 opinionResistance:'外国舆论抵抗',tourismBoost:'总旅游业绩倍率',gpRate:'伟人点数',flankingMultiplier:'夹击收益',purchaseDiscount:'金币资助费用降低',patronDiscount:'伟人赞助费用降低'};
const FLAT_NATIONAL={builderCharges:n=>'新建造者使用次数 '+sgn(n),missionaryCharges:n=>'传教士传播次数 '+sgn(n),housing:n=>'每座城市住房 '+sgn(n),
 tradeCapacity:n=>'贸易容量 '+sgn(n),combat:n=>'所有军事单位战斗力 '+sgn(n),navalCombat:n=>'海军战斗力 '+sgn(n),landMove:n=>'陆地军事单位移动 '+sgn(n),
 cavalryMove:n=>'骑兵移动 '+sgn(n),navalMove:n=>'海军移动 '+sgn(n),intelligenceBonus:n=>'对已结识文明的情报等级 '+sgn(n),congressVotes:n=>'世界议会每议题投票 '+sgn(n),
 routeGold:n=>'每条商路金币 '+sgn(n),killGold:n=>'击杀敌军获得 '+n+' 金币（随时代成长）',killScience:n=>'击杀敌军获得 '+n+' 科技（随时代成长）',
 killCulture:n=>'击杀敌军获得 '+n+' 文化（随时代成长）',captureRelief:n=>'占领惩罚缩短 '+n+' 个周期',cyberPower:n=>'网络攻击力 '+sgn(n),cyberDefense:n=>'网络防御力 '+sgn(n),
 compute:n=>'算力 '+sgn(n),opinionRange:n=>'舆论辐射半径 '+sgn(n)+' 格',spyCapacity:n=>'间谍名额 '+sgn(n),cyberCapacity:n=>'网络行动名额 '+sgn(n),
 envoysPerPeriod:n=>'每周期城邦影响力 '+sgn(n),campusAdjacency:n=>'学院相邻加成 ×'+(1+n),barbarianCombat:n=>'对蛮族战斗力 '+sgn(n),
 gpScientist:n=>'每周期大科学家点数 '+sgn(n),gpEngineer:n=>'每周期大工程师点数 '+sgn(n),gpMerchant:n=>'每周期大商人点数 '+sgn(n),gpWriter:n=>'每周期大作家点数 '+sgn(n),
 gpArtist:n=>'每周期大艺术家点数 '+sgn(n),gpMusician:n=>'每周期大音乐家点数 '+sgn(n),gpGeneral:n=>'每周期大统帅点数 '+sgn(n),gpAdmiral:n=>'每周期大海军家点数 '+sgn(n),
 gpProphet:n=>'每周期大预言家点数 '+sgn(n),emissionCut:n=>'发电排放降低 '+Math.round(n*100)+'%',homeHeal:n=>'本国领土内单位每周期额外恢复 '+n+' 生命',
 nukeLoyalty:n=>'储备核弹头时所有城市每周期忠诚 '+sgn(n),districtAdjacency:n=>'所有区域相邻加成 '+sgn(n)};
export const EVENT_NAMES={researchComplete:'完成科技时',civicComplete:'完成市政时',cityFounded:'建立城市时',cityGrown:'城市人口增长时',
 cityCaptured:'占领城市时',kill:'击败敌方军事单位时',wonderBuilt:'建成奇观时',districtBuilt:'建成区域时',buildingBuilt:'建成建筑时',unitTrained:'训练军事单位时',
 greatPerson:'激活伟人时',warDeclared:'主动宣战时',warReceived:'遭到宣战时',peace:'签订和平时',tradeRoute:'建立商路时',eraAdvance:'进入新时代时',
 boost:'触发尤里卡或灵感时',cyberSuccess:'网络行动成功时',cyberDefended:'挫败网络入侵时',naturalWonder:'发现自然奇观时',period:'每个经济周期'};
export const EVENT_WHEN={firstOfEra:'该时代的首项',foreign:'国外',domestic:'国内',newPartner:'与新的贸易伙伴',cavalry:'骑兵',naval:'海军',land:'陆军',
 melee:'近战',siege:'攻城',barbarian:'蛮族',war:'战争期间',peace:'和平期间',big:'人口 ≥ 10 的城市',allLoyal:'所有城市忠诚 ≥ 75',noAlliance:'没有同盟'};
const yields=(o,f=n=>sgn(n))=>Object.entries(o||{}).map(([k,n])=>(YIELD_NAMES[k]||k)+' '+f(n)).join('、');
function whenText(when,table,name){const list=Array.isArray(when)?when:when?[when]:[];return list.map(w=>{const neg=w.startsWith('!'),k=neg?w.slice(1):w;let t=table[k];if(!t&&k.startsWith('b:'))t='有'+name(k.slice(2))+'的城市';if(!t&&k.startsWith('gov:'))t='采用'+name(k.slice(4),'gov')+'时';if(!t&&k.startsWith('policy:'))t='装备'+name(k.slice(7),'policy')+'时';return (neg?'非':'')+(t||k);}).join(' · ');}
function perText(rule){if(!rule.per)return '';const k=rule.per;let label=PER_NAMES[k];if(!label&&k.startsWith('counter:'))label='层「'+(rule.label||k.slice(8))+'」';if(!label&&k.startsWith('unit:'))label='个'+k.slice(5)+'单位';label=label||k;return rule.every>1?'每 '+rule.every+' '+label.replace(/^[个座件条块种位点名场艘张层]/,''):/^[个座件条块种位点名场艘张层]/.test(label)?'每'+label:'每 1 '+label;}
export function rewardText(r,name=k=>k){const out=[];const scale=r.scale==='flat'?'':'（随时代成长）';
 const y=Object.entries(r).filter(([k])=>YIELD_NAMES[k]&&k!=='production');if(y.length)out.push(y.map(([k,n])=>n+' '+YIELD_NAMES[k]).join('、')+scale);
 if(r.production)out.push((r.target==='all'?'所有城市在建项目':'该城在建项目')+' +'+r.production+' 生产'+scale);
 if(r.gp)out.push(Object.entries(r.gp).map(([k,n])=>n+' 点'+({scientist:'大科学家',engineer:'大工程师',merchant:'大商人',writer:'大作家',artist:'大艺术家',musician:'大音乐家',general:'大统帅',admiral:'大海军家',prophet:'大预言家'}[k]||k)).join('、'));
 if(r.heal)out.push((r.healScope==='self'?'该单位':r.healScope==='home'?'本国领土内的军事单位':'所有军事单位')+'恢复 '+r.heal+' 生命');
 if(r.xp)out.push((r.healScope==='self'?'该单位':'新单位')+'获得 '+r.xp+' 经验');
 if(r.loyalty)out.push((r.scope==='all'?'所有城市':'该城')+'忠诚 +'+r.loyalty);
 if(r.eureka)out.push(r.eureka+' 项当前可研科技的尤里卡');if(r.inspiration)out.push(r.inspiration+' 项当前可研市政的灵感');
 if(r.envoys)out.push(r.envoys+' 名城邦使节');if(r.eraScore)out.push(r.eraScore+' 综合时代分（同时计入本期时代分）');if(r.builderCharges)out.push('现有建造者 +'+r.builderCharges+' 次使用');
 if(r.cityPerm)out.push('该城永久 '+yields(r.cityPerm));if(r.cyber)out.push('网络行动立即完成 '+r.cyber+' 周期');
 if(r.counter)out.push(r.counter.set!==undefined?'「'+(r.counter.label||r.counter.key)+'」清零':'「'+(r.counter.label||r.counter.key)+'」+'+(r.counter.add||1)+(r.counter.max?'（上限 '+r.counter.max+'）':''));
 if(r.buff)out.push('「'+r.buff.name+'」'+r.buff.periods+' 周期：'+describeSpec(r.buff.spec,name).join('；'));
 return out.join('，');}
export function describeSpec(spec,name=k=>k){if(!spec)return [];const lines=[];
 for(const rule of spec.city||[]){const head=whenText(rule.when,CITY_WHEN,name),per=perText(rule),parts=[];
  if(rule.flat)parts.push(yields(rule.flat));if(rule.mult)parts.push(yields(rule.mult,pct));if(rule.housing)parts.push('住房 '+sgn(rule.housing));
  if(rule.amenities)parts.push('宜居度 '+sgn(rule.amenities));if(rule.loyalty)parts.push('每周期忠诚 '+sgn(rule.loyalty));if(rule.opinion)parts.push('舆论 '+sgn(rule.opinion));
  lines.push((head||'每座城市')+'：'+(per?per+' ':'')+parts.join('、')+(rule.cap?'（最多 '+rule.cap+' 次）':''));}
 for(const rule of spec.unit||[])lines.push((whenText(rule.when,UNIT_WHEN,name)||'所有军事单位')+'战斗力 '+sgn(rule.combat));
 for(const [k,n]of Object.entries(spec.national||{}))lines.push(FLAT_NATIONAL[k]?FLAT_NATIONAL[k](n):(NATIONAL_NAMES[k]||k)+' '+pct(n));
 for(const t of spec.tiles||[]){const what=t.imp?name(t.imp,'imp'):t.resource?name(t.resource,'res'):t.feature?{forest:'树林',jungle:'雨林',marsh:'沼泽'}[t.feature]||t.feature:t.terrain?{desert:'沙漠',tundra:'冻土',snow:'雪原',coast:'浅海',ocean:'深海',grass:'草原',plains:'平原'}[t.terrain]||t.terrain:t.hill?'丘陵':'地块';lines.push((t.river?'沿河':'')+what+(t.adjacentFarms?'每相邻 '+t.adjacentFarms+' 座本国完好农场：':' ')+yields(t.flat));}
 for(const e of spec.on||[]){const when=[e.when&&(EVENT_WHEN[e.when]||e.when),e.k&&[].concat(e.k).map(k=>name(k)).join('/')].filter(Boolean).join('');const head=e.event==='period'?(e.every>1?'每 '+e.every+' 个经济周期':'每个经济周期')+(e.when?'（'+(EVENT_WHEN[e.when]||CITY_WHEN[e.when]||e.when)+'）':''):(when?(EVENT_NAMES[e.event]||e.event).replace('时','')+'（'+when+'）时':EVENT_NAMES[e.event]||e.event);
  lines.push(head+'：'+rewardText(e.reward,name)+(e.cd?'（冷却 '+e.cd+' 周期）':'')+(e.max?'（最多 '+e.max+' 次）':''));}
 return lines;}
export function describeBoost(b,name=k=>k){if(!b)return '';const n=b.n||1;
 switch(b.c){case 'building':return '拥有 '+n+' 座'+name(b.k);case 'improvement':return b.k?'拥有 '+n+' 处'+name(b.k,'imp'):'拥有 '+n+' 处改良设施';
  case 'resource':return '改良'+(Array.isArray(b.k)?b.k.map(k=>name(k,'res')).join('或'):name(b.k,'res'));case 'seeResource':return '发现'+(Array.isArray(b.k)?b.k.map(k=>name(k,'res')).join('或'):name(b.k,'res'));
  case 'unit':return '拥有 '+n+' 个'+(b.k?name(b.k):({military:'军事单位',naval:'海军单位',cavalry:'骑兵',siege:'攻城单位',ranged:'远程单位',air:'空军单位'}[b.cls]||b.cls));
  case 'cities':return n===1?'建立第一座城市':'拥有 '+n+' 座城市';case 'coastalCities':return n===1?'在沿海建立城市':'建立 '+n+' 座沿海城市';
  case 'population':return '全国人口达到 '+n;case 'cityPop':return '任一城市人口达到 '+n;case 'met':return n===1?'遇见另一文明':'结识 '+n+' 个文明';
  case 'routes':return n===1?'运行一条贸易路线':'同时运行 '+n+' 条贸易路线';case 'foreignRoutes':return '运行 '+n+' 条国外商路';case 'wonders':return n===1?'建造奇观':'拥有 '+n+' 座奇观';
  case 'districts':return '建成 '+n+' 个区域';case 'greatPeople':return '激活 '+n+' 位伟人';case 'greatWorks':return '拥有 '+n+' 件巨作';
  case 'yield':return (YIELD_NAMES[b.k]||b.k)+'每经济周期达到 '+n;case 'gold':return '国库达到 '+n+' 金币';case 'tiles':return '领土内有 '+n+' 块'+({hill:'丘陵',mountain:'山脉',forest:'树林',jungle:'雨林',desert:'沙漠',tundra:'冻土'}[b.k]||b.k);
  case 'campusMountain':return '拥有山脉相邻的学院';case 'friends':return '拥有 '+n+' 个友好或同盟文明';case 'allies':return '缔结 '+n+' 个同盟';
  case 'suzerain':return '成为 '+n+' 个城邦的宗主';case 'compute':return '算力达到 '+n;case 'cyber':return '完成 '+n+' 次网络行动';case 'opinion':return '任一城市舆论达到 '+n;
  case 'spaceStage':return ['','发射人造卫星','完成载人登月','完成外星殖民'][n];case 'nukes':return '储备 '+n+' 枚核弹头';case 'wars':return '同时进行 '+n+' 场战争';
  case 'flag':return {kill:'击败一个单位',cityCaptured:'占领一座城市',religion:'创立宗教',pantheon:'创立万神殿',war:'参与一场战争',peace:'签订和平协议',alliance:'缔结同盟',
   naturalWonder:'发现自然奇观',greatPerson:'激活一位伟人',spy:'招募间谍',cyberAttacked:'遭受网络攻击',governor:'任命总督',barbarian:'击败蛮族',city_state:'结识城邦'}[b.k]||b.k;
  default:return b.text||'';}}

// ---------------------------------------------------------------- technologies
// d = short design note; e = effect spec; b = eureka condition. New keys add the information/AI age.
export const NEW_TECHS={
 internet:{name:'互联网',cost:335,era:7,requires:['computers','radio']},
 cybersecurity:{name:'网络安全',cost:340,era:7,requires:['internet']},
 bigdata:{name:'大数据',cost:345,era:7,requires:['internet','satellites']},
 genetics:{name:'基因工程',cost:340,era:7,requires:['computers','sanitation']},
 machinelearning:{name:'机器学习',cost:355,era:7,requires:['bigdata']},
 ai:{name:'人工智能',cost:375,era:8,requires:['machinelearning','robotics']},
 quantum:{name:'量子计算',cost:385,era:8,requires:['bigdata','lasers']},
 neurotech:{name:'脑机接口',cost:380,era:8,requires:['ai','genetics']},
 smartcity:{name:'智慧城市',cost:370,era:8,requires:['ai','telecommunications']},
 agi:{name:'通用人工智能',cost:430,era:8,requires:['ai','quantum','neurotech']}
};
export const TECH_REQUIRES={telecommunications:['satellites','internet'],futuretech:['nanotech','fusion','telecommunications','agi']};
export const TECH_DESIGN={
 pottery:{d:'陶瓮封谷，安度初年冬春',e:{city:[{when:'small',flat:{food:1}}]},b:{c:'cities',n:1}},
 animal:{d:'牲畜归栏，草原化作牧场',e:{tiles:[{imp:'pasture',flat:{food:1}},{imp:'camp',flat:{production:1}}]},b:{c:'seeResource',k:['cattle','horses','sheep']}},
 mining:{d:'寻脉问石，林木皆成资财',e:{national:{chopMultiplier:.2},tiles:[{imp:'quarry',flat:{gold:1}}]},b:{c:'tiles',k:'hill',n:3}},
 sailing:{d:'木筏近岸试水，工匠可随船踏浪',e:{city:[{when:'coast',flat:{food:1}}]},b:{c:'coastalCities',n:1}},
 writing:{d:'以字传信，异邦闻见入史册',e:{city:[{when:'capital',per:'met',cap:4,flat:{science:1}}]},b:{c:'met',n:1}},
 archery:{d:'弦响城头，箭雨护卫村郭',e:{unit:[{when:['ranged','nearCity'],combat:3}]},b:{c:'flag',k:'kill'}},
 irrigation:{d:'引水入垄，田亩不复望天而收',e:{tiles:[{imp:'farm',river:true,flat:{food:1}},{imp:'plantation',flat:{food:1}}]},b:{c:'improvement',n:2}},
 masonry:{d:'叠石成垣，不朽之基自此而起',e:{national:{wonderProduction:.1},city:[{when:'b:walls',flat:{culture:1}}]},b:{c:'seeResource',k:'stone'}},
 bronze:{d:'铸青铜以卫四野，靖扫游寇',e:{national:{barbarianCombat:4}},b:{c:'unit',cls:'military',n:3}},
 astrology:{d:'仰观星汉与群山，祈问天命',e:{city:[{flat:{faith:1}},{when:'mountain',flat:{faith:1}}],on:[{event:'naturalWonder',reward:{faith:20}}]},b:{c:'tiles',k:'mountain',n:2}},
 wheel:{d:'轮毂初转，负重行远从此省力',e:{city:[{flat:{production:1}}],unit:[{when:['cavalry','open'],combat:1}]},b:{c:'improvement',k:'mine',n:1}},
 currency:{d:'奇珍换贝铸币，货殖自有衡准',e:{city:[{when:'capital',per:'luxuries',cap:5,flat:{gold:1}}]},b:{c:'routes',n:1}},
 horseback:{d:'长鞍既备，铁骑千里赴战',e:{unit:[{when:['cavalry','attack'],combat:2}]},b:{c:'resource',k:'horses'}},
 ironwork:{d:'锻铁成锋，披甲步卒列阵而出',e:{unit:[{when:['melee','attack'],combat:2}],tiles:[{resource:'iron',flat:{production:1}}]},b:{c:'resource',k:'iron'}},
 engineering:{d:'架桥筑堰，工役不再畏江河险阻',e:{national:{districtProduction:.1}},b:{c:'building',k:'walls'}},
 celestial:{d:'牵星观潮，港湾与浅海再无迷途',e:{city:[{when:'b:harbor',flat:{science:2}}]},b:{c:'coastalCities',n:2}},
 mathematics:{d:'规矩方圆既立，城区规划井然',e:{city:[{flat:{science:1}},{when:'many',flat:{science:2}}]},b:{c:'districts',n:3}},
 construction:{d:'合抱栋梁，广厦与千秋奇观同行',e:{city:[{housing:1},{when:'big',housing:1}],on:[{event:'wonderBuilt',reward:{culture:15}}]},b:{c:'building',k:'granary',n:2}},
 shipbuilding:{d:'铺龙骨、下海坞，陆军亦随帆渡海',e:{city:[{when:'coast',flat:{gold:2}}],national:{navalProduction:.15}},b:{c:'unit',cls:'naval',n:2}},
 education:{d:'讲学与学派',e:{city:[{when:'b:university',per:'population',every:4,cap:4,flat:{science:1}}]},b:{c:'building',k:'campus',n:2}},
 apprenticeship:{d:'学徒与匠作',e:{tiles:[{imp:'mine',flat:{production:1}}]},b:{c:'improvement',k:'mine',n:3}},
 machinery:{d:'齿轮、弩机与伐木',e:{unit:[{when:['ranged','defend'],combat:2}],tiles:[{imp:'lumbermill',flat:{production:1}}]},b:{c:'unit',k:'archer',n:3}},
 stirrups:{d:'马镫与冲锋',e:{unit:[{when:['cavalry','attack','open'],combat:3}]},b:{c:'unit',k:'horseman',n:2}},
 militarytactics:{d:'阵型与侧翼',e:{unit:[{combat:2},{when:'antiCavalry',combat:2}],national:{flankingMultiplier:.25}},b:{c:'unit',cls:'military',n:6}},
 buttress:{d:'飞扶壁与高塔',e:{city:[{housing:1}],national:{wonderProduction:.1}},b:{c:'wonders',n:1}},
 castles:{d:'城堡与戍守',e:{unit:[{combat:2},{when:['defend','nearCity'],combat:2}]},b:{c:'building',k:'walls',n:2}},
 printing:{d:'活字与公共知识',e:{national:{tourismBoost:.25},city:[{when:'b:library',flat:{culture:1}}],on:[{event:'greatPerson',reward:{culture:20}}]},b:{c:'building',k:'university',n:2}},
 gunpowder:{d:'火器守城',e:{unit:[{when:['defend','nearCity'],combat:2}]},b:{c:'building',k:'workshop'}},
 astronomy:{d:'望远镜与天文台',e:{city:[{when:'b:campus',flat:{science:2}},{when:'campusMountain',flat:{science:1}}]},b:{c:'campusMountain'}},
 cartography:{d:'远洋航行：舰船与已登船单位可以进入大洋',e:{city:[{flat:{gold:1}},{when:'coast',flat:{gold:1}}],national:{navalMove:1}},b:{c:'building',k:'harbor',n:2}},
 banking:{d:'信贷与汇票',e:{city:[{when:'b:commercial',per:'population',every:3,cap:5,flat:{gold:1}}]},b:{c:'gold',n:300}},
 massproduction:{d:'分工与标准件',e:{city:[{flat:{production:1}},{when:'b:industrial',flat:{production:1}}],national:{builderProduction:.25}},b:{c:'building',k:'workshop',n:2}},
 siege:{d:'射石炮与棱堡',e:{unit:[{when:['siege','attack'],combat:3}],national:{wallProduction:.25}},b:{c:'unit',k:'trebuchet',n:2}},
 metalcasting:{d:'铸造与矿冶',e:{city:[{flat:{production:1}},{per:'worked:mine',cap:3,flat:{production:1}}]},b:{c:'improvement',k:'mine',n:5}},
 industrial:{d:'工厂制度',e:{city:[{when:'b:industrial',flat:{production:2}},{when:'b:factory',mult:{production:.1}}]},b:{c:'building',k:'workshop',n:2}},
 ballistics:{d:'弹道与野战炮',e:{unit:[{when:'siege',combat:2},{when:['ranged','attack'],combat:2}]},b:{c:'unit',k:'crossbow',n:2}},
 steam:{d:'蒸汽船与铁路',e:{national:{routeGold:2,navalMove:1}},b:{c:'building',k:'harbor'}},
 scientifictheory:{d:'实验方法',e:{city:[{flat:{science:1}},{when:'b:university',flat:{science:2}}],on:[{event:'researchComplete',when:'firstOfEra',reward:{science:30}}]},b:{c:'building',k:'university',n:3}},
 militaryscience:{d:'参谋与军校',e:{unit:[{combat:2},{when:'cavalry',combat:2}],national:{xpMultiplier:.15}},b:{c:'unit',k:'knight',n:2}},
 sanitation:{d:'下水道与公共卫生',e:{city:[{housing:2},{when:'big',flat:{food:3}}]},b:{c:'cityPop',n:12}},
 rifling:{d:'线膛枪',e:{unit:[{when:['land','defend'],combat:2}]},b:{c:'unit',k:'musket',n:3}},
 economics:{d:'市场与股份公司',e:{city:[{flat:{gold:2}},{when:'b:bank',flat:{gold:3}}],national:{tradeCapacity:1}},b:{c:'building',k:'bank',n:2}},
 electricity:{d:'电气化',e:{city:[{flat:{science:1}},{when:'powered',mult:{science:.1,production:.05}}]},b:{c:'building',k:'factory',n:2}},
 combustion:{d:'内燃机与石油',e:{unit:[{when:['land','open','attack'],combat:2}]},b:{c:'unit',k:'cannon'}},
 flight:{d:'航空与全球旅行',e:{national:{tourismBoost:1}},b:{c:'wonders',n:2}},
 steel:{d:'钢铁与摩天楼',e:{city:[{flat:{production:2}},{when:'b:factory',flat:{production:2}}]},b:{c:'building',k:'coalplant'}},
 refining:{d:'炼油工业',e:{city:[{flat:{production:1}},{per:'worked:oil',cap:2,flat:{production:3,gold:1}}]},b:{c:'resource',k:'oil'}},
 radio:{d:'广播把声音送到每个家庭',e:{city:[{flat:{culture:1}},{when:'b:broadcast',flat:{culture:4}}],national:{opinion:.25}},b:{c:'yield',k:'culture',n:40}},
 rocketry:{d:'火箭与航天',e:{national:{spaceProduction:.1}},b:{c:'building',k:'lab'}},
 atomic:{d:'原子与核能',e:{city:[{when:'b:nuclear',flat:{science:3}}]},b:{c:'building',k:'lab',n:3}},
 computers:{d:'可编程计算机',e:{national:{science:.1,tourismBoost:.5,compute:2,cyberPower:2},city:[{when:'b:lab',mult:{science:.1}}]},b:{c:'yield',k:'science',n:120}},
 advflight:{d:'喷气时代',e:{city:[{flat:{production:1}},{when:'b:airport',flat:{science:3,production:3}}]},b:{c:'unit',cls:'air',n:2}},
 combinedarms:{d:'诸兵种合成',e:{unit:[{combat:3},{when:'escorted',combat:1}]},b:{c:'unit',cls:'military',n:14}},
 advballistics:{d:'精确火控',e:{unit:[{combat:3},{when:'siege',combat:2}]},b:{c:'unit',k:'artillery',n:2}},
 nuclearfission:{d:'裂变与核电',e:{city:[{flat:{production:2}},{when:'powered',flat:{production:3}}]},b:{c:'building',k:'nuclear',n:1}},
 satellites:{d:'卫星与轨道观测',e:{city:[{flat:{science:2}},{when:'b:spaceport',flat:{science:5}}],national:{intelligenceBonus:1}},b:{c:'building',k:'spaceport'}},
 composites:{d:'复合装甲',e:{unit:[{when:['land','defend'],combat:2}]},b:{c:'unit',k:'tank',n:3}},
 telecommunications:{d:'全球通信网',e:{city:[{flat:{science:2}},{when:'b:broadcast',flat:{culture:3}}],national:{opinionRange:1}},b:{c:'building',k:'broadcast',n:2}},
 lasers:{d:'激光与定向能',e:{unit:[{combat:4}]},b:{c:'building',k:'nuclear',n:2}},
 robotics:{d:'工业机器人',e:{city:[{flat:{production:2}},{when:'b:factory',flat:{production:3}}]},b:{c:'building',k:'factory',n:5}},
 guidance:{d:'精确制导',e:{unit:[{when:'air',combat:3},{when:['naval','attack'],combat:2}]},b:{c:'spaceStage',n:1}},
 nanotech:{d:'纳米制造',e:{city:[{when:'b:spaceport',mult:{production:.25}}]},b:{c:'spaceStage',n:2}},
 fusion:{d:'可控核聚变',e:{city:[{flat:{production:3,science:2}},{when:'powered',flat:{production:3}}]},b:{c:'building',k:'nuclear',n:4}},
 futuretech:{d:'群星之外，仍是未写就的下一页',e:{city:[{flat:{science:5,production:3}}]},b:{c:'compute',n:60}},
 internet:{d:'万维网把每座城市连在一起',e:{city:[{per:'population',every:5,cap:4,flat:{science:1,culture:1}}],national:{opinion:.25,cyberPower:2,compute:2}},b:{c:'building',k:'broadcast',n:3}},
 cybersecurity:{d:'防火墙与密码学',e:{national:{cyberDefense:5}},b:{c:'flag',k:'cyberAttacked'}},
 bigdata:{d:'数据成为新的石油',e:{national:{compute:4},city:[{when:'b:commercial',mult:{gold:.1}}]},b:{c:'cyber',n:2}},
 genetics:{d:'基因编辑与粮食革命',e:{city:[{flat:{food:2},housing:1}],on:[{event:'cityGrown',when:'big',reward:{science:10},cd:1}]},b:{c:'population',n:120}},
 machinelearning:{d:'从数据中学习',e:{city:[{per:'compute',every:4,cap:20,mult:{science:.01}}],national:{cyberPower:2}},b:{c:'compute',n:12}},
 ai:{d:'人工智能接管繁琐的决策',e:{city:[{per:'compute',every:3,cap:25,mult:{production:.01,gold:.01}}],national:{cyberPower:4,cyberCapacity:1}},b:{c:'building',k:'datacenter',n:2}},
 quantum:{d:'量子霸权',e:{national:{compute:10,cyberPower:4,cyberDefense:4},on:[{event:'researchComplete',reward:{science:25},cd:2}]},b:{c:'compute',n:30}},
 neurotech:{d:'人脑与机器直接对话',e:{city:[{amenities:1},{per:'specialists',cap:6,flat:{science:1,culture:1}}],national:{xpMultiplier:.3}},b:{c:'greatPeople',n:12}},
 smartcity:{d:'传感器城市',e:{city:[{when:'big',flat:{production:3,gold:3}},{housing:2}]},b:{c:'cityPop',n:20}},
 agi:{d:'通用智能：最后的发明？',e:{national:{science:.15,production:.1},city:[{per:'compute',every:5,cap:20,mult:{culture:.01}}],on:[{event:'researchComplete',reward:{eureka:1,scale:'flat'},cd:3}]},b:{c:'compute',n:45}}
};

// ---------------------------------------------------------------- civics
export const NEW_CIVICS={
 infosociety:{name:'信息社会',cost:315,era:7,requires:['media','coldwar']},
 opensource:{name:'开源运动',cost:320,era:7,requires:['infosociety']},
 digitalsovereignty:{name:'网络主权',cost:325,era:7,requires:['infosociety','rapiddeployment']},
 attention:{name:'注意力经济',cost:330,era:7,requires:['socialmedia','professional']},
 climateaccord:{name:'气候协定',cost:330,era:7,requires:['environmentalism']},
 algorithmic:{name:'算法治理',cost:360,era:8,requires:['opensource','digitalsovereignty']},
 ubi:{name:'全民基本收入',cost:355,era:8,requires:['attention','suffrage']},
 posthuman:{name:'后人类伦理',cost:370,era:8,requires:['algorithmic','climateaccord']}
};
export const CIVIC_REQUIRES={futurecivic:['nearfuture','environmentalism','rapiddeployment','posthuman']};
export const CIVIC_DESIGN={
 code:{d:'悬法象魏，邦国之纲纪初成',e:{city:[{when:'capital',flat:{production:1,culture:1}}]},b:{c:'cities',n:1}},
 craftsmanship:{d:'巧匠切磋，器物始见精工',e:{national:{builderProduction:.1}},b:{c:'improvement',n:3}},
 trade:{d:'驼铃贯野，市集四方互通',e:{on:[{event:'tradeRoute',reward:{gold:10}}]},b:{c:'met',n:1}},
 mysticism:{d:'焚香望祭，万灵庇佑初民',e:{city:[{when:'b:holy',flat:{culture:1}}]},b:{c:'flag',k:'pantheon'}},
 empire:{d:'画疆置驿，远城亦向京畿',e:{national:{settlerProduction:.1},city:[{when:'core',loyalty:1}]},b:{c:'population',n:6}},
 militarytradition:{d:'凯歌传唱，武功化为邦国记忆',e:{unit:[{combat:1}],national:{killCulture:4}},b:{c:'unit',cls:'military',n:4}},
 workforce:{d:'征集民力，千百锹镢共筑新邦',e:{city:[{flat:{production:1}}]},b:{c:'improvement',n:6}},
 state:{d:'立官授爵，王廷自此有常度',e:{city:[{when:'capital',flat:{gold:3}}]},b:{c:'met',n:3}},
 drama:{d:'丝竹悲欢，在看台间传颂史诗',e:{on:[{event:'wonderBuilt',reward:{culture:15}}]},b:{c:'wonders',n:1}},
 games:{d:'角抵赛马，举城共庆丰年',e:{city:[{flat:{culture:1}},{when:'b:entertainment',amenities:1}]},b:{c:'cityPop',n:6}},
 defensive:{d:'高筑壁垒，待敌师老兵疲',e:{unit:[{combat:1},{when:['defend','home'],combat:2}]},b:{c:'flag',k:'war'}},
 recordedhistory:{d:'秉笔直书，令往哲功业不湮没',e:{city:[{flat:{science:1,culture:1}}],on:[{event:'greatPerson',reward:{culture:10}}]},b:{c:'districts',n:2}},
 training:{d:'寒暑操阵，新卒始识号令',e:{national:{xpMultiplier:.1}},b:{c:'building',k:'barracks'}},
 theology:{d:'教义与经院',e:{city:[{when:'religion',flat:{faith:1}}]},b:{c:'flag',k:'religion'}},
 feudalism:{d:'封土与庄园',e:{tiles:[{imp:'farm',adjacentFarms:2,flat:{food:1}}]},b:{c:'improvement',k:'farm',n:6}},
 civilservice:{d:'科举与文官',e:{city:[{when:'big',flat:{culture:1,science:1}}]},b:{c:'cityPop',n:10}},
 navaltradition:{d:'海军传统',e:{city:[{when:'coast',flat:{gold:2}}],unit:[{when:'naval',combat:2}]},b:{c:'unit',cls:'naval',n:3}},
 mercenaries:{d:'佣兵与契约',e:{unit:[{combat:2}],national:{upgradeDiscount:.2}},b:{c:'unit',cls:'military',n:8}},
 guilds:{d:'行会与商帮',e:{city:[{flat:{production:1,gold:1}},{when:'b:industrial',flat:{production:1}}]},b:{c:'building',k:'market',n:2}},
 exploration:{d:'大航海',e:{national:{navalMove:1},on:[{event:'naturalWonder',reward:{science:20,culture:20}}]},b:{c:'building',k:'harbor',n:2}},
 humanism:{d:'人文主义',e:{city:[{when:'greatWork',flat:{culture:2}}]},b:{c:'building',k:'amphitheater',n:2}},
 monarchy:{d:'世袭与宫廷',e:{city:[{when:'b:walls',housing:1}]},b:{c:'building',k:'walls',n:3}},
 divine:{d:'君权神授',e:{city:[{when:['capital','religion'],flat:{faith:3}}]},b:{c:'building',k:'temple',n:1}},
 reform:{d:'宗教改革',e:{city:[{flat:{faith:2}},{when:'religion',flat:{faith:1}}]},b:{c:'yield',k:'faith',n:30}},
 diplomacy:{d:'常驻使节',e:{city:[{flat:{culture:1}},{per:'friends',cap:3,flat:{culture:1}}]},b:{c:'friends',n:1}},
 enlightenment:{d:'启蒙与百科全书',e:{city:[{flat:{science:1}},{per:'greatWorks',cap:3,flat:{science:1}}]},b:{c:'greatWorks',n:2}},
 nationalism:{d:'民族国家',e:{unit:[{combat:3},{when:'home',combat:2}]},b:{c:'unit',cls:'military',n:7}},
 economy:{d:'政治经济学',e:{city:[{when:'b:commercial',mult:{gold:.1}}]},b:{c:'yield',k:'gold',n:50}},
 opera:{d:'歌剧院与芭蕾',e:{city:[{flat:{culture:1}},{when:'b:theater',flat:{culture:2}}]},b:{c:'building',k:'museum',n:2}},
 colonialism:{d:'海外贸易站',e:{city:[{flat:{gold:1}},{when:'remote',flat:{gold:3,production:1}}]},b:{c:'cities',n:8}},
 urbanization:{d:'城市化',e:{city:[{housing:2}]},b:{c:'population',n:60}},
 engineeringcorps:{d:'工兵与市政工程',e:{city:[{flat:{production:2}},{when:'many',flat:{production:1}}]},b:{c:'districts',n:10}},
 naturalhistory:{d:'馆藏与田野考古',e:{city:[{when:'b:museum',flat:{culture:1}}]},b:{c:'building',k:'museum'}},
 conservation:{d:'国家公园运动',e:{city:[{flat:{culture:1}},{when:'b:nationalpark',flat:{culture:3}}],tiles:[{feature:'forest',flat:{culture:1}}]},b:{c:'tiles',k:'forest',n:8}},
 ideology:{d:'主义之争',e:{national:{spyCapacity:1},on:[{event:'warReceived',reward:{loyalty:10,scope:'all',scale:'flat'}}]},b:{c:'building',k:'factory',n:2}},
 media:{d:'大众传媒',e:{national:{culture:.15,tourismBoost:.25,opinion:.5,opinionRange:1}},b:{c:'yield',k:'culture',n:40}},
 mobilization:{d:'全国动员',e:{unit:[{combat:3}],national:{militaryProduction:.1}},b:{c:'unit',cls:'military',n:12}},
 suffrage:{d:'万民投票，民意化为市政基石',e:{city:[{flat:{culture:2}},{when:'loyal',amenities:1}]},b:{c:'cityPop',n:15}},
 classstruggle:{d:'工人运动',e:{city:[{flat:{production:2}},{when:'b:factory',flat:{production:2}}]},b:{c:'building',k:'factory',n:3}},
 totalitarian:{d:'国家机器',e:{unit:[{combat:3}],national:{opinionResistance:.25}},b:{c:'wars',n:2}},
 coldwar:{d:'两极对峙',e:{city:[{flat:{science:2,culture:2}}],national:{spyCapacity:1}},b:{c:'nukes',n:1}},
 professional:{d:'职业联赛',e:{city:[{flat:{culture:2}},{when:'b:stadium',amenities:2}]},b:{c:'building',k:'entertainment',n:3}},
 rapiddeployment:{d:'快速反应部队',e:{unit:[{combat:3}],national:{airProduction:.15}},b:{c:'unit',cls:'air',n:3}},
 globalization:{d:'全球化',e:{national:{routeGold:4,tradeCapacity:1}},b:{c:'routes',n:4}},
 socialmedia:{d:'社交媒体',e:{city:[{flat:{culture:3}},{per:'population',every:5,cap:3,flat:{culture:1}}],national:{opinion:.5}},b:{c:'opinion',n:20}},
 environmentalism:{d:'环境保护',e:{city:[{flat:{food:2,culture:2}},{when:'renewable',flat:{production:2}}]},b:{c:'building',k:'nationalpark',n:1}},
 nearfuture:{d:'算力参与治理，盛世亦需人心安定',e:{city:[{when:'loyal',flat:{science:2,culture:2}}]},b:{c:'compute',n:20}},
 futurecivic:{d:'万邦之制，终究指向尚未抵达的明天',e:{city:[{flat:{culture:5,science:3}}]},b:{c:'greatPeople',n:20}},
 infosociety:{d:'信息即权力',e:{national:{opinion:.25,cyberDefense:2},city:[{when:'b:broadcast',flat:{science:3}}]},b:{c:'building',k:'broadcast',n:2}},
 opensource:{d:'代码与知识自由流动',e:{city:[{per:'met',every:2,cap:4,flat:{science:1}}],on:[{event:'researchComplete',reward:{culture:15},cd:1}]},b:{c:'met',n:6}},
 digitalsovereignty:{d:'国家网络边界',e:{national:{cyberDefense:4,opinionResistance:.3}},b:{c:'flag',k:'cyberAttacked'}},
 attention:{d:'流量即财富',e:{city:[{per:'opinion',every:4,cap:6,flat:{gold:1,tourism:1}}]},b:{c:'opinion',n:30}},
 climateaccord:{d:'巴黎之后',e:{national:{emissionCut:.5,congressVotes:1},city:[{when:'renewable',flat:{culture:2}}]},b:{c:'building',k:'solarplant',n:1}},
 algorithmic:{d:'算法替代科层',e:{national:{compute:4,production:.05},city:[{when:'governor',flat:{science:3,gold:3}}]},b:{c:'compute',n:25}},
 ubi:{d:'每个人都有一份',e:{city:[{amenities:1},{flat:{food:1}}],national:{gold:-.05}},b:{c:'population',n:250}},
 posthuman:{d:'人的定义被改写',e:{city:[{flat:{science:2,culture:2}}],national:{xpMultiplier:.25}},b:{c:'greatPeople',n:16}}
};
export const CIVIC_EXTRA_TEXT={trade:['建立真实贸易路线；商人以路线系统管理。'],civilservice:['可以提议双边同盟，须由对方同意。'],diplomacy:['开启战略间谍名册，获得 1 个间谍名额；派遣任务与反间谍。'],
 futurecivic:['首次完成获得 1 点外交胜利积分。'],empire:['此后外国单位需要开放边界、联盟或战争通行。'],state:['解锁三种政府。'],nearfuture:['解锁数字民主与合成政体。'],
 algorithmic:['解锁技术官僚政体。'],ideology:['解锁民主、共产主义、法西斯政府。'],monarchy:['解锁君主政体。'],divine:['解锁神权政体。'],exploration:['解锁商人共和国。']};
export const TECH_EXTRA_TEXT={futuretech:['首次完成获得 1 点外交胜利积分。','巨型战斗机甲解锁远程火炮：射程 3 格。','巨型战斗机甲解锁动力跳跃：跨越两格内障碍，消耗 2 移动力。'],
 mining:['建造者可砍伐森林，向附近城市投入生产力。'],bronze:['建造者可清理雨林。'],sailing:['建造者可登船渡海。'],shipbuilding:['所有陆地单位可登船渡海；坦克、重炮等重型装备另需蒸汽动力。'],cartography:['舰船与登船单位可进入深海。'],engineering:['过河不再额外消耗移动力。'],
 celestial:['沿海岸线与浅海的航路从此清晰可辨；深海远航仍待制图学解锁。'],printing:['改善外交能见度；文化改良设施开始产生旅游。'],steam:['重型地面装备获得蒸汽运输能力。'],computers:['改善外交能见度；解锁网络行动：数据窃取、金融攻击、主动防御。'],
 telecommunications:['改善外交能见度。'],flight:['有文化的改良设施产生旅游。'],satellites:['完成实际卫星发射后，攻击无人机基础射程提升至 24。'],radio:['解锁网络行动：信号截获。'],
 internet:['解锁网络行动：舆论操纵、电网瘫痪。'],machinelearning:['解锁网络行动：指挥链干扰。']};

// ---------------------------------------------------------------- policy cards
// Old saves may hold retired keys; restore maps them here (null = dropped).
export const RETIRED_POLICIES={};
export const POLICY_DESIGN={
 // military
 discipline:{name:'纪律',civic:'code',type:'military',e:{national:{barbarianCombat:6},on:[{event:'kill',when:'barbarian',reward:{culture:8}}]}},
 agoge:{name:'斯巴达训练',civic:'craftsmanship',type:'military',e:{national:{earlyMilitaryProduction:.4}}},
 maneuver:{name:'机动战',civic:'militarytradition',type:'military',e:{national:{cavalryProduction:.4},unit:[{when:['cavalry','attack'],combat:2}]}},
 conscription:{name:'征兵',civic:'state',type:'military',e:{national:{upkeepDiscount:.5},city:[{when:'b:barracks',flat:{culture:-1}}]},note:'军饷减半，但军营城市因征丁减少文化。'},
 bastions:{name:'边境防卫',civic:'defensive',type:'military',e:{unit:[{when:['defend','home'],combat:4}],city:[{when:['frontier','b:walls'],loyalty:2}]}},
 limes:{name:'长城戍边',civic:'defensive',type:'military',e:{national:{wallProduction:1},city:[{when:'frontier',flat:{culture:1}}]}},
 standingarmy:{name:'常备军',civic:'training',type:'military',e:{national:{militaryProduction:.2},city:[{flat:{gold:-1}}]},combo:{with:['conscription'],e:{unit:[{combat:2}]},name:'职业军队'}},
 chivalry:{name:'骑士精神',civic:'divine',type:'military',e:{unit:[{when:['cavalry','attack'],combat:3}],on:[{event:'kill',when:'cavalry',reward:{heal:10,healScope:'self',scale:'flat'}}]}},
 privateering:{name:'私掠许可',civic:'mercenaries',type:'military',e:{on:[{event:'kill',when:'naval',reward:{gold:20}}],unit:[{when:['naval','foreign'],combat:3}]}},
 grandarmy:{name:'民族动员',civic:'nationalism',type:'military',e:{national:{militaryProduction:.35,culture:-.05}}},
 levee:{name:'全民皆兵',civic:'nationalism',type:'military',e:{on:[{event:'warReceived',reward:{heal:30,scale:'flat',buff:{name:'保卫家园',periods:6,spec:{unit:[{when:'home',combat:5}]}}}}]}},
 logistics:{name:'军事后勤',civic:'mobilization',type:'military',e:{national:{homeHeal:5,militaryProduction:.1}},combo:{with:['grandarmy'],e:{national:{xpMultiplier:.25}},name:'总动员'}},
 totalwar:{name:'总体战',civic:'totalitarian',type:'military',e:{unit:[{combat:3}],national:{militaryProduction:.3,culture:-.1},city:[{amenities:-1}]}},
 deterrence:{name:'核威慑',civic:'coldwar',type:'military',e:{national:{nukeLoyalty:1},unit:[{when:['defend','home'],combat:3}]}},
 specialforces:{name:'特种作战',civic:'rapiddeployment',type:'military',e:{unit:[{when:['land','foreign','attack'],combat:4}],national:{xpMultiplier:.2}}},
 activedefense:{name:'主动防御',civic:'digitalsovereignty',type:'military',e:{national:{cyberDefense:6},on:[{event:'cyberDefended',reward:{science:20}}]}},
 cyberbrigade:{name:'网络战旅',civic:'infosociety',type:'military',e:{national:{cyberPower:5,cyberCapacity:1}}},
 dronedoctrine:{name:'无人化战争',civic:'algorithmic',type:'military',e:{unit:[{when:'air',combat:4}],national:{airProduction:.4}}},
 // economic
 urban:{name:'城市规划',civic:'code',type:'economic',e:{city:[{flat:{production:1}},{when:'capital',flat:{production:2}}]}},
 godking:{name:'神王',civic:'code',type:'economic',e:{city:[{when:'capital',flat:{faith:2,gold:1}}]}},
 agriculture:{name:'农业',civic:'craftsmanship',type:'economic',e:{city:[{per:'worked:farm',cap:3,flat:{food:1}}]}},
 craftsmen:{name:'工匠',civic:'craftsmanship',type:'economic',e:{national:{builderProduction:.5,chopMultiplier:.25}}},
 caravans:{name:'商旅',civic:'trade',type:'economic',e:{national:{routeGold:3}},combo:{with:['embassies'],e:{city:[{per:'foreignRoutes',cap:3,flat:{science:1}}]},name:'丝路使团'}},
 landSurveyors:{name:'土地测量员',civic:'empire',type:'economic',e:{national:{tilePurchaseDiscount:.2}}},
 colonization:{name:'殖民',civic:'empire',type:'economic',e:{national:{settlerProduction:.5},city:[{when:'small',flat:{food:1}}]}},
 revelation:{name:'神谕',civic:'mysticism',type:'economic',e:{city:[{flat:{faith:1}},{when:'b:holy',flat:{faith:2}}]}},
 natural:{name:'自然哲学',civic:'state',type:'economic',e:{national:{campusAdjacency:1}}},
 serfdom:{name:'农奴制',civic:'feudalism',type:'economic',e:{national:{builderCharges:2},city:[{when:'big',amenities:-1}]}},
 specialists:{name:'专家',civic:'civilservice',type:'economic',e:{city:[{per:'districts',cap:4,flat:{science:1,culture:1}}]}},
 apprentices:{name:'学徒制度',civic:'guilds',type:'economic',e:{city:[{when:'b:industrial',flat:{production:2}},{when:'b:workshop',mult:{production:.05}}]}},
 tithe:{name:'什一税',civic:'theology',type:'economic',e:{city:[{per:'population',every:4,cap:3,flat:{faith:1}},{when:'religion',flat:{gold:1}}]}},
 triangular:{name:'三角贸易',civic:'exploration',type:'economic',e:{city:[{per:'foreignRoutes',cap:4,flat:{gold:2,faith:1}}]}},
 capitalism:{name:'资本主义',civic:'economy',type:'economic',e:{national:{gold:.2},city:[{when:'b:bank',flat:{gold:3}},{when:'small',amenities:-1}]},combo:{with:['ecommerce'],e:{national:{gold:.1}},name:'平台资本'}},
 heritage:{name:'文化遗产',civic:'humanism',type:'economic',e:{national:{tourismBoost:.4},city:[{when:'greatWork',flat:{culture:2}}]},combo:{with:['broadcasts'],e:{national:{tourism:.15}},name:'文化名片'}},
 publiceducation:{name:'公共教育',civic:'enlightenment',type:'economic',e:{city:[{flat:{science:1}},{when:'b:university',flat:{science:4}}]},combo:{with:['rationalism'],e:{national:{science:.05}},name:'科学共和国'}},
 rationalism:{name:'理性主义',civic:'ideology',type:'economic',e:{national:{science:.15},city:[{when:'big',mult:{science:.1}}]}},
 colonialoffice:{name:'殖民事务部',civic:'colonialism',type:'economic',e:{city:[{when:'remote',flat:{production:2,gold:2}},{when:'remote',loyalty:-1}]}},
 publicworks:{name:'公共工程',civic:'engineeringcorps',type:'economic',e:{city:[{flat:{production:2}}],national:{districtProduction:.2}},combo:{with:['urban'],e:{city:[{housing:1}]},name:'新城运动'}},
 fiveyearplan:{name:'五年计划',civic:'classstruggle',type:'economic',e:{city:[{when:'b:industrial',mult:{production:.15}}],national:{gold:-.1,districtProduction:.15}}},
 collectivization:{name:'集体化',civic:'classstruggle',type:'economic',e:{tiles:[{imp:'farm',flat:{food:1}}],national:{culture:-.05}}},
 broadcasts:{name:'公共广播',civic:'media',type:'economic',e:{city:[{flat:{culture:2}},{when:'b:broadcast',flat:{culture:3}}],national:{opinion:.2}}},
 welfare:{name:'社会福利',civic:'suffrage',type:'economic',e:{city:[{flat:{food:2,gold:-2}},{when:'big',amenities:1}]},combo:{with:['ubibasic'],e:{city:[{loyalty:2}]},name:'福利国家'}},
 internationaltrade:{name:'国际贸易',civic:'globalization',type:'economic',e:{city:[{flat:{gold:3}},{per:'foreignRoutes',cap:3,flat:{gold:2}}]}},
 ecommerce:{name:'电子商务',civic:'infosociety',type:'economic',e:{national:{routeGold:2,compute:2},city:[{when:'b:commercial',mult:{gold:.15}}]}},
 gigeconomy:{name:'零工经济',civic:'attention',type:'economic',e:{city:[{per:'population',every:3,cap:5,flat:{gold:1}},{when:'big',amenities:-1}]}},
 carbontax:{name:'碳税',civic:'climateaccord',type:'economic',e:{national:{emissionCut:.5},city:[{when:'renewable',flat:{gold:3}},{when:'powered',flat:{gold:-1}}]}},
 ubibasic:{name:'基本收入',civic:'ubi',type:'economic',e:{city:[{amenities:2,flat:{gold:-3}},{loyalty:2}]}},
 automation:{name:'无人工厂',civic:'algorithmic',type:'economic',e:{city:[{when:'b:factory',mult:{production:.2}},{per:'compute',every:5,cap:10,flat:{production:1}}]}},
 // diplomatic
 embassies:{name:'使馆网络',civic:'trade',type:'diplomatic',e:{city:[{when:'capital',per:'met',cap:6,flat:{culture:1}}]}},
 diplomaticleague:{name:'外交联盟',civic:'state',type:'diplomatic',e:{national:{congressVotes:1,envoysPerPeriod:1}}},
 charismatic:{name:'魅力领袖',civic:'civilservice',type:'diplomatic',e:{national:{envoysPerPeriod:2},on:[{event:'peace',reward:{culture:25}}]}},
 mediation:{name:'常设调停',civic:'diplomacy',type:'diplomatic',e:{city:[{when:'peace',flat:{culture:2,faith:1}}],on:[{event:'peace',reward:{culture:40}}]}},
 propaganda:{name:'宣传部',civic:'nationalism',type:'diplomatic',e:{national:{opinion:.3,opinionResistance:.3}},combo:{with:['broadcasts'],e:{national:{opinion:.2}},name:'舆论统一'}},
 culturalexchange:{name:'文化交流',civic:'humanism',type:'diplomatic',e:{city:[{per:'foreignRoutes',cap:3,flat:{culture:2}}],national:{tourism:.1}}},
 nonaligned:{name:'不结盟运动',civic:'coldwar',type:'diplomatic',e:{city:[{when:'noAlliance',flat:{science:2,culture:2}}],national:{congressVotes:1}}},
 collectiveaction:{name:'集体行动',civic:'globalization',type:'diplomatic',e:{national:{congressVotes:1},city:[{per:'allies',cap:3,flat:{gold:1,science:1}}]}},
 softpower:{name:'软实力',civic:'attention',type:'diplomatic',e:{national:{opinion:.5,tourism:.15}}},
 datasovereignty:{name:'数据主权',civic:'digitalsovereignty',type:'diplomatic',e:{national:{cyberDefense:4,opinionResistance:.4}}},
 greendiplomacy:{name:'绿色外交',civic:'climateaccord',type:'diplomatic',e:{national:{congressVotes:1},city:[{when:'renewable',loyalty:2,flat:{culture:1}}]}},
 // wildcard
 publicresearch:{name:'学术自由',civic:'recordedhistory',type:'wildcard',e:{city:[{flat:{science:2}}]}},
 inspiration:{name:'缪斯之惠',civic:'drama',type:'wildcard',e:{national:{gpWriter:2,gpArtist:2,gpMusician:1}}},
 meritocracy:{name:'选贤任能',civic:'civilservice',type:'wildcard',e:{city:[{per:'districts',cap:4,flat:{culture:1}}],national:{gpScientist:1,gpEngineer:1}}},
 patronage:{name:'文艺赞助',civic:'humanism',type:'wildcard',e:{national:{patronDiscount:.3}}},
 thinktank:{name:'智库',civic:'enlightenment',type:'wildcard',e:{city:[{per:'specialists',cap:4,flat:{science:1}}],national:{gpScientist:2}}},
 alignment:{name:'AI 对齐委员会',civic:'algorithmic',type:'wildcard',e:{national:{compute:6},city:[{per:'compute',every:6,cap:10,mult:{science:.01,culture:.01}}]}},
 transhumanism:{name:'超人类主义',civic:'posthuman',type:'wildcard',e:{city:[{amenities:2}],national:{xpMultiplier:.5,science:.05}}}
};
// ---------------------------------------------------------------- governments
// s = [military, economic, diplomatic, wildcard] slots; legacy unlocks permanently after p periods in office.
export const GOVERNMENT_DESIGN={
 chiefdom:{name:'酋邦',s:[1,1,0,0],e:{national:{barbarianCombat:3}},legacy:{p:10,name:'部落记忆',e:{city:[{when:'capital',flat:{production:1,culture:1}}]}}},
 republic:{name:'古典共和',civic:'state',s:[0,2,1,1],e:{national:{culture:.1},city:[{amenities:1}],on:[{event:'greatPerson',reward:{culture:20}}]},legacy:{p:15,name:'公民美德',e:{city:[{per:'districts',cap:3,flat:{culture:1}}]}}},
 oligarchy:{name:'寡头政体',civic:'state',s:[2,1,0,1],e:{unit:[{combat:3},{when:'melee',combat:2}]},legacy:{p:15,name:'精兵传统',e:{unit:[{when:'melee',combat:2}]}}},
 autocracy:{name:'独裁政体',civic:'state',s:[1,1,1,1],e:{national:{production:.1,wonderProduction:.15},city:[{when:'capital',flat:{production:2,gold:2,culture:2}}]},legacy:{p:15,name:'敕令',e:{national:{wonderProduction:.1}}}},
 merchant:{name:'商人共和国',civic:'exploration',s:[1,2,2,1],e:{national:{gold:.15,tradeCapacity:2,routeGold:1}},legacy:{p:18,name:'商业传统',e:{national:{routeGold:2}}}},
 monarchy:{name:'君主制',civic:'monarchy',s:[2,1,1,2],e:{national:{production:.1},city:[{when:'b:walls',housing:1,flat:{culture:1}}]},legacy:{p:18,name:'王朝正统',e:{city:[{loyalty:2}]}}},
 theocracy:{name:'神权政体',civic:'divine',s:[2,2,1,1],e:{national:{faith:.25},city:[{when:'religion',flat:{culture:1}}]},legacy:{p:18,name:'圣战传统',e:{unit:[{when:'home',combat:2}],national:{missionaryCharges:1}}}},
 democracy:{name:'民主主义',civic:'ideology',s:[1,3,2,2],e:{national:{culture:.15,gold:.15,patronDiscount:.15},on:[{event:'peace',reward:{culture:30}}]},legacy:{p:20,name:'公民社会',e:{city:[{amenities:1}]}}},
 communism:{name:'共产主义',civic:'ideology',s:[3,3,1,1],e:{national:{production:.2,science:.1},city:[{per:'population',every:5,cap:4,flat:{production:1}}]},legacy:{p:20,name:'计划传统',e:{national:{districtProduction:.1}}}},
 fascism:{name:'法西斯主义',civic:'ideology',s:[4,1,1,2],e:{unit:[{combat:6}],national:{militaryProduction:.15,culture:-.1}},legacy:{p:20,name:'军国遗风',e:{national:{xpMultiplier:.25}}}},
 digital:{name:'数字民主',civic:'nearfuture',s:[1,1,3,5],e:{national:{science:.15,culture:.25,opinion:.3}},legacy:{p:20,name:'开放社会',e:{national:{opinion:.2}}}},
 synthetic:{name:'合成政体',civic:'nearfuture',s:[3,1,1,5],e:{national:{production:.25,gold:.15,compute:4}},legacy:{p:20,name:'人机共治',e:{national:{compute:4}}}},
 technocracy:{name:'技术官僚',civic:'algorithmic',s:[1,3,1,5],e:{national:{science:.2,compute:6,culture:-.1},city:[{when:'small',amenities:-1}]},legacy:{p:20,name:'专家治国',e:{national:{science:.05}}}}
};
// ---------------------------------------------------------------- new buildings
export const NEW_BUILDINGS={
 datacenter:{name:'数据中心',cost:165,kind:'building',yields:{science:4},tech:'bigdata',building:'lab',compute:6,description:'+4 科技，+6 算力；算力驱动机器学习与人工智能的产出加成。'},
 cybercommand:{name:'网络司令部',cost:150,kind:'building',yields:{},tech:'cybersecurity',building:'barracks',cyberPower:3,cyberDefense:4,description:'军营建筑。网络攻击力 +3、网络防御力 +4。'},
 mediahub:{name:'融媒体中心',cost:145,kind:'building',yields:{culture:4,tourism:4},tech:'internet',building:'broadcast',opinion:6,description:'+4 文化、+4 旅游；本城舆论 +6。'}
};
// ---------------------------------------------------------------- new units (painted 20 living + 8 death atlases)
export const NEW_UNITS={
 camelrider:{name:'骆驼骑兵',cost:84,moves:4,strength:47,class:'cavalry',tech:'stirrups',terrainCombat:{desert:6},icon:'♞',description:'不需要马匹的中古骑兵；在沙漠地块战斗力 +6。'},
 journalist:{name:'新闻采访团',cost:90,moves:4,strength:0,civilian:true,charges:2,civic:'media',humanOnly:true,vision:3,icon:'✎',description:'舆论单位：在外国城市相邻处执行「采访报道」，使该城 10 周期内舆论 −8，并为本国带来旅游与文化（随时代成长）。原生 AI 不训练此单位。'},
 autonomousinfantry:{name:'自主作战机器人',cost:290,moves:3,strength:112,tech:'ai',robotic:true,ignoreWounds:true,icon:'▰',description:'人工智能驱动的近战步兵：不领军饷（只付装备维护费），受伤不降低战斗力。'},
 swarmdrone:{name:'蜂群无人机',cost:125,maxHp:40,consumable:true,moves:1,strength:36,ranged:62,range:10,rebaseRange:16,domain:'air',siege:true,siegeTier:4,tech:'ai',building:'airport',icon:'✈',description:'AI 编队的一次性攻击蜂群：驻扎机场，射程 10 格，不消耗石油；攻击后即消耗。'}
};
// ---------------------------------------------------------------- public opinion and cyber operations
export const OPINION_RULES={
 // Local opinion = population × .15 + buildings + wonders + great works, multiplied by national opinion bonuses.
 population:.15,buildings:{monument:1,amphitheater:2,museum:2,opera:2,broadcast:5,stadium:3,mediahub:6,temple:1},wonder:1.5,greatWork:.75,
 range:[2,2,2,3,3,3,4,4,5],loyaltyCap:6,amenityCap:2 // Linear influence reaches zero at range + 1.
};
export const CYBER_OPS={
 sigint:{name:'信号截获',tech:'radio',periods:2,base:.75,target:'player',description:'成功后 8 周期内对目标文明情报等级 +2（战斗情报加成），并揭示其总兵力。'},
 datatheft:{name:'数据窃取',tech:'computers',periods:3,base:.55,target:'player',description:'窃取目标一项你尚未掌握的科技的尤里卡；若无则获得 40 × 时代 科技。'},
 financial:{name:'金融攻击',tech:'computers',periods:3,base:.5,target:'player',description:'转走目标国库 12%（最多 60 × 时代 金币）。'},
 firewall:{name:'主动防御演练',tech:'computers',periods:1,base:1,target:'self',description:'10 周期内网络防御力 +50%，并立即清除他国施加的电网瘫痪。'},
 disinformation:{name:'舆论操纵',tech:'internet',periods:3,base:.5,target:'city',description:'目标城市 8 周期内舆论 −10、忠诚立即 −12。'},
 gridstrike:{name:'电网瘫痪',tech:'internet',periods:4,base:.4,target:'city',description:'目标城市 4 周期内生产力 −50%（需其拥有发电站或工厂）。'},
 c2jam:{name:'指挥链干扰',tech:'machinelearning',periods:3,base:.45,target:'player',description:'战争中使用：6 周期内目标文明所有军事单位战斗力 −4。'}
};
