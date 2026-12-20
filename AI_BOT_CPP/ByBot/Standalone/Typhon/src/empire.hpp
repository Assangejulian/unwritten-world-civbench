// ============================================================================
//  TYPHON  -  empire.hpp
//  The home front: research, civics, government, city production, the
//  treasury, trade routes and the smaller national decisions.
//  Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh
// ============================================================================
#pragma once
#include "grand.hpp"

namespace typhon {

// The technology and civic trees with this bot's own valuation of each advance.
// `req` lists prerequisites so that a cheap gateway inherits part of the value
// of what it unlocks.
struct Advance { const char* key; double value; const char* req; char tag; };   // tag: m military, n naval, s space, e economy
inline const std::vector<Advance>& techTable() {
    static const std::vector<Advance> table = {
        {"pottery", 70, "", 'e'}, {"animal", 62, "", 'e'}, {"mining", 86, "", 'e'}, {"sailing", 34, "", 'n'}, {"writing", 82, "pottery", 'e'},
        {"archery", 72, "animal", 'm'}, {"irrigation", 56, "pottery", 'e'}, {"masonry", 60, "mining", 'e'}, {"bronze", 72, "mining", 'm'},
        {"astrology", 22, "", 'e'}, {"wheel", 68, "mining", 'e'},
        {"currency", 88, "writing", 'e'}, {"horseback", 58, "animal+archery", 'm'}, {"ironwork", 72, "bronze", 'm'},
        {"engineering", 76, "masonry+archery", 'm'}, {"celestial", 30, "sailing+astrology", 'n'}, {"mathematics", 72, "currency", 'e'},
        {"construction", 58, "masonry+horseback", 'e'}, {"shipbuilding", 46, "sailing", 'n'},
        {"education", 92, "currency+engineering", 'e'}, {"apprenticeship", 96, "currency+bronze", 'e'}, {"machinery", 84, "engineering+ironwork", 'm'},
        {"stirrups", 66, "horseback+ironwork", 'm'}, {"militarytactics", 70, "mathematics+bronze", 'm'}, {"buttress", 52, "shipbuilding+mathematics", 'e'},
        {"castles", 64, "buttress+ironwork", 'm'},
        {"printing", 80, "education+machinery", 'e'}, {"gunpowder", 86, "apprenticeship+stirrups", 'm'}, {"astronomy", 72, "education+celestial", 'e'},
        {"cartography", 44, "buttress", 'n'}, {"banking", 82, "currency+education", 'e'}, {"massproduction", 82, "apprenticeship+machinery", 'e'},
        {"siege", 70, "castles+gunpowder", 'm'}, {"metalcasting", 76, "gunpowder+machinery", 'e'},
        {"industrial", 96, "massproduction+scientifictheory", 'e'}, {"ballistics", 90, "gunpowder+machinery", 'm'}, {"steam", 76, "industrial+metalcasting", 'e'},
        {"scientifictheory", 92, "printing+astronomy", 'e'}, {"militaryscience", 76, "ballistics+militarytactics", 'm'},
        {"sanitation", 60, "scientifictheory+construction", 'e'}, {"rifling", 86, "militaryscience+metalcasting", 'm'}, {"economics", 80, "banking+scientifictheory", 'e'},
        {"electricity", 90, "steam+scientifictheory", 'e'}, {"combustion", 84, "steam+metalcasting", 'm'}, {"flight", 90, "electricity+combustion", 'e'},
        {"steel", 90, "rifling+industrial", 'm'}, {"refining", 72, "combustion+scientifictheory", 'e'}, {"radio", 84, "electricity+scientifictheory", 'e'},
        {"rocketry", 98, "flight+refining", 's'}, {"atomic", 82, "electricity+scientifictheory", 's'}, {"computers", 98, "radio+mathematics", 's'},
        {"advflight", 78, "flight+radio+refining", 's'}, {"combinedarms", 90, "steel+refining", 'm'}, {"advballistics", 80, "ballistics+combinedarms", 'm'},
        {"nuclearfission", 72, "atomic+scientifictheory", 'e'}, {"satellites", 100, "rocketry+computers", 's'}, {"composites", 80, "combustion+atomic", 'm'},
        {"telecommunications", 88, "satellites+internet", 's'}, {"lasers", 86, "atomic+computers", 's'}, {"robotics", 100, "computers+steel+guidance+advflight", 's'},
        {"guidance", 88, "rocketry+telecommunications", 's'}, {"internet", 82, "computers+radio", 's'}, {"cybersecurity", 40, "internet", 'e'},
        {"bigdata", 68, "internet+satellites", 'e'}, {"genetics", 60, "computers+sanitation", 'e'}, {"machinelearning", 64, "bigdata", 'e'},
        {"nanotech", 100, "rocketry+atomic+computers+robotics", 's'}, {"fusion", 90, "nuclearfission+lasers", 's'},
        {"futuretech", 78, "nanotech+fusion+telecommunications+agi", 'e'}, {"ai", 84, "machinelearning+robotics", 'm'}, {"quantum", 68, "bigdata+lasers", 'e'},
        {"neurotech", 58, "ai+genetics", 'e'}, {"smartcity", 66, "ai+telecommunications", 'e'}, {"agi", 74, "ai+quantum+neurotech", 'e'}};
    return table;
}
inline const std::vector<Advance>& civicTable() {
    static const std::vector<Advance> table = {
        {"craftsmanship", 72, "code", 'e'}, {"trade", 86, "code", 'e'}, {"mysticism", 34, "trade", 'e'}, {"empire", 82, "trade", 'e'},
        {"militarytradition", 56, "craftsmanship", 'm'}, {"workforce", 86, "craftsmanship", 'e'},
        {"state", 92, "workforce+empire", 'e'}, {"drama", 82, "empire", 'e'}, {"theology", 64, "drama+mysticism", 'e'}, {"games", 60, "workforce", 'e'},
        {"defensive", 56, "games+state", 'm'}, {"recordedhistory", 76, "drama+state", 'e'}, {"training", 52, "militarytradition+games", 'm'},
        {"feudalism", 82, "state+drama", 'e'}, {"civilservice", 82, "state+trade", 'e'}, {"navaltradition", 28, "defensive+trade", 'n'},
        {"mercenaries", 72, "feudalism+training", 'm'}, {"guilds", 86, "feudalism+civilservice", 'e'},
        {"exploration", 66, "feudalism+civilservice", 'e'}, {"humanism", 82, "drama+civilservice", 'e'}, {"monarchy", 62, "theology+civilservice", 'e'},
        {"divine", 28, "monarchy+theology", 'e'}, {"reform", 24, "divine+exploration", 'e'}, {"diplomacy", 56, "civilservice+guilds", 'e'},
        {"enlightenment", 66, "humanism+diplomacy", 'e'},
        {"nationalism", 88, "exploration+humanism", 'm'}, {"economy", 80, "exploration+feudalism", 'e'}, {"opera", 74, "humanism+enlightenment", 'e'},
        {"colonialism", 54, "exploration+diplomacy", 'e'}, {"urbanization", 76, "economy+guilds", 'e'}, {"engineeringcorps", 86, "urbanization+nationalism", 'e'},
        {"naturalhistory", 52, "colonialism", 'e'},
        {"ideology", 96, "nationalism+economy", 'e'}, {"media", 82, "humanism+economy", 'e'}, {"conservation", 62, "naturalhistory", 'e'},
        {"mobilization", 86, "nationalism+engineeringcorps", 'm'}, {"suffrage", 60, "ideology+urbanization", 'e'}, {"classstruggle", 86, "ideology+guilds", 'e'},
        {"totalitarian", 80, "ideology+mobilization", 'm'},
        {"coldwar", 76, "ideology+mobilization", 'e'}, {"professional", 50, "media+conservation", 'e'}, {"rapiddeployment", 80, "coldwar+engineeringcorps", 'm'},
        {"globalization", 70, "ideology+media", 'e'}, {"socialmedia", 60, "media+coldwar", 'e'}, {"environmentalism", 60, "conservation+globalization", 'e'},
        {"infosociety", 64, "media+coldwar", 'e'}, {"opensource", 66, "infosociety", 'e'}, {"digitalsovereignty", 50, "infosociety+rapiddeployment", 'e'},
        {"attention", 54, "socialmedia+professional", 'e'}, {"climateaccord", 50, "environmentalism", 'e'},
        {"nearfuture", 80, "globalization+socialmedia", 'e'}, {"algorithmic", 80, "opensource+digitalsovereignty", 'e'}, {"ubi", 50, "attention+suffrage", 'e'},
        {"posthuman", 70, "algorithmic+climateaccord", 'e'}, {"futurecivic", 70, "nearfuture+environmentalism+rapiddeployment+posthuman", 'e'}};
    return table;
}

class Empire {
public:
    Empire(Ctx& ctx, Strategy& strategy) : c(ctx), w(ctx.w), s(strategy) {}
    void run() {
        study("research", techTable(), w.techs, w.science);
        study("civic", civicTable(), w.civics, w.culture);
        constitution();
        tally();
        production();
        treasury();
        commerce();
        statecraft();
    }

private:
    Ctx& c; World& w; Strategy& s;
    // Running totals of what exists plus what this pass has already ordered.
    int fighters = 0, chargers = 0, shooters = 0, siege = 0, settlers = 0, builders = 0, traders = 0, scouts = 0, wonders = 0, spaceports = 0, militaryBought = 0;
    std::unordered_set<int> usedDistrictTiles;
    std::unordered_set<std::string_view> wondersStarted;
    bool spaceProjectRunning = false;
    double pendingUpkeep = 0;              // payroll added by recruits ordered in this pass
    int supportOrdered = 0;                // rams and towers ordered in this pass

    // ---- research and civics ------------------------------------------------
    void study(std::string_view type, const std::vector<Advance>& table, const std::unordered_set<std::string_view>& known, double income) {
        const auto& options = w.actsOfType(type);
        if (options.empty()) return;
        const std::string_view current = c.me()[type].sv();
        const bool coastal = [&] { for (const City& city : w.cities) { bool sea = false; w.eachNeighbor(city.tile, [&](int id) { if (w.tiles[id].known && w.tiles[id].water) sea = true; }); if (sea) return true; } return false; }();
        const bool arming = c.mem.warPhase >= 1 || c.wartime || c.homeInvaded;
        auto row = [&](std::string_view key) -> const Advance* { for (const Advance& a : table) if (key == a.key) return &a; return nullptr; };
        // The road to the stars: everything the last space project and its accelerators depend on.
        std::unordered_set<std::string_view> road;
        const bool racing = type == "research" && c.me()["plan"]["scienceVictory"].flag(true) && known.count("education");
        if (racing) {
            std::vector<std::string_view> open = {"nanotech", "lasers"};
            if (known.count("lasers") || c.me()["resources"]["aluminum"].num() > 0) open.push_back("fusion");
            while (!open.empty()) {
                const std::string_view key = open.back(); open.pop_back();
                if (known.count(key) || !road.insert(key).second) continue;
                const Advance* info = row(key);
                if (!info) continue;
                const std::string_view req = info->req;
                std::size_t pos = 0;
                while (!req.empty() && pos <= req.size()) {
                    const std::size_t stop = req.find('+', pos);
                    open.push_back(req.substr(pos, stop == std::string_view::npos ? req.size() - pos : stop - pos));
                    if (stop == std::string_view::npos) break;
                    pos = stop + 1;
                }
            }
        }
        const double focus = known.count("electricity") ? 2.6 : known.count("scientifictheory") ? 2.0 : 1.5;
        auto worth = [&](const Advance& a) {
            double v = a.value;
            if (a.tag == 'm') v *= arming ? 1.4 : 0.92;
            if (a.tag == 'n') v *= coastal ? 1.0 : 0.45;
            if (std::string_view(a.key) == "shipbuilding" && s.sites.size() < 2 && w.cities.size() < 8 && coastal) v *= 1.6;
            if (racing) v *= road.count(a.key) ? focus : (c.homeInvaded && a.tag == 'm' ? 1.0 : 1.0 / std::sqrt(focus));
            return v;
        };
        const Act* best = nullptr; double bestScore = -1e18, currentScore = -1e18;
        for (int i : options) {
            const Act& a = w.acts[i];
            const Advance* info = row(a.item);
            double value = info ? worth(*info) : 50;
            // Gateways inherit a share of the advances they unlock.
            for (const Advance& next : table) {
                if (known.count(next.key)) continue;
                const std::string_view req = next.req;
                std::size_t pos = 0; int needs = 0; bool gates = false;
                while (pos <= req.size() && !req.empty()) {
                    const std::size_t stop = req.find('+', pos);
                    const std::string_view one = req.substr(pos, stop == std::string_view::npos ? req.size() - pos : stop - pos);
                    if (!known.count(one)) { ++needs; if (one == a.item) gates = true; }
                    if (stop == std::string_view::npos) break;
                    pos = stop + 1;
                }
                if (gates) value += worth(next) * 0.55 / needs;
            }
            value += std::clamp(a.h["urgentValue"].num(), 0.0, 90.0);
            const double cost = std::max(1.0, a.h["effectiveCost"].num(a.h["cost"].num(100)));
            const double left = std::max(0.0, cost - a.h["progress"].num());
            const double turns = left / std::max(0.5, income);
            double score = value / (turns + 1.2);
            if (a.h["boosted"].flag()) score *= 1.08;
            if (a.item == current) { score *= 1.12; currentScore = score; }
            if (score > bestScore) { bestScore = score; best = &a; }
        }
        if (!best) return;
        // Stay the course unless something is clearly better; progress is kept either way.
        if (!current.empty() && currentScore > -1e17 && best->item != current && bestScore < currentScore * 1.25) return;
        if (best->item == current) return;
        c.order(*best, prio::Research);
    }

    // ---- government and policies -------------------------------------------
    void constitution() {
        const Act* best = nullptr; double bestScore = 0;
        for (std::string_view type : {std::string_view("government"), std::string_view("policies")})
            for (int i : w.actsOfType(type)) {
                const Act& a = w.acts[i];
                const double cost = a.h["goldCost"].num();
                if (cost > c.spend + (a.h["free"].flag() ? 1e9 : 0)) continue;
                double score = a.h["netBenefit"].num();
                if (score <= 0) continue;
                if (a.type == "government") {
                    score += 25;
                    const bool arming = c.mem.warPhase >= 1 || c.wartime;
                    if (a.item == "oligarchy" || a.item == "fascism") score += arming ? 40 : 5;
                    if (a.item == "autocracy" || a.item == "communism" || a.item == "synthetic") score += 22;
                    if (a.item == "monarchy" || a.item == "merchant" || a.item == "democracy") score += 10;
                }
                if (score > bestScore) { bestScore = score; best = &a; }
            }
        if (best) { c.order(*best, prio::Nation + 50); c.spend -= best->h["goldCost"].num(); }
    }

    // ---- production ---------------------------------------------------------
    void tally() {
        fighters = c.landFighters + c.queuedFighters; chargers = c.chargers + c.queuedChargers; shooters = c.shooters + c.queuedShooters;
        siege = c.siegeGuns + c.queuedSiege; settlers = static_cast<int>(c.settlers.size()) + c.queuedSettlers;
        builders = static_cast<int>(c.builders.size()) + c.queuedBuilders; traders = static_cast<int>(c.traders.size()) + c.queuedTraders;
        scouts = c.recon + c.queuedRecon;
        for (const City& city : w.cities) {
            if (city.hasDistrict("spaceport") || city.producing == "spaceport") ++spaceports;
            if (anyOf(city.producing, {"satellite", "moon", "colony", "mars_colony", "exoplanet"})) spaceProjectRunning = true;
            if (!city.idle && city.raw["production"]["tile"].isNumber()) usedDistrictTiles.insert(city.raw["production"]["tile"].i32());
        }
    }
    static bool spaceStage(std::string_view item) { return anyOf(item, {"satellite", "moon", "colony", "mars_colony", "exoplanet"}); }

    // Value of one production option for one city. Negative means "do not".
    struct Arsenal { double blade = 0, bow = 0, gun = 0; };      // best power on offer per role
    double appraise(const Act& a, const City& city, const CityWatch& cw, const Arsenal& arsenal) {
        J h = a.h;
        const std::string_view item = h["baseItem"].sv(a.item), kind = h["kind"].sv();
        const double turns = std::max(1.0, h["turns"].num(1));
        const double urgency = h["defenseUrgency"].num();
        const bool housingShort = h["housing"].num(99) <= h["population"].num() + 1;
        const bool housingFull = h["housing"].num(99) <= h["population"].num();        // growth already throttled to a third
        const bool threatened = cw.pressed() || urgency > 0;
        const bool arming = c.mem.warPhase >= 1 || c.wartime;
        double base = -1;

        if (h["obsolete"].flag() || h["strategicDeposit"].flag() || !c.stockAllows(a)) return -1;
        if (kind == "unit") {
            if (item == "settler") {
                if (settlers - static_cast<int>(c.settlers.size()) - c.queuedSettlers >= s.wantSettlers || threatened || city.pop < 2) return -1;
                base = 320 + (city.pop >= 4 ? 30 : 0) - (city.capital && w.cities.size() == 1 ? 0 : 10);
            } else if (item == "builder") {
                if (builders >= s.wantBuilders || threatened) return -1;
                base = 190 + std::min(40, s.backlog * 3);
                if (w.cities.size() == 1 && builders == 0) base += 40;
            } else if (item == "trader") {
                const int capacity = c.me()["tradeCapacity"].i32(1);
                if (!h["tradeOpportunity"].flag() || traders >= capacity || threatened) return -1;
                base = 150;
            } else if (h["recon"].flag() || item == "scout") {
                if (scouts >= (s.standardTurn < 90 ? 2 : 1) || threatened || s.standardTurn > 140 || !payrollAllows(h["upkeep"].num())) return -1;
                base = 95;
            } else if (h["military"].flag()) {
                const std::string_view domain = h["domain"].sv("land");
                if (domain != "land" || h["airOnly"].flag()) return -1;         // fleets and air wings are handled separately
                const double power = std::max(h["strength"].num(), h["ranged"].num());
                const bool gun = h["siege"].flag(), bow = !gun && h["ranged"].num() > 0, blade = !gun && !bow;
                if (blade && !h["canCapture"].flag()) return -1;
                const int deficit = s.wantFighters - fighters;
                if (deficit <= 0 && urgency <= 0) return -1;
                if (!(cw.enemies && cw.nearest <= 2) && !payrollAllows(h["upkeep"].num())) return -1;
                const double total = std::max(4.0, static_cast<double>(s.wantFighters));
                const double wantGuns = s.wallsAhead && s.wallLevel >= 3 ? std::max(3.0, total * 0.28) : (w.hasTech("engineering") ? total * 0.1 : 0.0);
                const double wantBows = total * 0.34;
                const double wantBlades = std::max(2.0, total - wantGuns - wantBows);
                const double need = gun ? wantGuns - siege : bow ? wantBows - shooters : wantBlades - chargers;
                const double best = gun ? arsenal.gun : bow ? arsenal.bow : arsenal.blade;
                const double quality = best > 0 ? power / best : 1;
                // In peace the army is topped up behind the economy; once prey is chosen it comes first.
                const bool mobilised = arming || c.homeInvaded || urgency > 0;
                base = (mobilised ? 150 : 64) + std::min(deficit, 6) * (mobilised ? 16 : 9) + std::clamp(need, -3.0, 3.0) * (mobilised ? 22 : 10) + 70 * quality * quality - 70;
                if (arming) base += 45;
                if (blade && s.wallLevel >= 1 && s.wallLevel <= 2 && isCavalryType(item)) base -= 28;   // towers and rams only serve infantry
                if (c.homeInvaded) base += 90;
                if (urgency > 0) base += 420 * urgency + power - (gun ? 150 : 0);
                if (gun && cw.enemies > 0) base -= 60;
                base -= h["upkeep"].num() * 0.8;
            } else if (h["medical"].flag() || h["specialty"].flag() || h["civilian"].flag()) {
                // Rams and towers earn their keep only when a walled objective is ahead.
                // A tower lets infantry storm over ancient and medieval walls; a ram breaks ancient ones.
                const bool fits = item == "siegetower" ? s.wallLevel >= 1 && s.wallLevel <= 2 : item == "batteringram" ? s.wallLevel == 1 : false;
                if (fits && c.mem.warPhase >= 1) {
                    int have = supportOrdered; for (const Unit* u : c.others) if (u->support) ++have;
                    for (const City& other : w.cities) if (other.producing == "batteringram" || other.producing == "siegetower") ++have;
                    if (have < 2) base = item == "siegetower" ? 210 : 170;
                }
                if (base < 0) return -1;
            } else return -1;
        } else if (urgency > 0) {
            // A city under threat builds walls or soldiers, nothing else.
            if (item != "walls" && item != "repair_outer_defenses") return -1;
            base = 260;
        } else if (kind == "district") {
            const double adjacency = h["adjacency"].num();
            if (a.tile >= 0 && usedDistrictTiles.count(a.tile)) return -1;
            if (item == "campus") base = 104 + adjacency * 6;
            else if (item == "commercial") base = 88 + adjacency * 5 + (w.netGold < 5 ? 35 : 0);
            else if (item == "industrial") base = 102 + adjacency * 6;
            else if (item == "theater") base = (s.cultureRace ? 125 : 100) + adjacency * 5;
            else if (item == "harbor") base = 74 + adjacency * 5;
            else if (item == "holy") base = 30 + adjacency * 3;
            else if (item == "aqueduct") base = housingFull ? 175 : housingShort ? 125 : 42;
            else if (item == "dam") base = housingFull ? 120 : housingShort ? 95 : 55;
            else if (item == "neighborhood") base = housingFull ? 160 : housingShort ? 115 : 40;
            else if (item == "entertainment" || item == "waterpark") base = city.amenities < 0 ? 115 : 46;
            else if (item == "govplaza") base = 135;
            else if (item == "diplomatic_quarter") base = 104;
            else if (item == "preserve") base = housingFull ? 140 : housingShort ? 96 : 58;
            else if (item == "barracks") base = arming ? 78 : 46;
            else if (item == "canal") base = 50;
            else if (item == "nationalpark") base = s.cultureRace ? 110 : 80;
            else if (item == "airport") base = s.cultureRace ? 96 : 66;
            else if (item == "spaceport") {
                if (!s.spaceRace || spaceports >= std::max(1, h["spaceLimit"].i32(1))) return -1;
                base = 330;
            }
            else if (item == "missilesilo") return -1;
            else base = 60 + adjacency * 4;                       // unique districts of a leader
            base -= h["placementLoss"].num() * 5 + h["siteRisk"].num() * 0.6;
        } else if (kind == "building") {
            if (item == "monument") base = 92 + (city.pop <= 3 ? 14 : 0) + (city.loyalty < 70 ? 40 : 0);
            else if (item == "granary") base = 64 + (housingFull ? 100 : housingShort ? 70 : 0);
            else if (item == "library") base = 92;
            else if (item == "university") base = 106;
            else if (item == "lab") base = 120;
            else if (item == "nuclear") base = 124;
            else if (item == "datacenter") base = 110;
            else if (item == "market") base = 78 + (w.netGold < 5 ? 30 : 0);
            else if (item == "bank") base = 88;
            else if (item == "exchange") base = 98;
            else if (item == "workshop") base = 96;
            else if (item == "factory") base = 110;
            else if (anyOf(item, {"coalplant", "oilplant", "powerplant", "hydroplant", "windplant", "solarplant"})) base = 104 + std::min(30.0, h["climateUtility"].num() * 0.2);
            else if (item == "watermill") base = 76;
            else if (item == "amphitheater") base = s.cultureRace ? 112 : 90;
            else if (item == "museum" || item == "archaeological_museum" || item == "opera") base = s.cultureRace ? 118 : 94;
            else if (item == "broadcast" || item == "mediahub") base = s.cultureRace ? 124 : 98;
            else if (item == "shrine") base = 26;
            else if (item == "temple") base = 34;
            else if (item == "lighthouse") base = 70;
            else if (item == "shipyard") base = 74;
            else if (item == "seaport") base = 80;
            else if (item == "sewer") base = housingFull ? 140 : housingShort ? 100 : 36;
            else if (item == "reservoir") base = housingFull ? 120 : housingShort ? 84 : 34;
            else if (item == "walls") base = cw.pressed() ? 170 : cw.frontier ? (c.wartime ? 96 : 52) : 22;
            else if (anyOf(item, {"medievalwalls", "renaissancewalls", "steelwalls"})) base = cw.pressed() ? 120 : cw.frontier ? (c.wartime ? 70 : 44) : 16;
            else if (anyOf(item, {"ancestralhall", "warlords_throne", "foreignministry"})) base = 92;
            else if (anyOf(item, {"consulate", "chancery"})) base = 78;
            else if (anyOf(item, {"grove", "sanctuary"})) base = 64;
            else if (item == "stadium" || item == "ferriswheel" || item == "aquarium" || item == "aquaticscenter") base = city.amenities < 1 ? 80 : 44;
            else if (item == "floodbarrier" || item == "carbonrecapture") base = std::min(90.0, h["climateUtility"].num(20));
            else if (item == "cybercommand") base = 40;
            else base = 62;                                          // unique buildings of a leader
        } else if (kind == "wonder") {
            // Three wonders carry diplomatic victory points (4, 2 and 1). They are ours to build, never theirs.
            const int seats = item == "statue_of_liberty" ? 4 : item == "mahabodhi_temple" ? 2 : item == "potala_palace" ? 1 : 0;
            const double limit = std::max(5.0, 22 * w.pace) * (seats ? 1.7 : 1.0);
            if (turns > limit || threatened || wondersStarted.count(a.item)) return -1;
            if (!seats && wonders >= 1 + static_cast<int>(w.cities.size()) / 4) return -1;
            if (a.tile >= 0 && usedDistrictTiles.count(a.tile)) return -1;
            base = (s.cultureRace ? 100 : 84) + h["wonderUtility"].num() * 3.2 - h["placementLoss"].num() * 5 + (seats ? 50 + 30 * seats : 0);
            if (arming && fighters < s.wantFighters) base -= 30;
        } else if (kind == "project") {
            if (spaceStage(item)) { if (spaceProjectRunning) return -1; base = 520; }
            else if (item == "ground_laser" || item == "orbital_laser") base = h["spaceRemaining"].num() - turns > 2 ? 300 : -1;
            else if (item == "repair_outer_defenses") {
                J repair = h["wallRepair"];
                if (!repair["ready"].flag(true)) return -1;
                const double loss = repair["damage"].num() / std::max(1.0, repair["capacity"].num(100));
                base = 30 + 110 * loss + (c.wartime ? 50 : 0);
            }
            else if (item == "research") base = s.spaceRace ? 74 : w.progress > 0.3 ? 40 : 16;
            else if (item == "festival") base = s.cultureRace ? 46 : 12;
            else if (item == "prayer") base = 3;
            else if (item == "manhattan" || item == "ivy" || item == "atomicbomb" || item == "hydrogenbomb") {
                if (!c.wartime || w.progress < 0.5) return -1;
                base = 60;
            }
            else base = 20;
        }
        if (base < 0) return -1;
        double score = base * 3.2 / (2.2 + turns);
        score += std::clamp(h["cityStateQuest"].num(), 0.0, 45.0) * 0.4;
        return score;
    }
    // A recruit is affordable when income stays positive, or the vault can carry the gap for a long while.
    bool payrollAllows(double upkeep) const {
        const double net = w.netGold - pendingUpkeep - upkeep;
        return net >= 0 || w.gold >= -net * 18 / std::max(0.25, w.pace * 4) + 30;
    }
    void note(const Act& a) {
        J h = a.h; const std::string_view item = h["baseItem"].sv(a.item), kind = h["kind"].sv();
        if (kind == "unit") pendingUpkeep += h["upkeep"].num();
        if (item == "settler") ++settlers; else if (item == "builder") ++builders; else if (item == "trader") ++traders;
        else if (item == "batteringram" || item == "siegetower") ++supportOrdered;
        else if (h["recon"].flag() || item == "scout") ++scouts;
        else if (kind == "unit" && h["military"].flag()) {
            ++fighters;
            if (h["siege"].flag()) ++siege; else if (h["ranged"].num() > 0) ++shooters; else ++chargers;
        }
        if (a.tile >= 0) usedDistrictTiles.insert(a.tile);
        if (kind == "wonder") { ++wonders; wondersStarted.insert(a.item); }
        if (item == "spaceport") ++spaceports;
        if (spaceStage(item)) spaceProjectRunning = true;
    }
    const Act* filler(const std::vector<int>& options, const Arsenal& arsenal) {
        const Act* best = nullptr; double top = -1e9;
        for (int i : options) {
            const Act& a = w.acts[i]; J h = a.h;
            if (a.type != "produce" || h["obsolete"].flag() || h["strategicDeposit"].flag() || !c.stockAllows(a)) continue;
            const std::string_view item = h["baseItem"].sv(a.item), kind = h["kind"].sv();
            const double turns = std::max(1.0, h["turns"].num(1));
            double value = -1e9;
            if (kind == "project") value = item == "research" ? 40 : item == "festival" ? 36 : item == "prayer" ? 10 : -1e9;
            else if (kind == "building" || kind == "district") value = 30 - turns;
            else if (kind == "unit") {
                if (item == "builder") value = builders < static_cast<int>(w.cities.size()) + 1 ? 26 - turns : 2;
                else if (item == "trader") value = h["tradeOpportunity"].flag() && traders < c.me()["tradeCapacity"].i32(1) ? 34 : -1e9;
                else if (item == "settler") value = static_cast<int>(w.cities.size()) + settlers < c.cityCap && !s.sites.empty() ? 20 - turns : -1e9;
                else if (h["military"].flag() && h["domain"].sv("land") == "land" && !h["airOnly"].flag() && !h["recon"].flag()) {
                    const double power = std::max(h["strength"].num(), h["ranged"].num());
                    const double best = std::max({arsenal.blade, arsenal.bow, arsenal.gun, 1.0});
                    value = payrollAllows(h["upkeep"].num()) ? 12 + 10 * power / best - turns : -1e9;
                }
            }
            if (value > top) { top = value; best = &a; }
        }
        return best;
    }
    void production() {
        // Strong cities choose first so that they take the expensive work.
        std::vector<int> order(w.cities.size());
        for (std::size_t i = 0; i < order.size(); ++i) order[i] = static_cast<int>(i);
        std::sort(order.begin(), order.end(), [&](int a, int b) { return w.cities[a].prodYield > w.cities[b].prodYield; });
        for (const City& city : w.cities) if (!city.idle && city.raw["production"]["kind"].sv() == "wonder") ++wonders;
        for (int index : order) {
            const City& city = w.cities[index]; const CityWatch& cw = c.watch[index];
            const auto& options = w.actsOfCity(city.id);
            Arsenal arsenal;
            for (int i : options) {
                const Act& a = w.acts[i];
                if (a.type != "produce" || !a.h["military"].flag() || a.h["domain"].sv("land") != "land" || a.h["obsolete"].flag() || a.h["airOnly"].flag()) continue;
                const double power = std::max(a.h["strength"].num(), a.h["ranged"].num());
                if (a.h["siege"].flag()) arsenal.gun = std::max(arsenal.gun, power);
                else if (a.h["ranged"].num() > 0) arsenal.bow = std::max(arsenal.bow, power);
                else if (a.h["canCapture"].flag()) arsenal.blade = std::max(arsenal.blade, power);
            }
            bool gateJam = false;
            if (city.stalled) for (int i : options) { const Act& a = w.acts[i]; if (a.type == "produce" && a.item == city.producing && a.h["kind"].sv() == "unit") { gateJam = true; break; } }
            const Act* best = nullptr; double bestScore = 0;
            for (int i : options) {
                const Act& a = w.acts[i];
                if (a.type != "produce") continue;
                if (gateJam && a.h["kind"].sv() == "unit") continue;
                // A busy city only changes course to save itself; a stalled order is replaced at once.
                if (!city.idle && !city.stalled && !(a.h["defenseUrgency"].num() > 0 && a.h["military"].flag() && !city.raw["productionMilitary"].flag())) continue;
                const double score = appraise(a, city, cw, arsenal);
                if (score > bestScore) { bestScore = score; best = &a; }
            }
            // An idle city is a wasted city: when nothing is wanted, take the most useful filler.
            if (!best && (city.idle || city.stalled)) best = filler(options, arsenal);
            if (!best) continue;
            c.order(*best, prio::Produce + std::min(200.0, bestScore));
            note(*best);
        }
    }

    // ---- treasury -----------------------------------------------------------
    // Gold that sits in the vault wins nothing. Finish what matters most with it.
    void treasury() {
        struct Offer { const Act* act; double value, cost; };
        std::vector<Offer> offers;
        const bool arming = c.mem.warPhase >= 1 || c.wartime;
        for (int i : w.actsOfType("purchase")) {
            const Act& a = w.acts[i]; J h = a.h;
            const double cost = h["goldCost"].num(1e9), remaining = h["remaining"].num(1);
            const std::string_view item = h["baseItem"].sv(a.item);
            double value = 0;
            if (h["defenseUrgency"].num() > 0) value = h["military"].flag() ? 900 : 0;
            else if (item == "settler") value = 420;
            else if (item == "builder") value = 240;
            else if (item == "trader") value = 200;
            else if (h["military"].flag()) value = (arming ? 260 : 140) + (c.homeInvaded ? 300 : 0);
            else if (!h["unit"].flag()) value = 180;
            else value = 60;
            if (remaining < 2 && value < 800) value *= 0.35;       // about to finish anyway
            if (value <= 0) continue;
            offers.push_back({&a, value * (1.0 + std::min(6.0, remaining) * 0.08), cost});
        }
        std::sort(offers.begin(), offers.end(), [](const Offer& x, const Offer& y) { return x.value / (x.cost + 40) > y.value / (y.cost + 40); });
        for (const Offer& offer : offers) {
            double cost = offer.cost;
            if (offer.act->h["military"].flag()) cost *= 1.0 + 0.3 * militaryBought + 0.05 * militaryBought * std::max(0, militaryBought - 1);
            const bool vital = offer.value >= 800;
            if (cost > (vital ? std::max(0.0, w.gold - c.me()["committedGold"].num()) : c.spend)) continue;
            if (!c.stockAllows(*offer.act)) continue;
            c.order(*offer.act, prio::Buy + (vital ? 700 : 0));
            c.spend -= cost;
            if (offer.act->h["military"].flag()) ++militaryBought;
        }
    }

    // ---- trade --------------------------------------------------------------
    void commerce() {
        int budget = c.me()["tradeCapacity"].i32(1) - c.me()["tradeRoutes"].i32();
        std::set<std::pair<int, int>> opened;
        std::unordered_map<int, const Act*> bestRoute; std::unordered_map<int, double> bestValue;
        const double goldWeight = w.netGold < 8 ? 1.5 : 0.8;
        for (int i : w.actsOfType("trade")) {
            const Act& a = w.acts[i]; J y = a.h["yields"];
            const double value = y["gold"].num() * goldWeight + y["production"].num() * 1.3 + y["food"].num() * 1.0 + y["science"].num() * 1.1
                + y["culture"].num() * 0.9 + y["faith"].num() * 0.3 + (a.h["newPost"].flag() ? 1.5 : 0) - a.h["distance"].num() * 0.05
                + (a.h["foreign"].flag() ? (s.cultureRace ? 5.0 : 1.5) : 0);
            const int key = a.unit >= 0 ? a.unit : -1 - a.city;
            if (!bestRoute.count(key) || value > bestValue[key]) { bestRoute[key] = &a; bestValue[key] = value; }
        }
        std::vector<std::pair<double, const Act*>> ranked;
        for (const auto& [key, act] : bestRoute) ranked.push_back({bestValue[key], act});
        std::sort(ranked.begin(), ranked.end(), [](const auto& x, const auto& y) { return x.first > y.first; });
        for (const auto& [value, act] : ranked) {
            if (budget <= 0) break;
            if (act->unit >= 0 && !c.book.unitFree(act->unit)) continue;
            if (!opened.insert({act->city, act->targetCity}).second) continue;
            c.order(*act, prio::Nation + 80); --budget;
        }
        // A trader with no route from here moves to a city that has one.
        std::unordered_map<int, const Act*> move;
        for (int i : w.actsOfType("relocateTrader")) {
            const Act& a = w.acts[i];
            if (a.unit < 0 || !c.book.unitFree(a.unit) || bestRoute.count(a.unit)) continue;
            if (!a.h["tradeOpportunity"].flag()) continue;
            if (!move.count(a.unit) || a.h["utility"].num() > move[a.unit]->h["utility"].num()) move[a.unit] = &a;
        }
        for (const auto& [unit, act] : move) c.order(*act, prio::Nation);
    }

    // ---- the world congress -------------------------------------------------
    // Twenty diplomatic points win the game. A ballot on the winning side is worth one point, the
    // leadership resolution gives or takes two. We vote with the predictable majority, outbid the
    // field for the leadership while nobody is close, and turn every vote against a contender.
    void congress() {
        J current = w.obs["congress"]["current"];
        std::set<std::string> open;
        for (int i : w.actsOfType("voteCongress")) open.insert(w.acts[i].a["topic"].str());
        if (!current.isObject() || open.empty()) return;
        const int id = current["id"].i32();
        double favor = c.me()["diplomaticFavor"].num();
        std::unordered_set<int> fighting;
        for (J treaty : w.obs["diplomacy"]["treaties"]) if (treaty["status"].sv() == "war") { fighting.insert(treaty["from"].i32(-1)); fighting.insert(treaty["to"].i32(-1)); }
        int top = -1, myWeight = 1, strongest = 1, warring = 0, calm = 0;
        double topPoints = -1, myPoints = 0;
        for (J seat : current["participants"]) {
            const int pid = seat.i32(-1);
            const std::string key = std::to_string(pid);
            const int weight = current["weights"][key].i32(1);
            const double points = current["standings"][key].num();
            if (pid == w.myId) { myWeight = weight; myPoints = points; continue; }
            strongest = std::max(strongest, weight);
            if (points > topPoints) { topPoints = points; top = pid; }
            (fighting.count(pid) ? warring : calm) += weight;
        }
        auto price = [](int n) { return 5.0 * n * (n + 1); };
        auto afford = [&](int want) { int n = 0; while (n < want && n < 10 && price(n + 1) <= favor) ++n; return n; };
        auto vote = [&](const std::string& topic, const char* choice, int target, int extra) {
            std::string body = "{\"type\":\"voteCongress\",\"congress\":" + std::to_string(id) + ",\"topic\":\"" + topic + "\",\"choice\":\"" + choice + "\"";
            if (target >= 0) body += ",\"target\":" + std::to_string(target);
            body += ",\"extra\":" + std::to_string(extra) + "}";
            c.book.giveRaw(std::move(body), prio::Nation + 5);
            favor -= price(extra);
        };
        if (open.count("leadership")) {
            if (top >= 0 && topPoints >= 14 && topPoints >= myPoints) vote("leadership", "lose", top, afford(topPoints >= 16 ? 10 : 6));
            else if (myPoints >= 14) vote("leadership", "gain", w.myId, afford(3));          // the world votes against us; a refused bid is refunded
            else vote("leadership", "gain", w.myId, afford(std::clamp(strongest + 5 - myWeight, 0, 10)));
            open.erase("leadership");
        }
        const bool hoard = topPoints >= 10;      // a contender is rising: favor is kept for the ballots that stop him
        for (const std::string& topic : open) {
            const bool divisive = topic == "science" || topic == "relief";      // nations at war vote these down
            vote(topic, divisive && warring > calm ? "oppose" : "support", -1, hoard ? 0 : afford(favor >= 150 ? 2 : favor >= 40 ? 1 : 0));
        }
    }

    // ---- the smaller offices of state ---------------------------------------
    void statecraft() {
        // One choice per office, by the public utility estimate, with our own vetoes.
        auto bestOf = [&](std::string_view type, double floor, auto&& allow) -> const Act* {
            const Act* best = nullptr; double top = floor;
            for (int i : w.actsOfType(type)) {
                const Act& a = w.acts[i];
                if (!allow(a)) continue;
                const double u = a.h["utility"].num(-100);
                if (u > top) { top = u; best = &a; }
            }
            return best;
        };
        auto affordable = [&](const Act& a) { return a.h["goldCost"].num() <= c.spend; };
        auto pay = [&](const Act* a, double priority) { if (!a) return; c.order(*a, priority); c.spend -= a->h["goldCost"].num(); };
        auto notPrey = [&](const Act& a) { return a.player != c.mem.victim; };
        auto friendWorthy = [&](const Act& a) { return a.player != c.mem.victim && !s.prey.count(a.player); };

        for (int i : w.actsOfType("keepCity")) c.order(w.acts[i], prio::KeepCity);
        if (const Act* a = bestOf("leaderAbility", 0, [&](const Act&) { return !w.cities.empty(); })) c.order(*a, prio::Nation + 60);
        pay(bestOf("appointGovernor", 0, [](const Act&) { return true; }), prio::Nation + 40);
        pay(bestOf("promoteGovernor", 0, [](const Act&) { return true; }), prio::Nation + 35);
        pay(bestOf("assignGovernor", 60, [](const Act&) { return true; }), prio::Nation + 30);
        pay(bestOf("sendCityEnvoy", 0, [](const Act&) { return true; }), prio::Nation + 25);
        pay(bestOf("recruitSpy", 0, affordable), prio::Nation + 20);
        {   // One mission per idle spy. Sabotaging a rival star programme and guarding our own come first.
            std::unordered_set<int> launched;
            for (J signal : w.obs["scienceRace"]["signals"]) if (!signal["arrived"].flag()) launched.insert(signal["player"].i32(-1));
            const int myStage = c.me()["spaceStage"].i32();
            std::unordered_map<int, const Act*> perSpy; std::unordered_map<int, double> perValue;
            for (int i : w.actsOfType("spyMission")) {
                const Act& a = w.acts[i]; const int spy = a.a["spy"].i32(-1);
                const std::string_view mission = a.a["mission"].sv();
                double value = a.h["utility"].num();
                const ForeignCity* target = w.foreignCity(a.city);
                const Rival* owner = target ? w.rival(target->owner) : nullptr;
                if (mission == "rocketry" && owner && (launched.count(owner->id) || owner->spaceStage >= 3)) value += 300;
                else if (mission == "technology" && owner && owner->spaceStage > myStage) value += 40;
                else if (mission == "counterspy" && w.city(a.city) && myStage >= 2 && (w.city(a.city)->hasDistrict("spaceport") || w.city(a.city)->capital)) value += 120;
                if (value > 20 && (!perSpy.count(spy) || value > perValue[spy])) { perSpy[spy] = &a; perValue[spy] = value; }
            }
            // When a rival is about to launch, idle agents wait for the sabotage window instead of
            // disappearing into long routine missions (one keeps guarding our own programme).
            bool rivalNearLaunch = false;
            for (const Rival& r : w.rivals) if (r.alive && r.spaceStage >= 3 && !launched.count(r.id)) rivalNearLaunch = true;
            int routine = 0;
            for (const auto& [spy, act] : perSpy) {
                if (rivalNearLaunch && perValue[spy] < 250 && ++routine > 1) continue;
                c.order(*act, prio::Nation + 15);
            }
        }
        pay(bestOf("cyberOp", 18, [](const Act&) { return true; }), prio::Nation + 10);
        {   // world congress: the best option of every open topic
            congress();
            std::map<int, const Act*> perAgenda;
            for (int i : w.actsOfType("voteAid")) { const Act& a = w.acts[i]; if (a.a["choice"].sv() == a.h["choice"].sv() && a.a["choice"].sv() != "aid") perAgenda[a.a["agenda"].i32()] = &a; }
            for (const auto& [agenda, act] : perAgenda) c.order(*act, prio::Nation + 5);
        }
        // Courtesies cost little and keep the other borders quiet while we deal with our prey.
        {   // Every court shares one audience cooldown per nation: one request per rival and pass.
            std::unordered_map<int, const Act*> audience;
            for (std::string_view type : {std::string_view("typedAlliance"), std::string_view("friendship"), std::string_view("tradeDeal"),
                                          std::string_view("embassy"), std::string_view("delegation"), std::string_view("demand")})
                for (int i : w.actsOfType(type)) {
                    const Act& a = w.acts[i];
                    if (!affordable(a) || !notPrey(a) || a.h["utility"].num(-100) <= 0) continue;
                    if ((a.type == "friendship" || a.type == "typedAlliance") && !friendWorthy(a)) continue;
                    if (!audience.count(a.player) || a.h["utility"].num() > audience[a.player]->h["utility"].num()) audience[a.player] = &a;
                }
            for (const auto& [rival, act] : audience) pay(act, prio::Nation);
        }
        if (c.wartime) pay(bestOf("levyCityState", 0, affordable), prio::Nation + 45);
        pay(bestOf("peaceCityState", 0, [](const Act&) { return true; }), prio::Nation);
        for (int i : w.actsOfType("openBorders")) {
            const Act& a = w.acts[i];
            if (!notPrey(a) || c.wartime) continue;
            if (a.h["opinion"].num(-100) >= 10 && a.h["militaryPressure"].num() < 6) { c.order(a, prio::Nation - 20); break; }
        }
        // Great people: the host already spends our faith on them; an overflowing vault adds gold.
        {
            const bool arming = c.mem.warPhase >= 1 || c.wartime;
            const Act* pick = nullptr; double top = 0, price = 0;
            for (int i : w.actsOfType("patronizeGreatPerson")) {
                const Act& a = w.acts[i];
                if (a.a["currency"].sv() != "gold") continue;
                for (J person : w.obs["greatPeople"]["candidates"]) {
                    if (person["key"].sv() != a.item) continue;
                    const double cost = person["gold"].num(1e9);
                    if (cost > c.spend * 0.7) break;
                    if (person["points"].num() >= person["threshold"].num(1e9)) break;
                    if (person["points"].num() >= person["threshold"].num(1e9) * 0.65 && c.me()["faith"].num() >= person["faith"].num(1e9)) break;
                    const std::string_view kind = person["classKey"].sv();
                    double worth = kind == "scientist" ? 100 : kind == "engineer" ? 92 : kind == "general" ? (arming ? 105 : 60) : kind == "merchant" ? 70
                        : kind == "admiral" ? 25 : kind == "prophet" ? 20 : (s.cultureRace ? 110 : 78);
                    // A candidate we are about to earn anyway is not worth buying.
                    const double earned = person["points"].num() / std::max(1.0, person["threshold"].num(1));
                    worth *= 1.0 - 0.6 * std::min(1.0, earned);
                    const double value = worth / (cost + 60);
                    if (value > top) { top = value; pick = &a; price = cost; }
                    break;
                }
            }
            if (pick) { c.order(*pick, prio::Nation + 55); c.spend -= price; }
        }
        // Occupied or wavering cities: pay for calm when the purse allows.
        for (int i : w.actsOfType("governCity")) {
            const Act& a = w.acts[i]; const City* city = w.city(a.city);
            if (!city || !c.book.cityFree(-a.city - 1)) continue;
            const double change = city->raw["loyaltyStatus"]["change"].num();
            const bool shaky = change < -1 || city->loyalty < 55;
            if (a.item == "relief" && shaky && a.h["goldCost"].num() <= c.spend + (city->loyalty < 35 ? c.reserve : 0)) {
                c.order(a, prio::Nation + 90); c.spend -= a.h["goldCost"].num(); c.book.citiesUsed.insert(-a.city - 1);
            } else if (a.item == "rebuild" && !shaky && city->occupied && a.h["goldCost"].num() * 2 <= c.spend) {
                c.order(a, prio::Nation + 20); c.spend -= a.h["goldCost"].num(); c.book.citiesUsed.insert(-a.city - 1);
            }
        }
        // Walled cities shoot the most valuable hostile in range.
        std::unordered_map<int, const Act*> volley;
        for (int i : w.actsOfType("cityAttack")) {
            const Act& a = w.acts[i]; const Foe* f = w.foe(a.targetUnit);
            const double dealt = std::min(a.h["expectedDamage"].num(), a.a["health"].num(100));
            const double value = dealt * (f ? 0.6 + f->strength / 60.0 : 1) + (dealt >= a.a["health"].num(100) ? 60 : 0) + (f && f->siege ? 25 : 0);
            if (!volley.count(a.city) || value > volleyValue[a.city]) { volley[a.city] = &a; volleyValue[a.city] = value; }
        }
        for (const auto& [city, act] : volley) c.order(*act, prio::CityFire);
    }
    std::unordered_map<int, double> volleyValue;
};

} // namespace typhon
