import * as THREE from 'three';
import { createRigidWorld, createRigidRuntime, HZ } from 'jielliuq';

const $ = id => document.getElementById(id);
const scenes = [
  ['移动平台','Moving platform','加速平移的平台，球体跟随接触点，再主动脱离。','Follow an accelerating support and release with its momentum.'],
  ['旋转平台','Rotating platform','从偏离轴心的位置捕获。球体跟随旋转，随后沿切线脱离。','Capture off-axis, follow the rotation and release tangentially.'],
  ['交叉障碍','Crossing obstacle','保持中立输入。橙色面板将占据前方航线，风险出现时暂停步进。','Keep neutral input. The next unsafe chord stops the clock.'],
  ['脚本抬升','Scripted lift','相同的交叉障碍。脚本在第 12 步脱离，再抬升通过。','Same crossing. A scripted release at tick 12 starts a climb.']
];
let en = false, selection = 0, playing = false, count, blocked, token = 0;
const text = (cn,english) => en ? english : cn;
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const camera = new THREE.OrthographicCamera(-1,1,1,-1,0.1,800);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe3eeeb);
const light = new THREE.DirectionalLight(0xfffaed,2.3);
light.position.set(40,95,25);
scene.add(light,new THREE.HemisphereLight(0xffffff,0x6a8c90,1.6));
const grid = new THREE.GridHelper(520,52,0x9fbeb9,0xbdd4ce);
grid.position.y=-11;
scene.add(grid);
const objects = new THREE.Group();
scene.add(objects);
const sphere = new THREE.Mesh(new THREE.SphereGeometry(3.2,48,28),
  new THREE.MeshStandardMaterial({color:0x006c60,roughness:0.28}));
scene.add(sphere);
const line = new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0x027b70}));
scene.add(line);
const targets = [new THREE.Vector3(13,0,-17),new THREE.Vector3(),new THREE.Vector3(0,0,-48),new THREE.Vector3(0,33,-48)];
let specs, world, sim, path;
const v = (x=0,y=0,z=0) => ({x,y,z});
function layout(){
  const aspect=canvas.clientWidth/canvas.clientHeight;
  const h=Math.max([52,51,76,91][selection], [63,55,81,95][selection]/aspect);
  Object.assign(camera,{left:-h*aspect,right:h*aspect,top:h,bottom:-h});
  renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
  const target=targets[selection];
  camera.position.copy(target).add(new THREE.Vector3(148,110,65));
  camera.lookAt(target);camera.updateProjectionMatrix();
  renderer.render(scene,camera);
}
new ResizeObserver(layout).observe(canvas);
function labels(){
  const [cn,eng,desc,description]=scenes[selection];
  document.documentElement.lang=text('zh-CN','en');
  $('lang').textContent=text('EN','中文');
  $('title').textContent=text(cn,eng);
  $('detail').textContent=text(desc,description);
  $('step').textContent=text('单步','Step');
  $('reset').textContent=text('重置','Reset');
  $('play').textContent=playing?text('暂停','Pause'):text('运行','Run');
  $('copy').textContent=text('每一步代表 1/120 秒。颜色较深的球体半径为 3.2 米。轨迹线来自已提交的球心位置。灰绿代表支撑面，橙色代表障碍物。空格键暂停或继续。','Each step is 1/120 s. The dark sphere has a radius of 3.2 m. Its trail connects committed centres. Teal surfaces support the body. Orange surfaces block it. Press Space to pause or continue.');
  $('preset').replaceChildren(...scenes.map((s,i)=>new Option(s[Number(en)],String(i),false,i===selection)));
}
function draw(){
  const state=sim.observe();
  sphere.position.copy(state.position);
  for(const obj of objects.children){
    const pose=world.pose(obj.name,state.tick/HZ);
    obj.position.copy(pose.origin);
    obj.quaternion.copy(pose.quaternion);
  }
  line.geometry.dispose();
  line.geometry=new THREE.BufferGeometry().setFromPoints(path);
  const name = blocked ? text('阻塞','BLOCKED') : en ? state.phase :
    ({GLIDING:'贴面',FLIGHT:'自由飞行',CAPTURING:'捕获',RECOVERY:'恢复'})[state.phase];
  $('status').textContent=name+'  ·  '+state.tick+' / '+count+'  ·  '+(state.tick/HZ).toFixed(3)+' s';
  $('status').dataset.phase=blocked?'BLOCKED':state.phase;
  $('status').dataset.tick=String(state.tick);
  renderer.render(scene,camera);
}

function pause(){
  playing=false;
  $('play').textContent=text('运行','Run');
}
async function reset(next){
  const current=++token;
  pause();
  sim=null; blocked=false;selection=next;labels();
  $('status').dataset.tick='';
  const moving=next===0, turn=next===1;
  count=next>=2?192:480;
  const spawn=moving ? {position:v(0,7,23),velocity:v(1,0,-21)} : turn ?
    {position:v(21,6),velocity:v(0,0,-16.8)} : {position:v(0,6),velocity:v(8,0,-68)};
  specs = moving ? [{id:'base',revision:1,geometry:new THREE.BoxGeometry(34,1,120),
    origin:v(0,-0.5,-19),linear:v(1),acceleration:v(4,1)}] :
    turn ? [{id:'base',revision:1,geometry:new THREE.CylinderGeometry(34,34,1,64),
      origin:v(0,-0.5),angular:v(0,0.8)}] :
    [{id:'base',revision:1,geometry:new THREE.BoxGeometry(26,1,200),origin:v(0,-0.5,-40),linear:v(8)},
     {id:'gate',revision:1,geometry:new THREE.BoxGeometry(10,22,12),origin:v(-18,6,-52),linear:v(32),obstacle:true}];
  const compiled=await createRigidWorld(specs);
  if(current!==token)return;
  world=compiled;
  objects.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose()});
  objects.clear();
  for(const spec of specs){
    const mesh=new THREE.Mesh(spec.geometry,new THREE.MeshStandardMaterial({color:spec.obstacle?0xe66c34:0x7eb7b2,roughness:0.6}));
    mesh.name=spec.id;
    const wire=new THREE.LineSegments(new THREE.EdgesGeometry(spec.geometry),
      new THREE.LineBasicMaterial({color:spec.obstacle?0xb85020:0x326965}));
    mesh.add(wire);
    if(turn){
      const spoke=new THREE.Mesh(new THREE.BoxGeometry(32,0.1,1.2),new THREE.MeshBasicMaterial({color:0xe6faf5}));
      spoke.position.set(16,0.52,0);mesh.add(spoke);
    }
    objects.add(mesh);
  }
  sim=createRigidRuntime(world,spawn);
  path=[new THREE.Vector3().copy(spawn.position)];
  layout();draw();
}
function advance(n){
  if(!sim||blocked)return;
  for(let i=0;i<n;i++){
    const tick=sim.observe().tick;
    if(tick===count){pause();break}
    const cmd=tick===0?{tick,capture:'base'}:{tick};
    if(selection<=1 && tick===365)cmd.release=true;
    if(selection===3 && tick>=12 && tick<76){
      cmd.release=tick===12;cmd.acceleration=v(0,130,0);
    }
    const out=sim.step(cmd);
    if(!out.ok){blocked=true;pause();break}
    path.push(new THREE.Vector3().copy(out.state.position));
    if(out.state.tick===count){pause();break}
  }
  draw();
}
let last, carry;
function frame(now){
  if(playing){
    carry+=Math.min((now-last)/1000,0.1)*HZ;
    const n=Math.floor(carry);carry-=n;
    if(n)advance(n);
  }
  last=now;requestAnimationFrame(frame);
}
async function toggle(){
  if(playing){pause();return}
  if(!sim)return;
  if(blocked || sim.observe().tick===count)await reset(selection);
  if(!sim)return;
  playing=true;carry=0;last=performance.now();labels();
}
$('preset').onchange=e=>reset(Number(e.target.value));
$('lang').onclick=()=>{en=!en;labels();if(sim)draw()};
$('info').onclick=()=>{pause();$('guide').showModal()};
$('play').onclick=toggle;
$('step').onclick=()=>{pause();advance(1)};
$('reset').onclick=()=>reset(selection);
document.addEventListener('keydown',event=>{
  if(event.code==='Space' && event.target===document.body && !$('guide').open){event.preventDefault();toggle()}
});
reset(0);requestAnimationFrame(frame);
