import { Matrix4, Quaternion, Vector3 } from 'three'
import { clamp, lerp, type Vec3 } from './core/math.js'
import { point, vector } from './rigid.js'

export interface SurfaceKnot {
  position: Vec3
  /** Optional support direction, projected into the plane perpendicular to travel. */
  normal?: Vec3
}

export interface SurfaceLimits {
  cruiseSpeed: number
  maxNormalAcceleration: number
  /** Positive magnitudes, in m/s², m/s³ and m/s⁴. */
  acceleration?: number
  braking?: number
  jerk?: number
  snap?: number
  /** Bound on change of the scalar bending load v²κ, in m/s³. */
  maxNormalJerk?: number
  /** Full frame angular speed, radians/s. */
  maxAngularSpeed?: number
  /** Optional terminal cap. Zero requests a stop. */
  endSpeed?: number
}

export interface SurfacePace {
  speed: number
  acceleration: number
  jerk: number
}

function upperBound(a: Float64Array, x: number) {
  let lo = 0, hi = a.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (a[mid] <= x) lo = mid + 1
    else hi = mid
  }
  return lo
}

const unit = (v: Vector3) => {
  if (v.lengthSq() < 1e-20) throw Error('UNDEFINED_ROUTE_FRAME')
  return v.normalize()
}

/** Parallel transport with minimum twist. There is no unique shortest rotation at a reversal. */
function transported(last: Vector3, next: Vector3, normal: Vector3) {
  if (last.dot(next) < -1 + 1e-8) throw Error('ROUTE_REVERSAL')
  const rotation = new Quaternion().setFromUnitVectors(last, next)
  return unit(normal.clone().applyQuaternion(rotation).projectOnPlane(next))
}

function frames(points: Vector3[], knots: readonly SurfaceKnot[], s: Float64Array) {
  const last = points.length - 1
  const segments = points.slice(1).map((p, i) => unit(p.clone().sub(points[i])))
  const tangents = points.map((_, i) => {
    if (!i) return segments[0]
    if (i === last) return segments[i - 1]
    if (segments[i - 1].dot(segments[i]) < -1 + 1e-8) throw Error('ROUTE_REVERSAL')
    // Three-point derivative on a nonuniform arc-length grid.
    return unit(segments[i - 1].clone().multiplyScalar(s[i + 1] - s[i])
      .addScaledVector(segments[i], s[i] - s[i - 1]))
  })
  const rotations: Quaternion[] = []
  const normals: Vector3[] = []
  for (const [i, t] of tangents.entries()) {
    const specified = knots[i].normal
    const up = Math.abs(t.y) < .95 ? new Vector3(0, 1, 0) : new Vector3(0, 0, 1)
    const predicted = i ? transported(tangents[i - 1], t, normals[i - 1]) : unit(up.projectOnPlane(t))
    const normal = specified ? unit(vector(specified).projectOnPlane(t)) : predicted
    if (i && predicted.dot(normal) < -1 + 1e-8) throw Error('ROUTE_NORMAL_FLIP')
    normals.push(normal)
    rotations.push(new Quaternion().setFromRotationMatrix(
      new Matrix4().makeBasis(t, normal, t.clone().cross(normal))).normalize())
  }
  return { rotations, normals }
}

function curvature(points: Vector3[], i: number, normal: Vector3) {
  let magnitude = 0, signed = 0
  const last = points.length - 1
  // Each support is a physical three-point circumcircle, with no equal-spacing
  // assumption. Keep the most restrictive scale, including at the edge of a bend.
  for (const width of [1, 2, 4]) {
    if (2 * width > last) break
    const middle = clamp(i, width, last - width)
    const a = points[middle - width], b = points[middle], c = points[middle + width]
    const u = unit(b.clone().sub(a)), v = unit(c.clone().sub(b))
    const span = c.distanceTo(a)
    if (span < 1e-9) continue
    const k = 2 * u.clone().cross(v).length() / span
    if (k > magnitude) {
      magnitude = k
      signed = k * v.sub(u).normalize().dot(normal)
    }
  }
  return { magnitude, signed }
}

/**
 * Minimum cap over every closed interval touched by the speed filter. A
 * monotone deque keeps the construction linear even with very uneven spacing.
 */
function reserve(s: Float64Array, caps: Float64Array, radius: number) {
  const queue = new Uint32Array(s.length), result = new Float64Array(s.length)
  let first = 0, last = 0, right = 0
  for (let i = 0; i < s.length; i++) {
    const lo = s[Math.max(0, i - 1)] - radius
    const hi = s[Math.min(s.length - 1, i + 1)] + radius
    while (right < s.length && s[Math.max(0, right - 1)] <= hi) {
      while (last > first && caps[queue[last - 1]] >= caps[right]) last--
      queue[last++] = right++
    }
    while (s[Math.min(queue[first] + 1, s.length - 1)] < lo) first++
    result[i] = caps[queue[first]]
  }
  return result
}

/**
 * Smooth the continuous forward/backward acceleration envelope in *time*.
 * Averaging twice over width h makes acceleration C¹ with bounded jerk and
 * snap. Integrate only acceleration jumps within the compact support. Taking
 * differences of long absolute-time antiderivatives loses the far-field signal.
 */
function timing(s: Float64Array, caps: Float64Array, limits: Required<SurfaceLimits>) {
  const { cruiseSpeed, braking, acceleration, jerk, snap, endSpeed } = limits
  const h = Math.max((braking + acceleration) / jerk, Math.sqrt(2 * (braking + acceleration) / snap))
  if (h > 3600) throw Error('INVALID_ROUTE_WINDOW')
  const radius = cruiseSpeed * h, last = s.length - 1
  const v = reserve(s, caps, radius)
  if (endSpeed > 0) {
    for (let i = last; i >= 0 && s[Math.min(last, i + 1)] >= s[last] - radius; i--) {
      v[i] = Math.min(v[i], endSpeed)
    }
  } else v[last] = 0
  for (let i = last - 1; i >= 0; i--) {
    v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * braking * (s[i + 1] - s[i])))
  }
  const t = new Float64Array(s.length), a = new Float64Array(s.length)
  for (let i = 1; i <= last; i++) {
    const ds = s[i] - s[i - 1]
    v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * acceleration * ds))
    const dt = 2 * ds / (v[i] + v[i - 1])
    t[i] = t[i - 1] + dt
    if (!Number.isFinite(t[i]) || t[i] === t[i - 1]) throw Error('UNRESOLVED_ROUTE_TIME')
    a[i - 1] = (v[i] - v[i - 1]) / dt
  }

  function evaluate(time: number) {
    const start = upperBound(t, time - h)
    const i = Math.max(0, start - 1), dt = time - t[i]
    const base = start ? a[i] : 0
    // Convolution adds half the variance h²/6 times the quadratic's second derivative.
    let distance = s[i] + v[i] * dt + base * (dt * dt / 2 + h * h / 12)
    let speed = v[i] + base * dt, acceleration = base, jerk = 0, snap = 0
    for (let j = start; j <= last && t[j] < time + h; j++) {
      const change = a[j] - (j ? a[j - 1] : 0)
      if (!change) continue
      const x = (time - t[j]) / h, p = x + 1, q = Math.max(0, x)
      distance += change * h * h * (p ** 4 - 2 * q ** 4) / 24
      speed += change * h * (p ** 3 - 2 * q ** 3) / 6
      acceleration += change * (p * p - 2 * q * q) / 2
      jerk += change * (p - 2 * q) / h
      snap += change * (x < 0 ? 1 : -1) / (h * h)
    }
    return { distance, speed: Math.max(0, speed), acceleration, jerk, snap }
  }

  // The filtered distance lies between the unfiltered distances at t ± h.
  function inverse(distance: number) {
    if (distance === s[last] && v[last] === 0) return t[last] + h
    const i = Math.min(last - 1, upperBound(s, distance) - 1)
    const ds = distance - s[i]
    const unfiltered = t[i] + 2 * ds / (v[i] + Math.sqrt(Math.max(0, v[i] ** 2 + 2 * a[i] * ds)))
    let lo = unfiltered - h, hi = unfiltered + h, time = unfiltered
    for (let step = 0; step < 48; step++) {
      const row = evaluate(time), error = row.distance - distance
      if (Math.abs(error) < 1e-11) break
      if (error < 0) lo = time
      else hi = time
      const next = time - error / row.speed
      time = next > lo && next < hi ? next : (lo + hi) / 2
    }
    return time
  }
  const start = inverse(0), duration = inverse(s[last]) - start
  return {
    duration, radius,
    atTime(seconds: number) {
      const time = clamp(seconds, 0, duration)
      const row = evaluate(time + start)
      if (time === duration && !endSpeed) {
        return { time, distance: s[last], speed: 0, acceleration: 0, jerk: 0, snap: 0 }
      }
      return { ...row, time, distance: !time ? 0 : time === duration ? s[last] : clamp(row.distance, 0, s[last]) }
    },
    timeAt: (distance: number) => inverse(distance) - start,
  }
}

/** Plan once for a finite polyline. This describes design loads, never a collision certificate. */
export function planSurfaceRoute(samples: readonly SurfaceKnot[], options: SurfaceLimits) {
  if (!Array.isArray(samples) || samples.length < 2 || samples.length > 8192) throw Error('INVALID_ROUTE')
  const limits = {
    cruiseSpeed: options.cruiseSpeed, maxNormalAcceleration: options.maxNormalAcceleration,
    acceleration: options.acceleration ?? 12, braking: options.braking ?? 18,
    jerk: options.jerk ?? 120, snap: options.snap ?? 1200, endSpeed: options.endSpeed ?? options.cruiseSpeed,
    maxAngularSpeed: options.maxAngularSpeed ?? 3, maxNormalJerk: options.maxNormalJerk ?? 1e6,
  }
  if (Object.entries(limits).some(([key, value]) =>
    !(value >= (key === 'endSpeed' ? 0 : .001) && value <= 1e8 && Number.isFinite(value))) ||
    limits.endSpeed > limits.cruiseSpeed) throw Error('INVALID_ROUTE_LIMIT')
  const points = Array.from(samples, knot => vector(knot.position))
  const last = points.length - 1, s = new Float64Array(points.length)
  for (let i = 1; i <= last; i++) {
    const dx = points[i].distanceTo(points[i - 1])
    if (dx < 1e-6) throw Error('COINCIDENT_ROUTE_KNOTS')
    s[i] = s[i - 1] + dx
  }
  const { rotations, normals } = frames(points, samples, s)
  const bends = points.map((_, i) => curvature(points, i, normals[i]))
  const caps = new Float64Array(points.length).fill(limits.cruiseSpeed)
  const rates = new Float64Array(last)
  const a = Math.max(limits.braking, limits.acceleration)
  for (let i = 0; i < last; i++) {
    const ds = s[i + 1] - s[i], angle = rotations[i].angleTo(rotations[i + 1])
    const k = Math.max(bends[i].magnitude, bends[i + 1].magnitude)
    const rate = rates[i] = (bends[i + 1].magnitude - bends[i].magnitude) / ds
    let speed = Math.min(limits.cruiseSpeed, Math.sqrt(limits.maxNormalAcceleration / k),
      limits.maxAngularSpeed * ds / angle)
    // |d(v²κ)/dt| ≤ 2v|a|κ + v³ |dκ/ds|. Solve the monotone scalar constraint.
    const loadRate = (v: number) => 2 * v * a * k + v ** 3 * Math.abs(rate)
    if (loadRate(speed) > limits.maxNormalJerk) {
      let lo = 0, hi = speed
      for (let j = 0; j < 52; j++) {
        const mid = (lo + hi) / 2
        if (loadRate(mid) <= limits.maxNormalJerk) lo = mid
        else hi = mid
      }
      speed = lo
    }
    caps[i] = Math.min(caps[i], speed)
    caps[i + 1] = Math.min(caps[i + 1], speed)
  }
  const schedule = timing(s, caps, limits)
  function sample(row: ReturnType<typeof schedule.atTime>) {
    const i = Math.min(last - 1, upperBound(s, row.distance) - 1)
    const u = clamp((row.distance - s[i]) / (s[i + 1] - s[i]), 0, 1)
    const q = rotations[i].clone().slerp(rotations[i + 1], u)
    return {
      ...row, segment: i, position: point(points[i].clone().lerp(points[i + 1], u)),
      forward: point(new Vector3(1, 0, 0).applyQuaternion(q)),
      normal: point(new Vector3(0, 1, 0).applyQuaternion(q)),
      curvature: lerp(bends[i].magnitude, bends[i + 1].magnitude, u),
      normalCurvature: lerp(bends[i].signed, bends[i + 1].signed, u),
      curvatureRate: rates[i], cap: lerp(caps[i], caps[i + 1], u),
    }
  }
  function atTime(seconds: number) {
    if (!Number.isFinite(seconds)) throw Error('INVALID_ROUTE_TIME')
    return sample(schedule.atTime(seconds))
  }
  function at(distance: number) {
    if (!Number.isFinite(distance)) throw Error('INVALID_ROUTE_DISTANCE')
    return atTime(schedule.timeAt(clamp(distance, 0, s[last])))
  }
  /** Check the incoming state. Refuse to teleport an off-profile vehicle onto the schedule. */
  function advance(distance: number, state: SurfacePace, dt: number) {
    if (!(dt > 0 && dt <= 1) || ![state.speed, state.acceleration, state.jerk].every(Number.isFinite)
        || distance < 0 || distance > s[last] || state.speed < 0) throw Error('INVALID_ROUTE_STEP')
    const current = at(distance)
    if (Math.abs(current.speed - state.speed) > 1e-6 ||
        Math.abs(current.acceleration - state.acceleration) > 1e-5 ||
        Math.abs(current.jerk - state.jerk) > 1e-4) {
      return { ...current, distance, speed: state.speed, acceleration: state.acceleration, jerk: state.jerk,
        limited: true, reason: 'OFF_PROFILE' as const }
    }
    const next = atTime(current.time + dt)
    return { ...next, limited: next.speed < limits.cruiseSpeed - 1e-8,
      reason: next.time === schedule.duration ? 'END' as const : 'ADVANCED' as const }
  }
  return Object.freeze({ length: s[last], duration: schedule.duration, reserve: schedule.radius, at, atTime, advance })
}
