# Makes public/drone-sim-media/ship/ from Poly Haven scans (CC0). Needs numpy, pillow, opencv-python-headless.
# python3 assets-ship.py <work folder for downloads>   Then trace the light: see light-ship.py
import sys,os,json,subprocess,numpy as np,cv2
from PIL import Image
W=os.path.abspath(sys.argv[1]);O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/drone-sim-media/ship');os.makedirs(W,exist_ok=True);os.makedirs(O,exist_ok=True)
def curl(u,f=None):
    r=subprocess.run(['curl','-sSf','-A','sim-assets',u]+(['-o',f] if f else []),capture_output=True,check=True);return r.stdout
def get(a,k,res,ext):
    f=f'{W}/{a}_{k}_{res}.{ext}'
    if not os.path.exists(f):
        d=json.loads(curl(f'https://api.polyhaven.com/files/{a}'));curl(d[k][res][ext]['url'],f)
    return f
# xhull: flaking paint over rust. xmud: churned mud. xsand: smooth wet beach
for n,a,big in (('xhull','rusty_metal_04',1),('xmud','brown_mud_03',1),('xsand','damp_beach_sand',0)):
    for suf,k in (('','Diffuse'),('_n','nor_gl')):
        im=Image.open(get(a,k,'2k','jpg')).convert('RGB');im.resize((1024,1024),Image.LANCZOS).save(f'{O}/{n}{suf}.jpg',quality=84)
        if big:im.save(f'{O}/{n}HI{suf}.jpg',quality=80)
# sky: upper half only, stored as (light/6)^(1/2.2). The sun's glow is lifted from 8 to 14 degrees so shadows are not endless
h=cv2.imread(get('kloppenheim_06_puresky','hdri','4k','hdr'),-1)[...,::-1];H,X=h.shape[:2];e=90-(np.arange(H//2)+.5)*180/H;src=np.interp(e,[0,14.3,45,90],[0,8.3,41,90]);y=((90-src)*H/180-.5).astype('f4')
up=cv2.remap(h,np.tile(np.arange(X,dtype='f4'),(H//2,1)),np.tile(y[:,None],(1,X)),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)*1.35
Image.fromarray((np.clip(up/6,0,1)**(1/2.2)*255+.5).astype('u1')).save(f'{O}/xsky.jpg',quality=90)
Image.fromarray((np.clip(cv2.resize(up,(2048,512),interpolation=cv2.INTER_AREA)/6,0,1)**(1/2.2)*255+.5).astype('u1')).save(f'{O}/xskyLO.jpg',quality=88)
np.save(f'{W}/sky.npy',cv2.resize(up,(256,64),interpolation=cv2.INTER_AREA).astype('f4'));print('mean',up.mean((0,1)),'horizon',up[-60:].mean((0,1)))
l=cv2.GaussianBlur(up.mean(2),(0,0),12);y,x=np.unravel_index(l.argmax(),l.shape);print('sun u',x/X,'el',90-180*y/H)
