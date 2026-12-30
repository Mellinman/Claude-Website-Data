// Compares the engine with chess.js over random games, plus standard perft counts.
import { engine } from '../engine.js';
import { Chess } from 'chess.js';
import assert from 'node:assert';
const E = engine();
const perft = (p, d) => d ? E.legal(p).reduce((n, m) => n + perft(E.apply(p, m), d - 1), 0) : 1;
assert.equal(perft(E.start(), 4), 197281);
const fen = (b, t, c, e) => ({ b: [...b.replace(/\d/g, n => '.'.repeat(n)).replace(/\//g, '')], t, c, e, h: 0 });
assert.equal(perft(fen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R', 'w', 'KQkq', -1), 3), 97862);
assert.equal(perft(fen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8', 'w', '', -1), 4), 43238);
assert.equal(perft(fen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1', 'w', 'kq', -1), 3), 9467);
const ends = {};
for (let i = 0; i < 40; i++) {
  const g = E.game(), c = new Chess();
  for (;;) {
    const a = g.legal.map(E.uci).sort(), b = c.moves({ verbose: true }).map(m => m.lan).sort();
    assert.deepEqual(a, b);
    assert.equal(!!g.over, c.isGameOver(), c.fen() + JSON.stringify(g.over));
    if (g.over) break;
    const u = a[Math.random() * a.length | 0];
    assert.equal(c.move(u).san, (E.push(g, u), g.san.at(-1)));
  }
  assert.equal(g.over.why === 'checkmate', c.isCheckmate());
  ends[g.over.why] = (ends[g.over.why] || 0) + 1;
}
console.log('engine ok', ends);
