# Jielliuq 界流

Jielliuq simulates surface flight at 120 Hz. Guide a body into a glide, cross
a seam and release it into free flight. Run the same motion in Node.js or
explore it in the browser.

[Fly](https://styayur.github.io/Jielliuq/) · [Latest stable release](https://github.com/styayur/Jielliuq/releases/latest) · [Integration guide](docs/START.md) · [Changelog](CHANGELOG.md) · [简体中文](README.zh-CN.md)

## Geodesia 0.11.0

[Fly the ridge](https://styayur.github.io/Jielliuq/?experiment=13&lang=en).
Switch between **Preview** and **Fixed** to compare the load through a bend.
Press **I** and open **Geodesic experiment** to compute distances on a cylinder.

To use this version in your project, download `jielliuq-0.11.0.tgz` from
[v0.11.0](https://github.com/styayur/Jielliuq/releases/tag/v0.11.0) and run
`npm install ./jielliuq-0.11.0.tgz` from the directory containing the archive.
Keep each recording with the SDK that created it.

The [builder](https://styayur.github.io/Jielliuq/?view=builder) imports a
static GLB, lets you test a flight and exports the settings or a Vite project
with your model. Try the [Agent experiment](https://styayur.github.io/Jielliuq/?view=agent)
or use Skimmer's original camera and controls in
[Gallery](https://styayur.github.io/Jielliuq/skimmer/?course=gallery) or
[Helix](https://styayur.github.io/Jielliuq/skimmer/?course=helix).

## Dynamis 0.12.0

To try the tidal bridge, build the Lab from the
[0.12.0 source](https://github.com/styayur/Jielliuq/tree/v0.12.0) using the
commands below. Select **Dynamis**, then press **B** for **Split gates** or
**Visibility limit**. See [moving surfaces](docs/GEOMETRY.md) and
[adaptive control](docs/ADAPTIVE.md) for supported motions and refusal cases.

## Run the Lab

Use Node.js 24.24, npm 11 and Python 3 from the repository root.

```sh
npm ci
npm run build
npm test
npm run agent
npm run lab
```

For a static build, run `npm run build:lab`. The site is written to
`modelscope-upload/`. For the bridge example without a browser, run
`node examples/geometric/bridge.mjs` after building the 0.12.0 SDK.

## Earlier releases

The [0.10 SDK guide](docs/START.md#geometric-intelligence--0100) covers
experimental surface queries, bounded prediction and a moving-obstacle example.

### Kinematogenesis 0.7.0

Download the SDK from [v0.7.0](https://github.com/styayur/Jielliuq/releases/tag/v0.7.0)
and run `npm install ./jielliuq-0.7.0.tgz`. See [rigid motion, host clocks,
local planning and V2Wpro](docs/RIGID.md). In the Lab, **B** opens the library,
**X** opens the inspector and **I** opens help. In a Skimmer build with Migration
Deck, use `?motion=kinematogenesis&region=migration`. The default worlds keep
their original solvers.

### Streamed static worlds · 0.6.0 Morphogenesis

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

[API and replays](docs/API.md) · [Skimmer](integration/README.md) · [Static route evidence](acceptance/stable) · [Credits](CREDITS.md) · [AGPL-3.0-only](LICENSE)
