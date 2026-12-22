# Splits each campus building into flat roof levels from the lidar, for survey-campus.py. python3 masses-campus.py <work dir>  (writes mass.json there)
# work dir holds top.npy and gnd.npy (0.5 m grids of the highest hit and the ground, origin -330 -275) and building.json (Overture Maps).
import numpy as np,json,sys
from shapely import wkt,contains_xy
from shapely.geometry import Polygon,box,LineString,MultiPolygon
from shapely.ops import unary_union
from shapely.affinity import rotate
from scipy.ndimage import median_filter,label,binary_opening,distance_transform_edt as edt,generic_filter
from pyproj import Transformer
W=sys.argv[1];top=np.load(W+'/top.npy');gnd=np.load(W+'/gnd.npy');s=.5;x0,z0=-330,-275
k=np.cos(np.radians(34.0692));t=Transformer.from_crs(4326,3857,always_xy=True);cx,cy=t.transform(-118.4430,34.0692)
def poly(q):
    f=lambda r:[((t.transform(a,b)[0]-cx)*k,-(t.transform(a,b)[1]-cy)*k) for a,b in r.coords]
    return Polygon(f(q.exterior),[f(i) for i in q.interiors])
B=[]
for i,b in enumerate(json.load(open(W+'/building.json'))):
    g=wkt.loads(b['g']);n=(b.get('names') or {}).get('primary')
    for q in getattr(g,'geoms',[g]):B.append((i,n,poly(q).buffer(0)))
n=np.isnan(top);ix=edt(n,return_distances=False,return_indices=True);T=median_filter(top[ix[0],ix[1]],5);n=np.isnan(gnd);ix=edt(n,return_distances=False,return_indices=True);G=median_filter(gnd[ix[0],ix[1]],5)
H,Wd=T.shape;X=x0+(np.arange(Wd)+.5)*s;Z=z0+(np.arange(H)+.5)*s
at=lambda A,x,z:A[np.clip(((np.asarray(z)-z0)/s).astype(int),0,H-1),np.clip(((np.asarray(x)-x0)/s).astype(int),0,Wd-1)]
def axis(p):
    c=np.array(p.exterior.coords);d=np.diff(c,axis=0);l=np.hypot(*d.T);a=np.arctan2(d[:,1],d[:,0]);v=(l*l*np.exp(4j*a)).sum();return np.angle(v)/4
def ortho(p,ang,tol=.9):
    q=rotate(p,-np.degrees(ang),origin=(0,0)).simplify(tol);
    def ring(r):
        c=np.array(r.coords)[:-1];n=len(c)
        if n<4:return c
        o=c.copy()
        for _ in range(3):
            for i in range(n):
                a,b=o[i].copy(),o[(i+1)%n].copy();d=b-a;l=np.hypot(*d);e=abs(np.degrees(np.arctan2(d[1],d[0])))
                if l<.01:continue
                e=min(e,180-e)
                if e<9 or (l<2.5 and e<25):m=(a[1]+b[1])/2;o[i][1]=o[(i+1)%n][1]=m
                elif e>81 or (l<2.5 and e>65):m=(a[0]+b[0])/2;o[i][0]=o[(i+1)%n][0]=m
        return o
    try:
        r=Polygon(ring(q.exterior),[ring(i) for i in q.interiors if Polygon(i).area>6]).buffer(0)
        if r.area<p.area*.8 or r.area>p.area*1.2:r=q
    except Exception:r=q
    return rotate(r.simplify(.05),np.degrees(ang),origin=(0,0))
def cells(m,i0,j0):
    bx=[]
    for j in range(m.shape[0]):
        r=np.where(np.diff(np.r_[0,m[j].astype(int),0]))[0]
        for a,b in zip(r[::2],r[1::2]):bx.append(box(x0+(i0+a)*s,z0+(j0+j)*s,x0+(i0+b)*s,z0+(j0+j+1)*s))
    return unary_union(bx).buffer(.01)
out=[]
for i,nm,p in B:
    c=p.centroid
    if p.area<25 or not(-215<c.x<365 and -240<c.y<345):continue
    if nm=='Boelter Hall':continue
    a,b,c2,d=p.bounds;i0,i1=int((a-x0)/s)-1,int((c2-x0)/s)+2;j0,j1=int((b-z0)/s)-1,int((d-z0)/s)+2;i0=max(i0,0);j0=max(j0,0);i1=min(i1,Wd);j1=min(j1,H)
    XX,ZZ=np.meshgrid(X[i0:i1],Z[j0:j1]);inn=contains_xy(p.buffer(-.4),XX,ZZ);h=T[j0:j1,i0:i1];g=G[j0:j1,i0:i1]
    if inn.sum()<20:continue
    v=h[inn];hist,e=np.histogram(v,np.arange(v.min()-.5,v.max()+1,.25));lv=[];hh=hist.astype(float).copy()
    while hh.max()>max(30,.004*inn.sum()):
        q=hh.argmax();w=slice(max(0,q-3),q+4);lv.append(float(np.average(e[:-1][w]+.125,weights=hist[w]+1e-6)));hh[max(0,q-6):q+7]=0
        if len(lv)>12:break
    lv=np.array(lv);cl=np.abs(h[...,None]-lv).argmin(-1);cl[~inn]=-1
    ang=axis(p);parts=[];cl=np.where(inn,cl,-1)
    # smooth classes: majority in 5x5
    M=np.stack([median_filter((cl==q).astype('u1'),7) for q in range(len(lv))],-1);cl=np.where(M.sum(-1)>0,M.argmax(-1),cl)
    big=lv[np.argmax([((cl==q)&inn).sum() for q in range(len(lv))])]
    for q in np.argsort(lv):
        m=cl==q;L,nn=label(m)
        for u in range(1,nn+1):
            w=L==u;ar=w.sum()*s*s
            if ar<14:continue
            w=binary_opening(w,iterations=1)
            if w.sum()*s*s<12:continue
            pg=cells(w,i0,j0);hm=float(np.median(h[w]))
            for r in getattr(pg,'geoms',[pg]):
                if r.area<12:continue
                r2=ortho(r.buffer(.35,join_style=2),ang).intersection(p)
                for r3 in getattr(r2,'geoms',[r2]):
                    if r3.geom_type=='Polygon' and r3.area>10:parts.append((round(hm,2),r3))
    parts.sort(key=lambda q:q[0]);gb=float(np.percentile(g[inn],2))
    lo=parts[0][0] if parts else 0;out.append(dict(i=i,n=nm or '',base=round(gb,1),ang=round(np.degrees(ang),1),area=round(p.area),outline=ortho(p,ang,.7).wkt,levels=[round(x,1) for x in sorted(lv)],parts=[(a,q.wkt) for a,q in parts]))
    print(i,(nm or '')[:34],'area',round(p.area),'ang',round(np.degrees(ang),1),'base',round(gb,1),'|',' '.join(f'{a:.1f}:{q.area:.0f}' for a,q in parts)[:230])
json.dump(out,open(W+'/mass.json','w'))
