# Playable Skimmer integration · Jielliuq 0.2.0

Open the [gallery](https://styayur.github.io/Jielliuq/skimmer/?course=gallery) or [helix](https://styayur.github.io/Jielliuq/skimmer/?course=helix), start the flight, and press Space to request surface capture. A second press releases the pilot's request, including after an automatic recovery. Keyboard, camera, gamepad, HUD and shield remain Skimmer's. The bounded package path is selected by immutable SHA-256 identities for the gallery, helix and original #96 S-curve. Other assets keep the host path. Add `&motion=legacy` for comparison.

The patch applies to upstream Skimmer-Scraper v0.11.0 at `2636dcaa7a807c978d745938744dfcfa00758907`. It contains the release tgz, host lockfile, static assets and corresponding source changes. The release ZIP is an already-built static site. Serve it through localhost or HTTPS.

```sh
git worktree add --detach ../skimmer-jielliuq 2636dcaa7a807c978d745938744dfcfa00758907
cd ../skimmer-jielliuq
git apply --index /path/to/Jielliuq/integration/skimmer-v0.11.0.patch
git commit -m "Apply Jielliuq 0.2 finite-world integration"
npm ci
npm run typecheck
npm run build
npx playwright install chromium
npx playwright test surface-patch-glide -g "gallery with procedural|helix with kite-w"
```

Build Jielliuq with `npm ci`, `npm run build`, `npm run build:lab`. From its repository root, run `python scripts/release.py --skimmer ../skimmer-jielliuq` after building the patched, committed host. This packages the core, Lab and playable Skimmer, checks vendor package equivalence, and adds the game to modelscope-upload/skimmer. Source and licenses for the upstream game are in its v0.11.0 repository and bundled notices.
