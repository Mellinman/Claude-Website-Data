// Chichen Itza, morning. El Castillo and the buildings round it, laid out by eye from published sizes; not surveyed. Carvings are simplified.
WORLD.MAPS.chichen = (() => ({
  name: 'Chichén Itzá', kind: 'race', text: 'Through the temple on top of El Castillo, down into the Sacred Cenote, both hoops of the Great Ball Court, the observatory and the Thousand Columns. Sizes follow published figures; the layout is by eye and the carvings are simplified.',
  start: [0, 92, 0], laps: true, gates: [],
  pre: l => WK.load(['grass', 'forest', 'block+', 'trav', 'rubble+', 'rock', 'cliff+', 'sand'], 'sky_maya', [], l),
  build(w, lite) {
    const T = THREE, K = WK, X = LUX, { rn, rr, fbm, sstep } = K, PI = Math.PI;
    const CX = 10, CZ = -330, CR = 31;
    const at = (x, z) => { const d = Math.hypot(x - CX, z - CZ); if (d < CR - 1) return -26; return Math.max(Math.abs(x), Math.abs(z)) > 260 && d > 60 ? (fbm(x * .006, z * .006, 3) - .47) * 5 * sstep(260, 400, Math.max(Math.abs(x), Math.abs(z))) : 0; };
    w.ground = { s: 1800, cx: 0, cz: 0, at };
    const sun = K.begin(w, lite, { sky: 'sky_maya', src: .5938, az: .75, el: 37, sunColor: '#ffe4b8', sun: 4.6, haze: '#c2ccd2', fog: .0007, exposure: 1.0, hemi: .8, air: .0014, base: 0, fall: .02, glow: .25, rays: [.6, .5, .36], skySat: .68, grade: [1, .42], hs: '#cfe0ff', hg: '#7c7458', shadow: [330, 390, 0, 0, -20] });
    const quad = (m, a, b, c, d) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); K.add(m, g); };
    const cube = (m, x0, x1, y0, y1, z0, z1, hard) => K.cube(m, x0, x1, y0, y1, z0, z1, hard);
    // a stepped tier with sloping faces, a cornice and raised panels
    function tier(cx, cz, hx, hz, y0, y1, batter = .9) {
      const lo = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]], hi = lo.map(([x, z]) => [x - Math.sign(x) * batter, z - Math.sign(z) * batter]);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad('lime', [cx + lo[i][0], y0, cz + lo[i][1]], [cx + hi[i][0], y1, cz + hi[i][1]], [cx + hi[j][0], y1, cz + hi[j][1]], [cx + lo[j][0], y0, cz + lo[j][1]]); }
      quad('paving', [cx + hi[0][0], y1, cz + hi[0][1]], [cx + hi[3][0], y1, cz + hi[3][1]], [cx + hi[2][0], y1, cz + hi[2][1]], [cx + hi[1][0], y1, cz + hi[1][1]]);
      for (let i = 0; i < 4; i++) { const a = i * PI / 2, F = K.frame(cx, 0, cz, a), half = i % 2 ? hz : hx, out = i % 2 ? hx : hz; K.box('dark', F, -half + batter - .05, half - batter + .05, y1 - .45, y1 - .1, out - batter - .2, out - batter + .22, false); for (let u = -half + 2.2; u < half - 2; u += 3.1) K.box('lime', F, u - .85, u + .85, y0 + .35, y1 - .75, out - batter - .3, out - batter * .5 + .12, false); }
      cube('lime', cx - hx + batter, cx + hx - batter, y0, y1 - .02, cz - hz + batter, cz + hz - batter, false);
      K.solid(K.frame(cx, 0, cz, 0), -hx + batter * .5, hx - batter * .5, y0, y1, -hz + batter * .5, hz - batter * .5);
    }
    // a flight of steps with flat balustrades. F's +d points out from the building
    function stair(F, width, steps, y0, y1, dTop, dBot) {
      const rise = (y1 - y0) / steps, run = (dBot - dTop) / steps, hw = width / 2;
      for (let i = 0; i < steps; i++) { const y = y0 + (i + 1) * rise, d = dBot - i * run; K.box('riser', F, -hw, hw, y - rise - .1, y - .06, d - run - .2, d - .09, false); K.box('lime', F, -hw, hw, y - .09, y, d - run - .1, d, false); }
      for (const s of [-1, 1]) { const a = s * hw, b = s * (hw + 1.2), P = (u, y, d) => F.p(u, y, d); quad('lime', P(a, y0 + .7, dBot), P(b, y0 + .7, dBot), P(b, y1 + .7, dTop), P(a, y1 + .7, dTop)); for (const u of [a, b]) quad('lime', P(u, y0, dBot), P(u, y0 + .7, dBot), P(u, y1 + .7, dTop), P(u, y0, dTop)); quad('lime', P(a, y0, dBot), P(b, y0, dBot), P(b, y0 + .7, dBot), P(a, y0 + .7, dBot)); }
      for (let i = 0; i < 16; i++) K.solid(F, -hw - 1.2, hw + 1.2, y0, y0 + (i + 1) * (y1 - y0) / 16, dBot - (i + 1) * (dBot - dTop) / 16, dBot - i * (dBot - dTop) / 16);
    }
    // a feathered serpent's head
    const serpent = (F, u, y, d) => { K.box('lime', F, u - .75, u + .75, y, y + .55, d - .2, d + 2.1, false); K.box('lime', F, u - .8, u + .8, y + .95, y + 1.55, d - .2, d + 1.9, false); K.box('lime', F, u - .65, u + .65, y + .5, y + 1, d - .2, d + .7, false); for (const s of [-.55, .55]) { K.box('dark', F, u + s - .16, u + s + .16, y + 1.5, y + 1.8, d + .8, d + 1.2, false); for (let k = 0; k < 3; k++) K.box('paving', F, u + s - .08, u + s + .08, y + .72, y + .95, d + 1.1 + k * .28, d + 1.24 + k * .28, false); } K.box('red', F, u - .3, u + .3, y + .52, y + .62, d + 1, d + 2.5, false); K.solid(F, u - .8, u + .8, y, y + 1.6, d - .2, d + 2.1); };
    // a flat-roofed temple: walls with doorways, mouldings and roof combs
    function temple(cx, cz, y, hx, hz, h, doors) {
      for (let i = 0; i < 4; i++) { const a = i * PI / 2, F = K.frame(cx, y, cz, a), half = i % 2 ? hz : hx, out = i % 2 ? hx : hz; K.wall('lime', F, -half, half, 0, h, out, 1.1, doors[i] || []); K.box('dark', F, -half - .15, half + .15, h * .72, h * .72 + .3, out, out + .2, false); K.box('lime', F, -half - .35, half + .35, h - .2, h + .3, out - .5, out + .35, false); for (let u = -half + .9; u < half - .5; u += 1.6) K.box('lime', F, u - .4, u + .4, h + .9, h + 1.7 + (Math.abs(u) < 2 ? .4 : 0), out - .5, out - .1, false); }
      cube('lime', cx - hx, cx + hx, y + h, y + h + .9, cz - hz, cz + hz);
    }
    const door = (u, wd, ap) => ({ u, v: 0, w: wd, sp: ap, ap });
    // ---- El Castillo: nine terraces, four stairs of 91 steps, temple on top. Faces: 0 south, 1 east, 2 north, 3 west ----
    for (let i = 0; i < 9; i++) { const half = 27.7 - i * 1.95; tier(0, 0, half, half, i * 24 / 9, (i + 1) * 24 / 9, .9); }
    for (let i = 0; i < 4; i++) stair(K.frame(0, 0, 0, i * PI / 2), 8.6, 91, 0, 24, 11.4, 31.5);
    { const F = K.frame(0, 0, 0, PI); for (const u of [-4.9, 4.9]) serpent(F, u, 0, 31.4); }
    temple(0, 0, 24, 7, 7, 6, [[door(0, 4.6, 4.4)], [door(0, 3, 3.8)], [door(0, 5.4, 4.4)], [door(0, 3, 3.8)]]);
    // ---- the Platform of Venus and the white road to the cenote ----
    tier(5, -95, 8, 8, 0, 3, .7); for (let i = 0; i < 4; i++) stair(K.frame(5, 0, -95, i * PI / 2), 4, 9, 0, 3, 7.3, 10.5);
    // ---- the Great Ball Court ----
    const BX = -140, BZ = -130;
    for (const s of [-1, 1]) {
      const x = BX + s * 18;
      cube('lime', Math.min(x, x + s * 9), Math.max(x, x + s * 9), 0, 8.5, BZ - 48, BZ + 48);
      for (let z = BZ - 46; z <= BZ + 46; z += 6) cube('dark', x - .18, x + .18, 6.9, 7.3, z - 3, z + 2.6, false);
      cube('lime', x - s * 1.4 - 1.4, x - s * 1.4 + 1.4, 0, 1.3, BZ - 48, BZ + 48);
      // the stone hoop, standing out from the wall
      const g = new T.TorusGeometry(2.3, .48, 10, 28); g.translate(x - s * 2.75, 6.2, BZ); K.add('lime', g);
      for (let k = 0; k < 20; k++) { const a = k / 20 * PI * 2; K.ball(x - s * 2.75 + Math.cos(a) * 2.3, 6.2 + Math.sin(a) * 2.3, BZ, .42); }
    }
    temple(BX + 24, BZ + 42, 8.5, 4, 5, 4.5, [null, null, null, [door(0, 2.4, 3.2)]]);
    for (const e of [-1, 1]) { const z = BZ + e * 72; tier(BX, z, 14, 5, 0, 1.6, .4); temple(BX, z, 1.6, 7, 3, 4, [e < 0 ? [door(-3.4, 2.4, 3), door(0, 2.4, 3), door(3.4, 2.4, 3)] : null, null, e > 0 ? [door(-3.4, 2.4, 3), door(0, 2.4, 3), door(3.4, 2.4, 3)] : null]); }
    // ---- the Temple of the Warriors, facing west, and the Thousand Columns ----
    const WX = 175, WZ = -40;
    for (let i = 0; i < 4; i++) { const h = 20 - i * 2.2; tier(WX, WZ, h, h, i * 2.8, (i + 1) * 2.8, .8); }
    stair(K.frame(WX, 0, WZ, -PI / 2), 11, 34, 0, 11.2, 13, 26);
    temple(WX + 2, WZ, 11.2, 8, 9, 5.2, [[door(0, 3, 3.8)], null, [door(0, 3, 3.8)], [door(-3.6, 2.8, 4), door(0, 2.8, 4), door(3.6, 2.8, 4)]]);
    for (const s of [-1, 1]) { const F = K.frame(WX - 9.6, 11.2, WZ + s * 6.4, -PI / 2); serpent(F, 0, 0, 0); K.box('lime', F, -.45, .45, 1.5, 4.2, -.4, .3, false); }
    { const F = K.frame(WX - 10.4, 11.2, WZ, -PI / 2); K.box('paving', F, -1.1, 1.1, 0, .7, -.45, .45, false); K.box('paving', F, -1, -.4, .7, 1.45, -.3, .3, false); K.box('paving', F, -.4, .35, .7, 1.05, -.35, .35, false); K.box('paving', F, .35, 1, .7, 1.25, -.3, .3, false); }
    const column = (x, z, h) => { cube('paving', x - .55, x + .55, 0, .3, z - .55, z + .55, false); cube('lime', x - .42, x + .42, .3, h, z - .42, z + .42); if (rn() < .7) cube('lime', x - .6, x + .6, h, h + .35, z - .6, z + .6); };
    for (let x = 135; x <= 215; x += 5) for (let z = -14; z <= 66; z += (x < 150 || x > 200 ? 5 : 20)) column(x, z, rn() < .12 ? rr(1, 2.5) : 3.9);
    for (let z = -60; z <= -14; z += 5) for (const x of [138, 143, 148]) column(x, z, 3.9);
    // ---- El Caracol, the observatory ----
    const OX = -55, OZ = 250;
    tier(OX, OZ, 26, 21, 0, 4, 1.1); stair(K.frame(OX, 0, OZ, -PI / 2), 9, 14, 0, 4, 24.5, 30);
    tier(OX, OZ, 15, 14, 4, 7, .8);
    const arc = (r, y0, y1, th, gaps, m = 'lime') => { const n = 40; for (let i = 0; i < n; i++) { const a = (i + .5) / n * PI * 2; if (gaps.some(([g, wd]) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < wd / r / 2)) continue; const F = K.frame(OX + Math.cos(a) * r, 0, OZ + Math.sin(a) * r, PI / 2 - a); K.box(m, F, -PI * r / n - .06, PI * r / n + .06, y0, y1, -th / 2, th / 2); } };
    arc(9.5, 7, 12.4, 1, [[0, 2.6], [PI, 2.6], [PI / 2, 2.6], [-PI / 2, 2.6]]); arc(10.1, 12.4, 13.2, 1.4, [], 'dark');
    cube('paving', OX - 8, OX + 8, 12.5, 13, OZ - 8, OZ + 8);
    arc(6.6, 13, 18.6, .9, [[0, 6], [PI, 6]]); arc(7.1, 18.6, 19.5, 1.3, [], 'dark');
    { const g = new T.SphereGeometry(6.8, 30, 12, -.5, PI * 1.35, 0, PI / 2); g.scale(1, .62, 1); g.translate(OX, 19.5, OZ); K.add('lime', g); for (let k = 0; k < 14; k++) { const a = k / 14 * 6.28; K.ball(OX + Math.cos(a) * 4, 21.5, OZ + Math.sin(a) * 4, 1.6); } }
    // ---- the Sacred Cenote: limestone walls down to green water ----
    for (let ring = 0; ring < 13; ring++) for (let k = 0; k < 54; k++) { const a = (k + (ring % 2) * .5) / 54 * PI * 2, r = CR + rr(-.4, 1.1) + (ring > 9 ? -.6 : 0), y = -24 + ring * 1.95; K.rock('cliff', CX + Math.cos(a) * (r + 1.3), y + rr(-.4, .4), CZ + Math.sin(a) * (r + 1.3), rr(2, 2.9), .55, false); }
    for (let k = 0; k < 90; k++) { const a = k / 90 * PI * 2; K.solid(K.frame(CX + Math.cos(a) * (CR + 1), 0, CZ + Math.sin(a) * (CR + 1), PI / 2 - a), -1.2, 1.2, -26, -.2, -1.2, 1.4); }
    { const g = new T.CircleGeometry(CR + 1, 48); g.rotateX(-PI / 2); g.translate(CX, -19, CZ); K.add('water', g); }
    cube('lime', CX + 22, CX + 31, 0, 3.2, CZ + 27, CZ + 33);
    // fallen and stacked stones about the site
    for (let i = 0; i < 700; i++) { const x = rr(-190, 230), z = rr(-230, 300); if (Math.abs(x) < 34 && Math.abs(z) < 34) continue; if (x > 130 && x < 220 && z > -65 && z < 70) continue; const r = rr(.2, .75); if (i % 5) K.rock('paving', x, r * .3, z, r, .7, false, 0); else cube('lime', x - r, x + r, 0, r, z - r * .7, z + r * .7, false); }
    const mats = {
      lime: K.stone({ scan: 'block', tint: '#d2c6aa', scale: .3, luma: .6, gain: 1.65, vary: .5, bump: 1.1, deep: .08, stain: 1, moss: [.02, '#77774a'], side: T.DoubleSide }), paving: K.stone({ scan: 'rubble', tint: '#bfb396', scale: .3, luma: .6, gain: 1.9, vary: .4, deep: .05, stain: .8, moss: [.1, '#7a7a48'], side: T.DoubleSide }),
      riser: K.stone({ scan: 'block', tint: '#a3967c', scale: .4, luma: .7, gain: 1.2, vary: .5, deep: 0, side: T.DoubleSide }), dark: K.stone({ scan: 'trav', tint: '#a0947c', scale: .5, luma: .55, gain: 1.3, vary: .4, stain: .9 }), cliff: K.stone({ scan: 'cliff', tint: '#c2b69a', scale: .1, luma: .5, gain: 1.7, vary: .5, stain: 1, moss: [.35, '#4d6428'] }),
      red: K.plain('#8a3524'), water: X.water({ deep: '#24502f', wave: .05, scale: .09, calm: .01 }),
    };
    const tm = K.terrainMat({ a: 'grass', b: 'rock', c: 'sand', canopy: '#33481f', tintA: '#6a943a', tintA2: '#8aa04a', lumaA: .88, gainA: 8, tintB: '#b4aa90', gainB: 1.6, lumaB: .5, tintC: '#e6dcc2', gainC: 1.5, lumaC: .6, sa: .14, sb: .05, sc: .12, steep: [.45, .65] });
    const seg = (x, z, x0, z0, x1, z1) => { const dx = x1 - x0, dz = z1 - z0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - x0 - dx * t, z - z0 - dz * t); };
    const paint = (x, z) => { const road = Math.min(seg(x, z, 2, -36, 5, -82), seg(x, z, 5, -108, CX, CZ + CR + 2)), path = Math.min(seg(x, z, 0, 36, -55, 220), seg(x, z, -30, -10, -130, -55), seg(x, z, 34, 4, 130, -30), seg(x, z, -140, -40, -140, -215)); return Math.max(1 - sstep(3.5, 5, road), .75 * (1 - sstep(1.5, 5, path)), .35 * sstep(.66, .8, fbm(x * .03, z * .03))); };
    const land = K.sheet(tm, at, 900, lite ? 300 : 600, sun, { paint }); w.scene.add(land);
    w.scene.add(K.sheet(tm, (x, z) => at(x, z) - .4, 14000, lite ? 120 : 200, sun, { hole: 448 }));
    // ---- jungle all round ----
    const clear = (x, z) => (Math.abs(x - 15) < 235 && z > -240 && z < 320 && ((x - 15) / 235) ** 4 + ((z - 35) / 290) ** 4 < 1) || (x > -14 && x < 26 && z > -300 && z < -220) || Math.hypot(x - CX, z - CZ) < CR + 4 || (Math.hypot(x - OX, z - OZ) < 48);
    const a = [], b = [], far3 = [], N = lite ? 18000 : 62000;
    for (let i = 0; i < N * 2.5 && a.length + b.length < N; i++) {
      const x = rr(-850, 850), z = rr(-900, 850); if (clear(x, z)) continue;
      const y = at(x, z), edge = Math.hypot(x - CX, z - CZ) < CR + 14, h = edge ? rr(4, 8) : rr(7, 13), it = [x, y, z, h * 1.15, fbm(x * .02 + 3, z * .02, 3) > .5 ? rn() < .7 ? '#5d6c2a' : '#74742f' : rn() < .7 ? '#3f5722' : '#4d6428', rr(.95, 1.35)]; a.push(it); if (Math.abs(x) < 300 && z > -420 && z < 340 && i % 3 === 0) K.ball(x, y + h * .6, z, h * .26);
    }
    for (let i = 0; i < (lite ? 6000 : 22000); i++) { const x = rr(-3200, 3200), z = rr(-3200, 3200); if (Math.max(Math.abs(x), Math.abs(z)) < 850) continue; const h = rr(11, 18); far3.push([x, -2, z, h, rn() < .5 ? '#40562a' : '#53652f', 1.5]); }
    for (let i = 0; i < 40; i++) { const x = rr(-170, 210), z = rr(-200, 270); if (Math.abs(x) < 70 && Math.abs(z) < 130) continue; if (x > -190 && x < -90 && z > -215 && z < -45) continue; if (x > 120 && z > -70 && z < 80) continue; if (Math.hypot(x - OX, z - OZ) < 45) continue; const h = rr(5, 9); b.push([x, 0, z, h * 1.2, rn() < .5 ? '#56682a' : '#48602a', rr(.95, 1.2)]); K.cylCol(x, 0, z, .25, h * .55); }
    X.forest(w, a, 'broad', { tile: 110 }); X.forest(w, b, 'broad', { tile: 60 }); X.forest(w, far3, 'broad', { tile: 800, cast: false });
    // low scrub along the forest edge and round the ruins
    const scrub = []; for (let i = 0; i < (lite ? 900 : 3600); i++) { const x = rr(-260, 290), z = rr(-300, 370), q = Math.pow(((x - 15) / 235) ** 4 + ((z - 35) / 290) ** 4, .25); if (q < .9 && rn() < .93 || q > 1.12 || paint(x, z) > .3 || Math.abs(x) < 34 && Math.abs(z) < 34 || Math.hypot(x - CX, z - CZ) < CR + 3 || x > 126 && x < 222 && z > -70 && z < 72 || Math.hypot(x - OX, z - OZ) < 32 || x > -175 && x < -105 && z > -210 && z < -50) continue; scrub.push([x, at(x, z), z, rr(.8, 2.8), rn() < .5 ? '#4f6426' : '#666e30', rr(1, 1.5)]); }
    X.forest(w, scrub, 'bush', { tile: 60 });
    // ---- gates and the racing line ----
    const G = [], line = [];
    const gate = (x, z, y, to, o = { ring: 1 }, s = 5) => { const l = Math.hypot(...to); G.push({ x, z, y, abs: 1, to: [to[0] / l, to[1] / l], w: s, h: s, ...o }); line.push([x, y, z]); };
    const via = (x, z, y) => line.push([x, y, z]);
    line.push([0, 2.5, 92]);
    gate(0, 52, 9, [0, -1], { ring: 1 }, 6);
    via(0, 30, 24);
    gate(0, 7, 26.2, [0, -1], { open: 1 }, 3.6); gate(0, -7, 26.2, [0, -1], { open: 1 }, 3.6);
    via(0, -20, 26); via(0, -45, 14);
    gate(5, -95, 8, [0, -1]);
    gate(8, -200, 5, [0, -1]);
    via(10, -292, 6); via(10, -308, 1);
    gate(10, -322, -10, [0, -1], { ring: 1 }, 7);
    via(10, -340, -9); via(6, -346, 5); via(-14, -356, 14);
    via(-80, -300, 18);
    gate(-135, -240, 12, [-.4, 1]);
    via(-124, -205, 8);
    gate(BX + 15.25, BZ, 6.2, [0, 1], { open: 1 }, 3.4);
    via(BX + 14, BZ + 24, 6); via(BX, BZ + 40, 6); via(BX - 14, BZ + 25, 6);
    gate(BX - 15.25, BZ, 6.2, [0, -1], { open: 1 }, 3.4);
    via(BX - 15, BZ - 26, 7); via(BX - 20, BZ - 46, 15); via(BX - 48, BZ - 30, 20);
    gate(-185, -10, 14, [.1, 1]);
    via(-160, 110, 10);
    gate(-92, OZ, 15.8, [1, 0]);
    gate(OX - 6.6, OZ, 15.8, [1, 0], { open: 1 }, 4); gate(OX + 6.6, OZ, 15.8, [1, 0], { open: 1 }, 4);
    via(-25, 251, 16); via(20, 240, 12);
    gate(100, 170, 8, [1, -.8]);
    via(152.5, 95, 4);
    gate(152.5, 56, 2.3, [0, -1], { open: 1 }, 3.6); gate(152.5, 6, 2.3, [0, -1], { open: 1 }, 3.6);
    via(152.5, -10, 2.8); via(148, -28, 9); via(140, WZ, 13);
    gate(154, WZ, 14.4, [1, 0]);
    via(WX - 6, WZ, 13.8); via(WX, WZ, 14); via(WX + 2, WZ, 13.6); via(WX + 2, WZ + 16, 13.6);
    gate(140, 30, 12, [-1, .6]);
    via(70, 80, 8); via(14, 118, 4); via(0, 108, 2.6);
    line.push(...line.slice(0, 3));
    this.gates = G; w.line = line; w.startY = 0;
    w.eye = [62, 26, 78];
    const allow = (x, z) => Math.hypot(x - CX, z - CZ) < CR + 1.5 ? 0 : 1 - paint(x, z) * 1.5;
    K.finish(w, mats, this, { birdsAt: [0, 55, 0], bake: { box: [-178, 226, -26, 34, -366, 284], cell: 3, ground: '#7f8c4a', wall: '#cbbd9c', bounce: 1.3 }, meadow: [land, [-440, 440, -440, 440], allow, [
      { q: 0, n: 46000, r: 44, h: [.12, .36], w: 1.7, tint: ['#466626', '#687834'] }, { q: 1, n: 1100, r: 60, h: [.2, .6], w: 1.5, tint: ['#40561c', '#5d6c2a'], patch: 1 }, { q: 3, n: 700, r: 55, h: [.25, .6], w: 2, tint: ['#3e5420', '#566428'], patch: 1 }]] });
  },
}))();
