import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createStaticWorld,sceneColliders} from 'jielliuq/three';
import {createRuntime,NEUTRAL_INPUT} from 'jielliuq';
const bytes=await readFile('examples/lab/public/worlds/glide-gallery.glb');
const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
const world=await createStaticWorld(sceneColliders(scene,['glide-gallery']));
const initial={episodeId:'gallery-early-release',seed:11,spawn:{position:{x:0,y:8.599486291408539,z:112},yaw:0,speed:66}};
const sim=createRuntime({world,initial});
function batch(surface,ticks){
  const {tick,episodeId,worldEpoch}=sim.observe();
  const result=sim.step({schemaVersion:'0.1',episodeId,expectedTick:tick,worldEpoch,commandId:'at-'+tick,
    ticks,input:{...NEUTRAL_INPUT,surface}});
  assert.ok(result.ok);return result;
}
batch('capture',120);batch('none',36);
const result=batch('release',120);
assert.equal(result.blocked,undefined);
const runout=batch('none',120);
assert.equal(runout.blocked,undefined);
assert.equal(sim.observe().phase,'FLIGHT');
const handoff=runout.events.find(event=>event.phase==='FLIGHT')??result.events.find(event=>event.phase==='FLIGHT');
assert.ok(handoff);
const replay=sim.exportReplay();
assert.equal(sim.runReplay(replay).ok,true);
console.log(JSON.stringify({requestedAt:156,handoff:handoff.tick,finalTick:sim.observe().tick,blocked:false}));
