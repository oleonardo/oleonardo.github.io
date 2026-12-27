// Where the story goes on. Two things tell it, and both are amber, which nothing else out there
// is: a light that stands over the next place there is to see, as one stands on a coast, two
// beams going round from it through the dust, and a flash of it as either comes over us; and, to
// who flies by hand, a current of light that leaves from by the guide and bends away to there,
// strong while it looks elsewhere, and next to nothing once it is looking straight at it. (What
// is only there to be found is teal, and lights up for who looks at it: flight-relics.js.)
//
// Once a place is come to, the light goes out over that and on over the one after it. Which
// that is, flight.js knows.
import * as THREE from 'three';
import { STREAK } from './flight-shots.js';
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
// Built (its axis is z; 1 is how far out its hoops stand. The materials: flight-kit.js)
// ---------------------------------------------------------------------------
const LAMP = 4;
function arc(r0, r1, from, to, deep, b, curve) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, from, to, false);
  s.absarc(0, 0, r0, to, from, true);
  return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: curve }).translate(0, 0, -deep / 2);
}
// What stands still: a mast through the middle of it, a cap over the lamp and one under, three
// hoops from the one to the other, and fins on those.
function mastGeometry(low) {
  const { add, whole } = pieces((mat, z, r) => (r < 0.40 && Math.abs(z) < 0.5 ? 170 : 238)), m = new THREE.Matrix4(), t = new THREE.Matrix4();
  const seg = low ? 24 : 48, c = low ? 8 : 18;
  const lathe = (pts, mat, dice) => add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg).rotateX(Math.PI / 2), mat, dice);
  for (const s of [-1, 1]) {
    const L = (pts, mat, dice) => lathe(s > 0 ? pts : pts.map(([r, y]) => [r, -y]).reverse(), mat, dice);
    L([[0.0, 0.42], [0.46, 0.42], [0.50, 0.46], [0.50, 0.53], [0.44, 0.58], [0.26, 0.66], [0.0, 0.66]], 1, 5);
    L([[0.505, 0.475], [0.525, 0.475], [0.525, 0.505], [0.505, 0.505]], LAMP, 3);
    L([[0.27, 0.66], [0.31, 0.70], [0.31, 0.80], [0.20, 0.90], [0.10, 0.94], [0.0, 0.94]], 0, 9);
    L([[0.315, 0.735], [0.332, 0.735], [0.332, 0.762], [0.315, 0.762]], 8, 6);
    L([[0.085, 0.94], [0.085, 1.10], [0.055, 1.13], [0.055, 1.46], [0.0, 1.46]], 2, 8);
    L([[0.075, 1.18], [0.10, 1.20], [0.10, 1.25], [0.075, 1.27]], 1, 2);
    L([[0.0, 1.46], [0.022, 1.46], [0.010, s > 0 ? 2.25 : 1.95], [0.0, s > 0 ? 2.25 : 1.95]], 2, 4);
    L([[0.0, 1.36], [0.062, 1.36], [0.062, 1.40], [0.0, 1.40]], LAMP, 4);
  }
  for (let i = 0; i < 3; i++) {
    // (a hoop stands on its edge: from the one cap round to the other)
    const turn = m.makeRotationZ((i / 3) * TAU).multiply(t.makeRotationX(Math.PI / 2)).clone(), hoop = (g, mat, dice) => add(g, mat, dice, turn);
    hoop(arc(0.94, 1.0, -1.02, 1.02, 0.10, 0.012, c), 1, 4);
    hoop(arc(1.012, 1.05, -0.88, -0.10, 0.075, 0.010, c), 0, 7 + i);
    hoop(arc(1.012, 1.05, 0.10, 0.88, 0.075, 0.010, c), 0, 11 - i);
    hoop(arc(0.918, 0.934, -0.80, 0.80, 0.022, 0.003, c), LAMP, 5);
    hoop(arc(0.90, 1.10, -0.060, 0.060, 0.15, 0.014, 3), 2, 7);
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.52, 0.055, 0.07);
      add(g, 2, 6, m.makeRotationZ((i / 3) * TAU).multiply(t.makeTranslation(0.40, 0, s * 0.80)).clone().multiply(new THREE.Matrix4().makeRotationY(s * -0.16)));
    }
    // (a fin out from each, with a lamp at its tip)
    const f = new THREE.Shape([[0, -0.26], [0.30, -0.10], [0.36, 0], [0.30, 0.10], [0, 0.26]].map((q) => new THREE.Vector2(...q)));
    hoop(new THREE.ExtrudeGeometry(f, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 }).translate(1.09, 0, -0.011), i % 2 ? 1 : 6, 5 + i);
    hoop(new THREE.BoxGeometry(0.030, 0.075, 0.050).translate(1.455, 0, 0), LAMP, 3);
  }
  return whole();
}
// What goes round: the lens, in steps, and the two screens that leave the light its ways out.
function lensGeometry(low) {
  const { add, whole } = pieces((mat) => (mat === 1 ? 200 : 240)), seg = low ? 28 : 56;
  const lathe = (pts, mat, dice) => add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg).rotateX(Math.PI / 2), mat, dice);
  lathe([[0.0, -0.36], [0.21, -0.36], [0.21, 0.36], [0.0, 0.36]], LAMP, 7);
  for (let i = -3; i <= 3; i++) { const y = i * 0.105, r = 0.335 - 0.012 * i * i; lathe([[r - 0.075, y - 0.030], [r, y - 0.012], [r, y + 0.012], [r - 0.075, y + 0.030], [r - 0.075, y - 0.030]], 2, 9); }
  for (const s of [0, Math.PI]) {
    add(arc(0.40, 0.435, s + 0.62, s + Math.PI - 0.62, 0.70, 0.010, low ? 8 : 16), 1, 6);
    for (const e of [0.60, Math.PI - 0.60]) add(new THREE.BoxGeometry(0.07, 0.028, 0.74).translate(0.42, 0, 0).rotateZ(s + e), 8, 6);
  }
  return whole();
}

// ---------------------------------------------------------------------------
// Light, drawn
// ---------------------------------------------------------------------------
const NOISE = `
float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;
// A beam: a sheet along it, turned to us, and as bright as there is dust in the way of it: most
// of it where it comes toward us.
const BEAM_VS = `
attribute float aSide;
uniform vec3 uC, uDir;
uniform float uLen, uWide, uPx;
varying vec2 vP;
varying vec3 vW;
varying float vTo, vThin;
void main() {
  vec3 dir = uDir * aSide, at = uC + dir * uLen * position.y, to = cameraPosition - at;
  float d = max(1.0, length(to)), wide = uWide * 0.55 + uLen * position.y * 0.105, least = d * uPx / projectionMatrix[1][1] * 3.0, w = max(wide, least);
  vThin = wide / w;
  vP = position.xy;
  vTo = dot(to / d, dir);
  vW = at + normalize(cross(dir, to)) * position.x * w;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}
`;
const BEAM_FS = `
precision highp float;
uniform float uTime, uK, uLen, uNear;
varying vec2 vP;
varying vec3 vW;
varying float vTo, vThin;
${NOISE}
void main() {
  float x = abs(vP.x), y = clamp(vP.y, 0.0, 1.0), across = sqrt(max(1e-4, 1.0 - vTo * vTo));
  // (dust, in two sizes, drifting through; and nothing of the edge of a sheet)
  vec3 q = vW * (9.0 / uLen);
  float dust = 0.35 + 0.95 * vn(q * 1.6 + vec3(0.0, uTime * 0.10, uTime * 0.05)) * (0.45 + 1.1 * vn(q * 5.0 - vec3(uTime * 0.16, 0.0, 0.0)));
  float body = exp(-x * x * 5.5) * smoothstep(1.0, 0.55, x), shaft = exp(-x * x * 60.0);
  float along = pow(1.0 - y, 1.9) / (0.22 + 2.4 * y) * smoothstep(0.0, 0.012, y);
  float toward = 0.42 + 1.9 * pow(0.5 + 0.5 * vTo, 5.0);
  float k = (body * dust * 0.50 + shaft * 0.42 * (1.0 - y)) * along * toward * min(1.0 / across, 2.4) * smoothstep(0.05, 0.34, across);
  vec3 c = mix(vec3(1.0, 0.42, 0.11), vec3(1.0, 0.80, 0.52), clamp(shaft * 0.8 * (1.0 - y) + exp(-y * 16.0), 0.0, 1.0));
  // (from right by it no more than can be looked into)
  k *= mix(1.0, 0.36, uNear);
  gl_FragColor = vec4(c * k / (1.0 + 0.35 * k * uNear) * uK * mix(0.45, 1.0, vThin), 1.0);
}
`;
// And the lamp itself, from however far off: a small hard point with a warm air about it; as a
// beam comes over us it flares, along the lens more than up it.
const FLARE_VS = `
uniform vec3 uC;
uniform float uWide, uPx, uFlash;
varying vec2 vP;
void main() {
  vec4 v = viewMatrix * vec4(uC, 1.0);
  float d = max(1.0, -v.z), s = max(uWide * 5.0, d * uPx / projectionMatrix[1][1] * 58.0) * (1.0 + 1.1 * uFlash);
  v.xy += position.xy * s * vec2(1.7, 1.0);
  v.xyz *= 1.0 - min(0.4, uWide * 1.6 / d); // (before what it hangs in)
  vP = position.xy * vec2(1.7, 1.0);
  gl_Position = projectionMatrix * v;
}
`;
const FLARE_FS = `
precision highp float;
uniform float uK, uFlash, uTime, uNear;
varying vec2 vP;
void main() {
  float r = length(vP), a = atan(vP.y, vP.x);
  float core = exp(-r * r * 900.0) * 7.0, air = exp(-r * 7.5) * 0.30 + exp(-r * r * 34.0) * 0.45;
  float rays = pow(abs(cos(a * 3.0 + 0.5)), 60.0) * exp(-r * 6.0) * 0.55;
  float streak = exp(-abs(vP.y) * 95.0) * exp(-abs(vP.x) * 2.6);
  vec3 c = vec3(1.0, 0.88, 0.68) * core * (0.60 + 0.80 * uFlash) + vec3(1.0, 0.50, 0.16) * air * (0.62 + 1.40 * uFlash);
  c += vec3(1.0, 0.66, 0.32) * (rays * (0.20 + 1.5 * uFlash) + streak * (0.22 + 1.9 * uFlash));
  // (from near by there is the lamp to be seen)
  gl_FragColor = vec4(c * uK * mix(1.0, 0.30, uNear) * smoothstep(1.0, 0.55, r) , 1.0);
}
`;
// The current: along a bend from by the guide to where the story goes on. Three threads of it,
// wound about each other, wide where it has them about it and closing on the way there, and what
// they carry along.
const WAY = `
uniform vec3 uA, uB, uD, uE, uSide, uUp;
uniform float uTime;
vec3 way(float s) { float q = 1.0 - s; return uA * q * q * q + uB * 3.0 * q * q * s + uD * 3.0 * q * s * s + uE * s * s * s; }
vec3 wind(float s, float turn, float r) {
  float a = turn + s * 7.0 - uTime * 0.55, wide = r * mix(2.5, 10.0, smoothstep(0.0, 0.45, s)) * mix(1.0, 0.22, smoothstep(0.45, 1.0, s));
  return way(s) + (uSide * cos(a) + uUp * sin(a) * 0.72) * wide;
}
`;
const THREAD_VS = `
attribute vec3 aT; // along it, which side, which of them
uniform float uAspect, uPxH;
varying vec2 vP;
varying float vI, vDim;
${WAY}
void main() {
  float s = aT.x * aT.x, turn = aT.z * 2.0944;
  vec4 a = projectionMatrix * viewMatrix * vec4(wind(s, turn, 1.0), 1.0), b = projectionMatrix * viewMatrix * vec4(wind(s + 0.004 + 0.012 * s, turn, 1.0), 1.0);
  vP = vec2(aT.x, aT.y);
  vI = aT.z;
  vDim = smoothstep(3.0, 14.0, a.w);
  if (a.w < 0.6 || b.w < 0.6) { vDim = 0.0; gl_Position = vec4(a.xy, 0.0, max(a.w, 0.01)); return; }
  vec2 d = (b.xy / b.w - a.xy / a.w) * vec2(uAspect, 1.0);
  float l = length(d);
  d = l > 1e-6 ? d / l : vec2(0.0, 1.0);
  float w = max(0.11 * projectionMatrix[1][1] / a.w, uPxH * 2.6);
  a.xy += vec2(-d.y / uAspect, d.x) * aT.y * w * a.w;
  gl_Position = a;
}
`;
const THREAD_FS = `
precision highp float;
uniform float uFlow, uTime;
varying vec2 vP;
varying float vI, vDim;
void main() {
  float x = abs(vP.y), s = vP.x, run = fract(s * 1.6 - uTime * 0.52 + vI * 0.37), beat = exp(-run * 7.0) + 0.6 * exp(-(1.0 - run) * 40.0);
  float line = exp(-x * x * 26.0) + 0.16 * exp(-x * 3.0);
  float ends = smoothstep(0.02, 0.20, s) * smoothstep(1.0, 0.62, s);
  vec3 c = mix(vec3(1.0, 0.44, 0.12), vec3(1.0, 0.80, 0.50), clamp(beat * exp(-x * x * 40.0), 0.0, 1.0));
  gl_FragColor = vec4(c * line * (0.13 + 0.95 * beat) * ends * vDim * uFlow * smoothstep(1.0, 0.7, x), 1.0);
}
`;
const MOTE_VS = `
attribute vec4 aM; // where along it, which way out, how far out, its dice
varying float vK;
${STREAK}
${WAY}
void main() {
  float u = fract(aM.x + uTime * (0.20 + 0.10 * aM.w)), s = u * u, turn = aM.y + 0.6 * sin(uTime * 0.7 + aM.w * 40.0);
  vec3 p = wind(s, turn, aM.z), q = wind(s + 0.0022 + 0.012 * u, turn, aM.z);
  float d = -(viewMatrix * vec4(p, 1.0)).z;
  vK = smoothstep(0.03, 0.22, u) * smoothstep(1.0, 0.70, u) * smoothstep(4.0, 16.0, d) * (0.35 + 0.65 * aM.w);
  if (vK < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  streak(p, q, mix(0.030, 0.085, aM.w * aM.w));
}
`;
const MOTE_FS = `
precision highp float;
uniform float uFlow;
varying vec2 vU;
varying float vK;
void main() {
  float x2 = vU.x * vU.x, y = vU.y * 0.5 + 0.5;
  vec3 c = vec3(1.0, 0.86, 0.62) * exp(-x2 * 9.0) * smoothstep(0.35, 0.95, y) * 1.5 + vec3(1.0, 0.46, 0.13) * exp(-x2 * 3.0) * y * 0.55;
  gl_FragColor = vec4(c * vK * uFlow * smoothstep(1.0, 0.85, abs(vU.y)) * smoothstep(1.0, 0.5, x2), 1.0);
}
`;

// ---------------------------------------------------------------------------
export function createLead({ scene, time, low, kit }) {
  const ADD = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide };
  const drawn = (geo, vs, fs, uniforms, order) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, ...ADD }));
    m.frustumCulled = m.visible = false;
    m.renderOrder = order;
    scene.add(m);
    return m;
  };
  // ---------- the light ----------
  const U = { uTime: time, uC: { value: new V3() }, uDir: { value: new V3(1, 0, 0) }, uLen: { value: 400 }, uWide: { value: 8 }, uPx: { value: 0.002 }, uK: { value: 0 }, uFlash: { value: 0 }, uNear: { value: 0 } };
  const sheet = new THREE.InstancedBufferGeometry(), P1 = new THREE.PlaneGeometry(2, 1, 6, low ? 14 : 28).translate(0, 0.5, 0);
  sheet.setAttribute('position', P1.attributes.position);
  sheet.setIndex(P1.index);
  sheet.setAttribute('aSide', new THREE.InstancedBufferAttribute(new Float32Array([1, -1]), 1));
  sheet.instanceCount = 2;
  const beams = drawn(sheet, BEAM_VS, BEAM_FS, U, 12), flare = drawn(new THREE.PlaneGeometry(2, 2), FLARE_VS, FLARE_FS, U, 14);
  const stand = new THREE.Group(), part = (geo) => { const mat = kit.hull(5), m = new THREE.Mesh(geo, mat); stand.add(m); return { m, U: mat.uniforms }; };
  const mast = part(mastGeometry(low)), lens = part(lensGeometry(low));
  stand.visible = false;
  scene.add(stand);

  // ---------- the current ----------
  const W = { uTime: time, uFlow: { value: 0 }, uAspect: { value: 1 }, uPxH: { value: 0.002 }, uA: { value: new V3() }, uB: { value: new V3() }, uD: { value: new V3() }, uE: { value: new V3() }, uSide: { value: new V3(1, 0, 0) }, uUp: { value: new V3(0, 1, 0) } };
  const n = low ? 56 : 110, T = new Float32Array(3 * (n + 1) * 2 * 3), I = [];
  for (let f = 0, at = 0; f < 3; f++) for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { T.set([i / n, s, f], at * 3); if (i < n && s < 0) I.push(at, at + 1, at + 2, at + 1, at + 3, at + 2); at++; }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(T.length), 3));
  tg.setAttribute('aT', new THREE.BufferAttribute(T, 3));
  tg.setIndex(I);
  const threads = drawn(tg, THREAD_VS, THREAD_FS, W, 13);
  const N = low ? 90 : 220, mg = new THREE.InstancedBufferGeometry(), A = new Float32Array(N * 4);
  mg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  mg.setIndex([0, 1, 2, 1, 3, 2]);
  for (let i = 0; i < N; i++) A.set([(i + Math.random()) / N, Math.random() * TAU, 0.45 + 1.0 * Math.random(), Math.random()], i * 4);
  mg.setAttribute('aM', new THREE.InstancedBufferAttribute(A, 4));
  mg.instanceCount = N;
  const motes = drawn(mg, MOTE_VS, MOTE_FS, W, 13);

  const a = new V3(), b = new V3(), c = new V3(), X = new V3(), Y = new V3(), M = new THREE.Matrix4(), Z = new V3(0, 0, 1);
  // ahead, to: which way the guide goes and which way that is, as the current has it (it swings
  // after them); fresh: how new that place is as the next one
  const way = { ahead: new V3(0, 0, -1), to: new V3(0, 0, -1), k: 0, fresh: 0 };
  let at = null, k = 0, there = 0, turn = 0, look = 0, was = null;
  // S: { goal: { c, r, up } or none, k: how much of it there is to be, by: it is flown by hand,
  // ship, F: which way that looks, h, aspect, eye }
  function step(dt, S) {
    const to = S.goal;
    // (it goes out over the one, and only then comes on over the other)
    if (at !== to && k < 0.01 && there < 0.03) { at = to; k = there = 0; }
    if (to !== was) { was = to; way.fresh = 1; }
    k += ((at && at === to ? S.k : 0) - k) * damp(at === to ? 1.8 : 6, dt);
    const on = !!at && k > 0.006;
    beams.visible = flare.visible = on;
    // (what it hangs in is there as long as it is the next one, however near one is)
    there += ((at && at === to ? 1 : 0) - there) * damp(at === to ? 1.4 : 5, dt);
    if (at && (on || there > 0.01)) shine(dt, S); else stand.visible = false;
    flow(dt, S);
  }
  function shine(dt, S) {
    const r = at.r, size = clamp(r * 0.17, 7, 24);
    U.uC.value.copy(at.c).addScaledVector(at.up, r * 1.14 + size * 2.6);
    const eye = a.subVectors(S.eye, U.uC.value), d = eye.length();
    eye.divideScalar(d);
    turn = (turn + dt * 1.05) % TAU;
    X.crossVectors(Math.abs(at.up.y) < 0.95 ? c.set(0, 1, 0) : c.set(1, 0, 0), at.up).normalize();
    Y.crossVectors(at.up, X);
    U.uDir.value.copy(X).multiplyScalar(Math.cos(turn)).addScaledVector(Y, Math.sin(turn)).addScaledVector(at.up, 0.10).normalize();
    // (as either of them comes over us)
    const over = Math.abs(b.copy(U.uDir.value).addScaledVector(at.up, -U.uDir.value.dot(at.up)).normalize().dot(c.copy(eye).addScaledVector(at.up, -eye.dot(at.up)).normalize()));
    U.uFlash.value = Math.pow(over, 34);
    U.uLen.value = clamp(r * 6.5, 420, 820) * (S.by ? 1 : 0.7);
    U.uWide.value = size * 0.42;
    U.uPx.value = 2 / S.h;
    U.uK.value = smooth(k);
    U.uNear.value = 1 - ramp(d, size * 9, size * 34);
    stand.visible = d < size * 260;
    stand.position.copy(U.uC.value);
    stand.quaternion.setFromUnitVectors(Z, at.up);
    stand.scale.setScalar(size);
    // (the ways out of its screens are where the beams are)
    b.copy(U.uDir.value).applyQuaternion(stand.quaternion.clone().invert());
    lens.m.rotation.z = Math.atan2(b.y, b.x);
    for (const o of [mast, lens]) { o.U.uGhost.value = 1 - clamp01(there * 1.04); o.U.uLit.value = 0.9; o.U.uHot.value = o === lens ? 0.5 + 1.6 * U.uFlash.value : 0.1; }
  }
  function flow(dt, S) {
    const go = S.by && at && at === S.goal && S.ship ? S.k : 0;
    way.fresh *= 1 - damp(0.16, dt);
    look += (0 - look) * damp(3, dt);
    let want = 0;
    if (go > 0) {
      a.subVectors(at.c, S.ship.p);
      const d = a.length(), L = Math.min(900, Math.max(60, d - at.r * 1.2)), first = way.k < 0.01;
      a.divideScalar(d);
      if (first) { way.ahead.copy(S.F); way.to.copy(a); }
      way.ahead.lerp(S.F, damp(7, dt)).normalize();
      if (way.to.dot(a) < -0.98) way.to.addScaledVector(S.R, 0.2);
      way.to.lerp(a, damp(4.5, dt)).normalize();
      const dot = clamp(way.to.dot(way.ahead), -1, 1), away = (1 - dot) / 2, off = Math.acos(clamp(a.dot(S.F), -1, 1));
      look = 1 - ramp(off, 0.16, 0.62);
      // (looking straight at it there is the light itself; a new one is told more plainly)
      want = go * mix(1, 0.26, look) * (0.55 + 0.45 * way.fresh);
      // which side it bends to
      b.copy(way.to).addScaledVector(way.ahead, -dot);
      if (b.lengthSq() < 1e-4) b.copy(S.U).negate();
      b.normalize();
      W.uA.value.copy(S.ship.p).addScaledVector(way.ahead, 1.0).addScaledVector(S.U, -0.5);
      W.uB.value.copy(W.uA.value).addScaledVector(way.ahead, 34 + 26 * (1 - away)).addScaledVector(b, 46 * away);
      W.uD.value.copy(S.ship.p).addScaledVector(way.to, L * 0.36).addScaledVector(b, 90 * away * away);
      W.uE.value.copy(S.ship.p).addScaledVector(way.to, L);
      W.uSide.value.copy(S.R);
      W.uUp.value.copy(S.U);
    }
    way.k += (want - way.k) * damp(want > way.k ? 2.2 : 4, dt);
    threads.visible = motes.visible = way.k > 0.01;
    W.uFlow.value = way.k;
    W.uAspect.value = S.aspect;
    W.uPxH.value = 1 / S.h;
  }
  return { step, get k() { return k; }, get at() { return at; }, get look() { return look; }, dbg: { U, W, way, stand } };
}
