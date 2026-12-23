// Shared scenery kit for the wonder maps (great wall, Machu Picchu, Rio, Chichén Itzá, Petra, Colosseum).
// +x east, +z south, y up in metres. Scans (CC0, Poly Haven) and heights (AWS terrain tiles) are in drone-sim-media/wonders/.
const WK = (() => {
  const T = THREE, DIR = window.SIM_ASSETS ? 'wonders/' : '/drone-sim-media/wonders/', got = {}, PI = Math.PI;
  const img = f => got[f] ? Promise.resolve() : new Promise((ok, no) => { const i = new Image(); i.onload = () => { got[f] = i; ok(); }; i.onerror = () => no(new Error(f)); i.src = DIR + f; });
  // load(['rock','grass'], 'sky_wall', ['wall_near']) -> scans, one sky, height maps
  const load = (scans, sky, hmaps = []) => Promise.all([...scans.flatMap(n => [img(n + '_d.jpg'), img(n + '_n.jpg')]), img(sky + '.jpg'), ...hmaps.map(n => img(n + '.png'))]);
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
  const LIT = T.ShaderChunk.lights_fragment_begin.replace(/#if \( NUM_HEMI_LIGHTS > 0 \)[\s\S]*?#pragma unroll_loop_end\s*#endif/, '');
  const fix = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', () => LIT).replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', '#ifdef USE_FOG\ngl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,(1.-exp(-fogDensity*fogDensity*fogDepth*fogDepth))*.94);\n#endif\n#include <tonemapping_fragment>'); };
  const tex = (f, srgb) => { const t = new T.Texture(got[f]); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.encoding = T.sRGBEncoding; t.needsUpdate = true; return t; };
  // a scan laid on from three sides in world metres. luma drops the scan's own colour, flat its contrast, bands adds rock layers
  function stone({ scan, tint = '#ffffff', scale = .3, luma = 0, gain = 1, flat = 0, rough = .9, bump = .8, vary = .15, env = 1, bands, side = T.FrontSide }) {
    const m = new T.MeshStandardMaterial({ roughness: rough, envMapIntensity: env, side });
    const U = { tA: { value: tex(scan + '_d.jpg', true) }, tB: { value: tex(scan + '_n.jpg') }, tint: { value: hex(tint) }, bandA: { value: hex(bands ? bands[0] : '#ffffff') }, bandB: { value: hex(bands ? bands[1] : '#ffffff') } };
    m.onBeforeCompile = s => { fix(s); Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vN;uniform sampler2D tA,tB;uniform vec3 tint,bandA,bandB;' + NOISE)
        .replace('#include <map_fragment>', `
        vec3 an=abs(normalize(vN));vec2 q=an.y>.6?vW.xz:an.x>an.z?vW.zy:vW.xy;
        vec3 a=pow(texture2D(tA,q*${scale.toFixed(4)}).rgb,vec3(2.2));
        a=mix(a,vec3(dot(a,vec3(.3,.6,.1))),${luma.toFixed(2)});a=mix(a,vec3(.25),${flat.toFixed(2)})*${gain.toFixed(2)};
        float big=fbm(q*.09),fine=fbm(q*1.9);
        diffuseColor.rgb=tint*a*(1.+(big-.5)*${(vary * 2).toFixed(3)}+(fine-.5)*${vary.toFixed(3)});
        ${bands ? `float ly=vW.y*.16+fbm(vW.xz*.035)*3.+fbm(vec2(vW.x+vW.z,vW.y*3.)*.11)*1.4;
        float b1=smoothstep(.35,.72,fbm(vec2(ly*2.3,3.1))),b2=smoothstep(.55,.75,fbm(vec2(ly*5.7,9.2)));
        diffuseColor.rgb*=mix(mix(vec3(1.),bandA,b1),bandB,b2*.8);` : ''}
        float run=smoothstep(.5,.85,fbm(vec2(q.x*1.3,q.y*.08)))*(1.-step(.6,an.y));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.82,.79,.73),run*.6);`)
        .replace('#include <normal_fragment_maps>', `
        vec2 nm=(texture2D(tB,q*${scale.toFixed(4)}).xy*2.-1.)*${bump.toFixed(2)};
        vec3 wn=normalize(vN),tu=an.y>.6?vec3(1,0,0):an.x>an.z?vec3(0,0,1):vec3(1,0,0),tv=an.y>.6?vec3(0,0,1):vec3(0,1,0);
        if(!gl_FrontFacing)wn=-wn;
        normal=normalize((viewMatrix*vec4(normalize(wn+tu*nm.x+tv*nm.y),0.)).xyz);`);
    };
    m.customProgramCacheKey = () => ['wk', scale, luma, gain, flat, bump, vary, !!bands].join();
    return m;
  }
  const plain = (color, o = {}) => { const m = new T.MeshStandardMaterial(Object.assign({ color: hex(color), roughness: .9 }, o)); m.onBeforeCompile = fix; return m; };

  // ---------- geometry, merged per material, with collision shapes ----------
  let buf = {}, col = [];
  function add(m, g, M) {
    if (M) g.applyMatrix4(M); const n = g.index ? g.toNonIndexed() : g; const B = buf[m] || (buf[m] = { p: [], n: [], u: [] });
    const P = n.attributes.position.array, N = n.attributes.normal.array, U = n.attributes.uv ? n.attributes.uv.array : null;
    for (let i = 0; i < P.length; i++) B.p.push(P[i]); for (let i = 0; i < N.length; i++) B.n.push(N[i]); for (let i = 0; i < P.length / 3 * 2; i++) B.u.push(U ? U[i] : 0);
  }
  const frame = (x, y, z, yaw = 0) => ({ x, y, z, yaw, c: Math.cos(yaw), s: Math.sin(yaw), M: new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z), p(u, v, d = 0) { return [this.x + u * this.c + d * this.s, this.y + v, this.z - u * this.s + d * this.c]; } });
  const solid = (F, u0, u1, v0, v1, d0, d1) => { if (u1 - u0 < .02 || v1 - v0 < .02) return; const [x, y, z] = F.p((u0 + u1) / 2, (v0 + v1) / 2, (d0 + d1) / 2), w = (u1 - u0) / 2, h = (v1 - v0) / 2, d = Math.abs(d1 - d0) / 2; col.push({ t: 0, x, y, z, w, h, d, c: F.c, s: F.s, r: Math.hypot(w, h, d) }); };
  function box(m, F, u0, u1, v0, v1, d0, d1, hard = true) { const g = new T.BoxGeometry(u1 - u0, v1 - v0, d1 - d0); g.translate((u0 + u1) / 2, (v0 + v1) / 2, (d0 + d1) / 2); add(m, g, F.M); if (hard) solid(F, u0, u1, v0, v1, d0, d1); }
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
  const ball = (x, y, z, r) => col.push({ t: 2, x, y, z, w: r, r });
  // a rough lump of rock or rubble
  function rock(m, x, y, z, r, sy = 1, hard = true, detail = 1) { const g = new T.IcosahedronGeometry(r, detail), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = .72 + .56 * vn(P.getX(i) * 2 / r + x, P.getZ(i) * 2 / r + P.getY(i) * 3 / r + z); P.setXYZ(i, P.getX(i) * k, P.getY(i) * k * sy, P.getZ(i) * k); } g.computeVertexNormals(); g.rotateY(x + z); g.translate(x, y, z); add(m, g); if (hard) ball(x, y, z, r * Math.min(1, sy) * .85); }

  // ---------- terrain from a height picture (or a function), with baked sun shadow ----------
  function heights(name, base = 0) {
    const im = got[name + '.png'], n = im.width, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, n, n).data, H = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) H[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 10 - 1000 - base; return H;
  }
  // grid of n x n heights over `size` metres, centred on 0,0
  const sample = (H, n, size) => (x, z) => { let u = (x / size + .5) * (n - 1), v = (z / size + .5) * (n - 1); u = u < 0 ? 0 : u > n - 1.001 ? n - 1.001 : u; v = v < 0 ? 0 : v > n - 1.001 ? n - 1.001 : v; const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * n + i; return (H[k] * (1 - f) + H[k + 1] * f) * (1 - g) + (H[k + n] * (1 - f) + H[k + n + 1] * f) * g; };
  // ground made of grass/forest floor on the flat, rock on the steep, dirt where paint(x,z) says so
  function terrainMat({ a = 'grass', b = 'rock', c = 'dirt', tintA = '#ffffff', tintB = '#ffffff', tintC = '#ffffff', sa = .12, sb = .05, sc = .2, gainA = 1, gainB = 1, gainC = 1, lumaA = 0, lumaB = 0, lumaC = 0, steep = [.62, .8], tintA2 }) {
    const m = new T.MeshStandardMaterial({ roughness: .97, envMapIntensity: .9 });
    const U = { tA: { value: tex(a + '_d.jpg', true) }, tB: { value: tex(b + '_d.jpg', true) }, tC: { value: tex(c + '_d.jpg', true) }, nB: { value: tex(b + '_n.jpg') }, nA: { value: tex(a + '_n.jpg') }, cA: { value: hex(tintA) }, cA2: { value: hex(tintA2 || tintA) }, cB: { value: hex(tintB) }, cC: { value: hex(tintC) } };
    m.onBeforeCompile = s => { fix(s); Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float shade,dirt;varying vec3 vW,vN;varying float vS,vD;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vN=normal;vS=shade;vD=dirt;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vN;varying float vS,vD;uniform sampler2D tA,tB,tC,nA,nB;uniform vec3 cA,cA2,cB,cC;' + NOISE)
        .replace('#include <map_fragment>', `
        vec3 n0=normalize(vN);float big=fbm(vW.xz*.012),mid=fbm(vW.xz*.09),fine=fbm(vW.xz*.7);
        vec3 A=pow(texture2D(tA,vW.xz*${sa.toFixed(4)}).rgb,vec3(2.2));A=mix(A,vec3(dot(A,vec3(.3,.6,.1))),${lumaA.toFixed(2)});
        A*=mix(cA,cA2,smoothstep(.35,.65,fbm(vW.xz*.03+7.)))*${gainA.toFixed(2)};
        vec3 wt=pow(abs(n0),vec3(4.));wt/=wt.x+wt.y+wt.z;
        vec3 B=pow(texture2D(tB,vW.zy*${sb.toFixed(4)}).rgb,vec3(2.2))*wt.x+pow(texture2D(tB,vW.xz*${sb.toFixed(4)}).rgb,vec3(2.2))*wt.y+pow(texture2D(tB,vW.xy*${sb.toFixed(4)}).rgb,vec3(2.2))*wt.z;
        B=mix(B,vec3(dot(B,vec3(.3,.6,.1))),${lumaB.toFixed(2)})*cB*${gainB.toFixed(2)}*(.75+.5*fbm(vec2(vW.x+vW.z,vW.y*2.5)*.05));
        vec3 C=pow(texture2D(tC,vW.xz*${sc.toFixed(4)}).rgb,vec3(2.2));C=mix(C,vec3(dot(C,vec3(.3,.6,.1))),${lumaC.toFixed(2)})*cC*${gainC.toFixed(2)};
        float rk=1.-smoothstep(${steep[0].toFixed(2)},${steep[1].toFixed(2)},n0.y+(mid-.5)*.35);
        vec3 col=mix(A,B,rk);col=mix(col,C,clamp(vD*1.3+(fine-.5)*.6*step(.02,vD),0.,1.));
        col*=(.75+.5*big)*(.85+.3*fine);
        diffuseColor.rgb=col*mix(.55,1.,vS);`)
        .replace('#include <normal_fragment_maps>', `
        float rk2=1.-smoothstep(.6,.8,n0.y);vec2 q=rk2>.5?(abs(n0.x)>abs(n0.z)?vW.zy:vW.xy):vW.xz;
        vec2 nm=(mix(texture2D(nA,vW.xz*${sa.toFixed(4)}).xy,texture2D(nB,q*${sb.toFixed(4)}).xy,rk2)*2.-1.)*1.1;
        normal=normalize((viewMatrix*vec4(normalize(n0+vec3(nm.x,0.,nm.y)),0.)).xyz);`);
    };
    m.customProgramCacheKey = () => ['terr', sa, sb, sc, gainA, gainB, gainC, lumaA, lumaB, lumaC, steep].join();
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
    const m = new T.Mesh(g, mat); m.receiveShadow = true; return m;
  }

  // ---------- plants: instanced leaf cards, bundled in squares so off-screen ones are skipped ----------
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  const leafTex = (a, b, kind = 'leaf') => canvas(256, 256, g => {
    const n = kind === 'grass' ? 110 : 520;
    for (let i = 0; i < n; i++) {
      const r = Math.sqrt(rn()) * 112, q = rn() * 7, x = 128 + Math.cos(q) * r, y = 128 + Math.sin(q) * r;
      if (kind === 'grass') { const bx = rr(30, 226); g.strokeStyle = rn() < .5 ? a : b; g.lineWidth = rr(3, 7); g.beginPath(); g.moveTo(bx, 256); g.quadraticCurveTo(bx + rr(-30, 30), rr(120, 180), bx + rr(-60, 60), rr(10, 150)); g.stroke(); continue; }
      g.save(); g.translate(x, y); g.rotate(rn() * 7); g.fillStyle = rn() < .5 ? a : b; g.beginPath(); g.ellipse(0, 0, rr(7, 15), rr(3, 6.5), 0, 0, 7); g.fill(); g.restore();
    }
  });
  // items: [x, y, z, width, height, shade]. kind 'tree' = crown of crossed cards, 'tuft' = upright blades
  function plants(scene, items, map, tint, { cast = false, tile = 220, glow = .16, tuft = false } = {}) {
    const q = (rx, ry, x, y, z) => new T.PlaneGeometry(1, 1).rotateX(rx).rotateY(ry).translate(x, y, z);
    const parts = tuft ? [q(0, 0, 0, .5, 0), q(0, PI / 2, 0, .5, 0)] : [q(0, .3, 0, 0, 0), q(0, 1.9, .12, .1, -.1), q(-1.35, 0, -.05, .05, .08), q(-.5, 4, .1, -.18, .12), q(.55, 1, -.14, .2, -.05)];
    const G = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) G.setAttribute(k, new T.Float32BufferAttribute(parts.flatMap(p => [...p.toNonIndexed().attributes[k].array]), parts[0].attributes[k].itemSize));
    const P = G.attributes.position, N = G.attributes.normal; for (let i = 0; i < N.count; i++) { const v = new T.Vector3(P.getX(i), P.getY(i) * .6 + .55, P.getZ(i)).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
    const m = new T.MeshLambertMaterial({ map, alphaTest: .42, side: T.DoubleSide, color: hex(tint) });
    m.onBeforeCompile = s => { fix(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 geometryNormal=normal;').replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=diffuseColor.rgb*${glow.toFixed(2)};`); };
    const tiles = new Map(); for (const it of items) { const k = Math.floor(it[0] / tile) + ',' + Math.floor(it[2] / tile); (tiles.get(k) || tiles.set(k, []).get(k)).push(it); }
    const o = new T.Object3D(), c = new T.Color(), depth = cast && new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map, alphaTest: .42, side: T.DoubleSide });
    for (const L of tiles.values()) {
      let cx = 0, cy = 0, cz = 0; for (const it of L) { cx += it[0]; cy += it[1]; cz += it[2]; } cx /= L.length; cy /= L.length; cz /= L.length;
      let R = 0; for (const it of L) R = Math.max(R, Math.hypot(it[0] - cx, it[1] - cy, it[2] - cz) + it[3] + it[4]);
      const g = new T.BufferGeometry(); for (const k in G.attributes) g.setAttribute(k, G.attributes[k]); g.boundingSphere = new T.Sphere(new T.Vector3(cx, cy, cz), R);
      const I = new T.InstancedMesh(g, m, L.length);
      L.forEach(([x, y, z, wd, h, sh], i) => { o.position.set(x, y, z); o.scale.set(wd, h, wd); o.rotation.set(0, rn() * 7, 0); o.updateMatrix(); I.setMatrixAt(i, o.matrix); c.setRGB(sh, sh * rr(.92, 1.08), sh * rr(.85, 1.05)); I.setColorAt(i, c); });
      I.castShadow = cast; I.receiveShadow = false; if (cast) I.customDepthMaterial = depth; scene.add(I);
    }
  }

  // ---------- sky and light ----------
  function sky(w, name, src, az, haze) {
    const im = got[name + '.jpg'], c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'), sh = Math.round((((az / 6.28318 + .5) - src) % 1 + 1) % 1 * c.width); g.drawImage(im, sh, 0); g.drawImage(im, sh - c.width, 0);
    const rgb = [1, 3, 5].map(i => parseInt(haze.slice(i, i + 2), 16)).join(), gr = g.createLinearGradient(0, c.height * .46, 0, c.height * .6); gr.addColorStop(0, `rgba(${rgb},0)`); gr.addColorStop(.28, `rgba(${rgb},1)`); gr.addColorStop(1, `rgba(${rgb},1)`); g.fillStyle = gr; g.fillRect(0, c.height * .46, c.width, c.height);
    const t = new T.CanvasTexture(c); t.mapping = T.EquirectangularReflectionMapping; t.encoding = T.sRGBEncoding; t.wrapS = T.RepeatWrapping; const pm = new T.PMREMGenerator(WORLD.R), env = pm.fromEquirectangular(t).texture; pm.dispose();
    const S = new T.Mesh(new T.SphereGeometry(100, 40, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { m: { value: t } }, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;uniform sampler2D m;void main(){vec3 d=normalize(v);d.y=max(d.y,-.3);gl_FragColor=vec4(pow(textureLod(m,vec2(atan(d.z,d.x)*.1591549+.5,asin(clamp(d.y,-1.,1.))*.3183099+.5),0.).rgb,vec3(2.2)),1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' })); S.renderOrder = -10; S.frustumCulled = false; w.scene.add(S);
    w.sky = S; w.skyTex = t; w.scene.environment = env;
  }
  // sets up the whole look of a map. o: sky, src (sun's place across the sky picture), az, el, sunColor, sun, haze, fog, exposure, shadow [half width, half depth, x, y, z]
  function begin(w, lite, o) {
    seed = 7; buf = {}; col = []; const el = o.el * PI / 180, sun = new T.Vector3(Math.cos(o.az) * Math.cos(el), Math.sin(el), Math.sin(o.az) * Math.cos(el));
    sky(w, o.sky, o.src, o.az, o.haze);
    w.post = true; w.nogi = true; w.grade = o.grade || [1.05, .34]; w.exposure = o.exposure || .8; w.near = o.near || .08; w.far = o.far || 30000; w.cell = 8; w.ownShadow = true; w.startY = undefined;
    const U = REAL.U; U.sunD.value.copy(sun); U.sc.value.setRGB(...(o.rays || [.45, .36, .26])); U.du.value.set(1, 0, 0, 0); U.ly.value.set(0, 1, 0, 0);
    w.scene.fog = new T.FogExp2(hex(o.haze), o.fog);
    const [hw, hd, sx, sy, sz] = o.shadow, far = Math.max(hw, hd);
    const L = new T.DirectionalLight(hex(o.sunColor), o.sun / PI); L.castShadow = true; L.shadow.mapSize.setScalar(lite ? 2048 : 4096); Object.assign(L.shadow.camera, { left: -hw, right: hw, top: hd, bottom: -hd, near: 50, far: far * 4 + 400 }); L.shadow.bias = -.0005; L.shadow.normalBias = o.nbias || .15; L.shadow.autoUpdate = false; L.shadow.needsUpdate = true; w.scene.add(L, L.target); w.light = L; w.sun = sun.clone(); w.sunAt = [sx, sy, sz]; w.sunDist = far * 2 + 100;
    L.target.position.set(sx, sy, sz); L.position.copy(L.target.position).addScaledVector(sun, w.sunDist);
    w.scene.add(new T.HemisphereLight(hex(o.hs || '#cfd8f0'), hex(o.hg || '#7d6a50'), o.hemi ?? .7));
    w.kit.mat('plain', new T.MeshLambertMaterial({ vertexColors: true }));
    return sun;
  }
  // meshes from everything added, collisions handed over, gates placed, birds circling
  function finish(w, mats, map, o = {}) {
    for (const [k, b] of Object.entries(buf)) {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2));
      const me = new T.Mesh(g, mats[k]); me.castShadow = !(mats[k].userData.flat); me.receiveShadow = true; me.name = k; w.scene.add(me);
    }
    buf = {}; for (const c of col) w.kit.col.push(c); col = [];
    // `to` is the way you fly through; y is above the ground unless abs
    w.gates = map.gates.map(q => ({ ...q })); for (const q of w.gates) { q.yaw = Math.atan2(-q.to[0], -q.to[1]) * 180 / PI; q.y = q.abs ? q.y : w.ground.at(q.x, q.z) + q.y; q.abs = 1; } w.gates.forEach((q, i) => WORLD.H.gate(w, q, i));
    const n = o.birds ?? 30, G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, -.9, .28, -.2, -.1, 0, -.35, 0, 0, 0, .1, 0, -.35, .9, .28, -.2], 3)); G.computeVertexNormals();
    const birds = new T.InstancedMesh(G, new T.MeshBasicMaterial({ color: hex('#22222a'), side: T.DoubleSide }), Math.max(1, n)), p = new T.Object3D(); birds.frustumCulled = false; if (n) w.scene.add(birds);
    const [bx, by, bz] = o.birdsAt || [0, 60, 0], B = [...Array(n)].map(() => [rr(25, 180), rr(-10, 40), rr(0, 6.28), rr(.04, .1) * (rn() < .5 ? -1 : 1), rr(.6, 1.2)]);
    w.update = (t, pos, cam) => {
      const s = w.clock ?? t; REAL.U.tm.value = s % 3600; if (o.tick) o.tick(s, cam);
      B.forEach(([r, y, a, v, sc], i) => { const q = a + v * s; p.position.set(bx + Math.cos(q) * r, by + y + Math.sin(s * .7 + i) * 3, bz + Math.sin(q) * r); p.rotation.set(0, -q + (v > 0 ? 0 : PI), 0); p.scale.set(sc, sc * (1 + Math.sin(s * 8 + i * 2.1) * (i % 3 ? 1.6 : .2)), sc); p.updateMatrix(); birds.setMatrixAt(i, p.matrix); }); birds.instanceMatrix.needsUpdate = true;
    };
  }
  return { load, got, hex, rn, rr, vn, fbm, sstep, NOISE, fix, tex, stone, plain, canvas, add, frame, solid, box, cube, wall, archY, archPath, lathe, cyl, cylCol, ball, rock, heights, sample, terrainMat, sheet, leafTex, plants, sky, begin, finish };
})();
