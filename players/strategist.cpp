#include "civ.hpp"

// Develop production early and specialize infrastructure for the chosen victory plan.
int main() {
    civ::Strategy base;
    base.growth = 1.7;
    base.industry = 1.6;
    base.science = 1.45;
    base.commerce = 1.25;
    return civ::run(base, [](const civ::Json& obs, const civ::Json& a, double score) {
        if (score < 0) return score;
        const auto kind = a["type"].str(), item = a["item"].str();
        const auto goal = obs["player"]["plan"]["goal"].str();
        if (kind == "produce" || kind == "purchase") {
            if (item == "settler" && obs["cities"].array.size() < 5) score += 54;
            if (item == "workshop" || item == "factory" || item == "industrial") score += 28;
            if (goal == "science" && (item == "university" || item == "lab" || item == "spaceport")) score += 48;
            if (goal == "culture" && (item == "theater" || item == "amphitheater" || item == "museum")) score += 48;
            if (goal == "religion" && (item == "shrine" || item == "temple" || item == "holy")) score += 48;
            if (goal == "diplomacy" && (item == "market" || item == "bank" || item == "consulate")) score += 38;
        }
        if (kind == "attack" && a.contains("targetUnit") && a["hint"]["expectedDamage"].num() >= a["health"].num(100)) score += 40;
        if (kind == "improve" && a["hint"]["resource"].flag()) score += 20;
        return score;
    });
}
