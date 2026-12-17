# Jielliuq development

Install with npm ci. Run npm run build, npm test and npm run agent before changing a release. Rebuild the static site with npm run build:lab. The independent low-level step lives in src/motion.ts. Keep the Agent command owner separate from browser frame delivery. Keep UI, storage, game rules and renderers out of core. Preserve attribution and the original Skimmer assertions.

Use the frozen Skimmer and V2Wpro commits in acceptance/baseline.json. Verify changed geometry or flight behavior against the original suites and downstream trace. Preserve the #96 input and 2.300 s release deadline. Record failures and uncovered domains separately. Motion-step p95 may regress at most 10% on the frozen paired test. Test first, publish the verified package bytes and record their hashes.

Start integrations from docs/START.md or llms.txt. Import only jielliuq and jielliuq/three. Keep one command owner per runtime and preserve world and configuration identity in replays. Keep inference credentials on the server. Test packages from outside the source tree.

## Documentation

Update the existing guide first. Keep commands, release limits and safety notes
consistent across English and Chinese READMEs. Check examples against the code
and published artifacts. Link to canonical architecture and release records.
Keep work logs, agent handoffs and historical checklists out of the README.
