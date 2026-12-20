import { Vector3 } from 'three';
import { HZ, point, vector, type RigidContact, type RigidWorld } from './rigid.js';
import type { Vec3 } from './core/math.js';
import { SOURCE, VERSION } from './identity.js';

export interface SphereProfile {
  radius: number;
  clearance: number;
  captureWindow: number;
  maxAcceleration: number;
  maxSpeed: number;
  /** Maximum angle between successive support normals in radians. */
  maxBend: number;
}
export const sphereDefaults = Object.freeze({
  radius:3.2, clearance:6, captureWindow:3, maxAcceleration:160, maxSpeed:150, maxBend:0.5
});
export interface RigidCommand {
  tick: number;
  capture?: string;
  release?: boolean;
  /** World m/s². Normal input is projected out during support. */
  acceleration?: Vec3;
}
export interface RigidSpawn { position: Vec3; velocity: Vec3 }
export interface Frame extends RigidSpawn {
  tick: number;
  phase: 'FLIGHT' | 'CAPTURING' | 'GLIDING' | 'RECOVERY';
  contact: RigidContact | null;
}
const copy = <T>(value:T):T => structuredClone(value);
export const canonical = (value:unknown) => JSON.stringify(value,(_,v) => {
  if (typeof v === 'number' && !Number.isFinite(v)) throw Error('NONFINITE_RECORD');
  return v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v;
});
function limits(partial: Partial<SphereProfile>) {
  const options = {...sphereDefaults,...partial};
  const {radius,clearance,captureWindow,maxAcceleration,maxSpeed,maxBend} = options;
  if (!Object.keys(options).every(k=>Object.hasOwn(sphereDefaults,k)) ||
      !Object.values(options).every(Number.isFinite) ||
      radius < 0.05 || radius > 20 || clearance < radius+0.05 || clearance > 40 ||
      captureWindow <= 0 || captureWindow > 25 || maxAcceleration <= 0 || maxAcceleration > 1000 ||
      maxSpeed <= 0 || maxSpeed > 2000 || maxBend <= 0 || maxBend > Math.PI/2)
    throw Error('INVALID_RIGID_PROFILE');
  return Object.freeze(options);
}
const dt = 1/HZ;
const phaseFor = (distance:number,clearance:number) =>
  Math.abs(distance-clearance) < 0.08 ? 'GLIDING' as const : 'CAPTURING' as const;

/** A single tick is atomic. A blocked tick does not advance the world or agent clock. */
export function rigidSolver(world: RigidWorld, spawn: RigidSpawn, config: Partial<SphereProfile> = {}) {
  const profile = limits(config);
  const {radius,clearance,captureWindow,maxAcceleration,maxSpeed,maxBend} = profile;
  const start = {position:point(vector(spawn.position)),velocity:point(vector(spawn.velocity,maxSpeed))};
  if (vector(start.velocity).length() > maxSpeed) throw Error('EXCESS_SPEED');
  const initial: Frame = {...start,tick:0,phase:'FLIGHT',contact:null};
  const identity = {version:VERSION,source:SOURCE,format:'jielliuq-rigid/1',world:world.fingerprint,
    epoch:world.epoch,profile,spawn:start};
  function validate(frame: Frame, input: RigidCommand) {
    if (!input || Array.isArray(input) || input.tick !== frame.tick || !Number.isSafeInteger(input.tick)) throw Error('STALE_TICK');
    if (input.tick >= HZ*3600) throw Error('TIME_LIMIT');
    if (Object.keys(input).some(k=>!['tick','capture','release','acceleration'].includes(k)) ||
        (input.release !== undefined && typeof input.release !== 'boolean') ||
        (input.capture !== undefined && (typeof input.capture !== 'string' ||
          !input.capture.trim() || input.capture.length>128 || input.release))) throw Error('INVALID_REQUEST');
    if (input.acceleration && Object.keys(input.acceleration).some(k=>!['x','y','z'].includes(k)))
      throw Error('INVALID_ACCELERATION');
    const a = input.acceleration === undefined ? new Vector3() : vector(input.acceleration,maxAcceleration);
    if (a.length() > maxAcceleration+1e-10) throw Error('EXCESS_ACCELERATION');
    return a;
  }
  function propose(frame:Frame,input:RigidCommand){
    const a=validate(frame,input);
    const t = frame.tick/HZ, u = (frame.tick+1)/HZ;
    const x = vector(frame.position), v = vector(frame.velocity);
    const old = frame.contact, target = input.capture ?? old?.id;
    const events: string[] = [];
    const reach = clearance+captureWindow;
    const hit = !input.release && target ? world.contact(target,x,t,reach) : null;
    let nextV = v.clone().addScaledVector(a,dt).clampLength(0,maxSpeed);
    let nextX = x.clone().addScaledVector(nextV,dt);
    let contact: RigidContact | null = null;
    if (input.release) {
      if (old) events.push('RELEASED');
    } else if (hit && hit.distance > radius &&
        (!old || (old.id !== hit.id || old.revision === hit.revision) &&
          vector(old.normal).dot(hit.normal) >= Math.cos(maxBend))) {
      const normal = vector(hit.normal);
      // The offset center rotates too. Remove omega cross (clearance * n)
      // before transporting its tangent, then restore it at the new normal.
      const omega = vector(world.pose(hit.id,t)!.angular);
      const spin = omega.clone().cross(normal).multiplyScalar(hit.distance);
      const localV = v.clone().sub(hit.velocity).sub(spin).projectOnPlane(normal);

      // d(v_surface)/dt at the attachment point plus rotation of the tangent.
      // The next sampled patch supplies the new normal and point velocity.
      const tangent = localV.addScaledVector(a.projectOnPlane(normal),dt);
      const angular = omega;
      if (angular.lengthSq()) tangent.applyAxisAngle(angular.clone().normalize(),angular.length()*dt);
      const predicted = world.contact(hit.id,nextX,u,reach+maxSpeed*dt);
      if (predicted && predicted.revision === hit.revision &&
          normal.dot(predicted.normal) >= Math.cos(maxBend)) {
        const n = vector(predicted.normal);
        const radial = v.clone().sub(hit.velocity).dot(normal);
        const desired = tangent.projectOnPlane(n).add(predicted.velocity)
          .add(omega.clone().cross(n).multiplyScalar(predicted.distance))
          .addScaledVector(n,radial + (144*(clearance-hit.distance)-24*radial)*dt);
        const dv = desired.sub(v).clampLength(0,maxAcceleration*dt);
        const followed = v.clone().add(dv).clampLength(0,maxSpeed);
        const at = x.clone().addScaledVector(followed,dt);
        const support = world.contact(hit.id,at,u,reach);
        if (support && support.revision === hit.revision && n.dot(support.normal) >= Math.cos(maxBend)
            && normal.dot(support.normal) >= Math.cos(maxBend)
            && at.clone().sub(support.point).dot(support.normal) >= support.distance*0.995) {
          nextX = at; nextV = followed; contact = support;
          if (!old) events.push('CAPTURED');
          else if (old.id !== support.id) events.push('TRANSFERRED');
        }
      }
    }
    if (!contact && target && !input.release) events.push(old ? 'SUPPORT_LOST' : 'CAPTURE_MISSED');
    const hazard = world.sweep(x,nextX,radius,t,u);
    if (hazard) return {ok:false as const,tick:frame.tick,reason:'POSSIBLE_COLLISION' as const,hazard};
    const phase = contact ? phaseFor(contact.distance,clearance) :
      old && !input.release ? 'RECOVERY' : 'FLIGHT';
    const state:Frame = {position:point(nextX),velocity:point(nextV),tick:frame.tick+1,phase,contact};
    if (phase !== frame.phase) events.push(phase);
    return {ok:true as const,state,events};
  }

  return {initial,identity,profile,propose,validate};
}

export function createRigidRuntime(world:RigidWorld, spawn:RigidSpawn, config:Partial<SphereProfile>={}) {
  const {initial,identity,propose} = rigidSolver(world,spawn,config);
  type Outcome = ReturnType<typeof propose>;
  type Entry = {input:RigidCommand;outcome:Outcome};
  let frame = initial, log: Entry[] = [];
  const observe = () => copy(frame);
  function step(input: RigidCommand) {
    const cmd = copy(input);
    const outcome = propose(frame,cmd);
    if (outcome.ok) frame = outcome.state;
    log.push({input:cmd,outcome});
    return copy(outcome);
  }
  const exportReplay = () => copy({...identity,log});
  function restore(record:ReturnType<typeof exportReplay>) {
    const {log:entries,...metadata} = record;
    if (!Array.isArray(entries) || canonical(metadata) !== canonical(identity)) throw Error('REPLAY_IDENTITY');
    let state = initial;
    const history: Entry[] = [];
    for (const row of entries) {
      const expected = propose(state,row.input);
      if (canonical(expected) !== canonical(row.outcome)) throw Error('REPLAY_DIVERGED');
      history.push({input:copy(row.input),outcome:expected});
      if (expected.ok) state = expected.state;
    }
    frame = state; log = history;
    return observe();
  }
  return Object.freeze({observe,step,exportReplay,restore,
    preview:(cmd:RigidCommand)=>propose(frame,copy(cmd)),
    batch(inputs:readonly RigidCommand[]) {
      const results: Outcome[] = [];
      for (const cmd of inputs) {
        const result = step(cmd);
        results.push(result);
        if (!result.ok) break;
      }
      return results;
    }
  });
}
