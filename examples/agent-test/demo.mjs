import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { BoxGeometry } from 'three';
import { createRuntime, NEUTRAL_INPUT } from 'jielliuq';
import { createStaticWorld } from 'jielliuq/three';

const world=await createStaticWorld([{id:'wall',geometry:new BoxGeometry(650,650,0.12).translate(0,0,-0.06)}]);
const initial={episodeId:'wall',seed:11,spawn:{position:{x:0,y:0,z:42},speed:84,yaw:0}};
const sim=createRuntime({world,initial});
let seq=0;
function act(surface,ticks){
  const {tick,episodeId,worldEpoch}=sim.observe();
  const result=sim.step({schemaVersion:'0.1',commandId:String(++seq),episodeId,worldEpoch,
    expectedTick:tick,ticks,input:{...NEUTRAL_INPUT,surface}});
  assert.ok(result.ok);return result;
}
sim.reset({...initial,episodeId:'miss',spawn:{...initial.spawn,position:{x:1000,y:0,z:42}}});
act('capture',120);
assert.equal(act('none',120).events.at(-1).code,'NO_SURFACE');
console.log('Scripted policy observed NO_SURFACE and retries the wall approach.');
sim.reset(initial);
act('capture',120);
assert.equal(sim.observe().phase,'GLIDING');
const snap=sim.captureSnapshot();
act('release',120);
assert.equal(sim.observe().phase,'FLIGHT');
const finish=sim.observe();
const record=sim.exportReplay();
assert.ok(sim.restoreSnapshot(snap).ok);
act('release',120);
assert.deepEqual(sim.observe(),finish);
assert.ok(sim.runReplay(record).ok);
assert.deepEqual(sim.observe(), finish);
if (process.argv[2] === '--record') {
  await writeFile(process.argv[3], JSON.stringify({ version:finish.version, course:'wall',
    policy:'scripted', completed:true, replay:record, final:finish })+'\n', { flag:'wx' });
}
console.log(JSON.stringify({engine:finish.version,tick:finish.tick,phase:finish.phase,replayed:true}));
