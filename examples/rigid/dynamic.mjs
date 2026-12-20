import {BoxGeometry} from 'three';
import {createRigidRuntime,createRigidWorld} from 'jielliuq';
import assert from 'node:assert/strict';
const world=await createRigidWorld([{id:'lift',revision:1,geometry:new BoxGeometry(40,1,200),
  origin:{x:0,y:-.5,z:0},linear:{x:0,y:2,z:0}}]);
const pilot=createRigidRuntime(world,{position:{x:0,y:6,z:0},velocity:{x:0,y:2,z:-34}});
pilot.batch(Array.from({length:120},(_,tick)=>tick?{tick}:{tick,capture:'lift'}));
const result=pilot.observe();
assert.equal(result.phase,'GLIDING');
assert.ok(Math.abs(result.position.y-8)<.001);
console.log(result);
