import { Quaternion, Vector3 } from 'three'
import type { Vec3 } from './core/math.js'
import { HZ, point, vector } from './rigid.js'
import { createIntrinsicMesh } from './intrinsic.js'
import type { MotionGeometry } from './horizon.js'
import { atlasCollision } from './atlasCollision.js'

export interface MotionPatch {
  id: string
  vertices: readonly Vec3[]
  indices: ArrayLike<number>
  /** A non-null label explicitly identifies a material vertex shared by patches. */
  seams?: readonly (string|null)[]
  /** Material displacements at unit wave amplitude, in the frame of the pivot. */
  offsets?: readonly Vec3[]
}
export interface AtlasMotion {
  /** Change on every edit to geometry, motion or ownership. */
  revision: string
  origin?: Vec3
  orientation?: {x:number;y:number;z:number;w:number}
  linear?: Vec3
  acceleration?: Vec3
  angular?: Vec3
  frequency?: number
  phase?: number
}
export interface AtlasCursor {
  face: number
  /** Rest-space material coordinates, before wave displacement and rigid pose. */
  local: Vec3
  forward: Vec3
  tick: number
  /** Tangential speed in the instantaneous deformed metric, in m/s. */
  speed: number
  clearance: number
}
export interface AtlasCommand {
  /** Radians per second about the instantaneous oriented normal. */
  turnRate?: number
  tangentialAcceleration?: number
  maxBend?: number
  maxCrossings?: number
}

const zero = { x:0, y:0, z:0 }
const key = (a:number,b:number) => Math.min(a,b)+','+Math.max(a,b)
const named = (id:string) => typeof id==='string' && id.trim().length>0 && id.length<=128
function unit(v:Vector3) {
  if (v.lengthSq()<1e-22) throw Error('UNDEFINED_ATLAS_DIRECTION')
  return v.normalize()
}

// Inverse map on the tangent plane, using the dual edge basis.
function chart(points:Vector3[], ids:number[], offsets:Vector3[], wave:number) {
  const vertex = (id:number) => points[id].clone().addScaledVector(offsets[id],wave)
  const origin = vertex(ids[0]), e1 = vertex(ids[1]).sub(origin), e2 = vertex(ids[2]).sub(origin)
  const cross = e1.clone().cross(e2), area = cross.length(), normal = cross.divideScalar(area)
  const dual1 = e2.clone().cross(normal).divideScalar(area)
  const dual2 = normal.clone().cross(e1).divideScalar(area)
  const tangent = (v:Vector3) => [dual1.dot(v),dual2.dot(v)]
  const coordinates = (p:Vector3) => {
    const [b,c] = tangent(p.clone().sub(origin))
    return [1-b-c,b,c]
  }
  const direction = ([b,c]:number[]) => e1.clone().multiplyScalar(b).addScaledVector(e2,c)
  const location = ([,b,c]:number[]) => origin.clone().addScaledVector(e1,b).addScaledVector(e2,c)
  return { origin,e1,e2,area,normal,tangent,coordinates,direction,location }
}

function compilePatches(patches:readonly MotionPatch[]) {
  const points:Vector3[] = [], offsets:Vector3[] = [], indices:number[] = []
  const labels = new Map<string,number>(), seen = new Set<string>(), owners:string[] = []
  let count = 0
  if (!Array.isArray(patches) || !patches.length || patches.length>1024) throw Error('INVALID_ATLAS')
  for (const patch of patches) {
    const n = patch.vertices.length
    if (!named(patch.id) || seen.has(patch.id) || !Number.isSafeInteger(n) || n<3 ||
        (count+=n)>65536 || !Number.isSafeInteger(patch.indices.length) || patch.indices.length<3 ||
        patch.indices.length%3 || patch.indices.length+indices.length>393216 ||
        (patch.offsets && patch.offsets.length!==n) || (patch.seams && patch.seams.length!==n)) {
      throw Error('INVALID_PATCH')
    }
    seen.add(patch.id)
    const local = new Set<string>(), ids:number[] = []
    for (let i=0;i<n;i++) {
      const p = vector(patch.vertices[i],1e5), d = vector(patch.offsets ? patch.offsets[i] : zero,1e4)
      const label = patch.seams?.[i]
      if (label!=null) {
        if (!named(label) || local.has(label)) throw Error('INVALID_SEAM')
        local.add(label)
        const shared = labels.get(label)
        if (shared!==undefined) {
          if (!points[shared].equals(p) || !offsets[shared].equals(d)) throw Error('SEAM_MISMATCH')
          ids.push(shared)
          continue
        }
        labels.set(label,points.length)
      }
      ids.push(points.length)
      points.push(p)
      offsets.push(d)
    }
    for (let i=0;i<patch.indices.length;i++) {
      const index = patch.indices[i]
      if (!Number.isSafeInteger(index) || index<0 || index>=n) throw Error('INVALID_INDEX')
      indices.push(ids[index])
      if (!(i%3)) owners.push(patch.id)
    }
  }
  // Check the exact same oriented topology used for intrinsic distances.
  const rest = createIntrinsicMesh(points,indices)
  const links = new Map<string,[number,number]>()
  const faces = owners.map((owner,i)=>{
    const ids = indices.slice(i*3,i*3+3)
    const frame = chart(points,ids,offsets,0)
    const d1 = offsets[ids[1]].clone().sub(offsets[ids[0]])
    const d2 = offsets[ids[2]].clone().sub(offsets[ids[0]])
    // The signed projected double-area is a quadratic in sin(phase).
    // Check its stationary point too, including extrema between key frames.
    const first = d1.clone().cross(frame.e2).add(frame.e1.clone().cross(d2))
    const second = d1.clone().cross(d2)
    const a = second.dot(frame.normal), b = first.dot(frame.normal)
    const min = a>0 && Math.abs(b)<2*a ? frame.area-b*b/(4*a) : frame.area+a-Math.abs(b)
    if (!(min>frame.area*1e-5)) throw Error('POSSIBLE_FOLDOVER')
    return { ids, owner, frame, d1, d2, first, second, adjacent:[-1,-1,-1] }
  })
  for (const [i,face] of faces.entries()) {
    for (let j=0;j<3;j++) {
      const id = key(face.ids[(j+1)%3],face.ids[(j+2)%3]), prior = links.get(id)
      if (prior) {
        face.adjacent[j]=prior[0]
        faces[prior[0]].adjacent[prior[1]]=i
      } else links.set(id,[i,j])
    }
  }
  // Accumulate oriented area *before* normalization. The normal field then
  // has the same trace on either side of every sewn edge. An isolated vertex
  // touching another fan is ambiguous and must not share its lift field.
  const lift = points.map(()=>({base:new Vector3(),first:new Vector3(),second:new Vector3(),
    start:-1, count:0}))
  for (const [id,f] of faces.entries()) for (const vertex of f.ids) {
    const m=lift[vertex]
    m.base.addScaledVector(f.frame.normal,f.frame.area)
    m.first.add(f.first)
    m.second.add(f.second)
    m.start=id
    m.count++
  }
  for (const [vertex,m] of lift.entries()) {
    if (m.count<2) continue
    const fan=new Set([m.start])
    for (const id of fan) {
      const f=faces[id]
      for (let i=0;i<3;i++) if (f.ids[i]!==vertex && f.adjacent[i]>=0) fan.add(f.adjacent[i])
    }
    if (fan.size!==m.count) throw Error('NON_MANIFOLD_VERTEX')
  }
  return { points, offsets, indices, faces, rest, lift }
}

function normalizedJet(m:Vector3, v:Vector3, a:Vector3) {
  const length=m.length(), n=unit(m.clone())
  const dn=v.clone().projectOnPlane(n).divideScalar(length)
  const ddn=a.clone().projectOnPlane(n).addScaledVector(dn,-2*v.dot(n))
    .divideScalar(length).addScaledVector(n,-dn.lengthSq())
  return { n,dn,ddn }
}

/** One material atlas, one rigid pivot and a shared harmonic deformation mode. */
export function createMotionAtlas(patches: readonly MotionPatch[], motion: AtlasMotion) {
  const { revision, frequency=0, phase=0 } = motion
  if (!named(revision) || !Number.isFinite(frequency) || Math.abs(frequency)>100 ||
      !Number.isFinite(phase) || Math.abs(phase)>1e6) throw Error('INVALID_ATLAS_MOTION')
  const { points, offsets, indices, faces, rest, lift } = compilePatches(patches)
  const x0 = vector(motion.origin??zero), v0 = vector(motion.linear??zero,2000)
  const a = vector(motion.acceleration??zero,500), omega = vector(motion.angular??zero,100)
  const spin = omega.length(), axis = omega.clone().normalize()
  const initial = new Quaternion()
  if (motion.orientation) {
    const {x,y,z,w} = motion.orientation
    if (![x,y,z,w].every(Number.isFinite) || Math.abs(initial.set(x,y,z,w).lengthSq()-1)>1e-6) {
      throw Error('INVALID_ROTATION')
    }
    initial.normalize()
  }
  const seconds = (tick:number) => {
    if (!Number.isFinite(tick) || tick<0 || tick>3600*HZ) throw Error('INVALID_TICK')
    return tick/HZ
  }
  const rotation = (t:number) => new Quaternion().setFromAxisAngle(axis,spin*t).multiply(initial)
  const origin = (t:number) => x0.clone().addScaledVector(v0,t).addScaledVector(a,.5*t*t)
  const velocity = (t:number) => v0.clone().addScaledVector(a,t)
  const local = (p:Vector3,t:number) => p.clone().sub(origin(t)).applyQuaternion(rotation(t).invert())
  const wave = (t:number) => Math.sin(frequency*t+phase)
  const geometry = atlasCollision(points,offsets,indices,{
    origin,velocity,local,wave,spin,frequency,acceleration:a.length(),
  })
  const deformed = (id:number,w:number) => w===0 ? faces[id].frame : chart(points,faces[id].ids,offsets,w)
  function vertices(tick:number) {
    const t=seconds(tick), q=rotation(t), shift=origin(t), w=wave(t)
    return points.map((p,i)=>point(p.clone().addScaledVector(offsets[i],w).applyQuaternion(q).add(shift)))
  }

  /** Recover a material contact for the host. This does not authorize capture. */
  function locate(position:Vec3, range:number, tick:number) {
    const hit=geometry.nearest(position,range,tick)
    if (hit.face<0 || hit.ambiguous) return null
    const t=seconds(tick), frame=deformed(hit.face,wave(t)), face=faces[hit.face], q=rotation(t)
    const bary=frame.coordinates(hit.contact)
    return {
      face:hit.face, owner:face.owner, distance:hit.distance,
      local:point(face.frame.location(bary)), normal:point(frame.normal.clone().applyQuaternion(q)),
      contact:point(hit.contact.applyQuaternion(q).add(origin(t))),
    }
  }

  function read(state:AtlasCursor) {
    const {face:id, speed, clearance} = state, t=seconds(state.tick)
    if (!Number.isSafeInteger(id) || !faces[id] || !Number.isSafeInteger(state.tick) ||
      !(speed>=0 && speed<=2000) || !(clearance>=0 && clearance<=1000) ||
      ![speed,clearance].every(Number.isFinite)) throw Error('INVALID_ATLAS_STATE')
    const face=faces[id], rest=face.frame, x=vector(state.local)
    const bary=rest.coordinates(x)
    if (bary.some(v=>v< -1e-8) || rest.location(bary).distanceTo(x)>1e-6) throw Error('OFF_FACE')
    const frame=deformed(id,wave(t))
    const tangent=rest.tangent(unit(vector(state.forward).projectOnPlane(rest.normal)))
    return { face, frame, bary, t, dir:unit(frame.direction(tangent)) }
  }

  function sample(state: AtlasCursor) {
    const {face,frame,bary,t,dir}=read(state)
    const { speed,clearance } = state
    const w=wave(t), rate=frequency*Math.cos(frequency*t+phase), second=-(frequency**2)*w
    const q=rotation(t), n=frame.normal, base=frame.location(bary)
    const offset=offsets[face.ids[0]].clone().addScaledVector(face.d1,bary[1]).addScaledVector(face.d2,bary[2])
    const [u,v]=frame.tangent(dir.clone().multiplyScalar(speed))
    const weights=[-u-v,u,v]
    const m=new Vector3(), mt=new Vector3(), mtt=new Vector3()
    const ms=new Vector3(), mst=new Vector3()
    for (let i=0;i<3;i++) {
      const poly=lift[face.ids[i]]
      const value=poly.base.clone().addScaledVector(poly.first,w).addScaledVector(poly.second,w*w)
      const slope=poly.first.clone().addScaledVector(poly.second,2*w)
      m.addScaledVector(value,bary[i])
      mt.addScaledVector(slope,bary[i]*rate)
      mtt.addScaledVector(slope,bary[i]*second).addScaledVector(poly.second,2*bary[i]*rate*rate)
      ms.addScaledVector(value,weights[i])
      mst.addScaledVector(slope,weights[i]*rate)
    }
    if (m.dot(n)<=0) throw Error('AMBIGUOUS_ATLAS_LIFT')
    // Differentiate the normalized lift at fixed barycentrics, along a
    // material line, and along the full time-varying trajectory.
    const fixed=normalizedJet(m,mt,mtt)
    const spatial=normalizedJet(m,ms,new Vector3())
    const total=normalizedJet(m,mt.add(ms),mtt.addScaledVector(mst,2))
    const contact=base.clone().applyQuaternion(q), normal=n.clone().applyQuaternion(q)
    const liftNormal=fixed.n.applyQuaternion(q)
    const lever=contact.clone().addScaledVector(liftNormal,clearance), forward=dir.clone().applyQuaternion(q)
    const relative=dir.clone().multiplyScalar(speed).addScaledVector(spatial.dn,clearance).applyQuaternion(q)
    const drift=offset.clone().multiplyScalar(rate).addScaledVector(fixed.dn,clearance).applyQuaternion(q)
    const surfaceVelocity=velocity(t).add(omega.clone().cross(contact))
      .addScaledVector(offset.clone().applyQuaternion(q),rate)
    const carrier=velocity(t).add(omega.clone().cross(lever)).add(drift)
    const stretch=face.d1.clone().multiplyScalar(u).addScaledVector(face.d2,v)
      .multiplyScalar(rate).applyQuaternion(q)
    const mixed=total.ddn.clone().sub(fixed.ddn).sub(spatial.ddn).applyQuaternion(q)
    const coriolis=omega.clone().cross(relative).add(stretch).multiplyScalar(2).addScaledVector(mixed,clearance)
    const inertial=a.clone().add(omega.clone().cross(omega.clone().cross(lever)))
      .addScaledVector(omega.clone().cross(drift),2)
      .add(offset.multiplyScalar(second).addScaledVector(fixed.ddn,clearance)
        .addScaledVector(spatial.ddn,clearance).applyQuaternion(q)).add(coriolis)
    return {
      tick:state.tick, face:state.face, owner:face.owner, position:point(origin(t).add(lever)),
      contact:point(origin(t).add(contact)), normal:point(normal), liftNormal:point(liftNormal), forward:point(forward),
      velocity:point(carrier.clone().add(relative)), relativeVelocity:point(relative),
      surfaceVelocity:point(surfaceVelocity), carrierVelocity:point(carrier),
      inertial:point(inertial), coriolis:point(coriolis),
    }
  }

  function advance(state:AtlasCursor, command:AtlasCommand={}) {
    const { turnRate=0, tangentialAcceleration=0, maxBend=Math.PI/3, maxCrossings=64 }=command
    if (!(Math.abs(turnRate)<=100 && Math.abs(tangentialAcceleration)<=1000 && maxBend>=0 && maxBend<Math.PI) ||
        ![turnRate,tangentialAcceleration,maxBend].every(Number.isFinite) ||
        !Number.isInteger(maxCrossings) || maxCrossings<0 || maxCrossings>1024) throw Error('INVALID_ATLAS_COMMAND')
    const start=read(state), w=wave(start.t+.5/HZ), tick=state.tick+1
    const speed=state.speed+tangentialAcceleration/HZ
    if (speed<0 || speed>2000) throw Error('INVALID_ATLAS_SPEED')
    const end=wave(seconds(tick))
    let id=state.face, crossings=0, frame=deformed(id,w), position=frame.location(start.bary)
    const half=turnRate/(2*HZ)
    const dir=start.dir.applyQuaternion(new Quaternion().setFromUnitVectors(start.frame.normal,frame.normal))
      .applyAxisAngle(frame.normal,half)
    let remaining=(state.speed+speed)/(2*HZ)
    const stop=(reason:'BOUNDARY'|'VERTEX'|'CREASE'|'LIMIT')=>({reason,crossings,state:null})
    // Advect to the midpoint metric, walk by physical distance there, then
    // pull the contact back into rest coordinates for the next material step.
    while (remaining>0) {
      const bary=frame.coordinates(position), [b,c]=frame.tangent(dir), rates=[-b-c,b,c]
      let exit=-1, distance=Infinity
      for (let i=0;i<3;i++) {
        if (rates[i]>=-1e-14) continue
        const length=Math.max(0,bary[i])/-rates[i]
        if (length<distance) { distance=length;exit=i }
      }
      if (exit<0 || distance>=remaining) {
        position.addScaledVector(dir,remaining)
        break
      }
      position.addScaledVector(dir,distance)
      remaining-=distance
      if (bary.some((x,i)=>i!==exit && x+rates[i]*distance<=1e-9)) return stop('VERTEX')
      const next=faces[id].adjacent[exit]
      if (next<0) return stop('BOUNDARY')
      if (crossings>=maxCrossings) return stop('LIMIT')
      const target=deformed(next,w)
      if (frame.normal.angleTo(target.normal)>maxBend) return stop('CREASE')
      unit(dir.applyQuaternion(new Quaternion().setFromUnitVectors(frame.normal,target.normal))
        .projectOnPlane(target.normal))
      id=next
      frame=target
      crossings++
    }
    const bary=frame.coordinates(position), target=deformed(id,end), material=faces[id].frame
    dir.applyAxisAngle(frame.normal,half)
      .applyQuaternion(new Quaternion().setFromUnitVectors(frame.normal,target.normal))
    const next:AtlasCursor={
      tick,face:id,speed,clearance:state.clearance,local:point(material.location(bary)),
      forward:point(unit(material.direction(target.tangent(dir)))),
    }
    return {reason:'PROPOSED' as const,crossings,state:next}
  }

  /** Verify the centre chord against both this shell and the host's coverage-aware scene. */
  function step(state:AtlasCursor,command:AtlasCommand,radius:number,host:MotionGeometry) {
    const epoch=host.revision
    const proposed=advance(state,command)
    if (!proposed.state) return proposed
    const {crossings}=proposed
    const a=sample(state).position,b=sample(proposed.state).position
    const reject=(reason:'HIT'|'UNKNOWN')=>({reason,crossings,state:null})
    const local=geometry.sweep(a,b,radius,state.tick,proposed.state.tick)
    if (local!=='CLEAR') return reject(local)
    const external=host.sweep(a,b,radius,state.tick,proposed.state.tick)
    if (!epoch || host.revision!==epoch || external!=='CLEAR') {
      return reject(external==='HIT'&&epoch===host.revision?'HIT':'UNKNOWN')
    }
    return {reason:'CLEAR' as const,crossings,state:proposed.state}
  }

  return Object.freeze({ revision, indices:Object.freeze(indices), vertices, locate, sample, advance, step,
    rest, distance:geometry.distance, sweep:geometry.sweep })
}
export type MotionAtlas = ReturnType<typeof createMotionAtlas>
