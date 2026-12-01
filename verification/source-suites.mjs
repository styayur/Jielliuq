// Run the frozen host assertions against the extracted modules. Remaining host imports stay local.
import { resolve } from 'node:path';
import {fileURLToPath} from 'node:url';
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const root=fileURLToPath(new URL('../',import.meta.url)), host=resolve(process.argv[2]);
const tmp=mkdtempSync(resolve(host,'.jielliuq-verify-'));
const selected=['core/math','core/fixedStep','flight/flightModel','flight/controlSettings','flight/surfaceGlide',
  'flight/surfaceTrajectory','flight/surfacePatchGraph','world/chunkedWorldAdapter'];
const config=`import {defineConfig} from 'vitest/config';
import {resolve,relative,dirname} from 'node:path';
const src=${JSON.stringify(resolve(host,'src'))}, extracted=${JSON.stringify(resolve(root,'src'))};
export default defineConfig({plugins:[{name:'extracted-motion',enforce:'pre',resolveId(id,from){
 if(!from || !id.startsWith('.'))return;
 const module=relative(src,resolve(dirname(from),id)).replaceAll('\\\\','/').replace(/\\.(ts|js)$/,'');
 if(${JSON.stringify(selected)}.includes(module))return resolve(extracted,module+'.ts');
}}],test:{include:['tests/unit/*.test.ts']}});`;
try{
 const path=resolve(tmp,'vitest.config.mjs');writeFileSync(path,config);
 const r=spawnSync(process.execPath,[resolve(host,'node_modules/vitest/vitest.mjs'),'run','--config',path,
   ...['fixedStep','flightModel','surfaceTrajectory','surfacePatchGraph'].map(s=>'tests/unit/'+s+'.test.ts'),
   ...process.argv.slice(4),'--reporter=json','--outputFile='+resolve(process.argv[3])],{cwd:host,stdio:'inherit'});process.exitCode=r.status??1;
}finally{rmSync(tmp,{recursive:true});}
