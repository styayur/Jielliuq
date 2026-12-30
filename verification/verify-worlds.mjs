// Reproduce the accepted records from the exact V2Wpro checkout. Keep complete
// traces in release/ for attachments, without duplicating raw trajectories in Git.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { digest } from './verdant-world.mjs';

const checkout = process.argv[2];
assert(checkout, 'Usage: npm run verify:worlds -- PATH_TO_V2WPRO');
const pin = JSON.parse(await readFile('verification/geodesia-source.json'));
assert.match(pin.commit, /^[0-9a-f]{40}$/);
assert.equal(execFileSync('git', ['-C',checkout,'rev-parse','HEAD'], {encoding:'utf8'}).trim(), pin.commit);
assert.equal(JSON.parse(await readFile(join(checkout,'package.json'))).version, pin.version);
await mkdir('release', {recursive:true});
const output = await mkdtemp(resolve('release/worlds-'));
for (const [name,script] of [['vertical-core','district'], ['verdant-abyss','verdant']]) {
  const manifest = join(checkout,'examples',name,'manifest.json');
  const expected = join('acceptance/geodesia',name);
  assert.equal(digest(await readFile(manifest)), pin[name].manifestSha256);
  const folder = join(output,name);
  execFileSync(process.execPath, ['verification/'+script+'-replay.mjs',manifest,folder], {stdio:'inherit'});
  const qualification = await readFile(join(folder,'qualification.json'));
  assert.equal(digest(qualification), pin[name].qualificationSha256);
  const evidence = JSON.parse(await readFile(join(folder,'evidence.json')));
  assert.deepEqual(evidence.identity, JSON.parse(qualification).identity);
  assert.equal(digest(await readFile(join(folder,'replay.json'))), evidence.replaySha256);
  assert.equal(JSON.parse(qualification).replaySha256, evidence.replaySha256);
  const records = ['evidence.json', 'qualification.json'];
  if (name === 'verdant-abyss') {
    assert.equal(digest(await readFile(join(folder,'recovery.json'))), evidence.recoverySha256);
    // Keep the byte-for-byte command schedule shared with the 0.10 baseline.
    assert.equal(digest(await readFile(join(folder,'schedules.json'))),
      digest(await readFile(join('acceptance/geometric',name,'schedules.json'))));
  }
  for (const file of records) {
    assert.equal(digest(await readFile(join(folder,file))), digest(await readFile(join(expected,file))),
      name + '/' + file + ' differs from the accepted record');
  }
}
console.log('Verified full simulation records in',output);
