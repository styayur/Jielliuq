import {Vector3} from 'three'
import type {Vec3} from './core/math.js'
import {HZ, point, vector} from './rigid.js'
import {canonical} from './rigidRuntime.js'
import {predictivePolicy, type MotionPolicy} from './driver.js'
import type {HorizonRequest, HorizonSolution, MotionGeometry, Witness} from './horizon.js'

export interface AdaptiveOptions {
  /** Maximum number of attempted trajectories, including braking. */
  budget?: number
  /** Nonnegative worst-case relative geometry errors in m, m/s and m/s². */
  positionError?: number
  velocityError?: number
  accelerationError?: number
  /** Permit a verified complete stop if tracking fails. Default true. */
  allowBrake?: boolean
}
export interface AdaptiveRequest extends Omit<HorizonRequest, 'candidates'|'ticks'>, AdaptiveOptions {
  /** Omission selects a horizon from travel and braking times (0.25–3 s). */
  ticks?: number
  /** Optional warm starts. Search can still change direction within the horizon. */
  candidates?: readonly Vec3[]
}
export interface AdaptivePlan extends HorizonSolution {
  done: boolean
  ticks: number
  action: 'track' | 'brake' | 'refuse'
  accelerations: Vec3[]
  cost: number | null
  /** First failed unit sweep, including when a later proposal succeeded. */
  witness: {tick:number, reason:'HIT'|'UNKNOWN', position:Vec3} | null
}

type Controls = Vector3[]
interface Trial {
  controls: Controls
  trajectory: Vec3[]
  cost: number
  brake: boolean
  depth: number
}
const valid = (x:number,lo:number,hi:number) => Number.isFinite(x) && x>=lo && x<=hi
const integer = (x:number,lo:number,hi:number) => Number.isSafeInteger(x) && valid(x,lo,hi)

// At sample k the response of semi-implicit Euler to acceleration i is
// max(k-i,0)/Hz². Remove its projection onto the two terminal moments.
// Of all controls with zero terminal drift and fixed displacement at k,
// this residual (scaled) has minimum squared norm by Cauchy-Schwarz.
function response(n:number,k:number,returnToRoute:boolean) {
  const kernel=new Float64Array(n)
  const center=(n-1)/2
  const mean=k*(k+1)/(2*n)
  const slope=n<2?0:k*(k+1)*((k-1)/6-center/2)*12/(n*(n*n-1))
  let peak=0
  for(let i=0;i<n;i++){
    kernel[i]=Math.max(0,k-i)-(returnToRoute ? mean+slope*(i-center) : 0)
    peak=Math.max(peak,Math.abs(kernel[i]))
  }
  if(peak<1e-8)return null
  for(let i=0;i<n;i++)kernel[i]/=peak
  return kernel
}

// When minimum energy runs into the acceleration bound, a symmetric pulse
// uses more of it. Zero mean plus symmetry cancels both endpoint moments.
// Fractional boundary weights handle lengths not divisible by four.
function pulse(n:number){
  const edge=Math.floor(n/4)
  return Float64Array.from({length:n},(_,i)=>{
    const d=Math.min(i,n-1-i)
    return d<edge?1:d>edge?-1:(n%4)/2-1
  })
}

/** A sweep budget can interrupt a trial, never turn its untested suffix into a plan.
 * Geometry must cover continuous time as well as the full swept sphere. */
export function createAdaptiveSearch(world:MotionGeometry,request:AdaptiveRequest) {
  const {tick,radius,maxAcceleration:a,budget=48,allowBrake=true,
    positionError=0,velocityError=0,accelerationError=0,candidates=[]}=request
  const revision=world.revision
  const x0=vector(request.position),v0=vector(request.velocity,2000),goal=vector(request.target)
  const speed=v0.length()
  const tGoal=x0.distanceTo(goal)/Math.max(speed,1)
  const n=request.ticks??Math.ceil(HZ*Math.min(3,Math.max(.25,tGoal,speed/a)))
  const reach=(k:number)=>radius+positionError+velocityError*k/HZ+.5*accelerationError*(k/HZ)**2
  if(!revision||!integer(n,1,3*HZ)||!integer(tick,0,3600*HZ-n)||!integer(budget,1,256)||
    !valid(radius,Number.MIN_VALUE,100)||!valid(a,Number.MIN_VALUE,1000)||typeof allowBrake!=='boolean'||
    ![positionError,velocityError,accelerationError].every(v=>valid(v,0,1e6))||reach(n)>100||
    !Array.isArray(candidates)||candidates.length>32)throw Error('INVALID_ADAPTIVE_REQUEST')
  const forward=speed>1e-9?v0.clone():goal.clone().sub(x0)
  if(forward.lengthSq()<1e-18)forward.set(0,0,-1)
  forward.normalize()
  const side=forward.clone().cross(Math.abs(forward.y)<.9?new Vector3(0,1,0):new Vector3(1,0,0)).normalize()
  const up=side.clone().cross(forward).normalize()
  const goalControl=goal.clone().sub(x0).addScaledVector(v0,-n/HZ)
    .multiplyScalar(2*HZ*HZ/(n*(n+1))).clampLength(0,a)
  const starts=[goalControl,new Vector3(),...Array.from(candidates,p=>{
    const c=vector(p)
    if(c.length()>a+1e-9)throw Error('ACCELERATION_LIMIT')
    return c.clampLength(0,a)
  })].filter((c,i,list)=>list.findIndex(o=>o.equals(c))===i)
  const stopTicks=Math.ceil(speed*HZ/a)
  const pending:Array<()=>Trial>=[]
  let active:Trial|undefined, best:Trial|undefined, witness:AdaptivePlan['witness']=null
  let sweeps=0,evaluated=0,unknown=false,stale=false,done=false,needsStop=allowBrake&&stopTicks<=n
  const spans:Array<[number,number]>=[]
  function build(controls:Controls,depth=0,brake=false):Trial {
    const x=x0.clone(),v=v0.clone(),trajectory=[point(x)]
    let effort=0
    for(const c of controls){
      v.addScaledVector(c,1/HZ)
      x.addScaledVector(v,1/HZ)
      trajectory.push(point(x))
      effort+=c.lengthSq()
    }
    const cost=x.distanceToSquared(goal)+.04*(n/HZ)**2*v.distanceToSquared(v0)+.002*effort/n
    return {controls,trajectory,cost,depth,brake}
  }
  for(const start of starts)pending.push(()=>build(Array(n).fill(start)))
  // A stop is only a fallback if the whole hold after stopping is covered too.
  function stop(){
    const decel=v0.clone().multiplyScalar(-HZ/Math.max(1,stopTicks))
    const zero=new Vector3()
    return build(Array.from({length:n},(_,i)=>i<stopTicks?decel:zero),0,true)
  }
  // A rotating obstacle can sweep through the resting vehicle. Spend some
  // of the remaining control budget translating the stop, keeping v(n)=0.
  function shiftStop(axis:Vector3,sign:number){
    const decel=v0.clone().multiplyScalar(-HZ/Math.max(1,stopTicks))
    const controls=Array.from({length:n},(_,i)=>i<stopTicks?decel:new Vector3())
    // The braking constraint needs sum(a) = -Hz v0. Pair early and late
    // commands to preserve that sum, taking transverse freedom only from
    // the final part of the stop. Search never extrapolates past the hold.
    const pairs=Math.min(n-stopTicks,stopTicks)
    for(let i=0;i<pairs;i++){
      const u=stopTicks-pairs+i,v=n-pairs+i
      const bias=decel.clone().multiplyScalar(.5)
      const free=Math.sqrt(Math.max(0,a*a-bias.lengthSq()))
      controls[u]=bias.clone().addScaledVector(axis,sign*free)
      controls[v]=bias.clone().addScaledVector(axis,-sign*free)
    }
    return build(controls,1,true)
  }
  function branch(trial:Trial,k:number){
    if(trial.brake){
      if(!trial.depth && stopTicks>0 && stopTicks<n){
        for(const axis of [side,up])for(const sign of [-1,1])pending.unshift(()=>shiftStop(axis,sign))
      }
      return
    }
    if(trial.depth>=3||k<=1||evaluated>=budget)return
    const directions=[side,side.clone().negate(),up,up.clone().negate()]
    // A new failure further along a detour needs a local correction. Preserve the
    // already traversed prefix when possible, then allow a wider re-approach.
    const start=trial.depth===0?0:Math.floor(k*.48)
    const choices:Array<()=>Trial>=[]
    for(const kernel of [response(n-start,k-start,true),
      n-start>=4?pulse(n-start):null,response(n-start,k-start,false)]){
      if(!kernel)continue
      for(const gain of [1,.5])for(const dir of directions){
        choices.push(()=>build(trial.controls.map((c,i)=>i<start?c:
          c.clone().addScaledVector(dir,gain*a*kernel[i-start]).clampLength(0,a)),trial.depth+1))
      }
    }
    // Breadth first within a level. Prioritise an improved prefix over siblings
    // that have already failed in the same interval.
    if(trial.depth>0 && k>(witness?.tick??tick)-tick+Math.ceil(n/10))
      pending.unshift(...choices.slice(0,4))
    else pending.push(...choices)
    pending.length=Math.min(pending.length,budget-evaluated)
  }
  function accept(trial:Trial){
    if(!best||(best.brake && !trial.brake)||(trial.brake===best.brake && trial.cost<best.cost))best=trial
    // Refine a feasible control toward the direct solution, rechecking every
    // modification. A cheaper proposal never inherits the parent's certificate.
    if(!trial.brake && trial.depth>0 && trial.depth<7 && best===trial && budget>evaluated) {
      pending.unshift(()=>build(trial.controls.map(c=>c.clone().lerp(goalControl,.22)),trial.depth+1))
    }
  }
  function invalidate(){
    stale=true
    done=true
    best=undefined
  }
  function snapshot():AdaptivePlan {
    const acceleration=best?.controls[0]
    return {ticks:n,done,evaluated,sweeps,reason:best?'CLEAR':!done||unknown||stale?'UNKNOWN':'HIT',
      action:best?best.brake?'brake':'track':'refuse',cost:best?.cost??null,
      acceleration:acceleration?point(acceleration):null,accelerations:best?.controls.map(point)??[],
      trajectory:best?.trajectory.map(point)??[],witness:witness?structuredClone(witness):null}
  }
  function step(sweepBudget:number):AdaptivePlan {
    if(!integer(sweepBudget,1,Number.MAX_SAFE_INTEGER))throw Error('INVALID_SWEEP_BUDGET')
    if(world.revision!==revision)invalidate()
    while(!done&&sweepBudget>0){
      if(!active){
        if(evaluated>=budget||!pending.length){done=true;break}
        active=pending.shift()!()
        evaluated++
        // RigidWorld accepts at most one second per chord. Split the plan
        // first to cap over-inflation on long, fast trajectories.
        for(let end=n;end>0;end-=30)spans.push([Math.max(0,end-30),end])
      }
      const [i,j]=spans.pop()!
      const path=active.trajectory
      // For linear interpolation at matching times, separation of two linear
      // segments is convex. It suffices to bound it at their tick endpoints.
      let deviation=0
      const start=path[i],end=path[j]
      for(let k=i+1;k<j;k++){
        const u=(k-i)/(j-i),p=path[k]
        deviation=Math.max(deviation,Math.hypot(
          p.x-start.x-u*(end.x-start.x),p.y-start.y-u*(end.y-start.y),p.z-start.z-u*(end.z-start.z)))
      }
      const inflated=reach(j)+(j-i>1?deviation+1e-8:0)
      let result:Witness='UNKNOWN'
      if(inflated<=100){
        result=world.sweep(point(start),point(end),inflated,tick+i,tick+j)
        sweeps++
        sweepBudget--
      }
      if(world.revision!==revision){invalidate();break}
      if(result!=='CLEAR'){
        if(j-i>1){
          const mid=(i+j)>>1
          spans.push([mid,j],[i,mid])
          continue
        }
        const reason=result==='HIT'?'HIT':'UNKNOWN'
        unknown ||= reason==='UNKNOWN'
        witness??={tick:tick+j,position:point(end),reason}
        if(needsStop){pending.unshift(stop);needsStop=false}
        branch(active,j)
        spans.length=0
        active=undefined
      }else if(!spans.length){
        accept(active)
        active=undefined
      }
      if(!active && (evaluated>=budget || !pending.length || best?.cost===0))done=true
    }
    return snapshot()
  }
  return Object.freeze({step,finish:()=>step(Number.MAX_SAFE_INTEGER)})
}

export function adaptivePolicy(world:MotionGeometry,options:AdaptiveOptions={}):MotionPolicy {
  const {budget=48,allowBrake=true,positionError=0,velocityError=0,accelerationError=0}=options
  const config={budget,allowBrake,positionError,velocityError,accelerationError}
  return {id:'adaptive-euler/1/'+canonical(config),integrate:predictivePolicy(world).integrate,
    controller:request=>createAdaptiveSearch(world,{...request,...config}).finish()}
}
