import {createRuntime} from 'jielliuq';
import {createStaticWorld} from 'jielliuq/three';
import {BoxGeometry} from 'three';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir, mkdtemp, readFile, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {unzipSync} from 'three/addons/libs/fflate.module.js';
import {assets, sourceFiles, vendor, version} from '../examples/lab/starter-files.js';

const [url, out] = process.argv.slice(2);
assert.ok(url, 'node verification/builder.mjs URL [output-directory]');
const work = await mkdtemp(join(tmpdir(), 'jielliuq-three-'));
if (out) await mkdir(out, {recursive: true});
const chrome = join(process.env.ProgramFiles || '', 'Google/Chrome/Application/chrome.exe');
const browser = await chromium.launch({executablePath: process.env.CHROME_BIN || (existsSync(chrome) ? chrome : undefined),
  args: ['--use-angle=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader']});
let server;
try {
  const page = await browser.newPage({viewport: {width: 1160, height: 800}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const loc = selector => page.locator(selector);
  const click = selector => loc(selector).click();
  const field = name => loc('#editor [name="' + name + '"]');
  const ready = () => page.waitForFunction(() => document.querySelector('#speed')?.textContent && !document.querySelector('#play').disabled);
  const message = text => page.waitForFunction(s => document.querySelector('#builder-status').textContent.includes(s), text);
  async function download(selector) {
    const pending = page.waitForEvent('download', {timeout: 15000});
    await click(selector);
    return readFile(await (await pending).path());
  }
  const readJSON = async selector => JSON.parse(await download(selector));
  const link = path => new URL(path, url).href;
  await page.goto(link('?view=guide'));
  for (const path of ['./guide.md', './starters/minimal.zip', './starters/three.zip', './starters/agent.zip']) {
    assert.equal(await loc('a[href="' + path + '"]').count(), 1);
    const response = await page.request.get(link(path));
    assert.equal(response.status(), 200, path);
    if (path.endsWith('.zip')) {
      const packageBytes = unzipSync(await response.body())[vendor];
      assert.ok(packageBytes, path);
      assert.deepEqual(Buffer.from(packageBytes), await readFile('release/jielliuq-' + version + '.tgz'));
    }
    else assert.match(await response.text(), /Jielliuq/);
  }
  await click('nav a[href="?view=agent"]');
  await loc('#summary').waitFor();
  const evidence = await readJSON('#agent-download');
  assert.equal(await loc('#decisions li').count(), evidence.replay.commands.length);
  assert.ok((await loc('#summary').textContent()).includes(evidence.model));
  await page.route('**/api/experiments', route => route.fulfill({status: 503, body: ''}));
  await click('#experiment');
  await page.waitForFunction(() => document.querySelector('#agent-status').textContent.includes('503'));
  assert.deepEqual(await readJSON('#agent-download'), evidence);
  await page.unroute('**/api/experiments');
  await page.route('**/api/experiments', route => {
    assert.equal(route.request().method(), 'POST');
    return route.fulfill({json: evidence});
  });
  await click('#experiment');
  await page.waitForFunction(() => document.querySelector('#origin').textContent.includes('Compose'));
  assert.deepEqual(await readJSON('#agent-download'), evidence);

  const world = await createStaticWorld([{id:'wall', geometry:new BoxGeometry(650,650,.12).translate(0,0,-.06)}]);
  const modelRun = createRuntime({world, initial:evidence.replay.initial});
  assert.equal(modelRun.runReplay(evidence.replay).ok, true);
  assert.deepEqual(modelRun.observe(), evidence.final);
  await loc('#replay-tick').press('Home');
  assert.match(await loc('#sample').textContent(), /tick 0 · FLIGHT/);
  await loc('#replay-tick').press('End');
  assert.ok((await loc('#sample').textContent()).includes('tick ' + evidence.final.tick + ' · ' + evidence.final.phase));

  await click('nav a[href="?view=builder"]');
  await ready();
  assert.equal(await loc('#render-note').isHidden(), true);
  const submit = action => '#editor button[value=' + action + ']';
  await field('bodyRadius').fill('9');
  await click(submit('json'));
  await message('INVALID_MOTION_CONFIG');
  const config = {bodyRadius: 2.8, clearance: 5.8, cruiseSpeed: 68, boostSpeed: 103,
    captureAcceleration: 250, emergencyAcceleration: 550};
  for (const [key, value] of Object.entries(config)) await field(key).fill(String(value));
  const builtIn = await readJSON(submit('json'));
  assert.equal(builtIn.course, 'gallery');
  const assetResult = await page.request.get(link('./worlds/glide-gallery.glb'));
  assert.equal(assetResult.status(), 200);
  const glb = await assetResult.body();
  await field('course').selectOption('local');
  await field('asset').setInputFiles({name: 'gallery fixture.glb', mimeType: 'model/gltf-binary', buffer: glb});
  await field('meshes').fill('missing');
  await click(submit('zip'));
  await message('MISSING_COLLISION_LAYER');
  await field('meshes').fill('');
  await click('#editor summary');
  await field('x').fill('1.25');
  await field('speed').fill('69');
  await click(submit('fly'));
  await message('正在试飞');
  await click('#play');
  await click('#inspect');
  assert.ok((await readJSON('#report')).state.tick > 0);
  await click('#reset');
  await click('#capture');
  const original = await readJSON('#report');
  const project = await readJSON(submit('json'));
  assert.deepEqual(project.spawn.position.x, 1.25);
  assert.equal(project.spawn.speed, 69);
  assert.deepEqual(project.config, {version: builtIn.config.version, ...config});
  assert.deepEqual(original.state.config, project.config);
  const zip = await download(submit('zip'));
  const files = unzipSync(zip);
  assert.deepEqual(Object.keys(files).sort(), [...sourceFiles, ...assets.map(p => 'public/' + p), vendor, 'public/worlds/import.glb'].sort());
  assert.deepEqual(Buffer.from(files['public/worlds/import.glb']), glb);
  const tgz = await page.request.get(link('./' + vendor));
  assert.equal(tgz.status(), 200);
  assert.deepEqual(Buffer.from(files[vendor]), await tgz.body());
  assert.deepEqual(JSON.parse(Buffer.from(files['project.json'])), project);
  const pkg = JSON.parse(Buffer.from(files['package.json']));
  assert.equal(pkg.dependencies.jielliuq, 'file:' + vendor);
  assert.match(pkg.dependencies.three, /^\d+\.\d+\.\d+$/);
  assert.match(pkg.devDependencies.vite, /^\d+\.\d+\.\d+$/);
  for (const [name, bytes] of Object.entries(files)) {
    const dest = join(work, name);
    await mkdir(dirname(dest), {recursive: true});
    await writeFile(dest, bytes);
  }
  // Install the ZIP unchanged in a fresh directory, including its private engine tarball.
  const windows = process.platform === 'win32';
  function npm(args) {
    execFileSync(windows ? 'cmd.exe' : 'npm', windows ? ['/d','/c','npm.cmd',...args] : args,
      {cwd: work, stdio: 'inherit', windowsHide: true, timeout: 180000});
  }
  npm(['install','--include=dev','--no-audit','--no-fund','--prefer-offline']);
  assert.equal(JSON.parse(await readFile(join(work,'node_modules/jielliuq/package.json'))).version, version);
  npm(['run','build']);
  server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    try {
      const bytes = await readFile(join(work, 'dist', path === '/' ? 'index.html' : path));
      const type = path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css' :
        path.endsWith('.glb') ? 'model/gltf-binary' : 'text/html';
      res.writeHead(200, {'Content-Type': type}).end(bytes);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  if (out) {
    await page.screenshot({path: join(out,'builder.png')});
    await writeFile(join(out,'builder-three.zip'), zip);
  }
  await page.setViewportSize({width:390,height:800});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.goto('http://127.0.0.1:' + server.address().port);
  await ready();
  await click('#inspect');
  await click('#capture');
  assert.deepEqual(await readJSON('#report'), original);
  assert.deepEqual(errors, []);
  const result = {version,browser:browser.version(), rebuilt:work, course:project.course,
    spawn:project.spawn, config:project.config, sameReport:true, agent:evidence.model,
    vendorSHA256:createHash('sha256').update(files[vendor]).digest('hex'), errors};
  if (out) await writeFile(join(out,'builder.json'), JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
  server?.close();
}
