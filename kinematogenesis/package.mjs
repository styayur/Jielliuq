// Compatibility entry for developers. Frozen alpha reproduction uses its original Git revision.
import {execSync} from 'node:child_process';
import {mkdirSync,copyFileSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
mkdirSync('release',{recursive:true});
execSync('npm run build && npm pack --ignore-scripts --silent --pack-destination release',{stdio:'inherit'});
const name='jielliuq-'+JSON.parse(readFileSync('package.json')).version+'.tgz';
if(process.argv[2]){
  mkdirSync(process.argv[2],{recursive:true});
  copyFileSync(resolve('release',name),resolve(process.argv[2],name));
}
