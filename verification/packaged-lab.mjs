import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { preview } from 'vite';

const run = promisify(execFile);
const [site = 'modelscope-upload', out = 'release/lab-checks'] = process.argv.slice(2);
const server = await preview({
  configFile: false,
  build: { outDir: resolve(site) },
  preview: { host: '127.0.0.1', port: 0 },
});
try {
  const url = 'http://127.0.0.1:' + server.httpServer.address().port;
  const { version } = JSON.parse(await readFile('package.json', 'utf8'));
  for (const path of ['README.txt', 'guide.md', 'llms.txt', 'GEOMETRY.md', 'ADAPTIVE.md']) {
    const response = await fetch(url + '/' + path);
    assert.equal(response.status, 200, path);
    const body = (await response.text()).replaceAll('\r\n', '\n');
    if (path === 'GEOMETRY.md' || path === 'ADAPTIVE.md') {
      assert.equal(body, (await readFile('docs/' + path, 'utf8')).replaceAll('\r\n', '\n'));
    } else {
      assert.ok(body.split('\n')[0].includes(version), path + ' has a stale SDK version');
      assert.ok(body.includes('GEOMETRY.md'), path + ' must link the geometry guide');
    }
  }
  for (const suite of ['lab', 'builder']) {
    const { stdout, stderr } = await run(process.execPath, [
      'verification/' + suite + '.mjs', suite==='lab'?url+'/?view=flight':url, join(out, suite),
    ]);
    process.stdout.write(stdout);
    process.stderr.write(stderr);
  }
} finally {
  await server.close();
}
