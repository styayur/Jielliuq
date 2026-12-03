import { resolveMotionConfig, type MotionConfig } from './config.js';
import { FLIGHT, createFlightState, type SpawnState } from './flight/flightModel.js';
import { freeGlide } from './flight/surfaceGlide.js';
import { DEFAULT_CONTROLS } from './flight/controlSettings.js';
import { glideTuning } from './flight/surfaceTrajectory.js';
import type { SurfaceProvider, SweepHit } from './world/worldTypes.js';
import { advanceMotion } from './motion.js';
import { inspectMotionState, requestSurface } from './integration.js';
import { invalidField, type Command } from './contracts.js';
import { SOURCE, VERSION } from './identity.js';
export { SOURCE, VERSION };
export interface StaticWorld extends SurfaceProvider {
  readonly epoch:number;
  readonly fingerprint:string;
  isGlideVolumeCovered:NonNullable<SurfaceProvider['isGlideVolumeCovered']>;
  glideChordClear:NonNullable<SurfaceProvider['glideChordClear']>;
}
export interface Episode { episodeId:string; seed:number; spawn:SpawnState }
interface MotionEvent {tick:number;code:string;phase:string;surfaceId?:string}
interface Receipt {tick:number;executed:number;events:MotionEvent[];impact?:SweepHit;blocked?:'COVERAGE_MISSING'|'COLLISION'}
interface Entry {command:Command;receipt:Receipt;trace:number[][]}
interface Replay {format:'jielliuq-input/1';version:string;source:string;world:string;worldEpoch:number;
  profile:string;initial:Episode;commands:Entry[]}
const json=<T>(v:T):T=>JSON.parse(JSON.stringify(v));
const canonical=(v:unknown):string=>JSON.stringify(v,(_,x)=>x && typeof x==='object' && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])) : x);
function checkInitial(initial:Episode) {
  const p=initial?.spawn?.position,s=initial?.spawn;
  if (!p || typeof initial.episodeId!=='string' || !initial.episodeId.length || Array.from(initial.episodeId).length>128 ||
      !Number.isSafeInteger(initial.seed) || ![p.x,p.y,p.z,s.yaw,s.pitch??0,s.speed??66].every(Number.isFinite) ||
      (s.speed??66)<FLIGHT.minSpeed || (s.speed??66)>FLIGHT.maxSpeed) throw Error('INVALID_INITIAL_STATE');
}
export function createRuntime(options:{world:StaticWorld;initial:Episode;profile?:'classic'|'precision';config?:Partial<MotionConfig>}) {
  const {world}=options;
  const profile=options.profile??'precision';
  if (profile!=='classic' && profile!=='precision') throw Error('INVALID_PROFILE');
  const config=resolveMotionConfig(options.config);
  const settings={...DEFAULT_CONTROLS,profile,cruiseSpeed:config.cruiseSpeed,boostSpeed:config.boostSpeed};
  const {bodyRadius}=config;
  let worldEpoch=world.epoch, fingerprint=world.fingerprint;
  const worldChanged=()=>worldEpoch!==world.epoch || fingerprint!==world.fingerprint;
  const spawnFlight=(episode:Episode)=>createFlightState({...episode.spawn,speed:episode.spawn.speed??config.cruiseSpeed});
  const profileId=canonical({flight:FLIGHT,glide:glideTuning,profile,config});
  checkInitial(options.initial);
  let initial=json(options.initial),flight=spawnFlight(initial),glide=freeGlide();
  let tick=0,entries:Entry[]=[];
  let receipts=new Map<string,Entry>(),recent:MotionEvent[]=[];
  const identity=()=>({format:'jielliuq-input/1' as const,version:VERSION,source:SOURCE,world:fingerprint,
    worldEpoch,profile:profileId});
  const error=(code:string,message:string)=>({ok:false as const,error:{code,message,tick}});
  const observe=()=>{
    const covered=!worldChanged() && world.isGlideVolumeCovered(flight.position,bodyRadius);
    const hit=covered?world.queryGlide?.(flight.position,90):null;
    return json({version:VERSION,profile,config,obstruction:entries.at(-1)?.receipt.impact??null,episodeId:initial.episodeId,worldEpoch,tick,flight,
      mode:glide.phase==='FLIGHT'?'flight':glide.phase==='ARMED'?'seeking':
        ['DETACHING','RECOVERY'].includes(glide.phase)?'releasing':'assisted',
      phase:glide.phase,motion:inspectMotionState(glide,flight.speed),coverage:covered?'ready':'missing',contact:hit??null,
      clearance:hit?hit.distance-bodyRadius:null,constraintError:hit && glide.phase==='GLIDING'?hit.distance-config.clearance:null,
      events:recent});
  };
  function execute(command:Command, missingAt?:number) {
    const field=invalidField(command);
    if (field) return error('INVALID_INPUT',field);
    if (command.episodeId!==initial.episodeId) return error('STALE_EPISODE','episodeId');
    if (worldChanged() || command.worldEpoch!==worldEpoch) return error('STALE_WORLD','worldEpoch');
    const cached=receipts.get(command.commandId);
    if (cached) return canonical(cached.command)===canonical(command)?{ok:true as const,...json(cached.receipt)}
      :error('COMMAND_CONFLICT','commandId');
    if (command.expectedTick!==tick) return error('TICK_MISMATCH','expectedTick');
    const events:MotionEvent[]=[], trace:number[][]=[];
    const receipt:Receipt={tick,executed:0,events};
    const event=(code:string)=>events.push({tick,code,phase:glide.phase,...(glide.surfaceId?{surfaceId:glide.surfaceId}:{})});
    const before={flight,glide,tick};
    try {
      for (let i=0;i<command.ticks;i++) {
        if (tick===missingAt || !world.isGlideVolumeCovered(flight.position,bodyRadius)) {receipt.blocked='COVERAGE_MISSING';break;}
        const action=i===0?command.input.surface:'none';
        const request=action==='none'?glide:requestSurface(glide,action);
        const {pitch,roll,yaw,boost}=command.input;
        const {candidate}=advanceMotion(flight,request,{pitch,roll,yaw,boost},{world,worldUp:{x:0,y:1,z:0},bodyRadius,settings,config});
        const a=flight.position,b=candidate.flight.position;
        const center={x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2};
        if (!world.isGlideVolumeCovered(center,bodyRadius+Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)/2)) {
          receipt.blocked='COVERAGE_MISSING';break;
        }
        if (!world.glideChordClear(a,b,bodyRadius,0,FLIGHT.fixedDt)) {
          receipt.blocked='COLLISION';receipt.impact=world.sweepSphere?.(a,b,bodyRadius)??undefined;
          if (action==='release') event('RELEASE_BLOCKED');
          break;
        }
        const old=glide;
        flight=candidate.flight;glide=candidate.state;tick++;
        if(action==='release' && request.phase===old.phase) event('RELEASE_ACK');
        if(request.phase!==old.phase) events.push({tick,code:action.toUpperCase(),phase:request.phase});
        if(glide.speedLimit!==undefined && glide.speedLimit<flight.speed && !(old.speedLimit!==undefined && old.speedLimit<flight.speed)) event('CURVATURE_BRAKING');
        if(glide.captureReason && glide.captureReason!==old.captureReason) event(glide.captureReason);
        if(request.phase!==glide.phase || request.surfaceId!==glide.surfaceId) {
          const timeout=request.phase==='ARMED' && glide.phase==='FLIGHT';
          event(timeout?(old.captureReason??(world.queryNearest(b,90)?'NO_CLEAR_PATH':'NO_SURFACE')):'PHASE_CHANGE');
        }
        const {position:p,velocity:v,attitude:r}=flight;
        trace.push([p.x,p.y,p.z,v.x,v.y,v.z,r.pitch,r.yaw,r.roll]);
      }
      if (worldChanged()) throw Error('STALE_WORLD');
    } catch (cause) {
      ({flight,glide,tick}=before);
      return error(worldChanged()?'STALE_WORLD':'WORLD_QUERY_FAILED',String(cause));
    }
    receipt.executed=trace.length;receipt.tick=tick;
    if(receipt.blocked) event(receipt.blocked);
    recent=events;
    const entry={command:json(command),receipt,trace};
    entries.push(entry);receipts.set(command.commandId,entry);
    return {ok:true as const,...json(receipt)};
  }
  const exportReplay=():Replay=>json({...identity(),initial,commands:entries});
  const captureSnapshot=()=>json({format:'jielliuq-snapshot/1',replay:exportReplay(),tick,flight,glide,recent});
  function reset(next:Episode) {
    const saved={initial,flight,glide,tick,entries,receipts,recent,worldEpoch,fingerprint};
    try { checkInitial(next); } catch { return error('INVALID_INITIAL_STATE','spawn, episodeId or seed'); }
    try {
      initial=json(next);flight=spawnFlight(initial);glide=freeGlide();
      tick=0;entries=[];recent=[];receipts=new Map();worldEpoch=world.epoch;fingerprint=world.fingerprint;
      const state=observe();
      if (worldChanged()) throw Error('STALE_WORLD');
      return {ok:true as const,...state};
    } catch(cause) {
      ({initial,flight,glide,tick,entries,receipts,recent,worldEpoch,fingerprint}=saved);
      return error('WORLD_QUERY_FAILED',String(cause));
    }
  }
  // Transactional import. Rebuilding the prefix also restores trajectory vectors and retry receipts.
  function importRecord(replay:Replay, snapshot?:ReturnType<typeof captureSnapshot>) {
    if(worldChanged())return error('STALE_WORLD','reset required');
    const id=identity();
    if (!replay || Object.entries(id).some(([k,v])=>replay[k as keyof Replay]!==v))
      return error('REPLAY_MISMATCH','engine, schema, profile or world fingerprint');
    if (!Array.isArray(replay.commands)) return error('INVALID_REPLAY','commands');
    try {checkInitial(replay.initial);} catch {return error('INVALID_REPLAY','initial');}
    const saved={initial,flight,glide,tick,entries,receipts,recent};
    try {
      const startState=reset(replay.initial);
      if(!startState.ok)throw Error(startState.error.code);
      for (const entry of replay.commands) {
        const start=tick,len=entries.length,result=execute(entry.command,entry.receipt.blocked==='COVERAGE_MISSING'?entry.receipt.tick:undefined);
        if (!result.ok || entries.length!==len+1) throw Error('command at tick '+start);
        const generated=entries[len];
        if (canonical(generated.receipt)!==canonical(entry.receipt)) throw Error('receipt at tick '+start);
        if (!Array.isArray(entry.trace) || entry.trace.length!==generated.trace.length) throw Error('trace at tick '+start);
        for(let i=0;i<generated.trace.length;i++) if(canonical(generated.trace[i])!==canonical(entry.trace[i]))
          throw Error('trajectory at tick '+(start+i+1));
      }
      if(snapshot && canonical(snapshot)!==canonical(captureSnapshot())) throw Error('snapshot state');
      return {ok:true as const,tick};
    } catch(e) {
      ({initial,flight,glide,tick,entries,receipts,recent}=saved);
      return error('REPLAY_DIVERGED',String(e));
    }
  }
  function observeAgent() {
    const o=observe(),blocked=entries.at(-1)?.receipt.blocked;
    const suggestion=worldChanged()?'RESET_WORLD':blocked==='COLLISION'?'CHANGE_HEADING_OR_RESET':
      blocked==='COVERAGE_MISSING'?'WAIT_FOR_COVERAGE':glide.retryReleaseAt?'CONTINUE_TO_EXIT':'CONTINUE';
    return {tick,episodeId:initial.episodeId,worldEpoch,phase:glide.phase,speed:flight.speed,
      surfaceId:o.contact?.surfaceId??null,clearance:o.clearance,blocked:blocked??null,suggestion,events:recent.slice(-8).map(e=>({...e}))};
  }
  return {observe,observeAgent,step:(command:Command)=>execute(command),reset,exportReplay,captureSnapshot,runReplay:(r:Replay)=>importRecord(r),
    restoreSnapshot:(s:ReturnType<typeof captureSnapshot>)=>s?.format==='jielliuq-snapshot/1'
      ?importRecord(s.replay,s):error('INVALID_SNAPSHOT','format')};
}
