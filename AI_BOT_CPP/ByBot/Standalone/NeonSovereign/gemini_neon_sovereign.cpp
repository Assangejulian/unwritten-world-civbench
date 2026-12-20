/*
 * ============================================================================
 *  NEON SOVEREIGN (霓虹霸主) — Grandmaster Civ6-Style Autonomous C++ Opponent
 * ----------------------------------------------------------------------------
 *  Author / Signature : Gemini 4 Neon XHigh (Devin / Cognition)
 *  File               : AI_BOT_CPP/ByBot/Standalone/NeonSovereign/gemini_neon_sovereign.cpp
 *  Standard           : C++17 Standalone (Zero External Dependencies)
 *  Originality        : 100% From-Scratch Architecture — does NOT include or
 *                       invoke sdk/civ.hpp, civ::decide, or any built-in bot.
 * ----------------------------------------------------------------------------
 *  Architecture Overview (7-Layer Grandmaster Engine):
 *    [0] Native RFC-8259 JSON Codec + Persistent Streaming / One-Shot I/O
 *    [1] Resilient Hex World & Fog Model (tolerant of new/unfinished content)
 *    [2] Macro Grand-Strategy Director (Dynamic Victory Pivot, Threat Matrix,
 *        Solvency Guardian, Expansion Curve, Timing-Push Warchest)
 *    [3] Tech, Civic, Government & Policy Synergy Optimizer (Eureka/Combo-aware)
 *    [4] Combinatorial Focus-Fire & Siege Combat Solver (Ranged/City/Air/Siege
 *        before Melee, Guaranteed Kill Allocation, Zero-Waste City Capture)
 *    [5] Economic ROI Engine (Payback-Turn City Planning, Magnus/Pingala/
 *        Engineer Governor Mastery, Citizen Work-Focus Micro, Strategic Tile
 *        Sniping, Corps/Army Consolidation, Upgrade Timing Spikes)
 *    [6] Realpolitik Diplomacy, City-State Suzerain Sniping, Espionage,
 *        Cyber Warfare, World Congress & Surgical Nuclear Deterrence
 * ============================================================================
 */

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <exception>
#include <iomanip>
#include <iostream>
#include <limits>
#include <map>
#include <set>
#include <sstream>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <utility>
#include <vector>

namespace neon_json {

// Fast, zero-dependency RFC-8259 JSON value with full UTF-8 & \uXXXX support.
struct Value {
    enum class Kind : uint8_t { Null, Bool, Num, Str, Arr, Obj };
    Kind kind = Kind::Null;
    bool b = false;
    double n = 0.0;
    std::string s;
    std::vector<Value> a;
    std::vector<std::pair<std::string, Value>> o;

    static Value null() { return Value{}; }
    static Value boolean(bool v) { Value x; x.kind = Kind::Bool; x.b = v; return x; }
    static Value number(double v) {
        Value x;
        x.kind = Kind::Num;
        x.n = std::isfinite(v) ? v : 0.0;
        return x;
    }
    static Value integer(int64_t v) { return number(static_cast<double>(v)); }
    static Value string(std::string v) { Value x; x.kind = Kind::Str; x.s = std::move(v); return x; }
    static Value array() { Value x; x.kind = Kind::Arr; return x; }
    static Value object() { Value x; x.kind = Kind::Obj; return x; }

    bool isNull() const { return kind == Kind::Null; }
    bool isBool() const { return kind == Kind::Bool; }
    bool isNum() const { return kind == Kind::Num; }
    bool isStr() const { return kind == Kind::Str; }
    bool isArr() const { return kind == Kind::Arr; }
    bool isObj() const { return kind == Kind::Obj; }

    const Value* find(const char* key) const {
        if (kind != Kind::Obj) return nullptr;
        for (const auto& kv : o) {
            if (kv.first == key) return &kv.second;
        }
        return nullptr;
    }
    const Value* find(const std::string& key) const { return find(key.c_str()); }

    Value& operator[](const std::string& key) {
        if (kind != Kind::Obj) { kind = Kind::Obj; o.clear(); }
        for (auto& kv : o) {
            if (kv.first == key) return kv.second;
        }
        o.emplace_back(key, Value::null());
        return o.back().second;
    }

    const Value& get(const char* key) const {
        static const Value kNull{};
        const Value* p = find(key);
        return p ? *p : kNull;
    }

    bool has(const char* key) const { return find(key) != nullptr; }

    double num(const char* key, double def = 0.0) const {
        const Value* p = find(key);
        return (p && p->kind == Kind::Num && std::isfinite(p->n)) ? p->n : def;
    }
    int64_t i64(const char* key, int64_t def = 0) const {
        const Value* p = find(key);
        if (!p || p->kind != Kind::Num || !std::isfinite(p->n)) return def;
        return static_cast<int64_t>(std::llround(p->n));
    }
    int i32(const char* key, int def = 0) const {
        return static_cast<int>(i64(key, def));
    }
    bool flag(const char* key, bool def = false) const {
        const Value* p = find(key);
        if (!p) return def;
        if (p->kind == Kind::Bool) return p->b;
        if (p->kind == Kind::Num) return p->n != 0.0;
        return def;
    }
    std::string str(const char* key, const std::string& def = "") const {
        const Value* p = find(key);
        return (p && p->kind == Kind::Str) ? p->s : def;
    }
    double asNum(double def = 0.0) const {
        return (kind == Kind::Num && std::isfinite(n)) ? n : def;
    }
    int asInt(int def = 0) const {
        return (kind == Kind::Num && std::isfinite(n)) ? static_cast<int>(std::llround(n)) : def;
    }
    const std::string& asStr() const {
        static const std::string kEmpty;
        return kind == Kind::Str ? s : kEmpty;
    }
};

class Parser {
    const std::string& src_;
    size_t pos_ = 0;

    void skipWs() {
        while (pos_ < src_.size()) {
            unsigned char c = static_cast<unsigned char>(src_[pos_]);
            if (c == ' ' || c == '\t' || c == '\n' || c == '\r') ++pos_;
            else break;
        }
    }
    static void appendUtf8(std::string& out, uint32_t cp) {
        if (cp <= 0x7F) {
            out.push_back(static_cast<char>(cp));
        } else if (cp <= 0x7FF) {
            out.push_back(static_cast<char>(0xC0 | (cp >> 6)));
            out.push_back(static_cast<char>(0x80 | (cp & 0x3F)));
        } else if (cp <= 0xFFFF) {
            out.push_back(static_cast<char>(0xE0 | (cp >> 12)));
            out.push_back(static_cast<char>(0x80 | ((cp >> 6) & 0x3F)));
            out.push_back(static_cast<char>(0x80 | (cp & 0x3F)));
        } else {
            out.push_back(static_cast<char>(0xF0 | (cp >> 18)));
            out.push_back(static_cast<char>(0x80 | ((cp >> 12) & 0x3F)));
            out.push_back(static_cast<char>(0x80 | ((cp >> 6) & 0x3F)));
            out.push_back(static_cast<char>(0x80 | (cp & 0x3F)));
        }
    }
    uint32_t parseHex4() {
        if (pos_ + 4 > src_.size()) return 0;
        uint32_t v = 0;
        for (int i = 0; i < 4; ++i) {
            char c = src_[pos_++];
            v <<= 4;
            if (c >= '0' && c <= '9') v |= static_cast<uint32_t>(c - '0');
            else if (c >= 'a' && c <= 'f') v |= static_cast<uint32_t>(c - 'a' + 10);
            else if (c >= 'A' && c <= 'F') v |= static_cast<uint32_t>(c - 'A' + 10);
        }
        return v;
    }
    std::string parseString() {
        std::string out;
        if (pos_ >= src_.size() || src_[pos_] != '"') return out;
        ++pos_;
        while (pos_ < src_.size()) {
            char c = src_[pos_++];
            if (c == '"') break;
            if (c == '\\' && pos_ < src_.size()) {
                char e = src_[pos_++];
                switch (e) {
                    case '"': out.push_back('"'); break;
                    case '\\': out.push_back('\\'); break;
                    case '/': out.push_back('/'); break;
                    case 'b': out.push_back('\b'); break;
                    case 'f': out.push_back('\f'); break;
                    case 'n': out.push_back('\n'); break;
                    case 'r': out.push_back('\r'); break;
                    case 't': out.push_back('\t'); break;
                    case 'u': {
                        uint32_t cp = parseHex4();
                        if (cp >= 0xD800 && cp <= 0xDBFF && pos_ + 2 <= src_.size() &&
                            src_[pos_] == '\\' && src_[pos_ + 1] == 'u') {
                            pos_ += 2;
                            uint32_t lo = parseHex4();
                            if (lo >= 0xDC00 && lo <= 0xDFFF) {
                                cp = 0x10000 + (((cp - 0xD800) << 10) | (lo - 0xDC00));
                            }
                        }
                        appendUtf8(out, cp);
                        break;
                    }
                    default: out.push_back(e); break;
                }
            } else {
                out.push_back(c);
            }
        }
        return out;
    }
    Value parseNumber() {
        const char* start = src_.c_str() + pos_;
        char* end = nullptr;
        double d = std::strtod(start, &end);
        if (end && end > start) {
            pos_ = static_cast<size_t>(end - src_.c_str());
            return Value::number(d);
        }
        return Value::number(0.0);
    }

public:
    explicit Parser(const std::string& src) : src_(src) {}

    Value parseValue() {
        skipWs();
        if (pos_ >= src_.size()) return Value::null();
        char c = src_[pos_];
        if (c == '"') return Value::string(parseString());
        if (c == '{') {
            ++pos_;
            Value obj = Value::object();
            skipWs();
            if (pos_ < src_.size() && src_[pos_] == '}') { ++pos_; return obj; }
            while (pos_ < src_.size()) {
                skipWs();
                if (pos_ >= src_.size() || src_[pos_] != '"') break;
                std::string key = parseString();
                skipWs();
                if (pos_ < src_.size() && src_[pos_] == ':') ++pos_;
                Value val = parseValue();
                obj.o.emplace_back(std::move(key), std::move(val));
                skipWs();
                if (pos_ < src_.size() && src_[pos_] == ',') { ++pos_; continue; }
                if (pos_ < src_.size() && src_[pos_] == '}') { ++pos_; break; }
                break;
            }
            return obj;
        }
        if (c == '[') {
            ++pos_;
            Value arr = Value::array();
            skipWs();
            if (pos_ < src_.size() && src_[pos_] == ']') { ++pos_; return arr; }
            while (pos_ < src_.size()) {
                arr.a.push_back(parseValue());
                skipWs();
                if (pos_ < src_.size() && src_[pos_] == ',') { ++pos_; continue; }
                if (pos_ < src_.size() && src_[pos_] == ']') { ++pos_; break; }
                break;
            }
            return arr;
        }
        if (c == 't' && src_.compare(pos_, 4, "true") == 0) { pos_ += 4; return Value::boolean(true); }
        if (c == 'f' && src_.compare(pos_, 5, "false") == 0) { pos_ += 5; return Value::boolean(false); }
        if (c == 'n' && src_.compare(pos_, 4, "null") == 0) { pos_ += 4; return Value::null(); }
        return parseNumber();
    }
};

inline Value parse(const std::string& text) {
    Parser p(text);
    return p.parseValue();
}

inline void writeEscaped(std::string& out, const std::string& s) {
    out.push_back('"');
    for (unsigned char c : s) {
        switch (c) {
            case '"': out += "\\\""; break;
            case '\\': out += "\\\\"; break;
            case '\b': out += "\\b"; break;
            case '\f': out += "\\f"; break;
            case '\n': out += "\\n"; break;
            case '\r': out += "\\r"; break;
            case '\t': out += "\\t"; break;
            default:
                if (c < 0x20) {
                    static const char* kHex = "0123456789abcdef";
                    out += "\\u00";
                    out.push_back(kHex[(c >> 4) & 0xF]);
                    out.push_back(kHex[c & 0xF]);
                } else {
                    out.push_back(static_cast<char>(c));
                }
        }
    }
    out.push_back('"');
}

inline void dumpImpl(std::string& out, const Value& v) {
    switch (v.kind) {
        case Value::Kind::Null: out += "null"; break;
        case Value::Kind::Bool: out += (v.b ? "true" : "false"); break;
        case Value::Kind::Num: {
            double d = std::isfinite(v.n) ? v.n : 0.0;
            double rounded = std::round(d);
            if (std::fabs(d - rounded) < 1e-9 && std::fabs(rounded) < 9e15) {
                out += std::to_string(static_cast<int64_t>(rounded));
            } else {
                char buf[64];
                std::snprintf(buf, sizeof(buf), "%.6g", d);
                out += buf;
            }
            break;
        }
        case Value::Kind::Str: writeEscaped(out, v.s); break;
        case Value::Kind::Arr: {
            out.push_back('[');
            for (size_t i = 0; i < v.a.size(); ++i) {
                if (i) out.push_back(',');
                dumpImpl(out, v.a[i]);
            }
            out.push_back(']');
            break;
        }
        case Value::Kind::Obj: {
            out.push_back('{');
            for (size_t i = 0; i < v.o.size(); ++i) {
                if (i) out.push_back(',');
                writeEscaped(out, v.o[i].first);
                out.push_back(':');
                dumpImpl(out, v.o[i].second);
            }
            out.push_back('}');
            break;
        }
    }
}

inline std::string dump(const Value& v) {
    std::string out;
    out.reserve(4096);
    dumpImpl(out, v);
    return out;
}

}  // namespace neon_json

// Protocol runner namespace recognized by NativeDriverPool for persistent streaming mode.
namespace civ {

template <typename Fn>
inline int run(Fn&& decideFn) {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);
    const char* streamEnv = std::getenv("CIV_DRIVER_STREAM");
    const bool streaming = (streamEnv && std::strcmp(streamEnv, "1") == 0);

    auto handlePayload = [&](const std::string& raw) {
        try {
            neon_json::Value obs = neon_json::parse(raw);
            neon_json::Value resp = decideFn(obs);
            if (!resp.isObj() || !resp.has("orders")) {
                neon_json::Value fallback = neon_json::Value::object();
                fallback["orders"] = neon_json::Value::array();
                fallback["memory"] = neon_json::Value::null();
                resp = std::move(fallback);
            }
            std::string serialized = neon_json::dump(resp);
            std::cout << serialized << '\n' << std::flush;
        } catch (const std::exception& e) {
            std::cerr << "[NeonSovereign] exception: " << e.what() << '\n';
            std::cout << "{\"orders\":[],\"memory\":null}\n" << std::flush;
        } catch (...) {
            std::cerr << "[NeonSovereign] unknown exception\n";
            std::cout << "{\"orders\":[],\"memory\":null}\n" << std::flush;
        }
    };

    if (streaming) {
        std::string line;
        while (std::getline(std::cin, line)) {
            if (!line.empty() && line.back() == '\r') line.pop_back();
            bool blank = true;
            for (unsigned char c : line) {
                if (c > ' ') { blank = false; break; }
            }
            if (blank) continue;
            handlePayload(line);
        }
    } else {
        std::ostringstream ss;
        ss << std::cin.rdbuf();
        std::string raw = ss.str();
        if (!raw.empty()) handlePayload(raw);
        else std::cout << "{\"orders\":[],\"memory\":null}\n" << std::flush;
    }
    return 0;
}

}  // namespace civ

namespace neon_sovereign {

using JVal = neon_json::Value;

// ============================================================================
//  1. WORLD & ENTITY REPRESENTATION
// ============================================================================

struct TileInfo {
    int id = -1;
    int q = 0, r = 0, col = 0, row = 0;
    std::string terrain;
    std::string feature;
    std::string resource;
    std::string naturalWonder;
    std::string districtItem;
    std::string districtKind;
    std::string improvement;
    bool hill = false;
    bool river = false;
    bool visible = false;
    bool pillaged = false;
    bool camp = false;
    bool ruin = false;
    bool village = false;
    bool isCityState = false;
    int owner = -999;
    int territoryCity = -1;
    int cityId = -1;
    int fortOwner = -999;
    double fortHp = 0.0;
    double yFood = 0, yProd = 0, yGold = 0, ySci = 0, yCul = 0, yFaith = 0;
};

struct CityInfo {
    int id = -1;
    int owner = -1;
    int tile = -1;
    int pop = 1;
    double hp = 200.0;
    double walls = 0.0;
    double loyalty = 100.0;
    double loyaltyChange = 0.0;
    int occupation = 0;
    bool isCapital = false;
    bool underSiege = false;
    bool attacked = false;
    std::string prodItem;
    std::string prodBase;
    double prodProgress = 0.0;
    double prodCost = 0.0;
    bool prodMilitary = false;
    bool prodCapture = false;
    bool prodSiege = false;
    std::string prodDomain = "land";
    double food = 0, netFood = 0, prod = 1, gold = 0, sci = 0, cul = 0, faith = 0;
    double housing = 3, amenities = 1;
    int growthTurns = 99;
    std::unordered_set<std::string> buildings;
    std::unordered_set<std::string> districts;
    int defenseUrgency = 0;
    bool coastal = false;
};

struct UnitInfo {
    int id = -1;
    int owner = -1;
    std::string type;
    std::string baseItem;
    int tile = -1;
    double hp = 100.0;
    double maxHp = 100.0;
    double moves = 0.0;
    int charges = 0;
    int level = 0;
    double strength = 0.0;
    bool ranged = false;
    bool siege = false;
    int siegeTier = 0;
    int range = 1;
    std::string domain = "land";
    bool canCapture = false;
    bool civilian = false;
    bool embarked = false;
    bool fortified = false;
    bool acted = false;
    bool greatPerson = false;
    bool medical = false;
    int linkedUnit = -1;
    int carrierId = -1;
    std::string formation;
    std::string supplyState;
    double supplyPenalty = 0.0;
};

struct EnemyUnitInfo {
    int id = -1;
    int owner = -1;
    std::string type;
    int tile = -1;
    double hp = 100.0;
    double strength = 15.0;
    double ranged = 0.0;
    bool civilian = false;
    bool siege = false;
    std::string domain = "land";
};

struct EnemyCityInfo {
    int id = -1;
    int owner = -1;
    int tile = -1;
    int pop = 1;
    double hp = 200.0;
    double walls = 0.0;
    bool isCapital = false;
    bool visible = false;
};

struct OpponentInfo {
    int id = -1;
    bool alive = false;
    double score = 0.0;
    int era = 0;
    std::string relation = "peace";
    bool isFriend = false;
    double grievances = 0.0;
    int domOwned = 0, domTotal = 1;
    int sciStage = 0, sciTotal = 4;
    double culTour = 0.0, culTarget = 100.0;
    int relConv = 0, relTotal = 1;
    double dipPts = 0.0, dipTarget = 20.0;
    double threatScore = 0.0;
};

struct CityStateInfo {
    int id = -1;
    std::string name;
    std::string type;
    int tile = -1;
    int myEnvoys = 0;
    int maxOtherEnvoys = 0;
    int suzerain = -1;
    bool atWar = false;
};

struct PersistentMemory {
    std::string goal = "domination";
    int warTarget = -1;
    int warPrepTurn = 0;
    int lastTurn = 0;
    int lastBuyTileTurn = -10;
    std::unordered_map<int, std::vector<int>> trails;
    std::unordered_map<int, std::string> cityFocus;

    void load(const JVal& m) {
        if (!m.isObj()) return;
        goal = m.str("goal", "domination");
        warTarget = m.i32("warTarget", -1);
        warPrepTurn = m.i32("warPrepTurn", 0);
        lastTurn = m.i32("lastTurn", 0);
        lastBuyTileTurn = m.i32("lastBuyTileTurn", -10);
        const JVal& tr = m.get("trails");
        if (tr.isObj()) {
            for (const auto& kv : tr.o) {
                int uid = std::atoi(kv.first.c_str());
                if (kv.second.isArr()) {
                    std::vector<int> vec;
                    for (const auto& x : kv.second.a) vec.push_back(x.asInt(-1));
                    trails[uid] = std::move(vec);
                }
            }
        }
        const JVal& cf = m.get("cityFocus");
        if (cf.isObj()) {
            for (const auto& kv : cf.o) {
                int cid = std::atoi(kv.first.c_str());
                if (kv.second.isStr()) cityFocus[cid] = kv.second.s;
            }
        }
    }

    JVal save(const std::unordered_set<int>& aliveUnits,
              const std::unordered_set<int>& aliveCities) const {
        JVal m = JVal::object();
        m["signature"] = JVal::string("NeonSovereign/Gemini4NeonXHigh");
        m["goal"] = JVal::string(goal);
        m["warTarget"] = JVal::integer(warTarget);
        m["warPrepTurn"] = JVal::integer(warPrepTurn);
        m["lastTurn"] = JVal::integer(lastTurn);
        m["lastBuyTileTurn"] = JVal::integer(lastBuyTileTurn);

        JVal tr = JVal::object();
        int trailCount = 0;
        for (const auto& kv : trails) {
            if (!aliveUnits.count(kv.first) || kv.second.empty()) continue;
            if (++trailCount > 90) break;
            JVal arr = JVal::array();
            size_t start = kv.second.size() > 3 ? kv.second.size() - 3 : 0;
            for (size_t i = start; i < kv.second.size(); ++i) {
                arr.a.push_back(JVal::integer(kv.second[i]));
            }
            tr[std::to_string(kv.first)] = std::move(arr);
        }
        m["trails"] = std::move(tr);

        JVal cf = JVal::object();
        int cfCount = 0;
        for (const auto& kv : cityFocus) {
            if (!aliveCities.count(kv.first)) continue;
            if (++cfCount > 40) break;
            cf[std::to_string(kv.first)] = JVal::string(kv.second);
        }
        m["cityFocus"] = std::move(cf);
        return m;
    }
};

struct World {
    int turn = 1;
    int maxTurns = 500;
    bool isRealtime = false;
    double simTime = 0.0;
    int mapW = 60, mapH = 40;
    bool wrapX = true;

    int myId = 0;
    std::string leaderKey;
    double gold = 0.0;
    double committedGold = 0.0;
    double faith = 0.0;
    double committedFaith = 0.0;
    double diploFavor = 0.0;
    int envoys = 0;
    int govTitles = 0;
    int spaceStage = 0;
    int atomicBombs = 0;
    int hydrogenBombs = 0;
    int tradeCap = 0;
    int activeTradeRoutes = 0;

    std::string government;
    std::vector<std::string> policies;
    std::vector<std::string> policySlots;
    bool politicsFree = false;
    double politicsCost = 999.0;
    int govReadyTurn = 9999;

    std::string curResearch;
    std::string curCivic;
    std::unordered_set<std::string> techs;
    std::unordered_set<std::string> civics;
    int myEra = 0;

    double yFood = 0, yProd = 0, yGold = 0, ySci = 0, yCul = 0, yFaith = 0, yTour = 0;
    double upkeep = 0, projUpkeep = 0, grossGold = 0, netGold = 0, projNet = 0;
    double arrears = 0;
    int unpaidPeriods = 0;
    double engineReserve = 0;

    std::unordered_map<std::string, double> stockAvail;
    std::unordered_map<std::string, double> stockIncome;
    std::unordered_map<std::string, double> stockUpkeep;
    std::unordered_map<std::string, double> stockPressure;

    std::vector<TileInfo> tiles;
    std::unordered_map<int, int> tileIdx;
    std::vector<CityInfo> cities;
    std::unordered_map<int, int> cityIdx;
    std::vector<UnitInfo> units;
    std::unordered_map<int, int> unitIdx;
    std::vector<EnemyUnitInfo> enemies;
    std::unordered_map<int, int> enemyIdx;
    std::vector<EnemyCityInfo> enemyCities;
    std::unordered_map<int, int> enemyCityIdx;
    std::vector<OpponentInfo> opponents;
    std::unordered_map<int, int> oppIdx;
    std::vector<CityStateInfo> cityStates;
    std::unordered_map<int, int> csIdx;

    // Derived strategic counts
    int totalPop = 0;
    int coastalCities = 0;
    int warCount = 0;
    int myCombat = 0, myCapturers = 0, myRanged = 0, mySiege = 0, myCavalry = 0;
    int myAir = 0, myAntiAir = 0, myNavy = 0, myCarriers = 0;
    int mySettlers = 0, myBuilders = 0, myEngineers = 0, myMedics = 0, myScouts = 0, myTraders = 0;
    int myReligious = 0;
    int pendingSettlers = 0, pendingBuilders = 0, pendingMilitary = 0, pendingSiege = 0, pendingCapturers = 0;
    int pendingTraders = 0, pendingSpaceports = 0, builtSpaceports = 0;
    int builtGovPlaza = 0, pendingGovPlaza = 0;
    int builtDiploQ = 0, pendingDiploQ = 0;
    bool homelandUnderAttack = false;
    bool goldCrisis = false;
    bool solvent = true;
    double goldBuffer = 80.0;
    double spendableGold = 0.0;
    int targetCities = 8;
    int topThreatId = -1;
    int maxOppEra = 0;
    int maxOppSpaceStage = 0;

    // Governor roster
    std::unordered_map<std::string, int> govCity;
    std::unordered_map<std::string, std::unordered_set<std::string>> govPromos;

    const TileInfo* tileAt(int id) const {
        auto it = tileIdx.find(id);
        return it == tileIdx.end() ? nullptr : &tiles[it->second];
    }
    const CityInfo* cityById(int id) const {
        auto it = cityIdx.find(id);
        return it == cityIdx.end() ? nullptr : &cities[it->second];
    }
    const UnitInfo* unitById(int id) const {
        auto it = unitIdx.find(id);
        return it == unitIdx.end() ? nullptr : &units[it->second];
    }
    const EnemyUnitInfo* enemyById(int id) const {
        auto it = enemyIdx.find(id);
        return it == enemyIdx.end() ? nullptr : &enemies[it->second];
    }
    const EnemyCityInfo* enemyCityById(int id) const {
        auto it = enemyCityIdx.find(id);
        return it == enemyCityIdx.end() ? nullptr : &enemyCities[it->second];
    }
    const OpponentInfo* oppById(int id) const {
        auto it = oppIdx.find(id);
        return it == oppIdx.end() ? nullptr : &opponents[it->second];
    }
    const CityStateInfo* csById(int id) const {
        auto it = csIdx.find(id);
        return it == csIdx.end() ? nullptr : &cityStates[it->second];
    }

    int hexDist(int tidA, int tidB) const {
        const TileInfo* a = tileAt(tidA);
        const TileInfo* b = tileAt(tidB);
        if (!a || !b) return 99;
        auto axialDist = [](int aq, int ar, int bq, int br) {
            int dq = aq - bq;
            int dr = ar - br;
            int ds = (-aq - ar) - (-bq - br);
            return std::max({std::abs(dq), std::abs(dr), std::abs(ds)});
        };
        int best = axialDist(a->q, a->r, b->q, b->r);
        if (wrapX && mapW > 0) {
            best = std::min(best, axialDist(a->q + mapW, a->r, b->q, b->r));
            best = std::min(best, axialDist(a->q - mapW, a->r, b->q, b->r));
        }
        return best;
    }

    bool isStrategicResource(const std::string& r) const {
        return r == "iron" || r == "horses" || r == "niter" || r == "coal" ||
               r == "oil" || r == "aluminum" || r == "uranium";
    }
    bool isLuxuryResource(const std::string& r) const {
        static const std::unordered_set<std::string> kLux = {
            "gems", "gold", "silver", "silk", "spices", "wine", "ivory",
            "cotton", "dyes", "furs", "incense", "marble", "mercury",
            "pearls", "salt", "sugar", "tea", "tobacco", "truffles",
            "whales", "amber", "citrus", "cocoa", "coffee", "jade",
            "olives", "turtles", "gypsum"
        };
        return kLux.count(r) > 0;
    }
};

// ============================================================================
//  2. STRATEGIC KNOWLEDGE TABLES (CIV6 + HEX-CIVILIZATIONS META)
// ============================================================================

inline int techEraOf(const std::string& key) {
    static const std::unordered_map<std::string, int> kEra = {
        {"pottery",0},{"animal",0},{"mining",0},{"sailing",0},{"astrology",0},{"irrigation",0},{"writing",0},{"archery",0},{"masonry",0},{"bronze",0},{"wheel",0},
        {"celestial",1},{"currency",1},{"horseback",1},{"ironwork",1},{"shipbuilding",1},{"mathematics",1},{"construction",1},{"engineering",1},
        {"apprenticeship",2},{"stirrups",2},{"machinery",2},{"education",2},{"militarytactics",2},{"castles",2},{"cartography",2},
        {"printing",3},{"gunpowder",3},{"banking",3},{"astronomy",3},{"metalcasting",3},{"siegetactics",3},{"massproduction",3},{"squareRigging",3},
        {"industrial",4},{"scientific",4},{"ballistics",4},{"militaryscience",4},{"steam",4},{"sanitation",4},{"economics",4},{"rifling",4},
        {"flight",5},{"replaceable",5},{"steel",5},{"electricity",5},{"radio",5},{"chemistry",5},{"combustion",5},{"refining",5},
        {"advancedflight",6},{"rocketry",6},{"advancedballistics",6},{"combinedarms",6},{"plastics",6},{"computers",6},{"nuclearfission",6},{"syntheticmaterials",6},
        {"telecommunications",7},{"satellites",7},{"guidance",7},{"lasers",7},{"composites",7},{"stealth",7},{"robotics",7},{"nuclearfusion",7},{"fusion",7},{"nanotech",7},
        {"internet",7},{"bigdata",7},{"cybersecurity",7},{"machinelearning",8},{"ai",8},{"quantum",8},{"futuretech",8}
    };
    auto it = kEra.find(key);
    return it == kEra.end() ? 0 : it->second;
}

inline double techStrategicPriority(const std::string& key, const World& w, const std::string& goal) {
    // Core snowball + military power-spike valuation from Civ6 grandmaster theory
    static const std::unordered_map<std::string, double> kBase = {
        // Era 0: Economy & Survival foundation
        {"mining", 92}, {"pottery", 88}, {"animal", 86}, {"writing", 104},
        {"archery", 95}, {"bronze", 94}, {"masonry", 80}, {"irrigation", 62},
        {"wheel", 72}, {"sailing", 52}, {"astrology", 44},
        // Era 1: Iron, Commerce, Engineering
        {"currency", 102}, {"ironwork", 100}, {"horseback", 88}, {"engineering", 90},
        {"construction", 78}, {"mathematics", 76}, {"shipbuilding", 58}, {"celestial", 50},
        // Era 2: Industrialization & Crossbow/Knight power spike!
        {"apprenticeship", 112}, {"machinery", 106}, {"education", 110}, {"stirrups", 96},
        {"castles", 72}, {"militarytactics", 68}, {"cartography", 56},
        // Era 3: Gunpowder, Banking, Printing (+diplomatic visibility = +3 CS!)
        {"gunpowder", 108}, {"printing", 98}, {"banking", 92}, {"metalcasting", 86},
        {"astronomy", 82}, {"massproduction", 84}, {"siegetactics", 74},
        // Era 4: Factories, Field Cannons, Science Theory!
        {"industrial", 122}, {"scientific", 114}, {"ballistics", 108}, {"steam", 98},
        {"economics", 90}, {"militaryscience", 88}, {"rifling", 88}, {"sanitation", 72},
        // Era 5: Artillery, Flight, Electricity, Tanks!
        {"steel", 118}, {"electricity", 112}, {"flight", 116}, {"combustion", 114},
        {"chemistry", 110}, {"radio", 102}, {"replaceable", 94}, {"refining", 96},
        // Era 6: Rocketry (Spaceport!), Computers, Advanced Flight, Nukes!
        {"rocketry", 132}, {"computers", 118}, {"advancedflight", 115}, {"combinedarms", 104},
        {"nuclearfission", 102}, {"plastics", 96}, {"advancedballistics", 96},
        // Era 7-8: Space Race finishers & Endgame Juggernauts
        {"satellites", 140}, {"robotics", 134}, {"nanotech", 142}, {"fusion", 130},
        {"lasers", 122}, {"composites", 124}, {"guidance", 120}, {"stealth", 118},
        {"bigdata", 114}, {"cybersecurity", 104}, {"internet", 108}, {"machinelearning", 116},
        {"ai", 126}, {"futuretech", 125}
    };
    double s = 60.0;
    auto it = kBase.find(key);
    if (it != kBase.end()) s = it->second;

    // Contextual boosts
    if (w.coastalCities > 0) {
        if (key == "sailing" || key == "celestial" || key == "shipbuilding" || key == "cartography")
            s += 22.0 + std::min(20.0, w.coastalCities * 7.0);
    }
    if (w.warCount > 0 || w.homelandUnderAttack || goal == "domination") {
        if (key == "archery" || key == "bronze" || key == "ironwork" || key == "horseback" ||
            key == "machinery" || key == "stirrups" || key == "gunpowder" || key == "ballistics" ||
            key == "steel" || key == "combustion" || key == "flight" || key == "advancedflight" ||
            key == "composites" || key == "guidance" || key == "stealth" || key == "ai")
            s += 26.0;
    }
    if (goal == "science" || w.spaceStage > 0 || w.maxOppSpaceStage > 0 || w.myEra >= 4) {
        if (key == "writing" || key == "education" || key == "scientific" || key == "chemistry" ||
            key == "industrial" || key == "steam" || key == "steel" || key == "refining" ||
            key == "flight" || key == "electricity" || key == "computers" ||
            key == "rocketry" || key == "satellites" || key == "robotics" || key == "nanotech" ||
            key == "lasers" || key == "fusion" || key == "bigdata")
            s += 38.0;
        if (key == "rocketry" || key == "satellites" || key == "robotics" || key == "nanotech")
            s += 45.0;  // Hard space-race beeline!
    }
    if (w.goldCrisis && (key == "currency" || key == "banking" || key == "economics")) {
        s += 28.0;
    }
    return s;
}

inline double civicStrategicPriority(const std::string& key, const World& w, const std::string& goal) {
    static const std::unordered_map<std::string, double> kBase = {
        {"code", 132}, {"craftsmanship", 122}, {"trade", 110}, {"empire", 130},
        {"workforce", 112}, {"state", 148}, {"mysticism", 68}, {"militarytradition", 80},
        {"drama", 98}, {"recordedhistory", 98}, {"games", 78}, {"defensive", 78},
        {"feudalism", 142}, {"civilservice", 122}, {"guilds", 104}, {"theology", 68},
        {"mercenaries", 90}, {"training", 88}, {"divine", 84}, {"monarchy", 90},
        {"exploration", 126}, {"humanism", 98}, {"diplomacy", 114}, {"reformed", 72},
        {"enlightenment", 120}, {"nationalism", 136}, {"economy", 108}, {"colonialism", 84},
        {"urbanization", 98}, {"engineeringcorps", 106}, {"opera", 82}, {"naturalhistory", 80},
        {"conservation", 80}, {"ideology", 144}, {"mobilization", 138}, {"media", 98},
        {"suffrage", 94}, {"classstruggle", 112}, {"totalitarian", 110}, {"coldwar", 112},
        {"rapiddeployment", 108}, {"globalization", 118}, {"socialmedia", 88},
        {"infosociety", 106}, {"opensource", 108}, {"digitalsovereignty", 96},
        {"nearfuture", 138}, {"algorithmic", 140}, {"futurecivic", 132}, {"posthuman", 114}
    };
    double s = 65.0;
    auto it = kBase.find(key);
    if (it != kBase.end()) s = it->second;

    if (w.warCount > 0 || goal == "domination") {
        if (key == "state" || key == "nationalism" || key == "mobilization" ||
            key == "ideology" || key == "totalitarian" || key == "rapiddeployment")
            s += 24.0;
    }
    if (w.goldCrisis && (key == "trade" || key == "state" || key == "exploration" || key == "economy")) {
        s += 25.0;
    }
    return s;
}

struct PolicySpec {
    const char* key;
    const char* civic;
    const char* type;  // military, economic, diplomatic, wildcard
};

inline const std::vector<PolicySpec>& policyCatalogue() {
    static const std::vector<PolicySpec> kPolicies = {
        // military
        {"discipline", "code", "military"},
        {"agoge", "craftsmanship", "military"},
        {"maneuver", "militarytradition", "military"},
        {"conscription", "state", "military"},
        {"bastions", "defensive", "military"},
        {"limes", "defensive", "military"},
        {"standingarmy", "training", "military"},
        {"chivalry", "divine", "military"},
        {"privateering", "mercenaries", "military"},
        {"grandarmy", "nationalism", "military"},
        {"levee", "nationalism", "military"},
        {"logistics", "mobilization", "military"},
        {"totalwar", "totalitarian", "military"},
        {"deterrence", "coldwar", "military"},
        {"specialforces", "rapiddeployment", "military"},
        {"activedefense", "digitalsovereignty", "military"},
        {"cyberbrigade", "infosociety", "military"},
        {"dronedoctrine", "algorithmic", "military"},
        // economic
        {"urban", "code", "economic"},
        {"godking", "code", "economic"},
        {"agriculture", "craftsmanship", "economic"},
        {"craftsmen", "craftsmanship", "economic"},
        {"caravans", "trade", "economic"},
        {"landSurveyors", "empire", "economic"},
        {"colonization", "empire", "economic"},
        {"revelation", "mysticism", "economic"},
        {"natural", "state", "economic"},
        {"serfdom", "feudalism", "economic"},
        {"specialists", "civilservice", "economic"},
        {"apprentices", "guilds", "economic"},
        {"tithe", "theology", "economic"},
        {"triangular", "exploration", "economic"},
        {"capitalism", "economy", "economic"},
        {"heritage", "humanism", "economic"},
        {"publiceducation", "enlightenment", "economic"},
        {"rationalism", "ideology", "economic"},
        {"colonialoffice", "colonialism", "economic"},
        {"publicworks", "engineeringcorps", "economic"},
        {"fiveyearplan", "classstruggle", "economic"},
        {"collectivization", "classstruggle", "economic"},
        {"broadcasts", "media", "economic"},
        {"welfare", "suffrage", "economic"},
        {"internationaltrade", "globalization", "economic"},
        {"ecommerce", "infosociety", "economic"},
        {"gigeconomy", "attention", "economic"},
        {"automation", "algorithmic", "economic"},
        // diplomatic
        {"embassies", "trade", "diplomatic"},
        {"diplomaticleague", "state", "diplomatic"},
        {"charismatic", "civilservice", "diplomatic"},
        {"mediation", "diplomacy", "diplomatic"},
        {"propaganda", "nationalism", "diplomatic"},
        {"culturalexchange", "humanism", "diplomatic"},
        {"nonaligned", "coldwar", "diplomatic"},
        {"collectiveaction", "globalization", "diplomatic"},
        {"softpower", "attention", "diplomatic"},
        {"datasovereignty", "digitalsovereignty", "diplomatic"},
        {"greendiplomacy", "climateaccord", "diplomatic"},
        // wildcard
        {"publicresearch", "recordedhistory", "wildcard"},
        {"inspiration", "drama", "wildcard"},
        {"meritocracy", "civilservice", "wildcard"},
        {"patronage", "humanism", "wildcard"},
        {"thinktank", "enlightenment", "wildcard"},
        {"alignment", "algorithmic", "wildcard"},
        {"transhumanism", "posthuman", "wildcard"}
    };
    return kPolicies;
}

inline double scorePolicyCard(const std::string& key, const World& w, const std::string& goal) {
    int nCities = static_cast<int>(w.cities.size());
    int campuses = 0, unis = 0, indZones = 0, factories = 0, commHubs = 0, banks = 0;
    int wallsPending = 0;
    for (const auto& c : w.cities) {
        if (c.buildings.count("campus") || c.districts.count("campus")) ++campuses;
        if (c.buildings.count("university")) ++unis;
        if (c.buildings.count("industrial") || c.districts.count("industrial")) ++indZones;
        if (c.buildings.count("factory")) ++factories;
        if (c.buildings.count("commercial") || c.districts.count("commercial")) ++commHubs;
        if (c.buildings.count("bank")) ++banks;
        if (c.prodBase == "walls") ++wallsPending;
    }

    // Military cards
    if (key == "conscription") {
        return w.projUpkeep * (w.goldCrisis ? 1.8 : 0.75) + (w.myCombat >= 5 ? 25.0 : 5.0);
    }
    if (key == "discipline") {
        return (w.turn < 55 && w.warCount == 0) ? 38.0 : 8.0;
    }
    if (key == "agoge") {
        return (w.myEra <= 1 && w.pendingMilitary > 0) ? 45.0 + w.pendingMilitary * 14.0 : 10.0;
    }
    if (key == "maneuver") {
        return (w.myCavalry >= 2 || w.pendingMilitary > 0) ? 34.0 : 12.0;
    }
    if (key == "standingarmy") {
        return (w.pendingMilitary > 0 || w.warCount > 0) ? 46.0 + w.pendingMilitary * 12.0 : 20.0;
    }
    if (key == "bastions") {
        return w.homelandUnderAttack ? 70.0 : (w.warCount > 0 ? 28.0 : 10.0);
    }
    if (key == "limes") {
        return wallsPending > 0 ? 48.0 + wallsPending * 15.0 : 6.0;
    }
    if (key == "chivalry") {
        return w.myCavalry >= 2 ? 42.0 + w.myCavalry * 6.0 : 10.0;
    }
    if (key == "grandarmy") {
        return (w.pendingMilitary > 0 || w.warCount > 0) ? 62.0 + w.pendingMilitary * 14.0 : 18.0;
    }
    if (key == "logistics") {
        return (w.warCount > 0 || w.myCombat >= 6) ? 58.0 : 24.0;
    }
    if (key == "totalwar") {
        return w.warCount > 0 ? 78.0 : 14.0;
    }
    if (key == "specialforces") {
        return w.warCount > 0 ? 72.0 : 22.0;
    }
    if (key == "dronedoctrine") {
        return (w.myAir >= 1 || w.myEra >= 6) ? 68.0 + w.myAir * 10.0 : 12.0;
    }
    if (key == "cyberbrigade") return w.myEra >= 6 ? 50.0 : 10.0;
    if (key == "activedefense") return w.myEra >= 6 ? 38.0 : 10.0;

    // Economic cards
    if (key == "urban") return 34.0 + std::max(1, nCities) * 8.0;
    if (key == "colonization") {
        return (w.pendingSettlers > 0 || nCities < w.targetCities) ? 74.0 + w.pendingSettlers * 28.0 : 8.0;
    }
    if (key == "craftsmen") {
        return (w.pendingBuilders > 0 || w.myBuilders < std::max(1, nCities / 2)) ? 60.0 + w.pendingBuilders * 20.0 : 14.0;
    }
    if (key == "serfdom") {
        return (w.pendingBuilders > 0 || w.myBuilders < nCities) ? 92.0 + w.pendingBuilders * 22.0 : 40.0;
    }
    if (key == "caravans") {
        return 14.0 + w.activeTradeRoutes * (w.goldCrisis ? 14.0 : 7.5);
    }
    if (key == "natural") {
        return 22.0 + campuses * 14.0 + (goal == "science" ? 18.0 : 0.0);
    }
    if (key == "specialists") {
        return 18.0 + nCities * 8.5;
    }
    if (key == "apprentices") {
        return 16.0 + indZones * 18.0;
    }
    if (key == "publiceducation") {
        return 30.0 + nCities * 6.0 + unis * 22.0 + (goal == "science" ? 22.0 : 0.0);
    }
    if (key == "rationalism") {
        return 42.0 + w.ySci * 0.45 + (goal == "science" ? 28.0 : 0.0);
    }
    if (key == "publicworks") {
        return 34.0 + nCities * 11.0;
    }
    if (key == "fiveyearplan") {
        return (w.goldCrisis ? -10.0 : 28.0) + indZones * 20.0;
    }
    if (key == "capitalism") {
        return (w.goldCrisis ? 55.0 : 24.0) + w.grossGold * 0.35 + banks * 14.0;
    }
    if (key == "internationaltrade") {
        return 28.0 + nCities * 7.0 + w.activeTradeRoutes * 8.0;
    }
    if (key == "ecommerce") {
        return 26.0 + commHubs * 16.0 + w.activeTradeRoutes * 8.0;
    }
    if (key == "automation") {
        return 35.0 + factories * 24.0;
    }
    if (key == "godking") return (w.turn <= 25 && w.yFaith < 2.0) ? 28.0 : 4.0;
    if (key == "agriculture") return 18.0 + nCities * 4.5;

    // Diplomatic cards
    if (key == "embassies") return 16.0 + static_cast<double>(w.opponents.size()) * 6.5;
    if (key == "diplomaticleague") return 34.0;
    if (key == "charismatic") return 48.0;
    if (key == "mediation") return w.warCount == 0 ? 40.0 : 8.0;
    if (key == "nonaligned") return 38.0 + nCities * 6.0;
    if (key == "collectiveaction") return 36.0 + nCities * 5.0;
    if (key == "culturalexchange") return 22.0 + w.activeTradeRoutes * 6.0;

    // Wildcard cards
    if (key == "publicresearch") return 28.0 + nCities * 11.0;
    if (key == "meritocracy") return 32.0 + nCities * 10.0;
    if (key == "thinktank") return 40.0 + campuses * 12.0;
    if (key == "alignment") return 65.0 + nCities * 9.0;
    if (key == "transhumanism") return 68.0 + nCities * 8.0;
    if (key == "patronage") return 24.0;
    if (key == "inspiration") return 26.0;

    return 15.0;
}

inline double wonderBaseValue(const std::string& item) {
    // S+ and S-tier game-breaking wonders (core + heritage catalogue)
    static const std::unordered_map<std::string, double> kWonders = {
        {"pyramids", 122}, {"forbidden", 128}, {"colosseum", 120}, {"greatlibrary", 108},
        {"oxford", 122}, {"observatory", 110}, {"big_ben", 125}, {"alhambra", 114},
        {"potala_palace", 116}, {"statue_of_liberty", 122}, {"ruhr_valley", 122},
        {"kilwa_kisiwani", 118}, {"hanging_gardens", 102}, {"venetian_arsenal", 108},
        {"oracle", 102}, {"eiffel", 98}, {"amundsen_scott", 118}, {"casa_de_contratacion", 104},
        {"mausoleum_halicarnassus", 108}, {"mahabodhi_temple", 98}, {"terracotta_army", 102},
        {"chichen_itza", 96}, {"petra", 98}, {"estadio_do_maracana", 110},
        {"broadway", 98}, {"cristo_redentor", 96}, {"bolshoi_theatre", 98},
        {"hermitage", 92}, {"taj_mahal", 100}, {"great_zimbabwe", 104},
        {"great_ziggurat", 104}, {"karnak", 102}, {"parthenon", 104}, {"temple_of_artemis", 106},
        {"machu_picchu", 108}, {"angkor_wat", 100}, {"notre_dame", 100}, {"hagia_sophia", 96},
        {"louvre", 106}, {"hoover_dam", 114}, {"fast_telescope", 116}, {"golden_gate", 102},
        {"sydney_opera_house", 102}, {"brandenburg_gate", 104}, {"borobudur", 94},
        {"stonehenge", 74}, {"great_lighthouse", 86}, {"colossus", 90}
    };
    auto it = kWonders.find(item);
    return it == kWonders.end() ? 82.0 : it->second;
}

inline double suzerainBonusValue(const std::string& name, const World& w, const std::string& goal) {
    if (name == "日内瓦") return w.warCount == 0 ? 55.0 : 20.0;
    if (name == "博洛尼亚") return 48.0;
    if (name == "塔鲁加") return 50.0;
    if (name == "桑给巴尔") return 46.0;
    if (name == "哈图沙") return 44.0;
    if (name == "库马西") return 34.0 + w.activeTradeRoutes * 4.0;
    if (name == "卡霍基亚") return 42.0;
    if (name == "瓦莱塔") return (goal == "domination" || w.warCount > 0) ? 45.0 : 24.0;
    if (name == "南马都尔") return 18.0 + w.coastalCities * 7.0;
    if (name == "拉文塔") return 22.0;
    return 25.0;
}

// ============================================================================
//  3. OBSERVATION PARSER & MACRO DIRECTOR
// ============================================================================

inline World parseWorld(const JVal& obs, PersistentMemory& mem) {
    World w;
    w.turn = obs.i32("turn", 1);
    w.maxTurns = obs.i32("maxTurns", 500);
    w.isRealtime = (obs.str("playMode") == "realtime");
    const JVal& rt = obs.get("realtime");
    if (rt.isObj()) w.simTime = rt.num("time", w.turn * 20.0);
    else w.simTime = w.turn * 20.0;

    const JVal& worldJ = obs.get("world");
    if (worldJ.isObj()) {
        w.mapW = worldJ.i32("width", 60);
        w.mapH = worldJ.i32("height", 40);
        w.wrapX = worldJ.flag("wrapX", true);
    }

    const JVal& pl = obs.get("player");
    w.myId = pl.i32("id", 0);
    w.leaderKey = pl.str("leaderKey");
    w.gold = pl.num("gold", 0.0);
    w.committedGold = pl.num("committedGold", 0.0);
    w.faith = pl.num("faith", 0.0);
    w.committedFaith = pl.num("committedFaith", 0.0);
    w.diploFavor = pl.num("diplomaticFavor", 0.0);
    w.spaceStage = pl.i32("spaceStage", 0);
    w.atomicBombs = pl.i32("nuclearStockpile", 0) - pl.i32("committedNukes", 0);
    w.hydrogenBombs = pl.i32("thermonuclearStockpile", 0) - pl.i32("committedFusion", 0);
    if (w.atomicBombs < 0) w.atomicBombs = 0;
    if (w.hydrogenBombs < 0) w.hydrogenBombs = 0;
    w.tradeCap = pl.i32("tradeCapacity", 0);
    w.activeTradeRoutes = pl.i32("tradeRoutes", 0);
    w.government = pl.str("government", "chiefdom");
    w.curResearch = pl.str("research");
    w.curCivic = pl.str("civic");

    const JVal& polJ = pl.get("policies");
    if (polJ.isArr()) {
        for (const auto& x : polJ.a) w.policies.push_back(x.asStr());
    }
    const JVal& politJ = pl.get("politics");
    if (politJ.isObj()) {
        w.politicsFree = politJ.flag("free", false);
        w.politicsCost = politJ.num("cost", 999.0);
        w.govReadyTurn = politJ.i32("governmentReadyTurn", 9999);
        const JVal& sl = politJ.get("slots");
        if (sl.isArr()) {
            for (const auto& x : sl.a) w.policySlots.push_back(x.asStr());
        }
    }

    const JVal& techsJ = pl.get("techs");
    if (techsJ.isArr()) {
        for (const auto& x : techsJ.a) {
            const std::string& k = x.asStr();
            w.techs.insert(k);
            w.myEra = std::max(w.myEra, techEraOf(k));
        }
    }
    const JVal& civicsJ = pl.get("civics");
    if (civicsJ.isArr()) {
        for (const auto& x : civicsJ.a) w.civics.insert(x.asStr());
    }

    const JVal& yJ = pl.get("yields");
    if (yJ.isObj()) {
        w.yFood = yJ.num("food");
        w.yProd = yJ.num("production");
        w.yGold = yJ.num("gold");
        w.ySci = yJ.num("science");
        w.yCul = yJ.num("culture");
        w.yFaith = yJ.num("faith");
        w.yTour = yJ.num("tourism");
    }

    const JVal& finJ = pl.get("finance");
    if (finJ.isObj()) {
        w.upkeep = finJ.num("upkeep");
        w.projUpkeep = finJ.num("projectedUpkeep", w.upkeep);
        w.grossGold = finJ.num("grossGold");
        w.netGold = finJ.num("netGold");
        w.projNet = finJ.num("projectedNet", w.netGold);
        w.arrears = finJ.num("arrears");
        w.unpaidPeriods = finJ.i32("unpaidPeriods");
        w.engineReserve = finJ.num("reserve");
    }

    const JVal& stJ = pl.get("strategicStock");
    if (stJ.isObj()) {
        const JVal& av = stJ.get("available");
        if (av.isObj()) for (const auto& kv : av.o) w.stockAvail[kv.first] = kv.second.asNum();
        const JVal& inc = stJ.get("income");
        if (inc.isObj()) for (const auto& kv : inc.o) w.stockIncome[kv.first] = kv.second.asNum();
        const JVal& up = stJ.get("upkeep");
        if (up.isObj()) for (const auto& kv : up.o) w.stockUpkeep[kv.first] = kv.second.asNum();
        const JVal& pr = stJ.get("pressure");
        if (pr.isObj()) for (const auto& kv : pr.o) w.stockPressure[kv.first] = kv.second.asNum();
    }

    // Parse tiles
    const JVal& tilesJ = obs.get("tiles");
    if (tilesJ.isArr()) {
        w.tiles.reserve(tilesJ.a.size());
        for (const auto& tj : tilesJ.a) {
            if (!tj.isObj()) continue;
            TileInfo t;
            t.id = tj.i32("id", -1);
            if (t.id < 0) continue;
            t.q = tj.i32("q");
            t.r = tj.i32("r");
            t.col = tj.i32("col");
            t.row = tj.i32("row");
            t.terrain = tj.str("terrain");
            t.feature = tj.str("feature");
            t.resource = tj.str("resource");
            t.naturalWonder = tj.str("naturalWonder");
            t.improvement = tj.str("improvement");
            t.hill = tj.flag("hill");
            t.river = tj.flag("river");
            t.visible = tj.flag("visible");
            t.pillaged = tj.flag("pillaged");
            t.camp = tj.flag("camp");
            t.ruin = tj.flag("ruin");
            t.village = tj.flag("village");
            t.owner = tj.has("owner") && !tj.get("owner").isNull() ? tj.i32("owner", -999) : -999;
            t.territoryCity = tj.has("territoryCity") && !tj.get("territoryCity").isNull() ? tj.i32("territoryCity", -1) : -1;
            t.cityId = tj.has("cityId") && !tj.get("cityId").isNull() ? tj.i32("cityId", -1) : -1;
            const JVal& dj = tj.get("district");
            if (dj.isObj()) {
                t.districtItem = dj.str("item");
                t.districtKind = dj.str("kind");
            }
            const JVal& fj = tj.get("fort");
            if (fj.isObj()) {
                t.fortOwner = fj.i32("owner", -999);
                t.fortHp = fj.num("hp");
            }
            const JVal& ty = tj.get("yields");
            if (ty.isObj()) {
                t.yFood = ty.num("food");
                t.yProd = ty.num("production");
                t.yGold = ty.num("gold");
                t.ySci = ty.num("science");
                t.yCul = ty.num("culture");
                t.yFaith = ty.num("faith");
            }
            w.tileIdx[t.id] = static_cast<int>(w.tiles.size());
            w.tiles.push_back(std::move(t));
        }
    }

    // Parse City-States and mark city-state tiles
    const JVal& csWrap = obs.get("cityStates");
    if (csWrap.isObj()) {
        w.envoys = csWrap.i32("envoys", 0);
        const JVal& statesJ = csWrap.get("states");
        if (statesJ.isArr()) {
            for (const auto& sj : statesJ.a) {
                if (!sj.isObj()) continue;
                CityStateInfo cs;
                cs.id = sj.i32("id", -1);
                cs.name = sj.str("name");
                cs.type = sj.str("type");
                cs.tile = sj.i32("tile", -1);
                cs.suzerain = sj.has("suzerain") && !sj.get("suzerain").isNull() ? sj.i32("suzerain", -1) : -1;
                const JVal& terr = sj.get("territory");
                if (terr.isArr()) {
                    for (const auto& tid : terr.a) {
                        auto it = w.tileIdx.find(tid.asInt(-1));
                        if (it != w.tileIdx.end()) w.tiles[it->second].isCityState = true;
                    }
                }
                if (cs.tile >= 0) {
                    auto it = w.tileIdx.find(cs.tile);
                    if (it != w.tileIdx.end()) w.tiles[it->second].isCityState = true;
                }
                const JVal& envObj = sj.get("envoys");
                if (envObj.isObj()) {
                    for (const auto& kv : envObj.o) {
                        int pid = std::atoi(kv.first.c_str());
                        int cnt = kv.second.asInt(0);
                        if (pid == w.myId) cs.myEnvoys = cnt;
                        else cs.maxOtherEnvoys = std::max(cs.maxOtherEnvoys, cnt);
                    }
                }
                const JVal& warsJ = sj.get("wars");
                if (warsJ.isArr()) {
                    for (const auto& wp : warsJ.a) {
                        if (wp.asInt(-1) == w.myId) cs.atWar = true;
                    }
                }
                w.csIdx[cs.id] = static_cast<int>(w.cityStates.size());
                w.cityStates.push_back(std::move(cs));
            }
        }
    }

    // Parse Governors
    const JVal& govWrap = obs.get("governors");
    if (govWrap.isObj()) {
        w.govTitles = govWrap.i32("availableTitles", govWrap.i32("titles", 0));
        const JVal& roster = govWrap.get("roster");
        if (roster.isObj()) {
            for (const auto& kv : roster.o) {
                if (!kv.second.isObj()) continue;
                int cid = kv.second.has("city") && !kv.second.get("city").isNull()
                              ? kv.second.i32("city", -1)
                              : -1;
                w.govCity[kv.first] = cid;
                const JVal& pr = kv.second.get("promotions");
                if (pr.isArr()) {
                    for (const auto& pk : pr.a) w.govPromos[kv.first].insert(pk.asStr());
                }
            }
        }
    }

    // Parse own cities
    const JVal& citiesJ = obs.get("cities");
    if (citiesJ.isArr()) {
        for (const auto& cj : citiesJ.a) {
            if (!cj.isObj()) continue;
            CityInfo c;
            c.id = cj.i32("id", -1);
            c.owner = cj.i32("owner", w.myId);
            c.tile = cj.i32("tile", -1);
            c.pop = cj.i32("population", 1);
            c.hp = cj.num("hp", 200.0);
            c.walls = cj.num("walls", 0.0);
            c.loyalty = cj.num("loyalty", 100.0);
            c.occupation = cj.i32("occupation", 0);
            c.isCapital = cj.flag("isCapital");
            c.underSiege = cj.flag("underSiege");
            c.attacked = cj.flag("attacked");

            const JVal& ls = cj.get("loyaltyStatus");
            if (ls.isObj()) c.loyaltyChange = ls.num("change", 0.0);
            const JVal& gs = cj.get("growthStatus");
            if (gs.isObj() && gs.has("turns") && !gs.get("turns").isNull())
                c.growthTurns = gs.i32("turns", 99);

            const JVal& cy = cj.get("yields");
            if (cy.isObj()) {
                c.food = cy.num("food");
                c.netFood = cy.num("netFood");
                c.prod = std::max(0.5, cy.num("production", 1.0));
                c.gold = cy.num("gold");
                c.sci = cy.num("science");
                c.cul = cy.num("culture");
                c.faith = cy.num("faith");
                c.housing = cy.num("housing", 3.0);
                c.amenities = cy.num("amenities", 1.0);
            }
            const JVal& bld = cj.get("buildings");
            if (bld.isArr()) {
                for (const auto& x : bld.a) c.buildings.insert(x.asStr());
            }
            const JVal& dst = cj.get("districts");
            if (dst.isArr()) {
                for (const auto& dj : dst.a) {
                    if (dj.isObj()) c.districts.insert(dj.str("item"));
                }
            }
            if (c.buildings.count("spaceport") || c.districts.count("spaceport")) ++w.builtSpaceports;
            if (c.buildings.count("govplaza") || c.districts.count("govplaza")) ++w.builtGovPlaza;
            if (c.buildings.count("diplomatic_quarter") || c.districts.count("diplomatic_quarter")) ++w.builtDiploQ;

            const JVal& pr = cj.get("production");
            if (pr.isObj()) {
                c.prodItem = pr.str("item");
                c.prodBase = cj.str("productionBaseItem", c.prodItem);
                c.prodProgress = pr.num("progress");
                c.prodCost = pr.num("cost", 1.0);
                c.prodMilitary = cj.flag("productionMilitary");
                c.prodCapture = cj.flag("productionCapture");
                c.prodSiege = cj.flag("productionSiege");
                c.prodDomain = cj.str("productionDomain", "land");
                if (c.prodBase == "settler") ++w.pendingSettlers;
                else if (c.prodBase == "builder") ++w.pendingBuilders;
                else if (c.prodBase == "trader") ++w.pendingTraders;
                else if (c.prodBase == "spaceport") ++w.pendingSpaceports;
                else if (c.prodBase == "govplaza") ++w.pendingGovPlaza;
                else if (c.prodBase == "diplomatic_quarter") ++w.pendingDiploQ;
                if (c.prodMilitary) ++w.pendingMilitary;
                if (c.prodSiege) ++w.pendingSiege;
                if (c.prodCapture) ++w.pendingCapturers;
            }

            // Detect coastal proximity
            if (const TileInfo* ct = w.tileAt(c.tile)) {
                for (const auto& t : w.tiles) {
                    if ((t.terrain == "coast" || t.terrain == "ocean") &&
                        w.hexDist(ct->id, t.id) <= 1) {
                        c.coastal = true;
                        break;
                    }
                }
            }
            if (c.coastal) ++w.coastalCities;
            w.totalPop += c.pop;
            w.cityIdx[c.id] = static_cast<int>(w.cities.size());
            w.cities.push_back(std::move(c));
        }
    }

    // Parse own units
    const JVal& unitsJ = obs.get("units");
    if (unitsJ.isArr()) {
        for (const auto& uj : unitsJ.a) {
            if (!uj.isObj()) continue;
            UnitInfo u;
            u.id = uj.i32("id", -1);
            u.owner = uj.i32("owner", w.myId);
            u.type = uj.str("type");
            u.baseItem = uj.str("baseItem", u.type);
            u.tile = uj.i32("tile", -1);
            u.hp = uj.num("hp", 100.0);
            u.maxHp = uj.num("maxHp", 100.0);
            u.moves = uj.num("moves", 0.0);
            u.charges = uj.i32("charges", 0);
            u.level = uj.i32("level", 0);
            u.strength = uj.num("strength", 0.0);
            u.ranged = uj.flag("ranged");
            u.siege = uj.flag("siege");
            u.siegeTier = uj.i32("siegeTier", 0);
            u.range = uj.i32("range", 1);
            u.domain = uj.str("domain", "land");
            u.canCapture = uj.flag("canCapture");
            u.embarked = uj.flag("embarked");
            u.fortified = uj.flag("fortified");
            u.acted = uj.flag("acted");
            u.greatPerson = uj.has("greatPerson") && !uj.get("greatPerson").isNull();
            u.linkedUnit = uj.has("linkedUnit") && !uj.get("linkedUnit").isNull() ? uj.i32("linkedUnit", -1) : -1;
            u.carrierId = uj.has("carrierId") && !uj.get("carrierId").isNull() ? uj.i32("carrierId", -1) : -1;
            u.formation = uj.str("formation");
            const JVal& sup = uj.get("supply");
            if (sup.isObj()) {
                u.supplyState = sup.str("state");
                u.supplyPenalty = sup.num("penalty");
            }

            const std::string& b = u.baseItem;
            u.medical = (b == "herbalist" || b == "surgeon" || b == "fieldmedic" || b == "ambulance");
            bool isRel = (b == "missionary" || b == "apostle" || b == "inquisitor" || b == "guru");
            u.civilian = (u.strength <= 0.0 && !u.ranged) ||
                         b == "settler" || b == "builder" || b == "trader" || b == "engineer" ||
                         b == "envoy" || b == "archaeologist" || b == "naturalist" || b == "rockband" ||
                         b == "batteringram" || b == "siegetower" || b == "balloon" || b == "drone" ||
                         u.medical || isRel || u.greatPerson;

            if (b == "settler") ++w.mySettlers;
            else if (b == "builder") ++w.myBuilders;
            else if (b == "engineer") ++w.myEngineers;
            else if (b == "trader") ++w.myTraders;
            else if (u.medical) ++w.myMedics;
            else if (isRel) ++w.myReligious;
            else if (!u.civilian) {
                ++w.myCombat;
                if (u.domain == "air") ++w.myAir;
                else if (u.domain == "sea") {
                    ++w.myNavy;
                    if (b == "carrier") ++w.myCarriers;
                } else {
                    if (u.canCapture) ++w.myCapturers;
                    if (u.siege) ++w.mySiege;
                    else if (u.ranged) ++w.myRanged;
                    if (b == "scout" || b == "skirmisher" || b == "ranger" || b == "specops") ++w.myScouts;
                    if (b == "horseman" || b == "knight" || b == "camelrider" || b == "cuirassier" ||
                        b == "cavalry" || b == "tank" || b == "modernarmor" || b == "helicopter")
                        ++w.myCavalry;
                    if (b == "antiair" || b == "sam") ++w.myAntiAir;
                }
            }

            w.unitIdx[u.id] = static_cast<int>(w.units.size());
            w.units.push_back(std::move(u));
        }
    }

    // Parse visible enemy units
    const JVal& enJ = obs.get("enemies");
    if (enJ.isArr()) {
        for (const auto& ej : enJ.a) {
            if (!ej.isObj()) continue;
            EnemyUnitInfo e;
            e.id = ej.i32("id", -1);
            e.owner = ej.i32("owner", -1);
            e.type = ej.str("type");
            e.tile = ej.i32("tile", -1);
            e.hp = ej.num("hp", 100.0);
            e.strength = ej.num("strength", 15.0);
            e.ranged = ej.num("ranged", 0.0);
            e.siege = ej.flag("siege");
            e.domain = ej.str("domain", "land");
            e.civilian = (e.strength <= 0.0 && e.ranged <= 0.0) ||
                         e.type == "settler" || e.type == "builder" || e.type == "trader";
            w.enemyIdx[e.id] = static_cast<int>(w.enemies.size());
            w.enemies.push_back(std::move(e));
        }
    }

    // Parse opponents + enemy cities
    const JVal& oppJ = obs.get("opponents");
    if (oppJ.isArr()) {
        for (const auto& oj : oppJ.a) {
            if (!oj.isObj()) continue;
            OpponentInfo o;
            o.id = oj.i32("id", -1);
            o.alive = oj.flag("alive", false);
            o.score = oj.num("score", 0.0);
            o.era = oj.i32("era", 0);
            const JVal& rel = oj.get("relation");
            if (rel.isObj()) {
                o.relation = rel.str("status", "peace");
                o.grievances = rel.num("grievances");
                o.isFriend = (o.relation == "alliance") || (rel.num("friendUntil", 0.0) > w.simTime);
            }
            if (o.alive && o.relation == "war") ++w.warCount;
            if (o.alive) w.maxOppEra = std::max(w.maxOppEra, o.era);

            const JVal& vic = oj.get("victory");
            if (vic.isObj()) {
                const JVal& dm = vic.get("domination");
                if (dm.isObj()) { o.domOwned = dm.i32("owned"); o.domTotal = std::max(1, dm.i32("total", 1)); }
                const JVal& sc = vic.get("science");
                if (sc.isObj()) { o.sciStage = sc.i32("stage"); o.sciTotal = std::max(1, sc.i32("total", 4)); }
                const JVal& cu = vic.get("culture");
                if (cu.isObj()) { o.culTour = cu.num("tourism"); o.culTarget = std::max(1.0, cu.num("target", 100.0)); }
                const JVal& rl = vic.get("religion");
                if (rl.isObj()) { o.relConv = rl.i32("converted"); o.relTotal = std::max(1, rl.i32("total", 1)); }
                const JVal& dp = vic.get("diplomacy");
                if (dp.isObj()) { o.dipPts = dp.num("points"); o.dipTarget = std::max(1.0, dp.num("target", 20.0)); }
            }
            if (o.alive) {
                w.maxOppSpaceStage = std::max(w.maxOppSpaceStage, o.sciStage);
                double sciProg = static_cast<double>(o.sciStage) / o.sciTotal;
                double domProg = static_cast<double>(o.domOwned) / o.domTotal;
                double culProg = o.culTour / o.culTarget;
                double relProg = static_cast<double>(o.relConv) / o.relTotal;
                double dipProg = o.dipPts / o.dipTarget;
                o.threatScore = std::max({sciProg * 1.15, domProg * 1.05, culProg, relProg, dipProg}) * 100.0
                                + o.score * 0.08 + o.era * 3.0;
            }

            const JVal& oc = oj.get("cities");
            if (oc.isArr()) {
                for (const auto& ecj : oc.a) {
                    if (!ecj.isObj()) continue;
                    EnemyCityInfo ec;
                    ec.id = ecj.i32("id", -1);
                    ec.owner = o.id;
                    ec.tile = ecj.i32("tile", -1);
                    ec.pop = ecj.i32("population", 1);
                    ec.hp = ecj.num("hp", 200.0);
                    ec.walls = ecj.num("walls", 0.0);
                    ec.isCapital = ecj.flag("isCapital");
                    ec.visible = true;
                    w.enemyCityIdx[ec.id] = static_cast<int>(w.enemyCities.size());
                    w.enemyCities.push_back(ec);
                }
            }
            w.oppIdx[o.id] = static_cast<int>(w.opponents.size());
            w.opponents.push_back(o);
        }
    }

    // Also include remembered cities & free cities
    const JVal& remJ = obs.get("rememberedCities");
    if (remJ.isArr()) {
        for (const auto& rcj : remJ.a) {
            if (!rcj.isObj()) continue;
            int cid = rcj.i32("id", -1);
            if (cid < 0 || w.enemyCityIdx.count(cid) || w.cityIdx.count(cid)) continue;
            EnemyCityInfo ec;
            ec.id = cid;
            ec.owner = rcj.i32("owner", -1);
            ec.tile = rcj.i32("tile", -1);
            ec.pop = rcj.i32("population", 1);
            ec.hp = rcj.num("hp", 200.0);
            ec.walls = rcj.num("walls", 0.0);
            ec.isCapital = rcj.flag("isCapital");
            ec.visible = false;
            w.enemyCityIdx[ec.id] = static_cast<int>(w.enemyCities.size());
            w.enemyCities.push_back(ec);
        }
    }
    const JVal& freeJ = obs.get("freeCities");
    if (freeJ.isArr()) {
        for (const auto& fcj : freeJ.a) {
            if (!fcj.isObj()) continue;
            int cid = fcj.i32("id", -1);
            if (cid < 0 || w.enemyCityIdx.count(cid)) continue;
            EnemyCityInfo ec;
            ec.id = cid;
            ec.owner = fcj.i32("owner", -100);
            ec.tile = fcj.i32("tile", -1);
            ec.pop = fcj.i32("population", 2);
            ec.hp = fcj.num("hp", 200.0);
            ec.walls = fcj.num("walls", 0.0);
            ec.visible = true;
            w.enemyCityIdx[ec.id] = static_cast<int>(w.enemyCities.size());
            w.enemyCities.push_back(ec);
        }
    }

    // Pull per-city defense urgency from legalActions produce hints
    const JVal& acts = obs.get("legalActions");
    if (acts.isArr()) {
        for (const auto& a : acts.a) {
            if (a.str("type") == "produce") {
                int cid = a.i32("city", -1);
                auto it = w.cityIdx.find(cid);
                if (it != w.cityIdx.end()) {
                    const JVal& h = a.get("hint");
                    int urg = h.i32("defenseUrgency", 0);
                    w.cities[it->second].defenseUrgency = std::max(w.cities[it->second].defenseUrgency, urg);
                    if (urg > 0 || h.flag("homelandInvaded")) w.homelandUnderAttack = true;
                }
            }
        }
    }

    // Macro financial & strategic posture
    double availGold = std::max(0.0, w.gold - w.committedGold);
    w.solvent = (w.arrears <= 0.0 && w.unpaidPeriods == 0);
    w.goldBuffer = std::max({60.0, w.engineReserve * 0.75, w.projUpkeep * 2.2 + (w.warCount > 0 ? 75.0 : 35.0)});
    w.spendableGold = std::max(0.0, availGold - w.goldBuffer);
    w.goldCrisis = (!w.solvent) || (w.projNet < -3.0 && availGold < w.projUpkeep * 4.0);

    // Dynamic expansion target: aggressive Civ6 wide-empire curve (up to 9-10 settled cities!)
    int mapScale = (w.mapW * w.mapH) / 450;
    w.targetCities = std::clamp(7 + mapScale, 8, 10);

    // Top threat opponent
    double bestThreat = -1.0;
    for (const auto& o : w.opponents) {
        if (!o.alive) continue;
        if (o.threatScore > bestThreat) {
            bestThreat = o.threatScore;
            w.topThreatId = o.id;
        }
    }

    // Dynamic victory goal with hysteresis: Hybrid Science + Domination apex predator
    if (w.spaceStage >= 1 || w.myEra >= 6 || w.maxOppSpaceStage >= 1) {
        mem.goal = "science";
    } else if (w.warCount > 0 || w.myCombat >= 8) {
        mem.goal = "domination";
    } else if (mem.goal.empty()) {
        mem.goal = "domination";
    }

    // Update unit movement trails once per new turn
    if (w.turn != mem.lastTurn) {
        mem.lastTurn = w.turn;
        for (const auto& u : w.units) {
            auto& tr = mem.trails[u.id];
            if (tr.empty() || tr.back() != u.tile) {
                tr.push_back(u.tile);
                if (tr.size() > 4) tr.erase(tr.begin());
            }
        }
    }
    return w;
}

// ============================================================================
//  4. ORDER BATCHER & LIVE RESOURCE RESERVATION LEDGER
// ============================================================================

struct BatchState {
    JVal orders = JVal::array();
    static constexpr int kMaxOrders = 112;

    double remGold = 0.0;
    double remFaith = 0.0;
    double remFavor = 0.0;
    int remEnvoys = 0;
    int remGovTitles = 0;
    int remAtomic = 0;
    int remHydrogen = 0;
    std::unordered_map<std::string, double> remStock;

    std::unordered_set<int> usedUnits;
    std::unordered_set<int> usedCitiesProd;
    std::unordered_set<int> usedCitiesFire;
    std::unordered_set<int> usedCitiesNuke;
    std::unordered_set<int> usedSpies;
    std::unordered_set<std::string> usedCongressTopics;
    std::unordered_set<std::string> reservedWonders;
    std::unordered_set<std::string> reservedProjects;
    std::unordered_set<std::string> usedTradePairs;
    std::unordered_set<int> reservedCombatTiles;
    std::unordered_set<int> reservedCivilianTiles;
    std::unordered_set<int> newlyClaimedEnemyCities;

    // Focus-fire HP tracking across the batch
    std::unordered_map<int, double> remEnemyHp;
    std::unordered_map<int, double> remCityWalls;
    std::unordered_map<int, double> remCityHp;

    bool politicsUsed = false;
    bool researchUsed = false;
    bool civicUsed = false;
    int newSettlersQueued = 0;
    int newBuildersQueued = 0;
    int newMilitaryQueued = 0;
    int newSiegeQueued = 0;
    int newCapturersQueued = 0;
    int newTradersQueued = 0;
    int newSpaceportsQueued = 0;
    int cyberIssued = 0;
    int tilesBought = 0;

    explicit BatchState(const World& w) {
        remGold = std::max(0.0, w.gold - w.committedGold);
        remFaith = std::max(0.0, w.faith - w.committedFaith);
        remFavor = w.diploFavor;
        remEnvoys = w.envoys;
        remGovTitles = w.govTitles;
        remAtomic = w.atomicBombs;
        remHydrogen = w.hydrogenBombs;
        remStock = w.stockAvail;

        // Reserve currently occupied unit tiles
        for (const auto& u : w.units) {
            if (u.domain == "air") continue;
            if (u.civilian) reservedCivilianTiles.insert(u.tile);
            else reservedCombatTiles.insert(u.tile);
        }
        // Reserve currently queued national wonders & unique projects
        static const std::unordered_set<std::string> kUniqueProjects = {
            "manhattan", "ivy", "satellite", "moon", "colony", "mars_colony",
            "exoplanet", "ground_laser", "orbital_laser"
        };
        for (const auto& c : w.cities) {
            if (!c.prodItem.empty()) {
                if (kUniqueProjects.count(c.prodItem)) reservedProjects.insert(c.prodItem);
            }
        }
        // Seed enemy HP tables
        for (const auto& e : w.enemies) remEnemyHp[e.id] = e.hp;
        for (const auto& ec : w.enemyCities) {
            remCityWalls[ec.id] = ec.walls;
            remCityHp[ec.id] = ec.hp;
        }
    }

    bool full() const { return static_cast<int>(orders.a.size()) >= kMaxOrders; }

    static JVal stripHintAndPrioritize(const JVal& action, int priority) {
        JVal out = JVal::object();
        for (const auto& kv : action.o) {
            if (kv.first == "hint" || kv.first == "priority") continue;
            out.o.push_back(kv);
        }
        out["priority"] = JVal::integer(std::clamp(priority, 0, 3000));
        return out;
    }

    bool pushOrder(const JVal& cleanOrder) {
        if (full()) return false;
        orders.a.push_back(cleanOrder);
        return true;
    }

    bool pushAction(const JVal& rawAction, int priority) {
        return pushOrder(stripHintAndPrioritize(rawAction, priority));
    }

    bool hasStockFor(const JVal& hint) const {
        std::string res = hint.str("stockResource");
        double cost = hint.num("stockCost", 0.0);
        if (res.empty() || cost <= 0.0) return true;
        double held = hint.num("stockHeld", 0.0);
        double avail = remStock.count(res) ? remStock.at(res) : hint.num("stockAvailable", 0.0);
        return (avail + held + 1e-6) >= cost;
    }

    void commitStock(const JVal& hint) {
        std::string prevRes = hint.str("stockPrevResource");
        double prevHeld = hint.num("stockPrevHeld", 0.0);
        if (!prevRes.empty() && prevHeld > 0.0) {
            remStock[prevRes] += prevHeld;
        }
        std::string res = hint.str("stockResource");
        double cost = hint.num("stockCost", 0.0);
        double held = hint.num("stockHeld", 0.0);
        if (!res.empty() && cost > 0.0) {
            remStock[res] = std::max(0.0, remStock[res] - std::max(0.0, cost - held));
        }
    }

    void markUnitUsed(const World& w, int uid, bool includePartner = true) {
        usedUnits.insert(uid);
        if (includePartner) {
            if (const UnitInfo* u = w.unitById(uid)) {
                if (u->linkedUnit >= 0) usedUnits.insert(u->linkedUnit);
            }
        }
    }
};

// ============================================================================
//  5. DECISION STAGES (11 COORDINATED GRANDMASTER LAYERS)
// ============================================================================

// Helper: group legalActions by type for O(1) lookup
using ActionMap = std::unordered_map<std::string, std::vector<const JVal*>>;

inline ActionMap indexActions(const JVal& obs) {
    ActionMap byType;
    const JVal& acts = obs.get("legalActions");
    if (!acts.isArr()) return byType;
    for (const auto& a : acts.a) {
        if (!a.isObj()) continue;
        std::string t = a.str("type");
        if (!t.empty()) byType[t].push_back(&a);
    }
    return byType;
}

// ---------- STAGE 1: Mandatory Dispositions, Crisis, Leader, Congress, Court ----------
inline void stage1MetaAndCrisis(const World& w, const ActionMap& acts, BatchState& b,
                                PersistentMemory& mem) {
    // 1A. City Dispositions (keepCity / razeCity / liberateCity)
    if (auto it = acts.find("keepCity"); it != acts.end()) {
        std::unordered_set<int> handled;
        for (const JVal* a : it->second) {
            int cid = a->i32("city", -1);
            if (cid < 0 || handled.count(cid)) continue;
            handled.insert(cid);
            const CityInfo* c = w.cityById(cid);
            bool shouldRaze = false;
            if (c && !c->isCapital && c->pop <= 2 && c->districts.empty() &&
                c->loyalty < 35.0 && c->loyaltyChange < -12.0 && w.cities.size() >= 6) {
                shouldRaze = true;
            }
            const JVal* chosen = a;
            if (shouldRaze) {
                if (auto rit = acts.find("razeCity"); rit != acts.end()) {
                    for (const JVal* ra : rit->second) {
                        if (ra->i32("city", -1) == cid) { chosen = ra; break; }
                    }
                }
            }
            b.pushAction(*chosen, 2980);
        }
    }

    // 1B. Occupation Governance (stabilize bleeding conquered cities immediately!)
    if (auto it = acts.find("governCity"); it != acts.end()) {
        std::unordered_map<int, const JVal*> bestByCity;
        std::unordered_map<int, double> bestScore;
        for (const JVal* a : it->second) {
            int cid = a->i32("city", -1);
            const CityInfo* c = w.cityById(cid);
            if (!c) continue;
            double cost = a->num("expectedCost", a->get("hint").num("goldCost", 0.0));
            if (cost > b.remGold) continue;
            std::string item = a->str("item");
            double sc = -1.0;
            if (item == "relief" && (c->loyalty < 65.0 && c->loyaltyChange < 0.0)) {
                sc = 120.0 + (70.0 - c->loyalty) * 2.0 - cost * 0.25;
            } else if (item == "rebuild" && c->loyalty >= 55.0 && b.remGold - cost >= w.goldBuffer) {
                sc = 50.0 + c->pop * 4.0 - cost * 0.3;
            }
            if (sc > 10.0 && (!bestByCity.count(cid) || sc > bestScore[cid])) {
                bestByCity[cid] = a;
                bestScore[cid] = sc;
            }
        }
        for (const auto& kv : bestByCity) {
            double cost = kv.second->num("expectedCost", kv.second->get("hint").num("goldCost", 0.0));
            if (cost <= b.remGold) {
                b.remGold -= cost;
                b.pushAction(*kv.second, 2750);
            }
        }
    }

    // 1C. Leader Active Ability — trigger at high-value windows (never waste on turn 1 before capital!)
    if (!w.cities.empty()) {
        if (auto it = acts.find("leaderAbility"); it != acts.end() && !it->second.empty()) {
            const JVal* a = it->second[0];
            double util = a->get("hint").num("utility", 0.0);
            if (util >= 20.0 || w.warCount > 0 || w.turn >= 18) {
                b.pushAction(*a, 2600);
            }
        }
    }

    // 1D. World Congress Voting — surgical realpolitik!
    if (auto it = acts.find("voteCongress"); it != acts.end()) {
        std::unordered_map<std::string, std::vector<const JVal*>> byTopic;
        for (const JVal* a : it->second) byTopic[a->str("topic")].push_back(a);

        for (const auto& kv : byTopic) {
            const std::string& topic = kv.first;
            if (b.usedCongressTopics.count(topic)) continue;
            const JVal* best = nullptr;
            double bestSc = -1e9;
            for (const JVal* a : kv.second) {
                const JVal& h = a->get("hint");
                double favorCost = h.num("favorCost", 0.0);
                if (favorCost > b.remFavor) continue;
                std::string choice = a->str("choice");
                int target = a->has("target") && !a->get("target").isNull() ? a->i32("target", -1) : -1;
                double sc = h.num("utility", 0.0) - favorCost * 0.65;

                if (choice == "abstain") sc -= 25.0;
                if (topic == "leadership") {
                    if (target == w.myId && choice == "gain") {
                        sc += 85.0 + h.num("votes") * 12.0;
                    } else if (target >= 0 && target != w.myId) {
                        const OpponentInfo* opp = w.oppById(target);
                        if (opp && opp->dipPts >= 12.0 && choice == "lose") {
                            sc += 180.0 + (opp->dipPts - 10.0) * 18.0;
                        } else if (choice == "gain") {
                            sc -= 90.0;
                        }
                    }
                } else if (topic == "science" && choice == "boost") {
                    sc += 55.0;
                } else if (topic == "urbanization" && choice == "boost") {
                    sc += 48.0;
                } else if (topic == "trade" && target == w.myId) {
                    sc += 45.0;
                } else if (topic == "mercenaries" && choice == "discount" && (w.warCount > 0 || w.goldCrisis)) {
                    sc += 50.0;
                }
                if (sc > bestSc) { bestSc = sc; best = a; }
            }
            if (best) {
                b.remFavor = std::max(0.0, b.remFavor - best->get("hint").num("favorCost", 0.0));
                b.usedCongressTopics.insert(topic);
                b.pushAction(*best, 2550);
            }
        }
    }

    // 1E. Emergency Aid Voting
    if (auto it = acts.find("voteAid"); it != acts.end()) {
        std::unordered_set<int> voted;
        for (const JVal* a : it->second) {
            int ag = a->i32("agenda", -1);
            if (voted.count(ag)) continue;
            std::string ch = a->str("choice");
            double util = a->get("hint").num("utility", 0.0);
            if ((ch == "join" && util > 25.0 && w.solvent) || ch == "observe") {
                voted.insert(ag);
                b.pushAction(*a, 2400);
            }
        }
    }

    // 1F. Respond to Incoming Diplomatic Court Offers
    if (auto it = acts.find("acceptCourt"); it != acts.end()) {
        std::unordered_set<int> answered;
        for (const JVal* a : it->second) {
            int offerId = a->i32("offer", -1);
            if (answered.count(offerId)) continue;
            int sender = a->i32("player", -1);
            double util = a->get("hint").num("utility", 0.0);
            bool isTarget = (sender >= 0 && sender == mem.warTarget);
            if (!isTarget && util >= 10.0) {
                answered.insert(offerId);
                b.pushAction(*a, 2450);
            } else if (auto rit = acts.find("rejectCourt"); rit != acts.end()) {
                for (const JVal* ra : rit->second) {
                    if (ra->i32("offer", -1) == offerId) {
                        answered.insert(offerId);
                        b.pushAction(*ra, 2450);
                        break;
                    }
                }
            }
        }
    }
}

// ---------- STAGE 2: Politics (Government + Policy Cards), Tech & Civic ----------
inline std::vector<std::string> buildOptimalPolicyLoadout(const World& w,
                                                          const std::vector<std::string>& slots,
                                                          const std::string& goal) {
    struct Cand { std::string key; std::string type; double score; };
    std::vector<Cand> avail;
    for (const auto& ps : policyCatalogue()) {
        if (!w.civics.count(ps.civic)) continue;
        avail.push_back({ps.key, ps.type, scorePolicyCard(ps.key, w, goal)});
    }
    std::sort(avail.begin(), avail.end(), [](const Cand& x, const Cand& y) {
        return x.score > y.score;
    });

    // Assign typed slots first (military, economic, diplomatic), then wildcard slots!
    std::vector<std::string> chosen;
    std::unordered_set<std::string> picked;
    auto pickBestFor = [&](const std::string& slotType) {
        int bestIdx = -1;
        double bestVal = -1e9;
        for (size_t i = 0; i < avail.size(); ++i) {
            if (picked.count(avail[i].key)) continue;
            if (slotType != "wildcard" && avail[i].type != slotType) continue;
            double v = avail[i].score;
            // Synergy combo bonuses from src/epoch-data.mjs!
            if (avail[i].key == "standingarmy" && picked.count("conscription")) v += 34.0;
            if (avail[i].key == "conscription" && picked.count("standingarmy")) v += 34.0;
            if (avail[i].key == "embassies" && picked.count("caravans")) v += 24.0;
            if (avail[i].key == "caravans" && picked.count("embassies")) v += 24.0;
            if (avail[i].key == "rationalism" && picked.count("publiceducation")) v += 36.0;
            if (avail[i].key == "publiceducation" && picked.count("rationalism")) v += 36.0;
            if (avail[i].key == "publicworks" && picked.count("urban")) v += 22.0;
            if (avail[i].key == "ecommerce" && picked.count("capitalism")) v += 28.0;
            if (avail[i].key == "logistics" && picked.count("grandarmy")) v += 26.0;
            if (v > bestVal) { bestVal = v; bestIdx = static_cast<int>(i); }
        }
        if (bestIdx >= 0) {
            picked.insert(avail[bestIdx].key);
            chosen.push_back(avail[bestIdx].key);
        }
    };

    for (const auto& st : slots) if (st != "wildcard") pickBestFor(st);
    for (const auto& st : slots) if (st == "wildcard") pickBestFor(st);
    return chosen;
}

inline void stage2PoliticsAndResearch(const World& w, const ActionMap& acts, BatchState& b,
                                      const PersistentMemory& mem) {
    // 2A. Government & Policy Cards
    // Evaluate legal government switches first (huge slot & passive bonus upgrades!)
    const JVal* bestGov = nullptr;
    double bestGovScore = -1e9;
    if (auto it = acts.find("government"); it != acts.end()) {
        static const std::unordered_map<std::string, double> kGovTier = {
            {"chiefdom", 0}, {"autocracy", 66}, {"republic", 58}, {"oligarchy", 56},
            {"merchant", 102}, {"monarchy", 90}, {"theocracy", 82},
            {"communism", 162}, {"fascism", 152}, {"democracy", 142},
            {"synthetic", 210}, {"technocracy", 220}, {"digital", 195}
        };
        double curTier = kGovTier.count(w.government) ? kGovTier.at(w.government) : 0.0;
        for (const JVal* a : it->second) {
            const JVal& h = a->get("hint");
            double cost = h.num("goldCost", 0.0);
            bool isFree = h.flag("free", w.politicsFree);
            std::string item = a->str("item");
            double tier = kGovTier.count(item) ? kGovTier.at(item) : 40.0;
            // NEVER downgrade to a lower-tier government and sacrifice policy slots!
            if (tier < curTier) continue;
            bool majorUpgrade = (tier > curTier + 25.0);
            if (!isFree && cost > (majorUpgrade ? b.remGold * 0.65 : w.spendableGold)) continue;
            double sc = h.num("netBenefit", 0.0) + (tier - curTier) * 4.0 - cost * 1.1;
            if (w.warCount > 0 && (item == "oligarchy" || item == "fascism" || item == "communism")) sc += 36.0;
            if ((mem.goal == "science" || w.spaceStage > 0) &&
                (item == "communism" || item == "synthetic" || item == "technocracy"))
                sc += 42.0;
            if (w.goldCrisis && item == "merchant") sc += 50.0;
            if (item == "autocracy" && curTier < 10.0) sc += 26.0;  // +10% national prod, +15% wonders, +2/2/2 cap!
            // Always take free strictly-higher-tier government upgrades!
            double threshold = isFree ? 10.0 : 75.0;
            if (((isFree && tier > curTier + 10.0) || majorUpgrade || sc > threshold) && sc > bestGovScore) {
                bestGovScore = sc;
                bestGov = a;
            }
        }
    }

    if (bestGov && !b.politicsUsed) {
        double cost = bestGov->get("hint").num("goldCost", 0.0);
        if (cost <= b.remGold) {
            b.remGold -= cost;
            b.politicsUsed = true;
            b.pushAction(*bestGov, 2380);
        }
    } else if (!b.politicsUsed && w.politicsFree && !w.policySlots.empty()) {
        // FREE policy swap turn! Build our own Civ6 meta synergy loadout!
        std::vector<std::string> customCards = buildOptimalPolicyLoadout(w, w.policySlots, mem.goal);
        // Check if different from current policies
        std::set<std::string> curSet(w.policies.begin(), w.policies.end());
        std::set<std::string> newSet(customCards.begin(), customCards.end());
        if (!customCards.empty() && curSet != newSet) {
            JVal ord = JVal::object();
            ord["type"] = JVal::string("policies");
            JVal arr = JVal::array();
            for (const auto& ck : customCards) arr.a.push_back(JVal::string(ck));
            ord["items"] = std::move(arr);
            ord["priority"] = JVal::integer(2360);
            b.politicsUsed = true;
            b.pushOrder(ord);
        }
    } else if (!b.politicsUsed) {
        // Paid policy swap ONLY if netBenefit is huge or we're in gold crisis
        if (auto it = acts.find("policies"); it != acts.end()) {
            const JVal* bestPol = nullptr;
            double bestVal = 0.0;
            for (const JVal* a : it->second) {
                const JVal& h = a->get("hint");
                double cost = h.num("goldCost", 0.0);
                if (cost > b.remGold) continue;
                double net = h.num("netBenefit", 0.0);
                if ((w.goldCrisis && net > 35.0) || (cost <= w.spendableGold && net > 85.0 + cost * 2.0)) {
                    if (net > bestVal) { bestVal = net; bestPol = a; }
                }
            }
            if (bestPol) {
                b.remGold -= bestPol->get("hint").num("goldCost", 0.0);
                b.politicsUsed = true;
                b.pushAction(*bestPol, 2350);
            }
        }
    }

    // 2B. Tech Research Selection
    if (auto it = acts.find("research"); it != acts.end() && !it->second.empty()) {
        const JVal* bestTech = nullptr;
        double bestSc = -1e9;
        for (const JVal* a : it->second) {
            std::string item = a->str("item");
            const JVal& h = a->get("hint");
            double effCost = std::max(15.0, h.num("effectiveCost", h.num("cost", 100.0)));
            double prog = h.num("progress", 0.0);
            double remain = std::max(5.0, effCost - prog);
            bool boosted = h.flag("boosted");
            double strat = h.num("strategicValue", 0.0);
            double urgent = h.num("urgentValue", 0.0);

            double base = techStrategicPriority(item, w, mem.goal);
            double progFrac = std::clamp(prog / effCost, 0.0, 0.99);
            double sc = (base + strat * 1.1 + urgent * 2.5) * (boosted ? 1.32 : 1.0);
            sc = sc / std::pow(remain / 60.0, 0.48);
            // Strongly respect near-finished techs to avoid research thrashing
            sc += progFrac * 75.0;
            if (item == w.curResearch && progFrac >= 0.25) sc += 25.0;
            if (sc > bestSc) { bestSc = sc; bestTech = a; }
        }
        if (bestTech && bestTech->str("item") != w.curResearch) {
            b.researchUsed = true;
            b.pushAction(*bestTech, 2300);
        }
    }

    // 2C. Civic Selection
    if (auto it = acts.find("civic"); it != acts.end() && !it->second.empty()) {
        const JVal* bestCiv = nullptr;
        double bestSc = -1e9;
        for (const JVal* a : it->second) {
            std::string item = a->str("item");
            const JVal& h = a->get("hint");
            double effCost = std::max(15.0, h.num("effectiveCost", h.num("cost", 100.0)));
            double prog = h.num("progress", 0.0);
            double remain = std::max(5.0, effCost - prog);
            bool boosted = h.flag("boosted");
            double strat = h.num("strategicValue", 0.0);
            double urgent = h.num("urgentValue", 0.0);

            double base = civicStrategicPriority(item, w, mem.goal);
            double progFrac = std::clamp(prog / effCost, 0.0, 0.99);
            double sc = (base + strat * 1.0 + urgent * 2.0) * (boosted ? 1.30 : 1.0);
            sc = sc / std::pow(remain / 60.0, 0.48);
            sc += progFrac * 70.0;
            if (item == w.curCivic && progFrac >= 0.25) sc += 22.0;
            if (sc > bestSc) { bestSc = sc; bestCiv = a; }
        }
        if (bestCiv && bestCiv->str("item") != w.curCivic) {
            b.civicUsed = true;
            b.pushAction(*bestCiv, 2290);
        }
    }
}

// ---------- STAGE 3: Governors, City-States, Espionage & Cyber Warfare ----------
inline void stage3StatecraftAndIntel(const World& w, const ActionMap& acts, BatchState& b,
                                     const PersistentMemory& mem) {
    // 3A. Governor Appointments & Promotions (Civ6 S-tier Pingala / Magnus / Engineer / Warlord!)
    if (b.remGovTitles > 0) {
        struct GovCand { const JVal* a; double score; };
        std::vector<GovCand> cands;
        if (auto it = acts.find("appointGovernor"); it != acts.end()) {
            for (const JVal* a : it->second) {
                std::string g = a->str("governor");
                double sc = a->get("hint").num("utility", 50.0);
                if (g == "gov_agrarian" && static_cast<int>(w.cities.size()) < w.targetCities) sc += 120.0;
                else if (g == "gov_educator") sc += 115.0;
                else if (g == "gov_engineer") sc += 98.0;
                else if (g == "gov_warlord" && (w.warCount > 0 || w.homelandUnderAttack)) sc += 92.0;
                else if (g == "gov_merchant" && (w.goldCrisis || w.cities.size() >= 4)) sc += 82.0;
                else if (g == "gov_diplomat") sc += 72.0;
                cands.push_back({a, sc});
            }
        }
        if (auto it = acts.find("promoteGovernor"); it != acts.end()) {
            for (const JVal* a : it->second) {
                std::string g = a->str("governor");
                std::string p = a->str("promotion");
                double sc = a->get("hint").num("utility", 55.0);
                // S+ promotions!
                if (g == "gov_agrarian" && p == "b" && static_cast<int>(w.cities.size()) < w.targetCities)
                    sc += 165.0;  // Magnus Provision: Settlers cost ZERO pop + +1 pop new cities!
                else if (g == "gov_agrarian" && (p == "a" || p == "aa")) sc += 95.0;
                else if (g == "gov_educator" && (p == "a" || p == "aa" || p == "c")) sc += 140.0;
                else if (g == "gov_engineer" && (p == "b" || p == "bb" || p == "c")) sc += 130.0;
                else if (g == "gov_warlord" && (p == "a" || p == "c")) sc += 85.0;
                else if (g == "gov_diplomat" && p == "b") sc += 92.0;
                else if (g == "gov_merchant" && (p == "a" || p == "b")) sc += 84.0;
                cands.push_back({a, sc});
            }
        }
        std::sort(cands.begin(), cands.end(), [](const GovCand& x, const GovCand& y) {
            return x.score > y.score;
        });
        // Spend 1 governor title per pass (the next pass will re-evaluate newly unlocked promotions/assigns!)
        if (!cands.empty() && b.remGovTitles > 0) {
            --b.remGovTitles;
            b.pushAction(*cands[0].a, 2150);
        }
    }

    // Assign unassigned governors to optimal cities!
    if (auto it = acts.find("assignGovernor"); it != acts.end()) {
        std::unordered_map<std::string, const JVal*> bestForGov;
        std::unordered_map<std::string, double> bestVal;
        std::unordered_set<int> takenCities;
        for (const JVal* a : it->second) {
            std::string g = a->str("governor");
            int cid = a->i32("city", -1);
            const CityInfo* c = w.cityById(cid);
            if (!c) continue;
            double sc = a->get("hint").num("utility", 100.0);
            if (c->loyalty < 65.0 && c->loyaltyChange < 0.0) sc += (70.0 - c->loyalty) * 4.0;
            if (g == "gov_educator") sc += c->sci * 6.0 + c->pop * 5.0 + (c->isCapital ? 25.0 : 0.0);
            else if (g == "gov_engineer") sc += c->prod * 6.5 + (c->buildings.count("spaceport") ? 80.0 : 0.0);
            else if (g == "gov_agrarian") sc += c->prod * 4.0 + c->food * 3.0 + (c->isCapital ? 30.0 : 0.0);
            else if (g == "gov_warlord") sc += c->defenseUrgency * 45.0 + (c->occupation > 0 ? 70.0 : 0.0);
            else if (g == "gov_merchant") sc += c->gold * 4.0 + (c->buildings.count("commercial") ? 35.0 : 0.0);
            if (!bestForGov.count(g) || sc > bestVal[g]) {
                bestForGov[g] = a;
                bestVal[g] = sc;
            }
        }
        for (const auto& kv : bestForGov) {
            int cid = kv.second->i32("city", -1);
            if (takenCities.count(cid)) continue;
            takenCities.insert(cid);
            b.pushAction(*kv.second, 2140);
        }
    }

    // 3B. City-State Suzerain Sniping & Levy
    if (auto it = acts.find("sendCityEnvoy"); it != acts.end() && b.remEnvoys > 0) {
        const JVal* bestEnv = nullptr;
        double bestSc = -1e9;
        for (const JVal* a : it->second) {
            int sid = a->i32("state", -1);
            const CityStateInfo* cs = w.csById(sid);
            double sc = a->get("hint").num("utility", 30.0);
            if (cs) {
                sc += suzerainBonusValue(cs->name, w, mem.goal);
                int needForSuz = std::max(3, cs->maxOtherEnvoys + 1) - cs->myEnvoys;
                if (needForSuz == 1) sc += 85.0;        // Immediate suzerainty snipe!
                else if (needForSuz <= b.remEnvoys && needForSuz > 0) sc += 52.0;
                else if (cs->suzerain == w.myId && cs->myEnvoys >= cs->maxOtherEnvoys + 2) sc -= 55.0;
                // Break war-enemy suzerainty!
                if (cs->suzerain >= 0 && cs->suzerain != w.myId) {
                    const OpponentInfo* owner = w.oppById(cs->suzerain);
                    if (owner && (owner->relation == "war" || owner->id == mem.warTarget)) sc += 65.0;
                }
            }
            if (sc > bestSc) { bestSc = sc; bestEnv = a; }
        }
        if (bestEnv && bestSc > 20.0) {
            --b.remEnvoys;
            b.pushAction(*bestEnv, 2100);
        }
    }

    if (auto it = acts.find("levyCityState"); it != acts.end() && w.warCount > 0 && w.solvent) {
        for (const JVal* a : it->second) {
            double cost = a->get("hint").num("goldCost", 9999.0);
            double util = a->get("hint").num("utility", 0.0);
            if (util > 30.0 && cost <= w.spendableGold && cost <= b.remGold) {
                b.remGold -= cost;
                b.pushAction(*a, 2050);
                break;
            }
        }
    }

    // 3C. Espionage: Recruit, Recall, Mission
    if (auto it = acts.find("recruitSpy"); it != acts.end() && !it->second.empty() && w.solvent) {
        const JVal* a = it->second[0];
        double cost = a->get("hint").num("goldCost", 120.0);
        if (cost <= b.remGold && b.remGold - cost >= w.goldBuffer * 0.6) {
            b.remGold -= cost;
            b.pushAction(*a, 2040);
        }
    }
    if (auto it = acts.find("recallSpy"); it != acts.end()) {
        for (const JVal* a : it->second) {
            int sid = a->i32("spy", -1);
            if (b.usedSpies.count(sid)) continue;
            if (a->get("hint").num("utility", 0.0) >= 120.0) {
                b.usedSpies.insert(sid);
                b.pushAction(*a, 2030);
            }
        }
    }
    if (auto it = acts.find("spyMission"); it != acts.end()) {
        std::unordered_map<int, const JVal*> bestBySpy;
        std::unordered_map<int, double> bestVal;
        for (const JVal* a : it->second) {
            int sid = a->i32("spy", -1);
            if (b.usedSpies.count(sid)) continue;
            std::string miss = a->str("mission");
            double sc = a->get("hint").num("utility", 0.0);
            if (sc < 0.0) continue;
            if (miss == "rocketry") sc += 140.0;
            else if (miss == "counterspy" && w.builtSpaceports > 0) sc += 55.0;
            else if (miss == "technology") sc += 48.0;
            else if (miss == "funds" && w.goldCrisis) sc += 55.0;
            else if (miss == "sources") sc += 28.0;
            if (!bestBySpy.count(sid) || sc > bestVal[sid]) {
                bestBySpy[sid] = a;
                bestVal[sid] = sc;
            }
        }
        for (const auto& kv : bestBySpy) {
            if (bestVal[kv.first] > 10.0) {
                b.usedSpies.insert(kv.first);
                b.pushAction(*kv.second, 2020);
            }
        }
    }

    // 3D. Cyber Warfare — ruthless continuous cyber pressure!
    if (auto it = acts.find("cyberOp"); it != acts.end()) {
        const JVal* bestOp = nullptr;
        double bestSc = 12.0;
        for (const JVal* a : it->second) {
            const JVal& h = a->get("hint");
            double sc = h.num("utility", 0.0);
            std::string op = a->str("op");
            int target = a->i32("player", -1);
            const OpponentInfo* opp = w.oppById(target);
            bool atWarTarget = (opp && opp->relation == "war");
            if (op == "c2jam" && atWarTarget) sc += 75.0;          // -4 enemy CS across entire army!
            else if (op == "gridstrike" && atWarTarget) sc += 65.0; // -50% enemy production!
            else if (op == "sigint" && (atWarTarget || target == mem.warTarget)) sc += 52.0;
            else if (op == "datatheft") sc += 32.0;
            else if (op == "financial" && w.goldCrisis) sc += 45.0;
            else if (op == "firewall" && sc >= 30.0) sc += 40.0;
            if (target == w.topThreatId) sc += 25.0;
            if (sc > bestSc) { bestSc = sc; bestOp = a; }
        }
        if (bestOp) {
            ++b.cyberIssued;
            b.pushAction(*bestOp, 2010);
        }
    }
}

// ---------- STAGE 4: Surgical Nuclear Strikes & Air Superiority ----------
inline void stage4NuclearAndAir(const World& w, const ActionMap& acts, BatchState& b) {
    // 4A. Surgical Nuclear Strikes (zero friendly collateral, devastating war impact)
    if (auto it = acts.find("nuke"); it != acts.end() && (b.remAtomic > 0 || b.remHydrogen > 0)) {
        const JVal* bestNuke = nullptr;
        double bestSc = 95.0;
        for (const JVal* a : it->second) {
            std::string dev = a->str("item", "atomicbomb");
            bool isH = (dev == "hydrogenbomb");
            if (isH ? b.remHydrogen <= 0 : b.remAtomic <= 0) continue;
            if (a->has("unit") && b.usedUnits.count(a->i32("unit", -1))) continue;
            if (a->has("city") && b.usedCitiesNuke.count(a->i32("city", -1))) continue;

            int tTile = a->i32("tile", -1);
            int radius = isH ? 3 : 2;
            // Strict friendly-fire veto!
            bool hitsFriendly = false;
            for (const auto& c : w.cities) {
                if (w.hexDist(tTile, c.tile) <= radius) { hitsFriendly = true; break; }
            }
            if (!hitsFriendly) {
                for (const auto& u : w.units) {
                    if (u.domain != "air" && w.hexDist(tTile, u.tile) <= radius) {
                        hitsFriendly = true;
                        break;
                    }
                }
            }
            if (hitsFriendly) continue;

            double sc = 0.0;
            for (const auto& ec : w.enemyCities) {
                if (w.hexDist(tTile, ec.tile) <= radius) {
                    const OpponentInfo* opp = w.oppById(ec.owner);
                    if (opp && opp->relation == "war") {
                        sc += 80.0 + ec.pop * 7.0 + (ec.isCapital ? 90.0 : 0.0) + (ec.walls > 0 ? 40.0 : 0.0);
                    }
                }
            }
            for (const auto& e : w.enemies) {
                if (w.hexDist(tTile, e.tile) <= radius && !e.civilian) {
                    const OpponentInfo* opp = w.oppById(e.owner);
                    if (opp && opp->relation == "war") sc += 25.0 + e.strength * 0.4;
                }
            }
            if (sc > bestSc) { bestSc = sc; bestNuke = a; }
        }
        if (bestNuke) {
            std::string dev = bestNuke->str("item", "atomicbomb");
            if (dev == "hydrogenbomb") --b.remHydrogen;
            else --b.remAtomic;
            if (bestNuke->has("unit")) b.markUnitUsed(w, bestNuke->i32("unit", -1));
            if (bestNuke->has("city")) b.usedCitiesNuke.insert(bestNuke->i32("city", -1));
            b.pushAction(*bestNuke, 2950);
        }
    }

    // 4B. Air Patrol (1 fighter over threatened capital/frontline when enemy has air)
    if (auto it = acts.find("patrol"); it != acts.end()) {
        int patrolsIssued = 0;
        for (const JVal* a : it->second) {
            if (patrolsIssued >= 1) break;
            int uid = a->i32("unit", -1);
            if (b.usedUnits.count(uid)) continue;
            const JVal& h = a->get("hint");
            if (h.flag("airThreat") && !h.flag("currentlyPatrolling") && h.flag("capital")) {
                b.markUnitUsed(w, uid);
                b.pushAction(*a, 2400);
                ++patrolsIssued;
            }
        }
    }
}

// ---------- STAGE 5: COMBINATORIAL FOCUS-FIRE & SIEGE COMBAT SOLVER ----------
inline double enemyThreatWeight(const World& w, const EnemyUnitInfo& e) {
    double v = 30.0 + e.strength * 1.15 + e.ranged * 1.35;
    if (e.siege) v += 55.0;          // Kill enemy siege IMMEDIATELY!
    if (e.domain == "air") v += 60.0;
    if (e.ranged > 0.0) v += 28.0;   // Ranged deals free damage every turn
    if (e.civilian) v += (e.type == "settler" ? 130.0 : 55.0);
    // Proximity to our cities!
    int minDist = 99;
    for (const auto& c : w.cities) {
        minDist = std::min(minDist, w.hexDist(e.tile, c.tile));
    }
    if (minDist <= 2) v += 65.0;
    else if (minDist <= 4) v += 32.0;
    // Standing on a barbarian camp
    if (const TileInfo* t = w.tileAt(e.tile)) {
        if (t->camp) v += 35.0;
    }
    return v;
}

inline void stage5FocusFireCombat(const World& w, const ActionMap& acts, BatchState& b) {
    struct Shot {
        const JVal* action = nullptr;
        bool isCityFire = false;
        int actorId = -1;
        bool isCityTarget = false;
        int targetId = -1;
        bool ranged = false;
        bool siege = false;
        bool captureNow = false;
        bool civilianCapture = false;
        bool consumable = false;
        double expDmg = 0.0;
        double retal = 0.0;
        double wallMult = 0.0;
        double cityMult = 1.0;
        double walls = 0.0;
        double incoming = 0.0;
        double actorHp = 100.0;
        int dist = 1;
    };

    std::vector<Shot> allShots;
    if (auto it = acts.find("cityAttack"); it != acts.end()) {
        for (const JVal* a : it->second) {
            int cid = a->i32("city", -1);
            if (b.usedCitiesFire.count(cid)) continue;
            Shot s;
            s.action = a;
            s.isCityFire = true;
            s.actorId = cid;
            s.isCityTarget = false;
            s.targetId = a->i32("targetUnit", -1);
            s.ranged = true;
            s.expDmg = a->get("hint").num("expectedDamage", 25.0);
            s.retal = 0.0;
            allShots.push_back(s);
        }
    }
    if (auto it = acts.find("attack"); it != acts.end()) {
        for (const JVal* a : it->second) {
            int uid = a->i32("unit", -1);
            if (b.usedUnits.count(uid)) continue;
            // Never trigger surprise war accidentally from a random attack unless already at war
            if (a->has("declareAgainst") && !a->get("declareAgainst").isNull()) continue;
            const UnitInfo* u = w.unitById(uid);
            const JVal& h = a->get("hint");
            Shot s;
            s.action = a;
            s.isCityFire = false;
            s.actorId = uid;
            s.isCityTarget = a->has("targetCity") && !a->get("targetCity").isNull();
            s.targetId = s.isCityTarget ? a->i32("targetCity", -1) : a->i32("targetUnit", -1);
            s.ranged = h.flag("ranged", u ? u->ranged : false);
            s.siege = h.flag("siege", u ? u->siege : false);
            s.captureNow = h.flag("captureNow");
            s.civilianCapture = h.flag("civilianCapture");
            s.consumable = h.flag("consumable");
            s.expDmg = h.num("expectedDamage", 20.0);
            s.retal = s.ranged ? 0.0 : h.num("retaliation", 0.0);
            s.wallMult = h.num("wallMultiplier", 0.0);
            s.cityMult = h.num("cityDamageMultiplier", 1.0);
            s.walls = h.num("walls", 0.0);
            s.incoming = h.num("incomingDamage", 0.0);
            s.actorHp = u ? u->hp : 100.0;
            s.dist = a->i32("distance", 1);
            allShots.push_back(s);
        }
    }
    if (auto it = acts.find("attackCityState"); it != acts.end()) {
        for (const JVal* a : it->second) {
            int uid = a->i32("unit", -1);
            if (b.usedUnits.count(uid)) continue;
            int sid = a->i32("state", -1);
            const CityStateInfo* cs = w.csById(sid);
            if (!cs || !cs->atWar) continue;
            const UnitInfo* u = w.unitById(uid);
            const JVal& h = a->get("hint");
            Shot s;
            s.action = a;
            s.isCityFire = false;
            s.actorId = uid;
            s.isCityTarget = true;
            s.targetId = -1000 - sid;
            s.ranged = h.flag("ranged", u ? u->ranged : false);
            s.siege = h.flag("siege", u ? u->siege : false);
            s.captureNow = h.flag("captureNow");
            s.expDmg = h.num("expectedDamage", 20.0);
            s.retal = s.ranged ? 0.0 : h.num("retaliation", 0.0);
            s.wallMult = h.num("wallMultiplier", 0.5);
            s.cityMult = h.num("cityDamageMultiplier", 1.0);
            s.walls = h.num("walls", 0.0);
            s.incoming = h.num("incomingDamage", 0.0);
            s.actorHp = u ? u->hp : 100.0;
            allShots.push_back(s);
        }
    }

    auto actorReady = [&](const Shot& s) {
        return s.isCityFire ? !b.usedCitiesFire.count(s.actorId) : !b.usedUnits.count(s.actorId);
    };
    auto consumeActor = [&](const Shot& s, int prio) {
        if (s.isCityFire) b.usedCitiesFire.insert(s.actorId);
        else b.markUnitUsed(w, s.actorId);
        b.pushAction(*s.action, prio);
    };

    // PASS 5A: IMMEDIATE CITY CAPTURES (Highest tactical priority!)
    for (const auto& s : allShots) {
        if (!actorReady(s) || !s.isCityTarget || !s.captureNow) continue;
        if (b.newlyClaimedEnemyCities.count(s.targetId)) continue;
        b.newlyClaimedEnemyCities.insert(s.targetId);
        b.remCityHp[s.targetId] = 0.0;
        b.remCityWalls[s.targetId] = 0.0;
        consumeActor(s, 2920);
    }

    // PASS 5B: FREE CIVILIAN CAPTURES (Settler / Builder snipes!)
    for (const auto& s : allShots) {
        if (!actorReady(s) || s.isCityTarget || !s.civilianCapture) continue;
        if (b.remEnemyHp.count(s.targetId) && b.remEnemyHp[s.targetId] <= 0.0) continue;
        const EnemyUnitInfo* e = w.enemyById(s.targetId);
        bool isSettler = (e && e->type == "settler");
        if (isSettler || s.incoming < s.actorHp * 0.85) {
            b.remEnemyHp[s.targetId] = 0.0;
            consumeActor(s, 2860);
        }
    }

    // PASS 5C: COMBINATORIAL GUARANTEED-KILL ALLOCATION ON ENEMY UNITS
    // Group unit-targeted shots by targetId and solve minimum-overkill kill bundles!
    std::unordered_map<int, std::vector<size_t>> shotsByEnemy;
    for (size_t i = 0; i < allShots.size(); ++i) {
        if (!allShots[i].isCityTarget && !allShots[i].civilianCapture) {
            shotsByEnemy[allShots[i].targetId].push_back(i);
        }
    }

    // Rank targets by strategic threat
    std::vector<std::pair<double, int>> rankedTargets;
    for (const auto& kv : shotsByEnemy) {
        int eid = kv.first;
        double hp = b.remEnemyHp.count(eid) ? b.remEnemyHp[eid] : 100.0;
        if (hp <= 0.0) continue;
        const EnemyUnitInfo* e = w.enemyById(eid);
        double weight = e ? enemyThreatWeight(w, *e) : 50.0;
        // Slightly prefer finishing already-wounded enemies (highest DPS removed per shot!)
        weight += (100.0 - hp) * 0.45;
        rankedTargets.push_back({weight, eid});
    }
    std::sort(rankedTargets.begin(), rankedTargets.end(),
              [](const auto& x, const auto& y) { return x.first > y.first; });

    for (const auto& [weight, eid] : rankedTargets) {
        double remHp = b.remEnemyHp.count(eid) ? b.remEnemyHp[eid] : 100.0;
        if (remHp <= 0.0) continue;

        // Collect safe, ready attackers for this enemy
        std::vector<size_t> pool;
        for (size_t idx : shotsByEnemy[eid]) {
            const Shot& s = allShots[idx];
            if (!actorReady(s)) continue;
            // Don't burn a consumable swarm drone on a tiny scout/warrior
            if (s.consumable && weight < 80.0) continue;
            // Keep melee survival discipline unless killing a high-priority threat
            if (!s.ranged && s.actorHp - s.retal < (weight >= 110.0 ? 8.0 : 20.0)) continue;
            if (!s.ranged && s.incoming >= s.actorHp * 0.95 && weight < 120.0) continue;
            pool.push_back(idx);
        }
        if (pool.empty()) continue;

        // Optimal execution order: City Fire -> Non-Siege Ranged/Air -> Siege -> Low-Retal Melee!
        auto orderKey = [](const Shot& s) -> double {
            if (s.isCityFire) return 0.0 - s.expDmg * 0.01;
            if (s.ranged && !s.siege) return 10.0 - s.expDmg * 0.01;
            if (s.ranged && s.siege) return 20.0 - s.expDmg * 0.01;
            return 40.0 + s.retal - s.expDmg * 0.15;
        };
        std::sort(pool.begin(), pool.end(), [&](size_t ia, size_t ib) {
            return orderKey(allShots[ia]) < orderKey(allShots[ib]);
        });

        // Check if this pool can guarantee a kill (using 0.88 conservative RNG safety factor!)
        double totalSafeDmg = 0.0;
        std::vector<size_t> bundle;
        for (size_t idx : pool) {
            bundle.push_back(idx);
            totalSafeDmg += allShots[idx].expDmg * 0.88;
            if (totalSafeDmg >= remHp) break;
        }
        if (totalSafeDmg >= remHp) {
            // Execute the entire coordinated kill bundle in optimal order (ranged first, melee finisher last!)
            for (size_t k = 0; k < bundle.size(); ++k) {
                const Shot& s = allShots[bundle[k]];
                int prio = 2780 - static_cast<int>(k) * 15;
                consumeActor(s, prio);
                remHp -= s.expDmg * 0.90;
            }
            b.remEnemyHp[eid] = std::max(0.0, remHp);
        }
    }

    // PASS 5D: COORDINATED CITY SIEGE BOMBARDMENT (Walls -> City HP -> Capture!)
    std::unordered_map<int, std::vector<size_t>> shotsByCity;
    for (size_t i = 0; i < allShots.size(); ++i) {
        if (allShots[i].isCityTarget && actorReady(allShots[i]) &&
            !b.newlyClaimedEnemyCities.count(allShots[i].targetId)) {
            shotsByCity[allShots[i].targetId].push_back(i);
        }
    }
    // Sort enemy cities closest to falling first
    std::vector<std::pair<double, int>> siegeOrder;
    for (const auto& kv : shotsByCity) {
        int cid = kv.first;
        double totalHp = (b.remCityWalls.count(cid) ? b.remCityWalls[cid] : 0.0) +
                         (b.remCityHp.count(cid) ? b.remCityHp[cid] : 200.0);
        const EnemyCityInfo* ec = w.enemyCityById(cid);
        double prio = (ec && ec->isCapital ? -120.0 : 0.0) + totalHp;
        siegeOrder.push_back({prio, cid});
    }
    std::sort(siegeOrder.begin(), siegeOrder.end());

    for (const auto& [_, cid] : siegeOrder) {
        auto& list = shotsByCity[cid];
        // Fire Siege/Bombers FIRST against walls, then Ranged, then Wall-Specialty/Melee!
        std::sort(list.begin(), list.end(), [&](size_t ia, size_t ib) {
            const Shot& a = allShots[ia];
            const Shot& c = allShots[ib];
            auto tier = [](const Shot& s) {
                if (s.siege && s.ranged) return 0;
                if (s.ranged) return 1;
                if (s.wallMult >= 0.45) return 2;
                return 3;
            };
            if (tier(a) != tier(c)) return tier(a) < tier(c);
            return a.expDmg > c.expDmg;
        });

        for (size_t idx : list) {
            const Shot& s = allShots[idx];
            if (!actorReady(s)) continue;
            double curWalls = b.remCityWalls.count(cid) ? b.remCityWalls[cid] : s.walls;
            double curHp = b.remCityHp.count(cid) ? b.remCityHp[cid] : 200.0;
            if (curHp <= 0.0 && s.ranged) continue;  // Leave 0-HP city for melee capture!

            if (curWalls > 5.0) {
                // Only hit healthy walls with siege, bombers, ram/tower infantry, or zero-retal ranged
                if (!s.ranged && s.wallMult < 0.35 && s.retal >= s.expDmg * 0.65) continue;
                if (!s.ranged && s.actorHp - s.retal < 28.0) continue;
                if (s.ranged && !s.siege && s.expDmg < 4.0) continue;  // Don't tickle walls for 1 dmg if units exist
                double wDmg = s.siege ? s.expDmg * 0.90 : s.expDmg * std::max(0.15, s.wallMult);
                b.remCityWalls[cid] = std::max(0.0, curWalls - wDmg);
                if (s.wallMult > 0.0 || !s.ranged) {
                    b.remCityHp[cid] = std::max(0.0, curHp - s.expDmg * s.cityMult * 0.6);
                }
                consumeActor(s, s.siege ? 2680 : 2580);
            } else {
                // Walls are DOWN! Hammer the city and capture it!
                if (!s.ranged && s.actorHp - s.retal < (curHp <= s.expDmg ? 5.0 : 24.0)) continue;
                double cDmg = s.expDmg * std::max(0.5, s.cityMult);
                b.remCityHp[cid] = std::max(0.0, curHp - cDmg);
                bool lethalCity = (!s.ranged && curHp <= cDmg * 0.92);
                if (lethalCity) b.newlyClaimedEnemyCities.insert(cid);
                consumeActor(s, lethalCity ? 2890 : (s.ranged ? 2620 : 2520));
            }
        }
    }

    // PASS 5E: REMAINING FREE RANGED / CITY SHOTS & FAVORABLE MELEE TRADES
    struct RemCand { size_t idx; double score; };
    std::vector<RemCand> rem;
    for (size_t i = 0; i < allShots.size(); ++i) {
        const Shot& s = allShots[i];
        if (!actorReady(s) || s.isCityTarget) continue;
        double eHp = b.remEnemyHp.count(s.targetId) ? b.remEnemyHp[s.targetId] : 100.0;
        if (eHp <= 0.0) continue;
        if (s.consumable && eHp > s.expDmg * 1.1) continue;
        const EnemyUnitInfo* e = w.enemyById(s.targetId);
        double tw = e ? enemyThreatWeight(w, *e) : 45.0;

        if (s.ranged) {
            // Free ranged / city harassment — always fire!
            double sc = tw + s.expDmg * 1.4 - (s.siege ? 15.0 : 0.0);
            rem.push_back({i, sc});
        } else {
            // Disciplined melee trade: only engage if profitable & survivable!
            bool survives = (s.actorHp - s.retal >= 24.0) && (s.incoming < s.actorHp * 0.82);
            bool goodTrade = (s.expDmg >= s.retal * 1.15) || (eHp <= s.expDmg * 0.95);
            bool urgentDefense = (tw >= 115.0 && s.actorHp - s.retal >= 14.0);
            if ((survives && goodTrade) || urgentDefense) {
                double sc = tw + (s.expDmg - s.retal) * 1.6;
                rem.push_back({i, sc});
            }
        }
    }
    std::sort(rem.begin(), rem.end(), [](const RemCand& x, const RemCand& y) { return x.score > y.score; });
    for (const auto& rc : rem) {
        const Shot& s = allShots[rc.idx];
        if (!actorReady(s)) continue;
        double eHp = b.remEnemyHp.count(s.targetId) ? b.remEnemyHp[s.targetId] : 100.0;
        if (eHp <= 0.0) continue;
        b.remEnemyHp[s.targetId] = std::max(0.0, eHp - s.expDmg * 0.88);
        consumeActor(s, s.ranged ? 2480 : 2380);
    }
}

// ---------- STAGE 6: Force Multipliers (Plunder, Corps/Army Merge, Upgrades, Veterans, Medics, Pillage) ----------
inline void stage6ForceMultipliers(const World& w, const ActionMap& acts, BatchState& b) {
    // 6A. Plunder enemy trade routes (instant huge gold!)
    if (auto it = acts.find("plunderTrade"); it != acts.end()) {
        for (const JVal* a : it->second) {
            int uid = a->i32("unit", -1);
            if (b.usedUnits.count(uid)) continue;
            b.markUnitUsed(w, uid);
            b.pushAction(*a, 2280);
        }
    }

    // 6B. Merge Corps (+10 CS!) & Armies (+17 CS!) — HUGE Civ6 power multiplier + 50% upkeep cut!
    if (auto it = acts.find("mergeCorps"); it != acts.end()) {
        int remainingCombat = w.myCombat;
        int minLineSize = std::max(4, static_cast<int>(w.cities.size()) + 1);
        struct MergeCand { const JVal* a; double sc; };
        std::vector<MergeCand> mc;
        for (const JVal* a : it->second) {
            int u1 = a->i32("unit", -1);
            int u2 = a->i32("targetUnit", -1);
            if (b.usedUnits.count(u1) || b.usedUnits.count(u2)) continue;
            const UnitInfo* a1 = w.unitById(u1);
            const UnitInfo* a2 = w.unitById(u2);
            if (!a1 || !a2) continue;
            double sc = a->get("hint").num("utility", 80.0);
            if (a->get("hint").str("nextFormation") == "army") sc += 45.0;
            // Merging a wounded unit with a healthy unit gives huge instant HP recovery!
            if (std::min(a1->hp, a2->hp) < 65.0) sc += 35.0;
            if (w.goldCrisis) sc += 50.0;  // Halves upkeep immediately!
            mc.push_back({a, sc});
        }
        std::sort(mc.begin(), mc.end(), [](const MergeCand& x, const MergeCand& y) { return x.sc > y.sc; });
        for (const auto& m : mc) {
            if (remainingCombat <= minLineSize) break;
            int u1 = m.a->i32("unit", -1);
            int u2 = m.a->i32("targetUnit", -1);
            if (b.usedUnits.count(u1) || b.usedUnits.count(u2)) continue;
            b.markUnitUsed(w, u1);
            b.markUnitUsed(w, u2);
            --remainingCombat;
            b.pushAction(*m.a, 2220);
        }
    }

    // 6C. Gold Unit Upgrades (THE classic Civ6 Deity timing-attack superpower!)
    if (auto it = acts.find("upgrade"); it != acts.end()) {
        struct UpgCand { const JVal* a; double sc; double cost; };
        std::vector<UpgCand> cands;
        for (const JVal* a : it->second) {
            int uid = a->i32("unit", -1);
            if (b.usedUnits.count(uid)) continue;
            const JVal& h = a->get("hint");
            double cost = h.num("goldCost", 9999.0);
            if (cost > b.remGold || !b.hasStockFor(h)) continue;
            if (h.flag("danger") && h.num("currentIncomingDamage") > 30.0) continue;
            double gain = h.num("strengthGain", 0.0);
            double upDelta = h.num("upkeepDelta", 0.0);
            // Don't starve strategic stock maintenance
            std::string sres = h.str("stockResource");
            if (!sres.empty() && h.num("stockUpkeep", 0.0) > 0.0) {
                double inc = w.stockIncome.count(sres) ? w.stockIncome.at(sres) : 0.0;
                double up = w.stockUpkeep.count(sres) ? w.stockUpkeep.at(sres) : 0.0;
                if (up + 1.0 > inc && b.remStock[sres] < 20.0) continue;
            }
            if (w.goldCrisis && upDelta > 1.0 && !h.flag("defenseDuty")) continue;
            double sc = (gain * 8.0 + h.num("healingGain") * 1.2) / std::max(40.0, cost) * 100.0;
            if (h.flag("defenseDuty") || w.warCount > 0 || w.homelandUnderAttack) sc += 30.0;
            cands.push_back({a, sc, cost});
        }
        std::sort(cands.begin(), cands.end(), [](const UpgCand& x, const UpgCand& y) { return x.sc > y.sc; });
        double floor = (w.warCount > 0 || w.homelandUnderAttack) ? w.goldBuffer * 0.45 : w.goldBuffer * 0.75;
        for (const auto& c : cands) {
            int uid = c.a->i32("unit", -1);
            if (b.usedUnits.count(uid)) continue;
            const JVal& h = c.a->get("hint");
            if (c.cost > b.remGold || (b.remGold - c.cost < floor && !h.flag("defenseDuty"))) continue;
            if (!b.hasStockFor(h)) continue;
            b.remGold -= c.cost;
            b.commitStock(h);
            b.markUnitUsed(w, uid);
            b.pushAction(*c.a, 2180);
        }
    }

    // 6D. Veteran Promotions (class-optimal Civ6 trait picks!)
    if (auto it = acts.find("trainVeteran"); it != acts.end()) {
        std::unordered_map<int, const JVal*> bestPromo;
        std::unordered_map<int, double> bestVal;
        for (const JVal* a : it->second) {
            int uid = a->i32("unit", -1);
            if (b.usedUnits.count(uid)) continue;
            const JVal& h = a->get("hint");
            if (h.flag("danger")) continue;
            std::string tr = a->str("item");
            double hp = h.num("health", 100.0);
            double sc = 35.0;
            if (tr == "battlecry") sc = 85.0;
            else if (tr == "volley") sc = 90.0;
            else if (tr == "shells") sc = 92.0;
            else if (tr == "expert_crew") sc = 88.0;
            else if (tr == "incendiary") sc = 84.0;
            else if (tr == "tortoise") sc = 78.0;
            else if (tr == "caparison") sc = 82.0;
            else if (tr == "bombardment_sea") sc = 86.0;
            else if (tr == "strafing" || tr == "dogfight") sc = 86.0;
            else if (tr == "ambush") sc = 84.0;
            else if (tr == "assault") sc = 76.0;
            else if (tr == "medicine") sc = (hp < 65.0) ? 95.0 : 52.0;
            else if (tr == "bastion") sc = 65.0;
            else if (tr == "terrain") sc = 60.0;
            if (!bestPromo.count(uid) || sc > bestVal[uid]) {
                bestPromo[uid] = a;
                bestVal[uid] = sc;
            }
        }
        for (const auto& kv : bestPromo) {
            b.markUnitUsed(w, kv.first);
            b.pushAction(*kv.second, 1980);
        }
    }

    // 6E. Field Medic Healing
    if (auto it = acts.find("heal"); it != acts.end()) {
        std::unordered_map<int, const JVal*> bestHeal;
        std::unordered_map<int, double> bestVal;
        for (const JVal* a : it->second) {
            int uid = a->i32("unit", -1);
            if (b.usedUnits.count(uid)) continue;
            int pid = a->i32("targetUnit", -1);
            const UnitInfo* pat = w.unitById(pid);
            double sc = pat ? ((pat->maxHp - pat->hp) + pat->strength * 0.8) : 30.0;
            if (!bestHeal.count(uid) || sc > bestVal[uid]) {
                bestHeal[uid] = a;
                bestVal[uid] = sc;
            }
        }
        for (const auto& kv : bestHeal) {
            b.markUnitUsed(w, kv.first);
            b.pushAction(*kv.second, 2080);
        }
    }

    // 6F. Pillage Enemy Improvements/Districts (huge loot + free healing + economic crippling!)
    if (auto it = acts.find("pillage"); it != acts.end()) {
        for (const JVal* a : it->second) {
            int uid = a->i32("unit", -1);
            if (b.usedUnits.count(uid)) continue;
            const UnitInfo* u = w.unitById(uid);
            double util = a->get("hint").num("utility", 40.0);
            if (util > 0.0 || (u && u->hp < 75.0)) {
                b.markUnitUsed(w, uid);
                b.pushAction(*a, 1960);
            }
        }
    }
}

// ---------- STAGE 7: Settlers, Builders, Engineers, Religious & Specialist Civilians ----------
inline void stage7CivilianOperations(const World& w, const ActionMap& acts, BatchState& b) {
    // 7A. Settler Founding — fast Turn-1 settle + strong expansion sites!
    if (auto it = acts.find("found"); it != acts.end()) {
        // Also inspect move actions to see if a much better tile is 1 step away
        std::unordered_map<int, double> bestAdjacentSettle;
        if (auto mit = acts.find("move"); mit != acts.end()) {
            for (const JVal* ma : mit->second) {
                int uid = ma->i32("unit", -1);
                const UnitInfo* u = w.unitById(uid);
                if (!u || u->baseItem != "settler") continue;
                const JVal& mh = ma->get("hint");
                if (mh.num("danger") > 0.0 || mh.num("rangedThreat") > 0.0) continue;
                double sv = mh.num("settlement", -100.0);
                if (sv > bestAdjacentSettle[uid]) bestAdjacentSettle[uid] = sv;
            }
        }
        for (const JVal* a : it->second) {
            int uid = a->i32("unit", -1);
            if (b.usedUnits.count(uid)) continue;
            const JVal& h = a->get("hint");
            double val = h.num("settlement", 0.0);
            bool isFirst = h.flag("first") || w.cities.empty();
            double adjBest = bestAdjacentSettle.count(uid) ? bestAdjacentSettle[uid] : -100.0;
            bool shouldFound = false;
            if (isFirst) {
                // First city: settle immediately unless a massively superior (+14) spot is 1 step away!
                shouldFound = (val >= 10.0 && adjBest < val + 14.0) || (w.turn >= 3);
            } else {
                shouldFound = (val >= 20.0 && adjBest < val + 9.0) || (val >= 12.0 && adjBest <= val + 3.0);
            }
            if (shouldFound) {
                b.markUnitUsed(w, uid, false);
                b.pushAction(*a, 2420);
            }
        }
    }

    // 7B. Builder Repairs (always fix pillaged tiles!)
    std::unordered_set<int> usedBuildTiles;
    if (auto it = acts.find("repair"); it != acts.end()) {
        for (const JVal* a : it->second) {
            int uid = a->i32("unit", -1);
            if (b.usedUnits.count(uid)) continue;
            const UnitInfo* u = w.unitById(uid);
            if (u && usedBuildTiles.count(u->tile)) continue;
            if (u) usedBuildTiles.insert(u->tile);
            b.markUnitUsed(w, uid);
            b.pushAction(*a, 1850);
        }
    }

    // 7C. Builder Improvements, Strategic Chops & Harvests
    std::unordered_map<int, const JVal*> bestBuilderAct;
    std::unordered_map<int, double> bestBuilderSc;

    if (auto it = acts.find("improve"); it != acts.end()) {
        for (const JVal* a : it->second) {
            int uid = a->i32("unit", -1);
            if (b.usedUnits.count(uid)) continue;
            const JVal& h = a->get("hint");
            double sc = 70.0 + h.num("utility", 0.0);
            if (h.flag("strategicResource")) sc += 105.0;
            else if (h.flag("resource")) sc += 65.0;
            std::string item = a->str("item");
            // Production improvements (Mines / Lumbermills / Quarries) compound for the entire game!
            if (item == "mine") sc += 52.0;
            else if (item == "lumbermill") sc += 44.0;
            else if (item == "quarry") sc += 40.0;
            else if (item == "pasture" || item == "plantation" || item == "camp") sc += 26.0;
            else if (item == "farm") {
                const CityInfo* nearC = w.cityById(h.i32("city", -1));
                sc += (nearC && (nearC->netFood < 3.0 || nearC->pop < 4)) ? 26.0 : 8.0;
            }
            if (!bestBuilderAct.count(uid) || sc > bestBuilderSc[uid]) {
                bestBuilderAct[uid] = a;
                bestBuilderSc[uid] = sc;
            }
        }
    }
    if (auto it = acts.find("chop"); it != acts.end()) {
        for (const JVal* a : it->second) {
            int uid = a->i32("unit", -1);
            if (b.usedUnits.count(uid)) continue;
            const JVal& h = a->get("hint");
            int cid = h.i32("city", -1);
            const CityInfo* c = w.cityById(cid);
            double prod = h.num("production", 15.0);
            bool rushingCritical = c && (c->defenseUrgency > 0 ||
                                         c->prodBase == "spaceport" ||
                                         c->prodItem == "satellite" || c->prodItem == "moon" ||
                                         c->prodItem == "mars_colony" || c->prodItem == "exoplanet" ||
                                         wonderBaseValue(c->prodItem) >= 98.0);
            double sc = 0.0;
            if (h.flag("strategicResource")) sc = 165.0;
            else if (rushingCritical) sc = 100.0 + prod * 1.4;
            // Do NOT blindly chop permanent +1/+2 prod forests in peacetime!
            if (sc > 80.0 && (!bestBuilderAct.count(uid) || sc > bestBuilderSc[uid])) {
                bestBuilderAct[uid] = a;
                bestBuilderSc[uid] = sc;
            }
        }
    }
    if (auto it = acts.find("harvestResource"); it != acts.end()) {
        for (const JVal* a : it->second) {
            int uid = a->i32("unit", -1);
            if (b.usedUnits.count(uid)) continue;
            const JVal& h = a->get("hint");
            int cid = a->i32("city", -1);
            const CityInfo* c = w.cityById(cid);
            if (h.str("yield") == "production" && c && c->defenseUrgency > 0) {
                double sc = 105.0 + h.num("amount", 0.0);
                if (!bestBuilderAct.count(uid) || sc > bestBuilderSc[uid]) {
                    bestBuilderAct[uid] = a;
                    bestBuilderSc[uid] = sc;
                }
            }
        }
    }
    for (const auto& kv : bestBuilderAct) {
        const UnitInfo* u = w.unitById(kv.first);
        if (u && usedBuildTiles.count(u->tile)) continue;
        if (u) usedBuildTiles.insert(u->tile);
        b.markUnitUsed(w, kv.first);
        b.pushAction(*kv.second, 1820);
    }

    // 7D. Military Engineer Infrastructure (Railroad -> Tunnel -> Depot -> Fort -> Road!)
    for (const char* ftype : {"buildRailroad", "buildTunnel", "buildDepot", "buildFort", "buildRoad"}) {
        if (auto it = acts.find(ftype); it != acts.end()) {
            for (const JVal* a : it->second) {
                int uid = a->i32("unit", -1);
                if (b.usedUnits.count(uid)) continue;
                const UnitInfo* u = w.unitById(uid);
                int tileId = a->i32("tile", u ? u->tile : -1);
                if (tileId >= 0 && usedBuildTiles.count(tileId)) continue;
                const JVal& h = a->get("hint");
                if (!b.hasStockFor(h)) continue;
                // Skip buildFort on tiles that already have a district/improvement or low tactical utility
                if (std::strcmp(ftype, "buildFort") == 0) {
                    auto tit = w.tileIdx.find(tileId);
                    if (tit != w.tileIdx.end()) {
                        const TileInfo& ti = w.tiles[tit->second];
                        if (!ti.improvement.empty() || !ti.districtItem.empty()) continue;
                    }
                    if (h.num("utility", 0.0) < 40.0) continue;
                }
                double util = h.num("utility", 50.0);
                if (util >= 25.0) {
                    if (tileId >= 0) usedBuildTiles.insert(tileId);
                    b.commitStock(h);
                    b.markUnitUsed(w, uid);
                    b.pushAction(*a, 1720);
                }
            }
        }
    }

    // 7E. Religious & Cultural Specialist Missions
    for (const char* mtype : {"theologicalDuel", "spread", "religiousHeal", "excavate", "establishPark", "concert"}) {
        if (auto it = acts.find(mtype); it != acts.end()) {
            std::unordered_map<int, const JVal*> bestByU;
            std::unordered_map<int, double> bestV;
            for (const JVal* a : it->second) {
                int uid = a->i32("unit", -1);
                if (b.usedUnits.count(uid)) continue;
                double sc = a->get("hint").num("utility", 50.0);
                if (std::strcmp(mtype, "theologicalDuel") == 0) {
                    double ed = a->get("hint").num("expectedDamage", 25.0);
                    double rt = a->get("hint").num("retaliation", 20.0);
                    if (ed < rt * 1.1) continue;
                    sc = 60.0 + ed - rt;
                }
                if (sc > 5.0 && (!bestByU.count(uid) || sc > bestV[uid])) {
                    bestByU[uid] = a;
                    bestV[uid] = sc;
                }
            }
            for (const auto& kv : bestByU) {
                b.markUnitUsed(w, kv.first);
                b.pushAction(*kv.second, 1700);
            }
        }
    }
}

// ---------- STAGE 8: Trade Route Network Optimization ----------
inline void stage8TradeRoutes(const World& w, const ActionMap& acts, BatchState& b,
                              const PersistentMemory& mem) {
    auto it = acts.find("trade");
    if (it == acts.end()) return;

    struct TradeCand { const JVal* a; double sc; };
    std::vector<TradeCand> cands;
    for (const JVal* a : it->second) {
        if (a->has("unit") && b.usedUnits.count(a->i32("unit", -1))) continue;
        int fromC = a->i32("city", -1);
        int toC = a->i32("targetCity", -1);
        const CityInfo* fc = w.cityById(fromC);
        const JVal& h = a->get("hint");
        bool foreign = h.flag("foreign");

        double sc = h.num("gold") * (w.goldCrisis ? 4.5 : 2.1) +
                    h.num("production") * 4.2 +
                    h.num("food") * (fc && fc->pop <= 4 ? 4.2 : 2.6) +
                    h.num("science") * 4.8 +
                    h.num("culture") * 3.8 +
                    h.num("faith") * 1.8 +
                    h.num("railGold") * 1.5;
        if (foreign) sc += 12.0;  // Trading posts + diplomacy + tourism
        // Penalize sending traders to our imminent war target
        if (foreign && mem.warTarget >= 0) {
            const EnemyCityInfo* ec = w.enemyCityById(toC);
            if (ec && ec->owner == mem.warTarget) sc -= 80.0;
        }
        cands.push_back({a, sc});
    }
    std::sort(cands.begin(), cands.end(), [](const TradeCand& x, const TradeCand& y) { return x.sc > y.sc; });

    int slotsLeft = std::max(0, w.tradeCap - w.activeTradeRoutes);
    for (const auto& tc : cands) {
        if (slotsLeft <= 0 && !tc.a->has("unit")) break;
        int uid = tc.a->has("unit") ? tc.a->i32("unit", -1) : -1;
        if (uid >= 0 && b.usedUnits.count(uid)) continue;
        std::string pairKey = std::to_string(tc.a->i32("city", -1)) + ":" +
                              std::to_string(tc.a->i32("targetCity", -1));
        if (b.usedTradePairs.count(pairKey)) continue;
        b.usedTradePairs.insert(pairKey);
        if (uid >= 0) b.markUnitUsed(w, uid);
        if (slotsLeft > 0) --slotsLeft;
        b.pushAction(*tc.a, 1650);
    }
}

// ---------- STAGE 9: Grandmaster City Production, Gold/Faith Buy, Citizen Focus & Tile Sniping ----------
inline double scoreProduceAction(const World& w, const CityInfo& c, const JVal& a,
                                 const BatchState& b, const PersistentMemory& mem) {
    const JVal& h = a.get("hint");
    std::string item = a.str("item");
    std::string base = h.str("baseItem", item);
    std::string kind = h.str("kind");
    double turns = std::max(1.0, h.num("turns", 10.0));
    double adj = h.num("adjacency", 0.0);
    int defUrg = h.i32("defenseUrgency", c.defenseUrgency);
    bool isUnique = (item != base);

    // Hard filters
    if (!b.hasStockFor(h)) return -1e6;
    if (kind == "wonder" && b.reservedWonders.count(item)) return -1e6;
    if (kind == "project" && b.reservedProjects.count(item)) return -1e6;
    if (h.flag("obsolete")) return -500.0;

    // Strategic upkeep safety check
    std::string sres = h.str("stockResource");
    if (!sres.empty() && h.num("stockUpkeep", 0.0) > 0.0) {
        double inc = w.stockIncome.count(sres) ? w.stockIncome.at(sres) : 0.0;
        double up = w.stockUpkeep.count(sres) ? w.stockUpkeep.at(sres) : 0.0;
        if (up + 1.0 > inc && b.remStock.count(sres) && b.remStock.at(sres) < 18.0) return -300.0;
    }

    int totalCities = static_cast<int>(w.cities.size());
    int effSettlers = w.mySettlers + w.pendingSettlers + b.newSettlersQueued;
    int effBuilders = w.myBuilders + w.pendingBuilders + b.newBuildersQueued;
    int effMilitary = w.myCombat + w.pendingMilitary + b.newMilitaryQueued;
    int effSiege = w.mySiege + w.pendingSiege + b.newSiegeQueued;
    int effCapturers = w.myCapturers + w.pendingCapturers + b.newCapturersQueued;
    int effTraders = w.myTraders + w.pendingTraders + b.newTradersQueued;

    // Target standing army: disciplined early so districts snowball, overwhelming modern juggernaut in Era 4+ / war!
    double milPerCity = (w.warCount > 0)
                            ? 2.60
                            : ((w.myEra >= 4 && w.projNet >= 15.0) ? 2.45 : (w.projNet >= 20.0 ? 1.90 : 1.55));
    int desiredMil = (w.turn <= 35 && w.warCount == 0 && !w.homelandUnderAttack)
                         ? std::max(2, totalCities + 1)
                         : std::max(4, static_cast<int>(std::round(totalCities * milPerCity)));
    desiredMil = std::min(desiredMil, std::max(5, static_cast<int>(w.grossGold / 6.0) + 5));
    if (w.goldCrisis && defUrg == 0 && w.warCount == 0) desiredMil = std::min(desiredMil, effMilitary);

    double score = 0.0;

    // ---- PROJECTS ----
    if (kind == "project") {
        if (item == "satellite" || item == "moon" || item == "mars_colony" || item == "colony" ||
            item == "exoplanet" || item == "ground_laser" || item == "orbital_laser") {
            score = 520.0 + (c.prod * 3.2) - turns * 2.5;
            if (item == "exoplanet" || item == "orbital_laser" || item == "ground_laser") score += 110.0;
        } else if (item == "repair_outer_defenses") {
            score = (defUrg > 0 || w.warCount > 0) ? 165.0 : 45.0;
        } else if (item == "manhattan" || item == "ivy") {
            score = (w.warCount > 0 || w.myEra >= 6) ? 148.0 - turns * 1.5 : 35.0;
        } else if (item == "atomicbomb" || item == "hydrogenbomb") {
            bool needNuke = (b.remAtomic + b.remHydrogen < 2) && (w.warCount > 0 || w.maxOppEra >= 6);
            score = needNuke ? 155.0 - turns * 1.8 : 10.0;
        } else if (item == "research") {
            score = (w.myEra >= 5 || mem.goal == "science") ? 65.0 : 22.0;
        } else if (item == "festival" || item == "prayer") {
            score = 18.0;
        } else {
            score = 25.0 + h.num("climateUtility", 0.0) * 1.5;
        }
    }
    // ---- WONDERS (Grab & Deny S-tier wonders in high-production core cities!) ----
    else if (kind == "wonder") {
        if (defUrg > 0 || c.underSiege || turns > 24.0 || totalCities < 2 || c.prod < 11.0) {
            score = -80.0;
        } else {
            double wv = wonderBaseValue(item) + h.num("wonderUtility", 0.0) * 1.3;
            bool sTier = (wonderBaseValue(item) >= 96.0);
            score = wv * (sTier ? 2.28 : 1.72) / std::pow(turns / 10.0, 0.34);
            if (c.prod >= 18.0) score += 32.0;
            if (w.turn <= 45 && effSettlers == 0 && totalCities < 3 && item != "pyramids") score -= 80.0;
        }
    }
    // ---- DISTRICTS (THE ENGINE OF EVERY SNOWBALL — outscores routine peacetime troops!) ----
    else if (kind == "district") {
        double baseVal = 130.0;  // Safe high default for any future/unseen district!
        if (base == "campus") {
            baseVal = 248.0 + adj * 18.0 + (mem.goal == "science" ? 24.0 : 0.0);
        } else if (base == "industrial") {
            baseVal = 246.0 + adj * 18.0 + (c.pop >= 4 ? 26.0 : 0.0);
        } else if (base == "govplaza") {
            baseVal = (w.builtGovPlaza + w.pendingGovPlaza == 0 && totalCities >= 2) ? 268.0 : 20.0;
        } else if (base == "preserve") {
            // Preserve + Grove + Sanctuary explodes tile-wide food, culture, faith, science & prod!
            baseVal = (totalCities >= 2) ? (228.0 + adj * 16.0 + (c.pop >= c.housing - 1.0 ? 24.0 : 0.0)) : 90.0;
        } else if (base == "commercial") {
            baseVal = 224.0 + adj * 14.0 + (w.goldCrisis ? 75.0 : 0.0);
        } else if (base == "harbor") {
            baseVal = (c.coastal ? 218.0 : 100.0) + adj * 14.0 + (w.goldCrisis ? 55.0 : 0.0);
        } else if (base == "theater") {
            baseVal = 204.0 + adj * 15.0 + (w.yCul < w.ySci * 0.85 ? 48.0 : 0.0);
        } else if (base == "diplomatic_quarter") {
            baseVal = (w.builtDiploQ + w.pendingDiploQ == 0 && totalCities >= 3) ? 196.0 : 20.0;
        } else if (base == "spaceport") {
            // cityOrder already evaluates highest-production cities first, so the first legal city gets top priority!
            // Never deadlock when the #1 production city lacks a legal flat tile!
            int totalSp = w.builtSpaceports + w.pendingSpaceports + b.newSpaceportsQueued;
            if (totalSp == 0) baseVal = 480.0 + c.prod * 1.5;
            else if (totalSp == 1 && totalCities >= 5 && c.prod >= 25.0) baseVal = 290.0 + c.prod;
            else baseVal = 20.0;
        } else if (base == "barracks") {
            baseVal = 162.0 + (w.warCount > 0 || mem.goal == "domination" ? 32.0 : 0.0);
        } else if (base == "airport") {
            baseVal = (h.flag("airBaseNeeded") || w.myEra >= 5) ? 185.0 : 50.0;
        } else if (base == "aqueduct") {
            baseVal = (c.pop >= c.housing - 1.0) ? 188.0 : 55.0;
        } else if (base == "entertainment" || base == "waterpark") {
            baseVal = (c.amenities <= 0.0) ? 198.0 : 55.0;
        } else if (base == "holy") {
            baseVal = 142.0 + adj * 13.0;
        } else if (base == "dam" || base == "canal") {
            baseVal = 128.0 + h.num("climateUtility", 0.0) * 2.0 + adj * 8.0;
        }
        if (isUnique) baseVal *= 1.18;  // Unique specialty districts (Seowon, Acropolis, Hansa, etc.) are S+!
        baseVal -= h.num("placementLoss", 0.0) * 8.0 + h.num("siteRisk", 0.0) * 10.0;
        score = baseVal / std::pow(turns / 9.0, 0.24);
    }
    // ---- BUILDINGS (High-ROI District & City Multipliers!) ----
    else if (kind == "building") {
        double baseVal = 120.0;
        if (base == "ancestralhall") {
            baseVal = (totalCities < w.targetCities) ? 268.0 : 140.0;
        } else if (base == "sanctuary") {
            baseVal = 258.0;
        } else if (base == "grove") {
            baseVal = 248.0;
        } else if (base == "workshop" || base == "factory") {
            baseVal = 246.0;
        } else if (base == "library" || base == "university" || base == "lab" || base == "datacenter") {
            baseVal = 236.0 + (mem.goal == "science" ? 22.0 : 0.0);
        } else if (base == "market" || base == "bank" || base == "stockexchange" ||
                   base == "lighthouse" || base == "shipyard") {
            baseVal = 216.0 + (w.goldCrisis ? 68.0 : 0.0);
        } else if (base == "amphitheater" || base == "museum" || base == "broadcast" || base == "mediahub") {
            baseVal = 204.0 + (w.yCul < w.ySci * 0.85 ? 42.0 : 0.0);
        } else if (base == "warlords_throne" || base == "foreignministry") {
            baseVal = (w.warCount > 0 || mem.goal == "domination") ? 210.0 : 148.0;
        } else if (base == "consulate" || base == "chancery" || base == "cybercommand") {
            baseVal = 180.0;
        } else if (base == "monument") {
            baseVal = (c.pop <= 5 || c.loyalty < 85.0 || w.yCul < 25.0) ? 202.0 : 142.0;
        } else if (base == "granary") {
            baseVal = (c.pop >= c.housing - 1.0 || c.netFood < 4.0) ? 196.0 : 128.0;
        } else if (base == "watermill") {
            baseVal = 165.0;
        } else if (base == "walls") {
            baseVal = (defUrg > 0) ? 285.0 : (w.warCount > 0 ? 155.0 : 88.0);
        } else if (base == "armory" || base == "militaryacademy") {
            baseVal = 172.0 + (w.warCount > 0 ? 28.0 : 0.0);
        } else if (base == "solarplant" || base == "windplant" || base == "hydroplant" ||
                   base == "powerplant" || base == "oilplant" || base == "coalplant") {
            baseVal = 192.0 + h.num("climateUtility", 0.0) * 1.5;
        } else if (base == "floodbarrier") {
            baseVal = 95.0 + h.num("climateUtility", 0.0) * 3.0;
        }
        if (isUnique) baseVal *= 1.18;
        score = baseVal / std::pow(turns / 8.0, 0.22);
    }
    // ---- UNITS ----
    else if (kind == "unit") {
        bool isMil = h.flag("military");
        std::string dom = h.str("domain", "land");
        double upk = h.num("upkeep", 0.0);
        double str = std::max(h.num("strength"), h.num("ranged"));

        if (base == "settler") {
            if (defUrg > 0 || c.underSiege) return -100.0;
            bool needExpand = (totalCities + effSettlers < w.targetCities) && (c.pop >= 2);
            if (!needExpand) return -40.0;
            // Civ6 Deity "Magnus + Ancestral Hall Settler Factory":
            // ONE dedicated city pumps settlers #2-#8 (outscoring districts!), while all OTHER cities build districts!
            int activeSet = w.pendingSettlers + b.newSettlersQueued;
            double expBonus = (totalCities < 4) ? 295.0 : (totalCities < 7 ? 268.0 : 225.0);
            if (w.govCity.count("gov_agrarian") && w.govCity.at("gov_agrarian") == c.id) expBonus += 58.0;
            if (c.buildings.count("ancestralhall")) expBonus += 48.0;
            if (w.myCombat < 2 && totalCities == 1 && w.turn <= 10) expBonus -= 22.0;
            expBonus -= activeSet * 95.0;  // Strict stagger: 1 settler in production at a time!
            score = expBonus / std::pow(turns / 8.0, 0.18);
        } else if (base == "builder") {
            if (defUrg > 0) return -30.0;
            // Staggered Builder cadence: reliably keep 2 active builders (1 built at a time) for Mines & Farms!
            int wantB = std::clamp((totalCities + 1) / 2, 1, 3);
            int activeB = w.pendingBuilders + b.newBuildersQueued;
            bool workNeeded = h.i32("resourceWorkerTarget") > 0 || h.i32("economicWorkerTarget") > 0;
            if (effBuilders < wantB && (workNeeded || totalCities <= 3)) {
                double bBase = (effBuilders == 0) ? 264.0 : (effBuilders == 1 ? 236.0 : 172.0);
                bBase -= activeB * 90.0;
                score = bBase / std::pow(turns / 5.0, 0.18);
            } else {
                score = 15.0;
            }
        } else if (base == "scout") {
            // Hard guard BEFORE isMil: at most 1 opening scout, never after Turn 16!
            if (w.turn <= 16 && w.myScouts == 0 && totalCities <= 1) {
                score = 192.0 / std::pow(turns / 4.0, 0.2);
            } else {
                return -40.0;
            }
        } else if (base == "trader") {
            if (w.activeTradeRoutes + effTraders < w.tradeCap) {
                score = (218.0 + (w.goldCrisis ? 68.0 : 0.0)) / std::pow(turns / 5.0, 0.20);
            } else {
                score = -40.0;
            }
        } else if (h.flag("medical")) {
            int wantMed = std::max(0, w.myCombat / 6);
            score = (w.myMedics < wantMed && w.warCount > 0) ? 145.0 / std::pow(turns / 5.0, 0.22) : 5.0;
        } else if (base == "engineer") {
            score = (w.myEngineers < 1 && totalCities >= 4 && w.myEra >= 4) ? 135.0 : 8.0;
        } else if (isMil) {
            // Emergency defense overrides EVERYTHING!
            if (defUrg > 0) {
                if (dom == "sea" && !h.i32("navalTargets")) return -80.0;
                score = (320.0 + defUrg * 65.0 + str * 2.2) / std::pow(turns / 5.0, 0.30);
                if (h.num("ranged") > 0.0 && !h.flag("siege")) score += 35.0;
                if (h.flag("canCapture")) score += 25.0;
            } else if (dom == "sea") {
                int navT = h.i32("navalTargets", 0);
                if (navT <= 0 && w.coastalCities < 2) return -60.0;
                int wantNav = std::min(6, 1 + navT);
                score = (w.myNavy < wantNav && !w.goldCrisis)
                            ? (152.0 + str * 0.65) / std::pow(turns / 6.0, 0.20)
                            : 10.0;
                if (h.flag("carrier") && w.myCarriers < 1 && h.flag("carrierAirReady") && navT > 0)
                    score += 55.0;
            } else if (dom == "air") {
                int airT = h.i32("airTargets", 0);
                int wantAir = std::min(6, 2 + airT);
                score = (w.myAir < wantAir && !w.goldCrisis)
                            ? (215.0 + str * 0.9) / std::pow(turns / 7.0, 0.20)
                            : 25.0;
                if (base == "bomber" || base == "stealthbomber" || base == "jetbomber") score += 35.0;
            } else {
                // Land Combined-Arms Army: strong when needed, NEVER starves core Districts in peacetime!
                if (base == "slinger" && (w.turn >= 20 || effMilitary >= 2)) return -40.0;
                if (w.goldCrisis && effMilitary >= std::max(3, totalCities)) return -60.0;
                if (w.projNet - upk < -10.0 && b.remGold < w.projUpkeep * 4.5 && effMilitary >= 4)
                    return -40.0;

                bool hasTechLead = (w.myEra > w.maxOppEra && w.turn >= 55);
                int minGarrison = std::max(2, totalCities + 1);
                double need = 0.0;
                if (w.warCount > 0) {
                    need = (effMilitary < desiredMil)
                               ? (245.0 + std::min(6, desiredMil - effMilitary) * 10.0)
                               : 135.0;
                } else if (effMilitary < minGarrison) {
                    // Maintain at least 1 modern unit per city + 1 reserve so we're never vulnerable!
                    need = 228.0 + std::min(4, minGarrison - effMilitary) * 10.0 - b.newMilitaryQueued * 55.0;
                } else if (effMilitary < desiredMil) {
                    need = 168.0 + std::min(5, desiredMil - effMilitary) * 8.0 + (hasTechLead ? 36.0 : 0.0)
                           - b.newMilitaryQueued * 45.0;
                } else {
                    need = hasTechLead ? 105.0 : 25.0;
                }
                if (h.flag("siege")) {
                    int wantSiege = std::max(1, desiredMil / 4);
                    if (effSiege < wantSiege && (w.warCount > 0 || w.turn >= 55 || hasTechLead)) need += 32.0;
                    else need -= 25.0;
                } else if (h.num("ranged") > 0.0) {
                    int wantRanged = std::max(2, desiredMil / 3);
                    if (w.myRanged < wantRanged && base != "slinger") need += 22.0;
                } else if (h.flag("canCapture")) {
                    int wantCap = std::max(2, (desiredMil * 2) / 5);
                    if (effCapturers < wantCap || h.flag("captureNeeded")) need += 26.0;
                }
                if (h.flag("antiAir") && h.flag("airThreat") && w.myAntiAir < 2) need += 60.0;
                if (isUnique) need *= 1.14;
                score = (need + str * 0.48) / std::pow(turns / 6.0, 0.18);
            }
        } else {
            // Support units (Battering Ram / Siege Tower / Balloon / Drone)
            if ((base == "batteringram" || base == "siegetower" || base == "balloon" || base == "drone") &&
                w.warCount > 0 && h.flag("wallMatch")) {
                score = 122.0 / std::pow(turns / 5.0, 0.25);
            } else {
                score = 10.0;
            }
        }
    }

    // Continuity bonus: don't abandon nearly-completed work unless emergency!
    if (item == c.prodItem && c.prodCost > 0.0) {
        double frac = c.prodProgress / c.prodCost;
        score += 22.0 + frac * 65.0;
    }
    return score;
}

inline void stage9CitiesEconomyAndProMicro(const World& w, const ActionMap& acts, BatchState& b,
                                          PersistentMemory& mem) {
    // 9A. Pre-register existing national wonders so we NEVER duplicate them across cities
    // If multiple cities somehow already hold the same wonder, keep only the closest one!
    std::unordered_map<std::string, std::pair<int, double>> bestExistingWonder;
    for (const auto& c : w.cities) {
        if (c.prodItem.empty()) continue;
        // Check via produce actions if item is a wonder
        if (auto it = acts.find("produce"); it != acts.end()) {
            for (const JVal* a : it->second) {
                if (a->str("item") == c.prodItem && a->get("hint").str("kind") == "wonder") {
                    double frac = c.prodCost > 0.0 ? c.prodProgress / c.prodCost : 0.0;
                    if (!bestExistingWonder.count(c.prodItem) || frac > bestExistingWonder[c.prodItem].second) {
                        bestExistingWonder[c.prodItem] = {c.id, frac};
                    }
                    break;
                }
            }
        }
    }
    for (const auto& kv : bestExistingWonder) b.reservedWonders.insert(kv.first);

    // 9B. Emergency & Tempo Gold Purchases (`purchase`)
    if (auto it = acts.find("purchase"); it != acts.end()) {
        struct BuyCand { const JVal* a; double sc; double cost; bool emerg; };
        std::vector<BuyCand> buys;
        for (const JVal* a : it->second) {
            int cid = a->i32("city", -1);
            if (b.usedCitiesProd.count(cid)) continue;
            const JVal& h = a->get("hint");
            double cost = h.num("goldCost", 99999.0);
            if (cost > b.remGold || !b.hasStockFor(h)) continue;
            int urg = h.i32("defenseUrgency", 0);
            int remTurns = h.i32("remaining", 0);
            bool emerg = (urg > 0 && h.flag("military"));
            double sc = 0.0;
            if (emerg) {
                sc = 300.0 + urg * 80.0 - cost * 0.1;
            } else if (w.solvent && b.remGold - cost >= w.goldBuffer && remTurns >= 4) {
                std::string base = h.str("baseItem", a->str("item"));
                if (base == "builder" || base == "trader" || base == "monument" ||
                    base == "granary" || base == "library" || base == "market" || base == "workshop") {
                    sc = 85.0 + remTurns * 6.0 - cost * 0.12;
                } else if (h.flag("military") && w.warCount > 0 && b.remGold - cost >= w.goldBuffer * 1.4) {
                    sc = 75.0 + remTurns * 5.0 - cost * 0.15;
                }
            }
            if (sc > 30.0) buys.push_back({a, sc, cost, emerg});
        }
        std::sort(buys.begin(), buys.end(), [](const BuyCand& x, const BuyCand& y) { return x.sc > y.sc; });
        for (const auto& bc : buys) {
            int cid = bc.a->i32("city", -1);
            if (b.usedCitiesProd.count(cid)) continue;
            const JVal& h = bc.a->get("hint");
            if (bc.cost > b.remGold || (!bc.emerg && b.remGold - bc.cost < w.goldBuffer)) continue;
            if (!b.hasStockFor(h)) continue;
            b.remGold -= bc.cost;
            b.commitStock(h);
            b.usedCitiesProd.insert(cid);
            b.pushAction(*bc.a, bc.emerg ? 2840 : 1580);
        }
    }

    // 9C. City Production Assignment (highest-prod / threatened cities pick first for unique wonders/projects!)
    if (auto it = acts.find("produce"); it != acts.end()) {
        std::unordered_map<int, std::vector<const JVal*>> byCity;
        for (const JVal* a : it->second) byCity[a->i32("city", -1)].push_back(a);

        std::vector<int> cityOrder;
        for (const auto& c : w.cities) cityOrder.push_back(c.id);
        std::sort(cityOrder.begin(), cityOrder.end(), [&](int ca, int cb) {
            const CityInfo* a = w.cityById(ca);
            const CityInfo* c = w.cityById(cb);
            if (a->defenseUrgency != c->defenseUrgency) return a->defenseUrgency > c->defenseUrgency;
            return a->prod > c->prod;
        });

        std::unordered_set<int> reservedSites;
        std::unordered_set<std::string> reservedNational;
        for (int cid : cityOrder) {
            if (b.usedCitiesProd.count(cid) || !byCity.count(cid)) continue;
            const CityInfo* c = w.cityById(cid);
            if (!c) continue;

            // Check if this city holds a duplicate wonder that another city owns closer to completion
            bool mustReplan = c->prodItem.empty();
            if (!mustReplan && bestExistingWonder.count(c->prodItem) &&
                bestExistingWonder[c->prodItem].first != c->id) {
                mustReplan = true;
            }

            const JVal* bestAct = nullptr;
            double bestSc = -1e9;
            double curSc = -1e9;
            for (const JVal* a : byCity[cid]) {
                int siteTile = a->i32("tile", -1);
                if (siteTile >= 0 && reservedSites.count(siteTile)) continue;
                std::string item = a->str("item");
                std::string baseItem = a->get("hint").str("baseItem", item);
                if (reservedNational.count(baseItem)) continue;
                // Temporarily allow this city's own reserved wonder if it is the keeper!
                bool ownsWonder = bestExistingWonder.count(item) && bestExistingWonder[item].first == cid;
                if (ownsWonder) b.reservedWonders.erase(item);
                double sc = scoreProduceAction(w, *c, *a, b, mem);
                if (ownsWonder) b.reservedWonders.insert(item);

                if (item == c->prodItem) curSc = std::max(curSc, sc);
                if (sc > bestSc) { bestSc = sc; bestAct = a; }
            }

            if (bestAct) {
                std::string chosen = bestAct->str("item");
                bool isSame = (chosen == c->prodItem);
                double frac = c->prodCost > 0.0 ? (c->prodProgress / c->prodCost) : 0.0;
                // CRITICAL: The engine's productionQueueConflict omits the active District/Building/Wonder/Project
                // from legalActions! When curSc < -1e8, the city is already constructing a unique structure —
                // NEVER cancel it unless it's a duplicate wonder (mustReplan) or dire city siege (defUrg >= 2)!
                bool curIsUniqueStructure = (!c->prodItem.empty() && curSc < -1e8);
                bool curIsDefense = (c->prodBase == "walls" || c->prodBase == "archer" ||
                                     c->prodBase == "warrior" || c->prodBase == "swordsman" ||
                                     c->prodBase == "crossbow" || c->prodBase == "musket" ||
                                     c->prodBase == "infantry" || c->prodBase == "tank");
                bool chosenIsSpace = (chosen == "spaceport" || chosen == "satellite" || chosen == "moon" ||
                                      chosen == "mars_colony" || chosen == "colony" || chosen == "exoplanet" ||
                                      chosen == "ground_laser" || chosen == "orbital_laser");
                bool curIsSpace = (c->prodBase == "spaceport" || c->prodItem == "satellite" ||
                                   c->prodItem == "moon" || c->prodItem == "mars_colony" ||
                                   c->prodItem == "colony" || c->prodItem == "exoplanet" ||
                                   c->prodItem == "ground_laser" || c->prodItem == "orbital_laser");
                bool worthSwitch = false;
                if (mustReplan) {
                    worthSwitch = true;
                } else if (!isSame) {
                    if (chosenIsSpace && !curIsSpace && c->defenseUrgency < 2 && bestSc > 380.0 && frac < 0.65) {
                        worthSwitch = true;
                    } else if (curIsUniqueStructure) {
                        worthSwitch = (c->defenseUrgency >= 2 && !curIsDefense &&
                                       (bestAct->get("hint").flag("military") || bestAct->get("hint").str("baseItem") == "walls"));
                    } else if (c->defenseUrgency > 0 && !curIsDefense) {
                        worthSwitch = (bestAct->get("hint").flag("military") || bestAct->get("hint").str("baseItem") == "walls");
                    } else {
                        worthSwitch = (bestSc > curSc + 85.0 && frac < 0.25);
                    }
                }
                if (worthSwitch && !isSame) {
                    const JVal& h = bestAct->get("hint");
                    std::string kind = h.str("kind");
                    std::string base = h.str("baseItem", chosen);
                    int siteTile = bestAct->i32("tile", -1);
                    if (siteTile >= 0) reservedSites.insert(siteTile);
                    if (base == "govplaza" || base == "diplomatic_quarter" ||
                        base == "ancestralhall" || base == "warlords_throne" || base == "foreignministry") {
                        reservedNational.insert(base);
                    }
                    b.commitStock(h);
                    if (kind == "wonder") b.reservedWonders.insert(chosen);
                    if (kind == "project") b.reservedProjects.insert(chosen);
                    if (base == "settler") ++b.newSettlersQueued;
                    else if (base == "builder") ++b.newBuildersQueued;
                    else if (base == "trader") ++b.newTradersQueued;
                    else if (base == "spaceport") ++b.newSpaceportsQueued;
                    if (h.flag("military")) ++b.newMilitaryQueued;
                    if (h.flag("siege")) ++b.newSiegeQueued;
                    if (h.flag("canCapture")) ++b.newCapturersQueued;
                    b.usedCitiesProd.insert(cid);
                    b.pushAction(*bestAct, c->defenseUrgency > 0 ? 2760 : 1520);
                }
            }
        }
    }

    // 9D. Faith Recruitment (`recruitFaith`)
    if (auto it = acts.find("recruitFaith"); it != acts.end() && b.remFaith >= 60.0) {
        for (const JVal* a : it->second) {
            int cid = a->i32("city", -1);
            if (b.usedCitiesProd.count(cid)) continue;
            const JVal& h = a->get("hint");
            double cost = h.num("faithCost", 9999.0);
            if (cost > b.remFaith) continue;
            std::string item = a->str("item");
            bool want = (item == "apostle" || item == "missionary") && (h.i32("religiousUnits") < 3);
            if (item == "naturalist" || item == "rockband" || item == "warriormonk") want = true;
            if (want) {
                b.remFaith -= cost;
                b.usedCitiesProd.insert(cid);
                b.pushAction(*a, 1460);
                break;
            }
        }
    }

    // 9E. PRO-PLAYER MICRO #1: Dynamic Citizen Work Focus (`setCityWorkFocus`)
    for (const auto& c : w.cities) {
        std::string want = "auto";
        if (c.defenseUrgency > 0 || c.underSiege) {
            want = "production";
        } else if (c.prodItem == "satellite" || c.prodItem == "moon" || c.prodItem == "mars_colony" ||
                   c.prodItem == "exoplanet" || c.prodItem == "ground_laser" || c.prodItem == "orbital_laser" ||
                   c.prodBase == "spaceport" || wonderBaseValue(c.prodItem) >= 92.0) {
            want = "production";
        } else if (c.pop <= 3 && c.housing >= c.pop + 2.0 && c.netFood < 5.5) {
            want = "food";
        } else if (c.pop >= c.housing) {
            want = "production";
        } else if (w.goldCrisis && c.gold >= 4.0) {
            want = "gold";
        } else if (mem.goal == "science" && c.pop >= 8 && (c.buildings.count("university") || c.buildings.count("lab"))) {
            want = "science";
        }

        auto prevIt = mem.cityFocus.find(c.id);
        std::string prev = (prevIt == mem.cityFocus.end()) ? "auto" : prevIt->second;
        if (want != prev && !b.full()) {
            JVal ord = JVal::object();
            ord["type"] = JVal::string("setCityWorkFocus");
            ord["city"] = JVal::integer(c.id);
            ord["focus"] = JVal::string(want);
            ord["priority"] = JVal::integer(1420);
            if (b.pushOrder(ord)) mem.cityFocus[c.id] = want;
        }
    }

    // 9F. PRO-PLAYER MICRO #2: Strategic Resource & Wonder Tile Sniping (`buyTile`)
    if (w.solvent && !w.goldCrisis && w.turn >= 8 && w.turn >= mem.lastBuyTileTurn + 2 &&
        b.remGold >= w.goldBuffer + 240.0 && b.tilesBought == 0) {
        // Conservative upper-bound price estimate across speeds
        double maxPrice = (45.0 + w.myEra * 15.0 + 25.0) * 1.55;
        if (b.remGold - maxPrice >= w.goldBuffer) {
            // Index tiles owned by each own city
            std::unordered_map<int, std::vector<int>> ownedByCity;
            for (const auto& t : w.tiles) {
                if (t.owner == w.myId && t.territoryCity >= 0) {
                    ownedByCity[t.territoryCity].push_back(t.id);
                }
            }
            int bestCity = -1, bestTile = -1;
            double bestTileVal = 25.0;
            for (const auto& c : w.cities) {
                const auto& owned = ownedByCity[c.id];
                if (owned.empty()) continue;
                for (const auto& t : w.tiles) {
                    if (!t.visible || t.owner != -999 || t.isCityState) continue;
                    if (t.terrain == "ocean") continue;
                    int dCenter = w.hexDist(c.tile, t.id);
                    if (dCenter < 1 || dCenter > 3) continue;
                    double tv = 0.0;
                    if (w.isStrategicResource(t.resource)) tv = 95.0;
                    else if (!t.naturalWonder.empty()) tv = 85.0;
                    else if (w.isLuxuryResource(t.resource)) tv = 65.0;
                    else if (t.yFood + t.yProd + t.ySci >= 5.0) tv = 34.0;
                    if (tv <= bestTileVal) continue;
                    // Must touch an existing tile of this exact city (direct 1-tile quote, no via!)
                    bool touches = false;
                    for (int oid : owned) {
                        if (w.hexDist(oid, t.id) == 1) { touches = true; break; }
                    }
                    if (touches) {
                        bestTileVal = tv;
                        bestCity = c.id;
                        bestTile = t.id;
                    }
                }
            }
            if (bestCity >= 0 && bestTile >= 0 && !b.full()) {
                JVal ord = JVal::object();
                ord["type"] = JVal::string("buyTile");
                ord["city"] = JVal::integer(bestCity);
                ord["tile"] = JVal::integer(bestTile);
                ord["priority"] = JVal::integer(1400);
                if (b.pushOrder(ord)) {
                    b.remGold -= maxPrice;
                    ++b.tilesBought;
                    mem.lastBuyTileTurn = w.turn;
                }
            }
        }
    }
}

// ---------- STAGE 10: Tactical Movement, Positioning, Retreats, Escorts, Rebase & Fortify ----------
inline void stage10TacticalMovement(const World& w, const ActionMap& acts, BatchState& b,
                                    const PersistentMemory& mem) {
    // 10A. Aircraft Rebase forward to active war zones or away from destroyed bases
    if (auto it = acts.find("rebase"); it != acts.end()) {
        std::unordered_map<int, const JVal*> bestRb;
        std::unordered_map<int, double> bestV;
        for (const JVal* a : it->second) {
            int uid = a->i32("unit", -1);
            if (b.usedUnits.count(uid)) continue;
            const JVal& h = a->get("hint");
            double sc = h.num("airProgress") * 30.0 + h.num("airTargets") * 12.0;
            if (h.flag("baseLost")) sc += 150.0;
            if (h.flag("carrierDeck") && h.flag("carrierGroupReady")) sc += 25.0;
            if (sc > 15.0 && (!bestRb.count(uid) || sc > bestV[uid])) {
                bestRb[uid] = a;
                bestV[uid] = sc;
            }
        }
        for (const auto& kv : bestRb) {
            b.markUnitUsed(w, kv.first);
            b.pushAction(*kv.second, 1880);
        }
    }

    // 10B. Escort Linking (`linkUnits`) for Settlers & Siege Support units
    if (auto it = acts.find("linkUnits"); it != acts.end()) {
        for (const JVal* a : it->second) {
            int u1 = a->i32("unit", -1);
            int u2 = a->i32("targetUnit", -1);
            if (b.usedUnits.count(u1) || b.usedUnits.count(u2)) continue;
            const JVal& h = a->get("hint");
            if (h.flag("escort") && h.num("incomingDamage") < 25.0) {
                b.markUnitUsed(w, u1);
                b.markUnitUsed(w, u2);
                b.pushAction(*a, 1780);
            }
        }
    }

    // 10C. GDR / Jump Movement (`jump`)
    if (auto it = acts.find("jump"); it != acts.end()) {
        std::unordered_map<int, const JVal*> bestJ;
        std::unordered_map<int, double> bestV;
        for (const JVal* a : it->second) {
            int uid = a->i32("unit", -1);
            if (b.usedUnits.count(uid)) continue;
            int dest = a->i32("tile", -1);
            if (b.reservedCombatTiles.count(dest)) continue;
            const JVal& h = a->get("hint");
            double sc = h.num("captureProgress") * 45.0 + h.num("siegeProgress") * 30.0 +
                        h.num("homeDefenseProgress") * 40.0 - h.num("incomingDamage") * 0.6;
            if (sc > 25.0 && (!bestJ.count(uid) || sc > bestV[uid])) {
                bestJ[uid] = a;
                bestV[uid] = sc;
            }
        }
        for (const auto& kv : bestJ) {
            b.reservedCombatTiles.insert(kv.second->i32("tile", -1));
            b.markUnitUsed(w, kv.first);
            b.pushAction(*kv.second, 1860);
        }
    }

    // 10D. Collect all fortify options for fallback/healing
    std::unordered_map<int, const JVal*> fortifyByUnit;
    if (auto it = acts.find("fortify"); it != acts.end()) {
        for (const JVal* a : it->second) fortifyByUnit[a->i32("unit", -1)] = a;
    }

    // 10E. Group moves by unit and score with grandmaster tactical awareness!
    std::unordered_map<int, std::vector<const JVal*>> movesByUnit;
    if (auto it = acts.find("move"); it != acts.end()) {
        for (const JVal* a : it->second) movesByUnit[a->i32("unit", -1)].push_back(a);
    }

    // Pre-seed ALL currently-occupied friendly tiles so no unit steps onto a same-class friend in the same batch!
    for (const auto& ou : w.units) {
        if (ou.civilian) b.reservedCivilianTiles.insert(ou.tile);
        else b.reservedCombatTiles.insert(ou.tile);
    }

    // Sort units so high-priority movers (Capturers, Settlers, Siege, Builders) claim best tiles first!
    std::vector<int> unitOrder;
    for (const auto& u : w.units) {
        if (!b.usedUnits.count(u.id)) unitOrder.push_back(u.id);
    }
    std::sort(unitOrder.begin(), unitOrder.end(), [&](int ua, int ub) {
        const UnitInfo* a = w.unitById(ua);
        const UnitInfo* c = w.unitById(ub);
        auto prio = [](const UnitInfo* u) {
            if (!u) return 0;
            if (u->baseItem == "settler") return 100;
            if (u->canCapture) return 90;
            if (u->siege) return 85;
            if (u->ranged) return 80;
            if (u->baseItem == "builder") return 75;
            if (u->medical) return 70;
            return 50;
        };
        if (prio(a) != prio(c)) return prio(a) > prio(c);
        return a->strength > c->strength;
    });

    for (int uid : unitOrder) {
        if (b.usedUnits.count(uid)) continue;
        const UnitInfo* u = w.unitById(uid);
        if (!u) continue;
        if (u->greatPerson) continue;  // Handled by heritageAIOrders

        auto mit = movesByUnit.find(uid);
        const JVal* fortAct = fortifyByUnit.count(uid) ? fortifyByUnit[uid] : nullptr;

        // Check whether unit is critically wounded and should heal/retreat!
        bool needRetreat = (!u->civilian && (u->hp < 42.0));
        double curIncoming = 0.0;
        if (mit != movesByUnit.end() && !mit->second.empty()) {
            curIncoming = mit->second[0]->get("hint").num("currentIncomingDamage", 0.0);
        }
        if (!u->civilian && curIncoming >= u->hp * 0.78) needRetreat = true;

        // If already safe & wounded, fortify immediately to heal (+18 home / +10 foreign)!
        if (!u->civilian && u->hp < 68.0 && curIncoming < 12.0 && fortAct) {
            const JVal& fh = fortAct->get("hint");
            if (!fh.flag("danger") && (!fh.flag("localCombat") || u->hp < 50.0)) {
                b.markUnitUsed(w, uid);
                b.pushAction(*fortAct, 1620);
                continue;
            }
        }

        const JVal* bestMove = nullptr;
        double bestMoveSc = -1e9;
        int bestMovePrio = 800;

        if (mit != movesByUnit.end()) {
            const auto trailIt = mem.trails.find(uid);
            for (const JVal* ma : mit->second) {
                int dest = ma->i32("tile", -1);
                if (u->civilian ? b.reservedCivilianTiles.count(dest) : b.reservedCombatTiles.count(dest))
                    continue;
                // Linked escort tile reservation check
                if (u->linkedUnit >= 0 && !ma->flag("detach")) {
                    const UnitInfo* partner = w.unitById(u->linkedUnit);
                    if (partner) {
                        if (partner->civilian ? b.reservedCivilianTiles.count(dest)
                                              : b.reservedCombatTiles.count(dest))
                            continue;
                    }
                }

                const JVal& h = ma->get("hint");
                double danger = h.num("danger", 0.0);
                double rThreat = h.num("rangedThreat", 0.0);
                double incDmg = h.num("incomingDamage", 0.0);
                double haz = h.num("hazardDamage", 0.0);
                double defB = h.num("defenseBonus", 0.0);
                int supState = h.i32("supplyState", 2);
                double sc = 0.0;
                int prio = 900;

                // Anti-oscillation penalty for recently visited tiles
                bool revisited = false;
                if (trailIt != mem.trails.end()) {
                    for (int oldT : trailIt->second) {
                        if (oldT == dest) { revisited = true; break; }
                    }
                }

                if (u->baseItem == "settler") {
                    if (danger > 0.0 || rThreat > 0.0 || haz > 10.0) {
                        sc = -400.0 - danger * 80.0 - rThreat * 50.0;
                    } else {
                        sc = h.num("settleProgress") * 75.0 +
                             std::max(0.0, h.num("settlement", -100.0)) * 2.2 +
                             h.num("exploration") * 8.0 + defB * 1.5;
                        prio = 1750;
                    }
                } else if (u->baseItem == "builder") {
                    if (danger > 0.0 || rThreat > 0.0 || haz > 10.0) {
                        sc = -350.0 - danger * 80.0 - rThreat * 50.0;
                    } else {
                        sc = h.num("strategicProgress") * 95.0 +
                             h.num("improveProgress") * 65.0 +
                             h.num("resourceFirstValue") * 12.0 +
                             h.num("improvementValue") * 8.0;
                        if (h.flag("strategicResource")) sc += 80.0;
                        else if (h.flag("improvable")) sc += 30.0;
                        prio = 1480;
                    }
                } else if (u->medical) {
                    sc = h.num("patientProgress") * 70.0 + defB * 2.0 - incDmg * 2.5 - danger * 40.0;
                    prio = 1380;
                } else if (u->baseItem == "envoy") {
                    sc = h.num("envoyProgress") * 90.0 - haz * 3.0;
                    prio = 1450;
                } else if (u->civilian) {
                    // Religious, Archaeologist, Support (Ram/Tower/Balloon/Drone), Engineer
                    sc = h.num("siegeProgress") * 65.0 + h.num("religionProgress") * 60.0 +
                         h.num("specialtyProgress") * 65.0 + h.num("routeProgress") * 45.0 -
                         incDmg * 2.0 - danger * 35.0;
                    prio = 1280;
                } else if (needRetreat) {
                    // Survival retreat: minimize incoming damage, maximize defense & medic proximity & home tile!
                    sc = (curIncoming - incDmg) * 3.5 + defB * 5.0 +
                         (h.flag("homeTerritory") ? 28.0 : 0.0) +
                         h.num("patientProgress") * 35.0 +
                         supState * 8.0 - danger * 22.0 - haz * 3.0;
                    prio = 1920;
                } else {
                    // Combat positioning: Assault, Siege, Home Defense, Camp/Village/Explore!
                    std::string capCiv = h.str("captureCivilian");
                    if (!capCiv.empty() && incDmg < u->hp * 0.85) {
                        sc += (capCiv == "settler" ? 260.0 : 140.0);
                        prio = 2200;
                    }
                    if (h.flag("village") && incDmg < u->hp * 0.7) sc += 95.0;
                    if (h.flag("camp") && incDmg < u->hp * 0.75) sc += 105.0;

                    if (u->siege || u->ranged) {
                        sc += (h.flag("firingPosition") ? 72.0 : 0.0) +
                              h.num("siegeProgress") * 58.0 +
                              h.num("homeDefenseProgress") * 68.0 +
                              h.num("fleetProgress") * 40.0 +
                              defB * 2.5 - incDmg * 2.2 - danger * 18.0;
                    } else {
                        sc += h.num("captureProgress") * 78.0 +
                              h.num("siegeProgress") * 48.0 +
                              h.num("homeDefenseProgress") * 74.0 +
                              h.num("fleetProgress") * 42.0 +
                              h.num("flankingGain") * 10.0 +
                              h.num("supportGain") * 8.0 +
                              defB * 3.2 - incDmg * 1.45 - danger * 8.0;
                        // Immediate enemy city walk-in!
                        if (h.has("captureCity") && !h.get("captureCity").isNull() &&
                            h.i32("captureDistance", 99) == 0) {
                            sc += 350.0;
                            prio = 2880;
                        }
                    }

                    // Exploration & Scouting when idle
                    double expWeight = (u->baseItem == "scout" || u->baseItem == "skirmisher") ? 18.0 : 6.5;
                    sc += h.num("exploration") * expWeight;
                    if (h.flag("quietHomeGuard") && w.warCount == 0 && u->baseItem != "scout") {
                        sc -= 18.0;  // Let home guards stay fortified unless exploring/defending
                    }
                    if (supState <= 0) sc -= 28.0;
                    else if (supState == 1) sc -= 8.0;
                    sc -= haz * 2.5;
                    if (sc > 65.0) prio = std::max(prio, 1500);
                }

                if (revisited && !needRetreat) sc -= 26.0;
                if (sc > bestMoveSc) {
                    bestMoveSc = sc;
                    bestMove = ma;
                    bestMovePrio = prio;
                }
            }
        }

        if (bestMove && (bestMoveSc > 8.0 || needRetreat)) {
            int dest = bestMove->i32("tile", -1);
            if (u->civilian) b.reservedCivilianTiles.insert(dest);
            else b.reservedCombatTiles.insert(dest);
            if (u->linkedUnit >= 0 && !bestMove->flag("detach")) {
                if (const UnitInfo* partner = w.unitById(u->linkedUnit)) {
                    if (partner->civilian) b.reservedCivilianTiles.insert(dest);
                    else b.reservedCombatTiles.insert(dest);
                }
            }
            b.markUnitUsed(w, uid, !bestMove->flag("detach"));
            b.pushAction(*bestMove, bestMovePrio);
        } else if (fortAct) {
            b.markUnitUsed(w, uid);
            b.pushAction(*fortAct, 450);
        }
    }
}

// ---------- STAGE 11: Ruthless Realpolitik Diplomacy ----------
inline void stage11Diplomacy(const World& w, const ActionMap& acts, BatchState& b,
                             PersistentMemory& mem) {
    // 11A. Opportunistic & Decisive War Declarations (`war` with declaration: formalWar/surpriseWar/colonialWar)
    if (w.solvent && b.remGold >= w.projUpkeep * 2.0 && w.warCount < 2 && w.myCapturers >= 2 && w.turn >= 28) {
        const JVal* bestWar = nullptr;
        double bestWarSc = 0.0;
        int bestTarget = -1;
        for (const char* wtype : {"war", "formalWar", "surpriseWar"}) {
            if (auto it = acts.find(wtype); it != acts.end()) {
                for (const JVal* a : it->second) {
                    int pid = a->i32("player", -1);
                    const OpponentInfo* opp = w.oppById(pid);
                    if (!opp || !opp->alive || opp->isFriend) continue;
                    const JVal& h = a->get("hint");
                    // Engine exposes powerRatio (hint.ratio can be 0)!
                    double ratio = h.num("powerRatio", 0.0);
                    if (ratio <= 0.0) ratio = h.num("ratio", 0.0);
                    double ourP = h.num("ourPower", 0.0);
                    double dist = h.num("distance", 99.0);
                    double oppChance = h.num("opportunity", 0.0);
                    bool landT = h.flag("landTarget");
                    bool seaT = h.flag("seaTarget");
                    bool reachable = landT || (seaT && w.myNavy >= 3) || (dist <= 18.0 && h.num("nearbyPower") > 15.0);
                    if (!reachable && dist > 20.0) continue;

                    bool techLead = (w.myEra > opp->era) || (h.num("technologyGap", 0.0) >= 2.0);
                    bool runaway = (opp->sciStage >= 2 || opp->dipPts >= 14.0 ||
                                    opp->culTour >= opp->culTarget * 0.65 ||
                                    (opp->id == w.topThreatId && w.turn >= 70));
                    bool decisive = (ratio >= (techLead ? 1.18 : 1.32) && ourP >= 60.0 && dist <= 22.0);
                    bool greatOpp = (oppChance >= 0.45 && ratio >= 1.15 && dist <= 22.0);
                    if (!(decisive || greatOpp || (runaway && ratio >= 1.0 && dist <= 26.0))) continue;

                    double sc = std::min(ratio, 4.0) * 45.0 + std::min(oppChance, 3.0) * 35.0 - dist * 2.0 +
                                (techLead ? 35.0 : 0.0) + (runaway ? 85.0 : 0.0) + opp->score * 0.20;
                    std::string decl = a->str("declaration", wtype);
                    if (decl == "formalWar" || decl == "colonialWar") sc += 18.0;
                    if (sc > bestWarSc) {
                        bestWarSc = sc;
                        bestWar = a;
                        bestTarget = pid;
                    }
                }
            }
        }
        if (bestWar && bestWarSc > 55.0) {
            mem.warTarget = bestTarget;
            mem.warPrepTurn = w.turn;
            b.pushAction(*bestWar, 1320);
        }
    }

    // 11B. Strategic Peace Envoys & Paid Joint War Allies (`sendEnvoy`)
    if (auto it = acts.find("sendEnvoy"); it != acts.end()) {
        for (const JVal* a : it->second) {
            const JVal& h = a->get("hint");
            if (h.flag("jointWar")) {
                double cost = h.num("goldCost", 9999.0);
                if (h.flag("needAid") && h.num("aidPriority") >= 30.0 &&
                    cost <= w.spendableGold && cost <= b.remGold) {
                    b.remGold -= cost;
                    b.pushAction(*a, 1310);
                    break;
                }
            } else {
                // Peace envoy if outgunned or bogged down in hopeless distant war
                double ratio = h.num("powerRatio", 0.0);
                if (ratio <= 0.0) ratio = h.num("ratio", 1.0);
                double dist = h.num("distance", 10.0);
                if ((ratio < 0.62 && w.homelandUnderAttack) ||
                    (w.warCount >= 2 && dist > 18.0 && ratio < 1.05)) {
                    b.pushAction(*a, 1300);
                    break;
                }
            }
        }
    }

    // 11C. Peaceful Multipliers: Delegations, Embassies, Open Borders, Friendships, Alliances, Trades!
    std::unordered_set<int> diploTouchedPlayer;
    for (const char* dtype : {"typedAlliance", "friendship", "tradeDeal", "delegation", "embassy", "openBorders"}) {
        if (auto it = acts.find(dtype); it != acts.end()) {
            const JVal* bestDip = nullptr;
            double bestVal = 12.0;
            for (const JVal* a : it->second) {
                int pid = a->i32("player", -1);
                if (pid == mem.warTarget) continue;
                if (pid >= 0 && diploTouchedPlayer.count(pid)) continue;
                const OpponentInfo* opp = w.oppById(pid);
                if (opp && opp->relation == "war") continue;
                const JVal& h = a->get("hint");
                double util = h.num("utility", 0.0);
                if (std::strcmp(dtype, "openBorders") == 0) {
                    // Open borders with peaceful non-targets helps scouts & tourism!
                    util = (opp && opp->relation == "peace" && h.num("powerRatio", h.num("ratio", 1.0)) >= 0.7) ? 24.0 : 0.0;
                } else if (std::strcmp(dtype, "typedAlliance") == 0) {
                    std::string ak = a->str("allianceKind");
                    if (ak == "research" || ak == "economic" || ak == "military") util += 25.0;
                } else if (std::strcmp(dtype, "delegation") == 0 || std::strcmp(dtype, "embassy") == 0) {
                    if (b.remGold < w.goldBuffer + 60.0) continue;
                }
                if (util > bestVal) { bestVal = util; bestDip = a; }
            }
            if (bestDip) {
                int pid = bestDip->i32("player", -1);
                if (pid >= 0) diploTouchedPlayer.insert(pid);
                if (std::strcmp(dtype, "delegation") == 0 || std::strcmp(dtype, "embassy") == 0) {
                    b.remGold = std::max(0.0, b.remGold - 25.0);
                }
                b.pushAction(*bestDip, 1150);
            }
        }
    }
}

// ============================================================================
//  6. TOP-LEVEL DECISION PIPELINE
// ============================================================================

inline JVal decide(const JVal& obs) {
    PersistentMemory mem;
    mem.load(obs.get("memory"));

    World w = parseWorld(obs, mem);
    ActionMap acts = indexActions(obs);
    BatchState batch(w);

    // Execute all 11 grandmaster stages in strict tactical & economic dependency order
    stage1MetaAndCrisis(w, acts, batch, mem);
    stage2PoliticsAndResearch(w, acts, batch, mem);
    stage3StatecraftAndIntel(w, acts, batch, mem);
    stage4NuclearAndAir(w, acts, batch);
    stage5FocusFireCombat(w, acts, batch);
    stage6ForceMultipliers(w, acts, batch);
    stage7CivilianOperations(w, acts, batch);
    stage8TradeRoutes(w, acts, batch, mem);
    stage9CitiesEconomyAndProMicro(w, acts, batch, mem);
    stage10TacticalMovement(w, acts, batch, mem);
    stage11Diplomacy(w, acts, batch, mem);

    // Prune memory to alive entities only (< 2 KB)
    std::unordered_set<int> aliveUnits, aliveCities;
    for (const auto& u : w.units) aliveUnits.insert(u.id);
    for (const auto& c : w.cities) aliveCities.insert(c.id);

    JVal response = JVal::object();
    response["orders"] = std::move(batch.orders);
    response["memory"] = mem.save(aliveUnits, aliveCities);
    return response;
}

}  // namespace neon_sovereign

int main() {
    return civ::run([](const neon_json::Value& obs) {
        return neon_sovereign::decide(obs);
    });
}
