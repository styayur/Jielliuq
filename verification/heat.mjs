import {heatDistance} from '../experiments/heat.mjs';
import {createIntrinsicMesh,estimateHeatDistances} from '../dist/index.js';
import assert from 'node:assert/strict';

const rows=[];
for(const [n,diffusion] of [[8,1],[16,1],[24,1],[48,1],[48,2],[48,4],[64,4],[64,1]]){
  const width=12,angle=.8,vertices=[],indices=[];
  for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
    const u=angle*i/n,r=width/angle;
    vertices.push({x:r*Math.sin(u),y:width*j/n,z:r*(1-Math.cos(u))});
    if(i<n&&j<n){
      const a=i*(n+1)+j,b=a+n+1;
      indices.push(a,b,a+1,a+1,b,b+1);
    }
  }
  const source=(n/2)*(n+2);
  const edge=createIntrinsicMesh(vertices,indices).distanceTo(source);
  let edgeError=0,heatError=0;
  const row={n,diffusion,vertices:vertices.length,faces:indices.length/3};
  try{
    const {distance,...stats}=heatDistance(vertices,indices,source,{diffusion});
    assert.equal(distance[source],0);
    for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
      const exact=width*Math.hypot(i/n-.5,j/n-.5),k=i*(n+1)+j;
      edgeError+=Math.abs(edge(k).distance-exact);
      heatError+=Math.abs(distance[k]-exact);
    }
    Object.assign(row,stats,{edgeMAE:edgeError/vertices.length,heatMAE:heatError/vertices.length});
  }catch(error){
    if(!/UNRESOLVED_HEAT|DID_NOT_CONVERGE/.test(error.message))throw error;
    row.rejected=error.message;
  }
  const start=performance.now();
  const {distance,...stats}=estimateHeatDistances(vertices,indices,source,{diffusion});
  const elapsed=performance.now()-start;
  let error=0;
  for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
    error+=Math.abs(distance[i*(n+1)+j]-width*Math.hypot(i/n-.5,j/n-.5));
  }
  assert.equal(distance[source],0);
  row.geodesia={...stats,totalMs:elapsed,heatMAE:error/vertices.length};
  if(n===48&&diffusion===1)assert(row.geodesia.heatMAE<.08);
  rows.push(row);
}
assert(rows[1].heatMAE<rows[1].edgeMAE);
console.log(JSON.stringify({node:process.version,rows},null,2));
