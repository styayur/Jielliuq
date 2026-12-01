// Run against the Agent Starter after installing its released tarball.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {copyFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const stage=resolve(process.argv[2]);
await copyFile(new URL('../deployment/dgx-spark/service.mjs',import.meta.url),join(stage,'service.mjs'));
const {verifyReplay}=await import(pathToFileURL(join(stage,'pilot.mjs')));
let calls=0,deny=false;
const listen=server=>new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve(server.address().port)));
const peer=createServer(async(req,res)=>{
  const chunks=[];
  for await(const c of req)chunks.push(c);
  const body=JSON.parse(Buffer.concat(chunks));
  assert.equal(body.response_format.json_schema.strict,true);
  const {observation}=JSON.parse(body.messages[1].content);
  calls++;
  if(deny || calls===1){res.writeHead(deny?401:503);res.end();return;}
  const action=calls===2?{ticks:999}:{ticks:120,surface:observation.phase==='GLIDING'?'release':'capture'};
  res.end(JSON.stringify({model:'simulated-vllm',choices:[{message:{content:JSON.stringify(action)}}]}));
});
const peerPort=await listen(peer);
const reservation=createServer();
const port=await listen(reservation);
await new Promise(resolve=>reservation.close(resolve));
const child=spawn(process.execPath,['service.mjs'],{cwd:stage,env:{...process.env,PORT:String(port),
  JIELLIUQ_MODEL:'simulated-vllm',JIELLIUQ_MODEL_URL:'http://127.0.0.1:'+peerPort+'/v1/chat/completions',JIELLIUQ_OUTPUT_MODE:'json_schema'}});
const base='http://127.0.0.1:'+port;
try {
  let ready=false;
  for(let i=0;i<100 && !ready;i++){
    try{ready=(await (await fetch(base+'/healthz')).json()).ready;}catch{await delay(100);}
  }
  assert.ok(ready,'Agent did not become ready');
  const post=(headers={})=>fetch(base+'/experiments',{method:'POST',headers,body:'{}'});
  assert.equal((await post({origin:'https://invalid.example'})).status,403);
  const response=await post();
  assert.equal(response.status,200);
  const record=await response.json();
  assert.ok(record.completed);
  assert.deepEqual(record.decisions[0].failures,['MODEL_HTTP_503','INVALID_MODEL_ACTION']);
  await verifyReplay(record);
  const successfulCalls=calls;
  deny=true;
  assert.equal((await post()).status,502);
  assert.equal(calls,successfulCalls+1);
  console.log(JSON.stringify({inference:'simulated',service:'release Agent Starter',ticks:record.verification.tick,exact:true,
    transientRetries:2,authenticationRetries:0,foreignOrigin:'rejected'}));
}finally{child.kill();peer.closeAllConnections();peer.close();}
