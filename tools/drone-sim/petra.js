// Petra in the morning: the Siq, the Treasury, the tombs and the Monastery. Laid out by eye and shortened; not surveyed.
WORLD.MAPS.petra = (() => ({
  name: 'Petra', kind: 'race', text: 'Flat out down the Siq, behind the columns of the Treasury, past the tombs, up the gorge to the Monastery and back over the cliffs. Built by eye from memory of the site: distances are shortened and the carvings simplified.',
  start: [428, 40, 85], laps: true, gates: [],
  pre: l => WK.load(['sandst+', 'sand', 'dirt', 'rock+', 'cliff+'], 'sky_petra', [], l),
  build(w, lite) {
    const T = THREE, K = WK, X = LUX, { rn, rr, vn, fbm, sstep } = K, PI = Math.PI;
    // ---- where the valleys are: chains of [x, z, half width] ----
    const chains = [
      [[474, 44, 30], [446, 44, 14], [420, 38, 5], [390, 24, 4], [358, 44, 4.5], [322, 40, 3.6], [290, 6, 4], [255, -4, 3.6], [224, 24, 5], [190, 34, 3.6], [160, 6, 4.5], [126, -12, 3.6], [95, 6, 4], [64, 12, 3.6], [40, 2, 4.5], [12, 0, 5]],
      [[2, -9, 20], [2, 9, 20]], [[-24, 0, 14.5], [-23, 0, 14.5]],
      [[0, -18, 15], [-20, -70, 15], [-52, -108, 18]], [[-68, -130, 36], [-70, -132, 36]], [[-100, -172, 52], [-132, -182, 52]],
      [[-130, -175, 30], [-228, -170, 24], [-252, -150, 9], [-272, -134, 7], [-296, -146, 8], [-318, -150, 12]], [[-345, -150, 32], [-358, -150, 32]], [[-378, -150, 17], [-377, -150, 17]],
    ];
    const sdf0 = (x, z) => { let m = 1e9; for (const c of chains) for (let i = 0; i < c.length - 1; i++) { const [ax, az, ar] = c[i], [bx, bz, br] = c[i + 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t) - ar - (br - ar) * t); } return m; };
    const X0 = -460, Z0 = -300, GW = 960, GH = 420, D = new Float32Array((GW + 1) * (GH + 1));
    for (let j = 0; j <= GH; j++) for (let i = 0; i <= GW; i++) D[j * (GW + 1) + i] = sdf0(X0 + i, Z0 + j);
    const sdf = (x, z) => { const u = x - X0, v = z - Z0; if (u < 0 || v < 0 || u >= GW || v >= GH) return 40; const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * (GW + 1) + i; return (D[k] * (1 - f) + D[k + 1] * f) * (1 - g) + (D[k + GW + 1] * (1 - f) + D[k + GW + 2] * f) * g; };
    const floor = (x, z) => 30 * sstep(236, 316, -x);
    const top = (x, z) => floor(x, z) + 34 + 34 * fbm(x * .012 + 3, z * .012, 3) + 7 * vn(x * .07, z * .07) + 14 * sstep(0, 90, x) * sstep(330, 200, x);
    const at = (x, z) => {
      const d = sdf(x, z), f = floor(x, z); if (d < 2.4) return f + (d < -3 ? (fbm(x * .05, z * .05, 2) - .5) * .5 : 0);
      const r = 1 - Math.abs(2 * vn(x * .022, z * .022) - 1);
      return f + (top(x, z) - f) * sstep(2.4, 5.5, d) + sstep(9, 45, d) * (r * r * 26 * vn(x * .006 + 9, z * .006) + (fbm(x * .08, z * .08, 2) - .4) * 5);
    };
    w.ground = { s: 1150, cx: 0, cz: -80, at }; w.range = 560;
    const sun = K.begin(w, lite, { sky: 'sky_petra', src: .5996, az: -.28, el: 60, sunColor: '#ffdfb2', sun: 4.8, haze: '#d6c4b2', fog: .0008, exposure: 1.12, hemi: 1, air: .0026, base: 0, fall: .012, glow: .3, rays: [.7, .52, .36], grade: [.96, .4], nbias: .5, hs: '#cbdcff', hg: '#c4805a', fill: '#c8a890', fillK: .6, shadow: [430, 240, 30, 20, -80] });
    const tri = (m, P) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); K.add(m, g); };
    const quad = (m, a, b, c, d) => tri(m, [...a, ...b, ...c, ...a, ...c, ...d]);
    // ---- cliffs: a ragged wall standing on the edge of every valley ----
    const grad = (x, z) => { const gx = sdf(x + 1, z) - sdf(x - 1, z), gz = sdf(x, z + 1) - sdf(x, z - 1), l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; };
    const ROWS = 18;
    const column = (x, z) => {
      const [nx, nz] = grad(x, z), f = floor(x, z), hT = at(x + nx * 6, z + nz * 6) + .6, out = [];
      for (let k = 0; k <= ROWS; k++) {
        const y = f - 1 + (hT - f + 1) * k / ROWS, h = y - f;
        let o = (vn(x * .17 + y * .05, y * .22) + vn(z * .17 + 31, y * .22 + x * .02) - 1) * 2.1 + (vn((x + z) * .6, y * .5) - .5) * .7 + (vn(y * .55, (x - z) * .02) - .5) * 1.1 + h * .022;
        o = Math.max(o, h < 7 ? -.35 : -1.5); if (k === ROWS) o = 6.5; else if (k === ROWS - 1) o += 1.2;
        out.push([x + nx * o, y, z + nz * o]);
      }
      return { p: out, n: [nx, nz], hT, f };
    };
    const S = 2, cols = new Map(), key = (a, b) => Math.round(a * 20) + ',' + Math.round(b * 20), col = q => { const k = key(q[0], q[1]); return cols.get(k) || cols.set(k, column(q[0], q[1])).get(k); };
    const CP = [], CI = [];
    const put = C => { if (C.i === undefined) { C.i = CP.length / 3; for (const p of C.p) CP.push(...p); } return C.i; };
    for (let z = Z0 + 2; z < Z0 + GH - 2; z += S) for (let x = X0 + 2; x < X0 + GW - 2; x += S) {
      const c = [[x, z], [x + S, z], [x + S, z + S], [x, z + S]], v = c.map(p => sdf(p[0], p[1])); if (v.every(a => a < 0) || v.every(a => a >= 0)) continue;
      const cut = []; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if ((v[i] < 0) !== (v[j] < 0)) { const t = v[i] / (v[i] - v[j]); cut.push([c[i][0] + (c[j][0] - c[i][0]) * t, c[i][1] + (c[j][1] - c[i][1]) * t]); } }
      for (let s = 0; s + 1 < cut.length; s += 2) {
        { const g = grad((cut[s][0] + cut[s + 1][0]) / 2, (cut[s][1] + cut[s + 1][1]) / 2), dx = cut[s + 1][0] - cut[s][0], dz = cut[s + 1][1] - cut[s][1]; if (-dz * g[0] + dx * g[1] > 0) [cut[s], cut[s + 1]] = [cut[s + 1], cut[s]]; }   // every face turned to the valley
        const A = col(cut[s]), B = col(cut[s + 1]);
        const a = put(A), b = put(B); for (let k = 0; k < ROWS; k++) CI.push(a + k, b + k, b + k + 1, a + k, b + k + 1, a + k + 1);
        // collisions, a few metres tall at a time, reaching back into the rock
        const mx = (cut[s][0] + cut[s + 1][0]) / 2, mz = (cut[s][1] + cut[s + 1][1]) / 2, len = Math.hypot(cut[s + 1][0] - cut[s][0], cut[s + 1][1] - cut[s][1]);
        if (len > .5) { const [nx, nz] = grad(mx, mz), F = K.frame(mx, 0, mz, Math.atan2(nx, nz)); for (let k = 0; k < ROWS - 1; k += 3) { let o = 1e9; for (let q = k; q <= Math.min(ROWS - 1, k + 3); q++) for (const C of [A, B]) o = Math.min(o, (C.p[q][0] - mx) * nx + (C.p[q][2] - mz) * nz); K.solid(F, -len / 2 - .1, len / 2 + .1, A.p[k][1], A.p[Math.min(ROWS, k + 3)][1], o + .25, o + 4); } }
      }
    }
    { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(CP, 3)); g.setIndex(CI); g.computeVertexNormals(); K.add('cliff', g); }
    // ---- carving ----
    const shaft = (m, x, y, z, r, h) => { K.cyl(m, x, y, z, r * 1.35, r * 1.3, h * .05, 10, false); K.cyl(m, x, y + h * .05, z, r, r * .86, h * .83, 12); K.cyl(m, x, y + h * .88, z, r * .92, r * 1.55, h * .09, 8, false); K.box(m, K.frame(x, y + h * .97, z, 0), -r * 1.5, r * 1.5, 0, h * .03, -r * 1.5, r * 1.5, false); };
    const col3 = (F, u, v, d, r, h, m = 'carve') => { const [x, y, z] = F.p(u, v, d); shaft(m, x, y, z, r, h); };
    const beam = (F, u0, u1, v, h, d0, d1, m = 'carve') => { K.box(m, F, u0, u1, v, v + h * .6, d0, d1); K.box(m, F, u0 - .25, u1 + .25, v + h * .6, v + h, d0, d1 + .35); };
    const pediment = (F, u0, um, u1, v, rise, d0, d1) => { const P = (u, y, d) => F.p(u, y, d); tri('carve', [...P(u0, v, d1), ...P(u1, v, d1), ...P(um, v + rise, d1)]); for (const [a, b] of [[u0, um], [um, u1]]) { const ya = a === um ? v + rise : v, yb = b === um ? v + rise : v; quad('carve', P(a, ya, d1 + .3), P(b, yb, d1 + .3), P(b, yb + .5, d1 + .3), P(a, ya + .5, d1 + .3)); quad('carve', P(a, ya + .5, d0), P(a, ya + .5, d1 + .3), P(b, yb + .5, d1 + .3), P(b, yb + .5, d0)); quad('carve', P(a, ya, d0), P(b, yb, d0), P(b, yb, d1 + .3), P(a, ya, d1 + .3)); } K.solid(F, u0 + 1, u1 - 1, v, v + rise * .5, d0, d1); };
    const urn = (x, y, z, r) => K.lathe('carve', [[0, 0], [r * .5, 0], [r * .45, r * .4], [r, r * 1.2], [r * .8, r * 1.9], [r * .25, r * 2.2], [r * .35, r * 2.6], [0, r * 3]], x, y, z, 14);
    const tholos = (F, u, v, d, r, h) => { const [x, y, z] = F.p(u, v, d); K.cyl('carve', x, y, z, r * .72, r * .72, h * .78, 20); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + .2; shaft('carve', x + Math.cos(a) * r, y, z + Math.sin(a) * r, r * .13, h * .78); } K.cyl('carve', x, y + h * .78, z, r * 1.18, r * 1.18, h * .09, 20); K.lathe('carve', [[r * 1.22, 0], [r * .55, h * .14], [r * .2, h * .22], [0, h * .24]], x, y + h * .87, z, 20); urn(x, y + h * 1.08, z, r * .32); K.cylCol(x, y + h * .8, z, r * .7, h * .4); };
    // the Treasury, facing east down the Siq
    { const F = K.frame(-24, 0, 0, PI / 2), back = -12;
      K.box('carve', F, -13.5, 13.5, -1, .4, back, 5, false); K.box('carve', F, -11, 11, .4, .7, -1, 4.3, false);
      for (const u of [-11.5, -7, -2.7, 2.7, 7, 11.5]) col3(F, u, .7, 2.6, .78, 12.4);
      K.wall('carve', F, -13.2, 13.2, .4, 13.2, -1.6, 1.4, [{ u: 0, v: .4, w: 3.4, sp: 7.4, ap: 7.4 }, { u: -8.6, v: .4, w: 2.4, sp: 4.6, ap: 4.6 }, { u: 8.6, v: .4, w: 2.4, sp: 4.6, ap: 4.6 }]);
      for (const u of [-13.9, 13.9]) K.box('carve', F, u - .9, u + .9, -1, 26.5, back, .4);
      K.box('dark', F, -12.9, 12.9, 0, 13, back, back + .5);
      beam(F, -13, 13, 13.1, 2.2, -3, 3.4); pediment(F, -8, 0, 8, 15.3, 3.4, -1, 3.2);
      K.box('carve', F, -13, 13, 15.3, 19.2, -3, -.6);
      tholos(F, 0, 19.2, 1, 3.3, 11.6);
      for (const s of [-1, 1]) { for (const u of [6.2, 11.6]) col3(F, s * u, 19.2, 1.4, .62, 8.6); K.wall('carve', F, s < 0 ? -13 : 5, s < 0 ? -5 : 13, 19.2, 28, -.6, 1, [{ u: s * 8.9, v: 20.4, w: 2.2, sp: 3.8, ap: 4.9 }]); beam(F, s < 0 ? -12.8 : 5.2, s < 0 ? -5.2 : 12.8, 27.8, 1.6, -1.6, 2.4); const a = s * 12.8, b = s * 5.2; tri('carve', [...F.p(a, 29.4, 2.3), ...F.p(b, 29.4, 2.3), ...F.p(b, 33, 2.3)]); quad('carve', F.p(a, 29.4, 2.5), F.p(b, 33, 2.5), F.p(b, 33.5, -.8), F.p(a, 29.9, -.8)); }
      K.box('carve', F, -13.4, 13.4, 33.4, 35, back, -1.2); K.box('dark', F, -12.9, 12.9, 13, 33.4, back, back + .5);
    }
    // the Monastery, facing east across its court
    { const y = floor(-372, -150), F = K.frame(-380, y, -150, PI / 2);
      K.box('carve', F, -24, 24, -2, .5, -10, 7, false); K.box('carve', F, -23.5, 23.5, 0, 21, -10, -.4);
      for (const u of [-22, -16.5, -9, -3.2, 3.2, 9, 16.5, 22]) col3(F, u, .5, .5, 1.15, 18.5);
      K.wall('carve', F, -23, 23, 0, 19, .2, .6, [{ u: 0, v: .5, w: 4.6, sp: 9, ap: 9 }, { u: -12.7, v: 5, w: 3.4, sp: 5, ap: 7 }, { u: 12.7, v: 5, w: 3.4, sp: 5, ap: 7 }], { nocol: true }); K.box('dark', F, -2.3, 2.3, .5, 9.5, -.4, -.25, false);
      beam(F, -23, 23, 19, 3, -10, 1.6); K.box('carve', F, -23, 23, 22, 24.5, -10, -1);
      tholos(F, 0, 24.5, -1, 5, 16);
      for (const s of [-1, 1]) { for (const u of [8.5, 14]) col3(F, s * u, 24.5, -.6, .9, 11); beam(F, s < 0 ? -15.5 : 7, s < 0 ? -7 : 15.5, 35.5, 2.2, -8, .6); tri('carve', [...F.p(s * 15.5, 37.7, .5), ...F.p(s * 7, 37.7, .5), ...F.p(s * 7, 41.5, .5)]); K.box('carve', F, s * 15.5 - (s > 0 ? 0 : 7), s * 15.5 + (s > 0 ? 7 : 0), 24.5, 37.5, -10, -2); for (const u of [17, 22]) col3(F, s * u, 24.5, -1.4, .8, 11); K.box('carve', F, s < 0 ? -23 : 16, s < 0 ? -16 : 23, 35.5, 37.5, -10, 0); }
    }
    // smaller tombs cut along the valley walls
    const tomb = (x, z, yaw, wd, h, kind) => {
      const y = floor(x, z), F = K.frame(x, y, z, yaw), hw = wd / 2;
      K.box('carve', F, -hw, hw, -1, h, -5, .1);
      for (const u of [-hw + .4, -hw * .36, hw * .36, hw - .4]) K.box('carve', F, u - .32, u + .32, 0, h * .66, .1, .75, false);
      beam(F, -hw, hw, h * .66, h * .09, .1, .7);
      const dw = Math.min(2.2, wd * .22); K.box('dark', F, -dw / 2, dw / 2, 0, h * .32, .12, .18, false); K.box('carve', F, -dw / 2 - .4, dw / 2 + .4, h * .32, h * .37, .1, .55, false); pediment(F, -dw / 2 - .6, 0, dw / 2 + .6, h * .37, h * .09, .1, .4);
      if (kind) pediment(F, -hw * .8, 0, hw * .8, h * .75, h * .24, -.5, .5);
      else for (let s = 0; s < 4; s++) for (const e of [-1, 1]) K.box('carve', F, e * (hw - s * wd * .085) - (e > 0 ? wd * .085 : 0), e * (hw - s * wd * .085) + (e < 0 ? wd * .085 : 0), h * .75, h * (.8 + s * .055), -.3, .45, false);
    };
    // walk out from a valley's middle until the rock, then set a tomb there
    const along = (x, z, dx, dz, wd, h) => { let t = 0; while (sdf(x + dx * t, z + dz * t) < -1.4 && t < 80) t += .5; tomb(x + dx * t, z + dz * t, Math.atan2(-dx, -dz), wd, h, rn() < .45); };
    for (let i = 0; i < 4; i++) { const t = .1 + i * .24; along(-20 * t, -18 - 52 * t, .93, -.36, rr(7, 10), rr(9, 15)); along(-20 * t, -18 - 52 * t, -.93, .36, rr(6, 9), rr(8, 13)); }
    // the royal tombs
    along(-104, -172, .9, -.45, 17, 26); along(-112, -184, .3, -1, 22, 30); along(-134, -186, -.1, -1, 16, 22); along(-90, -165, 1, .1, 14, 20);
    for (let i = 0; i < 6; i++) along(-132 - i * 16, -176, rr(-.15, .15), i % 2 ? 1 : -1, rr(6, 9), rr(7, 11));
    // the theatre, cut into the west side
    for (let s = 0; s < 11; s++) { const r = 15 + s * 1.5; for (let i = 0; i < 22; i++) { const a = PI * .62 + (i + .5) / 22 * PI * .76; if (i === 7 || i === 14) continue; K.box('carve', K.frame(-68 + Math.cos(a) * r, 0, -126 + Math.sin(a) * r, PI / 2 - a), -r * .056, r * .056, -.5, .55 * (s + 1), -.8, .8); } }
    // the colonnaded street and the gate at its end
    for (let x = -140; x >= -214; x -= 6.2) for (const z of [-178.5, -163]) { const h = rn() < .62 ? 6.4 : rr(1, 3.5); shaft('carve', x, 0, z, .55, h); if (h < 4 && rn() < .7) for (let k = 0; k < 2; k++) K.cyl('carve', x + rr(-2.4, 2.4), 0, z + rr(-2.4, 2.4), .55, .55, rr(.5, 1.1), 10); }
    for (let x = -138; x > -222; x -= 2.4) for (let z = -175; z <= -166.6; z += 2.1) K.box('floor', K.frame(x + rr(-.15, .15), 0, z, rr(-.04, .04)), -1.1, 1.1, -.2, rr(.03, .09), -.98, .98, false);
    { const F = K.frame(-222, 0, -170.7, PI / 2); K.wall('carve', F, -11, 11, 0, 9.5, 1, 2, [{ u: 0, v: 0, w: 5.4, sp: 4.2, ap: 6.9 }, { u: -6.6, v: 0, w: 3, sp: 3, ap: 4.5 }, { u: 6.6, v: 0, w: 3, sp: 3, ap: 4.5 }]); for (const u of [-10.4, -3.6, 3.6, 10.4]) col3(F, u, 0, 1.55, .5, 7.8); beam(F, -11, 11, 9.3, 1.2, -1.2, 1.4); }
    // fallen rock and scrub
    const open = (x, z, m) => sdf(x, z) < -m && !(x > -236 && x < -134 && z > -180 && z < -160);
    for (let i = 0; i < 2600; i++) { const x = rr(-380, 446), z = rr(-240, 56), d = sdf(x, z); if (d > -.2 || d < -2.6 || Math.hypot(x + 24, z) < 19 || x < -366) continue; const r = rr(.2, .9); K.rock('boulder', x, floor(x, z) + r * .2, z, r, .7, false, 0); }
    for (let i = 0; i < 300; i++) { const x = rr(-200, -40), z = rr(-230, -90); if (!open(x, z, 8)) continue; const r = rr(.2, .7); K.rock('boulder', x, r * .2, z, r, .7, false, 0); }
    // a Bedouin tent or two and some camels in the square
    for (const [x, z, a] of [[12, 13, .6], [14, 7, -.4], [-30, -92, 1.4], [-34, -88, 1.6]]) { const y = floor(x, z), F = K.frame(x, y, z, a); K.box('camel', F, -.9, .9, 1.25, 2.05, -.35, .35, false); K.box('camel', F, -.35, .25, 1.95, 2.45, -.25, .25, false); for (const u of [-.7, .7]) for (const d of [-.22, .22]) K.box('camel', F, u - .08, u + .08, 0, 1.35, d - .08, d + .08, false); K.box('camel', F, .8, 1.05, 1.7, 2.8, -.13, .13, false); K.box('camel', F, .85, 1.45, 2.6, 2.95, -.14, .14, false); K.box('cloth', F, -.45, .35, 2.02, 2.52, -.3, .3, false); }
    for (const [x, z] of [[-70, -185], [-120, -215]]) { const F = K.frame(x, 0, z, rr(-.4, .4)); quad('cloth', F.p(-3, 1.6, 1.8), F.p(3, 1.6, 1.8), F.p(3, 2.8, 0), F.p(-3, 2.8, 0)); quad('cloth', F.p(-3, 2.8, 0), F.p(3, 2.8, 0), F.p(3, 1.4, -2.2), F.p(-3, 1.4, -2.2)); for (const u of [-2.9, 2.9]) for (const d of [-2.1, 1.7]) K.cyl('dark', ...F.p(u, 0, d), .06, .06, 1.6, 6); }
    const mats = {
      cliff: K.stone({ scan: 'cliff', tint: '#dcbfa8', scale: .062, luma: .93, gain: 2.3, vary: .35, bump: 1.3, bands: ['#dfbcae', '#f4e6d2'], stain: .45, side: T.DoubleSide }),
      carve: K.stone({ scan: 'sandst', tint: '#dfb89c', scale: .16, luma: .92, gain: 1.9, flat: .3, vary: .3, bands: ['#dcb4a4', '#f2e0c8'], deep: 0, stain: .9, side: T.DoubleSide }),
      dark: K.plain('#2c1a15'), floor: K.stone({ scan: 'sandst', tint: '#c0a690', scale: .3, luma: .7, gain: 1.5, deep: .03 }), boulder: K.stone({ scan: 'rock', tint: '#ceb09a', scale: .25, luma: .75, gain: 2 }),
      camel: K.plain('#a07c52'), cloth: K.plain('#6d2626', { side: T.DoubleSide }),
    };
    const tm = K.terrainMat({ a: 'sand', b: 'cliff', c: 'dirt', tintA: '#d8bca2', tintA2: '#ccac92', lumaA: .85, gainA: 1.6, tintB: '#d8b8a0', gainB: 2.3, lumaB: .9, tintC: '#c8a68c', gainC: 1.4, lumaC: .6, sa: .12, sb: .05, sc: .1, steep: [.6, .82] });
    const paint = (x, z) => sdf(x, z) < 0 ? .55 * sstep(.45, .7, fbm(x * .09, z * .09)) : 0;
    const land = K.sheet(tm, at, 1150, lite ? 420 : 760, sun, { paint, cz: -80 }); w.scene.add(land);
    w.scene.add(K.sheet(tm, (x, z) => at(x, z) - 2, 9000, lite ? 130 : 220, sun, { hole: 570, cz: -80 }));
    const bush = [];
    for (let i = 0; i < 9000 && bush.length < 500; i++) { const x = rr(-380, 500), z = rr(-280, 100), d = sdf(x, z); if (!((d < -1.5 && d > -6 && x < 0) || d > 9)) continue; const h = rr(.8, 2.4); bush.push([x, at(x, z), z, h * 1.2, rn() < .6 ? '#565c3a' : '#6c6a4c', rr(1, 1.4)]); }
    X.forest(w, bush, 'bush', { tile: 90 });
    // oleander and old junipers where the valley opens out
    const trees = []; for (let i = 0; i < 3000 && trees.length < 46; i++) { const x = rr(-360, 0), z = rr(-230, 10), d = sdf(x, z); if (d > -2.5 || d < -9 || x > -236 && x < -136 && z > -182 && z < -158 || Math.hypot(x + 14, z) < 20) continue; trees.push([x, floor(x, z), z, rr(3.2, 5.5), '#4b5336', rr(1, 1.3)]); }
    X.forest(w, trees, 'broad', { tile: 90 });
    // ---- gates and the racing line ----
    const G = [], line = [];
    const gate = (x, z, y, to, o = { ring: 1 }, s = 4) => { const l = Math.hypot(...to); G.push({ x, z, y, abs: 1, to: [to[0] / l, to[1] / l], w: s, h: s, ...o }); line.push([x, y, z]); };
    const via = (x, z, y) => line.push([x, y, z]);
    line.push([428, 2.5, 40]);
    const siq = chains[0];
    for (let i = 3; i < siq.length - 1; i++) { const [x, z] = siq[i], a = siq[i - 1], b = siq[i + 1], h = [4, 6, 9, 4, 3, 8, 14, 6, 3.5, 5, 10, 4][i - 3]; if (i % 2 === 1) gate(x, z, h, [b[0] - a[0], b[1] - a[1]], { ring: 1 }, 3.8); else via(x, z, h); }
    via(16, 0, 5); via(-6, 10, 6); via(-17, 5.3, 6); via(-21.5, 4.85, 6); via(-23.8, 2.8, 6);
    gate(-24.1, 0, 6, [0, -1], { open: 1 }, 2.8);
    via(-23.8, -2.8, 6); via(-21.5, -4.85, 6); via(-17, -5.4, 6.5); via(-7, -14, 7.5);
    gate(-6, -38, 9, [-.35, -1], { ring: 1 }, 6);
    via(-26, -80, 8);
    gate(-54, -112, 11, [-.6, -.8], { ring: 1 }, 6);
    via(-78, -132, 9);
    gate(-92, -165, 16, [-.3, -1], { ring: 1 }, 6);
    via(-100, -198, 22); via(-125, -200, 14);
    gate(-138, -170.7, 3.6, [-1, .2], { open: 1 }, 4.4);
    gate(-178, -170.7, 3.4, [-1, 0], { open: 1 }, 4.4);
    gate(-222, -170.7, 3.6, [-1, 0], { open: 1 }, 4.4);
    via(-238, -164, 6);
    gate(-253, -149, floor(-253, -149) + 7, [-1, .9], { ring: 1 }, 5);
    gate(-274, -134, floor(-274, -134) + 7, [-1, -.2], { ring: 1 }, 5);
    via(-297, -146, floor(-297, -146) + 8); via(-330, -150, 44);
    via(-352, -136, 56);
    gate(-366, -150, 72, [-.2, -1], { ring: 1 }, 6);
    via(-355, -168, 70); via(-320, -160, 92);
    gate(-240, -130, 108, [1, .4], { ring: 1 }, 10);
    gate(-100, -90, 98, [1, .6], { ring: 1 }, 10);
    via(20, -30, 104);
    gate(150, 10, 112, [1, .2], { ring: 1 }, 10);
    gate(300, 30, 96, [1, .1], { ring: 1 }, 10);
    via(390, 34, 84); via(445, 42, 66); via(478, 46, 34); via(468, 45, 9); via(448, 43, 3.5);
    line.push(...line.slice(0, 3));
    this.gates = G; w.line = line; w.startY = 0;
    w.eye = [14, 14, 9];
    const allow = (x, z) => { const d = sdf(x, z); return d > 5 ? .55 : d > -.4 ? 0 : d > -4 ? .8 : x > -230 && x < -136 && z > -177 && z < -164 ? 0 : .16; };
    K.finish(w, mats, this, { birdsAt: [-60, 100, -80], bake: { box: [-398, 470, -4, 96, -232, 66], cell: 3.6, ground: '#c8a88e', wall: '#caa68e', bounce: 1.7 }, meadow: [land, [-460, 500, -300, 120], allow, [
      { q: 0, n: 11000, r: 42, h: [.15, .55], w: 1.6, tint: ['#8a7a48', '#a08c58'], patch: .7 }, { q: 1, n: 800, r: 55, h: [.25, .8], w: 1.5, tint: ['#5a6236', '#77734a'], patch: 1 }]] });
  },
}))();
