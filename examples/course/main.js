import '../lab/starter/flight.css'
import '../lab/style.css'
import './style.css'
import sample from './highport.json'
import {view} from './view.js'
import {respond} from './simulation.js'

const byId=id=>document.getElementById(id)
const tell=message=>{byId('notice').textContent=message}
const choices=[byId('first'),byId('second')]
const worker=new Worker(new URL('./course-worker.js',import.meta.url),{type:'module'})
const number=(v,d=1)=>v.toFixed(d)
const messages={CLEAR:'通过',HIT:'接触',UNKNOWN:'未知'}
const themes={highport:'琥珀山港',shipyard:'造船湾',strait:'琉璃海峡'}
const timeline=byId('seek')
let metadata,runs,policies,playing=false,startTime,duration,proposal=false,busy=false
let display
try{display=view(byId('scene'))}catch{
  byId('scene').textContent='当前设备无法启用 WebGL。仍可复核并导出数值结果。'
}

function pause(){
  playing=false
  byId('play').textContent='播放'
}
function waiting(message){
  busy=Boolean(message)
  byId('loading').textContent=message
  for(const id of ['atlas','reset'])byId(id).disabled=busy
  for(const id of ['settings','play','seek','fit'])byId(id).disabled=busy||!runs
  byId('focus').disabled=busy||!runs?.some(r=>r.witness?.point)
  if(busy){pause();tell('')}
}
function load(atlas){
  waiting('正在建立碰撞网格…')
  worker.postMessage({type:'load',atlas})
}
function selected(i){return metadata.pilots[choices[i].selectedIndex]}
function compare(adapted){
  waiting('正在逐段复核…')
  proposal=!!adapted
  policies=[selected(0).policy,adapted??selected(1).policy]
  worker.postMessage({type:'compare',policies,model:byId('model').value})
}
function setup(data){
  metadata=data.metadata
  display?.map(data.meshes,metadata)
  byId('map-title').textContent=themes[metadata.theme]+' · '+metadata.seed
  const {pilots}=metadata
  for(const select of choices){
    select.replaceChildren(...pilots.map(p=>new Option(p.source==='archive'?
      '记录 '+p.id+(p.reported.impacts?' · 碰撞':' · 无碰撞'):'练习 · '+(p.policy.wing<0?'左':'右'))))
  }
  const first=Math.max(0,pilots.findIndex(p=>p.reported?.impacts))
  const second=pilots.findIndex((p,i)=>i!==first&&p.reported?.impacts===0)
  choices[0].selectedIndex=first
  choices[1].selectedIndex=second>=0?second:(first+1)%pilots.length
  compare()
}
function stateAt(run,tick){
  const samples=run.samples
  const j=Math.min(samples.length-1,Math.floor(tick/10))
  const a=samples[j],b=samples[j+1]??a
  const q=b.tick>a.tick?Math.min(1,(tick-a.tick)/(b.tick-a.tick)):0
  const command=run.commands[Math.min(j,run.commands.length-1)]
  const position={}
  for(const key of ['x','y','z'])position[key]=a.position[key]+(b.position[key]-a.position[key])*q
  return {position,velocity:run.model==='held'?command.desired:a.velocity,
    bank:command.bank*180/Math.PI,stopped:tick>=run.tick}
}
function seek(seconds){
  const t=Math.max(0,Math.min(seconds,duration))
  timeline.value=duration>0?1000*t/duration:0
  byId('clock').textContent=number(t,2)+' s'
  const states=runs.map(r=>stateAt(r,t*metadata.hz))
  display?.move(states)
  for(const [i,s] of states.entries()){
    byId('telemetry').children[i].textContent=(i?'B':'A')+' · '+number(s.position.y)+' m · '+
      (s.stopped?messages[runs[i].status]:number(s.bank)+'°')
  }
}
function result(data){
  runs=data.runs
  duration=Math.max(...runs.map(r=>r.tick))/metadata.hz
  Array.from(choices[1].options).forEach((option,i)=>{
    option.textContent=proposal&&i===choices[1].selectedIndex?'调整 · '+metadata.pilots[i].id:choices[0].options[i].textContent
  })
  const seen=metadata.pilots.filter(p=>p.reported).length
  byId('baseline').textContent='档案 '+metadata.archiveSize+' 条 · 可复用操纵 '+seen+' 套'+
    (proposal?' · B 为调整方案':seen<2?' · 补充练习策略':'')
  byId('lead').value=number(policies[1].lead,2)
  byId('wing').value=policies[1].wing
  for(const [i,r] of runs.entries()){
    const values=[messages[r.through],messages[r.tail],r.passed+' / '+metadata.gates.length,
      number(r.policy.wing,0)+' m',number(r.policy.lead,2)+' s',number(r.policy.speed,2)+' m/s',
      number(r.policy.drop)+' m',String(r.policy.avoid.length)]
    for(const [j,row] of Array.from(document.querySelectorAll('tbody tr')).entries()){
      row.cells[i+1].textContent=values[j]
      row.cells[i+1].classList.toggle('bad',values[j]===messages.HIT)
    }
  }
  const hits=runs.flatMap((r,i)=>{
    if(!r.witness?.point)return []
    const z=r.witness.center.z
    return [(i?'B':'A')+' 在终点'+(z< -1140?'后 ':'前 ')+number(Math.abs(z+1140),2)+' m 首次接触。']
  })
  byId('impact').textContent=hits.join(' ')+(proposal?' B 使用调整后的操纵。':'')
  byId('respond').disabled=!runs[0].witness?.point
  display?.paths(runs)
  waiting('')
  seek(0)
}
worker.onmessage=({data})=>{
  if(data.type==='error'){waiting('');tell('无法复核。'+data.message);return}
  if(data.type==='loaded')setup(data)
  else if(data.type==='result')result(data)
}
worker.onerror=e=>{waiting('');tell('计算中断。'+e.message)}
byId('atlas').onchange=async event=>{
  const [file]=event.target.files
  event.target.value=''
  if(!file||busy)return
  waiting('正在读取…')
  try{
    if(file.size>1048576)throw Error('文件超过 1 MB')
    load(JSON.parse(await file.text()))
  }catch{waiting('');tell('请选择 1 MB 内的 Atlas JSON 文件。')}
}
for(const input of choices)input.onchange=()=>compare()
byId('model').onchange=()=>compare(proposal?policies[1]:null)
byId('respond').onclick=()=>{
  choices[1].selectedIndex=choices[0].selectedIndex
  compare(respond(policies[0],runs[0].witness.center.z))
}
byId('rerun').onclick=()=>{
  const lead=byId('lead').valueAsNumber,wing=byId('wing').valueAsNumber
  if(!(lead>=.75&&lead<=3&&Math.abs(wing)>=24&&Math.abs(wing)<=96)){
    tell('偏移绝对值应为 24–96 米，预瞄 0.75–3 秒。')
    return
  }
  compare({...policies[1],lead,wing})
}
byId('reset').onclick=()=>load(sample)
byId('fit').onclick=()=>display?.reset()
byId('focus').onclick=()=>{pause();seek(runs.find(r=>r.witness?.point).witness.tick/metadata.hz);display?.focus()}
timeline.oninput=()=>{pause();seek(duration*timeline.valueAsNumber/1000)}
function playback(now){
  if(!playing)return
  const t=(now-startTime)/1000
  seek(t)
  if(t>=duration)pause()
  else requestAnimationFrame(playback)
}
byId('play').onclick=()=>{
  if(playing){pause();return}
  playing=true
  byId('play').textContent='暂停'
  startTime=performance.now()-(timeline.valueAsNumber>=1000?0:timeline.valueAsNumber*duration)
  requestAnimationFrame(playback)
}
byId('report').onclick=()=>{
  const result={format:'jielliuq-course-study/1',...metadata,selection:choices.map((_,i)=>selected(i).id),
    proposal,scope:'Static geometry. Integrated pilot policies. No recorded inputs or live traffic.',runs}
  const a=document.createElement('a')
  a.download='course-'+metadata.seed+'.json'
  a.href=URL.createObjectURL(new Blob([JSON.stringify(result)],{type:'application/json'}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
load(sample)
