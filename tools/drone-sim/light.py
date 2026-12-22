# Traces bounced light through the real map (exported by light-export.js) into a 3D grid the game samples.
import sys,json,gzip,struct,time,numpy as np,trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
from multiprocessing import Pool
from scipy.ndimage import convolve,gaussian_filter
G,OUT=sys.argv[1:3];t0=time.time();rng=np.random.default_rng(1)
O=np.array([-100.,-3.,-212.]);D=np.array([2.5,2.25,2.5]);N=np.array([80,38,108])
AL=dict(stone=(.27,.245,.185),bark=(.15,.115,.08),ground=(.10,.115,.05),leaf=(.09,.15,.035))
V=[];C=[];LF=[]
for k in AL:v=np.fromfile(f'{G}/{k}.f32','<f4').reshape(-1,3,3).astype(float);V.append(v);C.append(np.tile(AL[k],(len(v),1)));LF.append(np.full(len(v),k=='leaf'))
V=np.concatenate(V);C=np.concatenate(C);LF=np.concatenate(LF);NR=np.cross(V[:,1]-V[:,0],V[:,2]-V[:,0]);NR/=np.maximum(1e-9,np.linalg.norm(NR,axis=1,keepdims=True))
ok=np.isfinite(V).all((1,2));V,C,LF,NR=V[ok],C[ok],LF[ok],NR[ok]
R=RayMeshIntersector(trimesh.Trimesh(V.reshape(-1,3),np.arange(len(V)*3).reshape(-1,3),process=False))
S=np.array([-.39,.515,-.76]);S/=np.linalg.norm(S);SUN=np.array([2.7,2.2,1.55]);F=np.array(json.load(open(G+'/fires.json')))
FC=np.array([1.,.55,.26])*4.6
def sky(d):
    m=np.maximum(0,d@S)[:,None];y=np.clip(d[:,1:2],0,1);hz=np.array([.50,.52,.50]);sc=np.array([1.3,.86,.45]);return (hz*(1-.35*y)+np.array([.26,.42,.62])*y*.75+sc*(m**3*.34+m**14*.42))*1.3
def trace(o,d,seed):   # nearest hit; leaves let about half the rays through
    r=np.random.default_rng(seed);o=o.copy();idx=np.full(len(o),-1);T=np.zeros(len(o));act=np.arange(len(o))
    for _ in range(4):
        if not len(act):break
        h=R._scene.run((o[act]).astype('f4'),d[act].astype('f4'),query='INTERSECT',output=1);p=h['primID'];hit=p>=0;p=np.where(hit,p,0)
        th=h['tfar'];leaf=hit&LF[p]&(r.random(len(act))<.6);fin=~leaf;a=act[fin];idx[a]=np.where(hit[fin],p[fin],-1);T[a]+=np.where(hit[fin],th[fin],0);b=act[leaf];o[b]+=d[b]*(th[leaf][:,None]+.02);T[b]+=th[leaf]+.02;act=b
    return idx,T
def sunv(p,seed):i,_=trace(p,np.tile(S,(len(p),1)),seed);return i<0
def fires(p,n=None,seed=0):
    out=np.zeros((len(p),3))
    for f in F:
        v=f[:3]+[0,.5,0]-p;l=np.linalg.norm(v,axis=1);q=np.where(l<17)[0]
        if not len(q):continue
        d=v[q]/l[q,None];h=R._scene.run((p[q]+d*.05).astype('f4'),d.astype('f4'),query='INTERSECT',output=1);vis=(h['primID']<0)|(h['tfar']>l[q]-.9)
        w=vis*f[3]/(1.2+l[q]**2)*(1-l[q]/17)
        if n is not None:w=w*np.maximum(0,(n[q]*d).sum(1))
        else:w=w*.5
        out[q]+=w[:,None]*FC
    return out
NS=96;i=np.arange(NS)+.5;ph=np.arccos(1-2*i/NS);th=np.pi*(1+5**.5)*i;DR=np.stack([np.cos(th)*np.sin(ph),np.cos(ph),np.sin(th)*np.sin(ph)],1)
gi=None
def look(p):   # trilinear lookup into last bounce
    g=np.clip((p-O)/D-.5,0,N-1.001);a=g.astype(int);f=g-a;s=0
    for c in range(8):e=np.array([c&1,c>>1&1,c>>2]);w=np.prod(np.where(e,f,1-f),1);j=a+e;s=s+w[:,None]*gi[j[:,0],j[:,1],j[:,2]]
    return s
def work(a):
    P,seed=a;n=len(P);r=np.random.default_rng(seed);q=np.linalg.qr(r.normal(size=(3,3)))[0];d0=DR@q;o=np.repeat(P,NS,0);d=np.tile(d0,(n,1));ix,t=trace(o,d,seed);hit=ix>=0
    L=sky(d);p=o[hit]+d[hit]*t[hit][:,None];nn=NR[ix[hit]];back=(nn*d[hit]).sum(1)>0;isl=LF[ix[hit]];nn=np.where(back[:,None],-nn,nn);p+=nn*.06;ndl=np.where(isl,.45,np.maximum(0,nn@S));sv=np.zeros(len(p));q=np.where(ndl>0)[0];sv[q]=sunv(p[q],seed+7)
    E=(ndl*sv)[:,None]*SUN+fires(p,nn)
    if gi is not None:E+=look(p+nn*1.2)
    L[hit]=C[ix[hit]]*E;bk=np.zeros(n*NS);bk[np.where(hit)[0]]=back&~isl;bk=bk.reshape(n,NS).mean(1);L=L.reshape(n,NS,3)
    a0=L.mean(1);lum=L@np.array([.3,.6,.1]);a1=np.einsum('ij,jk->ik',lum,d0)/NS*2/np.maximum(1e-5,lum.mean(1))[:,None];f=fires(P);a0=a0+f
    s8=np.zeros(n)
    for k in range(6):s8+=sunv(P+r.uniform(-1,1,(n,3)),seed+20+k)
    return a0,a1,s8/6,bk
ii=np.indices(N).reshape(3,-1).T;P=O+(ii+.5)*D
for b in range(3):
    ch=[(P[k:k+4000],k+b*999) for k in range(0,len(P),4000)]
    with Pool(4) as pool:r=pool.map(work,ch,chunksize=2)
    a0,a1,sv,bk=[np.concatenate([q[j] for q in r]) for j in range(4)];bad=(bk>.22).reshape(N);A=np.concatenate([a0,a1,sv[:,None]],1).reshape(*N,7);w=(~bad).astype(float);A[bad]=0
    for _ in range(3):   # fill probes buried in stone from their open neighbours
        k=np.ones((3,3,3));cw=convolve(w,k,mode='nearest');fil=(w==0)&(cw>0)
        for j in range(7):x=convolve(A[...,j]*w,k,mode='nearest');A[...,j][fil]=(x[fil]/cw[fil])
        w[fil]=1
    gi=A[...,:3];print('bounce',b,round(time.time()-t0),'mean',gi.mean((0,1,2)).round(3),'bad',bad.mean().round(3),flush=True)
for j in range(7):A[...,j]=gaussian_filter(A[...,j],.45)
e=lambda x:np.clip(np.round(x*255),0,255).astype('u1')
X=np.concatenate([e(np.sqrt(np.clip(A[...,:3]/3,0,1))),e(A[...,6:7])],3);Y=np.concatenate([e(A[...,3:6]*.5+.5),e(np.ones((*N,1)))],3)
bz=lambda q:np.transpose(q,(2,1,0,3)).tobytes()   # x fastest, then y, then z
open(OUT,'wb').write(gzip.compress(bz(X)+bz(Y),9));print('saved',round(time.time()-t0),len(open(OUT,'rb').read())//1024,'KB')
