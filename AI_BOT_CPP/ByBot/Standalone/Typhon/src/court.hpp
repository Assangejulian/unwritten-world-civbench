// ============================================================================
//  TYPHON  -  court.hpp
//  War and peace. The army is raised quietly, gathered at the border and only
//  then is war declared; a war that stops paying is ended.
//  Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh
// ============================================================================
#pragma once
#include "field.hpp"

namespace typhon {

class Court {
public:
    Court(Ctx& ctx, Strategy& strategy) : c(ctx), w(ctx.w), s(strategy) {}
    void run() { strike(); spoil(); settle(); }

private:
    Ctx& c; World& w; Strategy& s;

    struct Muster { int ready = 0, total = 0, guns = 0; double power = 0, totalPower = 0; };
    Muster muster() const {
        Muster m;
        for (const Unit* p : c.fighters) {
            if (c.mem.post.count(p->id)) continue;
            ++m.total; m.totalPower += p->strength * p->health();
            if (s.stagingTile >= 0 && w.dist(p->tile, s.stagingTile) <= 5 && p->health() >= 0.6) {
                ++m.ready; m.power += p->strength * p->health();
                if (p->ranged || p->siege) ++m.guns;
            }
        }
        return m;
    }
    void strike() {
        Memory& m = c.mem;
        if (m.warPhase != 1 || m.victim < 0) return;
        const Dossier* d = s.dossier(m.victim);
        if (!d) return;
        const Muster force = muster();
        const double waited = (w.turn - m.warSince) / w.pace;              // in standard turns
        const double need = d->theirPower * (waited > 60 ? 1.3 : 1.6);
        const bool gathered = force.ready >= std::max(4, (force.total * 3 + 3) / 5);
        const bool mixed = force.ready < 6 || force.guns >= 2;
        if (d->declare && gathered && mixed && force.power >= need && c.w.arrears <= 0.01) {
            c.order(*d->declare, prio::Diplomacy + 200);
            m.warPhase = 2; m.warSince = w.turn; m.lastGain = w.turn; m.stage = 1; m.stageSince = w.turn;
            return;
        }
        // A plan that cannot ripen is dropped; grand strategy picks new prey next turn.
        if (waited > 90 || (waited > 30 && !d->declare) || (waited > 50 && force.totalPower < d->theirPower * 1.2)) {
            m.grudge[m.victim] = w.turn;
            m.victim = -1; m.warPhase = 0; m.warCity = -1;
        }
    }
    // A rival about to win by culture loses our tourists the moment we are at war with him.
    void spoil() {
        if (s.cultureThreat < 0) return;
        const Dossier* d = s.dossier(s.cultureThreat);
        if (d && d->declare && !d->rival->war) c.order(*d->declare, prio::Diplomacy + 150);
    }
    const Act* peaceEnvoy(int rival) const {
        const Act* best = nullptr;
        for (int i : w.actsOfType("sendEnvoy")) {
            const Act& a = w.acts[i];
            if (a.player != rival || a.h["jointWar"].flag() || !a.a["enemy"].isNull()) continue;
            if (!best || a.h["goldCost"].num() < best->h["goldCost"].num()) best = &a;
        }
        return best;
    }
    // Peace terms are ours to write. A war we did not choose is ended with silver when steel would cost
    // more: every refusal raises the offer, and no rival is paid off in more than two wars.
    void settle() {
        Memory& m = c.mem;
        for (auto it = m.tries.begin(); it != m.tries.end();) {
            const Rival* r = w.rival(it->first);
            if (r && r->alive && r->war) { ++it; continue; }
            auto paid = m.paid.find(it->first);
            if (paid != m.paid.end() && paid->second % 2 == 1) ++paid->second;      // that war is over: the tribute is spent
            it = m.tries.erase(it);
        }
        if (!c.wartime) return;
        const double sinceAsk = (w.turn - m.peaceSought) / w.pace;
        if (m.peaceSought && sinceAsk < 30) return;
        const Muster force = muster();
        for (int enemy : s.enemiesAtWar) {
            const Dossier* d = s.dossier(enemy);
            const Act* envoy = peaceEnvoy(enemy);
            if (!d || !envoy || envoy->h["peaceRemaining"].num() > 60) continue;
            const bool chosen = enemy == m.victim && !m.defensive;
            const double stalled = (w.turn - std::max(m.lastGain, m.warSince)) / w.pace;
            const bool losing = force.totalPower < d->theirPower * 0.7 || c.homeInvaded;
            const bool pointless = d->targetCity < 0 || s.homeField[d->targetTile] >= FAR;
            // A war of our choosing goes on while it pays; any other war ends as soon as the enemy agrees.
            // An army that cannot even reach the walls (a held chokepoint, a jammed road) is a war to call off early.
            const bool futile = m.stage == 1 && (w.turn - std::max({m.contact, m.stageSince, m.warSince})) / w.pace > 28;
            if (chosen && !(futile || (stalled > 30 && losing) || stalled > 45 || (pointless && stalled > 20))) continue;
            const double fee = 10;
            const double purse = w.gold - c.me()["committedGold"].num() - c.reserve * 0.5 - fee;
            if (purse < 0) continue;
            const int tries = m.tries[enemy];
            const int paid = m.paid.count(enemy) ? m.paid[enemy] : 0;
            const bool strong = force.totalPower >= d->theirPower * 1.15 && !c.homeInvaded;
            double gold = 0;
            if (paid < 4 && !(tries == 0 && (strong || chosen))) {
                const double share = tries <= 0 ? 0.3 : tries == 1 ? 0.55 : 0.8;
                const double cap = (tries <= 0 ? 150.0 : tries == 1 ? 450.0 : 1400.0) * (paid >= 2 ? 0.5 : 1.0);
                gold = std::floor(std::min(purse * share, cap));
                if (gold < 15) gold = 0;
            }
            std::string body = "{\"type\":\"sendEnvoy\",\"player\":" + std::to_string(enemy) + ",\"terms\":{\"mode\":\"";
            body += gold > 0 ? "concession" : "white";
            body += "\",\"gold\":" + std::to_string(static_cast<long long>(gold));
            body += ",\"cities\":[],\"tradeShare\":0,\"resource\":null,\"resourceAmount\":0,\"durationTurns\":20,\"message\":\"";
            body += gold > 0 ? "愿以金帛止戈，两国各安其疆。——提丰" : "兵戈无益，各守其疆，就此罢兵。——提丰";
            body += "\"}}";
            c.book.giveRaw(std::move(body), prio::Diplomacy);
            c.spend = std::max(0.0, c.spend - fee - gold);
            m.peaceSought = w.turn; ++m.tries[enemy];
            if (gold > 0 && paid % 2 == 0) m.paid[enemy] = paid + 1;
            break;
        }
    }
};

} // namespace typhon
