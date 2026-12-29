{
  const $ = s => document.querySelector(s), T = THREE, { clamp } = SIM, D2 = Math.PI / 180;
  const touch = matchMedia('(pointer:coarse)').matches;
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('fpv.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('fpv.' + k, JSON.stringify(v)); } catch { } } };
  // What visitors can pick right now. Add ids here to bring a map or drone back; Flight school needs meadow and freestyle.
  const LIVE = { maps: ['jungle', 'redwood', 'park', 'battersea', 'ship', 'boelter', 'campus', 'alcatraz', 'taj', 'wall', 'machu', 'rio', 'chichen', 'petra', 'rome'], quads: ['race'], audio: false };   // audio: radio by audio cable (ppm.js)
  const S = Object.assign({ map: LIVE.maps[0], quad: LIVE.quads[0], mode: 'acro', cam: 0, tilt: 25, fov: 135, mph: 1, sound: 1, sticks: 1, arrows: 1, quality: 'auto', res: 0, fps: 0, ghost: 1 }, SIM.DEF, store.get('set', {}));
  if (!LIVE.maps.includes(S.map)) S.map = LIVE.maps[0]; if (WORLD.MAPS[S.map].quad) S.quad = WORLD.MAPS[S.map].quad; else if (!LIVE.quads.includes(S.quad)) S.quad = LIVE.quads[0]; if (!LIVE.quads.includes(S.wasQuad)) S.wasQuad = null;
  if (!(S.v >= 2)) S.mode = 'acro'; if (!(S.v >= 3)) { S.v = 3; if (S.fov === 105) S.fov = 135; }   // once, for people who had saved another mode; their own choice sticks after that
  const save = () => store.set('set', S);
  const MODES = { acro: ['Acro', 'Full manual. Flips, dives, no safety net.'], angle: ['Angle', 'Levels itself. You work the throttle; let go of it and it holds height.'], easy: ['Easy', 'Holds height and position. Let go and it stops.'] };

  // ---------- graphics levels ----------
  // scene: how much is built (lite, full, super). shadow: 0 none, 1 redrawn every few metres, 2 every frame. post: finishing passes, 0 none,
  // .5 only on maps with their own renderer (night), 1 glow and film colour, 2 adds sun shafts, contact shade and motion blur, 3 the same with more samples.
  // px: pixels drawn per CSS pixel. dist: draw distance for plants and debris.
  const GFX = {
    ultra: { scene: 'lite', shadow: 0, post: 0, px: touch ? .9 : .7, dist: .6 },
    low: { scene: 'lite', shadow: 0, post: 0, px: touch ? 1.25 : 1, dist: 1 },
    medium: { scene: 'lite', shadow: 1, post: .5, px: touch ? 1.75 : 1.25, dist: 1 },
    high: { scene: 'full', shadow: 2, post: 2, px: 1.5, dist: 1 },
    super: { scene: 'super', shadow: 2, post: 3, px: 2, dist: 1.8 } };
  const GTXT = [['auto', 'Auto', 'Adjusts detail as you fly to keep it smooth.'], ['ultra', 'Ultra frame rate', 'Fastest and softest. No shadows or effects.'], ['low', 'Low', 'Simple scenery, no shadows.'], ['medium', 'Medium', 'Simple scenery with shadows, drawn sharper.'], ['high', 'High', 'Full scenery, sun rays, glow and motion blur.'], ['super', 'Super detailed', 'Thicker plants, longer views, sharpest picture. Needs a strong graphics card.']];
  // Resolution (S.res): 0 lets the graphics level choose. Otherwise the picture has as many pixels as this 16:9 size, fitted to the window's shape, so a level costs the same in any window.
  const RES = [[960, 540], [1280, 720], [1600, 900], [1920, 1080], [2560, 1440], [3840, 2160]].filter(r => !touch || r[1] < 2000);   // 4K can run a phone out of memory
  if (!RES.some(r => r[1] === S.res)) S.res = 0;
  const resAt = h => { const w = h * 16 / 9, a = innerWidth / innerHeight; return [Math.round(Math.sqrt(w * h * a)), Math.round(Math.sqrt(w * h / a))]; };
  const rk = (h = S.res) => h ? '@' + h : '';   // Auto remembers its step separately for each resolution
  // Auto walks up and down one of these while you fly. It never rebuilds the map in the air.
  const A = (post, px, dist = 1) => ({ post, px, dist, shadow: post >= 2 ? 2 : 1 }), dpr = () => devicePixelRatio || 1;
  const LADDER = { lite: [A(0, .7, .6), A(.5, .9, .8), A(.5, 1.15), A(.5, 1.4), A(.5, 1.75)], full: [A(0, .6, .6), A(0, .8, .8), A(.5, 1), A(1, .85), A(1, 1), A(2, 1), A(2, 1.25), A(2, 1.5)] };
  const steps = sc => LADDER[sc].filter((l, i, a) => !i || a[i - 1].post !== l.post || a[i - 1].dist !== l.dist || !S.res && Math.min(dpr(), a[i - 1].px) !== Math.min(dpr(), l.px));   // drop steps this screen can't tell apart
  const auto = { at: 0, L: null, scene: null };
  const sceneFor = () => S.quality !== 'auto' ? GFX[S.quality].scene : touch || store.get('auto.lite.' + S.map + rk(), 0) ? 'lite' : 'full';
  const buildKey = () => sceneFor() + (S.quality !== 'auto' && !GFX[S.quality].shadow ? '0' : '1');
  const gfx = () => S.quality !== 'auto' ? GFX[S.quality] : auto.L[auto.at];
  function startAuto() { auto.scene = sceneFor(); auto.L = steps(auto.scene); auto.at = clamp(store.get('auto.at.' + S.map + auto.scene + rk(), 99), 0, auto.L.length - 1); auto.slow = auto.calm = auto.n = auto.n33 = auto.stuck = 0; auto.lim = .021; auto.wait = 8; auto.upT = -1e9; auto.skip = 60; }
  if (!GFX[S.quality]) S.quality = 'auto'; if (S.quality === 'auto') startAuto();

  // ---------- renderer ----------
  let R; try { R = new T.WebGLRenderer({ canvas: $('#gl'), antialias: !touch, powerPreference: 'high-performance' }); } catch { $('#wait').textContent = 'This needs WebGL, which this browser has turned off.'; throw new Error('no webgl'); }
  R.outputEncoding = T.sRGBEncoding; R.shadowMap.type = T.PCFSoftShadowMap;
  const ratio = () => S.quality === 'super' ? clamp(dpr(), 1.5, 2) : Math.min(dpr(), gfx().px);
  const cam = new T.PerspectiveCamera(90, 1, .02, 3200), osd = $('#osd'), g = osd.getContext('2d'); let W = 1, H = 1;
  function size() { W = innerWidth; H = innerHeight; const d = Math.min(devicePixelRatio || 1, 2); osd.width = W * d; osd.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); if (S.res) { R.setPixelRatio(1); R.setSize(...resAt(S.res), false); } else { R.setPixelRatio(ratio()); R.setSize(W, H, false); } cam.aspect = W / H; }
  addEventListener('resize', size);
  function applyGfx() { REAL.U.dk.value = gfx().dist; R.shadowMap.autoUpdate = gfx().shadow === 2; size(); }

  // ---------- drone model ----------
  const thrustBars = G => { G.arrows = G.props.map(([p]) => { const r = G.a * .035, m = new T.Mesh(new T.CylinderGeometry(r, r, 1, 6), new T.MeshBasicMaterial({ color: new T.Color('#19b6e0').convertSRGBToLinear() })); m.position.copy(p.position); G.add(m); return m; }); return G; };
  function buildQuad(key, ghost) {
    if (key === 'race' || key === 'freestyle') { const G = MARIO.build(SIM.QUADS[key], ghost); G.a = SIM.QUADS[key].arm; return ghost ? G : thrustBars(G); }   // both 5-inch drones wear Jared's own build
    const q = SIM.QUADS[key], G = new T.Group(), a = q.arm, col = c => new T.Color(c).convertSRGBToLinear(), M = (c, o) => ghost ? new T.MeshBasicMaterial({ color: col('#bff4ff'), transparent: true, opacity: .3, depthWrite: false }) : new T.MeshLambertMaterial(Object.assign({ color: col(c) }, o)), add = (geo, m, x, y, z, ry = 0) => { const e = new T.Mesh(geo, m); e.position.set(x, y, z); e.rotation.y = ry; e.castShadow = !ghost; G.add(e); return e; };
    const carbon = M('#23272a'), hot = M('#ff4b1f'), alu = M('#a9b2b6'), dark = M('#111416'), L = a * 1.42;
    for (const s of [1, -1]) add(new T.BoxGeometry(a * .22, a * .06, L * 2), carbon, 0, 0, 0, s * Math.PI / 4);
    add(new T.BoxGeometry(a * .5, a * .05, a * 1.5), carbon, 0, a * .03, 0); add(new T.BoxGeometry(a * .5, a * .04, a * 1.6), carbon, 0, a * .4, 0); add(new T.BoxGeometry(a * .4, a * .18, a * .5), M('#1d6b52'), 0, a * .17, a * .05);
    add(new T.BoxGeometry(a * .46, a * .42, a * .95), M('#2b5fa8'), 0, a * .64, a * .1); add(new T.BoxGeometry(a * .48, a * .44, a * .12), hot, 0, a * .64, a * .1);
    add(new T.BoxGeometry(a * .3, a * .28, a * .22), hot, 0, a * .22, -a * .76); const lens = add(new T.CylinderGeometry(a * .1, a * .1, a * .12, 14), dark, 0, a * .24, -a * .9); lens.rotation.x = Math.PI / 2;
    G.props = []; for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      add(new T.CylinderGeometry(a * .17, a * .17, a * .2, 14), alu, x * a, a * .12, z * a); add(new T.CylinderGeometry(a * .06, a * .06, a * .12, 8), hot, x * a, a * .27, z * a);
      const p = new T.Group(); p.position.set(x * a, a * .25, z * a); for (let i = 0; i < q.blades; i++) { const b = new T.Mesh(new T.BoxGeometry(q.prop, a * .015, a * .14), hot), h = new T.Group(); b.position.x = q.prop / 2; b.rotation.x = .3; h.rotation.y = i * 6.283 / q.blades; h.add(b); p.add(h); } G.add(p);
      const disc = new T.Mesh(new T.CircleGeometry(q.prop, 28), new T.MeshBasicMaterial({ color: col('#ff9a78'), transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.copy(p.position); G.add(disc); G.props.push([p, disc]);
      if (key === 'cine' || key === 'whoop') { const d = new T.Mesh(new T.CylinderGeometry(q.prop * 1.12, q.prop * 1.06, a * .42, 24, 1, true), M('#30363a', { side: T.DoubleSide })); d.position.set(x * a, a * .22, z * a); G.add(d); }
    }
    G.a = a; if (!ghost) thrustBars(G);
    return G;
  }

  // ---------- state ----------
  let shadowAt = null, world, drone, mesh, ghostMesh, halo, state = 'menu', next = 0, lap = 0, time = 0, timing = false, last = null, best = null, rec = [], recT = 0, found = [], msg = '', msgT = 0, crashT = 0, lesson = -1, hold = 0, needLow = false, prev = [0, 0, 0], home, spun = 0, warnT = 0;
  const c = { roll: 0, pitch: 0, yaw: 0, thr: 0, mode: 'easy' };
  const key = () => S.map + '.' + S.quad;
  const say = (m, t = 2) => { msg = m; msgT = t; };
  const opts = () => { const o = {}; for (const k in SIM.DEF) o[k] = S[k]; return o; };
  function spawnAt(x, z, yaw, y) { const s = SIM.QUADS[S.quad].arm * .5; drone.reset(x, (y ?? world.ground.at(x, z)) + s, z, yaw); prev = [...drone.p]; drone.recharge(); }
  function setDrone() { if (mesh) world.scene.remove(mesh); if (ghostMesh) world.scene.remove(ghostMesh); drone = new SIM.Drone(S.quad, opts(), world.query); mesh = buildQuad(S.quad); ghostMesh = buildQuad(S.quad, true); ghostMesh.visible = false; world.scene.add(mesh, ghostMesh); best = store.get('best.' + key(), null); }
  function paint() {
    const p = gfx().post; if (world.post && p >= (world.paint ? .5 : 1)) { world.phone = p < 2; world.fx = p; return (world.paint || REAL.post)(R, world.scene, cam, world); }
    if (world.post) REAL.U.sg.value = 1; if (world.exposure) R.toneMappingExposure = world.exposure; if (world.plain) world.plain(); R.render(world.scene, cam);
  }
  let loads = 0;
  function load(cb) {
    $('#wait').hidden = false; const id = ++loads; setTimeout(async () => {
      if (S.quality === 'auto') startAuto(); const sc = sceneFor(), bk = buildKey(), L = sc === 'lite'; WORLD.extra = sc === 'super';
      const pre = WORLD.MAPS[S.map].pre; if (pre) { try { await pre(L); } catch { if (id !== loads) return; if (LIVE.maps.includes('meadow')) { S.map = 'meadow'; say('That map could not download, so here is the meadow', 5); } else { $('#wait').innerHTML = '<p>The map could not download. Check your connection.</p><p><button class="plain">Try again</button></p>'; $('#wait button').onclick = () => { $('#wait').textContent = 'Building the map…'; load(cb); }; return; } } if (id !== loads) return; }
      if (world) world.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { if (m.map && m.map.isTexture) m.map.dispose(); m.dispose && m.dispose(); } });
      WORLD.extra = sc === 'super'; WORLD.R = R; world = WORLD.make(S.map, L); world.bk = bk; mesh = ghostMesh = null; R.toneMapping = world.exposure ? T.ACESFilmicToneMapping : T.NoToneMapping; R.toneMappingExposure = world.exposure || 1; shadowAt = null; cam.near = world.near || .02; cam.far = world.far || 3200; R.shadowMap.enabled = world.light.castShadow = bk.endsWith('1'); if (world.ownShadow); else if (L) world.light.shadow.mapSize.set(1024, 1024); else if (sc === 'super' && world.post && !world.paint) world.light.shadow.mapSize.set(4096, 4096);
      halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: '#7dffd0', transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false })); world.scene.add(halo);
      world.beacon = new T.Mesh(new T.TorusGeometry(1.6, .14, 10, 40), new T.MeshBasicMaterial({ color: '#19ffb0' })); world.beacon.visible = false; world.scene.add(world.beacon);
      setDrone(); applyGfx(); restart(); if (state === 'menu') pose(); $('#wait').hidden = true; cb && cb();
    }, 30);
  }
  function pose() { const [x, z] = world.map.start; spawnAt(x, z, 0, (world.startY ?? world.ground.at(x, z)) + 1.5); drone.armed = true; drone.rot.fill(Math.sqrt(drone.m * SIM.G / 4 / drone.kT)); needLow = false; }
  function restart() { const [x, z, yaw] = world.map.start; home = [x, z, yaw, world.startY]; next = 0; lap = 0; time = 0; timing = false; rec = []; recT = 0; found = []; last = null; respawn(); }
  function respawn() { spawnAt(...home); air = !!home[4]; seenLow = false; crashT = 0; drone.armed = false; held = S.mode === 'easy' ? .5 : 0; needLow = true; }
  function crash() { if (crashT) return; crashT = 1.3; drone.armed = false; say('Crashed', 1.3); thud(1); }
  const hov = () => src === 'pad' && pad && padMap(pad).spring ? .5 : S.hoverAt;   // self-centring sticks hover in the middle
  let held = 0, air = false, seenLow = false;

  // ---------- input ----------
  const K = {}, sm = { roll: 0, pitch: 0, yaw: 0 }; let src = touch ? 'touch' : 'keys';
  addEventListener('keydown', e => { if (e.target.closest && e.target.closest('input,select')) return; if (state !== 'fly') { if (e.code === 'Escape' && drone && flown) resume(); return; } if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return; K[e.code] = 1; src = 'keys'; if (e.code === 'KeyR') reset(); if (e.code === 'KeyT') again(); if (e.code === 'KeyC') view(); if (e.code === 'KeyM') cycle(); if (e.code === 'Escape') menu(); });
  addEventListener('keyup', e => { delete K[e.code]; }); addEventListener('blur', () => { for (const k in K) delete K[k]; sticks[0].id = sticks[1].id = null; });
  const sticks = [{ id: null, x: 0, y: 0 }, { id: null, x: 0, y: 0 }], SR = () => Math.min(74, W * .19, H * .24), SP = i => { const r = SR(); return [i ? W - r - 22 : r + 22, H - r - 30]; };
  osd.addEventListener('pointerdown', e => { if (state !== 'fly' || (e.pointerType === 'mouse')) return; src = 'touch'; const i = e.clientX > W / 2 ? 1 : 0, s = sticks[i]; if (s.id !== null) return; s.id = e.pointerId; s.x0 = e.clientX; s.y0 = e.clientY; s.h0 = held; s.x = s.y = 0; try { osd.setPointerCapture(e.pointerId); } catch { } });
  osd.addEventListener('pointermove', e => { const s = sticks.find(s => s.id === e.pointerId); if (!s) return; const r = SR(); s.x = clamp((e.clientX - s.x0) / r, -1, 1); s.y = clamp((s.y0 - e.clientY) / r, -1, 1); if (s === sticks[0] && S.mode !== 'easy') held = clamp(s.h0 + (s.y0 - e.clientY) / (2 * r), 0, 1); });
  const up = e => { const s = sticks.find(s => s.id === e.pointerId); if (s) { s.id = null; s.x = s.y = 0; } }; osd.addEventListener('pointerup', up); osd.addEventListener('pointercancel', up);

  const CH = ['thr', 'yaw', 'pitch', 'roll']; let pad = null, learn = null, btn = [], blocked = false, rest = null; const seen = {}, taer = {};
  const padMap = p => S.pads && S.pads[p.id] || (p.mapping === 'standard' ? { thr: [1, -1], yaw: [0, 1], pitch: [3, -1], roll: [2, 1], spring: true } : taer[p.id] ? { thr: [0, 1], yaw: [3, 1], pitch: [2, 1], roll: [1, 1], spring: false } : { thr: [2, 1], yaw: [3, 1], pitch: [1, 1], roll: [0, 1], spring: false });
  // Several devices can show up as gamepads. Fly with whichever one moved last; before anything moves, prefer an EdgeTX/OpenTX radio (USB id 1209:4f54).
  const isRadio = p => /radiomaster|edgetx|opentx|jumper|1209.{1,12}4f54/i.test(p.id);
  function choosePad() {
    let list = []; try { list = [...navigator.getGamepads()].filter(p => p && p.connected && p.axes.length > 1); blocked = false; } catch { blocked = true; } const wired = PPM.pad(); if (wired) list.push(wired);
    let now = list.find(p => pad && p.index === pad.index && p.id === pad.id), moved = null; for (const i in seen) if (!list.some(p => p.index === +i)) delete seen[i];
    for (const p of list) { const a = seen[p.index]; if (!a) seen[p.index] = [...p.axes]; else if (p.axes.some((v, i) => Math.abs(v - a[i]) > .3)) { seen[p.index] = [...p.axes]; if (!moved || p === now) moved = p; } }
    if (moved && !(learn && now)) { now = moved; src = 'pad'; }
    if (!now && pad) { learn = null; if (src === 'pad') { src = touch ? 'touch' : 'keys'; held = S.mode === 'easy' ? .5 : 0; if (state === 'fly') menu(); } }   // unplugged: pause instead of flying on
    pad = now || list.find(isRadio) || list[0] || null;
  }
  // EdgeTX sends channels 1-8 as axes 0-7. Channel order is usually AETR (throttle third) but can be TAER (throttle first).
  // With the sticks at rest only the throttle sits at the bottom, so that tells which.
  function findOrder() {
    if (pad.mapping === 'standard' || pad.axes.length < 4 || pad.id in taer || (S.pads && S.pads[pad.id])) return;
    const a = pad.axes.slice(0, 4), low = a.findIndex(v => v < -.95); if ((low !== 0 && low !== 2) || a.some((v, i) => i !== low && Math.abs(v) > .15)) { rest = null; return; }
    const t = performance.now(); if (!rest || rest.low !== low || rest.id !== pad.id) rest = { low, id: pad.id, t }; else if (t - rest.t > 500) taer[pad.id] = low === 0;
  }
  // Reset can sit on any button or switch of the pad. Radios start on channel 5 (axis 4), where the arm switch normally is; gamepads on A.
  const PADB = ['A / ✕', 'B / ○', 'X / □', 'Y / △', 'L1', 'R1', 'L2', 'R2', 'Select', 'Start', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'];
  function resetBind(p) {
    const m = padMap(p), r = S.resets && S.resets[p.id] || (p.mapping === 'standard' ? { b: 0 } : isRadio(p) || p.id in taer ? { a: 4 } : null);
    return r && (r.a === undefined ? r.b < p.buttons.length : r.a < p.axes.length && !CH.some(k => m[k][0] === r.a)) ? r : null;
  }
  function resetName(p) { const r = resetBind(p); return !r ? 'Not set' : r.a !== undefined ? (isRadio(p) || p.id in taer ? 'Channel ' + (r.a + 1) + (r.a === 4 ? ' (arm)' : '') : 'Axis ' + (r.a + 1)) : p.mapping === 'standard' && PADB[r.b] || 'Button ' + (r.b + 1); }
  const sw = { key: '', at: 0, t: -1e9 };
  // A radio's switch stays where it is put, so a flip either way resets. The pause makes a spring-loaded one count once.
  function resetFlip() {
    const r = resetBind(pad), key = r && pad.id + JSON.stringify(r); if (!r) { sw.key = ''; return; }
    const v = r.a !== undefined ? pad.axes[r.a] : pad.buttons[r.b].pressed ? 1 : -1, was = sw.at; if (sw.key !== key) { sw.key = key; sw.at = v; sw.live = sw.set; sw.set = false; return; }
    if (Math.abs(v - was) < .6) return; sw.at = v; if (was === 0 && r.a !== undefined && !sw.live) { sw.live = true; return; }   // axes read 0 until the radio's first message
    sw.live = true; if (r.a === undefined && v < 0 && !isRadio(pad)) return;
    const t = performance.now(); if (t - sw.t < 600 && (r.a !== undefined || v < 0)) return; sw.t = t; if (state === 'fly') { src = 'pad'; reset(); }
  }
  function readPad() {
    choosePad(); if (!pad) return null; findOrder(); const m = padMap(pad), o = { spring: m.spring }, db = m.spring ? .06 : .012;
    for (const k of CH) { let v = (pad.axes[m[k][0]] || 0) * m[k][1]; if (Math.abs(v) < db && !(k === 'thr' && !m.spring)) v = 0; else if (m.spring) v = Math.sign(v) * (Math.abs(v) - db) / (1 - db); o[k] = clamp(v, -1, 1); }
    if (learn && learn.k === 'reset') {
      const b = pad.buttons.findIndex((b, i) => b.pressed !== !!learn.btns[i] && !(pad.mapping === 'standard' && i === 9)), a = pad.axes.findIndex((v, i) => Math.abs(v - learn.base[i]) > .6 && !CH.some(k => m[k][0] === i));   // Start stays the menu button; sticks don't count
      if (b >= 0 || a >= 0) { S.resets = Object.assign({}, S.resets, { [pad.id]: b >= 0 ? { b } : { a } }); learn = null; sw.key = ''; sw.set = true; save(); drawCtl(); }
    } else if (learn) {
      const d = pad.axes.map((v, i) => v - learn.base[i]), i = d.reduce((b, v, k) => Math.abs(v) > Math.abs(d[b]) ? k : b, 0);
      if (Math.abs(d[i]) > .6) { const k = learn.k, n = Object.assign({}, m, { [k]: [i, Math.sign(d[i])] }), other = CH.find(q => q !== k && m[q][0] === i); if (other) n[other] = m[k]; S.pads = Object.assign({}, S.pads, { [pad.id]: n }); learn = null; save(); drawCtl(); }   // a stick does one job: swap if it was taken
    }
    resetFlip();
    if (pad.mapping === 'standard' && state === 'fly') { const f = [null, view, null, cycle], rb = resetBind(pad); pad.buttons.forEach((b, i) => { if (b.pressed && !btn[i]) { if (i === 9) menu(); else if (!(rb && rb.b === i)) f[i] && f[i](); } btn[i] = b.pressed; }); }
    if (Math.max(Math.abs(o.yaw), Math.abs(o.pitch), Math.abs(o.roll)) > .12) src = 'pad'; return o;
  }
  function input(dt) {
    const p = readPad(); c.mode = S.mode; c.hov = hov(); c.catch = false; if (state !== 'fly') { Object.assign(c, { roll: 0, pitch: 0, yaw: 0, thr: .5, mode: 'easy' }); return; }
    if (src === 'pad' && p) { c.roll = p.roll; c.pitch = p.pitch; c.yaw = p.yaw; c.thr = (p.thr + 1) / 2; held = c.thr; if (c.thr < .06) seenLow = true; if (needLow && (S.mode === 'easy' ? c.thr > .6 : p.spring ? c.thr > .54 : air ? seenLow && c.thr > .3 : c.thr < .06)) arm(); return; }
    if (src === 'touch') { c.yaw = sticks[0].x; c.roll = sticks[1].x; c.pitch = sticks[1].y; if (S.mode === 'easy') held = .5 + sticks[0].y / 2; }
    else {
      const ax = (a, b) => (K[a] ? 1 : 0) - (K[b] ? 1 : 0), to = { roll: ax('ArrowRight', 'ArrowLeft'), pitch: ax('ArrowUp', 'ArrowDown'), yaw: ax('KeyD', 'KeyA') }, soft = K.ShiftLeft || K.ShiftRight ? 1 : S.mode === 'acro' ? .62 : .75;
      for (const k in sm) { const t = to[k] * soft; sm[k] += (t - sm[k]) * Math.min(1, dt / (t ? .09 : .05)); c[k] = sm[k]; }
      const t = ax('KeyW', 'KeyS'); held = S.mode === 'easy' ? held + (.5 + t * .4 - held) * Math.min(1, dt / .08) : clamp(held + t * dt * .85, 0, 1); if (K.KeyX) held = 0;
    }
    const off = src === 'touch' ? sticks[0].id === null : !(K.KeyW || K.KeyS || K.KeyX);
    if (S.mode === 'angle' && S.letGo && off && !needLow) { c.catch = true; held = drone.ground ? 0 : hov(); }
    c.thr = held; if (needLow && held > (S.mode === 'easy' ? .56 : air ? (S.midHover ? S.hoverAt : drone.hover) * .9 : .03)) arm();
  }
  function arm() { needLow = false; drone.armed = true; if (air) drone.rot.fill(Math.sqrt(drone.m * SIM.G / 4 / drone.kT)); air = false; }
  function reset() { if (lesson >= 0) respawn(); else if (world.map.kind === 'race' && !timing && !found.length) restart(); else respawn(); }
  // Restart: back to the start with the clock, laps and gates cleared. Reset only goes back to the last gate.
  function again() { restart(); if (lesson >= 0) { setLesson(0); respawn(); } else say('Restarted', 1.2); }
  function view() { S.cam = (S.cam + 1) % 3; save(); say(['Onboard camera', 'Chase camera', 'Pilot on the ground'][S.cam], 1.2); }
  function setMode(m) { if (S.mode === m) return; S.mode = m; held = m === 'easy' ? .5 : drone && drone.armed && !drone.ground ? (S.midHover ? hov() : drone.hover) : 0; drone && (drone.hold = null); if (sticks[0].id !== null) { sticks[0].h0 = held; sticks[0].y0 -= sticks[0].y * SR(); sticks[0].y = 0; } $('#bMode').textContent = MODES[m][0]; save(); draw(); }
  function cycle() { const k = Object.keys(MODES); setMode(k[(k.indexOf(S.mode) + 1) % 3]); say(MODES[S.mode][0] + ' mode', 1.2); }

  // ---------- race, gaps ----------
  function through(q, a, b, oneWay) {
    const s = Math.sin(q.yawR), k = Math.cos(q.yawR), L = p => { const x = p[0] - q.x, y = p[1] - q.cy, z = p[2] - q.z; return q.flat ? [x, z, q.down ? -y : y] : [x * k - z * s, y, -(x * s + z * k)]; }, A = L(a), B = L(b); if (A[2] * B[2] > 0 || A[2] === B[2] || (oneWay && B[2] < A[2])) return false;
    const t = A[2] / (A[2] - B[2]), x = A[0] + (B[0] - A[0]) * t, y = A[1] + (B[1] - A[1]) * t; return q.ring ? Math.hypot(x, y) < q.w / 2 : Math.abs(x) < q.w / 2 && Math.abs(y) < q.h / 2;
  }
  const fmt = t => (t >= 60 ? Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0') : t.toFixed(2));
  function finish() { last = time; if (!best || time < best.t) { best = { t: time, r: rec }; store.set('best.' + key(), best); say('New best  ' + fmt(time), 3); chime(1); } else say(fmt(time) + '   +' + (time - best.t).toFixed(2), 3); time = 0; rec = []; recT = 0; }
  function progress(dt) {
    const p = drone.p, G = world.gates; if (lesson >= 0) return school(dt);
    if (world.map.kind === 'free') { G.forEach((q, i) => { if (!found.includes(i) && through(q, prev, p)) { found.push(i); timing = true; say(q.n + '  ' + found.length + '/' + G.length, 2.5); chime(found.length === G.length ? 1 : 0); } }); return; }
    if (!world.map.laps && !timing && drone.armed && Math.hypot(p[0] - world.map.start[0], p[2] - world.map.start[1]) > 2.5) { if (next === 0) { timing = true; time = 0; rec = []; recT = 0; } }
    if (timing) { time += dt; recT += dt; if (recT >= .05) { recT -= .05; rec.push(p.map(v => +v.toFixed(2)).concat(drone.quat.map(v => +v.toFixed(3)))); } }
    const q = G[next]; if (q && through(q, prev, p, true)) {
      chime(0); if (q.flat) home = [q.x, q.z, q.yawR, q.cy, 1]; else { const o = {}; for (let k = 6; k > 1; k--) { const u = world.unit || 1; home = [q.x + Math.sin(q.yawR) * k * u, q.z + Math.cos(q.yawR) * k * u, q.yawR, q.cy, 1]; world.query(home[0], home[3], home[1], o); if (o.d > .5 * u) break; } }
      if (world.map.laps) { if (next === 0) { if (timing) { finish(); lap++; } timing = true; if (!lap) lap = 1; } next = (next + 1) % G.length; } else { next++; if (next === G.length) { finish(); timing = false; msg += '   Reset to go again'; msgT = 6; } }
    }
  }

  // ---------- flight school ----------
  const say2 = { climb: { keys: 'Hold W', touch: 'Push the left stick up', pad: 'Push the left stick up' }, fwd: { keys: 'the up arrow', touch: 'the right stick forward', pad: 'the right stick forward' }, yaw: { keys: 'A or D', touch: 'the left stick sideways', pad: 'the left stick sideways' }, thr: { keys: 'W and S', touch: 'the left stick', pad: 'the left stick' }, roll: { keys: 'the right arrow', touch: 'the right stick right', pad: 'the right stick right' } }, h = k => say2[k][src];
  const dist = (x, y, z) => Math.hypot(drone.p[0] - x, drone.p[1] - y, drone.p[2] - z), stay = (ok, dt, n) => { hold = ok ? hold + dt : Math.max(0, hold - dt * 2); return hold / n; }, speed = () => Math.hypot(...drone.v);
  const LESSONS = [
    { t: 'Take off', d: () => h('climb') + ' until you are above head height.', m: 'easy', f: () => drone.p[1] / 2.2 },
    { t: 'Stop and hover', d: () => 'Let go of everything. It holds itself still.', m: 'easy', f: dt => stay(speed() < .7 && drone.p[1] > 1, dt, 2.5) },
    { t: 'Fly to the ring', d: () => 'Use ' + h('fwd') + '.', m: 'easy', b: [-8, 2.6, -8], f: () => dist(-8, 2.6, -8) < 1.9 ? 1 : 0 },
    { t: 'Turn to find the next one', d: () => 'Point the nose with ' + h('yaw') + ', then fly forward. It is on your right.', m: 'easy', b: [14, 2.6, -14], f: () => dist(14, 2.6, -14) < 1.9 ? 1 : 0 },
    { t: 'Now you hold the height', d: () => 'Angle mode. You work the height with ' + h('thr') + '. Stay between 5 and 40 ft for 6 seconds.', m: 'angle', f: dt => stay(drone.p[1] > 1.5 && drone.p[1] < 12 && drone.armed, dt, 6) },
    { t: 'Ring, in angle mode', d: () => 'Leaning forward costs lift, so add a little throttle.', m: 'angle', b: [34, 4, -20], f: () => dist(34, 4, -20) < 2 ? 1 : 0 },
    { t: 'Climb for some room', d: () => 'Get above 65 ft.', m: 'angle', f: () => drone.p[1] / 20 },
    { t: 'Acro: one full roll', d: () => 'It no longer levels itself. Add throttle, hold ' + h('roll') + ' all the way round, then let go.', m: 'acro', f: dt => { spun = drone.armed ? spun - drone.w[2] * dt : 0; if (drone.ground) spun = 0; return Math.min(.99, Math.abs(spun) / 5.9) + (Math.abs(spun) > 5.9 && drone.M[4] > .75 ? .1 : 0); } },
    { t: 'You can fly', d: () => 'Practise in Angle, then swap to Acro when it feels slow. Open the menu to pick a map.', m: 'angle', f: () => 0 },
  ];
  function setLesson(i) { lesson = i; hold = spun = 0; const L = LESSONS[i]; setMode(L.m); world.beacon.visible = !!L.b; if (L.b) { world.beacon.position.set(...L.b); } $('#tip').hidden = false; $('#tip b').textContent = L.t; }
  function school(dt) { const L = LESSONS[lesson], f = clamp(L.f(dt), 0, 1); $('#tip span').textContent = L.d(); $('#tip i').style.setProperty('--p', f * 100 + '%'); if (L.b) world.beacon.lookAt(drone.p[0], drone.p[1], drone.p[2]); if (f >= 1) { chime(0); if (!drone.ground) home = [drone.p[0], drone.p[2], 0]; setLesson(lesson + 1); } }

  // ---------- sound ----------
  let ac, eng = [], wind, master, noiseBuf;
  function audio() { if (ac) { ac.resume(); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
    for (let i = 0; i < 4; i++) { const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), v = ac.createGain(); o.type = 'sawtooth'; o2.type = 'triangle'; f.type = 'lowpass'; v.gain.value = 0; o.connect(f); o2.connect(f); f.connect(v); v.connect(master); o.start(); o2.start(); eng.push([o, o2, f, v]); }
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = .5; const v = ac.createGain(); v.gain.value = 0; n.connect(f); f.connect(v); v.connect(master); n.start(); wind = [f, v]; }
  function sound() { if (!ac) return; const t = ac.currentTime, set = (p, v) => p.setTargetAtTime(v, t, .018); let vol = S.sound && state === 'fly' ? .55 : 0; if (S.cam === 2) vol *= clamp(12 / (cam.position.distanceTo(mesh.position) + 6), .05, 1); set(master.gain, vol);
    for (let i = 0; i < 4; i++) { const w = drone.rot[i], f = w / 6.283 * drone.q.blades, u = w / drone.wMax, e = eng[i]; set(e[0].frequency, Math.max(20, f * .5)); set(e[1].frequency, Math.max(20, f)); set(e[2].frequency, 500 + 4200 * u); set(e[3].gain, w < 30 ? 0 : .02 + .1 * u * u + .03 * u); } const v = speed(); set(wind[1].gain, Math.min(.3, v * v * .00028) + drone.dirty * .14); set(wind[0].frequency, 300 + v * 28); }
  function thud(k) { if (!ac || !S.sound) return; const n = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(), t = ac.currentTime; n.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = 900; v.gain.setValueAtTime(.8 * k, t); v.gain.exponentialRampToValueAtTime(.001, t + .25); n.connect(f); f.connect(v); v.connect(ac.destination); n.start(t, Math.random() * .5, .3); }
  function chime(big) { if (!ac || !S.sound) return; (big ? [660, 880, 1320] : [880]).forEach((f, i) => { const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + i * .09; o.frequency.value = f; v.gain.setValueAtTime(.12, t); v.gain.exponentialRampToValueAtTime(.001, t + .22); o.connect(v); v.connect(ac.destination); o.start(t); o.stop(t + .25); }); }

  // ---------- on-screen display ----------
  function txt(s, x, y, a = 'left', z = 16, col = '#fff') { g.font = `700 ${z}px "B612 Mono",monospace`; g.textAlign = a; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); }
  const V3 = new T.Vector3();
  function hud() {
    g.clearRect(0, 0, W, H); if (state !== 'fly') return; const d = drone, vpc = d.volts / d.q.cells, sp = speed() * (S.mph ? 2.237 : 3.6), agl = Math.max(0, d.p[1] - (world.startY ?? 0)), al = world.startY ? d.p[1] : d.p[1], tch = src === 'touch', L = 14, top = 30 + (parseFloat(getComputedStyle($('#bar')).top) - 10 || 0), by = tch ? H - SR() * 2 - 62 : H - 24, narrow = W < 620;
    if (world.map.kind === 'race' && lesson < 0) { txt(fmt(time), L, top + (narrow ? 44 : 0), 'left', 24); txt((best ? 'Best ' + fmt(best.t) : 'No best yet') + (world.map.laps && lap ? '  Lap ' + lap : ''), L, top + 22 + (narrow ? 44 : 0), 'left', 14); txt('Gate ' + Math.min(next + 1, world.gates.length) + '/' + world.gates.length, L, top + 42 + (narrow ? 44 : 0), 'left', 14); } else if (world.map.kind === 'free' && lesson < 0) txt('Gaps ' + found.length + '/' + world.gates.length, L, top + (narrow ? 44 : 0), 'left', 18);
    const low = vpc < 3.45; txt(vpc.toFixed(2) + ' V  ' + Math.max(0, d.amps).toFixed(d.q.cells > 1 ? 0 : 1) + ' A', L, by, 'left', 15, low ? '#ff8a6b' : '#fff'); txt(Math.round(d.soc * 100) + '%', L, by - 20, 'left', 15, d.soc < .15 ? '#ff8a6b' : '#fff');
    txt(Math.round(sp) + (S.mph ? ' mph' : ' km/h'), W - L, by - 20, 'right', 15); txt(S.mph ? Math.round(al * 3.281) + ' ft' : al.toFixed(1) + ' m', W - L, by, 'right', 15); if (!narrow || !tch) txt(d.g.toFixed(1) + ' g', W - L, by - 40, 'right', 15);
    if (d.dirty > .25 && !d.ground) txt('Propwash', W / 2, by - 8, 'center', 14, '#ffd36b');
    if (S.cam === 0) { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2 - 14, H / 2); g.lineTo(W / 2 - 5, H / 2); g.moveTo(W / 2 + 5, H / 2); g.lineTo(W / 2 + 14, H / 2); g.moveTo(W / 2, H / 2 - 5); g.lineTo(W / 2, H / 2 + 1); g.stroke(); }
    // pointer to the next gate or ring
    const q = lesson >= 0 ? (LESSONS[lesson].b && { x: LESSONS[lesson].b[0], cy: LESSONS[lesson].b[1], z: LESSONS[lesson].b[2] }) : world.map.kind === 'race' ? world.gates[next] : null;
    if (q) { V3.set(q.x, q.cy, q.z).applyMatrix4(cam.matrixWorldInverse); const back = V3.z > 0; let x, y; if (!back) { V3.applyMatrix4(cam.projectionMatrix); x = V3.x; y = V3.y; } else { x = V3.x; y = V3.y; const l = Math.hypot(x, y) || 1; x = x / l * 9; y = y / l * 9; } if (back || Math.abs(x) > .93 || Math.abs(y) > .9) { const a = Math.atan2(y * H, x * W), r = Math.min(W, H) * .3, X = W / 2 + Math.cos(a) * r, Y = H / 2 - Math.sin(a) * r; g.save(); g.translate(X, Y); g.rotate(-a); g.beginPath(); g.moveTo(17, 0); g.lineTo(-9, 12); g.lineTo(-3, 0); g.lineTo(-9, -12); g.closePath(); g.fillStyle = '#7dffd0'; g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 3; g.stroke(); g.fill(); g.restore(); } }
    if (needLow && !crashT) { const st = src === 'touch' ? 'Push the left stick up' : src === 'pad' ? (S.mode !== 'easy' && pad && !padMap(pad).spring && !(air && seenLow) ? 'Lower the throttle to arm' : 'Raise the throttle') : 'Hold W'; if (lesson < 0) txt(st + (st[0] === 'L' ? '' : air ? ' to carry on' : ' to take off'), W / 2, H * .36, 'center', 17); } else if (msgT > 0) txt(msg, W / 2, H * .3, 'center', 19); else if (d.soc < .12) txt('Battery low, land or reset', W / 2, H * .3, 'center', 17, '#ff8a6b');
    if (tch || S.sticks) for (let i = 0; i < 2; i++) { const r = tch ? SR() : 30, P = tch ? SP(i) : [W / 2 + (i ? 42 : -42), H - 44], x = i ? c.roll : c.yaw, y = i ? c.pitch : c.thr * 2 - 1; g.beginPath(); g.arc(P[0], P[1], r, 0, 7); g.fillStyle = 'rgba(12,18,20,.3)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 1.5; g.stroke(); g.beginPath(); g.moveTo(P[0] - r, P[1]); g.lineTo(P[0] + r, P[1]); g.moveTo(P[0], P[1] - r); g.lineTo(P[0], P[1] + r); g.strokeStyle = 'rgba(255,255,255,.22)'; g.stroke(); const m = Math.max(1, Math.hypot(x, y)); g.beginPath(); g.arc(P[0] + x / m * r, P[1] - y / m * r, tch ? 21 : 6, 0, 7); g.fillStyle = tch ? 'rgba(255,255,255,.85)' : '#fff'; g.fill(); }
  }

  // ---------- frame ----------
  const qt = new T.Quaternion(), tiltQ = new T.Quaternion(), XA = new T.Vector3(1, 0, 0), chase = new T.Vector3(), look = new T.Vector3(); let chaseOn = -1, acc = 0, tPrev = 0, orbit = 0, frames = 0;
  let peekT = 0;
  function camera(dt) {
    const p = mesh.position, tan = Math.tan(S.fov / 2 * D2), wide = Math.max(1, W / H), vf = v => 2 * Math.atan(v) / D2;
    const peek = state !== 'fly' && performance.now() < peekT, view = peek ? 0 : S.cam;   // show the drone's own view while its camera is being set
    if (state !== 'fly' && !peek) { orbit += dt * .22; const land = W >= 760 || W > H, r = drone.a * (land ? 7.2 : 12); cam.fov = 42; cam.position.set(p.x + Math.sin(orbit + .7) * r, p.y + r * .3, p.z + Math.cos(orbit + .7) * r); cam.lookAt(p); if (land) cam.setViewOffset(W, H, -Math.min(430, W * .56) / 2, 0, W, H); else cam.setViewOffset(W, H, 0, H * .3, W, H); mesh.visible = true; }
    else { if (peek && !(W >= 760 || W > H)) cam.setViewOffset(W, H, 0, H * .3, W, H); else if (peek) cam.setViewOffset(W, H, -Math.min(430, W * .56) / 2, 0, W, H); else cam.clearViewOffset();
      if (view === 0) { cam.fov = vf(tan / wide); mesh.visible = false; cam.position.set(0, drone.a * .35, -drone.a * .7).applyQuaternion(mesh.quaternion).add(p); tiltQ.setFromAxisAngle(XA, S.tilt * (S.mode === 'easy' ? .3 : S.mode === 'angle' ? .6 : 1) * D2); cam.quaternion.copy(mesh.quaternion).multiply(tiltQ); }
      else if (view === 1) { mesh.visible = true; cam.fov = 70 * S.fov / 135; const k = Math.max(.35, drone.a / .0795), M = drone.M, l = Math.hypot(M[2], M[8]) || 1, sp = speed(); look.set(p.x + M[2] / l * 1.5 * k, p.y + .5 * k, p.z + M[8] / l * 1.5 * k); if (chaseOn !== 1) chase.copy(look); chase.x += drone.v[0] * dt; chase.y += drone.v[1] * dt; chase.z += drone.v[2] * dt; chase.lerp(look, 1 - Math.exp(-dt * 7)); chase.y = Math.max(chase.y, world.ground.at(chase.x, chase.z) + .15); cam.position.copy(chase); cam.lookAt(p.x, p.y + .1 * k, p.z); }
      else { mesh.visible = true; const s = world.map.start, d = cam.position.distanceTo(p); world.eye ? cam.position.set(...world.eye) : cam.position.set(s[0] - 1.5, (world.startY ?? world.ground.at(s[0], s[1] + 4)) + 1.7, s[1] + 4); cam.lookAt(p); cam.fov = clamp(1400 / (d + 12) * (drone.a / .0795 * .4 + .6), 8, 60); } }
    chaseOn = state === 'fly' ? S.cam : -1; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  }
  function tick(dt) {
    input(dt); if (SIMDEV.auto) SIMDEV.auto(c, drone); acc = Math.min(acc + dt, .06); const pa = state === 'menu' && flown; prev[0] = drone.p[0]; prev[1] = drone.p[1]; prev[2] = drone.p[2]; drone.impact = 0;
    while (acc >= .001) { acc -= .001; if (!pa && !(air && needLow)) drone.step(c, .001); }
    if (state === 'fly') {
      if (drone.impact > drone.q.tough) crash(); else if (drone.impact > 1.2) thud(Math.min(.8, drone.impact / 12));
      if (drone.armed && drone.ground && drone.M[4] < -.3 && speed() < 1) crash(); if (drone.soc <= .005 && drone.armed) { drone.armed = false; say('Battery empty. Reset for a fresh one', 4); }
      if (crashT > 0) { crashT -= dt; if (crashT <= 0) { crashT = 0; respawn(); } } else progress(dt); if (Math.hypot(drone.p[0] - (world.ground.cx || 0), drone.p[2] - (world.ground.cz || 0)) > (world.range || world.ground.s * .49) || drone.p[1] < -40) { say('Out of range', 2); respawn(); } msgT -= dt;
    }
    mesh.position.set(...drone.p); mesh.quaternion.set(...drone.quat); const run = drone.rot;
    const parked = state === 'menu' && !flown;   // show still blades until the first take-off
    mesh.props.forEach(([a, b], i) => { if (!parked) a.rotation.y += Math.min(run[i] * dt, 1.1) * [-1, 1, 1, -1][i]; a.visible = parked || run[i] < 500; b.visible = !parked && run[i] > 200; mesh.arrows[i].visible = S.arrows && S.cam === 1 && state === 'fly' && drone.T[i] > drone.q.T * .01; const l = Math.max(.001, drone.T[i] / drone.q.T * drone.a * 9); mesh.arrows[i].scale.y = l; mesh.arrows[i].position.y = drone.a * .3 + l / 2; });
    ghostMesh.visible = false; if (S.ghost && best && best.r && timing && state === 'fly' && lesson < 0) { const f = time / .05 - 1, i = Math.floor(f), A = best.r[i], B = best.r[i + 1]; if (A && B) { const u = f - i; ghostMesh.visible = true; ghostMesh.position.set(A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u); ghostMesh.quaternion.set(A[3], A[4], A[5], A[6]).slerp(qt.set(B[3], B[4], B[5], B[6]), u); } }
    const q = state === 'fly' && lesson < 0 && world.map.kind === 'race' && world.gates[next]; halo.visible = !!q; if (q) { halo.position.set(q.x, q.cy, q.z); halo.rotation.set(q.flat ? Math.PI / 2 : 0, q.flat ? 0 : q.yawR, 0); halo.scale.set(q.w * (q.ring ? .7 : 1), q.h * (q.ring ? .7 : 1), 1); halo.material.opacity = .16 + .08 * Math.sin(performance.now() / 180); }
    camera(dt); const L = world.light, sn = v => Math.round(v * 2) / 2; world.sky.position.copy(cam.position); if (world.update) world.update(performance.now() / 1000, mesh.position, cam);
    // phones redraw the shadow map only after flying a few metres
    if (R.shadowMap.autoUpdate || !shadowAt || shadowAt.distanceTo(mesh.position) > 7 * (world.unit || 1)) { shadowAt = (shadowAt || new T.Vector3()).copy(mesh.position); R.shadowMap.needsUpdate = true; L.target.position.set(sn(mesh.position.x), sn(mesh.position.y), sn(mesh.position.z)); if (world.sunAt) L.target.position.set(...world.sunAt); L.position.copy(L.target.position).addScaledVector(world.sun, world.sunDist || 120); }
    sound(); hud(); if (ctlOpen && ++frames % 3 === 0) bars();
  }
  function loop(t) {
    requestAnimationFrame(loop); if (!world || !drone || !$('#wait').hidden) { tPrev = t; return; } const raw = (t - tPrev) / 1000, dt = clamp(raw, .001, .06); tPrev = t; meter(t); govern(raw, t); tick(dt); paint();
  }

  // ---------- menu ----------
  let flown = false, ctlOpen = false;
  function pick(el, items, cur, fn) { el.innerHTML = items.map(([k, a, b]) => `<button data-k="${k}" aria-pressed="${k === cur}"><b>${a}</b><small>${b}</small></button>`).join(''); el.onclick = e => { const b = e.target.closest('button'); if (b) fn(b.dataset.k); }; }
  function draw() {
    pick($('#pMap'), Object.entries(WORLD.MAPS).filter(([k]) => LIVE.maps.includes(k)).map(([k, m]) => [k, m.name, m.text]), S.map, k => { if (k === S.map) return; const q = WORLD.MAPS[k].quad; if (q && S.quad !== q) { S.wasQuad = S.quad; S.quad = q; } else if (!q) { S.quad = S.wasQuad || (LIVE.quads.includes(S.quad) ? S.quad : LIVE.quads[0]); S.wasQuad = null; } S.map = k; flown = false; save(); draw(); load(); });
    pick($('#pMode'), Object.entries(MODES).map(([k, m]) => [k, ...m]), S.mode, k => setMode(k));
    pick($('#pQuad'), Object.entries(SIM.QUADS).filter(([k]) => LIVE.quads.includes(k)).map(([k, q]) => [k, q.name, q.note]), S.quad, k => { if (k === S.quad) return; S.quad = k; S.wasQuad = null; flown = false; save(); draw(); setDrone(); restart(); pose(); }); $('#go').textContent = flown ? 'Resume' : 'Fly';
    // with one choice there is nothing to pick, so say what it is instead
    const m = WORLD.MAPS[S.map], q = SIM.QUADS[S.quad]; $('#pMap').parentNode.hidden = LIVE.maps.length < 2; $('#pQuad').parentNode.hidden = LIVE.quads.length < 2; $('#school').hidden = !(LIVE.maps.includes('meadow') && LIVE.quads.includes('freestyle'));
    $('#now').hidden = LIVE.maps.length > 1 || LIVE.quads.length > 1; $('#now').innerHTML = `<b>${m.name}</b><br>${m.text}`; $('#nowq').hidden = $('#now').hidden; $('#nowq').innerHTML = `<b>${q.name}</b><br>${q.note}`;
  }
  const SL = [['Camera', 1], ['fov', 'Field of view (FOV)', 60, 150, 1, '°'], ['tilt', 'Camera tilt in Acro (less in the other modes)', 0, 60, 1, '°'], ['Stick feel (acro)', 1], ['center', 'Center sensitivity', 20, 400, 10, '°/s'], ['max', 'Max rate, roll and pitch', 200, 1200, 10, '°/s'], ['expo', 'Expo', 0, 1, .05, ''], ['yawMax', 'Max rate, yaw', 150, 900, 10, '°/s'], ['midHover', 'Shaped throttle (off = raw, like a radio)', 'b'], ['hoverAt', 'Throttle position that hovers', .2, .5, .01, ''], ['letGo', 'Angle: hold height when you let go of throttle', 'b'],
    ['The drone and the air', 1], ['massK', 'Weight', .6, 1.8, .05, '×'], ['dragK', 'Drag', .3, 2.5, .05, '×'], ['gravK', 'Gravity', .3, 1.5, .05, '×'], ['wind', 'Wind', 0, 10, .5, ' m/s'], ['propwash', 'Propwash', 0, 2, .1, '×'], ['damage', 'Prop damage from knocks', 'b'],
    ['Display and sound', 1], ['sound', 'Sound', 'b'], ['sticks', 'Show sticks', 'b'], ['arrows', 'Thrust arrows in chase view', 'b'], ['ghost', 'Ghost of best run', 'b'], ['mph', 'Miles and feet', 'b']];
  function drawTune() {
    $('#t-tune').innerHTML = SL.map(([k, n, a, b, s, u]) => n === 1 ? `<h2>${k}</h2>` + (k[0] === 'S' ? '<canvas id="curve"></canvas>' : '') : a === 'b' ? `<label class="row"><span>${n}</span><input type="checkbox" id="s-${k}" ${S[k] ? 'checked' : ''}></label>` : Array.isArray(a) ? `<label class="row"><span>${n}</span><select id="s-${k}">${a.map(([v, t]) => `<option value="${v}" ${S[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : `<label class="row"><span>${n}</span><output id="o-${k}"></output><input type="range" id="s-${k}" min="${a}" max="${b}" step="${s}" value="${S[k]}"></label>`).join('') + '<p style="margin-top:14px"><button class="plain" id="def">Back to defaults</button></p>'; vals();
    $('#def').onclick = () => { Object.assign(S, SIM.DEF, { tilt: 25, fov: 135 }); apply(); drawTune(); };
  }
  function vals() { for (const [k, n, a, b, s, u] of SL) if (typeof a === 'number') $('#o-' + k).textContent = +(+S[k]).toFixed(2) + u; const cv = $('#curve'), w = cv.clientWidth, d = 2; if (!w) return; cv.width = w * d; cv.height = 120 * d; const x = cv.getContext('2d'); x.scale(d, d); x.strokeStyle = '#c3cccd'; x.beginPath(); x.moveTo(0, 60); x.lineTo(w, 60); x.moveTo(w / 2, 0); x.lineTo(w / 2, 120); x.stroke(); x.strokeStyle = '#e8400f'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i <= 80; i++) { const t = i / 40 - 1, y = SIM.rate(t, S.center, S.max, S.expo) / 1200; x.lineTo((t + 1) / 2 * w, 60 - y * 56); } x.stroke(); x.fillStyle = '#566063'; x.font = '13px B612,sans-serif'; x.fillText('Roll speed', 8, 18); x.textAlign = 'right'; x.fillText('Stick', w - 8, 78); }
  function apply() { save(); Object.assign(drone.o, opts()); const s = { soc: drone.soc }; drone.setQuad(S.quad); drone.soc = s.soc; }
  $('#t-tune').addEventListener('input', e => { const k = e.target.id.slice(2), el = e.target; if (!(k in S)) return; S[k] = el.type === 'checkbox' ? +el.checked : el.type === 'range' ? +el.value : el.value; if (k === 'max' || k === 'center') S.max = Math.max(S.max, S.center); if (k === 'fov' || k === 'tilt') peekT = performance.now() + 2500; apply(); vals(); });
  function regfx() { save(); if (S.quality === 'auto') startAuto(); drawGfx(); if (!world || world.bk !== buildKey()) { flown = false; draw(); load(); } else applyGfx(); }
  function drawGfx() {
    pick($('#pGfx'), GTXT, S.quality, k => {
      if (k === 'auto') for (const m of LIVE.maps) for (const h of [0, ...RES.map(r => r[1])]) { store.set('auto.lite.' + m + rk(h), 0); for (const s of ['lite', 'full']) store.set('auto.at.' + m + s + rk(h), 99); } else if (k === S.quality) return;   // picking Auto again makes it start over
      S.quality = k; regfx();
    });
    pick($('#pRes'), [[0, 'Auto', 'Set by the detail level above.'], ...RES.map(([w, h]) => [h, `${w} × ${h}`, `${(w * h / 1e6).toFixed(1)} million pixels`])], S.res, k => { if (+k === S.res) return; S.res = +k; regfx(); });
  }
  $('#fpsOn').checked = !!S.fps; $('#fpsOn').onchange = e => { S.fps = +e.target.checked; save(); };
  let fN = 0, fT = 0;
  function meter(t) {
    fN++; if (t - fT < 500) return; const f = Math.round(fN * 1000 / (t - fT)); fN = 0; fT = t; $('#fps').hidden = !(S.fps && state === 'fly'); if (S.fps) $('#fps').textContent = f + ' fps';
    if (!$('#t-gfx').hidden) { const p = gfx().post, n = auto.scene === 'lite' ? auto.at ? 'medium' : 'low' : p >= 2 ? 'high' : p >= 1 ? 'high with fewer effects' : auto.at > 1 ? 'full scenery, no effects' : 'low'; $('#gfxNow').textContent = `Now: ${f} frames a second, picture ${R.domElement.width} × ${R.domElement.height}` + (S.quality === 'auto' ? `. Auto is at: ${n}.` : '.'); }
  }
  // Auto: step down when frames run late, and try a step up after a calm spell. Each try that fails makes the next wait longer.
  function govern(raw, t) {
    if (S.quality !== 'auto' || raw > .4) return; if (auto.skip > 0) { auto.skip--; return; }
    const a = auto, late = raw > a.lim; a.n++; if (raw > .030 && raw < .037) a.n33++; a.calm += raw; if (late) { a.slow++; if (a.slow > 6) a.calm = 0; } else a.slow = Math.max(0, a.slow - .1);
    const go = to => { a.at = to; a.slow = a.calm = a.n = a.n33 = 0; a.skip = 30; store.set('auto.at.' + S.map + a.scene + rk(), to); applyGfx(); };
    if (a.slow > 45) {
      // a phone saving power draws exactly 30 frames a second whatever we do: if two steps down change nothing, accept that rate and go back up
      if (a.lim < .03 && a.n33 > a.n * .9) { if (a.stuck === 0) a.from = a.at; if (++a.stuck > 2 || !a.at) { a.lim = .040; a.stuck = 0; return go(a.from); } } else a.stuck = 0;
      if (t - a.upT < 15000) a.wait = Math.min(a.wait * 3, 600);
      if (a.at > 0) go(a.at - 1); else { if (a.scene === 'full') store.set('auto.lite.' + S.map + rk(), 1); a.slow = 0; }   // still slow at the bottom: build the simple scenery next time
    } else if (a.calm > a.wait && a.at < a.L.length - 1) { if (state === 'fly' && a.L[a.at].post < 1 && a.L[a.at + 1].post >= 1) return; a.upT = t; go(a.at + 1); }   // turning the finishing passes on changes the colours, so only in the menu
  }

  function drawCtl() {
    const rows = a => '<table>' + a.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('') + '</table>';
    const radio = '<h2>Gamepad or radio</h2><div id="padbox"></div>' + (!LIVE.audio ? '' : '<h2>Radio by audio cable (iPhone)</h2><p class="mute">An iPhone can\'t read a radio over USB, but it can listen to one. It needs a cable from the radio\'s trainer (DSC) jack to a headset adapter\'s mic input, with parts that cut the voltage down. Never connect the two directly. Set the model\'s trainer mode to Slave/Jack.</p><p><button class="plain" id="aud"></button></p><p id="audst" role="status"></p>');
    $('#t-ctl').innerHTML = (touch ? '' : radio) + '<h2>Touch</h2><p class="mute">Left thumb: up and down is throttle, sideways turns. Right thumb: tilts the drone the way you push. Put your thumbs anywhere on their half of the screen. Outside Easy mode the throttle stays where you leave it.</p><h2>Keyboard</h2>' + rows([['Throttle', 'W  S'], ['Turn', 'A  D'], ['Tilt', 'Arrows'], ['Full stick', 'Shift'], ['Cut throttle', 'X'], ['Reset to last gate', 'R'], ['Restart run', 'T'], ['Camera', 'C'], ['Flight mode', 'M'], ['Menu', 'Esc']]) + (touch ? radio : ''); padBox(); if (LIVE.audio) $('#aud').onclick = () => { PPM.S.on ? PPM.stop() : PPM.start(); audBox(); }; audBox();
  }
  let padId, padBlocked; const safari = !touch && /safari/i.test(navigator.userAgent) && !/chrom|edg|android/i.test(navigator.userAgent);   // Safari hides a controller until a button is pressed; moving a stick doesn't count
  function padBox() { const el = $('#padbox'); if (!el) return; padId = pad && pad.id; padBlocked = blocked;
    if (blocked) { el.innerHTML = '<p class="mute">This page isn\'t allowed to read controllers here. Open <a href="https://jaredmellinger.com/drone-sim" target="_blank" rel="noopener">jaredmellinger.com/drone-sim</a> in Chrome or Edge on a computer.</p>'; return; }
    if (!pad && touch) { el.innerHTML = '<p class="mute">Nothing connected yet. Xbox and PlayStation pads: connect by Bluetooth and press a button. USB radios work on a computer, in Chrome or Edge.</p>'; return; }
    if (!pad) { el.innerHTML = (safari ? '<p><b>Using a radio? Open this page in Chrome or Edge.</b> Safari hides controllers until you press a button, and radio sticks don\'t count. To stay in Safari, unplug the radio and plug it back in with this page open.</p>' : '') + '<p class="mute">Nothing connected yet. Xbox and PlayStation pads: plug in and press a button.</p><p class="mute">RadioMaster, Jumper and other EdgeTX radios, on a computer: turn the radio on, connect a USB data cable (on the Pocket, the top port; the bottom one only charges), choose <b>USB Joystick (HID)</b> on the radio, then move a stick.</p>'; return; }
    const N = { thr: 'Throttle', yaw: 'Turn', pitch: 'Pitch', roll: 'Roll' }; el.innerHTML = '<p class="mute"></p>' + CH.map(k => `<div class="ch"><span>${N[k]}</span><i id="b-${k}"></i><button data-k="${k}">${learn && learn.k === k ? 'Move it' : 'Assign'}</button></div>`).join('') + `<div class="ch"><span>Reset</span><b id="rsName"></b><button data-k="reset">${learn && learn.k === 'reset' ? 'Press it' : 'Assign'}</button></div><label class="row"><span>Throttle springs to the middle</span><input type="checkbox" id="spring" ${padMap(pad).spring ? 'checked' : ''}></label><p class="mute">Wrong stick or direction? Tap Assign, then push that stick fully up (throttle, pitch) or right (turn, roll).</p><p class="mute">${pad.mapping === 'standard' ? 'To move Reset, tap Assign, then press the button you want.' : 'Reset starts on channel 5, the usual arm switch, and flipping it either way resets. It should say "pressed" above when you flip it. If it doesn\'t, add the switch to channel 5 on the radio\'s Mixes page, or tap Assign and flip another switch.'}</p>`; el.querySelector('p').textContent = pad.id.slice(0, 50);
    el.onclick = e => { const k = e.target.dataset.k; if (k) { learn = { k, base: [...pad.axes], btns: pad.buttons.map(b => b.pressed) }; padBox(); } }; $('#spring').onchange = e => { S.pads = Object.assign({}, S.pads, { [pad.id]: Object.assign({}, padMap(pad), { spring: e.target.checked }) }); save(); }; }
  function audBox() {
    const A = PPM.S, b = $('#aud'), p = $('#audst'); if (!b) return; const say = (e, t) => { if (e.textContent !== t) e.textContent = t; };
    say(b, A.on ? 'Stop listening' : 'Listen for a radio'); b.disabled = A.state === 'asking';
    say(p, A.state === 'off' ? 'Your browser will ask to use the microphone. The sound stays on your device.' : A.state === 'asking' ? 'Waiting for permission…' : A.state === 'denied' ? 'The microphone is blocked here. Open jaredmellinger.com/drone-sim in Safari and allow the microphone.' : A.state === 'none' ? 'No microphone input found.' : A.state === 'failed' ? 'Could not start the microphone. Try again.'
      : PPM.pad() ? `Radio signal found: ${A.n} channels, ${A.hz} updates a second. The bars above should follow the sticks.` : A.level < .008 ? 'Listening, but it is silent. Check the cable, and that the trainer mode is Slave/Jack.' : 'Hearing sound, but not a radio signal. This may be the phone\'s own microphone, or the signal may be too strong or too weak.');
  }
  function bars() { audBox(); if ((pad && pad.id) !== padId || blocked !== padBlocked) padBox(); if (!pad) return; const m = padMap(pad), n = $('#rsName'), nt = resetName(pad) + (performance.now() - sw.t < 700 ? ': pressed' : ''); if (n && n.textContent !== nt) n.textContent = nt; for (const k of CH) { const e = $('#b-' + k); e && e.style.setProperty('--v', ((pad.axes[m[k][0]] || 0) * m[k][1] + 1) / 2); } }
  $('nav').onclick = e => { const t = e.target.dataset.t; if (!t) return; for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-selected', b.dataset.t === t); for (const k of ['fly', 'tune', 'gfx', 'ctl', 'phy']) $('#t-' + k).hidden = k !== t; ctlOpen = t === 'ctl'; if (t === 'tune') vals(); };
  function show() { state = 'fly'; $('#menu').hidden = true; $('#bar').hidden = false; $('#bMode').textContent = MODES[S.mode][0]; audio(); document.activeElement && document.activeElement.blur(); sticks[0].id = sticks[1].id = null; }
  function resume() { show(); $('#tip').hidden = lesson < 0; }
  function menu() { state = 'menu'; flown = true; $('#menu').hidden = false; $('#bar').hidden = true; $('#tip').hidden = true; for (const k in K) delete K[k]; draw(); }
  $('#go').onclick = () => { if (flown) return resume(); lesson = -1; world.beacon.visible = false; restart(); flown = true; show(); $('#tip').hidden = true; };
  $('#school').onclick = () => { const go = () => { S.quad = 'freestyle'; setDrone(); restart(); show(); flown = true; setLesson(0); respawn(); }; if (S.map !== 'meadow') { S.map = 'meadow'; load(go); } else go(); };
  $('#bMode').onclick = cycle; $('#bCam').onclick = view; $('#bReset').onclick = reset; $('#bAgain').onclick = again; $('#bMenu').onclick = menu;
  addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'fly') menu(); if (document.hidden && ac) ac.suspend(); });
  window.SIMDEV = { cam, R, gfx, auto_: auto, govern, fov: () => cam.fov, info: () => Object.assign({}, R.info.render), get d() { return drone; }, get w() { return world; }, S, c, tick, render: () => paint(), get next() { return next; }, get lesson() { return lesson; }, get time() { return time; }, held: v => { held = v; }, K, get st() { return { state, needLow, crashT, found, best, last, lap }; } };
  draw(); drawTune(); drawGfx(); drawCtl(); load(); requestAnimationFrame(loop);
}
