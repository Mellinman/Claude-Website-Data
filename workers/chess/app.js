const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('pc.' + k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { v === null ? localStorage.removeItem('pc.' + k) : localStorage.setItem('pc.' + k, JSON.stringify(v)); } catch {} };
const { other, side } = E, SIDE = { w: 'White', b: 'Black' };

// ---- Pieces: one outline each, coloured and shaded per side ----
const SHAPE = {
  p: 'M22.5 7.5a6.3 6.3 0 0 1 4.3 10.9h1.7q1.5 0 1.5 1.5t-1.5 1.5h-2q.8 7.5 5.5 11 2.5 1.8 2.5 5.1v1.5h-24v-1.5q0-3.3 2.5-5.1 4.7-3.5 5.5-11h-2q-1.5 0-1.5-1.5t1.5-1.5h1.7a6.3 6.3 0 0 1 4.3-10.9z',
  r: 'M11 8h5v3.5h4V8h5v3.5h4V8h5v8.5l-3.5 3 1 11.5 3 2.5V35h2v4.5h-28V35h2v-1.5l3-2.5 1-11.5-3.5-3z',
  b: 'M22.5 5a2.8 2.8 0 0 1 1.7 5q6.8 5 6.8 11 0 3.5-3 6h1.5v3h-2q.8 3 4.5 4.5 3 1.2 3 4v1h-25v-1q0-2.8 3-4 3.7-1.5 4.5-4.5h-2v-3H17q-3-2.5-3-6 0-6 6.8-11a2.8 2.8 0 0 1 1.7-5z',
  n: 'M11 39.5V37q0-5 5-9 3.5-2.8 4-5.5-3 2.2-6.5 2.7l-2.8 3q-1.4 1.3-3 .3L6.300 27.500q-1.300-1.300-.3-3.500l4.500-8q.5-3.500 3-5.700L13 5.500l5 2.300 2.500-3 1.500 3.700Q32.500 10 34.500 23q1 8 .5 16.500z',
  q: 'M7 13.500l6 9.500 1.700-13.500 5 12.500 2.800-14 2.800 14 5-12.500L32 23l6-9.500-4.500 17L35 35v4.500H10V35l1.500-4.500z',
  k: 'M21 4h3v3h3v3h-3v3.200q2.300.8 3 3.800 3-2.500 6.500-2.500 5.500 0 5.500 6 0 5-5.500 10L35 35v4.500H10V35l1.500-4.500Q6 25.500 6 20.500q0-6 5.500-6 3.500 0 6.500 2.500.7-3 3-3.800V10h-3V7h3z',
};
const MORE = {
  p: '', r: '<path class="l" d="M14.500 19.500h16M13.500 31h18"/>', b: '<path class="l" d="M24.500 14l-4 6M17 27h11"/>',
  n: '<circle class="e" cx="16" cy="15" r="1.500"/><circle class="e" cx="9" cy="25" r=".9"/><path class="l" d="M24 13q5 5 5.500 14"/>',
  q: '<path class="l" d="M11.500 30.500h22M10 35h25"/>' + [[7, 13], [14.7, 9], [22.5, 7.5], [30.3, 9], [38, 13]].map(([x, y]) => `<circle class="o" cx="${x}" cy="${y}" r="2.300"/>`).join(''),
  k: '<path class="l" d="M11.500 30.500h22M10 35h25M22.500 18v8"/>',
};
document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute"><style>.W{--f:#f9f9f9;--s:#8a8683;--d:#00000018}.B{--f:#5c5956;--s:#2f2d2b;--d:#00000038}.o{fill:var(--f);stroke:var(--s);stroke-width:1.300;stroke-linejoin:round}.l{fill:none;stroke:var(--s);stroke-width:1.200;stroke-linecap:round}.e{fill:var(--s)}</style><defs>${Object.entries(SHAPE).map(([k, d]) => `<clipPath id="c-${k}"><path d="${d}"/></clipPath>`).join('')}</defs></svg>`);
const piece = p => { const k = p.toLowerCase(); return `<svg viewBox="3 3 39 39" class="${side(p) === 'w' ? 'W' : 'B'}" aria-hidden="true"><path class="o" d="${SHAPE[k]}"/><path d="M26 0h19v45H29q1-22-3-45z" fill="var(--d)" clip-path="url(#c-${k})"/>${MORE[k]}</svg>`; };
const icon = d => `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="${d}"/></svg>`;
const I = { back: icon('M15 5l-7 7 7 7'), fwd: icon('M9 5l7 7-7 7'), menu: icon('M4 6h16M4 12h16M4 18h16'), flip: icon('M7 4v16M7 4L3 8M7 4l4 4M17 20V4M17 20l4-4M17 20l-4-4'), undo: icon('M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3'), phone: icon('M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2'), key: icon('M4 7h16v10H4zM8 12h.01M12 12h.01M16 12h.01') };

// ---- Sound, dialogs ----
let ac, sound = load('sound', true);
function knock(kind) {
  if (!sound) return;
  try {
    ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume();
    const hit = (at, f, v) => {
      const n = ac.sampleRate * .07 | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 9);
      const s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = b; l.type = 'bandpass'; l.frequency.value = f; l.Q.value = 1.4; g.gain.value = v;
      s.connect(l).connect(g).connect(ac.destination); s.start(ac.currentTime + at);
    };
    hit(0, kind === 'x' ? 1900 : 900, 1.6);
    if (kind === 'x') hit(.035, 1100, 1.2);
    if (kind === '+') hit(.08, 2200, 1.4);
    if (kind === 'end') { hit(.14, 700, 1.4); hit(.28, 500, 1.4); }
  } catch {}
}
let closer = null;
function sheet(html, center, onClose) {
  $('sheet').className = center ? 'c' : ''; $('sheet').hidden = false; closer = onClose || null;
  $('sheet').firstElementChild.innerHTML = html;
}
function close() { $('sheet').hidden = true; const c = closer; closer = null; c?.(); }
$('sheet').onclick = e => { if (e.target === $('sheet')) close(); };
addEventListener('keydown', e => { if (e.key === 'Escape') close(); else if (G && !e.target.matches('input')) { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); } });
let tt; function toast(s) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 2200); }
const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
const seg = (id, opts, val) => `<div class="seg" id="${id}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(val)}">${l}</button>`).join('')}</div>`;
const pick = id => $(id).querySelector('[aria-pressed=true]').dataset.v;
$('sheet').addEventListener('click', e => { const b = e.target.closest('.seg button'); if (b) for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); });
const TIMES = [['0|0', 'No clock'], ['1|0', '1 min'], ['3|0', '3 min'], ['3|2', '3 | 2'], ['5|0', '5 min'], ['10|0', '10 min'], ['15|10', '15 | 10'], ['30|0', '30 min']];
const tcName = (m, i) => m ? i ? `${m} | ${i}` : `${m} min` : 'No clock';

// ---- Identity. The random id is what lets a phone take back its own seat. ----
let me = load('id', ''); if (!me) { me = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); save('id', me); }
const myName = () => load('name', '');

// ---- Screens ----
let G = null; // the open game: { mode, e (engine game), view, flip, clk, res, ... }
const BASE = '/chess', here = () => location.pathname.slice(BASE.length) || '/';
const go = p => { history.pushState(null, '', BASE + (p === '/' ? '' : p)); route(); };
addEventListener('popstate', route);
function leave() { sock.stop(); clearTimeout(flipT); G = null; close(); lock(false); }
function route() {
  leave();
  const m = here().match(/^\/g\/(\w{6})$/);
  if (m) return openOnline(m[1].toUpperCase());
  if (here() === '/local' && load('local')) return openLocal();
  if (here() !== '/') history.replaceState(null, '', BASE);
  home();
}
const START = E.start().b;
function home() {
  const l = load('local'), on = load('games', []);
  $('app').innerHTML = `<header><a class="back" href="/simulators" aria-label="Back to Simulators">${I.back}</a>${piece('P')}Pocket Chess</header><div class="home">
    <div class="art bd">${START.map((p, i) => p === '.' ? '' : `<div style="position:absolute;width:12.5%;height:12.5%;left:${(i & 7) * 12.5}%;top:${(i >> 3) * 12.5}%">${piece(p)}</div>`).join('')}</div>
    <button class="btn" id="h1">${piece('N')}Play a friend online</button>
    <button class="btn g" id="h2">${I.phone}Play on this phone</button>
    <button class="btn g sm" id="h3">Join with a code</button>
    ${l ? `<button class="card" id="h4">${piece('K')}<span><b>${esc(l.names.w)} vs ${esc(l.names.b)}</b><small>This phone, ${l.res ? 'finished' : 'move ' + ((l.mv.length >> 1) + 1)}</small></span>${I.fwd}</button>` : ''}
    ${on.map(g => `<button class="card" data-g="${esc(g.code)}">${piece('q')}<span><b>${g.vs ? 'vs ' + esc(g.vs) : 'Waiting for opponent'}</b><small>Online, code ${esc(g.code)}</small></span>${I.fwd}</button>`).join('')}</div>`;
  $('h1').onclick = newOnline; $('h2').onclick = newLocal; $('h3').onclick = () => join();
  on.length && document.querySelectorAll('[data-g]').forEach(b => b.onclick = () => go('/g/' + b.dataset.g));
  if (l) $('h4').onclick = () => go('/local');
}

// ---- Two players, one phone ----
function newLocal() {
  const o = load('localSet', { tc: '10|0', turn: 'flip', w: 'White', b: 'Black' });
  sheet(`<h2>Play on this phone</h2><div class="two"><label>White<input id="nw" maxlength="20" value="${esc(o.w)}"></label><label>Black<input id="nb" maxlength="20" value="${esc(o.b)}"></label></div>
    <div class="lb">Time each</div>${seg('tc', TIMES, o.tc)}<div class="lb">Board</div>${seg('tn', [['flip', 'Turns each move'], ['table', 'Face to face'], ['fixed', 'Stays still']], o.turn)}
    <button class="btn" id="go">Play</button>`);
  on('go', () => {
    const s = { tc: pick('tc'), turn: pick('tn'), w: $('nw').value.trim() || 'White', b: $('nb').value.trim() || 'Black' };
    save('localSet', s);
    startLocal(s);
  });
}
function startLocal(s) {
  const [min, inc] = s.tc.split('|').map(Number);
  save('local', { mv: [], min, inc, turn: s.turn, names: { w: s.w, b: s.b }, clk: { w: min * 6e4, b: min * 6e4 }, hist: [], res: null, set: s });
  go('/local');
}
function openLocal() {
  const l = load('local'), e = E.game(l.mv);
  G = { ...l, mode: 'local', e, view: e.pos.length - 1, at: Date.now(), run: !!(l.min && l.mv.length && !l.res) };
  G.flip = G.turn === 'flip' && !G.res && cur().t === 'b';
  shell();
}
const saveLocal = () => save('local', { mv: G.e.mv, min: G.min, inc: G.inc, turn: G.turn, names: G.names, clk: left(), hist: G.hist, res: G.res, set: G.set });
let flipT;
function endLocal(res) { G.clk = left(); G.run = false; G.res = res; saveLocal(); draw(); knock('end'); clearTimeout(flipT); setTimeout(result, 500); }

// ---- Online ----
function newOnline() {
  const o = load('onSet', { tc: '10|0', c: 'r' });
  sheet(`<h2>Play a friend online</h2><label>Your name<input id="nm" maxlength="20" value="${esc(myName())}" placeholder="Guest"></label><div class="lb">Time each</div>${seg('tc', TIMES, o.tc)}
    <div class="lb">You play</div>${seg('cl', [['w', 'White'], ['r', 'Random'], ['b', 'Black']], o.c)}<p class="err" id="er" hidden></p><button class="btn" id="go">Create game</button>`);
  on('go', async () => {
    const tc = pick('tc'), c = pick('cl'), [min, inc] = tc.split('|').map(Number);
    save('name', $('nm').value.trim()); save('onSet', { tc, c });
    $('go').disabled = true; $('er').hidden = true;
    try {
      const r = await api(BASE + '/api/new', { method: 'POST', body: JSON.stringify({ id: me, name: myName(), min, inc, color: c }) });
      if (!r.code) throw 0;
      remember(r.code, ''); go('/g/' + r.code);
    } catch { if ($('er')) { $('er').hidden = false; $('er').textContent = 'Couldn’t reach the server. Check your connection and try again.'; $('go').disabled = false; } }
  });
}
async function api(u, o) { const r = await fetch(u, o); if (r.status === 401) { location.reload(); } return r.json(); }
const remember = (code, vs) => save('games', [{ code, vs }, ...load('games', []).filter(g => g.code !== code)].slice(0, 6));
const forget = code => save('games', load('games', []).filter(g => g.code !== code));
function join() {
  sheet(`<h2>Join with a code</h2><input id="jc" maxlength="6" autocomplete="off" autocapitalize="characters" aria-label="Game code" placeholder="ABC234"><button class="btn" id="go">Find game</button>`);
  $('jc').focus();
  const f = () => { const c = $('jc').value.trim().toUpperCase(); if (/^[A-Z0-9]{6}$/.test(c)) go('/g/' + c); else toast('Codes have 6 letters and numbers'); };
  on('go', f); $('jc').onkeydown = e => { if (e.key === 'Enter') f(); };
}
async function openOnline(code) {
  if (load('games', []).some(g => g.code === code)) return connect(code);
  home();
  let r; try { r = await api(BASE + '/api/game/' + code); } catch { sheet('<h2>You’re offline</h2><p>Connect to the internet, then open the game again.</p><button class="btn" id="go">Try again</button>', true); return on('go', route); }
  if (here() !== '/g/' + code) return;
  if (!r.ok) { sheet(`<h2>Game not found</h2><p>No game uses the code ${esc(code)}. It may have expired.</p><button class="btn" id="go">OK</button>`, true); return on('go', () => go('/')); }
  sheet(`<h2>${r.full ? 'This game is full' : esc(r.host) + ' wants to play'}</h2><p>${tcName(r.min, r.inc)}${r.full ? '' : `, you play ${SIDE[r.color]}`}</p>
    ${r.full ? '' : `<label style="text-align:left">Your name<input id="nm" maxlength="20" value="${esc(myName())}" placeholder="Guest"></label>`}<button class="btn" id="go">${r.full ? 'Watch' : 'Join game'}</button>`, true);
  on('go', () => { if (!r.full) { save('name', $('nm').value.trim()); remember(code, r.host); } connect(code); });
}
function connect(code) {
  close();
  G = { mode: 'online', code, e: E.game(), view: 0, flip: false, clk: { w: 0, b: 0 }, at: Date.now(), res: null, n: 0, you: null, wait: true };
  shell(); sock.start(code);
}
const sock = {
  start(code) { this.stop(); this.code = code; this.open(); this.t = setInterval(() => this.beat(), 5000); },
  stop() { clearInterval(this.t); clearTimeout(this.r); this.code = null; const w = this.ws; this.ws = null; w?.close(); },
  open() {
    clearTimeout(this.r); const old = this.ws; this.ws = null; old?.close(); if (!this.code) return;
    const ws = this.ws = new WebSocket(`${location.protocol === 'http:' ? 'ws' : 'wss'}://${location.host}${BASE}/ws/${this.code}`);
    this.seen = Date.now();
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hi', id: me, name: myName() }));
    ws.onmessage = m => { if (this.ws !== ws) return; this.seen = Date.now(); if (m.data !== 'pong') sync(JSON.parse(m.data)); };
    ws.onclose = e => {
      if (this.ws !== ws) return;
      this.ws = null; if (!G) return;
      if (e.code === 4004) { forget(G.code); this.stop(); sheet('<h2>Game not found</h2><p>This game has expired.</p><button class="btn" id="go">OK</button>', true); return on('go', () => go('/')); }
      G.lost = true; draw(); this.r = setTimeout(() => this.open(), 1500);
    };
  },
  beat() { const w = this.ws; if (!w) return; if (Date.now() - this.seen > 12000) return this.open(); if (w.readyState === 1) w.send('ping'); },
  send(o) { if (this.ws?.readyState === 1) { this.ws.send(JSON.stringify({ ...o, n: G.n })); return true; } toast('Reconnecting, try again in a moment'); return false; },
};
addEventListener('visibilitychange', () => { if (!document.hidden && G) { if (G.mode === 'online' && sock.code) sock.open(); lock(true); tick(); } });
function sync(s) {
  if (!G || G.mode !== 'online') return;
  const first = G.wait, fresh = s.n !== G.n, had = G.e.mv, was = G.res;
  const atEnd = G.view === G.e.pos.length - 1;
  if (fresh || s.mv.join() !== had.join()) {
    const grew = !fresh && s.mv.length > had.length;
    G.e = E.game(s.mv);
    if (atEnd || fresh || !grew) G.view = G.e.pos.length - 1;
    G.sel = -1; G.pro = null;
    if (!first && grew) sayMove();
    if (fresh && !first) { close(); toast(`New game: you play ${SIDE[s.you] || 'nobody'}`); }
  }
  if (first || fresh || G.you !== s.you) G.flip = s.you === 'b';
  Object.assign(G, { n: s.n, you: s.you, clk: s.clk, run: s.run, at: Date.now(), res: s.res, offer: s.draw, re: s.re, min: s.min, inc: s.inc, wait: false, lost: false, pl: { w: s.w, b: s.b }, names: { w: s.w?.n || 'Waiting…', b: s.b?.n || 'Waiting…' } });
  if (s.you !== 'x') { const o = s[other(s.you)]?.n || ''; if (load('games', []).find(g => g.code === s.code)?.vs !== o) remember(s.code, o); }
  const empty = !s.w || !s.b;
  if (empty && s.you !== 'x') invite(); else if (G.inviting) { G.inviting = false; close(); knock('+'); toast('Your opponent joined'); }
  draw();
  if (s.res && !was) { if (!first) knock('end'); setTimeout(result, first ? 0 : 500); }
  else if (s.res && G.shown) result();
}
function invite() {
  if (G.inviting) return; G.inviting = true;
  const link = location.origin + BASE + '/g/' + G.code;
  sheet(`<h2>Invite your friend</h2><p>Send the link, or read them this code. They’ll need the app password too.</p><div class="code">${esc(G.code)}</div><button class="btn" id="go">Send link</button><button class="btn g sm" id="cp">Copy link</button><p>${tcName(G.min, G.inc)}. The game starts when they join.</p><button class="btn g sm" id="lv">Back to home</button>`, true, () => { if (G) G.inviting = false; });
  const copy = () => navigator.clipboard.writeText(link).then(() => toast('Link copied'), () => toast(link));
  on('cp', copy); on('lv', () => go('/')); on('go', () => navigator.share ? navigator.share({ title: 'Pocket Chess', text: 'Play me at chess', url: link }).catch(() => {}) : copy());
}

// ---- The game screen ----
const cur = () => G.e.pos.at(-1);
const left = () => { const c = { ...G.clk }; if (G.run) { const t = cur().t; c[t] = Math.max(0, c[t] - (Date.now() - G.at)); } return c; };
const vis = s => G.flip ? 63 - s : s;
const place = (el, s) => { el.style.transform = `translate(${(vis(s) & 7) * 100}%,${(vis(s) >> 3) * 100}%)`; };
function shell() {
  close();
  $('app').innerHTML = `<header><button class="back" id="bk" aria-label="Home">${I.back}</button>${piece('P')}Pocket Chess</header><div id="game"><div class="moves" id="mv"></div><div id="nt"></div><div class="mid"><div class="pl" id="p1"></div><div id="board" class="bd"></div><div class="pl" id="p2"></div></div>
    <nav><button id="n1">${I.menu}Options</button><button id="n2">${G.mode === 'local' ? I.undo + 'Undo' : I.flip + 'Flip'}</button><button id="n3">${I.back}Back</button><button id="n4">${I.fwd}Forward</button></nav></div>`;
  G.els = new Map(); G.sel = -1;
  on('bk', () => go('/')); on('n1', options); on('n3', () => step(-1)); on('n4', () => step(1));
  on('n2', () => G.mode === 'local' ? undo() : (G.flip = !G.flip, draw()));
  $('mv').onclick = e => { const b = e.target.closest('button'); if (b) { G.view = +b.dataset.i; draw(); } };
  const b = $('board'); b.onpointerdown = down; b.onpointermove = drag; b.onpointerup = up; b.onpointercancel = () => { G.dg = null; draw(); };
  draw(); lock(true);
  if (G.mode === 'local' && G.res) result();
}
function step(d) { const v = G.view + d; if (v < 0 || v >= G.e.pos.length) return; G.view = v; G.sel = -1; G.pro = null; draw(); }
const mine = () => G.view === G.e.pos.length - 1 && !G.res && !G.wait && (G.mode === 'local' || (G.you === cur().t && G.pl.w && G.pl.b));
function draw() {
  if (!G) return;
  const b = $('board'), p = G.e.pos[G.view], u = G.e.mv[G.view - 1], table = G.mode === 'local' && G.turn === 'table';
  // Squares: last move, selection, check, hints
  let h = '';
  const mark = (s, c) => h += `<i class="mk ${c}" style="transform:translate(${(vis(s) & 7) * 100}%,${(vis(s) >> 3) * 100}%)"></i>`;
  if (u) { mark(E.sq(u), 'hl'); mark(E.sq(u.slice(2)), 'hl'); }
  if (G.sel >= 0) mark(G.sel, 'hl');
  if (E.check(p)) mark(p.b.indexOf(p.t === 'w' ? 'K' : 'k'), 'ch');
  if (G.sel >= 0) for (const s of new Set(G.e.legal.filter(m => m.f === G.sel).map(m => m.t))) mark(s, p.b[s] !== '.' ? 'ring' : 'dot');
  if (G.dg?.on && G.dg.to >= 0) mark(G.dg.to, 'over');
  for (let i = 0; i < 8; i++) {
    const n = G.flip ? 7 - i : i;
    h += `<i class="mk co" style="font-style:normal;left:1%;top:${i * 12.5 + 1}%;color:${i % 2 ? '#ebecd0' : '#739552'}">${8 - n}</i><i class="mk co" style="font-style:normal;left:auto;top:auto;bottom:1%;right:${(7 - i) * 12.5 + 1}%;color:${i % 2 ? '#739552' : '#ebecd0'}">${'abcdefgh'[n]}</i>`;
  }
  b.querySelectorAll('.mk,.pro').forEach(x => x.remove());
  b.insertAdjacentHTML('afterbegin', h);
  // Pieces: keep the ones that stayed, slide the ones that moved
  const next = new Map(), need = [], spare = [];
  p.b.forEach((c, s) => { if (c === '.') return; const e = G.els.get(s); if (e?.c === c) { next.set(s, e); G.els.delete(s); } else need.push([s, c]); });
  G.els.forEach((e, s) => spare.push([s, e]));
  for (const [s, c] of need) {
    spare.sort((x, y) => Math.hypot((x[0] & 7) - (s & 7), (x[0] >> 3) - (s >> 3)) - Math.hypot((y[0] & 7) - (s & 7), (y[0] >> 3) - (s >> 3)));
    const i = spare.findIndex(([, e]) => e.c === c);
    if (i >= 0) next.set(s, spare.splice(i, 1)[0][1]);
    else { const el = document.createElement('div'); el.className = 'pc'; el.innerHTML = piece(c); place(el, s); b.append(el); next.set(s, { c, el }); }
  }
  spare.forEach(([, e]) => e.el.remove());
  G.els = next;
  next.forEach((e, s) => { e.el.classList.toggle('turned', table && side(e.c) === (G.flip ? 'w' : 'b')); if (!(G.dg?.on && G.dg.f === s)) { e.el.classList.remove('drag'); place(e.el, s); } });
  if (G.pro) {
    const t = cur().t, up = vis(G.pro.t) >> 3 === 0, col = vis(G.pro.t) & 7, el = document.createElement('div');
    el.className = 'pro' + (table && t === (G.flip ? 'w' : 'b') ? ' turned' : ''); el.style.cssText = `left:${col * 12.5}%;top:${up ? 0 : 50}%`;
    el.innerHTML = (up ? 'qnrb' : 'brnq').split('').map(k => `<button data-k="${k}" aria-label="${{ q: 'Queen', n: 'Knight', r: 'Rook', b: 'Bishop' }[k]}">${piece(t === 'w' ? k.toUpperCase() : k)}</button>`).join('');
    // The rotated wrapper would flip the order too, so only the pictures turn.
    el.style.transform = 'none'; b.append(el);
  }
  // Moves, players, notices, buttons
  $('mv').innerHTML = G.e.san.map((s, i) => `${i % 2 ? '' : `<i>${i / 2 + 1}.</i>`}<button data-i="${i + 1}" class="${i + 1 === G.view ? 'on' : ''}">${s}</button>`).join('') || (G.wait ? 'Connecting…' : 'White to move');
  const o = $('mv').querySelector('.on'); if (o) $('mv').scrollLeft = o.offsetLeft - $('mv').clientWidth / 2;
  const bottom = G.flip ? 'b' : 'w';
  for (const [id, c] of [['p1', other(bottom)], ['p2', bottom]]) {
    const V = { p: 1, n: 3, b: 3, r: 5, q: 9 }, full = { p: 8, n: 2, b: 2, r: 2, q: 1 }, cnt = (k, w) => p.b.filter(x => x === (w === 'w' ? k.toUpperCase() : k)).length;
    const diff = Object.keys(V).reduce((n, k) => n + V[k] * (cnt(k, c) - cnt(k, other(c))), 0);
    const cap = Object.keys(V).map(k => piece(c === 'w' ? k : k.toUpperCase()).repeat(Math.max(0, full[k] - cnt(k, other(c))))).join('');
    const st = G.mode === 'online' && G.pl?.[c] ? (G.pl[c].on ? 'onl' : 'off') : '';
    $(id).className = 'pl' + (table && id === 'p1' ? ' turned' : '');
    $(id).innerHTML = `<div class="av ${st}">${piece(c === 'w' ? 'P' : 'p')}</div><div class="nm"><b>${esc(G.names?.[c] || SIDE[c])}</b><div class="cap">${cap}${diff > 0 ? `<u>+${diff}</u>` : ''}</div></div>${G.min ? `<div class="ck ${c}" id="ck-${c}"></div>` : ''}`;
  }
  $('n3').disabled = !G.view; $('n4').disabled = G.view === G.e.pos.length - 1;
  if (G.mode === 'local') $('n2').disabled = !G.e.mv.length || !!G.res;
  const nt = $('nt');
  if (G.lost) nt.innerHTML = '<div class="note"><span>Connection lost. Reconnecting…</span></div>';
  else if (G.mode === 'online' && G.offer && !G.res && 'wb'.includes(G.you)) {
    if (G.offer === G.you) nt.innerHTML = '<div class="note"><span>Draw offered</span></div>';
    else { nt.innerHTML = '<div class="note"><span>Your opponent offers a draw</span><button id="dy">Accept</button><button id="dn">Decline</button></div>'; on('dy', () => sock.send({ t: 'draw' })); on('dn', () => sock.send({ t: 'nodraw' })); }
  } else nt.innerHTML = '';
  tick();
}
function tick() {
  if (!G?.min) return;
  const c = left(), t = cur().t;
  for (const k of ['w', 'b']) {
    const el = $('ck-' + k); if (!el) continue;
    const ms = c[k], s = ms < 2e4 ? Math.floor(ms / 100) / 10 : Math.ceil(ms / 1000);
    el.textContent = ms < 2e4 ? '0:' + s.toFixed(1).padStart(4, '0') : s >= 3600 ? `${s / 3600 | 0}:${String((s / 60 | 0) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`;
    el.classList.toggle('on', !G.res && k === t); el.classList.toggle('low', ms < 2e4);
  }
  if (G.mode === 'local' && G.run && c[t] <= 0) endLocal(E.canWin(cur(), other(t)) ? { w: other(t), why: 'timeout' } : { w: 'd', why: 'timeout vs insufficient material' });
}
setInterval(tick, 100);

// ---- Moving: tap a piece then a square, or drag ----
const hit = e => { const r = $('board').getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); return x < 0 || y < 0 || x > 7 || y > 7 ? -1 : vis(y * 8 + x); };
function down(e) {
  if (!e.isPrimary) return;
  const b = e.target.closest('.pro button');
  if (b) { const p = G.pro; G.pro = null; return commit(p.f, p.t, b.dataset.k); }
  if (G.pro) { G.pro = null; G.sel = -1; return draw(); }
  if (!mine()) { if (G.view < G.e.pos.length - 1) { G.view = G.e.pos.length - 1; draw(); } return; }
  const s = hit(e); if (s < 0) return;
  if (G.sel >= 0 && G.e.legal.some(m => m.f === G.sel && m.t === s)) return tryMove(G.sel, s);
  if (side(cur().b[s]) === cur().t) {
    G.dg = { f: s, was: G.sel === s, x: e.clientX, y: e.clientY, to: -1 }; G.sel = s;
    try { $('board').setPointerCapture(e.pointerId); } catch {}
  } else G.sel = -1;
  draw();
}
function drag(e) {
  const d = G?.dg; if (!d) return;
  if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
  const el = G.els.get(d.f)?.el; if (!el) return;
  const r = $('board').getBoundingClientRect(), w = r.width / 8, s = hit(e), lift = e.pointerType === 'touch' ? .35 : 0;
  if (!d.on || s !== d.to) { d.on = true; d.to = s; draw(); }
  el.classList.add('drag');
  el.style.transform = `translate(${e.clientX - r.left - w / 2}px,${e.clientY - r.top - w / 2 - w * lift}px) scale(${lift ? 1.5 : 1.1})`;
}
function up(e) {
  const d = G?.dg; if (!d) return; G.dg = null;
  const s = hit(e);
  if (d.on && s !== d.f && G.e.legal.some(m => m.f === d.f && m.t === s)) return tryMove(d.f, s);
  if (!d.on && d.was) G.sel = -1;
  draw();
}
function tryMove(f, t) {
  if (!mine()) return draw();
  if (G.e.legal.some(m => m.f === f && m.t === t && m.p)) { G.pro = { f, t }; G.sel = -1; return draw(); }
  commit(f, t, '');
}
function commit(f, t, k) {
  const u = E.name(f) + E.name(t) + k, c = cur().t;
  G.sel = -1;
  if (!mine()) return draw();
  if (G.mode === 'online') {
    if (!sock.send({ t: 'mv', m: u, ply: G.e.mv.length })) return draw();
    G.clk = left(); G.at = Date.now(); G.run = !!G.min; E.push(G.e, u); G.view++; // shown at once; the server's reply settles it
    sayMove(); return draw();
  }
  const before = left();
  E.push(G.e, u); G.view = G.e.pos.length - 1;
  G.hist.push(before); G.clk = { ...before };
  if (G.min) { if (G.run) G.clk[c] += G.inc * 1e3; G.run = true; G.at = Date.now(); }
  if (G.e.over) return endLocal(G.e.over);
  saveLocal(); sayMove(); draw(); turnBoard();
}
function turnBoard() { clearTimeout(flipT); if (G.turn === 'flip') flipT = setTimeout(() => { if (G && !G.res) { G.flip = cur().t === 'b'; G.sel = -1; draw(); } }, 450); }
function undo() {
  if (!G.e.mv.length || G.res) return;
  const mv = G.e.mv.slice(0, -1); G.clk = G.hist.pop() || left();
  G.e = E.game(mv); G.view = mv.length; G.sel = -1; G.pro = null; G.at = Date.now(); G.run = !!(G.min && mv.length);
  saveLocal(); draw(); turnBoard();
}
function sayMove() { const s = G.e.san.at(-1) || ''; knock(/[+#]/.test(s) ? '+' : s.includes('x') ? 'x' : 'm'); }

// ---- Options and results ----
function options() {
  const live = !G.res && !G.wait && (G.mode === 'local' || (G.you !== 'x' && G.pl.w && G.pl.b));
  sheet(`<h2>Options</h2>${live ? `<button class="btn g sm" id="o1">${G.mode === 'local' ? 'Agree to a draw' : 'Offer a draw'}</button><button class="btn g sm" id="o2">Resign</button>` : ''}${G.mode === 'local' ? '<button class="btn g sm" id="o3">New game</button><button class="btn g sm" id="o6">Flip board</button>' : ''}<button class="btn g sm" id="o4">Copy moves (PGN)</button><button class="btn g sm" id="o5">Sound: ${sound ? 'on' : 'off'}</button>`);
  on('o1', () => { close(); if (G.mode === 'local') endLocal({ w: 'd', why: 'agreement' }); else if (sock.send({ t: 'draw' })) toast('Draw offered'); });
  on('o2', () => {
    const who = G.mode === 'local' ? cur().t : G.you;
    sheet(`<h2>Resign?</h2><p>${G.mode === 'local' ? esc(G.names[who]) + ' loses' : 'You lose'} this game.</p><button class="btn r" id="y">Resign</button><button class="btn g sm" id="x">Keep playing</button>`, true);
    on('x', close); on('y', () => { close(); if (G.res) return; if (G.mode === 'local') endLocal({ w: other(who), why: 'resignation' }); else sock.send({ t: 'resign' }); });
  });
  on('o3', newLocal); on('o6', () => { close(); G.flip = !G.flip; draw(); });
  on('o4', () => { navigator.clipboard.writeText(pgn()).then(() => toast('Moves copied'), () => toast('Couldn’t copy')); close(); });
  on('o5', () => { sound = !sound; save('sound', sound); $('o5').textContent = `Sound: ${sound ? 'on' : 'off'}`; knock('m'); });
}
function pgn() {
  const r = G.res ? { w: '1-0', b: '0-1', d: '1/2-1/2' }[G.res.w] : '*', q = s => String(s || '?').replace(/["\\]/g, '');
  return `[White "${q(G.names?.w)}"]\n[Black "${q(G.names?.b)}"]\n[Result "${r}"]\n\n${G.e.san.map((s, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + s).join(' ')} ${r}`;
}
function result() {
  if (!G?.res) return;
  const r = G.res, on_ = G.mode === 'online' && G.you !== 'x', mineRe = G.re && G.re === G.you;
  const t = r.w === 'd' ? 'Draw' : on_ ? (r.w === G.you ? 'You won!' : 'You lost') : `${G.names[r.w]} won!`;
  G.shown = true;
  sheet(`<h2>${esc(t)}</h2><p>by ${esc(r.why)}</p><div style="height:96px;display:flex;justify-content:center">${(r.w === 'd' ? ['K', 'k'] : [r.w === 'w' ? 'K' : 'k']).map(p => piece(p).replace('<svg', '<svg width="96"')).join('')}</div>
    ${on_ && G.re && !mineRe ? '<p>Your opponent wants a rematch</p>' : ''}${G.you === 'x' ? '' : `<button class="btn" id="r1" ${mineRe ? 'disabled' : ''}>${mineRe ? 'Waiting for opponent…' : on_ && G.re ? 'Accept rematch' : 'Rematch'}</button>`}<button class="btn g sm" id="r2">Look at the board</button><button class="btn g sm" id="r3">Home</button>`, true, () => { if (G) G.shown = false; });
  on('r2', close); on('r3', () => go('/'));
  on('r1', () => { if (G.mode === 'online') return sock.send({ t: 're' }); const s = G.set; startLocal({ ...s, w: s.b, b: s.w }); });
}
let wl; async function lock(y) { try { if (y) wl = await navigator.wakeLock.request('screen'); else { await wl?.release(); wl = null; } } catch {} }

route();
if ('serviceWorker' in navigator) navigator.serviceWorker.register(BASE + '/sw.js', { scope: BASE }).catch(() => {});
