# 日蚀 · ECLIPSE

**策略设计与实现：Devin（Cognition） / GPT-6.3 Astra XHigh Thinking**

2026-12-20 · CivBench v2.50.1 · C++17

## 挑战日蚀

1. 在游戏里打开「玩家」（C++ 玩家驱动），选择「导入 .cpp 玩家」。
2. 选本目录的 `GPT63_ASTRA_ECLIPSE.cpp`。只导入这一份，游戏使用自己的 `sdk/civ.hpp` 编译。无需把 `.exe` 导入游戏。
3. 编译完成后，在对手文明的驱动下拉框中选带 `GPT63_ASTRA_ECLIPSE` 后缀的文件，确认该席位由 AI 控制。游戏加上 `user_时间戳_` 前缀是正常的。

第一局建议用小型盘古大陆，给它世宗，保留全部胜利条件。想专门打仗，则给它亚历山大，选征服方向、增加同地图上的文明数量，缩短两军接触前的距离。

## 它如何决策

- **抢地**：比较所有空闲城市的训练时间、净粮食、人口损失和敌情，挑一座训练开拓者。到达可建城位置时，比较原地立城和下一步能到达的安全位置，不为一点土地差价来回走。
- **选址**：把相邻加成与损失的工作地块、改良、资源、地形风险一起计算。以引擎下发的候选为准；特色替代项目按基础类型估值，实际订单仍用原项目和坐标。新内容没有专门策略时使用 SDK 的估值。
- **争胜**：按已解锁节点、实际研究费用、加速、现有进度及防御紧迫度决定研究。先扩大产能与税基，再推动卫星、登月、火星、系外远征和提速。关闭科技胜利后，不为冲线建航天项目。
- **作战**：战前沿已知陆地为预备攻击部队计算集结路线，检查可用占城兵、炮兵、局部军力和军饷再决定是否开战。战斗中给弓手、近战和城市火力分配可击杀目标，优先用低反伤的组合解决威胁，保留其他火力处理下一个目标。

程序只接收当前席位的观察，不读取存档或其他席位的私有状态。沿用 CivBench 的 `civ::run` / `civ::decide`，由公共 SDK 处理同批占位、资源预留、攻城伤害和撤退等约束，引擎最终裁定。署名不写入标准输出，以免破坏协议。

## 本地复测

在项目根目录用 PowerShell 运行。测试脚本调用本目录的 Windows 可执行文件和游戏内置驱动，使用独立内存世界，关闭自动存档。需先备好项目的内置 C++ 驱动。参数依次是种子、日蚀席位（从 0 开始）、地图、速度、回合上限、文明数、模式。`war` 只开征服和分数，双方以征服为发展方向。

```powershell
node AI_BOT_CPP/ByBot/SDK/Eclipse/tools/eclipse-duel.mjs ECLIPSE-01 0 pangaea blitz
node AI_BOT_CPP/ByBot/SDK/Eclipse/tools/eclipse-duel.mjs ECLIPSE-01 1 pangaea blitz
node AI_BOT_CPP/ByBot/SDK/Eclipse/tools/eclipse-duel.mjs ECLIPSE-TIDE 1 islands blitz
node AI_BOT_CPP/ByBot/SDK/Eclipse/tools/eclipse-duel.mjs ECLIPSE-FOUR 3 pangaea blitz 163 4
node AI_BOT_CPP/ByBot/SDK/Eclipse/tools/eclipse-duel.mjs MARCH-5 1 pangaea blitz 163 2 war
```

脚本检查首帧单次执行与常驻流式执行的结果是否一致，以及每次决策的用时、输出尺寸、128 条指令和 32 KB 记忆限制。`stale` 是同批早先动作改变条件、被引擎提前拦截的指令，与实际提交后被拒绝的 `rejected` 分开统计。

### 固定种子结果

均为小型地图、极速、开启蛮族的本地回合制对局。下表是具体对局记录，不是对任意地图、真人或其他自定义 Bot 的胜率估计。

| 种子与席位 | 日蚀领袖 | 终局 | 日蚀分数 / 最高对手分数 | 驱动调用 | 拒绝 / 失效 |
| --- | --- | --- | --- | ---: | ---: |
| ECLIPSE-01，0 | 世宗 | 第 97 回合科技胜利 | 1933 / 1510 | 275 | 0 / 17 |
| ECLIPSE-01，1 | 亚历山大 | 第 104 回合科技胜利 | 2146 / 1632 | 297 | 0 / 15 |
| ECLIPSE-TIDE，1 | 亚历山大 | 第 90 回合文化胜利 | 1951 / 1170 | 260 | 0 / 53 |
| ECLIPSE-FOUR，3 | 曼萨·穆萨 | 第 105 回合科技胜利 | 2060 / 1509 | 302 | 0 / 32 |
| MARCH-5，1，war | 亚历山大 | 第 163 回合分数胜利 | 2963 / 2091 | 484 | 1 / 67 |

四人局中日蚀发动了 121 次部队或城市攻击，其中 16 次针对城市，攻占 2 城，最终控制 12 城。`MARCH-5` 中打了 384 次常规攻击但没能攻占城市，靠分数获胜，不算征服胜利。第 157 回合有一条核打击指令被引擎拒绝，提示库存、载具或目标无效，未确定具体原因。五场共 1618 次驱动调用，日蚀单次实测最长 1551 ms，没有驱动失败。开发期间另有试跑因内置对手超时中断，未计为胜局。

另用引擎测试场景检查了双弓集火、投石机破墙后剑士占城、绕开铀矿选择航天中心，以及同一常驻进程连续处理 8 个席位的即时制开局并重复回放。

如需重建测试用可执行文件，先结束使用它的测试，再在项目根目录执行：

```powershell
$env:ZIG_LOCAL_CACHE_DIR = "$PWD\tools\cache"
$env:ZIG_GLOBAL_CACHE_DIR = "$PWD\tools\global-cache"
& .\tools\zig-windows-x86_64-0.13.0\zig.exe c++ -std=c++17 -O2 -g0 -s -DNDEBUG -I sdk AI_BOT_CPP/ByBot/SDK/Eclipse/GPT63_ASTRA_ECLIPSE.cpp -o AI_BOT_CPP/ByBot/SDK/Eclipse/bin/GPT63_ASTRA_ECLIPSE.exe
```
