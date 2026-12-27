import { createIntrinsicMesh } from '../dist/index.js'
import { performance } from 'node:perf_hooks'
import { cpus } from 'node:os'
import assert from 'node:assert/strict'

const radius=20, angle=1.2, offset=.317
const rows=[]
for (const n of [8,32,128,512]) {
  const theta=angle/n, positions=[], indices=[]
  for(let i=0;i<=n;i++){
    for(const y of [0,1]) positions.push({x:radius*Math.sin(i*theta), y, z:radius*(1-Math.cos(i*theta))})
    const j=i*2
    if(i<n) indices.push(j,j+2,j+1,j+1,j+2,j+3)
  }
  const start=performance.now()
  const mesh=createIntrinsicMesh(positions,indices)
  const built=performance.now()
  const field=mesh.distanceTo(2*n)
  const propagation=performance.now()-built
  const arc=radius*angle, ref=2*n*radius*Math.sin(theta/2)
  const path=field(0).distance
  const chord=2*radius*Math.sin(angle/2)
  const trace=()=>mesh.trace(0,{x:0,y:offset,z:0},field(0).direction,arc,{maxCrossings:2*n})
  const end=trace()
  assert.equal(end.reason,'BOUNDARY')
  assert(Math.abs(ref-path)<1e-9 && Math.abs(end.distance-ref)<1e-9)
  assert(Math.abs(end.position.y-offset)<1e-9)
  const sample=[]
  for(let i=0;i<1100;i++){
    const t=performance.now()
    const result=trace()
    const delta=performance.now()-t
    assert.equal(result.crossings,2*n-1)
    if(i>=100) sample.push(delta)
  }
  sample.sort((a,b)=>a-b)
  const k=mesh.frame(1,field(0).direction,{x:0,y:-9.8,z:0},8).curvature
  rows.push({faces:2*n,buildMs:built-start,propagateMs:propagation,traceP95ms:sample[949],
    crossings:end.crossings,chordErrorM:arc-chord,arcErrorM:arc-end.distance,
    polylineErrorM:Math.abs(ref-end.distance),curvatureError:Math.abs(k-1/radius)})
}
console.log(JSON.stringify({node:process.version,cpu:cpus()[0].model,radius,angle,samples:1000,rows},null,2))
