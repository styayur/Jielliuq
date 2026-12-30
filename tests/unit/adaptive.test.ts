import {expect,it} from 'vitest'
import {BoxGeometry} from 'three'
import {createAdaptiveSearch,createHorizonController,adaptivePolicy,createMotionDriver,
  HZ,createRigidWorld,rigidGeometry,type MotionGeometry} from '../../src/index.js'

const p=(x=0,y=0,z=0)=>({x,y,z})
const base={tick:0,ticks:120,position:p(),velocity:p(0,0,-20),target:p(0,0,-20),
  radius:.2,maxAcceleration:32,allowBrake:false}
const free:MotionGeometry={revision:'A',distance:()=>null,sweep:()=> 'CLEAR'}

it('escapes a centred obstacle and rejoins a narrow slit that no constant lateral command can reach',async()=>{
  for(const width of [1,3]){
    const world=await createRigidWorld([[0,-10,width],[-10.5,-19,20],[10.5,-19,20]].map(([x,z,w],i)=>({
      id:'wall'+i,revision:0,geometry:new BoxGeometry(w,20,.04),origin:p(x,0,z),obstacle:true})))
    const g=rigidGeometry(world,()=>true)
    const candidates=Array.from({length:32},(_,i)=>p((i-16)*2))
    expect(createHorizonController(g)({...base,candidates}).reason).toBe('HIT')
    const result=createAdaptiveSearch(g,base).finish()
    expect(result).toMatchObject({reason:'CLEAR',action:'track',done:true,witness:{reason:'HIT'}})
    expect(Math.abs(result.trajectory[60].x)).toBeGreaterThan(width/2+base.radius)
    expect(Math.abs(result.trajectory.at(-1)!.x)).toBeLessThan(1e-8)
    const v={...base.velocity}
    for(const [i,c] of result.accelerations.entries()){
      expect(Math.hypot(c.x,c.y,c.z)).toBeLessThanOrEqual(base.maxAcceleration+1e-10)
      const a=result.trajectory[i],b=result.trajectory[i+1]
      for(const axis of ['x','y','z'] as const){
        v[axis]+=c[axis]/HZ
        expect(a[axis]+v[axis]/HZ).toBeCloseTo(b[axis],10)
      }
      expect(g.sweep(a,b,base.radius,i,i+1)).toBe('CLEAR')
    }
    expect(v.x).toBeCloseTo(0,9)
  }
})

it('never exposes a partial suffix, and interruption does not alter the search',()=>{
  const geometry:MotionGeometry={...free,sweep:(a,b,r)=>a.z>=-8-r&&b.z<=-8+r&&
    Math.min(Math.abs(a.x),Math.abs(b.x))<=r?'HIT':'CLEAR'}
  const search=createAdaptiveSearch(geometry,base)
  let plan=search.step(1)
  expect(plan).toMatchObject({action:'refuse',reason:'UNKNOWN',sweeps:1,trajectory:[]})
  while(!plan.done){
    const previous=plan.sweeps
    plan=search.step(3)
    expect(plan.sweeps-previous).toBeLessThanOrEqual(3)
    if(plan.reason==='CLEAR')expect(plan.trajectory).toHaveLength(base.ticks+1)
  }
  expect(plan).toEqual(createAdaptiveSearch(geometry,base).finish())
  expect(plan.action).toBe('track')
  plan.trajectory[0].x=9
  expect(search.finish().trajectory[0].x).toBe(0)
  geometry.revision='B'
  expect(search.finish()).toMatchObject({reason:'UNKNOWN',action:'refuse',trajectory:[]})
})

it('covers the stop and hold in known space, refusing an uncovered hold or uncertain endpoint',()=>{
  const frontier:MotionGeometry={...free,sweep:(_a,b,r)=>b.z-r< -9?'UNKNOWN':'CLEAR'}
  const result=createAdaptiveSearch(frontier,{...base,allowBrake:true}).finish()
  expect(result).toMatchObject({action:'brake',reason:'CLEAR',witness:{reason:'UNKNOWN'}})
  expect(result.trajectory[120].z).toBeCloseTo(result.trajectory[76].z)
  expect(createAdaptiveSearch(frontier,base).finish().reason).toBe('UNKNOWN')
  expect(createAdaptiveSearch({...frontier,sweep:(_,b,r,i,j)=>j>100?'UNKNOWN':
    frontier.sweep(p(),b,r,i,j)},{...base,allowBrake:true}).finish().reason).toBe('UNKNOWN')
  const uncertain:MotionGeometry={...free,sweep:(_a,_b,r)=>r>=.99?'HIT':'CLEAR'}
  expect(createAdaptiveSearch(uncertain,{...base,positionError:.1,velocityError:.2,accelerationError:1}).finish()
    .reason).toBe('HIT')
  expect(createAdaptiveSearch(uncertain,base).finish().reason).toBe('CLEAR')
})

it('refines ambiguous probes and rejects revision changes, malformed budgets and extrapolation',()=>{
  const narrow:MotionGeometry={...free,sweep:(_,__,___,t,u)=>u-t===1?'CLEAR':'UNKNOWN'}
  expect(createAdaptiveSearch(narrow,base).finish()).toMatchObject({reason:'CLEAR',evaluated:1})
  const stale:MotionGeometry={...free,sweep:()=>{stale.revision='C';return 'CLEAR'}}
  expect(createAdaptiveSearch(stale,base).finish()).toMatchObject({reason:'UNKNOWN',done:true})
  const search=createAdaptiveSearch(free,{...base,ticks:undefined,target:p(0,0,-50)})
  expect(search.finish()).toMatchObject({ticks:300,action:'track',sweeps:10})
  for(const change of [{tick:-1},{budget:0},{budget:257},{ticks:361},{positionError:-1},{velocityError:NaN},
    {accelerationError:300},{candidates:[p(100)]}])expect(()=>createAdaptiveSearch(free,{...base,...change})).toThrow()
  expect(()=>search.step(0)).toThrow()
})

it('replays the first verified control with its error model bound to the driver',()=>{
  const run=(velocityError:number)=>createMotionDriver(free,base,
    {radius:.2,ticks:120,maxAcceleration:32},adaptivePolicy(free,{velocityError,budget:8}))
  const driver=run(.1)
  expect(driver.step(0,{target:base.target,candidates:[]})).toMatchObject({reason:'CLEAR',tick:1})
  expect(run(.1).restore(driver.exportReplay())).toEqual(driver.observe())
  expect(()=>run(.2).restore(driver.exportReplay())).toThrow('REPLAY_IDENTITY')
})
