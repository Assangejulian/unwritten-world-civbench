// ============================================================================
//  TYPHON  -  field.hpp
//  Everything that walks: settlers, builders, scouts, support units and the
//  army. The army module plans focus fire for the whole force at once and
//  then moves every remaining unit toward its duty.
//  Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh
// ============================================================================
#pragma once
#include "empire.hpp"

namespace typhon {

class Field {
public:
    Field(Ctx& ctx, Strategy& strategy) : c(ctx), w(ctx.w), s(strategy) {}
    void run() {
        colonists();
        workers();
        explorers();
        specialists();
        refit();
        garrisons();
        campaign();
        volleys();
        manoeuvre();
        fleets();
        housekeeping();
    }

private:
    Ctx& c; World& w; Strategy& s;
    std::map<long long, std::vector<int>> fieldCache;
    std::unordered_map<int, double> hurt;          // foe id -> damage already assigned this pass
    std::unordered_map<int, double> wallHurt, cityHurt;
    std::unordered_set<int> cityTaken;             // enemy cities a unit is already entering
    std::unordered_map<int, bool> storm;           // enemy city -> the force in contact can break it within two turns
    std::unordered_set<int> guards;                // fighters bound to a city
    bool assault = false;                          // the army is committed against the objective

    const std::vector<int>& fieldTo(int tile, World::Mode mode) {
        const long long key = static_cast<long long>(tile) * 4 + static_cast<int>(mode);
        auto it = fieldCache.find(key);
        if (it == fieldCache.end()) it = fieldCache.emplace(key, w.field({tile}, mode, false, 300)).first;
        return it->second;
    }
    const std::vector<int>& fieldFor(const Unit& u, int tile) { return fieldTo(tile, w.modeOf(u)); }
    const Act* actOf(const Unit& u, std::string_view type) const { return c.find(w.actsOfUnit(u.id), type); }
    // Generic safety term for a move: never walk into a killing ground.
    double risk(const Unit& u, const Act& a, double weight = 0.2) const {
        const double incoming = a.h["incomingDamage"].num();
        // Scratches are the price of marching: only real punishment weighs on a step, and a killing ground forbids it.
        double cost = std::max(0.0, incoming - 10.0) * weight;
        if (incoming >= u.hp * 0.85) cost += 500;
        return cost;
    }
    bool fleeIfHunted(const Unit& u, double priority) {
        // Civilians under threat run for the nearest friendly city.
        const bool hunted = c.perilAt(u.tile) > 0;
        if (!hunted || w.cities.empty()) return false;
        const Act* best = nullptr; double bestCost = 1e18;
        for (int i : w.actsOfUnit(u.id)) {
            const Act& a = w.acts[i];
            if (a.type != "move" || !w.valid(a.tile) || c.taken[a.tile]) continue;
            const double cost = c.perilAt(a.tile) * 3 + a.h["danger"].num() * 60 + a.h["rangedThreat"].num() * 30 + s.homeField[a.tile];
            if (cost < bestCost) { bestCost = cost; best = &a; }
        }
        if (best && bestCost < c.perilAt(u.tile) * 3 + s.homeField[u.tile]) { c.order(*best, priority); return true; }
        return false;
    }

    // ------------------------------------------------------------------ settlers
    void colonists() {
        Memory& m = c.mem;
        std::set<int> claimed;
        for (const Unit* p : c.settlers) { auto it = m.settle.find(p->id); if (it != m.settle.end()) claimed.insert(it->second); }
        auto siteStillGood = [&](int tile) {
            if (!w.valid(tile)) return false;
            const Tile& t = w.tiles[tile];
            if (!t.known || t.water || t.mountain || (t.owner != NOBODY && t.owner != w.myId)) return false;
            for (const City& city : w.cities) if (w.dist(tile, city.tile) < 4) return false;
            for (const ForeignCity& f : w.foreign) if (w.dist(tile, f.tile) < 4) return false;
            return c.perilAt(tile) <= 0;
        };
        for (auto it = m.settle.begin(); it != m.settle.end();) { if (!w.unit(it->first)) { m.settleSince.erase(it->first); it = m.settle.erase(it); } else ++it; }
        for (const Unit* p : c.settlers) {
            const Unit& u = *p;
            if (!c.canOrder(u)) continue;
            const Act* found = actOf(u, "found");
            if (w.cities.empty()) {                    // the capital goes down at once: tempo beats a marginally better plot
                if (found) { c.order(*found, prio::Found + 300); continue; }
            }
            if (fleeIfHunted(u, prio::Flee)) continue;
            int target = m.settle.count(u.id) ? m.settle[u.id] : -1;
            if (target >= 0 && !siteStillGood(target)) { claimed.erase(target); target = -1; }
            if (target < 0) {
                const std::vector<int> from = w.field({u.tile}, w.modeOf(u), false, 80);
                double best = -1e18;
                for (const Site& site : s.sites) {
                    if (claimed.count(site.tile) || from[site.tile] >= FAR) continue;
                    bool crowded = false; for (int other : claimed) if (w.dist(other, site.tile) < 4) crowded = true;
                    if (crowded) continue;
                    const double value = site.score - from[site.tile] * 1.4;
                    if (value > best) { best = value; target = site.tile; }
                }
                if (target >= 0) { m.settle[u.id] = target; m.settleSince[u.id] = w.turn; claimed.insert(target); }
            }
            const int waited = m.settleSince.count(u.id) ? w.turn - m.settleSince[u.id] : 0;
            const double here = found ? found->h["settlement"].num(-100) : -100;
            // Settle on arrival, or right here when this plot is nearly as good as the distant one.
            bool settleNow = found && (u.tile == target || (target < 0 && here >= 40) || (waited > 14 && here >= 45));
            if (found && !settleNow && target >= 0 && s.siteValue[u.tile] > -1e8) {
                const int travel = fieldFor(u, target)[u.tile];
                settleNow = s.siteValue[u.tile] >= s.siteValue[target] - std::min(travel, 12) * 1.6 && c.perilAt(u.tile) <= 0;
            }
            { auto jam = m.stuck.find(u.id); if (found && jam != m.stuck.end() && jam->second >= 3 && here >= 40) settleNow = true; }
            if (settleNow) { c.order(*found, prio::Found); m.settle.erase(u.id); continue; }
            wantsToMove.insert(u.id);
            if (target < 0) {
                // No site in sight: drift toward unexplored land near home rather than idle.
                const Act* roam = nullptr; double top = 0;
                for (int i : w.actsOfUnit(u.id)) { const Act& a = w.acts[i]; if (a.type == "move" && !c.taken[a.tile] && c.perilAt(a.tile) <= 0 && a.h["exploration"].num() > top) { top = a.h["exploration"].num(); roam = &a; } }
                if (roam) c.order(*roam, prio::Settle - 100);
                continue;
            }
            const auto& field = fieldFor(u, target);
            const Act* step = c.stepToward(u, field, [&](const Act& a) { return c.perilAt(a.tile) * 2 + a.h["danger"].num() * 40 + a.h["rangedThreat"].num() * 20; });
            if (step) c.order(*step, prio::Settle);
        }
    }

    // ------------------------------------------------------------------ builders
    double plotValue(const Tile& t) const {
        double v = 14;
        const std::string_view r = t.resource;
        if (t.pillaged) v += 30;
        if (!r.empty()) v += anyOf(r, {"wheat", "cattle", "deer", "fish", "crabs", "stone", "copper"}) ? 26 : 58;
        else if (t.hill) v += 12; else if (t.feature.empty()) v += 9; else v += 6;
        const int d = w.nearestCityDist(t.id);
        v += d <= 1 ? 12 : d == 2 ? 7 : 0;
        return v;
    }
    void workers() {
        Memory& m = c.mem;
        for (auto it = m.work.begin(); it != m.work.end();) { if (!w.unit(it->first)) it = m.work.erase(it); else ++it; }
        std::set<int> claimed; for (const auto& [unit, tile] : m.work) claimed.insert(tile);
        for (const Unit* p : c.builders) {
            const Unit& u = *p;
            if (!c.canOrder(u)) continue;
            if (fleeIfHunted(u, prio::Flee)) continue;
            // Work on the spot when the plot is worth a charge.
            const Act* job = nullptr; double top = 6;
            for (int i : w.actsOfUnit(u.id)) {
                const Act& a = w.acts[i];
                double value = -1;
                if (a.type == "improve" || a.type == "repair") value = 20 + a.h["value"].num(a.h["improvementValue"].num(10));
                else if (a.type == "clearMarsh" || a.type == "plantForest") value = a.h["work"].sv() == a.type ? 10 + a.h["value"].num() : -1;
                else if (a.type == "chop") value = a.h["unblocksImprovement"].flag() && u.charges >= 2 && a.h["value"].num() >= 30 ? a.h["value"].num() * 0.5 : -1;
                if (value > top) { top = value; job = &a; }
            }
            if (job) { c.order(*job, prio::Work + 100); m.work.erase(u.id); continue; }
            int target = m.work.count(u.id) ? m.work[u.id] : -1;
            if (target >= 0 && (!Strategy::improvable(w, w.tiles[target]) || c.perilAt(target) > 0 || target == u.tile)) { claimed.erase(target); m.work.erase(u.id); target = -1; }
            if (target < 0) {
                const std::vector<int> from = w.field({u.tile}, w.modeOf(u), false, 40);
                double best = -1e18;
                for (const Tile& t : w.tiles) {
                    if (!Strategy::improvable(w, t) || claimed.count(t.id) || from[t.id] >= FAR || t.id == u.tile) continue;
                    if (c.perilAt(t.id) > 0 || w.nearestCityDist(t.id) > 3) continue;
                    if (t.water && !w.canEmbark) continue;
                    const double value = plotValue(t) - from[t.id] * 3.5;
                    if (value > best) { best = value; target = t.id; }
                }
                if (target >= 0) { m.work[u.id] = target; claimed.insert(target); }
            }
            if (target < 0) {
                // Nothing to do: wait inside our borders.
                if (s.homeField[u.tile] > 1) if (const Act* step = c.stepToward(u, s.homeField, [&](const Act& a) { return c.perilAt(a.tile); })) c.order(*step, prio::Idle);
                continue;
            }
            const auto& field = fieldFor(u, target);
            wantsToMove.insert(u.id);
            const Act* step = c.stepToward(u, field, [&](const Act& a) { return c.perilAt(a.tile) * 2 + a.h["danger"].num() * 40; });
            if (step) c.order(*step, prio::Work);
        }
    }

    // ------------------------------------------------------------------ scouts
    void explorers() {
        std::vector<int> frontier;
        bool frontierBuilt = false;
        for (const Unit* p : c.scouts) {
            const Unit& u = *p;
            if (!c.canOrder(u)) continue;
            const Act* best = nullptr; double top = 0.5;
            for (int i : w.actsOfUnit(u.id)) {
                const Act& a = w.acts[i];
                if (a.type != "move" || c.taken[a.tile]) continue;
                double value = a.h["exploration"].num() + (a.h["ruin"].flag() || a.h["village"].flag() ? 30 : 0);
                value -= a.h["danger"].num() * 25 + c.perilAt(a.tile) * 0.4 + a.h["incomingDamage"].num() * 0.5;
                if (value > top) { top = value; best = &a; }
            }
            if (best) { c.order(*best, prio::Explore); continue; }
            if (!frontierBuilt) {
                frontierBuilt = true;
                for (const Tile& t : w.tiles) {
                    if (!t.known || t.water || t.mountain) continue;
                    bool edge = false; w.eachNeighbor(t.id, [&](int id) { if (!w.tiles[id].known) edge = true; });
                    if (edge) frontier.push_back(t.id);
                }
            }
            if (!frontier.empty()) {
                const std::vector<int> field = w.field(frontier, w.modeOf(u), false, 120);
                if (const Act* step = c.stepToward(u, field, [&](const Act& a) { return c.perilAt(a.tile) * 0.5 + a.h["danger"].num() * 10; }, false)) { c.order(*step, prio::Explore - 50); continue; }
            }
            if (const Act* rest = actOf(u, "fortify")) if (!u.fortified) c.order(*rest, prio::Idle);
        }
    }

    // ------------------------------------------------------------------ support and special units
    void specialists() {
        for (const Unit* p : c.others) {
            const Unit& u = *p;
            if (!c.canOrder(u)) continue;
            const auto& acts = w.actsOfUnit(u.id);
            // Envoys walk to the foreign capital; the host publishes their route progress.
            if (u.base == "envoy") {
                const Act* best = nullptr; double top = -1e18;
                for (int i : acts) {
                    const Act& a = w.acts[i];
                    if (a.type == "recallEnvoy" && a.h["blockedEvacuation"].flag()) { best = &a; break; }
                    if (a.type != "move" || a.h["envoyDistance"].num(999) >= 900) continue;
                    const double value = a.h["envoyProgress"].num() * 10 - a.h["envoyDistance"].num() - a.h["danger"].num() * 4 + (a.h["envoyPassage"].flag() ? 50 : 0);
                    if (value > top) { top = value; best = &a; }
                }
                if (best) c.order(*best, prio::Diplomacy);
                continue;
            }
            if (fleeIfHunted(u, prio::Flee)) continue;
            // One-shot abilities first.
            const Act* use = nullptr; double top = 0;
            for (int i : acts) {
                const Act& a = w.acts[i];
                double value = 0;
                if (a.type == "heal") value = 40 + a.h["healing"].num() * 2 - a.h["danger"].num() * 50;
                else if (anyOf(a.type, {"spread", "excavate", "establishPark", "concert", "religiousHeal"})) value = 60;
                else if (a.type == "theologicalDuel") value = a.h["expectedDamage"].num() - a.h["retaliation"].num() * 1.5;
                else if (a.h["engineerPriority"].num() > 0 && a.h["goldCost"].num() <= c.spend) value = a.h["engineerPriority"].num() * 0.2;
                else if (a.type == "linkUnits" && u.support && u.linked < 0) {
                    const Unit* partner = w.unit(a.targetUnit);
                    if (partner && partner->fighter() && !partner->ranged && !guards.count(partner->id) && c.book.unitFree(partner->id)) value = 30 + partner->strength * 0.2;
                }
                if (value > top) { top = value; use = &a; }
            }
            if (use) { c.order(*use, prio::Escort + 100); if (use->h["goldCost"].num() > 0) c.spend -= use->h["goldCost"].num(); continue; }
            if (u.linked >= 0) {
                const Unit* partner = w.unit(u.linked);
                if (partner && partner->tile == u.tile) continue;                  // carried by its escort
                if (partner) {                                                      // linked but apart: close up
                    const Act* join = nullptr;
                    for (int i : acts) { const Act& a = w.acts[i]; if (a.type == "move" && a.tile == partner->tile) { join = &a; break; } }
                    if (!join) join = c.stepToward(u, fieldFor(u, partner->tile), [&](const Act& a) { return c.perilAt(a.tile) * 0.1; });
                    if (join) { c.order(*join, prio::Escort + 50); continue; }
                }
            }
            // Otherwise follow the published progress of the unit's own trade.
            const Act* best = nullptr; top = 0.01;
            for (int i : acts) {
                const Act& a = w.acts[i];
                if (a.type != "move" || c.taken[a.tile]) continue;
                double value = 0;
                if (a.h["medical"].flag() && a.h["patientDistance"].num(50) < 40) value = a.h["patientProgress"].num();
                else if (a.h["religionDistance"].num(999) < 900) value = a.h["religionProgress"].num();
                else if (a.h["specialtyDistance"].num(999) < 900) value = a.h["specialtyProgress"].num();
                else if (a.h["engineerPriority"].num() > 0) value = a.h["engineerPriority"].num() * 0.01;
                value -= a.h["danger"].num() * 3 + c.perilAt(a.tile) * 0.05;
                if (value > top) { top = value; best = &a; }
            }
            if (best) { c.order(*best, prio::Escort); continue; }
            // Siege support without a host unit waits at the staging area.
            if (u.support && s.stagingTile >= 0 && w.dist(u.tile, s.stagingTile) > 1) {
                const auto& field = fieldFor(u, s.stagingTile);
                if (const Act* step = c.stepToward(u, field, [&](const Act& a) { return c.perilAt(a.tile); })) c.order(*step, prio::Regroup);
            }
        }
    }

    bool escorting(const Unit& u) const {
        if (u.linked < 0) return false;
        const Unit* partner = w.unit(u.linked);
        return partner && partner->tile == u.tile && partner->civilian && !partner->support;
    }
    // ------------------------------------------------------------------ garrisons
    // A guard is posted only where it earns its pay: threatened cities, the capital, restless
    // cities and the frontier facing a nation that is not a friend. Everything else marches.
    bool needsGuard(const City& city, const CityWatch& cw) const {
        if (cw.enemies > 0 || city.capital || city.loyalty < 70 || city.occupied) return true;
        for (const ForeignCity& f : w.foreign) {
            if (f.cityState) continue;
            const Rival* r = w.rival(f.owner);
            if (r && r->allied) continue;
            const int d = w.dist(city.tile, f.tile);
            if (d <= (r && r->friendly && !r->war ? 4 : 7)) return true;
        }
        return false;
    }
    void garrisons() {
        Memory& m = c.mem;
        std::unordered_map<int, int> holder;            // city id -> unit id
        for (auto it = m.post.begin(); it != m.post.end();) {
            const Unit* u = w.unit(it->first); const City* city = w.city(it->second);
            bool keep = u && city && u->fighter() && !u->sea && !holder.count(city->id);
            if (keep) { const std::size_t index = static_cast<std::size_t>(city - w.cities.data()); keep = needsGuard(*city, c.watch[index]); }
            if (!keep) it = m.post.erase(it); else { holder[city->id] = u->id; ++it; }
        }
        std::vector<int> order(w.cities.size());
        for (std::size_t i = 0; i < order.size(); ++i) order[i] = static_cast<int>(i);
        std::sort(order.begin(), order.end(), [&](int a, int b) {
            const double x = c.watch[a].danger() * 10 + (c.watch[a].frontier ? 2 : 0) + (w.cities[a].capital ? 1 : 0);
            const double y = c.watch[b].danger() * 10 + (c.watch[b].frontier ? 2 : 0) + (w.cities[b].capital ? 1 : 0);
            return x > y;
        });
        for (int index : order) {
            const City& city = w.cities[index];
            if (holder.count(city.id) || !needsGuard(city, c.watch[index])) continue;
            const Unit* pick = nullptr; double best = 1e18;
            for (const Unit* p : c.fighters) {
                const Unit& u = *p;
                if (m.post.count(u.id) || u.siege) continue;
                if (u.linked >= 0) { const Unit* partner = w.unit(u.linked); if (partner && partner->civilian && !partner->support && partner->tile == u.tile) continue; }
                const int d = w.dist(u.tile, city.tile);
                if (d > 12) continue;
                // The oldest kit stands watch; archers on a wall are worth more than swords behind it.
                const double cost = d * 3 + u.strength * 0.3 + (u.ranged ? -8 : 0) + (u.cavalry ? 10 : 0);
                if (cost < best) { best = cost; pick = &u; }
            }
            if (pick) { m.post[pick->id] = city.id; holder[city.id] = pick->id; }
        }
        for (const auto& [unit, city] : m.post) guards.insert(unit);
    }

    // ------------------------------------------------------------------ refit
    // Modern arms for old soldiers, before anything moves: the cheapest power there is.
    void refit() {
        struct Offer { const Act* act; double value, cost; };
        std::vector<Offer> offers;
        for (int i : w.actsOfType("upgrade")) {
            const Act& a = w.acts[i];
            const Unit* u = a.unit >= 0 ? w.unit(a.unit) : nullptr;
            if (!u || !c.book.unitFree(u->id) || a.h["danger"].flag() || a.h["currentIncomingDamage"].num() > 5) continue;
            const double cost = a.h["goldCost"].num(1e9), gain = a.h["strengthGain"].num();
            if (gain <= 0) continue;
            offers.push_back({&a, (gain + 4) / (cost + 20), cost});
        }
        std::sort(offers.begin(), offers.end(), [](const Offer& x, const Offer& y) { return x.value > y.value; });
        std::unordered_set<int> done;
        for (const Offer& o : offers) {
            if (o.cost > c.spend || done.count(o.act->unit) || !c.stockAllows(*o.act)) continue;
            c.order(*o.act, prio::Regroup + 60); c.spend -= o.cost; done.insert(o.act->unit);
        }
    }

    // ------------------------------------------------------------------ campaign stage
    std::vector<const Unit*> fieldArmy;
    void campaign() {
        Memory& m = c.mem;
        for (const Unit* p : c.fighters) if (!guards.count(p->id) && !escorting(*p)) fieldArmy.push_back(p);
        if (m.warPhase != 2 || s.objectiveTile < 0) { m.stage = 0; return; }
        for (const Unit* p : fieldArmy) if (w.dist(p->tile, s.objectiveTile) <= 3) { m.contact = w.turn; break; }
        int ready = 0, fit = 0, guns = 0;
        for (const Unit* p : fieldArmy) {
            if (p->health() >= 0.5) ++fit;
            if (s.stagingTile >= 0 && w.dist(p->tile, s.stagingTile) <= 4 && p->health() >= 0.65) { ++ready; if (p->ranged) ++guns; }
        }
        const int total = static_cast<int>(fieldArmy.size());
        if (m.stage == 0) {
            const bool gathered = ready >= std::max(4, (total * 11 + 19) / 20);
            const bool mixed = ready < 6 || guns >= 2;
            if (gathered && mixed) { m.stage = 1; m.stageSince = w.turn; }
        } else if (total < 3 || fit < std::max(2, (total * 2 + 4) / 5)) {
            m.stage = 0; m.stageSince = w.turn;          // too battered: fall back, heal and come again
        }
    }

    // ------------------------------------------------------------------ focus fire
    struct Shot { const Unit* u; const Act* a; double value; bool capture; };
    double appraiseShot(const Unit& u, const Act& a, bool& capture) {
        J h = a.h; capture = false;
        const bool ranged = h["ranged"].flag();
        const double dmg = h["expectedDamage"].num(), ret = ranged ? 0 : h["retaliation"].num();
        const double selfWorth = 0.5 + u.strength / 60.0;
        if (h["interception"].num() > 0 && h["interception"].num() >= u.hp * 0.6) return -1;
        if (a.targetUnit >= 0) {
            const Foe* f = w.foe(a.targetUnit);
            const double hp = a.a["health"].num(f ? f->hp : 100) - hurt[a.targetUnit];
            if (hp <= 0) return -1;
            if (h["civilianCapture"].flag()) return ret >= u.hp * 0.9 ? -1 : 140;
            const double worth = f ? 0.5 + f->strength / 50.0 : 1.0;
            const double dealt = std::min(dmg, hp);
            const bool kill = dmg * 0.93 >= hp;
            double value = dealt * worth + (kill ? 40 + 30 * worth : 0);
            if (f && f->civilian) value = 35;
            if (f && (f->siege || f->ranged)) value += 8;
            if (f && w.nearestCityDist(f->tile) <= 2) value += 18;                 // it is at our gates
            double cost = ret * selfWorth * 1.15;
            if (ret >= u.hp * 0.95) cost += 600;                                   // never trade the unit away
            else if (u.hp - ret < 28 && !kill) cost += 70;
            if (!ranged && guards.count(u.id) && !kill) cost += 60;                // a guard sallies only to finish something
            if (h["consumable"].flag() && dealt < 14) return -1;
            return value - cost;
        }
        if (a.targetCity >= 0) {
            if (cityTaken.count(a.targetCity)) return -1;
            if (h["captureNow"].flag()) { capture = true; return 6000; }
            const double wallsNow = std::max(0.0, h["walls"].num() - wallHurt[a.targetCity]);
            const double hpNow = std::max(0.0, h["cityHp"].num(a.a["health"].num(200) - h["walls"].num()) - cityHurt[a.targetCity]);
            const bool tower = h["siegeAid"].sv() == "tower";
            double wall = 0, body = 0;
            if (tower) body = std::min(hpNow, dmg);
            else if (wallsNow > 0) { wall = std::min(wallsNow, h["wallDamage"].num(dmg)); body = std::min(hpNow, std::max(0.0, h["wallDamage"].num(dmg) + h["cityDamage"].num() - wallsNow > 0 ? h["cityDamage"].num() : 0.0)); }
            else body = std::min(hpNow, h["walls"].num() > 0 ? h["openCityDamage"].num(h["cityDamage"].num()) : h["cityDamage"].num(dmg));
            if (ranged) {
                if (wall + body <= 0) return -1;
                if (hpNow <= 0 && wallsNow <= 0) return -1;                        // already broken: leave it to the infantry
                double value = wall * 1.0 + body * 1.15 + (h["siege"].flag() && wallsNow > 0 ? 18 : 0);
                if (wall + body < 2.5) value = 2.5;                                // a token hit, only when nothing better is in range
                return value;
            }
            // Melee: the blow that takes the city is worth almost any price.
            const bool open = wallsNow <= 0 || tower;
            if (h["occupationEligible"].flag() && open && body >= hpNow - 0.5 && ret < u.hp * 0.92) { capture = true; return 3000 - ret; }
            if (ret >= u.hp * 0.72) return -1;
            if (!open && h["wallMultiplier"].num() <= 0) return -1;                // one point against a wall is not worth blood
            if (u.health() < 0.6) return -1;
            // In turn mode let the guns speak first; the infantry strikes in the following pass on what is left.
            if (!w.realtime && c.pass == 1 && (wallHurt[a.targetCity] > 0 || cityHurt[a.targetCity] > 0)) return -1;
            // Storming costs blood. It is paid only when the force in contact can finish the job.
            if (storm[a.targetCity]) return 30 + wall * 0.9 + body * 1.3 - ret * 0.35;
            const bool committed = assault || hpNow <= 90 || h["supportCapturers"].num() >= 3;
            if (!committed) return -1;
            return wall * 0.9 + body * 1.25 - ret * selfWorth * 1.2 + 6;
        }
        return -1;
    }
    void commit(const Shot& shot) {
        const Act& a = *shot.a; J h = a.h;
        if (a.targetUnit >= 0) hurt[a.targetUnit] += h["expectedDamage"].num() * 0.95;
        if (a.targetCity >= 0) {
            if (shot.capture) cityTaken.insert(a.targetCity);
            const double wallsNow = std::max(0.0, h["walls"].num() - wallHurt[a.targetCity]);
            if (wallsNow > 0) {
                const double wall = std::min(wallsNow, h["wallDamage"].num());
                wallHurt[a.targetCity] += wall;
                if (h["wallDamage"].num() >= wallsNow) cityHurt[a.targetCity] += h["cityDamage"].num();
            } else cityHurt[a.targetCity] += h["walls"].num() > 0 ? h["openCityDamage"].num(h["cityDamage"].num()) : h["cityDamage"].num(h["expectedDamage"].num());
        }
        double priority = shot.capture ? prio::Capture : h["ranged"].flag() ? (h["siege"].flag() ? prio::Siege : prio::Shoot) : prio::Strike;
        // Inside a band, bigger blows land first so that finishing strikes follow softening fire.
        priority += std::min(60.0, h["expectedDamage"].num() * 0.5);
        c.order(a, priority);
    }
    void volleys() {
        // Is the field army in place? An assault starts when most of it stands near the objective.
        if (s.objectiveTile >= 0 && c.mem.warPhase == 2 && c.mem.stage == 1) {
            int near = 0;
            for (const Unit* p : fieldArmy) if (w.dist(p->tile, s.objectiveTile) <= 4 && p->health() >= 0.5) ++near;
            const int total = static_cast<int>(fieldArmy.size());
            const ForeignCity* objective = w.foreignCity(s.objectiveCity);
            const bool weak = objective && objective->visible && objective->hp + objective->walls <= 110;
            assault = near >= std::min(6, std::max(3, (total + 1) / 2)) || (near >= 2 && weak);
        }
        std::vector<const Unit*> shooters;
        for (const Unit& u : w.units) if (!u.civilian && c.canOrder(u)) shooters.push_back(&u);
        // Storm maths: what can everything in contact do to each city this turn?
        {
            struct Sum { double wall = 0, body = 0, hp = 200, walls = 0; int blades = 0; };
            std::unordered_map<int, Sum> sums;
            for (const Unit* p : shooters)
                for (int i : w.actsOfUnit(p->id)) {
                    const Act& a = w.acts[i];
                    if (a.type != "attack" || a.targetCity < 0) continue;
                    J h = a.h; Sum& sum = sums[a.targetCity];
                    sum.walls = h["walls"].num(); sum.hp = h["cityHp"].num(200);
                    const bool tower = h["siegeAid"].sv() == "tower";
                    if (h["ranged"].flag()) { sum.wall += h["wallDamage"].num(); sum.body += h["walls"].num() > 0 ? h["openCityDamage"].num(h["cityDamage"].num()) * 0.5 : h["cityDamage"].num(h["expectedDamage"].num()); }
                    else if (h["retaliation"].num() < p->hp * 0.9 && p->health() >= 0.5) {
                        if (tower || h["walls"].num() <= 0) { sum.body += h["cityDamage"].num(h["expectedDamage"].num()); ++sum.blades; }
                        else if (h["wallMultiplier"].num() > 0) { sum.wall += h["wallDamage"].num(); ++sum.blades; }
                    }
                }
            for (const auto& [city, sum] : sums) {
                const bool wallsFall = sum.walls <= 0 || sum.wall >= sum.walls * 0.9;
                storm[city] = sum.blades >= 2 && ((wallsFall && sum.body >= sum.hp * 0.5) || (sum.walls <= 0 && sum.hp <= 110));
            }
        }
        // Greedy global assignment: repeatedly take the single best blow given what is already committed.
        for (int guard = 0; guard < 200; ++guard) {
            Shot best{nullptr, nullptr, 3.0, false};
            for (const Unit* p : shooters) {
                if (!c.book.unitFree(p->id)) continue;
                for (int i : w.actsOfUnit(p->id)) {
                    const Act& a = w.acts[i];
                    if (a.type != "attack") continue;
                    bool capture = false;
                    const double value = appraiseShot(*p, a, capture);
                    if (value > best.value) best = {p, &a, value, capture};
                }
            }
            if (!best.a) break;
            commit(best);
        }
        // Units that can walk straight into a broken city do so.
        for (const Unit* p : shooters) {
            if (!c.book.unitFree(p->id)) continue;
            for (int i : w.actsOfUnit(p->id)) {
                const Act& a = w.acts[i];
                if (a.type != "move" || a.h["captureCity"].isNull()) continue;
                const int city = a.h["captureCity"].i32(-1);
                if (cityTaken.count(city)) continue;
                cityTaken.insert(city); c.order(a, prio::Capture); break;
            }
        }
    }

    // ------------------------------------------------------------------ movement of the army
    // Step toward a tile with a role-aware stop: guns stop at range, blades close in.
    bool approach(const Unit& u, int goal, int stopAt, double priority, bool careful) {
        const int here = w.dist(u.tile, goal);
        const auto& field = fieldFor(u, goal);
        const Act* best = nullptr; double bestCost = 1e18;
        const double stay = (here <= stopAt ? 0 : field[u.tile]) + 0.01;
        for (int i : w.actsOfUnit(u.id)) {
            const Act& a = w.acts[i];
            if (a.type != "move" || !c.pathFree(a) || field[a.tile] >= FAR) continue;
            const int d = w.dist(a.tile, goal);
            double cost = d <= stopAt ? (stopAt - d) * 0.6 : field[a.tile];      // inside the ring prefer its outer edge
            cost += risk(u, a, careful ? 0.35 : 0.12);
            if (u.ranged && a.h["danger"].num() > 0) cost += 4 + a.h["danger"].num() * 2;
            cost -= std::min(3.0, a.h["defenseBonus"].num() * 0.2);
            if (!guards.count(u.id) && d > 1 && w.nearestCityDist(a.tile) <= 1) cost += 1.5;      // keep deployment tiles free
            if (cost < bestCost) { bestCost = cost; best = &a; }
        }
        if (best && bestCost < stay - 0.05) { c.order(*best, priority); return true; }
        return false;
    }
    // Close with a visible hostile when the odds are on our side.
    bool hunt(const Unit& u, int leash, double priority) {
        const Foe* prey = nullptr; double top = 0;
        for (const Foe& f : w.foes) {
            if (!f.hostile || f.air || !w.valid(f.tile)) continue;
            if (f.sea != u.sea && !u.ranged) continue;
            const int d = w.dist(u.tile, f.tile);
            if (d > leash) continue;
            if (w.tiles[f.tile].cityId >= 0) continue;                             // sheltered by its city
            const double left = f.hp - hurt[f.id];
            if (left <= 0) continue;
            const double edge = u.strength - f.strength + (100 - left) * 0.25 + (f.civilian ? 40 : 0);
            if (edge < -6 && !u.ranged) continue;
            const double value = 30 + edge - d * 6 + (w.nearestCityDist(f.tile) <= 3 ? 25 : 0);
            if (value > top) { top = value; prey = &f; }
        }
        if (!prey) return false;
        const int stopAt = u.ranged ? std::max(1, u.range) : 1;
        return approach(u, prey->tile, stopAt, priority, false);          // the odds were checked above: close in
    }
    // Two full-strength units of one kind become a corps: fewer mouths, a harder fist.
    bool mergeIfUseful(const Unit& u) {
        if (c.landFighters < 9 || c.perilAt(u.tile) > 0 || u.health() < 0.9 || u.ranged) return false;
        for (int i : w.actsOfUnit(u.id)) {
            const Act& a = w.acts[i];
            if (a.type != "mergeCorps") continue;
            const Unit* other = w.unit(a.targetUnit);
            if (!other || !c.book.unitFree(other->id) || guards.count(other->id) || other->health() < 0.9 || c.perilAt(other->tile) > 0) continue;
            c.order(a, prio::Regroup + 30); c.book.unitsUsed.insert(other->id);
            return true;
        }
        return false;
    }
    // Move off the tiles a city needs for deploying what it builds.
    bool stepClear(const Unit& u, double priority) {
        const Act* best = nullptr; double top = 0;
        const int here = w.nearestCityDist(u.tile);
        for (int i : w.actsOfUnit(u.id)) {
            const Act& a = w.acts[i];
            if (a.type != "move" || !w.valid(a.tile) || c.taken[a.tile]) continue;
            const Tile& t = w.tiles[a.tile];
            if (t.water || (t.owner != w.myId && t.owner != NOBODY)) continue;
            const int d = w.nearestCityDist(a.tile);
            if (d <= here || d > 4) continue;
            const double value = (d >= 2 && d <= 3 ? 10 : 5) - a.h["incomingDamage"].num() * 0.5 - c.perilAt(a.tile) * 0.1
                - (s.stagingTile >= 0 ? w.dist(a.tile, s.stagingTile) * 0.3 : 0);
            if (value > top) { top = value; best = &a; }
        }
        if (best) { c.order(*best, priority); return true; }
        return false;
    }
    // A city whose finished unit cannot deploy is jammed: clear its surroundings at once.
    void relieveJams() {
        for (const City& city : w.cities) {
            J work = city.raw["production"];
            if (!work.isObject() || work["progress"].num() < work["cost"].num(1e18)) continue;
            if (!city.raw["productionMilitary"].flag() && !isCivilianType(city.raw["productionBaseItem"].sv(city.producing))) continue;
            int moved = 0;
            for (const Unit& u : w.units) {
                if (moved >= 4) break;
                if (u.air || u.sea || guards.count(u.id) || !c.canOrder(u) || w.dist(u.tile, city.tile) > 2) continue;
                if (stepClear(u, prio::Defend + 50)) ++moved;
            }
        }
    }
    void manoeuvre() {
        Memory& m = c.mem;
        relieveJams();
        const CityWatch* worst = nullptr;
        for (const CityWatch& cw : c.watch) if (cw.pressed() && (!worst || cw.danger() > worst->danger())) worst = &cw;
        for (const Unit* p : c.fighters) {
            const Unit& u = *p;
            if (!c.canOrder(u) || escorting(u)) continue;
            const bool wounded = u.health() < 0.42;
            const Act* rest = actOf(u, "fortify");
            const bool hunted = c.perilAt(u.tile) > 0;

            // 1. Guards hold their city.
            if (m.post.count(u.id)) {
                const City* city = w.city(m.post[u.id]);
                if (city && u.tile != city->tile) {
                    if (w.unitOn[city->tile] >= 0 && w.unitOn[city->tile] != u.id && w.dist(u.tile, city->tile) <= 1) {
                        if (rest && !u.fortified) c.order(*rest, prio::Idle);          // the centre is held by a comrade: stand beside it
                    } else if (!approach(u, city->tile, 0, prio::Defend, false) && rest && !u.fortified) c.order(*rest, prio::Idle);
                } else if (rest && !u.fortified) c.order(*rest, prio::Idle);
                continue;
            }
            // 2. The badly wounded fall back and heal.
            if (wounded) {
                if (hunted || s.homeField[u.tile] > 3) {
                    const Act* step = c.stepToward(u, s.homeField, [&](const Act& a) { return risk(u, a, 0.5) + c.perilAt(a.tile) * 0.2; });
                    if (step) { c.order(*step, prio::Flee); continue; }
                }
                if (rest) c.order(*rest, prio::Idle + 100);
                continue;
            }
            // 3. Hostiles close to this unit, and invaders near home, come first.
            const bool nearHome = worst && w.dist(u.tile, worst->city->tile) <= 8;
            const bool marching = m.warPhase == 2 && m.stage == 1 && s.objectiveTile >= 0;
            if (hunt(u, nearHome ? 6 : marching ? 3 : 2, prio::Defend)) continue;
            if (nearHome && w.dist(u.tile, worst->city->tile) > 2 && approach(u, worst->city->tile, 1, prio::Defend, true)) continue;
            // 4. The offensive.
            if (m.warPhase == 2 && m.stage == 1 && s.objectiveTile >= 0) {
                const int d = w.dist(u.tile, s.objectiveTile);
                const int stopAt = u.ranged ? std::max(2, u.range) : assault ? 1 : 3;     // guns keep their distance, blades wait for the signal
                // An army that waits at the border for a safe road is picked apart there: once committed it advances.
                if (d > stopAt) { if (approach(u, s.objectiveTile, stopAt, prio::Advance, false)) continue; }
                else if (u.ranged && d < 2 && u.range >= 2) { if (approach(u, s.objectiveTile, u.range, prio::Advance, true)) continue; }
                // In place with nothing to shoot: lay waste to the countryside, otherwise dig in.
                if (const Act* raze = actOf(u, "pillage")) if (!hunted || u.health() > 0.7) { c.order(*raze, prio::Regroup); continue; }
                if (rest && !u.fortified) c.order(*rest, prio::Idle);
                continue;
            }
            // 5. Peace, arming or regrouping: clear nearby camps, then gather at the staging area.
            {
                const Act* camp = nullptr;
                for (int i : w.actsOfUnit(u.id)) { const Act& a = w.acts[i]; if (a.type == "move" && a.h["camp"].flag() && !c.taken[a.tile] && a.h["incomingDamage"].num() < u.hp * 0.5) { camp = &a; break; } }
                if (camp) { c.order(*camp, prio::Advance); continue; }
            }
            if (s.stagingTile >= 0 && w.dist(u.tile, s.stagingTile) > 4) { if (approach(u, s.stagingTile, 3, prio::Regroup, true)) continue; }
            if (mergeIfUseful(u)) continue;
            if (w.nearestCityDist(u.tile) <= 1 && stepClear(u, prio::Regroup)) continue;      // do not camp on a city's doorstep
            if (rest && !u.fortified) c.order(*rest, prio::Idle);
        }
    }

    // ------------------------------------------------------------------ ships and aircraft
    void fleets() {
        for (const Unit* p : c.navy) {
            const Unit& u = *p;
            if (!c.canOrder(u)) continue;
            if (u.health() < 0.45) { if (const Act* step = c.stepToward(u, fieldTo(w.capitalTile >= 0 ? w.capitalTile : u.tile, World::Mode::Sea), [&](const Act& a) { return risk(u, a, 0.5); })) { c.order(*step, prio::Flee); continue; } }
            if (hunt(u, 5, prio::Defend)) continue;
            // Otherwise chart the seas, then idle in home waters.
            const Act* best = nullptr; double top = 1;
            for (int i : w.actsOfUnit(u.id)) {
                const Act& a = w.acts[i];
                if (a.type != "move" || c.taken[a.tile]) continue;
                const double value = a.h["exploration"].num() - a.h["incomingDamage"].num() * 0.5;
                if (value > top) { top = value; best = &a; }
            }
            if (best) { c.order(*best, prio::Explore); continue; }
            if (const Act* rest = actOf(u, "fortify")) if (!u.fortified) c.order(*rest, prio::Idle);
        }
        for (const Unit* p : c.airforce) {
            const Unit& u = *p;
            if (!c.canOrder(u)) continue;
            // Attacks were handled by the volley planner; rebase forward when that opens targets.
            const Act* best = nullptr; double top = 0;
            for (int i : w.actsOfUnit(u.id)) {
                const Act& a = w.acts[i];
                if (a.type != "rebase") continue;
                const double value = a.h["baseLost"].flag() ? 100 : a.h["airProgress"].num();
                if (value > top) { top = value; best = &a; }
            }
            if (best) c.order(*best, prio::Regroup);
        }
    }

    // ------------------------------------------------------------------ upgrades and training
    void housekeeping() {
        // Promotions for units that are safe and idle.
        std::unordered_map<int, const Act*> lesson;
        for (int i : w.actsOfType("trainVeteran")) {
            const Act& a = w.acts[i];
            if (a.unit < 0 || !c.book.unitFree(a.unit) || a.h["danger"].flag()) continue;
            const Unit* u = w.unit(a.unit); if (!u) continue;
            double value = 10;
            if (a.item == "assault") value = guards.count(u->id) ? 8 : 30;
            else if (a.item == "bastion") value = guards.count(u->id) ? 34 : 12;
            else if (a.item == "terrain") value = u->cavalry ? 16 : 20;
            else if (a.item == "medicine") value = 14 + (100 - a.h["health"].num(100)) * 0.3;
            else if (a.item == "ambush") value = 18;
            if (!lesson.count(a.unit) || value > lessonValue[a.unit]) { lesson[a.unit] = &a; lessonValue[a.unit] = value; }
        }
        for (const auto& [unit, act] : lesson) c.order(*act, prio::Regroup + 20);
        // Stuck detection for next turn.
        if (c.firstPassOfTurn) {
            // Only units that were told to go somewhere can be "stuck".
            std::map<int, int> stuck;
            for (const Unit& u : w.units) {
                auto last = c.mem.lastTile.find(u.id);
                const bool wanted = wantsToMove.count(u.id) != 0;
                if (last != c.mem.lastTile.end() && last->second == u.tile && wanted) { auto old = c.mem.stuck.find(u.id); stuck[u.id] = (old == c.mem.stuck.end() ? 0 : old->second) + 1; }
            }
            c.mem.stuck = std::move(stuck);
            c.mem.lastTile.clear();
            for (int id : wantsToMove) if (const Unit* u = w.unit(id)) c.mem.lastTile[id] = u->tile;
        }
    }
    std::unordered_map<int, double> lessonValue;
    std::unordered_set<int> wantsToMove;           // units with a destination this turn (for stuck detection)
};

} // namespace typhon
