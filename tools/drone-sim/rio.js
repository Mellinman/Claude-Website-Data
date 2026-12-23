// Christ the Redeemer above Rio. The mountains, bay and coastline are real terrain; the statue is modelled by hand, and the city and summit works are invented.
WORLD.MAPS.rio = (() => ({
  name: 'Christ the Redeemer', kind: 'race', text: 'Off the top of Corcovado, down the cliff, round the ridge and back under the outstretched arms. Rio, the bay and Sugarloaf are real terrain (AWS terrain tiles). The summit is sharpened by hand; the city blocks are invented.',
  start: [-100, -40, -90], laps: true, gates: [],
  pre: () => WK.load(['grass', 'forest', 'dirt', 'cliff', 'block', 'sand', 'rubble'], 'sky_rio', ['rio_near', 'rio_far']),
  build(w, lite) {
    const T = THREE, K = WK, { rn, rr, fbm, sstep } = K, PI = Math.PI;
    const near = K.sample(K.heights('rio_near'), 513, 2400), far = K.sample(K.heights('rio_far'), 257, 16000);
    const SX = -122, SZ = -40, PY = 694;
    const raw = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 1190 ? near(x, z) : far(x, z);
    const at = (x, z) => {
      let h = raw(x, z); if (h < 2.6) return h - 8;
      h += (fbm(x * .025, z * .025, 3) - .45) * 4 * sstep(10, 60, h);
      const dx = x - SX, dz = z - SZ, d = Math.hypot(dx * (dx < 0 ? .7 : 1), dz);
      if (d < 130) h = Math.max(h, PY - 3 - Math.max(0, d - 21) * (2.5 + 1.2 * fbm(x * .1, z * .1, 2)));
      return h;
    };
    w.ground = { s: 2400, cx: 0, cz: 0, at };
    const sun = K.begin(w, lite, { sky: 'sky_rio', src: .5986, az: -.55, el: 36, sunColor: '#ffe2b4', sun: 4.6, haze: '#bfd0dc', fog: .00012, exposure: 1, hemi: 1.15, hs: '#cfe0ff', hg: '#7c7458', shadow: [320, 320, -60, 620, -20] });
    // ---- a lofted shape: rings of [y, halfX, halfZ, centreX, pleat] ----
    const tri = (m, P) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); K.add(m, g); };
    function loft(m, rings, map, seg = 72, lobes = 22) {
      const pos = [], idx = [];
      for (const [t, a, b, c = 0, pl = 0] of rings) for (let i = 0; i <= seg; i++) { const q = i / seg * PI * 2, k = 1 + pl * (Math.sin(q * lobes + Math.sin(q * 5) * 1.6) * .6 + Math.sin(q * 9 + t * .3) * .4); pos.push(...map(t, c + Math.cos(q) * a * k, Math.sin(q) * b * k)); }
      for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) { const p = j * (seg + 1) + i, r = p + seg + 1; idx.push(p, r, p + 1, p + 1, r, r + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); K.add(m, g);
    }
    // ---- the statue, facing east (+x), 30 m on an 8 m pedestal ----
    const BY = PY + 8, up = (y, x, z) => [SX + x, BY + y, SZ + z];
    loft('soap', [[0, 2.5, 3.5, 0, .09], [.4, 2.35, 3.3, 0, .1], [4, 2.1, 3, 0, .1], [9, 1.95, 2.75, 0, .09], [13, 2, 2.8, 0, .075], [16.5, 2.15, 3, 0, .06], [19.5, 2.3, 3.3, 0, .045], [22, 2.35, 3.9, -.1, .02], [23.6, 2.1, 3.7, -.15], [24.6, 1.6, 2.6, -.2], [25.3, 1, 1.15, -.1], [26.3, .9, .9, .05], [26.6, 0, 0, .05]], up, 96);
    loft('soap', [[25.7, .2, .2, .35], [26, .9, .8, .35], [26.6, 1.25, 1.12, .3], [27.6, 1.42, 1.35, .15], [28.6, 1.45, 1.42, 0], [29.3, 1.25, 1.25, -.1], [29.8, .8, .8, -.15], [30, 0, 0, -.15]], up, 40);
    loft('soap', [[24.3, .1, .3, -.9], [25.2, .9, 1.55, -.7, .05], [26.8, .95, 1.6, -.75, .05], [28.4, .9, 1.55, -.6, .04], [29.4, .6, 1, -.5], [29.9, 0, 0, -.4]], up, 48, 14);
    tri('soap', [...up(27.9, 1.35, -.18), ...up(27.9, 1.35, .18), ...up(26.9, 1.85, 0), ...up(26.9, 1.85, 0), ...up(26.9, 1.3, -.28), ...up(27.9, 1.35, -.18), ...up(26.9, 1.85, 0), ...up(27.9, 1.35, .18), ...up(26.9, 1.3, .28)]);
    for (const z of [-.42, .42]) { K.box('shade', K.frame(SX, BY, SZ + z, 0), 1.36, 1.47, 28.25, 28.42, -.24, .24, false); K.box('soap', K.frame(SX, BY, SZ + z, 0), 1.3, 1.56, 28.46, 28.6, -.34, .34, false); }
    K.box('shade', K.frame(SX, BY, SZ, 0), 1.36, 1.5, 27.25, 27.34, -.34, .34, false);
    for (const s of [-1, 1]) {
      // arm: rings run outwards along z; the sleeve hangs below it
      const arm = (l, x, y) => [SX + x - .1, BY + y, SZ + s * l];
      const R = [[2.6, 1.6, 2.9, 20.9], [4.5, 1.35, 2.45, 21.1], [7, 1.1, 1.95, 21.55], [9.5, .95, 1.55, 21.95], [11.4, .85, 1.25, 22.25], [11.7, .45, .5, 22.7], [12.6, .38, .42, 22.75]];
      loft('soap', R.map(([l, rx, ry, y]) => [l, rx, ry, 0, .05]), (l, x, v) => { const r = R.find(q => q[0] === l) || R[0]; return arm(l, x, r[3] + v * (v < 0 ? 1.15 : .62)); }, 48, 9);
      loft('soap', [[12.4, .3, .5], [13.1, .28, .62], [13.5, .18, .62]], (l, x, v) => arm(l, x, 22.75 + v), 20, 1);
      for (let f = 0; f < 4; f++) K.box('soap', K.frame(SX - .1, BY + 22.3 + f * .24, SZ + s * 13.75, 0), -.13, .13, 0, .19, -.35, .35, false);
      K.box('soap', K.frame(SX - .1, BY + 23.35, SZ + s * 13.15, 0), -.13, .13, 0, .2, -.4, .4, false);
      for (const [l, rx, ry, y] of [[4, 1.4, 1.9, 21], [6.5, 1.15, 1.5, 21.4], [9, 1, 1.2, 21.8], [11.5, .8, .9, 22.4], [13, .4, .55, 22.7]]) K.solid(K.frame(SX, BY, SZ + s * l, 0), -rx, rx, y - ry, y + ry * .6, -1.3, 1.3);
    }
    K.cylCol(SX, BY, SZ, 3, 25); K.ball(SX, BY + 27.9, SZ, 1.8);
    // pedestal
    loft('plinth', [[0, 5.6, 5.6], [.7, 5.6, 5.6], [.7, 5, 5], [6.8, 4.2, 4.2], [6.8, 4.6, 4.6], [7.5, 4.6, 4.6], [7.5, 3.6, 4.2], [8, 3.6, 4.2], [8, 0, 0]], (y, x, z) => [SX + x, PY + y, SZ + z], 8, 1);
    K.cylCol(SX, PY, SZ, 4.8, 8);
    // ---- the summit terrace ----
    K.cube('deck', SX - 17, SX + 27, PY - 6, PY, SZ - 17, SZ + 17);
    const rail = (x0, x1, z0, z1) => { K.cube('plinth', x0, x1, PY + 1, PY + 1.25, z0, z1); const lx = x1 - x0 > z1 - z0, n = Math.floor((lx ? x1 - x0 : z1 - z0) / 1.1); for (let i = 0; i <= n; i++) { const x = lx ? x0 + i * (x1 - x0) / n : (x0 + x1) / 2, z = lx ? (z0 + z1) / 2 : z0 + i * (z1 - z0) / n; K.cube('plinth', x - .12, x + .12, PY, PY + 1, z - .12, z + .12, false); } };
    rail(SX - 17, SX + 27, SZ - 17, SZ - 16.6); rail(SX - 17, SX + 27, SZ + 16.6, SZ + 17); rail(SX + 26.6, SX + 27, SZ - 17, SZ + 17);
    for (let s = 1; s <= 14; s++) K.cube('deck', SX - 17 - s * 1.1, SX - 17 - (s - 1) * 1.1, PY - 9, PY - s * .55, SZ - 6, SZ + 6);
    K.cube('deck', SX - 52, SX - 32.4, PY - 15, PY - 7.7, SZ - 11, SZ + 11);
    for (const [x, z] of [[-48, -7], [-48, 7], [-38, -7], [-38, 7]]) K.cyl('plinth', SX + x, PY - 7.7, SZ + z, .18, .14, 3.4, 8);
    K.cube('roofred', SX - 49.5, SX - 36.5, PY - 4.3, PY - 3.9, SZ - 8.5, SZ + 8.5);
    for (let i = 0; i < 420; i++) { const a = rr(0, 6.28), r = rr(20, 52), x = SX + Math.cos(a) * r * (Math.cos(a) < 0 ? 1.25 : 1), z = SZ + Math.sin(a) * r, y = at(x, z); if (Math.abs(z - SZ) < 13 && x < SX - 16) continue; if (Math.abs(x - SX - 5) < 27 && Math.abs(z - SZ) < 22 && y > PY - 9) continue; K.rock('rock', x, y - 1, z, rr(2, 6), rr(.8, 1.7), false); }
    // piers and arched niches round the summit walls
    for (const [z, yaw] of [[SZ + 17, 0], [SZ - 17, PI]]) { const F = K.frame(SX + 5, PY - 6, z, yaw); for (let u = -20; u <= 20; u += 5) K.box('plinth', F, u - .6, u + .6, -1, 6.1, 0, .5, false); K.wall('deck', F, -22, 22, -.5, 6, .25, .25, [-17.5, -12.5, -7.5, -2.5, 2.5, 7.5, 12.5, 17.5].map(u => ({ u, v: 1, w: 2.4, sp: 2.2, ap: 3.4 })), { nocol: true }); }
    const soap = K.stone({ scan: 'sand', tint: '#d9d8ce', scale: .45, luma: .9, gain: 1.6, flat: .55, rough: .75, vary: .12, bump: .5, side: T.DoubleSide });
    const mats = {
      soap, shade: K.plain('#77766f'), plinth: K.stone({ scan: 'block', tint: '#8f8d86', scale: .25, luma: .8, gain: 1.6, side: T.DoubleSide }), deck: K.stone({ scan: 'block', tint: '#c9c2b2', scale: .3, luma: .6, gain: 1.6 }),
      rock: K.stone({ scan: 'cliff', tint: '#a8a49a', scale: .07, luma: .8, gain: 1.9, vary: .35 }), roofred: K.plain('#8c4a34'), water: K.plain('#2f5a6c', { roughness: .16 }),
    };
    mats.water.userData.flat = true;
    const tm = K.terrainMat({ a: 'forest', b: 'cliff', c: 'rubble', tintA: '#46682f', tintA2: '#72883c', lumaA: .7, gainA: 2, tintB: '#a29e94', gainB: 1.8, lumaB: .92, tintC: '#9ba1a8', gainC: 1.6, lumaC: .95, sa: .09, sb: .018, sc: .06, steep: [.4, .57] });
    const paint = (x, z) => { const h = raw(x, z); return h < 2.6 ? 0 : h < 7 ? 1 : (1 - sstep(25, 75, h)) * (.55 + .5 * sstep(.3, .6, fbm(x * .01, z * .01, 2))); };
    w.scene.add(K.sheet(tm, at, 2400, lite ? 260 : 480, sun, { paint }));
    w.scene.add(K.sheet(tm, (x, z) => at(x, z) - (raw(x, z) < 2.6 ? 0 : 1), 16000, lite ? 260 : 440, sun, { hole: 1195, paint }));
    K.add('water', new T.PlaneGeometry(90000, 90000).rotateX(-PI / 2).translate(0, 2.2, 0));
    // ---- the city: instanced blocks on the low ground ----
    const win = K.canvas(64, 128, g => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 128); g.fillStyle = '#56616c'; for (let y = 6; y < 122; y += 11) for (let x = 4; x < 60; x += 10) g.fillRect(x, y, 6, 6); });
    win.anisotropy = 8;
    const unit = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), wm = new T.MeshLambertMaterial({ map: win }), rm = new T.MeshLambertMaterial({ color: K.hex('#d8cfc4') }); wm.onBeforeCompile = rm.onBeforeCompile = K.fix;
    const tiles = new Map(), cols = ['#efe9dc', '#e6d5bd', '#d8dde0', '#f3f0ea', '#cdb49c', '#dcc7a6', '#c7cbc6', '#e9e4d8'];
    for (let i = 0, n = 0; i < 320000 && n < (lite ? 11000 : 44000); i++) {
      const x = rr(-7600, 7600), z = rr(-7600, 7600), h = raw(x, z); if (h < 3.5 || h > 55 || fbm(x * .0022, z * .0022, 3) < .24) continue;
      const tall = rn() < .12, k = Math.floor(x / 1600) + ',' + Math.floor(z / 1600); (tiles.get(k) || tiles.set(k, []).get(k)).push([Math.round(x / 34) * 34 + rr(-7, 7), h - 1, Math.round(z / 34) * 34 + rr(-7, 7), rr(13, 27), tall ? rr(35, 70) : rr(8, 28), rr(13, 24), cols[rn() * cols.length | 0]]); n++;
    }
    const o = new T.Object3D(), c = new T.Color();
    for (const L of tiles.values()) {
      const g = unit.clone(); const I = new T.InstancedMesh(g, [wm, wm, rm, rm, wm, wm], L.length); let cx = 0, cz = 0; for (const b of L) { cx += b[0] / L.length; cz += b[2] / L.length; }
      g.boundingSphere = new T.Sphere(new T.Vector3(cx, 30, cz), 1300);
      L.forEach(([x, y, z, a, h, b, col], i) => { o.position.set(x, y, z); o.scale.set(a, h, b); o.updateMatrix(); I.setMatrixAt(i, o.matrix); I.setColorAt(i, K.hex(col)); });
      w.scene.add(I);
    }
    // ---- Tijuca forest ----
    const dark = [], light = [], far3 = [], N = lite ? 18000 : 62000;
    for (let i = 0; i < N * 3 && dark.length + light.length < N; i++) {
      const x = rr(-1100, 1100), z = rr(-1100, 1100); if (raw(x, z) < 20) continue;
      if (Math.hypot(x - SX, z - SZ) < 33 || (Math.abs(z - SZ) < 14 && x < SX && x > SX - 58)) continue;
      const y = at(x, z), steep = Math.hypot(at(x + 4, z) - y, at(x, z + 4) - y) / 4; if (steep > 1.45 && rn() < .93) continue;
      const h = rr(6, 12) * (steep > .9 ? .6 : 1) * (Math.hypot(x - SX, z - SZ) < 80 ? .55 : 1), it = [x, y + h * .34, z, h * rr(.9, 1.25), h * .85, rr(.7, 1.15)];
      (fbm(x * .014 + 3, z * .014, 3) > .5 ? light : dark).push(it); if (Math.hypot(x - SX, z - SZ) < 500 && i % 3 === 0) K.ball(x, y + h * .45, z, h * .25);
    }
    for (let i = 0; i < 90000 && far3.length < (lite ? 7000 : 26000); i++) { const x = rr(-5200, 5200), z = rr(-5200, 5200); if (Math.max(Math.abs(x), Math.abs(z)) < 1100 || raw(x, z) < 65) continue; const h = rr(11, 19); far3.push([x, at(x, z) + h * .2, z, h * 1.35, h * .8, rr(.7, 1.12)]); }
    K.plants(w.scene, dark, K.leafTex('#23461f', '#3a6128'), '#cfe0c0', { cast: !lite });
    K.plants(w.scene, light, K.leafTex('#4a7528', '#6e9138'), '#e0eac4', { cast: !lite });
    K.plants(w.scene, far3, K.leafTex('#264a24', '#4a6c2e'), '#c6d6bc', { tile: 800 });
    // ---- the racing line ----
    const G = [], line = [];
    const gate = (x, z, y, to, o = { ring: 1 }, s = 6) => { const l = Math.hypot(...to); G.push({ x, z, y, abs: 1, to: [to[0] / l, to[1] / l], w: s, h: s, ...o }); line.push([x, y, z]); };
    const via = (x, z, y) => line.push([x, y, z]), over = (x, z, h) => Math.max(at(x, z), 0) + h;
    line.push([-100, PY + 3, -40]);
    gate(-72, -40, PY + 7, [1, 0]);
    via(-30, -10, PY - 10);
    gate(5, 55, 560, [.5, .85], { ring: 1 }, 9);
    gate(130, 170, over(130, 170, 45), [1, .2], { ring: 1 }, 10);
    via(260, 150, over(260, 150, 50));
    gate(330, 20, over(330, 20, 45), [0, -1], { ring: 1 }, 10);
    via(320, -130, over(320, -130, 55));
    gate(170, -270, over(170, -270, 35), [-1, -.4], { ring: 1 }, 9);
    via(10, -280, over(10, -280, 35));
    gate(-130, -240, over(-130, -240, 30), [-1, .25], { ring: 1 }, 8);
    via(-260, -190, over(-260, -190, 35));
    gate(-300, -90, over(-300, -90, 30), [.2, 1], { ring: 1 }, 8);
    via(-260, -52, PY + 2);
    gate(-170, SZ - 10, PY + 14, [1, 0], { open: 1 }, 7);
    via(SX, SZ - 10, PY + 14);
    via(-80, SZ - 12, PY + 18);
    gate(-55, SZ, PY + 30, [0, 1]);
    via(-70, SZ + 22, PY + 42);
    gate(SX, SZ, BY + 37, [-1, -.15], { ring: 1 }, 7);
    via(-170, SZ - 20, PY + 40); via(-185, SZ + 8, PY + 24); via(-160, SZ + 10, PY + 16);
    gate(SX, SZ + 10, PY + 14, [1, 0], { open: 1 }, 7);
    via(-70, SZ + 16, PY + 10); via(-50, SZ + 50, PY - 4);
    gate(-110, 60, 665, [-1, .1], { ring: 1 }, 8);
    via(-190, 35, 672);
    gate(-215, -40, PY + 2, [.3, -1], { ring: 1 }, 7);
    via(-185, -85, PY + 6); via(-130, -68, PY + 9); via(-108, -46, PY + 4);
    line.push(...line.slice(0, 4));
    this.gates = G; w.line = line; w.startY = PY;
    w.eye = [20, 735, -90];
    K.finish(w, mats, this, { birdsAt: [-60, 700, 40] });
  },
}))();
