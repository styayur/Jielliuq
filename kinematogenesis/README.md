Historical 0.7.0-alpha.1 instructions for Git revision 5b3446b only. Current SDK and Lab use the repository root. 旧版记录仅适用于 5b3446b，当前版本请参阅根目录。

# Jielliuq 0.7.0-alpha.1 · Kinematogenesis

A geometry-aware spatial motion engine for continuous, high-speed movement across complex static and dynamic environments.

This preview adds an independent finite rigid-scene API. The 0.6.0 static entry points remain available. Record fresh replays for this archive. Open historical recordings on their corresponding engine. No Skimmer production routes are admitted.

## Build and use

In the repository run `npm ci` and `node kinematogenesis/package.mjs`. Install the resulting `release/alpha/jielliuq-0.7.0-alpha.1.tgz` in a clean ESM project alongside Three.js 0.187.0. Import `createRigidWorld` and `createRigidRuntime` from `jielliuq`. Run `node kinematogenesis/verify.mjs` for the packaged Agent, geometry and replay checks.

## Coordinates and time

Supply all collision geometry in one immutable scene, including static obstacles. Each BufferGeometry is local to the rotation pivot. World units are metres and seconds. At absolute time t the pivot is origin + linear × t + acceleration × t² / 2. Angular velocity is a constant world vector in rad/s and the initial rotation is identity. Bake initial orientation into vertices. Point velocity adds the cross product of angular velocity and rotated local offset. Active ticks form the interval [firstTick, endTick). Use increasing revisions for nonoverlapping replacements. Authored disappearance has known empty space after retirement. Unknown streaming coverage and teleports are unsupported. Use a new world and epoch for a reset.

Only the host issues commands. Tick 0 starts at time zero. Each successful step advances 1/120 s. `preview` is read-only. `step` records the command and outcome. `batch` stops on a blocked proposal. `observe` returns a detached snapshot. `exportReplay` includes the input log and expected results. `restore` validates the entire prefix before committing. Exact replay requires identical engine, geometry, motion, epoch, spawn, profile and numeric runtime.

Request capture by logical id, explicitly request a different id to transfer, and pass `release: true` to keep world momentum. Acceleration is a world vector in m/s². During support the controller follows the tangent with bounded normal correction. The sphere has no independently simulated roll. The optional profile covers radii 0.05–20 m, centre clearance from radius + 0.05 to 40 m, capture window (0,25] m, acceleration (0,1000] m/s², speed (0,2000] m/s and maximum bend per step (0,π/2]. These are input bounds. Feasible tracking also depends on curvature and acceleration. Use the stable static controller to retain the original flight model.

## Safety and limits

The body centre follows a straight chord per tick. For each rigid mesh the local BVH sweeps a sphere along relative chords inflated by a conservative second-derivative bound plus 1 µm. Subdivision is capped at 128 with inflation retained. Conservative false positives are possible. A possible collision returns an interval and leaves the tick uncommitted. The host may try another input at the same tick. This does not advance an independently running external world or promise an escape path. Start outside solid meshes. Triangles are two-sided shells. Include every obstacle. The horizon is one hour. No soft bodies, deformation, arbitrary discontinuities, automatic routing, rigid-body impulses or general autonomous intelligence are provided.
