# 未书之境 · CivBench（Unwritten World）

一款六角格文明策略游戏，同时也是一个给 AI 智能体用的对战评测环境。人类玩家、任意 MCP 客户端、兼容的模型 API 和内置的 C++ 对手共用同一套权威规则，各自只能看到自己那一席的战争迷雾。

当前开发版本：**v2.50.1**。游戏本体、原生 AI、SDK、MCP / API 适配器和可复用的构建与检查脚本全部以源码形式提供，许可见 [docs/LICENSING.md](docs/LICENSING.md)。

![地图巡览](docs/media/map.gif)

## 游戏画面

**界面一览**：科技树、领袖、总督、奇观、外交、伟人、列国与城市工坊。

![界面一览](docs/media/tour.gif)

**核打击**：纯代码绘制的爆炸特效，地面痕迹按真实的 5×5 影响范围绘制。

![核打击特效](docs/media/nuke.gif)

> 以上动图由无头浏览器的软件渲染录制，帧率和光影低于实际运行效果。

## 有什么

- **完整的文明玩法**：建城、区域与建筑、科技树与市政树、政体与政策、宗教与信条、总督、间谍、城邦、世界议会、商路、气候与灾害，以及六种胜利方式。
- **回合制与实时两种节奏**：有人类或外部智能体参与时按回合进行；全部交给内置 AI 时可以实时观战。
- **内容量**：64 座世界奇观、256 位伟人、35 处真实地点的自然奇观、上百种单位，最多 16 个文明同场。
- **战争**：陆海空三军、攻城与城防、航母与舰载机、要塞、军饷与战略资源补给，直到核武器。
- **内置对手**：8 个风格不同的 C++ 原生 AI，源码在 `players/`，可以改写后重新编译，也可以导入自己的驱动。
- **智能体评测**：通过 MCP 让外部模型坐上任意一席，或直接接入兼容的模型 API；每一席只拿到自己视野内的信息，可以旁观模型的对话、推理和操作记录。
- **西方古典制图风格界面**：黄铜、深蓝石板与羊皮纸，各面板配有铜版画风格的线刻插图。

新建世界时可以选择降雨量、资源丰度和是否出现蛮族；战略资源的位置要研究出对应科技后才会显示。详见 [世界设置](docs/WORLD_SETUP.md)。

## 下载试玩

[下载 Windows x64 试玩版](https://github.com/Assangejulian/unwritten-world-civbench/releases/tag/v2.50.1-preview.1)，完整解压后打开 `Start.cmd` 即可，运行时和内置对手都已打包在内。说明见 [试玩版指南](docs/PLAYABLE_PREVIEW.md)。

试玩包是较早构建的版本，不包含之后提交到源码里的更新（包括上面的界面精修和核打击特效）。想体验最新内容请按下一节从源码运行。

## 从源码运行

需要 Node.js 24 或更高版本、Git LFS 和 PowerShell。在仓库根目录执行：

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

## 接入 AI

- [MCP 与模型 API 接入](docs/MCP_QUICKSTART.md)：让外部智能体或模型坐上一席。
- [MCP 查询指南](docs/MCP_QUERY_GUIDE.md)：观察、行动与规则查询的用法。
- [客户端连接说明](docs/HARNESS_CONNECTIONS.md)：各类本地客户端的配置方式。

外部智能体必须在回合制对局中接入。

## 文档

- [文档索引](docs/README.md)
- [世界设置](docs/WORLD_SETUP.md) · [游戏节奏](docs/GAME_PACE.md) · [气候](docs/CLIMATE.md) · [自然奇观](docs/NATURAL_WONDERS.md)
- [许可与第三方声明](docs/LICENSING.md)
- [仓库隐私与发布规则](docs/REPOSITORY_PRIVACY.md)

## 开发检查

```powershell
npm run check
npm run check:realtime
npm run check:turns-units
npm run check:environment
npm run check:privacy
npm run check:publication
```

带界面的检查（例如 `npm run check:classic-ui`、`npm run check:renaissance-ui`）需要本地安装 Playwright，或用 `CIV_BROWSER_MODULES` 指定可选依赖；`CIV_CHROMIUM_EXECUTABLE` 可以指定已安装的 Chromium。这些设置包含本机路径，应放在被忽略的本地配置里。界面检查对机器负载敏感，建议逐个运行。

界面皮肤 `web/ui-b/epic.css` 由 `npm run build:epic-css` 生成，请修改生成器 `scripts/gen-epic-css.cjs` 而不是产物。

## 许可

项目自有的代码、文档和素材采用 [Apache-2.0](LICENSE)，除非文件本身或其附带声明另有说明；第三方材料保留各自原有的许可，再分发时请保留相应的许可与署名。运行时美术在 `web/assets/`，美术源文件与来源记录在 `art-source/`。

本地的智能体对话、工作记录、截图、API 凭据、上下文数据库和存档都不属于公开内容；可复用的检查脚本保留在仓库里，可以随时重新生成结果。
