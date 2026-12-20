import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {VERSION, SOURCE} from 'jielliuq';

const [url, out] = process.argv.slice(2);
assert.ok(url, 'Usage: node verification/lab.mjs URL [output-directory]');
if (out) await mkdir(out, {recursive: true});
const systemChrome = join(process.env.ProgramFiles || '', 'Google/Chrome/Application/chrome.exe');
const executablePath = process.env.CHROME_BIN || (existsSync(systemChrome) ? systemChrome : undefined);
const browser = await chromium.launch({executablePath, args: ['--use-angle=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport: {width: 1160, height: 800}});
  const errors = [], http = [], results = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', r => { if (r.status() >= 400) http.push([r.status(), r.url()]); });
  const clockStart = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({time: clockStart});
  await page.clock.pauseAt(new Date(+clockStart + 60000));
  const elem = id => page.locator('#' + id);
  const click = id => elem(id).click();
  const text = id => elem(id).textContent();
  const ready = () => page.waitForFunction(() => !document.querySelector('#play').disabled && document.querySelector('#speed').textContent);
  const waitStatus = message => page.waitForFunction(s => document.querySelector('#status').textContent.includes(s), message);
  const select = name => elem('course').selectOption(name);
  const step = n => page.evaluate(count => { for (let i = 0; i < count; i++) document.querySelector('#step').click(); }, n);
  async function download(id) {
    // Pace real browser downloads independently of the paused simulation clock.
    // A rapid burst can suppress the download event even after a successful click.
    await new Promise(resolve => setTimeout(resolve, 125));
    const pending = page.waitForEvent('download');
    await click(id);
    return JSON.parse(await readFile(await (await pending).path(), 'utf8'));
  }
  const report = () => download('report');
  const replay = () => download('record');
  async function upload(data, message) {
    await elem('file').setInputFiles({name: 'input.json', mimeType: 'application/json',
      buffer: Buffer.from(typeof data === 'string' ? data : JSON.stringify(data))});
    await waitStatus(message);
    await ready();
  }

  await page.goto(url);
  await ready();
  assert.equal(await elem('diagnostics').isHidden(), true);
  assert.equal(await elem('render-note').isHidden(), true, 'WebGL2 renderer');
  assert.equal(await page.locator('#viewport canvas').count(), 1);
  assert.ok((await text('version')).includes(VERSION));
  const viewport = await elem('viewport').boundingBox();
  assert.equal(viewport.width, 1160);
  assert.equal(viewport.y, 0);
  assert.equal(viewport.height, 800);
  assert.equal(await page.locator('nav a').count(), 4);
  await page.keyboard.press('i');
  const initial = await report();
  assert.equal(initial.version, VERSION);
  assert.equal(initial.source, SOURCE);

  // The runtime samples held axes once per fixed step, including simultaneous keys.
  for (const [keys, expected] of [[['w','a','q','Shift'], [-1,1,1,true]], [['s','d','e'], [1,-1,-1,false]]]) {
    for (const key of keys) await page.keyboard.down(key);
    await step(1);
    for (const key of keys) await page.keyboard.up(key);
    const {pitch, roll, yaw, boost} = (await replay()).replay.commands.at(-1).command.input;
    assert.deepEqual([pitch, roll, yaw, boost], expected);
  }
  await step(1);
  assert.deepEqual((await replay()).replay.commands.at(-1).command.input, {pitch:0, roll:0, yaw:0, boost:false, surface:'none'});

  await click('reset');
  await click('play');
  await page.clock.runFor(80);
  await page.keyboard.press('Space');
  const flown = await report();
  assert.ok(flown.state.tick > 0);
  assert.notDeepEqual(flown.state.flight.position, initial.state.flight.position);

  // Compare identical RAF schedules with and without opening diagnostics in flight.
  async function flyWithDiagnostics(toggle) {
    await click('reset');
    await click('play');
    await page.clock.runFor(80);
    if (toggle) await page.keyboard.press('i');
    await page.clock.runFor(80);
    if (toggle) await page.keyboard.press('i');
    await page.clock.runFor(80);
    await page.keyboard.press('Space');
    return replay();
  }
  assert.deepEqual(await flyWithDiagnostics(true), await flyWithDiagnostics(false));

  const records = new Map();
  for (const [name, captureTicks] of [['wall', 156], ['gallery', 330]]) {
    await select(name);
    await ready();
    await click('reset');
    await page.keyboard.press('c');
    await step(captureTicks - 1);
    assert.equal(await text('phase'), 'GLIDING', name);
    const gliding = await report();
    assert.ok(gliding.state.contact?.contact?.normal);
    assert.ok(gliding.state.clearance > 0);
    if (gliding.state.config) {
      assert.equal(await text('radius'), gliding.state.config.bodyRadius.toFixed(2) + ' m');
      assert.equal(await text('target'), gliding.state.config.clearance.toFixed(2) + ' m');
    }
    await page.locator('#events button').first().click();
    assert.equal(await elem('follow').isVisible(), true);
    await page.clock.runFor(32);
    assert.deepEqual(await report(), gliding);
    await click('follow');
    await page.clock.runFor(32);
    if (name === 'gallery' && out) await page.screenshot({path: join(out,'lab.png')});
    await page.keyboard.press('r');
    await step(45);
    assert.equal(await text('phase'), 'FLIGHT', name + ' release');
    const state = await report(), record = await replay();
    assert.equal(state.state.tick, record.replay.commands.at(-1).receipt.tick);
    records.set(name, {state, record});
    await click('reset');
    await upload(record, '已核对');
    assert.deepEqual(await report(), state);
    assert.deepEqual(await replay(), record);
    results.push({course: name, tick: state.state.tick, events: state.events, source: state.source, world: record.replay.world});
  }

  const gallery = records.get('gallery'), wall = records.get('wall');
  // Corrupt the final sample so each candidate has already advanced before rejection.
  for (const input of [wall.record, gallery.record]) {
    const bad = structuredClone(input);
    bad.replay.commands.at(-1).trace.at(-1)[0] += 1;
    await upload(bad, 'REPLAY_DIVERGED');
    assert.equal(await elem('course').inputValue(), 'gallery');
    assert.deepEqual(await report(), gallery.state);
    assert.deepEqual(await replay(), gallery.record);
  }
  await upload('{', '载入失败');
  assert.deepEqual(await replay(), gallery.record);
  await upload(wall.record, '已核对');
  assert.deepEqual(await report(), wall.state);
  await step(1);
  const beforeFailure = await report(), recordBeforeFailure = await replay();

  // Fail an actual scene request, then finish an older scene request after a replay wins.
  const galleryAsset = '**/worlds/glide-gallery.glb';
  await page.route(galleryAsset, route => route.abort());
  await select('gallery');
  await waitStatus('载入失败');
  assert.equal(await elem('course').inputValue(), 'wall');
  assert.deepEqual(await report(), beforeFailure);
  assert.deepEqual(await replay(), recordBeforeFailure);
  await page.unroute(galleryAsset);
  let onRequest;
  const requested = new Promise(resolve => { onRequest = resolve; });
  await page.route(galleryAsset, route => { onRequest(route); });
  await select('gallery');
  const delayed = await requested;
  await select('wall');
  await ready();
  assert.equal((await report()).state.tick, 0);
  await upload(recordBeforeFailure, '已核对');
  await delayed.continue();
  await page.waitForLoadState('networkidle');
  assert.equal(await elem('course').inputValue(), 'wall');
  assert.deepEqual(await report(), beforeFailure);
  assert.deepEqual(await replay(), recordBeforeFailure);
  await page.unroute(galleryAsset);

  await click('reset');
  await page.evaluate(() => {
    for (let i = 0; i < 160 && !document.querySelector('#status').textContent; i++) document.querySelector('#step').click();
  });
  const collision = await report();
  assert.match(await text('status'), /COLLISION/);
  const hit = collision.state.obstruction;
  assert.ok(hit?.surfaceId && Object.values(hit.point).every(Number.isFinite));
  assert.ok(hit.fraction >= 0 && hit.fraction <= 1);
  assert.ok((await text('blocked')).includes(hit.surfaceId));
  await click('failure');
  await waitStatus('NO_SURFACE');

  await page.setViewportSize({width: 390, height: 800});
  await click('reset');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.keyboard.press('i');
  assert.equal(await elem('diagnostics').isHidden(), true);
  await page.clock.runFor(32);
  if (out) await page.screenshot({path: join(out,'lab-mobile.png')});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  assert.deepEqual(http, []);
  const evidence = {url, version: VERSION, browser: browser.version(), results, collision: {
    tick: collision.state.tick, obstruction: collision.state.obstruction}, errors, http};
  if (out) await writeFile(join(out,'lab.json'), JSON.stringify(evidence, null, 2) + '\n');
  console.log(JSON.stringify(evidence));
} finally {
  await browser.close();
}
