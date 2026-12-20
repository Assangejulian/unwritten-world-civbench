// =============================================================================
//  NEMESIS · 涅墨西斯 —— hex-civilizations / CivBench 挑战型原生 C++ 对手
// -----------------------------------------------------------------------------
//  作者 / Author : Devin (Cognition AI)
//  模型 / Model  : DeepSeek V4.1 Flash 1214 High
//  署名 / Signed : —— Devin, Cognition AI · DeepSeek V4.1 Flash 1214 High
//  日期 / Date   : 2026-12-20
//
//  单文件原生驱动。只使用本席位的观察、记忆、公开对手信息与 legalActions；
//  不读取存档或隐藏状态，不修改引擎。JSON 解析/输出沿用项目自带的公共 SDK
//  (sdk/civ.hpp) 的 civ::Json 与协议辅助；战略、经济、生产、外交与战术决策
//  全部由本文件原创实现，不调用 sdk/civ.hpp 的 civ::decide()。
//
//  协议：stdin 每行一条观察 JSON -> stdout 每行一条 {"orders":[...],"memory":{...}}。
//  源码中出现 civ::run(...) 时，宿主启用常驻逐行流式模式；否则退化为一次性收发。
// =============================================================================
#include "civ.hpp"
#define NEMESIS_AMALGAMATED 1
#ifdef NEMESIS_AMALGAMATED
// 单文件发布版：数据表由 build 脚本内联在下方。

namespace nemesis {
struct TechDef { const char* key; const char* name; int era; double cost; std::vector<const char*> requires; const char* boost; };
inline const std::vector<TechDef>& techTable(){ static const std::vector<TechDef> t = {
  {"pottery","制陶术",0,22,std::vector<const char*>{},"建立第一座城市"},
  {"animal","畜牧业",0,24,std::vector<const char*>{},"发现牛群或马匹"},
  {"mining","采矿业",0,26,std::vector<const char*>{},"领土内有 3 块丘陵"},
  {"sailing","航海术",0,30,std::vector<const char*>{},"在沿海建立城市"},
  {"writing","文字",0,38,std::vector<const char*>{"pottery"},"遇见另一文明"},
  {"archery","弓箭",0,35,std::vector<const char*>{"animal"},"击败一个单位"},
  {"irrigation","灌溉",0,34,std::vector<const char*>{"pottery"},"拥有 2 处改良设施"},
  {"masonry","砌砖",0,42,std::vector<const char*>{"mining"},"发现石材"},
  {"bronze","青铜铸造",0,48,std::vector<const char*>{"mining"},"拥有 3 个军事单位"},
  {"currency","货币",1,65,std::vector<const char*>{"writing"},"运行一条贸易路线"},
  {"horseback","骑马",1,65,std::vector<const char*>{"animal","archery"},"改良马匹"},
  {"ironwork","炼铁",1,75,std::vector<const char*>{"bronze"},"改良铁矿"},
  {"engineering","工程",1,80,std::vector<const char*>{"masonry","archery"},"拥有 1 座远古城墙"},
  {"celestial","天文导航",1,70,std::vector<const char*>{"sailing","astrology"},"建立 2 座沿海城市"},
  {"education","教育",2,110,std::vector<const char*>{"currency","engineering"},"拥有 2 座学院"},
  {"apprenticeship","学徒",2,100,std::vector<const char*>{"currency","bronze"},"拥有 3 处矿山"},
  {"machinery","机械",2,110,std::vector<const char*>{"engineering","ironwork"},"拥有 3 个弓箭手"},
  {"stirrups","马镫",2,115,std::vector<const char*>{"horseback","ironwork"},"拥有 2 个骑手"},
  {"printing","印刷术",3,145,std::vector<const char*>{"education","machinery"},"拥有 2 座大学"},
  {"gunpowder","火药",3,150,std::vector<const char*>{"apprenticeship","stirrups"},"拥有 1 座工坊"},
  {"astronomy","天文学",3,160,std::vector<const char*>{"education","celestial"},"拥有山脉相邻的学院"},
  {"industrial","工业化",4,195,std::vector<const char*>{"massproduction","scientifictheory"},"拥有 2 座工坊"},
  {"ballistics","弹道学",4,185,std::vector<const char*>{"gunpowder","machinery"},"拥有 2 个弩手"},
  {"steam","蒸汽动力",4,195,std::vector<const char*>{"industrial","metalcasting"},"拥有 1 座港口"},
  {"electricity","电力",5,230,std::vector<const char*>{"steam","scientifictheory"},"拥有 2 座工厂"},
  {"combustion","内燃机",5,240,std::vector<const char*>{"steam","metalcasting"},"拥有 1 个野战炮"},
  {"flight","飞行",5,250,std::vector<const char*>{"electricity","combustion"},"拥有 2 座奇观"},
  {"rocketry","火箭学",6,280,std::vector<const char*>{"flight","refining"},"拥有 1 座研究实验室"},
  {"atomic","原子理论",6,285,std::vector<const char*>{"electricity","scientifictheory"},"拥有 3 座研究实验室"},
  {"computers","计算机",6,310,std::vector<const char*>{"radio","mathematics"},"科技每经济周期达到 120"},
  {"nanotech","纳米技术",8,360,std::vector<const char*>{"rocketry","atomic","computers","robotics"},"完成载人登月"},
  {"astrology","占星术",0,28,std::vector<const char*>{},"领土内有 2 块山脉"},
  {"wheel","轮子",0,38,std::vector<const char*>{"mining"},"拥有 1 处矿山"},
  {"mathematics","数学",1,65,std::vector<const char*>{"currency"},"建成 3 个区域"},
  {"construction","建造",1,72,std::vector<const char*>{"masonry","horseback"},"拥有 2 座粮仓"},
  {"shipbuilding","造船",1,78,std::vector<const char*>{"sailing"},"拥有 2 个海军单位"},
  {"militarytactics","军事战术",2,98,std::vector<const char*>{"mathematics","bronze"},"拥有 6 个军事单位"},
  {"buttress","扶壁",2,105,std::vector<const char*>{"shipbuilding","mathematics"},"建造奇观"},
  {"castles","城堡",2,120,std::vector<const char*>{"buttress","ironwork"},"拥有 2 座远古城墙"},
  {"cartography","制图学",3,135,std::vector<const char*>{"buttress"},"拥有 2 座港口"},
  {"banking","银行业",3,145,std::vector<const char*>{"currency","education"},"国库达到 300 金币"},
  {"massproduction","批量生产",3,165,std::vector<const char*>{"apprenticeship","machinery"},"拥有 2 座工坊"},
  {"siege","攻城战术",3,170,std::vector<const char*>{"castles","gunpowder"},"拥有 2 个投石车"},
  {"metalcasting","金属铸造",3,175,std::vector<const char*>{"gunpowder","machinery"},"拥有 5 处矿山"},
  {"scientifictheory","科学理论",4,190,std::vector<const char*>{"printing","astronomy"},"拥有 3 座大学"},
  {"militaryscience","军事科学",4,205,std::vector<const char*>{"ballistics","militarytactics"},"拥有 2 个骑士"},
  {"sanitation","卫生设备",4,200,std::vector<const char*>{"scientifictheory","construction"},"任一城市人口达到 12"},
  {"rifling","膛线",4,215,std::vector<const char*>{"militaryscience","metalcasting"},"拥有 3 个火枪手"},
  {"economics","经济学",4,210,std::vector<const char*>{"banking","scientifictheory"},"拥有 2 座银行"},
  {"steel","钢铁",5,235,std::vector<const char*>{"rifling","industrial"},"拥有 1 座燃煤发电站"},
  {"refining","精炼技术",5,245,std::vector<const char*>{"combustion","scientifictheory"},"改良石油"},
  {"radio","无线电",5,245,std::vector<const char*>{"electricity","scientifictheory"},"文化每经济周期达到 40"},
  {"advflight","高级航空",6,275,std::vector<const char*>{"flight","radio","refining"},"拥有 2 个空军单位"},
  {"combinedarms","联合作战",6,290,std::vector<const char*>{"steel","refining"},"拥有 14 个军事单位"},
  {"advballistics","高级弹道学",6,300,std::vector<const char*>{"ballistics","combinedarms"},"拥有 2 个重型火炮"},
  {"nuclearfission","核裂变",6,315,std::vector<const char*>{"atomic","scientifictheory"},"拥有 1 座核能实验室"},
  {"telecommunications","电信",7,330,std::vector<const char*>{"satellites","internet"},"拥有 2 座广播中心"},
  {"satellites","卫星技术",6,340,std::vector<const char*>{"rocketry","computers"},"拥有 1 座航天中心"},
  {"lasers","激光",7,350,std::vector<const char*>{"atomic","computers"},"拥有 2 座核能实验室"},
  {"robotics","机器人技术",7,360,std::vector<const char*>{"computers","steel","guidance","advflight"},"拥有 5 座工厂"},
  {"fusion","核聚变",8,380,std::vector<const char*>{"nuclearfission","lasers"},"拥有 4 座核能实验室"},
  {"futuretech","未来科技",8,420,std::vector<const char*>{"nanotech","fusion","telecommunications","agi"},"算力达到 60"},
  {"composites","复合装甲",6,310,std::vector<const char*>{"combustion","atomic"},"拥有 3 个坦克"},
  {"guidance","精确制导",7,340,std::vector<const char*>{"rocketry","telecommunications"},"发射人造卫星"},
  {"internet","互联网",7,335,std::vector<const char*>{"computers","radio"},"拥有 3 座广播中心"},
  {"cybersecurity","网络安全",7,340,std::vector<const char*>{"internet"},"遭受网络攻击"},
  {"bigdata","大数据",7,345,std::vector<const char*>{"internet","satellites"},"完成 2 次网络行动"},
  {"genetics","基因工程",7,340,std::vector<const char*>{"computers","sanitation"},"全国人口达到 120"},
  {"machinelearning","机器学习",7,355,std::vector<const char*>{"bigdata"},"算力达到 12"},
  {"ai","人工智能",8,375,std::vector<const char*>{"machinelearning","robotics"},"拥有 2 座数据中心"},
  {"quantum","量子计算",8,385,std::vector<const char*>{"bigdata","lasers"},"算力达到 30"},
  {"neurotech","脑机接口",8,380,std::vector<const char*>{"ai","genetics"},"激活 12 位伟人"},
  {"smartcity","智慧城市",8,370,std::vector<const char*>{"ai","telecommunications"},"任一城市人口达到 20"},
  {"agi","通用人工智能",8,430,std::vector<const char*>{"ai","quantum","neurotech"},"算力达到 45"},
}; return t; }
struct CivicDef { const char* key; const char* name; int era; double cost; std::vector<const char*> requires; const char* boost; };
inline const std::vector<CivicDef>& civicTable(){ static const std::vector<CivicDef> t = {
  {"code","法典",0,18,std::vector<const char*>{},"建立第一座城市"},
  {"craftsmanship","技艺",0,30,std::vector<const char*>{"code"},"拥有 3 处改良设施"},
  {"trade","对外贸易",0,30,std::vector<const char*>{"code"},"遇见另一文明"},
  {"mysticism","神秘主义",0,32,std::vector<const char*>{"trade"},"创立万神殿"},
  {"empire","早期帝国",0,46,std::vector<const char*>{"trade"},"全国人口达到 6"},
  {"state","政治哲学",1,65,std::vector<const char*>{"workforce","empire"},"结识 3 个文明"},
  {"drama","戏剧诗歌",1,62,std::vector<const char*>{"empire"},"建造奇观"},
  {"theology","神学",1,88,std::vector<const char*>{"drama","mysticism"},"创立宗教"},
  {"feudalism","封建主义",2,98,std::vector<const char*>{"state","drama"},"拥有 6 处农场"},
  {"civilservice","行政制度",2,110,std::vector<const char*>{"state","trade"},"任一城市人口达到 10"},
  {"exploration","探索",3,135,std::vector<const char*>{"feudalism","civilservice"},"拥有 2 座港口"},
  {"humanism","人文主义",3,150,std::vector<const char*>{"drama","civilservice"},"拥有 2 座圆形剧场"},
  {"nationalism","民族主义",4,180,std::vector<const char*>{"exploration","humanism"},"拥有 7 个军事单位"},
  {"economy","政治经济学",4,195,std::vector<const char*>{"exploration","feudalism"},"金币每经济周期达到 50"},
  {"ideology","意识形态",5,235,std::vector<const char*>{"nationalism","economy"},"拥有 2 座工厂"},
  {"media","大众传媒",5,245,std::vector<const char*>{"humanism","economy"},"文化每经济周期达到 40"},
  {"globalization","全球化",7,300,std::vector<const char*>{"ideology","media"},"同时运行 4 条贸易路线"},
  {"militarytradition","军事传统",0,35,std::vector<const char*>{"craftsmanship"},"拥有 4 个军事单位"},
  {"workforce","国家劳动力",0,40,std::vector<const char*>{"craftsmanship"},"拥有 6 处改良设施"},
  {"games","游戏与娱乐",1,65,std::vector<const char*>{"workforce"},"任一城市人口达到 6"},
  {"defensive","防御战术",1,75,std::vector<const char*>{"games","state"},"参与一场战争"},
  {"recordedhistory","历史记录",1,75,std::vector<const char*>{"drama","state"},"建成 2 个区域"},
  {"training","军事训练",1,85,std::vector<const char*>{"militarytradition","games"},"拥有 1 座军营"},
  {"navaltradition","海军传统",2,110,std::vector<const char*>{"defensive","trade"},"拥有 3 个海军单位"},
  {"mercenaries","雇佣兵",2,120,std::vector<const char*>{"feudalism","training"},"拥有 8 个军事单位"},
  {"guilds","行会",2,125,std::vector<const char*>{"feudalism","civilservice"},"拥有 2 座市场"},
  {"monarchy","君主制",3,140,std::vector<const char*>{"theology","civilservice"},"拥有 3 座远古城墙"},
  {"divine","王权神授",3,145,std::vector<const char*>{"monarchy","theology"},"拥有 1 座寺庙"},
  {"reform","宗教改革",3,150,std::vector<const char*>{"divine","exploration"},"信仰每经济周期达到 30"},
  {"diplomacy","外交部门",3,155,std::vector<const char*>{"civilservice","guilds"},"拥有 1 个友好或同盟文明"},
  {"enlightenment","启蒙运动",3,170,std::vector<const char*>{"humanism","diplomacy"},"拥有 2 件巨作"},
  {"opera","歌剧与芭蕾",4,175,std::vector<const char*>{"humanism","enlightenment"},"拥有 2 座艺术馆"},
  {"colonialism","殖民主义",4,185,std::vector<const char*>{"exploration","diplomacy"},"拥有 8 座城市"},
  {"urbanization","城市化",4,195,std::vector<const char*>{"economy","guilds"},"全国人口达到 60"},
  {"engineeringcorps","土木工程",4,205,std::vector<const char*>{"urbanization","nationalism"},"建成 10 个区域"},
  {"naturalhistory","自然历史",4,205,std::vector<const char*>{"colonialism"},"拥有 1 座艺术馆"},
  {"conservation","自然保护",5,215,std::vector<const char*>{"naturalhistory"},"领土内有 8 块树林"},
  {"mobilization","动员",5,245,std::vector<const char*>{"nationalism","engineeringcorps"},"拥有 12 个军事单位"},
  {"suffrage","选举权",5,250,std::vector<const char*>{"ideology","urbanization"},"任一城市人口达到 15"},
  {"classstruggle","阶级斗争",5,250,std::vector<const char*>{"ideology","guilds"},"拥有 3 座工厂"},
  {"totalitarian","极权主义",5,250,std::vector<const char*>{"ideology","mobilization"},"同时进行 2 场战争"},
  {"coldwar","冷战",6,275,std::vector<const char*>{"ideology","mobilization"},"储备 1 枚核弹头"},
  {"professional","职业体育",6,285,std::vector<const char*>{"media","conservation"},"拥有 3 座娱乐中心"},
  {"rapiddeployment","快速部署",6,290,std::vector<const char*>{"coldwar","engineeringcorps"},"拥有 3 个空军单位"},
  {"socialmedia","社交媒体",7,310,std::vector<const char*>{"media","coldwar"},"任一城市舆论达到 20"},
  {"environmentalism","环境保护",7,320,std::vector<const char*>{"conservation","globalization"},"拥有 1 座国家公园"},
  {"nearfuture","近未来治理",8,345,std::vector<const char*>{"globalization","socialmedia"},"算力达到 20"},
  {"futurecivic","未来市政",8,400,std::vector<const char*>{"nearfuture","environmentalism","rapiddeployment","posthuman"},"激活 20 位伟人"},
  {"infosociety","信息社会",7,315,std::vector<const char*>{"media","coldwar"},"拥有 2 座广播中心"},
  {"opensource","开源运动",7,320,std::vector<const char*>{"infosociety"},"结识 6 个文明"},
  {"digitalsovereignty","网络主权",7,325,std::vector<const char*>{"infosociety","rapiddeployment"},"遭受网络攻击"},
  {"attention","注意力经济",7,330,std::vector<const char*>{"socialmedia","professional"},"任一城市舆论达到 30"},
  {"climateaccord","气候协定",7,330,std::vector<const char*>{"environmentalism"},"拥有 1 座太阳能发电站"},
  {"algorithmic","算法治理",8,360,std::vector<const char*>{"opensource","digitalsovereignty"},"算力达到 25"},
  {"ubi","全民基本收入",8,355,std::vector<const char*>{"attention","suffrage"},"全国人口达到 250"},
  {"posthuman","后人类伦理",8,370,std::vector<const char*>{"algorithmic","climateaccord"},"激活 16 位伟人"},
}; return t; }
struct UnitDef { const char* key; const char* name; double cost; double strength; double ranged; int range; int domain; bool siege; int siegeTier; bool civilian; double moves; const char* tech; const char* civic; const char* resource; bool cavalry; bool airOnly; bool antiAir; bool submarine; int airCapacity; const char* support; bool recon; bool religious; double medical; double charges; double salary; };
inline const std::vector<UnitDef>& unitTable(){ static const std::vector<UnitDef> t = {
  {"herbalist","草药医师",46,0,0,0,0,false,0,true,2,"pottery","","",false,false,false,false,0,"",false,false,12,0,3.6},
  {"surgeon","随军外科医师",78,0,0,0,0,false,0,true,2,"education","","",false,false,false,false,0,"",false,false,18,0,5},
  {"fieldmedic","战地医疗队",115,0,0,0,0,false,0,true,3,"scientifictheory","","",false,false,false,false,0,"",false,false,24,0,8},
  {"ambulance","机械化医疗车",165,0,0,0,0,false,0,true,4,"combustion","","oil",false,false,false,false,0,"",false,false,32,0,10},
  {"envoy","来使",0,0,0,0,0,false,0,true,3,"","","",false,false,false,false,0,"",false,false,0,0,0},
  {"settler","开拓者",54,0,0,0,0,false,0,true,2,"","","",false,false,false,false,0,"",false,false,0,0,0},
  {"builder","建造者",32,0,0,0,0,false,0,true,2,"","","",false,false,false,false,0,"",false,false,0,3,0},
  {"scout","侦察兵",24,12,0,0,0,false,0,false,3,"","","",false,false,false,false,0,"",false,false,0,0,3.6},
  {"warrior","勇士",30,23,0,0,0,false,0,false,2,"","","",false,false,false,false,0,"",false,false,0,0,3.6},
  {"archer","弓箭手",42,15,22,2,0,false,0,false,2,"archery","","",false,false,false,false,0,"",false,false,0,0,3.6},
  {"spearman","矛兵",42,29,0,0,0,false,0,false,2,"bronze","","",false,false,false,false,0,"",false,false,0,0,3.6},
  {"swordsman","剑士",58,38,0,0,0,false,0,false,2,"ironwork","","iron",false,false,false,false,0,"",false,false,0,0,4.2},
  {"horseman","骑手",58,36,0,0,0,false,0,false,4,"horseback","","horses",true,false,false,false,0,"",false,false,0,0,4.2},
  {"catapult","投石机",68,20,42,2,0,true,1,false,2,"engineering","","",false,false,false,false,0,"",false,false,0,0,4.2},
  {"trebuchet","投石车",88,28,50,2,0,true,2,false,2,"castles","","",false,false,false,false,0,"",false,false,0,0,5},
  {"crossbow","弩手",76,29,43,2,0,false,0,false,2,"machinery","","",false,false,false,false,0,"",false,false,0,0,5},
  {"knight","骑士",90,50,0,0,0,false,0,false,4,"stirrups","","horses",true,false,false,false,0,"",false,false,0,0,5},
  {"musket","火枪手",95,57,0,0,0,false,0,false,2,"gunpowder","","niter",false,false,false,false,0,"",false,false,0,0,6},
  {"cannon","野战炮",130,42,62,3,0,false,0,false,2,"ballistics","","",false,false,false,false,0,"",false,false,0,0,8},
  {"tank","坦克",175,82,0,0,0,false,0,false,4,"combustion","","oil",false,false,false,false,0,"",false,false,0,0,10},
  {"galley","桨帆船",45,30,0,0,1,false,0,false,3,"sailing","","",false,false,false,false,0,"",false,false,0,0,3.6},
  {"frigate","护卫舰",125,55,68,3,1,false,0,false,4,"steam","","niter",false,false,false,false,0,"",false,false,0,0,8},
  {"missionary","传教士",48,0,0,0,0,false,0,true,3,"","","",false,false,false,false,0,"",false,true,0,3,0},
  {"rifleman","步枪兵",140,68,0,0,0,false,0,false,2,"rifling","","",false,false,false,false,0,"",false,false,0,0,8},
  {"bombard","射石炮",108,34,57,2,0,true,3,false,2,"siege","","niter",false,false,false,false,0,"",false,false,0,0,6},
  {"destroyer","驱逐舰",190,82,0,0,1,false,0,false,5,"steel","","oil",false,false,false,false,0,"",false,false,0,0,10},
  {"slinger","投石兵",22,8,15,1,0,false,0,false,2,"","","",false,false,false,false,0,"",false,false,0,0,3.6},
  {"pikeman","长枪兵",74,46,0,0,0,false,0,false,2,"militarytactics","","",false,false,false,false,0,"",false,false,0,0,5},
  {"manatarms","披甲战士",78,47,0,0,0,false,0,false,2,"apprenticeship","","iron",false,false,false,false,0,"",false,false,0,0,5},
  {"courser","追猎者",82,46,0,0,0,false,0,false,5,"castles","","horses",true,false,false,false,0,"",false,false,0,0,5},
  {"cuirassier","胸甲骑兵",125,65,0,0,0,false,0,false,4,"ballistics","","niter",true,false,false,false,0,"",false,false,0,0,8},
  {"cavalry","近代骑兵",138,70,0,0,0,false,0,false,5,"militaryscience","","horses",true,false,false,false,0,"",false,false,0,0,8},
  {"artillery","重型火炮",190,55,84,4,0,true,4,false,2,"steel","","oil",false,false,false,false,0,"",false,false,0,0,10},
  {"bomber","老式轰炸机",240,65,95,8,2,true,4,false,1,"flight","","aluminum",false,false,false,false,0,"",false,false,0,0,10},
  {"battleship","战列舰",230,78,92,5,1,false,0,false,4,"electricity","","coal",false,false,false,false,0,"",false,false,0,0,10},
  {"infantry","现代步兵",185,84,0,0,0,false,0,false,3,"combinedarms","","",false,false,false,false,0,"",false,false,0,0,12},
  {"mechanized","机械化步兵",240,98,0,0,0,false,0,false,4,"computers","","oil",false,false,false,false,0,"",false,false,0,0,12},
  {"modernarmor","主战坦克",295,110,0,0,0,false,0,false,5,"composites","","oil",false,false,false,false,0,"",false,false,0,0,12},
  {"rocketartillery","火箭炮",310,62,104,4,0,true,4,false,3,"rocketry","","aluminum",false,false,false,false,0,"",false,false,0,0,12},
  {"missilecruiser","导弹巡洋舰",325,90,118,6,1,false,0,false,5,"guidance","","aluminum",false,false,false,false,0,"",false,false,0,0,14},
  {"assaultship","两栖突击舰",285,105,0,0,1,false,0,false,5,"combinedarms","","oil",false,false,false,false,0,"",false,false,0,0,12},
  {"submarine","潜艇",190,65,78,2,1,false,0,false,4,"electricity","","oil",false,false,false,true,0,"",false,false,0,0,10},
  {"nuclearsubmarine","核潜艇",350,88,106,3,1,false,0,false,5,"guidance","","uranium",false,false,false,true,0,"",false,false,0,0,14},
  {"drone","一次性攻击无人机",95,32,50,8,2,true,4,false,1,"robotics","","aluminum",false,false,false,false,0,"",false,false,0,0,14},
  {"apostle","使徒",80,0,0,0,0,false,0,true,3,"","theology","",false,false,false,false,0,"",false,true,0,4,0},
  {"inquisitor","宗教审判官",70,0,0,0,0,false,0,true,3,"","reform","",false,false,false,false,0,"",false,true,0,3,0},
  {"skirmisher","散兵",70,24,34,1,0,false,0,false,3,"machinery","","",false,false,false,false,0,"",true,false,0,0,5},
  {"ranger","游骑侦察兵",135,52,64,1,0,false,0,false,3,"rifling","","",false,false,false,false,0,"",true,false,0,0,8},
  {"specops","特种作战部队",230,74,88,2,0,false,0,false,4,"advflight","","",false,false,false,false,0,"",true,false,0,0,12},
  {"machinegun","机关枪",210,70,92,2,0,false,0,false,2,"advballistics","","",false,false,false,false,0,"",false,false,0,0,12},
  {"heavychariot","重型战车",50,31,0,0,0,false,0,false,3,"wheel","","horses",true,false,false,false,0,"",false,false,0,0,3.6},
  {"pikeandshot","枪刺与火铳",95,55,0,0,0,false,0,false,2,"gunpowder","","",false,false,false,false,0,"",false,false,0,0,6},
  {"atcrew","反坦克组",165,75,0,0,0,false,0,false,2,"combustion","","",false,false,false,false,0,"",false,false,0,0,10},
  {"modernat","现代反坦克组",255,92,0,0,0,false,0,false,3,"composites","","",false,false,false,false,0,"",false,false,0,0,12},
  {"quadrireme","四列桨战船",58,22,28,2,1,false,0,false,3,"shipbuilding","","",false,false,false,false,0,"",false,false,0,0,4.2},
  {"caravel","轻快帆船",85,48,0,0,1,false,0,false,4,"cartography","","",false,false,false,false,0,"",false,false,0,0,6},
  {"privateer","私掠船",110,42,50,2,1,false,0,false,4,"","mercenaries","",false,false,false,false,0,"",false,false,0,0,5},
  {"ironclad","铁甲舰",145,66,0,0,1,false,0,false,4,"steam","","coal",false,false,false,false,0,"",false,false,0,0,8},
  {"batteringram","攻城锤",45,0,0,0,0,false,0,true,2,"masonry","","",false,false,false,false,0,"ram",false,false,0,0,0},
  {"siegetower","攻城塔",75,0,0,0,0,false,0,true,2,"construction","","",false,false,false,false,0,"tower",false,false,0,0,0},
  {"trader","商人",40,0,0,0,0,false,0,true,2,"","trade","",false,false,false,false,0,"",false,false,0,0,0},
  {"militaryengineer","军工兵",85,0,0,0,0,false,0,true,2,"apprenticeship","","",false,false,false,false,0,"",false,false,0,3,0},
  {"balloon","观察气球",120,0,0,0,0,false,0,true,2,"flight","","",false,false,false,false,0,"spotter",false,false,0,0,0},
  {"observationdrone","侦察无人机",180,0,0,0,0,false,0,true,3,"robotics","","",false,false,false,false,0,"spotter",false,false,0,0,0},
  {"helicopter","直升机",265,96,0,0,0,false,0,false,6,"composites","","aluminum",true,false,false,false,0,"",false,false,0,0,12},
  {"giantdeathrobot","巨型战斗机甲",650,135,135,3,0,false,0,false,4,"fusion","","uranium",false,false,false,false,0,"",false,false,0,0,16},
  {"archaeologist","考古学家",150,0,0,0,0,false,0,true,3,"","naturalhistory","",false,false,false,false,0,"",false,false,0,3,0},
  {"naturalist","自然学家",180,0,0,0,0,false,0,true,3,"","conservation","",false,false,false,false,0,"",false,false,0,1,0},
  {"rockband","摇滚乐队",200,0,0,0,0,false,0,true,3,"","coldwar","",false,false,false,false,0,"",false,false,0,3,0},
  {"guru","上师",90,0,0,0,0,false,0,true,3,"","theology","",false,false,false,false,0,"",false,true,0,3,0},
  {"warriormonk","武僧",90,42,0,0,0,false,0,false,3,"","theology","",false,false,false,false,0,"",false,false,0,0,4.2},
  {"fighter","老式战斗机",180,58,80,6,2,false,0,false,1,"flight","","aluminum",false,true,true,false,0,"",false,false,0,0,10},
  {"jetfighter","喷气战斗机",260,76,100,12,2,false,0,false,1,"advflight","","aluminum",false,true,true,false,0,"",false,false,0,0,12},
  {"stealthfighter","隐身战斗机",340,94,120,12,2,false,0,false,1,"robotics","","aluminum",false,true,true,false,0,"",false,false,0,0,14},
  {"stealthbomber","隐身轰炸机",400,86,115,16,2,true,4,false,1,"robotics","","aluminum",false,false,false,false,0,"",false,false,0,0,14},
  {"antiair","高射炮",140,45,72,4,0,false,0,false,2,"flight","","",false,true,true,false,0,"",false,false,0,0,10},
  {"sam","防空导弹",220,65,105,6,0,false,0,false,3,"guidance","","",false,true,true,false,0,"",false,false,0,0,14},
  {"aircraftcarrier","航空母舰",360,70,0,0,1,false,0,false,4,"combinedarms","","oil",false,false,false,false,2,"",false,false,0,0,12},
  {"camelrider","骆驼骑兵",84,47,0,0,0,false,0,false,4,"stirrups","","",true,false,false,false,0,"",false,false,0,0,5},
  {"journalist","新闻采访团",90,0,0,0,0,false,0,true,4,"","media","",false,false,false,false,0,"",false,false,0,2,0},
  {"autonomousinfantry","自主作战机器人",290,112,0,0,0,false,0,false,3,"ai","","",false,false,false,false,0,"",false,false,0,0,0},
  {"swarmdrone","蜂群无人机",125,36,62,10,2,true,4,false,1,"ai","","",false,false,false,false,0,"",false,false,0,0,16},
  {"qin_crossbow","秦锐士·强弩阵",72,32,46,2,0,false,0,false,2,"machinery","","",false,false,false,false,0,"",false,false,0,0,5},
  {"han_cavalry","羽林骠骑",58,39,0,0,0,false,0,false,5,"horseback","","horses",true,false,false,false,0,"",false,false,0,0,4.2},
  {"xuanjia_knight","玄甲铁骑",88,54,0,0,0,false,0,false,4,"stirrups","","horses",true,false,false,false,0,"",false,false,0,0,5},
  {"wuju_guard","武举神策军",75,49,0,0,0,false,0,false,2,"apprenticeship","","iron",false,false,false,false,0,"",true,false,0,0,5},
  {"hwacha","神机箭火厢车",76,24,50,2,0,false,0,false,2,"machinery","","",false,false,false,false,0,"",false,false,0,0,5},
  {"hatamoto_samurai","旗本武士",78,50,0,0,0,false,0,false,2,"apprenticeship","","iron",false,false,false,false,0,"",false,false,0,0,5},
  {"hetairoi","伙友骑兵",58,39,0,0,0,false,0,false,4,"horseback","","horses",true,false,false,false,0,"",false,false,0,0,4.2},
  {"roman_legion","罗马军团",60,42,0,0,0,false,0,false,2,"ironwork","","iron",false,false,false,false,0,"",false,false,0,1,4.2},
  {"praetorian_guard","禁卫军团",58,40,0,0,0,false,0,false,2,"ironwork","","iron",false,false,false,false,0,"",false,false,0,0,4.2},
  {"athenian_trireme","雅典三列桨战船",44,34,0,0,1,false,0,false,4,"sailing","","",false,false,false,false,0,"",false,false,0,0,3.6},
  {"persian_immortal","波斯不死军",58,36,32,2,0,false,0,false,2,"ironwork","","iron",false,false,false,false,0,"",false,false,0,0,4.2},
  {"scythed_chariot","波斯战车骑兵",56,38,0,0,0,false,0,false,4,"horseback","","horses",true,false,false,false,0,"",false,false,0,0,4.2},
  {"ptolemaic_flagship","托勒密皇家巨舰",46,35,0,0,1,false,0,false,3,"sailing","","",false,false,false,false,0,"",false,false,0,0,3.6},
  {"punt_expedition_ship","红海远航船",42,31,0,0,1,false,0,false,4,"sailing","","",false,false,false,false,0,"",false,false,0,0,3.6},
  {"maryannu_chariot","玛丽亚努战车弓手",52,28,36,2,0,false,0,false,4,"wheel","","",true,false,false,false,0,"",false,false,0,0,3.6},
  {"dharma_elephant","法轮护法象",72,48,0,0,0,false,0,false,2,"militarytactics","","",false,false,false,false,0,"",false,false,0,0,5},
  {"maurya_war_elephant","孔雀装甲战象",64,43,0,0,0,false,0,false,3,"horseback","","",true,false,false,false,0,"",false,false,0,0,4.2},
  {"mamluk_knight","马穆鲁克重骑兵",90,52,0,0,0,false,0,false,4,"stirrups","","horses",true,false,false,false,0,"",false,false,0,0,5},
  {"janissary","苏丹亲兵",85,62,0,0,0,false,0,false,2,"gunpowder","","niter",false,false,false,false,0,"",false,false,0,0,6},
  {"keshig","怯薛骑射手",82,42,48,2,0,false,0,false,5,"castles","","horses",true,false,false,false,0,"",false,false,0,0,5},
  {"mandekalu_cavalry","曼德卡鲁骑兵",88,51,0,0,0,false,0,false,4,"stirrups","","horses",true,false,false,false,0,"",false,false,0,0,5},
  {"zulu_impi","祖鲁伊姆皮战士",58,47,0,0,0,false,0,false,3,"militarytactics","","",false,false,false,false,0,"",false,false,0,0,5},
  {"sea_dog","海狗私掠巡航舰",125,57,70,3,1,false,0,false,5,"steam","","niter",false,false,false,false,0,"",false,false,0,0,8},
  {"cossack","哥萨克骑兵",135,75,0,0,0,false,0,false,5,"militaryscience","","horses",true,false,false,false,0,"",false,false,0,0,8},
  {"warakaq","瓦拉卡投石手",74,30,44,2,0,false,0,false,3,"machinery","","",false,false,false,false,0,"",false,false,0,0,5},
  {"great_person","伟人",0,0,0,0,0,false,0,true,3,"","","",false,false,false,false,0,"",false,false,0,0,0},
  {"great_admiral","大海军家",0,0,0,0,1,false,0,true,3,"","","",false,false,false,false,0,"",false,false,0,0,0},
}; return t; }
struct BuildingDef { const char* key; const char* name; double cost; int kind; const char* tech; const char* civic; const char* requires; double food; double production; double gold; double science; double culture; double faith; double tourism; };
inline const std::vector<BuildingDef>& buildingTable(){ static const std::vector<BuildingDef> t = {
  {"missilesilo","核弹发射井",280,1,"nuclearfission","","",0,0,0,0,0,0,0},
  {"barracks","军营",65,1,"bronze","","",0,2,0,0,0,0,0},
  {"monument","纪念碑",25,0,"","","",0,0,0,0,2,0,0},
  {"granary","粮仓",34,0,"pottery","","",2,0,0,0,0,0,0},
  {"walls","远古城墙",46,0,"masonry","","",0,0,0,0,0,0,0},
  {"campus","学院",55,1,"writing","","",0,0,0,2,0,0,0},
  {"holy","圣地",48,1,"astrology","","",0,0,0,0,0,3,0},
  {"theater","剧院广场",55,1,"","drama","",0,0,0,0,3,0,0},
  {"commercial","商业中心",58,1,"currency","","",0,0,4,0,0,0,0},
  {"harbor","港口",60,1,"celestial","","",1,0,3,0,0,0,0},
  {"industrial","工业区",68,1,"apprenticeship","","",0,3,0,0,0,0,0},
  {"aqueduct","水渠",54,1,"engineering","","",1,0,0,0,0,0,0},
  {"spaceport","航天中心",160,1,"rocketry","","",0,0,0,3,0,0,0},
  {"airport","机场",105,1,"flight","","",0,0,0,0,0,0,6},
  {"library","图书馆",36,0,"","","campus",0,0,0,3,0,0,0},
  {"university","大学",62,0,"education","","library",0,0,0,5,0,0,0},
  {"lab","研究实验室",100,0,"electricity","","university",0,0,0,8,0,0,0},
  {"nuclear","核能实验室",115,0,"atomic","","lab",0,3,0,7,0,0,0},
  {"shrine","神社",30,0,"","","holy",0,0,0,0,0,3,0},
  {"temple","寺庙",56,0,"","theology","shrine",0,0,0,0,2,5,0},
  {"amphitheater","圆形剧场",40,0,"","","theater",0,0,0,0,4,0,2},
  {"museum","艺术馆",75,0,"","humanism","amphitheater",0,0,0,0,5,0,6},
  {"archaeological_museum","考古博物馆",75,0,"","humanism","amphitheater",0,0,0,0,5,0,6},
  {"market","市场",42,0,"","","commercial",0,0,5,0,0,0,0},
  {"bank","银行",72,0,"banking","","market",0,0,8,0,0,0,0},
  {"lighthouse","灯塔",38,0,"","","harbor",2,0,2,0,0,0,0},
  {"workshop","工坊",48,0,"","","industrial",0,4,0,0,0,0,0},
  {"factory","工厂",85,0,"industrial","","workshop",0,7,0,0,0,0,0},
  {"watermill","水磨",42,0,"mathematics","","",2,2,0,0,0,0,0},
  {"medievalwalls","中世纪城墙",90,0,"buttress","","walls",0,0,0,0,1,0,0},
  {"renaissancewalls","文艺复兴城墙",115,0,"siege","","medievalwalls",0,0,0,0,1,0,0},
  {"shipyard","造船厂",90,0,"massproduction","","lighthouse",0,5,0,0,0,0,0},
  {"sewer","下水道",85,0,"sanitation","","",2,0,0,0,0,0,0},
  {"exchange","证券交易所",110,0,"economics","","bank",0,0,12,0,0,0,0},
  {"steelwalls","混凝土军事化城墙",170,0,"combinedarms","","renaissancewalls",0,2,0,0,0,0,0},
  {"broadcast","广播中心",110,0,"radio","","museum",0,0,0,0,8,0,8},
  {"powerplant","核电站",160,0,"nuclearfission","","factory",0,12,0,0,0,0,0},
  {"coalplant","燃煤发电站",115,0,"steam","","factory",0,8,0,0,0,0,0},
  {"oilplant","燃油发电站",135,0,"combustion","","factory",0,10,0,0,0,0,0},
  {"dam","水坝",100,1,"buttress","","",1,0,0,0,0,0,0},
  {"reservoir","蓄水库",70,0,"engineering","","",2,0,0,0,0,0,0},
  {"floodbarrier","防洪屏障",150,0,"computers","","",0,0,0,0,0,0,0},
  {"hydroplant","水力发电站",175,0,"electricity","","dam",0,14,0,0,0,0,0},
  {"windplant","风力发电站",185,0,"computers","","factory",0,14,0,0,0,0,0},
  {"solarplant","太阳能发电站",195,0,"satellites","","factory",0,15,0,0,0,0,0},
  {"seaport","海港码头",125,0,"electricity","","shipyard",0,3,6,0,0,0,0},
  {"entertainment","娱乐中心",65,1,"","games","",0,0,0,0,3,0,0},
  {"waterpark","水上乐园",78,1,"","naturalhistory","",0,0,0,0,0,0,0},
  {"ferriswheel","摩天轮",88,0,"","naturalhistory","waterpark",0,0,0,0,0,0,2},
  {"aquarium","水族馆",126,0,"","naturalhistory","ferriswheel",0,0,0,0,0,0,0},
  {"aquaticscenter","水上运动中心",158,0,"","professional","aquarium",0,0,0,0,0,0,0},
  {"opera","歌剧院",90,0,"","opera","amphitheater",0,0,0,0,7,0,5},
  {"neighborhood","社区",100,1,"","urbanization","",2,0,0,0,0,0,0},
  {"nationalpark","国家公园",120,1,"","conservation","",0,0,0,0,4,0,12},
  {"stadium","体育场",120,0,"","professional","entertainment",0,0,0,0,8,0,6},
  {"govplaza","政府广场",65,1,"","workforce","",0,0,0,0,2,0,0},
  {"ancestralhall","祖祠",90,0,"","feudalism","govplaza",0,0,0,0,2,0,0},
  {"warlords_throne","督军宝座",95,0,"","feudalism","govplaza",0,2,0,0,0,0,0},
  {"foreignministry","外交部",110,0,"","diplomacy","govplaza",0,0,2,0,2,0,0},
  {"diplomatic_quarter","外交区",75,1,"","civilservice","",0,0,0,0,2,0,0},
  {"consulate","领事馆",95,0,"","diplomacy","diplomatic_quarter",0,0,0,0,2,0,0},
  {"chancery","大使办公厅",135,0,"","enlightenment","consulate",0,0,0,2,2,0,0},
  {"preserve","保护区",65,1,"","mysticism","",0,0,0,0,2,0,0},
  {"grove","林地",85,0,"","mysticism","preserve",1,0,0,0,0,2,0},
  {"sanctuary","自然圣所",145,0,"","conservation","grove",0,0,0,0,2,0,4},
  {"canal","运河",110,1,"steam","","",0,0,2,0,0,0,0},
  {"datacenter","数据中心",165,0,"bigdata","","lab",0,0,0,4,0,0,0},
  {"cybercommand","网络司令部",150,0,"cybersecurity","","barracks",0,0,0,0,0,0,0},
  {"mediahub","融媒体中心",145,0,"internet","","broadcast",0,0,0,0,4,0,4},
  {"great_wall_bastion","长城戍堡",42,0,"masonry","","",0,0,1,0,2,0,0},
  {"salt_iron_office","盐铁官署",40,0,"","","commercial",0,2,5,0,0,0,0},
  {"honglu_pavilion","鸿胪寺",38,0,"","","theater",0,0,3,0,4,0,2},
  {"mingtang_hall","洛阳明堂",54,0,"","theology","shrine",0,0,0,2,4,5,0},
  {"jiphyeonjeon","集贤殿书院",58,0,"education","","library",0,0,0,6,2,0,0},
  {"tenshu_keep","天守阁城町",85,0,"buttress","","walls",0,2,0,0,2,0,0},
  {"basilikoi_paides","皇家卫队学堂",60,1,"bronze","","",0,2,0,2,0,0,0},
  {"triumphal_forum","凯旋广场",25,0,"","","",0,0,2,0,2,0,0},
  {"roman_bath","罗马公共浴场",45,1,"engineering","","",2,1,0,0,2,0,0},
  {"acropolis_odeon","卫城露天剧场",38,0,"","","theater",0,0,0,0,5,0,4},
  {"pairidaeza_garden","波斯天园",55,1,"","games","",0,0,3,0,3,0,2},
  {"satraps_court","总督行省宫",68,0,"banking","","market",0,2,9,0,2,0,0},
  {"ptolemaic_mouseion","亚历山大缪斯学园",34,0,"","","campus",0,0,0,3,2,0,2},
  {"mortuary_temple","阿蒙神庙香园",28,0,"","","holy",0,0,0,0,2,4,0},
  {"obelisk","太阳神方尖碑",25,0,"","","",0,0,0,0,2,2,0},
  {"edict_pillar","法敕石柱",25,0,"","","",1,0,0,0,2,2,0},
  {"maurya_stepwell","阶梯水井",40,0,"mathematics","","",3,2,0,0,0,1,0},
  {"ayyubid_madrasa","阿尤布经学院",60,0,"education","","library",0,0,0,6,0,3,0},
  {"grand_bazaar","大巴扎集市",66,0,"banking","","market",0,2,10,0,0,0,0},
  {"mongol_ordu","斡耳朵军帐",60,1,"bronze","","",0,2,2,0,1,0,0},
  {"suguba_market","苏古巴大巴扎",38,0,"","","commercial",0,0,6,0,0,2,0},
  {"ikanda","伊坎达王室军寨",45,1,"bronze","","",0,2,1,0,1,0,0},
  {"royal_dockyard","皇家海军船坞",80,0,"massproduction","","lighthouse",0,6,4,0,0,0,0},
  {"peter_arsenal","珍品院与兵工厂",45,0,"","","industrial",0,4,0,3,2,0,0},
  {"inca_tambo","印加驿站粮库",32,0,"pottery","","",3,2,0,0,0,0,0},
}; return t; }
struct WonderDef { const char* key; const char* name; double cost; int era; const char* tech; const char* civic; };
inline const std::vector<WonderDef>& wonderTable(){ static const std::vector<WonderDef> t = {
  {"pyramids","吉萨大金字塔",100,0,"masonry",""},
  {"greatlibrary","亚历山大大图书馆",125,1,"writing",""},
  {"colosseum","罗马大斗兽场",130,1,"","drama"},
  {"oracle","德尔斐神谕所",110,1,"","mysticism"},
  {"observatory","乌鲁伯格天文台",180,3,"astronomy",""},
  {"forbidden","紫禁城",190,3,"","exploration"},
  {"eiffel","埃菲尔铁塔",230,4,"steel",""},
  {"oxford","牛津大学",210,2,"education",""},
  {"stonehenge","巨石阵",90,0,"astrology",""},
  {"hanging_gardens","空中花园",95,0,"irrigation",""},
  {"halicarnassus","摩索拉斯王陵墓",105,0,"masonry",""},
  {"great_ziggurat","乌尔大塔庙",110,0,"pottery",""},
  {"temple_of_artemis","阿耳忒弥斯神庙",110,0,"archery",""},
  {"knossos_palace","克诺索斯王宫",110,0,"sailing",""},
  {"karnak","卡纳克神庙群",115,0,"masonry",""},
  {"great_lighthouse","亚历山大灯塔",120,1,"celestial",""},
  {"colossus","罗德岛巨像",120,1,"shipbuilding",""},
  {"parthenon","帕特农神庙",130,1,"","drama"},
  {"petra","佩特拉古城",135,1,"mathematics",""},
  {"terracotta_army","秦始皇兵马俑",140,1,"","training"},
  {"mahabodhi_temple","大菩提寺",140,1,"","theology"},
  {"teotihuacan_sun_pyramid","特奥蒂瓦坎太阳金字塔",140,1,"engineering",""},
  {"nalanda","那烂陀大寺",140,1,"","recordedhistory"},
  {"pantheon_rome","罗马万神殿",140,1,"engineering",""},
  {"weiyang_palace","未央宫",145,1,"construction",""},
  {"hagia_sophia","圣索菲亚大教堂",160,2,"","theology"},
  {"mont_saint_michel","圣米歇尔山",165,2,"","divine"},
  {"dayan_pagoda","大雁塔",165,2,"","theology"},
  {"chichen_itza","奇琴伊察",170,2,"","guilds"},
  {"borobudur","婆罗浮屠",170,2,"buttress",""},
  {"great_zimbabwe","大津巴布韦",170,2,"","guilds"},
  {"notre_dame","巴黎圣母院",170,2,"buttress",""},
  {"angkor_wat","吴哥窟",175,2,"","civilservice"},
  {"himeji_castle","姬路城",175,2,"castles",""},
  {"alhambra","阿尔罕布拉宫",180,2,"castles",""},
  {"torre_de_belem","贝伦塔",175,3,"cartography",""},
  {"taj_mahal","泰姬陵",180,3,"","humanism"},
  {"potala_palace","布达拉宫",185,3,"","theology"},
  {"venetian_arsenal","威尼斯军械库",190,3,"massproduction",""},
  {"st_peters","圣伯多禄大殿",200,3,"","reform"},
  {"temple_of_heaven","北京天坛",210,3,"","divine"},
  {"sankore_madrasa","桑科尔伊斯兰学校",210,3,"","humanism"},
  {"saint_basil","圣瓦西里主教座堂",210,3,"","reform"},
  {"machu_picchu","马丘比丘",215,3,"astronomy",""},
  {"topkapi_palace","托普卡帕宫",215,3,"gunpowder",""},
  {"hermitage","冬宫埃尔米塔日博物馆",210,4,"","humanism"},
  {"big_ben","大本钟",215,4,"economics",""},
  {"ruhr_valley","鲁尔山谷",220,4,"industrial",""},
  {"statue_of_liberty","自由女神像",225,4,"","nationalism"},
  {"cristo_redentor","救世基督像",235,4,"","media"},
  {"brandenburg_gate","勃兰登堡门",260,4,"","nationalism"},
  {"louvre","卢浮宫",260,4,"","humanism"},
  {"summer_palace","北京颐和园",260,4,"","conservation"},
  {"brooklyn_bridge","布鲁克林大桥",265,4,"steam",""},
  {"mount_rushmore","总统山",250,5,"","media"},
  {"broadway","百老汇",255,5,"","media"},
  {"panama_canal","巴拿马运河",260,5,"steam","urbanization"},
  {"golden_gate","金门大桥",270,5,"combustion",""},
  {"empire_state","帝国大厦",320,5,"steel",""},
  {"sagrada_familia","圣家宗座圣殿",320,5,"","opera"},
  {"hoover_dam","胡佛大坝",330,5,"electricity",""},
  {"sydney_opera","悉尼歌剧院",280,6,"","opera"},
  {"cern_lhc","大型强子对撞机",420,6,"nuclearfission",""},
  {"burj_khalifa","哈利法塔",420,6,"telecommunications",""},
  {"bletchley_park","布莱切利园",300,5,"radio",""},
  {"fast_telescope","中国天眼",460,7,"bigdata",""},
  {"three_gorges_dam","三峡大坝",480,7,"robotics",""},
  {"svalbard_vault","斯瓦尔巴全球种子库",420,7,"","climateaccord"},
  {"iter_reactor","国际热核聚变实验堆",520,8,"fusion",""},
}; return t; }
struct ImprovementDef { const char* key; const char* name; };
inline const std::vector<ImprovementDef>& improvementTable(){ static const std::vector<ImprovementDef> t = {
  {"farm","农场"},
  {"mine","矿山"},
  {"pasture","牧场"},
  {"camp","营地"},
  {"quarry","采石场"},
  {"plantation","种植园"},
  {"fishery","渔场"},
  {"well","油井"},
  {"lumbermill","伐木场"},
}; return t; }
struct ProjectDef { const char* key; const char* name; double cost; const char* tech; const char* civic; const char* building; bool nationalProgram; bool repeatable; int stage; };
inline const std::vector<ProjectDef>& projectTable(){ static const std::vector<ProjectDef> t = {
  {"repair_outer_defenses","修复外防",50,"","","",false,false,0},
  {"carbonrecapture","碳捕集",120,"computers","conservation","factory",false,false,0},
  {"manhattan","曼哈顿计划",540,"nuclearfission","","",true,false,0},
  {"atomicbomb","原子弹",700,"nuclearfission","","",false,false,0},
  {"ivy","常春藤计划",820,"fusion","","",true,false,0},
  {"hydrogenbomb","氢弹",1050,"fusion","","",false,false,0},
  {"research","科研资助",45,"","","campus",false,true,0},
  {"festival","文化节",45,"","","theater",false,true,0},
  {"prayer","朝圣仪式",40,"","","holy",false,true,0},
  {"satellite","发射人造卫星",150,"satellites","","spaceport",false,false,1},
  {"moon","载人登月",220,"satellites","","spaceport",false,false,2},
  {"colony","外星殖民",300,"nanotech","","spaceport",false,false,3},
  {"mars_colony","火星殖民",120,"robotics","","spaceport",false,false,3},
  {"exoplanet","发射系外远征",210,"nanotech","","spaceport",false,false,4},
  {"ground_laser","地面激光站",265,"lasers","","spaceport",false,false,0},
  {"orbital_laser","轨道激光站",290,"fusion","","spaceport",false,false,0},
}; return t; }
struct ResourceDef { const char* key; const char* name; int category; const char* tech; };
inline const std::vector<ResourceDef>& resourceTable(){ static const std::vector<ResourceDef> t = {
  {"wheat","小麦",3,""},
  {"cattle","牛群",3,""},
  {"deer","鹿群",3,""},
  {"fish","鱼群",3,""},
  {"crabs","螃蟹",3,""},
  {"turtles","海龟",2,""},
  {"stone","石材",3,""},
  {"copper","铜矿",3,""},
  {"iron","铁矿",1,"bronze"},
  {"horses","马匹",1,"animal"},
  {"gold","黄金",2,""},
  {"gems","宝石",2,""},
  {"spices","香料",2,""},
  {"silk","丝绸",2,""},
  {"oil","石油",1,"combustion"},
  {"uranium","铀矿",1,"atomic"},
  {"niter","硝石",1,"gunpowder"},
  {"coal","煤炭",1,"industrial"},
  {"aluminum","铝矿",1,"flight"},
}; return t; }
struct ImprovementInfo { std::vector<std::string> requires; };
inline const std::unordered_map<std::string, TechDef>& techMap(){ static const std::unordered_map<std::string,TechDef> m=[](){std::unordered_map<std::string,TechDef> o;for(const auto& x:techTable())o[x.key]=x;return o;}(); return m; }
inline const std::unordered_map<std::string, CivicDef>& civicMap(){ static const std::unordered_map<std::string,CivicDef> m=[](){std::unordered_map<std::string,CivicDef> o;for(const auto& x:civicTable())o[x.key]=x;return o;}(); return m; }
inline const std::unordered_map<std::string, UnitDef>& unitMap(){ static const std::unordered_map<std::string,UnitDef> m=[](){std::unordered_map<std::string,UnitDef> o;for(const auto& x:unitTable())o[x.key]=x;return o;}(); return m; }
inline const std::unordered_map<std::string, BuildingDef>& buildingMap(){ static const std::unordered_map<std::string,BuildingDef> m=[](){std::unordered_map<std::string,BuildingDef> o;for(const auto& x:buildingTable())o[x.key]=x;return o;}(); return m; }
inline const std::unordered_map<std::string, WonderDef>& wonderMap(){ static const std::unordered_map<std::string,WonderDef> m=[](){std::unordered_map<std::string,WonderDef> o;for(const auto& x:wonderTable())o[x.key]=x;return o;}(); return m; }
inline const std::unordered_map<std::string, ProjectDef>& projectMap(){ static const std::unordered_map<std::string,ProjectDef> m=[](){std::unordered_map<std::string,ProjectDef> o;for(const auto& x:projectTable())o[x.key]=x;return o;}(); return m; }
inline const std::unordered_map<std::string, ResourceDef>& resourceMap(){ static const std::unordered_map<std::string,ResourceDef> m=[](){std::unordered_map<std::string,ResourceDef> o;for(const auto& x:resourceTable())o[x.key]=x;return o;}(); return m; }
} // namespace nemesis

#endif
#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <iostream>
#include <iterator>
#include <limits>
#include <map>
#include <set>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <vector>

namespace nemesis {
using civ::Json;

// ---------------------------------------------------------------------------
// 基础工具
// ---------------------------------------------------------------------------
static inline double num(const Json& j, double d = 0.0) { return j.num(d); }
static inline int integ(const Json& j, int d = 0) { return j.integer(d); }
static inline bool flag(const Json& j, bool d = false) { return j.flag(d); }
static inline std::string str(const Json& j, const char* d = "") { return j.str(d); }
static inline bool isNum(const Json& j) { return j.type == Json::Number; }
static inline bool isArr(const Json& j) { return j.type == Json::Array; }
static inline bool hasField(const Json& j, const char* k) { return j.contains(k); }
static inline double clampd(double v, double lo, double hi) { return v < lo ? lo : (v > hi ? hi : v); }
static inline int clampi(int v, int lo, int hi) { return v < lo ? lo : (v > hi ? hi : v); }

static bool oneOf(const std::string& v, std::initializer_list<const char*> list) {
    for (const char* c : list) if (v == c) return true;
    return false;
}

static bool isReligiousKind(const std::string& k) {
    return oneOf(k, {"missionary", "apostle", "inquisitor", "guru"});
}
static bool isMedicalKind(const std::string& k) {
    return oneOf(k, {"herbalist", "surgeon", "fieldmedic", "ambulance"});
}
static bool isSupportKind(const std::string& k) {
    return oneOf(k, {"batteringram", "siegetower", "balloon", "observationdrone"});
}
static bool isCivilianKind(const std::string& k) {
    auto it = unitMap().find(k);
    if (it != unitMap().end()) return it->second.civilian;
    return oneOf(k, {"settler", "builder", "trader", "envoy", "great_person", "great_admiral",
                     "herbalist", "surgeon", "fieldmedic", "ambulance", "archaeologist", "naturalist",
                     "rockband", "militaryengineer", "batteringram", "siegetower", "balloon",
                     "observationdrone", "missionary", "apostle", "inquisitor", "guru", "journalist"});
}
static bool isNavalKind(const std::string& k) {
    auto it = unitMap().find(k);
    return it != unitMap().end() && it->second.domain == 1;
}
static bool isAirKind(const std::string& k) {
    auto it = unitMap().find(k);
    return it != unitMap().end() && it->second.domain == 2;
}

// ---------------------------------------------------------------------------
// 每个席位一个 Bot 实例（常驻进程跨回合保留缓存；关键状态写入 memory）
// ---------------------------------------------------------------------------
struct Bot {
    const Json& obs;
    const Json* player = nullptr;
    const Json* plan = nullptr;

    int pid = 0, turn = 1, maxTurns = 650;
    int W = 0, H = 0;
    bool wraps = false;

    double gold = 0, faith = 0, committedGold = 0, committedFaith = 0;
    double grossGold = 0, projectedUpkeep = 0, arrears = 0, reserve = 0, projectedNet = 0;
    double scienceIncome = 0, cultureIncome = 0, goldIncome = 0, prodIncome = 0, foodIncome = 0, faithIncome = 0;
    double tourism = 0;

    std::string goal = "science";
    double wScience = 1, wCulture = 1, wGrowth = 1, wCommerce = 1, wIndustry = 1, wFaith = .6, wAggression = .5, wNaval = .2;
    int maxCities = 6;
    int era = 0;
    int leaderScore = 0;

    // 索引
    std::unordered_map<int, const Json*> tileById, cityById, unitById, enemyById, oppById;
    std::unordered_map<long long, int> coordId;
    std::unordered_map<int, int> unitPos;            // 本方单位当前/计划位置
    std::vector<const Json*> ownCities, ownUnits, enemies;
    std::unordered_map<int, std::vector<const Json*>> enemyCitiesKnown; // owner -> remembered/visible cities
    std::unordered_map<int, const Json*> enemyCityById;                 // city id -> remembered city json
    std::set<int> atWar;                              // -1 蛮族 + 交战国 id
    std::set<int> metOpponents;

    // 统计
    int citiesCount = 0, totalPop = 0;
    int militaryCount = 0, landMil = 0, captureCount = 0, rangedCount = 0, siegeCount = 0, cavalryCount = 0;
    int navalCount = 0, airCount = 0, builderCount = 0, settlerCount = 0, traderCount = 0, scoutCount = 0;
    int medicCount = 0, supportCount = 0, religiousCount = 0, engineerCount = 0, archaeologistCount = 0;
    int pendingMil = 0, pendingCapture = 0, pendingSiege = 0, pendingRanged = 0, pendingSettlers = 0, pendingBuilders = 0;
    double ourPower = 0, armyPower = 0, reserveDefenders = 0;
    int warEnemiesCount = 0;
    bool warActive = false;
    int warTarget = -1;          // 当前主攻/交战的对手 id
    bool wantsNewWar = false;    // 本回合是否考虑宣战
    int newWarTarget = -1;
    int totalImprovements = 0;
    int workedImprovements = 0;
    bool defensiveCrisis = false;
    std::vector<int> threatenedCities; // 城市 id 受到直接威胁
    std::unordered_map<int, double> cityThreat; // cityId -> 最近敌军距离权重
    int ourWarWeariness = 0;
    int scoreLeaderId = -1;
    bool scienceVictoryOn = true;

    // 单位/城市角色
    std::unordered_set<int> workingBuilders;

    // 运行时预算
    double goldBudget = 0, faithBudget = 0;
    std::map<std::string, double> stockSpent;
    double stockCap = 90;
    std::unordered_map<int, double> allocatedDamage, allocatedWall, allocatedCityHp;
    std::unordered_set<int> reservedCaptures;
    std::set<std::pair<int, int>> reservedRoutes;
    std::unordered_set<int> orderedUnits;
    std::unordered_set<int> reservedNuclearCells;
    std::unordered_map<int, int> carrierUsed, airportUsed;
    std::unordered_map<int, double> cityUpkeep;

    // 记忆（跨回合）
    Json memOut;
    int memWarTarget = -1;
    int memWarStartCities = 0;
    std::unordered_map<int, int> memUnitLastTile;
    std::unordered_map<int, int> memUnitStuck;
    std::unordered_map<int, int> memUnitMission; // unit -> target tile
    std::unordered_map<int, std::string> memCityRole;

    // 候选订单
    std::vector<Json> orders;

    explicit Bot(const Json& o) : obs(o) {}

    // -----------------------------------------------------------------------
    // 几何
    // -----------------------------------------------------------------------
    static long long ckey(int q, int r) { return (static_cast<long long>(q) << 32) ^ static_cast<unsigned int>(r); }
    int normQ(int q) const {
        if (!wraps || W <= 0) return q;
        q %= W; if (q < 0) q += W; return q;
    }
    int tileIdAt(int q, int r) const {
        auto it = coordId.find(ckey(normQ(q), r));
        return it == coordId.end() ? -1 : it->second;
    }
    int hexDist(int a, int b) const {
        auto ia = tileById.find(a), ib = tileById.find(b);
        if (ia == tileById.end() || ib == tileById.end()) return 100;
        const Json& ta = *ia->second; const Json& tb = *ib->second;
        int aq = ta["q"].integer(), ar = ta["r"].integer(), bq = tb["q"].integer(), br = tb["r"].integer();
        auto d = [&](int shift) {
            int dq = aq - bq - shift, dr = ar - br;
            return (std::abs(dq) + std::abs(dr) + std::abs(dq + dr)) / 2;
        };
        if (!wraps) return d(0);
        return std::min({d(0), d(W), d(-W)});
    }
    int distToNearestOwnCity(int tile) const {
        int best = 100;
        for (const auto* c : ownCities) best = std::min(best, hexDist(tile, (*c)["tile"].integer()));
        return best;
    }
    const Json& tileAt(int id) const { static const Json empty; auto it = tileById.find(id); return it == tileById.end() ? empty : *it->second; }
    const Json& cityAt(int id) const { static const Json empty; auto it = cityById.find(id); return it == cityById.end() ? empty : *it->second; }
    const Json& unitAt(int id) const { static const Json empty; auto it = unitById.find(id); return it == unitById.end() ? empty : *it->second; }
    std::string baseKindOf(const Json& u) const {
        std::string b = u["baseItem"].str();
        return b.empty() ? u["type"].str() : b;
    }

    // -----------------------------------------------------------------------
    // 初始化与统计
    // -----------------------------------------------------------------------
    void init() {
        player = &obs["player"];
        plan = &obs["player"]["plan"];
        pid = (*player)["id"].integer();
        turn = obs["turn"].integer();
        maxTurns = obs["maxTurns"].integer(650);
        W = obs["world"]["width"].integer();
        H = obs["world"]["height"].integer();
        wraps = obs["world"]["wrapX"].flag() && W > 0;

        gold = (*player)["gold"].num();
        faith = (*player)["faith"].num();
        committedGold = (*player)["committedGold"].num();
        committedFaith = (*player)["committedFaith"].num();
        const auto& fin = (*player)["finance"];
        grossGold = fin["grossGold"].num((*player)["yields"]["gold"].num());
        projectedUpkeep = fin["projectedUpkeep"].num();
        arrears = fin["arrears"].num();
        reserve = fin["reserve"].num();
        // 引擎的 reserve 是 3 倍军饷；军队规模大时会锁死升级/采购。按收入设定更合理的储备上限。
        reserve = std::min(reserve, std::max(80.0, grossGold * 1.6));
        projectedNet = fin["projectedNet"].num(grossGold - projectedUpkeep);
        const auto& y = (*player)["yields"];
        scienceIncome = y["science"].num();
        cultureIncome = y["culture"].num();
        goldIncome = y["gold"].num();
        prodIncome = y["production"].num();
        foodIncome = y["food"].num();
        faithIncome = y["faith"].num();
        tourism = y["tourism"].num();

        const auto& stock = (*player)["strategicStock"];
        stockCap = stock["cap"].num(90.0);
        for (const auto& c : fin["cityCommitments"].array) cityUpkeep[c["id"].integer()] = c["upkeep"].num();

        for (const auto& t : obs["tiles"].array) {
            int id = t["id"].integer();
            tileById[id] = &t;
            coordId[ckey(normQ(t["q"].integer()), t["r"].integer())] = id;
        }
        for (const auto& c : obs["cities"].array) {
            int id = c["id"].integer();
            cityById[id] = &c;
            ownCities.push_back(&c);
        }
        for (const auto& u : obs["units"].array) {
            int id = u["id"].integer();
            unitById[id] = &u;
            unitPos[id] = u["tile"].integer();
            ownUnits.push_back(&u);
        }
        for (const auto& e : obs["enemies"].array) {
            enemyById[e["id"].integer()] = &e;
            enemies.push_back(&e);
        }
        for (const auto& o : obs["opponents"].array) {
            int id = o["id"].integer();
            oppById[id] = &o;
            metOpponents.insert(id);
            if (o["relation"]["status"].str() == "war") atWar.insert(id);
            for (const auto& c : o["cities"].array) {
                int cid = c["id"].integer();
                enemyCityById[cid] = &c;
                enemyCitiesKnown[id].push_back(&c);
            }
        }
        for (const auto& rc : obs["rememberedCities"].array) {
            int cid = rc["id"].integer();
            int owner = rc["owner"].integer(-1);
            if (owner >= 0 && owner != pid) {
                if (!enemyCityById.count(cid)) enemyCityById[cid] = &rc;
                auto& v = enemyCitiesKnown[owner];
                bool found = false;
                for (const auto* p : v) if ((*p)["id"].integer() == cid) { found = true; break; }
                if (!found) v.push_back(&rc);
            }
        }
        atWar.insert(-1);

        for (const auto& c : (*player)["pendingNuclearCells"].array) reservedNuclearCells.insert(c.integer());

        // 目标/权重
        goal = plan->operator[]("goal").str("science");
        wScience = (*plan)["weights"]["science"].num(1);
        wCulture = (*plan)["weights"]["culture"].num(1);
        wGrowth = (*plan)["weights"]["growth"].num(1);
        wCommerce = (*plan)["weights"]["commerce"].num(1);
        wIndustry = (*plan)["weights"]["industry"].num(1);
        wFaith = (*plan)["weights"]["faith"].num(.6);
        wAggression = (*plan)["weights"]["aggression"].num(.5);
        wNaval = (*plan)["weights"]["naval"].num(.2);
        maxCities = (*plan)["maxCities"].integer(6);
        scienceVictoryOn = (*plan)["scienceVictory"].flag(true);

        for (const auto& s : (*player)["techs"].array) {
            auto it = techMap().find(s.str());
            if (it != techMap().end()) era = std::max(era, it->second.era);
        }
        for (const auto& s : (*player)["civics"].array) {
            auto it = civicMap().find(s.str());
            if (it != civicMap().end()) era = std::max(era, it->second.era);
        }
    }

    void computeStats() {
        citiesCount = static_cast<int>(ownCities.size());
        totalPop = 0;
        for (const auto* c : ownCities) {
            totalPop += (*c)["population"].integer();
            const std::string item = (*c)["productionBaseItem"].str((*c)["production"]["item"].str());
            if (!item.empty()) {
                if (item == "settler") pendingSettlers++;
                else if (item == "builder") pendingBuilders++;
                if ((*c)["productionMilitary"].flag()) {
                    pendingMil++;
                    if ((*c)["productionCapture"].flag()) pendingCapture++;
                    if ((*c)["productionSiege"].flag()) pendingSiege++;
                }
            }
        }
        for (const auto& t : obs["tiles"].array) {
            if (t["owner"].integer(-1) == pid && !t["improvement"].isNull()) totalImprovements++;
        }
        for (const auto* u : ownUnits) {
            std::string kind = baseKindOf(*u);
            double hpFrac = clampd((*u)["hp"].num(100) / std::max(1.0, (*u)["maxHp"].num(100)), 0, 1);
            if (kind == "settler") settlerCount++;
            else if (kind == "builder") { builderCount++; workingBuilders.insert((*u)["id"].integer()); }
            else if (kind == "trader") traderCount++;
            else if (kind == "scout") scoutCount++;
            else if (isMedicalKind(kind)) medicCount++;
            else if (isSupportKind(kind)) supportCount++;
            else if (isReligiousKind(kind)) religiousCount++;
            else if (kind == "militaryengineer") engineerCount++;
            else if (kind == "archaeologist") archaeologistCount++;
            else if (kind == "envoy" || kind == "great_person" || kind == "great_admiral" || kind == "naturalist" || kind == "rockband" || kind == "journalist") {
                // 平民，不计入军力
            } else if (!isCivilianKind(kind)) {
                militaryCount++;
                double strength = std::max((*u)["strength"].num(), (*u)["ranged"].num() * 0.9);
                ourPower += strength * hpFrac;
                if ((*u)["domain"].str() == "land") {
                    landMil++;
                    armyPower += strength * hpFrac;
                }
                if ((*u)["canCapture"].flag()) captureCount++;
                if ((*u)["ranged"].flag() && !(*u)["siege"].flag()) rangedCount++;
                if ((*u)["siege"].flag()) siegeCount++;
                if (isNavalKind(kind)) navalCount++;
                if (isAirKind(kind)) airCount++;
                if (oneOf(kind, {"horseman", "heavychariot", "knight", "courser", "cuirassier", "cavalry", "tank", "modernarmor", "camelrider", "helicopter"})) cavalryCount++;
            }
        }
        // 战争状态与敌方城市统计
        warEnemiesCount = 0;
        warActive = false;
        warTarget = -1;
        double bestWarScore = -1e9;
        for (int id : atWar) {
            if (id < 0) continue;
            auto it = oppById.find(id);
            if (it == oppById.end() || !(*it->second)["alive"].flag(true)) continue;
            warEnemiesCount++;
            warActive = true;
            int nCities = static_cast<int>(enemyCitiesKnown[id].size());
            double score = nCities * 10.0 - 0.1 * 0;
            if (score > bestWarScore) { bestWarScore = score; warTarget = id; }
        }
        // 威胁评估
        defensiveCrisis = false;
        threatenedCities.clear();
        cityThreat.clear();
        for (const auto* c : ownCities) {
            int ct = (*c)["tile"].integer();
            double threat = 0;
            int nearest = 100;
            for (const auto* e : enemies) {
                if ((*e)["strength"].num() <= 0) continue;
                int o = (*e)["owner"].integer(-99);
                if (!atWar.count(o)) continue;
                int d = hexDist(ct, (*e)["tile"].integer());
                nearest = std::min(nearest, d);
                if (d <= 4) threat += ((*e)["strength"].num() > 0 ? 1.0 : 0.0) * (d <= 2 ? 3.0 : 1.0);
            }
            cityThreat[(*c)["id"].integer()] = threat;
            if (threat > 0 || (*c)["underSiege"].flag() || (*c)["hp"].num(200) < 150) {
                if (threat >= 2.0 || (*c)["underSiege"].flag() || (*c)["hp"].num(200) < 120) {
                    threatenedCities.push_back((*c)["id"].integer());
                    defensiveCrisis = true;
                }
            }
        }
        reserveDefenders = 0;
        for (const auto* u : ownUnits) {
            const std::string kind = baseKindOf(*u);
            if (isCivilianKind(kind) || kind == "scout") continue;
            if ((*u)["domain"].str() != "land") continue;
            if ((*u)["siege"].flag() || (*u)["airOnly"].flag()) continue;
            reserveDefenders += clampd((*u)["hp"].num(100) / std::max(1.0, (*u)["maxHp"].num(100)), 0, 1);
        }
        for (const auto* c : ownCities) {
            const std::string item = (*c)["productionBaseItem"].str((*c)["production"]["item"].str());
            if (!item.empty() && (*c)["productionMilitary"].flag() && !(*c)["productionSiege"].flag() &&
                (*c)["productionDomain"].str() == "land" && item != "scout") reserveDefenders += 1.0;
        }
        ourWarWeariness = (*player)["warWeariness"].integer(0);
        // 分数领先者
        leaderScore = 0;
        scoreLeaderId = -1;
        for (const auto& o : obs["opponents"].array) {
            int sc = o["score"].integer();
            if (sc > leaderScore) { leaderScore = sc; scoreLeaderId = o["id"].integer(); }
        }
    }

    // -----------------------------------------------------------------------
    // 记忆读取
    // -----------------------------------------------------------------------
    void loadMemory() {
        memOut = Json::obj();
        memOut["v"] = 1;
        const Json& m = obs["memory"]["nemesis"];
        if (m.type == Json::Object) {
            memWarTarget = m["warTarget"].integer(-1);
            memWarStartCities = m["warStartCities"].integer(0);
            for (const auto& kv : m["lastTile"].object) {
                int id = std::atoi(kv.first.c_str());
                memUnitLastTile[id] = kv.second.integer(-1);
            }
            for (const auto& kv : m["stuck"].object) {
                int id = std::atoi(kv.first.c_str());
                memUnitStuck[id] = kv.second.integer(0);
            }
            for (const auto& kv : m["mission"].object) {
                int id = std::atoi(kv.first.c_str());
                memUnitMission[id] = kv.second.integer(-1);
            }
            for (const auto& kv : m["cityRole"].object) {
                int id = std::atoi(kv.first.c_str());
                memCityRole[id] = kv.second.str();
            }
        }
        // 清理不存在的单位/城市
        for (auto it = memUnitLastTile.begin(); it != memUnitLastTile.end();) {
            if (!unitById.count(it->first)) it = memUnitLastTile.erase(it); else ++it;
        }
        for (auto it = memUnitStuck.begin(); it != memUnitStuck.end();) {
            if (!unitById.count(it->first)) it = memUnitStuck.erase(it); else ++it;
        }
        for (auto it = memUnitMission.begin(); it != memUnitMission.end();) {
            if (!unitById.count(it->first)) it = memUnitMission.erase(it); else ++it;
        }
        for (auto it = memCityRole.begin(); it != memCityRole.end();) {
            if (!cityById.count(it->first)) it = memCityRole.erase(it); else ++it;
        }
    }

    Json buildMemory() const {
        Json m = Json::obj();
        m["v"] = 1;
        m["bot"] = "NEMESIS";
        m["version"] = "1.0.0";
        m["author"] = "Devin (Cognition AI) · DeepSeek V4.1 Flash 1214 High";
        m["warTarget"] = warTarget >= 0 ? warTarget : memWarTarget;
        m["warStartCities"] = memWarStartCities;
        m["goal"] = goal;
        m["turn"] = turn;
        Json lastTile = Json::obj(), stuck = Json::obj(), mission = Json::obj(), cityRole = Json::obj();
        int n = 0;
        for (const auto& kv : memUnitLastTile) { if (++n > 96) break; lastTile[std::to_string(kv.first)] = kv.second; }
        n = 0;
        for (const auto& kv : memUnitStuck) { if (++n > 96) break; stuck[std::to_string(kv.first)] = kv.second; }
        n = 0;
        for (const auto& kv : memUnitMission) { if (++n > 96) break; mission[std::to_string(kv.first)] = kv.second; }
        n = 0;
        for (const auto& kv : memCityRole) { if (++n > 32) break; cityRole[std::to_string(kv.first)] = kv.second; }
        m["lastTile"] = lastTile;
        m["stuck"] = stuck;
        m["mission"] = mission;
        m["cityRole"] = cityRole;
        Json out = Json::obj();
        out["nemesis"] = m;
        return out;
    }

    // -----------------------------------------------------------------------
    // 行动辅助
    // -----------------------------------------------------------------------
    static void addOrder(std::vector<Json>& out, const Json& action) {
        Json a = action;
        a.object.erase("hint");
        a.object.erase("health");
        a.object.erase("distance");
        if (a["type"].str() != "sendEnvoy") a.object.erase("enemy");
        out.push_back(std::move(a));
    }
    static Json hintOf(const Json& a) { return a["hint"]; }

    // -----------------------------------------------------------------------
    // 战略参数
    // -----------------------------------------------------------------------
    int desiredArmyTarget = 6, desiredBuildersTarget = 2, desiredScoutsTarget = 2, cityTarget = 6;
    bool atWarHintSeen = false;
    std::unordered_map<int, const Json*> diploHintByOpp;

    void computeDoctrine() {
        // 城市目标：引擎 plan.maxCities 与自身发展节奏取较大值
        cityTarget = clampi(std::max(maxCities + 1, 6 + turn / 28), 6, 12);
        if (goal == "domination") cityTarget = std::max(cityTarget, 7);
        if (wGrowth > 1.7) cityTarget = std::min(12, cityTarget + 1);

        // 基础军力目标
        double baseArmy = citiesCount * 1.75 + 1.5;
        if (warActive) baseArmy += std::max(2.0, citiesCount * 0.35 + 1.0);
        if (defensiveCrisis) baseArmy += 2.0;
        if (goal == "domination" || wAggression > 1.2) baseArmy += std::max(1.0, citiesCount * 0.35);
        if (era >= 4) baseArmy *= 1.08;
        desiredArmyTarget = static_cast<int>(std::ceil(baseArmy));
        // 读引擎提示的军事目标，但设置上限，避免战时敌国可见大军把目标推高到拖垮经济
        for (const auto& a : obs["legalActions"].array) {
            if (a["type"].str() == "produce" && !a["hint"]["militaryTarget"].isNull()) {
                int hintTarget = a["hint"]["militaryTarget"].integer();
                int cap = citiesCount * 2 + 2 + (warActive ? 2 : 0);
                desiredArmyTarget = std::max(desiredArmyTarget, std::min(hintTarget, cap));
                break;
            }
        }
        // 常备军上限：防止无限扩军挤压经济
        desiredArmyTarget = std::min(desiredArmyTarget, std::max(6, citiesCount * 2 + (warActive ? 3 : 2)));
        // 财政不允许时抑制扩军
        if (projectedNet < -2.0 && gold < reserve + 40.0 && !defensiveCrisis) desiredArmyTarget = std::min(desiredArmyTarget, militaryCount);
        if (arrears > 0.01) desiredArmyTarget = std::min(desiredArmyTarget, std::max(2, militaryCount));

        desiredBuildersTarget = clampi(1 + citiesCount / 2 + (turn < 20 ? 1 : 0), 2, 6);
        if (totalImprovements < citiesCount * 3) desiredBuildersTarget = std::min(7, desiredBuildersTarget + 1);
        desiredScoutsTarget = turn < 28 ? 2 : (turn < 50 ? 1 : 0);

        // 外交提示索引（含对手军力评估）
        diploHintByOpp.clear();
        for (const auto& a : obs["legalActions"].array) {
            const std::string t = a["type"].str();
            if (a.contains("player") && a["hint"].contains("ourPower") && !a["hint"]["ourPower"].isNull()) {
                int oid = a["player"].integer(-2);
                if (oid >= 0) diploHintByOpp[oid] = &a;
            }
        }

        // 当前战争主目标：优先城市最少/最近/最弱的敌国
        if (warActive) {
            double best = -1e18;
            for (int id : atWar) {
                if (id < 0) continue;
                auto it = oppById.find(id);
                if (it == oppById.end() || !(*it->second)["alive"].flag(true)) continue;
                const Json* hint = nullptr;
                auto dh = diploHintByOpp.find(id);
                if (dh != diploHintByOpp.end()) hint = &(*dh->second)["hint"];
                double score = 0;
                int nCities = static_cast<int>(enemyCitiesKnown[id].size());
                score -= nCities * 2.0;
                if (hint) {
                    double their = (*hint)["theirPower"].num(100);
                    double ours = (*hint)["ourPower"].num(ourPower);
                    score += (ours / std::max(1.0, their)) * 30.0;
                    score -= (*hint)["distance"].num(20) * 1.2;
                }
                if (score > best) { best = score; warTarget = id; }
            }
            if (warTarget < 0) warTarget = memWarTarget;
            wantsNewWar = false;
            newWarTarget = -1;
            return;
        }

        // 和平时期：评估宣战机会；条件不足时保留为备战目标，先向边境集结
        wantsNewWar = false;
        newWarTarget = -1;
        double bestScore = 0;
        bool warReady = false;
        if (arrears <= 0.01 && (projectedNet > -8.0 || gold > 90.0) && militaryCount >= 4 && landMil >= 4 && captureCount >= 2) {
            for (const auto& a : obs["legalActions"].array) {
                if (a["type"].str() != "war") continue;
                const auto& h = a["hint"];
                if (h["religiousIndependence"].flag()) continue;
                if (!h.contains("ourPower") || h["ourPower"].isNull()) continue;
                int oid = a["player"].integer(-1);
                if (oid < 0 || !metOpponents.count(oid)) continue;
                auto oit = oppById.find(oid);
                if (oit == oppById.end() || !(*oit->second)["alive"].flag(true)) continue;
                const std::string status = (*oit->second)["relation"]["status"].str();
                if (status != "peace") continue;
                double our = h["ourPower"].num(ourPower);
                double their = std::max(1.0, h["theirPower"].num(100));
                double ratio = our / their;
                double empireRatio = h["empireRatio"].num(ratio);
                bool land = h["landTarget"].flag();
                bool sea = h["seaTarget"].flag();
                double distance = h["distance"].num(30);
                int otherWars = h["otherWars"].integer(0);
                int supply = static_cast<int>(h["supplyPenalty"].num(0));
                double nearby = h["nearbyPower"].num(0);
                double estimated = std::max(1.0, h["estimatedPower"].num(their));
                if (otherWars > 0 || supply > 30) continue;
                if (!land && !(sea && navalCount >= 2)) continue;
                if (distance > 20) continue;
                if (ratio < 1.02 && empireRatio < 1.02) continue;
                if (turn < 9 && ratio < 1.5) continue;
                if (h["opinion"].num(0) > 35) continue;
                double score = ratio * 35.0 + empireRatio * 10.0 - distance * 1.6 + (captureCount >= 3 ? 12.0 : 0.0);
                if (oid == scoreLeaderId) score += 18.0;
                const auto& ov = (*oit->second)["victory"];
                double vprog = std::max({ov["science"]["stage"].num(0) / 4.0,
                                         ov["culture"]["tourism"].num(0) / std::max(1.0, ov["culture"]["target"].num(1)),
                                         ov["religion"]["converted"].num(0) / std::max(1.0, ov["religion"]["total"].num(1))});
                if (vprog > 0.45) score += 25.0;
                if (h["warPlan"]["declare"].flag()) score += 12.0;
                if (h["opportunity"].num(0) > 0) score += 6.0;
                if (h["colonialEligible"].flag()) score += 8.0;
                // 宣战必须已有部队集结到目标附近且优势明显，避免远距离宣战后空耗战时经济
                bool strongEdge = (ratio >= 1.35 && empireRatio >= 1.20 && nearby >= estimated * 0.45 && distance <= 10.0);
                bool aiReady = h["warPlan"]["declare"].flag() && (ratio >= 1.20 || empireRatio >= 1.20) &&
                               nearby >= estimated * 0.42 && distance <= 9.0;
                bool earlyEdge = turn < 18 && ratio >= 1.20 && distance <= 7.0 && nearby >= estimated * 0.45;
                // 中后期不再轻易开辟新战场：除非优势很大或对手接近胜利
                if (turn > 55 && vprog < 0.45) {
                    strongEdge = ratio >= 1.60 && empireRatio >= 1.40 && nearby >= estimated * 0.55 && distance <= 9.0;
                    aiReady = false;
                }
                bool ready = (militaryCount >= std::max(4, static_cast<int>(desiredArmyTarget * 0.72))) && (strongEdge || aiReady || earlyEdge);
                if (score > bestScore) { bestScore = score; newWarTarget = oid; warReady = ready; }
            }
        }
        if (newWarTarget >= 0 && bestScore >= 34.0) {
            if (warReady) { wantsNewWar = true; warTarget = newWarTarget; }
            // 未就绪时保留 newWarTarget 作为集结目标，由单位向边境移动
        } else {
            newWarTarget = -1;
        }
    }

    // -----------------------------------------------------------------------
    // 科技 / 市政选择
    // -----------------------------------------------------------------------
    static double techDesire(const std::string& k) {
        static const std::unordered_map<std::string, double> m = {
            {"pottery", 94}, {"animal", 86}, {"mining", 90}, {"writing", 98}, {"irrigation", 68},
            {"masonry", 80}, {"bronze", 88}, {"archery", 82}, {"sailing", 48}, {"astrology", 42},
            {"wheel", 62}, {"currency", 92}, {"horseback", 68}, {"ironwork", 84}, {"engineering", 82},
            {"celestial", 46}, {"education", 98}, {"apprenticeship", 93}, {"machinery", 84},
            {"stirrups", 74}, {"printing", 82}, {"gunpowder", 84}, {"astronomy", 80}, {"construction", 62},
            {"shipbuilding", 40}, {"militarytactics", 70}, {"buttress", 56}, {"castles", 66},
            {"cartography", 42}, {"banking", 80}, {"massproduction", 74}, {"siege", 72},
            {"metalcasting", 72}, {"scientifictheory", 96}, {"militaryscience", 76}, {"sanitation", 68},
            {"rifling", 80}, {"economics", 76}, {"steel", 84}, {"refining", 74}, {"radio", 80},
            {"advflight", 68}, {"combinedarms", 86}, {"advballistics", 76}, {"nuclearfission", 54},
            {"telecommunications", 68}, {"satellites", 90}, {"lasers", 62}, {"robotics", 76},
            {"fusion", 50}, {"futuretech", 28}, {"composites", 80}, {"guidance", 82}, {"internet", 66},
            {"cybersecurity", 42}, {"bigdata", 62}, {"genetics", 60}, {"machinelearning", 62},
            {"ai", 74}, {"quantum", 56}, {"neurotech", 54}, {"smartcity", 58}, {"agi", 48}
        };
        auto it = m.find(k);
        return it == m.end() ? 55.0 : it->second;
    }
    static double civicDesire(const std::string& k) {
        static const std::unordered_map<std::string, double> m = {
            {"code", 95}, {"craftsmanship", 86}, {"trade", 90}, {"mysticism", 60}, {"empire", 86},
            {"state", 84}, {"drama", 88}, {"theology", 64}, {"feudalism", 80}, {"civilservice", 90},
            {"exploration", 72}, {"humanism", 84}, {"nationalism", 76}, {"economy", 80}, {"ideology", 82},
            {"media", 80}, {"globalization", 60}, {"militarytradition", 72}, {"workforce", 78},
            {"games", 70}, {"defensive", 68}, {"recordedhistory", 74}, {"training", 70},
            {"navaltradition", 38}, {"mercenaries", 68}, {"guilds", 80}, {"monarchy", 74},
            {"divine", 62}, {"reform", 68}, {"diplomacy", 82}, {"enlightenment", 80}, {"opera", 76},
            {"colonialism", 68}, {"urbanization", 80}, {"engineeringcorps", 74}, {"naturalhistory", 68},
            {"conservation", 60}, {"mobilization", 72}, {"suffrage", 74}, {"classstruggle", 62},
            {"totalitarian", 60}, {"coldwar", 58}, {"professional", 62}, {"rapiddeployment", 56},
            {"socialmedia", 58}, {"environmentalism", 50}, {"nearfuture", 40}, {"futurecivic", 28},
            {"infosociety", 60}, {"opensource", 58}, {"digitalsovereignty", 52}, {"attention", 50},
            {"climateaccord", 46}, {"algorithmic", 44}, {"ubi", 40}, {"posthuman", 36}
        };
        auto it = m.find(k);
        return it == m.end() ? 55.0 : it->second;
    }

    const Json* pickStudy(bool civic) const {
        const std::string type = civic ? "civic" : "research";
        const std::string cur = (*player)[type].str();
        const auto& prog = (*player)[civic ? "civicProgress" : "researchProgress"];
        const Json* best = nullptr;
        double bestScore = -1e18;
        double curScore = -1e18;
        for (const auto& a : obs["legalActions"].array) {
            if (a["type"].str() != type) continue;
            const auto& h = a["hint"];
            std::string item = a["item"].str();
            double base = civic ? civicDesire(item) : techDesire(item);
            double cost = std::max(1.0, h["effectiveCost"].num(h["cost"].num(50)));
            double progress = h["progress"].num(0);
            double completion = clampd(progress / cost, 0, 1);
            double score = base + h["strategicValue"].num(0) * 0.9 + (h["boosted"].flag() ? 14.0 : 0.0)
                + completion * 22.0 - cost * 0.035 + h["era"].integer(0) * 2.0
                + clampd(h["urgentValue"].num(0), 0, 90) * 1.2;
            // 终局前优先完成能赶在结束前落地的科技/市政
            double income = civic ? cultureIncome : scienceIncome;
            if (maxTurns > 0 && income > 0.05) {
                double turnsToFinish = (cost - progress) / income;
                double turnsLeft = static_cast<double>(maxTurns - turn + 1);
                if (turnsToFinish > turnsLeft) score -= 18.0 + (turnsToFinish - turnsLeft) * 1.5;
                else score += 8.0;
            }
            // 关键军事科技在战争期更值钱
            if (!civic) {
                if (warActive || wantsNewWar) {
                    if (oneOf(item, {"bronze", "ironwork", "archery", "horseback", "machinery", "stirrups",
                                     "gunpowder", "ballistics", "militaryscience", "rifling", "steel",
                                     "combustion", "combinedarms", "advballistics", "composites", "militarytactics", "castles"}))
                        score += 12.0;
                }
                // 解锁我们急需的胜利路线
                if (scienceVictoryOn && oneOf(item, {"satellites", "rocketry", "computers", "guidance", "nanotech"})) score += 10.0;
            }
            if (item == cur) { curScore = score; score += progress > 0 ? 4.0 : 0.0; }
            if (score > bestScore) { bestScore = score; best = &a; }
        }
        // 防止来回切换：当前研究已有进度时保持
        if (best && !cur.empty() && curScore > -1e17) {
            double curProg = prog[cur].num(0);
            if (curProg > 0 && curScore + 8.0 >= bestScore && (*best)["item"].str() != cur) {
                for (const auto& a : obs["legalActions"].array)
                    if (a["type"].str() == type && a["item"].str() == cur) return &a;
            }
        }
        return best;
    }

    // -----------------------------------------------------------------------
    // 生产评分
    // -----------------------------------------------------------------------
    static double itemBaseDesire(const std::string& item) {
        static const std::unordered_map<std::string, double> m = {
            {"campus", 116}, {"library", 96}, {"university", 120}, {"lab", 132}, {"nuclear", 118},
            {"commercial", 102}, {"market", 90}, {"bank", 98}, {"exchange", 108},
            {"theater", 98}, {"amphitheater", 90}, {"museum", 92}, {"archaeological_museum", 94},
            {"opera", 98}, {"broadcast", 104},
            {"industrial", 112}, {"workshop", 104}, {"factory", 120}, {"powerplant", 110}, {"coalplant", 96},
            {"oilplant", 100}, {"hydroplant", 108}, {"windplant", 104}, {"solarplant", 108}, {"dam", 80},
            {"holy", 62}, {"shrine", 60}, {"temple", 74}, {"preserve", 54}, {"grove", 62}, {"sanctuary", 76},
            {"harbor", 84}, {"lighthouse", 76}, {"shipyard", 82}, {"seaport", 86},
            {"granary", 90}, {"watermill", 84}, {"aqueduct", 74}, {"sewer", 62}, {"neighborhood", 66},
            {"monument", 82}, {"barracks", 62}, {"walls", 46}, {"medievalwalls", 48}, {"renaissancewalls", 50},
            {"steelwalls", 56}, {"entertainment", 56}, {"stadium", 68}, {"waterpark", 56},
            {"ferriswheel", 58}, {"aquarium", 62}, {"aquaticscenter", 66}, {"nationalpark", 70},
            {"govplaza", 96}, {"ancestralhall", 84}, {"warlords_throne", 84}, {"foreignministry", 78},
            {"diplomatic_quarter", 74}, {"consulate", 72}, {"chancery", 78}, {"canal", 42},
            {"airport", 34}, {"spaceport", 150}, {"research", 42}, {"festival", 42}, {"prayer", 32},
            {"satellite", 260}, {"moon", 280}, {"colony", 300}, {"mars_colony", 320}, {"exoplanet", 360},
            {"ground_laser", 170}, {"orbital_laser", 190},
            {"manhattan", 20}, {"ivy", 20}, {"atomicbomb", 10}, {"hydrogenbomb", 10}, {"missilesilo", 24},
            {"carbonrecapture", 16}, {"repair_outer_defenses", 70}
        };
        auto it = m.find(item);
        return it == m.end() ? 60.0 : it->second;
    }

    double scoreProduceItem(const Json& a, const Json& city) {
        const auto& h = a["hint"];
        const std::string item = a["item"].str();
        const std::string base = h["baseItem"].str(item);
        const std::string kind = h["kind"].str();
        const double turns = h["turns"].num(5);
        const int pop = city["population"].integer(1);
        double score = itemBaseDesire(base);
        // 特色区域/建筑（未在内置表中逐项命名）：按规则表产出估值
        if (score == 60.0) {
            auto bit = buildingMap().find(base);
            if (bit == buildingMap().end()) bit = buildingMap().find(item);
            if (bit != buildingMap().end()) {
                const auto& b = bit->second;
                score = 56.0 + b.science * 27.0 + b.culture * 21.0 + b.gold * 19.0 + b.production * 23.0
                    + b.food * 15.0 + b.faith * 15.0 + b.tourism * 5.0 + (b.kind == 1 ? 10.0 : 0.0);
            }
        }
        const bool isWonder = kind == "wonder";
        const bool isUnit = kind == "unit";
        auto bitem = buildingMap().find(base);
        if (bitem == buildingMap().end()) bitem = buildingMap().find(item);
        const bool isDistrict = kind == "district" || (bitem != buildingMap().end() && bitem->second.kind == 1);
        const bool isProject = !isUnit && !isWonder && !isDistrict && oneOf(base, {"research", "festival", "prayer", "satellite", "moon", "colony",
            "mars_colony", "exoplanet", "ground_laser", "orbital_laser", "manhattan", "ivy", "atomicbomb", "hydrogenbomb",
            "carbonrecapture", "repair_outer_defenses"});

        // ---- 通用修正 ----
        score -= turns * 1.15;
        // 对局即将结束时，来不及完工的项目价值大打折扣
        double turnsLeft = static_cast<double>(maxTurns - turn + 1);
        if (maxTurns > 0 && turns > turnsLeft + 0.5) score -= 120.0 + (turns - turnsLeft) * 12.0;
        score -= h["placementLoss"].num(0) * 2.2;
        score -= h["siteRisk"].num(0) * 0.4;
        score += h["adjacency"].num(0) * 4.5;
        if (h["obsolete"].flag()) score -= 160.0;
        if (pop <= 1 && turns > 6 && isDistrict) score -= 25.0;
        if (turns > 30) score -= (turns - 30) * 1.2;

        // 战略资源库存
        if (h["stockCost"].num(0) > 0) {
            std::string res = h["stockResource"].str();
            double avail = h["stockAvailable"].num(0) - stockSpent[res];
            double cost = h["stockCost"].num(0);
            if (avail < cost) score -= 900.0;
            else {
                if ((*player)["strategicStock"]["stock"][res].num(0) >= stockCap * 0.85) score += 26.0;
                double upkeep = h["stockUpkeep"].num(0);
                double net = (*player)["strategicStock"]["net"][res].num(0);
                double gap = std::max(0.0, upkeep - net);
                if (upkeep > 0 && 6.0 * gap > avail - cost) score -= std::min(90.0, (6.0 * gap - (avail - cost)) * 7.0);
            }
        }

        // 战争/威胁驱动
        const double defenseUrgency = h["defenseUrgency"].num(0);
        if (defenseUrgency > 0 && h["military"].flag() && h["domain"].str() == "land" && !h["airOnly"].flag()) {
            bool needMore = militaryCount < desiredArmyTarget || reserveDefenders < h["reserveTarget"].num(0);
            score += (needMore ? 420.0 : 150.0) * defenseUrgency + std::max(h["strength"].num(0), h["ranged"].num(0)) * 0.7 - turns * 10.0;
            if (h["siege"].flag()) score -= 130.0;
            if (h["frontlineNeeded"].flag() && h["canCapture"].flag()) score += 100.0;
        } else if (defenseUrgency > 0 && !h["military"].flag()) {
            score -= 250.0;
        }
        if (h["homelandInvaded"].flag() && h["military"].flag() && h["domain"].str() == "land") score += 90.0;

        // ---- 单位 ----
        if (isUnit) {
            const std::string domain = h["domain"].str("land");
            const bool civilian = h["civilian"].flag();
            const double strength = std::max(h["strength"].num(0), h["ranged"].num(0) * 0.92);
            if (base == "settler") {
                int maxConcurrent = (projectedNet > -2.0 || gold > reserve + 30.0) ? 1 : 0;
                bool need = citiesCount < cityTarget && pendingSettlers == 0 && settlerCount <= maxConcurrent;
                if (turn <= 4 && citiesCount <= 1) need = settlerCount == 0 && pendingSettlers == 0;
                score = need ? (200.0 + 55.0 * (cityTarget - citiesCount) - turns * 2.4 - (pop < 2 ? 25.0 : 0.0)) : -300.0;
                if (defensiveCrisis) score -= 70.0;
                if (projectedNet < 0 && gold < reserve + 20 && citiesCount >= 3) score -= 60.0;
                if (turn <= 6) score += 40.0;
            } else if (base == "builder") {
                int builders = builderCount + pendingBuilders;
                bool need = builders < desiredBuildersTarget;
                bool moreWork = h["economicDistance"].num(999) < 900 || h["resourceDistance"].num(999) < 900 ||
                                h["resourceWorkerTarget"].integer(0) > builders || h["economicWorkerTarget"].integer(0) > builders;
                score = (need && (moreWork || totalImprovements < citiesCount * 4)) ? (150.0 + 30.0 * std::min(4, desiredBuildersTarget - builders) - turns * 1.5) : -160.0;
                if (h["resourceWorkerTarget"].integer(0) > builders && h["resourceDistance"].num(999) < 900) score += 90.0;
            } else if (base == "trader") {
                bool opp = h["tradeOpportunity"].flag();
                int slots = (*player)["tradeCapacity"].integer(1) - (*player)["traderSlots"].integer(0);
                score = (opp && slots > 0) ? (130.0 + wCommerce * 25.0 - turns * 1.5) : -120.0;
                if ((*player)["tradeCapacity"].integer(1) > (*player)["tradeRoutes"].integer(0)) score += 40.0;
            } else if (base == "scout" || base == "skirmisher" || base == "ranger" || base == "specops") {
                int have = scoutCount;
                score = have < desiredScoutsTarget ? (110.0 - turns * 1.2) : -220.0;
            } else if (isSupportKind(base)) {
                bool need = warActive && militaryCount >= 3 && supportCount == 0;
                bool needTower = warActive && militaryCount >= 4 && base == "siegetower";
                bool needRam = warActive && militaryCount >= 3 && base == "batteringram";
                score = (need && (needTower || needRam || base == "balloon" || base == "observationdrone")) ? (170.0 + (h["assaultSupport"].flag() ? 70.0 : 0.0) - turns * 1.5) : -260.0;
                if (supportCount >= 2) score = -260.0;
            } else if (isMedicalKind(base)) {
                bool need = (warActive || militaryCount >= 5) && medicCount < std::min(3, std::max(1, (militaryCount + 5) / 6));
                score = need ? (140.0 + h["medicalTier"].num(0) * 0.8 + h["wounded"].num(0) * 12.0 - turns * 1.4) : -180.0;
            } else if (isReligiousKind(base)) {
                bool hasReligion = !(*player)["religion"].isNull() && (*player)["religion"].str().size() > 0;
                bool need = (goal == "religion" || wFaith > 1.2 || hasReligion) && religiousCount < 2;
                score = need ? ((hasReligion ? 150.0 : 95.0) - turns * 1.2) : -140.0;
            } else if (base == "militaryengineer") {
                bool need = engineerCount == 0 && (era >= 2 || warActive);
                score = need ? (100.0 - turns * 1.3) : -200.0;
            } else if (base == "archaeologist" || base == "naturalist" || base == "rockband" || base == "journalist") {
                bool need = archaeologistCount == 0 && (h["knownRuins"].integer(0) > 0 || era >= 4);
                score = need ? (90.0 - turns * 1.2) : -180.0;
            } else if (h["airOnly"].flag()) {
                bool need = warActive && (h["airThreat"].flag() || h["antiAir"].flag()) && airCount < 2;
                score = need ? (150.0 + strength * 0.4 - turns * 1.2) : -280.0;
            } else if (domain == "air") {
                bool need = warActive && airCount < std::min(3, 1 + citiesCount / 6) && (h["airTargets"].integer(0) > 0 || h["airThreat"].flag());
                score = need ? (185.0 + strength * 0.5 - turns * 1.5) : -280.0;
            } else if (domain == "sea") {
                bool need = warActive && h["navalTargets"].integer(0) > 0 && navalCount < std::max(2, citiesCount / 4 + 1);
                if (!need && !warActive && h["navalTargets"].integer(0) > 0 && navalCount == 0 && (*plan)["coastalCities"].integer(0) > 0 && turn < 40) need = true;
                score = need ? (120.0 + strength * 0.45 + wNaval * 10.0 - turns * 1.4) : -300.0;
                if (h["submarine"].flag() && navalCount >= 3) score -= 120.0;
            } else {
                // 陆军
                const bool capturer = h["canCapture"].flag();
                const bool siege = h["siege"].flag();
                const bool ranged = h["ranged"].num(0) > 0 && !siege;
                bool shortage = militaryCount < desiredArmyTarget || warActive || defensiveCrisis;
                if (!shortage) score = -220.0;
                else {
                    score = 96.0 + strength * 0.85 + (warActive ? 48.0 : 0.0) - turns * 1.1;
                    score -= h["upkeep"].num(0) * 2.4;
                    if (capturer && captureCount < std::max(2, static_cast<int>(militaryCount * 0.42))) score += 55.0;
                    if (ranged && rangedCount < std::max(1, static_cast<int>(militaryCount * 0.33))) score += 38.0;
                    if (siege) {
                        int siegeCap = std::max(1, std::min(4, militaryCount / 4));
                        if (warActive && h["wallMatch"].flag() && siegeCount < siegeCap) score += 85.0;
                        else if (warActive && siegeCount < siegeCap && militaryCount >= 4) score += 30.0;
                        else if (siegeCount >= siegeCap) score -= 90.0;
                        else score -= 25.0;
                    }
                    if (oneOf(base, {"horseman", "heavychariot", "knight", "courser", "cuirassier", "cavalry", "tank", "modernarmor"})) {
                        score += cavalryCount < std::max(1, militaryCount / 5) ? 24.0 : -10.0;
                    }
                    if (h["canCapture"].flag() && warActive && landMil - siegeCount >= 0 && captureCount < std::max(2, landMil / 3)) score += 28.0;
                    // 单位偏好
                    score += (h["unitPreference"].num(1.0) - 1.0) * 60.0;
                    // 最低守备：在和平时期也保证每座城市有可用守军
                    if (!siege && !h["airOnly"].flag() && base != "scout") {
                        double reserveTarget = h["reserveTarget"].num(0);
                        if (reserveTarget > reserveDefenders + 0.01) {
                            double guardScore = 208.0 + h["preparation"].num(0) * 20.0 - turns * 1.5 + strength * 0.3;
                            if (h["regionalRisk"].num(0) >= 0.5) guardScore = std::max(guardScore, 360.0 + h["regionalRisk"].num(0) * 120.0 + strength * 0.3 - turns * 0.8);
                            score = std::max(score, guardScore);
                        }
                        // 常态扩军：让军队逐步达到目标规模，而不是永远排在建筑之后
                        if (militaryCount + pendingMil < desiredArmyTarget && (projectedNet > -2.0 || gold > reserve + 40.0) && arrears <= 0.01) {
                            double armyScore = 240.0 + strength * 0.6 - turns * 1.4 - h["upkeep"].num(0) * 1.8
                                - militaryPlannedThisTurn * 42.0 + (warActive ? 40.0 : 0.0);
                            score = std::max(score, armyScore);
                        }
                    }
                }
            }
            // 军费/财政约束
            if (!civilian) {
                double upkeep = h["upkeep"].num(0);
                if (projectedNet - upkeep < -1.0 && gold < reserve + 30.0 && defenseUrgency <= 0 && !warActive) score -= 100.0;
                if (arrears > 0.01 && defenseUrgency <= 0) score -= 500.0;
            }
            if (h["cityStateQuest"].num(0) > 0) score += std::min(45.0, h["cityStateQuest"].num(0));
            if (defenseUrgency <= 0 && h["surplusMilitary"].flag() && !warActive) score -= 60.0;
            return score;
        }

        // ---- 区域 / 建筑 ----
        if (!isUnit) {
            // 区域/建筑细化
            if (isDistrict) {
                // 专业区域提供伟人点数、区域分与建筑前置：前两三个优先，之后与建筑均衡
                int cityDist = static_cast<int>(city["districts"].array.size());
                if (cityDist < 2) score += 50.0;
                else if (cityDist < 4) score += 30.0;
                else if (cityDist < 6) score += 12.0;
            } else {
                // 已有区域支撑的城市优先补齐建筑（建筑也直接计分）
                int cityDist = static_cast<int>(city["districts"].array.size());
                if (cityDist >= 2) score += 10.0;
            }
            if (base == "campus") { score += wScience * 26.0 + (turn < 40 ? 35.0 : 0.0); if (countBuilt("campus") == 0) score += 45.0; }
            else if (base == "library") { score += wScience * 22.0 + (countBuilt("library") == 0 ? 22.0 : 8.0); }
            else if (base == "university") { score += wScience * 26.0 + 10.0; }
            else if (base == "lab" || base == "nuclear") { score += wScience * 26.0 + 10.0; }
            else if (base == "commercial") {
                score += wCommerce * 20.0 + (turn < 35 ? 20.0 : 0.0);
                if (countBuilt("commercial") == 0 && turn < 55 && citiesCount >= 2) score += 40.0;
            }
            else if (base == "market") { score += wCommerce * 18.0 + (countBuilt("market") == 0 ? 20.0 : 8.0); }
            else if (base == "bank" || base == "exchange") { score += wCommerce * 22.0 + 8.0; }
            else if (base == "theater") {
                score += wCulture * 22.0 + (turn < 45 ? 15.0 : 0.0);
                if (countBuilt("theater") == 0 && turn < 55 && citiesCount >= 2) score += 65.0;
                else if (countBuilt("theater") * 2 < citiesCount) score += 28.0;
            }
            else if (oneOf(base, {"amphitheater", "museum", "archaeological_museum", "opera", "broadcast"})) {
                score += wCulture * 22.0 + 10.0;
                // 早期优先提供巨作槽位，让大作家/大艺术家尽快退休计分
                if (base == "amphitheater") score += countBuilt("amphitheater") == 0 ? 55.0 : (countBuilt("amphitheater") * 2 < citiesCount ? 25.0 : 0.0);
                else if (base == "museum" || base == "archaeological_museum") score += countBuilt(base) == 0 ? 35.0 : 0.0;
                else if (countBuilt(base) == 0) score += 20.0;
            }
            else if (base == "industrial") {
                score += wIndustry * 26.0 + (turn < 45 ? 25.0 : 0.0);
                if (countBuilt("industrial") == 0 && turn < 55 && citiesCount >= 2) score += 35.0;
            }
            else if (base == "workshop") { score += wIndustry * 22.0 + (countBuilt("workshop") == 0 ? 20.0 : 8.0); }
            else if (oneOf(base, {"factory", "powerplant", "coalplant", "oilplant", "hydroplant", "windplant", "solarplant"})) { score += wIndustry * 24.0 + 8.0 + h["climateUtility"].num(0) * 0.6; }
            else if (base == "holy") {
                score += wFaith * 18.0;
                if ((*player)["religion"].isNull() && turn < 62 && citiesCount >= 2 && countBuilt("holy") == 0) score += 135.0;
            }
            else if (base == "shrine") { score += wFaith * 18.0 + ((*player)["religion"].isNull() ? 35.0 : 0.0); }
            else if (base == "temple") { score += wFaith * 20.0; }
            else if (base == "harbor") {
                score += wNaval * 14.0;
                if (countBuilt("harbor") == 0 && turn < 55 && citiesCount >= 2) score += 32.0;
            }
            else if (oneOf(base, {"lighthouse", "shipyard", "seaport"})) { score += wNaval * 16.0; }
            else if (base == "granary") { score += 20.0 + wGrowth * 12.0; if (h["housing"].num(0) <= pop + 1) score += 30.0; }
            else if (base == "watermill") { score += 18.0 + wGrowth * 10.0; }
            else if (base == "aqueduct") { score += (h["housing"].num(0) <= pop + 1) ? 35.0 : -25.0; }
            else if (base == "sewer" || base == "neighborhood") { score += (h["housing"].num(0) <= pop + 2) ? 40.0 : -10.0; }
            else if (base == "monument") { score += 25.0 + wCulture * 12.0 + (pop <= 3 ? 20.0 : 0.0); }
            else if (base == "barracks") { score += (warActive || wAggression > 0.8) ? 45.0 : 12.0; }
            else if (oneOf(base, {"walls", "medievalwalls", "renaissancewalls", "steelwalls"})) {
                score += warActive ? 70.0 : (defensiveCrisis ? 90.0 : 15.0);
                if (base == "walls") score += 20.0;
            } else if (base == "repair_outer_defenses") {
                const auto& repair = h["wallRepair"];
                if (!repair["ready"].flag() || repair["damage"].num(0) <= 0) return -500.0;
                double loss = repair["damage"].num(0) / std::max(1.0, repair["capacity"].num(1));
                score = 40.0 + 110.0 * loss + (warActive ? 60.0 : 0.0) + (loss >= 1.0 ? 60.0 : 0.0);
            } else if (base == "entertainment" || base == "stadium") {
                score += (city["yields"]["amenities"].num(0) < 0) ? 70.0 : 0.0;
            } else if (base == "govplaza") { score += 30.0 + wCulture * 10.0; }
            else if (base == "diplomatic_quarter") { score += 25.0; }
            else if (base == "ancestralhall" || base == "warlords_throne" || base == "foreignministry" || base == "consulate" || base == "chancery") { score += 20.0; }
            else if (base == "preserve" || base == "grove" || base == "sanctuary") { score += 15.0; }
            else if (base == "airport") { score += (warActive && h["airTargets"].integer(0) > 0) ? 80.0 : -40.0; }
            else if (base == "spaceport") {
                if (!scienceVictoryOn) score -= 500.0;
                else if (h["spaceLimit"].integer(1) <= 0 || h["spaceRank"].integer(99) >= h["spaceLimit"].integer(1)) score -= 500.0;
                else score += (h["scienceGoal"].flag() ? 170.0 : 70.0);
            } else if (base == "satellite" || base == "moon" || base == "colony" || base == "mars_colony" || base == "exoplanet") {
                if (!scienceVictoryOn) score -= 600.0;
                else score += (h["scienceGoal"].flag() ? 260.0 : 140.0);
                if (h["turns"].num(0) > 20) score -= 40.0;
            } else if (base == "ground_laser" || base == "orbital_laser") {
                if (!scienceVictoryOn) score -= 600.0;
                else {
                    double left = h["spaceRemaining"].num(0), speed = std::max(1.0, h["spaceSpeed"].num(1));
                    double gained = (left - turns) / (speed + 1.0);
                    score += (gained >= 2.0 && h["spaceSupportSlots"].integer(0) > 0) ? (180.0 + gained * 8.0) : -500.0;
                }
            } else if (base == "research") { score += wScience * 20.0; }
            else if (base == "festival") { score += wCulture * 20.0; }
            else if (base == "prayer") { score += wFaith * 14.0; }
            else if (oneOf(base, {"manhattan", "ivy", "atomicbomb", "hydrogenbomb", "missilesilo"})) {
                score += (warActive && (*player)["resources"]["uranium"].num(0) > 0 && era >= 6) ? 40.0 : -300.0;
            } else if (base == "dam" || base == "floodbarrier" || base == "reservoir") {
                score += h["climateUtility"].num(0) * 0.8;
            }
            if (h["cityStateQuest"].num(0) > 0) score += std::min(45.0, h["cityStateQuest"].num(0));
            // 区域/建筑的回报期修正
            if (turns > 18 && !isWonder) score -= (turns - 18) * 1.0;
        }

        // ---- 奇观 ----
        if (isWonder) {
            static const std::unordered_map<std::string, double> wonderDesire = {
                {"greatlibrary", 195}, {"pyramids", 185}, {"hanging_gardens", 168}, {"oxford", 200},
                {"forbidden", 160}, {"eiffel", 158}, {"observatory", 170}, {"colossus", 148},
                {"great_lighthouse", 140}, {"stonehenge", 128}, {"taj_mahal", 138}, {"alhambra", 128},
                {"potala_palace", 118}, {"chichen_itza", 120}, {"sankore_madrasa", 140}, {"machu_picchu", 130},
                {"venetian_arsenal", 112}, {"terracotta_army", 138}, {"petra", 118}, {"karnak", 120},
                {"great_ziggurat", 112}, {"temple_of_artemis", 108}, {"colosseum", 136}, {"oracle", 118},
                {"parthenon", 112}, {"hagia_sophia", 104}, {"notre_dame", 108}, {"angkor_wat", 108},
                {"borobudur", 92}, {"himeji_castle", 98}, {"mahabodhi_temple", 96}, {"teotihuacan_sun_pyramid", 108},
                {"nalanda", 140}, {"weiyang_palace", 108}, {"pantheon_rome", 98}, {"saint_basil", 88},
                {"topkapi_palace", 98}, {"halicarnassus", 112}, {"knossos_palace", 94}, {"statue_of_liberty", 128},
                {"sydney_opera", 120}, {"ruhr_valley", 150}, {"broadway", 120}, {"hermitage", 118},
                {"temple_of_heaven", 106}, {"st_peters", 108}, {"torre_de_belem", 98}, {"mahabodhi_temple", 96},
                {"great_zimbabwe", 116}, {"sistine_chapel", 140}, {"cristo_redentor", 120}, {"louvre", 140},
                {"pompeii", 110}, {"sagrada_familia", 140}, {"pisa", 120}, {"neuschwanstein", 112},
                {"chichen_itza", 120}, {"hanging_gardens", 168}, {"stonehenge", 128}, {"great_wall", 110},
                {"big_ben", 136}, {"cristo_redentor", 134}, {"brandenburg_gate", 126}, {"louvre", 146},
                {"summer_palace", 132}, {"brooklyn_bridge", 122}, {"mount_rushmore", 130}, {"broadway", 128},
                {"panama_canal", 112}, {"golden_gate", 130}, {"empire_state", 136}, {"hoover_dam", 124},
                {"sydney_opera", 130}, {"cern_lhc", 150}, {"burj_khalifa", 156}, {"bletchley_park", 142},
                {"fast_telescope", 152}, {"three_gorges_dam", 132}, {"svalbard_vault", 126}, {"iter_reactor", 146}
            };
            auto it = wonderDesire.find(base);
            double desire = it != wonderDesire.end() ? it->second : (70.0 + h["wonderUtility"].num(0) * 0.45);
            score = desire + h["wonderUtility"].num(0) * 0.35 - turns * 1.5 - h["placementLoss"].num(0) * 1.5;
            // 奇观既给强力加成、伟人点数也直接计分：在有限回合的对局中值得抢
            if (desire >= 135.0) score += 108.0;
            else if (desire >= 110.0) score += 74.0;
            else score += 38.0;
            if (turn < 60 && turns <= 16.0) score += 30.0;
            if (turns > 22) score -= (turns - 22) * 2.0;
            if (wCulture > 1.4) score += 15.0;
            if (pop < 3) score -= 28.0;
            if (defensiveCrisis) score -= 40.0;
            else if (warActive) score -= 15.0;
            if (wonderBeingBuilt(base)) score -= 300.0;
            // 多城可并行抢不同奇观
            if (wondersPlannedThisTurn > 0) score -= 22.0;
            if (h["cityStateQuest"].num(0) > 0) score += std::min(45.0, h["cityStateQuest"].num(0));
            return score;
        }

        return score;
    }

    int countBuilt(const std::string& base) const {
        int n = 0;
        for (const auto* c : ownCities) {
            for (const auto& d : (*c)["districts"].array) if (d["item"].str() == base) n++;
            for (const auto& b : (*c)["buildings"].array) if (b.str() == base) n++;
            if ((*c)["productionBaseItem"].str() == base) n++;
        }
        return n;
    }
    bool wonderBeingBuilt(const std::string& base) const {
        for (const auto* c : ownCities) if ((*c)["productionBaseItem"].str() == base) return true;
        return false;
    }

    // -----------------------------------------------------------------------
    // 战略层：科技、市政、政体、外交、城邦、间谍、商路、城市生产
    // -----------------------------------------------------------------------
    static bool isUnitOrder(const Json& a) { return a.contains("unit") && !a["unit"].isNull(); }

    void addStrategic(const Json& a) { if (orders.size() < 118) addOrder(orders, a); }

    void planResearchAndCivic() {
        const Json* r = pickStudy(false);
        if (r && (*player)["research"].str() != (*r)["item"].str()) addStrategic(*r);
        const Json* c = pickStudy(true);
        if (c && (*player)["civic"].str() != (*c)["item"].str()) addStrategic(*c);
    }

    void planPolitics() {
        const Json* best = nullptr;
        double bestNet = 0;
        for (const auto& a : obs["legalActions"].array) {
            const std::string t = a["type"].str();
            if (t != "government" && t != "policies") continue;
            double net = a["hint"]["netBenefit"].num(-100);
            double cost = a["hint"]["goldCost"].num(0);
            if (net <= 0) continue;
            if (cost > goldBudget - std::min(reserve * 0.5, 40.0)) continue;
            if (net > bestNet) { bestNet = net; best = &a; }
        }
        if (best) {
            addStrategic(*best);
            goldBudget -= (*best)["hint"]["goldCost"].num(0);
        }
        // 领袖技能：尽早使用并保持冷却
        for (const auto& a : obs["legalActions"].array) {
            if (a["type"].str() != "leaderAbility") continue;
            double utility = a["hint"]["utility"].num(0);
            if (utility > 0 || warActive || citiesCount >= 2) { addStrategic(a); break; }
        }
    }

    void planCongressAndGovernors() {
        int votes = 0;
        for (const auto& a : obs["legalActions"].array) {
            if (a["type"].str() == "voteCongress" && votes < 4) { addStrategic(a); votes++; }
        }
        struct Gov { double u; const Json* a; };
        std::vector<Gov> govs;
        for (const auto& a : obs["legalActions"].array) {
            const std::string t = a["type"].str();
            if (t != "appointGovernor" && t != "promoteGovernor" && t != "assignGovernor") continue;
            double u = a["hint"]["utility"].num(-100);
            if (u > 0) govs.push_back({u, &a});
        }
        std::stable_sort(govs.begin(), govs.end(), [](const Gov& x, const Gov& y) { return x.u > y.u; });
        // 可用的总督头衔数量：任命/晋升会消耗头衔，指派不会
        int titlesLeft = 1;
        for (const auto& entry : obs["governors"]["players"].array) {
            if (entry["player"].integer(-1) == pid) { titlesLeft = std::max(0, entry["titles"].integer(1)); break; }
        }
        std::set<std::string> usedGovernor;
        int taken = 0;
        for (const auto& g : govs) {
            if (taken >= 4) break;
            const std::string t = (*g.a)["type"].str();
            std::string key = (*g.a)["governor"].str();
            if (usedGovernor.count(key)) continue;
            if (t == "appointGovernor" || t == "promoteGovernor") {
                if (titlesLeft <= 0) continue;
                titlesLeft--;
            }
            usedGovernor.insert(key);
            addStrategic(*g.a);
            taken++;
        }
    }

    void planDiplomacy() {
        // 宣战
        if (wantsNewWar && newWarTarget >= 0) {
            for (const auto& a : obs["legalActions"].array) {
                if (a["type"].str() == "war" && a["player"].integer(-1) == newWarTarget) {
                    addStrategic(a);
                    atWar.insert(newWarTarget);
                    warActive = true;
                    warTarget = newWarTarget;
                    wantsNewWar = false;
                    break;
                }
            }
        }
        // 和平/求援来使
        int envoysSent = 0;
        for (const auto& a : obs["legalActions"].array) {
            if (a["type"].str() != "sendEnvoy") continue;
            const auto& h = a["hint"];
            int oid = a["player"].integer(-1);
            if (a.contains("enemy")) {
                // 联合作战求援
                if (envoysSent >= 1) continue;
                double goldCost = h["goldCost"].num(0);
                if (h["needAid"].flag() && h["helperEstimate"].num(0) >= 35 && h["warWeariness"].num(0) < 40 &&
                    h["aidPriority"].num(0) >= 10 && goldBudget - goldCost >= std::max(25.0, reserve * 0.5)) {
                    addStrategic(a);
                    goldBudget -= goldCost;
                    envoysSent++;
                }
                continue;
            }
            if (oid >= 0 && atWar.count(oid)) {
                // 对交战国派和平使团
                double our = h["ourPower"].num(ourPower), their = std::max(1.0, h["theirPower"].num(ourPower));
                double ratio = our / their;
                double wear = h["warWeariness"].num(0);
                double duration = h["duration"].num(0);
                double empireRatio = h["empireRatio"].num(ratio);
                bool losing = ratio < 0.85 || empireRatio < 0.8;
                bool weary = wear >= 30;
                bool stalled = duration >= 16 && ratio < 0.95;
                bool multi = warEnemiesCount >= 2 && empireRatio < 1.05;
                bool aiPeace = h["peaceIntent"].flag() && ratio < 1.35;
                // 战争以领土进展衡量：14 回合内没有新增城市就尝试停战，避免长期战时经济
                bool progressed = citiesCount > memWarStartCities;
                bool fruitless = duration >= 10 && !progressed;
                bool winning = progressed && ratio > 1.2 && wear < 60;
                if ((losing || weary || stalled || multi || aiPeace || fruitless) && !winning && envoysSent < 1) {
                    addStrategic(a);
                    envoysSent++;
                }
            }
        }
        // 其他外交动作
        std::set<int> acceptedOffers;
        std::set<int> courtUsedOpp;
        std::set<int> borderUsedOpp;
        int courtCount = 0;
        for (const auto& a : obs["legalActions"].array) {
            const std::string t = a["type"].str();
            const auto& h = a["hint"];
            if (t == "acceptCourt" || t == "rejectCourt") {
                int offerId = a["offer"].integer(-1);
                if (acceptedOffers.count(offerId)) continue;
                const Json* offer = nullptr;
                for (const auto& o : obs["court"]["offers"].array) if (o["id"].integer() == offerId) { offer = &o; break; }
                if (!offer) continue;
                std::string kind = (*offer)["kind"].str();
                bool good = kind != "demand";
                if (kind == "tradeDeal") {
                    // 接受对方提出的交易：只要有收到东西
                    good = (*offer)["deal"]["receive"].type != Json::Null;
                }
                if (good && t == "acceptCourt") { addStrategic(a); acceptedOffers.insert(offerId); courtCount++; }
                else if (!good && t == "rejectCourt") { addStrategic(a); acceptedOffers.insert(offerId); courtCount++; }
                continue;
            }
            if (t == "acceptDiplomacy" || t == "rejectDiplomacy") {
                int propId = a["proposal"].integer(-1);
                if (acceptedOffers.count(propId)) continue;
                const Json* prop = nullptr;
                for (const auto& o : obs["diplomacy"]["proposals"].array) if (o["id"].integer() == propId) { prop = &o; break; }
                if (!prop) continue;
                std::string kind = (*prop)["kind"].str();
                bool good = false;
                if (kind == "peace") {
                    int from = (*prop)["from"].integer(-1);
                    auto dh = diploHintByOpp.find(from);
                    double ratio = 1.0, wear = ourWarWeariness;
                    if (dh != diploHintByOpp.end()) {
                        const auto& hh = (*dh->second)["hint"];
                        ratio = hh["ourPower"].num(ourPower) / std::max(1.0, hh["theirPower"].num(ourPower));
                        wear = hh["warWeariness"].num(wear);
                    }
                    good = ratio < 0.95 || wear >= 15 || warEnemiesCount >= 2;
                    if (ratio > 1.35 && wear < 25) good = false;
                } else if (kind == "jointWar") {
                    double sc = h["score"].num(-100);
                    int target = (*prop)["enemy"].integer(-1);
                    good = sc >= 30 || target == warTarget || (wantsNewWar && target == newWarTarget);
                } else {
                    good = h["score"].num(0) >= 20;
                }
                if (good && t == "acceptDiplomacy") { addStrategic(a); acceptedOffers.insert(propId); }
                else if (!good && t == "rejectDiplomacy") { addStrategic(a); acceptedOffers.insert(propId); }
                continue;
            }
            if (t == "voteAid") {
                if (a["choice"].str() == h["choice"].str()) {
                    double cost = a["choice"].str() == "aid" ? 30.0 : 0.0;
                    if (cost <= goldBudget) { addStrategic(a); goldBudget -= cost; }
                }
                continue;
            }
            if (t == "joinDisasterRelief" || t == "donateDisasterRelief") {
                double cost = h["goldCost"].num(0);
                if (h["utility"].num(0) > 0 && cost <= goldBudget - std::min(reserve * 0.5, 40.0)) {
                    addStrategic(a); goldBudget -= cost;
                }
                continue;
            }
            if (t == "warCityState") continue;
            if (t == "denounce") {
                int oid = a["player"].integer(-1);
                if (h["utility"].num(0) > 20 && !(warActive && warTarget == oid)) addStrategic(a);
                continue;
            }
            if (t == "openBorders") {
                int oid = a["player"].integer(-1);
                if (atWar.count(oid) || borderUsedOpp.count(oid)) continue;
                double opinion = h["opinion"].num(0);
                bool target = (wantsNewWar && newWarTarget == oid) || (warActive && warTarget == oid);
                if (!target && opinion >= 8 && h["warPlan"]["intent"].str() != "declare") { addStrategic(a); borderUsedOpp.insert(oid); }
                continue;
            }
            if (t == "closeBorders") {
                int oid = a["player"].integer(-1);
                if (atWar.count(oid) || borderUsedOpp.count(oid)) continue;
                bool target = (wantsNewWar && newWarTarget == oid) || (warActive && warTarget == oid);
                if (target || h["opinion"].num(0) <= -30 || h["militaryPressure"].num(0) > 12) { addStrategic(a); borderUsedOpp.insert(oid); }
                continue;
            }
            if (t == "alliance") {
                if (h["discontent"].num(0) < 30 && !warActive) addStrategic(a);
                continue;
            }
            if (t == "endAlliance") {
                int oid = a["player"].integer(-1);
                if (h["discontent"].num(0) >= 80 || (warActive && warTarget == oid) || (wantsNewWar && newWarTarget == oid)) addStrategic(a);
                continue;
            }
            if (t == "friendship" || t == "delegation" || t == "embassy" || t == "typedAlliance" || t == "tradeDeal" || t == "demand") {
                int oid = a["player"].integer(-1);
                double u = h["utility"].num(-100);
                if (u <= 0) continue;
                if (atWar.count(oid)) continue;
                if ((wantsNewWar && newWarTarget == oid) || (warActive && warTarget == oid)) continue;
                if (courtUsedOpp.count(oid)) continue;
                double cost = 0;
                if (t == "delegation") cost = 25;
                else if (t == "embassy") cost = 50;
                else if (t == "tradeDeal") cost = h["goldCost"].num(0);
                if (cost > goldBudget - std::min(reserve * 0.5, 40.0)) continue;
                if (courtCount >= 3) continue;
                addStrategic(a); goldBudget -= cost; courtCount++; courtUsedOpp.insert(oid);
                continue;
            }
        }
    }

    void planCityStatesAndEspionage() {
        struct Cand { double u; const Json* a; };
        std::vector<Cand> envoys;
        for (const auto& a : obs["legalActions"].array) {
            if (a["type"].str() == "sendCityEnvoy") {
                double u = a["hint"]["utility"].num(-100);
                if (u >= 40) envoys.push_back({u, &a});
            }
        }
        std::stable_sort(envoys.begin(), envoys.end(), [](const Cand& x, const Cand& y) { return x.u > y.u; });
        for (int i = 0; i < static_cast<int>(envoys.size()) && i < 2; ++i) {
            if (i == 1 && envoys[i].u < 70) break;
            addStrategic(*envoys[i].a);
        }
        bool recruitedSpy = false;
        struct SpyCand { double u; const Json* a; };
        std::unordered_map<int, std::vector<SpyCand>> spyByAgent;
        std::vector<SpyCand> cyberCands;
        for (const auto& a : obs["legalActions"].array) {
            const std::string t = a["type"].str();
            if (t == "levyCityState") {
                double cost = a["hint"]["goldCost"].num(0);
                if (a["hint"]["utility"].num(0) >= 60 && cost <= goldBudget - std::min(reserve * 0.4, 35.0)) {
                    addStrategic(a); goldBudget -= cost;
                }
            } else if (t == "recruitSpy") {
                double cost = a["hint"]["goldCost"].num(120);
                if (a["hint"]["utility"].num(0) > 0 && cost <= goldBudget - std::min(reserve * 0.5, 40.0)) {
                    addStrategic(a); goldBudget -= cost; recruitedSpy = true;
                }
            } else if (t == "spyMission") {
                double u = a["hint"]["utility"].num(-100);
                if (u > 0) spyByAgent[a["spy"].integer(-1)].push_back({u, &a});
            } else if (t == "cyberOp") {
                double u = a["hint"]["utility"].num(-100);
                if (u > 0) cyberCands.push_back({u, &a});
            }
        }
        if (!recruitedSpy) {
            int used = 0;
            for (auto& kv : spyByAgent) {
                if (used >= 2) break;
                auto& v = kv.second;
                std::stable_sort(v.begin(), v.end(), [](const SpyCand& x, const SpyCand& y) { return x.u > y.u; });
                if (!v.empty()) { addStrategic(*v[0].a); used++; }
            }
            std::stable_sort(cyberCands.begin(), cyberCands.end(), [](const SpyCand& x, const SpyCand& y) { return x.u > y.u; });
            if (!cyberCands.empty() && orders.size() < 118) addStrategic(*cyberCands[0].a);
        }
    }

    void planTrade() {
        int routeBudget = (*player)["tradeCapacity"].integer(1) - (*player)["tradeRoutes"].integer(0);
        if (routeBudget <= 0) return;
        struct TradeCand { double score; const Json* a; };
        std::vector<TradeCand> cands;
        for (const auto& a : obs["legalActions"].array) {
            if (a["type"].str() != "trade") continue;
            // 城邦目标（负 id）在物理商人规则下会被引擎立即回收商路，避免浪费商人
            if (a["targetCity"].integer(0) < 0) continue;
            const auto& h = a["hint"];
            const auto& y = h["yields"];
            double s = 55.0 + y["gold"].num(0) * 2.2 + y["science"].num(0) * 2.0 + y["culture"].num(0) * 1.6
                + y["food"].num(0) * 1.2 + y["production"].num(0) * 1.2 + y["faith"].num(0) * 1.0
                + (h["foreign"].flag() ? 24.0 : 0.0) + (h["newPost"].flag() ? 10.0 : 0.0) + wCommerce * 8.0;
            cands.push_back({s, &a});
        }
        std::stable_sort(cands.begin(), cands.end(), [](const TradeCand& x, const TradeCand& y) { return x.score > y.score; });
        std::set<int> usedTraders;
        for (const auto& c : cands) {
            if (routeBudget <= 0) break;
            int city = (*c.a)["city"].integer(-1), target = (*c.a)["targetCity"].integer(-1);
            if (reservedRoutes.count({city, target})) continue;
            if (c.a->contains("unit")) {
                int uid = (*c.a)["unit"].integer(-1);
                if (uid >= 0 && usedTraders.count(uid)) continue;
                if (uid >= 0) usedTraders.insert(uid);
            }
            addStrategic(*c.a);
            reservedRoutes.insert({city, target});
            routeBudget--;
        }
        // 驻留商人迁移
        int moves = 0;
        for (const auto& a : obs["legalActions"].array) {
            if (a["type"].str() != "relocateTrader") continue;
            if (a["hint"]["utility"].num(0) < 90) continue;
            int uid = a["unit"].integer(-1);
            if (uid >= 0 && usedTraders.count(uid)) continue;
            if (moves >= 1) break;
            addStrategic(a); moves++;
        }
    }

    void planReligionFounding() {
        if (!(*player)["religion"].isNull()) return;
        const Json* pick = nullptr;
        std::string want = "stars";
        if (goal == "science" || wScience > 1.4) want = "wisdom";
        else if (goal == "culture" || wCulture > 1.4) want = "art";
        else if (goal == "domination" || wAggression > 1.1) want = "healing";
        else if (wGrowth > 1.3) want = "harvest";
        else if (wIndustry > 1.3) want = "industry";
        else if (wFaith > 1.2) want = "ancestors";
        for (const auto& a : obs["legalActions"].array) {
            if (a["type"].str() != "religion") continue;
            if (a["item"].str() == want) { pick = &a; break; }
            if (!pick) pick = &a;
        }
        if (pick && faithBudget >= 121.0) { addStrategic(*pick); faithBudget -= 120.0; }
    }

    // 判断某单位动作是否是攻击（单独做全局伤害分配）
    static bool isAttackAction(const Json& a) {
        const std::string t = a["type"].str();
        return t == "attack" || t == "attackCityState";
    }

    void planCityDisposition() {
        for (const auto& a : obs["legalActions"].array) {
            const std::string t = a["type"].str();
            if (t == "keepCity") { addStrategic(a); continue; }
            if (t != "governCity") continue;
            const int cid = a["city"].integer(-1);
            const Json& city = cityAt(cid);
            const auto& h = a["hint"];
            double cost = h["goldCost"].num(a["expectedCost"].num(0));
            std::string item = a["item"].str();
            double change = city["loyaltyStatus"]["change"].num(0);
            double loyalty = city["loyalty"].num(100);
            int occ = city["occupation"].integer(0);
            bool risk = change < -2.0 || (change < 0.0 && loyalty < 65.0) || loyalty < 55.0;
            double keep = std::max(risk ? 18.0 : 60.0, reserve * (risk ? 2.0 : 3.0) + arrears);
            if (goldBudget - cost < keep) continue;
            if (item == "relief" && risk) { addStrategic(a); goldBudget -= cost; }
            else if (item == "rebuild" && !risk && occ >= 2 && city["population"].integer(1) >= 2) { addStrategic(a); goldBudget -= cost; }
        }
    }

    void planCities() {
        // 收集每座城市的可选项
        std::unordered_map<int, std::vector<const Json*>> produceByCity;
        std::unordered_map<int, std::vector<const Json*>> purchaseByCity;
        std::unordered_map<int, std::vector<const Json*>> faithByCity;
        for (const auto& a : obs["legalActions"].array) {
            const std::string t = a["type"].str();
            if (t == "produce") produceByCity[a["city"].integer(-1)].push_back(&a);
            else if (t == "purchase") purchaseByCity[a["city"].integer(-1)].push_back(&a);
            else if (t == "recruitFaith") faithByCity[a["city"].integer(-1)].push_back(&a);
        }
        // 按城市 id 排序保证确定性
        std::vector<int> cityIds;
        for (const auto* c : ownCities) cityIds.push_back((*c)["id"].integer());
        std::sort(cityIds.begin(), cityIds.end());

        for (int cid : cityIds) {
            const Json& city = cityAt(cid);
            const std::string curItem = city["productionBaseItem"].str(city["production"]["item"].str());
            const bool hasProd = !city["production"].isNull() && !city["production"]["item"].isNull();
            const int curTile = city["production"]["tile"].isNull() ? -1 : city["production"]["tile"].integer();

            double bestScore = -1e18;
            const Json* bestAction = nullptr;
            bool bestIsProduce = false;
            double bestCurScore = -1e18;
            bool curOffered = false;
            bool curIsSameBest = false;

            auto pit = produceByCity.find(cid);
            if (pit != produceByCity.end()) {
                for (const Json* ap : pit->second) {
                    const Json& a = *ap;
                    int atile = a.contains("tile") && !a["tile"].isNull() ? a["tile"].integer() : -1;
                    // 同一地块不重复预订
                    if (atile >= 0 && reservedDistrictTiles.count(atile)) continue;
                    double s = scoreProduceItem(a, city);
                    // 财政：新增维护费
                    double deltaUpkeep = a["hint"]["upkeep"].num(0) - cityUpkeep[cid];
                    if (deltaUpkeep > 0.01 && a["hint"]["military"].flag()) {
                        double bill = projectedUpkeep + deltaUpkeep;
                        bool emergency = a["hint"]["defenseUrgency"].num(0) > 0;
                        if (arrears > 0.01 && !(emergency && bill <= std::min(grossGold, (*player)["finance"]["domesticGold"].num(grossGold)) * 0.8)) s -= 1000.0;
                        else if (bill > grossGold && gold < bill * 3 + (bill - grossGold) * (emergency ? 2 : 8)) s -= emergency ? 80.0 : 1000.0;
                        else if (bill > grossGold) s -= std::min(emergency ? 60.0 : 140.0, deltaUpkeep * 9.0);
                    }
                    bool sameAsCur = hasProd && a["item"].str() == city["production"]["item"].str() && (atile == curTile || atile < 0 || curTile < 0);
                    if (sameAsCur) { curOffered = true; bestCurScore = std::max(bestCurScore, s); }
                    if (s > bestScore) { bestScore = s; bestAction = ap; bestIsProduce = true; curIsSameBest = sameAsCur; }
                }
            }
            // 金币购买当前在建项目
            auto buit = purchaseByCity.find(cid);
            if (buit != purchaseByCity.end()) {
                for (const Json* ap : buit->second) {
                    const Json& a = *ap;
                    const auto& h = a["hint"];
                    double cost = h["goldCost"].num(0);
                    double remaining = h["remaining"].num(5);
                    double urgency = h["defenseUrgency"].num(0);
                    double needReserve = urgency > 0 ? std::min(reserve, 30.0) : std::max(reserve, 55.0);
                    if (goldBudget - cost < needReserve) continue;
                    double baseVal = itemBaseDesire(h["baseItem"].str(a["item"].str()));
                    double s = baseVal * 0.42 + remaining * 4.5 - cost * 0.16 + urgency * 120.0;
                    if (warActive && h["military"].flag()) s += 25.0;
                    if (remaining <= 1.5) s += 30.0;
                    // 终局前用金币抢完工
                    double turnsLeftP = static_cast<double>(maxTurns - turn + 1);
                    if (maxTurns > 0 && remaining > turnsLeftP && baseVal >= 70.0) s += 70.0;
                    if (h["civilian"].flag() && h["baseItem"].str() == "settler" && citiesCount >= cityTarget) s -= 200.0;
                    if (h["military"].flag() && militaryCount >= desiredArmyTarget && urgency <= 0) s -= 160.0;
                    if (s > bestScore) { bestScore = s; bestAction = ap; bestIsProduce = false; curIsSameBest = false; }
                }
            }
            // 信仰招募
            auto fit = faithByCity.find(cid);
            if (fit != faithByCity.end() && faithRecruitPlanned < 1) {
                for (const Json* ap : fit->second) {
                    const Json& a = *ap;
                    const auto& h = a["hint"];
                    double cost = h["faithCost"].num(0);
                    if (cost > faithBudget) continue;
                    std::string item = a["item"].str();
                    bool want = (goal == "religion" || wFaith > 1.2 || !(*player)["religion"].isNull());
                    double s = want ? 130.0 + (item == "apostle" ? 18.0 : 0.0) - cost * 0.05 : -80.0;
                    if (h["defenseUrgency"].num(0) > 0) s += 100.0;
                    if (s > bestScore) { bestScore = s; bestAction = ap; bestIsProduce = false; curIsSameBest = false; }
                }
            }

            if (!bestAction || bestScore <= -1e8) continue;
            const Json& chosen = *bestAction;
            const std::string ct = chosen["type"].str();

            if (ct == "produce") {
                if (hasProd && curOffered && (curIsSameBest || bestScore < bestCurScore + 8.0)) {
                    // 保持当前生产，不浪费进度
                    continue;
                }
                // 若当前在生产中但选项里没有当前项（失效/被强制切换），必须改选
                if (hasProd && curOffered && curIsSameBest) continue;
                addStrategic(chosen);
                // 更新预订状态
                if (chosen.contains("tile") && !chosen["tile"].isNull()) reservedDistrictTiles.insert(chosen["tile"].integer());
                const auto& h = chosen["hint"];
                const std::string base = h["baseItem"].str(chosen["item"].str());
                if (h["kind"].str() == "wonder") wondersPlannedThisTurn++;
                // 替换在建项目时撤销旧的待完成计数
                if (hasProd && city["production"]["item"].str() != chosen["item"].str()) {
                    const std::string prev = city["productionBaseItem"].str(city["production"]["item"].str());
                    if (prev == "settler") pendingSettlers = std::max(0, pendingSettlers - 1);
                    else if (prev == "builder") pendingBuilders = std::max(0, pendingBuilders - 1);
                    if (city["productionMilitary"].flag()) {
                        pendingMil = std::max(0, pendingMil - 1);
                        if (city["productionCapture"].flag()) pendingCapture = std::max(0, pendingCapture - 1);
                        if (city["productionSiege"].flag()) pendingSiege = std::max(0, pendingSiege - 1);
                        if (!city["productionSiege"].flag() && city["productionDomain"].str() == "land" && prev != "scout")
                            reserveDefenders = std::max(0.0, reserveDefenders - 1.0);
                    }
                }
                double oldUpkeep = cityUpkeep[cid];
                double newUpkeep = h["upkeep"].num(0);
                projectedUpkeep += newUpkeep - oldUpkeep;
                cityUpkeep[cid] = newUpkeep;
                if (h["stockCost"].num(0) > 0) {
                    std::string res = h["stockResource"].str();
                    stockSpent[res] += h["stockCost"].num(0) - (h["stockHeld"].num(0));
                }
                if (h["stockPrevHeld"].num(0) > 0) stockSpent[h["stockPrevResource"].str()] -= h["stockPrevHeld"].num(0);
                if (base == "settler") pendingSettlers++;
                else if (base == "builder") pendingBuilders++;
                if (h["military"].flag()) {
                    pendingMil++; militaryPlannedThisTurn++;
                    if (h["canCapture"].flag()) pendingCapture++; if (h["siege"].flag()) pendingSiege++;
                    if (!h["siege"].flag() && !h["airOnly"].flag() && h["domain"].str() == "land" && base != "scout") reserveDefenders += 1.0;
                }
                if (base == "spaceport" || oneOf(base, {"satellite", "moon", "colony", "mars_colony", "exoplanet"})) {
                    spacePendingCount++;
                }
            } else if (ct == "purchase") {
                double cost = chosen["hint"]["goldCost"].num(0);
                addStrategic(chosen);
                goldBudget -= cost;
                const std::string base = chosen["hint"]["baseItem"].str(chosen["item"].str());
                if (base == "settler") pendingSettlers++;
                else if (base == "builder") pendingBuilders++;
                if (chosen["hint"]["military"].flag()) {
                    pendingMil++; militaryPlannedThisTurn++;
                    if (!chosen["hint"]["siege"].flag() && !chosen["hint"]["airOnly"].flag() && chosen["hint"]["domain"].str() == "land" && base != "scout") reserveDefenders += 1.0;
                }
            } else if (ct == "recruitFaith") {
                double cost = chosen["hint"]["faithCost"].num(0);
                addStrategic(chosen);
                faithBudget -= cost;
                faithRecruitPlanned++;
            }
        }
    }

    std::unordered_set<int> reservedDistrictTiles;
    int spacePendingCount = 0;
    int wondersPlannedThisTurn = 0;
    int militaryPlannedThisTurn = 0;
    int faithRecruitPlanned = 0;

    void planHeritage() {
        // 金币赞助伟人：引擎的 heritageAIOrders 只用信仰在 65% 进度时赞助；
        // 我们在金币充裕时用金币提前锁定关键伟人。
        const Json& gp = obs["greatPeople"];
        if (!gp.contains("candidates")) return;
        struct Cand { double v; std::string key; double cost; };
        std::vector<Cand> cands;
        for (const auto& c : gp["candidates"].array) {
            if (c["passed"].flag()) continue;
            std::string key = c["key"].str();
            double points = c["points"].num(0), threshold = std::max(1.0, c["threshold"].num(1));
            double cost = c["gold"].num(9999);
            std::string cls = c["classKey"].str();
            double clsVal = 1.0;
            if (cls == "scientist") clsVal = 1.5;
            else if (cls == "engineer") clsVal = 1.35;
            else if (cls == "general") clsVal = warActive ? 1.3 : 0.9;
            else if (cls == "merchant") clsVal = 1.1;
            else if (cls == "prophet" && (goal == "religion" || wFaith > 1.2)) clsVal = 1.3;
            else if (cls == "admiral") clsVal = 0.5;
            double progress = points / threshold;
            if (points >= threshold) continue; // 引擎 extra 会免费招募，无需花金币
            if (progress < 0.18 && turn < 40) continue;
            if (cost > goldBudget - std::max(55.0, std::min(reserve, 65.0)) || cost > gold * 0.8) continue;
            // 引擎会在 65% 进度用信仰赞助时先出手，避免重复
            if (progress >= 0.65 && c["faith"].num(9999) <= (*player)["faith"].num(0)) continue;
            double v = progress * clsVal * 100.0 + (turn > 50 ? 20.0 : 0.0) - cost * 0.05;
            cands.push_back({v, key, cost});
        }
        std::stable_sort(cands.begin(), cands.end(), [](const Cand& x, const Cand& y) { return x.v > y.v; });
        int taken = 0;
        for (const auto& c : cands) {
            if (taken >= 2) break;
            if (c.cost > goldBudget - 40.0) continue;
            const Json* act = nullptr;
            for (const auto& a : obs["legalActions"].array) {
                if (a["type"].str() == "patronizeGreatPerson" && a["item"].str() == c.key && a["currency"].str() == "gold") { act = &a; break; }
            }
            if (!act) continue;
            addStrategic(*act);
            goldBudget -= c.cost;
            taken++;
        }
    }

    // -----------------------------------------------------------------------
    // 战术层
    // -----------------------------------------------------------------------
    struct CityHit {
        double walls = 0, wall = 0, hp = 0, body = 0;
        bool enter = false, capture = false, skip = false;
        double damage() const { return wall + body; }
    };

    CityHit calcCityHit(const Json& a) const {
        const int id = a["targetCity"].integer(-1);
        const auto& h = a["hint"];
        const bool tower = h["siegeAid"].str() == "tower";
        CityHit hit;
        hit.walls = tower ? 0 : std::max(0.0, h["walls"].num(0) - allocatedWall.count(id) * 0.0 - (allocatedWall.count(id) ? allocatedWall.at(id) : 0.0));
        double cityHpBase = h["cityHp"].num(a["health"].num(100) - (tower ? 0 : h["walls"].num(0)));
        double hpAlloc = allocatedCityHp.count(id) ? allocatedCityHp.at(id) : 0.0;
        hit.hp = std::max(0.0, cityHpBase - hpAlloc);
        double dmg = h["expectedDamage"].num(0);
        if (hit.walls > 0) {
            hit.wall = std::min(hit.walls, dmg);
            dmg -= hit.wall;
        } else if (!tower && h["walls"].num(0) > 0) {
            dmg = h["openCityDamage"].num(0);
        }
        hit.body = std::min(hit.hp, dmg);
        hit.enter = hit.walls + hit.hp == 0 && h["occupationEligible"].flag();
        hit.capture = h["occupationEligible"].flag() && hit.wall >= hit.walls && hit.body >= hit.hp;
        hit.skip = reservedCaptures.count(id) || (!hit.enter && hit.damage() <= 0) ||
                   (hit.walls > hit.wall && hit.wall <= 1 && h["wallMultiplier"].num(0) <= 0);
        return hit;
    }

    double scoreAttackAction(const Json& a, const Json& unit) const {
        const auto& h = a["hint"];
        const std::string type = a["type"].str();
        if (type == "attackCityState") return -1e9;
        const double unitHp = unit["hp"].num(100);
        const double temperature = h["temperature"].num(0.5);
        if (a.contains("targetCity") && !a["targetCity"].isNull()) {
            const int cid = a["targetCity"].integer();
            const CityHit hit = calcCityHit(a);
            if (hit.skip) return -1e9;
            double score = 235.0 + std::min(70.0, hit.damage()) * 0.9;
            if (h["siege"].flag() && hit.walls > 0) score += 70.0 + std::min(45.0, hit.wall * 0.5);
            if (hit.walls > 0 && hit.wall >= hit.walls) score += 25.0;
            if (!h["siegeAid"].str().empty()) score += 65.0;
            if (hit.walls > 0 && h["wallMultiplier"].num(1) > 1.0) score += 20.0;
            if (h["siege"].flag()) score += hit.walls > 0 ? 50.0 : 20.0;
            score += temperature * 30.0;
            if (h["ranged"].flag() && h["supportCapturers"].num(0) > 0) score += 25.0;
            if (hit.enter) score = 920.0;
            else if (hit.capture) score = std::max(score, 780.0 - h["retaliation"].num(0) * 0.6);
            if (h["retaliation"].num(0) >= unitHp * (0.68 + temperature * 0.3)) score -= 160.0;
            if (unitHp < 25 && !h["ranged"].flag()) score -= 200.0;
            if (h["consumable"].flag() && hit.damage() < 12.0) return -1e9;
            if (h["interception"].num(0) > 0) score -= 15.0 * h["interception"].num(0);
            if (hit.hp < 50 && hit.walls <= 0) score += 25.0;
            return score;
        }
        if (a.contains("targetUnit") && !a["targetUnit"].isNull()) {
            const int tid = a["targetUnit"].integer();
            double left = a["health"].num(100) - (allocatedDamage.count(tid) ? allocatedDamage.at(tid) : 0.0);
            if (left <= 0.01) return -1e9;
            double dmg = h["expectedDamage"].num(0);
            double dealt = std::min(left, dmg);
            double retal = h["retaliation"].num(0);
            if (h["civilianCapture"].flag()) return 820.0 - h["danger"].num(0) * 40.0;
            if (h["consumable"].flag() && dealt < 12.0) return -1e9;
            const bool ranged = h["ranged"].flag();
            const bool kill = dealt >= left - 0.01;
            double score;
            if (ranged && retal <= 0.01 && h["interception"].num(0) <= 0) {
                score = 225.0 + dealt * 1.15 + (kill ? 90.0 : 0.0);
            } else {
                score = 150.0 + dealt * 1.05 - retal * 1.05 + (kill ? 80.0 : 0.0);
            }
            auto eit = enemyById.find(tid);
            if (eit != enemyById.end()) {
                const Json& e = *eit->second;
                if (e["ranged"].flag() || e["siege"].flag()) score += 18.0;
                if (e["canCapture"].flag()) score += 14.0;
                if (e["strength"].num(0) >= 45) score += 12.0;
                if (distToNearestOwnCity(e["tile"].integer()) <= 1) score += 45.0;
                if (e["type"].str() == "settler" || e["type"].str() == "builder" || e["type"].str() == "militaryengineer") score += 60.0;
                if (e["hp"].num(100) <= 35) score += 15.0;
            }
            if (a["distance"].num(99) <= 1) score += 14.0;
            if (h["localCombat"].flag()) score += 6.0;
            if (retal >= unitHp * (0.68 + temperature * 0.3)) score -= 150.0;
            if (unitHp < 28 && !ranged) score -= 170.0;
            if (h["interception"].num(0) > 0) score -= 15.0 * h["interception"].num(0);
            if (h["danger"].num(0) > 0 && unitHp < 40 && !ranged) score -= 50.0;
            return score;
        }
        return -1e9;
    }

    double scoreCityAttack(const Json& a) const {
        const auto& h = a["hint"];
        const int tid = a["targetUnit"].integer(-1);
        double left = a["health"].num(100) - (allocatedDamage.count(tid) ? allocatedDamage.at(tid) : 0.0);
        if (left <= 0.01) return -1e9;
        double dmg = std::min(left, h["expectedDamage"].num(0));
        double s = 235.0 + dmg;
        if (dmg >= left - 0.01) s += 65.0;
        auto eit = enemyById.find(tid);
        if (eit != enemyById.end()) {
            const Json& e = *eit->second;
            int et = e["tile"].integer();
            if (distToNearestOwnCity(et) <= 1) s += 70.0;
            if (e["canCapture"].flag()) s += 90.0;
            if (e["ranged"].flag() || e["siege"].flag()) s += 25.0;
        }
        return s;
    }

    double scoreNonAttackAction(const Json& a, const Json& unit) {
        const std::string type = a["type"].str();
        const auto& h = a["hint"];
        const std::string kind = baseKindOf(unit);
        const int uid = unit["id"].integer();
        const int curTile = unit["tile"].integer();
        const double hp = unit["hp"].num(100);
        const double maxHp = std::max(1.0, unit["maxHp"].num(100));
        const bool civilian = isCivilianKind(kind);
        const bool isSettler = kind == "settler";
        const bool isBuilder = kind == "builder";
        const bool isScout = kind == "scout";
        const bool isEnvoy = kind == "envoy";
        const bool isReligious = isReligiousKind(kind);
        const bool isMedical = isMedicalKind(kind);
        const bool isSupport = isSupportKind(kind);
        const bool isTrader = kind == "trader";
        const bool isGreatPerson = unit["greatPerson"].str().size() > 0 || kind == "great_person" || kind == "great_admiral";
        if (isTrader) return -1e9; // 商人的 trade / relocateTrader 由 planTrade 统一处理
        if (isGreatPerson) return -1e9; // 引擎的 heritageAIOrders 会处理伟人

        // ---- 非移动类动作 ----
        if (type == "found") {
            double settle = h["settlement"].num(0);
            return h["first"].flag() ? 1200.0 : (620.0 + settle * 0.7);
        }
        if (type == "improve") {
            double v = h["improvementValue"].num(45);
            double s = 190.0 + v * 1.15 + (h["strategicResource"].flag() ? 130.0 : 0.0) + (h["resource"].flag() ? 25.0 : 0.0);
            if (v <= 0 && !h["strategicResource"].flag() && !h["resource"].flag()) s -= 110.0;
            return s;
        }
        if (type == "repair") {
            double v = h["improvementValue"].num(40);
            return 215.0 + v + (h["strategicResource"].flag() ? 130.0 : 0.0);
        }
        if (type == "chop") {
            double prod = h["production"].num(0);
            double v = h["improvementValue"].num(0);
            if (h["requiresClear"].flag() || h["unblocksImprovement"].flag()) return 165.0 + v * 0.8 + prod * 0.3;
            if (prod > 0 && !h["strategicResource"].flag()) return 85.0 + prod * 0.3;
            return -20.0;
        }
        if (type == "clearMarsh" || type == "plantForest") {
            if (h["work"].str() == type) return 180.0 + h["improvementValue"].num(0);
            return 0.0;
        }
        if (type == "buildRoad") return 50.0 + h["utility"].num(0) * 0.6;
        if (type == "buildFort") {
            double cost = h["goldCost"].num(45);
            if (cost > goldBudget - std::min(reserve * 0.4, 30.0)) return -1e9;
            if (h["resource"].flag()) return -100.0;
            if (h["danger"].flag() && h["frontier"].flag()) return 230.0;
            if (h["danger"].flag()) return 190.0;
            if (citiesCount > 1 && h["used"].num(0) < citiesCount) return 80.0;
            return -60.0;
        }
        if (type == "buildDepot") {
            double cost = h["goldCost"].num(35);
            if (cost > goldBudget - std::min(reserve * 0.4, 30.0)) return -1e9;
            return h["utility"].num(0) > 0 ? 100.0 + h["utility"].num(0) * 0.5 : 20.0;
        }
        if (type == "buildRailroad") return 95.0;
        if (type == "buildTunnel") return 85.0;
        if (type == "pillage") return warActive && !h["homeTerritory"].flag() ? (155.0 + (h["resource"].flag() ? 20.0 : 0.0)) : 55.0;
        if (type == "destroyRoad") return warActive ? 115.0 : 20.0;
        if (type == "destroyFort") return warActive ? 150.0 : 20.0;
        if (type == "harvestResource") return 150.0 + h["amount"].num(1) * 5.0;
        if (type == "removeImprovement") return -100.0;
        if (type == "spread") return 225.0 + (h["foreign"].flag() ? 30.0 : 0.0) + h["followers"].num(0) * 4.0;
        if (type == "theologicalDuel") {
            double ed = h["expectedDamage"].num(0);
            return 170.0 + ed - h["retaliation"].num(0) * 2.0 + (ed >= h["targetHealth"].num(100) ? 70.0 : 0.0);
        }
        if (type == "religiousHeal") return 180.0 + h["healing"].num(0) * 2.0;
        if (type == "excavate") return 240.0 + h["themeProgress"].num(0) * 25.0 + (h.contains("battlefield") ? 15.0 : 0.0);
        if (type == "establishPark" || type == "concert") return 230.0 + h["healing"].num(0) * 3.0;
        if (type == "heal") {
            double s = 220.0 + h["healing"].num(0) * 2.0 + (h["health"].num(100) < 40 ? 40.0 : 0.0);
            s -= h["danger"].num(0) * 110.0;
            return s;
        }
        if (type == "upgrade") {
            double cost = h["goldCost"].num(0);
            double reserveNeeded = std::min(200.0, std::max(warActive || h["defenseDuty"].flag() ? 30.0 : 70.0,
                (projectedUpkeep + std::max(0.0, h["upkeepDelta"].num(0))) * 1.3 + arrears));
            if (goldBudget - cost < reserveNeeded) return -1e9;
            double s = 122.0 + h["strengthGain"].num(0) * 2.2 + h["healingGain"].num(0) * 2.0
                + (h["wallMatch"].flag() ? 60.0 : 0.0) + (h["defenseDuty"].flag() ? 25.0 : 0.0) - cost * 0.08;
            if (h["oldWallMatch"].flag() && !h["wallMatch"].flag()) s -= 120.0;
            if (h["danger"].flag() && hp < 45.0) s -= 150.0;
            if (h["stockCost"].num(0) > 0) {
                std::string res = h["stockResource"].str();
                double avail = h["stockAvailable"].num(0) - stockSpent[res];
                if (avail < h["stockCost"].num(0)) return -1e9;
            }
            return s;
        }
        if (type == "fortify") {
            if (isGreatPerson) return -1e9;
            if (isBuilder) return -30.0;
            double s = 12.0;
            if (hp < 72.0) s = 120.0 + (100.0 - hp);
            else if (h["defenseDuty"].flag()) s = 80.0;
            else if (h["quietHomeGuard"].flag()) s = 70.0;
            else if (h["holdSiege"].flag()) s = 105.0;
            else if (h["siegeStation"].flag()) s = 90.0;
            else if (h["danger"].flag() && h["incomingDamage"].num(0) <= 0) s = 100.0;
            else if (h["homeTerritory"].flag()) s = 40.0;
            if (unit["fortified"].flag() && hp >= maxHp - 0.01) s = -20.0;
            return s;
        }
        if (type == "trainVeteran") {
            if (h["danger"].flag()) return -60.0;
            std::string item = a["item"].str();
            double s = 168.0;
            if (item == "assault") s += (h["ranged"].flag() || h["siege"].flag()) ? 25.0 : (wAggression * 10.0);
            if (item == "bastion") s += h["homeDefense"].flag() ? 35.0 : 8.0;
            if (item == "terrain") s += h["terrain"].flag() ? 30.0 : (isScout ? 25.0 : 10.0);
            if (item == "medicine") s += (100.0 - h["health"].num(100)) * 0.6;
            return s;
        }
        if (type == "linkUnits") {
            if (!warActive) return -80.0;
            int tid = a["targetUnit"].integer(-1);
            std::string tk = tid >= 0 ? baseKindOf(unitAt(tid)) : "";
            bool sup = isSupportKind(kind) || isSupportKind(tk);
            return sup ? 120.0 : -40.0;
        }
        if (type == "unlinkUnits") return -100.0;
        if (type == "mergeCorps") {
            if (militaryCount > 4 || warActive) return 130.0;
            return 45.0;
        }
        if (type == "swap") return h["guardRelief"].flag() ? 540.0 : -100.0;
        if (type == "separate") {
            // separate 动作不带 hint：若目标是已破防的敌城则相当于占领
            if (a.contains("tile") && !a["tile"].isNull()) {
                const Json& dt = tileAt(a["tile"].integer());
                int cid = dt["cityId"].integer(-1);
                if (cid >= 0) {
                    auto ec = enemyCityById.find(cid);
                    if (ec != enemyCityById.end()) {
                        double chp = (*ec->second)["hp"].num(1), cwalls = (*ec->second)["walls"].num(1);
                        if (chp <= 0 && cwalls <= 0 && !reservedCaptures.count(cid)) return 900.0;
                    }
                }
            }
            if (!h["captureCity"].isNull()) return 760.0;
            return -100.0;
        }
        if (type == "patrol") {
            if (h["currentlyPatrolling"].flag()) return -100.0;
            if (h["airThreat"].flag()) return 320.0;
            return h["capital"].flag() ? 110.0 : 70.0;
        }
        if (type == "cancelPatrol") return -600.0;
        if (type == "rebase") {
            if (h["baseLost"].flag()) return 460.0;
            if (h["carrierDeck"].flag()) return 250.0 + h["airProgress"].num(0) * 20.0;
            if (h["airProgress"].num(0) > 0) return 110.0 + h["airProgress"].num(0) * 20.0;
            return -90.0;
        }
        if (type == "recallEnvoy") return h["blockedEvacuation"].flag() ? 820.0 : -100.0;
        if (type == "plunderTrade") return warActive ? 150.0 : 40.0;

        // ---- 移动类 ----
        if (type == "move" || type == "jump") {
            const int dest = a["tile"].integer();
            const double danger = h["danger"].num(0);
            const double rangedThreat = h["rangedThreat"].num(0);
            const double incoming = h["incomingDamage"].num(0);
            const double incomingNow = h["currentIncomingDamage"].num(0);
            const double expl = h["exploration"].num(0);
            const bool escape = incomingNow >= 10.0 && incoming < incomingNow * 0.65;
            double score = -1000.0;

            if (isSettler) {
                double settleDist = h["settleDistance"].num(999);
                double prog = h["settleProgress"].num(0);
                if (prog > 0 && settleDist < 900) {
                    score = 140.0 + prog * 45.0 - std::min(settleDist, 25.0) * 0.7 - danger * 220.0 - rangedThreat * 90.0;
                } else if (settleDist < 900) {
                    score = 10.0 - settleDist * 0.4 - danger * 220.0 - rangedThreat * 90.0;
                } else if (h["settleExploring"].flag()) {
                    score = expl * 2.0 + 25.0 - danger * 220.0;
                } else {
                    score = expl * 1.6 - danger * 220.0;
                }
                if (h["settlement"].num(-100) > 0 && settleDist < 900) score += 25.0;
                if (escape) score = std::max(score, 360.0 - danger * 100.0 - rangedThreat * 40.0);
            } else if (isBuilder) {
                double impDist = h["improveDistance"].num(999);
                double prog = h["improveProgress"].num(0);
                if (impDist < 900) {
                    score = prog > 0 ? (115.0 + prog * 45.0 - std::min(impDist, 25.0) * 0.7 - danger * 200.0 - rangedThreat * 90.0)
                                     : (-35.0 - danger * 200.0 - rangedThreat * 90.0);
                } else if (h["improvable"].flag()) {
                    score = 55.0 - danger * 200.0;
                } else {
                    score = expl * 1.3 - danger * 200.0 - rangedThreat * 90.0;
                }
                if (h["strategicProgress"].num(0) > 0) score += 85.0;
                if (h["hazardDamage"].num(0) > hp * 0.5 && h["currentHazardDamage"].num(0) > h["hazardDamage"].num(0)) score += 300.0;
                if (escape) score = std::max(score, 380.0 - danger * 100.0);
            } else if (isEnvoy) {
                double ed = h["envoyDistance"].num(999);
                score = ed < 900 ? (520.0 - ed * 9.0 + h["envoyProgress"].num(0) * 40.0 - danger * 90.0 - rangedThreat * 40.0) : -50.0;
                if (escape) score = std::max(score, 400.0);
            } else if (isReligious) {
                double rd = h["religionDistance"].num(999);
                score = rd < 900 ? (100.0 + h["religionProgress"].num(0) * 38.0 - std::min(rd, 30.0) * 0.8 - danger * 170.0) : -50.0;
                if (escape) score = std::max(score, 380.0 - danger * 80.0);
            } else if (isMedical) {
                double pd = h["patientDistance"].num(50);
                score = pd < 40 ? (115.0 - std::min(pd, 30.0) * 2.0 + h["patientProgress"].num(0) * 25.0 - danger * 200.0 - rangedThreat * 80.0) : -50.0;
                if (escape) score = std::max(score, 380.0 - danger * 80.0);
            } else if (isSupport || h["specialty"].flag() || h["assaultSupport"].flag()) {
                double sd = h["specialtyDistance"].num(999);
                double prog = h["specialtyProgress"].num(0);
                if (sd < 900 && prog > 0) {
                    score = (h["assaultSupport"].flag() ? 205.0 : 105.0) + prog * 25.0 - danger * 80.0 - incoming * 1.2;
                } else if (h["assaultSupport"].flag() && warActive) {
                    // 走向 siege 目标
                    double bestD = 999;
                    int wcity = nearestEnemyCityTile(warTarget);
                    if (wcity >= 0) bestD = hexDist(dest, wcity);
                    score = 90.0 - bestD * 2.5 - danger * 70.0;
                } else {
                    score = -70.0;
                }
                if (escape) score = std::max(score, 360.0);
            } else if (isScout) {
                score = expl * 2.2 + (h["ruin"].flag() ? 95.0 : 0.0) + (h["village"].flag() ? 40.0 : 0.0) + (h["camp"].flag() ? 25.0 : 0.0)
                    + h["defenseBonus"].num(0) * 0.8 - danger * (hp < 55.0 ? 95.0 : 35.0) - rangedThreat * (hp < 55.0 ? 40.0 : 12.0);
                if (escape) score = std::max(score, 330.0);
            } else {
                // 军事单位
                score = 0.0;
                const bool ranged = unit["ranged"].flag();
                const bool siege = unit["siege"].flag();
                const bool assault = unit["canCapture"].flag() && unit["domain"].str() == "land" && !ranged;
                if (!h["captureCity"].isNull()) score = 950.0;
                if (h["landingCapturer"].flag()) score = std::max(score, 620.0 + h["siegeProgress"].num(0) * 30.0);
                if (h["trafficYield"].flag()) score = std::max(score, 680.0 + (h["yieldWater"].flag() ? 35.0 : 0.0) - danger * 10.0);
                if (h["envoyPassage"].flag()) score = std::max(score, 520.0 - danger * 90.0);
                if (h["captureProgress"].num(0) > 0 && !h["defenseDuty"].flag())
                    score = std::max(score, 310.0 + h["captureProgress"].num(0) * 30.0 - danger * 45.0);
                if (h["defenseDuty"].flag() && h["homeDefenseProgress"].num(0) > 0)
                    score = std::max(score, 235.0 + h["homeDefenseProgress"].num(0) * 28.0 - danger * 30.0 - incoming * 0.8);
                if (h["airDefenseDuty"].flag() && h["homeDefenseProgress"].num(0) > 0)
                    score = std::max(score, 270.0 + h["homeDefenseProgress"].num(0) * 20.0 - danger * 40.0);
                if (h["localCombat"].flag() && h["routeProgress"].num(0) > 0)
                    score = std::max(score, 215.0 + h["routeProgress"].num(0) * 30.0 - incoming * 0.7 - danger * 20.0);
                if (h["fleetProgress"].num(0) > 0 && h["fleetDistance"].num(999) >= 3 && incoming < hp * 0.6)
                    score = std::max(score, std::min(120.0, 60.0 + h["fleetProgress"].num(0) * 15.0));
                // 围城推进
                double siegeDist = h["siegeDistance"].num(999);
                if (warActive && siegeDist < 900 && !h["defenseDuty"].flag()) {
                    double prog = h["siegeProgress"].num(0);
                    if (prog > 0) {
                        double s = 185.0 + prog * 38.0 + h["temperature"].num(0.5) * 45.0 - danger * 45.0 - incoming * 1.1;
                        if (h["siegeGain"].num(0) > 0) s += 35.0;
                        if (h["closeSiege"].flag()) s += 95.0;
                        if (h["firingPosition"].flag()) s += (siege && h["siegeWalls"].num(0) > 0) ? 55.0 : 35.0;
                        if (h["siegeWalls"].num(0) > 0 && siege) s += 25.0;
                        score = std::max(score, s);
                    } else {
                        score = std::max(score, -25.0 - danger * 45.0);
                    }
                }
                // 没有围城提示时的进攻行军
                if (warActive && warTarget >= 0 && siegeDist >= 900 && h["captureCity"].isNull() && !h["defenseDuty"].flag()) {
                    int tcity = nearestEnemyCityTile(warTarget);
                    if (tcity >= 0) {
                        int d = hexDist(dest, tcity);
                        int curD = hexDist(curTile, tcity);
                        if (d < curD) score = std::max(score, 105.0 - d * 2.5 - danger * 35.0 - incoming * 0.8);
                        else if (d == curD) score = std::max(score, 40.0 - danger * 35.0);
                    }
                }
                // 备战集结：朝预定目标城市移动（即使尚未正式宣战）
                if (!warActive && newWarTarget >= 0 && !defensiveCrisis && h["captureCity"].isNull()) {
                    int tcity = nearestEnemyCityTile(newWarTarget);
                    if (tcity >= 0) {
                        int d = hexDist(dest, tcity);
                        int curD = hexDist(curTile, tcity);
                        bool keepHome = h["frontRole"].str() == "guard" && h["atPost"].flag();
                        // 城内唯一守军/正在回防的部队留守；其余部队向预定目标集结
                        if (isSoleCityDefender(unit)) keepHome = true;
                        if (h["defenseDuty"].flag() && h["homeDefenseProgress"].num(0) > 0) keepHome = true;
                        if (!keepHome && militaryCount >= 4 && (d < curD || d == curD)) {
                            if (d < curD) score = std::max(score, 100.0 - d * 2.2 - danger * 30.0 - incoming * 0.6);
                            else score = std::max(score, 30.0);
                        }
                    }
                }
                // 编队协同
                if (h["flankingGain"].num(0) != 0 || h["supportGain"].num(0) != 0) {
                    score += clampd(h["flankingGain"].num(0) * 3.0 + h["supportGain"].num(0) * 2.0, -18.0, 24.0);
                }
                // 防守岗位/占领驻军
                if (h["frontRole"].str() == "guard" && h["atPost"].flag()) score = std::max(score, 530.0);
                else if (h["frontRole"].str() == "guard") score = std::max(score, 120.0 - danger * 40.0);
                if (h["frontGain"].num(0) > 0 && incoming < hp * 0.55 && !h["trafficYield"].flag())
                    score = std::max(score, 225.0 + std::min(6.0, h["frontGain"].num(0)) * 14.0 + h["defenseBonus"].num(0) - incoming);
                // 空投/舰队/空中任务
                if (h["carrierAwaitingAircraft"].flag() && incoming <= 0) score -= 380.0;
                // 生存
                if (escape && (hp < 62.0 || incomingNow >= hp * 0.55 || !h["homeTerritory"].flag()))
                    score = std::max(score, 370.0 + std::min(90.0, (incomingNow - incoming) * 1.5));
                if (hp < 36.0 && danger > 0 && h["captureCity"].isNull()) score = std::max(score, 385.0 - danger * 30.0 - rangedThreat * 20.0);
                if (h["incomingDamage"].num(0) >= hp * 0.9 && h["incomingDamage"].num(0) > incomingNow && h["captureCity"].isNull()) score -= 300.0;
                if (h["holdSiege"].flag() && hp >= 65.0 && incoming < hp * 0.45 && h["captureCity"].isNull()) score = std::max(score, 90.0);
                if (unit["garrisonThreat"].flag() && h["captureCity"].isNull() && h["trafficYield"].flag() == false) score -= 210.0;
                // 工程/平民威胁
                if (h["rangedThreat"].num(0) > 0 && hp < 60.0) score -= rangedThreat * 12.0;
                // 行动力/消耗
                if (h["hazardDamage"].num(0) > hp * 0.5 && h["hazardDamage"].num(0) >= h["currentHazardDamage"].num(0)) score -= 80.0;
                // 后勤
                if (h["supplyChange"].num(0) != 0) score += h["supplyChange"].num(0) * (hp < 60.0 ? 40.0 : 8.0);
                // 已在岗位上守军不要乱跑（准备对某国开战时允许集结）
                if (h["quietHomeGuard"].flag() && !wantsNewWar && newWarTarget < 0 && warTarget < 0 && h["homeDefenseProgress"].num(0) <= 0 && !escape)
                    score = std::min(score, 20.0);
            }
            // 避免在同一格来回摆动
            auto mt = memUnitLastTile.find(uid);
            if (mt != memUnitLastTile.end() && mt->second == dest && dest != curTile) {
                if (!isSettler && !isBuilder && !(h["captureCity"].isNull() == false) && !h["trafficYield"].flag() && !h["envoyPassage"].flag())
                    score -= 16.0;
            }
            return score;
        }
        return -1e9;
    }

    bool isSoleCityDefender(const Json& unit) const {
        int t = unit["tile"].integer();
        const Json& tile = tileAt(t);
        if (tile["cityId"].isNull() || tile["owner"].integer(-1) != pid) return false;
        int cid = tile["cityId"].integer();
        int near = 0;
        for (const auto* u : ownUnits) {
            if ((*u)["id"].integer() == unit["id"].integer()) { near++; continue; }
            if (isCivilianKind(baseKindOf(*u))) continue;
            if (hexDist((*u)["tile"].integer(), t) <= 2) near++;
        }
        (void)cid;
        return near <= 1;
    }

    int nearestEnemyCityTile(int oppId) const {
        auto it = enemyCitiesKnown.find(oppId);
        if (it == enemyCitiesKnown.end() || it->second.empty()) return -1;
        int bestTile = -1, bestDist = 10000;
        // 选择离我方最近、且最弱的敌城作为行军目标
        for (const Json* c : it->second) {
            int ct = (*c)["tile"].integer();
            int d = 10000;
            for (const auto* oc : ownCities) d = std::min(d, hexDist((*oc)["tile"].integer(), ct));
            if (d < bestDist) { bestDist = d; bestTile = ct; }
        }
        return bestTile;
    }

    bool tileFreeForMove(int tile, int selfId, int linkedId) const {
        if (reservedNuclearCells.count(tile)) return false;
        for (const auto& kv : unitPos) {
            if (kv.first == selfId || kv.first == linkedId) continue;
            if (kv.second == tile) return false;
        }
        return true;
    }

    std::unordered_set<int> unlinkedNow;
    std::vector<int> reservedFoundTiles;
    bool moveValidFor(const Json& a, const Json& unit) const {
        int uid = unit["id"].integer();
        int linked = unlinkedNow.count(uid) ? -1 : unit["linkedUnit"].integer(-1);
        int cur = unitPos.count(uid) ? unitPos.at(uid) : unit["tile"].integer();
        int dest = a["tile"].integer();
        // 同格编队：伙伴本批/本回合已行动或行动力不足则无法护送移动/分离
        if (linked >= 0 && orderedUnits.count(linked)) return false;
        if (linked >= 0 && unitPos.count(linked) && unitPos.at(linked) == cur) {
            const Json& partner = unitAt(linked);
            if (partner["acted"].flag() || partner["moves"].integer(0) <= 0) return false;
            if (partner["moves"].integer(0) < unit["moves"].integer(0)) return false;
        }
        if (!tileFreeForMove(dest, uid, linked)) return false;
        for (const auto& step : a["hint"]["transit"].array) {
            int s = step.integer();
            if (s != cur && !tileFreeForMove(s, uid, linked)) return false;
        }
        return true;
    }

    // -----------------------------------------------------------------------
    // 单位行动总规划
    // -----------------------------------------------------------------------
    void planUnits() {
        // 索引单位动作
        std::unordered_map<int, std::vector<const Json*>> byUnit;
        std::vector<const Json*> cityAttacks, nukes, cityNukes;
        for (const auto& a : obs["legalActions"].array) {
            const std::string t = a["type"].str();
            if (t == "nuke") {
                if (a.contains("unit") && !a["unit"].isNull()) nukes.push_back(&a);
                else cityNukes.push_back(&a);
                continue;
            }
            if (t == "cityAttack") { cityAttacks.push_back(&a); continue; }
            if (a.contains("unit") && !a["unit"].isNull()) {
                int uid = a["unit"].integer();
                if (!unitById.count(uid)) continue;
                const Json& u = *unitById[uid];
                if (u["greatPerson"].str().size() > 0) continue;
                byUnit[uid].push_back(&a);
            }
        }

        // 核打击（先处理，以便预留落点）
        int nukeBudgetAtomic = (*player)["nuclearStockpile"].integer(0) - (*player)["committedNukes"].integer(0);
        int nukeBudgetHydro = (*player)["thermonuclearStockpile"].integer(0) - (*player)["committedFusion"].integer(0);
        auto tryNuke = [&](const Json* ap, int actorId) {
            const Json& a = *ap;
            const auto& h = a["hint"];
            std::string item = a.contains("item") ? a["item"].str("atomicbomb") : "atomicbomb";
            int budget = item == "hydrogenbomb" ? nukeBudgetHydro : nukeBudgetAtomic;
            if (budget <= 0) return;
            if (h["neutral"].flag() || h["friendlyUnits"].num(0) > 0 || h["friendlyCities"].num(0) > 0 || h["friendlyFacilities"].num(0) > 0) return;
            if (h["interception"].num(0) > 0) return;
            if (!(h["enemyCityValue"].num(0) >= 140 || h["enemyUnits"].num(0) >= 3)) return;
            addStrategic(a);
            if (item == "hydrogenbomb") nukeBudgetHydro--; else nukeBudgetAtomic--;
            for (const auto& cell : h["footprint"].array) reservedNuclearCells.insert(cell.integer());
            if (actorId >= 0) orderedUnits.insert(actorId);
        };
        for (const Json* a : cityNukes) tryNuke(a, -1);
        for (const Json* a : nukes) {
            int uid = (*a)["unit"].integer(-1);
            if (uid >= 0 && !orderedUnits.count(uid)) tryNuke(a, uid);
        }

        // 为每个单位预计算非攻击最佳动作
        struct Cand { double score; const Json* a; };
        std::unordered_map<int, std::vector<Cand>> nonAttack;
        std::unordered_map<int, double> bestNon;
        for (auto& kv : byUnit) {
            int uid = kv.first;
            const Json& u = unitAt(uid);
            for (const Json* a : kv.second) {
                if (isAttackAction(*a)) continue;
                if (a->contains("unit") && (*a)["unit"].integer() == uid && (*a)["type"].str() == "move") {
                    // 位置合法性稍后检查
                }
                double s = scoreNonAttackAction(*a, u);
                if (s > -1e8) nonAttack[uid].push_back({s, a});
            }
            std::stable_sort(nonAttack[uid].begin(), nonAttack[uid].end(), [](const Cand& x, const Cand& y) { return x.score > y.score; });
            bestNon[uid] = nonAttack[uid].empty() ? -1e9 : nonAttack[uid][0].score;
        }

        // 全局攻击分配（单位攻击 + 城市射击）
        struct AttackCand { double score; const Json* a; int actor; bool city; };
        std::vector<AttackCand> attacks;
        for (auto& kv : byUnit) {
            int uid = kv.first;
            const Json& u = unitAt(uid);
            for (const Json* a : kv.second) {
                if (!isAttackAction(*a)) continue;
                if ((*a)["type"].str() == "attackCityState") continue;
                double s = scoreAttackAction(*a, u);
                if (s > -1e8) attacks.push_back({s, a, uid, false});
            }
        }
        for (const Json* a : cityAttacks) {
            double s = scoreCityAttack(*a);
            if (s > -1e8) attacks.push_back({s, a, (*a)["city"].integer(), true});
        }
        std::stable_sort(attacks.begin(), attacks.end(), [](const AttackCand& x, const AttackCand& y) { return x.score > y.score; });
        std::unordered_set<int> assignedUnits;
        std::unordered_set<int> attackedCities; // 城市射击 actor
        std::vector<const Json*> chosenAttacks;
        // 重新按当前分配评分选择（贪心集火）
        for (size_t round = 0; round < attacks.size(); ++round) {
            // 每轮选当前最高分的可执行攻击
            double bestS = -1e9; int bestIdx = -1; double bestRe = 0;
            for (size_t i = 0; i < attacks.size(); ++i) {
                const auto& ac = attacks[i];
                if (ac.city) {
                    if (attackedCities.count(ac.actor)) continue;
                } else {
                    if (assignedUnits.count(ac.actor)) continue;
                }
                double s;
                if (ac.city) s = scoreCityAttack(*ac.a);
                else s = scoreAttackAction(*ac.a, unitAt(ac.actor));
                if (s > bestS) { bestS = s; bestIdx = static_cast<int>(i); bestRe = s; }
            }
            if (bestIdx < 0 || bestS <= 80.0) break;
            const auto& ac = attacks[bestIdx];
            if (!ac.city) {
                double bn = bestNon.count(ac.actor) ? bestNon[ac.actor] : -1e9;
                // 攻击必须优于普通移动，除非是斩杀/占领
                const auto& h = (*ac.a)["hint"];
                bool kill = false;
                if ((*ac.a).contains("targetUnit") && !(*ac.a)["targetUnit"].isNull()) {
                    int tid = (*ac.a)["targetUnit"].integer();
                    double left = (*ac.a)["health"].num(100) - (allocatedDamage.count(tid) ? allocatedDamage.at(tid) : 0.0);
                    kill = h["expectedDamage"].num(0) >= left - 0.01;
                }
                if (h["occupationEligible"].flag()) kill = true;
                if (bestS < bn * 0.82 && !kill && bestS < 200.0) { attacks[bestIdx].score = -1e9; continue; }
            }
            chosenAttacks.push_back(ac.a);
            if (ac.city) attackedCities.insert(ac.actor);
            else assignedUnits.insert(ac.actor);
            // 分配伤害
            const auto& h = (*ac.a)["hint"];
            if ((*ac.a).contains("targetCity") && !(*ac.a)["targetCity"].isNull()) {
                const int cid = (*ac.a)["targetCity"].integer();
                const CityHit hit = calcCityHit(*ac.a);
                allocatedWall[cid] += hit.wall;
                allocatedCityHp[cid] += hit.body;
                if (hit.capture || hit.enter) reservedCaptures.insert(cid);
            } else if ((*ac.a).contains("targetUnit") && !(*ac.a)["targetUnit"].isNull()) {
                int tid = (*ac.a)["targetUnit"].integer();
                allocatedDamage[tid] += h["expectedDamage"].num(0);
            }
            attacks[bestIdx].score = -1e9;
        }

        // 发出攻击指令
        for (const Json* a : chosenAttacks) {
            if (orders.size() >= 118) break;
            addOrder(orders, *a);
            if ((*a)["type"].str() == "cityAttack") continue;
            int uid = (*a)["unit"].integer(-1);
            if (uid < 0) continue;
            orderedUnits.insert(uid);
            if ((*a)["type"].str() == "attack" && (*a).contains("targetCity") && !(*a)["targetCity"].isNull()) {
                const auto& h = (*a)["hint"];
                if (h["occupationEligible"].flag()) {
                    const CityHit hit = calcCityHit(*a);
                    if (hit.capture || hit.enter) {
                        int cid = (*a)["targetCity"].integer();
                        int ct = -1;
                        auto it = enemyCityById.find(cid);
                        if (it != enemyCityById.end()) ct = (*it->second)["tile"].integer();
                        if (ct >= 0) unitPos[uid] = ct;
                    }
                }
            }
        }

        // 剩余单位按最佳非攻击分数排序处理
        struct UnitCand { double score; int uid; };
        std::vector<UnitCand> orderUnits;
        for (auto& kv : nonAttack) {
            int uid = kv.first;
            if (orderedUnits.count(uid)) continue;
            orderUnits.push_back({bestNon[uid], uid});
        }
        std::stable_sort(orderUnits.begin(), orderUnits.end(), [](const UnitCand& x, const UnitCand& y) { return x.score > y.score; });

        for (const auto& uc : orderUnits) {
            if (orders.size() >= 118) break;
            int uid = uc.uid;
            if (orderedUnits.count(uid)) continue;
            const Json& u = unitAt(uid);
            const auto& cands = nonAttack[uid];
            bool done = false;
            for (const auto& c : cands) {
                if (c.score <= -1e8) continue;
                const Json& a = *c.a;
                const std::string t = a["type"].str();
                if (t == "move" || t == "jump" || t == "separate") {
                    if (!moveValidFor(a, u)) continue;
                }
                if (t == "linkUnits" || t == "mergeCorps" || t == "swap") {
                    int tid = a["targetUnit"].integer(-1);
                    if (tid >= 0 && orderedUnits.count(tid)) continue;
                    if (t == "swap" && tid >= 0 && unitPos.count(tid)) {
                        // 交换位置
                        int myPos = unitPos.count(uid) ? unitPos[uid] : u["tile"].integer();
                        int otherPos = unitPos[tid];
                        unitPos[uid] = otherPos; unitPos[tid] = myPos;
                        orderedUnits.insert(tid);
                    } else if (t == "mergeCorps" && tid >= 0) {
                        orderedUnits.insert(tid);
                        unitPos.erase(tid);
                    } else if (t == "linkUnits" && tid >= 0) {
                        orderedUnits.insert(tid);
                    }
                }
                if (t == "swap") {
                    // 已在上面处理
                }
                // 预算检查
                if (t == "upgrade" && a["hint"]["stockCost"].num(0) > 0) {
                    std::string res = a["hint"]["stockResource"].str();
                    if (a["hint"]["stockAvailable"].num(0) - stockSpent[res] < a["hint"]["stockCost"].num(0)) continue;
                }
                if (t == "upgrade" || t == "buildFort" || t == "buildDepot") {
                    double cost = a["hint"]["goldCost"].num(0);
                    if (cost > goldBudget) continue;
                    goldBudget -= cost;
                    if (t == "upgrade") {
                        projectedUpkeep += std::max(0.0, a["hint"]["upkeepDelta"].num(0));
                        if (a["hint"]["stockCost"].num(0) > 0) stockSpent[a["hint"]["stockResource"].str()] += a["hint"]["stockCost"].num(0);
                    }
                }
                if (t == "improve" || t == "repair" || t == "chop" || t == "clearMarsh" || t == "plantForest" || t == "buildRoad" || t == "buildFort" || t == "buildDepot" || t == "buildRailroad" || t == "buildTunnel") {
                    if (a["hint"]["currentHazardDamage"].num(0) >= u["hp"].num(100) && a["hint"]["currentHazardDamage"].num(0) > 0) continue;
                }
                if (t == "found") {
                    int ft = u["tile"].integer();
                    bool tooClose = false;
                    for (int other : reservedFoundTiles) if (hexDist(other, ft) < 4) { tooClose = true; break; }
                    if (tooClose) continue;
                    reservedFoundTiles.push_back(ft);
                    // 定居者消耗
                    unitPos.erase(uid);
                } else if (t == "move" || t == "jump") {
                    int dest = a["tile"].integer();
                    int oldPos = unitPos.count(uid) ? unitPos[uid] : u["tile"].integer();
                    int linked = unlinkedNow.count(uid) ? -1 : u["linkedUnit"].integer(-1);
                    if (linked >= 0 && unitPos.count(linked) && unitPos[linked] == oldPos) {
                        unitPos[linked] = dest;
                        orderedUnits.insert(linked);
                    }
                    unitPos[uid] = dest;
                    if (!a["hint"]["captureCity"].isNull()) {
                        reservedCaptures.insert(a["hint"]["captureCity"].integer());
                    }
                } else if (t == "separate") {
                    int dest = a["tile"].integer();
                    int linked = u["linkedUnit"].integer(-1);
                    unitPos[uid] = dest;
                    unlinkedNow.insert(uid);
                    if (linked >= 0) unlinkedNow.insert(linked);
                    const Json& dt = tileAt(dest);
                    if (dt["cityId"].integer(-1) >= 0) reservedCaptures.insert(dt["cityId"].integer());
                } else if (t == "rebase") {
                    // 重新部署：更新位置和占用
                    int dest = a["tile"].integer();
                    unitPos[uid] = dest;
                }
                addOrder(orders, a);
                orderedUnits.insert(uid);
                done = true;
                break;
            }
            if (!done) {
                // 无法行动：若是空闲的驻军/军事单位，尝试原地驻防；否则留给下一轮
                // 不发出任何指令
            }
        }
    }

    // -----------------------------------------------------------------------
    // 总决策
    // -----------------------------------------------------------------------
    Json decide() {
        init();
        loadMemory();
        computeStats();
        if (warActive && memWarStartCities <= 0) memWarStartCities = citiesCount;
        if (!warActive) memWarStartCities = 0;
        goldBudget = std::max(0.0, gold - committedGold);
        faithBudget = std::max(0.0, faith - committedFaith);
        computeDoctrine();

        planResearchAndCivic();
        planPolitics();
        planCityDisposition();
        planHeritage();
        planCities();
        planCongressAndGovernors();
        planDiplomacy();
        planCityStatesAndEspionage();
        planTrade();
        planReligionFounding();
        planUnits();

        // 记录记忆
        for (const auto* u : ownUnits) {
            int id = (*u)["id"].integer();
            memUnitLastTile[id] = (*u)["tile"].integer();
        }
        if (warTarget >= 0) memWarTarget = warTarget;
        Json result = Json::obj();
        Json ordersArr = Json::arr();
        for (auto& o : orders) ordersArr.array.push_back(std::move(o));
        result["orders"] = ordersArr;
        result["memory"] = buildMemory();
        return result;
    }

}; // struct Bot

} // namespace nemesis

// 供宿主识别常驻流式协议的锚点（仅在显式要求时启用 SDK 回退，不参与正常决策）。
static int nemesis_sdk_fallback() {
    civ::Strategy strategy;
    return civ::run(strategy);
}

int main() {
    const char* fb = std::getenv("NEMESIS_USE_SDK_FALLBACK");
    if (fb && *fb && std::string(fb) != "0") return nemesis_sdk_fallback();
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);
    std::string line;
    bool first = true;
    while (std::getline(std::cin, line)) {
        if (line.empty()) continue;
        try {
            civ::Json obs = civ::Json::parse(line);
            nemesis::Bot bot(obs);
            civ::Json result = bot.decide();
            std::cout << result.dump() << '\n' << std::flush;
        } catch (const std::exception& e) {
            std::cerr << "NEMESIS error: " << e.what() << '\n';
            std::cout << "{\"orders\":[],\"memory\":null}\n" << std::flush;
            if (!first) { /* 流式模式继续等待下一条观察 */ }
        }
        first = false;
    }
    return 0;
}
