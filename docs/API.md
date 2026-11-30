# Public API · 0.1

Coordinates use metres, seconds and radians in a right-handed Y-up world. Forward is local −Z. Attitude uses Euler pitch (X), yaw (Y), roll (Z) in YXZ order. Three quaternions use x,y,z,w. Surface normals point toward the probe. Distance is from the centre to the nearest triangle. Subtract the 3.2 m spherical envelope for hull clearance. The compatibility profile seeks 6 m centre distance with a 2 s capture window. Cruise is 66 m/s, boost 102 m/s, input speed range 34–116 m/s. All flight and planner constants ship in `FLIGHT` and `glideTuning`.

## Local Agent

`createRuntime({world, initial, profile})` takes an immutable static provider, an episode ID, integer seed and spawn (world position, yaw, optional speed and pitch). Choose precision (default) or classic controls. There is one tick owner. Observation, export and retry do not advance time. The static kernel has no random draws. The caller owns policy and rendering clocks.

```js
import {createRuntime, NEUTRAL_INPUT} from 'jielliuq';
import {createStaticWorld} from 'jielliuq/three';
import {BoxGeometry} from 'three';
const world = await createStaticWorld([{id:'wall', geometry:new BoxGeometry(650,650,0.12)}]);
const sim = createRuntime({world, initial:{episodeId:'demo',seed:11,
  spawn:{position:{x:0,y:0,z:42},yaw:0,speed:84}}});
const r = sim.step({schemaVersion:'0.1',commandId:'first',episodeId:'demo',
  expectedTick:0,worldEpoch:world.epoch,ticks:120,input:{...NEUTRAL_INPUT,surface:'capture'}});
console.log(r, sim.observe());
```

A batch holds the axes and boost constant for 1–120 ticks. Its first tick consumes the surface request. Repeated capture leaves an active window intact. Release on free flight is inert. `step` returns executed count, final tick, ordered events and optional blocking reason. Duplicate command IDs with equal payload return the cached receipt. Changed payload returns COMMAND_CONFLICT. INVALID_INPUT identifies the offending field. STALE_EPISODE, STALE_WORLD and TICK_MISMATCH reject before integration. After COLLISION or COVERAGE_MISSING use the actual tick and a fresh command ID. NO_SURFACE and NO_CLEAR_PATH signal capture timeout; PHASE_CHANGE includes controller phase and surface identity when available.

`observe()` supplies flight, phase, contact point and surface ID (nearest within 90 m), clearance and recent events. `reset(initial)` validates a new episode and clears receipts. `advanceMotion(flight, glide, input, context)` is the allocation-light host entry point. The host supplies geometry, owns collision response and commits the returned candidate. The Agent runtime additionally checks each swept segment using a conservative enclosing ball. A possible collision pauses before commit.

## Replay and snapshots

`exportReplay()` returns a JSON record with source digest, configuration, world digest and epoch, seed, full initial state specification, accepted commands, actual movement, blocked boundaries, events and a per-tick pose/velocity trace. `runReplay(record)` checks identity then compares all receipts and tick samples. A divergent trace reports its first unequal tick. Import is transactional. `captureSnapshot()` includes the input prefix and all current flight/controller state, including polynomial legs and timers. `restoreSnapshot(snapshot)` rebuilds the prefix and verifies the saved internal state before committing. Restoration costs time proportional to the recorded prefix. Storage grows with episode length. Coverage stalls are recorded external inputs. Resume against the same static collision geometry and fully available past trajectory.

`sceneColliders(root, names)` selects explicitly named static meshes from a loaded GLB. `createStaticWorld` copies these triangles, bakes translation, rotation and positive uniform scale, validates them and computes an ordered SHA-256 geometry identity. Static empty space is covered. Custom providers must check the entire requested ball and conservative sweep, supply stable surface IDs and bump their epoch on replacement. Unsupported transforms raise UNSUPPORTED_TRANSFORM; missing mesh layers and invalid triangles fail during setup. Dynamic geometry, streaming and arbitrary GLBs await separate acceptance.

JSON Schema is generated from the literal used for validation and TypeScript inference. Engine entry points export the types and `commandSchema`. Run the three executable recipes with `npm run agent`.
