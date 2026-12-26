// The heaviest thing the guide can do, once it has found the core that is made for its chest:
// all of its light let go of at once. This is what is seen of it out there: light drawn in to
// it from every side while it is being loaded; and then the wave, that goes out to as far as
// there is anything to be seen, and breaks every rock as it gets to it. (When, and what that
// does to the guide and to the view of it, is flight.js's to say; what is seen of it on the
// guide itself, avatar-nova.js's.)
import * as THREE from 'three';
import { STREAK } from './flight-shots.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));

// (what its card says: with a mouse, and by touch)
export const CORE = { key: 'core', name: 'Modelo de fundação', special: true, say: ['O núcleo do peito concentra tudo o que ele aprendeu. Segure o botão direito do mouse para carregar e solte.', 'O núcleo do peito concentra tudo o que ele aprendeu. Segure o botão novo para carregar e solte.'] };
// How far the wave goes, and how long that takes it (s): slowly off, so that what is near is
// seen to go first, and then the rest, faster and faster.
export const WAVE = { far: 1950, T: 1.5, bend: 1.32, stay: 0.7 };
export const front = (t) => (t <= 0 ? 0 : WAVE.far * Math.pow(Math.min(1, t / WAVE.T), WAVE.bend));

// ---------------------------------------------------------------------------
// The core that is out there to be found: a small reactor, the same as the one in its chest
// but larger: ten coils round a ball of light, in a collar. (Built here, in the terms of the
// ship's own material: flight-kit.js. What each piece is made of: see there)
// ---------------------------------------------------------------------------
export function coreGeometry(low) {
  const { add, whole } = pieces((mat, z) => (mat === 3 ? 150 + 100 * ramp(Math.abs(z), 0.04, 0.12) : 235)), m = new THREE.Matrix4(); // (down between the coils it is darker)
  const seg = low ? 36 : 64;
  // (outline: [out from its axis, along it])
  const ring = (pts, mat, dice) => add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg).rotateX(Math.PI / 2), mat, dice);
  ring([[0.86, -0.15], [0.98, -0.15], [1.03, -0.09], [1.03, 0.09], [0.98, 0.15], [0.86, 0.15], [0.82, 0.10], [0.82, -0.10], [0.86, -0.15]], 12, 6);
  ring([[1.03, -0.035], [1.075, -0.035], [1.075, 0.035], [1.03, 0.035]], 3, 4);
  ring([[0.80, -0.045], [0.44, -0.045], [0.44, 0.045], [0.80, 0.045]], 5, 3);
  for (const s of [-1, 1]) ring(s > 0 ? [[0.34, 0.05], [0.46, 0.05], [0.46, 0.17], [0.41, 0.21], [0.34, 0.17]] : [[0.34, -0.17], [0.41, -0.21], [0.46, -0.17], [0.46, -0.05], [0.34, -0.05]], 2, 9);
  const half = (TAU / 10) * 0.34, s = new THREE.Shape();
  s.absarc(0, 0, 0.79, -half, half, false);
  s.absarc(0, 0, 0.50, half, -half, true);
  const coil = new THREE.ExtrudeGeometry(s, { depth: 0.20, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.022, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, -0.10);
  for (let i = 0; i < 10; i++) add(coil.clone(), 3, 3 + i, m.makeRotationZ((i / 10) * TAU));
  add(new THREE.SphereGeometry(0.31, low ? 18 : 30, low ? 12 : 20), 5, 8);
  return whole();
}
// Pieces of any shape, each of one of the ship's materials (flight-kit.js), as one. ao: how
// open it lies there (0..255), by its material and where it is.
export function pieces(ao = () => 235) {
  const parts = [];
  const add = (g, mat, dice, at = null) => { const q = g.index ? g.toNonIndexed() : g; if (at) q.applyMatrix4(at); parts.push([q, mat, dice]); };
  const whole = () => {
    let n = 0;
    for (const [g] of parts) n += g.attributes.position.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 2), X = new Float32Array(n * 2), v = new V3();
    let at = 0;
    for (const [g, mat, dice] of parts) {
      const p = g.attributes.position, q = g.attributes.normal;
      for (let i = 0; i < p.count; i++, at++) {
        P.set([p.getX(i), p.getY(i), p.getZ(i)], at * 3);
        v.fromBufferAttribute(q, i).normalize();
        const l = Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z);
        let x = v.x / l, y = v.y / l;
        if (v.z < 0) [x, y] = [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)];
        N.set([x, y], at * 2);
        X.set([ao(mat, p.getZ(i), Math.hypot(p.getX(i), p.getY(i))), dice * 16 + mat], at * 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('aN', new THREE.BufferAttribute(N, 2));
    g.setAttribute('aX', new THREE.BufferAttribute(X, 2));
    return g;
  };
  return { add, whole };
}

// ---------------------------------------------------------------------------
// Light, drawn
// ---------------------------------------------------------------------------
// Streaks: in to it, each on its own way and faster the nearer it is, all of them turning about
// the way we look; and, once it is let go of, straight out.
const LINE_VS = `
attribute vec4 aDir; // which way from it, and its dice
attribute vec4 aHow; // from how far off, how soon again, how wide, where in that it begins
uniform vec3 uC, uAxis;
uniform float uK, uPh, uGo; // how far it is loaded; how far they have run; since it went off (s; below 0: it has not)
varying float vA, vHot;
${STREAK}
vec3 at(float u) {
  float r = aHow.x * (1.0 - u * u * u) + 0.5, q = (0.5 + 1.1 * aDir.w) * u * u, c = cos(q), s = sin(q);
  vec3 d = aDir.xyz * c + cross(uAxis, aDir.xyz) * s + uAxis * dot(uAxis, aDir.xyz) * (1.0 - c);
  return uC + d * r;
}
vec3 off(float t) { return uC + aDir.xyz * (90.0 + 420.0 * aDir.w) * (1.0 - exp(-2.1 * t)) / 2.1 * (0.6 + 0.4 * aHow.y); }
void main() {
  if (uGo >= 0.0) {
    float life = 0.45 + 1.0 * fract(aDir.w * 7.7), k = uGo / life;
    if (k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vA = (1.0 - k) * (1.0 - k) * 1.5;
    vHot = 1.0 - k;
    streak(off(max(0.0, uGo - 0.055)), off(uGo), aHow.z * 1.6);
    return;
  }
  float u = fract(uPh * aHow.y + aHow.w), on = smoothstep(aDir.w * 0.75, aDir.w * 0.75 + 0.2, uK);
  vA = on * smoothstep(0.0, 0.22, u) * smoothstep(1.0, 0.94, u) * (0.35 + 0.9 * u * u);
  if (vA < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vHot = u * u;
  streak(at(max(0.0, u - 0.05 - 0.07 * u)), at(u), aHow.z);
}
`;
const LINE_FS = `
varying vec2 vU;
varying float vA, vHot;
void main() {
  float x = vU.x * vU.x, u = clamp(vU.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 c = mix(vec3(0.07, 0.72, 0.60), vec3(0.72, 1.0, 0.95), vHot * exp(-x * 8.0)) * (exp(-x * 5.0) * 1.3 + exp(-x * 30.0) * 2.2 * vHot);
  gl_FragColor = vec4(c * vA * smoothstep(1.0, 0.6, x) * u * u * smoothstep(1.0, 0.86, u), 1.0);
}
`;
// The light it stands before: a heart, a corona that flickers, and the long line of a wide lens.
const STAR_VS = `
uniform vec3 uC;
uniform float uSize;
varying vec2 vU;
void main() {
  vec4 v = viewMatrix * vec4(uC, 1.0);
  v.xy += position.xy * vec2(2.6, 1.0) * uSize;
  vU = position.xy * vec2(2.6, 1.0);
  gl_Position = projectionMatrix * v;
}
`;
const STAR_FS = `
uniform float uTime, uGain, uOut;
varying vec2 vU;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
void main() {
  float r = length(vU), a = atan(vU.y, vU.x) / 6.2831853 + 0.5;
  // (its rays: of no two lengths, slowly changing places; closed on themselves)
  float w = a * 34.0, t = uTime * 1.7, ray = mix(n1(w + t) * n1(w * 2.0 - t * 1.3 + 7.0), n1((a - 1.0) * 34.0 + t) * n1((a - 1.0) * 68.0 - t * 1.3 + 7.0), smoothstep(0.9, 1.0, a));
  float body = exp(-r * r * mix(26.0, 9.0, uOut)), glow = exp(-r * mix(6.0, 3.6, uOut));
  vec3 c = vec3(0.70, 1.0, 0.94) * body * mix(1.6, 3.6, uOut) + vec3(0.08, 0.74, 0.62) * glow * (0.55 + 1.9 * ray);
  c += vec3(0.30, 1.0, 0.88) * exp(-abs(vU.y) * mix(70.0, 26.0, uOut)) * exp(-abs(vU.x) * mix(3.4, 1.35, uOut)) * mix(0.25, 1.5, uOut);
  c *= smoothstep(1.0, 0.55, r) + smoothstep(2.6, 1.0, abs(vU.x)) * exp(-abs(vU.y) * 24.0) * step(1.0, r) * 0.5;
  gl_FragColor = vec4(c * uGain, 1.0);
}
`;
// The wave: a sheet of it, thin, its edge torn; seen on its side, on its way to the horizon.
const DISC_VS = `
varying vec2 vU;
varying float vD;
void main() { vU = position.xy; vec4 v = modelViewMatrix * vec4(position, 1.0); vD = length(v.xyz); gl_Position = projectionMatrix * v; }
`;
const DISC_FS = `
uniform float uQ, uR, uSeed; // how much of it is left; how far out it is
varying vec2 vU;
varying float vD;
float h2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float r = length(vU);
  if (r > 1.0) discard;
  vec2 d = vU / max(r, 1e-4);
  float n = n2(d * 5.0 + uSeed) * 0.55 + n2(d * 13.0 - uSeed) * 0.30 + n2(d * 41.0 + uSeed) * 0.15;
  float e = 0.965 - 0.10 * (n - 0.35), px = fwidth(r) * 1.5, w = max(0.010, px), q = (r - e) / w;
  float edge = exp(-q * q) * 0.010 / w;
  // (what it draws after it: long threads, thinning out to the middle)
  float back = step(r, e) * pow(clamp(r / e, 0.0, 1.0), 9.0), thread = pow(n2(d * 60.0 + uSeed * 3.0), 2.0) * 1.6 + 0.12;
  vec3 c = vec3(0.70, 1.0, 0.95) * edge * 3.4 + vec3(0.08, 0.80, 0.67) * (exp(-abs(q) * 0.16) * 0.55 * min(1.0, 0.010 / w) + back * thread * 0.42);
  // (right by us it is gone through, not looked at)
  gl_FragColor = vec4(c * uQ * smoothstep(3.0, 26.0, vD) * (0.65 + 0.7 * n), 1.0);
}
`;
// And all round, its front: threads of light on a ball that grows, before what it has not come
// to yet and behind what it has gone by.
const BALL_FS = `
uniform float uQ, uSeed, uT, uW;
varying vec3 vP;
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() {
  // (as lightning goes: broken, and broken again, never the same for long)
  vec3 p = normalize(vP) * 5.2 + uSeed + floor(uT * 14.0) * 0.37;
  p += 0.55 * vec3(n3(p * 2.1), n3(p * 2.1 + 7.0), n3(p * 2.1 + 13.0)) + 0.22 * vec3(n3(p * 6.3), n3(p * 6.3 + 5.0), n3(p * 6.3 + 9.0)) + 0.10 * vec3(n3(p * 15.0), n3(p * 15.0 + 3.0), n3(p * 15.0 + 8.0));
  // (as wide on the screen wherever it is)
  float m = n3(p * 1.3), a = abs(m - 0.5) / max(fwidth(m), 1e-4) / uW, on = smoothstep(0.44, 0.66, n3(p * 0.7 + 31.0));
  float k = (exp(-a * a * 0.45) * 1.5 + exp(-a * 0.22) * 0.32) * on;
  gl_FragColor = vec4((vec3(0.16, 0.92, 0.78) * k + vec3(0.40, 0.55, 0.50) * k * k + vec3(0.004, 0.035, 0.03)) * uQ, 1.0);
}
`;
// A rock, gone: a flash where it was, what is left of it thrown out in lines, a ring; never so
// small that it is not seen to have gone.
const BURST_VS = `
attribute vec4 aFrom; // where, and when
attribute vec4 aHow;  // how large it was; its dice; how long this lasts; how near (1) or far (0)
uniform float uTime, uPxH;
varying vec2 vU;
varying float vK, vDie, vNear;
void main() {
  float k = (uTime - aFrom.w) / aHow.z;
  if (k < 0.0 || k > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 v = viewMatrix * vec4(aFrom.xyz, 1.0);
  float s = max(aHow.x * (2.2 + 5.2 * (1.0 - pow(1.0 - k, 3.0))), max(1.0, -v.z) * uPxH * 15.0 / projectionMatrix[1][1]), c = cos(aHow.y * 6.28), q = sin(aHow.y * 6.28);
  v.xyz *= 1.0 - min(0.5, aHow.x * 1.1 / max(1.0, -v.z));
  v.xy += mat2(c, q, -q, c) * position.xy * s;
  vU = position.xy;
  vK = k;
  vDie = aHow.y;
  vNear = aHow.w;
  gl_Position = projectionMatrix * v;
}
`;
const BURST_FS = `
varying vec2 vU;
varying float vK, vDie, vNear;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float h2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float r = length(vU), q = 1.0 - vK, go = 1.0 - q * q * q;
  if (r > 1.0) discard;
  float a = (atan(vU.y, vU.x) / 6.2831853 + 0.5) * 29.0, i = floor(a), f = abs(fract(a) - 0.5) * 2.0, die = h1(i + vDie * 57.0);
  // (its splinters, still hot: each as far out as it was thrown, and what it draws after it)
  float at = (0.22 + 0.74 * die * die) * go, tail = 0.08 + 0.42 * q * die;
  float line = smoothstep(1.0, 0.0, f * (0.5 + 5.5 * r)) * smoothstep(at - tail, at, r) * smoothstep(at + 0.015, at - 0.005, r) * step(0.3, h1(i * 3.1 + vDie * 9.0));
  // (and the fire of it: torn, larger and darker as it goes)
  vec2 p = vU * 5.0 + vDie * 40.0;
  float n = n2(p - vU * go * 3.0) * 0.6 + n2(p * 2.7 - vU * go * 5.0) * 0.4, size = 0.10 + 0.34 * go;
  float fire = smoothstep(size, size * 0.25, r + (n - 0.5) * 0.42 * (0.4 + go)) * q * q;
  float w = (r - 0.90 * (1.0 - q * q) - 0.03 * n) * mix(26.0, 60.0, vNear);
  vec3 c = vec3(0.75, 1.0, 0.95) * exp(-r * r * 60.0) * 8.0 * q * q * q * q * q;
  c += mix(vec3(0.85, 0.16, 0.03), vec3(1.0, 0.62, 0.24), clamp(q * 1.5 * (0.5 + n), 0.0, 1.0)) * (fire * (1.3 + 2.2 * q) + line * 4.6 * q * sqrt(q));
  c += vec3(0.10, 0.84, 0.70) * exp(-w * w) * 0.42 * q * q * smoothstep(0.35, 0.8, n2(vU / max(r, 1e-3) * 2.3 + vDie * 11.0));
  gl_FragColor = vec4(c * smoothstep(1.0, 0.8, r), 1.0);
}
`;

// ---------------------------------------------------------------------------
export function createNova({ scene, time, low, field, shots, bodies }) {
  const N = low ? { lines: 70, bursts: 130, full: 5, chips: 3 } : { lines: 210, bursts: 320, full: 12, chips: 5 };
  const ADD = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide };
  const U = { uTime: time, uAspect: { value: 1 }, uPxH: { value: 0.002 }, uC: { value: new V3() }, uAxis: { value: new V3(0, 0, 1) }, uK: { value: 0 }, uPh: { value: 0 }, uGo: { value: -1 } };
  const make = (geo, vs, fs, uniforms, order, how = ADD) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: `precision highp float;\n${fs}`, uniforms, ...how }));
    m.frustumCulled = m.visible = false;
    m.renderOrder = order;
    scene.add(m);
    return m;
  };
  const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); return g; };
  const many = (g, name, n, k, f) => { const A = new Float32Array(n * k); for (let i = 0; i < n; i++) A.set(f(i), i * k); const t = new THREE.InstancedBufferAttribute(A, k); g.setAttribute(name, t); g.instanceCount = n; return t; };
  const R = Math.random, d = new V3(), e = new V3();

  const lineG = quad();
  many(lineG, 'aDir', N.lines, 4, () => { d.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize(); return [d.x, d.y, d.z, R()]; });
  many(lineG, 'aHow', N.lines, 4, (i) => [i % 4 ? 7 + 26 * R() * R() : 40 + 120 * R(), 0.5 + 0.5 * R(), 0.02 + 0.045 * R() * R(), R()]);
  const lines = make(lineG, LINE_VS, LINE_FS, U, 15);

  const starU = { uTime: time, uC: { value: new V3() }, uSize: { value: 1 }, uGain: { value: 0 }, uOut: { value: 0 } };
  const star = make(new THREE.PlaneGeometry(2, 2), STAR_VS, STAR_FS, starU, 14);

  const discs = [0, 1].map((i) => { const V = { uQ: { value: 0 }, uR: { value: 0 }, uSeed: { value: i * 7.3 } }; return { m: make(new THREE.PlaneGeometry(2, 2), DISC_VS, DISC_FS, V, 14), U: V }; });
  const ballU = { uQ: { value: 0 }, uSeed: { value: 0 }, uT: { value: 0 }, uW: { value: 1 } };
  const ball = make(new THREE.IcosahedronGeometry(1, low ? 4 : 6), 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', BALL_FS, ballU, 13, { ...ADD, side: THREE.BackSide });

  const burstG = quad(), aFrom = many(burstG, 'aFrom', N.bursts, 4, () => [0, 0, 0, 1e9]).setUsage(THREE.DynamicDrawUsage), aHow = many(burstG, 'aHow', N.bursts, 4, () => [1, 0, 1, 0]).setUsage(THREE.DynamicDrawUsage);
  const bursts = make(burstG, BURST_VS, BURST_FS, U, 16);
  let at = 0, till = 0;
  function burst(o, near) {
    const i = at, T = 0.65 + 0.45 * R();
    at = (at + 1) % N.bursts;
    aFrom.setXYZW(i, o.p.x, o.p.y, o.p.z, time.value);
    aHow.setXYZW(i, o.r, R(), T, near);
    aFrom.needsUpdate = aHow.needsUpdate = true;
    till = time.value + T;
  }

  // ---------- let go of ----------
  // t: since then (s); c: from where; n: the two sheets of it, each across that; full, all: how
  // many it has broken with all there is to see of that, and altogether
  const T = { t: 99, c: new V3(), n: [new V3(0, 1, 0), new V3(0, 1, 0)], full: 0, all: 0, R: 0, rung: new Set() };
  const Z = new V3(0, 0, 1), frustum = new THREE.Frustum(), M = new THREE.Matrix4(), S1 = new THREE.Sphere(), way = new V3();
  // c: from there; right, up, back (to us): how it is looked at
  function fire(c, right, up, back) {
    T.t = 0;
    T.c.copy(c);
    T.full = T.all = T.R = 0;
    T.rung.clear();
    T.n[0].copy(up).addScaledVector(back, 0.20).addScaledVector(right, 0.16).normalize();
    T.n[1].copy(up).addScaledVector(back, 0.42).addScaledVector(right, -0.62).normalize();
    discs.forEach((D, i) => { D.m.position.copy(c); D.m.quaternion.setFromUnitVectors(Z, T.n[i]); D.U.uSeed.value = 40 * R(); });
    ballU.uSeed.value = 30 * R();
    field.calm = time.value + 6;
  }
  // Whatever there is to be broken, once the wave is at it: all that is in the picture, and what
  // is right by it, seen or not.
  function sweep(camera) {
    const far = T.R;
    frustum.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const o of field.rocks) {
      if (o.gone || o.k < 0.05) continue;
      const l = way.subVectors(o.p, T.c).length();
      if (l - o.r > far) continue;
      if (l > 260) { S1.center.copy(o.p); S1.radius = o.r * 1.4; if (!frustum.intersectsSphere(S1) || o.p.distanceTo(camera.position) > 2000) continue; }
      way.divideScalar(Math.max(l, 1e-3));
      T.all++;
      burst(o, l < 420 ? 1 : 0);
      if (T.full < N.full && l < 460 && o.r > 1.6) { T.full++; shots.blow(o, way, false); } else field.smash(o, way, false, l < 620 ? N.chips : 0);
    }
    // (a world takes it on its air, as it does a shot: it rings, and lets nothing through)
    for (const W of bodies) {
      if (T.rung.has(W) || !W.group.visible) continue;
      const l = e.subVectors(T.c, W.c).length(), r = W.r * (W.air || 1);
      if (l - r > far || l > 1500) continue;
      T.rung.add(W);
      shots.ripple(W, e.divideScalar(l).multiplyScalar(r).add(W.c));
    }
  }

  // ---------- a moment of it ----------
  // S: { k: how far it is loaded (0..1); c: where the guide is; heart: where its core is seen,
  //    out here; gone: how much of what has gone off is let be seen (0..1) }
  function step(dt, S, camera, h) {
    const live = T.t < WAVE.T + WAVE.stay + 0.6, k = S.k;
    U.uAspect.value = camera.aspect;
    U.uPxH.value = 1.5 / h;
    ballU.uW.value = Math.max(0.8, h / 900);
    if (bursts.visible || till > time.value) bursts.visible = till > time.value;
    if (T.t < 99) T.t += dt;
    const on = k > 0.002;
    lines.visible = on || T.t < 1.5;
    star.visible = on || T.t < 1.2;
    if (on) {
      U.uGo.value = -1;
      U.uC.value.copy(S.c);
      U.uAxis.value.set(0, 0, 1).applyQuaternion(camera.quaternion);
      U.uPh.value += dt * (0.55 + 1.5 * k);
      U.uK.value = k;
      starU.uC.value.copy(S.c);
      starU.uSize.value = 1.5 + 1.9 * k;
      starU.uGain.value = 0.55 * smooth(k) * (0.92 + 0.08 * Math.sin(time.value * 43));
      starU.uOut.value = 0;
    } else if (lines.visible) {
      U.uGo.value = T.t;
      U.uC.value.copy(T.c);
      starU.uC.value.copy(T.c);
      starU.uOut.value = 1;
      starU.uSize.value = 5 + 15 * (1 - Math.exp(-T.t * 9));
      starU.uGain.value = 0.9 * Math.exp(-T.t * 9.5) * ramp(1.2 - T.t, 0, 0.3);
    }
    if (live) {
      T.R = front(T.t);
      sweep(camera);
      const q = clamp01(1 - T.t / (WAVE.T + 0.35));
      discs.forEach((D, i) => { D.m.visible = q > 0.01; D.m.scale.setScalar(Math.max(0.5, T.R * (i ? 0.72 : 1))); D.U.uR.value = T.R; D.U.uQ.value = (i ? 0.5 : 1) * Math.pow(q, 1.1) * ramp(T.t, 0, 0.05) * (1 - ramp(T.R, i ? 60 : 120, i ? 220 : 520)); });
      ball.visible = q > 0.01 && T.R > 24;
      ball.position.copy(T.c);
      ball.scale.setScalar(Math.max(1, T.R));
      ballU.uT.value = T.t;
      ballU.uQ.value = 0.42 * q * q * q * ramp(T.R, 24, 90);
    } else if (discs[0].m.visible || ball.visible) for (const m of [discs[0].m, discs[1].m, ball]) m.visible = false;
    // (its light on what is about: from where it is while it is being loaded; and the wave's own,
    // on each rock as it gets there)
    const V = field.wave;
    if (on) V.uWave.value.set(S.c.x, S.c.y, S.c.z, 0); else V.uWave.value.set(T.c.x, T.c.y, T.c.z, T.R);
    V.uWaveK.value.set(on ? 2.2 * k * k : live ? 7 * Math.exp(-T.t * 3.2) : 0, live && !on ? clamp01(1.25 - T.t / WAVE.T) : 0);
  }
  return { fire, step, T, get busy() { return T.t < WAVE.T + WAVE.stay; }, dbg: { lines, star, discs, ball, bursts } };
}
