import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { observeStaticIdentity } from 'jielliuq';
import { createStaticWorld, sceneColliders } from 'jielliuq/three';

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export const shelf = 'rift-shelf';
const transform = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];

export async function readVerdant(manifestFile) {
  const raw = await readFile(manifestFile);
  const manifest = JSON.parse(raw);
  assert.equal(manifest.format, 'v2w-hybrid-world');
  assert.equal(manifest.version, 1);
  assert.equal(manifest.worldId, 'verdant-abyss');
  assert.equal(manifest.worldVersion, '1.0.0');
  assert.equal(manifest.seed, 630317);
  assert.deepEqual(manifest.spawn, { position:[0,152,480], toward:[0,152,430] });
  assert.deepEqual(manifest.coordinateFrame, { units:'meters', up:'Y', handedness:'right' });
  assert.deepEqual(manifest.motion, { profile:'stock', required:['static-surface'] });
  assert.equal(manifest.chunks.length, 1);
  const [chunk] = manifest.chunks;
  async function resource(role, extension) {
    const matches = manifest.assets.filter(asset => asset.role === role);
    assert.equal(matches.length, 1);
    const [asset] = matches;
    assert(chunk.assetIds.includes(asset.id));
    assert.equal(asset.required, true);
    assert.match(asset.sha256, /^[a-f0-9]{64}$/);
    assert.equal(asset.uri, 'assets/' + asset.sha256 + '.' + extension);
    assert.deepEqual(asset.transform, transform);
    assert(asset.byteLength > 0 && asset.byteLength <= 16 * 1024 * 1024);
    const bytes = await readFile(join(dirname(manifestFile), asset.uri));
    assert.equal(bytes.length, asset.byteLength);
    assert.equal(digest(bytes), asset.sha256);
    return bytes;
  }
  const collisionBytes = await resource('collision', 'glb');
  const motionBytes = await resource('motion', 'json');
  const identity = await observeStaticIdentity({ ...manifest, collisionBytes, motionBytes, transform });
  const motion = JSON.parse(motionBytes);
  assert.equal(motion.format, 'v2w-static-routes');
  assert.equal(motion.version, 1);
  assert.deepEqual(motion.routes.map(r => r.id).sort(), ['riftline', 'waterfall-veil']);
  for (const route of motion.routes) {
    assert.equal(route.surfaceId, shelf);
    assert(route.points.length >= 2);
    route.points.forEach((p, i) => {
      assert(p.length === 3 && p.every(Number.isFinite));
      if (i) assert(p[2] < route.points[i-1][2], 'expected gates in flight order');
    });
  }
  return { manifest, manifestSha256:digest(raw), identity, routes:motion.routes, collisionBytes };
}

// Decode only the dedicated static GLB. No optional visuals or external glTF resources are consulted.
export async function loadCollision(source) {
  return decodeStaticCollision(source, [shelf]);
}

export async function decodeStaticCollision({ manifest, collisionBytes:bytes }, requiredSurfaces) {
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  assert.equal(bytes.toString('ascii', 16, 20), 'JSON');
  const end = 20 + bytes.readUInt32LE(12);
  assert.equal(bytes.toString('ascii', end + 4, end + 8), 'BIN\x00');
  assert.equal(end + 8 + bytes.readUInt32LE(end), bytes.length);
  const doc = JSON.parse(bytes.toString('utf8', 20, end));
  assert.equal(doc.buffers.length, 1);
  assert(!Object.hasOwn(doc.buffers[0], 'uri'));
  for (const field of ['images','animations','extensionsUsed','skins','textures','cameras']) {
    assert(!doc[field]?.length);
  }
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '');
  const names = [], surfaces = [], resources = new Set();
  let triangles = 0;
  scene.traverse(node => {
    if (!node.isMesh) return;
    const { skimmerRole, surfaceId, collisionOnly } = node.userData;
    assert(collisionOnly === true && ['SURFACE','OBSTACLE'].includes(skimmerRole));
    assert.equal(node.name, surfaceId);
    assert(!names.includes(surfaceId), 'duplicate collision surface');
    names.push(surfaceId);
    if (skimmerRole === 'SURFACE') surfaces.push(surfaceId);
    triangles += (node.geometry.index?.count ?? node.geometry.attributes.position.count) / 3;
    resources.add(node.geometry);
    resources.add(node.material);
  });
  assert.equal(names.length, doc.meshes.length);
  for (const id of requiredSurfaces) assert(surfaces.includes(id), "Unknown support " + id);
  const solid = await createStaticWorld(sceneColliders(scene, names));
  const glide = await createStaticWorld(sceneColliders(scene, surfaces));
  const world = { ...solid, queryGlide:glide.queryGlide, querySurface:glide.querySurface,
    queryGlideAhead:(p, r, t, includeObstacles) => includeObstacles ? solid.queryGlide(p, r) : glide.queryGlide(p, r),
    isGlideVolumeCovered:(center, radius) => manifest.regions.some(region =>
      [center.x,center.y,center.z].every((n,i) => n-radius >= region.bounds.min[i] && n+radius <= region.bounds.max[i])),
  };
  const dispose = () => {
    for (const resource of resources) resource.dispose();
    resources.clear();
    scene.clear();
  };
  return { world, dispose, geometry:{ fingerprint:solid.fingerprint, glideFingerprint:glide.fingerprint,
    meshCount:names.length, surfaceCount:surfaces.length, triangles } };
}
