## Geodesia · 测地运动

在[界流实验场](https://styayur.github.io/Jielliuq/)打开山脊实验，切换固定速度与曲率前瞻，观察弯道载荷、姿态与离面过程。圆柱实验可比较曲面热距离与沿边距离。[中文说明](https://github.com/styayur/Jielliuq/blob/v0.11.0/README.zh-CN.md) · [几何手册](https://github.com/styayur/Jielliuq/blob/v0.11.0/docs/GEOMETRY.md)

Choose the ridge in the [Lab](https://styayur.github.io/Jielliuq/) to compare fixed and planned speed. The SDK adds multi-scale curvature, transported frames, speed planning with tangential jerk and snap limits, and offline heat distances. Import from `jielliuq` or `jielliuq/three`. Download the SDK below and run `npm install ./jielliuq-0.11.0.tgz` on Node 24. Seven starter projects, the standalone Lab, source and evidence are included.

On 12 sampled bends at 120 Hz, both adaptive methods stayed within the measured load limit. Smoothing lowered peak sampled tangential jerk from 1080 to 47.29 m/s³ while the mean time rose from 7.73 to 7.95 s. These measurements apply to the tested paths. The planner cannot certify arbitrary clearance or hidden geometry. Heat distance is an offline approximation. Use the matching SDK for historical replays.

[Source](https://github.com/styayur/Jielliuq/tree/v0.11.0) · [Main CI](https://github.com/styayur/Jielliuq/actions/runs/52794241456) · [Tag verification and provenance](https://github.com/styayur/Jielliuq/actions/runs/52794722336) · [Previous release](https://github.com/styayur/Jielliuq/releases/tag/v0.10.0)
