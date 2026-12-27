import { describe, expect, it } from 'vitest'
import { createIntrinsicMesh } from '../../src/intrinsic.js'

const pt = (x:number,y:number,z=0) => ({x,y,z})
const flat = [pt(0,0),pt(1,0),pt(0,1),pt(1,1)]
const plane = [0,1,2, 2,1,3]
const x = pt(1,0)
const turn = [...flat,pt(1,0,1),pt(1,1,1)]
const fold = [...plane,1,4,3,3,4,5]

describe('intrinsic motion',()=>{
  it('never snaps to an untravelled edge when the sum rounds below the requested length',()=>{
    const mesh=createIntrinsicMesh([-1,0,1].flatMap(u=>[pt(u,0,-2),pt(u,0,2)]),
      [0,1,2,2,1,3,2,3,4,4,3,5])
    const start=pt(-.022,0,-.3941),length=.1201
    expect(.022+(length-.022)).toBeLessThan(length)
    const end=mesh.trace(1,start,x,length,{maxCrossings:1})
    expect(end.reason).toBe('DONE')
    expect(end.face).toBe(2)
    expect(end.crossings).toBe(1)
    expect(end.distance).toBe(length)
    expect(end.position.x).toBeCloseTo(.0981,13)
    expect(end.position.z).toBeCloseTo(start.z,13)
    // Test many step lengths on the same plane, including an exact landing.
    for(let i=1;i<=2048;i++){
      const d=i/2048,step=mesh.trace(1,start,x,d)
      expect(step.reason).toBe('DONE')
      expect(step.position.x).toBeCloseTo(d+start.x,12)
      expect(step.position.z).toBeCloseTo(start.z,12)
      expect(step.distance).toBe(d)
    }
    expect(mesh.trace(1,start,x,.022).crossings).toBe(0)
  })
  it('unfolds a straightest path, returns along it, and stops at the boundary',()=>{
    const mesh = createIntrinsicMesh(turn,fold)
    const end = mesh.trace(0,pt(.1,.4),x,1.6)
    expect(end.reason).toBe('DONE')
    expect(end.crossings).toBe(3)
    expect(end.position.z).toBeCloseTo(.7,11)
    expect(end.forward.z).toBeCloseTo(1,11)
    const back = mesh.trace(end.face,end.position,pt(0,0,-1),2)
    expect(back.reason).toBe('BOUNDARY')
    expect(back.distance).toBeCloseTo(1.7,11)
    expect(back.forward.x).toBeCloseTo(-1,11)
    expect(mesh.trace(0,pt(.1,.4),x,2,{maxBend:1}).reason).toBe('CREASE')
    expect(mesh.trace(0,pt(.1,.4),x,2,{maxCrossings:1}).reason).toBe('LIMIT')
  })
  it('refuses non-manifold edges, bad winding, off-surface starts, and ambiguous vertices',()=>{
    expect(()=>createIntrinsicMesh(flat,[0,1,1])).toThrow(/DEGENERATE/)
    expect(()=>createIntrinsicMesh(flat,[0,1,2,1,2,3])).toThrow(/WINDING/)
    expect(()=>createIntrinsicMesh(turn,[...plane,2,1,4])).toThrow(/MANIFOLD/)
    const mesh = createIntrinsicMesh(flat,plane)
    expect(()=>mesh.trace(0,pt(.1,.1,.2),x,1)).toThrow()
    expect(mesh.trace(0,pt(.2,.2),pt(-1,-1),1).reason).toBe('VERTEX')
    expect(()=>mesh.trace(0,pt(.1,.1),pt(0,0,1),1)).toThrow()
  })
  it('uses an intrinsic graph upper bound and distinguishes unreachable vertices',()=>{
    const mesh = createIntrinsicMesh([...turn,pt(5,5),pt(6,5),pt(5,6)], [...fold,6,7,8])
    const dist = mesh.distanceTo(4)
    expect(dist(0)).toEqual({distance:2,direction:x})
    expect(dist(4)).toEqual({distance:0,direction:null})
    expect(dist(7)).toBeNull()
  })
  it('measures cylindrical normal curvature and gravity relative to the tangent plane',()=>{
    const step = .1, R = 10, p = []
    for(let i=0;i<3;i++) for(let j=0;j<2;j++) p.push(pt(R*Math.sin(i*step),j,R*(1-Math.cos(i*step))))
    const mesh = createIntrinsicMesh(p,[0,2,1,1,2,3,2,4,3,3,4,5])
    const f = mesh.frame(1,x,pt(0,-3,0),4)
    expect(f.principal[0]).toBeCloseTo(0,8)
    expect(f.principal[1]).toBeCloseTo(1/R,3)
    expect(f.curvature).toBeCloseTo(.1,3)
    expect(f.speedLimit).toBeCloseTo(Math.sqrt(40),2)
    expect(f.gravity.y).toBe(-3)
    expect(mesh.frame(1,pt(0,1),pt(0,0,0),4).speedLimit).toBeNull()
  })
})
