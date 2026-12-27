import { Vector3 } from 'three'
import type { Vec3 } from './core/math.js'
import { vector, point } from './rigid.js'

type Stop = 'DONE' | 'BOUNDARY' | 'VERTEX' | 'CREASE' | 'LIMIT'
interface Edge {
  a:number
  b:number
  face:number
  length:number
  axis:Vector3
  inward:Vector3
  other:number
  angle:number
}
const unit = (d:Vector3) => {
  if (d.lengthSq()<1e-24) throw Error('UNDEFINED_DIRECTION')
  return d.normalize()
}
const valid = (i:number, n:number) => Number.isInteger(i) && i>=0 && i<n

/** Indexed, consistently wound manifold edges. Distinct vertex indices never weld implicitly. */
export function createIntrinsicMesh(vertices:readonly Vec3[], indices:ArrayLike<number>) {
  const p = Array.from(vertices,v=>vector(v))
  if (!indices.length || indices.length%3) throw Error('INVALID_TRIANGLES')
  const edges = new Map<string,Edge>()
  const links = p.map(()=>new Map<number,number>())
  const faces = Array.from({length: indices.length/3},(_,face)=>{
    const ids = [0,1,2].map(i=>indices[3*face+i])
    if (!ids.every(i=>valid(i,p.length))) throw Error('INVALID_INDEX')
    const [a,b,c] = ids.map(i=>p[i])
    const normal = b.clone().sub(a).cross(c.clone().sub(a))
    const area = normal.length()/2
    const scale = Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a))
    if (area<=Math.max(1e-16,scale*scale*1e-10)) throw Error('DEGENERATE')
    normal.normalize()
    const sides = ids.map((a,i):Edge=>{
      const b=ids[(i+1)%3], key=Math.min(a,b)+','+Math.max(a,b)
      const axis=p[b].clone().sub(p[a]), length=axis.length()
      axis.normalize()
      const side={a,b,face,length,axis,inward:normal.clone().cross(axis),other:-1,angle:0}
      const twin=edges.get(key)
      if (twin) {
        if (twin.other>=0) throw Error('NON_MANIFOLD')
        if (twin.a===a) throw Error('WINDING')
        side.other=twin.face
        twin.other=face
      } else {
        edges.set(key,side)
        links[a].set(b,length)
        links[b].set(a,length)
      }
      return side
    })
    return {sides,normal,area,origin:a,epsilon:Math.max(1e-9,scale*1e-10)}
  })
  // Signed hinge rotation. Reversing both the axis and face order preserves the angle.
  for (const f of faces) for (const e of f.sides) if (e.other>=0) {
    const n=faces[e.other].normal
    e.angle=Math.atan2(e.axis.dot(f.normal.clone().cross(n)),f.normal.dot(n))
  }
  function get(id:number) {
    if (!valid(id,faces.length)) throw Error('INVALID_FACE')
    return faces[id]
  }
  function trace(face:number,start:Vec3,velocity:Vec3,length:number,
    {maxBend=Math.PI,maxCrossings=128}:{maxBend?:number;maxCrossings?:number}={}) {
    const f=get(face), position=vector(start)
    if (!Number.isFinite(length) || length<0 || !(maxBend>=0 && maxBend<=Math.PI) ||
        !Number.isInteger(maxCrossings) || maxCrossings<0 || maxCrossings>65536)
      throw Error('INVALID_TRACE')
    const height=position.clone().sub(f.origin).dot(f.normal)
    if (Math.abs(height)>f.epsilon ||
        f.sides.some(e=>position.clone().sub(p[e.a]).dot(e.inward)<-f.epsilon))
      throw Error('OFF_FACE')
    position.addScaledVector(f.normal,-height)
    const forward=unit(vector(velocity).projectOnPlane(f.normal))
    let distance=0,crossings=0
    const result=(reason:Stop)=>({reason,face,crossings,distance,position:point(position),forward:point(forward)})
    while (distance<length) {
      const current=faces[face]
      let exit:Edge|undefined, t=Infinity
      for (const e of current.sides) {
        const rate=-forward.dot(e.inward)
        if (rate<=1e-12) continue
        const d=Math.max(0,position.clone().sub(p[e.a]).dot(e.inward))/rate
        if (d<t) { exit=e; t=d }
      }
      // Decide whether the next edge is reachable before adding distances.
      // d + (length - d) can round one ulp below length. That residual must
      // never project a finished segment onto a more distant hinge.
      const remaining=length-distance
      if (!exit || t>=remaining) {
        position.addScaledVector(forward,remaining)
        distance=length
        break
      }
      position.addScaledVector(forward,t)
      distance+=t
      const along=position.clone().sub(p[exit.a]).dot(exit.axis)
      if (Math.min(along,exit.length-along)<=current.epsilon) return result('VERTEX')
      if (exit.other<0) return result('BOUNDARY')
      if (Math.abs(exit.angle)>maxBend || Math.abs(exit.angle)>=Math.PI-1e-9) return result('CREASE')
      if (crossings>=maxCrossings) return result('LIMIT')
      face=exit.other
      crossings++
      position.copy(p[exit.a]).addScaledVector(exit.axis,along)
      unit(forward.applyAxisAngle(exit.axis,exit.angle).projectOnPlane(faces[face].normal))
    }
    return result('DONE')
  }

  // Half each integrated hinge curvature belongs to each adjacent triangle.
  function frame(face:number,direction:Vec3,gravity:Vec3,maxNormalAcceleration:number) {
    if (!(maxNormalAcceleration>0 && Number.isFinite(maxNormalAcceleration))) throw Error('INVALID_ACCELERATION')
    const {normal,sides,area}=get(face)
    const forward=unit(vector(direction).projectOnPlane(normal)), lateral=normal.clone().cross(forward)
    let a=0,b=0,c=0
    for (const e of sides) {
      const k=-e.angle*e.length/(2*area), u=forward.dot(e.inward), v=lateral.dot(e.inward)
      a+=k*u*u
      b+=k*u*v
      c+=k*v*v
    }
    const mid=(a+c)/2, rad=Math.hypot((a-c)/2,b), g=vector(gravity)
    return {forward:point(forward),lateral:point(lateral),normal:point(normal),
      gravity:point(g.clone().projectOnPlane(normal)),normalGravity:g.dot(normal),
      principal:[mid-rad,mid+rad],curvature:a, boundary:sides.some(e=>e.other<0),
      speedLimit:Math.abs(a)<1e-12?null:Math.sqrt(maxNormalAcceleration/Math.abs(a))}
  }

  /** Offline single-target Dijkstra. Edge paths bound surface distance from above. */
  function distanceTo(target:number) {
    if (!valid(target,p.length)) throw Error('INVALID_TARGET')
    const distance=new Float64Array(p.length).fill(Infinity), next=new Int32Array(p.length).fill(-1)
    const queue=[{id:target,d:0}]
    distance[target]=0
    while (queue.length) {
      const {id,d}=queue[0], last=queue.pop()!
      if (queue.length) {
        let i=0
        while (2*i+1<queue.length) {
          let j=2*i+1
          if (j+1<queue.length && queue[j+1].d<queue[j].d) j++
          if (queue[j].d>=last.d) break
          queue[i]=queue[j]
          i=j
        }
        queue[i]=last
      }
      if (d!==distance[id]) continue
      for (const [to,w] of links[id]) if (d+w<distance[to]) {
        next[to]=id
        distance[to]=d+w
        let i=queue.length
        while (i && queue[(i-1)>>1].d>d+w) {
          queue[i]=queue[(i-1)>>1]
          i=(i-1)>>1
        }
        queue[i]={id:to,d:d+w}
      }
    }
    return (from:number)=>{
      if (!valid(from,p.length)) throw Error('INVALID_VERTEX')
      if (!Number.isFinite(distance[from])) return null
      return {distance:distance[from],direction:next[from]<0?null:point(p[next[from]].clone().sub(p[from]).normalize())}
    }
  }
  return Object.freeze({trace,frame,distanceTo})
}
