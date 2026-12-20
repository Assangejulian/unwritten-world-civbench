// KIMI OVERMIND / 终局执政官
// Author: Kimi K3.1 Pro Max
// Built for hex-civilizations. Uses only the seat's observation and legalActions.
#include "civ.hpp"

namespace overmind {
using civ::Json;

constexpr const char* BOT_ID = "KIMI_OVERMIND";
constexpr const char* BOT_VERSION = "1.0.0";

bool oneOf(const std::string& value, std::initializer_list<const char*> choices) {
    for (const char* choice : choices) if (value == choice) return true;
    return false;
}

std::string baseKind(const Json& unit) {
    const std::string base = unit["baseItem"].str();
    return base.empty() ? unit["type"].str() : base;
}

bool civilian(const std::string& kind) {
    return oneOf(kind, {
        "settler", "builder", "trader", "envoy", "great_person", "great_admiral",
        "herbalist", "surgeon", "fieldmedic", "ambulance", "archaeologist",
        "naturalist", "rockband", "militaryengineer", "batteringram", "siegetower",
        "balloon", "observationdrone", "missionary", "apostle", "inquisitor", "guru"
    });
}

struct Context {
    int turn = 1;
    int cities = 0;
    int desiredCities = 6;
    int military = 0;
    int landMilitary = 0;
    int capturers = 0;
    int siege = 0;
    int builders = 0;
    int settlers = 0;
    int scouts = 0;
    int coastal = 0;
    double threat = 0;
    double progress = 0;
    bool war = false;
    bool emergency = false;
    bool poor = false;
    bool scienceFinish = false;
    bool cultureFinish = false;
    bool dominationFinish = false;
    bool religionFinish = false;
    bool walledEnemy = false;
    std::map<std::string, int> counts;
};

Context analyze(const Json& obs) {
    Context ctx;
    ctx.turn = std::max(1, obs["turn"].integer(1));
    ctx.cities = static_cast<int>(obs["cities"].array.size());
    ctx.progress = std::clamp(ctx.turn / std::max(1.0, obs["maxTurns"].num(500)), 0.0, 1.0);
    const auto& plan = obs["player"]["plan"];
    ctx.coastal = plan["coastalCities"].integer();
    ctx.threat = plan["frontierThreat"].num();
    const std::string goal = plan["goal"].str();
    ctx.scienceFinish = goal == "science" || obs["player"]["spaceStage"].integer() > 0;
    ctx.cultureFinish = goal == "culture";
    ctx.dominationFinish = goal == "domination";
    ctx.religionFinish = goal == "religion";

    for (const auto& other : obs["opponents"].array) {
        if (!other["alive"].flag(true) || other["relation"]["status"].str() != "war") continue;
        ctx.war = true;
        for (const auto& city : other["cities"].array)
            if (city["walls"].num() > 0 || city["appearance"]["wallIntegrity"].num() > 0) ctx.walledEnemy = true;
    }
    for (const auto& action : obs["legalActions"].array) {
        const double urgency = action["hint"]["defenseUrgency"].num();
        if (urgency > 0) {
            ctx.emergency = true;
            ctx.threat = std::max(ctx.threat, 45 + urgency * 20);
        }
    }

    auto count = [&](const Json& entity, bool production) {
        const std::string kind = production
            ? entity["productionBaseItem"].str(entity["production"]["item"].str())
            : baseKind(entity);
        if (kind.empty()) return;
        ctx.counts[kind]++;
        const bool military = production ? entity["productionMilitary"].flag() : !civilian(kind);
        const std::string domain = production ? entity["productionDomain"].str() : entity["domain"].str("land");
        const bool capture = production ? entity["productionCapture"].flag() : entity["canCapture"].flag();
        const bool siege = production ? entity["productionSiege"].flag() : entity["siege"].flag();
        if (military) {
            ctx.military++;
            if (domain == "land") ctx.landMilitary++;
            if (capture) ctx.capturers++;
            if (siege) ctx.siege++;
        }
        if (kind == "builder") ctx.builders++;
        if (kind == "settler") ctx.settlers++;
        if (oneOf(kind, {"scout", "skirmisher", "ranger", "specops"})) ctx.scouts++;
    };
    for (const auto& unit : obs["units"].array) count(unit, false);
    for (const auto& city : obs["cities"].array) if (!city["production"].isNull()) count(city, true);

    const auto& finance = obs["player"]["finance"];
    const double grossGold = finance["grossGold"].num(obs["player"]["yields"]["gold"].num());
    const double projectedUpkeep = finance["projectedUpkeep"].num();
    const double treasury = std::max(0.0, obs["player"]["gold"].num() - obs["player"]["committedGold"].num());
    ctx.poor = finance["arrears"].num() > .01 ||
        (grossGold + 1e-6 < projectedUpkeep && treasury < std::max(20.0, projectedUpkeep * 3));

    const int planned = plan["maxCities"].integer(5);
    ctx.desiredCities = std::min(10, std::max(6, planned + (ctx.turn < 70 ? 1 : 2)));
    if (ctx.war && ctx.cities >= 4) ctx.desiredCities = std::min(ctx.desiredCities, std::max(5, planned));
    if (ctx.poor) ctx.desiredCities = std::min(ctx.desiredCities, std::max(3, ctx.cities));
    if (ctx.emergency && ctx.cities <= 1) ctx.desiredCities = std::min(ctx.desiredCities, ctx.cities);
    return ctx;
}

civ::Strategy strategyFor(const Json& obs, const Context& ctx) {
    civ::Strategy strategy;
    strategy.science = ctx.scienceFinish ? 2.8 : 2.25;
    strategy.industry = ctx.war || ctx.dominationFinish ? 2.35 : 2.0;
    strategy.growth = ctx.cities < 3 ? 1.85 : 1.35;
    strategy.commerce = ctx.poor ? 2.25 : 1.45;
    strategy.culture = ctx.cultureFinish ? 2.35 : 1.2;
    strategy.faith = ctx.religionFinish ? 2.4 : .65;
    strategy.aggression = ctx.emergency ? 2.9 : ctx.war ? 2.55 : ctx.dominationFinish ? 2.3 : 1.75;
    strategy.naval = std::min(2.6, .55 + ctx.coastal * .34 + (obs["player"]["plan"]["goal"].str() == "naval" ? 1.0 : 0.0));
    strategy.maxCities = ctx.desiredCities;
    strategy.techPriority = {
        "pottery", "writing", "mining", "masonry", "currency", "bronze", "archery",
        "engineering", "apprenticeship", "education", "mathematics", "machinery",
        "printing", "astronomy", "massproduction", "scientifictheory", "industrial",
        "steam", "electricity", "radio", "computers", "combustion", "refining",
        "flight", "rocketry", "satellites", "telecommunications", "guidance", "robotics"
    };
    strategy.civicPriority = {
        "code", "craftsmanship", "workforce", "trade", "empire", "state", "games",
        "drama", "civilservice", "feudalism", "guilds", "recordedhistory", "humanism",
        "exploration", "enlightenment", "nationalism", "economy", "ideology",
        "engineeringcorps", "mobilization", "coldwar", "rapiddeployment"
    };
    return strategy;
}

bool spaceItem(const std::string& item) {
    return oneOf(item, {"spaceport", "satellite", "moon", "colony", "mars_colony", "exoplanet", "ground_laser", "orbital_laser"});
}

bool militaryTech(const std::string& item) {
    return oneOf(item, {
        "archery", "bronze", "ironwork", "engineering", "horseback", "militarytactics",
        "machinery", "stirrups", "castles", "gunpowder", "siege", "ballistics",
        "militaryscience", "rifling", "steel", "combustion", "combinedarms",
        "advballistics", "composites", "computers", "lasers", "guidance", "robotics", "futuretech"
    });
}

bool militaryCivic(const std::string& item) {
    return oneOf(item, {
        "militarytradition", "defensive", "training", "mercenaries", "nationalism",
        "engineeringcorps", "mobilization", "totalitarian", "rapiddeployment"
    });
}

bool multiplierTech(const std::string& item) {
    return oneOf(item, {
        "wheel", "mathematics", "construction", "education", "apprenticeship", "printing",
        "massproduction", "metalcasting", "scientifictheory", "industrial", "sanitation",
        "electricity", "refining", "advflight", "computers", "nuclearfission",
        "satellites", "telecommunications", "robotics", "fusion", "futuretech"
    });
}

double adjust(const Json& obs, const Json& action, double score, const Context& ctx) {
    if (score <= -250) return score;
    const std::string type = action["type"].str() == "jump" ? "move" : action["type"].str();
    const std::string item = action["item"].str();
    const auto& h = action["hint"];
    const double urgency = h["defenseUrgency"].num();

    if (type == "produce") {
        const auto& city = civ::entity(obs["cities"], action["city"].integer());
        const std::string current = city["productionBaseItem"].str(city["production"]["item"].str());
        if (!current.empty() && current == item) {
            score += h["kind"].str() == "wonder" || spaceItem(item) ? 70 : 34;
            if (city["production"]["progress"].num() > 0) score += 18;
        }
        if (urgency > 0 && !h["military"].flag()) return score - 60;

        if (item == "settler" && ctx.cities < ctx.desiredCities && !ctx.emergency) {
            score += ctx.cities < 3 ? 65 : 38;
            if (ctx.settlers == 0) score += 15;
        } else if (item == "builder") {
            const int target = std::max(1, std::min(6, ctx.cities * 2 / 3 + 1));
            if (ctx.builders < target && !ctx.emergency) score += 42;
            if (h["strategicDeposit"].flag()) score -= 80;
        } else if (oneOf(item, {"scout", "skirmisher", "ranger", "specops"})) {
            if (ctx.scouts == 0 && ctx.turn < 45) score += 35;
        } else if (h["kind"].str() == "unit" && h["military"].flag()) {
            const int target = std::max(2, h["militaryTarget"].integer(2 + ctx.cities * 2));
            if (ctx.military < target) score += ctx.war ? 38 : 24;
            if (h["domain"].str() == "land" && h["canCapture"].flag() &&
                ctx.capturers < std::max(2, ctx.landMilitary / 3)) score += 34;
            if (h["siege"].flag() && ctx.war && ctx.walledEnemy &&
                ctx.siege < std::max(1, std::min(4, ctx.military / 5))) score += h["wallMatch"].flag() ? 55 : 32;
            if (h["ranged"].num() > 0 && ctx.capturers >= 2 && h["domain"].str() == "land") score += 10;
            if (h["obsolete"].flag()) score -= 80;
        }

        if (oneOf(item, {"batteringram", "siegetower"}) && h["assaultSupport"].flag() && ctx.military >= 3) score += 48;
        if (h["medical"].flag() && (ctx.war || h["wounded"].num() > 0) && ctx.military >= 4) score += 28;
        if (oneOf(item, {"campus", "library", "university", "lab", "nuclear"})) score += ctx.scienceFinish ? 24 : 12;
        if (oneOf(item, {"industrial", "workshop", "factory"})) score += ctx.war ? 24 : 16;
        if (oneOf(item, {"commercial", "market", "bank", "exchange"})) score += ctx.poor ? 48 : 9;
        if (oneOf(item, {"granary", "aqueduct", "sewer", "neighborhood"}) && h["housing"].num() <= h["population"].num() + 2) score += 22;
        if (item == "monument" && ctx.cities <= 3) score += 20;
        if (oneOf(item, {"govplaza", "ancestralhall", "warlords_throne"})) score += ctx.war ? 24 : 14;
        if (oneOf(item, {"walls", "medievalwalls", "renaissancewalls", "steelwalls", "repair_outer_defenses"}) && ctx.threat >= 20) score += 32;
        if (spaceItem(item) && ctx.scienceFinish) score += ctx.progress > .45 ? 75 : 48;
        if (h["kind"].str() == "wonder") score += std::clamp(h["wonderUtility"].num() * .16, 0.0, 36.0);
        if (h["adjacency"].num() > 0 && oneOf(item, {"campus", "industrial", "commercial", "harbor", "theater"})) score += std::min(18.0, h["adjacency"].num() * 2.5);
        if (h["switchOrder"].flag() && urgency <= 0 && !current.empty() && current != item && !spaceItem(current)) score -= 8;
    } else if (type == "purchase") {
        if (h["military"].flag() && (ctx.war || urgency > 0)) score += 45;
        if (item == "builder" && ctx.builders < std::max(1, ctx.cities / 2)) score += 18;
    } else if (type == "research" || type == "civic") {
        const bool research = type == "research";
        if (item == obs["player"][type].str()) score += 26;
        if (h["boosted"].flag()) score += 9;
        if (research && multiplierTech(item)) score += 14;
        if (research && militaryTech(item) && (ctx.war || ctx.dominationFinish || ctx.threat >= 25)) score += 28;
        if (!research && militaryCivic(item) && (ctx.war || ctx.dominationFinish || ctx.threat >= 25)) score += 28;
        if (research && oneOf(item, {"rocketry", "computers", "satellites", "telecommunications", "guidance", "robotics", "nanotech", "fusion", "futuretech"}) && ctx.scienceFinish) score += 58;
        if (!research && oneOf(item, {"recordedhistory", "enlightenment", "coldwar", "futurecivic"}) && ctx.scienceFinish) score += 22;
        if (!research && oneOf(item, {"workforce", "guilds", "engineeringcorps", "classstruggle"})) score += 14;
        if (!research && ctx.cultureFinish && oneOf(item, {"drama", "humanism", "media", "opera", "suffrage", "socialmedia", "futurecivic"})) score += 40;
    } else if (type == "war") {
        if (h["warPlan"]["declare"].flag()) {
            score += 22;
            if (h["ourPower"].num() > h["theirPower"].num() * 1.15) score += 18;
            if (h["opportunity"].num() > 15) score += std::min(24.0, h["opportunity"].num() * .35);
        }
    } else if (type == "peace") {
        if (h["ourPower"].num() < h["theirPower"].num() * .8) score += 45;
        if (h["ourPower"].num() > h["theirPower"].num() * 1.5 && h["duration"].num() < 20) score -= 35;
    } else if (type == "leaderAbility") {
        if (ctx.war || ctx.scienceFinish || ctx.threat >= 20) score += 18;
    } else if (type == "attack") {
        const double dealt = h["expectedDamage"].num();
        const double retaliation = h["retaliation"].num();
        if (action.contains("targetUnit")) {
            const double health = action["health"].num(100);
            if (dealt >= health) score += 72;
            score += std::clamp((100 - health) * .22, 0.0, 20.0);
            if (h["ranged"].flag() && retaliation <= 0 && h["interception"].num() <= 0) score += 24;
            if (!h["ranged"].flag() && retaliation > dealt * 1.15 && dealt < health) score -= 45;
        } else if (action.contains("targetCity")) {
            score += h["siege"].flag() ? 35 : 14;
            if (h["walls"].num() <= 0 || !h["siegeAid"].str().empty()) score += 28;
            if (h["occupationEligible"].flag()) score += 20;
        }
    } else if (type == "cityAttack") {
        score += std::min(30.0, h["expectedDamage"].num() * .25);
    } else if (type == "found") {
        score += std::clamp((h["settlement"].num() - 50) * .25, -20.0, 35.0);
    } else if (type == "improve" || type == "repair") {
        score += std::clamp(h["improvementValue"].num() * .3, 0.0, 35.0);
        if (h["strategicResource"].flag()) score += 38;
        if (type == "repair" && ctx.war) score += 20;
    } else if (type == "pillage") {
        if (ctx.war) score += 24;
    } else if (type == "upgrade") {
        score += std::min(45.0, h["strengthGain"].num() * 1.6);
        if (ctx.war && h["wallMatch"].flag()) score += 22;
    } else if (type == "mergeCorps") {
        if (ctx.military >= 6 || ctx.war) score += 30;
    } else if (type == "trainVeteran") {
        if (ctx.war && oneOf(item, {"assault", "volley", "shells", "incendiary", "battlecry", "dogfight", "strafing", "depredation", "bombardment_sea", "expert_crew"})) score += 22;
        if (item == "medicine" && h["health"].num(100) < 70) score += 20;
    } else if (type == "move") {
        if (h["settleProgress"].num() > 0) score += 28;
        if (h["improveProgress"].num() > 0) score += 18;
        if (h["siegeProgress"].num() > 0 && !h["defenseDuty"].flag()) score += 22;
        if (h["firingPosition"].flag() && h["siegeProgress"].num() > 0) score += 26;
        if (h["exploration"].num() > 0 && ctx.turn < 45) score += 9;
        if (h["captureProgress"].num() > 0) score += 18;
    } else if (type == "keepCity") {
        score += 35;
    } else if (type == "fortify") {
        const auto& unit = civ::entity(obs["units"], action["unit"].integer());
        if (unit["hp"].num(100) < unit["maxHp"].num(100) * .55) score += 24;
    } else if (type == "trade") {
        score += h["yields"]["production"].num() * 4 + h["yields"]["science"].num() * (ctx.scienceFinish ? 5 : 2);
    }
    return score;
}

Json respond(Json obs) {
    const Context ctx = analyze(obs);
    obs["player"]["plan"]["maxCities"] = ctx.desiredCities;
    Json result = civ::decide(obs, strategyFor(obs, ctx), [&](const Json& view, const Json& action, double score) {
        return adjust(view, action, score, ctx);
    });
    result["memory"]["overmind"] = Json::obj({{"id", BOT_ID}, {"version", BOT_VERSION}});
    return result;
}
} // namespace overmind

int main() {
    const char* streamEnv = std::getenv("CIV_DRIVER_STREAM");
    try {
        if (streamEnv && *streamEnv && std::string(streamEnv) != "0") {
            std::string line;
            while (std::getline(std::cin, line))
                std::cout << overmind::respond(civ::Json::parse(line)).dump() << '\n' << std::flush;
        } else {
            const std::string input((std::istreambuf_iterator<char>(std::cin)), std::istreambuf_iterator<char>());
            std::cout << overmind::respond(civ::Json::parse(input)).dump() << '\n';
        }
        return 0;
    } catch (const std::exception& error) {
        std::cerr << "KIMI_OVERMIND: " << error.what() << '\n';
        std::cout << "{\"orders\":[],\"memory\":null}\n";
        return 1;
    }
}
