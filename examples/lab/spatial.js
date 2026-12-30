import './spatial.css';
import {VERSION,SOURCE} from 'jielliuq';
import {Vector3} from 'three';
import {space} from './space.js';
import {experiment,labels,v} from './experiments.js';

const $=s=>document.querySelector(s);
const params=new URLSearchParams(location.search);
let en=params.get('lang')==='en'||(!params.has('lang')&&!navigator.language.startsWith('zh'));
const t=(zh,enText)=>en?enText:zh;
const name=i=>labels[i][en?0:1];
const defaults={speed:48,radius:3.2,clearance:6,maxAcceleration:160,predictionDistance:70};
const fields=[['速度','Speed',1,150],['半径','Radius',.05,20],['球心距','Standoff',.1,40],['加速度','Acceleration',1,1000],['预测距离','Lookahead',1,500]];
const initialId=Number(params.get('experiment')??6);
let id=labels[initialId]?initialId:6;
let profile={...defaults},session,playing=false,manual=false,details=false,log=[],event=null,rate=1,serial=0,local;
for(const key in profile)if(params.has(key))profile[key]=Number(params.get(key));
document.documentElement.lang=en?'en':'zh-CN';
document.body.id='spatial';
document.title=t('界流 · 空间运动实验室','Jielliuq · Spatial Motion Laboratory');
$('#app').innerHTML=`
<canvas tabindex="0"></canvas>
<div class="brand"><svg width="33" height="29" viewBox="0 0 33 29" aria-hidden="true"><path fill="#104b4a" d="M1 24 13 4h6L7 24zm10 0L23 4h8L19 24z"/></svg><b>Jielliuq</b></div>
<div class="tools"><button id="dynamis">Dynamis</button><button id="geodesia">Geodesia</button><button id="library" aria-keyshortcuts="B">B</button><button id="edit" aria-keyshortcuts="X">X</button><button id="info" aria-keyshortcuts="I"><i>i</i></button></div>
<aside id="pace" hidden>
  <div class="scale"><b id="pace-label"></b><span id="pace-value"></span></div>
  <svg viewBox="0 0 288 48" aria-hidden="true">
    <path id="pace-curve" stroke="#146762" stroke-width="2" fill="none"/>
    <path id="pace-now" d="M0 0V48" stroke="#d34c23" stroke-width="2"/>
  </svg>
  <div class="scale"><span id="load-label"></span><b id="load-value"></b></div>
</aside>
<aside id="motion" hidden><b id="motion-name"></b><div id="motion-values"></div></aside>
<div id="readout" hidden></div><div id="message" role="status"></div>
<div class="dock"><div class="caption"><span id="scene"></span><span id="clock"></span></div>
<div class="bar"><button id="run"></button><button id="single">▸│</button><button id="reset">↺</button><button id="rate">1×</button><button id="mode"></button><button id="diag">◎</button></div>
<div class="hint">${t('拖动环视 · 空格播放 · B 实验库 · X 调整','Drag to orbit · Space to play · B Library · X Edit')}</div></div>
<dialog aria-labelledby="heading"><div class="head"><h2 id="heading"></h2><button id="close">✕</button></div><div id="inside"></div></dialog>
<input hidden id="glb" type="file" accept=".glb"><input hidden id="record" type="file" accept=".json">`;
const dialog=$('dialog'),canvas=$('canvas');
canvas.setAttribute('aria-label',document.title);
const keys=new Set();
function button(selector,zh,eng,action){
  const b=$(selector);
  b.title=t(zh,eng);b.setAttribute('aria-label',b.title);b.onclick=action;
}
const status=msg=>$('#message').textContent=msg;
let view;
try{view=space(canvas)}catch(error){
  status(t('需要 WebGL 2。请启用图形加速后刷新。','WebGL 2 required. Enable graphics acceleration and reload.'));
  throw error;
}
const render=()=>{
  if(!session)return;
  const state=session.snapshot(),out=session.receipt(),c=state.contact;
  $('#scene').textContent=name(id);
  $('#clock').textContent=(state.tick/120).toFixed(2)+' s';
  const speed=new Vector3().copy(state.velocity).length();
  const line=state.phase+'   '+speed.toFixed(1)+' m/s';
  const hit=details&&session.world?.nearby(state.position,state.tick/120,300,true)[0];
  const surface=hit?hit.id+'   '+(hit.distance-(session.radius??profile.radius)).toFixed(2)+' m   '+new Vector3().copy(hit.velocity).length().toFixed(2)+' m/s':'—';
  $('#readout').textContent=[line,t('最近物体 · 净空 · 速度','Nearest · gap · speed'),surface,
    t('支撑','Support')+'   '+(c?.id||'—'),out?.reason||'',
    ...(out?.events??[]),out?.risk?'TTC ≈ '+(out.risk.estimate-(state.tick-1)/120).toFixed(3)+' s':''].filter(Boolean).join('\n');
  $('#pace').hidden=id!==13;
  if(id===13){
    const row=state,limit=session.limits.maxNormalAcceleration;
    const distance=row.distance??(row.phase==='CAPTURE'?0:session.plan.length);
    $('#pace-label').textContent=t('建议速度','Planned speed');
    $('#pace-value').textContent=(row.reference??speed).toFixed(1)+' m/s';
    $('#pace-now').setAttribute('transform','translate('+288*distance/session.plan.length+' 0)');
    $('#load-label').textContent=(row.phase==='GLIDING'?t('弯道负载','Bend load'):row.phase);
    $('#load-value').textContent=row.load.toFixed(1)+(row.phase==='GLIDING'?' / '+limit.toFixed(1):'')+' m/s²';
    $('#load-value').classList.toggle('excess',row.phase==='GLIDING'&&row.load>limit+1e-6);
    if(details)$('#readout').textContent+='\n'+t('加速度','Acceleration')+'   '+row.acceleration.toFixed(2)+' m/s²'+
      '\nJerk   '+row.jerk.toFixed(2)+' m/s³';
  }
  $('#motion').hidden=id<14;
  if(id===14){
    $('#motion-name').textContent=t('运动支撑','Moving surface')+' · '+state.owner;
    const size=x=>new Vector3().copy(x).length().toFixed(1);
    $('#motion-values').textContent=[
      t('相对速度','Relative speed')+'   '+size(state.relativeVelocity)+' m/s',
      t('惯性修正','Frame acceleration')+'   '+size(state.inertial)+' m/s²',
      t('跨边次数','Hinges crossed')+'   '+state.crossings,
    ].join('\n');
  }
  if(session.plans){
    const {adaptive,lattice}=session.plans;
    $('#motion-name').textContent=id===15?t('回正双门','Split gates'):t('橙色为视野边界','Orange marks the visibility limit');
    $('#motion-values').textContent=[
      t('蓝线 · 自适应','Blue · Adaptive')+'   '+(adaptive.action==='track'?t('通过','Track'):
        adaptive.action==='brake'?t('制停','Stop'):t('拒绝','Refuse')),
      t('恒加速度','Constant control')+'   '+lattice.reason,
      adaptive.evaluated+t(' 个候选 · ',' proposals · ')+adaptive.sweeps+t(' 次扫掠',' sweeps'),
    ].join('\n');
  }
  view.render(session,details,id===8?3.2:session.radius??profile.radius);
};
function play(on){
  playing=Boolean(on&&session);
  $('#run').textContent=playing?'Ⅱ':'▶';
  button('#run',playing?'暂停':'播放',playing?'Pause':'Play',()=>play(!playing));
}
function mode(on){
  manual=on;
  $('#mode').textContent=id===13?(on?t('恒速','Fixed'):t('前瞻','Preview')):(on?t('手动','Manual'):t('自动','Auto'));
  if(id===15||id===16)$('#mode').textContent=on?t('恒加速','Lattice'):t('自适应','Adaptive');
  const label=id===13||id===15||id===16?t('切换速度策略并重置','Switch speed policy and reset'):t('自动或手动','Auto or manual');
  $('#mode').title=label;$('#mode').setAttribute('aria-label',label);
}
const config=()=>({id,profile,manual,rate});
function link(){
  const url=new URL(location.href);
  url.search=new URLSearchParams({experiment:id,lang:en?'en':'zh',...profile,manual:+manual,rate});
  return url.href;
}
function save(data,file){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  a.download=file+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
async function load(i,settings=profile,record,bytes=local){
  const request=++serial;
  play(false);keys.clear();event=null;status(t('正在载入…','Loading…'));
  let next;
  try{
    if(!Number.isInteger(i)||!labels[i]||Object.keys(settings).length!==5||
        Object.keys(defaults).some((k,j)=>!Number.isFinite(settings[k])||settings[k]<fields[j][2]||settings[k]>fields[j][3])||
        settings.clearance<settings.radius+.05)throw Error('Profile');
    next=await experiment(i,settings,bytes);
    if(request!==serial){next.dispose();return}
    const history=record?.log??[];
    if(record){
      if(record.source!==SOURCE||record.version!==VERSION||record.world!==(next.world?.fingerprint??'stream/1')||
         !Array.isArray(history)||history.length>(next.limit??18000))throw Error('Identity');
      for(const cmd of history)if(!next.step(cmd).ok)throw Error('Replay');
      if(JSON.stringify(next.snapshot())!==JSON.stringify(record.state))throw Error('Replay');
    }
    session?.dispose();session=next;id=i;profile={...settings};log=history;local=bytes;
    if(id===13){
      const d=session.preview.map((v,i)=>(i?'L':'M')+i*2+' '+(46-42*v/profile.speed)).join(' ');
      $('#pace-curve').setAttribute('d',d);
    }
    mode(manual);view.reset();render();status(record?t('回放已核对','Replay verified'):'');
    if(record){mode(record.manual===true);speed(rates.includes(record.rate)?record.rate:1)}
    historyReplace();
  }catch(e){
    if(next&&next!==session)next.dispose();
    if(request!==serial)return;
    console.warn(e.message);
    status(t('加载或验证失败。请检查文件、参数或重置。','Load or verification failed. Check file, settings or reset.'));
  }
}
function historyReplace(){history.replaceState(null,'',link())}
function completed(){
  play(false);
  if(id===14)status(t('完成三段桥面穿越','Three spans crossed'));
  else if(id===15)status(t('已穿越双门并回正','Gates clear · back on course'));
  else if(id===16)status(t('已在已知区域内制停','Stopped inside known space'));
  else status(t('已重新捕获 · 可导出回放','Recaptured · export replay'));
}
function advance(){
  if(!session)return;
  if(session.receipt()?.done){
    completed();return
  }
  if(log.length>=(session.limit??18000)){
    play(false);status(id===12?t('平台即将到期，请重置','Deck expiring · restart'):t('已到回放上限','Recording full'));return
  }
  const axis=(p,n)=>Number(keys.has(p))-Number(keys.has(n));
  const accel=new Vector3(axis('d','a')+axis('e','q'),axis('s','w'),axis('arrowdown','arrowup'))
    .clampLength(0,1).multiplyScalar(Math.min(80,profile.maxAcceleration));
  const cmd=session.command(manual,v(...accel.toArray()),event);event=null;
  const out=session.step(cmd);
  if(!out.ok){play(false);status(out.reason);return}
  log.push(cmd);
  if(out.done)completed();
  if(id===11&&log.length===192){
    play(false);status(t('已飞越交叉口 · 可导出回放','Crossing complete · export replay'));
  }
}
function choose(i){
  dialog.close();
  if(i===9){$('#glb').click();return}
  if(id>=13||i>=13)mode(false);
  void load(i);
}
function panel(title){
  play(false);keys.clear();
  $('#heading').textContent=title;$('#inside').replaceChildren();
  if(!dialog.open)dialog.showModal();
}
function library(){
  panel(t('实验库','Experiments'));
  $('#inside').innerHTML='<div class="choices">'+labels.map((_,i)=>`<button data-i="${i}" aria-pressed="${i===id}"><small>${String(i+1).padStart(2,'0')}</small>${name(i)}</button>`).join('')+'</div>';
  for(const b of document.querySelectorAll('[data-i]'))b.onclick=()=>choose(+b.dataset.i);
}
function editor(){
  panel(t('调整实验','Experiment settings'));
  $('#inside').innerHTML=`<form>${Object.keys(defaults).map((k,i)=>`<label>${fields[i][en?1:0]}<input name="${k}" type="number" required step="any" min="${fields[i][2]}" max="${fields[i][3]}"></label>`).join('')}
    <p>${t('基准场景使用预设初速度。流式场景使用原厂参数。','Benchmarks use preset entry speeds. Streaming uses the stock profile.')}</p>
    <button id="apply">${t('应用并重置','Apply & reset')}</button> <button type="button" id="defaults">${t('默认参数','Defaults')}</button></form>
    <div class="actions"><button id="snap">${t('状态快照','Snapshot')}</button><button id="export">${t('导出回放','Export replay')}</button>
    <button id="import">${t('导入回放','Import replay')}</button><button id="share">${t('复制配置链接','Copy settings link')}</button></div>`;
  for(const k of Object.keys(defaults))$('form').elements.namedItem(k).value=String(profile[k]);
  for(const sel of ['#snap','#export','#share'])$(sel).disabled=!session;
  $('form').onsubmit=e=>{e.preventDefault();const values=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,+v]));dialog.close();load(id,values)};
  $('#defaults').onclick=()=>{dialog.close();load(id,defaults)};
  $('#snap').onclick=()=>save({...config(),version:VERSION,source:SOURCE,state:session.snapshot(),decision:session.receipt()},'snapshot');
  $('#export').onclick=()=>save({...config(),version:VERSION,source:SOURCE,world:session.world?.fingerprint??'stream/1',log,state:session.snapshot()},'flight');
  $('#import').onclick=()=>$('#record').click();
  $('#share').onclick=async()=>{
    dialog.close();historyReplace();
    try{await navigator.clipboard.writeText(link());status(t('已复制配置，不含本地文件','Settings copied without local files'))}
    catch{status(t('请复制地址栏链接','Copy the address bar URL'))}
  };
}
function info(){
  panel(t('空间运动实验室','Spatial Motion Laboratory'));
  $('#inside').innerHTML=`<p>Jielliuq ${VERSION} · 120 Hz · AGPL-3.0-only</p>
    <p>${t('拖动旋转，滚轮缩放。手动模式下 W/S 降升，A/D 或 Q/E 横移，方向键前后加减速。C 捕获，R 脱离，空格暂停，句号单步。','Drag to orbit and scroll to zoom. In manual mode use W/S vertically, A/D or Q/E laterally, up/down for thrust. C captures, R releases, Space pauses and . steps.')}</p>
    <p>${t('橙线为已飞轨迹。◎ 显示蓝色预测、接触法线和碰撞球。山体为远景。自定义 GLB 留在本机，导入回放前需先载入相同文件。','Orange shows flight history. ◎ shows the blue forecast, normal and collision sphere. Mountains are scenery. Load the same local static GLB before replay import.')}</p>
    <p>${t('局部规划器可能找不到安全路线。','Local avoidance can fail.')}</p>
    <details><summary>Dynamis · ${t('动态曲面和预测','Motion and prediction')}</summary>
      <p>${t('潮汐桥让飞行器沿三个连接的旋转、形变区块前进。手动模式下用 A/D 左右转向，方向键上下控制速度。','Tidal bridge spans three rotating, deforming tiles. In Manual use A/D to turn and the up/down arrows for speed.')}</p>
      <p>${t('按 B 选择回正双门或视野边界。蓝线表示完整扫掠通过的自适应计划。切换到恒加速查看基线拒绝原因。两场对照预设 1 米半径，初速 100 米/秒。','Press B for Split gates or Visibility limit. Blue shows the swept adaptive plan. Switch to Lattice to see why the baseline refuses. Both use a 1 m radius and 100 m/s entry speed.')}</p>
    </details>
    <details id="distance-study"><summary>Geodesia · ${t('测地线实验','Geodesic experiment')}</summary>
      <p>${t('越岭飞行沿三角面展开路径，前瞻与恒速模式可切换。曲线显示建议速度，红色标记当前位置。负载按曲率估计，碰撞单独扫掠。','Ridge run unfolds the triangle strip. Toggle Preview and Fixed to compare. The red mark tracks distance on the planned speed curve. Load uses estimated curvature. Collision is swept separately.')}</p>
      <p>${t('复现 48 × 48 圆柱片，以光滑圆柱距离为参照，比较热方法和边图。','Compare heat and edge paths on a 48 × 48 patch against smooth-cylinder distances.')}</p>
      <button id="heat">${t('求解距离','Solve distances')}</button>
      <p id="heat-result" role="status"></p>
    </details>
    <button id="language">${en?'中文':'English'}</button>
    <a href="?view=builder">${t('静态构建器','Static builder')}</a> <a href="./guide.md">SDK</a>
    <a href="https://github.com/styayur/Jielliuq">GitHub</a>
    <p>${['minimal','three','agent','dynamic','pilot','adapter','v2w'].map(n=>`<a href="./starters/${n}.zip">${n}</a>`).join(' ')}</p>`;
  $('#heat').onclick=()=>{
    const button=$('#heat'),result=$('#heat-result');
    button.disabled=true;result.textContent=t('计算中…','Solving…');
    const worker=new Worker(new URL('./heat-worker.js',import.meta.url),{type:'module'});
    const finish=msg=>{button.disabled=false;result.textContent=msg;worker.terminate()};
    worker.onmessage=({data})=>finish(t('平均绝对误差 · 热方法 ','Mean absolute error · Heat ')+data.field.toFixed(4)+
      t(' m · 边图 ',' m · Edges ')+data.graph.toFixed(4)+t(' m · 最大行残差 ',' m · Max row residual ')+data.residual.toExponential(2));
    worker.onerror=()=>finish(t('未能解算','Unresolved'));
    worker.postMessage(null);
    dialog.addEventListener('close',()=>worker.terminate(),{once:true});
  };
  $('#language').onclick=()=>{en=!en;location.href=link()};
}
button('#dynamis','潮汐桥','Dynamis tidal bridge',()=>choose(14));
button('#geodesia','越岭飞行','Geodesia ridge run',()=>choose(13));
button('#library','实验库','Library',library);
button('#edit','调整','Edit',editor);
button('#info','帮助','Help',info);
button('#close','关闭','Close',()=>dialog.close());
button('#reset','重新开始','Restart',()=>load(session?id:6,session?profile:defaults));
button('#single','单步','Step',()=>{play(false);advance();render()});
const rates=[.25,.5,1,2];
function speed(n){rate=n;$('#rate').textContent=rate+'×'}
button('#rate','倍速','Playback speed',()=>speed(rates[(rates.indexOf(rate)+1)%rates.length]));
button('#mode','自动或手动','Auto or manual',()=>{mode(!manual);if(id===13||id===15||id===16)void load(id)});
button('#diag','诊断','Diagnostics',()=>{$('#readout').hidden=details;details=!details;$('#diag').setAttribute('aria-pressed',details);render()});
async function inputFile(el,read){
  const file=el.files[0];el.value='';if(!file)return;
  dialog.close();
  try{if(file.size>16*1024*1024)throw Error('size');await read(file)}
  catch{status(t('文件不可用','Invalid file'))}
}
$('#record').onchange=e=>inputFile(e.target,async file=>{
  const record=JSON.parse(await file.text());await load(record.id,record.profile,record);
});
$('#glb').onchange=e=>inputFile(e.target,async file=>load(9,profile,null,await file.arrayBuffer()));
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||dialog.open||e.repeat)return;
  const k=e.key.toLowerCase();
  const actions={b:library,x:editor,i:info,' ':()=>play(!playing),'.':()=>$('#single').click(),c:()=>event='capture',r:()=>event='release'};
  if(k===' '&&e.target.matches('button')&&e.target.matches(':focus-visible'))return;
  if(actions[k]){e.preventDefault();actions[k]()}else keys.add(k);
});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{keys.clear();play(false)});
let prev=0,debt=0;
function frame(now){
  const redraw=playing;
  if(playing){
    debt+=Math.min(.1,(now-prev)/1000)*rate;
    while(debt>=1/120&&playing){advance();debt-=1/120}
  }else debt=0;
  if(redraw)render();
  prev=now;requestAnimationFrame(frame);
}
mode(params.get('manual')==='1');if(rates.includes(+params.get('rate')))speed(+params.get('rate'));
play(false);await load(id);requestAnimationFrame(frame);
