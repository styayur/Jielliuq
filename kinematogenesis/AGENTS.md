Historical 0.7.0-alpha.1 instructions for Git revision 5b3446b only. Current SDK and Lab use the repository root. 旧版记录仅适用于 5b3446b，当前版本请参阅根目录。

Jielliuq 0.7.0-alpha.1 provides createRigidWorld and createRigidRuntime from jielliuq.
At 5b3446b, read kinematogenesis/README.md in the source tree. The alpha
build copies it to docs/RIGID.md inside the package.
Use one host clock, 120 Hz and a finite immutable world.
Keep the 0.6.0 replay baseline on its original package. Run the alpha checks on a separate install.
To reproduce this build from its Git source, run npm ci, node kinematogenesis/package.mjs,
then node kinematogenesis/verify.mjs. Production admission has not changed.
