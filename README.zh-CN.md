# Jielliuq 界流

界流以 120 Hz 模拟贴面飞行。让机体贴近曲面、滑行、穿过接缝，再脱离曲面回到自由飞行。可以在 Node.js 中推进模拟，也可以在浏览器中试飞。

[直接飞行](https://styayur.github.io/Jielliuq/) · [最新正式版](https://github.com/styayur/Jielliuq/releases/latest) · [接入指南](docs/START.md) · [变更记录](CHANGELOG.md) · [English](README.md)

## Geodesia 0.11.0

[越岭飞行](https://styayur.github.io/Jielliuq/?experiment=13&lang=zh)时切换**前瞻**与**恒速**，对照弯道负载。按 **I** 打开**测地线实验**，计算圆柱片上的距离。

要在自己的项目中使用此版本，请从 [v0.11.0](https://github.com/styayur/Jielliuq/releases/tag/v0.11.0) 下载 `jielliuq-0.11.0.tgz`，在压缩包所在目录运行 `npm install ./jielliuq-0.11.0.tgz`。请保留录制时的 SDK，用它重放历史录像。

在[在线构建器](https://styayur.github.io/Jielliuq/?view=builder)中导入静态 GLB，调整机体参数，试飞后导出配置或带模型的完整 Vite 工程。也可打开 [Agent 实验](https://styayur.github.io/Jielliuq/?view=agent)，或体验沿用 Skimmer 原有输入和镜头的[拱廊](https://styayur.github.io/Jielliuq/skimmer/?course=gallery)与[螺旋曲面](https://styayur.github.io/Jielliuq/skimmer/?course=helix)。

## Dynamis 0.12.0

要体验潮汐桥，请从 [0.12.0 源码](https://github.com/styayur/Jielliuq/tree/v0.12.0)按下方步骤启动本地实验室，选择 **Dynamis**。按 **B** 可切换到回正双门或视野边界。参见[动态曲面](docs/GEOMETRY.md)和[自适应规划](docs/ADAPTIVE.md)，了解支持的运动和拒绝条件。

## 在本地启动

使用 Node.js 24.24、npm 11 和 Python 3。在仓库根目录运行以下命令。

```sh
npm ci
npm run build
npm test
npm run agent
npm run lab
```

运行 `npm run build:lab` 可将静态站点生成到 `modelscope-upload/`。构建 0.12.0 SDK 后，也可以直接运行 `node examples/geometric/bridge.mjs`，在命令行查看过桥示例。

## 历史版本

[0.10 SDK 指南](docs/START.md#geometric-intelligence--0100)介绍实验性曲面查询、有限时域预测和独立的移动障碍物示例。

### 运动创生 0.7.0

从 [v0.7.0](https://github.com/styayur/Jielliuq/releases/tag/v0.7.0) 下载 SDK 后运行 `npm install ./jielliuq-0.7.0.tgz`。根包提供[刚体运动、宿主时钟、局部规划和 V2Wpro 接口](docs/RIGID.md)。按 **B** 打开实验库，**X** 调整实验，**I** 查看帮助。在集成版 Skimmer 中使用 `?motion=kinematogenesis&region=migration` 进入迁移平台。默认世界保持原求解器。

### 流式静态世界 · 0.6.0 Morphogenesis

下载 [v0.6.0 归档](https://github.com/styayur/Jielliuq/releases/tag/v0.6.0)后运行 `npm install ./jielliuq-0.6.0.tgz`。Skimmer 常规版保留原准入。独立试验版在原始 S 曲线失去支撑后、第二次 LB 前已恢复自由飞行。

发行包、导出 VERSION 和回放版本统一为 0.6.0。使用[独立生成的记录](acceptance/stable)。RC.1 与 [RC.2 文档重打包](acceptance/morphogenesis-rc2) 的旧回放应由原归档验证，不能直接改写版本。

新 API `advanceStreamMotion` 供能同步提供分块碰撞的宿主使用。它要求 120 Hz、3.2 米机体半径、右手 Y 向上米制坐标。宿主负责时钟、装载、覆盖判断、护盾和碰撞后果。可从包根导入 `STREAM_MOTION` 查询参数。

```js
import { advanceStreamMotion } from 'jielliuq'

function tick(flight, glide, input, world, settings, worldUp) {
  const step = advanceStreamMotion(flight, glide, input, {
    world, settings, worldUp, bodyRadius: 3.2
  })
  if (step.status === 'uncovered') return waitForTiles()
  return resolveContact(step.candidate, step.clear)
}
```

由宿主提供 `waitForTiles`、`resolveContact` 和同步查询方法 `queryNearest`、`queryGlide`、`queryGlideAhead`、`isGlideVolumeCovered` 与 `glideChordClear`。缺覆盖须原样重试当前输入。每次替换几何时更换 geometryId，同一连续面跨区块保留 logicalSurfaceId。clear 为保守弦检测，宿主须继续执行实体碰撞。动态几何不在此接口的验证范围。有限世界仍按资源与内核身份独立校验。

| 生产端 | 运动 | 宿主 | 范围 |
| --- | --- | --- | --- |
| v2w-stream 0.7.0-rc.7 | jielliuq 0.6.0 | Skimmer 0.17.0 独立试验版 | 天穹群岛、丝域、光脉地窟 |
| v2w-stream 0.7.0-rc.1 | jielliuq 0.6.0-rc.1 | Skimmer 0.14.0-rc.1 | 天穹群岛、丝域、光脉地窟 |
| V2Wpro 0.7.0-alpha.1 | jielliuq 0.6.0-alpha.1 | Skimmer 0.14.0-alpha.1 及后续兼容版 | 既有两套固定资源 |


[发行验证](acceptance/stable) · [有限世界验证](docs/COLORFUL-WORLDS.md) · [0.6.0 正式版](https://github.com/styayur/Jielliuq/releases/tag/v0.6.0)

[API、配置与回放](docs/API.md) · [DGX Spark 单机部署](deployment/dgx-spark/README.md) · [Skimmer 接入](integration/README.md) · [验收范围与豁免](acceptance/stable/RELEASE.md) · [来源与许可](CREDITS.md) · [AGPL-3.0-only](LICENSE)
