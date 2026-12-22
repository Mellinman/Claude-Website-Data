// node tools/drone-sim/ppm-test.js   checks the audio-cable decoder on made-up signals; "wav out.wav" writes one to play into a browser
const PPM = require('./ppm.js');
function signal(rate, sec, chans, o = {}) {
  const over = 16, n = Math.floor(rate * sec), out = new Float32Array(n), R = rate * over, ed = []; let t = .0031 + (o.shift || 0);
  while (t < sec) { const c = chans(t); let f = 0; for (const v of c) { const w = 1.5e-3 + v * .512e-3; ed.push([t, t + .3e-3]); t += w; f += w; } ed.push([t, t + .3e-3]); t += .0225 - f; }
  let k = 0, l1 = 0, l2 = 0, hp = 0, px = 0; const la = 1 - Math.exp(-2 * Math.PI * (o.lp || 16000) / R), ha = Math.exp(-2 * Math.PI * (o.hp || 20) / R);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < over; j++) { const u = (i * over + j) / R; while (k < ed.length && u >= ed[k][1]) k++; const x = k < ed.length && u >= ed[k][0] ? 1 : 0; l1 += (x - l1) * la; l2 += (l1 - l2) * la; hp = ha * (hp + l2 - px); px = l2; s = hp; }
    let y = s * (o.amp ?? .4) * (o.inv ? -1 : 1) + (Math.random() - .5) * 2 * (o.noise || 0); if (o.hum) y += o.hum * Math.sin(i / rate * 377); if (o.drop && Math.random() < o.drop) y = 0; out[i] = Math.max(-1, Math.min(1, y)); }
  return out;
}
const run = (x, rate) => { const f = [], d = PPM.decoder(rate, a => f.push(a)); for (let i = 0; i < x.length; i += 128) d.push(x.subarray(i, i + 128)); return f; };
module.exports = { signal };
if (require.main === module) {
  if (process.argv[2] === 'wav') {
    const r = 48000, x = signal(r, 8, () => [.5, -.3, .1, -.7, 0, 0, 0, 0], { hp: 60, noise: .004 }), b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(r, 24); b.writeUInt32LE(r * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); x.forEach((v, i) => b.writeInt16LE(Math.round(v * 32000), 44 + i * 2)); require('fs').writeFileSync(process.argv[3], b); process.exit();
  }
  const C = [.5, -.3, 1, -1, 0, .25, -.8, .9]; let bad = 0;
  for (const [name, rate, o, tol] of [['clean 48k', 48000, {}, .02], ['clean 44.1k', 44100, {}, .02], ['upside down', 48000, { inv: 1 }, .02], ['weak and noisy', 48000, { amp: .06, noise: .003 }, .06], ['strong mic high-pass 300 Hz', 48000, { hp: 300 }, .02], ['dull 6 kHz input', 48000, { lp: 6000 }, .03], ['clipping', 48000, { amp: 3 }, .04], ['mains hum', 48000, { hum: .3 }, .02], ['crackly', 48000, { drop: .0005 }, .06]]) {
    const f = run(signal(rate, 6, () => C, o), rate), e = f.map(a => Math.max(...a.map((v, i) => Math.abs(v - C[i])))), worst = Math.max(...e), ok = f.length > (o.drop ? 60 : 240) && f.every(a => a.length === 8) && (o.drop ? e.filter(v => v > tol).length / e.length < .05 : worst < tol); if (!ok) bad++;
    console.log(ok ? 'PASS' : 'FAIL', name, f.length + '/' + Math.floor(6 / .0225), 'frames, worst error', worst.toFixed(3));
  }
  const noise = Float32Array.from({ length: 48000 * 10 }, () => Math.random() - .5), talk = noise.map((v, i) => Math.sin(i / 48000 * 900) * Math.sin(i / 48000 * 19) * .4 + v * .05);
  for (const [n, x] of [['noise', noise], ['voice-like', talk], ['silence', new Float32Array(480000)]]) { const f = run(x, 48000).length; if (f) bad++; console.log(f ? 'FAIL' : 'PASS', n, 'gives', f, 'frames'); }
  console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exitCode = bad ? 1 : 0;
}
