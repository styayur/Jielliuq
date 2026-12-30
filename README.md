# Jielliuq 界流

Jielliuq simulates surface flight at 120 Hz on static meshes, streamed worlds and rigid surfaces. Simulate capture,
gliding, transfers and release in Node.js or fly the same model in a browser.

[Fly](https://styayur.github.io/Jielliuq/) · [Import a GLB](https://styayur.github.io/Jielliuq/?view=builder) · [Integration guide](docs/START.md) · [简体中文](README.zh-CN.md)

The builder exports settings or a Vite project with your model. Press **I**
in flight for diagnostics. For the original Skimmer camera and controls, try
[Gallery](https://styayur.github.io/Jielliuq/skimmer/?course=gallery) or
[Helix](https://styayur.github.io/Jielliuq/skimmer/?course=helix).

## SDK 0.10.0

Download `jielliuq-0.10.0.tgz` from [v0.10.0](https://github.com/styayur/Jielliuq/releases/tag/v0.10.0). Put it in your project root and run `npm install ./jielliuq-0.10.0.tgz`.

Surface queries and bounded prediction are experimental. The [SDK guide](docs/START.md) walks through the moving-obstacle example. Check the [geometry and replay limits](docs/GEOMETRY.md) before integrating the SDK. Replay archived recordings with their original engine.

## Run the Lab

Use Node.js 24.24, npm 11 and Python 3 from the repository root.

```sh
npm ci
npm run build
node examples/geometric/node.mjs
npm test
npm run agent
npm run lab
```

## Kinematogenesis 0.7.0

From the 0.7.0 source tree, run `npm ci && npm run build && npm run lab` with Node 24. The root SDK includes
[rigid motion, host clocks, local planning and V2Wpro](docs/RIGID.md).
Open the experiment library with B and the inspector with X. I opens help.
Existing static entry points and the previous builder remain available.
Install `npm install ./jielliuq-0.7.0.tgz` from [v0.7.0](https://github.com/styayur/Jielliuq/releases/tag/v0.7.0). Skimmer keeps its default solvers. Use `?motion=kinematogenesis&region=migration` in a build with Migration Deck. Replay older recordings on their original SDK.

## Streamed static worlds · 0.6.0 Morphogenesis

Morphogenesis uses 0.6.0 for the package, exported VERSION and replay identity. Use the [new records](acceptance/stable) with this build. Replay RC.1 and the [RC.2 documentation repack](acceptance/morphogenesis-rc2) with their original archives. Never relabel an old recording.

Install `npm install ./jielliuq-0.6.0.tgz` from the [versioned release](https://github.com/styayur/Jielliuq/releases/tag/v0.6.0).
The host owns the clock, tile loading, collision response and shields.
Use right-handed Y-up coordinates in meters and a 3.2 m body radius.

```js
import { advanceStreamMotion } from 'jielliuq'

function tick(flight, glide, input, world, settings, worldUp) {
  const step = advanceStreamMotion(flight, glide, input, {
    world, settings, worldUp, bodyRadius: 3.2
  })
  if (step.status === 'uncovered') return waitForTiles()
  return resolveContact(step.candidate, step.clear)
}
```

Supply both callbacks and synchronous world queries (`queryNearest`, `queryGlide`,
`queryGlideAhead`, `isGlideVolumeCovered`, `glideChordClear`). Retry the same
input after missing tiles load. Keep logical surface IDs across seams and replace
geometry IDs on changes. Always check solid collisions after the chord test.
Dynamic geometry is outside the verified scope.

Skimmer's separate Morphogenesis build pairs this engine with v2w-stream
0.7.0-rc.7 for three static themes. Its regular build keeps the existing
admissions. The original S-curve recovers before the second LB input after
losing contact. See the [release scope and exceptions](acceptance/stable/RELEASE.md).

[Latest release](https://github.com/styayur/Jielliuq/releases/latest) · [API and replays](docs/API.md) · [Skimmer](integration/README.md) · [Static route evidence](acceptance/stable) · [Credits](CREDITS.md) · [AGPL-3.0-only](LICENSE)
