// Dedication data is shared by rules and UI. Legacy keys remain readable in rules.mjs.
const city=(when,flat={},multipliers={})=>({when,flat,multipliers});
const goal=(events,label,cap=6)=>({events,label,cap});
export const AGE_THEMES=[
  {key:'foundations',name:'百城奠基',eras:[0,2],tags:['建设','民生'],
    goal:goal({city:2,improvement:1},'建立城市 +2；首次改良地块 +1'),
    golden:{effects:{housing:1,builderCharges:1,districtProduction:.15},cities:[city('river',{}, {food:.12})],summary:'建造者 +1次 · 区域 +15%',description:'新建造者 +1 次使用；区域建造生产力 +15%；每城住房 +1；沿河城市食物 +12%。'},
    dark:{effects:{settlerProduction:.4,builderProduction:.3,gold:-.15},summary:'移民 +40% · 金币 −15%',description:'移民建造生产力 +40%，建造者 +30%；所有城市金币产出 −15%。'}},
  {key:'scholastic',name:'学苑争鸣',eras:[0,2],tags:['科技','学苑'],
    goal:goal({ownTech:1,campus:2},'完成科技 +1；建成学院 +2'),
    golden:{effects:{},cities:[city('campus',{}, {science:.2}),city('holy',{science:2})],summary:'学院城科技 +20% · 圣地 +2科技',description:'有运作中学院的城市科技 +20%；有运作中圣地的城市 +2 科技。'},
    dark:{effects:{science:.25,culture:-.15},summary:'科技 +25% · 文化 −15%',description:'所有城市科技产出 +25%，文化产出 −15%。'}},
  {key:'caravan',name:'驿路通商',eras:[0,2],tags:['贸易','金币'],
    goal:goal({route:2,commercial:2},'建立商路 +2；建成商业中心 +2'),
    golden:{effects:{tradeCapacity:1},cities:[city('foreignRoute',{gold:3}),city('domesticRoute',{food:2})],summary:'商路容量 +1 · 国际商路 +3金',description:'商路容量 +1；每条本城出发的国际商路 +3 金币，国内商路 +2 食物；两类各最多计 4 条。'},
    dark:{effects:{gold:.3,science:-.15},summary:'金币 +30% · 科技 −15%',description:'所有城市金币产出 +30%，科技产出 −15%。'}},
  {key:'pilgrimage',name:'圣途寻光',eras:[0,2],tags:['信仰','朝圣'],
    goal:goal({religion:3,holy:2,greatperson:1},'创立宗教 +3；圣地 +2；招募伟人 +1'),
    golden:{effects:{missionaryCharges:1},cities:[city('holy',{}, {faith:.25}),city('temple',{culture:2})],summary:'传教士 +1次 · 圣地城信仰 +25%',description:'新传教士 +1 次传播；有运作中圣地的城市信仰 +25%；有运作中神庙的城市 +2 文化。'},
    dark:{effects:{faith:.35,food:-.12},cities:[city('holy',{science:2})],summary:'信仰 +35% · 食物 −12%',description:'信仰产出 +35%；有运作中圣地的城市 +2 科技；所有城市食物产出 −12%。'}},
  {key:'ocean_charter',name:'远洋特许',eras:[3,4],tags:['航海','贸易'],
    goal:goal({harbor:2,foreignRoute:2,naval:1},'港口 +2；国际商路 +2；建造海军 +1'),
    golden:{effects:{navalProduction:.25,tradeCapacity:1},cities:[city('harbor',{science:3}),city('foreignRoute',{gold:2})],summary:'海军建造 +25% · 港口 +3科技',description:'海军建造生产力 +25%，商路容量 +1；有运作中港口的城市 +3 科技；本城每条国际商路 +2 金币，最多 4 条。'},
    dark:{effects:{navalProduction:.4,gold:.15,food:-.15},summary:'海军建造 +40% · 食物 −15%',description:'海军建造生产力 +40%，金币产出 +15%；所有城市食物产出 −15%。'}},
  {key:'printing',name:'印刷之光',eras:[3,4],tags:['文化','思想'],
    goal:goal({ownCivic:1,theater:2,greatperson:1},'完成市政 +1；剧院 +2；招募伟人 +1'),
    golden:{effects:{},cities:[city('theater',{}, {culture:.25,tourism:.2}),city('campus',{culture:2})],summary:'剧院城文化 +25% · 旅游 +20%',description:'有运作中剧院的城市文化 +25%、旅游 +20%；有运作中学院的城市 +2 文化。'},
    dark:{effects:{culture:.3,science:-.1,gold:-.1},summary:'文化 +30% · 科技/金币 −10%',description:'文化产出 +30%；科技与金币产出各 −10%。'}},
  {key:'workshops',name:'工坊联盟',eras:[3,4],tags:['工业','改良'],
    goal:goal({industrial:2,workshop:2,improvement:1},'工业区/工坊 +2；首次改良地块 +1'),
    golden:{effects:{builderProduction:.25},cities:[city('workedMine',{production:1}),city('industrial',{}, {production:.15})],summary:'已工作矿山 +1产能 · 工业城 +15%',description:'建造者建造生产力 +25%；城市每个正在工作的未被劫掠矿山 +1 生产力，最多 4 个；有运作中工业区的城市生产力 +15%。'},
    dark:{effects:{production:.25,tourism:-.3,food:-.08},summary:'生产力 +25% · 旅游 −30%',description:'所有城市生产力 +25%；旅游产出 −30%，食物产出 −8%。'}},
  {key:'gunfoundry',name:'火器革新',eras:[3,4],tags:['军备','攻城'],
    goal:goal({military:1,conquest:2,workshop:2},'建造军队 +1；攻城/工坊 +2'),
    golden:{effects:{militaryProduction:.2},cities:[city('industrial',{science:2})],units:[{when:'siegeAttack',combat:3}],summary:'军队建造 +20% · 攻城进攻 +3力',description:'军事单位建造生产力 +20%；攻城单位进攻时 +3 战斗力；有运作中工业区的城市 +2 科技。不增加射程。'},
    dark:{effects:{militaryProduction:.35,culture:-.2},units:[{when:'homeDefense',combat:4}],summary:'军队建造 +35% · 文化 −20%',description:'军事单位建造生产力 +35%；本国领土防御战 +4 战斗力；文化产出 −20%。'}},
  {key:'research_network',name:'科研共同体',eras:[5,6],tags:['科技','科研'],
    goal:goal({ownTech:1,lab:2,project:1},'完成科技/项目 +1；实验室 +2'),
    golden:{effects:{projectProduction:.15},cities:[city('campus',{}, {science:.2}),city('lab',{}, {science:.1})],summary:'学院科技 +20% · 实验室再 +10%',description:'有运作中学院的城市科技 +20%；有运作中实验室的城市额外科技 +10%；项目建造生产力 +15%。'},
    dark:{effects:{science:.3,gold:-.2},summary:'科技 +30% · 金币 −20%',description:'所有城市科技产出 +30%；金币产出 −20%。'}},
  {key:'civic_mobilization',name:'全民营造',eras:[5,6],tags:['民生','都市'],
    goal:goal({district:1,building:1,ownCivic:1},'建成区域/建筑或完成市政各 +1'),
    golden:{effects:{housing:2,districtProduction:.2},cities:[city('largeCity',{}, {production:.12})],summary:'住房 +2 · 大都市生产力 +12%',description:'每城住房 +2；区域建造生产力 +20%；人口至少 10 的城市生产力 +12%。'},
    dark:{effects:{districtProduction:.35,housing:2,culture:-.2},summary:'区域建造 +35% · 文化 −20%',description:'区域建造生产力 +35%，每城住房 +2；文化产出 −20%。'}},
  {key:'world_exchange',name:'万国博览',eras:[5,6],tags:['贸易','旅游'],
    goal:goal({foreignRoute:2,alliance:2,wonder:2},'国际商路/缔结同盟/奇观各 +2'),
    golden:{effects:{tradeCapacity:2},cities:[city('route',{gold:3}),city('theater',{}, {tourism:.25})],summary:'商路容量 +2 · 剧院旅游 +25%',description:'商路容量 +2；本城每条商路 +3 金币，最多 4 条；有运作中剧院的城市旅游 +25%。'},
    dark:{effects:{gold:.25,tourism:.25,production:-.15},summary:'金币/旅游 +25% · 生产力 −15%',description:'金币和旅游产出各 +25%；所有城市生产力 −15%。'}},
  {key:'arsenal_reform',name:'军制重整',eras:[5,6],tags:['军备','升级'],
    goal:goal({upgrade:1,military:1,conquest:2},'升级/建造军队 +1；攻城 +2'),
    golden:{effects:{upgradeDiscount:.2,xpMultiplier:.25},cities:[city('industrial',{}, {production:.1})],units:[{when:'homeDefense',combat:3}],summary:'升级 −20% · 本土防御 +3力',description:'单位升级折扣 +20 个百分点（与现有折扣合计最高 40%）；经验 +25%；本国领土防御战 +3 战斗力；运作中工业区所在城市生产力 +10%。'},
    dark:{effects:{upgradeDiscount:.3,militaryProduction:.3,science:-.2},summary:'升级 −30% · 科技 −20%',description:'单位升级折扣 +30 个百分点（总折扣最高 40%）；军事单位建造生产力 +30%；科技产出 −20%。'}},
  {key:'orbital_systems',name:'星海协作',eras:[7,8],tags:['太空','科研'],
    goal:goal({space:3,project:1,ownTech:1},'太空阶段 +3；项目/科技 +1'),
    golden:{effects:{projectProduction:.3},cities:[city('lab',{}, {science:.25})],summary:'项目建造 +30% · 实验室科技 +25%',description:'项目建造生产力 +30%；有运作中实验室的城市科技 +25%。'},
    dark:{effects:{projectProduction:.5,science:.15,culture:-.2,gold:-.15},summary:'项目建造 +50% · 文化/金币受损',description:'项目建造生产力 +50%，科技产出 +15%；文化产出 −20%，金币产出 −15%。'}},
  {key:'digital_museums',name:'记忆互联',eras:[7,8],tags:['文化','旅游'],
    goal:goal({ownCivic:1,greatperson:2,theater:2},'市政 +1；伟人/剧院 +2'),
    golden:{effects:{},cities:[city('theater',{}, {tourism:.35,culture:.15}),city('campus',{culture:3})],summary:'剧院旅游 +35% · 学院 +3文化',description:'有运作中剧院的城市旅游 +35%、文化 +15%；有运作中学院的城市 +3 文化。'},
    dark:{effects:{culture:.25,tourism:.4,science:-.25},summary:'旅游 +40% · 科技 −25%',description:'旅游产出 +40%，文化产出 +25%；科技产出 −25%。'}},
  {key:'planetary_infrastructure',name:'宜居星球',eras:[7,8],tags:['民生','改良'],
    goal:goal({improvement:1,district:1,city:2},'首次改良/区域 +1；新城市 +2'),
    golden:{effects:{housing:2,builderCharges:1},cities:[city('workedImprovement',{food:.5,production:.5})],summary:'住房 +2 · 改良地块 +食物/产能',description:'每城住房 +2，新建造者 +1 次使用；城市每个正在工作的未被劫掠改良地块 +0.5 食物、+0.5 生产力，最多 4 个。'},
    dark:{effects:{food:.2,housing:3,militaryProduction:-.2},summary:'食物 +20% · 军队建造 −20%',description:'食物产出 +20%，每城住房 +3；军事单位建造生产力 −20%。'}},
  {key:'strategic_networks',name:'联合作战网',eras:[7,8],tags:['军备','防御'],
    goal:goal({upgrade:1,naval:1,conquest:2},'升级/海军建造 +1；攻城 +2'),
    golden:{effects:{navalProduction:.25,xpMultiplier:.25},units:[{when:'homeDefense',combat:4},{when:'siegeAttack',combat:2}],summary:'本土防御 +4力 · 海军建造 +25%',description:'本国领土防御战 +4 战斗力；攻城单位进攻时 +2 战斗力；海军建造生产力 +25%，经验 +25%。不增加射程。'},
    dark:{effects:{militaryProduction:.35,xpMultiplier:.5,gold:-.25},units:[{when:'homeDefense',combat:5}],summary:'本土防御 +5力 · 金币 −25%',description:'本国领土防御战 +5 战斗力；军事单位建造生产力 +35%，经验 +50%；金币产出 −25%。'}}
];
export const ERA_DEDICATIONS=Object.fromEntries(AGE_THEMES.flatMap(t=>['normal','golden','dark'].map(tier=>{
  const b=tier==='normal'?{effects:{},objective:t.goal,summary:`本期时代分 · 上限 ${t.goal.cap}`,description:`本时代内：${t.goal.label} 本期时代分；合计最多 ${t.goal.cap} 分。同一成果只计一次。`}:t[tier];
  return [`${tier[0]}2_${t.key}`,{...b,name:t.name,tier,theme:t.key,icon:t.key,artKey:t.key,tags:t.tags,eraMin:t.eras[0],eraMax:t.eras[1],generation:2}];
})));

// Edition three keeps the old keys intact for saved choices. Each painting
// occupies one quadrant of its era atlas in the same order as the offer.
const tasks={
  city:'建城',improvement:'首次改良地块',ownTech:'完成科技',ownCivic:'完成市政',greatperson:'招募伟人',religion:'创立宗教',
  route:'开通商路',foreignRoute:'国际商路',alliance:'结盟',military:'训练军队',naval:'建造海军',upgrade:'升级单位',
  conquest:'占城',wonder:'建成奇观',district:'建成区域',building:'建成建筑或区域',project:'完成项目',space:'航天里程碑',
  campus:'学院',library:'图书馆',holy:'圣地',shrine:'神社',temple:'神庙',market:'市场',commercial:'商业中心',
  harbor:'港口',lighthouse:'灯塔',shipyard:'造船厂',industrial:'工业区',workshop:'工坊',factory:'工厂',
  theater:'剧院',university:'大学',lab:'实验室',aqueduct:'水渠',dam:'水坝',sewer:'下水道',broadcast:'广播中心',
  airport:'机场',terminal:'航站楼',datacenter:'数据中心',mediahub:'媒体中心',spaceport:'航天中心',
  solarplant:'太阳能电站',windplant:'风电站',cybercommand:'网络司令部',neighborhood:'社区',museum:'博物馆'
};
const produce={food:'食物',gold:'金币',science:'科技',culture:'文化',production:'生产力',faith:'信仰',tourism:'旅游'};
const localNames={river:'沿河城市',largeCity:'人口达 10 的城市',coastal:'沿海城市',capital:'首都',domesticRoute:'每条国内商路',foreignRoute:'每条国际商路',workedMine:'每座工作中的矿山',workedImprovement:'每个工作中的改良地块',route:'每条商路'};
const policy={builderCharges:'新建造者的建造次数',missionaryCharges:'新传教士的传教次数',tradeCapacity:'商路容量',housing:'每城住房',districtProduction:'区域建造',settlerProduction:'开拓者训练',builderProduction:'建造者训练',navalProduction:'海军建造',militaryProduction:'军队训练',projectProduction:'城市项目',upgradeDiscount:'升级折扣',xpMultiplier:'战斗经验'};
const local=(when,flat)=>({when,flat});
const names=(obj,map,ratio=false)=>Object.entries(obj).map(([key,n])=>{
  const pct=ratio&&!['builderCharges','missionaryCharges','tradeCapacity','housing'].includes(key);
  return `${map[key]||produce[key]}${n<0?' −':' +'}${Math.abs(pct?Math.round(n*100):n)}${pct?'%':''}`;
}).join('、');
function condition(rule){
  const per=['route','domesticRoute','foreignRoute','workedMine','workedImprovement'].includes(rule.when);
  return (localNames[rule.when]||`设有${tasks[rule.when]}的城市`)+names(rule.flat,produce)+(per?'（每城至多 4 处）':'');
}
function stance(effects,location,unit){
  const sentences=[];
  if(location)sentences.push(condition(location));
  if(unit)sentences.push((unit.when==='homeDefense'?'本土防御':'攻城单位进攻')+'战斗力 +'+unit.combat);
  if(Object.keys(effects).length)sentences.push(names(effects,policy,true));
  return {effects,cities:location?[location]:[],units:unit?[unit]:[],summary:sentences[0],description:sentences.join('。')+'。'};
}
const defend=combat=>({when:'homeDefense',combat}),siege=combat=>({when:'siegeAttack',combat});
// Within each era, an objective, a prosperity choice and a crisis choice
// share a subject. Conditions are evaluated per functioning city each turn.
const deck=[
 [
  ['河谷初民',{city:2,improvement:1},stance({builderCharges:1},local('river',{food:2})),stance({settlerProduction:.32,gold:-.12},local('river',{production:1}))],
  ['泥板星图',{ownTech:1,campus:3},stance({},local('capital',{science:3,culture:1})),stance({culture:-.12},local('capital',{science:5}))],
  ['沙海驼铃',{route:2,commercial:3,ownCivic:1},stance({tradeCapacity:1},local('domesticRoute',{gold:2})),stance({science:-.1},local('capital',{gold:7}))],
  ['石阵迎曦',{holy:2,shrine:2,religion:3},stance({},local('holy',{faith:3,culture:1})),stance({food:-.08},local('holy',{faith:5,science:1}))]
 ],
 [
  ['引水入城',{aqueduct:3,city:2,improvement:1},stance({housing:1},local('aqueduct',{food:3})),stance({districtProduction:.23,gold:-.14},local('river',{food:2}))],
  ['廊下问答',{library:2,ownTech:1,greatperson:2},stance({},local('library',{culture:2,science:2})),stance({faith:-.22},local('campus',{science:4}))],
  ['丝路行商',{market:3,foreignRoute:2,route:1},stance({tradeCapacity:1},local('foreignRoute',{gold:2,science:1})),stance({culture:-.12},local('market',{gold:6,food:1}))],
  ['神殿香火',{temple:3,holy:2,ownCivic:1},stance({missionaryCharges:1},local('shrine',{culture:2})),stance({science:-.12},local('temple',{faith:5,food:2}))]
 ],
 [
  ['城垣与麦田',{district:2,improvement:1,city:2},stance({builderProduction:.18},local('workedImprovement',{food:.5})),stance({housing:2,militaryProduction:-.18},local('largeCity',{production:3}))],
  ['黄铜星盘',{university:3,ownTech:1,greatperson:2},stance({},local('university',{science:4,faith:2})),stance({gold:-.14},local('library',{science:4,culture:1}))],
  ['桥市商约',{route:1,foreignRoute:2,market:2},stance({tradeCapacity:1},local('domesticRoute',{production:2})),stance({food:-.08},local('route',{gold:4}))],
  ['远山朝圣',{holy:2,temple:2,greatperson:2,ownCivic:1},stance({missionaryCharges:1},local('temple',{faith:3,tourism:2})),stance({gold:-.12},local('holy',{culture:4,faith:2}))]
 ],
 [
  ['越过海角',{harbor:3,lighthouse:2,foreignRoute:2},stance({navalProduction:.15},local('harbor',{science:3,gold:2})),stance({navalProduction:.35,food:-.1},local('coastal',{production:2}))],
  ['铅字新声',{ownCivic:1,theater:2,greatperson:2},stance({},local('theater',{culture:3,science:2})),stance({science:-.12},local('library',{culture:5}))],
  ['水轮工坊',{workshop:3,industrial:2,improvement:1},stance({districtProduction:.12},local('river',{production:2})),stance({gold:-.18},local('workedMine',{production:1.5}))],
  ['青铜炮阵',{military:1,upgrade:2,conquest:3},stance({upgradeDiscount:.15},null,siege(3)),stance({militaryProduction:.23,culture:-.16},null,siege(4))]
 ],
 [
  ['蒸汽航线',{shipyard:3,naval:1,foreignRoute:2},stance({tradeCapacity:1},local('shipyard',{production:4})),stance({gold:-.14,navalProduction:.3},local('harbor',{production:4}))],
  ['大众日报',{ownCivic:1,museum:3,greatperson:2},stance({},local('largeCity',{culture:4,tourism:3})),stance({gold:-.15},local('theater',{culture:6,tourism:4}))],
  ['钢水奔流',{factory:3,workshop:2,improvement:1},stance({},local('factory',{production:5,science:2})),stance({food:-.12},local('industrial',{production:7}))],
  ['铁轨动员',{upgrade:2,military:1,conquest:3},stance({militaryProduction:.14,xpMultiplier:.2},local('factory',{gold:3})),stance({upgradeDiscount:.25,science:-.15},null,defend(4))]
 ],
 [
  ['实验室联盟',{lab:3,alliance:3,ownTech:1},stance({},local('lab',{science:5,culture:3})),stance({culture:-.16},local('university',{science:8}))],
  ['云端筑城',{neighborhood:3,sewer:2,district:1},stance({housing:2},local('largeCity',{production:4})),stance({districtProduction:.28,militaryProduction:-.2},local('neighborhood',{food:4}))],
  ['万国展馆',{wonder:3,greatperson:2,foreignRoute:1},stance({tradeCapacity:1},local('foreignRoute',{tourism:3})),stance({science:-.14},local('museum',{tourism:10,gold:4}))],
  ['履带突进',{military:1,upgrade:2,conquest:3},stance({upgradeDiscount:.18,xpMultiplier:.2},null,siege(2)),stance({militaryProduction:.3,science:-.17},null,siege(3))]
 ],
 [
  ['粒子回旋',{lab:2,project:2,ownTech:1},stance({projectProduction:.17},local('lab',{science:4})),stance({projectProduction:.33,gold:-.18},local('lab',{science:5}))],
  ['大坝通电',{dam:3,district:1,improvement:1},stance({},local('river',{production:4,food:3})),stance({housing:3,faith:-.25},local('dam',{production:7}))],
  ['环球航班',{airport:3,terminal:2,foreignRoute:2},stance({tradeCapacity:1},local('airport',{tourism:7,gold:4})),stance({production:-.1},local('largeCity',{gold:9,tourism:5}))],
  ['喷气时代',{upgrade:2,military:1,naval:2},stance({xpMultiplier:.25},local('airport',{production:5})),stance({gold:-.2,militaryProduction:.25},null,defend(4))]
 ],
 [
  ['轨道接力',{space:3,spaceport:2,ownTech:1},stance({projectProduction:.18},local('spaceport',{production:6})),stance({projectProduction:.36,culture:-.2},local('lab',{production:3}))],
  ['数字典藏',{mediahub:3,greatperson:2,ownCivic:1},stance({},local('museum',{tourism:9,science:4})),stance({science:-.17},local('broadcast',{tourism:12,culture:4}))],
  ['海风发电',{windplant:3,solarplant:3,improvement:1},stance({builderCharges:1},local('coastal',{production:4,food:2})),stance({militaryProduction:-.19},local('workedImprovement',{production:1,food:1}))],
  ['卫星哨戒',{cybercommand:3,upgrade:2,military:1},stance({navalProduction:.16},null,defend(3)),stance({gold:-.2,xpMultiplier:.32},null,defend(4))]
 ],
 [
  ['远星家园',{space:3,project:2,ownTech:1},stance({projectProduction:.2},local('datacenter',{science:6})),stance({projectProduction:.4,culture:-.2,gold:-.1},local('spaceport',{production:6}))],
  ['文明回响',{mediahub:3,ownCivic:2,greatperson:2},stance({},local('mediahub',{tourism:12,culture:5})),stance({production:-.15},local('largeCity',{tourism:10,culture:4}))],
  ['生态穹顶',{district:2,improvement:1,project:2},stance({housing:2},local('workedImprovement',{food:1,production:.75})),stance({militaryProduction:-.22},local('neighborhood',{food:9,science:5}))],
  ['无人方阵',{naval:2,military:1,upgrade:2,conquest:3},stance({xpMultiplier:.2,upgradeDiscount:.12},null,defend(3)),stance({gold:-.18,science:-.1,militaryProduction:.33},null,siege(4))]
 ]
];
const milestones=['food','science','gold','faith','gold','culture','production','production','science','food','tourism','production','production','tourism','food','science'];
export const CHRONICLE_DEDICATIONS={};
for(const [era,entries] of deck.entries()){
  const group=AGE_THEMES.filter(t=>era>=t.eras[0]&&era<=t.eras[1]);
  for(const [slot,[name,events,golden,dark]] of entries.entries()){
    const theme=group[slot],resource=milestones[AGE_THEMES.indexOf(theme)],amount=2+Math.floor(era/3);
    const label=Object.entries(events).map(([id,n])=>tasks[id]+' +'+n).join('、');
    const objective={events,label,cap:8,milestone:{resource,amount,at:6}};
    const normal={effects:{},objective,summary:label,description:`${label}。上限 8 分，满 6 分后本期每城${produce[resource]} +${amount}。`};
    for(const [tier,bonus] of Object.entries({normal,golden,dark})){
      CHRONICLE_DEDICATIONS[`${tier[0]}3_${era}_${theme.key}`]={...bonus,name,tier,theme:theme.key,icon:theme.key,artKey:theme.key,tags:theme.tags,eraMin:era,eraMax:era,generation:3,slot};
    }
  }
}
export function dedicationOptions(tier,era,generation=4){
  const pool=tier==='heroic'?'golden':tier,e=Math.max(0,Math.min(8,Math.floor(era)||0));
  const source=generation===2?ERA_DEDICATIONS:generation===3?CHRONICLE_DEDICATIONS:RECURRING_DEDICATIONS;
  return Object.keys(source).filter(k=>{const b=source[k];return b.tier===pool&&e>=b.eraMin&&e<=b.eraMax;}).sort((a,b)=>(source[a].slot??0)-(source[b].slot??0));
}

// The portrait ID is also the stable identity of a recurring subject.
// Earlier decks are intentionally kept intact for saves with outstanding hands.
export const RECURRING_DEDICATIONS={};
function card(id,name,slot,min,max,tags,tier,description,effects,objective){
  const key=`${tier[0]}4_${id}`;
  RECURRING_DEDICATIONS[key]={name,tier,slot,generation:4,theme:id,icon:id,artKey:id,
    artFile:'paintings/'+id+'.webp',eraMin:min,eraMax:max,tags:tags.split(' '),
    effects,description,summary:description.split('。')[0],...(objective?{objective}:{})};
  return RECURRING_DEDICATIONS[key];
}
function pair(id,name,slot,min,max,tags,events,label,description,effects={}){
  card(id,name,slot,min,max,tags,'normal',label+'。上限 10 分，满 6 分一次获得 40 金币。',{},
    {events,label,cap:10,milestone:{at:6,gold:40}});
  card(id,name,slot,min,max,tags,'golden',description,effects);
}
function risk(id,name,slot,min,max,tags,gain,cost,effects={}){
  const b=card(id,name,slot,min,max,tags,'dark',gain+'。'+cost+'。',effects);
  b.gain=gain+'。';b.cost=cost+'。';
}

pair('monument','雄伟壮丽',0,0,3,'建设 信仰',{specialty:1,firstWonder:2},'建成专业区域 +1，本期首座奇观 +2',
  '信仰可购开拓者、建造者和商人。三者金、信仰价 −25%，免加急费。建造者移动 +1，新造多用 1 次。',{builderCharges:1});
pair('astrolabe','自由探索',1,0,2,'贸易 科技',{eureka:1,tradeBuilding:1},'尤里卡、建成商业或港口设施各 +1',
  '商业中心及港口的相邻加成同时产出等量科技。尤里卡额外推进 8% 研究。');
pair('ink','雄辩笔锋',2,0,2,'区域 文化',{inspiration:1,artBuilding:1},'市政灵感、建成剧院或巨作槽建筑各 +1',
  '每座专业区域 +1 文化。市政灵感额外推进 8% 研究。');
pair('lantern','布道者的出走',3,0,3,'宗教 传播',{conversion:2,religion:3},'每城首次皈依 +2，创立宗教 +3',
  '新传教士、使徒、审判官移动和次数各 +2。宗教单位境外忽略地形。未创教时每回合 +4 大预言家点。');
pair('waters','未知水域',1,3,4,'航海 扩张',{natural:2,portContact:2,remote:2,sink:1},'发现自然奇观、沿海城邦或远方建城各 +2，击沉敌舰 +1',
  '舰船与登船单位移动 +2。距首都至少 9 格的城市每回合忠诚 +3，新建时人口 +3。');
pair('coinage','币制改革',2,3,5,'贸易 金币',{route:1,routePair:1,bank:1,market:1},'新商路、每对活跃国际商路、市场或银行各 +1',
  '商路不能被掠夺，容量 +1。每条国际商路 +3 金币，目的地每座已知专业区域再加 1。',{tradeCapacity:1});
pair('steam','蒸汽脉动',0,4,5,'工业 科技',{industry:2,dam:2,canal:2,rail:1,heavy:1},'工业设施、运河、水坝各 +2，铺铁路或训练耗煤铁硝单位 +1',
  '工业区相邻加成也产出等量科技。奇观建造 +15%。新军事工程师多用 1 次，铺铁路免煤。');
pair('arms','拿起武器！',3,4,5,'军事 征服',{formationKill:2,conquest:3,formation:1},'击败敌军团或军队 +2，攻城 +3，合编 +1',
  '军队生产 +15%，建造和升级耗材 −30%，经验 +50%。主动战争厌战增量减半，占领期缩短 1 回合。',{militaryProduction:.15,xpMultiplier:.5,captureRelief:1});
pair('league','万国之盟',1,5,6,'同盟 外交',{suzerain:2,alliance:2,resolution:2},'新任宗主、结成或维持同盟、议会胜票各 +2',
  '每个宗主城邦使每回合外交支持 +1、每条国际商路金币 +2。盟友互享 15% 科技与文化。议题票数 +1。',{congressVotes:1});
pair('earthrise','星辰大海',0,6,8,'太空 科技',{airport:2,spaceport:2,space:3,aircraft:1,nuclearsubmarine:1},'机场或航天中心 +2，太空阶段 +3，空军或核潜艇 +1',
  '立即获得一项航天或未来尤里卡。航天项目 +20%，每 8 算力再加 4%，合计至多 +40%。空军转场 +4，经验 +50%。');
pair('postcard','愿君在此',2,6,8,'文化 旅游',{nationalpark:2,waterpark:2,broadcast:2,mediahub:2,artist:2,concert:2},'公园、水上乐园、广播或媒体中心、文艺伟人激活或巡演各 +2',
  '奇观、公园旅游翻倍。乐队巡演与媒体辐射 +40%。自然学家、乐队信仰价 −25%，考古学家可用信仰折价购买。');
pair('cipher','谎言之盾',3,6,7,'情报 网络',{operation:2,defense:2},'间谍或网络行动成功、挫败敌方行动各 +2',
  '间谍、网络名额各 +1，新任务耗时 −30%。网络攻防 +5，敌方情报优势不再提供战力。',{spyCapacity:1,cyberCapacity:1,cyberPower:5,cyberDefense:5});
pair('automata','自动化战争',1,7,8,'军事 自动化',{datacenter:2,cleanFusion:2,machine:2,machineKill:2},'数据中心、核电站、制造或用机甲、无人机、隐身机歼敌各 +2',
  '首都获赠机甲，未掌握聚变则获两架无人机（需机位）。机甲和无人单位免维护及持续耗材。每回合铀 +2。');
pair('ark','方舟纪元',3,8,8,'生态 能源',{carbonrecapture:2,cleanPlant:2,utopia:2},'碳捕集、建成清洁电站、首次全境满电且宜居度均达 2 各 +2',
  '清洁供电城市每个工作中的改良格粮、产、科技各 +1，最多 6 格。免气候减产，碳捕集再得 30 旅游和 5 外交支持。');

risk('gate','闭关锁国',0,0,3,'贸易 防御','国内商路食物和生产力各 +2，境内防御 +3','禁止训练或购买开拓者，无法建城');
risk('abbey','修院苦修',1,0,2,'信仰 科技','有圣地的城市科技 +50%','全国文化 −40%',{culture:-.4});
risk('dusk','暮光勇武',2,0,2,'军事 突击','陆地近战和骑兵进攻 +5','境外部队无法自然回血');
risk('inquisition','异端审讯',3,0,3,'宗教 信仰','宗教单位信仰价 −40%，辩论 +6，外来宗教压力 −75%','全国科技 −25%，国际商路不产科技',{science:-.25});
risk('corsair','私掠许可证',1,3,5,'海军 掠夺','海军生产 +50%，舰船移动 +1，击杀与劫商赏金翻倍','商路收益减半，立即解盟且不能结盟',{navalProduction:.5});
risk('baron','强盗男爵',2,3,5,'工业 金币','银行城市金币 +40%，工厂城市生产力 +30%','每城宜居度 −2，工业碳排放翻倍');
risk('iron','铁幕集体化',0,4,6,'农业 工业','农场粮 +1，工业相邻翻倍，国内商路粮产各 +2，忠诚 +3','伟人点减半，国际商路容量 −2');
risk('elite','精英铁律',3,4,5,'首都 经济','首都和人口至少 10 的城市全产出 +20%','小城每回合忠诚 −3，单位维护费 +35%');
risk('fallout','失控政权',1,6,8,'核能 军事','核武研发及制造 +60%，铀采集翻倍','每回合清空外交支持，无法获得外交胜利分，已知各国不满 +40');
risk('pulse','网络游击战',2,6,8,'网络 军事','网络攻防 +8，对科技领先的敌军战力 +5','全国金币 −30%，商路容量 −2',{cyberPower:8,cyberDefense:8,gold:-.3,tradeCapacity:-2});
risk('flower','花簇与灰烬',3,6,8,'文化 旅游','旅游与舆论辐射 +50%','全国生产力 −25%，科技 −20%',{tourism:.5,production:-.25,science:-.2});
risk('eye','算法独裁',0,7,8,'算力 太空','算力 +50%，无人单位、机甲和航天生产 +35%，城市免厌战','每城宜居度 −3，人口停止自然增长');
