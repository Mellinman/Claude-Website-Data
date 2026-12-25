// The Great Wall at Mutianyu, late afternoon in autumn. Real terrain; the wall's line follows the real ridge but is not surveyed.
WORLD.MAPS.wall = (() => {
  const ROUTE = [[4.7,984.4],[15.8,989.0],[26.8,993.7],[38.3,997.1],[50.2,998.3],[62.2,998.4],[74.2,998.4],[86.2,998.4],[98.2,998.5],[110.2,999.1],[122.1,1000.5],[134.0,1002.1],[146.0,1002.9],[158.0,1002.8],[169.8,1001.2],[180.9,996.7],[190.6,989.6],[199.3,981.5],[207.5,972.7],[214.7,963.1],[220.9,952.8],[227.3,942.6],[234.7,933.3],[242.9,924.5],[251.3,915.9],[259.5,907.1],[267.1,897.9],[273.0,887.5],[275.5,875.8],[274.1,863.9],[269.6,852.8],[263.9,842.3],[259.1,831.3],[255.1,820.0],[249.2,809.5],[241.7,800.2],[233.5,791.4],[225.1,782.9],[216.6,774.4],[208.4,765.6],[200.9,756.3],[195.0,745.8],[190.9,734.6],[185.8,723.8],[178.7,714.1],[170.6,705.2],[162.2,696.6],[153.8,688.1],[145.3,679.6],[136.8,671.2],[128.3,662.6],[120.1,653.9],[112.5,644.7],[106.6,634.2],[103.7,622.6],[101.9,610.8],[97.9,599.5],[91.3,589.5],[83.3,580.5],[75.0,571.9],[66.6,563.4],[58.4,554.6],[50.9,545.3],[45.2,534.7],[42.6,523.0],[41.2,511.1],[38.8,499.4],[35.7,487.8],[33.6,476.0],[32.9,464.0],[32.8,452.0],[32.8,440.0],[32.6,428.0],[31.5,416.1],[28.2,404.5],[22.8,393.8],[16.5,383.6],[10.5,373.2],[6.4,362.0],[4.9,350.1],[4.7,338.1],[4.7,326.1],[4.7,314.1],[4.7,302.1],[4.7,290.1],[4.7,278.1],[4.7,266.1],[4.6,254.1],[3.6,242.1],[0.2,230.7],[-6.1,220.5],[-13.9,211.4],[-22.1,202.6],[-30.1,193.7],[-37.8,184.5],[-45.4,175.2],[-52.6,165.6],[-59.0,155.5],[-63.5,144.4],[-65.9,132.6],[-68.1,120.8],[-71.1,109.2],[-75.5,98.1],[-81.4,87.6],[-88.4,77.9],[-96.1,68.7],[-104.3,59.9],[-112.7,51.4],[-121.2,42.9],[-129.7,34.4],[-138.1,25.9],[-146.6,17.4],[-154.9,8.8],[-162.7,-0.3],[-169.0,-10.5],[-172.4,-22.0],[-173.3,-33.9],[-173.4,-45.9],[-173.6,-57.9],[-174.4,-69.9],[-177.1,-81.6],[-181.4,-92.8],[-186.1,-103.8],[-189.8,-115.2],[-191.8,-127.0],[-193.0,-139.0],[-195.2,-150.8],[-198.3,-162.4],[-200.6,-174.1],[-201.4,-186.1],[-201.6,-198.1],[-201.8,-210.1],[-203.4,-222.0],[-207.2,-233.3],[-211.7,-244.4],[-214.7,-256.0],[-216.1,-268.0],[-218.3,-279.7],[-222.0,-291.2],[-226.0,-302.5],[-228.7,-314.1],[-229.8,-326.1],[-231.3,-338.0],[-235.0,-349.3],[-240.4,-360.1],[-246.0,-370.7],[-251.1,-381.5],[-255.3,-392.8],[-258.6,-404.3],[-261.3,-416.0],[-263.6,-427.8],[-265.7,-439.6],[-266.8,-451.5],[-267.2,-463.5],[-267.2,-475.5],[-267.2,-487.5],[-267.2,-499.5],[-267.2,-511.5],[-267.2,-523.5],[-267.2,-535.5],[-267.2,-547.5],[-267.2,-559.5],[-267.2,-571.5],[-267.2,-583.5],[-267.2,-595.5]];
  return {
    name: 'Great Wall', kind: 'race', text: 'Mutianyu in autumn, on real mountain terrain. Run the wall and through its watchtowers, then dive off and come home over the forest. The wall follows the real ridge but its line is not surveyed. Terrain: AWS terrain tiles.',
    start: [ROUTE[1][0], ROUTE[1][1], 0], laps: true, gates: [],
    pre: l => WK.load(['forest', 'dirt', 'rock', 'brick+', 'rubble+', 'block', 'roof'], 'sky_wall', ['wall_near', 'wall_far'], l),
    build(w, lite) {
      const T = THREE, K = WK, X = LUX, { rn, rr, fbm, sstep } = K, PI = Math.PI, base = 250;
      const near = K.sample(K.heights('wall_near', base), 513, 2400), far = K.sample(K.heights('wall_far', base), 257, 12000);
      const at = (x, z) => { const e = Math.max(Math.abs(x), Math.abs(z)), a = e < 1190 ? near(x, z) : far(x, z); return a + (fbm(x * .022, z * .022, 3) - .45) * 5; };
      w.ground = { s: 2400, cx: 0, cz: 0, at };
      const sun = K.begin(w, lite, { sky: 'sky_wall', src: .5996, az: 2.75, el: 21, sunColor: '#ffcf94', sun: 4.6, haze: '#cbbfae', fog: .00028, exposure: 1.08, hemi: .85, rooms: true, air: .0016, base: 200, fall: .006, low: .00025, glow: .28, rays: [.75, .54, .32], grade: [1.02, .42], hs: '#c4d0ee', hg: '#7a6248', shadow: [760, 940, 0, 250, 190] });
      // the wall: walkway height smoothed along the route
      const n = ROUTE.length, P = ROUTE, top = P.map(([x, z]) => at(x, z) + 6.5);
      for (let k = 0; k < 6; k++) for (let i = 1; i < n - 1; i++) top[i] = Math.max(at(...P[i]) + 5, (top[i - 1] + 2 * top[i] + top[i + 1]) / 4);
      for (let i = 4; i < n - 3; i += 11) top[i - 1] = top[i + 1] = top[i];   // level through each tower
      const dir = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
      const quad = (m, a, b, c, d) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); K.add(m, g); };
      const side = (i, o, y) => [P[i][0] - dir[i][1] * o, y, P[i][1] + dir[i][0] * o];
      const towers = []; for (let i = 4; i < n - 3; i += 11) towers.push(i);
      for (let i = 0; i < n - 1; i++) {
        const j = i + 1, gi = at(...P[i]) - 4, gj = at(...P[j]) - 4;
        for (const s of [-1, 1]) {
          const a = side(i, s * 3.6, gi), b = side(j, s * 3.6, gj), c = side(j, s * 2.9, top[j]), d = side(i, s * 2.9, top[i]);
          s > 0 ? quad('wall', a, d, c, b) : quad('wall', a, b, c, d);
          // parapet: tall with notches on the outer side, low on the inner
          const h = s < 0 ? 1.15 : .85, p = [side(i, s * 2.9, top[i]), side(j, s * 2.9, top[j]), side(j, s * 2.45, top[j]), side(i, s * 2.45, top[i])], q = p.map(v => [v[0], v[1] + h, v[2]]);
          quad('wall', p[0], p[1], q[1], q[0]); quad('wall', p[3], q[3], q[2], p[2]); quad('cap', q[0], q[1], q[2], q[3]);
          const L = Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]), yaw = Math.atan2(dir[i][0], dir[i][1]);
          for (let e = 0; e < L - .4; e += 2) {
            const f = (e + 1) / L, x = P[i][0] + (P[j][0] - P[i][0]) * f - dir[i][1] * s * 2.67, z = P[i][1] + (P[j][1] - P[i][1]) * f + dir[i][0] * s * 2.67, y = top[i] + (top[j] - top[i]) * f, F = K.frame(x, y, z, yaw);
            if (s < 0) K.box('wall', F, -.24, .24, h - .05, h + .7, -.62, .62, false);
            if (e % 4 === 0) K.solid(F, -.3, .3, -.5, s < 0 ? h + .7 : h, -1, 3, (top[j] - top[i]) / L);
          }
        }
        quad('walk', side(i, -2.95, top[i]), side(j, -2.95, top[j]), side(j, 2.95, top[j]), side(i, 2.95, top[i]));
        const L = Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]), yaw = Math.atan2(dir[i][0], dir[i][1]);
        // the floor you land on follows the slope, turning with the bend and overlapping at the joints
        const y0 = Math.atan2(dir[i][0], dir[i][1]), y1 = Math.atan2(dir[j][0], dir[j][1]), bend = ((y1 - y0 + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;
        for (let k = 0; k < 4; k++) { const f = (k + .5) / 4, x = P[i][0] + (P[j][0] - P[i][0]) * f, z = P[i][1] + (P[j][1] - P[i][1]) * f, y = top[i] + (top[j] - top[i]) * f, e = L / 8 + .08 + Math.abs(bend) * .5; K.solid(K.frame(x, y, z, y0 + bend * f), -3, 3, -10, 0, -e, e, (top[j] - top[i]) / L); }
      }
      // end walls
      for (const i of [0, n - 1]) quad('wall', side(i, -3.6, at(...P[i]) - 4), side(i, 3.6, at(...P[i]) - 4), side(i, 2.9, top[i]), side(i, -2.9, top[i]));
      // watchtowers
      const towerFrame = i => K.frame(P[i][0], top[i], P[i][1], Math.atan2(dir[i][0], dir[i][1]));
      towers.forEach((i, ti) => {
        const F = towerFrame(i), low = Math.min(at(...P[i]) - 5, top[Math.max(0, i - 1)] - 9) - top[i], W = 5.6, D = 5.2;
        K.box('wall', F, -W, W, low, -.08, -D, D);
        K.box('block', F, -W - .25, W + .25, -1.1, -.75, -D - .25, D + .25, false);
        K.box('walk', F, -W, W, -.08, .02, -D, D, false);
        const door = { u: 0, v: 0, w: 4.4, sp: 2.8, ap: 5 }, win = u => ({ u, v: 1.6, w: 1.1, sp: 1.3, ap: 1.9 });
        for (const e of [-1, 1]) K.wall('wall', F, -W, W, 0, 6, e * D + (e > 0 ? 0 : .8), .8, [win(-3.9), door, win(3.9)]);
        for (const e of [-1, 1]) { const [x, y, z] = F.p(e * W, 0, 0), G = K.frame(x, y, z, F.yaw + e * PI / 2); K.wall('wall', G, -D + .8, D - .8, 0, 6, 0, .8, [win(-2.6), win(0), win(2.6)]); }
        K.box('wall', F, -W - .3, W + .3, 6, 6.5, -D - .3, D + .3);
        for (let u = -W; u <= W; u += 1.55) for (const d of [-D - .15, D + .15]) K.box('wall', F, u - .45, u + .45, 6.5, 7.5, d - .2, d + .2, false);
        for (let d = -D + 1.3; d < D - .8; d += 1.55) for (const u of [-W - .15, W + .15]) K.box('wall', F, u - .2, u + .2, 6.5, 7.5, d - .45, d + .45, false);
        if (ti % 4 === 1) { // a guard house with a tiled roof on top
          for (const u of [-2.6, 2.6]) for (const d of [-2.2, 2.2]) K.box('red', F, u - .16, u + .16, 6.5, 8.9, d - .16, d + .16, false);
          K.box('red', F, -2.7, 2.7, 6.5, 8.5, -2.1, -1.9, false);
          const g = new T.LatheGeometry([[5.4, 0], [4.4, .25], [2.8, 1.1], [1.2, 2.2], [0, 2.5]].map(p => new T.Vector2(...p)), 4); g.rotateY(PI / 4); g.scale(1, 1, .85); g.translate(0, 8.9, 0); K.add('roof', g, F.M.clone());
          K.box('roof', F, -1.6, 1.6, 11.2, 11.7, -.18, .18, false); K.solid(F, -3, 3, 6.5, 11, -2.6, 2.6);
        }
      });
      // loose blocks and boulders along the foot
      for (let i = 0; i < 260; i++) { const k = 2 + (rn() * (n - 4) | 0), s = rn() < .5 ? -1 : 1, x = P[k][0] - dir[k][1] * s * rr(4.5, 10) + rr(-5, 5), z = P[k][1] + dir[k][0] * s * rr(4.5, 10) + rr(-5, 5); K.rock('boulder', x, at(x, z), z, rr(.4, 1.8), .7, false); }
      const mats = {
        wall: K.stone({ scan: 'brick', tint: '#cdc4b2', scale: .3, luma: .84, gain: 2.5, vary: .4, bump: 1.1, deep: .05, stain: 1, moss: [.04, '#6b6a3c'], side: T.DoubleSide }), cap: K.stone({ scan: 'block', tint: '#b8ae9a', scale: .4, luma: .55, gain: 1.4, vary: .35, moss: [.12, '#6f6e44'], side: T.DoubleSide }),
        walk: K.stone({ scan: 'rubble', tint: '#bfb5a0', scale: .22, luma: .7, gain: 2.1, vary: .35, deep: .06, moss: [.1, '#6a6a3a'], side: T.DoubleSide }), block: K.stone({ scan: 'block', tint: '#bdb29c', scale: .3, luma: .6, gain: 1.6, stain: .9 }),
        boulder: K.stone({ scan: 'rock', tint: '#c4bcae', scale: .2, luma: .5, gain: 1.7 }), red: K.plain('#7c2b20', { roughness: .8 }), roof: K.stone({ scan: 'roof', tint: '#8d9290', scale: .3, luma: .95, gain: 1.4, side: T.DoubleSide }),
      };
      // how far from the wall's centre line
      const cells = new Map(); P.forEach(([x, z]) => { const k = (x / 60 | 0) + ',' + (z / 60 | 0); (cells.get(k) || cells.set(k, []).get(k)).push([x, z]); });
      const off = (x, z) => { let d = 1e9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of cells.get(((x / 60 | 0) + i) + ',' + ((z / 60 | 0) + j)) || []) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return d; };
      const tm = K.terrainMat({ a: 'forest', b: 'rock', c: 'dirt', canopy: '#54592a', tintA: '#80803c', tintA2: '#a5884c', lumaA: .7, gainA: 4.2, tintB: '#b7ae9e', gainB: 1.6, lumaB: .5, tintC: '#b9b08c', gainC: 1.1, sa: .09, sb: .035, steep: [.5, .66] });
      const paint = (x, z) => .55 * (1 - sstep(4, 12, off(x, z)));
      const land = K.sheet(tm, at, 2400, lite ? 260 : 480, sun, { paint }); w.scene.add(land);
      w.scene.add(K.sheet(tm, (x, z) => at(x, z) - 1, 12000, lite ? 180 : 300, sun, { hole: 1195 }));
      // the return leg, below and beside the wall
      const back = [[-300, -520], [-370, -360], [-330, -180], [-250, -40], [-190, 130], [-120, 330], [-90, 520], [-40, 700], [-60, 850], [-30, 940]];
      // forest
      const near3 = [], far3 = [], conif = [], N = lite ? 18000 : 60000, HUE = ['#7d3a20', '#985a26', '#a67c30', '#94702f', '#70692e', '#ab8a36'];
      for (let i = 0; i < N * 1.6 && near3.length + conif.length < N; i++) {
        const x = rr(-1100, 1100), z = rr(-1100, 1150), o = off(x, z); if (o < 9 || (o > 260 && rn() < .45)) continue;
        const y = at(x, z), cl = fbm(x * .012 + 5, z * .012, 3); if (fbm(x * .03, z * .03 + 9, 2) < .3 && rn() < .8) continue;
        const h = rr(5.5, 10) * (o < 16 ? .65 : 1), green = rn() < .5 ? '#4f5a28' : rn() < .5 ? '#667030' : '#3f4e26', it = [x, y, z, h * 1.1, cl > .53 ? HUE[Math.min(5, rn() * rn() * 7 + (cl > .6 ? 0 : 1.6) | 0)] : rn() < .16 ? HUE[2 + rn() * 4 | 0] : green, rr(.9, 1.25)];
        if (cl < .42 && rn() < .3) { it[4] = '#33431f'; conif.push(it); } else near3.push(it); if (o < 35) K.ball(x, y + h * .55, z, h * .28);
      }
      for (let i = 0; i < (lite ? 5000 : 16000); i++) { const x = rr(-2600, 2600), z = rr(-2600, 2600); if (Math.max(Math.abs(x), Math.abs(z)) < 1100) continue; const h = rr(9, 15); far3.push([x, at(x, z), z, h, rn() < .3 ? HUE[rn() * 6 | 0] : '#525a2a', 1.4]); }
      X.forest(w, near3, 'broad', { tile: 120 }); X.forest(w, conif, 'cypress', { tile: 160 }); X.forest(w, far3, 'broad', { tile: 700, cast: false });
      const shrubs = []; for (let i = 0; i < (lite ? 1200 : 6000); i++) { const k = rn() * (n - 1) | 0, s = rn() < .5 ? -1 : 1, d = 4.6 + 22 * rn() * rn(), x = P[k][0] - dir[k][1] * s * d + rr(-6, 6), z = P[k][1] + dir[k][0] * s * d + rr(-6, 6); if (off(x, z) < 5) continue; shrubs.push([x, at(x, z), z, rr(.8, 2.6), rn() < .3 ? HUE[rn() * 6 | 0] : rn() < .5 ? '#5a6230' : '#7a6e38', rr(1, 1.5)]); }
      X.forest(w, shrubs, 'bush', { tile: 60 });
      towers.forEach((i, t) => { if (t < 14) X.U.rooms.value[t].set(P[i][0], top[i] + 3, P[i][1], Math.atan2(dir[i][0], dir[i][1])); }); X.U.rHalf.value.set(4.9, 3.02, 4.5);
      // gates: along the wall through the towers, then home through the valley
      const G = [], yw = i => dir[i], line = [];
      for (const i of [6, 15, 26, 40, 48, 59, 70, 81, 92, 103, 114, 125, 136]) { if (i >= n) continue; const inT = towers.includes(i); G.push({ x: P[i][0], z: P[i][1], y: top[i] + (inT ? 2.3 : 3.2), abs: 1, to: yw(i), w: inT ? 4 : 5, h: inT ? 4 : 5, ...(inT ? { open: 1 } : { ring: 1 }) }); }
      for (let i = 1; i <= 140 && i < n; i++) line.push([P[i][0], top[i] + 2.7, P[i][1]]);
      const bk = back.map(([x, z]) => [x, at(x, z) + 26, z]);
      for (const k of [1, 3, 5, 7]) { const [x, y, z] = bk[k], a = bk[k - 1], b = bk[k + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]); G.push({ x, z, y, abs: 1, to: [(b[0] - a[0]) / l, (b[2] - a[2]) / l], w: 8, h: 8, ring: 1 }); }
      line.push(...bk, [ROUTE[0][0] - 30, top[0] + 14, ROUTE[0][1] + 2], [ROUTE[0][0] - 8, top[0] + 4, ROUTE[0][1]], ...line.slice(0, 10));
      this.gates = G; w.line = line; w.startY = top[1];
      w.eye = [P[14][0] - dir[14][1] * 45, top[14] + 14, P[14][1] + dir[14][0] * 45];
      const allow = (x, z) => sstep(3.7, 5, off(x, z)) * .95;
      K.finish(w, mats, this, { birdsAt: [P[60][0], top[60] + 40, P[60][1]], tile: 120, meadow: [land, [-560, 420, -780, 1150], allow, [
        { q: 0, n: 38000, r: 44, h: [.3, 1.0], w: 1.5, tint: ['#6e6630', '#a08a48'] }, { q: 1, n: 2200, r: 62, h: [.4, 1.2], w: 1.5, tint: ['#56602c', '#8a6a30'], patch: 1 }, { q: 3, n: 1300, r: 55, h: [.35, .8], w: 2, tint: ['#5a5a2c', '#86602c'], patch: 1 }]] });
    },
  };
})();
