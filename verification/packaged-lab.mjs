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
