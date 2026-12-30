import * as T from 'three';
import {createRigidWorld,createRealtimeRuntime,readRigidExchange,advanceStreamMotion,
  DEFAULT_CONTROLS,createFlightState,freeGlide,requestSurface} from 'jielliuq';
import {ChunkedWorldAdapter} from 'jielliuq/three';

export const v=(x=0,y=0,z=0)=>({x,y,z});
const V=p=>new T.Vector3().copy(p);
export const labels=[
 ['Free flight','静态自由飞行'],['Surface glide','连续贴面'],['Helical ribbon','螺旋曲面'],
 ['Rising deck','移动捕获'],['Turntable','旋转平台'],['Threshold','动静转接'],
 ['Tidal relay','多面接力'],['Cross traffic','预测避障'],['Endless viaduct','流式长桥'],
 ['Local GLB','本地 GLB'],['Flight envelope','参数实验'],['Pilot replay','规划与回放'],['Migration Deck','迁移平台'],
 ['Geodesia · Ridge run','Geodesia · 越岭飞行'],
 ['Dynamis · Tidal bridge','Dynamis · 潮汐桥'],['Dynamis · Split gates','Dynamis · 回正双门'],
 ['Dynamis · Visibility limit','Dynamis · 视野边界']
];
function helix(){
  const p=[],index=[];
  for(let i=0;i<=320;i++){
    const t=i*.032;
    for(const r of [45,75])p.push(60-r*Math.cos(t),t*3,-r*Math.sin(t));
    if(i){const n=i*2;index.push(n-2,n-1,n,n,n-1,n+1)}
  }
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3)).setIndex(index);
  g.computeVertexNormals();return g;
}
async function localGLB(bytes){
  if(!bytes||bytes.byteLength>16*1024*1024)throw Error('GLB');
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  const manager=new T.LoadingManager();
  manager.setURLModifier(url=>{
    if(!/^(blob:|data:)/.test(url))throw Error('External URI');
    return url;
  });
  const {scene,animations}=await new GLTFLoader(manager).parseAsync(bytes,'');
  if(animations.length)throw Error('Animation');
  scene.updateMatrixWorld();
  const meshes=[];let budget=600000;
  scene.traverse(n=>{
    if(!n.isMesh)return;
    if(n.isSkinnedMesh||n.isInstancedMesh||n.morphTargetInfluences||
      (budget-=n.geometry.index?.count??n.geometry.attributes.position.count)<0)throw Error('Unsupported GLB');
    meshes.push(n.geometry.clone().applyMatrix4(n.matrixWorld));
  });
  if(!meshes.length)throw Error('GLB');
  return meshes;
}
export async function experiment(id,profile,bytes){
  if(id>=14&&id<=16){
    const {bridge,gates}=await import('./dynamis.js');
    return id===14?bridge(profile):gates(id===16);
  }
  if(id===13){
    const {geodesia}=await import('./geodesia.js');
    return geodesia(profile);
  }
  if(id===8)return stream();
  let spawn={position:v(0,profile.clearance,42),velocity:v(0,0,-profile.speed)};
  const bodies=[];
  const add=(id,geometry,origin,props={})=>bodies.push({id,revision:1,geometry,origin,...props});
  const deck=(id,z,l,props={},width=28)=>add(id,new T.BoxGeometry(width,2,l),v(0,-1,z),props);
  let world,limit=18000;
  if(id===12){
    const r=await fetch('./migration.json');
    if(!r.ok)throw Error('Migration');
    const exchange=await readRigidExchange(new Uint8Array(await r.arrayBuffer()));
    limit=exchange.identity.validUntil-120;
    if(limit<=0)throw Error('Migration lifetime');
    world=exchange.world;spawn=exchange.spawn;bodies.push(...exchange.visuals);
  }else if(id===9){
    const geometries=await localGLB(bytes);
    const bounds=new T.Box3();
    for(const [i,g] of geometries.entries()){
      g.computeBoundingBox();bounds.union(g.boundingBox);add('local-'+i,g,v());
    }
    const mid=bounds.getCenter(new T.Vector3());
    spawn.position=v(mid.x,bounds.max.y+profile.clearance,mid.z);
  }else if(id===2){
    add('helix',helix(),v());
    spawn={position:v(0,profile.clearance,0),velocity:v(0,1.5,-30)};
  }else if(id===4){
    add('turn',new T.CylinderGeometry(55,53,3,64),v(0,-1.5),{angular:v(0,.65)});
    spawn={position:v(34,profile.clearance),velocity:v(0,0,-34*.65)};
  }else if([7,11].includes(id)){
    deck('carrier',-40,200,{linear:v(8)},26);
    add('crossing',new T.BoxGeometry(10,22,12),v(-18,6,-52),{linear:v(32),obstacle:true});
    spawn={position:v(0,6),velocity:v(8,0,-68)};
  }else if([5,6].includes(id)){
    for(let i=0;i<10;i++){
      const z=24-48*i;
      const motion=i===0&&id===5?{}:{linear:v((i%2?1:-1)*.65),angular:v(0,i%3===2?.018:0)};
      deck('deck-'+i,z,48,motion,26);
      if(i%2===1)add('arch-'+i,new T.TorusGeometry(13.5,.72,10,72),v(0,1,z),{obstacle:true,...motion});
    }
  }else {
    deck('deck',-200,520,id===3?{linear:v(0,2),acceleration:v(0,.3)}:{});
    if(id===3)spawn.position.y+=2;
    if(id===0)spawn.position.y+=4;
  }
  world??=await createRigidWorld(bodies);
  const {speed,...limits}=profile;
  const pilot=createRealtimeRuntime(world,spawn,limits);
  let last,consent=id!==0&&id!==9;
  const command=(manual,accel,event)=>{
    const {worldTick:tick,state}=pilot.observe();
    if(event==='capture')consent=true;
    if(event==='release')consent=false;
    const input={tick,autoTransfer:consent};
    if(consent&&(tick===0||event==='capture'))input.capture=world.nearby(state.position,tick/120,profile.clearance+3)[0]?.id;
    if(event==='release')input.release=true;
    if(manual)input.acceleration=accel;
    else if(id===2){
      const toward=new T.Vector3(60-state.position.x,0,-state.position.z).normalize();
      const orbit=new T.Vector3(toward.z,0,-toward.x);
      const error=orbit.multiplyScalar(30).sub(state.velocity).multiplyScalar(2);
      input.acceleration=error.addScaledVector(toward,15).clampLength(0,90).toArray();
      input.acceleration=v(...input.acceleration);
    }
    return input;
  };
  return {world,bodies,spawn,command,limit,
    step(input){
      if(input.tick>=limit)throw Error('EPISODE_LIMIT');
      last=pilot.step(input);return last
    },
    snapshot(){return pilot.observe().state},
    receipt(){return last},
    dispose(){for(const b of bodies)b.geometry.dispose()}
  };
}

// The static stream has a resident collision window and its own coverage
// check. Render and BVH buffers have separate lifetimes.
function stream(){
  const adapter=new ChunkedWorldAdapter(),bodies=[];
  const origin=v(),length=96;
  let flight=createFlightState({position:v(0,6),yaw:0,speed:66}),glide=freeGlide(),tick=0,last;
  const spawn={position:flight.position,velocity:flight.velocity};
  let center;
  function sync(){
    const cell=Math.round(-flight.position.z/length);
    if(cell===center)return;
    center=cell;
    for(const b of [...bodies])if(Math.abs(b.index-cell)>4){
      adapter.removeChunk(b.id);b.geometry.dispose();bodies.splice(bodies.indexOf(b),1);
    }
    for(let index=cell-4;index<=cell+4;index++)if(!bodies.some(b=>b.index===index)){
      const id='span-'+index,z=-index*length;
      const geometry=new T.BoxGeometry(32,2,length).translate(0,-1,z);
      geometry.computeBoundingBox();
      adapter.addChunk({id,geometry:geometry.clone(),origin,bounds:geometry.boundingBox,chunkX:0,chunkZ:index});
      bodies.push({id,geometry,index,revision:1,origin});
    }
  }
  sync();
  const provider={
    get collisionRevision(){return adapter.collisionRevision},
    queryNearest:(p,r)=>adapter.queryNearest(p,r),
    queryGlide:(p,r)=>adapter.queryGlide(p,r),
    queryGlideAhead:(p,r)=>adapter.queryGlide(p,r),
    isGlideVolumeCovered:(p,r)=>Math.abs(p.z+center*length)+r<4.5*length,
    glideChordClear:(a,b,r)=>!adapter.sweepSphere(a,b,r)
  };
  const snapshot=()=>({tick,position:flight.position,velocity:flight.velocity,phase:glide.phase,
    contact:glide.contactPoint&&glide.normal?{point:glide.contactPoint,normal:glide.normal,id:glide.surfaceId}:null});
  return {bodies,spawn,command:(manual,a,event)=>({tick,event:event||(!tick?'capture':null),
    input:{yaw:a.x/80,pitch:a.y/80,roll:0,boost:a.z<0}}),snapshot,receipt:()=>last,
    step(cmd){
      if(tick!==cmd.tick)throw Error('Tick');
      const next=advanceStreamMotion(flight,cmd.event?requestSurface(glide,cmd.event):glide,cmd.input,
        {world:provider,bodyRadius:3.2,worldUp:v(0,1),settings:DEFAULT_CONTROLS});
      if(next.status!=='ready'||!next.clear)return last={ok:false,reason:'WAITING',state:snapshot()};
      glide=next.candidate.state;flight=next.candidate.flight;tick++;sync();
      return last={ok:true,reason:'ACCEPTED',state:snapshot(),trajectory:[flight.position,V(flight.position).addScaledVector(flight.velocity,.25)]};
    },dispose(){adapter.dispose();for(const b of bodies)b.geometry.dispose()}
  };
}
