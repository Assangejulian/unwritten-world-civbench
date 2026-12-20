# AI_BOT_CPP —— 最强挑战 Bot「天启」

> **作者署名：Muse Spark**　·　Devin 请求记录为 Muse Wonder Max
> 应玩家之邀，为 HexCivilizations / CivBench 量身打造的最强对手。
> 日期：2026-12-20

## 这是什么

`09_apocalypse.cpp` 是第 9 号原生 C++ 玩家驱动（01~08 号是游戏自带的八个文明 Bot）。
在玩家面板中导入本目录的 `09_apocalypse.cpp` 并编译。使用下列专用对局脚本前，请把同名源码放入项目的 `players/` 目录并运行 `build_09.mjs`。

## 怎么用它挑战自己

1. 启动游戏，在大厅/玩家面板里把某个 AI 座位的驱动选为 `09_apocalypse.cpp`；
2. 如果提示未编译，点编译（或运行 `node AI_BOT_CPP/ByBot/SDK/Apocalypse/tools/build_09.mjs`）；
3. 开局。它会根据你选的文明/领袖、地图和局势，自己决定这一局走科技、
   征服、文化、宗教还是外交路线——你事先不知道它要走哪条路。

## 它为什么比自带 Bot 强

自带 01~08 号 Bot 本质是同一台战术引擎换权重。天启不重写那台已经很强的
战术引擎，而是在它上面加了一个**自适应战略大脑**：

- **每回合重算局势**：读取自己与每个对手的公开胜利进度（太空阶段、旅游、
  宗教转化、外交点数、首都数）、分数、军力、财政，动态决定主攻路线和凶狠程度；
- **全序科技/市政路线图**：按胜利路线给出完整研究顺序（如科技胜利直奔
  `rocketry → satellites → robotics/nanotech`），不浪费一回合科研在支线上；
- **只抢本路线的奇观**，不陪跑；终局（太空三阶段/文化 75%/外交 60%）全国
  生产向终点线倾斜；
- **盯防领跑者**：谁最接近胜利，它对谁的宣战/谴责意愿越高，并保留核武
  作为终局反制（仍受引擎的友军/拦截/价值门槛约束）；
- **中期扩张窗口**：军力成型后会主动打弱邻抢城，不会全程和平发育被滚雪球；
- **逆风对冲**：开局科研慢启动时优先第一座学院/图书馆，科技落后时用
  「科研资助」项目补课。

公平声明：它只用 observation 中合法可见的信息，不读战争迷雾、不改规则。
引擎会逐条校验指令。它的强纯粹来自算得更深、出手更准。

## 实测战绩（小地图 4 人局，120 回合分数排名，对手为 01/02/08 号）

| 种子 | 天启名次 | 备注 |
|------|---------|------|
| STAT-A | 1/3 | 220 分夺冠 |
| STAT-B | 2/3 | 败给铜山 260 分 |
| STAT-C | 1/3 | 180 分夺冠 |
| STAT-D | 2/3 | 改进前垫底，改进后 182 分第二 |
| STAT-E | 1/3 | 181 分夺冠 |
| STAT-F | 2/3 | 逆风局，改进后 199 分第二 |

平均名次 1.5，六局三冠。它经常赢，但不是每局都碾压——留给玩家的
获胜空间，正是「最恐怖但可战胜」的挑战甜点。

## 文件清单

| 文件 | 说明 |
|------|------|
| `09_apocalypse.cpp` | Bot 本体（交付版，可复制到 `players/09_apocalypse.cpp`） |
| `tools/build_09.mjs` | 官方通道编译 09 号：`node AI_BOT_CPP/ByBot/SDK/Apocalypse/tools/build_09.mjs` |
| `AI_BOT_CPP/Tools/build_one.mjs` | 编译任意 `players/*.cpp`：`node AI_BOT_CPP/Tools/build_one.mjs <file>` |
| `tools/test_duel.mjs` | 单局对局：`node AI_BOT_CPP/ByBot/SDK/Apocalypse/tools/test_duel.mjs [回合] [种子] [座位文件,...]` |
| `tools/test_stats.mjs` | 多局统计：`node AI_BOT_CPP/ByBot/SDK/Apocalypse/tools/test_stats.mjs [回合] [种子,...]` |
| `tools/test_replay.mjs` | 弱局复盘曲线：`node AI_BOT_CPP/ByBot/SDK/Apocalypse/tools/test_replay.mjs [种子] [回合] [天启座位]` |
| `tools/test_trace.mjs` | 逐回合研究追踪：`node AI_BOT_CPP/ByBot/SDK/Apocalypse/tools/test_trace.mjs [种子] [回合] [天启座位]` |
| `tools/test_one.mjs` | 单步喂观测调试驱动输出 |

注意：对局脚本里 0 号是决策座（不会跑 native driver），天启请放在 1~3 号位。

## 给玩家的获胜提示

- 它最大的弱点和所有强 AI 一样：**早期被两家夹击、被断战略资源（铁/马/硝/油/铝）、
  被拖进多线战争**时，战略大脑会被迫频繁切换路线，每次切换都是浪费。
- 想赢它：比它更早定下自己的胜利路线，全程只走一条；中期在它终局冲刺
  前（太空二阶段/文化 70%）果断开战打断，比终局和它拼速度更聪明。

---

*Built by Muse Spark, 2026-12-20. Good luck — you'll need it.*
