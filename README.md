# Jielliuq 界流

有限静态三角网格上的 120 Hz 贴面飞行内核。它保留 Skimmer v0.11.0 的街机飞行、捕获规划、表面转移、脱离和重捕获。Node.js 可独立推进模拟，浏览器 Lab 和 Skimmer 的有限世界入口消费同一包。

[直接飞行](https://styayur.github.io/Jielliuq/) · [Skimmer 拱廊](https://styayur.github.io/Jielliuq/skimmer/?course=gallery) · [Skimmer 螺旋曲面](https://styayur.github.io/Jielliuq/skimmer/?course=helix)。Lab 内按 I 打开诊断。首批改进包括连续球体扫掠、受阻出口延后交接、事务回滚及可复现的配置。

## 启动

使用 Node.js 26 和 npm 11。在源码目录运行以下命令。

```sh
npm ci
npm run build
npm test
npm run agent
npm run lab
```

`npm run agent` 是可执行的脚本策略。它观察捕获超时，改用平墙初态重试，验证捕获、主动脱离、快照恢复和输入回放。Lab 中先点「捕获」，再点「运行」。暂停可单步检查。切换拱廊会载入静态 GLB，导出的回放可在新会话载入。

[下载 v0.2.0 内核、Lab 与 Skimmer](https://github.com/styayur/Jielliuq/releases/tag/v0.2.0)。在消费项目内运行 `npm install ./jielliuq-0.2.0.tgz`。静态包解压后可用 `python -m http.server 8080` 本地预览。源码构建使用 `npm run build:lab`，将 `modelscope-upload/` 的内容直接放入静态空间根目录。

[API、坐标与回放](docs/API.md) · [来源和许可](CREDITS.md) · [验收与已知限制](https://github.com/styayur/Jielliuq/tree/v0.2.0/acceptance/v0.2.0.md) · [Skimmer 接入](https://github.com/styayur/Jielliuq/tree/v0.2.0/integration)
