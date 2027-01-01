import {test} from 'node:test'
import assert from 'node:assert/strict'
import {loadCourse,openAtlas,respond} from './simulation.js'
import fixture from './highport.json' with {type:'json'}

test('the historical summary cannot assert clearance or supply missing commands',()=>{
  assert.throws(()=>openAtlas({...fixture,generator:'v2w-cosmos/1@0.14.0'}),/identity/)
  const invalid=structuredClone(fixture)
  invalid.archive[0].pilot.speed=Infinity
  assert.throws(()=>openAtlas(invalid),/pilot/)
  const blank=openAtlas({...fixture,archive:[]})
  assert.equal(blank.pilots.length,2)
  assert(blank.pilots.every(p=>p.source==='exercise'&&!p.reported))
})

test('compare the release integrator with held commands and retest a local response',()=>{
  const course=loadCourse(fixture)
  try{
    const {engine,hz,pilots,stamps}=course.metadata
    assert.equal(engine,'0.12.0')
    assert.equal(hz,120)
    assert.equal(stamps.length,21)
    const [incident,quiet,pioneer]=pilots
    const {policy}=incident
    const held=course.checkPilot(policy,'held')
    const original=course.checkPilot(policy,'continuous')
    for(const run of [held,original]){
      assert.equal(run.through,'CLEAR')
      assert.equal(run.tail,'HIT')
      assert.equal(run.status,'HIT')
      assert(run.arrival.tick<run.witness.tick)
      assert(run.witness.center.z< -1140.61&&run.witness.center.z> -1140.65)
      assert.notEqual(run.witness.center.z,incident.reported.impactZ)
      assert.equal(run.passed,1)
    }
    assert.notEqual(held.witness.tick,original.witness.tick)
    assert(original.commands.every(c=>Math.hypot(...Object.values(c.acceleration))<=original.limit+1e-8))
    assert(original.commands.some(c=>c.acceleration.x!==0))
    const corrected=course.checkPilot(respond(policy,original.witness.center.z),'continuous')
    assert.equal(corrected.tail,'CLEAR')
    assert.equal(corrected.through,'CLEAR')
    const unrelated=course.checkPilot(respond(policy,-278),'continuous')
    assert.equal(unrelated.tail,'HIT')
    assert.equal(course.checkPilot(policy,'continuous').witness.tick,original.witness.tick)
    const routes=[quiet,pioneer].map(p=>course.checkPilot(p.policy,'continuous'))
    assert.deepEqual(routes.map(r=>r.passed),[1,3])
    assert(routes.every(r=>r.through==='CLEAR'&&r.tail==='CLEAR'))
  }finally{course.dispose()}
})
