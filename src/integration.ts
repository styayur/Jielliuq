import { FLIGHT } from './flight/flightModel.js';
import { toggleGlide, type GlideState } from './flight/surfaceGlide.js';
import { DEFAULT_MOTION } from './config.js';
import { SOURCE, VERSION } from './identity.js';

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
  };
}
