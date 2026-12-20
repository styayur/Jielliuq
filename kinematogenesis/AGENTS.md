Jielliuq 0.7.0-alpha.1 provides createRigidWorld and createRigidRuntime from jielliuq.
Read docs/RIGID.md. Use one host clock, 120 Hz and a finite immutable world.
Keep the 0.6.0 replay baseline on its original package. Run the alpha checks on a separate install.
To reproduce this build from its Git source, run npm ci, node kinematogenesis/package.mjs,
then node kinematogenesis/verify.mjs. Production admission has not changed.
