import {BufferGeometry,Float32BufferAttribute,Vector3} from 'three';
import {createRigidWorld,point,type RigidSurface} from './rigid.js';
import {SOURCE,VERSION} from './identity.js';
import {isSha256} from './capabilities.js';

type MeshData={positions:number[];indices:number[]};
interface Body {
  id:string;revision:number;firstTick:number;endTick:number;obstacle:boolean;
  origin:number[];linear:number[];angular:number[];acceleration:number[];orientation:number[];
  render:string;collision:string;model:string;maxSpeed:number;maxAcceleration:number;bounds:number[][];
}
export interface RigidExchange {
  schema:'v2w-rigid/1';worldId:string;worldVersion:string;seed:number;validUntil:number;
  coordinates:'RH-Y-up-m';fixedHz:120;required:string[];
  spawn:{position:number[];velocity:number[]};resources:Record<string,MeshData>;bodies:Body[];
}
function check(value:unknown):asserts value {
  if(!value)throw Error('INVALID_RIGID_EXCHANGE');
}
function tuple(a:number[],size=3) {
  check(Array.isArray(a)&&a.length===size&&a.every(Number.isFinite));return a;
}
const vec=(a:number[])=>new Vector3().fromArray(tuple(a));
const validId=(s:string)=>typeof s==='string'&&/^[a-zA-Z0-9._-]{1,128}$/.test(s);

/** Parse bytes once, hash the same snapshot and verify conservative bounds
 * against decoded collision vertices. No qualification is read from the file. */
export async function readRigidExchange(bytes:Uint8Array) {
  check(bytes instanceof Uint8Array && bytes.length<=32*1024*1024);
  const data=Uint8Array.from(bytes);
  const doc:RigidExchange=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(data));
  check(doc?.schema==='v2w-rigid/1'&&doc.fixedHz===120&&doc.coordinates==='RH-Y-up-m'&&
    validId(doc.worldId)&&validId(doc.worldVersion)&&Number.isInteger(doc.seed)&&doc.seed>=0&&doc.seed<=0xffffffff&&
    Number.isInteger(doc.validUntil)&&doc.validUntil>0&&doc.validUntil<=432000&&
    Array.isArray(doc.required)&&doc.required.length===2&&doc.required.includes('triangles')&&doc.required.includes('fixed-axis')&&
    Array.isArray(doc.bodies)&&doc.bodies.length>0&&doc.bodies.length<=512);
  let budget=4000000;
  function mesh(key:string){
    check(typeof key==='string'&&Object.hasOwn(doc.resources,key));
    const {positions:p,indices:i}=doc.resources[key];
    check(Array.isArray(p)&&Array.isArray(i)&&i.length>0&&p.length%3===0&&i.length%3===0&&
      (budget-=p.length+i.length)>=0&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<=1e5)&&
      i.every(n=>Number.isInteger(n)&&n>=0&&n<p.length/3));
    const g=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(p,3)).setIndex(i);
    g.computeBoundingBox();
    return g;
  }
  const spawn={position:point(vec(doc.spawn.position)),velocity:point(vec(doc.spawn.velocity))};
  const surfaces:RigidSurface[]=[];
  const visuals=doc.bodies.map(b=>{
    check(validId(b.id)&&Number.isInteger(b.firstTick)&&Number.isInteger(b.endTick)&&b.endTick<=doc.validUntil&&
      Number.isSafeInteger(b.revision)&&typeof b.obstacle==='boolean');
    const geometry=mesh(b.collision),display=mesh(b.render);
    display.computeVertexNormals();
    const p=vec(b.origin),a=vec(b.acceleration),v=vec(b.linear),w=vec(b.angular);
    check(b.model==='fixed-axis'||(b.model==='static'&&a.lengthSq()+v.lengthSq()+w.lengthSq()===0));
    const [x,y,z,q]=tuple(b.orientation,4);
    const box=geometry.boundingBox!;
    const r=Math.hypot(...box.min.toArray().map((x,i)=>Math.max(Math.abs(x),Math.abs(box.max.getComponent(i)))));
    const t=b.endTick/120;
    check(Number.isFinite(b.maxSpeed)&&Number.isFinite(b.maxAcceleration)&&
      b.maxSpeed>=Math.max(v.length(),v.clone().addScaledVector(a,t).length())+r*w.length()&&
      b.maxAcceleration>=a.length()+r*w.lengthSq());
    const lower=vec(b.bounds[0]),upper=vec(b.bounds[1]);
    for(let i=0;i<3;i++){
      const speed=v.getComponent(i),acc=a.getComponent(i);
      for(const u of [0,t,acc?Math.max(0,Math.min(t,-speed/acc)):0]){
        const pos=p.getComponent(i)+speed*u+.5*acc*u*u;
        check(pos-r>=lower.getComponent(i)&&pos+r<=upper.getComponent(i));
      }
    }
    const {id,revision,obstacle,firstTick,endTick}=b;
    surfaces.push({id,revision,obstacle,firstTick,endTick,geometry,origin:point(p),acceleration:point(a),
      linear:point(v),angular:point(w),orientation:{x,y,z,w:q}});
    return {id,revision,geometry:display,obstacle};
  });
  const world=await createRigidWorld(surfaces);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
  const {worldId,worldVersion,seed,validUntil}=doc;
  const identity=Object.freeze({worldId,worldVersion,seed,validUntil,digest,fingerprint:world.fingerprint,source:SOURCE,version:VERSION});
  return {world,spawn,visuals,identity};
}
export type ExchangeIdentity=Awaited<ReturnType<typeof readRigidExchange>>['identity'];
export interface RigidQualification {
  schema:'jielliuq-rigid-qualification/1';identity:ExchangeIdentity;profileSha256:string;replaySha256:string;
}
const idFields=(i:ExchangeIdentity)=>validId(i.worldId)&&validId(i.worldVersion)&&
  Number.isSafeInteger(i.seed)&&Number.isSafeInteger(i.validUntil)&&isSha256(i.digest)&&isSha256(i.fingerprint);
export function admitsRigidExchange(installed:ExchangeIdentity,profileSha256:string,trusted:readonly RigidQualification[]){
  return !!installed&&idFields(installed)&&isSha256(profileSha256)&&installed.source===SOURCE&&installed.version===VERSION&&
    Array.isArray(trusted)&&trusted.some(r=>r?.identity&&r.schema==='jielliuq-rigid-qualification/1'&&isSha256(r.replaySha256)&&
      r.profileSha256===profileSha256&&Object.entries(installed).every(([k,v])=>r.identity[k as keyof ExchangeIdentity]===v));
}
