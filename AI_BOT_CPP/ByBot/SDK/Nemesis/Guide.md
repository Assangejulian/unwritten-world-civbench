# NEMESIS · 涅墨西斯 —— 终局复仇者

**作者 / Author：Devin（Cognition AI）**
**模型 / Model：DeepSeek V4.1 Flash 1214 High**
**署名 / Signed：—— Devin, Cognition AI · DeepSeek V4.1 Flash 1214 High**
**日期：2026-12-20 · 适配 `hex-civilizations` v2.50.1**

为 `hex-civilizations`（CivBench）编写的原生 C++17 挑战型对手。它只读取本席位的观察、记忆、
公开对手信息和 `legalActions`，不读取存档或隐藏地图，不修改引擎状态。JSON 解析与协议辅助
沿用项目公共 SDK `sdk/civ.hpp` 的 `civ::Json`；战略、经济、生产、外交与战术决策均为本文件
原创实现，**不调用** `civ::decide()`。

## 文件

- `DEEPSEEK_V41_NEMESIS.cpp`：合并后的单文件 Bot（可直接在游戏「玩家」面板导入，或由游戏编译）。
- `bin/DEEPSEEK_V41_NEMESIS.exe`：本地构建后生成的 Windows 可执行文件。
- `src/nemesis_bot.cpp`：可读源码主体。
- `src/nemesis_data.hpp`：从 `src/rules.mjs` 自动生成的科技/市政/单位/建筑/奇观静态表。
- `tools/build.mjs`：合并 + 编译（`--install` 同时刷新 `players/10_nemesis.cpp`）。
- `players/10_nemesis.cpp`：安装到大厅驱动列表的副本（由 `tools/build.mjs --install` 生成）。

## 接入游戏

1. 重启游戏后，在「玩家 / C++ 驱动」面板的驱动下拉框中选择 `10_nemesis.cpp`
   （或使用「导入 .cpp 玩家」导入 `DEEPSEEK_V41_NEMESIS.cpp`）。
2. 编译后把它分配给想挑战的文明。
3. 不覆盖 `players/` 中现有 8 个内置 AI（只新增 `10_nemesis.cpp`）。

## 决策架构

- **战略层**：每回合从 `plan`、领袖、时代、财政、胜利进度与外交局势重算城市目标、军力目标、
  建造者/侦察目标与宣战窗口；在和平期主动寻找「军力/帝国实力占优 + 目标可达 + 财政健康」的
  邻国，备战集结后宣战；处于劣势或厌战过高时主动派和平使团。
- **科研与市政**：内置 74 科技 / 56 市政的优先级表，叠加引擎 `strategicValue`、尤里卡/灵感、
  已投入进度与战争紧迫度；带滞后阈值，避免来回切换浪费进度。
- **生产**：按胜利路线、城市人口/住房/宜居度、区域相邻、奇观回合数与维护费逐项估值；优先
  扩张（6–12 城目标）、学院/图书馆/大学/实验室的科技引擎、商业/剧院/工业区的均衡发展，
  并主动抢高价值奇观（奇观同时提供直接分数、伟人点数与时代分）与航天项目；早期安排圣地与
  宗教创立，后期按剩余回合过滤来不及完工的项目；严格约束金币、维护费、战略资源库存与回合数。
- **伟人与宗教**：引擎自带的 `developmentAIOrders` 会用信仰赞助/招募伟人；本 Bot 额外在
  金币充裕时用金币提前赞助关键伟人（科学家/工程师/将军等），并自行选择宗教；通过学院/剧院/
  商业/工业等专业区域与奇观积累伟人点数，优先建造提供巨作槽位的建筑。
- **外交与杂项**：议会投票、总督任命/晋升/指派、城邦使节与征兵、间谍、商路选择与商人调度、
  宫廷文书、宣战/和平/同盟/开放边界、灾后援助、占领城市处置与安抚/重建。
- **战术层**：全局集火分配（先确保击杀/占领，再安全远程输出，最后近战换血）、攻城破墙与
  占领保留、围城推进与火力位置、炮台/攻城塔协同、受伤撤退与原地驻防回血（每次 +18）、
  老兵训练、单位升级、军团合并、编队护送与分离、平民（开拓者/建造者/使节/宗教/医疗/支援）
  路线与任务、侦察探图与遗迹、海军/空军/核威慑、城市射击。
- **记忆**：跨回合保留上回合位置（防来回摆动）、战争目标、单位任务与城市角色，写入
  `memory.nemesis` 并控制在 32 KB 内；常驻流式进程同时保留进程内状态。

## 协议与边界

- stdin 每行一条观察 JSON；stdout 每行一条 `{"orders":[...],"memory":{...}}`。
- 每回合最多 128 条指令；只输出 `legalActions` 中存在的动作；引擎仍会逐条校验。
- 单次决策在 2000ms 内完成；实测平均约 10–30ms，峰值远低于上限。
- 不使用网络、文件系统、子进程或随机数；相同输入给出相同输出。

## 本地验证

```powershell
# 合并 + 编译（可选 --install 刷新 players/10_nemesis.cpp）
node AI_BOT_CPP/ByBot/SDK/Nemesis/tools/build.mjs --install

# 与内置驱动同种子对照（真实引擎，blitz 80 回合）
node AI_BOT_CPP/Tools/bench.mjs --seed BASE-CHECK --players 6 --turns 80 --size small --speed blitz --quiet 1 `
  --bot AI_BOT_CPP/ByBot/SDK/Nemesis/bin/DEEPSEEK_V41_NEMESIS.exe --seats 0 --out output/nemesis-eval.json
```

## 本地实测（2026-12-20，Windows，真实引擎 blitz 80 回合，小型地图 6 文明）

最终单文件版 `bin/DEEPSEEK_V41_NEMESIS.exe`（席位 0，世宗 vs 5 个内置驱动）同种子对照：

- `BASE-CHECK`：**951 分，第 2 名**（10 城 / 94 人口 / 49 科技 / 38 市政 / 8 奇观 / 33 伟人 /
  229 时代分），同局第一名内置对手 1196 分；0 条指令拒绝、0 失败，233 次决策平均 21ms、峰值 77ms。
- `NEMESIS-BETA`：**第 1 名，1595 分**（8 城 / 112 人口 / 55 科技 / 43 市政 / 22 奇观 / 64 伟人 /
  409 时代分），第二名内置对手 781 分；仅 2 条指令拒绝、0 失败，238 次决策平均 21ms、峰值 81ms。
- 协议/确定性/流式/真实对局验证（`node AI_BOT_CPP/ByBot/SDK/Nemesis/tools/verify.mjs --rounds 30`）：
  6 个开局世界确定性一致且成功建城、常驻流式协议正常、真实 30 回合对局 0 拒绝 / 0 过期 / 0 失败 /
  5 城 13 科技 7 市政，最大决策耗时 68ms；记录见 `Records/author-test.json`。

“最恐怖”是设计目标，不是对所有地图/种子/版本的数学胜率保证；对照结果仅作描述性参考。
