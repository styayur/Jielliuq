import {BoxGeometry} from 'three';
import {createHorizonController,createRigidWorld,rigidGeometry,HZ} from 'jielliuq';
import assert from 'node:assert/strict';
const xyz=(x,y,z)=>({x,y,z});
const controls=[0,8,-8,16,-16,24,-24,32,-32].map(x=>xyz(x,0,0));
const position=xyz(0,0,8),velocity=xyz(0,0,-20),radius=.45,ticks=96;
const request={tick:0,position,velocity,radius,ticks,target:xyz(0,0,-8),maxAcceleration:32,candidates:controls};

// Independent oriented box distance on each piecewise-linear pilot chord.
// At any instant the relative speed plus corner speed bounds distance change.
// Midpoint intervals may abstain. Endpoints alone never certify the interior.
function oracle(x0,v,w,ax,halfWidth,steps=16){
  let x=0,z=8,vx=0,uncertain=false;
  const extent=Math.hypot(halfWidth,3,.25);
  for(let j=0;j<ticks;j++){
    vx+=ax/HZ;
    const drift=(Math.hypot(vx-v,20)+Math.abs(w)*extent)/(2*steps*HZ);
    for(let k=0;k<steps;k++){
      const u=(k+.5)/steps,t=(j+u)/HZ;
      const dx=x+vx*u/HZ-x0-v*t,dz=z-20*u/HZ;
      const c=Math.cos(t*w),s=Math.sin(t*w);
      const lx=dx*c-dz*s,lz=dx*s+dz*c;
      const clearance=Math.hypot(Math.max(0,Math.abs(lx)-halfWidth),Math.max(0,Math.abs(lz)-.25))-radius;
      if(clearance< -1e-9)return 'HIT';
      if(clearance<=drift+1e-9)uncertain=true;
    }
    x+=vx/HZ;z-=20/HZ;
  }
  return uncertain?'UNKNOWN':'CLEAR';
}

const rows=[],timings=[];
for(const width of [1,2,12])for(const spin of [0,.9])for(const speed of [-5,0,5])for(const offset of [-1.7,-.4,0,1.2]){
  const x=offset-speed*.4;
  const geometry=new BoxGeometry(width,6,.5);
  const world=await createRigidWorld([{id:'door',revision:0,geometry,origin:xyz(x,0,0),obstacle:true,
    linear:xyz(speed,0,0),angular:xyz(0,spin,0)}]);
  const complete=rigidGeometry(world,()=>true);
  const controller=createHorizonController(complete);
  const blocked=createHorizonController(rigidGeometry(world,()=>false));
  assert.equal(blocked(request).reason,'UNKNOWN');
  const checks=controls.map(a=>oracle(x,speed,spin,a.x,width/2));
  const start=performance.now();
  const result=controller(request);
  timings.push(performance.now()-start);
  const {reason,acceleration,evaluated,sweeps}=result;
  assert.deepEqual(result,controller(request));
  const selected=acceleration?controls.findIndex(c=>c.x===acceleration.x):null;
  const audit=selected===null?null:checks[selected];
  assert.notEqual(audit,'HIT');
  if(selected!==null){
    assert.equal(result.trajectory.length,97);
    assert.ok(Math.abs(result.trajectory.at(-1).x-acceleration.x*ticks*(ticks+1)/(2*HZ*HZ))<1e-10);
  }
  rows.push({width,spin,speed,offset,straight:checks[0],available:checks.filter(x=>x==='CLEAR').length,
    reason,selected,audit,evaluated,sweeps});
  geometry.dispose();
}
timings.sort((a,b)=>a-b);
const n=f=>rows.filter(f).length;
console.log(JSON.stringify({
  scope:'One isolated 0.8 s plan per scenario. Zero lateral command baseline. Independent box interval check on selected path.',
  runtime:process.version,scenarios:rows.length,ticks,hz:HZ,radius,controls:controls.map(a=>a.x),
  straightClear:n(r=>r.straight==='CLEAR'),straightHit:n(r=>r.straight==='HIT'),
  anyCertified:n(r=>r.available>0),selectedClear:n(r=>r.audit==='CLEAR'),selectedUnresolved:n(r=>r.audit==='UNKNOWN'),
  selectedHit:n(r=>r.audit==='HIT'),missedFeasible:n(r=>r.available>0&&r.reason!=='CLEAR'),
  refusals:n(r=>r.reason!=='CLEAR'),missingCoverage:'UNKNOWN',
  coldPlanMs:{p50:timings[Math.ceil(.5*rows.length)-1],p95:timings[Math.ceil(.95*rows.length)-1],max:timings.at(-1)},rows
},null,2));
