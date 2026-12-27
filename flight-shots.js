// The shots the guide fires (flight.js says when, from where and which way), and what they
// do where they land: a rock is chipped, glows, and breaks (flight-rocks.js); a world takes
// it on its air, which rings like a bell and lets nothing through; a hoop flown through by
// one lights up. All of it is light, and light is what the picture's glow is made for.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const damp = (k, dt) => 1 - Math.exp(-k * dt);

// how fast one goes (on top of who fires it), for how long, and how long it looks
const SHOT = { v: 860, life: 1.35, long: 21 };

// ---------------------------------------------------------------------------
// Light, drawn
// ---------------------------------------------------------------------------
// A streak from a to b, facing us, however it goes; never thinner than can be seen.
export const STREAK = `
uniform float uAspect, uPxH;
varying vec2 vU;
void streak(vec3 a3, vec3 b3, float wide) {
  vec4 a = projectionMatrix * viewMatrix * vec4(a3, 1.0), b = projectionMatrix * viewMatrix * vec4(b3, 1.0);
  if (a.w < 0.5 && b.w < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (a.w < 0.5) a = mix(b, a, (b.w - 0.5) / (b.w - a.w));
  if (b.w < 0.5) b = mix(a, b, (a.w - 0.5) / (a.w - b.w));
  vec2 d = (b.xy / b.w - a.xy / a.w) * vec2(uAspect, 1.0);
  float l = length(d);
  vec2 dir = l > 1e-5 ? d / l : vec2(0.0, 1.0);
  vec4 o = position.y < 0.0 ? a : b;
  float w = max(wide * projectionMatrix[1][1] / o.w, uPxH);
  o.xy += (vec2(-dir.y / uAspect, dir.x) * position.x + vec2(dir.x / uAspect, dir.y) * position.y) * w * o.w;
  vU = position.xy;
  gl_Position = o;
}
`;
const BOLT_VS = `
attribute vec4 aA; // its tail; how bright it is
attribute vec4 aB; // its head; how wide
attribute float aC; // whose: 0 the guide's, 1 an agent's
varying float vK, vC;
${STREAK}
void main() { vK = aA.w; vC = aC; if (aA.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } streak(aA.xyz, aB.xyz, aB.w); }
`;
const BOLT_FS = `
varying vec2 vU;
varying float vK, vC;
void main() {
  // (never below nothing: at the very edge of it the corners' values run on past them)
  float x = vU.x * vU.x, u = clamp(vU.y * 0.5 + 0.5, 0.0, 1.0), tail = pow(u, 1.7);
  float cap = smoothstep(1.0, 0.80, u);
  vec3 c = mix(vec3(1.0, 0.86, 0.62), vec3(0.62, 1.0, 0.92), vC) * exp(-x * 26.0) * 15.0 * tail * cap;
  c += mix(vec3(1.0, 0.40, 0.075), vec3(0.06, 0.80, 0.64), vC) * exp(-x * 4.5) * smoothstep(1.0, 0.6, x) * 3.4 * tail * smoothstep(1.0, 0.70, u);
  gl_FragColor = vec4(c * vK, 1.0);
}
`;
const SPARK_VS = `
attribute vec4 aFrom; // where from, and when
attribute vec4 aFly;  // how fast, and for how long
attribute vec4 aHow;  // how wide, how hot, how soon it slows, how long a streak it draws (s)
uniform float uTime;
varying float vK, vHot, vTone;
${STREAK}
vec3 at(float t) { return aFrom.xyz + aFly.xyz * (1.0 - exp(-aHow.z * t)) / aHow.z; }
void main() {
  float t = uTime - aFrom.w, k = t / aFly.w;
  if (t < 0.0 || k > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vK = 1.0 - k;
  vHot = abs(aHow.y);
  vTone = step(aHow.y, 0.0);
  streak(at(max(0.0, t - aHow.w)), at(t), aHow.x * (0.4 + 0.6 * vK));
}
`;
const SPARK_FS = `
varying vec2 vU;
varying float vK, vHot, vTone;
void main() {
  float x = vU.x * vU.x, u = clamp(vU.y * 0.5 + 0.5, 0.0, 1.0), h = vK * vHot;
  vec3 c = mix(vec3(1.0, 0.30, 0.05), vec3(1.0, 0.06, 0.10), vTone) * h * 2.2 + mix(vec3(1.0, 0.72, 0.38), vec3(1.0, 0.62, 0.58), vTone) * h * h * h * 6.0;
  gl_FragColor = vec4(c * exp(-x * 5.0) * smoothstep(1.0, 0.5, x) * u * smoothstep(1.0, 0.85, u), 1.0);
}
`;
// A flash, a cloud of dust, a ring going out: a pane that faces us, growing.
const PUFF_VS = `
attribute vec4 aFrom;
attribute vec4 aFly;
attribute vec4 aHow; // how big at first, and at last; what it is; its dice
uniform float uTime;
varying vec2 vU;
varying float vK, vKind, vDie, vAge, vNear;
varying vec3 vL;
uniform vec3 uSun;
void main() {
  float t = uTime - aFrom.w, k = t / aFly.w;
  if (t < 0.0 || k > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float s = mix(aHow.x, aHow.y, 1.0 - pow(1.0 - k, 3.0));
  vec3 p = aFrom.xyz + aFly.xyz * (1.0 - exp(-0.8 * t)) / 0.8;
  vec4 v = viewMatrix * vec4(p, 1.0);
  // (right by us it is seen through: it never fills the whole of the view)
  vNear = smoothstep(0.6, 2.6, -v.z / max(s, 0.01));
  // (a little nearer to us than what it comes off)
  v.xyz *= 1.0 - min(0.5, s * 0.35 / max(1.0, -v.z)) * step(aHow.z, 0.5);
  vec2 o = position.xy;
  if (aHow.z > 1.5) { float a = aHow.w * 6.2831853; o = mat2(cos(a), sin(a), -sin(a), cos(a)) * (o * vec2(1.0, 0.16 + 0.34 * fract(aHow.w * 7.0))); }
  v.xy += o * s;
  vU = position.xy;
  vK = k;
  vAge = t;
  vKind = aHow.z;
  vDie = aHow.w;
  vL = mat3(viewMatrix) * uSun;
  gl_Position = projectionMatrix * v;
}
`;
const PUFF_FS = `
varying vec2 vU;
varying float vK, vKind, vDie, vAge, vNear;
varying vec3 vL;
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float puff(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
void main() {
  float r = length(vU), q = max(0.0, 1.0 - vK);
  if (r > 1.0) discard;
  float edge = smoothstep(1.0, 0.6, r);
  if (vKind < 0.5) {
    // a flash: a white heart, and a few rays of no two lengths
    float a = atan(vU.y, vU.x) + vDie * 6.0;
    float ray = pow(abs(sin(a * 3.0) * sin(a * 5.0 + vDie * 9.0)), 5.0) * exp(-r * 3.4) * 1.6;
    vec3 c = vec3(1.0, 0.88, 0.68) * exp(-r * r * 60.0) * 9.0 + vec3(1.0, 0.44, 0.11) * (exp(-r * r * 9.0) * 0.9 + ray * 1.7);
    gl_FragColor = vec4(c * q * q * edge, 0.0);
  } else if (vKind < 1.5) {
    // dust: a cloud with a lit side, its heart still burning at first
    vec3 p = vec3(vU * 1.9, vDie * 40.0 + vK * 0.9);
    float n = puff(p * 1.2) * 0.55 + puff(p * 2.7 + 5.0) * 0.30 + puff(p * 6.1 + 9.0) * 0.15;
    float d = smoothstep(0.34, 0.92, n + (1.0 - r) * 0.62 - 0.16 - vK * 0.20) * edge;
    vec3 N = normalize(vec3(vU + (vec2(puff(p * 2.7 + 11.0), puff(p * 2.7 + 23.0)) - 0.5) * 1.3, 0.75));
    float lam = 0.20 + 0.95 * max(dot(N, vL), 0.0) + 0.55 * pow(max(-vL.z, 0.0), 4.0) * (1.0 - d);
    vec3 c = mix(vec3(0.21, 0.155, 0.115), vec3(0.17, 0.16, 0.155), vDie) * vec3(1.0, 0.88, 0.72) * lam;
    float hot = exp(-vAge * 3.4) * d * d;
    c += vec3(1.0, 0.30, 0.055) * hot * 3.2 + vec3(1.0, 0.75, 0.42) * hot * hot * exp(-vAge * 7.0) * 7.0;
    float al = d * 0.62 * pow(q, 1.4) * smoothstep(0.0, 0.05, vK);
    gl_FragColor = vec4(c * al, al);
  } else {
    // the ring of it, going out: thin, torn here and there, lying whichever way it lies
    float w = (r - 0.90) * 30.0, n = puff(vec3(vU / max(r, 1e-3) * 2.6, vDie * 30.0));
    float in1 = smoothstep(0.35, 0.90, r) * step(r, 0.90);
    gl_FragColor = vec4(vec3(1.0, 0.50, 0.18) * (exp(-w * w) * 1.1 + 0.20 * in1 * in1) * (0.25 + 1.1 * smoothstep(0.30, 0.75, n)) * q * q * q, 0.0);
  }
  gl_FragColor *= vNear;
}
`;
// Where a shot lands on metal: what it was made of, thrown out flat over the face it met; a white
// heart, tongues of it of no two lengths, and a thin ring ahead of them.
const SPLASH_VS = `
attribute vec4 aFrom; // where, and when
attribute vec4 aUp;   // which way is out of it; how large it gets
attribute vec4 aHow;  // for how long; whose (0 the guide's, 1 theirs, 2 stopped by a shield); its dice; how bright
attribute vec4 aGo;    // where what was hit is going: it goes along
uniform float uTime;
varying vec2 vU;
varying float vK, vTone, vDie, vGain;
void main() {
  float t = uTime - aFrom.w;
  vK = t / aHow.x;
  if (t < 0.0 || vK > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 n = aUp.xyz, a = normalize(cross(abs(n.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0), n)), b = cross(n, a);
  float c = cos(aHow.z * 6.2831853), s = sin(aHow.z * 6.2831853);
  vec2 q = mat2(c, s, -s, c) * position.xy;
  // (cupped: its edge stands off the face)
  // (near the eye, smaller and less of it: it is not to hide what it is on)
  vec3 at = aFrom.xyz + aGo.xyz * t;
  float far = smoothstep(4.0, 40.0, distance(cameraPosition, at));
  vec3 p = at + ((a * q.x + b * q.y) + n * (0.04 + 0.22 * dot(q, q) * vK)) * aUp.w * mix(0.42, 1.0, far);
  vU = position.xy;
  vTone = aHow.y;
  vDie = aHow.z;
  vGain = aHow.w * mix(0.22, 1.0, far);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const SPLASH_FS = `
varying vec2 vU;
varying float vK, vTone, vDie, vGain;
float h1(float x) { return fract(sin(x * 127.1 + vDie * 311.7) * 43758.5453); }
float hex(vec2 p) { p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
void main() {
  float r = length(vU), q = 1.0 - vK, go = 1.0 - q * q * q;
  if (r > 1.0) discard;
  float a = atan(vU.y, vU.x) / 6.2831853 + 0.5;
  // (tongues: eleven of them, each as long as it likes, thin at its end)
  float n = a * 11.0, i = floor(n), f = fract(n) - 0.5, tip = (0.35 + 0.65 * h1(i)) * go, at = r / max(tip, 1e-3);
  float lick = exp(-f * f * mix(14.0, 90.0, clamp(at, 0.0, 1.0))) * smoothstep(1.0, 0.75, at) * smoothstep(vK * 0.9 - 0.15, vK * 0.9 + 0.1, at);
  float w = (r - 0.94 * go) * 26.0, ring = exp(-w * w) * q, heart = exp(-r * r * mix(26.0, 70.0, vK)) * q;
  vec3 own = vTone < 0.5 ? vec3(1.0, 0.42, 0.09) : vTone < 1.5 ? vec3(1.0, 0.05, 0.09) : vec3(1.0, 0.16, 0.20);
  vec3 c = own * (lick * 2.6 * q + ring * 1.5 + heart * 3.0) + vec3(1.0, 0.92, 0.82) * (heart * heart * 9.0 + lick * lick * q * q * 2.6);
  if (vTone > 1.5) {
    // (against a shield: the cells of that, alight round it)
    vec2 g = vU * 6.0, s = vec2(1.0, 1.7320508), h = s * 0.5, a1 = mod(g, s) - h, b1 = mod(g - h, s) - h, c1 = dot(a1, a1) < dot(b1, b1) ? a1 : b1;
    c = own * smoothstep(0.38, 0.48, hex(c1)) * exp(-r * r * 3.0) * q * 3.4 + own * ring * 1.6 + vec3(1.0, 0.85, 0.8) * heart * heart * 5.0;
  }
  gl_FragColor = vec4(c * vGain * smoothstep(1.0, 0.92, r), 1.0);
}
`;
// On the air of a world: a ring that goes out over it from where it was hit, and the lattice
// that holds, lit for a moment.
const RING_VS = `
attribute vec4 aFrom; // where on it, and when
attribute vec4 aUp;   // which way is out there; how large the world is
attribute float aSize;
uniform float uTime;
varying vec2 vU;
varying float vK;
void main() {
  float t = uTime - aFrom.w;
  vK = t / 1.25;
  if (t < 0.0 || vK > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 n = aUp.xyz, a = normalize(cross(abs(n.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0), n)), b = cross(n, a), c = aFrom.xyz - n * aUp.w;
  vec3 p = aFrom.xyz + (a * position.x + b * position.y) * aSize;
  p = c + normalize(p - c) * aUp.w;
  vU = position.xy;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const RING_FS = `
varying vec2 vU;
varying float vK;
float hex(vec2 p) {
  p = abs(p);
  return max(dot(p, vec2(0.5, 0.8660254)), p.x);
}
void main() {
  float r = length(vU), q = 1.0 - vK;
  if (r > 1.0) discard;
  vec2 g = vU * 7.0, s = vec2(1.0, 1.7320508), h = s * 0.5;
  vec2 a = mod(g, s) - h, b = mod(g - h, s) - h, c = dot(a, a) < dot(b, b) ? a : b;
  float line = smoothstep(0.41, 0.49, hex(c));
  float w = (r - (0.06 + 0.92 * (1.0 - q * q))) * 9.0;
  float ring = exp(-w * w), near = exp(-r * r * 9.0) * q;
  vec3 col = vec3(1.0, 0.50, 0.14) * (ring * (0.30 + 2.0 * line) + near * (0.02 + 0.75 * line)) + vec3(1.0, 0.85, 0.62) * exp(-r * r * 90.0) * exp(-vK * 9.0) * 1.6;
  gl_FragColor = vec4(col * q * smoothstep(1.0, 0.8, r), 1.0);
}
`;

// ---------------------------------------------------------------------------
// T: { scene, time, sun, low, field: the rocks (flight-rocks.js), bodies: what is round and
//      whole (the worlds, the planets), hoops(): the road's (layHoops) }
export function createShots({ scene, time, sun, low, field, bodies, hoops }) {
  let foes = null; // those that shoot back, while they are about (flight-arena.js)
  const N = low ? { bolts: 34, sparks: 260, puffs: 44, rings: 5, splash: 12 } : { bolts: 60, sparks: 1100, puffs: 110, rings: 8, splash: 28 };
  const U = { uTime: time, uSun: sun, uAspect: { value: 1 }, uPxH: { value: 0.002 } };
  const quad = new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3);
  const ADD = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide };
  const OVER = { ...ADD, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  // Many of a kind in one go, thrown and left to the GPU: a turn-table of them.
  function lot(n, names, vs, fs, order, how = ADD, plane = null) {
    const g = new THREE.InstancedBufferGeometry(), A = {};
    if (plane) { g.setAttribute('position', plane.attributes.position); g.setIndex(plane.index); } else { g.setAttribute('position', quad); g.setIndex([0, 1, 2, 1, 3, 2]); }
    for (const [name, k] of Object.entries(names)) { A[name] = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, A[name]); }
    if (A.aFrom) for (let i = 0; i < n; i++) A.aFrom.setW(i, 1e9);
    g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: `precision highp float;\n${fs}`, uniforms: U, ...how }));
    m.frustumCulled = m.visible = false;
    m.renderOrder = order;
    scene.add(m);
    let at = 0, till = 0;
    return {
      m, A,
      next(life) { const i = at; at = (at + 1) % n; till = Math.max(till, time.value + life); m.visible = true; return i; },
      sent() { for (const k in A) A[k].needsUpdate = true; },
      step() { if (m.visible && till < time.value) m.visible = false; },
    };
  }
  const sparks = lot(N.sparks, { aFrom: 4, aFly: 4, aHow: 4 }, SPARK_VS, SPARK_FS, 16);
  const puffs = lot(N.puffs, { aFrom: 4, aFly: 4, aHow: 4 }, PUFF_VS, PUFF_FS, 15, OVER);
  const rings = lot(N.rings, { aFrom: 4, aUp: 4, aSize: 1 }, RING_VS, RING_FS, 13, ADD, new THREE.PlaneGeometry(2, 2, 14, 14));
  const splashes = lot(N.splash, { aFrom: 4, aUp: 4, aHow: 4, aGo: 4 }, SPLASH_VS, SPLASH_FS, 16);
  const lines = lot(N.bolts, { aA: 4, aB: 4, aC: 1 }, BOLT_VS, BOLT_FS, 17);

  const R = Math.random, d = new V3(), e = new V3(), zero = new V3();
  function puff(kind, p, v, s0, s1, life) {
    const i = puffs.next(life);
    puffs.A.aFrom.setXYZW(i, p.x, p.y, p.z, time.value);
    puffs.A.aFly.setXYZW(i, v.x, v.y, v.z, life);
    puffs.A.aHow.setXYZW(i, s0, s1, kind, R());
    puffs.sent();
  }
  function spark(p, v, life, wide, hot, drag, long) {
    const i = sparks.next(life);
    sparks.A.aFrom.setXYZW(i, p.x, p.y, p.z, time.value);
    sparks.A.aFly.setXYZW(i, v.x, v.y, v.z, life);
    sparks.A.aHow.setXYZW(i, wide, hot, drag, long);
  }
  // n of them off a place, about the way out of it (or, none, every way)
  function shower(p, out, n, speed, size, base = zero) {
    for (let i = 0; i < n; i++) {
      d.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
      if (out) d.addScaledVector(out, 0.75).normalize();
      spark(p, d.multiplyScalar(speed * (0.25 + R() * R() * 1.1)).add(base), 0.25 + R() * 0.75, size * (0.5 + R()), 0.7 + 0.6 * R(), 1.6, 0.05);
    }
    sparks.sent();
  }

  function splash(p, n, size, tone, life, gain = 1, v = zero) {
    const i = splashes.next(life);
    splashes.A.aFrom.setXYZW(i, p.x, p.y, p.z, time.value);
    splashes.A.aUp.setXYZW(i, n.x, n.y, n.z, size);
    splashes.A.aHow.setXYZW(i, life, tone, R(), gain);
    splashes.A.aGo.setXYZW(i, v.x, v.y, v.z, 0);
    splashes.sent();
  }
  // A shot lands on metal: size: how large what it hits is about; tone: whose shot (0 the guide's,
  // 1 theirs, 2 stopped by a shield). The most of it goes the way a ball would off that face, fast
  // and thin; some of it stays about, and glows.
  const off1 = new V3(), way2 = new V3();
  function contact(p, n, way, v = zero, size = 1, tone = 0) {
    const hue = tone ? -1 : 1;
    splash(p, n, 3.9 * size, tone, tone > 1.5 ? 0.42 : 0.32, 1, v);
    puff(0, p, v, 0.8 * size, 2.2 * size, 0.07);
    if (!low && tone < 2 && R() < 0.6) puff(1, p, off1.copy(n).multiplyScalar(9).add(v), 0.6 * size, 2.6 * size, 0.55);
    off1.copy(way).addScaledVector(n, -2 * way.dot(n)).normalize();
    const a = low ? 5 : 16, b = low ? 3 : 9;
    for (let i = 0; i < a; i++) {
      way2.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.9).add(off1).addScaledVector(n, 0.25).normalize();
      if (way2.dot(n) < 0.05) way2.addScaledVector(n, 0.3 - way2.dot(n)).normalize();
      spark(p, way2.multiplyScalar((90 + 150 * R() * R()) * Math.sqrt(size)).add(v), 0.14 + 0.26 * R(), 0.075 * size * (0.6 + R()), hue * (0.9 + 0.5 * R()), 2.6, 0.035);
    }
    for (let i = 0; i < b; i++) {
      way2.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize().addScaledVector(n, 0.9);
      spark(p, way2.multiplyScalar((10 + 34 * R()) * Math.sqrt(size)).add(v), 0.5 + 0.8 * R(), 0.095 * size * (0.5 + R()), hue * (0.6 + 0.4 * R()), 1.5, 0.045);
    }
    sparks.sent();
  }
  // its jets, all to one side: a fan of light that way
  function jet(p, out, v) {
    for (let i = 0; i < (low ? 8 : 22); i++) {
      way2.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.55).add(out).normalize();
      off1.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(1.6).add(p);
      spark(off1, way2.multiplyScalar(60 + 130 * R()).add(v), 0.22 + 0.25 * R(), 0.05 + 0.05 * R(), 0.9 + 0.4 * R(), 2.2, 0.05);
    }
    sparks.sent();
  }

  // ---------- fired ----------
  const bolts = [];
  // from, the way (of length 1), and how fast who fires it is going; to: the rock it goes
  // after, if it can (the search: flight-relics.js); agent: fired by one of those
  function fire(from, dir, v, { to = null, agent = false } = {}) {
    if (bolts.length >= N.bolts) bolts.shift();
    bolts.push({ p: from.clone(), from: from.clone(), dir: dir.clone(), v: dir.clone().multiplyScalar(SHOT.v).add(v), t: 0, gone: 0, to, agent });
    if (agent) return;
    puff(0, from, v, 0.45, 1.0, 0.075);
    field.lamp(from, 0.7, 22, 16, 0);
  }
  const on = { hit: null, broke: null, held: null, hoop: null }; // (what, and where): told of it
  const H = new V3();
  // (what a line comes to first: a rock, or one of those)
  function cast(p, way, far, pad) {
    const h = field.cast(p, way, far, pad), f = foes && foes.about ? foes.cast(p, way, h ? h.t : far, pad) : null;
    return f || h;
  }
  function step(dt, S) {
    U.uAspect.value = S.aspect;
    U.uPxH.value = 1.5 / S.h;
    const list = hoops();
    for (let i = bolts.length - 1; i >= 0; i--) {
      const B = bolts[i];
      B.t += dt;
      if (B.gone || B.t > SHOT.life) { bolts.splice(i, 1); continue; }
      const L = B.v.length(), way = e.copy(B.v).divideScalar(L), far = L * dt;
      if (B.to) {
        // (round to it, till it has gone by or that is no more)
        d.subVectors(B.to.p, B.p).normalize();
        if (B.to.gone || d.dot(way) < 0.2) B.to = null; else { way.lerp(d, damp(11, dt)).normalize(); B.v.copy(way).multiplyScalar(L); }
      }
      const hit = cast(B.p, way, far + 2, 1.1);
      let reach = hit ? hit.t : far, W = null;
      for (const w of bodies) {
        if (!w.group.visible) continue;
        // (what it comes to first)
        const r = w.r * (w.air || 1), o = d.subVectors(w.c, B.p), along = o.dot(way), off2 = o.lengthSq() - along * along;
        if (along < 0 || off2 > r * r) continue;
        const t = along - Math.sqrt(r * r - off2);
        if (t > -4 && t < reach) { reach = Math.max(0, t); W = w; }
      }
      for (const h of list || []) {
        const a = d.subVectors(B.p, h.p).dot(h.dir), b = a + way.dot(h.dir) * reach;
        if (a * b < 0 && d.addScaledVector(way, reach * (a / (a - b))).lengthSq() < h.r * h.r * 1.1 && on.hoop) on.hoop(h);
      }
      if (!W && !hit) { B.p.addScaledVector(way, far); continue; }
      B.gone = 1;
      B.p.addScaledVector(way, reach);
      if (W) ripple(W, B.p); else strike(hit, way, B.agent && hit.o.foe ? 0.6 : 1);
    }
    // (the last of them lights what it goes by)
    const last = bolts[bolts.length - 1];
    if (last && !last.gone) field.lamp(last.p, 0.55, 34, 12, 0);
    draw();
    for (const k of [sparks, puffs, rings, splashes]) k.step();
  }
  function draw() {
    lines.m.visible = bolts.length > 0;
    if (!bolts.length) return;
    const { aA, aB } = lines.A;
    for (let i = 0; i < N.bolts; i++) {
      const B = bolts[i];
      if (!B) { aA.setW(i, 0); continue; }
      const long = Math.min(SHOT.long * (B.agent ? 0.6 : 1), B.p.distanceTo(B.from));
      e.copy(B.v).normalize();
      aA.setXYZW(i, B.p.x - e.x * long, B.p.y - e.y * long, B.p.z - e.z * long, Math.min(1, (SHOT.life - B.t) * 5));
      aB.setXYZW(i, B.p.x, B.p.y, B.p.z, B.agent ? 0.22 : 0.34);
      lines.A.aC.setX(i, B.agent ? 1 : 0);
    }
    lines.sent();
  }

  // ---------- where they land ----------
  // (hard: as much as so many of them)
  function strike(hit, way, hard = 1) {
    const o = hit.o, p = H.copy(hit.p), v = o.v || zero;
    const out = new V3().copy(hit.n).addScaledVector(way, -0.35).normalize();
    if (o.foe || o.wall) {
      // (one of them, or what they hide behind: sparks off it, and theirs to say what that did)
      // (which of the two it is, a shield or bare metal, is for them to say)
      const kept = o.foe ? foes.struck(hit, way, hard) : false, big = o.foe ? foes.sized(o) : 1.5;
      contact(p, o.foe ? hit.n : out.copy(hit.n), way, v, big * (hard > 1 ? 1.5 : 1), kept ? 2 : 0);
      field.lamp(p, 0.9, 20, 9);
      return;
    }
    puff(0, p, v, 1.2, 2.8 + o.r * 0.08, 0.12);
    puff(1, p, d.copy(out).multiplyScalar(5).add(v), 0.7, 3.2 + Math.min(4, o.r * 0.25), 0.9 + R() * 0.5);
    shower(p, out, low ? 7 : 16, 62, 0.07, v);
    field.chips(p, low ? 2 : 4, 0.34 + Math.min(0.5, o.r * 0.04), v, 13, 0.3, out, o.kind);
    field.lamp(p, 1.1, 14 + o.r, 7);
    if (field.strike(hit, way, hard)) blow(o, way); else if (on.hit) on.hit(o, p);
  }
  // one of them goes to pieces: thrown off (way), or run into (whole: see flight-rocks.js, smash)
  function blow(o, way = zero, whole = true) {
    const r = o.r, p = o.p, v = o.v || zero;
    puff(0, p, v, r * 1.3, r * 3.4, 0.22);
    puff(2, p, v, r * 0.8, r * 6.0 + 4, 0.85);
    const n = low ? 3 : 6;
    for (let i = 0; i < n; i++) {
      d.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
      H.copy(p).addScaledVector(d, r * 0.5);
      puff(1, H, d.multiplyScalar(3 + r * 0.9).add(v), r * 0.7, r * (2.0 + R() * 1.5) + 0.6, 1.6 + R() * 1.9);
    }
    shower(p, null, low ? 12 : 30, 46 + r * 9, 0.08 + Math.min(0.12, r * 0.012), v);
    field.lamp(p, 1.9, 22 + r * 8, 4.4);
    field.smash(o, way, whole);
    if (on.broke) on.broke(o, p);
  }
  function ripple(W, p) {
    const r = W.r * (W.air || 1) * 1.004, n = d.subVectors(p, W.c).normalize(), i = rings.next(1.3);
    H.copy(W.c).addScaledVector(n, r);
    rings.A.aFrom.setXYZW(i, H.x, H.y, H.z, time.value);
    rings.A.aUp.setXYZW(i, n.x, n.y, n.z, r);
    rings.A.aSize.setX(i, Math.min(46, 8 + W.r * 0.42));
    rings.sent();
    const out = new V3().copy(n);
    puff(0, H, zero, 1.2, 3.0, 0.13);
    shower(H, out, low ? 5 : 10, 40, 0.07);
    if (on.held) on.held(W, H);
  }
  // one of them goes up: as much of it as r
  function burst(p, v, r, n = 1) {
    puff(0, p, v, r * 1.5, r * 4.6, 0.26);
    puff(2, p, v, r * 1.0, r * 7.5 + 4, 0.95);
    for (let i = 0; i < (low ? 3 : 6) * n; i++) {
      d.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
      H.copy(p).addScaledVector(d, r * 0.6);
      puff(1, H, d.multiplyScalar(4 + r * 1.1).add(v), r * 0.8, r * (2.0 + R() * 1.6) + 0.8, 1.3 + R() * 1.6);
    }
    shower(p, null, (low ? 14 : 40) * n, 60 + r * 9, 0.09 + Math.min(0.2, r * 0.014), v);
    field.lamp(p, 2.2, 30 + r * 9, 3.6);
  }
  // something small burning up, far off: a line of light, gone again
  function meteor(p, v, life) { spark(p, v, life, 0.5, 0.9, 0.05, 0.22); sparks.sent(); }

  return { fire, blow, burst, contact, splash, jet, shower, puff, cast, set foes(f) { foes = f; }, strike, ripple, spark, sent: () => sparks.sent(), lamp: field.lamp, step, on, meteor, bolts, SHOT, get busy() { return bolts.length > 0; } };
}
