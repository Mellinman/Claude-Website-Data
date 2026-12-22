const S = require('./physics.js'), dt = .001;
const mk = (k, o, y = 100) => { const d = new S.Drone(k, o); d.reset(0, y, 0, 0); d.armed = true; d.rot.fill(Math.sqrt(d.m * S.G / 4 / d.kT)); return d; };
const run = (d, c, t, f) => { for (let i = 0; i < t / dt; i++) { d.step(typeof c === 'function' ? c(i * dt) : c, dt); f && f(i * dt); } };
const C = (o) => Object.assign({ roll: 0, pitch: 0, yaw: 0, thr: .35, mode: 'acro' }, o), n = (x, k = 2) => +x.toFixed(k);
for (const k in S.QUADS) {
  const r = {}; let d = mk(k); r.hover = n(d.hover); r.TWR = n(4 * d.q.T / (d.m * 9.81), 1);
  run(d, C({}), 1); r.hoverDrift = n(d.v[1]); r.hoverA = n(d.amps, 1);
  d = mk(k); run(d, C({ thr: 1 }), .5); r.punchV = n(d.v[1], 1); r.sag = n(d.volts, 1); r.A = n(d.amps, 0);
  d = mk(k, {}, 3000); run(d, C({ thr: 0 }), 1); r.fall1s = n(-d.v[1], 1); run(d, C({ thr: 0 }), 12); r.fallTerm = n(-d.v[1], 1);
  d = mk(k); let t63 = 0, pk = 0, w0; run(d, C({ roll: 1 }), .5, t => { const w = -d.w[2] * 57.3; if (!t63 && w > 441) t63 = t; pk = Math.max(pk, w); }); r.rollT63ms = n(t63 * 1e3, 0); r.rollPk = n(pk, 0); r.rollEnd = n(-d.w[2] * 57.3, 0);
  run(d, C({}), .3); r.stop = n(-d.w[2] * 57.3, 1);
  d = mk(k); run(d, C({ yaw: 1 }), .8); r.yaw = n(-d.w[1] * 57.3, 0);
  let best = 0; for (const s of [.7, .8, .9, 1]) { d = mk(k, {}, 500); d.o.x = 0; run(d, C({ mode: 'angle', pitch: s, thr: 1 }), 5); best = Math.max(best, Math.hypot(d.v[0], d.v[2])); } r.fwd55deg_kmh = n(best * 3.6, 0);
  d = mk(k, {}, 20); run(d, C({ mode: 'easy' }), 2); r.easyY = n(d.p[1]); run(d, C({ mode: 'easy', pitch: 1 }), 3); r.easyV = n(-d.v[2], 1); run(d, C({ mode: 'easy' }), 3); r.easyStop = n(Math.hypot(...d.v)); r.easyYend = n(d.p[1]);
  run(d, C({ mode: 'easy', yaw: 1 }), .6); run(d, C({ mode: 'easy' }), .5); const p0 = [...d.p]; run(d, C({ mode: 'easy', pitch: 1 }), 1.5); const nose = d.toWorld(0, 0, -1); r.noseAlign = n(((d.p[0] - p0[0]) * nose[0] + (d.p[2] - p0[2]) * nose[2]) / Math.hypot(d.p[0] - p0[0], d.p[2] - p0[2]) / Math.hypot(nose[0], nose[2]));
  // easy with wind
  d = mk(k, { wind: 4 }, 20); run(d, C({ mode: 'easy' }), 8); r.windHold = n(Math.hypot(d.p[0], d.p[2]));
  // propwash: chop, fall, catch
  for (const pw of [0, 1]) { d = mk(k, { propwash: pw }, 60); run(d, C({ thr: 1 }), .3); run(d, C({ thr: 0 }), 1.8); let s = 0, c = 0, td = 0; run(d, C({ thr: .62 }), .8, () => { s += d.w[0] ** 2 + d.w[2] ** 2; c++; td = Math.max(td, d.dirty); }); r['wash' + pw] = n(Math.sqrt(s / c) * 57.3, 1) + 'dps/' + n(td); }
  // landing, takeoff
  d = new S.Drone(k); d.reset(0, .3, 0, 0); run(d, C({ thr: 0 }), 2); r.restY = n(d.p[1], 3); r.restV = n(Math.hypot(...d.v), 3); d.armed = true; run(d, C({ thr: 0 }), 1); r.armW = n(Math.hypot(...d.w), 3); run(d, C({ mode: 'easy', thr: 1 }), 1.5); r.toY = n(d.p[1], 1); r.up = n(d.M[4]);
  // crash
  d = mk(k, {}, 5); d.v = [20, -10, 0]; run(d, C({ thr: .3 }), 1); r.crash = n(d.impact, 1) + ' finite ' + d.p.every(isFinite) + ' y' + n(d.p[1]);
  // inverted recovery in angle
  d = mk(k, {}, 50); d.quat = [1, 0, 0, 0]; d.mat(); run(d, C({ mode: 'angle' }), .8); r.invRec = n(d.M[4]);
  console.log(k, r);
}
const f = mk('freestyle'); let t = process.hrtime.bigint(); run(f, C({}), 10); console.log('10s sim in ms', Number(process.hrtime.bigint() - t) / 1e6);
let e = mk('freestyle', {}, 200), s = 0; run(e, C({ mode: 'angle', pitch: .3, thr: .52 }), 180, () => { }); console.log('3min soc', e.soc);
