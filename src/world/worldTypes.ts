import type { Box3, BufferGeometry } from 'three';
import type { Vec3 } from '../core/math.js';

export interface CollisionChunk {
  id: string;
  chunkX: number;
  chunkZ: number;
  origin: Vec3;
  bounds: Box3;
  geometry: BufferGeometry;
  surfaceSpans?: CollisionSurfaceSpan[];
}

/** Original vertex indices survive the BVH's triangle permutation. End is exclusive. */
export interface CollisionSurfaceSpan { first: number; end: number; id: string }

export interface SurfaceQuery {
  contact?: {
    normal: Vec3; velocity: Vec3; localPoint: Vec3; triangle: number; geometryId: string;
    /** Optional world-scoped identity shared by collision patches of one logical surface. */
    logicalSurfaceId?: string;
  };
  distance: number;
  point: Vec3;
  chunkId: string;
  surfaceId: string;
}

export interface SweptSurfaceContact {
  fraction: number;
  hit: SurfaceQuery;
  velocity: Vec3;
}

export interface SweepHit {
  fraction:number; surfaceId:string; point:Vec3; center:Vec3;
}
export interface SurfaceProvider {
  /** Increment on activation, retirement or reset if a query can change the collision set. */
  readonly collisionRevision?: number;
  querySurface?(position:Vec3,range:number,surfaceId:string):SurfaceQuery|null;
  sweepSphere?(from:Vec3,to:Vec3,radius:number):SweepHit|null;
  /** True when the whole ball has loaded collision data. */
  isGlideVolumeCovered?(center: Vec3, radius: number): boolean;
  /** Conservative clearance for a short chord, in seconds from the current pose. */
  glideChordClear?(from: Vec3, to: Vec3, radius: number, start: number, end: number): boolean;
  /** Distance at the probe time, with contact point and frame in the current world pose. */
  queryGlideAhead?(position: Vec3, range: number, seconds: number, includeObstacles?: boolean): SurfaceQuery | null;
  queryGlide?(position: Vec3, range: number): SurfaceQuery | null;
  queryNearest(position: Vec3, maxDistance: number): SurfaceQuery | null;
  queryProximity?(position: Vec3, maxDistance: number): SurfaceQuery | null;
  queryStatic?(position: Vec3, maxDistance: number): SurfaceQuery | null;
  sweepDynamic?(from: Vec3, to: Vec3, radius: number): SweptSurfaceContact | null;
}

export const queryFlightSurface = (world: SurfaceProvider, position: Vec3, maxDistance: number): SurfaceQuery | null =>
  world.queryProximity ? world.queryProximity(position, maxDistance) : world.queryNearest(position, maxDistance);
