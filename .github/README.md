# Jielliuq 界流

Simulate flight along a surface at 120 Hz. [Fly in the browser](https://styayur.github.io/Jielliuq/) or [import a GLB](https://styayur.github.io/Jielliuq/?view=builder). Tune the aircraft, fly a test route and export the settings or a Vite project. Press **I** in flight for diagnostics.

界流以 120 Hz 模拟贴面飞行。可以[直接试飞](https://styayur.github.io/Jielliuq/)，也可以[导入静态 GLB](https://styayur.github.io/Jielliuq/?view=builder)，调整机体参数，试飞后导出配置或 Vite 工程。飞行时按 **I** 查看诊断。

## SDK 0.12.0

[Try Dynamis](https://styayur.github.io/Jielliuq/?experiment=14&lang=en).
Ride a deforming bridge and compare adaptive controls at split gates and
a visibility boundary. [Moving surfaces](../docs/GEOMETRY.md) · [Planning](../docs/ADAPTIVE.md)

[体验 Dynamis](https://styayur.github.io/Jielliuq/?experiment=14&lang=zh)。
穿越形变桥面，对照回正双门和视野边界下的规划结果。
[动态曲面](../docs/GEOMETRY.md) · [自适应规划](../docs/ADAPTIVE.md)

## SDK 0.11.0

[Geodesia](https://styayur.github.io/Jielliuq/?experiment=13&lang=en) tracks a 450 m ridge at 120 Hz. Switch Preview and Fixed to compare load, or open **I → Geodesic experiment** for the heat solver. Run `node examples/geometric/ridge.mjs` after building. [SDK guide](../docs/START.md) · [Limits](../docs/GEOMETRY.md)

[越岭飞行](https://styayur.github.io/Jielliuq/?experiment=13&lang=zh)提供前瞻和恒速对照，按 **I → 测地线实验** 复验热法。构建后运行 `node examples/geometric/ridge.mjs`。[SDK 指南](../docs/START.md) · [运动边界](../docs/GEOMETRY.md)

## SDK 0.10.0

Download `jielliuq-0.10.0.tgz` from [v0.10.0](https://github.com/styayur/Jielliuq/releases/tag/v0.10.0). Put it in your project root and run `npm install ./jielliuq-0.10.0.tgz`. Surface queries and bounded prediction are experimental. Check the [geometry and replay limits](../docs/GEOMETRY.md) before integrating them.

从 [v0.10.0](https://github.com/styayur/Jielliuq/releases/tag/v0.10.0) 下载 `jielliuq-0.10.0.tgz`，放到项目根目录，运行 `npm install ./jielliuq-0.10.0.tgz`。曲面查询和有限时域预测仍属实验功能，请先查看[几何与回放限制](../docs/GEOMETRY.md)。

## Run the Lab

From the repository root, use Node.js 24.24, npm 11 and Python 3. The example follows a moving obstacle. The last command starts the browser lab.

在仓库根目录使用 Node.js 24.24、npm 11 和 Python 3。构建后运行移动障碍物示例，最后一条命令启动浏览器实验场。

```sh
npm ci
npm run build
node examples/geometric/node.mjs
npm run lab
```

[Integration guide · 开发指南](../docs/START.md) · [Agent lab · 智能体实验](https://styayur.github.io/Jielliuq/?view=agent) · [Credits](../CREDITS.md) · [License](../LICENSE)

## Archived recordings · 历史录像

For a new integration, start with [SDK 0.12.0](#sdk-0120). The older install commands in the packaged guides belong to the versions below. Check the engine version in the recording before choosing a download.

新项目请从 [SDK 0.12.0](#sdk-0120) 开始。包内指南还保留了下列旧版的安装命令。回放前请先核对录像中的引擎版本，再下载对应的包。

## Kinematogenesis 0.7.0

Replay old recordings with the original engine, world and configuration. Keep the [0.7 moving-surface instructions](../README.md#kinematogenesis-070) with the [0.7.0 package](https://github.com/styayur/Jielliuq/releases/tag/v0.7.0).

旧录像需保留原引擎、世界和配置。[运动创生 0.7.0 的接入说明](../README.zh-CN.md#运动创生-070)请配合 [0.7.0 发行包](https://github.com/styayur/Jielliuq/releases/tag/v0.7.0) 使用。

## Streamed static worlds · 0.6.0 Morphogenesis

[0.6.0 release · 发行包](https://github.com/styayur/Jielliuq/releases/tag/v0.6.0)

Use the original RC archive for a recording made with a release candidate. Keep its version identifier intact.

候选版录制的录像请用当时的候选版归档回放，保留原版本号。

[Legacy host contract and replay notes](../README.md#streamed-static-worlds--060-morphogenesis) · [流式静态世界与回放](../README.zh-CN.md#流式静态世界--060-morphogenesis) · [Release history · 发行记录](../CHANGELOG.md)
