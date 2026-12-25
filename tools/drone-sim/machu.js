// Machu Picchu on a misty morning. Mountains are real terrain; the citadel's layout, buildings and terraces are a reconstruction.
WORLD.MAPS.machu = (() => ({
  name: 'Machu Picchu', kind: 'race', text: 'The lost city on real Andean terrain: terraces, the plaza, a shot through the Temple of the Three Windows, up Huayna Picchu and down over the river. Buildings and terraces are placed by eye, not surveyed. Terrain: AWS terrain tiles.',
  start: [-6, 287, 0], laps: true, gates: [],
  pre: l => WK.load(['grass', 'forest', 'dirt', 'cliff+', 'rubble+', 'block+', 'thatch'], 'sky_machu', ['machu_near', 'machu_far'], l),
  build(w, lite) {
    const T = THREE, K = WK, X = LUX, { rn, rr, fbm, sstep } = K, PI = Math.PI, base = 1750;
    const near = K.sample(K.heights('machu_near', base), 513, 2400), far = K.sample(K.heights('machu_far', base), 257, 12000);
    const at = (x, z) => { const e = Math.max(Math.abs(x), Math.abs(z)); const town = x > -200 && x < 210 && z > -340 && z < 345; return (e < 1190 ? near(x, z) : far(x, z)) + (town ? 0 : (fbm(x * .03, z * .03, 3) - .45) * 3); };
    w.ground = { s: 2400, cx: 0, cz: 0, at };
    const sun = K.begin(w, lite, { sky: 'sky_machu', src: .5977, az: .45, el: 34, sunColor: '#ffe6c0', sun: 4.4, haze: '#bcc6cc', fog: .00036, exposure: 1.06, hemi: 1, air: .002, base: 520, fall: .006, low: .0006, glow: .3, rays: [.62, .56, .46], grade: [1.02, .42], hs: '#d0ddf0', hg: '#6e6a50', shadow: [330, 450, -40, 660, -20] });
    const quad = (m, a, b, c, d) => { if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0) [b, d] = [d, b]; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); K.add(m, g); };
    const blades = [], sow = (x0, x1, z0, z1, y, d = 1) => { const n = Math.abs(x1 - x0) * Math.abs(z1 - z0) * d * (lite ? .35 : 1); for (let i = 0; i < n; i++) blades.push([x0 + (x1 - x0) * rn(), y, z0 + (z1 - z0) * rn(), rr(.16, .42), rn() < .7 ? '#50681f' : '#74752f']); };
    const keep = [];   // places leaves and boulders stay out of: [x0, x1, z0, z1]
    // ---- terraces: a stone wall along each contour with a grass ledge behind it ----
    const flank = (sign, x0, z0, z1, L0, L1, step, reach) => {
      const DZ = 7, levels = [];
      for (let L = L0; L <= L1 + step; L += step) {
        const xs = []; for (let z = z0; z <= z1; z += DZ) { let x = x0, hit = null; if (at(x, z) >= L) for (let d = 0; d < reach; d += 2) { x = x0 + sign * d; if (at(x, z) < L) { hit = x; break; } } xs.push(hit); }
        for (let k = 0; k < 1; k++) for (let i = 1; i < xs.length - 1; i++) if (xs[i] !== null && xs[i - 1] !== null && xs[i + 1] !== null) xs[i] = (xs[i - 1] + 2 * xs[i] + xs[i + 1]) / 4;
        levels.push(xs);
      }
      for (let l = 0; l < levels.length - 1; l++) {
        const L = L0 + l * step, top = L + step + .7, o = levels[l], n = levels[l + 1];
        for (let i = 0; i < o.length - 1; i++) {
          if (o[i] === null || o[i + 1] === null) continue;
          const z = z0 + i * DZ, a = o[i], b = o[i + 1], ia = n[i] ?? a - sign * 6, ib = n[i + 1] ?? b - sign * 6;
          quad('wall', [a, L - 1.2, z], [b, L - 1.2, z + DZ], [b, top + .25, z + DZ], [a, top + .25, z]);
          quad('cap', [a, top + .25, z], [b, top + .25, z + DZ], [b - sign * .5, top + .25, z + DZ], [a - sign * .5, top + .25, z]);
          quad('lawn', [a - sign * .4, top, z], [b - sign * .4, top, z + DZ], [ib, top, z + DZ], [ia, top, z]); if (Math.abs(a - ia) > .8) sow(Math.min(a, b) - (sign > 0 ? .6 : -.6), sign > 0 ? Math.max(ia, ib) : Math.min(ia, ib), z, z + DZ, top, .8);
          const xo = (a + b) / 2, xi = (ia + ib) / 2; 
          K.solid(K.frame((xo + xi) / 2, 0, z + DZ / 2, 0), -Math.abs(xo - xi) / 2, Math.abs(xo - xi) / 2, L - 1, top, -DZ / 2, DZ / 2);
        }
        for (const i of [0, o.length - 1]) if (o[i] !== null) { const z = z0 + i * DZ, a = o[i], ia = n[i] ?? a - sign * 6; quad('wall', [a, L - 1.2, z], [ia, L - 1.2, z], [ia, top, z], [a, top, z]); }
      }
    };
    flank(1, -30, -105, 318, 628, 734, 4.5, 240);
    flank(-1, -70, -266, 60, 646, 686, 4.5, 130);
    // ---- stone houses ----
    const gable = (F, u, wdt, h0, rise, th) => { const s = new T.Shape(); s.moveTo(-wdt / 2, h0); s.lineTo(wdt / 2, h0); s.lineTo(0, h0 + rise); s.lineTo(-wdt / 2, h0); const g = new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }); g.rotateY(PI / 2); g.translate(u - th / 2, 0, 0); K.add('wall', g, F.M); K.solid(F, u - th / 2, u + th / 2, h0, h0 + rise * .55, -wdt * .3, wdt * .3); };
    function house(x, z, yaw, wd, dp, roof) {
      const F0 = K.frame(x, 0, z, yaw), hs = [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => { const p = F0.p(i * wd / 2, 0, j * dp / 2); return at(p[0], p[2]); }));
      const py = Math.round(Math.max(...hs)) + .3, F = K.frame(x, py, z, yaw), low = Math.min(...hs) - py - 1.5;
      K.box('wall', F, -wd / 2 - 1, wd / 2 + 1, low, -.02, -dp / 2 - 1, dp / 2 + 1);
      K.box('lawn', F, -wd / 2 - .9, wd / 2 + .9, -.02, .04, -dp / 2 - .9, dp / 2 + .9, false);
      const H = 2.9, door = { u: 0, v: 0, w: 1.5, sp: 2.1, ap: 2.1 }, niche = u => ({ u, v: 1.2, w: .8, sp: 1, ap: 1 });
      K.wall('wall', F, -wd / 2, wd / 2, 0, H, dp / 2, .7, [niche(-wd * .3), door, niche(wd * .3)]);
      K.wall('wall', F, -wd / 2, wd / 2, 0, H, -dp / 2 + .7, .7, [niche(-wd * .28), niche(wd * .28)]);
      for (const s of [-1, 1]) { K.box('wall', F, s * wd / 2 - (s > 0 ? .7 : 0), s * wd / 2 + (s < 0 ? .7 : 0), 0, H, -dp / 2 + .7, dp / 2 - .7); gable(F, s * (wd / 2 - .35), dp, H, dp * .48, .7); }
      if (roof) { const e = wd / 2 + .4, hd = dp / 2 + .7, y0 = H - .15, yr = H + dp * .5 + .25; for (const s of [-1, 1]) { const p = (u, v, d) => F.p(u, v, d); quad('thatch', p(-e, y0, s * hd), p(e, y0, s * hd), p(e, yr, 0), p(-e, yr, 0)); } K.solid(F, -e, e, H, H + dp * .3, -dp * .35, dp * .35); }
      keep.push([x - wd / 2 - 4, x + wd / 2 + 4, z - wd / 2 - 4, z + wd / 2 + 4]);
    }
    // the town: rows of houses either side of the plaza
    for (const [cx, z0, z1] of [[-97, -262, 26], [-113, -196, -10], [-22, -282, 20], [-7, -262, 0], [8, -230, -90], [-83, 4, 44], [-66, 8, 40], [-30, -288, -252]]) for (let z = z0; z <= z1; z += rr(12, 15)) {
      if (Math.abs(z + 150) < 16 && cx === -97) continue; if (Math.abs(z + 215) < 20 && cx < -90) continue; if (Math.abs(z + 40) < 14 && cx === -97) continue;
      house(cx + rr(-2, 2), z, PI / 2 + rr(-.05, .05), rr(8, 11), rr(6, 7), rn() < .12);
    }
    for (const [x, z] of [[-48, -270], [-70, -262], [-52, -48], [-30, 36], [-92, 40]]) house(x, z, rr(-.06, .06), rr(10, 13), 6.5, rn() < .25);
    for (const [x, z0, z1] of [[-87, -255, -165], [-87, -125, -60], [-27.5, -275, -175], [-27.5, -140, 15], [-105, -185, -60], [1, -200, -100]]) for (let z = z0; z < z1; z += 6) { const y = Math.max(at(x, z), at(x, z + 6)); K.cube('wall', x - .45, x + .45, y - 3, y + 1.7, z, z + 5.2 + (rn() < .8 ? .8 : 0)); }
    // ---- the plaza ----
    const PY = 697;
    K.cube('wall', -76, -34, 668, PY - .05, -244, -66); K.cube('lawn', -75.5, -34.5, PY - .05, PY + .05, -243.5, -66.5, false); sow(-75, -35, -243, -67, PY + .05, 2.2); keep.push([-80, -30, -250, -60]);
    for (let s = 0; s < 6; s++) K.cube('cap', -34 + s * .7, -33.3 + s * .7, PY - 1.4 - s * .5, PY - .5 * s, -210, -100);
    // ---- Temple of the Three Windows ----
    { const F = K.frame(-80, PY, -150, PI / 2); K.box('wall', F, -10, 10, -30, -.02, -5, 2); const win = u => ({ u, v: 1.1, w: 3, sp: 3, ap: 3 });
      K.wall('wall', F, -9, 9, 0, 5.6, .7, 1.4, [win(-4.8), win(0), win(4.8)]); K.box('cap', F, -9.3, 9.3, 5.6, 6.1, -.9, .9);
      for (const u of [-9, 9]) K.box('wall', F, u - .7, u + .7, 0, 4.4, -5, -.7); keep.push([-90, -70, -164, -136]); }
    // ---- Temple of the Sun: a curved wall on a great rock ----
    { const x = -97, z = -42, y = Math.max(at(x, z), at(x - 8, z)) + 2; for (let i = 0; i < 16; i++) K.rock('boulder', x + rr(-4, 4), y - rr(2, 6), z + rr(-4, 4), rr(3, 5), .8);
      for (let i = 0; i <= 17; i++) { const a = PI * .35 + i / 17 * PI * 1.3, F = K.frame(x + Math.cos(a) * 7, y, z + Math.sin(a) * 7, -a + PI / 2); if (i !== 9) K.box('cap', F, -.87, .87, -1, 5 + (i % 5 === 0 ? .4 : 0), -.55, .55); }
      keep.push([x - 12, x + 12, z - 12, z + 12]); }
    // ---- Intihuatana: the stepped knoll and its stone ----
    const IY = (() => { const x = -100, z = -215; let y = at(x, z) - 4; for (const r of [17, 14, 11, 8.5, 6]) { K.cube('wall', x - r, x + r, y - 8, y + 3.4, z - r, z + r); K.cube('lawn', x - r + .5, x + r - .5, y + 3.4, y + 3.5, z - r + .5, z + r - .5, false); y += 3.4; }
      K.cube('boulder', x - 1.6, x + 1.6, y, y + .9, z - 1.6, z + 1.6); K.cube('boulder', x - .45, x + .5, y + .9, y + 3, z - .4, z + .45); keep.push([x - 20, x + 20, z - 20, z + 20]); return y; })();
    // ---- Sacred Rock and the main gate ----
    { const x = -46, z = -306, y = at(x, z); for (let i = -3; i <= 3; i++) K.rock('boulder', x + i * 2.4, y + 1.5, z + rr(-.5, .5), 3.8 - Math.abs(i) * .5, 1.1); }
    const gy = at(-55, 56) + .3;
    { const F = K.frame(-55, gy, 56, 0); K.box('wall', F, -16, 16, -18, -.02, -1.6, 1.6); K.wall('wall', F, -16, 16, 0, 7, 1, 2, [{ u: 0, v: 0, w: 4.4, sp: 4.6, ap: 4.6 }]); K.box('cap', F, -3.4, 3.4, 4.6, 5.6, -1.3, 1.3); keep.push([-72, -38, 46, 66]); }
    // ---- the guardhouse above the city, and a few walls on top of Huayna Picchu ----
    house(-26, 262, .15, 11, 7.5, true);
    for (const [dx, dz, l, a] of [[-14, 8, 16, .5], [12, 14, 14, -.6], [-6, -16, 12, 1.4], [16, -8, 10, .2]]) { const x = 10 + dx, z = -975 + dz, y = at(x, z); K.box('wall', K.frame(x, y, z, a), -l / 2, l / 2, -5, 1.6, -.5, .5); }
    // loose stones
    for (let i = 0; i < 500; i++) { const x = rr(-190, 90), z = rr(-330, 330); K.rock('boulder', x, at(x, z), z, rr(.25, .9), .6, false); }
    // llamas on the plaza
    for (const [x, z, a] of [[-48, -228, .4], [-44, -224, 2], [-46, -108, -1], [-66, -96, 1.2], [-44, -186, 3]]) { const F = K.frame(x, PY, z, a); K.box('llama', F, -.55, .55, .75, 1.35, -.25, .25); for (const u of [-.4, .4]) for (const d of [-.16, .16]) K.box('llama', F, u - .07, u + .07, 0, .8, d - .07, d + .07, false); K.box('llama', F, .4, .62, 1.2, 2.05, -.11, .11, false); K.box('llama', F, .42, .9, 1.9, 2.18, -.12, .12, false); for (const d of [-.08, .08]) K.box('llama', F, .45, .52, 2.15, 2.4, d - .03, d + .03, false); }
    // the river far below
    for (const [x0, x1, z0, z1] of [[-1180, -420, -1180, 1180], [300, 1180, -1180, 60]]) {
      const P = []; for (let z = z0; z <= z1; z += 30) { let bx = x0, by = 1e9; for (let x = x0; x <= x1; x += 8) { const h = near(x, z); if (h < by) { by = h; bx = x; } } P.push([bx, by, z]); }
      for (let k = 0; k < 6; k++) for (let i = 1; i < P.length - 1; i++) { P[i][0] = (P[i - 1][0] + 2 * P[i][0] + P[i + 1][0]) / 4; P[i][1] = (P[i - 1][1] + 2 * P[i][1] + P[i + 1][1]) / 4; }
      for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; quad('water', [a[0] - 13, a[1] + 3.5, a[2]], [b[0] - 13, b[1] + 3.5, b[2]], [b[0] + 13, b[1] + 3.5, b[2]], [a[0] + 13, a[1] + 3.5, a[2]]); }
    }
    const mats = {
      wall: K.stone({ scan: 'rubble', tint: '#a8a496', scale: .3, luma: .65, gain: 1.8, vary: .45, bump: 1.2, deep: .09, stain: .9, moss: [.12, '#5b6830'], side: T.DoubleSide }), cap: K.stone({ scan: 'block', tint: '#b5b0a2', scale: .5, luma: .7, gain: 1.45, vary: .35, deep: .05, moss: [.2, '#66703a'], side: T.DoubleSide }),
      lawn: K.stone({ scan: 'grass', tint: '#7d9440', scale: .16, luma: .6, gain: 4, vary: .5, bump: .8, deep: 0, stain: 0, side: T.DoubleSide }), boulder: K.stone({ scan: 'cliff', tint: '#b9b5a8', scale: .18, luma: .7, gain: 1.7, moss: [.3, '#5a6834'] }),
      thatch: K.stone({ scan: 'thatch', tint: '#b89a68', scale: .3, luma: .6, gain: 1.9, vary: .4, deep: .05, side: T.DoubleSide }), llama: K.plain('#d9cbb0'), water: X.water({ deep: '#4c6257', foam: .06, wave: .2, scale: .06 }),
    };
    mats.lawn.userData.flat = true;
    const tm = K.terrainMat({ a: 'forest', b: 'cliff', c: 'dirt', canopy: '#3f5a28', tintA: '#5f7c36', tintA2: '#7d8a42', lumaA: .75, gainA: 4.6, tintB: '#a2a89e', gainB: 2.5, lumaB: .95, tintC: '#b8ab8a', gainC: 1.1, sa: .09, sb: .03, steep: [.42, .6] });
    const paint = (x, z) => .5 * sstep(.6, .75, fbm(x * .05, z * .05)) * (x > -130 && x < 50 && z > -320 && z < 80 ? 1 : 0);
    const land = K.sheet(tm, at, 2400, lite ? 260 : 480, sun, { paint }); w.scene.add(land);
    w.scene.add(K.sheet(tm, (x, z) => at(x, z) - 1, 12000, lite ? 180 : 300, sun, { hole: 1195 }));
    // cloud forest
    const clear = (x, z) => (x > -135 && x < 45 && z > -325 && z < 75) || (x > -75 && x < 175 && z > -115 && z < 325) || (x > -190 && x <= -75 && z > -270 && z < 65) || keep.some(k => x > k[0] && x < k[1] && z > k[2] && z < k[3]);
    const dark = [], light = [], far3 = [], N = lite ? 18000 : 72000;
    for (let i = 0; i < N * 3 && dark.length + light.length < N; i++) {
      const x = rr(-1100, 1100), z = rr(-1150, 1150); if (clear(x, z)) continue;
      const y = at(x, z), steep = Math.hypot(at(x + 4, z) - y, at(x, z + 4) - y) / 4; if (steep > 1.35 && rn() < .85) continue;
      const h = rr(4.5, 9.5) * (steep > .9 ? .65 : 1), it = [x, y, z, h * 1.1, fbm(x * .014 + 3, z * .014, 3) > .5 ? rn() < .6 ? '#516a28' : '#6a7632' : rn() < .6 ? '#34501f' : '#435e26', rr(1, 1.4)]; dark.push(it); if (Math.hypot(x + 20, z + 300) < 800 && i % 4 === 0) K.ball(x, y + h * .5, z, h * .25);
    }
    for (let i = 0; i < (lite ? 5000 : 16000); i++) { const x = rr(-2800, 2800), z = rr(-2800, 2800); if (Math.max(Math.abs(x), Math.abs(z)) < 1100) continue; const h = rr(10, 17); far3.push([x, at(x, z), z, h, rn() < .5 ? '#36502a' : '#4c6230', 1.5]); }
    X.forest(w, dark, 'broad', { tile: 120 }); X.forest(w, far3, 'broad', { tile: 700, cast: false });
    const scrub = []; for (let i = 0; i < (lite ? 2200 : 11000); i++) { const x = rr(-220, 190), z = rr(-345, 340), e = keep.some(k => x > k[0] && x < k[1] && z > k[2] && z < k[3]); if (e || x > -112 && x < 20 && z > -290 && z < 50 && rn() < .85) continue; const cl = fbm(x * .035, z * .035, 3); if (cl < .47 && rn() < .93) continue; scrub.push([x, at(x, z), z, rr(.6, 2) + (cl > .56 ? rr(0, 2.2) : 0), rn() < .5 ? '#4a6224' : '#647030', rr(1, 1.5)]); }
    X.forest(w, scrub, 'bush', { tile: 60 }); X.tufts(w, blades, 60);
    // banks of cloud lying in the valleys
    const puff = K.canvas(256, 128, g => { for (let i = 0; i < 150; i++) { const q = rn() * 7, d = Math.sqrt(rn()), x = 128 + Math.cos(q) * d * 100 + rr(-8, 8), y = 68 + Math.sin(q) * d * 34 + rr(-6, 6), r = rr(8, 30), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.06)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } });
    const clouds = [];
    for (let i = 0; i < 400 && clouds.length < (lite ? 40 : 110); i++) { const x = rr(-1700, 1700), z = rr(-1700, 1700), g = at(x, z); if (g > 340) continue; const s = new T.Sprite(new T.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: rr(.18, .34), fog: false, color: K.hex('#e6ebf0') })); const sc = rr(260, 520); s.scale.set(sc, sc * .38, 1); s.position.set(x, g + rr(50, 160), z); w.scene.add(s); clouds.push([s, x, rr(.6, 1.8)]); }
    // gates and the racing line
    const G = [], line = [], yv = (x, z, h, abs) => abs ? h : at(x, z) + h;
    const gate = (x, z, y, to, o = { ring: 1 }, s = 6) => { const l = Math.hypot(...to); G.push({ x, z, y, abs: 1, to: [to[0] / l, to[1] / l], w: s, h: s, ...o }); line.push([x, y, z]); };
    const via = (x, z, y) => line.push([x, y, z]);
    line.push([-6, at(-6, 287) + 3, 287]);
    gate(-6, 232, yv(-6, 232, 9), [0, -1]);
    gate(14, 140, yv(14, 140, 13), [-.1, -1]);
    via(-20, 100, 712);
    gate(-55, 56, gy + 2.2, [0, -1], { open: 1 }, 4);
    via(-62, 24, gy + 7); via(-85, -12, 712);
    gate(-97, -42, Math.max(at(-97, -42), at(-105, -42)) + 14, [-.3, -1]);
    via(-135, -70, 690);
    gate(-150, -115, yv(-150, -115, 14), [.1, -1]);
    via(-125, -146, PY + 6); via(-94, -150, PY + 2.6);
    gate(-80, -150, PY + 2.6, [1, 0], { open: 1 }, 3);
    via(-66, -150, PY + 3); via(-56, -185, PY + 6); via(-78, -205, Math.max(PY + 9, IY));
    gate(-100, -215, IY + 8, [-.4, -1]);
    via(-95, -262, IY - 2);
    gate(-46, -306, yv(-46, -306, 16), [.5, -1]);
    via(-10, -400, 680);
    gate(-20, -530, yv(-20, -530, 18), [-.2, -1], { ring: 1 }, 8);
    via(-55, -680, yv(-55, -680, 30));
    gate(-70, -820, yv(-70, -820, 25), [.2, -1], { ring: 1 }, 8);
    via(-55, -925, yv(-55, -925, 30));
    gate(10, -975, at(10, -975) + 14, [1, .3], { ring: 1 }, 8);
    via(90, -940, at(10, -975) - 20);
    gate(170, -850, yv(170, -850, 30), [.6, 1], { ring: 1 }, 8);
    via(300, -700, yv(300, -700, 45));
    gate(370, -530, yv(370, -530, 40), [0, 1], { ring: 1 }, 10);
    via(350, -330, yv(350, -330, 60));
    gate(270, -130, yv(270, -130, 35), [-.6, 1], { ring: 1 }, 8);
    gate(150, 30, yv(150, 30, 16), [-.6, 1]);
    via(100, 120, yv(100, 120, 14));
    gate(60, 225, yv(60, 225, 13), [-.3, 1]);
    via(35, 300, yv(35, 300, 14)); via(5, 325, yv(5, 325, 12)); via(-6, 300, yv(-6, 300, 5));
    line.push(...line.slice(0, 3));
    this.gates = G; w.line = line; w.startY = at(-6, 287);
    w.eye = [45, at(45, 300) + 40, 310];
    const allow = (x, z) => .95 - paint(x, z);
    K.finish(w, mats, this, { birdsAt: [-60, 760, -150], tick: s => { for (const [c, x, v] of clouds) c.position.x = x + Math.sin(s * .02 * v + x) * 40; } , bake: { box: [-152, 64, 612, 748, -336, 84], cell: 3, ground: '#6d7c44', wall: '#a9a492', bounce: 1.3 }, meadow: [land, [-520, 520, -1120, 460], allow, [
      { q: 0, n: 44000, r: 44, h: [.25, .8], w: 1.6, tint: ['#4a6a24', '#7a823a'] }, { q: 1, n: 2200, r: 62, h: [.35, 1.1], w: 1.5, tint: ['#3e5820', '#5c6c2a'], patch: 1 }, { q: 3, n: 1800, r: 55, h: [.3, .9], w: 2, tint: ['#3a5420', '#53662a'], patch: 1 }, { q: 2, n: 700, r: 45, h: [.3, .6], w: 1.3, tint: ['#7a7a44', '#8a7050'], own: .9, patch: 1 }]] });
  },
}))();
