"""Headless check of the game: python3 tools/kart/check.py  (needs: pip install playwright pillow, plus Chromium)
Prints lap times, time off track and how far the tail slides, and saves menu.jpg and drive.jpg next to where you run it."""
import os
from playwright.sync_api import sync_playwright
D=os.path.dirname(os.path.abspath(__file__));LIB=os.path.join(D,'..','..','public','kart-media','three-0.160.0.min.js')
SLIDE="""br=>{const K=__k,k=K.k;K.place(k,40);const X=k.x,Z=k.z;k.vx=-Math.sin(k.yaw)*8;k.vz=-Math.cos(k.yaw)*8;let pk=0;
for(let i=0;i<120;i++){const t=i/120-.4,fx=-Math.sin(k.yaw),fz=-Math.cos(k.yaw);pk=Math.max(pk,Math.abs(Math.atan2(-k.vx*fz+k.vz*fx,k.vx*fx+k.vz*fz))*57.3);
K.step(k,{steer:.5,gas:t<0?.4:0,brake:t>0?br:0},1/120);k.x=X;k.z=Z;k.i=40}return +pk.toFixed(0)}"""
LAPS="""()=>{const K=__k,k=K.k;K.setKart(1);K.place(k,-6);let t=0,l=[],a=0,off=0;while(l.length<3&&t<150){K.step(k,K.pilot(k),1/120);t+=1/120;off+=k.off?1/120:0;
if(k.prog>=K.N*(l.length+1)){l.push(+(t-a).toFixed(2));a=t}}return{laps:l,off}}"""
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
    q=b.new_context(viewport={'width':844,'height':390},has_touch=True,is_mobile=True).new_page()
    q.on('pageerror',lambda e:print('PAGE ERROR',e))
    q.route('**/three.min.js',lambda r:r.fulfill(path=LIB,content_type='text/javascript'));q.route('**fonts.g**',lambda r:r.abort())
    q.goto('file://'+os.path.join(D,'index.html'));q.wait_for_function("window.__k&&!document.getElementById('go').disabled",timeout=60000)
    q.evaluate("__k.man(true);__k.useTrack(2)")
    print('dirt track, built-in driver:',q.evaluate(LAPS))
    for br in (.5,.74,.76,1):print(f'brake {br:.0%} in a corner at 18 mph: tail slides',q.evaluate(SLIDE,br),'degrees')
    q.screenshot(path='menu.jpg',type='jpeg',timeout=90000)
    q.evaluate("(()=>{const K=__k;K.start();K.setCtl(()=>K.pilot(K.k));for(let i=0;i<1100;i++){K.tick(1/120);if(i%2)K.pose(1/60,1)}K.pose(.016,1);K.draw();K.hud(true)})()")
    q.screenshot(path='drive.jpg',type='jpeg',timeout=90000)
