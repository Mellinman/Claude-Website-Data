// Night maps: hundreds of coloured lamps baked into a light grid when the map loads, wet ground that mirrors them, moving rides you can hit, and glow.
const NIGHT = (() => {
  const T = THREE, { rnd, rr } = WORLD.H, V3 = (...a) => new T.Vector3(...a), lin = c => new T.Color(c).convertSRGBToLinear(), BASE = (window.SIM_ASSETS || '/drone-sim-media/jungle/').replace('jungle/', '');
  const U = { tm: { value: 0 }, gA: { value: null }, gB: { value: null }, g0: { value: V3() }, g1: { value: V3(1, 1, 1) }, gm: { value: null }, m0: { value: new T.Vector4() }, rf: { value: null }, rM: { value: new T.Matrix4() }, rl: { value: 0 }, nt: { value: null }, tA: { value: null }, tN: { value: null }, tP: { value: null }, at: { value: null }, dp: { value: V3(0, -9, 0) }, da: { value: .023 } };
  let wait; function load() {
    U.nt.value = RICH.noiseTex(); return wait = wait || Promise.all([['tA', 'park/asphalt.jpg'], ['tN', 'park/asphalt_n.jpg'], ['tP', 'redwood/plank.jpg']].map(([k, n]) => new Promise((ok, no) => new T.TextureLoader().load(BASE + n, t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 16; if (k !== 'tN') t.encoding = T.sRGBEncoding; U[k].value = t; ok(); }, undefined, () => no(new Error(n)))))).catch(e => { wait = null; throw e; });
  }
  const FOG = `vec3 fogc(vec3 d){return mix(vec3(.050,.034,.066),vec3(.012,.013,.034),smoothstep(-.05,.45,d.y));}
vec3 air(vec3 c,vec3 p){vec3 r=p-cameraPosition;float l=length(r);return mix(c,fogc(r/l),1.-exp(-l*.0065));}
`;
  const GRID = `uniform highp sampler3D gA,gB;uniform vec3 g0,g1;
vec3 gr(vec3 p){vec3 a=texture(gA,(p-g0)/g1).rgb;return a*a*16.;}
`;
  const VS = 'varying vec3 vP,vN,vC;varying vec2 vU;\n#ifndef USE_COLOR\nattribute vec3 color;\n#endif\nvoid main(){vec4 q=vec4(position,1.);vec3 n=normal;vC=color;vU=uv;\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;n=mat3(instanceMatrix)*n;\n#ifdef TINT\nvC*=instanceColor;\n#endif\n#endif\nq=modelMatrix*q;vP=q.xyz;vN=mat3(modelMatrix)*n;gl_Position=projectionMatrix*viewMatrix*q;}';
  const OUT = '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}', IN = 'varying vec3 vP,vN,vC;varying vec2 vU;uniform float tm;uniform sampler2D nt,tP,at;\n';
  // kinds of surface: 0 paint and plastic, 1 boards, 2 cloth, 3 bare metal, 4 leaves, 5 printed boards
  const lit = (kind, o = {}) => { const m = new T.ShaderMaterial({ side: o.ds ? T.DoubleSide : T.FrontSide, uniforms: U, vertexColors: true, defines: Object.assign({ KD: kind }, o.tint ? { TINT: 1 } : {}), vertexShader: VS, fragmentShader: IN + FOG + GRID + `
void main(){vec3 V=normalize(vP-cameraPosition),n=normalize(vN);if(dot(n,V)>0.)n=-n;vec3 a=abs(n),c=vC;vec2 uv=a.x>.6?vP.zy:a.y>.6?vP.xz:vP.xy;float f=texture2D(nt,uv*.31).r,k=texture2D(nt,uv*2.3).g,gl=.5,sp=70.,me=0.,bk=0.;
#if KD==0
 c*=.78+.3*f+.12*k;c*=mix(.55,1.,smoothstep(0.,.35,vP.y+.12*f));gl=.75;
#elif KD==1
 vec2 w=vU*1.6;vec3 t=texture2D(tP,w).rgb;c*=t*2.1;gl=.18;sp=18.;n=normalize(n+(t.g-.35)*.35*(a.y>.6?vec3(1.,0.,0.):vec3(0.,1.,0.)));
#elif KD==2
 float wv=sin(uv.x*9.+f*5.)*.5+.5;c*=.72+.3*wv*f+.12*k;gl=.12;sp=12.;bk=.55;
#elif KD==3
 c*=.6+.5*f+.2*k;gl=1.3;sp=110.;me=.75;
#elif KD==4
 c*=.45+.9*k;gl=.1;sp=10.;bk=.35;
#elif KD==5
 vec4 t=texture2D(at,vU);if(t.a<.5)discard;c*=t.rgb;gl=.3;
#endif
 vec3 q=vP+n*.3,E=gr(q),d=texture(gB,(q-g0)/g1).xyz*2.-1.;float m=length(d);vec3 am=mix(vec3(.010,.009,.018),vec3(.017,.022,.045),n.y*.5+.5);
 vec3 o=c*(E*(.2+1.0*max(dot(d,n),0.)+.14*(1.-m))+am)*(1.-me*.6);
 if(bk>0.)o+=c*bk*gr(vP-n*.35)*.55;
 vec3 r=reflect(V,n),e=gr(q+r*1.1)*.45+gr(q+r*3.6)*.55;float fr=.05+.95*pow(1.-max(dot(-V,n),0.),5.);o+=e*gl*(fr*.7+me*c*.75);
 vec3 h=normalize(d/max(m,.01)-V);o+=E*m*gl*pow(max(dot(n,h),0.),sp)*(.9+me)*mix(vec3(1.),c,me);
 gl_FragColor=vec4(air(min(o,vec3(5.)),vP),1.);` + OUT }); m.noCast = true; return m; };
  // things that shine. uv.x: place along the string (for running lights), uv.y: pattern + brightness/10.  0 steady, 1 running, 2 twinkle, 3 rainbow, 4 blink in turn
  const glow = (o = {}) => { const m = new T.ShaderMaterial({ uniforms: U, vertexColors: true, side: o.ds ? T.DoubleSide : T.FrontSide, defines: o.tint ? { TINT: 1 } : {}, vertexShader: VS, fragmentShader: IN + FOG + `uniform float rl;vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
void main(){float md=floor(vU.y+.001),I=fract(vU.y+.001)*10.,p=vU.x;vec3 c=vC;float a=1.;if(md>.5&&md<1.5){float s=fract(p-tm*.9);a=.16+.84*smoothstep(.0,.1,s)*smoothstep(.62,.4,s);}else if(md>1.5&&md<2.5)a=.35+.65*smoothstep(-.3,.6,sin(tm*2.6+p*37.));else if(md>2.5&&md<3.5){c=mix(hue(fract(p-tm*.12)),vec3(1.),.06);c*=c;}else if(md>3.5)a=mod(floor(tm*1.6+p),2.)<.5?1.:.12;
 vec3 V=normalize(cameraPosition-vP);float k=max(dot(normalize(vN),V),0.);c=mix(c,vec3(1.),.28*k*k*k)*I*a*(.55+.45*k);if(rl<.5){float q=max(c.r,max(c.g,c.b));c*=min(1.,1.15/max(q,.01));}gl_FragColor=vec4(air(c,vP),1.);` + OUT }); m.noCast = true; return m; };
  // lit signs, screens: the picture atlas shining on its own
  const sign = () => { const m = new T.ShaderMaterial({ uniforms: U, vertexColors: true, side: T.DoubleSide, vertexShader: VS, fragmentShader: IN + FOG + 'void main(){vec4 t=texture2D(at,vU);if(t.a<.5)discard;vec3 c=t.rgb*vC*2.;c*=.94+.06*sin(tm*31.+vP.x*3.);gl_FragColor=vec4(air(c,vP),1.);' + OUT }); m.noCast = true; return m; };
  // wet asphalt: scanned surface, baked pools of light, puddles, and a mirrored picture of the park smeared the way wet ground does it
  const ground = () => new T.ShaderMaterial({ uniforms: U, vertexColors: true, vertexShader: VS, fragmentShader: IN + FOG + GRID + `uniform sampler2D tA,tN,gm,rf;uniform vec4 m0;uniform mat4 rM;uniform float rl,da;uniform vec3 dp;
void main(){vec2 p=vP.xz;vec3 V=normalize(vP-cameraPosition);float L=distance(vP,cameraPosition),big=texture2D(nt,p*.033).r,mid=texture2D(nt,p*.13+.3).g,sm=texture2D(nt,p*.7).r;
 vec3 a=texture2D(tA,p*.42).rgb;a=mix(a,texture2D(tA,p.yx*.17+.4).rgb,.35);vec3 N=texture2D(tN,p*.42).xyz*2.-1.,N2=texture2D(tN,p*1.7).xyz*2.-1.;
 float pud=smoothstep(.50,.60,big*.62+mid*.42),wet=smoothstep(.28,.55,big*.5+mid*.5);vec3 c=a*vC*mix(.62,.30,max(wet*.75,pud));
 float rip=(1.-pud*.96);vec3 n=normalize(vec3(N.x+N2.x*.5,0.,-N.y-N2.y*.5)*rip*.55*mix(1.,.3,smoothstep(4.,25.,L))+vec3(0.,1.,0.));
 vec2 mu=(p-m0.xy)*m0.zw;vec3 E=vec3(0.);if(min(mu.x,mu.y)>0.&&max(mu.x,mu.y)<1.){E=texture2D(gm,mu).rgb;E=E*E*16.;}
 float sh=1.-.6*smoothstep(da*3.6,da*.6,length(p-dp.xz))*smoothstep(1.2,.02,dp.y);
 vec3 o=c*(E*1.05*sh*(.75+.25*n.y+(N.x+N.y)*.18*rip)+vec3(.016,.019,.036));
 float ct=max(-dot(V,n),0.),F=.035+.965*pow(1.-ct,5.);vec3 r=reflect(V,n),R;
 if(rl>.5){vec4 s=rM*vec4(vP.x,0.,vP.z,1.);vec2 u=s.xy/s.w+n.xz*vec2(.10,.05)*rip;float lo=mix(3.6,.0,pud)*smoothstep(0.,2.5,L);R=vec3(0.);float st=mix(.075,.004,pud);for(int i=0;i<7;i++){float j=(float(i)-3.)/3.;R+=min(textureLod(rf,clamp(u+vec2(0.,j*st),.002,.998),lo).rgb,vec3(7.))*(1.-.55*abs(j));}R/=5.0;}
 else{r.y=abs(r.y)+.02;vec3 q=vP+vec3(0.,.3,0.);R=(gr(q+r*1.5)*.35+gr(q+r*4.)*.4+gr(q+r*8.)*.3)*.6;o*=.32;}
 o+=R*F*mix(mix(.55,1.15,wet),1.9,pud)+R*.035*(wet+pud);gl_FragColor=vec4(air(o,vP),1.);` + OUT });
  const sky = (w, moon) => {
    const S = new T.Mesh(new T.SphereGeometry(300, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: Object.assign({ mo: { value: moon } }, U), vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;uniform sampler2D nt;uniform float tm;uniform vec3 mo;' + FOG + `float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
void main(){vec3 d=normalize(v);float y=d.y;vec3 k=mix(vec3(.030,.022,.052),vec3(.0035,.005,.017),smoothstep(0.,.7,y));k+=vec3(.16,.070,.075)*exp(-max(y,0.)*7.5)*(.7+.3*sin(atan(d.z,d.x)*2.+1.));
 vec2 q=vec2(atan(d.z,d.x)*95.,asin(clamp(y,-1.,1.))*110.),i=floor(q);float s=h(i);vec2 o=fract(q)-.5-(vec2(h(i+3.),h(i+7.))-.5)*.6;k+=step(.955,s)*smoothstep(.13,.02,length(o))*(.3+1.3*h(i+1.))*smoothstep(.08,.4,y)*(.8+.2*sin(tm*3.+s*90.));
 float m=dot(d,mo),r=acos(clamp(m,-1.,1.));vec3 e=normalize(cross(mo,vec3(0.,1.,0.))),f=cross(e,mo);vec2 mp=vec2(dot(d,e),dot(d,f));k+=vec3(2.3,2.2,1.95)*(.62+.55*texture2D(nt,mp*5.+.2).r-.3*smoothstep(.5,.6,texture2D(nt,mp*2.6+.6).g))*smoothstep(.034,.0325,r)+vec3(.16,.17,.24)*exp(-r*16.);
 if(y>.01){vec2 u=d.xz/(y+.14);float c=smoothstep(.46,.78,texture2D(nt,u*.09+tm*.0006).r*.65+texture2D(nt,u*.27).g*.38);k=mix(k,vec3(.040,.030,.050)+vec3(.12,.055,.06)*exp(-y*4.)+vec3(.13,.14,.19)*exp(-r*5.),c*.8*smoothstep(.02,.2,y));}
 gl_FragColor=vec4(mix(k,fogc(d),smoothstep(0.,-.22,y)),1.);` + OUT })); S.frustumCulled = false; S.renderOrder = -5; w.scene.add(S); return S;
  };
  // soft balls of light around every lamp, all in one draw
  const halos = (scene, L) => {
    const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('ha', new T.InstancedBufferAttribute(new Float32Array(L.flatMap(l => [l.x, l.y, l.z, l.s])), 4)); g.setAttribute('hc', new T.InstancedBufferAttribute(new Float32Array(L.flatMap(l => { const c = lin(l.c); return [c.r * l.o, c.g * l.o, c.b * l.o]; })), 3)); g.instanceCount = L.length;
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec4 ha;attribute vec3 hc;varying vec2 u;varying vec3 c;void main(){u=uv*2.-1.;vec4 p=viewMatrix*vec4(ha.xyz,1.);float d=-p.z;c=hc*smoothstep(.1,1.6,d/ha.w)*exp(-d*.012);p.xy+=position.xy*ha.w;p.z+=min(.12,d*.3);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 u;varying vec3 c;void main(){float r=length(u),a=max(0.,1.-r);gl_FragColor=vec4(c*(a*a*.35+pow(a,6.)*.9),1.);' + OUT })); m.frustumCulled = false; scene.add(m);
  };

  // ---------- baking: how much light, of what colour, from which side, at every half metre; plus a finer picture for the ground ----------
  function bake(w, lights, a, s, lite) {
    const V = .25, nx = Math.ceil(s[0] / V), ny = Math.ceil(s[1] / V), nz = Math.ceil(s[2] / V), occ = new Uint8Array(nx * ny * nz);
    for (const c of w.kit.col) {
      if (c.t > 1 || c.glass) continue; const d = c.t ? [c.w * 2, c.h * 2, c.w * 2] : [c.w * 2, c.h * 2, c.d * 2]; if ([...d].sort((x, y) => x - y)[1] < .5) continue;
      const W = Math.max(c.w, .13), H = Math.max(c.h, .13), D = Math.max(c.d || 0, .13), R = c.t ? W : Math.hypot(W, D), i0 = Math.max(0, Math.floor((c.x - R - a[0]) / V)), i1 = Math.min(nx - 1, Math.floor((c.x + R - a[0]) / V)), j0 = Math.max(0, Math.floor((c.y - H - a[1]) / V)), j1 = Math.min(ny - 1, Math.floor((c.y + H - a[1]) / V)), k0 = Math.max(0, Math.floor((c.z - R - a[2]) / V)), k1 = Math.min(nz - 1, Math.floor((c.z + R - a[2]) / V));
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const x = a[0] + (i + .5) * V - c.x, z = a[2] + (k + .5) * V - c.z; if (c.t ? Math.hypot(x, z) > W : Math.abs(x * c.c - z * c.s) > W || Math.abs(x * c.s + z * c.c) > D) continue; for (let j = j0; j <= j1; j++) if (Math.abs(a[1] + (j + .5) * V - c.y) <= H) occ[(k * ny + j) * nx + i] = 1; }
    }
    const see = (x, y, z, L, d) => { const n = Math.floor((d - .55) / V); if (n < 1) return 1; const q = V / d, dx = (L.x - x) * q, dy = (L.y - y) * q, dz = (L.z - z) * q; x += dx * 1.2; y += dy * 1.2; z += dz * 1.2; for (let i = 0; i < n; i++) { const u = (x - a[0]) / V | 0, v = (y - a[1]) / V | 0, t = (z - a[2]) / V | 0; if (u >= 0 && v >= 0 && t >= 0 && u < nx && v < ny && t < nz && occ[(t * ny + v) * nx + u]) return 0; x += dx; y += dy; z += dz; } return 1; };
    const Ls = lights.map(l => { const c = lin(l.c); return { x: l.x, y: l.y, z: l.z, r: l.r, c: [c.r * l.i, c.g * l.i, c.b * l.i] }; }), enc = v => Math.min(255, Math.sqrt(v / 16) * 255);
    const run = (n0, n1, n2, C, o0, flat) => { const N = n0 * n1 * n2, E = new Float32Array(N * 3), Dv = flat ? null : new Float32Array(N * 3);
      for (const L of Ls) { const i0 = Math.max(0, Math.floor((L.x - L.r - o0[0]) / C)), i1 = Math.min(n0 - 1, Math.ceil((L.x + L.r - o0[0]) / C)), j0 = flat ? 0 : Math.max(0, Math.floor((L.y - L.r - o0[1]) / C)), j1 = flat ? 0 : Math.min(n1 - 1, Math.ceil((L.y + L.r - o0[1]) / C)), k0 = Math.max(0, Math.floor((L.z - L.r - o0[2]) / C)), k1 = Math.min(n2 - 1, Math.ceil((L.z + L.r - o0[2]) / C)), lum = L.c[0] * .4 + L.c[1] * .5 + L.c[2] * .2;
        for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = o0[0] + (i + .5) * C, y = flat ? .06 : o0[1] + (j + .5) * C, z = o0[2] + (k + .5) * C, dx = L.x - x, dy = L.y - y, dz = L.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= L.r * L.r) continue; const d = Math.sqrt(d2), q = d2 / (L.r * L.r); let e = (1 - q) * (1 - q) / (d2 + .2); if (e * lum < .0006) continue; const v = see(x, y, z, L, d); e *= flat ? (v ? .15 + .95 * Math.max(0, dy) / d : .1) : v ? 1 : .1; const t = (k * n1 + j) * n0 + i; E[t * 3] += e * L.c[0]; E[t * 3 + 1] += e * L.c[1]; E[t * 3 + 2] += e * L.c[2]; if (Dv) { const g = e * lum / (d + 1e-6); Dv[t * 3] += dx * g; Dv[t * 3 + 1] += dy * g; Dv[t * 3 + 2] += dz * g; } } }
      const A = new Uint8Array(N * 4), B = flat ? null : new Uint8Array(N * 4); for (let t = 0; t < N; t++) { for (let q = 0; q < 3; q++) A[t * 4 + q] = enc(E[t * 3 + q]); A[t * 4 + 3] = 255; if (B) { const l = E[t * 3] * .4 + E[t * 3 + 1] * .5 + E[t * 3 + 2] * .2 + 1e-6; for (let q = 0; q < 3; q++) B[t * 4 + q] = 127.5 + 127.5 * Dv[t * 3 + q] / l; B[t * 4 + 3] = 255; } } return [A, B, E]; };
    const C = lite ? 1 : .5, n = [Math.ceil(s[0] / C), Math.ceil(s[1] / C), Math.ceil(s[2] / C)], g = run(...n, C, a), G = REAL.grid3(n, g[0], g[1]); [U.gA.value, U.gB.value] = G; U.g0.value.set(...a); U.g1.value.set(n[0] * C, n[1] * C, n[2] * C);
    const c2 = lite ? .25 : .125, m0 = Math.ceil(s[0] / c2), m2 = Math.ceil(s[2] / c2), f = run(m0, 1, m2, c2, a, true), t = new T.DataTexture(f[0], m0, m2, T.RGBAFormat); t.magFilter = t.minFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; U.gm.value = t; U.m0.value.set(a[0], a[2], 1 / (m0 * c2), 1 / (m2 * c2));
    return (x, y, z, o) => { const i = Math.floor((x - a[0]) / C), j = Math.floor((y - a[1]) / C), k = Math.floor((z - a[2]) / C); o[0] = o[1] = o[2] = 0; if (i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2]) return o; const q = ((k * n[1] + j) * n[0] + i) * 3; o[0] = g[2][q]; o[1] = g[2][q + 1]; o[2] = g[2][q + 2]; return o; };
  }

  // ---------- rides: a shape repeated n times, each copy placed every frame; the drone collides with where it is right now ----------
  class Rides {
    constructor(w) { this.w = w; this.l = []; this.near = []; this.t0 = null; }
    add(kit, n, pose, tint) {
      const G = kit.scene, col = kit.col; kit.done(); let R = 0; for (const c of col) R = Math.max(R, Math.hypot(c.x, c.y, c.z) + c.r); const im = [];
      for (const q of [...G.children]) { const I = new T.InstancedMesh(q.geometry, q.material, n); I.frustumCulled = false; I.instanceMatrix.setUsage(T.DynamicDrawUsage); const C = new T.Color(); for (let i = 0; i < n; i++) I.setColorAt(i, tint ? C.copy(lin(tint(i))) : C.setRGB(1, 1, 1)); this.w.scene.add(I); im.push(I); }
      const M = Array.from({ length: n }, () => new T.Matrix4()), P = M.map(m => m.clone()); this.l.push({ col, R, im, pose, n, M, P }); return this.l[this.l.length - 1];
    }
    update(t, p) {
      const dt = this.t0 === null ? 0 : t - this.t0; this.t0 = t; this.dt = dt > 1e-4 && dt < .2 ? dt : 0; this.near.length = 0;
      for (const r of this.l) { for (let i = 0; i < r.n; i++) { r.P[i].copy(r.M[i]); r.pose(i, t, r.M[i]); const e = r.M[i].elements; if (r.col.length && Math.hypot(e[12] - p.x, e[13] - p.y, e[14] - p.z) < r.R + 1.5) this.near.push([e, r.P[i].elements, r.col]); for (const I of r.im) I.setMatrixAt(i, r.M[i]); } for (const I of r.im) I.instanceMatrix.needsUpdate = true; }
    }
    query(x, y, z, o) {
      o.vx = o.vy = o.vz = 0; for (const [e, q, col] of this.near) { const a = x - e[12], b = y - e[13], c = z - e[14], lx = e[0] * a + e[1] * b + e[2] * c, ly = e[4] * a + e[5] * b + e[6] * c, lz = e[8] * a + e[9] * b + e[10] * c, d0 = o.d; for (const s of col) WORLD.hit(s, lx, ly, lz, o);
        if (o.d < d0) { const X = o.x, Y = o.y, Z = o.z; o.x = e[0] * X + e[4] * Y + e[8] * Z; o.y = e[1] * X + e[5] * Y + e[9] * Z; o.z = e[2] * X + e[6] * Y + e[10] * Z; if (this.dt) { const f = 1 / this.dt; o.vx = (x - (q[0] * lx + q[4] * ly + q[8] * lz + q[12])) * f; o.vy = (y - (q[1] * lx + q[5] * ly + q[9] * lz + q[13])) * f; o.vz = (z - (q[2] * lx + q[6] * ly + q[10] * lz + q[14])) * f; } else o.vx = o.vy = o.vz = 0; } }
    }
  }

  // ---------- picture: mirrored park, park, night air and contact shade, glow, film ----------
  let P; function paint(R, scene, cam, w) {
    const sz = R.getDrawingBufferSize(new T.Vector2()); if (!P) {
      if (!R.capabilities.isWebGL2 || !(R.extensions.get('EXT_color_buffer_float') || R.extensions.get('EXT_color_buffer_half_float'))) P = { off: true }; else {
        const rt = (k) => { const q = new (k === 1 ? T.WebGLMultisampleRenderTarget : T.WebGLRenderTarget)(4, 4, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: k === 2 ? T.LinearMipmapLinearFilter : T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: !!k, stencilBuffer: false }); q.texture.generateMipmaps = k === 2; if (k === 1) { q.samples = 4; q.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType); q.depthTexture.minFilter = q.depthTexture.magFilter = T.NearestFilter; } return q; };
        const M = (f, un, add) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, transparent: !!add, blending: add ? T.AdditiveBlending : T.NoBlending, uniforms: Object.assign({ a: { value: null }, px: { value: new T.Vector2() } }, un), vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D a;uniform vec2 px;' + f }), q = new T.Mesh(new T.PlaneGeometry(2, 2)), s = new T.Scene(); q.frustumCulled = false; s.add(q);
        P = { q, s, x: 0, y: 0, cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), rc: new T.PerspectiveCamera(), m: rt(1), f: rt(2), v: [rt(), rt()], b: Array.from({ length: 7 }, () => rt()), iv: new T.Matrix4(), cv: new T.Matrix4(), pv: new T.Matrix4(), last: V3(),
          dn: M('uniform float k;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=px*vec2(i<2?-1.:1.,i==0||i==2?-1.:1.);c+=min(texture2D(a,u+o).rgb,vec3(9.));}c*=.25;if(k>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.55,1.6,l);}gl_FragColor=vec4(c,1.);}', { k: { value: 0 } }),
          up: M('uniform float k;void main(){vec3 c=texture2D(a,u).rgb*4.;c+=(texture2D(a,u+px*vec2(1.,0.)).rgb+texture2D(a,u-px*vec2(1.,0.)).rgb+texture2D(a,u+px*vec2(0.,1.)).rgb+texture2D(a,u-px*vec2(0.,1.)).rgb)*2.;c+=texture2D(a,u+px).rgb+texture2D(a,u-px).rgb+texture2D(a,u+px*vec2(1.,-1.)).rgb+texture2D(a,u+px*vec2(-1.,1.)).rgb;gl_FragColor=vec4(c/16.*k,1.);}', { k: { value: 1 } }, true),
          vo: M(`uniform sampler2D dt;uniform mat4 iV;uniform vec3 cp;` + GRID + `vec3 wp(vec2 q){vec4 h=iV*vec4(vec3(q,texture2D(dt,q).r)*2.-1.,1.);return h.xyz/h.w;}
uniform float hq;void main(){float n=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));vec3 P=wp(u),V=P-cp;float L=length(V);V/=L;vec3 X=wp(u+vec2(px.x,0.))-P,X2=P-wp(u-vec2(px.x,0.)),Y=wp(u+vec2(0.,px.y))-P,Y2=P-wp(u-vec2(0.,px.y));X=dot(X,X)<dot(X2,X2)?X:X2;Y=dot(Y,Y)<dot(Y2,Y2)?Y:Y2;vec3 N=normalize(cross(X,Y));if(dot(N,V)>0.)N=-N;
 float ao=0.;if(L<45.){float R=.42,sr=min(R/(L*1.15),.13);float na=hq>.5?20.:10.;for(int i=0;i<int(na);i++){float t=(float(i)+n)*2.39996,r=sr*sqrt((float(i)+.5)/na);vec3 q=wp(u+vec2(cos(t)*px.x/px.y,sin(t))*r)-P;float d=dot(q,q);ao+=max(0.,dot(q,N)-.004*L)/(d+.006)*max(0.,1.-d/(R*R*1.6))*R;}ao=ao*.17*10./na*smoothstep(45.,25.,L);}
 float T0=min(L,46.),ns=hq>.5?36.:16.,st=T0/ns;vec3 s=vec3(0.);for(int i=0;i<int(ns);i++){vec3 p=cp+V*(float(i)+n)*st;vec3 k=(p-g0)/g1;if(min(k.x,min(k.y,k.z))>0.&&max(k.x,max(k.y,k.z))<1.)s+=min(gr(p),vec3(3.));}gl_FragColor=vec4(s*st*.0085,clamp(1.-ao,.15,1.));}`, { hq: { value: 0 }, dt: { value: null }, iV: { value: null }, cp: { value: V3() }, gA: U.gA, gB: U.gB, g0: U.g0, g1: U.g1 }),
          vb: M('void main(){vec4 s=vec4(0.);for(int y=-2;y<=1;y++)for(int x=-2;x<=1;x++)s+=texture2D(a,u+(vec2(float(x),float(y))+.5)*px);gl_FragColor=s/16.;}'),
          fi: M(`uniform sampler2D b,v,dt;uniform mat4 iV,pV;uniform vec3 cp;uniform float mb,ex,tm,nv,hq;vec3 aces(vec3 v){v*=ex/.6;v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
void main(){vec4 h=iV*vec4(vec3(u,texture2D(dt,u).r)*2.-1.,1.);vec3 W=h.xyz/h.w;float L=distance(W,cp);vec4 pc=pV*vec4(W,1.);vec2 ve=(u-(pc.xy/pc.w*.5+.5))*mb*smoothstep(.15,.8,L);ve*=min(1.,.025/max(length(ve),1e-5));if(pc.w<=0.)ve=vec2(0.);vec3 k=vec3(0.);float j=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))-.5;
 if(length(ve)<.0008)k=texture2D(a,u).rgb;else{float nb=hq>.5?16.:8.;for(int i=0;i<int(nb);i++)k+=min(texture2D(a,u+ve*((float(i)+.5+j)/nb-.5)).rgb,vec3(12.));k/=nb;}
 vec4 vv=nv>.5?vec4(0.,0.,0.,1.):texture2D(v,u);float lm=dot(k,vec3(.33));k*=mix(vv.a,1.,smoothstep(.5,1.5,lm));k+=vv.rgb+texture2D(b,u).rgb*.20;k=aces(k);vec2 q=u*2.-1.;k*=1.-.2*pow(dot(q,q)*.5,1.4);k=max(mix(vec3(dot(k,vec3(.3,.6,.1))),k,1.12),0.);k=pow(k,vec3(1./2.2));k+=(fract(sin(dot(u+fract(tm),vec2(12.98,78.23)))*43758.5)-.5)*.014;gl_FragColor=vec4(k,1.);}`, { hq: { value: 0 }, b: { value: null }, v: { value: null }, dt: { value: null }, iV: { value: null }, pV: { value: new T.Matrix4() }, cp: { value: V3() }, mb: { value: 0 }, ex: { value: 1 }, nv: { value: 0 }, tm: U.tm }) };
      }
    }
    if (P.off) { U.rl.value = 0; return R.render(scene, cam); }
    const ph = w.phone; P.vo.uniforms.hq.value = P.fi.uniforms.hq.value = w.fx >= 3 ? 1 : 0; if (P.x !== sz.x || P.y !== sz.y || P.ph !== ph) { P.ph = ph; P.x = sz.x; P.y = sz.y; const f = d => [Math.max(2, sz.x / d | 0), Math.max(2, sz.y / d | 0)]; P.m.setSize(sz.x, sz.y); P.f.setSize(...f(ph ? 3 : 2)); P.v.forEach(q => q.setSize(...f(2))); P.b.forEach((q, i) => q.setSize(...f(2 << i))); }
    const tone = R.toneMapping, au = R.shadowMap.autoUpdate, go = (m, src, to) => { m.uniforms.a.value = src.texture; m.uniforms.px.value.set(1 / src.width, 1 / src.height); P.q.material = m; R.setRenderTarget(to); R.render(P.s, P.cam); }; R.toneMapping = T.NoToneMapping; R.shadowMap.autoUpdate = false; const ac = R.autoClear;
    { const c = P.rc, d = V3(0, 0, -1).applyQuaternion(cam.quaternion), u = V3(0, 1, 0).applyQuaternion(cam.quaternion); c.position.set(cam.position.x, -cam.position.y, cam.position.z); d.y *= -1; u.y *= -1; c.up.copy(u).negate(); c.lookAt(c.position.x + d.x, c.position.y + d.y, c.position.z + d.z); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); U.rM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); const hid = w.mirrorHide.map(o => o.visible); w.mirrorHide.forEach(o => { o.visible = false; }); R.setRenderTarget(P.f); R.clear(); R.render(scene, c); w.mirrorHide.forEach((o, i) => { o.visible = hid[i]; }); U.rf.value = P.f.texture; U.rl.value = 1; }
    R.setRenderTarget(P.m); R.clear(); R.render(scene, cam); P.cv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); P.iv.copy(P.cv).invert();
    if (!ph) { P.vo.uniforms.dt.value = P.m.depthTexture; P.vo.uniforms.iV.value = P.iv; P.vo.uniforms.cp.value.copy(cam.position); { const m = P.vo; m.uniforms.a.value = null; m.uniforms.px.value.set(1 / P.v[0].width, 1 / P.v[0].height); P.q.material = m; R.setRenderTarget(P.v[0]); R.render(P.s, P.cam); } go(P.vb, P.v[0], P.v[1]); }
    P.dn.uniforms.k.value = 1; go(P.dn, P.m, P.b[0]); P.dn.uniforms.k.value = 0; for (let i = 1; i < 7; i++) go(P.dn, P.b[i - 1], P.b[i]); R.autoClear = false; for (let i = 6; i > 0; i--) { P.up.uniforms.k.value = [0, .9, .85, .8, .7, .6, .5][i]; go(P.up, P.b[i], P.b[i - 1]); } R.autoClear = ac;
    const F = P.fi.uniforms, j = P.last.distanceTo(cam.position), dt = Math.min(.05, (performance.now() - (P.at || 0)) / 1000); F.b.value = P.b[0].texture; F.v.value = P.v[1].texture; F.dt.value = P.m.depthTexture; F.iV.value = P.iv; F.pV.value.copy(P.pv); F.cp.value.copy(cam.position); F.nv.value = ph ? 1 : 0; F.mb.value = ph || j > 1.5 || w.still ? 0 : Math.min(1, .009 / Math.max(dt, .004)); F.ex.value = w.exposure; P.at = performance.now(); P.last.copy(cam.position); P.pv.copy(P.cv); go(P.fi, P.m, null); R.toneMapping = tone; R.shadowMap.autoUpdate = au;
  }
  return { U, load, lit, glow, sign, ground, sky, halos, bake, Rides, paint, lin };
})();
