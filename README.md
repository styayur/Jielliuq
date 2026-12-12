# Jielliuq 界流

有限静态三角网格上的 120 Hz 贴面飞行内核。它保留 Skimmer 的街机飞行、捕获规划、表面转移、脱离和重捕获。Node.js 可独立推进模拟，浏览器 Lab 和 Skimmer 的有限世界入口消费同一包。

[直接飞行](https://styayur.github.io/Jielliuq/) · [在线构建器](https://styayur.github.io/Jielliuq/?view=builder) · [开发指南](docs/START.md) · [Agent 实验](https://styayur.github.io/Jielliuq/?view=agent)

构建器可导入静态 GLB，调整机体参数，试飞后导出配置或带模型的完整 Vite 工程。飞行中按 I 打开诊断。也可试玩采用宿主原有输入与镜头的 [Skimmer 拱廊](https://styayur.github.io/Jielliuq/skimmer/?course=gallery) 或 [螺旋曲面](https://styayur.github.io/Jielliuq/skimmer/?course=helix)。

[下载 v0.3.0](https://github.com/styayur/Jielliuq/releases/tag/v0.3.0)。Minimal、Three.js Starter 和 Agent Starter 均带有同版内核。静态站可展示真实模型记录，部署推理服务后可执行新实验。

已发行 [Confluence 0.4.0](docs/CONFLUENCE.md) 提供宿主能力契约、显式捕获/释放和只读运动诊断。当前 [Surface Flow 0.5.0 候选](docs/SURFACE-FLOW.md) 改善连续曲面、转移、曲率制动与动量交接；候选测试和正式发行资格分别记录。

[Colorful Worlds Alpha 0.6.0-alpha.1](docs/COLORFUL-WORLDS.md) 为翠渊双路线及 Kinetic Metropolis 入口提供有限静态世界的资格验证。

## 从源码启动

使用 Node.js 26、npm 11 和 Python 3。在仓库根目录运行以下命令。

```sh
npm ci
npm run build
npm test
npm run agent
npm run lab
```

执行 `npm run build:lab` 生成静态 Lab，完成 Skimmer 构建后按接入说明执行发行脚本，得到可手动上传的 modelscope-upload 目录。

[API、配置与回放](docs/API.md) · [DGX Spark 单机部署](deployment/dgx-spark/README.md) · [Skimmer 接入](integration/README.md) · [发行验收](acceptance/v0.3.0.md) · [来源与许可](CREDITS.md)
