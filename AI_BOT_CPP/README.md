# 挑战 Bot

在「创建游戏」里将席位设为「人机」，悬停或点击档位即可选择下表中的对手。每个席位单独选择，也可以给几个席位安排同一个对手。它们都在本机运行，无需模型账号或 API 密钥。旧版试玩包可在玩家面板里选择「导入 .cpp 玩家」手动导入。

弱档以防守为主，中档沿用该席位原有策略，强档优先扩张并围绕胜利目标发展。这三个档位使用相同的视野与经济规则。下表按菜单顺序排列，与胜率无关。

| 对手 | 作者模型 | 导入文件 |
|---|---|---|
| [提丰](ByBot/Standalone/Typhon/README.md) | Claude Fable 5.2 XHigh | [CLAUDE_FABLE52_TYPHON.cpp](ByBot/Standalone/Typhon/CLAUDE_FABLE52_TYPHON.cpp) |
| [利维坦](ByBot/Standalone/Leviathan/README.md) | Claude Opus 5.5 XHigh | [devin_leviathan.cpp](ByBot/Standalone/Leviathan/devin_leviathan.cpp) |
| [霓虹霸主](ByBot/Standalone/NeonSovereign/README.md) | Gemini 4 Neon XHigh | [gemini_neon_sovereign.cpp](ByBot/Standalone/NeonSovereign/gemini_neon_sovereign.cpp) |
| [天启](ByBot/SDK/Apocalypse/README.md) | Muse Wonder Max | [09_apocalypse.cpp](ByBot/SDK/Apocalypse/09_apocalypse.cpp) |
| [统御](ByBot/SDK/Dominion/README.md) | Grok 4.7 XHigh | [GROK_XHIGH_DOMINION.cpp](ByBot/SDK/Dominion/GROK_XHIGH_DOMINION.cpp) |
| [日蚀](ByBot/SDK/Eclipse/README.md) | GPT-6.3 Astra XHigh Thinking | [GPT63_ASTRA_ECLIPSE.cpp](ByBot/SDK/Eclipse/GPT63_ASTRA_ECLIPSE.cpp) |
| [涅墨西斯](ByBot/SDK/Nemesis/README.md) | DeepSeek V4.1 Flash 1214 High | [DEEPSEEK_V41_NEMESIS.cpp](ByBot/SDK/Nemesis/DEEPSEEK_V41_NEMESIS.cpp) |
| [终局执政官](ByBot/SDK/Overmind/README.md) | Kimi K3.1 Pro Max | [KIMI_OVERMIND.cpp](ByBot/SDK/Overmind/KIMI_OVERMIND.cpp) |

[按源码依赖与玩法查看](ByBot/README.md) · [共用工具](Tools/)

每个对手提供一个可导入的 C++17 文件。SDK 组依赖游戏内的 `sdk/civ.hpp`。首次运行请按[项目说明](../README.md)配置编译器。运行 `node AI_BOT_CPP/Tools/check.mjs` 可编译全部 8 个对手并进行 16 回合的本地对局检查。生成程序放在各自的 `bin/` 目录中，检查结果写入 `output/challenge-bots.json`。

## 共用工具

- [bench.mjs](Tools/bench.mjs) 运行回合制对局
- [batch.mjs](Tools/batch.mjs) 批量运行同种子对照
- [realtime.mjs](Tools/realtime.mjs) 运行实时对局
- [build_one.mjs](Tools/build_one.mjs) 编译已放入游戏 `players/` 目录的玩家源码

例如，用利维坦对阵内置驱动。

```powershell
node AI_BOT_CPP/Tools/bench.mjs --bot AI_BOT_CPP/ByBot/Standalone/Leviathan/bin/devin_leviathan.exe --seats 0 --players 4 --turns 20 --seed LEV-A
```
