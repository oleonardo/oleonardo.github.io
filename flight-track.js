// The training track: ten rings off to the side of it all (where: flight-map.js, TRACK), to be
// flown through. Each is amber till then and the agents' teal from there on, and what was in it
// goes into the guide; with all ten of them his, the cradle at the end opens, and there is the
// core for his chest. Any order will do, and nothing is lost by missing one.
//
// Here is what there is of it to be seen, and which of them have been flown through. How it is
// flown, what is heard and what is said are flight.js's.
import * as THREE from 'three';
import { STREAK } from './flight-shots.js';
import { TRACK } from './flight-map.js';
import { pieces } from './flight-nova.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = (x) => clamp(x, 0, 1);
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const mix = (a, b, k) => a + (b - a) * k;

// ---------------------------------------------------------------------------
// Built
// ---------------------------------------------------------------------------
const STRIP = 13; // (what changes its colour: flight-kit.js)
// a block of a ring: from r0 to r1 out, that long about the middle of it, that deep
function arc(r0, r1, half, deep, bevel, curve) {
  const s = new THREE.Shape(), b = bevel;
  s.absarc(0, 0, r1 - b, -half + b / r1, half - b / r1, false);
  s.absarc(0, 0, r0 + b, half - b / r0, -half + b / r0, true);
  return new THREE.ExtrudeGeometry(s, { depth: deep - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: curve }).translate(0, 0, -deep / 2 + b);
}
// What stands still of a ring, 1 to where it is flown through: a rail with a strip of light let
// into it, plates on that, four blocks that hold it up.
function frameGeometry(low, heavy) {
  const { add, whole } = pieces((mat, z, r) => (r < 1.045 ? 210 : 240)), m = new THREE.Matrix4(), t = new THREE.Matrix4();
  const seg = low ? 48 : 96, c = low ? 4 : 8, D = heavy ? 1.5 : 1;
  const lathe = (pts, mat, dice) => add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y * D)), seg).rotateX(Math.PI / 2), mat, dice);
  lathe([[1.0, -0.05], [1.10, -0.062], [1.10, 0.062], [1.0, 0.05], [1.0, 0.021], [1.012, 0.016], [1.012, -0.016], [1.0, -0.021], [1.0, -0.05]], 1, 5);
  lathe([[1.004, -0.014], [1.02, -0.014], [1.02, 0.014], [1.004, 0.014], [1.004, -0.014]], STRIP, 4);
  // (and one on either face of it, to be seen from afar)
  for (const s of [-1, 1]) lathe([[1.035, s * 0.060 - 0.006], [1.058, s * 0.062 - 0.006], [1.058, s * 0.062 + 0.006], [1.035, s * 0.060 + 0.006], [1.035, s * 0.060 - 0.006]], STRIP, 7);
  const n = 10, half = (TAU / n / 2) * 0.86;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU;
    add(arc(1.066, 1.20, half, 0.15 * D, 0.012, c), i % 2 ? 1 : 0, i % 2 ? 3 + i : 14, m.makeRotationZ(a));
    add(arc(1.10, 1.215, half * 0.42, 0.10 * D, 0.010, 3), 2, 4 + (i % 5), m.makeRotationZ(a));
    for (const s of [-1, 1]) add(arc(1.105, 1.165, half * 0.62, 0.018, 0.005, 3).translate(0, 0, s * 0.078 * D), i % 2 ? 0 : 1, 9, m.makeRotationZ(a));
    // (a lamp in every gap)
    add(arc(1.105, 1.185, (TAU / n / 2) * 0.10, 0.10 * D, 0.004, 1), STRIP, 6, m.makeRotationZ((i / n) * TAU));
  }
  const box = (x, y, z, w, h, d, mat, dice, a) => { const g = new THREE.BoxGeometry(w, h, d); add(g, mat, dice, m.makeRotationZ(a).multiply(t.makeTranslation(x, y, z))); };
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * TAU;
    add(arc(1.19, 1.37, 0.115, 0.24 * D, 0.018, 3), 1, 10 + i, m.makeRotationZ(a));
    add(arc(1.23, 1.43, 0.066, 0.17 * D, 0.014, 2), 0, i % 2 ? 14 : 5, m.makeRotationZ(a));
    for (const s of [-1, 1]) {
      box(1.285, s * 0.175, 0, 0.10, 0.05, 0.15 * D, 3, 6, a);
      add(new THREE.CylinderGeometry(0.014, 0.014, 0.17, 8).rotateZ(Math.PI / 2), 2, 9, m.makeRotationZ(a).multiply(t.makeTranslation(1.20, s * 0.115, 0.062 * D)));
      box(1.33, s * 0.030, 0.124 * D, 0.055, 0.012, 0.012, STRIP, 3, a);
    }
    add(new THREE.CylinderGeometry(0.004, 0.007, 0.20, 5).rotateZ(-Math.PI / 2), 2, 8, m.makeRotationZ(a + 0.05).multiply(t.makeTranslation(1.50, 0, 0)));
    box(1.605, 0, 0, 0.018, 0.018, 0.018, STRIP, 8, a + 0.05);
  }
  return whole();
}
// What goes round in it: a toothed wheel, through the four blocks.
function wheelGeometry(low) {
  const { add, whole } = pieces(), m = new THREE.Matrix4(), n = low ? 24 : 40;
  add(new THREE.LatheGeometry([[1.255, -0.018], [1.285, -0.018], [1.285, 0.018], [1.255, 0.018], [1.255, -0.018]].map((p) => new THREE.Vector2(...p)), low ? 48 : 80).rotateX(Math.PI / 2), 2, 5);
  for (let i = 0; i < n; i++) {
    const lamp = i % 4 === 0;
    add(arc(1.275, lamp ? 1.325 : 1.312, (TAU / n / 2) * (lamp ? 0.62 : 0.42), lamp ? 0.05 : 0.032, 0.004, 1), lamp ? STRIP : i % 4 === 2 ? 8 : 2, 4 + (i % 7), m.makeRotationZ((i / n) * TAU));
  }
  return whole();
}
// A petal of the cradle, shut: from its hinge (at the origin, the rim 1 out from the middle of
// it) up and over to the middle. x: in, toward the middle; y: across; z: out, to who comes.
const HIGH = 0.72, PETALS = 5;
function petalGeometry(low) {
  const { add, whole } = pieces((mat, z) => (mat === 3 ? 190 : 235));
  const nu = low ? 8 : 14, nv = low ? 4 : 8, half = Math.PI / PETALS;
  // (on the dome: u from the hinge to the tip, v across, d how far in under its skin)
  const at = (u, v, d) => {
    const e = u * 1.50, r = Math.cos(e) * (1 - d), z = HIGH * Math.sin(e) - d * (0.4 + 0.6 * Math.sin(e)), a = v * half;
    return new V3(1 - r * Math.cos(a), r * Math.sin(a), Math.max(z, -0.05));
  };
  const shell = (u0, u1, v0, v1, d0, d1, mat, dice) => {
    const P = [], quad = (a, b, c, d) => P.push(a, b, c, a, c, d), g = new THREE.BufferGeometry();
    const nU = Math.max(1, Math.round(nu * (u1 - u0))), nW = Math.max(1, Math.round(nv * (v1 - v0) / 2));
    const U = (i) => mix(u0, u1, i / nU), W = (j) => mix(v0, v1, j / nW);
    for (let i = 0; i < nU; i++) {
      for (let j = 0; j < nW; j++) {
        quad(at(U(i), W(j), d0), at(U(i), W(j + 1), d0), at(U(i + 1), W(j + 1), d0), at(U(i + 1), W(j), d0));
        quad(at(U(i), W(j), d1), at(U(i + 1), W(j), d1), at(U(i + 1), W(j + 1), d1), at(U(i), W(j + 1), d1));
      }
      quad(at(U(i), v0, d0), at(U(i + 1), v0, d0), at(U(i + 1), v0, d1), at(U(i), v0, d1));
      quad(at(U(i), v1, d0), at(U(i), v1, d1), at(U(i + 1), v1, d1), at(U(i + 1), v1, d0));
    }
    for (let j = 0; j < nW; j++) {
      quad(at(u0, W(j), d0), at(u0, W(j), d1), at(u0, W(j + 1), d1), at(u0, W(j + 1), d0));
      quad(at(u1, W(j), d0), at(u1, W(j + 1), d0), at(u1, W(j + 1), d1), at(u1, W(j), d1));
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((p) => [p.x, p.y, p.z]), 3));
    g.computeVertexNormals();
    add(g, mat, dice);
  };
  shell(0.02, 0.99, -0.94, 0.94, 0.03, 0.075, 1, 6); // what carries it
  shell(0.05, 0.97, -0.86, 0.86, 0.075, 0.10, 3, 5); // its lining, gold
  for (const [u0, u1, dice] of [[0.05, 0.30, 5], [0.325, 0.60, 9], [0.625, 0.86, 12]]) for (const s of [-1, 1]) shell(u0, u1, s < 0 ? -0.84 : 0.12, s < 0 ? -0.12 : 0.84, 0, 0.035, 0, dice + (s > 0 ? 1 : 0));
  shell(0.05, 0.90, -0.035, 0.035, 0.012, 0.035, STRIP, 5); // a strip up the middle of it
  for (const s of [-1, 1]) shell(0.03, 0.965, s < 0 ? -0.945 : 0.915, s < 0 ? -0.915 : 0.945, 0.014, 0.05, STRIP, 7); // and along its edges
  add(new THREE.CylinderGeometry(0.045, 0.045, 0.70, low ? 8 : 14).translate(0.02, 0, 0), 2, 6); // the hinge
  return whole();
}

// ---------------------------------------------------------------------------
// Light, drawn
// ---------------------------------------------------------------------------
// What is stretched across a ring: drawn in from its rim, nothing in the middle of it; the one
// to be flown through next calls; flown through, it runs out from there and is gone.
const VEIL_VS = `
varying vec2 vU;
varying float vD;
void main() { vU = position.xy; vec4 v = modelViewMatrix * vec4(position, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }
`;
const VEIL_FS = `
uniform float uTime, uNext, uOn, uT, uSeed; // whether it is the next one; how much of it there is; since it was flown through (s; below 0: it has not been)
uniform vec2 uAt;
uniform vec3 uTurn; // (as its strips: flight-kit.js, material 13)
varying vec2 vU;
varying float vD;
float h2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float r = length(vU);
  if (r > 1.0) discard;
  vec2 d = vU / max(r, 1e-3), q = d * 7.0 + uSeed;
  // (threads of it, in from the rim; closed on themselves)
  float th = n2(q + d * (r * 2.0 + uTime * 0.35)) * n2(q * 2.3 - d * (r * 5.0 + uTime * 0.6) + 9.0);
  float rim = exp(-(1.0 - r) * 7.5), film = rim * (0.07 + 1.15 * th) + exp(-(1.0 - r) * 30.0) * 0.35;
  // (it calls: from the rim in, soft, and gone before the middle)
  float t = fract(uTime * 0.62), w = (r - (1.0 - 0.62 * t)) * mix(20.0, 9.0, t);
  film = film * mix(0.45, 1.15, uNext) + exp(-w * w) * (1.0 - t) * (1.0 - t) * 0.42 * uNext * (0.6 + 0.8 * th);
  vec3 amber = vec3(1.0, 0.46, 0.11), teal = vec3(0.10, 0.86, 0.71);
  float a = abs(mod(atan(vU.y, vU.x) - uTurn.y + 9.42477796, 6.28318531) - 3.14159265) / 3.14159265;
  vec3 c = mix(amber, teal, smoothstep(a - 0.05, a + 0.12, uTurn.x * 1.3 + 0.05 * (th - 0.2)) * smoothstep(0.0, 0.04, uTurn.x)) * film;
  if (uT >= 0.0) {
    float e = length(vU - uAt), g = (e - uT * 2.6) * 7.0, over = smoothstep(0.0, 0.25, uT * 2.6 - e), out1 = exp(-uT * 2.6);
    c = mix(c * smoothstep(0.35, 0.0, uT), teal * (film * 0.30 + rim * out1 * 1.4 * (0.4 + 2.0 * th)), over);
    c += (teal * 1.5 + vec3(0.45, 0.35, 0.4)) * exp(-g * g) * exp(-uT * 1.9) * (0.5 + 0.9 * th);
  }
  gl_FragColor = vec4(c * uOn * smoothstep(3.0, 26.0, vD), 1.0);
}
`;
// The way from each to the next: dashes of light, one after another.
const DASH_VS = `
attribute vec4 aA; // from; and how far along the track it is, in rings
attribute vec4 aB; // to; and its dice
uniform float uTime, uNext, uK, uRun; // which one is next; how much of it there is; and, at the end, how far along a wave of light is (rings)
uniform float uDone[${TRACK.n}];
varying float vA, vT;
${STREAK}
void main() {
  int i = int(aA.w);
  float done = i < ${TRACK.n - 1} ? min(uDone[i], uDone[i + 1]) : uDone[i], off = aA.w - uNext;
  // (up to the next and a little beyond; the farther the fainter)
  float ahead = smoothstep(-1.15, -0.85, off) * smoothstep(1.6, 0.0, off), beat = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(aA.w * 21.0 - uTime * 7.5), 3.0);
  float w = (aA.w - uRun) * 1.9;
  vT = done;
  vA = (mix(0.10 + 0.95 * ahead * beat, 0.28, done) + 2.6 * exp(-w * w) * step(0.0, uRun)) * uK;
  if (vA < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vA *= smoothstep(10.0, 46.0, length(cameraPosition - aA.xyz));
  streak(aA.xyz, aB.xyz, 0.17 + 0.05 * aB.w);
}
`;
const DASH_FS = `
varying vec2 vU;
varying float vA, vT;
void main() {
  float x = vU.x * vU.x;
  vec3 c = mix(vec3(1.0, 0.46, 0.11), vec3(0.10, 0.86, 0.71), vT) * exp(-x * 3.6) * 1.1 + mix(vec3(1.0, 0.84, 0.6), vec3(0.75, 1.0, 0.95), vT) * exp(-x * 26.0) * 1.5;
  gl_FragColor = vec4(c * vA * smoothstep(1.0, 0.6, x) * smoothstep(1.0, 0.7, abs(vU.y)), 1.0);
}
`;
// What was in a ring: from all round its rim, on a curve, into whatever takes it.
const POUR_VS = `
attribute vec4 aHow; // which way round it (rad); how late; how much of a turn; how wide
uniform vec3 uC, uR, uU, uTo;
uniform float uT, uRad, uLong;
varying float vA, vHot;
${STREAK}
vec3 at(float u) {
  float q = aHow.x + aHow.z * u * u, r = uRad * (1.0 + 0.12 * sin(u * 3.14159)) * (1.0 - u * u);
  return mix(uC, uTo, u * u * (3.0 - 2.0 * u)) + (uR * cos(q) + uU * sin(q)) * r;
}
void main() {
  float u = (uT - aHow.y * uLong * 0.4) / (uLong * 0.6);
  if (u <= 0.0 || u >= 1.12) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vA = smoothstep(0.0, 0.12, u) * smoothstep(1.12, 0.95, u);
  vHot = u;
  streak(at(clamp(u - 0.10, 0.0, 1.0)), at(min(u, 1.0)), aHow.w);
}
`;
const POUR_FS = `
varying vec2 vU;
varying float vA, vHot;
void main() {
  float x = vU.x * vU.x, u = clamp(vU.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 c = mix(vec3(1.0, 0.50, 0.14), vec3(0.10, 0.90, 0.74), smoothstep(0.05, 0.45, vHot)) * exp(-x * 4.5) * 1.5 + vec3(0.85, 1.0, 0.96) * exp(-x * 30.0) * 2.6 * vHot;
  gl_FragColor = vec4(c * vA * smoothstep(1.0, 0.6, x) * u * u * smoothstep(1.0, 0.86, u), 1.0);
}
`;
// The light in the cradle, once it opens.
const HEART_VS = `
uniform float uSize;
varying vec2 vU;
void main() { vec4 v = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); vU = position.xy; v.xy += position.xy * uSize; gl_Position = projectionMatrix * v; }
`;
const HEART_FS = `
uniform float uTime, uK;
varying vec2 vU;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
void main() {
  float r = length(vU), a = atan(vU.y, vU.x) / 6.2831853 + 0.5, w = a * 30.0, t = uTime * 0.8;
  float ray = mix(n1(w + t) * n1(w * 2.0 - t * 1.3 + 7.0), n1((a - 1.0) * 30.0 + t) * n1((a - 1.0) * 60.0 - t * 1.3 + 7.0), smoothstep(0.9, 1.0, a));
  vec3 c = vec3(0.10, 0.84, 0.70) * (exp(-r * 4.2) * 0.8 + exp(-r * 2.6) * ray * 1.1) + vec3(0.8, 1.0, 0.95) * exp(-r * r * 60.0) * 1.2;
  gl_FragColor = vec4(c * uK * smoothstep(1.0, 0.5, r), 1.0);
}
`;

// ---------------------------------------------------------------------------
export function createTrack({ scene, time, low, kit, relics }) {
  const ADD = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide };
  const AMBER = new V3(1.0, 0.44, 0.12), TEAL = new V3(0.10, 0.80, 0.66), WORK = new V3(1.0, 0.90, 0.78);
  const Z = new V3(0, 0, 1), Y = new V3(0, 1, 0), a = new V3(), b = new V3(), c = new V3();
  const light = (geo, vs, fs, uniforms, order, on = scene) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: `precision highp float;\n${fs}`, uniforms, ...ADD }));
    m.renderOrder = order;
    on.add(m);
    return m;
  };
  const S0 = { uTime: time, uAspect: { value: 1 }, uPxH: { value: 0.002 } };
  const quads = (n, sets) => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    for (const [name, f] of Object.entries(sets)) { const A = new Float32Array(n * 4); for (let i = 0; i < n; i++) A.set(f(i), i * 4); g.setAttribute(name, new THREE.InstancedBufferAttribute(A, 4)); }
    g.instanceCount = n;
    return g;
  };

  // ---------- the rings ----------
  const frameG = frameGeometry(low), wheelG = wheelGeometry(low), disc = new THREE.CircleGeometry(1, low ? 32 : 56), UNIT = 7;
  for (const g of [frameG, wheelG]) g.computeBoundingSphere();
  const basis = (dir, m) => { b.crossVectors(Y, dir).normalize(); c.crossVectors(dir, b); return m.makeBasis(b, c, dir); }, M = new THREE.Matrix4();
  const hold = (geo, unit, on) => { const mat = kit.hull(unit), m = new THREE.Mesh(geo, mat); on.add(m); return { m, U: mat.uniforms }; };
  const rings = TRACK.rings.map((o) => {
    const g = new THREE.Group();
    g.position.copy(o.p);
    g.quaternion.setFromRotationMatrix(basis(o.dir, M)).multiply(new THREE.Quaternion().setFromAxisAngle(Z, o.i * 0.4));
    g.scale.setScalar(o.r);
    scene.add(g);
    const veilU = { uTime: time, uNext: { value: 0 }, uOn: { value: 1 }, uT: { value: -1 }, uSeed: { value: o.i * 3.7 }, uAt: { value: new THREE.Vector2() } }, frame = hold(frameG, UNIT, g), from = Math.PI / 2 - o.i * 0.4;
    veilU.uTurn = frame.U.uTurn;
    frame.U.uTurn.value.y = from; // (from the top of it down, either side)
    return { ...o, from, home: o.p, p: o.p.clone(), g, frame, wheel: hold(wheelG, UNIT, g), veil: light(disc, VEIL_VS, VEIL_FS, veilU, 13, g), V: veilU, right: new V3(1, 0, 0).applyQuaternion(g.quaternion), up: new V3(0, 1, 0).applyQuaternion(g.quaternion), side: 0, done: false, pre: 0, flare: 0, t: 99, turn: 0, hot: 0, spin: 0.25 * (o.i % 2 ? -1 : 1), v: 0 };
  });

  // ---------- the way ----------
  const per = low ? 7 : 11, U1 = { ...S0, uNext: { value: 0 }, uK: { value: 0 }, uRun: { value: -9 }, uDone: { value: new Array(TRACK.n).fill(0) } };
  const along1 = (k) => { const i = Math.min(Math.floor(k / per), TRACK.n - 1), of = i === TRACK.n - 1 ? per * 2 : per; return i + (k - i * per + 1) / (of + 1); };
  const dashes = light(quads((TRACK.n + 1) * per, {
    aA: (k) => { const s = along1(k); a.copy(TRACK.at(s)); return [a.x, a.y, a.z, s]; },
    aB: (k) => { a.copy(TRACK.at(along1(k), 5.5)); return [a.x, a.y, a.z, (k * 0.618) % 1]; },
  }), DASH_VS, DASH_FS, U1, 12);
  dashes.frustumCulled = false;

  // ---------- what goes over ----------
  const pours = [0, 1, 2].map(() => {
    const U = { ...S0, uC: { value: new V3() }, uR: { value: new V3(1, 0, 0) }, uU: { value: new V3(0, 1, 0) }, uTo: { value: new V3() }, uT: { value: 9 }, uRad: { value: 20 }, uLong: { value: 0.8 } };
    const n = low ? 26 : 60, m = light(quads(n, { aHow: (i) => [((i + Math.random()) / n) * TAU, Math.random(), 0.9 + 1.1 * Math.random(), 0.05 + 0.10 * Math.random() ** 2] }), POUR_VS, POUR_FS, U, 15);
    m.frustumCulled = m.visible = false;
    return { m, U, to: null };
  });
  function pour(C, right, up, r, to, long) {
    const P = pours.reduce((p, q) => (q.U.uT.value / q.U.uLong.value > p.U.uT.value / p.U.uLong.value ? q : p));
    P.U.uC.value.copy(C); P.U.uR.value.copy(right); P.U.uU.value.copy(up);
    P.U.uRad.value = r; P.U.uLong.value = long; P.U.uT.value = 0;
    P.to = to;
    P.m.visible = true;
  }

  // ---------- the cradle ----------
  const E = TRACK.end, cradle = new THREE.Group(), front = E.dir.clone().negate();
  cradle.position.copy(E.p);
  cradle.quaternion.setFromRotationMatrix(basis(front, M));
  cradle.scale.setScalar(E.r);
  scene.add(cradle);
  const rimG = frameGeometry(low, true), petalG = petalGeometry(low);
  rimG.computeBoundingSphere();
  petalG.computeBoundingSphere();
  const rim = hold(rimG, 10, cradle), wheels = [-0.12, 0.12].map((z) => { const w = hold(wheelG, 10, cradle); w.m.position.z = z; return w; });
  const petals = Array.from({ length: PETALS }, (_, i) => {
    const arm = new THREE.Group(), hinge = new THREE.Group();
    arm.rotation.z = (i / PETALS) * TAU + Math.PI / 2;
    // (at the rim, its own x in to the middle)
    hinge.position.set(-1, 0, 0.05);
    arm.add(hinge);
    cradle.add(arm);
    return { hinge, ...hold(petalG, 10, hinge), open: 0, v: 0 };
  });
  const heartU = { uTime: time, uK: { value: 0 }, uSize: { value: 2.2 * E.r } };
  const heart = light(new THREE.PlaneGeometry(2, 2), HEART_VS, HEART_FS, heartU, 12, cradle);
  heart.frustumCulled = false;
  const end = { p: E.p, dir: E.dir, r: E.r, right: new V3(1, 0, 0).applyQuaternion(cradle.quaternion), up: new V3(0, 1, 0).applyQuaternion(cradle.quaternion), open: 0, t: -1, all: 0 };

  // ---------- which have been flown through ----------
  // count: how many; all: every one of them; open: the cradle is (or is about to be); run: how
  // many in a row, without a long way round between
  const api = {
    name: TRACK.name, n: TRACK.n, rings, end, count: 0, all: false, near: 1e9, next: rings[0], point: new V3().copy(rings[0].p), last: -1, since: 99, run: 0, taken: false, lap: false,
    on: { through: null, opening: null, there: null }, dbg: { cradle, petals, dashes, pours, heart },
  };
  // hers: the core has been taken, or is there to be: all of it is as it is left
  // (`some`: which of them he had been through, when the page was loaded again halfway)
  function set(all, taken = false, some = []) {
    for (const o of rings) { const is = all || some.includes(o.i); o.done = is; o.turn = is ? 1 : 0; o.pre = 0; o.t = 99; o.V.uT.value = is ? 9 : -1; U1.uDone.value[o.i] = is ? 1 : 0; }
    api.count = rings.filter((o) => o.done).length;
    all = api.count === api.n;
    api.all = all;
    api.last = some.length ? Math.max(...some) : -1;
    api.run = 0;
    end.t = all ? 99 : -1;
    end.told = all;
    for (const P of petals) P.open = all ? 1 : 0;
    api.taken = taken;
    api.lap = false;
  }
  function through(o, p, ship) {
    const again = o.done;
    if (again && api.taken && api.all && api.since > 6) lap();
    api.run = api.since < 4.5 ? Math.min(api.n, api.run + 1) : 1;
    api.since = 0;
    api.last = o.i;
    light1(o, p);
    o.pre = 0;
    o.t = 0;
    o.hot = 1;
    o.v = 7 * Math.sign(o.spin);
    pour(o.p, o.right, o.up, o.r, ship.p, 0.85);
    if (!o.done) {
      o.done = true;
      for (const q of rings) q.flare = 1; // (all of those ahead go a step further)
      api.count++;
      api.all = api.count === api.n;
    }
    api.next = choose(ship, W.F);
    api.point.copy(api.next ? api.next.p : E.p);
    if (api.on.through) api.on.through(o, again);
    if (api.lap && api.all) api.lap = false;
  }
  // About to be flown through, there: it is lit just before, so that that is seen.
  function light1(o, p) {
    if (o.pre > 0) return;
    a.subVectors(p, o.p);
    o.V.uAt.value.set(a.dot(o.right), a.dot(o.up)).divideScalar(o.r).clampLength(0, 0.95);
    o.V.uT.value = 0;
    o.flare = 1;
  }
  function near1(o, p) { if (o.done || o.pre > 0) return; light1(o, p); o.pre = 0.9; }
  // Flown once more, for the pleasure of it: all of them are amber again.
  function lap() {
    for (const o of rings) { o.done = false; o.turn = 0; o.V.uT.value = -1; }
    api.count = 0;
    api.all = false;
    api.last = -1;
    api.run = 1;
    api.lap = true;
  }

  const W = { F: new V3() };
  // The one to go for: on from the last one, of those still to be flown through; one gone by
  // and missed is come back for after the others.
  function choose(ship, F) {
    let best = null, least = 1e9;
    for (const o of rings) {
      if (o.done) continue;
      const d = a.subVectors(o.p, ship.p).length(), on = a.dot(F) / Math.max(1, d);
      // (one it is right before, and looks at, is that one)
      const k = api.count ? (d * (1.6 - on) + ((o.i - api.last - 1 + api.n) % api.n) * 130) * (d < 420 && on > 0.9 ? 0.3 : 1) : o.i * 1e4;
      // (nor does it change its mind: on the run it is the one after the last, seen or not)
      const m = k * (api.count && o.i === api.last + 1 && api.since < 4 && d < 480 ? 0.25 : o === api.next ? 0.8 : 1);
      if (m < least) { least = m; best = o; }
    }
    return best;
  }

  // ---------- a moment of it ----------
  // S: { eye, aspect, h; on: flown by hand, 0..1; ship: { p, v }, F: the way it flies }
  function step(dt, S) {
    W.F.copy(S.F);
    const t = time.value, ship = S.ship, far = a.subVectors(E.p, S.eye).length(), show = Math.min(far, S.eye.distanceTo(rings[0].p), S.eye.distanceTo(rings[5].p));
    api.since += dt;
    const seen = show < 3600;
    for (const o of rings) o.g.visible = seen;
    cradle.visible = seen;
    dashes.visible = seen && S.on > 0 && show < 2600;
    if (!seen && end.t < 0) { api.near = 1e9; for (const o of rings) api.near = Math.min(api.near, o.p.distanceTo(ship.p)); api.next = choose(ship, S.F); api.point.copy(api.next ? api.next.p : E.p); return; }
    if (api.lap && api.near > 1500) set(true, true); // (left off)
    U1.uAspect.value = S.aspect;
    U1.uPxH.value = 1.5 / S.h;
    for (const P of pours) { P.U.uAspect.value = S.aspect; P.U.uPxH.value = 1.5 / S.h; if (!P.m.visible) continue; P.U.uT.value += dt; P.U.uTo.value.copy(P.to); if (P.U.uT.value > P.U.uLong.value * 1.1) P.m.visible = false; }

    api.next = choose(ship, S.F);
    api.near = ship.p.distanceTo(E.p) - 60;
    for (const o of rings) {
      if (o.sway) {
        const [far1, how, w] = o.sway, q = t * w + o.i;
        o.p.copy(o.home).addScaledVector(how === 1 ? Y : o.right, far1 * Math.sin(q));
        if (how === 2) o.p.addScaledVector(o.up, far1 * Math.cos(q));
        o.g.position.copy(o.p);
      }
      const d = o.p.distanceTo(S.eye), is = o === api.next && (!api.taken || api.lap);
      api.near = Math.min(api.near, o.p.distanceTo(ship.p));
      // (all of it, once it is his; till then as much of it as there are of them that are)
      if (o.pre > 0 && !o.done && (o.pre -= dt) <= 0) o.V.uT.value = -1; // (and it was not, after all)
      const to1 = o.done || o.pre > 0 ? 1 : 0.76 * (api.count / api.n);
      o.turn += clamp(to1 - o.turn, -dt * 1.5, dt * (to1 === 1 ? 2.4 : 0.35));
      o.flare *= 1 - damp(o.done || o.pre > 0 ? 1.6 : 1.1, dt);
      o.t += dt;
      if (o.V.uT.value >= 0) o.V.uT.value = Math.min(9, o.V.uT.value + dt);
      o.V.uNext.value += ((is ? 1 : 0) - o.V.uNext.value) * damp(5, dt);
      o.V.uOn.value = 1 - ramp(d, 1500, 2600);
      o.hot += ((is ? 0.70 + 0.30 * Math.sin(t * 4.4) : o.done ? 0.30 : 0.10) + 1.3 * Math.exp(-o.t * 2.4) + (o.pre > 0 ? 0.9 : 0) - o.hot) * damp(8, dt);
      o.v += ((is ? 0.9 : 0.25) * Math.sign(o.spin) - o.v) * damp(1.6, dt);
      o.wheel.m.rotation.z += o.v * dt;
      U1.uDone.value[o.i] += ((o.done ? 1 : 0) - U1.uDone.value[o.i]) * damp(6, dt);
      // (flown through it gives, and comes back: a spring)
      const k = 1 + 0.10 * Math.exp(-o.t * 5) * Math.sin(o.t * 26);
      o.g.scale.setScalar(o.r * k);
      for (const P of [o.frame, o.wheel]) {
        P.U.uHot.value = o.hot;
        P.U.uTurn.value.set(o.turn, P === o.wheel ? o.from - o.wheel.m.rotation.z : o.from, o.flare);
        P.U.uLampP.value[0].set(o.p.x, o.p.y, o.p.z, o.r * 2.1);
        P.U.uLampC.value[0].copy(AMBER).lerp(TEAL, smooth(o.turn)).multiplyScalar(0.55 + 1.5 * o.hot);
        // (a working light by whoever looks at it: it is never only a black shape)
        a.subVectors(S.eye, o.p).normalize().multiplyScalar(o.r * 2.4).add(o.p).addScaledVector(Y, o.r);
        P.U.uLampP.value[1].set(a.x, a.y, a.z, o.r * 5);
        P.U.uLampC.value[1].copy(WORK).multiplyScalar(0.40);
      }
    }
    api.point.copy(api.next ? api.next.p : E.p);
    U1.uNext.value += ((api.next ? api.next.i : api.n) - U1.uNext.value) * damp(5, dt);
    U1.uK.value += ((S.on ? (api.taken && !api.lap ? 0.5 : 1) : 0) - U1.uK.value) * damp(3, dt);

    // The cradle: shut, amber in its seams, till all ten are his and he is there to see it. The
    // light of the whole way runs into it, and it opens.
    if (api.all && end.t < 0 && S.on && a.subVectors(E.p, ship.p).length() < 520 && a.dot(S.F) > 0.55 * a.length()) {
      end.t = 0;
      end.told = false;
      if (api.on.opening) api.on.opening();
    }
    if (end.t >= 0 && end.t < 90) {
      const was = end.t;
      end.t += dt;
      for (const at of [0.05, 0.35, 0.65]) if (was < at && end.t >= at) pour(E.p, end.right, end.up, E.r * (1.3 + at), E.p, 0.8);
      if (!end.told && end.t > 1.15) { end.told = true; if (api.on.there) api.on.there(); }
    }
    U1.uRun.value = end.t >= 0 && end.t < 1.0 ? mix(api.n - 4, api.n + 0.6, end.t / 0.6) : -9;
    const lit = end.t < 0 ? 0 : ramp(end.t, 0.05, 0.75), glow = end.t < 0 ? 0 : ramp(end.t, 0.4, 1.0) * (api.taken ? 0.22 : 1);
    petals.forEach((P, i) => {
      // (one after another, each past where it stops and back)
      const to = end.t > 0.62 + i * 0.07 ? 1 : 0, n = Math.max(1, Math.ceil(dt * 90)), h = dt / n;
      for (let k = 0; k < n; k++) { P.v += ((to - P.open) * 46 - P.v * 8.4) * h; P.open += P.v * h; }
      P.hinge.rotation.y = 2.05 * P.open;
      P.U.uTurn.value.set(lit, 0, lit > 0 && lit < 1 ? 0.8 : 0);
      P.U.uHot.value = 0.05 + 0.6 * Math.max(lit - ramp(end.t, 1.4, 3), 0) + (end.t < 0 && api.all ? 0.5 + 0.5 * Math.sin(t * 5) : 0);
    });
    const spin = 0.12 + 1.6 * lit * (1 - ramp(end.t, 1.6, 4));
    wheels.forEach((w, i) => { w.m.rotation.z += dt * spin * (i ? -1 : 1); });
    for (const P of [rim, ...wheels, ...petals]) {
      if (!P.hinge) { sofar += (Math.max(lit, 0.76 * (api.count / api.n)) - sofar) * damp(4, dt) / 3; P.U.uTurn.value.set(sofar, Math.PI / 2 - P.m.rotation.z, 0.3 * (1 - lit)); P.U.uHot.value = 0.1 + 0.5 * lit; }
      P.U.uLampP.value[0].set(E.p.x, E.p.y, E.p.z, E.r * 2.2);
      P.U.uLampC.value[0].copy(AMBER).multiplyScalar(0.35 * (1 - lit)).addScaledVector(TEAL, 1.5 * glow);
      a.subVectors(S.eye, E.p).normalize().multiplyScalar(E.r * 2.6).add(E.p).addScaledVector(Y, E.r * 1.2);
      P.U.uLampP.value[1].set(a.x, a.y, a.z, E.r * 5);
      P.U.uLampC.value[1].copy(WORK).multiplyScalar(1.0);
    }
    heartU.uK.value = glow * (0.9 + 0.1 * Math.sin(t * 3.1)) * smoothNear(far);
    heart.visible = heartU.uK.value > 0.004;
  }
  let sofar = 0;
  const smoothNear = (d) => ramp(d, 14, 120);

  Object.assign(api, { set, through, near1, step, pour });
  return api;
}
