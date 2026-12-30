import { Vector3 } from 'three'
import type { Vec3 } from './core/math.js'
import { point, vector } from './rigid.js'

export interface TransferBoundary {
  position: Vec3
  velocity: Vec3
  acceleration?: Vec3
  jerk?: Vec3
}

export interface TransferLimits {
  duration: number
  maxAcceleration: number
  maxJerk: number
  maxSnap: number
}

function boundary(b: TransferBoundary, dt: number) {
  const p = vector(b.position), v = vector(b.velocity)
  const a = b.acceleration ? vector(b.acceleration) : new Vector3()
  const j = b.jerk ? vector(b.jerk) : new Vector3()
  return [
    p, p.clone().addScaledVector(v, dt / 7),
    p.clone().addScaledVector(v, 2 * dt / 7).addScaledVector(a, dt ** 2 / 42),
    p.clone().addScaledVector(v, 3 * dt / 7).addScaledVector(a, dt ** 2 / 14).addScaledVector(j, dt ** 3 / 210),
  ]
}

function derivative(points: Vector3[], duration: number) {
  return points.slice(1).map((v, i) => v.clone().sub(points[i]).multiplyScalar((points.length - 1) / duration))
}

// The norm of a Bernstein polynomial cannot exceed the largest control norm.
// Subdivide the hull instead of inferring a bound from isolated samples.
function bounded(points: Vector3[], limit: number, remaining = 8): boolean {
  if (points.every(p => p.length() <= limit)) return true
  if (!remaining || points[0].length() > limit || points.at(-1)!.length() > limit) return false
  const left = [points[0]], right = [points.at(-1)!]
  while (points.length > 1) {
    points = points.slice(1).map((p, i) => p.clone().lerp(points[i], .5))
    left.push(points[0])
    right.unshift(points.at(-1)!)
  }
  return bounded(left, limit, remaining - 1) && bounded(right, limit, remaining - 1)
}

/** A C³ capture, release or recapture between specified world-space endpoint jets.
 * Null means the derivative caps could not be certified. Hosts must sweep every chord. */
export function planSurfaceTransfer(start: TransferBoundary, end: TransferBoundary, limits: TransferLimits) {
  const { duration, maxAcceleration, maxJerk, maxSnap } = limits
  if (!(duration >= .01 && duration <= 60) ||
      ![duration, maxAcceleration, maxJerk, maxSnap].every(n => n > 0 && Number.isFinite(n))) {
    throw Error('INVALID_TRANSFER')
  }
  const position = [...boundary(start, duration), ...boundary(end, -duration).reverse()]
  const velocity = derivative(position, duration), acceleration = derivative(velocity, duration)
  const jerk = derivative(acceleration, duration), snap = derivative(jerk, duration)
  if (!bounded(acceleration, maxAcceleration) || !bounded(jerk, maxJerk) || !bounded(snap, maxSnap)) return null
  function atTime(seconds: number) {
    if (!(Number.isFinite(seconds) && seconds >= 0 && seconds <= duration)) throw Error('INVALID_TRANSFER_TIME')
    const u = seconds / duration
    const sample = (controls: Vector3[]) => {
      const values = controls.map(p => p.clone())
      for (let n = values.length - 1; n > 0; n--) {
        for (let i = 0; i < n; i++) values[i].lerp(values[i + 1], u)
      }
      return point(values[0])
    }
    return {
      position: sample(position), velocity: sample(velocity), acceleration: sample(acceleration),
      jerk: sample(jerk), snap: sample(snap),
    }
  }
  return Object.freeze({ duration, atTime })
}
