# 研究节奏审计：近海、大洋与保护区

## 范围与结论

对比的是 **《文明 VI：风云变幻》的普通固定树**，加上正式越南与忽必烈包的保护区；不混用香草规则、科技市政随机模式、文明特例或模组。核查对象是实际运行时的科技、市政、研究路径和相关实体门槛，不把菜单里能看见的灰色节点当成已学会。基线 `f39dd69`；核查日期 2026-12-09。CivBench 有意压缩回合经济、扩展未来时代，**不是逐回合复刻**。

- **航海术不是远洋航行**。新局从没有科技开始；远古就能主动选航海术、沿海建城能减少研究成本，这两点符合原作。它让建造者进入近海并可造第一代近海船；古典造船才开放一般陆军近海登船；文艺复兴制图才可以进入大洋。修正天文导航误称「远洋」的简介，以及风云变幻的实际路线：航海术→造船；数学和造船→扶壁→制图。数学恢复经文字、货币的研究线。制图尤里卡改为两座港口；会见三国不再凭空打折。造船去掉额外青铜门槛；这使沿岸运输更早，但不会提前跨洋。普通规则不向下改写旧存档的登船规则；本作重型装备仍有额外要求。
- **保护区依旧是远古，不是到了现代才有。** 此前本作是法典→神秘主义，漏了一步；现在是法典→对外贸易→神秘主义。鼓舞改为创立万神殿，而非信仰收入达到 5；过去已经记入的鼓舞不收回。圣地改回由占星术开，不再与保护区捆绑；保护区不能紧邻任何市中心；选址预览只看当前可见/已知的中心，实际下单再次核验。林地仍需本城有保护区。后期的自然圣所则必须有林地，并经工业时代「自然历史」→现代「自然保护」。本次补入原先缺失的自然历史，考古学家也回到这个节点；沿用本作合并的馆藏建筑，不假称复刻了两种博物馆。保护区本体与两个附属建筑不是同一个解锁。原本裸保护区就赠送相邻工作格粮食/文化/信仰；现在必须有林地或自然圣所，再按魅力 2–3 / 4+ 分档。保留本作的基础住房与建筑固有产出，只修过去过早发放的相邻收益。
- **早期市政分流**：技艺→国家劳动力（含政府广场）；对外贸易→早期帝国；二者合流后研究政治哲学，不必先攻神秘主义。同步去掉戏剧诗歌、游戏娱乐、军事训练、防御战术对错误分支的依赖。神学回古典，前置戏剧诗歌＋神秘主义。
- **没有偷偷调成本、奖励所有节点或填齐 DLC**。CivBench 的快慢档、研究外溢、项目专有灵感/尤里卡、特殊领袖与选择研究的路线都会影响实际回合数。新局默认规则、科技已完成、单位可入水、沿一条连续浅海跨到另一片大陆，是四件不同的事。既有研究/已完工实体不撤销。

## 审计怎么读

逐项比较中文名语义可一一对应的节点、时代和**直接前置集合**。前置名若不同，可能只是多列出一个已隐含的祖先，也可能完全改道；表中差异不等于全部是 Bug。原版未来时代具体科技/市政之间的连接随局生成，不凭静态表声称固定顺序。项目独有的原子理论、数字化支线、独立「君主制」等不硬配成同名；保留本作卫星/复合材料/飞行后续的既有设计此次未改，属明确待权衡的年代而非验收通过。未声称已逐个游玩全部节点或对齐每种领袖例外、每项附属建筑、生产经济或所有鼓舞。

- 科技 **74** 项：可一一对照 63 项（其中时代不同 4），其余 11 项为本作改编/专属；可比的直接连线中 20 项相同、42 项不同，另有 1 项原版未来线不作固定比较。
- 市政 **56** 项：可一一对照 46 项（其中时代不同 2），其余 10 项为本作改编/专属；可比的直接连线中 19 项相同、26 项不同，另有 1 项原版未来线不作固定比较。

### 资料与复核

- [Firaxis 的 2021-01-28 更新记录（New District → Preserve）](https://store.steampowered.com/news/posts/?appids=289070&enddate=1614272765&feed=steam_community_announcements)；[2K 越南与忽必烈包说明](https://newsroom.2k.com/news/civilization-vi-new-frontier-pass-vietnam-kublai-khan-pack-now-available-today)：保护区、林地、自然圣所是不同层级。
- 游戏内百科文字的第三方镜像（不是 2K 官网）：[登船](https://www.civilopedia.net/en-US/gathering-storm/concepts/movement_5/)、[制图](https://www.civilopedia.net/en-US/gathering-storm/technologies/tech_cartography/)、[神秘主义](https://www.civilopedia.net/en-US/gathering-storm/civics/civic_mysticism/)、[自然保护](https://www.civilopedia.net/en-US/gathering-storm/civics/civic_conservation/)、[考古学家](https://www.civilopedia.net/en-US/gathering-storm/units/unit_archaeologist/)。
- 全表的原版非模组栏取自社区整理的 [Base 科技数据](https://civ6bbg.github.io/en_US/tech_tree_base_game.html) 与 [Base 市政数据](https://civ6bbg.github.io/en_US/civic_tree_base_game.html)（含《风云变幻》的扶壁等，不是网站的 BBG 模组版本）；整表不冒称 Firaxis 官方原始数据库。表列本作名称、前置与对照事实，不转载百科叙述。
- 可复现的离线权威规则检查：`node scripts/research-pacing-check.mjs`（无旧存档/联网依赖）。


### 科技（74 项）

|CivBench 节点（本版时代）|《风云变幻》同项 / 时代|当前直接前置|核对结果|
|---|---|---|---|
|制陶术（远古）|Pottery / 远古|无|连线一致|
|畜牧业（远古）|Animal Husbandry / 远古|无|连线一致|
|采矿业（远古）|Mining / 远古|无|连线一致|
|航海术（远古）|Sailing / 远古|无|连线一致|
|文字（远古）|Writing / 远古|制陶术|连线一致|
|弓箭（远古）|Archery / 远古|畜牧业|连线一致|
|灌溉（远古）|Irrigation / 远古|制陶术|连线一致|
|砌砖（远古）|Masonry / 远古|采矿业|连线一致|
|青铜铸造（远古）|Bronze Working / 远古|采矿业|连线一致|
|占星术（远古）|Astrology / 远古|无|连线一致|
|轮子（远古）|Wheel / 远古|采矿业|连线一致|
|货币（古典）|Currency / 古典|文字|连线一致|
|骑马（古典）|Horseback Riding / 古典|畜牧业、弓箭|原版直接前置：Archery|
|炼铁（古典）|Iron Working / 古典|青铜铸造|连线一致|
|工程（古典）|Engineering / 古典|砌砖、弓箭|原版直接前置：Wheel|
|天文导航（古典）|Celestial Navigation / 古典|航海术、占星术|**本次校准** · 连线一致|
|数学（古典）|Mathematics / 古典|货币|**本次校准** · 连线一致|
|建造（古典）|Construction / 古典|砌砖、骑马|连线一致|
|造船（古典）|Shipbuilding / 古典|航海术|**本次校准** · 连线一致|
|教育（中古）|Education / 中古|货币、工程|原版直接前置：Mathematics、Apprenticeship|
|学徒（中古）|Apprenticeship / 中古|货币、青铜铸造|原版直接前置：Currency、Horseback Riding|
|机械（中古）|Machinery / 中古|工程、炼铁|连线一致|
|马镫（中古）|Stirrups / 中古|骑马、炼铁|原版直接前置：Horseback Riding、Apprenticeship|
|军事战术（中古）|Military Tactics / 中古|数学、青铜铸造|原版直接前置：Mathematics|
|扶壁（中古）|Buttress / 中古|造船、数学|**本次校准** · 连线一致|
|城堡（中古）|Castles / 中古|扶壁、炼铁|原版直接前置：Construction|
|印刷术（文艺复兴）|Printing / 文艺复兴|教育、机械|原版直接前置：Machinery|
|火药（文艺复兴）|Gunpowder / 文艺复兴|学徒、马镫|原版直接前置：Apprenticeship、Stirrups、Military Engineering|
|天文学（文艺复兴）|Astronomy / 文艺复兴|教育、天文导航|原版直接前置：Education|
|制图学（文艺复兴）|Cartography / 文艺复兴|扶壁|**本次校准** · 连线一致|
|银行业（文艺复兴）|Banking / 文艺复兴|货币、教育|原版直接前置：Education、Stirrups|
|批量生产（文艺复兴）|Mass Production / 文艺复兴|学徒、机械|原版直接前置：Education、Buttress、Military Tactics|
|攻城战术（文艺复兴）|Siege Tactics / 文艺复兴|城堡、火药|原版直接前置：Castles|
|金属铸造（文艺复兴）|Metal Casting / 文艺复兴|火药、机械|原版直接前置：Gunpowder|
|工业化（工业）|Industrialization / 工业|批量生产、科学理论|原版直接前置：Square Rigging、Mass Production|
|弹道学（工业）|Ballistics / 工业|火药、机械|原版直接前置：Metal Casting|
|蒸汽动力（工业）|Steam Power / 工业|工业化、金属铸造|原版直接前置：Industrialization|
|科学理论（工业）|Scientific Theory / 工业|印刷术、天文学|原版直接前置：Astronomy、Banking|
|军事科学（工业）|Military Science / 工业|弹道学、军事战术|原版直接前置：Siege Tactics、Printing|
|卫生设备（工业）|Sanitation / 工业|科学理论、建造|原版直接前置：Scientific Theory|
|膛线（工业）|Rifling / 工业|军事科学、金属铸造|原版直接前置：Ballistics、Military Science|
|经济学（工业）|Economics / 工业|银行业、科学理论|原版直接前置：Scientific Theory、Metal Casting|
|电力（现代）|Electricity / 现代|蒸汽动力、科学理论|原版直接前置：Steam Power|
|内燃机（现代）|Combustion / 现代|蒸汽动力、金属铸造|原版直接前置：Steel、Refining|
|飞行（现代）|Flight / 现代|电力、内燃机|原版直接前置：Industrialization、Scientific Theory|
|钢铁（现代）|Steel / 现代|膛线、工业化|原版直接前置：Rifling|
|精炼技术（现代）|Refining / 现代|内燃机、科学理论|原版直接前置：Rifling|
|无线电（现代）|Radio / 现代|电力、科学理论|原版直接前置：Steam Power、Flight|
|火箭学（原子能）|Rocketry / 原子能|飞行、精炼技术|原版直接前置：Radio、Chemistry|
|原子理论（原子能）|—|电力、科学理论|自定义／非一一对应|
|计算机（原子能）|Computers / 原子能|无线电、数学|原版直接前置：Electricity、Radio|
|高级航空（原子能）|Advanced Flight / 原子能|飞行、无线电、精炼技术|原版直接前置：Radio|
|联合作战（原子能）|Combined Arms / 原子能|钢铁、精炼技术|原版直接前置：Steel、Combustion|
|高级弹道学（原子能）|Advanced Ballistics / 原子能|弹道学、联合作战|原版直接前置：Replaceable Parts、Steel|
|核裂变（原子能）|Nuclear Fission / 原子能|原子理论、科学理论|原版直接前置：Advanced Ballistics、Combined Arms|
|卫星技术（原子能）|Satellites / 信息|火箭学、计算机|本作提前1时代；原版直接前置：Advanced Flight、Rocketry|
|复合装甲（原子能）|Composites / 信息|内燃机、原子理论|本作提前1时代；原版直接前置：Synthetic Materials|
|电信（信息）|Telecommunications / 信息|卫星技术、互联网|原版直接前置：Computers|
|激光（信息）|Lasers / 信息|原子理论、计算机|原版直接前置：Nuclear Fission|
|机器人技术（信息）|Robotics / 信息|计算机、钢铁、精确制导、高级航空|原版直接前置：Computers、Satellites、Guidance Systems、Lasers|
|精确制导（信息）|Guidance Systems / 信息|火箭学、电信|原版直接前置：Rocketry、Advanced Ballistics|
|互联网（信息）|—|计算机、无线电|自定义／非一一对应|
|网络安全（信息）|—|互联网|自定义／非一一对应|
|大数据（信息）|—|互联网、卫星技术|自定义／非一一对应|
|基因工程（信息）|—|计算机、卫生设备|自定义／非一一对应|
|机器学习（信息）|—|大数据|自定义／非一一对应|
|纳米技术（未来）|Nanotechnology / 信息|火箭学、原子理论、计算机、机器人技术|本作较晚1时代；原版直接前置：Composites|
|核聚变（未来）|Nuclear Fusion / 信息|核裂变、激光|本作较晚1时代；原版直接前置：Lasers|
|未来科技（未来）|Future Tech / 未来|纳米技术、核聚变、电信、通用人工智能|未来时代原版随局变动，不比较固定连线|
|人工智能（未来）|—|机器学习、机器人技术|自定义／非一一对应|
|量子计算（未来）|—|大数据、激光|自定义／非一一对应|
|脑机接口（未来）|—|人工智能、基因工程|自定义／非一一对应|
|智慧城市（未来）|—|人工智能、电信|自定义／非一一对应|
|通用人工智能（未来）|—|人工智能、量子计算、脑机接口|自定义／非一一对应|

原版列有、在本作未找到可确认的一一对应节点（包括改编或合并者）：Military Engineering、Square Rigging、Replaceable Parts、Chemistry、Plastics、Synthetic Materials、Stealth Technology、Seasteads、Advanced AI、Advanced Power Cells、Cybernetics、Smart Materials、Predictive Systems、Offworld Mission。

### 市政（56 项）

|CivBench 节点（本版时代）|《风云变幻》同项 / 时代|当前直接前置|核对结果|
|---|---|---|---|
|法典（远古）|Code of Laws / 远古|无|连线一致|
|技艺（远古）|Craftsmanship / 远古|法典|连线一致|
|对外贸易（远古）|Foreign Trade / 远古|法典|连线一致|
|神秘主义（远古）|Mysticism / 远古|对外贸易|**本次校准** · 连线一致|
|早期帝国（远古）|Early Empire / 远古|对外贸易|**本次校准** · 连线一致|
|军事传统（远古）|Military Tradition / 远古|技艺|连线一致|
|国家劳动力（远古）|State Workforce / 远古|技艺|连线一致|
|政治哲学（古典）|Political Philosophy / 古典|国家劳动力、早期帝国|**本次校准** · 连线一致|
|戏剧诗歌（古典）|Drama and Poetry / 古典|早期帝国|**本次校准** · 连线一致|
|神学（古典）|Theology / 古典|戏剧诗歌、神秘主义|**本次校准** · 连线一致|
|游戏与娱乐（古典）|Games and Recreation / 古典|国家劳动力|**本次校准** · 连线一致|
|防御战术（古典）|Defensive Tactics / 古典|游戏与娱乐、政治哲学|**本次校准** · 连线一致|
|历史记录（古典）|Recorded History / 古典|戏剧诗歌、政治哲学|连线一致|
|军事训练（古典）|Military Training / 古典|军事传统、游戏与娱乐|**本次校准** · 连线一致|
|封建主义（中古）|Feudalism / 中古|政治哲学、戏剧诗歌|原版直接前置：Defensive Tactics|
|行政制度（中古）|Civil Service / 中古|政治哲学、对外贸易|原版直接前置：Defensive Tactics、Recorded History|
|海军传统（中古）|Naval Tradition / 中古|防御战术、对外贸易|原版直接前置：Defensive Tactics|
|雇佣兵（中古）|Mercenaries / 中古|封建主义、军事训练|连线一致|
|行会（中古）|Guilds / 中古|封建主义、行政制度|连线一致|
|探索（文艺复兴）|Exploration / 文艺复兴|封建主义、行政制度|原版直接前置：Mercenaries、Medieval Faires|
|人文主义（文艺复兴）|Humanism / 文艺复兴|戏剧诗歌、行政制度|原版直接前置：Medieval Faires、Guilds|
|君主制（文艺复兴）|—|神学、行政制度|自定义／非一一对应|
|王权神授（文艺复兴）|Divine Right / 中古|君主制、神学|本作较晚1时代；原版直接前置：Civil Service、Theology|
|宗教改革（文艺复兴）|Reformed Church / 文艺复兴|王权神授、探索|原版直接前置：Guilds、Divine Right|
|外交部门（文艺复兴）|Diplomatic Service / 文艺复兴|行政制度、行会|原版直接前置：Guilds|
|启蒙运动（文艺复兴）|The Enlightenment / 文艺复兴|人文主义、外交部门|连线一致|
|民族主义（工业）|Nationalism / 工业|探索、人文主义|原版直接前置：The Enlightenment|
|政治经济学（工业）|—|探索、封建主义|自定义／非一一对应|
|歌剧与芭蕾（工业）|Opera and Ballet / 工业|人文主义、启蒙运动|原版直接前置：The Enlightenment|
|殖民主义（工业）|Colonialism / 工业|探索、外交部门|原版直接前置：Mercantilism|
|城市化（工业）|Urbanization / 工业|政治经济学、行会|原版直接前置：Civil Engineering、Nationalism|
|土木工程（工业）|Civil Engineering / 工业|城市化、民族主义|原版直接前置：Mercantilism|
|自然历史（工业）|Natural History / 工业|殖民主义|**本次校准** · 连线一致|
|意识形态（现代）|Ideology / 现代|民族主义、政治经济学|原版直接前置：Mass Media、Mobilization|
|大众传媒（现代）|Mass Media / 现代|人文主义、政治经济学|原版直接前置：Natural History、Urbanization|
|自然保护（现代）|Conservation / 现代|自然历史|**本次校准** · 连线一致|
|动员（现代）|Mobilization / 现代|民族主义、土木工程|原版直接前置：Urbanization、Scorched Earth|
|选举权（现代）|Suffrage / 现代|意识形态、城市化|原版直接前置：Ideology|
|阶级斗争（现代）|Class Struggle / 现代|意识形态、行会|原版直接前置：Ideology|
|极权主义（现代）|Totalitarianism / 现代|意识形态、动员|原版直接前置：Ideology|
|冷战（原子能）|Cold War / 原子能|意识形态、动员|原版直接前置：Ideology|
|职业体育（原子能）|Professional Sports / 原子能|大众传媒、自然保护|原版直接前置：Ideology|
|快速部署（原子能）|Rapid Deployment / 原子能|冷战、土木工程|原版直接前置：Cold War|
|全球化（信息）|Globalization / 信息|意识形态、大众传媒|原版直接前置：Rapid Deployment、Space Race|
|社交媒体（信息）|Social Media / 信息|大众传媒、冷战|原版直接前置：Space Race、Professional Sports|
|环境保护（信息）|Environmentalism / 信息|自然保护、全球化|原版直接前置：Cultural Heritage、Rapid Deployment|
|信息社会（信息）|—|大众传媒、冷战|自定义／非一一对应|
|开源运动（信息）|—|信息社会|自定义／非一一对应|
|网络主权（信息）|—|信息社会、快速部署|自定义／非一一对应|
|注意力经济（信息）|—|社交媒体、职业体育|自定义／非一一对应|
|气候协定（信息）|—|环境保护|自定义／非一一对应|
|近未来治理（未来）|Near Future Governance / 信息|全球化、社交媒体|本作较晚1时代；原版直接前置：Environmentalism、Globalization|
|未来市政（未来）|Future Civic / 未来|近未来治理、环境保护、快速部署、后人类伦理|未来时代原版随局变动，不比较固定连线|
|算法治理（未来）|—|开源运动、网络主权|自定义／非一一对应|
|全民基本收入（未来）|—|注意力经济、选举权|自定义／非一一对应|
|后人类伦理（未来）|—|算法治理、气候协定|自定义／非一一对应|

原版列有、在本作未找到可确认的一一对应节点（包括改编或合并者）：Medieval Faires、Mercantilism、Scorched Earth、Capitalism、Nuclear Program、Cultural Heritage、Space Race、Venture Politics、Distributed Sovereignty、Optimization Imperative、Global Warming Mitigation、Smart Power Doctrine、Information Warfare、Exodus Imperative、Cultural Hegemony。
