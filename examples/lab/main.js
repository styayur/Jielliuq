import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VERSION, SOURCE, createRuntime, FixedStepRunner, FLIGHT, NEUTRAL_INPUT } from 'jielliuq';
import { createStaticWorld, sceneColliders } from 'jielliuq/three';

const el=id=>document.getElementById(id);
el('version').textContent='LAB / '+VERSION+' · 120 Hz';
const scene=new T.Scene(), camera=new T.PerspectiveCamera(48,1,.1,1400);
scene.background=new T.Color(0xd9e7df);scene.fog=new T.FogExp2(0xd9e7df,.003);
const group=new T.Group();scene.add(group);
const plane=new T.Mesh(new T.ConeGeometry(2.6,8,4).rotateX(-Math.PI/2),
  new T.MeshStandardMaterial({color:0xff784f,flatShading:true}));scene.add(plane);
const light=new T.DirectionalLight(0xffffff,2.7);light.position.set(70,100,120);
scene.add(light,new T.HemisphereLight(0xfff6e3,0x506b70,2));
const grid=new T.GridHelper(700,70,0x638479,0xacbeb3);grid.position.y=-28;scene.add(grid);
const runner=new FixedStepRunner(FLIGHT.fixedDt);
let renderer,sim,initial,playing=false,sequence=0,last=0,loadId=0,history=[],course='wall',pending='none';
const status=text=>{el('status').textContent=text;};
try {renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));el('viewport').append(renderer.domElement);}
catch {status('WebGL2 不可用。遥测、控制与回放仍可运行。');}
function pause(){playing=false;pending='none';runner.reset();el('play').textContent='运行';}
function setPlaying(){playing=true;last=performance.now();el('play').textContent='暂停';}
function update(){
  const o=sim.observe(),p=o.flight.position;plane.position.copy(p);
  plane.rotation.set(o.flight.attitude.pitch,o.flight.attitude.yaw,o.flight.attitude.roll,'YXZ');
  camera.position.copy(plane.position).add(new T.Vector3(25,19,31));camera.lookAt(p.x,p.y,p.z);
  el('phase').textContent=o.phase;
  const meters=x=>x==null?'—':x.toFixed(2)+' m';
  const values=[['Tick',o.tick],['速度',o.flight.speed.toFixed(2)+' m/s'],['中心距离',meters(o.contact?.distance)],
    ['机体净空',meters(o.clearance)],['约束误差',meters(o.constraintError)],['参数',o.profile+' · 3.2 m']];
  el('telemetry').replaceChildren(...values.map(([key,value])=>{const row=document.createElement('div');
    const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=key;dd.textContent=value;row.append(dt,dd);return row;}));
  el('events').replaceChildren(...history.slice(-12).reverse().map(e=>{const li=document.createElement('li');li.textContent=e.tick+' · '+e.code+' / '+e.phase;return li;}));
}
async function load(name){
  const id=++loadId;pause();sim=undefined;
  const colliders=name==='wall'?[{id:'wall',geometry:new T.BoxGeometry(650,650,.12).translate(0,0,-.06)}]:
    sceneColliders((await new GLTFLoader().loadAsync('./worlds/glide-gallery.glb')).scene,['glide-gallery']);
  const world=await createStaticWorld(colliders);if(id!==loadId)return;
  while(group.children.length){const child=group.children[0];group.remove(child);child.geometry.dispose();child.material.dispose();}
  for(const collider of colliders){
    const mesh=new T.Mesh(collider.geometry,new T.MeshStandardMaterial({color:0x678e83,side:T.DoubleSide,flatShading:true}));
    if(collider.matrix)mesh.applyMatrix4(collider.matrix);
    group.add(mesh);
    const edges=new T.LineSegments(new T.EdgesGeometry(mesh.geometry,1),new T.LineBasicMaterial({color:0x315d55}));edges.applyMatrix4(mesh.matrix);group.add(edges);
  }
  course=name;initial={episodeId:name,seed:11,spawn:{position:name==='wall'?{x:0,y:0,z:42}:{x:0,y:8.599486291408539,z:112},yaw:0,speed:name==='wall'?84:66}};
  sim=createRuntime({world,initial});reset();
}
function reset(){if(!sim)return;pause();sim.reset(initial);history=[];sequence=0;status(renderer?'':'WebGL2 不可用。遥测与回放仍可运行。');el('yaw').value=0;update();}
function act(surface='none',ticks=1){
  if(!sim)return;const o=sim.observe();
  const result=sim.step({schemaVersion:'0.1',episodeId:o.episodeId,worldEpoch:o.worldEpoch,expectedTick:o.tick,
    commandId:'lab-'+o.tick+'-'+(++sequence),ticks,input:{...NEUTRAL_INPUT,yaw:Number(el('yaw').value),surface}});
  if(result.ok){history.push(...result.events);if(result.blocked){pause();status(result.blocked);}}else{pause();status(result.error.message);}
}
function save(name,obj){const url=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
el('course').onchange=e=>load(e.target.value).catch(e=>status(e.message));
for(const action of ['capture','release']) el(action).onclick=()=>{
  if(!sim)return;
  if(playing)pending=action;
  else {act(action);update();}
};
el('step').onclick=()=>{pause();if(sim){act();update();}};
el('play').onclick=()=>{if(sim){if(playing)pause();else setPlaying();}};el('reset').onclick=reset;
el('record').onclick=()=>sim&&save('jielliuq-input.json',{course,replay:sim.exportReplay()});
el('report').onclick=()=>sim&&save('jielliuq-report.json',{course,version:VERSION,source:SOURCE,runtime:navigator.userAgent,state:sim.observe(),events:history});
el('file').onchange=async e=>{try{const data=JSON.parse(await e.target.files[0].text());
  if(!['wall','gallery'].includes(data.course))throw Error('未知场景');
  if(data.course!==course){el('course').value=data.course;await load(data.course);}pause();
  const result=sim.runReplay(data.replay);if(!result.ok)throw Error(result.error.code+' '+result.error.message);
  history=data.replay.commands.flatMap(c=>c.receipt.events);sequence=data.replay.commands.length;update();status('回放已核对至 tick '+result.tick);
}catch(e){status(e.message);}finally{el('file').value='';}};
el('failure').onclick=()=>{if(!sim)return;pause();history=[];sim.reset({...initial,episodeId:'timeout',spawn:{...initial.spawn,position:{x:1200,y:0,z:42}}});
  act('capture',120);act('none',120);const replay=sim.exportReplay();const result=sim.runReplay(replay);update();
  status(result.ok?'已重放捕获超时 · '+history.at(-1)?.code:result.error.message);};
function frame(now){
  if(sim && playing){runner.advance((now-last)/1000,()=>{if(!playing)return false;const action=pending;pending='none';act(action);});update();}
  last=now;if(renderer){const {clientWidth:w,clientHeight:h}=el('viewport');if(renderer.domElement.clientWidth!==w || renderer.domElement.width!==Math.round(w*renderer.getPixelRatio())||renderer.domElement.height!==Math.round(h*renderer.getPixelRatio())){
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}renderer.render(scene,camera);}requestAnimationFrame(frame);
}
load('wall').catch(e=>status(e.message));requestAnimationFrame(frame);
