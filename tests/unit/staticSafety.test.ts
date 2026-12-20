import { expect, it, vi } from 'vitest';
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { ChunkedWorldAdapter, createStaticWorld } from '../../src/three';
import { advanceStreamMotion, createFlightState, freeGlide, NEUTRAL_INPUT, requestSurface, SurfaceLeasePool } from '../../src/index';

const start = new Vector3(0, 6, 0);
const flight = createFlightState({position:start, speed:116, yaw:0});
const origin = new Vector3();
const chunk = () => {
  const geometry = new BoxGeometry(30, 0.001, 30);
  geometry.computeBoundingBox();
  return {id:'deck', geometry, chunkX:0, chunkZ:0, origin, bounds:geometry.boundingBox!,
    surfaceSpans:[{first:0, end:24, id:'river'}]};
};

it('rejects stale asynchronous publication after cancellation, supersession and reset', () => {
  const pool = new SurfaceLeasePool(2), discard = vi.fn(), digest = 'a'.repeat(64);
  const a = pool.beginLoad('deck'), b = pool.beginLoad('deck');
  expect(a.publish(digest,discard)).toBeUndefined();
  expect(b.cancel()).toBe(true);
  expect(b.publish(digest,discard)).toBeUndefined();
  const c = pool.beginLoad('deck');
  pool.reset(3);
  expect(c.publish(digest,discard)).toBeUndefined();
  const d = pool.beginLoad('deck');
  const rev = d.publish(digest,discard)!;
  expect(d.publish(digest,discard)).toBeUndefined();
  const owner = pool.acquire('deck','river')!;
  pool.retire('deck',rev);
  expect(owner.valid()).toBe(true);
  expect(discard).toHaveBeenCalledTimes(4);
  owner.release(); owner.release();
  expect(discard).toHaveBeenCalledTimes(5);
});

it('publishes replacement geometry atomically and never reuses a contact after eviction', () => {
  const data = chunk(), world = new ChunkedWorldAdapter([data]);
  const support = () => world.queryGlide(start,10)!.contact!;
  const original = support();
  data.surfaceSpans[0].id = 'foreign';
  const bad = chunk();
  bad.geometry.getAttribute('position').setY(3,NaN);
  expect(() => world.addChunk(bad)).toThrow('INVALID_COLLISION_CHUNK');
  expect(support()).toMatchObject({geometryId:original.geometryId,logicalSurfaceId:'river'});
  world.removeChunk('deck');
  expect(world.queryNearest(start,10)).toBeNull();
  world.addChunk(data);
  expect(support().geometryId).not.toBe(original.geometryId);
});

it('blocks a high speed through-chord, detects a narrow passage and rejects malformed sweeps', async () => {
  const wall = (x:number) => new BoxGeometry(.001,30,30).translate(x,0,0);
  const world = await createStaticWorld([{id:'left', geometry:wall(-3.1)}, {id:'right', geometry:wall(3.1)}]);
  const impact = world.sweepSphere!(new Vector3(-1000,0,0),new Vector3(1000,0,0),3.2)!;
  expect(impact.surfaceId).toBe('left');
  expect(impact.fraction).toBeCloseTo((1000-3.1005-3.2)/2000,7);
  expect(world.sweepSphere!(origin,start,3.2)!.fraction).toBe(0);
  expect(() => world.sweepSphere!(origin,start,NaN)).toThrow('INVALID_SWEEP');
  const line = new BufferGeometry().setAttribute('position',new Float32BufferAttribute([0,0,0,1,0,0,2,0,0],3));
  await expect(createStaticWorld([{id:'bad',geometry:line}])).rejects.toThrow('INVALID_TRIANGLES');
});

it('retries an uncovered planning probe or a mid-sweep revision without consuming the capture', () => {
  const armed = requestSurface(freeGlide(),'capture');
  let queries = 0, replace = false, revision = 1;
  const world = {
    get collisionRevision() {return revision;},
    queryNearest:()=>null, queryGlide:()=>null, queryGlideAhead:()=>null,
    isGlideVolumeCovered:()=>++queries !== 3,
    glideChordClear:()=>{if (replace) revision++; return true;},
  };
  const run = (yaw=0) => advanceStreamMotion(flight,armed,{...NEUTRAL_INPUT,yaw},
    { world,worldUp:new Vector3(0,1,0),bodyRadius:3.2 });
  expect(run()).toEqual({status:'uncovered'});
  replace = true;
  expect(run()).toEqual({status:'uncovered'});
  expect(flight.elapsed).toBe(0);
  expect(armed.phase).toBe('ARMED');
  replace = false;
  expect(run().status).toBe('ready');
  expect(() => run(Infinity)).toThrow('INVALID_STREAM_INPUT');
});
