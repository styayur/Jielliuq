# Geometry and motion · Dynamis 0.12.0

The host owns a right-handed world in metres, seconds and radians. The example uses +Y up, −Z ahead. Commands start at tick zero, 120 ticks per second. Gravity is a world vector with no assumed up axis. A face normal follows triangle winding. An exterior, collision-free spawn and complete spatial coverage are required.

## Dynamis moving surfaces

`createMotionAtlas(patches,motion)` takes oriented indexed patches. IDs
are unique. A vertex shares a seam only when its explicit label, rest
position and displacement agree. Indices in the returned atlas follow
patch order with duplicate seam vertices removed. Faces keep input order.
Recompile with a fresh revision after editing or retiring a patch. An
unmatched edge ends the trace. Supply coverage separately to distinguish
an unloaded tile from a physical boundary.

For t = tick/120, the world position of rest point r is

    o₀ + v₀ t + a t²/2 + Q(t) (r + d(r) sin(ωt + φ)).

`origin` is the pivot, `linear` and `acceleration` describe its translation,
`orientation` is an initial unit quaternion (xyzw), and `angular` is a
constant world rotation vector in radians/s. Vertex `offsets` interpolate
linearly on each face. The shared `frequency` uses radians/s and `phase`
uses radians. Translation, spin and displacement default to zero. The
oriented projected double area is quadratic in sine amplitude. The compiler
checks the entire interval [−1,1] including interior extrema for foldover.
This test can reject a valid configuration. Nonlocal self-intersection
and topological changes need separate handling.

`locate(centre,range,tick)` returns a nearby contact in world and rest
coordinates or null on a miss or distinct equidistant contacts. Coincident
edge witnesses use the lesser face index. A contact supplies no evidence
of an exterior spawn. `vertices(tick)` and `indices` drive the renderer.
Use the rest-space `face`, `local` point and tangent `forward`, a tick,
the desired `speed` along the deformed surface and centre `clearance` to
initialize a cursor.

```js
const proposal = atlas.step(cursor, { turnRate: 0.12 }, bodyRadius, host)
if (proposal.reason === 'CLEAR') {
  cursor = proposal.state
  const { position, velocity, inertial } = atlas.sample(cursor)
}
```

`advance` predicts one step without a clearance witness. It advects the
material point into the midpoint metric, transports the tangent with the
normal, applies half the commanded turn and walks the physical arc length
across hinges. The second half-turn and endpoint metric finish the step.
At a vertex, open edge, crease or crossing limit, it returns no next state.
The method approximates continuous motion on a time-dependent metric.

A face-normal offset jumps at a crease. Instead, interpolate oriented vertex
area vectors, then normalize to obtain a shared `liftNormal`. `normal`
retains the geometric face normal. A singular or overturned lift is rejected.
The offset point is continuous at shared edges, though its velocity can
change there. Actual clearance is checked independently.

`sample` differentiates the normalized lift in time and material coordinates.
`surfaceVelocity` follows the material contact. `carrierVelocity` follows its
offset at fixed material coordinates. `relativeVelocity` includes movement
along the varying offset field. `inertial` is the world acceleration at
constant local coordinate rates. It includes pivot acceleration, centripetal
acceleration, deformation, and the two mixed derivatives (`coriolis`).
It excludes commanded changes of coordinate rates. See the executable
`examples/geometric/bridge.mjs`.

### Time-dependent sweep

The atlas represents only its own two-sided shell. A persistent material
BVH spans all phases. In the rotating chart, let q(t) be the centre chord.
On a time interval of width h, a bound C on |q″| controls its departure
from the chord. For each triangle split off its mean displacement d and
let D be the largest residual vertex offset. Shift the common motion into
the centre trajectory. Freeze the remaining deformation at the midpoint.
The combined error in metres, before a numerical margin, is bounded by

    (C + |d|ω²) h²/8 + D min(2, |ω|h/2).

The second term follows from barycentric convexity. It vanishes on a
rigid lift. A miss with the expanded sphere clears the interval. A contact
with the reduced sphere witnesses a hit. Ambiguous spans subdivide up to
ten levels and 32,768 triangle intervals per query. Exhaustion returns
UNKNOWN. Floating-point arithmetic uses a numerical margin. This is not
a formal interval-arithmetic proof.

`step` checks the actual world chord against the atlas, then a host-supplied
`MotionGeometry` covering other solids, uncertainty and missing tiles.
Any missing witness or revision change refuses motion. The host owns the
clock and commits only a returned state. For wider searches see
[adaptive control](ADAPTIVE.md). The approach draws on work on
[nonlinear CCD in IPC Toolkit](https://github.com/ipc-sim/ipc-toolkit/blob/main/src/ipc/ccd/nonlinear_ccd.cpp)
and [Tight Inclusion](https://github.com/Continuous-Collision-Detection/Tight-Inclusion).
This implementation derives its own harmonic bound and uses the existing
sphere-triangle sweep. No upstream CCD code is bundled.

### 动态曲面与扫掠

`createMotionAtlas` 按显式接缝标识、原始顶点坐标和形变位移合并区块。
同一图集共享旋转中心、平移、恒定角速度和一个正弦形变频率。各顶点振幅可不同。
时间步为 1/120 秒，长度单位米，角度单位弧度。重建后更换 revision。
编译器检查整个振幅区间内的局部翻转。跨面自交、拓扑变化及任意骨骼形变
不在保证范围。

`locate` 在静止材料坐标中返回接触点。游标使用初始几何坐标与切向。
`advance` 将游标带入中点时刻的曲面度量，按物理弧长跨边运输方向，
再回到材料坐标，结果仅供预测。插值面积法线并归一化得到连续偏移方向，
避免面法线跳变直接造成球心位置跳变。折边处速度仍可能变化。
`sample` 输出表面、随动中心和相对速度，以及固定材料坐标速率下的
惯性加速度。指令本身造成的加速度另算。

`sweep` 用所有形变相位的包围盒过滤三角形，分离共同升降和剩余形变，
分别用二阶弦误差与一阶位移界计算半径裕量。扩大半径仍未接触才能判定清空，
缩小半径仍接触才能确认碰撞，其余情况分段复查。预算耗尽保留 UNKNOWN。
`step` 还需要宿主复查其他障碍和覆盖范围。图集只含双面壳，
不能自行证明出生点在实体外。面积法线插值无法消除全部几何冲击。

## Surface queries

Build an indexed oriented mesh once with `createIntrinsicMesh`. Endpoints with different indices remain distinct, even at the same position. Three faces sharing an edge, two equally oriented neighbours and near-zero area raise errors. The trace unfolds each crossed hinge by the signed dihedral angle. Its distance is piecewise linear on that mesh. A vertex, boundary, excessive bend or crossing budget stops it with the partial length and a reason. No teleport across cracks. Global shortest paths are outside this construction.

The local frame is (tangent, normal × tangent, normal). The symmetric tangent-plane tensor adds −θL/(2A) times the outer product of each inward conormal. Its eigenvalues estimate principal curvature in inverse metres. Normal curvature k along the forward direction gives a suggested speed √(a/|k|) for a positive normal acceleration budget. A flat estimate returns null. Boundary triangles lack neighbouring information. Avoid treating the estimate as a clearance guarantee.

`distanceTo` runs offline Dijkstra on mesh edges. It supplies an upper bound and a next edge for connected vertices. The separate scalar heat experiment uses cotangent stiffness and lumped mass. Small diffusion times lost the far-field gradient on the fine cylinder. See [the initial experiment](../acceptance/geometric/heat-initial.json) and [the time sweep](../acceptance/geometric/heat.json). No global solves run inside a flight step.

## Geodesia route planning

`traceRoute` accepts the arguments of `trace` and returns the visited positions
and hinge bisector normals as `samples`. Check `reason` before planning. A partial
trace ends at the observed limit. `curvatureRings(face, direction, rings, maxBend)`
transports a basis along a breadth-first tree, adds integrated hinge tensors and
divides by visited area. Each entry reports principal curvatures, forward normal
curvature, twist and whether a boundary or excluded crease cut its support.
At most eight rings are admitted. On curved meshes transport depends on the
chosen tree. This is a local estimate.

```js
import { planSurfaceRoute } from 'jielliuq'

const plan = planSurfaceRoute(samples, {
  cruiseSpeed: 31, maxNormalAcceleration: 18,
  acceleration: 5, braking: 9, jerk: 80, snap: 800,
  maxAngularSpeed: 2, maxNormalJerk: 140
})
const first = plan.at(0)
const next = plan.advance(0, first, 1/120)
```

Use 2–8192 finite, distinct consecutive `{position,normal?}` knots. Plan on
the intended **centre path**. A contact path needs a standoff and a fresh
collision check. Distances use chord lengths. At three scales (1, 2 and 4
intervals either side) we take the largest circumcircle curvature
2 sin(θ) / |p₊ − p₋|. Projection onto the local normal gives the signed
component. Without normals, the first frame uses Y or Z, then parallel
transport by minimal tangent rotation. Supplied normals constrain roll.
Interpolate the full frame by shortest quaternion arcs, limiting speed on
each segment by its angular travel. Exact reversals and degenerate frames
are refused.

For piecewise linear curvature κ(s), constrain v²κ and the scalar load
rate using 2v A κ + v³ |dκ/ds| with A the larger of the acceleration and
braking magnitudes. The remaining cap is shared across each segment.
A backward then forward pass limits the slope of v² to twice the available
deceleration or acceleration. Specify `endSpeed:0` for a stop.

### Smoothing and the speed reserve

A causal low-pass filter can enter a bend too fast. The offline construction
uses two centred box averages of width h in time, where
h = max((A₊ + A₋)/J, √(2(A₊ + A₋)/S)). Here A₊, A₋ are positive tangential
limits, J bounds jerk and S bounds snap. Extend the original position at
constant endpoint speeds. Convolution preserves the acceleration interval.
A first difference of averaged acceleration divided by h bounds jerk by
(A₊ + A₋)/h. The second difference bounds snap by 2(A₊ + A₋)/h² almost
everywhere. Each acceleration jump contributes a compact transition formed
from truncated fourth powers. The SDK evaluates only nearby jumps.

Every raw position contributing at time t lies within Vh of the smoothed
position for cruise bound V. Indeed the original path coordinate is
monotone and V-Lipschitz. Its value at either end of the support differs
from its weighted mean by at most the mean time separation h times V.
We therefore take the minimum spatial cap over this entire margin **before**
propagating speed bounds. The deque includes complete incident segments.
This engineering combination trades time for margin. Sparse knots can be
especially conservative. The construction carries no claim of global
optimality or first publication.

`atTime(seconds)` and `at(metres)` clamp to the route. `advance` compares the
incoming pace with the reference and returns `OFF_PROFILE` without advancing
if it differs. A live pilot may instead use `at(distance).speed` as guidance.
Both the curvature and angular limits apply to the sampled design and
interpolated frame. Tangential jerk and snap are scalar bounds. A polyline
corner can have an impulse in Cartesian space. Neither the envelope nor a
smoothed attitude verifies physical clearance.

`planSurfaceTransfer(start,end,limits)` fits a seventh-degree Bézier in
world space to position, velocity and optional acceleration and jerk (zero
by default) at both ends. Duration is in seconds. The derivative control
hulls must fit `maxAcceleration`, `maxJerk` and `maxSnap`, with at most eight
midpoint subdivisions. Null means unresolved or infeasible. Supply true
endpoint derivatives for C³ joins. The Lab joins on flat sections and sweeps
the actual 120 Hz chords. Its fixed comparison deliberately ignores the
design speed cap. Rail paint and distant scenery are visual.

### Heat distance

`estimateHeatDistances(vertices,indices,source,{diffusion:1})` is an offline
single-source estimate for one connected oriented patch. On the lumped-mass
finite element system (M + tL)u = e, t is the diffusion factor times squared
mean triangle-side length. A small global residual can leave zero values far
away. We additionally check each true residual against the sum of absolute
row contributions, then subtract a common value and normalize on each face
before reconstructing the gradient. A source-pinned Poisson solve integrates
the unit field with natural boundaries. See `heatRowError` and `iterations`.
Missing signal, nonpositive heat, ambiguous gradients, disconnected input
and exhausted budgets stop the solve. Use the graph for an upper bound.
Boundary bias, obtuse elements, cut loci and extreme scale remain limitations.

## Geodesia 使用边界

`traceRoute` 提供跨面折线和法线。先检查停止原因，再沿机体中心路径调用
`planSurfaceRoute`。中心路径需另设贴面距离，逐段检查覆盖和扫掠体。
`curvatureRings` 用逐边运输和面积加权计算多圈主曲率，遇到边界或排除的折痕会标记
`cut`。树路径影响曲面上的运输结果。

前瞻取三个尺度的外接圆曲率，并按曲率变化率、姿态转角及法向负载限速。
沿程先向两侧扩展限速范围，再双向传播速度平方的斜率约束。两个居中时间窗
平滑加速度，扩展距离 Vh 覆盖窗口内全部贡献。加加速度和四阶导数约束针对
切向标量。折线拐点仍可能有瞬时冲击。实际速度偏离参考时 `advance` 返回
`OFF_PROFILE`，宿主可把 `at(distance).speed` 当作建议。
`planSurfaceTransfer` 按给定位置、速度、加速度和加加速度拟合七次曲线，
导数控制多边形无法确认满足上限时返回 null。

`estimateHeatDistances` 在全局残差之外复核每行的相对误差，按三角面重标定梯度。
仅离线处理单源连通域。非正热量、退化梯度、预算耗尽都会拒绝求解。
热法提供近似值，边图保留上界。两者都不能代替碰撞验证。

## Prediction, coverage and replay

Implement `MotionGeometry` with a monotonic or content-specific revision. Distance is unsigned and truncated to range. Return null where a probe lacks coverage. A sweep must include the complete swept sphere and reject missing tiles, ambiguous solids and unknown starting interiors. `rigidGeometry` delegates this knowledge to the coverage callback. Recreate the driver on coverage changes and include the coverage policy in the revision. A missing triangle in an open soup provides no evidence about an interior.

The sparse predictor keys on revision, tick and rounded cell. At distance r from a cell centre sample d, the lower bound is max(0,d−r). The upper bound d+r is absent at truncation. Sign stays UNKNOWN. Samples only rank up to 32 candidate constant accelerations over at most one second. Each remaining path is swept one chord at a time. The controller can miss a feasible manoeuvre outside its finite set. HIT describes rejected candidates only.

`createMotionDriver` accepts a versioned, deterministic, stateless controller and integrator. It independently checks each proposed executed chord against geometry. A refusal consumes no tick. Use the same code, geometry revision, configuration, policy identity and initial state to restore a replay. Restore recomputes each accepted step and rejects a divergent trace before committing. IEEE numbers and exact state comparison expose environment differences. No cross-architecture bitwise guarantee.

## 运行边界

距离单位为米，右手坐标，示例采用 +Y 向上、−Z 向前，每秒 120 步。曲面追踪沿有向公共边展开，在顶点、边界、过大折角或步数上限处停止。图距离是连通顶点间的上界。曲率限速用于建议，边界缺少相邻信息。热方法仅用于离线实验。

宿主须确认出生点位于外部，并为整条扫掠体声明覆盖。缺块、开放表面的未知内外侧都应返回 UNKNOWN。稀疏无符号距离仅用于排序。碰撞由逐段球体扫掠决定，有限候选集可能遗漏可行路径。策略和积分器须可重算，拒绝的步骤不推进时钟。状态、版本或配置不符时回放中止。

## Research references

The [Geometry Central solver](https://github.com/nmwsharp/geometry-central/blob/master/src/surface/heat_method_distance.cpp)
and [libigl heat geodesics](https://github.com/libigl/libigl/blob/main/include/igl/heat_geodesics.cpp)
illustrate factorized systems and distinct boundary choices. [Ruckig](https://github.com/pantor/ruckig)
addresses jerk-limited state transitions. Geodesia uses the project's own
iterative solver and implements a separate finite-route time law. No third-party
solver, models or data are distributed with these changes.


[Geometry Central](https://geometry-central.net/surface/algorithms/geodesic_paths/) describes surface tracing. The [heat](https://www.cs.cmu.edu/~kmcrane/Projects/HeatMethod/) and [vector heat](https://www.cs.cmu.edu/~kmcrane/Projects/VectorHeatMethod/) constructions motivated offline comparisons. The hinge transport here is local. It does not implement vector heat. [nvblox](https://github.com/nvidia-isaac/nvblox) motivates sparse samples. [Jolt](https://github.com/jrouwe/JoltPhysics), [Rapier](https://github.com/dimforge/rapier) and [MPPI-Generic](https://acdslab.github.io/mppi-generic-website/) informed the separation of exact sweeps from control. The fixed lattice keeps ordering deterministic without GPU rollouts or a native runtime.
