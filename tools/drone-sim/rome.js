// The Colosseum at golden hour, with the Arch of Constantine and the edge of the Forum. Sizes follow published figures; layout and damage are by eye.
WORLD.MAPS.rome = (() => ({
  name: 'Colosseum', kind: 'race', text: 'Through the Arch of Constantine, in the west gate, under the arena floor, out through three arches in a row and over the top of the great wall. Sizes follow published figures; the damage, the surroundings and the city are by eye.',
  start: [-118, 132, 0], laps: true, gates: [],
  pre: l => WK.load(['grass', 'dirt', 'rock', 'trav+', 'rbrick+', 'rubble+', 'block', 'roof', 'plaster', 'cobble'], 'sky_wall', [], l),
  build(w, lite) {
    const T = THREE, K = WK, X = LUX, { rn, rr, fbm, sstep } = K, PI = Math.PI;
    const A = 94.5, B = 78, AA = 43, AB = 27.5, NB = 80;
    const arena = (x, z, m = 0) => (x / (AA + m)) ** 2 + (z / (AB + m)) ** 2 < 1;
    const at = (x, z) => { if (arena(x, z)) return -6; const h = Math.hypot(x + 235, z - 190); return h < 130 ? 24 * sstep(130, 60, h) + (fbm(x * .05, z * .05, 3) - .5) * 3 * sstep(130, 80, h) : 0; };
    w.ground = { s: 900, cx: 0, cz: 0, at };
    const sun = K.begin(w, lite, { sky: 'sky_wall', src: .5996, az: -2.45, el: 24, sunColor: '#ffd3a0', sun: 4.8, haze: '#d6c3ae', fog: .0011, exposure: 1.08, hemi: .9, air: .003, base: 0, fall: .02, glow: .22, rays: [.62, .46, .3], grade: [1, .4], hs: '#c2d0f4', hg: '#8a6448', shadow: [200, 190, -30, 10, 10] });
    const tri = (m, P) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); K.add(m, g); };
    const quad = (m, a, b, c, d) => tri(m, [...a, ...b, ...c, ...a, ...c, ...d]);
    // ---- a ring of the building: bay i is centred on angle i * 2 pi / 80; 0 is east, 60 is north ----
    const pt = (t, ins) => [(A - ins) * Math.cos(t), (B - ins) * Math.sin(t)];
    function bay(i, ins) {
      const a = pt((i - .5) / NB * PI * 2, ins), b = pt((i + .5) / NB * PI * 2, ins), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      return { a, b, L, F: K.frame((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(dz, -dx)) };   // +d points out
    }
    const LV = [[0, 10.5], [10.5, 22], [22, 33]];
    function storey(i, ins, l, th, top, style) {
      const { F, L, a } = bay(i, ins), [y0, y1] = LV[l], hi = Math.min(y1, top), h = L / 2 + .12, aw = l === 0 ? L - 2.5 : L - 2.8;
      const arch = hi > y1 - 1 ? [{ u: 0, v: y0 + (l ? 1.4 : 0), w: aw, sp: l ? 5.4 : 6.2, ap: l ? 7.9 : 8.4 }] : [];
      if (l === 0 || arch.length) K.wall('trav', F, -h, h, y0, hi, 0, th, arch); else K.box('trav', F, -h, h, y0, hi, -th, 0);
      if (!arch.length) { for (let k = 0; k < 7; k++) { const u = rr(-h, h - 1.2); K.box('trav', F, u, u + rr(.6, 1.4), hi - .1, hi + rr(.3, 1.6), -th, 0, false); } return; }
      // half column, capital, cornice and the arch's own moulding
      const p = F.p(-L / 2, 0, .1); K.cyl('trim', p[0], y0 + .9, p[2], .5, .44, y1 - y0 - 2.7, 10, false); K.box('trim', F, -L / 2 - .65, -L / 2 + .65, y0, y0 + .9, 0, .7, false); K.box('trim', F, -L / 2 - .65, -L / 2 + .65, y1 - 1.8, y1 - 1.3, 0, .75, false);
      K.box('trim', F, -h - .1, h + .1, y1 - 1.3, y1 - .75, 0, .35, false); K.box('trim', F, -h - .15, h + .15, y1 - .4, y1 + .12, -th, .85);
      const o = arch[0]; for (const s of [-1, 1]) K.box('trim', F, s * (o.w / 2) - (s < 0 ? .5 : 0), s * (o.w / 2) + (s > 0 ? .5 : 0), o.v + o.sp - .45, o.v + o.sp, -th - .1, .18, false);
      for (let k = 0; k < 12; k++) { const t0 = k / 12 * PI, t1 = (k + 1) / 12 * PI, ry = o.ap - o.sp, P = (t, r) => F.p(-Math.cos(t) * (o.w / 2 + r), o.v + o.sp + Math.sin(t) * (ry + r), .14); quad('trim', P(t0, 0), P(t1, 0), P(t1, .42), P(t0, .42)); }
      if (l === 0) { const q = F.p(0, o.v + o.ap + .5, .2); K.box('dark', F, -.55, .55, o.v + o.ap + .35, o.v + o.ap + .95, 0, .06, false); }
    }
    // the outer wall survives on the north side only
    const outer = i => i >= 46 && i <= 78;
    for (let i = 0; i < NB; i++) {
      if (outer(i)) {
        for (let l = 0; l < 3; l++) storey(i, 0, l, 2.4, 33);
        const { F, L } = bay(i, 0), h = L / 2 + .12, win = i % 2 ? [{ u: 0, v: 38, w: 1.7, sp: 2.6, ap: 2.6 }] : [{ u: 0, v: 34.4, w: .9, sp: 1, ap: 1 }];
        K.wall('trav', F, -h, h, 33, 46.6, 0, 1.8, win);
        K.box('trim', F, -L / 2 - .5, -L / 2 + .5, 33.2, 45.4, 0, .28, false); K.box('trim', F, -h - .15, h + .15, 45.6, 46.9, -1.8, .75);
        for (const u of [-L * .26, 0, L * .26]) K.box('trim', F, u - .3, u + .3, 41.6, 42.3, 0, .75, false);
        K.box('trav', F, -h, h, 46.9, i === 46 || i === 78 ? 47.2 : 48.4, -1.8, 0);
      }
      const south = !outer(i);
      for (let l = 0; l < 3; l++) storey(i, 5.8, l, 1.9, l < 2 ? 33 : south ? (i > 4 && i < 36 ? 22 + Math.max(0, fbm(i * .35, 2) - .42) * 22 : 33) : 31);
      for (let l = 0; l < 2; l++) storey(i, 11.6, l, 1.6, l === 0 ? 33 : i > 6 && i < 34 && fbm(i * .5, 7) > .5 ? 10.5 + fbm(i, 3) * 6 : 22);
    }
    // the brick buttresses that hold up the two broken ends
    for (const [i, s] of [[46, -1], [78, 1]]) { const { a, b, F, L } = bay(i, 0), e = s < 0 ? -L / 2 : L / 2; for (let k = 0; k < 9; k++) { const len = 12 * (1 - k / 9); K.box('brick', F, Math.min(e, e + s * len), Math.max(e, e + s * len), k * 5, (k + 1) * 5, -2.4, .15); } }
    // ---- inside: radial walls that once carried the seats ----
    for (let i = 0; i < NB; i++) {
      const t = (i + .5) / NB * PI * 2; if ([79, 0, 39, 40].includes(i)) continue;
      const o = pt(t, 13), n = [AA * 1.04 * Math.cos(t), AB * 1.06 * Math.sin(t)], dx = o[0] - n[0], dz = o[1] - n[1], L = Math.hypot(dx, dz), F = K.frame(n[0], 0, n[1], Math.atan2(-dz, dx));
      const steps = 7; for (let k = 0; k < steps; k++) { const h = 4.2 + 12.5 * (k / (steps - 1)) + rr(-1.6, 1) - (fbm(i * .2, k * .3) - .5) * 5; K.box('brick', F, k * L / steps, (k + 1) * L / steps + .02, 0, Math.max(3, h), -.55, .55); K.box('cap', F, k * L / steps, (k + 1) * L / steps, Math.max(3, h), Math.max(3, h) + .18, -.62, .62, false); }
    }
    // a stretch of marble seating, as restorers rebuilt it
    for (let i = 3; i <= 10; i++) for (let s = 0; s < 14; s++) { const q = j => { const t = j / NB * PI * 2, f = s / 14; return [(AA + 2 + (A - 16 - AA) * f) * Math.cos(t), (AB + 2 + (B - 16 - AB) * f) * Math.sin(t)]; }, a = q(i - .5), b = q(i + .5), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); K.box('marble', K.frame((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(dz, -dx)), -L / 2, L / 2, 5.5 + s * .68, 6.2 + s * .68, -1.9, .2); }
    // the arena wall, open at the two great gates
    for (let i = 0; i < 160; i++) {
      const t0 = i / 160 * PI * 2, t1 = (i + 1) / 160 * PI * 2, tm = (t0 + t1) / 2; if (Math.abs(Math.sin(tm)) < .11) continue;
      const a = [(AA + .7) * Math.cos(t0), (AB + .7) * Math.sin(t0)], b = [(AA + .7) * Math.cos(t1), (AB + .7) * Math.sin(t1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), F = K.frame((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(dz, -dx));
      K.box('brick', F, -L / 2 - .1, L / 2 + .1, -6, 3.6, -.7, .7); K.box('cap', F, -L / 2 - .12, L / 2 + .12, 3.6, 3.95, -.8, .8, false);
    }
    // ---- under the arena: the walls of the hypogeum ----
    for (const z of [-22, -16, -9.5, -3.4, 3.4, 9.5, 16, 22]) {
      const half = AA * Math.sqrt(1 - (z / AB) ** 2) - .5, F = K.frame(0, -6, z, 0), holes = [];
      for (let u = -half + 5; u < half - 4; u += 6.4) holes.push({ u, v: 0, w: 2.8, sp: 2.4, ap: 3.8 });
      K.wall('brick', F, -half, half, 0, 5.5, .4, .8, holes); K.box('cap', F, -half, half, 5.5, 5.7, -.48, .48, false);
      for (let u = -half + 1.8; u < half - 1; u += 6.4) K.box('tufa', F, u - .6, u + .6, 0, 4.6, -.6, .6, false);
    }
    for (let x = -40; x <= 40; x += 13) for (const z of [-12.7, 12.7]) if (arena(x, z, -3)) K.cube('tufa', x - .4, x + .4, -6, -1.2, z - 3, z + 3);
    // the wooden floor put back over part of the arena
    for (let x = -2; x < 24; x += .5) { const half = AB * Math.sqrt(1 - (x / AA) ** 2); K.cube(x % 1 ? 'wood' : 'wood2', x + .02, x + .48, -.14, .06, -half, half, false); }
    K.solid(K.frame(0, 0, 0, 0), -2, 24, -.16, .06, -23.6, 23.6);
    for (const z of [-19, -6.4, 6.4, 19]) K.cube('dark', -2, 24, -.42, -.14, z - .12, z + .12, false);
    // ---- the Arch of Constantine ----
    const archway = (x, z, yaw, wd, ht, dp, three) => {
      const F = K.frame(x, 0, z, yaw), hw = wd / 2, mid = three ? { u: 0, v: 0, w: 6.6, sp: 8, ap: 11.4 } : { u: 0, v: 0, w: 5.4, sp: 5.6, ap: 8.3 };
      const holes = three ? [mid, { u: -8.3, v: 0, w: 3.4, sp: 5.7, ap: 7.4 }, { u: 8.3, v: 0, w: 3.4, sp: 5.7, ap: 7.4 }] : [mid];
      K.wall('marble', F, -hw, hw, 0, ht * .66, dp / 2, dp, holes);
      K.box('trim', F, -hw - .5, hw + .5, ht * .66, ht * .71, -dp / 2 - .55, dp / 2 + .55); K.box('marble', F, -hw + .2, hw - .2, ht * .71, ht * .95, -dp / 2, dp / 2); K.box('trim', F, -hw - .2, hw + .2, ht * .95, ht, -dp / 2 - .25, dp / 2 + .25);
      const us = three ? [-hw + .9, -4.9, 4.9, hw - .9] : [-hw + 1.1, -3.6, 3.6, hw - 1.1];
      for (const s of [-1, 1]) { const d = s * (dp / 2 + .55); for (const u of us) { const p = F.p(u, 0, d); K.box('trim', F, u - .65, u + .65, 0, ht * .17, d - .6, d + .6); K.cyl('column', p[0], ht * .17, p[2], .42, .36, ht * .46, 12); K.box('trim', F, u - .55, u + .55, ht * .63, ht * .66, d - .55, d + .55, false); K.box('tufa', F, u - .35, u + .35, ht * .71, ht * .86, d - .5, d - .1, false); K.cyl('tufa', p[0] - Math.sin(yaw) * s * .3, ht * .86, p[2] - Math.cos(yaw) * s * .3, .24, .18, .7, 7, false); }
        K.box('dark', F, -hw * .46, hw * .46, ht * .75, ht * .9, s * dp / 2, s * dp / 2 + s * .03, false);
        for (const u of three ? [-8.3, 8.3] : []) for (const du of [-1.15, 1.15]) { const g = new T.CircleGeometry(1.05, 20); if (s < 0) g.rotateY(PI); g.translate(u + du, ht * .5, s * (dp / 2 + .08)); K.add('tufa', g, F.M); } }
    };
    archway(-118, 88, 0, 25.6, 21, 7.4, true);
    archway(-196, -8, PI / 2, 13.5, 15.4, 4.8, false);   // the Arch of Titus
    // ---- the Temple of Venus and Roma: a platform and its columns ----
    K.cube('marble', -178, -128, -.5, 1.4, -44, 30);
    for (let x = -174; x <= -132; x += 6) for (const z of [-40, -26, 12, 26]) { const h = rn() < .7 ? 11 : rr(2, 6); K.cube('trim', x - .9, x + .9, 1.4, 1.9, z - .9, z + .9, false); K.cyl('column', x, 1.9, z, .7, .58, h, 12); if (h > 10) { K.cube('trim', x - .95, x + .95, 1.9 + h, 2.6 + h, z - .95, z + .95); if (x < -132 && rn() < .6) K.cube('marble', x, x + 6, 2.6 + h, 3.8 + h, z - .8, z + .8); } }
    // fallen drums and blocks
    for (let i = 0; i < 900; i++) { const x = rr(-260, 150), z = rr(-150, 190); if ((x / (A + 4)) ** 2 + (z / (B + 4)) ** 2 < 1 || Math.hypot(x + 118, z - 88) < 20 || Math.abs(z + 8) < 7 && x < -180) continue; const y = at(x, z), r = rr(.2, .9); if (i % 6 === 0) K.cyl('column', x, y, z, r * .7, r * .66, r, 10, false); else if (i % 3) K.rock('trim', x, y + r * .15, z, r * .7, .6, false, 0); else K.box('marble', K.frame(x, y, z, rr(0, 3)), -r, r, -.1, r * .7, -r * .6, r * .6, false); }
    // brick ruins on the Palatine hill
    for (let i = 0; i < 26; i++) { const x = rr(-315, -170), z = rr(135, 255), y = at(x, z) - 1, yaw = (i % 2) * PI / 2 + .3; K.wall('brick', K.frame(x, y, z, yaw), -7, 7, 0, rr(5, 11), .8, 1.6, rn() < .7 ? [{ u: -3, v: 0, w: 3.4, sp: 3, ap: 4.7 }, { u: 3, v: 0, w: 3.4, sp: 3, ap: 4.7 }] : []); }
    const mats = {
      trav: K.stone({ scan: 'trav', tint: '#ddcaa8', scale: .17, luma: .6, gain: 1.75, vary: .5, bump: 1.1, deep: .09, stain: .95, moss: [.05, '#6a6a34'], side: T.DoubleSide }), trim: K.stone({ scan: 'trav', tint: '#e8d6b6', scale: .29, luma: .65, gain: 1.7, vary: .4, deep: .03, stain: .9, side: T.DoubleSide }),
      brick: K.stone({ scan: 'rbrick', tint: '#d0b49a', scale: .3, luma: .9, gain: 2.3, vary: .5, bump: 1.1, deep: .05, stain: .8, moss: [.03, '#6a6a3c'], side: T.DoubleSide }), cap: K.stone({ scan: 'rubble', tint: '#c0a486', scale: .4, luma: .5, gain: 1.8, vary: .4, moss: [.08, '#73703e'] }),
      tufa: K.stone({ scan: 'block', tint: '#bf9d74', scale: .35, luma: .5, gain: 1.6, vary: .4 }), marble: K.stone({ scan: 'block', tint: '#eadcc4', scale: .22, luma: .7, gain: 1.6, flat: .2, vary: .35, stain: .9, side: T.DoubleSide }),
      column: K.stone({ scan: 'trav', tint: '#dac6aa', scale: .5, luma: .7, gain: 1.5, flat: .25, vary: .5, stain: .9, deep: 0 }), dark: K.plain('#3a281e'), wood: K.stone({ scan: 'thatch', tint: '#b39a78', scale: .4, luma: .92, gain: 1.9, deep: 0, imgs: [K.dif('dirt'), K.rel('dirt')] }), wood2: K.plain('#7c5836'),
    };
    const tm = K.terrainMat({ a: 'grass', b: 'rock', c: 'cobble', tintA: '#628a38', tintA2: '#86964a', lumaA: .85, gainA: 5.4, tintB: '#b09478', gainB: 1.6, lumaB: .5, tintC: '#b8a68c', gainC: 1.7, lumaC: .6, sa: .13, sb: .05, sc: .2, steep: [.5, .7] });
    const paint = (x, z) => { if (arena(x, z, 1)) return .75; const e = Math.hypot(x / (A + 24), z / (B + 24)), road = Math.min(Math.abs(z + 8) / (x < -90 ? 1 : 1e-3), Math.abs(x + 118), Math.abs(Math.hypot(x / (A + 34), z / (B + 34)) - 1) * 100); return Math.max(1 - sstep(.93, 1.02, e), 1 - sstep(5, 8, road)); };
    const land = K.sheet(tm, at, 640, lite ? 320 : 640, sun, { paint }); w.scene.add(land);
    w.scene.add(K.sheet(tm, (x, z) => at(x, z) - .5, 5000, lite ? 100 : 160, sun, { hole: 318, paint }));
    // ---- the city round about ----
    const H = [], walls = ['#e2ac72', '#d08a58', '#e8c490', '#c2744a', '#ecd6ae', '#d29c60', '#dcae86', '#c98e6c'], street = [];
    for (let gx = -1500; gx <= 1500; gx += 32) for (let gz = -1500; gz <= 1500; gz += 32) { const x = gx + rr(-4, 4), z = gz + rr(-4, 4), r = Math.hypot(x * .85, z); if (r < 175 || (x < -90 && x > -420 && z > -120 && z < 330)) continue; if (rn() < .16 || r > 1100 && rn() < .3) { for (let k = 0; k < 3; k++) street.push([x + rr(-10, 10), at(x, z) - .3, z + rr(-10, 10), rr(9, 15), '#4d5c26', rr(.9, 1.2)]); continue; } const h = rr(10, 23), a = rr(19, 28), b = rr(18, 27); H.push([x, at(x, z) - .5, z, a, h, b, walls[rn() * walls.length | 0]]); if (rn() < .4) street.push([x + 16, at(x, z) - .3, z + rr(-12, 12), rr(7, 12), '#53602a', 1]); if (Math.hypot(x, z) < 450) K.solid(K.frame(x, 0, z, 0), -a / 2, a / 2, 0, h + 1.5, -b / 2, b / 2); }
    X.town(w, H, 'rome', { plaster: K.dif('plaster'), roof: K.dif('roof') });
    // umbrella pines and cypresses
    const pines = [], cyp = [], shrubs = [];
    const pine = (x, z) => { const y = at(x, z), h = rr(13, 19); pines.push([x, y, z, h, '#46561f', rr(.95, 1.25)]); K.cylCol(x, y, z, .35, h * .8); K.ball(x, y + h * .87, z, 3.2); };
    for (let i = 0; i < 640; i++) { const x = rr(-330, 210), z = rr(-190, 300), onHill = Math.hypot(x + 235, z - 190) < 120, e = Math.hypot(x / (A + 34), z / (B + 34)); if (!(onHill || (e > 1.12 && e < 1.6 && rn() < .35))) continue; if (Math.abs(x + 118) < 20 && z > 40 && z < 160 || [[-205, 110], [-198, 130], [-191, 150], [-183, 167], [-170, 173], [-157, 178], [-145, 180], [-132, 172], [-119, 158]].some(p => Math.hypot(x - p[0], z - p[1]) < 10)) continue; if (x > -215 && x < -90 && z > -60 && z < 45) continue; if (rn() < .7) pine(x, z); else { const y = at(x, z), h = rr(10, 17); cyp.push([x, y, z, h, '#34481f', rr(.9, 1.15)]); K.cylCol(x, y, z, .8, h * .9); } }
    for (let i = 0; i < 700; i++) { const x = rr(-320, 200), z = rr(-190, 290), e = Math.hypot(x / (A + 34), z / (B + 34)); if (e < 1.1 || paint(x, z) > .05 || x > -185 && x < -122 && z > -50 && z < 36 || Math.abs(x + 118) < 18 || Math.hypot(x + 196, z + 8) < 14) continue; shrubs.push([x, at(x, z), z, rr(.9, 2.6), rn() < .5 ? '#465421' : '#5c5f2e', rr(1, 1.5)]); }
    X.forest(w, pines, 'pine', { tile: 80 }); X.forest(w, cyp, 'cypress', { tile: 80 }); X.forest(w, shrubs, 'bush', { tile: 60 }); X.forest(w, street, 'broad', { tile: 260 });
    // ---- gates and the racing line ----
    const G = [], line = [];
    const gate = (x, z, y, to, o = { ring: 1 }, s = 5, sh) => { const l = Math.hypot(...to); G.push({ x, z, y, abs: 1, to: [to[0] / l, to[1] / l], w: s, h: sh || s, ...o }); line.push([x, y, z]); };
    const via = (x, z, y) => line.push([x, y, z]);
    line.push([-118, 2.5, 132]);
    via(-118, 104, 4);
    gate(-118, 88, 5.4, [0, -1], { open: 1 }, 5.6, 6.5);
    via(-118, 70, 5); gate(-112, 42, 6, [.2, -1], { ring: 1 }, 5); via(-108, 14, 4);
    via(-101, 1, 4); gate(-88.7, 0, 4, [1, 0], { open: 1 }, 3.8, 5); via(-83, 0, 4); via(-70, 0, 5); via(-48, 0, 7);
    gate(-30, 0, 4, [1, 0], { ring: 1 }, 5);
    via(-17, 0, -1.5); gate(-7, 0, -3.2, [1, 0], { open: 1 }, 4.4, 3.6); via(5, 0, -3.4);
    gate(17, 0, -3.3, [1, 0], { open: 1 }, 4.4, 3.6); via(27, 0, -2.8); via(35, -1, 3);
    gate(34, -18, 12, [-.7, -1], { ring: 1 }, 6);
    via(12, -28, 15); via(0, -46, 15.8); via(0, -62, 15.8);
    gate(0, -77, 15.8, [0, -1], { open: 1 }, 3.6, 5.6);
    via(2, -92, 16);
    gate(30, -103, 24, [1, 0], { ring: 1 }, 7);
    via(72, -88, 34); via(84, -55, 48);
    gate(55, -63.5, 55, [-1, -.45], { ring: 1 }, 7);
    gate(0, -78, 54, [-1, 0], { ring: 1 }, 7);
    gate(-55, -63.5, 54, [-1, .5], { ring: 1 }, 7);
    via(-95, -48, 42);
    gate(-112, -16, 24, [-.25, 1], { ring: 1 }, 7);
    via(-135, -8, 10); via(-175, -8, 5);
    gate(-196, -8, 4.6, [-1, 0], { open: 1 }, 4.6, 6);
    via(-216, -10, 6); via(-222, 30, 18);
    gate(-205, 110, 36, [.4, 1], { ring: 1 }, 8);
    via(-185, 165, 34); via(-145, 180, 18); via(-119, 158, 6);
    line.push(...line.slice(0, 3));
    this.gates = G; w.line = line; w.startY = 0;
    w.eye = [-150, 45, 110];
    const allow = (x, z) => arena(x, z, 2) || (x / (A + 3)) ** 2 + (z / (B + 3)) ** 2 < 1 ? 0 : (1 - paint(x, z) * 1.6) * (Math.abs(x) < 316 && Math.abs(z) < 316 ? 1 : 0);
    K.finish(w, mats, this, { birdsAt: [0, 60, 0], bake: { box: [-212, 108, -7, 52, -106, 118], cell: 2.2, ground: '#8f8250', wall: '#d2ae80', bounce: 1.5 }, meadow: [land, [-318, 318, -318, 318], allow, [
      { q: 0, n: 42000, r: 44, h: [.16, .5], w: 1.6, tint: ['#405a20', '#666c30'] }, { q: 1, n: 900, r: 60, h: [.25, .8], w: 1.5, tint: ['#3f501d', '#5f682a'], patch: 1 }, { q: 2, n: 500, r: 40, h: [.2, .45], w: 1.4, tint: ['#6a6a34', '#7a6c3c'], own: .9, patch: .8 }]] });
  },
}))();
