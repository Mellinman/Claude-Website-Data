// Quadcopter physics. SI units. Body frame: x right, y up, z back (nose is -z).
// No rendering code in here, so it can be tested on its own.
const SIM = (() => {
  const RHO = 1.225, G = 9.80665, D = Math.PI / 180;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // T, rpm, V, A: one motor at full throttle on a thrust stand.
  // The two 5-inch motors use published bench data; the 3-inch and whoop are estimates.
  const QUADS = {
    freestyle: { name: '5-inch freestyle', note: '720 g, 6S. The all-rounder.', mass: .72, arm: .0795, prop: .0635, pitch: .109, T: 13.33, rpm: 31268, V: 23.1, A: 36.1, kv: 1950, J: 5.5e-6, cells: 6, mah: 1300, rCell: .0036, cda: [.0075, .019, .0065], rotorDrag: 3.7e-5, tough: 10, blades: 3 },
    race: { name: '5-inch race', note: '520 g, 6S. Brutally quick.', mass: .52, arm: .0795, prop: .0635, pitch: .117, T: 17.67, rpm: 30128, V: 23.12, A: 42, kv: 1777, J: 5.5e-6, cells: 6, mah: 1300, rCell: .0036, cda: [.0065, .015, .005], rotorDrag: 3.4e-5, tough: 10, blades: 3 },
    cine: { name: '3-inch cinewhoop', note: '320 g, 4S, ducted. Smooth, draggy.', mass: .32, arm: .052, prop: .038, pitch: .076, T: 4.7, rpm: 36000, V: 15, A: 14, kv: 3600, J: 7e-7, cells: 4, mah: 850, rCell: .006, cda: [.013, .021, .012], rotorDrag: 2.3e-5, tough: 14, blades: 5 },
    whoop: { name: '65 mm whoop', note: '27 g, 1S. Bounces off things.', mass: .027, arm: .023, prop: .0155, pitch: .03, T: .27, rpm: 45000, V: 3.6, A: 3.3, kv: 19000, J: 2.5e-8, cells: 1, mah: 300, rCell: .03, cda: [.0022, .0036, .002], rotorDrag: 1.9e-6, tough: 40, blades: 3 },
  };
  // Rear right, front right, rear left, front left. Spin +1 is counter-clockwise from above.
  const MX = [1, 1, -1, -1], MZ = [1, -1, 1, -1], SPIN = [-1, 1, 1, -1];

  const DEF = { center: 190, max: 700, expo: .5, yawCenter: 170, yawMax: 500, massK: 1, dragK: 1, gravK: 1, wind: 0, propwash: 1, damage: 0, midHover: 1, hoverAt: .35, letGo: 1 };

  // Betaflight "Actual" rates, deg/s out for a stick in -1..1
  function rate(s, center, max, expo) {
    const a = Math.abs(s), ex = a * (Math.pow(s, 5) * expo + s * (1 - expo));
    return s * center + Math.max(0, max - center) * ex;
  }
  function ocv(soc) {
    const P = [[0, 3.0], [.08, 3.5], [.2, 3.68], [.5, 3.8], [.8, 3.98], [1, 4.2]];
    for (let i = 1; i < P.length; i++) if (soc <= P[i][0]) { const a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (soc - a[0]) / (b[0] - a[0]); }
    return 4.2;
  }

  class Drone {
    constructor(key, opt, query) {
      this.o = Object.assign({}, DEF, opt);
      this.query = query || ((x, y, z, o) => { o.d = y; o.x = 0; o.y = 1; o.z = 0; });
      this.setQuad(key); this.reset(0, .1, 0, 0);
    }
    setQuad(key) {
      const q = this.q = QUADS[key]; this.key = key;
      this.m = q.mass * this.o.massK;
      const wM = q.rpm * Math.PI / 30; this.wMax = wM;
      this.Kv = q.kv * Math.PI / 30; this.Kt = 1 / this.Kv;
      this.R = (q.V - wM / this.Kv) / q.A;               // winding + ESC, solved from the bench point
      this.kT = q.T / (wM * wM);
      this.kQ = .93 * this.Kt * q.A / (wM * wM);
      this.adv = q.pitch / (2 * Math.PI) * 1.15;         // zero-thrust airspeed = adv * w
      this.area = Math.PI * q.prop * q.prop;
      const k = this.m * q.arm * q.arm;
      this.I = [k * .45, k * .78, k * .4];
      this.Vnom = q.cells * 3.95; this.Rb = q.cells * q.rCell;
      this.a = q.arm; const wh = Math.sqrt(this.m * G * this.o.gravK / 4 / this.kT); this.hoverA = 4 * this.kQ * wh * wh / this.Kt * .28;
      this.hover = this.dutyFor(this.m * G * this.o.gravK / 4);
      const t = q.arm * 1.1; this.pts = [];
      for (let i = 0; i < 4; i++) { this.pts.push([MX[i] * t, -.28 * q.arm, MZ[i] * t]); this.pts.push([MX[i] * t, .4 * q.arm, MZ[i] * t]); }
    }
    dutyFor(T) { const w = Math.sqrt(Math.max(0, T) / this.kT); return (w / this.Kv + this.kQ * w * w / this.Kt * this.R) / this.Vnom; }
    thrustFor(d) { const a = this.kQ / this.Kt * this.R, b = 1 / this.Kv, w = (-b + Math.sqrt(b * b + 4 * a * Math.max(0, d) * this.Vnom)) / (2 * a); return this.kT * w * w; }
    reset(x, y, z, yaw) {
      this.p = [x, y, z]; this.v = [0, 0, 0]; this.w = [0, 0, 0];
      this.quat = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
      this.rot = [0, 0, 0, 0]; this.T = [0, 0, 0, 0]; this.health = [1, 1, 1, 1]; this.amps = 0; this.volts = this.q.cells * 4.2;
      if (!(this.soc > .1)) this.soc = 1;
      this.I_ = [0, 0, 0]; this.sp = [0, 0, 0]; this.gd = [0, 0, 0]; this.gl = [0, 0, 0]; this.n1 = [0, 0, 0, 0]; this.n2 = [0, 0, 0, 0];
      this.turb = [0, 0, 0, 0]; this.wake = []; this.tick = 0; this.gust = [0, 0, 0]; this.hold = null; this.holdY = null; this.vi_ = [0, 0];
      this.armed = false; this.ground = false; this.impact = 0; this.g = 1; this.dirty = 0; this.duty = [0, 0, 0, 0];
      this.mat();
    }
    recharge() { this.soc = 1; }
    mat() {
      const [x, y, z, w] = this.quat;
      this.M = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
        2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
        2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
    }
    toBody(x, y, z) { const M = this.M; return [M[0] * x + M[3] * y + M[6] * z, M[1] * x + M[4] * y + M[7] * z, M[2] * x + M[5] * y + M[8] * z]; }
    toWorld(x, y, z) { const M = this.M; return [M[0] * x + M[1] * y + M[2] * z, M[3] * x + M[4] * y + M[5] * z, M[6] * x + M[7] * y + M[8] * z]; }

    // c: {roll, pitch, yaw in -1..1 (right, nose-down, right positive), thr 0..1, mode}
    control(c, dt) {
      const o = this.o, M = this.M, q = this.q, Tm = q.T;
      let want, base;
      const heading = Math.atan2(-M[2] * -1, M[8]);      // yaw of the nose
      const sy = Math.sin(heading), cy = Math.cos(heading);
      if (c.mode === 'acro') {
        want = [-rate(c.pitch, o.center, o.max, o.expo) * D, -rate(c.yaw, o.yawCenter, o.yawMax, o.expo) * D, -rate(c.roll, o.center, o.max, o.expo) * D];
      } else {
        let ux, uz;                                       // horizontal part of the wanted "up"
        if (c.mode === 'easy') {
          const vm = this.key === 'whoop' ? 5 : 13;
          let vx = (cy * c.roll - sy * c.pitch) * vm, vz = (-sy * c.roll - cy * c.pitch) * vm;
          const idle = Math.abs(c.roll) + Math.abs(c.pitch) < .04, sp = Math.hypot(this.v[0], this.v[2]);
          if (!idle) this.hold = null; else if (!this.hold && sp < .8) this.hold = [this.p[0], this.p[2]];
          if (this.hold) { vx = clamp(1.2 * (this.hold[0] - this.p[0]), -2, 2); vz = clamp(1.2 * (this.hold[1] - this.p[2]), -2, 2); }
          const ex = vx - this.v[0], ez = vz - this.v[2];
          this.vi_[0] = clamp(this.vi_[0] + ex * dt * .8, -4, 4); this.vi_[1] = clamp(this.vi_[1] + ez * dt * .8, -4, 4);
          let ax = 2.4 * ex + this.vi_[0], az = 2.4 * ez + this.vi_[1]; const l = Math.hypot(ax, az), k = l > 9 ? 9 / l : 1;
          ux = ax * k / G; uz = az * k / G;
        } else {
          const tr = Math.tan(55 * D * c.roll), tp = Math.tan(55 * D * c.pitch);
          ux = cy * tr - sy * tp; uz = -sy * tr - cy * tp;
        }
        const l = Math.hypot(ux, 1, uz), u = this.toBody(ux / l, 1 / l, uz / l);
        // shortest rotation taking body-up (0,1,0) onto u
        let rx = u[2], rz = -u[0]; const s = Math.hypot(rx, rz), an = Math.atan2(s, u[1]);
        if (s > 1e-5) { rx *= an / s; rz *= an / s; } else if (u[1] < 0) rx = Math.PI;
        const y = -rate(c.yaw, 100, c.mode === 'easy' ? 200 : 320, .4) * D, up = this.toBody(0, 1, 0);
        want = [clamp(9 * rx, -9, 9) + y * up[0], y * up[1], clamp(9 * rz, -9, 9) + y * up[2]];
      }
      if (c.mode === 'easy' || c.catch) {                // height hold: brake the climb, then stay put
        const s = c.catch ? 0 : (c.thr - .5) * 2; let vy = s * (this.key === 'whoop' ? 2.5 : 5);
        if (Math.abs(s) > .03) this.holdY = null; else if (this.holdY == null && Math.abs(this.v[1]) < .4) this.holdY = this.p[1];
        if (this.holdY != null) vy = clamp(1.5 * (this.holdY - this.p[1]), -1, 1);
        base = this.m * clamp(G * o.gravK + 7 * (vy - this.v[1]), 0, 30) / 4 / Math.max(.45, M[4]);
        if (this.ground && s < .1) base = 0;
      } else {
        this.holdY = null;
        if (o.midHover) {
          // Thrust rises from the first bit of stick, passes hover at hoverAt, and reaches full at the top.
          // T = a*s + b*s^n (in units of hover thrust), corrected for how full the pack is.
          const Th = this.m * G * o.gravK / 4, vk = (this.Vnom / (q.cells * ocv(this.soc) - 1.1 * this.hoverA * this.Rb)) ** 2, top = Math.max(1.3, Tm / (Th * vk)), h = c.hov || o.hoverAt;
          let n = 1, k; do { n++; k = (1 - top * Math.pow(h, n)) / (h - Math.pow(h, n)); } while (k < .6 / h && n < 12);
          base = Th * vk * (k * c.thr + (top - k) * Math.pow(c.thr, n));
        } else base = this.thrustFor(.045 + .955 * c.thr);
      }
      // Rate loop: output is angular acceleration, turned into motor thrust by the mixer
      const lk = dt / .009, KP = [42, 24, 42], KD = [1, 0, 1], KI = [70, 45, 70], al = [0, 0, 0];
      const vib = (4 - this.health[0] - this.health[1] - this.health[2] - this.health[3]) * 1.2;
      const lowThr = this.ground && base < .25 * this.m * G / 4;
      for (let i = 0; i < 3; i++) {
        const old = this.sp[i]; this.sp[i] += (want[i] - old) * lk;
        const gy = this.w[i] + (vib ? (Math.random() - .5) * vib : 0);
        const e = this.sp[i] - gy, ff = (this.sp[i] - old) / dt;
        this.gd[i] += ((gy - this.gl[i]) / dt - this.gd[i]) * dt / .0025; this.gl[i] = gy;
        const relax = 1 / (1 + Math.abs(ff) * .03);
        this.I_[i] = lowThr ? 0 : clamp(this.I_[i] + e * KI[i] * dt * relax * (this.sat ? .2 : 1), -60, 60);
        al[i] = lowThr ? 0 : KP[i] * e + this.I_[i] - KD[i] * this.gd[i] + .75 * ff;
      }
      const a = this.a, tx = al[0] * this.I[0] / (4 * a), tz = al[2] * this.I[2] / (4 * a), ty = clamp(al[1] * this.I[1] / (4 * this.kQ / this.kT), -.3 * Tm, .3 * Tm);
      const mix = [0, 0, 0, 0]; let lo = 1e9, hi = -1e9;
      for (let i = 0; i < 4; i++) { mix[i] = -MZ[i] * tx + MX[i] * tz - SPIN[i] * ty; lo = Math.min(lo, mix[i]); hi = Math.max(hi, mix[i]); }
      const Ti = this.thrustFor(.045), room = Tm - Ti, k = hi - lo > room ? room / (hi - lo) : 1;
      this.sat = k < 1; base = clamp(base, Ti - lo * k, Tm - hi * k);  // airmode: keep control at zero throttle
      for (let i = 0; i < 4; i++) this.duty[i] = clamp(this.dutyFor(base + mix[i] * k), .03, 1);
    }

    step(c, dt) {
      const q = this.q, o = this.o, M = this.M, p = this.p, v = this.v, w = this.w, a = this.a; this.tick++;
      if (this.armed) this.control(c, dt); else this.duty.fill(0);
      // wind: steady part plus wandering gusts, weaker near the ground
      let wx = 0, wy = 0, wz = 0;
      if (o.wind > 0) {
        for (let i = 0; i < 3; i++) this.gust[i] += -this.gust[i] * dt / 1.6 + (Math.random() - .5) * Math.sqrt(dt) * 1.6;
        const s = o.wind * clamp(.35 + p[1] / 15, .35, 1.2); wx = s * (.8 + this.gust[0] * .5); wz = s * (.45 + this.gust[2] * .5); wy = s * this.gust[1] * .2;
      }
      const A = this.toBody(v[0] - wx, v[1] - wy, v[2] - wz), vh = Math.hypot(A[0], A[2]);
      if (this.tick % 4 === 0) this.doWake(dt * 4, A, vh);
      this.query(p[0], p[1], p[2], Q); const alt = Q.d * (Q.y > .7 ? 1 : 0);

      let fx = 0, fy = 0, fz = 0, tx = 0, ty = 0, tz = 0, ib = 0, hy = 0, sw = 0;
      for (let i = 0; i < 4; i++) {
        const rx = MX[i] * a, rz = MZ[i] * a; let r = this.rot[i];
        // motor: DC model, with active braking when duty drops
        const cur = clamp((this.duty[i] * this.volts - r / this.Kv) / this.R, this.armed ? -.5 * q.A : 0, 1.7 * q.A), tm = this.Kt * cur;
        const vax = A[1] + w[2] * rx - w[0] * rz;          // air speed through this disc
        const f = r > 5 ? clamp(1 - vax / (this.adv * r), -4, 1.45) : 0;
        const Q_ = this.kQ * r * r * clamp(.35 + .65 * f, .2, 1.3) + (r > 1 ? this.kQ * this.wMax * this.wMax * .004 : 0);
        r = Math.max(0, r + (tm - Q_) / q.J * dt); this.rot[i] = r; ib += this.duty[i] * cur; sw += r;
        let T = this.kT * r * r * f * this.health[i];
        const mu = r > 50 ? vh / (r * q.prop) : 0; T *= 1 + Math.min(.12, 1.5 * mu * mu);      // translational lift
        if (alt > 0 && alt < 8 * q.prop && M[4] > .3) { const z = Math.max(alt, q.prop * .7), k = 1.5 * q.prop / (4 * z); T *= 1 / (1 - Math.min(.25, k * k)); } // ground effect
        const tb = this.turb[i] * o.propwash;
        if (tb > .01) {                                   // dirty air: less thrust, and it flutters
          this.n1[i] += (Math.random() * 2 - 1 - this.n1[i] * .09); this.n2[i] += (Math.random() * 2 - 1 - this.n2[i] * .025);
          T *= 1 - tb * .2 + tb * Math.min(1, this.a / .0795 + .05) * (.07 * this.n1[i] + .035 * this.n2[i]);
        }
        this.T[i] = T; fy += T; tx += -rz * T; tz += rx * T; ty -= SPIN[i] * tm; hy += SPIN[i] * q.J * r;
        const kd = q.rotorDrag * r * o.dragK; fx -= kd * A[0]; fz -= kd * A[2];                // rotor (blade) drag
        const kf = .0046 * q.rotorDrag * r; tx -= kf * A[2]; tz += kf * A[0];                  // flapping: nose lifts with speed
      }
      const sp = .5 * RHO * o.dragK; fx -= sp * q.cda[0] * A[0] * Math.abs(A[0]); fy -= sp * q.cda[1] * A[1] * Math.abs(A[1]); fz -= sp * q.cda[2] * A[2] * Math.abs(A[2]);
      // battery
      this.amps += (ib - this.amps) * dt / .004; this.soc = Math.max(0, this.soc - Math.max(0, this.amps) * dt / (q.mah * 3.6));
      this.volts = Math.max(q.cells * 2.6, q.cells * ocv(this.soc) - this.amps * this.Rb);
      // rotation (rigid body + spinning-rotor gyroscopics)
      const I = this.I, dr = .02 * I[0]; tx -= dr * w[0] * Math.abs(w[0]); ty -= dr * w[1] * Math.abs(w[1]); tz -= dr * w[2] * Math.abs(w[2]);
      const L0 = I[0] * w[0], L1 = I[1] * w[1] + hy, L2 = I[2] * w[2];
      const a0 = (tx - (w[1] * L2 - w[2] * L1)) / I[0], a1 = (ty - (w[2] * L0 - w[0] * L2)) / I[1], a2 = (tz - (w[0] * L1 - w[1] * L0)) / I[2];
      w[0] = clamp(w[0] + a0 * dt, -45, 45); w[1] = clamp(w[1] + a1 * dt, -45, 45); w[2] = clamp(w[2] + a2 * dt, -45, 45);
      const F = this.toWorld(fx, fy, fz); this.g += (Math.hypot(fx, fy, fz) / (this.m * G) - this.g) * dt / .05;
      v[0] += F[0] / this.m * dt; v[1] += (F[1] / this.m - G * o.gravK) * dt; v[2] += F[2] / this.m * dt;
      p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
      const [x, y, z, s] = this.quat, h = dt / 2;
      const n = [x + h * (s * w[0] + y * w[2] - z * w[1]), y + h * (s * w[1] + z * w[0] - x * w[2]), z + h * (s * w[2] + x * w[1] - y * w[0]), s - h * (x * w[0] + y * w[1] + z * w[2])];
      const l = 1 / Math.hypot(n[0], n[1], n[2], n[3]); this.quat = [n[0] * l, n[1] * l, n[2] * l, n[3] * l]; this.mat();
      this.contact(dt);
    }

    // Rotor wake: puffs of downwash left behind. Fly back into them and the air is dirty.
    doWake(dt, A, vh) {
      const T = (this.T[0] + this.T[1] + this.T[2] + this.T[3]) / 4, vi = Math.sqrt(Math.max(0, T) / (2 * RHO * this.area)), W = this.wake, s = this.a / .0795;
      for (const k of W) { k.t += dt; const f = Math.exp(-k.t * 2.2) * dt; k.x += k.vx * f; k.y += k.vy * f; k.z += k.vz * f; }
      while (W.length && W[0].t > .9) W.shift();
      if (this.tick % 16 === 0 && vi > 1) { const u = this.toWorld(0, -vi * 1.7, 0); W.push({ x: this.p[0], y: this.p[1], z: this.p[2], vx: u[0], vy: u[1], vz: u[2], t: 0, s: vi }); }
      // descending into your own downwash (vortex ring region)
      const d = vi > .5 ? -A[1] / vi : 0, vrs = clamp((d - .35) / .5, 0, 1) * clamp((2.1 - d) / .7, 0, 1) * clamp(1.3 - vh / (vi + .1), 0, 1);
      let sum = 0;
      for (let i = 0; i < 4; i++) {
        const r = this.toWorld(MX[i] * this.a, 0, MZ[i] * this.a), x = this.p[0] + r[0], y = this.p[1] + r[1], z = this.p[2] + r[2]; let t = vrs * .8;
        for (const k of W) if (k.t > .13) { const R = (.17 + k.t * .3) * s, e = (x - k.x) ** 2 + (y - k.y) ** 2 + (z - k.z) ** 2; if (e < R * R) t += .22 * (1 - k.t / .9) * Math.min(1.5, k.s / (vi + 2)); }
        this.turb[i] += (Math.min(1, t) - this.turb[i]) * Math.min(1, dt / .03); sum += this.turb[i];
      }
      this.dirty = sum / 4 * this.o.propwash;
    }

    contact(dt) {
      this.ground = false; const p = this.p, v = this.v, w = this.w, I = this.I; this.query(p[0], p[1], p[2], Q); if (Q.d > this.a * 3) return;
      let push = 0, px = 0, py = 0, pz = 0;
      for (const b of this.pts) {
        const r = this.toWorld(b[0], b[1], b[2]); this.query(p[0] + r[0], p[1] + r[1], p[2] + r[2], Q); if (Q.d >= 0) continue;
        const nx = Q.x, ny = Q.y, nz = Q.z, ww = this.toWorld(w[0], w[1], w[2]);
        const ux = v[0] + ww[1] * r[2] - ww[2] * r[1] - (Q.vx || 0), uy = v[1] + ww[2] * r[0] - ww[0] * r[2] - (Q.vy || 0), uz = v[2] + ww[0] * r[1] - ww[1] * r[0] - (Q.vz || 0), vn = ux * nx + uy * ny + uz * nz;
        if (-Q.d > push) { push = -Q.d; px = nx; py = ny; pz = nz; }
        if (ny > .6) this.ground = true;
        if (vn >= 0) continue;
        this.impact = Math.max(this.impact, -vn);
        const apply = (jx, jy, jz) => {
          v[0] += jx / this.m; v[1] += jy / this.m; v[2] += jz / this.m;
          const t = this.toBody(r[1] * jz - r[2] * jy, r[2] * jx - r[0] * jz, r[0] * jy - r[1] * jx); w[0] += t[0] / I[0]; w[1] += t[1] / I[1]; w[2] += t[2] / I[2];
        };
        const inv = (x, y, z) => { const t = this.toBody(r[1] * z - r[2] * y, r[2] * x - r[0] * z, r[0] * y - r[1] * x); return 1 / this.m + t[0] * t[0] / I[0] + t[1] * t[1] / I[1] + t[2] * t[2] / I[2]; };
        const e = vn < -.6 ? .35 : 0, j = -(1 + e) * vn / inv(nx, ny, nz); apply(nx * j, ny * j, nz * j);
        const sx = ux - vn * nx, sy = uy - vn * ny, sz = uz - vn * nz, sl = Math.hypot(sx, sy, sz);
        if (sl > 1e-4) { const k = Math.min(.5 * j, sl / inv(sx / sl, sy / sl, sz / sl)) / sl; apply(-sx * k, -sy * k, -sz * k); }
        if (this.o.damage && -vn > 4) { const i = this.pts.indexOf(b) >> 1; this.health[i] = Math.max(.55, this.health[i] - (-vn - 3) * .03); }
      }
      if (push > .001) { const k = push * .5; p[0] += px * k; p[1] += py * k; p[2] += pz * k; }
    }
  }
  const Q = { d: 0, x: 0, y: 1, z: 0 };
  return { QUADS, DEF, Drone, rate, G, clamp };
})();
if (typeof module !== 'undefined') module.exports = SIM;
