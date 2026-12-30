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
// Exact, independent pins. Never accept a digest from a supplied manifest.
const archives=new Map([
  ['0.12.0','ce4ac54e61978d9302ef0262b9d8edd594cb0151ddd51ef7ae387f4f360a169f'],
  ['0.11.0','770f3d9db278ea8a3223da293b9222b3011a03609a757ff4ebb439156aa874b5'],
  ['0.10.0','dc804447056c5bec1afcb1a8009cbf300f9776c48abf1bb7b01907856f755694'],
  ['0.10.0-dev.2','4d955a99362a5e6d291152f41e942da6f221832fb690d8e4e9cbfe285361843c'],
  ['0.7.0','3a2c73156c78f20c372795fde536d48f267b0d2240b56b9d50b4dc5c72e2303d'],
  ['0.10.0-dev.1','09579ea2a6c01931336176d7f46dde9b741d0b50c3e5538181931232d218d29b'],
]);
assert.ok(archives.has(version),'Unqualified package version');
assert.equal(hash,archives.get(version));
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
