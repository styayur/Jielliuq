import {BoxGeometry} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {VERSION, SOURCE, commandSchema, createRuntime, FixedStepRunner, FLIGHT, NEUTRAL_INPUT} from 'jielliuq';
import {createStaticWorld, sceneColliders} from 'jielliuq/three';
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
  if (!['wall', 'gallery'].includes(name)) throw Error('未知场景');
  if (session?.course.name === name) return session.course;
  const wall = name === 'wall';
  const colliders = wall ? [{id: 'wall', geometry: new BoxGeometry(650, 650, .12).translate(0, 0, -.06)}] :
    sceneColliders((await new GLTFLoader().loadAsync('./worlds/glide-gallery.glb')).scene, ['glide-gallery']);
  const world = await createStaticWorld(colliders);
  const initial = {episodeId: name, seed: 11, spawn: {position: wall ? {x: 0, y: 0, z: 42} :
    {x: 0, y: 8.599486291408539, z: 112}, yaw: 0, speed: wall ? 84 : 66}};
  return {name, initial, colliders, world};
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
  if (candidate.course !== session?.course) showTerrain(candidate.course.colliders, candidate.course.name);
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
      event.target.closest?.('input:not([type=range]), textarea, [contenteditable=true]')) return;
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
load('wall');
requestAnimationFrame(frame);
