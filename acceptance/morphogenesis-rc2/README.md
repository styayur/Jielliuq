# Documentation repack for Morphogenesis

The RC.1 package from af4d1a95be5ecab0bc794b35a34c04a555096883 remains frozen. The RC.2 npm archive changes the package version, the two README files and AGENTS.md. No tag or registry publication is implied. Consumers can use package.json for the distribution version. Replay data continues to identify the RC.1 engine.

A trial that changed the exported VERSION failed the stock-motion authorization test in colorfulWorlds.test.ts. Changing the replay evidence to fit a documentation edit would invalidate the existing qualification. The build now checks the original source digest for this specific repack. CI reproduces both archives, checks both SHA-256 manifests and compares their unpacked payloads, including file modes. Any subsequent engine change requires a new version and qualification.

## Reproduction

Use Node 24.24.0 and npm 11.21.3. Run npm ci, npm run build and npm pack in separate clean checkouts of the frozen and candidate commits. Put both archives in release and run python verification/compare-docs-package.py. The local unit suite passed 56 tests. The agent replay, gallery release check and Lab build passed.

For the consumer run use Skimmer-Scraper 0104f7c975869a6b75d8add06587cfed03f6f8e4 and the harness in V2Wpro b39ffa9326e1a8de9993d780999a542639b30300 under acceptance/morphogenesis-current. Follow its installation instructions using v2w-stream 0.7.0-rc.7. Set MORPH_PROBES to a fresh output file and leave MORPH_COUNT unset. Repeat with the RC.2 archive installed in place of RC.1, changing only the Jielliuq archive name and digest in the test to the pair in this directory. Retain the VERSION and SOURCE assertions.

On Windows both runs passed all six tests. Each covered 29 seeds, three worlds and ten inputs per seed and world. All 870 probes passed in each run. The two full JSON records, including sampled paths, margins and transitions, were byte-identical. Both hashed to 24966b037e894024dea2e223843f46bdaf050ec79f8a6b6f2010484da94eac8a. This is a fixed-step simulation with no physical controller or frame rate qualification.
