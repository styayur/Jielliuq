import {BoxGeometry} from 'three';
import {createRigidWorld,createRealtimeRuntime} from 'jielliuq';
import assert from 'node:assert/strict';
const v=(x=0,y=0,z=0)=>({x,y,z});
const world=await createRigidWorld([
  {id:'deck',revision:1,geometry:new BoxGeometry(26,1,200),origin:v(0,-.5,-40),linear:v(8)},
  {id:'gate',revision:1,geometry:new BoxGeometry(10,22,12),origin:v(-18,6,-52),linear:v(32),obstacle:true}
]);
const spawn={position:v(0,6),velocity:v(8,0,-68)};
const pilot=createRealtimeRuntime(world,spawn);
let risks=0;
for(let tick=0;tick<192;tick++){
  const input=tick?{tick}:{tick,capture:'deck'};
  const predicted=pilot.preview(input);
  assert.ok(predicted.ok);
  if(predicted.risk)risks++;
  const prev=pilot.observe().state;
  const result=pilot.step(input);
  assert.deepEqual(predicted,result);
  assert.equal(world.sweep(prev.position,result.state.position,3.2,tick/120,(tick+1)/120),null);
}
assert.ok(risks>0&&pilot.observe().state.position.z < -65);
const replay=JSON.parse(JSON.stringify(pilot.exportReplay()));
assert.deepEqual(createRealtimeRuntime(world,spawn).restore(replay),pilot.observe());
console.log({policy:'scripted capture with local planning',risks,end:pilot.observe()});
