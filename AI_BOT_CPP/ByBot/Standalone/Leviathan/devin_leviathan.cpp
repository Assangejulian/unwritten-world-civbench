// =============================================================================================
//  LEVIATHAN · 利维坦 —— 「未书之境 · CivBench」原生 C++ 挑战型对手
//
//  作者 / Author : Devin（Cognition AI）· 模型 Claude Opus 5.5
//  日期 / Date   : 2026-12-20
//  署名 / Signed : —— Devin, Cognition AI
//
//  这是一份完全原创的单文件驱动：自带 JSON 解析与输出、六角网格世界模型、战略层（扩张节奏、
//  胜利路线、开战与停战判断、反领跑者）、战役层（集结、攻城、守土）、战术层（集火分配、斩杀、
//  撤退治疗、城市射击）、经济层（科技/市政路线、政体与政策卡自组、城市生产、选址、建造者、
//  金币采购、商路）以及外交杂项（城邦、议会、间谍、总督）。
//  不包含 sdk/civ.hpp，不调用它的 decide()，也没有复用 players/ 目录下任何内置驱动的代码。
//  只把引擎协议当作输入：观测、合法动作列表，以及规则层面的事实提示（造价、回合数、
//  战斗伤害预估、反击伤害、商路收益等），所有判断与权衡均由本文件自行完成。
//
//  协议：stdin 每行一个观测 JSON，stdout 每行一个 {"orders":[...],"memory":{...}}。
//  宿主对调用 civ::run(...) 的源码启用常驻进程的逐行协议；本文件在 civ 命名空间里自行实现了
//  这个入口（见文件末尾），以便常驻运行；未设置 CIV_DRIVER_STREAM 时退化为一次性读入、一次性输出。
// =============================================================================================
#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <functional>
#include <iostream>
#include <iterator>
#include <limits>
#include <map>
#include <queue>
#include <set>
#include <sstream>
#include <stdexcept>
#include <string>
#include <string_view>
#include <unordered_map>
#include <unordered_set>
#include <utility>
#include <vector>

namespace lev {

// ------------------------------------------------------------------------------------------
// 1. JSON —— 轻量 DOM（对象用有序键值向量，便于原样回传合法动作）
// ------------------------------------------------------------------------------------------
struct JV {
    enum Type : uint8_t { Null, Num, Bool, Str, Arr, Obj };
    Type t = Null;
    bool b = false;
    double n = 0;
    std::string s;
    std::vector<JV> a;
    std::vector<std::pair<std::string, JV>> o;

    JV() = default;
    JV(double v) : t(Num), n(v) {}
    JV(int v) : t(Num), n(static_cast<double>(v)) {}
    JV(long long v) : t(Num), n(static_cast<double>(v)) {}
    JV(bool v) : t(Bool), b(v) {}
    JV(const char* v) : t(Str), s(v ? v : "") {}
    JV(std::string v) : t(Str), s(std::move(v)) {}
    static JV arr() { JV v; v.t = Arr; return v; }
    static JV obj() { JV v; v.t = Obj; return v; }
    static const JV& nil() { static const JV z; return z; }

    const JV& operator[](std::string_view k) const {
        if (t == Obj) for (const auto& p : o) if (p.first == k) return p.second;
        return nil();
    }
    const JV& operator[](size_t i) const { return (t == Arr && i < a.size()) ? a[i] : nil(); }
    bool has(std::string_view k) const {
        if (t == Obj) for (const auto& p : o) if (p.first == k) return true;
        return false;
    }
    bool null() const { return t == Null; }
    double num(double d = 0) const { return t == Num && std::isfinite(n) ? n : d; }
    int in(int d = 0) const {
        if (t != Num || !std::isfinite(n) || n > 2.0e9 || n < -2.0e9) return d;
        return static_cast<int>(n);
    }
    bool flag(bool d = false) const { return t == Bool ? b : d; }
    const std::string& str() const { static const std::string e; return t == Str ? s : e; }
    size_t size() const { return t == Arr ? a.size() : t == Obj ? o.size() : 0; }
    bool contains(std::string_view v) const {
        if (t == Arr) for (const auto& x : a) if (x.t == Str && x.s == v) return true;
        return false;
    }
    JV& put(const std::string& k, JV v) {
        if (t != Obj) { t = Obj; o.clear(); }
        for (auto& p : o) if (p.first == k) { p.second = std::move(v); return p.second; }
        o.emplace_back(k, std::move(v));
        return o.back().second;
    }
    JV& at(const std::string& k) {
        if (t != Obj) { t = Obj; o.clear(); }
        for (auto& p : o) if (p.first == k) return p.second;
        o.emplace_back(k, JV());
        return o.back().second;
    }
    void erase(std::string_view k) {
        if (t != Obj) return;
        o.erase(std::remove_if(o.begin(), o.end(), [&](const std::pair<std::string, JV>& p) { return p.first == k; }), o.end());
    }
    void push(JV v) { if (t != Arr) { t = Arr; a.clear(); } a.push_back(std::move(v)); }
};

class JsonReader {
public:
    explicit JsonReader(const std::string& text) : src_(text) {}
    JV parse() {
        JV v = value(0);
        ws();
        if (pos_ != src_.size()) throw std::runtime_error("trailing data in JSON");
        return v;
    }
private:
    const std::string& src_;
    size_t pos_ = 0;
    void ws() { while (pos_ < src_.size()) { char c = src_[pos_]; if (c == ' ' || c == '\n' || c == '\r' || c == '\t') ++pos_; else break; } }
    char peek() const { return pos_ < src_.size() ? src_[pos_] : '\0'; }
    void expect(char c) { if (peek() != c) throw std::runtime_error("unexpected JSON token"); ++pos_; }
    static void utf8(std::string& out, unsigned cp) {
        if (cp < 0x80) out += static_cast<char>(cp);
        else if (cp < 0x800) { out += static_cast<char>(0xC0 | (cp >> 6)); out += static_cast<char>(0x80 | (cp & 0x3F)); }
        else if (cp < 0x10000) { out += static_cast<char>(0xE0 | (cp >> 12)); out += static_cast<char>(0x80 | ((cp >> 6) & 0x3F)); out += static_cast<char>(0x80 | (cp & 0x3F)); }
        else { out += static_cast<char>(0xF0 | (cp >> 18)); out += static_cast<char>(0x80 | ((cp >> 12) & 0x3F)); out += static_cast<char>(0x80 | ((cp >> 6) & 0x3F)); out += static_cast<char>(0x80 | (cp & 0x3F)); }
    }
    unsigned hex4() {
        if (pos_ + 4 > src_.size()) throw std::runtime_error("bad unicode escape");
        unsigned v = 0;
        for (int i = 0; i < 4; ++i) {
            char c = src_[pos_++]; v <<= 4;
            if (c >= '0' && c <= '9') v |= static_cast<unsigned>(c - '0');
            else if (c >= 'a' && c <= 'f') v |= static_cast<unsigned>(c - 'a' + 10);
            else if (c >= 'A' && c <= 'F') v |= static_cast<unsigned>(c - 'A' + 10);
            else throw std::runtime_error("bad unicode escape");
        }
        return v;
    }
    std::string text() {
        expect('"');
        std::string out;
        size_t start = pos_;
        for (;;) {
            if (pos_ >= src_.size()) throw std::runtime_error("unterminated string");
            char c = src_[pos_];
            if (c == '"') { out.append(src_, start, pos_ - start); ++pos_; return out; }
            if (c == '\\') {
                out.append(src_, start, pos_ - start);
                ++pos_;
                if (pos_ >= src_.size()) throw std::runtime_error("bad escape");
                char e = src_[pos_++];
                switch (e) {
                    case '"': out += '"'; break; case '\\': out += '\\'; break; case '/': out += '/'; break;
                    case 'b': out += '\b'; break; case 'f': out += '\f'; break; case 'n': out += '\n'; break;
                    case 'r': out += '\r'; break; case 't': out += '\t'; break;
                    case 'u': {
                        unsigned cp = hex4();
                        if (cp >= 0xD800 && cp <= 0xDBFF && pos_ + 6 <= src_.size() && src_[pos_] == '\\' && src_[pos_ + 1] == 'u') {
                            pos_ += 2; unsigned lo = hex4();
                            if (lo >= 0xDC00 && lo <= 0xDFFF) cp = 0x10000 + ((cp - 0xD800) << 10) + (lo - 0xDC00);
                        }
                        utf8(out, cp); break;
                    }
                    default: throw std::runtime_error("bad escape");
                }
                start = pos_;
                continue;
            }
            ++pos_;
        }
    }
    JV value(int depth) {
        if (depth > 256) throw std::runtime_error("JSON nested too deeply");
        ws();
        char c = peek();
        if (c == '{') {
            ++pos_; JV v = JV::obj(); ws();
            if (peek() == '}') { ++pos_; return v; }
            for (;;) {
                ws(); std::string k = text(); ws(); expect(':');
                JV item = value(depth + 1);
                v.o.emplace_back(std::move(k), std::move(item));
                ws();
                if (peek() == ',') { ++pos_; continue; }
                expect('}'); return v;
            }
        }
        if (c == '[') {
            ++pos_; JV v = JV::arr(); ws();
            if (peek() == ']') { ++pos_; return v; }
            for (;;) {
                v.a.push_back(value(depth + 1)); ws();
                if (peek() == ',') { ++pos_; continue; }
                expect(']'); return v;
            }
        }
        if (c == '"') return JV(text());
        if (c == 't' && src_.compare(pos_, 4, "true") == 0) { pos_ += 4; return JV(true); }
        if (c == 'f' && src_.compare(pos_, 5, "false") == 0) { pos_ += 5; return JV(false); }
        if (c == 'n' && src_.compare(pos_, 4, "null") == 0) { pos_ += 4; return JV(); }
        const char* begin = src_.c_str() + pos_;
        char* end = nullptr;
        double d = std::strtod(begin, &end);
        if (end == begin) throw std::runtime_error("bad JSON value");
        pos_ += static_cast<size_t>(end - begin);
        return JV(std::isfinite(d) ? d : 0.0);
    }
};

inline void dumpJson(const JV& v, std::string& out) {
    switch (v.t) {
        case JV::Null: out += "null"; return;
        case JV::Bool: out += v.b ? "true" : "false"; return;
        case JV::Num: {
            double d = std::isfinite(v.n) ? v.n : 0.0;
            char buf[40];
            if (std::fabs(d) < 1e15 && d == std::floor(d)) std::snprintf(buf, sizeof buf, "%lld", static_cast<long long>(d));
            else std::snprintf(buf, sizeof buf, "%.10g", d);
            out += buf; return;
        }
        case JV::Str: {
            out += '"';
            for (unsigned char c : v.s) {
                if (c == '"') out += "\\\"";
                else if (c == '\\') out += "\\\\";
                else if (c < 0x20) { char buf[8]; std::snprintf(buf, sizeof buf, "\\u%04x", c); out += buf; }
                else out += static_cast<char>(c);
            }
            out += '"'; return;
        }
        case JV::Arr: {
            out += '[';
            for (size_t i = 0; i < v.a.size(); ++i) { if (i) out += ','; dumpJson(v.a[i], out); }
            out += ']'; return;
        }
        case JV::Obj: {
            out += '{';
            bool first = true;
            for (const auto& p : v.o) {
                if (!first) out += ',';
                first = false;
                JV key(p.first); dumpJson(key, out); out += ':'; dumpJson(p.second, out);
            }
            out += '}'; return;
        }
    }
}
inline std::string dumpJson(const JV& v) { std::string s; s.reserve(4096); dumpJson(v, s); return s; }

// ------------------------------------------------------------------------------------------
// 2. 规则目录（由游戏公开规则数据生成的静态表；只含数值事实，不含任何策略）
// ------------------------------------------------------------------------------------------
enum UnitFlag : int {
    U_CIVILIAN = 1, U_SIEGE = 2, U_ANTICAV = 4, U_CAVALRY = 8, U_RECON = 16, U_SUPPORT = 32,
    U_FIGHTER = 64, U_ANTIAIR = 128, U_CARRIER = 256, U_CONSUMABLE = 512, U_RELIGIOUS = 1024, U_MEDICAL = 2048
};
struct UnitSpec { const char* key; int strength, ranged, range, moves, domain, flags; const char* tech; const char* resource; const char* replaces; int cost; };
struct AdvanceSpec { const char* key; int era; int cost; std::vector<const char*> requires_; };
struct PolicySpec { const char* key; const char* type; const char* civic; };
struct GovernmentSpec { const char* key; const char* civic; int military, economic, diplomatic, wildcard; };
struct WonderSpec { const char* key; int era; int cost; };

// Unit catalogue: key, strength, ranged, range, moves, domain(0 land/1 sea/2 air), flags, tech/civic, strategic resource, replaces
// flags: 1 civilian, 2 siege, 4 anti-cavalry, 8 cavalry, 16 recon, 32 support, 64 air-only fighter, 128 anti-air, 256 carrier, 512 consumable, 1024 religious, 2048 medical
static const UnitSpec UNIT_TABLE[] = {
  {"herbalist", 0, 0, 0, 2, 0, 2049, "pottery", "", "", 46},
  {"surgeon", 0, 0, 0, 2, 0, 2049, "education", "", "", 78},
  {"fieldmedic", 0, 0, 0, 3, 0, 2049, "scientifictheory", "", "", 115},
  {"ambulance", 0, 0, 0, 4, 0, 2049, "combustion", "oil", "", 165},
  {"envoy", 0, 0, 0, 3, 0, 1, "", "", "", 0},
  {"settler", 0, 0, 0, 2, 0, 1, "", "", "", 54},
  {"builder", 0, 0, 0, 2, 0, 1, "", "", "", 32},
  {"scout", 12, 0, 0, 3, 0, 16, "", "", "", 24},
  {"warrior", 23, 0, 0, 2, 0, 0, "", "", "", 30},
  {"archer", 15, 22, 2, 2, 0, 0, "archery", "", "", 42},
  {"spearman", 29, 0, 0, 2, 0, 4, "bronze", "", "", 42},
  {"swordsman", 38, 0, 0, 2, 0, 0, "ironwork", "iron", "", 58},
  {"horseman", 36, 0, 0, 4, 0, 8, "horseback", "horses", "", 58},
  {"catapult", 20, 42, 2, 2, 0, 2, "engineering", "", "", 68},
  {"trebuchet", 28, 50, 2, 2, 0, 2, "castles", "", "", 88},
  {"crossbow", 29, 43, 2, 2, 0, 0, "machinery", "", "", 76},
  {"knight", 50, 0, 0, 4, 0, 8, "stirrups", "horses", "", 90},
  {"musket", 57, 0, 0, 2, 0, 0, "gunpowder", "niter", "", 95},
  {"cannon", 42, 62, 3, 2, 0, 0, "ballistics", "", "", 130},
  {"tank", 82, 0, 0, 4, 0, 0, "combustion", "oil", "", 175},
  {"galley", 30, 0, 0, 3, 1, 0, "sailing", "", "", 45},
  {"frigate", 55, 68, 3, 4, 1, 0, "steam", "niter", "", 125},
  {"missionary", 0, 0, 0, 3, 0, 1025, "", "", "", 48},
  {"rifleman", 68, 0, 0, 2, 0, 0, "rifling", "", "", 140},
  {"bombard", 34, 57, 2, 2, 0, 2, "siege", "niter", "", 108},
  {"destroyer", 82, 0, 0, 5, 1, 0, "steel", "oil", "", 190},
  {"slinger", 8, 15, 1, 2, 0, 0, "", "", "", 22},
  {"pikeman", 46, 0, 0, 2, 0, 4, "militarytactics", "", "", 74},
  {"manatarms", 47, 0, 0, 2, 0, 0, "apprenticeship", "iron", "", 78},
  {"courser", 46, 0, 0, 5, 0, 8, "castles", "horses", "", 82},
  {"cuirassier", 65, 0, 0, 4, 0, 8, "ballistics", "niter", "", 125},
  {"cavalry", 70, 0, 0, 5, 0, 8, "militaryscience", "horses", "", 138},
  {"artillery", 55, 84, 4, 2, 0, 2, "steel", "oil", "", 190},
  {"bomber", 65, 95, 8, 1, 2, 2, "flight", "aluminum", "", 240},
  {"battleship", 78, 92, 5, 4, 1, 0, "electricity", "coal", "", 230},
  {"infantry", 84, 0, 0, 3, 0, 0, "combinedarms", "", "", 185},
  {"mechanized", 98, 0, 0, 4, 0, 0, "computers", "oil", "", 240},
  {"modernarmor", 110, 0, 0, 5, 0, 0, "composites", "oil", "", 295},
  {"rocketartillery", 62, 104, 4, 3, 0, 2, "rocketry", "aluminum", "", 310},
  {"missilecruiser", 90, 118, 6, 5, 1, 0, "guidance", "aluminum", "", 325},
  {"assaultship", 105, 0, 0, 5, 1, 0, "combinedarms", "oil", "", 285},
  {"submarine", 65, 78, 2, 4, 1, 0, "electricity", "oil", "", 190},
  {"nuclearsubmarine", 88, 106, 3, 5, 1, 0, "guidance", "uranium", "", 350},
  {"drone", 32, 50, 8, 1, 2, 514, "robotics", "aluminum", "", 95},
  {"apostle", 0, 0, 0, 3, 0, 1025, "theology", "", "", 80},
  {"inquisitor", 0, 0, 0, 3, 0, 1025, "reform", "", "", 70},
  {"skirmisher", 24, 34, 1, 3, 0, 16, "machinery", "", "", 70},
  {"ranger", 52, 64, 1, 3, 0, 16, "rifling", "", "", 135},
  {"specops", 74, 88, 2, 4, 0, 16, "advflight", "", "", 230},
  {"machinegun", 70, 92, 2, 2, 0, 0, "advballistics", "", "", 210},
  {"heavychariot", 31, 0, 0, 3, 0, 8, "wheel", "horses", "", 50},
  {"pikeandshot", 55, 0, 0, 2, 0, 4, "gunpowder", "", "", 95},
  {"atcrew", 75, 0, 0, 2, 0, 4, "combustion", "", "", 165},
  {"modernat", 92, 0, 0, 3, 0, 4, "composites", "", "", 255},
  {"quadrireme", 22, 28, 2, 3, 1, 0, "shipbuilding", "", "", 58},
  {"caravel", 48, 0, 0, 4, 1, 0, "cartography", "", "", 85},
  {"privateer", 42, 50, 2, 4, 1, 0, "mercenaries", "", "", 110},
  {"ironclad", 66, 0, 0, 4, 1, 0, "steam", "coal", "", 145},
  {"batteringram", 0, 0, 0, 2, 0, 33, "masonry", "", "", 45},
  {"siegetower", 0, 0, 0, 2, 0, 33, "construction", "", "", 75},
  {"trader", 0, 0, 0, 2, 0, 1, "trade", "", "", 40},
  {"militaryengineer", 0, 0, 0, 2, 0, 1, "apprenticeship", "", "", 85},
  {"balloon", 0, 0, 0, 2, 0, 33, "flight", "", "", 120},
  {"observationdrone", 0, 0, 0, 3, 0, 33, "robotics", "", "", 180},
  {"helicopter", 96, 0, 0, 6, 0, 8, "composites", "aluminum", "", 265},
  {"giantdeathrobot", 135, 135, 3, 4, 0, 0, "fusion", "uranium", "", 650},
  {"archaeologist", 0, 0, 0, 3, 0, 1, "naturalhistory", "", "", 150},
  {"naturalist", 0, 0, 0, 3, 0, 1, "conservation", "", "", 180},
  {"rockband", 0, 0, 0, 3, 0, 1, "coldwar", "", "", 200},
  {"guru", 0, 0, 0, 3, 0, 1025, "theology", "", "", 90},
  {"warriormonk", 42, 0, 0, 3, 0, 0, "theology", "", "", 90},
  {"fighter", 58, 80, 6, 1, 2, 192, "flight", "aluminum", "", 180},
  {"jetfighter", 76, 100, 12, 1, 2, 192, "advflight", "aluminum", "", 260},
  {"stealthfighter", 94, 120, 12, 1, 2, 192, "robotics", "aluminum", "", 340},
  {"stealthbomber", 86, 115, 16, 1, 2, 2, "robotics", "aluminum", "", 400},
  {"antiair", 45, 72, 4, 2, 0, 192, "flight", "", "", 140},
  {"sam", 65, 105, 6, 3, 0, 192, "guidance", "", "", 220},
  {"aircraftcarrier", 70, 0, 0, 4, 1, 256, "combinedarms", "oil", "", 360},
  {"camelrider", 47, 0, 0, 4, 0, 8, "stirrups", "", "", 84},
  {"journalist", 0, 0, 0, 4, 0, 1, "media", "", "", 90},
  {"autonomousinfantry", 112, 0, 0, 3, 0, 0, "ai", "", "", 290},
  {"swarmdrone", 36, 62, 10, 1, 2, 514, "ai", "", "", 125},
  {"qin_crossbow", 32, 46, 2, 2, 0, 0, "machinery", "", "crossbow", 72},
  {"han_cavalry", 39, 0, 0, 5, 0, 8, "horseback", "horses", "horseman", 58},
  {"xuanjia_knight", 54, 0, 0, 4, 0, 8, "stirrups", "horses", "knight", 88},
  {"wuju_guard", 49, 0, 0, 2, 0, 16, "apprenticeship", "iron", "manatarms", 75},
  {"hwacha", 24, 50, 2, 2, 0, 0, "machinery", "", "crossbow", 76},
  {"hatamoto_samurai", 50, 0, 0, 2, 0, 0, "apprenticeship", "iron", "manatarms", 78},
  {"hetairoi", 39, 0, 0, 4, 0, 8, "horseback", "horses", "horseman", 58},
  {"roman_legion", 42, 0, 0, 2, 0, 0, "ironwork", "iron", "swordsman", 60},
  {"praetorian_guard", 40, 0, 0, 2, 0, 0, "ironwork", "iron", "swordsman", 58},
  {"athenian_trireme", 34, 0, 0, 4, 1, 0, "sailing", "", "galley", 44},
  {"persian_immortal", 36, 32, 2, 2, 0, 0, "ironwork", "iron", "swordsman", 58},
  {"scythed_chariot", 38, 0, 0, 4, 0, 8, "horseback", "horses", "horseman", 56},
  {"ptolemaic_flagship", 35, 0, 0, 3, 1, 0, "sailing", "", "galley", 46},
  {"punt_expedition_ship", 31, 0, 0, 4, 1, 0, "sailing", "", "galley", 42},
  {"maryannu_chariot", 28, 36, 2, 4, 0, 8, "wheel", "", "horseman", 52},
  {"dharma_elephant", 48, 0, 0, 2, 0, 4, "militarytactics", "", "pikeman", 72},
  {"maurya_war_elephant", 43, 0, 0, 3, 0, 8, "horseback", "", "horseman", 64},
  {"mamluk_knight", 52, 0, 0, 4, 0, 8, "stirrups", "horses", "knight", 90},
  {"janissary", 62, 0, 0, 2, 0, 0, "gunpowder", "niter", "musket", 85},
  {"keshig", 42, 48, 2, 5, 0, 8, "castles", "horses", "courser", 82},
  {"mandekalu_cavalry", 51, 0, 0, 4, 0, 8, "stirrups", "horses", "knight", 88},
  {"zulu_impi", 47, 0, 0, 3, 0, 4, "militarytactics", "", "pikeman", 58},
  {"sea_dog", 57, 70, 3, 5, 1, 0, "steam", "niter", "frigate", 125},
  {"cossack", 75, 0, 0, 5, 0, 8, "militaryscience", "horses", "cavalry", 135},
  {"warakaq", 30, 44, 2, 3, 0, 0, "machinery", "", "crossbow", 74},
  {"great_person", 0, 0, 0, 3, 0, 1, "", "", "", 0},
  {"great_admiral", 0, 0, 0, 3, 1, 1, "", "", "", 0},
};

// Technology tree: key, era, cost, prerequisites
static const AdvanceSpec TECH_TABLE[] = {
  {"pottery", 0, 22, {}},
  {"animal", 0, 24, {}},
  {"mining", 0, 26, {}},
  {"sailing", 0, 30, {}},
  {"writing", 0, 38, {"pottery"}},
  {"archery", 0, 35, {"animal"}},
  {"irrigation", 0, 34, {"pottery"}},
  {"masonry", 0, 42, {"mining"}},
  {"bronze", 0, 48, {"mining"}},
  {"currency", 1, 65, {"writing"}},
  {"horseback", 1, 65, {"animal", "archery"}},
  {"ironwork", 1, 75, {"bronze"}},
  {"engineering", 1, 80, {"masonry", "archery"}},
  {"celestial", 1, 70, {"sailing", "astrology"}},
  {"education", 2, 110, {"currency", "engineering"}},
  {"apprenticeship", 2, 100, {"currency", "bronze"}},
  {"machinery", 2, 110, {"engineering", "ironwork"}},
  {"stirrups", 2, 115, {"horseback", "ironwork"}},
  {"printing", 3, 145, {"education", "machinery"}},
  {"gunpowder", 3, 150, {"apprenticeship", "stirrups"}},
  {"astronomy", 3, 160, {"education", "celestial"}},
  {"industrial", 4, 195, {"massproduction", "scientifictheory"}},
  {"ballistics", 4, 185, {"gunpowder", "machinery"}},
  {"steam", 4, 195, {"industrial", "metalcasting"}},
  {"electricity", 5, 230, {"steam", "scientifictheory"}},
  {"combustion", 5, 240, {"steam", "metalcasting"}},
  {"flight", 5, 250, {"electricity", "combustion"}},
  {"rocketry", 6, 280, {"flight", "refining"}},
  {"atomic", 6, 285, {"electricity", "scientifictheory"}},
  {"computers", 6, 310, {"radio", "mathematics"}},
  {"nanotech", 8, 360, {"rocketry", "atomic", "computers", "robotics"}},
  {"astrology", 0, 28, {}},
  {"wheel", 0, 38, {"mining"}},
  {"mathematics", 1, 65, {"currency"}},
  {"construction", 1, 72, {"masonry", "horseback"}},
  {"shipbuilding", 1, 78, {"sailing"}},
  {"militarytactics", 2, 98, {"mathematics", "bronze"}},
  {"buttress", 2, 105, {"shipbuilding", "mathematics"}},
  {"castles", 2, 120, {"buttress", "ironwork"}},
  {"cartography", 3, 135, {"buttress"}},
  {"banking", 3, 145, {"currency", "education"}},
  {"massproduction", 3, 165, {"apprenticeship", "machinery"}},
  {"siege", 3, 170, {"castles", "gunpowder"}},
  {"metalcasting", 3, 175, {"gunpowder", "machinery"}},
  {"scientifictheory", 4, 190, {"printing", "astronomy"}},
  {"militaryscience", 4, 205, {"ballistics", "militarytactics"}},
  {"sanitation", 4, 200, {"scientifictheory", "construction"}},
  {"rifling", 4, 215, {"militaryscience", "metalcasting"}},
  {"economics", 4, 210, {"banking", "scientifictheory"}},
  {"steel", 5, 235, {"rifling", "industrial"}},
  {"refining", 5, 245, {"combustion", "scientifictheory"}},
  {"radio", 5, 245, {"electricity", "scientifictheory"}},
  {"advflight", 6, 275, {"flight", "radio", "refining"}},
  {"combinedarms", 6, 290, {"steel", "refining"}},
  {"advballistics", 6, 300, {"ballistics", "combinedarms"}},
  {"nuclearfission", 6, 315, {"atomic", "scientifictheory"}},
  {"telecommunications", 7, 330, {"satellites", "internet"}},
  {"satellites", 6, 340, {"rocketry", "computers"}},
  {"lasers", 7, 350, {"atomic", "computers"}},
  {"robotics", 7, 360, {"computers", "steel", "guidance", "advflight"}},
  {"fusion", 8, 380, {"nuclearfission", "lasers"}},
  {"futuretech", 8, 420, {"nanotech", "fusion", "telecommunications", "agi"}},
  {"composites", 6, 310, {"combustion", "atomic"}},
  {"guidance", 7, 340, {"rocketry", "telecommunications"}},
  {"internet", 7, 335, {"computers", "radio"}},
  {"cybersecurity", 7, 340, {"internet"}},
  {"bigdata", 7, 345, {"internet", "satellites"}},
  {"genetics", 7, 340, {"computers", "sanitation"}},
  {"machinelearning", 7, 355, {"bigdata"}},
  {"ai", 8, 375, {"machinelearning", "robotics"}},
  {"quantum", 8, 385, {"bigdata", "lasers"}},
  {"neurotech", 8, 380, {"ai", "genetics"}},
  {"smartcity", 8, 370, {"ai", "telecommunications"}},
  {"agi", 8, 430, {"ai", "quantum", "neurotech"}},
};

static const AdvanceSpec CIVIC_TABLE[] = {
  {"code", 0, 18, {}},
  {"craftsmanship", 0, 30, {"code"}},
  {"trade", 0, 30, {"code"}},
  {"mysticism", 0, 32, {"trade"}},
  {"empire", 0, 46, {"trade"}},
  {"state", 1, 65, {"workforce", "empire"}},
  {"drama", 1, 62, {"empire"}},
  {"theology", 1, 88, {"drama", "mysticism"}},
  {"feudalism", 2, 98, {"state", "drama"}},
  {"civilservice", 2, 110, {"state", "trade"}},
  {"exploration", 3, 135, {"feudalism", "civilservice"}},
  {"humanism", 3, 150, {"drama", "civilservice"}},
  {"nationalism", 4, 180, {"exploration", "humanism"}},
  {"economy", 4, 195, {"exploration", "feudalism"}},
  {"ideology", 5, 235, {"nationalism", "economy"}},
  {"media", 5, 245, {"humanism", "economy"}},
  {"globalization", 7, 300, {"ideology", "media"}},
  {"militarytradition", 0, 35, {"craftsmanship"}},
  {"workforce", 0, 40, {"craftsmanship"}},
  {"games", 1, 65, {"workforce"}},
  {"defensive", 1, 75, {"games", "state"}},
  {"recordedhistory", 1, 75, {"drama", "state"}},
  {"training", 1, 85, {"militarytradition", "games"}},
  {"navaltradition", 2, 110, {"defensive", "trade"}},
  {"mercenaries", 2, 120, {"feudalism", "training"}},
  {"guilds", 2, 125, {"feudalism", "civilservice"}},
  {"monarchy", 3, 140, {"theology", "civilservice"}},
  {"divine", 3, 145, {"monarchy", "theology"}},
  {"reform", 3, 150, {"divine", "exploration"}},
  {"diplomacy", 3, 155, {"civilservice", "guilds"}},
  {"enlightenment", 3, 170, {"humanism", "diplomacy"}},
  {"opera", 4, 175, {"humanism", "enlightenment"}},
  {"colonialism", 4, 185, {"exploration", "diplomacy"}},
  {"urbanization", 4, 195, {"economy", "guilds"}},
  {"engineeringcorps", 4, 205, {"urbanization", "nationalism"}},
  {"naturalhistory", 4, 205, {"colonialism"}},
  {"conservation", 5, 215, {"naturalhistory"}},
  {"mobilization", 5, 245, {"nationalism", "engineeringcorps"}},
  {"suffrage", 5, 250, {"ideology", "urbanization"}},
  {"classstruggle", 5, 250, {"ideology", "guilds"}},
  {"totalitarian", 5, 250, {"ideology", "mobilization"}},
  {"coldwar", 6, 275, {"ideology", "mobilization"}},
  {"professional", 6, 285, {"media", "conservation"}},
  {"rapiddeployment", 6, 290, {"coldwar", "engineeringcorps"}},
  {"socialmedia", 7, 310, {"media", "coldwar"}},
  {"environmentalism", 7, 320, {"conservation", "globalization"}},
  {"nearfuture", 8, 345, {"globalization", "socialmedia"}},
  {"futurecivic", 8, 400, {"nearfuture", "environmentalism", "rapiddeployment", "posthuman"}},
  {"infosociety", 7, 315, {"media", "coldwar"}},
  {"opensource", 7, 320, {"infosociety"}},
  {"digitalsovereignty", 7, 325, {"infosociety", "rapiddeployment"}},
  {"attention", 7, 330, {"socialmedia", "professional"}},
  {"climateaccord", 7, 330, {"environmentalism"}},
  {"algorithmic", 8, 360, {"opensource", "digitalsovereignty"}},
  {"ubi", 8, 355, {"attention", "suffrage"}},
  {"posthuman", 8, 370, {"algorithmic", "climateaccord"}},
};

// Policy cards: key, slot type, unlocking civic
static const PolicySpec POLICY_TABLE[] = {
  {"discipline", "military", "code"},
  {"agoge", "military", "craftsmanship"},
  {"maneuver", "military", "militarytradition"},
  {"conscription", "military", "state"},
  {"bastions", "military", "defensive"},
  {"limes", "military", "defensive"},
  {"standingarmy", "military", "training"},
  {"chivalry", "military", "divine"},
  {"privateering", "military", "mercenaries"},
  {"grandarmy", "military", "nationalism"},
  {"levee", "military", "nationalism"},
  {"logistics", "military", "mobilization"},
  {"totalwar", "military", "totalitarian"},
  {"deterrence", "military", "coldwar"},
  {"specialforces", "military", "rapiddeployment"},
  {"activedefense", "military", "digitalsovereignty"},
  {"cyberbrigade", "military", "infosociety"},
  {"dronedoctrine", "military", "algorithmic"},
  {"urban", "economic", "code"},
  {"godking", "economic", "code"},
  {"agriculture", "economic", "craftsmanship"},
  {"craftsmen", "economic", "craftsmanship"},
  {"caravans", "economic", "trade"},
  {"landSurveyors", "economic", "empire"},
  {"colonization", "economic", "empire"},
  {"revelation", "economic", "mysticism"},
  {"natural", "economic", "state"},
  {"serfdom", "economic", "feudalism"},
  {"specialists", "economic", "civilservice"},
  {"apprentices", "economic", "guilds"},
  {"tithe", "economic", "theology"},
  {"triangular", "economic", "exploration"},
  {"capitalism", "economic", "economy"},
  {"heritage", "economic", "humanism"},
  {"publiceducation", "economic", "enlightenment"},
  {"rationalism", "economic", "ideology"},
  {"colonialoffice", "economic", "colonialism"},
  {"publicworks", "economic", "engineeringcorps"},
  {"fiveyearplan", "economic", "classstruggle"},
  {"collectivization", "economic", "classstruggle"},
  {"broadcasts", "economic", "media"},
  {"welfare", "economic", "suffrage"},
  {"internationaltrade", "economic", "globalization"},
  {"ecommerce", "economic", "infosociety"},
  {"gigeconomy", "economic", "attention"},
  {"carbontax", "economic", "climateaccord"},
  {"ubibasic", "economic", "ubi"},
  {"automation", "economic", "algorithmic"},
  {"embassies", "diplomatic", "trade"},
  {"diplomaticleague", "diplomatic", "state"},
  {"charismatic", "diplomatic", "civilservice"},
  {"mediation", "diplomatic", "diplomacy"},
  {"propaganda", "diplomatic", "nationalism"},
  {"culturalexchange", "diplomatic", "humanism"},
  {"nonaligned", "diplomatic", "coldwar"},
  {"collectiveaction", "diplomatic", "globalization"},
  {"softpower", "diplomatic", "attention"},
  {"datasovereignty", "diplomatic", "digitalsovereignty"},
  {"greendiplomacy", "diplomatic", "climateaccord"},
  {"publicresearch", "wildcard", "recordedhistory"},
  {"inspiration", "wildcard", "drama"},
  {"meritocracy", "wildcard", "civilservice"},
  {"patronage", "wildcard", "humanism"},
  {"thinktank", "wildcard", "enlightenment"},
  {"alignment", "wildcard", "algorithmic"},
  {"transhumanism", "wildcard", "posthuman"},
};

// Governments: key, unlocking civic, military/economic/diplomatic/wildcard slots
static const GovernmentSpec GOVERNMENT_TABLE[] = {
  {"chiefdom", "", 1, 1, 0, 0},
  {"republic", "state", 0, 2, 0, 1},
  {"oligarchy", "state", 1, 1, 0, 1},
  {"autocracy", "state", 2, 1, 0, 0},
  {"merchant", "exploration", 1, 2, 1, 0},
  {"monarchy", "monarchy", 2, 1, 0, 1},
  {"theocracy", "divine", 1, 2, 0, 1},
  {"democracy", "ideology", 1, 2, 1, 1},
  {"communism", "ideology", 2, 2, 0, 1},
  {"fascism", "ideology", 3, 1, 0, 1},
  {"digital", "nearfuture", 1, 2, 1, 2},
  {"synthetic", "nearfuture", 2, 2, 0, 2},
  {"technocracy", "algorithmic", 1, 3, 1, 2},
};

// World wonders: key, era, cost
static const WonderSpec WONDER_TABLE[] = {
  {"pyramids", 0, 100},
  {"greatlibrary", 1, 125},
  {"colosseum", 1, 130},
  {"oracle", 1, 110},
  {"observatory", 3, 180},
  {"forbidden", 3, 190},
  {"eiffel", 4, 230},
  {"oxford", 2, 210},
  {"stonehenge", 0, 90},
  {"hanging_gardens", 0, 95},
  {"halicarnassus", 0, 105},
  {"great_ziggurat", 0, 110},
  {"temple_of_artemis", 0, 110},
  {"knossos_palace", 0, 110},
  {"karnak", 0, 115},
  {"great_lighthouse", 1, 120},
  {"colossus", 1, 120},
  {"parthenon", 1, 130},
  {"petra", 1, 135},
  {"terracotta_army", 1, 140},
  {"mahabodhi_temple", 1, 140},
  {"teotihuacan_sun_pyramid", 1, 140},
  {"nalanda", 1, 140},
  {"pantheon_rome", 1, 140},
  {"weiyang_palace", 1, 145},
  {"hagia_sophia", 2, 160},
  {"mont_saint_michel", 2, 165},
  {"dayan_pagoda", 2, 165},
  {"chichen_itza", 2, 170},
  {"borobudur", 2, 170},
  {"great_zimbabwe", 2, 170},
  {"notre_dame", 2, 170},
  {"angkor_wat", 2, 175},
  {"himeji_castle", 2, 175},
  {"alhambra", 2, 180},
  {"torre_de_belem", 3, 175},
  {"taj_mahal", 3, 180},
  {"potala_palace", 3, 185},
  {"venetian_arsenal", 3, 190},
  {"st_peters", 3, 200},
  {"temple_of_heaven", 3, 210},
  {"sankore_madrasa", 3, 210},
  {"saint_basil", 3, 210},
  {"machu_picchu", 3, 215},
  {"topkapi_palace", 3, 215},
  {"hermitage", 4, 210},
  {"big_ben", 4, 215},
  {"ruhr_valley", 4, 220},
  {"statue_of_liberty", 4, 225},
  {"cristo_redentor", 4, 235},
  {"brandenburg_gate", 4, 260},
  {"louvre", 4, 260},
  {"summer_palace", 4, 260},
  {"brooklyn_bridge", 4, 265},
  {"mount_rushmore", 5, 250},
  {"broadway", 5, 255},
  {"panama_canal", 5, 260},
  {"golden_gate", 5, 270},
  {"empire_state", 5, 320},
  {"sagrada_familia", 5, 320},
  {"hoover_dam", 5, 330},
  {"sydney_opera", 6, 280},
  {"cern_lhc", 6, 420},
  {"burj_khalifa", 6, 420},
  {"bletchley_park", 5, 300},
  {"fast_telescope", 7, 460},
  {"three_gorges_dam", 7, 480},
  {"svalbard_vault", 7, 420},
  {"iter_reactor", 8, 520},
};

// ------------------------------------------------------------------------------------------
// 3. 目录索引
// ------------------------------------------------------------------------------------------
struct Catalog {
    std::unordered_map<std::string, const UnitSpec*> units;
    std::unordered_map<std::string, const AdvanceSpec*> techs, civics;
    std::unordered_map<std::string, const PolicySpec*> policies;
    std::unordered_map<std::string, const GovernmentSpec*> govs;
    std::unordered_map<std::string, int> wonderEra;
    std::unordered_map<std::string, std::vector<std::string>> techChildren, civicChildren;
    Catalog() {
        for (const auto& u : UNIT_TABLE) units[u.key] = &u;
        for (const auto& t : TECH_TABLE) { techs[t.key] = &t; for (const char* r : t.requires_) techChildren[r].push_back(t.key); }
        for (const auto& t : CIVIC_TABLE) { civics[t.key] = &t; for (const char* r : t.requires_) civicChildren[r].push_back(t.key); }
        for (const auto& p : POLICY_TABLE) policies[p.key] = &p;
        for (const auto& g : GOVERNMENT_TABLE) govs[g.key] = &g;
        for (const auto& w : WONDER_TABLE) wonderEra[w.key] = w.era;
    }
};
inline const Catalog& catalog() { static const Catalog c; return c; }
inline const UnitSpec* unitSpec(const std::string& type) {
    const auto& m = catalog().units; auto it = m.find(type); return it == m.end() ? nullptr : it->second;
}
inline bool unitHas(const std::string& type, int flag) { const UnitSpec* s = unitSpec(type); return s && (s->flags & flag); }
inline std::string baseUnit(const std::string& type) {
    const UnitSpec* s = unitSpec(type);
    return (s && s->replaces && *s->replaces) ? std::string(s->replaces) : type;
}

// ------------------------------------------------------------------------------------------
// 4. 本驱动自己的价值判断（手工设定，与内置 AI 无关）
// ------------------------------------------------------------------------------------------
// 科技基础价值：经济骨干（学院/商业/工业/实验室）、关键兵种跃迁和太空线最高。
static const std::pair<const char*, double> TECH_VALUE[] = {
    {"pottery", 38}, {"animal", 30}, {"mining", 46}, {"sailing", 14}, {"writing", 72}, {"archery", 36},
    {"irrigation", 30}, {"masonry", 40}, {"bronze", 56}, {"astrology", 12}, {"wheel", 22},
    {"currency", 64}, {"horseback", 40}, {"ironwork", 52}, {"engineering", 56}, {"celestial", 26},
    {"mathematics", 50}, {"construction", 30}, {"shipbuilding", 18},
    {"education", 82}, {"apprenticeship", 78}, {"machinery", 62}, {"stirrups", 58}, {"militarytactics", 34},
    {"buttress", 36}, {"castles", 50},
    {"printing", 46}, {"gunpowder", 60}, {"astronomy", 56}, {"cartography", 22}, {"banking", 58},
    {"massproduction", 50}, {"siege", 38}, {"metalcasting", 44},
    {"industrial", 84}, {"ballistics", 56}, {"steam", 46}, {"scientifictheory", 72}, {"militaryscience", 54},
    {"sanitation", 52}, {"rifling", 58}, {"economics", 50},
    {"electricity", 84}, {"combustion", 62}, {"flight", 56}, {"steel", 54}, {"refining", 46}, {"radio", 40},
    {"rocketry", 96}, {"atomic", 52}, {"computers", 72}, {"advflight", 44}, {"combinedarms", 58},
    {"advballistics", 40}, {"nuclearfission", 30}, {"satellites", 100}, {"composites", 50},
    {"telecommunications", 42}, {"lasers", 76}, {"robotics", 98}, {"guidance", 38}, {"internet", 44},
    {"cybersecurity", 22}, {"bigdata", 50}, {"genetics", 34}, {"machinelearning", 40},
    {"nanotech", 110}, {"fusion", 70}, {"futuretech", 30}, {"ai", 46}, {"quantum", 38}, {"neurotech", 26},
    {"smartcity", 32}, {"agi", 30},
};
// 新兵种对应的科技：开战或备战时额外加权。
static const char* const MILITARY_TECHS[] = {
    "bronze", "archery", "horseback", "ironwork", "engineering", "machinery", "stirrups", "castles", "militarytactics",
    "gunpowder", "ballistics", "siege", "militaryscience", "rifling", "steel", "combustion", "flight", "combinedarms",
    "advballistics", "composites", "advflight", "robotics", "rocketry", "ai"
};
static const char* const SPACE_TECHS[] = {"rocketry", "satellites", "robotics", "nanotech", "lasers", "fusion", "computers", "atomic"};

static const std::pair<const char*, double> CIVIC_VALUE[] = {
    {"craftsmanship", 46}, {"trade", 44}, {"mysticism", 12}, {"empire", 48}, {"state", 72}, {"drama", 24},
    {"theology", 16}, {"feudalism", 42}, {"civilservice", 58}, {"exploration", 36}, {"humanism", 28},
    {"nationalism", 44}, {"economy", 46}, {"ideology", 62}, {"media", 28}, {"globalization", 36},
    {"militarytradition", 40}, {"workforce", 62}, {"games", 26}, {"defensive", 34}, {"recordedhistory", 58},
    {"training", 28}, {"navaltradition", 12}, {"mercenaries", 34}, {"guilds", 48}, {"monarchy", 20},
    {"divine", 8}, {"reform", 10}, {"diplomacy", 24}, {"enlightenment", 58}, {"opera", 18}, {"colonialism", 28},
    {"urbanization", 42}, {"engineeringcorps", 52}, {"naturalhistory", 12}, {"conservation", 14},
    {"mobilization", 44}, {"suffrage", 28}, {"classstruggle", 46}, {"totalitarian", 38}, {"coldwar", 44},
    {"professional", 18}, {"rapiddeployment", 38}, {"socialmedia", 30}, {"environmentalism", 28},
    {"nearfuture", 48}, {"futurecivic", 20}, {"infosociety", 30}, {"opensource", 40}, {"digitalsovereignty", 14},
    {"attention", 20}, {"climateaccord", 14}, {"algorithmic", 54}, {"ubi", 18}, {"posthuman", 30},
};
static const char* const MILITARY_CIVICS[] = {"militarytradition", "defensive", "mercenaries", "nationalism", "mobilization", "totalitarian", "rapiddeployment", "training"};

// 奇观：只追少数对胜负影响大的（科研、产能、宜居、政策槽、战争）。
static const std::pair<const char*, double> WONDER_VALUE[] = {
    {"pyramids", 52}, {"greatlibrary", 46}, {"colosseum", 40}, {"observatory", 58}, {"forbidden", 56},
    {"eiffel", 48}, {"oxford", 70}, {"hanging_gardens", 50}, {"temple_of_artemis", 34}, {"colossus", 46},
    {"terracotta_army", 40}, {"angkor_wat", 48}, {"alhambra", 50}, {"himeji_castle", 38}, {"big_ben", 46},
    {"ruhr_valley", 62}, {"brandenburg_gate", 52}, {"empire_state", 50}, {"cern_lhc", 82}, {"bletchley_park", 46},
    {"machu_picchu", 54}, {"hoover_dam", 52}, {"statue_of_liberty", 30}, {"mount_rushmore", 36}, {"karnak", 30},
    {"teotihuacan_sun_pyramid", 40}, {"weiyang_palace", 38}, {"nalanda", 46}, {"sankore_madrasa", 44},
    {"great_zimbabwe", 36}, {"three_gorges_dam", 44}, {"iter_reactor", 50}, {"fast_telescope", 46},
    {"topkapi_palace", 34}, {"petra", 30}, {"great_lighthouse", 18}, {"venetian_arsenal", 16},
    {"knossos_palace", 24}, {"notre_dame", 28}, {"temple_of_heaven", 30}, {"summer_palace", 26},
    {"brooklyn_bridge", 32}, {"burj_khalifa", 30}, {"svalbard_vault", 20},
};

template <size_t N>
inline double lookupValue(const std::pair<const char*, double> (&table)[N], const std::string& key, double fallback) {
    for (const auto& e : table) if (key == e.first) return e.second;
    return fallback;
}
template <size_t N>
inline bool inList(const char* const (&list)[N], const std::string& key) {
    for (const char* e : list) if (key == e) return true;
    return false;
}

// ------------------------------------------------------------------------------------------
// 5. 世界模型
// ------------------------------------------------------------------------------------------
constexpr int NO_OWNER = -9999;
constexpr float INF = 1e9f;

struct Tile {
    bool known = false;
    int id = -1;
    std::string terrain, feature, resource, improvement, district;
    int owner = NO_OWNER, cityId = -1, cityState = -1, districtCity = -1;
    bool hill = false, river = false, visible = false, water = false, mountain = false;
    bool pillaged = false, road = false, ruin = false, camp = false, village = false, wonderSite = false, fort = false;
    double food = 0, prod = 0, gold = 0, sci = 0, cul = 0, faith = 0;
};

struct Unit {
    int id = -1, owner = NO_OWNER, tile = -1, range = 1, level = 0, charges = 0, linked = -1;
    std::string type, base, domain;
    const UnitSpec* spec = nullptr;
    double hp = 100, maxHp = 100, moves = 0, strength = 0, rangedStr = 0;
    bool acted = false, fortified = false, embarked = false, ranged = false, siege = false, canCapture = false, civilian = false;
    bool greatPerson = false, garrisonThreat = false, inCarrier = false;
    double hpFrac() const { return maxHp > 0 ? hp / maxHp : 1.0; }
    double power() const { return std::max(strength, rangedStr) * hpFrac(); }
};

struct City {
    int id = -1, owner = NO_OWNER, tile = -1, pop = 0, growthTurns = 99;
    std::string name, prodItem;
    bool capital = false, underSiege = false, coastal = false, hasCampus = false;
    double hp = 200, walls = 0, loyalty = 100, netFood = 0, prodYield = 0, sciYield = 0, goldYield = 0, culYield = 0;
    double housing = 0, amenities = 0, storedProduction = 0, prodProgress = 0, prodCost = 0;
    std::set<std::string> buildings;
    std::vector<std::pair<std::string, int>> districts;
    std::vector<int> worked;
    bool hasBuilding(const std::string& b) const { return buildings.count(b) > 0; }
    bool hasDistrict(const std::string& d) const { for (auto& x : districts) if (x.first == d) return true; return false; }
};

struct ForeignCity {
    int id = -1, owner = NO_OWNER, tile = -1, pop = 0, wallLevel = 0;
    double hp = 200, walls = 0;
    bool capital = false, visible = false, cityState = false;
};

struct Rival {
    int id = -1;
    bool alive = true, war = false, alliance = false, friendly = false, openBorders = false;
    std::string status;
    double score = 0, observedPower = 0, estimatedPower = 0;
    int era = 0, knownCities = 0, spaceStage = 0, sinceTurn = 0, techCount = 0;
    double grievances = 0, cultureRatio = 0, religionRatio = 0;
    int diplomacyPoints = 0;
    bool canDeclare = false, canMakePeace = false;
    int nearestCityDist = 999;
};

inline int hexDistanceRaw(int q1, int r1, int q2, int r2, int width, bool wrap) {
    auto d = [&](int shift) { return (std::abs(q1 - q2 - shift) + std::abs(r1 - r2) + std::abs(q1 + r1 - q2 - r2 - shift)) / 2; };
    if (!wrap || width <= 0) return d(0);
    return std::min({d(0), d(width), d(-width)});
}

inline double combatDamage(double attack, double defense) {
    // 战斗伤害的近似估计（仅用于没有引擎预估时的威胁评估）
    return 30.0 * std::exp(0.04 * (attack - defense));
}

inline double noise01(uint32_t a, uint32_t b, uint32_t c) {
    uint32_t x = a * 2654435761u ^ (b + 0x9E3779B9u) * 2246822519u ^ (c + 0x7F4A7C15u) * 3266489917u;
    x ^= x >> 15; x *= 0x2C1B3C6Du; x ^= x >> 12; x *= 0x297A2D39u; x ^= x >> 15;
    return (x % 100000) / 100000.0;
}


// ------------------------------------------------------------------------------------------
// 6. 决策核心
// ------------------------------------------------------------------------------------------
struct Hostile { int id, owner, tile, reach; double attack, defense, hp; bool ranged, civilian, siege; std::string type; };
struct CityState { int id = -1, tile = -1, suzerain = -1, myEnvoys = 0, topOther = 0; bool war = false, captured = false; std::string type; std::vector<int> territory; };
struct Site { int tile = -1; double score = -1e9; };

enum FieldMode { F_LAND_MIL = 0, F_LAND_CIV = 1, F_SEA = 2, F_LAND_EMBARK = 3 };

class Brain {
public:
    explicit Brain(const JV& obs) : obs_(obs) {}

    JV run() {
        const bool prof = std::getenv("LEV_PROF") != nullptr;
        auto t0 = std::chrono::steady_clock::now();
        auto stage = [&](const char* name, auto&& fn) {
            auto a = std::chrono::steady_clock::now();
            fn();
            if (prof) std::cerr << name << " " << std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - a).count() << "ms\n";
        };
        stage("load", [&] { load(); });
        stage("analyze", [&] { analyze(); });
        stage("strategy", [&] { planStrategy(); });
        stage("research", [&] { decideResearch(); decideCivic(); decidePolitics(); });
        stage("court", [&] { decideCityStates(); decideCongress(); decideEspionage(); decideGovernors(); decideMisc(); });
        stage("production", [&] { decideProduction(); decidePurchases(); });
        stage("units", [&] { decideUnits(); });
        stage("diplomacy", [&] { decideDiplomacy(); decideTrade(); });
        JV out = assemble();
        if (prof) std::cerr << "total " << std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count() << "ms\n";
        return out;
    }

private:
    const JV& obs_;
    JV memIn_, mem_;
    int me_ = 0, turn_ = 1, pass_ = 0, W_ = 1, H_ = 1, era_ = 0, maxTurns_ = 500;
    bool wrap_ = false, realtime_ = false, canEmbark_ = false;
    double now_ = 0;
    std::vector<Tile> tiles_;
    std::vector<Unit> units_, foreign_;
    std::vector<City> cities_;
    std::vector<ForeignCity> fcities_;
    std::map<int, Rival> rivals_;
    std::map<int, CityState> cityStates_;
    std::unordered_map<int, int> unitIdx_, cityIdx_, foreignIdx_;
    std::unordered_set<int> ownUnitTiles_, foreignUnitTiles_;
    std::unordered_set<std::string> techs_, civics_;
    std::string government_, research_, civic_;
    std::vector<std::string> policies_, slots_;
    bool politicsFree_ = false;
    double goldLeft_ = 0;
    double gold_ = 0, faith_ = 0, netGold_ = 0, upkeep_ = 0, grossGold_ = 0, arrears_ = 0, committedGold_ = 0;
    double yScience_ = 0, yCulture_ = 0, yProd_ = 0, yFood_ = 0, yGold_ = 0;
    int tradeCapacity_ = 0, tradeRoutes_ = 0, traderSlots_ = 0, spaceStage_ = 0;
    std::map<std::string, double> stockAvail_;

    // 合法动作分组
    std::unordered_map<int, std::vector<const JV*>> unitActs_, produceActs_, purchaseActs_;
    std::map<std::string, std::vector<const JV*>> byType_;

    // 分析结果
    std::vector<Hostile> hostiles_;
    std::vector<Site> sites_;
    double myPower_ = 0, myLandPower_ = 0, mySeaPower_ = 0;
    int military_ = 0, landMilitary_ = 0, siegeUnits_ = 0, settlers_ = 0, builders_ = 0, traders_ = 0, scouts_ = 0, medics_ = 0;
    int settlersQueued_ = 0, buildersQueued_ = 0, militaryQueued_ = 0, siegeQueued_ = 0, tradersQueued_ = 0;
    std::unordered_map<int, double> cityThreat_, cityDefense_;
    double maxThreatRatio_ = 0;
    bool atWar_ = false, homeInDanger_ = false;
    int warTarget_ = -1, objectiveCity_ = -1, stagingTile_ = -1;
    bool prepWar_ = false, expansion_ = true, spaceRace_ = false;
    int targetCities_ = 6;
    std::string mode_ = "build";   // build / prep / war / defend / space
    double leaderScore_ = 0, myScore_ = 0;
    int leaderId_ = -1;
    std::unordered_map<std::string, int> ownedCounts_;   // existing units by base type
    std::set<int> killed_;                               // 本次响应计划击杀的目标
    std::unordered_map<int, double> allocated_;          // 目标单位/城市已分配伤害
    std::unordered_map<int, double> cityAllocated_;

    // 输出
    struct Order { JV action; double priority; int seq; };
    std::vector<Order> orders_;
    std::unordered_set<int> usedUnits_, usedCities_, claimed_, vacated_;
    int seq_ = 0;

    // 路径场缓存
    std::map<std::pair<int, std::vector<int>>, std::vector<float>> fieldCache_;

    // ----------------------------------------------------------------------------------
    // 几何
    // ----------------------------------------------------------------------------------
    int qOf(int id) const { int row = id / W_, col = id % W_; return col - (row >> 1); }
    int rOf(int id) const { return id / W_; }
    bool validTile(int id) const { return id >= 0 && id < W_ * H_; }
    int dist(int a, int b) const {
        if (!validTile(a) || !validTile(b)) return 999;
        return hexDistanceRaw(qOf(a), rOf(a), qOf(b), rOf(b), W_, wrap_);
    }
    int tileAt(int col, int row) const {
        if (row < 0 || row >= H_) return -1;
        if (wrap_) { col %= W_; if (col < 0) col += W_; }
        else if (col < 0 || col >= W_) return -1;
        return row * W_ + col;
    }
    void neighbors(int id, std::array<int, 6>& out) const {
        static const int DQ[6] = {1, -1, 0, 0, 1, -1}, DR[6] = {0, 0, 1, -1, -1, 1};
        int q = qOf(id), r = rOf(id);
        for (int i = 0; i < 6; ++i) {
            int nr = r + DR[i], nq = q + DQ[i];
            out[i] = (nr < 0 || nr >= H_) ? -1 : tileAt(nq + (nr >> 1), nr);
        }
    }
    template <class F> void forRadius(int center, int radius, F&& fn) const {
        if (!validTile(center)) return;
        int cq = qOf(center), cr = rOf(center);
        for (int dr = -radius; dr <= radius; ++dr) {
            int r = cr + dr; if (r < 0 || r >= H_) continue;
            for (int dq = std::max(-radius, -dr - radius); dq <= std::min(radius, -dr + radius); ++dq) {
                int q = cq + dq, id = tileAt(q + (r >> 1), r);
                if (id >= 0) fn(id, (std::abs(dq) + std::abs(dr) + std::abs(dq + dr)) / 2);
            }
        }
    }
    const Tile& T(int id) const { static const Tile none; return validTile(id) ? tiles_[id] : none; }
    bool coastalTile(int id) const {
        std::array<int, 6> nb; neighbors(id, nb);
        for (int n : nb) if (n >= 0 && T(n).known && T(n).water) return true;
        return false;
    }

    // ----------------------------------------------------------------------------------
    // 读取观测
    // ----------------------------------------------------------------------------------
    static void readUnit(const JV& u, Unit& x) {
        x.id = u["id"].in(-1); x.owner = u["owner"].in(NO_OWNER); x.type = u["type"].str(); x.tile = u["tile"].in(-1);
        x.base = u["baseItem"].str(); if (x.base.empty()) x.base = baseUnit(x.type);
        x.spec = unitSpec(x.type); if (!x.spec) x.spec = unitSpec(x.base);
        x.hp = u["hp"].num(100); x.maxHp = u["maxHp"].num(100); x.moves = u["moves"].num(0);
        x.acted = u["acted"].flag(); x.fortified = u["fortified"].flag(); x.embarked = u["embarked"].flag();
        x.level = u["level"].in(0); x.charges = u["charges"].in(0); x.linked = u["linkedUnit"].in(-1);
        x.domain = u["domain"].str(); x.greatPerson = !u["greatPerson"].null() && u.has("greatPerson");
        x.garrisonThreat = u["garrisonThreat"].flag(); x.inCarrier = !u["carrierId"].null() && u.has("carrierId");
        const UnitSpec* s = x.spec;
        if (x.domain.empty()) x.domain = s ? (s->domain == 1 ? "sea" : s->domain == 2 ? "air" : "land") : "land";
        x.strength = u["strength"].num(s ? s->strength : 0);
        x.rangedStr = s ? s->ranged : 0;
        x.range = u["range"].in(s ? std::max(1, s->range) : 1);
        x.ranged = u.has("ranged") ? u["ranged"].flag() : (s && s->ranged > 0);
        x.siege = u.has("siege") ? u["siege"].flag() : (s && (s->flags & U_SIEGE));
        x.canCapture = u["canCapture"].flag();
        x.civilian = s ? (s->flags & U_CIVILIAN) != 0 : (x.strength <= 0);
        if (x.greatPerson || x.type == "great_person" || x.type == "great_admiral") x.civilian = true;
    }

    void load() {
        const JV& world = obs_["world"];
        W_ = std::max(1, world["width"].in(1)); H_ = std::max(1, world["height"].in(1)); wrap_ = world["wrapX"].flag();
        turn_ = obs_["turn"].in(1); maxTurns_ = obs_["maxTurns"].in(500);
        realtime_ = obs_["playMode"].str() == "realtime";
        now_ = obs_["realtime"]["time"].num(turn_ * 20.0);
        const JV& p = obs_["player"];
        me_ = p["id"].in(0);
        gold_ = p["gold"].num(); faith_ = p["faith"].num(); committedGold_ = p["committedGold"].num();
        goldLeft_ = gold_ - committedGold_;
        for (const auto& t : p["techs"].a) techs_.insert(t.str());
        for (const auto& t : p["civics"].a) civics_.insert(t.str());
        canEmbark_ = techs_.count("shipbuilding") > 0;
        government_ = p["government"].str(); research_ = p["research"].str(); civic_ = p["civic"].str();
        for (const auto& x : p["policies"].a) policies_.push_back(x.str());
        for (const auto& x : p["politics"]["slots"].a) slots_.push_back(x.str());
        politicsFree_ = p["politics"]["free"].flag();
        const JV& fin = p["finance"];
        upkeep_ = fin["projectedUpkeep"].num(fin["upkeep"].num());
        grossGold_ = fin["grossGold"].num(p["yields"]["gold"].num() + upkeep_);
        netGold_ = fin["projectedNet"].num(fin["netGold"].num(p["yields"]["gold"].num()));
        arrears_ = fin["arrears"].num();
        const JV& y = p["yields"];
        yScience_ = y["science"].num(); yCulture_ = y["culture"].num(); yProd_ = y["production"].num(); yFood_ = y["food"].num(); yGold_ = y["gold"].num();
        tradeCapacity_ = p["tradeCapacity"].in(0); tradeRoutes_ = p["tradeRoutes"].in(0); traderSlots_ = p["traderSlots"].in(0);
        spaceStage_ = p["spaceStage"].in(0);
        for (const auto& kv : p["strategicStock"]["available"].o) stockAvail_[kv.first] = kv.second.num();
        myScore_ = p["victory"]["score"].num();

        // 地块
        tiles_.assign(static_cast<size_t>(W_) * H_, Tile());
        for (const auto& t : obs_["tiles"].a) {
            int id = t["id"].in(-1); if (!validTile(id) || t["hidden"].flag()) continue;
            Tile& x = tiles_[id];
            x.known = true; x.id = id; x.terrain = t["terrain"].str(); x.feature = t["feature"].str(); x.resource = t["resource"].str();
            x.improvement = t["improvement"].str(); x.hill = t["hill"].flag(); x.river = t["river"].flag(); x.visible = t["visible"].flag();
            x.water = x.terrain == "coast" || x.terrain == "ocean" || x.terrain == "lake";
            x.mountain = x.terrain == "mountain";
            x.owner = t["owner"].null() ? NO_OWNER : t["owner"].in(NO_OWNER);
            x.cityId = t["cityId"].null() ? -1 : t["cityId"].in(-1);
            x.cityState = t.has("cityStateTerritory") && !t["cityStateTerritory"].null() ? t["cityStateTerritory"].in(-1) : -1;
            if (t.has("cityState") && !t["cityState"].null()) x.cityState = t["cityState"].in(x.cityState);
            if (t["district"].t == JV::Obj) { x.district = t["district"]["item"].str(); x.districtCity = t["district"]["city"].in(-1); }
            x.pillaged = t["pillaged"].flag(); x.road = t["road"].flag(); x.ruin = t["ruin"].flag(); x.camp = t["camp"].flag();
            x.village = t["village"].flag(); x.wonderSite = t.has("naturalWonder") && !t["naturalWonder"].null() && !(t["naturalWonder"].t == JV::Bool && !t["naturalWonder"].b);
            x.fort = !t["fort"].null() && t.has("fort");
            const JV& yy = t["yields"];
            x.food = yy["food"].num(); x.prod = yy["production"].num(); x.gold = yy["gold"].num();
            x.sci = yy["science"].num(); x.cul = yy["culture"].num(); x.faith = yy["faith"].num();
        }

        // 本方城市
        for (const auto& c : obs_["cities"].a) {
            City x; x.id = c["id"].in(-1); x.owner = me_; x.tile = c["tile"].in(-1); x.name = c["name"].str(); x.pop = c["population"].in(1);
            x.prodItem = c["production"].t == JV::Obj ? c["production"]["item"].str() : "";
            x.prodProgress = c["production"]["progress"].num(0); x.prodCost = c["production"]["cost"].num(0);
            x.capital = c["isCapital"].flag(); x.underSiege = c["underSiege"].flag();
            x.hp = c["hp"].num(200); x.walls = c["walls"].num(0); x.loyalty = c["loyalty"].num(100);
            x.storedProduction = c["storedProduction"].num();
            for (const auto& b : c["buildings"].a) x.buildings.insert(b.str());
            for (const auto& d : c["districts"].a) x.districts.push_back({d["item"].str(), d["tile"].in(-1)});
            for (const auto& w : c["worked"].a) x.worked.push_back(w.in(-1));
            const JV& cy = c["yields"];
            x.netFood = cy["netFood"].num(cy["food"].num()); x.prodYield = cy["production"].num(); x.sciYield = cy["science"].num();
            x.goldYield = cy["gold"].num(); x.culYield = cy["culture"].num(); x.housing = cy["housing"].num(x.pop + 2); x.amenities = cy["amenities"].num();
            x.growthTurns = c["growthStatus"]["turns"].in(99);
            x.coastal = coastalTile(x.tile);
            x.hasCampus = x.hasDistrict("campus");
            cityIdx_[x.id] = static_cast<int>(cities_.size());
            cities_.push_back(std::move(x));
        }
        // 本方单位
        for (const auto& u : obs_["units"].a) {
            Unit x; readUnit(u, x); if (x.id < 0) continue; x.owner = me_;
            unitIdx_[x.id] = static_cast<int>(units_.size());
            if (validTile(x.tile) && !x.inCarrier) ownUnitTiles_.insert(x.tile);
            units_.push_back(std::move(x));
        }
        // 可见外国单位
        for (const auto& u : obs_["enemies"].a) {
            Unit x; readUnit(u, x); if (x.id < 0) continue;
            foreignIdx_[x.id] = static_cast<int>(foreign_.size());
            if (validTile(x.tile)) foreignUnitTiles_.insert(x.tile);
            foreign_.push_back(std::move(x));
        }
        // 对手
        for (const auto& o : obs_["opponents"].a) {
            Rival r; r.id = o["id"].in(-1); if (r.id < 0) continue;
            r.alive = o["alive"].flag(true); r.score = o["score"].num(o["victory"]["score"].num());
            r.era = o["era"].in(0); r.spaceStage = o["victory"]["science"]["stage"].in(0);
            const JV& cv = o["victory"]["culture"];
            r.cultureRatio = cv["tourism"].num(0) / std::max(1.0, cv["target"].num(1));
            r.religionRatio = o["victory"]["religion"]["converted"].num(0) / std::max(1.0, o["victory"]["religion"]["total"].num(1));
            r.diplomacyPoints = o["victory"]["diplomacy"]["points"].in(0);
            const JV& rel = o["relation"];
            r.status = rel["status"].str(); r.war = r.status == "war"; r.alliance = r.status == "alliance";
            r.openBorders = rel["openBorders"].flag(); r.sinceTurn = rel["since"].in(0); r.grievances = rel["grievances"].num();
            r.friendly = rel["friendUntil"].num(0) > now_ || r.alliance;
            for (const auto& c : o["cities"].a) {
                ForeignCity f; f.id = c["id"].in(-1); f.owner = r.id; f.tile = c["tile"].in(-1); f.pop = c["population"].in(1);
                f.hp = c["hp"].num(200); f.walls = c["walls"].num(0); f.wallLevel = c["wallLevel"].in(0); f.visible = true;
                addForeignCity(f);
            }
            rivals_[r.id] = r;
        }
        for (const auto& c : obs_["rememberedCities"].a) {
            ForeignCity f; f.id = c["id"].in(-1); f.owner = c["owner"].in(NO_OWNER); if (f.owner == me_ || f.id < 0) continue;
            f.tile = c["tile"].in(-1); f.capital = c["isCapital"].flag();
            const JV& ap = c["appearance"]; f.pop = ap["population"].in(1); f.wallLevel = ap["wallLevel"].in(0);
            f.walls = ap["wallIntegrity"].num(0) > 0 ? 100.0 * ap["wallLevel"].in(0) * ap["wallIntegrity"].num(0) : 0;
            addForeignCity(f);
        }
        for (const auto& c : obs_["freeCities"].a) {
            ForeignCity f; f.id = c["id"].in(-1); f.owner = c["owner"].in(-2); f.tile = c["tile"].in(-1); f.pop = c["population"].in(1);
            f.hp = c["hp"].num(200); f.walls = c["walls"].num(0); f.visible = true; addForeignCity(f);
        }
        for (const auto& s : obs_["cityStates"]["states"].a) {
            CityState cs; cs.id = s["id"].in(-1); cs.tile = s["tile"].in(-1); cs.type = s["type"].str();
            cs.suzerain = s["suzerain"].null() ? -1 : s["suzerain"].in(-1); cs.captured = !s["capturedBy"].null();
            for (const auto& w : s["wars"].a) if (w.in(-1) == me_) cs.war = true;
            for (const auto& kv : s["envoys"].o) { int pid = std::atoi(kv.first.c_str()); int n = kv.second.in(0); if (pid == me_) cs.myEnvoys = n; else cs.topOther = std::max(cs.topOther, n); }
            for (const auto& t : s["territory"].a) cs.territory.push_back(t.in(-1));
            cityStates_[cs.id] = cs;
            if (cs.tile >= 0 && !cs.captured) { ForeignCity f; f.id = -1000 - cs.id; f.owner = -cs.id - 1; f.tile = cs.tile; f.cityState = true; f.hp = s["hp"].num(200); addForeignCity(f); }
        }

        // 合法动作
        for (const auto& a : obs_["legalActions"].a) {
            const std::string& type = a["type"].str();
            byType_[type].push_back(&a);
            if (a.has("unit") && type != "trade" && type != "relocateTrader") unitActs_[a["unit"].in(-1)].push_back(&a);
            if (type == "produce") produceActs_[a["city"].in(-1)].push_back(&a);
            if (type == "purchase") purchaseActs_[a["city"].in(-1)].push_back(&a);
        }
        for (const auto* a : byType_["war"]) { auto it = rivals_.find((*a)["player"].in(-1)); if (it != rivals_.end()) it->second.canDeclare = true; }
        for (const auto* a : byType_["peace"]) { auto it = rivals_.find((*a)["player"].in(-1)); if (it != rivals_.end()) it->second.canMakePeace = true; }

        // 记忆
        memIn_ = obs_["memory"].t == JV::Obj ? obs_["memory"] : JV::obj();
        if (memIn_["lv"].in(0) != 1) memIn_ = JV::obj();
        pass_ = memIn_["t"].in(-1) == turn_ ? memIn_["p"].in(0) + 1 : 0;
        mem_ = JV::obj();
        mem_.put("lv", JV(1)); mem_.put("t", JV(turn_)); mem_.put("p", JV(pass_));
    }

    void addForeignCity(const ForeignCity& f) {
        if (f.tile < 0) return;
        for (auto& e : fcities_) if (e.tile == f.tile) {
            if (f.visible) { e.hp = f.hp; e.walls = f.walls; e.visible = true; e.owner = f.owner; }
            if (f.capital) e.capital = true;
            if (f.wallLevel > e.wallLevel) e.wallLevel = f.wallLevel;
            if (e.id < 0 && f.id >= 0) e.id = f.id;
            return;
        }
        fcities_.push_back(f);
    }

    // ----------------------------------------------------------------------------------
    // 敌我关系
    // ----------------------------------------------------------------------------------
    bool hostileOwner(int owner) const {
        if (owner == me_ || owner == NO_OWNER) return false;
        if (owner == -1) return true;                       // 蛮族
        if (owner <= -2) {                                  // 城邦：-id-1
            auto it = cityStates_.find(-owner - 1);
            return it != cityStates_.end() && it->second.war;
        }
        auto it = rivals_.find(owner);
        return it != rivals_.end() && it->second.war;
    }
    bool passableTerritory(int tile, bool military) const {
        const Tile& t = T(tile);
        if (!t.known) return true;
        if (t.cityState >= 0) { auto it = cityStates_.find(t.cityState); return it != cityStates_.end() && it->second.war; }
        if (t.owner == NO_OWNER || t.owner == me_) return true;
        if (t.owner < 0) return hostileOwner(t.owner);
        auto it = rivals_.find(t.owner);
        if (it == rivals_.end()) return false;
        if (it->second.war) return true;
        if (it->second.openBorders || it->second.alliance) return true;
        (void)military;
        return false;
    }
    const ForeignCity* foreignCityAt(int tile) const { for (const auto& f : fcities_) if (f.tile == tile) return &f; return nullptr; }
    const City* myCityAt(int tile) const { for (const auto& c : cities_) if (c.tile == tile) return &c; return nullptr; }
    City* myCity(int id) { auto it = cityIdx_.find(id); return it == cityIdx_.end() ? nullptr : &cities_[it->second]; }
    Unit* myUnit(int id) { auto it = unitIdx_.find(id); return it == unitIdx_.end() ? nullptr : &units_[it->second]; }
    const Unit* foreignUnit(int id) const { auto it = foreignIdx_.find(id); return it == foreignIdx_.end() ? nullptr : &foreign_[it->second]; }
    int nearestMyCityDist(int tile) const { int best = 999; for (const auto& c : cities_) best = std::min(best, dist(tile, c.tile)); return best; }
    const City* nearestMyCity(int tile) const { const City* b = nullptr; int bd = 9999; for (const auto& c : cities_) { int d = dist(tile, c.tile); if (d < bd) { bd = d; b = &c; } } return b; }

    // ----------------------------------------------------------------------------------
    // 威胁估计（只用可见单位与公开规则数值）
    // ----------------------------------------------------------------------------------
    // 城市射击强度约为 35 + 拥有者科技数；对手科技数未知，用自身科技数近似
    double cityStrikeStrength() const { return 35.0 + 0.9 * static_cast<double>(techs_.size()); }
    double incoming(int tile, double defense, int ignoreUnit = -1) const {
        double total = 0;
        for (const auto& h : hostiles_) {
            if (h.civilian || h.id == ignoreUnit || killed_.count(h.id)) continue;
            int d = dist(h.tile, tile);
            if (d > h.reach) continue;
            double att = h.attack * (0.35 + 0.65 * h.hp / 100.0);
            total += combatDamage(att, defense) * (d <= 1 ? 1.0 : 0.85);
        }
        for (const auto& f : fcities_) {
            if (!hostileOwner(f.owner) || f.cityState) continue;
            if (dist(f.tile, tile) <= 2) total += combatDamage(cityStrikeStrength(), defense) * 0.8;
        }
        return total;
    }
    int adjacentHostiles(int tile) const {
        int n = 0;
        for (const auto& h : hostiles_) if (!h.civilian && !killed_.count(h.id) && dist(h.tile, tile) <= 1) ++n;
        return n;
    }

    // ----------------------------------------------------------------------------------
    // 路径场：从目标集合向外的 Dijkstra（近似地形代价）
    // ----------------------------------------------------------------------------------
    // 每个地块的基础代价只算一次（避免在 Dijkstra 里做字符串比较）
    std::vector<float> landCost_, seaCost_, embarkCost_;
    std::vector<char> territoryOk_, foreignCityTile_;
    void prepareCosts() {
        const size_t n = static_cast<size_t>(W_) * H_;
        landCost_.assign(n, 2.2f); seaCost_.assign(n, 2.5f); embarkCost_.assign(n, 2.2f);
        territoryOk_.assign(n, 1); foreignCityTile_.assign(n, 0);
        const bool ocean = techs_.count("cartography") || techs_.count("celestial"), deepEmbark = techs_.count("cartography") > 0;
        for (size_t i = 0; i < n; ++i) {
            const Tile& t = tiles_[i];
            if (!t.known) continue;
            territoryOk_[i] = passableTerritory(static_cast<int>(i), true) ? 1 : 0;
            foreignCityTile_[i] = (t.cityId >= 0 && t.owner != me_) ? 1 : 0;
            if (t.water) {
                landCost_[i] = INF;
                seaCost_[i] = (t.terrain == "ocean" && !ocean) ? INF : 1.0f;
                embarkCost_[i] = canEmbark_ && !(t.terrain == "ocean" && !deepEmbark) ? 3.0f : INF;
                continue;
            }
            seaCost_[i] = (t.cityId >= 0 && t.owner == me_) ? 1.0f : INF;
            if (t.mountain) { landCost_[i] = embarkCost_[i] = INF; continue; }
            float c = 1.0f;
            if (t.hill || (!t.feature.empty() && t.feature != "floodplains" && t.feature != "oasis")) c += 1.0f;
            if (t.road) c *= 0.6f;
            landCost_[i] = embarkCost_[i] = c;
        }
    }
    float stepCost(int tile, FieldMode mode, const std::vector<char>& goal) const {
        if (mode == F_SEA) return goal[tile] ? 1.0f : seaCost_[tile];
        if (goal[tile]) { const Tile& t = T(tile); return (t.known && t.water && mode != F_LAND_EMBARK) ? INF : 1.0f; }
        if (foreignCityTile_[tile] || !territoryOk_[tile]) return INF;
        return mode == F_LAND_EMBARK ? embarkCost_[tile] : landCost_[tile];
    }
    const std::vector<float>& field(const std::vector<int>& goalsIn, FieldMode mode) {
        std::vector<int> goals = goalsIn; std::sort(goals.begin(), goals.end()); goals.erase(std::unique(goals.begin(), goals.end()), goals.end());
        auto key = std::make_pair(static_cast<int>(mode), goals);
        auto it = fieldCache_.find(key);
        if (it != fieldCache_.end()) return it->second;
        if (landCost_.empty()) prepareCosts();
        std::vector<float> d(static_cast<size_t>(W_) * H_, INF);
        std::vector<char> goalSet(static_cast<size_t>(W_) * H_, 0);
        for (int g : goals) if (validTile(g)) goalSet[g] = 1;
        using QE = std::pair<float, int>;
        std::priority_queue<QE, std::vector<QE>, std::greater<QE>> pq;
        for (int g : goals) if (validTile(g)) { d[g] = 0; pq.push({0.0f, g}); }
        std::array<int, 6> nb;
        while (!pq.empty()) {
            auto [cd, v] = pq.top(); pq.pop();
            if (cd > d[v]) continue;
            // 代价近似对称：从 v 走向目标时，离开 v 需支付 v 的进入代价
            neighbors(v, nb);
            for (int n : nb) {
                if (n < 0) continue;
                float c = goalSet[v] ? 1.0f : stepCost(v, mode, goalSet);
                if (c >= INF) continue;
                // 邻格本身也要能站立；外国城市作为终点可达，但不能穿过
                float self = stepCost(n, mode, goalSet);
                float nd = cd + c;
                if (self >= INF) {
                    const Tile& tn = T(n);
                    if (mode != F_SEA && tn.known && tn.cityId >= 0 && tn.owner != me_ && nd < d[n]) d[n] = nd;
                    continue;
                }
                if (nd < d[n]) { d[n] = nd; pq.push({nd, n}); }
            }
        }
        return fieldCache_.emplace(key, std::move(d)).first->second;
    }

    // ----------------------------------------------------------------------------------
    // 城址评估
    // ----------------------------------------------------------------------------------
    double tileWorth(const Tile& t) const {
        if (!t.known) return 0.9;
        if (t.mountain) return 0.3;
        double v = t.food * 1.25 + t.prod * 1.15 + t.gold * 0.45 + (t.sci + t.cul + t.faith) * 0.6;
        if (t.water) v = t.terrain == "ocean" ? 0.9 : 1.45 + (t.resource.empty() ? 0 : 1.6);
        if (!t.resource.empty() && !t.water) {
            static const char* lux[] = {"gold", "gems", "spices", "silk", "turtles"};
            static const char* strat[] = {"iron", "horses", "oil", "uranium", "niter", "coal", "aluminum"};
            bool isLux = false, isStrat = false;
            for (auto l : lux) if (t.resource == l) isLux = true;
            for (auto s : strat) if (t.resource == s) isStrat = true;
            v += isLux ? 2.6 : isStrat ? 2.2 : 1.6;
        }
        if (t.hill) v += 0.35;
        if (t.river) v += 0.4;
        if (t.feature == "floodplains") v += 0.5;
        return v;
    }
    bool settleable(int id) const {
        const Tile& t = T(id);
        if (!t.known || t.water || t.mountain || t.wonderSite || !t.district.empty() || t.fort || t.cityState >= 0) return false;
        if (t.owner != NO_OWNER && t.owner != me_) return false;
        for (const auto& c : cities_) if (dist(id, c.tile) < 4) return false;
        for (const auto& f : fcities_) if (dist(id, f.tile) < 4) return false;
        return true;
    }
    double siteScore(int id) const {
        if (!settleable(id)) return -1e9;
        const Tile& center = T(id);
        double score = 0; int mountains = 0, unknown = 0;
        forRadius(id, 3, [&](int n, int d) {
            if (d == 0) return;
            const Tile& t = T(n);
            if (!t.known) ++unknown;
            if (t.known && t.mountain && d <= 2) ++mountains;
            double w = d == 1 ? 1.0 : d == 2 ? 0.82 : 0.32;
            double v = tileWorth(t);
            if (t.known && t.owner == me_) v *= 0.45;
            else if (t.known && t.owner != NO_OWNER) v *= 0.1;
            if (t.known && t.cityState >= 0) v *= 0.1;
            score += w * v;
        });
        if (center.terrain == "snow") score -= 8.0;
        else if (center.terrain == "tundra") score -= 3.0;
        else if (center.terrain == "desert" && !center.river && center.feature != "floodplains") score -= 2.5;
        if (center.river) score += 4.0;
        if (coastalTile(id)) score += 2.2;
        if (center.hill) score += 2.5;
        if (center.feature == "floodplains") score -= 1.0;
        score += std::min(4, mountains) * 0.9;
        if (unknown > 10) score -= (unknown - 10) * 0.6;
        int nearOwn = 999, nearForeign = 999;
        for (const auto& c : cities_) nearOwn = std::min(nearOwn, dist(id, c.tile));
        for (const auto& f : fcities_) if (!f.cityState) nearForeign = std::min(nearForeign, dist(id, f.tile));
        if (!cities_.empty()) {
            if (nearOwn > 6) score -= (nearOwn - 6) * 2.6;
            if (nearOwn > 10) score -= (nearOwn - 10) * 4.0;
            if (nearOwn <= 5) score += 1.5;
        }
        if (nearForeign < 7) score -= (7 - nearForeign) * 3.5;
        forRadius(id, 3, [&](int n, int) { if (T(n).camp) score -= 4.0; });
        for (const auto& h : hostiles_) if (!h.civilian && dist(h.tile, id) <= 3) score -= 3.0;
        return score;
    }
    void evaluateSites() {
        sites_.clear();
        for (int id = 0; id < W_ * H_; ++id) {
            if (!tiles_[id].known || tiles_[id].water || tiles_[id].mountain) continue;
            if (!cities_.empty() && nearestMyCityDist(id) > 12) continue;
            double s = siteScore(id);
            if (s > -1e8) sites_.push_back({id, s});
        }
        std::sort(sites_.begin(), sites_.end(), [](const Site& a, const Site& b) { return a.score > b.score; });
        if (sites_.size() > 60) sites_.resize(60);
    }


    // ----------------------------------------------------------------------------------
    // 局势分析
    // ----------------------------------------------------------------------------------
    static int techEra(const std::string& k) { auto it = catalog().techs.find(k); return it == catalog().techs.end() ? 0 : it->second->era; }

    void analyze() {
        for (const auto& t : techs_) era_ = std::max(era_, techEra(t));
        for (const auto& u : units_) {
            ownedCounts_[u.base]++;
            if (u.type == "settler") ++settlers_;
            else if (u.type == "builder") ++builders_;
            else if (u.type == "trader") ++traders_;
            if (u.spec && (u.spec->flags & U_MEDICAL)) ++medics_;
            if (u.civilian) continue;
            ++military_;
            if (u.spec && (u.spec->flags & U_RECON)) ++scouts_;
            myPower_ += u.power();
            if (u.domain == "land") { ++landMilitary_; myLandPower_ += u.power(); if (u.siege) ++siegeUnits_; }
            else if (u.domain == "sea") mySeaPower_ += u.power();
        }
        for (const auto& c : cities_) {
            if (c.prodItem.empty()) continue;
            const UnitSpec* s = unitSpec(c.prodItem);
            if (c.prodItem == "settler") ++settlersQueued_;
            else if (c.prodItem == "builder") ++buildersQueued_;
            else if (c.prodItem == "trader") ++tradersQueued_;
            else if (s && !(s->flags & U_CIVILIAN)) { ++militaryQueued_; if (s->flags & U_SIEGE) ++siegeQueued_; }
        }
        for (const auto& f : foreign_) {
            if (!f.civilian && f.owner >= 0) { auto it = rivals_.find(f.owner); if (it != rivals_.end()) it->second.observedPower += f.power(); }
            if (!hostileOwner(f.owner)) continue;
            Hostile h; h.id = f.id; h.owner = f.owner; h.tile = f.tile; h.type = f.type; h.hp = f.hp * 100.0 / std::max(1.0, f.maxHp);
            h.civilian = f.civilian; h.siege = f.siege;
            const UnitSpec* s = f.spec;
            int moves = s ? s->moves : 2;
            h.ranged = s && s->ranged > 0;
            h.defense = f.strength > 0 ? f.strength : (s ? s->strength : 10);
            h.attack = h.ranged ? std::max<double>(s->ranged, h.defense) : h.defense;
            if (s && s->domain == 2) h.reach = std::max(2, s->range);
            else if (h.ranged) h.reach = std::max(1, moves - 1) + std::max(1, s->range);
            else h.reach = std::max(1, std::min(4, moves));
            if (f.embarked) { h.attack *= 0.4; h.reach = std::min(h.reach, 2); }
            hostiles_.push_back(h);
        }
        // 对手实力记忆：观测值与衰减后的历史峰值取大，再以已知城市数给出下限
        JV pw = JV::obj();
        const JV& oldPw = memIn_["pw"];
        for (auto& [id, r] : rivals_) {
            for (const auto& f : fcities_) if (f.owner == id) ++r.knownCities;
            const JV& prev = oldPw[std::to_string(id)];
            double remembered = 0;
            if (prev.t == JV::Arr && prev.size() >= 2) remembered = prev[0].num() * std::pow(0.975, std::max(0, turn_ - prev[1].in(turn_)));
            int rivalEra = std::max(r.era, era_ - 1);
            double baseline = (r.knownCities + 1) * (14.0 + 9.0 * rivalEra) * 0.9;
            r.estimatedPower = std::max({r.observedPower * 1.15, remembered, baseline});
            double keep = std::max(r.observedPower, remembered);
            JV e = JV::arr(); e.push(JV(std::round(keep))); e.push(JV(r.observedPower >= remembered ? turn_ : prev[1].in(turn_)));
            pw.put(std::to_string(id), e);
            cultureThreat_ = std::max(cultureThreat_, r.alive ? r.cultureRatio : 0.0);
            r.nearestCityDist = 999;
            for (const auto& f : fcities_) if (f.owner == id) r.nearestCityDist = std::min(r.nearestCityDist, nearestMyCityDist(f.tile));
            if (r.alive && r.score > leaderScore_) { leaderScore_ = r.score; leaderId_ = id; }
            if (r.war) atWar_ = true;
        }
        mem_.put("pw", pw);
        // 各城威胁
        for (const auto& c : cities_) {
            double threat = 0, defense = cityStrikeStrength() + c.walls * 0.12;
            for (const auto& h : hostiles_) if (!h.civilian) { int d = dist(h.tile, c.tile); if (d <= 4) threat += h.attack * h.hp / 100.0 * (d <= 2 ? 1.0 : 0.7); }
            for (const auto& f : foreign_) {
                if (f.civilian || f.owner < 0 || hostileOwner(f.owner)) continue;
                auto it = rivals_.find(f.owner); if (it != rivals_.end() && it->second.alliance) continue;
                if (dist(f.tile, c.tile) <= 3) threat += f.power() * 0.22;
            }
            for (const auto& u : units_) if (!u.civilian && u.domain == "land" && dist(u.tile, c.tile) <= 2) defense += u.power() * (u.tile == c.tile ? 1.0 : 0.7);
            cityThreat_[c.id] = threat; cityDefense_[c.id] = defense;
            double ratio = threat / std::max(1.0, defense);
            maxThreatRatio_ = std::max(maxThreatRatio_, ratio);
            if (threat > 25 && ratio > 0.55) homeInDanger_ = true;
        }
        evaluateSites();
    }

    // ----------------------------------------------------------------------------------
    // 战略：模式、扩张目标、战争目标
    // ----------------------------------------------------------------------------------
    int landDistanceToRival(int rival) {
        std::vector<int> goals; for (const auto& f : fcities_) if (f.owner == rival) goals.push_back(f.tile);
        if (goals.empty() || cities_.empty()) return 999;
        const auto& fld = field(goals, F_LAND_MIL);
        float best = INF; for (const auto& c : cities_) best = std::min(best, fld[c.tile]);
        if (best >= INF && canEmbark_) {
            const auto& sea = field(goals, F_LAND_EMBARK);
            for (const auto& c : cities_) best = std::min(best, sea[c.tile] + 6.0f);
        }
        return best >= INF ? 999 : static_cast<int>(best);
    }
    int warCitiesTaken() const { return memIn_["war"]["taken"].in(0); }

    void planStrategy() {
        // 扩张目标：附近好城址的数量
        int good = 0; double best = sites_.empty() ? 0 : sites_.front().score;
        for (const auto& s : sites_) if (s.score >= std::max(10.0, best * 0.55) && nearestMyCityDist(s.tile) <= 9) ++good;
        int cityCount = static_cast<int>(cities_.size());
        targetCities_ = std::min(10, cityCount + std::min(good, 6));
        if (cityCount < 4) targetCities_ = std::max(targetCities_, std::min(10, cityCount + good));
        expansion_ = cityCount + settlers_ + settlersQueued_ < targetCities_ && good > 0 && turn_ < maxTurns_ * 0.7;
        spaceRace_ = techs_.count("rocketry") || era_ >= 6 || spaceStage_ > 0;

        // 战争记忆
        const JV& w = memIn_["war"];
        int target = w["tgt"].in(-1), since = w["since"].in(turn_), taken = w["taken"].in(0);
        int prepSince = w["prep"].in(-1);
        auto valid = [&](int id) { auto it = rivals_.find(id); return it != rivals_.end() && it->second.alive; };
        if (!valid(target)) { target = -1; prepSince = -1; }
        // 被宣战：反击对象
        int attacker = -1; double attackerPower = 0;
        for (auto& [id, r] : rivals_) if (r.war && r.alive) { if (r.estimatedPower > attackerPower) { attackerPower = r.estimatedPower; attacker = id; } }
        if (attacker >= 0 && (target < 0 || !rivals_[target].war)) { target = attacker; since = turn_; taken = 0; }

        // 未开战：挑选最佳猎物
        bool lateEnough = cityCount >= 3 || turn_ > maxTurns_ * 0.18;
        if (!atWar_ && lateEnough && arrears_ <= 0.01) {
            double bestScore = -1e9; int bestId = -1;
            for (auto& [id, r] : rivals_) {
                if (!r.alive || r.alliance || r.knownCities == 0) continue;
                int d = landDistanceToRival(id);
                if (d > 18) continue;
                double ratio = myLandPower_ / std::max(30.0, r.estimatedPower);
                double s = ratio * 45 - d * 2.2;
                if (r.score > myScore_) s += 12;
                if (id == leaderId_ && r.score > myScore_ * 1.1) s += 15;
                if (r.spaceStage >= 1) s += 30 + r.spaceStage * 10;
                if (r.cultureRatio >= 0.55) s += 25 + r.cultureRatio * 30;
                if (r.religionRatio >= 0.5) s += 20;
                if (r.diplomacyPoints >= 14) s += 20;
                if (r.knownCities <= 3) s += 8;
                if (r.friendly) s -= 25;
                if (id == target) s += 12;                         // 目标连贯
                if (s > bestScore) { bestScore = s; bestId = id; }
            }
            if (bestId >= 0) {
                double ratio = myLandPower_ / std::max(30.0, rivals_[bestId].estimatedPower);
                if (ratio >= 0.75 || bestId == target) { if (target != bestId) prepSince = turn_; target = bestId; }
            }
        }
        warTarget_ = target;
        // 停战期内无法宣战：保留目标，但不为此持续扩军
        prepWar_ = target >= 0 && !rivals_[target].war && rivals_[target].canDeclare;

        // 战役目标：目标国离我最近的城市（优先首都与弱城）
        objectiveCity_ = -1; stagingTile_ = -1;
        if (target >= 0) {
            std::vector<int> mine; for (const auto& c : cities_) mine.push_back(c.tile);
            if (!mine.empty()) {
                armyMode_ = F_LAND_MIL;
                bool any = false;
                { const auto& f0 = field(mine, F_LAND_MIL); for (const auto& f : fcities_) if (f.owner == target && f0[f.tile] < INF) any = true; }
                if (!any && canEmbark_) armyMode_ = F_LAND_EMBARK;
                const auto& fromHome = field(mine, armyMode_);
                double bestV = 1e18;
                for (const auto& f : fcities_) {
                    if (f.owner != target) continue;
                    float d = fromHome[f.tile];
                    if (d >= INF) continue;
                    int guards = 0; for (const auto& h : hostiles_) if (!h.civilian && dist(h.tile, f.tile) <= 2) ++guards;
                    double v = d * 3.0 + f.wallLevel * 14.0 + f.pop * 0.4 + guards * 5.0 - (f.capital ? 6.0 : 0.0) - (f.visible && f.hp < 100 ? 18.0 : 0.0) - (f.visible && f.walls <= 0 && f.wallLevel > 0 ? 15.0 : 0.0);
                    if (memIn_["war"]["obj"].in(-1) == f.tile) v -= 6.0;
                    if (v < bestV) { bestV = v; objectiveCity_ = f.tile; }
                }
                if (objectiveCity_ >= 0) {
                    const City* stage = nullptr; int bd = 9999;
                    for (const auto& c : cities_) { int d = dist(c.tile, objectiveCity_); if (d < bd) { bd = d; stage = &c; } }
                    if (stage) stagingTile_ = stage->tile;
                }
            }
        }
        if (homeInDanger_) mode_ = "defend";
        else if (atWar_) mode_ = "war";
        else if (prepWar_) mode_ = "prep";
        else if (spaceRace_) mode_ = "space";
        else mode_ = "build";

        JV war = JV::obj();
        if (target >= 0) {
            war.put("tgt", JV(target)); war.put("since", JV(since)); war.put("taken", JV(taken));
            if (prepSince >= 0) war.put("prep", JV(prepSince));
            if (objectiveCity_ >= 0) war.put("obj", JV(objectiveCity_));
        }
        mem_.put("war", war);
        mem_.put("mode", JV(mode_));
    }
    FieldMode armyMode_ = F_LAND_MIL;
    double cultureThreat_ = 0;
    bool militaristic() const { return mode_ == "war" || mode_ == "prep" || mode_ == "defend"; }

    // ----------------------------------------------------------------------------------
    // 科技与市政
    // ----------------------------------------------------------------------------------
    double advanceValue(const std::string& key, bool civic, std::unordered_map<std::string, double>& memo, int depth = 0) {
        auto it = memo.find(key); if (it != memo.end()) return it->second;
        double own = civic ? lookupValue(CIVIC_VALUE, key, 20) : lookupValue(TECH_VALUE, key, 25);
        if (!civic) {
            if (militaristic() && inList(MILITARY_TECHS, key)) own += 22;
            if ((spaceRace_ || era_ >= 5) && inList(SPACE_TECHS, key)) own += 45;
            if (key == "shipbuilding" || key == "cartography" || key == "celestial") { int coastal = 0; for (auto& c : cities_) coastal += c.coastal; own += coastal * 3; }
        } else if (militaristic() && inList(MILITARY_CIVICS, key)) own += 18;
        double child = 0;
        if (depth < 12) {
            const auto& children = civic ? catalog().civicChildren : catalog().techChildren;
            auto c = children.find(key);
            if (c != children.end()) for (const auto& k : c->second) {
                const auto& owned = civic ? civics_ : techs_;
                if (owned.count(k)) continue;
                child = std::max(child, advanceValue(k, civic, memo, depth + 1));
            }
        }
        double v = own + 0.42 * child;
        memo[key] = v;
        return v;
    }
    void chooseAdvance(const char* type, bool civic) {
        const auto& opts = byType_[type];
        if (opts.empty()) return;
        std::unordered_map<std::string, double> memo;
        const std::string& current = civic ? civic_ : research_;
        double best = -1e9, currentScore = -1e9; const JV* pick = nullptr;
        for (const JV* a : opts) {
            const std::string& item = (*a)["item"].str();
            const JV& h = (*a)["hint"];
            double base = h["baseCost"].num(h["cost"].num(100));
            double eff = std::max(1.0, h["effectiveCost"].num(h["cost"].num(base)));
            double frac = std::clamp(h["progress"].num() / eff, 0.0, 1.0);
            double s = advanceValue(item, civic, memo) + (h["boosted"].flag() ? 16 : 0) + frac * 45 - base * 0.09;
            if (item == current) { s += 10; currentScore = s; }
            if (s > best) { best = s; pick = a; }
        }
        if (!pick) return;
        const std::string& item = (*pick)["item"].str();
        if (item == current) return;
        if (!current.empty() && best < currentScore + 8) return;
        emit(*pick, 2900);
    }
    void decideResearch() { chooseAdvance("research", false); }
    void decideCivic() { chooseAdvance("civic", true); }

    // ----------------------------------------------------------------------------------
    // 政体与政策卡（自行组卡，不采用引擎给出的推荐组合）
    // ----------------------------------------------------------------------------------
    int countBuilding(const std::string& b) const { int n = 0; for (const auto& c : cities_) n += c.hasBuilding(b); return n; }
    int countDistrict(const std::string& d) const { int n = 0; for (const auto& c : cities_) n += c.hasDistrict(d); return n; }
    double policyValue(const std::string& k) const {
        const double n = static_cast<double>(cities_.size());
        const bool war = atWar_ || mode_ == "defend", prep = mode_ == "prep";
        const double milMul = war ? 1.0 : prep ? 0.75 : 0.25;
        int small = 0, bigCities = 0, districts = 0; for (const auto& c : cities_) { small += c.pop <= 6; bigCities += c.pop >= 10; districts += std::min<int>(4, static_cast<int>(c.districts.size())); }
        if (k == "discipline") return turn_ < 40 ? 10 : 2;
        if (k == "agoge") return era_ <= 1 ? 30 * milMul + 4 : 2;
        if (k == "maneuver") return 18 * milMul;
        if (k == "conscription") return 6 + upkeep_ * 0.45;
        if (k == "bastions") return homeInDanger_ ? 32 : 4 + 8 * milMul;
        if (k == "limes") return homeInDanger_ ? 14 : 3;
        if (k == "standingarmy") return 26 * milMul - n * 0.8 + (std::find(policies_.begin(), policies_.end(), "conscription") != policies_.end() ? 8 * milMul : 0);
        if (k == "chivalry") return 12 * milMul;
        if (k == "privateering") return 2;
        if (k == "grandarmy") return 34 * milMul;
        if (k == "levee") return homeInDanger_ ? 18 : 3;
        if (k == "logistics") return 22 * milMul;
        if (k == "totalwar") return 40 * milMul - n * 1.0;
        if (k == "deterrence") return homeInDanger_ ? 12 : 3;
        if (k == "specialforces") return 26 * milMul;
        if (k == "dronedoctrine") return 10 * milMul;
        if (k == "activedefense" || k == "cyberbrigade") return 3;
        if (k == "urban") return 6 + n * 2.6;
        if (k == "godking") return turn_ < 30 ? 7 : 2;
        if (k == "agriculture") return n * 2.4;
        if (k == "craftsmen") return 6 + (builders_ + buildersQueued_) * 5;
        if (k == "caravans") return 3 + tradeRoutes_ * 3.2;
        if (k == "landSurveyors") return 2;
        if (k == "colonization") return (expansion_ ? 34 : 0) + small * 1.2;
        if (k == "revelation") return n * 0.8;
        if (k == "natural") return 4 + countDistrict("campus") * 5.0;
        if (k == "serfdom") return (builders_ + buildersQueued_) * 4 + 4 - bigCities * 1.5;
        if (k == "specialists") return districts * 1.8;
        if (k == "apprentices") return countDistrict("industrial") * 3.0 + countBuilding("workshop") * 1.0;
        if (k == "tithe") return n * 0.9;
        if (k == "triangular") return 3;
        if (k == "capitalism") return countBuilding("bank") * 3.0 + yGold_ * 0.18 - small * 1.0;
        if (k == "heritage") return 4;
        if (k == "publiceducation") return n * 1.2 + countBuilding("university") * 4.5;
        if (k == "rationalism") return yScience_ * 0.17 + bigCities * 1.0;
        if (k == "colonialoffice") return 3;
        if (k == "publicworks") return n * 3.8 + 4;
        if (k == "fiveyearplan") return countDistrict("industrial") * 3.2 + 4 - yGold_ * 0.04;
        if (k == "collectivization") return n * 1.6;
        if (k == "broadcasts") return n * 1.2;
        if (k == "welfare") return n * 1.0;
        if (k == "internationaltrade") return n * 3.0;
        if (k == "ecommerce") return 6 + countDistrict("commercial") * 2.0;
        if (k == "gigeconomy") return n * 2.0 - bigCities * 1.0;
        if (k == "automation") return countBuilding("factory") * 3.0 + 6;
        if (k == "carbontax" || k == "ubibasic") return 3;
        if (k == "embassies") return 4;
        if (k == "diplomaticleague") return 5;
        if (k == "charismatic") return 5;
        if (k == "mediation") return war ? 0 : 4;
        if (k == "propaganda" || k == "culturalexchange" || k == "softpower" || k == "greendiplomacy" || k == "datasovereignty") return 3;
        if (k == "nonaligned") { bool allied = false; for (auto& [id, r] : rivals_) allied |= r.alliance; return allied ? 0 : 8; }
        if (k == "collectiveaction") return 4;
        if (k == "publicresearch") return n * 4.0;
        if (k == "inspiration") return 4;
        if (k == "meritocracy") return districts * 1.3 + 4;
        if (k == "patronage") return 5;
        if (k == "thinktank") return 10;
        if (k == "alignment") return 8;
        if (k == "transhumanism") return 6 + n * 1.5;
        return 3;
    }
    std::vector<std::string> slotsFor(const std::string& gov) const {
        std::vector<std::string> out;
        const auto& g = catalog().govs; auto it = g.find(gov); if (it == g.end()) return slots_;
        const GovernmentSpec* s = it->second;
        auto add = [&](const char* type, int k) { for (int i = 0; i < k; ++i) out.push_back(type); };
        add("military", s->military); add("economic", s->economic); add("diplomatic", s->diplomatic); add("wildcard", s->wildcard);
        // 奇观等带来的额外槽：当前槽位减去当前政体的基础槽
        auto cur = g.find(government_);
        if (cur != g.end()) {
            std::map<std::string, int> extra;
            for (const auto& x : slots_) extra[x]++;
            extra["military"] -= cur->second->military; extra["economic"] -= cur->second->economic;
            extra["diplomatic"] -= cur->second->diplomatic; extra["wildcard"] -= cur->second->wildcard;
            for (auto& [type, k] : extra) for (int i = 0; i < k; ++i) out.push_back(type);
        }
        return out;
    }
    std::pair<std::vector<std::string>, double> bestCards(const std::vector<std::string>& slots) const {
        std::vector<std::pair<double, std::string>> avail;
        for (const auto& p : POLICY_TABLE) if (civics_.count(p.civic)) avail.push_back({policyValue(p.key), p.key});
        std::sort(avail.begin(), avail.end(), [](const auto& a, const auto& b) { return a.first > b.first || (a.first == b.first && a.second < b.second); });
        std::set<std::string> used; std::vector<std::string> items; double total = 0;
        auto typeOf = [&](const std::string& k) { auto it = catalog().policies.find(k); return it == catalog().policies.end() ? std::string() : std::string(it->second->type); };
        for (const auto& slot : slots) {
            if (slot == "wildcard") continue;
            for (const auto& [v, k] : avail) if (!used.count(k) && typeOf(k) == slot && v > 0) { used.insert(k); items.push_back(k); total += v; break; }
        }
        for (const auto& slot : slots) {
            if (slot != "wildcard") continue;
            for (const auto& [v, k] : avail) if (!used.count(k) && v > 0) { used.insert(k); items.push_back(k); total += v; break; }
        }
        return {items, total};
    }
    double governmentValue(const std::string& g) const {
        const double n = static_cast<double>(cities_.size());
        const bool war = militaristic();
        if (g == "chiefdom") return 4;
        if (g == "republic") return 18 + yCulture_ * 0.1 + n * 1.0;
        if (g == "oligarchy") return 18 + (war ? 26 : 6) + landMilitary_ * 0.8;
        if (g == "autocracy") return 20 + yProd_ * 0.1 + 6;
        if (g == "merchant") return 20 + yGold_ * 0.15 + 12;
        if (g == "monarchy") return 22 + yProd_ * 0.1 + countBuilding("walls") * 0.8;
        if (g == "theocracy") return 10 + faith_ * 0.0;
        if (g == "democracy") return 30 + yCulture_ * 0.15 + yGold_ * 0.15;
        if (g == "communism") return 36 + yProd_ * 0.2 + yScience_ * 0.1 + n * 1.5;
        if (g == "fascism") return 26 + (war ? 40 : 0) + landMilitary_ * 0.9;
        if (g == "digital") return 40 + yScience_ * 0.15 + yCulture_ * 0.2;
        if (g == "synthetic") return 44 + yProd_ * 0.25 + yGold_ * 0.15;
        if (g == "technocracy") return 46 + yScience_ * 0.22 + (spaceRace_ ? 12 : 0);
        return 10;
    }
    void decidePolitics() {
        if (pass_ > 0 && !politicsFree_) return;
        const JV& pol = obs_["player"]["politics"];
        double cost = pol["cost"].num(0), govCost = pol["governmentCost"].num(cost);
        int readyTurn = pol["governmentReadyTurn"].in(0);
        double reserve = std::max(40.0, upkeep_ * 2.5);
        auto currentValue = [&]() { double v = 0; for (const auto& k : policies_) v += policyValue(k); return v; };
        double cur = currentValue() + governmentValue(government_);
        // 政体候选
        std::string bestGov = government_; double bestTotal = cur; std::vector<std::string> bestItems;
        {
            auto [items, total] = bestCards(slots_);
            bestItems = items; bestTotal = total + governmentValue(government_);
        }
        bool canChangeGov = turn_ >= readyTurn && (politicsFree_ || gold_ - govCost >= reserve);
        if (canChangeGov) {
            for (const auto& g : GOVERNMENT_TABLE) {
                if (government_ == g.key) continue;
                if (*g.civic && !civics_.count(g.civic)) continue;
                auto [items, total] = bestCards(slotsFor(g.key));
                double v = total + governmentValue(g.key);
                if (v > bestTotal + 18) { bestTotal = v; bestGov = g.key; bestItems = items; }
            }
        }
        if (bestGov != government_) {
            if (!politicsFree_) goldLeft_ -= govCost;
            JV a = JV::obj(); a.put("type", JV("government")); a.put("item", JV(bestGov));
            JV arr = JV::arr(); for (const auto& k : bestItems) arr.push(JV(k)); a.put("items", arr);
            emitRaw(a, 2880);
            return;
        }
        std::set<std::string> now(policies_.begin(), policies_.end()), next(bestItems.begin(), bestItems.end());
        if (now == next) return;
        double gain = bestTotal - cur;
        int lastPaid = memIn_["polT"].in(-99);
        if (lastPaid > -99) mem_.put("polT", JV(lastPaid));
        if (politicsFree_ ? gain > 0.5 : (gain >= 22 && goldLeft_ - cost >= reserve && turn_ - lastPaid >= 8)) {
            if (!politicsFree_) { goldLeft_ -= cost; mem_.put("polT", JV(turn_)); }
            JV a = JV::obj(); a.put("type", JV("policies"));
            JV arr = JV::arr(); for (const auto& k : bestItems) arr.push(JV(k)); a.put("items", arr);
            emitRaw(a, 2870);
        }
    }


    // ----------------------------------------------------------------------------------
    // 城市生产
    // ----------------------------------------------------------------------------------
    int plannedSettlers_ = 0, plannedBuilders_ = 0, plannedMilitary_ = 0, plannedTraders_ = 0, plannedScouts_ = 0;
    int plannedSiege_ = 0, plannedSupport_ = 0, plannedMedics_ = 0, wondersInProgress_ = -1, plannedSpaceports_ = 0;
    std::map<std::string, int> plannedRole_;
    std::set<std::string> plannedWonders_, plannedNational_;

    int improvableTiles() const {
        int n = 0;
        for (const auto& c : cities_) for (int w : c.worked) { const Tile& t = T(w); if (t.known && !t.water && t.improvement.empty() && t.district.empty() && t.cityId < 0) ++n; }
        return n;
    }
    std::string roleOf(const std::string& item, const JV& h) const {
        const UnitSpec* s = unitSpec(item);
        int flags = s ? s->flags : 0;
        std::string domain = h["domain"].str(); if (domain.empty() && s) domain = s->domain == 1 ? "sea" : s->domain == 2 ? "air" : "land";
        if (domain == "sea") return "naval";
        if (domain == "air") return (flags & U_FIGHTER) ? "fighter" : "bomber";
        if (flags & U_ANTIAIR) return "antiair";
        if (h["siege"].flag() || (flags & U_SIEGE)) return "siege";
        if (flags & U_RECON) return "recon";
        if (h["ranged"].num() > 0 || (s && s->ranged > 0)) return "ranged";
        if (flags & U_CAVALRY) return "cavalry";
        if (flags & U_ANTICAV) return "anticav";
        return "melee";
    }
    std::map<std::string, int> roleCounts() const {
        std::map<std::string, int> m;
        for (const auto& u : units_) if (!u.civilian) m[roleOf(u.type, JV::nil())]++;
        for (const auto& c : cities_) { const UnitSpec* s = unitSpec(c.prodItem); if (s && !(s->flags & U_CIVILIAN)) m[roleOf(c.prodItem, JV::nil())]++; }
        for (const auto& [k, v] : plannedRole_) m[k] += v;
        return m;
    }
    int desiredLandArmy() const {
        int n = static_cast<int>(cities_.size());
        int base = std::max(3, static_cast<int>(std::round(n * 1.35)) + 2 + era_ / 2);
        if (n <= 2 && turn_ < 25) base = std::min(base, 3);
        // 威慑：陆军实力不低于近邻中最强者的 85%
        double avgPower = landMilitary_ > 0 ? myLandPower_ / landMilitary_ : 30.0 + era_ * 9.0;
        double strongest = 0;
        for (const auto& [id, r] : rivals_) if (r.alive && !r.alliance && r.nearestCityDist <= 14) strongest = std::max(strongest, r.estimatedPower);
        if (strongest > 0) base = std::max(base, std::min(n * 3 + 4, static_cast<int>(std::ceil(strongest * 0.85 / std::max(15.0, avgPower)))));
        if (mode_ == "prep" || mode_ == "war") {
            double enemy = warTarget_ >= 0 ? rivals_.at(warTarget_).estimatedPower : 60.0;
            double avg = landMilitary_ > 0 ? myLandPower_ / landMilitary_ : 30.0 + era_ * 9.0;
            int need = static_cast<int>(std::ceil(enemy * 1.9 / std::max(15.0, avg)));
            base = std::max(base, std::min(n * 4 + 6, need + n));
        }
        if (mode_ == "defend") base = std::max(base, landMilitary_ + 3);
        if (homeInDanger_) base += 2;
        return base;
    }
    bool borderCity(const City& c) const {
        for (const auto& f : fcities_) if (!f.cityState && dist(f.tile, c.tile) <= 8) return true;
        return false;
    }
    double popMul(const City& c) const { return std::clamp(0.55 + 0.065 * c.pop, 0.6, 1.7); }
    bool housingTight(const City& c) const { return c.pop + 2 >= c.housing; }

    double buildingValue(const City& c, const std::string& b, const JV& h) const {
        const double pm = popMul(c), adj = h["adjacency"].num(0);
        const double threat = cityThreat_.count(c.id) ? cityThreat_.at(c.id) / std::max(1.0, cityDefense_.at(c.id)) : 0;
        const bool tight = housingTight(c);
        const double sci = mode_ == "space" ? 1.35 : 1.0, ind = militaristic() ? 1.15 : 1.0;
        // 对手接近文化胜利时，提高本国文化（本国游客数是对方的门槛）
        const double cul = cultureThreat_ >= 0.5 ? 1.0 + std::min(1.5, (cultureThreat_ - 0.4) * 2.5) : 1.0;
        if (b == "monument") return turn_ < 60 ? 40 : 22;
        if (b == "granary") return 30 + (tight ? 30 : 0) + (c.pop <= 3 ? 8 : 0);
        if (b == "walls") return threat > 0.45 ? 130 : borderCity(c) ? (militaristic() ? 40 : 26) : 6;
        if (b == "medievalwalls" || b == "renaissancewalls" || b == "steelwalls") return threat > 0.45 ? 95 : borderCity(c) ? 16 : 3;
        if (b == "barracks") return (militaristic() ? 34 : 8) + (c.prodYield > 15 ? 8 : 0);
        if (b == "campus") return (66 + adj * 10) * pm * sci;
        if (b == "library") return 56 * pm * sci;
        if (b == "university") return 62 * pm * sci;
        if (b == "lab") return 72 * pm * sci;
        if (b == "nuclear") return 56 * pm * sci;
        if (b == "datacenter") return 48 * pm * sci;
        if (b == "commercial") return (52 + adj * 8) * pm + (arrears_ > 0 || netGold_ < 5 ? 40 : 0);
        if (b == "market" || b == "bank" || b == "exchange") return 44 * pm + (arrears_ > 0 || netGold_ < 5 ? 35 : 0);
        if (b == "industrial") return (60 + adj * 8) * pm * ind;
        if (b == "workshop") return 52 * pm * ind;
        if (b == "factory") return 70 * pm * ind;
        if (b == "coalplant" || b == "oilplant" || b == "powerplant" || b == "hydroplant" || b == "windplant" || b == "solarplant")
            return (c.hasBuilding("factory") ? 44 * pm : 12) + (c.hasDistrict("spaceport") || c.prodItem == "spaceport" ? 60 : 0);
        if (b == "harbor") return c.coastal ? (40 + adj * 6) * pm : -100;
        if (b == "lighthouse") return 26;
        if (b == "shipyard") return 34 * pm;
        if (b == "seaport") return 26 * pm;
        if (b == "watermill") return 40;
        if (b == "reservoir") return 22 + (tight ? 30 : 0);
        if (b == "aqueduct" || b == "roman_bath") return tight ? 85 : 12;
        if (b == "sewer" || b == "neighborhood") return tight ? 78 : 10;
        if (b == "dam") return 14;
        if (b == "floodbarrier") return 18;
        if (b == "theater") return (28 + adj * 6) * pm * cul;
        if (b == "amphitheater") return 22 * pm * cul;
        if (b == "museum" || b == "archaeological_museum" || b == "opera" || b == "broadcast" || b == "mediahub") return 16 * pm * cul;
        if (b == "holy") return adj >= 3 ? 20 : 6;
        if (b == "shrine" || b == "temple") return 8;
        if (b == "entertainment" || b == "waterpark") return c.amenities < 0 ? 75 : 16;
        if (b == "stadium" || b == "ferriswheel" || b == "aquarium" || b == "aquaticscenter") return c.amenities < 0 ? 45 : 12;
        if (b == "govplaza") return 80;
        if (b == "ancestralhall") return expansion_ ? 52 : 26;
        if (b == "warlords_throne") return militaristic() ? 34 : 14;
        if (b == "foreignministry") return 8;
        if (b == "diplomatic_quarter") return 18;
        if (b == "consulate" || b == "chancery") return 10;
        if (b == "preserve") return 20 + (tight ? 10 : 0);
        if (b == "grove" || b == "sanctuary") return 18;
        if (b == "nationalpark") return 12;
        if (b == "spaceport") {
            // 一座造阶段工程，其余用来并行建造提速激光
            int total = plannedSpaceports_;
            for (const auto& cc : cities_) if (cc.id != c.id) total += cc.hasDistrict("spaceport") || cc.prodItem == "spaceport";
            int want = cities_.size() >= 6 ? 3 : cities_.size() >= 3 ? 2 : 1;
            if (total >= want) return -500;
            int rank = 0; for (const auto& cc : cities_) if (cc.prodYield > c.prodYield) ++rank;
            if (rank > want + 1) return -200;
            return (total == 0 ? 430 : total == 1 ? 250 : 170) + c.prodYield * 1.5;
        }
        if (b == "airport") return (atWar_ && era_ >= 5) ? 30 : 8;
        if (b == "missilesilo" || b == "canal") return -50;
        if (b == "cybercommand") return 6;
        return 18 * pm;
    }

    double unitValue(const City& c, const std::string& item, const JV& h, const std::vector<const JV*>& opts) {
        const UnitSpec* s = unitSpec(item);
        const int flags = s ? s->flags : 0;
        const std::string base = h["baseItem"].str().empty() ? baseUnit(item) : h["baseItem"].str();
        const double turns = std::max(1.0, h["turns"].num(3));
        const int n = static_cast<int>(cities_.size());
        const double threat = cityThreat_.count(c.id) ? cityThreat_.at(c.id) / std::max(1.0, cityDefense_.at(c.id)) : 0;
        bool hostileNear = false; for (const auto& hh : hostiles_) if (!hh.civilian && dist(hh.tile, c.tile) <= 4) hostileNear = true;
        if (base == "settler") {
            if (!expansion_ || c.pop < 2) return -1000;
            int have = settlers_ + settlersQueued_ + plannedSettlers_;
            int cap = std::max(1, std::min(3, targetCities_ - n));
            if (have >= cap) return -1000;
            if (threat > 0.4 || hostileNear) return -300;
            return 165 + (n < 4 ? 70 : 0) - n * 6 + c.netFood * 3 + (c.capital ? 10 : 0) - turns * 4;
        }
        if (base == "builder") {
            int have = builders_ + buildersQueued_ + plannedBuilders_;
            int want = std::min(static_cast<int>(std::ceil(n * 0.8)) + 1, improvableTiles() / 2 + 1);
            if (turn_ < 6 && n <= 1) want = 0;
            if (have >= want) return -800;
            return 105 + std::min(6, improvableTiles() - have * 2) * 6 - turns * 3;
        }
        if (base == "trader") {
            int free = tradeCapacity_ - traderSlots_ - tradersQueued_ - plannedTraders_;
            return free > 0 ? 112 - turns * 2 : -800;
        }
        if (flags & U_CIVILIAN) {
            if (flags & U_MEDICAL) { int want = atWar_ ? std::max(1, landMilitary_ / 8) : 0; return medics_ + plannedMedics_ < want ? 70 : -600; }
            if (base == "batteringram" || base == "siegetower") {
                bool walls = false; if (warTarget_ >= 0) for (const auto& f : fcities_) if (f.owner == warTarget_ && f.wallLevel > 0) walls = true;
                int have = ownedCounts_["batteringram"] + ownedCounts_["siegetower"] + plannedSupport_;
                return (militaristic() && walls && era_ <= 2 && have < 2 && siegeUnits_ + siegeQueued_ + plannedSiege_ < 2) ? 120 : -600;
            }
            return -900;
        }
        // 军事单位
        std::string role = roleOf(item, h);
        const double strength = std::max(h["strength"].num(s ? s->strength : 0), h["ranged"].num(s ? s->ranged : 0));
        double bestSameRole = 1;
        for (const JV* o : opts) {
            const JV& oh = (*o)["hint"];
            if (oh["kind"].str() != "unit" || unitHas((*o)["item"].str(), U_CIVILIAN)) continue;
            if (roleOf((*o)["item"].str(), oh) != role) continue;
            bestSameRole = std::max(bestSameRole, std::max(oh["strength"].num(), oh["ranged"].num()));
        }
        const double quality = strength / bestSameRole;
        if (quality < 0.8 || h["obsolete"].flag()) return -500;
        const double upkeep = h["upkeep"].num(2);
        if (threat > 0.45 && role != "naval" && role != "fighter" && role != "bomber" && role != "recon") {
            return 420 + strength * 0.8 + (role == "ranged" ? 20 : 0) - turns * 18;
        }
        auto counts = roleCounts();
        if (role == "recon") {
            int have = scouts_ + plannedScouts_ + counts["recon"] - scouts_;
            return (turn_ < 45 && have < 1 && n <= 3) ? 95 - turns * 4 : -600;
        }
        if (role == "naval") {
            bool seaThreat = false; for (const auto& hh : hostiles_) if (!hh.civilian && T(hh.tile).water && dist(hh.tile, c.tile) <= 6) seaThreat = true;
            int navy = counts["naval"];
            if (!c.coastal) return -800;
            if (seaThreat && navy < 3) return 150 + strength * 0.5 - turns * 4;
            if (navy < 1 && c.coastal && era_ >= 2 && n >= 4) return 40 - turns * 3;
            return -600;
        }
        if (role == "fighter" || role == "antiair") {
            bool airThreat = false; for (const auto& hh : hostiles_) if (unitSpec(hh.type) && unitSpec(hh.type)->domain == 2) airThreat = true;
            return airThreat && counts[role] < 2 ? 160 : -600;
        }
        if (role == "bomber") return (atWar_ || mode_ == "prep") && counts["bomber"] < std::max(2, n / 3) ? 150 + strength * 0.4 - turns * 3 : -600;

        int army = landMilitary_ + militaryQueued_ + plannedMilitary_;
        int desired = desiredLandArmy();
        if (army >= desired) return -400;
        if (arrears_ > 0.01 || (netGold_ - upkeep < -2 && gold_ < 80 && !homeInDanger_)) return -500;
        // 兵种配比
        double frac = army > 0 ? static_cast<double>(counts[role]) / army : 0.0;
        double want = 0.4;
        bool offensive = mode_ == "prep" || mode_ == "war";
        if (role == "melee") want = offensive ? 0.38 : 0.45;
        else if (role == "ranged") want = offensive ? 0.22 : 0.35;
        else if (role == "siege") want = offensive ? (era_ >= 1 ? 0.22 : 0.0) : 0.05;
        else if (role == "cavalry") want = offensive ? 0.2 : 0.1;
        else if (role == "anticav") want = 0.1;
        double mixBonus = (want - frac) * 140;
        double v = 135 + (offensive ? 45 : 0) + mixBonus + quality * 30 + strength * 0.25 - upkeep * 3 - turns * 4;
        if (role == "siege" && siegeUnits_ + siegeQueued_ + plannedSiege_ >= std::max(1, army / 4) + 1) v -= 120;
        if (c.hasBuilding("barracks") || c.hasDistrict("barracks")) v += 6;
        // 战略储备：库存不足则跳过
        double stockCost = h["stockCost"].num(0);
        if (stockCost > 0) {
            const std::string res = h["stockResource"].str();
            if (h["stockAvailable"].num(stockAvail_[res]) - stockSpent_[res] < stockCost) return -1000;
        }
        return v;
    }
    std::map<std::string, double> stockSpent_;

    double scoreProduce(const City& c, const JV& a, const std::vector<const JV*>& opts) {
        const JV& h = a["hint"];
        const std::string& item = a["item"].str();
        const std::string kind = h["kind"].str();
        const std::string base = h["baseItem"].str().empty() ? item : h["baseItem"].str();
        const double turns = std::max(1.0, h["turns"].num(5));
        double v;
        if (kind == "unit") return unitValue(c, item, h, opts);
        if (kind == "wonder") {
            if (plannedWonders_.count(item)) return -1000;
            if (wondersInProgress_ < 0) { wondersInProgress_ = 0; for (const auto& cc : cities_) if (catalog().wonderEra.count(cc.prodItem)) ++wondersInProgress_; }
            bool busy = wondersInProgress_ > (c.prodItem == item ? 1 : 0) || !plannedWonders_.empty();
            if (busy || mode_ == "defend" || (expansion_ && cities_.size() < 3)) return -400;
            double limit = 12 + era_;
            if (turns > limit) return -300;
            v = lookupValue(WONDER_VALUE, item, 20) + 18 - turns * 4.5;
            if (mode_ == "war") v -= 25;
            return v;
        }
        if (kind == "project") {
            if (item == "satellite" || item == "moon" || item == "mars_colony" || item == "exoplanet" || item == "colony") {
                for (const auto& cc : cities_) if (cc.prodItem == item && cc.id != c.id) return -500;
                if (plannedNational_.count(item)) return -500;
                return 520 - turns * 2;
            }
            if (item == "ground_laser" || item == "orbital_laser") return spaceStage_ >= 4 ? 300 - turns * 3 : -200;
            if (item == "repair_outer_defenses") { const JV& r = h["wallRepair"]; return (r["damage"].num(1) > 0 && (cityThreat_[c.id] > 10 || atWar_)) ? 140 : 5; }
            if (item == "research") return 14 + (mode_ == "space" ? 8 : 0);
            if (item == "festival") return cultureThreat_ >= 0.6 ? 60 : 9;
            if (item == "prayer") return 2;
            return -300;
        }
        v = buildingValue(c, base, h);
        v -= h["placementLoss"].num(0) * 3.0;
        v -= turns * 1.8;
        if (h["obsolete"].flag()) v -= 200;
        return v;
    }

    void decideProduction() {
        // 先处理受威胁的城市与空闲城市
        std::vector<City*> order;
        for (auto& c : cities_) order.push_back(&c);
        std::sort(order.begin(), order.end(), [&](City* a, City* b) {
            double ta = cityThreat_[a->id] / std::max(1.0, cityDefense_[a->id]), tb = cityThreat_[b->id] / std::max(1.0, cityDefense_[b->id]);
            if (std::fabs(ta - tb) > 0.05) return ta > tb;
            return a->prodYield > b->prodYield;
        });
        for (City* cp : order) {
            City& c = *cp;
            auto it = produceActs_.find(c.id);
            if (it == produceActs_.end() || it->second.empty()) continue;
            const auto& opts = it->second;
            const JV* best = nullptr; double bestScore = -1e9, currentScore = -1e9;
            // 生产卡死：进度早已超过造价（单位无处部署、已淘汰或战略储备不足）
            const bool stalled = !c.prodItem.empty() && c.prodCost > 0 && c.prodProgress >= c.prodCost * 1.05;
            const bool stalledUnit = stalled && unitSpec(c.prodItem) != nullptr;
            const char* dbg = std::getenv("LEV_DEBUG_CITY");
            for (const JV* a : opts) {
                if (a->has("fortress")) continue;
                double s = scoreProduce(c, *a, opts);
                if (stalledUnit && (*a)["hint"]["kind"].str() == "unit") s -= 400;
                if (stalled && (*a)["item"].str() == c.prodItem) s = -1e6;
                if (dbg && std::atoi(dbg) == c.id) std::cerr << "  " << (*a)["item"].str() << " " << s << " t" << (*a)["hint"]["turns"].num() << "\n";
                if ((*a)["item"].str() == c.prodItem) { s += 25; currentScore = std::max(currentScore, s); }
                if (s > bestScore) { bestScore = s; best = a; }
            }
            if (!best) continue;
            const std::string& item = (*best)["item"].str();
            bool idle = c.prodItem.empty() || stalled;
            if (!idle && currentScore < -1e8 && unitSpec(c.prodItem)) idle = true;   // 当前兵种已不在可造列表（淘汰）
            if (!idle) {
                if (item == c.prodItem) { notePlanned(item, (*best)["hint"]); continue; }
                bool currentKnown = currentScore > -1e8;
                if (currentKnown && bestScore < currentScore + 55) { notePlanned(c.prodItem, JV::nil()); continue; }
                if (!currentKnown && bestScore < 300) continue;   // 当前项目不在列表（如奇观进行中），只在紧急时切换
            }
            emit(*best, 2500);
            usedCities_.insert(c.id);
            if (item == "spaceport" || item == "satellite" || item == "moon" || item == "mars_colony" || item == "exoplanet" || item == "ground_laser" || item == "orbital_laser" || catalog().wonderEra.count(item))
                note(item + "@" + std::to_string(c.id) + "(t" + std::to_string((*best)["hint"]["turns"].in(0)) + ")");
            c.prodItem = item;
            notePlanned(item, (*best)["hint"]);
        }
    }
    void notePlanned(const std::string& item, const JV& h) {
        const UnitSpec* s = unitSpec(item);
        std::string base = s ? baseUnit(item) : item;
        if (base == "settler") ++plannedSettlers_;
        else if (base == "builder") ++plannedBuilders_;
        else if (base == "trader") ++plannedTraders_;
        else if (s && (s->flags & U_MEDICAL)) ++plannedMedics_;
        else if (base == "batteringram" || base == "siegetower") ++plannedSupport_;
        else if (s && !(s->flags & U_CIVILIAN)) {
            std::string role = roleOf(item, h);
            plannedRole_[role]++;
            if (s->domain == 0 && role != "recon") ++plannedMilitary_;
            if (role == "recon") ++plannedScouts_;
            if (role == "siege") ++plannedSiege_;
            if (!h.null()) { double sc = h["stockCost"].num(0); if (sc > 0) stockSpent_[h["stockResource"].str()] += sc - h["stockHeld"].num(0); }
        }
        if (catalog().wonderEra.count(item)) plannedWonders_.insert(item);
        if (item == "satellite" || item == "moon" || item == "mars_colony" || item == "exoplanet") plannedNational_.insert(item);
    }

    // ----------------------------------------------------------------------------------
    // 金币采购（只买城市当前生产项）
    // ----------------------------------------------------------------------------------
    void decidePurchases() {
        double& budget = goldLeft_;
        double reserve = std::max(45.0, upkeep_ * 3.0 + cities_.size() * 8.0);
        if (arrears_ > 0.01) return;
        std::vector<std::pair<double, const JV*>> wants;
        const bool rich = budget > reserve * 3 || budget - reserve > 600;
        for (const auto& [cid, acts] : purchaseActs_) {
            City* c = myCity(cid); if (!c || usedCities_.count(cid)) continue;
            for (const JV* a : acts) {
                const JV& h = (*a)["hint"];
                const std::string item = (*a)["item"].str();
                std::string base = h["baseItem"].str().empty() ? item : h["baseItem"].str();
                double cost = h["goldCost"].num(1e9), remaining = h["remaining"].num(1);
                if (remaining <= 1) continue;
                double threat = cityThreat_[cid] / std::max(1.0, cityDefense_[cid]);
                double v = -1;
                if (h["military"].flag() && threat > 0.45) v = 500 + threat * 100;
                else if (base == "settler" && expansion_) v = 220;
                else if (item == "spaceport" || item == "satellite" || item == "moon" || item == "mars_colony" || item == "exoplanet") v = 400;
                else if (h["military"].flag() && (mode_ == "war" || mode_ == "prep") && budget > reserve * 1.6) v = 140;
                else if (base == "builder" && builders_ < static_cast<int>(cities_.size()) / 2) v = 120;
                else if (!h["unit"].flag() && budget > reserve * 2.2) {
                    if (item == "campus" || item == "library" || item == "university" || item == "commercial" || item == "market" || item == "monument" ||
                        item == "workshop" || item == "industrial" || item == "granary" || item == "lab" || item == "factory") v = 90 + remaining * 4;
                }
                if (v <= 0 && rich) {
                    if (!h["unit"].flag()) v = 60 + remaining * 3;
                    else if (h["military"].flag() && landMilitary_ < desiredLandArmy() * 1.3) v = 70 + remaining * 2;
                    else if (base == "trader" || base == "builder") v = 55;
                }
                if (v <= 0) continue;
                double slack = (v >= 400) ? 0.4 : 1.0;
                if (budget - cost < reserve * slack) continue;
                wants.push_back({v, a});
            }
        }
        std::sort(wants.begin(), wants.end(), [](const auto& a, const auto& b) { return a.first > b.first; });
        int bought = 0;
        for (const auto& [v, a] : wants) {
            double cost = (*a)["hint"]["goldCost"].num(1e9);
            double slack = v >= 400 ? 0.4 : 1.0;
            if (budget - cost < reserve * slack || bought >= (rich ? 8 : 3)) continue;
            emit(*a, 2450);
            budget -= cost; ++bought;
        }
        // 金币富余：用金币赞助伟人
        if (budget > reserve * 1.6) {
            const JV* bestGp = nullptr; double bestV = 0, bestCost = 0;
            for (const JV* a : byType_["patronizeGreatPerson"]) {
                if ((*a)["currency"].str() != "gold") continue;
                const std::string key = (*a)["item"].str();
                for (const auto& c : obs_["greatPeople"]["candidates"].a) {
                    if (c["key"].str() != key) continue;
                    double cost = c["gold"].num(1e9);
                    if (cost <= 0 || budget - cost < reserve * 1.2) continue;
                    const std::string cls = c["classKey"].str();
                    double v = cls == "scientist" ? 60 : cls == "engineer" ? 55 : cls == "merchant" ? 45 : cls == "general" ? (militaristic() ? 50 : 15) : cls == "admiral" ? 15 : 30;
                    v -= cost * 0.02;
                    if (v > bestV) { bestV = v; bestGp = a; bestCost = cost; }
                }
            }
            if (bestGp) { emit(*bestGp, 1450); budget -= bestCost; }
        }
    }

    // ----------------------------------------------------------------------------------
    // 商路
    // ----------------------------------------------------------------------------------
    void decideTrade() {
        std::map<int, std::pair<double, const JV*>> best;
        std::set<std::pair<int, int>> taken;
        for (const JV* a : byType_["trade"]) {
            int unit = (*a)["unit"].in(-1);
            if (usedUnits_.count(unit)) continue;
            const JV& y = (*a)["hint"]["yields"];
            double v = y["food"].num() * 1.3 + y["production"].num() * 1.4 + y["gold"].num() * 0.9 + y["science"].num() * 1.2 + y["culture"].num() * 0.6 + y["faith"].num() * 0.2;
            v -= (*a)["hint"]["turns"].num(10) * 0.05;
            City* dst = myCity((*a)["targetCity"].in(-1));
            if (dst && dst->pop <= 4) v += 1.5;
            if ((*a)["targetCity"].in(-1) >= 0) {
                int owner = NO_OWNER; for (const auto& f : fcities_) if (f.id == (*a)["targetCity"].in(-1)) owner = f.owner;
                if (owner >= 0 && owner == warTarget_) v -= 100;
            }
            auto& cur = best[unit];
            if (!cur.second || v > cur.first) cur = {v, a};
        }
        for (const auto& [unit, pick] : best) {
            std::pair<int, int> key{(*pick.second)["city"].in(-1), (*pick.second)["targetCity"].in(-1)};
            if (taken.count(key)) continue;
            taken.insert(key);
            emit(*pick.second, 1200);
            usedUnits_.insert(unit);
        }
    }


    // ----------------------------------------------------------------------------------
    // 单位：总入口
    // ----------------------------------------------------------------------------------
    std::unordered_map<int, int> garrisonOf_;      // unit -> city tile
    std::unordered_set<int> garrisonedCities_;

    void decideUnits() {
        captureMoves();
        planCombat();
        clearTraffic();
        settleUnits();
        workBuilders();
        assignGarrisons();
        moveMilitary();
        supportUnits();
        idleUnits();
        rememberPositions();
    }

    double defenseOf(const Unit& u) const { return std::max(8.0, u.strength); }
    double terrainDefense(int tile) const {
        const Tile& t = T(tile);
        double v = 0;
        if (t.hill) v += 3;
        if (t.feature == "forest" || t.feature == "jungle" || t.feature == "rainforest") v += 3;
        if (t.cityId >= 0 && t.owner == me_) v += 6;
        if (t.fort) v += 4;
        if (t.river) v -= 0.5;
        return v;
    }
    bool transitBlocked(const JV& a) const {
        for (const auto& s : a["hint"]["transit"].a) { int t = s.in(-1); if (claimed_.count(t)) return true; }
        return claimed_.count(a["tile"].in(-1)) > 0;
    }
    void commitMove(const Unit& u, const JV& a, double prio) {
        emit(a, prio);
        usedUnits_.insert(u.id);
        claimed_.insert(a["tile"].in(-1));
        vacated_.insert(u.tile);
        if (u.linked >= 0) { Unit* p = myUnit(u.linked); if (p && p->tile == u.tile) usedUnits_.insert(p->id); }
    }
    const std::vector<const JV*>& actsOf(int uid) const { static const std::vector<const JV*> none; auto it = unitActs_.find(uid); return it == unitActs_.end() ? none : it->second; }
    const JV* findAct(int uid, const char* type, const char* item = nullptr) const {
        for (const JV* a : actsOf(uid)) if ((*a)["type"].str() == type && (!item || (*a)["item"].str() == item)) return a;
        return nullptr;
    }
    bool visitedRecently(int uid, int tile) const {
        const JV& h = memIn_["hist"][std::to_string(uid)];
        for (const auto& x : h.a) if (x.in(-1) == tile) return true;
        return false;
    }

    // 在合法移动中挑选：越接近目标越好，同时考虑地形与危险
    const JV* bestMove(const Unit& u, const std::vector<float>& f, double dangerTolerance, double weightDist = 10.0, int preferRange = -1, int rangeTarget = -1) const {
        const double def = defenseOf(u);
        auto evalTile = [&](int tile) -> double {
            float d = f[tile];
            if (d >= INF) return -1e9;
            double s = -d * weightDist + terrainDefense(tile) * 1.4;
            double inc = u.civilian ? (incoming(tile, 1.0) > 0 ? 400.0 : 0.0) : incoming(tile, def);
            if (rangeTarget >= 0 && !u.civilian) {
                // 围城时火力会分散到多个单位上
                int allies = 0; for (const auto& v : units_) if (!v.civilian && v.domain == "land" && v.id != u.id && dist(v.tile, tile) <= 2) ++allies;
                inc *= 2.0 / (2.0 + allies);
            }
            double tolerated = u.hp * dangerTolerance;
            if (inc > tolerated) s -= (inc - tolerated) * 2.2;
            s -= inc * 0.12;
            if (preferRange > 0 && rangeTarget >= 0) {
                int dd = dist(tile, rangeTarget);
                if (dd <= preferRange && dd >= std::min(2, preferRange)) s += 25;
                if (dd == 1 && preferRange >= 2) s -= 20;
            }
            if (visitedRecently(u.id, tile)) s -= 7;
            return s;
        };
        double stay = evalTile(u.tile);
        const JV* pick = nullptr; double best = stay + 0.5;
        for (const JV* a : actsOf(u.id)) {
            if ((*a)["type"].str() != "move") continue;
            int tile = (*a)["tile"].in(-1);
            if (!validTile(tile) || transitBlocked(*a)) continue;
            const Tile& t = T(tile);
            if (t.cityId >= 0 && t.owner != me_) continue;
            double s = evalTile(tile);
            if (s > best) { best = s; pick = a; }
        }
        return pick;
    }

    // ----------------------------------------------------------------------------------
    // 占城与俘获平民（最高优先级）
    // ----------------------------------------------------------------------------------
    void captureMoves() {
        for (const auto& u : units_) {
            if (u.civilian || usedUnits_.count(u.id)) continue;
            const JV* bestA = nullptr; double bestV = 0;
            for (const JV* a : actsOf(u.id)) {
                const std::string& type = (*a)["type"].str();
                if (type == "move") {
                    int tile = (*a)["tile"].in(-1);
                    const ForeignCity* fc = foreignCityAt(tile);
                    double v = 0;
                    if (fc && fc->owner != me_ && (hostileOwner(fc->owner) || fc->owner == -2)) v = 1000 + (fc->capital ? 300 : 0) + fc->pop * 10;
                    else if (!(*a)["hint"]["captureCivilian"].str().empty() || (*a)["hint"]["civilianCapture"].flag()) {
                        double inc = incoming(tile, defenseOf(u));
                        if (inc < u.hp * 0.7) v = 300 - inc;
                    }
                    if (v > bestV && !transitBlocked(*a)) { bestV = v; bestA = a; }
                } else if (type == "attack" && (*a)["hint"]["captureNow"].flag()) {
                    double v = 1100;
                    if (v > bestV) { bestV = v; bestA = a; }
                }
            }
            if (bestA) {
                if ((*bestA)["type"].str() == "move") commitMove(u, *bestA, 2990);
                else { emit(*bestA, 2990); usedUnits_.insert(u.id); }
                int tile = (*bestA)["type"].str() == "move" ? (*bestA)["tile"].in(-1) : -1;
                if (tile >= 0 && foreignCityAt(tile)) {
                    JV& war = mem_.at("war"); war.put("taken", JV(war["taken"].in(0) + 1));
                }
            }
        }
    }

    // ----------------------------------------------------------------------------------
    // 集火：先算能杀死的目标，再用远程补伤害，最后才做有利的近战
    // ----------------------------------------------------------------------------------
    struct AttackOpt { const JV* a; int attacker; int key; bool city; bool ranged; bool cityStrike; double dmg, ret, hp; bool capture; };
    struct TargetInfo { double hp = 0, value = 0; int tile = -1; bool city = false; bool cityHasWalls = false; };

    void planCombat() {
        std::vector<AttackOpt> opts;
        std::unordered_map<int, TargetInfo> targets;
        auto unitTargetValue = [&](int id, double hp) {
            const Unit* e = foreignUnit(id);
            double v = 20;
            if (e) {
                v += e->power() * 0.9;
                if (e->siege) v += 30;
                if (e->ranged) v += 12;
                if (e->civilian) v = 8;
                int near = nearestMyCityDist(e->tile);
                if (near <= 1) v += 60; else if (near <= 3) v += 25;
                if (e->owner == -1) v += 4;
            }
            return v + (100 - hp) * 0.15;
        };
        for (const auto& u : units_) {
            if (usedUnits_.count(u.id)) continue;
            for (const JV* a : actsOf(u.id)) {
                const std::string& type = (*a)["type"].str();
                if (type != "attack") continue;
                const JV& h = (*a)["hint"];
                AttackOpt o; o.a = a; o.attacker = u.id; o.cityStrike = false;
                o.ranged = h["ranged"].flag() || u.ranged;
                o.dmg = h["expectedDamage"].num(20); o.ret = h["retaliation"].num(0); o.capture = h["captureNow"].flag();
                if (h["interception"].num(0) > 0) o.dmg *= 0.75;
                if (a->has("targetCity")) {
                    int cid = (*a)["targetCity"].in(-1);
                    o.city = true; o.key = -1000000 - cid;
                    double walls = h["walls"].num(0), cityHp = h["cityHp"].num((*a)["health"].num(200) - walls);
                    o.hp = walls + cityHp;
                    auto& ti = targets[o.key];
                    ti.hp = o.hp; ti.city = true; ti.cityHasWalls = walls > 0;
                    const ForeignCity* fc = nullptr; for (const auto& f : fcities_) if (f.id == cid) fc = &f;
                    ti.tile = fc ? fc->tile : -1;
                    ti.value = 90 + (fc ? fc->pop * 4 + (fc->capital ? 60 : 0) + (fc->tile == objectiveCity_ ? 50 : 0) : 0);
                } else if (a->has("targetUnit")) {
                    o.city = false; o.key = (*a)["targetUnit"].in(-1); o.hp = (*a)["health"].num(100);
                    auto& ti = targets[o.key];
                    ti.hp = o.hp; ti.value = unitTargetValue(o.key, o.hp);
                    const Unit* e = foreignUnit(o.key); ti.tile = e ? e->tile : -1;
                } else continue;
                opts.push_back(o);
            }
        }
        for (const JV* a : byType_["cityAttack"]) {
            if (!a->has("targetUnit")) continue;
            AttackOpt o; o.a = a; o.attacker = -1 - (*a)["city"].in(0); o.cityStrike = true; o.ranged = true; o.city = false;
            o.key = (*a)["targetUnit"].in(-1); o.dmg = (*a)["hint"]["expectedDamage"].num(15); o.ret = 0; o.capture = false;
            o.hp = (*a)["health"].num(100);
            auto& ti = targets[o.key]; ti.hp = o.hp; ti.value = unitTargetValue(o.key, o.hp);
            const Unit* e = foreignUnit(o.key); ti.tile = e ? e->tile : -1;
            opts.push_back(o);
        }
        if (opts.empty()) return;

        std::unordered_set<int> usedAttackers;
        std::vector<const AttackOpt*> commits;
        std::unordered_map<int, double> dealt;
        auto attackerHp = [&](int id) { const Unit* u = id >= 0 ? const_cast<Brain*>(this)->myUnit(id) : nullptr; return u ? u->hp : 200.0; };
        auto garrisonCritical = [&](int id) {
            const Unit* u = id >= 0 ? const_cast<Brain*>(this)->myUnit(id) : nullptr;
            if (!u) return false;
            const City* c = myCityAt(u->tile);
            return c && cityThreat_[c->id] > 20;
        };
        auto meleeOk = [&](const AttackOpt& o, bool kill) {
            if (o.ranged) return true;
            double hp = attackerHp(o.attacker);
            if (o.city) {
                if (o.capture) return true;
                const auto& ti = targets[o.key];
                if (ti.cityHasWalls && !(*o.a)["hint"].has("siegeAid")) return false;
                return kill && o.ret < hp * 0.8;
            }
            if (garrisonCritical(o.attacker) && kill) return o.ret < hp * 0.5;
            return kill ? o.ret < hp * 0.85 : (o.dmg >= o.ret * 1.35 && o.ret < hp * 0.45);
        };
        // 1. 斩杀
        std::vector<std::pair<double, int>> order;
        for (auto& [k, ti] : targets) order.push_back({ti.value, k});
        std::sort(order.begin(), order.end(), [](const auto& a, const auto& b) { return a.first > b.first; });
        for (const auto& [value, key] : order) {
            auto& ti = targets[key];
            std::vector<const AttackOpt*> cands;
            for (const auto& o : opts) if (o.key == key && !usedAttackers.count(o.attacker)) cands.push_back(&o);
            std::sort(cands.begin(), cands.end(), [](const AttackOpt* a, const AttackOpt* b) {
                if (a->ranged != b->ranged) return a->ranged;
                if (a->cityStrike != b->cityStrike) return a->cityStrike;
                return (a->dmg - a->ret) > (b->dmg - b->ret);
            });
            double need = ti.hp * (ti.city ? 1.0 : 1.08), sum = 0;
            std::vector<const AttackOpt*> chosen;
            for (const AttackOpt* c : cands) {
                if (!c->ranged && !meleeOk(*c, sum + c->dmg >= need)) continue;
                if (ti.city && !c->ranged && !c->capture && sum + c->dmg < need) continue;
                chosen.push_back(c); sum += c->dmg;
                if (sum >= need) break;
            }
            if (sum < need || chosen.empty()) continue;
            // 去掉多余的远程（从伤害最小的开始）
            for (size_t i = chosen.size(); i-- > 0;) {
                if (chosen.size() <= 1) break;
                if (chosen[i]->ranged && sum - chosen[i]->dmg >= need) { sum -= chosen[i]->dmg; chosen.erase(chosen.begin() + static_cast<long>(i)); }
            }
            for (const AttackOpt* c : chosen) { usedAttackers.insert(c->attacker); commits.push_back(c); }
            dealt[key] = sum;
            if (!ti.city) killed_.insert(key);
        }
        // 2. 远程补伤害（城墙、残血单位、威胁单位）
        std::vector<int> rangedAttackers;
        for (const auto& o : opts) if (o.ranged && !usedAttackers.count(o.attacker)) rangedAttackers.push_back(o.attacker);
        std::sort(rangedAttackers.begin(), rangedAttackers.end()); rangedAttackers.erase(std::unique(rangedAttackers.begin(), rangedAttackers.end()), rangedAttackers.end());
        for (int att : rangedAttackers) {
            const AttackOpt* pick = nullptr; double best = 0;
            for (const auto& o : opts) {
                if (o.attacker != att || !o.ranged) continue;
                if (!o.city && killed_.count(o.key)) continue;
                const auto& ti = targets[o.key];
                double left = std::max(1.0, ti.hp - dealt[o.key]);
                double eff = std::min(o.dmg, left);
                double v = ti.value * eff / std::max(left, 25.0) + eff * 0.5;
                if (o.city) v += 18 + ((*o.a)["hint"]["siege"].flag() ? 25 : 0);
                if (eff >= left && !o.city) v += 40;
                if (v > best) { best = v; pick = &o; }
            }
            if (!pick || pick->dmg < 4) continue;
            usedAttackers.insert(att); commits.push_back(pick);
            dealt[pick->key] += pick->dmg;
            if (!pick->city && dealt[pick->key] >= targets[pick->key].hp * 1.05) killed_.insert(pick->key);
        }
        // 3. 有利的近战
        for (const auto& u : units_) {
            if (usedAttackers.count(u.id) || usedUnits_.count(u.id) || u.ranged) continue;
            const AttackOpt* pick = nullptr; double best = 0;
            for (const auto& o : opts) {
                if (o.attacker != u.id || o.ranged) continue;
                if (!o.city && killed_.count(o.key)) continue;
                const auto& ti = targets[o.key];
                double left = std::max(1.0, ti.hp - dealt[o.key]);
                bool kill = o.dmg >= left * (o.city ? 1.0 : 1.08);
                if (!meleeOk(o, kill)) continue;
                double v = ti.value * std::min(o.dmg, left) / std::max(left, 25.0) + (kill ? 60 : 0) - o.ret * 0.8;
                if (v > best) { best = v; pick = &o; }
            }
            if (!pick) continue;
            usedAttackers.insert(u.id); commits.push_back(pick);
            dealt[pick->key] += pick->dmg;
            if (!pick->city && dealt[pick->key] >= targets[pick->key].hp * 1.05) killed_.insert(pick->key);
        }
        // 输出：城市射击 → 远程 → 近战
        auto rank = [](const AttackOpt* o) { return o->cityStrike ? 0 : o->ranged ? 1 : 2; };
        std::stable_sort(commits.begin(), commits.end(), [&](const AttackOpt* a, const AttackOpt* b) { return rank(a) < rank(b); });
        for (const AttackOpt* c : commits) {
            emit(*c->a, c->cityStrike ? 2800 : c->ranged ? 2700 : 2650);
            if (c->attacker >= 0) usedUnits_.insert(c->attacker);
        }
    }

    // ----------------------------------------------------------------------------------
    // 交通疏导：自己的单位互相堵死时，让相邻的单位让路
    // ----------------------------------------------------------------------------------
    bool hasMoveAction(int uid) const { for (const JV* a : actsOf(uid)) if ((*a)["type"].str() == "move") return true; return false; }
    void clearTraffic() {
        std::unordered_set<int> stuckTiles;
        for (const auto& u : units_) {
            if (u.acted || u.moves <= 0 || u.domain != "land" || u.greatPerson) continue;
            if (hasMoveAction(u.id)) continue;
            bool wants = u.type == "settler" ? !findAct(u.id, "found") || memIn_["stuck"][std::to_string(u.id)].in(0) >= 2
                       : u.type == "builder";
            if (wants) stuckTiles.insert(u.tile);
        }
        JV stuck = JV::obj();
        for (const auto& u : units_) if (stuckTiles.count(u.tile)) stuck.put(std::to_string(u.id), JV(memIn_["stuck"][std::to_string(u.id)].in(0) + (pass_ == 0 ? 1 : 0)));
        mem_.put("stuck", stuck);
        // 城市造好的单位无处部署时，城市本身也算堵点
        for (const auto& c : cities_)
            if (!c.prodItem.empty() && unitSpec(c.prodItem) && c.prodCost > 0 && c.prodProgress >= c.prodCost * 1.05) stuckTiles.insert(c.tile);
        if (stuckTiles.empty()) return;
        // 沿着被己方单位占据的格子向外找（最多 4 层），让最外圈还能动的单位挪到簇外
        std::unordered_map<int, int> depth;
        std::vector<int> frontierQ(stuckTiles.begin(), stuckTiles.end());
        for (int t : frontierQ) depth[t] = 0;
        std::array<int, 6> nb;
        for (size_t i = 0; i < frontierQ.size(); ++i) {
            int t = frontierQ[i];
            if (depth[t] >= 4) continue;
            neighbors(t, nb);
            for (int n : nb) if (n >= 0 && ownUnitTiles_.count(n) && !depth.count(n)) { depth[n] = depth[t] + 1; frontierQ.push_back(n); }
        }
        int moves = 0;
        std::vector<int> byDepth(frontierQ.begin(), frontierQ.end());
        std::sort(byDepth.begin(), byDepth.end(), [&](int a, int b) { return depth[a] > depth[b]; });
        for (int tile : byDepth) {
            if (moves >= 4) break;
            for (auto& b : units_) {
                if (b.tile != tile || usedUnits_.count(b.id) || b.domain != "land") continue;
                const City* c = myCityAt(b.tile);
                if (c && !b.civilian && (cityThreat_[c->id] > 10 || garrisonOf_.count(b.id))) continue;
                const JV* pick = nullptr; double best = -1e9;
                for (const JV* a : actsOf(b.id)) {
                    if ((*a)["type"].str() != "move" || transitBlocked(*a)) continue;
                    int t = (*a)["tile"].in(-1);
                    if (T(t).cityId >= 0 || depth.count(t)) continue;
                    int nearStuck = 99; for (int st : stuckTiles) nearStuck = std::min(nearStuck, dist(t, st));
                    double v = nearStuck * 4.0 - (b.civilian ? (incoming(t, 1.0) > 0 ? 100 : 0) : incoming(t, defenseOf(b)) * 0.5);
                    std::array<int, 6> nb2; neighbors(t, nb2); int free = 0;
                    for (int m : nb2) if (m >= 0 && T(m).known && !T(m).water && !T(m).mountain && !ownUnitTiles_.count(m) && !claimed_.count(m)) ++free;
                    v += free * 1.5;
                    if (v > best) { best = v; pick = a; }
                }
                if (pick) { commitMove(b, *pick, 2450); ++moves; break; }
            }
        }
    }

    // ----------------------------------------------------------------------------------
    // 开拓者
    // ----------------------------------------------------------------------------------
    void settleUnits() {
        std::set<int> reserved;
        JV settleMem = JV::obj();
        for (auto& u : units_) {
            if (u.type != "settler" || usedUnits_.count(u.id)) continue;
            const JV* found = findAct(u.id, "found");
            double here = settleable(u.tile) ? siteScore(u.tile) : -1e9;
            if (found && cities_.empty()) {
                // 首城：除非相邻有明显更好的位置，否则原地建城
                double bestAdj = here; const JV* adjMove = nullptr;
                if (turn_ <= 2) for (const JV* a : actsOf(u.id)) if ((*a)["type"].str() == "move") {
                    int t = (*a)["tile"].in(-1);
                    if (dist(t, u.tile) != 1) continue;
                    double s = siteScore(t);
                    if (s > bestAdj * 1.22 + 3) { bestAdj = s; adjMove = a; }
                }
                if (adjMove && memIn_["moved1"].in(0) == 0) { commitMove(u, *adjMove, 2600); mem_.put("moved1", JV(1)); continue; }
                emit(*found, 2950); usedUnits_.insert(u.id); continue;
            }
            // 目标：记忆中的目标仍然有效则沿用
            int target = memIn_["set"][std::to_string(u.id)].in(-1);
            double targetScore = target >= 0 ? siteScore(target) : -1e9;
            if (target >= 0 && (targetScore < -1e8 || reserved.count(target))) { target = -1; targetScore = -1e9; }
            if (memIn_["stuck"][std::to_string(u.id)].in(0) >= 3) { target = -1; targetScore = -1e9; }
            const auto& fromUnit = field({u.tile}, F_LAND_CIV);
            double bestV = -1e9; int bestT = -1;
            for (const auto& s : sites_) {
                if (reserved.count(s.tile)) continue;
                bool conflict = false; for (int r : reserved) if (dist(r, s.tile) < 4) conflict = true;
                if (conflict) continue;
                float d = fromUnit[s.tile];
                if (d >= INF || d > 18) continue;
                double v = s.score - d * 1.35;
                if (s.tile == target) v += 4;
                if (v > bestV) { bestV = v; bestT = s.tile; }
            }
            if (bestT < 0) {
                // 附近没有好位置：去最近的任何可建城地点
                for (const auto& s : sites_) {
                    if (reserved.count(s.tile)) continue;
                    float d = fromUnit[s.tile];
                    if (d >= INF) continue;
                    double v = s.score * 0.3 - d;
                    if (v > bestV) { bestV = v; bestT = s.tile; }
                }
            }
            if (bestT >= 0) { target = bestT; targetScore = siteScore(bestT); }
            if (found && here > -1e8 && (target < 0 || here >= targetScore * 0.86 || u.tile == target || memIn_["idle"][std::to_string(u.id)].in(0) > 10)) {
                emit(*found, 2900); usedUnits_.insert(u.id); continue;
            }
            if (target < 0) { if (found) { emit(*found, 2900); usedUnits_.insert(u.id); } continue; }
            reserved.insert(target);
            settleMem.put(std::to_string(u.id), JV(target));
            // 附近有敌人：先退回城市
            bool danger = false; for (const auto& h : hostiles_) if (!h.civilian && dist(h.tile, u.tile) <= h.reach + 1) danger = true;
            const std::vector<float>* f = &field({target}, F_LAND_CIV);
            if (danger && !cities_.empty()) { std::vector<int> home; for (const auto& c : cities_) home.push_back(c.tile); f = &field(home, F_LAND_CIV); }
            const JV* mv = bestMove(u, *f, 0.0, 10.0);
            if (mv) commitMove(u, *mv, 2400);
        }
        mem_.put("set", settleMem);
    }

    // ----------------------------------------------------------------------------------
    // 建造者
    // ----------------------------------------------------------------------------------
    static bool isLuxury(const std::string& r) { return r == "gold" || r == "gems" || r == "spices" || r == "silk" || r == "turtles"; }
    static bool isStrategic(const std::string& r) { return r == "iron" || r == "horses" || r == "oil" || r == "uranium" || r == "niter" || r == "coal" || r == "aluminum"; }
    double improvementPotential(int id) const {
        const Tile& t = T(id);
        if (!t.known || t.water || t.mountain || t.cityId >= 0 || !t.district.empty() || t.wonderSite || t.owner != me_) return -1;
        if (!t.improvement.empty() && !t.pillaged) return -1;
        if (t.pillaged) return 70;
        double v = 0;
        if (!t.resource.empty()) v = isLuxury(t.resource) ? 62 : isStrategic(t.resource) ? 58 : 46;
        else if (t.hill) v = 32;
        else if (t.feature == "forest") v = techs_.count("machinery") ? 20 : 4;
        else if (t.feature == "jungle" || t.feature == "rainforest" || t.feature == "marsh") v = 6;
        else if (t.terrain == "grass" || t.terrain == "plains") v = 24 + (t.river ? 6 : 0);
        else if (t.feature == "floodplains") v = 26;
        else v = 4;
        for (const auto& c : cities_) for (int w : c.worked) if (w == id) { v += 14; break; }
        return v;
    }
    double improveChoiceValue(const Tile& t, const std::string& item) const {
        double v = 10;
        static const std::map<std::string, std::string> RESOURCE_IMPROVEMENT = {
            {"wheat", "farm"}, {"cattle", "pasture"}, {"deer", "camp"}, {"fish", "fishery"}, {"crabs", "fishery"}, {"turtles", "fishery"},
            {"stone", "quarry"}, {"copper", "mine"}, {"iron", "mine"}, {"horses", "pasture"}, {"gold", "mine"}, {"gems", "mine"},
            {"spices", "plantation"}, {"silk", "plantation"}, {"oil", "well"}, {"uranium", "mine"}, {"niter", "mine"}, {"coal", "mine"}, {"aluminum", "mine"}};
        auto it = RESOURCE_IMPROVEMENT.find(t.resource);
        if (it != RESOURCE_IMPROVEMENT.end() && it->second == item) v += isLuxury(t.resource) ? 60 : isStrategic(t.resource) ? 56 : 44;
        if (item == "mine") v += t.hill ? 26 : 4;
        if (item == "farm") v += (t.terrain == "grass" ? 18 : t.terrain == "plains" ? 14 : 4) + (t.river ? 5 : 0) + (t.feature == "floodplains" ? 6 : 0);
        if (item == "lumbermill") v += 16;
        if (item == "quarry") v += 14;
        if (item == "pasture" || item == "camp" || item == "plantation") v += 8;
        return v;
    }
    void workBuilders() {
        std::set<int> reserved;
        JV bmem = JV::obj();
        for (auto& u : units_) {
            if (u.type != "builder" || usedUnits_.count(u.id)) continue;
            // 危险时撤回城市
            bool danger = false; for (const auto& h : hostiles_) if (!h.civilian && dist(h.tile, u.tile) <= h.reach + 1) danger = true;
            if (danger && !cities_.empty()) {
                std::vector<int> home; for (const auto& c : cities_) home.push_back(c.tile);
                const JV* mv = bestMove(u, field(home, F_LAND_CIV), 0.0);
                if (mv) { commitMove(u, *mv, 2350); continue; }
            }
            const Tile& here = T(u.tile);
            const JV* bestA = nullptr; double bestV = 0;
            for (const JV* a : actsOf(u.id)) {
                const std::string& type = (*a)["type"].str();
                double v = 0;
                if (type == "improve") v = improveChoiceValue(here, (*a)["item"].str());
                else if (type == "repair") v = 80;
                else if (type == "clearMarsh") v = 18;
                else if (type == "chop" && (*a)["hint"]["requiresClear"].flag()) v = 30;
                if (v > bestV) { bestV = v; bestA = a; }
            }
            if (bestA && bestV >= 20) { emit(*bestA, 2300); usedUnits_.insert(u.id); reserved.insert(u.tile); continue; }
            // 选目标地块
            int target = memIn_["bld"][std::to_string(u.id)].in(-1);
            if (target >= 0 && (improvementPotential(target) <= 5 || reserved.count(target))) target = -1;
            const auto& fromUnit = field({u.tile}, F_LAND_CIV);
            double best = -1e9; int bestT = target;
            for (const auto& c : cities_) {
                forRadius(c.tile, 3, [&](int id, int) {
                    if (reserved.count(id)) return;
                    double pot = improvementPotential(id);
                    if (pot <= 5) return;
                    float d = fromUnit[id];
                    if (d >= INF) return;
                    double v = pot - d * 3.2 + (id == target ? 6 : 0);
                    if (incoming(id, 1.0) > 0) v -= 60;
                    if (v > best) { best = v; bestT = id; }
                });
            }
            if (bestT < 0) {
                const JV* road = findAct(u.id, "buildRoad");
                if (road && here.owner == me_) { emit(*road, 600); usedUnits_.insert(u.id); }
                continue;
            }
            reserved.insert(bestT);
            bmem.put(std::to_string(u.id), JV(bestT));
            if (bestT == u.tile) continue;
            const JV* mv = bestMove(u, field({bestT}, F_LAND_CIV), 0.0);
            if (mv) commitMove(u, *mv, 2200);
        }
        mem_.put("bld", bmem);
    }

    // ----------------------------------------------------------------------------------
    // 守城
    // ----------------------------------------------------------------------------------
    int desiredGarrison(const City& c) const {
        double ratio = cityThreat_.at(c.id) / std::max(1.0, cityDefense_.at(c.id));
        if (ratio > 0.45) return 3;
        if (c.capital || borderCity(c)) return 1;
        return turn_ > 25 ? 1 : 0;
    }
    void assignGarrisons() {
        std::vector<const City*> order;
        for (const auto& c : cities_) order.push_back(&c);
        std::sort(order.begin(), order.end(), [&](const City* a, const City* b) { return cityThreat_[a->id] > cityThreat_[b->id]; });
        std::unordered_set<int> taken;
        for (const City* c : order) {
            int need = desiredGarrison(*c);
            if (need <= 0) continue;
            // 已在城中的单位
            for (const auto& u : units_) if (!u.civilian && u.domain == "land" && u.tile == c->tile) { garrisonOf_[u.id] = c->tile; taken.insert(u.id); --need; garrisonedCities_.insert(c->tile); }
            if (need <= 0) continue;
            std::vector<std::pair<double, const Unit*>> cand;
            for (const auto& u : units_) {
                if (u.civilian || u.domain != "land" || taken.count(u.id) || usedUnits_.count(u.id) || u.siege) continue;
                int d = dist(u.tile, c->tile);
                if (d > 8) continue;
                double v = d * 3.0 - (u.ranged ? 4 : 0) - u.power() * 0.05;
                cand.push_back({v, &u});
            }
            std::sort(cand.begin(), cand.end(), [](const auto& a, const auto& b) { return a.first < b.first; });
            for (const auto& [v, u] : cand) { if (need <= 0) break; garrisonOf_[u->id] = c->tile; taken.insert(u->id); --need; }
        }
    }

    // ----------------------------------------------------------------------------------
    // 军队调度：守城、清剿营地、集结、攻城、探索、撤退治疗
    // ----------------------------------------------------------------------------------
    int forwardRally() {
        if (objectiveCity_ < 0) return stagingTile_;
        const auto& toObj = field({objectiveCity_}, armyMode_);
        std::vector<int> home; for (const auto& c : cities_) home.push_back(c.tile);
        if (home.empty()) return -1;
        const auto& fromHome = field(home, armyMode_);
        int best = stagingTile_; double bestV = 1e18;
        for (int id = 0; id < W_ * H_; ++id) {
            if (toObj[id] >= INF || fromHome[id] >= INF) continue;
            float d = toObj[id];
            if (d < 3.5f || d > 7.0f) continue;
            const Tile& t = T(id);
            if (!t.known || t.water || (t.owner != me_ && t.owner != NO_OWNER && !hostileOwner(t.owner))) continue;
            double v = fromHome[id] * 1.0 + std::fabs(d - 5.0) * 2.0 - terrainDefense(id) * 0.3;
            if (v < bestV) { bestV = v; best = id; }
        }
        return best;
    }
    std::vector<int> frontierTiles(bool includeVillages) const {
        std::vector<int> out;
        std::array<int, 6> nb;
        for (int id = 0; id < W_ * H_; ++id) {
            const Tile& t = tiles_[id];
            if (!t.known || t.water || t.mountain) continue;
            if (includeVillages && (t.village || t.ruin)) { out.push_back(id); continue; }
            neighbors(id, nb);
            for (int n : nb) if (n >= 0 && !tiles_[n].known) { out.push_back(id); break; }
        }
        return out;
    }
    void moveMilitary() {
        std::vector<int> home; for (const auto& c : cities_) home.push_back(c.tile);
        const bool assaultMode = (mode_ == "war") && objectiveCity_ >= 0;
        const bool gatherMode = (mode_ == "prep" || mode_ == "war") && objectiveCity_ >= 0;
        int rally = gatherMode ? forwardRally() : -1;
        // 统计集结情况
        int armySize = 0, nearObjective = 0, atRally = 0;
        for (const auto& u : units_) {
            if (u.civilian || u.domain != "land" || garrisonOf_.count(u.id)) continue;
            ++armySize;
            if (objectiveCity_ >= 0 && dist(u.tile, objectiveCity_) <= 5) ++nearObjective;
            if (rally >= 0 && dist(u.tile, rally) <= 3) ++atRally;
        }
        fieldArmy_ = armySize;
        int needForAssault = std::max(3, armySize * 3 / 5);
        bool wasAdvancing = memIn_["war"]["adv"].flag() && memIn_["war"]["obj"].in(-1) == objectiveCity_;
        bool advance = assaultMode && (nearObjective + atRally >= needForAssault || (wasAdvancing && (nearObjective >= 3 || nearObjective + atRally >= armySize * 2 / 5)));
        // 开战时机：备战中且兵力已在前线集结
        readyToStrike_ = mode_ == "prep" && atRally + nearObjective >= std::max(5, armySize * 3 / 5) && armySize >= std::max(6, static_cast<int>(cities_.size()) / 2 + 4);
        JV warMem = mem_["war"]; warMem.put("adv", JV(advance)); mem_.put("war", warMem);
        if (gatherMode) {
            int siegeNear = 0; for (const auto& u : units_) if (u.siege && objectiveCity_ >= 0 && dist(u.tile, objectiveCity_) <= 3) ++siegeNear;
            const ForeignCity* oc = foreignCityAt(objectiveCity_);
            note("army=" + std::to_string(armySize) + " near=" + std::to_string(nearObjective) + " rally=" + std::to_string(atRally) + "@" + std::to_string(rally) +
                 " adv=" + std::to_string(advance) + " siegeNear=" + std::to_string(siegeNear) + (oc && oc->visible ? " objHp=" + std::to_string(static_cast<int>(oc->hp)) + "/w" + std::to_string(static_cast<int>(oc->walls)) : ""));
        }

        // 威胁中的城市：附近部队回援
        std::vector<int> threatened;
        for (const auto& c : cities_) if (cityThreat_[c.id] / std::max(1.0, cityDefense_[c.id]) > 0.5) threatened.push_back(c.tile);

        // 蛮族营地
        std::vector<int> camps;
        for (int id = 0; id < W_ * H_; ++id) if (tiles_[id].known && tiles_[id].camp && nearestMyCityDist(id) <= 9) camps.push_back(id);

        // 探索目标
        std::vector<int> frontier = frontierTiles(true);

        // 野战：靠近本国或军队的敌方作战单位优先消灭
        std::vector<int> enemyField;
        for (const auto& h : hostiles_) {
            if (h.civilian || killed_.count(h.id) || T(h.tile).water) continue;
            if (nearestMyCityDist(h.tile) <= 5 || (objectiveCity_ >= 0 && dist(h.tile, objectiveCity_) <= 6)) enemyField.push_back(h.tile);
        }
        auto alliesNear = [&](int tile, int radius) { int n = 0; for (const auto& v : units_) if (!v.civilian && v.domain == "land" && dist(v.tile, tile) <= radius) ++n; return n; };

        std::vector<Unit*> order;
        for (auto& u : units_) if (!u.civilian && !usedUnits_.count(u.id)) order.push_back(&u);
        // 先动离目标近的，减少路线互相阻挡
        if (objectiveCity_ >= 0) std::sort(order.begin(), order.end(), [&](Unit* a, Unit* b) { return dist(a->tile, objectiveCity_) < dist(b->tile, objectiveCity_); });
        int explorersAssigned = 0;
        for (Unit* up : order) {
            Unit& u = *up;
            if (usedUnits_.count(u.id) || actsOf(u.id).empty()) continue;
            if (u.domain == "air") continue;
            if (u.domain == "sea") { moveNaval(u, home); continue; }
            const double hpf = u.hpFrac();
            // 1) 重伤：撤回城市治疗
            if (hpf < 0.45 && !home.empty()) {
                double inc = incoming(u.tile, defenseOf(u));
                if (inc > 0 || hpf < 0.3) {
                    const JV* mv = bestMove(u, field(home, F_LAND_MIL), 0.2, 8.0);
                    if (mv) { commitMove(u, *mv, 2100); continue; }
                }
                if (const JV* fort = findAct(u.id, "fortify")) { if (!u.fortified || u.hp < u.maxHp) { emit(*fort, 900); usedUnits_.insert(u.id); continue; } }
            }
            // 2) 驻军
            auto g = garrisonOf_.find(u.id);
            if (g != garrisonOf_.end()) {
                if (u.tile == g->second) {
                    if (const JV* fort = findAct(u.id, "fortify")) if (!u.fortified) { emit(*fort, 800); usedUnits_.insert(u.id); }
                    continue;
                }
                const JV* mv = bestMove(u, field({g->second}, F_LAND_MIL), 0.6);
                if (mv) { commitMove(u, *mv, 2000); continue; }
                continue;
            }
            // 3) 侦察兵
            if (u.spec && (u.spec->flags & U_RECON) && !assaultMode) {
                if (!frontier.empty()) {
                    const JV* mv = bestMove(u, field(frontier, F_LAND_MIL), 0.25, 10.0);
                    if (mv) { commitMove(u, *mv, 1500); ++explorersAssigned; continue; }
                }
                if (!home.empty()) { const JV* mv = bestMove(u, field(home, F_LAND_MIL), 0.3); if (mv) { commitMove(u, *mv, 900); continue; } }
                continue;
            }
            // 4) 回援受威胁城市
            if (!threatened.empty()) {
                int nearest = 999; for (int t : threatened) nearest = std::min(nearest, dist(u.tile, t));
                if (nearest <= 7) {
                    const JV* mv = bestMove(u, field(threatened, F_LAND_MIL), 0.75, 10.0, u.ranged ? u.range : -1, -1);
                    if (mv) { commitMove(u, *mv, 2200); continue; }
                    if (nearest <= 2) { if (const JV* fort = findAct(u.id, "fortify")) if (!u.fortified) { emit(*fort, 900); usedUnits_.insert(u.id); } continue; }
                }
            }
            // 5) 野战狩猎：附近敌军在 5 格内且自身状态良好
            if (!enemyField.empty() && hpf >= 0.6 && !(u.spec && (u.spec->flags & U_RECON))) {
                int nearest = 999; for (int t : enemyField) nearest = std::min(nearest, dist(u.tile, t));
                if (nearest <= 5) {
                    const JV* mv = bestMove(u, field(enemyField, F_LAND_MIL), u.ranged ? 0.4 : 0.7, 10.0, (u.ranged || u.siege) ? std::max(1, u.range) : -1, -1);
                    if (mv) { commitMove(u, *mv, 1950); continue; }
                    if (nearest <= 2) { if (const JV* fort = findAct(u.id, "fortify")) if (!u.fortified) { emit(*fort, 900); usedUnits_.insert(u.id); } continue; }
                }
            }
            // 6) 战役
            if (gatherMode) {
                int goal = advance ? objectiveCity_ : (rally >= 0 ? rally : objectiveCity_);
                if (goal >= 0) {
                    bool assaulting = advance;
                    double tolerance = assaulting ? (u.ranged ? 0.45 : 0.8) : 0.35;
                    int prefer = (assaulting && (u.ranged || u.siege)) ? std::max(1, u.range) : -1;
                    if (assaulting && !u.ranged && !u.siege && u.hpFrac() < 0.6) tolerance = 0.35;
                    if (!assaulting && dist(u.tile, goal) <= 2) {
                        if (const JV* fort = findAct(u.id, "fortify")) if (!u.fortified || u.hp < u.maxHp) { emit(*fort, 700); usedUnits_.insert(u.id); }
                        continue;
                    }
                    // 不孤军冒进：已到城下却没有友军时原地等待
                    if (assaulting && dist(u.tile, objectiveCity_) <= 3 && alliesNear(u.tile, 2) < 3 && !u.ranged) {
                        if (const JV* fort = findAct(u.id, "fortify")) if (!u.fortified) { emit(*fort, 700); usedUnits_.insert(u.id); }
                        continue;
                    }
                    const JV* mv = bestMove(u, field({goal}, armyMode_), tolerance, 10.0, prefer, objectiveCity_);
                    if (mv) { commitMove(u, *mv, assaulting ? 1900 : 1700); continue; }
                    if (const JV* fort = findAct(u.id, "fortify")) if (!u.fortified || u.hp < u.maxHp) { emit(*fort, 600); usedUnits_.insert(u.id); }
                    continue;
                }
            }
            // 7) 清剿蛮族营地（和平时）
            if (!camps.empty() && u.hpFrac() > 0.7 && (u.canCapture || u.ranged)) {
                int nearest = 999; for (int t : camps) nearest = std::min(nearest, dist(u.tile, t));
                if (nearest <= 7) {
                    const JV* mv = bestMove(u, field(camps, F_LAND_MIL), 0.6, 10.0, u.ranged ? u.range : -1, -1);
                    if (mv) { commitMove(u, *mv, 1600); continue; }
                }
            }
            // 8) 早期：一个近战单位帮助探索
            if (turn_ < 30 && explorersAssigned == 0 && scouts_ == 0 && !frontier.empty() && u.hpFrac() > 0.8 && cities_.size() >= 1) {
                const JV* mv = bestMove(u, field(frontier, F_LAND_MIL), 0.3, 10.0);
                if (mv) { commitMove(u, *mv, 1400); ++explorersAssigned; continue; }
            }
            // 9) 平时布防：边境城市附近
            if (!home.empty()) {
                std::vector<int> posts;
                for (const auto& c : cities_) if (borderCity(c) || c.capital) posts.push_back(c.tile);
                if (posts.empty()) posts = home;
                int nearest = 999; for (int t : posts) nearest = std::min(nearest, dist(u.tile, t));
                if (nearest > 2) { const JV* mv = bestMove(u, field(posts, F_LAND_MIL), 0.4); if (mv) { commitMove(u, *mv, 800); continue; } }
            }
            if (const JV* fort = findAct(u.id, "fortify")) if (!u.fortified || u.hp < u.maxHp) { emit(*fort, 500); usedUnits_.insert(u.id); }
        }
    }
    bool readyToStrike_ = false;
    int fieldArmy_ = 0;

    void moveNaval(Unit& u, const std::vector<int>& home) {
        std::vector<int> targets;
        for (const auto& h : hostiles_) if (!h.civilian && T(h.tile).water && nearestMyCityDist(h.tile) <= 8) targets.push_back(h.tile);
        if (!targets.empty()) { const JV* mv = bestMove(u, field(targets, F_SEA), 0.6); if (mv) { commitMove(u, *mv, 1500); return; } }
        if (u.hpFrac() < 0.5 && !home.empty()) { const JV* mv = bestMove(u, field(home, F_SEA), 0.2); if (mv) { commitMove(u, *mv, 1200); return; } }
        // 早期海上探索
        if (turn_ < 80) {
            std::vector<int> fr; std::array<int, 6> nb;
            for (int id = 0; id < W_ * H_; ++id) { const Tile& t = tiles_[id]; if (!t.known || !t.water) continue; neighbors(id, nb); for (int n : nb) if (n >= 0 && !tiles_[n].known) { fr.push_back(id); break; } }
            if (!fr.empty()) { const JV* mv = bestMove(u, field(fr, F_SEA), 0.3); if (mv) { commitMove(u, *mv, 800); return; } }
        }
        if (const JV* fort = findAct(u.id, "fortify")) if (!u.fortified || u.hp < u.maxHp) { emit(*fort, 400); usedUnits_.insert(u.id); }
    }

    // ----------------------------------------------------------------------------------
    // 支援与特殊单位
    // ----------------------------------------------------------------------------------
    void supportUnits() {
        for (auto& u : units_) {
            if (usedUnits_.count(u.id) || !u.civilian || u.type == "settler" || u.type == "builder" || u.type == "trader" || u.greatPerson) continue;
            if (u.type == "great_person" || u.type == "great_admiral" || u.type == "envoy") continue;
            // 专门行动
            const JV* bestA = nullptr; double bestV = 0;
            for (const JV* a : actsOf(u.id)) {
                const std::string& type = (*a)["type"].str();
                double v = 0;
                if (type == "heal") v = 100 + (100 - (*a)["hint"]["health"].num(100));
                else if (type == "spread" || type == "excavate" || type == "establishPark" || type == "concert" || type == "religiousHeal") v = 120;
                else if (type == "theologicalDuel") v = (*a)["hint"]["expectedDamage"].num() > (*a)["hint"]["retaliation"].num() ? 90 : 0;
                if (v > bestV) { bestV = v; bestA = a; }
            }
            if (bestA) { emit(*bestA, 1300); usedUnits_.insert(u.id); continue; }
            // 医疗与攻城器械跟随部队
            if (u.spec && (u.spec->flags & (U_MEDICAL | U_SUPPORT))) {
                std::vector<int> wounded;
                for (const auto& v : units_) if (!v.civilian && v.domain == "land" && (v.hpFrac() < 0.75 || (u.spec->flags & U_SUPPORT))) wounded.push_back(v.tile);
                if (u.spec->flags & U_SUPPORT) { wounded.clear(); if (objectiveCity_ >= 0) for (const auto& v : units_) if (!v.civilian && v.canCapture && dist(v.tile, objectiveCity_) <= 4) wounded.push_back(v.tile); }
                if (!wounded.empty()) { const JV* mv = bestMove(u, field(wounded, F_LAND_CIV), 0.15); if (mv) { commitMove(u, *mv, 1100); continue; } }
            }
        }
    }

    // ----------------------------------------------------------------------------------
    // 空闲：升级、训练老兵、合编、驻防治疗
    // ----------------------------------------------------------------------------------
    void idleUnits() {
        double& budget = goldLeft_;
        double reserve = std::max(60.0, upkeep_ * 4.0 + cities_.size() * 10.0);
        int merges = 0;
        for (auto& u : units_) {
            if (usedUnits_.count(u.id) || u.civilian) continue;
            const JV* up = nullptr; double upCost = 0;
            for (const JV* a : actsOf(u.id)) if ((*a)["type"].str() == "upgrade") {
                double c = (*a)["hint"]["goldCost"].num(1e9);
                double stockCost = (*a)["hint"]["stockCost"].num(0);
                if (stockCost > 0 && (*a)["hint"]["stockAvailable"].num(0) - stockSpent_[(*a)["hint"]["stockResource"].str()] < stockCost) continue;
                if (!up || (*a)["hint"]["strengthGain"].num() > (*up)["hint"]["strengthGain"].num()) { up = a; upCost = c; }
            }
            if (up && budget - upCost >= reserve && (militaristic() || budget > reserve * 2.5)) {
                emit(*up, 1000); usedUnits_.insert(u.id); budget -= upCost; continue;
            }
            if (merges < 1 && landMilitary_ >= static_cast<int>(cities_.size()) * 3 && !garrisonOf_.count(u.id) && u.hpFrac() > 0.9) {
                const JV* mg = findAct(u.id, "mergeCorps");
                if (mg) { int other = (*mg)["targetUnit"].in(-1); if (!usedUnits_.count(other) && !garrisonOf_.count(other)) { emit(*mg, 950); usedUnits_.insert(u.id); usedUnits_.insert(other); ++merges; continue; } }
            }
            bool quiet = incoming(u.tile, defenseOf(u)) <= 0 && T(u.tile).owner == me_;
            if (quiet && u.hpFrac() >= 0.99 && !(mode_ == "war" && !garrisonOf_.count(u.id))) {
                const JV* best = nullptr; int bestRank = 99;
                static const char* MELEE_PREF[] = {"assault", "terrain", "bastion", "medicine"};
                static const char* GARRISON_PREF[] = {"bastion", "assault", "terrain", "medicine"};
                const char* const* pref = garrisonOf_.count(u.id) ? GARRISON_PREF : MELEE_PREF;
                for (const JV* a : actsOf(u.id)) {
                    if ((*a)["type"].str() != "trainVeteran") continue;
                    const std::string& item = (*a)["item"].str();
                    int rank = 10; for (int i = 0; i < 4; ++i) if (item == pref[i]) rank = i;
                    if (rank < bestRank) { bestRank = rank; best = a; }
                }
                if (best) { emit(*best, 650); usedUnits_.insert(u.id); continue; }
            }
            if (const JV* fort = findAct(u.id, "fortify")) if (u.hp < u.maxHp && !u.fortified) { emit(*fort, 450); usedUnits_.insert(u.id); }
        }
    }

    void rememberPositions() {
        JV hist = JV::obj(), idle = JV::obj();
        int n = 0;
        for (const auto& u : units_) {
            if (n++ > 110) break;
            std::string key = std::to_string(u.id);
            JV h = JV::arr();
            const JV& old = memIn_["hist"][key];
            size_t start = old.size() > 3 ? old.size() - 3 : 0;
            for (size_t i = start; i < old.size(); ++i) h.push(old[i]);
            if (h.size() == 0 || h.a.back().in(-1) != u.tile) h.push(JV(u.tile));
            hist.put(key, h);
            if (u.type == "settler") idle.put(key, JV(memIn_["idle"][key].in(0) + (pass_ == 0 ? 1 : 0)));
        }
        mem_.put("hist", hist);
        mem_.put("idle", idle);
    }


    // ----------------------------------------------------------------------------------
    // 外交：开战时机、停战、结好非目标国、处理提案
    // ----------------------------------------------------------------------------------
    bool targetHasWalls(int rival) const { for (const auto& f : fcities_) if (f.owner == rival && f.wallLevel > 0) return true; return false; }
    void decideDiplomacy() {
        const bool solvent = arrears_ <= 0.01 && (netGold_ >= -3 || gold_ >= upkeep_ * 5);
        // 开战
        if (mode_ == "prep" && warTarget_ >= 0 && !atWar_) {
            const Rival& r = rivals_.at(warTarget_);
            double ratio = myLandPower_ / std::max(30.0, r.estimatedPower);
            int prepSince = memIn_["war"]["prep"].in(turn_);
            bool urgent = r.spaceStage >= 2 || (warTarget_ == leaderId_ && r.score > myScore_ * 1.25);
            double needRatio = urgent ? 1.15 : 1.4;
            bool siegeReady = !targetHasWalls(warTarget_) || siegeUnits_ >= 3 || (siegeUnits_ >= 1 && ownedCounts_["batteringram"] + ownedCounts_["siegetower"] > 0) || era_ == 0;
            bool ready = readyToStrike_ || (ratio >= 3.0 && fieldArmy_ >= 8);
            if (r.canDeclare && solvent && ratio >= needRatio && ready && (siegeReady || ratio >= 2.6) && turn_ >= prepSince + 2) {
                for (const JV* a : byType_["war"]) if ((*a)["player"].in(-1) == warTarget_) {
                    emit(*a, 2960);
                    JV war = mem_["war"]; war.put("since", JV(turn_)); war.put("taken", JV(0)); mem_.put("war", war);
                    break;
                }
            }
        }
        // 紧急：对手临近文化胜利。交战双方之间不产生旅游，宣战可以切断它从我国获得的游客
        if (!atWar_ && solvent) {
            for (auto& [id, r] : rivals_) {
                if (!r.alive || r.war || !r.canDeclare || r.cultureRatio < 0.75) continue;
                if (myLandPower_ < 0.6 * r.estimatedPower) continue;
                for (const JV* a : byType_["war"]) if ((*a)["player"].in(-1) == id) {
                    emit(*a, 2965);
                    JV war = JV::obj(); war.put("tgt", JV(id)); war.put("since", JV(turn_)); war.put("taken", JV(0)); mem_.put("war", war);
                    note("cultureBlock:" + std::to_string(id));
                    break;
                }
                break;
            }
        }
        // 停战
        for (auto& [id, r] : rivals_) {
            if (!r.war || !r.canMakePeace) continue;
            double ratio = myLandPower_ / std::max(30.0, r.estimatedPower);
            int len = turn_ - r.sinceTurn;
            bool losing = (homeInDanger_ && ratio < 0.9) || ratio < 0.55;
            bool stale = len > 26 && warCitiesTaken() == 0 && id != leaderId_ && r.cultureRatio < 0.6;
            bool exhausted = len > 50 && ratio < 1.6 && r.cultureRatio < 0.6;
            bool broke = arrears_ > 0.01 && len > 10;
            if (losing || stale || exhausted || broke) {
                for (const JV* a : byType_["peace"]) if ((*a)["player"].in(-1) == id) { emit(*a, 2955); break; }
            }
        }
        // 提案：只接受对我有利的停战
        const JV& proposals = obs_["diplomacy"]["proposals"];
        for (const JV* a : byType_["acceptDiplomacy"]) {
            int pid = (*a)["proposal"].in(-1);
            std::string kind; int from = -1;
            for (const auto& p : proposals.a) if (p["id"].in(-2) == pid) { kind = p["kind"].str(); from = p["from"].in(-1); }
            if (kind == "peace" && from >= 0 && rivals_.count(from)) {
                const Rival& r = rivals_.at(from);
                double ratio = myLandPower_ / std::max(30.0, r.estimatedPower);
                if (ratio < 1.0 || homeInDanger_ || (from != warTarget_ && ratio < 1.8)) emit(*a, 2950);
            }
        }
        // 与非目标国结好，减少被围攻的风险
        int friendships = 0;
        for (const JV* a : byType_["friendship"]) {
            int id = (*a)["player"].in(-1);
            if (id == warTarget_ || friendships >= 2) continue;
            if ((*a)["hint"]["utility"].num(-100) <= 0) continue;   // 对方不会接受
            auto it = rivals_.find(id);
            if (it == rivals_.end() || it->second.war) continue;
            if (id == leaderId_ && it->second.score > myScore_ * 1.2) continue;
            emit(*a, 1800); ++friendships;
        }
    }

    // ----------------------------------------------------------------------------------
    // 城邦
    // ----------------------------------------------------------------------------------
    void decideCityStates() {
        std::map<int, int> sent;
        for (int round = 0; round < 3; ++round) {
            const JV* best = nullptr; double bestV = 0;
            for (const JV* a : byType_["sendCityEnvoy"]) {
                int sid = (*a)["state"].in(-1);
                auto it = cityStates_.find(sid); if (it == cityStates_.end()) continue;
                const CityState& s = it->second;
                int mine = s.myEnvoys + sent[sid];
                double v = 20;
                const std::string& t = s.type;
                if (t == "science") v += mode_ == "space" ? 30 : 22;
                else if (t == "industry") v += 22;
                else if (t == "trade") v += 18;
                else if (t == "military") v += militaristic() ? 22 : 8;
                else if (t == "culture") v += 8;
                else v += 4;
                if (mine + 1 > s.topOther && mine <= s.topOther + 1) v += 30;        // 抢宗主
                else if (mine > s.topOther + 2) v -= 25;                              // 已稳
                else if (s.topOther - mine >= 4) v -= 15;
                if (mine < 1) v += 10;
                if (mine < 3) v += 6;
                if (v > bestV) { bestV = v; best = a; }
            }
            if (!best) break;
            emit(*best, 1500);
            sent[(*best)["state"].in(-1)]++;
            if (byType_["sendCityEnvoy"].size() <= 1) break;
        }
        if (mode_ == "war") for (const JV* a : byType_["levyCityState"]) {
            double cost = (*a)["hint"]["goldCost"].num(1e9);
            if (goldLeft_ - cost > std::max(80.0, upkeep_ * 4)) { emit(*a, 1500); goldLeft_ -= cost; break; }
        }
    }

    // ----------------------------------------------------------------------------------
    // 世界议会：领导权投给自己，其余议题按国家利益
    // ----------------------------------------------------------------------------------
    void decideCongress() {
        double favor = obs_["player"]["diplomaticFavor"].num(0);
        std::set<std::string> done;
        for (const JV* a : byType_["voteCongress"]) {
            const std::string topic = (*a)["topic"].str();
            if (done.count(topic)) continue;
            done.insert(topic);
            JV v = JV::obj();
            v.put("type", JV("voteCongress")); v.put("congress", (*a)["congress"]); v.put("topic", JV(topic));
            int extra = 0;
            auto affordable = [&](int n) { return 5.0 * n * (n + 1) <= favor * 0.7; };
            if (topic == "leadership") {
                int threat = -1, best = 13;
                for (const auto& [id, r] : rivals_) if (r.alive && r.diplomacyPoints > best) { best = r.diplomacyPoints; threat = id; }
                if (threat >= 0) { v.put("choice", JV("lose")); v.put("target", JV(threat)); }
                else { v.put("choice", JV("gain")); v.put("target", JV(me_)); }
                while (extra < 4 && affordable(extra + 1)) ++extra;
            } else {
                int score = 0;
                if (topic == "science") score = (yScience_ >= 0 && mode_ != "war") ? 2 : -1;
                else if (topic == "trade") score = 1;
                else if (topic == "heritage") score = -1;
                else if (topic == "relief") score = militaristic() ? -2 : 1;
                else if (topic == "mercenaries") score = gold_ > 300 || atWar_ ? 2 : -1;
                else if (topic == "urbanization") score = 2;
                else if (topic == "disarmament") score = 1;
                else if (topic == "luxury_ban") score = 2;
                v.put("choice", JV(score > 0 ? "support" : score < 0 ? "oppose" : "abstain"));
                if (score >= 2 && affordable(1)) extra = 1;
            }
            favor -= 5.0 * extra * (extra + 1);
            v.put("extra", JV(extra));
            emitRaw(v, 1700);
        }
    }

    // ----------------------------------------------------------------------------------
    // 间谍：先破坏太空竞赛对手，再偷科技、守自家航天港
    // ----------------------------------------------------------------------------------
    void decideEspionage() {
        double reserve = std::max(80.0, upkeep_ * 4 + 120);
        for (const JV* a : byType_["recruitSpy"]) { double c = (*a)["hint"]["goldCost"].num(120); if (goldLeft_ - c > reserve && cities_.size() >= 4) { emit(*a, 1400); goldLeft_ -= c; } break; }
        std::map<int, std::pair<double, const JV*>> best;
        bool ownPort = false; for (const auto& c : cities_) ownPort |= c.hasDistrict("spaceport");
        for (const JV* a : byType_["spyMission"]) {
            int spy = (*a)["spy"].in(-1);
            const std::string m = (*a)["mission"].str();
            double feasible = (*a)["hint"]["utility"].num(0);
            if (feasible <= -100) continue;
            int cid = (*a)["city"].in(-1);
            int owner = me_; for (const auto& f : fcities_) if (f.id == cid) owner = f.owner;
            double v = 0;
            if (m == "rocketry") v = 300;
            else if (m == "counterspy") v = (ownPort && myCity(cid) && myCity(cid)->hasDistrict("spaceport")) ? 250 : 15;
            else if (m == "technology") { auto it = rivals_.find(owner); v = it != rivals_.end() && it->second.score > myScore_ ? 70 : 40; }
            else if (m == "sabotage") v = owner == warTarget_ ? 60 : 25;
            else if (m == "funds") v = 35;
            else if (m == "unrest") v = owner == warTarget_ ? 55 : 15;
            else v = 20;
            auto& cur = best[spy];
            if (!cur.second || v > cur.first) cur = {v, a};
        }
        for (const auto& [spy, pick] : best) emit(*pick.second, 1400);
    }

    // ----------------------------------------------------------------------------------
    // 总督
    // ----------------------------------------------------------------------------------
    void decideGovernors() {
        std::vector<std::string> pref = {"gov_engineer", "gov_educator", "gov_merchant", "gov_warlord", "gov_diplomat", "gov_curator", "gov_theologian"};
        if (militaristic()) { pref.erase(std::find(pref.begin(), pref.end(), "gov_warlord")); pref.insert(pref.begin(), "gov_warlord"); }
        if (mode_ == "space") { pref.erase(std::find(pref.begin(), pref.end(), "gov_educator")); pref.insert(pref.begin(), "gov_educator"); }
        auto rank = [&](const std::string& g) { auto it = std::find(pref.begin(), pref.end(), g); return it == pref.end() ? 99 : static_cast<int>(it - pref.begin()); };
        const JV* appoint = nullptr;
        for (const JV* a : byType_["appointGovernor"]) if (!appoint || rank((*a)["governor"].str()) < rank((*appoint)["governor"].str())) appoint = a;
        if (appoint) { emit(*appoint, 1600); return; }
        const JV* promote = nullptr;
        for (const JV* a : byType_["promoteGovernor"]) if (!promote || rank((*a)["governor"].str()) < rank((*promote)["governor"].str())) promote = a;
        if (promote) emit(*promote, 1590);
        std::set<std::string> assigned; std::set<int> citiesTaken;
        for (const JV* a : byType_["assignGovernor"]) {
            const std::string g = (*a)["governor"].str();
            if (assigned.count(g)) continue;
            int cid = (*a)["city"].in(-1);
            if (citiesTaken.count(cid)) continue;
            City* c = myCity(cid); if (!c) continue;
            const JV* best = a; double bestV = -1e9;
            for (const JV* b : byType_["assignGovernor"]) {
                if ((*b)["governor"].str() != g || citiesTaken.count((*b)["city"].in(-1))) continue;
                City* cc = myCity((*b)["city"].in(-1)); if (!cc) continue;
                double v = cc->prodYield + cc->pop * 2 + (100 - cc->loyalty) * 3 + (cc->capital ? 10 : 0) + cityThreat_[cc->id] * (g == "gov_warlord" ? 1.0 : 0.0);
                if (v > bestV) { bestV = v; best = b; }
            }
            emit(*best, 1580);
            assigned.insert(g); citiesTaken.insert((*best)["city"].in(-1));
        }
    }

    // ----------------------------------------------------------------------------------
    // 杂项
    // ----------------------------------------------------------------------------------
    void decideMisc() {
        for (const JV* a : byType_["keepCity"]) emit(*a, 2990);
        if (!byType_["leaderAbility"].empty() && !cities_.empty()) emit(*byType_["leaderAbility"].front(), 1650);
        double reserve = std::max(40.0, upkeep_ * 2.0);
        for (const JV* a : byType_["governCity"]) {
            City* c = myCity((*a)["city"].in(-1)); if (!c) continue;
            const std::string item = (*a)["item"].str();
            double cost = (*a)["hint"]["goldCost"].num(1e9);
            if (goldLeft_ - cost < reserve) continue;
            if (item == "relief" && c->loyalty < 60) { emit(*a, 2400); goldLeft_ -= cost; }
        }
        // 购买资源地块
        double rich = std::max(150.0, upkeep_ * 6 + 150);
        if (goldLeft_ > rich) {
            const JV* best = nullptr; double bestV = 0;
            for (const JV* a : byType_["buyTile"]) {
                const Tile& t = T((*a)["tile"].in(-1));
                double v = 0;
                if (isLuxury(t.resource)) v = 40; else if (isStrategic(t.resource)) v = 36; else if (!t.resource.empty()) v = 18;
                v -= (*a)["hint"]["goldCost"].num(999) * 0.1;
                if (v > bestV) { bestV = v; best = a; }
            }
            if (best && goldLeft_ - (*best)["hint"]["goldCost"].num(999) > rich * 0.8) { emit(*best, 900); goldLeft_ -= (*best)["hint"]["goldCost"].num(999); }
        }
    }

    // ----------------------------------------------------------------------------------
    // 输出
    // ----------------------------------------------------------------------------------
    std::string traceNote_;
    void note(const std::string& s) { if (traceNote_.size() < 600) { traceNote_ += s; traceNote_ += ' '; } }
    void emit(const JV& action, double priority) {
        JV o = action;
        const bool envoy = o["type"].str() == "sendEnvoy";
        o.erase("hint"); o.erase("health"); o.erase("distance");
        if (!envoy) o.erase("enemy");
        emitRaw(o, priority);
    }
    void emitRaw(JV o, double priority) {
        o.put("priority", JV(std::clamp(std::round(priority), 0.0, 3000.0)));
        orders_.push_back({std::move(o), priority, seq_++});
    }
    JV assemble() {
        // 超过 128 条时丢弃优先级最低的，保持其余顺序
        if (orders_.size() > 128) {
            std::vector<int> idx(orders_.size());
            for (size_t i = 0; i < idx.size(); ++i) idx[i] = static_cast<int>(i);
            std::stable_sort(idx.begin(), idx.end(), [&](int a, int b) { return orders_[a].priority > orders_[b].priority; });
            std::vector<bool> keep(orders_.size(), false);
            for (size_t i = 0; i < 128; ++i) keep[idx[i]] = true;
            std::vector<Order> kept;
            for (size_t i = 0; i < orders_.size(); ++i) if (keep[i]) kept.push_back(std::move(orders_[i]));
            orders_.swap(kept);
        }
        if (const char* tracePath = std::getenv("LEV_TRACE")) {
            std::map<std::string, int> kinds;
            for (const auto& o : orders_) kinds[o.action["type"].str()]++;
            double est = warTarget_ >= 0 ? rivals_.at(warTarget_).estimatedPower : 0;
            if (FILE* f = std::fopen(tracePath, "a")) {
                std::fprintf(f, "T%d p%d stage=%d techs=%zu set=%d bld=%d mode=%s tgt=%d obj=%d est=%.0f land=%.0f mil=%d siege=%d strike=%d cities=%d sites=%zu exp=%d gold=%.0f net=%.1f |",
                    turn_, pass_, spaceStage_, techs_.size(), settlers_, builders_, mode_.c_str(), warTarget_, objectiveCity_, est, myLandPower_, landMilitary_, siegeUnits_, readyToStrike_ ? 1 : 0,
                    static_cast<int>(cities_.size()), sites_.size(), expansion_ ? 1 : 0, gold_, netGold_);
                for (const auto& [k, n] : kinds) std::fprintf(f, " %s:%d", k.c_str(), n);
                std::fprintf(f, " | %s\n", traceNote_.c_str());
                std::fclose(f);
            }
        }
        JV out = JV::obj();
        JV arr = JV::arr();
        for (auto& o : orders_) arr.push(std::move(o.action));
        out.put("orders", arr);
        mem_.put("by", JV("Leviathan/Devin"));
        if (dumpJson(mem_).size() > 30000) mem_.erase("hist");
        if (dumpJson(mem_).size() > 30000) mem_.erase("idle");
        if (dumpJson(mem_).size() > 30000) mem_.erase("pw");
        out.put("memory", mem_);
        return out;
    }
};

} // namespace lev

// ------------------------------------------------------------------------------------------
// 7. 入口
//    宿主约定：源码中调用 civ::run(...) 的驱动会被常驻启动（CIV_DRIVER_STREAM=1，逐行收发）。
//    这里的 civ::run 是本文件自己的实现，只负责读写与异常兜底，决策全部在 lev::Brain 中。
// ------------------------------------------------------------------------------------------
namespace civ {
inline std::string respond(const std::string& line) {
    lev::JV obs;
    auto t0 = std::chrono::steady_clock::now();
    try { obs = lev::JsonReader(line).parse(); }
    catch (const std::exception& e) { std::cerr << "leviathan: bad observation: " << e.what() << '\n'; return "{\"orders\":[],\"memory\":null}"; }
    if (std::getenv("LEV_PROF")) std::cerr << "parse " << std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count() << "ms" << std::endl;
    try {
        lev::Brain brain(obs);
        std::string out = lev::dumpJson(brain.run());
        if (const char* timing = std::getenv("LEV_TIMING_FILE")) {
            if (FILE* f = std::fopen(timing, "a")) {
                std::fprintf(f, "%d %zu %.1f\n", obs["turn"].in(0), line.size(), std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count());
                std::fclose(f);
            }
        }
        return out;
    }
    catch (const std::exception& e) {
        std::cerr << "leviathan: " << e.what() << '\n';
        lev::JV out = lev::JV::obj(); out.put("orders", lev::JV::arr()); out.put("memory", obs["memory"]);
        return lev::dumpJson(out);
    }
}
inline int run() {
    std::ios::sync_with_stdio(false);
    const char* stream = std::getenv("CIV_DRIVER_STREAM");
    if (stream && *stream && std::string(stream) != "0") {
        std::string line;
        while (std::getline(std::cin, line)) {
            if (!line.empty() && line.back() == '\r') line.pop_back();
            if (line.empty()) continue;
            std::cout << respond(line) << '\n' << std::flush;
        }
        return 0;
    }
    std::string input;
    {
        std::ostringstream buffer;
        buffer << std::cin.rdbuf();
        input = buffer.str();
    }
    while (!input.empty() && (input.back() == '\n' || input.back() == '\r' || input.back() == ' ')) input.pop_back();
    std::cout << respond(input) << '\n' << std::flush;
    return 0;
}
} // namespace civ

int main() { return civ::run(); }
