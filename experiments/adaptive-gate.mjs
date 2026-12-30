// Same physical cases as moving-gate.mjs, including the wide obstructing door.
// The audit knows only the returned polyline and an analytic moving box.
import assert from 'node:assert/strict'
import {BoxGeometry} from 'three'
import {createAdaptiveSearch,createRigidWorld,rigidGeometry,createHorizonController,HZ} from 'jielliuq'
const p=(x=0,y=0,z=0)=>({x,y,z})
const request={position:p(0,0,8),velocity:p(0,0,-20),target:p(0,0,-8),tick:0,ticks:96,
  radius:.45,maxAcceleration:32}
const candidates=[0,8,-8,16,-16,24,-24,32,-32].map(x=>p(x))
function audit({trajectory},x0,speed,spin,half){
  let smallest=Infinity
  const extent=Math.hypot(half,3,.25)
  for(let i=0;i<request.ticks;i++){
    const a=trajectory[i],b=trajectory[i+1]
    const bound=Math.hypot((b.x-a.x)*HZ-speed,(b.y-a.y)*HZ,(b.z-a.z)*HZ)+Math.abs(spin)*extent
    for(let j=0;j<32;j++){
      const f=(j+.5)/32,t=(i+f)/HZ
      const dx=a.x+(b.x-a.x)*f-x0-speed*t,y=a.y+(b.y-a.y)*f,z=a.z+(b.z-a.z)*f
      const c=Math.cos(t*spin),s=Math.sin(t*spin)
      const gap=Math.hypot(Math.max(0,Math.abs(c*dx-s*z)-half),Math.max(0,Math.abs(y)-3),
        Math.max(0,Math.abs(s*dx+c*z)-.25))-request.radius
      assert(gap>=-1e-9,'Collision on selected chord')
      smallest=Math.min(smallest,gap-bound/(2*HZ*32))
    }
  }
  return smallest>1e-9?'CLEAR':'UNKNOWN'
}
const rows=[]
for(const width of [1,2,12])for(const spin of [0,.9])for(const speed of [-5,0,5])for(const offset of [-1.7,-.4,0,1.2]){
  const x=offset-speed*.4,geometry=new BoxGeometry(width,6,.5)
  const world=await createRigidWorld([{id:'door',revision:0,geometry,origin:p(x),obstacle:true,
    linear:p(speed),angular:p(0,spin)}])
  const g=rigidGeometry(world,()=>true)
  const previous=createHorizonController(g)({...request,candidates})
  const start=performance.now()
  const search=createAdaptiveSearch(g,{...request,budget:32,candidates})
  const early=search.step(32)
  const result=search.finish()
  const ms=performance.now()-start
  const plan=result.reason==='CLEAR'?audit(result,x,speed,spin,width/2):'REFUSED'
  if(previous.reason==='CLEAR')assert.equal(result.action,'track')
  if(result.action==='track')assert(Math.abs(result.trajectory.at(-1).z+8)<1e-8)
  assert.equal(createAdaptiveSearch(rigidGeometry(world,()=>false),{...request,budget:4}).finish().reason,'UNKNOWN')
  rows.push({width,spin,speed,offset,prior:previous.reason,action:result.action,plan,
    error:result.trajectory.length?Math.hypot(result.trajectory.at(-1).x,result.trajectory.at(-1).y):null,
    early:early.action,sweeps:result.sweeps,ms})
  geometry.dispose()
}
const count=f=>rows.filter(f).length
const stats=f=>{const values=rows.map(f).sort((a,b)=>a-b);return [values[35],values[68]]}
console.log(JSON.stringify({node:process.version,hz:HZ,cases:rows.length,priorTracks:count(r=>r.prior==='CLEAR'),
  certifiedTracks:count(r=>r.action==='track'&&r.plan==='CLEAR'),
  certifiedBrakes:count(r=>r.action==='brake'&&r.plan==='CLEAR'),unresolved:count(r=>r.plan==='UNKNOWN'),
  refused:count(r=>r.plan==='REFUSED'),clearAt32Sweeps:count(r=>r.early!=='refuse'),
  sweepsMedianP95:stats(r=>r.sweeps),msMedianP95:stats(r=>r.ms),rows},null,2))
