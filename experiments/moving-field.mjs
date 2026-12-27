// Experimental single rigid owner. Distances to other objects and reliable
// collision witnesses still come from the host's full geometry interface.
import {Quaternion,Vector3} from 'three';
import {createIntrinsicMesh,createRigidWorld,HZ,vector} from 'jielliuq';

// Restrict signing to small, closed outward convex indexed shells. Validate
// every supporting plane against every vertex once, outside the control loop.
function shell(geometry){
  const position=geometry.getAttribute('position'),indices=geometry.index?.array;
  if(!indices||!position||position.count<4||position.count>2048||indices.length>12288||
    indices.length!==6*(position.count-2)||position.itemSize!==3||
    geometry.drawRange.start!==0||geometry.drawRange.count<indices.length||geometry.groups.length)return null;
  const points=Array.from({length:position.count},(_,i)=>new Vector3().fromBufferAttribute(position,i));
  if(new Set(points.map(p=>p.toArray().join(','))).size!==points.length)return null;
  try{createIntrinsicMesh(points,indices)}catch{return null}
  const edges=new Map(),planes=[];
  const centroid=points.reduce((p,q)=>p.add(q),new Vector3()).divideScalar(points.length);
  for(let i=0;i<indices.length;i+=3){
    const ids=indices.slice(i,i+3),[a,b,c]=Array.from(ids,x=>points[x]);
    const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize(),d=normal.dot(a);
    if(d-normal.dot(centroid)<=1e-6||points.some(p=>normal.dot(p)>d+1e-9))return null;
    planes.push({normal,d});
    for(let k=0;k<3;k++){
      const u=ids[k],v=ids[(k+1)%3],key=Math.min(u,v)+','+Math.max(u,v);
      edges.set(key,(edges.get(key)??0)+1);
    }
  }
  if([...edges.values()].some(count=>count!==2))return null;
  return p=>planes.every(({normal,d})=>normal.dot(p)<=d);
}

export async function movingField(surface,{cell=.5,range=8,capacity=4096}={}){
  if(!Number.isFinite(cell)||!(cell>=.01&&cell<=range&&range<=1000)||
     !Number.isInteger(capacity)||capacity<1||capacity>262144)throw Error('FIELD_LIMIT');
  const inside=shell(surface.geometry);
  if(!inside)return null;
  const {id}=surface;
  const world=await createRigidWorld([surface]);
  const cache=new Map();
  let hits=0,misses=0;
  function probe(position,tick,covers){
    if(!Number.isSafeInteger(tick)||tick<0||tick>3600*HZ)throw Error('TICK');
    const pose=world.pose(id,tick/HZ);
    if(!pose?.active)return null;
    const q=new Quaternion().copy(pose.quaternion);
    const local=vector(position).sub(pose.origin).applyQuaternion(q.clone().invert());
    const center=local.clone().divideScalar(cell).round().multiplyScalar(cell);
    const origin=center.clone().applyQuaternion(q).add(pose.origin);
    if(covers?.(origin.clone(),range,tick)!==true)return null;
    const key=center.toArray().join(',');
    let value=cache.get(key);
    if(value===undefined){
      const contact=world.nearby(origin,tick/HZ,range,true)[0];
      const d=contact?.distance??range;
      if(!(d>=0&&d<=range))return null;
      value=inside(center)?-d:d;
      if(cache.size>=capacity)cache.delete(cache.keys().next().value);
      cache.set(key,value);
      misses++;
    }else hits++;
    // Signed distance is 1-Lipschitz. Truncation gives only a one-sided bound.
    const error=local.distanceTo(center)+1e-7;
    const lower=value<=-range?null:value-error,upper=value>=range?null:value+error;
    const sign=lower!==null&&lower>0?'OUTSIDE':upper!==null&&upper<0?'INSIDE':'UNKNOWN';
    return {lower,upper,sign};
  }
  return Object.freeze({world,probe,stats:()=>({cells:cache.size,hits,misses})});
}
