# Continuity development contract

## Stable baseline

The tag v0.5.0 and main both resolved to c2bae2114a71617834477166b82ddcecc762ed23 on 12 December 2026. No Jielliuq issues or pull requests were open at the audit. The package and derived fixtures use AGPL-3.0-only; Three.js 0.187.0 and three-mesh-bvh 0.10.0 use MIT. Package identity in the published archive is separate from the hash of a downstream world. The lockfile pins the build and test tools. [Release and asset checksums](https://github.com/styayur/Jielliuq/releases/tag/v0.5.0) · [Attribution](../CREDITS.md)

Verify installs the locked dependencies, executes Vitest and builds TypeScript on Node 24. Main has required checks and PR review rules. Owner PRs can enter native auto-merge after leaving draft. Historical evidence records a paired fixed-step p95 ratio of 1.0917 against the frozen baseline. Its 90 candidate runs in Continuum District covered static geometry. The prior human waiver applied to the v0.5.0 release alone.

## Host boundary

The game owns the clock, the world epoch, the player's input and the final collision decision. The engine queries positions in a right-handed, Y-up, metre space at 120 Hz. The immutable physical package binds collision triangles with transforms, topology and spawn. Changing visual meshes or splats alone has no effect on these identities. A world swap invalidates all issued leases, accepted trajectories and pending captures before reopening queries.

Permission to use surface assistance requires both an implemented capability and a host-trusted qualification record for the exact physics assets, transform, engine source and profile. Treat supplied manifest features as requests. Keep unsupported features on the host's existing fallback. Preserve Legacy, including the current #96 disposition, until downstream qualification shows otherwise.

A lease pins collision data for the whole lifetime of a query or accepted route. Eviction must wait for every owner to release that exact generation. On a world reset the host discards pending work before installing the new generation. Visual and semantic loaders have independent lifetimes. Missing physics coverage rejects the proposed step.

## Frozen experiments

* [Skimmer #76](https://github.com/styayur/Skimmer-Scraper/issues/76) uses two translating meshes, a carrier moving 8 m/s and an occupied crossing moving 32 m/s. Record the minimum swept hull clearance, phase transitions and host shield outcomes under neutral input, together with the unoccupied controls. Rotation, deformation and arbitrary non-manifold intersections need separate witnesses.
* [Skimmer #96](https://github.com/styayur/Skimmer-Scraper/issues/96) uses seed 661077278, exact GLB SHA-256 `74d0528b124f07781d8883764dbd6ade07edfb98d5a102f3417eb23139fbe075`, the original cruise profile, capture edge at fixed-step boundary 30, release at boundary 276 and deadline 2.300 s. Report both the phase at the input boundary and the first committed FLIGHT step with continuous clearance. v0.5.0 preserved contact and reached FLIGHT at 2.558333 s. The original criterion and browser sample grid remain fixed.

Qualification requires the original assertions, paired performance gate, real downstream trajectories, integrated Web/Windows builds and the appropriate human/device evidence. Preserve failed attempts with their source identity. A source candidate can be packed for local cross-repository tests. Promote only separately qualified, immutable bytes to a formal release.
