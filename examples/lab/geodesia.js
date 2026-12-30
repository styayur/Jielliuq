import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import { createIntrinsicMesh, createRigidWorld, HZ, planSurfaceRoute, planSurfaceTransfer } from 'jielliuq'

const v = (x, y, z) => ({ x, y, z })
const origin = v(0,0,0)
const point = p => new Vector3().copy(p)
const line = (p, speed, acceleration = 0, jerk = 0) => ({
  position: p, velocity:v(0,0,-speed), acceleration:v(0,0,-acceleration), jerk:v(0,0,-jerk),
})

// The profile is extruded across X. Its centre geodesic is computed on the
// indexed triangles. Only the evaluator and the renderer know the shape.
function ridge(clearance) {
  const vertices = [], indices = [], rails = []
  const bump = (u,length) => u > 0 && u < length ? Math.sin(Math.PI * u / length) ** 4 : 0
  const height = s => 16 * bump(s - 74, 112) - 11 * bump(s - 188, 94) + 8 * bump(s - 285, 78)
  for (let s=-360; s<=1120; s+=2) {
    const y = height(s), i = vertices.length
    vertices.push(v(-14,y,-s), v(14,y,-s))
    if (i) indices.push(i-2,i-1,i, i,i-1,i+1)
    for (const x of [-13,13]) {
      rails.push(v(x-.22,y+.07,-s),v(x+.22,y+.07,-s))
    }
  }
  const mesh = createIntrinsicMesh(vertices,indices)
  const trace = mesh.traceRoute(360,origin,v(0,0,-1),450,{ maxBend:.3, maxCrossings:600 })
  if (trace.reason !== 'DONE') throw Error(trace.reason)
  const route = trace.samples.filter((_,i,rows) => !(i%2) || i===rows.length-1)
    .map(({ position, normal }) => ({ position:point(position).addScaledVector(normal,clearance), normal }))
  // The illuminated edges are visual trim on the same finite collision ribbon.
  const trim = []
  for(let i=4;i<rails.length;i+=2) trim.push(i-4,i-3,i,i,i-3,i+1)
  // Dashed centreline and metre marks read directly against the flying speed.
  const stripe = (x0,x1,s,d) => {
    const i=rails.length
    for (const z of [s,s+d]) {
      const y=height(z)+.086
      rails.push(v(x0,y,-z),v(x1,y,-z))
    }
    trim.push(i,i+1,i+2,i+2,i+1,i+3)
  }
  for (let z=-360; z<1120; z+=8) {
    stripe(-.15,.15,z,2)
    const width = z%40===0?3.6:1.2
    stripe(-13,-13+width,z,.35)
    stripe(13-width,13,z,.35)
  }
  function geometry(points, triangles) {
    const g = new BufferGeometry().setAttribute('position',
      new Float32BufferAttribute(points.flatMap(p=>[p.x,p.y,p.z]),3)).setIndex(triangles)
    g.computeVertexNormals()
    return g
  }
  const surface = geometry(vertices,indices)
  return { route, surface, trim:geometry(rails,trim) }
}

export async function geodesia(profile) {
  const { radius, clearance, maxAcceleration, predictionDistance, speed } = profile
  const { route, surface, trim } = ridge(clearance)
  const limits = {
    cruiseSpeed:speed, maxNormalAcceleration:Math.min(30, maxAcceleration * .65),
    acceleration:Math.min(9,maxAcceleration*.45), braking:Math.min(15,maxAcceleration*.6),
    jerk:80, snap:800, maxAngularSpeed:1.35, maxNormalJerk:140,
  }
  const plan = planSurfaceRoute(route,limits)
  const bodies = [{ id:'Geodesia', revision:1, geometry:surface, origin }]
  const world = await createRigidWorld(bodies)
  bodies[0].trim = trim
  const duration = Math.max(1.5,Math.sqrt(70/maxAcceleration))
  const transfers = [false,true].map(fixed => {
    const entry = plan.at(0), end = plan.at(plan.length)
    const start = fixed ? speed : entry.speed, finish = fixed ? speed : end.speed
    const cap = { duration, maxAcceleration, maxJerk:180, maxSnap:1300 }
    const first = line(point(entry.position).add(v(0,6,start*duration)),start)
    const grasp = line(entry.position,start, fixed ? 0 : entry.acceleration,fixed ? 0 : entry.jerk)
    const depart = line(end.position,finish, fixed ? 0 : end.acceleration,fixed ? 0 : end.jerk)
    const peak = line(point(end.position).add(v(0,6,-finish*duration)),finish)
    const last = line(point(end.position).add(v(0,0,-finish*duration*2)),finish)
    return [planSurfaceTransfer(first,grasp,cap), planSurfaceTransfer(depart,peak,cap),
      planSurfaceTransfer(peak,last,cap)]
  })
  function sample(seconds, fixed) {
    const [capture,release,recapture] = transfers[+fixed]
    const along = seconds - duration, after = along - (fixed ? plan.length/speed : plan.duration)
    if (along >= 0 && after < 0) {
      const row = fixed ? plan.at(along*speed) : plan.atTime(along)
      const actual = fixed ? speed : row.speed
      return {
        position:row.position, velocity:point(row.forward).multiplyScalar(actual), phase:'GLIDING',
        normal:row.normal, distance:row.distance, load:actual**2 * row.curvature,
        acceleration:fixed?0:row.acceleration, jerk:fixed?0:row.jerk, reference:row.speed,
      }
    }
    const curve = along < 0 ? capture : after < duration ? release : recapture
    if (!curve) throw Error('TRANSFER_ENVELOPE')
    const time = along < 0 ? seconds : after < duration ? after : after-duration
    const row = curve.atTime(Math.min(Math.max(0,time),duration))
    return { position:row.position, velocity:row.velocity, normal:v(0,1,0),
      phase:along<0?'CAPTURE':after<duration?'RELEASE':'REACQUIRE',
      load:Math.abs(row.acceleration.y), jerk:row.jerk.y, acceleration:row.acceleration.y }
  }
  if (transfers.flat().some(curve=>!curve)) throw Error('TRANSFER_ENVELOPE')
  const spawn = sample(0,false)
  let tick = 0, state = { ...spawn, tick }, last, baseline = null
  const preview = Array.from({ length:145 },(_,i) => plan.at(plan.length*i/144).speed)
  const total = fixed => 3*duration + (fixed ? plan.length/speed : plan.duration)
  return {
    world,bodies,spawn,preview,plan,limits,
    limit:Math.min(18000,Math.ceil(Math.max(total(false),total(true))*HZ)),
    command:fixed => ({ tick, fixed }),
    step(command) {
      const fixed = command.fixed
      if (last?.done || command.tick !== tick || typeof fixed !== 'boolean' ||
          (baseline !== null && baseline !== fixed)) throw Error('INVALID_GEODESIA_COMMAND')
      const time = Math.min((tick+1)/HZ,total(fixed))
      const next = sample(time,fixed), previous = tick ? state : sample(0,fixed)
      if (world.sweep(previous.position,next.position,radius,tick/HZ,(tick+1)/HZ)) {
        return { ok:false, reason:'HIT', state }
      }
      const needed = next.phase==='GLIDING' || time>=total(fixed)
      const contact = needed ? world.contact('Geodesia',next.position,time,clearance+3) : null
      if (needed && !contact) return { ok:false, reason:'NO_SUPPORT', state }
      baseline = fixed
      state = { ...next, tick:++tick, contact, fixed }
      const horizon = Math.min(2,predictionDistance/Math.max(1,point(next.velocity).length()))
      const trajectory = Array.from({ length:20 },(_,i) =>
        sample(Math.min(total(fixed),time+horizon*(i+1)/20),fixed).position)
      last = { ok:true, state, reason:'ACCEPTED', trajectory, done:time>=total(fixed) }
      return last
    },
    snapshot:() => state, receipt:() => last,
    dispose(){ surface.dispose(); trim.dispose() },
  }
}
