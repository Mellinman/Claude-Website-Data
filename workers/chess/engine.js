// Chess rules. Self-contained on purpose: the worker runs it, and also sends
// this function's own source to the browser, so both sides share one rulebook.
// Squares are 0..63 (a8 = 0, h1 = 63). White pieces are uppercase.
export function engine() {
  const START = 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR';
  const N = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const D = [[1, 1], [1, -1], [-1, 1], [-1, -1]], S = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const side = p => p === '.' ? '' : p < 'a' ? 'w' : 'b';
  const other = c => c === 'w' ? 'b' : 'w';
  const name = s => 'abcdefgh'[s & 7] + (8 - (s >> 3));
  const sq = n => 'abcdefgh'.indexOf(n[0]) + (8 - n[1]) * 8;
  const at = (x, y) => x < 0 || y < 0 || x > 7 || y > 7 ? -1 : y * 8 + x;
  const start = () => ({ b: [...START], t: 'w', c: 'KQkq', e: -1, h: 0 });

  function attacked(b, s, by) {
    const x = s & 7, y = s >> 3, P = c => by === 'w' ? c.toUpperCase() : c;
    const py = by === 'w' ? y + 1 : y - 1;
    for (const dx of [-1, 1]) { const q = at(x + dx, py); if (q >= 0 && b[q] === P('p')) return true; }
    for (const [dx, dy] of N) { const q = at(x + dx, y + dy); if (q >= 0 && b[q] === P('n')) return true; }
    for (const [dirs, k] of [[D, 'b'], [S, 'r']]) for (const [dx, dy] of dirs)
      for (let i = 1; i < 8; i++) {
        const q = at(x + dx * i, y + dy * i);
        if (q < 0) break;
        if (b[q] === '.') continue;
        if (b[q] === P(k) || b[q] === P('q') || (i === 1 && b[q] === P('k'))) return true;
        break;
      }
    return false;
  }
  const check = (p, c = p.t) => attacked(p.b, p.b.indexOf(c === 'w' ? 'K' : 'k'), other(c));

  function pseudo(p) {
    const out = [], { b, t } = p;
    const add = (f, q, x) => out.push({ f, t: q, ...x });
    for (let f = 0; f < 64; f++) {
      if (side(b[f]) !== t) continue;
      const k = b[f].toLowerCase(), x = f & 7, y = f >> 3;
      if (k === 'p') {
        const d = t === 'w' ? -1 : 1;
        const pawn = (q, o) => (q >> 3) % 7 ? add(f, q, o) : [...'qrbn'].forEach(r => add(f, q, { p: r }));
        const one = at(x, y + d);
        if (b[one] === '.') {
          pawn(one);
          const two = at(x, y + 2 * d);
          if (y === (t === 'w' ? 6 : 1) && b[two] === '.') add(f, two);
        }
        for (const dx of [-1, 1]) {
          const q = at(x + dx, y + d);
          if (q < 0) continue;
          if (side(b[q]) === other(t)) pawn(q); else if (q === p.e) add(f, q, { e: 1 });
        }
        continue;
      }
      const slide = k !== 'n' && k !== 'k';
      for (const [dx, dy] of k === 'n' ? N : k === 'b' ? D : k === 'r' ? S : [...D, ...S])
        for (let i = 1; i < (slide ? 8 : 2); i++) {
          const q = at(x + dx * i, y + dy * i);
          if (q < 0 || side(b[q]) === t) break;
          add(f, q);
          if (b[q] !== '.') break;
        }
      if (k === 'k' && !check(p)) {
        const K = t === 'w' ? 'K' : 'k', Q = t === 'w' ? 'Q' : 'q';
        if (p.c.includes(K) && b[f + 1] === '.' && b[f + 2] === '.' && !attacked(b, f + 1, other(t))) add(f, f + 2, { c: 1 });
        if (p.c.includes(Q) && b[f - 1] === '.' && b[f - 2] === '.' && b[f - 3] === '.' && !attacked(b, f - 1, other(t))) add(f, f - 2, { c: 1 });
      }
    }
    return out;
  }
  function apply(p, m) {
    const b = p.b.slice(), pc = b[m.f], pawn = pc.toLowerCase() === 'p';
    const took = b[m.t] !== '.' || m.e;
    b[m.t] = m.p ? (p.t === 'w' ? m.p.toUpperCase() : m.p) : pc;
    b[m.f] = '.';
    if (m.e) b[m.t + (p.t === 'w' ? 8 : -8)] = '.';
    if (m.c) { const r = m.t > m.f; b[r ? m.t - 1 : m.t + 1] = b[r ? m.t + 1 : m.t - 2]; b[r ? m.t + 1 : m.t - 2] = '.'; }
    let c = p.c;
    for (const s of [m.f, m.t]) c = c.replace({ 0: 'q', 7: 'k', 4: /[kq]/g, 56: 'Q', 63: 'K', 60: /[KQ]/g }[s] || '#', '');
    return { b, t: other(p.t), c, e: pawn && Math.abs(m.f - m.t) === 16 ? (m.f + m.t) / 2 : -1, h: pawn || took ? 0 : p.h + 1 };
  }
  const legal = p => pseudo(p).filter(m => !check(apply(p, m), p.t));
  const uci = m => name(m.f) + name(m.t) + (m.p || '');

  function san(p, m, all, next) {
    const k = p.b[m.f].toUpperCase(), x = p.b[m.t] !== '.' || m.e;
    let s;
    if (m.c) s = m.t > m.f ? 'O-O' : 'O-O-O';
    else if (k === 'P') s = (x ? name(m.f)[0] + 'x' : '') + name(m.t) + (m.p ? '=' + m.p.toUpperCase() : '');
    else {
      const rival = all.filter(o => o.t === m.t && o.f !== m.f && p.b[o.f] === p.b[m.f]);
      const n = name(m.f);
      s = k + (!rival.length ? '' : !rival.some(o => (o.f & 7) === (m.f & 7)) ? n[0]
        : !rival.some(o => o.f >> 3 === m.f >> 3) ? n[1] : n) + (x ? 'x' : '') + name(m.t);
    }
    return s + (check(next) ? legal(next).length ? '+' : '#' : '');
  }
  function dead(b) {
    const l = b.map((p, i) => [p.toLowerCase(), ((i & 7) + (i >> 3)) % 2]).filter(([p]) => p !== '.' && p !== 'k');
    return !l.length || (l.length === 1 && 'bn'.includes(l[0][0])) || l.every(([p, c]) => p === 'b' && c === l[0][1]);
  }
  // Can this side ever mate? Decides whether running out of time is a loss or a draw.
  const canWin = (p, c) => {
    const l = p.b.filter(x => side(x) === c && x.toLowerCase() !== 'k').map(x => x.toLowerCase());
    return l.length > 1 || (l.length === 1 && !'bn'.includes(l[0]));
  };
  const key = (p, all) => p.b.join('') + p.t + p.c + (all.some(m => m.e) ? p.e : '');

  // A game: positions, notation, and the result once the rules end it.
  function game(list = []) {
    const g = { pos: [start()], san: [], mv: [], seen: {}, over: null };
    g.legal = legal(g.pos[0]);
    g.seen[key(g.pos[0], g.legal)] = 1;
    for (const u of list) if (!push(g, u)) break;
    return g;
  }
  function push(g, u) {
    if (g.over) return false;
    const p = g.pos.at(-1), m = g.legal.find(o => uci(o) === u);
    if (!m) return false;
    const n = apply(p, m);
    g.san.push(san(p, m, g.legal, n)); g.mv.push(u); g.pos.push(n);
    g.legal = legal(n);
    const k = key(n, g.legal);
    g.seen[k] = (g.seen[k] || 0) + 1;
    if (!g.legal.length) g.over = check(n) ? { w: p.t, why: 'checkmate' } : { w: 'd', why: 'stalemate' };
    else if (dead(n.b)) g.over = { w: 'd', why: 'insufficient material' };
    else if (g.seen[k] > 2) g.over = { w: 'd', why: 'repetition' };
    else if (n.h > 99) g.over = { w: 'd', why: 'the 50-move rule' };
    return true;
  }
  return { game, push, legal, apply, start, check, canWin, side, other, name, sq, uci };
}
