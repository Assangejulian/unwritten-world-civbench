#pragma once
#include <algorithm>
#include <cctype>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <functional>
#include <iostream>
#include <limits>
#include <map>
#include <queue>
#include <set>
#include <sstream>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <vector>

namespace civ {
// A small dependency-free JSON value for the line-based player protocol.
struct Json {
    enum Type { Null, Number, Boolean, String, Array, Object } type = Null;
    double number = 0;
    bool boolean = false;
    std::string string;
    std::vector<Json> array;
    std::map<std::string, Json> object;
    Json() = default;
    Json(double v) : type(Number), number(v) {}
    Json(int v) : Json(static_cast<double>(v)) {}
    Json(bool v) : type(Boolean), boolean(v) {}
    Json(const char* v) : type(v ? String : Null), string(v ? v : "") {}
    Json(std::string v) : type(String), string(std::move(v)) {}
    static Json arr() { Json v; v.type = Array; return v; }
    static Json obj(std::initializer_list<std::pair<const std::string, Json>> pairs = {}) {
        Json v; v.type = Object; v.object = pairs; return v;
    }
    const Json& operator[](const std::string& key) const {
        static const Json empty;
        auto it = object.find(key); return it == object.end() ? empty : it->second;
    }
    Json& operator[](const std::string& key) { type = Object; return object[key]; }
    const Json& operator[](std::size_t i) const { static const Json empty; return i < array.size() ? array[i] : empty; }
    double num(double fallback = 0) const { return type == Number ? number : fallback; }
    int integer(int fallback = 0) const { if (type != Number || !std::isfinite(number) || number < static_cast<double>(std::numeric_limits<int>::min()) || number > static_cast<double>(std::numeric_limits<int>::max())) return fallback; return static_cast<int>(number); }
    bool flag(bool fallback = false) const { return type == Boolean ? boolean : fallback; }
    std::string str(const std::string& fallback = "") const { return type == String ? string : fallback; }
    bool isNull() const { return type == Null; }
    bool contains(const std::string& key) const { return object.count(key) != 0; }
    bool has(const std::string& value) const { return std::any_of(array.begin(), array.end(), [&](const Json& v) { return v.str() == value; }); }
    static void appendUtf8(std::string& out, unsigned cp) {
        if (cp < 0x80) out += static_cast<char>(cp);
        else if (cp < 0x800) { out += static_cast<char>(0xc0 | (cp >> 6)); out += static_cast<char>(0x80 | (cp & 63)); }
        else if (cp < 0x10000) { out += static_cast<char>(0xe0 | (cp >> 12)); out += static_cast<char>(0x80 | ((cp >> 6) & 63)); out += static_cast<char>(0x80 | (cp & 63)); }
        else { out += static_cast<char>(0xf0 | (cp >> 18)); out += static_cast<char>(0x80 | ((cp >> 12) & 63)); out += static_cast<char>(0x80 | ((cp >> 6) & 63)); out += static_cast<char>(0x80 | (cp & 63)); }
    }
    struct Parser {
        const std::string& source; std::size_t pos = 0; int depth = 0;
        void space() { while (pos < source.size() && (source[pos] == ' ' || source[pos] == '\t' || source[pos] == '\r' || source[pos] == '\n')) ++pos; }
        char take() { if (pos >= source.size()) throw std::runtime_error("Unexpected end of JSON"); return source[pos++]; }
        unsigned hex4() { unsigned cp = 0; for (int i = 0; i < 4; ++i) { char h = take(); cp <<= 4; if (h >= '0' && h <= '9') cp += h - '0'; else if (h >= 'a' && h <= 'f') cp += h - 'a' + 10; else if (h >= 'A' && h <= 'F') cp += h - 'A' + 10; else throw std::runtime_error("Invalid Unicode escape"); } return cp; }
        std::string text() {
            if (take() != '"') throw std::runtime_error("Expected string");
            std::string out;
            for (;;) { char c = take(); if (c == '"') break; if (c == '\\') { c = take();
                switch (c) { case 'n': out += '\n'; break; case 'r': out += '\r'; break; case 't': out += '\t'; break; case 'b': out += '\b'; break; case 'f': out += '\f'; break;
                    case 'u': { unsigned cp = hex4(); if (cp >= 0xd800 && cp <= 0xdbff) { if (take() != '\\' || take() != 'u') throw std::runtime_error("Missing Unicode surrogate"); unsigned lo = hex4(); if (lo < 0xdc00 || lo > 0xdfff) throw std::runtime_error("Invalid Unicode surrogate"); cp = 0x10000 + ((cp - 0xd800) << 10) + lo - 0xdc00; } else if (cp >= 0xdc00 && cp <= 0xdfff) throw std::runtime_error("Invalid Unicode surrogate"); Json::appendUtf8(out, cp); break; }
                    case '\\': case '"': case '/': out += c; break; default: throw std::runtime_error("Invalid JSON escape"); }
                } else out += c;
            } return out;
        }
        Json value() {
            space(); if (++depth > 80) throw std::runtime_error("JSON too deep");
            Json result; char c = pos < source.size() ? source[pos] : '\0';
            if (c == '{') { ++pos; result = Json::obj(); space(); if (pos >= source.size()) throw std::runtime_error("Unexpected end of JSON"); if (source[pos] == '}') ++pos; else for (;;) { space(); std::string key = text(); space(); if (take() != ':') throw std::runtime_error("Expected colon"); result.object[key] = value(); space(); char sep = take(); if (sep == '}') break; if (sep != ',') throw std::runtime_error("Expected comma"); } }
            else if (c == '[') { ++pos; result = Json::arr(); space(); if (pos >= source.size()) throw std::runtime_error("Unexpected end of JSON"); if (source[pos] == ']') ++pos; else for (;;) { result.array.push_back(value()); space(); char sep = take(); if (sep == ']') break; if (sep != ',') throw std::runtime_error("Expected comma"); } }
            else if (c == '"') result = Json(text());
            else if (c == 't' && source.substr(pos, 4) == "true") { pos += 4; result = Json(true); }
            else if (c == 'f' && source.substr(pos, 5) == "false") { pos += 5; result = Json(false); }
            else if (c == 'n' && source.substr(pos, 4) == "null") pos += 4;
            else { std::size_t end = pos; while (end < source.size() && (std::isdigit(static_cast<unsigned char>(source[end])) || source[end] == '-' || source[end] == '+' || source[end] == '.' || source[end] == 'e' || source[end] == 'E')) ++end; if (end == pos) throw std::runtime_error("Invalid JSON value"); std::size_t consumed = 0; std::string tok = source.substr(pos, end - pos); double parsed = std::stod(tok, &consumed); if (consumed != tok.size() || !std::isfinite(parsed)) throw std::runtime_error("Invalid JSON number"); result = Json(parsed); pos = end; }
            --depth; return result;
        }
    };
    static Json parse(const std::string& s) { Parser parser{s}; Json result = parser.value(); parser.space(); if (parser.pos != s.size()) throw std::runtime_error("Trailing JSON data"); return result; }
    static std::string quote(const std::string& s) { std::string out = "\""; const char* digits = "0123456789abcdef"; for (unsigned char c : s) { if (c == '"' || c == '\\') { out += '\\'; out += static_cast<char>(c); } else if (c < 32) { out += "\\u00"; out += digits[c >> 4]; out += digits[c & 15]; } else out += static_cast<char>(c); } return out + '"'; }
    std::string dump() const {
        switch (type) {
            case Null: return "null";
            case Number: { if (!std::isfinite(number)) return "0"; std::ostringstream out; out.precision(15); out << number; return out.str(); }
            case Boolean: return boolean ? "true" : "false";
            case String: return quote(string);
            case Array: { std::string out = "["; for (std::size_t i = 0; i < array.size(); ++i) { if (i) out += ','; out += array[i].dump(); } return out + ']'; }
            case Object: { std::string out = "{"; bool first = true; for (const auto& entry : object) { if (!first) out += ','; first = false; out += quote(entry.first) + ':' + entry.second.dump(); } return out + '}'; }
        } return "null";
    }
};

struct Strategy {
    double science = 1, culture = 1, growth = 1, commerce = 1, industry = 1, faith = .6, aggression = .4, naval = .2;
    int maxCities = 5;
    std::vector<std::string> techPriority, civicPriority;
};
inline const Json& entity(const Json& values, int id) { for (const auto& v : values.array) if (v["id"].integer(-1) == id) return v; static const Json empty; return empty; }
inline double noise(int turn, int unit, int tile) { std::uint32_t x = static_cast<std::uint32_t>(turn) * 1237u + static_cast<std::uint32_t>(unit) * 4153u + static_cast<std::uint32_t>(tile) * 2099u; x ^= x >> 16; x *= 0x7feb352d; x ^= x >> 15; return (x % 1000) / 1000.0; }
inline double priority(const std::vector<std::string>& list, const std::string& item) { auto it = std::find(list.begin(), list.end(), item); return it == list.end() ? 0 : 28 - std::distance(list.begin(), it) * .75; }

using ScoreAdjustment = std::function<double(const Json&, const Json&, double)>;
inline Json decide(const Json& obs, const Strategy& base, ScoreAdjustment adjust = {}) {
    Strategy cfg = base;
    const auto& plan = obs["player"]["plan"]; const auto& weights = plan["weights"];
    const bool directed = !plan["strategy"].isNull() && plan["strategy"].str() != "adaptive";
    auto adapted = [&](double existing, const char* key) { return weights[key].isNull() ? existing : existing * (directed ? .2 : .4) + weights[key].num() * (directed ? .9 : .7); };
    cfg.science = adapted(cfg.science, "science"); cfg.culture = adapted(cfg.culture, "culture"); cfg.growth = adapted(cfg.growth, "growth");
    cfg.commerce = adapted(cfg.commerce, "commerce"); cfg.industry = adapted(cfg.industry, "industry"); cfg.faith = adapted(cfg.faith, "faith");
    cfg.aggression = adapted(cfg.aggression, "aggression"); cfg.naval = adapted(cfg.naval, "naval");
    if (!plan["maxCities"].isNull()) cfg.maxCities = plan["maxCities"].integer();
    const int worldWidth = obs["world"]["width"].integer(); const bool wraps = obs["world"]["wrapX"].flag() && worldWidth > 0;
    const auto& player = obs["player"];
    Json objectives = Json::obj();
    const bool tracing = std::getenv("CIV_AI_TRACE") && std::string(std::getenv("CIV_AI_TRACE")) == "1";
    Json traceGroups = Json::arr(); int tracedUnits = 0, omittedGroups = 0;
    auto traceAction = [](Json action) { action.object.erase("hint"); action.object.erase("health"); action.object.erase("distance"); return action; };
    auto baseKind = [](const Json& unit) { const auto base = unit["baseItem"].str(); return base.empty() ? unit["type"].str() : base; };
    const int turn = obs["turn"].integer(), cities = static_cast<int>(obs["cities"].array.size());
    int military = 0, captureUnits = 0, landMilitary = 0, landCaptureUnits = 0, siegeUnits = 0; std::map<std::string, int> counts;
    double readyMilitary = 0;
    std::unordered_map<int, const Json*> tiles, unitsById, citiesById;
    std::unordered_map<int, int> positions, airportUsed, carrierUsed;
    std::set<int> peaceful, reservedCaptures, reservedDistricts, reservedNuclearCells;
    std::unordered_set<int> atWarOwners, realtimeReservedTiles, deploymentTiles, movedTo;
    const std::string playMode = obs["playMode"].str();
    const bool isRealtime = playMode == "realtime" || (playMode != "turns" && !obs["realtime"].isNull());
    atWarOwners.insert(-1);
    for (const auto& other : obs["opponents"].array) if (other["relation"]["status"].str() == "war") atWarOwners.insert(other["id"].integer());
    for (const auto& cell : player["pendingNuclearCells"].array) reservedNuclearCells.insert(cell.integer());
    std::vector<int> reservedCities;
    tiles.reserve(obs["tiles"].array.size() * 2 + 1);
    for (const auto& t : obs["tiles"].array) tiles[t["id"].integer()] = &t;
    citiesById.reserve(obs["cities"].array.size() * 2 + 1);
    for (const auto& c : obs["cities"].array) citiesById[c["id"].integer()] = &c;
    std::unordered_set<int> occupationGuards, vacantPosts, occupationDetail;
    for (const auto& a : obs["legalActions"].array) {
        const auto& h = a["hint"];
        if (!h.contains("frontRole")) continue;
        occupationDetail.insert(a["unit"].integer());
        if (h["holdsPost"].flag()) occupationGuards.insert(a["unit"].integer());
    }
    for (const auto& city : obs["cities"].array) {
        const auto& status = city["loyaltyStatus"];
        const auto& post = status["governance"];
        if (post.isNull() || !city["capturePending"].isNull()) continue;
        const double withoutGuard = status["change"].num() - (post["guard"].isNull() ? 0 : post["guardBonus"].num() + 2);
        if (city["occupation"].integer() <= 0 && withoutGuard >= 0) continue;
        if (post["guard"].isNull()) vacantPosts.insert(city["tile"].integer());
        else occupationGuards.insert(post["guard"].integer());
    }
    unitsById.reserve(obs["units"].array.size() * 2 + 1);
    for (const auto& u : obs["units"].array) {
        const int uid = u["id"].integer(), ut = u["tile"].integer();
        unitsById[uid] = &u;
        positions[uid] = ut;
        if (u["domain"].str() == "air" && u["carrierId"].isNull()) airportUsed[ut]++;
        if (u["deck"].type == Json::Array) carrierUsed[uid] = static_cast<int>(u["deck"].array.size());
    }
    static const Json emptyJson;
    auto unitAt = [&](int id) -> const Json& { auto it = unitsById.find(id); return it == unitsById.end() ? emptyJson : *it->second; };
    auto cityAt = [&](int id) -> const Json& { auto it = citiesById.find(id); return it == citiesById.end() ? emptyJson : *it->second; };
    std::map<int, double> allocatedDamage, allocatedWallDamage, allocatedCityDamage;
        double goldBudget = std::max(0.0, player["gold"].num() - player["committedGold"].num());
        // Stockpile worlds: strategic stock spent by earlier choices of this same response.
        std::map<std::string, double> stockSpent;
        const auto& strategicStock = player["strategicStock"];
        const double stockCap = strategicStock["cap"].num(50.0);
    const auto& finance = player["finance"];
    double projectedUpkeep = finance["projectedUpkeep"].num();
    const double grossGold = finance["grossGold"].num(player["yields"]["gold"].num() + projectedUpkeep), arrears = finance["arrears"].num();
    const double domesticGold = std::min(grossGold, finance["domesticGold"].num(grossGold));
    std::map<int, double> cityUpkeep;
    for (const auto& city : finance["cityCommitments"].array) cityUpkeep[city["id"].integer()] = city["upkeep"].num();
    double faithBudget = std::max(0.0, player["faith"].num() - player["committedFaith"].num());
    int faithRecruitments = 0;
    int routeBudget = obs["player"]["tradeCapacity"].integer(1) - obs["player"]["tradeRoutes"].integer();
    std::set<std::pair<int, int>> reservedRoutes;
    std::set<int> reservedRaids;
    int traderBudget = obs["player"]["tradeCapacity"].integer(1) - obs["player"]["traderSlots"].integer();
    auto medical = [](const std::string& kind) { return kind == "herbalist" || kind == "surgeon" || kind == "fieldmedic" || kind == "ambulance"; };
    auto religious = [&](const std::string& kind) { return kind == "missionary" || kind == "apostle" || kind == "inquisitor" || kind == "guru"; };
    auto civilian = [&](const std::string& kind) { return medical(kind) || kind == "archaeologist" || kind == "naturalist" || kind == "rockband" || kind == "militaryengineer" || kind == "batteringram" || kind == "siegetower" || kind == "balloon" || kind == "observationdrone" || kind == "settler" || kind == "builder" || religious(kind) || kind == "envoy" || kind == "great_person" || kind == "great_admiral"; };
    auto hexDistance = [&](int first, int second) {
        if (!tiles.count(first) || !tiles.count(second)) return 100;
        const auto& a = *tiles.at(first); const auto& b = *tiles.at(second);
        auto distance = [&](int shift) { return (std::abs(a["q"].integer() - b["q"].integer() - shift) + std::abs(a["r"].integer() - b["r"].integer()) + std::abs(a["q"].integer() + a["r"].integer() - b["q"].integer() - b["r"].integer() - shift)) / 2; };
        return wraps ? std::min({distance(0), distance(worldWidth), distance(-worldWidth)}) : distance(0);
    };
    auto movementValid = [&](const Json& action) {
        const int id = action["unit"].integer(), dest = action["tile"].integer();
        const auto& unit = unitAt(id);
        const int partner = unit["linkedUnit"].integer(-1);
        const bool paired = positions.count(id) && positions.count(partner) && positions.at(partner) == positions.at(id);
        // Engine actions already validate costs, traits, borders and terrain.
        // Recheck only reservations changed by earlier orders in this response.
        auto free = [&](int tile) {
            for (const auto& other : obs["units"].array) {
                const int otherId = other["id"].integer();
                if (otherId == id || otherId == partner || !positions.count(otherId) || positions.at(otherId) != tile) continue;
                // The observation contains owned units. A linked pair needs both surface slots.
                if (other["domain"].str() == "air") continue;
                if (paired || unit["civilian"].flag(civilian(baseKind(unit))) == other["civilian"].flag(civilian(baseKind(other)))) return false;
            }
            if (deploymentTiles.count(tile) || (isRealtime && realtimeReservedTiles.count(tile) && tile != positions[id])) return false;
            return true;
        };
        if (!free(dest)) return false;
        // A nearby advance may reveal a zone of control at a frontier waypoint.
        // Prefer a legal shorter move to marching through that uncertain tile.
        for (const auto& step : action["hint"]["exposedTransit"].array)
            for (int tile : movedTo)
                if (hexDistance(step.integer(), tile) <= 1) return false;
        for (const auto& step : action["hint"]["transit"].array) if (step.integer() != positions[id] && !free(step.integer())) return false;
        return true;
    };
    for (const auto& u : obs["units"].array) { std::string kind = baseKind(u); counts[kind]++; if (!civilian(kind)) { military++; readyMilitary += u["hp"].num(100) / std::max(1.0, u["maxHp"].num(100)); } if (u["canCapture"].flag()) captureUnits++; if (u["domain"].str() == "land") { if (!civilian(kind)) landMilitary++; if (u["canCapture"].flag()) landCaptureUnits++; } if (u["siege"].flag()) siegeUnits++; }
    for (const auto& city : obs["cities"].array) { for (const auto& building : city["buildings"].array) { const auto b = building.str(); if (b == "missilesilo") counts["missilesilo"]++; else if (b == "airport") counts["airport"]++; } const auto item = city["productionBaseItem"].str(city["production"]["item"].str()); if (!item.empty()) counts[item]++; if (city["productionMilitary"].flag()) military++; if (city["productionCapture"].flag()) captureUnits++; if (city["productionDomain"].str() == "land") { if (city["productionMilitary"].flag()) landMilitary++; if (city["productionCapture"].flag()) landCaptureUnits++; } if (city["productionSiege"].flag()) siegeUnits++; }
    auto reserveRole = [&](const std::string& kind, const std::string& domain, bool siege, bool armed) { return armed && domain == "land" && !siege && kind != "scout" && kind != "antiair" && kind != "sam"; };
    double reserveDefenders = 0;
    int reserveAdmissions = 0;
    for (const auto& u : obs["units"].array) if (reserveRole(u["type"].str(), u["domain"].str(), u["siege"].flag(), !civilian(u["type"].str())) && u["transport"].isNull()) reserveDefenders += u["hp"].num(100) / std::max(1.0, u["maxHp"].num(100));
    for (const auto& city : obs["cities"].array) if (reserveRole(city["production"]["item"].str(), city["productionDomain"].str(), city["productionSiege"].flag(), city["productionMilitary"].flag())) reserveDefenders++;
    int supplyWorkers = 0;
    std::map<int, std::string> supplyCommitments;
    for (const auto& unit : obs["units"].array) if (unit["type"].str() == "builder") supplyWorkers++;
    const auto& commitments = finance.contains("cityCommitments") ? finance["cityCommitments"] : obs["cities"];
    for (const auto& city : commitments.array) { const auto item = finance.contains("cityCommitments") ? city["item"].str() : city["production"]["item"].str(); supplyCommitments[city["id"].integer()] = item; if (item == "builder") supplyWorkers++; }
    const double temperature = plan["campaign"]["temperature"].num(.5);
    bool walledTargets = false; for (const auto& other : obs["opponents"].array) if (other["relation"]["status"].str() == "war") for (const auto& city : other["cities"].array) if (city["walls"].num() > 0) walledTargets = true;
    int medicalCount = counts["herbalist"] + counts["surgeon"] + counts["fieldmedic"] + counts["ambulance"];
    std::set<int> assignedPatients, orderedUnits;
    std::set<std::string> reservedResourceTypes;
    bool war = false; for (const auto& other : obs["opponents"].array) if (other["alive"].flag() && other["relation"]["status"].str() == "war") war = true;
    Json orders = Json::arr();
    int desiredMilitary = static_cast<int>(cities * (1.8 + (plan["goal"].str() == "domination" ? .6 : 0)) + 2 + (war ? std::ceil(cities * .3) : 0));
    for (const auto& action : obs["legalActions"].array) if (action["type"].str() == "produce" && !action["hint"]["militaryTarget"].isNull()) { desiredMilitary = action["hint"]["militaryTarget"].integer(); break; }
    const int desiredNavy = counts["aircraftcarrier"] > 0 ? 6 : std::min(6, std::max(2, (cities + 3) / 4 + (cfg.naval > 1.2 ? 1 : 0)));
    auto navyCount = [&]() { return counts["quadrireme"] + counts["caravel"] + counts["privateer"] + counts["ironclad"] + counts["galley"] + counts["frigate"] + counts["destroyer"] + counts["battleship"] + counts["assaultship"] + counts["missilecruiser"] + counts["submarine"] + counts["nuclearsubmarine"] + counts["aircraftcarrier"]; };
    const int desiredAircraft = std::min(3, std::max(1, (cities + 9) / 10));
    int fusionBudget = player["thermonuclearStockpile"].integer() - player["committedFusion"].integer();
    int nuclearBudget = player["nuclearStockpile"].integer() - player["committedNukes"].integer();
    const int desiredAirDefense = desiredAircraft;
    int forwardAirports = 0;
    for (const auto& action : obs["legalActions"].array) if (action["type"].str() == "produce" && !action["hint"]["airInfrastructurePending"].isNull()) { forwardAirports = action["hint"]["airInfrastructurePending"].integer(); break; }
    // Older observations omit this flag. Keep the ordinary utility and driver
    // adjustments of legal projects, but don't race toward a disabled victory.
    const bool scienceVictory = plan["scienceVictory"].flag(true);
    int spaceCommitments = 0;
    int spaceProjects = 0;
    int reservedForts = 0;
    std::set<int> releasedProjects, capturedUnits, spreadCities, declaredWars;
    std::map<int, int> possibleDamage;
    const auto spaceMilestone = [](const std::string& item) {
        return item == "satellite" || item == "moon" || item == "colony" || item == "mars_colony" || item == "exoplanet";
    };
    std::set<int> captureRecruitments;
    for (const auto& city : obs["cities"].array) { bool built = false; for (const auto& district : city["districts"].array) if (district["item"].str() == "spaceport") built = true; if (built || city["production"]["item"].str() == "spaceport") spaceCommitments++; }
    for (const auto& city : obs["cities"].array) { const auto item = city["production"]["item"].str(); if (spaceMilestone(item)) spaceProjects++; }
    std::map<std::string, std::vector<Json>> groups;
    for (const auto& action : obs["legalActions"].array) {
        std::string type = action["type"].str(), group = type;
        if (action.contains("unit")) group = (medical(unitAt(action["unit"].integer())["type"].str()) ? "medical:" : "unit:") + std::to_string(action["unit"].integer());
        else if (type == "government" || type == "policies") group = "constitution";
        else if (type == "appointGovernor" || type == "promoteGovernor" || type == "assignGovernor") group = "governors";
        else if (type == "recruitSpy" || type == "spyMission") group = "espionage";
        else if (type == "sendCityEnvoy" || type == "levyCityState") group = "citystates";
        else if (type == "friendship" || type == "delegation" || type == "embassy" || type == "typedAlliance" || type == "tradeDeal" || type == "demand" || type == "denounce") group = "court";
        else if (type == "voteCongress") group = "congress:" + action["topic"].str();
        else if (type == "produce" || type == "purchase" || type == "recruitFaith") group = "city:" + std::to_string(action["city"].integer());
        else if (type == "trade") group = "trade:" + std::to_string(action["city"].integer());
        else if (type == "governCity") group = "govern:" + std::to_string(action["city"].integer());
        else if (type == "cityAttack" || type == "nuke") group = "attack:" + std::to_string(action["city"].integer());
        else if (type == "war" || type == "peace" || type == "alliance" || type == "openBorders" || type == "sendEnvoy" || type == "closeBorders" || type == "endAlliance") group = "diplomacy";
        groups[group].push_back(action);
    }
    // These alternatives become legal only after a selected defense order
    // actually releases the national project in this batch.
    for (const auto& project : obs["spaceRelief"].array) {
        const auto key = "city:" + std::to_string(project["city"].integer());
        if (groups.count(key)) groups[key].push_back(project);
    }
    // Use the seat's own campaign assignments. The legal move list remains authoritative.
    std::unordered_map<int, const Json*> columns;
    for (const auto& op : obs["operations"].array) {
        for (const auto& id : op["members"].array) columns[id.integer()] = &op;
        if (op.contains("support")) columns[op["support"].integer()] = &op;
    }
    // Count only field artillery against the land column's needs. A bomber at home
    // does not provide a breach on a different front.
    int batteryGoal = 0, fieldGuns = 0;
    for (const auto& op : obs["operations"].array) {
        const auto& city = entity(obs["rememberedCities"], op["city"].integer());
        if (city["appearance"]["wallIntegrity"].num() > 0 && op["members"].array.size() >= 3)
            batteryGoal = std::max(batteryGoal, op["members"].array.size() >= 8 ? 2 : 1);
    }
    if (batteryGoal) {
        for (const auto& u : obs["units"].array) if (u["siege"].flag() && u["domain"].str() == "land") ++fieldGuns;
        for (const auto& c : obs["cities"].array) if (c["productionSiege"].flag() && c["productionDomain"].str() == "land") ++fieldGuns;
    }
    auto assigned = [&](int id) -> const Json& {
        const auto it = columns.find(id);
        return it == columns.end() ? emptyJson : *it->second;
    };
    auto escortOrder = [&](const Json& a, const Json& op) {
        const int uid = a["unit"].integer(-1), partner = unitAt(uid)["linkedUnit"].integer(-1);
        if (uid != op["support"].integer(-2)) return false;
        if (a["type"].str() == "move") return partner >= 0 && !orderedUnits.count(partner) &&
            positions.count(partner) && positions[partner] == a["tile"].integer(-1);
        const int guard = a["targetUnit"].integer(-1);
        return a["type"].str() == "linkUnits" && unitAt(guard)["hp"].num() >= 65 &&
            hexDistance(positions[uid], op["tile"].integer()) > 3 &&
            std::any_of(op["infantry"].array.begin(), op["infantry"].array.end(), [&](const Json& id) { return id.integer() == guard; });
    };
    // Frontline and diplomatic passage cannot be starved by idle unit IDs.
    using ActionGroup = std::pair<const std::string, std::vector<Json>>;
    std::vector<std::pair<double, const ActionGroup*>> rankedGroups;
    std::set<int> workingBuilders;
    for (const auto& unit : obs["units"].array) if (unit["type"].str() == "builder") workingBuilders.insert(unit["id"].integer());
    // A tower bypasses the wall. A shell can cross it. Only the last point of
    // an intact wall is worth spending an ordinary ranged attack on.
    struct CityHit {
        double walls = 0, hp = 0, wall = 0, body = 0;
        bool enter = false, capture = false, skip = false;
        double damage() const { return wall + body; }
    };
    auto cityHit = [&](const Json& a) {
        const int id = a["targetCity"].integer();
        const auto& h = a["hint"];
        const bool tower = h["siegeAid"].str() == "tower";
        CityHit hit;
        hit.walls = tower ? 0 : std::max(0.0, h["walls"].num() - allocatedWallDamage[id]);
        hit.hp = std::max(0.0, h["cityHp"].num(a["health"].num() - (tower ? 0 : h["walls"].num())) - allocatedCityDamage[id]);
        double damage = h["expectedDamage"].num();
        if (hit.walls > 0) {
            hit.wall = std::min(hit.walls, damage);
            damage -= hit.wall;
        } else if (!tower && h["walls"].num() > 0) {
            // Concurrent attacks may resolve in either order. Re-check after the breach.
            damage = isRealtime ? 0 : h["openCityDamage"].num();
        }
        hit.body = std::min(hit.hp, damage);
        hit.enter = hit.walls + hit.hp == 0 && h["occupationEligible"].flag();
        hit.capture = h["occupationEligible"].flag() && hit.wall >= hit.walls && hit.body >= hit.hp;
        hit.skip = reservedCaptures.count(id) || (!hit.enter && hit.damage() <= 0) ||
            (isRealtime && hit.enter && !h["captureNow"].flag()) ||
            (hit.walls > hit.wall && hit.wall <= 1 && h["wallMultiplier"].num() <= 0);
        return hit;
    };
    std::unordered_set<int> gunThreats;
    for (const auto& gun : obs["units"].array) {
        if (!gun["siege"].flag() || gun["domain"].str() != "land" || gun["embarked"].flag()) continue;
        for (const auto& enemy : obs["enemies"].array)
            if (enemy["strength"].num() > 0 && hexDistance(gun["tile"].integer(), enemy["tile"].integer()) <= 1)
                gunThreats.insert(enemy["id"].integer());
    }
    std::unordered_map<int, double> occupationThreat;
    for (const auto& city : obs["cities"].array) {
        if (city["occupation"].num() <= 0 && city["capturePending"].isNull()) continue;
        for (const auto& enemy : obs["enemies"].array) {
            if (enemy["strength"].num() <= 0 || hexDistance(city["tile"].integer(), enemy["tile"].integer()) != 1) continue;
            occupationThreat[enemy["id"].integer()] = enemy["canCapture"].flag() ? 145 : 55;
        }
    }
    auto defenseFire = [&](const Json& a) {
        const auto it = occupationThreat.find(a["targetUnit"].integer());
        return it == occupationThreat.end() ? 0.0 : it->second;
    };
    auto safeFireScore = [&](const Json& a, const CityHit& hit) {
        const auto& h = a["hint"];
        const bool city = a.contains("targetCity");
        const double left = city ? hit.walls + hit.hp : a["health"].num(100) - allocatedDamage[a["targetUnit"].integer()];
        const double dealt = city ? hit.damage() : std::min(left, h["expectedDamage"].num());
        double score = 240 + std::min(60.0, dealt) * .8;
        if (city) {
            if (h["siege"].flag() && hit.walls > 0) score += 65 + std::min(40.0, hit.wall * .5);
            if (hit.walls > 0 && hit.wall == hit.walls) score += 20;
            if (dealt >= left && h["supportCapturers"].num() > 0) score += 75;
        } else {
            if (dealt >= left) score += 55;
            const auto& target = entity(obs["enemies"], a["targetUnit"].integer());
            if (target["strength"].num() > 0 && a["distance"].num(99) <= 1) score += 22;
            if (gunThreats.count(a["targetUnit"].integer())) score += 35;
        }
        return score;
    };
    auto urgencyFor = [&](const Json& a) {
        const auto& h = a["hint"]; const std::string type = a["type"].str() == "jump" ? "move" : a["type"].str(); double urgency = 0;
        if (type == "produce" && h["defenseUrgency"].num() > 0) urgency = std::max(urgency, 2400.0);
        if (type == "move" && !h["captureCity"].isNull() || h["captureNow"].flag()) urgency = std::max(urgency, 2600.0);
        if (h["landingCapturer"].flag()) urgency = std::max(urgency, 2300.0);
        if (h["trafficYield"].flag() || h["blockedEvacuation"].flag()) urgency = std::max(urgency, 2800.0);
        if (type == "heal") urgency = std::max(urgency, 2200.0);
        if (h["engineerPriority"].num() > 0) urgency = std::max(urgency, h["engineerPriority"].num() >= 400 ? 2300.0 : 1510.0);
        if (type == "attack") {
            urgency = std::max(urgency, 1800 + h["expectedDamage"].num());
            if (a.contains("targetCity") && h["ranged"].flag()) {
                const double priority = h["siege"].flag() && h["wallDamage"].num() > 0 ? 2470 : 2160;
                urgency = std::max(urgency, priority + std::min(100.0, h["expectedDamage"].num()));
            }
        }
        const int uid = a["unit"].integer(-1);
        const auto& op = assigned(uid);
        if (!op.isNull()) {
            if (escortOrder(a, op)) urgency = std::max(urgency, 1770.0);
            else if (type == "attack" && h["ranged"].flag()) urgency = std::max(urgency, h["siege"].flag() ? 2140.0 : 2100.0);
            else if (type == "move" && !h["defenseDuty"].flag()) {
                const bool front = unitAt(uid)["canCapture"].flag() && !unitAt(uid)["ranged"].flag();
                urgency = std::max(urgency, front ? 1680.0 : 1560.0);
            }
        }
        if (type == "cityAttack") urgency = std::max(urgency, 1900.0);
        if (type == "governCity") urgency = std::max(urgency, 2450.0);
        if (type == "swap" && h["guardRelief"].flag()) urgency = std::max(urgency, 2850.0);
        if (type == "keepCity" || type == "razeCity") urgency = std::max(urgency, 2500.0);
        if (type == "move" && h["defenseDuty"].flag() && h["homeDefenseProgress"].num() > 0) urgency = std::max(urgency, 2350.0);
        if (type == "move" && h["localCombat"].flag() && h["routeProgress"].num() > 0) urgency = std::max(urgency, 2000.0);
        if (type == "move" && h["currentIncomingDamage"].num() >= 10 && h["incomingDamage"].num() < h["currentIncomingDamage"].num() * .65) urgency = std::max(urgency, 2450.0);
        if (h["captureProgress"].num() > 0 || h["siegeProgress"].num() > 0 || h["envoyProgress"].num() > 0 || h["envoyPassage"].flag()) urgency = std::max(urgency, 1300.0);
        if (workingBuilders.count(a["unit"].integer(-1)) && (h["improvable"].flag() || h["improveProgress"].num() > 0 || type == "improve" || type == "chop" || type == "clearMarsh" || type == "plantForest" || type == "repair" || type == "buildFort" || type == "buildRoad")) urgency = std::max(urgency, 1450.0);
        if (workingBuilders.count(a["unit"].integer(-1)) && h["strategicResource"].flag() && (h["strategicProgress"].num() > 0 || type == "improve" || type == "chop" || type == "repair")) urgency = std::max(urgency, 2050.0);
        if (!a.contains("unit")) urgency = std::max(urgency, 600.0);
        if (type == "research" || type == "civic" || type == "government" || type == "policies") urgency = std::max(urgency, 900.0);
        return urgency;
    };
    for (const auto& group : groups) {
        double urgency = 0;
        for (const auto& a : group.second) urgency = std::max(urgency, urgencyFor(a));
        rankedGroups.push_back({urgency, &group});
    }
    std::stable_sort(rankedGroups.begin(), rankedGroups.end(), [](const auto& a, const auto& b) { return a.first > b.first; });
    int nationalReserve = std::min(16, static_cast<int>(std::count_if(rankedGroups.begin(), rankedGroups.end(), [](const auto& group) { return !group.second->second.front().contains("unit"); })));
    for (const auto& rankedGroup : rankedGroups) {
        const auto& group = *rankedGroup.second;
        if (orders.array.size() >= 128) break;
        const bool unitGroup = group.second.front().contains("unit");
        if (!unitGroup && nationalReserve > 0) --nationalReserve;
        if (unitGroup && orders.array.size() >= static_cast<size_t>(128 - nationalReserve)) continue;
        // Only currently unreserved legal shots qualify. Keep wounded escapes and batch damage budgets.
        double readyShotScore = -1e9; int currentDanger = 0; bool favorableMelee = false, waitForBreach = false;
        if (unitGroup) {
            const int uid = group.second.front()["unit"].integer();
            const int actorTile = positions.count(uid) ? positions[uid] : unitAt(uid)["tile"].integer(-1);
            for (const auto& enemy : obs["enemies"].array) if (atWarOwners.count(enemy["owner"].integer(-99)) && hexDistance(actorTile, enemy["tile"].integer(-1)) <= 1) ++currentDanger;
        }
        for (const auto& shot : group.second) {
            const auto& h = shot["hint"];
            if (shot["type"].str() != "attack" || peaceful.count(shot["enemy"].integer(-1))) continue;
            if (shot.contains("targetUnit") && allocatedDamage[shot["targetUnit"].integer()] >= shot["health"].num(100)) continue;
            const auto hit = shot.contains("targetCity") ? cityHit(shot) : CityHit{};
            if (isRealtime && hit.enter && !h["captureNow"].flag() && !reservedCaptures.count(shot["targetCity"].integer()))
                waitForBreach = true;
            if (hit.skip) continue;
            const double dealt = shot.contains("targetCity") ? hit.damage() : h["expectedDamage"].num();
            const auto& unit = unitAt(shot["unit"].integer());
            if (!h["ranged"].flag() && dealt >= h["retaliation"].num() * 1.2 && h["retaliation"].num() < unit["hp"].num() * .5) favorableMelee = true;
            if (h["interception"].num() > 0 || !h["ranged"].flag() || h["retaliation"].num() > 0 || dealt <= (h["consumable"].flag() ? 12 : 0)) continue;
            if (unit["hp"].num() < 45 && h["danger"].num() > 0) continue;
            readyShotScore = std::max(readyShotScore, safeFireScore(shot, hit));
        }
        double bestScore = -1e9; Json best;
        const bool traceGroup = tracing && traceGroups.array.size() < 24 && (!unitGroup || tracedUnits < 12);
        Json candidates = Json::arr(), vetoes = Json::obj();
        auto veto = [&](const char* reason) { if (traceGroup) vetoes[reason] = vetoes[reason].integer() + 1; };
        const double goldBefore = goldBudget, upkeepBefore = projectedUpkeep;
        for (const auto& a : group.second) {
            const std::string type = a["type"].str() == "jump" ? "move" : a["type"].str(); const auto& h = a["hint"];
            const std::string item = h["baseItem"].str(a["item"].str());
            const double improvementValue = std::max(0.0, h["improvementValue"].num() - (reservedResourceTypes.count(h["resourceType"].str()) ? h["resourceFirstValue"].num() : 0));
            const bool captureNeeded = h["captureNeeded"].flag() && (!h.contains("captureTargets") || std::any_of(h["captureTargets"].array.begin(), h["captureTargets"].array.end(), [&](const Json& id) { return !captureRecruitments.count(id.integer()); }));
            // Another city's selected capturer already covers this interruption.
            if (type == "produce" && h["captureNeeded"].flag() && !captureNeeded && h["defenseUrgency"].num() == 0 && !cityAt(a["city"].integer())["production"].isNull()) { veto("covered_capture"); continue; }
            if (type == "produce" && h.contains("releaseCity") &&
                (spaceProjects || !releasedProjects.count(h["releaseCity"].integer()))) { veto("space_reserved"); continue; }
            // The first spread can change the city's majority. Re-evaluate
            // subsequent missionaries against a fresh observation next time.
            if (type == "spread" && spreadCities.count(a["targetCity"].integer())) { veto("spread_reserved"); continue; }
            if (type == "buildFort" && h.contains("limit") && h["used"].integer() + reservedForts >= h["limit"].integer()) { veto("fort_limit"); continue; }
            if ((type == "attack" || type == "cityAttack") && capturedUnits.count(a["targetUnit"].integer(-1))) { veto("already_captured"); continue; }
            if (h.contains("deploymentTile") && deploymentTiles.count(h["deploymentTile"].integer())) { veto("deployment_reserved"); continue; }
            if (type == "move" && !movementValid(a)) { veto("occupancy"); continue; }
            if (h.contains("engineerPriority")) {
                if (h["engineerPriority"].num() <= 0) { veto("engineer_assignment"); continue; }
                if (h["goldCost"].num() > 0 && (arrears > .01 || goldBudget - h["goldCost"].num() < projectedUpkeep * 2)) { veto("engineering_budget"); continue; }
            }
            if (!occupationGuards.empty() && a.contains("unit")) {
                const int id = a["unit"].integer();
                const bool posted = occupationGuards.count(id) || occupationGuards.count(unitAt(id)["linkedUnit"].integer(-1));
                if (posted && (type == "move" || type == "separate" || (type == "attack" && !h["ranged"].flag()))) {
                    veto("occupation_guard"); continue;
                }
            }
            // Keep a cleared capital open until the visible envoy has arrived. A unit may still
            // enter if it needs to escape immediate danger.
            if (type == "move" && h["blocksIncomingEnvoy"].flag() && h["danger"].num() >= currentDanger) { veto("envoy_arrival"); continue; }
            if (type == "rebase") {
                if (a.contains("carrier")) { const int cid = a["carrier"].integer(), cap = unitAt(cid)["airCapacity"].integer(2); if (carrierUsed[cid] >= std::min(cap, static_cast<int>(unitAt(cid)["deck"].array.size()) + h["slots"].integer(cap))) { veto("carrier_capacity"); continue; } }
                else if (airportUsed[a["tile"].integer()] >= h["capacity"].integer(1)) { veto("airport_capacity"); continue; }
            }
            if (type == "found" && std::any_of(reservedCities.begin(), reservedCities.end(), [&](int tile) { return hexDistance(tile, positions[a["unit"].integer()]) < 4; })) { veto("settlement_spacing"); continue; }
            if (type == "produce" && item == "trader" && traderBudget <= 0) { veto("trader_capacity"); continue; }
            if (type == "trade" && !declaredWars.empty()) {
                const auto& destination = entity(obs["rememberedCities"], a["targetCity"].integer());
                if (declaredWars.count(destination["owner"].integer(-1))) { veto("trade_war"); continue; }
            }
            if (type == "trade" && routeBudget <= 0) { veto("trade_capacity"); continue; }
            if (type == "trade" && reservedRoutes.count({a["city"].integer(), a["targetCity"].integer()})) { veto("duplicate_route"); continue; }
            if (type == "plunderTrade" && reservedRaids.count(a["route"].integer())) { veto("duplicate_raid"); continue; }
            if (type == "produce" && h["nationalLimit"].integer() > 0 && counts[h["baseItem"].str(item)] >= h["nationalLimit"].integer()) { veto("national_limit"); continue; }
            if (type == "produce" && h["kind"].str() == "wonder" && counts[item] > 0) { veto("duplicate_wonder"); continue; }
            if (a.contains("unit") && (assignedPatients.count(a["unit"].integer()) || orderedUnits.count(a["unit"].integer()))) { veto("unit_already_assigned"); continue; }
            if (type == "swap" || type == "mergeCorps") {
                const int partner = a["targetUnit"].integer();
                if (type == "swap" && (!h["guardRelief"].flag() || !occupationGuards.count(partner))) { veto("invalid_relief"); continue; }
                if (type == "mergeCorps" && (occupationDetail.count(partner) || occupationDetail.count(a["unit"].integer()))) { veto("occupation_detail"); continue; }
                // Consolidation consumes the second unit. Keep active formations intact until recalled.
                if (orderedUnits.count(partner) || assignedPatients.count(partner) || columns.count(partner) || columns.count(a["unit"].integer())) { veto("formation_reserved"); continue; }
            }
            if (type == "heal" && (assignedPatients.count(a["targetUnit"].integer()) || orderedUnits.count(a["targetUnit"].integer()))) { veto("patient_already_assigned"); continue; }
            // A link needs both members idle and adjacent when it is applied; an earlier order in this
            // response would move or spend the partner, so the link waits for the next observation.
            if (type == "linkUnits" && (orderedUnits.count(a["targetUnit"].integer()) || positions[a["targetUnit"].integer()] != unitAt(a["targetUnit"].integer())["tile"].integer(-1) || positions[a["unit"].integer()] != unitAt(a["unit"].integer())["tile"].integer(-1))) { veto("link_partner_reserved"); continue; }
            if ((type == "upgrade" || type == "government" || type == "policies" || type == "purchase" || type == "buildFort" || type == "delegation" || type == "embassy" || type == "tradeDeal") && h["goldCost"].num() > goldBudget || type == "voteAid" && a["choice"].str() == "aid" && goldBudget < 30) { veto("gold_budget"); continue; }
            if (type == "religion" && h["faithCost"].num() > faithBudget) { veto("faith_budget"); continue; }
            if (type == "recruitFaith" && (faithRecruitments > 0 || h["faithCost"].num() > faithBudget)) { veto("faith_budget"); continue; }
            if (type == "attack" && peaceful.count(a["enemy"].integer(-1))) { veto("peace"); continue; }
            if ((type == "attack" || type == "cityAttack") && a.contains("targetUnit") && possibleDamage[a["targetUnit"].integer()] >= a["health"].num(100)) { veto("damage_reserved"); continue; }
            const bool cityShot = type == "attack" && a.contains("targetCity");
            // Stay ready to enter when the shell lands, unless threatened or needed at home.
            if (waitForBreach && (type == "move" || type == "fortify" || type == "trainVeteran" || type == "upgrade") &&
                h["homeDefenseProgress"].num() <= 0 && !h["trafficYield"].flag() && h["captureCity"].isNull() &&
                h["currentIncomingDamage"].num() < unitAt(a["unit"].integer())["hp"].num() * .6) {
                veto("breach_pending"); continue;
            }
            const auto hit = cityShot ? cityHit(a) : CityHit{};
            if (hit.skip) { veto("city_damage_or_capture"); continue; }
            const double effectiveDamage = cityShot ? hit.damage() : h["expectedDamage"].num(27);
            if (type == "move" && !h["captureCity"].isNull() && reservedCaptures.count(h["captureCity"].integer())) { veto("capture_reserved"); continue; }
            if (type == "produce" && a.contains("tile") && reservedDistricts.count(a["tile"].integer())) { veto("district_reserved"); continue; }
            double score = -100;
            if ((type == "move" || type == "rebase") && reservedNuclearCells.count(a["tile"].integer())) { veto("nuclear_destination"); continue; }
            if (type == "nuke" && std::any_of(h["footprint"].array.begin(), h["footprint"].array.end(), [&](const Json& cell) { return reservedNuclearCells.count(cell.integer()); })) { veto("nuclear_overlap"); continue; }
            if (type == "research" || type == "civic") {
                const double priorityCost = h.contains("baseCost") ? h["baseCost"].num() : h["cost"].num();
                const double effectiveCost = std::max(1.0, h["effectiveCost"].num(h["cost"].num(priorityCost)));
                const double completion = std::clamp(h["progress"].num() / effectiveCost, 0.0, 1.0);
                score = 30 - priorityCost * .035 + (h["boosted"].flag() ? 8 : 0) + completion * 45;
                score += h["strategicValue"].num();
                score += std::clamp(h["urgentValue"].num(), 0.0, 90.0);
                score += priority(type == "research" ? cfg.techPriority : cfg.civicPriority, item);
                if (item == player[type].str()) score += 35;
            } else if (type == "government" || type == "policies") score = h["netBenefit"].num() > 0 ? 35 + h["netBenefit"].num() : -100;
            else if (type == "voteCongress") score = 80;
            else if (type == "appointGovernor" || type == "promoteGovernor" || type == "assignGovernor" || type == "sendCityEnvoy" || type == "levyCityState" || type == "recruitSpy" || type == "spyMission" || type == "friendship" || type == "delegation" || type == "embassy" || type == "typedAlliance" || type == "tradeDeal" || type == "demand" || type == "denounce" || type == "plunderTrade" || type == "attackCityState") score = h["goldCost"].num() <= goldBudget ? h["utility"].num(-100) : -100;
            else if (type == "leaderAbility") score = cities ? h["utility"].num(120) : -100;
            else if (type == "religion") { score = 20; if (item == "wisdom") score += cfg.science * 10; else if (item == "art") score += cfg.culture * 10; else if (item == "harvest") score += cfg.growth * 10; else if (item == "industry") score += cfg.industry * 10; else if (item == "sea") score += cfg.naval * 10; else if (item == "healing") score += cfg.aggression * 8 + cfg.growth * 4; else if (item == "ancestors") score += cfg.faith * 10; else if (item == "stars") score += (cfg.science + cfg.culture) * 7; else if (item == "harmony") score += (cfg.growth + cfg.culture) * 6; else if (item == "craft") score += cfg.industry * 8 + cfg.commerce * 6; }
            else if (type == "relocateTrader") score = h["utility"].num(80);
            else if (type == "trade") score = 50 + (h["foreign"].flag() ? cfg.commerce * 10 : cfg.growth * 10)
                + h["yields"]["gold"].num() * cfg.commerce + h["yields"]["production"].num() * cfg.industry
                + h["yields"]["food"].num() * cfg.growth + h["yields"]["science"].num() * cfg.science
                + h["yields"]["culture"].num() * cfg.culture + h["yields"]["faith"].num() * cfg.faith
                + (h["newPost"].flag() ? cfg.commerce : 0);
            else if (type == "nuke") score = (item == "hydrogenbomb" ? fusionBudget : nuclearBudget) > 0 && !h["neutral"].flag() && h["friendlyUnits"].num() == 0 && h["friendlyCities"].num() == 0 && h["friendlyFacilities"].num() == 0 && h["interception"].num() == 0 && (h["enemyCityValue"].num() >= 140 || h["enemyUnits"].num() >= 3) ? 360 + h["enemyUnits"].num() * 15 : -1000;
            else if (type == "cityAttack") score = 180 + h["expectedDamage"].num() + defenseFire(a);
            else if (type == "keepCity") score = 220;
            else if (type == "razeCity") score = -100;
            else if (type == "governCity") {
                const auto& city = cityAt(a["city"].integer());
                const double change = city["loyaltyStatus"]["change"].num();
                const bool risk = change < -2 || (change < 0 && city["loyalty"].num() < 60) || city["loyalty"].num() < 40;
                const double reserve = std::max(risk ? 15.0 : 75.0, projectedUpkeep * (risk ? 2 : 4) + arrears);
                if (arrears > .01 || goldBudget - h["goldCost"].num() < reserve) { veto("governance_budget"); continue; }
                if (item == "relief" && risk) score = 240 - change * 3;
                else if (item == "rebuild" && !risk && city["occupation"].integer() >= 2 && city["population"].integer() >= 2) score = 130;
                else { veto("governance_need"); continue; }
            }
            else if (type == "war") {
                // One authoritative commitment model; retain the original hard solvency gate.
                const bool solvent = arrears <= .01 && (grossGold >= projectedUpkeep || goldBudget >= projectedUpkeep * 5);
                score = solvent && !war && h["warPlan"]["declare"].flag()
                    ? 380 + std::min(60.0, h["warPlan"]["value"].num()) : -150;
            }
            else if (type == "peace") score = (cfg.aggression < .7 && h["duration"].num() > 25) || h["ourPower"].num() < h["theirPower"].num() * .6 ? 30 : -100;
            else if (type == "alliance") score = h["discontent"].num() < 30 && !war ? 35 - h["discontent"].num() : -100;
            else if (type == "openBorders") score = !war && h["discontent"].num() < 45 ? 18 - h["discontent"].num() * .25 : -100;
            else if (type == "closeBorders") score = h["militaryPressure"].num() > 12 ? 40 : -100;
            else if (type == "endAlliance") score = h["discontent"].num() >= 80 ? 100 : -100;
            else if (type == "sendEnvoy") {
                if (h["jointWar"].flag()) {
                    const double reserve = std::max(40.0, projectedUpkeep * 3 + arrears);
                    score = h["needAid"].flag() && h["helperEstimate"].num() >= 35 && h["warWeariness"].num() < 40 && arrears <= .01 && goldBudget - h["goldCost"].num() >= reserve ? 70 + std::min(70.0, h["aidPriority"].num()) : -100;
                } else score = h["ourPower"].num() < h["theirPower"].num() * .85 || h["warWeariness"].num() > 12 ? 60 : h["duration"].num() >= 8 && h["ourPower"].num() > h["theirPower"].num() * 1.6 ? 30 : -100;
            }
            else if (type == "joinDisasterRelief" || type == "donateDisasterRelief") score = h["goldCost"].num() + 100 <= goldBudget ? h["utility"].num(80) : -100;
            else if (type == "voteAid") score = a["choice"].str() == h["choice"].str() ? 160 : -100;
            else if (type == "acceptDiplomacy" || type == "rejectDiplomacy") score = -100; // Diplomatic settlement evaluates domestic conditions in the authoritative engine.
            else if (type == "purchase") {
                const double reserve = std::max({100.0, cities * 25.0, projectedUpkeep * 3 + arrears});
                score = goldBudget - h["goldCost"].num() >= reserve && h["remaining"].num() >= 3 ? 110 + h["defenseUrgency"].num() * 80 + (war && h["military"].flag() ? 45 : 0) : -100;
                if (h["defenseUrgency"].num() > 0 && !h["military"].flag()) score = -100;
                if (item == "builder" && counts[item] >= std::max(1, cities)) score = -100;
                if (item == "settler" && (counts[item] > 1 || cities >= cfg.maxCities)) score = -100;
                if (h["unit"].flag() && civilian(item) && item != "builder" && item != "settler" && counts[item] >= 1) score = -100;
                if (h["military"].flag() && h["defenseUrgency"].num() == 0 && readyMilitary >= desiredMilitary) score = -100;
            }
            else if (type == "recruitFaith") {
                const int priests = counts["missionary"] + counts["apostle"] + counts["inquisitor"];
                const int desired = std::min(8, std::max(2, cities + 1));
                score = priests < desired && !war && (cfg.faith > 1.2 || player["plan"]["goal"].str() == "religion") ? 135 + cfg.faith * 8 + (item == "apostle" ? 18 : 0) : -100;
                if (item == "guru") score = priests >= 2 && counts[item] < 1 ? 125 : -150;
                if (h["faithOnly"].flag()) score = item == "warriormonk" ? military < desiredMilitary && war ? 140 : -150 : player["plan"]["goal"].str() == "culture" && counts[item] < 1 ? 155 : -150;
                if (item == "inquisitor") score = h["converted"].integer() < h["cities"].integer() && counts[item] < 1 ? 160 : -100;
                if (h["defenseUrgency"].num() > 0 || h["religionOwner"].integer(player["id"].integer()) != player["id"].integer()) score = -100;
            }
            else if (type == "produce") {
                const auto& city = cityAt(a["city"].integer());
                // A reserves forward air infrastructure before generic district scoring.
                // A second airport must wait until existing and pending capacity is useful.
                if (item == "airport" && war && h["airBaseNeeded"].flag() &&
                    (!h["airfield"].flag() || h["airTargets"].num() <= 0 ||
                     forwardAirports >= desiredAircraft - counts["bomber"] - counts["stealthbomber"] - counts["drone"])) continue;
                score = 5 - h["turns"].num() * .4;
                if (item == "settler") score += cities < cfg.maxCities && counts["settler"] == 0 && turn > 6 ? 140 * cfg.growth - cities * 9 : -200;
                else if (item == "trader") score += h["tradeOpportunity"].flag() ? 100 + cfg.commerce * 30 : -100;
                else if (item == "builder") { int improvements = 0; for (const auto& t : obs["tiles"].array) if (t["owner"].integer(-1) == player["id"].integer() && !t["improvement"].isNull()) improvements++; score += counts["builder"] < std::max(1, cities / 2) && improvements < cities * 5 ? 75 + cfg.growth * 20 : -100; }
                else if (item == "scout" || item == "skirmisher" || item == "ranger" || item == "specops") score += counts["scout"] + counts["skirmisher"] + counts["ranger"] + counts["specops"] < 2 ? 90 : -250;
                else if (item == "batteringram" || item == "siegetower") {
                    const bool need = h["assaultSupport"].flag() && military >= 2 && counts["siegetower"] == 0 && (item == "siegetower" || counts["batteringram"] == 0);
                    score += need ? (item == "siegetower" ? 235 : 210) : -300;
                }
                else if (h["specialty"].flag() && h["civilian"].flag()) { const int support = counts["batteringram"] + counts["siegetower"] + counts["balloon"] + counts["observationdrone"]; score += item == "archaeologist" ? (h["knownRuins"].num() > 0 && h["artifactRoom"].flag() && counts[item] < 1 ? 150 : -300) : item == "militaryengineer" ? (war && counts[item] < 1 ? 100 : -300) : war && military >= 3 && support < std::min(3, std::max(1, siegeUnits)) ? 130 : -300; }
                else if (h["medical"].flag()) score += medicalCount < std::min(4, std::max(1, (military + 4) / 5)) && (war || h["wounded"].num() > 0 || military >= 5) ? 160 + h["medicalTier"].num() * .6 : -180;
                else if (religious(item)) score += (cfg.faith > 1.2 || player["plan"]["goal"].str() == "religion") && counts["missionary"] + counts["apostle"] + counts["inquisitor"] < 4 ? 95 : -140;
                else if (h["kind"].str() == "unit") {
                    bool sea = h["domain"].str() == "sea";
                    double strength = std::max(h["strength"].num(), h["ranged"].num());
                    if (h["domain"].str() == "air") {
                        // A few useful aircraft supplement ground armies without sharing their siege quota.
                        const bool fighter = h["airOnly"].flag();
                        const bool airShortage = war && (fighter ? (h["airThreat"].flag() || h["carrierSlots"].num() > 0) && counts["fighter"] + counts["jetfighter"] + counts["stealthfighter"] < desiredAirDefense : h["airTargets"].num() > 0 && counts["bomber"] + counts["stealthbomber"] + counts["drone"] < desiredAircraft);
                        score += airShortage ? 220 + strength * .12 : -250;
                        if (h["carrierSlots"].num() > 0 && item != "drone" && airShortage) score += 80;
                        if ((item == "bomber" || item == "stealthbomber") && std::any_of(group.second.begin(), group.second.end(), [](const Json& choice) { return choice["type"].str() == "produce" && choice["item"].str() == "drone" && choice["hint"]["airTargets"].num() > 0; })) score -= 10;
                    } else {
                    const bool defenseShortage = h["antiAir"].flag() && h["airThreat"].flag() && counts["antiair"] + counts["sam"] < desiredAirDefense;
                    const bool shortage = military < desiredMilitary;
                    if (h["airOnly"].flag()) { score += defenseShortage ? 240 : -300; }
                    else {
                    score += shortage ? 24 + cfg.aggression * 28 + strength * .4 + (war ? 50 : 0) : -250;
                    if (sea) {
                        // Count existing, pending and same-response hulls. Only a reachable mission justifies a fleet.
                        const int navy = navyCount(), subs = counts["submarine"] + counts["nuclearsubmarine"];
                        const bool carrierPlan = h["carrier"].flag() && h["carrierAirReady"].flag() && navy >= 2 && counts["aircraftcarrier"] == 0;
                        const bool mission = war && h["navalTargets"].num() > 0 && (navy < desiredNavy || carrierPlan);
                        const bool peacePatrol = !war && cfg.naval >= 1.2 && navy < std::min(2, desiredNavy) && !h["carrier"].flag() && !h["submarine"].flag();
                        score = mission ? 155 + strength * .3 + cfg.naval * 8 - h["turns"].num() * .6 : peacePatrol ? 55 + strength * .2 + cfg.naval * 8 - h["turns"].num() * .6 : -400;
                        // One affordable explorer is enough. The observation verifies a real route
                        // from this port to an unexplored edge, so isolated lakes do not qualify.
                        if (!war && !navy && h["surveyVoyage"].flag() && !h["obsolete"].flag())
                            score = std::max(score, 142.0 + cfg.naval * 10 - h["turns"].num() * 2);
                        if (h["submarine"].flag()) {
                            if (subs >= std::max(1, desiredNavy / 3)) score -= 450;
                            else if (mission && navy - subs > 0) score += 85;
                        }
                        if (mission && (counts["aircraftcarrier"] > 0 || h["carrier"].flag())) {
                            if (h["carrier"].flag()) score += carrierPlan ? 240 : -600;
                            if ((item == "battleship" || item == "missilecruiser") && counts["battleship"] + counts["missilecruiser"] == 0) score += 120;
                            if ((item == "destroyer" || item == "assaultship") && counts["destroyer"] + counts["assaultship"] == 0) score += 120;
                        }
                        if (mission && h["submarine"].flag() && h["submarineThreat"].flag()) score += 130;
                        if (mission && h["submarineThreat"].flag() && !h["submarine"].flag() && subs == 0 && !h["carrier"].flag()) score -= 180;
                    }
                    if (shortage && war && h["canCapture"].flag() && (sea ? captureUnits < std::max(2, military / 3) : landCaptureUnits < std::max(2, landMilitary / 3))) score += sea ? 45 : 110;
                    if (war && !sea && h["ranged"].num() > 0 && landCaptureUnits == 0) score -= 45;
                    if (shortage && h["wallMatch"].flag() && war) score += 45;
                    if (h["siege"].flag()) {
                        const int siegeCap = std::max(1, std::min(4, military / 4));
                        score += shortage && war && walledTargets && siegeUnits < siegeCap ? 80 : siegeUnits >= siegeCap ? -65 : -15;
                        if (!sea && war && fieldGuns < batteryGoal && landCaptureUnits >= 2 && !h["emergency"].flag() &&
                            !h["obsolete"].flag() && cityAt(a["city"].integer())["production"].isNull())
                            score = std::max(score, 235 + strength * .5 + (h["wallMatch"].flag() ? 35 : 0) - h["turns"].num() * 2);
                    }
                    if (item == "archer" || item == "crossbow" || item == "cannon") score += counts[item] < military / 3 + 1 ? 12 : -12;
                    // Fund a small guard before war. Remove this preference as soon as
                    // existing, pending and same-response defenders cover the reserve.
                    if (!war && reserveRole(item, h["domain"].str(), h["siege"].flag(), h["military"].flag()) && reserveDefenders < h["reserveTarget"].num() - .01 && (h["regionalRisk"].num() < .5 || reserveAdmissions < 2)) {
                        score = std::max(score, 260 + h["preparation"].num() * 20 + (h["canCapture"].flag() && landCaptureUnits < std::max(1, h["reserveTarget"].integer() / 2) ? 15 : 0) - h["turns"].num() * 1.5);
                        if (h["regionalRisk"].num() >= .5) score = std::max(score, 430 + h["regionalRisk"].num() * 160 + std::min(30.0, strength * .3) - h["turns"].num() * .8 - h["upkeep"].num() * 1.5);
                    }
                    }
                    }
                } else if (item == "manhattan" || item == "ivy") score += war && player["resources"]["uranium"].num() > 0 && counts[item] == 0 ? 112 : -200;
                else if (item == "hydrogenbomb") score += war && h["nuclearLaunchers"].num() > 0 && player["thermonuclearStockpile"].integer() + counts[item] < 1 ? 128 : -250;
                else if (item == "atomicbomb") score += war && h["nuclearLaunchers"].num() > 0 && player["nuclearStockpile"].integer() + counts["atomicbomb"] < 2 ? 120 : -250;
                else if (item == "missilesilo") score += war && counts["missilesilo"] == 0 && player["resources"]["uranium"].num() > 0 ? 90 : -200;
                else if (item == "govplaza") score += 140 + cfg.culture * 15;
                else if (item == "diplomatic_quarter") score += 120 + (plan["goal"].str() == "diplomacy" ? 60 : 0);
                else if (item == "preserve") score += 72 + cfg.culture * 12;
                else if (item == "canal") score += 80 + cfg.naval * 18;
                else if (item == "ancestralhall" || item == "warlords_throne" || item == "foreignministry" || item == "consulate" || item == "chancery" || item == "grove" || item == "sanctuary") score += 115;
                else if (item == "monument") score += 60 + cfg.culture * 15 + (city["loyalty"].num(100) < 60 ? 55 : 0);
                else if (item == "dam" || item == "floodbarrier" || item == "reservoir" || item == "hydroplant" || item == "windplant" || item == "solarplant" || item == "carbonrecapture" || item == "coalplant" || item == "oilplant" || item == "powerplant") {
                    const bool legacyPower = !obs["climate"]["enabled"].flag() && (item == "coalplant" || item == "oilplant" || item == "powerplant");
                    score += legacyPower ? 60 + cfg.industry * 25 : h["climateUtility"].num() + cfg.industry * 8;
                }
                else if (item == "granary") score += 38 + cfg.growth * 13 + (h["housing"].num() <= h["population"].num() + 1 ? 35 : 0);
                else if (item == "airport" && war && h["airfield"].flag() && h["airBaseNeeded"].flag() && h["airTargets"].num() > 0 && forwardAirports < desiredAircraft - counts["bomber"] - counts["stealthbomber"] - counts["drone"] - counts["swarmdrone"]) score += 170;
                else if (item == "repair_outer_defenses") {
                    const auto& repair = h["wallRepair"];
                    if (!repair["ready"].flag() || repair["damage"].num() <= 0) continue;
                    // A breach disables city fire. Small chips can wait behind development.
                    const double loss = repair["damage"].num() / std::max(1.0, repair["capacity"].num());
                    score += 20 + 85 * loss + (war ? 55 : 0) + (loss >= 1 ? 65 : 0);
                }
                else if (item == "medievalwalls" || item == "renaissancewalls" || item == "steelwalls") score += war ? 110 : 15;
                else if (item == "walls") score += war ? 130 : cfg.aggression * 10 + 5;
                else if (item == "barracks") score += war ? 110 : 25 + cfg.aggression * 24;
                else if (item == "campus") score += 45 + cfg.science * 25 + h["adjacency"].num() * 4;
                else if (item == "holy") score += 20 + cfg.faith * 28 + h["adjacency"].num() * 4;
                else if (item == "theater") score += 25 + cfg.culture * 30 + h["adjacency"].num() * 4;
                else if (item == "industrial") score += 30 + cfg.industry * 28 + h["adjacency"].num() * 4;
                else if (item == "commercial") score += 20 + cfg.commerce * 25 + h["adjacency"].num() * 4;
                else if (item == "harbor") score += 30 + cfg.naval * 28 + h["adjacency"].num() * 4;
                else if (item == "aqueduct") score += h["housing"].num() <= h["population"].num() + 1 ? 110 : -10;
                else if (item == "spaceport") {
                    if (spaceCommitments >= h["spaceLimit"].integer(1) || h["spaceRank"].integer(99) >= h["spaceLimit"].integer(1)) score -= 450;
                    else if (scienceVictory) score += (h["scienceGoal"].flag() ? 140 : 45) * cfg.science;
                }
                else if (spaceMilestone(item)) {
                    if (spaceProjects > 0) score -= 450;
                    else if (scienceVictory) score += (h["scienceGoal"].flag() ? 180 : 85) * cfg.science;
                }
                else if (scienceVictory && (item == "ground_laser" || item == "orbital_laser")) {
                    const double left = h["spaceRemaining"].num(), speed = std::max(1.0, h["spaceSpeed"].num());
                    // A project begun after the remaining time is nearly gone wastes its production.
                    const double gained = (left - h["turns"].num()) / (speed + 1);
                    score += gained >= 2 && counts[item] < h["spaceSupportSlots"].integer() ? 180 + gained * 8 * cfg.science : -450;
                }
                else if (item == "airport") score += (!war && counts["airport"] < std::max(1, (cities + 2) / 3)) ? cfg.culture * 45 : -200;
                else if (item == "watermill") score += 35 + cfg.growth * 15 + cfg.industry * 12;
                else if (item == "sewer" || item == "neighborhood") score += h["housing"].num() <= h["population"].num() + 2 ? 70 + cfg.growth * 16 : 15 + cfg.growth * 8;
                else if (item == "waterpark" || item == "ferriswheel" || item == "aquarium" || item == "aquaticscenter") {
                    // Compare eligible coast sites by need, theatre adjacency and reachable cities.
                    const int reach = std::min(4, std::max(0, h["parkCities"].integer() - 1));
                    score += 34 + 22 * cfg.culture + 23 * h["parkNeed"].num() + 12 * reach;
                    if (item == "waterpark") score += 11 * h["parkTheaters"].integer();
                    if (item == "aquarium") score += 10 * cfg.science;
                }
                else if (item == "entertainment" || item == "stadium") score += 32 + cfg.culture * 18 + (city["loyalty"].num(100) < 75 ? 30 : 0);
                else if (item == "nationalpark") score += 45 + cfg.culture * 26;
                else if (item == "library" || item == "university" || item == "lab" || item == "nuclear") score += 40 + cfg.science * 25;
                else if (item == "shrine" || item == "temple") score += 35 + cfg.faith * 25;
                else if (item == "archaeological_museum") score += h["knownRuins"].num() > 0 || counts[item] == 0 ? 55 + cfg.culture * 25 : 18 + cfg.culture * 18;
                else if (item == "amphitheater" || item == "museum" || item == "opera" || item == "broadcast") score += 40 + cfg.culture * 25;
                else if (item == "workshop" || item == "factory") score += 60 + cfg.industry * 25;
                else if (item == "market" || item == "bank" || item == "exchange") score += 35 + cfg.commerce * 25;
                else if (item == "lighthouse" || item == "shipyard" || item == "seaport") score += 40 + cfg.naval * 20;
                else if (h["kind"].str() == "wonder") score += 35 + cfg.culture * 20 + cfg.industry * 10 + h["wonderUtility"].num();
                else if (item == "research") score += cfg.science * 22;
                else if (item == "festival") score += cfg.culture * 22;
                else if (item == "prayer") score += cfg.faith * 15;
                score -= h["obsolete"].flag() ? 200 : 0;
                if (city["population"].integer() <= 2 && item == "granary") score += 10;
                if (score > 0) score += std::clamp(h["cityStateQuest"].num(), 0.0, 45.0);
            } else if (a.contains("unit")) {
                const auto& unit = unitAt(a["unit"].integer()); const std::string kind = baseKind(unit);
                if (type == "recallEnvoy") score = h["blockedEvacuation"].flag() ? 800 : -100;
                else if (type == "linkUnits") score = war && (kind == "batteringram" || kind == "siegetower" || kind == "balloon" || kind == "observationdrone") ? 90 : -100;
                else if (type == "mergeCorps") score = (military > 5 || war) ? 135 : 40;
                else if (type == "buildRailroad") score = 88;
                else if (type == "buildTunnel") score = 78;
                else if (type == "separate") score = !h["captureCity"].isNull() ? 430 : h["currentIncomingDamage"].num() >= 10 && h["incomingDamage"].num() < h["currentIncomingDamage"].num() * .65 ? 260 : -100;
                else if (type == "found") score = h["first"].flag() ? 1000 : h["settlement"].num() + 45;
                else if (type == "trainVeteran") {
                    score = h["danger"].flag() ? -200 : 170;
                    if (item == "flightDeck" || item == "hangarDeck" || item == "foldingWings") score += 80;
                    if (item == "assault") score += h["ranged"].flag() || h["siege"].flag() ? 25 : cfg.aggression * 12;
                    if (item == "bastion") score += h["homeDefense"].flag() ? 40 : 8;
                    if (item == "terrain") score += h["terrain"].flag() ? 35 : kind == "scout" ? 30 : 10;
                    if (item == "medicine") score += (100 - h["health"].num(100)) * .65;
                }
                else if (type == "repair") score = 230 + improvementValue;
                else if (type == "pillage") score = 145 + (h["resource"].flag() ? 20 : 0);
                else if (type == "destroyFort") score = 165;
                else if (type == "destroyRoad") score = 120;
                else if (type == "buildFort") score = h["resource"].flag() ? -100 : h["danger"].flag() ? (h["frontier"].flag() ? 245 : 215) : cities > 1 && h["used"].num() < cities ? 100 : -100;
                else if (type == "buildRoad") score = 25;
                else if (type == "improve") score = 200 + (h.contains("improvementValue") ? improvementValue : h["resource"].flag() ? 30 : 0);
                else if (type == "clearMarsh" || type == "plantForest") score = h["work"].str() == type ? 214 + improvementValue : -50;
                else if (type == "chop") score = h["requiresClear"].flag() && unit["charges"].integer() >= 2 ? 190 + improvementValue : h["unblocksImprovement"].flag() ? 65 + cfg.industry * 5 : -50;
                else if (type == "spread") score = 200;
                else if (type == "nuke") score = (item == "hydrogenbomb" ? fusionBudget : nuclearBudget) > 0 && !h["neutral"].flag() && h["friendlyUnits"].num() == 0 && h["friendlyCities"].num() == 0 && h["friendlyFacilities"].num() == 0 && h["interception"].num() == 0 && (h["enemyCityValue"].num() >= 140 || h["enemyUnits"].num() >= 3) ? 360 + h["enemyUnits"].num() * 15 : -1000;
                else if (type == "patrol") score = h["currentlyPatrolling"].flag() ? -100 : h["airThreat"].flag() ? 320 : h["capital"].flag() ? 120 : 80;
                else if (type == "cancelPatrol") score = -1000;
                else if (type == "attack") {
                    score = 70 + cfg.aggression * 15 + effectiveDamage * .9 - h["retaliation"].num() * .8;
                    if (effectiveDamage >= (cityShot ? hit.walls + hit.hp : a["health"].num(100) - allocatedDamage[a["targetUnit"].integer()])) score += 35;
                    if (h["retaliation"].num() >= unit["hp"].num() * (.68 + temperature * .3)) score -= 140;
                    if (unit["hp"].num() < 25 && !h["ranged"].flag()) score -= 160;
                    score -= h["interception"].num() * 3;
                    if (h["consumable"].flag() && effectiveDamage < 12) score -= 240;
                    if (cityShot) {
                        if (!h["siegeAid"].str().empty()) score += 65;
                        if (hit.walls > 0 && h["wallMultiplier"].num() > 1) score += 20;
                        if (h["siege"].flag()) score += hit.walls > 0 ? 50 : 20;
                        score += temperature * 32;
                        if (hit.enter) score = 600;
                        else if (hit.capture && h["retaliation"].num() < unit["hp"].num() * .85) score = 500 - h["retaliation"].num();
                        if (h["ranged"].flag() && h["supportCapturers"].num() > 0) score += 25;
                    }
                }
                else if (type == "excavate") score = 230 + h["themeProgress"].num() * 30 + (h.contains("battlefield") ? 15 : 0);
                else if (type == "establishPark" || type == "concert" || type == "religiousHeal") score = 230 + h["healing"].num() * 3;
                else if (type == "theologicalDuel") score = 165 + h["expectedDamage"].num() - h["retaliation"].num() * 2 + (h["expectedDamage"].num() >= h["targetHealth"].num() ? 75 : 0);
                else if (type == "heal") score = 190 + h["healing"].num() * 3 + (h["health"].num() < 35 ? 60 : 0) - h["danger"].num() * 100;
                else if (type == "rebase") score = h["baseLost"].flag() ? 400 : h["carrierDeck"].flag() ? 260 + h["airProgress"].num() * 20 : h["airProgress"].num() > 0 ? 95 + h["airProgress"].num() * 20 : -100;
                else if (type == "upgrade") {
                    const double reserve = std::max(war || h["defenseDuty"].flag() ? 35.0 : 90.0, (projectedUpkeep + std::max(0.0, h["upkeepDelta"].num())) * 3 + arrears);
                    score = goldBudget - h["goldCost"].num() >= reserve ?
                        115 + h["strengthGain"].num() * 2 + h["healingGain"].num() * 2 + (h["wallMatch"].flag() ? 55 : 0) + (h["defenseDuty"].flag() ? 25 : 0) : -100;
                    if (h["oldWallMatch"].flag() && !h["wallMatch"].flag()) score -= 150;
                    if (h["danger"].flag() && unit["hp"].num() < 45) score -= 180;
                }
                else if (type == "fortify") { if (kind == "great_person" || kind == "great_admiral") score = -1000; else if (kind == "builder" && unit["hp"].num() >= unit["maxHp"].num(100) * .7) score = -60; else { const double health = unit["hp"].num() * 100 / std::max(1.0, unit["maxHp"].num(100)); score = health < 70 ? 100 + (100 - health) : -5; if (health < 30) score += 80; if (h["siegeStation"].flag() && health >= 70) score = 85; } }
                else if (type == "move") {
                    score = h["exploration"].num() * 2.2 + (h["ruin"].flag() ? 60 : 0) + noise(turn, unit["id"].integer(), a["tile"].integer()) * 5;
                    // Follow explored routes to the edge of known territory even when
                    // crossing already mapped land reveals nothing this turn.
                    if (h.contains("surveyProgress") && h["danger"].num() == 0 && h["incomingDamage"].num() == 0) {
                        const double progress = std::clamp(h["surveyProgress"].num(), -3.0, 3.0);
                        score += progress * 18 + std::min(8.0, h["exploration"].num()) * 3;
                    }
                    if (kind == "settler") {
                        const double progress = h["settleProgress"].num();
                        const double distance = h["settleDistance"].num(999);
                        // Route progress remains valuable on a long sea voyage;
                        // absolute distance must not make every move lose to rest.
                        score = h.contains("settleProgress") ?
                            (distance < 900 ? 45 + progress * 45 - std::min(distance, 30.0) * .6 : -100) :
                            90 - distance * 1.5;
                        if (progress <= 0 && h.contains("settleProgress")) score -= 70;
                        score += h["exploration"].num() * (h["settleExploring"].flag() ? 2.5 : 1) + h["settlement"].num() * .08;
                        score -= h["danger"].num() * 250 + h["rangedThreat"].num() * 100;
                    }
                    else if (kind == "envoy") score = h["envoyDistance"].num(999) < 900 ? 600 - h["envoyDistance"].num() * 10 + h["envoyProgress"].num() * 40 : -100;
                    else if (kind == "builder") {
                        const double distance = h["improveDistance"].num(999), progress = h["improveProgress"].num();
                        // Task continuity: while a reachable project is assigned, only route progress earns credit.
                        // A flat reward for any improvable destination made builders step toward a distant
                        // project and straight back to an improvable neighbour every turn (CivBench #81).
                        const bool tasked = distance < 900;
                        score = tasked ? (progress > 0 ? 45 + progress * 40 - std::min(distance, 30.0) * .6 : -100) : h["improvable"].flag() ? 130 : -100;
                        if (h.contains("improvementValue") && tasked && progress > 0) score = std::max(score, 190 + improvementValue * .9 + std::min(3.0, progress) * 15 - std::min(distance, 30.0) * .6);
                        score -= h["danger"].num() * 250 + h["rangedThreat"].num() * 100;
                    }
                    else if (kind == "great_person" || kind == "great_admiral") score = -1000;
                    else if (kind == "militaryengineer") score = h["improvable"].flag() ? 110 - h["danger"].num() * 220 : -100;
                    else if (h["assaultSupport"].flag()) score = h["specialtyDistance"].num(999) < 900 && h["specialtyProgress"].num() > 0 ?
                        205 + h["specialtyProgress"].num() * 25 - h["danger"].num() * 75 - h["incomingDamage"].num() * 1.5 : -160;
                    else if (h["specialty"].flag()) score = h["specialtyDistance"].num(999) < 900 && h["specialtyProgress"].num() > 0 ? 95 + h["specialtyProgress"].num()*30 - std::min(30.0,h["specialtyDistance"].num()) - h["danger"].num()*220 : -100;
                    else if (medical(kind)) score = h["patientDistance"].num(50) < 40 ? 100 - std::min(30.0, h["patientDistance"].num()) * 2.0 + h["patientProgress"].num() * 25 - h["danger"].num() * 220 - h["rangedThreat"].num() * 100 : -100;
                    else if (religious(kind)) score = h["religionDistance"].num(999) < 900 ? 55 + h["religionProgress"].num() * 38 - std::min(30.0, h["religionDistance"].num()) - h["danger"].num() * 180 : -100;
                    else if (kind == "scout") score -= h["danger"].num() * 35;
                    else { if (h["enemyDistance"].num() < 40) score += 70 - h["enemyDistance"].num() * 7 + cfg.aggression * 4; score += h["defenseBonus"].num() * (unit["hp"].num() < 65 ? 4 : 1.5); score -= h["rangedThreat"].num() * (unit["hp"].num() < 65 ? 22 : 7); if (unit["hp"].num() < 60) score -= 70; if (h["camp"].flag()) score += 60; }
                    if (!civilian(kind) && h["siegeDistance"].num(999) < 900 && !h["defenseDuty"].flag()) {
                        if (h["siegeProgress"].num() > 0) score += 60 + temperature * 55 + h["siegeProgress"].num() * 35;
                        else score -= 45;
                        if (h["siegeGain"].num() < 0) score -= 90;
                        else if (h["closeSiege"].flag()) score += 145;
                        else if (!unit["ranged"].flag()) score += h["siegeGain"].num() * 18;
                        if (h["firingPosition"].flag() && h["siegeProgress"].num() > 0) score += unit["siege"].flag() && h["siegeWalls"].num() > 0 ? 70 : 35;
                    }
                    if (!civilian(kind) && h["defenseDuty"].flag() && h["homeDefenseProgress"].num() > 0) score += 130 + h["homeDefenseProgress"].num() * 30;
                    if (!civilian(kind) && h["routeProgress"].num() > 0 && h["enemyDistance"].num(50) < 8) score += 25 + h["routeProgress"].num() * 18;
                    if (kind == "aircraftcarrier") score -= h["danger"].num() * 200 + h["incomingDamage"].num() * 3;
                    else if (unit["domain"].str() == "sea" && h["routeProgress"].num() > 0) score = std::max(score, 160 + h["routeProgress"].num() * 25 - h["incomingDamage"].num() * .5);
                    if (!h["captureCity"].isNull()) score = 430;
                    if (h["envoyPassage"].flag()) score = 500 - h["danger"].num() * 90 - h["rangedThreat"].num() * 35;
                }
            }
            if (h.contains("engineerPriority")) score = h["engineerPriority"].num();
            if (type == "produce") score -= h["placementLoss"].num() * 4 + h["siteRisk"].num() * .5;
            const double primaryScore = score;
            // Unified diplomatic intent and personality hints.
            if (type == "sendEnvoy" && !h["jointWar"].flag() && h.contains("peaceIntent") && !h["peaceIntent"].isNull()) score = h["peaceIntent"].flag() ? 320 : -100;
            if (h.contains("opinion") && !h["opinion"].isNull()) {
                const double opinion = h["opinion"].num();
                if (type == "alliance") score = opinion >= 40 && !war ? 60 + opinion * .3 : -100;
                else if (type == "openBorders") score = opinion >= 10 && !war ? 30 : -100;
                else if (type == "closeBorders") score = opinion <= -30 ? 45 : -100;
                else if (type == "endAlliance") score = opinion <= -20 ? 100 : -100;
            }
            if (type == "produce" && h.contains("unitPreference")) score += (h["unitPreference"].num(1) - 1) * 80;
            const double strategicScore = score;
            if (adjust) { if (h.contains("baseItem") && h["baseItem"].str() != a["item"].str()) { Json scoring = a; scoring["item"] = h["baseItem"]; score = adjust(obs, scoring, score); } else score = adjust(obs, a, score); if (!std::isfinite(score)) score = -1000; }
            const double driverScore = score;
            if (type == "produce") {
                const bool defender = h["military"].flag() && h["domain"].str() == "land" && !h["airOnly"].flag() && item != "scout";
                if (defender) score += 155 * h["recruitment"].num() - (h["siege"].flag() ? 45 * h["recruitment"].num() : 0) + h["fortressBonus"].num() * .18;
                else score -= 110 * h["recruitment"].num();
            }
            if ((type == "government" || type == "policies") && h["netBenefit"].num() <= 0) score = -100;
            // Survival takes precedence over leader-specific economic preferences.
            if (type == "produce" && h["defenseUrgency"].num() > 0) {
                const bool defender = h["military"].flag() && h["domain"].str() == "land" && item != "scout";
                if (defender) score += 430 * h["defenseUrgency"].num() + std::max(h["strength"].num(), h["ranged"].num()) * .7 - h["turns"].num() * 16 - (h["siege"].flag() ? 160 : 0);
                else score -= 650 * h["defenseUrgency"].num();
                if (defender && h["frontlineNeeded"].flag() && h["canCapture"].flag()) score += 110;
                if (defender && std::max(h["strength"].num(), h["ranged"].num()) < h["minDefenseStrength"].num() && std::any_of(group.second.begin(), group.second.end(), [&](const Json& choice) { return choice["hint"]["military"].flag() && choice["hint"]["domain"].str() == "land" && std::max(choice["hint"]["strength"].num(), choice["hint"]["ranged"].num()) >= h["minDefenseStrength"].num(); })) score -= 280;
            }
            if (a.contains("unit")) {
                const auto& unit = unitAt(a["unit"].integer());
                const bool assault = unit["canCapture"].flag() && unit["domain"].str() == "land" && !unit["ranged"].flag() && !unit["embarked"].flag();
                const double incoming = h["currentIncomingDamage"].num(), exposed = h["incomingDamage"].num();
                // A favorable engagement beats peacetime maintenance; walls alone do not forbid armor combat.
                if (assault && type == "attack" && effectiveDamage >= h["retaliation"].num() * 1.2 && h["retaliation"].num() < unit["hp"].num() * .5) score = std::max(score, 250 + effectiveDamage * .6 - h["retaliation"].num() * .3);
                if (assault && type == "move" && (h["localCombat"].flag() && h["routeProgress"].num() > 0 || h["defenseDuty"].flag() && h["homeDefenseProgress"].num() > 0)) score = std::max(score, 240 + std::min(80.0, std::max(h["routeProgress"].num(), h["homeDefenseProgress"].num()) * 25) - exposed * .6);
                // Formation is a bounded positioning preference; take a favorable ready attack first.
                if (type == "move" && !civilian(unit["type"].str()) && unit["domain"].str() != "air" && !favorableMelee && readyShotScore <= 0 && (h["localCombat"].flag() || h["flankingGain"].num() > 0) && exposed < unit["hp"].num() * .7)
                    score += std::clamp(h["flankingGain"].num() * 3 + h["supportGain"].num() * 2, -18.0, 24.0);
                // Survive visible ranged/city fire when no favorable counterattack is available.
                // Keep a viable foothold for a nearby ram or tower through modest city fire.
                const bool holdSiege = h["holdSiege"].flag() && !h["defenseDuty"].flag() && unit["hp"].num() >= 65 && incoming < unit["hp"].num() * .45;
                const bool emergencyRetreat = !holdSiege && (!h["homeTerritory"].flag() || unit["hp"].num() < 45 || incoming >= unit["hp"].num() * .9);
                if (assault && type == "move" && emergencyRetreat && incoming >= 10 && exposed < incoming * .65 && (!favorableMelee || incoming >= unit["hp"].num() * .9)) score = std::max(score, 350 + std::min(100.0, incoming - exposed));
                if (assault && type == "move" && exposed >= unit["hp"].num() * .9 && exposed > incoming && h["captureCity"].isNull()) score -= 220;
                if (!(holdSiege && type == "fortify") && (type == "fortify" || type == "trainVeteran" || type == "upgrade" || type == "buildFort") && incoming > (h["homeTerritory"].flag() && type == "fortify" ? 18 : 10)) score -= 220;
            }
            if (a.contains("unit") && readyShotScore > 0) {
                const auto& unit = unitAt(a["unit"].integer());
                const bool safeShot = type == "attack" && h["ranged"].flag() && h["retaliation"].num() == 0 && h["interception"].num() == 0 && effectiveDamage > (h["consumable"].flag() ? 12 : 0);
                const bool escape = type == "move" && unit["hp"].num() < 45 && (h["danger"].num() < currentDanger || h["incomingDamage"].num() < h["currentIncomingDamage"].num() * .65);
                if (safeShot) score = std::max(score, safeFireScore(a, hit));
                else if (!escape && type != "nuke" && type != "patrol") score = std::min(score, readyShotScore - 1);
            }
            const int actorId = a["unit"].integer(-1);
            const auto& op = assigned(actorId);
            if (!op.isNull() && !h["defenseDuty"].flag()) {
                const auto& actor = unitAt(actorId);
                const int target = op["tile"].integer(), here = positions[actorId], partner = actor["linkedUnit"].integer(-1);
                const bool support = actorId == op["support"].integer(-1), gathering = op["state"].str() == "gather";
                const bool stacked = positions.count(partner) && positions[partner] == here;
                const bool battery = actor["ranged"].flag(), gun = actor["siege"].flag();
                const double hp = actor["hp"].num(), incoming = h["currentIncomingDamage"].num(), exposed = h["incomingDamage"].num();
                if (support && escortOrder(a, op)) score = type == "move" ? 440 : 320;
                else if (type == "linkUnits" || support && stacked) score = -1000;
                else if (type == "attack" && !gathering) {
                    // Bombard the objective, suppress its defenders, then commit a surviving occupier.
                    if (a["targetCity"].integer(-1) == op["city"].integer()) {
                        if (gun && effectiveDamage > 0) score += 90;
                        if (h["occupationEligible"].flag() && h["retaliation"].num() < hp * .8) {
                            if (!h["siegeAid"].str().empty() || hit.walls <= 0) score += 95;
                        } else if (!battery && !hit.enter) score -= 220;
                    } else if (a.contains("targetUnit")) {
                        const double dealt = h["expectedDamage"].num(), retaliation = h["retaliation"].num();
                        const double left = a["health"].num(100) - allocatedDamage[a["targetUnit"].integer()];
                        // Suppress an interceptor before moving exposed guns. Avoid bad
                        // exchanges by the last occupier while a ranged ally can fire.
                        if (battery && !gun) score += 65;
                        if (dealt >= left && retaliation < hp * .6) score += 85;
                        if (!battery && retaliation >= hp * .7 && dealt < left) score -= 240;
                    }
                } else if (type == "move" && h["captureCity"].isNull() && !actor["embarked"].flag()) {
                    const int dest = a["tile"].integer(), distance = hexDistance(dest, target);
                    const double progress = support ? h["specialtyProgress"].num() : h["siegeProgress"].num();
                    const bool escape = incoming >= 10 && exposed < incoming * .65;
                    if (gathering) {
                        if (progress > 0 && exposed < hp * .6) score = std::max(score, 190 + progress * 30 - exposed);
                        else if (!escape && !h["localCombat"].flag()) score = std::min(score, -55.0);
                    } else if (!escape && !actor["garrisonThreat"].flag() && readyShotScore <= 0) {
                        // Earlier front-line orders have already reserved their new positions.
                        int gap = 100, front = 100, neighbours = 0, closest = 100, guns = 100;
                        const int center = op["center"].integer(here), core = hexDistance(center, target);
                        const int spread = hexDistance(center, dest), previous = hexDistance(here, center);
                        const int advance = hexDistance(here, target) - distance;
                        for (const auto& id : op["members"].array) {
                            const int other = id.integer();
                            if (other == actorId || !positions.count(other)) continue;
                            const auto& ally = unitAt(other);
                            const int apart = hexDistance(dest, positions[other]);
                            closest = std::min(closest, hexDistance(positions[other], target));
                            if (apart <= 2) ++neighbours;
                            if (ally["siege"].flag()) guns = std::min(guns, apart);
                            if (!ally["canCapture"].flag() || ally["ranged"].flag() || ally["embarked"].flag()) continue;
                            gap = std::min(gap, apart);
                            front = std::min(front, hexDistance(positions[other], target));
                        }
                        if (support || battery) {
                            if (gap <= 2 && progress > 0) score += 42;
                            if (front < 100 && distance < front && gap > 1) score -= 200;
                            if (support && distance == 1 && gap <= 1 && h["danger"].num() == 0) score += 130;
                            if (battery && h["firingPosition"].flag() && distance > 1 && gap <= 2) score += 100;
                            if (battery && distance == 1 && actor["range"].integer() > 1) score -= 180;
                            if (h["danger"].num() > 0 && (gap > 1 || support)) score -= 260;
                            if (exposed >= hp * .75 && exposed > incoming) score -= 300;
                        } else if (hp >= 55 && exposed < hp * .65) {
                            if (h["siegeGain"].num() > 0) score += 55 * h["siegeGain"].num();
                            if (progress > 0 && neighbours > 0) score += 35;
                        }
                        if (!support && op["members"].array.size() >= 3 && h["captureProgress"].num() <= 0) {
                            // Close the rear ranks first. Keep a mobile pair from running
                            // several turns ahead of both the main body and its guns.
                            if (previous >= 4 && spread < previous && exposed < hp * .45 && distance >= core && progress >= 0)
                                score += std::min(120, 35 * (previous - spread));
                            if (progress > 0 && neighbours && exposed < hp * .45)
                                score = std::max(score, 155 + std::min(4.0, progress) * 28 + std::min(3, neighbours) * 10 - exposed);
                            if (advance > 0 && distance + 3 < core && spread > 3 && (guns > 3 || neighbours < 2))
                                score = std::min(score, -60.0);
                            if (advance > 0 && exposed > 0 && !neighbours && (spread > 3 || battery))
                                score = std::min(score, -70.0);
                            if (advance > 0 && exposed >= hp * .75 && exposed > incoming)
                                score = std::min(score, -90.0);
                            if (!battery && neighbours >= 2 && guns <= 3 && distance <= 2 && hp >= 65 && exposed < hp * .55 &&
                                (advance > 0 || h["siegeGain"].num() > 0)) score += 65;
                        }
                        // A fast vanguard can scout ahead, but should not enter enemy fire alone.
                        if (neighbours == 0 && op["members"].array.size() >= 4 && distance + 2 < closest &&
                            distance < hexDistance(here, target) && h["captureProgress"].num() <= 0 && !h["closeSiege"].flag())
                            score -= (closest - distance - 2) * 85 + (exposed > 0 ? 180 : 0);
                    }
                } else if (type == "fortify" && gathering && hexDistance(here, op["rally"].integer()) <= 2) score = std::max(score, 75.0);
                else if (type == "fortify" && !gathering && incoming == 0 &&
                    hexDistance(here, target) + 3 <= hexDistance(op["center"].integer(here), target)) score = std::max(score, 115.0);
            }
            // City centers shield garrisons; preserve the defender and value real captures.
            if (a.contains("unit")) {
                const auto& actor = unitAt(a["unit"].integer());
                if (h["civilianCapture"].flag()) score = std::max(score, 340.0 - h["danger"].num() * 45);
                if (type == "move" && !h["captureCivilian"].str().empty()) score = std::max(score, 340.0 - h["danger"].num() * 65);
                if (actor["garrisonThreat"].flag() && type == "fortify") score = std::max(score, 205.0);
                if (actor["garrisonThreat"].flag() && (type == "move" || type == "separate") && h["captureCity"].isNull()) score -= 220;
                if ((actor["type"].str() == "settler" || actor["type"].str() == "builder") && type == "move" && currentDanger > 0 && h["danger"].num() < currentDanger) score = std::max(score, 420.0 - h["danger"].num() * 180 - h["rangedThreat"].num() * 80);
            }
            if (type == "move" && h["carrierAwaitingAircraft"].flag() && h["incomingDamage"].num() <= 0) score -= 400;
            if (type == "move" && h["fleetProgress"].num() > 0 && h["fleetDistance"].num() >= 3 && readyShotScore <= 0 && h["incomingDamage"].num() < unitAt(a["unit"].integer())["hp"].num() * .6) score += std::min(120.0, 60.0 + h["fleetProgress"].num() * 15);
            if (type == "move" && h["airDefenseDuty"].flag() && h["homeDefenseProgress"].num() > 0) score = std::max(score, 260 + h["homeDefenseProgress"].num() * 20 - h["danger"].num() * 40);
            if (type == "move" && h["captureProgress"].num() > 0 && !h["defenseDuty"].flag()) score = std::max(score, 270 + h["captureProgress"].num() * 30 - h["danger"].num() * 45);
            if (type == "produce" && captureNeeded && h["defenseUrgency"].num() == 0) {
                const bool capturer = h["canCapture"].flag() && h["domain"].str() == "land" && item != "scout";
                if (capturer) score += 650 + h["strength"].num() * .7 - h["turns"].num() * 12;
                else score -= 650;
            }
            // Prefer connected approaches and pull isolated casualties back toward supply.
            if (type == "move" && h["supplyChange"].num() != 0) {
                const bool wounded = unitAt(a["unit"].integer())["hp"].num(100) < 60;
                score += h["supplyChange"].num() * (wounded ? 48 : 9);
            }
            if (type == "attack" && a.contains("targetUnit") && h["ranged"].flag() && h["interception"].num() <= 0 &&
                (!unitAt(a["unit"].integer())["siege"].flag() || op.isNull() || h["defenseDuty"].flag())) score += defenseFire(a);
            if (type == "move" && h["landingCapturer"].flag() && h["siegeProgress"].num() > 0) score = std::max(score, 500 + h["siegeProgress"].num() * 30);
            if (type == "move" && h["trafficYield"].flag()) score = 650 + (h["yieldWater"].flag() ? 35 : 0) - h["danger"].num() * 10;
            if (h["quietHomeGuard"].flag()) {
                const double incoming = h["currentIncomingDamage"].num();
                if (type == "fortify" && incoming == 0) score = std::max(score, 110.0);
                // Wait at a safe post or for a blocked route. Tactical escapes and traffic clearances still take precedence.
                if (type == "move" && h["homeDefenseProgress"].num() <= 0 &&
                    !h["trafficYield"].flag() && h["captureCity"].isNull() && h["captureCivilian"].str().empty() &&
                    (incoming <= 0 || h["incomingDamage"].num() >= incoming)) score = std::min(score, -100.0);
            }
            if (type == "move" && vacantPosts.count(a["tile"].integer())) {
                const auto& guard = unitAt(a["unit"].integer());
                if (guard["domain"].str() == "land" && !civilian(baseKind(guard)) && guard["strength"].num() > 0)
                    score = std::max(score, 395.0);
            }
            if (type == "fortify" && occupationGuards.count(a["unit"].integer())) score = std::max(score, 175.0);
            if (type == "swap" && h["guardRelief"].flag()) score = 850;
            if (h.contains("frontRole")) {
                const bool guard = h["frontRole"].str() == "guard";
                const double exposed = h["incomingDamage"].num(), incoming = h["currentIncomingDamage"].num();
                if (type == "fortify" && h["atPost"].flag() && incoming == 0) score = std::max(score, 140.0);
                if (type == "move" && !h["trafficYield"].flag()) {
                    const bool escape = incoming > 0 && exposed < incoming * .65;
                    const double gain = h["frontGain"].num();
                    if (guard && h["atPost"].flag()) score = 530;
                    else if (gain > 0 && exposed < unitAt(a["unit"].integer())["hp"].num() * .55 && readyShotScore <= 0)
                        score = 220 + std::min(6.0, gain) * 14 + h["defenseBonus"].num() - exposed;
                    else if (!escape) score = std::min(score, -100.0);
                }
            }
            if (type == "fortify" && unitAt(a["unit"].integer())["hp"].num() >= unitAt(a["unit"].integer())["maxHp"].num(100) && unitAt(a["unit"].integer())["fortified"].flag()) score = -100;
            // A treasury pays several future payrolls; same-response queues reserve their running costs.
            // Missing researched supplies override saturated ordinary improvement quotas.
            if (type == "produce" && item == "builder" && h["resourceWorkerTarget"].integer() > 0 && h["resourceDistance"].num(999) < 900 && h["defenseUrgency"].num() == 0 && !h["captureNeeded"].flag() && supplyWorkers < h["resourceWorkerTarget"].integer() && !std::any_of(group.second.begin(), group.second.end(), [](const Json& choice) { const auto item = choice["item"].str(); return choice["type"].str() == "produce" && (item == "satellite" || item == "moon" || item == "colony"); })) score = std::max(score, 650.0 - std::min(40.0, h["resourceDistance"].num()) * 2 - h["turns"].num() * 2);
            // One reachable economic worker can recover food or a missing amenity type.
            if (type == "produce" && item == "builder" && supplyWorkers < h["economicWorkerTarget"].integer() && h["economicDistance"].num(999) < 900 && h["defenseUrgency"].num() == 0 && !h["captureNeeded"].flag() && !std::any_of(group.second.begin(), group.second.end(), [](const Json& choice) { const auto item = choice["item"].str(); return choice["type"].str() == "produce" && (item == "satellite" || item == "moon" || item == "colony"); })) score = std::max(score, (h["economicFoodNeed"].flag() ? 650.0 : 460.0) - std::min(40.0, h["economicDistance"].num()) * 2 - h["turns"].num() * 2);
            // Preserve revealed fuel and ore after leader and tactical preferences.
            if (type == "produce" && h["strategicDeposit"].flag()) score -= 800;
            if (a.contains("unit") && unitAt(a["unit"].integer())["type"].str() == "builder" && h["strategicResource"].flag()) {
                if (type == "improve" || type == "repair" || type == "chop" || type == "clearMarsh" || type == "plantForest") score += 180;
                if (type == "move" && h["strategicProgress"].num() > 0) score += 280;
            }
            if (type == "move" && a.contains("unit")) {
                const auto& actor = unitAt(a["unit"].integer());
                const double weather = h["currentHazardDamage"].num();
                if (civilian(actor["type"].str()) && weather > 0 && weather >= actor["hp"].num() * .5 && h["hazardDamage"].num() < weather * .5 && h["danger"].num() == 0 && h["incomingDamage"].num() <= h["currentIncomingDamage"].num() && h["incomingDamage"].num() < actor["hp"].num())
                    score = std::max(score, 430 + std::min(60.0, weather - h["hazardDamage"].num()) - h["rangedThreat"].num() * 80);
            }
            // Weather exposure can make repairing in place fatal even when the repair is valuable.
            if (a.contains("unit") && (type == "improve" || type == "repair" || type == "chop" || type == "clearMarsh" || type == "plantForest" || type == "buildFort" || type == "buildRoad" || type == "buildDepot" || type == "buildRailroad")) {
                const double weather = h["currentHazardDamage"].num();
                score -= weather * 6;
                if (weather >= unitAt(a["unit"].integer())["hp"].num() && weather > 0) score = -1000;
            }
            if (type == "move") score -= h["hazardDamage"].num() * 5;
            if (type == "move" && a.contains("unit") && h["captureCity"].isNull() && !h["trafficYield"].flag() && !h["envoyPassage"].flag()) {
                const auto& actor = unitAt(a["unit"].integer());
                const std::string mk = baseKind(actor), mkey = std::to_string(actor["id"].integer());
                if (obs["memory"]["lastTiles"][mkey].integer(-1) == a["tile"].integer()) score -= 24;
                for (const auto& visit : obs["memory"]["visits"][mkey].array) if (visit.integer(-1) == a["tile"].integer()) score -= mk == "envoy" ? 12 : 22;
            }
            // Keep a safe passage out of the capital available to visible envoys.
            if (type == "move" && h["envoyPassage"].flag() && h["danger"].num() == 0 &&
                h["incomingDamage"].num() == 0 && h["hazardDamage"].num() == 0)
                score = std::max(score, 500.0);
            const double tacticalScore = score;
            if ((type == "produce" || type == "upgrade" || type == "purchase" || type == "recruitFaith") && finance.contains("projectedUpkeep")) {
                const double delta = type == "produce" ? h["upkeep"].num() - cityUpkeep[a["city"].integer()] : type == "purchase" || type == "recruitFaith" ? h["upkeep"].num() : h["upkeepDelta"].num();
                const double bill = std::max(0.0, projectedUpkeep + delta), deficit = std::max(0.0, bill - grossGold);
                const bool emergency = type == "produce" && h["military"].flag() && h["domain"].str() == "land" && !h["airOnly"].flag() && h["defenseUrgency"].num() > 0;
                // Legacy debt must not block affordable defense after income recovers.
                // Temporary incoming compensation cannot fund this narrow exception.
                const bool debtDefense = emergency && h["defenseUrgency"].num() >= 2 && !h["siege"].flag() && bill <= domesticGold - std::max(5.0, domesticGold * .2);
                if (delta > 0 && (arrears > .01 && !debtDefense || deficit > 0 && goldBudget < bill * 3 + deficit * (emergency ? 2 : 8))) score = -1000;
                // Reserve admission remains strict; funded missions keep a bounded cost penalty.
                else if (delta > 0 && deficit > 0) score -= std::min(emergency ? 80.0 : 180.0, delta * 10);
                if (type == "produce" && (arrears > .01 || grossGold < projectedUpkeep && goldBudget < projectedUpkeep * 5)) {
                    if (item == "commercial" || item == "market" || item == "bank" || item == "exchange" || item == "harbor") score += 220;
                }
            }
            if (type == "purchase" && arrears > .01 || type == "war" && (arrears > .01 || grossGold < projectedUpkeep && goldBudget < projectedUpkeep * 5)) score = -1000;
            if ((type == "produce" || type == "upgrade" || type == "purchase" || type == "buildRailroad") && h["stockCost"].num() > 0) {
                const std::string res = h["stockResource"].str();
                const double availAfter = h["stockAvailable"].num() - stockSpent[res], cost = h["stockCost"].num();
                if (availAfter < cost) { veto("strategic_stock"); score = -1000; }
                else {
                    // Spend near stockpile cap so abundant iron/horses/oil convert into stronger forces.
                    if (strategicStock["stock"][res].num() >= stockCap * .85 && (type == "produce" || type == "upgrade")) score += 28;
                    // A newly fielded modern unit also needs recurring stock.
                    // A short reserve is a strategic penalty, not an absolute ban on emergency defense.
                    const double supplyGap = std::max(0.0, h["stockUpkeep"].num() - strategicStock["net"][res].num());
                    const bool emergencySupply = h["defenseUrgency"].num() > 0 || h["danger"].flag() || h["defenseDuty"].flag();
                    if (h["stockUpkeep"].num() > 0 && 6 * supplyGap > availAfter - cost)
                        score -= std::min(emergencySupply ? 35.0 : 120.0, (6 * supplyGap - (availAfter - cost)) * 8);
                    // Non-urgent upgrade/purchase leaves a reserve for city recruitment queues when stock is tight.
                    if ((type == "upgrade" || type == "purchase") && availAfter - cost < cost && !h["danger"].flag() && !h["defenseDuty"].flag() && h["defenseUrgency"].num() <= 0) score -= 22;
                }
            }
            if (traceGroup) {
                if (score <= -1000) veto("finance_or_safety");
                candidates.array.push_back(Json::obj({{"action", traceAction(a)}, {"score", score}, {"components", Json::obj({{"primary", primaryScore}, {"strategy", strategicScore-primaryScore}, {"driver", driverScore-strategicScore}, {"tactical", tacticalScore-driverScore}, {"finance", score-tacticalScore}})}}));
                std::stable_sort(candidates.array.begin(), candidates.array.end(), [](const Json& a, const Json& b) { return a["score"].num() > b["score"].num(); });
                if (candidates.array.size() > 3) candidates.array.pop_back();
            }
            if (!std::isfinite(score)) score = -1000;
            if (type == "attack" && score > 0) score += std::clamp(h["cityStateQuest"].num(), 0.0, 45.0);
            if (score > bestScore) { bestScore = score; best = a; }
        }
        if (!best.isNull() && bestScore > -30) {
            if ((best["type"].str() == "produce" || best["type"].str() == "upgrade" || best["type"].str() == "purchase" || best["type"].str() == "buildRailroad") && best["hint"]["stockCost"].num() > 0) stockSpent[best["hint"]["stockResource"].str()] += best["hint"]["stockCost"].num() - (best["type"].str() == "produce" ? best["hint"]["stockHeld"].num() : 0.0);
            if (best["type"].str() == "produce" && best["hint"]["stockPrevHeld"].num() > 0) stockSpent[best["hint"]["stockPrevResource"].str()] -= best["hint"]["stockPrevHeld"].num();
            if (best["type"].str() == "produce") { const int city = best["city"].integer(); projectedUpkeep += best["hint"]["upkeep"].num() - cityUpkeep[city]; cityUpkeep[city] = best["hint"]["upkeep"].num(); supplyWorkers += (best["item"].str() == "builder") - (supplyCommitments[city] == "builder"); supplyCommitments[city] = best["item"].str(); }
            if (best["type"].str() == "upgrade") projectedUpkeep += std::max(0.0, best["hint"]["upkeepDelta"].num());
            // Replacing an existing queue removes its old national commitment first.
            if (best["type"].str() == "produce") {
                const auto& city = cityAt(best["city"].integer());
                const auto previous = city["productionBaseItem"].str(city["production"]["item"].str());
                if (!previous.empty()) {
                    counts[previous]--;
                    if (city["productionMilitary"].flag()) military--;
                    if (city["productionCapture"].flag()) captureUnits--;
                    if (city["productionDomain"].str() == "land") { if (city["productionMilitary"].flag()) landMilitary--; if (city["productionCapture"].flag()) landCaptureUnits--; }
                    if (city["productionSiege"].flag()) siegeUnits--;
                    if (reserveRole(previous, city["productionDomain"].str(), city["productionSiege"].flag(), city["productionMilitary"].flag())) reserveDefenders--;
                    if (medical(previous)) medicalCount--;
                    if (previous == "spaceport") spaceCommitments--;
                    if (spaceMilestone(previous)) {
                        --spaceProjects;
                        if (best["hint"]["emergency"].flag() && best["hint"]["military"].flag())
                            releasedProjects.insert(best["city"].integer());
                    }
                }
            }
            const bool militaryProduction = best["type"].str() == "produce" && best["hint"]["military"].flag();
            const double bestDamage = best["hint"]["expectedDamage"].num(27);
            const Json& selected = best;
            const auto bestCountItem = selected["hint"]["baseItem"].str(selected["item"].str());
            if (best.contains("unit") && best["type"].str() == "move" && best["hint"]["siegeCity"].integer(-1) >= 0 && !best["hint"]["defenseDuty"].flag()) objectives[std::to_string(best["unit"].integer())] = Json::obj({{"city", best["hint"]["siegeCity"]}, {"until", turn + 3}});
            const bool captureProduction = militaryProduction && best["hint"]["canCapture"].flag(), siegeProduction = militaryProduction && best["hint"]["siege"].flag();
            if (siegeProduction && best["hint"]["domain"].str() == "land") ++fieldGuns;
            if (militaryProduction && reserveRole(bestCountItem, best["hint"]["domain"].str(), siegeProduction, true)) { reserveDefenders++; reserveAdmissions++; }
            if (best["type"].str() == "produce" && best["item"].str() == "airport" && best["hint"]["airTargets"].num() > 0) forwardAirports++;
            if (captureProduction && best["hint"]["domain"].str() == "land") for (const auto& id : best["hint"]["captureTargets"].array) captureRecruitments.insert(id.integer());
            if (best["type"].str() == "attack" && best.contains("targetCity")) {
                const auto hit = cityHit(best);
                const int target = best["targetCity"].integer();
                allocatedWallDamage[target] += hit.wall;
                allocatedCityDamage[target] += hit.body;
                if (hit.capture) reservedCaptures.insert(target);
            }
            if (best["type"].str() == "move" && !best["hint"]["captureCity"].isNull()) reservedCaptures.insert(best["hint"]["captureCity"].integer());
            if (best["type"].str() == "produce" && medical(best["item"].str())) medicalCount++;
            if (best["type"].str() == "nuke") { if (best.contains("item") && best["item"].str() == "hydrogenbomb") fusionBudget--; else nuclearBudget--; for (const auto& cell : best["hint"]["footprint"].array) reservedNuclearCells.insert(cell.integer()); }
            if (best["type"].str() == "heal") assignedPatients.insert(best["targetUnit"].integer());
            if (best.contains("unit") && unitAt(best["unit"].integer())["type"].str() == "builder" && (best["type"].str() == "improve" || best["type"].str() == "repair" || best["type"].str() == "chop" || best["type"].str() == "move" && best["hint"]["improveProgress"].num() > 0) && !best["hint"]["resourceType"].str().empty()) reservedResourceTypes.insert(best["hint"]["resourceType"].str());
            if (captureProduction) captureUnits++; if (militaryProduction && best["hint"]["domain"].str() == "land") { landMilitary++; if (captureProduction) landCaptureUnits++; } if (siegeProduction) siegeUnits++;
            // Purchases reserve all resulting roles before later cities are evaluated.
            if (best["type"].str() == "purchase" && best["hint"]["unit"].flag()) {
                const auto& h = best["hint"]; counts[bestCountItem]++; projectedUpkeep += h["upkeep"].num();
                if (h["military"].flag()) { military++; readyMilitary++; }
                if (h["canCapture"].flag()) captureUnits++;
                if (h["domain"].str() == "land") { if (h["military"].flag()) landMilitary++; if (h["canCapture"].flag()) landCaptureUnits++; }
                if (h["siege"].flag()) siegeUnits++;
                if (reserveRole(bestCountItem, h["domain"].str(), h["siege"].flag(), h["military"].flag())) reserveDefenders++;
                if (medical(bestCountItem)) medicalCount++;
                if (bestCountItem == "builder") supplyWorkers++;
            }
            best["priority"] = urgencyFor(best);
            const std::string bestType = best["type"].str();
            const double spentGold = best["hint"]["goldCost"].num();
            if (bestType == "sendEnvoy") goldBudget -= best["hint"]["goldCost"].num(10);
            else if (bestType == "donateDisasterRelief" || bestType == "governCity" || bestType == "buildDepot" || bestType == "buildRailroad" || bestType == "buildTunnel") goldBudget -= spentGold;
            else if (bestType == "voteAid" && best["choice"].str() == "aid") goldBudget -= 30;
            else if (bestType == "recruitSpy" || bestType == "levyCityState" || bestType == "government" || bestType == "policies" || bestType == "upgrade" || bestType == "purchase" || bestType == "buildFort" || bestType == "delegation" || bestType == "embassy" || bestType == "tradeDeal") goldBudget -= spentGold;
            if (bestType == "spread") spreadCities.insert(best["targetCity"].integer());
            if (bestType == "buildFort") ++reservedForts;
            if (bestType == "attack" && best["hint"]["civilianCapture"].flag()) {
                const int id = best["targetUnit"].integer();
                capturedUnits.insert(id);
                const auto& target = entity(obs["enemies"], id);
                if (target.contains("tile")) deploymentTiles.insert(target["tile"].integer());
            }
            if ((bestType == "move" || bestType == "jump") && best["hint"].contains("captureUnit"))
                capturedUnits.insert(best["hint"]["captureUnit"].integer());
            if (best["hint"].contains("deploymentTile"))
                deploymentTiles.insert(best["hint"]["deploymentTile"].integer());
            if (bestType == "war") declaredWars.insert(best["player"].integer());
            if ((bestType == "attack" || bestType == "cityAttack") && best.contains("targetUnit")) {
                // Plan later orders against the possible high roll, including the
                // extra wound penalty after an earlier hit. Keep scoring on the mean.
                const int target = best["targetUnit"].integer();
                int& damage = possibleDamage[target];
                const double wounds = std::ceil(damage / 20.0);
                damage += std::clamp(int(std::round(bestDamage * 1.1 * std::exp(wounds / 27.0))), 1, 90);
                if (bestType == "attack" && !best["hint"]["ranged"].flag() && damage >= best["health"].num(100)) {
                    const auto& enemy = entity(obs["enemies"], target);
                    if (enemy.contains("tile")) deploymentTiles.insert(enemy["tile"].integer());
                }
            }
            best.object.erase("hint"); if (bestType != "sendEnvoy") best.object.erase("enemy"); best.object.erase("health"); best.object.erase("distance");
            orders.array.push_back(best);
            if (best.contains("unit")) orderedUnits.insert(best["unit"].integer());
            if (bestType == "trade") {
                routeBudget--;
                reservedRoutes.insert({best["city"].integer(), best["targetCity"].integer()});
            }
            if (bestType == "plunderTrade") reservedRaids.insert(best["route"].integer());
            if (bestType == "produce" && best["item"].str() == "trader") traderBudget--;
            if (bestType == "peace") peaceful.insert(best["player"].integer());
            if ((bestType == "attack" || bestType == "cityAttack") && best.contains("targetUnit")) allocatedDamage[best["targetUnit"].integer()] += bestDamage;
            // Both link members are reserved; any order for one member of a stacked formation spends the pair.
            if (bestType == "linkUnits" || bestType == "mergeCorps") orderedUnits.insert(best["targetUnit"].integer());
            if (bestType == "swap") {
                const int id = best["unit"].integer(), relief = best["targetUnit"].integer();
                orderedUnits.insert(relief);
                if (isRealtime) { realtimeReservedTiles.insert(positions[id]); realtimeReservedTiles.insert(positions[relief]); }
                std::swap(positions[id], positions[relief]);
            }
            if (bestType == "move" && escortOrder(best, assigned(best["unit"].integer()))) orderedUnits.insert(unitAt(best["unit"].integer())["linkedUnit"].integer());
            if (best.contains("unit") && bestType != "move" && bestType != "jump" && bestType != "rebase") { const int id = best["unit"].integer(), partner = unitAt(id)["linkedUnit"].integer(-1); if (partner >= 0 && positions.count(partner) && positions[partner] == positions[id]) orderedUnits.insert(partner); }
            if (bestType == "rebase") {
                const int id = best["unit"].integer(); const auto& ru = unitAt(id);
                if (!isRealtime) { if (!ru["carrierId"].isNull()) carrierUsed[ru["carrierId"].integer()]--; else airportUsed[positions[id]]--; }
                if (best.contains("carrier")) carrierUsed[best["carrier"].integer()]++; else airportUsed[best["tile"].integer()]++;
            }
            if (bestType == "move" || bestType == "jump") movedTo.insert(best["tile"].integer());
            if (bestType == "move" || bestType == "jump" || bestType == "rebase") { const int id = best["unit"].integer(), partner = unitAt(id)["linkedUnit"].integer(-1), destTile = best["tile"].integer(); if (isRealtime) { realtimeReservedTiles.insert(positions[id]); realtimeReservedTiles.insert(destTile); } if (positions.count(partner) && positions[partner] == positions[id]) { positions[partner] = destTile; orderedUnits.insert(partner); } positions[id] = destTile; }
            if (bestType == "found") { reservedCities.push_back(positions[best["unit"].integer()]); positions.erase(best["unit"].integer()); }
            if (bestType == "produce" && best.contains("tile")) reservedDistricts.insert(best["tile"].integer());
            if (bestType == "religion") faithBudget = std::max(0.0, faithBudget - 120);
            if (bestType == "recruitFaith") { faithRecruitments++; const auto it = std::find_if(group.second.begin(), group.second.end(), [&](const Json& a) { return a["type"].str() == "recruitFaith" && a["item"].str() == best["item"].str(); }); if (it != group.second.end()) faithBudget -= (*it)["hint"]["faithCost"].num(); counts[best["item"].str()]++; }
            if (best["type"].str() == "produce") { counts[bestCountItem]++; if (militaryProduction) military++; }
            if (best["type"].str() == "produce" && best["item"].str() == "spaceport") spaceCommitments++;
            if (best["type"].str() == "produce" && spaceMilestone(best["item"].str())) spaceProjects++;
        }
        if (traceGroup) {
            traceGroups.array.push_back(Json::obj({{"group", group.first}, {"urgency", rankedGroup.first}, {"selected", bestScore > -30 ? traceAction(best) : Json()}, {"selectedScore", bestScore}, {"top", candidates}, {"vetoes", vetoes}, {"candidateCount", static_cast<int>(group.second.size())}, {"budgetBefore", Json::obj({{"gold", goldBefore}, {"upkeep", upkeepBefore}})}, {"budgetAfter", Json::obj({{"gold", goldBudget}, {"upkeep", projectedUpkeep}})}}));
            if (unitGroup) tracedUnits++;
        } else if (tracing) omittedGroups++;
    }
    Json lastTiles = Json::obj(), visits = Json::obj(); int tracked = 0;
    std::vector<const Json*> trackedUnits; for (const auto& unit : obs["units"].array) trackedUnits.push_back(&unit);
    std::stable_sort(trackedUnits.begin(), trackedUnits.end(), [&](const Json* a, const Json* b) { const int ar = (*a)["type"].str() == "envoy" ? 2 : orderedUnits.count((*a)["id"].integer()), br = (*b)["type"].str() == "envoy" ? 2 : orderedUnits.count((*b)["id"].integer()); return ar > br; });
    for (const auto* value : trackedUnits) { if (tracked++ >= 128) break; const auto& unit = *value; const auto key = std::to_string(unit["id"].integer()); lastTiles[key] = unit["tile"]; Json history = obs["memory"]["visits"][key]; if (history.type != Json::Array) history = Json::arr(); if (history.array.empty() || history.array.back().integer() != unit["tile"].integer()) history.array.push_back(unit["tile"]); while (history.array.size() > 6) history.array.erase(history.array.begin()); visits[key] = history; }
    Json memory = Json::obj({{"lastTiles", lastTiles}, {"visits", visits}, {"turn", turn}, {"goal", plan["goal"]}});
    { Json bounded = Json::obj(); for (const auto* unit : trackedUnits) { if (bounded.object.size() >= 128) break; const auto key = std::to_string((*unit)["id"].integer()); if (objectives.contains(key)) bounded[key] = objectives[key]; else if (obs["memory"]["objectives"][key]["until"].integer(-1) >= turn) bounded[key] = obs["memory"]["objectives"][key]; } memory["objectives"] = bounded; }
    Json result = Json::obj({{"orders", orders}, {"memory", memory}});
    if (tracing) result["diagnostics"] = Json::obj({{"version", 1}, {"turn", turn}, {"player", player["id"]}, {"goal", plan["goal"]}, {"groups", traceGroups}, {"omittedGroups", omittedGroups}});
    return result;
}
inline int run(const Strategy& cfg, ScoreAdjustment adjustment = {}) {
    const char* streamEnv = std::getenv("CIV_DRIVER_STREAM");
    if (streamEnv && *streamEnv && std::string(streamEnv) != "0") {
        std::string line;
        while (std::getline(std::cin, line)) {
            try { std::cout << decide(Json::parse(line), cfg, adjustment).dump() << '\n' << std::flush; }
            catch (const std::exception& e) { std::cerr << e.what() << '\n'; return 1; }
        }
        return 0;
    }
    try { std::string input((std::istreambuf_iterator<char>(std::cin)), std::istreambuf_iterator<char>()); Json observation = Json::parse(input); std::cout << decide(observation, cfg, adjustment).dump() << '\n'; return 0; }
    catch (const std::exception& e) { std::cerr << e.what() << '\n'; std::cout << "{\"orders\":[],\"memory\":null}\n"; return 1; }
}
} // namespace civ
