// ============================================================================
//  TYPHON (提丰) - native C++ opponent for Unwritten World / CivBench
//
//  Author / 署名: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh
//
//  Single-file build. Import this file in the lobby (C++ players panel), or run
//  `node AI_BOT_CPP/ByBot/Standalone/Typhon/tools/install.mjs`. The readable sources
//  live in AI_BOT_CPP/ByBot/Standalone/Typhon/src; regenerate this file with
//  `node AI_BOT_CPP/ByBot/Standalone/Typhon/tools/build.mjs` instead of editing it.
//
//  Original work: no code from the bundled SDK brain (sdk/civ.hpp), from the
//  stock drivers or from any other bot is used. Only the wire protocol is shared.
// ============================================================================
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif
#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <deque>
#include <functional>
#include <iostream>
#include <map>
#include <queue>
#include <set>
#include <stdexcept>
#include <string>
#include <string_view>
#include <unordered_map>
#include <unordered_set>
#include <vector>

// ---------------------------------------------------------------- json.hpp
// ============================================================================
//  TYPHON  -  json.hpp
//  A small, fast, dependency-free JSON reader/writer written for this bot.
//  Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh
//
//  The observation can be several megabytes, so the reader builds one flat
//  node table whose strings point straight into the input buffer. Nothing is
//  copied unless a string contains an escape sequence.
// ============================================================================

namespace typhon {

struct JNode {
    enum Type : std::uint8_t { Null, False, True, Number, String, Array, Object };
    Type type = Null;
    std::uint32_t next = 0;    // next sibling, 0 = none (index 0 is always the root)
    std::uint32_t child = 0;   // first child, 0 = none
    std::uint32_t count = 0;   // number of children
    double num = 0;
    const char* s = nullptr; std::uint32_t slen = 0;   // string payload
    const char* k = nullptr; std::uint32_t klen = 0;   // member name inside an object
};

class JDoc {
public:
    std::vector<JNode> nodes;
    explicit JDoc(std::string text) : src_(std::move(text)) {
        nodes.reserve(src_.size() / 9 + 16);
        p_ = src_.data(); end_ = p_ + src_.size();
        value(0);
        space();
        if (p_ != end_) fail("trailing data");
    }
    JDoc(const JDoc&) = delete;
    JDoc& operator=(const JDoc&) = delete;

private:
    std::string src_;
    std::deque<std::string> pool_;   // decoded strings that needed unescaping
    const char* p_ = nullptr; const char* end_ = nullptr;

    [[noreturn]] void fail(const char* why) const { throw std::runtime_error(std::string("JSON: ") + why); }
    void space() { while (p_ < end_ && (*p_ == ' ' || *p_ == '\n' || *p_ == '\r' || *p_ == '\t')) ++p_; }
    static void utf8(std::string& out, unsigned cp) {
        if (cp < 0x80) out += static_cast<char>(cp);
        else if (cp < 0x800) { out += static_cast<char>(0xc0 | (cp >> 6)); out += static_cast<char>(0x80 | (cp & 63)); }
        else if (cp < 0x10000) { out += static_cast<char>(0xe0 | (cp >> 12)); out += static_cast<char>(0x80 | ((cp >> 6) & 63)); out += static_cast<char>(0x80 | (cp & 63)); }
        else { out += static_cast<char>(0xf0 | (cp >> 18)); out += static_cast<char>(0x80 | ((cp >> 12) & 63)); out += static_cast<char>(0x80 | ((cp >> 6) & 63)); out += static_cast<char>(0x80 | (cp & 63)); }
    }
    unsigned hex4() {
        if (end_ - p_ < 4) fail("short unicode escape");
        unsigned cp = 0;
        for (int i = 0; i < 4; ++i) {
            const char c = *p_++; cp <<= 4;
            if (c >= '0' && c <= '9') cp += c - '0';
            else if (c >= 'a' && c <= 'f') cp += c - 'a' + 10;
            else if (c >= 'A' && c <= 'F') cp += c - 'A' + 10;
            else fail("bad unicode escape");
        }
        return cp;
    }
    // Reads a quoted string. The common case (no escapes) is a view into the buffer.
    void text(const char*& out, std::uint32_t& len) {
        if (p_ >= end_ || *p_ != '"') fail("expected string");
        const char* start = ++p_;
        while (p_ < end_ && *p_ != '"' && *p_ != '\\') ++p_;
        if (p_ >= end_) fail("unterminated string");
        if (*p_ == '"') { out = start; len = static_cast<std::uint32_t>(p_ - start); ++p_; return; }
        std::string decoded(start, p_);
        while (p_ < end_ && *p_ != '"') {
            if (*p_ != '\\') { decoded += *p_++; continue; }
            if (++p_ >= end_) fail("unterminated escape");
            const char c = *p_++;
            switch (c) {
                case 'n': decoded += '\n'; break; case 't': decoded += '\t'; break; case 'r': decoded += '\r'; break;
                case 'b': decoded += '\b'; break; case 'f': decoded += '\f'; break;
                case 'u': {
                    unsigned cp = hex4();
                    if (cp >= 0xd800 && cp <= 0xdbff && end_ - p_ >= 6 && p_[0] == '\\' && p_[1] == 'u') {
                        p_ += 2; const unsigned lo = hex4();
                        cp = 0x10000 + ((cp - 0xd800) << 10) + (lo - 0xdc00);
                    }
                    utf8(decoded, cp); break;
                }
                default: decoded += c; break;   // \" \\ \/
            }
        }
        if (p_ >= end_) fail("unterminated string");
        ++p_;
        pool_.push_back(std::move(decoded));
        out = pool_.back().data(); len = static_cast<std::uint32_t>(pool_.back().size());
    }
    double number() {
        const char* start = p_;
        bool negative = false;
        if (p_ < end_ && *p_ == '-') { negative = true; ++p_; }
        double whole = 0; int digits = 0;
        while (p_ < end_ && *p_ >= '0' && *p_ <= '9') { whole = whole * 10 + (*p_ - '0'); ++p_; ++digits; }
        if (!digits) fail("bad number");
        bool simple = digits < 16;
        if (p_ < end_ && *p_ == '.') {
            ++p_; double scale = 1; int fraction = 0;
            while (p_ < end_ && *p_ >= '0' && *p_ <= '9') { whole = whole * 10 + (*p_ - '0'); scale *= 10; ++p_; ++fraction; }
            if (fraction + digits >= 16) simple = false;
            whole /= scale;
        }
        if (p_ < end_ && (*p_ == 'e' || *p_ == 'E')) simple = false;
        if (simple) return negative ? -whole : whole;
        // Rare path: long mantissa or exponent. Let the C library do it exactly.
        char* stop = nullptr;
        const double exact = std::strtod(start, &stop);
        if (stop == start) fail("bad number");
        p_ = stop;
        return std::isfinite(exact) ? exact : 0;
    }
    // Parses one value into slot `index` (already allocated by the caller, except the root).
    void value(std::uint32_t index, int depth = 0) {
        if (depth > 96) fail("too deep");
        if (index == nodes.size()) nodes.emplace_back();
        space();
        if (p_ >= end_) fail("unexpected end");
        const char c = *p_;
        if (c == '{' || c == '[') {
            const bool object = c == '{';
            ++p_;
            nodes[index].type = object ? JNode::Object : JNode::Array;
            space();
            if (p_ < end_ && *p_ == (object ? '}' : ']')) { ++p_; return; }
            std::uint32_t previous = 0, count = 0;
            for (;;) {
                const std::uint32_t slot = static_cast<std::uint32_t>(nodes.size());
                nodes.emplace_back();
                if (object) {
                    space();
                    const char* key; std::uint32_t keyLength;
                    text(key, keyLength);
                    nodes[slot].k = key; nodes[slot].klen = keyLength;
                    space();
                    if (p_ >= end_ || *p_ != ':') fail("expected colon");
                    ++p_;
                }
                value(slot, depth + 1);
                if (previous) nodes[previous].next = slot; else nodes[index].child = slot;
                previous = slot; ++count;
                space();
                if (p_ >= end_) fail("unterminated container");
                const char separator = *p_++;
                if (separator == (object ? '}' : ']')) break;
                if (separator != ',') fail("expected comma");
            }
            nodes[index].count = count;
        } else if (c == '"') {
            const char* s; std::uint32_t length;
            text(s, length);
            nodes[index].type = JNode::String; nodes[index].s = s; nodes[index].slen = length;
        } else if (c == 't' && end_ - p_ >= 4 && !std::memcmp(p_, "true", 4)) { p_ += 4; nodes[index].type = JNode::True; }
        else if (c == 'f' && end_ - p_ >= 5 && !std::memcmp(p_, "false", 5)) { p_ += 5; nodes[index].type = JNode::False; }
        else if (c == 'n' && end_ - p_ >= 4 && !std::memcmp(p_, "null", 4)) { p_ += 4; nodes[index].type = JNode::Null; }
        else { const double parsed = number(); nodes[index].type = JNode::Number; nodes[index].num = parsed; }
    }
};

// A cheap handle. A default-constructed handle is "missing": every accessor
// then returns its fallback, so chained lookups never need null checks.
class J {
public:
    J() = default;
    J(const JDoc* doc, std::uint32_t index) : d_(doc), i_(index), ok_(true) {}
    explicit operator bool() const { return ok_; }
    bool missing() const { return !ok_; }
    bool isNull() const { return !ok_ || node().type == JNode::Null; }
    bool isObject() const { return ok_ && node().type == JNode::Object; }
    bool isArray() const { return ok_ && node().type == JNode::Array; }
    bool isString() const { return ok_ && node().type == JNode::String; }
    bool isNumber() const { return ok_ && node().type == JNode::Number; }
    bool isBool() const { return ok_ && (node().type == JNode::True || node().type == JNode::False); }
    double num(double fallback = 0) const { return isNumber() ? node().num : fallback; }
    int i32(int fallback = 0) const {
        if (!isNumber()) return fallback;
        const double v = node().num;
        if (!(v > -2147483000.0 && v < 2147483000.0)) return fallback;
        return static_cast<int>(v);
    }
    bool flag(bool fallback = false) const { return isBool() ? node().type == JNode::True : fallback; }
    // "Truthy" in the JavaScript sense, for hints that are sometimes numbers and sometimes booleans.
    bool truthy() const {
        if (!ok_) return false;
        switch (node().type) {
            case JNode::True: return true;
            case JNode::Number: return node().num != 0;
            case JNode::String: return node().slen > 0;
            case JNode::Array: case JNode::Object: return true;
            default: return false;
        }
    }
    std::string_view sv(std::string_view fallback = {}) const { return isString() ? std::string_view(node().s, node().slen) : fallback; }
    std::string str(const std::string& fallback = {}) const { return isString() ? std::string(node().s, node().slen) : fallback; }
    bool is(std::string_view text) const { return isString() && sv() == text; }
    std::size_t size() const { return ok_ && (node().type == JNode::Array || node().type == JNode::Object) ? node().count : 0; }
    std::string_view key() const { return ok_ && node().k ? std::string_view(node().k, node().klen) : std::string_view(); }

    J operator[](std::string_view name) const {
        if (!isObject()) return J();
        for (std::uint32_t c = node().child; c; c = d_->nodes[c].next) {
            const JNode& n = d_->nodes[c];
            if (n.klen == name.size() && !std::memcmp(n.k, name.data(), name.size())) return J(d_, c);
        }
        return J();
    }
    bool has(std::string_view name) const { return static_cast<bool>((*this)[name]); }
    J at(std::size_t index) const {
        if (!isArray()) return J();
        std::uint32_t c = node().child;
        while (c && index--) c = d_->nodes[c].next;
        return c ? J(d_, c) : J();
    }
    // Array-of-strings membership test.
    bool contains(std::string_view text) const {
        for (J item : *this) if (item.is(text)) return true;
        return false;
    }
    struct Iterator {
        const JDoc* d; std::uint32_t c;
        bool operator!=(const Iterator& other) const { return c != other.c; }
        void operator++() { c = d->nodes[c].next; }
        J operator*() const { return J(d, c); }
    };
    Iterator begin() const { return Iterator{d_, ok_ && (node().type == JNode::Array || node().type == JNode::Object) ? node().child : 0}; }
    Iterator end() const { return Iterator{d_, 0}; }

    // Serialises this value back to compact JSON. `skip` drops members of the top-level object.
    void dump(std::string& out, const std::vector<std::string_view>* skip = nullptr) const;

private:
    const JDoc* d_ = nullptr; std::uint32_t i_ = 0; bool ok_ = false;
    const JNode& node() const { return d_->nodes[i_]; }
};

inline void jsonQuote(std::string& out, std::string_view text) {
    static const char* digits = "0123456789abcdef";
    out += '"';
    for (const unsigned char c : text) {
        if (c == '"' || c == '\\') { out += '\\'; out += static_cast<char>(c); }
        else if (c < 0x20) { out += "\\u00"; out += digits[c >> 4]; out += digits[c & 15]; }
        else out += static_cast<char>(c);
    }
    out += '"';
}
inline void jsonNumber(std::string& out, double v) {
    if (!std::isfinite(v)) { out += '0'; return; }
    if (v == std::floor(v) && std::fabs(v) < 1e15) { out += std::to_string(static_cast<long long>(v)); return; }
    char buffer[40];
    const int n = std::snprintf(buffer, sizeof buffer, "%.10g", v);
    out.append(buffer, n > 0 ? static_cast<std::size_t>(n) : 0);
}
inline void J::dump(std::string& out, const std::vector<std::string_view>* skip) const {
    if (!ok_) { out += "null"; return; }
    const JNode& n = node();
    switch (n.type) {
        case JNode::Null: out += "null"; break;
        case JNode::True: out += "true"; break;
        case JNode::False: out += "false"; break;
        case JNode::Number: jsonNumber(out, n.num); break;
        case JNode::String: jsonQuote(out, std::string_view(n.s, n.slen)); break;
        case JNode::Array: {
            out += '['; bool first = true;
            for (J item : *this) { if (!first) out += ','; first = false; item.dump(out); }
            out += ']'; break;
        }
        case JNode::Object: {
            out += '{'; bool first = true;
            for (J item : *this) {
                const std::string_view name = item.key();
                if (skip && std::find(skip->begin(), skip->end(), name) != skip->end()) continue;
                if (!first) out += ','; first = false;
                jsonQuote(out, name); out += ':'; item.dump(out);
            }
            out += '}'; break;
        }
    }
}

// Minimal streaming writer used for the bot's memory block.
class JWriter {
public:
    std::string out;
    JWriter& beginObject() { comma(); out += '{'; fresh_ = true; return *this; }
    JWriter& endObject() { out += '}'; fresh_ = false; return *this; }
    JWriter& beginArray() { comma(); out += '['; fresh_ = true; return *this; }
    JWriter& endArray() { out += ']'; fresh_ = false; return *this; }
    JWriter& key(std::string_view name) { comma(); jsonQuote(out, name); out += ':'; fresh_ = true; return *this; }
    JWriter& value(double v) { comma(); jsonNumber(out, v); fresh_ = false; return *this; }
    JWriter& value(int v) { comma(); out += std::to_string(v); fresh_ = false; return *this; }
    JWriter& value(bool v) { comma(); out += v ? "true" : "false"; fresh_ = false; return *this; }
    JWriter& value(std::string_view v) { comma(); jsonQuote(out, v); fresh_ = false; return *this; }
    JWriter& value(const char* v) { return value(std::string_view(v)); }
    JWriter& raw(std::string_view json) { comma(); out += json; fresh_ = false; return *this; }
private:
    bool fresh_ = true;
    void comma() { if (!fresh_) out += ','; }
};

} // namespace typhon

// ---------------------------------------------------------------- world.hpp
// ============================================================================
//  TYPHON  -  world.hpp
//  Turns one observation into a compact world model: hex geometry, tiles,
//  own/foreign units and cities, rivals, the legal-action index and distance
//  fields used by every planner.
//  Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh
// ============================================================================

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

// ---------------------------------------------------------------- brain.hpp
// ============================================================================
//  TYPHON  -  brain.hpp
//  Shared decision context: persistent memory, the order book, the census of
//  our forces and the threat picture every planner reads.
//  Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh
// ============================================================================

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

// ---------------------------------------------------------------- grand.hpp
// ============================================================================
//  TYPHON  -  grand.hpp
//  Grand strategy: where to settle, how large the army must be, whom to
//  devour next and when to strike. Everything here is derived from what the
//  seat can legitimately see.
//  Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh
// ============================================================================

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

// ---------------------------------------------------------------- empire.hpp
// ============================================================================
//  TYPHON  -  empire.hpp
//  The home front: research, civics, government, city production, the
//  treasury, trade routes and the smaller national decisions.
//  Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh
// ============================================================================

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

// ---------------------------------------------------------------- field.hpp
// ============================================================================
//  TYPHON  -  field.hpp
//  Everything that walks: settlers, builders, scouts, support units and the
//  army. The army module plans focus fire for the whole force at once and
//  then moves every remaining unit toward its duty.
//  Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh
// ============================================================================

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

// ---------------------------------------------------------------- court.hpp
// ============================================================================
//  TYPHON  -  court.hpp
//  War and peace. The army is raised quietly, gathered at the border and only
//  then is war declared; a war that stops paying is ended.
//  Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh
// ============================================================================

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

// ---------------------------------------------------------------- main.cpp
// ============================================================================
//  TYPHON (提丰) - a native C++ opponent for Unwritten World / CivBench
//
//  Author : Devin (Cognition AI), powered by Claude Fable 5.2 XHigh
//  Design : an original engine written from scratch for this game. It shares
//           no decision code with the bundled SDK brain or the stock drivers;
//           it only speaks the same wire protocol.
//
//  Protocol: one JSON observation on stdin, one JSON object on stdout:
//            {"orders":[...], "memory":{...}}
//            With CIV_DRIVER_STREAM=1 the same exchange repeats line by line.
// ============================================================================

namespace typhon {

constexpr const char* NAME = "TYPHON";
constexpr const char* AUTHOR = "Devin (Cognition AI), powered by Claude Fable 5.2 XHigh";
constexpr const char* VERSION = "1.0";

// One complete decision. Never throws: a failing stage loses only its own orders.
// `note` is a diagnostic line for the test bench; `fault` is set only when something went wrong.
// The host shows whatever a driver writes to stderr as a driver error, so a healthy decision is silent.
inline std::string think(const std::string& input, std::string& note, std::string& fault) {
    std::string fallbackMemory = "null";
    const auto started = std::chrono::steady_clock::now();
    try {
        JDoc doc(input);
        J obs(&doc, 0);
        if (obs["memory"]) { fallbackMemory.clear(); obs["memory"].dump(fallbackMemory); }
        World world(obs);
        Ctx ctx(world);
        Strategy strategy;
        auto stage = [&](const char* name, auto&& work) {
            try { work(); } catch (const std::exception& e) { fault += std::string(" [") + name + ": " + e.what() + "]"; }
        };
        stage("strategy", [&] { strategy.run(ctx); });
        stage("empire", [&] { Empire(ctx, strategy).run(); });
        stage("field", [&] { Field(ctx, strategy).run(); });
        stage("court", [&] { Court(ctx, strategy).run(); });
        ctx.mem.turn = world.turn; ctx.mem.pass = ctx.pass;
        static const char* phases[] = {"peace", "arming", "war"};
        note = std::string(NAME) + " by Devin/Claude-Fable-5.2 | t" + std::to_string(world.turn) + " cities " + std::to_string(world.cities.size())
            + " army " + std::to_string(ctx.landFighters) + "/" + std::to_string(strategy.wantFighters)
            + " | " + phases[std::clamp(ctx.mem.warPhase, 0, 2)] + (ctx.mem.victim >= 0 ? " vs #" + std::to_string(ctx.mem.victim) : "")
            + " | " + std::to_string(std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - started).count()) + "ms";
        if (!fault.empty()) fault = std::string(NAME) + " by Devin/Claude-Fable-5.2 | stage failed:" + fault;
        return "{\"orders\":" + ctx.book.dump() + ",\"memory\":" + ctx.mem.dump() + "}";
    } catch (const std::exception& e) {
        fault = std::string(NAME) + " by Devin/Claude-Fable-5.2 | recovered from: " + e.what();
        return "{\"orders\":[],\"memory\":" + fallbackMemory + "}";
    }
}

} // namespace typhon

int main(int argc, char** argv) {
    if (argc > 1) {
        std::printf("%s %s - native opponent for Unwritten World / CivBench\nAuthor: %s\n", typhon::NAME, typhon::VERSION, typhon::AUTHOR);
        return 0;
    }
#ifdef _WIN32
    _setmode(_fileno(stdin), _O_BINARY);
    _setmode(_fileno(stdout), _O_BINARY);
#endif
    std::ios::sync_with_stdio(false);
    const char* stream = std::getenv("CIV_DRIVER_STREAM");
    const bool debug = std::getenv("TYPHON_DEBUG") != nullptr;
    auto answer = [&](const std::string& input) {
        std::string note, fault;
        const std::string reply = typhon::think(input, note, fault);
        std::fwrite(reply.data(), 1, reply.size(), stdout);
        std::fputc('\n', stdout);
        std::fflush(stdout);
        const std::string& line = !fault.empty() ? fault : note;
        if ((debug || !fault.empty()) && !line.empty()) { std::fputs(line.c_str(), stderr); std::fputc('\n', stderr); std::fflush(stderr); }
    };
    if (stream && *stream && std::string(stream) != "0") {
        std::string line;
        while (std::getline(std::cin, line)) { if (!line.empty()) answer(line); }
        return 0;
    }
    std::string input;
    char buffer[1 << 16];
    for (;;) {
        const std::size_t n = std::fread(buffer, 1, sizeof buffer, stdin);
        if (!n) break;
        input.append(buffer, n);
    }
    answer(input);
    return 0;
}
