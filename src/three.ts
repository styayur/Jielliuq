import { Matrix4, Quaternion, Vector3, type Object3D, type Mesh, type BufferGeometry } from 'three';
import { ChunkedWorldAdapter } from './world/chunkedWorldAdapter.js';
import type { Vec3 } from './core/math.js';
import type { StaticWorld } from './runtime.js';

export interface Collider { id: string; geometry: BufferGeometry; matrix?: Matrix4 }

async function digest(data: Uint8Array<ArrayBuffer>) {
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}

/** Bakes rigid transforms and positive uniform scale into private world-space triangles. */
export async function createStaticWorld(colliders: Collider[], epoch = 1): Promise<StaticWorld> {
  const adapter = new ChunkedWorldAdapter();
  const identities = [];
  if (!Number.isSafeInteger(epoch) || epoch < 0) throw Error('INVALID_WORLD_EPOCH');
  for (const {id, geometry, matrix = new Matrix4()} of colliders) {
    if (!id || adapter.hasChunk(id)) throw Error('INVALID_SURFACE_ID');
    const t = new Vector3(), r = new Quaternion(), s = new Vector3();
    matrix.decompose(t, r, s);
    const rigid = new Matrix4().compose(t, r, s);
    if (!(s.x > 0 && Math.abs(s.x-s.y) < 1e-8 && Math.abs(s.x-s.z) < 1e-8) ||
      !rigid.elements.every((v,i) => Math.abs(v-matrix.elements[i]) < 1e-8)) throw Error('UNSUPPORTED_TRANSFORM');
    const baked = geometry.clone().applyMatrix4(matrix);
    // Collision consumes the entire declared triangle mesh; drawRange and groups are render metadata.
    baked.setDrawRange(0,Infinity);
    baked.clearGroups();
    const positions = baked.getAttribute('position');
    const count = baked.index?.count ?? positions?.count;
    if (!positions || positions.itemSize !== 3 || !count || count % 3) throw Error('INVALID_TRIANGLES');
    const coordinates = new Float64Array(count * 3);
    const corners = [new Vector3(),new Vector3(),new Vector3()];
    for (let i=0; i<count; i++) {
      const corner = corners[i%3].fromBufferAttribute(positions, baked.index?.getX(i) ?? i);
      corner.toArray(coordinates, i*3);
      if (i%3 === 2 && !(corners[1].sub(corners[0]).cross(corners[2].sub(corners[0])).lengthSq() > 0))
        throw Error('INVALID_TRIANGLES');
    }
    if (!coordinates.every(Number.isFinite)) throw Error('INVALID_TRIANGLES');
    const contentHash = await digest(new Uint8Array(coordinates.buffer));
    baked.uuid = id + "/" + contentHash;
    identities.push([id,contentHash]);
    baked.computeBoundingBox();
    adapter.addChunk({ id, geometry:baked, bounds:baked.boundingBox!, origin:{x:0,y:0,z:0},chunkX:0,chunkZ:0 });
  }
  const fingerprint = await digest(new TextEncoder().encode(JSON.stringify(identities)));
  const queryGlide = (p:Vec3, radius:number) => adapter.queryGlide(p,radius);
  const sweepSphere = adapter.sweepSphere.bind(adapter);
  return Object.freeze({ sweepSphere, epoch, fingerprint, querySurface:(p:Vec3,r:number,id:string)=>adapter.queryGlide(p,r,id), queryGlide, queryGlideAhead:queryGlide,
    queryNearest:(p:Vec3, radius:number) => adapter.queryNearest(p,radius),
    isGlideVolumeCovered:() => true,
    glideChordClear(a:Vec3,b:Vec3,radius:number) {
      return sweepSphere(a,b,radius)===null;
    }
  });
}

/** Explicit collision-node allowlist for static meshes in a loaded GLB scene. */
export function sceneColliders(root:Object3D, names:readonly string[]): Collider[] {
  root.updateWorldMatrix(true,true);
  const result:Collider[]=[];
  root.traverse(node => {
    if (!names.includes(node.name)) return;
    const mesh=node as Mesh;
    if (!mesh.isMesh || 'isSkinnedMesh' in mesh || 'isInstancedMesh' in mesh || mesh.morphTargetInfluences?.length)
      throw Error('UNSUPPORTED_COLLIDER');
    result.push({id:node.name,geometry:mesh.geometry,matrix:mesh.matrixWorld.clone()});
  });
  if (!names.length || result.length!==names.length || new Set(result.map(c=>c.id)).size!==names.length)
    throw Error('MISSING_COLLISION_LAYER');
  return result;
}

export { ChunkedWorldAdapter } from './world/chunkedWorldAdapter.js';
