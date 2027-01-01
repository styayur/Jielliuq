# Jielliuq 界流

Simulate flight along a surface at 120 Hz. [Fly in the browser](https://styayur.github.io/Jielliuq/) or [import a GLB](https://styayur.github.io/Jielliuq/?view=builder). Tune the aircraft, fly a test route and export the settings or a Vite project. In the Lab, press **Space** to play or pause. Press **I** for help or click **◎** for diagnostics.

界流以 120 Hz 模拟贴面飞行。可以[直接试飞](https://styayur.github.io/Jielliuq/)，也可以[导入静态 GLB](https://styayur.github.io/Jielliuq/?view=builder)，调整机体参数，试飞后导出配置或 Vite 工程。在实验场中，按空格键播放或暂停，按 **I** 查看帮助，点击 **◎** 查看诊断。

[Latest stable release · 最新正式版](https://github.com/styayur/Jielliuq/releases/latest) · [Integration guide · 接入指南](../docs/START.md) · [Release history · 变更记录](../CHANGELOG.md)

## SDK 0.12.0

[Cross the tidal bridge](https://styayur.github.io/Jielliuq/?experiment=14&lang=en).
Press **B** for **Split gates** or **Visibility limit**. Switch between **Adaptive**
and **Lattice** to compare plans and see why a route was refused.
[Moving surfaces](../docs/GEOMETRY.md) · [Planning](../docs/ADAPTIVE.md)

[穿越潮汐桥](https://styayur.github.io/Jielliuq/?experiment=14&lang=zh)。按 **B** 选择“回正双门”或“视野边界”，对照“自适应”和“恒加速”模式，查看规划器拒绝路线的原因。
[动态曲面](../docs/GEOMETRY.md) · [自适应规划](../docs/ADAPTIVE.md)

Download `jielliuq-0.12.0.tgz` and `SHA256SUMS.txt` from
[v0.12.0](https://github.com/styayur/Jielliuq/releases/tag/v0.12.0).
Verify the archive against the checksum list, then put it in your project
root and install it with Node.js 24.

从 [v0.12.0](https://github.com/styayur/Jielliuq/releases/tag/v0.12.0) 下载 `jielliuq-0.12.0.tgz` 和 `SHA256SUMS.txt`。核对压缩包的 SHA-256 后，将压缩包放到自己的项目根目录，使用 Node.js 24 安装。

```sh
npm install ./jielliuq-0.12.0.tgz
```

## Run the Lab · 本地试飞

From the repository root, use Node.js 24.24, npm 11 and Python 3. The bridge
example runs in the terminal. The last command starts the browser Lab.

在仓库根目录使用 Node.js 24.24、npm 11 和 Python 3。构建后先在终端运行过桥示例，再启动浏览器实验场。

```sh
npm ci
npm run build
node examples/geometric/bridge.mjs
npm run lab
```

For the moving obstacle example, run `node examples/geometric/node.mjs` after
the build. 构建后运行 `node examples/geometric/node.mjs` 可查看移动障碍物示例。

[Agent lab · 智能体实验](https://styayur.github.io/Jielliuq/?view=agent) · [Credits · 来源](../CREDITS.md) · [License · 许可](../LICENSE)

## Archived recordings · 历史录像

Check the engine version in the recording. Use the matching SDK, world and configuration. For a new project, see [SDK 0.12.0](#sdk-0120).

回放前请核对录像中的引擎版本，使用原来的 SDK、世界与配置。新项目参见 [SDK 0.12.0](#sdk-0120)。

### SDK 0.11.0

[0.11.0 SDK](https://github.com/styayur/Jielliuq/releases/tag/v0.11.0) · [Archived Lab · 历史实验场](https://styayur.github.io/Jielliuq/archive/0.11.0/)

[Geodesia](https://styayur.github.io/Jielliuq/archive/0.11.0/?experiment=13&lang=en) tracks a 450 m ridge at 120 Hz. Switch Preview and Fixed to compare load, or open **I → Geodesic experiment** for the heat solver. Run `node examples/geometric/ridge.mjs` after building. [SDK guide](https://github.com/styayur/Jielliuq/blob/v0.11.0/docs/START.md) · [Limits](https://github.com/styayur/Jielliuq/blob/v0.11.0/docs/GEOMETRY.md)

[越岭飞行](https://styayur.github.io/Jielliuq/archive/0.11.0/?experiment=13&lang=zh)提供前瞻和恒速对照，按 **I → 测地线实验** 复验热法。构建后运行 `node examples/geometric/ridge.mjs`。[SDK 指南](https://github.com/styayur/Jielliuq/blob/v0.11.0/docs/START.md) · [运动边界](https://github.com/styayur/Jielliuq/blob/v0.11.0/docs/GEOMETRY.md)

### SDK 0.10.0

[Archived Lab · 历史实验场](https://styayur.github.io/Jielliuq/archive/0.10.0/)

Download `jielliuq-0.10.0.tgz` from [v0.10.0](https://github.com/styayur/Jielliuq/releases/tag/v0.10.0). Put it in your project root and run `npm install ./jielliuq-0.10.0.tgz`. Surface queries and bounded prediction are experimental. Check the [geometry and replay limits](https://github.com/styayur/Jielliuq/blob/v0.10.0/docs/GEOMETRY.md) before integrating them.

从 [v0.10.0](https://github.com/styayur/Jielliuq/releases/tag/v0.10.0) 下载 `jielliuq-0.10.0.tgz`，放到项目根目录，运行 `npm install ./jielliuq-0.10.0.tgz`。曲面查询和有限时域预测仍属实验功能，请先查看[几何与回放限制](https://github.com/styayur/Jielliuq/blob/v0.10.0/docs/GEOMETRY.md)。

### Kinematogenesis 0.7.0

[Archived Lab · 历史实验场](https://styayur.github.io/Jielliuq/archive/0.7.0/)

Replay old recordings with the original engine, world and configuration. Keep the [0.7 moving-surface instructions](../README.md#kinematogenesis-070) with the [0.7.0 package](https://github.com/styayur/Jielliuq/releases/tag/v0.7.0).

旧录像需保留原引擎、世界和配置。[运动创生 0.7.0 的接入说明](../README.zh-CN.md#运动创生-070)请配合 [0.7.0 发行包](https://github.com/styayur/Jielliuq/releases/tag/v0.7.0) 使用。

### Streamed static worlds · 0.6.0 Morphogenesis

[0.6.0 release · 发行包](https://github.com/styayur/Jielliuq/releases/tag/v0.6.0)

Use the original RC archive for a recording made with a release candidate. Keep its version identifier intact.

候选版录制的录像请用当时的候选版归档回放，保留原版本号。

[Legacy host contract and replay notes](../README.md#streamed-static-worlds--060-morphogenesis) · [流式静态世界与回放](../README.zh-CN.md#流式静态世界--060-morphogenesis) · [Release history · 发行记录](../CHANGELOG.md)
