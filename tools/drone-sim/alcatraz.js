// Alcatraz Island at true scale: ground, trees and footprints from USGS lidar, with the buildings lost in 1970-71 put back. +x east, +z south, y = metres above the sea.
// Ported from the "Alcatraz Island in 3D" artifact. A Builder collects the drawing per material; its boxes, beams, cylinders, walls and floors also become collision shapes (shapes()).
const ALCATRAZ = (() => {
  const THREE = window.THREE, T = THREE, DIR = window.SIM_ASSETS ? 'alcatraz/' : '/drone-sim-media/alcatraz/', PARK = DIR.replace('alcatraz/', 'park/');
  const uTime = { value: 0 }, uIn = { value: new T.Color(.5, .45, .37) }, got = {}; let wait = null, H = null, col = [], floors = [], ENV = null, lite = false;
  // ---- files
  const TEX = { asphalt_d: 1, crack_d: 1, dry_d: 1, grass_d: 1, rock_d: 1, conc_d: 1, plaster_d: 1, roof_d: 1, slate_d: 1, rust_d: 1, floor_d: 1, asphalt_n: 0, dry_n: 0, rock_n: 0, conc_n: 0, plaster_n: 0, roof_n: 0, slate_n: 0, rust_n: 0, floor_n: 0, ao: 0 };
  const load = () => wait = wait || (async () => {
    const img = f => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(f)); i.src = f; }), px = i => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); return { w: i.width, h: i.height, d: g.getImageData(0, 0, i.width, i.height).data, canvas: c }; };
    const js = async f => { const r = await fetch(DIR + f); if (!r.ok) throw new Error(f); return r.json(); };
    await Promise.all([...Object.keys(TEX).map(async n => { const t = new T.Texture(await img(/^asphalt/.test(n) ? PARK + n.replace('_d', '') + '.jpg' : DIR + n + '.jpg')); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (TEX[n]) t.encoding = T.sRGBEncoding; t.needsUpdate = true; got[n + '.jpg'] = t; }),
      ...['height', 'splat', 'far'].map(async n => { got['px' + n + '.png'] = px(await img(DIR + n + '.png')); }), ...['splat', 'shore'].map(async n => { const t = new T.Texture(await img(DIR + n + '.png')); t.needsUpdate = true; got[n + '.png'] = t; }), img(DIR + 'sky_day.jpg').then(i => { got.sky = px(i); }), ...['city', 'foliage', 'features'].map(async n => { got[n + '.json'] = await js(n + '.json'); })]);
  })().catch(e => { wait = null; throw e; });
  const tex = n => got[n], pixels = n => got['px' + n], json = n => got[n], hex = h => new T.Color(h).convertSRGBToLinear();
  // every island material: sky light only from the picture of the sky (the hemisphere light is for the drone and gates), haze mixed in before the film curve
  const LIT = T.ShaderChunk.lights_fragment_begin.replace(/#if \( NUM_HEMI_LIGHTS > 0 \)[\s\S]*?#pragma unroll_loop_end\s*#endif/, '');
  const fix = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', () => LIT).replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', '#ifdef USE_FOG\ngl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-fogDensity*fogDensity*fogDepth*fogDepth));\n#endif\n#include <tonemapping_fragment>'); };
  const std = o => { const m = new T.MeshStandardMaterial(o); m.onBeforeCompile = fix; return m; };
  // cull instanced sets by where their copies are
  const bound = im => { const g = new T.BufferGeometry(), s = im.geometry; for (const k in s.attributes) g.setAttribute(k, s.attributes[k]); g.setIndex(s.index); s.computeBoundingSphere(); const M = new T.Matrix4(), b = new T.Box3(), v = new T.Vector3(); let r = 0; for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, M); b.expandByPoint(v.setFromMatrixPosition(M)); r = Math.max(r, M.getMaxScaleOnAxis()); } g.boundingSphere = b.getBoundingSphere(new T.Sphere()); g.boundingSphere.radius += (s.boundingSphere.radius + s.boundingSphere.center.length()) * r; im.geometry = g; };
  // no leaves in or just in front of a gate
  const keep = (x, y, z) => WORLD.MAPS.alcatraz.gates.some(g => [0, 3.5, 7].some(d => Math.hypot(x - g.x + g.to[0] * d, y - g.y, z - g.z + g.to[1] * d) < g.w / 2 + 1.6));
  const NOISE = `
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;
  // ---- collisions: everything becomes boxes, upright cylinders and rods
  const boxAt = (x, y, z, w, h, d, a) => { col.push({ t: 0, x, y, z, w, h, d, c: Math.cos(a), s: Math.sin(a), r: Math.hypot(w, h, d) }); };
  function rodAt(a, b, w) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1e-6; const n = Math.ceil(l / 6); for (let i = 0; i < n; i++) { const t = (i + .5) / n, h = l / n / 2; col.push({ t: 4, x: a[0] + dx * t, y: a[1] + dy * t, z: a[2] + dz * t, ux: dx / l, uy: dy / l, uz: dz / l, l: h, w, r: h + w }); } }
  function collide(a, b, y0, y1, t = .15) { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz); if (y1 > y0) boxAt((a[0] + b[0]) / 2, (y0 + y1) / 2, (a[2] + b[2]) / 2, l / 2, (y1 - y0) / 2, Math.max(t, .05), Math.atan2(-dz, dx)); }
  const ring = (F, pts, y0, y1) => pts.forEach((p, i) => collide(F(...p, 0), F(...pts[(i + 1) % pts.length], 0), y0, y1, .05));
  function addFloor(F, pts, y, thick = .3) {   // cut into strips; sloping ones into small steps
    const V = pts.map(p => p[1]), lo = Math.min(...V), hi = Math.max(...V), flat = typeof y !== 'function', cut = [...new Set(V)], q = flat ? 1 : .6;
    if (!flat || pts.some((p, i) => { const n = pts[(i + 1) % pts.length]; return Math.abs(n[0] - p[0]) > .05 && Math.abs(n[1] - p[1]) > .05; })) for (let v = lo + q; v < hi; v += q) cut.push(v); cut.sort((a, b) => a - b);
    for (let i = 0; i < cut.length - 1; i++) { const a = cut[i], b = cut[i + 1], v = (a + b) / 2; if (b - a < 1e-3) continue; const X = []; pts.forEach((p, k) => { const n = pts[(k + 1) % pts.length]; if ((p[1] > v) !== (n[1] > v)) X.push(p[0] + (n[0] - p[0]) * (v - p[1]) / (n[1] - p[1])); }); X.sort((c, d) => c - d);
      const put = (u0, u1, Y) => { const p = F((u0 + u1) / 2, v, Y - thick / 2); boxAt(p[0], p[1], p[2], (u1 - u0) / 2, thick / 2, (b - a) / 2, F.ang); };
      for (let k = 0; k + 1 < X.length; k += 2) { if (flat) { put(X[k], X[k + 1], y); continue; } const n = Math.max(1, Math.ceil((X[k + 1] - X[k]) / .6)), s = (X[k + 1] - X[k]) / n; let u0 = X[k], y0 = y(u0 + s / 2, v); for (let j = 1; j <= n; j++) { const Y = j < n ? y(X[k] + (j + .5) * s, v) : 1e9; if (Math.abs(Y - y0) > .03) { put(u0, X[k] + j * s, y0); u0 = X[k] + j * s; y0 = Y; } } } }
  }
  // ---- local building frame: u along `ang` (deg from east), v 90 deg left of it
  function frame(cx, cy, ang) {
    const c = Math.cos(ang * Math.PI / 180), s = Math.sin(ang * Math.PI / 180);
    const f = (u, v, y) => [cx + u * c - v * s, y, -(cy + u * s + v * c)];
    f.ang = ang * Math.PI / 180; f.local = (x, z) => { const X = x - cx, Y = -z - cy; return [X * c + Y * s, -X * s + Y * c]; };
    return f;
  }
  const W0 = frame(0, 0, 0);

  // ---- geometry builder: merges everything per material
  class Builder {
    constructor(quiet) { this.b = {}; this.quiet = quiet; }
    buf(m) { return this.b[m] ??= { p: [], n: [], t: [], c: [] }; }
    tri(m, a, b, c, ua, ub, uc, col) {
      col ||= [1, 1, 1];
      const o = this.buf(m), e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l);
      o.p.push(...a, ...b, ...c); o.n.push(...n, ...n, ...n); o.t.push(...ua, ...ub, ...uc); o.c.push(...col, ...col, ...col);
    }
    quad(m, a, b, c, d, uv, col) {
      if (!uv) { const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), o = a[0] * .37 + a[2] * .61; uv = [o, a[1], o + w, a[1] + h]; }
      const [u0, v0, u1, v1] = uv;
      this.tri(m, a, b, c, [u0, v0], [u1, v0], [u1, v1], col); this.tri(m, a, c, d, [u0, v0], [u1, v1], [u0, v1], col);
    }
    box(m, F, u0, u1, v0, v1, y0, y1, col) {
      const p = (u, v, y) => F(u, v, y), q = (a, b, c, d) => this.quad(m, a, b, c, d, null, col);
      q(p(u0, v0, y0), p(u1, v0, y0), p(u1, v0, y1), p(u0, v0, y1)); q(p(u1, v0, y0), p(u1, v1, y0), p(u1, v1, y1), p(u1, v0, y1));
      q(p(u1, v1, y0), p(u0, v1, y0), p(u0, v1, y1), p(u1, v1, y1)); q(p(u0, v1, y0), p(u0, v0, y0), p(u0, v0, y1), p(u0, v1, y1));
      q(p(u0, v0, y1), p(u1, v0, y1), p(u1, v1, y1), p(u0, v1, y1)); q(p(u0, v1, y0), p(u1, v1, y0), p(u1, v0, y0), p(u0, v0, y0));
      const w = Math.abs(u1 - u0), d = Math.abs(v1 - v0), h = y1 - y0; if (!this.quiet && [w, d, h].sort((a, b) => a - b)[1] > .19) { const o = F((u0 + u1) / 2, (v0 + v1) / 2, (y0 + y1) / 2); boxAt(o[0], o[1], o[2], w / 2, h / 2, d / 2, F.ang); }
    }
    beam(m, a, b, w, col) {
      if (!this.quiet && w > .044) rodAt(a, b, w * .55);
      const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      const s = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(w / 2);
      const t = new THREE.Vector3().crossVectors(s, d).normalize().multiplyScalar(w / 2);
      const k = (o, i, j) => [o[0] + s.x * i + t.x * j, o[1] + s.y * i + t.y * j, o[2] + s.z * i + t.z * j], C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (let i = 0; i < 4; i++) { const [p, q] = [C[i], C[(i + 1) % 4]]; this.quad(m, k(a, ...q), k(a, ...p), k(b, ...p), k(b, ...q), null, col); }
    }
    cyl(m, x, n, r0, r1, y0, y1, seg = 20, cap = true, col) {
      for (let i = 0; i < seg; i++) {
        const a = i / seg * 6.28319, b = (i + 1) / seg * 6.28319, P = (r, t, y) => [x + Math.cos(t) * r, y, -(n + Math.sin(t) * r)], o = this.buf(m), s = o.n.length;
        this.quad(m, P(r0, a, y0), P(r0, b, y0), P(r1, b, y1), P(r1, a, y1), [a * r0, y0, b * r0, y1], col);
        if (seg > 10) for (const [k, t] of [a, b, b, a, b, a].entries()) { o.n[s + k * 3] = Math.cos(t); o.n[s + k * 3 + 1] = 0; o.n[s + k * 3 + 2] = -Math.sin(t); }
        if (cap) this.tri(m, [x, y1, -n], P(r1, a, y1), P(r1, b, y1), [x, n], [x + Math.cos(a) * r1, n + Math.sin(a) * r1], [x + Math.cos(b) * r1, n + Math.sin(b) * r1], col);
      }
      if (!this.quiet && Math.max(r0, r1) > .06) { const k = Math.abs(r0 - r1) > .3 ? 5 : 1; for (let i = 0; i < k; i++) { const h = (y1 - y0) / k, r = Math.max(r0 + (r1 - r0) * i / k, r0 + (r1 - r0) * (i + 1) / k); this.col1(x, y0 + (i + .5) * h, -n, r, h / 2); } }
    }
    col1(x, y, z, w, h) { col.push({ t: 1, x, y, z, w, h, r: Math.hypot(w, h) }); }
    // flat polygon (optionally with rectangular holes), facing up or down
    poly(m, F, pts, y, holes = [], down, col) {
      const v = pts.map(p => new THREE.Vector2(...p)), h = holes.map(([a, b, c, d]) => [[a, c], [a, d], [b, d], [b, c]].map(p => new THREE.Vector2(...p)));
      const all = [...v, ...h.flat()];
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, h)) {
        let T = [all[a], all[b], all[c]]; const s = (T[1].x - T[0].x) * (T[2].y - T[0].y) - (T[1].y - T[0].y) * (T[2].x - T[0].x); if ((s > 0) === !!down) T.reverse();
        this.tri(m, ...T.map(q => F(q.x, q.y, y)), ...T.map(q => [q.x, q.y]), col);
      }
    }
    // wall a->b (outside on the right). ops: [{s,w,y,h,door}] openings; inner = thickness when the inside is visible
    wall(m, F, a, b, y0, y1, ops = [], { inner, innerMat, glass = 'glass', sill = true, nocol, col } = {}) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), du = (b[0] - a[0]) / L, dv = (b[1] - a[1]) / L, T = inner || .3;
      const P = (s, y, d = 0) => F(a[0] + du * s - dv * d, a[1] + dv * s + du * d, y);           // d = depth inward
      ops = ops.filter(o => o.s - o.w / 2 > .05 && o.s + o.w / 2 < L - .05);
      const X = [...new Set([0, L, ...ops.flatMap(o => [o.s - o.w / 2, o.s + o.w / 2])])].sort((p, q) => p - q), Y = [...new Set([y0, y1, ...ops.flatMap(o => [Math.max(y0, o.y), Math.min(y1, o.y + o.h)])])].sort((p, q) => p - q);
      const ox = a[0] * .7 + a[1] * 1.3;
      for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) {
        const mx = (X[i] + X[i + 1]) / 2, my = (Y[j] + Y[j + 1]) / 2; if (ops.some(o => Math.abs(mx - o.s) < o.w / 2 && my > o.y && my < o.y + o.h)) continue;
        const uv = [ox + X[i], Y[j], ox + X[i + 1], Y[j + 1]];
        this.quad(m, P(X[i], Y[j]), P(X[i + 1], Y[j]), P(X[i + 1], Y[j + 1]), P(X[i], Y[j + 1]), uv, col);
        if (inner) this.quad(innerMat || m, P(X[i + 1], Y[j], T), P(X[i], Y[j], T), P(X[i], Y[j + 1], T), P(X[i + 1], Y[j + 1], T), uv);
      }
      for (const o of ops) {
        const s0 = o.s - o.w / 2, s1 = o.s + o.w / 2, h0 = o.y, h1 = o.y + o.h;
        this.quad(m, P(s0, h0), P(s1, h0), P(s1, h0, T), P(s0, h0, T)); this.quad(m, P(s0, h1, T), P(s1, h1, T), P(s1, h1), P(s0, h1));
        this.quad(m, P(s0, h0, T), P(s0, h1, T), P(s0, h1), P(s0, h0)); this.quad(m, P(s1, h0), P(s1, h1), P(s1, h1, T), P(s1, h0, T));
        if (!o.door && !o.open) {
          const k = Math.floor(Math.abs(Math.sin(s0 * 12.9 + a[0] * 7.7 + h0 * 3.1 + a[1]) * 4371)) % 4, g = [(k % 2) * .5, Math.floor(k / 2) * .5];
          this.quad(o.glass || glass, P(s0, h0, .22), P(s1, h0, .22), P(s1, h1, .22), P(s0, h1, .22), [g[0], g[1], g[0] + .5, g[1] + .5]);
          if (inner) this.quad(o.glass || glass, P(s1, h0, .24), P(s0, h0, .24), P(s0, h1, .24), P(s1, h1, .24), [g[0] + .5, g[1], g[0], g[1] + .5]);
          if (sill) { const z = .12; this.quad(m, P(s0 - .1, h0 - .16, -z), P(s1 + .1, h0 - .16, -z), P(s1 + .1, h0, -z), P(s0 - .1, h0, -z)); this.quad(m, P(s0 - .1, h0, -z), P(s1 + .1, h0, -z), P(s1 + .1, h0, 0), P(s0 - .1, h0, 0)); this.quad(m, P(s1 + .1, h0 - .16, -z), P(s0 - .1, h0 - .16, -z), P(s0 - .1, h0 - .16, 0), P(s1 + .1, h0 - .16, 0)); }
        } else if (o.door === 'shut') this.quad('steel', P(s0, h0, .2), P(s1, h0, .2), P(s1, h1, .2), P(s0, h1, .2), null, [.35, .38, .36]);
      }
      if (!nocol) {
        const gaps = ops.filter(o => (o.door && o.door !== 'shut') || o.open).sort((p, q) => p.s - q.s); let s = 0; const seg = (p, q, l, h) => q - p > .05 && collide(P(p, 0, T / 2), P(q, 0, T / 2), l, h, T / 2);
        for (const g of gaps) { seg(s, g.s - g.w / 2, y0, y1); seg(g.s - g.w / 2, g.s + g.w / 2, g.y + g.h, y1); if (g.y > y0 + .6 && g.open) seg(g.s - g.w / 2, g.s + g.w / 2, y0, g.y); s = g.s + g.w / 2; } seg(s, L, y0, y1);
      }
    }
    build(mats, scene) {
      const out = {};
      for (const [k, o] of Object.entries(this.b)) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(o.t, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3));
        if (!mats[k]) throw Error('no material ' + k);
        const me = new THREE.Mesh(g, mats[k]); me.castShadow = !mats[k].userData.noShadow; me.receiveShadow = true; me.name = k; scene?.add(me); out[k] = me;
      } return out;
    }
  }
  const windows = (L, n, w, rows, skip = []) => { const o = []; for (let i = 0; i < n; i++) if (!skip.includes(i)) for (const [y, h] of rows) o.push({ s: (i + .5) * L / n, w, y, h }); return o; };

  // ---- weathered standard material: metre UVs, large-scale tone variation, rain streaks, rust, dirt at the base
  function weathered({ map, nmap, color = [1, 1, 1], scale = .3, rough = .9, metal = 0, env = 1, grime = 1, streak = 1, nscale = 1, glow = 0, side = THREE.FrontSide }) {
    const m = new THREE.MeshStandardMaterial({ map, normalMap: nmap, roughness: rough, metalness: metal, vertexColors: true, envMapIntensity: env, side });
    m.color.setRGB(...color); m.normalScale.set(nscale, nscale);
    m.onBeforeCompile = s => { fix(s);
      s.uniforms.uIn = uIn;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vNw;').replace('#include <uv_vertex>', `#include <uv_vertex>
        vUv*=${scale.toFixed(4)};`).replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 wq=vec4(transformed,1.);vec3 wn=objectNormal;
        #ifdef USE_INSTANCING
        wq=instanceMatrix*wq;wn=mat3(instanceMatrix)*wn;
        #endif
        vW=(modelMatrix*wq).xyz;vNw=wn;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vNw;uniform vec3 uIn;' + NOISE).replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=diffuseColor.rgb*uIn*${glow.toFixed(2)}*(.62+.2*abs(vNw.x+vNw.z*.4)+.22*vNw.y)*(vW.y<41.?.88:.6+.055*clamp(vW.y-41.9,0.,9.))*(.8+.4*vn(vW.xz*.35+vW.y*.3));`).replace('#include <color_fragment>', `#include <color_fragment>
        { float side=1.-smoothstep(.3,.8,abs(vNw.y)); vec2 w=vec2(vW.x*.8+vW.z*.6,vW.y);
          float big=fbm(vW.xz*.09+vW.y*.13), mid=fbm(w*vec2(.7,.5)+3.);
          float st=fbm(vec2(w.x*2.6,w.y*.13))*fbm(vec2(w.x*.35,w.y*.2)+9.);
          diffuseColor.rgb*=mix(1.,.72+.56*big,${grime.toFixed(2)});
          diffuseColor.rgb*=mix(1.,.8+.4*mid,${grime.toFixed(2)});
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.36,.29),smoothstep(.26,.52,st)*side*.75*${streak.toFixed(2)});
          float ru=smoothstep(.62,.8,fbm(vec2(w.x*1.3,w.y*.22)+40.));
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.95,.58,.36),ru*side*.6*${streak.toFixed(2)}); }`);
    };
    m.customProgramCacheKey = () => [scale, grime, streak, glow].join();
    return m;
  }
  // Terrain, water, distant Bay, foliage.
  const E0 = -269.75, N0 = -219.75, HW = 1080, HH = 880;
  function hAt(x, z) {
    const fx = (x - E0) * 2, fy = HH - 1 - (-z - N0) * 2; if (fx < 0 || fy < 0 || fx >= HW - 1 || fy >= HH - 1) return -8;
    const i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, k = j * HW + i;
    return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + HW] * (1 - a) + H[k + HW + 1] * a) * b;
  }
  function terrain(scene) {
    const names = ['rock', 'dry', 'grass', 'asphalt', 'crack'];
    const hp = pixels('height.png'), splat = tex('splat.png'), ao = tex('ao.jpg'), T = [...names.map(n => tex(n + '_d.jpg')), tex('rock_n.jpg'), tex('asphalt_n.jpg'), tex('dry_n.jpg')];
    H = new Float32Array(HW * HH); for (let i = 0; i < H.length; i++) H[i] = (hp.d[i * 4] * 256 + hp.d[i * 4 + 1]) / 500 - 20;
    const nd = new Uint8Array(HW * HH * 4);
    for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) {
      const g = (a, b) => H[Math.min(HH - 1, Math.max(0, b)) * HW + Math.min(HW - 1, Math.max(0, a))], dx = g(i + 1, j) - g(i - 1, j), dz = g(i, j + 1) - g(i, j - 1), l = Math.hypot(dx, dz, 1), k = (j * HW + i) * 4;
      nd[k] = (-dx / l * .5 + .5) * 255; nd[k + 1] = (1 / l * .5 + .5) * 255; nd[k + 2] = (-dz / l * .5 + .5) * 255; nd[k + 3] = 255;
    }
    const nT = new THREE.DataTexture(nd, HW, HH); nT.flipY = false; nT.minFilter = THREE.LinearMipmapLinearFilter; nT.magFilter = THREE.LinearFilter; nT.generateMipmaps = true; nT.needsUpdate = true;
    for (const t of [splat, ao]) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
    const Z = lite ? 4 : 2, w = 1080 / Z, h = 880 / Z, P = new Float32Array(w * h * 3), Nn = new Float32Array(w * h * 3), I = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i, s = j * Z * HW + i * Z; P[k * 3] = E0 + i * Z / 2; P[k * 3 + 1] = H[s]; P[k * 3 + 2] = -(N0 + (HH - 1 - j * Z) / 2);
      for (let c = 0; c < 3; c++) Nn[k * 3 + c] = nd[s * 4 + c] / 127.5 - 1;
      if (i < w - 1 && j < h - 1 && Math.max(H[s], H[s + Z], H[s + Z * HW]) > -4) { const d = Math.abs(H[s] - H[s + Z * HW + Z]) < Math.abs(H[s + Z] - H[s + Z * HW]); d ? I.push(k, k + w, k + w + 1, k, k + w + 1, k + 1) : I.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setIndex(I);
    const m = new THREE.MeshStandardMaterial({ roughness: .95 });
    const U = { tS: splat, tAO: ao, tN: nT, tRock: T[0], tDry: T[1], tGrass: T[2], tAsp: T[3], tCrk: T[4], nRock: T[5], nAsp: T[6], nDry: T[7] };
    m.onBeforeCompile = s => { fix(s);
      for (const k in U) s.uniforms[k] = { value: U[k] };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW;uniform sampler2D ${Object.keys(U).join(',')};${NOISE}
        vec3 tri(sampler2D t,vec3 p,vec3 b){return texture2D(t,p.zy).rgb*b.x+texture2D(t,p.xz).rgb*b.y+texture2D(t,p.xy).rgb*b.z;}
        vec3 triC(sampler2D t,vec3 p,vec3 b){return pow(tri(t,p,b),vec3(2.2));}
        vec3 two(sampler2D t,vec2 p,float k){return pow(mix(texture2D(t,p).rgb,texture2D(t,p.yx*.37+.31).rgb,k),vec3(2.2));}
        vec3 NW,DN;float AOv,RG;`).replace('#include <map_fragment>', `
        vec2 q=vec2((vW.x-(${E0}))/540.,(-vW.z-(${N0}))/440.);
        NW=normalize(texture2D(tN,vec2(q.x,1.-q.y)).xyz*2.-1.);
        vec3 sp=texture2D(tS,q).rgb;AOv=texture2D(tAO,q).r;
        vec3 bl=pow(abs(NW),vec3(4.));bl/=bl.x+bl.y+bl.z;
        float n1=fbm(vW.xz*.11),n2=fbm(vW.xz*.9),kk=smoothstep(.3,.7,vn(vW.xz*.4));
        float rock=clamp(smoothstep(.25,.75,sp.b+(n2-.5)*.6),0.,1.),pave=smoothstep(.35,.65,sp.r+(n2-.5)*.45)*(1.-rock);
        vec3 cr=mix(triC(tRock,vW*.17,bl),triC(tRock,vW.zyx*.047+.4,bl.zyx),.45);
        float band=fbm(vec2(vW.y*1.1+n1*5.,n1*3.));
        cr=mix(vec3(dot(cr,vec3(.33))),cr,.42)*mix(vec3(1.25,1.18,1.05),vec3(2.1,1.95,1.7),band);
        cr=mix(cr,cr*vec3(.6,.72,.42),smoothstep(.45,.7,n1)*bl.y*.8);
        cr*=mix(.32,1.,smoothstep(.3,3.2,vW.y+n2*1.6));                                  // wet tide line
        cr=mix(cr,vec3(.62,.6,.55),smoothstep(.6,.78,fbm(vW.xz*.5+7.))*bl.y*.45*step(4.,vW.y)); // seabird guano on ledges
        vec3 cd=two(tDry,vW.xz*.23,kk)*vec3(1.12,1.04,.9),cg=two(tGrass,vW.xz*.3,kk);
        cg=mix(cg*vec3(.62,.82,.42),cg*vec3(1.45,1.22,.72),smoothstep(.3,.7,n1));
        vec3 c=mix(cd,cg,clamp(sp.g*(.35+n1*1.3),0.,1.));
        vec3 ca=two(tAsp,vW.xz*.2,kk)*mix(1.2,2.1,smoothstep(.3,.7,n1)),ck=two(tCrk,vW.xz*.16,kk*.5)*vec3(1.05,1.08,1.1);
        vec3 cp=mix(ca,ck,smoothstep(.42,.58,fbm(vW.xz*.045+3.)));
        cp=mix(cp,cg*.7,smoothstep(.6,.75,n2)*.55);
        c=mix(c,cp,pave);c=mix(c,cr,rock);
        c*=mix(.72,1.12,fbm(vW.xz*.03+20.));
        diffuseColor.rgb*=c;
        vec3 nr1=tri(nRock,vW*.17,bl)*2.-1.,nr2=texture2D(nAsp,vW.xz*.2).xyz*2.-1.,nr3=texture2D(nDry,vW.xz*.23).xyz*2.-1.;
        vec2 dn=mix(mix(nr3.xy,nr2.xy*.8,pave),nr1.xy*2.2,rock);DN=vec3(dn.x,0.,-dn.y);
        RG=mix(mix(.97,.86,pave),mix(.55,.92,smoothstep(.5,3.,vW.y)),rock);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=RG;')
        .replace('#include <normal_fragment_maps>', `vec3 tx=normalize(cross(NW,vec3(0.,0.,1.)+.01)),tz=cross(tx,NW);
          normal=normalize((viewMatrix*vec4(normalize(NW+(tx*DN.x+tz*DN.z)*.7),0.)).xyz);`)
        .replace('#include <aomap_fragment>', 'float aa=mix(.18,1.,smoothstep(0.,.85,AOv));reflectedLight.indirectDiffuse*=aa;reflectedLight.indirectSpecular*=aa*aa;');
    };
    const me = new THREE.Mesh(g, m); me.castShadow = me.receiveShadow = true; scene.add(me);
    return { splat: pixels('splat.png') };
  }

  function water(scene) {
    const sd = tex('shore.png'); sd.wrapS = sd.wrapT = THREE.ClampToEdgeWrapping;
    const S = 256, d = new Uint8Array(S * S * 4), h = new Float32Array(S * S), W = []; let sr = 7; const rn = () => (sr = (sr * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) { const f = 1 + Math.floor(rn() * rn() * 26), t = rn() * 6.283; W.push([Math.round(Math.cos(t) * f), Math.round(Math.sin(t) * f), rn() * 6.28, 1 / (1.6 + f)]); }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { let v = 0; for (const [a, b, p, k] of W) { const s = Math.sin((a * i + b * j) / S * 6.28318 + p); v += k * (1 - Math.abs(s)) * 1.3 + k * s * .5; } h[j * S + i] = v; }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const g = (a, b) => h[((b + S) % S) * S + (a + S) % S], dx = (g(i + 1, j) - g(i - 1, j)) * 3.2, dy = (g(i, j + 1) - g(i, j - 1)) * 3.2, l = Math.hypot(dx, dy, 1), k = (j * S + i) * 4; d[k] = (-dx / l * .5 + .5) * 255; d[k + 1] = (-dy / l * .5 + .5) * 255; d[k + 2] = 255; d[k + 3] = 255; }
    const nT = new THREE.DataTexture(d, S, S); nT.wrapS = nT.wrapT = THREE.RepeatWrapping; nT.minFilter = THREE.LinearMipmapLinearFilter; nT.magFilter = THREE.LinearFilter; nT.generateMipmaps = true; nT.anisotropy = 8; nT.needsUpdate = true;
    const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { deep: { value: new THREE.Color() }, shal: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, skyK: { value: 1 } }]);
    Object.assign(u, { nT: { value: nT }, sky: { value: null }, sd: { value: sd }, t: uTime });
    const m = new THREE.ShaderMaterial({ uniforms: u, fog: true, vertexShader: `varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){vW=(modelMatrix*vec4(position,1.)).xyz;vec4 mvPosition=viewMatrix*vec4(vW,1.);gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`, fragmentShader: `varying vec3 vW;uniform sampler2D nT,sky,sd;uniform float t,skyK;uniform vec3 deep,shal,sun,sunC;
      #include <common>
      #include <fog_pars_fragment>
      ${NOISE}
      vec3 skyAt(vec3 d){d.y=abs(d.y)+.012;d=normalize(d);return pow(textureLod(sky,vec2(atan(d.z,d.x)*.1591549+.5,asin(clamp(d.y,-1.,1.))*.3183099+.5),3.).rgb,vec3(2.2))*skyK;}
      void main(){vec3 V=normalize(cameraPosition-vW);float D=length(cameraPosition-vW);vec2 p=vW.xz;
        vec2 pw=p+vec2(fbm(p*.006),fbm(p*.006+31.))*55.;mat2 r1=mat2(.829,.559,-.559,.829),r2=mat2(.342,.94,-.94,.342),r3=mat2(-.6,.8,-.8,-.6);
        vec2 n=(texture2D(nT,pw*.0037+t*vec2(.0014,.0008)).xy-.5)*.7+(texture2D(nT,r1*pw*.0131+t*vec2(-.004,.003)).xy-.5)*exp(-D/2600.)
          +(texture2D(nT,r2*pw*.047+t*vec2(.012,-.009)).xy-.5)*1.1*exp(-D/700.)+(texture2D(nT,r3*p*.23+t*vec2(-.035,.026)).xy-.5)*.8*exp(-D/160.);
        float ch=mix(.6,1.1,fbm(p*.004+t*.01));
        vec3 N=normalize(vec3(n.x*.34*ch,1.,n.y*.34*ch));N=normalize(mix(N,vec3(0,1,0),clamp(D/9000.,0.,.75)));
        float F=.02+.98*pow(1.-max(dot(N,V),0.),5.);F=min(F,.72);
        vec3 R=reflect(-V,N);vec3 refl=skyAt(R);
        float s=texture2D(sd,vec2((p.x+400.)/800.,(-p.y+330.)/660.)).r*40.;if(abs(p.x)>398.||abs(p.y)>328.)s=40.;
        vec3 c=mix(shal,deep,smoothstep(0.,16.,s+fbm(p*.08)*6.-3.));c*=.8+.5*fbm(p*.011);
        c+=shal*.35*max(0.,n.x+n.y)*(1.-F);
        refl*=mix(.45,1.,smoothstep(0.,34.,s));
        c=mix(c,refl,F);
        vec3 Hh=normalize(V+sun);float sp=pow(max(dot(N,Hh),0.),mix(420.,140.,clamp(D/3000.,0.,1.)));c+=sunC*sp*2.2;
        float br=fbm(p*.55+vec2(t*.12,-t*.09)),wv=sin(s*1.15+t*.85+fbm(p*.06)*9.);
        float fo=smoothstep(4.5,.2,s+br*3.)*smoothstep(.3,.62,br+.25*wv)+smoothstep(.75,1.,wv)*smoothstep(12.,3.,s)*smoothstep(.42,.62,br)*.7;
        fo+=smoothstep(.70,.80,fbm(p*vec2(.12,.2)+t*vec2(.05,.03)))*smoothstep(.5,.75,fbm(p*1.1+t*.2))*.55*smoothstep(1500.,200.,D);
        c=mix(c,(sunC*.16+skyAt(vec3(0,1,0))*.75),clamp(fo,0.,.92));
        gl_FragColor=vec4(c,1.);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-fogDensity*fogDensity*fogDepth*fogDepth));
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`});
    const me = new THREE.Mesh(new THREE.PlaneGeometry(36000, 36000, 40, 40).rotateX(-Math.PI / 2), m); me.position.y = .1; me.frustumCulled = false; me.renderOrder = 1; scene.add(me); return m;
  }

  function bay(scene) {
    const f = pixels('far.png'), city = json('city.json'), S = f.w, half = 15000, st = 2 * half / (S - 1);
    const hf = new Float32Array(S * S); for (let i = 0; i < S * S; i++) { const h = (f.d[i * 4] * 256 + f.d[i * 4 + 1] - 1000) / 50, x = -half + (i % S) * st, z = -half + Math.floor(i / S) * st; hf[i] = h < 1.2 || Math.hypot(x, z) < 700 ? -25 : h; }
    const far = (x, z) => { const i = Math.round((x + half) / st), j = Math.round((z + half) / st); return Math.max(1, hf[j * S + i] || 0); };
    const g = new THREE.PlaneGeometry(2 * half, 2 * half, S - 1, S - 1).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hf[i]); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .7 });
    m.onBeforeCompile = s => { fix(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;' + NOISE).replace('#include <map_fragment>', `
        float a=fbm(vW.xz*.0021),b=fbm(vW.xz*.011),u=smoothstep(1000.,1300.,vW.z)*smoothstep(-5200.,-4700.,vW.x)*step(vW.x,4100.)+step(6500.,vW.x);
        u*=1.-smoothstep(.62,.7,fbm(vW.xz*.0014+5.))*.7;
        vec3 hill=mix(vec3(.30,.25,.13),vec3(.055,.085,.035),smoothstep(.42,.6,a*.6+b*.4));
        vec3 town=mix(vec3(.20,.19,.18),vec3(.55,.52,.48),step(.55,h21(floor(vW.xz/26.))))*(.6+.5*b);
        diffuseColor.rgb=mix(hill,town,clamp(u,0.,1.));`);
    };
    scene.add(new THREE.Mesh(g, m));
    const bm = new THREE.MeshStandardMaterial({ roughness: .75, envMapIntensity: .8 });
    bm.onBeforeCompile = s => { fix(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying float vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(instanceMatrix*vec4(position,1.)).xyz;vU=normal.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying float vU;uniform float lit;' + NOISE).replace('#include <map_fragment>', `
        vec2 c=vec2((vW.x+vW.z)*.22,vW.y*.27);float w=step(.35,fract(c.x))*step(.4,fract(c.y))*(1.-step(.5,vU));
        float fd=clamp(1.-length(vW-cameraPosition)/9000.,.35,1.);diffuseColor.rgb*=mix(1.,.45,w*fd);`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.,.74,.42)*w*lit*step(.55,h21(floor(c)));');
      s.uniforms.lit = bay.lit;
    };
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bm, city.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
    city.forEach(([x, n, w, l, a, h], i) => { const y = far(x, -n); M.compose(new THREE.Vector3(x, y + h / 2 - 5, -n), Q.setFromAxisAngle(Y, a * Math.PI / 180), new THREE.Vector3(w, h + 10, l)); im.setMatrixAt(i, M); const r = (i * 7919 % 997) / 997, k = h > 70 ? .22 + r * .4 : .42 + r * .42; im.setColorAt(i, C.setRGB(k * 1.03, k, k * (.88 + .14 * (i % 5) / 4))); });
    im.frustumCulled = false; scene.add(im);
    // bridges
    const b = new Builder(1), org = [.5, .11, .06], gry = [.42, .45, .47];
    const susp = (P, Tw, top, deck, col, wd) => {
      const at = (s, y) => { let i = 0; while (i < P.length - 2 && s > 1) { s--; i++; } const a = P[i], c = P[i + 1]; return [a[0] + (c[0] - a[0]) * s, y, -(a[1] + (c[1] - a[1]) * s)]; };
      const n = P.length - 1; for (let i = 0; i < n; i++) b.beam('m', at(i, deck), at(i + 1 - 1e-6, deck), wd, col);
      for (let i = 1; i < n; i++) { const c = at(i, 0), d = at(i + .02, 0), l = Math.hypot(d[0] - c[0], d[2] - c[2]), px = -(d[2] - c[2]) / l * wd * .8, pz = (d[0] - c[0]) / l * wd * .8; for (const s of [-1, 1]) b.beam('m', [c[0] + px * s, -5, c[2] + pz * s], [c[0] + px * s, top, c[2] + pz * s], wd * .42, col); for (const y of [deck + 28, deck + 68, deck + 110, top - 6]) if (y < top) b.beam('m', [c[0] + px, y, c[2] + pz], [c[0] - px, y, c[2] - pz], 8, col); }
      const cab = s => { const f = s - Math.floor(s), i = Math.floor(s); if (i === 0) return deck + (top - deck) * f * f; if (i >= n - 1) return deck + (top - deck) * (1 - f) ** 2; return deck + 6 + (top - deck - 6) * (2 * f - 1) ** 2; };
      for (let k = 0; k < n * 28; k++) { const s = k / 28, e = (k + 1) / 28 - 1e-6; b.beam('m', at(s, cab(s)), at(e, cab(e)), 3.2, col); b.beam('m', at(s, deck), at(s, cab(s)), .9, col); }
    };
    susp([[-4730, -1760], [-4800, -1400], [-4925, -125], [-4960, 215]], 0, 227, 70, org, 26);
    susp([[3033, -4430], [3270, -4150], [3700, -3610], [3960, -3290], [4390, -2760], [5010, -2000]], 0, 158, 62, gry, 20);
    b.build({ m: std({ vertexColors: true, roughness: .7 }) }, scene);
  }
  bay.lit = { value: 0 };

  function card(kind) {
    const c = document.createElement('canvas'); c.width = c.height = kind === 'leaf' ? 512 : 256; const g = c.getContext('2d'); if (kind === 'leaf') g.scale(2, 2); let s = kind === 'leaf' ? 5 : 11; const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
    if (kind === 'leaf') for (let i = 0; i < 1500; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 112, L = 60 + r() * 130, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * .9; g.save(); g.translate(x, y); g.rotate(r() * 6.283); g.fillStyle = `rgb(${L * .82},${L},${L * .62})`; g.beginPath(); g.ellipse(0, 0, 4 + r() * 4, 1.4 + r() * 1.5, 0, 0, 6.3); g.fill(); g.restore(); }
    else for (let i = 0; i < 120; i++) { const x = 40 + r() * 176, t = x + (r() - .5) * 120, L = 110 + r() * 130, h = 90 + r() * 150; g.strokeStyle = `rgb(${L},${L * .94},${L * .62})`; g.lineWidth = 2 + r() * 2.5; g.beginPath(); g.moveTo(x, 258); g.quadraticCurveTo(x, 256 - h * .6, t, 256 - h); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function crossed(n, w, h, base) {
    const p = [], N = [], u = [], I = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI, c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2, y0 = base ? 0 : -h / 2, tl = base ? 0 : (i - 1) * .22, k = p.length / 3; p.push(-c, y0, -s, c, y0, s, c + tl, y0 + h, s, -c + tl, y0 + h, -s); N.push(-c * .8, .7, -s * .8, c * .8, .7, s * .8, c * .5, 1, s * .5, -c * .5, 1, -s * .5); u.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(I); g.normalizeNormals(); return g;
  }
  function leafMat(kind) {
    const m = new THREE.MeshStandardMaterial({ map: card(kind), alphaTest: .42, side: THREE.DoubleSide, roughness: .85, envMapIntensity: .75 });
    m.onBeforeCompile = s => { fix(s);
      s.uniforms.t = uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float t;').replace('#include <begin_vertex>', `#include <begin_vertex>
        {vec3 o=instanceMatrix[3].xyz;transformed.xz+=vec2(sin(t*1.7+o.x*.35+o.z*.2),cos(t*1.3+o.z*.4))*${kind === 'leaf' ? '.045' : '.1*uv.y'};}`);
      // foliage: keep the shading normal upward on both faces, no black undersides
      s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', 'if(length(vViewPosition)<1.1+fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)*1.1)discard;').replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 geometryNormal=normal;');
    }; m.customProgramCacheKey = () => kind; return m;
  }
  function foliage(scene, splat) {
    const f = json('foliage.json'), feat = json('features.json');
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3(), Eu = new THREE.Euler(), C = new THREE.Color(); let s = 99; const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
    const chunks = (list, geo, mat, size, shadow) => { const G = {}; for (const o of list) (G[Math.floor(o.x / size) + ',' + Math.floor(o.z / size)] ??= []).push(o); return Object.values(G).map(L => { const im = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((o, i) => { M.compose(P.set(o.x, o.y, o.z), Q.setFromEuler(Eu.set(o.tx || 0, o.a, o.tz || 0)), Sc.set(o.s, o.s * (o.sy || 1), o.s)); im.setMatrixAt(i, M); im.setColorAt(i, C.setRGB(...o.c)); }); im.castShadow = shadow; im.receiveShadow = true; bound(im); scene.add(im); return im; }); };
    const L = [], thin = lite ? 3 : 1; for (let i = 0; i < f.length; i += 4 * thin) {
      const x = f[i] / 50, z = -f[i + 1] / 50, y = f[i + 2] / 50, h = f[i + 3] / 50; if (keep(x, y, z)) continue; const tall = h > 4.5, d = Math.sin(x * .13) + Math.cos(z * .11 + x * .05) + (r() - .5) * 1.4;
      let c = tall ? [.36, .5, .25] : d > .9 ? [.86, .74, .38] : d < -.7 ? [.38, .55, .24] : [.6, .67, .32]; const k = .75 + r() * .5; if (!tall && r() < .012) c = [.85, .3, .42];
      L.push({ x: x + (r() - .5) * .3, y: y - .15, z: z + (r() - .5) * .3, a: r() * 6.28, tx: (r() - .5) * .9, tz: (r() - .5) * .9, s: tall ? 1.5 + r() * .7 : Math.min(1.35, .75 + h * .3) * (.8 + r() * .45) * (lite ? 1.55 : 1), c: c.map(v => v * k) });
    }
    chunks(L, crossed(3, 1.15, 1.05), leafMat('leaf'), 45, true);
    const G = []; for (let i = 0; !lite && i < 150000 && G.length < 46000; i++) {
      const x = E0 + r() * 540, n = N0 + r() * 440, px = ((x - E0) * 2 | 0), py = ((N0 + 440 - n) * 2 | 0), k = (Math.min(879, py) * 1080 + px) * 4; if (splat.d[k + 1] < 110 || splat.d[k] > 90 || splat.d[k + 2] > 120) continue;
      const y = hAt(x, -n); if (y < 5) continue; const t = Math.sin(x * .06) + Math.sin(n * .08 + 1) + r(); G.push({ x, y: y - .04, z: -n, a: r() * 6.28, s: .45 + r() * .55, sy: .6 + r() * .7, c: t > .8 ? [.72, .6, .34] : [.42, .5, .22] });
    }
    const gm = chunks(G, crossed(2, 1, .75, true), leafMat('grass'), 30, false);
    const b = new Builder();
    for (const [e, n, y, h] of feat.trees) {
      if (h < 5) continue; let p = [e, y - .5, -n], w = Math.min(.9, h * .05), a = r() * 6.28, N = 5; for (let i = 0; i < N; i++) { const q = [p[0] + Math.cos(a) * h * .035, p[1] + h * .15, p[2] + Math.sin(a) * h * .035]; b.beam('bark', p, q, w); a += (r() - .5) * 2; w *= .84; p = q; if (i > 0) for (let j = 0; j < 3; j++) { const t = r() * 6.28, l = h * (.14 + r() * .16); b.beam('bark', p, [p[0] + Math.cos(t) * l, p[1] + l * .75, p[2] + Math.sin(t) * l], w * .42); } }
      collide([e - .2, 0, -n], [e + .2, 0, -n], y - 1, y + h * .6, .3);
    }
    return { grass: gm, feat, trunks: b };
  }
  // The island's real structures. Footprints and roof heights were measured from the 2023 USGS lidar;
  // facades and interiors are modelled by hand.

  function paneTex() {   // 2x2 atlas of steel-sash windows: dirty, broken and missing panes
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); let s = 3; const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
    for (let a = 0; a < 4; a++) {
      const X = (a % 2) * 512, Y = Math.floor(a / 2) * 512, nx = 4, ny = 7;
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const x = X + i * 512 / nx, y = Y + j * 512 / ny, w = 512 / nx, h = 512 / ny, k = r();
        if (k < .1) { g.clearRect(x, y, w, h); g.fillStyle = 'rgba(8,10,11,.35)'; g.fillRect(x, y, w, h); continue; }
        const v = 40 + r() * 55; g.fillStyle = k > .9 ? 'rgba(150,140,112,.95)' : `rgba(${v},${v * 1.1},${v * 1.1},${.62 + r() * .25})`; g.fillRect(x, y, w, h);
        for (let q = 0; q < 26; q++) { g.fillStyle = `rgba(${150 + r() * 60},${140 + r() * 50},${115 + r() * 40},${r() * .13})`; const R = 5 + r() * 26; g.beginPath(); g.arc(x + R + r() * (w - 2 * R), y + R + r() * Math.max(1, h - 2 * R), R, 0, 7); g.fill(); }
        if (k > .1 && k < .17) { g.globalCompositeOperation = 'destination-out'; g.beginPath(); for (let q = 0; q < 9; q++) { const t = q / 9 * 6.28, R = (12 + r() * 24); g.lineTo(x + w / 2 + Math.cos(t) * R, y + h / 2 + Math.sin(t) * R); } g.fill(); g.globalCompositeOperation = 'source-over'; }
      }
      g.strokeStyle = '#3d3a33'; for (let i = 0; i <= nx; i++) { g.lineWidth = i % nx ? 7 : 22; g.beginPath(); g.moveTo(X + i * 512 / nx, Y); g.lineTo(X + i * 512 / nx, Y + 512); g.stroke(); } for (let j = 0; j <= ny; j++) { g.lineWidth = j % ny ? 6 : 20; g.beginPath(); g.moveTo(X, Y + j * 512 / ny); g.lineTo(X + 512, Y + j * 512 / ny); g.stroke(); }
    }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
  }
  function litTex() {   // only one atlas tile in four has its lights on
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) { const v = 150 + (i * 37 + j * 61) % 105; g.fillStyle = `rgb(${v},${v * .86},${v * .7})`; g.fillRect(i * 16 + 1, j * 64 / 7 + 1, 14, 64 / 7 - 2); }
    return new THREE.CanvasTexture(c);
  }
  function materials() {
    const n = ['conc', 'plaster', 'roof', 'slate', 'rust', 'floor'], T = {}; for (const k of n) { T[k] = tex(k + '_d.jpg'); T[k + 'N'] = tex(k + '_n.jpg'); }
    const w = (k, o) => weathered({ map: T[k], nmap: T[k + 'N'], ...o }), pt = paneTex();
    const glass = std({ map: pt, roughness: .12, metalness: .3, transparent: true, side: THREE.DoubleSide, envMapIntensity: .8, vertexColors: true, depthWrite: false }); glass.userData.noShadow = true;
    const dark = std({ map: pt, roughness: .15, metalness: .35, color: hex(0x9aa4a6), envMapIntensity: .9, vertexColors: true, emissive: hex(0xffa24a), emissiveMap: litTex(), emissiveIntensity: 0 });
    const iw = { env: .1, streak: .35, rough: .7, glow: 1 };
    return {
      glass, dark,
      buff: w('plaster', { color: [1.28, 1.13, .88], scale: .22 }), white: w('plaster', { color: [1.5, 1.44, 1.32], scale: .22 }), pale: w('plaster', { color: [1.3, 1.25, 1.12], scale: .2, streak: 1.1 }),
      conc: w('conc', { color: [2.5, 2.55, 2.5], scale: .3, nscale: .8, streak: .6 }), wallc: w('conc', { color: [2.2, 2.15, 1.95], scale: .25, streak: .5 }),
      roof: w('roof', { color: [2.1, 2.05, 1.95], scale: .16, streak: 0, rough: .95 }), wroof: w('roof', { color: [5.2, 5.1, 4.9], scale: .16, streak: 0 }), slate: w('slate', { color: [1.3, 1.02, .9], scale: .28, streak: .3, side: THREE.DoubleSide }), rroof: w('slate', { color: [2.1, .95, .62], scale: .28, streak: .3, side: THREE.DoubleSide }),
      quay: w('floor', { color: [3.1, 2.95, 2.65], scale: .22, streak: 0, rough: .85 }), ipaint: w('floor', { color: [6, 6, 6], scale: .4, env: .1, glow: .9, rough: .6 }),
      rust: w('rust', { color: [.85, .85, .85], scale: .3, rough: .7, metal: .25 }), tank: w('rust', { color: [1.25, 1.2, 1.12], scale: .12, rough: .65, metal: .2 }), steel: w('floor', { color: [2.2, 2.2, 2.2], scale: .5, rough: .5, metal: .6 }), paint: w('floor', { color: [6, 6, 6], scale: .4, rough: .6 }),
      iwall: w('plaster', { color: [1.25, 1.2, 1.02], scale: .25, ...iw }), ifloor: w('floor', { color: [2.6, 2.4, 2.1], scale: .3, env: .3, streak: 0, rough: .3, glow: .75 }), iceil: w('plaster', { color: [1.2, 1.17, 1.05], scale: .2, env: .06, streak: .5, glow: 1 }), bars: w('floor', { color: [3.2, 3.3, 3.0], scale: .5, env: .3, rough: .45, metal: .3, glow: .7 }),
      bark: w('conc', { color: [1.5, 1.2, .9], scale: .6 }), lamp: std({ color: 0xffffff, emissive: hex(0xffd9a0), emissiveIntensity: .3, vertexColors: true }),
      wire: std({ color: hex(0x55585a), metalness: .7, roughness: .5, vertexColors: true })
    };
  }
  const shell = (b, F, P, y0, y1, m, winFor, o = {}) => P.forEach((p, i) => { const q = P[(i + 1) % P.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); b.wall(m, F, p, q, y0, y1, winFor ? winFor(i, L) : [], { glass: 'dark', ...o }); });
  function flatRoof(b, F, P, y, par, wallM, roofM = 'roof', holes = [], corn = .25) {
    b.poly(roofM, F, P, y, holes); addFloor(F, P, y); const n = P.length;
    const inset = d => P.map((p, i) => { const a = P[(i + n - 1) % n], c = P[(i + 1) % n], n1 = nrm(a, p), n2 = nrm(p, c), k = d / (1 + n1[0] * n2[0] + n1[1] * n2[1]); return [p[0] - (n1[0] + n2[0]) * k, p[1] - (n1[1] + n2[1]) * k]; }), nrm = (a, c) => { const l = Math.hypot(c[0] - a[0], c[1] - a[1]); return [(c[1] - a[1]) / l, -(c[0] - a[0]) / l]; };
    const I = inset(.35), O = inset(-corn);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.quad(wallM, F(...P[i], y + par), F(...P[j], y + par), F(...I[j], y + par), F(...I[i], y + par)); b.quad(wallM, F(...I[j], y), F(...I[i], y), F(...I[i], y + par), F(...I[j], y + par));
      if (corn) { const a = y - .15, c = y + .3; b.quad(wallM, F(...O[i], a), F(...O[j], a), F(...O[j], c), F(...O[i], c)); b.quad(wallM, F(...O[i], c), F(...O[j], c), F(...P[j], c), F(...P[i], c)); b.quad(wallM, F(...P[i], a), F(...P[j], a), F(...O[j], a), F(...O[i], a)); } }
  }
  function gable(b, F, u0, u1, v0, v1, ye, yr, m, wm, o = .5) {   // ridge along u
    const vm = (v0 + v1) / 2, k = (yr - ye) / (vm - v0), e = ye - o * k;
    b.quad(m, F(u0 - o, v0 - o, e), F(u1 + o, v0 - o, e), F(u1 + o, vm, yr), F(u0 - o, vm, yr)); b.quad(m, F(u1 + o, v1 + o, e), F(u0 - o, v1 + o, e), F(u0 - o, vm, yr), F(u1 + o, vm, yr));
    b.tri(wm, F(u1, v0, ye), F(u1, v1, ye), F(u1, vm, yr), [v0, ye], [v1, ye], [vm, yr]); b.tri(wm, F(u0, v1, ye), F(u0, v0, ye), F(u0, vm, yr), [v1, ye], [v0, ye], [vm, yr]);
    addFloor(F, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], (u, v) => yr - Math.abs(v - vm) * k);
    for (const u of [u0, u1]) for (let i = 0; i < 8; i++) { const a = v0 + (v1 - v0) * i / 8, c = v0 + (v1 - v0) * (i + 1) / 8; collide(F(u, a, 0), F(u, c, 0), ye, yr - Math.abs((a + c) / 2 - vm) * k, .05); }
  }
  const rail = (b, F, a, c, y, m = 'bars', solid = true) => { const L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.round(L / 2)); for (const h of [.55, 1.05]) b.beam(m, F(...a, y + h), F(...c, y + h), .045); for (let i = 0; i <= n; i++) { const p = [a[0] + (c[0] - a[0]) * i / n, a[1] + (c[1] - a[1]) * i / n]; b.beam(m, F(...p, y), F(...p, y + 1.05), .05); } };
  function stairs(b, m, F, u0, u1, v0, v1, y0, y1) { const n = Math.ceil(Math.abs(y1 - y0) / .18), lo = Math.min(y0, y1) - 1; for (let i = 0; i < n; i++) { const a = u0 + (u1 - u0) * i / n, c = u0 + (u1 - u0) * (i + 1) / n; b.box(m, F, Math.min(a, c), Math.max(a, c), v0, v1, lo, y0 + (y1 - y0) * (i + 1) / n); } }

  const FL = 41.9;
  const interiors = [];   // {F,poly,y0,y1} used for exposure and music of light
  function build(scene, M, feat, trunks) {
    const b = trunks, C = frame(10, -5, -45);
    // ---------- Cellhouse + administration
    { const P = [[-21, -22], [28, -22], [28, -12], [45, -12], [45, -9], [60, -9], [60, 27], [-3, 27], [-3, 17], [-21, 17]], RF = 51.4;
      const sk = [[-14, 12, 1.6, 4.6], [15, 39, 1.2, 4.2], [2, 12, 12.7, 15.2], [15, 39, 12.7, 15.2], [-14, 12, -10.4, -8], [15, 23, -10.4, -8]];
      const tall = L => windows(L, Math.max(1, Math.round(L / 4.6)), 2.1, [[43.6, 6.1]]);
      shell(b, C, P, 35, RF + .85, 'buff', (i, L) => {
        if (i === 5) return [...windows(L, 9, 1.5, [[43, 2.4], [47.2, 2.6]], [4]), { s: L / 2, w: 2.8, y: FL, h: 3.4, door: 1 }, { s: L / 2, w: 1.5, y: 47.2, h: 2.6 }];
        if (i === 4) return windows(L, 3, 1.5, [[43, 2.4], [47.2, 2.6]]);
        if (i === 9) return [...windows(L, 8, 2.1, [[43.6, 6.1]], [1]), { s: 33, w: 2.4, y: FL, h: 2.8, door: 1 }];   // door out to the yard steps
        return L < 4 ? [] : tall(L);
      }, { glass: 'glass', inner: .5, innerMat: 'iwall' });
      flatRoof(b, C, P, RF, .85, 'buff', 'wroof', sk, .35); b.poly('iceil', C, P, RF - .5, sk, true); b.poly('ifloor', C, P, FL); addFloor(C, P, FL); interiors.push({ F: C, P, y0: FL - 1, y1: RF - .4 });
      for (const [a, c, d, e] of sk) {
        for (const [p, q] of [[[a, d], [c, d]], [[c, d], [c, e]], [[c, e], [a, e]], [[a, e], [a, d]]]) { b.quad('buff', C(...p, RF), C(...q, RF), C(...q, RF + .8), C(...p, RF + .8)); b.quad('iceil', C(...q, RF - .5), C(...p, RF - .5), C(...p, RF + .8), C(...q, RF + .8)); }
        const m = (d + e) / 2, o = C((a + c) / 2, m, RF + .45); boxAt(o[0], o[1], o[2], (c - a) / 2, .85, (e - d) / 2, C.ang); for (let u = a; u < c - .1; u += 2) { const w = Math.min(c, u + 2); b.quad('glass', C(u, d, RF + .8), C(w, d, RF + .8), C(w, m, RF + 1.5), C(u, m, RF + 1.5), [0, 0, .5, .5]); b.quad('glass', C(w, e, RF + .8), C(u, e, RF + .8), C(u, m, RF + 1.5), C(w, m, RF + 1.5), [.5, 0, 1, .5]); b.beam('bars', C(u, d, RF + .8), C(u, m, RF + 1.5), .09); b.beam('bars', C(u, m, RF + 1.5), C(u, e, RF + .8), .09); }
      }
      for (let i = 0; i < 22; i++) { const u = -18 + (i * 7.3) % 74, v = -8 + (i * 11.7) % 23; if (sk.some(s => u > s[0] - 1 && u < s[1] + 1 && v > s[2] - 1 && v < s[3] + 1) || u < -19) continue; i % 3 ? b.cyl('rust', C(u, v, 0)[0], -C(u, v, 0)[2], .25, .25, RF, RF + 1.1, 10) : b.box('steel', C, u, u + 1.6, v, v + 1.2, RF, RF + .9, [.8, .8, .78], true); }
      // front steps, entrance surround, flagpole
      b.box('buff', C, 60, 60.7, 6.8, 7.5, FL - .6, 46.6); b.box('buff', C, 60, 60.7, 10.5, 11.2, FL - .6, 46.6); b.box('buff', C, 60, 61, 6.4, 11.6, 46.6, 47.1); b.box('conc', C, 60, 62.4, 6, 12, 41, FL, null, true); { const p = C(68, 20, 0), y = hAt(p[0], p[2]); b.cyl('white', p[0], -p[2], .09, .05, y, y + 13, 8); }
      // yard door: landing and steps down
      stairs(b, 'conc', C, -31.5, -22.6, -17.2, -14.8, hAt(...((p) => [p[0], p[2]])(C(-32, -16, 0))), FL); b.box('conc', C, -22.6, -21, -17.2, -14.8, 36, FL, null, true); rail(b, C, [-22.6, -17.2], [-21, -17.2], FL, 'steel');
      // administration partition
      b.wall('iwall', C, [45, 26.4], [45, -8.6], FL, RF - .5, [{ s: 12.4, w: 2.6, y: FL, h: 3, door: 1 }, { s: 23.5, w: 2.6, y: FL, h: 3, door: 1 }, ...[4, 18, 30].map(s => ({ s, w: 1.8, y: 43.2, h: 1.4 }))], { inner: .3, innerMat: 'iwall', sill: false });
      b.box('ipaint', C, 50, 52.6, 14, 15.1, FL, FL + 1.05, [.32, .24, .17], true); b.box('ipaint', C, 49, 50.4, -5, -2, FL, FL + .78, [.3, .24, .18], true);
      cells(b, C, scene, M);
      // ---------- dining hall and kitchen
      const D = [[-66, -8], [-21, -8], [-21, 13], [-66, 13], [-66, 10], [-73, 10], [-73, -4], [-66, -4]];
      shell(b, C, D, 33, 51.2, 'buff', (i, L) => i === 1 || L < 5 ? [] : [...windows(L, Math.round(L / 4.4), 2, [[43.2, 5]]), ...windows(L, Math.round(L / 4.4), 1.4, [[38.2, 1.7]])]); flatRoof(b, C, D, 50.4, .8, 'buff', 'wroof', [], .3);
      for (const [u, v] of [[-55, 6], [-44, -3], [-34, 7], [-28, -4]]) b.box('steel', C, u, u + 1.8, v, v + 1.6, 50.4, 51.7, [.75, .75, .7], true);
    }
    // ---------- Building 64 barracks
    { const F = frame(120, -5, -35), P = [[-50, -3], [15, -4.5], [20, -16], [36.5, -8], [27, 15], [-50, 16]], R1 = [-41, 6.5], R2 = [21, 5.8], R3 = [23.5, -6];
      shell(b, F, P, 2.5, 26.9, 'white', (i, L) => { const front = i === 3 || i === 4, n = Math.max(2, Math.round(L / 3.4)); return L < 12 && !front ? windows(L, 3, 1.1, [[20.3, 2], [23.6, 2]]) : front ? [...windows(L, n, 1.15, [[14.6, 2.1], [18.6, 2.1], [22.7, 2.1]]), ...windows(L, Math.round(L / 6), 2.6, [[4.6, 3.4]]).map(o => ({ ...o, w: 2 })), ...windows(L, Math.round(L / 6), 1.3, [[10, 1.4]])] : windows(L, n, 1.15, [[21.2, 2.1], [24.2, 1.6]]); });
      const o = 1.0, E = [[-51, -4], [14.6, -5.5], [19.6, -17.3], [37.8, -8.4], [27.6, 16], [-51, 17]], y = 26.5, r = 30.3, q = (a, c, d, e) => b.quad('slate', F(...a, y), F(...c, y), F(...d, r), F(...e, r));
      q(E[0], E[1], R2, R1); q(E[1], E[2], R3, R2); b.tri('slate', F(...E[2], y), F(...E[3], y), F(...R3, r), [0, 0], [20, 0], [10, 10]); q(E[3], E[4], R2, R3); q(E[4], E[5], R1, R2); b.tri('slate', F(...E[5], y), F(...E[0], y), F(...R1, r), [0, 0], [21, 0], [10, 10]); b.poly('white', F, E, y, [], true); { const T = [[E[0], E[1], R2], [E[0], R2, R1], [E[1], E[2], R3], [E[1], R3, R2], [E[2], E[3], R3], [E[3], E[4], R2], [E[3], R2, R3], [E[4], E[5], R1], [E[4], R1, R2], [E[5], E[0], R1]], R = [R1, R2, R3]; addFloor(F, E, (u, v) => { for (const [a, c, d] of T) { const D = (c[1] - d[1]) * (a[0] - d[0]) + (d[0] - c[0]) * (a[1] - d[1]), l = ((c[1] - d[1]) * (u - d[0]) + (d[0] - c[0]) * (v - d[1])) / D, m = ((d[1] - a[1]) * (u - d[0]) + (a[0] - d[0]) * (v - d[1])) / D; if (l > -.01 && m > -.01 && l + m < 1.01) return y + (r - y) * (l * R.includes(a) + m * R.includes(c) + (1 - l - m) * R.includes(d)); } return y; }, .5); }
      // casemate band, dock-side balconies, bridge entries
      b.box('conc', F, -50.3, 27.2, 15.4, 16.6, 12.8, 13.4); for (const v of [17.8, 21.8]) { b.box('conc', F, -47, 24, 16, 17.7, v - .15, v); rail(b, F, [-47, 17.6], [24, 17.6], v, 'steel', false); for (let u = -47; u <= 24; u += 7.1) b.box('paint', F, u - .1, u + .1, 17.4, 17.6, u === -47 ? 13 : 13, v, [.75, .73, .68]); }
      for (const u of [-30, 7]) { b.box('white', F, u - 2.6, u + 2.6, -8.5, -3.6, 14, 23.6, null, true); gable(b, frame(F(u, -6, 0)[0], -F(u, -6, 0)[2], 55), -2.5, 2.8, -2.6, 2.6, 23.6, 25, 'slate', 'white', .3); }
      for (const u of [-38, -18, 6, 20]) { b.box('buff', F, u - .7, u + .7, 6, 7.4, 29, 32.4, [.8, .62, .55]); }
    }
    // ---------- New Industries (open factory hall, walk in)
    { const F = frame(-140, 84.1, -61.1), P = [[-47.5, -10.2], [47.5, -10.2], [47.5, 10.2], [-47.5, 10.2]], y = 14.35;
      shell(b, F, P, 11.5, 23.1, 'pale', (i, L) => { if (i % 2 === 0) return [...windows(L, 17, 4.1, [[15.6, 2.7], [19.2, 2.5]], i ? [] : [3, 12]), ...(i ? [] : [3, 12].map(k => ({ s: (k + .5) * L / 17, w: 3.2, y, h: 3.6, door: 1 })))]; return [...windows(L, 4, 3.6, [[19.2, 2.5]]), { s: L / 2, w: 4, y, h: 4, door: 1 }]; }, { glass: 'glass', inner: .4, innerMat: 'iwall' });
      const H = []; for (let i = 0; i < 6; i++) H.push([-42 + i * 15, -36 + i * 15, -1.4, 1.4]);
      flatRoof(b, F, P, 22.4, .7, 'pale', 'roof', H, .3); b.poly('iceil', F, P, 22, H, true); b.poly('ifloor', F, P, y); addFloor(F, P, y); interiors.push({ F, P, y0: 13, y1: 22.1 });
      for (const [a, c, d, e] of H) for (const [p, q] of [[[a, d], [c, d]], [[c, d], [c, e]], [[c, e], [a, e]], [[a, e], [a, d]]]) { b.quad('pale', F(...p, 22.4), F(...q, 22.4), F(...q, 23.1), F(...p, 23.1)); b.quad('iceil', F(...q, 22), F(...p, 22), F(...p, 23.1), F(...q, 23.1)); b.beam('bars', F(...p, 23.1), F(...q, 23.1), .12); }
      for (let u = -42; u <= 42; u += 7) { b.box('iwall', F, u - .3, u + .3, -3.9, -3.3, y, 21.4, null, true); b.box('iwall', F, u - .3, u + .3, 3.3, 3.9, y, 21.4, null, true); b.box('iwall', F, u - .22, u + .22, -9.7, 9.7, 21.2, 22); }
      let k = 0; for (const [u, v, w] of [[-36, 6, 2.4], [-25, -6.5, 3], [-14, 6.6, 2], [-4, -7, 2.6], [9, 6, 3], [20, -6.4, 2.2], [30, 6.6, 2.8], [38, -6.5, 2]]) { const c = [[.42, .34, .22], [.3, .36, .3], [.5, .42, .28]][k++ % 3]; b.box('ipaint', F, u, u + w, v - .7, v + .7, y, y + 1, c, true); if (k % 2) b.box('ipaint', F, u + .3, u + w - .5, v - .5, v + .6, y + 1, y + 1.8, c, true); }
      b.box('pale', F, -51, -47.5, -6, 0, 13, 20.6, null, true);
    }
    // ---------- Model Industries
    { const F = frame(-203, 143, -45), P = [[-17, -9], [-7.5, -8.5], [-5.5, -17], [12, -15], [12.5, -10.5], [25.5, -8], [24, 2], [.5, -1], [-1, 12.5], [-20, 10]];
      shell(b, F, P, 2, 26.3, 'pale', (i, L) => L < 6 ? [] : windows(L, Math.round(L / 4), 2.7, [[15.6, 2.3], [19.2, 2.2], [22.8, 2]])); flatRoof(b, F, P, 25.7, .6, 'pale', 'roof', [], .3); b.box('pale', F, -4.5, 1, -2, 3, 25.7, 28.4, null, true); b.box('rust', F, 8, 9, -9, -8, 25.7, 27, null, true); }
    // ---------- Power house
    { const F = frame(-135, 163, 0), T = [[[[1, -9], [20, -9], [25, -4], [31, 4], [23, 7], [1, 7]], 8, 23.4], [[[-7, -9], [1, -9], [1, 7.5], [-7, 7.5]], 12, 18.6], [[[-22, -8.5], [-7, -8.5], [-7, 5.5], [-22, 5.5]], 12, 16.4], [[[0, 7], [7.5, 7], [7.5, 17], [0, 17]], 3, 18.4], [[[22, 7], [34, 4], [35, 14], [25, 16]], 5, 15.8]];
      T.forEach(([P, y0, y1], j) => { shell(b, F, P, y0, y1 + .5, 'buff', (i, L) => L < 7 ? [] : j === 0 ? windows(L, Math.round(L / 4), 2.2, [[15.6, 5.2]]) : windows(L, Math.round(L / 3.6), 1.5, [[y1 - 3, 1.9]])); flatRoof(b, F, P, y1, .5, 'buff', 'roof'); });
      b.cyl('buff', -120.3, 173, 2.1, 1.35, 6, 53.4, 24, true, null, true); b.cyl('rust', -120.3, 173, 1.62, 1.6, 50.4, 51.2, 24, false); b.cyl('conc', -120.3, 173, 2.6, 2.5, 6, 11, 24);
      b.cyl('tank', -128.3, 141, 2.7, 2.7, 18, 23.2, 24, true, null, true); }
    // ---------- Quartermaster warehouse
    { const F = frame(-96, 152, -37), P = [[-15, -6.3], [19.5, -6.3], [19.5, 7.5], [-15, 7.5]]; shell(b, F, P, 7, 26.7, 'buff', (i, L) => windows(L, Math.round(L / 4), 1.6, [[15.4, 2.1], [19.2, 2.1], [23, 2.1], ...(i === 2 ? [[11, 2]] : [])])); gable(b, F, -15, 19.5, -6.3, 7.5, 26.7, 31, 'rroof', 'buff', .6); b.box('conc', F, 12, 16, -12, -6.3, 14, 19.2, null, true); }
    // ---------- Guardhouse / sally port + chapel
    { const F = frame(45, 66, -30); shell(b, F, [[6, -5], [29, -5], [29, 5], [6, 5]], 2, 19.2, 'conc', (i, L) => windows(L, Math.round(L / 3.4), 1.1, [[15.8, 2], ...(i === 2 ? [[11, 1.6]] : [])]), { col: [1.05, .98, .88] }); gable(b, F, 6, 29, -5, 5, 19.2, 21.6, 'rroof', 'white');
      const G = frame(45, 66, 60), r = [[-7, -6], [10, -6], [10, 4], [-7, 4]]; shell(b, G, r, 2, 20.6, 'white', (i, L) => windows(L, Math.round(L / 3.3), 1.2, [[14.2, 1.9], [17.6, 2]])); gable(b, G, -7, 10, -6, 4, 20.6, 23.8, 'rroof', 'white');
      shell(b, F, [[-26, -7.5], [-6, -7.5], [-6, 0], [-26, 0]], 8, 17, 'conc', (i, L) => windows(L, Math.round(L / 3.4), 1.4, [[14.2, 1.7]])); flatRoof(b, F, [[-26, -7.5], [-6, -7.5], [-6, 0], [-26, 0]], 17, .3, 'conc', 'roof'); }
    // ---------- Lighthouse (octagonal concrete tower, 1909)
    { const x = 76.6, n = -52; b.cyl('white', x, n, 2.45, 1.75, 39, 63.6, 8, false, null, true); b.cyl('white', x, n, 3, 2.8, 39, 42.6, 8); b.cyl('white', x, n, 1.8, 2.9, 63.6, 65, 8, true); b.cyl('conc', x, n, 3, 3, 65, 65.25, 16); b.cyl('white', x, n, 1.55, 1.55, 65.25, 66.3, 8); b.cyl('glass', x, n, 1.45, 1.45, 66.3, 68, 8, false); b.cyl('lamp', x, n, .45, .45, 66.4, 67.7, 12); b.cyl('steel', x, n, 1.85, .25, 68, 69.3, 8, true, [.32, .32, .32]); b.cyl('steel', x, n, .05, .02, 69.3, 71.2, 5, true);
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, c = (i + 1) / 8 * 6.283, p = (t, r, y) => [x + Math.cos(t) * r, y, -(n + Math.sin(t) * r)]; b.beam('steel', p(a, 1.5, 66.3), p(a, 1.5, 68), .1, [.35, .35, .35]); for (const h of [.5, 1]) b.beam('steel', p(a, 2.85, 65.25 + h), p(c, 2.85, 65.25 + h), .05); b.beam('steel', p(a, 2.85, 65.2), p(a, 2.85, 66.25), .06); if (i % 2) for (const h of [46, 52.5, 59]) { const r = 2.45 - (h - 39) * .0285 - .02, m = (a + c) / 2, d = .32; b.quad('dark', p(m - d / r, r * .985, h), p(m + d / r, r * .985, h), p(m + d / r, r * .97, h + 1.7), p(m - d / r, r * .97, h + 1.7), [0, 0, .25, .3]); } } }
    // ---------- Water tower
    { const x = -72.2, n = 94.2, y = 29.6; b.cyl('tank', x, n, 5.5, 5.5, 48.6, 58, 36, false); b.cyl('tank', x, n, 5.9, .4, 58, 60.6, 36, true); b.cyl('tank', x, n, .6, 5.5, 46.6, 48.6, 36, false); b.cyl('rust', x, n, 6.3, 6.3, 48.3, 48.5, 36); b.cyl('rust', x, n, .5, .5, y, 47, 14, true, null, true);
      const L = (i, h) => { const a = i / 6 * 6.283, r = 7.2 - (h - y) / 19 * 1.9; return [x + Math.cos(a) * r, h, -(n + Math.sin(a) * r)]; };
      for (let i = 0; i < 6; i++) { b.beam('rust', L(i, y - .5), L(i, 48.4), .42); const f = L(i, y); b.box('conc', frame(f[0], -f[2], 0), -.8, .8, -.8, .8, y - 1.5, y + .7, null, true); for (const [p, q] of [[30, 36], [36, 42], [42, 48.2]]) { if (p > 30 || i % 3 !== 0) { b.beam('rust', L(i, p), L(i + 1, q), .09); b.beam('rust', L(i + 1, p), L(i, q), .09); } b.beam('rust', L(i, q), L(i + 1, q), .24); } }
      for (let i = 0; i < 24; i++) { const p = t => [x + Math.cos(t) * 6.25, 0, -(n + Math.sin(t) * 6.25)], a = p(i / 24 * 6.283), c = p((i + 1) / 24 * 6.283); for (const h of [49, 49.5]) b.beam('rust', [a[0], h, a[2]], [c[0], h, c[2]], .05); b.beam('rust', [a[0], 48.4, a[2]], [a[0], 49.5, a[2]], .06); } }
    // ---------- Dock guard tower
    { const F = frame(107.4, 42.1, -35), y = 3; const L = (i, h) => { const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i % 4], r = 2.6 - (h - y) / 16.5 * 1; return F(s[0] * r, s[1] * r, h); };
      for (let i = 0; i < 4; i++) { b.beam('steel', L(i, y), L(i, 19.6), .26); for (const [p, q] of [[3.2, 8.6], [8.6, 14], [14, 19.4]]) { b.beam('steel', L(i, p), L(i + 1, q), .08); b.beam('steel', L(i + 1, p), L(i, q), .08); b.beam('steel', L(i, q), L(i + 1, q), .15); } }
      b.cyl('steel', 107.4, 42.1, 3, 3, 19.6, 19.85, 8); b.cyl('paint', 107.4, 42.1, 1.9, 1.9, 19.85, 20.8, 8, false, [.72, .73, .7]); b.cyl('dark', 107.4, 42.1, 1.88, 1.88, 20.8, 22.3, 8, false); b.cyl('steel', 107.4, 42.1, 2.5, .2, 22.3, 23.5, 8, true, [.5, .5, .5]); }
    // ---------- dock: visitor building, landing barge, sheds
    { const F = frame(146.3, 24.3, -34); shell(b, F, [[-7.3, -4.3], [7.3, -4.3], [7.3, 4.3], [-7.3, 4.3]], 2.8, 6.2, 'white', (i, L) => windows(L, Math.round(L / 3), 1.2, [[4.4, 1.2]])); gable(b, F, -7.3, 7.3, -4.3, 4.3, 6.2, 9.2, 'slate', 'white', .8);
      // quay slab, edge traced from the scan
      const Q = [[109, 34], [122, 27], [130, 8], [152, -8], [148, -27], [164, -42], [182, -46], [193, -53], [204, -59], [212, -51], [197, -17], [180, 0], [177, 8], [138, 33], [126, 32], [118, 41], [100, 46]];
      b.poly('quay', W0, Q, 3.36); addFloor(W0, Q, 3.36, 6); Q.forEach((p, i) => { const q = Q[(i + 1) % Q.length]; b.quad('conc', W0(...p, -4), W0(...q, -4), W0(...q, 3.36), W0(...p, 3.36)); if (i > 8 && i < 16) { b.beam('bark', W0(...p, 3.45), W0(...q, 3.45), .3); const L = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let s = 1; s < L; s += 3) { const x = p[0] + (q[0] - p[0]) * s / L, y = p[1] + (q[1] - p[1]) * s / L; b.cyl('bark', x, y, .2, .18, -5, 3.3, 8); } } });
      const B = frame(135, 41.5, -38); b.box('conc', B, -30, 30, -3.4, 3.2, -1, 3.45, null, true); for (let u = -27; u <= 27; u += 6) { b.cyl('rust', B(u, 2.2, 0)[0], -B(u, 2.2, 0)[2], .22, .22, 3.4, 4, 10); } for (let u = -24; u < 28; u += 12) for (const v of [-3.8, 3.6]) b.cyl('bark', B(u, v, 0)[0], -B(u, v, 0)[2], .3, .28, -6, 4.4, 10);
      const cont = (e, n, a, c, l = 12.2, h = 2.6, w = 2.44) => { const G = frame(e, n, a), y = Math.max(hAt(e, -n), .5) - .05; b.box('paint', G, -l / 2, l / 2, -w / 2, w / 2, y, y + h, c, true); for (let u = -l / 2 + .15; u < l / 2; u += .3) for (const s of [-1, 1]) b.box('paint', G, u, u + .13, s * w / 2 - .03, s * w / 2 + .035, y + .15, y + h - .15, c); for (const u of [-l / 2, l / 2 - .12]) for (const s of [-1, 1]) b.box('steel', G, u, u + .12, s * w / 2 - .06, s * w / 2 + .06, y, y + h, c.map(x => x * 1.4)); };
      cont(209.5, -60.2, -44, [.12, .2, .24]); cont(203.6, -52.5, -44, [.3, .1, .06]); cont(196.6, -40.6, -42, [.22, .23, .2], 8); cont(188.4, -32.4, -42, [.13, .2, .13], 8); cont(170.4, -31.4, -45, [.3, .26, .16], 6.1); cont(166, -24, -45, [.12, .17, .24], 6.1); cont(-172, 156, 2, [.29, .12, .07]); cont(-170, 150.5, 20, [.12, .2, .22], 6.1); cont(-180, 160, 84, [.24, .24, .2], 6.1);
      // small cover: crates, barriers, drums
      const crate = (e, n, a, s) => { const G = frame(e, n, a), y = hAt(e, -n) - .05; b.box('paint', G, -s / 2, s / 2, -s / 2, s / 2, y, y + s, [.3, .23, .14], true); for (const h of [.02, s - .14]) for (const k of [-1, 1]) { b.box('paint', G, -s / 2, s / 2, k * s / 2 - .03, k * s / 2 + .03, y + h, y + h + .12, [.38, .3, .19]); b.box('paint', G, k * s / 2 - .03, k * s / 2 + .03, -s / 2, s / 2, y + h, y + h + .12, [.38, .3, .19]); } };
      const barr = (e, n, a) => { const G = frame(e, n, a), y = hAt(e, -n) - .05; b.quad('conc', G(-1.6, -.32, y), G(1.6, -.32, y), G(1.6, -.1, y + .95), G(-1.6, -.1, y + .95)); b.quad('conc', G(1.6, .32, y), G(-1.6, .32, y), G(-1.6, .1, y + .95), G(1.6, .1, y + .95)); b.quad('conc', G(-1.6, -.1, y + .95), G(1.6, -.1, y + .95), G(1.6, .1, y + .95), G(-1.6, .1, y + .95)); for (const u of [-1.6, 1.6]) b.quad('conc', G(u, -.32 * u / 1.6, y), G(u, .32 * u / 1.6, y), G(u, .1 * u / 1.6, y + .95), G(u, -.1 * u / 1.6, y + .95)); collide(G(-1.6, 0, 0), G(1.6, 0, 0), y, y + .95, .2); };
      const drum = (e, n, c) => { const y = hAt(e, -n) - .05; b.cyl('rust', e, n, .3, .3, y, y + .9, 14, true, c, true); };
      for (const [e, n, a, s] of [[128, 27, 20, 1.3], [129.6, 26.4, 5, 1], [134, 20, 50, 1.4], [158, 8, 30, 1.2], [159.4, 7.4, 64, 1], [172, -8, 10, 1.4], [-72, 40, 12, 1.4], [-70.4, 41.2, 40, 1.1], [-60, 24, 70, 1.4], [-84, 58, 33, 1.3], [-158, 146, 8, 1.4], [-156.4, 146.5, 40, 1], [-186, 146, 22, 1.3], [120, -88, 14, 1.4], [138, -100, 50, 1.2], [152, -78, 28, 1.4], [70, -30, 45, 1.2]]) crate(e, n, a, s);
      for (const [e, n, a] of [[118, 34, -35], [121, 32, -35], [150, 12, 50], [165, 2, -40], [-150, 143, 5], [-146.6, 143.3, 5], [-64, 36, 60], [-78, 50, 60], [128, -72, 58], [130, -68.6, 58], [146, -110, 20], [72, -40, 45], [66, -34, 45]]) barr(e, n, a);
      for (const [e, n, c] of [[131, 31, [.5, .6, .8]], [131.7, 30.4, [1, .7, .5]], [-168, 146, [1, 1, 1]], [-167.2, 146.3, [.6, .7, .6]], [-88, 62, [1, .8, .6]], [176, -14, [.7, .8, .9]]]) drum(e, n, c); }
    lost(b, { shell, flatRoof, rail, interiors });
    // ---------- small huts seen in the scan
    for (const [e, n, a, l, w, h] of [[-99.4, 33.1, -45, 7, 3.6, 3], [81.5, -28.7, -50, 11, 5, 3.6], [-50.5, 66.5, -45, 5.5, 5, 3.4], [-59, 73, -45, 5, 4, 3.2]]) { const F = frame(e, n, a), y = hAt(e, -n), P = [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]]; shell(b, F, P, y - 2.5, y + h, 'buff', (i, L) => windows(L, Math.max(1, Math.round(L / 3)), .9, [[y + 1.2, 1.1]])); flatRoof(b, F, P, y + h - .2, .2, 'buff', 'roof', [], .2); }
    // ---------- perimeter & recreation-yard walls (surveyed lines draped on the scan)
    const drape = (P, up, t, m) => { for (let i = 0; i < P.length - 1; i++) { const [a, c] = [P[i], P[i + 1]], L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.round(L / 2)), nx = -(c[1] - a[1]) / L, ny = (c[0] - a[0]) / L; let pt; for (let k = 0; k <= n; k++) { const x = a[0] + (c[0] - a[0]) * k / n, y = a[1] + (c[1] - a[1]) * k / n; let hi = -9, lo = 99; for (const d of [-1, 0, 1]) { const h = hAt(x + nx * d, -(y + ny * d)); hi = Math.max(hi, h); lo = Math.min(lo, h); } const T = typeof up === 'number' && up > 20 ? up : hi + up, q = { x, y, T, lo: lo - .6 }; if (pt && hi > 1) { const W = (o, s, h) => [o.x + nx * t * s, h, -(o.y + ny * t * s)]; b.quad(m, W(pt, -1, pt.lo), W(q, -1, q.lo), W(q, -1, q.T), W(pt, -1, pt.T)); b.quad(m, W(q, 1, q.lo), W(pt, 1, pt.lo), W(pt, 1, pt.T), W(q, 1, q.T)); b.quad(m, W(pt, -1, pt.T), W(q, -1, q.T), W(q, 1, q.T), W(pt, 1, pt.T)); collide(W(pt, 0, 0), W(q, 0, 0), q.lo, q.T, t); } pt = q; } } };
    for (const [k, P] of feat.walls) { if (P.some(p => p[0] < -40 && p[0] > -112 && p[1] > 2 && p[1] < 90)) continue; k === 'fence' ? 0 : drape(P, k === 'wall' ? .95 : .35, .2, 'wallc'); }
    drape([[-25.4, 17.6], [-34, 9.5], [-53.5, 1]], 41.2, .3, 'conc'); drape([[-53.5, 1], [-98, 64]], 39.8, .3, 'conc'); drape([[-98, 64], [-67, 84]], 39.8, .3, 'conc');
    for (let i = 0; i < 12; i++) { const t = i / 11, x = -53.5 - 44.5 * t, n = 1 + 63 * t; b.beam('wire', [x, 39.6, -n], [x + .5, 41.1, -n + .35], .07); if (i) { const s = (i - 1) / 11, X = -53.5 - 44.5 * s, Nn = 1 + 63 * s; for (const h of [.4, .9, 1.4]) b.beam('wire', [X + h / 3, 39.7 + h, -Nn + h / 4], [x + h / 3, 39.7 + h, -n + h / 4], .03); } }
    // lamp posts
    const lamps = []; for (const [e, n] of [[118, 24], [142, 8], [170, -16], [-70, 30], [-86, 54], [70, -22], [66, -46], [-150, 152], [-188, 128], [20, 92], [-40, 118], [100, -60]]) { const y = hAt(e, -n); b.cyl('steel', e, n, .11, .07, y - .3, y + 6.5, 8, true, [.4, .42, .4]); b.beam('steel', [e, y + 6.4, -n], [e + 1.2, y + 6.7, -n], .08, [.4, .42, .4]); b.box('lamp', frame(e + 1.2, n, 0), -.3, .3, -.14, .14, y + 6.5, y + 6.64); lamps.push([e + 1.2, y + 6.3, -n]); collide([e - .1, 0, -n], [e + .1, 0, -n], y, y + 6, .1); }
    // moored ferry
    { const F = frame(152, 53, -38), h = (y, s) => [[-15, -3.6 * s], [9, -3.6 * s], [17 * s, 0], [9, 3.6 * s], [-15, 3.6 * s]]; const lo = h(0, .8), hi = h(0, 1); hi.forEach((p, i) => { const j = (i + 1) % 5; b.quad('paint', F(...lo[i], -.6), F(...lo[j], -.6), F(...hi[j], 2.1), F(...hi[i], 2.1), null, [.07, .11, .16]); }); b.poly('paint', F, hi, 2.05, [], false, [.5, .5, .48]); addFloor(F, hi, 2.05, 2.6); shell(b, F, [[-13, -3], [8, -3], [8, 3], [-13, 3]], 2.05, 4.7, 'paint', (i, L) => windows(L, Math.round(L / 2), 1.5, [[3, 1.1]]), { sill: false, col: [.9, .9, .88] }); flatRoof(b, F, [[-13, -3], [8, -3], [8, 3], [-13, 3]], 4.7, .1, 'paint', 'paint', [], .15); shell(b, F, [[1, -2], [6, -2], [6, 2], [1, 2]], 4.7, 7, 'paint', (i, L) => windows(L, 2, 1.6, [[5.5, 1]]), { sill: false, col: [.9, .9, .88] }); b.poly('paint', F, [[.7, -2.3], [6.4, -2.3], [6.4, 2.3], [.7, 2.3]], 7.05, [], false, [.9, .9, .88]); rail(b, F, [-13, -3], [0, -3], 4.8, 'steel', false); rail(b, F, [-13, 3], [0, 3], 4.8, 'steel', false); }
    b.build(M, scene); return { lamps };
  }

  // Four real cell blocks, three tiers each, standing under the surveyed skylight lines (which mark the corridors)
  function cells(b, C, scene, M) {
    const tier = 2.6, cw = 1.95, T = FL + tier * 3, list = [];
    const B = [['A', 3, 39, 16.6, 22.6, 1, 1], ['B', -14, 11, 5.4, 12, 1, 1], ['B', 15, 39, 5.4, 12, 1, 1], ['C', -14, 11, -7.2, .6, 1, 1], ['C', 15, 39, -7.2, .6, 1, 1], ['D', -14, 11, -17, -11.4, 1, 0]];
    for (const [, u0, u1, v0, v1, hi, lo] of B) {
      ring(C, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], FL, T + .2); b.box('iwall', C, u0 - .25, u0, v0, v1, FL, T); b.box('iwall', C, u1, u1 + .25, v0, v1, FL, T); b.box('iwall', C, u0 - .25, u1 + .25, v0, v1, T, T + .2); addFloor(C, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], T + .2);
      if (!lo) b.box('iwall', C, u0, u1, v0 - .1, v0 + .1, FL, T);
      const n = Math.floor((u1 - u0) / cw), w = (u1 - u0) / n;
      for (let t = 0; t < 3; t++) for (let i = 0; i < n; i++) { if (hi) list.push([u0 + (i + .5) * w, v1, FL + t * tier, 0, w]); if (lo) list.push([u0 + (i + .5) * w, v0, FL + t * tier, 1, w]); }
      for (let t = 1; t < 3; t++) { const y = FL + t * tier; for (const [e, s, on] of [[v1, 1, hi], [v0, -1, lo]]) if (on) { b.box('iceil', C, u0 - .25, u1 + .25, Math.min(e, e + s), Math.max(e, e + s), y - .14, y); addFloor(C, [[u0, Math.min(e, e + s)], [u1, Math.min(e, e + s)], [u1, Math.max(e, e + s)], [u0, Math.max(e, e + s)]], y); rail(b, C, [u0, e + s * .96], [u1, e + s * .96], y); } }
    }
    // stair flights at the block ends
    for (const [v, s] of [[6.2, 1], [-1.6, 1]]) { stairs(b, 'iceil', C, 44.2, 39.6, v, v + 1.2, FL, FL + tier); }
    // one cell as instanced geometry: local x across, z = front (+) to back (-)
    const c = new Builder(1), F = frame(0, 0, 0), h = cw / 2, D = 2.5, H = tier - .14, gr = [.27, .4, .33], cr = [.6, .58, .52];
    const pane = (a, d) => { const m = 1.25, p = (q, y) => [q[0], y, q[1]]; c.quad('iwall', p(a, 0), p(d, 0), p(d, m), p(a, m), null, gr); c.quad('iwall', p(a, m), p(d, m), p(d, H), p(a, H), null, cr); };
    pane([-h, -D], [h, -D]); pane([-h + .04, 0], [-h + .04, -D]); pane([h - .04, -D], [h - .04, 0]); c.quad('iceil', [-h, 0, 0], [h, 0, 0], [h, 0, -D], [-h, 0, -D], null, [.36, .35, .33]); c.quad('iceil', [-h, H, -D], [h, H, -D], [h, H, 0], [-h, H, 0], null, [.45, .45, .42]); c.quad('iwall', [-h, H, .01], [h, H, .01], [h, tier, .01], [-h, tier, .01]); c.box('iwall', F, -h, -h + .16, -.12, .02, 0, tier);
    c.box('ipaint', F, -h + .1, -h + .8, .5, 2.35, .42, .54, [.13, .13, .11]); c.box('ipaint', F, -h + .12, -h + .78, .5, 2.3, .54, .63, [.17, .16, .13]); c.box('ipaint', F, .25, .65, 2.05, 2.45, .05, .42, [.19, .19, .18]); c.box('ipaint', F, .3, .8, 2.2, 2.48, .78, .95, [.18, .18, .17]); c.box('ipaint', F, -h + .1, h - .1, 2.3, 2.48, 1.65, 1.69, [.12, .1, .08]); c.box('ipaint', F, h - .36, h - .06, .8, 1.3, .72, .76, [.12, .12, .12]);
    for (let i = 1; i < 13; i++) { const x = -h + i * cw / 13; c.beam('bars', [x, 0, .02], [x, H, .02], .026); } for (const y of [.05, .75, 1.5, 2.2, H - .04]) c.beam('bars', [-h, y, .02], [h, y, .02], .05); c.box('bars', F, .1, .3, -.08, .02, .95, 1.2);
    const parts = c.build(M), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), X = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0);
    for (const me of Object.values(parts)) { const im = new THREE.InstancedMesh(me.geometry, me.material, list.length); list.forEach(([u, v, y, f, w], i) => { P.set(...C(u, v, y)); Q.setFromAxisAngle(Y, C.ang + (f ? 0 : Math.PI)); S.set(w / cw, 1, 1); im.setMatrixAt(i, X.compose(P, Q, S)); }); im.castShadow = me.name !== 'bars'; im.receiveShadow = true; bound(im); scene.add(im); }
  }
  // Buildings that once stood on the island and are gone or gutted today. Different eras are shown together.
  // Sites come from rubble and foundations in the scan plus written descriptions; dimensions and facades are estimates.

  const doorways = [];
  function lost(b, { shell, flatRoof, rail, interiors }) {
    // open-riser stair: rises along +u
    const flight = (F, u0, u1, v0, v1, y0, y1) => { const n = Math.ceil((y1 - y0) / .18); for (let i = 0; i < n; i++) b.box('iceil', F, u0 + (u1 - u0) * i / n, u0 + (u1 - u0) * (i + 1) / n, v0, v1, y0 + (y1 - y0) * (i + 1) / n - .22, y0 + (y1 - y0) * (i + 1) / n); };
    // Mission-style gable: outline [across, up] standing on a wall top. map(s, y, d) places it; d = depth
    const crest = (map, pts, m, win) => { const Q = [[pts[0][0], -.1], [pts[pts.length - 1][0], -.1], ...[...pts].reverse()]; for (let i = 0; i < pts.length - 1; i++) { const [p, q] = [pts[i], pts[i + 1]], n = Math.ceil(Math.abs(q[0] - p[0]) / .5); for (let j = 0; j < n; j++) { const x0 = p[0] + (q[0] - p[0]) * j / n, x1 = p[0] + (q[0] - p[0]) * (j + 1) / n, y0 = map(x0, 0, .17); collide(y0, map(x1, 0, .17), y0[1] - .1, y0[1] + p[1] + (q[1] - p[1]) * (j + .5) / n, .18); } } const f = d => (s, y) => map(s, y, d);
      b.poly(m, f(0), Q, 0); b.poly(m, f(.35), Q, 0, [], true); for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length]; b.quad(m, map(p[0], p[1], .35), map(q[0], q[1], .35), map(q[0], q[1], 0), map(p[0], p[1], 0)); b.quad(m, map(p[0], p[1], 0), map(q[0], q[1], 0), map(q[0], q[1], .35), map(p[0], p[1], .35)); }
      if (win) { const [w, y0, h] = win, A = [[-w, y0], [w, y0], [w, y0 + h]]; for (let i = 1; i < 9; i++) A.push([w * Math.cos(i * .349), y0 + h + w * Math.sin(i * .349)]); A.push([-w, y0 + h]); for (let i = 1; i < A.length - 1; i++) b.tri('dark', map(...A[0], -.04), map(...A[i], -.04), map(...A[i + 1], -.04), [.05, .05], [.2, .05], [.2, .3]); for (let i = 0; i < A.length; i++) b.beam(m, map(...A[i], -.05), map(...A[(i + 1) % A.length], -.05), .14); } };
    const bell = (w, h) => { const r = []; for (let i = 0; i <= 5; i++) r.push([-w + w * .42 * i / 5, .25 + h * .42 * (i / 5) ** 2]); for (let i = 0; i <= 10; i++) { const t = Math.PI * (1 - i / 10); r.push([Math.cos(t) * w * .52, h * .52 + Math.sin(t) * h * .48]); } for (let i = 5; i >= 0; i--) r.push([w - w * .42 * i / 5, .25 + h * .42 * (i / 5) ** 2]); return r; };
    const stepped = (w, h) => { const r = []; for (let i = 0; i <= 8; i++) r.push([-w + w * .62 * i / 8, .3 + h * .72 * (1 - Math.cos(i / 8 * 1.571))]); return [...r, [-w * .38, h * .93], [-w * .28, h * .93], [-w * .28, h * .86], [w * .28, h * .86], [w * .28, h * .93], [w * .38, h * .93], ...r.map(p => [-p[0], p[1]]).reverse()]; };
    // an enterable building: L x W, n storeys of height sh, floor level y
    function house(F, L, W, y, n, sh, o) {
      const a = L / 2, w = W / 2, P = [[-a, -w], [a, -w], [a, w], [-a, w]], top = y + n * sh, H = [-a + 1.6, -a + 6, w - 1.75, w - .45], rows = [...Array(n).keys()].map(i => [y + i * sh + .95, 1.45]);
      const door = (len, c) => ({ s: c, w: 1.5, y, h: 2.25, door: 1 }), nw = Math.max(3, Math.round(L / o.bay)), step = L / nw, dk = o.doors || [Math.floor(nw / 2)], sides = o.sides || [-1, 1], du = (s, k) => -s * (-a + (k + .5) * step), near = u => sides.some(s => dk.some(k => Math.abs(u - du(s, k)) < 1.25));
      const clear = u => { for (const d of [0, 1.3, -1.3, 2.4, -2.4]) if (!near(u + d)) return u + d; return u; };
      shell(b, F, P, y - 2.5, top + (o.hip || o.gable ? 0 : .7), o.mat, (i, len) => i % 2 ? [...windows(len, o.end ? 3 : Math.max(2, Math.round(len / 4)), 1.3, rows).filter(q => !(o.end && i === 3 && q.y < y + sh && Math.abs(q.s - len / 2) < .5)), ...(o.end && i === 3 ? [door(len, len / 2)] : [])] : o.bridge && i === 0 ? [...windows(len, nw, o.win || 1.5, rows).filter(q => !(q.y > y + sh && Math.abs(q.s - len / 2) < .5)), { ...door(len, len / 2), y: y + sh }] : windows(len, nw, o.win || 1.5, rows).filter(q => !(q.y < y + sh && sides.includes(i ? 1 : -1) && dk.some(k => Math.abs(q.s - (k + .5) * step) < .1))).concat(sides.includes(i ? 1 : -1) ? dk.map(k => door(len, (k + .5) * step)) : []), { glass: 'glass', inner: .3, innerMat: 'iwall' });
      if (o.end) { const g = 1.1; b.box('conc', F, -a - g, -a, -1, 1, y - 1.2, y - .02); for (const i of [1, 2, 3]) { const p = -a - g - i * .4; b.box('conc', F, p, p + .4, -1, 1, y - 1.6, y - i * .27); addFloor(F, [[p, -1], [p + .4, -1], [p + .4, 1], [p, 1]], y - i * .27); } addFloor(F, [[-a - g, -1], [-a + .3, -1], [-a + .3, 1], [-a - g, 1]], y); b.box(o.mat, F, -a - 1.3, -a, -1.2, 1.2, y + 2.45, y + 2.6); doorways.push([F(-a - 4, 0, 0), F(-a + 1.2, 0, 0), y]); }
      if (o.bridge) { const Y = y + sh; b.box('conc', F, -1.5, 1.5, -w - o.bridge, -w, Y - .5, Y); addFloor(F, [[-1.5, -w - o.bridge], [1.5, -w - o.bridge], [1.5, -w + .3], [-1.5, -w + .3]], Y); for (const u of [-1.5, 1.5]) rail(b, F, [u, -w - o.bridge], [u, -w], Y, 'steel'); doorways.push([F(0, -w - o.bridge - 1.5, 0), F(0, -w + 1.4, 0), Y]); }
      for (let i = 0; i < n; i++) {
        const Y = y + i * sh, hole = i ? [H] : [], hu = i < n - 1 ? [H] : [];
        b.poly('ifloor', F, P, Y, hole, false, o.floor); b.poly('iceil', F, P, Y + sh - .25, hu, true);
        if (i) { for (const [p, q, r, s] of [[-a, a, -w, H[2]], [-a, H[0], H[2], w], [H[1], a, H[2], w], [H[0], H[1], H[3], w]]) addFloor(F, [[p, r], [q, r], [q, s], [p, s]], Y); for (const [p, q, d] of [[[H[0], H[2]], [H[1], H[2]], 1]]) { b.quad('iceil', F(...q, Y - .25), F(...p, Y - .25), F(...p, Y), F(...q, Y)); if (d) rail(b, F, p, q, Y); } } else addFloor(F, P, Y);
        if (i < n - 1) flight(F, H[0], H[1], H[2] + .05, H[3], Y, Y + sh);
        // rooms: a spine wall and cross walls, all with doorways
        const s0 = H[1] + .9, cn = Math.max(1, Math.round((a - s0) / 6)), cw = (a - .3 - s0) / cn, ds = [];
        for (let k = 0; k < cn; k++) { ds.push({ s: (k + .5) * cw, w: 1.05, y: Y, h: 2.1, door: 1 }); const u = k ? clear(s0 + k * cw) : s0; b.wall('iwall', F, [u, -w + .3], [u, w - .3], Y, Y + sh - .25, [{ s: w * .45, w: 1.05, y: Y, h: 2.1, door: 1 }, { s: W - .6 - w * .4, w: 1.05, y: Y, h: 2.1, door: 1 }], { inner: .14, sill: false }); }
        b.wall('iwall', F, [s0, 0], [a - .3, 0], Y, Y + sh - .25, ds, { inner: .14, sill: false });
        for (let k = 0; k < cn; k++) { const u = (k ? clear(s0 + k * cw) : s0) + .5, t = (k + i) % 3, bx = (u0, u1, v0, v1, h0, h1, c) => b.box('ipaint', F, u0, u1, v0, v1, Y + h0, Y + h1, c); 
          if (i || !near(u + .5)) { ring(F, [[u, -w + .45], [u + .95, -w + .45], [u + .95, -w + 2.4], [u, -w + 2.4]], Y, Y + .6); bx(u, u + .95, -w + .45, -w + 2.4, .3, .55, [.3, .27, .2]); bx(u, u + .95, -w + .45, -w + .55, 0, 1, [.13, .08, .05]); bx(u + .1, u + .85, -w + .6, -w + 1, .55, .67, [.34, .33, .3]); }
          const q = s0 + (k + 1) * cw - 1.5; if (!i && near(q + .5)) continue; if (t) { bx(q, q + 1.1, w - 1.35, w - .55, .7, .76, [.2, .12, .07]); for (const [g, h] of [[.05, .05], [1, .05], [.05, .7], [1, .7]]) bx(q + g, q + g + .06, w - 1.35 + h, w - 1.29 + h, 0, .7, [.16, .1, .06]); ring(F, [[q, w - 1.35], [q + 1.1, w - 1.35], [q + 1.1, w - .55], [q, w - .55]], Y, Y + .76); } else { bx(q, q + 1.1, w - .95, w - .4, 0, 1.9, [.17, .1, .06]); ring(F, [[q, w - .95], [q + 1.1, w - .95], [q + 1.1, w - .4], [q, w - .4]], Y, Y + 1.9); } }
      }
      interiors.push({ F, P, y0: y - .5, y1: top - .2 });
      // doorsteps wherever the ground falls away, and a flat canopy
      for (const k of dk) for (const s of sides) { const u = (s < 0 ? -a + (k + .5) * step : a - (k + .5) * step); doorways.push([F(u, s * (w + 4.5), 0), F(u, s * (w - 1.6), 0), y]); const p = F(u, s * (w + 1), 0), g = hAt(p[0], p[2]), m = Math.max(1, Math.ceil((y - g) / .3)); for (let i = 0; i < m && m < 9; i++) b.box('conc', F, u - 1.1, u + 1.1, ...(s < 0 ? [-w - .7 - i * .4, -w + (i ? -.7 - (i - 1) * .4 : 0)] : [w + (i ? .7 + (i - 1) * .4 : 0), w + .7 + i * .4]), Math.min(g, y) - .8, y - i * .3, null, false); if (m < 9) { const e = .7 + (m - 1) * .4; addFloor(F, s < 0 ? [[u - 1.1, -w - e], [u + 1.1, -w - e], [u + 1.1, -w + .3], [u - 1.1, -w + .3]] : [[u - 1.1, w - .3], [u + 1.1, w - .3], [u + 1.1, w + e], [u - 1.1, w + e]], (q, v) => y - Math.max(0, Math.abs(v) - w - .7) * .75); } b.box(o.mat, F, u - 1.3, u + 1.3, s < 0 ? -w - 1.2 : w, s < 0 ? -w : w + 1.2, y + 2.5, y + 2.65); }
      if (o.gable) { const h = o.gable, e = o.crest ? -.3 : .5, v = w + .45, k = h / w, q = (u, s, y) => F(u, s, y); b.quad(o.roof, q(-a - e, -v, top - .45 * k), q(a + e, -v, top - .45 * k), q(a + e, 0, top + h), q(-a - e, 0, top + h)); b.quad(o.roof, q(a + e, v, top - .45 * k), q(-a - e, v, top - .45 * k), q(-a - e, 0, top + h), q(a + e, 0, top + h)); addFloor(F, P, (u, s) => top + h * (1 - Math.abs(s) / w)); for (const s of [-1, 1]) crest((x, z, d) => F(s * (a - d), s * x, top + z), o.crest ? stepped(w, h * 1.2) : [[-w, 0], [0, h - .04], [w, 0]], o.mat, o.crest ? [.5, h * .35, .8] : [.42, h * .25, .5]); }
      else if (!o.hip) flatRoof(b, F, P, top, .7, o.mat, 'roof', [], .3);
      else { const e = o.eave ?? .7, r = top + o.hip, x = a - w * .9, A = [[-a - e, -w - e], [a + e, -w - e], [a + e, w + e], [-a - e, w + e]], q = (i, y = top - .1) => F(...A[i], y), R1 = F(-x, 0, r), R2 = F(x, 0, r); b.quad(o.roof, q(0), q(1), R2, R1); b.quad(o.roof, q(2), q(3), R1, R2); b.tri(o.roof, q(1), q(2), R2, [0, 0], [W, 0], [w, w]); b.tri(o.roof, q(3), q(0), R1, [0, 0], [W, 0], [w, w]); b.poly(o.mat, F, A, top - .1, [], true); addFloor(F, P, (u, v) => top + o.hip * Math.max(0, Math.min((w - Math.abs(v)) / w, (a - Math.abs(u)) / (a - x)))); }
      for (const u of o.chim || []) b.box(o.mat, F, u - .45, u + .45, -.4, .5, top - .3, top + (o.hip || o.gable || 0) + 1.3, [.85, .68, .58]);
    }
    const G = 19.9;
    // three reinforced-concrete apartment blocks for guards' families
    for (const [e, n, a, L, W, d] of [[108, -131, -27, 50, 13, [2, 7, 12]], [160, -121, 22, 30, 10.5, [2, 6]], [168, -138, 33, 30, 10.5, [2, 6]]]) { const F = frame(e, n, a); house(F, L, W, G, 3, 2.9, { mat: 'pale', bay: 3.4, win: 1.8, doors: d }); for (const v of [-W / 2 - .06, W / 2 + .06]) for (const y of [G + 2.75, G + 5.65]) b.box('buff', F, -L / 2, L / 2, v - .06, v + .06, y, y + .16); for (let u = -L / 2 + 8; u < L / 2; u += 11) b.box('steel', F, u, u + 1.2, -1, .2, G + 8.7, G + 9.7, [.8, .8, .76], true); }
    // square two-storey duplex where the road rounds the tip (seen in a 1928 aerial photograph)
    house(frame(185, -109, 22), 14, 10, 19.9, 2, 3, { mat: 'white', bay: 3.4, win: 1.2, doors: [1], hip: 1.5, eave: .5, roof: 'slate', chim: [3] });
    // the row of gabled officers' cottages along the north-east road (same photograph)
    for (const [e, n] of [[161.7, -61], [168.7, -69], [175.7, -77], [182.7, -85], [189.7, -93]]) house(frame(e, n, 41), 11, 8, 20.5, 2, 2.7, { mat: 'white', bay: 3, win: 1.05, sides: [], doors: [], end: true, gable: 3.6, roof: 'slate', chim: [2.4] });
    // Officers' Club, Warden's House and keeper's quarters before the fires of June 1970
    house(frame(-15, 115, -30), 29, 13, 8.45, 2, 3.9, { mat: 'white', bay: 3.2, win: 1.4, gable: 3.6, crest: true, bridge: 2.2, roof: 'rroof', chim: [-8], sides: [1] });
    { const c = frame(85, -45, -50)(5.65, 10.2, 0); const F = frame(c[0], -c[2], -50), top = 40.3 + 6.8; house(F, 17.7, 12.8, 40.3, 2, 3.4, { mat: 'white', bay: 2.95, win: 1.25, doors: [2], hip: 2.3, eave: -.1, roof: 'rroof', chim: [-3, 5] });
      // Mission Revival parapet gables, from the government survey photographs
      for (const s of [-1, 1]) for (const [u, w, h] of [[-6.3, 2.5, 3.2], [0, 2.3, 3], [6.3, 2.5, 2.8]]) crest((x, z, d) => F(u - s * x, s * (6.4 - d), top + z), bell(w, h), 'white', [.42, 1.1, .7]); for (const s of [-1, 1]) crest((x, z, d) => F(s * (8.85 - d), s * x, top + z), bell(3, 2.8), 'white', [.42, 1, .6]); }
    { const c = frame(85, -45, -50)(8.4, -13.4, 0); house(frame(c[0], -c[2], 40), 13.4, 9.6, 40.55, 2, 2.9, { mat: 'white', bay: 3.2, win: 1.2, doors: [2], hip: 2.9, roof: 'slate', chim: [2] }); }

    // steel guard towers; `y` is the foot, `h` the height of the cabin floor above it
    const guard = (e, n, y, h, ang) => { const F = frame(e, n, ang), t = y + h, st = Math.max(1, Math.round(h / 5)), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], L = (i, z) => { const c = C[i % 4], r = 1.7 + (t - z) * .06; return F(c[0] * r, c[1] * r, z); };
      for (let i = 0; i < 4; i++) { b.beam('steel', L(i, y - 1), L(i, t), .22); for (let k = 0; k < st; k++) { const p = y + k * h / st, q = y + (k + 1) * h / st; b.beam('steel', L(i, p), L(i + 1, q), .07); b.beam('steel', L(i + 1, p), L(i, q), .07); b.beam('steel', L(i, q), L(i + 1, q), .13); } }
      b.cyl('steel', e, n, 2.8, 2.8, t, t + .2, 8); b.cyl('paint', e, n, 1.8, 1.8, t + .2, t + 1.15, 8, false, [.72, .73, .7]); b.cyl('dark', e, n, 1.78, 1.78, t + 1.15, t + 2.6, 8, false); b.cyl('steel', e, n, 2.4, .2, t + 2.6, t + 3.7, 8, true, [.5, .5, .5]);
      for (let i = 0; i < 8; i++) { const p = k => [e + Math.cos(k * .7854) * 2.7, t + 1.2, -(n + Math.sin(k * .7854) * 2.7)]; b.beam('steel', p(i), p(i + 1), .05); b.beam('steel', p(i), [p(i)[0], t + .2, p(i)[2]], .05); } };
    const hill = hAt(-126, -120); guard(-126, 120, hill, 7, 10); guard(-58, -9, hAt(-58, 9), 9, 30); guard(-106.5, 172.5, 15.8, 7, 5);
    { const F = frame(-203, 143, -45), p = F(-11, 6, 0); guard(p[0], -p[2], 25.7, 4, -38); } { const p = frame(10, -5, -45)(0, 23.5, 0); guard(p[0], -p[2], 51.4, 3.2, -45); }
    // catwalk from the hill to the Model Industries roof, over the road
    { const A = [-130, 121], B = [-186.4, 127.2], ya = hAt(A[0], -A[1]) + .15, yb = 26.35, L = Math.hypot(B[0] - A[0], B[1] - A[1]), F = frame(...A, Math.atan2(B[1] - A[1], B[0] - A[0]) * 180 / Math.PI), yy = u => ya + (yb - ya) * u / L;
      for (let u = 0; u < L; u += 2) { const w = Math.min(L, u + 2), q = (s, h, m) => b.beam(m || 'steel', F(u, s, yy(u) + h), F(w, s, yy(w) + h), .06); b.quad('rust', F(u, -.6, yy(u)), F(w, -.6, yy(w)), F(w, .6, yy(w)), F(u, .6, yy(u))); b.quad('rust', F(u, .6, yy(u) - .08), F(w, .6, yy(w) - .08), F(w, -.6, yy(w) - .08), F(u, -.6, yy(u) - .08)); for (const s of [-.6, .6]) { q(s, .55); q(s, 1.05); q(s, -.1); b.beam('steel', F(u, s, yy(u)), F(u, s, yy(u) + 1.05), .05); } }
      addFloor(F, [[0, -.6], [L + .8, -.6], [L + .8, .6], [0, .6]], u => yy(Math.min(L, u)));
      for (let u = 9; u < L - 3; u += 9.5) { for (const s of [-1, 1]) { const f = F(u, s * 1.2, 0), g = hAt(f[0], f[2]) - .5; if (g < yy(u) - 1) b.beam('steel', [f[0], g, f[2]], F(u, s * .55, yy(u) - .05), .16); } } }
  }
  const DAY = { src: .595, az: 2.30, el: 40, env: 1.55, si: 4.6 }, sun = new T.Vector3(Math.cos(DAY.az) * Math.cos(DAY.el * Math.PI / 180), Math.sin(DAY.el * Math.PI / 180), Math.sin(DAY.az) * Math.cos(DAY.el * Math.PI / 180));
  function sky() {   // the picture turned so its sun sits where the light comes from; sea colour under the horizon for bounce light
    if (ENV) return ENV; const p = got.sky, c = document.createElement('canvas'); c.width = p.w; c.height = p.h; const g = c.getContext('2d'), sh = Math.round((((DAY.az / 6.28318 + .5) - DAY.src) % 1 + 1) % 1 * p.w); g.drawImage(p.canvas, sh, 0); g.drawImage(p.canvas, sh - p.w, 0); g.fillStyle = 'rgb(38,56,60)'; g.fillRect(0, p.h * .56, p.w, p.h * .44);
    const t = new T.CanvasTexture(c); t.mapping = T.EquirectangularReflectionMapping; t.encoding = T.sRGBEncoding; t.minFilter = T.LinearMipmapLinearFilter; t.wrapS = T.RepeatWrapping; const pm = new T.PMREMGenerator(WORLD.R); ENV = { t, env: pm.fromEquirectangular(t).texture }; return ENV;
  }
  function make(w, l) {
    lite = l; col = []; floors = []; interiors.length = 0; const s = w.scene, e = sky(), terr = terrain(s), wm = water(s); bay(s); const M = materials(), f = foliage(s, terr.splat); build(s, M, f.feat, f.trunks);
    s.environment = e.env; s.traverse(o => { if (o.material && o.material.isMeshStandardMaterial && !o.material.userData.k) { o.material.userData.k = 1; o.material.envMapIntensity *= DAY.env; } });
    s.fog = new T.FogExp2(hex('#b4c6d3'), .000085); const sc = hex('#fff0d8'), u = wm.uniforms; u.sky.value = e.t; u.sun.value.copy(sun); u.sunC.value.copy(sc).multiplyScalar(DAY.si); u.deep.value.copy(hex('#06262d')); u.shal.value.copy(hex('#1f5e5a')); u.skyK.value = 1;
    const S = new T.Mesh(new T.SphereGeometry(100, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { m: { value: e.t } }, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;uniform sampler2D m;void main(){vec3 d=normalize(v);d.y=max(d.y,.004);gl_FragColor=vec4(pow(textureLod(m,vec2(atan(d.z,d.x)*.1591549+.5,asin(clamp(d.y,-1.,1.))*.3183099+.5),0.).rgb,vec3(2.2)),1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' })); S.renderOrder = -10; S.frustumCulled = false; s.add(S); w.sky = S; w.sun = sun.clone();
    const L = new T.DirectionalLight(sc, DAY.si / Math.PI); L.castShadow = true; L.shadow.mapSize.setScalar(l ? 2048 : 4096); Object.assign(L.shadow.camera, { left: -275, right: 275, top: 215, bottom: -215, near: 50, far: 1100 }); L.shadow.bias = -.0006; L.shadow.normalBias = .12; L.shadow.autoUpdate = false; L.shadow.needsUpdate = true; s.add(L, L.target); w.light = L; s.add(new T.HemisphereLight(hex('#cfdfea'), hex('#6d6a58'), .75));
    for (const c of col) w.kit.col.push(c); return { grass: f.grass, interiors };
  }
  return { load, make, uTime, hAt, frame, sun };
})();

WORLD.MAPS.alcatraz = {
  name: 'Alcatraz', kind: 'race', text: 'The whole island at true scale, with the buildings lost in 1970 and 1971 put back. The lap goes in the prison\'s front door, down Broadway between the cell blocks and out to the yard, then through the factory hall. Heights and trees: USGS lidar. Paths, walls and city: © OpenStreetMap contributors (ODbL), Overture Maps.', start: [139, -14.5, -134], laps: true, pre: () => ALCATRAZ.load(),
  // `to` is the way you fly through [x, z]; y is the middle of the gate above the sea
  gates: [
    { x: 152, z: -2, y: 6.4, to: [.76, .65], w: 5, h: 5, ring: 1 },   // along the dock
    { x: 161, z: 74, y: 22.8, to: [.66, .75], w: 6, h: 4 }, { x: 176.3, z: 113.3, y: 23, to: [.375, .927], w: 4.6, h: 4.4, open: 1 },   // past the officers' cottages, round the duplex
    { x: 163.5, z: 129.7, y: 23.4, to: [-.88, .47], w: 5.4, h: 5, open: 1 }, { x: 113.5, z: 120, y: 24, to: [-.891, -.454], w: 5, h: 5, ring: 1 },   // between the staff apartments
    { x: 89, z: 52, y: 45.4, to: [-.5, -.87], w: 4.6, h: 4.6, ring: 1 }, { x: 58.8, z: 41.1, y: 43.6, to: [-.707, -.707], w: 2.8, h: 3.4, open: 1 },   // lighthouse, then the prison's front door
    { x: 21.3, z: 12.1, y: 43.6, to: [-.707, -.707], w: 3.6, h: 3, open: 1 }, { x: -16.2, z: 1.5, y: 43.3, to: [-.707, -.707], w: 2.4, h: 2.8, open: 1 },   // down Broadway, out of the yard door
    { x: -72, z: -42, y: 41, to: [-.95, .3], w: 5, h: 5, ring: 1 }, { x: -138.1, z: -59.6, y: 16.2, to: [.875, -.483], w: 3.2, h: 3.6, open: 1 }, { x: -162.4, z: -103.6, y: 16.2, to: [-.875, .483], w: 3.2, h: 3.6, open: 1 },   // yard, then through New Industries
    { x: -196, z: -140, y: 30.5, to: [.99, .1], w: 5, h: 5, ring: 1 }, { x: -126.5, z: -169, y: 31, to: [.87, -.5], w: 5, h: 5, ring: 1 },   // Model Industries roof, round the chimney
    { x: -73.15, z: -95.85, y: 32.8, to: [.866, -.5], w: 2.6, h: 4.6, open: 1 }, { x: -20.3, z: -105.9, y: 15, to: [.866, .5], w: 5, h: 4.4 }, { x: 117, z: -38, y: 7, to: [.8, .6], w: 5, h: 5, ring: 1 },   // between the water tower's legs, the club road, home to the dock
  ],
  build(w, lite) {
    const T = THREE, A = ALCATRAZ, k = w.kit, { gate } = WORLD.H, D = 180 / Math.PI, EX = 1.05; k.mat('plain', new T.MeshLambertMaterial({ vertexColors: true }));
    w.post = true; w.nogi = true; w.grade = [1.02, .3]; w.exposure = EX; w.near = .06; w.far = 20000; w.cell = 6; w.sunAt = [0, 0, 0]; w.sunDist = 520; w.ownShadow = true; w.range = 460; w.startY = 3.42; w.eye = [104, 24, -22];
    const U = REAL.U; U.sunD.value.copy(A.sun); U.sc.value.setRGB(.5, .45, .36); U.du.value.set(1, 0, 0, 0); U.ly.value.set(0, 1, 0, 0);
    const at = (x, z) => Math.max(.1, A.hAt(x, z)); w.ground = { s: 940, at, cx: 0, cz: 0 }; const { grass, interiors } = A.make(w, lite);
    const deg = (dx, dz) => Math.atan2(-dx, -dz) * D;   // gate heading from the way you fly through it
    w.gates = this.gates.map(q => ({ ...q })); for (const q of w.gates) { q.yaw = deg(...q.to); q.abs = 1; } w.gates.forEach((q, i) => gate(w, q, i));
    let inn = 0, t0 = 0, n = 0; w.update = (t, p, cam) => {
      const s = w.clock ?? t, dt = Math.min(.05, Math.max(0, t - t0)); t0 = t; A.uTime.value = s % 3600; U.tm.value = s % 3600;
      const c = cam.position, inP = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };
      const on = interiors.some(r => { if (c.y < r.y0 || c.y > r.y1) return false; const [a, b] = r.F.local(c.x, c.z); return inP(r.P, a, b); }) ? 1 : 0; inn = w.clock === undefined || w.clock === null ? inn + (on - inn) * Math.min(1, dt * 4) : on; w.exposure = EX * (1 + inn * 1.1);   // eyes adjust indoors
      if (n++ % 10 === 0) for (const g of grass) g.visible = g.geometry.boundingSphere.center.distanceTo(c) < 170 * U.dk.value + 20;
    };
  },
};
