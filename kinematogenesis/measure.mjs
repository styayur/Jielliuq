// Run from an independent starter installation after npm ci.
import { BoxGeometry } from 'three';
import { createRigidWorld, createRigidRuntime, SOURCE, VERSION } from 'jielliuq';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import assert from 'node:assert/strict';
const v=(x=0,y=0,z=0)=>({x,y,z});
const stats=values=>{
  const sorted=values.toSorted((a,b)=>a-b);
  return Object.fromEntries([50,95,99].map(q=>['p'+q,sorted[Math.ceil(q*values.length/100)-1]]));
};
const data={version:VERSION,source:SOURCE,node:process.version,cpu:cpus()[0].model,
  scope:'microseconds per step with observation record. Heap deltas include retained replays and GC. Build excludes Three geometry creation.',cases:[]};
for (const count of [1,8,32]) for (const segments of [1,8]) for (const speed of [48,102]) {
  const geometry=new BoxGeometry(36,1,2000,segments,1,segments);
  const parts=Array.from({length:count},(_,i)=>({id:'p'+i,revision:1,geometry,
    origin:v(i*4000,-0.5),linear:v(1),angular:v(0,i?0.7:0),obstacle:i!==0}));
  const start=performance.now();
  const world=await createRigidWorld(parts);
  const buildMs=performance.now()-start;
  const sim=createRigidRuntime(world,{position:v(0,6),velocity:v(1,0,-speed)});
  const heapBefore=process.memoryUsage().heapUsed;
  const samples=[];
  for(let tick=0;tick<720;tick++){
    const input=tick?{tick}:{tick,capture:'p0'};
    const stamp=performance.now();
    const step=sim.step(input);
    const time=performance.now()-stamp;
    assert.equal(step.state.phase,'GLIDING');
    if(tick>=120)samples.push(Math.round(time*10000)/10);
  }
  const delta=process.memoryUsage().heapUsed-heapBefore;
  data.cases.push({count,speed,trianglesPerMesh:geometry.index.count/3,buildMs,delta,us:{...stats(samples),max:Math.max(...samples)},samples});
}
writeFileSync('matrix.json',JSON.stringify(data)+'\n');
