// ============================================================================
//  TYPHON  -  grand.hpp
//  Grand strategy: where to settle, how large the army must be, whom to
//  devour next and when to strike. Everything here is derived from what the
//  seat can legitimately see.
//  Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh
// ============================================================================
#pragma once
#include "brain.hpp"

namespace typhon {

struct Site { int tile = -1; double score = 0; };

struct Dossier {                 // what we believe about one rival
    const Rival* rival = nullptr;
    J brief;                     // the engine's public relation summary for this rival (any action hint carrying it)
    const Act* declare = nullptr;
    double theirPower = 0, ourPower = 0;
    int nearest = FAR;           // tiles between our closest cities
    int targetCity = -1;         // their city we would hit first
    int targetTile = -1;
    int travel = FAR;            // march cost from our land to that city
    int cities = 0;
    double appeal = -1e9;
};

struct Strategy {
    std::vector<Site> sites;                 // settle sites, best first
    std::vector<float> siteValue;            // per tile: value as a city site, very negative when illegal
    std::vector<int> homeField;              // travel cost to our nearest city
    std::vector<Dossier> dossiers;
    int wantFighters = 3;                    // desired number of land fighters
    int wantBuilders = 1;
    int wantSettlers = 0;                    // settlers still worth producing right now
    int backlog = 0;                         // plots waiting for a builder
    bool wallsAhead = false;                 // the objective has walls
    int wallLevel = 0;                       // 1 ancient .. 4 modern; towers help against 1-2, rams against 1
    bool spaceRace = false;                  // we are close enough to race for the stars
    bool cultureRace = false;                // our tourism is within reach of a cultural victory
    double cultureRatio = 0;                 // visiting tourists / target
    int cultureThreat = -1;                  // rival about to win by culture
    bool rich = false;                       // income comfortably exceeds payroll
    int objectiveTile = -1;                  // tile of the objective city during a war
    int objectiveCity = -1;
    int stagingTile = -1;                    // where the field army gathers
    std::vector<int> enemiesAtWar;           // living rivals we are fighting
    std::unordered_set<int> prey;            // neighbours we intend to eat: no treaties of friendship with them
    double unitUpkeep = 4;                   // gold per fighter and period
    double standardTurn = 0;                 // turn count normalised to standard speed

    // ---- settle sites -------------------------------------------------------
    static bool improvable(const World& w, const Tile& t) {
        if (!t.known || t.owner != w.myId || t.cityId >= 0 || !t.district.empty() || t.fort || t.wonder || t.mountain) return false;
        if (!t.improvement.empty() && !t.pillaged) return false;
        if (t.pillaged) return true;
        const std::string_view r = t.resource;
        if (t.water) return (r == "fish" || r == "crabs" || r == "turtles") && w.hasTech("sailing");
        if (!t.feature.empty()) {
            if (r == "horses" && (t.feature == "forest" || t.feature == "jungle")) return w.hasTech("animal");
            if (r == "deer") return w.hasTech("animal");
            if (r.empty() && (t.feature == "forest" || (t.feature == "jungle" && w.hasTech("massproduction")))) return w.hasTech("machinery");
            return false;
        }
        if (!r.empty()) {
            if (anyOf(r, {"wheat"})) return true;
            if (anyOf(r, {"cattle", "horses"})) return w.hasTech("animal");
            if (anyOf(r, {"stone"})) return w.hasTech("masonry");
            if (anyOf(r, {"spices", "silk"})) return w.hasTech("irrigation");
            if (anyOf(r, {"oil"})) return w.hasTech("combustion");
            if (anyOf(r, {"copper", "iron", "gold", "gems", "uranium", "niter", "coal", "aluminum"})) return w.hasTech("mining");
            return false;
        }
        if (t.hill) return w.hasTech("mining");
        return t.terrain == "grass" || t.terrain == "plains";
    }
    static double plotAppeal(const Tile& t) {
        double v = t.worth();
        if (!t.resource.empty()) v += anyOf(t.resource, {"wheat", "cattle", "deer", "fish", "crabs", "stone", "copper"}) ? 1.5 : 3.5;
        if (t.mountain) v += 0.6;            // campus and holy-site adjacency
        return v;
    }
    void scout(Ctx& c) {
        World& w = c.w;
        std::vector<int> homes; for (const City& city : w.cities) homes.push_back(city.tile);
        if (homes.empty()) for (const Unit* s : c.settlers) homes.push_back(s->tile);
        homeField = w.field(homes, w.canEmbark ? World::Mode::LandOrSea : World::Mode::Land, true, 60);

        std::vector<char> blocked(w.tiles.size(), 0);
        auto block = [&](int tile) { if (w.valid(tile)) w.eachInRange(tile, 3, [&](int id) { blocked[id] = 1; }); };
        for (const City& city : w.cities) block(city.tile);
        for (const ForeignCity& f : w.foreign) block(f.tile);
        // City-state capitals count as cities for the spacing rule.
        for (const Tile& t : w.tiles) if (t.known && t.cityState && t.cityId >= 0) block(t.id);

        std::vector<Site> all;
        siteValue.assign(w.tiles.size(), -1e9f);
        const int reach = w.cities.empty() ? 3 : 9;
        for (const Tile& t : w.tiles) {
            if (!t.known || t.water || t.mountain || t.wonder || t.fort || !t.district.empty() || t.cityState || blocked[t.id]) continue;
            if (t.owner != NOBODY && t.owner != w.myId) continue;
            if (homeField[t.id] >= FAR) continue;
            const int home = w.cities.empty() ? w.dist(t.id, homes.front()) : w.nearestCityDist(t.id);
            if (home > reach) continue;
            double score = 0; int unknown = 0;
            w.eachInRange(t.id, 3, [&](int id) {
                const Tile& n = w.tiles[id];
                const int d = w.dist(t.id, id);
                if (!n.known) { ++unknown; score += d <= 2 ? 1.6 : 0.5; return; }
                if (n.owner != NOBODY && n.owner != w.myId) { score -= d <= 2 ? 1.2 : 0.2; return; }   // not ours to work
                const double weight = d <= 1 ? 1.0 : d == 2 ? 0.85 : 0.3;
                score += plotAppeal(n) * weight * (n.owner == w.myId && n.territoryCity >= 0 ? 0.55 : 1.0);
            });
            if (t.river) score += 12;
            bool coast = false; w.eachNeighbor(t.id, [&](int id) { if (w.tiles[id].known && w.tiles[id].water) coast = true; });
            if (coast) score += t.river ? 2 : 6;
            if (t.hill) score += 2;
            if (t.terrain == "desert" || t.terrain == "snow") score -= 14; else if (t.terrain == "tundra") score -= 7;
            if (!w.cities.empty()) score += home <= 5 ? 5 : home == 6 ? 2 : -3.5 * (home - 6);
            int rivalNear = FAR; for (const ForeignCity& f : w.foreign) if (!f.cityState) rivalNear = std::min(rivalNear, w.dist(t.id, f.tile));
            if (rivalNear <= 5) score -= 9; else if (rivalNear <= 7) score += 4;     // contest borders, but not under their walls
            if (c.perilAt(t.id) > 0) score -= 25;
            score -= homeField[t.id] * 0.35;
            siteValue[t.id] = static_cast<float>(score);
            if (score > 26) all.push_back({t.id, score});
        }
        std::sort(all.begin(), all.end(), [](const Site& a, const Site& b) { return a.score > b.score; });
        for (const Site& s : all) {
            bool clash = false;
            for (const Site& kept : sites) if (w.dist(s.tile, kept.tile) < 4) { clash = true; break; }
            if (!clash) sites.push_back(s);
            if (sites.size() >= 12) break;
        }
    }

    // ---- census of work for builders ---------------------------------------
    void surveyLand(Ctx& c) {
        const World& w = c.w;
        double load = 0;
        for (const Tile& t : w.tiles) {
            if (!improvable(w, t)) continue;
            const int d = w.nearestCityDist(t.id);
            if (d > 3) continue;
            load += !t.resource.empty() ? 1.6 : d <= 2 ? 1.0 : 0.4;
        }
        backlog = static_cast<int>(load);
        const int cities = static_cast<int>(w.cities.size());
        wantBuilders = std::min({5, std::max(1, (cities + 1) / 2 + (backlog > 14 ? 1 : 0)), (backlog + 2) / 3});
        if (cities == 0) wantBuilders = 0;
    }

    // ---- rivals --------------------------------------------------------------
    void brief(Ctx& c) {
        World& w = c.w;
        const int cities = static_cast<int>(w.cities.size());
        for (const Rival& r : w.rivals) {
            if (!r.alive) continue;
            Dossier d; d.rival = &r;
            for (const Act& a : w.acts) {
                if (a.player != r.id) continue;
                if (a.type == "war" && !d.declare) d.declare = &a;
                if (d.brief.missing() && a.h["theirPower"].isNumber()) d.brief = a.h;
            }
            d.theirPower = d.brief["theirPower"].num(std::max(60.0, r.cities * 55.0));
            d.ourPower = d.brief["ourPower"].num(c.armyPower);
            for (const ForeignCity& f : w.foreign) {
                if (f.owner != r.id || !w.valid(f.tile)) continue;
                ++d.cities;
                const int gap = w.nearestCityDist(f.tile);
                // Prefer the closest city; among equals the smaller, less fortified one.
                const double cost = gap + f.walls / 60.0 + (f.wallLevel >= 3 ? 6 : 0) + f.pop * 0.15 + (homeField[f.tile] >= FAR ? 40 : homeField[f.tile] * 0.4);
                if (d.targetCity < 0 || cost < d.travel) { d.targetCity = f.id; d.targetTile = f.tile; d.travel = static_cast<int>(cost); }
                d.nearest = std::min(d.nearest, gap);
            }
            if (d.targetCity >= 0 && cities > 0) {
                const bool reachable = homeField[d.targetTile] < FAR;
                const double ratio = (c.armyPower + 1) / (d.theirPower + 30);
                d.appeal = (reachable ? 40 : -200) - d.nearest * 4.0 + std::min(3.0, ratio) * 22 + std::min(8, d.cities) * 4
                    + (r.war ? 60 : 0) + (r.friendly ? -80 : 0) + (r.allied ? -400 : 0);
                // The leader of the pack must not be allowed to run away with the game.
                double top = 0; for (const Rival& o : w.rivals) if (o.alive) top = std::max(top, o.score);
                if (r.score >= top && r.score > 0) d.appeal += 10;
                if (r.spaceStage >= 2) d.appeal += 25 + (r.spaceStage >= c.me()["spaceStage"].i32() ? 45 : 0);

            }
            dossiers.push_back(d);
            if (r.war) enemiesAtWar.push_back(r.id);
        }
    }
    // The two most tempting neighbours stay outside our circle of friends, whatever they offer.
    void markPrey(const World& w) {
        std::vector<const Dossier*> ranked;
        for (const Dossier& d : dossiers) {
            if (d.targetCity < 0 || d.rival->allied || d.nearest > 14 || homeField[d.targetTile] >= FAR) continue;
            ranked.push_back(&d);
        }
        auto raw = [](const Dossier* d) { return d->appeal + (d->rival->friendly ? 80 : 0); };
        std::sort(ranked.begin(), ranked.end(), [&](const Dossier* a, const Dossier* b) { return raw(a) > raw(b); });
        const std::size_t keep = w.rivals.size() >= 5 ? 2 : 1;
        for (std::size_t i = 0; i < ranked.size() && i < keep; ++i) prey.insert(ranked[i]->rival->id);
    }
    const Dossier* dossier(int id) const { for (const Dossier& d : dossiers) if (d.rival->id == id) return &d; return nullptr; }

    // ---- army size and the war plan -----------------------------------------
    void plan(Ctx& c) {
        World& w = c.w; Memory& m = c.mem;
        const int cities = static_cast<int>(w.cities.size());
        standardTurn = w.turn / w.pace;
        J fin = c.me()["finance"];
        const double paid = std::max(1.0, fin["paidUnits"].num(1));
        unitUpkeep = std::max(2.0, w.upkeep / paid);
        rich = w.netGold > std::max(8.0, w.grossGold * 0.25) || w.gold > 400 * w.pace * 4;

        // Culture: how close are we, and is somebody else about to get there first?
        {
            J mine = c.me()["victory"]["culture"];
            cultureRatio = mine["tourism"].num() / std::max(1.0, mine["target"].num(1));
            cultureRace = cultureRatio >= 0.35 && standardTurn >= 70;
            for (const Rival& r : w.rivals) if (r.alive && !r.war && r.tourism / r.tourismTarget >= 0.88 && r.tourism >= 20) cultureThreat = r.id;
        }
        // Detect captures and losses since the last turn.
        if (c.firstPassOfTurn) {
            m.citiesSeen = cities;
        }

        // Keep or drop the current victim.
        const Dossier* victim = m.victim >= 0 ? dossier(m.victim) : nullptr;
        if (m.victim >= 0 && (!victim || !victim->rival->alive || victim->targetCity < 0 || victim->rival->allied)) { m.victim = -1; m.warPhase = 0; m.defensive = 0; victim = nullptr; }
        if (victim && m.warPhase == 2 && !victim->rival->war) { m.grudge[m.victim] = w.turn; m.victim = -1; m.warPhase = 0; m.defensive = 0; victim = nullptr; }   // peace was made
        // A war that was forced on us turns into a counter-offensive only from a position of clear strength.
        bool counter = false;
        if (victim && m.defensive) {
            counter = c.armyPower >= victim->theirPower * 2.0 && victim->nearest <= 8 && !c.homeInvaded;
            if (counter && standardTurn >= 125) m.defensive = 0;
        }
        const bool offensive = victim && !m.defensive;

        // Someone attacked us: fight the nearest aggressor first.
        if (!victim || !victim->rival->war) {
            const Dossier* aggressor = nullptr;
            for (const Dossier& d : dossiers) if (d.rival->war && d.targetCity >= 0 && (!aggressor || d.nearest < aggressor->nearest)) aggressor = &d;
            if (aggressor) { m.victim = aggressor->rival->id; m.warPhase = 2; m.defensive = 1; if (!m.warSince || m.warCity < 0) m.warSince = w.turn; m.lastGain = std::max(m.lastGain, w.turn - 2); victim = aggressor; }
        }

        // Pick prey once the core of the empire stands.
        const bool coreBuilt = cities >= 5 || (cities >= 3 && sites.empty() && c.settlers.empty());
        const bool settled = (coreBuilt && standardTurn >= 125) || standardTurn >= 175;
        if (!victim && settled && cities > 0) {
            const Dossier* best = nullptr;
            for (const Dossier& d : dossiers) {
                if (d.targetCity < 0 || d.rival->allied || d.rival->friendly) continue;
                { auto last = m.grudge.find(d.rival->id); if (last != m.grudge.end() && (w.turn - last->second) / w.pace < 160 && d.rival->spaceStage < 2) continue; }
                const bool racer = d.rival->spaceStage >= 2 && d.rival->spaceStage >= c.me()["spaceStage"].i32();
                if (d.nearest > (racer ? 16 : 9) || homeField[d.targetTile] > (racer ? 48 : 26)) continue;
                // A real predator does not pick fair fights: strike only with a clear edge over what they can field.
                if (c.armyPower < d.theirPower * (racer ? 1.25 : 2.0)) continue;
                int scouted = 0; w.eachInRange(d.targetTile, 2, [&](int id) { if (w.tiles[id].known) ++scouted; });
                if (scouted < 12) continue;                          // never march on a city we have not looked at
                if (!best || d.appeal > best->appeal) best = &d;
            }
            if (best && best->appeal > 0 && !cultureRace) { m.victim = best->rival->id; m.warPhase = 1; m.warSince = w.turn; m.warCity = -1; victim = best; }
        }

        // Army size. In peace: enough to hold the frontier plus a mobile reserve that grows with the realm.
        double want = cities * 0.5 + 2 + std::min(4.0, standardTurn / 100.0);
        if (cities <= 1) want = standardTurn < 25 ? 2 : 3;
        for (const CityWatch& cw : c.watch) want += std::min(3.0, cw.danger());
        double pressure = 0;
        for (const Dossier& d : dossiers) {
            if (d.rival->allied) continue;
            const double risk = d.brief["borderPressure"].num() * 0.02 + d.brief["militaryPressure"].num() * 0.1;
            if (d.nearest <= 10) pressure = std::max(pressure, d.theirPower / std::max(25.0, c.bestStrength) * (d.rival->friendly ? 0.25 : 0.55) + risk);
        }
        want += std::min(8.0, pressure);
        // The war chest: once prey is chosen, everything the treasury can pay for marches.
        const double share = offensive ? (victim->rival->war ? 0.72 : 0.62) : 0.4;
        const double savings = std::max(0.0, w.gold - 150 * w.pace * 4) / (30.0 * std::max(0.25, w.pace));
        const int payroll = static_cast<int>(std::floor((w.grossGold * share + savings) / unitUpkeep));
        if (victim && m.defensive) want += 2 + std::min(4.0, cities * 0.3);          // hold the line, do not bleed the economy
        if (offensive) {
            const double perUnit = std::max(20.0, c.landFighters ? c.armyPower / c.landFighters : c.bestStrength);
            double strike = victim->theirPower * 1.8 / perUnit + cities * 0.6 + 4;
            strike = std::max(strike, 8.0 + cities);
            want = std::max(want, std::min(strike, want + 6.0 + cities * 0.4));
            if (payroll > want) want += std::min(4.0, (payroll - want) * 0.25);     // a full vault buys a few more
        }
        // Payroll ceiling: never recruit into bankruptcy.
        const double headroom = w.grossGold * 0.9 - w.upkeep + savings;
        const int affordable = c.landFighters + c.queuedFighters + static_cast<int>(std::floor(headroom / unitUpkeep));
        const int floorGuard = std::min(cities + 1, c.landFighters + c.queuedFighters + (c.homeInvaded ? 2 : 0));
        wantFighters = std::max({2, floorGuard, std::min(static_cast<int>(std::ceil(want)), affordable)});
        if (c.homeInvaded) wantFighters = std::max(wantFighters, std::min(static_cast<int>(std::ceil(want)), c.landFighters + c.queuedFighters + 2));

        // Settlers: one per good site, at most two on the road early and three later.
        const int owned = cities + static_cast<int>(c.settlers.size()) + c.queuedSettlers;
        const int room = std::max(0, c.cityCap - owned);
        const int marching = static_cast<int>(c.settlers.size()) + c.queuedSettlers;
        const int parallel = cities >= 4 ? 3 : 2;
        const int open = std::max(0, static_cast<int>(sites.size()) - marching);
        wantSettlers = c.homeInvaded ? 0 : std::max(0, std::min({room, open, parallel - marching}));
        if (cities == 0) wantSettlers = 0;

        // Objective and staging area.
        if (victim) {
            // Prefer a stable objective; re-pick when it fell or vanished.
            if (m.warCity >= 0 && w.city(m.warCity)) m.lastGain = w.turn;          // the objective is ours now: the war pays
            const ForeignCity* objective = m.warCity >= 0 ? w.foreignCity(m.warCity) : nullptr;
            if (!objective || objective->owner != victim->rival->id) { m.warCity = victim->targetCity; objective = w.foreignCity(m.warCity); }
            if (objective && victim->nearest <= 16 && !m.defensive) { objectiveCity = objective->id; objectiveTile = objective->tile; wallsAhead = objective->walls > 0; wallLevel = wallsAhead ? std::max(1, objective->wallLevel) : 0; }
            const City* base = objectiveTile >= 0 ? w.nearestCity(objectiveTile) : nullptr;
            if (base) stagingTile = base->tile;
            m.staging = stagingTile;
        } else {
            // In peace the reserve waits at the city closest to foreign land.
            const City* base = nullptr; int best = FAR;
            for (const City& city : w.cities) for (const ForeignCity& f : w.foreign) {
                if (f.cityState) continue;
                const int d = w.dist(city.tile, f.tile);
                if (d < best) { best = d; base = &city; }
            }
            stagingTile = base ? base->tile : w.capitalTile;
            m.staging = stagingTile;
            for (const ForeignCity& f : w.foreign) if (f.walls > 0 && !f.cityState) wallsAhead = true;
        }

        // The space race opens once the rocket programme is within reach.
        spaceRace = w.hasTech("rocketry") || w.hasTech("satellites") || c.me()["spaceStage"].i32() > 0;
    }

    void run(Ctx& c) { scout(c); surveyLand(c); brief(c); markPrey(c.w); plan(c); }
};

} // namespace typhon
