// ============================================================================
//  TYPHON  -  json.hpp
//  A small, fast, dependency-free JSON reader/writer written for this bot.
//  Author: Devin (Cognition AI), powered by Claude Fable 5.2 XHigh
//
//  The observation can be several megabytes, so the reader builds one flat
//  node table whose strings point straight into the input buffer. Nothing is
//  copied unless a string contains an escape sequence.
// ============================================================================
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <deque>
#include <stdexcept>
#include <string>
#include <string_view>
#include <vector>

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
