# Makes public/drone-sim-media/boelter/ from Poly Haven scans (CC0). Needs numpy, pillow, opencv-python-headless.
# python3 assets-boelter.py <work folder for downloads>   Then trace the light: see light-battersea.py
import sys,os,json,subprocess,numpy as np,cv2
from PIL import Image
W=os.path.abspath(sys.argv[1]);O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/drone-sim-media/boelter');os.makedirs(W,exist_ok=True);os.makedirs(O,exist_ok=True)
def curl(u,f=None):
    r=subprocess.run(['curl','-sSf','-A','sim-assets',u]+(['-o',f] if f else []),capture_output=True,check=True);return r.stdout
def get(a,k,res,ext):
    f=f'{W}/{a}_{k}_{res}.{ext}'
    if not os.path.exists(f):
        d=json.loads(curl(f'https://api.polyhaven.com/files/{a}'));curl(d[k][res][ext]['url'],f)
    return f
# ypave: broom-finished slabs. yplas: painted plaster. ytar: asphalt. ygrit: brick faces, close up
for n,a in (('ypave','concrete_floor_02'),('yplas','painted_plaster_wall'),('ytar','asphalt_02')):
    for suf,k in (('','Diffuse'),('_n','nor_gl')):Image.open(get(a,k,'2k','jpg')).convert('RGB').resize((1024,1024),Image.LANCZOS).save(f'{O}/{n}{suf}.jpg',quality=82)
# sky: upper half only, stored as (light/6)^(1/2.2). The sun is lifted from its own height to 58 degrees, early afternoon in Los Angeles
h=cv2.imread(get('kloofendal_48d_partly_cloudy_puresky','hdri','4k','hdr'),-1)[...,::-1];H,X=h.shape[:2]
l=cv2.GaussianBlur(h[:H//2].mean(2),(0,0),12);y,x=np.unravel_index(l.argmax(),l.shape);e0=90-180*y/H;print('sun u',x/X,'el',e0)
e=90-(np.arange(H//2)+.5)*180/H;src=np.interp(e,[0,58,90],[0,e0,90]);yy=((90-src)*H/180-.5).astype('f4')
up=cv2.remap(h,np.tile(np.arange(X,dtype='f4'),(H//2,1)),np.tile(yy[:,None],(1,X)),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE);print('mean',up.mean((0,1)),'median',np.median(up,(0,1)));up=up*(.62/np.median(up))
Image.fromarray((np.clip(up/6,0,1)**(1/2.2)*255+.5).astype('u1')).save(f'{O}/ysky.jpg',quality=90)
Image.fromarray((np.clip(cv2.resize(up,(2048,512),interpolation=cv2.INTER_AREA)/6,0,1)**(1/2.2)*255+.5).astype('u1')).save(f'{O}/yskyLO.jpg',quality=88)
np.save(f'{W}/sky.npy',np.minimum(cv2.resize(np.minimum(up,6).astype('f4'),(256,64),interpolation=cv2.INTER_AREA),6));print('horizon',up[-60:].mean((0,1)))
