# Colorful Worlds Alpha · Jielliuq 0.6.0-alpha.1

## 贴面飞行资格

此版本只为固定资源和指定输入提供资格记录。宿主要核对世界 ID、版本、种子、碰撞和运动字节、变换、出生点、内核源码指纹及版本。资格记录由游戏独立固定。运行时不要信任世界包自带的授权声明。资格不匹配时沿用 Legacy。必需的碰撞资源损坏时应拒绝加载。两个视觉模式共用物理身份。

- **翠渊**（种子 630317）从同一出生点开始。Riftline 沿峡谷下降，Waterfall Veil 从岔路爬升后下降。每 12 步用前方航点计算偏航输入。贴面控制、转向、速度、离面和恢复均由原内核运算。脚本逐步检查机体扫掠、过门误差以及释放后自由飞行。
- **Kinetic Metropolis**（种子 11）沿用原来的 360 步入口回放。版本号变化要求重新签出资格记录。旧记录仅适用于原版本。
- **边界**为有限静态几何、右手坐标系、Y 向上、米、120 Hz、原厂参数、3.2 m 球形机体和 6 m 目标间距。通过这些脚本不代表任意飞行、动态曲面或无限流送已验证。#96 的时限和既有长帧问题仍保留。

## Reproduce the records

Run the following from the source checkout with Node.js 24. The first argument of `verify:worlds` is a checkout of V2Wpro at the revision in `verification/world-source.json`. CI uses this same revision. The scripts load only the required physical resources. A missing optional splat has no influence on the flight.

```sh
npm ci
npm run build
npm test
npm run agent
npm run verify:worlds -- ../V2Wpro
node verification/verdant-replay.mjs ../V2Wpro/examples/verdant-abyss/manifest.json ./new-verdant-run
node verification/district-replay.mjs ../V2Wpro/examples/vertical-core/manifest.json ./new-metropolis-run
```

Keep the full traces from the two new output directories as release evidence. The concise results, qualification records and Verdant input schedules live in `acceptance/colorful-worlds`. For Verdant, the qualification digest covers a single replay file containing both engine exports. Each replay starts at the manifest spawn with the default precision controls and stock motion configuration. Inputs are post-shaping pilot controls. The verifier checks the entire input, event and state trace by replaying it, then binds the result to the decoded collision fingerprint, resource bytes and engine identity.

The swept clearance lower bound subtracts the 3.2 m body radius and half the step length from the midpoint distance to the closest solid triangle. This bounds the whole segment by the triangle inequality. The runtime also checks the actual capsule against every solid mesh. A lease remains valid through retirement until the active flight and replay release it. The host then disposes the decoded scene once.

Only the two prescribed Verdant routes and the Metropolis arrival are covered. Keep Legacy for otherwise valid worlds without a matching record. Reject missing mandatory physics. Dynamic surfaces, streaming, the #96 deadline, hardware performance and arbitrary input coverage remain outside this qualification.
