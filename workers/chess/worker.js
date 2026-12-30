import { engine } from './engine.js';
import LOGIN from './login.html';
import SW from './sw.txt';

const E = engine(), DAY = 864e5, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const BASE = '/chess', ICON = '/chess-media/icon.png';
// The page is a file of the main site (public/chess-media/app.html), so a push updates it. It is
// stored without the chess rules; they are added here, after the password check.
async function page(env) {
  const r = await env.SITE.fetch('https://jaredmellinger.com/chess-media/app');
  if (!r.ok) return new Response('The game could not be loaded. Try again in a minute.', { status: 502 });
  return (await r.text()).replace('/*ENGINE*/', () => `const E=(${engine.toString()})();`);
}
const json = (o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store' } });
const send = (body, type, more) => new Response(body, { headers: { 'content-type': type, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', ...more } });
const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 20) || 'Guest';
const goodId = s => typeof s === 'string' && s.length >= 16 && s.length <= 64;
const MANIFEST = {
  name: 'Pocket Chess', short_name: 'Chess', id: BASE, start_url: BASE, scope: BASE, display: 'standalone', orientation: 'portrait',
  background_color: '#302e2b', theme_color: '#302e2b',
  icons: [{ src: ICON, sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: ICON, sizes: '192x192', type: 'image/png', purpose: 'maskable' }],
};

// The password lives in the PASSWORD secret. A signed-in browser holds a cookie derived
// from it, so changing the password signs every device out.
const COOKIE = '__Secure-pc';
async function mac(key, text) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
}
// Comparing keyed hashes keeps the timing from revealing how much of a guess was right.
const same = async (key, a, b) => await mac(key, a) === await mac(key, b);
const token = env => mac(env.PASSWORD, 'pocket-chess session');
async function signedIn(req, env) {
  const c = (req.headers.get('cookie') || '').split(/;\s*/).find(x => x.startsWith(COOKIE + '='));
  return !!c && same(env.PASSWORD, c.slice(COOKIE.length + 1), await token(env));
}
const known = p => p === '/' || p === '/local' || /^\/g\/[A-Za-z0-9]{6}$/.test(p);
const loginPage = (next, msg, status) => new Response(
  LOGIN.replace('{{next}}', known(next) ? next : '/').replace('{{msg}}', msg),
  { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'same-origin', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; manifest-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" } });
async function login(req, env) {
  const f = await req.formData().catch(() => null), next = String(f?.get('next') || '/');
  const gate = env.GAMES.get(env.GAMES.idFromName('login:' + (req.headers.get('cf-connecting-ip') || '?')));
  if (!await gate.attempt()) return loginPage(next, 'Too many tries. Wait 15 minutes, then try again.', 429);
  if (!await same(env.PASSWORD, String(f?.get('password') || '').trim(), env.PASSWORD)) return loginPage(next, 'That password isn’t right. Try again.', 401);
  await gate.forgive();
  return new Response(null, { status: 303, headers: { location: BASE + (known(next) && next !== '/' ? next : ''), 'set-cookie': `${COOKIE}=${await token(env)}; Path=${BASE}; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax` } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.hostname.startsWith('www.')) { url.hostname = url.hostname.slice(4); return Response.redirect(url, 301); }
    if (url.pathname !== BASE && !url.pathname.startsWith(BASE + '/')) return new Response('Not found', { status: 404 });
    const path = url.pathname.slice(BASE.length) || '/';
    if (!env.PASSWORD) return new Response('No password is set for this app.', { status: 503 }); // fail closed
    if (path === '/manifest.webmanifest') return send(JSON.stringify(MANIFEST), 'application/manifest+json');
    if (path === '/login' && req.method === 'POST') return login(req, env);
    if (!await signedIn(req, env)) return path.startsWith('/api/') || path.startsWith('/ws/') ? json({ error: 'signed out' }, 401) : loginPage(path, '', 401);
    if (path === '/api/new' && req.method === 'POST') {
      const q = await req.json().catch(() => null);
      if (!q || !goodId(q.id)) return json({ error: 'bad request' }, 400);
      for (let i = 0; i < 5; i++) {
        const code = [...crypto.getRandomValues(new Uint8Array(6))].map(n => ABC[n % ABC.length]).join('');
        if (await stub(env, code).init(q, code)) return json({ code });
      }
      return json({ error: 'try again' }, 503);
    }
    const m = path.match(/^\/(ws|api\/game)\/([A-Z0-9]{6})$/);
    if (m) return m[1] === 'ws' ? stub(env, m[2]).fetch(req) : json(await stub(env, m[2]).peek());
    if (path === '/login') return Response.redirect(new URL(BASE, req.url), 303);
    if (known(path)) {
      const html = await page(env);
      return typeof html !== 'string' ? html : send(html, 'text/html; charset=utf-8', {
      'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
      'referrer-policy': 'no-referrer',
      });
    }
    if (path === '/sw.js') return send(SW, 'text/javascript', { 'service-worker-allowed': BASE });
    return new Response('Not found', { status: 404 });
  },
};
const stub = (env, code) => env.GAMES.get(env.GAMES.idFromName(code));

import { DurableObject } from 'cloudflare:workers';

// One object per game code. It is the referee: it checks every move and owns the clocks.
export class Game extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      this.g = await ctx.storage.get('g');
      if (this.g) this.e = E.game(this.g.mv);
    });
  }
  // Password tries, counted per address: ten per 15 minutes.
  async attempt() {
    let t = await this.ctx.storage.get('tries');
    if (!t || Date.now() > t.until) t = { n: 0, until: Date.now() + 9e5 };
    t.n++;
    await this.ctx.storage.put('tries', t);
    await this.ctx.storage.setAlarm(t.until + 1e3);
    return t.n <= 10;
  }
  forgive() { return this.ctx.storage.deleteAll(); }
  async init(q, code) {
    if (this.g) return false;
    const num = (v, max) => Math.min(max, Math.max(0, Math.floor(+v) || 0));
    const min = num(q.min, 180), inc = min ? num(q.inc, 60) : 0;
    const c = q.color === 'w' || q.color === 'b' ? q.color : Math.random() < .5 ? 'w' : 'b';
    this.g = { code, min, inc, pl: { [c]: { id: q.id, n: clean(q.name) } }, n: 0 };
    this.reset();
    await this.save();
    return true;
  }
  reset() {
    Object.assign(this.g, { mv: [], clk: { w: this.g.min * 6e4, b: this.g.min * 6e4 }, at: 0, res: null, draw: null, re: null });
    this.g.n++;
    this.e = E.game();
  }
  peek() {
    const g = this.g;
    if (!g) return { ok: false };
    const p = g.pl.w || g.pl.b;
    return { ok: true, full: !!(g.pl.w && g.pl.b), host: p.n, min: g.min, inc: g.inc, color: g.pl.w ? 'b' : 'w' };
  }
  get turn() { return this.e.pos.at(-1).t; }
  get running() { return this.g.min && this.g.at && !this.g.res; }
  left(now = Date.now()) {
    const c = { ...this.g.clk };
    if (this.running) c[this.turn] = Math.max(0, c[this.turn] - (now - this.g.at));
    return c;
  }
  async save() {
    const g = this.g;
    g.last = Date.now();
    await this.ctx.storage.put('g', g);
    await this.ctx.storage.setAlarm(this.running ? g.at + g.clk[this.turn] + 20 : g.last + (g.pl.w && g.pl.b ? 30 : 2) * DAY);
  }
  end(w, why) {
    this.g.clk = this.left();
    Object.assign(this.g, { res: { w, why }, at: 0, draw: null });
  }
  flag() {
    if (!this.running || this.left()[this.turn] > 0) return false;
    const win = E.other(this.turn);
    if (E.canWin(this.e.pos.at(-1), win)) this.end(win, 'timeout'); else this.end('d', 'timeout vs insufficient material');
    return true;
  }
  async alarm() {
    if (!this.g) return this.ctx.storage.deleteAll();
    if (this.running) {
      this.flag();
      await this.save();
      return this.tell();
    }
    if (Date.now() - this.g.last < DAY) return this.save();
    for (const ws of this.ctx.getWebSockets()) try { ws.close(4004, 'expired'); } catch {}
    this.g = null;
    await this.ctx.storage.deleteAll();
  }
  async fetch(req) {
    if (req.headers.get('upgrade') !== 'websocket') return new Response('Expected a websocket', { status: 426 });
    const [a, b] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(b);
    if (!this.g) b.close(4004, 'no such game');
    return new Response(null, { status: 101, webSocket: a });
  }
  tell(gone) {
    const g = this.g, all = this.ctx.getWebSockets().filter(w => w !== gone && w.readyState === 1);
    const seat = w => w.deserializeAttachment()?.c;
    const on = all.map(seat), who = c => g.pl[c] && { n: g.pl[c].n, on: on.includes(c) };
    const s = { code: g.code, min: g.min, inc: g.inc, n: g.n, mv: g.mv, clk: this.left(), run: !!this.running, res: g.res, draw: g.draw, re: g.re, w: who('w'), b: who('b') };
    for (const w of all) if (seat(w)) try { w.send(JSON.stringify({ ...s, you: seat(w) })); } catch {}
  }
  async webSocketMessage(ws, raw) {
    const g = this.g;
    if (!g || typeof raw !== 'string' || raw.length > 500) return;
    let q; try { q = JSON.parse(raw); } catch { return; }
    if (!q || typeof q !== 'object') return;
    if (q.t === 'hi') {
      if (!goodId(q.id)) return;
      let c = ['w', 'b'].find(k => g.pl[k]?.id === q.id), fresh = !c;
      if (!c) c = ['w', 'b'].find(k => !g.pl[k]) || 'x'; // x = watching
      if (c !== 'x' && fresh) { g.pl[c] = { id: q.id, n: clean(q.name) }; await this.save(); }
      ws.serializeAttachment({ c });
      if (this.flag()) await this.save();
      return this.tell();
    }
    const me = ws.deserializeAttachment()?.c;
    if (me !== 'w' && me !== 'b') return;
    if (!g.pl.w || !g.pl.b) return this.tell();
    if (q.n !== g.n) return this.tell(); // meant for an earlier game of this match
    if (this.flag()) { await this.save(); return this.tell(); }
    if (g.res) {
      if (q.t === 're') { if (g.re === E.other(me)) { g.pl = { w: g.pl.b, b: g.pl.w }; this.reset(); this.swap(); } else g.re = me; }
    } else if (q.t === 'mv') {
      if (this.turn !== me || q.ply !== g.mv.length || !E.push(this.e, q.m)) return this.tell();
      const now = Date.now();
      if (g.min) {
        // The clocks start once White has made the first move.
        if (g.at) g.clk[me] = Math.max(0, g.clk[me] - (now - g.at)) + g.inc * 1e3;
        g.at = now;
      }
      g.mv.push(q.m);
      if (g.draw === E.other(me)) g.draw = null; // moving declines the offer
      if (this.e.over) Object.assign(g, { res: this.e.over, at: 0, draw: null });
    } else if (q.t === 'resign') this.end(E.other(me), 'resignation');
    else if (q.t === 'draw') { if (g.draw === E.other(me)) this.end('d', 'agreement'); else g.draw = me; }
    else if (q.t === 'nodraw') { if (g.draw === E.other(me)) g.draw = null; }
    else return;
    await this.save();
    this.tell();
  }
  swap() {
    for (const w of this.ctx.getWebSockets()) {
      const c = w.deserializeAttachment()?.c;
      if (c === 'w' || c === 'b') w.serializeAttachment({ c: E.other(c) });
    }
  }
  webSocketClose(ws) { try { ws.close(); } catch {} if (this.g) this.tell(ws); }
  webSocketError(ws) { if (this.g) this.tell(ws); }
}
