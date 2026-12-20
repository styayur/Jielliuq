import assert from 'node:assert/strict';
import { BoxGeometry } from 'three';
import { createRigidRuntime, createRigidWorld, VERSION, SOURCE } from 'jielliuq';

const vec = (x,y,z) => ({x,y,z});
export async function crossing(gateX) {
  const carrier = {id:'carrier',revision:1,geometry:new BoxGeometry(26,1,200),
    origin:vec(0,-0.5,-40),linear:vec(8,0,0)};
  const crossing = {id:'crossing',revision:1,geometry:new BoxGeometry(10,22,12),
    origin:vec(gateX ?? 0,6,-52),linear:vec(32,0,0),obstacle:true};
  return createRigidWorld(gateX === undefined ? [carrier] : [carrier,crossing]);
}
export const spawn = {position:vec(0,6,0),velocity:vec(8,0,-68)};
const input = tick => tick === 0 ? {tick,capture:'carrier'} : {tick};
const neutral = Array.from({length:192},(_,tick)=>input(tick));

export async function runAgent() {
  const world = await crossing(-18);
  // A fixed policy uses an independent dry run. Only one runtime owns committed time.
  const probe = createRigidRuntime(world,spawn);
  const predicted = probe.batch(neutral).at(-1);
  assert.equal(predicted.ok,false);
  assert.equal(predicted.hazard.id,'crossing');
  const agent = createRigidRuntime(world,spawn);
  const receipts = [];
  for (const cmd of neutral) {
    const {tick} = agent.observe();
    const lift = !predicted.ok && tick >= 12 && tick < 76;
    const action = lift ? {tick,release:tick===12,acceleration:vec(0,130,0)} : cmd;
    const preview = agent.preview(action);
    assert.equal(preview.ok,true);
    const response = agent.step(action);
    assert.deepEqual(response,preview);
    receipts.push(response);
  }
  assert.equal(receipts[0].state.phase,'GLIDING');
  assert.ok(receipts[12].events.includes('RELEASED'));
  const replay = JSON.parse(JSON.stringify(agent.exportReplay()));
  const repeated = createRigidRuntime(world,spawn);
  assert.deepEqual(repeated.restore(replay),agent.observe());
  return {version:VERSION,source:SOURCE,policy:'scripted lift after forecast',neutralBlocked:predicted,
    result:agent.observe(),exactReplay:true};
}
console.log(JSON.stringify(await runAgent()));
