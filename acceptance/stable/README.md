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
\`node verification/frozen.mjs ORIGINAL_JSON NEW_JSON\`. [Joint results](joint.json)
bind the three archives, candidate host and full probe digests. Scope excludes
dynamic surfaces, physical input and human flight. The last two require
independent acceptance on the target builds before release.
