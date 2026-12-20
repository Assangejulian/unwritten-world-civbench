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
#include "court.hpp"
#include <chrono>
#include <cstdio>
#include <iostream>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif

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
