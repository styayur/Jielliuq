## 0.12.0 · Dynamis

Cross moving chart seams with a material cursor. Account for rotating,
accelerating and harmonically flexing geometry. Search interrupted control
sequences and check uncertainty-inflated chords. The Lab adds Tidal bridge,
Split gates and Visibility limit. Replay older flights on their original SDK.

材料游标跨越运动网格接缝，求解旋转、加速和正弦形变。自适应搜索支持分步执行、
误差裕量和可验证制停。实验室新增潮汐桥、回正双门和视野边界。历史回放沿用原引擎。

## 0.11.0 · Geodesia

Plan a surface route with curvature, attitude and smoothed speed limits. Fit
bounded capture and release curves. Inspect transported curvature rings and
solve heat distances offline. In the Lab, compare Preview with Fixed and run
a local cylinder solve. Previous recording identities remain version-specific.

新增曲率与姿态联合限速、平滑速度包络、受限捕获与脱离曲线、多圈曲率及离线热法。
实验室可对照前瞻与恒速越岭，并在本机复验圆柱片。旧版回放保留原始身份。

## 0.10.0 · Geometric Intelligence / 几何智能

- Trace a tangent across oriented triangles. Stop at vertices and open edges. Query curvature and edge distances offline.
- Compare finite acceleration proposals using unsigned distance bounds and check each executed segment with a swept sphere. Missing coverage returns UNKNOWN.
- Plug a solver and a controller into the 120 Hz driver. Restore recorded states by recomputing accepted commands. Keep older recordings with their matching SDK.

三角网格支持切向追踪、铰链平行移动与曲率查询。预测控制先对有限候选排序，再用几何扫掠复查。缺块时拒绝推进。支持替换控制器和求解器，按 120 Hz 重算已接受的命令。旧版本录像继续搭配原包。

## 0.7.0 · Kinematogenesis / 运动创生

One SDK for rigid and static motion, predictive local steering, host receipts, V2Wpro exchange and Spatial Motion Laboratory. The opt-in Migration Deck uses a 60-second exchange with a one-second planning reserve. Replay validation, one-second recovery and slope checks include boundary regressions.

静态与刚性运动共用 SDK，新增局部预测避障、动态曲面转接、宿主时钟、V2Wpro 交换协议和 13 项 Lab 实验。迁移平台按需进入。世界资格仍由宿主逐项核验。

# v0.6.0-alpha.1 · Colorful Worlds

- 为翠渊双路线和 Kinetic Metropolis 入口提供各自的静态运动资格记录，使用实际碰撞资源、固定步长回放和显式资源租约。
- Add physical identity checks, deferred retirement and reproducible route verification. The stock flight kernel and collision limits are unchanged. [Compatibility and replay](docs/COLORFUL-WORLDS.md)

# v0.3.0 Developer Experience

新增全屏飞行、在线构建器、开发指南和 Agent 实验入口。支持导入静态 GLB、用真实内核试飞、导出配置和可重建源码，提供包含发行内核的三个独立模板。模型适配增加结构化输出、独立动作校验、有限重试和精确回放。附 DGX Spark 单机 Compose 方案。沿用 v0.2 运动配置和运动实现。[验收记录](acceptance/v0.3.0.md)

# v0.2.0

连续球体扫掠返回首个命中；保留曲线细分和全路径净空检查。捕获规划可继续尝试其他面，曲率制动可观察，接缝保留仍然支撑机体的共面补片。受阻的主动脱离会继续寻找出口，恢复阶段在姿态、速度对齐且前方安全时交回控制。新增版本化配置、紧凑 Agent 观测与模型适配示例。修复世界身份、批次与重置事务、几何指纹、严格 TypeScript 消费和 Lab 异步切换。实际对照见 [v0.2 验收](acceptance/v0.2.0.md)。

# v0.1.0 Genesis

首次公开单包发行。抽取 Skimmer v0.11.0 的 120 Hz 飞行和表面控制器，新增不可变静态 Three 网格世界、版本化命令、可验证输入回放与快照、中文 Lab 和有限世界接入补丁。许可证为 AGPL-3.0-only。可复现结果、已知 #96 延迟和未验范围见 [验收记录](acceptance/README.md)。
