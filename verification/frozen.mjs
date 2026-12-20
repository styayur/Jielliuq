import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const hash = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const manifest = 'acceptance/stable/frozen.json';
assert.equal(hash(manifest), 'bea072fdf7f9bcdea8b8bff70e08482cdd0201e67cf4df45f80429d12afe8e57');
const pin = JSON.parse(readFileSync(manifest));
for (const [file, digest] of Object.entries(pin.files)) assert.equal(hash(file), digest, file);
if (process.argv.length > 2) {
  const [original, candidate] = process.argv.slice(2);
  assert.equal(hash(original), pin.probesSha256);
  const expected = JSON.parse(readFileSync(original));
  const actual = JSON.parse(readFileSync(candidate));
  assert.equal(expected.rows.length, 870);
  assert.deepEqual(actual.seeds, expected.seeds);
  assert.deepEqual(actual.rows, expected.rows);
  console.log('All 870 probe records match including paths, margin and transitions');
}
