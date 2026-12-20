import {execFileSync,execSync} from 'node:child_process';
import {cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../',import.meta.url));
const at = name => join(root,name);
const version = '0.7.0-alpha.1';
const output = resolve(process.argv[2] || at('release/alpha'));
mkdirSync(output,{recursive:true});
mkdirSync(at('release'),{recursive:true});
const tree = mkdtempSync(at('release/alpha-tree-'));
const read = name => readFileSync(at(name),'utf8').replaceAll('\r\n','\n');
const run = (name,args=[]) => execFileSync(process.execPath,[name,...args],{cwd:tree,stdio:'inherit'});
const pkg = JSON.parse(read('package.json'));
pkg.version = version;
pkg.description = 'Geometry-aware spatial motion engine for static worlds and experimental rigid surfaces';
pkg.files.push('README.zh-CN.md','CHANGELOG.md');
pkg.scripts = {build:pkg.scripts.build};
pkg.files.push('scripts/identity.mjs','scripts/schema.mjs','tsconfig.json');
for (const file of ['src','docs','scripts/identity.mjs','scripts/schema.mjs','tsconfig.json','LICENSE','CREDITS.md','AGENTS.md','llms.txt','CHANGELOG.md']) {
  cpSync(at(file),join(tree,file),{recursive:true});
}
for (const file of ['rigid.ts','rigidRuntime.ts']) cpSync(at('kinematogenesis/'+file),join(tree,'src',file));
const write = (name,txt) => writeFileSync(join(tree,name),txt);
write('package.json',JSON.stringify(pkg,null,2)+'\n');
write('src/index.ts',read('src/index.ts')+"\nexport * from './rigid.js';\nexport * from './rigidRuntime.js';\n");
for (const [dest,src] of [['README.md','README.md'],['README.zh-CN.md','README.zh-CN.md'],['llms.txt','llms.txt'],['AGENTS.md','AGENTS.md']]) {
  const guide = 'kinematogenesis/'+src;
  write(dest,(existsSync(at(guide)) ? read(guide) : read('kinematogenesis/README.md'))+
    '\n\n---\n\n## 0.6.0 reference · 静态兼容参考\n\n'+read(src));
}
write('docs/RIGID.md',read('kinematogenesis/README.md'));
run('scripts/identity.mjs');
run(at('node_modules/typescript/bin/tsc'),['-p','tsconfig.json']);
run('scripts/schema.mjs');
// Keep the shell command constant on Windows. Never send user paths to cmd.
execSync('npm pack --ignore-scripts --silent',{cwd:tree,stdio:'inherit'});
const archive = 'jielliuq-'+version+'.tgz';
console.log(archive, readFileSync(join(tree,'src/identity.ts'),'utf8'));
cpSync(join(tree,archive),join(output,archive));
