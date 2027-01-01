# Rigid surface and Agent starter · 刚性曲面示例

This example uses the historical `0.7.0-alpha.1` engine. Run `npm ci` and `npm start` in the extracted starter directory with Node.js 24.24.0. The engine archive must be next to `package.json`.

If you have only the source, start at the root of a clean [5b3446b checkout](https://github.com/styayur/Jielliuq/tree/5b3446b598d82a531770d4fb7c663eac19794fd3). The commands below build and verify the archive before installing the example.

此示例使用历史版本 `0.7.0-alpha.1`。若解压后 `package.json` 旁已有引擎归档，用 Node.js 24.24.0 执行 `npm ci` 和 `npm start` 即可。若只有源码，请从上方链接对应的 5b3446b 版本根目录开始，先构建并校验历史包。

```sh
npm ci
node kinematogenesis/package.mjs
node kinematogenesis/verify.mjs
cp release/alpha/jielliuq-0.7.0-alpha.1.tgz kinematogenesis/starter/
cd kinematogenesis/starter
npm ci
npm start
```

A separate forecast shows that neutral input would block the sphere at tick 75. The script releases at tick 12 and climbs. It checks 192 committed steps against their previews and verifies exact replay. The example runs without the Skimmer host or a network model.

独立预测表明，维持中立输入会在第 75 步遇到横穿的障碍。脚本在第 12 步主动脱离并抬升，逐步比较 192 次预览与实际结果，再核验精确回放。示例无需启动 Skimmer 或调用在线模型。
