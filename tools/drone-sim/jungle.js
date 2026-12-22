// Jungle temple: stone avenue, stepped pyramid with a room on top and a tunnel underneath, hollow log, waterfall.
WORLD.MAPS.jungle = {
  name: 'Jungle temple', kind: 'race', text: 'Up the pyramid, through the lit room, under it by torchlight, then behind a waterfall.', start: [0, 16, 0], laps: true,
  build(w, lite) {
    const T = THREE, { rnd, rr, fbm, step, sky, Ground, gate } = WORLD.H, R = RICH, k = w.kit, pick = a => a[Math.floor(rnd() * a.length)], FOG = '#9db886', DENS = .0068, PI = Math.PI;
    w.exposure = .86; sky(w, { sun: [-.5, .82, .3], top: '#5a97b8', mid: '#b4d2b4', low: '#dfe6b8', glow: '#ffeeb0', fog: FOG, dens: DENS, hs: '#cfe8c8', hg: '#4a5a2c', hi: .8, lc: '#ffeab4', li: 2.5 });
    const Z = -130, pool = [-49, -37];
    w.ground = new Ground(520, 208, (x, z) => { const d = Math.max(Math.abs(x) - 74, Math.abs(z + 78) - 118); let h = (fbm(x * .06, z * .06, 4) - .5) * 2.4 * step(4, 16, Math.abs(x) + step(-90, -84, -z) * 0); h += step(0, 70, d) * (18 + fbm(x * .02, z * .02, 3) * 34); h -= 3.2 * (1 - step(6, 15, Math.hypot((x - pool[0]) * 1.1, (z - pool[1]) * .62))); if (Math.abs(x) < 48 && Math.abs(z - Z) < 44) h *= .15; return h; });
    w.scene.add(w.ground.mesh(R.mat({ k: 7, c: '#fff', c2: '#6d7440', s: .45 }), (x, z, h, C) => { const p = Math.abs(x) < 4.5 && z > -92 && z < 24; C.set(p ? '#8a7a58' : '#5c5a34'); }));
    k.mat('st', R.mat({ k: 4, c: '#fff', c2: '#55782c', s: .55 })); k.mat('big', R.mat({ k: 4, c: '#fff', c2: '#4a6c28', s: .3 })); k.mat('bark', R.mat({ k: 10, c: '#fff', c2: '#4c6426', s: 1, a: .9 })); k.mat('rock', R.mat({ k: 0, c: '#fff', s: .6 })); k.mat('in', R.mat({ k: 10, c: '#fff', c2: '#5a4a24', a: .4, ds: 1 }));
    for (const [n, c] of [['fire', '#ffb84a'], ['jade', '#4dffb4'], ['gold', '#ffc23d']]) k.mat(n, R.glow(c)); k.mat('dk', new T.MeshBasicMaterial({ color: R.lin('#0b0f08') })); k.mat('brass', new T.MeshPhongMaterial({ vertexColors: true, specular: new T.Color('#a07820'), shininess: 60 }));
    const S1 = '#a19c84', S2 = '#8b8670', S3 = '#b3ad93', flames = [], G = (x, z) => w.ground.at(x, z);
    const fire = (x, y, z, s, light) => { flames.push([R.halo(w, x, y + s * .15, z, s * 2.3, '#ff8a24', .95), R.halo(w, x, y + s * .1, z, s * .95, '#ffe9a0', 1), s, rnd() * 9]); R.halo(w, x, y, z, s * 9, '#ff8a2a', .2); if (light) { const L = new T.PointLight(R.lin('#ff9a40'), 1.7, 26, 2); L.position.set(x, y + .5, z); w.scene.add(L); } };
    const brazier = (x, z, y0, l) => { k.cyl('st', x, y0, z, .5, .35, 1.5, S2, true, 8); k.cyl('brass', x, y0 + 1.5, z, .45, .95, .55, '#9a7430', true, 12); fire(x, y0 + 2.4, z, 1, l); };
    const block = (x, z, s) => k.box('st', x, G(x, z) + s * .3, z, s * rr(1, 1.7), s * .8, s, rr(0, 3), pick([S1, S2, S3]));

    // avenue of columns
    for (let i = 0; i < 7; i++) {
      const z = -10 - i * 11, broke = i === 2 ? 1 : i === 4 ? -1 : 0;
      for (const e of [-1, 1]) {
        const x = e * 10.6, h = broke === e ? rr(3.5, 5.5) : 13; k.box('big', x, .5, z, 4.2, 1.8, 4.2, 0, S2); k.box('st', x, 1.7, z, 3.4, .7, 3.4, 0, S3);
        for (let y = 2, n = 0; y < h; y += 1.85, n++) k.cyl('st', x + rr(-.05, .05), y, z + rr(-.05, .05), 1.36 - n * .02, 1.3 - n * .02, Math.min(1.8, h - y), pick([S1, S3, S2]), false, 16); k.col.push({ t: 1, x, y: h / 2, z, w: 1.4, h: h / 2, r: h });
        if (broke !== e) { k.cyl('st', x, 13, z, 1.3, 1.9, .8, S3, false, 16); k.box('big', x, 14.2, z, 4, .9, 4, 0, S2); } else for (let j = 0; j < 3; j++) { const X = x + e * (4 + j * 2.6), g = new T.CylinderGeometry(1.25, 1.25, 1.9, 16); g.rotateZ(1.5); g.rotateY(rr(0, 3)); g.translate(X, G(X, z) + 1, z + j * 1.8 - 2); k.geo('st', g, S1); k.col.push({ t: 2, x: X, y: G(X, z) + 1, z: z + j * 1.8 - 2, w: 1.3, r: 1.3 }); }
      }
      if (i % 2) { k.box('st', 0, 15.7, z, 26, 2.2, 3.4, 0, S1); k.box('big', 0, 17.2, z, 23, .9, 2.6, 0, S2); for (let j = -4; j < 5; j++) k.box('st', j * 2.6, 15.7, z + 1.75, 1.3, 1.3, .2, 0, j % 2 ? S3 : '#77735e', false); }
    }
    for (let z = 12; z > -90; z -= 2.3) for (let x = -3; x <= 3; x += 2) if (rnd() < .72) k.box('st', x + rr(-.12, .12), G(x, z) + rr(-.05, .06), z, 1.8, .24, 2.1, rr(-.05, .05), pick([S1, S2, S3]), false);
    for (const z of [2, -32, -54, -82]) for (const e of [-1, 1]) brazier(e * 6.4, z, G(e * 6.4, z), z === 2 && e > 0 || z === -82 && e < 0);

    // owl guardians
    for (const e of [-1, 1]) {
      const x = e * 23, z = -80; k.box('big', x, 1.6, z, 9.5, 5, 9.5, 0, S2); k.box('st', x, 4.4, z, 8, .9, 8, 0, S3); const blob = (X, Y, ZZ, a, b, c, col = S1, m = 'st') => { const g = new T.SphereGeometry(1, 20, 14); g.scale(a, b, c); g.translate(X, Y, ZZ); k.geo(m, g, col); };
      blob(x, 10.6, z, 4, 6, 3.7); blob(x, 17.4, z, 3.5, 3.2, 3.3, S3); for (const s of [-1, 1]) { const g = new T.ConeGeometry(1, 3, 8); g.rotateZ(-s * .3); g.translate(x + s * 2.3, 20.4, z); k.geo('st', g, S2); const r = new T.CylinderGeometry(1.35, 1.35, .7, 20); r.rotateX(PI / 2); r.translate(x + s * 1.35, 17.8, z + 2.9); k.geo('st', r, S2); const q = new T.CylinderGeometry(.7, .7, .3, 16); q.rotateX(PI / 2); q.translate(x + s * 1.35, 17.8, z + 3.2); k.geo('jade', q, '#fff'); R.halo(w, x + s * 1.35, 17.8, z + 3.9, 4, '#4dffb4', .55); blob(x + s * 3.8, 10.2, z, 1.2, 5.2, 3, S2); for (let f = 0; f < 5; f++) k.box('st', x + s * (4.2 - f * .05), 13 - f * 1.5, z + 1.2, 1, 1.2, 2.6, 0, f % 2 ? S1 : S3, false); }
      const g = new T.ConeGeometry(.65, 2, 8); g.rotateX(2.2); g.translate(x, 16.4, z + 3.7); k.geo('brass', g, '#d8a030'); k.col.push({ t: 2, x, y: 10, z, w: 5, r: 5 }, { t: 2, x, y: 17, z, w: 3.7, r: 3.7 });
    }

    // pyramid: tier 0 is split by a tunnel running across it
    for (let i = 0; i < 9; i++) {
      const a = 74 - i * 7.4, y = 3 + i * 6; if (!i) { for (const e of [-1, 1]) k.box('big', 0, y, Z + e * (a / 4 + 1.9), a, 6.4, a / 2 - 3.8, 0, S1); } else k.box('big', 0, y, Z, a, 6.2, a, 0, i % 2 ? S2 : S1);
      if (!i) { for (const e of [-1, 1]) k.box('st', 0, 6.3, Z + e * (a / 4 + 1.9), a + 1.6, .9, a / 2 - 3, 0, S3); } else k.box('st', 0, y + 3.3, Z, a + 1.5, .8, a + 1.5, 0, S3);
      for (let j = -4; j <= 4; j++) for (const f of [0, 1, 2, 3]) { if (f === 0 && Math.abs(j) < 1 || !i && f > 1 && !j) continue; const s = j * a / 9.6, d = a / 2 + .05, X = f === 0 || f === 1 ? s : (f === 2 ? d : -d), ZZ = f === 0 ? Z + d : f === 1 ? Z - d : Z + s; if (Math.abs(s) < 7 && f === 0) continue; k.box('dk', X, y, ZZ, 1.9, 3, 1.9, 0, '#fff', false); k.box('st', X, y + 1.9, ZZ, 2.9, .6, 2.6, 0, S3, false); for (const e of [-1, 1]) f < 2 ? k.box('st', X + e * 1.2, y, ZZ, .5, 3.2, 2.5, 0, S1, false) : k.box('st', X, y, ZZ + e * 1.2, 2.5, 3.2, .5, 0, S1, false); }
    }
    for (let i = 0; i < 54; i++) k.box('st', 0, i * 1.04 - .3, Z + 38.6 - i * .66, 10, 1.7, 2.6, 0, pick([S1, S3, S2])); for (const e of [-1, 1]) for (let i = 0; i < 9; i++) { const y = 6.2 * i, z = Z + 39.4 - i * 3.94; k.box('st', e * 6.1, y + 2.4, z - 1, 2.2, 5.6, 4.6, 0, S2); k.box('st', e * 6.1, y + 5.5, z + .4, 2.7, .7, 2.7, 0, S3); if (i % 2 && i < 8) fire(e * 6.1, y + 6.6, z + .4, .9); }
    // summit room: fly straight through
    for (const e of [-1, 1]) { k.box('st', e * 6.4, 61.6, Z, 4.6, 10, 15, 0, S1); for (const z of [-7.8, 7.8]) { k.cyl('st', e * 4.7, 56.6, Z + z, .8, .7, 9.4, S3, true, 12); k.box('st', e * 4.7, 66, Z + z, 2.2, .7, 2.2, 0, S2); } k.box('gold', e * 4.06, 60.6, Z, .1, 1.1, 11, 0, '#fff', false); fire(e * 3.5, 58, Z - 5, .55); fire(e * 3.5, 58, Z + 5, .55); }
    k.box('big', 0, 67.8, Z, 20, 2.6, 19, 0, S2); k.box('st', 0, 69.5, Z, 21.5, .8, 20.5, 0, S3); k.box('st', 0, 71.8, Z, 13, 4, 12, 0, S1); k.box('st', 0, 74.1, Z, 14.4, .7, 13.4, 0, S3); k.cyl('brass', 0, 74.4, Z, 2.6, 1.2, 4, '#c9962c'); { const g = new T.SphereGeometry(2, 20, 14); g.translate(0, 80, Z); k.geo('gold', g, '#fff'); k.col.push({ t: 2, x: 0, y: 80, z: Z, w: 2, r: 2 }); R.halo(w, 0, 80, Z, 24, '#ffc84a', .7); R.halo(w, 0, 61, Z, 15, '#ffa63a', .4); const L = new T.PointLight(R.lin('#ffae4a'), 2.4, 34, 2); L.position.set(0, 62, Z); w.scene.add(L); }
    // tunnel dressing
    for (let x = -34; x <= 34; x += 8.5) for (const e of [-1, 1]) { k.box('st', x, 3, Z + e * 3.5, 1.4, 6.2, .8, 0, S3); if (Math.abs(x) % 17 < 1) fire(x + 2, 3.4, Z + e * 3.1, .55); } for (let x = -34; x <= 34; x += 8.5) k.box('st', x, 5.95, Z, 1.4, .5, 7.4, 0, S2); for (const x of [-20, 20]) { const L = new T.PointLight(R.lin('#ff9a40'), 2, 30, 1.6); L.position.set(x, 3.6, Z); w.scene.add(L); }
    for (const e of [-1, 1]) { for (const s of [-1, 1]) { k.box('st', e * 39.5, 3.8, Z + s * 5.2, 4, 8, 3, 0, S2); brazier(e * 44, Z + s * 7, G(e * 44, Z + s * 7), s > 0); } k.box('st', e * 39.5, 8.6, Z, 4.6, 1.8, 14, 0, S3); }

    // hollow fallen log
    { const lx = -52, lz = -88, len = 21, r = 3.5; for (const [q, m] of [[r, 'bark'], [r * .87, 'in']]) { const g = new T.CylinderGeometry(q, q * 1.06, len, 26, 8, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + .05 * Math.sin(a * 5 + p.getY(i) * .3) + .03 * Math.sin(a * 11); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } g.rotateX(PI / 2); g.translate(lx, 3.7, lz); g.computeVertexNormals(); k.geo(m, g, '#8a6c4c'); } for (const e of [-1, 1]) { const g = new T.RingGeometry(r * .86, r * 1.02, 26); if (e < 0) g.rotateY(PI); g.translate(lx, 3.7, lz + e * len / 2); k.geo('in', g, '#c4a070'); } for (let a = 0; a < 22; a++) for (let z = 0; z < 32; z++) { const q = a / 22 * 2 * PI; k.col.push({ t: 2, x: lx + Math.cos(q) * r, y: 3.7 + Math.sin(q) * r, z: lz - len / 2 + .3 + z * .66, w: .5, r: .5 }); } for (let i = 0; i < 6; i++) { const a = .5 + i * .45, z = lz - 9 + i * 3.4; k.beam('bark', [lx + Math.cos(a) * r, 3.7 + Math.sin(a) * r, z], [lx + Math.cos(a) * (r + rr(2, 5)), 3.7 + Math.sin(a) * (r + rr(2, 4)), z + rr(-2, 2)], .5, '#7a5e42'); } }

    // waterfall: fly along the ledge behind it
    { const cx = -67, cz = -37; const rock = (x, y, z, a, b, c, s = 2.1) => { const g = new T.BoxGeometry(a, b, c, 5, 6, 7), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i) + x, Y = p.getY(i) + y, ZZ = p.getZ(i) + z, n = Math.sin(X * .9 + Y * .6) * Math.cos(ZZ * .7 + Y * .5) + Math.sin(ZZ * 1.7 + X); p.setXYZ(i, X + n * s * .3, Y + Math.cos(X * .8 + ZZ) * s * .3, ZZ + Math.sin(Y * .9 + X) * s * .3); } g.computeVertexNormals(); k.geo('rock', g, pick(['#a5a084', '#96917a', '#aea688'])); k.col.push({ t: 0, x, y, z, w: a / 2, h: b / 2, d: c / 2, c: 1, s: 0, r: Math.hypot(a, b, c) / 2 }); };
      rock(cx - 3, 13, cz, 14, 34, 44); rock(cx + 10, 25.5, cz, 15, 7, 34); rock(cx + 6, 30, cz - 4, 20, 5, 24); rock(cx - 1, 11, cz - 21, 8, 30, 6); for (let i = 0; i < 9; i++) rock(cx + rr(2, 12), 31 + rr(0, 3), cz + rr(-16, 16), rr(3, 7), rr(2, 5), rr(3, 7), 1);
      const g = new T.PlaneGeometry(25, 30, 1, 1); R.water(w, g, 1, cx + 18.3, 13, cz, PI / 2, FOG, DENS); R.water(w, new T.PlaneGeometry(21, 29), 1, cx + 18.8, 12.6, cz + 1, PI / 2, FOG, DENS); const q = new T.CircleGeometry(30, 40); q.rotateX(-PI / 2); R.water(w, q, 0, pool[0] + 1, -1.35, pool[1], 0, FOG, DENS);
      const n = lite ? 8 : 18; for (let i = 0; i < n; i++) { const e = R.halo(w, cx + 19 + rr(-2, 5), rr(-1, 4), cz + rr(-13, 13), rr(7, 13), '#e6f4ea', .2, false); flames.push([e, null, 0, rnd() * 9, e.position.y]); } for (let i = 0; i < 26; i++) { const a = rr(0, 6.3), x = pool[0] + Math.cos(a) * rr(12, 17), z = pool[1] + Math.sin(a) * rr(20, 26); if (x < -58) continue; const s = rr(.8, 2.6), g = new T.IcosahedronGeometry(s, 1); g.scale(1, .7, 1.2); g.translate(x, G(x, z) + .1, z); k.geo('rock', g, pick(['#a5a084', '#8f8a72'])); k.col.push({ t: 2, x, y: G(x, z) - s * .1, z, w: s * .85, r: s }); } }

    // lap: the gates
    const gold = '#ffbf2e'; w.gates = [
      { x: 0, z: -15.5, y: 6, yaw: 0, w: 7, h: 7, ring: 1 }, { x: 0, z: -70, y: 7, yaw: 0, w: 7, h: 7, ring: 1 }, { x: 0, z: -105, y: 33, abs: 1, yaw: 0, w: 7.5, h: 7.5, ring: 1 }, { x: 0, z: Z, y: 61.3, abs: 1, yaw: 0, w: 8, h: 8, open: 1 },
      { x: 34, z: -178, y: 14, yaw: -90, w: 8, h: 8, ring: 1 }, { x: 39.5, z: Z, y: 3.4, abs: 1, yaw: 90, w: 6.6, h: 5.6, open: 1 }, { x: -39.5, z: Z, y: 3.4, abs: 1, yaw: 90, w: 6.6, h: 5.6, open: 1 }, { x: -52, z: -88, y: 3.7, abs: 1, yaw: 180, w: 5.4, h: 5.4, open: 1 },
      { x: -55.2, z: -37, y: 8, abs: 1, yaw: 180, w: 9, h: 13, open: 1 }, { x: -20, z: 26, y: 6, yaw: -95, w: 7, h: 7, ring: 1 }]; w.gates.forEach(g => { g.col = gold; g.lit = 1; gate(w, g); });
    // racing line, kept clear of trees
    const line = [[0, 20], [0, -90], [0, -170], [10, -182], [34, -178], [58, -168], [62, -140], [44, Z], [-44, Z], [-54, -122], [-52, -88], [-55, -37], [-50, 6], [-36, 24], [-20, 26], [-4, 26], [0, 14]], clear = (x, z, r) => { for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1], [c, d] = line[i], u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v))); if (Math.hypot(x - a - u * t, z - b - v * t) < r) return false; } return true; };
    const free = (x, z, r) => clear(x, z, r) && !(Math.abs(x) < 40 + r * .3 && Math.abs(z - Z) < 40 + r * .3) && !(Math.abs(x) < 13 + r * .4 && z > -92 && z < 4) && !(x < -40 && x > -82 && z > -64 && z < -12) && !(Math.abs(Math.abs(x) - 23) < 8 && Math.abs(z + 80) < 8);

    // trees
    const L = new R.Leaves(w, lite), greens = ['#4f8f34', '#6ba83c', '#3c7a30', '#93b944', '#559a5a', '#7fae38'], spots = [];
    for (let i = 0; i < 9000 && spots.length < (lite ? 74 : 135); i++) { const x = rr(-125, 125), z = rr(-225, 62); if (!free(x, z, 8.5) || spots.some(s => Math.hypot(s[0] - x, s[1] - z) < 9)) continue; spots.push([x, z]); }
    spots.forEach(([x, z], n) => {
      const h = rr(26, 50), r = rr(1.1, 2.3), y = G(x, z), g = new T.CylinderGeometry(r * .24, r, h, 11, 6), p = g.attributes.position, bend = rr(-2, 2); for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h + .5, a = Math.atan2(p.getZ(i), p.getX(i)); const f = 1 + .12 * Math.sin(a * 5) * (1 - t) + .9 * Math.pow(1 - t, 7); p.setXYZ(i, p.getX(i) * f + bend * t * t, p.getY(i), p.getZ(i) * f); } g.computeVertexNormals(); g.translate(x, y + h / 2 - .5, z); k.geo('bark', g, pick(['#7a6248', '#6c5a44', '#85694a'])); k.col.push({ t: 1, x: x + bend * .1, y: y + h * .25, z, w: r, h: h * .25, r: h * .3 }, { t: 1, x: x + bend * .55, y: y + h * .72, z, w: r * .75, h: h * .25, r: h * .3 });
      const near = Math.hypot(x, z + 60) < 95; for (let q = 0; q < (near ? 5 : 3); q++) { const a = q * 1.26 + n, s = r * rr(2, 3); k.beam('bark', [x, y + r * 1.8, z], [x + Math.cos(a) * s, y - .6, z + Math.sin(a) * s], r * .42, '#6c5a44', false); }
      const nb = near ? 6 : 4; for (let q = 0; q < nb; q++) {
        const a = q * 6.283 / nb + n * .7, l = rr(5, 10), Y = y + h * rr(.66, 1), X = x + bend + Math.cos(a) * l, ZZ = z + Math.sin(a) * l; k.beam('bark', [x + bend * .7, Y - 5, z], [X, Y, ZZ], .38, '#6c5a44', false);
        const cnt = Math.round((near ? 30 : 17) * (lite ? .55 : 1)); for (let j = 0; j < cnt; j++) { const s = rr(1.8, 3.4) * (lite ? 1.3 : 1) * (near ? 1 : 1.35), u = rr(0, 6.283), v = rr(.5, 5.2); let lx = X + Math.cos(u) * v, lz = ZZ + Math.sin(u) * v; if (!clear(lx, lz, 5) && Y < 30) continue; L.add(lx, Y + rr(-2.4, 2.6), lz, s * 2.2, s, s * 1.5, u + rr(-.6, .6), rr(-.5, .7), rr(-.5, .5), pick(greens)); }
        if (near && q % 2 && clear(X, ZZ, 4)) { const d = rr(8, 20), n = Math.floor(d / 2.2); k.beam('bark', [X, Y, ZZ], [X + rr(-.6, .6), Y - d, ZZ], .09, '#5a6a34', false); for (let j = 0; j < n; j++) L.add(X, Y - j * 2.2, ZZ, .9, .7, .9, rr(0, 6), .5, 0, pick(greens)); }
      }
    });
    // undergrowth: ferns, broad leaves, vines on the stone
    const fern = (x, z, s, c) => { const y = G(x, z) - .05, n = lite ? 5 : 7, a0 = rr(0, 6); for (let q = 0; q < n; q++) L.add(x, y, z, s * rr(.8, 1.3), s, s * rr(.9, 1.4), a0 + q * 6.283 / n, rr(-.75, .1), 0, c, true); };
    const nf = lite ? 1300 : 3600; for (let i = 0, c = 0; i < 30000 && c < nf; i++) { const e = rnd() < .5 ? -1 : 1, side = rnd() < .3, x = side ? e * rr(3.9, 9) : rr(-92, 92), z = side ? rr(-88, 10) : rr(-200, 48); if (!side && !free(x, z, 2.6) || Math.abs(x) < 3.8 && z < 24 && z > -92 || G(x, z) < -1.1) continue; fern(x, z, side ? rr(.45, 1.15) : rr(.9, 2.7), pick(greens)); c++; }
    for (let i = 1; i < 7; i += 2) for (let j = 0; j < (lite ? 12 : 26); j++) { const x = rr(-11, 11), z = -10 - i * 11 + (j % 2 ? 1.75 : -1.75), l = rr(1.5, Math.abs(x) < 5 ? 4 : 8); k.beam('bark', [x, 15, z], [x, 15 - l, z], .06, '#5a6a34', false); for (let q = 0; q < l * 1.6; q++) L.add(x, 15 - q * .62, z, .7, .5, .7, rr(0, 6), .4, 0, pick(greens)); }
    for (let i = 0; i < (lite ? 160 : 420); i++) { const t = Math.floor(rr(1, 9)), a = 74 - t * 7.4, f = pick([0, 1, 2]), s = rr(-.5, .5) * a, d = a / 2 + rr(.4, 3), x = f ? (f === 1 ? d : -d) : s, z = f ? Z + s : Z + d; if (Math.abs(x) < 9 && !f) continue; const y = t * 6 + .6, c = pick(greens), n = 4; for (let q = 0; q < n; q++) L.add(x, y, z, rr(.8, 1.7), rr(.8, 1.4), rr(.8, 1.8), q * 1.57 + i, rr(-.6, .3), 0, c); }
    L.done();
    for (let i = 0; i < 60; i++) { const x = rr(-70, 70), z = rr(-195, 40); if (free(x, z, 3.5)) block(x, z, rr(.7, 2.4)); }

    // light, dust and fireflies
    const ns = lite ? 5 : 11; for (let i = 0; i < ns; i++) { const z = -8 - i * (lite ? 17 : 8), x = (i * 37 % 19) - 9; R.shaft(w, [x - 17, 27, z + 10], [x + 2, 0, z], 1.1, 3, '#ffeaa8', .085); }
    const nd = lite ? 180 : 420, dp = new Float32Array(nd * 3); for (let i = 0; i < nd; i++) { dp[i * 3] = rr(-60, 60); dp[i * 3 + 1] = rr(.8, 16); dp[i * 3 + 2] = rr(-110, 34); } const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dp, 3)); const dm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { tm: R.time }, vertexShader: 'uniform float tm;varying float a;void main(){vec3 p=position;float h=fract(p.x*7.31+p.z*3.17)*6.28;p+=vec3(sin(tm*.5+h),sin(tm*.7+h*2.)*.7,cos(tm*.4+h*3.))*1.3;vec4 q=modelViewMatrix*vec4(p,1.);a=(.35+.65*pow(.5+.5*sin(tm*1.8+h*5.),3.))*smoothstep(60.,20.,-q.z);gl_PointSize=min(14.,70./max(1.,-q.z));gl_Position=projectionMatrix*q;}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.86,.42,a*smoothstep(.5,.0,d));}' }); const dust = new T.Points(dg, dm); dust.frustumCulled = false; w.scene.add(dust);
    k.box('st', 0, .1, 16, 4, .3, 4, 0, S3); k.box('gold', 0, .22, 16, 2.4, .12, 2.4, 0, '#fff', false); k.box('st', 0, .26, 16, 1.9, .12, 1.9, 0, S2, false); w.startY = .32;

    w.update = (t, p) => { R.time.value = t % 1000; for (const f of flames) { if (!f[1]) { f[0].position.y = f[4] + Math.sin(t * .6 + f[3]) * .7; continue; } const n = .85 + .13 * Math.sin(t * 11 + f[3]) + .1 * Math.sin(t * 23.7 + f[3] * 3); f[0].scale.set(f[2] * 2.2 * n, f[2] * 2.8 * (2 - n), 1); f[1].scale.set(f[2] * .9, f[2] * 1.5 * n, 1); }
      const far = lite ? 62 : 105; for (const I of w.tiles) if (I.userData.low) I.visible = I.userData.s.center.distanceTo(p) - I.userData.s.radius < far; };
  },
};
