import {createServer} from 'node:http';
import {runExperiment,settings} from './pilot.mjs';
const config=settings();
let busy=false;
const send=(res,status,data)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data));};
createServer(async(req,res)=>{
  if(req.method==='GET' && req.url==='/healthz')return send(res,200,{ready:true,busy,model:config.model});
  if(req.url!=='/experiments' || req.method!=='POST')return send(res,404,{error:'UNKNOWN_ROUTE'});
  if(req.headers.origin && req.headers.origin!=='http://'+req.headers.host && req.headers.origin!=='https://'+req.headers.host)
    return send(res,403,{error:'ORIGIN_MISMATCH'});
  if(busy)return send(res,429,{error:'EXPERIMENT_RUNNING'});
  busy=true;
  try {
    let bytes=0;
    for await(const chunk of req){bytes+=chunk.length;if(bytes>1024)return send(res,413,{error:'REQUEST_TOO_LARGE'});}
    // The endpoint always runs the published wall task with server-owned model settings.
    const record=await runExperiment(config);
    send(res,200,record);
  }catch(e){send(res,502,{error:'EXPERIMENT_FAILED',detail:e.message});}finally{busy=false;}
}).listen(Number(process.env.PORT??8081),'0.0.0.0');
