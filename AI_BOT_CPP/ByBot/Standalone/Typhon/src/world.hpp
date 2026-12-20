// ============================================================================
//  TYPHON  -  world.hpp
//  Turns one observation into a compact world model: hex geometry, tiles,
//  own/foreign units and cities, rivals, the legal-action index and distance
//  fields used by every planner.
//  Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh
// ============================================================================
#pragma once
#include "json.hpp"
#include <array>
#include <functional>
#include <map>
#include <queue>
#include <set>
#include <unordered_map>
#include <unordered_set>

namespace typhon {

constexpr int NOBODY = -1000;      // tile without an owner
constexpr int BARBARIAN = -1;      // engine id of the barbarian faction
constexpr int FAR = 9999;          // "unreachable" in distance fields

struct Tile {
    int id = -1, q = 0, r = 0, col = 0, row = 0;
    std::string_view terrain, feature, resource, improvement, district;
    bool known = false, visible = false, water = false, ocean = false, mountain = false;
    bool hill = false, river = false, pillaged = false, ruin = false, village = false, camp = false;
    bool wonder = false, road = false, fort = false;
    int owner = NOBODY;        // owning player, NOBODY when unclaimed
    int cityId = -1;           // city centre standing here
    int territoryCity = -1;    // city that works this plot
    int cityState = 0;         // non-zero inside a city-state's land
    float food = 0, prod = 0, gold = 0, sci = 0, cul = 0, faith = 0;
    float worth() const { return food * 2.0f + prod * 1.5f + gold * 0.5f + sci * 1.4f + cul * 1.1f + faith * 0.5f; }
};

struct Unit {
    int id = -1, tile = -1, linked = -1, charges = 0, level = 0, range = 1, moves = 0, allowance = 2;
    double hp = 100, maxHp = 100, strength = 0;
    std::string_view type, base, domain;
    bool civilian = false, ranged = false, siege = false, canCapture = false, acted = false;
    bool fortified = false, embarked = false, greatPerson = false, sheltered = false, garrisonThreat = false;
    bool air = false, sea = false, cavalry = false, support = false;
    J raw;
    double health() const { return maxHp > 0 ? hp / maxHp : 1; }
    bool fighter() const { return !civilian && !air; }
};

struct Foe {                 // a visible foreign unit
    int id = -1, tile = -1, owner = NOBODY;
    double hp = 100, strength = 0;
    std::string_view type;
    bool civilian = false, ranged = false, siege = false, canCapture = false, sea = false, air = false, hostile = false;
    int reach = 2;           // tiles it can project force over next turn
};

struct City {
    int id = -1, tile = -1, pop = 1;
    double hp = 200, walls = 0, loyalty = 100, food = 0, prodYield = 0, goldYield = 0, sciYield = 0, culYield = 0, netFood = 0;
    double housing = 0, amenities = 0;
    bool capital = false, idle = true, underSiege = false, occupied = false, capturePending = false;
    bool stalled = false;      // the current order is fully paid for but cannot complete (obsolete unit, no room)
    std::string_view producing, name;
    std::vector<std::string_view> buildings, districts;
    J raw;
    bool hasBuilding(std::string_view k) const { return std::find(buildings.begin(), buildings.end(), k) != buildings.end(); }
    bool hasDistrict(std::string_view k) const { return std::find(districts.begin(), districts.end(), k) != districts.end(); }
};

struct ForeignCity {         // a foreign city we know about (remembered or in sight)
    int id = -1, tile = -1, owner = NOBODY, pop = 0, wallLevel = 0;
    double hp = 200, walls = 0, wallMax = 0;
    bool capital = false, visible = false, cityState = false, freeCity = false;
};

struct Rival {
    int id = -1;
    bool alive = true, war = false, allied = false, friendly = false, openBorders = false;
    double score = 0, grievances = 0;
    int since = 0, era = 0, cities = 0, capitalsOwned = 1;
    int spaceStage = 0, spaceTotal = 4;
    double tourism = 0, tourismTarget = 1, diploPoints = 0;
    J raw, relation;
};

// Everything the planners need to know about one legal action.
struct Act {
    J a, h;                         // the action and its hint block
    std::string_view type, item;
    int unit = -1, city = -1, tile = -1, targetUnit = -1, targetCity = -1, player = -1;
};

inline bool anyOf(std::string_view value, std::initializer_list<std::string_view> list) {
    for (const auto& item : list) if (item == value) return true;
    return false;
}
inline bool isCivilianType(std::string_view t) {
    return anyOf(t, {"settler", "builder", "trader", "envoy", "missionary", "apostle", "inquisitor", "guru", "herbalist", "surgeon",
        "fieldmedic", "ambulance", "batteringram", "siegetower", "militaryengineer", "balloon", "observationdrone", "archaeologist",
        "naturalist", "rockband", "journalist", "great_person", "great_admiral"});
}
inline bool isSupportType(std::string_view t) { return anyOf(t, {"batteringram", "siegetower", "balloon", "observationdrone"}); }
inline bool isMedicType(std::string_view t) { return anyOf(t, {"herbalist", "surgeon", "fieldmedic", "ambulance"}); }
inline bool isReligiousType(std::string_view t) { return anyOf(t, {"missionary", "apostle", "inquisitor", "guru"}); }
inline bool isReconType(std::string_view t) { return anyOf(t, {"scout", "skirmisher", "ranger", "specops"}); }
inline bool isCavalryType(std::string_view t) {
    return anyOf(t, {"horseman", "heavychariot", "knight", "courser", "cuirassier", "cavalry", "tank", "mechanized", "modernarmor",
        "helicopter", "camelrider", "han_cavalry", "xuanjia_knight", "hetairoi", "scythed_chariot", "maryannu_chariot",
        "maurya_war_elephant", "mamluk_knight", "keshig", "mandekalu_cavalry"});
}
// Foreign units arrive without role flags; these lists cover the shooting types.
inline int foreignRange(std::string_view t) {
    if (anyOf(t, {"slinger", "skirmisher", "ranger"})) return 1;
    if (anyOf(t, {"archer", "crossbow", "catapult", "trebuchet", "bombard", "machinegun", "quadrireme", "privateer", "specops",
        "qin_crossbow", "hwacha", "keshig", "maryannu_chariot", "persian_immortal", "submarine"})) return 2;
    if (anyOf(t, {"cannon", "frigate", "giantdeathrobot", "nuclearsubmarine"})) return 3;
    if (anyOf(t, {"artillery", "rocketartillery", "antiair"})) return 4;
    if (anyOf(t, {"battleship"})) return 5;
    if (anyOf(t, {"missilecruiser", "sam", "fighter"})) return 6;
    if (anyOf(t, {"bomber", "drone"})) return 8;
    if (anyOf(t, {"swarmdrone"})) return 10;
    if (anyOf(t, {"jetfighter", "stealthfighter"})) return 12;
    if (anyOf(t, {"stealthbomber"})) return 16;
    return 0;
}
inline bool isSiegeType(std::string_view t) {
    return anyOf(t, {"catapult", "trebuchet", "bombard", "artillery", "rocketartillery", "bomber", "stealthbomber", "drone", "swarmdrone"});
}
inline bool isSeaType(std::string_view t) {
    return anyOf(t, {"galley", "quadrireme", "caravel", "privateer", "frigate", "ironclad", "destroyer", "battleship", "submarine",
        "nuclearsubmarine", "missilecruiser", "assaultship", "aircraftcarrier", "athenian_trireme", "ptolemaic_flagship",
        "punt_expedition_ship", "sea_dog"});
}
inline bool isAirType(std::string_view t) {
    return anyOf(t, {"bomber", "fighter", "jetfighter", "stealthfighter", "stealthbomber", "drone", "swarmdrone"});
}

class World {
public:
    J obs, me;
    int W = 0, H = 0, myId = -1, turn = 1, maxTurns = 650;
    bool wrap = true, realtime = false;
    double pace = 1;                 // 1 = standard speed, 0.25 = blitz
    double progress = 0;             // fraction of the game that has elapsed
    std::vector<Tile> tiles;
    std::vector<Unit> units;
    std::vector<Foe> foes;
    std::vector<City> cities;
    std::vector<ForeignCity> foreign;
    std::vector<Rival> rivals;
    std::vector<Act> acts;
    std::unordered_map<int, std::vector<int>> unitActs, cityActs;      // entity id -> indices into acts
    std::unordered_map<std::string_view, std::vector<int>> typeActs;   // action type -> indices
    std::unordered_map<int, int> unitIndex, cityIndex, foeIndex, foreignIndex, rivalIndex;
    std::vector<int> unitOn;         // tile -> own unit id (military first), -1 when empty
    std::vector<int> civOn;          // tile -> own civilian id
    std::vector<int> foeOn;          // tile -> visible foreign unit id
    std::vector<char> crowded;       // tile -> some unit stands here (routes prefer to go around)
    std::unordered_set<std::string_view> techs, civics;
    double gold = 0, faith = 0, netGold = 0, grossGold = 0, upkeep = 0, arrears = 0, science = 0, culture = 0;
    int capitalTile = -1;
    bool atWar = false;
    bool canEmbark = false, canOcean = false;

    explicit World(J observation) : obs(observation), me(observation["player"]) { build(); }

    // ---- geometry -----------------------------------------------------------
    bool valid(int id) const { return id >= 0 && id < W * H; }
    int idAt(int col, int row) const {
        if (row < 0 || row >= H) return -1;
        if (wrap) col = ((col % W) + W) % W; else if (col < 0 || col >= W) return -1;
        return row * W + col;
    }
    int neighbor(int id, int direction) const {
        static const int DQ[6] = {1, 1, 0, -1, -1, 0}, DR[6] = {0, -1, -1, 0, 1, 1};
        const Tile& t = tiles[id];
        const int r = t.r + DR[direction], q = t.q + DQ[direction];
        return idAt(q + floorHalf(r), r);
    }
    template <class F> void eachNeighbor(int id, F&& visit) const {
        for (int d = 0; d < 6; ++d) { const int n = neighbor(id, d); if (n >= 0) visit(n); }
    }
    int dist(int a, int b) const {
        if (!valid(a) || !valid(b)) return FAR;
        const Tile& x = tiles[a]; const Tile& y = tiles[b];
        auto measure = [&](int shift) { const int dq = x.q - y.q - shift, dr = x.r - y.r; return (std::abs(dq) + std::abs(dr) + std::abs(dq + dr)) / 2; };
        return wrap ? std::min(measure(0), std::min(measure(W), measure(-W))) : measure(0);
    }
    // All tiles within `radius` (inclusive) of a centre.
    template <class F> void eachInRange(int centre, int radius, F&& visit) const {
        const Tile& c = tiles[centre];
        for (int dq = -radius; dq <= radius; ++dq)
            for (int dr = std::max(-radius, -dq - radius); dr <= std::min(radius, -dq + radius); ++dr) {
                const int r = c.r + dr, id = idAt(c.q + dq + floorHalf(r), r);
                if (id >= 0) visit(id);
            }
    }

    // ---- lookups ------------------------------------------------------------
    const Unit* unit(int id) const { auto it = unitIndex.find(id); return it == unitIndex.end() ? nullptr : &units[it->second]; }
    const City* city(int id) const { auto it = cityIndex.find(id); return it == cityIndex.end() ? nullptr : &cities[it->second]; }
    const Foe* foe(int id) const { auto it = foeIndex.find(id); return it == foeIndex.end() ? nullptr : &foes[it->second]; }
    const ForeignCity* foreignCity(int id) const { auto it = foreignIndex.find(id); return it == foreignIndex.end() ? nullptr : &foreign[it->second]; }
    const Rival* rival(int id) const { auto it = rivalIndex.find(id); return it == rivalIndex.end() ? nullptr : &rivals[it->second]; }
    bool hasTech(std::string_view k) const { return techs.count(k) != 0; }
    bool hasCivic(std::string_view k) const { return civics.count(k) != 0; }
    bool hostileOwner(int owner) const {
        if (owner == myId) return false;
        if (owner == BARBARIAN) return true;
        const Rival* r = rival(owner);
        return r && r->war;
    }
    const std::vector<int>& actsOfUnit(int id) const { static const std::vector<int> none; auto it = unitActs.find(id); return it == unitActs.end() ? none : it->second; }
    const std::vector<int>& actsOfCity(int id) const { static const std::vector<int> none; auto it = cityActs.find(id); return it == cityActs.end() ? none : it->second; }
    const std::vector<int>& actsOfType(std::string_view type) const { static const std::vector<int> none; auto it = typeActs.find(type); return it == typeActs.end() ? none : it->second; }
    int nearestCityDist(int tile) const { int best = FAR; for (const City& c : cities) best = std::min(best, dist(tile, c.tile)); return best; }
    const City* nearestCity(int tile) const { const City* best = nullptr; int bd = FAR; for (const City& c : cities) { const int d = dist(tile, c.tile); if (d < bd) { bd = d; best = &c; } } return best; }

    // ---- distance fields ----------------------------------------------------
    enum class Mode { Land, LandOrSea, Sea };
    // Step cost of entering `to`. Mirrors the public movement rules closely enough
    // for route planning; the engine still validates every single move.
    int stepCost(int to, Mode mode, bool ignoreBorders) const {
        const Tile& t = tiles[to];
        if (!t.known) return mode == Mode::Sea ? FAR : 3;        // fog: assume passable, a little costly
        if (t.mountain) return FAR;
        if (t.cityState && t.cityId >= 0) return FAR;
        if (t.water) {
            if (mode == Mode::Land && !canEmbark) return FAR;
            if (t.ocean && !canOcean) return FAR;
            return mode == Mode::Sea ? 1 : 2;
        }
        if (mode == Mode::Sea) return t.cityId >= 0 && t.owner == myId ? 1 : FAR;
        int cost = 1 + ((t.hill || !t.feature.empty()) ? 1 : 0);
        if (t.road) cost = 1;
        if (crowded[to]) cost += 2;                              // one unit per tile: plan around the queue
        if (!ignoreBorders && t.owner != NOBODY && t.owner != myId) {
            const Rival* r = rival(t.owner);
            if (r && !r->war && !r->openBorders && !r->allied) cost += 6;   // probably closed
        }
        return cost;
    }
    // Multi-source Dijkstra over the hex grid. field[tile] = travel cost to the nearest goal.
    std::vector<int> field(const std::vector<int>& goals, Mode mode = Mode::Land, bool ignoreBorders = false, int limit = 400) const {
        std::vector<int> best(tiles.size(), FAR);
        using Entry = std::pair<int, int>;
        std::priority_queue<Entry, std::vector<Entry>, std::greater<Entry>> open;
        for (int goal : goals) if (valid(goal)) { best[goal] = 0; open.push({0, goal}); }
        while (!open.empty()) {
            const auto [cost, id] = open.top(); open.pop();
            if (cost != best[id] || cost > limit) continue;
            // The field is walked backwards, so the cost of a step is that of the tile being left.
            const int leave = cost == 0 ? 1 : stepCost(id, mode, ignoreBorders);
            if (leave >= FAR && cost != 0) continue;
            for (int d = 0; d < 6; ++d) {
                const int n = neighbor(id, d);
                if (n < 0) continue;
                if (stepCost(n, mode, ignoreBorders) >= FAR) continue;
                const int next = cost + std::min(leave, 3);
                if (next < best[n]) { best[n] = next; open.push({next, n}); }
            }
        }
        return best;
    }
    Mode modeOf(const Unit& u) const { return u.sea ? Mode::Sea : canEmbark ? Mode::LandOrSea : Mode::Land; }

private:
    static int floorHalf(int r) { return r >= 0 ? r / 2 : -((-r + 1) / 2); }

    void build() {
        W = obs["world"]["width"].i32(); H = obs["world"]["height"].i32(); wrap = obs["world"]["wrapX"].flag(true);
        if (W <= 0 || H <= 0) throw std::runtime_error("observation without world size");
        myId = me["id"].i32(-1); turn = obs["turn"].i32(1); maxTurns = std::max(40, obs["maxTurns"].i32(650));
        const std::string_view mode = obs["playMode"].sv();
        realtime = mode == "realtime" || (mode != "turns" && !obs["realtime"].isNull());
        pace = std::clamp(maxTurns / 650.0, 0.1, 4.0);
        progress = std::clamp((turn - 1) / static_cast<double>(maxTurns), 0.0, 1.0);
        for (J t : me["techs"]) techs.insert(t.sv());
        for (J c : me["civics"]) civics.insert(c.sv());
        gold = me["gold"].num(); faith = me["faith"].num();
        J fin = me["finance"];
        upkeep = fin["projectedUpkeep"].num(fin["upkeep"].num());
        grossGold = fin["grossGold"].num(me["yields"]["gold"].num() + upkeep);
        netGold = fin["projectedNet"].num(fin["netGold"].num(me["yields"]["gold"].num()));
        arrears = fin["arrears"].num();
        science = me["yields"]["science"].num(); culture = me["yields"]["culture"].num();
        // Embarkation follows the public rule set: Shipbuilding under the Civ6 rules, Sailing in legacy worlds.
        // Embarkation: Shipbuilding under the Civ6 rules. Legacy worlds allow it earlier, which shows up
        // as a legal move of a land unit onto water (checked after the action index is built).
        canEmbark = hasTech("shipbuilding");
        canOcean = hasTech("cartography");
        buildTiles(); buildRivals(); buildCities(); buildUnits(); buildForeign(); buildActs();
        for (const Act& a : acts) {
            if (a.type != "move" || a.unit < 0 || !valid(a.tile) || !tiles[a.tile].water) continue;
            const Unit* u = unit(a.unit);
            if (!u || u->sea || u->air) continue;
            canEmbark = true;
            if (tiles[a.tile].ocean) canOcean = true;
        }
    }
    void buildTiles() {
        tiles.assign(static_cast<std::size_t>(W) * H, Tile());
        for (int row = 0; row < H; ++row) for (int col = 0; col < W; ++col) {
            Tile& t = tiles[row * W + col];
            t.id = row * W + col; t.col = col; t.row = row; t.r = row; t.q = col - floorHalf(row);
        }
        for (J j : obs["tiles"]) {
            const int col = j["col"].i32(-1), row = j["row"].i32(-1);
            if (col < 0 || col >= W || row < 0 || row >= H) continue;
            Tile& t = tiles[row * W + col];
            t.id = j["id"].i32(t.id); t.q = j["q"].i32(t.q); t.r = j["r"].i32(t.r);
            t.known = true; t.visible = j["visible"].flag();
            t.terrain = j["terrain"].sv(); t.feature = j["feature"].sv(); t.resource = j["resource"].sv();
            t.improvement = j["improvement"].sv();
            t.water = t.terrain == "ocean" || t.terrain == "coast"; t.ocean = t.terrain == "ocean"; t.mountain = t.terrain == "mountain";
            t.hill = j["hill"].flag(); t.river = j["river"].flag(); t.pillaged = j["pillaged"].flag();
            t.ruin = j["ruin"].flag(); t.village = j["village"].flag(); t.camp = j["camp"].flag();
            t.wonder = !j["naturalWonder"].isNull(); t.road = j["road"].flag() && !j["roadPillaged"].flag();
            t.fort = !j["fort"].isNull();
            t.owner = j["owner"].isNull() ? NOBODY : j["owner"].i32(NOBODY);
            t.cityId = j["cityId"].isNull() ? -1 : j["cityId"].i32(-1);
            t.territoryCity = j["territoryCity"].isNull() ? -1 : j["territoryCity"].i32(-1);
            t.cityState = j["cityStateTerritory"].i32(0); if (!j["cityState"].isNull()) t.cityState = j["cityState"].i32(t.cityState);
            if (j["district"].isObject()) t.district = j["district"]["item"].sv();
            J y = j["yields"];
            t.food = static_cast<float>(y["food"].num()); t.prod = static_cast<float>(y["production"].num()); t.gold = static_cast<float>(y["gold"].num());
            t.sci = static_cast<float>(y["science"].num()); t.cul = static_cast<float>(y["culture"].num()); t.faith = static_cast<float>(y["faith"].num());
        }
        // Tile ids are row-major in every world this engine generates; fail loudly if that ever changes.
        for (const Tile& t : tiles) if (t.known && t.id != t.row * W + t.col) throw std::runtime_error("unexpected tile id layout");
    }
    void buildRivals() {
        for (J o : obs["opponents"]) {
            Rival r; r.raw = o; r.id = o["id"].i32(-1); r.alive = o["alive"].flag(true); r.score = o["score"].num();
            r.relation = o["relation"]; const std::string_view status = r.relation["status"].sv("peace");
            r.war = status == "war"; r.allied = status == "alliance";
            r.openBorders = r.relation["openBorders"].flag(); r.grievances = r.relation["grievances"].num();
            r.since = r.relation["since"].i32(); r.era = o["era"].i32();
            const double now = obs["realtime"]["time"].num(turn * 20.0);
            r.friendly = r.allied || r.relation["friendUntil"].num() > now;
            J v = o["victory"];
            r.capitalsOwned = v["domination"]["owned"].i32(1);
            r.spaceStage = v["science"]["stage"].i32(); r.spaceTotal = std::max(1, v["science"]["total"].i32(4));
            r.tourism = v["culture"]["tourism"].num(); r.tourismTarget = std::max(1.0, v["culture"]["target"].num(1));
            r.diploPoints = v["diplomacy"]["points"].num();
            if (r.war && r.alive) atWar = true;
            rivalIndex[r.id] = static_cast<int>(rivals.size()); rivals.push_back(r);
        }
    }
    void buildCities() {
        for (J c : obs["cities"]) {
            City x; x.raw = c; x.id = c["id"].i32(-1); x.tile = c["tile"].i32(-1); x.pop = c["population"].i32(1);
            x.hp = c["hp"].num(200); x.walls = c["walls"].num(); x.loyalty = c["loyalty"].num(100); x.food = c["food"].num();
            x.capital = c["isCapital"].flag(); x.name = c["name"].sv(); x.underSiege = c["underSiege"].flag();
            x.occupied = c["occupation"].num() > 0; x.capturePending = !c["capturePending"].isNull();
            J y = c["yields"];
            x.prodYield = y["production"].num(); x.goldYield = y["gold"].num(); x.sciYield = y["science"].num(); x.culYield = y["culture"].num();
            x.netFood = y["netFood"].num(); x.housing = y["housing"].num(); x.amenities = y["amenities"].num();
            x.idle = c["production"].isNull(); x.producing = c["production"]["item"].sv();
            x.stalled = !x.idle && c["production"]["progress"].num() >= c["production"]["cost"].num(1e18) - 1e-6;
            for (J b : c["buildings"]) x.buildings.push_back(b.sv());
            for (J d : c["districts"]) x.districts.push_back(d["item"].sv());
            if (x.capital) capitalTile = x.tile;
            cityIndex[x.id] = static_cast<int>(cities.size()); cities.push_back(std::move(x));
        }
        if (capitalTile < 0 && !cities.empty()) capitalTile = cities.front().tile;
    }
    void buildUnits() {
        unitOn.assign(tiles.size(), -1); civOn.assign(tiles.size(), -1); foeOn.assign(tiles.size(), -1);
        crowded.assign(tiles.size(), 0);
        for (J u : obs["units"]) {
            Unit x; x.raw = u; x.id = u["id"].i32(-1); x.tile = u["tile"].i32(-1); x.type = u["type"].sv();
            x.base = u["baseItem"].sv(x.type); x.domain = u["domain"].sv("land");
            x.hp = u["hp"].num(100); x.maxHp = std::max(1.0, u["maxHp"].num(100)); x.strength = u["strength"].num();
            x.linked = u["linkedUnit"].isNull() ? -1 : u["linkedUnit"].i32(-1);
            x.charges = u["charges"].i32(); x.level = u["level"].i32(); x.range = std::max(1, u["range"].i32(1));
            x.moves = u["moves"].i32(); x.allowance = std::max(1, u["movementAllowance"].i32(2));
            x.ranged = u["ranged"].flag(); x.siege = u["siege"].flag(); x.canCapture = u["canCapture"].flag();
            x.acted = u["acted"].flag(); x.fortified = u["fortified"].flag(); x.embarked = u["embarked"].flag();
            x.greatPerson = !u["greatPerson"].isNull() || x.type == "great_person" || x.type == "great_admiral";
            x.sheltered = u["citySheltered"].flag(); x.garrisonThreat = u["garrisonThreat"].flag();
            x.air = x.domain == "air"; x.sea = x.domain == "sea";
            x.civilian = isCivilianType(x.base) || isCivilianType(x.type) || x.greatPerson;
            x.support = isSupportType(x.base); x.cavalry = isCavalryType(x.base) || isCavalryType(x.type);
            if (valid(x.tile)) { if (x.civilian) civOn[x.tile] = x.id; else unitOn[x.tile] = x.id; if (!x.air) crowded[x.tile] = 1; }
            unitIndex[x.id] = static_cast<int>(units.size()); units.push_back(x);
        }
        for (J e : obs["enemies"]) {
            Foe f; f.id = e["id"].i32(-1); f.tile = e["tile"].i32(-1); f.owner = e["owner"].i32(NOBODY);
            f.hp = e["hp"].num(100); f.strength = e["strength"].num(); f.type = e["type"].sv();
            f.canCapture = e["canCapture"].flag();
            f.civilian = f.strength <= 0 || isCivilianType(f.type);
            const int range = foreignRange(f.type);
            f.ranged = range > 0; f.siege = isSiegeType(f.type); f.sea = isSeaType(f.type); f.air = isAirType(f.type);
            f.hostile = f.owner == BARBARIAN || hostileOwner(f.owner);      // city-state troops are left alone
            f.reach = f.civilian ? 0 : f.ranged ? range + 1 : isCavalryType(f.type) ? 4 : 2;
            if (valid(f.tile)) { foeOn[f.tile] = f.id; crowded[f.tile] = 1; }
            foeIndex[f.id] = static_cast<int>(foes.size()); foes.push_back(f);
        }
    }
    void buildForeign() {
        auto slot = [&](int id) -> ForeignCity& {
            auto it = foreignIndex.find(id);
            if (it != foreignIndex.end()) return foreign[it->second];
            foreignIndex[id] = static_cast<int>(foreign.size()); foreign.emplace_back(); foreign.back().id = id; return foreign.back();
        };
        for (J c : obs["rememberedCities"]) {
            const int owner = c["owner"].i32(NOBODY);
            if (owner == myId) continue;
            ForeignCity& f = slot(c["id"].i32(-1));
            f.tile = c["tile"].i32(-1); f.owner = owner; f.capital = c["isCapital"].flag();
            J look = c["appearance"];
            if (look.isObject()) {
                f.wallLevel = look["wallLevel"].i32(f.wallLevel); f.pop = look["population"].i32(f.pop);
                if (look["wallIntegrity"].num() > 0) f.walls = std::max(f.walls, 100.0 * std::max(1, f.wallLevel) * look["wallIntegrity"].num());
            }
        }
        for (const Rival& r : rivals)
            for (J c : r.raw["cities"]) {
                ForeignCity& f = slot(c["id"].i32(-1));
                f.tile = c["tile"].i32(f.tile); f.owner = r.id; f.pop = c["population"].i32(f.pop);
                f.hp = c["hp"].num(200); f.walls = c["walls"].num(); f.wallMax = c["wallMax"].num(); f.visible = true;
                f.wallLevel = f.wallMax > 0 ? std::max(1, c["wallLevel"].i32(1)) : 0;
            }
        for (J c : obs["freeCities"]) {
            ForeignCity& f = slot(c["id"].i32(-1));
            f.tile = c["tile"].i32(f.tile); f.owner = c["owner"].i32(NOBODY); f.pop = c["population"].i32(f.pop);
            f.hp = c["hp"].num(200); f.walls = c["walls"].num(); f.visible = true; f.freeCity = true;
        }
        for (ForeignCity& f : foreign) {
            if (valid(f.tile) && tiles[f.tile].cityState) f.cityState = true;
            if (f.owner <= -2) f.cityState = true;
        }
        for (Rival& r : rivals) { r.cities = 0; for (const ForeignCity& f : foreign) if (f.owner == r.id) ++r.cities; }
    }
    void buildActs() {
        J list = obs["legalActions"];
        acts.reserve(list.size());
        for (J a : list) {
            Act x; x.a = a; x.h = a["hint"]; x.type = a["type"].sv(); x.item = a["item"].sv();
            x.unit = a["unit"].isNumber() ? a["unit"].i32(-1) : -1;
            x.city = a["city"].isNumber() ? a["city"].i32(-1) : -1;
            x.tile = a["tile"].isNumber() ? a["tile"].i32(-1) : -1;
            x.targetUnit = a["targetUnit"].isNumber() ? a["targetUnit"].i32(-1) : -1;
            x.targetCity = a["targetCity"].isNumber() ? a["targetCity"].i32(-1) : -1;
            x.player = a["player"].isNumber() ? a["player"].i32(-1) : -1;
            const int index = static_cast<int>(acts.size());
            if (x.unit >= 0) unitActs[x.unit].push_back(index);
            else if (x.city >= 0) cityActs[x.city].push_back(index);
            typeActs[x.type].push_back(index);
            acts.push_back(x);
        }
    }
};

} // namespace typhon
