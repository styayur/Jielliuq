import { expect, it } from 'vitest'
import { Vector3 } from 'three'
import { HZ, createMotionAtlas, type MotionPatch, type MotionGeometry } from '../../src/index.js'

const p = (x=0,y=0,z=0) => ({x,y,z})
const vec = (v:ReturnType<typeof p>) => new Vector3().copy(v)
const patch = (id:string,z:number,d=0): MotionPatch => ({
  id,vertices:[p(-4,0,z),p(4,0,z),p(-4,0,z-8),p(4,0,z-8)],
  indices:[0,1,2,2,1,3],seams:['l'+z,'r'+z,'l'+(z-8),'r'+(z-8)],
  offsets:[p(0,d),p(0,d),p(0,d+1),p(0,d+1)],
})
const free: MotionGeometry = {revision:'all',distance:(_,r)=>r,sweep:()=> 'CLEAR'}
const start = { face:0, local:p(0,0,-2), forward:p(0,0,-1), tick:0, speed:8, clearance:2 }
const motion = {revision:'moving',angular:p(0,.32),linear:p(1,.3),acceleration:p(0,.5),frequency:1.3}

it('preserves material coordinates and transports a tangent across explicitly sewn moving chunks',()=>{
  const atlas = createMotionAtlas([patch('a',0),patch('b',-8,1)], motion)
  expect(atlas.vertices(0)).toHaveLength(6)
  let state=start, crossings=0
  for (let i=0;i<200;i++) {
    const row=atlas.step(state,{},1,free)
    if (row.reason!=='CLEAR') throw Error(row.reason)
    state=row.state
    crossings+=row.crossings
    const sample=atlas.sample(state)
    expect(vec(sample.forward).dot(sample.normal)).toBeCloseTo(0,9)
    expect(vec(sample.velocity).sub(sample.carrierVelocity).length()).toBeCloseTo(8,9)
    expect(atlas.distance(sample.position,5,state.tick)).toBeCloseTo(2,9)
    expect(state.local.x).toBeCloseTo(0,9)
  }
  expect(crossings).toBe(3)
  expect(atlas.sample(state).owner).toBe('b')
  // For a uniformly stretching strip this scalar midpoint integral is independent of the atlas code.
  let z=-2
  for (let i=0;i<200;i++) z-=8/HZ/Math.hypot(1,Math.sin((i+.5)/HZ*1.3)/8)
  expect(state.local.z).toBeCloseTo(z,9)
})

it('matches the full non-inertial acceleration for a rotating and stretching material trajectory',()=>{
  const atlas=createMotionAtlas([patch('a',0)],motion)
  const state={...start,tick:63}
  const s=atlas.sample(state), t=state.tick/HZ
  const dz=-state.speed/Math.hypot(1,Math.sin(1.3*t)/8)
  // Constant material rate, explicitly differentiated here with a high-accuracy finite difference.
  function centre(u:number) {
    const z=-2+dz*(u-t), k=Math.sin(1.3*u)/8, scale=Math.hypot(1,k)
    const q=z+2*k/scale
    return new Vector3(1*u+q*Math.sin(.32*u),.3*u+.25*u*u-z*k+2/scale,q*Math.cos(.32*u))
  }
  const dt=1e-4
  const velocity=centre(t+dt).sub(centre(t-dt)).divideScalar(2*dt)
  const acceleration=centre(t+dt).add(centre(t-dt)).addScaledVector(centre(t),-2).divideScalar(dt*dt)
  expect(velocity.distanceTo(s.velocity)).toBeLessThan(2e-6)
  expect(acceleration.distanceTo(s.inertial)).toBeLessThan(2e-6)
  expect(vec(s.coriolis).length()).toBeGreaterThan(4)
  expect(centre(t).distanceTo(s.position)).toBeLessThan(1e-10)
})

it('distinguishes a missing stitch, a geometric mismatch and a foldover between poses',()=>{
  const b=patch('b',-8,1), a=patch('a',0)
  const state={...start,face:1,local:p(0,0,-7.99)}
  const open=createMotionAtlas([a,{...b,seams:undefined}],motion)
  expect(open.advance(state)).toMatchObject({reason:'BOUNDARY',state:null})
  expect(()=>createMotionAtlas([a,patch('b',-8,3)],motion)).toThrow('SEAM_MISMATCH')
  expect(()=>createMotionAtlas([{id:'fold',vertices:[p(),p(1),p(0,1)],indices:[0,1,2],
    offsets:[p(),p(3),p(0,4)]}],motion)).toThrow('POSSIBLE_FOLDOVER')
  expect(()=>open.sample({...start,local:p(0,1,-2)})).toThrow('OFF_FACE')
  expect(()=>open.advance(start,{maxBend:Math.PI})).toThrow('INVALID_ATLAS_COMMAND')
})

it('requires both shell clearance and host coverage before committing a tick',()=>{
  const atlas=createMotionAtlas([patch('a',0)],motion)
  const missing={...free,sweep:()=>'UNKNOWN' as const}
  expect(atlas.step(start,{},1,missing)).toMatchObject({reason:'UNKNOWN',state:null})
  const stale={...free,sweep:()=>{stale.revision='retired';return 'CLEAR' as const}}
  expect(atlas.step(start,{},1,stale)).toMatchObject({reason:'UNKNOWN',state:null})
  expect(atlas.step(start,{},3,free)).toMatchObject({reason:'HIT',state:null})
  expect(start.tick).toBe(0)
  expect(atlas.advance({...start,local:p(0,0,-3.99)},{maxCrossings:0})).toMatchObject({reason:'LIMIT',state:null})
})

it('catches an interior collision on a rising lift and a flexing edge with clear endpoints',()=>{
  for (const tilt of [0,1]) {
    const lift=createMotionAtlas([{...patch('deck',0),offsets:[p(0,4),p(0,4),p(0,4+tilt),p(0,4+tilt)]}],
      {revision:'lift',frequency:Math.PI})
    const centre=p(1,3.75,-4)
    expect(lift.distance(centre,10,0)).toBeCloseTo(3.75)
    expect(lift.distance(centre,10,120)).toBeCloseTo(3.75)
    expect(lift.sweep(centre,centre,.05,0,120)).toBe('HIT')
    expect(lift.sweep(p(0,6,-4),p(0,6,-4),.1,0,120)).toBe('CLEAR')
    expect(lift.sweep(p(10,2,-4),p(10,2,-4),.1,0,120)).toBe('CLEAR')
  }
})

it('does not certify a missed rapidly rotating and translating surface between ticks',()=>{
  const deck=createMotionAtlas([{...patch('arm',0),offsets:undefined}],{
    revision:'spin',angular:p(0,Math.PI*2,0),linear:p(1),acceleration:p(0,0,1),
  })
  const centre=p(-6,0,0)
  expect(deck.distance(centre,30,0)).toBeGreaterThan(1)
  expect(deck.distance(centre,30,120)).toBeGreaterThan(1)
  expect(deck.sweep(centre,centre,.2,0,120)).toBe('HIT')
  expect(deck.sweep(p(-11),p(-11),.2,0,120)).toBe('CLEAR')
})

it('keeps the offset centre continuous at a crease, including its spatial normal derivative',()=>{
  const a=patch('a',0)
  const b={...patch('b',-8,1),vertices:[p(-4,0,-8),p(4,0,-8),p(-4,4,-16),p(4,4,-16)]}
  const atlas=createMotionAtlas([a,b],{revision:'fold'})
  const first=atlas.sample({...start,face:1,local:p(0,0,-8)})
  const second=atlas.sample({...start,face:2,local:p(0,0,-8)})
  expect(vec(first.normal).distanceTo(second.normal)).toBeGreaterThan(.4)
  expect(vec(first.liftNormal).distanceTo(second.liftNormal)).toBeLessThan(1e-10)
  expect(vec(first.position).distanceTo(second.position)).toBeLessThan(1e-10)
  const speed=8
  const at=(s:number)=>vec(atlas.sample({...start,face:1,local:p(0,0,-6-s*speed),speed}).position)
  const middle=atlas.sample({...start,face:1,local:p(0,0,-6),speed})
  const dt=1e-4
  expect(at(dt).sub(at(-dt)).divideScalar(2*dt).distanceTo(middle.velocity)).toBeLessThan(2e-6)
  expect(at(dt).add(at(-dt)).addScaledVector(at(0),-2).divideScalar(dt*dt)
    .distanceTo(middle.inertial)).toBeLessThan(2e-6)
  const crossed=atlas.advance({...start,face:1,local:p(0,0,-7.99)})
  expect(crossed.reason).toBe('PROPOSED')
  expect(crossed.state?.face).toBe(2)
  expect(atlas.advance({...start,face:1,local:p(0,0,-7.99)},{maxBend:.3}).reason).toBe('CREASE')
})

it('inverts a moving contact to its rest chart and abstains on two equidistant layers',()=>{
  const atlas=createMotionAtlas([patch('deck',0)], motion)
  const frame=atlas.sample({...start,tick:74})
  const located=atlas.locate(frame.position,3,74)!
  expect(vec(located.local).distanceTo(start.local)).toBeLessThan(1e-9)
  expect(located.owner).toBe('deck')
  expect(atlas.locate(frame.position,.1,74)).toBeNull()
  const floor=patch('floor',0)
  const roof={...floor,id:'roof',seams:undefined,vertices:floor.vertices.map(v=>({...v,y:4}))}
  const layers=createMotionAtlas([floor,roof],{revision:'gap'})
  expect(layers.distance(p(0,2,-2),5,0)).toBeCloseTo(2)
  expect(layers.locate(p(0,2,-2),5,0)).toBeNull()
})

it('keeps a grazing shell sweep undecided and rejects coercible nonnumeric radii',()=>{
  const atlas=createMotionAtlas([patch('deck',0)], {revision:'flat'})
  const a=p(0,.35,-1), b=p(.2,.35,-1)
  expect(atlas.sweep(a,b,.5,0,1)).toBe('HIT')
  expect(atlas.sweep(a,b,.35,0,1)).toBe('UNKNOWN')
  expect(atlas.sweep(a,b,.3,0,1)).toBe('CLEAR')
  // A JS form value would concatenate the chord margin and shrink the swept box.
  for (const r of ['0.5',[.5],true,NaN,Infinity,-.5,0,101]) {
    expect(()=>atlas.sweep(a,b,r as number,0,1)).toThrow('INVALID_ATLAS_SWEEP')
  }
})
