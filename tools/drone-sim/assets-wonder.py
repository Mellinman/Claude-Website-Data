#!/usr/bin/env python3
# Makes public/drone-sim-media/wonders/ for the wonder maps: CC0 scans and skies from Poly Haven,
# heights from the AWS terrain tiles. Run from the repo: python3 tools/drone-sim/assets-wonder.py <work dir>
import json,urllib.request,io,math,sys,os
from PIL import Image
import numpy as np
Image.MAX_IMAGE_PIXELS=None
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/drone-sim-media/wonders/')
WORK=sys.argv[1]; os.makedirs(WORK,exist_ok=True); os.makedirs(OUT,exist_ok=True)
def raw(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'jm-sim'}),timeout=120).read()
for a,n in [('rock_face_03','rock'),('cliff_side','cliff'),('castle_brick_07','brick'),('rustic_stone_wall_02','rubble'),('white_sandstone_blocks_02','block'),('large_sandstone_blocks_01','trav'),('castle_brick_02_red','rbrick'),('sandstone_cracks','sandst'),('forest_ground_04','forest'),('sparse_grass','grass'),('dry_ground_rocks','dirt'),('sand_01','sand')]:
    f=json.loads(raw('https://api.polyhaven.com/files/'+a))
    for k,s in (('Diffuse','d'),('nor_gl','n')):
        Image.open(io.BytesIO(raw(f[k]['1k']['jpg']['url']))).convert('RGB').save(OUT+f'{n}_{s}.jpg',quality=82)
    print(n,flush=True)
for a,n in [('qwantani_late_afternoon_puresky','sky_wall'),('kloofendal_misty_morning_puresky','sky_machu'),('qwantani_afternoon_puresky','sky_rio'),('kloofendal_48d_partly_cloudy_puresky','sky_maya'),('qwantani_mid_morning_puresky','sky_petra')]:
    f=json.loads(raw('https://api.polyhaven.com/files/'+a))
    im=Image.open(io.BytesIO(raw(f['tonemapped']['url']))).convert('RGB').resize((4096,2048))
    im.save(OUT+n+'.jpg',quality=86)
    a2=np.asarray(im.resize((1024,512)).convert('L'),float)[:256]
    from PIL import ImageFilter
    b=np.asarray(Image.fromarray(a2.astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)),float)
    y,x=np.unravel_index(b.argmax(),b.shape)
    print(n,'u=%.4f el=%.1f'%(x/1024,90-y/512*180),flush=True)

# ---- terrain ----
cache={}
def tile(z,x,y):
    if (z,x,y) not in cache:
        a=np.asarray(Image.open(io.BytesIO(raw(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'))).convert('RGB'),np.float64)
        cache[z,x,y]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
    return cache[z,x,y]
def grid(lat0,lon0,size,n,z):
    h=np.zeros((n,n))
    for j in range(n):
        for i in range(n):
            x=-size/2+size*i/(n-1); zz=-size/2+size*j/(n-1)   # x east, z south
            lat=lat0-zz/111320; lon=lon0+x/(111320*math.cos(math.radians(lat0)))
            px=(lon+180)/360*2**z*256-.5; py=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*2**z*256-.5
            ix,iy=int(px),int(py); fx,fy=px-ix,py-iy
            s=lambda a,b: tile(z,a//256,b//256)[b%256,a%256]
            h[j,i]=(s(ix,iy)*(1-fx)+s(ix+1,iy)*fx)*(1-fy)+(s(ix,iy+1)*(1-fx)+s(ix+1,iy+1)*fx)*fy
    return h
def save(n,h):
    v=np.clip((h+1000)*10,0,65535).astype(np.uint32)
    Image.fromarray(np.dstack([v>>8,v&255,v*0]).astype(np.uint8)).save(OUT+n+'.png')
    print(n,h.min(),h.max(),h[h.shape[0]//2,h.shape[1]//2],flush=True)
    np.save(os.path.join(WORK,n+'.npy'),h)
for n,lat,lon,near,far in [('wall',40.4355,116.5640,2400,12000),('machu',-13.1640,-72.5452,2400,12000),('rio',-22.9519,-43.2105,2400,16000)]:
    save(n+'_near',grid(lat,lon,near,513,14))
    save(n+'_far',grid(lat,lon,far,257,12))
