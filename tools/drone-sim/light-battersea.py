# Traces sun, sky and two bounces through the Battersea or ship map (exported by light-battersea.js) into the 3D grid the game samples.
# For the ship: python3 light-battersea.py <export dir> <sky.npy from assets-ship.py> ../../public/drone-sim-media/ship/light.bin ship
# For the Boelter courtyard: the same with ../../public/drone-sim-media/boelter/light.bin boelter
# For the south campus: ../../public/drone-sim-media/campus/light.bin campus (about 3 min)
# python3 light-battersea.py <export dir> <sky.npy from assets-battersea.py> ../../public/drone-sim-media/battersea/light.bin   (needs embreex trimesh scipy, about 2 min)
# The grid's corner, size and cell count are repeated in battersea.js and ship.js (G0, GS, N), in boelter.js and in campus.js: change both.
import sys,glob,os,gzip,time,numpy as np,trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
from multiprocessing import Pool
from scipy.ndimage import convolve,gaussian_filter
G,SK,OUT=sys.argv[1:4];MAP=(sys.argv+['battersea'])[4];t0=time.time()
O,N,GS,az,el,SUN,PR0={'battersea':((-130,-3,-82),(136,56,120),(216,112,190),.4366,.307,(3.325,2.494,1.596),.6152),'ship':((-66,-2,-150),(120,46,220),(108,48,264),-.9,.24,(3.42,2.46,1.54),.6072),'boelter':((-50,-5,-46),(110,50,146),(110,50,146),2.0,1.012,(3.7,3.44,2.96),.595),'campus':((-168,-12,-200),(184,28,184),(496,76,496),2.0,1.012,(3.7,3.44,2.96),.595)}[MAP]
O=np.array(O,float);N=np.array(N);D=np.array(GS,float)/N;SUN=np.array(SUN)
V=[];C=[];LF=[]
for f in sorted(glob.glob(G+'/*.f32')):
    q=os.path.basename(f)[:-4].split('_');v=np.fromfile(f,'<f4').reshape(-1,3,3);V.append(v);C.append(np.tile([float(x) for x in q[:3]],(len(v),1)));LF.append(np.full(len(v),'leaf' in q))
V=np.concatenate(V).astype(float);C=np.concatenate(C);LF=np.concatenate(LF);NR=np.cross(V[:,1]-V[:,0],V[:,2]-V[:,0]);ln=np.linalg.norm(NR,axis=1);ok=np.isfinite(V).all((1,2))&(ln>1e-9);V,C,LF=V[ok],C[ok],LF[ok];NR=NR[ok]/ln[ok,None]
R=RayMeshIntersector(trimesh.Trimesh(V.reshape(-1,3),np.arange(len(V)*3).reshape(-1,3),process=False))
S=np.array([np.cos(el)*np.cos(az),np.sin(el),np.cos(el)*np.sin(az)])
sk=np.load(SK);sk=np.minimum(sk,5.);PR=PR0-az/(2*np.pi)
def sky(d):
    u=np.mod(np.arctan2(d[:,2],d[:,0])/(2*np.pi)+PR,1);y=np.clip(d[:,1],0,1);v=1-np.arcsin(y)/(np.pi/2);c=sk[np.minimum(63,(v*64).astype(int)),np.minimum(255,(u*256).astype(int))].astype(float);return np.where(d[:,1:2]<-.02,c*.16,c*.95)
run=lambda o,d:R._scene.run(o.astype('f4'),d.astype('f4'),query='INTERSECT',output=1)
def trace(o,d,seed):
    r=np.random.default_rng(seed);o=o.copy();idx=np.full(len(o),-1);T=np.zeros(len(o));act=np.arange(len(o))
    for _ in range(4):
        if not len(act):break
        h=run(o[act],d[act]);p=h['primID'];hit=p>=0;p=np.where(hit,p,0);th=np.where(hit,h['tfar'],0);leaf=hit&LF[p]&(r.random(len(act))<.55);fin=~leaf;a=act[fin];idx[a]=np.where(hit[fin],p[fin],-1);T[a]+=th[fin];b=act[leaf];o[b]+=d[b]*(th[leaf][:,None]+.02);T[b]+=th[leaf]+.02;act=b
    return idx,T
def sunv(p,seed):return trace(p,np.tile(S,(len(p),1)),seed)[0]<0
gi=None
def look(p):
    g=np.clip((p-O)/D-.5,0,N-1.001);a=g.astype(int);f=g-a;s=0
    for c in range(8):e=np.array([c&1,c>>1&1,c>>2]);w=np.prod(np.where(e,f,1-f),1);j=a+e;s=s+w[:,None]*gi[j[:,0],j[:,1],j[:,2]]
    return s
def dirs(n):i=np.arange(n)+.5;ph=np.arccos(1-2*i/n);th=np.pi*(1+5**.5)*i;return np.stack([np.cos(th)*np.sin(ph),np.cos(ph),np.sin(th)*np.sin(ph)],1)
def work(a):
    P,seed,NS,last=a;n=len(P);r=np.random.default_rng(seed);d0=dirs(NS)@np.linalg.qr(r.normal(size=(3,3)))[0];o=np.repeat(P,NS,0);d=np.tile(d0,(n,1));ix,t=trace(o,d,seed);hit=ix>=0
    L=sky(d);p=o[hit]+d[hit]*t[hit][:,None];nn=NR[ix[hit]];back=(nn*d[hit]).sum(1)>0;isl=LF[ix[hit]];nn=np.where(back[:,None],-nn,nn);p+=nn*.06;ndl=np.where(isl,.4,np.maximum(0,nn@S));sv=np.zeros(len(p));q=np.where(ndl>0)[0];sv[q]=sunv(p[q],seed+7)
    E=(ndl*sv)[:,None]*SUN
    if gi is not None:E+=look(p+nn*1.0)
    L[hit]=C[ix[hit]]*E;bk=np.zeros(n*NS);bk[np.where(hit)[0]]=back&~isl;bk=bk.reshape(n,NS).mean(1);L=L.reshape(n,NS,3);a0=L.mean(1);lum=L@np.array([.3,.6,.1]);a1=np.einsum('ij,jk->ik',lum,d0)/NS*2/np.maximum(1e-5,lum.mean(1))[:,None];s8=np.zeros(n)
    if last:
        for k in range(8):s8+=sunv(P+r.uniform(-.7,.7,(n,3)),seed+20+k)
    return a0,a1,s8/8,bk
P=O+(np.indices(N).reshape(3,-1).T+.5)*D;print(len(V),'tris',len(P),'cells',round(time.time()-t0),flush=True)
for b,NS in enumerate((32,32,64)):
    ch=[(P[k:k+6000],k+b*999,NS,b==2) for k in range(0,len(P),6000)]
    with Pool(4) as pool:r=pool.map(work,ch,chunksize=2)
    a0,a1,sv,bk=[np.concatenate([q[j] for q in r]) for j in range(4)];bad=(bk>.22).reshape(N);A=np.concatenate([a0,a1,sv[:,None]],1).reshape(*N,7);w=(~bad).astype(float);A[bad]=0
    for _ in range(2):
        k=np.ones((3,3,3));cw=convolve(w,k,mode='nearest');fil=(w==0)&(cw>0)
        for j in range(7):x=convolve(A[...,j]*w,k,mode='nearest');A[...,j][fil]=x[fil]/cw[fil]
        w[fil]=1
    gi=A[...,:3];print('bounce',b,round(time.time()-t0),'mean',gi.mean((0,1,2)).round(3),'buried',bad.mean().round(3),flush=True)
A[...,:3]=np.sqrt(A[...,:3]**2+np.array([.12,.12,.125])**2)   # nowhere is quite black
for j in range(7):A[...,j]=gaussian_filter(A[...,j],.45)
e=lambda x:np.clip(np.round(x*255),0,255).astype('u1');X=np.concatenate([e(np.sqrt(np.clip(A[...,:3]/3,0,1))),e(A[...,6:7])],3);Y=np.concatenate([e(A[...,3:6]*.5+.5),e(np.ones((*N,1)))],3);bz=lambda q:np.transpose(q,(2,1,0,3)).tobytes()
open(OUT,'wb').write(gzip.compress(bz(X)+bz(Y),9));print('saved',round(time.time()-t0),os.path.getsize(OUT)//1024,'KB')
