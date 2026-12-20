import { triangleImpact } from './sweep.js';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import type { Vec3 } from '../core/math.js';
import type { CollisionChunk, SurfaceProvider, SurfaceQuery, SweepHit } from './worldTypes.js';

interface IndexedChunk {
  id: string;
  origin: THREE.Vector3;
  bounds: THREE.Box3;
  bvh: MeshBVH;
  geometryId: string;
  surfaceSpans?: CollisionChunk['surfaceSpans'];
}

export const collisionBvhOptions = { maxDepth: 28, targetLeafSize: 10 };

export interface WorldAdapterStats {
  chunks: number;
  bvhCount: number;
  lastBroadPhaseCandidates: number;
  lastQueries: number;
}

/**
 * Broad-phase chunk AABBs followed by exact closest-triangle queries on per-chunk BVHs.
 * Chunk geometry is local to its origin, so a long-running flight retains floating-origin precision.
 */
export class ChunkedWorldAdapter implements SurfaceProvider {
  private readonly chunks = new Map<string, IndexedChunk>();
  private readonly queryPoint = new THREE.Vector3();
  private readonly localPoint = new THREE.Vector3();
  private readonly hitPoint = new THREE.Vector3();
  private lastBroadPhaseCandidates = 0;
  private lastQueries = 0;
  private revision = 0;
  get collisionRevision() { return this.revision; }

  public constructor(chunks: CollisionChunk[] = []) {
    for (const chunk of chunks) this.addChunk(chunk);
  }

  public addChunk(chunk: CollisionChunk, prepared?: MeshBVH): void {
    // Validate and construct the replacement before publishing it. A failed
    // worker completion must never punch a hole in the resident geometry.
    const { geometry, origin, bounds } = chunk;
    const vertices = geometry.getAttribute('position');
    const count = geometry.index?.count ?? vertices?.count;
    if (!chunk.id || !vertices || vertices.itemSize !== 3 || !count || count % 3 ||
        ![origin.x, origin.y, origin.z, ...bounds.min.toArray(), ...bounds.max.toArray()].every(Number.isFinite) ||
        bounds.isEmpty() || (prepared && prepared.geometry !== geometry)) throw Error('INVALID_COLLISION_CHUNK');
    const point = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const v = geometry.index?.getX(i) ?? i;
      if (!Number.isInteger(v) || v < 0 || v >= vertices.count ||
          !bounds.containsPoint(point.fromBufferAttribute(vertices, v))) throw Error('INVALID_COLLISION_CHUNK');
    }
    for (const attribute of Object.keys(chunk.geometry.attributes)) {
      if (attribute !== 'position' && attribute !== 'index') chunk.geometry.deleteAttribute(attribute);
    }
    chunk.geometry.clearGroups();
    const bvh = prepared ?? new MeshBVH(geometry, collisionBvhOptions);
    this.chunks.set(chunk.id, {
      geometryId: geometry.uuid + ':' + (++this.revision),
      id: chunk.id,
      origin: new THREE.Vector3(chunk.origin.x, chunk.origin.y, chunk.origin.z),
      bounds: chunk.bounds.clone(),
      surfaceSpans: chunk.surfaceSpans?.map(span => ({...span})),
      bvh,
    });
  }

  public removeChunk(id: string): void {
    if (this.chunks.delete(id)) this.revision++;
  }

  public hasChunk(id: string): boolean {
    return this.chunks.has(id);
  }

  public getChunkIds(): string[] {
    return [...this.chunks.keys()];
  }

  public sweepSphere(from:Vec3,to:Vec3,radius:number):SweepHit|null {
    if (radius < 0 || ![radius,from.x,from.y,from.z,to.x,to.y,to.z].every(Number.isFinite))
      throw Error('INVALID_SWEEP');
    const delta=new THREE.Vector3().subVectors(to,from);
    let first:SweepHit|null=null;
    let limit=1;
    for(const chunk of this.chunks.values()) {
      const start=new THREE.Vector3().copy(from).sub(chunk.origin);
      const end=start.clone().add(delta);
      const bounds=new THREE.Box3().setFromPoints([start,end]).expandByScalar(radius+1e-9);
      if (!bounds.intersectsBox(chunk.bounds)) continue;
      chunk.bvh.shapecast({
        intersectsBounds:box=>bounds.intersectsBox(box),
        intersectsTriangle:tri=>{
          const fraction=triangleImpact(tri,start,delta,radius,limit);
          if (Number.isFinite(fraction) && (!first || fraction<limit)) {
            limit=fraction;
            const center=start.clone().addScaledVector(delta,fraction);
            const point=tri.closestPointToPoint(center,new THREE.Vector3()).add(chunk.origin);
            first={fraction,point,center:center.add(chunk.origin),surfaceId:chunk.id};
          }
          return fraction===0;
        }
      });
    }
    return first;
  }

  public queryGlide(position: Vec3, range: number, onlyChunk?: string) {
    return this.queryNearest(position, range, onlyChunk, true);
  }

  public queryNearest(position: Vec3, maxDistance: number, onlyChunk?: string, contact = false): SurfaceQuery | null {
    if (!(maxDistance >= 0)) return null;
    this.queryPoint.set(position.x, position.y, position.z);
    this.lastBroadPhaseCandidates = 0;
    this.lastQueries = 0;

    let bestDistance = maxDistance;
    let bestChunk: IndexedChunk | null = null;
    let triangle = -1;
    const bestPoint = new THREE.Vector3();

    for (const chunk of this.chunks.values()) {
      if (onlyChunk && chunk.id !== onlyChunk) continue;
      this.localPoint.copy(this.queryPoint).sub(chunk.origin);
      if (chunk.bounds.distanceToPoint(this.localPoint) > bestDistance) continue;
      this.lastBroadPhaseCandidates += 1;
      this.lastQueries += 1;
      const hit = chunk.bvh.closestPointToPoint(this.localPoint, {
        point: this.hitPoint,
        distance: Number.POSITIVE_INFINITY,
        faceIndex: -1,
      }, 0, bestDistance);
      if (!hit || hit.distance >= bestDistance) continue;
      bestDistance = hit.distance;
      bestChunk = chunk;
      triangle = hit.faceIndex;
      bestPoint.copy(hit.point).add(chunk.origin);
    }

    if (!bestChunk) return null;
    let frame: SurfaceQuery['contact'];
    if (contact) {
      const geometry = bestChunk.bvh.geometry;
      const vertices = geometry.getAttribute('position');
      const vertex = (i: number) => new THREE.Vector3().fromBufferAttribute(vertices, geometry.index?.getX(i) ?? i);
      const i = 3 * triangle;
      const first = geometry.index?.getX(i) ?? i;
      const surface = bestChunk.surfaceSpans?.find(span => first >= span.first && first < span.end);
      const normal = THREE.Triangle.getNormal(vertex(i),vertex(i+1),vertex(i+2),new THREE.Vector3());
      if (normal.dot(this.queryPoint.clone().sub(bestPoint)) < 0) normal.negate();
      frame = { normal, localPoint: bestPoint.clone().sub(bestChunk.origin), triangle, geometryId:bestChunk.geometryId, velocity:{x:0,y:0,z:0},
        ...(surface ? { logicalSurfaceId: surface.id } : {}) };
    }
    return {
      ...(frame ? {contact:frame} : {}),
      distance: bestDistance,
      point: { x: bestPoint.x, y: bestPoint.y, z: bestPoint.z },
      chunkId: bestChunk.id,
      surfaceId: bestChunk.id,
    };
  }

  public getStats(): WorldAdapterStats {
    return {
      chunks: this.chunks.size,
      bvhCount: this.chunks.size,
      lastBroadPhaseCandidates: this.lastBroadPhaseCandidates,
      lastQueries: this.lastQueries,
    };
  }

  public dispose(): void {
    if (this.chunks.size) this.revision++;
    this.chunks.clear();
  }
}
