#include "civ.hpp"

// A cautious opponent for learning the map. Keep normal vision and economic rules.
int main() {
    civ::Strategy base;
    base.growth = .5;
    base.aggression = .1;
    base.industry = .75;
    return civ::run(base, [](const civ::Json& obs, const civ::Json& a, double score) {
        if (score < 0) return score;
        const auto kind = a["type"].str(), item = a["item"].str();
        if (kind == "war" || kind == "levyCityState") return -1000.;
        if (item == "settler" && (obs["turn"].integer() < 18 || obs["cities"].array.size() >= 3)) return -1000.;
        if (kind == "attack" && a["hint"]["retaliation"].num() > 20) score -= 70;
        if (kind == "produce" && (item == "granary" || item == "monument")) score += 30;
        return score;
    });
}
