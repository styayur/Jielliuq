import{t as e}from"./flight-CZYukyNN.js";import{v as t,y as n}from"./dist-HLWMWaCU.js";import{t as r}from"./course-BAG0RFBJ.js";var i="# 界流 Three.js Starter\n\n在 Node.js 22.12+ 或 24+ 环境中运行 `npm install`，再运行 `npm run dev`。vendor/ 中的 Jielliuq 归档 随 ZIP 提供。Three.js 和 Vite 按锁定版本从 npm 安装。\n\n`project.json` 保存场景、碰撞网格、出生状态和运动参数。修改后刷新页面。空网格列表使用所有静态三角网格。坐标与速度单位为 m 和 m/s，角度使用弧度。自带拱廊与本地导入模型均从 public/worlds 读取。\n\n`npm run build` 生成可上传的 dist 目录。使用 HTTPS 或 localhost 提供静态服务，以支持世界指纹校验。运行 `npm run preview` 可在本地验证构建产物。\n\n界流及原始拱廊资产遵循 AGPL-3.0-only。许可全文与来源见 public/LICENSE.txt 和 public/CREDITS.md。Three.js 和 three-mesh-bvh 的 MIT 声明同在 public 下。本地导入资产沿用其原有许可。\n",a=`import {BoxGeometry, LoadingManager} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createStaticWorld, sceneColliders} from 'jielliuq/three';

export const galleryPath = './worlds/glide-gallery.glb';
export const localPath = './worlds/import.glb';

export function defaultSpawn(name) {
  return {position: name === 'wall' ? {x: 0, y: 0, z: 42} : {x: 0, y: 8.599486291408539, z: 112},
    yaw: 0, speed: name === 'wall' ? 84 : 66};
}

async function readScene(bytes) {
  // The project ZIP contains one self-contained binary glTF.
  const manager = new LoadingManager();
  manager.setURLModifier(url => {
    if (/^(blob:|data:)/.test(url)) return url;
    throw Error('请把外部纹理和缓冲区嵌入 GLB');
  });
  if (new DataView(bytes).getUint32(0, true) !== 0x46546c67) throw Error('需要二进制 GLB');
  const gltf = await new GLTFLoader(manager).parseAsync(bytes, '');
  if (gltf.animations.length) throw Error('请选择静态 GLB');
  return gltf.scene;
}

export async function loadCourse(project, bytes) {
  const {course: name, collisionMeshes, spawn} = project;
  let colliders, visual;
  if (name === 'wall') {
    colliders = [{id: 'wall', geometry: new BoxGeometry(650, 650, .12).translate(0, 0, -.06)}];
  } else {
    if (!['gallery', 'local'].includes(name)) throw Error('未知场景');
    if (!bytes) {
      const res = await fetch(project.asset ?? (name === 'gallery' ? galleryPath : localPath));
      if (!res.ok) throw Error('GLB HTTP ' + res.status);
      bytes = await res.arrayBuffer();
    }
    const scene = await readScene(bytes);
    const meshes = [];
    scene.traverse(node => {
      if (!node.isMesh) return;
      if (!node.name) node.name = 'mesh-' + meshes.length;
      meshes.push(node.name);
    });
    colliders = sceneColliders(scene, collisionMeshes?.length ? collisionMeshes : meshes);
    if (name === 'local') visual = scene;
  }
  const world = await createStaticWorld(colliders);
  return {name, colliders, world, visual, initial: {episodeId: name, seed: 11, spawn: spawn ?? defaultSpawn(name)}};
}
`,o=`:root {
  font: 15px/1.5 "Microsoft YaHei UI", system-ui, sans-serif;
  color: #193632;
  background: #f0f3ed;
  --line: #bdcfc3;
  --green: #145443;
}
* { box-sizing: border-box }
[hidden] { display: none !important }
body, h1, h2, h3, p, dl, dd { margin: 0 }
header, .bar, .toolbar, .actions { display: flex; align-items: center; gap: 8px }
header { background: #143b35; color: #f3f6eb; padding: 12px 4vw; justify-content: space-between }
h1 { font-size: 23px }
h1 span { margin-left: 5px; font-size: 14px; font-weight: 400 }
#version, kbd, .hud, dd { font: 13px/1.5 Consolas, monospace }
#version { color: #bee1cc }
.bar { justify-content: space-between; margin-bottom: 10px }
.bar label { font-weight: 600 }
button, select, .file {
  border: 1px solid var(--line); background: #fafcf7; color: inherit;
  border-radius: 4px; padding: 7px 12px; font: inherit; cursor: pointer;
}
button:hover, select:hover, .file:hover { border-color: var(--green) }
:focus-visible, .file:focus-within { outline: 2px solid #006b65; outline-offset: 2px }
button.primary, button[aria-expanded=true] { background: var(--green); color: white }
button:disabled { opacity: .55; cursor: wait }
kbd { font-size: 11px; opacity: .8 }
#viewport { background: #dae8df; overflow: hidden }
canvas { display: block; width: 100%; height: 100% }
.hud, #render-note { position: absolute; z-index: 1; background: #143b35; color: white; padding: 6px 10px }
.hud { top: calc(var(--flight-top, 0px) + 12px); left: 12px; display: flex; gap: 14px }
#render-note { bottom: 12px; left: 12px }
.toolbar, .actions, .legend { flex-wrap: wrap }
.keys, #status, .legend { margin-top: 8px; font-size: 13px }
.keys { color: #455f53 }
#status, dd, #events { overflow-wrap: anywhere }
aside { border-left: 1px solid var(--line); padding-left: 18px; min-width: 0 }
h2 { font-size: 18px }
h3 { margin: 16px 0 6px; font-size: 15px }
dl div { display: flex; justify-content: space-between; gap: 6px; border-bottom: 1px solid var(--line); padding: 3px 0 }
dd { text-align: right }
.steer { display: flex; justify-content: space-between; align-items: center; margin-top: 8px }
#yaw { accent-color: var(--green) }
.legend { display: flex; gap: 4px 12px }
.legend span:nth-child(1) { color: #086564 }
.legend span:nth-child(2) { color: #8d5900 }
.legend span:nth-child(3) { color: #384e91 }
.legend span:nth-child(4) { color: #b13036 }
#events { max-height: 10rem; overflow: auto; margin: 0; padding: 0; list-style: none }
#events button { width: 100%; text-align: left; padding: 4px 6px; font: 12px/1.5 Consolas,monospace }
#events button[aria-current=true] { border-color: #744191; color: #64337d }
.actions > *, #follow, #step { font-size: 13px }
.file { position: relative; overflow: hidden }
.file input { position: absolute; inset: 0; width: 100%; opacity: 0; cursor: pointer }
header { min-height: 54px }
.flight-layout {
  position: relative; display: block; height: calc(100dvh - 54px); max-width: none; margin: 0; padding: 0; isolation: isolate
}
.flight-layout .stage, #viewport { position: absolute; inset: 0; height: 100%; width: 100%; min-height: 0; border: 0 }
.stage > .bar { position: absolute; z-index: 2; top: calc(var(--flight-top, 0px) + 13px); right: 14px; gap: 8px }
.stage > .bar label { background: #f0f3ed; padding-left: 8px; border-radius: 4px }
.toolbar, .keys, #status { position: absolute; z-index: 2; left: 14px }
.toolbar { bottom: 43px; margin: 0 }
.keys, #status:not(:empty) { background: #f4f7f1f2; border-radius: 3px; padding: 4px 8px; right: auto; max-width: calc(100% - 28px) }
.keys { bottom: 10px }
#status { bottom: 92px }
#diagnostics { position: absolute; z-index: 3; top: calc(var(--flight-top, 0px) + 65px); right: 14px; bottom: auto;
  width: min(300px,calc(100% - 28px)); max-height: calc(100% - var(--flight-top, 0px) - 157px); overflow: auto;
  padding: 14px; background: #f4f7f1; border: 1px solid var(--line); border-radius: 5px }
#viewport:focus { outline-offset: -2px }
@media (max-width: 700px) {
  .stage > .bar { top: calc(var(--flight-top, 0px) + 50px); left: 10px; right: auto }
  .keys { font-size: 11px }
  .toolbar { bottom: 53px; left: 10px }
  .toolbar button { padding: 6px 9px }
  #diagnostics { top: calc(var(--flight-top, 0px) + 98px); max-height: calc(100% - var(--flight-top, 0px) - 192px) }
  #status { bottom: 98px }
}
`,s=`import {VERSION, SOURCE, commandSchema, createRuntime, FixedStepRunner, FLIGHT, NEUTRAL_INPUT} from 'jielliuq';
import {loadCourse} from './course.js';
import {showTerrain, updateView, draw, trailLength} from './view.js';

const el = id => document.getElementById(id);
const status = message => { el('status').textContent = message; };
el('version').textContent = 'LAB / ' + VERSION + ' · ' + Math.round(1 / FLIGHT.fixedDt) + ' Hz';

const runner = new FixedStepRunner(FLIGHT.fixedDt);
const keys = new Set();
let session, requestId = 0, busy = false, playing = false, lastFrame = 0;
let pending = 'none', inspect = false, located = null, dirty = true;
const setText = (id, value) => { if (el(id).textContent !== value) el(id).textContent = value; };
const meters = n => Number.isFinite(n) ? n.toFixed(2) + ' m' : '—';

for (const [id, label] of Object.entries({tick: 'Tick', distance: '中心距离', clearance: '机体净空',
  target: '目标中心距', radius: '机体半径', error: '约束误差', surface: '接触表面', blocked: '阻挡', profile: '配置'})) {
  const row = document.createElement('div'), term = document.createElement('dt'), value = document.createElement('dd');
  term.textContent = label;
  value.id = id;
  row.append(term, value);
  el('telemetry').append(row);
}

function refresh() {
  dirty = true;
  if (!session) return;
  const {state, trail, events} = session;
  setText('phase', state.phase);
  setText('speed', state.flight.speed.toFixed(1) + ' m/s');
  updateView(state, inspect, trail, located?.point);
  if (!inspect) return;
  setText('tick', String(state.tick));
  setText('distance', meters(state.contact?.distance));
  setText('clearance', meters(state.clearance));
  setText('error', meters(state.constraintError));
  setText('radius', meters(state.config?.bodyRadius ?? (state.contact && state.contact.distance - state.clearance)));
  setText('target', meters(state.config?.clearance));
  setText('profile', state.profile);
  setText('surface', state.contact?.surfaceId ?? '—');
  const hit = state.obstruction;
  setText('blocked', hit ? hit.surfaceId + ' · ' + (hit.fraction * 100).toFixed(1) + '%' : '—');
  if (session.renderedEvents !== events.length) {
    const list = el('events');
    if (!session.renderedEvents) list.replaceChildren();
    for (let i = session.renderedEvents ?? 0; i < events.length; i++) {
      const button = document.createElement('button');
      const {event, point} = events[i];
      button.textContent = event.tick + ' · ' + event.code + ' / ' + event.phase;
      button.dataset.index = String(i);
      button.disabled = !point;
      const item = document.createElement('li');
      item.append(button);
      list.prepend(item);
    }
    session.renderedEvents = events.length;
  }
}

function pause() {
  playing = false;
  pending = 'none';
  runner.reset();
  keys.clear();
  setText('play', '开始飞行');
}
function togglePlay() {
  if (busy || !session) return;
  if (playing) return pause();
  playing = true;
  lastFrame = performance.now();
  setText('play', '暂停');
  el('viewport').focus({preventScroll: true});
}
function clearLocation() {
  located?.button.removeAttribute('aria-current');
  located = null;
  el('follow').hidden = true;
}
el('events').onclick = event => {
  const button = event.target.closest('button');
  if (!button || !session) return;
  clearLocation();
  located = {point: session.events[Number(button.dataset.index)].point, button};
  button.setAttribute('aria-current', 'true');
  el('follow').hidden = false;
  refresh();
};
el('follow').onclick = () => { clearLocation(); refresh(); };
function toggleInspect() {
  inspect = !inspect;
  if (!inspect) {
    clearLocation();
    if (el('diagnostics').contains(document.activeElement)) el('inspect').focus();
  }
  el('diagnostics').hidden = !inspect;
  el('inspect').setAttribute('aria-expanded', String(inspect));
  refresh();
}
el('inspect').onclick = toggleInspect;
new ResizeObserver(() => { dirty = true; }).observe(el('viewport'));

async function getCourse(name) {
  if (session?.course.name === name) return session.course;
  if (name === 'local') throw Error('请先载入相同的本地 GLB');
  return loadCourse({course: name});
}

function makeSession(course, config, initial = course.initial) {
  const sim = createRuntime({world: course.world, initial, config});
  const state = sim.observe();
  return {course, sim, config, state, events: [], trail: [state.flight.position], sequence: 0};
}
function check(result) {
  if (!result.ok) throw Error(result.error.code + ' · ' + result.error.message);
  return result;
}
function appendPoint(trail, point) {
  trail.push(point);
  if (trail.length > trailLength) trail.shift();
}
function restore(candidate, replay) {
  check(candidate.sim.runReplay(replay));
  const verified = candidate.sim.exportReplay();
  let point = verified.initial.spawn.position;
  candidate.trail = [point];
  candidate.importedIds = new Set();
  for (const {command, receipt, trace} of verified.commands) {
    candidate.importedIds.add(command.commandId);
    // A blocked tick may emit an event at the previous committed position.
    const before = point;
    for (const sample of trace) {
      point = {x: sample[0], y: sample[1], z: sample[2]};
      appendPoint(candidate.trail, point);
    }
    for (const event of receipt.events) {
      const sample = trace[event.tick - command.expectedTick - 1];
      candidate.events.push({event, point: sample ? {x: sample[0], y: sample[1], z: sample[2]} : before});
    }
  }
  candidate.sequence = verified.commands.length;
  candidate.state = candidate.sim.observe();
}
function commit(candidate) {
  if (candidate.course !== session?.course) showTerrain(candidate.course.colliders, candidate.course.name, candidate.course.visual);
  session = candidate;
  el('yaw').value = 0;
  el('course').value = session.course.name;
  clearLocation();
  refresh();
}
function setBusy(value) {
  busy = value;
  for (const id of ['play', 'step', 'reset', 'capture', 'release', 'failure']) el(id).disabled = value || !session;
}

// All scene changes and file reads share one generation, including rejected requests.
async function replaceSession(getCandidate) {
  const id = ++requestId;
  pause();
  setBusy(true);
  status('加载中…');
  try {
    const {candidate, message} = await getCandidate(() => id === requestId);
    if (id !== requestId) return;
    commit(candidate);
    status(message);
    return true;
  } catch (error) {
    if (id !== requestId) return;
    if (session) el('course').value = session.course.name;
    status('载入失败 · ' + error.message);
  } finally {
    if (id === requestId) setBusy(false);
  }
}
function load(name) {
  return replaceSession(async current => {
    const course = await getCourse(name);
    return current() ? {candidate: makeSession(course), message: ''} : {};
  });
}
el('course').onchange = () => load(el('course').value);
el('file').onchange = () => {
  const file = el('file').files[0];
  el('file').value = '';
  if (!file) return;
  replaceSession(async current => {
    const data = JSON.parse(await file.text());
    if (!current()) return {};
    const course = await getCourse(data.course);
    if (!current()) return {};
    const candidate = makeSession(course, data.config);
    restore(candidate, data.replay);
    return {candidate, message: '回放已核对至 tick ' + candidate.state.tick};
  });
};

function commandFor(target, input, ticks = 1) {
  const {episodeId, worldEpoch, tick} = target.state;
  let commandId;
  do { commandId = 'lab-' + tick + '-' + (++target.sequence); } while (target.importedIds?.has(commandId));
  return {schemaVersion: commandSchema.properties.schemaVersion.const, episodeId, worldEpoch, expectedTick: tick,
    commandId, ticks, input};
}
function axis(positive, negative) {
  return Number(positive.some(key => keys.has(key))) - Number(negative.some(key => keys.has(key)));
}
function step(surface = 'none') {
  if (busy || !session) return false;
  const yaw = keys.has('KeyQ') || keys.has('KeyE') ? axis(['KeyQ'], ['KeyE']) : Number(el('yaw').value);
  const input = {surface, pitch: axis(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']),
    roll: axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']), yaw,
    boost: keys.has('ShiftLeft') || keys.has('ShiftRight')};
  try {
    const result = check(session.sim.step(commandFor(session, input)));
    session.state = session.sim.observe();
    const point = session.state.flight.position;
    if (result.executed) appendPoint(session.trail, point);
    for (const event of result.events) session.events.push({event, point});
    if (!result.blocked) return true;
    status(result.blocked + ' · 已暂停于 tick ' + session.state.tick);
  } catch (error) {
    status(error.message);
  }
  pause();
  return false;
}
function surface(action) {
  if (busy || !session) return;
  if (playing) pending = action;
  else { step(action); refresh(); }
}
el('capture').onclick = () => surface('capture');
el('release').onclick = () => surface('release');
el('play').onclick = togglePlay;
el('step').onclick = () => {
  if (playing) pause();
  step();
  refresh();
};
el('reset').onclick = () => {
  pause();
  commit(makeSession(session.course, session.config));
  status('');
};

const movementKeys = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
window.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
      event.target.closest?.('#editor, input:not([type=range]), textarea, [contenteditable=true]')) return;
  const code = event.code;
  if (event.target.matches?.('select, input[type=range]') && (code.startsWith('Arrow') || code === 'Space')) return;
  if (movementKeys.has(code)) {
    if (!busy) keys.add(code);
  } else if (['KeyI', 'KeyC', 'KeyR', 'Space'].includes(code)) {
    if (code === 'Space' && event.target.closest?.('button')) return;
    if (!event.repeat) {
      if (code === 'KeyI') toggleInspect();
      if (code === 'Space') togglePlay();
      if (code === 'KeyC') surface('capture');
      if (code === 'KeyR') surface('release');
    }
  } else return;
  event.preventDefault();
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function save(name, data) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], {type: 'application/json'}));
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
el('record').onclick = () => session && save('jielliuq-input.json', {
  course: session.course.name, config: session.config, replay: session.sim.exportReplay()});
el('report').onclick = () => session && save('jielliuq-report.json', {
  course: session.course.name, version: VERSION, source: SOURCE, runtime: navigator.userAgent,
  state: session.state, events: session.events.map(({event}) => event)});
el('failure').onclick = () => replaceSession(async () => {
  const {course, config} = session;
  const initial = {...course.initial, episodeId: 'timeout',
    spawn: {...course.initial.spawn, position: {x: 1200, y: 0, z: 42}}};
  const candidate = makeSession(course, config, initial);
  for (const surface of ['capture', 'none']) {
    check(candidate.sim.step(commandFor(candidate, {...NEUTRAL_INPUT, surface}, 120)));
    candidate.state = candidate.sim.observe();
  }
  restore(candidate, candidate.sim.exportReplay());
  return {candidate, message: '已重放捕获超时 · ' + candidate.events.at(-1)?.event.code};
});

function frame(now) {
  if (playing) {
    runner.advance((now - lastFrame) / 1000, () => {
      const action = pending;
      pending = 'none';
      return step(action);
    });
    lastFrame = now;
    refresh();
  }
  if (dirty) { draw(); dirty = false; }
  requestAnimationFrame(frame);
}
export function applyProject(project, bytes) {
  return replaceSession(async () => ({
    candidate: makeSession(await loadCourse(project, bytes), project.config), message: ''
  }));
}
export {togglePlay};
requestAnimationFrame(frame);
`,c=`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>界流 · Surface Flight Lab</title>
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='%23ff7449' d='M16 2 30 29 16 23 2 29Z'/%3E%3C/svg%3E">

</head>
<body>
  <header><h1>界流 <span>Three.js Starter</span></h1><span id="version"></span></header>
  <div id="app"></div>
  <script type="module" src="./start.js"><\/script>
</body>
</html>
`,l=`{
  "name": "jielliuq-three-starter",
  "version": "0.10.0",
  "private": true,
  "type": "module",
  "license": "AGPL-3.0-only",
  "scripts": {
    "dev": "vite",
    "build": "vite build --base ./",
    "preview": "vite preview"
  },
  "dependencies": {
    "jielliuq": "file:vendor/jielliuq-0.10.0.tgz",
    "three": "0.187.0"
  },
  "devDependencies": {
    "vite": "8.3.8"
  }
}
`,u=`{
  "course": "gallery",
  "asset": "./worlds/glide-gallery.glb",
  "collisionMeshes": [
    "glide-gallery"
  ],
  "config": {
    "version": "0.2",
    "bodyRadius": 3.2,
    "clearance": 6,
    "cruiseSpeed": 66,
    "boostSpeed": 102,
    "captureAcceleration": 260,
    "emergencyAcceleration": 560
  }
}
`,d=`import './flight.css';
import markup from './flight.html?raw';
import project from './project.json';
document.getElementById('app').innerHTML = markup;
const {applyProject} = await import('./flight.js');
document.querySelector('#course').closest('label').hidden = true;
await applyProject(project);
`,f=`import * as T from 'three';

const viewport = document.getElementById('viewport');
const scene = new T.Scene();
scene.background = new T.Color(0xd9e7df);
scene.fog = new T.FogExp2(0xd9e7df, .003);
const camera = new T.PerspectiveCamera(50, 1, .1, 1500);
// A swept wing inside the default body envelope. The dark spine marks forward.
const wing = new T.BufferGeometry();
wing.setAttribute('position', new T.Float32BufferAttribute([
  0, 0, -3.1,  -2.85, 0, 1.4,  0, .55, 1,  2.85, 0, 1.4,  0, -.22, 1,
], 3));
wing.setIndex([0, 1, 2, 0, 2, 3, 0, 4, 1, 0, 3, 4, 1, 4, 2, 2, 4, 3]);
wing.computeVertexNormals();
const plane = new T.Mesh(wing, new T.MeshStandardMaterial({color: 0xff7449, flatShading: true, side: T.DoubleSide}));
const spine = new T.Mesh(new T.SphereGeometry(1, 12, 8), new T.MeshStandardMaterial({color: 0x244541}));
spine.position.set(0, .31, -.2);
spine.scale.set(.33, .38, 1.5);
plane.add(spine);
const sun = new T.DirectionalLight(0xfff9eb, 2.3);
sun.position.set(70, 100, 120);
const ground = new T.GridHelper(1400, 140, 0x52796c, 0x9db6a7);
ground.position.y = -28;
scene.add(plane, sun, new T.HemisphereLight(0xfff8e5, 0x526c68, 2), ground);

let renderer;
try {
  renderer = new T.WebGLRenderer({antialias: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  viewport.append(renderer.domElement);
} catch {
  document.getElementById('render-note').hidden = false;
}

let terrain = new T.Group();
export function showTerrain(colliders, name, visual) {
  const next = new T.Group();
  if (visual) next.add(visual);
  for (const collider of visual ? [] : colliders) {
    const mesh = new T.Mesh(collider.geometry,
      new T.MeshStandardMaterial({color: 0x71988a, side: T.DoubleSide, flatShading: true}));
    if (collider.matrix) mesh.applyMatrix4(collider.matrix);
    const edges = new T.LineSegments(name === 'wall' ? new T.EdgesGeometry(mesh.geometry, 1) : new T.WireframeGeometry(mesh.geometry),
      new T.LineBasicMaterial({color: 0x42695f, transparent: true, opacity: .42}));
    mesh.add(edges);
    next.add(mesh);
  }
  if (name === 'wall') {
    const grid = new T.GridHelper(650, 65, 0x3c6158, 0x55786d);
    grid.rotation.x = Math.PI / 2;
    grid.position.z = .02;
    next.add(grid);
  }
  scene.remove(terrain);
  terrain.traverse(node => { node.geometry?.dispose();
    for (const material of [].concat(node.material ?? [])) {
      for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
      material.dispose();
    } });
  terrain = next;
  scene.add(terrain);
}

const guides = new T.Group();
scene.add(guides);
function marker(radius, color, wireframe = false) {
  const mesh = new T.Mesh(new T.SphereGeometry(radius, 16, 12),
    new T.MeshBasicMaterial({color, wireframe, depthTest: false, depthWrite: false}));
  mesh.renderOrder = 2;
  guides.add(mesh);
  return mesh;
}
const contact = marker(.55, 0x006360);
const envelope = new T.Group();
guides.add(envelope);
const ringPoints = Array.from({length: 64}, (_, i) => {
  const angle = i * 2 * Math.PI / 64;
  return new T.Vector3(Math.cos(angle), Math.sin(angle), 0);
});
const ringGeometry = new T.BufferGeometry().setFromPoints(ringPoints);
const ringMaterial = new T.LineBasicMaterial({color: 0xb77600, depthTest: false, depthWrite: false});
for (const rotation of [[0, 0, 0], [Math.PI / 2, 0, 0], [0, Math.PI / 2, 0]]) {
  const ring = new T.LineLoop(ringGeometry, ringMaterial);
  ring.rotation.set(...rotation);
  ring.renderOrder = 2;
  envelope.add(ring);
}
const obstruction = marker(.85, 0xd52c48);
const eventMarker = marker(1, 0x9138b7, true);
const direction = new T.Vector3();
const normal = new T.ArrowHelper(new T.Vector3(0, 1, 0), new T.Vector3(), 8, 0x006360, 2, 1);
normal.traverse(node => {
  if (node.material) { node.material.depthTest = false; node.material.depthWrite = false; node.renderOrder = 3; }
});
guides.add(normal);
function line(color, capacity) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(capacity * 3), 3));
  geometry.setDrawRange(0, 0);
  const result = new T.Line(geometry, new T.LineBasicMaterial({color, depthTest: false, depthWrite: false}));
  result.frustumCulled = false;
  result.renderOrder = 2;
  guides.add(result);
  return result;
}
const gap = line(0xb77600, 4);
const dimensionOffset = new T.Vector3();
const dimensionStart = new T.Vector3(), dimensionEnd = new T.Vector3();
const worldX = new T.Vector3(1, 0, 0);
export const trailLength = 240;
const path = line(0x425fba, trailLength);
function setPoints(line, points) {
  const positions = line.geometry.attributes.position;
  points.forEach(({x, y, z}, i) => positions.setXYZ(i, x, y, z));
  positions.needsUpdate = true;
  line.geometry.setDrawRange(0, points.length);
}

const chase = new T.Vector3();
const offset = new T.Vector3();
const look = new T.Vector3();
export function updateView(state, inspect, trail, located) {
  const {position, attitude} = state.flight;
  plane.position.copy(position);
  plane.rotation.set(attitude.pitch, attitude.yaw, attitude.roll, 'YXZ');
  guides.visible = inspect;
  const hit = state.contact;
  if (inspect) {
    const radius = state.config?.bodyRadius ?? (hit && hit.distance - state.clearance);
    envelope.visible = Number.isFinite(radius);
    envelope.position.copy(position);
    if (envelope.visible) envelope.scale.setScalar(radius);
    contact.visible = gap.visible = Boolean(hit);
    normal.visible = Boolean(hit?.contact?.normal);
    if (hit) {
      contact.position.copy(hit.point);
      direction.subVectors(position, hit.point).normalize();
      const hullPoint = offset.copy(position).addScaledVector(direction, -radius);
      dimensionOffset.crossVectors(direction, Math.abs(direction.y) < .8 ? T.Object3D.DEFAULT_UP : worldX)
        .normalize().multiplyScalar(.85);
      setPoints(gap, [hit.point, dimensionStart.copy(hit.point).add(dimensionOffset),
        dimensionEnd.copy(hullPoint).add(dimensionOffset), hullPoint]);
      if (normal.visible) {
        normal.position.copy(hit.point);
        normal.setDirection(direction.copy(hit.contact.normal).normalize());
      }
    }
    obstruction.visible = Boolean(state.obstruction?.point);
    if (obstruction.visible) obstruction.position.copy(state.obstruction.point);
    eventMarker.visible = Boolean(located);
    if (located) eventMarker.position.copy(located);
    setPoints(path, trail);
  }
  look.copy(inspect && located ? located : position);
  chase.set(14, 10, 26).applyAxisAngle(T.Object3D.DEFAULT_UP, attitude.yaw).add(look);
  if (hit?.contact?.normal && !located) {
    direction.copy(hit.contact.normal).normalize();
    const distance = offset.subVectors(chase, hit.point).dot(direction);
    if (distance < 3) chase.addScaledVector(direction, 3 - distance);
  }
  camera.position.copy(chase);
  camera.lookAt(look);
}

export function draw() {
  if (!renderer) return;
  const {clientWidth: width, clientHeight: height} = viewport;
  const ratio = renderer.getPixelRatio();
  if (renderer.domElement.width !== Math.floor(width * ratio) ||
      renderer.domElement.height !== Math.floor(height * ratio)) {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  renderer.render(scene, camera);
}
`,p=Uint8Array,m=Uint16Array,h=Int32Array,g=new p([0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0,0,0,0]),_=new p([0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13,0,0]),v=new p([16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15]),y=function(e,t){for(var n=new m(31),r=0;r<31;++r)n[r]=t+=1<<e[r-1];for(var i=new h(n[30]),r=1;r<30;++r)for(var a=n[r];a<n[r+1];++a)i[a]=a-n[r]<<5|r;return{b:n,r:i}},b=y(g,2),x=b.b,S=b.r;x[28]=258,S[258]=28;var C=y(_,0);C.b;for(var w=C.r,T=new m(32768),E=0;E<32768;++E){var D=(E&43690)>>1|(E&21845)<<1;D=(D&52428)>>2|(D&13107)<<2,D=(D&61680)>>4|(D&3855)<<4,T[E]=((D&65280)>>8|(D&255)<<8)>>1}for(var O=(function(e,t,n){for(var r=e.length,i=0,a=new m(t);i<r;++i)e[i]&&++a[e[i]-1];var o=new m(t);for(i=1;i<t;++i)o[i]=o[i-1]+a[i-1]<<1;var s;if(n){s=new m(1<<t);var c=15-t;for(i=0;i<r;++i)if(e[i])for(var l=i<<4|e[i],u=t-e[i],d=o[e[i]-1]++<<u,f=d|(1<<u)-1;d<=f;++d)s[T[d]>>c]=l}else for(s=new m(r),i=0;i<r;++i)e[i]&&(s[i]=T[o[e[i]-1]++]>>15-e[i]);return s}),k=new p(288),E=0;E<144;++E)k[E]=8;for(var E=144;E<256;++E)k[E]=9;for(var E=256;E<280;++E)k[E]=7;for(var E=280;E<288;++E)k[E]=8;for(var A=new p(32),E=0;E<32;++E)A[E]=5;var j=O(k,9,0),M=O(A,5,0),N=function(e){return(e+7)/8|0},ee=function(e,t,n){return(t==null||t<0)&&(t=0),(n==null||n>e.length)&&(n=e.length),new p(e.subarray(t,n))},P=[`unexpected EOF`,`invalid block type`,`invalid length/literal`,`invalid distance`,`stream finished`,`no stream handler`,,`no callback`,`invalid UTF-8 data`,`extra field too long`,`date not in range 1980-2099`,`filename too long`,`stream finishing`,`invalid zip data`],F=function(e,t,n){var r=Error(t||P[e]);if(r.code=e,Error.captureStackTrace&&Error.captureStackTrace(r,F),!n)throw r;return r},I=function(e,t,n){n<<=t&7;var r=t/8|0;e[r]|=n,e[r+1]|=n>>8},L=function(e,t,n){n<<=t&7;var r=t/8|0;e[r]|=n,e[r+1]|=n>>8,e[r+2]|=n>>16},R=function(e,t){for(var n=[],r=0;r<e.length;++r)e[r]&&n.push({s:r,f:e[r]});var i=n.length,a=n.slice();if(!i)return{t:H,l:0};if(i==1){var o=new p(n[0].s+1);return o[n[0].s]=1,{t:o,l:1}}n.sort(function(e,t){return e.f-t.f}),n.push({s:-1,f:25001});var s=n[0],c=n[1],l=0,u=1,d=2;for(n[0]={s:-1,f:s.f+c.f,l:s,r:c};u!=i-1;)s=n[n[l].f<n[d].f?l++:d++],c=n[l!=u&&n[l].f<n[d].f?l++:d++],n[u++]={s:-1,f:s.f+c.f,l:s,r:c};for(var f=a[0].s,r=1;r<i;++r)a[r].s>f&&(f=a[r].s);var h=new m(f+1),g=z(n[u-1],h,0);if(g>t){var r=0,_=0,v=g-t,y=1<<v;for(a.sort(function(e,t){return h[t.s]-h[e.s]||e.f-t.f});r<i;++r){var b=a[r].s;if(h[b]>t)_+=y-(1<<g-h[b]),h[b]=t;else break}for(_>>=v;_>0;){var x=a[r].s;h[x]<t?_-=1<<t-h[x]++-1:++r}for(;r>=0&&_;--r){var S=a[r].s;h[S]==t&&(--h[S],++_)}g=t}return{t:new p(h),l:g}},z=function(e,t,n){return e.s==-1?Math.max(z(e.l,t,n+1),z(e.r,t,n+1)):t[e.s]=n},B=function(e){for(var t=e.length;t&&!e[--t];);for(var n=new m(++t),r=0,i=e[0],a=1,o=function(e){n[r++]=e},s=1;s<=t;++s)if(e[s]==i&&s!=t)++a;else{if(!i&&a>2){for(;a>138;a-=138)o(32754);a>2&&(o(a>10?a-11<<5|28690:a-3<<5|12305),a=0)}else if(a>3){for(o(i),--a;a>6;a-=6)o(8304);a>2&&(o(a-3<<5|8208),a=0)}for(;a--;)o(i);a=1,i=e[s]}return{c:n.subarray(0,r),n:t}},V=function(e,t){for(var n=0,r=0;r<t.length;++r)n+=e[r]*t[r];return n},te=function(e,t,n){var r=n.length,i=N(t+2);e[i]=r&255,e[i+1]=r>>8,e[i+2]=e[i]^255,e[i+3]=e[i+1]^255;for(var a=0;a<r;++a)e[i+a+4]=n[a];return(i+4+r)*8},ne=function(e,t,n,r,i,a,o,s,c,l,u){I(t,u++,n),++i[256];for(var d=R(i,15),f=d.t,p=d.l,h=R(a,15),y=h.t,b=h.l,x=B(f),S=x.c,C=x.n,w=B(y),T=w.c,E=w.n,D=new m(19),N=0;N<S.length;++N)++D[S[N]&31];for(var N=0;N<T.length;++N)++D[T[N]&31];for(var ee=R(D,7),P=ee.t,F=ee.l,z=19;z>4&&!P[v[z-1]];--z);var ne=l+5<<3,re=V(i,k)+V(a,A)+o,H=V(i,f)+V(a,y)+o+14+3*z+V(D,P)+2*D[16]+3*D[17]+7*D[18];if(c>=0&&ne<=re&&ne<=H)return te(t,u,e.subarray(c,c+l));var U,W,G,K;if(I(t,u,1+(H<re)),u+=2,H<re){U=O(f,p,0),W=f,G=O(y,b,0),K=y;var ie=O(P,F,0);I(t,u,C-257),I(t,u+5,E-1),I(t,u+10,z-4),u+=14;for(var N=0;N<z;++N)I(t,u+3*N,P[v[N]]);u+=3*z;for(var q=[S,T],J=0;J<2;++J)for(var Y=q[J],N=0;N<Y.length;++N){var X=Y[N]&31;I(t,u,ie[X]),u+=P[X],X>15&&(I(t,u,Y[N]>>5&127),u+=Y[N]>>12)}}else U=j,W=k,G=M,K=A;for(var N=0;N<s;++N){var Z=r[N];if(Z>255){var X=Z>>18&31;L(t,u,U[X+257]),u+=W[X+257],X>7&&(I(t,u,Z>>23&31),u+=g[X]);var Q=Z&31;L(t,u,G[Q]),u+=K[Q],Q>3&&(L(t,u,Z>>5&8191),u+=_[Q])}else L(t,u,U[Z]),u+=W[Z]}return L(t,u,U[256]),u+W[256]},re=new h([65540,131080,131088,131104,262176,1048704,1048832,2114560,2117632]),H=new p(0),U=function(e,t,n,r,i,a){var o=a.z||e.length,s=new p(r+o+5*(1+Math.ceil(o/7e3))+i),c=s.subarray(r,s.length-i),l=a.l,u=(a.r||0)&7;if(t){u&&(c[0]=a.r>>3);for(var d=re[t-1],f=d>>13,v=d&8191,y=(1<<n)-1,b=a.p||new m(32768),x=a.h||new m(y+1),C=Math.ceil(n/3),T=2*C,E=function(t){return(e[t]^e[t+1]<<C^e[t+2]<<T)&y},D=new h(25e3),O=new m(288),k=new m(32),A=0,j=0,M=a.i||0,P=0,F=a.w||0,I=0;M+2<o;++M){var L=E(M),R=M&32767,z=x[L];if(b[R]=z,x[L]=R,F<=M){var B=o-M;if((A>7e3||P>24576)&&(B>423||!l)){u=ne(e,c,0,D,O,k,j,P,I,M-I,u),P=A=j=0,I=M;for(var V=0;V<286;++V)O[V]=0;for(var V=0;V<30;++V)k[V]=0}var H=2,U=0,W=v,G=R-z&32767;if(B>2&&L==E(M-G))for(var K=Math.min(f,B)-1,ie=Math.min(32767,M),q=Math.min(258,B);G<=ie&&--W&&R!=z;){if(e[M+H]==e[M+H-G]){for(var J=0;J<q&&e[M+J]==e[M+J-G];++J);if(J>H){if(H=J,U=G,J>K)break;for(var Y=Math.min(G,J-2),X=0,V=0;V<Y;++V){var Z=M-G+V&32767,Q=Z-b[Z]&32767;Q>X&&(X=Q,z=Z)}}}R=z,z=b[R],G+=R-z&32767}if(U){D[P++]=268435456|S[H]<<18|w[U];var $=S[H]&31,ae=w[U]&31;j+=g[$]+_[ae],++O[257+$],++k[ae],F=M+H,++A}else D[P++]=e[M],++O[e[M]]}}for(M=Math.max(M,F);M<o;++M)D[P++]=e[M],++O[e[M]];u=ne(e,c,l,D,O,k,j,P,I,M-I,u),l||(a.r=u&7|c[u/8|0]<<3,u-=7,a.h=x,a.p=b,a.i=M,a.w=F)}else{for(var M=a.w||0;M<o+l;M+=65535){var oe=M+65535;oe>=o&&(c[u/8|0]=l,oe=o),u=te(c,u+1,e.subarray(M,oe))}a.i=o}return ee(s,0,r+N(u)+i)},W=(function(){for(var e=new Int32Array(256),t=0;t<256;++t){for(var n=t,r=9;--r;)n=(n&1&&-306674912)^n>>>1;e[t]=n}return e})(),G=function(){var e=-1;return{p:function(t){for(var n=e,r=0;r<t.length;++r)n=W[n&255^t[r]]^n>>>8;e=n},d:function(){return~e}}},K=function(e,t,n,r,i){if(!i&&(i={l:1},t.dictionary)){var a=t.dictionary.subarray(-32768),o=new p(a.length+e.length);o.set(a),o.set(e,a.length),e=o,i.w=a.length}return U(e,t.level==null?6:t.level,t.mem==null?i.l?Math.ceil(Math.max(8,Math.min(13,Math.log(e.length)))*1.5):20:12+t.mem,n,r,i)},ie=function(e,t){var n={};for(var r in e)n[r]=e[r];for(var r in t)n[r]=t[r];return n},q=function(e,t,n){for(;n;++t)e[t]=n,n>>>=8};function J(e,t){return K(e,t||{},0,0)}var Y=function(e,t,n,r){for(var i in e){var a=e[i],o=t+i,s=r;Array.isArray(a)&&(s=ie(r,a[1]),a=a[0]),ArrayBuffer.isView(a)?n[o]=[a,s]:(n[o+=`/`]=[new p(0),s],Y(a,o,n,r))}},X=typeof TextEncoder<`u`&&new TextEncoder,Z=typeof TextDecoder<`u`&&new TextDecoder;try{Z.decode(H,{stream:!0})}catch{}function Q(e,t){if(t){for(var n=new p(e.length),r=0;r<e.length;++r)n[r]=e.charCodeAt(r);return n}if(X)return X.encode(e);for(var i=e.length,a=new p(e.length+(e.length>>1)),o=0,s=function(e){a[o++]=e},r=0;r<i;++r){if(o+5>a.length){var c=new p(o+8+(i-r<<1));c.set(a),a=c}var l=e.charCodeAt(r);l<128||t?s(l):l<2048?(s(192|l>>6),s(128|l&63)):l>55295&&l<57344?(l=65536+(l&0xffc00)|e.charCodeAt(++r)&1023,s(240|l>>18),s(128|l>>12&63),s(128|l>>6&63),s(128|l&63)):(s(224|l>>12),s(128|l>>6&63),s(128|l&63))}return ee(a,0,o)}var $=function(e){var t=0;if(e)for(var n in e){var r=e[n].length;r>65535&&F(9),t+=r+4}return t},ae=function(e,t,n,r,i,a,o,s){var c=r.length,l=n.extra,u=s&&s.length,d=$(l);q(e,t,o==null?67324752:33639248),t+=4,o!=null&&(e[t++]=20,e[t++]=n.os),e[t]=20,t+=2,e[t++]=n.flag<<1|(a<0&&8),e[t++]=i&&8,e[t++]=n.compression&255,e[t++]=n.compression>>8;var f=new Date(n.mtime==null?Date.now():n.mtime),p=f.getFullYear()-1980;if((p<0||p>119)&&F(10),q(e,t,p<<25|f.getMonth()+1<<21|f.getDate()<<16|f.getHours()<<11|f.getMinutes()<<5|f.getSeconds()>>1),t+=4,a!=-1&&(q(e,t,n.crc),q(e,t+4,a<0?-a-2:a),q(e,t+8,n.size)),q(e,t+12,c),q(e,t+14,d),t+=16,o!=null&&(q(e,t,u),q(e,t+6,n.attrs),q(e,t+10,o),t+=14),e.set(r,t),t+=c,d)for(var m in l){var h=l[m],g=h.length;q(e,t,+m),q(e,t+2,g),e.set(h,t+4),t+=4+g}return u&&(e.set(s,t),t+=u),t},oe=function(e,t,n,r,i){q(e,t,0x6054b50),q(e,t+8,n),q(e,t+10,n),q(e,t+12,r),q(e,t+16,i)};function se(e,t){t||={};var n={},r=[];Y(e,``,n,t);var i=0,a=0;for(var o in n){var s=n[o],c=s[0],l=s[1],u=l.level==0?0:8,d=Q(o),f=d.length,m=l.comment,h=m&&Q(m),g=h&&h.length,_=$(l.extra);f>65535&&F(11);var v=u?J(c,l):c,y=v.length,b=G();b.p(c),r.push(ie(l,{size:c.length,crc:b.d(),c:v,f:d,m:h,u:f!=o.length||h&&m.length!=g,o:i,compression:u})),i+=30+f+_+y,a+=76+2*(f+_)+(g||0)+y}for(var x=new p(a+22),S=i,C=a-i,w=0;w<r.length;++w){var d=r[w];ae(x,d.o,d,d.f,d.u,d.c.length);var T=30+d.f.length+$(d.extra);x.set(d.c,d.o+T),ae(x,i,d,d.f,d.u,d.c.length,d.o,d.m),i+=16+T+(d.m?d.m.length:0)}return oe(x,i,r.length,C,S),x}var ce={name:`jielliuq`,version:`0.10.0`,description:`Fixed-step spatial motion on static, streamed and rigid surfaces`,license:`AGPL-3.0-only`,type:`module`,repository:`github:styayur/Jielliuq`,exports:{".":{types:`./dist/index.d.ts`,import:`./dist/index.js`},"./three":{types:`./dist/three.d.ts`,import:`./dist/three.js`}},files:[`dist`,`src`,`schema`,`CREDITS.md`,`LICENSE`,`README.md`,`docs`,`examples/geometric`,`AGENTS.md`,`llms.txt`,`README.zh-CN.md`,`CHANGELOG.md`,`scripts/identity.mjs`,`scripts/schema.mjs`,`tsconfig.json`],scripts:{build:`node scripts/identity.mjs && tsc -p tsconfig.json && node scripts/schema.mjs`,test:`vitest run tests/unit`,"build:lab":`vite build examples/lab --base ./ --outDir ../../modelscope-upload --emptyOutDir && python scripts/site-assets.py`,lab:`npm run build:lab && vite preview examples/lab --outDir ../../modelscope-upload`,"verify:worlds":`node verification/verify-worlds.mjs`,agent:`node examples/agent-test/demo.mjs`},dependencies:{three:`0.187.0`,"three-mesh-bvh":`0.10.0`,"@types/three":`0.187.0`},devDependencies:{"@playwright/test":`1.65.1`,"@types/node":`26.6.11`,typescript:`7.0.2`,vite:`8.4.0`,vitest:`5.1.2`}},le=[`index.html`,`start.js`,`flight.html`,`flight.js`,`view.js`,`flight.css`,`course.js`,`package.json`,`project.json`,`README.md`],ue=[`worlds/glide-gallery.glb`,`LICENSE.txt`,`CREDITS.md`,`three-LICENSE.txt`,`three-mesh-bvh-LICENSE.txt`],de=`vendor/jielliuq-`+ce.version+`.tgz`,fe=Object.assign({"./starter/README.md":i,"./starter/course.js":a,"./starter/flight.css":o,"./starter/flight.html":e,"./starter/flight.js":s,"./starter/index.html":c,"./starter/package.json":l,"./starter/project.json":u,"./starter/start.js":d,"./starter/view.js":f}),pe={bodyRadius:`机体半径 (m)`,clearance:`目标中心距 (m)`,cruiseSpeed:`巡航速度 (m/s)`,boostSpeed:`加速速度 (m/s)`,captureAcceleration:`捕获加速度 (m/s²)`,emergencyAcceleration:`应急加速度 (m/s²)`};function me(e,t,n){let r=URL.createObjectURL(new Blob([t],{type:n}));Object.assign(document.createElement(`a`),{href:r,download:e}).click(),setTimeout(()=>URL.revokeObjectURL(r),1e3)}async function he(e,t){let n={};for(let e of le)n[e]=Q(fe[`./starter/`+e]);return n[`project.json`]=Q(JSON.stringify(e,null,2)+`
`),await Promise.all([...ue,de].map(async e=>{let t=await fetch(`./`+e);if(!t.ok)throw Error(e+` HTTP `+t.status);let r=new Uint8Array(await t.arrayBuffer());if(e===de&&(r[0]!==31||r[1]!==139))throw Error(`缺少 `+de);n[e===de?e:`public/`+e]=r})),t&&(n[`public/worlds/import.glb`]=new Uint8Array(t)),se(n)}async function ge({applyProject:e,togglePlay:i}){let a=document.createElement(`form`);a.id=`editor`,document.querySelector(`#app`).prepend(a),document.querySelector(`#course`).closest(`label`).hidden=!0;let o=(e,t,n=``)=>`<label>${t}<input type="number" step="any" name="${e}" value="${n}"></label>`;a.innerHTML=`<h2>在线构建器</h2>
    <label>试飞场景<select name="course"><option value="gallery">起伏拱廊</option><option value="wall">有限平墙</option><option value="local">本地静态 GLB</option></select></label>
    <label hidden id="local-file">场景文件<input name="asset" type="file" accept=".glb,model/gltf-binary"></label>
    <label id="layers">碰撞 mesh（留空使用全部，多项用逗号分隔）<input name="meshes"></label>
    <fieldset><legend>运动参数</legend><div class="fields">${Object.entries(pe).map(([e,n])=>o(e,n,t[e])).join(``)}</div></fieldset>
    <details><summary>出生位置与姿态</summary><div class="fields">
    ${[`X (m)`,`Y (m)`,`Z (m)`,`偏航 (rad)`,`俯仰 (rad)`,`初速 (m/s)`].map((e,t)=>o([`x`,`y`,`z`,`yaw`,`pitch`,`speed`][t],e)).join(``)}</div></details>
    <div class="actions"><button type="submit" class="primary" value="fly">应用并试飞</button>
    <button type="submit" value="json">下载 JSON</button><button type="submit" value="zip">下载源码 ZIP</button></div>
    <p id="builder-status" role="status"></p>`;let s=a.elements,c=document.querySelector(`#builder-status`),l;function u(){let e=s.course.value,t=r(e);a.querySelector(`#local-file`).hidden=e!==`local`,s.meshes.placeholder=e===`local`?`全部静态网格`:`glide-gallery`,a.querySelector(`#layers`).hidden=e===`wall`,s.meshes.value=e===`gallery`?`glide-gallery`:``;for(let[e,n]of Object.entries({...t.position,yaw:t.yaw,pitch:0,speed:t.speed}))s[e].value=``,s[e].placeholder=String(n)}function d(){let e=s.course.value,t=s.meshes.value.split(`,`).map(e=>e.trim()).filter(Boolean),i=Object.fromEntries(Object.keys(pe).map(e=>[e,s[e].valueAsNumber])),a=n(i),o=r(e);for(let e of[`x`,`y`,`z`,`yaw`,`pitch`,`speed`])s[e].value!==``&&((e in o.position?o.position:o)[e]=s[e].valueAsNumber);return{course:e,...e!==`wall`&&{asset:e===`local`?`./worlds/import.glb`:`./worlds/glide-gallery.glb`,collisionMeshes:t},spawn:o,config:a}}s.course.onchange=u,a.oninput=()=>{l=void 0,c.textContent=`有修改，应用后可试飞。`},a.onsubmit=async t=>{if(t.preventDefault(),a.inert)return;let n=t.submitter?.value??`fly`;a.inert=!0;try{if(!l||n===`fly`){let t=d(),n=s.asset.files[0];if(t.course===`local`&&!n)throw Error(`请选择本地 GLB 文件`);let r=t.course===`local`?await n.arrayBuffer():void 0;if(!await e(t,r))throw Error(document.querySelector(`#status`).textContent);l={project:t,bytes:r}}let{project:t,bytes:r}=l;n===`fly`?(i(),c.textContent=`已应用配置，正在试飞。`):n===`json`?(me(`project.json`,JSON.stringify(t,null,2)+`
`,`application/json`),c.textContent=`已导出当前配置。`):(me(`jielliuq-three.zip`,await he(t,r),`application/zip`),c.textContent=`已导出源码、引擎包与场景资产。`)}catch(e){c.textContent=e.message===`INVALID_MOTION_CONFIG`?`INVALID_MOTION_CONFIG · 请核对净空、速度和加速度组合。`:e.message}finally{a.inert=!1}},u(),await e(d())}export{ge as showBuilder};