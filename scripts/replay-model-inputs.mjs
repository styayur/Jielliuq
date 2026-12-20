// Exercise the archived actions with the current engine. No model call is made.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { BoxGeometry } from 'three';
import { createRuntime, VERSION } from 'jielliuq';
import { createStaticWorld } from 'jielliuq/three';
import { verifyReplay } from '../examples/agent-test/pilot.mjs';

const bytes = await readFile('acceptance/v030/model.json');
const original = JSON.parse(bytes);
const geometry = new BoxGeometry(650,650,.12).translate(0,0,-.06);
const world = await createStaticWorld([{id:'wall',geometry}]);
const sim = createRuntime({world, initial:original.replay.initial});
assert.equal(sim.runReplay(original.replay).ok,false);
let attached = false;
const decisions = [];
for (const {command} of original.replay.commands) {
  const observation = sim.observeAgent();
  const receipt = sim.step(command);
  assert.ok(receipt.ok && !receipt.blocked && receipt.executed === command.ticks);
  decisions.push({observation,receipt});
  attached ||= sim.observe().phase === 'GLIDING';
}
const final = sim.observe();
assert.ok(attached && final.phase === 'FLIGHT' && final.tick === original.final.tick);
const result = {version:VERSION, course:'wall', model:original.model, completed:true,
  inputOrigin:{version:original.version, sha256:createHash('sha256').update(bytes).digest('hex'),
    inference:false}, decisions, replay:sim.exportReplay(), final};
result.verification = await verifyReplay(result);
await writeFile('release/model.json',JSON.stringify(result)+'\n');
