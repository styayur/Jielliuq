import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { createRigidWorld, createRigidRuntime, VERSION, HZ, SOURCE } from 'jielliuq';
import { createStaticWorld } from 'jielliuq/three';
import { crossing, spawn } from './demo.mjs';

const v = (x=0,y=0,z=0) => ({x,y,z});
const center = v(0,6,0);
const deck = (options={}) => ({id:'deck',revision:1,geometry:new BoxGeometry(60,1,180),
  origin:v(0,-0.5,0),...options});
const t = 1/HZ;
const report = {version:VERSION,source:SOURCE,tests:[],fixtures:[]};
async function test(label,action) {
  await action();
  report.tests.push(label);
  console.log('PASS',label);
}
assert.equal(VERSION,'0.7.0-alpha.1');
assert.equal(HZ,120);
assert.equal(typeof createStaticWorld,'function');
for (const gate of [undefined,0,-18]) {
  await test('carrier, gate '+gate,async()=>{
    const world = await crossing(gate);
    const pilot = createRigidRuntime(world,spawn);
    let min = 6.01;
    const rows = [];
    for (let tick=0; tick<192; tick++) {
      const previous = pilot.observe();
      const cmd = tick===0 ? {tick,capture:'carrier'} : {tick};
      const next = pilot.step(cmd);
      if (!next.ok) {
        assert.deepEqual(pilot.observe(),previous);
        assert.equal(next.hazard.id,'crossing');
        assert.equal(gate,-18);
        assert.ok(next.hazard.start <= (46-3.2)/68 && next.hazard.end >= (46-3.2)/68);
        rows.push(next); break;
      }
      assert.equal(next.state.phase,'GLIDING');
      assert.ok(Math.abs(next.state.position.x-8*(tick+1)/120)<1e-8);
      assert.ok(Math.abs(next.state.position.z+68*(tick+1)/120)<1e-8);
      let lo=0, hi=min;
      for (let j=0;j<14;j++) {
        const r=(lo+hi)/2;
        if (world.sweep(previous.position,next.state.position,r,tick/120,(tick+1)/120)) hi=r;
        else lo=r;
      }
      min=Math.min(min,lo);
      rows.push(next);
    }
    if (gate === -18) assert.equal(rows.at(-1).ok,false);
    else {assert.equal(pilot.observe().tick,192);assert.ok(min>5.5)}
    report.fixtures.push({gate:gate??'carrier',minCommittedCenterBound:min,final:pilot.observe(),last:rows.at(-1)});
    assert.deepEqual(createRigidRuntime(world,spawn).restore(pilot.exportReplay()),pilot.observe());
  });
}

await test('thin fast panel crosses a stationary body between two clear endpoints',async()=>{
  const world=await createRigidWorld([deck({origin:v(-6,0,0),geometry:new BoxGeometry(0.001,8,8),
    linear:v(1440),obstacle:true})]);
  assert.equal(world.contact('deck',v(),0),null);
  const stopped=createRigidRuntime(world,{position:v(),velocity:v()},{radius:0.25});
  const proposed=stopped.preview({tick:0});
  assert.equal(proposed.ok,false);
  assert.deepEqual(stopped.step({tick:0}),proposed);
  assert.equal(stopped.observe().tick,0);
  assert.ok(!world.sweep(v(0,9),v(0,9),0.25,0,t));
});

await test('rotating arm sweeps the interior and reports actual contact velocity',async()=>{
  const arm = new BoxGeometry(10,0.2,0.3).translate(5,0,0);
  const world=await createRigidWorld([deck({geometry:arm,origin:v(),angular:v(0,0,Math.PI)})]);
  const hit=world.contact('deck',v(7,1),0);
  assert.ok(Math.abs(hit.velocity.y-7*Math.PI)<1e-5);
  assert.ok(Math.abs(hit.velocity.x+0.1*Math.PI)<1e-5);
  const probe=v(0,7);
  for (const s of [0,1]) {
    const distance=world.contact('deck',probe,s).distance;
    assert.ok(Math.abs(distance-(7-0.1)) < 1e-7 && distance>0.3);
  }
  const risk=world.sweep(probe,probe,0.3,0,1);
  assert.ok(risk && risk.start < 0.5 && risk.end > 0.4);
  assert.equal(world.sweep(v(0,12),v(0,12),0.3,0,1),null);
  const bounds=world.bounds('deck',0,1);
  assert.ok(bounds.max.y>=10 && bounds.min.x<=-10);
});
await test('accelerating pivot leaves its endpoint chord and comes back',async()=>{
  const world=await createRigidWorld([deck({geometry:new BoxGeometry(1,1,1),origin:v(-5),
    linear:v(20),acceleration:v(-40)})]);
  assert.ok(world.sweep(v(),v(),0.2,0,1));
  assert.equal(world.pose('deck',0.5).linear.x,0);
  assert.ok(world.bounds('deck',0,1).max.x>=0.5);
});

await test('combined translation, acceleration and rotating contact followed by release',async()=>{
  const world=await createRigidWorld([deck({angular:v(0,0.5,0),linear:v(0,2),acceleration:v(0,1)})]);
  const pilot=createRigidRuntime(world,{position:v(8,6),velocity:v(0,2,-4)});
  for (let tick=0;tick<120;tick++) {
    const out=pilot.step(tick?{tick}:{tick,capture:'deck'});
    assert.ok(out.ok);
    assert.equal(out.state.phase,'GLIDING');
    const c=out.state.contact;
    assert.ok(Math.abs(c.local.x-8)<0.05 && Math.abs(c.local.z)<0.05);
    assert.ok(Math.abs(c.distance-6)<0.05);
    assert.ok(Math.abs(c.velocity.y-2-(tick+1)*t)<1e-6);
  }
  const last=pilot.observe();
  const out=pilot.step({tick:120,release:true});
  assert.deepEqual(out.state.velocity,last.velocity);
  assert.equal(out.state.phase,'FLIGHT');
});
await test('explicit static to dynamic and back across adjacent patches',async()=>{
  const a=deck({id:'west',origin:v(-30,-0.5,0)});
  const b=deck({id:'east',origin:v(30,-0.5,0),linear:v(0,0,-1)});
  const world=await createRigidWorld([a,b]);
  const pilot=createRigidRuntime(world,{position:v(0,6),velocity:v(0,0,-8)});
  for (const [tick,capture] of ['west','east','west'].entries()){
    const out=pilot.step({tick,capture});
    assert.equal(out.state.contact.id,capture);
    assert.ok(out.events.includes(tick?'TRANSFERRED':'CAPTURED'));
  }
});
await test('retirement, revision reuse and one tick of recovery',async()=>{
  for (const replacements of [[],[deck({revision:2,firstTick:2})]]) {
    const world=await createRigidWorld([deck({endTick:2}),...replacements]);
    const pilot=createRigidRuntime(world,{position:center,velocity:v()});
    assert.equal(pilot.step({tick:0,capture:'deck'}).state.contact.revision,1);
    assert.equal(pilot.step({tick:1}).state.phase,'RECOVERY');
    assert.equal(pilot.step({tick:2}).state.phase,'FLIGHT');
    if (replacements.length) assert.equal(pilot.step({tick:3,capture:'deck'}).state.contact.revision,2);
  }
});
await test('incoming geometry blocks its activation boundary',async()=>{
  const world=await createRigidWorld([deck({origin:center,firstTick:1})]);
  assert.ok(world.sweep(center,center,3.2,0,t));
});
await test('bounded sphere profiles on a moving support',async()=>{
  const world=await createRigidWorld([deck({linear:v(0,1,0)})]);
  for (const [radius,clearance] of [[0.25,1],[2,4],[3.2,6],[6,12]]) {
    const pilot=createRigidRuntime(world,{position:v(0,clearance+1),velocity:v(0,1,0)},{radius,clearance});
    const batch=pilot.batch(Array.from({length:120},(_,tick)=>tick?{tick}:{tick,capture:'deck'}));
    assert.equal(batch[0].state.phase,'CAPTURING');
    assert.equal(batch.at(-1).state.phase,'GLIDING');
    assert.ok(Math.abs(pilot.observe().position.y-clearance-1)<0.02);
  }
});
await test('world immutability, epoch, input validation, trace editing and atomic restore',async()=>{
  const specs=[deck()];
  const world=await createRigidWorld(specs);
  const pilot=createRigidRuntime(world,spawn);
  const before=pilot.observe();
  for (const cmd of [{tick:1},{tick:0,capture:'x',release:true},{tick:0,acceleration:v(NaN)},{tick:0,unknown:0}])
    assert.throws(()=>pilot.step(cmd));
  assert.deepEqual(pilot.observe(),before);
  assert.throws(()=>createRigidRuntime(world,spawn,{radius:7}));
  assert.throws(()=>world.sweep(v(),v(),0,0,1));
  await assert.rejects(createRigidWorld([deck(),deck()]));
  await assert.rejects(createRigidWorld([deck({geometry:new BufferGeometry()
    .setAttribute('position',new Float32BufferAttribute(new Array(9).fill(0),3))})]));
  const agent=createRigidRuntime(await createRigidWorld(specs,2),spawn);
  const other=createRigidRuntime(await createRigidWorld([deck({linear:v(1)})]),spawn);
  specs[0].geometry.translate(100,0,0);
  specs[0].origin.y=200;
  const rc=pilot.step({tick:0,capture:'deck'});
  assert.equal(rc.state.phase,'GLIDING');
  rc.state.contact.normal.x=4;
  assert.equal(pilot.observe().contact.normal.x,0);
  const record=pilot.exportReplay();
  assert.throws(()=>agent.restore(record),/IDENTITY/);
  assert.throws(()=>other.restore(record),/IDENTITY/);
  record.log[0].outcome.state.position.z++;
  const state=pilot.observe();
  assert.throws(()=>pilot.restore(record),/DIVERGED/);
  assert.deepEqual(pilot.observe(),state);
});
writeFileSync('result.json',JSON.stringify(report,null,2)+'\n');
