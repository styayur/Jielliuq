# Replanning between moving obstacles

The root export `createAdaptiveSearch(geometry, request)` keeps one immutable
120 Hz start state. The search yields after N sphere sweeps. Read the first
control of a CLEAR result, recheck the executed chord on the host, then
replan from the actual state. A partial search exposes only fully verified
trajectories. Discard the search whenever a sensor update, chunk lifetime or
collision change alters the revision. An UNKNOWN result never authorises
motion. A HIT describes rejected proposals, not global infeasibility.

```js
import {createAdaptiveSearch} from 'jielliuq'
const search = createAdaptiveSearch(geometry, {
  position, velocity, target, tick, radius: .45, maxAcceleration: 32,
  budget: 32, positionError: .03, velocityError: .12, accelerationError: .2,
})
let result = search.step(32)
while (!result.done) result = search.step(32) // may resume on the next planning slice
```

Work is bounded by 256 proposals and 360 steps per proposal. Omit ticks for
a horizon based on travel and braking times, or fix it for comparison. A
brake action checks deceleration to rest and the remaining hold. It can be
disabled with allowBrake. A track has no terminal stop guarantee. No result
predicts beyond its last tick. `adaptivePolicy(geometry, options)` plugs into
the existing motion driver with its original one-second limit and replay
identity. Do not feed these sphere controls directly into a banked aircraft.

## Construction

In the velocity-first Euler model the response of sample k to acceleration
i is max(k−i,0)/120². Subtract the projection of this vector onto the span
of 1 and i. The remainder annihilates terminal velocity and displacement.
Scaling it to meet an intermediate displacement minimises squared effort by
Cauchy–Schwarz. The first failed sweep supplies k. Component-wise return
to the original endpoint holds only before norm saturation. A 3 m obstacle
followed by a 1 m slit defeated this control alone. A symmetric positive,
negative, positive pulse uses the acceleration limit for longer, with
fractional boundary weights so its two terminal moments still vanish.
When a rotating gate reaches a stopped vehicle, paired transverse commands
can shift the stop while cancelling terminal velocity. All variants are
integrated and checked anew.

For a group of chords, the centre path and the connecting chord differ by
at most their greatest synchronized vertex separation. Convexity of the
norm gives this bound on every linear subinterval. Add it to the sphere
radius, with the supplied worst-case relative displacement error
ε₀ + εᵥ t + εₐ t²/2 evaluated at the end of the group. If this enlarged
sweep cannot certify clearance, subdivide to individual ticks. The host
must supply valid continuous-time sweeps and bounds, including coverage.
Surface-only queries cannot certify a spawn inside an unknown solid.

## Reproduction and related work

Run `npm run build` then `node experiments/adaptive-gate.mjs`. The previous
nine-command search and the new search both traversed 50 of the 72 moving
gates. An independent analytic box bound verified 19 additional stops
(18 with straight braking alone). Three cases still refused, all with a
12 m door translating at +5 m/s and rotating at 0.9 rad/s. A stop counts
separately from a crossing. The 32-sweep prefix found 68 verified proposals
including stops. Wall time depends on the host and concurrent work.

The local design draws on [MINCO](https://github.com/ZJU-FAST-Lab/GCOPTER/blob/e0444f6d47b84f972ced91746b05feb36ce1fd4f/gcopter/include/gcopter/minco.hpp)
for sparse waypoint constraints, [EGO-Planner](https://github.com/ZJU-FAST-Lab/ego-planner/blob/bfda51284c8c1b476043255a8145ef925a3778a5/src/planner/bspline_opt/src/bspline_optimizer.cpp)
for collision-guided revisions, [SUPER](https://github.com/hku-mars/SUPER/blob/2ad3419c127a617c6d7df6925e81a14175a9c096/super_planner/src/super_core/super_planner.cpp)
for braking in visible space and [SANDO](https://github.com/mit-acl/sando/tree/1a738df919f9abe60cee3c1afbecd72579da8f6f)
for time-dependent uncertainty. The discrete projection, pulse search and
verification here are independent implementations. No upstream code,
assets or weights are distributed. The comparisons do not benchmark those planners.

## 动态障碍与未知空间

从根包调用上方示例。每次 step 按扫掠次数分配工作，允许中断。固定时钟为
120 Hz，长度用米，时间用秒。只采用 CLEAR 的第一个控制量，宿主仍须对实际
轨迹逐弦复核。采样语义、几何或覆盖变化后更新 revision 并重新规划。
UNKNOWN 禁止放行。brake 表示完整制停并核验剩余时段，track 仅表示预测
时段通过，不能推出终点之后仍可停车。输入的三个误差项应给出相对位置、
速度、加速度的保守界。缺少视野、障碍预测依据或初始实体内外关系时，
宿主必须保留未知。

新算法用首次失败的时刻定位横移需求，将离散积分响应投影到终点位置、
速度不变的控制子空间。最小能量形状绕不开宽障碍时，改试对称满幅脉冲。
若直线刹停后仍被转门扫中，再试横向移位的制停方案。每种方案都重新扫掠。
在 72 个移动门上，两种搜索都穿越 50 个，新方案另有 19 个可停车，
3 个仍拒绝。球形质点试验不能直接代表实际飞行器操控。
