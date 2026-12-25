#!/usr/bin/env python3
# Scans for the seven wonders, in two sizes: <name>_d/_n.jpg (1024, phones) and <name>_d2/_n2.jpg (2048, computers).
# _n holds the surface slope in red and green and the scan's HEIGHT in blue, which the shader uses to give stone real depth.
# All CC0 from Poly Haven. Run: python3 tools/drone-sim/assets-relief.py [names...]
import json,urllib.request,io,sys,os
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import numpy as np
Image.MAX_IMAGE_PIXELS=None
M=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/drone-sim-media/')
def raw(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'sim-assets'}),timeout=180).read()
W=dict(rock='rock_face_03',cliff='cliff_side',brick='castle_brick_07',rubble='rustic_stone_wall_02',block='white_sandstone_blocks_02',trav='large_sandstone_blocks_01',rbrick='castle_brick_02_red',sandst='sandstone_cracks',forest='forest_ground_04',grass='sparse_grass',dirt='dry_ground_rocks',sand='sand_01',
 roof='clay_roof_tiles_02',plaster='worn_plaster_wall',thatch='reed_roof_04',cobble='cobblestone_large_01')
TJ=dict(marble='marble_01',rwall='red_sandstone_wall',rpave='red_sandstone_pavement',grass='leafy_grass')
ONE=('forest','grass','dirt','sand','roof','plaster','thatch','cobble')   # only used at 1024
jobs=[('wonders/'+n,a) for n,a in W.items()]+[('taj/'+n,a) for n,a in TJ.items()]
def one(j):
    n,a=j; f=json.loads(raw('https://api.polyhaven.com/files/'+a)); im=lambda k,m: Image.open(io.BytesIO(raw(f[k]['2k']['jpg']['url']))).convert(m)
    d,nn,h=im('Diffuse','RGB'),im('nor_gl','RGB'),np.asarray(im('Displacement','L'),float)
    lo,hi=np.percentile(h,1),np.percentile(h,99); h=Image.fromarray(np.clip((h-lo)/max(1,hi-lo)*255,0,255).astype('uint8'))
    r,g,_=nn.split(); p=Image.merge('RGB',(r,g,h)); o=[]
    for s,t,q in ((1024,'',80),(2048,'2',76)):
        if t and n.split('/')[1] in ONE: continue
        for k,i in (('d',d),('n',p)):
            fn=f'{M}{n}_{k}{t}.jpg'; i.resize((s,s),Image.LANCZOS).save(fn,quality=q,subsampling=0 if k=='n' else 2,optimize=True); o.append(os.path.getsize(fn)//1024)
    return n,a,o
sel=sys.argv[1:]
with ThreadPoolExecutor(4) as ex:
    for r in ex.map(one,[j for j in jobs if not sel or j[0] in sel]): print(*r,flush=True)
