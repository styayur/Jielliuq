import { Quaternion, Vector3 } from 'three';
import { clamp, type Vec3 } from '../core/math.js';
import type { SurfaceQuery } from '../world/worldTypes.js';
import type { FlightState } from './flightModel.js';
import { clearChord, glideTuning, type GlideContext } from './surfaceTrajectory.js';

type Contact = SurfaceQuery & { contact: NonNullable<SurfaceQuery['contact']> };
const vec = (p: Vec3) => new Vector3().copy(p);

export function transportTangent(tangent: Vec3, from: Vec3, to: Vector3) {
  if (from.x === to.x && from.y === to.y && from.z === to.z)
    return vec(tangent).projectOnPlane(to).normalize();
  return vec(tangent).applyQuaternion(new Quaternion().setFromUnitVectors(vec(from), to))
    .projectOnPlane(to).normalize();
}

interface PreviousPatch {
  normal?: Vec3;
  contactPoint?: Vec3;
  surfaceVelocity?: Vec3;
  geometryId?: string;
  surfaceId?: string;
  logicalSurfaceId?: string;
}

// A probe close to the last supporting plane can see the floor even when the
// nearest face to the aircraft is a ceiling. Restore distance and sidedness
// at the pilot's position; the offset probe itself is never collision evidence.
export function continuationContact(previous: PreviousPatch, position: Vec3, nearest: SurfaceQuery | null,
  dt: number, ctx: GlideContext): SurfaceQuery | null {
  if (!previous.contactPoint || !previous.normal) return nearest;
  const n = vec(previous.normal), center = vec(position);
  // At coincident or almost coplanar seams, retain the previous support only
  // while the projected foot remains on that actual triangle patch.
  if (nearest?.contact && previous.surfaceId && nearest.surfaceId!==previous.surfaceId &&
      n.dot(nearest.contact.normal)>0.995) {
    const prior=ctx.world.querySurface?.(position,nearest.distance+0.025,previous.surfaceId);
    if (prior?.contact && prior.contact.geometryId===previous.geometryId &&
      n.dot(prior.contact.normal)>0.995 &&
      vec(position).sub(prior.point).cross(prior.contact.normal).length()<0.025) return prior;
  }
  const anchor = vec(previous.contactPoint);
  if (previous.surfaceVelocity) anchor.addScaledVector(previous.surfaceVelocity, dt);
  if (nearest?.contact && nearest.surfaceId === previous.surfaceId &&
      nearest.contact.geometryId === previous.geometryId && n.dot(nearest.contact.normal) > 0.84 &&
      Math.abs(vec(nearest.point).sub(anchor).dot(n)) < 0.3) return nearest;
  const probe = center.clone().addScaledVector(n, 0.18 - center.clone().sub(anchor).dot(n));
  const hit = ctx.world.queryGlide?.(probe, 1.25);
  if (!hit?.contact) return nearest;
  const offset = center.sub(hit.point);
  const normal = vec(hit.contact.normal);
  if (normal.dot(offset) < 0) normal.negate();
  const distance = offset.length();
  if (normal.dot(n) < 0.84 || offset.dot(normal) < distance * 0.97 ||
      (previous.logicalSurfaceId && hit.contact.logicalSurfaceId &&
       previous.logicalSurfaceId !== hit.contact.logicalSurfaceId)) return nearest;
  return { ...hit, distance, contact: { ...hit.contact, normal } };
}

interface Patch {
  hit: Contact;
  center: Vector3;
  normal: Vector3;
  heading: Vector3;
  seconds: number;
  parent?: Patch;
  turn: number;
  firstTurn: number;
  distance: number;
  curvature: number;
  cost: number;
  lateralAcceleration: number;
}

export interface PatchGuidance {
  speedLimit: number;
  turnRate: number;
  normalLead: number;
  normalAcceleration: number;
  peakCurvature: number;
  depth: number;
}

// Bounds apply per 15 Hz planning tick. A clear straight continuation needs
// just one branch. At an edge retain alternatives for both steering signs.
const stations = 8, beamWidth = 9;
const following = glideTuning.followingAcceleration, braking = 90;
const footprintTolerance = 0.10;

function sweptEdge(ctx: GlideContext, from: Vector3, to: Vector3, begin: number, end: number) {
  if (clearChord(ctx, from, to, begin, end, following)) return true;
  // The world's enclosing ball is conservative. Subdivide a long chord near
  // parallel walls before ruling out a corridor wide enough for the aircraft.
  const count = Math.min(8, Math.ceil(from.distanceTo(to) / 1.6));
  if (count < 2) return false;
  function covered(first: number, last: number, startPoint: Vector3, endPoint: Vector3,
    startTime: number, endTime: number): boolean {
    if (clearChord(ctx, startPoint, endPoint, startTime, endTime, following)) return true;
    return last - first > 1 && subdivide(first, last, startPoint, endPoint, startTime, endTime);
  }
  function subdivide(first: number, last: number, startPoint: Vector3, endPoint: Vector3,
    startTime: number, endTime: number): boolean {
    const middle = Math.floor((first + last) / 2);
    const point = from.clone().lerp(to, middle / count);
    const time = begin + (end - begin) * middle / count;
    return covered(first, middle, startPoint, point, startTime, time) &&
      covered(middle, last, point, endPoint, time, endTime);
  }
  return subdivide(0, count, from, to, begin, end);
}

export function clearCoast(flight: FlightState, ctx: GlideContext) {
  const seconds = 2 / glideTuning.planningHz, from = vec(flight.position);
  return sweptEdge(ctx, from, from.clone().addScaledVector(flight.velocity, seconds), 0, seconds);
}

// A settled straight segment has zero steering cost. Verify every station
// and swept edge, but avoid constructing a search graph when no edge can
// improve the solution. Re-enter the general solver at the first ambiguity.
function straightSupport(root: Patch, ctx: GlideContext, spacing: number, interval: number,
  clearance: number, dt: number): PatchGuidance | undefined {
  const { normal, heading, hit } = root;
  if (ctx.onPatchProbe || Math.abs(root.lateralAcceleration) > 1e-12 ||
      normal.lengthSq() !== 1 || Math.abs(heading.lengthSq()-1)>1e-12 || heading.dot(normal) !== 0 ||
      vec(hit.contact.velocity).lengthSq() !== 0 || Math.abs(hit.distance-clearance)>1e-12 ||
      vec(hit.point).addScaledVector(normal,clearance).distanceToSquared(root.center)>1e-18) return;
  let prev = root.center, seconds = 0, point = hit.point, rise = 0;
  const probe = new Vector3(), offset = new Vector3();
  for (let i = 0; i < stations; ++i) {
    const end = seconds + interval;
    const height = clearance + (hit.distance-clearance)*Math.exp(-3.5*end);
    probe.copy(point).addScaledVector(heading,spacing).addScaledVector(normal,height);
    const next = ctx.world.queryGlideAhead ? ctx.world.queryGlideAhead(probe,11,end) :
      ctx.world.queryGlide?.(probe,11);
    if (!next?.contact || next.surfaceId !== hit.surfaceId || next.contact.geometryId !== hit.contact.geometryId ||
        !(Math.abs(next.distance-height)<1e-12) || !(normal.distanceToSquared(next.contact.normal)<1e-26) ||
        offset.copy(next.contact.velocity).lengthSq() !== 0 ||
        offset.subVectors(next.point,point).dot(normal) !== 0) return;
    const center = vec(next.point).addScaledVector(next.contact.normal,height);
    if (!(probe.distanceToSquared(center) < 1e-16) ||
        !clearChord(ctx,prev,center,seconds,end,following)) return;
    if (i===0) rise = offset.subVectors(next.point,hit.point)
      .addScaledVector(next.contact.normal,clearance).addScaledVector(normal,-clearance).dot(normal);
    prev = center;
    seconds = end;
    point = next.point;
  }
  return { speedLimit: Infinity, turnRate: 0, normalLead: clamp(rise * dt / interval ** 2, -8, 8),
    normalAcceleration: clamp(2 * rise / interval ** 2, -following, following), peakCurvature: 0, depth: stations };
}

export function planSurfacePatches(flight: FlightState, rootHit: Contact, tangent: Vector3,
  ctx: GlideContext, dt: number, acceleration?: Vec3): PatchGuidance | null {
  const speed = tangent.length();
  if (!(speed > 1)) return null;
  const spacing = clamp(speed / glideTuning.planningHz, 2.8, 7), interval = spacing / speed;
  const steering = Math.min(0.30, following * 0.72 * interval / speed);
  const clearance = (ctx.config?.clearance??glideTuning.clearance) + 1.4 * flight.control.pitch;
  const root: Patch = { hit: rootHit, center: vec(flight.position), normal: vec(rootHit.contact.normal).normalize(),
    heading: tangent.clone().normalize(), seconds: 0, cost: 0, distance: 0, curvature: 0, turn: 0, firstTurn: 0,
    lateralAcceleration: acceleration ? vec(acceleration).dot(vec(rootHit.contact.normal).cross(tangent).normalize()) : 0 };
  const direct = straightSupport(root,ctx,spacing,interval,clearance,dt);
  if (direct) return direct;
  const query = (p: Vector3, range: number, time: number) => ctx.world.queryGlideAhead
    ? ctx.world.queryGlideAhead(p, range, time) : ctx.world.queryGlide?.(p, range);

  // Scratch vectors belong to this plan. No reference escapes via a probe,
  // collision callback or a retained node in the beam.
  const scratch = new Vector3(), cross = new Vector3(), displacement = new Vector3();
  let lateralEdge = false, blockedEdge = false;
  function extend(parent: Patch, turn: number, span = spacing): Patch | undefined {
    const stepTime = span / speed;
    const requestedAcceleration = turn * speed / stepTime;
    const targetAcceleration = Math.sign(requestedAcceleration) * Math.min(Math.abs(requestedAcceleration),
      Math.sqrt(2 * glideTuning.followingJerk * Math.abs(requestedAcceleration) * dt));
    const accelerationDelta = targetAcceleration - parent.lateralAcceleration;
    const rampSeconds = Math.min(stepTime, Math.abs(accelerationDelta) / glideTuning.followingJerk);
    const lateralAcceleration = parent.lateralAcceleration + Math.sign(accelerationDelta) * glideTuning.followingJerk * rampSeconds;
    const averageAcceleration = lateralAcceleration - (lateralAcceleration - parent.lateralAcceleration) * rampSeconds / (2 * stepTime);
    const appliedTurn = averageAcceleration * stepTime / speed;
    const heading = appliedTurn === 0 ? parent.heading : parent.heading.clone().applyAxisAngle(parent.normal, appliedTurn);
    const chordHeading = appliedTurn === 0 ? heading : scratch.copy(parent.heading).applyAxisAngle(parent.normal, appliedTurn / 2);
    const velocity = parent.hit.contact.velocity;
    if (!ctx.world.queryGlideAhead && displacement.copy(velocity).lengthSq() > 1e-8) return;
    const seconds = parent.seconds + stepTime;
    // queryGlideAhead accepts a future world-space probe, but returns a point
    // in the current pose. Store nodes in world space at their arrival time.
    const foot = vec(parent.hit.point).addScaledVector(velocity, seconds).addScaledVector(chordHeading, span);
    const height = clearance + (rootHit.distance - clearance) * Math.exp(-3.5 * seconds);
    const probe = foot.clone().addScaledVector(parent.normal, height);
    let hit = query(probe, 11, seconds);
    if (hit?.contact) {
      const footprint = displacement.copy(probe).sub(hit.point).addScaledVector(hit.contact.velocity, -seconds)
        .projectOnPlane(parent.normal);
      const lateral = Math.abs(footprint.dot(cross.crossVectors(heading,parent.normal)));
      if (lateral > footprintTolerance && lateral > Math.abs(footprint.dot(heading))) lateralEdge = true;
    }
    // A cruising-height probe can land on the shared edge of two faces at a
    // convex ridge. Check its footprint close to the deck before deciding
    // whether there is finite support ahead.
    if (!hit?.contact || scratch.copy(hit.contact.normal).dot(parent.normal) < 0.70 ||
        Math.abs(hit.distance - height) > 1.2 || hit.surfaceId !== parent.hit.surfaceId ||
        displacement.copy(probe).sub(hit.point).addScaledVector(hit.contact.velocity, -seconds)
          .projectOnPlane(scratch.copy(hit.contact.normal)).lengthSq() > footprintTolerance ** 2) {
      probe.copy(foot).addScaledVector(parent.normal, 0.35);
      hit = query(probe, Math.max(3.2, spacing * 0.65), seconds);
    }
    if (!hit?.contact || !Number.isFinite(hit.distance) ||
        !(scratch.copy(velocity).distanceToSquared(hit.contact.velocity) <= 0.25) ||
        (hit.surfaceId === parent.hit.surfaceId && hit.contact.geometryId !== parent.hit.contact.geometryId)) {
      ctx.onPatchProbe?.({ seconds, turn, span, reason: 'CONTACT' });
      return;
    }
    const point = foot.copy(hit.point).addScaledVector(hit.contact.velocity, seconds);
    const normal = vec(hit.contact.normal);
    if (!(Math.abs(normal.lengthSq() - 1) <= 0.01)) {
      ctx.onPatchProbe?.({ seconds, turn, span, reason: 'FRAME' });
      return;
    }
    if (normal.dot(parent.normal) < 0) normal.negate();
    // The probe must land on the finite face. A closest vertex dangling
    // beside a gap can have the right normal and an unusable contact point.
    const residual = displacement.copy(probe).sub(point).projectOnPlane(normal);
    const overhang = residual.length();
    const alignment = normal.dot(parent.normal);
    const sideways = Math.abs(residual.dot(cross.crossVectors(heading,normal)));
    if (sideways > footprintTolerance && sideways > Math.abs(residual.dot(heading)) && alignment >= 0.70) {
      lateralEdge = true;
      ctx.onPatchProbe?.({ seconds, turn, span, alignment, overhang, sideways, reason: 'LATERAL_EDGE' });
      return;
    }
    if (alignment < 0.70 || overhang > 0.55) {
      ctx.onPatchProbe?.({ seconds, turn, span, alignment, overhang, sideways, reason: 'FOOTPRINT',
        origin: parent.center, position: point, normal, heading, lateralAcceleration });
      return;
    }
    const center = point.addScaledVector(normal, height);
    const relativeChord = displacement.copy(center).sub(parent.center).addScaledVector(velocity, -stepTime);
    const distance = relativeChord.length();
    if (!(relativeChord.dot(heading) >= span * 0.42 && distance <= span * 1.75)) {
      ctx.onPatchProbe?.({ seconds, turn, span, alignment, overhang, sideways, reason: 'REACH' });
      return;
    }
    if (!sweptEdge(ctx, parent.center, center, parent.seconds, seconds)) {
      blockedEdge = true;
      ctx.onPatchProbe?.({ seconds, turn, span, alignment, overhang, sideways, reason: 'COLLISION' });
      return;
    }
    ctx.onPatchProbe?.({ seconds, turn, span, alignment, overhang, sideways, reason: 'ACCEPTED',
      origin: parent.center, position: center, normal, heading, lateralAcceleration });
    const forward = transportTangent(heading, parent.normal, normal);
    const curvature = forward.distanceTo(parent.heading) / distance;
    const same = parent.hit.contact.logicalSurfaceId
      ? hit.contact.logicalSurfaceId === parent.hit.contact.logicalSurfaceId
      : hit.surfaceId === parent.hit.surfaceId;
    return { hit: hit as Contact, center, normal, heading: forward, seconds, parent,
      turn, firstTurn: parent === root ? turn : parent.firstTurn, distance, curvature, lateralAcceleration,
      // With equal turn costs a receding horizon can keep deferring a needed
      // turn by one station until the aircraft runs off a narrowing ribbon.
      cost: parent.cost + Math.abs(turn) * (1 + parent.seconds / (stations * interval))
        + 0.15 * sideways + (same ? 0 : 0.03) };
  }

  const intent=clamp((ctx.input??flight.control).roll+(ctx.input??flight.control).yaw,-1,1);
  let best = root, depth = 0;
  for (; depth < stations; depth++) {
    let next = extend(best, 0);
    if (!next && !lateralEdge) {
      // An offset path can change faces twice within one coarse chord on a
      // rough or concave mesh. Resolve its two swept half-edges before coasting.
      const mid = extend(best, 0, spacing / 2);
      if (mid) next = extend(mid, 0, spacing / 2);
    }
    if (!next) break;
    best = next;
  }
  // Distinguish a narrow guide ribbon from the open side of a broad slope.
  // A normal change plus an unsolicited hard turn can reattach to a lower
  // ledge. Prefer a proven straight runout there. Retain assistance on thin
  // ribbons and named surfaces, and always honour active pilot steering.
  const hasShoulder = () => {
    const side = root.heading.clone().cross(root.normal).setLength(ctx.bodyRadius);
    for (const sign of [-1,1]) {
      const p = vec(rootHit.point).addScaledVector(side,sign).addScaledVector(root.normal, .35);
      const support = query(p,.55,0);
      if (support?.contact && root.normal.dot(support.contact.normal) >= .98 &&
          p.sub(support.point).projectOnPlane(root.normal).length() <= footprintTolerance) return true;
    }
    return false;
  };
  const freeEdge = depth < stations && !rootHit.contact.logicalSurfaceId &&
    Math.abs(intent) < .05 && root.normal.clone().cross(ctx.worldUp).length() > .01 &&
    hasShoulder() && clearCoast(flight,ctx);
  if (depth < stations && !blockedEdge && !freeEdge) {
    const complete: Patch[] = [];
    const rank = (patch: Patch) => patch.cost - 0.25 * intent * patch.firstTurn;
    for (const turn of [steering, -steering]) {
      let turning: Patch | undefined = root;
      for (let turningSteps = 1; turningSteps <= stations && turning; turningSteps++) {
        turning = extend(turning, turn);
        let endpoint = turning;
        for (let level = turningSteps; level < stations && endpoint; level++)
          endpoint = extend(endpoint, 0);
        if (endpoint) complete.push(endpoint);
      }
    }
    let frontier = [root];
    for (let level = 1; level <= stations; level++) {
      const candidates: Patch[] = [];
      for (const parent of frontier) for (const turn of [0, steering, -steering]) {
        const child = extend(parent, turn);
        if (child) candidates.push(child);
      }
      if (!candidates.length) break;
      candidates.sort((a,b)=>rank(a)-rank(b));
      frontier = [];
      for (const child of candidates) {
        if (!frontier.some(p => p.firstTurn === child.firstTurn)) frontier.push(child);
      }
      for (const child of candidates) {
        if (frontier.length >= beamWidth) break;
        if (!frontier.includes(child)) frontier.push(child);
      }
      // A bend needs a full verified run-out. Steering sideways merely to
      // postpone the end of a deck can point recovery into a canyon wall.
      if (level === stations) complete.push(...frontier);
    }
    if (complete.length) {
      complete.sort((left, right) => rank(left) - rank(right));
      const winner = complete[0];
      const ambiguous = Math.abs(intent)<0.05 && winner.firstTurn !== 0 && complete.some(p =>
        p.firstTurn === -winner.firstTurn && Math.abs(p.cost - winner.cost) < 1e-5);
      if (!ambiguous) { best = winner; depth = stations; }
    }
  }
  if (best === root) return null;
  // Propagate feasible corner speeds back to the first edge. Clamp the actual
  // velocity separately every physics tick so a new route cannot snap speed.
  let speedLimit = Infinity, first = best, peakCurvature = 0;
  for (let node = best; node.parent; node = node.parent) {
    ctx.onPatchProbe?.({ seconds: node.seconds, turn: node.turn, span: node.distance, reason: 'SELECTED',
      origin: node.parent.center, position: node.center, normal: node.normal, heading: node.heading,
      lateralAcceleration: node.lateralAcceleration });
    // A regular faceted arc can alternate between one and two face changes
    // per chord. Integrate curvature over two chords, retaining a local cap
    // for isolated sharp folds.
    const mean = (node.curvature * node.distance + first.curvature * first.distance) / (node.distance + first.distance);
    const curvature = Math.max(node.curvature * 0.85, mean);
    peakCurvature = Math.max(peakCurvature, curvature);
    speedLimit = Math.min(Math.sqrt(speedLimit ** 2 + 2 * braking * node.distance),
      curvature > 0 ? Math.sqrt(following * 0.65 / curvature) : Infinity);
    first = node;
  }
  const offsetChord = vec(first.hit.point).sub(root.hit.point)
    .addScaledVector(first.normal, clearance).addScaledVector(root.normal, -clearance);
  return { speedLimit, turnRate: first.turn / first.seconds, depth, peakCurvature,
    normalAcceleration: clamp(2 * offsetChord.dot(root.normal) / first.seconds ** 2, -following, following),
    normalLead: clamp(offsetChord.dot(root.normal) * dt / first.seconds ** 2, -8, 8) };
}
