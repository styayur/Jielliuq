import {mkdtempSync,readFileSync,writeFileSync,copyFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync,execSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const cwd=mkdtempSync(join(tmpdir(),'rigid-check-'));
const version=JSON.parse(readFileSync('package.json')).version;
const archive='release/jielliuq-'+version+'.tgz';
const hash=createHash('sha256').update(readFileSync(archive)).digest('hex');
assert.equal(hash,'3a2c73156c78f20c372795fde536d48f267b0d2240b56b9d50b4dc5c72e2303d');
copyFileSync(archive,join(cwd,'engine.tgz'));
copyFileSync('kinematogenesis/starter/demo.mjs',join(cwd,'demo.mjs'));
writeFileSync(join(cwd,'package.json'),JSON.stringify({private:true,type:'module'}));
execSync('npm install --ignore-scripts --no-audit --prefer-offline ./engine.tgz',{cwd,stdio:'inherit'});
mkdirSync('release/rigid-results',{recursive:true});
for(const [script,file] of [['checks','result'],['measure','matrix']]){
 const src=readFileSync('kinematogenesis/'+script+'.mjs','utf8');
 writeFileSync(join(cwd,script+'.mjs'),src.replace("assert.equal(VERSION,'0.7.0-alpha.1')","assert.equal(VERSION,'"+version+"')"));
 execFileSync(process.execPath,[script+'.mjs'],{cwd,stdio:'inherit'});
 copyFileSync(join(cwd,file+'.json'),'release/rigid-results/'+file+'.json');
}
