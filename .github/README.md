# Jielliuq 界流

Simulate flight along a surface at 120 Hz. [Fly in the browser](https://styayur.github.io/Jielliuq/) or [import a GLB](https://styayur.github.io/Jielliuq/?view=builder). Tune the aircraft, fly a test route and export the settings or a Vite project. Press **I** in flight for diagnostics.

界流以 120 Hz 模拟贴面飞行。可以[直接试飞](https://styayur.github.io/Jielliuq/)，也可以[导入静态 GLB](https://styayur.github.io/Jielliuq/?view=builder)，调整机体参数，试飞后导出配置或 Vite 工程。飞行时按 **I** 查看诊断。

## SDK 0.10.0

Download `jielliuq-0.10.0.tgz` from [v0.10.0](https://github.com/styayur/Jielliuq/releases/tag/v0.10.0) and run `npm install ./jielliuq-0.10.0.tgz` in that directory. Surface queries and bounded prediction are experimental. Check the [geometry and replay limits](../docs/GEOMETRY.md) before integrating them.

从[发行页](https://github.com/styayur/Jielliuq/releases/tag/v0.10.0)下载同名压缩包，在下载目录执行上面的安装命令。曲面查询和有限时域预测仍属实验功能，请先查看[几何与回放限制](../docs/GEOMETRY.md)。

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

## Kinematogenesis 0.7.0

Replay old recordings with the original engine, world and configuration. Keep the [0.7 moving-surface instructions](../README.md#kinematogenesis-070) with their matching runtime.

旧录像需保留原引擎、世界和配置。[运动创生 0.7.0 的接入说明](../README.zh-CN.md#运动创生-070)只适用于对应版本。

## Streamed static worlds · 0.6.0 Morphogenesis

[Legacy host contract and replay notes](../README.md#streamed-static-worlds--060-morphogenesis) · [流式静态世界与回放](../README.zh-CN.md#流式静态世界--060-morphogenesis) · [Release history · 发行记录](../CHANGELOG.md)
