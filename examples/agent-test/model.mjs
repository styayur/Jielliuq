import {readFile,writeFile} from 'node:fs/promises';
import {runExperiment,settings,verifyReplay} from './pilot.mjs';
if(process.argv[2]==='--replay'){
  console.log(await verifyReplay(JSON.parse(await readFile(process.argv[3],'utf8'))));
}else{
  const record=await runExperiment(settings());
  await writeFile(process.argv[2]??'model-input.json',JSON.stringify(record)+'\n');
  console.log(JSON.stringify({model:record.model,completed:record.completed,decisions:record.decisions.length,...record.verification}));
  if(!record.completed)process.exitCode=1;
}
