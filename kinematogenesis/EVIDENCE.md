Historical 0.7.0-alpha.1 instructions for Git revision 5b3446b only. Current SDK and Lab use the repository root. 旧版记录仅适用于 5b3446b，当前版本请参阅根目录。

# Preview scope and reproduction

The root build and historical gates continue to qualify 0.6.0. The staged package adds two TypeScript modules before generating a fresh SOURCE. It installs outside the checkout. See [the rigid API](README.md) and [the scripted starter](starter/demo.mjs). Use Node 24.24.0 and npm 11.21.3.

```sh
npm ci
node kinematogenesis/package.mjs
node kinematogenesis/verify.mjs
node kinematogenesis/lab.mjs
```

The browser check uses CHROME_BIN or a Playwright Chromium installation. Serve the resulting release/alpha/lab directory over HTTP. Artifacts include raw 600-step samples after 120 warm-up steps, captured at 48 and 102 m/s on a translating deck. Additional meshes are distant rotating obstacles. This measures broad-phase scaling on a finite scene, with 1, 8 or 32 bodies and 12 or 320 triangles per body. The heap delta includes retained logs. It is not a leak estimate.

## Collision witness and open cases

[Skimmer #76](https://github.com/styayur/Skimmer-Scraper/issues/76) retains an occupied-panel strike. Its [frozen test](https://github.com/styayur/Skimmer-Scraper/blob/2636dcaa7a807c978d745938744dfcfa00758907/tests/unit/surfacePatchGraph.test.ts#L246-L275) still expects a collision and shield impact. The standalone dynamics checks start a sphere at (0,6,0), radius 3.2 m and velocity (8,0,-68) m/s. The deck is 26 × 1 × 200 m translating at 8 m/s. The 10 × 22 × 12 m panel moves at 32 m/s from x = 0 or −18. The new runtime holds constant velocity under neutral input. It does not emulate Skimmer aerodynamics.

The no-panel and early-panel cases glide for 192 steps. The occupied case blocks at tick 75 before the analytical sphere contact at (46−3.2)/68 s. A separate, scripted climb changes input starting at tick 12. It demonstrates a feasible alternative on this fixture. No downstream closure or hardware acceptance is implied. Complex automatic junction decisions, dynamic streaming, full attitude, long-run memory bounds and the dynamic V2Wpro → Skimmer path remain open.

## Geometry and state

Rigid geometry is compiled once per revision into a local BVH. For a linear body chord b, pivot p, fixed-axis orientation R and angular rate ω, the local trajectory is q = Rᵀ(b−p). Its second derivative is bounded by |a| + 2|ω| max |b′−p′| + |ω|² max |b−p|. The velocity bound uses the endpoints and the distance bound includes |a| h²/8. The sweep expands the sphere by this derivative bound times the square of each subinterval duration divided by eight, plus a numerical tolerance. Reaching the subdivision cap keeps the larger margin. Contact velocity is evaluated at the actual witness. The controller admits only explicit transfers. Missing or discontinuous support enters recovery, with collision checks still active.

The flat-world compatibility checks use the 870 rows and fixed adapter from [V2Wpro #20](https://github.com/styayur/V2Wpro/pull/20) and the 0.6.0 release evidence. Only the package identity and import path are bound to the new archive. Re-run the frozen host tests including `verification/paired-motion.test.ts` and `verification/departure.test.ts` in clean installations before release. Do not transfer old replay qualifications.
