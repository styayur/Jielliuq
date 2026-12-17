import { FLIGHT, type FlightState, type FlightInput } from './flight/flightModel.js';
import type { GlideState } from './flight/surfaceGlide.js';
import type { GlideContext } from './flight/surfaceTrajectory.js';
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
  if (!world.isGlideVolumeCovered(flight.position, STREAM_MOTION.captureReach))
    return { status: 'uncovered' } as const;
  const step = advanceMotion(flight,glide,input,ctx,FLIGHT.fixedDt,hold);
  const a = flight.position, b = hold ? a : step.candidate.flight.position;
  const half = Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z) / 2;
  const center = {x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2};
  if (!Number.isFinite(half) || !world.isGlideVolumeCovered(center,half + ctx.bodyRadius))
    return { status: 'uncovered' } as const;
  const clear = world.glideChordClear(a,b,ctx.bodyRadius,0,FLIGHT.fixedDt);
  return { status:'ready', ...step, clear } as const;
}
