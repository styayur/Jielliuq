import {BufferGeometry,Float32BufferAttribute,Quaternion,Vector3} from 'three';
import {createDistancePredictor,rigidGeometry,HZ} from 'jielliuq';
import {movingField} from './moving-field.mjs';
import assert from 'node:assert/strict';

const indices=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5];
function box(index=indices){
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute([
    -5,-2,-3,5,-2,-3,5,2,-3,-5,2,-3,-5,-2,3,5,-2,3,5,2,3,-5,2,3
  ],3));
  geometry.setIndex(index);
  return geometry;
}
const origin={x:14,y:-7,z:11},angular={x:.3,y:.7,z:.2},linear={x:3,y:-2,z:.4};
const item={id:'test',revision:1,origin,angular,linear,geometry:box(),endTick:1200};
const covered=()=>true;
const pos=(local,tick)=>local.clone().applyQuaternion(new Quaternion()
  .setFromAxisAngle(new Vector3().copy(angular).normalize(),Math.hypot(.3,.7,.2)*tick/HZ))
  .add(origin).addScaledVector(linear,tick/HZ);
const truth=({x,y,z})=>{
  const a=Math.abs(x)-5,b=Math.abs(y)-2,c=Math.abs(z)-3;
  return Math.hypot(Math.max(a,0),Math.max(b,0),Math.max(c,0))+Math.min(0,Math.max(a,b,c));
};
for(const index of [indices.slice(0,-3),indices.slice().reverse(),[0,0,0,...indices.slice(3)]]){
  assert.equal(await movingField({...item,geometry:box(index)}),null);
}
const concave=box();
concave.getAttribute('position').setXYZ(0,0,0,0);
assert.equal(await movingField({...item,geometry:concave}),null);
const moving=await movingField(item);
assert.ok(moving);
assert.equal(moving.probe(origin,1200,covered),null);
assert.equal(moving.probe(origin,11,()=>false),null);
assert.equal(moving.probe(pos(new Vector3(0,2,0),47),47,covered).sign,'UNKNOWN');
assert.equal(moving.probe(pos(new Vector3(0,20,0),11),11,covered).upper,null);
const wall=await movingField({...item,obstacle:true});
assert.equal(wall.probe(origin,0,covered).sign,'INSIDE');
const field=rigidGeometry(moving.world,covered);
const stats={INSIDE:0,OUTSIDE:0,UNKNOWN:0};
let seed=8131;
const uniform=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32)*2-1;
const queries=[];
for(let i=0;i<12000;i++){
  const tick=i%1200;
  const local=new Vector3(uniform()*7,uniform()*4,uniform()*5);
  const p=pos(local,tick),d=truth(local);
  const result=moving.probe(p,tick,covered);
  assert.ok(result&&result.lower<=d&&(result.upper===null||result.upper>=d));
  if(result.sign==='INSIDE')assert.ok(d<0);
  if(result.sign==='OUTSIDE')assert.ok(d>0);
  stats[result.sign]++;
  queries.push([p,tick]);
}
assert.ok(moving.stats().cells<=4096);
const inFlight=[];
for(let i=0;i<12000;i++){
  const tick=Math.floor(i/10);
  const local=new Vector3(4.1*Math.cos(i*.001)+.1*(i%10),2.65+.4*Math.sin(i*.015),2*Math.cos(i*.002));
  inFlight.push([pos(local,tick),tick]);
}
const result={node:process.version,platform:process.platform,hz:HZ,cellMetres:.5,rangeMetres:8,capacity:4096,
  samples:queries.length,seed:8131,sign:stats,controls:['open','reversed','degenerate','nonconvex','inactive','missing coverage','on surface','truncated','obstacle'],
  samplesPerPass:inFlight.length,timing:'µs per query, single owner, 8 passes, new caches, alternating order, excludes construction'};
for(const [key,series] of [['nearby',inFlight],['scattered',queries]]){
  const rows={exact:[],world:[],local:[]},counts={};
  let checksum=0;
  for(let run=0;run<=8;run++){
    const local=await movingField(item);
    const global=createDistancePredictor(field,.5,8,4096);
    const probes={
      exact:(p,t)=>field.distance(p,8,t),
      world:(p,t)=>global.probe(p,t).lower,
      local:(p,t)=>local.probe(p,t,covered).lower
    };
    const order=Object.keys(probes);
    for(const name of run%2?order:order.reverse()){
      const probe=probes[name],start=performance.now();
      for(const [p,tick] of series)checksum+=probe(p,tick)??0;
      if(run)rows[name].push((performance.now()-start)*1000/series.length);
    }
    counts.world=global.stats();
    counts.local=local.stats();
  }
  assert.ok(Number.isFinite(checksum));
  const median=xs=>{const s=xs.slice().sort((a,b)=>a-b);return (s[3]+s[4])/2};
  result[key]={counts,median:Object.fromEntries(Object.entries(rows).map(([k,x])=>[k,median(x)])),rows};
}
console.log(JSON.stringify(result,null,2));
