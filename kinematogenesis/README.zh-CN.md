Historical 0.7.0-alpha.1 instructions for Git revision 5b3446b only. Current SDK and Lab use the repository root. 旧版记录仅适用于 5b3446b，当前版本请参阅根目录。

# 界流 0.7.0-alpha.1 · Kinematogenesis

面向复杂静态与动态三维环境，具备几何感知能力的连续高速空间运动引擎。

本次提供有限场景的刚性曲面实验接口。旧静态入口继续可用。0.6.0 资格和回放需在原版上复核，实验包没有 Skimmer 生产准入。

在仓库根目录执行 `npm ci` 和 `node kinematogenesis/package.mjs`。独立项目安装生成的 `release/alpha/jielliuq-0.7.0-alpha.1.tgz` 和 Three.js 0.187.0。使用 `jielliuq` 导出的 `createRigidWorld` 和 `createRigidRuntime`。执行 `node kinematogenesis/verify.mjs` 验证独立包。

几何坐标相对旋转中心，单位为米。绝对时间从零开始，单位为秒。世界坐标中的平移支持匀速和恒加速度。旋转采用固定轴与恒定角速度，单位为弧度每秒。接触点速度包含旋转项。逻辑身份用 id 表示，几何替换需递增 revision，生效范围为含起点、不含终点的整数步区间。所有障碍物均需显式登记。退场只表达已知的消失，不适用于未知加载状态。

宿主是唯一时钟所有者。每步 1/120 秒。`preview` 只计算提案，`step` 提交安全步并记录结果，`batch` 遇到阻塞即停。`observe` 返回独立状态，`exportReplay` 与 `restore` 用于精确核验和恢复输入前缀。重新指定 capture 可尝试跨面，release 保留脱离时的世界动量。加速度使用世界坐标。参数范围、相对扫掠误差上界和支持边界可参阅[后续版本的刚体指南](../docs/RIGID.md)，复现本次实验请以 [5b3446b 的实现](https://github.com/styayur/Jielliuq/blob/5b3446b598d82a531770d4fb7c663eac19794fd3/kinematogenesis/rigid.ts) 为准。

碰撞风险会阻止该步，宿主可在同一步尝试其他输入。球体中心按直线步进。障碍物以双面三角网格表示，初始位置需位于实体之外。保守算法可能提前报告风险。暂不支持软体、任意瞬移、形变、独立滚转姿态或自动规划任意出口。示例为脚本策略，无自主智能声明。
