# Morphogenesis 0.6.0 candidate

No stable tag, distribution or deployment is implied. The candidate is for
joint verification. The package, exported VERSION and jielliuq-input/1
recordings use 0.6.0. SOURCE covers the normalized, sorted TypeScript source
excluding the generated identity. SHA256SUMS covers the complete archive.
A replay also verifies world fingerprint, epoch, profile and configuration.

Rebuild the historical RC.1 and RC.2 at the revisions in the Verify workflow.
RC.2 was a documentation repack and deliberately runs the RC.1 runtime.
Keep old recordings with their original archive. For a new run use Node 24.24.0
and npm 11.21.3, run npm ci, npm run build, npm test, npm run agent and npm run
verify:worlds with the pinned V2Wpro checkout. Compare the two fresh release
directories using verification/compare-replays.mjs. The new admission records
cover only the arrival and two stock routes in the pinned physical assets.
The recorded recovery exercises are separate from route admission.

The frozen host and source-mapped suites each passed 59 checks. Use
[the original instructions](../morphogenesis/README.md) with the candidate
archive installed in a separate 2636dcaa checkout. Three unchanged paired
runs checked full state equality before timing, then measured 15 pairs after
four warmups. Raw CPU microseconds and the original 10% threshold are in
paired-1.json through paired-3.json. Early RC failures remain in the original tree.

The [host trial](https://github.com/styayur/Skimmer-Scraper/pull/140) keeps
production admission unchanged. The [five-heading test](departure.json)
covers every committed chord. The [Chromium trace](skimmer-96.json) records
the original 64 ms emulated LB schedule, two companions, layout, import,
reload and return to the city. Recovery precedes the second input. This is
safe exit after loss of support, with no active release on the original run.
The issue remains open. [Flight frame](skimmer-96.png)

Use the upstream producer's tools/check-morphogenesis.js with the original
RC.2 probe JSON and a separate host checkout. To repeat the comparison run
`node verification/frozen.mjs ORIGINAL_JSON NEW_JSON`. [Joint results](joint.json)
bind the three archives, candidate host and full probe digests. Scope excludes
dynamic surfaces, physical input and human flight. The last two require
independent acceptance on the target builds before release.

## Acceptance controls

The normal and trial previews share Skimmer commit c080ee42. On the
[normal path](skimmer-96-legacy.json), the original S-curve diagnostic
still reports RECOVERY at 2.300 s and first samples FLIGHT at 2.367 s.
The candidate-only assertion correctly rejects this negative control.
The 53 trial samples agree across a clean build and the extracted web ZIP.
The [15 additional traces](control-traces.json.gz) use the unchanged
historical layouts, SHA-256 values, LB schedules, companion counts and
downstream scoring function. The V2Wpro generator at 03c1bca5 reproduced
every GLB hash. All ten mandatory ribbons glided through release and all
five open-air cases rejected capture. These exercise the Legacy fallback.

With both repositories installed, serve the Skimmer trial at URL. Run
the following from Jielliuq with Playwright Chromium available. Use
absolute paths to the two checkouts and a fresh output directory.

    python verification/skimmer-controls.py HOST PRODUCER URL NEW_OUT

For the separate static Lab, after building the package and site, run
`node verification/packaged-lab.mjs`. Set CHROME_BIN to a local Chrome
executable if Playwright Chromium is unavailable. An optional first
argument selects an extracted Lab directory. The two browser suites
retain the actual downloads, diagnostics and project rebuild report
under release/lab-checks.
