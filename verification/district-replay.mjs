// Run from a built checkout against a V2Wpro seed-11 package validated by its compiler.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createRuntime, MOTION_CAPABILITIES, NEUTRAL_INPUT, negotiateMotionCapabilities,
  observeStaticIdentity, SurfaceLeasePool } from 'jielliuq';
import { createStaticWorld, sceneColliders } from 'jielliuq/three';

const [manifestFile, output] = process.argv.slice(2);
assert(manifestFile && output, 'Usage: node verification/district-replay.mjs MANIFEST NEW_OUTPUT_DIR');
const manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
assert.equal(manifest.format, 'v2w-hybrid-world');
assert.equal(manifest.version, 1);
assert.equal(manifest.worldId, 'kinetic-metropolis');
assert.equal(manifest.seed, 11);
assert.deepEqual(manifest.motion, { profile: 'stock', required: ['static-surface'] });
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
async function physicalResource(role, extension) {
  const matches = manifest.assets.filter(asset => asset.role === role);
  assert.equal(matches.length, 1);
  const [asset] = matches;
  assert(asset.required && /^[a-f0-9]{64}$/.test(asset.sha256));
  assert.equal(asset.uri, 'assets/' + asset.sha256 + '.' + extension);
  const bytes = await readFile(join(dirname(manifestFile), asset.uri));
  assert.equal(bytes.length, asset.byteLength);
  assert(bytes.length <= 16 * 1024 * 1024);
  assert.equal(digest(bytes), asset.sha256);
  return { bytes, asset };
}
const [collision, motion] = await Promise.all([physicalResource('collision', 'glb'), physicalResource('motion', 'json')]);
const identity = await observeStaticIdentity({ ...manifest, collisionBytes: collision.bytes, motionBytes: motion.bytes,
  transform: collision.asset.transform });
const bytes = collision.bytes;
assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
assert.equal(bytes.readUInt32LE(4), 2);
assert.equal(bytes.readUInt32LE(8), bytes.length);
assert.equal(bytes.toString('ascii', 16, 20), 'JSON');
const doc = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
assert.equal(doc.buffers.length, 1);
assert(!doc.buffers[0].uri && !doc.images?.length && !doc.animations?.length && !doc.extensionsUsed?.length);
const {scene} = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '');
const all = [], surfaces = [];
scene.traverse(node => {
  if (!node.isMesh) return;
  const { skimmerRole, surfaceId, collisionOnly } = node.userData;
  assert(collisionOnly === true && (skimmerRole === 'SURFACE' || skimmerRole === 'OBSTACLE'));
  assert.equal(node.name, surfaceId);
  all.push(node.name);
  if (skimmerRole === 'SURFACE') surfaces.push(node.name);
});
const solid = await createStaticWorld(sceneColliders(scene, all)), glide = await createStaticWorld(sceneColliders(scene, surfaces));
const world = { ...solid, querySurface: glide.querySurface, queryGlide: glide.queryGlide,
  queryGlideAhead: (p, r, t, includeObstacles) => includeObstacles ? solid.queryGlide(p, r) : glide.queryGlide(p, r),
  isGlideVolumeCovered: (center, radius) => manifest.regions.some(region =>
    [center.x, center.y, center.z].every((n,i) => n-radius >= region.bounds.min[i] && n+radius <= region.bounds.max[i])),
};
const [x,y,z] = manifest.spawn.position, [tx,ty,tz] = manifest.spawn.toward;
const initial = { episodeId: 'vertical-core-arrival', seed: 11, spawn: { position: {x,y,z},
  yaw: Math.atan2(x-tx, z-tz), pitch: Math.atan2(ty-y,Math.hypot(tx-x,tz-z)), speed: 66 } };
const runtime = createRuntime({ world, initial });
await mkdir(output);
const save = (name, contents) => writeFile(join(output, name), contents, {flag:'wx'});
const formatted = value => JSON.stringify(value, null, 2) + '\n';
const pool = new SurfaceLeasePool(1), chunkId = manifest.chunks[0].id;
let disposed = 0;
const generation = pool.publish(chunkId, identity.collisionSha256, () => disposed++, 1);
const initialContact = world.queryGlide(initial.spawn.position, 30);
assert.equal(initialContact?.surfaceId, 'arrival-deck');
const lease = pool.acquire(chunkId, initialContact.surfaceId);
let clearance = Infinity;
const schedule = [['capture',120], ['release',120], ['none',120]];
const receipts = [];
for (const [surface,ticks] of schedule) {
  const {tick, episodeId, worldEpoch} = runtime.observe();
  const receipt = runtime.step({ schemaVersion:'0.1', commandId:'at-'+tick, expectedTick:tick, episodeId,
    worldEpoch, ticks, input:{...NEUTRAL_INPUT, surface} });
  receipts.push(receipt);
  if (!receipt.ok || receipt.executed !== ticks || receipt.blocked) break;
  if (surface === 'capture') {
    assert.equal(runtime.observe().phase, 'GLIDING');
    pool.retire(chunkId, generation);
    assert(lease.valid() && disposed === 0 && !pool.acquire(chunkId, 'arrival-deck'));
  }
}
const replay = runtime.exportReplay();
const replayBytes = JSON.stringify(replay) + '\n';
await save('replay.json', replayBytes);
for (const command of replay.commands) {
  for (const [x,y,z] of command.trace) {
    const hit = world.queryNearest({x,y,z}, 350);
    if (hit) clearance = Math.min(clearance, hit.distance - 3.2);
  }
}
const replayResult = runtime.runReplay(replay);
const phases = receipts.flatMap(r => r.events ?? []).filter(e => e.phase);
assert(lease.valid() && disposed === 0 && !pool.acquire(chunkId, 'arrival-deck'));
lease.release();
assert(!lease.valid() && disposed === 1);
const evidence = { identity, source:MOTION_CAPABILITIES.source, version:MOTION_CAPABILITIES.version,
  profile:'stock', fixedHz:120, bodyRadius:3.2, decodedWorldFingerprint:world.fingerprint,
  meshCount:all.length, surfaceCount:surfaces.length, schedule, receipts, replayResult, phases,
  finalPhase:runtime.observe().phase, minSampledHullClearanceM:clearance, disposed, replaySha256:digest(replayBytes) };
await save('evidence.json', formatted(evidence));
assert.equal(receipts.length, schedule.length);
assert(receipts.every((r,i) => r.ok && !r.blocked && r.executed === schedule[i][1]), 'route blocked');
assert(phases.some(event => event.phase === 'GLIDING'), 'no sustained surface motion');
assert.equal(evidence.finalPhase, 'FLIGHT');
assert(clearance > 0);
assert(replayResult.ok);
const record = {schema:'jielliuq-qualification/1', identity, version:evidence.version, source:evidence.source,
  profile:'stock', fixedHz:120, bodyRadius:3.2, capabilities:['static-surface'], replaySha256:evidence.replaySha256};
const result = negotiateMotionCapabilities({identity, geometry:'finite-static', coordinates:'RH-Y-up-meters',
  fixedHz:120, bodyRadius:3.2, ...manifest.motion}, [record]);
assert.equal(result.supported, true);
await save('qualification.json', formatted(record));
console.log(formatted({replaySha256: record.replaySha256, tick:runtime.observe().tick, clearance, finalPhase:evidence.finalPhase}));
