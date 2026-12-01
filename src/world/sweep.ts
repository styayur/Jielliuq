import { Triangle, Vector3 } from 'three';

// Earliest contact with the two offset faces, three edge cylinders and vertex spheres.
// The swept sphere and triangle are expressed in the same local coordinate frame.
export function triangleImpact(triangle: Triangle, start: Vector3, delta: Vector3, radius: number, limit: number) {
  const nearest = triangle.closestPointToPoint(start, new Vector3());
  if (nearest.distanceToSquared(start) <= radius * radius) return 0;
  let best = Infinity;
  const accept = (t:number) => t >= 0 && t <= limit && t < best;
  const n = triangle.getNormal(new Vector3());
  const height = nearest.subVectors(start, triangle.a).dot(n);
  const slope = delta.dot(n);
  if (slope !== 0) for (const offset of [radius, -radius]) {
    const t = (offset-height)/slope;
    if (accept(t) && triangle.containsPoint(nearest.copy(start).addScaledVector(delta,t).addScaledVector(n,-offset))) best=t;
  }
  // First root of |p + t*v|² = r². Projection perpendicular to an edge
  // reduces an infinite cylinder to the same equation as a sphere.
  function entry(p:Vector3, v:Vector3) {
    const a=v.lengthSq(), b=p.dot(v), c=p.lengthSq()-radius*radius;
    const d=b*b-a*c;
    if (a===0 || b>=0 || d<0 || c<0) return Infinity;
    return c/(-b+Math.sqrt(d));
  }
  const ends=[triangle.a,triangle.b,triangle.c];
  const p=new Vector3(), axis=new Vector3(), perp=new Vector3();
  for (let i=0;i<3;i++) {
    const v=ends[i];
    p.subVectors(start,v);
    const vertexTime=entry(p,delta);
    if (accept(vertexTime)) best=vertexTime;
    axis.subVectors(ends[(i+1)%3],v);
    const length=axis.length();
    if (!length) continue;
    axis.divideScalar(length);
    const along=p.dot(axis), speed=delta.dot(axis);
    const edgeTime=entry(p.addScaledVector(axis,-along),perp.copy(delta).addScaledVector(axis,-speed));
    const foot=along+edgeTime*speed;
    if (accept(edgeTime) && foot>=0 && foot<=length) best=edgeTime;
  }
  return best;
}
