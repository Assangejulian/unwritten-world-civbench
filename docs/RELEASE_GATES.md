# 预览发布检查（从干净检出开始）

在 **独立检出** 中用 Node.js 24、Git 和 Git LFS 运行。不要把脚本指到正在玩的游戏存档。下面的检查不依赖历史胜利报告、私有存档或已编译的对手。

| 入口 | 验证 | 不代表 |
| --- | --- | --- |
| `npm run check:release` | 生成 CSS 与源码同步、发布边界、研究/科技图、移动投影、老兵编队存档、资产错误用例、固定种子后期读档和终局。校验发布资产目录清单，但不下载素材。 | C++、Windows 安装包或实机 WebGL。 |
| `npm run check:release-native` | 编译 **2 个**当前内置 C++ 对手，用真实串行运行器从开局到官方胜利；本机需要 C++ 编译器。 | 八文明长局、其他种子或所有胜利类型。 |
| `npm run check:release-assets` | 用已提交的 Git LFS OID/长度逐个核对离线包范围内的素材。缺失、指针、损坏或修改过的二进制均失败。先 `git lfs pull` 或只拉相应运行时范围。 | 可运行的 Windows 归档。 |

两个存档关口使用种子 `CIVBENCH-RELEASE-SCORE-V1`、小地图、快速发展、160 回合上限，仅开启分数胜利。第 145 回合写入并读回一个全新的系统临时目录，继续跑，最后检查游戏本身记录的第 160 回合分数胜利和终局读档。快门槛跑真实经济结算，但不开内置 AI；手动门槛才真正全内置人机。只是“跑到上限”而没有胜利对象不算通过。

GitHub Actions 在 PR 和 main 提交自动跑快门槛；手动运行 **CivBench release gates** 可选内置 AI 长检查或运行时资产下载，默认不拉大型素材。脚本本身不发布文件、不改分支，也不依赖外部模型或用户的机器。已经生成的历史专项报告仍可独立保留，但不能替代这次新跑的检验。

## 打 Windows 预览包

在符合原有打包要求的 **Windows x64** 独立检出，准备需要的 Node、Electron、Zig、8 个当前原生二进制/元数据及 MCP 依赖，运行：

```powershell
npm run check:release-assets
npm run package:windows
```

打包器在创建/更新 staging、编译之前拒绝缺失或与提交的 LFS 记录不一致的输入；生成清单时会重新检查 staging 并拒绝残留的指针。不要把工作副本中尚未提交的素材变动当作干净预览输入。Windows 打包、解压后从 `Start.cmd` 启动与载入临时存档、`Stop.cmd` 关闭、核对 ZIP SHA-256 仍是**单独**的发布验收，不能用 Linux 快门槛代替。

官方 Action 固定版本：[checkout v7.0.1](https://github.com/actions/checkout/releases/tag/v7.0.1)、[setup-node v7.2.0](https://github.com/actions/setup-node/releases/tag/v7.2.0)。

初次接入在隔离 Linux 检出本地验证。托管 GitHub Actions 尚未实际运行；以对应提交的 Actions 日志为准。
