import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {BoxGeometry} from 'three';
import {createRuntime,NEUTRAL_INPUT,VERSION} from 'jielliuq';
import {createStaticWorld} from 'jielliuq/three';

const actionSchema = {type:'object',additionalProperties:false,required:['surface','ticks'],properties:{
  surface:{enum:['capture','none','release'],type:'string'},ticks:{type:'integer',enum:[60,90,120]}
}};
const instructions = 'You pilot a simulated wall flight at 120 Hz. Achieve GLIDING, then RELEASE and return to FLIGHT. Six decisions maximum. Each decision holds neutral steering for the given number of ticks. You start flying head-on towards a wall 42 m away at 84 m/s. Without a capture request the ship will hit it in less than 60 ticks. Capture opens a 2-second planning window immediately and remains active across batches. A release is safe once GLIDING. CONTINUE is a runtime health hint, not a policy decision. Capture and handoff can take up to a second. Read the observed phase before your next action. Output a JSON object containing exactly surface and ticks. Allowed surfaces: capture, none, release. Choose a decision interval of 60, 90 or 120 ticks (0.5–1 s).';
export function settings(env=process.env) {
  const url=new URL(env.JIELLIUQ_MODEL_URL ?? 'https://api.deepseek.com/chat/completions');
  const local=['localhost','127.0.0.1','vllm'].includes(url.hostname);
  if(url.username || url.password || url.search || url.hash || (url.protocol!=='https:' && !(local && url.protocol==='http:'))) throw Error('INVALID_ENDPOINT');
  const key=url.origin==='https://api.deepseek.com'?env.DEEPSEEK_API_KEY:
    url.origin==='https://api.openai.com'?env.OPENAI_API_KEY:env.JIELLIUQ_MODEL_KEY;
  const model=env.JIELLIUQ_MODEL ?? (url.origin==='https://api.deepseek.com'?'deepseek-flash':undefined);
  if(!model || (!local && !key)) throw Error('MISSING_MODEL_CONFIGURATION');
  const mode=env.JIELLIUQ_OUTPUT_MODE??(url.origin==='https://api.deepseek.com'?'json_object':'json_schema');
  if(!['json_object','json_schema'].includes(mode))throw Error('INVALID_OUTPUT_MODE');
  return {url,model,key,mode};
}
function parseAction(content) {
  let a;
  try {a=JSON.parse(content);} catch {throw Error('INVALID_MODEL_JSON');}
  if(!a || Array.isArray(a) || Object.keys(a).length!==2 || !Object.hasOwn(a,'surface') || !Object.hasOwn(a,'ticks') ||
    !actionSchema.properties.surface.enum.includes(a.surface) || !actionSchema.properties.ticks.enum.includes(a.ticks))
    throw Error('INVALID_MODEL_ACTION');
  return a;
}
export async function decide(cfg,observation,attached,request=fetch) {
  let correction='';
  const failures=[];
  for(let attempt=1;attempt<=3;attempt++){
    try {
      const start=performance.now();
      const response=await request(cfg.url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
        headers:{'Content-Type':'application/json',...(cfg.key?{Authorization:'Bearer '+cfg.key}:{})},
        body:JSON.stringify({model:cfg.model,max_tokens:512,
          ...(cfg.url.origin==='https://api.deepseek.com'?{thinking:{type:'disabled'}}:{}),
          response_format:cfg.mode==='json_object'?{type:'json_object'}:
            {type:'json_schema',json_schema:{name:'flight_action',strict:true,schema:actionSchema}},
          messages:[{role:'system',content:instructions},{role:'user',content:JSON.stringify({observation,attached,correction})}]})});
      if(!response.ok){await response.body?.cancel();throw Error('MODEL_HTTP_'+response.status);}
      const data=await response.json();
      const action=parseAction(data.choices?.[0]?.message?.content);
      return {action,attempt,failures,latencyMs:Math.round(performance.now()-start),responseId:data.id??null,
        servedModel:data.model??null,usage:data.usage??null};
    } catch(error) {
      const reason=error.message;
      const retryable=/^MODEL_HTTP_(408|429|5\d\d)$/.test(reason) || !reason.startsWith('MODEL_HTTP_');
      if(!retryable || attempt===3)throw Error('MODEL_DECISION_FAILED '+reason);
      failures.push(reason);
      correction='Return exactly the two JSON fields with the documented allowed values.';
      await new Promise(resolve=>setTimeout(resolve,attempt*250));
    }
  }
}
async function wall() {
  return createStaticWorld([{id:'wall',geometry:new BoxGeometry(650,650,.12).translate(0,0,-.06)}]);
}
export async function verifyReplay(record) {
  const fresh=createRuntime({world:await wall(),initial:record.replay.initial});
  const result=fresh.runReplay(record.replay);
  if(!result.ok)throw Error('REPLAY_FAILED '+result.error.code);
  assert.deepEqual(fresh.observe(),record.final);
  return {exact:true,tick:result.tick};
}
export async function runExperiment(cfg,request=fetch) {
  const sim=createRuntime({world:await wall(),initial:{episodeId:'model',seed:11,spawn:{position:{x:0,y:0,z:42},yaw:0,speed:84}}});
  const decisions=[];
  let attached=false,released=false;
  for(let i=0;i<6;i++){
    const observation=sim.observeAgent();
    const decision=await decide(cfg,observation,attached,request);
    const {surface,ticks}=decision.action;
    const receipt=sim.step({schemaVersion:'0.1',episodeId:observation.episodeId,commandId:'decision-'+i,
      expectedTick:observation.tick,worldEpoch:observation.worldEpoch,ticks,input:{...NEUTRAL_INPUT,surface}});
    if(!receipt.ok)throw Error(receipt.error.code);
    decisions.push({observation,...decision,receipt});
    released ||= attached && surface==='release';
    attached ||= sim.observe().phase==='GLIDING';
    if(receipt.blocked || (released && sim.observe().phase==='FLIGHT'))break;
  }
  const record={version:VERSION,course:'wall',model:cfg.model,provider:cfg.url.hostname,completed:released && sim.observe().phase==='FLIGHT',
    decisions,replay:sim.exportReplay(),final:sim.observe()};
  return {...record,verification:await verifyReplay(record)};
}
