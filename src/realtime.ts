import {Vector3} from 'three';
import {HZ,point,vector,type Encounter,type RigidWorld} from './rigid.js';
import {canonical,rigidSolver,type Frame,type RigidSpawn,type SphereProfile,type RigidCommand} from './rigidRuntime.js';
import type {Vec3} from './core/math.js';

export interface PilotCommand extends RigidCommand {
  /** Consent for a local continuation of an existing contact only. */
  autoTransfer?:boolean;
}
export interface PilotLimits extends SphereProfile {
  minSpeed:number;
  maxDeceleration:number;
  maxTurnRate:number;
  maxCurvature:number;
  predictionDistance:number;
  captureSeconds:number;
  up:Vec3;
  maxSlope:number;
}
interface Snapshot {
  worldTick:number;
  committed:number;
  state:Frame;
  blocked:boolean;
}
interface Decision extends Snapshot {
  ok:boolean;
  reason:'WAITING'|'INFEASIBLE'|'RESET_REQUIRED'|'ACCEPTED'|'BRAKE'|'EVADE';
  events:string[];
  risk:Encounter|null;
  trajectory:Vec3[];
  applied:RigidCommand|null;
}
type Entry={input:PilotCommand;covered:boolean;outcome:Decision};
const clone=structuredClone;
const dt=1/HZ;

/** One call per host tick. A coverage gap requires certification of the
 * entire stationary interval before resuming. A failed witness invalidates
 * the body until the host re-spawns it. The last good frame is historical. */
export function createRealtimeRuntime(world:RigidWorld,spawn:RigidSpawn,options:Partial<PilotLimits>={},firstTick=0) {
  const {minSpeed=0,maxDeceleration=options.maxAcceleration??160,maxTurnRate=5,maxCurvature=1,
    predictionDistance=70,captureSeconds=.35,up={x:0,y:1,z:0},maxSlope=Math.PI,...sphere}=options;
  const {initial,propose,validate,profile,identity}=rigidSolver(world,spawn,sphere);
  const {maxAcceleration,radius,clearance,captureWindow,maxBend}=profile;
  const vertical=vector(up);
  if(!Number.isSafeInteger(firstTick)||firstTick<0||firstTick>=3600*HZ||
    ![maxDeceleration,maxTurnRate,maxCurvature,predictionDistance,captureSeconds,maxSlope].every(n=>Number.isFinite(n)&&n>0)||
    !Number.isFinite(minSpeed)||minSpeed<0||minSpeed>profile.maxSpeed||maxSlope>Math.PI||captureSeconds>5||maxDeceleration>maxAcceleration||predictionDistance>2000||
    vertical.lengthSq()<1e-10) throw Error('INVALID_PILOT_LIMITS');
  vertical.normalize();
  const metadata={...identity,format:'jielliuq-host/1',firstTick,minSpeed,maxDeceleration,maxTurnRate,maxCurvature,
    predictionDistance,captureSeconds,up:point(vertical),maxSlope};
  const start:Snapshot={worldTick:firstTick,committed:0,state:{...initial,tick:firstTick},blocked:false};
  let current=start,log:Entry[]=[];
  function decide(s:Snapshot,cmd:PilotCommand,covered:boolean):Decision {
    const {worldTick:tick,state,committed}=s;
    if(!cmd||Array.isArray(cmd)||cmd.tick!==tick||typeof covered!=='boolean'||
      (cmd.autoTransfer!==undefined&&typeof cmd.autoTransfer!=='boolean')) throw Error('STALE_TICK');
    const {autoTransfer,...request}=cmd;
    const failed=(reason:'WAITING'|'INFEASIBLE'|'RESET_REQUIRED',risk:Encounter|null=null):Decision=>({
      ok:false,reason,state,worldTick:tick+1,committed,events:[reason],risk,trajectory:[],applied:null,blocked:reason!=='WAITING'
    });
    const t=tick/HZ;
    if(t>=3600) throw Error('TIME_LIMIT');
    // A gap can refuse before propose() gets a chance to validate the envelope.
    if(s.blocked||!covered||tick!==state.tick)validate({...state,tick},request);
    if(s.blocked)return failed('RESET_REQUIRED');
    if(!covered)return failed('WAITING');
    if(tick-state.tick>HZ)return failed('RESET_REQUIRED');
    if(tick>state.tick){
      const gap=world.sweep(state.position,state.position,radius,state.tick/HZ,t);
      if(gap)return failed('INFEASIBLE',gap);
    }
    const frame={...state,tick,contact:tick===state.tick?state.contact:null};
    const v=vector(frame.velocity),x=vector(frame.position),speed=v.length();
    const old=frame.contact;
    const horizon=Math.min(1,predictionDistance/Math.max(1,speed),(3600*HZ-tick)*dt);
    const planeOK=(n:Vec3)=>vertical.dot(n)>=Math.cos(maxSlope)-1e-9;
    const steer=(next:Frame,velocity=frame.velocity)=>{
      const v=vector(velocity),speed=v.length();
      const w=vector(next.velocity);
      const angle=speed*w.length()>1e-9?v.angleTo(w):0;
      return w.length()+1e-8>=Math.min(speed,minSpeed) && (speed-w.length())<=maxDeceleration*dt+1e-8 &&
        angle<=Math.min(maxTurnRate,speed*maxCurvature)*dt+1e-8;
    };
    let applied:RigidCommand=request;
    let nominal=propose(frame,request);
    if(nominal.ok && nominal.state.contact && (!planeOK(nominal.state.contact.normal) ||
        (!old && Math.abs(vector(nominal.state.velocity).sub(nominal.state.contact.velocity)
        .dot(nominal.state.contact.normal))>maxAcceleration*captureSeconds))){
      applied={tick,release:true,acceleration:request.acceleration};
      nominal=propose(frame,applied);
    }
    // Look one chord ahead of the boundary. Overlapping equally good
    // successors are ambiguous and must not be resolved by surface name.
    if(old && autoTransfer && !request.capture && !request.release && nominal.ok) {
      const n=vector(old.normal),ahead=x.clone().addScaledVector(v,2*dt);
      const supports=world.nearby(x,t,clearance+captureWindow);
      const candidates=[];
      for(const hit of supports){
        const normal=vector(hit.normal),angle=n.angleTo(normal);
        if(!planeOK(normal)||angle>maxBend || hit.distance<=radius ||
            angle>maxCurvature*Math.max(speed*dt,.001)+1e-6 ||
            vector(hit.point).distanceTo(old.point)>captureWindow+speed*dt ||
            vector(hit.velocity).distanceTo(old.velocity)>maxAcceleration*captureSeconds)continue;
        const next=world.contact(hit.id,ahead,Math.min(t+2*dt,3600),clearance+captureWindow);
        if(!next||hit.revision!==next.revision||normal.dot(next.normal)<Math.cos(maxBend))continue;
        const residual=ahead.clone().sub(next.point).projectOnPlane(vector(next.normal)).length();
        if(residual>1e-4)continue;
        const trial={...request,capture:hit.id};
        const proposal=propose(frame,trial);
        if(!proposal.ok||!proposal.state.contact||!planeOK(proposal.state.contact.normal)||!steer(proposal.state))continue;
        const cost=Math.abs(next.distance-clearance)+angle+residual;
        candidates.push({trial,proposal,cost});
      }
      candidates.sort((a,b)=>a.cost-b.cost);
      if(!candidates.some(c=>c.trial.capture===old.id)&&candidates.length &&
          (!candidates[1]||candidates[1].cost-candidates[0].cost>1e-5)){
        applied=candidates[0].trial;
        nominal=candidates[0].proposal;
      }
    }
    const accept=(result:Extract<ReturnType<typeof propose>,{ok:true}>,action:RigidCommand,
      reason:'ACCEPTED'|'BRAKE'|'EVADE',risk:Encounter|null,trajectory:Vec3[]):Decision=>({
      ok:true,reason,worldTick:tick+1,committed:committed+1,state:result.state,blocked:false,
      events:[...(tick>state.tick?['RESUMED']:[]),...result.events,...(risk?[reason]:[])],risk,trajectory,applied:action
    });
    // Forecast constant velocity after the requested step. This prediction
    // never substitutes for the exact sweep on every executed tick.
    const u=(tick+1)/HZ;
    let risk:Encounter|null=null;
    if(nominal.ok){
      const next=nominal.state;
      const end=vector(next.position).addScaledVector(next.velocity,Math.max(0,horizon-dt));
      if(horizon>dt+1e-9)risk=world.sweep(next.position,end,radius,u,t+horizon);
      // A linear coast can cut straight through the support during capture.
      // Resolve that specific ambiguity against the same feedback law as the
      // next tick. Every simulated chord still checks every collider.
      if(risk && next.contact?.id===risk.id && steer(next)){
        const trajectory=[next.position];
        let cursor=next;
        const ticks=Math.min(3600*HZ,tick+Math.ceil(horizon*HZ));
        while(cursor.tick<ticks){
          const future=propose(cursor,{tick:cursor.tick,acceleration:request.acceleration});
          if(!future.ok){risk=future.hazard;break}
          if(!future.state.contact || future.state.contact.id!==next.contact.id ||
            !planeOK(future.state.contact.normal) || !steer(future.state,cursor.velocity))break;
          cursor=future.state;
          if(cursor.tick%6===0||cursor.tick===ticks)trajectory.push(cursor.position);
        }
        if(cursor.tick===ticks)return accept(nominal,applied,'ACCEPTED',null,trajectory);
      }
      if(!risk && steer(next))return accept(nominal,applied,'ACCEPTED',null,[next.position,point(end)]);
    }else risk=nominal.hazard;
    const forward=speed?v.clone().normalize():vector(risk?.relativeVelocity??vertical).normalize();
    const axis=old?vector(old.normal):vertical.clone();
    let side=forward.clone().cross(axis);
    if(side.lengthSq()<1e-8)side=forward.clone().cross(Math.abs(forward.x)<.8?new Vector3(1,0,0):new Vector3(0,1,0));
    side.normalize();
    const other=side.clone().cross(forward).normalize();
    const lateral=Math.min(maxAcceleration,speed?speed*maxTurnRate:maxAcceleration,
      speed?speed*speed*maxCurvature:maxAcceleration)*.995;
    const toward=vector(risk?.normal??axis).projectOnPlane(forward).normalize();
    // Evaluate a family of bounded impulses in the relative motion frame.
    // A short rollout followed by coasting limits needless loss of progress.
    const paths=[toward,side,side.clone().negate(),other,other.clone().negate(),
      forward.clone().negate()];
    for(const [index,dir] of paths.entries()){
      const brake=index===paths.length-1;
      if(!dir.lengthSq())continue;
      if(brake && speed<=minSpeed)continue;
      const power=brake?Math.min(maxDeceleration,(speed-minSpeed)*HZ):lateral;
      const action={tick,release:true,acceleration:point(dir.clone().multiplyScalar(power))};
      const first=propose(frame,action);
      if(!first.ok||!steer(first.state))continue;
      let pos=vector(first.state.position),vel=vector(first.state.velocity);
      const path=[point(pos)];
      let safe=true;
      // Group future semi-implicit steps. For constant acceleration the
      // maximum deviation at sample k is |a| k(N-k) dt²/2.
      for(let i=1;i<Math.ceil(horizon*HZ);){
        const count=Math.min(6,Math.ceil(horizon*HZ-1e-9)-i,3600*HZ-tick-i);
        if(count<=0)break;
        const a=i<25||brake?power:0;
        const duration=count*dt;
        const limit=brake?Math.min(a,Math.max(0,vel.length()-minSpeed)/duration):a;
        const end=pos.clone().addScaledVector(vel,duration)
          .addScaledVector(dir,.5*limit*duration*(duration+dt));
        vel.addScaledVector(dir,limit*duration);
        if(vel.length()>profile.maxSpeed+1e-6 ||
          world.sweep(pos,end,radius+limit*duration**2/8,(tick+i)/HZ,(tick+i+count)/HZ)){
          safe=false;break;
        }
        pos=end;path.push(point(pos));i+=count;
      }
      if(safe)return accept(first,action,brake?'BRAKE':'EVADE',risk,path);
    }
    return failed('INFEASIBLE',risk);
  }
  const observe=():Snapshot=>clone({state:current.state,worldTick:current.worldTick,committed:current.committed,blocked:current.blocked});
  const preview=(input:PilotCommand,covered=true)=>clone(decide(current,clone(input),covered));
  function step(input:PilotCommand,covered=true){
    const cmd=clone(input),outcome=decide(current,cmd,covered);
    current=outcome;log.push({input:cmd,covered,outcome});
    return clone(outcome);
  }
  const exportReplay=()=>clone({...metadata,log});
  function restore(record:ReturnType<typeof exportReplay>){
    const {log:entries,...meta}=record;
    if(!Array.isArray(entries)||canonical(meta)!==canonical(metadata))throw Error('REPLAY_IDENTITY');
    let s=start;
    const history:Entry[]=[];
    for(const entry of entries){
      // Applied commands may share their acceleration with the input.
      const input=clone(entry.input);
      const outcome=decide(s,input,entry.covered);
      if(canonical(outcome)!==canonical(entry.outcome))throw Error('REPLAY_DIVERGED');
      s=outcome;history.push({input,covered:entry.covered,outcome});
    }
    current=s;log=history;return observe();
  }
  return Object.freeze({observe,preview,step,exportReplay,restore,
    batch:(commands:readonly PilotCommand[])=>commands.map(cmd=>step(cmd))});
}
