import {expect,it} from 'vitest'
import {createMotionDriver,predictivePolicy,type MotionGeometry} from '../../src/index.js'
const p=(x=0)=>({x,y:0,z:0})
const spawn={position:p(),velocity:p(12)}
const config={radius:.5,maxAcceleration:5,ticks:4}
const input={target:p(20),candidates:[p(),p(1)]}
it('replays double precision decisions atomically and rejects stale ticks or epochs',()=>{
  const geometry={revision:'A',distance:()=>12,sweep:()=> 'CLEAR' as const}
  const pilot=createMotionDriver(geometry,spawn,config)
  for(let i=0;i<200;i++)pilot.step(i,input)
  const record=JSON.parse(JSON.stringify(pilot.exportReplay()))
  const fresh=createMotionDriver(geometry,spawn,config)
  expect(fresh.restore(record)).toEqual(pilot.observe())
  record.entries[10].state.position.x+=1e-13
  expect(()=>fresh.restore(record)).toThrow('DIVERGED')
  expect(fresh.observe()).toEqual(pilot.observe())
  expect(()=>fresh.step(199,input)).toThrow('STALE_TICK')
  geometry.revision='B'
  expect(()=>fresh.step(200,input)).toThrow('STALE_GEOMETRY')
})
it('independently checks custom solver output with the true sweep',()=>{
  const geometry:MotionGeometry={revision:'A',distance:()=>12,sweep:(_,b)=>b.x>1?'HIT':'CLEAR'}
  const pilot=createMotionDriver(geometry,spawn,config,{...predictivePolicy(geometry),
    id:'unsafe-test',integrate:()=>({...spawn,position:p(10)})})
  expect(pilot.step(0,input)).toMatchObject({reason:'HIT',tick:0})
  expect(pilot.observe()).toEqual({tick:0,...spawn})
})
