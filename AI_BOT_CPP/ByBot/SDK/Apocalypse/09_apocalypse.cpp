// =============================================================================
//  09_apocalypse.cpp  ——  「天启」 APOCALYPSE
//  HexCivilizations / CivBench 最强挑战 Bot（单文件 C++17 原生驱动）
//
//  作者 / Author : Muse Spark（Devin 中的模型）
//  署名         : Built by Muse Spark — 应玩家之邀，为本游戏量身打造的
//                  最强对手。不修改游戏规则、不读取战争迷雾之外的任何信息，
//                  只靠更狠的算计赢你。
//  日期         : 2026-12-20
//  协议         : stdin 一行 JSON 观测 -> stdout 一行 JSON 指令（同 players/*.cpp）
//  编译         : zig c++ -std=c++17 -O2 -I sdk  （或游戏内玩家面板一键编译）
//
//  设计哲学（为什么它比 01~08 号更恐怖）
//  ----------------------------------
//  01~08 号 Bot 本质上是同一台战术引擎（sdk/civ.hpp 的 civ::decide）换了
//  权重和科技顺序。那台引擎本身已经极强：集火、破墙、占城、后勤、财政、
//  战略库存、核武克制都做得很细。正面重写它只会写得更差。
//
//  所以「天启」不重写战术层，而是做三件原版 Bot 都没做的事：
//
//  1) 自适应战略大脑（每回合重算，而不是出厂写死）
//     读取 observation 里的真实局势 —— 自己与每个对手的胜利进度
//     （player.victory / opponents[].victory）、军力对比、城市数、
//     时代、财政 —— 动态决定本局主攻哪种胜利、该多凶、该留多少钱，
//     再通过 Strategy 权重 + ScoreAdjustment 把意志灌进战术引擎。
//     原版 Bot 的 aggression 等权重是常数；天启的权重是局势的函数。
//
//  2) 完整的科技/市政「路线图」而不是优先级列表
//     原版 priority() 只给列表内项目一个线性加分，引擎仍可能在岔路口
//     选错。天启按胜利路线给出全序路线（科技胜利直奔
//     rocketry->satellites->robotics/nanotech；征服路线直奔当期最强
//     兵种科技），并对路线上的下一步给足加分、对支线给负分，
//     保证不浪费一回合科研。
//
//  3) 针对「人」的压迫感
//     - 盯防领跑者：谁最接近胜利，就对谁加压（宣战倾向、军事部署、
//       文化/宗教反制），不让玩家舒舒服服地滚雪球到终局。
//     - 时机窗口：只在军力比占优且财政健康时宣战；一旦开战，
//       给攻城/占城/集火额外加码，打的是「一波打穿」而不是消耗战。
//     - 终局冲刺：科技胜利三阶段、文化旅游、外交点数接近终点时，
//       全国生产向终局项目倾斜，宁可停掉奇观也不让终点线迟到一回合。
//
//  公平声明：本 Bot 只使用 observation 中合法可见的信息
//  （对手信息均为已相遇且公开的 victory/score 进度），不读迷雾、
//  不改规则、不刷指令。引擎会逐条校验指令，非法指令自动拒绝。
//  它的强，纯粹是算得更深、出手更准、下手更狠。
//
//  玩法提示（给被虐的玩家）：
//  - 它的弱点和所有强 AI 一样：早期被两家同时夹击、被断战略资源、
//    被拖入它不想要的多线战争时，战略大脑会被迫频繁切换路线。
//  - 想赢它，请比它更早确定自己的胜利路线，并全程只走那一条。
// =============================================================================

#include "civ.hpp"

#include <algorithm>
#include <cmath>
#include <map>
#include <set>
#include <string>
#include <vector>

namespace {

// ---------------------------------------------------------------------------
// 静态路线图（key 均已核对 src/rules.mjs 的 TECHS / CIVICS / UNITS / WONDERS）
// ---------------------------------------------------------------------------

// 科技胜利主线：教育/工业打底 -> 火箭 -> 卫星 -> 火星/系外远征
// spaceport 需 rocketry；satellite/moon 需 satellites；mars_colony 需 robotics；
// exoplanet + nanotech 需 rocketry+atomic+computers+robotics。
const std::vector<std::string> TECH_SCIENCE = {
    "pottery", "mining", "animal", "writing", "archery", "masonry", "bronze",
    "currency", "engineering", "ironwork", "apprenticeship", "education",
    "machinery", "mathematics", "printing", "astronomy", "scientifictheory",
    "massproduction", "metalcasting", "industrial", "steam", "electricity",
    "radio", "combustion", "refining", "flight", "rocketry", "computers",
    "satellites", "atomic", "steel", "advflight", "robotics", "lasers",
    "nanotech", "fusion", "telecommunications", "futuretech",
    "horseback", "stirrups", "gunpowder", "ballistics", "banking", "economics",
    "cartography", "celestial", "sailing", "irrigation", "wheel", "construction",
    "shipbuilding", "militarytactics", "buttress", "castles", "siege",
    "militaryscience", "sanitation", "rifling", "combinedarms", "advballistics",
    "nuclearfission", "guidance", "internet", "composites",
};

// 征服主线：每个时代第一时间拿当期最强兵种 + 攻城
const std::vector<std::string> TECH_DOMINATION = {
    "mining", "animal", "pottery", "archery", "bronze", "masonry", "writing",
    "ironwork", "horseback", "engineering", "currency", "apprenticeship",
    "machinery", "stirrups", "mathematics", "militarytactics", "gunpowder",
    "education", "printing", "castles", "siege", "ballistics", "astronomy",
    "scientifictheory", "metalcasting", "massproduction", "industrial", "steam",
    "militaryscience", "rifling", "electricity", "steel", "combustion",
    "refining", "flight", "combinedarms", "rocketry", "advballistics",
    "computers", "atomic", "nuclearfission", "satellites", "robotics", "lasers",
    "fusion", "nanotech", "guidance", "advflight", "telecommunications",
    "banking", "economics", "cartography", "celestial", "sailing", "irrigation",
    "wheel", "construction", "shipbuilding", "buttress", "sanitation", "internet",
    "composites", "futuretech",
};

// 文化主线：市政驱动，科技保 printing/radio/flight/computers 的旅游倍率
const std::vector<std::string> TECH_CULTURE = {
    "pottery", "writing", "mining", "animal", "archery", "masonry", "currency",
    "bronze", "engineering", "education", "apprenticeship", "machinery",
    "printing", "mathematics", "astronomy", "scientifictheory", "banking",
    "massproduction", "metalcasting", "industrial", "steam", "electricity",
    "radio", "combustion", "flight", "computers", "refining", "internet",
    "telecommunications", "ironwork", "horseback", "stirrups", "gunpowder",
    "ballistics", "sanitation", "economics", "steel", "rifling", "rocketry",
    "satellites", "atomic", "robotics", "nanotech", "celestial", "sailing",
    "irrigation", "wheel", "construction", "shipbuilding", "militarytactics",
    "buttress", "castles", "siege", "militaryscience", "advflight",
    "combinedarms", "advballistics", "nuclearfission", "lasers", "fusion",
    "guidance", "composites", "futuretech", "cartography",
};

// 宗教主线：信仰经济 + 自保军力
const std::vector<std::string> TECH_RELIGION = {
    "pottery", "astrology", "writing", "animal", "mining", "archery", "masonry",
    "currency", "irrigation", "bronze", "engineering", "education",
    "apprenticeship", "machinery", "printing", "astronomy", "scientifictheory",
    "mathematics", "massproduction", "industrial", "steam", "electricity",
    "radio", "combustion", "flight", "computers", "ironwork", "horseback",
    "stirrups", "gunpowder", "ballistics", "metalcasting", "refining",
    "rocketry", "satellites", "atomic", "robotics", "nanotech", "banking",
    "economics", "cartography", "celestial", "sailing", "wheel", "construction",
    "shipbuilding", "militarytactics", "buttress", "castles", "siege",
    "militaryscience", "sanitation", "rifling", "steel", "combinedarms",
    "advballistics", "nuclearfission", "lasers", "fusion", "guidance",
    "advflight", "telecommunications", "internet", "composites", "futuretech",
};

// 通用（外交/分数/兜底）：科研文化双修，终局 futuretech/futurecivic 刷外交点
const std::vector<std::string> TECH_BALANCED = {
    "pottery", "mining", "writing", "animal", "archery", "masonry", "currency",
    "bronze", "irrigation", "engineering", "education", "apprenticeship",
    "machinery", "mathematics", "printing", "astronomy", "scientifictheory",
    "banking", "massproduction", "metalcasting", "industrial", "steam",
    "electricity", "radio", "economics", "sanitation", "combustion", "refining",
    "flight", "computers", "rocketry", "satellites", "atomic", "internet",
    "robotics", "telecommunications", "lasers", "nanotech", "fusion",
    "futuretech", "ironwork", "horseback", "stirrups", "gunpowder", "ballistics",
    "militaryscience", "rifling", "steel", "combinedarms", "advballistics",
    "nuclearfission", "guidance", "advflight", "composites", "celestial",
    "sailing", "wheel", "construction", "shipbuilding", "militarytactics",
    "buttress", "castles", "siege", "cartography",
};

const std::vector<std::string> CIVIC_SCIENCE = {
    "code", "craftsmanship", "trade", "workforce", "empire", "state",
    "recordedhistory", "drama", "feudalism", "civilservice", "guilds",
    "humanism", "enlightenment", "exploration", "economy", "urbanization",
    "engineeringcorps", "ideology", "media", "coldwar", "infosociety",
    "globalization", "socialmedia", "nearfuture", "futurecivic",
    "mysticism", "theology", "games", "defensive", "training", "mercenaries",
    "monarchy", "diplomacy", "opera", "colonialism", "naturalhistory",
    "conservation", "nationalism", "mobilization", "suffrage", "classstruggle",
    "professional", "rapiddeployment", "environmentalism", "opensource",
    "digitalsovereignty", "attention", "climateaccord", "algorithmic", "ubi",
    "posthuman", "militarytradition", "navaltradition", "divine", "reform",
};

const std::vector<std::string> CIVIC_DOMINATION = {
    "code", "craftsmanship", "militarytradition", "trade", "workforce",
    "empire", "state", "training", "games", "defensive", "feudalism",
    "mercenaries", "civilservice", "guilds", "exploration", "nationalism",
    "humanism", "economy", "engineeringcorps", "mobilization", "ideology",
    "totalitarian", "coldwar", "rapiddeployment", "media", "globalization",
    "nearfuture", "futurecivic", "drama", "recordedhistory", "mysticism",
    "theology", "monarchy", "divine", "diplomacy", "enlightenment", "opera",
    "colonialism", "urbanization", "naturalhistory", "conservation",
    "suffrage", "classstruggle", "professional", "socialmedia",
    "environmentalism", "infosociety", "opensource", "digitalsovereignty",
    "attention", "climateaccord", "algorithmic", "ubi", "posthuman",
    "navaltradition", "reform",
};

const std::vector<std::string> CIVIC_CULTURE = {
    "code", "trade", "craftsmanship", "empire", "drama", "workforce",
    "mysticism", "state", "recordedhistory", "theology", "feudalism",
    "civilservice", "humanism", "diplomacy", "enlightenment", "opera",
    "exploration", "economy", "media", "ideology", "suffrage", "globalization",
    "socialmedia", "attention", "nearfuture", "futurecivic", "games",
    "guilds", "monarchy", "divine", "reform", "colonialism", "urbanization",
    "naturalhistory", "conservation", "professional", "environmentalism",
    "engineeringcorps", "nationalism", "mobilization", "classstruggle",
    "coldwar", "infosociety", "opensource", "climateaccord", "algorithmic",
    "ubi", "posthuman", "militarytradition", "training", "defensive",
    "mercenaries", "navaltradition", "rapiddeployment", "digitalsovereignty",
};

const std::vector<std::string> CIVIC_RELIGION = {
    "code", "trade", "mysticism", "craftsmanship", "empire", "drama",
    "theology", "workforce", "state", "feudalism", "civilservice", "reform",
    "divine", "monarchy", "humanism", "diplomacy", "enlightenment",
    "exploration", "economy", "ideology", "media", "globalization",
    "socialmedia", "nearfuture", "futurecivic", "recordedhistory", "games",
    "guilds", "opera", "colonialism", "urbanization", "naturalhistory",
    "conservation", "engineeringcorps", "nationalism", "mobilization",
    "suffrage", "classstruggle", "totalitarian", "coldwar", "professional",
    "rapiddeployment", "environmentalism", "infosociety", "opensource",
    "digitalsovereignty", "attention", "climateaccord", "algorithmic", "ubi",
    "posthuman", "militarytradition", "training", "defensive", "mercenaries",
    "navaltradition",
};

const std::vector<std::string> CIVIC_BALANCED = {
    "code", "craftsmanship", "trade", "workforce", "empire", "state",
    "recordedhistory", "drama", "feudalism", "civilservice", "guilds",
    "humanism", "enlightenment", "diplomacy", "exploration", "economy",
    "urbanization", "engineeringcorps", "ideology", "media", "globalization",
    "socialmedia", "infosociety", "nearfuture", "futurecivic", "mysticism",
    "theology", "games", "defensive", "training", "mercenaries", "monarchy",
    "opera", "colonialism", "naturalhistory", "conservation", "nationalism",
    "mobilization", "suffrage", "classstruggle", "professional",
    "rapiddeployment", "environmentalism", "opensource", "digitalsovereignty",
    "attention", "climateaccord", "algorithmic", "ubi", "posthuman",
    "militarytradition", "navaltradition", "divine", "reform", "totalitarian",
    "coldwar",
};

// 每种胜利路线最值得抢的奇观（key 已核对 WONDERS + HERITAGE_WONDERS 注册表）
const std::set<std::string> WONDERS_SCIENCE = {
    "greatlibrary", "oxford", "observatory", "big_ben",
    "great_zimbabwe", "ruhr_valley", "cern_lhc", "fast_telescope",
    "svalbard_vault", "iter_reactor", "broadway", "bletchley_park",
};
const std::set<std::string> WONDERS_CULTURE = {
    "greatlibrary", "oxford", "colosseum", "eiffel", "forbidden", "oracle",
    "hermitage", "louvre", "broadway", "sydney_opera", "taj_mahal",
    "parthenon", "notre_dame", "angkor_wat", "sagrada_familia", "burj_khalifa",
    "empire_state", "cristo_redentor", "golden_gate", "summer_palace",
    "temple_of_heaven", "st_peters", "hagia_sophia", "alhambra",
};
const std::set<std::string> WONDERS_DOMINATION = {
    "terracotta_army", "pyramids", "venetian_arsenal", "ruhr_valley",
    "big_ben", "great_zimbabwe", "alhambra", "himeji_castle", "statue_of_liberty",
    "brandenburg_gate", "panama_canal", "hoover_dam", "three_gorges_dam",
};
const std::set<std::string> WONDERS_RELIGION = {
    "oracle", "stonehenge", "mahabodhi_temple", "hagia_sophia",
    "mont_saint_michel", "borobudur", "temple_of_artemis", "karnak",
    "notre_dame", "angkor_wat", "sankore_madrasa", "dayan_pagoda",
};
const std::set<std::string> WONDERS_DIPLOMACY = {
    "mahabodhi_temple", "potala_palace", "statue_of_liberty", "forbidden",
    "big_ben", "colosseum",
};

// ---------------------------------------------------------------------------
// 局势评估：每回合从 observation 现算，不依赖任何隐藏信息
// ---------------------------------------------------------------------------
struct Situation {
    std::string goal = "science";       // 本回合认定的主攻胜利
    std::string engineGoal;             // obs.player.plan.goal（引擎已提交的路线）
    int turn = 0;
    int maxTurns = 0;
    int myCities = 0;
    int myMilitary = 0;                 // 非平民单位数（近似）
    double myScore = 0;
    double leaderScore = 0;             // 最强对手分数
    int leaderId = -1;
    double leaderProgress = 0;          // 领跑者最接近完成的胜利进度 0..1+
    std::string leaderThreat;           // 领跑者的威胁类型 science/culture/...
    int atWarWith = 0;
    bool anyWar = false;
    bool capitalThreat = false;         // 是否有己方城市 loyalty/被围等（粗略）
    double gold = 0;
    double scienceYield = 0;
    double cultureYield = 0;
    int spaceStage = 0;
    double tourismRatio = 0;            // culture.tourism/target
    double religionRatio = 0;           // converted/total
    double diplomacyRatio = 0;          // points/target
    double dominationRatio = 0;         // owned/total capitals
    int aliveOpponents = 0;
};

double progressOf(const civ::Json& v, const char* key) {
    const auto& node = v[key];
    if (node.isNull()) return 0;
    return node.num(0);
}

// 某个对手最接近完成的胜利进度（只读公开 victory 进度）
double bestProgress(const civ::Json& victory, double& /*unused*/) {
    double best = 0;
    const auto& sci = victory["science"];
    if (!sci.isNull()) best = std::max(best, sci["stage"].num(0) / std::max(1.0, sci["total"].num(4)));
    const auto& cul = victory["culture"];
    if (!cul.isNull()) best = std::max(best, cul["tourism"].num(0) / std::max(1.0, cul["target"].num(1)));
    const auto& rel = victory["religion"];
    if (!rel.isNull()) best = std::max(best, rel["converted"].num(0) / std::max(1.0, rel["total"].num(1)));
    const auto& dom = victory["domination"];
    if (!dom.isNull()) best = std::max(best, dom["owned"].num(0) / std::max(1.0, dom["total"].num(1)));
    const auto& dip = victory["diplomacy"];
    if (!dip.isNull()) best = std::max(best, dip["points"].num(0) / std::max(1.0, dip["target"].num(20)));
    return best;
}

std::string threatKind(const civ::Json& victory) {
    double s = 0, c = 0, r = 0, d = 0, p = 0;
    const auto& sci = victory["science"];
    if (!sci.isNull()) s = sci["stage"].num(0) / std::max(1.0, sci["total"].num(4));
    const auto& cul = victory["culture"];
    if (!cul.isNull()) c = cul["tourism"].num(0) / std::max(1.0, cul["target"].num(1));
    const auto& rel = victory["religion"];
    if (!rel.isNull()) r = rel["converted"].num(0) / std::max(1.0, rel["total"].num(1));
    const auto& dom = victory["domination"];
    if (!dom.isNull()) d = dom["owned"].num(0) / std::max(1.0, dom["total"].num(1));
    const auto& dip = victory["diplomacy"];
    if (!dip.isNull()) p = dip["points"].num(0) / std::max(1.0, dip["target"].num(20));
    double m = s; std::string k = "science";
    if (c > m) { m = c; k = "culture"; }
    if (r > m) { m = r; k = "religion"; }
    if (d > m) { m = d; k = "domination"; }
    if (p > m) { m = p; k = "diplomacy"; }
    return k;
}

Situation assess(const civ::Json& obs) {
    Situation s;
    const auto& player = obs["player"];
    s.turn = obs["turn"].integer();
    s.maxTurns = obs["maxTurns"].integer(0);
    s.engineGoal = player["plan"]["goal"].str();
    s.myCities = static_cast<int>(obs["cities"].array.size());
    s.gold = player["gold"].num();
    s.scienceYield = player["yields"]["science"].num();
    s.cultureYield = player["yields"]["culture"].num();
    s.spaceStage = player["spaceStage"].integer();
    s.myScore = player["victory"]["score"].num(player["score"].num());

    const auto& myV = player["victory"];
    if (!myV.isNull()) {
        const auto& sci = myV["science"];
        if (!sci.isNull()) s.spaceStage = std::max(s.spaceStage, sci["stage"].integer());
        const auto& cul = myV["culture"];
        if (!cul.isNull()) s.tourismRatio = cul["tourism"].num(0) / std::max(1.0, cul["target"].num(1));
        const auto& rel = myV["religion"];
        if (!rel.isNull()) s.religionRatio = rel["converted"].num(0) / std::max(1.0, rel["total"].num(1));
        const auto& dip = myV["diplomacy"];
        if (!dip.isNull()) s.diplomacyRatio = dip["points"].num(0) / std::max(1.0, dip["target"].num(20));
        const auto& dom = myV["domination"];
        if (!dom.isNull()) s.dominationRatio = dom["owned"].num(0) / std::max(1.0, dom["total"].num(1));
    }

    for (const auto& u : obs["units"].array) {
        const std::string t = u["type"].str();
        // 平民单位不计军力（与引擎 civilian 口径大体一致的粗略版）
        static const std::set<std::string> civ = {
            "settler", "builder", "trader", "missionary", "apostle", "inquisitor",
            "guru", "archaeologist", "naturalist", "rockband", "envoy",
            "great_person", "great_admiral", "herbalist", "surgeon", "fieldmedic",
            "ambulance", "militaryengineer", "batteringram", "siegetower",
            "balloon", "observationdrone", "journalist",
        };
        if (!civ.count(t)) ++s.myMilitary;
    }

    for (const auto& o : obs["opponents"].array) {
        if (!o["alive"].flag(true)) continue;
        ++s.aliveOpponents;
        if (o["relation"]["status"].str() == "war") { s.anyWar = true; ++s.atWarWith; }
        const double sc = o["score"].num(o["victory"]["score"].num());
        if (sc > s.leaderScore) { s.leaderScore = sc; s.leaderId = o["id"].integer(); }
        double dummy = 0;
        const double prog = bestProgress(o["victory"], dummy);
        if (prog > s.leaderProgress) {
            s.leaderProgress = prog;
            s.leaderThreat = threatKind(o["victory"]);
            if (sc >= s.leaderScore) s.leaderId = o["id"].integer();
        }
    }
    return s;
}

// 决定本局主攻路线：优先尊重引擎/领袖已提交的 plan.goal（有迟滞，避免横跳），
// 但当某条路线明显更接近终点、或领跑者逼近终点时果断切换/反制。
std::string chooseGoal(const Situation& s) {
    // 已启程的科技胜利不可逆，永远优先走完
    if (s.spaceStage >= 2) return "science";
    if (s.spaceStage >= 1 && s.turn > 60) return "science";
    // 文化/宗教/外交已过大半：收官比改行更重要
    if (s.tourismRatio >= 0.55) return "culture";
    if (s.religionRatio >= 0.5) return "religion";
    if (s.diplomacyRatio >= 0.6) return "diplomacy";
    if (s.dominationRatio >= 0.5) return "domination";

    // 引擎已提交路线且不处于明显劣势时沿用（迟滞，减少路线横跳的浪费）
    const std::string& g = s.engineGoal;
    if (g == "science" || g == "culture" || g == "religion" ||
        g == "domination" || g == "diplomacy") {
        // 除非分数大幅落后且回合尚早，否则不改行
        const bool badlyBehind = s.leaderScore > s.myScore * 1.45 && s.myScore > 0;
        if (!badlyBehind || s.turn > 120) return g;
    }
    // 早期默认科技：科研是一切胜利的底盘，且本作科技胜利链最可控
    if (s.turn <= 40) return "science";
    // 中期看谁离终点最近（自己的进度）
    double best = s.tourismRatio; std::string goal = "culture";
    if (s.religionRatio > best) { best = s.religionRatio; goal = "religion"; }
    if (s.diplomacyRatio > best) { best = s.diplomacyRatio; goal = "diplomacy"; }
    if (s.dominationRatio > best) { best = s.dominationRatio; goal = "domination"; }
    if (best < 0.18) return "science";
    return goal;
}

const std::vector<std::string>& techRoute(const std::string& goal) {
    if (goal == "domination") return TECH_DOMINATION;
    if (goal == "culture") return TECH_CULTURE;
    if (goal == "religion") return TECH_RELIGION;
    if (goal == "science") return TECH_SCIENCE;
    return TECH_BALANCED;
}
const std::vector<std::string>& civicRoute(const std::string& goal) {
    if (goal == "domination") return CIVIC_DOMINATION;
    if (goal == "culture") return CIVIC_CULTURE;
    if (goal == "religion") return CIVIC_RELIGION;
    if (goal == "science") return CIVIC_SCIENCE;
    return CIVIC_BALANCED;
}
const std::set<std::string>& wonderSet(const std::string& goal) {
    if (goal == "domination") return WONDERS_DOMINATION;
    if (goal == "culture") return WONDERS_CULTURE;
    if (goal == "religion") return WONDERS_RELIGION;
    if (goal == "diplomacy") return WONDERS_DIPLOMACY;
    return WONDERS_SCIENCE;
}

// 在全序路线中的位置（越小越优先）；不在路线中返回大数
int routeRank(const std::vector<std::string>& route, const std::string& item) {
    for (size_t i = 0; i < route.size(); ++i)
        if (route[i] == item) return static_cast<int>(i);
    return 10000;
}

bool isDistrictItem(const std::string& item) {
    static const std::set<std::string> d = {
        "campus", "holy", "theater", "commercial", "harbor", "industrial",
        "aqueduct", "spaceport", "airport", "entertainment", "waterpark",
        "govplaza", "diplomatic_quarter", "preserve", "canal", "neighborhood",
        "nationalpark", "dam", "barracks", "missilesilo",
    };
    return d.count(item) != 0;
}

} // namespace

int main() {
    // 基底权重会在每回合被 adjust 闭包按局势再放大/压制；
    // 这里给出一个「科研底盘 + 随时能战」的强力默认值。
    civ::Strategy base;
    base.science = 2.2;
    base.culture = 1.6;   // 实测市政偏慢：文化底盘抬高，政府/政策解锁不能迟到
    base.growth = 1.25;
    base.commerce = 1.35;
    base.industry = 1.7;
    base.faith = 0.8;
    base.aggression = 0.85;
    base.naval = 0.55;
    base.maxCities = 7;  // 实测 8 城低质量不如 7 城高质量；引擎 plan.maxCities 仍会覆盖

    // 注意：civ::decide 每回合调用一次 adjust。闭包必须是无状态纯函数
    // （同一回合内会对每个候选动作调用），局势在闭包内现算，开销可忽略。
    return civ::run(base, [](const civ::Json& obs, const civ::Json& action, double score) {
        const Situation s = assess(obs);
        const std::string goal = chooseGoal(s);
        const std::string type = action["type"].str();
        const std::string item = action["item"].str();
        const auto& h = action["hint"];
        const int turn = s.turn;

        // ---------------- 研究：严格走路线图 ----------------
        if (type == "research" || type == "civic") {
            const auto& route = (type == "research") ? techRoute(goal) : civicRoute(goal);
            const int rank = routeRank(route, item);
            if (rank < 10000) {
                // 路线越靠前加分越高；前 12 步给足，确保不岔路
                score += std::max(0.0, 46.0 - rank * 1.15);
                if (rank <= 3) score += 14;
            } else {
                score -= 18;  // 支线：除非引擎 hint 的 strategicValue 极高，否则别碰
            }
            // 尤里卡/灵感已触发的项目：半价的东西先拿（引擎已算 boosted）
            if (h["boosted"].flag()) score += 6;
            // 终局刷分/外交点：futuretech/futurecivic 可重复且给外交点
            if ((item == "futuretech" || item == "futurecivic") &&
                (goal == "diplomacy" || s.diplomacyRatio >= 0.4)) score += 30;
            return score;
        }

        // ---------------- 生产：按路线与阶段倾斜 ----------------
        if (type == "produce") {
            const std::string kind = h["kind"].str();

            // 1) 终局冲刺：太空项目高于一切（科技路线）
            if (goal == "science") {
                if (item == "satellite" || item == "moon" || item == "colony" ||
                    item == "mars_colony" || item == "exoplanet") score += 120;
                else if (item == "spaceport") score += 85;
                else if (item == "ground_laser" || item == "orbital_laser") score += 55;
                else if (item == "research") score += 26;  // 科研资助项目补科技
            }
            // 文化收官：旅游项目与广播中心
            if (goal == "culture") {
                if (item == "festival") score += 30;
                if (item == "broadcast" || item == "opera" || item == "museum" ||
                    item == "amphitheater" || item == "nationalpark" ||
                    item == "stadium" || item == "aquaticscenter") score += 34;
                if (item == "theater") score += 30;
            }
            // 宗教收官：圣地链 + 祈祷项目
            if (goal == "religion") {
                if (item == "prayer") score += 26;
                if (item == "holy" || item == "shrine" || item == "temple") score += 30;
            }

            // 2) 奇观：只抢本路线清单内的，且中前期才抢（后期让位给终局/军队）
            if (kind == "wonder") {
                if (wonderSet(goal).count(item)) {
                    score += (turn < 90 ? 58 : turn < 150 ? 30 : 8);
                    // 外交奇观额外点数
                    if (item == "mahabodhi_temple" || item == "potala_palace" ||
                        item == "statue_of_liberty") score += 22;
                } else {
                    score -= 42;  // 不在本路线：不陪跑，不浪费几十回合产能
                }
            }

            // 3) 区域：按胜利路线排区域优先级（特色区域未完工也不怕：
            //    引擎只会给合法动作，非法/未解锁的根本不会出现在候选里）
            if (isDistrictItem(item)) {
                if (goal == "science") {
                    if (item == "campus") score += (turn < 50 && !s.anyWar ? 56 : 46);
                    else if (item == "industrial") score += 34;
                    else if (item == "commercial" || item == "harbor") score += 20;
                    else if (item == "spaceport") score += 85;
                } else if (goal == "culture") {
                    if (item == "theater") score += 46;
                    else if (item == "campus" || item == "commercial") score += 22;
                    else if (item == "industrial") score += 18;
                } else if (goal == "religion") {
                    if (item == "holy") score += 48;
                    else if (item == "campus" || item == "theater") score += 20;
                    else if (item == "industrial") score += 18;
                } else if (goal == "domination") {
                    if (item == "industrial") score += 40;
                    else if (item == "campus") score += 30;
                    else if (item == "commercial") score += 22;
                    else if (item == "barracks") score += 26;
                } else {  // diplomacy / balanced
                    if (item == "campus") score += 34;
                    else if (item == "commercial" || item == "diplomatic_quarter") score += 30;
                    else if (item == "industrial" || item == "theater") score += 22;
                    else if (item == "govplaza") score += 26;
                }
                // 住房瓶颈时水渠/社区优先（人口就是产出）
                if (item == "aqueduct" || item == "neighborhood") score += 14;
            }

            // 4) 建筑链：学院链/工业链/商业链按路线补强
            if (item == "library" || item == "university" || item == "lab" ||
                item == "nuclear") {
                score += (goal == "science" ? 42 : 24);
                // 逆风对冲：开局科研慢启动时，第一座图书馆不能迟到
                if (turn < 50 && !s.anyWar && item == "library") score += 12;
            }
            // 逆风对冲：科技明显落后时，用「科研资助」项目直接补科技
            if (item == "research") {
                const int techs = static_cast<int>(obs["player"]["techs"].array.size());
                if (techs * 12 < turn) score += 30;
            }
            if (item == "workshop" || item == "factory" || item == "powerplant" ||
                item == "coalplant" || item == "oilplant" || item == "hydroplant" ||
                item == "windplant" || item == "solarplant") {
                score += (goal == "domination" || goal == "science" ? 34 : 24);
            }
            if (item == "market" || item == "bank" || item == "exchange") {
                score += (goal == "diplomacy" ? 34 : 20);
            }
            if (item == "monument" || item == "granary") score += 12;  // 开局万金油

            // 5) 扩张：前期敢铺，但单城质量优先；战争/终局期收住
            if (item == "settler") {
                const int cap = (turn < 50 ? 6 : turn < 110 ? 8 : 9);
                if (s.myCities < cap && !s.anyWar) score += 38;
                else if (s.myCities < 5) score += 14;
                else score -= 30;
            }
            if (item == "builder") score += 16;   // 改良就是即时产出
            if (item == "trader") score += 18;    // 商路是金币+关系双收益

            // 6) 军事生产：平时留底线，战时/征服路线拉满；临近终局时让位
            if (h["military"].flag()) {
                if (goal == "domination") score += s.anyWar ? 52 : 34;
                else if (s.anyWar) score += 38;
                else score += 6;  // 和平期只维持底线军力，不穷兵黩武
                if (h["siege"].flag() && s.anyWar) score += 30;  // 有墙就必须有炮
                // 终局冲刺期（科技 stage>=2 / 文化>75%）压制非必要军事生产
                const bool endgame = (goal == "science" && s.spaceStage >= 2) ||
                                     (goal == "culture" && s.tourismRatio >= 0.75);
                if (endgame && !s.anyWar) score -= 46;
            }
            return score;
        }

        // ---------------- 购买：只买「等不起」的东西 ----------------
        if (type == "purchase") {
            if (h["defenseUrgency"].num() > 0) score += 60;       // 救命的兵立刻买
            else if (item == "builder" || item == "settler") score += 14;
            else if (goal == "science" && s.spaceStage >= 2) score -= 40;  // 终局现金留给关键时刻
            return score;
        }

        // ---------------- 战斗：开战后打「一波流」 ----------------
        if (type == "attack") {
            if (action.contains("targetCity")) {
                score += 26;
                if (h["siege"].flag()) score += 18;  // 炮先说话
            }
            // 击杀确认时更果断（引擎 allocatedDamage 已防重复集火，这里只加意愿）
            if (h["expectedDamage"].num() >= action["health"].num(1000)) score += 16;
            return score;
        }
        if (type == "cityAttack") { score += 14; return score; }
        if (type == "nuke") {
            // 核武是终局谈判桌，不是开局问候：只在能改变战局时用。
            // 引擎本身已有 friendly/拦截/价值门槛，这里再收紧：
            // 对手领跑且常规手段追不上时，核打击是合法的反制。
            if (s.leaderProgress >= 0.7 && s.leaderId >= 0) score += 40;
            return score;
        }

        // ---------------- 外交：对领跑者加压，对其余人留后路 ----------------
        if (type == "war") {
            // 宣战对象就是这个 action 的 player 字段（引擎生成时已带 warPlan）
            // 注意：decide 本身已有 warPlan.declare + 财政健康门槛，
            // 这里只调意愿，不会让它对强敌自杀式宣战。
            const int target = action["player"].integer(-1);
            const bool isLeader = (target == s.leaderId);
            if (isLeader && s.leaderProgress >= 0.55) score += 55;  // 狙击领跑者
            if (goal == "domination") score += 22;
            // 中期扩张窗口：军力成型后主动抢弱邻的城（Civ6 强 AI 的标准打法）。
            // 复盘显示纯和平发育会被打仗抢城的对手滚雪球压过。
            const bool midGame = turn >= 35 && turn <= 130;
            const bool armyReady = s.myMilitary >= 6 + s.myCities;
            if (midGame && armyReady && !s.anyWar) score += 26;
            if (s.atWarWith >= 1) score -= 45;   // 不轻易开第二战场
            if (turn < 12) score -= 60;          // 开局先发育，不无谓树敌
            return score;
        }
        if (type == "peace") {
            // 打得赢就别轻易停；打不赢/终局在望时果断停战收官
            const bool endgame = (goal == "science" && s.spaceStage >= 2) ||
                                 (goal == "culture" && s.tourismRatio >= 0.7) ||
                                 (goal == "diplomacy" && s.diplomacyRatio >= 0.6);
            if (endgame) score += 48;
            if (goal == "domination" && s.dominationRatio < 0.6) score -= 35;
            return score;
        }
        if (type == "denounce") {
            const int target = action["player"].integer(-1);
            if (target == s.leaderId && s.leaderProgress >= 0.5) score += 26;
            return score;
        }
        if (type == "spread") {  // 宗教传播
            score += (goal == "religion" ? 42 : 8);
            return score;
        }
        if (type == "trade") {
            score += (goal == "diplomacy" || goal == "culture" ? 16 : 8);
            return score;
        }
        if (type == "recruitFaith") {
            if (goal == "religion") score += 36;
            else if (item == "apostle" || item == "missionary") score -= 12;
            return score;
        }
        if (type == "upgrade") score += 12;  // 旧兵升级永远比新兵便宜
        if (type == "mergeCorps") score += 10;  // 合并军团/军：后期战力密度
        if (type == "trainVeteran") score += 8; // 老兵晋升：活着的经验最值钱

        return score;
    });
}
