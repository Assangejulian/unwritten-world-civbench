// ============================================================================
//  TYPHON  -  brain.hpp
//  Shared decision context: persistent memory, the order book, the census of
//  our forces and the threat picture every planner reads.
//  Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh
// ============================================================================
#pragma once
#include "world.hpp"

namespace typhon {

// ---------------------------------------------------------------------------
// Persistent memory (round-trips through the host, at most 32 KB).
// ---------------------------------------------------------------------------
struct Memory {
    int turn = 0, pass = 0;          // last decision turn and how many passes it had
    int victim = -1;                 // rival we are preparing against or fighting
    int warCity = -1;                // current objective city
    int warPhase = 0;                // 0 peace, 1 arming, 2 marching/fighting
    int warSince = 0;                // turn the current plan started
    int lastGain = 0;                // last turn we took a city or killed something
    int staging = -1;                // tile where the field army gathers
    int citiesSeen = 0;              // our city count last turn (detects captures and losses)
    int peaceSought = 0;             // last turn we asked for peace
    int defensive = 0;               // 1 while the current war was forced on us
    int stage = 0;                   // campaign stage in a war: 0 muster at the staging area, 1 assault
    int stageSince = 0;              // turn the current stage began
    int contact = 0;                 // last turn a field unit stood within three tiles of the objective
    std::map<int, int> settle;       // settler id -> target tile
    std::map<int, int> settleSince;  // settler id -> turn it got its target
    std::map<int, int> work;         // builder id -> target tile
    std::map<int, int> post;         // unit id -> city id it guards
    std::map<int, int> grudge;       // rival id -> last turn they were at war with us
    std::map<int, int> lastTile;     // unit id -> tile last turn (stuck detection)
    std::map<int, int> stuck;        // unit id -> consecutive turns without moving while ordered to
    std::map<int, int> tries;        // rival id -> peace offers sent in the current war
    std::map<int, int> paid;         // rival id -> odd: tribute offered in this war; even: wars ended after tribute, times two

    static void readMap(J node, std::map<int, int>& out) {
        for (J item : node) { const int key = std::atoi(std::string(item.key()).c_str()); out[key] = item.i32(-1); }
    }
    static Memory load(J m) {
        Memory x;
        if (!m.isObject() || m["typhon"].i32() != 1) return x;
        x.turn = m["t"].i32(); x.pass = m["p"].i32(); x.victim = m["v"].i32(-1); x.warCity = m["wc"].i32(-1);
        x.warPhase = m["wp"].i32(); x.warSince = m["ws"].i32(); x.lastGain = m["lg"].i32(); x.staging = m["sg"].i32(-1);
        x.citiesSeen = m["cs"].i32(); x.peaceSought = m["ps"].i32(); x.stage = m["sa"].i32(); x.stageSince = m["sb"].i32(); x.defensive = m["df"].i32(); x.contact = m["ct"].i32();
        readMap(m["st"], x.settle); readMap(m["ss"], x.settleSince); readMap(m["wk"], x.work); readMap(m["po"], x.post);
        readMap(m["gr"], x.grudge); readMap(m["lt"], x.lastTile); readMap(m["sk"], x.stuck);
        readMap(m["tr"], x.tries); readMap(m["pd"], x.paid);
        return x;
    }
    static void writeMap(JWriter& w, std::string_view name, const std::map<int, int>& values, std::size_t limit = 220) {
        w.key(name).beginObject();
        std::size_t n = 0;
        for (const auto& [k, v] : values) { if (n++ >= limit) break; w.key(std::to_string(k)).value(v); }
        w.endObject();
    }
    std::string dump() const {
        JWriter w;
        w.beginObject();
        w.key("typhon").value(1).key("by").value("Devin / Claude Fable 5.2 XHigh");
        w.key("t").value(turn).key("p").value(pass).key("v").value(victim).key("wc").value(warCity).key("wp").value(warPhase);
        w.key("ws").value(warSince).key("lg").value(lastGain).key("sg").value(staging).key("cs").value(citiesSeen).key("ps").value(peaceSought).key("sa").value(stage).key("sb").value(stageSince).key("df").value(defensive).key("ct").value(contact);
        writeMap(w, "st", settle); writeMap(w, "ss", settleSince); writeMap(w, "wk", work); writeMap(w, "po", post);
        writeMap(w, "gr", grudge); writeMap(w, "lt", lastTile, 400); writeMap(w, "sk", stuck);
        writeMap(w, "tr", tries); writeMap(w, "pd", paid);
        w.endObject();
        return w.out;
    }
};

// ---------------------------------------------------------------------------
// Order book. Orders leave in descending priority; the host applies them in
// that order (turn mode) or admits them by that priority (realtime).
// ---------------------------------------------------------------------------
class OrderBook {
public:
    struct Entry { std::string body; double priority; int seq; };
    std::vector<Entry> entries;
    std::unordered_set<int> unitsUsed, citiesUsed;

    bool unitFree(int id) const { return !unitsUsed.count(id); }
    bool cityFree(int id) const { return !citiesUsed.count(id); }

    void give(const Act& act, double priority) {
        static const std::vector<std::string_view> dropAlways = {"hint", "health", "distance", "enemy"};
        static const std::vector<std::string_view> dropEnvoy = {"hint", "health", "distance"};
        std::string body;
        act.a.dump(body, act.type == "sendEnvoy" ? &dropEnvoy : &dropAlways);
        push(std::move(body), priority);
        if (act.unit >= 0) unitsUsed.insert(act.unit);
        else if (act.city >= 0 && (act.type == "produce" || act.type == "cityAttack")) citiesUsed.insert(act.city);
    }
    // For orders the engine accepts but does not enumerate (see empire.hpp, treasury).
    void giveRaw(std::string body, double priority) { push(std::move(body), priority); }

    std::string dump(std::size_t limit = 128) {
        std::stable_sort(entries.begin(), entries.end(), [](const Entry& a, const Entry& b) { return a.priority > b.priority; });
        std::string out = "[";
        for (std::size_t i = 0; i < entries.size() && i < limit; ++i) { if (i) out += ','; out += entries[i].body; }
        out += ']';
        return out;
    }
private:
    void push(std::string body, double priority) {
        priority = std::clamp(priority, 0.0, 3000.0);
        if (!body.empty() && body.back() == '}') {
            body.pop_back();
            body += ",\"priority\":"; jsonNumber(body, std::round(priority)); body += '}';
        }
        entries.push_back({std::move(body), priority, static_cast<int>(entries.size())});
    }
};

// Priority bands (0..3000). Combat sits above 1800 so realtime admission treats it as combat.
namespace prio {
    constexpr double Capture = 2900, KeepCity = 2850, Flee = 2700, Siege = 2500, Shoot = 2400, Strike = 2300, CityFire = 2250;
    constexpr double Found = 2200, Defend = 2100, Advance = 1900, Diplomacy = 1700, Research = 1600, Produce = 1500, Buy = 1450;
    constexpr double Settle = 1400, Work = 1300, Nation = 1200, Escort = 1100, Explore = 900, Regroup = 800, Idle = 300;
}

// ---------------------------------------------------------------------------
// Decision context.
// ---------------------------------------------------------------------------
struct CityWatch {
    const City* city = nullptr;
    double enemyPower = 0;       // hostile strength within four tiles
    double defenders = 0;        // our own strength within three tiles, walls included
    int enemies = 0;             // hostile fighters within four tiles
    int nearest = FAR;           // distance of the closest hostile fighter
    int guard = -1;              // unit standing on the centre
    bool frontier = false;       // close to foreign land
    double need() const { return enemies ? std::max(0.0, enemyPower * 1.25 - defenders) : 0; }   // strength still missing
    bool pressed() const { return need() > 0 || (enemies && nearest <= 1); }
    double danger() const { return pressed() ? need() / 40.0 + (nearest <= 2 ? 1.5 : 0.5) : 0; }
};

struct Ctx {
    World& w;
    Memory mem;
    OrderBook book;
    int pass = 1;                         // decision pass inside this turn (turn mode calls us up to four times)
    bool firstPassOfTurn = true;

    // census
    std::vector<const Unit*> fighters, settlers, builders, scouts, traders, others, navy, airforce;
    int landFighters = 0, chargers = 0, shooters = 0, siegeGuns = 0, riders = 0, recon = 0;
    int queuedFighters = 0, queuedChargers = 0, queuedShooters = 0, queuedSiege = 0, queuedSettlers = 0, queuedBuilders = 0, queuedTraders = 0, queuedRecon = 0;
    double armyPower = 0;                 // sum of land fighter strength scaled by health
    double bestStrength = 0;              // strongest land unit we field
    std::vector<CityWatch> watch;         // one per own city, same order as w.cities
    std::vector<float> peril;             // per tile: expected hostile pressure
    std::vector<char> taken;              // per tile: destination reserved by an order of this pass
    std::unordered_map<std::string_view, double> stockUsed;   // strategic stock promised to orders of this pass
    double spend = 0;                     // gold still free to spend this pass
    double reserve = 0;                   // gold we keep back
    bool wartime = false;                 // at war with a living rival
    bool homeInvaded = false;             // hostile fighters close to one of our cities
    int cityCap = 10;                     // settlers stop being legal at ten cities

    explicit Ctx(World& world) : w(world), mem(Memory::load(world.obs["memory"])) {
        if (mem.turn == w.turn) { pass = mem.pass + 1; firstPassOfTurn = false; }
        taken.assign(w.tiles.size(), 0);
        census();
        threats();
        const double payroll = std::max(0.0, w.upkeep);
        reserve = std::max({30.0 * std::sqrt(std::max(1.0, w.pace * 4)), payroll * 2.0 + w.arrears, w.netGold < 0 ? -w.netGold * 6 : 0.0});
        spend = std::max(0.0, w.gold - me()["committedGold"].num() - reserve);
    }
    J me() const { return w.me; }

    // ---- helpers shared by planners ---------------------------------------
    const Act* find(const std::vector<int>& indices, std::string_view type) const {
        for (int i : indices) if (w.acts[i].type == type) return &w.acts[i];
        return nullptr;
    }
    bool canOrder(const Unit& u) const { return book.unitFree(u.id) && !w.actsOfUnit(u.id).empty(); }
    // Strategic stock: an order is fundable when the stockpile still covers it after earlier orders of this pass.
    bool stockAllows(const Act& a) const {
        const double cost = a.h["stockCost"].num() - (a.type == "produce" ? a.h["stockHeld"].num() : 0);
        if (cost <= 0) return true;
        const std::string_view res = a.h["stockResource"].sv();
        auto used = stockUsed.find(res);
        return cost <= a.h["stockAvailable"].num(1e9) - (used == stockUsed.end() ? 0 : used->second) + 1e-6;
    }
    void stockSpend(const Act& a) {
        const double cost = a.h["stockCost"].num() - (a.type == "produce" ? a.h["stockHeld"].num() : 0);
        if (cost > 0) stockUsed[a.h["stockResource"].sv()] += cost;
    }
    // A path is usable when no tile on it was claimed by an earlier order of this pass.
    bool pathFree(const Act& a) const {
        if (!w.valid(a.tile) || taken[a.tile]) return false;
        bool first = true;
        for (J step : a.h["transit"]) {
            const int tile = step.i32(-1);
            if (first) { first = false; continue; }               // the unit's own tile
            if (w.valid(tile) && taken[tile]) return false;
        }
        return true;
    }
    void order(const Act& act, double priority) {
        book.give(act, priority);
        if (act.type == "produce" || act.type == "upgrade" || act.type == "purchase") stockSpend(act);
        if (act.unit >= 0) {
            if ((act.type == "move" || act.type == "separate" || act.type == "jump") && w.valid(act.tile)) taken[act.tile] = 1;
            // A linked pair travels together; one order spends both.
            if (const Unit* u = w.unit(act.unit)) if (u->linked >= 0 && act.type != "separate") {
                const Unit* partner = w.unit(u->linked);
                if (partner && partner->tile == u->tile) book.unitsUsed.insert(partner->id);
            }
        }
    }
    // Pick the legal move of `u` that best approaches a goal described by a distance field.
    // `extra(act)` lets callers add safety or terrain terms; lower is better.
    template <class Extra>
    const Act* stepToward(const Unit& u, const std::vector<int>& field, Extra&& extra, bool allowStay = true) const {
        // A unit that has not moved for two turns takes the least bad step instead of waiting forever.
        auto jam = mem.stuck.find(u.id);
        if (jam != mem.stuck.end() && jam->second >= 2) allowStay = false;
        const Act* best = nullptr; double bestCost = allowStay ? field[u.tile] : 1e18;
        for (int i : w.actsOfUnit(u.id)) {
            const Act& a = w.acts[i];
            if (a.type != "move" || !pathFree(a)) continue;
            if (field[a.tile] >= FAR) continue;
            const double cost = field[a.tile] + extra(a);
            if (cost < bestCost - 1e-9) { bestCost = cost; best = &a; }
        }
        return best;
    }
    double perilAt(int tile) const { return w.valid(tile) ? peril[tile] : 0; }

private:
    void census() {
        for (const Unit& u : w.units) {
            if (u.greatPerson) continue;                      // the host steers great people for every native seat
            if (u.base == "settler") settlers.push_back(&u);
            else if (u.base == "builder") builders.push_back(&u);
            else if (u.base == "trader") traders.push_back(&u);
            else if (u.civilian) others.push_back(&u);
            else if (u.air) airforce.push_back(&u);
            else if (u.sea) navy.push_back(&u);
            else if (isReconType(u.base) && u.strength < 30) { scouts.push_back(&u); ++recon; }
            else {
                fighters.push_back(&u); ++landFighters;
                if (u.siege) ++siegeGuns; else if (u.ranged) ++shooters; else ++chargers;
                if (u.cavalry) ++riders;
                armyPower += u.strength * u.health();
                bestStrength = std::max(bestStrength, u.strength);
            }
        }
        for (const City& c : w.cities) {
            if (c.idle) continue;
            J raw = c.raw;
            const std::string_view item = raw["productionBaseItem"].sv(c.producing);
            if (item == "settler") ++queuedSettlers;
            else if (item == "builder") ++queuedBuilders;
            else if (item == "trader") ++queuedTraders;
            else if (isReconType(item)) ++queuedRecon;
            else if (raw["productionMilitary"].flag() && raw["productionDomain"].sv("land") == "land") {
                ++queuedFighters;
                if (raw["productionSiege"].flag()) ++queuedSiege;
                else if (raw["productionCapture"].flag()) ++queuedChargers;
                else ++queuedShooters;
            }
        }
        for (const Rival& r : w.rivals) if (r.war && r.alive) wartime = true;
    }
    void threats() {
        peril.assign(w.tiles.size(), 0);
        for (const Foe& f : w.foes) {
            if (!f.hostile || f.civilian || !w.valid(f.tile)) continue;
            const float weight = static_cast<float>(std::max(8.0, f.strength) * (0.4 + 0.6 * f.hp / 100.0));
            w.eachInRange(f.tile, std::min(f.reach, 5), [&](int id) { peril[id] += weight; });
        }
        watch.reserve(w.cities.size());
        for (const City& c : w.cities) {
            CityWatch cw; cw.city = &c; cw.guard = w.unitOn[c.tile];
            for (const Foe& f : w.foes) {
                if (!f.hostile || f.civilian) continue;
                const int d = w.dist(c.tile, f.tile);
                if (d > 4) continue;
                ++cw.enemies; cw.enemyPower += f.strength * f.hp / 100.0; cw.nearest = std::min(cw.nearest, d);
            }
            w.eachInRange(c.tile, 5, [&](int id) { const Tile& t = w.tiles[id]; if (t.known && t.owner != NOBODY && t.owner != w.myId) cw.frontier = true; });
            for (const Unit& u : w.units) if (u.fighter() && !u.sea && w.dist(u.tile, c.tile) <= 3) cw.defenders += u.strength * u.health();
            if (c.walls > 0) cw.defenders += 35;
            if (cw.pressed()) homeInvaded = true;
            watch.push_back(cw);
        }
    }
};

} // namespace typhon
