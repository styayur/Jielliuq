// Root candidates share the official SDK and Lab. Historical CI checks out the alpha commit.
if(!process.argv[2]){
  const {execFileSync}=await import('node:child_process');
  execFileSync(process.execPath,['verification/rigid-consumer.mjs'],{stdio:'inherit'});
  process.exit(0);
}
import assert from 'node:assert/strict';
import {execFileSync,execSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cpSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const dir = fileURLToPath(new URL('.',import.meta.url));
const folder = resolve(process.argv[2] || join(dir,'../release/alpha'));
const archive = 'jielliuq-0.7.0-alpha.1.tgz';
const cwd = mkdtempSync(join(tmpdir(),'jielliuq-rigid-'));
try {
  const bytes = readFileSync(join(folder,archive));
  const sha = createHash('sha256').update(bytes).digest('hex');
  assert.equal(sha,'c229ecfb4cba23b40ee5d0f6e0c5a88aa8cdf0ce0751d80e4f9e1133bab1c3d4');
  cpSync(join(dir,'starter'),cwd,{recursive:true});
  cpSync(join(folder,archive),join(cwd,archive));
  cpSync(join(dir,'checks.mjs'),join(cwd,'checks.mjs'));
  execSync('npm ci --ignore-scripts --prefer-offline --no-audit --no-fund',{cwd,stdio:'inherit'});
  execFileSync(process.execPath,['checks.mjs'],{cwd,stdio:'inherit'});
  cpSync(join(cwd,'result.json'),join(folder,'result.json'));
  cpSync(join(dir,'measure.mjs'),join(cwd,'measure.mjs'));
  execFileSync(process.execPath,['measure.mjs'],{cwd,stdio:'inherit'});
  cpSync(join(cwd,'matrix.json'),join(folder,'matrix.json'));
} finally {
  rmSync(cwd,{force:true,recursive:true});
}
