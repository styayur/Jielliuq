# Surface Flow 0.5.0 · candidate / 候选

Surface Flow follows continuous finite static surfaces through changing normals, concave and convex transitions, walls and inverted sections. The planner searches supported continuations, anticipates curvature and braking distance, preserves tangential momentum, and checks swept hull clearance. The host still owns the 120 Hz clock, input, collision outcomes and presentation. Use the existing `advanceMotion` integration; do not add another runtime that updates the same aircraft.

连续体内核通过支撑面搜索、曲率预测、提前制动和扫掠净空检查处理连续曲面。跟随加速度上限为 230 m/s²，目标 jerk 为 2400 m/s³；碰撞净空和曲率安全可能要求覆盖 jerk 目标，诊断会明确记录 `COLLISION_CLEARANCE` 或 `SURFACE_CURVATURE`，不能把目标值当作所有情况下的硬性上限。

## Capability identity / 能力身份

`MOTION_CAPABILITIES.surfaceFlow` includes the hull envelope, clearance, speed range, acceleration budgets, braking, planning frequency and handoff duration. Its version and normalized source digest bind V2Wpro predictions to this implementation. Export the built contract with:

```sh
npm run build
node scripts/export-capabilities.mjs surface-flow-capabilities.json
```

The contract is a design input, not an asset certificate. Accept an asset only after exact-byte replay, full swept collision checks and downstream integration. Changed geometry, transforms, variants, dynamic scenes and infinite streaming worlds require separate validation. Skimmer keeps Legacy Flight and `?motion=legacy` for comparison and fallback.

## Diagnostics / 诊断

`inspectMotionState` reports phase age, capture rejection, speed limit, contact-loss reason, planning depth, predicted curvature, acceleration, jerk and continuity overrides. Read it after the host resolves collisions. Presentation may consume these observations but must not change physics state or mark a release successful before the solver completes it.

`requestSurface(state, 'capture' | 'release')` preserves player intent. Release retains momentum and turns toward the pilot's free-flight direction at bounded rates. It may take longer than 0.25 s to align velocity and attitude; 0.25 s is a minimum handoff duration, not a promise of immediate FLIGHT.

## Evidence and limits / 证据与限制

The joint protocol freezes development seeds 334458, 661077278 and 260604, and independent holdout seeds 290719, 918273, 473209 and 740321. Rule 7's original Continuum District has 18 measured routes including seven connections. Earlier rule 5 and rule 6 failures remain part of the experiment history. Node motion experiments are separate from Skimmer rendering, hardware and human qualification.

Issue #96 remains unresolved and excluded from the supported asset set. Keep GLB SHA-256 `74d0528b124f07781d8883764dbd6ade07edfb98d5a102f3417eb23139fbe075`, seed 661077278, `cruise`, `lb4-release36-cruise-yaw`, 120 Hz and the 2.300 s deadline. The current candidate keeps contact but reaches FLIGHT at 2.558333 s; it does not meet that deadline. Earlier Legacy and 0.3/0.4 traces remain authoritative baselines. Do not substitute an easier asset or an earlier synthetic state.

Cross-runtime bitwise equality remains unproven. Replays retain their original package version, source fingerprint, geometry identity and inputs. This candidate has no real-GPU or human-flight qualification claim; Aperture's one-release waiver does not apply.
