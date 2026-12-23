// The Taj Mahal at sunrise, built from published dimensions (no survey). +x east, +z south (the river is -z), y = metres above the garden.
// The tomb's centre is the origin. Scans (CC0, Poly Haven) are in drone-sim-media/taj/. Inlay bands are drawn here and are decoration, not real script.
const TAJ = (() => {
  const T = THREE, DIR = window.SIM_ASSETS ? 'taj/' : '/drone-sim-media/taj/', got = {};
  let wait = null, col, lite = false, buf, mats;
  const load = () => wait = wait || Promise.all(['marble_d', 'marble_n', 'rwall_d', 'rwall_n', 'rpave_d', 'rpave_n', 'grass_d', 'grass_n', 'sky'].map(n => new Promise((ok, no) => { const i = new Image(); i.onload = () => { got[n] = i; ok(); }; i.onerror = () => no(new Error(n)); i.src = DIR + n + '.jpg'; }))).catch(e => { wait = null; throw e; });
  const hex = h => new T.Color(h).convertSRGBToLinear(), PI = Math.PI;
  let seed = 3; const rn = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rn() * (b - a);
  // sunrise: the sun a little south of east, lighting the faces seen from the garden
  const EL = 17 * PI / 180, AZ = .62, SRC = .6025, sun = new T.Vector3(Math.cos(AZ) * Math.cos(EL), Math.sin(EL), Math.sin(AZ) * Math.cos(EL));

  // ---------- materials ----------
  const LIT = T.ShaderChunk.lights_fragment_begin.replace(/#if \( NUM_HEMI_LIGHTS > 0 \)[\s\S]*?#pragma unroll_loop_end\s*#endif/, '');
  const fix = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', () => LIT).replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', '#ifdef USE_FOG\ngl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,(1.-exp(-fogDensity*fogDensity*fogDepth*fogDepth))*.92);\n#endif\n#include <tonemapping_fragment>'); };
  const tex = (n, srgb) => { const t = new T.Texture(got[n]); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.encoding = T.sRGBEncoding; t.needsUpdate = true; return t; };
  const NOISE = `
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;
  // scanned stone laid on from three sides in world metres. luma: how much of the scan's own colour is dropped
  function stone({ d, n, tint, scale, luma = 0, gain = 1, flat = 0, rough = .8, bump = .8, vary = .12, env = 1 }) {
    const m = new T.MeshStandardMaterial({ roughness: rough, envMapIntensity: env });
    const U = { tA: { value: tex(d, true) }, tB: { value: tex(n) }, tint: { value: hex(tint) } };
    m.onBeforeCompile = s => { fix(s); Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vN;uniform sampler2D tA,tB;uniform vec3 tint;' + NOISE)
        .replace('#include <map_fragment>', `
        vec3 an=abs(normalize(vN));vec2 q=an.y>.6?vW.xz:an.x>an.z?vW.zy:vW.xy;
        vec3 a=pow(texture2D(tA,q*${scale.toFixed(4)}).rgb,vec3(2.2));
        a=mix(a,vec3(dot(a,vec3(.3,.6,.1))),${luma.toFixed(2)});a=mix(a,vec3(.42),${flat.toFixed(2)})*${gain.toFixed(2)};
        float big=fbm(q*.11),fine=fbm(q*1.7);
        diffuseColor.rgb=tint*a*(1.+(big-.5)*${(vary * 2).toFixed(3)}+(fine-.5)*${vary.toFixed(3)});
        float run=smoothstep(.45,.8,fbm(vec2(q.x*1.9,q.y*.12)))*(1.-step(.6,an.y));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.9,.87,.8),run*.55);
        diffuseColor.rgb*=mix(.86,1.,smoothstep(0.,1.4,vW.y+big));`)
        .replace('#include <normal_fragment_maps>', `
        vec2 nm=(texture2D(tB,q*${scale.toFixed(4)}).xy*2.-1.)*${bump.toFixed(2)};
        vec3 wn=normalize(vN),tu=an.y>.6?vec3(1,0,0):an.x>an.z?vec3(0,0,1):vec3(1,0,0),tv=an.y>.6?vec3(0,0,1):vec3(0,1,0);
        if(!gl_FrontFacing)wn=-wn;
        normal=normalize((viewMatrix*vec4(normalize(wn+tu*nm.x+tv*nm.y),0.)).xyz);`);
    };
    m.customProgramCacheKey = () => ['st', scale, luma, gain, flat, bump, vary].join();
    return m;
  }
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const decal = (map, o = {}) => { const m = new T.MeshStandardMaterial(Object.assign({ map, transparent: !!o.alpha, alphaTest: o.alpha ? .25 : 0, roughness: .55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide }, o.p)); m.onBeforeCompile = fix; return m; };
  // inscription-like band: black inlay strokes on white marble
  const script = () => canvas(1024, 128, (g, w, h) => {
    g.fillStyle = '#e9e2d2'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#23211f'; g.lineCap = 'round';
    g.lineWidth = 3; for (const y of [8, h - 8]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let x = 14; x < w - 14; x += rr(16, 30)) {
      g.lineWidth = rr(5, 9); g.beginPath(); g.moveTo(x, rr(22, 46)); g.quadraticCurveTo(x + rr(-6, 6), 70, x + rr(-4, 4), rr(86, 104)); g.stroke();
      g.lineWidth = rr(4, 8); g.beginPath(); g.arc(x + rr(-8, 16), rr(64, 90), rr(8, 17), rr(0, 2), rr(3, 5.6)); g.stroke();
      if (rn() < .6) { g.beginPath(); g.arc(x + rr(0, 12), rr(24, 52), rr(2.5, 4.5), 0, 7); g.fill(); }
    }
  });
  // flowering vines in coloured stone, for the spandrels above the arches and the dado
  const flowers = (w0, h0, n) => canvas(w0, h0, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      let x = rn() * w, y = rn() * h, a = rn() * 7; g.strokeStyle = '#4d6145'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { const b = a + rr(-1.3, 1.3), X = x + Math.cos(b) * 26, Y = y + Math.sin(b) * 26; g.quadraticCurveTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16, X, Y); x = X; y = Y; a = b; g.save(); g.translate(x, y); g.rotate(a + 1.2); g.fillStyle = '#56704a'; g.beginPath(); g.ellipse(9, 0, 10, 4, 0, 0, 7); g.fill(); g.restore(); g.beginPath(); g.moveTo(x, y); }
      const c = ['#9a3a2a', '#b4572b', '#8c2f3a', '#c58a2e'][i % 4]; g.fillStyle = c; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + Math.cos(k * 1.047) * 7, y + Math.sin(k * 1.047) * 7, 6, 3.4, k * 1.047, 0, 7); g.fill(); } g.fillStyle = '#e8c46a'; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill();
    }
  });
  const jali = () => canvas(256, 256, (g, s) => {
    g.fillStyle = '#d9d1bf'; g.fillRect(0, 0, s, s); g.globalCompositeOperation = 'destination-out';
    for (let j = -1; j < 9; j++) for (let i = -1; i < 9; i++) { const x = i * 32 + (j % 2) * 16, y = j * 32; g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos(k * 1.047 + .52) * 13, y + Math.sin(k * 1.047 + .52) * 13); g.fill(); }
    g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#352c22'; g.fillRect(0, 0, s, s);
  });

  // ---------- geometry: everything is merged per material ----------
  function add(m, g, M) {
    if (M) g.applyMatrix4(M); const n = g.index ? g.toNonIndexed() : g; const B = buf[m] || (buf[m] = { p: [], n: [], u: [] });
    const P = n.attributes.position.array, N = n.attributes.normal.array, U = n.attributes.uv.array;
    for (let i = 0; i < P.length; i++) B.p.push(P[i]); for (let i = 0; i < N.length; i++) B.n.push(N[i]); for (let i = 0; i < U.length; i++) B.u.push(U[i]);
  }
  // a local frame: x along the wall, y up, z out of it
  const frame = (x, y, z, yaw) => ({ x, y, z, yaw, c: Math.cos(yaw), s: Math.sin(yaw), M: new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z), p(u, v, d = 0) { return [this.x + u * this.c + d * this.s, this.y + v, this.z - u * this.s + d * this.c]; } });
  const solid = (F, u0, u1, v0, v1, d0, d1) => { if (u1 - u0 < .02 || v1 - v0 < .02) return; const [x, y, z] = F.p((u0 + u1) / 2, (v0 + v1) / 2, (d0 + d1) / 2), w = (u1 - u0) / 2, h = (v1 - v0) / 2, d = Math.abs(d1 - d0) / 2; col.push({ t: 0, x, y, z, w, h, d, c: F.c, s: F.s, r: Math.hypot(w, h, d) }); };
  function box(m, F, u0, u1, v0, v1, d0, d1, hard = true) { const g = new T.BoxGeometry(u1 - u0, v1 - v0, d1 - d0); g.translate((u0 + u1) / 2, (v0 + v1) / 2, (d0 + d1) / 2); add(m, g, F.M); if (hard) solid(F, u0, u1, v0, v1, d0, d1); }
  const WORLDF = frame(0, 0, 0, 0);
  const cube = (m, x0, x1, y0, y1, z0, z1, hard) => box(m, WORLDF, x0, x1, y0, y1, z0, z1, hard);
  // the four-centred pointed arch of the period: height of the soffit at distance u from the middle
  const archY = (o, u) => { const t = Math.min(1, Math.abs(u - o.u) / (o.w / 2)); return o.v + o.sp + (o.ap - o.sp) * (t < .72 ? 1 - .42 * Math.pow(t / .72, 2.3) : .58 * Math.pow(Math.max(0, 1 - Math.pow((t - .72) / .28, 1.7)), .6)); };
  const archPath = o => { const p = new T.Path(), h = o.w / 2; p.moveTo(o.u - h, o.v); for (let i = 0; i <= 28; i++) { const u = o.u - h + o.w * (.5 - .5 * Math.cos(i / 28 * PI)); p.lineTo(u, archY(o, u)); } p.lineTo(o.u + h, o.v); p.lineTo(o.u - h, o.v); return p; };
  // a wall with arched openings, from u0..u1 and v0..v1, its face at depth d and `th` thick
  function wall(m, F, u0, u1, v0, v1, d, th, holes = [], o = {}) {
    const s = new T.Shape(); s.moveTo(u0, v0); s.lineTo(u1, v0); s.lineTo(u1, v1); s.lineTo(u0, v1); s.lineTo(u0, v0);
    for (const h of holes) s.holes.push(archPath(h));
    const g = new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, d - th); add(m, g, F.M);
    if (o.nocol) return;
    const H = [...holes].sort((a, b) => a.u - b.u); let u = u0;
    // collisions: solid columns, and across each opening thin slices that follow the arch; stacked openings are walked bottom up
    const groups = []; for (const h of H) { const g0 = groups.find(q => Math.abs(q[0].u - h.u) < .1); g0 ? g0.push(h) : groups.push([h]); }
    for (const G of groups) {
      const w = Math.max(...G.map(h => h.w)), a = G[0].u - w / 2, b = G[0].u + w / 2; solid(F, u, a, v0, v1, d - th, d); u = b; G.sort((p, q) => p.v - q.v);
      const n = Math.ceil(w / .6);
      for (let i = 0; i < n; i++) { const p = a + i * w / n, q = a + (i + 1) * w / n; let y = v0; for (const h of G) { if (Math.abs((p + q) / 2 - h.u) > h.w / 2) continue; solid(F, p, q, y, h.v, d - th, d); y = Math.min(archY(h, p), archY(h, q)); } solid(F, p, q, y, v1, d - th, d); }
    }
    solid(F, u, u1, v0, v1, d - th, d);
  }
  // a flat picture on a wall
  function panel(m, F, u0, u1, v0, v1, d, rx = 1, ry = 1, flip) { const g = new T.PlaneGeometry(u1 - u0, v1 - v0), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * rx, a.getY(i) * ry); if (flip) g.rotateZ(PI / 2).scale((u1 - u0) / (v1 - v0), (v1 - v0) / (u1 - u0), 1); g.translate((u0 + u1) / 2, (v0 + v1) / 2, d); add(m, g, F.M); }
  // a screen cut to the shape of a pointed arch
  function archPanel(F, h, d) { const g = new T.ShapeGeometry(new T.Shape(archPath(h).getPoints())), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) / 2.4, a.getY(i) / 2.4); g.translate(0, 0, d); add('jali', g, F.M); }
  // the coloured vines in the two corners above an arch
  function spandrel(F, h, d, top) {
    for (const side of [-1, 1]) {
      const s = new T.Shape(); s.moveTo(h.u + side * h.w / 2, h.v + h.sp); for (let i = 0; i <= 14; i++) { const u = h.u + side * h.w / 2 * (1 - i / 14); s.lineTo(u, archY(h, u)); }
      s.lineTo(h.u, top); s.lineTo(h.u + side * h.w / 2, top);
      const g = new T.ShapeGeometry(s), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) / 7, a.getY(i) / 7); g.translate(0, 0, d + .02); add('vine', g, F.M);
    }
  }
  // a band round the outside of an arch, like a picture frame
  function archFrame(F, h, pad, d, t) {
    const L = h.u - h.w / 2 - pad, R = h.u + h.w / 2 + pad, top = h.v + h.ap + pad;
    panel('script', F, L - t, L, h.v, top, d + .03, (top - h.v) / (t * 8), 1, true); panel('script', F, R, R + t, h.v, top, d + .03, (top - h.v) / (t * 8), 1, true);
    panel('script', F, L - t, R + t, top, top + t, d + .03, (R - L) / (t * 8), 1);
  }
  const lathe = (m, pts, x, y, z, seg = 40) => { const g = new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg); g.translate(x, y, z); add(m, g); };
  const cylCol = (x, y0, z, r, h) => col.push({ t: 1, x, y: y0 + h / 2, z, w: r, h: h / 2, r: Math.hypot(r, h / 2) });
  const cyl = (m, x, y0, z, r0, r1, h, seg = 16, hard = true) => { const g = new T.CylinderGeometry(r1, r0, h, seg); g.translate(x, y0 + h / 2, z); add(m, g); if (hard) cylCol(x, y0, z, Math.max(r0, r1), h); };
  // onion dome of radius r, standing on y, with its lotus crown and gilded finial
  function dome(m, x, y, z, r, seg = 48, finial = true, hard = true) {
    const P = [[1, 0], [1.045, .09], [1.105, .24], [1.13, .42], [1.11, .6], [1.035, .8], [.91, 1.0], [.74, 1.18], [.53, 1.34], [.33, 1.47], [.17, 1.57], [.08, 1.66], [.03, 1.72]];
    const C = new T.SplineCurve(P.map(p => new T.Vector2(p[0] * r, p[1] * r))).getPoints(48); lathe(m, C.map(v => [v.x, v.y]), x, y, z, seg);
    lathe('marble', [[r * 1.02, -r * .07], [r * 1.07, -r * .02], [r * 1.02, r * .02]], x, y, z, seg);
    if (hard) for (let i = 0; i < 6; i++) { const k = i * .28, q = P.reduce((a, p) => Math.abs(p[1] - k - .14) < Math.abs(a[1] - k - .14) ? p : a); cylCol(x, y + k * r, z, q[0] * r, .28 * r); }
    if (!finial) return;
    const t = y + r * 1.5; lathe('marble', [[r * .3, 0], [r * .4, r * .09], [r * .2, r * .13], [r * .13, r * .23], [r * .06, r * .25]], x, t, z, seg);
    lathe('gold', [[r * .03, 0], [r * .04, r * .12], [r * .13, r * .2], [r * .04, r * .28], [r * .1, r * .38], [r * .03, r * .46], [r * .065, r * .54], [r * .018, r * .6], [r * .012, r * .84], [.01, r * .95]], x, t + r * .22, z, 16);
    if (hard) cylCol(x, t, z, r * .1, r * 1.15);
  }
  // open eight-sided pavilion: columns, arches between them, eave and dome
  function chhatri(x, y, z, R, H, o = {}) {
    const stoneM = o.m || 'marble', hard = o.hard !== false;
    cyl(stoneM, x, y, z, R * 1.16, R * 1.12, R * .14, 8, hard);
    const y0 = y + R * .14, side = 2 * R * Math.sin(PI / 8);
    for (let i = 0; i < 8; i++) {
      const a = (i + .5) * PI / 4, px = x + Math.sin(a) * R, pz = z + Math.cos(a) * R;
      cyl(stoneM, px, y0, pz, R * .065, R * .055, H, 8, hard);
      const b = i * PI / 4, F = frame(x + Math.sin(b) * R * Math.cos(PI / 8), y0, z + Math.cos(b) * R * Math.cos(PI / 8), b);
      wall(stoneM, F, -side / 2, side / 2, H * .62, H, R * .045, R * .09, [{ u: 0, v: H * .62 - .01, w: side - R * .13, sp: .01, ap: H * .3 }], { nocol: true });
      if (hard) solid(F, -side / 2, side / 2, H * .93, H, -R * .05, R * .05);
    }
    lathe(stoneM, [[R * .9, 0], [R * 1.5, -R * .06], [R * 1.52, 0], [R * 1.02, R * .2], [R * .98, R * .34], [0, R * .34]], x, y0 + H, z, 8);
    if (hard) cylCol(x, y0 + H - .1, z, R * 1.3, R * .36);
    dome(o.d || 'dome', x, y0 + H + R * .34, z, R * .82, 24, true, hard);
  }
  const guldasta = (x, y, z, h, r) => { cyl('marble', x, y, z, r, r * .9, h, 8); lathe('marble', [[r * .9, 0], [r * 1.9, r * 1.2], [r * 1.5, r * 2.4], [r * .5, r * 3.6], [0, r * 4]], x, y + h, z, 12); lathe('gold', [[r * .25, 0], [r * .7, r * .7], [r * .2, r * 1.4], [.01, r * 3]], x, y + h + r * 3.8, z, 8); };

  // ---------- the tomb ----------
  const PY = 7.8, S = 28.45, CH = 9.5, RF = PY + 24, PT = PY + 32.5;
  function tomb() {
    const FL = PY;
    for (let k = 0; k < 4; k++) {
      const F = frame(Math.sin(k * PI / 2) * S, FL, Math.cos(k * PI / 2) * S, k * PI / 2);
      // the great arch in its tall frame
      const big = { u: 0, v: 0, w: 14.2, sp: 16.5, ap: 25.6 }, open = k === 0 || k === 2;
      wall('marble', F, -11.5, 11.5, 0, PT - FL, 1.1, 1.7, [big]);
      spandrel(F, big, 1.1, big.ap + 1.1); archFrame(F, big, 1.3, 1.1, 1.25);
      // inside the recess: walls, half vault and the screens with the door
      for (const e of [-1, 1]) { box('marble', F, e * 7.1 - (e < 0 ? .5 : 0), e * 7.1 + (e > 0 ? .5 : 0), 0, 26, -6.4, -.5); }
      box('marble', F, -7.6, 7.6, 25.7, 26.6, -6.4, -.5);
      const door = { u: 0, v: 0, w: 4.6, sp: 4.6, ap: 7.4 }, niche = [{ u: -4.9, v: 1.4, w: 2.7, sp: 3.4, ap: 5.4 }, { u: 4.9, v: 1.4, w: 2.7, sp: 3.4, ap: 5.4 }], upper = [{ u: 0, v: 10.5, w: 7.6, sp: 5.6, ap: 10.6 }, { u: -5.4, v: 10.5, w: 2.4, sp: 3.2, ap: 5 }, { u: 5.4, v: 10.5, w: 2.4, sp: 3.2, ap: 5 }];
      wall('marble', F, -7.1, 7.1, 0, 26, -6, .9, [...(open ? [door] : []), ...niche, ...upper]);
      for (const h of [...niche, ...upper]) { panel('jali', F, h.u - h.w / 2 - .1, h.u + h.w / 2 + .1, h.v - .1, h.v + h.ap + .1, -6.75, h.w / 1.8, (h.ap + .2) / 1.8); solid(F, h.u - h.w / 2, h.u + h.w / 2, h.v, h.v + h.ap, -6.95, -6.7); spandrel(F, h, -6, h.v + h.ap + .35); }
      if (!open) { panel('jali', F, -2.4, 2.4, 0, 7.5, -5.98, 2.6, 4); }
      archFrame(F, door, .35, -6, .55);
      panel('vine', F, -7.1, -2.9, .15, 1.25, -5.97, .7, .16); panel('vine', F, 2.9, 7.1, .15, 1.25, -5.97, .7, .16);
      // the two small arches, one above the other, either side of the frame
      for (const e of [-1, 1]) {
        const a = e < 0 ? -(S - CH) : 11.5, b = e < 0 ? -11.5 : S - CH, c = (a + b) / 2;
        const two = [{ u: c, v: .7, w: 5.2, sp: 6.4, ap: 9.6 }, { u: c, v: 12.4, w: 5.2, sp: 6.4, ap: 9.6 }];
        wall('marble', F, a, b, 0, RF - FL, 0, 1, two);
        for (const h of two) { spandrel(F, h, 0, h.v + h.ap + .7); wall('marble', F, a, b, h.v - .3, h.v + h.ap + .3, -2.6, .5, [], { nocol: true }); archPanel(F, { u: c, v: h.v + .1, w: 3.2, sp: 4.4, ap: 6.4 }, -2.57); for (const s of [-1, 1]) box('marble', F, c + s * 2.6 - (s < 0 ? .4 : 0), c + s * 2.6 + (s > 0 ? .4 : 0), h.v, h.v + h.ap, -2.6, -.9, false); box('marble', F, a, b, h.v - .25, h.v, -2.6, .25); solid(F, c - 2.6, c + 2.6, h.v, h.v + h.ap, -3, -2.6); }
        panel('script', F, a, b, RF - FL - 1.5, RF - FL - .7, .02, (b - a) / 6, 1);
      }
      // parapet, crown of the frame and the pinnacles
      for (let u = -11; u <= 11; u += 1.1) box('marble', F, u - .28, u + .28, PT - FL, PT - FL + .85, .5, 1.05, false);
      for (const u of [-11.5, 11.5]) { const [x, , z] = F.p(u, 0, 1.0); guldasta(x, FL, z, PT - FL + 3.2, .32); }
      for (let u = -(S - CH) + 1; u <= S - CH - 1; u += 1.2) if (Math.abs(u) > 12) box('marble', F, u - .3, u + .3, RF - FL, RF - FL + .9, -.6, -.1, false);
      // corner face
      const a = k * PI / 2 + PI / 4, r = (2 * S - CH) / Math.SQRT2, G = frame(Math.sin(a) * r, FL, Math.cos(a) * r, a), hw = CH / Math.SQRT2;
      const two = [{ u: 0, v: .7, w: 7.4, sp: 6.2, ap: 9.8 }, { u: 0, v: 12.4, w: 7.4, sp: 6.2, ap: 9.8 }];
      wall('marble', G, -hw, hw, 0, RF - FL, 0, 1, two);
      for (const h of two) { spandrel(G, h, 0, h.v + h.ap + .7); archFrame(G, h, .3, 0, .4); wall('marble', G, -4.2, 4.2, h.v - .2, h.v + h.ap + .2, -2.8, .5, [], { nocol: true }); archPanel(G, { u: 0, v: h.v + .1, w: 4.4, sp: 4.6, ap: 7.2 }, -2.77); box('marble', G, -4, 4, h.v - .25, h.v, -2.8, .2); for (const s of [-1, 1]) box('marble', G, s * 3.7 - (s < 0 ? .5 : 0), s * 3.7 + (s > 0 ? .5 : 0), h.v, h.v + h.ap, -2.8, -.9, false); solid(G, -3.7, 3.7, h.v, h.v + h.ap, -3.2, -2.8); }
      for (let u = -hw + .6; u < hw; u += 1.2) box('marble', G, u - .3, u + .3, RF - FL, RF - FL + .9, -.6, -.1, false);
      for (const u of [-hw, hw]) { const [x, , z] = G.p(u, 0, 0); guldasta(x, FL, z, RF - FL + 2.6, .42); }
    }
    // roof, with the plan of the chamfered square
    const oct = [[S - CH, S - .9], [S - .9, S - CH], [S - .9, -(S - CH)], [S - CH, -(S - .9)], [-(S - CH), -(S - .9)], [-(S - .9), -(S - CH)], [-(S - .9), S - CH], [-(S - CH), S - .9]];
    { const s = new T.Shape(oct.map(p => new T.Vector2(...p))), g = new T.ExtrudeGeometry(s, { depth: .8, bevelEnabled: false }); g.rotateX(PI / 2); g.translate(0, RF, 0); add('marble', g); cube('marble', -18, 18, RF - .8, RF, -S + 6, S - 6, true); for (const e of [-1, 1]) { cube('marble', e * 18 - 0, e * (S - .9), RF - .8, RF, -S + CH, S - CH, true); cube('marble', -(S - CH), S - CH, RF - .8, RF, e > 0 ? S - 6 : -(S - .9), e > 0 ? S - .9 : -(S - 6), true); } }
    // drum, great dome and the four pavilions round it
    cyl('marble', 0, RF, 0, 11.6, 11.3, 10.6, 64); for (const [y, r] of [[RF + .2, 11.9], [RF + 8.6, 11.55]]) lathe('marble', [[r - .5, 0], [r, .35], [r - .5, .7]], 0, y, 0, 64);
    { const g = new T.CylinderGeometry(11.42, 11.42, 1.1, 64, 1, true), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * 8); g.translate(0, RF + 7.7, 0); add('script', g); }
    dome('dome', 0, RF + 10.6, 0, 11.3, 72);
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) chhatri(x * 17.2, RF, z * 17.2, 4.3, 5.2);
    // the burial chamber, entered through the south and north doors (the lap flies through it)
    const IN = 10, H = 17;
    for (const e of [-1, 1]) {
      const z0 = e > 0 ? IN : -(S - 6.9), z1 = e > 0 ? S - 6.9 : -IN;
      for (const s of [-1, 1]) cube('marble', s > 0 ? 2.5 : -3.3, s > 0 ? 3.3 : -2.5, FL, FL + 8, z0, z1); cube('marble', -3.3, 3.3, FL + 7.6, FL + 8.4, z0, z1);
      const F = frame(0, FL, e * IN, e > 0 ? PI : 0); wall('marble', F, -IN, IN, 0, H, .3, .6, [{ u: 0, v: 0, w: 4.8, sp: 4.8, ap: 7.6 }]); archFrame(F, { u: 0, v: 0, w: 4.8, sp: 4.8, ap: 7.6 }, .35, .3, .5);
      const G = frame(e * IN, FL, 0, -e * PI / 2), arches = [{ u: 0, v: 1.2, w: 5, sp: 5, ap: 8.2 }, { u: -6.6, v: 1.2, w: 3, sp: 4, ap: 6.4 }, { u: 6.6, v: 1.2, w: 3, sp: 4, ap: 6.4 }];
      wall('marble', G, -IN, IN, 0, H, .3, .4, arches, { nocol: true }); solid(G, -IN, IN, 0, H, -.3, .3);
      for (const h of arches) { panel('jali', G, h.u - h.w / 2, h.u + h.w / 2, h.v, h.v + h.ap, -.05, h.w / 1.6, h.ap / 1.6); spandrel(G, h, .3, h.v + h.ap + .5); }
      panel('vine', G, -IN, IN, .1, 1.1, .33, 3, .16);
    }
    cube('marble', -IN, IN, FL + H, FL + H + .5, -IN, IN);
    for (let z = -S + 6; z < S - 6; z += 2) for (let x = -(Math.abs(z) < IN ? IN : 3.3); x < (Math.abs(z) < IN ? IN : 3.3); x += 2) cube((Math.round(x / 2) + Math.round(z / 2)) % 2 ? 'marble' : 'inlaid', x, Math.min(x + 2, Math.abs(z) < IN ? IN : 3.3), FL - .1, FL + .03, z, z + 2, false);
    // the octagonal screen and the two cenotaphs
    for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8; if (i === 0 || i === 3 || i === 4 || i === 7) continue; const F = frame(Math.sin(a) * 6.6, FL, Math.cos(a) * 6.6, a); panel('jali', F, -2.5, 2.5, .15, 2.1, 0, 3.6, 1.4); box('marble', F, -2.55, 2.55, 2.1, 2.3, -.12, .12); solid(F, -2.5, 2.5, 0, 2.1, -.08, .08); }
    for (const [x, sc] of [[0, 1], [-2.5, 1.12]]) { cube('marble', x - .9 * sc, x + .9 * sc, FL, FL + .45, -1.8 * sc, 1.8 * sc); cube('inlaid', x - .55 * sc, x + .55 * sc, FL + .45, FL + 1.1, -1.25 * sc, 1.25 * sc); cube('marble', x - .28 * sc, x + .28 * sc, FL + 1.1, FL + 1.35, -.8 * sc, .8 * sc); }
    cyl('gold', 0, FL + 11, 0, .5, .15, .9, 12, false); cyl('dark', 0, FL + 11.9, 0, .03, .03, H - 11.9, 6, false);
  }
  // marble platform with its blind arches and the two stairs on the garden side
  function plinth() {
    const P = 47.75;
    cube('marble', -P, P, 1.2, PY - .4, -P, P); cube('marble', -P - .35, P + .35, PY - .4, PY, -P - .35, P + .35);
    for (let i = 0; i < 4; i++) { const F = frame(Math.sin(i * PI / 2) * P, 1.2, Math.cos(i * PI / 2) * P, i * PI / 2); for (let u = -P + 6.5; u <= P - 6; u += 4.1) { if (i === 0 && Math.abs(u) < 13) continue; const h = { u, v: .5, w: 2.9, sp: 3, ap: 4.7 }; wall('marble', F, u - 1.75, u + 1.75, .25, 5.6, .18, .18, [h], { nocol: true }); } panel('vine', F, -P, P, 5.65, 6.15, .2, 30, .09); }
    for (const e of [-1, 1]) for (let i = 0; i < 22; i++) cube('marble', e > 0 ? 2.5 + i * .42 : -2.5 - (i + 1) * .42, e > 0 ? 2.5 + (i + 1) * .42 : -2.5 - i * .42, 1.2, PY - i * .3, P, P + 3.2);
    for (let x = -P; x < P; x += 3) for (let z = -P; z < P; z += 3) if (Math.max(Math.abs(x), Math.abs(z)) > 26 && (Math.round(x / 3) + Math.round(z / 3)) % 2) cube('inlaid', x, x + 3, PY - .1, PY + .012, z, z + 3, false);
  }
  function minarets() {
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = sx * 46.2, z = sz * 46.2, H = 33;
      cyl('marble', x, PY, z, 3.5, 3.4, 1.1, 8);
      const rad = v => 2.85 - .85 * v / H;
      for (let i = 0; i < 3; i++) { const a = 1 + i * (H - 1) / 3, b = 1 + (i + 1) * (H - 1) / 3; cyl('minaret', x, PY + a, z, rad(a), rad(b), b - a, 32);
        const r = rad(b), y = PY + b; lathe('marble', [[r, -1.3], [r + .25, -.9], [r + .35, -.55], [r + 1.0, -.1], [r + 1.05, .1], [r, .1]], x, y, z, 32); cylCol(x, y - .5, z, r + 1.05, .65);
        for (let k = 0; k < 24; k++) { const q = k / 24 * 2 * PI; cyl('marble', x + Math.sin(q) * (r + .95), y + .1, z + Math.cos(q) * (r + .95), .055, .055, .95, 6, false); }
        lathe('marble', [[r + .9, 1.02], [r + 1.02, 1.08], [r + .9, 1.14]], x, y, z, 32); cylCol(x, y + .95, z, r + .98, .2);
      }
      chhatri(x, PY + H + .1, z, 2.1, 3.1);
    }
  }
  // ---------- mosque (west) and its twin, the guest house (east) ----------
  function hall(cx) {
    const face = cx < 0 ? PI / 2 : -PI / 2, y = 1.2, D = 12, W = 28, H = 14;
    const F = frame(cx + (cx < 0 ? D : -D), y, 0, face);
    const main = { u: 0, v: 0, w: 10, sp: 8.5, ap: 13 }, side = [-18.5, -10.5, 10.5, 18.5].map(u => ({ u, v: 0, w: 5.6, sp: 5.4, ap: 8.4 }));
    wall('red', F, -8, 8, 0, 19.5, .8, 1.6, [main]); spandrel(F, main, .8, main.ap + 1); archFrame(F, main, 1.1, .8, .8);
    for (const e of [-1, 1]) { const holes = side.filter(h => h.u * e > 0); wall('red', F, e < 0 ? -W : 8, e < 0 ? -8 : W, 0, H, 0, 1.1, holes); for (const h of holes) { spandrel(F, h, 0, h.v + h.ap + .8); archFrame(F, h, .45, 0, .4); } }
    wall('red', F, -W, W, 0, H, -2 * D + 1, 1, []);
    for (const e of [-1, 1]) { const G = frame(cx, y, e * W, e > 0 ? 0 : PI), door = { u: 0, v: 0, w: 7, sp: 5.6, ap: 8.8 }; wall('red', G, -D, D, 0, H, 0, 1, [door]); spandrel(G, door, 0, 9.6); archFrame(G, door, .5, 0, .5);
      for (const s of [-1, 1]) { const x = cx + s * D, z = e * W; cyl('red', x, y, z, 1.7, 1.6, 16.5, 8); chhatri(x, y + 16.5, z, 1.7, 2.4, { m: 'red', d: 'dome' }); } }
    box('red', F, -W, W, H, H + .6, -2 * D, .25); for (let u = -W + .7; u < W; u += 1.3) if (Math.abs(u) > 8.3) box('red', F, u - .3, u + .3, H + .6, H + 1.7, -.3, .15, false);
    for (let u = -7.5; u <= 7.5; u += 1.2) box('red', F, u - .3, u + .3, 19.5, 20.5, .2, .7, false);
    for (const u of [-8, 8]) { const [x, , z] = F.p(u, 0, .7); guldasta(x, y, z, 21.5, .3); }
    for (const [z, r] of [[0, 6.6], [-17, 4.6], [17, 4.6]]) { cyl('red', cx, y + H + .6, z, r * 1.04, r, 2.6, 32); dome('dome', cx, y + H + 3.2, z, r, 40); }
    // pool where worshippers wash
    cube('red', F.p(0, 0, 11)[0] - 6, F.p(0, 0, 11)[0] + 6, 1.2, 1.5, -9, 9, false);
  }
  // ---------- the great gate at the south end of the garden ----------
  function gateway() {
    const z0 = 362, z1 = 392, H = 22, arch = { u: 0, v: 0, w: 10, sp: 10, ap: 16 };
    for (const [z, yaw] of [[z1, 0], [z0, PI]]) {
      const F = frame(0, 0, z, yaw);
      wall('red', F, -11, 11, 0, 30, 1, 2, [arch]); spandrel(F, arch, 1, 17.4); archFrame(F, arch, 1.3, 1, 1.2);
      for (const e of [-1, 1]) { const a = e < 0 ? -19 : 11, b = e < 0 ? -11 : 19, c = (a + b) / 2, two = [{ u: c, v: .6, w: 5.4, sp: 6, ap: 9 }, { u: c, v: 11.5, w: 5.4, sp: 6, ap: 9 }]; wall('red', F, a, b, 0, H, 0, .9, two); wall('red', F, a, b, 0, H, -2.6, .4, [], { nocol: true }); solid(F, a, b, 0, H, -3, -2.6); for (const h of two) { spandrel(F, h, 0, h.v + h.ap + .7); archFrame(F, h, .3, 0, .35); archPanel(F, { u: c, v: h.v + .1, w: 3.4, sp: 4.2, ap: 6.2 }, -2.57); } }
      for (let i = 0; i < 11; i++) chhatri(-9 + i * 1.8, 30, z - (yaw ? -0.2 : .2), .72, 1.3, { hard: false });
      solid(F, -10, 10, 30, 33, -1, .6);
      for (const u of [-11, 11]) { const [x, , pz] = F.p(u, 0, 1); guldasta(x, 0, pz, 32.5, .35); }
    }
    // the passage and its ceiling, then roof and corner towers
    for (const e of [-1, 1]) { cube('red', e > 0 ? 6 : -11, e > 0 ? 11 : -6, 0, 21, z0 + 2, z1 - 2); cube('red', e > 0 ? 11 : -19, e > 0 ? 19 : -11, H - .5, H, z0, z1); cube('red', e * 19 - .5, e * 19 + .5, 0, H, z0, z1); }
    cube('red', -6, 6, 19, 30, z0 + 2, z1 - 2);
    for (const x of [-19, 19]) for (const z of [z0, z1]) { cyl('red', x, 0, z, 2.6, 2.4, 25, 8); chhatri(x, 25, z, 2.5, 3.4, { m: 'red', d: 'dome' }); }
  }
  // ---------- ground, garden, walls, river ----------
  const PW = .2;   // pool surface
  const pools = [[-3, 3, 66, 194], [-3, 3, 218, 345], [-13, 13, 194, 218], [-120, -13, 203, 209], [13, 120, 203, 209]];
  function grounds() {
    // the river terrace with its red retaining wall, and the flags on top
    cube('pave', -152, 152, -9, 1.2, -62, 56);
    { const F = frame(0, -8, -62, PI); for (let u = -148; u <= 148; u += 5.4) wall('red', F, u - 2.4, u + 2.4, .5, 8.4, .25, .25, [{ u, v: 1.2, w: 3.2, sp: 3.8, ap: 5.8 }], { nocol: true }); box('red', F, -152, 152, 8.6, 9.4, 0, .6, false); box('red', F, -152, 152, 9.2, 10.2, -.2, .15); }
    for (const x of [-148, 148]) { cyl('red', x, -8, -58, 5.2, 5, 17, 8); chhatri(x, 9, -58, 4, 4.6, { m: 'red', d: 'dome' }); }
    // steps up from the garden
    for (let i = 0; i < 4; i++) cube('pave', -14, 14, 0, 1.2 - i * .3, 56 + i * .5, 56.5 + i * .5);
    // walks: red stone beside every channel and round the four lawns
    const walk = (x0, x1, z0, z1) => cube('pave', x0, x1, -.2, .06, z0, z1, false);
    for (const e of [-1, 1]) { walk(e > 0 ? 3.5 : -13, e > 0 ? 13 : -3.5, 58, 193); walk(e > 0 ? 3.5 : -13, e > 0 ? 13 : -3.5, 219, 358); walk(e > 0 ? 141 : -149, e > 0 ? 149 : -141, 58, 358); }
    walk(-149, 149, 196, 202.5); walk(-149, 149, 209.5, 216); walk(-149, 149, 57.6, 65); walk(-149, 149, 346, 362);
    // lawn beds edged in stone
    for (const x of [-77, 77]) for (const z of [130.5, 281]) { walk(x - 64, x + 64, z - 2, z + 2); walk(x - 2, x + 2, z - 64, z + 64); }
    for (const [x0, x1, z0, z1] of pools) {
      cube('marble', x0 - .5, x0, -.1, PW + .14, z0, z1); cube('marble', x1, x1 + .5, -.1, PW + .14, z0, z1); if (x1 - x0 < 30) { cube('marble', x0 - .5, x1 + .5, -.1, PW + .14, z0 - .5, z0); cube('marble', x0 - .5, x1 + .5, -.1, PW + .14, z1, z1 + .5); }
    }
    // the raised marble tank in the middle
    for (const [x0, x1, z0, z1] of [[-15, -13, 192, 220], [13, 15, 192, 220], [-13, 13, 192, 194], [-13, 13, 218, 220]]) cube('marble', x0, x1, 0, .14, z0, z1, false);
    for (let z = 72; z < 345; z += 5.2) if (z < 190 || z > 222) { cyl('marble', 0, 0, z, .24, .1, .5, 8, false); cyl('dark', 0, .5, z, .05, .05, .06, 6, false); }
    // garden walls, pierced with niches, and corner pavilions
    for (const e of [-1, 1]) { cube('red', e * 152 - .8, e * 152 + .8, -1, 6.5, 56, 392); const F = frame(e * 151.2, 0, 224, -e * PI / 2); for (let u = -162; u <= 162; u += 4.6) wall('red', F, u - 1.9, u + 1.9, .4, 5.4, .14, .14, [{ u, v: 1, w: 2.4, sp: 2.4, ap: 3.8 }], { nocol: true }); for (let u = -167; u < 167; u += 1.5) box('red', F, u - .35, u + .35, 6.5, 7.4, -.9, -.3, false); for (const z of [58, 209, 390]) { cyl('red', e * 152, 0, z, 4.2, 4, 9, 8); chhatri(e * 152, 9, z, 3.6, 4.4, { m: 'red', d: 'dome' }); } cube('red', e > 0 ? 21 : -152, e > 0 ? 152 : -21, -1, 6.5, 389, 391); }
  }
  // ---------- planting ----------
  function leafTex(a, b, blade) { return canvas(128, 128, g => { g.clearRect(0, 0, 128, 128); for (let i = 0; i < 420; i++) { const r = Math.sqrt(rn()) * 58, q = rn() * 7, x = 64 + Math.cos(q) * r, y = 64 + Math.sin(q) * r; g.save(); g.translate(x, y); g.rotate(blade ? -PI / 2 + rr(-.4, .4) : rn() * 7); g.fillStyle = rn() < .5 ? a : b; g.beginPath(); g.ellipse(0, 0, rr(3.5, 7), rr(1.3, 2.8), 0, 0, 7); g.fill(); g.restore(); } }); }
  function planting(scene) {
    const C = [], B = [], F = [], o = new T.Object3D(), col3 = new T.Color();
    const push = (L, x, y, z, s, h, shade) => L.push([x, y, z, s, h, shade]);
    const cypress = (x, z, H) => { const n = lite ? 34 : 110; for (let i = 0; i < n; i++) { const t = i / n, a = i * 2.4, r = H * .11 * Math.sin(Math.min(1, t * 1.15 + .08) * PI * .93) + .1; push(C, x + Math.sin(a) * r * .55, .5 + t * H, z + Math.cos(a) * r * .55, r * 2.1 + .25, 1.5, .55 + t * .5 + rr(-.1, .1)); } cylCol(x, 0, z, H * .09, H * .95); };
    const tree = (x, z, H, L, ground = 0) => { const n = lite ? 26 : 90; for (let i = 0; i < n; i++) { const u = rn() * 2 - 1, a = rn() * 7, q = Math.cbrt(rn()), k = Math.sqrt(1 - u * u) * q; push(L, x + Math.cos(a) * k * H * .42, ground + H * .68 + u * q * H * .3, z + Math.sin(a) * k * H * .42, H * rr(.16, .26), 1, .6 + u * .3 + rr(-.12, .12)); } cyl('bark', x, ground, z, H * .035, H * .02, H * .55, 7); col.push({ t: 2, x, y: ground + H * .68, z, w: H * .27, r: H * .27 }); };
    for (const x of [-9.5, 9.5]) for (let z = 74; z < 345; z += 9.5) if (z < 188 || z > 224) cypress(x, z, rr(5.5, 7));
    for (const x of [-138, -16.5, 16.5, 138]) for (let z = 78; z < 342; z += 14) if (Math.abs(z - 206) > 18 && Math.abs(x) > 100) cypress(x, z, rr(5, 8));
    for (const x of [-77, 77]) for (const z of [130.5, 281]) for (let i = 0; i < (lite ? 16 : 30); i++) { const px = x + rr(-56, 56), pz = z + rr(-56, 56); if (Math.abs(px - x) < 7 || Math.abs(pz - z) < 7 || Math.abs(px) < 30) continue; tree(px, pz, rr(5, 9.5), B); }
    // flower beds along the walks
    for (const x of [-15, 15]) for (let z = 68; z < 343; z += lite ? 2.4 : .9) if (Math.abs(z - 206) > 16) push(F, x + rr(-1, 1), rr(.15, .35), z + rr(-.4, .4), rr(.6, 1), 1, rr(.7, 1.1));
    // outside the walls and across the river
    for (let i = 0; i < (lite ? 120 : 360); i++) { const e = rn() < .5 ? -1 : 1; tree(e * rr(162, 290), rr(-30, 440), rr(8, 14), B, -1); }
    for (let i = 0; i < (lite ? 120 : 420); i++) { const x = rr(-420, 420), z = rr(-330, -225) - Math.abs(x) * .03; tree(x, z, rr(7, 13), B, -7.4); }
    const make = (L, map, tint, cast) => {
      const g = new T.PlaneGeometry(1, 1), g2 = g.clone().rotateY(PI / 2), g3 = g.clone().rotateX(-PI / 2), G = new T.BufferGeometry();
      for (const k of ['position', 'normal', 'uv']) G.setAttribute(k, new T.Float32BufferAttribute([g, g2, g3].flatMap(q => [...q.toNonIndexed().attributes[k].array]), g.attributes[k].itemSize));
      const N = G.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0);
      const m = new T.MeshLambertMaterial({ map, alphaTest: .45, side: T.DoubleSide, color: hex(tint) });
      m.onBeforeCompile = s => { fix(s); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.20,.20,.10);'); };
      const I = new T.InstancedMesh(G, m, L.length); L.forEach(([x, y, z, s, h, sh], i) => { o.position.set(x, y, z); o.scale.set(s, s * h, s); o.rotation.set(rr(-.15, .15), rn() * 7, rr(-.15, .15)); o.updateMatrix(); I.setMatrixAt(i, o.matrix); col3.setRGB(sh, sh, sh); I.setColorAt(i, col3); });
      I.castShadow = cast; I.receiveShadow = true; I.frustumCulled = false; if (cast) I.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map, alphaTest: .45, side: T.DoubleSide }); scene.add(I);
    };
    make(C, leafTex('#2d4a27', '#41602f', true), '#c8d8b8', true); make(B, leafTex('#45672c', '#6a8a3c'), '#dfe8cc', true); make(F, leafTex('#b5472f', '#4f7032'), '#ffffff', false);
  }
  // ---------- water ----------
  const uTime = { value: 0 };
  function waterMat(sky, mirror) {
    return new T.ShaderMaterial({ fog: true, uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { sunD: { value: sun.clone() }, sunC: { value: hex('#ffc27a') }, deep: { value: hex(mirror ? '#14241c' : '#3b3a2a') }, skyK: { value: 1 } }]),
      vertexShader: `varying vec3 vW;varying vec4 vM;uniform mat4 tm4;
      #include <fog_pars_vertex>
      void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vM=tm4*w;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
      fragmentShader: `varying vec3 vW;varying vec4 vM;uniform sampler2D sky,refl;uniform float tm,has,skyK;uniform vec3 sunD,sunC,deep;
      #include <common>
      #include <fog_pars_fragment>
      ${NOISE}
      void main(){float D=length(cameraPosition-vW);vec3 V=normalize(cameraPosition-vW);vec2 p=vW.xz;
        float k=${mirror ? '.012' : '.075'}*exp(-D/900.);
        vec2 n=vec2(fbm(p*${mirror ? '1.3' : '.16'}+vec2(tm*.21,tm*.07))-.5,fbm(p*${mirror ? '1.5' : '.19'}-vec2(tm*.11,tm*.17))-.5)*k*2.;
        vec3 N=normalize(vec3(n.x,1.,n.y));vec3 R=reflect(-V,N);R.y=abs(R.y)+.004;R=normalize(R);
        vec3 r=pow(texture2D(sky,vec2(atan(R.z,R.x)*.1591549+.5,asin(R.y)*.3183099+.5)).rgb,vec3(2.2))*skyK;
        if(has>.5)r=texture2DProj(refl,vM+vec4(n*vM.w*1.4,0.,0.)).rgb;
        float F=.06+.94*pow(1.-max(dot(N,V),0.),4.);
        vec3 c=mix(deep,r,clamp(F*${mirror ? '1.45+.18' : '1.'},0.,.93));
        c+=sunC*pow(max(dot(R,sunD),0.),600.)*5.;
        gl_FragColor=vec4(c,1.);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,(1.-exp(-fogDensity*fogDensity*fogDepth*fogDepth))*.92);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }` });
  }
  function water(w) {
    const mk = mirror => { const m = waterMat(null, mirror); Object.assign(m.uniforms, { sky: { value: w.skyTex }, refl: { value: null }, has: { value: 0 }, tm: uTime, tm4: { value: new T.Matrix4() } }); return m; };
    const pm = mk(true), rm = mk(false), meshes = [];
    for (const [x0, x1, z0, z1] of pools) { const q = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2), pm); q.position.set((x0 + x1) / 2, PW, (z0 + z1) / 2); w.scene.add(q); meshes.push(q); }
    const river = new T.Mesh(new T.PlaneGeometry(1800, 150).rotateX(-PI / 2), rm); river.position.set(0, -8, -137); w.scene.add(river);
    // a mirror view of the scene for the pools, drawn only where the finishing passes run
    let rt = null; const cam2 = new T.PerspectiveCamera(), plane = new T.Plane(), q4 = new T.Vector4(), clip = new T.Vector4(), size = new T.Vector2(), look = new T.Vector3(), up = new T.Vector3();
    return cam => {
      const R = WORLD.R, on = !lite && w.fx >= 2 && R.capabilities.isWebGL2 && cam.position.y > PW + .05 && cam.position.y < 140 && cam.position.z > 20;
      pm.uniforms.has.value = on ? 1 : 0; if (!on) return;
      R.getDrawingBufferSize(size); const W = Math.max(2, size.x * .6 | 0), H = Math.max(2, size.y * .6 | 0);
      if (!rt) rt = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType }); else if (rt.width !== W || rt.height !== H) rt.setSize(W, H);
      cam.updateMatrixWorld(); look.set(0, 0, -1).applyQuaternion(cam.quaternion); up.set(0, 1, 0).applyQuaternion(cam.quaternion);
      cam2.position.set(cam.position.x, 2 * PW - cam.position.y, cam.position.z); cam2.up.set(up.x, -up.y, up.z); cam2.lookAt(cam2.position.x + look.x, cam2.position.y - look.y, cam2.position.z + look.z);
      cam2.far = cam.far; cam2.updateMatrixWorld(); cam2.projectionMatrix.copy(cam.projectionMatrix);
      pm.uniforms.tm4.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam2.projectionMatrix).multiply(cam2.matrixWorldInverse);
      // cut away everything under the water (oblique near plane)
      plane.set(new T.Vector3(0, 1, 0), -PW).applyMatrix4(cam2.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const P = cam2.projectionMatrix.elements; q4.set((Math.sign(clip.x) + P[8]) / P[0], (Math.sign(clip.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); clip.multiplyScalar(2 / clip.dot(q4)); P[2] = clip.x; P[6] = clip.y; P[10] = clip.z + 1; P[14] = clip.w;
      const old = R.getRenderTarget(), tone = R.toneMapping, au = R.shadowMap.autoUpdate, need = R.shadowMap.needsUpdate, sp = w.sky.position.clone();
      meshes.forEach(m => m.visible = false); w.sky.position.copy(cam2.position); w.sky.scale.setScalar(60); R.toneMapping = T.NoToneMapping; R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = false;
      R.setRenderTarget(rt); R.clear(); R.render(w.scene, cam2);
      R.setRenderTarget(old); R.toneMapping = tone; R.shadowMap.autoUpdate = au; R.shadowMap.needsUpdate = need; meshes.forEach(m => m.visible = true); w.sky.position.copy(sp); w.sky.scale.setScalar(1);
      pm.uniforms.refl.value = rt.texture;
    };
  }
  // ---------- sky, land, birds ----------
  function sky(w) {
    const im = got.sky, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'), sh = Math.round((((AZ / 6.28318 + .5) - SRC) % 1 + 1) % 1 * c.width); g.drawImage(im, sh, 0); g.drawImage(im, sh - c.width, 0);
    // below the horizon: the warm dust of the plain, for bounce light
    const gr = g.createLinearGradient(0, c.height * .497, 0, c.height * .6); gr.addColorStop(0, 'rgba(150,128,108,0)'); gr.addColorStop(.12, 'rgba(150,128,108,1)'); gr.addColorStop(1, 'rgba(105,92,72,1)'); g.fillStyle = gr; g.fillRect(0, c.height * .497, c.width, c.height);
    const t = new T.CanvasTexture(c); t.mapping = T.EquirectangularReflectionMapping; t.encoding = T.sRGBEncoding; t.wrapS = T.RepeatWrapping; const pm = new T.PMREMGenerator(WORLD.R), env = pm.fromEquirectangular(t).texture; pm.dispose();
    const S = new T.Mesh(new T.SphereGeometry(100, 40, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { m: { value: t } }, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;uniform sampler2D m;void main(){vec3 d=normalize(v);d.y=max(d.y,.002);gl_FragColor=vec4(pow(textureLod(m,vec2(atan(d.z,d.x)*.1591549+.5,asin(clamp(d.y,-1.,1.))*.3183099+.5),0.).rgb,vec3(2.2)),1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' })); S.renderOrder = -10; S.frustumCulled = false; w.scene.add(S);
    w.sky = S; w.skyTex = t; w.scene.environment = env;
  }
  function land(w) {
    // lawns, then the dry plain beyond the walls, the river bed and the far bank
    cube('grass', -152, 152, -3, 0, 56, 392, false); cube('earth', -900, -152, -12, -1, -62, 700, false); cube('earth', 152, 900, -12, -1, -62, 700, false); cube('earth', -152, 152, -12, -1, 392, 700, false);
    cube('earth', -900, 900, -14, -9, -212, -62, false); cube('earth', -900, 900, -14, -7.4, -700, -212, false);
    // the town round the south gate
    for (let i = 0; i < 420; i++) { let x = rr(-430, 430), z = rr(60, 640); if (Math.abs(x) < 300 && z < 440) continue; const h = rr(3, 11), a = rr(4, 9); cube(['town1', 'town2', 'town3'][i % 3], x - a, x + a, -1, h, z - a * .7, z + a * .7, false); cube('earth', x - a * .3, x + a * .3, h, h + 1.2, z - 1, z + 1, false); }
    const n = 46, G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, -.9, .28, -.2, -.1, 0, -.35, 0, 0, 0, .1, 0, -.35, .9, .28, -.2], 3)); G.computeVertexNormals();
    const birds = new T.InstancedMesh(G, new T.MeshBasicMaterial({ color: hex('#2a2a30'), side: T.DoubleSide }), n), o = new T.Object3D(); birds.frustumCulled = false; w.scene.add(birds);
    const B = [...Array(n)].map(() => [rr(25, 150), rr(32, 85), rr(0, 6.28), rr(.05, .11) * (rn() < .5 ? -1 : 1), rr(.5, .9)]);
    return t => { B.forEach(([r, y, a, v, s], i) => { const q = a + v * t; o.position.set(Math.cos(q) * r - 40, y + Math.sin(t * .7 + i) * 2, Math.sin(q) * r - 60); o.rotation.set(0, -q + (v > 0 ? 0 : PI), 0); o.scale.set(s, s * (1 + Math.sin(t * 9 + i * 2.1) * 1.6), s); o.updateMatrix(); birds.setMatrixAt(i, o.matrix); }); birds.instanceMatrix.needsUpdate = true; };
  }

  function make(w, l) {
    lite = l; col = []; buf = {}; seed = 3; const s = w.scene; sky(w);
    const MAR = { d: 'marble_d', n: 'marble_n', luma: .93, gain: 1.7, flat: .5, rough: .4, bump: .45, vary: .06 };
    mats = {
      marble: stone({ ...MAR, tint: '#f6f1e8', scale: .42 }), dome: stone({ ...MAR, tint: '#f6f1e8', scale: .3, rough: .34, bump: .35 }), minaret: stone({ ...MAR, tint: '#f1ebdd', scale: .7, bump: 1.2 }), inlaid: stone({ ...MAR, tint: '#e0d5c2', scale: .5 }),
      red: stone({ d: 'rwall_d', n: 'rwall_n', tint: '#cf8a6e', scale: .36, luma: .75, gain: 2.1, flat: .2, vary: .14 }), pave: stone({ d: 'rpave_d', n: 'rpave_n', tint: '#d8a890', scale: .34, luma: .65, gain: 3.8, flat: .25, vary: .16 }),
      grass: stone({ d: 'grass_d', n: 'grass_n', tint: '#8fbf62', scale: .2, luma: .35, gain: 1.15, rough: .95, vary: .3 }), earth: stone({ d: 'grass_d', n: 'grass_n', tint: '#b9a584', scale: .07, luma: .8, gain: 1.6, rough: 1, vary: .35 }),
      town1: stone({ d: 'rwall_d', n: 'rwall_n', tint: '#d8b9a0', scale: .2, luma: .85, gain: 2, vary: .25 }), town2: stone({ d: 'rwall_d', n: 'rwall_n', tint: '#cbb8a8', scale: .2, luma: .85, gain: 2.2, vary: .25 }), town3: stone({ d: 'rwall_d', n: 'rwall_n', tint: '#a86a55', scale: .2, luma: .7, gain: 2, vary: .25 }),
      bark: new T.MeshStandardMaterial({ color: hex('#5b4a38'), roughness: 1 }), dark: new T.MeshStandardMaterial({ color: hex('#26221d'), roughness: .9 }), gold: new T.MeshStandardMaterial({ color: hex('#d8a94a'), roughness: .25, metalness: .9 }),
      script: decal(script()), vine: decal(flowers(512, 512, 34), { alpha: true }), jali: decal(jali(), { p: { roughness: .7 } }),
    };
    for (const k of ['bark', 'dark', 'gold']) mats[k].onBeforeCompile = fix;
    const birds = land(w); grounds(); plinth(); tomb(); minarets(); hall(-118); hall(118); gateway(); planting(s);
    for (const [k, b] of Object.entries(buf)) {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2));
      const me = new T.Mesh(g, mats[k]); me.castShadow = !['grass', 'earth', 'script', 'vine', 'jali'].includes(k); me.receiveShadow = true; me.name = k; s.add(me);
    }
    buf = null;
    const mirror = water(w);
    for (const c of col) w.kit.col.push(c);
    return { mirror, birds };
  }
  return { load, make, uTime, sun, hex };
})();

WORLD.MAPS.taj = {
  name: 'Taj Mahal', kind: 'race', text: 'The Taj Mahal at sunrise, from published dimensions. In through the great gate, down the reflecting pools, through the mosque, over the dome, then straight through the tomb (its far door is opened for the lap). Inlay patterns are decoration, not real script.', start: [0, 424, 0], laps: true, pre: () => TAJ.load(),
  // `to` is the way you fly through [x, z]; y is the middle of the gate above the garden
  gates: [
    { x: 0, z: 376, y: 6, to: [0, -1], w: 9, h: 9, open: 1 },                                                            // through the great gate
    { x: 0, z: 290, y: 3.6, to: [0, -1], w: 5, h: 5, ring: 1 }, { x: 0, z: 206, y: 4.5, to: [0, -1], w: 6, h: 6, ring: 1 },   // down the pool, over the tank
    { x: -62, z: 128, y: 9, to: [-.62, -.78], w: 6, h: 6, ring: 1 },
    { x: -118, z: 29, y: 5.4, to: [0, -1], w: 6, h: 7, open: 1 }, { x: -118, z: -29, y: 5.4, to: [0, -1], w: 6, h: 7, open: 1 },   // the length of the mosque
    { x: -84, z: -74, y: 2, to: [.85, -.5], w: 6, h: 6, ring: 1 },                                                       // out over the river wall
    { x: -37, z: -34, y: 20, to: [.75, .66], w: 5.5, h: 5.5, ring: 1 },                                                   // between minaret and tomb
    { x: -17.2, z: -17.2, y: 35.1, to: [.7, .7], w: 2.6, h: 4, open: 1 },                                                // through a roof pavilion
    { x: 0, z: 21, y: 66, to: [1, 0], w: 6, h: 6, ring: 1 },                                                             // past the finial
    { x: 0, z: 52, y: 22, to: [-.6, -.8], w: 6, h: 6, ring: 1 },
    { x: 0, z: 23, y: 11.3, to: [0, -1], w: 4, h: 5, open: 1 }, { x: 0, z: -8.5, y: 11.6, to: [0, -1], w: 4, h: 5, open: 1 }, { x: 0, z: -28, y: 11.4, to: [0, -1], w: 4, h: 5, open: 1 },   // through the tomb
    { x: 56, z: -56, y: 14, to: [.9, .42], w: 6, h: 6, ring: 1 },
    { x: 118, z: -29, y: 5.4, to: [0, 1], w: 6, h: 7, open: 1 }, { x: 118, z: 29, y: 5.4, to: [0, 1], w: 6, h: 7, open: 1 },   // the guest house
    { x: 74, z: 206, y: 5, to: [0, 1], w: 7, h: 7, ring: 1 }, { x: 42, z: 410, y: 14, to: [-.5, .87], w: 7, h: 7, ring: 1 },
  ],
  build(w, lite) {
    const T = THREE, A = TAJ, k = w.kit, { gate } = WORLD.H, D = 180 / Math.PI, EX = .78; k.mat('plain', new T.MeshLambertMaterial({ vertexColors: true }));
    w.post = true; w.nogi = true; w.grade = [1.06, .34]; w.exposure = EX; w.near = .06; w.far = 6000; w.cell = 6; w.sunAt = [0, 0, 120]; w.sunDist = 600; w.ownShadow = true; w.range = 440; w.startY = 0; w.eye = [34, 9, 318];
    const U = REAL.U; U.sunD.value.copy(A.sun); U.sc.value.setRGB(.55, .4, .28); U.du.value.set(1, 0, 0, 0); U.ly.value.set(0, 1, 0, 0);
    w.ground = { s: 940, cx: 0, cz: 100, at: (x, z) => z < -62 ? (z < -212 ? -7.4 : -8) : Math.abs(x) <= 152 && z > 56 && z < 392 ? 0 : z <= 56 && Math.abs(x) <= 152 ? 0 : -1 };
    const { mirror, birds } = A.make(w, lite);
    w.scene.fog = new T.FogExp2(A.hex('#d9c3b4'), .00115);
    const L = new T.DirectionalLight(A.hex('#ffd3a0'), 3.4 / Math.PI); L.castShadow = true; L.shadow.mapSize.setScalar(lite ? 2048 : 4096); Object.assign(L.shadow.camera, { left: -310, right: 310, top: 190, bottom: -190, near: 100, far: 1200 }); L.shadow.bias = -.0004; L.shadow.normalBias = .1; L.shadow.autoUpdate = false; L.shadow.needsUpdate = true; w.scene.add(L, L.target); w.light = L; w.sun = A.sun.clone();
    w.scene.add(new T.HemisphereLight(A.hex('#cfd6f0'), A.hex('#8a6f55'), .7));
    w.scene.traverse(o => { const m = o.material; if (m && m.isMeshStandardMaterial) m.envMapIntensity = 1.05; });
    const deg = (dx, dz) => Math.atan2(-dx, -dz) * D;
    w.gates = this.gates.map(q => ({ ...q })); for (const q of w.gates) { q.yaw = deg(...q.to); q.abs = 1; } w.gates.forEach((q, i) => gate(w, q, i));
    let inside = 0, t0 = 0; w.update = (t, p, cam) => {
      const s = w.clock ?? t, dt = Math.min(.05, Math.max(0, t - t0)); t0 = t; A.uTime.value = s % 3600; U.tm.value = s % 3600;
      const c = cam.position, on = Math.abs(c.x) < 10 && Math.abs(c.z) < 23 && c.y > 7.8 && c.y < 25 ? 1 : 0;
      inside = w.clock == null ? inside + (on - inside) * Math.min(1, dt * 3) : on; w.exposure = EX * (1 + inside * .9);   // eyes adjust indoors
      birds(s); mirror(cam);
    };
  },
};
