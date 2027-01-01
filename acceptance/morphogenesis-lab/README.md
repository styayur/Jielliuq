# 实验世界的运动证据

研究分支以 1d1ed07ac254a1f5e3e18cc1a09d3ac415d1dccd 为基线。探针代码在 05343ff8a31cee23ea0ab93699bc7ff5c78ccfde。未修改 src、代理命令所有权、固定步长、发行资格表或既有轨迹。实验包在 Skimmer 中统一显示 **EXPERIMENTAL / Legacy**。本目录中的运行仅使用本地安装的 0.6.0-alpha.1，不能签发资格。

## 假设和实测

1. 三维路径满足 81 m 的历史设计半径仍可能无法接面。在 120 Hz 固定步进下，半径 3.2 m，贴面中心距 6 m。34、66、102、116 m/s 分别为最低、巡航、加速和上限速度。实测初始操纵和已建立侧倾的响应不同。精确模式下 102 m/s 单偏航的局部半径为 252.98 m，1.36 rad 侧倾时为 75.51 m，合用为 58.15 m。这里记录一个步长的局部导数。滚入、接触、俯仰和速度收敛都会改变结果。
2. 起始速度取上述四档，分别使用 precision 和 classic。每个探针在出生位请求捕获，1.2 s 时请求脱离，继续观察至 3.3 s。安全脱离需脱离前已滑行、之后回到自由飞行并通过全段净空检查。另设一个侧向偏航探针，要求滑行后实际发生 RECOVERY 再回到 FLIGHT。捕获和恢复读取逐步事件，避免漏计短暂状态。
3. 每对首尾相接的有向边另做局部转接。初始化在入口边末段，前视转向只写入控制量，使用入口末 17 段与出口首 18 段。12 tick 一次观察，要求依次滑过两个指定表面，在距出口采样终点 24 m 内仍在目标面。失败包括控制策略或观察间隔的局限。成功只覆盖该局部方向。
4. 对每个提交的 tick 检查有限姿态、实速、轨迹曲率、扫球和净空，再从同一配置重放。中点最近距离减去 3.2 m 和半弦长是整弦净空的保守下界。下界不为正且未阻断时单记待查。内核另按实际规划弦的时长加入 0.12 m 和加速度乘时长平方除以 8 的裕量。实验假设所有静态文件一次安装完毕，外部为空域，未覆盖动态或流式世界。
5. V2Wpro 在生成时读取的 STOCK_ENVELOPE 与包内公开常量逐字段匹配。两个私有交接常量由源码测试检查。四档初速并非持续匀速。结果见 [代表样本和冻结复核](results.json)，完整几何与分组统计在同分支 V2Wpro 的 lab/experiments。

## 冻结门槛仍然失败

冻结提交、源文件和截止点保留在 [baseline.json](../baseline.json)。Skimmer 16 个文件的 Git 对象全部匹配。文本按原 Windows CRLF 计算 SHA-256，GLB 与 V2Wpro 锁文件按原始字节核对。冻结宿主的四套原始测试与源码映射测试各通过 59 项。Gallery、Verdant 两条线路及 Vertical Core 的既有验证通过。

**#96** 的 GLB、输入日程和 2.300 s 截止未改。第 276 tick 时 Legacy 为 RECOVERY，发行包为 GLIDING。分别在第 279 和 307 tick 首次回到自由飞行。旧 Confluence 参考属于更早的运动实现，当前包对其 52 个非初始采样有 9 个阶段差异，位置误差最大 10.014 m。当前结果与 [Surface Flow](../../docs/SURFACE-FLOW.md) 已记载的 2.558333 s 相符。复现测试通过仅代表已知失败被复现。

**原始配对测试未通过**。第 2 tick 的俯仰存在浮点尾差，第 104 tick 已出现实质速度差。原测试在状态等值断言处停止。另用一次性诊断副本导出两条状态序列并独立测时，保留原始程序和 10% 判据。4 对预热、15 对测量，每轮 2,880 步，p95 中位数从 12.4 增至 14.2 微秒，增加 14.52%。该诊断同样超过阈值，无法替代原始配对验收。打包哈希与游戏已内置的发行包相同，本次没有引入新的内核字节。保留失败，暂缓任何正式运动升级。

## 本地复现

在独立目录检出 Jielliuq 探针提交 `05343ff8a31cee23ea0ab93699bc7ff5c78ccfde`。这份源码打包生成下面命令所用的 `jielliuq-0.6.0-alpha.1.tgz`。在 PowerShell 中先将下列变量设为绝对路径，再从该检出的根目录运行命令。

- `$V2W_FROZEN` 指向 V2Wpro 提交 `d5d1008af76b35d05ab81d88a893243ff86732a2` 的独立检出。先在其中运行 `npm ci`。
- `$V2W` 指向含 `lab/core/envelope.js` 的 V2Wpro 实验版本。`$PACKAGE_DIR` 指向待测实验世界的解包目录，根目录应含 `manifest.json` 和清单引用的资源。
- `$HOST_DIR` 指向 [baseline.json](../baseline.json) 指定的 Skimmer 临时副本。先在其中运行 `npm ci` 并执行原始四套单元测试。
- `$OUT` 指向仓库外新建的空目录。

```powershell
npm ci
npm test
npm run build
npm run agent
node verification/gallery-release.mjs
npm run verify:worlds -- "$V2W_FROZEN"
node verification/source-suites.mjs "$HOST_DIR" "$OUT/frozen-suites.json"
npm pack --silent --pack-destination "$OUT"
$J = (Get-Location).Path
New-Item -ItemType Directory "$HOST_DIR/verification"
Copy-Item verification/lab-flight.mjs,verification/lab-envelope.mjs,verification/verdant-world.mjs "$HOST_DIR/verification"
Copy-Item verification/lab-downstream.test.ts,verification/paired-motion.test.ts "$HOST_DIR/tests/unit"
Push-Location "$HOST_DIR"
npm install --no-save --package-lock=false "$OUT/jielliuq-0.6.0-alpha.1.tgz"
node verification/lab-flight.mjs "$PACKAGE_DIR" "$OUT/flight" "$V2W/lab/core/envelope.js"
$env:JIELLIUQ_96 = "$J/acceptance/confluence"
$env:JIELLIUQ_96_OUT = "$OUT/issue96.json"
npx --no-install vitest run tests/unit/lab-downstream.test.ts
$env:JIELLIUQ_BENCH_OUT = "$OUT/paired.json"
npx --no-install vitest run tests/unit/paired-motion.test.ts
Pop-Location
```

临时诊断可在 HOST_DIR 中另复制一份 paired-motion.test.ts，只将状态等值断言行改为保存两次 trial 的状态，其他计时和阈值断言保持原样。单独执行此副本，输出文件与原始测试分开。实验记录中同时保留两者的失败。
