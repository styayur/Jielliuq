# Kinematogenesis · 运动创生

Import from `jielliuq` after installing `jielliuq-0.7.0.tgz`. Use Node 24 or a secure browser context with WebCrypto.
The TypeScript definitions in dist describe all commands and responses.

```js
import { BoxGeometry } from 'three'
import { createRigidWorld, createRealtimeRuntime } from 'jielliuq'
const world = await createRigidWorld([{
  id:'deck', revision:1, origin:{x:0,y:-.5,z:0}, linear:{x:1,y:0,z:0},
  geometry:new BoxGeometry(32,1,240)
}])
const pilot = createRealtimeRuntime(world, {
  position:{x:0,y:6,z:0},velocity:{x:1,y:0,z:-68}
})
const result = pilot.step({tick:0,capture:'deck',autoTransfer:true})
console.log(result.reason,result.state.contact)
```

## Time and decisions · 时钟与决策

The host supplies consecutive integer ticks at 120 Hz for up to one hour. `preview` is pure.
`createRigidRuntime` keeps the original atomic refusal. `createRealtimeRuntime` advances
worldTick on every accepted command envelope. Read committed and state.tick independently.
On WAITING the state is historical. Suspend the body. Resume within one second only when
the host certifies coverage of the whole stationary interval. The solver rechecks it.
INFEASIBLE or RESET_REQUIRED requires a new validated spawn at the current world tick.
Never render a rejected proposal as a safe pose. `step(input,false)` reports missing coverage.
Bad inputs throw before commit. A stale tick throws STALE_TICK. Replay checks the complete
world, revision, configuration, source, inputs and outcomes before replacing live history.
Export bounded episodes with exportReplay and verify with restore. Recording retains all steps.
Use batch for consecutive commands. Horizons cover at most one second. Estimate is the inflated
linearized encounter time. It may precede actual impact. Future steering remains conditional. A predicted collision with the current support
triggers a full feedback rollout before rejecting a valid capture.
The local search evaluates constrained lateral departures and braking. It cannot guarantee escape.

宿主每秒提供 120 个连续序号。事务仿真拒绝后不前进，实时仿真拒绝后世界继续计时。
等待时应暂停展示机体。恢复前需确认整个缺口的资源已覆盖，内核复查静止球扫掠。
不可行时由宿主重新生成机体。预览不提交，回放不接受不同世界或源身份。
局部规划最多预测一秒，每步对真实执行弦段复查。预测不保证后续一定可以通行。

## Geometry and limits · 几何与限制

Right-handed metres. Quaternion xyzw maps local vertices to world at zero. Angular velocity
is in world radians per second. Use finite nondegenerate triangles. The BVH represents a
two-sided shell. The host must validate that spawns are exterior to solids.
Logical IDs survive nonoverlapping replacements with strictly increasing revisions.
Loading is immutable per epoch. End ticks are exclusive. A sweep includes the retirement endpoint.
An obstacle blocks travel without offering support. Use capture for a named contact,
release to leave it and autoTransfer on each consenting tick. Equal successors are ambiguous.
Relative velocity, bend, heading rate, curvature, capture reach and future clearance constrain transfers.
The profile uses radius, center clearance, captureWindow and predictionDistance in metres,
captureSeconds in seconds, minSpeed and maxSpeed in m/s, maxAcceleration and maxDeceleration in m/s²,
maxTurnRate in rad/s, maxCurvature in 1/m and maxSlope and maxBend in radians. Up is a nonzero world vector.
Minimum speed bounds deceleration. It does not inject energy on spawn.
The sphere has no roll-dependent hull. Static Skimmer controls retain their original stock envelope.

右手米制，初始四元数为 xyzw，角速度使用世界轴。净空参数 clearance 指球心距。
双面三角网格按壳处理，宿主应确保出生点位于实体外部。显式捕获传入目标 ID，
自动转接逐步授权，歧义时不猜选。参数可配置不代表曲面一定可飞。旧静态 API 保持原有配置。
资源修订需递增，生效区间左闭右开。更换世界应新建 epoch 和运行时。

## Integration · 接入

Run `node tools/export-rigid.js migration.json 8131` in V2Wpro with the rigid exporter.
Call readRigidExchange on the bytes. Use its returned world for motion and pose for display.
For production, require an independently reviewed replay in admitsRigidExchange with the installed
identity and the host's profile digest. Unqualified worlds must fall back to the previous host path.
Keep game rules, shields, saves and cameras in Skimmer. Keep the previous version installed for old replays.
Starter names are minimal, three, agent, dynamic, pilot, adapter and v2w.
The pilot is a deterministic local planner with a scripted goal. No model is involved.

使用生成器导出 migration.json，传入 readRigidExchange。显示和碰撞共享位姿。
生产准入由宿主使用独立验收记录核对，清单不能自授资格。旧世界和存档保持原路径。
pilot 示例使用脚本目标和确定性规划，不调用模型。

### Migration Deck

In an integrated Skimmer build, open `/?motion=kinematogenesis&region=migration`.
Use K to save and L to replay from spawn. Clear the query to return to normal routing.
The 8131 exchange ends at tick 7200, with 120 ticks reserved for prediction.
Keep the 3.26 m shield envelope for a 3.2 m hull. A narrow miss can still trigger the shield.
An ambiguous junction can lose support. Safe exit does not guarantee continuous glide.
Load 0.6.0 and 0.7.0-alpha.1 archives separately for historical records.

集成版 Skimmer 的迁移平台使用种子 8131，有效期 60 秒，预留末秒供预测。
K 存档，L 从出生点重算，去掉查询参数恢复原路径。3.2 米机体使用 3.26 米护盾包络。
局部规划可能失败，复杂交界可能丢失支撑，安全退出不代表连续贴面。
历史回放分别使用对应的 0.6.0 和 0.7.0-alpha.1 归档。
