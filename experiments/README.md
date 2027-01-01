# Geometric experiments

For a fresh run, use Node 24 and run `npm ci` and `npm run build` at the repository root. The scripts below use the SDK from that checkout. For a historical comparison, run the scripts and SDK from the same revision. Timing varies by machine.

在仓库根目录用 Node 24 依次执行 `npm ci` 和 `npm run build`。复核历史数据时，脚本与引擎应来自同一版本。耗时取决于测试环境。

## Prediction on moving surfaces

Run `node experiments/check-field.mjs` and `node experiments/moving-gate.mjs` after building, or copy the experiment files together to an external consumer of the pinned development tarball. These experiments do not change the released package or the host collision rules.

The [moving field](moving-field.mjs) belongs to one immutable rigid owner. Its sample grid moves with the owner's pose. A single cell value can therefore support later ticks. Every request still needs an active pose and host coverage. The optional sign requires a small indexed, closed, outward convex shell. The check includes oriented edge incidence, an Euler count, vertex uniqueness, positive depth to the centroid and all vertex-to-plane inequalities. This is a restricted experiment on authored convex geometry. It does not establish the interior of a general mesh. Unavailable evidence returns null. If an interval spans zero the sign remains UNKNOWN. A truncated sample has only a one-sided bound. The cell-to-query radius plus a numerical margin expands each distance bound. A signed interval for one owner cannot certify free space in the world.

[Windows Node 24 results](../acceptance/geometric/moving-field.json) use a rotating and translating 10 × 4 × 6 metre box, 0.5 m cells, 8 m range and a 4,096 entry cap. On 12,000 probes at known signed distances there were 2,057 interior, 8,630 exterior and 1,313 unresolved signs. All intervals contained the analytic value. Nine additional controls cover topology, missing coverage, lifetime, truncation, obstacles and boundary ambiguity.

|Median µs per query across eight fresh passes|Exact nearest|World grid|Owner grid|
|---|---:|---:|---:|
|Near moving owner|1.674|1.457|0.726|
|Scattered|1.755|3.802|3.162|

The nearby sequence used 125 local cells and 11,875 hits. The scattered sequence incurred 8,003 misses. Prefer direct queries for isolated probes. Timings exclude construction. Convexity checks are quadratic in the worst case. The cache holds JavaScript keys and numbers. Process memory and physical GPU performance were not measured here.

[Moving gate study](../acceptance/geometric/moving-gate.json) evaluates the packaged deterministic acceleration lattice. A 0.45 m sphere travelling at 20 m/s has 96 fixed ticks to pass a translating, rotating box. Out of 72 cases, 18 straight trajectories were clear. The solver returned 50 independently checked trajectories and declined 22 cases. No independently certified candidate was missed within this lattice. Each executed proposal is swept in the SDK. A separate oriented-box check subdivides every chord into 16 intervals and bounds the change in distance from the relative linear speed and the box corner speed. Missing coverage always refused. Single-plan p95 was 1.314 ms in this sample. An isolated plan does not measure closed-loop flight quality.

中文摘要。局部距离场只属于单个有明确边界的凸刚体。开放曲面与未加载区域不提供符号。连续贴近同一运动物体时，随动网格可以跨时刻复用，离散散点查询仍由精确几何占优。预测控制在 72 次移动障碍试验中找到 50 条经独立复核的路径，直线为 18 条，另有 22 次拒绝。有限控制集不证明不存在其他可行路径。

## Offline surface methods

Run `npm run build` before `node verification/heat.mjs`. Run `python experiments/vector_heat.py` in a separate environment with NumPy and SciPy. Neither experiment ships in the core. Both use analytic references to distinguish approximation error from motion or controller error.

The [scalar heat study](../acceptance/geometric/heat.json) uses a triangulated cylinder patch, lumped mass and piecewise linear gradients. A distant gradient loses direction at small diffusion time. Failure is recorded alongside the full parameter sweep. Edge graph paths remain useful as conservative upper bounds.

The [vector study](../acceptance/geometric/vector-heat.json) solves (M + t L)u = δ on a subdivided octahedral sphere. M is the lumped mass matrix. L uses cotangent stiffness and a unit complex phase for each edge, formed by transporting the neighbour's basis by the shortest normal rotation. The experiment uses exact normals and geodesic transport on the smooth sphere as a reference. A second solve changes every tangent basis by a random angle. The recovered 3D directions must agree. The check does not require any gauge to be globally smooth.

Time is a multiple of squared mean edge length. In the 1,026 vertex, 16× case, 787 test directions within 120 degrees of the pole had 0.017° mean angular error versus 32.698° for projecting a single ambient vector. Exclude degenerate projections from both averages. The antipode has no unique shortest path. Signal below 10⁻¹³ of the maximum is unresolved. The 147,508 sparse bytes count the matrix storage only. Reported solve times exclude assembly, include factorization and depend on this CPU.

Accurate normals, a regular domain and a single source are strong assumptions. This result does not qualify estimated normals, cut loci, moving surfaces or variable topology. For fixed-step traversal the SDK rotates locally over hinges. For the algorithmic background see the [Vector Heat Method](https://www.cs.cmu.edu/~kmcrane/Projects/VectorHeatMethod/).

球面实验采用精确法线，以解析大圆移动为真值。对跖点与过弱信号保持未知。二次求解随机旋转各个切平面基底，检查空间方向不随局部坐标选择改变。该实验与标量热方法均为离线参考，未替代实时逐边移动。

## Curvature and attitude on an extruded bend

Run `node experiments/bends.mjs` for the current comparison. The original dev.2 study used a separate Node 24 project with the matching script, Jielliuq 0.10.0-dev.2 and Three 0.187.0. The current script also imports `planSurfaceRoute`, which requires the later Geodesia API. A 120 Hz pilot traverses a flat approach, a 1.35 radian circular arc and a flat departure. Twelve strips cover three radii, two tessellations and both bend signs. The scalar heading filter only applies to this planar cross-section. Arc length along the mesh and its transported direction still control position.

The experiment exposed a rounding defect on dev.1. A 0.1201 m trace from (−0.022, 0, −0.3941) on a flat strip reached x = 0.569088 instead of 0.0981. Adding the last segment to the previous one rounded below the target. The trace projected onto another hinge. The regression test also reproduced a spurious crossing limit. The fixed implementation tests remaining length against the next edge before accumulating a step. Prior package pins and qualification records are retained under acceptance/geometric-dev1.

[Measured results](../acceptance/geometric/bends.json) compare the analytic design load v²/R against 18 m/s², with 9 m/s² braking and 5 m/s² acceleration. Fixed speed exceeded this budget on 1,484 ticks. Reacting to the current face alone gave 1,200. A backward braking envelope with 0.60 m margin left six exceedances on the coarsest 35 m bend. Reserving one maximum longitudinal mesh interval plus a 0.2 m sample gave zero in these trials. Average traversal increased from 6.55 to 7.73 s. A nine-sample window reduced peak displayed angular speed from 5.06 to 1.49 rad/s, with up to 1.19° heading error. The tests measure an analytic reference on known strips. They do not bound impulse loads at a polyhedral hinge or certify arbitrary surfaces. The global speed pass stays outside the game loop.

在同一组弯道上提前规划刹车时，固定 60 厘米间距不足以覆盖粗网格的过渡段。按最大纵向间距预留空间后，十二组对照在解析曲线上都符合设定值。代价是飞行时间增加。此实验没有更改游戏的默认飞行求解器。

## Geodesia 0.11.0

To compare the row-checked heat solver and route planner with the earlier methods, run these commands after building. Use [v0.11.0](https://github.com/styayur/Jielliuq/tree/v0.11.0) to reproduce the [recorded comparison](../acceptance/geodesia/results.json).

```sh
node experiments/bends.mjs
node verification/heat.mjs
node verification/scenarios.mjs
```

* On the 48 × 48 open cylinder at unit diffusion, the old criterion stopped
  with an unresolved gradient. The new solve took 79 heat iterations and 212
  Poisson iterations. The mean distance error was 0.0730 m. Increasing diffusion
  to 2 gives 0.0713 m but changes the problem. The row check solves the original
  case and costs additional iterations. It cannot remove boundary bias.
* The 12 extruded bends used 31 m/s, 18 m/s² bending load, 9 m/s² braking and
  5 m/s² acceleration. Both the older adaptive margin and Geodesia had zero
  excess ticks. Peak absolute second and third differences of speed divided
  by the corresponding powers of 1/120 s fell from 1080 and 129600 to 47.29
  and 257.15. Mean duration rose from 7.73 to 7.95 s. The new planner uses
  explicit 80 m/s³ jerk and 800 m/s⁴ snap limits. The old margin had no such
  constraints. Each planned distance was also traced on the indexed strip.
* Lab experiment 13 sweeps a 3.2 m sphere along the played trajectory. At
  48 m/s entry and 6 m standoff, the scripted comparison exceeded the
  30 m/s² design load for 458 glide ticks at fixed speed and zero with the
  preview. Both completed capture, glide, release and reacquisition. The
  measured load uses the estimated design curvature. This is a finite
  scripted route and does not qualify manual flight or arbitrary meshes.

圆柱片在原扩散时间下通过逐行残差检查，平均误差 0.0730 米。十二条弯道上，
旧自适应裕量和新算法都未超过参考负载，后者减少了速度差分尖峰，平均多用
约 0.22 秒。实验 13 在同一条有限航线上执行逐段扫掠。前瞻与恒速的超限步数
分别为 0 和 458，负载依据设计曲率估算，不代表任意网格上的真实冲击。

## Dynamis 0.12.0

After building [v0.12.0](https://github.com/styayur/Jielliuq/tree/v0.12.0), run the door study and the Lab scenarios. Compare the output with the [recorded results](../acceptance/dynamis/results.json).

```sh
node experiments/adaptive-gate.mjs
node verification/scenarios.mjs
```

At 20 m/s, both the nine-command
baseline and adaptive search crossed 50 of 72 moving doors. The analytic box
audit also verified 19 complete stops for the new search. Three cases still
refused. The 32-sweep prefix found a checked proposal in 68 cases. Median
and p95 work to finish were 260 and 324 sphere sweeps. Timings on the shared
Linux host include contention and exceed one 120 Hz step. Keep planning
interruptible. See the [derivation and limits](../docs/ADAPTIVE.md).

At 100 m/s a 32-command lattice hit the first wall or missed the narrow return
slit. A pulse trajectory returned to the centreline after 120 ticks. In the
coverage test it instead stopped 14.17 m before the end of known space. The
moving bridge crossed 141 hinges and both explicitly matched seams. Sphere
clearance is checked on each chord. The three authored spans have no external
obstacles. The finite-difference, moving-shell and ambiguous-contact cases
in `tests/unit/atlas.test.ts` isolate limitations that this route does not test.

在 72 组动态门测试中，两种搜索各通过 50 组。新方案另有 19 组经解析包围盒
独立复核后可完整制停，仍拒绝 3 组。完整搜索在共享主机上超过单步时间，
建议分批扫掠。实验室的三段动态桥跨越 141 条边，外部场景为空，
每步验证球体与运动壳的间距。双门场景初速度为 100 米每秒，恒加速度格点
均失败，脉冲轨迹在一秒后回正。缺少后续覆盖时，球心在边界前约 14.17 米停住。
