"""Join the drone sim's source files into one page.
python3 tools/drone-sim/build.py            -> public/drone-sim.html (the site copy)
python3 tools/drone-sim/build.py out.html   -> the Claude artifact copy (three.js from cdnjs)"""
import os,sys
D=os.path.dirname(os.path.abspath(__file__))
rd=lambda f:open(os.path.join(D,f),encoding='utf-8').read()
s=rd('shell.html')+'<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>\n'
for f in ('physics','world','rich','real','jungle','redwood','bench','night','park','battersea','ship','boelter-data','boelter','campus','alcatraz','lux','taj','wonder','wall','machu','rio','chichen','petra','rome','ppm','mario','game'): s+=f'<script id="{f}">\n'+rd(f+'.js')+'</script>\n'
s+='</body></html>\n'
if len(sys.argv)>1:
    out=sys.argv[1]; s=s.replace('<script id="physics">','<script>window.SIM_ASSETS="jungle/"</script>\n<script id="physics">')   # its scans sit beside it as jungle/*
else:
    out=os.path.join(D,'..','..','public','drone-sim.html')
    def r(a,b):
        global s
        assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
    r('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js','/drone-sim-media/three-r128.min.js')
    i=s.index('<meta name="claude:search"');j=s.index('\n',i);s=s[:i]+s[j+1:]
    r('<title>FPV drone sim</title>','<title>FPV drone sim · Jared Mellinger</title>\n<meta name="robots" content="noindex">\n<meta name="description" content="Race an FPV drone through the ruins of Battersea Power Station, UCLA\'s Boelter Hall courtyard, a cargo ship cut open on a shipbreaking beach, Alcatraz, the seven wonders of the world, a jungle temple or a foggy redwood forest, or a tinywhoop through a neon night carnival, in your browser, with real motor data, drag and propwash.">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="Drone sim">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">')
    r('<h1>FPV drone sim</h1></header>','<h1>FPV drone sim</h1><a href="/drones" style="color:#a8300a;font-size:15px;display:inline-block;padding:8px 0">Back to the drones</a></header>')
open(out,'w',encoding='utf-8').write(s)
