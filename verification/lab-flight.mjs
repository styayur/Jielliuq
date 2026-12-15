// Local, fully installed hybrid packages. This probe cannot issue a qualification.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRuntime, NEUTRAL_INPUT, observeStaticIdentity, SOURCE, VERSION } from 'jielliuq';
import { decodeStaticCollision, digest } from './verdant-world.mjs';
import { stock, turnSamples } from './lab-envelope.mjs';

const pos = ([x,y,z]) => ({x,y,z});
const range = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const sat = n => Math.min(1,Math.max(-1,n));
const direction = ([x,y,z],[u,v,w]) => ({yaw:Math.atan2(x-u,z-w),pitch:Math.atan2(v-y,Math.hypot(x-u,z-w))});

export async function readLab(folder) {
  const bytes = await readFile(join(folder,'manifest.json'));
  const m = JSON.parse(bytes);
  assert.equal(m.format,'v2w-hybrid-world');
  assert.equal(m.version,1);
  assert.equal(m.generator.name,'V2Wpro Morphogenesis Lab');
  assert.deepEqual(m.coordinateFrame,{units:'meters',up:'Y',handedness:'right'});
  assert.deepEqual(m.motion,{profile:'stock',required:['static-surface']});
  assert.equal(m.chunks.length,1);
  assert.equal(m.assets.length,5);
  const transform = Array.from({length:16},(_,i)=>Number(i%5===0));
  const resources = {};
  for (const role of ['mesh','collision','motion','semantic','structure']) {
    const a = m.assets.find(x=>x.role===role);
    assert(a?.required && m.chunks[0].assetIds.includes(a.id));
    assert.match(a.sha256,/^[a-f0-9]{64}$/);
    assert.deepEqual(a.transform,transform);
    assert.equal(a.uri,'assets/'+a.sha256+(['mesh','collision'].includes(role)?'.glb':'.json'));
    assert(a.byteLength>0 && a.byteLength<=16777216);
    const data = await readFile(join(folder,a.uri));
    assert.equal(data.length,a.byteLength);
    assert.equal(digest(data),a.sha256);
    resources[role]=data;
  }
  const {motion:motionBytes,collision:collisionBytes}=resources;
  const identity = await observeStaticIdentity({...m,collisionBytes,motionBytes,transform});
  const {format,version,routes}=JSON.parse(motionBytes);
  assert.equal(format,'v2w-static-routes');
  assert.equal(version,1);
  assert(routes.length && routes.length<=64);
  for (const r of routes) {
    assert(r.points.length>=2 && r.points.length<=512 && r.points.every(p=>p.length===3 && p.every(Number.isFinite)));
  }
  return {manifest:m,manifestSha256:digest(bytes),identity,collisionBytes,routes};
}

// Pursuit supplies only inputs. Every successful or blocked tick comes from the runtime.
function run(world,source,spec) {
  const {manifest:{spawn,seed},identity}=source;
  const {id,profile='precision',speed=66,path,release,side=0,target}=spec;
  const start=path ? path[0] : spawn.position;
  const initial={episodeId:id,seed,spawn:{position:pos(start),speed,
    ...direction(start,path ? path[1] : spawn.toward)}};
  const options={world,initial,profile};
  const rt=createRuntime(options);
  const observations=[];
  let blocked=null, gate=0;
  for (let i=0;i<spec.batches;i++) {
    const {tick,flight,worldEpoch}=rt.observe();
    const input={...NEUTRAL_INPUT,boost:speed>=102,surface:i===0?'capture':i===release?'release':'none'};
    if (path) {
      const {position:p,velocity:v}=flight;
      while (gate<path.length-1 && range(p,pos(path[gate]))<31) gate++;
      const [x,,z]=path[gate], dx=x-p.x,dz=z-p.z;
      input.yaw=sat(2*(v.z*dx-v.x*dz)/Math.max(1,dx*dx+dz*dz)/1.25);
    } else if (i>=9) {
      input.yaw=side;
      if (release!==undefined && i>=release+4 && i<release+7) input.pitch=0.45;
    }
    const result=rt.step({schemaVersion:'0.1',commandId:'c'+tick,episodeId:id,worldEpoch,expectedTick:tick,ticks:12,input});
    assert(result.ok,JSON.stringify(result.error));
    const o=rt.observe();
    observations.push({tick:o.tick,phase:o.phase,surface:o.contact?.surfaceId,position:o.flight.position});
    if (result.blocked) { blocked=result.blocked; break; }
  }
  const record=rt.exportReplay();
  const replay=createRuntime(options).runReplay(record);
  assert(replay.ok,JSON.stringify(replay));
  let a=initial.spawn.position,lastV=null, minMarginM=Infinity,maxCurvature=0,maxRoll=0,maxPitch=0,
    minSpeed=Infinity,maxSpeed=0,distanceM=0;
  for (const {trace} of record.commands) for (const [x,y,z,u,v,w,pitch,yaw,roll] of trace) {
    assert([x,y,z,u,v,w,pitch,yaw,roll].every(Number.isFinite));
    const b={x,y,z}, length=range(a,b), speed=Math.hypot(u,v,w);
    const mid={x:(x+a.x)/2,y:(y+a.y)/2,z:(z+a.z)/2};
    assert.equal(world.sweepSphere(a,b,stock.bodyRadiusM),null);
    const margin=(world.queryNearest(mid,100)?.distance??100)-stock.bodyRadiusM-length/2;
    minMarginM=Math.min(minMarginM,margin);
    const velocity=[u/speed,v/speed,w/speed];
    if (lastV && length>0) maxCurvature=Math.max(maxCurvature,
      Math.hypot(...velocity.map((n,i)=>n-lastV[i]))/length);
    lastV=velocity;
    maxPitch=Math.max(maxPitch,Math.abs(pitch));
    maxRoll=Math.max(maxRoll,Math.abs(roll));
    minSpeed=Math.min(minSpeed,speed);
    maxSpeed=Math.max(maxSpeed,speed);
    distanceM+=length;
    a=b;
  }
  const events=record.commands.flatMap(c=>c.receipt.events);
  const firstGlideTick=events.find(e=>e.phase==='GLIDING')?.tick;
  const first=observations.findIndex(x=>x.phase==='GLIDING');
  const last=observations.at(-1);
  const from=!target?-1:observations.findIndex(o=>o.phase==='GLIDING' && o.surface===spec.from);
  const clear=!blocked && minMarginM>0 && replay.tick===spec.batches*12;
  const recovery=events.find(e=>e.tick>firstGlideTick && e.phase==='RECOVERY');
  const reached=target ? clear && from>=0 && observations.slice(from+1).some(o=>o.phase==='GLIDING' && o.surface===target &&
    range(o.position,pos(path.at(-1)))<24) : undefined;
  const summary={id,profile,speed,target,blocked,clear,replayedTicks:replay.tick,firstGlideTick,
    fromGlideTick:observations[from]?.tick,firstRecoveryTick:recovery?.tick,
    released:release===undefined?undefined:clear && first>=0 && first<release && last.phase==='FLIGHT' &&
      observations[release-1]?.phase==='GLIDING' && observations.slice(release).some(o=>o.phase==='FLIGHT'),
    recovered:!!recovery && events.some(e=>e.tick>recovery.tick && e.phase==='FLIGHT'),
    reached,phases:[...new Set(events.map(x=>x.phase))],minMarginM,maxRoll,maxPitch,minSpeed,maxSpeed,maxCurvature,distanceM};
  return {summary,trace:{identity,record,observations}};
}

export async function probe(folder,out) {
  const source=await readLab(folder);
  const {manifest,manifestSha256,identity,routes}=source;
  const decoded=await decodeStaticCollision(source,routes.map(r=>r.surfaceId));
  try {
    // Match Skimmer's installed finite-file contract including empty exterior space.
    const world={...decoded.world,isGlideVolumeCovered:(p,r)=>Number.isFinite(p.x+p.y+p.z+r) && r>=0};
    const specs=[];
    for (const profile of ['precision','classic']) for (const speed of [34,66,102,116]) {
      specs.push({id:profile+'-'+speed,profile,speed,release:12,batches:33});
    }
    specs.push({id:'drop',side:1,batches:55});
    for (const a of routes) for (const b of routes) {
      if (a===b || range(pos(a.points.at(-1)),pos(b.points[0]))>0.001) continue;
      const path=[...a.points.slice(-18),...b.points.slice(1,19)];
      specs.push({id:'transfer-'+specs.length,from:a.surfaceId,target:b.surfaceId,path,batches:34});
    }
    await mkdir(out);
    const samples=[];
    for (const spec of specs) {
      const {summary,trace}=run(world,source,spec);
      if (spec.from) summary.from=spec.from;
      samples.push(summary);
      await writeFile(join(out,spec.id+'.json'),JSON.stringify(trace));
    }
    const report={version:VERSION,source:SOURCE,manifestSha256,identity,geometry:decoded.geometry,
      mode:'EXPERIMENTAL / Legacy',motionQualified:false,stock,turns:turnSamples(),samples};
    await writeFile(join(out,'probe.json'),JSON.stringify(report,null,2)+'\n');
    return report;
  } finally { decoded.dispose(); }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const [folder,out,envelope]=process.argv.slice(2);
  assert(folder && out,'Usage: node verification/lab-flight.mjs PACKAGE NEW_OUTPUT [V2W_ENVELOPE_JS]');
  if (envelope) assert.deepEqual((await import(pathToFileURL(resolve(envelope)))).STOCK_ENVELOPE,stock);
  const {samples}=await probe(folder,out);
  console.table(samples.map(({id,firstGlideTick,blocked,released,recovered,reached,minMarginM})=>
    ({id,firstGlideTick,blocked,released,recovered,reached,minMarginM})));
}
