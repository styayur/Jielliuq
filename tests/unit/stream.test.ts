import { it,expect } from 'vitest';
import { advanceStreamMotion, STREAM_MOTION, createFlightState, freeGlide, NEUTRAL_INPUT } from '../../src/index';

it('does not consume inputs across missing coverage or treat an impact as a coverage stall',()=>{
  const flight=createFlightState({position:{x:1e8,y:6,z:-1e8},speed:116,yaw:0});
  const before=structuredClone(flight);
  const run=(missing:number,clear:boolean,radius=3.2)=>{
    let probes=0;
    return advanceStreamMotion(flight,freeGlide(),NEUTRAL_INPUT,{
      bodyRadius:radius,worldUp:{x:0,y:1,z:0},world:{
        queryNearest:()=>null,queryGlide:()=>null,queryGlideAhead:()=>null,
        isGlideVolumeCovered:(_,r)=>{if(!probes)expect(r).toBe(STREAM_MOTION.captureReach);return ++probes!==missing;},
        glideChordClear:()=>clear,
      },
    });
  };
  expect(run(1,true)).toEqual({status:'uncovered'});
  expect(run(2,true)).toEqual({status:'uncovered'});
  expect(run(0,false)).toMatchObject({status:'ready',clear:false});
  expect(run(0,true)).toMatchObject({status:'ready',clear:true});
  expect(()=>run(0,true,2)).toThrow('UNSUPPORTED_STREAM_HOST');
  expect(structuredClone(flight)).toEqual(before);
});
