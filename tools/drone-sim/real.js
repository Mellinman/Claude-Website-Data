// Photo-scanned surfaces, plants, mist and film-style finishing for the realistic maps. Files: public/drone-sim-media/jungle/ (made by assets.py).
const REAL = (() => {
  const T = THREE, { rnd, rr } = WORLD.H, V3 = (...a) => new T.Vector3(...a), BASE = window.SIM_ASSETS || '/drone-sim-media/jungle/';
  const tx = {}, kit = {}, U = { tm: RICH.time, sunD: { value: V3(-.39, .515, -.76).normalize() }, hz: { value: new T.Color(.47, .49, .47) }, sc: { value: new T.Color(1.35, .86, .43) }, fd: { value: .0048 } };
  let wait; function load() {
    return wait = wait || (async () => {
      const img = (n, c) => new Promise((ok, no) => new T.TextureLoader().load(BASE + n, t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (c) t.encoding = T.sRGBEncoding; ok(t); }, undefined, () => no(new Error(n))));
      const L = [['stone', 'jpg', 1], ['stone_n', 'jpg'], ['moss', 'jpg', 1], ['ground', 'jpg', 1], ['ground_n', 'jpg'], ['bark', 'jpg', 1], ['bark_n', 'jpg'], ['fern', 'webp', 1], ['anth', 'webp', 1], ['cal', 'webp', 1], ['cards', 'webp', 1]];
      const [b] = await Promise.all([fetch(BASE + 'kit.bin').then(r => { if (!r.ok) throw new Error('kit'); return r.arrayBuffer(); }), ...L.map(async ([n, e, c]) => { tx[n] = await img(n + '.' + e, c); })]);
      const hl = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))), o = 4 + hl;
      for (const n in H) { const h = H[n], P = Float32Array.from(new Int16Array(b, o + h.o[0], h.n * 3), v => v / 32767 * h.s), N = Float32Array.from(new Int8Array(b, o + h.o[1], h.n * 3), v => v / 127), q = Float32Array.from(new Int16Array(b, o + h.o[2], h.n * 2), v => v / 32767 * h.us), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(q, 2)); g.setIndex(new T.BufferAttribute(new Uint16Array(b, o + h.o[3], h.i).slice(), 1)); kit[n] = g; }
    })().catch(e => { wait = null; throw e; });
  }
  // sun-lit mist that lies low; the sky uses the same colours, so distance melts into it
  const MIST = `uniform vec3 sunD,hz,sc;uniform float fd;
vec3 haze(vec3 d){float m=max(dot(d,sunD),0.);return hz*(.92+.25*d.y)+sc*(pow(m,3.)*.34+pow(m,14.)*.42+pow(m,90.)*.9);}
vec3 mist(vec3 c,vec3 p){vec3 r=p-cameraPosition;float l=length(r);vec3 d=r/l;float k=.032,y=max(cameraPosition.y,0.)*k,e=d.y*l*k;float t=fd*l*exp(-min(y,3.))*(abs(e)>.001?(1.-exp(-clamp(e,-6.,20.)))/e:1.);return mix(c,haze(d),1.-exp(-t*(.55+min(l*.012,1.))));}
`;
  const hook = (m, key, u, vs, fs) => { m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, u); s.vertexShader = 'varying vec3 vWP;' + (vs.head || '') + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (vs.begin || '')).replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvWP=(modelMatrix*q).xyz;}');
    let f = s.fragmentShader; for (const [a, b] of fs.rep) { if (!f.includes(a)) console.error('shader hook missing', a); f = f.replace(a, b); }
    s.fragmentShader = 'varying vec3 vWP;\n' + MIST + (fs.head || '') + '\n' + f.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb=mist(gl_FragColor.rgb,vWP);\n#include <tonemapping_fragment>').replace('#include <fog_fragment>', '');
  }; m.customProgramCacheKey = () => 'real' + key; m.fog = false; return m; };
  // scanned surface projected from three sides, with moss, rain streaks and relief
  function scan(o) {
    const m = new T.MeshPhongMaterial({ color: '#fff', vertexColors: true, specular: new T.Color(.045, .042, .036), shininess: 14 });
    return hook(m, 'scan' + (o.kind || 0) + (o.lite ? 'l' : ''), { tA: { value: tx[o.t] }, tN: { value: tx[o.t + '_n'] }, tM: { value: tx.moss }, nt: { value: RICH.noiseTex() }, sl: { value: o.s || .3 }, ms: { value: o.moss ?? .6 }, br: { value: o.br || 1 } }, {}, { head: `uniform sampler2D tA,tN,tM,nt;uniform float sl,ms,br;vec3 gW,gR;float gM;
float ns(vec3 p,vec3 w){return texture2D(nt,p.xz).r*w.y+texture2D(nt,p.zy).r*w.x+texture2D(nt,p.xy).r*w.z;}
vec3 t3(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}
vec3 surf(vec3 p,vec3 n,vec3 c){vec3 w=pow(abs(n),vec3(6.));w/=w.x+w.y+w.z;gW=w;float big=ns(p*.021,w);vec3 q=p*sl;
 vec3 a=t3(tA,q,w);a=mix(a,t3(tA,q*.37+.31,w),.35);c*=a*(.55+.9*big)*br;
 vec3 x=texture2D(tN,q.zy).rgb*2.-1.,y=texture2D(tN,q.xz).rgb*2.-1.,z=texture2D(tN,q.xy).rgb*2.-1.;gR=w.x*vec3(0.,x.y,x.x)+w.y*vec3(y.x,0.,-y.y)+w.z*vec3(z.x,z.y,0.);
 float f1=ns(p*.07,w),f2=ns(p*.43,w);
${o.kind === 1 ? ' gM=0.;float g=dot(c,vec3(.3,.6,.1));c=mix(vec3(g),c,.62)*vec3(.9,1.,.72)*(.6+.7*f2);float mg=smoothstep(.42,.62,f1*.7+f2*.35)*step(4.2,abs(p.x)+step(p.z,-92.)*9.+step(24.,p.z)*9.);c=mix(c,t3(tM,p*.4,w)*vec3(.5,.58,.26)*(.5+.9*f2),mg*.8);' : o.kind === 2 ? ' gM=smoothstep(.58,.74,f1+.25*(f2-.5)+.2*smoothstep(14.,0.,p.y)*ms);' : ' float st=smoothstep(.5,.75,ns(vec3(p.x*.05,p.y*.009,p.z*.05),w)+.22*(f2-.5))*(1.-w.y);c*=1.-.5*st;gM=smoothstep(.70,.94,.3*n.y+f1*.72+f2*.3+ms*.34-.2);'}
 vec3 mo=t3(tM,p*.55,w);mo=mix(mo*vec3(.34,.42,.2),mo*vec3(.82,.88,.42),f2*1.5-.2);c=mix(c,mo,gM*.92);gR*=1.-.35*gM;gR+=(f2-.5)*gM*.5;return c;}
`, rep: [['#include <color_fragment>', '#include <color_fragment>\nvec3 wN=normalize(inverseTransformDirection(vNormal,viewMatrix));diffuseColor.rgb=surf(vWP,wN,diffuseColor.rgb);'], ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(normalize(wN+gR*1.6),0.)).xyz);'], ['#include <specularmap_fragment>', 'float specularStrength=1.-gM*.7;']] });
  }
  // leaves: cut-out scans that glow when the sun is behind them
  function leaf(t, card, tint, far = 48) {
    const m = new T.MeshPhongMaterial({ map: tx[t], alphaTest: card ? .42 : .4, side: T.DoubleSide, specular: new T.Color(card ? .02 : .07, card ? .02 : .075, card ? .015 : .06), shininess: 22 });
    hook(m, 'leaf' + (card ? 1 : 0), { lt: { value: new T.Color(...tint) }, fr: { value: far } }, { head: 'uniform float tm,fr;varying float vH;', begin: card ? 'vH=.5+.5*position.y;float ph=instanceMatrix[3].x*.35+instanceMatrix[3].z*.21;transformed.x+=sin(tm*.9+ph)*.018;transformed.y+=sin(tm*1.7+ph*3.+position.x*3.)*.012;' : 'vH=clamp(position.y*3.2,0.,1.);float ph=instanceMatrix[3].x*.5+instanceMatrix[3].z*.31;transformed.xz+=vec2(sin(tm*1.3+ph),cos(tm*1.1+ph*1.7))*.03*position.y;transformed*=1.-smoothstep(fr*.72,fr,distance(instanceMatrix[3].xyz,cameraPosition));' }, { head: 'varying float vH;uniform vec3 lt;', rep: [
      ['#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=lt*' + (card ? '(.6+.5*vH)' : '(.38+.8*vH)') + ';'],
      ...(card ? [['#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 geometryNormal=normal;']] : []),
      ['#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{vec3 d=normalize(vWP-cameraPosition);float b=max(dot(d,sunD),0.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.5,1.4,.5)*(.13+.8*b*b)*(.3+.7*vH);}']] });
    m.depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: tx[t], alphaTest: .42, side: T.DoubleSide }); return m;
  }
  const cardGeo = i => { const g = new T.PlaneGeometry(2, 2, 2, 2), p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k); p.setZ(k, -.22 * (x * x + y * y)); const v = V3(x * .6, .55 + y * .5, .55).normalize(); n.setXYZ(k, v.x, v.y, v.z); u.setXY(k, (i % 2 + .004 + u.getX(k) * .992) / 2, ((i < 2 ? 1 : 0) + .004 + u.getY(k) * .992) / 2); } return g; };
  // worn block: a cube with soft, chipped edges and darker joints
  function blockGeo(lite, seed, shell) {
    const S = lite ? [-.5, .5] : [-.5, -.41, .41, .5], p = [], c = [], ix = [], n = S.length, h = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19) * 43758.5; return v - Math.floor(v); };
    for (let f = 0; f < 6; f++) { const a = f >> 1, s = f % 2 ? 1 : -1; if (shell && f === 2) continue; const k = p.length / 3; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = [0, 0, 0]; q[a] = s * .5; q[(a + 1) % 3] = S[i]; q[(a + 2) % 3] = S[j]; const e = q.filter(v => Math.abs(v) > .49).length, r = h(...q), d = lite ? 1 : e === 3 ? .945 - r * .045 : e === 2 ? .985 - r * .03 : 1; p.push(q[0] * d, q[1] * d, q[2] * d); const l = lite ? .82 : e > 1 ? .26 : .97; c.push(l, l, l); } for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const A = k + j * n + i, B = A + 1, C = A + n, D = C + 1; s > 0 ? ix.push(A, B, D, A, D, C) : ix.push(A, D, B, A, C, D); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
    if (!lite) { const N = g.attributes.normal, m = new Map(); for (let i = 0; i < N.count; i++) { const K = p.slice(i * 3, i * 3 + 3).map(v => v.toFixed(3)).join(); if (!m.has(K)) m.set(K, [V3(), []]); const e = m.get(K); e[0].add(V3().fromBufferAttribute(N, i)); e[1].push(i); } for (const [v, l] of m.values()) { v.normalize(); l.forEach(i => N.setXYZ(i, v.x, v.y, v.z)); } } return g;
  }
  // instances grouped in tiles, so what is behind you or far away is skipped
  class Field {
    constructor(w, lite) { this.w = w; this.lite = lite; this.t = new Map(); this.o = new T.Object3D(); this.o.rotation.order = 'YXZ'; this.k = {}; }
    kind(n, geo, mat, o = {}) { geo.computeBoundingSphere(); this.k[n] = Object.assign({ geo, mat, S: 32, far: 1e9, cast: true, R: geo.boundingSphere.radius + geo.boundingSphere.center.length() }, o); }
    add(n, x, y, z, s, ry = 0, rx = 0, rz = 0, col) { const o = this.o, K = this.k[n], q = Array.isArray(s) ? s : [s, s, s]; o.position.set(x, y, z); o.scale.set(...q); o.rotation.set(rx, ry, rz); o.updateMatrix(); const i = n + Math.floor(x / K.S) + ',' + Math.floor(z / K.S); let t = this.t.get(i); if (!t) this.t.set(i, t = { K, m: [], c: [], b: new T.Box3() }); const r = Math.max(...q) * K.R; t.b.expandByPoint(V3(x - r, y - r, z - r)); t.b.expandByPoint(V3(x + r, y + r, z + r)); t.m.push(o.matrix.clone()); t.c.push(col || '#fff'); }
    done() { const C = new T.Color(); let tris = 0; for (const { K, m, c, b } of this.t.values()) { const g = new T.BufferGeometry(); g.index = K.geo.index; Object.assign(g.attributes, K.geo.attributes); g.boundingSphere = b.getBoundingSphere(new T.Sphere()); const I = new T.InstancedMesh(g, K.mat, m.length); m.forEach((x, i) => { I.setMatrixAt(i, x); I.setColorAt(i, C.set(c[i]).convertSRGBToLinear()); }); I.castShadow = K.cast; I.receiveShadow = true; if (K.mat.depth) I.customDepthMaterial = K.mat.depth; I.userData = { far: K.far, s: g.boundingSphere }; this.w.scene.add(I); (this.w.tiles = this.w.tiles || []).push(I); tris += g.index.count / 3 * m.length; (this.n = this.n || {})[K.geo.uuid] = 0; } this.w.fieldTris = tris; this.t.clear(); return tris; }
  }
  // from here on, stone boxes are laid as courses of separate blocks. Collisions keep the exact original boxes.
  function masonry(k, F, lite) {
    const box = k.box.bind(k), cyl = k.cyl.bind(k), g = [0, 1, 2].map(i => blockGeo(lite, i)); g.forEach((q, i) => { F.kind('b' + i, q, k.mats.st, { S: 40 }); F.kind('s' + i, blockGeo(lite, i, 1), k.mats.st, { S: 40, cast: false }); }); const J = lite ? 1.5 : 1;
    const one = (x, y, z, w, h, d, yaw, col, sh) => { const v = rr(.8, 1.12), C = new T.Color(col).multiplyScalar(v); F.add((sh ? 's' : 'b') + Math.floor(rnd() * 3), x, y, z, [w, h, d], yaw + rr(-.008, .008), rr(-.006, .006), rr(-.006, .006), '#' + C.getHexString()); };
    k.box = (m, x, y, z, w, h, d, yaw = 0, color = '#fff', solid = true, uv) => {
      if (m !== 'st' && m !== 'big') return box(m, x, y, z, w, h, d, yaw, color, solid, uv);
      const c = Math.cos(yaw), s = Math.sin(yaw); if (solid) k.col.push({ t: 0, x, y, z, w: w / 2, h: h / 2, d: d / 2, c, s, r: Math.hypot(w, h, d) / 2 });
      if (Math.max(w, d) <= 3 && h <= 2.2) return one(x, y, z, w, h, d, yaw, color);
      box('core', x, y, z, w - Math.min(.7, w * .3), h - .1, d - Math.min(.7, d * .3), yaw, '#6f6b5c', false); const at = (a, b, e, W, H, D) => one(x + a * c + e * s, y + b, z - a * s + e * c, W, H, D, yaw, color, 1), nc = Math.max(1, Math.round(h / (1.12 * J))), H = h / nc, th = Math.min(1.1, w / 2, d / 2);
      const run = (L, f) => { let a = 0, i = 0; while (a < L - .01) { let q = Math.min(rr(1.25, 2.6) * J, L - a); if (L - a - q < .6) q = L - a; f(a + q / 2 - L / 2, q); a += q; } };
      for (let i = 0; i < nc; i++) { const b = -h / 2 + (i + .5) * H; if (d < 2.3) { run(w, (a, q) => at(a, b, rr(-.03, .03), q - .03, H - .02, d)); continue; } if (w < 2.3) { run(d, (a, q) => at(rr(-.03, .03), b, a, w, H - .02, q - .03)); continue; }
        for (const e of [-1, 1]) { run(w, (a, q) => at(a, b, e * (d / 2 - th / 2 + rr(-.04, .05)), q - .03, H - .02, th)); if (d > 2.3) run(d - th * 2, (a, q) => at(e * (w / 2 - th / 2 + rr(-.04, .05)), b, a, th, H - .02, q - .03)); } }
    };
    k.cyl = (m, x, y0, z, r0, r1, h, color, solid = true, seg) => {
      if (m !== 'st' || r0 < .7) return cyl(m, x, y0, z, r0, r1, h, color, solid, seg);
      const n = lite ? 14 : 28, E = [0, .05, .14, .5, .86, .95, 1], q = [.9, .97, 1, 1.005, 1, .97, .9], P = [], ix = [], B = k.b.st, b0 = B.p.length / 3, C = new T.Color(color).convertSRGBToLinear(), sd = rnd() * 9, g = new T.BufferGeometry(), col = [], uv = [];
      E.forEach((t, j) => { for (let i = 0; i <= n; i++) { const a = i % n / n * 6.28319, r = (r0 + (r1 - r0) * t) * (q[j] + .022 * Math.sin(a * 3 + sd) * Math.sin(a * 7 + sd * 2 + t * 4) - (j % 6 ? 0 : .05 * Math.max(0, Math.sin(a * 5 + sd * 5)))); P.push(x + Math.cos(a) * r, y0 + h * t, z + Math.sin(a) * r); const l = j % 6 ? j === 1 || j === 5 ? .75 : 1 : .4; col.push(C.r * l, C.g * l, C.b * l); uv.push(0, 0); } });
      for (let j = 0; j < 6; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } for (const j of [0, 6]) { const k0 = P.length / 3; P.push(x, y0 + h * E[j], z); col.push(C.r, C.g, C.b); uv.push(0, 0); for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; j ? ix.push(k0, a + 1, a) : ix.push(k0, a, a + 1); } }
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal; for (let j = 0; j < 7; j++) { const a = j * (n + 1), b = a + n, v = V3().fromBufferAttribute(N, a).add(V3().fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
      for (const v of P) B.p.push(v); for (const v of N.array) B.n.push(v); B.u.push(...uv); B.c.push(...col); for (const i of ix) B.i.push(i + b0);
      if (solid) k.col.push({ t: 1, x, y: y0 + h / 2, z, w: Math.max(r0, r1), h: h / 2, r: Math.hypot(Math.max(r0, r1), h / 2) });
    };
  }
  function sky(w, o) {
    const S = new T.Mesh(new T.SphereGeometry(1500, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: Object.assign({ nt: { value: RICH.noiseTex() } }, U), vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 v;uniform sampler2D nt;' + MIST + 'void main(){vec3 d=normalize(v);float y=max(d.y,0.),m=max(dot(d,sunD),0.);vec3 h=haze(d),k=mix(h,vec3(.30,.44,.58)+sc*pow(m,5.)*.7,smoothstep(.08,.75,y)*.8);vec2 q=d.xz/(y+.25)*.13;float c=smoothstep(.42,.72,texture2D(nt,q).r*.65+texture2D(nt,q*3.1+.2).g*.35);k=mix(k,h*1.12+.08,c*.6*smoothstep(.05,.3,y));k+=vec3(9.,6.6,3.8)*smoothstep(.9988,.9996,m);gl_FragColor=vec4(k,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' }));
    S.frustumCulled = false; w.scene.add(S); w.sky = S; w.sun = U.sunD.value.clone(); w.scene.fog = new T.FogExp2(new T.Color(.6, .57, .5), .006);
    w.scene.add(new T.HemisphereLight(new T.Color(.78, .86, .92), new T.Color(.36, .31, .2), o.hi)); const L = w.light = new T.DirectionalLight(new T.Color(1, .80, .54), o.li); L.shadow.mapSize.set(o.lite ? 1024 : 3072, o.lite ? 1024 : 3072); Object.assign(L.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 1, far: 260 }); L.shadow.bias = -.0007; L.shadow.normalBias = .1; w.scene.add(L, L.target);
  }
  const FL = []; let flM; function flame(w, x, y, z, s) {
    flM = flM || new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { tm: U.tm, nt: { value: RICH.noiseTex() } }, vertexShader: 'varying vec2 u;varying float r;void main(){u=uv;vec4 c=modelMatrix*vec4(0.,0.,0.,1.);r=fract(c.x*.37+c.z*.71);float s=length(modelMatrix[0].xyz);vec3 e=normalize(vec3(cameraPosition.x-c.x,0.,cameraPosition.z-c.z)),t=vec3(e.z,0.,-e.x);gl_Position=projectionMatrix*viewMatrix*vec4(c.xyz+(t*position.x+vec3(0.,position.y,0.))*s,1.);}',
      fragmentShader: 'varying vec2 u;varying float r;uniform float tm;uniform sampler2D nt;void main(){float n=texture2D(nt,vec2(u.x*.16+r,u.y*.13-tm*.42+r)).r,k=texture2D(nt,vec2(u.x*.4-r,u.y*.24-tm*.8)).g,y=u.y;float x=(u.x-.5)*2.+(n-.5)*1.5*y;float w=.62*pow(max(1.-y,0.),.75)*smoothstep(-.08,.16,y)+.02;float b=smoothstep(1.,.15,abs(x)/w)*smoothstep(1.,.55,y+(k-.45)*1.1);vec3 c=mix(vec3(1.,.16,.02),vec3(1.,.62,.2),smoothstep(.25,.95,b));gl_FragColor=vec4(c*b*3.2,b);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' });
    const m = new T.Mesh(new T.PlaneGeometry(1.5, 2.2), flM); m.position.set(x, y + s * .35, z); m.scale.setScalar(s); w.scene.add(m);
  }
  // finishing: bloom, sun rays through gaps in the canopy, film curve
  let P; function post(R, scene, cam, w) {
    const sz = R.getDrawingBufferSize(new T.Vector2());
    if (!P) {
      if (!R.capabilities.isWebGL2 || !(R.extensions.get('EXT_color_buffer_float') || R.extensions.get('EXT_color_buffer_half_float'))) { P = { off: true }; } else {
        const rt = (ms) => { const q = new (ms ? T.WebGLMultisampleRenderTarget : T.WebGLRenderTarget)(4, 4, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: !!ms, stencilBuffer: false }); if (ms) q.samples = 4; q.texture.generateMipmaps = false; return q; };
        const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', M = (f, un) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: un, vertexShader: vs, fragmentShader: 'varying vec2 u;uniform sampler2D a;' + f });
        const q = new T.Mesh(new T.PlaneGeometry(2, 2)), s = new T.Scene(); q.frustumCulled = false; s.add(q);
        P = { m: rt(1), b: [rt(), rt()], c: [rt(), rt()], r: [rt(), rt()], q, s, cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), x: 0, y: 0,
          br: M('uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++)c+=min(texture2D(a,u+px*vec2(i<2?-1.:1.,i==0||i==2?-1.:1.)).rgb,vec3(8.));c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.85,1.7,l),1.);}', { a: { value: null }, px: { value: new T.Vector2() } }),
          bl: M('uniform vec2 px;void main(){vec3 c=texture2D(a,u).rgb*.2;float s=.2;for(int i=1;i<7;i++){float f=float(i),w=.2*exp(-f*f*.075);c+=(texture2D(a,u+px*f*1.5).rgb+texture2D(a,u-px*f*1.5).rgb)*w;s+=2.*w;}gl_FragColor=vec4(c/s,1.);}', { a: { value: null }, px: { value: new T.Vector2() } }),
          ry: M('uniform vec2 sp;uniform float g;void main(){vec2 d=(sp-u)*g/20.;vec3 c=vec3(0.);float k=1.,s=0.;vec2 q=u;for(int i=0;i<20;i++){c+=texture2D(a,clamp(q,.001,.999)).rgb*k;s+=k;k*=.95;q+=d;}gl_FragColor=vec4(c/s,1.);}', { a: { value: null }, sp: { value: new T.Vector2() }, g: { value: .5 } }),
          fi: M(`uniform sampler2D b,c,r;uniform float ex,ra,tm;uniform vec3 sc;vec3 aces(vec3 v){v*=ex/.6;v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
void main(){vec3 k=texture2D(a,u).rgb+texture2D(b,u).rgb*.13+texture2D(c,u).rgb*.12;k+=texture2D(r,u).rgb*ra*sc*.42;k=aces(k);vec2 q=u*2.-1.;k*=1.-.2*pow(dot(q,q)*.5,1.4);k=mix(k,k*k*(3.-2.*k),.38);k*=vec3(1.03,1.,.95);k=pow(k,vec3(1./2.2));k+=(fract(sin(dot(u+fract(tm),vec2(12.98,78.23)))*43758.5)-.5)*.016;gl_FragColor=vec4(k,1.);}`, { a: { value: null }, b: { value: null }, c: { value: null }, r: { value: null }, ex: { value: 1 }, ra: { value: 0 }, tm: U.tm, sc: U.sc }) };
      }
    }
    if (P.off) return R.render(scene, cam);
    if (P.x !== sz.x || P.y !== sz.y) { P.x = sz.x; P.y = sz.y; const f = d => [Math.max(2, sz.x / d | 0), Math.max(2, sz.y / d | 0)]; P.m.setSize(sz.x, sz.y); P.b.forEach(q => q.setSize(...f(4))); P.r.forEach(q => q.setSize(...f(4))); P.c.forEach(q => q.setSize(...f(16))); }
    const tone = R.toneMapping, go = (m, src, to) => { m.uniforms.a.value = src.texture; P.q.material = m; R.setRenderTarget(to); R.render(P.s, P.cam); }, blur = (p, a) => { P.bl.uniforms.px.value.set(1 / a.width, 0); go(P.bl, p[0], p[1]); P.bl.uniforms.px.value.set(0, 1 / a.height); go(P.bl, p[1], p[0]); };
    R.toneMapping = T.NoToneMapping; R.setRenderTarget(P.m); R.render(scene, cam); const au = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
    P.br.uniforms.px.value.set(1 / sz.x, 1 / sz.y); go(P.br, P.m, P.b[0]);
    const v = U.sunD.value.clone().multiplyScalar(900).add(cam.position), f = V3(0, 0, -1).applyQuaternion(cam.quaternion).dot(U.sunD.value); v.project(cam); const k = Math.max(0, Math.min(1, (f - .1) / .45));
    P.fi.uniforms.ra.value = k; if (k > 0) { P.ry.uniforms.sp.value.set(v.x * .5 + .5, v.y * .5 + .5); P.ry.uniforms.g.value = .62; go(P.ry, P.b[0], P.r[1]); P.ry.uniforms.g.value = .16; go(P.ry, P.r[1], P.r[0]); }
    blur(P.b, P.b[0]); P.bl.uniforms.px.value.set(1 / P.c[0].width, 0); go(P.bl, P.b[0], P.c[1]); P.bl.uniforms.px.value.set(0, 1 / P.c[0].height); go(P.bl, P.c[1], P.c[0]);
    P.fi.uniforms.b.value = P.b[0].texture; P.fi.uniforms.c.value = P.c[0].texture; P.fi.uniforms.r.value = P.r[0].texture; P.fi.uniforms.ex.value = w.exposure; go(P.fi, P.m, null); R.toneMapping = tone; R.shadowMap.autoUpdate = au;
  }
  return { load, tx, kit, scan, leaf, cardGeo, Field, masonry, sky, flame, post, hook, U };
})();
