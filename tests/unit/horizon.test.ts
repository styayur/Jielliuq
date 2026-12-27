import { expect, it } from 'vitest'
import { BoxGeometry } from 'three'
import { createDistancePredictor,createRigidWorld,createHorizonController,rigidGeometry } from '../../src/index.js'

const p=(x=0,y=0,z=0)=>({x,y,z})
const request={tick:0,ticks:60,position:p(),velocity:p(0,0,-48),target:p(0,0,-24),
  radius:.5,maxAcceleration:100,candidates:[p(),p(80),p(-80)]}

it('checks actual swept triangles even when all prediction samples miss a thin wall',async()=>{
  const world=await createRigidWorld([{id:'wall',revision:1,origin:p(0,0,-12.2),
    geometry:new BoxGeometry(1,6,.01),linear:p(1),obstacle:true}])
  const source=rigidGeometry(world,()=>true)
  const plan=createHorizonController({...source,distance:(_,r)=>r})
  const result=plan(request)
  expect(result.reason).toBe('CLEAR')
  expect(result.acceleration?.x).toBe(80)
  expect(result.sweeps).toBeGreaterThan(60)
  expect(plan(request)).toEqual(result)
  expect(plan({...request,candidates:[p()]}).reason).toBe('HIT')
  expect(createHorizonController(rigidGeometry(world,()=>false))(request).reason).toBe('UNKNOWN')
})

it('never certifies unknown intervals or mixes geometry revisions and times',()=>{
  let reads=0
  const source={revision:'a',distance:()=>++reads,sweep:()=> 'CLEAR' as const}
  const field=createDistancePredictor(source,2,12,2)
  expect(field.probe(p(.25),0)).toEqual({lower:.75,upper:1.25,sign:'UNKNOWN'})
  field.probe(p(.5),0)
  expect(reads).toBe(1)
  field.probe(p(.5),1)
  expect(reads).toBe(2)
  source.revision='b'
  field.probe(p(.5),1)
  expect(field.stats().cells).toBe(1)
  const changing={...source,sweep:()=>{changing.revision+='+';return 'CLEAR' as const}}
  expect(createHorizonController(changing)(request).reason).toBe('UNKNOWN')
  expect(()=>createHorizonController(source)({...request,ticks:121})).toThrow()
})
