"""Offline connection heat on the unit sphere. Python, NumPy, SciPy.
Exact normals isolate transport error from normal estimation.
"""
import json
import time
import numpy as np
from scipy.sparse import coo_matrix,diags
from scipy.sparse.linalg import spsolve


def sphere(level):
    p=[np.array(v,float) for v in [(0,0,1),(0,0,-1),(1,0,0),(0,1,0),(-1,0,0),(0,-1,0)]]
    faces=[(a,b,c) for i in range(4) for a,b,c in [(0,2+i,2+(i+1)%4),(1,2+(i+1)%4,2+i)]]
    for _ in range(level):
        nxt=[]
        cache={}
        def mid(a,b):
            edge=(min(a,b),max(a,b))
            if edge not in cache:
                v=p[a]+p[b]
                cache[edge]=len(p)
                p.append(v/np.linalg.norm(v))
            return cache[edge]
        for a,b,c in faces:
            d,e,f=mid(a,b),mid(b,c),mid(c,a)
            nxt.extend([(a,d,f),(d,b,e),(e,c,f),(d,e,f)])
        faces=nxt
    return np.array(p),np.array(faces)


def dot(a,b):
    return np.einsum('ij,ij->i',a,b)


def transport(u,v,f):
    # The shorter great-circle arc is undefined for antipodal endpoints.
    c=1+dot(u,v)
    if np.min(c)<1e-10:
        raise ValueError("Antipodal edge")
    return f-(dot(f,v)/c)[:,None]*(u+v)


def solve(p,faces,gauge,time_scale):
    begin=time.perf_counter()
    n=len(p)
    basis=np.eye(3)[np.argmin(np.abs(p),axis=1)]
    ex=np.cross(p,basis)
    ex/=np.linalg.norm(ex,axis=1)[:,None]
    ex=ex*np.cos(gauge)[:,None]+np.cross(p,ex)*np.sin(gauge)[:,None]
    ey=np.cross(p,ex)
    a,b,c=np.vstack([np.roll(faces,j,axis=1) for j in range(3)]).T
    u,v=p[a]-p[c],p[b]-p[c]
    twice=np.linalg.norm(np.cross(u,v),axis=1)
    weight=.5*dot(u,v)/twice
    mass=np.bincount(c,weights=twice/6,minlength=n)
    time_step=time_scale*np.mean(np.linalg.norm(p[a]-p[b],axis=1))**2
    x=transport(p[b],p[a],ex[b])
    r=dot(ex[a],x)+1j*dot(ey[a],x)
    off=coo_matrix((-weight*r,(a,b)),shape=(n,n)).tocsr()
    degrees=np.bincount(np.r_[a,b],weights=np.tile(weight,2),minlength=n)
    A=diags(mass+time_step*degrees)+time_step*(off+off.conjugate().T)
    rhs=np.zeros(n,dtype=complex)
    rhs[0]=ex[0,0]+1j*ey[0,0]
    ready=time.perf_counter()
    result=spsolve(A,rhs)
    end=time.perf_counter()
    magnitude=np.abs(result)
    # Heat dies away with distance. Never normalize a vanished or ambiguous vector.
    ok=(magnitude>magnitude.max()*1.e-13)&(p[:,2]>-1+1e-10)
    out=np.full_like(p,np.nan)
    out[ok]=(ex[ok]*result[ok,None].real+ey[ok]*result[ok,None].imag)/magnitude[ok,None]
    return out,ok,dict(assemblyMs=(ready-begin)*1000,solveMs=(end-ready)*1000,
        relativeResidual=float(np.linalg.norm(A@result-rhs)),sparseBytes=int(A.data.nbytes+A.indptr.nbytes+A.indices.nbytes))


def experiment(level,t):
    p,faces=sphere(level)
    x,ok,stats=solve(p,faces,np.zeros(len(p)),t)
    y,valid,_=solve(p,faces,np.random.default_rng(8131).uniform(-np.pi,np.pi,len(p)),t)
    assert not ok[1] and np.array_equal(ok,valid)
    disagreement=np.linalg.norm(x[ok]-y[ok],axis=1).max()
    assert disagreement<1e-6
    visible=ok&(p[:,2]>=-.5)&(np.abs(p[:,0])<1-1e-10)
    target=p[visible]
    forward=np.tile([1.,0.,0.],(len(target),1))
    expected=transport(np.tile([0.,0.,1.],(len(target),1)),target,forward)
    baseline=forward-target*dot(target,forward)[:,None]
    baseline/=np.linalg.norm(baseline,axis=1)[:,None]
    def error(vec):
        return np.degrees(np.arccos(np.clip(dot(vec,expected),-1.,1.)))
    e=error(x[visible])
    return dict(level=level,multiplier=t,vertices=len(p),resolved=int(ok.sum()),
                compared=int(visible.sum()),gaugeMax=float(disagreement),
                projectionMAE=float(error(baseline).mean()),transportMAE=float(e.mean()),
                transportP95=float(np.percentile(e,95)),**stats)


if __name__=="__main__":
    rows=[experiment(n,t) for n in [2,3,4] for t in [1.,4.,16.]]
    print(json.dumps(dict(scope="unit sphere, exact normals, tangent angle degrees within 120 degrees of pole, excluding degenerate projections",
                          unknown="antipode or signal below 1e-13 of maximum",rows=rows),indent=2,allow_nan=False))
