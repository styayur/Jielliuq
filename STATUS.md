# SDK verification history

For the [Dynamis SDK and installation guide](.github/README.md#sdk-0120),
see the [0.12.0 release](https://github.com/styayur/Jielliuq/releases/tag/v0.12.0).
The checks below describe earlier versions. Reproduce each result with its
original source, archive and recording.

The installed-package check compares the entire npm archive with a pinned
SHA-256. This includes the root READMEs and the guides under `docs/`.
For changes to the GitHub project overview alone, edit
[`.github/README.md`](.github/README.md) and verify that the SDK archive
still matches the release.

# Kinematogenesis · 0.7.0

The [0.7.0 package](https://github.com/styayur/Jielliuq/releases/tag/v0.7.0) introduced the [rigid API](docs/RIGID.md).
Build with `npm ci`, `npm run build`, `npm test`, `npm run agent`, and `npm run build:lab`.
Use `node verification/rigid-consumer.mjs` for the installed package,
`node verification/scenarios.mjs` for full trajectories and
`node verification/spatial.mjs` for Chromium. See [scope and limits](docs/RIGID.md). Historical entries below describe their respective releases.
The alpha packaging and acceptance instructions below apply to commit 5b3446b598d82a531770d4fb7c663eac19794fd3.

# Kinematogenesis preview

[Independent 0.7.0-alpha.1 build](kinematogenesis/README.md) · [中文](kinematogenesis/README.zh-CN.md) · [Tests and limitations](kinematogenesis/EVIDENCE.md)

At the preview commit, the root package still built the reproducible 0.6.0 release. Build the experimental package with `node kinematogenesis/package.mjs` after `npm ci`. The preview adds finite rigid motion and is excluded from production admission.

# Morphogenesis 0.6.0

[Release scope and exceptions](acceptance/stable/RELEASE.md) · [Reproduction](acceptance/stable/README.md) · [Downloads](https://github.com/styayur/Jielliuq/releases/tag/v0.6.0)

The sections below describe earlier versions.

# Colorful Worlds Alpha

See [qualification scope and reproduction](docs/COLORFUL-WORLDS.md) and [world records](acceptance/colorful-worlds). The following Phase 1 results describe the historical development build.

# Continuity Phase 1

The independent engine candidate is `0.6.0-alpha.1`. The reviewed architecture branch is `73d9164698ea129cbbd3a01f569ff38e45b89b89`. Consumers use the new admission API only for verified finite static collision. The existing static API and legacy engines remain available. [Host contract](docs/CONTINUITY.md)

| Check | Result |
| --- | --- |
| TypeScript package build | PASS |
| Vitest | PASS, 50 tests across seven files |
| Agent example | PASS, 240 fixed steps and replay |
| Frozen gallery release | PASS, release requested at boundary 156, free flight at tick 268, final tick 396 |
| Vertical Core arrival, seed 11 | PASS, 360 steps at 120 Hz against 72 real collision nodes, including five glide surfaces |
| Route lifetime | PASS, retire closed admission while the active route retained its surface; final release disposed the generation once |
| Historical oblique S-curve deadline and moving intersections | OPEN, outside this change |
| Human flight, physical controller, Radeon 780M, Web and Windows | Tracked by the consuming game; independent engine replay covers simulation only |

The Vertical Core replay captured at tick 1, entered GLIDING at tick 59, released at tick 121 and reached FLIGHT at tick 151. All committed chords passed the 3.2 m sweep. Minimum sampled centre-to-surface distance above the hull radius was 2.95843 m. Replaying all 360 positions, velocities, attitudes and receipts matched exactly in the same runtime. The physical record binds the package seed, source, collision GLB, motion data, spawn and transform. Its scope is the stock arrival trajectory. [Replay](acceptance/vertical-core-phase1/replay.json) · [Results](acceptance/vertical-core-phase1/evidence.json) · [Qualification](acceptance/vertical-core-phase1/qualification.json)

The developer package SHA-256 is `15c4716161f8cde397a16ec1a8bbc6923e02a564674a04aa4405b2cfe0c023f4`. Rebuild with the locked Node dependencies. Supply a generated seed-11 district and a new results directory to the verifier. Reproducing the tested exchange requires the collision and motion hashes in the qualification file. The verifier checks these resources against the manifest, loads the game world's dedicated GLB and emits new evidence.

```sh
npm ci
npm run build
npm test
npm run agent
node verification/gallery-release.mjs
node verification/district-replay.mjs /path/to/vertical-core/manifest.json /path/to/new-output
npm pack
```
