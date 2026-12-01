// Node-only, OpenAI-compatible Chat Completions. No credentials enter the Lab.
import {writeFile} from 'node:fs/promises';
import {BoxGeometry} from 'three';
import {createRuntime,NEUTRAL_INPUT} from 'jielliuq';
import {createStaticWorld} from 'jielliuq/three';

const model=process.env.JIELLIUQ_MODEL;
const endpoint=new URL(process.env.JIELLIUQ_MODEL_URL??'https://api.openai.com/v1/chat/completions');
const key=endpoint.hostname==='api.openai.com'?process.env.OPENAI_API_KEY:process.env.JIELLIUQ_MODEL_KEY;
if(!model || !key) throw Error('Set JIELLIUQ_MODEL and the endpoint-specific API key.');
if(endpoint.protocol!=='https:' && !['localhost','127.0.0.1'].includes(endpoint.hostname))throw Error('HTTPS required');
const world=await createStaticWorld([{id:'wall',geometry:new BoxGeometry(650,650,.12).translate(0,0,-.06)}]);
const sim=createRuntime({world,initial:{episodeId:'model',seed:11,spawn:{position:{x:0,y:0,z:42},yaw:0,speed:84}}});
let attached=false,completed=false;
for(let i=0;i<6 && !completed;i++){
  const {tick,phase,clearance,events,worldEpoch}=sim.observeAgent();
  const response=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
    body:JSON.stringify({model,messages:[{role:'system',content:'Pilot a simulated aircraft. Capture, reach GLIDING, then release to FLIGHT. Return only JSON with surface (capture, none or release) and integer ticks (1..120).'},
      {role:'user',content:JSON.stringify({tick,phase,clearance,events,attached})}]})});
  if(!response.ok)throw Error('Model endpoint HTTP '+response.status);
  const {surface,ticks}=JSON.parse((await response.json()).choices[0].message.content);
  const result=sim.step({schemaVersion:'0.1',episodeId:'model',commandId:'decision-'+i,expectedTick:tick,worldEpoch,ticks,input:{...NEUTRAL_INPUT,surface}});
  if(!result.ok)throw Error(result.error.code);
  attached ||= sim.observe().phase==='GLIDING';
  completed=attached && sim.observe().phase==='FLIGHT';
  if(result.blocked)break;
}
const replay=sim.exportReplay();
if(!sim.runReplay(replay).ok)throw Error('MODEL_REPLAY_DIVERGED');
await writeFile(process.argv[2]??'model-input.json',JSON.stringify({model,completed,replay})+'\n');
console.log(JSON.stringify({model,completed,commands:replay.commands.length,tick:sim.observe().tick}));
if(!completed)process.exitCode=1;
