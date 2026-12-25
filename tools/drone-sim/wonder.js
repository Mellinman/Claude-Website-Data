// Shared scenery kit for the wonder maps (great wall, Machu Picchu, Rio, Chichén Itzá, Petra, Colosseum).
// +x east, +z south, y up in metres. Scans (CC0, Poly Haven) and heights (AWS terrain tiles) are in drone-sim-media/wonders/.
const WK = (() => {
  const T = THREE, DIR = window.SIM_ASSETS ? 'wonders/' : '/drone-sim-media/wonders/', got = {}, PI = Math.PI;
  const img = f => got[f] ? Promise.resolve() : new Promise((ok, no) => { const i = new Image(); i.onload = () => { got[f] = i; ok(); }; i.onerror = () => no(new Error(f)); i.src = DIR + f; });
  // load(['rock','grass+'], 'sky_wall', ['wall_near'], lite) -> scans, one sky, height maps. + marks scans that computers get at 2048
  const big = {};
  const load = (scans, sky, hmaps = [], lite) => { const hi = LUX.hiRes(lite); return Promise.all([LUX.load(), ...scans.flatMap(q => { const n = q.replace('+', ''), t = hi && q !== n ? '2' : ''; big[n] = t; return [img(n + '_d' + t + '.jpg'), img(n + '_n' + t + '.jpg')]; }), img(sky + '.jpg'), ...hmaps.map(n => img(n + '.png'))]); };
  const hex = h => new T.Color(h).convertSRGBToLinear();
  let seed = 7; const rn = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rn() * (b - a);
  const NOISE = `
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;
  // value noise in JS, for shaping ground
  const h2 = (x, y) => { let n = (x | 0) * 374761393 + (y | 0) * 668265263; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = h2(i, j), b = h2(i + 1, j), c = h2(i, j + 1), d = h2(i + 1, j + 1); return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g; };
  const fbm = (x, y, n = 4) => { let a = .5, s = 0; for (let i = 0; i < n; i++) { s += a * vn(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 17.1; a *= .5; } return s; };
  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // ---------- materials ----------
  const fix = LUX.fix, cache = {};
  const tex = (f, srgb) => { if (cache[f]) return cache[f]; const t = new T.Texture(got[f]); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 16; if (srgb) t.encoding = T.sRGBEncoding; t.needsUpdate = true; return cache[f] = t; };
  const dif = n => tex(n + '_d' + (big[n] || '') + '.jpg', true), rel = n => tex(n + '_n' + (big[n] || '') + '.jpg');
  // a scan laid on in world metres. luma drops the scan's own colour, flat its contrast, bands adds rock layers.
  // even: dressed stone, for scans whose height would only make it look dirty
  // deep: how far the joints sink in, metres (the blue channel of _n is height). moss: [amount, colour], grows on ledges, in joints and where it is damp
  function stone({ scan, tint = '#ffffff', scale = .3, luma = 0, gain = 1, flat = 0, rough = .9, bump = .8, vary = .15, env = 1, bands, deep = .06, moss, stain = .6, side = T.FrontSide, imgs, even }) {
    const m = new T.MeshStandardMaterial({ roughness: rough, envMapIntensity: env, side }), F = v => v.toFixed(4), M = moss || [0, '#4a5a24'];
    const Un = { tA: { value: imgs ? imgs[0] : dif(scan) }, tB: { value: imgs ? imgs[1] : rel(scan) }, tint: { value: hex(tint) }, bandA: { value: hex(bands ? bands[0] : '#ffffff') }, bandB: { value: hex(bands ? bands[1] : '#ffffff') }, mossC: { value: hex(M[1]) } };
    m.onBeforeCompile = s => { fix(s); Object.assign(s.uniforms, Un);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 wmap;varying vec3 vW,vN,vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vN=normal;vM=wmap;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vN,vM;uniform sampler2D tA,tB,nt;uniform vec3 tint,bandA,bandB,mossC;vec3 gW,gSN;float gH;')
        .replace('#include <map_fragment>', `
        gW=normalize(vN);if(!gl_FrontFacing)gW=-gW;vec3 an=abs(gW),V=normalize(cameraPosition-vW),a,nm;float dist=distance(vW,cameraPosition),nearK=smoothstep(16.,4.,dist);vec2 q;
        if(vM.z<.5){
          bool up=an.y>.7;q=vM.xy;vec3 g0=normalize(vN),tu=up?vec3(1,0,0):normalize(vec3(-g0.z,0.,g0.x)),tv=up?vec3(0,0,1):vec3(0,1,0);vec2 uv=q*${F(scale)},dx=dFdx(uv),dy=dFdy(uv);
          ${deep ? `float pk=smoothstep(30.,10.,dist),vz=max(dot(V,gW),.18);if(pk>0.&&dot(V,gW)>.03){vec2 st=vec2(dot(V,tu),dot(V,tv))/vz*${F(deep * scale)}*pk/12.;float h=1.,b=textureGrad(tB,uv,dx,dy).b,pb=b;for(int i=0;i<12;i++){if(b>=h)break;h-=1./12.;uv-=st;pb=b;b=textureGrad(tB,uv,dx,dy).b;}float o=max(b-h,0.),e=max(h+1./12.-pb,0.);uv+=st*o/max(o+e,.001);}` : ''}
          a=textureGrad(tA,uv,dx,dy).rgb;vec3 b=textureGrad(tB,uv,dx,dy).rgb;gH=b.b;vec2 d=(b.xy*2.-1.)*${F(bump * 1.25)};
          ${even ? '' : 'if(nearK>0.)'}{${even ? 'nearK=0.;' : ''}vec2 u2=uv*4.3+.17;vec3 f=texture2D(tB,u2).rgb;a*=mix(1.,.55+.9*f.b,nearK*.5);d+=(f.xy*2.-1.)*nearK*.5;}
          gSN=tu*d.x+tv*d.y;
        }else{
          vec3 w=pow(an,vec3(6.));w/=w.x+w.y+w.z;vec3 p=vW*${F(scale)};a=vec3(0.);gSN=vec3(0.);gH=0.;q=an.y>.6?vW.xz:an.x>an.z?vW.zy:vW.xy;
          if(w.x>.02){a+=texture2D(tA,p.zy).rgb*w.x;vec3 b=texture2D(tB,p.zy).rgb;gH+=b.b*w.x;gSN+=vec3(0.,b.y*2.-1.,b.x*2.-1.)*w.x;}
          if(w.y>.02){a+=texture2D(tA,p.xz).rgb*w.y;vec3 b=texture2D(tB,p.xz).rgb;gH+=b.b*w.y;gSN+=vec3(b.x*2.-1.,0.,b.y*2.-1.)*w.y;}
          if(w.z>.02){a+=texture2D(tA,p.xy).rgb*w.z;vec3 b=texture2D(tB,p.xy).rgb;gH+=b.b*w.z;gSN+=vec3(b.x*2.-1.,b.y*2.-1.,0.)*w.z;}
          gSN*=${F(bump * 1.25)};if(nearK>0.){vec3 f=texture2D(tB,q*${F(scale * 4.7)}).rgb;a*=mix(1.,.5+1.*f.b,nearK*.6);}
        }
        ${even ? 'gH=.6;' : ''}a=pow(a,vec3(2.2));a=mix(a,vec3(dot(a,vec3(.3,.6,.1))),${F(luma)});a=mix(a,vec3(.25),${F(flat)})*${F(gain)};
        float n1=texture2D(nt,q*.017).r,n2=texture2D(nt,q*.071+.37).g,n3=texture2D(nt,q*.41).r,big=n1*.65+n2*.35;
        diffuseColor.rgb=tint*a*(1.+(big-.5)*${F(vary * 3.2)}+(n3-.5)*${F(vary * 1.4)});
        ${bands ? `float ly=vW.y*.16+(texture2D(nt,vW.xz*.0045).r-.5)*7.+(n2-.5)*2.2+(n3-.5)*.35;
        float b1=smoothstep(.40,.62,texture2D(nt,vec2(ly*.031,.31)).r),b2=smoothstep(.52,.70,texture2D(nt,vec2(ly*.083,.72)).g),b3=texture2D(nt,vec2(ly*.29,.11)).r;
        diffuseColor.rgb*=mix(mix(vec3(1.),bandA,b1),bandB,b2*.7)*(.82+.36*b3);` : ''}
        diffuseColor.rgb*=mix(.5,1.08,smoothstep(0.,.55,gH));
        float side=1.-smoothstep(.45,.75,an.y),run=smoothstep(.50,.78,texture2D(nt,vec2(q.x*.115,q.y*.009)).r*.8+n3*.25)*side;
        diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.48,.43),run*${F(stain)});
        float mo=0.;${moss ? `mo=smoothstep(.62,.86,n2*.55+n1*.35+max(gW.y,0.)*.24+(1.-gH)*.16+${F(M[0])}*.5-.12);diffuseColor.rgb=mix(diffuseColor.rgb,mossC*(.45+1.1*n3)*(.6+.8*gH),mo*.85);gSN*=1.-.4*mo;` : ''}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness+(.5-gH)*.25,.05,1.);')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(gW+gSN),0.)).xyz);');
    };
    m.customProgramCacheKey = () => ['wk2', !!even, scale, luma, gain, flat, bump, vary, !!bands, deep, moss && moss[0], stain, !!WORLD.rooms].join();
    return m;
  }
  const plain = (color, o = {}) => { const m = new T.MeshStandardMaterial(Object.assign({ color: hex(color), roughness: .9 }, o)); m.onBeforeCompile = s => fix(s); m.customProgramCacheKey = () => 'wkplain' + !!WORLD.rooms; return m; };

  // ---------- geometry, merged per material, with collision shapes ----------
  let buf = {}, col = [];
  // wmap: where the scan lies on each corner. Flat faces are laid out along the wall itself, whatever way it faces (mode 0); round shapes are blended from three sides (mode 1)
  const FLAT = /Box|Plane|Circle|Ring|Extrude|Shape/;
  function add(m, g, M, mode) {
    const cylR = g.type === 'CylinderGeometry' ? g.parameters : null, round = mode ?? (cylR ? 2 : FLAT.test(g.type) || !g.index && g.type === 'BufferGeometry' ? 0 : 1); let cu = null;
    const n = g.index ? g.toNonIndexed() : g, U = n.attributes.uv ? n.attributes.uv.array : null; if (cylR && U) { const r = Math.max(cylR.radiusTop, cylR.radiusBottom) * 2 * PI; cu = i => [U[i * 2] * r, U[i * 2 + 1] * cylR.height]; }
    if (M) n.applyMatrix4(M); const B = buf[m] || (buf[m] = { p: [], n: [], u: [], w: [] }), P = n.attributes.position.array, N = n.attributes.normal.array;
    for (let i = 0; i < P.length; i++) { B.p.push(P[i]); B.n.push(N[i]); } for (let i = 0; i < P.length / 3 * 2; i++) B.u.push(U ? U[i] : 0);
    lay(P, B.w, round, cu);
  }
  function lay(P, W, round, cu) {
    for (let t = 0; t < P.length; t += 9) {
      if (round === 1) { W.push(0, 0, 1, 0, 0, 1, 0, 0, 1); continue; }
      const ax = P[t + 3] - P[t], ay = P[t + 4] - P[t + 1], az = P[t + 5] - P[t + 2], bx = P[t + 6] - P[t], by = P[t + 7] - P[t + 1], bz = P[t + 8] - P[t + 2]; let X = ay * bz - az * by, Y = az * bx - ax * bz, Z = ax * by - ay * bx; const l = Math.hypot(X, Y, Z) || 1; X /= l; Y /= l; Z /= l;
      for (let v = 0; v < 3; v++) { const i = t + v * 3; if (Math.abs(Y) > .7) W.push(P[i], P[i + 2], 0); else if (round === 2 && cu) W.push(...cu(i / 3), 0); else { const h = Math.hypot(X, Z) || 1; W.push((-Z * P[i] + X * P[i + 2]) / h, P[i + 1] / Math.max(.6, h), 0); } }
    }
  }
  const frame = (x, y, z, yaw = 0) => ({ x, y, z, yaw, c: Math.cos(yaw), s: Math.sin(yaw), M: new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z), p(u, v, d = 0) { return [this.x + u * this.c + d * this.s, this.y + v, this.z - u * this.s + d * this.c]; } });
  // k: how much it climbs per metre along d, for ramps
  const solid = (F, u0, u1, v0, v1, d0, d1, k = 0) => { if (u1 - u0 < .02 || v1 - v0 < .02) return; const [x, y, z] = F.p((u0 + u1) / 2, (v0 + v1) / 2, (d0 + d1) / 2), w = (u1 - u0) / 2, h = (v1 - v0) / 2, d = Math.abs(d1 - d0) / 2; col.push({ t: 0, x, y: y + k * (d0 + d1) / 2, z, w, h, d, c: F.c, s: F.s, k, r: Math.hypot(w, h + Math.abs(k) * d, d) }); };
  // blocks have worn edges, which catch the light
  let worn = true; const BV = (() => { const P = [], I = [], id = (x, y, z, a) => { P.push([x, y, z, a]); return P.length - 1; }, at = {}; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (let a = 0; a < 3; a++) at[[x, y, z, a]] = id(x, y, z, a); const tri = (a, b, c) => { const v = q => { const [x, y, z, k] = P[q]; return [x * (k === 0 ? 1 : .8), y * (k === 1 ? 1 : .8), z * (k === 2 ? 1 : .8)]; }, A = v(a), B = v(b), C = v(c), n = [(B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])]; n[0] * A[0] + n[1] * A[1] + n[2] * A[2] > 0 ? I.push(a, b, c) : I.push(a, c, b); }, quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
    for (let a = 0; a < 3; a++) { const k = (s, p, q) => { const v = [0, 0, 0]; v[a] = s; v[(a + 1) % 3] = p; v[(a + 2) % 3] = q; return v; }; for (const s of [-1, 1]) quad(at[[...k(s, -1, -1), a]], at[[...k(s, 1, -1), a]], at[[...k(s, 1, 1), a]], at[[...k(s, -1, 1), a]]); const b = (a + 1) % 3, c = (a + 2) % 3; for (const p of [-1, 1]) for (const q of [-1, 1]) quad(at[[...k(-1, p, q), b]], at[[...k(1, p, q), b]], at[[...k(1, p, q), c]], at[[...k(-1, p, q), c]]); } for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(at[[x, y, z, 0]], at[[x, y, z, 1]], at[[x, y, z, 2]]); return { P, I }; })();
  function bevel(w, h, d) { const c = Math.min(.07, Math.min(w, h, d) * .16), S = [w / 2, h / 2, d / 2], p = []; for (const i of BV.I) { const q = BV.P[i]; for (let a = 0; a < 3; a++) p.push(q[a] * (S[a] - (q[3] === a ? 0 : c))); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }
  function box(m, F, u0, u1, v0, v1, d0, d1, hard = true) { const a = Math.min(u1 - u0, v1 - v0, d1 - d0), g = worn && a > .22 ? bevel(u1 - u0, v1 - v0, d1 - d0) : new T.BoxGeometry(u1 - u0, v1 - v0, d1 - d0); g.translate((u0 + u1) / 2, (v0 + v1) / 2, (d0 + d1) / 2); add(m, g, F.M); if (hard) solid(F, u0, u1, v0, v1, d0, d1); }
  const W0 = frame(0, 0, 0, 0);
  const cube = (m, x0, x1, y0, y1, z0, z1, hard) => box(m, W0, x0, x1, y0, y1, z0, z1, hard);
  // arches: o = {u middle, v sill, w, sp spring height, ap apex, point: 0 round .. 1 flat lintel}
  const archY = (o, u) => { const t = Math.min(1, Math.abs(u - o.u) / (o.w / 2)); return o.v + o.sp + (o.ap - o.sp) * Math.sqrt(Math.max(0, 1 - t * t)); };
  const archPath = o => { const p = new T.Path(), h = o.w / 2; p.moveTo(o.u - h, o.v); for (let i = 0; i <= 20; i++) { const u = o.u - h + o.w * (.5 - .5 * Math.cos(i / 20 * PI)); p.lineTo(u, archY(o, u)); } p.lineTo(o.u + h, o.v); p.lineTo(o.u - h, o.v); return p; };
  // a wall with arched openings (openings must not overlap sideways unless stacked at the same u)
  function wall(m, F, u0, u1, v0, v1, d, th, holes = [], o = {}) {
    const s = new T.Shape(); s.moveTo(u0, v0); s.lineTo(u1, v0); s.lineTo(u1, v1); s.lineTo(u0, v1); s.lineTo(u0, v0);
    for (const h of holes) s.holes.push(archPath(h));
    const g = new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, d - th); add(m, g, F.M);
    if (o.nocol) return;
    const groups = []; for (const h of [...holes].sort((a, b) => a.u - b.u)) { const q = groups.find(k => Math.abs(k[0].u - h.u) < .1); q ? q.push(h) : groups.push([h]); }
    let u = u0;
    for (const G of groups) {
      const w = Math.max(...G.map(h => h.w)), a = G[0].u - w / 2, b = G[0].u + w / 2; solid(F, u, a, v0, v1, d - th, d); u = b; G.sort((p, q) => p.v - q.v);
      const n = Math.max(2, Math.ceil(w / .8));
      for (let i = 0; i < n; i++) { const p = a + i * w / n, q = a + (i + 1) * w / n; let y = v0; for (const h of G) { if (Math.abs((p + q) / 2 - h.u) > h.w / 2) continue; solid(F, p, q, y, h.v, d - th, d); y = Math.min(archY(h, p), archY(h, q)); } solid(F, p, q, y, v1, d - th, d); }
    }
    solid(F, u, u1, v0, v1, d - th, d);
  }
  const lathe = (m, pts, x, y, z, seg = 24, sz = 1) => { const g = new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg); g.scale(1, 1, sz); g.translate(x, y, z); add(m, g); };
  const cylCol = (x, y0, z, r, h) => col.push({ t: 1, x, y: y0 + h / 2, z, w: r, h: h / 2, r: Math.hypot(r, h / 2) });
  const cyl = (m, x, y0, z, r0, r1, h, seg = 12, hard = true) => { const g = new T.CylinderGeometry(r1, r0, h, seg); g.translate(x, y0 + h / 2, z); add(m, g); if (hard) cylCol(x, y0, z, Math.max(r0, r1), h); };
  const ball = (x, y, z, r, leaf) => col.push({ t: 2, x, y, z, w: r, r, leaf });
  // a rough lump of rock or rubble
  function rock(m, x, y, z, r, sy = 1, hard = true, detail = 1) {
    if (worn && r > .55 && REAL.kit.rock0) { const q = REAL.kit[['rock0', 'rock1', 'rock3', 'rock4'][Math.floor(vn(x * 3.1, z * 3.7) * 3.99)]], g = q.clone(), k = r * 1.25 / (q.boundingSphere || (q.computeBoundingSphere(), q.boundingSphere)).radius; add(m, g, new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(Math.sin(x) * .3, x * 3 + z, Math.cos(z) * .3)), new T.Vector3(k, k * Math.min(1.5, sy * 1.15), k)), 1); if (hard) ball(x, y, z, r * Math.min(1, sy) * .85, 0); return; }
    const g = new T.IcosahedronGeometry(r, detail), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = .72 + .56 * vn(P.getX(i) * 2 / r + x, P.getZ(i) * 2 / r + P.getY(i) * 3 / r + z); P.setXYZ(i, P.getX(i) * k, P.getY(i) * k * sy, P.getZ(i) * k); } g.computeVertexNormals(); g.rotateY(x + z); g.translate(x, y, z); add(m, g); if (hard) ball(x, y, z, r * Math.min(1, sy) * .85, 0); }

  // ---------- terrain from a height picture (or a function), with baked sun shadow ----------
  function heights(name, base = 0) {
    const im = got[name + '.png'], n = im.width, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, n, n).data, H = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) H[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 10 - 1000 - base; return H;
  }
  // grid of n x n heights over `size` metres, centred on 0,0
  const sample = (H, n, size) => (x, z) => { let u = (x / size + .5) * (n - 1), v = (z / size + .5) * (n - 1); u = u < 0 ? 0 : u > n - 1.001 ? n - 1.001 : u; v = v < 0 ? 0 : v > n - 1.001 ? n - 1.001 : v; const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * n + i; return (H[k] * (1 - f) + H[k + 1] * f) * (1 - g) + (H[k + n] * (1 - f) + H[k + n + 1] * f) * g; };
  // ground made of grass/forest floor on the flat, rock on the steep, dirt where paint(x,z) says so
  function terrainMat({ a = 'grass', b = 'rock', c = 'dirt', tintA = '#ffffff', tintB = '#ffffff', tintC = '#ffffff', sa = .12, sb = .05, sc = .2, gainA = 1, gainB = 1, gainC = 1, lumaA = 0, lumaB = 0, lumaC = 0, steep = [.62, .8], tintA2, canopy, rockVary = .5 }) {
    const m = new T.MeshStandardMaterial({ roughness: .97, envMapIntensity: .9 });
    const U = { tA: { value: dif(a) }, tB: { value: dif(b) }, tC: { value: dif(c) }, nB: { value: rel(b) }, nA: { value: rel(a) }, nC: { value: rel(c) }, cF: { value: hex(canopy || '#ffffff') }, cA: { value: hex(tintA) }, cA2: { value: hex(tintA2 || tintA) }, cB: { value: hex(tintB) }, cC: { value: hex(tintC) } };
    m.onBeforeCompile = s => { fix(s); Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float shade,dirt;varying vec3 vW,vN;varying float vS,vD;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vN=normal;vS=shade;vD=dirt;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vN;varying float vS,vD;uniform sampler2D tA,tB,tC,nA,nB,nC,nt;uniform vec3 cA,cA2,cB,cC,cF;vec3 gT;' + NOISE)
        .replace('#include <map_fragment>', `
        vec3 n0=normalize(vN);float big=fbm(vW.xz*.012),mid=fbm(vW.xz*.09),fine=fbm(vW.xz*.7);
        float dist=distance(vW,cameraPosition),nk=smoothstep(30.,6.,dist);vec2 ua=vW.xz*${sa.toFixed(4)};vec3 A=pow(mix(texture2D(tA,ua).rgb,texture2D(tA,ua*.31+.4).rgb,.35+.3*smoothstep(20.,120.,dist)),vec3(2.2));A*=mix(1.,.45+1.1*texture2D(nA,ua*3.1).b,nk*.6);A=mix(A,vec3(dot(A,vec3(.3,.6,.1))),${lumaA.toFixed(2)});
        A*=mix(cA,cA2,smoothstep(.35,.65,fbm(vW.xz*.03+7.)))*${gainA.toFixed(2)};
        vec3 wt=pow(abs(n0),vec3(4.));wt/=wt.x+wt.y+wt.z;
        vec3 B=pow(texture2D(tB,vW.zy*${sb.toFixed(4)}).rgb,vec3(2.2))*wt.x+pow(texture2D(tB,vW.xz*${sb.toFixed(4)}).rgb,vec3(2.2))*wt.y+pow(texture2D(tB,vW.xy*${sb.toFixed(4)}).rgb,vec3(2.2))*wt.z;
        B=mix(B,vec3(dot(B,vec3(.3,.6,.1))),${lumaB.toFixed(2)})*cB*${gainB.toFixed(2)}*(.75+.5*fbm(vec2(vW.x+vW.z,vW.y*2.5)*.05));
        vec3 C=pow(texture2D(tC,vW.xz*${sc.toFixed(4)}).rgb,vec3(2.2));C=mix(C,vec3(dot(C,vec3(.3,.6,.1))),${lumaC.toFixed(2)})*cC*${gainC.toFixed(2)};
        float rk=1.-smoothstep(${steep[0].toFixed(2)},${steep[1].toFixed(2)},n0.y+(mid-.5)*.35);
        vec3 col=mix(A,B,rk);col=mix(col,C,clamp(vD*1.3+(fine-.5)*.6*step(.02,vD),0.,1.));
        col*=(.75+.5*big)*(.85+.3*fine);
        float dk=clamp(vD*1.3+(fine-.5)*.6*step(.02,vD),0.,1.);
        vec3 hA=texture2D(nA,ua).rgb,hC=texture2D(nC,vW.xz*${sc.toFixed(4)}).rgb;vec2 fl=(mix(hA.xy,hC.xy,dk)*2.-1.)*1.3+(texture2D(nA,ua*3.1).xy*2.-1.)*nk*.7;
        vec3 rx=texture2D(nB,vW.zy*${sb.toFixed(4)}).rgb*2.-1.,rz=texture2D(nB,vW.xy*${sb.toFixed(4)}).rgb*2.-1.,rx2=texture2D(nB,vW.zy*${(sb * 5.3).toFixed(4)}).rgb*2.-1.,rz2=texture2D(nB,vW.xy*${(sb * 5.3).toFixed(4)}).rgb*2.-1.;
        vec3 rn=(vec3(0.,rx.y,rx.x)*wt.x+vec3(rz.x,rz.y,0.)*wt.z)*1.6+(vec3(0.,rx2.y,rx2.x)*wt.x+vec3(rz2.x,rz2.y,0.)*wt.z)*.8*smoothstep(260.,60.,dist);
        gT=mix(vec3(fl.x,0.,fl.y),rn,rk);col*=mix(1.,.62+.75*mix(hA.b,hC.b,dk),nk*.8);
        col*=mix(1.,.72+.56*texture2D(nt,vec2((vW.x+vW.z)*.011,vW.y*.004)).r,rk*${rockVary.toFixed(2)}*2.);
        ${canopy ? `{float cf=(1.-rk)*(1.-dk)*smoothstep(90.,320.,dist);vec2 cp=vW.xz*.115;vec2 ci=floor(cp),cq=fract(cp);float md=9.,hs=0.;vec2 mv=vec2(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 g=vec2(float(i),float(j));vec2 o=vec2(h21(ci+g),h21(ci+g+41.7));vec2 r=g+o-cq;float d=dot(r,r);if(d<md){md=d;hs=o.x;mv=r;}}
        float cv=1.-smoothstep(.0,.75,md);col=mix(col,cF*(.35+.75*cv)*(.7+.6*hs)*(.75+.5*big),cf*.9);gT+=vec3(-mv.x,0.,-mv.y)*cf*1.5*smoothstep(2600.,500.,dist);}` : ''}
        diffuseColor.rgb=col*mix(.7,1.,vS);`)
        .replace('#include <normal_fragment_maps>', `
        normal=normalize((viewMatrix*vec4(normalize(n0+gT),0.)).xyz);`);
    };
    m.customProgramCacheKey = () => ['terr2', !!canopy, rockVary, !!WORLD.rooms, sa, sb, sc, gainA, gainB, gainC, lumaA, lumaB, lumaC, steep].join();
    return m;
  }
  // one square sheet of ground. hole: half-size of the middle left out (the finer sheet covers it)
  function sheet(mat, at, size, seg, sun, o = {}) {
    const n = seg + 1, P = new Float32Array(n * n * 3), S = new Float32Array(n * n), D = new Float32Array(n * n), U = new Float32Array(n * n * 2), I = [], hz = Math.hypot(sun.x, sun.z), rise = sun.y / hz, cx = o.cx || 0, cz = o.cz || 0;
    let top = -1e9; const H = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, x = cx - size / 2 + size * i / seg, z = cz - size / 2 + size * j / seg; let y = at(x, z); if (o.hole && Math.abs(x - cx) < o.hole - size / seg && Math.abs(z - cz) < o.hole - size / seg) y -= 60; H[k] = y; top = Math.max(top, y); P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; }
    const step = size / seg;
    for (let k = 0; k < n * n; k++) { const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2]; let lit = 1; for (let d = step * 1.2; d < size; d *= 1.18) { const ry = y + 1 + rise * d; if (ry > top) break; const h = at(x + sun.x / hz * d, z + sun.z / hz * d); if (h > ry) { lit = Math.max(0, lit - (h - ry) / (d * .05 + 1.5)); if (!lit) break; } } S[k] = lit; D[k] = o.paint ? o.paint(x, z) : 0; }
    for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if (o.hole) { const x = P[a * 3] + step / 2 - cx, z = P[a * 3 + 2] + step / 2 - cz; if (Math.abs(x) < o.hole - step && Math.abs(z) < o.hole - step) continue; } I.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('shade', new T.BufferAttribute(S, 1)); g.setAttribute('dirt', new T.BufferAttribute(D, 1)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = new T.Mesh(g, mat); m.receiveShadow = true; Object.assign(m, { H, n, size, cx, cz }); return m;
  }

  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  // ---------- sky and light ----------
  function sky(w, name, src, az, haze, sat = .8) {
    const im = got[name + '.jpg'], c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'), sh = Math.round((((az / 6.28318 + .5) - src) % 1 + 1) % 1 * c.width); g.drawImage(im, sh, 0); g.drawImage(im, sh - c.width, 0);
    const rgb = [1, 3, 5].map(i => parseInt(haze.slice(i, i + 2), 16)).join(), gr = g.createLinearGradient(0, c.height * .46, 0, c.height * .6); gr.addColorStop(0, `rgba(${rgb},0)`); gr.addColorStop(.28, `rgba(${rgb},1)`); gr.addColorStop(1, `rgba(${rgb},1)`); g.fillStyle = gr; g.fillRect(0, c.height * .46, c.width, c.height);
    const t = new T.CanvasTexture(c); t.mapping = T.EquirectangularReflectionMapping; t.encoding = T.sRGBEncoding; t.wrapS = T.RepeatWrapping; const pm = new T.PMREMGenerator(WORLD.R), env = pm.fromEquirectangular(t).texture; pm.dispose();
    const S = new T.Mesh(new T.SphereGeometry(100, 40, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { m: { value: t }, sat: { value: sat } }, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;uniform sampler2D m;uniform float sat;void main(){vec3 d=normalize(v);d.y=max(d.y,-.3);gl_FragColor=vec4(pow(textureLod(m,vec2(atan(d.z,d.x)*.1591549+.5,asin(clamp(d.y,-1.,1.))*.3183099+.5),0.).rgb,vec3(2.2)),1.);gl_FragColor.rgb=mix(vec3(dot(gl_FragColor.rgb,vec3(.3,.6,.1))),gl_FragColor.rgb,sat);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' })); S.renderOrder = -10; S.frustumCulled = false; w.scene.add(S);
    w.sky = S; w.skyTex = t; w.scene.environment = env;
  }
  // sets up the whole look of a map. o: sky, src (sun's place across the sky picture), az, el, sunColor, sun, haze, fog, exposure, shadow [half width, half depth, x, y, z]
  function begin(w, lite, o) {
    seed = 7; buf = {}; col = []; worn = !lite; WORLD.rooms = !!o.rooms; const el = o.el * PI / 180, sun = new T.Vector3(Math.cos(o.az) * Math.cos(el), Math.sin(el), Math.sin(o.az) * Math.cos(el));
    sky(w, o.sky, o.src, o.az, o.haze, o.skySat);
    w.post = true; w.nogi = true; w.grade = o.grade || [1.05, .34]; w.exposure = o.exposure || .8; w.near = o.near || .08; w.far = o.far || 30000; w.cell = 8; w.ownShadow = true; w.startY = undefined;
    const U = REAL.U; U.sunD.value.copy(sun); U.sc.value.setRGB(...(o.rays || [.45, .36, .26])); U.du.value.set(1, 0, 0, 0); U.ly.value.set(0, 1, 0, 0);
    w.scene.fog = new T.FogExp2(hex(o.haze), o.fog);
    const [hw, hd, sx, sy, sz] = o.shadow, far = Math.max(hw, hd);
    const L = new T.DirectionalLight(hex(o.sunColor), o.sun / PI); L.castShadow = true; L.shadow.mapSize.setScalar(lite ? 2048 : 4096); Object.assign(L.shadow.camera, { left: -hw, right: hw, top: hd, bottom: -hd, near: 50, far: far * 4 + 400 }); L.shadow.bias = -.0005; L.shadow.normalBias = o.nbias || .15; L.shadow.autoUpdate = false; L.shadow.needsUpdate = true; w.scene.add(L, L.target); w.light = L; w.sun = sun.clone(); w.sunAt = [sx, sy, sz]; w.sunDist = far * 2 + 100;
    L.target.position.set(sx, sy, sz); L.position.copy(L.target.position).addScaledVector(sun, w.sunDist);
    w.scene.add(new T.HemisphereLight(hex(o.hs || '#cfd8f0'), hex(o.hg || '#7d6a50'), Math.min(1.1, o.hemi ?? .7)));
    w.kit.mat('plain', new T.MeshLambertMaterial({ vertexColors: true })); U.fd.value = .0056;
    LUX.light(w, lite, sun, o); return sun;
  }
  // big merged shapes are cut into squares, so what is off-screen or out of the near shadow is skipped
  function meshes(w, buf, mats, tile) {
    for (const [k, b] of Object.entries(buf)) { const S = tile || 90, n = b.p.length / 9, G = new Map(); for (let t = 0; t < n; t++) { const i = t * 9, q = n < 4000 ? 0 : Math.floor((b.p[i] + b.p[i + 3] + b.p[i + 6]) / 3 / S) * 4096 + Math.floor((b.p[i + 2] + b.p[i + 5] + b.p[i + 8]) / 3 / S); (G.get(q) || G.set(q, []).get(q)).push(t); }
      for (const L of G.values()) { const g = new T.BufferGeometry(); for (const [a, src, sz] of [['position', b.p, 3], ['normal', b.n, 3], ['uv', b.u, 2], ['wmap', b.w, 3]]) { const d = new Float32Array(L.length * 3 * sz); let q = 0; for (const t of L) for (let e = t * 3 * sz, f = e + 3 * sz; e < f; e++) d[q++] = src[e]; g.setAttribute(a, new T.BufferAttribute(d, sz)); }
        const me = new T.Mesh(g, mats[k]); me.castShadow = !(mats[k].userData.flat); me.receiveShadow = true; me.name = k; w.scene.add(me); } }
  }
  // meshes from everything added, collisions handed over, gates placed, birds circling
  function finish(w, mats, map, o = {}) {
    meshes(w, buf, mats, o.tile); buf = {}; for (const c of col) w.kit.col.push(c); col = []; if (o.bake) LUX.bake(w, o.bake.box, o.bake); if (o.meadow) LUX.meadow(w, ...o.meadow);
    // `to` is the way you fly through; y is above the ground unless abs
    w.gates = map.gates.map(q => ({ ...q })); for (const q of w.gates) { q.yaw = Math.atan2(-q.to[0], -q.to[1]) * 180 / PI; q.y = q.abs ? q.y : w.ground.at(q.x, q.z) + q.y; q.abs = 1; } { const br = LUX.bronze(w); w.gates.forEach((q, i) => { WORLD.H.gate(w, q, i); br(q); }); }
    const n = o.birds ?? 30, G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, -.9, .28, -.2, -.1, 0, -.35, 0, 0, 0, .1, 0, -.35, .9, .28, -.2], 3)); G.computeVertexNormals();
    const birds = new T.InstancedMesh(G, new T.MeshBasicMaterial({ color: hex('#22222a'), side: T.DoubleSide }), Math.max(1, n)), p = new T.Object3D(); birds.frustumCulled = false; if (n) w.scene.add(birds);
    const [bx, by, bz] = o.birdsAt || [0, 60, 0], B = [...Array(n)].map(() => [rr(25, 180), rr(-10, 40), rr(0, 6.28), rr(.04, .1) * (rn() < .5 ? -1 : 1), rr(.6, 1.2)]);
    w.update = (t, pos, cam) => {
      const s = w.clock ?? t; REAL.U.tm.value = s % 3600; if (o.tick) o.tick(s, cam); LUX.tick(w, cam);
      B.forEach(([r, y, a, v, sc], i) => { const q = a + v * s; p.position.set(bx + Math.cos(q) * r, by + y + Math.sin(s * .7 + i) * 3, bz + Math.sin(q) * r); p.rotation.set(0, -q + (v > 0 ? 0 : PI), 0); p.scale.set(sc, sc * (1 + Math.sin(s * 8 + i * 2.1) * (i % 3 ? 1.6 : .2)), sc); p.updateMatrix(); birds.setMatrixAt(i, p.matrix); }); birds.instanceMatrix.needsUpdate = true;
    };
  }
  return { load, got, hex, rn, rr, vn, fbm, sstep, NOISE, fix, tex, stone, plain, canvas, add, lay, meshes, bevel, frame, solid, box, cube, wall, archY, archPath, lathe, cyl, cylCol, ball, rock, heights, sample, terrainMat, sheet, dif, rel, sky, begin, finish };
})();
