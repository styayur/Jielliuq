import { FLIGHT } from './flight/flightModel.js';
import { toggleGlide, type GlideState } from './flight/surfaceGlide.js';
import { DEFAULT_MOTION } from './config.js';
import { SOURCE, VERSION } from './identity.js';
import { glideTuning } from './flight/surfaceTrajectory.js';

export const MOTION_CAPABILITIES = Object.freeze({
  schema: 'jielliuq-host/1' as const,
  version: VERSION,
  source: SOURCE,
  fixedHz: 120,
  fixedDt: FLIGHT.fixedDt,
  geometry: 'finite-static' as const,
  coordinates: 'RH-Y-up-meters' as const,
  bodyRadius: DEFAULT_MOTION.bodyRadius,
  collisionOwner: 'host' as const,
  clockOwner: 'host' as const,
  crossRuntimeBitExact: false,
  surfaceFlow: Object.freeze({
    schema: 'jielliuq-surface-flow/1' as const,
    clearanceM: DEFAULT_MOTION.clearance,
    minimumSpeedMps: FLIGHT.minSpeed,
    maximumSpeedMps: FLIGHT.maxSpeed,
    followingAccelerationMps2: glideTuning.followingAcceleration,
    designNormalAccelerationMps2: glideTuning.followingAcceleration * 0.65,
    brakingDecelerationMps2: 90,
    forwardAccelerationMps2: 55,
    releaseAccelerationMps2: 110,
    followingJerkTargetMps3: glideTuning.followingJerk,
    planningHz: glideTuning.planningHz,
    releaseHandoffSeconds: 0.25,
    requiresSweptClearance: true,
    curvatureSmoothingAccelerationLimitMps2: glideTuning.followingAcceleration * 0.65,
    curvatureSmoothingHoldSeconds: 1 / glideTuning.planningHz,
    continuityOverrides: Object.freeze(['COLLISION_CLEARANCE', 'SURFACE_CURVATURE'] as const),
    dynamicGeometry: false,
  }),
});

export interface MotionWorldRequirements {
  geometry: 'finite-static' | 'dynamic' | 'streaming';
  coordinates: string;
  fixedHz: number;
  bodyRadius: number;
  assetVerified: boolean;
  geometryUnchanged: boolean;
}

export function assessMotionCompatibility(requirements: MotionWorldRequirements) {
  const reason = requirements.geometry !== MOTION_CAPABILITIES.geometry ? 'unsupported-geometry' :
    requirements.coordinates !== MOTION_CAPABILITIES.coordinates ? 'unsupported-coordinates' :
    requirements.fixedHz !== MOTION_CAPABILITIES.fixedHz ? 'unsupported-clock' :
    requirements.bodyRadius !== MOTION_CAPABILITIES.bodyRadius ? 'unverified-envelope' :
    requirements.assetVerified !== true ? 'unverified-asset' :
    requirements.geometryUnchanged !== true ? 'modified-geometry' : 'verified-static-asset';
  return { supported: reason === 'verified-static-asset', reason, version: VERSION, source: SOURCE };
}

export function requestSurface(state: GlideState, intent: 'capture' | 'release'): GlideState {
  if (intent === 'capture') return state.phase === 'FLIGHT' ? toggleGlide(state) : state;
  if (intent === 'release') return state.phase === 'FLIGHT' ? state : toggleGlide(state);
  throw new Error('INVALID_SURFACE_INTENT');
}

export function inspectMotionState(state: GlideState, speed: number) {
  return {
    phase: state.phase,
    phaseSeconds: state.time,
    control: state.phase === 'FLIGHT' ? 'pilot' :
      state.phase === 'ARMED' ? 'seeking' :
      state.phase === 'DETACHING' || state.phase === 'RECOVERY' ? 'handoff' : 'surface',
    captureRejection: state.captureReason ?? null,
    braking: state.speedLimit !== undefined && state.speedLimit < speed,
    speedLimit: state.speedLimit ?? null,
    contactLost: state.phase === 'REACQUIRE' || state.phase === 'RECOVERY',
    coastMeters: state.coast?.distance ?? 0,
    releasePending: state.phase === 'DETACHING',
    retryReleaseAt: state.retryReleaseAt ?? null,
    contactLossReason: state.contactLossReason ?? null,
    planningDepth: state.planningDepth ?? null,
    turnRateRadps: state.turnRate ?? 0,
    normalAccelerationMps2: state.normalAcceleration ?? 0,
    predictedCurvaturePerMeter: state.peakCurvature ?? 0,
    accelerationMps2: state.acceleration ? Math.hypot(state.acceleration.x, state.acceleration.y, state.acceleration.z) : null,
    jerkMps3: state.jerk ?? null,
    continuityOverride: state.continuityOverride ?? null,
  };
}
