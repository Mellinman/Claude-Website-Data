# Turns public survey data into the South campus map's ground, trees and street furniture: campus/survey.bin and campus/cmap.png.
# python3 survey-campus.py <work dir> <out dir>    work dir holds p.npy (USGS 3DEP lidar CA_LosAngeles_1_B23 as game x, height, z, class, return, returns),
# i.npy (its intensity), gnd.npy (0.5 m ground grid, origin -330 -275) and building / segment / land / land_use / infrastructure.json
# (Overture Maps, mostly OpenStreetMap, ODbL; WKT in "g") and mass.json from masses-campus.py. Needs numpy scipy shapely pyproj pillow. Game axes: +x east, +z south, 0 = Boelter courtyard paving.
import sys,json,gzip,numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import median_filter,gaussian_filter,maximum_filter,uniform_filter,distance_transform_edt as edt
from shapely import wkt,contains_xy
from shapely.geometry import Polygon,box
from shapely.ops import unary_union
from pyproj import Transformer
W,OUT=sys.argv[1:3];P=np.load(W+'/p.npy');I=np.load(W+'/i.npy');G=np.load(W+'/gnd.npy');n=np.isnan(G);ix=edt(n,return_distances=False,return_indices=True);G=median_filter(G[ix[0],ix[1]],5)
X0,Z0,S=-178.,-205.,512.   # the detailed square
k=np.cos(np.radians(34.0692));t=Transformer.from_crs(4326,3857,always_xy=True);cx,cy=t.transform(-118.4430,34.0692)
def xy(c):a,b=t.transform(*np.array(c)[:,:2].T);return np.stack([(a-cx)*k,-(b-cy)*k],1)
def geo(d):
    g=wkt.loads(d['g']);o=[]
    for q in getattr(g,'geoms',[g]):
        if q.geom_type=='Polygon':o.append(('P',xy(q.exterior.coords),[xy(i.coords) for i in q.interiors]))
        elif q.geom_type=='LineString':o.append(('L',xy(q.coords),0))
        else:o.append(('X',xy(q.coords)[0],0))
    return o
L=lambda f:json.load(open(f'{W}/{f}.json'));seg,use,land,inf,bld=[L(f) for f in('segment','land_use','land','infrastructure','building')]
gat=lambda x,z:G[np.clip(((np.asarray(z)+275)/.5).astype(int),0,G.shape[0]-1),np.clip(((np.asarray(x)+330)/.5).astype(int),0,G.shape[1]-1)]
B=[(b.get('names') or {}).get('primary') and Polygon(g[1]).buffer(0) or Polygon(g[1]).buffer(0) for b in bld for g in geo(b) if g[0]=='P'];solid=unary_union([b for b in B if b.area>25])
# ---- what the ground is made of, 0.25 m a pixel. red = asphalt, green = planting (full = lawn, less = beds), blue = brick; red and green together = road paint; none = concrete
N=2048;px=N/S;A=2;Q=lambda c:[((a-X0)*px*A,(b-Z0)*px*A) for a,b in c]
def lay():i=Image.new('L',(N*A,N*A));return i,ImageDraw.Draw(i)
road,rd=lay();walk,wd=lay();gras,gd=lay();bric,bd=lay()
def line(d,c,w):
    q=Q(c);d.line(q,fill=255,width=int(w*px*A),joint='curve')
    for a in q:r=w*px*A/2;d.ellipse((a[0]-r,a[1]-r,a[0]+r,a[1]+r),fill=255)
steps=[]
WD=dict(tertiary=11.5,unclassified=8.5,residential=9,service=6.4,secondary=16,primary=20,pedestrian=9)
for s in seg:
    c,sc=s.get('class'),s.get('subclass')
    if any((r.get('value') or 0)<0 for r in (s.get('level_rules') or [])):continue
    up=any((r.get('value') or 0)>0 for r in (s.get('level_rules') or []))
    for g in geo(s):
        if g[0]!='L' or up:continue
        if c in('footway','path','cycleway'):line(wd,g[1],3.6 if sc!='sidewalk' else 2.8)
        elif c=='steps':
            line(wd,g[1],3);a,b=g[1][0],g[1][-1]
            if X0<a[0]<X0+S and Z0<a[1]<Z0+S:steps.append([*a,*b])
        elif c=='pedestrian':line(wd,g[1],9)
        elif c in WD:line(rd,g[1],WD[c] if sc not in('driveway','parking_aisle') else 5.6)
for u in use:
    for g in geo(u):
        if g[0]=='P' and u['class'] in('grass','garden'):gd.polygon(Q(g[1]),fill=255)
        if g[0]=='P' and u['class']=='pedestrian':wd.polygon(Q(g[1]),fill=255)
# plazas, read off an aerial photo by eye
for a,b,c,d in [(48,-27,100,84),(180,-124,232,-78),(-62,-70,-41,-52),(40,157,100,204),(-80,157,-63,238),(-100,-74,-60,-63),(44,84,52,166),(88,84,97,166),(100,171,232,183),(-4,-134,30,-129),(97,-140,132,-128),(126,14,139,56)]:wd.rectangle([*Q([(a,b)])[0],*Q([(c,d)])[0]],fill=255)
for a,b,c,d in [(-57,-6,-39,96),(-160,3,-39,10),(-134,84,20,97),(166,12,190,58)]:rd.rectangle([*Q([(a,b)])[0],*Q([(c,d)])[0]],fill=255)
for a,b,c,d in [(-79,168,-64,237),(196,-139,228,-122),(118,12,131,57),(57,97,70,136),(58,138,74,160),(-56,-66,-46,-50),(56,68,88,73),(66,73,72,96),(-134,22,-121,75),(56,30,80,34),(58,-22,64,20)]:bd.rectangle([*Q([(a,b)])[0],*Q([(c,d)])[0]],fill=255)
R,F,Gs,Bk=[np.array(i.resize((N,N),Image.BOX)).astype('f4')/255 for i in(road,walk,gras,bric)]
g=(P[:,3]==2);i=((P[g,0]-X0)*px).astype(int);j=((P[g,2]-Z0)*px).astype(int);m=(i>=0)&(i<N)&(j>=0)&(j<N);q=j[m]*N+i[m];cn=np.bincount(q,minlength=N*N).reshape(N,N).astype('f4');sm=np.bincount(q,I[g][m],minlength=N*N).reshape(N,N).astype('f4')
bl=lambda s:gaussian_filter(sm,s)/np.maximum(gaussian_filter(cn,s),1e-3);fine,mid=bl(.7),bl(3.5);sd=np.sqrt(np.maximum(gaussian_filter(np.bincount(q,I[g][m].astype('f8')**2,minlength=N*N).reshape(N,N),3.5)/np.maximum(gaussian_filter(cn,3.5),1e-3)-mid.astype('f8')**2,0));dens=gaussian_filter(cn,3.5)
paint=np.clip((fine-46500)/3500,0,1)*(R>.9)*np.clip((fine-bl(9)-3500)/2500,0,1)*(gaussian_filter(cn,.7)>.05)
from scipy import ndimage as nd
pb=paint>.25;yy,xx=np.mgrid[-4:5,-4:5];thick=nd.binary_opening(pb,xx**2+yy**2<=14);pb&=~nd.binary_dilation(thick,iterations=4);lab,nl=nd.label(pb,np.ones((3,3)));bx=nd.find_objects(lab);ar=np.bincount(lab.ravel())   # keep thin lines and bars, drop blotches
keep=np.zeros(nl+1,bool)
for q,s in enumerate(bx):m=max(s[0].stop-s[0].start,s[1].stop-s[1].start);keep[q+1]=m>=9 and ar[q+1]/m<=4.5
paint*=keep[lab]
for a,b,c,d in [(-57,-6,-39,96),(-160,3,-39,10),(-134,84,20,97),(166,12,190,58),(-178,-205,-155,307)]:paint[int((b-Z0)*4):int((d-Z0)*4),int((a-X0)*4):int((c-X0)*4)]=0
flat=(mid>39500)&(mid<47300)&(sd<3600)&(dens>.12);flat=gaussian_filter(flat.astype('f4'),2.2);conc=np.clip((flat-.45)*6,0,1)
paved=np.maximum(np.maximum(F,R),conc*(1-Gs));grn=1-paved;grn=np.where(F>.5,0,grn)*np.where(Gs>.5,1,.62);sol=Image.new('L',(N,N));sg=ImageDraw.Draw(sol)
asp=R*(1-F*(paint<.1)*0);im=np.stack([np.maximum(asp,0),np.maximum(grn*(1-R),paint),Bk*(1-R)*(1-grn)],-1);im[...,0]=np.where(F>.5,np.maximum(R*(R>.5),0),im[...,0])
im=(np.clip(im,0,1)*15).round()*17;Image.fromarray(im.astype('u1')).save(OUT+'/cmap.png',optimize=True)
# ---- heights: 2 m grid over the square, 10 m grid around it, in cm
def grid(a,b,st,nx,nz):XX,ZZ=np.meshgrid(a+np.arange(nx)*st,b+np.arange(nz)*st);return np.round(gaussian_filter(G,.8*st)[np.clip(((ZZ+275)/.5).astype(int),0,G.shape[0]-1),np.clip(((XX+330)/.5).astype(int),0,G.shape[1]-1)]*100).astype('<i2')
hi=grid(X0,Z0,2,257,257);lo=grid(-330,-275,10,72,77)
# ---- trees: where the laser hit leaves
v=(P[:,3]==1);x,h,z=P[v,0],P[v,1],P[v,2];ab=h-gat(x,z);ok=(ab>1.7)&(ab<45);x,h,z=x[ok],h[ok],z[ok]
# roofs are flat sheets, crowns are not: drop everything inside building outlines and beside them
keep=~contains_xy(solid.buffer(1.3),x,z);keep&=~((x>-41)&(x<43)&(z>-34)&(z<83));keep&=~((x>-38)&(x<46)&(z>91)&(z<166));keep&=~((x>153)&(x<166)&(z>-164)&(z<-156));keep&=~((x>-93)&(x<-60)&(z>-10)&(z<14));keep&=~((x>-56)&(x<-34)&(z>68)&(z<76))
x,h,z=x[keep],h[keep],z[keep]
def vox(m,s,mn):q=np.floor(np.stack([x[m],h[m],z[m]],1)/s).astype(int);u,i,c=np.unique(q,axis=0,return_inverse=True,return_counts=True);i=i.ravel();p=np.stack([np.bincount(i,a[m])/c for a in(x,h,z)],1);return p[c>=mn]
inn=(x>X0+4)&(x<X0+S-4)&(z>Z0+4)&(z<Z0+S-4);near=vox(inn,1.5,2);far=vox(~inn,4.4,5)
def lone(p):   # single hits on lamp posts, wires and cars
    q=np.floor(p/4.5).astype(int);d={}
    for a in map(tuple,q):d[a]=d.get(a,0)+1
    return np.array([sum(d.get((a+i,b+j,c+l),0) for i in(-1,0,1) for j in(-1,0,1) for l in(-1,0,1))>9 for a,b,c in q])
near=near[lone(near)];near=near[near[:,1]-gat(near[:,0],near[:,2])>1.6]
# crowns: tops of the canopy, each leaf to its nearest top
r=1.;C=np.zeros((int(S),int(S)),'f4');a=(near[:,0]-X0).astype(int);b=(near[:,2]-Z0).astype(int);o=np.argsort(near[:,1]);C[b[o],a[o]]=(near[:,1]-gat(near[:,0],near[:,2]))[o];Sg=gaussian_filter(C,1.7);pk=(Sg==maximum_filter(Sg,7))&(Sg>1.7);J,K=np.where(pk);T=np.stack([K+X0+.5,J+Z0+.5],1);Ht=maximum_filter(C,5)[J,K]
own=np.empty(len(near),int)
for s in range(0,len(near),4000):p=near[s:s+4000];d=np.hypot(p[:,None,0]-T[None,:,0],p[:,None,2]-T[None,:,1])+np.maximum(0,(p[:,1]-gat(p[:,0],p[:,2]))[:,None]-Ht[None]-.5)*2-.12*Ht[None];own[s:s+4000]=d.argmin(1)
osm=np.array([g[1] for l in land if l['class']=='tree' for g in geo(l) if g[0]=='X']);trees=[];leaf=[]
for i in range(len(T)):
    p=near[own==i]
    if len(p)<7:continue
    c=np.average(p[:,[0,2]],0,weights=1/(1+.1*(p[:,1]-p[:,1].min())));d=np.hypot(*(osm-c).T);c=osm[d.argmin()] if len(osm) and d.min()<2.5 else c
    fy=float(gat(*c));wd=float(np.hypot(*(p[:,[0,2]]-c).T).mean()*2);tl=float(np.percentile(p[:,1],98)-fy)
    if contains_xy(solid.buffer(.4),*c):q=p[np.hypot(*(p[:,[0,2]]-c).T).argsort()];c=q[~contains_xy(solid.buffer(.8),q[:,0],q[:,2])][0][[0,2]] if (~contains_xy(solid.buffer(.8),q[:,0],q[:,2])).any() else c;fy=float(gat(*c))
    trees.append([round(float(c[0]),1),round(float(c[1]),1),round(fy,1),round(tl,1),round(wd,1),len(p)]);leaf.append(p)
leaf=np.concatenate(leaf);enc=lambda p:np.clip(np.round((p-np.array([-400,-40,-400]))*50),0,65535).astype('<u2')
print('trees',len(trees),'leaves',len(leaf),'far',len(far),'steps',len(steps))
pts=lambda c:[[round(float(v),1) for v in g[1]] for l in inf if l['class']==c for g in geo(l) if g[0]=='X' and X0+3<g[1][0]<X0+S-3 and Z0+3<g[1][1]<Z0+S-3]
# neighbours outside the square, as simple blocks
top=np.load(W+'/top.npy');nb=[]
for b in B:
    c=b.centroid
    if b.area<60 or (X0-2<c.x<X0+S+2 and Z0-2<c.y<Z0+S+2):continue
    q=b.simplify(.9);u,w=np.meshgrid(np.arange(b.bounds[0],b.bounds[2],1),np.arange(b.bounds[1],b.bounds[3],1));m=contains_xy(b.buffer(-.7),u,w)&(u>-330)&(u<384)&(w>-275)&(w<439)
    if m.sum()<20:continue
    hh=top[((w[m]+275)/.5).astype(int),((u[m]+330)/.5).astype(int)];hh=hh[~np.isnan(hh)]
    if len(hh)<9:continue
    nb.append([round(float(np.percentile(hh,60)),1),round(float(gat(c.x,c.y))-4,1)]+[round(float(v),1) for p in list(q.exterior.coords)[:-1] for v in p])
# buildings drawn from their measured roof levels alone: [index in building.json, base, [roof height, outline], ...]
ring=lambda q:[round(float(v),1) for p in list(q.exterior.coords)[:-1] for v in p];mas=[];ols={}
for m in L('mass'):
    if m['i'] in(13,15,36,52,55,56,57,59,60,61,62,63):mas.append([m['i'],m['base']]+[[a,ring(wkt.loads(q).simplify(1.1))] for a,q in m['parts'] if wkt.loads(q).area>40])
    if m['i'] in(47,48,50,51):ols[m['i']]=[ring(wkt.loads(m['outline']))]+[[a,ring(wkt.loads(q).simplify(1.1))] for a,q in m['parts'] if wkt.loads(q).area>90]
parts=[('hi',hi),('lo',lo),('leaf',enc(leaf)),('far',enc(far))];H={'trees':trees,'steps':[[round(float(v),1) for v in s] for s in steps],'lamps':pts('street_lamp'),'benches':pts('bench'),'bikes':pts('bicycle_parking'),'nb':nb,'mas':mas,'ols':ols,'n':{}};o=0;raw=b''
for a,b in parts:H['n'][a]=[len(raw),b.size];raw+=b.tobytes()
print({a:len(v) for a,v in H.items()});h=json.dumps(H,separators=(',',':')).encode();h+=b' '*(-(len(h)+4)%4);d=gzip.compress(np.uint32(len(h)).tobytes()+h+raw,9);open(OUT+'/survey.bin','wb').write(d);print(len(d)//1024,'KB')
