// Jared's own 5-inch freestyle quad, modelled from public/drones-media/5inch.jpg and the parts list on /drones:
// SpeedyBee Mario 5 XH frame, XING2 2207 motors, Gemfan Proxy props, 6S pack, yellow TPU parts, DJI O4. Looks only; physics.js decides how it flies.
// Written in millimetres, nose towards -z, then scaled to the drone's arm. Parts sharing a material are merged, so it costs about a dozen draw calls.
const MARIO = (() => {
  const T = THREE, TAU = Math.PI * 2, col = c => new T.Color(c).convertSRGBToLinear();
  let shared;
  const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  function mats() {
    if (shared) return shared;
    // 2x2 twill, one tile = 6 mm (extruded shapes carry their UVs in mm)
    const weave = canvas(64, 64, g => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 4 < 2 ? '#5b6064' : '#2a2d30'; g.fillRect(i * 16, j * 16, 16, 16); g.fillStyle = 'rgba(0,0,0,.28)'; (i + j) % 4 < 2 ? g.fillRect(i * 16, j * 16, 16, 2) : g.fillRect(i * 16, j * 16, 2, 16); } });
    weave.wrapS = weave.wrapT = T.RepeatWrapping; weave.repeat.set(1 / 6, 1 / 6);
    // crinkled silver cells under clear wrap; one tile spans the pack's width
    const foil = canvas(256, 256, g => { g.fillStyle = '#a3a8ab'; g.fillRect(0, 0, 256, 256); let n = 7; const rnd = () => (n = n * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 260; i++) { g.fillStyle = rnd() < .5 ? `rgba(235,240,243,${rnd() * .3})` : `rgba(60,68,74,${rnd() * .28})`; g.fillRect(rnd() * 256, rnd() * 256 - 30, 1 + rnd() * 5, 20 + rnd() * 90); } for (let i = 0; i <= 6; i++) { g.fillStyle = 'rgba(38,44,48,.75)'; g.fillRect(i * 256 / 6 - 2.5, 0, 5, 256); } });
    foil.wrapS = foil.wrapT = T.RepeatWrapping; foil.repeat.set(1 / 43, 1 / 43); foil.offset.set(.5, 0);
    const word = canvas(256, 96, g => { g.fillStyle = '#15171a'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#f2d21c'; g.font = 'italic 700 46px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SpeedyBee', 128, 50, 236); });
    const P = (c, shine, spec, o) => new T.MeshPhongMaterial(Object.assign({ color: col(c), shininess: shine, specular: col(spec) }, o));
    return shared = {
      carbon: P('#ffffff', 40, '#3a3f44', { map: weave }), black: P('#17191c', 30, '#33383c'), rubber: P('#101214', 6, '#0c0c0c'),
      tpu: P('#ffc20a', 18, '#4a3a10'), groove: P('#c9780a', 8, '#201000'), foil: P('#ffffff', 60, '#8f979c', { map: foil }), wrap: P('#3a3f43', 60, '#7a8084'),
      teal: P('#164b59', 80, '#8fd6e2'), steel: P('#9fb4ba', 90, '#ffffff'), copper: P('#4a2a17', 40, '#7a4c30'), gold: P('#8a6a30', 80, '#c0a060'),
      glass: P('#0a1020', 120, '#34405c'), white: P('#eceeec', 10, '#222222'), red: P('#c4211c', 20, '#402020'),
      word: P('#ffffff', 8, '#101010', { map: word }),
      blade: P('#33434d', 50, '#3c4a52', { transparent: true, opacity: .74, side: T.DoubleSide }),
      disc: new T.MeshBasicMaterial({ color: col('#8fa3ad'), transparent: true, opacity: .24, side: T.DoubleSide, depthWrite: false })
    };
  }
  // several geometries -> one
  function merge(list) {
    const A = { position: [3], normal: [3], uv: [2] }, G = new T.BufferGeometry();
    list = list.map(g => g.index ? g.toNonIndexed() : g);
    for (const k in A) { const n = list.reduce((s, g) => s + g.attributes[k].array.length, 0), a = new Float32Array(n); let o = 0; for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } G.setAttribute(k, new T.BufferAttribute(a, A[k][0])); }
    return G;
  }
  const outline = p => { const s = new T.Shape(); p.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
  const hole = (s, x, y, rx, ry = rx) => { const h = new T.Path(); h.absellipse(x, y, rx, ry, 0, TAU, true); s.holes.push(h); };
  const flip = p => [...p, ...p.slice().reverse().map(([x, y]) => [-x, y])];   // mirror the right half of an outline

  // One Proxy-style blade: swept back, wide past the root, twisted from about 32 to 12 degrees. x runs outwards, +z is the trailing side.
  function propGeometry(R, blades) {
    const N = 14, C = 4, P = [], n = [], uv = [], ix = [];
    for (let b = 0; b < blades; b++) {
      const base = P.length / 3, ang = b * TAU / blades, ca = Math.cos(ang), sa = Math.sin(ang);
      for (let i = 0; i <= N; i++) {
        const t = i / N, r = 5 + (R - 5) * t, chord = (7 + 9.5 * Math.sin(Math.PI * Math.min(1, t * .62 + .12))) * (t > .8 ? Math.sqrt(Math.max(.03, 1 - ((t - .8) / .2) ** 2)) : 1), tw = (32 - 20 * t) * Math.PI / 180, sweep = -4.5 * Math.sin(Math.PI * t * .9) + 9 * t * t;
        for (let j = 0; j <= C; j++) { const u = j / C - .45, z = sweep + u * chord * Math.cos(tw), y = -u * chord * Math.sin(tw) + (1 - (2 * j / C - 1) ** 2) * .9; P.push(r * ca + z * sa, y, -r * sa + z * ca); uv.push(t, j / C); }
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < C; j++) { const q = base + i * (C + 1) + j; ix.push(q, q + 1, q + C + 1, q + 1, q + C + 2, q + C + 1); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    const hub = new T.CylinderGeometry(6.4, 6.4, 6, 18); return merge([g, hub]);
  }

  function build(q, ghost) {
    const m = mats(), G = new T.Group(), body = new T.Group(), k = q.arm / .0795, bag = {}, X = 79.5;
    const see = new T.MeshBasicMaterial({ color: col('#bff4ff'), transparent: true, opacity: .3, depthWrite: false });
    const put = (mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(1, 1, 1))); (bag[mat] = bag[mat] || []).push(g); };
    const box = (mat, w, h, d, ...at) => put(mat, new T.BoxGeometry(w, h, d), ...at), cyl = (mat, r, h, ...at) => put(mat, new T.CylinderGeometry(r, r, h, 20), ...at);
    const ext = (s, d, bev = 0) => new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 1, curveSegments: 10 });
    const flat = (mat, s, th, y, ry = 0) => put(mat, ext(s, th).rotateX(-Math.PI / 2), 0, y, 0, 0, ry);          // plate: outline is (right, forward)
    const side = (mat, s, th, x) => put(mat, ext(s, th).translate(0, 0, -th / 2).rotateY(Math.PI / 2), x);       // panel: outline is (forward, up)
    const tube = (mat, r, pts) => put(mat, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 14, r, 7));

    // Frame: four 6 mm arms, bottom, middle and top plates, slotted side panels
    for (let i = 0; i < 4; i++) {
      const D = Math.hypot(X, X), s = new T.Shape(); s.moveTo(-8, 12); s.lineTo(-8, 28); s.lineTo(-5.4, D - 13); s.absarc(0, D, 14, -1.97, -1.17, true); s.lineTo(5.4, D - 13); s.lineTo(8, 28); s.lineTo(8, 12); s.closePath(); hole(s, 0, 52, 2.2, 13);
      flat('carbon', s, 6, -3, Math.PI / 4 + i * Math.PI / 2);
    }
    flat('carbon', outline(flip([[11, -66], [19, -58], [21, -30], [26, -20], [26, 20], [21, 30], [19, 72], [13, 80]])), 2.5, -5.6);
    flat('carbon', outline(flip([[17, -56], [23, -18], [23, 18], [17, 60]])), 2, 3.1);
    { const s = outline(flip([[12, -66], [18, -60], [20, -28], [20, 74], [15, 84]])); hole(s, 0, 28, 5, 8); hole(s, 13, 62, 2.2, 6); hole(s, -13, 62, 2.2, 6); flat('carbon', s, 2.5, 30); }
    for (const x of [-19.4, 19.4]) {
      const s = outline([[-58, 4.6], [52, 4.6], [58, 12], [58, 30], [-52, 30], [-58, 22]]); for (const [u, v, r] of [[-43, 17, 8], [-22, 13, 6.5], [-20, 24, 4], [-3, 18, 8.5], [16, 13, 6], [18, 24, 4], [35, 17, 8.5], [49, 21, 4]]) hole(s, u, v, r, Math.min(r, 7.5)); side('black', s, 2, x);
    }
    for (const x of [-14, 14]) for (const z of [-52, -20, 20, 56]) { cyl('black', 2.5, 26, x, 17, z); cyl('steel', 2.6, 1.6, x, 33, z); }
    cyl('steel', 2, 1.6, -15, 33, -70); cyl('steel', 2, 1.6, 15, 33, -70);

    // Stack: ESC and flight controller, capacitor, O4 air unit
    box('wrap', 36, 1.6, 36, 0, 9, 4); box('black', 34, 1.6, 34, 0, 16, 4); box('steel', 9, 1.4, 9, 3, 17.4, 2); box('gold', 30, .8, 3, 0, 10.2, 19); cyl('black', 5, 20, 8, 12, 44, Math.PI / 2); box('black', 30, 13, 30, 0, 17, -36); for (let i = 0; i < 6; i++) box('steel', 27, 1, 1.2, 0, 24, -47 + i * 4.4);

    // Nose: alloy cheeks around the O4 camera, tilted up 25 degrees
    for (const x of [-16.4, 16.4]) { const s = outline([[56, -3], [78, -3], [91, 7], [93, 22], [84, 32.5], [56, 32.5]]); hole(s, 66, 24, 4.5); hole(s, 66, 9, 5); side('gold', s, 2.6, x); }
    { const t = 25 * Math.PI / 180, at = (f, u) => [0, 15 + u * Math.cos(t) + f * Math.sin(t), -79 - f * Math.cos(t) + u * Math.sin(t)]; box('black', 24, 23, 17, ...at(0, 0), t); cyl('black', 10, 7, ...at(11, 0), Math.PI / 2 + t); cyl('steel', 8.6, .8, ...at(14.6, 0), Math.PI / 2 + t); cyl('glass', 7.6, 1, ...at(15, 0), Math.PI / 2 + t); }

    // Yellow TPU action-camera mount on the front of the top plate: narrow foot by the battery, wide sloped pad at the nose
    side('tpu', outline([[52, 32], [88, 32], [90, 36], [86, 45], [80, 47], [52, 37]]), 25, 0);
    flat('tpu', outline(flip([[6, 25], [8, 28], [8, 42], [12.5, 53]])), 4.6, 32.5); for (const x of [-7, 0, 7]) box('groove', 2.6, 1, x ? 13 : 19, x, 41.4, -64, Math.atan2(10, 28)); box('groove', 9, .6, 2.2, 0, 37.2, -34); box('groove', 9, .6, 2.2, 0, 37.2, -39);

    // 6S pack: six cells side by side under clear wrap, dark tapered lead end, strap round the middle
    const W = 43, top = 70, low = 36;
    box('rubber', 34, 3, 76, 0, 34, 18);
    { const s = new T.Shape(), w = W / 6; s.moveTo(-W / 2, low); s.lineTo(-W / 2, top - 2); for (let i = 0; i < 6; i++) { const x = -W / 2 + i * w; s.quadraticCurveTo(x + .4, top, x + w * .3, top); s.lineTo(x + w * .7, top); s.quadraticCurveTo(x + w - .4, top, x + w, i < 5 ? top - 1.7 : top - 2); } s.lineTo(W / 2, low); s.closePath(); const g = ext(s, 70, 1), n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < n.count; i++) if (Math.abs(n.getX(i)) > .9) u.setXY(i, W / 12, u.getY(i)); put('foil', g, 0, 0, -21);   // the outer cells' flat faces have no seams
     }
    { const g = new T.CylinderGeometry(.5, .5 * Math.SQRT2 * 1.4, 1, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2); g.computeBoundingBox(); const b = g.boundingBox.max; g.scale(W / 2 / b.x, 16.5 / b.y, 15); g.computeVertexNormals(); put('wrap', g.toNonIndexed(), 0, 53, 57); }
    box('rubber', W + 4.5, 1.8, 21, 0, top + 1, 5); for (const s of [1, -1]) box('rubber', 1.8, top - 29, 21, s * (W / 2 + 1.6), (top + 31) / 2, 5); box('rubber', W + 4, 1.6, 21, 0, 28.6, 5);
    put('word', new T.PlaneGeometry(38, 14), 2, top + 2, 5, -Math.PI / 2);
    // Leads, XT60, balance plug and the white label
    tube('red', 1.9, [[4, 58, 62], [6, 60, 72], [8, 50, 80], [7, 38, 76], [6, 28, 70]]); tube('black', 1.9, [[-3, 58, 62], [-3, 58, 73], [-1, 48, 81], [-1, 37, 77], [-1, 28, 70]]); box('tpu', 16, 8, 15, 3, 31, 75);
    put('white', new T.BoxGeometry(17, .7, 17), 3, 64, 67, .5, .15); tube('red', .8, [[-10, 54, 62], [-16, 55, 72], [-24, 47, 78], [-29, 43, 80]]); tube('black', .8, [[-9, 53, 62], [-14, 53, 74], [-23, 46, 80], [-29, 42, 82]]); put('white', new T.BoxGeometry(15, 5, 8), -34, 42, 82, 0, -.5, .2);

    // Rear yellow TPU: cross piece, tie-down ring, and the two O4 antennas splayed out behind
    box('tpu', 40, 15, 9, 0, 22, 66); box('tpu', 28, 6, 12, 0, 12, 68); put('tpu', new T.TorusGeometry(7, 2.3, 8, 20), -13, 27, 77, Math.PI / 2.6);
    for (const s of [1, -1]) { const d = new T.Vector3(s * .72, .5, .5).normalize(), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d), 'YXZ'), at = l => [s * 17 + d.x * l, 24 + d.y * l, 70 + d.z * l]; cyl('tpu', 4, 12, ...at(4), e.x, e.y, e.z); cyl('black', 1.5, 30, ...at(17), e.x, e.y, e.z); cyl('rubber', 6.6, 15, ...at(37), e.x, e.y, e.z); }
    // Receiver whips
    for (const s of [1, -1]) tube('black', .7, [[s * 18, 8, 48], [s * 32, 9, 54], [s * 47, 15, 56]]);

    // Motors: black base, copper windings, open teal bell with a steel shaft nut
    const mx = [[X, X], [X, -X], [-X, X], [-X, -X]];
    for (const [x, z] of mx) {
      cyl('black', 13, 3, x, 4.5, z); cyl('copper', 11, 8, x, 10, z); cyl('teal', 14, 6.5, x, 13.6, z); put('teal', new T.CylinderGeometry(8, 14, 3.4, 20), x, 18.5, z); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; box('steel', 5.5, .6, 1.6, x + Math.cos(a) * 11, 18.7, z - Math.sin(a) * 11, 0, a, -.52); }
      cyl('steel', 2.5, 13, x, 26, z); put('teal', new T.CylinderGeometry(3.6, 4.4, 5, 6), x, 29, z);
      tube('black', 1.3, [[x * .84, 4.4, z * .84], [x * .55, 4.4, z * .55], [x * .28, 5, z * .28]]);
    }
    for (const n in bag) { const e = new T.Mesh(merge(bag[n]), ghost ? see : m[n]); e.castShadow = !ghost && n !== 'word'; body.add(e); }
    body.scale.setScalar(k * .001); G.add(body);

    // Props turn on their own; the order matches the motors in physics.js. Two of them are the mirrored hand.
    const R = q.prop / k * 1000, geo = propGeometry(R, q.blades), round = new T.CircleGeometry(R, 40).rotateX(-Math.PI / 2); G.props = [];
    mx.forEach(([x, z], i) => { const p = new T.Group(), b = new T.Mesh(geo, ghost ? see : m.blade), d = new T.Mesh(round, ghost ? see : m.disc); b.castShadow = !ghost; if (i === 1 || i === 2) b.scale.z = -1; b.rotation.y = .5 + i * 1.3; p.add(b); p.position.set(x, 24.5, z).multiplyScalar(k * .001); d.position.copy(p.position); p.scale.setScalar(k * .001); d.scale.setScalar(k * .001); G.add(p, d); G.props.push([p, d]); });
    return G;
  }
  return { build };
})();
