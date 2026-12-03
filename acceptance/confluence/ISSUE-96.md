# Issue #96: retained limitation and exact-tick comparison

The original asset SHA-256 is `74d0528b124f07781d8883764dbd6ade07edfb98d5a102f3417eb23139fbe075`. Seed 661077278, cruise profile, input `lb4-release36-cruise-yaw`, 120 Hz and the 2.300 s deadline remain unchanged. The 64 ms browser sample boundaries map capture to fixed step 30 and release to fixed step 276.

| Transition | Legacy | Published 0.3.0 with paired host intents | Confluence source |
| --- | --- | --- | --- |
| ATTACHING | tick 31, 0.258333 s | same | same |
| GLIDING | tick 84, 0.700000 s | same | same |
| REACQUIRE | tick 239, 1.991667 s | same | same |
| RECOVERY | tick 249, 2.075000 s | same | same |
| FLIGHT | tick 279, 2.325000 s | tick 250, 2.083333 s | same as 0.3.0 |
| First browser-grid FLIGHT sample | 2.366667 s | 2.108333 s | 2.108333 s |
| Phase at release boundary | RECOVERY | FLIGHT | FLIGHT |

Legacy requires the 0.25 s recovery handoff even when velocity and attitude have already matched free flight. Its fixed-step handoff is 2.325 s; 2.366667 s is the first subsequent browser sample, not the precise transition time. The 0.3.0 solver already permits recovery handoff after matching the pilot motion and verifying the coast envelope. Confluence does not invent an earlier state or change this solver.

The original `flight_bench_metrics.py` computes `safeExit` from captured motion, prior contact loss, **FLIGHT at the release boundary**, no impact and no sampled intrusion. Legacy is still in RECOVERY at that boundary, so `safeExit=false`. `activeRelease=false` is a separate result: the aircraft is not GLIDING at the release boundary and never enters DETACHING afterward. Zero shield impacts alone satisfies neither condition. Contact loss begins before the player's release and remains an unresolved continuity limitation.

`issue96-schedule-1.json` retains the first diagnostic experiment. Its numeric JSON traces are exactly equal between 0.3.0 and candidate; the initial Vitest object comparison failed because vectors originate from separate package module instances. The follow-up compares their complete serialized data exactly, without changing a motion tolerance, input, deadline or production assertion.

All original browser records remain intact, including `issue96-aperture-rerun1.json`, `../issue-96-baseline.json`, `../issue-96-package.json` and `../v020/issue96.json`. The historically named package record was produced by Skimmer `67fba72437876d21a8d98d6a1b8d69cd10ac76ec` and has the Legacy recovery trace. Its filename alone does not prove which engine executed.

The follow-up `issue96-schedule-2.json` passed the exact serialized trace comparison and retained the same fixed ticks, inputs, asset hash and deadline. Its three sample files are separate from the initial experiment.

The motion-only reconstruction verifies every chord against the original collision geometry. It is not a new browser shield, physical controller or GPU measurement. Skimmer's unchanged Legacy core matches the historical trace within floating-point reconstruction error (maximum position error below 2e-13 m). Actual imported #96 remains on Legacy; explicit `motion=legacy` also preserves fallback.

Disposition: pre-existing unsupported-asset limitation, not a newly enabled supported route. Do not add this hash to the host allowlist. Retain it as a priority Continuum research case after Aperture release. Supported gallery/helix, collision, input, lifecycle and full candidate regression gates remain independent and mandatory.
