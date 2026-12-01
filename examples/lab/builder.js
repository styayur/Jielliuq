import {DEFAULT_MOTION, resolveMotionConfig} from 'jielliuq';
import {zipSync, strToU8} from 'three/addons/libs/fflate.module.js';
import {defaultSpawn, galleryPath, localPath} from './starter/course.js';
import {assets, sourceFiles, vendor} from './starter-files.js';

const template = import.meta.glob('./starter/*.{js,html,css,json,md}', {query: '?raw', import: 'default', eager: true});
const labels = {
  bodyRadius: '机体半径 (m)', clearance: '目标中心距 (m)', cruiseSpeed: '巡航速度 (m/s)',
  boostSpeed: '加速速度 (m/s)', captureAcceleration: '捕获加速度 (m/s²)', emergencyAcceleration: '应急加速度 (m/s²)'
};

function download(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], {type}));
  const link = Object.assign(document.createElement('a'), {href: url, download: name});
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function buildZip(project, local) {
  const files = {};
  for (const name of sourceFiles) files[name] = strToU8(template['./starter/' + name]);
  files['project.json'] = strToU8(JSON.stringify(project, null, 2) + '\n');
  await Promise.all([...assets, vendor].map(async path => {
    const response = await fetch('./' + path);
    if (!response.ok) throw Error(path + ' HTTP ' + response.status);
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (path === vendor && (bytes[0] !== 31 || bytes[1] !== 139)) throw Error('缺少 ' + vendor);
    files[path === vendor ? path : 'public/' + path] = bytes;
  }));
  if (local) files['public/worlds/import.glb'] = new Uint8Array(local);
  return zipSync(files);
}

export async function showBuilder({applyProject, togglePlay}) {
  const form = document.createElement('form');
  form.id = 'editor';
  document.querySelector('#app').prepend(form);
  document.querySelector('#course').closest('label').hidden = true;
  const field = (key, title, value = '') => `<label>${title}<input type="number" step="any" name="${key}" value="${value}"></label>`;
  form.innerHTML = `<h2>在线构建器</h2>
    <label>试飞场景<select name="course"><option value="gallery">起伏拱廊</option><option value="wall">有限平墙</option><option value="local">本地静态 GLB</option></select></label>
    <label hidden id="local-file">场景文件<input name="asset" type="file" accept=".glb,model/gltf-binary"></label>
    <label id="layers">碰撞 mesh（留空使用全部，多项用逗号分隔）<input name="meshes"></label>
    <fieldset><legend>运动参数</legend><div class="fields">${Object.entries(labels).map(([key, title]) => field(key, title, DEFAULT_MOTION[key])).join('')}</div></fieldset>
    <details><summary>出生位置与姿态</summary><div class="fields">
    ${['X (m)', 'Y (m)', 'Z (m)', '偏航 (rad)', '俯仰 (rad)', '初速 (m/s)'].map((label,i) => field(['x','y','z','yaw','pitch','speed'][i], label)).join('')}</div></details>
    <div class="actions"><button type="submit" class="primary" value="fly">应用并试飞</button>
    <button type="submit" value="json">下载 JSON</button><button type="submit" value="zip">下载源码 ZIP</button></div>
    <p id="builder-status" role="status"></p>`;
  const inputs = form.elements;
  const status = document.querySelector('#builder-status');
  let prepared;
  function setCourse() {
    const name = inputs.course.value, spawn = defaultSpawn(name);
    form.querySelector('#local-file').hidden = name !== 'local';
    inputs.meshes.placeholder = name === 'local' ? '全部静态网格' : 'glide-gallery';
    form.querySelector('#layers').hidden = name === 'wall';
    inputs.meshes.value = name === 'gallery' ? 'glide-gallery' : '';
    for (const [key, value] of Object.entries({...spawn.position, yaw: spawn.yaw, pitch: 0, speed: spawn.speed})) {
      inputs[key].value = '';
      inputs[key].placeholder = String(value);
    }
  }
  function readProject() {
    const course = inputs.course.value;
    const meshNames = inputs.meshes.value.split(',').map(s => s.trim()).filter(Boolean);
    const overrides = Object.fromEntries(Object.keys(labels).map(key => [key, inputs[key].valueAsNumber]));
    const config = resolveMotionConfig(overrides);
    const spawn = defaultSpawn(course);
    for (const key of ['x','y','z','yaw','pitch','speed']) {
      if (inputs[key].value !== '') (key in spawn.position ? spawn.position : spawn)[key] = inputs[key].valueAsNumber;
    }
    return {course, ...(course !== 'wall' && {asset: course === 'local' ? localPath : galleryPath, collisionMeshes: meshNames}), spawn, config};
  }
  inputs.course.onchange = setCourse;
  form.oninput = () => { prepared = undefined; status.textContent = '有修改，应用后可试飞。'; };
  form.onsubmit = async event => {
    event.preventDefault();
    if (form.inert) return;
    const action = event.submitter?.value ?? 'fly';
    form.inert = true;
    try {
      if (!prepared || action === 'fly') {
        const project = readProject();
        const file = inputs.asset.files[0];
        if (project.course === 'local' && !file) throw Error('请选择本地 GLB 文件');
        const bytes = project.course === 'local' ? await file.arrayBuffer() : undefined;
        if (!await applyProject(project, bytes)) throw Error(document.querySelector('#status').textContent);
        prepared = {project, bytes};
      }
      const {project, bytes} = prepared;
      if (action === 'fly') {
        togglePlay();
        status.textContent = '已应用配置，正在试飞。';
      } else if (action === 'json') {
        download('project.json', JSON.stringify(project, null, 2) + '\n', 'application/json');
        status.textContent = '已导出当前配置。';
      } else {
        download('jielliuq-three.zip', await buildZip(project, bytes), 'application/zip');
        status.textContent = '已导出源码、引擎包与场景资产。';
      }
    } catch (error) {
      status.textContent = error.message === 'INVALID_MOTION_CONFIG'
        ? 'INVALID_MOTION_CONFIG · 请核对净空、速度和加速度组合。' : error.message;
    } finally { form.inert = false; }
  };
  setCourse();
  await applyProject(readProject());
}
