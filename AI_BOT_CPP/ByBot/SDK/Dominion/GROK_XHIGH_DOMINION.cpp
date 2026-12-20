// =====================================================================================
//  DOMINION · 统御 —— CivBench 挑战型原生 C++ 对手
//
//  作者 / Author : Devin（Cognition）· Grok 4.7 XHigh
//  日期 / Date   : 2026-12-20
//  署名 / Signed : —— Devin, Cognition AI
//
//  在游戏自己的 sdk/civ.hpp 上决策。SDK 负责本回合占位、资源预留、攻城伤害分配、
//  撤退和协议限制；本文件负责把扩张、科技、产能、军备和开战压成一个更狠的对手。
//  只对 legalActions 里的动作改分，不读取其他席位，不改游戏状态。
//
//  导入游戏时选这一份 .cpp。宿主看到 civ::run(...) 会以常驻进程逐行收发。
// =====================================================================================
#include "civ.hpp"
#include <optional>
#include <unordered_map>

namespace dominion {
using civ::Json;

bool one(const std::string& key, std::initializer_list<const char*> list) {
    return std::find(list.begin(), list.end(), key) != list.end();
}
std::string itemOf(const Json& action) {
    const std::string base = action["hint"]["baseItem"].str();
    return base.empty() ? action["item"].str() : base;
}
bool spaceItem(const std::string& key) {
    return one(key, {"spaceport", "satellite", "moon", "colony", "mars_colony", "exoplanet", "ground_laser", "orbital_laser"});
}
bool growthTech(const std::string& key) {
    return one(key, {"pottery", "animal", "mining", "irrigation", "masonry", "bronze", "writing", "currency", "engineering", "apprenticeship", "wheel", "construction"});
}

struct Read {
    int turn = 1, cities = 0, settlers = 0, builders = 0, military = 0, capturers = 0, siege = 0, campuses = 0;
    std::unordered_map<int, std::string> kindByUnit;
    bool war = false, invaded = false, poor = false, science = true;
    double threat = 0;
    std::string goal;
    explicit Read(const Json& obs) {
        turn = std::max(1, obs["turn"].integer(1));
        cities = static_cast<int>(obs["cities"].array.size());
        const auto& plan = obs["player"]["plan"];
        goal = plan["goal"].str();
        science = plan["scienceVictory"].flag(true);
        threat = plan["frontierThreat"].num();
        const auto& finance = obs["player"]["finance"];
        poor = finance["arrears"].num() > 0.01 || finance["projectedNet"].num() < -2;
        for (const auto& other : obs["opponents"].array)
            if (other["alive"].flag(true) && other["relation"]["status"].str() == "war") war = true;
        auto count = [&](const std::string& kind, bool mil, bool cap, bool guns) {
            if (kind == "settler") settlers++;
            if (kind == "builder") builders++;
            if (mil) military++;
            if (cap) capturers++;
            if (guns) siege++;
        };
        for (const auto& unit : obs["units"].array) {
            std::string kind = unit["baseItem"].str(unit["type"].str());
            kindByUnit[unit["id"].integer()] = kind;
            count(kind, unit["strength"].num() + unit["ranged"].num() > 0 && !unit["civilian"].flag(), unit["canCapture"].flag(), unit["siege"].flag());
        }
        for (const auto& city : obs["cities"].array) {
            std::string kind = city["productionBaseItem"].str(city["production"]["item"].str());
            count(kind, city["productionMilitary"].flag(), city["productionCapture"].flag(), city["productionSiege"].flag());
            if (city["underSiege"].flag() || city["hp"].num(200) < 80) invaded = true;
            for (const auto& building : city["buildings"].array) if (one(building.str(), {"campus", "library", "university", "lab"})) campuses++;
        }
    }
};

double score(const Json& obs, const Json& action, double base, const Read& ctx) {
    if (!std::isfinite(base) || base <= -250) return base;
    const std::string type = action["type"].str() == "jump" ? "move" : action["type"].str();
    const auto& hint = action["hint"];
    const std::string item = itemOf(action);
    const int cities = std::max(1, ctx.cities);
    const bool early = ctx.turn < 80 && cities < 5 && !ctx.war && !ctx.invaded;

    if (type == "produce") {
        double turns = hint["turns"].num(99);
        if (item == "settler") {
            bool can = hint["population"].integer(3) >= 2 && turns <= 45 && hint["defenseUrgency"].num() <= 0;
            if (can && ctx.settlers < 2 && cities < 8 && !ctx.poor) return 260 - turns * 1.5;
            return -180;
        }
        if (item == "builder") {
            int want = std::min(4, cities);
            if (ctx.builders < want && turns <= 12) return base + 90;
            if (hint["strategicDeposit"].flag()) return base + 40;
            return base - 30;
        }
        if (one(item, {"scout", "skirmisher", "ranger", "specops"})) return ctx.turn < 30 && ctx.military < 3 ? base + 20 : base - 80;
        if (hint["kind"].str() == "unit" && hint["military"].flag()) {
            if (!ctx.war && !ctx.invaded && hint["defenseUrgency"].num() <= 0 && cities < 4 && ctx.settlers + cities < 4) return base - 90;
            if ((ctx.war || ctx.invaded || ctx.threat > 25) && hint["canCapture"].flag() && ctx.capturers < std::max(3, cities / 2 + 1)) return base + 55;
            if ((ctx.war || ctx.threat > 30) && hint["siege"].flag() && ctx.siege < 3) return base + (hint["wallMatch"].flag() ? 70 : 30);
            if (hint["domain"].str() == "land" && hint["ranged"].num() > 0 && ctx.military >= 3) return base + 15;
            if (hint["obsolete"].flag()) return base - 160;
        }
        if (item == "monument" && turns <= 12) return base + (cities <= 4 ? 70 : 20);
        if (one(item, {"campus", "library", "university", "lab"}) && ctx.science) return base + 55 + hint["adjacency"].num() * 4;
        if (one(item, {"industrial", "workshop", "factory"})) return base + 40 + hint["adjacency"].num() * 3;
        if (one(item, {"commercial", "market", "bank", "harbor"}) && ctx.poor) return base + 45;
        if (one(item, {"granary", "watermill"}) && early) return base + 25;
        if (one(item, {"walls", "medievalwalls", "renaissancewalls", "steelwalls"}) && (ctx.war || ctx.invaded || ctx.threat > 20)) return base + 45;
        if (spaceItem(item) && ctx.science && (ctx.goal == "science" || obs["player"]["spaceStage"].integer() > 0) && cities >= 4) return base + 80;
        if (hint["kind"].str() == "wonder" && early && cities < 3) return base - 40;
    } else if (type == "research" || type == "civic") {
        if (item == obs["player"][type].str()) base += 8;
        if (!obs["player"]["techs"].contains("pottery") && item == "pottery") return base + 70;
        if (ctx.turn < 70 && growthTech(item)) return base + 28;
        if (ctx.war && one(item, {"archery", "bronze", "ironwork", "machinery", "gunpowder", "siege", "rifling", "steel", "militarytradition", "nationalism", "mobilization"})) return base + 30;
        if (ctx.science && one(item, {"writing", "education", "scientifictheory", "computers", "rocketry", "satellites"})) return base + 24;
    } else if (type == "move") {
        auto found = ctx.kindByUnit.find(action["unit"].integer());
        const std::string kind = found == ctx.kindByUnit.end() ? std::string() : found->second;
        if (kind == "settler") {
            double progress = hint["settleProgress"].num();
            if (hint.contains("settleProgress") && progress <= 0) return -200;
            if (progress > 0) return 220 + progress * 40 - hint["danger"].num() * 80;
        }
        if (kind == "builder" && hint["improveProgress"].num() > 0) return base + 40 + hint["improvementValue"].num() * 0.3;
        if (kind == "scout" && hint["exploration"].num() >= 6 && hint["danger"].num() == 0) return base + 12;
    } else if (type == "improve" || type == "repair" || type == "chop") {
        return base + 20 + (hint["strategicResource"].flag() ? 30 : 0);
    } else if (type == "found") {
        if (hint["first"].flag() || hint["settlement"].num() >= 20) return 900 + hint["settlement"].num();
        return base;
    } else if (type == "war") {
        if (!hint["warPlan"]["declare"].flag()) return -200;
        if (hint["ourPower"].num() < hint["theirPower"].num() * 1.05 || ctx.capturers < 2 || ctx.invaded) return base - 80;
        return base + 25;
    } else if (type == "peace") {
        if (hint["ourPower"].num() < hint["theirPower"].num() * 0.75 || ctx.invaded) return base + 40;
    } else if (type == "attack") {
        double dealt = hint["expectedDamage"].num(), ret = hint["retaliation"].num();
        if (action.contains("targetUnit") && dealt >= action["health"].num(100)) return base + 45;
        if (action.contains("targetCity") && hint["siege"].flag()) return base + 25;
        if (hint["occupationEligible"].flag() && hint["captureNow"].flag()) return base + 80;
        if (!hint["ranged"].flag() && ret > dealt * 1.15 && dealt < action["health"].num(100)) return base - 35;
        if (hint["ranged"].flag() && ret <= 0 && hint["interception"].num() <= 0) return base + 18;
    } else if (type == "purchase") {
        if (item == "settler") return -150;
        if (item == "builder" && ctx.builders < cities && hint["remaining"].num() >= 3) return base + 20;
    }
    return base;
}

struct Director {
    double operator()(const Json& obs, const Json& action, double value) const {
        static int seenTurn = -1, seenPlayer = -2;
        static std::optional<Read> ctx;
        int turn = obs["turn"].integer(), player = obs["player"]["id"].integer();
        if (!ctx || turn != seenTurn || player != seenPlayer) {
            ctx.emplace(obs);
            seenTurn = turn;
            seenPlayer = player;
        }
        return score(obs, action, value, *ctx);
    }
};
}

int main() {
    civ::Strategy profile;
    profile.science = 2.4;
    profile.industry = 2.15;
    profile.growth = 1.9;
    profile.commerce = 1.45;
    profile.culture = 1.15;
    profile.faith = 0.7;
    profile.aggression = 1.85;
    profile.naval = 1.05;
    profile.maxCities = 10;
    profile.techPriority = {"pottery", "animal", "mining", "irrigation", "writing", "archery", "bronze", "currency", "masonry", "engineering", "apprenticeship", "education", "machinery", "gunpowder", "industrial", "scientifictheory", "computers", "rocketry", "satellites"};
    profile.civicPriority = {"code", "craftsmanship", "workforce", "trade", "empire", "state", "games", "feudalism", "guilds", "recordedhistory", "engineeringcorps", "nationalism", "mobilization"};
    return civ::run(profile, dominion::Director{});
}
