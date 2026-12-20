import {readFileSync} from 'node:fs';
import {readRigidExchange,createRealtimeRuntime,admitsRigidExchange} from 'jielliuq';
import assert from 'node:assert/strict';
const {world,spawn,identity}=await readRigidExchange(readFileSync('migration.json'));
assert.equal(thereIsApproval(),false);
function thereIsApproval(){return admitsRigidExchange(identity,'0'.repeat(64),[])}
const pilot=createRealtimeRuntime(world,spawn);
const log=pilot.batch(Array.from({length:360},(_,tick)=>({tick,autoTransfer:true,...(tick?{}:{capture:'approach-deck'})})));
assert.ok(log.every(row=>row.ok));
assert.ok(log.some(row=>row.risk));
assert.ok(pilot.observe().state.position.z>90);
console.log(identity,pilot.observe());
