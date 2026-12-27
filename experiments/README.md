# Geometric experiments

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
