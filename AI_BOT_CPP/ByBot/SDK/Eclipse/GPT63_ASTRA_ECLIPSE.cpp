// ECLIPSE | CivBench challenge player - 2026-12-20
// Strategy and implementation: Devin (Cognition) / GPT-6.3 Astra XHigh Thinking.
// Uses the project's Apache-2.0 CivBench SDK for rules, reservations and protocol.
// Import this single file in the driver panel. No files, network or shared state.
#include "civ.hpp"
#include <optional>

namespace eclipse {
using civ::Json;
using std::string;
using std::vector;

bool oneOf(const string& key, std::initializer_list<const char*> list) {
    return std::find(list.begin(), list.end(), key) != list.end();
}

bool has(const Json& array, const string& key) {
    for (const auto& v : array.array) if (v.string == key) return true;
    return false;
}

string canonical(const Json& action) {
    return action["hint"]["baseItem"].str(action["item"].str());
}

struct Hex { int q, r; };
struct City {
    int tile = -1, border = 99, danger = 0, cluster = 0;
    double production = 0, science = 0;
};

// A shot belongs to a firing group (one city or one unit), not to a weapon.
// This prevents counting the same archer in two different lethal volleys.
struct Shot {
    int actor, target;
    double damage, cost;
};

struct Plan {
    const Json& me;
    const Json& policy;
    int count, width;
    bool racing, war = false, invasion = false, sailing = false, mobilize = false;
    int border = 99, front = -1, settlers = 0, infantry = 0, guns = 0, bows = 0;
    int campuses = 0, holy = 0, sites = 0, settlerCity = -1, builder = -1, battery = -1;
    int rally = -1, objective = -1, readyGuns = 0, readyMelee = 0;
    int field = 0, reserve = 0, improvements = 0;
    double peak = 1, net, cash, bill, lead = 0;
    std::unordered_map<int, const Json*> tiles, units, enemies;
    std::unordered_map<int, Hex> coords;
    std::map<int, City> cities;
    std::set<int> hostile{-1}, worked;
    std::map<int, int> volley;
    std::map<string, double> fastest;
    std::map<int, double> settleHere;
    std::map<int, double> settleNext;
    std::map<int, int> neighbors, screening, approach;
    std::map<int, double> envoyValue;

    int distance(int a, int b) const {
        const auto i = coords.find(a), j = coords.find(b);
        if (i == coords.end() || j == coords.end()) return 99;
        const int dq = i->second.q - j->second.q, dr = i->second.r - j->second.r;
        auto d = [dr](int q) { return std::max({std::abs(q), std::abs(dr), std::abs(q + dr)}); };
        return width ? std::min({d(dq), d(dq + width), d(dq - width)}) : d(dq);
    }

    int home(int tile) const {
        int d = 99;
        for (const auto& entry : cities) d = std::min(d, distance(tile, entry.second.tile));
        return d;
    }

    explicit Plan(const Json& obs)
        : me(obs["player"]), policy(me["plan"]), count(static_cast<int>(obs["cities"].array.size())),
          width(obs["world"]["wrapX"].flag() ? obs["world"]["width"].integer() : 0),
          racing(policy["scienceVictory"].flag(true)),
          net(me["finance"]["projectedNet"].num(me["yields"]["gold"].num())),
          cash(me["gold"].num() - me["committedGold"].num()), bill(me["finance"]["projectedUpkeep"].num()) {
        const int self = me["id"].integer();
        int water = 0, land = 0;
        for (const auto& t : obs["tiles"].array) {
            const int id = t["id"].integer();
            coords[id] = {t["q"].integer(), t["r"].integer()};
            tiles[id] = &t;
            if (oneOf(t["terrain"].string, {"coast","ocean","lake"})) ++water;
            else if (t["terrain"].string != "mountain") ++land;
            if (t["owner"].integer(-1) == self && !t["improvement"].isNull()) ++improvements;
        }
        for (const auto& c : obs["cities"].array) {
            auto& city = cities[c["id"].integer()];
            city.tile = c["tile"].integer();
            city.production = c["yields"]["production"].num();
            city.science = c["yields"]["science"].num();
            peak = std::max(peak, city.production);
            for (const auto& id : c["worked"].array) worked.insert(id.integer());
            const auto item = c["productionBaseItem"].str(c["production"]["item"].str());
            settlers += item == "settler";
            holy += has(c["buildings"], "holy") || item == "holy";
            campuses += has(c["buildings"], "campus") || item == "campus";
            if (c["productionMilitary"].flag() && c["productionDomain"].string == "land") {
                if (c["productionSiege"].flag()) ++guns;
                else if (c["productionCapture"].flag()) ++infantry;
                else ++bows;
            }
            if (c["underSiege"].flag() || c["hp"].num(200) < 120) city.danger += 2;
        }
        std::set<int> rivals;
        for (const auto& o : obs["opponents"].array) {
            if (!o["alive"].flag(true)) continue;
            if (o["relation"]["status"].string != "alliance") rivals.insert(o["id"].integer());
            if (o["relation"]["status"].string == "war") {
                war = true;
                hostile.insert(o["id"].integer());
            }
            lead = std::max(lead, o["score"].num());
        }
        for (const auto& e : obs["enemies"].array) {
            enemies[e["id"].integer()] = &e;
            if (e["strength"].num() <= 0 || !hostile.count(e["owner"].integer())) continue;
            for (auto& entry : cities) {
                int d = distance(entry.second.tile, e["tile"].integer());
                if (d <= 4) entry.second.danger += d <= 2 ? 2 : 1;
            }
        }
        for (auto& entry : cities) {
            auto& city = entry.second;
            for (const auto& other : cities) city.cluster += distance(city.tile, other.second.tile) <= 6;
            for (const auto& e : obs["rememberedCities"].array) {
                int owner = e["owner"].integer(-1);
                if (!rivals.count(owner)) continue;
                int d = distance(city.tile, e["tile"].integer());
                city.border = std::min(city.border, d);
                if (d < border) {
                    border = d;
                    front = owner;
                    rally = city.tile;
                    objective = e["tile"].integer();
                }
            }
            invasion |= city.danger >= 2;
        }
        // Count *known* open land, not tile IDs outside the player's chart.
        for (const auto& t : obs["tiles"].array) {
            if (sites >= 20) break;
            if (!t["owner"].isNull() || !t["naturalWonder"].isNull() || !t["cityState"].isNull() ||
                oneOf(t["terrain"].string, {"mountain","coast","ocean","lake","snow"})) continue;
            int d = home(t["id"].integer());
            if (d >= 4 && d <= 8) ++sites;
        }
        sailing = policy["coastalCities"].integer() && (water * 3 > land * 2 || sites < 5);
        for (const auto& u : obs["units"].array) {
            const auto kind = u["baseItem"].str(u["type"].str());
            units[u["id"].integer()] = &u;
            if (kind == "settler") ++settlers;
            if (u["domain"].string != "land" || u["strength"].num() <= 0 ||
                oneOf(kind, {"scout","skirmisher","ranger","specops"})) continue;
            if (u["hp"].num() >= 55 && !u["embarked"].flag()) {
                ++field;
                readyGuns += u["siege"].flag();
                readyMelee += u["canCapture"].flag();
            }
            if (u["siege"].flag()) ++guns;
            else if (u["canCapture"].flag()) ++infantry;
            else if (u["ranged"].flag()) ++bows;
        }
        reserve = std::max(1, (count + 1) / 2) + (border <= 11 ? 2 : 0);
        const bool conquest = !racing || policy["goal"].string == "domination";
        mobilize = war || (count >= 3 && border <= (conquest ? 18 : 12) && !invasion &&
            me["spaceStage"].integer() == 0 &&
            (conquest || border <= 9 || lead > me["victory"]["score"].num() * 1.17));
        if (mobilize && !war && field >= 3) muster();
        for (const auto& state : obs["cityStates"]["states"].array) {
            const auto& type = state["type"].string;
            const string key = std::to_string(self);
            int ours = state["envoys"][key].integer(), theirs = 0;
            for (const auto& e : state["envoys"].object)
                if (e.first != key) theirs = std::max(theirs, e.second.integer());
            // A single envoy, then three and six, unlock the actual yield tiers.
            double value = type == "science" ? 55 : type == "industry" ? 50 :
                type == "trade" && net < 8 ? 44 : type == "culture" ? 32 : 14;
            if (!ours) value += 36;
            if (ours == 2 || ours == 5) value += 48;
            if (ours >= 2 && ours == theirs) value += 55;
            if (ours >= 6 && ours > theirs + 1) value -= 100;
            envoyValue[state["id"].integer()] = value;
        }
        planOrders(obs);
    }

    // Reverse distance field to a friendly staging city. Only guides spare
    // troops before war; actual steps, borders and movement costs stay with
    // the engine, and its campaign and retreat assignments take over at war.
    void muster() {
        using Node = std::pair<int,int>;
        std::map<Node, int> chart;
        auto key = [&](int q, int r) { return Node{width ? (q % width + width) % width : q, r}; };
        for (const auto& entry : coords) {
            const auto& t = *tiles.at(entry.first);
            if (oneOf(t["terrain"].string, {"mountain","ocean","coast","lake"}) ||
                t["owner"].integer(me["id"].integer()) != me["id"].integer()) continue;
            chart[key(entry.second.q, entry.second.r)] = entry.first;
        }
        const Hex steps[] = {{1,0},{0,1},{-1,1},{-1,0},{0,-1},{1,-1}};
        std::priority_queue<Node, vector<Node>, std::greater<Node>> open;
        if (!coords.count(rally)) return;
        open.emplace(0,rally);
        approach[rally] = 0;
        while (!open.empty()) {
            auto [cost, id] = open.top();
            open.pop();
            if (cost > approach.at(id) || cost >= 30) continue;
            const Hex h = coords.at(id);
            const auto& t = *tiles.at(id);
            const int next = cost + (t["hill"].flag() || oneOf(t["feature"].string, {"forest","jungle"}) ? 2 : 1);
            for (const Hex d : steps) {
                auto it = chart.find(key(h.q + d.q, h.r + d.r));
                if (it == chart.end()) continue;
                const int dest = it->second;
                if (approach.count(dest) && approach[dest] <= next) continue;
                approach[dest] = next;
                open.emplace(next, dest);
            }
        }
    }

    void planOrders(const Json& obs) {
        std::map<int, vector<Shot>> shots;
        std::map<int, int> choices;
        double bestSettler = -1e6, bestWorker = -1e6, bestBattery = -1e6;
        for (const auto& a : obs["legalActions"].array) {
            const auto& type = a["type"].string;
            const auto& h = a["hint"];
            const int id = a["unit"].integer(-1);
            if (type == "produce") {
                const auto item = canonical(a);
                const int cid = a["city"].integer();
                if (!cities.count(cid)) continue;
                const auto& city = cities.at(cid);
                double eta = h["turns"].num(99);
                if (!fastest.count(item) || eta < fastest[item]) fastest[item] = eta;
                if (h["emergency"].flag() || h["captureNeeded"].flag()) continue;
                const double value = -eta + city.production / peak * 2 - city.danger * 6;
                if (item == "settler") {
                    const double bid = value + std::min(4.0, h["food"].num()) - (h["population"].integer() == 2 ? 2 : 0);
                    if (bid > bestSettler) { settlerCity = cid; bestSettler = bid; }
                }
                if (item == "builder" && value > bestWorker) { builder = cid; bestWorker = value; }
                if (h["siege"].flag() && h["domain"].string == "land" && !h["obsolete"].flag()) {
                    const double bid = value - std::min(20, city.border) * .5 + (h["wallMatch"].flag() ? 3 : 0);
                    if (bid > bestBattery) { battery = cid; bestBattery = bid; }
                }
            } else if (type == "found") {
                settleHere[id] = h["settlement"].num();
            } else if (type == "move" && units.count(id)) {
                const auto& unit = *units.at(id);
                int dest = a["tile"].integer();
                if (unit["baseItem"].str(unit["type"].str()) == "settler" && h["danger"].num() == 0 && h["hazardDamage"].num() == 0)
                    settleNext[id] = std::max(settleNext[id], h["settlement"].num());
                if (!war || unit["strength"].num() <= 0 || neighbors.count(dest)) continue;
                int support = 0, cover = 0;
                for (const auto& ally : obs["units"].array) {
                    if (ally["strength"].num() <= 0 || ally["hp"].num() < 40) continue;
                    const int d = distance(dest, ally["tile"].integer());
                    if (d <= 2) ++support;
                    if (d == 1 && ally["canCapture"].flag()) ++cover;
                }
                neighbors[dest] = support;
                screening[dest] = cover;
            } else if ((type == "attack" || type == "cityAttack") && a.contains("targetUnit")) {
                int target = a["targetUnit"].integer(), actor = id < 0 ? -1 - a["city"].integer() : id;
                double loss = h["retaliation"].num() + h["interception"].num();
                if (id >= 0 && (!units.count(id) || loss >= (*units.at(id))["hp"].num() * .6)) continue;
                if (h["expectedDamage"].num() <= 0 || !enemies.count(target)) continue;
                shots[target].push_back({actor, target, h["expectedDamage"].num(), loss});
                ++choices[actor];
            }
        }
        // Greedy set packing: take the cheapest lethal combination, then
        // re-evaluate other targets without the actors already committed.
        for (auto& entry : shots) {
            const double hp = (*enemies.at(entry.first))["hp"].num(100);
            auto efficiency = [&](const Shot& s) {
                return std::min(hp, s.damage) / (1 + s.cost * .065 + .18 * choices.at(s.actor));
            };
            std::stable_sort(entry.second.begin(), entry.second.end(), [&](const Shot& a, const Shot& b) {
                return efficiency(a) > efficiency(b);
            });
        }
        while (!shots.empty() && volley.size() < 128) {
            vector<Shot> best;
            double bestValue = 0;
            for (auto& entry : shots) {
                auto& options = entry.second;
                const auto& victim = *enemies.at(entry.first);
                const double hp = victim["hp"].num(100);
                vector<Shot> team;
                double damage = 0, cost = 0;
                for (const Shot& s : options) {
                    if (volley.count(s.actor)) continue;
                    team.push_back(s);
                    damage += s.damage;
                    cost += 18 + s.cost + choices[s.actor] * 2;
                    if (damage >= hp) break;
                }
                if (damage < hp || team.empty()) continue;
                const double threat = (home(victim["tile"].integer()) <= 3 ? 38 : 0) +
                    (victim["canCapture"].flag() ? 20 : 0) + victim["strength"].num();
                const double value = (65 + threat) / cost;
                if (value > bestValue) { best = team; bestValue = value; }
            }
            if (best.empty()) break;
            for (const Shot& shot : best) volley[shot.actor] = shot.target;
            shots.erase(best.front().target);
        }
    }

    double research(const Json& a) const {
        // Priorities cover the prerequisite closure of the space race. The
        // engine supplies legal nodes and today's (boosted, ahead-of-era) cost.
        static const std::map<string, int> tech = {
            {"pottery",115},{"writing",106},{"mining",100},{"animal",96},{"archery",89},
            {"currency",97},{"masonry",90},{"bronze",87},{"mathematics",86},{"engineering",85},
            {"apprenticeship",84},{"education",83},{"ironwork",80},{"machinery",78},
            {"irrigation",51},{"sailing",61},{"astrology",60},{"celestial",59},{"astronomy",76},
            {"printing",74},{"scientifictheory",72},{"massproduction",70},{"industrial",80},
            {"horseback",62},{"stirrups",64},{"gunpowder",65},{"metalcasting",67},{"steam",76},
            {"electricity",76},{"radio",72},{"computers",76},{"combustion",74},{"flight",76},
            {"refining",78},{"rocketry",100},{"satellites",110},{"internet",81},{"telecommunications",83},
            {"guidance",84},{"advflight",81},{"ballistics",62},{"militarytactics",60},
            {"militaryscience",67},{"rifling",72},{"steel",74},{"atomic",75},{"robotics",108},{"nanotech",120}
        };
        static const std::map<string, int> civics = {
            {"craftsmanship",118},{"workforce",120},{"trade",112},{"empire",110},{"games",99},
            {"state",103},{"drama",97},{"recordedhistory",117},{"feudalism",94},{"civilservice",95},
            {"guilds",100},{"humanism",93},{"exploration",90},{"nationalism",97},{"economy",91},
            {"urbanization",96},{"diplomacy",89},{"enlightenment",92},{"ideology",87},{"media",80},
            {"globalization",83},{"engineeringcorps",73},{"mobilization",85},{"militarytradition",60},
            {"training",65},{"mercenaries",75},{"mysticism",64},{"theology",68},{"suffrage",70}
        };
        const auto& h = a["hint"];
        const auto& item = a["item"].string;
        const bool science = a["type"].string == "research";
        const auto& tree = science ? tech : civics;
        double value = tree.count(item) ? tree.at(item) : 28;
        const double cost = std::max(1.0, h["effectiveCost"].num(h["cost"].num()));
        const double income = std::max(1.0, me["yields"][science ? "science" : "culture"].num());
        const double eta = std::max(0.0, cost - h["progress"].num()) / income;
        if (item == "currency" && net < 3) value += 16;
        if (sailing && oneOf(item, {"sailing","shipbuilding","buttress","cartography"}))
            value = item == "sailing" ? 103 : sites < 6 ? 100 : 69;
        if (mobilize || invasion) {
            if (oneOf(item, {"animal","archery","masonry","engineering","machinery","ironwork","bronze"})) value += 22;
            if (oneOf(item, {"horseback","stirrups","gunpowder","ballistics","militaryscience","rifling","steel",
                            "militarytradition","training","mercenaries","nationalism","mobilization"})) value += 17;
        }
        if (!racing && oneOf(item, {"rocketry","satellites","nanotech","robotics","guidance"})) value -= 50;
        if (me["victory"]["diplomacy"]["enabled"].flag() && me["victory"]["diplomacy"]["points"].integer() >= 19 &&
            oneOf(item, {"futuretech","futurecivic"})) value += 155;
        return value + std::min(9.0, .20 * h["strategicValue"].num()) + h["urgentValue"].num() +
            (h["boosted"].flag() ? 7 : 0) + 34 * std::min(1.0, h["progress"].num() / cost) +
            (me[a["type"].string].string == item ? 17 : 0) - 7.5 * std::log2(1 + eta);
    }

    double plotPrice(const Json& a) const {
        int id = a["tile"].integer(-1);
        if (!tiles.count(id)) return 0;
        const auto& t = *tiles.at(id);
        const auto& y = t["yields"];
        const double output = y["production"].num() * 2.2 + y["food"].num() * 1.6 +
            y["gold"].num() * .7 + y["culture"].num() + y["science"].num() * 1.3;
        return (worked.count(id) ? 2.0 : .55) * output + (!t["improvement"].isNull() ? 6 : 0) +
            (!t["resource"].isNull() ? 9 : 0) + (a.contains("clearResource") ? 8 : 0);
    }

    double produce(const Json& a, double base) const {
        const auto& h = a["hint"];
        const auto& item = a["item"].string;
        const int id = a["city"].integer();
        const auto& c = cities.at(id);
        const double turns = h["turns"].num(10), pace = c.production / peak;
        const double crowding = h["population"].num() + 1 - h["housing"].num();
        const bool cashPoor = net < std::max(4.0, .22 * bill) && cash < 6 * bill + 200;
        const bool borderTown = c.border <= 9 || c.danger > 0;
        const bool crisis = h["defenseUrgency"].num() > 0 || h["captureNeeded"].flag();
        const double time = std::min(95.0, turns * 1.85);
        const double site = h["placementLoss"].num() * 4 + h["siteRisk"].num() + plotPrice(a);
        const double adj = h["adjacency"].num();
        const double bonus = std::clamp(h["cityStateQuest"].num(), 0.0, 25.0);
        if (h["obsolete"].flag()) return base - 65;
        if (oneOf(item, {"satellite","moon","colony","mars_colony","exoplanet"}))
            return !racing || base < -100 ? -950 : 770 + 45 * pace - time;
        if (item == "spaceport")
            return !racing || base < -100 ? -950 : 740 - site - time;
        if (h.contains("spaceAccelerator")) return racing && base > 0 ? 750 - time : -950;

        if (item == "settler") {
            if (settlers || id != settlerCity || count >= 10 || crisis || (invasion && field <= reserve)) return -450;
            if (count >= 4 && (me["spaceStage"].integer() || sites == 0 || turns > 30 ||
                me["victory"]["scoreLimit"]["remaining"].num(500) < turns + 28)) return -450;
            if (count < 3) return 410 - time;
            if (count < 5) return 310 - time - (cashPoor ? 54 : 0) - (war ? 70 : 0);
            return 257 - time - 10 * (count - 5) - (cashPoor ? 60 : 0) - (war ? 90 : 0);
        }
        if (item == "builder") {
            if (id == builder && count == 1 && !improvements && !invasion && base > 0) return 315 - time;
            return base > 0 && improvements < 3 * count ? 151 - time : base;
        }
        if (item == "trader") return base > 0 ? 199 + (cashPoor ? 48 : 0) - time : base;
        if (h["military"].flag()) {
            if (h["domain"].string != "land" || h["airOnly"].flag() || h["recon"].flag())
                return base + (h["surveyVoyage"].flag() && sailing && base > 0 ? 52 : 0);
            const bool gun = h["siege"].flag(), melee = h["canCapture"].flag();
            const double power = std::max(h["strength"].num(), h["ranged"].num());
            if (crisis) return base + (gun ? -75 : 0) + power * 1.4 - 3 * turns + (!melee && !gun ? 24 : 0);
            if (h["surplusMilitary"].flag()) return -500;
            if (cashPoor && !invasion && net < h["upkeep"].num() && field >= reserve) return -80;
            if (gun && mobilize && guns < (war ? 3 : 2) && id == battery && infantry >= 2)
                return 280 + power * .6 - time + (h["wallMatch"].flag() ? 45 : 0);
            if (base < -80 || gun) return base;
            const double quality = power * .9 - turns * 2.5 - h["upkeep"].num() * 1.6;
            const bool missing = melee ? infantry < 2 || infantry < bows : bows < 2 || bows < infantry;
            if (base >= 380) return base + quality + (missing ? 28 : 0);
            if (mobilize && field < std::max(7, count + 5) && net >= h["upkeep"].num())
                return 205 + quality + (missing ? 37 : 0) + (borderTown ? 15 : 0);
            if (field < reserve || c.danger || (count >= 2 && bows == 0 && !melee))
                return 174 + quality + (missing ? 24 : 0);
            return std::min(base, 95.0) + quality * .4 - (cashPoor ? 80 : 0);
        }
        if (item == "walls") return (c.danger ? 325 : borderTown ? 230 : war ? 190 : 104) - time;
        if (item == "repair_outer_defenses" || item == "steelwalls" || item == "renaissancewalls" || item == "medievalwalls")
            return base + (borderTown ? 72 : 0);
        if (item == "barracks" && !borderTown && !war) return base - 40;
        if (h["kind"].string == "wonder") {
            static const std::map<string,int> payoff = {
                {"greatlibrary",281},{"oxford",318},{"observatory",277},{"hanging_gardens",205},
                {"pyramids",190},{"colosseum",222},{"halicarnassus",189},{"nalanda",235},
                {"sankore_madrasa",232},{"ruhr_valley",265},{"weiyang_palace",218},
                {"hoover_dam",253},{"forbidden",201},{"empire_state",211},{"machu_picchu",196},
                {"terracotta_army",166},{"brandenburg_gate",200},{"great_zimbabwe",195},
                {"teotihuacan_sun_pyramid",203},{"venetian_arsenal",123}
            };
            double value = payoff.count(item) ? payoff.at(item) : std::min(158.0, base + 9);
            if (item == "venetian_arsenal" && sailing) value = 210;
            if (me["victory"]["diplomacy"]["enabled"].flag()) {
                if (item == "statue_of_liberty") value = 330;
                if (item == "potala_palace" || item == "mahabodhi_temple") value = 217;
            }
            if (item == "terracotta_army" && mobilize && field >= 5) value += 70;
            if (item == "petra" || item == "chichen_itza") value += std::min(40.0, h["wonderUtility"].num());
            return value - site - time - std::min(90.0, 5 * (turns - fastest.at(item))) -
                (count < 3 ? 75 : 0) - (invasion ? 44 : 0) + 13 * pace;
        }
        double value;
        if (item == "monument") value = count <= 3 ? 181 : 139;
        else if (item == "granary") value = 132 + (crowding >= 0 ? 67 : 0) + (h["food"].num() <= 2 ? 46 : 0);
        else if (item == "watermill") value = 202;
        else if (item == "campus") value = 211 + 10 * adj + (campuses == 0 ? 30 : 0);
        else if (item == "library") value = 197;
        else if (item == "university" || item == "lab" || item == "nuclear") value = 226;
        else if (item == "industrial") value = 203 + adj * 9 + 26 * pace;
        else if (item == "workshop" || item == "factory") value = 222 + pace * 17;
        else if (item == "commercial" || item == "harbor")
            value = 158 + (cashPoor ? 108 : 0) + 8 * adj + (item == "harbor" && sailing ? 13 : 0);
        else if (item == "market" || item == "bank" || item == "exchange") value = 154 + (cashPoor ? 108 : 0);
        else if (item == "lighthouse" || item == "shipyard") value = 180 + (cashPoor ? 22 : 0);
        else if (item == "govplaza") value = 165 + c.cluster * 5;
        else if (item == "ancestralhall" && count < 6) value = 220;
        else if (item == "holy") value = (holy == 0 ? 176 : 91) + adj * 8;
        else if (item == "shrine" || item == "temple") value = 143;
        else if (item == "theater") value = 123 + adj * 8;
        else if (oneOf(item, {"aqueduct","sewer","neighborhood"})) value = crowding >= 0 ? 160 : 55;
        else if (item == "research") value = racing && has(me["techs"], "rocketry") ? 110 : 44;
        else return base + bonus * .2 - plotPrice(a);
        if (!racing && oneOf(item, {"campus","library","university","lab","nuclear"})) value -= 26;
        return value + bonus - time - site;
    }

    double diplomacy(const Json& a, double base) const {
        const auto& h = a["hint"];
        const int rival = a["player"].integer(-1);
        if (a["type"].string == "war") {
            if (war || invasion || !mobilize || field < std::max(5, count + 2) || readyMelee < 2 || cash < bill * 3 ||
                !h["landTarget"].flag() || h["distance"].num(99) > 18) return -500;
            const double ratio = h["ratio"].num() + .25 * std::clamp(h["technologyGap"].num(), -2.0, 2.0);
            const bool batteryReady = readyGuns >= 1 || (h["knownEra"].integer() == 0 && border <= 7);
            const bool dominant = !racing || policy["goal"].string == "domination";
            const bool expedition = dominant && h["powerRatio"].num() > 1.8 && readyGuns >= 2 && field >= 9;
            if (!batteryReady || (!expedition && ratio < (dominant ? 1.12 : 1.35)) || h["supplyPenalty"].num() > 15) return -250;
            return 410 + h["opportunity"].num() + (front == rival ? 25 : 0);
        }
        if (a["type"].string == "sendEnvoy" && !h["jointWar"].flag()) {
            if (h["duration"].num() > 10 && (h["ourPower"].num() < .78 * h["theirPower"].num() ||
                (net < 0 && cash < bill * 3))) return 360;
        }
        if ((!racing || policy["goal"].string == "domination" || (front == rival && mobilize)) &&
            oneOf(a["type"].string, {"friendship","typedAlliance","openBorders"}))
            return -250;
        return base;
    }

    double battle(const Json& a, double base) const {
        const auto& h = a["hint"];
        const bool city = a["type"].string == "cityAttack";
        const int id = city ? -1 - a["city"].integer() : a["unit"].integer();
        const double hp = city ? 200 : (*units.at(id))["hp"].num(100);
        const double loss = h["retaliation"].num() + h["interception"].num();
        const double damage = h["expectedDamage"].num();
        if (a.contains("targetCity")) {
            if (h["captureNow"].flag() || base >= 400) return base + 100;
            if (!h["ranged"].flag() && loss > hp * .56 && damage < a["health"].num()) return base - 275;
            if (h["siege"].flag() && damage >= 10 && h["supportCapturers"].num() > 0) return base + 195;
            if (damage <= 2 && h["walls"].num() > 2 && !h["ranged"].flag()) return base - 145;
            return base;
        }
        const int target = a["targetUnit"].integer();
        if (volley.count(id) && volley.at(id) == target) return 435 + damage - loss;
        if (h["civilianCapture"].flag()) return base + 115;
        if (loss >= hp * .7 && loss > damage) return base - 215;
        if (loss == 0 && damage > 0 && !h["consumable"].flag())
            return std::max(base, 263 + damage + (damage >= a["health"].num(100) ? 74 : 0));
        return base + std::clamp(damage - 1.5 * loss, -60.0, 45.0);
    }

    double movement(const Json& a, double base) const {
        const int id = a["unit"].integer(), tile = a["tile"].integer();
        const auto& u = *units.at(id);
        const auto& h = a["hint"];
        const auto kind = u["baseItem"].str(u["type"].str());
        if (!h["captureCity"].isNull() || h["trafficYield"].flag() || h["envoyPassage"].flag()) return base;
        const double danger = h["incomingDamage"].num(), hp = u["hp"].num(100);
        if (kind == "settler") {
            if (h["danger"].num() > 0 || h["hazardDamage"].num() > 0) return base - 135;
            const double quality = h["settlement"].num(-100);
            if (quality > 30 && (!settleHere.count(id) || quality > settleHere.at(id) + 18))
                return std::max(base, 144 + quality * 1.2 - home(tile) * 1.4);
            return base;
        }
        if (u["strength"].num() <= 0 || h.contains("engineerPriority")) return base;
        if (danger > hp * .75 && danger > h["currentIncomingDamage"].num()) return base - 230;
        if (h["village"].flag() && danger < hp * .4) return base + 185;
        if (h["camp"].flag() && danger < hp * .45) return base + 150;
        if (!war && !h["defenseDuty"].flag() && h["danger"].num() == 0) {
            if (oneOf(kind, {"scout","skirmisher","ranger","specops"}) || u["domain"].string == "sea")
                return base + 6 * h["exploration"].num() + 8 * std::clamp(h["surveyProgress"].num(), -2.0, 2.0);
            const int here = u["tile"].integer();
            if (hp >= 70 && u["domain"].string == "land" && approach.count(here) && approach.count(tile) &&
                !h["localCombat"].flag() && !h["quietHomeGuard"].flag() && !h.contains("frontRole")) {
                const int gain = approach.at(here) - approach.at(tile);
                if (approach.at(here) > 3 && gain > 0) return 122 + 17 * gain;
                if (approach.at(here) <= 3) {
                    const int edge = distance(here, objective) - distance(tile, objective);
                    if (approach.at(tile) <= 3 && edge > 0 && tile != rally) return 93 + 9 * edge;
                    return -110;
                }
            }
            if (count <= 2 && home(tile) <= 6 && h["exploration"].num() > 0) return base + h["exploration"].num() * 3;
        }
        if (war && neighbors.count(tile) && !h["defenseDuty"].flag() && !h["quietHomeGuard"].flag() &&
            (h["siegeProgress"].num() > 0 || h["localCombat"].flag())) {
            const int friends = neighbors.at(tile) - (distance(u["tile"].integer(), tile) <= 2);
            if (friends == 0 && danger > 0) return base - 120;
            if (u["ranged"].flag() && screening.at(tile) > 0 && danger < hp * .4) base += 36;
            base += 9 * std::min(3, friends) - std::min(95.0, danger * 1.4);
        }
        return base;
    }

    double score(const Json& a, double base) const {
        const auto& type = a["type"].string;
        const auto& item = a["item"].string;
        const auto& h = a["hint"];
        if (type == "research" || type == "civic") return research(a);
        if ((type == "produce" || type == "assignGovernor") && !cities.count(a["city"].integer())) return base;
        if (a.contains("unit") && !units.count(a["unit"].integer())) return base;
        if (type == "produce") return produce(a, base);
        if (type == "attack" || type == "cityAttack") return battle(a, base);
        if (type == "move" || type == "jump") return movement(a, base);
        if (type == "found" && !h["first"].flag()) {
            const int id = a["unit"].integer();
            return settleNext.count(id) && settleNext.at(id) > h["settlement"].num() + 18 ? base : 370;
        }
        if (type == "trainVeteran" && base > 0) {
            if (oneOf(item, {"volley","tortoise","shells","ambush","caparison","bombardment_sea","strafing","dogfight"}))
                return base + 62;
            if (oneOf(item, {"battlecry","expert_crew","incendiary"})) return base + 36;
        }
        if (type == "trade") {
            const auto& y = h["yields"];
            return base + (net < 6 ? 4 : 1) * y["gold"].num() + y["production"].num() * 4 +
                y["science"].num() * 3 + y["food"].num() * 2;
        }
        if (type == "sendCityEnvoy" && envoyValue.count(a["state"].integer()))
            return base * .6 + envoyValue.at(a["state"].integer());
        if (type == "spyMission" && base > 0 && a["mission"].string == "technology" && racing)
            return base + 46;
        if (type == "assignGovernor") {
            const auto& city = cities.at(a["city"].integer());
            if (a["governor"].string == "gov_engineer") return 300 + city.production + 6 * city.cluster;
            if (a["governor"].string == "gov_educator") return 300 + city.science;
        }
        if (type == "appointGovernor" || type == "promoteGovernor") {
            const auto& g = a["governor"].string;
            if (g == "gov_engineer") return type == "appointGovernor" ? 144 :
                oneOf(a["promotion"].string, {"b","bb","c"}) ? 139 : 90;
            if (g == "gov_educator") return type == "appointGovernor" ? 130 : 101;
        }
        if (type == "purchase") {
            // Buying a unit does not clear its production. Never double-buy
            // a settler; accelerate real buildings when cash would sit idle.
            if (item == "settler") return -150;
            if (!h["unit"].flag() && h["remaining"].num() >= 2 && !invasion &&
                cash > bill * 6 + h["goldCost"].num() * 3 && h["defenseUrgency"].num() <= 0) return 185;
            if (base > 0 && h["remaining"].num() < 5 && !invasion &&
                cash < bill * 5 + h["goldCost"].num() && !oneOf(item, {"builder","trader"})) return -75;
        }
        if (type == "recruitFaith" && h["religionOwner"].integer(-1) == me["id"].integer() &&
            h["defenseUrgency"].num() <= 0 && h["religiousUnits"].integer() < 2 &&
            oneOf(item, {"apostle","missionary"})) return item == "apostle" ? 162 : 143;
        if (oneOf(type, {"war","sendEnvoy","friendship","typedAlliance","openBorders"})) return diplomacy(a, base);
        return base;
    }
};

// civ::run passes a fresh copy of the callback to each civ::decide. Shares a
// plan only across candidates of that observation, even on same-turn retries.
struct Director {
    std::optional<Plan> plan;
    double operator()(const Json& obs, const Json& action, double base) {
        if (!plan) plan.emplace(obs);
        return plan->score(action, base);
    }
};
} // namespace eclipse

int main() {
    civ::Strategy profile;
    profile.science = 2.65;
    profile.industry = 2.35;
    profile.commerce = 1.75;
    profile.growth = 1.8;
    profile.culture = 1.3;
    profile.aggression = 1.55;
    profile.naval = 1.1;
    profile.maxCities = 10;
    return civ::run(profile, eclipse::Director{});
}
