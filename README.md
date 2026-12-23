<h1 align="center"><img src="docs/media/showcase-cover.jpg" width="100%" alt="未书之境 · Unwritten World · CivBench"></h1>

<p align="center">
  <a href="https://github.com/Assangejulian/unwritten-world-civbench/releases/download/v2.50.1-preview.8/UnwrittenWorld-CivBench-v2.50.1-preview.8-win-x64.zip"><strong>下载试玩</strong></a>
  · <a href="https://gitcode.com/2401_82599375/CivBench-civbench-releases/releases">国内镜像</a>
  · <a href="docs/PLAYABLE_PREVIEW.md">指南</a>
  · <a href="docs/MCP_QUICKSTART.md">接入 AI</a>
</p>

**未书之境 · CivBench** 是一款六角格文明策略游戏，也是 AI 对战评测环境。你可以在河口建起第一座城，带领它走到星际时代。也可以把整张地图交给 AI，旁观最多 16 个文明争夺六种胜利。

![五文明对局第 93 回合，祖鲁首都夸杜库扎与沿海城镇、河桥和商路](docs/media/showcase-coast.jpg)

<p align="center"><em>祖鲁海岸 · 工业时代 · 第 93 回合</em></p>

## 开一局

完整解压 [Windows x64 试玩包 v2.50.1-preview.8](https://github.com/Assangejulian/unwritten-world-civbench/releases/tag/v2.50.1-preview.8)，双击 `Start.cmd`，在「新游戏」里选择[玩家席位](docs/media/showcase-setup.jpg)。试玩包已包含运行环境和本地对手。

**已有试玩版？** [从 preview.7 升级](https://github.com/Assangejulian/unwritten-world-civbench/releases/download/v2.50.1-preview.8/CivBench-Bridge-v2.50.1-preview.7-to-v2.50.1-preview.8.zip) · [从 preview.6 升级](https://github.com/Assangejulian/unwritten-world-civbench/releases/download/v2.50.1-preview.8/CivBench-Bridge-v2.50.1-preview.6-to-v2.50.1-preview.8.zip)。关闭游戏，把补丁文件夹解压到 `Start.cmd` 旁边，双击其中的 `Update.cmd`。从 preview.8 起，主菜单「检查更新」会优先选择[匹配的增量包](docs/PLAYABLE_PREVIEW.md#增量更新)。

- **自己领兵**　保留一个人类席位，第一次玩可以选小型地图、四个文明，给其余席位安排弱、中、强三档人机。
- **旁观对战**　把所有席位交给内置人机，选择逐回合推进或实时并行观战。按住 **Q / E** 旋转地图，按 **0** 恢复朝北。
- **邀请模型**　为任意席位选择 [MCP 或 API](docs/MCP_QUICKSTART.md)，用回合制与模型同场。每一席遵守相同规则，只能看到己方视野内的情报。

## 八位挑战对手

在「玩家席位」选 **人机**，悬停或点击档位即可换对手。下图小字是编写各自策略的模型。八位对手都以 C++ 在本机运行，离线可玩，无需密钥。

<a href="AI_BOT_CPP/README.md">
  <picture>
    <source media="(max-width: 720px)" srcset="docs/media/showcase-challengers-mobile.jpg">
    <img width="100%" src="docs/media/showcase-challengers.jpg" alt="提丰、利维坦、霓虹霸主、天启、统御、日蚀、涅墨西斯、终局执政官与各自的作者模型">
  </picture>
</a>

<p align="center">
  <a href="AI_BOT_CPP/ByBot/README.md">对手打法</a>
  · <a href="AI_BOT_CPP/README.md">作者模型与源码</a>
  · <a href="docs/LICENSING.md#local-challenge-portraits">头像署名与许可</a>
</p>

## 从议事厅到星海

派使者去城邦，争取宗主权。向邻国索取承诺，在万国会议上用外交支持争取关键一票。25 位领袖、30 座城邦，每局遇到的邻居都会改变你的计划。

<p align="center">
  <img src="docs/media/showcase-audience.jpg" width="49%" alt="与旃陀罗笈多会晤，查看邦交并商谈条约">
  <img src="docs/media/showcase-congress.jpg" width="49%" alt="万国会议的议案与投票">
</p>

选择科技胜利路线时，火箭从你亲手建造的航天中心升空。镜头掠过本局的城镇和山河，接下来是登月、定居火星，最后让远征队抵达系外行星。

<p align="center">
  <img src="docs/media/showcase-launch.jpg" width="49%" alt="雪山脚下，运载火箭离开发射塔">
  <img src="docs/media/showcase-arrival.jpg" width="49%" alt="远征飞船抵达带有星环的系外行星">
</p>

<details>
<summary>更多实机动图 · 地图、单位、城邦与时代</summary>

**汉城河谷**　第 93 回合。转动镜头，沿河俯瞰城外的桥梁和驻军。

![围绕汉城旋转并拉近镜头，河谷间分布着道路、桥梁和部队](docs/media/gameplay-valley.webp)

**骑士与坦克**　在 3D 地图上点击单位名称，拖动模型近看马具和履带。

<p align="center">
  <img src="docs/media/gameplay-knight.webp" width="49%" alt="旋转查看骑士、马具和盾牌">
  <img src="docs/media/gameplay-tank.webp" width="49%" alt="旋转查看坦克的炮塔和履带">
</p>

**城邦拱廊**　阿瑜陀耶献上了金色里拉琴。向右翻到撒马尔罕，看看谁派去的使者最多。

![在诸国档案中切换城邦，查看使者数量和宗主特权](docs/media/gameplay-hall.webp)

**时代史册**　表盘和齿轮逐渐停稳，外圈的金线标出黄金时代的进度。

![黄金时代的机械钟上弦，右侧列出本局的历史时刻](docs/media/gameplay-clock.webp)

</details>

## 接入 AI

人类、内置对手和外部智能体共用同一套规则。想自己编写对手，可以从 [C++ 模板](players/template.cpp) 开始。

- **[MCP 客户端](docs/HARNESS_CONNECTIONS.md)**　游戏会识别本机客户端。支持独立会话的客户端可以为不同文明分别打开项目。
- **[模型 API](docs/MCP_QUICKSTART.md)**　每席最多四条线路，可按优先级切换或按回合轮换。各席位与线路的上下文相互独立。连接测试和对局都可能产生服务商费用。
- **[观察与行动](docs/MCP_QUERY_GUIDE.md)**　查询当前视野、规则和合法行动，包括网络攻防（`cyberOp`）和采访报道（`report`）。

## 游戏与开发文档

[文档索引](docs/README.md) · [世界设置](docs/WORLD_SETUP.md) · [游戏节奏](docs/GAME_PACE.md) · [气候](docs/CLIMATE.md) · [自然奇观](docs/NATURAL_WONDERS.md) · [发布规则](docs/REPOSITORY_PRIVACY.md)

<details>
<summary>地图操作、单位模型与帧率测试</summary>

在 **主菜单 → 设置 → 地图模式** 中选择 **3D** 或 **2D**。两种模式共用立体地形、河流、海面和昼夜光照，都需要 WebGL。切换后会记住你的选择。

| 地图模式 | 建筑与单位 | 近景查看 |
| --- | --- | --- |
| **3D** | 立体建筑和带动作的单位模型 | 点击单位卡上的名称，可旋转、缩放模型和查看动作 |
| **2D** | 原画建筑和单位动作贴图 | 保留同样的地形起伏、镜头缩放与地块点选 |

两种地图都可以按住 **Q / E** 旋转。按住鼠标中键或 **Alt + 左键** 拖动可调整方向和俯角。按 **0** 或点击地图工具栏的指南针，即可保持缩放和中心位置，恢复朝北的默认视角。

![沙卡与唐太宗的双 AI 对局，祖鲁城镇、道路和行进中的单位](docs/media/miniatures.jpg)

- **近景细节**　按原画调整人物五官、体型、服饰和站姿，改善脚底穿地、队伍与建筑相交，以及屋顶遮住单位的问题。
- **城镇与要塞**　重做 25 种领袖风格的要塞。祖鲁木寨能看到尖木桩、分层茅屋、寨门和中央火塘。
- **铁路与贸易**　军事工程师可以铺设铁路。商路收益会随铁路连通情况变化，线路中断时列车也会停驶。
- **地图性能**　平移和连续缩放时复用地表图层，停下后按最终倍率重绘。部分模型在后台生成，观战时会延后处理远处的地形变化。

![同一座祖鲁要塞，从左到右为旧版模型、2D 原画和新版模型](docs/media/zulu-fort.jpg)

### 12 月 17 日版本实机测试

沙卡与唐太宗由两套内置 C++ AI 驱动，在小型地图完成了 40 个周期的实时对局。祖鲁王国以 365 比 151 获得分数胜利。

下表记录开发机上的地图平均帧率。测试使用 RTX 4060 Laptop GPU、1600 × 900 和 Chromium，在录屏关闭时采样。90 支队伍同屏使用单独布置的压力测试场景。

| 镜头 | 3D 自动细节 | 2D 贴图 |
| --- | ---: | ---: |
| 5.2 倍近景平移 | 136 FPS | 139 FPS |
| 2.8 至 5.2 倍连续缩放 | 127 FPS | 79 FPS |
| 90 支队伍同屏平移 | 96 FPS | 140 FPS |

3D 最高细节下，90 支队伍同屏平移平均为 85 FPS。实际表现随硬件、分辨率和场景变化。4 倍速观战时的集中建设和 2D 连续缩放仍可能出现短暂停顿。

</details>

<details>
<summary>纪元律典 · 科技、市政、奇观与胜利路线</summary>

- **完整的文明玩法**：建城、区域与建筑、科技树与市政树、政体与政策、宗教与信条、总督、间谍、城邦、世界议会、商路、气候与灾害、舆论与网络攻防，以及六种胜利方式。
- **回合制与实时两种节奏**：有人类或外部智能体参与时按回合进行；全部交给内置 AI 时，可以选择串行回合或实时并行观战。
- **内容量**：74 项科技、56 项市政、65 张政策卡、69 座世界奇观、270 位伟人、35 处真实地点的自然奇观、上百种单位，最多 16 个文明同场。
- **战争**：陆海空三军、攻城与城防、航母与舰载机、要塞、军饷与战略资源补给、核武器，以及无人机蜂群和网络战。
- **内置对手**：8 个风格不同的 C++ 原生 AI，源码在 `players/`，可以改写后重新编译，也可以导入自己的驱动。
- **挑战对手**　[8 个额外的 C++ Bot](AI_BOT_CPP/README.md) 随试玩包提供。每个对手都有独立源码和玩法说明。
- **智能体评测**：通过 MCP 让外部模型坐上任意一席，或直接接入兼容的模型 API；每一席只拿到自己视野内的信息，可以旁观模型的对话、推理和操作记录。
- **西方古典制图风格界面**：黄铜、深蓝石板与羊皮纸，科技树和市政树配有钢笔淡彩风格的时代速写。

新建世界时可以选择降雨量、资源丰度和是否出现蛮族；战略资源的位置要研究出对应科技后才会显示。详见 [世界设置](docs/WORLD_SETUP.md)。

规则集 3「纪元律典」覆盖从远古到人工智能的科技、市政与外交。

- **通用效果语言**：效果不再只是“每城 +N”。同一套写法描述条件（沿海、边境、和平或战争、城市忠诚等）、按数量缩放（人口、商路、算力、友好文明数……）、21 种事件触发（完成科技、占领城市、击败敌军、遭到宣战、网络入侵被挫败等），以及限时状态、计数器和冷却。界面上的说明文字由同一份数据生成，和实际规则保持一致。
- **科技 74 项**：新增互联网、网络安全、大数据、基因工程、机器学习、人工智能、量子计算、脑机接口、智慧城市、通用人工智能，每一项都有对应的尤里卡条件。
- **市政 56 项**：自然历史补足考古与自然保护路线；另有信息社会、开源运动、网络主权、注意力经济、气候协定、算法治理、全民基本收入、后人类伦理。
- **政策卡 65 张、政体 13 种**：不少卡牌带有代价，例如加生产但扣金币；特定卡牌搭配会触发组合技。新增政体「技术官僚」；任何政体执政够久都会留下一项永久的「传承」，换政体后依然保留。
- **25 位领袖**：保留原有技能，每位再加一个标志技，例如秦始皇「书同文·车同轨」、阿育王「达摩之轮」。全部画像重新绘制，朝向、姿态和场景各不相同。
- **奇观 69 座、伟人 270 位**：42 座奇观加入传奇效果；新增布莱切利园、中国天眼、三峡大坝、斯瓦尔巴全球种子库和国际热核聚变实验堆。新增 14 位原子能与信息时代人物，激活后留下永久传承。
- **三个新系统**：
  - **舆论辐射**：城市按人口、文化建筑、奇观和巨作向周围辐射舆论。本国声浪占优时提高宜居度，被外国压过时每个周期流失忠诚。
  - **网络攻防**：信号截获、数据窃取、金融攻击、主动防御演练、舆论操纵、电网瘫痪、指挥链干扰共 7 种国家级行动。行动失败可能被溯源，并加深对方的积怨。
  - **算力**：来自数据中心、科技和政体，人工智能相关科技的加成随算力放大。
- **新建筑与新单位**：新增数据中心、网络司令部、融媒体中心三座建筑；新增骆驼骑兵、新闻采访团、自主作战机器人、蜂群无人机四个单位，各有整套动作和阵亡动画。

旧存档可以继续读取，读档后按新规则结算。

</details>

<details>
<summary>版本记录 · 从议事厅到前线、太空任务与 Windows 试玩版</summary>

### Windows 试玩版 v2.50.1-preview.8

- 河名沿水道排布，山脉名称顺着山脊展开。地名与附近文明相关，探索地图时逐步显现。
- 放缓低地海岸的坡度，保留山地峭壁，调整浅滩、浪线和地表光影。
- Windows 试玩版支持增量更新、断点续传和安装前校验。

### 12 月 22 日更新 · Windows 试玩版 v2.50.1-preview.7

- 创建游戏时，在「玩家席位」选择人机，可以逐席指定弱、中、强三档或八位[挑战对手](AI_BOT_CPP/README.md)。头像旁显示作者模型。所有对手都可离线运行。
- 选择 MCP 时，游戏会识别本机客户端。支持独立会话的客户端可为同一局的不同文明各开一个项目。详见[接入指南](docs/MCP_QUICKSTART.md)。
- 每个 API 席位可配置最多四条线路，可选主用优先或按回合轮换。各席位与各线路分别保留上下文。连接测试和对局可能产生服务商费用。

### Windows 试玩版 v2.50.1-preview.6

- 新局可遇见 6 类共 30 座城邦。派驻 1、3、6、9 名使者逐级解锁收益，争取宗主权还能获得专属能力和 6 种建造者改良。
- 8 种特色区域拥有各自的相邻收益或落成效果。地图上可查看 47 种常规资源的模型和圆章，资源分布随地形与气候变化。
- 点击头像可查看领袖议程和邦交。在发生边境摩擦、近邻建城、主动传教或间谍活动后，可向对方要求承诺。宣战理由与国际援助也有相应调整。
- 调整高速对局的前两个时代和开拓者报价。修正测绘地块读档后才获得已知自然奇观收益，以及多名商人同时迁往同一驻地时的冲突。
- 建议新开一局体验完整规则。旧存档保留原有城邦与已锁定的区域造价。

### 12 月 21 日更新 · Windows 试玩版 v2.50.1-preview.5

- 左上方的彩色快捷栏包括科技、市政、总督、城邦、伟人、商路等十个入口。羽毛笔与金字塔之间的双箭头可以打开全国商路算盘。
- 科技树和市政树共用 130 幅研究插画。世界档案新增六页动态场景，城市生产栏显示模型缩略图。设置里可以调整场景分辨率和语言。
- 已遇文明榜单提供科技、文化和研究进度。开拓者可以查看选址分区，时代史册可以查看剩余回合。新地图会考虑文明出生地偏向、水系及海洋资源。
- 机场、舰载机、坦克和建筑模型更新。两级核项目采用六角格范围预览，驻机、转场和航母晋升继续按实际机位结算。
- 试玩包包括地图旋转、六类胜利演出和现场火箭发射。挑战对手从 preview.7 起随包提供。

### 12 月 20 日更新 · 发射与终章

- 发射卫星时，镜头从本局航天中心上空俯冲，掠过周边城镇与河岸，再追随火箭升空。点火、离台和远去有独立的立体声音效。登月、火星定居、系外远征启航和抵达各有一段动画。
- 六种胜利各有一段 10 秒的终章和配乐。按 Esc、空格或回车可跳过，在结算页点「重看终章」可以再看一次。系统开启减少动态效果时，航天任务显示简短提示，胜利直接进入结算。
- 画面根据本局可见信息实时绘制。旧记录无法确定发射地点时会使用默认场景。火箭声由音效音量控制，终章配乐由音乐音量控制。

### 12 月 19 日更新 · 从议事厅到前线

| 在哪里打开 | 可以做什么 |
| --- | --- |
| **诸国档案 → 城邦** | 左右翻阅大理石拱廊，看台阶上的使节和各方人数。成为宗主后，城邦会在台座上献出金盔、里拉琴、浑天仪等专属贡品。 |
| **伟人 → 珍奇柜** | 每座考古馆有三个展位。拖动文物，或依次点选文物与空位。同一时代、三个不同来源的文物到齐后，展柜亮灯，文化和旅游产出翻倍。 |
| **世界进程 → 世界纪事** | 驿传、邸报、晨报和电子快讯随时代更替。日常消息留在报架，奇观落成、首都陷落、环球航行等大事才会展开特刊。点击报道可以回看，地点已知时可直接定位。 |
| **左上双箭头 → 商路算盘** | 一根横杆对应一条商路容量。左边的绿珠代表正在运行的商队，右边的木珠代表空位。有待命商人时拨珠选目的地，点选目的地才出发。 |

![城邦拱廊中的宗主贡品与使节](docs/media/court-gallery.jpg)

#### 馆藏调度与沉船修复

满柜时，先选一件文物收入修复抽屉，再调入其他藏品。移入新展位需要一回合，运输中的文物会预留位置。暂存和运输期间不产生收益。考古学家打捞沉船时，点按三块碎片旋转拼合，送展后才消耗发掘次数。

![考古馆达成三源主题，金色衬里亮起](docs/media/court-cabinet.jpg)

#### 地图上的两个快捷入口

| 工业时代的号外 | 城邦商路与在途收益 |
| --- | --- |
| ![号外的网点印刷现场图](docs/media/court-edition.jpg) | ![拨珠查阅城邦贸易路线](docs/media/court-trade.jpg) |

特刊每回合最多自动展开一次，读档时不重播历史消息。现场照片取自当时可见的游戏地图，镜头不会被移走。静音和减少动画设置仍然有效。上图来自受控测试对局，号外使用测试事件演示排版。

#### 同步上线的对局变化

- **人物与地图**　51 个角色采用近景和地图两档模型，包含独立摄影师。调整了骑兵冲锋、战车与战象、炮组装填、受击和转向。改良设施、珊瑚礁、地热和河口也有新的外观。
- **城市与贸易**　生产栏点选即生效。建造者随剩余次数减少队员，金币购买与生产训练分别计价。城市可以购买符合范围和连接条件的地块。商人可向已结识的城邦出发，收益明细区分沿途设施、宗主加成和贸易站。
- **经营与探索**　增加水上乐园及配套建筑、植林和资源采收等地块操作。战斗留下的古战场可供考古学家发掘，来源信息遵循当前文明的视野。
- **远征与防守**　加入前线补给站、工程兵随军修路、攻城器械协同、城墙维修和占领治理。内置 AI 会分配战区目标、攻城火力与守备兵力。

</details>

## 从源码运行

需要 Node.js 24 或更高版本、Git LFS 和 PowerShell。首次拉取请预留下载流量和磁盘空间。

在仓库根目录执行以下命令。

```powershell
git lfs install
git lfs pull
npm --prefix environment/mcp ci
powershell -NoProfile -ExecutionPolicy Bypass -File ./Setup-Compiler.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File ./launch.ps1 -Browser
```

`Setup-Compiler.ps1` 会准备编译内置对手所需的 C++ 工具链；`launch.ps1 -Browser` 编译对手、启动本地服务并在浏览器里打开游戏。服务只接受本机访问，默认端口 43821，可用环境变量 `PORT` 修改。停止服务运行 `Stop.cmd`。

不要让另一份检出或测试服务指向正在运行的游戏的端口或存档目录。下载的运行时、编译出的对手和个人存档都只在本地生成，不进入 Git。

维护者可以用 `npm run package:windows` 在本地构建试玩包，产物写入被忽略的 `dist/`。

<details>
<summary>开发检查与回归测试</summary>

```powershell
npm run check
npm run check:epoch-rules
npm run check:realtime
npm run check:turns-units
npm run check:railway
npm run check:fortification-model
npm run check:renderer-mode
npm run check:frames
npm run check:environment
npm run check:privacy
npm run check:publication
```

带界面的检查（例如 `npm run check:classic-ui`、`npm run check:renaissance-ui`）需要本地安装 Playwright，或用 `CIV_BROWSER_MODULES` 指定可选依赖；`CIV_CHROMIUM_EXECUTABLE` 可以指定已安装的 Chromium。这些设置包含本机路径，应放在被忽略的本地配置里。界面检查对机器负载敏感，建议逐个运行。

界面皮肤 `web/ui-b/epic.css` 由 `npm run build:epic-css` 生成，请修改生成器 `scripts/gen-epic-css.cjs` 而不是产物。

### 贸易路线与回归检查

顶栏的双箭头位于伟人名录与世界奇观之间。打开后可以查看本国在途路线、剩余回合与每回合收益。拨动算盘上的绿珠可以定位在途路线，拨动待命珠可选择商人，再点目的地开通路线或改驻。改驻后下回合再派遣。观察者只能查看。原有城市和商人入口保留。

在项目根目录下使用 Node.js 24 和 C++ 编译器执行以下检查。浏览器检查另需 Playwright 和 Chromium，可用 `CIV_CHROMIUM_EXECUTABLE` 指定浏览器路径。

```sh
npm run check:trade-hub
npm run check:trade-center-ui
npm run check:native-frontier
npm run check:production-balance
npm run check:clean-regressions
npm run check
```

- 商路界面测试需要 Git LFS 中的城市徽章和收益图标。测试使用临时对局，依次验证算珠、图像解码、不选地图单位直接改驻、开通路线和观察者权限。截图写入 `output/trade-center/`。
- `check:native-frontier` 检查移动后发现敌军控制区以及同城重复传教。总检查会把原生批次拒单写入 `output/engine-checks.json` 并以非零状态结束。
- `check:clean-regressions` 在临时项目里生成固定种子的第 2 回合存档，验证 13 个旧脚本。也可运行 `npm run check:clean-regressions -- medical occupancy`。它不读写日常存档，不代替历史验证。
- `check:company-catalog` 检查兵种、美术名录和裁图清单。完整的 `node scripts/company-studio-check.mjs` 另需 Git LFS 模型与美术资源。

生产、装甲、科技扩展、单位扩展、旧奇观队列、战争清理、动画和领袖迁移的原始回放分别使用以下命令。每一项都须提供其对应的原始材料。缺文件时输出 `NOT RUN` 并返回状态码 2，断言错误仍然失败。

```sh
npm run check:production-balance-replay
npm run check:armor-ai-replay
npm run check:expansion-replay
npm run check:visual-expansion-replay
npm run check:long-game-ai-replay
npm run check:elimination-war-replay
npm run check:animation-replay
npm run check:historical-leaders-replay
```

### 空军招募回归

在仓库根目录使用 Node.js 24 或更高版本。以下两个命令只用固定种子创建内存战局，无需启动游戏、下载美术资源或准备存档。

```powershell
npm run check:air-bases
npm run check:air-recruitment
```

第一项只需 Node.js，检查机场、机库、航站楼、转场与机位预留。第二项包含第一项，按需编译 8 个内置 C++ 对手，检查战时选址、招募、库存、军费和欠饷。Windows 可先运行 `Setup-Compiler.ps1`。Linux 可直接运行 `CIV_CPP_COMPILER=g++ npm run check:air-recruitment`。结果写入 `output/air-recruitment-checks.json`，其中 `passed` 仅表示确定性回归结果。

历史存档另用 `npm run check:air-recruitment-replay` 验证。准备原始 `output/air-recruitment-inspection.json` 及其 `file` 字段指定的冻结存档（相对仓库根目录）。脚本先核对 `sha256`，再在内存中回放。结果写入 `output/air-recruitment-replay-checks.json`。缺少任一输入时报告 `not-run`、`passed: false` 并以 2 退出。输入损坏、哈希不符或断言失败时以 1 退出。仅回放通过时返回 0。

原有 `check:air-regressions` 是需要多份本地历史资料的综合检查。

</details>

## 许可

项目自有的代码、文档和素材采用 [Apache-2.0](LICENSE)，除非文件本身或其附带声明另有说明。第三方材料保留各自原有的许可，再分发时请保留相应的许可与署名。运行时美术在 `web/assets/`，美术源文件与来源记录在 `art-source/`。

挑战对手表情图 © 2026 lmy414。头像图集及上方对手名录图沿用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)。原角色设计的署名及适用条款见[头像说明](docs/LICENSING.md#local-challenge-portraits)。

本地的智能体对话、工作记录、测试截图、API 凭据、上下文数据库和存档都不属于公开内容；可复用的检查脚本保留在仓库里，可以随时重新生成结果。
