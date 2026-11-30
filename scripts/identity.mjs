import {createHash} from 'node:crypto';
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
const hash=createHash('sha256');
for(const file of readdirSync('src',{recursive:true}).filter(x=>x.endsWith('.ts') && x!=='identity.ts').sort()){
  hash.update(file.replaceAll('\\','/')+'\0'+readFileSync('src/'+file,'utf8').replaceAll('\r\n','\n')+'\0');
}
const version=JSON.parse(readFileSync('package.json')).version;
writeFileSync('src/identity.ts',`export const VERSION = '${version}';\nexport const SOURCE = '${hash.digest('hex')}';\n`);
