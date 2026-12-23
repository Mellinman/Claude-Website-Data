# Finds the ridge line the Great Wall follows (the ROUTE in wall.js). Run after assets-wonder.py: python3 route-wall.py <work dir>
import numpy as np,heapq,json,sys,os
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter
h=np.load(os.path.join(sys.argv[1],'wall_near.npy')); n=513; S=2400; step=S/(n-1)
tpi=h-gaussian_filter(h,25)
cost=np.exp(-tpi/6)
g=lambda x,z:(int(round((z/S+.5)*(n-1))),int(round((x/S+.5)*(n-1))))
def snap(p,r=30):
    j,i=g(*p); sub=tpi[j-r:j+r,i-r:i+r]; a,b=np.unravel_index(sub.argmax(),sub.shape); return (j-r+a,i-r+b)
def path(a,b):
    D={a:0};P={};q=[(0,a)]
    while q:
        d,u=heapq.heappop(q)
        if u==b:break
        if d>D[u]:continue
        for dj in(-1,0,1):
          for di in(-1,0,1):
            if not(di or dj):continue
            v=(u[0]+dj,u[1]+di)
            if not(0<=v[0]<n and 0<=v[1]<n):continue
            L=step*(1.414 if di and dj else 1)
            nd=d+L*((cost[v]+cost[u])/2+abs(h[v]-h[u])/L*.6+.05)
            if nd<D.get(v,1e18):D[v]=nd;P[v]=u;heapq.heappush(q,(nd,v))
    p=[b]
    while p[-1]!=a:p.append(P[p[-1]])
    return p[::-1]
W=[(-130,850),(30,300),(-60,-60),(-300,-560)]
pts=[snap(p) for p in W]
full=[]
for a,b in zip(pts,pts[1:]): full+=path(a,b)[:-1]
full.append(pts[-1])
xy=np.array([[i*step-S/2,j*step-S/2] for j,i in full])
for _ in range(14): xy[1:-1]=(xy[:-2]+2*xy[1:-1]+xy[2:])/4
# resample every 12 m
d=np.r_[0,np.cumsum(np.hypot(*np.diff(xy,axis=0).T))]
t=np.arange(0,d[-1],12)
R=np.c_[np.interp(t,d,xy[:,0]),np.interp(t,d,xy[:,1])]
hs=[h[g(*p)] for p in R]
print(len(R),d[-1],min(hs),max(hs))
json.dump([[round(float(a),1),round(float(b),1)] for a,b in R],open(os.path.join(sys.argv[1],'route.json'),'w'),separators=(',',':'))
print(open(os.path.join(sys.argv[1],'route.json')).read())
im=Image.fromarray(((h-h.min())/(h.max()-h.min())*255).astype(np.uint8)).resize((900,900)).convert('RGB');dr=ImageDraw.Draw(im)
dr.line([((x/S+.5)*900,(z/S+.5)*900) for x,z in R],fill=(255,0,0),width=3);im.save('route.png')
