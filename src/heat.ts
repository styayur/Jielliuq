import { Vector3 } from 'three'
import type { Vec3 } from './core/math.js'
import { createIntrinsicMesh } from './intrinsic.js'
import { vector } from './rigid.js'

export interface HeatOptions {
  /** Heat time divided by squared mean triangle-side length. */
  diffusion?: number
  /** Per solve. Both solves fail closed at the iteration budget. */
  iterations?: number
  tolerance?: number
}

/**
 * Single source, lumped mass, natural boundary, source-pinned Poisson solve.
 * Offline only. A heat estimate supplies neither an upper bound nor a sweep.
 * Compare experiments/heat.mjs for the old global-only stopping rule.
 */
export function estimateHeatDistances(vertices: readonly Vec3[], indices: ArrayLike<number>,
  source: number, { diffusion = 1, iterations = 2000, tolerance = 1e-12 }: HeatOptions = {}) {
  const n = vertices.length
  if (!(diffusion >= .25 && diffusion <= 16) || n > 50000 || indices.length > 300000 ||
      !Number.isSafeInteger(source) || source < 0 || source >= n ||
      !(tolerance >= 1e-14 && tolerance <= 1e-6) || !Number.isInteger(iterations) ||
      iterations < 1 || iterations > 10000) throw Error('INVALID_HEAT_INPUT')
  const connected = createIntrinsicMesh(vertices, indices).distanceTo(source)
  for (let i = 0; i < n; i++) if (!connected(i)) throw Error('DISCONNECTED_DOMAIN')
  const points = vertices.map(p => vector(p))
  const field = () => new Float64Array(n)
  const mass = field(), stiffness = Array.from({ length: n }, () => new Map<number, number>())
  let length = 0
  const faces = []
  for (let k = 0; k < indices.length; k += 3) {
    const ids = [indices[k], indices[k + 1], indices[k + 2]]
    const [a, b, c] = ids.map(i => points[i])
    const normal = b.clone().sub(a).cross(c.clone().sub(a))
    const twice = normal.length(), area = twice / 2
    normal.divideScalar(twice)
    const edges = [c.clone().sub(b), a.clone().sub(c), b.clone().sub(a)]
    const gradients = edges.map(edge => normal.clone().cross(edge).divideScalar(twice))
    for (let i = 0; i < 3; i++) {
      const u = ids[i]
      length += edges[i].length()
      mass[u] += area / 3
      for (let j = 0; j < 3; j++) {
        const v = ids[j], row = stiffness[u]
        row.set(v, (row.get(v) ?? 0) + area * gradients[i].dot(gradients[j]))
      }
    }
    faces.push({ ids, area, gradients })
  }
  const t = diffusion * (length / indices.length) ** 2
  const offsets = new Uint32Array(n + 1)
  for (let i = 0; i < n; i++) offsets[i + 1] = offsets[i] + stiffness[i].size
  const keys = new Uint32Array(offsets[n]), values = new Float64Array(offsets[n]), diag = field()
  for (let i = 0; i < n; i++) {
    let k = offsets[i]
    for (const [j, value] of stiffness[i]) { keys[k] = j; values[k++] = value }
    diag[i] = stiffness[i].get(i)!
  }

  // Test the *true* heat residual against the local row magnitude. A global
  // norm alone can pass before Krylov propagation reaches the last vertex.
  function localError(x: Float64Array) {
    let worst = 0
    for (let i = 0; i < n; i++) {
      const rhs = i === source ? 1 : 0
      let mismatch = mass[i] * x[i] - rhs, scale = Math.abs(mass[i] * x[i]) + rhs
      for (let k = offsets[i]; k < offsets[i + 1]; k++) {
        const term = t * values[k] * x[keys[k]]
        mismatch += term
        scale += Math.abs(term)
      }
      if (!(scale > 0)) return Infinity
      worst = Math.max(worst, Math.abs(mismatch) / scale)
    }
    return worst
  }

  function solve(rhs: Float64Array, poisson: boolean) {
    const x = field(), r = rhs.slice(), p = field(), ap = field(), inv = field()
    let initial = 0
    for (let i = 0; i < n; i++) {
      inv[i] = poisson ? (i === source ? 0 : 1 / diag[i]) : 1 / (mass[i] + t * diag[i])
      if (poisson && i === source) r[i] = 0
      p[i] = r[i] * inv[i]
      initial += r[i] * p[i]
    }
    let residual = initial
    for (let iteration = 1; iteration <= iterations; iteration++) {
      let dot = 0
      for (let i = 0; i < n; i++) {
        let sum = 0
        for (let k = offsets[i]; k < offsets[i + 1]; k++) sum += values[k] * p[keys[k]]
        ap[i] = poisson ? (i === source ? 0 : sum) : mass[i] * p[i] + t * sum
        dot += ap[i] * p[i]
      }
      if (!Number.isFinite(dot) || dot <= 0) throw Error('SINGULAR_HEAT_SYSTEM')
      const alpha = residual / dot
      let next = 0
      for (let i = 0; i < n; i++) {
        x[i] += alpha * p[i]
        r[i] -= alpha * ap[i]
        next += inv[i] * r[i] * r[i]
      }
      if (next <= initial * tolerance * tolerance) {
        const rowError = poisson ? 0 : localError(x)
        if (rowError <= Math.max(1e-10, tolerance)) {
          return { x, iteration, residual: Math.sqrt(next / initial), rowError }
        }
      }
      for (let i = 0; i < n; i++) p[i] = inv[i] * r[i] + next / residual * p[i]
      residual = next
    }
    throw Error('HEAT_DID_NOT_CONVERGE')
  }

  const rhs = field()
  rhs[source] = 1
  const heat = solve(rhs, false)
  const load = field()
  for (const { ids, area, gradients } of faces) {
    const values = ids.map(i => heat.x[i])
    if (values.some(x => !(x > 0))) throw Error('UNRESOLVED_HEAT_SIGNAL')
    // The three barycentric gradients sum to zero. Subtracting a shared value
    // and rescaling each triangle avoids destroying direction on very cold faces.
    const scale = Math.max(...values), direction = new Vector3()
    const contrast = Math.max(...values) - Math.min(...values)
    if (contrast <= 1e-9 * scale) throw Error('UNRESOLVED_HEAT_GRADIENT')
    for (let i = 1; i < 3; i++) direction.addScaledVector(gradients[i], (values[0] - values[i]) / scale)
    if (!(direction.lengthSq() > 0)) throw Error('UNRESOLVED_HEAT_GRADIENT')
    direction.normalize()
    for (let i = 0; i < 3; i++) load[ids[i]] += area * gradients[i].dot(direction)
  }
  const distance = solve(load, true)
  if (distance.x.some((x, i) => i !== source && !(x > 0 && Number.isFinite(x)))) {
    throw Error('UNRESOLVED_HEAT_DISTANCE')
  }
  return {
    distance: distance.x, diffusion, heatRowError: heat.rowError,
    iterations: [heat.iteration, distance.iteration], residual: [heat.residual, distance.residual],
    sparseBytes: offsets.byteLength + keys.byteLength + values.byteLength,
  }
}
