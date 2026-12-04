import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createFlightState } from '../../src/flight/flightModel';
import { clearCoast } from '../../src/flight/surfacePatchGraph';
import { glideTuning, type GlideContext } from '../../src/flight/surfaceTrajectory';

function corridor(obstacles: Vector3[] = []) {
  const calls: Array<{ from: Vector3; to: Vector3; radius: number; start: number; end: number }> = [];
  const context: GlideContext = {
    bodyRadius: 3.2,
    worldUp: { x: 0, y: 1, z: 0 },
    world: {
      queryNearest: () => null,
      isGlideVolumeCovered: () => true,
      glideChordClear: (from, to, radius, start, end) => {
        const origin = new Vector3().copy(from), destination = new Vector3().copy(to);
        calls.push({ from: origin, to: destination, radius, start, end });
        const center = origin.clone().lerp(destination, 0.5);
        const reach = radius + origin.distanceTo(destination) / 2;
        return center.y > reach && obstacles.every(obstacle => center.distanceTo(obstacle) > reach);
      },
    },
  };
  const flight = createFlightState({ position: { x: 0, y: 6, z: 0 }, yaw: 0, speed: 84 });
  return { context, flight, calls };
}

it('proves a parallel corridor with fewer queries while retaining acceleration padding', () => {
  const { context, flight, calls } = corridor();
  expect(clearCoast(flight, context)).toBe(true);
  expect(calls.length).toBeLessThan(8);
  for (const call of calls) {
    expect(call.radius).toBe(context.bodyRadius + 0.12 +
      glideTuning.followingAcceleration * (call.end - call.start) ** 2 / 8);
    expect(call.from.z).toBeCloseTo(-flight.speed * call.start, 10);
    expect(call.to.z).toBeCloseTo(-flight.speed * call.end, 10);
  }
});

it.each([0, 1.6, 3.2, 4.8, 6.4, 8, 9.6, 11.2])(
  'rejects an obstacle anywhere along the swept coast at %s metres', distance => {
    const { context, flight } = corridor([new Vector3(0, 6, -distance)]);
    expect(clearCoast(flight, context)).toBe(false);
  },
);

it('rejects an obstacle inside the hull away from the centerline', () => {
  const { context, flight } = corridor([new Vector3(3.19, 6, -5.6)]);
  expect(clearCoast(flight, context)).toBe(false);
});

it('requires loaded collision coverage for every accepted section', () => {
  const { context, flight } = corridor();
  context.world.isGlideVolumeCovered = (center, radius) => center.z - radius > -10;
  expect(clearCoast(flight, context)).toBe(false);
});

it('preserves the future-time collision interval during subdivision', () => {
  const { context, flight } = corridor();
  const staticClearance = context.world.glideChordClear!;
  context.world.glideChordClear = (from, to, radius, start, end) =>
    !(start <= 0.09 && end >= 0.09) && staticClearance(from, to, radius, start, end);
  expect(clearCoast(flight, context)).toBe(false);
});
