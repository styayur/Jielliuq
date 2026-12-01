import assert from 'node:assert/strict';
import {createRuntime,NEUTRAL_INPUT,VERSION} from 'jielliuq';
import {createStaticWorld} from 'jielliuq/three';
import {BoxGeometry} from 'three';
const world=await createStaticWorld([{id:'ramp',geometry:new BoxGeometry(120,2,240).rotateX(.08)}]);
const sim=createRuntime({world,initial:{episodeId:'ramp',seed:12,spawn:{position:{x:0,y:7,z:0},yaw:0}}});
const result=sim.step({episodeId:'ramp',worldEpoch:1,expectedTick:0,commandId:'start',schemaVersion:'0.1',ticks:96,input:{...NEUTRAL_INPUT,surface:'capture'}});
assert.equal(result.executed,96);assert.equal(sim.observe().phase,'GLIDING');assert.ok(sim.runReplay(sim.exportReplay()).ok);
console.log(VERSION,sim.observe().phase,result.tick);
