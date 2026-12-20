import { FLIGHT, type FlightState, type FlightInput } from './flight/flightModel.js';
import type { GlideState } from './flight/surfaceGlide.js';
import type { GlideContext } from './flight/surfaceTrajectory.js';
import type { SurfaceProvider } from './world/worldTypes.js';
import type { Vec3 } from './core/math.js';
import { advanceMotion } from './motion.js';

// Capture scans 1.4 s, a blocked departure up to 2 s. Missing support is
// unknown, never empty space. The host chooses how to fill its collision ring.
export const STREAM_MOTION = Object.freeze({
  schema: 'jielliuq-stream/1',
  geometry: 'streaming-static',
  fixedHz: 120,
  bodyRadius: 3.2,
  coordinates: 'RH-Y-up-meters',
  maximumSpeed: FLIGHT.maxSpeed,
  captureReach: Math.ceil(FLIGHT.maxSpeed * 1.4 + 11),
  clockOwner: 'host',
  collisionOwner: 'host',
} as const);

/**
 * Advance one synchronous step between immutable chunk activations. Use
 * world-scoped logical IDs across seams and fresh geometry IDs on replacement.
 * On no coverage retain the current state and retry the same input. Actual
 * impacts are reported to the host, which still owns shield and game rules.
 */
export function advanceStreamMotion(flight: FlightState, glide: GlideState, input: FlightInput,
  ctx: GlideContext, hold = false) {
  const world = ctx.world;
  if (ctx.bodyRadius !== STREAM_MOTION.bodyRadius || !world.queryGlide ||
      !world.isGlideVolumeCovered || !world.glideChordClear || !world.queryGlideAhead)
    throw new Error('UNSUPPORTED_STREAM_HOST');
  const finite = (p: Vec3) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);
  if (!finite(flight.position) || !finite(flight.velocity) || !finite(ctx.worldUp) ||
      ![flight.elapsed, flight.speed, flight.attitude.pitch, flight.attitude.yaw, flight.attitude.roll].every(Number.isFinite) ||
      ![input.pitch, input.yaw, input.roll].every(v => Number.isFinite(v) && Math.abs(v) <= 1) ||
      typeof input.boost !== 'boolean') throw Error('INVALID_STREAM_INPUT');
  const revision = world.collisionRevision;
  if (world.isGlideVolumeCovered(flight.position, STREAM_MOTION.captureReach) !== true)
    return { status: 'uncovered' } as const;
  // A release may look further ahead than capture. Do not classify missing
  // planning samples as open air, an obstacle or evidence of lost support.
  let missing = false;
  const covered = (p: Vec3, radius: number) => {
    if (!finite(p) || !Number.isFinite(radius) || radius < 0 ||
        world.isGlideVolumeCovered!(p, radius) !== true) missing = true;
    return !missing;
  };
  const guarded: SurfaceProvider = {
    isGlideVolumeCovered: covered,
    queryGlide: (p,r) => covered(p,r) ? world.queryGlide!(p,r) : null,
    queryGlideAhead: (p,r,t,obstacles) => covered(p,r) ? world.queryGlideAhead!(p,r,t,obstacles) : null,
    queryNearest: (p,r) => covered(p,r) ? world.queryNearest(p,r) : null,
    querySurface: world.querySurface && ((p,r,id) => covered(p,r) ? world.querySurface!(p,r,id) : null),
    glideChordClear: (a,b,r,start,end) => !missing && world.glideChordClear!(a,b,r,start,end) === true,
  };
  const step = advanceMotion(flight,glide,input,{...ctx, world:guarded},FLIGHT.fixedDt,hold);
  const a = flight.position, b = hold ? a : step.candidate.flight.position;
  const half = Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z) / 2;
  const center = {x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2};
  if (missing || !covered(center,half + ctx.bodyRadius) || revision !== world.collisionRevision)
    return { status: 'uncovered' } as const;
  const clear = world.glideChordClear(a,b,ctx.bodyRadius,0,FLIGHT.fixedDt);
  if (revision !== world.collisionRevision || typeof clear !== 'boolean')
    return { status: 'uncovered' } as const;
  return { status:'ready', ...step, clear } as const;
}
