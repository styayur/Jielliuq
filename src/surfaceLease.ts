import { isSha256 } from './capabilities.js';

export interface SurfaceIdentity {
  readonly worldEpoch: number;
  readonly chunkId: string;
  readonly generation: number;
  readonly collisionSha256: string;
  readonly surfaceId: string;
}

export interface SurfaceLease {
  readonly identity: SurfaceIdentity;
  valid(): boolean;
  release(): void;
}

interface Resident {
  generation: number;
  collisionSha256: string;
  owners: number;
  retiring: boolean;
  dispose: () => void;
}

const validEpoch = (value: number) => Number.isSafeInteger(value) && value >= 0;
const validId = (value: string) => typeof value === 'string' && value.length > 0 && value.length <= 256;

/** Host-owned lifetime of finite static collision. All captures and routes own explicit leases. */
export class SurfaceLeasePool {
  private epoch: number;
  private generation = 0;
  private readonly pending = new Map<string, symbol>();
  private readonly chunks = new Map<string, Resident>();

  constructor(worldEpoch: number) {
    if (!validEpoch(worldEpoch)) throw Error('INVALID_WORLD_EPOCH');
    this.epoch = worldEpoch;
  }

  get worldEpoch() { return this.epoch; }

  /** Reserve the latest asynchronous load of a chunk, including within one epoch. */
  beginLoad(chunkId: string) {
    if (!validId(chunkId)) throw Error('INVALID_CHUNK_ID');
    const ticket = Symbol(), epoch = this.epoch;
    this.pending.set(chunkId, ticket);
    const cancel = () => this.pending.get(chunkId) === ticket && this.pending.delete(chunkId);
    return Object.freeze({
      cancel,
      publish: (digest: string, dispose: () => void) => {
        if (!cancel()) { dispose(); return; }
        return this.publish(chunkId, digest, dispose, epoch);
      },
    });
  }

  /** Takes ownership of candidate resources, including stale or duplicate completions. */
  publish(chunkId: string, collisionSha256: string, dispose: () => void, expectedEpoch: number): number | undefined {
    if (expectedEpoch !== this.epoch || !validId(chunkId) || !isSha256(collisionSha256) || this.chunks.has(chunkId)) {
      dispose();
      return;
    }
    if (!Number.isSafeInteger(this.generation + 1)) {
      dispose();
      throw Error('SURFACE_GENERATION_EXHAUSTED');
    }
    this.pending.delete(chunkId);
    const generation = ++this.generation;
    this.chunks.set(chunkId, { generation, collisionSha256, owners: 0, retiring: false, dispose });
    return generation;
  }

  /** surfaceId comes from the host's actual collision query. */
  acquire(chunkId: string, surfaceId: string): SurfaceLease | undefined {
    const resident = this.chunks.get(chunkId);
    if (!resident || resident.retiring || !validId(surfaceId)) return;
    const identity = Object.freeze({ worldEpoch: this.epoch, chunkId, surfaceId,
      generation: resident.generation, collisionSha256: resident.collisionSha256 });
    resident.owners++;
    let released = false;
    return Object.freeze({
      identity,
      valid: () => !released && this.chunks.get(chunkId) === resident,
      release: () => {
        if (released) return;
        released = true;
        resident.owners--;
        if (resident.retiring && !resident.owners && this.chunks.get(chunkId) === resident)
          this.dispose(chunkId, resident);
      },
    });
  }

  private dispose(chunkId: string, resident: Resident) {
    this.chunks.delete(chunkId);
    resident.dispose();
  }

  retire(chunkId: string, generation: number): boolean {
    const resident = this.chunks.get(chunkId);
    if (!resident || resident.generation !== generation) return false;
    resident.retiring = true;
    if (!resident.owners) this.dispose(chunkId, resident);
    return true;
  }

  /** Call after discarding accepted routes. Revoke every handle before running disposal callbacks. */
  reset(nextEpoch: number) {
    if (!validEpoch(nextEpoch) || nextEpoch <= this.epoch) throw Error('INVALID_WORLD_EPOCH');
    const old = Array.from(this.chunks.values());
    this.pending.clear();
    this.chunks.clear();
    this.epoch = nextEpoch;
    const errors: unknown[] = [];
    for (const resident of old) {
      try { resident.dispose(); } catch (error) { errors.push(error); }
    }
    if (errors.length) throw new AggregateError(errors, 'COLLISION_DISPOSAL_FAILED');
  }
}
