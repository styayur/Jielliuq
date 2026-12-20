# Jielliuq 界流

A 120 Hz surface flight kernel for static triangle meshes. Simulate capture,
gliding, transfers and release in Node.js or fly the same model in a browser.

[Fly](https://styayur.github.io/Jielliuq/) · [Import a GLB](https://styayur.github.io/Jielliuq/?view=builder) · [Integration guide](docs/START.md) · [简体中文](https://github.com/styayur/Jielliuq/blob/main/README.zh-CN.md)

The builder exports settings or a Vite project with your model. Press **I**
in flight for diagnostics. For the original Skimmer camera and controls, try
[Gallery](https://styayur.github.io/Jielliuq/skimmer/?course=gallery) or
[Helix](https://styayur.github.io/Jielliuq/skimmer/?course=helix).

## Run the Lab

Use Node.js 26, npm 11 and Python 3 from the repository root.

```sh
npm ci
npm run build
npm test
npm run agent
npm run lab
```

## Streamed static worlds · 0.6.0 candidate

The unpublished candidate uses 0.6.0 for the package, exported VERSION and replay identity. Use the [new records](acceptance/stable) with this build. Replay RC.1 and the [RC.2 documentation repack](acceptance/morphogenesis-rc2) with their original archives. Never relabel an old recording.

This checkout is a candidate. Check the [published release](https://github.com/styayur/Jielliuq/releases/latest)
separately. The host owns the clock, tile loading, collision response and shields.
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

[API and replays](docs/API.md) · [Skimmer](integration/README.md) · [Candidate replays](acceptance/morphogenesis) · [Credits](CREDITS.md) · [AGPL-3.0-only](LICENSE)
