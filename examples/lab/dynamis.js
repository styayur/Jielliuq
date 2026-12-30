import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import { HZ, createMotionAtlas, createAdaptiveSearch, createRigidWorld, rigidGeometry,
  createHorizonController } from 'jielliuq'

const p=(x=0,y=0,z=0)=>({x,y,z})
const vec=x=>new Vector3().copy(x)
const xyz=({x,y,z})=>({x,y,z})

// Three independently authored tiles with explicit identities on the two seams.
function bridgeTile(section) {
  const vertices=[],indices=[],seams=[],offsets=[]
  for(let j=0;j<=24;j++){
    const s=section*96+4*j
    for(const x of [-16,16]){
      vertices.push(p(x,2*Math.sin(s/24),144-s))
      offsets.push(p(0,4*Math.sin(Math.PI*s/96)+.65*x/16))
      seams.push(j===0||j===24?'bridge/'+s+'/'+x:null)
    }
    const i=j*2
    if(i>0)indices.push(i-2,i-1,i, i,i-1,i+1)
  }
  return {id:'Span '+(section+1),vertices,indices,seams,offsets}
}

export function bridge(profile){
  const atlas=createMotionAtlas([0,1,2].map(bridgeTile),{
    revision:'tidal-bridge/1',frequency:1.8,phase:.4,linear:p(2,0,0),angular:p(0,.105,0),
  })
  // The entire authored scene consists of the atlas shell. No streamed or
  // external obstacles exist in this exercise. The atlas still sweeps itself.
  const exterior={revision:'empty-exterior/1',distance:(_,r)=>r,sweep:()=> 'CLEAR'}
  const geometry=new BufferGeometry()
  const position=new Float32BufferAttribute(new Float32Array(atlas.vertices(0).length*3),3)
  geometry.setAttribute('position',position)
  geometry.setIndex(Array.from(atlas.indices))
  function update(tick){
    const vertices=atlas.vertices(tick)
    vertices.forEach((v,i)=>position.setXYZ(i,v.x,v.y,v.z))
    position.needsUpdate=true
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
  }
  update(0)
  const bodies=[{id:'bridge',revision:1,geometry,update}]
  let cursor={face:0,local:p(-1,0,144),forward:p(0,0,-1),speed:profile.speed,tick:0,clearance:profile.clearance}
  let last,passed=0
  function snapshot(){
    const row=atlas.sample(cursor)
    return {...row,phase:'GLIDING',slope:row.normal,normal:row.liftNormal,
      contact:{id:row.owner,point:row.contact,normal:row.normal},crossings:passed}
  }
  const world={
    fingerprint:atlas.revision,
    pose:()=>({origin:p(),quaternion:{x:0,y:0,z:0,w:1},revision:1}),
    nearby(position,_seconds,range){
      const row=atlas.sample(cursor)
      return [{id:row.owner,distance:atlas.distance(position,range,cursor.tick),velocity:row.surfaceVelocity}]
    },
  }
  return {
    world,bodies,spawn:snapshot(),snapshot,receipt:()=>last,
    command:(manual,input)=>({tick:cursor.tick,turnRate:manual?input.x/80:0,
      tangentialAcceleration:manual?Math.max(-cursor.speed*HZ,Math.min((150-cursor.speed)*HZ,-input.z*.45)):0}),
    step(command){
      if(command.tick!==cursor.tick || last?.done || !Number.isFinite(command.turnRate) ||
           !Number.isFinite(command.tangentialAcceleration))throw Error('INVALID_BRIDGE_COMMAND')
      const next=atlas.step(cursor,command,profile.radius,exterior)
      if(!next.state)return {ok:false,reason:next.reason,state:snapshot()}
      cursor=next.state
      passed+=next.crossings
      const state=snapshot()
      return last={ok:true,state,reason:'CLEAR',trajectory:[],done:cursor.local.z < -139}
    },
    dispose(){geometry.dispose()},
  }
}

// The fixed comparison and adaptive search see the same walls and coverage.
export async function gates(frontier) {
  const scale=5,radius=.2*scale,ticks=120
  const position=p(),velocity=p(0,0,-20*scale),target=p(0,0,-20*scale)
  const body=(id,origin,size,obstacle=true)=>({id,origin,geometry:new BoxGeometry(...size),revision:1,obstacle})
  const deck=body('test-deck',p(0,-8,-52),[34,2,150],false)
  const obstacles=frontier?[]:[[0,-10,3],[-10.5,-19,20],[10.5,-19,20]].map(([x,z,w],i)=>
    body('gate-'+i,p(x*scale,0,z*scale),[w*scale,20*scale,.04*scale]))
  const rigid=await createRigidWorld([deck,...obstacles])
  const boundary=-9*scale
  const geometry=rigidGeometry(rigid,()=>true)
  const world={...geometry,revision:geometry.revision+(frontier?'/finite':'/all'),
    distance(x,range,tick){
      if(frontier&&x.z-range<boundary)return null
      return geometry.distance(x,range,tick)
    },
    sweep(a,b,r,first,last){
      if(frontier&&Math.min(a.z,b.z)-r<boundary)return 'UNKNOWN'
      return geometry.sweep(a,b,r,first,last)
    },
  }
  const request={tick:0,ticks,position,velocity,target,radius,maxAcceleration:32*scale,allowBrake:frontier}
  const search=createAdaptiveSearch(world,request)
  const first=search.step(8), adaptive=first.done?first:search.finish()
  const lattice=createHorizonController(world)({...request,
    candidates:Array.from({length:32},(_,i)=>p((i-16)*2*scale))})
  const bodies=[deck,...obstacles]
  // This marker is a visual limit of known space. It has no collision triangles.
  if(frontier) {
    const marker=body('frontier',p(0,0,boundary),[42,22,.08])
    marker.marker=true
    bodies.push(marker)
  }
  const visual={...rigid,fingerprint:world.revision}
  let tick=0,last,choice=null
  let state={tick,position,velocity,phase:'READY',contact:null}
  return {
    world:visual,bodies,spawn:state,radius,snapshot:()=>state,receipt:()=>last,
    plans:{adaptive,lattice},command:fixed=>({tick,fixed}),limit:ticks,
    step(input){
      if(input.tick!==tick||tick>=ticks||typeof input.fixed!=='boolean'||
          (choice!==null&&choice!==input.fixed))throw Error('INVALID_GATE_COMMAND')
      const plan=input.fixed?lattice:adaptive
      if(plan.reason!=='CLEAR')return last={ok:false,state,reason:plan.reason,trajectory:[]}
      const end=plan.trajectory[tick+1], witness=world.sweep(state.position,end,radius,tick,tick+1)
      if(witness!=='CLEAR')return {ok:false,reason:witness,state}
      const nextVelocity=xyz(vec(end).sub(state.position).multiplyScalar(HZ))
      choice=input.fixed
      state={tick:++tick,position:end,velocity:nextVelocity,phase:plan.action==='brake'?'BRAKE':'TRACK',contact:null}
      return last={ok:true,state,reason:'CLEAR',trajectory:plan.trajectory.slice(tick+1),done:tick===ticks}
    },
    dispose(){for(const b of bodies)b.geometry.dispose()},
  }
}
