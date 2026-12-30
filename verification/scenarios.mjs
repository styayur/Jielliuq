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

const fetchResource=globalThis.fetch;
try {
  globalThis.fetch=async url=>{
    assert.equal(url,'./migration.json');
    return new Response(readFileSync('examples/lab/public/migration.json'));
  };
  const deck=await experiment(12,profile);
  assert.equal(deck.limit,7080);
  for(let tick=0;tick<deck.limit;tick++) assert.ok(deck.step(deck.command(false,{})).ok);
  assert.throws(()=>deck.step(deck.command(false,{})),/EPISODE_LIMIT/);
  assert.equal(deck.snapshot().tick,7080);
  deck.dispose();
  console.log('Migration Deck stopped with 120 ticks in reserve');
} finally { globalThis.fetch=fetchResource; }

// Both policies traverse the same contact strips and use the same 120 Hz world sweep.
for(const fixed of [false,true]){
  const session=await experiment(13,profile);
  try{
    let peak=0, excess=0, last;
    const phases=new Set();
    for(let tick=0;tick<session.limit;tick++){
      last=session.step(session.command(fixed));
      assert.equal(last.ok,true);
      const {phase,load,contact}=last.state;
      phases.add(phase);
      if(phase==='GLIDING'){
        assert.equal(contact.id,'Geodesia');
        peak=Math.max(peak,load);
        excess+=Number(load>session.limits.maxNormalAcceleration+1e-8);
      }
      if(last.done)break;
    }
    assert(last.done);
    assert.equal(last.state.contact.id,'Geodesia');
    assert.deepEqual([...phases],['CAPTURE','GLIDING','RELEASE','REACQUIRE']);
    assert(fixed ? excess>0 : excess===0);
    console.log('Geodesia',JSON.stringify({fixed,ticks:last.state.tick,peak,excess}));
  }finally{session.dispose()}
}
