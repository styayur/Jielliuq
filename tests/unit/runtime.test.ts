import {commandSchema,invalidField} from '../../src/contracts';
import {beforeAll,expect,it} from 'vitest';
import {BoxGeometry,Matrix4,Vector3} from 'three';
import {createStaticWorld} from '../../src/three';
import {createRuntime,type StaticWorld} from '../../src/runtime';
import {NEUTRAL_INPUT} from '../../src/flight/flightModel';
import type {Command} from '../../src/contracts';
const initial={episodeId:'wall',seed:11,spawn:{position:{x:0,y:0,z:42},yaw:0,speed:84}};
let world:StaticWorld;
beforeAll(async()=>{world=await createStaticWorld([{id:'wall',geometry:new BoxGeometry(650,650,.12).translate(0,0,-.06)}]);});
const command=(tick=0,ticks=12,surface:Command['input']['surface']='capture'):Command=>
 ({schemaVersion:'0.1',episodeId:'wall',expectedTick:tick,commandId:String(tick),ticks,worldEpoch:1,input:{...NEUTRAL_INPUT,surface}});
it('checks three full input replays and restores an in-flight trajectory and cached receipts',async()=>{
 const sim=createRuntime({initial,world});
 const first=command(0,12);const receipt=sim.step(first);
 const snap=JSON.parse(JSON.stringify(sim.captureSnapshot()));
 expect(snap.glide.trajectory.legs.length).toBeGreaterThan(0);
 const rest=[command(12,108,'capture'),command(120,80,'release'),command(200,1,'release')];
 for(const cmd of rest)expect(sim.step(cmd).ok).toBe(true);
 const expected=sim.observe();expect(expected.phase).toBe('FLIGHT');
 const record=JSON.parse(JSON.stringify(sim.exportReplay()));
 const rebuilt=await createStaticWorld([{id:'wall',geometry:new BoxGeometry(650,650,.12).translate(0,0,-.06)}]);
 const fresh=createRuntime({initial,world:rebuilt});
 for(let i=0;i<3;i++){expect(fresh.runReplay(record).ok).toBe(true);expect(fresh.observe()).toEqual(expected);}
 expect(fresh.restoreSnapshot(snap).ok).toBe(true);
 expect(fresh.step(first)).toEqual(receipt);
 for(const cmd of rest)fresh.step(cmd);
 expect(fresh.observe()).toEqual(expected);
 for(const key of ['profile','source','world'])expect(fresh.runReplay({...record,[key]:'other'}).ok).toBe(false);
 record.commands[0].trace[2][0]+=1;
 expect(fresh.runReplay(record)).toMatchObject({ok:false,error:{message:'Error: trajectory at tick 3'}});
 expect(fresh.observe()).toEqual(expected);
});
it('rejects invalid and stale commands before mutation',()=>{
 const sim=createRuntime({world,initial}),cmd=command();
 const before=sim.captureSnapshot();
 for(const bad of [{ticks:0},{ticks:121},{ticks:0.5},{expectedTick:7},{worldEpoch:2},{schemaVersion:'old'},
 {episodeId:'old'},{extra:1},{input:{...cmd.input,pitch:NaN}},{input:{...cmd.input,yaw:Infinity}},
 {input:{...cmd.input,roll:1.1}},{input:{...cmd.input,extra:1}}])
 expect(sim.step({...cmd,...bad} as Command).ok).toBe(false);
 expect(sim.captureSnapshot()).toEqual(before);
 sim.step(cmd);expect(sim.step({...cmd,ticks:3})).toMatchObject({error:{code:'COMMAND_CONFLICT'}});
});
it('pauses at missing coverage, records the boundary and resumes with a new command',()=>{
 let bound=39;
 const gated={...world,isGlideVolumeCovered:(p:{z:number})=>p.z>=bound};
 const sim=createRuntime({world:gated,initial});
 const receipt=sim.step(command(0,120,'none'));
 expect(receipt).toMatchObject({ok:true,blocked:'COVERAGE_MISSING'});
 const t=sim.observe().tick;expect(t).toBeGreaterThan(0);expect(t).toBeLessThan(120);
 expect(sim.step(command(0,120,'none'))).toEqual(receipt);
 bound=-100;expect(sim.step(command(t,1,'none'))).toMatchObject({executed:1});
 expect(sim.runReplay(sim.exportReplay()).ok).toBe(true);
});
it('runs 10000 ticks without a renderer or non-finite state',()=>{
 const sim=createRuntime({world,initial:{...initial,spawn:{...initial.spawn,position:{x:1000,y:0,z:42}}}});
 for(let t=0;t<10000;t+=120)expect(sim.step(command(t,Math.min(120,10000-t),'none')).ok).toBe(true);
 expect(sim.observe().tick).toBe(10000);
 for(const entry of sim.exportReplay().commands)expect(entry.trace.every(row=>row.every(Number.isFinite))).toBe(true);
});
it('checks swept clearance against the analytic thin wall and rejects nonuniform scales',async()=>{
 const sim=createRuntime({world,initial:{...initial,spawn:{position:{x:0,y:0,z:4},speed:116,yaw:0}}});
 expect(sim.step(command(0,12,'none'))).toMatchObject({blocked:'COLLISION',executed:0});
 expect(world.glideChordClear(new Vector3(0,0,10),new Vector3(0,0,-10),3.2,0,1)).toBe(false);
 const s=createRuntime({world,initial});s.step(command(0,120));
 const o=s.observe();expect(o.phase).toBe('GLIDING');expect(o.clearance).toBeCloseTo(o.flight.position.z-3.2,6);
 await expect(createStaticWorld([{id:'bad',geometry:new BoxGeometry(),matrix:new Matrix4().makeScale(2,1,1)}])).rejects.toThrow('UNSUPPORTED_TRANSFORM');
});

it('rolls back a throwing batch and failed reset, pins world identity across replay',()=>{
  let queries=0,failAt=Infinity;
  const changing={...world,epoch:1,isGlideVolumeCovered:()=>{
    if(++queries===failAt)throw Error('temporary world failure');return true;
  }};
  const sim=createRuntime({initial,world:changing});
  const start=sim.captureSnapshot();failAt=4;
  expect(sim.step(command(0,12,'none'))).toMatchObject({ok:false,error:{code:'WORLD_QUERY_FAILED',tick:0}});
  expect(sim.captureSnapshot()).toEqual(start);
  expect(sim.step(command(0,12,'none'))).toMatchObject({executed:12});
  const saved=sim.captureSnapshot();failAt=queries+1;
  expect(sim.reset({...initial,episodeId:'new'})).toMatchObject({ok:false});
  expect(sim.captureSnapshot()).toEqual(saved);
  changing.epoch=2;
  expect(sim.step({...command(12,1,'none'),worldEpoch:2})).toMatchObject({error:{code:'STALE_WORLD'}});
  expect(sim.exportReplay().worldEpoch).toBe(1);
  expect(sim.runReplay(saved.replay)).toMatchObject({error:{code:'STALE_WORLD'}});
  expect(sim.reset({...initial,episodeId:'next'})).toMatchObject({ok:true,tick:0,worldEpoch:2});
});
it('isolates schema mutations and counts Unicode code points in identifiers',()=>{
  const rule=commandSchema.properties.commandId as {maxLength:number};
  const original=rule.maxLength;
  try {
    rule.maxLength=1;
    expect(invalidField({...command(),commandId:'🚀'.repeat(128)})).toBeUndefined();
    expect(invalidField({...command(),commandId:'🚀'.repeat(129)})).toBe('command.commandId');
  } finally {rule.maxLength=original;}
});
it('uses full collision triangles irrespective of render drawRange; sweeps faces, edges and narrow corridors',async()=>{
  const box=new BoxGeometry(0.12,100,100);
  const a=await createStaticWorld([{id:'thin',geometry:box}]);
  box.setDrawRange(0,3);
  const b=await createStaticWorld([{id:'thin',geometry:box}]);
  const v=(x:number,y:number,z:number)=>new Vector3(x,y,z);
  expect(a.fingerprint).toBe(b.fingerprint);
  const hit=b.sweepSphere!(v(50,0,0),v(-50,0,0),3.2)!;
  expect(hit.surfaceId).toBe('thin');expect(hit.fraction).toBeCloseTo((50-3.26)/100,7);
  expect(hit.point.x).toBeCloseTo(.06,6);
  expect(b.sweepSphere!(v(50,52,0),v(-50,52,0),3.2)!.fraction).toBeLessThan(.5);
  expect(b.sweepSphere!(v(50,52,52),v(-50,52,52),3.2)!.fraction).toBeLessThan(.5);
  const channel=await createStaticWorld([-1,1].map(side=>({id:String(side),geometry:new BoxGeometry(1,30,150).translate(side*3.71,0,0)})));
  expect(channel.glideChordClear(v(0,0,60),v(0,0,-60),3.2,0,1)).toBe(true);
});
it('keeps bounded configuration in replay identity and frees the controls between captures',async()=>{
  const floor=await createStaticWorld([{id:'deck',geometry:new BoxGeometry(1000,1,1000).translate(0,-.5,0)}]);
  const episode={...initial,spawn:{position:{x:0,y:6,z:0},yaw:0}};
  const sim=createRuntime({world:floor,initial:episode,config:{cruiseSpeed:58}});
  const actions=[command(0,90,'capture'),command(90,60,'release'),command(150,60,'none'),command(210,90,'capture')];
  for(const [i,c] of actions.entries()){
    expect(sim.step(c)).toMatchObject({ok:true,executed:c.ticks});
    expect(sim.observe().phase).toBe(i===0||i===3?'GLIDING':'FLIGHT');
  }
  const other=createRuntime({world:floor,initial:episode});
  expect(other.runReplay(sim.exportReplay())).toMatchObject({error:{code:'REPLAY_MISMATCH'}});
  expect(()=>createRuntime({world:floor,initial:episode,config:{clearance:3}})).toThrow('INVALID_MOTION_CONFIG');
});

it('retains deck capture under yaw rotation and finer coplanar triangulation',async()=>{
  const run=async(angle:number,segments:number)=>{
    const mesh=new BoxGeometry(80,1,400,segments,1,segments).translate(0,-0.5,0).rotateY(angle);
    const deck=await createStaticWorld([{id:'deck',geometry:mesh}]);
    const sim=createRuntime({world:deck,initial:{...initial,spawn:{position:{x:0,y:6,z:0},yaw:angle}}});
    sim.step(command(0,120,'capture'));
    return sim.observe();
  };
  const flat=await run(0,1),rotated=await run(.72,8);
  expect(flat.phase).toBe('GLIDING');expect(rotated.phase).toBe(flat.phase);
  expect(rotated.clearance).toBeCloseTo(flat.clearance!,5);
  const expected=new Vector3().copy(flat.flight.position).applyAxisAngle(new Vector3(0,1,0),.72);
  expect(expected.distanceTo(rotated.flight.position)).toBeLessThan(.001);
});
