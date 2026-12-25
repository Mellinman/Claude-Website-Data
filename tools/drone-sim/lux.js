// The jungle temple's level of finish for the seven wonders: traced bounce light worked out in the browser, sharp shadows near the drone,
// contact shade and sun shafts, scanned trees, thick ground plants, building fronts and water. wonder.js and taj.js both use it.
const LUX = (() => {
  const T = THREE, PI = Math.PI, V3 = (...a) => new T.Vector3(...a), hex = h => new T.Color(h).convertSRGBToLinear(), BASE = window.SIM_ASSETS || '/drone-sim-media/jungle/', tx = {};
  let seed = 11; const rn = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rn() * (b - a), pick = a => a[rn() * a.length | 0];
  const U = { gA: { value: null }, gB: { value: null }, g0: { value: V3() }, g1: { value: V3(1, 1, 1) }, go: { value: 2 }, gOn: { value: 0 }, sunW: { value: V3(0, 1, 0) }, sunC: { value: new T.Color() }, tm: RICH.time, nt: { value: null }, rooms: { value: [...Array(14)].map(() => new T.Vector4(0, -1e5, 0, 0)) }, rHalf: { value: V3(1, 1, 1) }, haz: { value: new T.Vector4(.5, 0, 0, 0) }, fill: { value: V3() } };
  const gl2 = () => WORLD.R.capabilities.isWebGL2;

  // ---------- files ----------
  const hiRes = lite => !lite && (WORLD.extra || !matchMedia('(pointer:coarse)').matches);
  const wait = {}; const one = (n, srgb) => wait[n] = wait[n] || new Promise((ok, no) => new T.TextureLoader().load(BASE + n, t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.encoding = T.sRGBEncoding; tx[n.replace(/.*\/|\..*/g, '')] = t; ok(); }, undefined, () => { wait[n] = null; no(new Error(n)); }));
  const load = () => { U.nt.value = RICH.noiseTex(); return Promise.all([one('cards.webp', 1), one('cover.webp', 1), one('bark.jpg', 1), one('bark_n.jpg'), REAL.kitOnly()]); };

  // ---------- shader patches every wonder material goes through ----------
  const HEMI = /#if \( NUM_HEMI_LIGHTS > 0 \)[\s\S]*?#pragma unroll_loop_end\s*#endif/, DIR = /#if \( NUM_DIR_LIGHTS > 0 \) && defined\( RE_Direct \)[\s\S]*?#pragma unroll_loop_end\s*#endif/;
  // light 0 is the sun with a shadow map of the whole site; light 1 is black and only carries a sharp shadow map that follows the drone
  const SUN = `#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  getDirectionalDirectLightIrradiance(directionalLights[0],geometry,directLight);
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  if(receiveShadow){float sh=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
   #if NUM_DIR_LIGHT_SHADOWS > 1
   vec3 sq=vDirectionalShadowCoord[1].xyz/vDirectionalShadowCoord[1].w;float sk=smoothstep(.49,.42,max(abs(sq.x-.5),abs(sq.y-.5)))*step(sq.z,1.);
   if(sk>0.)sh=mix(sh,getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,directionalLightShadows[1].shadowBias,directionalLightShadows[1].shadowRadius,vDirectionalShadowCoord[1]),sk);
   #endif
   directLight.color*=sh;}
  #endif
  RE_Direct(directLight,geometry,material,reflectedLight);
  #endif`;
  const LITH = T.ShaderChunk.lights_fragment_begin.replace(DIR, () => SUN), LIT = LITH.replace(HEMI, ''); if (!DIR.test(T.ShaderChunk.lights_fragment_begin)) console.error('lux: light hook missing');
  const PARS = `varying vec3 vFW;uniform vec3 sunW,sunC;uniform vec4 haz;uniform vec3 fill;uniform highp vec4 rooms[14];uniform vec3 rHalf;
#ifdef WGI
uniform highp sampler3D gA,gB;uniform vec3 g0,g1;uniform float go,gOn;
#endif
vec4 luxAmb(vec3 n){float v=1.;vec3 b=vec3(0.);
#ifdef WGI
 vec3 q=(vFW+n*go-g0)/g1,e=min(q,1.-q);float k=gOn*smoothstep(0.,.05,min(e.x,min(e.y,e.z)));
 if(k>0.){vec4 a=texture(gA,q);vec3 d=texture(gB,q).xyz*2.-1.;float f=1.+dot(d,n);v=mix(1.,a.a*1.12*clamp(f,.3,1.6),k);b=k*a.rgb*a.rgb*3.*clamp(f,.35,1.6);}
#endif
#ifdef ROOMS
 for(int i=0;i<14;i++){vec3 p=vFW+n*.3-rooms[i].xyz;float c=cos(rooms[i].w),s=sin(rooms[i].w);p.xz=vec2(p.x*c-p.z*s,p.x*s+p.z*c);vec3 a=abs(p)-rHalf;float m=max(a.x,max(a.y,a.z));if(m<0.){float w=min(-a.x*.35,1.)*.55+.0;v*=mix(.75,.38,smoothstep(0.,2.6,-a.z));b+=vec3(.17,.135,.10)*mix(.55,1.,smoothstep(3.2,0.,-a.z));}}
#endif
 b+=fill*(1.-min(v,1.))*(.8+.2*n.y);return vec4(b,min(v,1.25));}
vec3 luxHaze(vec3 c,vec3 fc,float fd){vec3 r=vFW-cameraPosition;float L=length(r);vec3 d=r/max(L,.001);float m=max(dot(d,sunW),0.);
 float k=haz.y,h0=exp(-clamp((cameraPosition.y-haz.x)*k,-1.5,6.)),e=r.y*k,av=h0*(abs(e)>.002?(1.-exp(-clamp(e,-5.,30.)))/e:1.);
 float t=fd*L;float f=1.-exp(-t*t-haz.z*L*av);vec3 q=fc*(.94+.1*d.y)+sunC*haz.w*(pow(m,4.)*.35+pow(m,24.)*.5);return mix(c,q,f*.96);}
`;
  // o.hemi keeps the sky light for materials the environment picture can't light (leaves)
  const fix = (s, o = {}) => {
    Object.assign(s.uniforms, U); const G = gl2() ? '#define WGI\n' : '';
    if (!s.vertexShader.includes('vFW')) s.vertexShader = 'varying vec3 vFW;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvFW=cameraPosition+mvPosition.xyz*mat3(viewMatrix);');
    s.fragmentShader = G + (WORLD.rooms ? '#define ROOMS\n' : '') + PARS + s.fragmentShader.replace('#include <lights_fragment_begin>', () => o.hemi ? LITH : LIT)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n{vec3 nW=normalize((vec4(normal,0.)*viewMatrix).xyz);vec4 g=luxAmb(nW);reflectedLight.indirectDiffuse*=g.a;reflectedLight.indirectDiffuse+=g.rgb*diffuseColor.rgb;\n#ifdef STANDARD\nreflectedLight.indirectSpecular*=min(g.a,1.);\n#endif\n}`)
      .replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', '#ifdef USE_FOG\ngl_FragColor.rgb=luxHaze(gl_FragColor.rgb,fogColor,fogDensity);\n#endif\n#include <tonemapping_fragment>');
  };

  // ---------- the sun: call once per map after its main light exists ----------
  // air: how milky the sunlit air is, base: height it thins out from
  function light(w, lite, sun, o = {}) {
    seed = 11; U.sunW.value.copy(sun); U.sunC.value.copy(w.light.color).multiplyScalar(w.light.intensity); U.gOn.value = 0; { const c = hex(o.fill || '#a89a88'), k = o.fillK ?? .16; U.fill.value.set(c.r * k, c.g * k, c.b * k); } U.haz.value.set(o.base || 0, o.fall ?? .03, o.low || 0, o.glow ?? .5); U.rooms.value.forEach(v => v.set(0, -1e5, 0, 0)); w.vis = null; w.lux = { trees: [], ticks: [], lite };
    w.air = { base: o.base || 0, fall: o.fall ?? .03, k: o.air ?? .004, r: o.ao || 1.5 };
    if (!lite) { const L = new T.DirectionalLight(0x000000, 1), c = 44; L.castShadow = true; L.shadow.mapSize.setScalar(WORLD.extra ? 4096 : 3072); Object.assign(L.shadow.camera, { left: -c, right: c, top: c, bottom: -c, near: 1, far: 420 }); L.shadow.bias = -.0006; L.shadow.normalBias = .035; L.shadow.autoUpdate = false; w.scene.add(L, L.target); w.lux.near = L; w.lux.at = V3(1e9, 0, 0); }
  }
  const D0 = V3(), D1 = V3();
  function tick(w, cam) {
    const X = w.lux, p = cam.position; if (!X) return;
    if (X.near) { cam.getWorldDirection(D0); D1.copy(p).addScaledVector(D0, 24); if (X.at.distanceTo(D1) > 9) { X.at.copy(D1); const s = 1.0, L = X.near; L.target.position.set(Math.round(D1.x / s) * s, Math.round(D1.y / s) * s, Math.round(D1.z / s) * s); L.position.copy(L.target.position).addScaledVector(U.sunW.value, 210); L.target.updateMatrixWorld(); L.updateMatrixWorld(); L.shadow.needsUpdate = true; WORLD.R.shadowMap.needsUpdate = true; } }
    const k = REAL.U.dk.value; for (const t of X.trees) { const d = t.c.distanceTo(p) - t.r, l = d < 34 * k ? 0 : d < 150 * k ? 1 : 2; if (l !== t.l) { t.l = l; t.I.geometry = t.g[l]; if (t.S) t.S.visible = l < 2; } }
    for (const f of X.ticks) f(p, cam);
    // eyes adjust where little sky is seen
    if (w.vis) { const v = w.vis(p.x, p.y, p.z), n = performance.now(), dt = Math.min(.1, (n - (X.t || 0)) / 1000); X.t = n; X.e = X.e == null || w.clock != null ? v : X.e + (v - X.e) * Math.min(1, dt * 2.5); X.ex = X.ex ?? w.exposure; w.exposure = X.ex * (1 + 1.1 * Math.pow(1 - Math.min(1, X.e), 2.)); }
  }

  // ---------- bounce light: the site as blocks, swept from 17 sky directions, the sun, then 26 directions of bounce ----------
  function bake(w, B, o = {}) {
    if (!gl2()) return; const t0 = performance.now(), [x0, x1, y0, y1, z0, z1] = B, q = (o.cell || 2.5) * (w.lux.lite ? 1.5 : 1), nx = Math.ceil((x1 - x0) / q), ny = Math.ceil((y1 - y0) / q), nz = Math.ceil((z1 - z0) / q), n = nx * ny * nz, op = new Float32Array(n), at = w.ground.at, id = (i, j, k) => (k * ny + j) * nx + i;
    const gc = hex(o.ground || '#8a8468'), wc = hex(o.wall || '#b8a88c'), alb = new Float32Array(n * 3);
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const h = at(x0 + (i + .5) * q, z0 + (k + .5) * q); for (let j = 0; j < ny; j++) { const c = id(i, j, k), a = Math.max(0, Math.min(1, (h - y0 - j * q) / q)); op[c] = a > .3 ? 1 : 0; alb[c * 3] = gc.r; alb[c * 3 + 1] = gc.g; alb[c * 3 + 2] = gc.b; } }
    const v3 = q * q * q; for (const c of w.kit.col) {
      const r = c.r + q; if (c.x + r < x0 || c.x - r > x1 || c.z + r < z0 || c.z - r > z1 || c.y + r < y0 || c.y - r > y1) continue;
      const W = c.w, H = c.t === 2 ? c.w : c.h, D = c.t ? c.w : c.d, a = Math.max(1, Math.ceil(2 * W / q * 1.6)), b = Math.max(1, Math.ceil(2 * H / q * 1.6)), d = Math.max(1, Math.ceil(2 * D / q * 1.6)), dv = 8 * W * H * D / (a * b * d) / v3 * (c.t === 2 && c.leaf !== 0 ? .5 : 1), C = c.t ? 1 : c.c, S = c.t ? 0 : c.s, th = Math.min(W, H, D) * 2, boost = c.t === 2 ? 1 : Math.max(1, Math.min(6, q / Math.max(.3, th)));
      for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) for (let k = 0; k < d; k++) { const u = ((i + .5) / a * 2 - 1), v = ((j + .5) / b * 2 - 1), e = ((k + .5) / d * 2 - 1); if (c.t && u * u + e * e + (c.t === 2 ? v * v : 0) > 1) continue; const X = Math.floor((c.x + u * W * C + e * D * S - x0) / q), Y = Math.floor((c.y + v * H - y0) / q), Z = Math.floor((c.z - u * W * S + e * D * C - z0) / q); if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue; const m = id(X, Y, Z), g = dv * boost; if (op[m] < 1) { op[m] = Math.min(1, op[m] + g); alb[m * 3] = wc.r; alb[m * 3 + 1] = wc.g; alb[m * 3 + 2] = wc.b; } }
    }
    const N = [nx, ny, nz], ST = [1, nx, nx * ny], out = new Float32Array(n * 3);
    // light travelling from direction d: each slice is read from the one before it
    const sweep = (d, ch, edge, E, hit) => {
      const A = d.map(Math.abs), m = A[0] >= A[1] && A[0] >= A[2] ? 0 : A[1] >= A[2] ? 1 : 2, u = m === 0 ? 1 : 0, v = m === 2 ? 1 : 2, s = Math.sign(d[m]), a = d[u] / A[m], b = d[v] / A[m], iu = Math.floor(a), iv = Math.floor(b), fu = a - iu, fv = b - iv, w0 = (1 - fu) * (1 - fv), w1 = fu * (1 - fv), w2 = (1 - fu) * fv, w3 = fu * fv, NM = N[m], NU = N[u], NV = N[v], SM = ST[m] * s, SU = ST[u], SV = ST[v];
      for (let t = 0; t < NM; t++) { const kk = s > 0 ? NM - 1 - t : t; for (let j = 0; j < NV; j++) { const j0 = j + iv, j1 = j0 + 1, J0 = j0 >= 0 && j0 < NV, J1 = j1 >= 0 && j1 < NV; for (let i = 0; i < NU; i++) {
        const c = kk * ST[m] + j * SV + i * SU, i0 = i + iu, i1 = i0 + 1, I0 = i0 >= 0 && i0 < NU, I1 = i1 >= 0 && i1 < NU, p = c + SM + iu * SU + iv * SV, o1 = op[c];
        for (let h = 0; h < ch; h++) { let L; if (!t) L = edge; else L = (I0 && J0 ? out[p * ch + h] : edge) * w0 + (I1 && J0 ? out[(p + SU) * ch + h] : edge) * w1 + (I0 && J1 ? out[(p + SV) * ch + h] : edge) * w2 + (I1 && J1 ? out[(p + SU + SV) * ch + h] : edge) * w3; hit(c, h, L); out[c * ch + h] = L * (1 - o1) + (E ? E[c * ch + h] * o1 : 0); }
      } } }
    };
    const vis = new Float32Array(n), dir = new Float32Array(n * 3), sunV = new Float32Array(n), S = U.sunW.value, dirs = []; for (let e of [.22, .75]) for (let i = 0; i < 8; i++) { const a = (i + e) / 8 * 6.2832; dirs.push([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]); } dirs.push([.02, 1, .01]);
    let mean = 0; for (const d of dirs) mean += d[1]; mean /= dirs.length; for (const d of dirs) sweep(d, 1, 1, null, (c, h, L) => { vis[c] += L; dir[c * 3] += L * d[0]; dir[c * 3 + 1] += L * d[1]; dir[c * 3 + 2] += L * d[2]; });
    for (let c = 0; c < n; c++) { const l = Math.max(.001, vis[c]); dir[c * 3] /= l; dir[c * 3 + 1] = dir[c * 3 + 1] / l - mean; dir[c * 3 + 2] /= l; vis[c] /= dirs.length; }
    sweep([S.x, S.y, S.z], 1, 1, null, (c, h, L) => { sunV[c] = L; });
    const sc = U.sunC.value, sky = hex(o.sky || '#b8c8e0'), sk = o.skyK ?? .8, E = new Float32Array(n * 3), acc = new Float32Array(n * 3), SC = [sc.r, sc.g, sc.b], SK = [sky.r * sk, sky.g * sk, sky.b * sk]; for (let c = 0; c < n; c++) if (op[c] > 0) for (let h = 0; h < 3; h++) E[c * 3 + h] = alb[c * 3 + h] * (SC[h] * .55 * sunV[c] + SK[h] * vis[c]);
    const all = []; for (let y = -1; y < 2; y++) for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832 + .13, e = y * .8; all.push([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]); } all.push([.01, 1, .02], [.02, -1, .01]);
    const E1 = E.slice(), dirs2 = all.filter((_, i) => i % 2 === 0); for (const d of dirs2) sweep(d, 3, 0, E1, (c, h, L) => { acc[c * 3 + h] += L; }); for (let c = 0; c < n * 3; c++) { E[c] += op[c / 3 | 0] > 0 ? alb[c] * acc[c] / dirs2.length * (o.bounce ?? 1) : 0; acc[c] = 0; }
    for (const d of all) sweep(d, 3, 0, E, (c, h, L) => { acc[c * 3 + h] += L; });
    // walls take the light of the open cells beside them, so nothing dark bleeds onto a sunny face
    const near = [1, -1, nx, -nx, nx * ny, -nx * ny], A8 = new Uint8Array(n * 4), B8 = new Uint8Array(n * 4), bk = (o.bounce ?? 1) / all.length; for (let c = 0; c < n; c++) {
      let a = [vis[c], acc[c * 3], acc[c * 3 + 1], acc[c * 3 + 2], dir[c * 3], dir[c * 3 + 1], dir[c * 3 + 2]]; if (op[c] > .6) { let k = 0; const s = [0, 0, 0, 0, 0, 0, 0]; for (const e of near) { const m = c + e; if (m < 0 || m >= n || op[m] > .6) continue; k++; s[0] += vis[m]; for (let h = 0; h < 3; h++) { s[1 + h] += acc[m * 3 + h]; s[4 + h] += dir[m * 3 + h]; } } if (k) a = s.map(v => v / k); }
      for (let h = 0; h < 3; h++) { A8[c * 4 + h] = Math.min(255, Math.sqrt(a[1 + h] * bk / 3) * 255); B8[c * 4 + h] = Math.max(0, Math.min(255, (a[4 + h] * .5 + .5) * 255)); } A8[c * 4 + 3] = Math.min(255, a[0] * 255); B8[c * 4 + 3] = 255; }
    const g = REAL.grid3([nx, ny, nz], A8, B8); U.gA.value = g[0]; U.gB.value = g[1]; U.g0.value.set(x0, y0, z0); U.g1.value.set(nx * q, ny * q, nz * q); U.go.value = q * .8; U.gOn.value = 1;
    w.vis = (x, y, z) => { const i = Math.floor((x - x0) / q), j = Math.floor((y - y0) / q), k = Math.floor((z - z0) / q); return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? 1 : op[id(i, j, k)] > .6 ? A8[id(i, j, k) * 4 + 3] / 255 : vis[id(i, j, k)]; }; w.bakeMs = Math.round(performance.now() - t0);
  }

  // ---------- leaves ----------
  // the scans' own colour is mostly dropped, so each tree takes the colour it is given
  const GAIN = { cards: [20, 9.8, 9.6, 11.9], cover: [8.8, 4.8, 5.2, 9.7] };
  function leafMat(name, o = {}) {
    const lite = o.lite, m = new T.MeshPhongMaterial({ map: tx[name], alphaTest: lite ? .4 : .1, alphaToCoverage: !lite, side: T.DoubleSide, vertexColors: true, specular: new T.Color(.025, .028, .02), shininess: 16 }), g = GAIN[name];
    m.onBeforeCompile = s => { fix(s, { hemi: 1 }); if (o.vertex) o.vertex(s); else s.vertexShader = 'uniform float tm;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n{float ph=instanceMatrix[3].x*.35+instanceMatrix[3].z*.21;transformed.xz+=vec2(sin(tm*.9+ph+position.y*4.),cos(tm*1.1+ph*1.7+position.x*6.))*.008*position.y;}\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `{vec4 t=texture2D(map,vUv);vec2 dx=dFdx(vUv)*2048.,dy=dFdy(vUv)*2048.;t.a*=1.+max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))))*${name === 'cover' ? '.15' : '.26'};
 float g=vUv.y>.5?(vUv.x<.5?${g[0].toFixed(1)}:${g[1].toFixed(1)}):(vUv.x<.5?${g[2].toFixed(1)}:${g[3].toFixed(1)});vec3 c=pow(t.rgb,vec3(2.2));float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,${(o.own ?? .3).toFixed(2)})*g;c=c/(1.+.22*dot(c,vec3(.33)));
 ${lite || name !== 'cards' ? '' : 'vec2 lf=vUv*11.;vec4 L=textureGrad(map,fract(lf)*.4+vec2(.05,.55),dFdx(lf)*.4,dFdy(lf)*.4);float lk=clamp(dot(L.rgb,vec3(1.6))*L.a,0.,1.),nr=smoothstep(70.,20.,distance(vFW,cameraPosition));c*=mix(1.,.62+.8*lk,nr);t.a*=mix(1.,mix(.5,1.2,smoothstep(.1,.5,L.a)),nr);'}
 ${lite ? '' : 't.a=clamp((t.a-.42)/max(fwidth(t.a),.001)+.5,0.,1.);'}diffuseColor=vec4(c*1.15,t.a);}`)
        .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 geometryNormal=normal;')
        .replace('#include <emissivemap_fragment>', `{vec3 d=normalize(vFW-cameraPosition);float b=max(dot(d,sunW),0.);vec4 g=luxAmb(vec3(0.,1.,0.));totalEmissiveRadiance+=diffuseColor.rgb*sunC*vec3(1.,1.12,.55)*(.03+.4*b*b)*g.a*g.a;}`); };
    m.customProgramCacheKey = () => ['lf', name, lite, o.key || '', o.own, WORLD.rooms].join(); m.depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: tx[name], alphaTest: .42, side: T.DoubleSide }); return m;
  }
  // crown-only parts of the four tree pictures, and the whole trees: [u0, u1, v0, v1]
  const CR = [[.016, .492, .61, .925], [.578, .922, .69, .993], [.098, .402, .01, .477], [.508, .992, .16, .493]], WH = [[.008, .492, .511, .925], [.578, .922, .511, .993], null, [.508, .992, .075, .493]];
  function cards(L) {
    const P = [], N = [], C = [], UV = [], I = [], o = new T.Object3D(), v = V3(); for (const c of L) {
      o.position.set(...c.p); o.scale.set(c.s[0], c.s[1], 1); o.rotation.set(c.r[0], c.r[1], c.r[2], 'YXZ'); o.updateMatrix(); const b = P.length / 3, [a0, a1, b0, b1] = c.uv;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(x * .5, y * .5, 0).applyMatrix4(o.matrix); P.push(v.x, v.y, v.z); const e = v.clone().sub(c.o); e.x /= c.e || 1; e.z /= c.e || 1; const l = e.length(); e.y = e.y * .8 + .12; e.normalize(); N.push(e.x, e.y, e.z); const k = c.flat ? .9 : Math.min(1.15, (.30 + .75 * Math.min(1, l / c.R)) * (.72 + .42 * Math.max(-.6, Math.min(1, (v.y - c.o.y) / c.R)))); C.push(k, k, k); UV.push(x < 0 ? a0 : a1, y < 0 ? b0 : b1); }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setIndex(I); return g;
  }
  // a tree one unit tall. broad: oak and jungle trees, pine: umbrella pine, cypress: a dark flame, bush: leaves to the ground
  const SHAPE = { broad: { y: .62, rx: .36, ry: .3, n: 46, s: .3, t: [.03, .55], k: [0, 3, 1, 0] }, bush: { y: .4, rx: .46, ry: .4, n: 26, s: .42, t: null, k: [0, 3, 2, 3] }, pine: { y: .86, rx: .37, ry: .085, n: 44, s: .24, t: [.026, .84], k: [0, 3, 0] }, cypress: { y: .52, rx: .1, ry: .47, n: 56, s: .15, t: [.02, .2], k: [0, 1, 3] } };
  const protos = {}; function proto(kind) {
    if (protos[kind]) return protos[kind]; const S = SHAPE[kind], make = n => { const L = []; for (let i = 0; i < n; i++) { const a = i * 2.399, u = 1 - 2 * (i + .5) / n, q = .55 + .45 * Math.pow(rn(), .5), t = kind === 'cypress' ? Math.sin(Math.min(1, Math.pow((u * .5 + .5), .8) * .86 + .1) * PI) : Math.sqrt(1 - u * u), k = pick(S.k), big = S.s * Math.sqrt(S.n / n) * rr(.85, 1.2), uv = CR[k]; L.push({ p: [Math.cos(a) * t * q * S.rx, S.y - u * S.ry * (kind === 'cypress' ? 1 : q), Math.sin(a) * t * q * S.rx], s: [big * 1.15, big * (kind === 'cypress' ? 1.5 : kind === 'pine' ? .55 : .9)], r: [(kind === 'broad' || kind === 'bush' ? Math.asin(u) * .85 : 0) + rr(-.5, .4), PI / 2 - a + rr(-.6, .6), rr(-.5, .5)], uv, o: V3(0, kind === 'cypress' ? S.y - u * S.ry : S.y - S.ry * .25, 0), R: kind === 'cypress' ? S.rx * 1.3 : Math.max(S.rx, S.ry) * 1.05 }); } return L; };
    const far = []; if (kind === 'broad' || kind === 'bush') { const b = kind === 'bush'; for (let i = 0; i < 3; i++) { const uv = b ? CR[i % 2 ? 3 : 0] : WH[[0, 3, 0][i]]; far.push({ p: [0, b ? .42 : .5, 0], s: [b ? 1 : .95, b ? .86 : 1], r: [0, i * 1.047 + .2, 0], uv, o: V3(0, .5, 0), R: .42 }); } far.push({ p: [0, b ? .45 : .66, 0], s: [.92, .92], r: [-1.5, .4, 0], uv: CR[0], o: V3(0, .2, 0), R: .4, flat: 1 }); } else far.push(...make(kind === 'pine' ? 12 : 14));
    const near = make(S.n), mid = make(Math.round(S.n * .45)); let trunk = null; if (S.t) { const h = S.t[1], g = new T.CylinderGeometry(S.t[0] * .5, S.t[0] * 1.15, h, 9, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + h / 2, a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + .12 * Math.sin(a * 3 + y * 9) + .4 * Math.exp(-y / .025); p.setXYZ(i, p.getX(i) * f + Math.sin(y * 5) * .008, y, p.getZ(i) * f); } g.computeVertexNormals(); const parts = [g]; if (kind !== 'cypress') for (let i = 0; i < 5; i++) { const a = i * 1.257 + .4, b = new T.CylinderGeometry(S.t[0] * .16, S.t[0] * .4, S.rx * .8, 5, 1); b.translate(0, S.rx * .4, 0); b.rotateZ(kind === 'pine' ? -1.0 : -.75); b.rotateY(a); b.translate(0, h * .86, 0); parts.push(b); } trunk = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) trunk.setAttribute(k, new T.Float32BufferAttribute(parts.flatMap(q => [...q.toNonIndexed().attributes[k].array]), k === 'uv' ? 2 : 3)); }
    return protos[kind] = { g: [cards(near), cards(mid), cards(far)], trunk };
  }
  // items: [x, ground y, z, height, colour, width]. Far trees are three crossed pictures; near ones have a trunk, branches and dozens of leafy sprays
  function forest(w, items, kind = 'broad', o = {}) {
    const lite = w.lux.lite, P = proto(kind), M = leafMat('cards', { lite, own: o.own }), tile = o.tile || 100, tiles = new Map(), ob = new T.Object3D(), c = new T.Color(); let bark = null; if (P.trunk) { bark = new T.MeshStandardMaterial({ map: tx.bark, normalMap: tx.bark_n, color: hex(o.bark || '#8f8274'), roughness: 1 }); bark.onBeforeCompile = s => { fix(s); s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvUv=vec2(uv.x*2.,position.y*9.);'); }; bark.customProgramCacheKey = () => 'lxbark' + !!WORLD.rooms; }
    for (const it of items) { const k = Math.floor(it[0] / tile) + ',' + Math.floor(it[2] / tile); (tiles.get(k) || tiles.set(k, []).get(k)).push(it); }
    for (const L of tiles.values()) {
      const b = new T.Box3(); for (const [x, y, z, h] of L) { b.expandByPoint(V3(x - h * .6, y - 1, z - h * .6)); b.expandByPoint(V3(x + h * .6, y + h * 1.1, z + h * .6)); } const sp = b.getBoundingSphere(new T.Sphere()), g = P.g.map(q => { const e = new T.BufferGeometry(); e.index = q.index; Object.assign(e.attributes, q.attributes); e.boundingSphere = sp; return e; }), I = new T.InstancedMesh(g[2], M, L.length);
      L.forEach(([x, y, z, h, col, wd = 1], i) => { ob.position.set(x, y - h * .02, z); ob.scale.set(h * wd, h, h * wd); ob.rotation.set(rr(-.05, .05), rn() * 6.28, rr(-.05, .05)); ob.updateMatrix(); I.setMatrixAt(i, ob.matrix); c.set(col).convertSRGBToLinear().multiplyScalar(rr(.78, 1.2)); I.setColorAt(i, c); });
      I.castShadow = o.cast ?? !lite; I.receiveShadow = !lite; I.customDepthMaterial = M.depth; w.scene.add(I); const t = { I, g, c: sp.center, r: sp.radius, l: 2 };
      if (P.trunk) { const e = new T.BufferGeometry(); Object.assign(e.attributes, P.trunk.attributes); e.boundingSphere = sp; const S = new T.InstancedMesh(e, bark, L.length); S.instanceMatrix = I.instanceMatrix; S.castShadow = !lite; S.receiveShadow = true; S.visible = false; w.scene.add(S); t.S = S; } w.lux.trees.push(t);
    }
  }

  // ---------- ground plants that follow the drone: always thick underfoot, never more than a set number ----------
  // sheet: the drawn ground from WK.sheet (its heights are read back exactly), area [x0,x1,z0,z1], allow(x,z) 0..1
  function meadow(w, sheet, area, allow, kinds) {
    const lite = w.lux.lite, H = sheet.H, hT = new T.DataTexture(H, sheet.n, sheet.n, T.RedFormat, T.FloatType); if (!gl2()) return; hT.internalFormat = 'R32F'; hT.minFilter = hT.magFilter = T.NearestFilter; hT.needsUpdate = true;
    const n = lite ? 512 : 1024, [x0, x1, z0, z1] = area, D = new Uint8Array(n * n), at = w.ground.at, m = 256, C = new Float32Array((m + 1) * (m + 1)); for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) C[j * (m + 1) + i] = allow(x0 + (x1 - x0) * i / m, z0 + (z1 - z0) * j / m); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i / n * m, v = j / n * m, a = u | 0, b = v | 0, f = u - a, g = v - b, k = b * (m + 1) + a; D[j * n + i] = 255 * Math.max(0, Math.min(1, (C[k] * (1 - f) + C[k + 1] * f) * (1 - g) + (C[k + m + 1] * (1 - f) + C[k + m + 2] * f) * g)); }
    const px = (x1 - x0) / n, pz = (z1 - z0) / n; for (const c of w.kit.col) { if (c.t === 2 && c.w > 1) continue; const r = Math.hypot(c.w, c.t ? c.w : c.d) + .3; if (c.x + r < x0 || c.x - r > x1 || c.z + r < z0 || c.z - r > z1) continue; const g = at(c.x, c.z), hh = c.t === 2 ? c.w : c.h; if (c.y - hh > g + .5 || c.y + hh < g + .04) continue; const i0 = Math.max(0, Math.floor((c.x - r - x0) / px)), i1 = Math.min(n - 1, Math.ceil((c.x + r - x0) / px)), j0 = Math.max(0, Math.floor((c.z - r - z0) / pz)), j1 = Math.min(n - 1, Math.ceil((c.z + r - z0) / pz)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const X = x0 + (i + .5) * px - c.x, Z = z0 + (j + .5) * pz - c.z; if (c.t ? Math.hypot(X, Z) < c.w + .15 : Math.abs(X * c.c - Z * c.s) < c.w + .15 && Math.abs(X * c.s + Z * c.c) < c.d + .15) D[j * n + i] = 0; } }
    const dT = new T.DataTexture(D, n, n, T.RedFormat, T.UnsignedByteType); dT.minFilter = dT.magFilter = T.LinearFilter; dT.unpackAlignment = 1; dT.needsUpdate = true;
    const q = (a, i) => { const g = new T.PlaneGeometry(1, 1, 1, 1), u = g.attributes.uv, y = [.03, .02, .02, .02][i], y1 = [.5, .76, .72, .45][i]; for (let k = 0; k < 4; k++) u.setXY(k, (i % 2 + .01 + u.getX(k) * .98) / 2, ((i < 2 ? 1 : 0) + y + u.getY(k) * (y1 - y)) / 2); g.translate(0, .5, 0).rotateX(i ? .12 : .42).rotateY(a); return g; };
    for (const K of kinds) {
      const N = Math.round(K.n * (lite ? .3 : WORLD.extra ? 1.7 : 1)), R = K.r * (lite ? .75 : 1), parts = K.q ? [q(.2, K.q), q(1.77, K.q)] : [q(.2, 0), q(2.3, 0), q(4.4, 0)], g = new T.InstancedBufferGeometry(); for (const a of ['position', 'normal', 'uv']) g.setAttribute(a, new T.Float32BufferAttribute(parts.flatMap(p => [...p.toNonIndexed().attributes[a].array]), a === 'uv' ? 2 : 3)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(parts.length * 18).fill(1), 3));
      const o = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) o[i] = rn(); g.setAttribute('ofs', new T.InstancedBufferAttribute(o, 4)); g.instanceCount = N;
      const un = { hT: { value: hT }, dT: { value: dT }, hS: { value: new T.Vector4(sheet.cx, sheet.cz, sheet.size, sheet.n) }, ar: { value: new T.Vector4(x0, z0, x1 - x0, z1 - z0) }, RR: { value: R }, sz: { value: new T.Vector4(K.h[0], K.h[1], K.w || 1.6, K.patch ?? 0) }, t1: { value: hex(K.tint[0]) }, t2: { value: hex(K.tint[1]) }, dk: REAL.U.dk };
      const mat = leafMat('cover', { lite, own: K.own ?? .35, key: 'm', vertex: s => { Object.assign(s.uniforms, un); s.vertexShader = `attribute vec4 ofs;uniform highp sampler2D hT;uniform sampler2D dT,nt;uniform vec4 hS,ar,sz;uniform float RR,tm,dk;uniform vec3 t1,t2;
float hh(ivec2 i){return texelFetch(hT,clamp(i,ivec2(0),ivec2(int(hS.w)-1)),0).r;}
float gh(vec2 p){vec2 u=((p-hS.xy)/hS.z+.5)*(hS.w-1.),f=fract(u);ivec2 i=ivec2(floor(u));float b=hh(i+ivec2(1,0)),c=hh(i+ivec2(0,1));if(f.x+f.y<1.){float a=hh(i);return a+(b-a)*f.x+(c-a)*f.y;}float d=hh(i+ivec2(1,1));return d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}
` + s.vertexShader.replace('#include <color_vertex>', `vec3 mP;float S=RR*2.;vec2 cc=cameraPosition.xz,bp=ofs.xy*S,wp=cc+mod(bp-cc+RR,S)-RR,cl=floor((wp-bp)/S+.5);vec4 h4=fract(sin(vec4(dot(cl,vec2(12.9,78.2)),dot(cl,vec2(39.3,11.1)),dot(cl,vec2(73.1,52.2)),dot(cl,vec2(9.7,63.7)))+ofs*61.7)*4375.5);
 float mg=gh(wp),nz=texture2D(nt,wp*.031).r,al=texture2D(dT,(wp-ar.xy)/ar.zw).r*step(ar.x,wp.x)*step(ar.y,wp.y)*step(wp.x,ar.x+ar.z)*step(wp.y,ar.y+ar.w);
 al*=mix(1.,smoothstep(.42,.6,nz),sz.w);vec3 gn=normalize(vec3(mg-gh(wp+vec2(1.2,0.)),1.2,mg-gh(wp+vec2(0.,1.2))));al*=smoothstep(.45,.7,gn.y);
 float dq=distance(vec3(wp.x,mg,wp.y),cameraPosition),sc=mix(sz.x,sz.y,h4.x*h4.x)*step(h4.y,al*(1.-.75*smoothstep(RR*.3,RR*.95,dq)))*(1.-smoothstep(RR*.7,RR*.98,dq))*(.75+.5*nz),yw=h4.z*6.283;
 vec3 lp=position;lp.xz*=sz.z;lp.xz=mat2(cos(yw),-sin(yw),sin(yw),cos(yw))*lp.xz;lp*=sc;lp.xz+=vec2(sin(tm*1.4+wp.x*.4),cos(tm*1.1+wp.y*.5))*.09*position.y*position.y*sc;mP=vec3(wp.x,mg-.04*sc,wp.y)+lp;
 vColor=mix(t1,t2,clamp(nz*1.6-.3+(h4.w-.5)*.6,0.,1.))*(.42+.68*position.y)*(.8+.4*h4.x);`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(gn+vec3(0.,.4,0.));').replace('#include <begin_vertex>', 'vec3 transformed=mP;'); } });
      const me = new T.Mesh(g, mat); me.frustumCulled = false; me.receiveShadow = !lite; w.scene.add(me);
    }
  }

  // grass on terraces and roofs, where the ground's own plants can't stand. items: [x, y, z, height, colour]
  function tufts(w, items, far = 70) {
    const lite = w.lux.lite, M = leafMat('cover', { lite, own: .3, key: 't' }), g0 = [.2, 1.77].map(a => { const g = new T.PlaneGeometry(1.7, 1), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, .005 + u.getX(k) * .49, .53 + u.getY(k) * .47 * .98); return g.translate(0, .5, 0).rotateY(a); }), G = new T.BufferGeometry(), tiles = new Map(), o = new T.Object3D(), c = new T.Color(); for (const [k, n] of [['position', 3], ['uv', 2]]) G.setAttribute(k, new T.Float32BufferAttribute(g0.flatMap(q => [...q.toNonIndexed().attributes[k].array]), n)); { const P = G.attributes.position, C = [], N = []; for (let i = 0; i < P.count; i++) { const k = .4 + .7 * P.getY(i); C.push(k, k, k); N.push(0, 1, 0); } G.setAttribute('color', new T.Float32BufferAttribute(C, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); }
    for (const it of items) { const k = Math.floor(it[0] / 30) + ',' + Math.floor(it[2] / 30); (tiles.get(k) || tiles.set(k, []).get(k)).push(it); }
    for (const L of tiles.values()) { const b = new T.Box3(); L.forEach(q => b.expandByPoint(V3(q[0], q[1], q[2]))); b.expandByScalar(1.5); const s = b.getBoundingSphere(new T.Sphere()), g = new T.BufferGeometry(); Object.assign(g.attributes, G.attributes); g.boundingSphere = s; const I = new T.InstancedMesh(g, M, L.length); L.forEach(([x, y, z, h, col], i) => { o.position.set(x, y - .03, z); o.rotation.set(0, rn() * 6.3, 0); o.scale.set(h, h, h); o.updateMatrix(); I.setMatrixAt(i, o.matrix); I.setColorAt(i, c.set(col).convertSRGBToLinear().multiplyScalar(rr(.75, 1.25))); }); I.receiveShadow = !lite; w.scene.add(I); w.lux.ticks.push(p => { I.visible = s.center.distanceTo(p) - s.radius < far * REAL.U.dk.value; }); }
  }

  // ---------- building fronts ----------
  // blocks [x, y, z, width, height, depth, wall colour, yaw]. style rome: shutters, cornices and tiled roofs; rio: glass, balconies and flat roofs
  function town(w, L, style, o = {}) {
    const rio = style === 'rio', unit = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), m = new T.MeshStandardMaterial({ roughness: .92, envMapIntensity: .9 }); const pl = o.plaster; m.onBeforeCompile = s => { fix(s); if (pl) s.uniforms.pl = { value: pl };
      s.vertexShader = 'varying vec3 vL,vNl,vSz;varying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSz=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vL=position*vSz;vNl=normal;vH=fract(instanceMatrix[3].x*.731+instanceMatrix[3].z*.377);');
      s.fragmentShader = `varying vec3 vL,vNl,vSz;varying float vH;uniform sampler2D nt;${pl ? 'uniform sampler2D pl;' : ''}float gGl;
float bx(vec2 p,vec2 c,vec2 h,vec2 f){vec2 a=smoothstep(h+f,h-f,abs(p-c));return a.x*a.y;}
` + s.fragmentShader.replace('#include <map_fragment>', `gGl=0.;vec2 f=abs(vNl.x)>.5?vec2(vL.z+vSz.z*.5,vL.y):vec2(vL.x+vSz.x*.5,vL.y);float wd=abs(vNl.x)>.5?vSz.z:vSz.x;vec3 c=diffuseColor.rgb;float n1=texture2D(nt,f*.021+vH).r,n2=texture2D(nt,f*vec2(.13,.017)+vH*3.).g;
 if(vNl.y>.5){vec2 r=vL.xz;c=${rio ? 'mix(vec3(.30,.29,.28),vec3(.42,.24,.16),step(.72,vH))' : 'vec3(.35,.2,.13)'}*(.6+.8*texture2D(nt,r*.05+vH).r);vec2 e=vSz.xz*.5-abs(r);c=mix(vec3(.55),c,smoothstep(.3,.45,min(e.x,e.y)));c*=mix(.55,1.,smoothstep(.4,1.6,min(e.x,e.y)));}
 else{${pl ? 'c*=.45+1.*texture2D(pl,f*.16+vH).g;' : ''}c*=.78+.44*n1;c*=mix(1.,.72,smoothstep(.5,.78,n2));float fl=${rio ? 'mix(2.9,3.3,vH)' : 'mix(3.5,4.2,vH)'},ns=floor(vSz.y/fl),pw=wd/max(1.,floor(wd/(${rio ? '2.6+1.8*fract(vH*7.)' : '3.1+.7*fract(vH*7.)'})+.5));vec2 cl=vec2(f.x/pw,f.y/fl),id=floor(cl),p=(fract(cl)-.5)*vec2(pw,fl),w=fwidth(f)*.7+.015;float rnd=fract(sin(dot(id,vec2(12.7,78.1))+vH*91.)*4375.5),top=step(id.y,ns-1.),gr=step(id.y,.5);
${rio ? ` float ty=fract(vH*13.);vec2 hs=ty<.4?vec2(pw*.5,fl*.27):ty<.7?vec2(pw*.36,fl*.3):vec2(pw*.3,fl*.24);float g=bx(p,vec2(0.,.12),hs,w)*top;float bal=bx(p,vec2(0.,-fl*.36),vec2(pw*.5,.36),w)*step(ty,.55);c*=1.-.35*bx(p,vec2(0.,-fl*.5),vec2(pw,.12),w);c=mix(c,vec3(.85)*(.5+.5*vH),bal*.7);c=mix(c,mix(vec3(.05,.07,.09),vec3(.5,.45,.38),step(.78,rnd)*.7),g);c*=1.-.45*g*smoothstep(hs.y*.4,hs.y,p.y-.12);gGl=g*step(rnd,.78);`
      : ` vec2 hs=mix(vec2(.52,.95),vec2(1.0,1.35),gr);float fr=bx(p,vec2(0.,.1),hs+.17,w)*top;float sh=max(bx(p,vec2(-hs.x-.36,.1),vec2(.33,hs.y),w),bx(p,vec2(hs.x+.36,.1),vec2(.33,hs.y),w))*(1.-gr)*top*step(.18,rnd),g=bx(p,vec2(0.,.1),hs,w)*top;vec3 sc=vH<.45?vec3(.035,.075,.05):vH<.75?vec3(.13,.07,.04):vec3(.16,.17,.16);c=mix(c,min(c*1.5+.06,vec3(.8)),fr);c=mix(c,sc*(.7+.6*step(.5,fract(p.y*9.))),sh);c=mix(c,rnd<.24?sc*.9:vec3(.035,.04,.045),g);gGl=g*step(.24,rnd);
 c*=1.-.3*bx(p,vec2(0.,hs.y+.32),vec2(hs.x+.3,.1),w);float co=smoothstep(.22+w.y,.22-w.y,abs(f.y-fl*1.02))+smoothstep(.35+w.y,.35-w.y,abs(f.y-vSz.y+.3));c=mix(c,vec3(.62,.55,.45)*(.7+.4*n1),clamp(co,0.,1.)*.75);c=mix(c,c*vec3(.72,.68,.62),gr);c*=1.-.4*smoothstep(1.4,.5,vSz.y-f.y)*step(.5,vSz.y-f.y);`}
 float ed=min(f.x,wd-f.x);c*=mix(.8,1.,smoothstep(0.,.7,ed))*mix(.6,1.,smoothstep(0.,3.,f.y));}diffuseColor.rgb=c;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.12,gGl);'); };
    m.customProgramCacheKey = () => 'town' + style + !!pl + !!WORLD.rooms;
    const S = o.tile || 260, tiles = new Map(), ob = new T.Object3D(), hipG = new T.BufferGeometry(), a = .5, r = .22, hv = [[-a, 0, a], [a, 0, a], [r, 1, 0], [-a, 0, a], [r, 1, 0], [-r, 1, 0], [a, 0, a], [a, 0, -a], [r, 1, 0], [a, 0, -a], [-a, 0, -a], [-r, 1, 0], [a, 0, -a], [-r, 1, 0], [r, 1, 0], [-a, 0, -a], [-a, 0, a], [-r, 1, 0]]; hipG.setAttribute('position', new T.Float32BufferAttribute(hv.flat(), 3)); hipG.computeVertexNormals();
    let hip = null; if (!rio) { hip = new T.MeshStandardMaterial({ roughness: .95, side: T.DoubleSide }); hip.onBeforeCompile = s => { fix(s); s.uniforms.rt = { value: o.roof }; s.vertexShader = 'varying vec3 vL,vNl;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vNl=normal;'); s.fragmentShader = 'varying vec3 vL,vNl;uniform sampler2D rt,nt;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec2 q=abs(vNl.x)>abs(vNl.z)?vec2(vL.z,length(vL.xy)):vec2(vL.x,length(vL.yz));vec3 t=pow(texture2D(rt,q*.24).rgb,vec3(2.2));diffuseColor.rgb*=mix(t,vec3(dot(t,vec3(.33))),.3)*2.5*(.6+.8*texture2D(nt,vL.xz*.04).r);'); }; hip.customProgramCacheKey = () => 'hip' + !!WORLD.rooms; }
    for (const b of L) { const k = Math.floor(b[0] / S) + ',' + Math.floor(b[2] / S); (tiles.get(k) || tiles.set(k, []).get(k)).push(b); }
    for (const Q of tiles.values()) { const bb = new T.Box3(); for (const b of Q) { bb.expandByPoint(V3(b[0] - b[3], b[1], b[2] - b[5])); bb.expandByPoint(V3(b[0] + b[3], b[1] + b[4] + 5, b[2] + b[5])); } const sp = bb.getBoundingSphere(new T.Sphere()), mk = (G, M) => { const g = G.clone(); g.boundingSphere = sp; const I = new T.InstancedMesh(g, M, Q.length); I.castShadow = I.receiveShadow = true; w.scene.add(I); return I; }, I = mk(unit, m), P = hip && mk(hipG, hip);
      Q.forEach((b, i) => { ob.position.set(b[0], b[1], b[2]); ob.rotation.set(0, b[7] || 0, 0); ob.scale.set(b[3], b[4], b[5]); ob.updateMatrix(); I.setMatrixAt(i, ob.matrix); I.setColorAt(i, hex(b[6])); if (P) { ob.position.y += b[4]; ob.scale.set(b[3] + 1.3, Math.min(b[3], b[5]) * .24, b[5] + 1.3); ob.updateMatrix(); P.setMatrixAt(i, ob.matrix); P.setColorAt(i, hex(pick(['#c9a48c', '#b48e78', '#d6b294', '#a98a76']))); } }); }
  }

  // ---------- water: rippled, mirrors the sky picture and the sun ----------
  function water(o = {}) {
    const m = new T.MeshStandardMaterial({ color: hex(o.deep || '#1c4650'), roughness: o.rough ?? .08, envMapIntensity: 1, side: T.DoubleSide }); m.onBeforeCompile = s => { fix(s); s.fragmentShader = 'uniform sampler2D nt;uniform float tm;float gFo;\n' + s.fragmentShader.replace('#include <map_fragment>', `gFo=0.;${o.foam ? `{vec2 q=vFW.xz*.045;float a=texture2D(nt,q+vec2(0.,tm*.02)).r,b=texture2D(nt,q*3.7+vec2(tm*.03,tm*.11)).g;gFo=smoothstep(.98,1.2,a+b+${o.foam.toFixed(2)});diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.8,.8),gFo);}` : `{float a=texture2D(nt,vFW.xz*.0011).r;diffuseColor.rgb*=.75+.5*a;}`}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.8,gFo);').replace('#include <normal_fragment_maps>', `{float ds=distance(vFW,cameraPosition),k=${(o.wave ?? .12).toFixed(3)};vec2 p=vFW.xz*${(o.scale ?? .05).toFixed(4)};float e=.012;vec2 n=vec2(0.);float A=1.;for(int i=0;i<3;i++){vec2 d=vec2(float(i)*.37+.2,.5-float(i)*.3)*tm*.02*(1.+float(i));float h=texture2D(nt,p+d).r;n+=A*vec2(h-texture2D(nt,p+d+vec2(e,0.)).r,h-texture2D(nt,p+d+vec2(0.,e)).r);p*=2.7;A*=.62;}n*=k*30./(1.+ds*${(o.calm ?? .004).toFixed(4)});normal=normalize((viewMatrix*vec4(normalize(vec3(n.x,1.,n.y)),0.)).xyz);if(dot(normal,normalize(vViewPosition))<.0)normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);}`); };
    m.customProgramCacheKey = () => ['lxwater', o.foam, o.wave, o.scale, o.calm, !!WORLD.rooms].join(); m.userData.flat = true; return m;
  }

  // ---------- gates: aged bronze with a lit inner edge, as in the jungle ----------
  function bronze(w) { const m = new T.MeshStandardMaterial({ color: hex('#7d6040'), metalness: .8, roughness: .46 }); m.onBeforeCompile = s => { fix(s); s.fragmentShader = 'uniform sampler2D nt;\n' + s.fragmentShader.replace('#include <map_fragment>', '{float a=texture2D(nt,vFW.xy*.31+vFW.z*.17).r,b=texture2D(nt,vFW.zy*1.3).g;float p=smoothstep(.42,.66,a*.7+b*.35);diffuseColor.rgb=mix(diffuseColor.rgb*(.7+.7*b),vec3(.12,.30,.25),p*.7);}'); }; m.customProgramCacheKey = () => 'lxbronze' + !!WORLD.rooms;
    const lit = new T.MeshBasicMaterial({ color: new T.Color(3.4, 1.7, .42), fog: false }); return g => { if (!g.ring || g.open) return; const q = w.scene.children[w.scene.children.length - 1]; q.material.dispose(); q.material = m; q.geometry.dispose(); q.geometry = new T.TorusGeometry(g.w / 2 + .35, .33, 16, 72); const e = new T.Mesh(new T.TorusGeometry(g.w / 2 + .02, .07, 8, 72), lit); e.position.copy(q.position); e.rotation.copy(q.rotation); w.scene.add(e); }; }
  return { load, fix, light, tick, bake, forest, meadow, tufts, town, water, bronze, U, tx, hex, hiRes, leafMat };
})();
