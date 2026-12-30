// External Jielliuq consumer. Only the evaluator knows the analytic arc.
// Compare a fixed speed, reacting to local curvature, and a braking envelope.
import {createIntrinsicMesh,HZ,planSurfaceRoute} from 'jielliuq';
import {Vector3} from 'three';
import assert from 'node:assert/strict';
const safe=18,brake=9,accelerate=5,cruise=31;
const up={x:0,y:0,z:0};
const dt=1/HZ;
const theta=1.35;
const before=84,after=88;
const pct=(xs,p)=>[...xs].sort((a,b)=>a-b)[Math.ceil(xs.length*p)-1];
function ribbon(radius,n,flip){
  const p=[],idx=[];
  let maxStep=0;
  function add(x,y){
    const i=p.length;
    if(i)maxStep=Math.max(maxStep,Math.hypot(x-p[i-2].x,y-p[i-2].y));
    p.push({x,y,z:-2},{x,y,z:2});
    if(i>0)idx.push(i-2,i-1,i,i,i-1,i+1);
  }
  for(let j=0;j<=84;j++)add(j-84,0);
  for(let j=1;j<=n;j++){
    const t=theta*j/n;
    add(radius*Math.sin(t),flip*radius*(1-Math.cos(t)));
  }
  for(let j=1;j<=after;j++)add(radius*Math.sin(theta)+j*Math.cos(theta),
    flip*(radius*(1-Math.cos(theta))+j*Math.sin(theta)));
  const mesh=createIntrinsicMesh(p,idx);
  const knots=p.filter((_,i)=>!(i%2)).map(({x,y})=>({position:{x,y,z:start.position.z}}));
  knots[0].position.x=start.position.x;
  return {mesh,maxStep,faces:idx.length/3,knots};
}
const start={face:0,position:{x:-before+.01,y:0,z:-.3941},forward:{x:1,y:0,z:0}};
function profile(mesh,maxStep){
  // Offline light ray along a fully connected strip. Refuse a vertex,
  // nonterminal interruption or an excessively sharp transition.
  const rows=[];
  let state=start;
  for(let i=0;i<2000;i++){
    const f=mesh.frame(state.face,state.forward,up,safe);
    rows.push({s:i*.2,angle:Math.atan2(state.forward.y,state.forward.x),cap:Math.min(cruise,f.speedLimit??cruise)});
    const next=mesh.trace(state.face,state.position,state.forward,.2,{maxBend:.25});
    if(next.reason==='BOUNDARY')break;
    assert.equal(next.reason,'DONE');
    state=next;
  }
  assert.ok(rows.length<2000);
  // The first hinge of a flat-to-curved transition spreads its angle over
  // two incident faces. Compare a fixed 0.6 m margin to a full strip interval.
  const anticipate=width=>{
    const cap=rows.map((_,i)=>Math.min(...rows.slice(Math.max(i-width,0),i+width+1).map(r=>r.cap)));
    for(let i=cap.length-2;i>=0;i--)cap[i]=Math.min(cap[i],Math.sqrt(cap[i+1]**2+2*brake*.2));
    return cap;
  };
  const caps=anticipate(3),adaptive=anticipate(Math.ceil(maxStep/.2)+1);
  // Central average of angles on this planar strip. No normals are written back.
  const aim=rows.map((_,i)=>{
    const w=rows.slice(Math.max(i-4,0),i+5);
    return w.reduce((a,b)=>a+b.angle,0)/w.length;
  });
  return {rows,caps,adaptive,aim};
}
function observedRates(speeds){
  const derivative=values=>values.slice(1).map((v,i)=>(v-values[i])/dt);
  const accel=derivative(speeds),jerk=derivative(accel),snap=derivative(jerk);
  return {sampledJerk:Math.max(...jerk.map(Math.abs)),sampledSnap:Math.max(...snap.map(Math.abs))};
}
function flight(mesh,path,r,flip,mode){
  const {rows,aim}=path;
  const caps=mode==='adaptive'?path.adaptive:path.caps;
  const total=rows.at(-1).s-1;
  let state=start,s=0,speed=cruise,peak=0,excess=0,entry=null;
  let rawAngle=0,smoothed=0,worstAim=0,frameError=0;
  const rawRates=[],aimRates=[],cost=[],speeds=[cruise];
  for(let i=0;i<5000&&s<total;i++){
    const t=performance.now();
    const f=mesh.frame(state.face,state.forward,up,safe);
    const k=Math.min(caps.length-1,Math.ceil((s+speed*dt)/.2));
    const target=(mode==='preview'||mode==='adaptive')?caps[k]:mode==='reactive'?Math.min(cruise,f.speedLimit??cruise):cruise;
    const v=Math.max(speed-brake*dt,Math.min(target,speed+accelerate*dt));
    const ds=dt*(speed+v)/2;
    const next=mesh.trace(state.face,state.position,state.forward,ds,{maxBend:.25});
    assert.equal(next.reason,'DONE');
    assert(Math.abs(next.position.z-start.position.z)<1e-9);
    assert(Math.hypot(...['x','y','z'].map(k=>next.position[k]-state.position[k]))<=ds+1e-9);
    const u=(s+ds)/.2,j=Math.floor(u);
    const camera=aim[j]+(u-j)*(aim[j+1]-aim[j]);
    cost.push(performance.now()-t);
    const heading=Math.atan2(next.forward.y,next.forward.x);
    rawRates.push(Math.abs(heading-rawAngle)/dt);
    aimRates.push(Math.abs(camera-smoothed)/dt);
    rawAngle=heading;smoothed=camera;
    frameError=Math.max(frameError,Math.abs(new Vector3().copy(f.normal).dot(state.forward)));
    // Independent smooth design curve. This is the normal acceleration of the
    // reference at the travelled arc length, not a finite force at mesh hinges.
    const travelled=s+ds+.01;
    const truth=flip*Math.max(0,Math.min(theta,(travelled-before)/r));
    worstAim=Math.max(worstAim,Math.abs(camera-truth));
    if(travelled>=before&&travelled<=before+theta*r){
      entry??=v;
      const load=v*v/r;
      peak=Math.max(peak,load);
      if(load>safe+1e-8)excess++;
    }
    s+=ds;state=next;speed=v;speeds.push(v);
  }
  assert(s>=total&&entry!==null&&frameError<1e-9);
  return {mode,...observedRates(speeds),entry,peak,excess,ticks:cost.length,seconds:cost.length/HZ,frameError,worstAimDegrees:worstAim*180/Math.PI,
    peakHingeRate:Math.max(...rawRates),peakAimRate:Math.max(...aimRates),p95StepUs:1000*pct(cost,.95)};
}
function geodesia(mesh,knots,r,total){
  const plan=planSurfaceRoute(knots,{cruiseSpeed:cruise,maxNormalAcceleration:safe,
    acceleration:accelerate,braking:brake,jerk:80,snap:800});
  let row=plan.at(0),state=start,peak=0,excess=0,entry=null,jerk=0,snap=0;
  const cost=[],speeds=[row.speed];
  for(let step=0;step<5000&&row.distance<total;step++){
    const t=performance.now();
    const next=plan.advance(row.distance,row,dt);
    assert.equal(next.reason,'ADVANCED');
    state=mesh.trace(state.face,state.position,state.forward,next.distance-row.distance,{maxBend:.25});
    assert.equal(state.reason,'DONE');
    assert(new Vector3().copy(state.position).distanceTo(next.position)<1e-7);
    cost.push(performance.now()-t);
    if(next.distance+.01>=before&&next.distance+.01<=before+theta*r){
      entry??=next.speed;
      peak=Math.max(peak,next.speed**2/r);
      if(next.speed**2/r>safe+1e-8)excess++;
    }
    jerk=Math.max(jerk,Math.abs(next.jerk));
    snap=Math.max(snap,Math.abs(next.jerk-row.jerk)/dt);
    speeds.push(next.speed);row=next;
  }
  assert(row.distance>=total&&entry!==null&&excess===0&&jerk<=80+1e-7&&snap<=800+1e-7);
  return {mode:'geodesia',...observedRates(speeds),entry,peak,excess,jerk,snap,ticks:cost.length,seconds:cost.length/HZ,p95StepUs:1000*pct(cost,.95)};
}
const runs=[];
for(const r of [14,22,35])for(const n of [32,96])for(const flip of [-1,1]){
  const t=performance.now(),{mesh,faces,maxStep,knots}=ribbon(r,n,flip),path=profile(mesh,maxStep);
  const prep=performance.now()-t;
  const cases=['fixed','reactive','preview','adaptive'].map(mode=>flight(mesh,path,r,flip,mode));
  for(const mode of ['preview','adaptive']){
    const {p95StepUs:ignored,...sample}=flight(mesh,path,r,flip,mode);
    const {p95StepUs:previous,...captured}=cases.find(c=>c.mode===mode);
    assert.deepEqual(sample,captured);
  }
  cases.push(geodesia(mesh,knots,r,path.rows.at(-1).s-1));
  runs.push({r,n,flip,faces,maxStep,prep,cases});
}
console.log(JSON.stringify({scope:'External SDK. 120 Hz point trace on planar bends extruded to strips. No clearance claim.',
  node:process.version,platform:process.platform,safe,brake,accelerate,cruise,theta,runs},null,2));
