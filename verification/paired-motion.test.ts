// Copy to the frozen Skimmer checkout's tests/unit/ after installing the release package.
import {expect,it} from 'vitest';
import { BoxGeometry,Vector3 } from 'three';
import {writeFileSync} from 'node:fs';
import {cpus} from 'node:os';
import {advanceMotion,VERSION,SOURCE} from 'jielliuq';
import {createFlightState,stepFlight,FLIGHT,NEUTRAL_INPUT} from '../../src/flight/flightModel';
import {DEFAULT_CONTROLS} from '../../src/flight/controlSettings';
import {freeGlide,toggleGlide,stepGlide,needsGlideContact,glideRange} from '../../src/flight/surfaceGlide';
import {ChunkedWorldAdapter} from '../../src/world/chunkedWorldAdapter';
import {UnifiedSurfaceQuery} from '../../src/world/unifiedSurfaceQuery';

it('compares the paired fixed motion paths on the same finite wall',()=>{
  const geometry=new BoxGeometry(650,650,.12).translate(0,0,-.06);
  geometry.computeBoundingBox();
  const solids=new ChunkedWorldAdapter([{id:'wall',chunkX:0,chunkZ:0,geometry,origin:new Vector3(),bounds:geometry.boundingBox!}]);
  const world=Object.assign(new UnifiedSurfaceQuery(solids),{isGlideVolumeCovered:()=>true});
  const ctx={world,settings:DEFAULT_CONTROLS,worldUp:new Vector3(0,1,0),bodyRadius:3.2};
  const dt=FLIGHT.fixedDt,input=NEUTRAL_INPUT;
  function trial(usePackage:boolean,verify=false){
    const times:number[]=[],states:unknown[]=[];
    for(let route=0;route<12;route++){
      let flight=createFlightState({position:{x:0,y:0,z:42},yaw:.03*(route%3),speed:84});
      let glide=toggleGlide(freeGlide());
      for(let t=0;t<240;t++){
        if(t===180)glide=toggleGlide(glide);
        const start=process.hrtime.bigint();
        let result;
        if(usePackage)result=advanceMotion(flight,glide,input,ctx).candidate;
        else {
          const free=stepFlight(flight,input,dt,ctx.settings);
          const hit=!glide.trajectory && needsGlideContact(glide)?world.queryGlide(flight.position,glideRange):null;
          result=stepGlide(glide,flight,free,hit,dt,{...ctx,input});
        }
        times.push(Number(process.hrtime.bigint()-start)/1000);
        glide=result.state;flight=result.flight;
        if(verify)states.push([glide.phase,flight]);
      }
    }
    times.sort((a,b)=>a-b);
    return {p95:times[Math.ceil(.95*times.length)-1],states};
  }
  expect(trial(true,true).states).toEqual(trial(false,true).states);
  for(let i=0;i<4;i++){trial(false);trial(true);}
  const stock:number[]=[],candidate:number[]=[];
  for(let i=0;i<15;i++){
    if(i%2){candidate.push(trial(true).p95);stock.push(trial(false).p95);}
    else {stock.push(trial(false).p95);candidate.push(trial(true).p95);}
  }
  const median=(a:number[])=>a.slice().sort((a,b)=>a-b)[7];
  const regression=100*(median(candidate)/median(stock)-1);
  writeFileSync(process.env.JIELLIUQ_BENCH_OUT!,JSON.stringify({version:VERSION,source:SOURCE,cpu:cpus()[0].model,
    node:process.version,platform:process.platform,triangles:12,units:'microseconds per motion step including spatial queries',
    scope:'advanceMotion in game fixed step; excludes renderer, Agent recording, world build and shields',
    warmupPairs:4,stepsPerTrial:2880,pairedTrials:15,baselineP95:stock,packageP95:candidate,
    baselineMedian:median(stock),packageMedian:median(candidate),regressionPercent:regression,thresholdPercent:10},null,2)+'\n');
  expect(regression).toBeLessThanOrEqual(10);
},120000);
