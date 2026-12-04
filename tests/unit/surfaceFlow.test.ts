import { BufferGeometry, Euler, Float32BufferAttribute, Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createStaticWorld } from '../../src/three';
import { advanceMotion } from '../../src/motion';
import { createFlightState, FLIGHT, NEUTRAL_INPUT } from '../../src/flight/flightModel';
import { freeGlide, toggleGlide } from '../../src/flight/surfaceGlide';

it('records diagnostics without mutating prior motion states', async () => {
  const geometry = curvedRibbon(1, true);
  const world = await createStaticWorld([{ id: 'immutable-state', geometry }]);
  let flight = createFlightState({ position: { x: 0, y: 6, z: 0 }, yaw: 0, speed: 56 });
  let state = freeGlide();
  try {
    for (let tick = 0; tick < 180; tick++) {
      if (tick === 1 || tick === 130) state = toggleGlide(state);
      const saved = structuredClone({ flight, state });
      Object.freeze(state);
      const next = advanceMotion(flight, state, NEUTRAL_INPUT, {
        world, bodyRadius: 3.2, worldUp: { x: 0, y: 1, z: 0 },
      }).candidate;
      expect(structuredClone({ flight, state })).toEqual(saved);
      expect(next.state).not.toBe(state);
      expect(next.state.acceleration).toBeDefined();
      expect(Number.isFinite(next.state.jerk)).toBe(true);
      flight = next.flight;
      state = next.state;
    }
  } finally {
    geometry.dispose();
  }
});

function curvedRibbon(sign: number, closed: boolean) {
  const vertices: number[] = [];
  const point = (distance: number, side: number, height = 0) =>
    [sign * Math.max(0, distance - 8) * 0.34 + side * 2.3,
      2 * Math.sin(Math.PI * Math.max(0, distance) / 120) ** 2 + height, -distance];
  const quad = (first: number[], second: number[], third: number[], fourth: number[]) =>
    vertices.push(...first, ...second, ...third, ...first, ...third, ...fourth);
  for (let distance = -20; distance < 140; distance += 2) {
    quad(point(distance, -1), point(distance, 1), point(distance + 2, 1), point(distance + 2, -1));
    if (closed) {
      for (const side of [-1, 1]) quad(point(distance, side), point(distance, side, -0.5),
        point(distance + 2, side, -0.5), point(distance + 2, side));
      quad(point(distance, 1, -0.5), point(distance, -1, -0.5),
        point(distance + 2, -1, -0.5), point(distance + 2, 1, -0.5));
    }
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(vertices, 3));
}

it.each([-1, 1].flatMap(sign => [false, true].map(closed => ({ sign, closed }))))
('follows a rising narrow bend with sign $sign and closed=$closed', async ({ sign, closed }) => {
  const geometry = curvedRibbon(sign, closed);
  const world = await createStaticWorld([{ id: 'rising-ribbon', geometry }]);
  let flight = createFlightState({ position: { x: 0, y: 6, z: 0 }, yaw: 0, speed: 56 });
  let state = toggleGlide(freeGlide());
  const phases = new Set<string>();
  for (let tick = 0; tick < 162; tick++) {
    const next = advanceMotion(flight, state, NEUTRAL_INPUT, { world, bodyRadius: 3.2, worldUp: { x: 0, y: 1, z: 0 } }).candidate;
    expect(world.glideChordClear(flight.position, next.flight.position, 3.2, 0, FLIGHT.fixedDt)).toBe(true);
    expect(new Vector3().copy(next.flight.velocity).distanceTo(flight.velocity) / FLIGHT.fixedDt).toBeLessThanOrEqual(230.001);
    if (!next.state.continuityOverride && (state.phase === 'GLIDING' || state.phase === 'ATTACHING'))
      expect(next.state.jerk, JSON.stringify({ tick, before: state, after: next.state })).toBeLessThanOrEqual(2400.000001);
    phases.add(next.state.phase);
    flight = next.flight;
    state = next.state;
  }
  expect([...phases]).not.toContain('REACQUIRE');
  expect(state.phase).toBe('GLIDING');
  expect(flight.position.x * sign).toBeGreaterThan(17);
  geometry.dispose();
});

it('preserves support and hull clearance across rapid curvature reversals', async () => {
  const height = (distance: number) => 0.3 * Math.sin(distance * 0.8) + 1.4 * Math.sin(distance / 6);
  const positions: number[] = [];
  for (let distance = -40; distance < 180; distance++) {
    const start = height(distance), finish = height(distance + 1), depth = -distance, end = -distance - 1;
    positions.push(-36, start, depth, 36, start, depth, 36, finish, end,
      -36, start, depth, 36, finish, end, -36, finish, end);
  }
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3));
  const world = await createStaticWorld([{ id: 'rapid-curvature', geometry }]);
  let flight = createFlightState({ position: { x: 0, y: 6, z: 0 }, yaw: 0, speed: 56 });
  let state = toggleGlide(freeGlide()), followingTicks = 0, overrides = 0;
  try {
    for (let tick = 0; tick < 216; tick++) {
      const next = advanceMotion(flight, state, NEUTRAL_INPUT, {
        world, bodyRadius: 3.2, worldUp: { x: 0, y: 1, z: 0 }, acceleration: 260,
      }).candidate;
      expect(world.glideChordClear(flight.position, next.flight.position, 3.2, 0, FLIGHT.fixedDt)).toBe(true);
      expect(world.queryNearest(next.flight.position, 100)!.distance).toBeGreaterThan(3.2);
      if (next.state.phase === 'GLIDING') followingTicks++;
      if (next.state.continuityOverride === 'SURFACE_CURVATURE') overrides++;
      flight = next.flight;
      state = next.state;
    }
    expect(followingTicks).toBeGreaterThan(120);
    expect(overrides).toBeGreaterThan(0);
  } finally {
    geometry.dispose();
  }
});

it.each([-1, 1])('anticipates bounded steering through an S bend toward %s', async sign => {
  const vertices: number[] = [];
  const point = (distance: number, across: number, height = 0) => {
    const fraction = Math.max(0, Math.min(1, (distance - 40) / 240));
    const center = sign * 130 * fraction ** 3 * (10 - 15 * fraction + 6 * fraction ** 2);
    const slope = sign * 130 / 240 * 30 * fraction ** 2 * (1 - fraction) ** 2;
    const scale = Math.hypot(1, slope);
    return [center + across / scale, height, -distance + across * slope / scale];
  };
  const quad = (first: number[], second: number[], third: number[], fourth: number[]) =>
    vertices.push(...first, ...second, ...third, ...first, ...third, ...fourth);
  for (let distance = -20; distance < 480; distance += 2) {
    quad(point(distance, -18), point(distance, 18), point(distance + 2, 18), point(distance + 2, -18));
    for (const across of [-18, 18])
      quad(point(distance, across), point(distance, across, -1.6),
        point(distance + 2, across, -1.6), point(distance + 2, across));
  }
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(vertices, 3));
  const world = await createStaticWorld([{ id: 's-bend', geometry }]);
  let flight = createFlightState({ position: { x: 0, y: 6.5, z: -4 }, yaw: 0, speed: 56 });
  let state = freeGlide();
  try {
    for (let tick = 0; tick < 720; tick++) {
      if (tick === 30) state = toggleGlide(state);
      const next = advanceMotion(flight, state, NEUTRAL_INPUT, {
        world, bodyRadius: 3.2, worldUp: { x: 0, y: 1, z: 0 },
      }).candidate;
      expect(world.glideChordClear(flight.position, next.flight.position, 3.2, 0, FLIGHT.fixedDt)).toBe(true);
      if (tick > 60) expect(next.state.phase, `lost support at ${tick + 1}`).toBe('GLIDING');
      flight = next.flight;
      state = next.state;
    }
    expect(flight.position.x * sign).toBeGreaterThan(110);
    expect(flight.position.z).toBeLessThan(-320);
  } finally {
    geometry.dispose();
  }
});

it('checks the recovery corridor after leaving a concave surface', async () => {
  const height = (distance: number) => -20 * Math.sin(Math.PI * distance / 280) ** 2;
  const vertices: number[] = [];
  for (let distance = -40; distance < 360; distance += 2) {
    vertices.push(-80, height(distance), -distance, 80, height(distance), -distance,
      80, height(distance + 2), -distance - 2,
      -80, height(distance), -distance, 80, height(distance + 2), -distance - 2,
      -80, height(distance + 2), -distance - 2);
  }
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(vertices, 3));
  const world = await createStaticWorld([{ id: 'concave-corridor', geometry }]);
  let flight = createFlightState({ position: { x: 0, y: height(40) + 6, z: -40 },
    yaw: 0, pitch: -0.17, speed: 66 });
  let state = toggleGlide(freeGlide());
  let returnedToFlight = false;
  try {
    for (let tick = 0; tick < 264; tick++) {
      if (tick === 84) {
        expect(state.phase).toBe('GLIDING');
        state = toggleGlide(state);
      }
      const next = advanceMotion(flight, state, NEUTRAL_INPUT, {
        world, bodyRadius: 3.2, worldUp: { x: 0, y: 1, z: 0 },
      }).candidate;
      expect(world.glideChordClear(flight.position, next.flight.position, 3.2, 0, FLIGHT.fixedDt),
        `unsafe chord at tick ${tick + 1} in ${next.state.phase}`).toBe(true);
      expect(world.queryNearest(next.flight.position, 100)!.distance).toBeGreaterThan(3.2);
      if (tick > 84 && next.state.phase === 'FLIGHT') returnedToFlight = true;
      flight = next.flight;
      state = next.state;
    }
    expect(returnedToFlight).toBe(true);
  } finally {
    geometry.dispose();
  }
});

it.each([80, 96, 120])('leaves a rising concave wall of radius %s with bounded momentum change', async radius => {
  const vertices: number[] = [];
  const point = (distance: number, across: number) => distance < 0
    ? [across, 0, -distance]
    : [across, radius * (1 - Math.cos(distance / radius)), -radius * Math.sin(distance / radius)];
  for (let distance = -80; distance < 220; distance += 2) {
    vertices.push(...point(distance, -30), ...point(distance, 30), ...point(distance + 2, 30),
      ...point(distance, -30), ...point(distance + 2, 30), ...point(distance + 2, -30));
  }
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(vertices, 3));
  const world = await createStaticWorld([{ id: 'concave-wall', geometry }]);
  let flight = createFlightState({ position: { x: 0, y: 6, z: 36 }, yaw: 0, speed: 56 });
  let state = toggleGlide(freeGlide());
  let firstFreeTick: number | undefined;
  try {
    for (let tick = 0; tick < 420; tick++) {
      if (tick === 240) {
        expect(state.phase).toBe('GLIDING');
        state = toggleGlide(state);
      }
      const next = advanceMotion(flight, state, NEUTRAL_INPUT, {
        world, bodyRadius: 3.2, worldUp: { x: 0, y: 1, z: 0 },
      }).candidate;
      expect(world.glideChordClear(flight.position, next.flight.position, 3.2, 0, FLIGHT.fixedDt),
        `unsafe chord at tick ${tick + 1} in ${next.state.phase}`).toBe(true);
      if (next.state.phase === 'DETACHING' && next.state.time > 0 ||
          state.phase === 'DETACHING' && state.time > 0 || tick === firstFreeTick) {
        expect(new Vector3().copy(next.flight.velocity).distanceTo(flight.velocity) / FLIGHT.fixedDt)
          .toBeLessThanOrEqual(110.001);
        const orientation = (attitude: typeof flight.attitude) => new Quaternion()
          .setFromEuler(new Euler(attitude.pitch, attitude.yaw, attitude.roll, 'YXZ'));
        expect(orientation(next.flight.attitude).angleTo(orientation(flight.attitude)) / FLIGHT.fixedDt)
          .toBeLessThanOrEqual(4.200001);
      }
      if (tick >= 240 && next.state.phase === 'FLIGHT') firstFreeTick ??= tick + 1;
      flight = next.flight;
      state = next.state;
    }
    expect(firstFreeTick).toBeDefined();
    expect(firstFreeTick! - 240).toBeLessThanOrEqual(120);
  } finally {
    geometry.dispose();
  }
});
