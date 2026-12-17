import {createHash} from 'node:crypto';
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
const hash=createHash('sha256');
for(const file of readdirSync('src',{recursive:true}).filter(x=>x.endsWith('.ts') && x!=='identity.ts').sort()){
  hash.update(file.replaceAll('\\','/')+'\0'+readFileSync('src/'+file,'utf8').replaceAll('\r\n','\n')+'\0');
}
const packageVersion=JSON.parse(readFileSync('package.json')).version;
const source=hash.digest('hex');
// RC.2 only repackages the RC.1 runtime. Replays require its exact identity.
// CI also compares every non-documentation byte of the two archives.
const docsOnly=packageVersion==='0.6.0-rc.2';
if(docsOnly && source!=='48d3a7c32430becba52173e4f27e15e3e5f3ee686e1736e1976b433553f27953'){
  throw new Error('Motion source changed. Assign a new version and qualify its replays.');
}
const version=docsOnly?'0.6.0-rc.1':packageVersion;
writeFileSync('src/identity.ts',`export const VERSION = '${version}';\nexport const SOURCE = '${source}';\n`);
