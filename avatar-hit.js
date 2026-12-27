// What a shot does to the guide's own body, where it lands (the last fight: flight-arena.js).
// Seen from behind as it is, most of what hits it hits it in front: so there is the splash of it
// round its edge, sparks that are blown back past it, light that runs over its plates and jumps
// between them, and the place itself, left glowing (avatar-scene.js, uBlow). Badly hurt, it smokes.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const JOINTS = 6;

const VS = /* glsl */ `
attribute vec4 aA; // from; how bright
attribute vec4 aB; // to; how wide
attribute vec3 aC; // what it is (0 a line of light, 1 a splash, 2 smoke), its seed, how far gone it is
varying vec3 vA, vC;
varying float vK;
void main() {
  vec4 a = modelViewMatrix * vec4(aA.xyz, 1.0), b = modelViewMatrix * vec4(aB.xyz, 1.0);
  vec2 d = b.xy - a.xy;
  float l = length(d), w = aB.w * (aC.x < 0.5 ? 6.0 : 1.0);
  d = l > 1e-6 ? d / l : vec2(1.0, 0.0);
  vec4 p = position.y < 0.0 ? a : b;
  p.xy += vec2(-d.y, d.x) * position.x * w + d * position.y * w;
  p.z += aC.x < 0.5 ? aB.w * 4.0 : aB.w * 0.35;
  vA = aC.x < 0.5 ? vec3(position.x * 6.0, position.y * (l * 0.5 / aB.w + 6.0), l * 0.5 / aB.w) : vec3(position.xy, 0.0);
  gl_Position = aA.w > 0.003 ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0);
  vK = aA.w;
  vC = aC;
}`;
const FS = /* glsl */ `
varying vec3 vA, vC;
varying float vK;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n21(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void main() {
  if (vC.x < 0.5) {
    float r = length(vec2(vA.x, max(0.0, abs(vA.y) - vA.z)));
    vec3 c = vec3(1.0, 0.90, 0.74) * exp(-r * r * 1.3) + mix(vec3(1.0, 0.16, 0.10), vec3(1.0, 0.52, 0.14), vC.z) * exp(-r * 0.95) * 0.60;
    gl_FragColor = vec4(c * smoothstep(6.0, 3.0, r) * vK, 0.0);
    return;
  }
  vec2 p = vA.xy;
  float r = length(p), t = vC.z;
  if (r > 1.0) discard;
  if (vC.x < 1.5) {
    // (tongues of it thrown out flat, no two as long; and the heart of it, first)
    float a = atan(p.y, p.x), tongue = 0.35 + 0.65 * pow(n21(vec2(a * 2.6 + 9.0, vC.y * 60.0)) * 1.15, 1.6) * (0.75 + 0.25 * sin(a * 11.0 + vC.y * 40.0));
    float out1 = 0.16 + 0.80 * (1.0 - pow(1.0 - t, 3.0)), n = n21(vec2(a * 5.0, r * 7.0 - t * 9.0) + vC.y * 31.0);
    float body = smoothstep(out1 * tongue, out1 * tongue * 0.35, r) * smoothstep(t * 0.95 - 0.10, t * 0.95 + 0.22, r + 0.25 * n) * (0.45 + 0.9 * n);
    float core = exp(-r * r * mix(60.0, 220.0, t)) * (1.0 - t) * 1.2;
    vec3 c = mix(vec3(1.0, 0.10, 0.08), vec3(1.0, 0.62, 0.30), clamp(body * 1.2 - 0.25, 0.0, 1.0)) * body * 1.15 + vec3(1.0, 0.90, 0.80) * (core + pow(body, 3.0) * 0.6);
    gl_FragColor = vec4(c * vK * (1.0 - t * t) * smoothstep(1.0, 0.86, r), 0.0);
    return;
  }
  float n = 0.6 * n21(p * 2.4 + vC.y * 19.0 + t * 0.7) + 0.4 * n21(p * 5.6 - vC.y * 11.0 - t * 1.1), s = smoothstep(1.0, 0.15, r + (n - 0.5) * 0.95);
  float A = s * vK * (0.35 + 0.65 * n) * (1.0 - t) * smoothstep(0.0, 0.12, t);
  gl_FragColor = vec4(mix(vec3(0.075, 0.062, 0.070), vec3(0.95, 0.26, 0.10), exp(-t * 9.0) * n) * A, A * 0.85);
}`;

// B: { root (its frame), H (how tall it is, there), occ (the balls its body is: uOcc), mark (uBlow: three
//    places, and how long ago), low }
export function makeHit({ root, H, occ, mark, low }) {
  const NF = 3, NP = low ? 22 : 54, NC = low ? 3 : 7, NS = low ? 6 : 18, N = NF + NP + NC * JOINTS + NS;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 1, 3, 2]);
  const lot = (k) => new THREE.InstancedBufferAttribute(new Float32Array(N * k), k).setUsage(THREE.DynamicDrawUsage), A = lot(4), B = lot(4), C = lot(3);
  g.setAttribute('aA', A);
  g.setAttribute('aB', B);
  g.setAttribute('aC', C);
  g.instanceCount = N;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending, premultipliedAlpha: true }));
  m.frustumCulled = m.visible = false;
  m.renderOrder = 5;
  root.add(m);
  const V = () => new THREE.Vector3(), R = Math.random, u = V(), v = V(), p0 = V(), p1 = V(), P = Array.from({ length: JOINTS + 1 }, V);
  const flares = Array.from({ length: NF }, () => ({ t: 9, T: 0.3, p: V(), s: 1, seed: 0 })), sparks = Array.from({ length: NP }, () => ({ t: 9, T: 1, p: V(), v: V(), w: 1, hot: 0 }));
  const arcs = Array.from({ length: NC }, () => ({ t: 9, T: 0.1, left: 0 })), smoke = Array.from({ length: NS }, () => ({ t: 9, T: 1, p: V(), v: V(), s: 1, seed: 0 }));
  let iF = 0, iP = 0, iS = 0, iM = 0, any = false, zap = 0, fume = 0, spit = 0;
  const some = (o) => o.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
  function spark(p, out, back, k) {
    const S = sparks[(iP = (iP + 1) % NP)];
    S.p.copy(p);
    S.v.copy(out).multiplyScalar(0.7).add(some(u)).normalize().multiplyScalar(H * (0.9 + 2.4 * R()) * k).addScaledVector(back, H * (0.6 + 1.6 * R()));
    Object.assign(S, { t: 0, T: 0.22 + 0.42 * R(), w: H * (0.0022 + 0.0022 * R()), hot: R() });
  }
  function fog(p, v1, k) {
    const S = smoke[(iS = (iS + 1) % NS)];
    S.p.copy(p).addScaledVector(some(u), H * 0.03);
    S.v.copy(v1);
    Object.assign(S, { t: 0, T: 0.7 + 0.5 * R(), s: H * k * (0.8 + 0.5 * R()), seed: R() });
  }
  // It is struck: from there (dir: to where that came from, in its own frame), so hard (0..1).
  // back: to whoever looks, there too: what is hit is what can be seen of it on that side.
  function blow(dir, back, k) {
    // (a part of it, the larger the likelier; its helmet and its chest before the rest)
    const at = [0, 0, 0, 1, 1, 1, 2, 3, 5, 7, 8, 10, 11].filter((i) => i < occ.length), S = occ[at[Math.floor(R() * at.length)]];
    v.copy(dir).addScaledVector(back, -dir.dot(back) * 0.85).addScaledVector(some(u), 0.35).normalize().addScaledVector(back, 0.55).normalize();
    p0.set(S.x, S.y, S.z).addScaledVector(v, S.w * 1.02);
    mark[(iM = (iM + 1) % mark.length)].set(p0.x, p0.y, p0.z, 0);
    const F = flares[(iF = (iF + 1) % NF)];
    F.p.copy(p0).addScaledVector(v, S.w * 0.12);
    Object.assign(F, { t: 0, T: 0.26 + 0.12 * k, s: H * (0.20 + 0.16 * k), seed: R() });
    for (let i = 0, n = Math.round((low ? 9 : 16) + (low ? 5 : 16) * k); i < n; i++) spark(p0, v, back, 0.8 + 0.6 * k);
    for (let i = 0; i < (low ? 1 : 3); i++) fog(p0, u.copy(back).multiplyScalar(H * 0.7).addScaledVector(v, H * 0.25), 0.10 + 0.05 * k);
    zap = Math.max(zap, 0.22 + 0.30 * k);
    any = true;
  }
  const skin = (o) => { const S = occ[Math.floor(R() * occ.length)]; some(u); return o.set(S.x, S.y, S.z).addScaledVector(u, S.w * 1.08); };
  const put = (n, p, q, k, w, kind, seed, t) => { A.setXYZW(n, p.x, p.y, p.z, k); B.setXYZW(n, q.x, q.y, q.z, w); C.setXYZ(n, kind, seed, t); };
  // worn: how badly hurt it is (0..1); back: see blow
  function step(dt, worn, back) {
    for (const M of mark) if (M.w >= 0 && (M.w += dt) > 3) M.w = -1;
    zap = Math.max(0, zap - dt);
    if (worn > 0.02) {
      any = true;
      if ((fume -= dt) < 0) { fume = (low ? 0.20 : 0.10) / (0.4 + 0.6 * worn); const S = occ[Math.min(1, occ.length - 1)]; p0.set(S.x + (R() - 0.5) * H * 0.10, S.y + H * 0.03, S.z).addScaledVector(back, S.w * 0.4); fog(p0, u.copy(back).multiplyScalar(H * 0.55).setY(H * 0.30), 0.085 + 0.04 * worn); }
      if ((spit -= dt) < 0) { spit = 0.25 + 0.9 * R(); skin(p0); v.copy(back); for (let i = 0; i < 5; i++) spark(p0, v, back, 0.45); zap = Math.max(zap, 0.10); }
    }
    if (!any) return;
    any = zap > 0;
    let n = 0;
    for (const F of flares) { F.t += dt; const t = F.t / F.T; if (t < 1) { any = true; put(n, F.p, F.p, 1.25, F.s, 1, F.seed, t); } else A.setW(n, 0); n++; }
    for (const S of sparks) {
      if (S.t < S.T) {
        S.t += dt;
        any = true;
        S.v.multiplyScalar(Math.exp(-2.6 * dt));
        S.p.addScaledVector(S.v, dt);
        const k = clamp01(1 - S.t / S.T);
        put(n, S.p, p1.copy(S.p).addScaledVector(S.v, -0.030), Math.sqrt(k) * 1.3, S.w, 0, 0, S.hot * k);
      } else A.setW(n, 0);
      n++;
    }
    for (const Q of arcs) {
      Q.t += dt;
      if (Q.t > Q.T) {
        if (zap > 0 && R() < 0.6) {
          Object.assign(Q, { t: 0, T: 0.04 + 0.07 * R() });
          skin(p0);
          skin(p1);
          const far = p0.distanceTo(p1);
          for (let j = 0; j <= JOINTS; j++) { const s = j / JOINTS; P[j].lerpVectors(p0, p1, s).addScaledVector(back, far * 0.22 * Math.sin(Math.PI * s)); if (j && j < JOINTS) P[j].addScaledVector(some(u), far * 0.10); }
          for (let j = 0; j < JOINTS; j++) put(n + j, P[j], P[j + 1], 1, 0.0032 * H * (1.1 - 0.5 * Math.abs(j / JOINTS - 0.5)), 0, 0, 0.35 * R());
        } else { for (let j = 0; j < JOINTS; j++) A.setW(n + j, 0); n += JOINTS; continue; }
      }
      any = true;
      const k = (1 - Q.t / Q.T) * (0.7 + 0.3 * Math.sin(Q.t * 260)) * 1.3;
      for (let j = 0; j < JOINTS; j++) A.setW(n + j, k);
      n += JOINTS;
    }
    for (const S of smoke) {
      if (S.t < S.T) { S.t += dt; any = true; S.p.addScaledVector(S.v, dt); const t = Math.min(1, S.t / S.T); put(n, S.p, S.p, 0.75, S.s * (0.5 + 1.5 * t), 2, S.seed, t); } else A.setW(n, 0);
      n++;
    }
    m.visible = any;
    A.needsUpdate = B.needsUpdate = C.needsUpdate = true;
  }
  return { m, blow, step };
}

// What it leaves in the air as it rolls over (a dodge: flight.js, sidestep): from each hand and each
// boot a ribbon of light, wound into a screw by the turn and drawn out by the way it goes.
const SVS = /* glsl */ `
attribute vec3 aGo; // which way it runs there
attribute vec2 aK;  // which side of it; how bright
uniform float uW;
varying vec2 vK;
void main() {
  vec4 p = viewMatrix * vec4(position, 1.0);
  vec2 d = (viewMatrix * vec4(aGo, 0.0)).xy;
  float l = length(d);
  d = l > 1e-5 ? d / l : vec2(0.0, 1.0);
  p.xy += vec2(-d.y, d.x) * aK.x * uW * (0.35 + 0.65 * aK.y);
  gl_Position = projectionMatrix * p;
  vK = aK;
}`;
const SFS = /* glsl */ `
varying vec2 vK;
uniform vec3 uC;
void main() {
  float x = abs(vK.x), k = vK.y;
  vec3 c = uC * exp(-x * x * 5.0) * k * 0.85 + vec3(0.94, 1.0, 0.98) * exp(-x * x * 60.0) * k * k * 1.3;
  gl_FragColor = vec4(c * smoothstep(1.0, 0.7, x), 0.0);
}`;
export function makeSwirl({ scene, low, color = [0.10, 0.85, 0.74] }) {
  const M = 4, N = low ? 18 : 34, LIFE = 0.40, g = new THREE.BufferGeometry(), n = M * N * 2;
  const P = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage), D = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage), K = new THREE.BufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', P);
  g.setAttribute('aGo', D);
  g.setAttribute('aK', K);
  const idx = [];
  for (let m = 0; m < M; m++) for (let i = 0; i < N - 1; i++) { const a = (m * N + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: SVS, fragmentShader: SFS, uniforms: { uW: { value: 1 }, uC: { value: new THREE.Vector3(...color) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending, premultipliedAlpha: true }));
  m.frustumCulled = m.visible = false;
  m.renderOrder = 5;
  scene.add(m);
  // (the first of each is where the hand is now; the rest where it was, the newest first)
  const line = Array.from({ length: M }, () => Array.from({ length: N }, () => ({ p: new THREE.Vector3(), t: 9, k: 0 }))), d = new THREE.Vector3();
  let since = 0;
  // on: how much of a roll it is (0..1); at: the four; run: what is left behind goes that way (/s); w: how wide
  function step(dt, on, at, run, w) {
    if (!m.visible && on < 0.02) return;
    m.material.uniforms.uW.value = w;
    const every = LIFE / (N - 2);
    since += dt;
    const next = since >= every;
    if (next) since %= every;
    let any = on > 0.02;
    for (let j = 0; j < M; j++) {
      const L = line[j];
      for (let i = 1; i < N; i++) { const q = L[i]; q.t += dt; q.p.addScaledVector(run, dt); }
      if (next) { const q = L.pop(); q.p.copy(L[0].p).addScaledVector(run, dt); q.t = dt; q.k = L[0].k; L.splice(1, 0, q); }
      L[0].p.copy(at[j]);
      L[0].t = 0;
      L[0].k = on;
      for (let i = 0; i < N; i++) {
        const q = L[i], o = (j * N + i) * 2, k = q.t < LIFE ? q.k * Math.pow(1 - q.t / LIFE, 1.3) : 0;
        if (k > 0.01) any = true; else q.p.copy(L[Math.max(0, i - 1)].p); // (what is over is drawn in to the last of it that is not)
        d.subVectors(L[Math.max(0, i - 1)].p, L[Math.min(N - 1, i + 1)].t < LIFE ? L[Math.min(N - 1, i + 1)].p : q.p);
        for (let s = 0; s < 2; s++) { P.setXYZ(o + s, q.p.x, q.p.y, q.p.z); D.setXYZ(o + s, d.x, d.y, d.z); K.setXY(o + s, s ? 1 : -1, k); }
      }
    }
    m.visible = any;
    P.needsUpdate = D.needsUpdate = K.needsUpdate = true;
  }
  return { m, step };
}
