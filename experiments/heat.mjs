import { Vector3 } from 'three';
import { createIntrinsicMesh } from '../dist/index.js';

// Scalar heat distance on a single connected component. This is an
// offline comparison with the production edge-distance upper bound.
export function heatDistance(vertices, indices, source, {iterations=2000, tolerance=1e-12, diffusion=1}={}) {
  const start=performance.now(),n=vertices.length;
  if(!(diffusion>=.25&&diffusion<=16)||n>100000||indices.length>600000||!Number.isSafeInteger(source)||source<0||source>=n||
     !(tolerance>0&&tolerance<.01)||!Number.isInteger(iterations)||iterations<1||iterations>10000)
    throw Error('INVALID_HEAT_INPUT');
  const connected=createIntrinsicMesh(vertices,indices).distanceTo(source);
  for(let i=0;i<n;i++)if(!connected(i))throw Error('DISCONNECTED_DOMAIN');
  const points=vertices.map(p=>new Vector3().copy(p));
  const field=()=>new Float64Array(n);
  const mass=field(),stiffness=Array.from({length:n},()=>new Map());
  let length=0;
  const faces=[];
  for(let k=0;k<indices.length;k+=3){
    const ids=Array.from(indices.slice(k,k+3)),[a,b,c]=ids.map(i=>points[i]);
    const normal=b.clone().sub(a).cross(c.clone().sub(a));
    const twice=normal.length(),area=twice/2;
    normal.divideScalar(twice);
    const edges=[c.clone().sub(b),a.clone().sub(c),b.clone().sub(a)];
    const gradients=edges.map(edge=>normal.clone().cross(edge).divideScalar(twice));
    for(let i=0;i<3;i++){
      const u=ids[i];
      length+=edges[i].length();
      mass[u]+=area/3;
      for(let j=0;j<3;j++){
        const v=ids[j],row=stiffness[u];
        row.set(v,(row.get(v)??0)+area*gradients[i].dot(gradients[j]));
      }
    }
    faces.push({ids,area,gradients});
  }
  const t=diffusion*(length/indices.length)**2;
  const offsets=new Uint32Array(n+1);
  for(let i=0;i<n;i++)offsets[i+1]=offsets[i]+stiffness[i].size;
  const keys=new Uint32Array(offsets[n]),values=new Float64Array(offsets[n]),diag=field();
  for(let i=0;i<n;i++){
    let k=offsets[i];
    for(const [j,value] of stiffness[i]){keys[k]=j;values[k++]=value}
    diag[i]=stiffness[i].get(i);
  }
  const ready=performance.now();
  function solve(rhs,poisson){
    const x=field(),r=rhs.slice(),p=field(),ap=field(),inv=field();
    let initial=0;
    for(let i=0;i<n;i++){
      inv[i]=poisson?(i===source?0:1/diag[i]):1/(mass[i]+t*diag[i]);
      if(poisson&&i===source)r[i]=0;
      p[i]=r[i]*inv[i];
      initial+=r[i]*p[i];
    }
    let residual=initial;
    for(let iteration=1;iteration<=iterations;iteration++){
      let dot=0;
      for(let i=0;i<n;i++){
        let sum=0;
        for(let k=offsets[i];k<offsets[i+1];k++)sum+=values[k]*p[keys[k]];
        ap[i]=poisson?(i===source?0:sum):mass[i]*p[i]+t*sum;
        dot+=ap[i]*p[i];
      }
      if(!Number.isFinite(dot)||dot<=0)throw Error('SINGULAR_HEAT_SYSTEM');
      const alpha=residual/dot;
      let next=0;
      for(let i=0;i<n;i++){
        x[i]+=alpha*p[i];
        r[i]-=alpha*ap[i];
        next+=inv[i]*r[i]*r[i];
      }
      if(next<=initial*tolerance*tolerance)return {x,iteration,residual:Math.sqrt(next/initial)};
      for(let i=0;i<n;i++)p[i]=inv[i]*r[i]+next/residual*p[i];
      residual=next;
    }
    throw Error('HEAT_DID_NOT_CONVERGE');
  }
  const rhs=field();rhs[source]=1;
  const heat=solve(rhs,false);
  const load=field();
  let stagnant=0;
  for(const {ids,area,gradients} of faces){
    const x=new Vector3();
    for(let i=0;i<3;i++)x.addScaledVector(gradients[i],-heat.x[ids[i]]);
    if(x.lengthSq()<1e-62){stagnant++;continue}
    x.normalize();
    for(let i=0;i<3;i++)load[ids[i]]+=area*gradients[i].dot(x);
  }
  if(stagnant)throw Error('UNRESOLVED_HEAT_GRADIENT');
  const distance=solve(load,true);
  return {distance:distance.x,diffusion,tolerance,buildMs:ready-start,solveMs:performance.now()-ready,
    sparseBytes:offsets.byteLength+keys.byteLength+values.byteLength,
    iterations:[heat.iteration,distance.iteration],residual:[heat.residual,distance.residual]};
}
