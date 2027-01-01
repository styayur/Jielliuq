# Source and licensing

Jielliuq and its Skimmer-derived code and test fixtures are distributed under AGPL-3.0-only. The license text is included in LICENSE. Source lineage is pinned to [Skimmer-Scraper v0.11.0, styayur and contributors](https://github.com/styayur/Skimmer-Scraper/tree/2636dcaa7a807c978d745938744dfcfa00758907). The original paths and SHA-256 digests are recorded in acceptance/baseline.json.

The flight model, control defaults, surface trajectory planner, patch graph, glide state machine, fixed step, math, spatial contract and chunk BVH adapter derive from that revision. Changes include ESM imports, removing host-only settings/storage and world-generation types, and assigning stable content-based geometry IDs to immutable static colliders. The wall/galleries, regression inputs and original assertions derive from the frozen Skimmer tests. The GLB in the Lab comes from its surface-glide acceptance fixtures. Jielliuq adds the public command contract, runtime, recording, static adapter, diagnostics and Lab.

Three.js and three-mesh-bvh are MIT licensed. Their licenses ship with the static distribution. V2Wpro contributes the MIT-licensed generator and #96 reference asset identity at [v0.4.0](https://github.com/styayur/V2Wpro/tree/241bd0eec72439d77a43e8d289cc29c714bf0e4e). The source package uses npm dependencies with their respective notices. Build/test tools are recorded in package-lock.json.

The v0.2 finite-world demo distributes Skimmer's original gameplay and bundled third-party notices under skimmer/. The gallery and helix are frozen upstream fixtures. Jielliuq adds swept-sphere contact, transactional control and the static course integration.
