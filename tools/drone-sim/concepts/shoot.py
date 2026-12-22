import sys,time,base64,numpy as np,cv2
from playwright.sync_api import sync_playwright
W,H=int(sys.argv[1]),int(sys.argv[2]);SS=2 if W>1000 else 1
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'])
    for n in sys.argv[3:]:
        g=b.new_page();g.set_default_timeout(280000);g.on('pageerror',lambda e:print('ERR',n,str(e)[:300]));g.on('console',lambda m:m.type=='error' and print(n,' | '.join(x for x in m.text.split(chr(10)) if 'ERROR' in x)[:300] or m.text[:200]))
        t=time.time();g.goto('file:///home/claude/maps/page.html');u=g.evaluate(f"(()=>{{R.setSize({W*SS},{H*SS},false);render('{n}');return R.domElement.toDataURL('image/png')}})()");g.close()
        im=cv2.imdecode(np.frombuffer(base64.b64decode(u.split(',')[1]),np.uint8),1);im=cv2.resize(im,(W,H),interpolation=cv2.INTER_AREA).astype(np.float32)/255
        s=cv2.resize(im,(W//4,H//4),interpolation=cv2.INTER_AREA);l=s.max(2,keepdims=True);br=s*np.clip((l-.72)/.28,0,1)
        bl=sum(cv2.GaussianBlur(br,(0,0),k*W/1600)*w for k,w in((2.5,.35),(8,.3),(26,.3)));im=1-(1-np.clip(im,0,1))*(1-np.clip(cv2.resize(bl,(W,H),interpolation=cv2.INTER_CUBIC),0,1))
        y,x=np.mgrid[-1:1:H*1j,-1:1:W*1j];im*=(1-.26*np.clip((x*x+y*y)/2,0,1)**1.3)[...,None]
        im=np.clip(im+(im-im.mean(2,keepdims=True))*.1,0,1);cv2.imwrite(n+'.jpg',(im*255).astype(np.uint8),[1,92]);print(n,round(time.time()-t,1),flush=True)
