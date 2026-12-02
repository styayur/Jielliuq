import { expect, it } from 'vitest';
import { assessMotionCompatibility, inspectMotionState, MOTION_CAPABILITIES, requestSurface } from '../../src/integration';
import { freeGlide, type GlideState } from '../../src/flight/surfaceGlide';
import { SOURCE, VERSION } from '../../src/identity';

const supported = {
  geometry: 'finite-static' as const, coordinates: 'RH-Y-up-meters', fixedHz: 120,
  bodyRadius: 3.2, assetVerified: true, geometryUnchanged: true,
};

it('requires independently verified static geometry and the measured host contract', () => {
  expect(assessMotionCompatibility(supported)).toEqual({
    supported: true, reason: 'verified-static-asset', version: VERSION, source: SOURCE,
  });
  for (const change of [
    { geometry: 'dynamic' as const }, { geometry: 'streaming' as const },
    { coordinates: 'Z-up' }, { fixedHz: 60 }, { fixedHz: NaN },
    { bodyRadius: 2 }, { bodyRadius: NaN }, { assetVerified: false }, { geometryUnchanged: false },
  ]) expect(assessMotionCompatibility({ ...supported, ...change }).supported).toBe(false);
  expect(Object.isFrozen(MOTION_CAPABILITIES)).toBe(true);
  expect(MOTION_CAPABILITIES.crossRuntimeBitExact).toBe(false);
});

it('does not recapture when a release edge follows automatic recovery', () => {
  const recovered = freeGlide();
  expect(requestSurface(recovered, 'release')).toBe(recovered);
  expect(requestSurface(recovered, 'capture').phase).toBe('ARMED');
  const gliding: GlideState = { phase: 'GLIDING', time: 1, normal: { x: 0, y: 1, z: 0 } };
  expect(requestSurface(gliding, 'capture')).toBe(gliding);
  const departure = requestSurface(gliding, 'release');
  expect(departure.phase).toBe('DETACHING');
  expect(requestSurface(departure, 'release')).toBe(departure);
  expect(requestSurface({ phase: 'RECOVERY', time: 0.1, deadline: 4 }, 'release').deadline).toBeUndefined();
  expect(requestSurface({ phase: 'ARMED', time: 0.1 }, 'release').phase).toBe('FLIGHT');
});

it('reports the actual control phase without advancing or clearing pending recovery', () => {
  const state: GlideState = {
    phase: 'REACQUIRE', time: 0.03, speedLimit: 40, captureReason: 'TURN_LIMIT',
    coast: { distance: 2, since: 1, last: 1.03 },
  };
  const saved = structuredClone(state);
  expect(inspectMotionState(state, 66)).toMatchObject({
    phase: 'REACQUIRE', control: 'surface', contactLost: true, braking: true,
    captureRejection: 'TURN_LIMIT', coastMeters: 2, releasePending: false,
  });
  expect(state).toEqual(saved);
  expect(inspectMotionState({ phase: 'DETACHING', time: 0, retryReleaseAt: 5 }, 66))
    .toMatchObject({ control: 'handoff', releasePending: true, retryReleaseAt: 5 });
});
