# Geometry and motion · development

The host owns a right-handed world in metres, seconds and radians. The example uses +Y up, −Z ahead. Commands start at tick zero, 120 ticks per second. Gravity is a world vector with no assumed up axis. A face normal follows triangle winding. An exterior, collision-free spawn and complete spatial coverage are required.

## Surface queries

Build an indexed oriented mesh once with `createIntrinsicMesh`. Endpoints with different indices remain distinct, even at the same position. Three faces sharing an edge, two equally oriented neighbours and near-zero area raise errors. The trace unfolds each crossed hinge by the signed dihedral angle. Its distance is piecewise linear on that mesh. A vertex, boundary, excessive bend or crossing budget stops it with the partial length and a reason. No teleport across cracks. Global shortest paths are outside this construction.

The local frame is (tangent, normal × tangent, normal). The symmetric tangent-plane tensor adds −θL/(2A) times the outer product of each inward conormal. Its eigenvalues estimate principal curvature in inverse metres. Normal curvature k along the forward direction gives a suggested speed √(a/|k|) for a positive normal acceleration budget. A flat estimate returns null. Boundary triangles lack neighbouring information. Avoid treating the estimate as a clearance guarantee.

`distanceTo` runs offline Dijkstra on mesh edges. It supplies an upper bound and a next edge for connected vertices. The separate scalar heat experiment uses cotangent stiffness and lumped mass. Small diffusion times lost the far-field gradient on the fine cylinder. See [the initial experiment](../acceptance/geometric/heat-initial.json) and [the time sweep](../acceptance/geometric/heat.json). No global solves run inside a flight step.

## Prediction, coverage and replay

Implement `MotionGeometry` with a monotonic or content-specific revision. Distance is unsigned and truncated to range. Return null where a probe lacks coverage. A sweep must include the complete swept sphere and reject missing tiles, ambiguous solids and unknown starting interiors. `rigidGeometry` delegates this knowledge to the coverage callback. Recreate the driver on coverage changes and include the coverage policy in the revision. A missing triangle in an open soup provides no evidence about an interior.

The sparse predictor keys on revision, tick and rounded cell. At distance r from a cell centre sample d, the lower bound is max(0,d−r). The upper bound d+r is absent at truncation. Sign stays UNKNOWN. Samples only rank up to 32 candidate constant accelerations over at most one second. Each remaining path is swept one chord at a time. The controller can miss a feasible manoeuvre outside its finite set. HIT describes rejected candidates only.

`createMotionDriver` accepts a versioned, deterministic, stateless controller and integrator. It independently checks each proposed executed chord against geometry. A refusal consumes no tick. Use the same code, geometry revision, configuration, policy identity and initial state to restore a replay. Restore recomputes each accepted step and rejects a divergent trace before committing. IEEE numbers and exact state comparison expose environment differences. No cross-architecture bitwise guarantee.

## 运行边界

距离单位为米，右手坐标，示例采用 +Y 向上、−Z 向前，每秒 120 步。曲面追踪沿有向公共边展开，在顶点、边界、过大折角或步数上限处停止。图距离是连通顶点间的上界。曲率限速用于建议，边界缺少相邻信息。热方法仅用于离线实验。

宿主须确认出生点位于外部，并为整条扫掠体声明覆盖。缺块、开放表面的未知内外侧都应返回 UNKNOWN。稀疏无符号距离仅用于排序。碰撞由逐段球体扫掠决定，有限候选集可能遗漏可行路径。策略和积分器须可重算，拒绝的步骤不推进时钟。状态、版本或配置不符时回放中止。

## Research references

[Geometry Central](https://geometry-central.net/surface/algorithms/geodesic_paths/) describes surface tracing. The [heat](https://www.cs.cmu.edu/~kmcrane/Projects/HeatMethod/) and [vector heat](https://www.cs.cmu.edu/~kmcrane/Projects/VectorHeatMethod/) constructions motivated offline comparisons. The hinge transport here is local. It does not implement vector heat. [nvblox](https://github.com/nvidia-isaac/nvblox) motivates sparse samples. [Jolt](https://github.com/jrouwe/JoltPhysics), [Rapier](https://github.com/dimforge/rapier) and [MPPI-Generic](https://acdslab.github.io/mppi-generic-website/) informed the separation of exact sweeps from control. The fixed lattice keeps ordering deterministic without GPU rollouts or a native runtime.
