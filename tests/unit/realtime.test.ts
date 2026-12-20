import {BoxGeometry, Quaternion, Vector3} from 'three';
import {it,expect} from 'vitest';
import {createRigidWorld,createRigidRuntime,createRealtimeRuntime, type RigidSurface} from '../../src/index';
const v=(x=0,y=0,z=0)=>({x,y,z});
const deck=(id:string,z=0,props:Partial<RigidSurface>={}):RigidSurface=>({
  id,revision:1,geometry:new BoxGeometry(26,1,200),origin:v(0,-.5,z),...props});
const spawn={position:v(0,6),velocity:v(8,0,-68)};
const crossing=()=>createRigidWorld([
  deck('carrier',-40,{linear:v(8)}),
  deck('crossing',-52,{geometry:new BoxGeometry(10,22,12),origin:v(-18,6,-52),linear:v(32),obstacle:true})
]);

it('rejects the occupied neutral route, predicts and actually flies clear without a scripted lift',async()=>{
  const world=await crossing();
  const stock=createRigidRuntime(world,spawn);
  const agent=createRealtimeRuntime(world,spawn);
  let blocked=false,avoided=false;
  for(let tick=0;tick<192;tick++){
    const cmd=tick?{tick}:{tick,capture:'carrier'};
    if(!blocked) blocked=!stock.step(cmd).ok;
    const before=agent.observe();
    const prediction=agent.preview(cmd);
    expect(agent.observe()).toEqual(before);
    const result=agent.step(cmd);
    expect(result).toEqual(prediction);
    if(!result.ok) throw Error(result.reason);
    if(result.risk) avoided=true;
    expect(world.sweep(before.state.position,result.state.position,3.2,tick/120,(tick+1)/120)).toBeNull();
  }
  expect(blocked && avoided).toBe(true);
  expect(agent.observe().state.position.z).toBeLessThan(-65);
  const replay=agent.exportReplay();
  const other=createRealtimeRuntime(world,spawn);
  expect(other.restore(replay)).toEqual(agent.observe());
  replay.log[0].outcome.state.position.x++;
  expect(()=>other.restore(replay)).toThrow(/DIVERGED/);
  expect(other.observe()).toEqual(agent.observe());
});
it('separates world time from committed motion after missing coverage or an unavoidable crossing',async()=>{
  const world=await createRigidWorld([deck('gate',0,{origin:v(-6),geometry:new BoxGeometry(.001,80,80),linear:v(1440)})]);
  const rt=createRealtimeRuntime(world,{position:v(),velocity:v()},{radius:.25});
  expect(rt.step({tick:0})).toMatchObject({ok:false,reason:'INFEASIBLE',worldTick:1,committed:0});
  expect(rt.step({tick:1})).toMatchObject({ok:false,worldTick:2,committed:0});
  const empty=createRealtimeRuntime(await createRigidWorld([]),spawn);
  expect(empty.step({tick:0},false)).toMatchObject({reason:'WAITING',worldTick:1,committed:0});
  expect(empty.step({tick:1})).toMatchObject({ok:true,worldTick:2,committed:1});
  expect(()=>empty.step({tick:1})).toThrow();
});
it.each([0,1,2,3])('transfers only with consent across adjacent panels %i',async mode=>{
  const world=await createRigidWorld([deck('a',90,{linear:v(mode&1)}),deck('b',-110,{linear:v(mode>>1)})]);
  for(const autoTransfer of [false,true]){
    const agent=createRealtimeRuntime(world,spawn);
    let switched=false;
    for(let tick=0;tick<36;tick++){
      const out=agent.step({tick,autoTransfer,...(tick?{}:{capture:'a'})});
      expect(out.ok).toBe(true);
      if(out.state.contact?.id==='b')switched=true;
    }
    expect(switched).toBe(autoTransfer);
  }
});
it('composes initial orientation with world spin, including the offset contact velocity',async()=>{
  const q=new Quaternion().setFromAxisAngle(new Vector3(0,0,1),Math.PI/2);
  const w=await createRigidWorld([deck('a',0,{origin:v(),orientation:{x:q.x,y:q.y,z:q.z,w:q.w},angular:v(0,2)})]);
  const c=w.contact('a',v(4,0,2),0)!;
  expect(c.distance).toBeCloseTo(3.5);
  expect(c.velocity.x).toBeCloseTo(4);
  expect(c.velocity.z).toBeCloseTo(-1);
});

it('keeps a rising support when a linear coast would intersect it',async()=>{
  const world=await createRigidWorld([deck('lift',-200,{geometry:new BoxGeometry(28,2,520),
    origin:v(0,-1,-200),linear:v(0,2),acceleration:v(0,.3)})]);
  const rt=createRealtimeRuntime(world,{position:v(0,8,42),velocity:v(0,0,-48)});
  for(let tick=0;tick<600;tick++){
    const out=rt.step(tick?{tick}:{tick,capture:'lift'});
    expect(out.state.contact?.id).toBe('lift');
    expect(out.reason).toBe('ACCEPTED');
  }
  expect(rt.observe().state.phase).toBe('GLIDING');
});
it('refuses ambiguous successors and honors deliberate release at an intersection',async()=>{
  const world=await createRigidWorld([deck('a',90),deck('b',-110),deck('c',-110)]);
  for(const release of [false,true]){
    const rt=createRealtimeRuntime(world,spawn);
    for(let tick=0;tick<50;tick++){
      const out=rt.step({tick,autoTransfer:true,release:release&&tick===4,...(!tick?{capture:'a'}:{})});
      expect(out.events).not.toContain('TRANSFERRED');
      if(release&&tick>=4)expect(out.state.contact).toBeNull();
    }
  }
});
it('rejects invalid inputs even while resources are missing and sweeps the entire gap',async()=>{
  const world=await createRigidWorld([deck('thin',0,{geometry:new BoxGeometry(.01,14,14),origin:v(-6,6),linear:v(1440)})]);
  const rt=createRealtimeRuntime(world,spawn);
  expect(()=>rt.step({tick:0,acceleration:v(NaN)},false)).toThrow();
  rt.step({tick:0},false);
  expect(rt.step({tick:1})).toMatchObject({ok:false,reason:'INFEASIBLE',committed:0});
});
it('checks nonzero initial rotations and keeps all conservative margins on a fast thin sweep',async()=>{
  await expect(createRigidWorld([deck('a',0,{orientation:{...v(),w:2}})])).rejects.toThrow(/ROTATION/);
  const world=await createRigidWorld([deck('a',0,{geometry:new BoxGeometry(.001,10,10),origin:v()})]);
  for(const radius of [.05,.8,3.2,5]){
    const risk=world.sweep(v(-7),v(7),radius,0,1/120);
    expect(risk?.estimate).toBeCloseTo((7-radius-.0005)/14/120,6);
    expect(world.sweep(v(),v(),radius,0,1/120)).toBeTruthy();
  }
});
it('certifies an exact 120-tick coverage gap even when seconds round apart',async()=>{
  const world=await createRigidWorld([]);
  const rt=createRealtimeRuntime(world,spawn,{},128);
  for(let tick=128;tick<248;tick++)rt.step({tick},false);
  expect(rt.step({tick:248})).toMatchObject({ok:true,worldTick:249,committed:1,events:['RESUMED']});
  expect(()=>world.sweep(v(),v(),3,128/120,249/120)).toThrow(/INVALID_SWEEP/);
});
it('validates input before a coverage-gap refusal and requires a reset after expiry',async()=>{
  const rt=createRealtimeRuntime(await createRigidWorld([]),spawn);
  for(let tick=0;tick<121;tick++)rt.step({tick},false);
  expect(()=>rt.step({tick:121,acceleration:v(NaN)})).toThrow();
  expect(rt.observe().worldTick).toBe(121);
  expect(rt.step({tick:121})).toMatchObject({reason:'RESET_REQUIRED',worldTick:122,committed:0});
  expect(rt.step({tick:122})).toMatchObject({reason:'RESET_REQUIRED',worldTick:123,committed:0});
});
it('detaches restored applied acceleration from the caller-owned command',async()=>{
  const rt=createRealtimeRuntime(await createRigidWorld([]),spawn);
  rt.step({tick:0,acceleration:v(1)});
  const log=rt.exportReplay();
  rt.restore(log);
  log.log[0].input.acceleration!.x=2;
  expect(rt.exportReplay().log[0].outcome.applied?.acceleration).toEqual(v(1));
  expect(rt.restore(rt.exportReplay())).toEqual(rt.observe());
});
it('checks slope at the executed contact on a rotating transfer target',async()=>{
  const world=await createRigidWorld([deck('a',0,{endTick:2}),deck('b',0,{angular:v(0,0,2)})]);
  const rt=createRealtimeRuntime(world,{position:v(0,6),velocity:v(0,0,-68)},{maxSlope:.02,predictionDistance:1});
  expect(rt.step({tick:0,capture:'a'}).state.contact?.id).toBe('a');
  const next=rt.step({tick:1,autoTransfer:true});
  expect(next.events).not.toContain('TRANSFERRED');
  expect(next.state.contact).toBeNull();
});
