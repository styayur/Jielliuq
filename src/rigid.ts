import { Box3, Quaternion, Vector3, type BufferGeometry } from 'three';
import { createStaticWorld } from './three.js';
import type { Vec3 } from './core/math.js';

/** World metres, seconds, rad/s. The local origin is the rotation pivot at t=0. */
export interface RigidSurface {
  id: string;
  revision: number;
  geometry: BufferGeometry;
  origin: Vec3;
  /** Initial local-to-world rotation, followed by world-axis spin. */
  orientation?: {x:number;y:number;z:number;w:number};
  linear?: Vec3;
  acceleration?: Vec3;
  angular?: Vec3;
  obstacle?: boolean;
  /** Inclusive start, exclusive end. Disappearance is an authored retirement. */
  firstTick?: number;
  endTick?: number;
}
export interface RigidContact {
  id: string;
  revision: number;
  local: Vec3;
  point: Vec3;
  normal: Vec3;
  velocity: Vec3;
  distance: number;
  triangle: number;
}
export interface Encounter {
  id: string;
  revision: number;
  /** Interval containing a possible contact, not a certified time of impact. */
  start: number;
  end: number;
  inflation: number;
  /** Linearized estimate inside the conservative interval. */
  estimate: number;
  relativeVelocity: Vec3;
  normal: Vec3;
}

export const HZ = 120;
const zero = { x: 0, y: 0, z: 0 };
export function vector(p: Vec3, max = 1e6) {
  if (!p || ![p.x,p.y,p.z].every(x => Number.isFinite(x) && Math.abs(x) <= max))
    throw Error('INVALID_VECTOR');
  return new Vector3(p.x,p.y,p.z);
}
export const point = ({ x,y,z }: Vec3): Vec3 => ({ x,y,z });
function seconds(t: number) {
  if (!Number.isFinite(t) || t < 0 || t > 3600) throw Error('INVALID_TIME');
  return t;
}
const validId = (id: string) => typeof id === 'string' && id.trim() && id.length <= 128;
const integral = (n: number) => Number.isSafeInteger(n) && n >= 0;
const digest = async (x: unknown) => {
  const bytes = new TextEncoder().encode(JSON.stringify(x));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  return Array.from(hash, b => b.toString(16).padStart(2,'0')).join('');
};

async function compile(spec: RigidSurface) {
  if (!spec || Object.keys(spec).some(k=>!['id','revision','geometry','origin','orientation','linear','angular','acceleration',
    'firstTick','endTick','obstacle'].includes(k))) throw Error('INVALID_SURFACE');
  const { id, revision, obstacle = false, firstTick = 0, endTick = 3600*HZ+1 } = spec;
  if (!validId(id) || !integral(revision) || typeof obstacle !== 'boolean' ||
      !integral(firstTick) || !integral(endTick) || firstTick >= endTick || endTick > 3600*HZ+1)
    throw Error('INVALID_SURFACE');
  const p = vector(spec.origin), v = vector(spec.linear ?? zero, 2000);
  const a = vector(spec.acceleration ?? zero, 500), omega = vector(spec.angular ?? zero, 100);
  const initial = new Quaternion();
  if (spec.orientation !== undefined) {
    const q = spec.orientation;
    if (!q || ![q.x,q.y,q.z,q.w].every(Number.isFinite) ||
        Math.abs(initial.set(q.x,q.y,q.z,q.w).lengthSq()-1)>1e-6) throw Error('INVALID_ROTATION');
    initial.normalize();
  }
  const speed = omega.length(), axis = omega.clone().normalize();
  // The caller can release or edit its render geometry after construction.
  const geometry = spec.geometry.clone();
  if (geometry.morphAttributes.position?.length || !geometry.getAttribute('position'))
    throw Error('UNSUPPORTED_GEOMETRY');
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  if (box.isEmpty() || ![...box.min.toArray(), ...box.max.toArray()].every(x => Math.abs(x) <= 1e5))
    throw Error('INVALID_GEOMETRY_BOUNDS');
  const radius = Math.hypot(...box.min.toArray().map((x,i) => Math.max(Math.abs(x),Math.abs(box.max.getComponent(i)))));
  const local = await createStaticWorld([{id,geometry}]);
  const identity = [id,revision,local.fingerprint,p,v,a,omega,initial.toArray(),obstacle,firstTick,endTick];
  const origin = (t: number) => p.clone().addScaledVector(v,t).addScaledVector(a,t*t/2);
  const velocity = (t: number) => v.clone().addScaledVector(a,t);
  const rotation = (t: number) => new Quaternion().setFromAxisAngle(axis,speed*t).multiply(initial);
  const active = (t: number) => t >= firstTick/HZ && t < endTick/HZ;
  const toLocal = (b: Vector3,t: number) => b.clone().sub(origin(t)).applyQuaternion(rotation(t).invert());
  function pose(t: number) {
    seconds(t);
    const q = rotation(t);
    return {id,revision,active:active(t),origin:point(origin(t)),linear:point(velocity(t)),
      angular:point(omega),quaternion:{x:q.x,y:q.y,z:q.z,w:q.w}};
  }
  function bounds(t: number,u: number) {
    seconds(t); seconds(u);
    if (u < t) throw Error('REVERSED_INTERVAL');
    // Translation departs from its chord by at most |a| h²/8. The pivot sphere
    // contains every rotation, even if many revolutions occur between samples.
    return new Box3().setFromPoints([origin(t),origin(u)])
      .expandByScalar(radius + a.length()*(u-t)**2/8 + 1e-7);
  }
  function contact(center: Vector3,t: number,range: number): RigidContact | null {
    if (!active(t)) return null;
    const hit = local.queryGlide!(toLocal(center,t),range);
    if (!hit?.contact) return null;
    const q = rotation(t), offset = new Vector3().copy(hit.point).applyQuaternion(q);
    const normal = new Vector3().copy(hit.contact.normal);
    // A BVH tie at a coplanar seam can return the slab's vertical end face.
    // Keep the original witness. Replace a tangential normal only with a
    // face actually observed on the same mesh beside this exact edge.
    const probe = toLocal(center,t), radial = probe.clone().sub(hit.point).normalize();
    if (Math.abs(radial.dot(normal)) < 1e-7) {
      for (const sign of [-1,1]) {
        const near = local.queryGlide!(probe.clone().addScaledVector(normal,sign*1e-5),range);
        if (near?.contact && radial.dot(near.contact.normal) > 1-1e-8 &&
            new Vector3().copy(near.point).distanceTo(hit.point) <= 1.01e-5) {
          normal.copy(near.contact.normal);
          break;
        }
      }
    }
    return {id,revision,local:point(hit.point),distance:hit.distance,triangle:hit.contact.triangle,
      normal:point(normal.applyQuaternion(q)),
      point:point(origin(t).add(offset)), velocity:point(velocity(t).add(omega.clone().cross(offset)))};
  }
  function sweep(from: Vector3,to: Vector3,r: number,t: number,u: number): Encounter | null {
    // Clip to lifetime. Include retirement itself on the preceding interval.
    const lo = Math.max(t,firstTick/HZ), hi = Math.min(u,endTick/HZ);
    if (lo > hi || t >= endTick/HZ) return null;
    const at = (s: number) => from.clone().lerp(to,(s-t)/(u-t));
    const b0 = at(lo), b1 = at(hi);
    if (!bounds(lo,hi).intersectsBox(new Box3().setFromPoints([b0,b1]).expandByScalar(r))) return null;
    // For q = Rᵀ(b - p), |q''| <= |a| + 2|w| max|b'-p'| + |w|² max|b-p|.
    const body = to.clone().sub(from).divideScalar(u-t);
    const relative = (s: number) => velocity(s).sub(body).length();
    const range = Math.max(b0.distanceTo(origin(lo)),b1.distanceTo(origin(hi))) + a.length()*(hi-lo)**2/8;
    const curvature = a.length() + 2*speed*Math.max(relative(lo),relative(hi)) + speed*speed*range;
    const n = Math.min(128,Math.max(1,Math.ceil((hi-lo)*Math.sqrt(curvature/(8*0.001)))));
    const inflation = curvature*((hi-lo)/n)**2/8 + 1e-6;
    let start = lo, left = toLocal(b0,lo);
    for (let i = 1; i <= n; i++) {
      const end = i === n ? hi : lo+(hi-lo)*i/n, right = toLocal(at(end),end);
      const impact = local.sweepSphere!(left,right,r+inflation);
      if (impact) {
        const estimate = start+(end-start)*impact.fraction;
        const q = rotation(estimate);
        const lever = new Vector3().copy(impact.point).applyQuaternion(q);
        const relativeVelocity = body.clone().sub(velocity(estimate)).sub(omega.clone().cross(lever));
        const normal = new Vector3().subVectors(impact.center,impact.point).normalize().applyQuaternion(q);
        return {id,revision,start,end,inflation,estimate,relativeVelocity:point(relativeVelocity),normal:point(normal)};
      }
      start = end; left = right;
    }
    return null;
  }
  return {id,revision,identity,obstacle,pose,contact,bounds,sweep,firstTick,endTick};
}

/** Build a finite immutable scene. Supply every obstacle, including static ones. */
export async function createRigidWorld(surfaces: readonly RigidSurface[], epoch = 1) {
  if (!integral(epoch) || !Array.isArray(surfaces)) throw Error('INVALID_SCENE');
  const parts = await Promise.all(Array.from(surfaces,compile));
  parts.sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : a.firstTick-b.firstTick);
  for (let i = 0; i < parts.length; i++) {
    const x = parts[i], prev = parts[i-1];
    if (prev && prev.id === x.id && (prev.endTick > x.firstTick || prev.revision >= x.revision))
      throw Error('AMBIGUOUS_LIFETIME');
  }
  const fingerprint = await digest([epoch,parts.map(x=>x.identity)]);
  const get = (id: string,t: number) => parts.find(x => x.id === id && x.firstTick/HZ <= t && t < x.endTick/HZ);
  return Object.freeze({
    epoch, fingerprint,
    nearby(center:Vec3,t:number,range:number,includeObstacles=false) {
      seconds(t);
      if (!Number.isFinite(range) || range <= 0) throw Error('INVALID_RANGE');
      const x=vector(center);
      const hits:RigidContact[]=[];
      for (const part of parts) {
        if ((!includeObstacles && part.obstacle) || part.firstTick/HZ>t || part.endTick/HZ<=t ||
            part.bounds(t,t).distanceToPoint(x)>range) continue;
        const hit=part.contact(x,t,range);
        if (hit) hits.push(hit);
      }
      return hits.sort((a,b)=>a.distance-b.distance);
    },
    pose(id: string,t: number) { return get(id,seconds(t))?.pose(t) ?? null; },
    bounds(id: string,t: number,u: number) {
      if (seconds(t) > seconds(u)) throw Error('REVERSED_INTERVAL');
      const box = new Box3();
      for (const part of parts) if (part.id === id && part.firstTick/HZ <= u && t < part.endTick/HZ)
        box.union(part.bounds(t,u));
      return box.isEmpty() ? null : {min:point(box.min),max:point(box.max)};
    },
    contact(id: string,center: Vec3,t: number,range = 100) {
      if (!Number.isFinite(range) || range <= 0) throw Error('INVALID_RANGE');
      const part = get(id,seconds(t));
      return !part || part.obstacle ? null : part.contact(vector(center),t,range);
    },
    sweep(from: Vec3,to: Vec3,radius: number,t: number,u: number) {
      // Subtracting two tick times can round a one-second span above 1.
      // Accept only the exact tick endpoints in that case. Sweep the full interval.
      if (!(Number.isFinite(radius) && radius > 0 && radius <= 100) || seconds(t) >= seconds(u) ||
          u-t < 1e-9 || (u-t > 1 && (t !== Math.round(t*HZ)/HZ || u !== (Math.round(t*HZ)+HZ)/HZ)))
        throw Error('INVALID_SWEEP');
      const a = vector(from), b = vector(to);
      let earliest: Encounter | null = null;
      for (const part of parts) {
        const hit = part.sweep(a,b,radius,t,u);
        if (hit && (!earliest || hit.start < earliest.start || (hit.start===earliest.start && hit.estimate<earliest.estimate))) earliest = hit;
      }
      return earliest;
    }
  });
}
export type RigidWorld = Awaited<ReturnType<typeof createRigidWorld>>;
