# Public API · Jielliuq 0.6.0

The motion configuration version remains 0.2. Streamed static hosts can call
`advanceStreamMotion` once per 120 Hz tick. Keep the same state and input
while waiting for missing collision coverage. Check each resulting chord
against solid geometry in the host. See [the host example](../README.md).
Historical recordings require the original engine archive, profile, world
identity, configuration and epoch.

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

`observe()` supplies flight, phase, contact point and surface ID (nearest within 90 m), clearance and recent events. `reset(initial)` validates a new episode and clears receipts. `advanceMotion(flight, glide, input, context)` is the allocation-light host entry point. The host supplies geometry, owns collision response and commits the returned candidate. The Agent runtime additionally checks each swept segment using BVH bounds and a continuous sphere/triangle time-of-impact test. A possible collision pauses before commit.

## Replay and snapshots

`exportReplay()` returns a JSON record with source digest, configuration, world digest and epoch, seed, full initial state specification, accepted commands, actual movement, blocked boundaries, events and a per-tick pose/velocity trace. `runReplay(record)` checks identity then compares all receipts and tick samples. A divergent trace reports its first unequal tick. Import is transactional. `captureSnapshot()` includes the input prefix and all current flight/controller state, including polynomial legs and timers. `restoreSnapshot(snapshot)` rebuilds the prefix and verifies the saved internal state before committing. Restoration costs time proportional to the recorded prefix. Storage grows with episode length. Coverage stalls are recorded external inputs. Resume against the same static collision geometry and fully available past trajectory.

`sceneColliders(root, names)` selects explicitly named static meshes from a loaded GLB. `createStaticWorld` copies these triangles, bakes translation, rotation and positive uniform scale, validates them and computes an ordered SHA-256 geometry identity. Static empty space is covered. Custom providers must check the entire requested ball and conservative sweep, supply stable surface IDs and bump their epoch on replacement. Unsupported transforms raise UNSUPPORTED_TRANSFORM; missing mesh layers and invalid triangles fail during setup. Dynamic geometry, streaming and arbitrary GLBs await separate acceptance.

JSON Schema is generated from the literal used for validation and TypeScript inference. Engine entry points export the types and `commandSchema`. Run the three executable recipes with `npm run agent`.

## v0.2 configuration and recovery

Pass `config` to createRuntime. Defaults are version `0.2`, bodyRadius 3.2 m, clearance 6 m, cruiseSpeed 66 m/s, boostSpeed 102 m/s, captureAcceleration 260 m/s² and emergencyAcceleration 560 m/s². Clearance must be at least radius + 1.6 m and at most 9 m. Cruise and boost lie in [34,116], with cruise ≤ boost. Capture and emergency budgets must be positive, ordered and at most 560. The resolved configuration is immutable and part of replay identity. Command JSON remains version `0.1`. Replay/snapshot imports require the exact source, profile and world. Use the v0.1.0 tag to verify earlier recordings.

The static adapter consumes every indexed triangle (or every position triple without an index), regardless of render drawRange or groups. It bakes a private mesh, hashes that collision data and builds the BVH over the same range. `sweepSphere(from,to,radius)` returns null or the earliest contact fraction, centre, closest point and surface ID. For a straight constant-speed step, multiply fraction by step duration for time. Curved motion uses subdivided chords with padding for acceleration.

The runtime pins both epoch and fingerprint. After a world change, explicitly reset or create a runtime. Query errors return WORLD_QUERY_FAILED and roll the entire batch/reset back. Retry with the same command ID once the provider recovers. `observeAgent()` returns a small decision record including suggestion, blocked reason and at most eight events. Capture planning reports BRAKING_LIMIT, TURN_LIMIT or NO_CLEAR_PATH when candidate plans fail. A safe alternative can still succeed. CURVATURE_BRAKING marks entry into a planning speed limit. A constrained active departure remains DETACHING and retries a preflighted exit; WAIT/CONTINUE_TO_EXIT can take several planning intervals. A new capture requires a new request.

All three v0.6.0 Starter downloads include the release tarball. The Minimal starter exercises strict TypeScript with public Three types. See [Getting started](START.md).

## Batch model pilot

Agent Starter provides npm run model -- record.json and node model.mjs --replay record.json. The default endpoint is DeepSeek with deepseek-flash and DEEPSEEK_API_KEY. JIELLIUQ_MODEL_URL takes a complete chat-completions URL and JIELLIUQ_MODEL a served model name. Custom authenticated endpoints use JIELLIUQ_MODEL_KEY. Use OPENAI_API_KEY only for api.openai.com. JIELLIUQ_OUTPUT_MODE accepts json_schema or json_object. Keep keys in the server process.

The pilot observes the current episode and chooses capture, none or release for 60, 90 or 120 ticks. The owner constructs the engine command. Invalid model outputs and transient transport failures get at most two retries. Each experiment is bounded to six decisions. Records include actions, receipts, served model, usage, timing and replay. Verification uses a fresh world and checks both trace and final observation. This task exercises surface intent with neutral steering.
