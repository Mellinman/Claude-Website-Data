// Detailed surfaces and foliage for the newer maps. Patterns come from one small noise texture, so phones can keep up.
const RICH = (() => {
  const T = THREE, { rnd, rr } = WORLD.H, lin = c => new T.Color(c).convertSRGBToLinear(), time = { value: 0 };
  let nt; function noiseTex() {
    if (nt) return nt; const N = 256, d = new Uint8Array(N * N * 4), hs = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); }, sm = t => t * t * (3 - 2 * t);
    for (let ch = 0; ch < 4; ch++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0, a = .5, n = 0; for (let o = 0, P = 8; o < 5; o++, P *= 2) { const u = x / N * P, w = y / N * P, X = Math.floor(u), Y = Math.floor(w), f = sm(u - X), g = sm(w - Y), k = (i, j) => hs((X + i) % P, (Y + j) % P, ch * 9 + o); v += a * ((k(0, 0) * (1 - f) + k(1, 0) * f) * (1 - g) + (k(0, 1) * (1 - f) + k(1, 1) * f) * g); n += a; a *= .5; } d[(y * N + x) * 4 + ch] = v / n * 255; }
    nt = new T.DataTexture(d, N, N, T.RGBAFormat); nt.wrapS = nt.wrapT = T.RepeatWrapping; nt.magFilter = T.LinearFilter; nt.minFilter = T.LinearMipmapLinearFilter; nt.generateMipmaps = true; nt.anisotropy = 4; nt.needsUpdate = true; return nt;
  }
  const GL = `varying vec3 vWP;uniform sampler2D nt;uniform vec3 c2;uniform float sc,am,bs;vec3 gA;float H,WET,MET;
vec2 pj(vec3 p){return gA.x>.6?p.zy:gA.y>.6?p.xz:p.xy;}
float fb(vec3 p){return texture2D(nt,pj(p)*.125).r;}float fc(vec3 p){return texture2D(nt,pj(p)*.125).g;}
float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec3 surf(vec3 p,vec3 n,vec3 c){H=0.;WET=0.;MET=0.;gA=abs(n);vec2 uv=pj(p);
#if KD==0
 float f=fb(p*sc);c*=.5+.6*f+.35*fc(p*sc*.2);H=f*.1;
#elif KD==4
 vec2 w=uv*sc;w.x+=.5*mod(floor(w.y),2.);vec2 g=abs(fract(w)-.5);float l=smoothstep(.43,.5,max(g.x,g.y));float a=fb(p*2.),b=fc(p*.45);c*=.5+.45*h1(vec3(floor(w),1.))+.45*a;c*=1.-.6*l;
 float mo=smoothstep(.45,.6,b+n.y*.22+.16*(a-.5)+.1*l);mo=max(mo,smoothstep(.62,.75,fb(vec3(p.x*1.6,p.y*.18,p.z*1.6)))*.7);c=mix(c,c2*(.45+1.1*fb(p*7.)),mo*am);c*=mix(.62,1.,smoothstep(0.,3.,p.y));H=-l*.09+a*.12+mo*fb(p*7.)*.08;
#elif KD==7
 float a=fb(p*sc),b=fb(p*sc*6.),d=fc(p*.11);c=mix(c,c2,smoothstep(.4,.62,d))*(.45+.5*a+.6*b);H=b*.14;WET=smoothstep(.5,.4,d)*.25;
#elif KD==10
 float a=fb(vec3(p.x*3.4,p.y*.45,p.z*3.4)),b=fc(p*.5);c*=.35+1.05*a;c=mix(c,c2*(.4+1.2*fb(p*6.)),smoothstep(.5,.62,b+.12*smoothstep(9.,0.,p.y))*am);H=a*.22;
#elif KD==9
 vec3 w=gA.x>.6?vec3(p.x,p.y*.09,p.z):gA.z>.6&&am<.5?vec3(p.x,p.y*.09,p.z):vec3(p.x*.09,p.y,p.z);float g=fb(w*sc*4.),a=fb(w*sc*22.);float r=.5+.5*sin(g*26.);c=mix(c,c2,r*.45+a*.3)*(.62+.6*a);c*=.8+.35*fc(p*sc*.4);H=a*.1;WET=.03;
#elif KD==2
 float a=fb(p*sc),b=fc(p*sc*.25),d=fb(p*sc*7.);c*=.5+.35*a+.25*b+.3*d;c*=1.-.22*smoothstep(.55,.8,fc(p*sc*.6+3.));H=d*.05;WET=.05*b;
#elif KD==11
 float a=fb(p*sc*vec3(1.,14.,1.)),b=fc(p*sc*2.);c*=.72+.35*a;c*=.93+.12*smoothstep(.3,.7,b);H=a*.015;MET=am;WET=.12;
#endif
 return c;}
vec3 bmp(vec3 p,vec3 n,float h){float fd=1./(1.+45.*(length(dFdx(p))+length(dFdy(p))));vec3 x=dFdx(p),y=dFdy(p),a=cross(y,n),b=cross(n,x);float d=dot(x,a);vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b);return normalize(abs(d)*n-g*fd);}
`;
  function mat(o) {
    const m = new T.MeshPhongMaterial({ color: lin(o.c || '#fff'), vertexColors: o.vc !== false, specular: new T.Color(.05, .05, .045), shininess: 18, side: o.ds ? T.DoubleSide : T.FrontSide });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { nt: { value: noiseTex() }, c2: { value: lin(o.c2 || '#4c6b28') }, sc: { value: o.s ?? .5 }, bs: { value: o.b ?? 1 }, am: { value: o.a ?? 1 } });
      s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = '#define KD ' + (o.k || 0) + '\n' + GL + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nvec3 gN=normalize(cross(dFdx(vWP),dFdy(vWP)));diffuseColor.rgb=surf(vWP,gN,diffuseColor.rgb);').replace('#include <specularmap_fragment>', '#include <specularmap_fragment>\nspecularStrength=.35+WET*9.;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bmp(-vViewPosition,normal,H*bs);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{vec3 V=normalize(vViewPosition),Rf=reflect(-V,normal);float ry=dot(Rf,(viewMatrix*vec4(0.,1.,0.,0.)).xyz),fr=pow(1.-max(dot(V,normal),0.),4.);totalEmissiveRadiance+=MET*(diffuseColor.rgb*.75+.25*fr)*(mix(vec3(.07,.06,.05),vec3(.42,.44,.46),smoothstep(-.25,.7,ry))+vec3(.95,.9,.8)*smoothstep(.86,.95,ry));}');
    };
    m.customProgramCacheKey = () => 'rich' + (o.k || 0); m.extensions = { derivatives: true }; return m;
  }
  const glow = c => new T.MeshBasicMaterial({ color: lin(c), vertexColors: false });

  // Leaves, grouped in tiles so the ones behind you are skipped
  function leafGeo(fold) {
    const g = new T.BufferGeometry(), p = [], ix = [], n = fold ? 4 : 3, w = t => Math.sin(t * 2.95 + .18) * .15, y = t => t * .95 - t * t * .85;
    for (let i = 0; i <= n; i++) { const t = i / n; p.push(-w(t), y(t), t); if (fold) p.push(0, y(t) - .045 * Math.sin(t * 3.1), t); p.push(w(t), y(t), t); }
    const k = fold ? 3 : 2; for (let i = 0; i < n; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j; ix.push(a, a + k, a + 1, a + 1, a + k, a + k + 1); }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  class Leaves {
    constructor(w, lite) { this.w = w; this.lite = lite; this.t = new Map(); this.o = new T.Object3D(); this.o.rotation.order = 'YXZ'; }
    add(x, y, z, sx, sy, sz, ry, rx, rz, col, low) { const o = this.o; o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); o.updateMatrix(); const S = low ? 26 : 44, k = (low ? 'l' : 'h') + Math.floor(x / S) + ',' + Math.floor(z / S); if (!this.t.has(k)) this.t.set(k, { m: [], c: [], low, a: [1e9, 1e9, 1e9], b: [-1e9, -1e9, -1e9] }); const q = this.t.get(k), r = Math.max(sx, sy, sz); q.m.push(o.matrix.clone()); q.c.push(col); [x, y, z].forEach((v, i) => { q.a[i] = Math.min(q.a[i], v - r); q.b[i] = Math.max(q.b[i], v + r); }); }
    done() {
      const base = leafGeo(!this.lite), C = new T.Color(), m = new T.MeshLambertMaterial({ side: T.DoubleSide });
      m.onBeforeCompile = s => { s.uniforms.tm = time; s.vertexShader = 'uniform float tm;varying float vT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=position.z;float ph=instanceMatrix[3].x*.35+instanceMatrix[3].z*.21;transformed.y+=(sin(tm*1.5+ph)*.05+sin(tm*3.7+ph*3.)*.018)*position.z;transformed.x+=sin(tm*1.1+ph*1.7)*.045*position.z;'); s.fragmentShader = 'varying float vT;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.62+.55*vT;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.13,.17,.05);'); };
      for (const q of this.t.values()) {
        const g = new T.BufferGeometry(); g.index = base.index; g.attributes = base.attributes; const a = new T.Vector3(...q.a), b = new T.Vector3(...q.b); g.boundingSphere = new T.Sphere(a.clone().add(b).multiplyScalar(.5), a.distanceTo(b) / 2);
        const I = new T.InstancedMesh(g, m, q.m.length); q.m.forEach((x, i) => { I.setMatrixAt(i, x); I.setColorAt(i, C.set(q.c[i]).convertSRGBToLinear()); }); I.castShadow = !q.low; I.receiveShadow = true; I.userData = { low: q.low, s: g.boundingSphere }; this.w.scene.add(I); (this.w.tiles = this.w.tiles || []).push(I);
      }
    }
  }
  let ht; const haloTex = () => { if (ht) return ht; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.25, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return ht = new T.CanvasTexture(c); };
  function halo(w, x, y, z, s, c, o, add = true) { const e = new T.Sprite(new T.SpriteMaterial({ map: haloTex(), color: lin(c), opacity: o, transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, fog: false })); e.position.set(x, y, z); e.scale.set(s, s, 1); w.scene.add(e); return e; }
  function shaft(w, a, b, r0, r1, c, o) {
    const A = new T.Vector3(...a), D = new T.Vector3(...b), d = D.clone().sub(A), l = d.length(), g = new T.CylinderGeometry(r1, r0, l, 24, 1, true);
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: lin(c) }, o: { value: o } }, vertexShader: 'varying vec2 u;varying vec3 n,v;void main(){u=uv;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 u;varying vec3 n,v;uniform vec3 c;uniform float o;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),2.2)*smoothstep(1.,9.,length(v));gl_FragColor=vec4(c,o*e*(1.-u.y)*smoothstep(0.,.06,u.y));}' });
    const e = new T.Mesh(g, m); e.position.copy(A.lerp(D, .5)); e.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); w.scene.add(e);
  }
  function water(w, geo, fall, x, y, z, ry, fogC, dens) {
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { nt: { value: noiseTex() }, tm: time, fc: { value: lin(fogC) }, fd: { value: dens } }, vertexShader: 'varying vec2 u;varying vec3 w,e;void main(){u=uv;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;vec4 p=viewMatrix*q;e=p.xyz;gl_Position=projectionMatrix*p;}',
      fragmentShader: (fall ? `varying vec2 u;varying vec3 w,e;uniform sampler2D nt;uniform float tm,fd;uniform vec3 fc;void main(){float x=(w.x+w.z)*.16;float a=texture2D(nt,vec2(x,w.y*.022+tm*.42)).r,b=texture2D(nt,vec2(x*2.7,w.y*.05+tm*.75)).g;float k=smoothstep(.3,.72,a*.6+b*.5);vec3 c=mix(vec3(.2,.42,.42),vec3(.95,1.,.98),k);float al=(.38+.6*k)*smoothstep(0.,.06,u.x)*smoothstep(1.,.94,u.x);`
        : `varying vec2 u;varying vec3 w,e;uniform sampler2D nt;uniform float tm,fd;uniform vec3 fc;void main(){vec2 p=w.xz*.05;float a=texture2D(nt,p+tm*.012).r,b=texture2D(nt,p*2.3-tm*.017).g;vec3 n=normalize(vec3(dFdx(a+b)*6.,1.,dFdy(a+b)*6.));vec3 v=normalize(w-cameraPosition);float f=pow(1.-abs(v.y),3.);vec3 c=mix(vec3(.02,.13,.11),vec3(.42,.6,.45),clamp(f+(a+b-1.)*.35,0.,1.));c+=smoothstep(.5,.85,a*b*2.)*.16;float al=.86;`)
        + 'float fo=1.-exp(-fd*fd*dot(e,e));c=mix(c,fc,fo);gl_FragColor=vec4(c,al);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' });
    m.extensions = { derivatives: true }; const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.rotation.y = ry; w.scene.add(q); return q;
  }
  return { noiseTex, mat, glow, lin, Leaves, halo, shaft, water, time };
})();
