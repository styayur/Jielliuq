# Jielliuq 界流

## Dynamis 0.12.0

[穿越潮汐桥](https://styayur.github.io/Jielliuq/?experiment=14&lang=zh)。
按 **B** 体验回正双门或视野边界。参见[动态曲面](docs/GEOMETRY.md)和
[自适应规划](docs/ADAPTIVE.md)了解适用范围与拒绝条件。

## Geodesia 0.11.0

[越岭飞行](https://styayur.github.io/Jielliuq/?experiment=13&lang=zh)可切换前瞻与恒速模式，对照弯道负载。按 **I** 查看测地线实验。
[SDK 接入](docs/START.md) · [规划算法与使用边界](docs/GEOMETRY.md)

## 历史版本

[0.10 SDK 指南](docs/START.md)提供实验性曲面查询、有限时域预测和独立的移动障碍物示例。
历史录像请使用录制时对应的引擎。

## 运动创生 0.7.0

在 Node 24 下依次运行 `npm ci`、`npm run build`、`npm run lab`。
B 打开实验库，X 调整实验，I 查看帮助。根包提供[动态曲面、宿主时钟、局部规划和 V2Wpro 接口](docs/RIGID.md)。
保留静态入口和旧构建器。从 [v0.7.0](https://github.com/styayur/Jielliuq/releases/tag/v0.7.0) 下载后运行 `npm install ./jielliuq-0.7.0.tgz`。在集成版 Skimmer 中使用 `?motion=kinematogenesis&region=migration` 进入迁移平台。默认世界保持原求解器，历史记录按对应版本重放。

用于静态三角网格的 120 Hz 贴面飞行内核。在 Node.js 中推进模拟，或在浏览器中导入 GLB、调整参数并试飞。

[直接飞行](https://styayur.github.io/Jielliuq/) · [在线构建器](https://styayur.github.io/Jielliuq/?view=builder) · [开发指南](docs/START.md) · [Agent 实验](https://styayur.github.io/Jielliuq/?view=agent) · [English](README.md)

构建器可导入静态 GLB，调整机体参数，试飞后导出配置或带模型的完整 Vite 工程。飞行中按 I 打开诊断。也可试玩采用宿主原有输入与镜头的 [Skimmer 拱廊](https://styayur.github.io/Jielliuq/skimmer/?course=gallery) 或 [螺旋曲面](https://styayur.github.io/Jielliuq/skimmer/?course=helix)。

## 在本地启动

使用 Node.js 24.24、npm 11 和 Python 3。在仓库根目录运行以下命令。

```sh
npm ci
npm run build
npm test
npm run agent
npm run lab
```

执行 `npm run build:lab` 在 modelscope-upload 生成静态 Lab。独立项目可下载[归档](https://github.com/styayur/Jielliuq/releases/tag/v0.6.0)后运行 `npm install ./jielliuq-0.6.0.tgz`。Skimmer 常规版保留原准入。独立试验版在原始 S 曲线失去支撑后、第二次 LB 前已恢复自由飞行。

## 流式静态世界 · 0.6.0 Morphogenesis

发行包、导出 VERSION 和回放版本统一为 0.6.0。使用[独立生成的记录](acceptance/stable)。RC.1 与 [RC.2 文档重打包](acceptance/morphogenesis-rc2) 的旧回放应由原归档验证，不能直接改写版本。

新 API `advanceStreamMotion` 供能同步提供分块碰撞的宿主使用。它要求 120 Hz、3.2 米机体半径、右手 Y 向上米制坐标。宿主负责时钟、装载、覆盖判断、护盾和碰撞后果。可从包根导入 `STREAM_MOTION` 查询参数。

```js
import { advanceStreamMotion } from 'jielliuq'
const step = advanceStreamMotion(flight, glide, input, { world, settings, worldUp, bodyRadius: 3.2 })
if (step.status === 'uncovered') return waitForTiles()
return resolveContact(step.candidate, step.clear)
```

提供 queryNearest、queryGlide、queryGlideAhead、isGlideVolumeCovered 与 glideChordClear。缺覆盖须原样重试当前输入。每次替换几何时更换 geometryId，同一连续面跨区块保留 logicalSurfaceId。clear 为保守弦检测，宿主须继续执行实体碰撞。动态几何不在此接口的验证范围。有限世界仍按资源与内核身份独立校验。

| 生产端 | 运动 | 宿主 | 范围 |
| --- | --- | --- | --- |
| v2w-stream 0.7.0-rc.7 | jielliuq 0.6.0 | Skimmer 0.17.0 独立试验版 | 天穹群岛、丝域、光脉地窟 |
| v2w-stream 0.7.0-rc.1 | jielliuq 0.6.0-rc.1 | Skimmer 0.14.0-rc.1 | 天穹群岛、丝域、光脉地窟 |
| V2Wpro 0.7.0-alpha.1 | jielliuq 0.6.0-alpha.1 | Skimmer 0.14.0-alpha.1 及后续兼容版 | 既有两套固定资源 |


[发行验证](acceptance/stable) · [有限世界验证](docs/COLORFUL-WORLDS.md) · [正式发行](https://github.com/styayur/Jielliuq/releases/latest)

[API、配置与回放](docs/API.md) · [DGX Spark 单机部署](deployment/dgx-spark/README.md) · [Skimmer 接入](integration/README.md) · [验收范围与豁免](acceptance/stable/RELEASE.md) · [来源与许可](CREDITS.md) · [AGPL-3.0-only](LICENSE)
