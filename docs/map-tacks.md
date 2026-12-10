# 地图钉 / Map Tacks

地图工具栏的图钉打开规划手册。点击已探索的地块（或先按「添加地图钉」），选图标、写可选备注，保存。一格一个标记。点击地图上的钉子或手册中的条目可编辑/删除；手册的眼睛同时显示/隐藏标记。右键或 Esc 从编辑/放置返回列表，再按一次关闭。点钉和选址都不会下达游戏指令。

- **规划**：新城、资源备忘、优先地点、自定义备注。
- **区域、奇观、改良**：来自本项目的规则目录，使用已有工坊和改良图标，可标记未来才解锁的目标。
- **行动**：探索、防守、集结、危险、路线。
- 地图钉是笔记，不代表地块当前合法、已占地、已开工或实际有某资源；不自动揭示未探索地区，也不预测相邻产出。
- 仅在当前浏览器/Electron 个人资料下保存，按游戏 ID 和玩家/观察视角隔离。同种子新建不会复用旧钉；同一存档在本机载入会恢复。导出游戏存档不会包含个人笔记，换设备/清理浏览器数据也不会自动带走。已探索区域可标记，不因暂时的战争迷雾删掉笔记。

## 对照来源

[官方 2019-04-02 更新说明](https://support.civilization.com/hc/en-us/articles/37662702532499-Patch-Notes-April-2-2019) 说明 Map Pins 改为 Map Tacks，加入更具体的区域等图标和分组、可滚动的列表，并署名 Bradd Szonye。[原作者分类](https://github.com/bszonye/civ6-maptacks/blob/master/maptacks.lua) 中另有通用标记、改良、具体世界奇观、行动等类别。本项目只借鉴规划方法，图标、交互和规则目录均来自自己的游戏，不是逐项移植。[Detailed Map Tacks](https://steamcommunity.com/sharedfiles/filedetails/?id=2428969051) 的相邻收益/选址预判是额外模组功能，不是本次对标的默认功能。

## 复验

- `node scripts/map-tacks-check.mjs`：对局/席位/观战隔离、载入身份、输入校验。
- `node scripts/map-tacks-dom-check.cjs`：轻量 Chromium 客户端夹具，验证真实刷新、删除、显隐，以及同种子不同局、不同席位、观战者隔离，不需要加载地图美术。
- `node scripts/map-tacks-browser-check.cjs`：从主菜单新建人类对局，真实地图点击，验证放置、变更、取消、缩放、隐藏、刷新、同种子新局与读档。需要项目支持的 Playwright/Chromium 和已还原的 Git LFS 运行素材；截图默认保存在临时文件夹，可设置 `CIV_TACKS_OUT`。软件渲染机器可设 `CIV_TACKS_LOW_FX=1`，用游戏支持的低画质测试；Linux 需 g++ 或指定 `CIV_CPP_COMPILER`。
