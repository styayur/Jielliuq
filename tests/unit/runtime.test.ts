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
