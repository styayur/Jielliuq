// Like paired-motion.test.ts, copy into tests/unit of the frozen Skimmer fixture.
// JIELLIUQ_96 points to the unchanged acceptance/confluence directory.
import { it, expect } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Vector3 } from 'three';
import { analyzeWorldScene } from '../../src/world/imports/sceneAnalyzer';
import { defaultWorldImportOptions as options } from '../../src/world/imports/worldManifest';
import { ImportedWorldAdapter } from '../../src/world/imports/importedWorldAdapter';
import { DEFAULT_CONTROLS as settings, shapeInput } from '../../src/flight/controlSettings';
import { toggleGlide, freeGlide, stepGlide, needsGlideContact, glideRange } from '../../src/flight/surfaceGlide';
import { createFlightState, stepFlight, FLIGHT, NEUTRAL_INPUT } from '../../src/flight/flightModel';
import * as kernel from 'jielliuq';

it('replays the two #96 traces through the original importer and the packed kernel',async()=>{
  const file=(name:string)=>join(process.env.JIELLIUQ_96!,name);
  const bytes=readFileSync(file('issue96.glb'));
  const id=createHash('sha256').update(bytes).digest('hex');
  expect(id).toBe('74d0528b124f07781d8883764dbd6ade07edfb98d5a102f3417eb23139fbe075');
  const report=[];
  for(const engine of ['legacy','candidate']) {
    // The archived Confluence trace predates Surface Flow. Preserve the delta
    // and test the 2.300 s deadline separately for both engines.
    const expected=JSON.parse(readFileSync(file('issue96-schedule-2-'+engine+'-samples.json'),'utf8'));
    const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
    const world=new ImportedWorldAdapter({id,options} as ConstructorParameters<typeof ImportedWorldAdapter>[0],analyzeWorldScene(scene,options),[scene]);
    try {
      const ctx={world,settings,bodyRadius:3.2,worldUp:new Vector3(0,1,0)};
      const dt=FLIGHT.fixedDt;
      let flight=createFlightState({position:expected.trace[0].position,yaw:Math.PI,speed:66});
      let glide=freeGlide(),firstFlight=0,maxError=0,mismatches=0;
      const changes=[];
      let covered=0,deadline='';
      for(let i=0;i<399;i++) {
        const input=shapeInput({...NEUTRAL_INPUT,yaw:i<30?-.45:0},settings,true);
        const before=glide.phase;
        if(i===30 || i===276) glide=engine==='legacy'?toggleGlide(glide):
          kernel.requestSurface(glide,i===30?'capture':'release');
        const contact=!glide.trajectory && needsGlideContact(glide)?world.queryGlide(flight.position,glideRange):null;
        const next=engine==='legacy' ? stepGlide(glide,flight,stepFlight(flight,input,dt,settings),contact,dt,{...ctx,input})
          :kernel.advanceMotion(flight,glide,input,ctx).candidate;
        expect(world.glideChordClear(flight.position,next.flight.position,3.2,0,dt)).toBe(true);
        glide=next.state;flight=next.flight;
        if(glide.phase!==before) changes.push([i+1,glide.phase]);
        if(i+1===276) deadline=glide.phase;
        if(!firstFlight && i>=30 && glide.phase==='FLIGHT') firstFlight=i+1;
        const sample=expected.trace.find((s:{tick:number})=>s.tick===i+1);
        if(sample){
          covered++;
          const p=sample.position, q=flight.position;
          maxError=Math.max(maxError,Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z));
          if(sample.phase!==glide.phase) mismatches++;
        }
      }
      report.push({id,engine,source:engine==='legacy'?'frozen-skimmer':kernel.SOURCE,deadlinePassed:firstFlight>0 && firstFlight<=276,covered,firstFlight,deadline,changes,maxError,mismatches});
    } finally {world.dispose();}
  }
  writeFileSync(process.env.JIELLIUQ_96_OUT!,JSON.stringify(report,null,2));
  for (const row of report) {
    expect(row.covered).toBe(52);
    if (row.engine==='legacy') {
      expect(row.maxError).toBeLessThan(.001);
      expect(row.mismatches).toBe(0);
      expect(row.firstFlight).toBe(279);
      expect(row.deadline).toBe('RECOVERY');
    } else {
      // docs/SURFACE-FLOW.md records 2.558333 s with the same 0.6 package.
      expect(row.firstFlight).toBe(307);
      expect(row.deadline).toBe('GLIDING');
    }
    // Regression of the known failure is distinct from release acceptance.
    expect(row.deadlinePassed).toBe(false);
  }
});
