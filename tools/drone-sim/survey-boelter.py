# Turns public survey data into boelter-data.js: ground heights, tree canopies and the neighbours' outlines.
# python3 survey-boelter.py <work dir>    work dir holds loc.npy (USGS 3DEP lidar, CA_LosAngeles_1_B23, as x east, y north, z in metres from
# 34.0692 N 118.4430 W, then intensity, class, return, returns) and building.json (Overture Maps buildings with WKT in "g"). Needs numpy scipy shapely pyproj.
import sys,os,json,base64,numpy as np
from scipy.interpolate import griddata
from scipy.ndimage import gaussian_filter,maximum_filter
from shapely import wkt,contains_xy
from shapely.geometry import box as Box,Polygon
from shapely.ops import unary_union
from pyproj import Transformer
W=sys.argv[1];P=np.load(W+'/loc.npy');P=P[(P[:,4]!=7)&(P[:,4]!=18)];X,Z,H,C=P[:,0],-P[:,1],P[:,2]-120.1,P[:,4]   # game axes: +x east, +z south, 0 = courtyard paving
b64=lambda a:base64.b64encode(a.tobytes()).decode()
k=np.cos(np.radians(34.0692));t=Transformer.from_crs(4326,3857,always_xy=True);cx,cy=t.transform(-118.4430,34.0692)
def poly(q):
    f=lambda r:[((t.transform(a,b)[0]-cx)*k,-(t.transform(a,b)[1]-cy)*k) for a,b in r.coords]
    return Polygon(f(q.exterior),[f(i) for i in q.interiors])
B=[]
for b in json.load(open(W+'/building.json')):
    g=wkt.loads(b['g']);n=(b.get('names') or {}).get('primary')
    for q in getattr(g,'geoms',[g]):B.append((n,poly(q).buffer(0)))
# ground: 3 m grid, 108 x 104 nodes, class 2 returns, stored in 1/8 m from -14
g=C==2;s=np.random.default_rng(1).permutation(g.sum())[:90000];nx,nz=108,104;gx=np.arange(nx)*3-160.5;gz=np.arange(nz)*3-154.5;GX,GZ=np.meshgrid(gx,gz)
low={}
for x,z,h in zip(X[g],Z[g],H[g]):
    q=(int((x+162)//3),int((z+156)//3));low.setdefault(q,[]).append(h)
pts=np.array([[i*3-160.5,j*3-154.5,np.median(v)] for (i,j),v in low.items()]);T=griddata(pts[:,:2],pts[:,2],(GX,GZ),'linear');N=griddata(pts[:,:2],pts[:,2],(GX,GZ),'nearest');T=np.where(np.isnan(T),N,T)
terr=np.clip(np.round((T+14)*8),0,255).astype('u1');print('ground',T.min(),T.max())
def gh(x,z):return T[np.clip(((z+156)//3).astype(int),0,nz-1),np.clip(((x+162)//3).astype(int),0,nx-1)]
# canopy
solid=unary_union([q for n,q in B if n!='Boelter Hall' and n!='Court of Sciences Student Center']).buffer(1.4);blk=unary_union([Box(-41,-55,85,-31),Box(-41,-33,-14.5,82),Box(-15,-10.5,22,12.6),Box(-15,60,43,83),Box(19.4,-10,43,82),Box(21.5,-34,42,-8),Box(-16,-27.5,6,-14),Box(-16,-33,24,-26.8)])
hall=Polygon([(.2,28),(4,25.5),(17.5,25.5),(20,30),(20,41.5),(16,47.5),(-.8,46),(.2,40)])
v=(C==1)&(H-gh(X,Z)>1.6);x,z,h=X[v],Z[v],H[v]
inC=(x>-11)&(x<19.6)&(z>12.8)&(z<60.4);inU=(x>-14.5)&(x<21.5)&(z>-31)&(z<-10)
ok=~contains_xy(solid,x,z)&~contains_xy(blk,x,z);ok&=~(contains_xy(hall,x,z)&(h<10.6));ok&=~((x>16.8)&(z>38)&inC&(h<4));ok|=inU&~((x<6)&(z>-28)&(z<-13.5)&(h<11.5))&(z>-27.3)&(h>5.8)
ok&=np.where(inC,h>2.2,True)
x,z,h=x[ok],z[ok],h[ok];
# palms: crowns picked out by eye on an aerial photo, heights from the lidar; their crowns are drawn as fronds, so those returns are dropped
PALM=[(2.6,28.2),(8,26.5),(15,27.3),(-9.7,34.3),(-9.5,48.4),(7.6,-28.6),(14.6,-28.8),(6.3,-21.7),(7.6,-16),(15.4,-24.6),(16.2,-15.5),(19.1,-20),(13.7,-11.4)];palms=[]
for a,b in PALM:
    d=np.hypot(x-a,z-b)<1.3;top=float(np.percentile(h[d],85)) if d.sum()>5 else 9.;top=min(top,21);palms.append([a,b,round(top,1)]);kp=~((np.hypot(x-a,z-b)<2.7)&(h>top-4.5)&(h<top+1.5));x,z,h=x[kp],z[kp],h[kp]
print('palms',palms)
near=(x>-13)&(x<22)&(z>-34)&(z<62)
def vox(m,s,mn):
    q=np.floor(np.stack([x[m],h[m],z[m]],1)/s).astype(int);u,i,c=np.unique(q,axis=0,return_inverse=True,return_counts=True);i=i.ravel();p=np.stack([np.bincount(i,a[m])/c for a in(x,h,z)],1);return p[c>=mn]
A=vox(near,.95,1);far=vox(~near&(np.hypot(x-10,z-20)<150),2.3,3);print('leaves',len(A),len(far))
enc=lambda p,s:np.clip(np.round((p-np.array([-165,-15,-160]))*s),0,65535).astype('<u2')
# tree tops outside, for trunks
r=1.5;G=np.full((220,220),-99.);i=np.clip(((x+165)/r).astype(int),0,219);j=np.clip(((z+160)/r).astype(int),0,219);o=np.argsort(h);G[j[o],i[o]]=h[o];S=gaussian_filter(np.where(G>-50,G-gh(*np.meshgrid(np.arange(220)*r-165,np.arange(220)*r-160)),0),1.2);pk=(S==maximum_filter(S,5))&(S>4);J,I=np.where(pk);tops=[(round(float(a*r-165+.75),1),round(float(b*r-160+.75),1),round(float(G[max(0,b-1):b+2,max(0,a-1):a+2].max()),1)) for b,a in zip(J,I)]
print('inside tops',[q for q in tops if -13<q[0]<22 and -34<q[1]<62])
out=[q for q in tops if not(-13<q[0]<22 and -34<q[1]<62)]
# neighbours: outline, roof height
NB=[]
for n,q in B:
    if n in('Boelter Hall','Math Sciences','California Nanosystems Institute','UCLA Parking Information Kiosk Westwood Plaza') or q.area<60:continue
    q=q.simplify(.8);m=contains_xy(q.buffer(-1),X,Z)&(C!=2)
    if m.sum()<30:continue
    roof=float(np.percentile(H[m],60));base=float(np.percentile(gh(*np.array(q.exterior.coords).T),5));ring=lambda c:[round(float(v),1) for p in list(c.coords)[:-1] for v in p]
    NB.append([n or '',round(base-3,1),round(roof,1),ring(q.exterior)]+[ring(i) for i in q.interiors if Polygon(i).area>80]);print(NB[-1][:3],len(NB[-1][3])//2)
D=os.path.dirname(os.path.abspath(__file__))
open(D+'/boelter-data.js','w').write('// Made by survey-boelter.py from USGS 3DEP lidar (public domain) and Overture Maps / OpenStreetMap outlines (ODbL). Do not edit by hand.\nconst BOELTER_SURVEY = '+json.dumps(dict(nx=nx,nz=nz,ground=b64(terr),near=b64(enc(A,100)),far=b64(enc(far,100)),tops=out,palms=palms,neighbours=NB),separators=(',',':'))+';\n');print(os.path.getsize(D+'/boelter-data.js'))
np.save(W+'/T.npy',T)
