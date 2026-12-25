// Maps: geometry to look at, and a matching distance query for collisions.
const WORLD = (() => {
  const T = THREE, D = Math.PI / 180;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
  const P = new Uint8Array(512); { const s = seed; seed = 91; for (let i = 0; i < 256; i++) P[i] = i; for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = P[i]; P[i] = P[j]; P[j] = t; } for (let i = 0; i < 256; i++) P[i + 256] = P[i]; seed = s; }
  const sm = t => t * t * (3 - 2 * t), step = (a, b, x) => sm(Math.min(1, Math.max(0, (x - a) / (b - a))));
  function noise(x, y) { const X = Math.floor(x), Y = Math.floor(y), u = sm(x - X), v = sm(y - Y), h = (a, b) => P[P[a & 255] + (b & 255)] / 255; return (h(X, Y) * (1 - u) + h(X + 1, Y) * u) * (1 - v) + (h(X, Y + 1) * (1 - u) + h(X + 1, Y + 1) * u) * v; }
  function fbm(x, y, o) { let a = .5, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); n += a; a *= .5; x = x * 2.03 + 17; y = y * 2.03 + 9; } return s / n; }

  function tex(size, rep, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; }
  function speckle(g, s, base, list) { g.fillStyle = base; g.fillRect(0, 0, s, s); for (const [n, col, a, b, al] of list) { g.globalAlpha = al; for (let i = 0; i < n; i++) { g.fillStyle = Array.isArray(col) ? col[Math.floor(rnd() * col.length)] : col; const w = rr(a, b); g.fillRect(rnd() * s, rnd() * s, w, w * rr(.6, 1.8)); } } g.globalAlpha = 1; }
  const TX = {
    grass: () => tex(512, 1, (g, s) => { speckle(g, s, '#d3d3cb', [[900, ['#b9b9b0', '#e6e6dc'], 8, 30, .25], [9000, ['#a3a39a', '#bcbcb2', '#ececdf', '#fbfbf0'], 1, 4, .55]]); }),
    concrete: () => tex(512, 1, (g, s) => {
      speckle(g, s, '#bdb9b0', [[260, ['#9f9b92', '#cdc9c0'], 20, 90, .14], [6000, ['#8f8b83', '#d8d4cc'], 1, 3, .4]]);
      for (let i = 0; i < 26; i++) { const x = rnd() * s, l = rr(60, 300), w = rr(4, 22), q = g.createLinearGradient(0, 0, 0, l); q.addColorStop(0, 'rgba(60,55,48,.34)'); q.addColorStop(1, 'rgba(60,55,48,0)'); g.fillStyle = q; g.fillRect(x, 0, w, l); }
      g.strokeStyle = 'rgba(50,46,40,.4)'; g.lineWidth = 1.2; for (let i = 0; i < 9; i++) { let x = rnd() * s, y = rnd() * s; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo(x += rr(-22, 22), y += rr(4, 26)); g.stroke(); }
      g.strokeStyle = 'rgba(70,66,58,.35)'; g.lineWidth = 2; g.strokeRect(0, 0, s, s);
    }),
    steel: () => tex(256, 1, (g, s) => { g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, s, s); for (let x = 0; x < s; x += 32) { const q = g.createLinearGradient(x, 0, x + 32, 0); q.addColorStop(0, '#7e7e7e'); q.addColorStop(.3, '#e6e6e6'); q.addColorStop(.6, '#d0d0d0'); q.addColorStop(1, '#7e7e7e'); g.fillStyle = q; g.fillRect(x, 0, 32, s); } g.globalAlpha = .3; for (let i = 0; i < 40; i++) { g.fillStyle = '#6b3d20'; g.fillRect(rnd() * s, rnd() * s, rr(2, 7), rr(6, 40)); } }),
    plain: () => tex(64, 1, (g, s) => speckle(g, s, '#e2e2e2', [[200, ['#cfcfcf', '#f4f4f4'], 1, 4, .4]])),
  };

  // Collects boxes and cylinders into one mesh per material, and remembers their shape for collisions.
  class Kit {
    constructor(scene) { this.scene = scene; this.b = {}; this.col = []; this.mats = {}; }
    mat(n, m) { this.mats[n] = m; this.b[n] = { p: [], n: [], u: [], c: [], i: [] }; }
    quad(B, a, b, c, d, n, us, vs, col) { const k = B.p.length / 3; B.p.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) { B.n.push(...n); B.c.push(col.r, col.g, col.b); } B.u.push(0, 0, us, 0, us, vs, 0, vs); B.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    // centre x,y,z  full size w,h,d  yaw in radians
    box(m, x, y, z, w, h, d, yaw = 0, color = '#fff', solid = true, uv = 3) {
      const c = Math.cos(yaw), s = Math.sin(yaw), W = w / 2, H = h / 2, L = d / 2, q = (a, b, e) => [x + a * c + e * s, y + b, z - a * s + e * c], nn = (a, b, e) => [a * c + e * s, b, -a * s + e * c], B = this.b[m], C = new T.Color(color).convertSRGBToLinear();
      this.quad(B, q(-W, -H, L), q(W, -H, L), q(W, H, L), q(-W, H, L), nn(0, 0, 1), w / uv, h / uv, C); this.quad(B, q(W, -H, -L), q(-W, -H, -L), q(-W, H, -L), q(W, H, -L), nn(0, 0, -1), w / uv, h / uv, C);
      this.quad(B, q(W, -H, L), q(W, -H, -L), q(W, H, -L), q(W, H, L), nn(1, 0, 0), d / uv, h / uv, C); this.quad(B, q(-W, -H, -L), q(-W, -H, L), q(-W, H, L), q(-W, H, -L), nn(-1, 0, 0), d / uv, h / uv, C);
      this.quad(B, q(-W, H, L), q(W, H, L), q(W, H, -L), q(-W, H, -L), nn(0, 1, 0), w / uv, d / uv, C); this.quad(B, q(-W, -H, -L), q(W, -H, -L), q(W, -H, L), q(-W, -H, L), nn(0, -1, 0), w / uv, d / uv, C);
      if (solid) this.col.push({ t: 0, x, y, z, w: W, h: H, d: L, c, s, r: Math.hypot(W, H, L) });
    }
    // a beam between two points; collides as a chain of small boxes
    beam(m, a, b, t, color, solid = true) {
      const A = new T.Vector3(...a), Bv = new T.Vector3(...b), l = A.distanceTo(Bv), g = new T.BoxGeometry(t, l, t), o = new T.Object3D(); o.position.copy(A).lerp(Bv, .5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), Bv.clone().sub(A).normalize()); o.updateMatrix(); g.applyMatrix4(o.matrix); this.geo(m, g, color);
      if (solid) { const n = Math.max(1, Math.ceil(l / .6)); for (let i = 0; i < n; i++) { const p = A.clone().lerp(Bv, (i + .5) / n); this.col.push({ t: 2, x: p.x, y: p.y, z: p.z, w: Math.max(t * .7, .12), r: Math.max(t * .7, .12) }); } }
    }
    cyl(m, x, y0, z, r0, r1, h, color = '#fff', solid = true, seg = 14) { const g = new T.CylinderGeometry(r1, r0, h, seg); g.translate(x, y0 + h / 2, z); this.geo(m, g, color); if (solid) this.col.push({ t: 1, x, y: y0 + h / 2, z, w: Math.max(r0, r1), h: h / 2, r: Math.hypot(Math.max(r0, r1), h / 2) }); }
    geo(m, g, color) { const B = this.b[m], k = B.p.length / 3, C = new T.Color(color).convertSRGBToLinear(), P = g.attributes.position; if (!g.index) g.setIndex([...Array(P.count).keys()]); B.p.push(...P.array); B.n.push(...g.attributes.normal.array); B.u.push(...g.attributes.uv.array); for (let i = 0; i < P.count; i++) B.c.push(C.r, C.g, C.b); for (const i of g.index.array) B.i.push(i + k); }
    done() { for (const n in this.b) { const B = this.b[n]; if (!B.i.length) continue; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(B.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(B.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(B.c, 3)); g.setIndex(B.i); const M = new T.Mesh(g, this.mats[n]); M.castShadow = !this.mats[n].noCast; M.receiveShadow = true; this.scene.add(M); } this.b = {}; }
  }

  // Terrain on a grid. Collisions read the same triangles you see.
  class Ground {
    constructor(size, n, f) { this.s = size; this.n = n; this.h = new Float32Array((n + 1) * (n + 1)); this.k = n / size; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) this.h[j * (n + 1) + i] = f(i / this.k - size / 2, j / this.k - size / 2); }
    at(x, z) { const n = this.n, u = Math.min(n - .001, Math.max(0, (x + this.s / 2) * this.k)), v = Math.min(n - .001, Math.max(0, (z + this.s / 2) * this.k)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, H = this.h, o = j * (n + 1) + i, h00 = H[o], h10 = H[o + 1], h01 = H[o + n + 1], h11 = H[o + n + 2]; return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b); }
    slope(x, z) { const e = 1 / this.k; return Math.hypot(this.at(x + e, z) - this.at(x - e, z), this.at(x, z + e) - this.at(x, z - e)) / (2 * e); }
    mesh(mat, color) { const g = new T.PlaneGeometry(this.s, this.s, this.n, this.n); g.rotateX(-Math.PI / 2); const p = g.attributes.position, c = [], C = new T.Color(); for (let i = 0; i < p.count; i++) { p.setY(i, this.h[i]); color(p.getX(i), p.getZ(i), this.h[i], C); C.convertSRGBToLinear(); c.push(C.r, C.g, C.b); } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 5, p.getZ(i) / 5); g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.receiveShadow = true; return m; }
  }

  function trees(w, list, kind, lite) {
    // trunk + leaf clumps, instanced
    const n = list.length, o = new T.Object3D(), C = new T.Color();
    const trunk = new T.InstancedMesh(new T.CylinderGeometry(.55, 1, 1, 6), new T.MeshLambertMaterial({ color: new T.Color(kind === 'pine' ? '#5b4433' : '#6b5442').convertSRGBToLinear() }), n);
    let leafG; const lump = (g, a) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (noise(p.getX(i) * 3.1 + 40, p.getY(i) * 3.1 + p.getZ(i) * 2.7 + 40) - .5) * a; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
    if (kind === 'pine') { leafG = new T.ConeGeometry(1, 1, 8, 1); } else leafG = lump(new T.IcosahedronGeometry(1, 2), .7);
    const per = kind === 'pine' ? 4 : 5, leaf = new T.InstancedMesh(leafG, new T.MeshLambertMaterial({}), n * per);
    list.forEach((t, i) => {
      const s = t.s, th = kind === 'pine' ? s * .35 : s * .45; o.rotation.set(0, rnd() * 6, 0); o.position.set(t.x, t.y + th / 2 - .2, t.z); o.scale.set(s * .035, th + .4, s * .035); o.updateMatrix(); trunk.setMatrixAt(i, o.matrix);
      const hue = kind === 'pine' ? rr(.33, .41) : rr(.2, .3), l0 = kind === 'pine' ? rr(.15, .22) : rr(.26, .37);
      for (let k = 0; k < per; k++) {
        if (kind === 'pine') { const f = k / per; o.position.set(t.x, t.y + s * (.3 + f * .56), t.z); o.scale.set(s * .24 * (1 - f * .74), s * .34, s * .24 * (1 - f * .74)); o.rotation.set(0, k * .7, 0); C.setHSL(hue, .34, l0 * (.75 + f * .5)); }
        else { const a = k * 1.9 + rnd(), q = k ? s * .2 : 0; o.position.set(t.x + Math.cos(a) * q, t.y + s * (k ? rr(.45, .68) : .74), t.z + Math.sin(a) * q); const z = s * (k ? rr(.16, .22) : .23); o.scale.set(z, z * .85, z); o.rotation.set(rnd() * 3, rnd() * 6, 0); C.setHSL(hue + rr(-.015, .015), .42, l0 * (k ? rr(.72, .95) : 1.1)); }
        o.updateMatrix(); leaf.setMatrixAt(i * per + k, o.matrix); leaf.setColorAt(i * per + k, C.convertSRGBToLinear());
      }
      w.kit.col.push({ t: 1, x: t.x, y: t.y + s * .25, z: t.z, w: Math.max(.12, s * .032), h: s * .27, r: s * .3 });
      if (kind === 'pine') w.kit.col.push({ t: 2, x: t.x, y: t.y + s * .5, z: t.z, w: s * .13, r: s * .13 }); else w.kit.col.push({ t: 2, x: t.x, y: t.y + s * .68, z: t.z, w: s * .24, r: s * .24 });
    });
    trunk.castShadow = leaf.castShadow = !lite; trunk.frustumCulled = leaf.frustumCulled = false; w.scene.add(trunk, leaf);
  }
  function tufts(w, n, R, cx, cz, col, skip) {
    const g = new T.BufferGeometry(), p = [], u = []; for (let k = 0; k < 4; k++) { const a = k * 1.7, x = Math.cos(a), z = Math.sin(a), b = k * .09 - .14; p.push(b - x * .035, 0, b - z * .035, b + x * .035, 0, b + z * .035, b * 1.8 + z * .08, .2 + k * .05, b * 1.8 - x * .08); u.push(0, 1, 0, 0, 1, 0, 0, 1, 0); }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(u, 3));
    const m = new T.InstancedMesh(g, new T.MeshLambertMaterial({ side: T.DoubleSide }), n), o = new T.Object3D(), C = new T.Color(); let i = 0, guard = 0;
    while (i < n && guard++ < n * 4) { const a = rnd() * 6.283, r = R * Math.sqrt(rnd()), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (skip && skip(x, z)) continue; o.position.set(x, w.ground.at(x, z) - .02, z); o.rotation.set(0, rnd() * 6, 0); const s = rr(.7, 1.7); o.scale.set(s, s * rr(.7, 1.3), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); C.set(col[Math.floor(rnd() * col.length)]).convertSRGBToLinear(); m.setColorAt(i, C); i++; }
    m.count = i; m.receiveShadow = true; m.frustumCulled = false; w.scene.add(m);
  }
  function sky(w, o) {
    const sun = new T.Vector3(...o.sun).normalize(), S = new T.Mesh(new T.SphereGeometry(1500, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new T.Color(o.top) }, b: { value: new T.Color(o.mid) }, c: { value: new T.Color(o.low) }, s: { value: sun }, g: { value: new T.Color(o.glow) } },
      vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 v;uniform vec3 a,b,c,s,g;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float r=0.,q=.5;for(int i=0;i<5;i++){r+=q*n(p);p=p*2.1+3.;q*=.5;}return r;}
      void main(){vec3 d=normalize(v);float y=max(d.y,0.);vec3 k=mix(c,b,smoothstep(0.,.16,y));k=mix(k,a,smoothstep(.1,.7,y));float m=max(dot(d,s),0.);k+=g*(pow(m,6.)*.22+pow(m,60.)*.4);k+=vec3(1.,.95,.82)*smoothstep(.9994,.9998,m);
      if(d.y>.02){vec2 q=d.xz/(d.y+.12)*1.5;float f=smoothstep(.5,.82,fb(q));vec3 l=mix(vec3(1.),g,.35)*(.86+.3*pow(m,3.));k=mix(k,l,f*.75*smoothstep(.02,.2,d.y));}gl_FragColor=vec4(k,1.);}` }));
    S.frustumCulled = false; w.scene.add(S); w.sky = S; w.scene.fog = new T.FogExp2(new T.Color(o.fog).convertSRGBToLinear(), o.dens);
    w.scene.add(new T.HemisphereLight(new T.Color(o.hs), new T.Color(o.hg), o.hi)); const L = w.light = new T.DirectionalLight(new T.Color(o.lc), o.li); w.sun = sun; L.shadow.mapSize.set(2048, 2048); Object.assign(L.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 260 }); L.shadow.bias = -.0006; L.shadow.normalBias = .05; w.scene.add(L, L.target);
  }
  const lam = (map, o) => new T.MeshLambertMaterial(Object.assign({ map: map(), vertexColors: true }, o));
  const GATE = ['#ff4b1f', '#f7f3e8'];
  function gate(w, g, i) {
    const k = w.kit, y = g.y, r = g.yaw * D, c = Math.cos(r), s = Math.sin(r), W = g.w || 2.4, H = g.h || 2.4, t = .22, col = g.col || GATE[0], gy = w.ground.at(g.x, g.z); g.yawR = r; g.w = W; g.h = H; g.cy = g.abs ? y : gy + y;
    const at = (a, b) => [g.x + a * c, g.cy + b, g.z - a * s];
    if (g.open) return;
    if (g.ring) { const m = new T.Mesh(new T.TorusGeometry(W / 2 + .35, .35, 10, 40), new (g.lit ? T.MeshBasicMaterial : T.MeshLambertMaterial)({ color: new T.Color(col).convertSRGBToLinear() })); m.position.set(g.x, g.cy, g.z); m.rotation.y = r; m.castShadow = true; w.scene.add(m); for (let a = 0; a < 26; a++) { const q = a / 26 * 6.283, p = at(Math.cos(q) * (W / 2 + .35), Math.sin(q) * (W / 2 + .35)); k.col.push({ t: 2, x: p[0], y: p[1], z: p[2], w: .45, r: .45 }); } return; }
    const seg = 4; for (const e of [-1, 1]) for (let j = 0; j < seg; j++) { const b = -H / 2 + (j + .5) * H / seg, p = at(e * (W / 2 + t / 2), b); k.box('plain', ...p, t, H / seg, t, r, j % 2 ? GATE[1] : col); }
    let p = at(0, H / 2 + .3); k.box('plain', ...p, W + t * 2, .6, t, r, col); p = at(0, H / 2 + .3); for (let j = -1; j <= 1; j++) { const q = at(j * W * .3, H / 2 + .3); k.box('plain', ...q, .34, .34, t + .03, r, GATE[1], false); }
    if (y - H / 2 > .5) { p = at(0, -H / 2 - .11); k.box('plain', ...p, W + t * 2, t, t, r, GATE[1]); for (const e of [-1, 1]) { const q = at(e * (W / 2 + t / 2), 0); if (!g.nolegs) k.box('plain', q[0], (gy + g.cy - H / 2) / 2, q[2], t * .7, g.cy - H / 2 - gy, t * .7, r, '#6d7680'); } }
  }

  const MAPS = {
    meadow: {
      name: 'Meadow circuit', kind: 'race', text: 'Nine gates and a split-S. Lap timer and a ghost of your best.', start: [-8, 14, 0], laps: true,
      build(w, lite) {
        sky(w, { sun: [-.62, .3, -.5], top: '#3f7fbd', mid: '#9cc7dd', low: '#f6dcb4', glow: '#ffbf73', fog: '#dfd2b8', dens: .0032, hs: '#cfe2f2', hg: '#8c8a5c', hi: .8, lc: '#ffd9a0', li: 1.45 });
        w.ground = new Ground(520, 130, (x, z) => { const d = Math.hypot(x - 28, z + 10); return step(75, 240, d) * (fbm(x * .012 + 9, z * .012 + 4, 4) * 52 - 8) + (fbm(x * .05, z * .05, 2) - .5) * .7 * step(0, 60, d); });
        const g = w.ground.mesh(lam(TX.grass), (x, z, h, C) => { const n = fbm(x * .06 + 3, z * .06, 3), m = fbm(x * .3, z * .3 + 8, 2); C.setHSL(.215 + (n - .5) * .09, .4 + (m - .5) * .2, .42 + (n - .5) * .2); }); w.scene.add(g);
        const k = w.kit; k.mat('plain', lam(TX.plain)); k.mat('steel', lam(TX.steel)); k.mat('wood', lam(TX.concrete));
        w.gates = [{ x: -8, z: 0, y: 1.6, yaw: 0 }, { x: 0, z: -30, y: 1.6, yaw: -25 }, { x: 30, z: -50, y: 1.6, yaw: -90 }, { x: 66, z: -26, y: 1.6, yaw: -165 }, { x: 70, z: 20, y: 5.4, yaw: 180 }, { x: 70, z: 20, y: 1.6, yaw: 0, nolegs: true }, { x: 46, z: -4, y: 1.6, yaw: 90 }, { x: 26, z: 14, y: 1.6, yaw: 125 }, { x: 8, z: 31, y: 1.6, yaw: 75 }];
        w.gates.forEach((q, i) => gate(w, q, i));
        // start pad, flags, shed, bales, fence
        k.box('plain', -8, .03, 14, 1.6, .06, 1.6, 0, '#ff4b1f'); k.box('plain', -8, .035, 14, 1.2, .07, 1.2, 0, '#f7f3e8');
        for (const [x, z, a] of [[-14, -18, .4], [14, -46, -.7], [54, -46, -1.8], [80, 4, 2.6], [78, 36, 3], [58, -14, 1], [36, 4, 1.8], [-6, 36, 0]]) { k.cyl('plain', x, 0, z, .05, .03, 4.2, '#e8e8e8', true, 6); const s = Math.sin(a), c = Math.cos(a); k.box('plain', x + c * .42, 2.8, z - s * .42, .8, 2.5, .03, a, x % 4 ? '#ff4b1f' : '#1f6f8b', false); }
        const sx = 20, sz = 56; k.box('steel', sx, 2.2, sz, 16, 4.4, 9, .08, '#8d3b2d'); k.box('steel', sx, 4.75, sz, 17.2, .3, 10.4, .08, '#5a6067'); k.box('plain', sx - 3.4, 1.7, sz - 4.52, 5, 3.4, .1, .08, '#2b2f33', false);
        for (let i = 0; i < 12; i++) { const a = rr(0, 6.28), r = rr(18, 40), x = 34 + Math.cos(a) * r * .5, z = -14 + Math.sin(a) * r * .55; k.cyl('wood', x, w.ground.at(x, z), z, .75, .75, 1.25, '#d8b45e'); }
        for (let i = 0; i < 44; i++) { const x = -40 + i * 3.4, z = 68 + Math.sin(i * .2) * 2; k.box('wood', x, w.ground.at(x, z) + .6, z, .14, 1.3, .14, 0, '#7b6247'); if (i < 43) for (const h of [.5, 1]) k.box('wood', x + 1.7, w.ground.at(x + 1.7, z) + h, z, 3.4, .12, .05, 0, '#8a7052'); }
        const L = [], near = (x, z) => w.gates.some(q => Math.hypot(q.x - x, q.z - z) < 11); for (let i = 0; i < 2600 && L.length < (lite ? 170 : 330); i++) { const x = rr(-190, 240), z = rr(-210, 200), d = Math.hypot(x - 28, z + 10); if (d < 78 && !(d > 54 && rnd() < .05) || near(x, z) || Math.hypot(x - sx, z - sz) < 14 || fbm(x * .02, z * .02, 2) < .42) continue; L.push({ x, z, y: w.ground.at(x, z), s: rr(8, 16) }); }
        for (const [x, z, s] of [[24, -22, 9], [48, -26, 11], [12, 12, 8], [-26, -8, 12], [-24, 22, 13], [92, -10, 12], [34, 28, 8]]) L.push({ x, z, y: w.ground.at(x, z), s }); trees(w, L, 'leaf', lite);
        tufts(w, lite ? 5000 : 14000, 88, 28, -8, ['#7f9440', '#94a24a', '#6f8a3c', '#b1ab5c', '#8a9a48'], (x, z) => Math.hypot(x + 8, z - 14) < 1.6);
      },
    },
    bando: {
      name: 'Old cement works', kind: 'free', text: 'Freestyle. Ten hidden gaps through a dead factory.', start: [0, 46, 0],
      build(w, lite) {
        sky(w, { sun: [.55, .5, .35], top: '#5c89ab', mid: '#b3cbd3', low: '#e9e2d0', glow: '#ffe2b0', fog: '#ced2cb', dens: .0045, hs: '#d8e4ea', hg: '#8a8170', hi: .66, lc: '#fff0d2', li: 1.3 });
        w.ground = new Ground(420, 105, (x, z) => { const d = Math.hypot(x, z); return step(72, 190, d) * fbm(x * .015 + 2, z * .015 + 6, 4) * 34; });
        w.scene.add(w.ground.mesh(lam(TX.grass), (x, z, h, C) => { const n = fbm(x * .07, z * .07 + 5, 3), d = Math.hypot(x, z); const dirt = 1 - step(40, 78, d + (n - .5) * 50); C.setHSL(.19 - .09 * dirt, .3 - .12 * dirt, .36 + .14 * dirt + (n - .5) * .2); }));
        const k = w.kit; k.mat('conc', lam(TX.concrete)); k.mat('steel', lam(TX.steel)); k.mat('plain', lam(TX.plain)); k.mat('pipe', lam(TX.concrete, { side: T.DoubleSide }));
        // main building: 3 floors, 8 x 3 bays, open frame with some walls left
        const bx = -20, bz = -14, bw = 5, bd = 6, fh = 4.4, NX = 8, NZ = 3, F = 3, hole = (i, j, f) => (i === 3 && j === 1) || (i === 6 && j === 0 && f === 2) || (i === 1 && j === 2 && f === 1);
        for (let f = 0; f < F; f++) { const y = f * fh; for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) k.box('conc', bx + i * bw, y + fh / 2, bz + j * bd, .5, fh, .5); for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) if (!hole(i, j, f)) k.box('conc', bx + (i + .5) * bw, y + fh - .15, bz + (j + .5) * bd, bw, .3, bd, 0, '#d8d4ca');
          for (let i = 0; i < NX; i++) for (const e of [0, 1]) { const q = noise(i * 3.7 + f * 9.1, e * 7.3 + f * 2.2), x = bx + (i + .5) * bw, z = bz + e * NZ * bd; if (q < .33) k.box('conc', x, y + fh / 2, z, bw - .5, fh - .3, .22, 0, '#cfc6b4'); else if (q < .72) { k.box('conc', x, y + .5, z, bw - .5, 1, .22, 0, '#cfc6b4'); k.box('conc', x, y + fh - .7, z, bw - .5, .8, .22, 0, '#cfc6b4'); } }
          for (let j = 0; j < NZ; j++) for (const e of [0, 1]) if (j !== 1) { const x = bx + e * NX * bw, z = bz + (j + .5) * bd; k.box('conc', x, y + .5, z, .22, 1, bd - .5, 0, '#c8bda8'); if ((j + f + e) % 2) k.box('conc', x, y + 2.6, z, .22, 3.2, bd - .5, 0, '#c8bda8'); } }
        k.box('conc', 12, F * fh + 1.6, -4, 5, 3.2, 5, 0, '#c9c1b0');
        // silos, stack, conveyor
        for (let i = 0; i < 4; i++) { const x = 34 + (i % 2) * 9.2, z = -16 + (i >> 1) * 9.2; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box('conc', x + a * 2.7, 2.2, z + b * 2.7, .7, 4.4, .7); k.cyl('conc', x, 4.4, z, 4, 4, 17, '#d5d0c4', true, 24); k.cyl('conc', x, 21.4, z, 4.2, 1, 1.6, '#8f8b80', true, 24); }
        k.cyl('conc', -40, 0, -26, 2.6, 1.7, 44, '#c7a898', true, 20); for (const y of [34, 38, 42]) k.cyl('plain', -40, y, -26, 2.12 - (y - 34) * .02, 2.1 - (y - 34) * .02, 1.6, '#c6402a', false, 20);
        k.box('steel', 26.5, 17.2, -9, 15, .3, 3, 0, '#8b7a62'); for (const z of [-10.4, -7.6]) { k.box('steel', 26.5, 18.4, z, 15, .12, .12, 0, '#8b7a62'); for (let i = 0; i < 6; i++) k.box('steel', 20 + i * 2.6, 17.9, z, .1, 1.1, .1, 0, '#8b7a62'); }
        // tower crane
        const cx = -4, cz = 24, Y = '#e0a51c', ch = 30; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.box('plain', cx + a, ch / 2, cz + b, .2, ch, .2, 0, Y); for (let y = 0; y < ch; y += 3) { const s = y / 3 % 2 ? 1 : -1; k.beam('plain', [cx - s, y, cz - 1], [cx + s, y + 3, cz - 1], .1, Y); k.beam('plain', [cx + s, y, cz + 1], [cx - s, y + 3, cz + 1], .1, Y); k.beam('plain', [cx - 1, y, cz + s], [cx - 1, y + 3, cz - s], .1, Y); k.beam('plain', [cx + 1, y, cz - s], [cx + 1, y + 3, cz + s], .1, Y); }
        k.box('conc', cx, .5, cz, 5, 1, 5); k.box('plain', cx + 1.7, ch + 1, cz, 1.8, 2.2, 1.6, 0, '#dfe5e6'); for (const e of [-.8, .8]) k.box('plain', cx + 12, ch + .4, cz + e, 48, .18, .18, 0, Y); k.box('plain', cx + 14, ch + 2, cz, 40, .16, .16, 0, Y); for (let i = 0; i < 20; i++) k.beam('plain', [cx - 4 + i * 2, ch + .4, cz + (i % 2 ? .8 : -.8)], [cx - 3 + i * 2, ch + 2, cz], .08, Y); k.box('conc', cx - 11, ch - 1, cz, 3, 3, 2); k.box('plain', cx, ch + 4, cz, .3, 7, .3, 0, Y); k.beam('plain', [cx, ch + 7.4, cz], [cx + 28, ch + 2, cz], .06, '#444', false); k.beam('plain', [cx, ch + 7.4, cz], [cx - 11, ch + .4, cz], .06, '#444', false);
        k.box('plain', cx + 22, ch - 6.5, cz - 1.2, .06, 14, .06, 0, '#333', false); k.box('steel', cx + 22, ch - 13.6, cz - 1.2, 6, .3, .3, 0, '#7d3b26'); k.box('steel', cx + 22, ch - 16.4, cz - 1.2, 6, .3, .3, 0, '#7d3b26'); for (const e of [-2.9, 2.9]) k.box('steel', cx + 22 + e, ch - 15, cz - 1.2, .3, 2.8, .3, 0, '#7d3b26');
        // containers, pipes, truck
        const cc = ['#a63d2a', '#2f6d86', '#cf8f28', '#4c6b46', '#8a8f92', '#a63d2a']; [[-34, 1.3, 8, .1], [-34, 3.9, 8.3, .16], [-34, 1.3, 15, 0], [28, 1.3, 22, 1.2], [36, 1.3, 25, 1.1], [32, 3.9, 23.4, 1.15]].forEach(([x, y, z, a], i) => k.box('steel', x, y, z, 12, 2.6, 2.44, a, cc[i], true, 2.4));
        k.box('steel', -34, 6.6, 11.6, 12, 2.6, 2.44, 1.57, cc[4], true, 2.4); for (const [x, y] of [[8, 0], [11.2, 0], [9.6, 2.75]]) { for (const [r, op] of [[1.6, 1], [1.38, 1]]) { const e = new T.CylinderGeometry(r, r, 5, 28, 1, op); e.rotateX(Math.PI / 2); e.translate(x, 1.65 + y, 34); k.geo('pipe', e, '#bfbab0'); } for (const e of [31.5, 36.5]) { const q = new T.RingGeometry(1.38, 1.6, 28); q.translate(x, 1.65 + y, e); k.geo('pipe', q, '#d6d1c6'); }
          for (let a = 0; a < 20; a++) for (let z = 0; z < 20; z++) { const q = a / 20 * 6.283; k.col.push({ t: 2, x: x + Math.cos(q) * 1.6, y: 1.65 + y + Math.sin(q) * 1.6, z: 31.6 + z * .252, w: .27, r: .27 }); } }
        for (let i = 0; i < 26; i++) { const x = rr(-46, 48), z = rr(12, 40); if (Math.hypot(x - cx, z - cz) < 5 || Math.abs(x) < 5) continue; const s = rr(.4, 1.2); k.box('conc', x, s * .3, z, s * 1.5, s * .8, s, rr(0, 3), '#c5beb0'); }
        w.gates = [{ n: 'Through the stairwell hole', x: bx + 3.5 * bw, y: 2 * fh - .15, z: bz + 1.5 * bd, w: 5, h: 6, flat: 1 }, { n: 'Building end to end', x: -20, y: 2.1, z: -5, yaw: 90, w: 5.5, h: 3.8 }, { n: 'Second floor through', x: 20, y: 6.5, z: -5, yaw: 90, w: 5.5, h: 3.8 }, { n: 'Between the silos', x: 38.6, y: 12, z: -11.4, yaw: 0, w: 1.6, h: 17 }, { n: 'Under the conveyor', x: 26.5, y: 14.5, z: -9, yaw: 0, w: 11, h: 5 }, { n: 'Hanging frame', x: cx + 22, y: ch - 15, z: cz - 1.2, yaw: 0, w: 5.6, h: 2.5 }, { n: 'Pipe thread', x: 8, y: 1.65, z: 34, yaw: 0, w: 2.6, h: 2.6 }, { n: 'Top pipe', x: 9.6, y: 4.4, z: 34, yaw: 0, w: 2.6, h: 2.6 }, { n: 'Container slot', x: -34, y: 1.3, z: 11.5, yaw: 90, w: 4.2, h: 2.6 }, { n: 'Silo legs', x: 34, y: 2.1, z: -16, yaw: 0, w: 4.6, h: 4.2 }];
        w.gates.forEach(q => { q.open = 1; q.yaw = q.yaw || 0; gate(w, q); q.cy = q.y; });
        const L = []; for (let i = 0; i < 2600 && L.length < (lite ? 140 : 260); i++) { const x = rr(-190, 190), z = rr(-190, 190), d = Math.hypot(x, z); if (d < 64 || fbm(x * .03, z * .03, 2) < .38) continue; L.push({ x, z, y: w.ground.at(x, z), s: rr(7, 15) }); } for (const [x, z, s] of [[-26, 30, 7], [22, 38, 8], [-12, -24, 9], [6, -26, 7], [50, 6, 9]]) L.push({ x, z, y: 0, s }); trees(w, L, 'leaf', lite);
        tufts(w, lite ? 3500 : 9000, 80, 0, 0, ['#8d9550', '#a39f5c', '#74823f', '#b7a868'], (x, z) => (x > -21 && x < 21 && z > -15 && z < 5) || fbm(x * .07, z * .07 + 5, 3) < .45);
      },
    },
    ridge: {
      name: 'Summit dive', kind: 'race', text: 'Launch off a peak, fall 550 feet through eight rings.', start: [0, 0, 0],
      build(w, lite) {
        sky(w, { sun: [.5, .42, -.6], top: '#2f6aa6', mid: '#86b4d2', low: '#dbe4e2', glow: '#ffe3b4', fog: '#b9cbd3', dens: .0014, hs: '#cfe0ee', hg: '#6d6f62', hi: .6, lc: '#fff0d6', li: 1.4 });
        const line = z => Math.sin(z * .016) * 26;
        w.ground = new Ground(1100, 220, (x, z) => { const d = Math.hypot(x, z * (z < 0 ? .62 : 1)); let h = 190 * Math.exp(-((d / 125) ** 1.55)); h += (1 - Math.abs(fbm(x * .009 + 5, z * .009 + 2, 5) * 2 - 1)) * 62 * step(20, 130, d); const v = Math.exp(-(((x - line(z)) / 34) ** 2)) * step(-60, -170, z); h = h * (1 - v * .82); h += step(300, 520, Math.hypot(x, z)) * fbm(x * .006, z * .006, 4) * 170; const f = 1 - step(4, 9, Math.hypot(x, z)); return h * (1 - f) + 190 * f; });
        w.scene.add(w.ground.mesh(lam(TX.grass), (x, z, h, C) => { const s = w.ground.slope(x, z), n = fbm(x * .04, z * .04, 3), rock = step(.62, 1, s + (n - .5) * .5), snow = step(150, 172, h + (n - .5) * 50) * (1 - step(1.3, 2, s)); C.setHSL(.24 + (n - .5) * .08, .28, .32 + (n - .5) * .16); C.lerp(new T.Color('#8c877f'), rock); C.lerp(new T.Color('#f4f7f8'), snow); }));
        const k = w.kit; k.mat('plain', lam(TX.plain)); k.mat('conc', lam(TX.concrete));
        w.gates = [[-26, 5], [-62, 6], [-100, 7], [-150, 7], [-205, 6], [-262, 6], [-318, 6], [-372, 6]].map(([z, y], i, A) => { const x = i < 3 ? line(z) * z / -170 : line(z), z2 = z - 12, x2 = i < 3 ? line(z2) * z2 / -170 : line(z2); return { x, z, y, yaw: Math.atan2(-(x2 - x), 12) / D, w: 7, h: 7, ring: 1 }; });
        w.gates.forEach((q, i) => gate(w, q, i));
        k.box('conc', 0, 190.1, 0, 3, .3, 3, 0, '#d9d4c8'); k.cyl('plain', 3.4, 190, 2.4, .06, .04, 5, '#ddd', true, 6); k.box('plain', 4, 194, 2.4, 1.2, .8, .03, 0, '#ff4b1f', false); k.box('conc', -5, 191.2, 4, 3, 2.6, 2.6, .3, '#a4856a'); k.box('plain', -5, 192.7, 4, 3.7, .25, 3.3, .3, '#6f2f25');
        const L = []; for (let i = 0; i < 16000 && L.length < (lite ? 500 : 1100); i++) { const x = rr(-330, 330), z = rr(-440, 260), h = w.ground.at(x, z); if (h > 135 || w.ground.slope(x, z) > .85 || (z < 0 && Math.abs(x - line(z)) < 13) || fbm(x * .02 + 7, z * .02, 2) < .4 || w.gates.some(q => Math.hypot(q.x - x, q.z - z) < 9)) continue; L.push({ x, z, y: h, s: rr(8, 19) }); } trees(w, L, 'pine', lite);
        w.startY = 190.3;
      },
    },
  };

  // distance from a point to one shape. t: 0 box, 1 cylinder, 2 ball, 4 rod with round ends (half length l along u)
  function hit(c, x, y, z, o) {
    let dx = x - c.x, dy = y - c.y, dz = z - c.z; if (dy > c.r + 3 || dy < -c.r - 3) return;
    if (c.t === 0) { const a = dx * c.c - dz * c.s, b = dx * c.s + dz * c.c; if (c.k) dy -= c.k * Math.max(-c.d, Math.min(c.d, b)); const qx = Math.abs(a) - c.w, qy = Math.abs(dy) - c.h, qz = Math.abs(b) - c.d; let d, nx = 0, ny = 0, nz = 0; if (qx > 0 || qy > 0 || qz > 0) { const u = Math.max(qx, 0), v = Math.max(qy, 0), t = Math.max(qz, 0); d = Math.hypot(u, v, t); if (d >= o.d) return; nx = u / d * Math.sign(a); ny = v / d * Math.sign(dy); nz = t / d * Math.sign(b); } else { d = Math.max(qx, qy, qz); if (d >= o.d) return; if (d === qx) nx = Math.sign(a) || 1; else if (d === qy) ny = Math.sign(dy) || 1; else nz = Math.sign(b) || 1; } if (c.k && ny) { const l = 1 / Math.hypot(1, c.k); if (nz === 0 && Math.abs(b) < c.d) { nz = -ny * c.k * l; ny *= l; d *= l; } } o.d = d; o.x = nx * c.c + nz * c.s; o.y = ny; o.z = -nx * c.s + nz * c.c; }
    else if (c.t === 1) { const l = Math.hypot(dx, dz) || 1e-6, q = l - c.w, v = Math.abs(dy) - c.h; const d = q > 0 && v > 0 ? Math.hypot(q, v) : Math.max(q, v); if (d >= o.d) return; o.d = d; if (q > v) { o.x = dx / l; o.y = 0; o.z = dz / l; } else { o.x = 0; o.y = Math.sign(dy) || 1; o.z = 0; } }
    else { if (c.t === 4) { const f = Math.min(1, Math.max(-1, (dx * c.ux + dy * c.uy + dz * c.uz) / c.l)) * c.l; dx -= f * c.ux; dy -= f * c.uy; dz -= f * c.uz; } const l = Math.hypot(dx, dy, dz) || 1e-6, d = l - c.w; if (d >= o.d) return; o.d = d; o.x = dx / l; o.y = dy / l; o.z = dz / l; }
  }

  function make(name, lite) {
    seed = 4242; const w = { name, map: MAPS[name], scene: new T.Scene() }; w.kit = new Kit(w.scene); w.map.build(w, lite); const col = w.kit.col; w.kit.done(); w.gates = w.gates || [];
    // coarse grid so only nearby shapes are tested
    const S = w.cell || 10, pad = S / 10, grid = new Map(), key = (i, j) => i * 4096 + j; for (const c of col) { const r = c.t === 0 ? Math.hypot(c.w, c.d) : c.t === 4 ? c.r : c.w; for (let i = Math.floor((c.x - r - pad) / S); i <= Math.floor((c.x + r + pad) / S); i++) for (let j = Math.floor((c.z - r - pad) / S); j <= Math.floor((c.z + r + pad) / S); j++) { const q = key(i, j); grid.has(q) ? grid.get(q).push(c) : grid.set(q, [c]); } }
    const none = []; w.query = (x, y, z, o) => {
      const G = w.ground, h = G.at(x, z); o.d = y - h; o.x = 0; o.y = 1; o.z = 0; if (o.d < 3) { const e = .4, a = h - G.at(x + e, z), b = h - G.at(x, z + e), l = 1 / Math.hypot(a / e, 1, b / e); o.x = a / e * l; o.y = l; o.z = b / e * l; o.d *= l; }
      for (const c of grid.get(key(Math.floor(x / S), Math.floor(z / S))) || none) {
        hit(c, x, y, z, o);
      }
    };
    if (w.moving) { const still = w.query; w.query = (x, y, z, o) => { still(x, y, z, o); w.moving(x, y, z, o); }; }   // rides
    return w;
  }
  return { make, hit, MAPS, H: { rnd, rr, noise, fbm, step, sky, Ground, tex, gate } };
})();
