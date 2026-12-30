import { Box3, Triangle, Vector3 } from 'three'
import type { Vec3 } from './core/math.js'
import { HZ, vector } from './rigid.js'
import type { Witness } from './horizon.js'
import { triangleImpact } from './world/sweep.js'

interface Cell {
  box: Box3
  left?: Cell
  right?: Cell
  faces?: number[]
}

interface AtlasKinematics {
  origin: (seconds:number) => Vector3
  velocity: (seconds:number) => Vector3
  local: (position:Vector3, seconds:number) => Vector3
  wave: (seconds:number) => number
  acceleration: number
  spin: number
  frequency: number
}

/** A persistent material-space BVH. Each box encloses every phase of its vertices. */
export function atlasCollision(points: Vector3[], offsets: Vector3[], indices: number[], k: AtlasKinematics) {
  const faces = Array.from({ length:indices.length/3 }, (_,i) => {
    const ids = indices.slice(3*i,3*i+3)
    const common = new Vector3(), box = new Box3()
    for (const id of ids) {
      common.add(offsets[id])
      box.expandByPoint(points[id].clone().add(offsets[id]))
      box.expandByPoint(points[id].clone().sub(offsets[id]))
    }
    common.divideScalar(3)
    return { box, ids, common, spread:Math.max(...ids.map(id=>offsets[id].distanceTo(common))) }
  })
  function build(ids: number[]): Cell {
    const box = new Box3()
    for (const id of ids) box.union(faces[id].box)
    if (ids.length <= 8) return { box, faces:ids }
    const size = box.getSize(new Vector3())
    const axis = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z'
    const key = (id:number) => faces[id].box.min[axis] + faces[id].box.max[axis]
    ids.sort((a,b)=>key(a)-key(b)||a-b)
    const split = ids.length >>> 1
    return { box, left:build(ids.slice(0,split)), right:build(ids.slice(split)) }
  }
  const root = build(faces.map((_,i)=>i))
  function triangle(ids:number[], wave:number) {
    const p = (i:number) => points[ids[i]].clone().addScaledVector(offsets[ids[i]],wave)
    return new Triangle(p(0),p(1),p(2))
  }
  function nearest(p:Vec3, range:number, tick:number) {
    if (!(Number.isFinite(range) && range>0) || !Number.isSafeInteger(tick) || tick<0 || tick>HZ*3600) {
      throw Error('INVALID_ATLAS_QUERY')
    }
    const center = k.local(vector(p),tick/HZ), wave = k.wave(tick/HZ), nearest = new Vector3()
    const contact = new Vector3()
    let result = range, face = -1, ambiguous = false
    function query(cell:Cell) {
      if (cell.box.distanceToPoint(center) > result + 1e-8) return
      if (cell.faces) {
        for (const i of cell.faces) {
          triangle(faces[i].ids,wave).closestPointToPoint(center,nearest)
          const d = center.distanceTo(nearest)
          if (d>range || d>result+1e-8) continue
          if (face<0 || d<result-1e-8) {
            contact.copy(nearest)
            result=d
            face=i
            ambiguous=false
          } else {
            if (contact.distanceTo(nearest)>1e-7) ambiguous=true
            result=Math.min(result,d)
            if (i<face) { face=i; contact.copy(nearest) }
          }
        }
      } else { query(cell.left!); query(cell.right!) }
    }
    query(root)
    return { distance:result, face, contact, ambiguous }
  }
  const distance = (p:Vec3,range:number,tick:number) => nearest(p,range,tick).distance

  function sweep(a:Vec3,b:Vec3,radius:number,first:number,last:number): Witness {
    if (![first,last].every(Number.isSafeInteger) || first<0 || last>HZ*3600 || first>=last ||
        !(Number.isFinite(radius) && radius>0 && radius<=100)) throw Error('INVALID_ATLAS_SWEEP')
    const start = vector(a), finish = vector(b), t = first/HZ, u = last/HZ
    const velocity = finish.clone().sub(start).divideScalar(u-t)
    // Bound q'' of the moving centre in the local chart. The rotation is
    // uniform, and translation has constant acceleration.
    const range = Math.max(start.distanceTo(k.origin(t)),finish.distanceTo(k.origin(u))) +
      k.acceleration*(u-t)**2/8
    const relative = Math.max(velocity.distanceTo(k.velocity(t)),velocity.distanceTo(k.velocity(u)))
    const curvature = k.acceleration + 2*k.spin*relative + k.spin*k.spin*range
    const margin = curvature*(u-t)**2/8
    const from = k.local(start,t), to = k.local(finish,u)
    const bounds = new Box3().setFromPoints([from,to]).expandByScalar(radius+margin+1e-7)
    let budget = 32768

    function check(face:typeof faces[number], lo:number, hi:number, left:Vector3, right:Vector3,
      depth:number): Witness {
      if (--budget < 0) return 'UNKNOWN'
      const mid = (lo+hi)/2, dt = hi-lo, phase = k.wave(mid)
      const surface = triangle(face.ids,phase)
      // Move the common mode into the body chord. Only the residual vertex
      // displacements need an O(dt) term. A translating lift has spread zero.
      const x = left.clone().addScaledVector(face.common,phase-k.wave(lo))
      const delta = right.clone().addScaledVector(face.common,phase-k.wave(hi)).sub(x)
      const error = (curvature + face.common.length()*k.frequency**2)*dt*dt/8 +
        face.spread*Math.min(2,Math.abs(k.frequency)*dt/2) + 1e-7
      if (!Number.isFinite(triangleImpact(surface,x,delta,radius+error,1))) return 'CLEAR'
      if (radius>error && Number.isFinite(triangleImpact(surface,x,delta,radius-error,1))) return 'HIT'
      if (depth===0 || mid===lo || mid===hi) return 'UNKNOWN'
      const center = k.local(start.clone().lerp(finish,(mid-t)/(u-t)),mid)
      const before = check(face,lo,mid,left,center,depth-1)
      if (before==='HIT') return before
      const after = check(face,mid,hi,center,right,depth-1)
      return after==='HIT' ? after : before==='UNKNOWN' ? before : after
    }
    function query(cell: Cell): Witness {
      if (!cell.box.intersectsBox(bounds)) return 'CLEAR'
      if (budget<=0) return 'UNKNOWN'
      let status: Witness = 'CLEAR'
      if (cell.faces) {
        for (const id of cell.faces) {
          const face = faces[id]
          if (!face.box.intersectsBox(bounds)) continue
          const result = check(face,t,u,from,to,10)
          if (result==='HIT') return result
          if (result==='UNKNOWN') status = result
        }
      } else {
        const left = query(cell.left!)
        if (left==='HIT') return left
        const right = query(cell.right!)
        if (right==='HIT') return right
        if (left==='UNKNOWN' || right==='UNKNOWN') status='UNKNOWN'
      }
      return status
    }
    return query(root)
  }
  return { distance, nearest, sweep }
}
