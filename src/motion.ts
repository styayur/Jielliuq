import { FLIGHT, stepFlight, type FlightInput, type FlightState } from './flight/flightModel.js';
import { stepGlide, needsGlideContact, glideRange, type GlideState } from './flight/surfaceGlide.js';
import type { GlideContext } from './flight/surfaceTrajectory.js';

/** Host owns the clock, collision response, and the final state commit. */
export function advanceMotion(flight: FlightState, glide: GlideState, input: FlightInput,
  ctx: GlideContext, dt = FLIGHT.fixedDt, hold = false) {
  const free = stepFlight(flight, input, dt, ctx.settings);
  const hit = !hold && !glide.trajectory && needsGlideContact(glide)
    ? ctx.world.queryGlide?.(flight.position, glideRange) ?? null : null;
  const candidate = stepGlide(glide, flight, free, hit, dt, hold ? undefined : { ...ctx, input });
  return { free, candidate };
}
