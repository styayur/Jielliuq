# Playable Skimmer integration · Jielliuq 0.3.0

To play the historical build, download `skimmer-jielliuq-0.3.0.zip` and `SHA256SUMS.txt` from [Jielliuq v0.3.0](https://github.com/styayur/Jielliuq/releases/tag/v0.3.0). Check the ZIP against the manifest, extract it and serve the directory containing `index.html` over localhost or HTTPS. For example, run `python3 -m http.server 8800 --bind 127.0.0.1` in that directory.

Open `http://127.0.0.1:8800/?course=gallery` or `http://127.0.0.1:8800/?course=helix`. Start the flight and press Space to request surface capture. A second press releases the pilot's request, including after an automatic recovery. Keyboard, camera, gamepad, HUD and shield remain Skimmer's. The bounded package path is selected by immutable SHA-256 identities for the gallery, helix and original #96 S-curve. Other assets keep the host path. Add `&motion=legacy` for comparison.

## Rebuild from source

Use a [Jielliuq v0.3.0 checkout](https://github.com/styayur/Jielliuq/tree/v0.3.0) and [Skimmer-Scraper v0.11.0](https://github.com/styayur/Skimmer-Scraper/tree/2636dcaa7a807c978d745938744dfcfa00758907) in sibling directories. The patch contains the release tgz, host lockfile, static assets and corresponding source changes. Run these commands from the **Skimmer-Scraper** repository root. Replace `../Jielliuq` with your v0.3.0 directory if needed.

```sh
git worktree add --detach ../skimmer-jielliuq 2636dcaa7a807c978d745938744dfcfa00758907
cd ../skimmer-jielliuq
git apply --index ../Jielliuq/integration/skimmer-v0.11.0.patch
git commit -m "Apply Jielliuq 0.3 finite-world integration"
npm ci
npm run typecheck
npm run build
npx playwright install chromium
npx playwright test surface-patch-glide -g "gallery with procedural|helix with kite-w"
```

To package the integration, switch to the **Jielliuq v0.3.0** repository root after building the patched host. The release script checks that the host build comes from a clean commit and that its vendored SDK matches the package byte for byte.

```sh
npm ci
npm run build
npm run build:lab
python scripts/release.py --skimmer ../skimmer-jielliuq
```

This packages the core, Lab and playable Skimmer and adds the game to `modelscope-upload/skimmer/`. Source and licenses for the upstream game are in its v0.11.0 repository and bundled notices.
