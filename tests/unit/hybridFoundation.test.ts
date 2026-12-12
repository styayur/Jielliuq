import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { MOTION_CAPABILITIES, SurfaceLeasePool, negotiateMotionCapabilities, observeStaticIdentity,
  type MotionQualification } from '../../src/index';

const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex');
const input = {
  worldId: 'kinetic-metropolis', worldVersion: '1.0.0', seed: 11,
  collisionBytes: Uint8Array.from([1, 2, 3]), motionBytes: new TextEncoder().encode('{"route":1}'),
  transform: [1, -0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  spawn: { position: [0, 54, 215], toward: [0, 54, 165] },
};
const envelope = { geometry: 'finite-static', coordinates: 'RH-Y-up-meters', fixedHz: 120 as const,
  bodyRadius: 3.2 as const, profile: 'stock' as const, required: ['static-surface'] };

describe('hybrid physical identity and admission', () => {
  it('hashes the supplied byte range and canonical packed numbers, and retains its snapshot across an async boundary', async () => {
    const bytes = Uint8Array.from([10, 21, 32]).subarray(1, 2);
    const observing = observeStaticIdentity({ ...input, collisionBytes: bytes });
    bytes[0] = 99;
    const id = await observing;
    expect(id.collisionSha256).toBe(hash(Uint8Array.of(21)));
    const packed = Buffer.alloc(6 * 8);
    [0, 54, 215, 0, 54, 165].forEach((x, i) => packed.writeDoubleLE(x, i * 8));
    expect(id.spawnSha256).toBe(hash(packed));
    const positiveZero = await observeStaticIdentity({ ...input, transform: input.transform.map(n => n || 0) });
    expect(positiveZero.transformSha256).toBe(id.transformSha256);
  });

  it('rejects invalid placement, nonfinite numbers, missing bytes and ambiguous spawn directions', async () => {
    for (const patch of [{ seed: -1 }, { worldId: '' }, { worldVersion: '' }, { transform: [] },
      { collisionBytes: new Uint8Array(0) }, { transform: input.transform.map((n,i) => i === 12 ? 1 : n) },
      { spawn: { position: [0, 0, NaN], toward: [0, 0, 0] } }, { spawn: { position: [1, 2, 3], toward: [1, 2, 3] } }]) {
      await expect(observeStaticIdentity({ ...input, ...patch })).rejects.toThrow();
    }
  });

  it('requires every physical, qualification and implementation binding in a separate trusted record', async () => {
    const identity = await observeStaticIdentity(input);
    const request = { identity, ...envelope };
    const record: MotionQualification = { schema: 'jielliuq-qualification/1', identity,
      version: MOTION_CAPABILITIES.version, source: MOTION_CAPABILITIES.source, profile: 'stock',
      fixedHz: 120, bodyRadius: 3.2, capabilities: ['static-surface'], replaySha256: 'b'.repeat(64) };
    expect(negotiateMotionCapabilities(request, [record])).toMatchObject({ supported: true, replaySha256: record.replaySha256 });
    expect(negotiateMotionCapabilities(Object.assign({}, request, { qualification: record }), []).supported).toBe(false);
    for (const key of Object.keys(identity) as (keyof typeof identity)[]) {
      const other = { ...identity, [key]: key === 'seed' ? 12 : key.endsWith('Sha256') ? 'f'.repeat(64) : 'other' };
      expect(negotiateMotionCapabilities({ ...request, identity: other }, [record]).supported).toBe(false);
    }
    for (const patch of [{ source: 'old' }, { version: '0.5.0' }, { profile: 'other' }, { fixedHz: 60 },
      { bodyRadius: 3.0 }, { schema: 'generator-v1' }, { replaySha256: '' }, { capabilities: ['dynamic'] }]) {
      expect(negotiateMotionCapabilities(request, [{ ...record, ...patch } as MotionQualification]).supported).toBe(false);
    }
    for (const patch of [{ geometry: 'streaming' }, { geometry: 'dynamic' }, { coordinates: 'Z-up' },
      { required: ['cross-chunk-surface'] }, { required: [] }, { required: Array(1) }, { fixedHz: 90 }, { bodyRadius: NaN }]) {
      expect(negotiateMotionCapabilities({ ...request, ...patch }, [record]).supported).toBe(false);
    }
  });
});

describe('resident static collision', () => {
  const digest = 'a'.repeat(64);
  it('holds shared trajectories across deferred retirement and isolates a reused chunk ID', () => {
    const pool = new SurfaceLeasePool(0);
    const dispose = vi.fn(), rejectDuplicate = vi.fn(), cleanupNext = vi.fn();
    const first = pool.publish('deck', digest, dispose, 0)!;
    const a = pool.acquire('deck', 'face-a')!, b = pool.acquire('deck', 'face-b')!;
    expect(a.identity).toMatchObject({ worldEpoch: 0, chunkId: 'deck', surfaceId: 'face-a', collisionSha256: digest, generation: first });
    expect(pool.retire('deck', first)).toBe(true);
    expect(pool.acquire('deck', 'face-c')).toBeUndefined();
    expect(pool.publish('deck', digest, rejectDuplicate, 0)).toBeUndefined();
    expect(rejectDuplicate).toHaveBeenCalledOnce();
    a.release(); a.release();
    expect(b.valid()).toBe(true);
    expect(dispose).not.toHaveBeenCalled();
    b.release();
    expect(dispose).toHaveBeenCalledOnce();
    const next = pool.publish('deck', digest, cleanupNext, 0)!;
    expect(next).toBeGreaterThan(first);
    expect(pool.retire('deck', first)).toBe(false);
    expect(a.valid()).toBe(false);
    expect(pool.retire('deck', next)).toBe(true);
    expect(cleanupNext).toHaveBeenCalledOnce();
  });

  it('revokes all handles before callbacks and disposes stale async loads and every remaining resource after an error', () => {
    const pool = new SurfaceLeasePool(8), other = vi.fn(), late = vi.fn();
    pool.publish('tower', digest, () => { expect(lease.valid()).toBe(false); throw Error('host cleanup'); }, 8);
    const lease = pool.acquire('tower', 'roof')!;
    pool.publish('deck', digest, other, 8);
    expect(() => pool.reset(9)).toThrow('COLLISION_DISPOSAL_FAILED');
    expect(other).toHaveBeenCalledOnce();
    expect(pool.publish('tower', digest, late, 8)).toBeUndefined();
    expect(late).toHaveBeenCalledOnce();
    expect(lease.valid()).toBe(false);
    lease.release();
    expect(() => pool.reset(8)).toThrow();
  });
});
