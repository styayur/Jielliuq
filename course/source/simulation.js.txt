import {HZ, SOURCE, VERSION, createHorizonController} from 'jielliuq'
import {ChunkedWorldAdapter} from 'jielliuq/three'
import {BufferAttribute, BufferGeometry} from 'three'
import {size} from 'v2w-stream'
import {atlasTile, atlasIdentity, atlasPath, atlasRoute, pilotTarget, readAtlas} from 'v2w-stream/memory'

const steps=HZ/12, finish=-1140, runout=10
const v=(x=0,y=0,z=0)=>({x,y,z})
const add=(p,w,d)=>v(p.x+d*w.x,p.y+d*w.y,p.z+d*w.z)
const diff=(p,q)=>v(p.x-q.x,p.y-q.y,p.z-q.z)
const norm=p=>Math.hypot(p.x,p.y,p.z)
const mix=(p,q,t)=>add(p,diff(q,p),t)

export function openAtlas(input){
  const atlas=readAtlas(input)
  const pilots=[]
  atlas.archive.forEach((f,i)=>{
    if(f.pilot&&f.pilot.speed<=atlas.rules.designSpeed){
      pilots.push({id:i+1,source:'archive',policy:f.pilot,reported:{impacts:f.impacts,passed:f.passed,impactZ:f.impactZ}})
    }
  })
  // Flight summaries without a policy have no recoverable commands.
  if(pilots.length<2)for(const wing of [-61,61]){
    pilots.push({id:wing<0?'L':'R',source:'exercise',policy:{
      wing,lead:1.45,speed:Math.min(59.15,atlas.rules.designSpeed),drop:9,avoid:[]}})
  }
  return {atlas,pilots}
}

export function loadCourse(input){
  const {atlas,pilots}=openAtlas(input)
  const adapter=new ChunkedWorldAdapter(), meshes=[], stamps=[]
  // The collision packet stays in owner-local space. Check the complete
  // swept ball against the loaded strip before interpreting a missing hit.
  for(let z=0;z>=-6;z--)for(let x=-1;x<=1;x++){
    const tile=atlasTile(atlas,x,z)
    const geometry=new BufferGeometry().setAttribute('position',new BufferAttribute(tile.positions,3))
    geometry.computeBoundingBox()
    const origin=v(x*size,0,z*size),id=x+','+z
    adapter.addChunk({id,geometry,bounds:geometry.boundingBox,origin,chunkX:x,chunkZ:z})
    stamps.push([id,tile.fingerprint])
    meshes.push({origin,positions:tile.positions,colors:tile.colors})
  }
  const revision=atlasIdentity(atlas)
  const path=atlasPath(atlas), gates=atlasRoute(atlas).filter(g=>g.position.z>=finish)
  const metadata={engine:VERSION,source:SOURCE,hz:HZ,revision,stamps,gates,theme:atlas.theme,
    seed:atlas.seed,hull:atlas.rules.hull,archiveSize:atlas.archive.length,pilots}
  const inside=(p,r)=>p.x-r>-size&&p.x+r<2*size&&p.z-r>-6*size&&p.z+r<size
  const distance=(p,r)=>inside(p,r)?adapter.queryNearest(p,r)?.distance??r:null
  function checkPilot(policy,model){
    pilotTarget(atlas,180,policy)
    if(!['held','continuous'].includes(model))throw Error('Unknown integration mode')
    // Capture the exact rejected command as well as the safe prefix.
    const state={last:null,segments:[]}
    const world={revision,distance,sweep(a,b,r,first,last){
      const covered=inside(a,r)&&inside(b,r)
      const hit=covered?adapter.sweepSphere(a,b,r):null
      state.last={a,b,first,last,hit}
      state.segments.push(state.last)
      return covered?(hit?'HIT':'CLEAR'):'UNKNOWN'
    }}
    const controller=createHorizonController(world)
    const radius=atlas.rules.hull
    const {speed,lead}=policy
    const limit=Math.min(atlas.rules.acceleration,speed**2/atlas.rules.turnRadius,speed*atlas.rules.maneuver)
    let position=v(...path(180)),velocity=v(0,0,-speed),tick=0,passed=0
    const samples=[],crossings=[],commands=[]
    let witness=null,arrival=null
    function record(){
      const d=distance(position,32)
      samples.push({position,velocity,tick,gap:d===null?null:d-radius})
    }
    record()
    while(tick<HZ*100&&position.z>finish&&!witness){
      const aim=pilotTarget(atlas,position.z-speed*lead,policy)
      const steer=(i,s)=>2*(aim[i]-position[s]-lead*velocity[s])/lead**2
      const ax=steer(0,'x'),ay=steer(1,'y')
      const gain=Math.min(1,limit/Math.max(1e-9,Math.hypot(ax,ay)))
      let vx=velocity.x+ax*gain/12,vy=velocity.y+ay*gain/12
      const lateral=Math.min(1,speed*.5/Math.max(1e-9,Math.hypot(vx,vy)))
      vx*=lateral
      vy*=lateral
      const desired=v(vx,vy,-Math.sqrt(speed*speed-vx*vx-vy*vy))
      // Compare the old 12 Hz sampled velocity law with bounded acceleration
      // integrated by the public 120 Hz kernel. No future steering is supplied.
      const delta=diff(desired,velocity)
      const acceleration=model==='held'?v():add(v(),delta,Math.min(12,limit/Math.max(1e-9,norm(delta))))
      const start=model==='held'?desired:velocity
      const command={tick,aim,acceleration,desired,bank:Math.atan2(model==='held'?ax*gain:acceleration.x,9.81)}
      commands.push(command)
      state.segments.length=0
      const plan=controller({tick,position,velocity:start,target:add(position,desired,1/12),
        radius,maxAcceleration:limit,ticks:steps,candidates:[acceleration]})
      const {a,b,first,last,hit}=state.last
      const stop=plan.reason==='CLEAR'?last:hit?first+hit.fraction:first
      const end=hit?v(hit.center.x,hit.center.y,hit.center.z):plan.reason==='CLEAR'?plan.trajectory.at(-1):a
      // A hit after crossing the finish is a runout failure. Retain the
      // original whole-chord decision separately for direct comparison.
      for(const segment of state.segments){
        const begin=segment.a
        const next=segment===state.last?end:segment.b
        const station=z=>{
          const t=(z-begin.z)/(next.z-begin.z)
          const until=segment===state.last?stop:segment.last
          return {...mix(begin,next,t),tick:segment.first+t*(until-segment.first)}
        }
        for(const {id,position:g,radius:r} of gates)if(begin.z>=g.z&&next.z<g.z){
          const p=station(g.z),offset=Math.hypot(p.x-g.x,p.y-g.y)
          if(offset<=r)passed++
          crossings.push({id,offset,pass:offset<=r})
        }
        if(begin.z>finish&&(next.z<finish||next.z===finish&&!segment.hit))arrival=station(finish)
      }
      if(plan.reason!=='CLEAR')witness={status:plan.reason,point:hit?.point,surface:hit?.surfaceId,
        from:a,intended:b,tick:stop,center:end}
      velocity=add(start,acceleration,(stop-tick)/HZ)
      position=end
      tick=stop
      record()
    }
    const status=witness?.status??(arrival?'CLEAR':'UNKNOWN')
    let tail='UNKNOWN'
    if(arrival){
      const rest=add(position,velocity,(finish-runout-position.z)/velocity.z)
      tail=witness?status:world.sweep(position,rest,radius,tick,tick+Math.ceil(HZ*(rest.z-position.z)/velocity.z))
      if(tail==='HIT'&&!witness){
        const hit=state.last.hit
        witness={status:tail,point:hit.point,surface:hit.surfaceId,center:hit.center,from:position,intended:rest,
          tick:tick+HZ*(hit.center.z-position.z)/velocity.z}
      }
    }
    return {model,policy,status,through:arrival?'CLEAR':status,tail,arrival,witness,passed,
      crossings,commands,samples,limit,tick}
  }
  return {metadata,meshes,checkPilot,dispose:()=>adapter.dispose()}
}

export function respond(policy,z){
  if(!Number.isFinite(z)||z< -1300||z>180)throw Error('Station outside route')
  const avoid=policy.avoid.filter(other=>Math.abs(other-z)>1)
  return {...policy,avoid:[...avoid.slice(-3),z]}
}
