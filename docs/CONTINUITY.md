# Continuity development contract

## Stable baseline

The tag v0.5.0 and main both resolved to c2bae2114a71617834477166b82ddcecc762ed23 on 12 December 2026. No Jielliuq issues or pull requests were open at the audit. The package and derived fixtures use AGPL-3.0-only; Three.js 0.187.0 and three-mesh-bvh 0.10.0 use MIT. Package identity in the published archive is separate from the hash of a downstream world. The lockfile pins the build and test tools. [Release and asset checksums](https://github.com/styayur/Jielliuq/releases/tag/v0.5.0) · [Attribution](../CREDITS.md)

Verify installs the locked dependencies, executes Vitest and builds TypeScript on Node 24. Main has required checks and PR review rules. Owner PRs can enter native auto-merge after leaving draft. Historical evidence records a paired fixed-step p95 ratio of 1.0917 against the frozen baseline. Its 90 candidate runs in Continuum District covered static geometry. The prior human waiver applied to the v0.5.0 release alone.

## Host boundary

The game owns the clock, the world epoch, the player's input and the final collision decision. The engine queries positions in a right-handed, Y-up, metre space at 120 Hz. The immutable physical package binds collision triangles with transforms, topology and spawn. Changing visual meshes or splats alone has no effect on these identities. A world swap invalidates all issued leases, accepted trajectories and pending captures before reopening queries.

Permission to use surface assistance requires both an implemented capability and a host-trusted qualification record for the exact physics assets, transform, engine source and profile. Treat supplied manifest features as requests. Keep unsupported features on the host's existing fallback. Preserve Legacy, including the current #96 disposition, until downstream qualification shows otherwise.

A lease pins collision data for the whole lifetime of a query or accepted route. Eviction must wait for every owner to release that exact generation. On a world reset the host discards pending work before installing the new generation. Visual and semantic loaders have independent lifetimes. Missing physics coverage rejects the proposed step.

## Hybrid World Foundation, protocol v1

| Boundary | Contract |
| --- | --- |
| World package | V2Wpro declares `v2w-hybrid-world` version 1. Asset IDs are unique within a manifest. SHA-256 uses 64 lowercase hexadecimal characters and covers the exact file bytes. The client verifies role, bounds, file length, digest and decoded format before use. |
| Frame and roles | Right-handed, metres, +Y up. Matrices use glTF column-major order. The first district has an identity world transform. The visual GLB and optional splats supply appearance. A dedicated static collision GLB supplies every physical triangle. A semantic declaration identifies a possible interaction. |
| Physical identity | Skimmer supplies the world ID, world version, unsigned 32-bit seed and actual collision and motion bytes. Jielliuq computes separate SHA-256 digests of those bytes, the collision transform and the spawn. Matrix values and the six spawn values are IEEE-754 binary64 little-endian, in field order, with negative zero written as positive zero. Spawn contains position followed by the point to face, each XYZ. |
| Motion capability | The Phase 1 candidate interprets only `static-surface` on fully resident finite static geometry. The host decodes and validates this geometry, checks the actual configuration and owns final sweep, coverage and collision decisions. The stock profile uses 120 Hz and a 3.2 m body radius. |
| Qualification record | The host looks up a reviewed `jielliuq-qualification/1` record packaged separately from the world. It binds the physical identity, stock profile, clock, radius, implementation version, source digest, capabilities and digest of a passing replay. V2Wpro can request a capability. Only a matching trusted record can authorize the new solver. |
| Surface identity and lease | Bind an opaque local surface ID to the current collision digest, chunk ID, generation and world epoch. Leases pin a generation for queries and accepted trajectories. Retirement closes admission and defers final disposal until the last owner releases. A reloaded generation never inherits an old handle. |
| World epoch and async completion | Skimmer owns a monotonically increasing safe integer epoch. Before switching, cancel pending loads and captures, discard accepted trajectories, then revoke the old pool and release its resources. A late completion can only dispose its own resources. The visual pool drains independently of physics. |
| Legacy fallback | Missing, malformed or mismatched qualification selects the game's Legacy implementation for an otherwise usable physical world. Missing mandatory physics closes admission to that world. Existing pinned engines retain their previous selection rules for their own worlds. Toggling Spark preserves the same physical identity, leases, spawn, save and solver. |

## Frozen experiments

* [Skimmer #76](https://github.com/styayur/Skimmer-Scraper/issues/76) uses two translating meshes, a carrier moving 8 m/s and an occupied crossing moving 32 m/s. Record the minimum swept hull clearance, phase transitions and host shield outcomes under neutral input, together with the unoccupied controls. Rotation, deformation and arbitrary non-manifold intersections need separate witnesses.
* [Skimmer #96](https://github.com/styayur/Skimmer-Scraper/issues/96) uses seed 661077278, exact GLB SHA-256 `74d0528b124f07781d8883764dbd6ade07edfb98d5a102f3417eb23139fbe075`, the original cruise profile, capture edge at fixed-step boundary 30, release at boundary 276 and deadline 2.300 s. Report both the phase at the input boundary and the first committed FLIGHT step with continuous clearance. v0.5.0 preserved contact and reached FLIGHT at 2.558333 s. The original criterion and browser sample grid remain fixed.

Qualification requires the original assertions, paired performance gate, real downstream trajectories, integrated Web/Windows builds and the appropriate human/device evidence. Preserve failed attempts with their source identity. A source candidate can be packed for local cross-repository tests. Promote only separately qualified, immutable bytes to a formal release.
