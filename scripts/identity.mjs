import {createHash} from 'node:crypto';
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
const hash=createHash('sha256');
for(const file of readdirSync('src',{recursive:true}).filter(x=>x.endsWith('.ts') && x!=='identity.ts').map(x=>x.replaceAll('\\','/')).sort()){
  hash.update(file+'\0'+readFileSync('src/'+file,'utf8').replaceAll('\r\n','\n')+'\0');
}
const packageVersion=JSON.parse(readFileSync('package.json')).version;
const source=hash.digest('hex');
const version=packageVersion;
writeFileSync('src/identity.ts',`export const VERSION = '${version}';\nexport const SOURCE = '${source}';\n`);
