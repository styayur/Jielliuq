## Kinematogenesis 0.7.0

Run `npm ci && npm run build && npm run lab` with Node 24. The root SDK includes
[rigid motion, host clocks, local planning and V2Wpro](docs/RIGID.md).
Open the experiment library with B and the inspector with X. I opens help.
Existing static entry points and the previous builder remain available.
Install `npm install ./jielliuq-0.7.0.tgz` from [v0.7.0](https://github.com/styayur/Jielliuq/releases/tag/v0.7.0). Skimmer keeps its default solvers. Use `?motion=kinematogenesis&region=migration` in a build with Migration Deck. Replay older recordings on their original SDK.

## 运动创生 0.7.0

在 Node 24 下依次运行 `npm ci`、`npm run build`、`npm run lab`。
B 打开实验库，X 调整实验，I 查看帮助。根包提供[动态曲面、宿主时钟、局部规划和 V2Wpro 接口](docs/RIGID.md)。
保留静态入口和旧构建器。从 [v0.7.0](https://github.com/styayur/Jielliuq/releases/tag/v0.7.0) 下载后运行 `npm install ./jielliuq-0.7.0.tgz`。在集成版 Skimmer 中使用 `?motion=kinematogenesis&region=migration` 进入迁移平台。默认世界保持原求解器，历史记录按对应版本重放。

# Jielliuq development

Install with npm ci. Run npm run build, npm test and npm run agent before changing a release. Rebuild the static site with npm run build:lab. The independent low-level step lives in src/motion.ts. Keep the Agent command owner separate from browser frame delivery. Keep UI, storage, game rules and renderers out of core. Preserve attribution and the original Skimmer assertions.

Use the frozen Skimmer and V2Wpro commits in acceptance/baseline.json. Verify changed geometry or flight behavior against the original suites and downstream trace. Preserve the #96 input and 2.300 s release deadline. Record failures and uncovered domains separately. Motion-step p95 may regress at most 10% on the frozen paired test. Test first, publish the verified package bytes and record their hashes.

Start integrations from docs/START.md or llms.txt. Import only jielliuq and jielliuq/three. Keep one command owner per runtime and preserve world and configuration identity in replays. Keep inference credentials on the server. Test packages from outside the source tree.

## Documentation

Update the existing guide first. Keep commands, release limits and safety notes
consistent across English and Chinese READMEs. Check examples against the code
and published artifacts. Link to canonical architecture and release records.
Keep work logs, agent handoffs and historical checklists out of the README.
