# 未书之境 · 地图 3D 资产

[建模清单](catalogue.csv)列出 266 项。运行时使用 web/assets 下的导出模型。编辑用的 Blender 工程和肖像中间文件可由本目录的脚本在本地生成。

## 文件放哪

- `shared/`：跨场景复用的屋顶、墙体、围栏、岩块、材质和生成脚本。
- `p0-river-valley/`：首批河谷样板的 Blender 工程、Python 脚本、贴图源稿和参考图。
- `riverlands/`：245 项的可编辑总工程、模型生成脚本及只读布景。分件直接在总工程中按编号检索。
- `../../web/assets/map-3d/`：只放游戏要加载的 GLB 和必要贴图。导出后仍需注册加载路径，不会自动替换原图。

独立资产用清单的三位编号加短名，如 `p0-river-valley/016-village.blend` 对应 `016-village.glb`。不要只用规则键命名：`018` 野外敌对营地和 `039` 资源营地都叫 `camp`。

## P0 河谷样板

`016` 部落村庄「芦火」已接入。三座茅屋后高前低，围着火塘，朝镜头留出入口。参照[原村庄](../../web/assets/scenery/tribal-village-v1.webp)的暖色草顶和深色门洞。原图显示宽度为 42 个世界单位，默认缩放下约 83 像素。

`023` 远古城心、`036` 农场、`037` 矿山、`038` 牧场和 `042` 渔场已加入同一张河谷预览。`002` 浅海、`009` 丘陵、`012` 河流和 `031` 道路沿用地图网格、实例和着色器，不计入模型数量。

## 河谷图鉴：245 件批量模型，另有芦火村

`node art-source/map-3d/preview.mjs 43977` 后访问 `http://127.0.0.1:43977/#skyline` 看「双城海湾」。`#river`、`#hill`、`#skyline` 分别进入河谷、山坡、城区。`#village`、`#broadcast`、`#city-modern`、`#city-information` 等模型键直接进入单件展台。拖动或方向键转动，滚轮或双指缩放，复位只重置镜头。`sample.mjs` 生成临时旁观投影，`preview.js` 在远离村庄的海岸布置两座城心和相邻建筑，只用于对照比例，不读写存档、不连接对局。

| 类别 | 数量 | 编号 |
| --- | ---: | --- |
| 森林及雨林 | 2 | 010–011 |
| 城邦、遗迹、考古点、沉船 | 4 | 017、019–021 |
| 六代城心 | 6 | 023–028 |
| 改良、马场和蚕桑园 | 11 | 036–046 |
| 资源 | 16 | 047–049、051–063；050 鱼群仍由水面着色器绘制 |
| 普通区域 | 15 | 078–085、119、121–122、124、128、131、134 |
| 通用建筑 | 25 | 087–094、096–100、104、106、108–111、115–118、120、123 |
| 文明特色建筑 | 25 | 138–162；含原有 146 罗马公共浴场 |
| 世界奇观 | 69 | 163–231；177 为卡纳克神庙群 |
| 自然奇观 | 35 | 232–266 |
| 风物、交通、附属建筑和变体 | 37 | 018、033–034、064、075–076、086、095、101、112–114、125–127、129–130、132–133、267–284 |

完整映射由 [build.py](riverlands/build.py) 从 CSV 和 [PARTS](riverlands/wayside.py) 生成到 [riverlands-catalog.js](../../web/riverlands-catalog.js)。`INVENTORY` 包括 208 件主体 `RIVERLANDS` 和 37 件风物，每条对应 `web/assets/map-3d/<id>-<key>.glb`。267–284 仅是美术编号，不是规则项。批量件共 145,241,496 字节、1,592,510 个三角面（每件各一份，不代表单帧负载），每件一个网格、一种材质、内嵌 JPEG 和 `COLOR_0` 顶点颜料。加上 `016` 共 246 个 GLB，146,508,060 字节（139.72 MiB），不含源工程、原图或其他游戏资产。

### 行旅、舟车与步兵：十件可动小样

`#builder`、`#settler` 分别进入建造者和开拓者转台。可选待机、行走、作业，拖动时间条停在任一姿势，再转动镜头。开启减少动态后默认暂停。`#pioneers` 在地图上用只读副本演示往返与作业，不下发命令。

`#scout`、`#missionary`、`#horseman`、`#trader`、`#galley` 分别进入斥候、传教士、骑手、骆驼商队和桨帆船转台。`#wayfarers` 同时展示五队，隐藏徽章。转台和游线中的回身安抚、转舵等是展示动作，不是新指令。正常对局复用驻防、传播和移动事件；商人建立商路后改按路线进度显示，不再有可选单位。海上贸易保留原画。

这些模型不占 GLB 编号。`web/civilian-figure.js` 用局部断面塑形，`web/civilian-motion.js` 以脚底和握点约束四肢，`web/civilian-layer.js` 复用地图的行程、朝向、光照与工作事件。服装、坐骑与货车、船体、桨手分别见 `web/traveller-costume.js`、`web/pack-train.js`、`web/galley.js` 和 `web/galley-crew.js`。近景（缩放 1.8 起）按需加载，远景、登船和载入失败仍走画稿。

九种陆地人物的版型在 `web/figure-tailoring.js`。肩距同时控制袖口上端的关节位置，胸深与腰围在生成网格时连衣带和扣件一起调整，不缩放整个人。短衣前后襟在腰和两腿间混合蒙皮，长袍仍按脚踝分配权重。`web/miniature-finish.js` 只为陆地模型校正关节非等比伸缩后的法线；转台与地图复用该材质，桨帆船沿用原光照。调整版型后用 `node scripts/miniature-combat-check.mjs` 检查转台和整队迈步、落地时的实际蒙皮边界。

`#warrior`、`#spearman`、`#swordsman` 分别进入勇士、矛兵和剑士转台。`web/infantry.js` 定义三组原创造型及姿势。`#standards` 在村口麦田里并排展示三支三人小队，可逐队查看驻防、交锋回撤、进占和退场。三队各用一个蒙皮网格，队员随领队转向，不增加逻辑单位。

`#clash` 在只读场景中演示交锋回撤、胜后进占、反击退场和换边交锋。`#cavalcade` 和 `#oars` 分别放大陆战、海战，略微放慢演示时钟。十种转台均可检查受击和阵亡；三组步兵、斥候、骑手和桨帆船另有交锋动作。船体转台只演示甲板动作；两船间的箭雨请在 `#oars` 看。`web/miniature-combat.js` 只读可见的事件及单位结算位置，不推算伤害；阵亡模型没有徽章和拾取。`web/unit-combat.js` 复用原画特效绘制船头与目标之间的六道弧线，没有额外的远程行动或伤害事件。

行进时用同一条速度曲线驱动位置和步态，马采用错相落蹄和短暂腾空，骆驼保持同侧稳步。布纹、皮革、木纹、毛色与金属高光随蒙皮运动，转台另在中性姿势下烘一次接缝暗部，不进入地图逐帧预算。地图合成按地面深度差减弱突出物上的二次锐化，不降低渲染分辨率。用 `node scripts/miniature-combat-check.mjs` 在一次性世界中核对六类单位的十八种战果、退场姿势可逆性、驻防、减少动态与原画回退，另有 `node scripts/civilian-motion-check.mjs` 与 `node scripts/wayfarers-check.mjs` 验证日常动作、拾取及商路。

转台保留单件细雕，地图用同一套断面生成三人工班、三人拓荒队、双人斥候、传教士与随从、双骑或单组舟车。相邻肢段沿局部负 Y 延伸，肘膝处在一张连续表面上混合两个骨骼的权重。地图版每队共享一个蒙皮网格、一块徽章、一个单位 ID；每人独立贴坡、步频错相，工班轮流落镐，开拓队只由领队立旗。人数是视觉编排，不表示剩余次数、人口或生命值。检查时分别点队长、同伴及之间的空地，不能用队伍的外接矩形替代网格拾取。

### 只读游线

用左上角「游览新景」切换。游线只在预览页的副本上布景，隐藏城名、国界和资源标记；不代表合法选址，也不启动对局。底部「模型」回到单件转台。

| 地址片段 | 场景 | 看点 |
| --- | --- | --- |
| `#anchorage` | 蓝湾舰队 | 航母前后两架独立舰载机、两栖突击舰与护航舰艇 |
| `#motorpool` | 装甲纵队 | 同一条滨海公路上的坦克、主战坦克、机械化步兵与火箭炮 |
| `#aerodrome` | 滨海空港 | 停有轰炸机的机场、工业区厂房、塔台与沿岸街区，和前两站共用布景 |
| `#pioneers` | 拓荒小径 | 建造者与开拓者的驻足、往返行走、整地与立旗 |
| `#wayfarers` | 驼铃渡口 | 斥候眺望、驼队牵引、翻书布道、双骑快步、桨帆转向 |
| `#standards` | 麦野会阵 | 勇士、矛兵、剑士三队驻防，轮流出阵与回撤 |
| `#clash` | 海岸交锋 | 骑手、斥候与桨帆船在三种战果下的进退与退场 |
| `#cavalcade` | 草径交锋 | 双骑疾驰、斥候举盾、转身回撤与斥候出击 |
| `#oars` | 帆影交锋 | 船头动作、箭雨、水花、侧倾与沉没后的进占 |
| `#portraits` | 山海雕廊 | 总统山、救世基督像、罗德岛巨像和自由女神像，同景检查正面和水陆接触 |
| `#citadel` | 四代城郭 | 夯土色、灰石、铜顶、混凝土四代城墙，原地切换完好、受损、修复 |
| `#jade` | 山乡梯田 | 山腰水田、茶垄、村落和坡脚的桥 |
| `#fork` | 双溪汇流 | 山泉与湿地支流汇合，穿桥入海 |
| `#raising` | 万象营造 | 右上角原地切换开工、兴建、落成；七座奇观、六处区域 |
| `#embers` | 烽烟旧城 | 右上角原地切换完好、受损、修复；帕特农神庙始终完好 |
| `#vesper` | 暮色星港 | 夜景、街灯、火炬和灯塔倒影。右上角可切换昼夜和天气 |
| `#orchards` | 四季田园 | 麦田、河谷水田、茶垄、葡萄架和果树 |
| `#cyclone` | 风眼之海 | 同一场飓风共用一个风眼、旋转云带和海面阴影 |
| `#caldera` | 熔火群峰 | 两座休眠火山和中间的喷发火山，右侧是埃特纳火山 |
| `#spate` | 洪峰过境 | 暴雨中的洪峰和淹水农田 |
| `#sirocco` | 沙海长风 | 风沙、翻卷的沙墙和低层浮尘 |
| `#whiteout` | 北境暴雪 | 横向雪流、积雪和阵风；右上角「天气」另控全局飘雪 |
| `#parched` | 旱季荒原 | 龟裂土壤、稀疏作物和热雾；三条灾害游线均可切换平静、强盛、消散 |
| `#estuary` | 白崖潮汐 | 峭壁、砂岸、河口芦苇塘、陆架和深海 |
| `#divide` | 雪岭流沙 | 冻土、雪线、山林、草原与流沙的交界 |
| `#meridian` | 子午线港 | 钟楼、自由岛、ITER、CERN 和核能实验室 |
| `#harvest` | 金穗河湾 | 梯田、跨格麦浪、石桥与城外水磨 |
| `#railway` | 群峰列车 | 山脊、隧道口、铁路桁架桥、车站与列车 |
| `#oldtown` | 四城春秋 | 远古至工业城心，面向道路的城门和工地 |
| `#works` | 炉火海岸 | 电站、厂房、机场、公建和沿岸步道 |
| `#ice` | 风与冰的边境 | 冰原、峡湾、火山、沙丘和珊瑚礁 |
| `#grandtour` | 山河万国 | 35 座人造奇观，宫殿、古迹、桥塔与海岛 |
| `#frontier` | 长河新城 | 另 14 座人造奇观，古城至工业海港；与 `#wonders` 的 20 座合计 69 座 |

地表、公共岸线和接缝贴合由 [terrain-art.js](../../web/terrain-art.js) 与 [map3d.js](../../web/map3d.js) 负责。河面按实际地形三角边切分，局部地基改变后从原始河带重新贴坡，不累积切分。桥头与水磨查的是同一条可见河道。田色、农舍和近景麦穗共用相邻农田判定；遇河或遭破坏即断垄。列车和车辆只在已有路段上做短程装饰动作，不参与交通、回合或选取。

### 蓝湾海岸验收

`#motorpool`、`#anchorage`、`#aerodrome` 使用同一片临时海岸。先看常用镜头（1.98 倍时一格约 120 像素），再放大看履带、舰岛、机库与厂房。手机上的装甲纵队先对准两代坦克；向右平移可看机械化步兵和火箭炮。游线隐藏徽章，点选须在隔离对局中验收。

- [车辆](companies/vehicles.py) 与 [舰船](companies/naval.py) 的原始比例用于转台。地图另在 [company-models.js](../../web/company-models.js) 按车型、轴距和舰长定标，停机尺寸服从甲板或机场。不要放大全局单位倍率。重导时同时检查 `web/assets/companies/` 及其 `field/`、`companies/roster.json`、`web/company-catalog.js`。
- [机场](riverlands/aviation.py) 与 [工厂](riverlands/towns.py) 对应 `086-airport.glb`、`100-factory.glb`。改造机场时检查五种机型在普通和密集街区的翼尖、轮胎及停机位；联查 `web/assets/relief-miniatures.glb` 和 `web/assets/siege-aviation/` 中的二维底图。
- `node scripts/company-scene-check.mjs` 检查车辆、船、飞机的机械动作；`node scripts/company-motion-check.mjs` 用于有人形骨架的单位，不能用它验证无头骨的车船。`node scripts/company-map-check.mjs` 检查两档模型和地图拾取。
- `node scripts/flight-deck-check.mjs` 检查甲板停机、旋转后舰载机与护航舰的独立点击、船体两档均加载失败和二维深度；`node scripts/carrier-ui-check.cjs` 以临时玩家视角检查转场、甲板面板与沉没。两者都不是展览页操作。
- 本地 `output/playwright/foundry/` 中 `before/` 是冻结的旧图，`final/` 是同机位新图，`Coast.png`、`Armor.png`、`Navy.png`、`Industry.png`、`Terrain.png`、`Tactics.png` 为拼图。换机还要保留 `rigs/`、`study.mjs`、`runway.mjs` 及 `foundry-port/`；这些工作文件不随普通 Git 检出自动恢复。复测用新输出目录，不覆盖 `before/`。

### 地表与近景模型

- 山腰水田不再摆放整座 `272` 转台模型。[坡面测绘](../../web/terrain-relief.js) 按已知水源、邻山和稳定种子定向；`benchSurvey` 给出横向坐标、等高线级数与田边遮罩。田面、土埂着色和稻苗用同一组坐标。`fishData.z` 在 `-102` 至 `-101` 之间标识这种田面。
- [河面](../../web/terrain-art.js) 只沿可见河段估算下游距离与汇水量，弯道内侧积沙、外侧水深，汇入口淡出岸线。桥、河岸植被和水工设施都查询弯曲后的 `riverContact`；地基变化只从原始 `riverStrip` 重新贴地，不重复细分上一帧的水面。
- [建筑中间态](../../web/building-stages.js) 从已加载的主体裁切网格，截面铺板、脚手架和坍塌碎块并入同一批次，共用原贴图。未开工不显示；`started`、`building` 来自快照，落成恢复原模型。69 座奇观和 22 类区域按主体生成，另两类没有独立主体的区域用 `271`、`064` 两件通用工地。完成的奇观不参加战损。城内附属件看城体或城墙状况，普通改良和区域沿用地块状态。修复不改变原模型。
- 验收：`node scripts/riverlands-check.mjs` 检查近景、状态切换与回退，`node scripts/heritage-map-check.cjs` 检查战略缩放与二维奇观，`node scripts/terrain-relief-check.mjs` 和 `node scripts/river-art-check.mjs` 检查贴地与水系。使用临时世界，不要连接实际对局。
- 湿地是低地边缘的视觉变体，不写入地图。只从已探索邻水和河边推导；道路、资源、建筑和开发中的地块让出位置。`surfaceDetail` 仍为四分量；陆地借用 `fishData`，负值的整数部分表示接垄、小数部分表示作物，`2 <= z < 6` 表示湿地中心与朝向，`8 <= z <= 71` 编码河岸方向，`80` 表示已知的普通火山口。
- `036/273/274` 的第二套 UV 中，`24` 是仅供独立转台展示的底盘，`1` 是展示用作物。实景保留 `0` 号静态物件和原包围盒；`272` 的田壁和稻穗则保留。重导后运行 `node scripts/riverlands-sheet.mjs` 检查标签。
- [田块布局](../../web/structure-layout.js) 与 [近景作物](../../web/streetscape.js) 按地图列宽、作物种类和田段编号生成曲垄、田埂和疏密变化。远景只画地表；近景按起、中、终三点采样贴坡，避开道路、河道和农具。改动 `rowBend` 或 `headland` 时同步修改 `terrain-art.js` 中反推田垄坐标的公式。已知小麦不参加轮作，种植不消耗对局随机数。
- 普通火山使用径向凹口和缓坡，山峰、海崖、丘陵按需细分。不同网格密度的陆地共边用 `edgeStencil` 补齐中间顶点的光照方向；海面保留水平法线，避免把崖壁的明暗拖进海水。近景芦苇、草甸和碎石均为分块实例，不另存地块数据。
- [research.py](riverlands/research.py) 参考 [ITER 外墙](https://www.iter.org/node/20687/architectural-challenges-and-solutions) 和 [CERN Science Gateway](https://home.cern/cern-science-gateway-architecture-service-knowledge/)。前景开顶的铜色圆环和地面的对撞机环线是为俯视辨识设计的缩景，不是设施实测布局。

### 石像、城墙与营造

- `#mount_rushmore`、`#cristo_redentor`、`#colossus`、`#statue_of_liberty` 进入低机位转台，滚轮或双指放大时取景向脸部上移。`#portraits`、`#citadel`、`#raising`、`#embers` 可用滚轮、双指查看 11 倍地图细节，仅限只读图鉴。正常对局上限仍为 2.8。
- [罗德岛巨像](riverlands/sculpture.py) 是推想复原，借用[古罗德岛钱币与浮雕中的赫利俄斯形象](https://www.worldhistory.org/Colossus_of_Rhodes/)：放射冠、右手遮阳，双足同立一座台基。披风和日轮饰牌是本作设计，不是确定史实。
- [自由女神像](riverlands/copper.py) 参考[美国国家公园管理局尺寸](https://www.nps.gov/stli/learn/historyculture/statue-statistics.htm)和[正面照片](https://commons.wikimedia.org/wiki/File:Front_view_of_Statue_of_Liberty_with_pedestal_and_base_2024.jpg)。像身按每米 0.45 个模型单位取比例，衣褶、七道冠芒、冠窗、斜托铭板和火炬均为几何；底座和岛屿适配六边格。两件铜像单独重导参数为 `-- 179 211`。
- [雕塑源稿](riverlands/sculpture.py) 按 [美国国家公园管理局照片](https://www.nps.gov/moru/index.htm) 安排雕像朝向和前后关系，顺序是华盛顿、杰斐逊、西奥多·罗斯福、林肯。救世基督像采用 [圣所资料](https://www.santuariocristoredentor.com.br/curiosidades) 的本体 30 米、台座 8 米及 [里约纪念物名录](https://monumentos.rio.br/id/S331/) 的臂展 28 米。重导四座雕像在 `build.py` 后追加 `-- 179 211 212 217`，完整工程须无参数重建。
- [施工工具](../../web/site-tools.js) 按项目本身的年代、科技或市政分类，不按城市当前时代套用。手工坡道、木排架、踏轮、贴楼木平台和现代塔吊在二维地基、三维网格共用选择规则。踏轮与塔吊只用于选定项目；未收录的工地默认手工施工。
- [城墙构件](../../web/city-masonry.js) 的墙身横向按跨度归一化，塔楼和城门使用世界单位。城门朝道路，护墙按地势剪切；楼顶、登城阶梯、修补石块和断墙高低由地块与方位固定。城墙血量独立于城心。保留未连接道路、记忆、远景和加载中原有画法。
- [灾区地面](../../web/storm-ground.js) 在当前可见地形上按 `tileId` 范围增量写入四字节属性，内边衔接、外边淡出。地表色和裂隙参加世界光照，空气层由 [storm-art.js](../../web/storm-art.js) 按同一公开范围裁切。退灾、降至远景、地块隐藏或进入记忆时清除。`node scripts/climate-ui-check.mjs` 检验环绕、停止动态和隐藏状态。

### 密林古道

- `#grove` 在 `GOLDEN-REED` 的临时副本上围绕第 2354 格山脚遗迹布置林道。`#forest` 和 `#jungle` 看单株，`#hill` 是原来的村庄山坡。切回双城或河谷时恢复原地图。
- [树形](riverlands/woodland.py)：`010` 六层针叶枝扇，`011` 伞形阔叶、弯折叶脊、板根、垂藤和林下叶丛。`_FRINGE` 须标在整组独立构件上，同一三角形不能跨组。加载时按标记重排索引，正常缩放只画主体，近看扩展同一次绘制的范围。
- [林木落位](../../web/woodland.js) 使用地块编号、实际河道与坡面，按树冠大小避让设施，并保留道路六个方向的通道。已加载的树种与地形一样在已探索区使用，记忆光照仍由地图负责。移动镜头只把进入画面及投影缓冲区的树移到实例数组前部，矩阵和色彩必须一起移动。
- [坡地地基](../../web/terrain-relief.js) 限制实心地基下的起伏，保持原中心高度、共边及河道端点。地表绘制、落脚取样和选格共用同一组细分三角形。`node scripts/terrain-relief-check.mjs` 核对坡面和射线；`node scripts/riverlands-check.mjs` 核对近景分级、拖动、环绕副本、记忆与隐藏格。

### 城市灯光

- 地图画质的「昼夜」和「天气」保存在本机，默认循环和自动天气。每六分钟演示时钟走过一昼夜，减少动态时停在白天，仍可手选时段与天气。预览页的选项不写入局内设置。日照保留烘焙光的方位，分级调整太阳高度；海面基于波面法线、天色和最多八处可见地标做近似反光，并非镜像渲染。
- `sky-cycle.js` 中的 `skyState` 依次为暮光、月光、云量、降水（正雨负雪）。地表、模型和后处理共用；切换时不更改静态建筑、地形、光照图缓存或回合。`_FINISH` 分别用 1–4 表示玻璃、合金、鎏金和铜绿，0 沿用画稿，木材和石材按原贴图分带处理。新构件可在 `Workshop.local(finish='alloy')` 内制作，无须额外材质或绘制批次。
- [自由女神像](riverlands/copper.py) 参考 [NPS 尺寸](https://www.nps.gov/stli/learn/historyculture/statue-statistics.htm)，[伊丽莎白塔](riverlands/landmarks.py) 参考 [英国议会资料](https://www.parliament.uk/about/living-heritage/building/palace/big-ben/facts-figures/)。为了固定俯视镜头，适度放大钟盘、冠刺和火炬，压缩石座与附楼，并非等比测绘模型。
- `storm-art.js` 只使用对局快照中的灾区。普通火山来自已探索的 `climate.risks`，自然奇观另有模型。活动熔岩只在可见火山中心出现；喷发结束即熄灭，不重建山体。远景和二维地图仍有原美术。运行 `node scripts/climate-ui-check.mjs`、`node scripts/terrain-relief-check.mjs` 和 `node scripts/riverlands-sheet.mjs` 复核。

- `#skyline` 把 `221` 帝国大厦、`124` 政府广场、`128` 外交区、`043` 油井和 `098` 灯塔置于同一海湾。单体查看 `#empire_state`、`#govplaza`、`#diplomatic_quarter`、`#well`、`#lighthouse`。
- [古典市政建筑](riverlands/civic_halls.py)：`124` 以白石肋穹、环形鼓座柱廊、八柱门廊和宽阶为主轴；`128` 以铜绿折坡顶、迎宾厅、两翼使馆和地球仪喷泉围合庭院。保留窗灯与台阶灯，不用特定国家的旗帜或徽章。沿用既有地块宽度及原画回退。局内对比在本机 `output/playwright/civic-halls/final-pair-districts-1.98.png`，上旧下新。
- 在 `Workshop.local(light=...)` 中制作窗格、灯具和标志。71 件模型将强度写入顶点标量 `_LAMP`（加载后为 `_lamp`）；颜色取自原顶点色，仍是单材质，不额外画一遍建筑。仅这些模型减弱暗斑。普通 GLB 阅读器可看原色，发光和动态以游戏或预览为准。
- [灯光着色](../../web/miniature-light.js) 在 `098` 现有灯室内加暖光，沿用 [原灯塔](riverlands/harbour.py) 灯室中心，若改塔位须同步调整。光束与塔身共享实例矩阵和可见性，只读深度，不参与拾取。近景整批灯塔增加一次绘制，无全屏泛光；减少动态时保持固定方向，离开视野、破坏或远景时跟随主体退场。
- 本机对照见 `output/playwright/citylights/after-pair-*.png`（左旧右新）。`after-pair-skyline.png` 是加入两个额外展品前的同镜头对照，`before/` 存放改动前模型及源工程。`audit.json` 记录逐件 SHA-256。

### 山海长卷与万国街市

- `#landscape` 可平移查看全部 35 处[自然奇观](riverlands/wildlands.py)。试试 `#mount_fuji`、`#zhangjiajie`、`#great_barrier_reef` 和 `#victoria_falls`。山脚沿用地形锚点，近景以两个水平轴中较长者定比例，瀑布水帘和底部泡沫分别运动。未探索不放置；已知但不在视野中的地点保留暗化原画。
- `#heritage` 可平移查看 25 件文明建筑。[新增的 24 件](riverlands/heritage.py) 与原有罗马公共浴场都沿用区域或城内插槽。`#great_wall_bastion`、`#tenshu_keep` 一类附着在城墙前侧，损毁时保留残基。多件并排时按格前方斜边收进。区域以已知阶段为准，不能透过迷雾查询城内最新建筑。
- 两张展览布景都使用临时世界的副本，密度和选址只便于看图，不代表正常生成、收益或合法建造条件。退出展览返回河谷或城区时恢复原投影。
- `output/playwright/garden-coast/` 是本机复核目录。`map-normal.png`、`map-dense.png`、`map-river.png`、`map-hill.png` 上旧下新；`landscape.png`、`heritage.png` 是实景，`natural-35.png`、`heritage-25.png` 是单件表，`catalogue-159.png` 不含芦火村。

### 街区与万象港

- `#wonders` 是「万象港」：在临时地图的副本上集中摆放 20 座奇观，方便检查游戏镜头和水陆接触，不是合法选址示例。离开奇观地图切换到其他地图场景会恢复原投影。`#eiffel`、`#sydney_opera`、`#temple_of_heaven` 等直接看单件。源稿：[古代与东亚](riverlands/monuments.py)、[近现代](riverlands/landmarks.py)。
- `029` 外围民居是 [街区层](../../web/streetscape.js)，不另计 GLB。在近景主体成功加载后，按时代、人口、河岸、邻接和坡度挑选固定房位；铺地进入静态地表缓存，低楼、树木和小车共享批次。墙内不额外插楼。退到远景、记忆、战损或原画时，附属布景同步退场。
- 近现代街区共用按地图坐标对齐的暖灰石砖。同阵营、可见且不隔河的相邻街区在共边处铺满，只在外围分层收窄，让草地和浅滩透出来。不要给每格单独描边。对比图见 `output/playwright/urban-blend/after-pair-walled.png`（上旧下新）和 `after-bare.png`（关闭国界）。
- [道路](../../web/road-art.js) 只给已有的同一势力现代城区公路加路缘、分道线和过街标线；不新增连通性，铁路和桥面优先。现代街屋的店面朝道路，广场和滨水步道按地面高程投影。古代庭院不用现代树池。奇观在建设中仍用工程原画，记忆、远景、加载失败仍走原来的手绘路径。
- [地表](../../web/terrain-art.js) 结合湿度、寒冷度和山脊调整草地、旱地、岩雪、浅滩与近岸水色。近景采用混交林、坡地针叶林和雨林；[地形布景](../../web/map3d.js) 由实际河道采样芦苇位置，草叶和苇丛共享实例和时钟。地形仍由原地图决定，不因装饰生成或移除资源、河流、地貌或道路。
- 本机 `output/playwright/boulevards/`：`map-normal.png` 与 `map-dense.png` 上旧下新，`catalogue-100.png` 是批量模型索引。`node scripts/map-depth-check.cjs` 先暂缓两座奇观的请求以检测原画深度，再加载模型核对替换。

### 双城版：建筑比例

[skyline.py](riverlands/skyline.py) 负责 `027` 现代城心、`028` 信息时代城心、`085` 航天中心、`089` 研究实验室、`108` 广播中心和 `123` 体育场。保留港湾系列原样。展台自动适配画幅，不能用来判断局内大小。

- [miniatureWidth](../../web/structure-layout.js) 只调整成功加载的近景模型，保留贴图原尺寸。空旷、同排相邻、斜向密集三档下，广播中心、体育场和航天中心分别宽 49、46、42 个世界单位。普通大型建筑至少宽 45、42、39。现代和信息时代城心在原有城墙与密度约束基础上增加 4，上限 56。
- [riverlands.js](../../web/riverlands.js) 在城心加载时按固定镜头计算最高投影点，落位时计入坡地抬升。城名与点击框一起上移，留出至少 4 个 CSS 像素；没有模型时恢复原位。树木预留升级空间，路网仍按原宽度连接。
- 只读预览的同镜头对照在本机 `output/playwright/riverlands-skyline/`。`map-normal.png` 为默认 1.98 倍，`map-dense.png` 为近景，均上旧下新；`pair-broadcast.png`、`pair-stadium.png` 左旧右新。`scale.json` 含投影测量和场景统计。

第二版以项目的 `facility-atlas.png`、`resource-atlas.png` 和 `modernization/atlas-v2.webp` 为造型与色温参考，不把原插图贴到立面上。砖石、陶瓦、草皮、木料、帆布和皮毛的明暗纹理由 [pigments.py](riverlands/pigments.py) 生成；颜色变化和檐底遮蔽由网格顶点承载。草坡每圈单独展开，避免 UV 横跨材质条带。地表散布用独立随机序列，不会把主楼或动物的位置带偏。弧形构件按 48 度分离锐边。

- [harbour.py](riverlands/harbour.py)：船壳、帆与绳索、吊网、岩岸灯塔、栈桥和码头。
- [living.py](riverlands/living.py)：动物体段、低头与站立姿态、草花、桑树和香料灌木。
- [outcrops.py](riverlands/outcrops.py)：矿脉、晶簇、油泉和矿山共用的分层断崖。

### 编辑和复核

```powershell
$blender = 'blender'
& $blender -b --factory-startup --offline-mode --python-exit-code 1 -P art-source/map-3d/riverlands/build.py
node scripts/riverlands-sheet.mjs
node scripts/structure-footprint-check.mjs
node scripts/road-art-check.mjs
node scripts/river-art-check.mjs
node scripts/terrain-relief-check.mjs
node scripts/lake-connections-check.cjs
node scripts/ruin-art-check.cjs
node scripts/soft-coast-check.mjs
node scripts/riverlands-check.mjs
node scripts/leader-structure-map-check.cjs
node scripts/natural-wonders-check.mjs
node scripts/natural-wonders-ui-check.mjs
node scripts/map-depth-check.cjs
node scripts/coastal-scenery-check.mjs --art-only
```

- 生成的 riverlands.blend 按每行 10 件陈列，共 25 行，每件一个物体，工程内含共用材质。`atelier.py` 定义构件，`bourgs.py` 负责早期城镇和公建，`world_fair.py` 分发新增人造奇观，`wildlands.py` 负责自然奇观。全量重建会覆盖总工程、清单和对应 GLB，精修前另存副本。也可把 `RIVERLANDS_REVIEW` 指向独立的导出目录；命令末尾加 `-- 36 37 38` 可只导出三个 GLB，不更新总工程或清单。
- 源坐标 +Z 向上、-Y 朝人，导出为 +Y 向上、+Z 朝人。总工程中的陈列偏移不是地块偏移，单独手动导出前将物体原点移回世界中心，保留负高度护坡。`TEXCOORD_1.x` 是动作分区：1 麦穗，2 矿车，3 动物头颈，4 浮标，5–7 三组叶轮，8 泡沫，9 瀑布水帘，10–12 抽油机游梁、悬绳和连杆。运行时共享时钟，非骨骼动画。减少动态时冻结，阴影使用静态轮廓。
- [地图接入](../../web/riverlands.js) 只为视口及缓冲区内可见对象请求近景件。缩放低于 1.35、记忆格、模型未就绪或读取失败时使用既有画法。按原图集的顶点区间屏蔽对应三角形，不对整个材质或地块关显。森林和雨林在 1.6 起替换树冠（302、476 面），2.25 起显示全部枝叶（394、736 面），更远继续用原有简模。
- 第二版同镜头对比保留在本机 `output/playwright/riverlands-v2/`，`pair-*.png` 左旧右新，`map-comparison.png` 上旧下新。`GOLDEN-REED` 河谷 1260 × 784、2.6 倍视角从 225,378 增至 269,206 三角面，绘制调用均为 34；80 项同屏压力场景从 435,132 增至 651,838 三角面，均为 106 次调用。指标来自 `worldRenderStats`，不等同于帧率。
- 分区 13 为水轮，14、30–41 为摩天轮及座舱，16–17 为飞鸟及交通，18–20 为烟气，21–23 为工坊、摊布及伐木场。完整对应关系见 [导出校验](../../scripts/riverlands-sheet.mjs)。
- `output/playwright/riverlands/` 中 `sheet-1.png` 至 `sheet-13.png` 和 `inventory.json` 用于查验资产；`valley.png`、`mobile.png` 和 `checks.json` 来自隔离地图。`exhibition.png` 是把 208 件主体并排放置的压力测试投影，不是合法城距示例，城名可能重叠。实测只覆盖桌面 Chromium 和窄屏模拟，不是手机硬件帧率基准。

## 重建 016

在仓库根目录运行，示例使用 PowerShell 和 Blender 4.5 LTS。`$blender` 可替换为便携版可执行文件的完整路径。**生成脚本会重写同名工程和 GLB**，手工精修请另存。原料全部由 Python 生成，使用 Blender 内置的 NumPy 和 glTF 导出器，无需安装插件。

```powershell
$blender = 'blender'
$src = 'art-source/map-3d'
$out = 'output/playwright/village-3d'
& $blender -b --factory-startup --offline-mode --python-exit-code 1 -P "$src/p0-river-valley/build_village.py"
node scripts/village-3d-check.mjs
node scripts/village-3d-check.mjs --fallback
& $blender -b --factory-startup --offline-mode "$src/p0-river-valley/016-village.blend" --python-exit-code 1 -P "$src/shared/studio.py" -- "$out/016-reed-hearth.png" 1680
```

- `shared/miniature.py` 生成织物和茅草等共用纹理、几何构件及局部遮蔽。工程保留可编辑分组，导出时按组减面，合并为单个网格，内嵌一张 512 x 512 纹理。手动导出时须保留 `COLOR_0` 顶点色，避免在基础贴图中重复烘焙颜色。
- `shared/studio.py` 使用与游戏相同的俯角，另设摄影棚光照，便于检查建模细节；游戏内效果以 `after-*.png` 为准。测试使用项目现有 Playwright 环境和内存中的 `GOLDEN-REED` 地图，不连接对局服务。`--quick` 只拍近景；`--fallback` 模拟 GLB 请求失败。
- [村庄渲染](../../web/village-art.js)按镜头需要加载模型。GLB 原点在院子中心，院面下方是贴坡用的护坡，不要按包围盒最低点重新归零。火塘在局部 `+Z 4.25`。主体与火塘特效分别批量绘制。缩放小于 1.2、记忆格及资源未就绪时使用原画，隐藏格及已访问的村庄不绘制。
- `node art-source/map-3d/preview.mjs` 启动本地只读预览，默认地址 `http://127.0.0.1:43976/`。展台可转动、缩放；河畔和山坡使用游戏渲染器，地图可平移。端口可作为第一个参数传入。

## 后续接入检查

- 按游戏正交相机预览：格半径 35，纵向投影系数 0.6，默认缩放 1.98。导出 GLB 后 Y 向上、+Z 朝镜头，静态件以底面中心落地。
- `web/model-library.js` 会合入节点变换并按包围盒重新居中。矿车等需要独立运动的部件单独导出，记录支点和行程。
- 模型就绪后才隐藏对应原图。村庄沿用 `web/map3d.js` 的静态视口刷新和地图环绕逻辑，不依赖全地图结构重建；原图由 `web/encounter-art.js` 绘制。验证探索后模型、烟和阴影一起消失。
- 只读当前视野，隐藏格不放模型，记忆格不播放实时变化。同一镜头比较近、中、远景，检查道路、单位和城名是否仍清晰。
