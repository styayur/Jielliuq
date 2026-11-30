# Skimmer v0.11.0

Apply the binary patch to a clean worktree at `2636dcaa7a807c978d745938744dfcfa00758907`. It contains the tested npm tarball, its integrity in the host lockfile, source, attribution and the browser assertion for the actual package path. It changes the game's normal fixed-step entry for two asset digests only. Use `?motion=legacy` for the previous path. The host still owns controls, clock, geometry, shields, camera and scoring.

```sh
git worktree add --detach ../skimmer-genesis 2636dcaa7a807c978d745938744dfcfa00758907
cd ../skimmer-genesis
git am --3way /path/to/Jielliuq/integration/skimmer-v0.11.0.patch
npm ci
npm run typecheck
npm run build
npx playwright install chromium
npx playwright test surface-patch-glide -g "gallery with procedural"
```

The development worktree commit was `568d1d2875514e3d84eb0059485885340434a7e4`. Applying the patch can produce a different commit ID with identical contents. The fitted gallery and #96 use the same package tarball as the GitHub Release. The gallery report includes the GLB hash, controlled input edges and resulting motion. The browser test additionally observes the package version in the live document after the imported game has stepped. The game branch and package are distributed here as a patch; the upstream default branch retains its original controller.
