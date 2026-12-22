// Radio by audio cable: reads the PPM pulse train from a radio's trainer (DSC) jack through the microphone input.
// iPhones hide USB and Bluetooth radios from web pages, but do let them listen.
// PPM: a short pulse starts each channel, and the time to the next pulse (about 1.0-2.0 ms) is the stick position.
// A gap longer than any channel starts a new frame. EdgeTX sends 8 channels every 22.5 ms.
const PPM = (() => {
  // Pure code, no browser needed, so it can be tested on its own. push(samples) calls emit([ch1..chN in -1..1]).
  function decoder(rate, emit) {
    const ms = rate / 1000, st = { level: 0, edges: 0 };
    let a = 0, b = 0, d0 = 0, d1 = 0, env = 0, n = 0, last = -1e9, start = -1e9, gap = 0, ok = false, dead = true, ch = [], want = 0, steady = 0;
    const fall = Math.exp(-1 / (rate * .25));
    function edge(t) {
      const w = (t - last) / ms; last = t; st.edges++;
      if (w > 2.5) {                                            // new frame; trust it only if frames keep arriving evenly
        const g = (t - start) / ms; ok = g > 12 && g < 45 && Math.abs(g - gap) < .03 * g; gap = g; start = t; steady = ok ? steady + 1 : 0;
        want = dead ? 0 : ch.length; ch = []; dead = false; return;
      }
      if (dead) return; if (w < .65 || ch.length > 15) { dead = true; ch = []; return; }
      ch.push(Math.max(-1, Math.min(1, (w - 1.5) / .512)));
      if (ok && steady > 2 && want >= 4 && ch.length === want) emit(ch.slice());
    }
    st.push = x => {
      for (let i = 0; i < x.length; i++) {
        // Steps in the signal, not its height, so a drifting level or an upside-down signal doesn't matter
        const v = x[i], d = v - b; b = a; a = v; n++; const m = Math.abs(d); env = m > env ? m : env * fall;
        if (d1 > .4 * env && d1 > .008 && d1 >= d0 && d1 > d) { const t = n - 1 + .5 * (d0 - d) / (d0 - 2 * d1 + d); if (t - last > .2 * ms) edge(t); }
        d0 = d1; d1 = d;
      }
      st.level = env;
    };
    return st;
  }

  const S = { on: false, state: 'off', axes: [], at: -1e9, level: 0, n: 0, hz: 0 }; let ctx, stream, node, count = 0, tick = 0;
  async function start() {
    stop(); S.state = 'asking';
    try {
      if (!navigator.mediaDevices || !window.AudioWorkletNode) throw Object.assign(new Error(), { name: 'Unsupported' });
      const got = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); stream = got;
      ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      const code = decoder.toString() + `;registerProcessor('ppm',class extends AudioWorkletProcessor{constructor(){super();this.k=0;this.d=decoder(sampleRate,a=>this.port.postMessage(a))}process(i){const x=i[0][0];if(x)this.d.push(x);if(++this.k%40===0)this.port.postMessage(this.d.level);return true}})`;
      const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })); await ctx.audioWorklet.addModule(url); URL.revokeObjectURL(url);
      node = new AudioWorkletNode(ctx, 'ppm'); const mute = ctx.createGain(); mute.gain.value = 0;
      node.port.onmessage = e => { if (typeof e.data === 'number') { S.level = e.data; return; } S.axes = e.data; S.n = e.data.length; S.at = performance.now(); count++; };
      ctx.createMediaStreamSource(stream).connect(node); node.connect(mute); mute.connect(ctx.destination); await ctx.resume();
      stream.getAudioTracks()[0].onended = stop; S.on = true; S.state = 'on'; tick = setInterval(() => { S.hz = count; count = 0; }, 1000);
    } catch (e) { stop(); S.state = e.name === 'NotAllowedError' || e.name === 'SecurityError' || e.name === 'Unsupported' ? 'denied' : e.name === 'NotFoundError' ? 'none' : 'failed'; }
  }
  function stop() { clearInterval(tick); if (stream) stream.getTracks().forEach(t => { t.onended = null; t.stop(); }); if (ctx) ctx.close().catch(() => { }); stream = ctx = node = null; count = 0; Object.assign(S, { on: false, state: 'off', at: -1e9, level: 0, hz: 0 }); }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx) ctx.resume().catch(() => { }); });
  // Looks like a gamepad to the rest of the sim
  const pad = () => S.on && performance.now() - S.at < 400 ? { index: 99, id: 'Radio by audio cable', mapping: '', connected: true, axes: S.axes, buttons: [] } : null;
  return { decoder, start, stop, pad, S };
})();
if (typeof module !== 'undefined') module.exports = PPM;
