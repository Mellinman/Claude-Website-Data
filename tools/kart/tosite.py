"""Turn tools/kart/index.html (the source, same as the Claude artifact) into public/kart.html.
Run from anywhere: python3 tools/kart/tosite.py"""
import os
D=os.path.dirname(os.path.abspath(__file__))
S=os.path.join(D,'..','..','public','')
s=open(os.path.join(D,'index.html')).read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
r('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js','/kart-media/three-0.160.0.min.js')
r('<title>Kart time trial</title>','<title>Kart time trial · Jared Mellinger</title>\n<meta name="robots" content="noindex">\n<meta name="description" content="Drive my electric go-kart on my dirt track, up Bolinas-Fairfax Road at night, or on a kart circuit.">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="Kart">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n<link rel="apple-touch-icon" href="/kart-media/icon.png">')
i=s.index('<meta name="claude:search"');j=s.index('\n',i);s=s[:i]+s[j+1:]
r("store.get('track',1)","store.get('track',2)")
r('<div id="again">','<a class="tog" href="/gokart">Back to the go-kart</a>\n    <div id="again">')
r('.tog{background:#ececec}','.tog{background:#ececec}a.tog{color:inherit;text-decoration:none;display:inline-flex;align-items:center}')
open(S+'kart.html','w').write(s)
