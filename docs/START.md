## Dynamis · 0.12.0

Run `npm ci`, `npm run build`, `node examples/geometric/bridge.mjs` and
`npm run lab` with Node 24.24, npm 11 and Python 3. Select **Dynamis** to
ride a rotating, flexing bridge. Use **B** for **Split gates** and
**Visibility limit**. Switch between Adaptive and Lattice to see the
verified plan or the reason for refusal. Read the [atlas and collision
limits](GEOMETRY.md) and [adaptive search guide](ADAPTIVE.md).

使用 Node 24.24、npm 11 和 Python 3，依次执行上述命令。选择 **Dynamis**
穿越旋转、形变的三段桥面。按 **B** 进入回正双门或视野边界，
切换自适应与恒加速度模式。参见[曲面与碰撞](GEOMETRY.md)及
[自适应规划](ADAPTIVE.md)。

For the [0.12.0 source](https://github.com/styayur/Jielliuq/tree/v0.12.0),
run `npm pack` after `npm run build`. Copy the resulting `jielliuq-0.12.0.tgz`
to your project and run `npm install ./jielliuq-0.12.0.tgz`. For a published SDK,
choose the matching archive from the [latest stable release](https://github.com/styayur/Jielliuq/releases/latest).
Replay older recordings on their original SDK.

使用 [0.12.0 源码](https://github.com/styayur/Jielliuq/tree/v0.12.0)时，构建完成后运行
`npm pack`。将生成的 `jielliuq-0.12.0.tgz` 复制到自己的项目目录，再运行
`npm install ./jielliuq-0.12.0.tgz`。如需已发布的 SDK，请从[最新正式版](https://github.com/styayur/Jielliuq/releases/latest)下载对应版本的压缩包。
历史录像和世界身份继续搭配录制时的 SDK。

## Geodesia · 0.11.0

Use Node 24.24, npm 11 and Python 3. Run `npm ci`, `npm run build` and
`node examples/geometric/ridge.mjs`. Start the Lab with `npm run lab` and choose
**Geodesia**. Play once in Preview, then press **Preview** to restart at fixed
speed. The line plots the speed plan against distance. Use **◎** for the actual
speed and prediction. Open **I → Geodesic experiment** to solve the cylinder
example in a worker. See [Geometry](GEOMETRY.md) for equations and limits.

在 Node 24.24、npm 11 和 Python 3 环境中运行上述命令。打开实验室，点选
**Geodesia** 后播放。曲线展示沿程建议速度。点击 **前瞻** 以恒速重置并对照，
用 **◎** 查看实际速度与预测线，**I → 测地线实验** 可在本机求解圆柱片。
[几何说明](GEOMETRY.md) 包含运动边界和公式。

Install the versioned SDK with `npm install ./jielliuq-0.11.0.tgz`. Keep the
matching SDK for archived replays. 历史回放请搭配原始运行时。
[Releases · 发行记录](https://github.com/styayur/Jielliuq/releases)

## Geometric Intelligence · 0.10.0

Run `npm ci`, `npm run build`, then `node examples/geometric/node.mjs` or
`npx vite examples/geometric`. The example uses a finite moving obstacle,
a known exterior spawn and a 120 Hz clock. See [coordinates, bounds and
replay](GEOMETRY.md). Release status and distribution hashes are published on [GitHub](https://github.com/styayur/Jielliuq/releases). Keep 0.7.0 recordings
with their original runtime.

在源码目录依次执行 `npm ci`、`npm run build`，用 `node examples/geometric/node.mjs`
或 `npx vite examples/geometric` 查看移动障碍物绕行与逐步回放。[几何约定与边界](GEOMETRY.md)
说明距离估计、覆盖条件与时间步。旧录像保留原始运行时。

## Kinematogenesis 0.7.0

Run `npm ci && npm run build && npm run lab` with Node 24. The root SDK includes
[rigid motion, host clocks, local planning and V2Wpro](https://github.com/styayur/Jielliuq/blob/v0.7.0/docs/RIGID.md).
Open the experiment library with B and the inspector with X. I opens help.
Existing static entry points and the previous builder remain available.
Install `npm install ./jielliuq-0.7.0.tgz` from [v0.7.0](https://github.com/styayur/Jielliuq/releases/tag/v0.7.0). Skimmer keeps its default solvers. Use `?motion=kinematogenesis&region=migration` in a build with Migration Deck. Replay older recordings on their original SDK.

## 运动创生 0.7.0

在 Node 24 下依次运行 `npm ci`、`npm run build`、`npm run lab`。
B 打开实验库，X 调整实验，I 查看帮助。根包提供[动态曲面、宿主时钟、局部规划和 V2Wpro 接口](https://github.com/styayur/Jielliuq/blob/v0.7.0/docs/RIGID.md)。
保留静态入口和旧构建器。从 [v0.7.0](https://github.com/styayur/Jielliuq/releases/tag/v0.7.0) 下载后运行 `npm install ./jielliuq-0.7.0.tgz`。在集成版 Skimmer 中使用 `?motion=kinematogenesis&region=migration` 进入迁移平台。默认世界保持原求解器，历史记录按对应版本重放。

# 从零开始 · Jielliuq 0.7.0

在 [飞行实验场](https://styayur.github.io/Jielliuq/) 试飞。打开构建器后可选择碰撞场景、调节兼容配置、导入本地 GLB、试飞并导出工程。资产和试飞在浏览器本地处理。下载源工程后使用 Node.js 24 或 26 和 npm，在解压目录执行工程 README 的命令。

| 起点 | 安装与运行 | 结果 |
|---|---|---|
| [Minimal](https://styayur.github.io/Jielliuq/starters/minimal.zip) | `npm ci`、`npm run typecheck`、`npm start` | 斜面世界无界面运行，严格 TS 消费和精确回放 |
| [Three.js Starter](https://styayur.github.io/Jielliuq/starters/three.zip) | 见包内 README，安装依赖后 `npm run dev` 或 `npm run build` | 可编辑浏览器示例，连接同一个真实内核 |
| [Agent Starter](https://styayur.github.io/Jielliuq/starters/agent.zip) | `npm ci`、`npm start`、`npm run replay` | 脚本演示、离线核验脚本回放；配置推理端点后可运行新实验 |

每个模板均随附发行内核和许可。自己的项目可用 `npm install ./jielliuq-0.7.0.tgz`。应用直接使用 Three 时声明 three@0.187.0；仅读取数值观测和命令的代码可使用主入口。构建器导出的配置包含初态及用于试飞的几何选择，请连同 GLB 和源码一起保存。

## 流送静态世界

宿主在 120 Hz 固定步中调用 `advanceStreamMotion`。结果为 `uncovered` 时，等待已验证的碰撞数据就绪，用原状态和输入重试。跨块延续逻辑面 ID，更换几何时更新几何 ID。覆盖查询、最终碰撞和护盾由宿主负责。流送档使用 3.2 米球体和右手 Y 向上米制坐标。移动曲面未取得资格。

## 单一推进时钟

建好静态世界后调用 `createRuntime({world,initial,config})`。使用当前观测的 episodeId、worldEpoch 和 tick 创建命令，传入唯一 commandId、1–120 ticks 和输入。capture/release 在批次首步生效。读 observe 或 observeAgent 不消耗 tick。撞击或覆盖中断后按实际执行步数继续。变更几何时显式建立新运行。世界查询抛错会回滚该批次。

## 运动配置与回放

配置版本为 0.2。默认机体半径 3.2 m、中心贴面距离 6 m、巡航/加速 66/102 m/s，捕获/紧急加速度 260/560 m/s²。贴面距离至少为半径加 1.6 m，上限 9 m；速度与预算的完整约束由 resolveMotionConfig 统一校验。世界采用 Y 向上、机头 −Z、米与秒。静态碰撞使用完整三角网格，支持平移、旋转、正均匀缩放。导入时选择确实参与碰撞的静态网格，平面捕获可从平墙或模板的已验初态开始。

导出 replay 记录每批输入与预期结果，runReplay 按源指纹、世界、配置和全部轨迹核验。版本变更后用原标签核验旧记录。模型密钥只配置在 Node 或推理服务。纯静态站可试飞、导出和查看保存的模型结果；部署包的 Web 入口另提供同源实时实验。

[API 与配置参考](https://github.com/styayur/Jielliuq/blob/v0.7.0/docs/API.md) · [命令 Schema](https://github.com/styayur/Jielliuq/blob/v0.7.0/schema/command.json) · [DGX Spark 部署](https://github.com/styayur/Jielliuq/tree/v0.7.0/deployment/dgx-spark) · [源码与许可证](https://github.com/styayur/Jielliuq/tree/v0.7.0)
