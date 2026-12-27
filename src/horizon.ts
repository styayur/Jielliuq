import type { Vec3 } from './core/math.js'
import { HZ, point, vector, type RigidWorld } from './rigid.js'
import type { RigidSpawn } from './rigidRuntime.js'

export type Witness = 'HIT' | 'CLEAR' | 'UNKNOWN'
/** revision must change on activation, retirement or any change to sample semantics. */
export interface MotionGeometry {
  readonly revision: string
  /** Null when the full probe is not covered. Return the range on a certified miss. */
  distance(p: Vec3, range: number, tick: number): number | null
  /** Verifies the entire swept ball including coverage of its interior. */
  sweep(a: Vec3, b: Vec3, radius: number, first: number, last: number): Witness
}

export function rigidGeometry(world:RigidWorld,
  covers:(center:Vec3,radius:number,first:number,last:number)=>boolean):MotionGeometry {
  return Object.freeze({
    revision:world.fingerprint,
    distance(p:Vec3,range:number,tick:number) {
      if(covers(p,range,tick,tick)!==true)return null
      return world.nearby(p,tick/HZ,range,true)[0]?.distance??range
    },
    sweep(a:Vec3,b:Vec3,r:number,first:number,last:number):Witness {
      const x=vector(a),y=vector(b),reach=r+x.distanceTo(y)/2
      if(covers(point(x.lerp(y,.5)),reach,first,last)!==true)return 'UNKNOWN'
      return world.sweep(a,b,r,first/HZ,last/HZ)?'HIT':'CLEAR'
    }
  })
}

/** Sparse truncated Euclidean distance samples. No sign is inferred from a triangle soup. */
export function createDistancePredictor(world:MotionGeometry,cell=4,range=24,capacity=4096) {
  if(!(cell>=.01&&cell<=range&&range<=1000&&Number.isFinite(range))||
      !Number.isSafeInteger(capacity)||capacity<1||capacity>262144)throw Error('INVALID_FIELD')
  const cells=new Map<string,number>()
  let revision=world.revision,hits=0
  function probe(p:Vec3,tick:number) {
    if(!Number.isSafeInteger(tick)||tick<0||tick>HZ*3600)throw Error('INVALID_TICK')
    if(world.revision!==revision){cells.clear();revision=world.revision}
    const position=vector(p), center=position.clone().divideScalar(cell).round().multiplyScalar(cell)
    const key=tick+':'+center.toArray().join(',')
    let sample=cells.get(key)
    if(sample===undefined){
      const d=world.distance(point(center),range,tick)
      if(world.revision!==revision||d===null||!Number.isFinite(d)||d<0||d>range)return null
      if(cells.size>=capacity)cells.delete(cells.keys().next().value!)
      cells.set(key,d)
      sample=d
    } else hits++
    const error=center.distanceTo(position)
    return {lower:Math.max(0,sample-error),upper:sample===range?null:sample+error,sign:'UNKNOWN' as const}
  }
  return Object.freeze({probe,stats:()=>({cells:cells.size,hits}),clear(){cells.clear();hits=0}})
}

export interface HorizonRequest extends RigidSpawn {
  tick:number
  target:Vec3
  radius:number
  maxAcceleration:number
  /** Number of fixed simulation ticks. */
  ticks:number
  candidates:readonly Vec3[]
}
export interface HorizonSolution {
  reason:Witness
  acceleration:Vec3|null
  trajectory:Vec3[]
  evaluated:number
  sweeps:number
}
export type HorizonController = (request:HorizonRequest)=>HorizonSolution

/** Receding horizon over a deterministic control lattice. The field only
 * orders proposals. The final witness always covers each executed chord. */
export function createHorizonController(world:MotionGeometry):HorizonController {
  const field=createDistancePredictor(world)
  return ({tick,position,velocity,target,radius,maxAcceleration,ticks,candidates})=>{
    if(!Number.isSafeInteger(tick)||tick<0||!Number.isSafeInteger(ticks)||ticks<1||ticks>HZ||
        tick+ticks>HZ*3600||!(radius>0&&radius<=100&&maxAcceleration>0&&maxAcceleration<=1000)||
        !Array.isArray(candidates)||!candidates.length||candidates.length>32)throw Error('INVALID_HORIZON')
    const revision=world.revision, goal=vector(target)
    let unknown=false,sweeps=0
    const plans=candidates.map((a,i)=>{
      const accel=vector(a),x=vector(position),v=vector(velocity)
      if(accel.length()>maxAcceleration+1e-9)throw Error('ACCELERATION_LIMIT')
      const path=[point(x)]
      let cost=0
      for(let j=1;j<=ticks;j++){
        v.addScaledVector(accel,1/HZ)
        x.addScaledVector(v,1/HZ)
        path.push(point(x))
        if(j%6===0||j===ticks){
          const cell=field.probe(x,tick+j)
          cost+=cell?Math.max(0,radius+3-cell.lower)**2:100
        }
      }
      cost+=x.distanceToSquared(goal)
      return {i,cost,path,acceleration:point(accel)}
    }).sort((a,b)=>a.cost-b.cost||a.i-b.i)
    for(const plan of plans){
      let clear=true
      for(let j=0;j<ticks;j++){
        const result=world.sweep(plan.path[j],plan.path[j+1],radius,tick+j,tick+j+1)
        sweeps++
        if(result!=='CLEAR'){clear=false;unknown ||= result!=='HIT';break}
      }
      if(world.revision!==revision){unknown=true;break}
      if(clear)return {reason:'CLEAR',acceleration:plan.acceleration,trajectory:plan.path,
        evaluated:plans.length,sweeps}
    }
    return {reason:unknown?'UNKNOWN':'HIT',acceleration:null,trajectory:[],evaluated:plans.length,sweeps}
  }
}
