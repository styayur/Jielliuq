import { SOURCE, VERSION } from './identity.js'
import { HZ, point, vector } from './rigid.js'
import { canonical, type RigidSpawn } from './rigidRuntime.js'
import { createHorizonController, type HorizonRequest, type HorizonController, type MotionGeometry } from './horizon.js'
import type { Vec3 } from './core/math.js'

export type Steering = Pick<HorizonRequest,'target'|'candidates'>
export interface DriverConfig {
  radius:number
  maxAcceleration:number
  ticks:number
}
export interface MotionPolicy {
  /** Include policy version, tuning and any external model identity. */
  id:string
  controller:HorizonController
  integrate:(state:RigidSpawn,acceleration:Vec3)=>RigidSpawn
}
export function predictivePolicy(geometry:MotionGeometry):MotionPolicy {
  return {
    id:'lattice-euler/1',
    controller:createHorizonController(geometry),
    integrate(state,a){
      const v=vector(state.velocity).addScaledVector(a,1/HZ)
      return {velocity:point(v),position:point(vector(state.position).addScaledVector(v,1/HZ))}
    }
  }
}

/** One owner, one chord per successful call. A refused proposal never advances the clock. */
export function createMotionDriver(geometry:MotionGeometry,spawn:RigidSpawn,config:DriverConfig,
  policy:MotionPolicy=predictivePolicy(geometry)){
  const copy=structuredClone
  const initial=copy(spawn),limits=copy(config),revision=geometry.revision
  const {controller,integrate,id}=policy
  if(!id||!revision||!(limits.radius>0&&limits.radius<=100&&limits.maxAcceleration>0&&limits.maxAcceleration<=1000)||
     !Number.isInteger(limits.ticks)||limits.ticks<1||limits.ticks>HZ)throw Error('INVALID_DRIVER')
  vector(initial.position);vector(initial.velocity)
  const identity={format:'jielliuq-driver/1',source:SOURCE,version:VERSION,revision,id,limits,initial}
  function advance(state:RigidSpawn,tick:number,command:Steering) {
    if(geometry.revision!==revision)throw Error('STALE_GEOMETRY')
    const proposal=controller(copy({...command,...state,...limits,tick}))
    if(proposal.reason!=='CLEAR'||!proposal.acceleration)return {reason:proposal.reason==='HIT'?'HIT':'UNKNOWN',state:null} as const
    const a=vector(proposal.acceleration)
    if(a.length()>limits.maxAcceleration+1e-9)throw Error('EXCESS_ACCELERATION')
    const result=integrate(copy(state),point(a))
    const next={position:point(vector(result.position)),velocity:point(vector(result.velocity))}
    const hit=geometry.sweep(copy(state.position),copy(next.position),limits.radius,tick,tick+1)
    if(geometry.revision!==revision)throw Error('STALE_GEOMETRY')
    if(hit!=='CLEAR')return {reason:hit==='HIT'?'HIT':'UNKNOWN',state:null} as const
    return {reason:'CLEAR',state:next} as const
  }
  let state=initial
  type RecordEntry={command:Steering,state:RigidSpawn}
  let entries:RecordEntry[]=[]
  const observe=()=>({tick:entries.length,...copy(state)})
  const step=(tick:number,command:Steering)=>{
    if(tick!==entries.length||tick+limits.ticks>HZ*3600)throw Error('STALE_TICK')
    const result=advance(state,tick,command)
    if(result.state){
      entries.push({command:copy(command),state:result.state})
      state=result.state
    }
    return {...observe(),reason:result.reason}
  }
  const exportReplay=()=>copy({...identity,entries})
  function restore(record:ReturnType<typeof exportReplay>){
    const {entries:input,...meta}=record
    if(canonical(meta)!==canonical(identity)||!Array.isArray(input)||input.length>HZ*3600-limits.ticks+1)
      throw Error('REPLAY_IDENTITY')
    let cursor=initial
    const history:RecordEntry[]=[]
    for(const {command,state:expected} of input){
      const {state:next}=advance(cursor,history.length,command)
      if(!next||canonical(expected)!==canonical(next))throw Error('REPLAY_DIVERGED')
      history.push({command:copy(command),state:next})
      cursor=next
    }
    entries=history
    state=cursor
    return observe()
  }
  return Object.freeze({observe,step,exportReplay,restore})
}
