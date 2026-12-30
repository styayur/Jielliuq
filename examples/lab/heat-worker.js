import { createIntrinsicMesh, estimateHeatDistances } from 'jielliuq'

// Same open cylinder, source and diffusion as the historical far-field failure.
self.onmessage = () => {
  const n = 48, source = n/2 * (n+2), vertices = [], indices = []
  for (let i=0;i<=n;i++) for (let j=0;j<=n;j++) {
    const u = .8*i/n
    vertices.push({ x:15*Math.sin(u), y:12*j/n, z:15*(1-Math.cos(u)) })
    if (i<n && j<n) {
      const a = i*(n+1)+j,b=a+n+1
      indices.push(a,b,a+1,a+1,b,b+1)
    }
  }
  const edge = createIntrinsicMesh(vertices,indices).distanceTo(source)
  const heat = estimateHeatDistances(vertices,indices,source)
  let graph = 0, field = 0
  for(let i=0;i<=n;i++) for(let j=0;j<=n;j++){
    const exact = 12*Math.hypot(i/n-.5,j/n-.5), id = i*(n+1)+j
    graph += Math.abs(edge(id).distance-exact)
    field += Math.abs(heat.distance[id]-exact)
  }
  self.postMessage({ graph:graph/vertices.length, field:field/vertices.length, residual:heat.heatRowError })
}
