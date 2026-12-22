# Makes public/drone-sim-media/battersea/ from Poly Haven scans (CC0). Needs numpy, pillow, opencv-python-headless.
# python3 assets-battersea.py <work folder for downloads>   Then trace the light: see light-battersea.py
import sys,os,json,subprocess,numpy as np,cv2
from PIL import Image
W=os.path.abspath(sys.argv[1]);O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/drone-sim-media/battersea');os.makedirs(W,exist_ok=True);os.makedirs(O,exist_ok=True)
def curl(u,f=None):
    r=subprocess.run(['curl','-sSf','-A','sim-assets',u]+(['-o',f] if f else []),capture_output=True,check=True);return r.stdout
def get(a,k,res,ext):
    f=f'{W}/{a}_{k}_{res}.{ext}'
    if not os.path.exists(f):
        d=json.loads(curl(f'https://api.polyhaven.com/files/{a}'));curl(d[k][res][ext]['url'],f)
    return f
for n,a,big,nrm in (('bbrick','medieval_red_brick',1,1),('bpeel','concrete_wall_003',0,1),('bfloor','concrete_floor_damaged_01',0,1),('bdebris','concrete_debris',0,1),('brust','rusty_metal_05',0,1),('brust2','rust_coarse_01',0,0),('bgreen','green_metal_rust',0,0),('bmud','rocks_ground_05',0,1)):
    for suf,k in (('','Diffuse'),)+((('_n','nor_gl'),) if nrm else ()):
        im=Image.open(get(a,k,'2k','jpg')).convert('RGB');im.resize((1024,1024),Image.LANCZOS).save(f'{O}/{n}{suf}.jpg',quality=84)
        if big:im.save(f'{O}/{n}HI{suf}.jpg',quality=82)
# sky: upper half only, stored as (light/6)^(1/2.2). The sun sits at 60% across, about 17 degrees up
h=cv2.imread(get('evening_road_01_puresky','hdri','4k','hdr'),-1)[...,::-1];H,X=h.shape[:2];up=h[:H//2]
Image.fromarray((np.clip(up/6,0,1)**(1/2.2)*255+.5).astype('u1')).save(f'{O}/bsky.jpg',quality=90)
Image.fromarray((np.clip(cv2.resize(up,(2048,512),interpolation=cv2.INTER_AREA)/6,0,1)**(1/2.2)*255+.5).astype('u1')).save(f'{O}/bskyLO.jpg',quality=88)
np.save(f'{W}/sky.npy',cv2.resize(up,(256,64),interpolation=cv2.INTER_AREA).astype('f4'));print('mean',up.mean((0,1)),'horizon',up[-60:].mean((0,1)))
l=cv2.GaussianBlur(up.mean(2),(0,0),12);y,x=np.unravel_index(l.argmax(),l.shape);print('sun u',x/X,'el',90-180*y/H)
