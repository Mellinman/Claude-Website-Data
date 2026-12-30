// Plays through the server's rules: password, seats, turn order, clocks, draws, rematch.
import assert from 'node:assert';
import WS from 'ws';
import { mf } from './serve.mjs';
const U = 'http://localhost:8799/chess', wait = ms => new Promise(r => setTimeout(r, ms));
const login = (p, ip = '1.1.1.1') => fetch(U + '/login', { method: 'POST', redirect: 'manual', headers: { 'cf-connecting-ip': ip }, body: new URLSearchParams({ password: p, next: '/' }) });
assert.equal((await fetch(U)).status, 401);
assert(!(await (await fetch(U)).text()).includes('const E='));
assert.equal((await fetch(U + '/api/new', { method: 'POST', body: '{}' })).status, 401);
assert.equal((await fetch(U, { headers: { cookie: '__Secure-pc=nope' } })).status, 401);
assert.equal((await login('wrong')).status, 401);
const ok = await login('test'); assert.equal(ok.status, 303); assert.equal(ok.headers.get('location'), '/chess');
const cookie = ok.headers.get('set-cookie').split(';')[0], H = { headers: { cookie } };
assert((await (await fetch(U, H)).text()).includes('const E='));
const A = 'a'.repeat(32), B = 'b'.repeat(32), C = 'c'.repeat(32);
const make = async o => (await (await fetch(U + '/api/new', { method: 'POST', ...H, body: JSON.stringify({ id: A, name: 'Ann', color: 'w', min: 5, inc: 2, ...o }) })).json()).code;
async function sit(code, id, name) {
  const w = new WS(U.replace('http', 'ws') + '/ws/' + code, H), p = { w, s: null };
  w.on('message', m => { p.s = JSON.parse(m); });
  await new Promise((r, j) => { w.on('open', r); w.on('error', j); });
  p.send = async o => { w.send(JSON.stringify({ n: p.s?.n, ...o })); await wait(80); };
  await p.send({ t: 'hi', id, name }); return p;
}
await assert.rejects(new Promise((r, j) => { const w = new WS(U.replace('http', 'ws') + '/ws/ABCDEF'); w.on('open', r); w.on('error', j); }));
const code = await make(), a = await sit(code, A, 'Ann');
assert.equal(a.s.you, 'w');
await a.send({ t: 'mv', m: 'e2e4', ply: 0 }); assert.equal(a.s.mv.length, 0, 'no moves before the opponent joins');
const b = await sit(code, B, 'Bob'), c = await sit(code, C, 'Cat');
assert.equal(b.s.you, 'b'); assert.equal(c.s.you, 'x'); assert(!JSON.stringify(b.s).includes(A));
await b.send({ t: 'mv', m: 'e7e5', ply: 0 }); assert.equal(b.s.mv.length, 0, 'not your turn');
await c.send({ t: 'resign' }); assert.equal(a.s.res, null, 'watchers cannot act');
await a.send({ t: 'mv', m: 'e2e5', ply: 0 }); assert.equal(a.s.mv.length, 0, 'illegal');
for (const [p, m, i] of [[a, 'f2f3', 0], [b, 'e7e5', 1], [a, 'g2g4', 2]]) await p.send({ t: 'mv', m, ply: i });
assert(a.s.run && b.s.clk.b < 302000 && b.s.clk.w > 300000);
b.w.close(); await wait(100); assert.equal(a.s.b.on, false);
const b2 = await sit(code, B, 'Bob'); assert.equal(b2.s.you, 'b'); assert.equal(b2.s.mv.length, 3); assert.equal(a.s.b.on, true);
await b2.send({ t: 'mv', m: 'd8h4', ply: 3 }); assert.deepEqual(a.s.res, { w: 'b', why: 'checkmate' });
await a.send({ t: 're' }); await b2.send({ t: 're' });
assert.equal(a.s.you, 'b'); assert.equal(b2.s.you, 'w'); assert.equal(a.s.mv.length, 0); assert.equal(a.s.w.n, 'Bob');
await a.send({ t: 'draw' }); await b2.send({ t: 'draw' }); assert.equal(a.s.res.why, 'agreement');
// Running out of time, with nobody sending anything
const code2 = await make({ min: 1, inc: 0 }), d = await sit(code2, A), e = await sit(code2, B);
await d.send({ t: 'mv', m: 'e2e4', ply: 0 });
console.log('waiting a minute for a flag to fall…'); await wait(61000);
assert.deepEqual(d.s.res, { w: 'w', why: 'timeout' }); assert.equal(e.s.clk.b, 0);
for (let i = 0; i < 10; i++) await login('bad' + i, '2.2.2.2');
assert.equal((await login('test', '2.2.2.2')).status, 429); assert.equal((await login('test', '3.3.3.3')).status, 303);
console.log('online ok'); await mf.dispose(); process.exit(0);
