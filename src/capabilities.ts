import { DEFAULT_MOTION } from './config.js';
import { SOURCE, VERSION } from './identity.js';
import { MOTION_CAPABILITIES } from './integration.js';

export type MotionCapability = 'static-surface';
export interface PhysicalIdentity {
  readonly worldId: string;
  readonly worldVersion: string;
  readonly seed: number;
  readonly collisionSha256: string;
  readonly motionSha256: string;
  readonly transformSha256: string;
  readonly spawnSha256: string;
}

interface PhysicalInputs {
  worldId: string;
  worldVersion: string;
  seed: number;
  collisionBytes: Uint8Array;
  motionBytes: Uint8Array;
  transform: readonly number[];
  spawn: { position: readonly number[]; toward: readonly number[] };
}

export const isSha256 = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
const isId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(value);
const isSeed = (value: number) => Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
const digestFields = ['collisionSha256', 'motionSha256', 'transformSha256', 'spawnSha256'] as const;
const identityMatrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function littleEndian(values: readonly number[]) {
  const bytes = new Uint8Array(values.length * 8);
  const view = new DataView(bytes.buffer);
  for (const [i, n] of values.entries()) {
    if (!Number.isFinite(n)) throw Error('INVALID_PHYSICAL_COORDINATE');
    view.setFloat64(i * 8, n === 0 ? 0 : n, true);
  }
  return bytes;
}

async function sha256(bytes: Uint8Array) {
  if (!(bytes instanceof Uint8Array) || !bytes.byteLength) throw Error('EMPTY_PHYSICAL_RESOURCE');
  // WebCrypto snapshots the supplied byte range at call time.
  const value = await crypto.subtle.digest('SHA-256', bytes.buffer instanceof ArrayBuffer
    ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) : Uint8Array.from(bytes));
  return Array.from(new Uint8Array(value), byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Use the bytes and placement actually installed by the host's validated static decoder. */
export async function observeStaticIdentity(input: PhysicalInputs): Promise<PhysicalIdentity> {
  const { worldId, worldVersion, seed, transform, spawn } = input;
  if (!isId(worldId) || !isId(worldVersion) || !isSeed(seed)) throw Error('INVALID_WORLD_IDENTITY');
  if (!Array.isArray(transform) || transform.length !== 16 || !identityMatrix.every((v, i) => transform[i] === v))
    throw Error('UNSUPPORTED_WORLD_TRANSFORM');
  if (!Array.isArray(spawn?.position) || !Array.isArray(spawn.toward)
    || spawn.position.length !== 3 || spawn.toward.length !== 3
    || spawn.position.every((v, i) => v === spawn.toward[i])) throw Error('INVALID_WORLD_SPAWN');
  const [collisionSha256, motionSha256, transformSha256, spawnSha256] = await Promise.all([
    sha256(input.collisionBytes), sha256(input.motionBytes), sha256(littleEndian(transform)),
    sha256(littleEndian([...spawn.position, ...spawn.toward])),
  ]);
  return Object.freeze({ worldId, worldVersion, seed, collisionSha256, motionSha256, transformSha256, spawnSha256 });
}

export interface MotionCapabilityRequest {
  identity: PhysicalIdentity;
  geometry: string;
  coordinates: string;
  fixedHz: number;
  bodyRadius: number;
  profile: string;
  required: readonly string[];
}

/** Host-owned record of a reviewed passing replay, loaded independently of the manifest. */
export interface MotionQualification {
  schema: 'jielliuq-qualification/1';
  identity: PhysicalIdentity;
  version: string;
  source: string;
  profile: 'stock';
  fixedHz: 120;
  bodyRadius: 3.2;
  capabilities: readonly MotionCapability[];
  replaySha256: string;
}

function validIdentity(identity: PhysicalIdentity | undefined): identity is PhysicalIdentity {
  return !!identity && isId(identity.worldId) && isId(identity.worldVersion) && isSeed(identity.seed)
    && digestFields.every(key => isSha256(identity[key]));
}

function staticOnly(capabilities: readonly string[] | undefined) {
  return Array.isArray(capabilities) && capabilities.length === 1 && capabilities[0] === 'static-surface';
}

export function negotiateMotionCapabilities(request: MotionCapabilityRequest, trustedQualifications: readonly MotionQualification[]) {
  const reject = (reason: string) => ({ supported: false as const, reason, version: VERSION, source: SOURCE });
  if (!validIdentity(request?.identity)) return reject('invalid-physics-identity');
  if (request.geometry !== 'finite-static') return reject('unsupported-geometry');
  if (request.coordinates !== MOTION_CAPABILITIES.coordinates) return reject('unsupported-coordinates');
  if (request.fixedHz !== MOTION_CAPABILITIES.fixedHz) return reject('unsupported-clock');
  if (request.bodyRadius !== DEFAULT_MOTION.bodyRadius || request.profile !== 'stock') return reject('unverified-envelope');
  if (!staticOnly(request.required)) return reject('unsupported-capability');
  const id = request.identity;
  const record = Array.isArray(trustedQualifications) && trustedQualifications.find((r: MotionQualification) =>
    r?.schema === 'jielliuq-qualification/1' && validIdentity(r.identity)
    && r.identity.worldId === id.worldId && r.identity.worldVersion === id.worldVersion && r.identity.seed === id.seed
    && digestFields.every(key => r.identity[key] === id[key]) && r.version === VERSION && r.source === SOURCE
    && r.profile === request.profile && r.fixedHz === request.fixedHz && r.bodyRadius === request.bodyRadius
    && staticOnly(r.capabilities) && isSha256(r.replaySha256));
  if (!record) return reject('missing-qualified-replay');
  return { supported: true as const, reason: 'qualified-physics', version: VERSION, source: SOURCE,
    replaySha256: record.replaySha256 };
}
