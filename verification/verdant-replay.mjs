import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createRuntime, MOTION_CAPABILITIES, NEUTRAL_INPUT, negotiateMotionCapabilities, SurfaceLeasePool } from 'jielliuq';
import { digest, loadCollision, readVerdant, shelf } from './verdant-world.mjs';

const [manifestFile, output] = process.argv.slice(2);
assert(manifestFile && output, 'Usage: node verification/verdant-replay.mjs MANIFEST NEW_OUTPUT_DIR');
const source = await readVerdant(manifestFile);
const { manifest, manifestSha256, identity, routes } = source;
const { version, source:kernel, fixedHz, bodyRadius, geometry, coordinates } = MOTION_CAPABILITIES;
assert.equal(fixedHz, 120);
assert.equal(bodyRadius, 3.2);
const [x,y,z] = manifest.spawn.position, [tx,ty,tz] = manifest.spawn.toward;
const spawn = { position:{x,y,z}, yaw:Math.atan2(x-tx,z-tz), pitch:Math.atan2(ty-y,Math.hypot(tx-x,tz-z)), speed:66 };
const replay = {}, schedules = {}, recovery = {};
const evidence = { manifestSha256, identity, version, source:kernel, fixedHz, bodyRadius, profile:'stock', routes:[] };
await mkdir(output);
const save = (name, contents) => writeFile(join(output, name), contents, { flag:'wx' });
const formatted = value => JSON.stringify(value, null, 2) + '\n';

// Use a pilot input, never an imposed position or rotation. Look ahead along the
// canyon in -Z and steer toward the next station with a pure pursuit yaw command.
function yawFor(points, { position:p, velocity:v }) {
  const gate = points.find(point => point[2] <= p.z-25) ?? points.at(-1);
  const dx = gate[0]-p.x, dz = gate[2]-p.z;
  const rate = 2*(v.z*dx-v.x*dz)/(dx*dx+dz*dz);
  return Number(Math.max(-1,Math.min(1,rate/1.25)).toFixed(6));
}

function inspectTrace(world, record, points) {
  let a = spawn.position, minSweepBoundM = Infinity, minSampleM = Infinity, gateCount = 0;
  let maxGateErrorM = 0, maxTurnRad = 0, distanceM = 0, chords = 0;
  for (const { trace } of record.commands) {
    for (const [x,y,z,vx,,vz] of trace) {
      const b = {x,y,z}, len = Math.hypot(x-a.x,y-a.y,z-a.z);
      assert(z < a.z && len > 0 && len <= 116/fixedHz, 'non-contiguous flight');
      assert.equal(world.sweepSphere(a,b,bodyRadius), null, 'swept hull hit a solid');
      const midpoint = { x:(a.x+x)/2, y:(a.y+y)/2, z:(a.z+z)/2 };
      // Nearest-solid distance is 1-Lipschitz. This bound includes both endpoints.
      const margin = world.queryNearest(midpoint,100).distance - bodyRadius - len/2;
      assert(margin > 0, 'could not bound swept clearance');
      minSweepBoundM = Math.min(minSweepBoundM, margin);
      minSampleM = Math.min(minSampleM, world.queryNearest(b,100).distance - bodyRadius);
      maxTurnRad = Math.max(maxTurnRad, Math.abs(Math.atan2(-vx,-vz)));
      distanceM += len;
      chords++;
      while (gateCount < points.length && z <= points[gateCount][2]) {
        const [gx,gy,gz] = points[gateCount++];
        const t = (gz-a.z)/(z-a.z);
        assert(t >= 0 && t <= 1);
        const err = Math.hypot(a.x+(x-a.x)*t-gx, a.y+(y-a.y)*t-gy);
        assert(err <= 6, 'missed gate ' + gateCount + ' by ' + err + ' m');
        maxGateErrorM = Math.max(maxGateErrorM, err);
      }
      a = b;
    }
  }
  assert.equal(gateCount, points.length, 'incomplete route');
  assert(maxTurnRad > 0.25, 'no substantial turn');
  return { chords, distanceM, minSweepBoundM, minSampleM, maxTurnRad, gateCount, maxGateErrorM };
}

for (const { id, points } of routes) {
  const {world, dispose, geometry:decoded} = await loadCollision(source);
  if (!evidence.decoded) evidence.decoded = decoded;
  assert.deepEqual(evidence.decoded, decoded);
  const initial = { episodeId:id, seed:identity.seed, spawn };
  const runtime = createRuntime({ world, initial });
  const pool = new SurfaceLeasePool(world.epoch), chunkId = manifest.chunks[0].id;
  let disposed = 0;
  const generation = pool.publish(chunkId, identity.collisionSha256, () => { dispose(); disposed++; }, world.epoch);
  const contact = world.queryGlide(spawn.position,11);
  assert.equal(contact?.surfaceId, shelf);
  const lease = pool.acquire(chunkId, contact.surfaceId);
  assert.equal(lease.identity.generation, generation);
  assert.equal(lease.identity.collisionSha256, identity.collisionSha256);
  let retired = false;
  const submit = (surface, ticks, yaw = 0) => {
    const before = runtime.observe();
    const receipt = runtime.step({ schemaVersion:'0.1', commandId:'at-'+before.tick, episodeId:id,
      expectedTick:before.tick, worldEpoch:world.epoch, ticks, input:{...NEUTRAL_INPUT, surface, yaw} });
    const state = runtime.observe();
    assert(receipt.ok && !receipt.blocked && receipt.executed === ticks,
      JSON.stringify({id,tick:before.tick,receipt,position:state.flight.position}));
    assert(lease.valid() && !disposed);
    return state;
  };
  let state = submit('capture', 12);
  const lastZ = points.at(-1)[2];
  while (state.flight.position.z > lastZ + 18) {
    assert(state.tick < 3600, 'route timed out');
    assert.equal(state.contact?.surfaceId, shelf);
    if (!retired && state.phase === 'GLIDING') {
      assert(pool.retire(chunkId,generation));
      assert(!pool.acquire(chunkId,shelf) && lease.valid() && !disposed);
      retired = true;
    }
    if (retired) assert.equal(state.phase, 'GLIDING', JSON.stringify({id,tick:state.tick,motion:state.motion}));
    state = submit('none', 12, yawFor(points, state.flight));
  }
  assert(retired);
  // In a second flight, let the physical ledge run out without a pilot release.
  // The kernel must exhaust reacquisition, recover and return control safely.
  const coast = createRuntime({world, initial});
  const releaseAt = state.tick;
  assert.deepEqual(coast.runReplay(runtime.exportReplay()), {ok:true,tick:releaseAt});
  const recoveryPhases = [];
  for (let i=0; i<4; i++) {
    const expectedTick = coast.observe().tick;
    const receipt = coast.step({ schemaVersion:'0.1', commandId:'coast-'+i, episodeId:id, expectedTick,
      worldEpoch:world.epoch, ticks:120, input:{...NEUTRAL_INPUT, surface:'none'} });
    assert(receipt.ok && !receipt.blocked && receipt.executed === 120 && lease.valid() && !disposed);
    recoveryPhases.push(...receipt.events.filter(e => e.code === 'PHASE_CHANGE'));
  }
  assert.deepEqual(recoveryPhases.map(e => e.phase), ['REACQUIRE','RECOVERY','FLIGHT']);
  assert.equal(coast.observe().phase, 'FLIGHT');
  recovery[id] = coast.exportReplay();
  const coastTrace = inspectTrace(world, recovery[id], points);
  assert.deepEqual(coast.runReplay(recovery[id]), {ok:true,tick:releaseAt+480});
  state = submit('release', 120);
  assert.equal(state.phase, 'FLIGHT');
  state = submit('none', 120);
  assert.equal(state.phase, 'FLIGHT');
  const exported = runtime.exportReplay();
  const events = exported.commands.flatMap(entry => entry.receipt.events);
  const phases = events.filter(e => ['CAPTURE','RELEASE','PHASE_CHANGE'].includes(e.code));
  assert(phases.some(e => e.code === 'CAPTURE' && e.tick === 1));
  const glideAt = phases.find(e => e.phase === 'GLIDING' && e.surfaceId === shelf)?.tick;
  assert(glideAt <= 120 && releaseAt-glideAt > 1200);
  assert(phases.filter(e => e.tick >= glideAt && e.tick <= releaseAt).every(e => e.phase === 'GLIDING' && e.surfaceId === shelf));
  assert(phases.some(e => e.tick === releaseAt + 1 && e.code === 'RELEASE' && e.phase === 'DETACHING'));
  const handoffAt = phases.find(e => e.tick > releaseAt && e.phase === 'FLIGHT')?.tick;
  assert(handoffAt <= releaseAt + 120);
  const trace = inspectTrace(world, exported, points);
  assert.equal(trace.chords, state.tick);
  const fresh = createRuntime({world, initial});
  const result = fresh.runReplay(JSON.parse(JSON.stringify(exported)));
  assert.deepEqual(result, {ok:true,tick:state.tick});
  assert.deepEqual(fresh.observe(), state);
  const altered = structuredClone(exported);
  altered.commands[0].trace[0][0] += 0.001;
  assert.equal(fresh.runReplay(altered).error.code, 'REPLAY_DIVERGED');
  assert.deepEqual(fresh.observe(), state);
  assert(lease.valid() && !disposed);
  lease.release();
  lease.release();
  assert(!lease.valid() && disposed === 1 && !pool.acquire(chunkId,shelf));
  replay[id] = exported;
  schedules[id] = exported.commands.map(({ command:{ ticks,input } }) => ({ ticks,input }));
  const summary = { id, ticks:state.tick, glideAt, releaseAt, handoffAt, finalPhase:state.phase,
    phases, ...trace, replayResult:result, lease:{...lease.identity, retired, disposed},
    uncommandedExit:{phases:recoveryPhases,...coastTrace} };
  evidence.routes.push(summary);
  console.log(JSON.stringify(summary));
}
const replayBytes = JSON.stringify(replay) + '\n';
const recoveryBytes = JSON.stringify(recovery) + '\n';
const record = { schema:'jielliuq-qualification/1', identity, version, source:kernel, profile:'stock',
  fixedHz, bodyRadius, capabilities:['static-surface'], replaySha256:digest(replayBytes) };
assert(negotiateMotionCapabilities({ identity, geometry, coordinates, fixedHz, bodyRadius, ...manifest.motion }, [record]).supported);
await save('replay.json', replayBytes);
await save('recovery.json', recoveryBytes);
await save('schedules.json', JSON.stringify(schedules) + '\n');
await save('evidence.json', formatted({ ...evidence, replaySha256:record.replaySha256, recoverySha256:digest(recoveryBytes) }));
await save('qualification.json', formatted(record));
