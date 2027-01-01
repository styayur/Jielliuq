## Dynamis · 动态曲面与运动决策

在[界流实验场](https://styayur.github.io/Jielliuq/)试飞变形桥、分岔闸门和视野受限的航段。桥面材料坐标随形变跨缝传递。闸门实验在固定终点和末速度的条件下寻找绕行轨迹，并展示预测不足时的制动选择。[0.11.0 历史实验场](https://styayur.github.io/Jielliuq/archive/0.11.0/)仍可回放原世界。

Use Node 24 and run `npm install ./jielliuq-0.12.0.tgz` with the attached SDK. The [planning guide](https://github.com/styayur/Jielliuq/blob/v0.12.0/docs/ADAPTIVE.md) describes the cost, swept tube, uncertainty and terminal constraints. In the 72 recorded gate cases the planner certified 50 tracks and 19 braking manoeuvres, refusing three. A certified chord does not guarantee clearance beyond the forecast. Check each executed step.

On the [frozen flight host](https://github.com/styayur/Jielliuq/actions/runs/53098548079) all 59 original checks passed. Five approaches left recovery by tick 258 at 120 Hz. Paired median p95 changed from 21.228 to 22.252 µs on the dedicated runner (+4.82%). A concurrent cloud run exceeded the 10% limit (+11.95%). Both records are included. The motion measurement excludes rendering. Physical GPU, mobile and gamepad performance remain unverified.

[Source](https://github.com/styayur/Jielliuq/tree/v0.12.0) · [Main checks](https://github.com/styayur/Jielliuq/actions/runs/52798797658) · [Signed SDK and starters](https://github.com/styayur/Jielliuq/actions/runs/53097939429) · [Previous release](https://github.com/styayur/Jielliuq/releases/tag/v0.11.0)
