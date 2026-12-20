import assert from 'node:assert/strict';
import {experiment,labels} from '../examples/lab/experiments.js';
import {readFileSync} from 'node:fs';
const profile={speed:48,radius:3.2,clearance:6,maxAcceleration:160,predictionDistance:70};
for(let i=0;i<12;i++){
 const s=await experiment(i,profile,i===9?Uint8Array.from(readFileSync('acceptance/confluence/issue96.glb')).buffer:undefined);
 let count=0,avoided=0;
 const supports=new Set();
 for(let j=0;j<(i===8?1800:i===11?192:600);j++){
   const out=s.step(s.command(false,{x:0,y:0,z:0}));
   if(!out.ok)break;
   if(out.risk)avoided++;
   if(out.state.contact){supports.add(out.state.contact.id);count++}
 }
 console.log(i,labels[i][0],s.snapshot().tick,s.snapshot().phase,count,avoided,[...supports]);
 assert.equal(s.snapshot().tick,i===8?1800:i===11?192:600);
 if([1,2,3,4,8,10].includes(i))assert.equal(s.snapshot().phase,'GLIDING');
 if([5,6].includes(i))assert.ok(supports.size>=4);
 if([7,11].includes(i))assert.ok(avoided&&s.snapshot().position.z < -65);
 s.dispose();
}
