# Genesis 0.1.0 · 验收记录

冻结 Skimmer `2636dca`、V2Wpro `241bd0e`。运行环境为 Windows x64、Node 26.7.0、Chrome 158.0.8127.37，浏览器功能测试使用软件 WebGL。高层脚本覆盖一个有限静态世界中的单个运动体。实验支持面见 [基线](baseline.json)。

| 场景 | 本次结果 | 证据 |
|---|---|---|
| T01 时间 | 无界面推进 10000 tick，逐步检查有限数值。原断言比较 20、60、144 FPS，暂停保留物理时间 | tests/unit/runtime.test.ts、[原版与移植版测试明细](upstream-tests.json) |
| T02 平墙 | 原有速度、角度、距离和加速度矩阵通过。独立平面解析距离核对中心距离和扣除 3.2 m 后的净空。过晚的迎面路径在首个可能碰撞段前停止 | 运行库测试与原 surfaceTrajectory |
| T03 曲面 | 继承 helix、gallery、圆柱和速度/控制配置样例；包支持在固定拱廊的捕获、跟随和受测位置主动释放 | [Lab 浏览器记录](lab.json)、原 surfacePatchGraph |
| T04 转移 | 原有限墙顶、共面或折面接缝、间隙、凹角与支撑丢失的预定结果通过。重复逻辑 ID 的新网格会触发释放 | [原断言](upstream-tests.json) |
| T05 薄墙 | 0.12 m 平墙、116 m/s 初始速度，包围整个运动段的保守球拒绝危险步。包含端点都远离薄墙的跨墙段 | tests/unit/runtime.test.ts |
| T06 输入 | 非法数值、未知字段、过期时步/世界、重复 ID 冲突在修改前拒绝。覆盖中断记录实际步数，恢复使用新 ID | tests/unit/runtime.test.ts |
| T07 回放 | 同运行时三次完整重放；带活动多项式轨迹的 JSON 快照恢复后续跑，重试回执一致。篡改第三步能定位 tick 3，导入失败保持原状态 | tests/unit/runtime.test.ts |
| T08 已知失败 | seed 661077278 原 GLB 和动作重跑。2.300 s 仍是 RECOVERY，2.367 s 采到 FLIGHT。两版 53 个样本的完整 trace 和 metrics 精确相等 | [冻结版](issue-96-baseline.json) · [接入版](issue-96-package.json) |
| T09 下游 | Skimmer 的真实 GLB 导入、键盘和固定步消费包。拱廊 115 个采样点、速度、相位和净空逐项相等，连续贴面 172.87 m，0 次护盾碰撞。两版均完成主动脱离 | [原版](gallery-baseline.json) · [接入版](gallery-package.json) · [实机界面](skimmer-gallery.png) |

性能实验先额外逐 tick 核对 2880 个状态，再预热 4 对，交替顺序测 15 对，每轮 12 条路线、2880 步。包含运动和空间查询，排除加载、渲染、上层命令记录。原版和包的运动步 p95 中位数为 12.6 µs 和 12.0 µs，变化 −4.76%，门槛 +10%。绝对数值只代表这次设备和场景。干净检出统一了归档文本换行，重新打包前后 dist/ 全部编译文件逐字节相同。[CPU 型号、原始样本与方法](performance.json)

## 发现及限制

- 接口开发时曾将几何身份简化成表面名，导致原套件的网格换代断言失败。现已恢复几何独立身份，静态适配器为封存几何设置可重建身份。最终原版和抽取版分别通过相同的 59 项。新增回归 0 项。
- 拱廊脱离依赖位置。在 tick 156 发出 release，实验场会在 tick 181 检出前方潜在碰撞并暂停于 DETACHING。该位置的任意主动脱离不在成功保证内。[完整早退输入](gallery-early-release.json) 可直接载入 Lab。执行 `node verification/gallery-release.mjs` 可重建该记录。原可通过输入在 tick 330 请求脱离。基线对照的游戏场景使用宿主原有护盾逻辑。
- 最终归档的游戏浏览器复验第一次在起飞前遇到 Playwright 时钟设置错误（pauseAt 的目标时间已过）。单独重跑原命令通过，未改测试时钟和断言。
- #96 保留原释放门槛。历史 34 路线中 33 条通过属于上游记录。本轮浏览器原版/接入版对照为上述两个受影响资产，另有 59 项继承断言。未重跑其余历史浏览器矩阵、长飞、Tauri、硬件 GPU、跨浏览器位级比较、流送、动态资产和任意复杂凹角。
- 同运行时重放保留每 tick 输出和完整输入。长实验的记录与快照恢复开销随长度增加。只对选定静态三角层及刚性/正均匀缩放保证查询。脚本 Agent 在本地运行；真实模型、视频、报名与 DGX 部署仍待办。

## 重跑

在独立目录检出 [v0.1.0](https://github.com/styayur/Jielliuq/tree/v0.1.0)，从仓库根目录执行 `npm ci`、`npm run build`、`npm test`、`npm run agent` 和 `npm run build:lab`。将 `modelscope-upload` 作为本地静态站的根目录，以下示例使用端口 8080。为每次重跑另选一个新的 `output-directory`。执行 `node verification/lab.mjs http://localhost:8080 output-directory` 可在干净 Chromium 会话完成两场景、重置、单步、主动脱离、导入导出及捕获失败重放；CHROME_BIN 可指定本机 Chrome。示例截图见 [桌面](lab.png) 和 [窄屏](lab-mobile.png)。

在冻结的 Skimmer 工作树安装其锁文件，再从本仓库运行 `node verification/source-suites.mjs /path/to/skimmer output.json`。原版对照直接在 Skimmer 跑 `npx vitest run tests/unit/fixedStep.test.ts tests/unit/flightModel.test.ts tests/unit/surfaceTrajectory.test.ts tests/unit/surfacePatchGraph.test.ts`。套件保留原文件及断言，通过解析器仅更换抽取模块。

按 [下游接入](../integration/README.md) 安装补丁。在隔离工作树复制 verification/paired-motion.test.ts 至 tests/unit/，将 JIELLIUQ_BENCH_OUT 设为绝对输出 JSON 路径，然后执行 `npx vitest run tests/unit/paired-motion.test.ts`。浏览器两版均使用原 gallery 场景输入。在 V2Wpro v0.4.0 安装锁定依赖后，使用 Skimmer 的 `scripts/run-topogenesis.py third-holdout`，参数取 `--revision 2 --sealed-cases acceptance/joint-flight/topogenesis/third-holdout.json --only 661077278`，另传对应构建的 URL、提交、入口 SHA-256 和独立输出目录。该程序重新生成并核对原 GLB 字节后执行原动作。两份记录均保留原失败处置。
