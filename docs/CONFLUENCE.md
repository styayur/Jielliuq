# Confluence 0.4.0 candidate · 主线宿主集成

This candidate adds a public host capability contract, explicit surface intents and read-only motion diagnostics. Skimmer consumes the packed package through its main fixed-step loop. It retains ownership of input, collision outcomes, shields, score isolation, camera and audio. This is not a new geometry support claim.

本候选新增宿主能力契约、显式捕获/释放命令与只读运动诊断。Skimmer 在主线固定步循环消费打包依赖，继续拥有输入、碰撞结果、护盾、成绩隔离、镜头与音效。此次不扩大已验证几何范围。

## One owner / 单一所有者

Use `assessMotionCompatibility` before selecting the package path. Its host contract is finite static geometry, right-handed Y-up meters, 120 Hz and a 3.2 m body envelope. `assetVerified` means the host has independently accepted the exact geometry; it is not proof supplied by this predicate. A changed asset, transform, motion or unverified envelope must fall back or undergo new acceptance.

Call `requestSurface(state, 'capture' | 'release')` only on an input edge, then call `advanceMotion` exactly once per fixed step. Releasing an already recovered `FLIGHT` state does not accidentally arm capture. Repeated capture requests do not detach an attached aircraft. The function delegates real departure and recovery to the existing motion solver; it never advances time or forces `FLIGHT`. A host with paired toggle edges must retain its input intent separately from the solver's automatic recovery.

`inspectMotionState` observes phase age, braking, capture rejection, contact loss, pending release and retry time. It neither advances nor changes motion. `createRuntime().observe().motion` exposes the same diagnostics. The standalone runtime owns its own stepping and collision checks; do not run it alongside a separate host stepper on the same state.

显式 release 在自动恢复完成后保持自由飞行，不会误触发二次捕获。诊断不等于安全认证：`contactLost`、`releasePending` 和实际相位必须结合碰撞及净空证据判断。

## Compatibility and limitations / 兼容与限制

- Skimmer enables only its independently verified, unchanged gallery and helix hashes. Other assets, modified geometry, dynamic worlds and infinite streamed cities retain Legacy Flight.
- Issue #96's original S-curve remains excluded. Keep seed 661077278, `lb4-release36-cruise-yaw`, the original GLB hash and the 2.300 s deadline. Historical `safeExit=false` and failed traces are retained. Earlier recovery alone does not prove successful continuous glide or player-requested departure.
- Motion equations are unchanged from 0.3.0. New host integration and diagnostics must pass paired traces and downstream tests; no new surface-flow capability is claimed.
- Replay identity includes version and source fingerprint. Verify old recordings with their original package. Cross-runtime bitwise equality remains unproven.

The 0.4.0 version is a candidate until joint acceptance, protected CI and immutable package-byte verification are complete. Do not represent a locally packed candidate as an already published release.
