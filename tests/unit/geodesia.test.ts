import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { estimateHeatDistances, createIntrinsicMesh, planSurfaceRoute, planSurfaceTransfer } from '../../src/index.js'

const p = (x:number,y = 0,z = 0) => ({ x, y, z })
const knot = (x:number,y = 0,z = 0) => ({ position: p(x,y,z) })
const limits = { cruiseSpeed:31, maxNormalAcceleration:18, braking:9, acceleration:5, jerk:80, snap:800 }
const norm = ({ x, y, z }: ReturnType<typeof p>) => Math.hypot(x,y,z)

describe('Geodesia', () => {
  it('brakes before both signs of a bend and integrates a bounded time law', () => {
    for (const sign of [-1, 1]) {
      const radius = 22
      const points = Array.from({ length:85 }, (_,i) => knot(i - 84))
      for (let j = 1; j <= 48; j++) {
        const u = 1.35 * j / 48
        points.push(knot(radius * Math.sin(u), sign * radius * (1 - Math.cos(u))))
      }
      const route = planSurfaceRoute(points, limits)
      expect(route.at(0).speed).toBeCloseTo(31, 8)
      expect(route.at(70).speed).toBeLessThan(30)
      expect(route.at(94).normalCurvature).toBeCloseTo(sign / radius, 6)
      let row = route.at(0), maxLoad = 0, maxJerk = 0, maxSnap = 0
      for (let i = 1; i < 2000; i++) {
        const next = route.advance(row.distance, row, 1 / 120)
        if (next.reason === 'OFF_PROFILE') throw Error('divergence')
        maxJerk = Math.max(maxJerk, Math.abs(next.jerk))
        maxSnap = Math.max(maxSnap, 120 * Math.abs(next.jerk - row.jerk))
        if (next.distance >= 84) maxLoad = Math.max(maxLoad, next.speed ** 2 / radius)
        row = next
        if (next.reason === 'END') break
      }
      expect(row.distance).toEqual(route.length)
      expect(maxLoad).toBeLessThanOrEqual(18 + 1e-9)
      expect(maxJerk).toBeLessThanOrEqual(80)
      expect(maxSnap).toBeLessThanOrEqual(800 + 1e-9)
    }
  })

  it('handles nonuniform 3D spacing and stops without an end-velocity reset', () => {
    const points = Array.from({ length:161 }, (_,i) => {
      const u = (i/160)**2 * 200
      return knot(u, Math.sin(u/15)*8, Math.cos(u/23)*20)
    })
    const route = planSurfaceRoute(points, { ...limits, endSpeed:0, maxNormalJerk:45 })
    for (let i = 0; i < 240; i++) {
      const row = route.atTime(i/240 * route.duration)
      expect(row.speed).toBeLessThanOrEqual(row.cap + 1e-8)
      expect(row.acceleration).toBeGreaterThanOrEqual(-9.000001)
      expect(row.acceleration).toBeLessThanOrEqual(5.000001)
      expect(Math.abs(row.jerk)).toBeLessThanOrEqual(80.000001)
      expect(Math.abs(row.snap)).toBeLessThanOrEqual(800.000001)
      expect(Math.abs(2 * row.speed * row.acceleration * row.curvature + row.speed ** 3 * row.curvatureRate))
        .toBeLessThanOrEqual(45.000001)
      expect(route.at(row.distance).time).toBeCloseTo(row.time, 6)
      expect(new Vector3().copy(row.normal).dot(row.forward)).toBeCloseTo(0, 10)
      expect(norm(row.forward)).toBeCloseTo(1, 10)
    }
    expect(route.at(route.length)).toMatchObject({ distance:route.length, speed:0, acceleration:0, jerk:0 })
    expect(route.atTime(route.duration - .001).speed).toBeLessThan(1e-5)
  })

  it('reserves attitude time even on a straight track and declines off-profile motion', () => {
    const samples = [{ ...knot(0), normal:p(0,1) }, { ...knot(4), normal:p(0,0,1) }]
    const route = planSurfaceRoute(samples, { ...limits, maxAngularSpeed:1 })
    expect(route.duration).toBeCloseTo(Math.PI / 2, 9)
    expect(route.at(2).normal.y).toBeCloseTo(Math.SQRT1_2, 9)
    samples[1].normal.z = -9
    expect(route.at(2).normal.z).toBeCloseTo(Math.SQRT1_2, 9)
    expect(route.advance(2,{ speed:31, acceleration:0, jerk:0 }, 1/120))
      .toMatchObject({ reason:'OFF_PROFILE', speed:31, distance:2 })
    expect(() => planSurfaceRoute([knot(0), knot(1), knot(0)], limits)).toThrow(/REVERSAL/)
    expect(() => planSurfaceRoute([knot(0), knot(0)], limits)).toThrow(/COINCIDENT/)
    expect(() => planSurfaceRoute([knot(0), knot(1)], { ...limits, snap:NaN })).toThrow(/LIMIT/)
    expect(() => route.at(Infinity)).toThrow(/DISTANCE/)
  })

  it('matches the endpoint jets of a capture and rejects a too-short transfer', () => {
    const a = { position:p(0,8), velocity:p(40), acceleration:p(0,2), jerk:p(0,1) }
    const b = { position:p(80), velocity:p(40), acceleration:p(0,-1), jerk:p(0,-2) }
    const options = { duration:2, maxAcceleration:25, maxJerk:90, maxSnap:500 }
    const plan = planSurfaceTransfer(a,b,options)!
    for (const [time,endpoint] of [[0,a],[2,b]] as const) {
      const row = plan.atTime(time)
      for (const field of ['position','velocity','acceleration','jerk'] as const) {
        expect(new Vector3().copy(row[field]).distanceTo(endpoint[field])).toBeLessThan(1e-9)
      }
    }
    for (let i=0;i<=100;i++) {
      const row = plan.atTime(i/50)
      expect(norm(row.acceleration)).toBeLessThanOrEqual(25)
      expect(norm(row.jerk)).toBeLessThanOrEqual(90)
      expect(norm(row.snap)).toBeLessThanOrEqual(500)
    }
    expect(planSurfaceTransfer(a,b,{...options,duration:.2})).toBeNull()
  })

  it('records the actual hinges and clips curvature support at a crease', () => {
    const points = [p(0), p(1), p(0,1), p(1,1), p(1,0,1), p(1,1,1)]
    const mesh = createIntrinsicMesh(points, [0,1,2, 2,1,3, 1,4,3, 3,4,5])
    const trace = mesh.traceRoute(0,p(.1,.4),p(1),1.6)
    expect(trace.reason).toBe('DONE')
    expect(trace.samples).toHaveLength(5)
    const route = planSurfaceRoute(trace.samples, limits)
    expect(route.length).toBeCloseTo(1.6,10)
    expect(route.at(.9).position.x).toBeCloseTo(1,10)
    const flat = mesh.curvatureRings(0,p(1),3,.9)
    expect(flat.at(-1)).toMatchObject({ faces:2, cut:true, normalCurvature:0 })
    const fold = mesh.curvatureRings(0,p(1),3,2)
    expect(fold.at(-1)?.faces).toEqual(4)
    expect(Math.abs(fold.at(-1)!.normalCurvature)).toBeCloseTo(Math.PI / 4, 8)
  })

  it('resolves the old far field at the original time scale without claiming a distance bound', () => {
    const vertices = [], indices = [], n = 48
    let error = 0
    for (let i=0;i<=n;i++) for (let j=0;j<=n;j++) {
      const u = .8 * i / n
      vertices.push(p(15*Math.sin(u),12*j/n,15*(1-Math.cos(u))))
      if (i<n && j<n) {
        const a=i*(n+1)+j,b=a+n+1
        indices.push(a,b,a+1,a+1,b,b+1)
      }
    }
    const source=n/2*(n+2)
    const result = estimateHeatDistances(vertices,indices,source)
    expect(result.distance[source]).toBe(0)
    expect(result.heatRowError).toBeLessThanOrEqual(1e-10)
    for (let i=0;i<=n;i++) for (let j=0;j<=n;j++) {
      error += Math.abs(result.distance[i*(n+1)+j]-12*Math.hypot(i/n-.5,j/n-.5))
    }
    expect(error / vertices.length).toBeLessThan(.08)
    expect(() => estimateHeatDistances(vertices,indices,source,{iterations:1})).toThrow(/CONVERGE/)
    expect(() => estimateHeatDistances([...vertices,p(99)],indices,source)).toThrow(/DISCONNECTED/)
  })
})
