// The end of the map: a place nobody governs. Ribs of a broken station stand round it, a net of
// light between them; in the middle hangs what it was run from, shut in its plates; and about
// that are those who got out of hand (flight-rivals.js), who hunt whoever comes in. Here is the
// place, what they do, their fire, and who is alive: what the guide does there is flight.js's,
// what is told of it on the screen flight-duel.js's.
import * as THREE from 'three';
import { STREAK } from './flight-shots.js';
import { ARENA } from './flight-map.js';
import { KINDS, makeRivals, thin, slab, blade, place3 } from './flight-rivals.js';
import { makeZero, hang, carry, HEART, MOUTH, FIRE } from './flight-zero.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const UP = new V3(0, 1, 0);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = (x) => clamp(x, 0, 1);
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const mix = (a, b, k) => a + (b - a) * k;
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const R = Math.random;
const RED = [1.0, 0.05, 0.09], TEAL = [0.10, 0.90, 0.74];

// Who comes, and when: one lot after another, and at the end the one all of them answer to.
export const WAVES = (low) => (low ? [['scout', 'scout'], ['scout', 'hunter', 'scout'], ['hunter', 'guard', 'scout'], ['boss']] : [['scout', 'scout', 'scout'], ['hunter', 'scout', 'hunter', 'scout'], ['guard', 'scout', 'hunter', 'scout', 'scout'], ['guard', 'hunter', 'hunter', 'hunter', 'guard'], ['boss']]);
const LIFE = 100;
const PACK = ['hunter', 'scout', 'hunter', 'guard']; // (who comes for him, if he has nothing with him)

// ---------------------------------------------------------------------------
// Light, drawn: their jets, their shots, the line they aim along, the beam; and a glow
// ---------------------------------------------------------------------------
export const GLOW_VS = `
attribute vec4 aA; // its tail; what it is (0 a jet, 1 a shot, 2 a line, 3 the beam, 4 a glow)
attribute vec4 aB; // its head; how wide
attribute vec4 aC; // its colour; how bright
varying vec4 vC;
varying float vKind;
${STREAK}
void main() {
  vC = aC;
  vKind = aA.w;
  if (aC.w <= 0.003) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  streak(aA.xyz, aB.xyz, aB.w);
}
`;
export const GLOW_FS = `
uniform float uTime;
varying vec2 vU;
varying vec4 vC;
varying float vKind;
void main() {
  float x = vU.x * vU.x, u = clamp(vU.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 c, hot = mix(vC.rgb, vec3(1.0, 0.90, 0.86), 0.78);
  if (vKind < 0.5) { // a jet: hot where it comes out, gone at the end of it
    float q = 1.0 - u, w = mix(0.30, 1.0, q), y = x / (w * w);
    c = hot * exp(-y * 14.0) * q * q * 5.0 + vC.rgb * exp(-y * 4.0) * q * 1.9;
    c *= smoothstep(1.0, 0.6, x) * smoothstep(0.0, 0.05, u);
  } else if (vKind < 1.5) { // a shot: a head like a coal, and what it leaves
    float tail = pow(u, 2.2), head = exp(-pow((u - 0.84) * 9.0, 2.0));
    c = hot * (exp(-x * 20.0) * tail * 7.0 + exp(-x * 7.0) * head * 9.0) + vC.rgb * exp(-x * 3.6) * (tail * 1.8 + head * 3.4);
    c *= smoothstep(1.0, 0.7, x) * smoothstep(1.0, 0.92, u);
  } else if (vKind < 2.5) { // the line it aims along
    float run = 0.55 + 0.45 * step(0.5, fract(u * 26.0 - uTime * 3.0));
    c = vC.rgb * exp(-x * 5.0) * run * 1.7 * smoothstep(0.0, 0.03, u) * smoothstep(1.0, 0.85, u);
  } else if (vKind < 3.5) { // the beam
    float n = 0.75 + 0.25 * sin(u * 90.0 - uTime * 70.0) * sin(u * 37.0 + uTime * 43.0);
    c = hot * exp(-x * 16.0 / n) * 12.0 + vC.rgb * exp(-x * 3.4) * 4.2 * n;
    c *= smoothstep(1.0, 0.7, x) * smoothstep(0.0, 0.01, u);
  } else {
    float r = length(vU);
    c = hot * exp(-r * r * 60.0) * 7.0 + vC.rgb * (exp(-r * r * 9.0) * 1.5 + exp(-abs(vU.y) * 60.0) * exp(-abs(vU.x) * 3.4) * 1.4);
    c *= smoothstep(1.0, 0.6, r);
  }
  gl_FragColor = vec4(c * vC.w, 1.0);
}
`;
// The net round it: seen by its edge from afar, and by its struts where one is close to it, or
// something has just gone through.
const NET_VS = `
attribute vec3 aB;
varying vec3 vB, vO, vW;
void main() { vB = aB; vO = normalize(position); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const NET_FS = `
uniform float uTime, uK, uCalm, uWarn;
uniform vec3 uHim;
uniform vec4 uHits[4]; // which way, and how long ago
varying vec3 vB, vO, vW;
void main() {
  vec3 V = normalize(cameraPosition - vW);
  float nv = min(abs(dot(vO, V)), 1.0), rim = pow(1.0 - nv, 3.0), e0 = min(vB.x, min(vB.y, vB.z)), px = fwidth(e0), e = max(e0, 0.0); // (at its rim a pixel's middle may lie outside the triangle)
  float line = 1.0 - smoothstep(0.012, 0.012 + px * 1.6, e), soft1 = exp(-e * 26.0), d = distance(vW, uHim), near = exp(-d * d / 26000.0), wave = 0.0;
  for (int i = 0; i < 4; i++) {
    float t = uTime - uHits[i].w;
    if (t < 0.0 || t > 2.2) continue;
    float a = acos(clamp(dot(vO, uHits[i].xyz), -1.0, 1.0)), w = (a - t * 0.42) * 26.0;
    wave += (exp(-w * w) * 1.5 + exp(-a * a * 60.0) * exp(-t * 4.0) * 2.0) * (1.0 - t / 2.2);
  }
  float beat = 0.75 + 0.25 * sin(uTime * 1.3 + vO.y * 9.0);
  float k = rim * 0.085 * beat + line * (0.016 + 0.05 * rim + 0.42 * near + 1.1 * wave) + soft1 * (0.10 * near + 0.35 * wave) + near * uWarn * 0.030;
  vec3 c = mix(vec3(1.0, 0.05, 0.09), vec3(0.08, 0.72, 0.60), uCalm);
  gl_FragColor = vec4(c * k * uK * 1.5, 1.0);
}
`;
// What is shut in there, seen through the gaps: dark, and veined with light.
const HEART_VS = 'varying vec3 vO, vW, vN; void main() { vO = normalize(position); vN = normalize(mat3(modelMatrix) * position); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const HEART_FS = `
uniform float uTime, uCalm, uOpen, uK;
varying vec3 vO, vW, vN;
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float puff(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
void main() {
  vec3 p = vO * 3.2, q = vec3(puff(p + uTime * 0.13), puff(p + 7.0 - uTime * 0.11), puff(p + 13.0));
  float a = abs(puff(p * 1.6 + q * 2.2) - 0.5), b = abs(puff(p * 4.1 + q * 3.0 + 3.0) - 0.5), beat = 0.7 + 0.3 * sin(uTime * 2.1);
  float vein = exp(-a * 34.0) * 1.0 + exp(-b * 30.0) * 0.45, rim = pow(1.0 - max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0), 2.0);
  vec3 c = mix(vec3(1.0, 0.05, 0.09), vec3(0.08, 0.85, 0.70), uCalm);
  vec3 o = c * (0.10 + vein * 2.4 * beat + rim * 0.9) + vec3(1.0, 0.7, 0.62) * pow(vein, 4.0) * (1.4 + 3.0 * uOpen);
  // (come up to, there is more in it: finer veins under the large ones, and a crust, cracked)
  float near = smoothstep(540.0, 160.0, distance(cameraPosition, vW));
  if (near > 0.0) {
    vec3 r = p * 9.0 + q * 5.0;
    float n = puff(r), m = puff(r * 2.7 + 4.0), k = exp(-abs(n - 0.5) * 26.0), crust = smoothstep(0.35, 0.75, n * 0.65 + m * 0.35);
    o = mix(o, o * (0.42 + 0.75 * m) + c * k * 0.9 * beat - o * crust * 0.55 + vec3(1.0, 0.7, 0.62) * exp(-abs(m - 0.5) * 60.0) * k * 0.5, near);
  }
  gl_FragColor = vec4(max(o, 0.0) * uK, 1.0);
}
`;

// ---------------------------------------------------------------------------
// T: { scene, time, low, kit, shots }
export function createArena({ scene, time, low, kit, shots }) {
  const C = ARENA.c, RAD = ARENA.r, MADE = 1500, GROWN = RAD / MADE; // (MADE: what stands round it is made for one that large, and grown to this)
  const root = new THREE.Group();
  root.position.copy(C);
  root.visible = false;
  scene.add(root);
  const eye1 = new V3();
  const calm = { value: 0 }, show = { value: 0 }, him3 = { value: new V3(1e6, 0, 0) };
  const hulls = []; // the uniforms of all that stands there
  const hull = (k, defines) => { const m = kit.hull(k, {}, { RIVAL: 1, ...defines }); hulls.push(m.uniforms); return m; };
  const m1 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(), s1 = new V3(1, 1, 1);
  const a = new V3(), b = new V3(), c = new V3(), d = new V3(), u = new V3(), w = new V3();

  // ---------- the place ----------
  const walls = [], bones = []; // what is solid in there: { c, r }; and, by the net, { a, b, r }
  const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
  const stone = hull(0.14, { WORN: 1 }), shell = hull(0.17, { WORN: 1 }), wreckM = hull(0.32, { WORN: 1 });
  let plates = null, cage = [], heart = null;
  // Four docks that still answer, a way apart: flown through, what is in them mends the guide;
  // and it is a while before there is any more in that one.
  const POD = { r: 60, made: 47, gives: 34, rest: 50, take: 50 };
  const pods = [[0.62, 0.30, 0.40], [-0.55, -0.26, 0.52], [-0.46, 0.34, -0.50], [0.52, -0.32, -0.50]].map((n) => ({ c: new V3(...n).multiplyScalar(RAD).add(C), n: new V3(-n[2], 0, n[0]).normalize(), rest: 0, k: 1, m: null, cell: null, U: null }));
  const RIBS = 14, ARC = 0.76, MID = 66, Q = ARENA.core / MID; // (what is in the middle: made at 66, and as large as it is to be)
  function build() {
    // a rib: boxes along a bow, armour on the back of them, light along the inside
    const list = [], N = low ? 13 : 17, G1 = 1.7;
    for (let i = 0; i < N; i++) {
      const t = mix(-ARC, ARC, (i + 0.5) / N), h = ((2 * ARC) / N) * MADE, k = G1 * (1 - 0.62 * Math.pow(Math.abs(t) / ARC, 2));
      const M = place3(MADE * Math.cos(t), MADE * Math.sin(t), 0, 0, 0, t), put = (g, mat, dice, x, y, z, rx = 0, ry = 0, rz = 0) => list.push([g, mat, dice, M.clone().multiply(place3(x, y, z, rx, ry, rz))]);
      put(slab(26 * k, h * 0.94, 38 * k, 0.24, 0.10), 1, 6 + (i % 3) * 2, 0, 0, 0);
      put(slab(9 * k, h * 0.78, 50 * k, 0.30, 0.2), 14, i % 3 === 1 ? 13 : 5, 15 * k, 0, 0);
      put(slab(7 * k, h * 0.30, 54 * k, 0.30, 0.2), 14, 8, 17 * k, h * 0.10, 0);
      for (const z of [-1, 1]) {
        put(slab(2.6, h * 0.66, 4.2, 0.2), 15, 0, -13.4 * k, 0, 9 * k * z);
        put(new THREE.CylinderGeometry(2.4 * k, 2.4 * k, h, 10), 2, 6, -6 * k, 0, 21 * k * z);
        put(slab(12 * k, h * 0.24, 7 * k, 0.25), 1, 10, -4 * k, (rnd() - 0.5) * h * 0.5, 21 * k * z);
      }
      for (let j = 0; j < 6; j++) put(slab(4 + rnd() * 5, 5 + rnd() * 16, 4 + rnd() * 6, 0.2), rnd() < 0.5 ? 2 : 1, 3 + (rnd() * 9) | 0, -13 * k, (rnd() - 0.5) * h * 0.8, (rnd() - 0.5) * 9 * k);
    }
    for (const s of [-1, 1]) list.push([blade(330, 62, 22, 76 * s, 0.06), 14, 13, place3(MADE * Math.cos(ARC), MADE * Math.sin(ARC) * s, 0, 0, 0, s * (Math.PI / 2 + ARC) + (s < 0 ? 0 : 0))]);
    const ribs = new THREE.InstancedMesh(thin(list, 1.0), stone, RIBS);
    for (let i = 0; i < RIBS; i++) {
      // (none of them stands quite as it did)
      e1.set((rnd() - 0.5) * 0.09, -((i + 0.5) / RIBS) * TAU, (rnd() - 0.5) * 0.09, 'YXZ');
      ribs.setMatrixAt(i, m1.compose(a.set((rnd() - 0.5) * 34, (rnd() - 0.5) * 100, (rnd() - 0.5) * 34), q1.setFromEuler(e1), s1.setScalar(GROWN)));
      // (and what of it is solid: a bone every so often along it)
      const on1 = (t) => new V3(MADE * Math.cos(t), MADE * Math.sin(t), 0).applyMatrix4(m1).add(C);
      for (let j = 0; j < 7; j++) { const t0 = mix(-ARC - 0.12, ARC + 0.12, j / 7), t1 = mix(-ARC - 0.12, ARC + 0.12, (j + 1) / 7); bones.push({ a: on1(t0), b: on1(t1), r: GROWN * mix(36, 13, Math.pow(Math.abs((t0 + t1) / 2) / ARC, 2)), wall: true }); }
    }
    // what is left of the ring that held them
    const beam = [], L = (TAU * MADE) / (RIBS * 2);
    beam.push([slab(25, 29, L * 0.88, 0.28, 0.12), 1, 8, null], [slab(32, 10, L * 0.70, 0.3, 0.2), 14, 6, place3(3, 15, 0)], [slab(32, 10, L * 0.50, 0.3, 0.2), 14, 13, place3(3, -15, 10)], [slab(2.4, 3.6, L * 0.8, 0.2), 15, 0, place3(-13.4, 0, 0)]);
    for (let i = 0; i < 15; i++) beam.push([slab(8.5, 36, 5, 0.2), 2, 5, place3(-1.7, 0, (i / 14 - 0.5) * L * 0.8)]);
    const at1 = [];
    for (let i = 0; i < RIBS * 2; i++) if (rnd() < 0.72) at1.push(i);
    const ring = new THREE.InstancedMesh(thin(beam, 0.5), stone, at1.length);
    at1.forEach((i, j) => {
      const t = (i / (RIBS * 2)) * TAU + (rnd() - 0.5) * 0.05, loose = rnd() < 0.4 ? 1 : 0.12;
      e1.set((rnd() - 0.5) * 0.5 * loose, -t, (rnd() - 0.5) * 0.9 * loose, 'YXZ');
      ring.setMatrixAt(j, m1.compose(a.set(Math.cos(t) * (RAD + rnd() * 96 * loose), (rnd() - 0.5) * 270 * loose, Math.sin(t) * (RAD + rnd() * 96 * loose)), q1.setFromEuler(e1), s1));
    });
    s1.setScalar(1);
    // the middle: a heart shut in plates, and two hoops that still turn about it
    const hex = [], hr = MID * 0.315, H = (r, h) => new THREE.CylinderGeometry(r * 0.94, r, h, 6).toNonIndexed();
    const face = (g) => { g.computeVertexNormals(); return g; };
    hex.push([face(H(hr, 6)), 14, 6, null], [face(H(hr * 0.74, 3)), 14, 13, place3(0, 4, 0)], [face(H(hr * 0.34, 4)), 2, 6, place3(0, 5.4, 0)], [face(H(hr * 0.20, 2)), 15, 0, place3(0, 7.0, 0)]);
    for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU; hex.push([slab(hr * 0.5, 2.4, 1.6, 0.2), 2, 4, place3(Math.cos(t) * hr * 0.62, 4.6, Math.sin(t) * hr * 0.62, 0, -t)]); }
    plates = new THREE.InstancedMesh(thin(hex, 0.16), shell, 46);
    plates.userData.n = Array.from({ length: 46 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 46, r = Math.sqrt(1 - y * y), t = i * 2.399963; return new V3(Math.cos(t) * r, y, Math.sin(t) * r); });
    for (const [r, wide] of [[92, 9], [106, 6]]) {
      const l = [[new THREE.TorusGeometry(r, wide * 0.42, 8, 110), 1, 9, null]];
      for (let i = 0; i < 16; i++) { const t = (i / 16) * TAU; l.push([slab(wide * 1.5, r * 0.25, wide * 1.6, 0.3), 14, i % 4 ? 6 : 13, place3(Math.cos(t) * r, Math.sin(t) * r, 0, 0, 0, t)], [slab(1.0, r * 0.18, 1.6, 0.2), 15, 0, place3(Math.cos(t) * (r - wide * 0.78), Math.sin(t) * (r - wide * 0.78), 0, 0, 0, t)]); }
      const m = new THREE.Mesh(thin(l, 0.4), shell);
      m.userData = { R: r, r: wide * 0.78, wall: true, c: C };
      cage.push(m);
      root.add(m);
    }
    heart = new THREE.Mesh(new THREE.SphereGeometry(MID * 0.80, 48, 32), new THREE.ShaderMaterial({ vertexShader: HEART_VS, fragmentShader: `precision highp float;\n${HEART_FS}`, uniforms: { uTime: time, uCalm: calm, uOpen: { value: 0 }, uK: { value: 1 } } }));
    plates.scale.setScalar(Q);
    heart.scale.setScalar(Q);
    walls.push({ c: C.clone(), r: ARENA.core + 14, core: true, wall: true });
    for (let i = 0; i < 46; i++) { const W = { c: C.clone(), r: 0.24 * ARENA.core, plate: true, wall: true }; plates.userData.W = plates.userData.W || []; plates.userData.W.push(W); walls.push(W); }
    // and what there is to go behind: pieces of what it was
    const wr = [[new THREE.CylinderGeometry(13, 14, 58, 14), 1, 7, null], [new THREE.CylinderGeometry(15.5, 15.5, 16, 14), 14, 6, place3(0, 14, 0)], [new THREE.CylinderGeometry(15.8, 15.0, 9, 14), 14, 13, place3(0, -12, 0)], [new THREE.CylinderGeometry(9, 12, 14, 14), 2, 6, place3(0, 35, 0)]];
    for (let i = 0; i < 9; i++) { const t = (i / 9) * TAU; wr.push([slab(1.4, 44, 2.2, 0.2), i % 3 ? 2 : 15, 4, place3(Math.cos(t) * 14.6, 0, Math.sin(t) * 14.6, 0, -t)]); }
    for (let i = 0; i < 12; i++) { const t = rnd() * TAU, l = 14 + rnd() * 26; wr.push([new THREE.CylinderGeometry(0.7, 0.9, l, 6), 2, 5, place3(Math.cos(t) * 8, -28 - l * 0.4, Math.sin(t) * 8, (rnd() - 0.5) * 0.7, 0, (rnd() - 0.5) * 0.7)]); }
    wr.push([slab(52, 24, 2.4, 0.2, 0.2), 14, 8, place3(34, 8, 0, 0.2, 0.3, 0.12)], [slab(46, 1.2, 3.2, 0.2), 15, 0, place3(34, 8, 0, 0.2, 0.3, 0.12)], [slab(30, 20, 2.4, 0.3, 0.2), 14, 5, place3(-26, -10, 4, -0.3, -0.4, -0.3)]);
    // (all over it, large and small, and never two in one place)
    const NW = low ? 30 : 56, BIG = low ? 7 : 13, wrecks = new THREE.InstancedMesh(thin(wr, 0.3), wreckM, NW), taken = pods.map((o) => ({ p: o.c.clone().sub(C), r: 190 }));
    for (let i = 0; i < NW; i++) {
      const big = i < BIG ? 2.9 + 1.7 * rnd() : 1.1 + 1.1 * rnd();
      for (let j = 0; j < 40; j++) {
        const y = 2 * rnd() - 1, t = rnd() * TAU, far = RAD * mix(0.21, 0.86, Math.cbrt(rnd())), q = Math.sqrt(1 - y * y * 0.6);
        c.set(Math.cos(t) * q * far, y * 0.75 * far, Math.sin(t) * q * far);
        if (!taken.some((o) => o.p.distanceTo(c) < o.r + 75 * big)) break;
      }
      taken.push({ p: c.clone(), r: 75 * big });
      e1.set((rnd() - 0.5) * 1.6, rnd() * TAU, (rnd() - 0.5) * 1.6);
      a.copy(c);
      wrecks.setMatrixAt(i, m1.compose(a, q1.setFromEuler(e1), s1.setScalar(big)));
      for (const k of [-24, 2, 28]) walls.push({ c: b.set(0, k * big, 0).applyQuaternion(q1).add(a).add(C).clone(), r: 16.5 * big, wall: true });
    }
    s1.setScalar(1);
    for (const m of [ribs, ring, plates, wrecks]) m.frustumCulled = false;
    root.add(ribs, ring, plates, heart, wrecks);
    setPlates();
  }
  let open = 0, openTo = 0; // how far the plates have come apart
  function setPlates() {
    plates.userData.n.forEach((n, i) => {
      const k = smooth(open * 1.5 - 0.5 * ((i * 0.37) % 1)), r = MID * (1 + 0.95 * k);
      q1.setFromUnitVectors(UP, n);
      q2.setFromAxisAngle(a.set(Math.sin(i * 1.7), Math.cos(i * 2.3), Math.sin(i * 0.9)).normalize(), k * (0.5 + 0.8 * ((i * 0.61) % 1)));
      plates.setMatrixAt(i, m1.compose(b.copy(n).multiplyScalar(r), q2.multiply(q1), s1));
      plates.userData.W[i].c.copy(b).multiplyScalar(Q).add(C);
    });
    plates.instanceMatrix.needsUpdate = true;
  }
  const hits = Array.from({ length: 4 }, () => new THREE.Vector4(0, 1, 0, -99));
  let hitAt = 0;
  const net = (() => {
    const g = new THREE.IcosahedronGeometry(RAD, low ? 20 : 34), n = g.attributes.position.count, B = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) B[i * 3 + (i % 3)] = 1;
    g.setAttribute('aB', new THREE.BufferAttribute(B, 3));
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: NET_VS, fragmentShader: `precision highp float;\n${NET_FS}`, uniforms: { uTime: time, uK: show, uCalm: calm, uWarn: { value: 0 }, uHim: him3, uHits: { value: hits } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.renderOrder = 9;
    m.frustumCulled = false;
    root.add(m);
    return m;
  })();
  const rippleNet = (p) => { a.subVectors(p, C).normalize(); hits[hitAt = (hitAt + 1) % 4].set(a.x, a.y, a.z, time.value); };
  build();

  // ---------- light ----------
  const NL = low ? 170 : 420, U = { uTime: time, uAspect: { value: 1 }, uPxH: { value: 0.002 } };
  const glow = (() => {
    const g = new THREE.InstancedBufferGeometry(), A = {};
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    for (const n of ['aA', 'aB', 'aC']) { A[n] = new THREE.InstancedBufferAttribute(new Float32Array(NL * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, A[n]); }
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: GLOW_VS, fragmentShader: `precision highp float;\n${GLOW_FS}`, uniforms: U, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    m.renderOrder = 17;
    scene.add(m);
    let n = 0;
    return {
      m,
      start() { n = 0; },
      put(kind, p, q, wide, k, col = RED) {
        if (kind === 4) k *= ramp(p.distanceTo(eye1), wide * 0.6 + 2, wide * 2.2 + 5); // (none of it over all of the picture, as it goes by)
        if (n >= NL || k <= 0.003) return;
        A.aA.setXYZW(n, p.x, p.y, p.z, kind);
        A.aB.setXYZW(n, q.x, q.y, q.z, wide);
        A.aC.setXYZW(n, mix(col[0], TEAL[0], calm.value), mix(col[1], TEAL[1], calm.value), mix(col[2], TEAL[2], calm.value), k);
        n++;
      },
      done() { g.instanceCount = Math.max(n, 1); if (!n) A.aC.setW(0, 0); m.visible = n > 0; for (const k in A) A[k].needsUpdate = true; },
    };
  })();

  // ---------- life, let go of by those that fall: the guide's to take ----------
  const cellM = kit.hull(3.2, {}, {}), cells = [];
  {
    const g = thin([[new THREE.CapsuleGeometry(0.42, 0.7, 6, 16), 5, 0, null], [new THREE.CylinderGeometry(0.60, 0.60, 0.22, 18), 2, 7, place3(0, 0.52, 0)], [new THREE.CylinderGeometry(0.60, 0.60, 0.22, 18), 2, 7, place3(0, -0.52, 0)], [new THREE.CylinderGeometry(0.50, 0.50, 0.16, 18), 0, 10, place3(0, 0.74, 0)], [new THREE.CylinderGeometry(0.50, 0.50, 0.16, 18), 0, 10, place3(0, -0.74, 0)],
      ...[0, 1, 2].map((i) => [slab(0.12, 1.2, 0.10, 0.2), 2, 6, place3(Math.cos((i / 3) * TAU) * 0.54, 0, Math.sin((i / 3) * TAU) * 0.54, 0, -(i / 3) * TAU)])], 0.02);
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(g, cellM); m.visible = false; m.frustumCulled = false; scene.add(m); cells.push({ m, on: false, t: 0, p: new V3(), v: new V3() }); }
  }
  function drop(p, v, n) {
    for (const L of cells) {
      if (n <= 0) return;
      if (L.on) continue;
      n--;
      Object.assign(L, { on: true, t: 0 });
      L.p.copy(p);
      L.v.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(26).addScaledVector(v, 0.3);
    }
  }

  {
    const l = [[new THREE.TorusGeometry(POD.made, 3.4, 12, 84), 1, 7, null], [new THREE.TorusGeometry(POD.made - 3.6, 0.8, 8, 84), 5, 0, null]];
    const at = (r, t, z = 0, turn = 0) => place3(Math.cos(t) * r, Math.sin(t) * r, z, 0, 0, t + turn);
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * TAU, big = i % 3 === 0;
      l.push([slab(big ? 13 : 9, big ? 17 : 13, big ? 17 : 12, 0.24, 0.12), big ? 0 : 1, big ? 9 : 5, at(POD.made + (big ? 2 : 0.6), t)], [slab(1.2, big ? 9 : 6, 3.2, 0.2), 5, 0, at(POD.made - (big ? 5.2 : 4.4), t)]);
      for (const z of [-1, 1]) l.push([new THREE.CylinderGeometry(0.9, 0.9, 12.5, 10), 2, 6, at(POD.made + 1.2, t + TAU / 24, 4.4 * z)]);
      if (big) l.push([slab(15, 5, 6, 0.3, 0.2), 2, 7, at(POD.made + 14, t)], [slab(24, 13, 1.6, 0.3, 0.2), 0, 7, at(POD.made + 32, t)], [slab(20, 1.0, 2.2, 0.2), 5, 0, at(POD.made + 32, t)]);
    }
    const g = thin(l, 0.2), big = POD.r / POD.made;
    for (const o of pods) {
      const mat = kit.hull(0.3, {}, {});
      o.m = new THREE.Mesh(g, mat);
      o.U = mat.uniforms;
      o.m.position.copy(o.c).sub(C);
      o.m.quaternion.setFromUnitVectors(a.set(0, 0, 1), o.n);
      o.m.scale.setScalar(big);
      o.cell = new THREE.Mesh(cells[0].m.geometry, cellM);
      root.add(o.m, o.cell);
      for (let i = 0; i < 12; i++) walls.push({ c: b.set(Math.cos((i / 12) * TAU) * (POD.r + 4), Math.sin((i / 12) * TAU) * (POD.r + 4), 0).applyQuaternion(o.m.quaternion).add(o.c).clone(), r: 7.5, wall: true, pod: true });
    }
  }
  function stepPods(dt) {
    const live = G.on && G.state !== 'lost' && G.state !== 'won', hurt1 = G.life < G.max - 0.5;
    for (const o of pods) {
      if (live && o.rest > 0) o.rest = Math.max(0, o.rest - dt);
      const full = G.on && G.state !== 'won' ? (o.rest > 0 ? 0 : 1) : 1;
      o.k += (full - o.k) * damp(full ? 2.4 : 14, dt);
      o.U.uLit.value = k1 * (0.12 + 0.88 * o.k);
      o.U.uHot.value = 0.25 + 0.35 * Math.sin(time.value * 2.4) * o.k;
      o.cell.visible = o.k > 0.02;
      o.cell.position.copy(o.m.position);
      o.cell.rotation.set(0.4 + 0.2 * Math.sin(time.value * 0.7), time.value * 1.1, 0.35);
      o.cell.scale.setScalar(12 * o.k * (1 + 0.04 * Math.sin(time.value * 3.1)));
      glow.put(4, o.c, o.c, 38 * o.k, 0.42 * o.k, TEAL);
      if (!live || !hurt1 || o.rest > 0) continue;
      // (through it, however fast)
      a.subVectors(S.p, S.was);
      const l2 = a.lengthSq(), t = l2 > 0 ? clamp01(b.subVectors(o.c, S.was).dot(a) / l2) : 0;
      if (b.copy(S.was).addScaledVector(a, t).distanceTo(o.c) > POD.r - 4) continue;
      o.rest = POD.rest;
      gain(POD.gives);
      shots.shower(S.p, u.copy(S.F).negate(), low ? 14 : 34, 60, 0.10, S.v);
      say('mend', o);
    }
  }

  // ---------- those who are about ----------
  let stock = null, asked = false;
  const pool = { scout: [], hunter: [], guard: [], boss: [], relay: [] }, foes = [];
  // (what they are made of is only to be had once the guide is here; made while it is on its way)
  const later = () => new Promise((r) => setTimeout(r, 24));
  async function prepare(renderer, camera) {
    if (asked) return;
    const him = window.avatarGuide && window.avatarGuide.rival && window.avatarGuide.rival();
    if (!him) return;
    asked = true;
    await later();
    const got = await makeRivals(him, low, later);
    got.boss = await makeZero(got.raw.sorted, got.raw.eyes, got.raw.glass, low, later);
    got.relay = relayG();
    const need = low ? { scout: 3, hunter: 2, guard: 1, boss: 1, relay: 2 } : { scout: 3, hunter: 3, guard: 2, boss: 1, relay: 3 };
    for (const k in need) for (let i = 0; i < need[k]; i++) { pool[k].push(make(k, got[k])); await later(); }
    // (shown to the card before any of it is wanted)
    if (renderer) await renderer.compileAsync(scene, camera).catch(() => {});
    stock = got;
  }
  function make(kind, G) {
    const K = KINDS[kind], mat = kit.hull(6.5, {}, { RIVAL: 1 }), own = { foe: true, kind, K, U: mat.uniforms, p: new V3(), v: new V3(), q: new THREE.Quaternion(), f: new V3(0, 0, 1), up: new V3(0, 1, 0), acc: new V3(), r: K.r, k: 1, hp: K.hp, max: K.hp, gone: 1, busy: false, near: true, marks: Array.from({ length: 6 }, () => ({ m: null, l: new V3(), t: -99 })), mark: 0 };
    mat.uniforms.uMarkR.value = { scout: 0.95, hunter: 1.15, guard: 1.45, boss: 2.35, relay: 1.5 }[kind];
    if (kind === 'boss') { const Z = hang(G, mat, K.tall); Z.g.visible = false; scene.add(Z.g); return Object.assign(own, Z); }
    if (kind === 'relay') { const m = new THREE.Mesh(G, mat), g1 = new THREE.Group(); m.userData = { near: G, far: G, home: new V3(), v: new V3(), w: new V3() }; g1.add(m); g1.scale.setScalar(K.tall); g1.visible = false; scene.add(g1); return Object.assign(own, { g: g1, P: { torso: m } }); }
    const g = new THREE.Group(), P = {};
    for (const [n, geo, p] of [['torso', 'torso', null], ['head', 'head', G.neck], ['legL', 'legL', G.hip], ['legR', 'legR', a.set(-G.hip.x, G.hip.y, G.hip.z).clone()], ['armL', 'armL', G.sh], ['armR', 'armR', b.set(-G.sh.x, G.sh.y, G.sh.z).clone()]]) {
      const m = (P[n] = new THREE.Mesh(G.near[geo], mat));
      m.userData = { near: G.near[geo], far: G.far[geo], home: p ? p.clone() : new V3(), v: new V3(), w: new V3() };
      m.position.copy(m.userData.home);
      g.add(m);
    }
    g.scale.setScalar(K.tall);
    g.visible = false;
    scene.add(g);
    return Object.assign(own, { g, P });
  }
  function call(kind, p) {
    const f = pool[kind].find((o) => !o.busy);
    if (!f) return null;
    Object.assign(f, { busy: true, gone: 0, jv: new V3(), ja: new V3(), hp: f.K.hp * G.tough * (kind === 'boss' ? G.head : 1), max: f.K.hp * G.tough * (kind === 'boss' ? G.head : 1), mode: 'in', t: 0, cool: 0.8 + R() * 1.6, side: R() < 0.5 ? -1 : 1, high: (R() - 0.5) * 2, seed: R() * 99, load: 0, shots: 0, hurt: 0, seen: 0, out: 0, dodge: 1 + R() * 2, stun: 0, waved: -1, open: 0, arms: 0, thrust: 1, chase: R() < 0.5, look: 0, bare: 0, turn: 0, act: '', smoke: 0, lost: 0 });
    for (const M of f.marks) M.t = -99;
    if (f.wings) whole(f);
    f.p.copy(p);
    f.v.set(0, 0, 0);
    f.up.set(0, 1, 0);
    f.f.subVectors(S.p, p).normalize();
    for (const n in f.P) { const m = f.P[n]; m.position.copy(m.userData.home); m.quaternion.identity(); m.visible = true; }
    f.U.uGhost.value = 1;
    f.U.uFoe.value.set(calm.value, 0, 0, 0);
    f.g.visible = true;
    foes.push(f);
    shots.puff(2, p, w.set(0, 0, 0), f.K.tall * 0.4, f.K.tall * 2.4, 0.7);
    return f;
  }

  // ---------- their fire ----------
  const bolts = [], MOST = low ? 60 : 110;
  function fire(f, from, dir, pace, hard, wide = 0.62, how = {}) {
    if (bolts.length >= MOST) return;
    bolts.push({ p: from.clone(), v: dir.clone().multiplyScalar(pace), t: 0, life: 520 / pace + 0.6, hard, wide, by: f, long: clamp(pace * 0.045, 5, 15), near: 1e9, soft: 0, ...how });
  }
  // ---------- how a blow of theirs comes ----------
  // It is let go of at him as he goes: for T it comes on, in plain sight, wherever he turns; LET from
  // him it goes on to where he was going, and turns no more. So flying on is no way out of it, and
  // over to a side is: thrown there (leap) he shakes off all that is after him, at once. Later than
  // SHARP it is worth more. CUE: when he is told that it is time.
  // (LEARNT: both of those, once he has what the storm teaches: flight-career.js)
  const LET = 0.20, SHARP = 0.45, CUE = 0.62, LEARNT = [0.60, 0.80], turned = new V3(), sWas = new V3(), rel = new V3();
  function throwAt(f, from, T, hard, wide, off = null, how = {}) {
    rel.subVectors(S.p, from);
    const pace = rel.length() / T;
    fire(f, from, rel.normalize(), pace, hard, wide, { T, due: T, let: false, off, rel: new V3(), life: T + 1.1, long: clamp(pace * 0.075, 8, 26), ...how });
  }
  // (o: what comes: p, v, T, due, rel. ease: over 1, slow at first and then all at once. → still after him)
  function close1(o, dt, last = LET, ease = 1) {
    if (o.let || dt < 1e-7) { if (o.let) o.due -= dt; return false; }
    const left = (due) => 1 - Math.pow(1 - clamp01(due / o.T), ease), q = left(o.due - dt) / Math.max(1e-4, left(o.due));
    rel.subVectors(o.p, S.was);
    if (o.off) rel.sub(o.off);
    o.rel.copy(rel).multiplyScalar((q - 1) / dt);
    o.v.copy(S.v).add(o.rel);
    o.due -= dt;
    if (o.due > last) { v1.copy(S.p).addScaledVector(rel, q); if (o.off) v1.add(o.off); o.v.subVectors(v1, o.p).divideScalar(dt); return true; }
    o.let = true;
    o.v.addScaledVector(turned, last * 0.5);
    return false;
  }
  const v1 = new V3();
  // (over to a side: what was after him no longer is)
  function leapt() {
    let best = 1e9, from = null, by = null;
    const off = (o, p, f) => { if (o.let === undefined || o.due < -0.03) return; if (!o.let) { o.let = true; o.v.copy(S.v).add(o.rel); } if (o.lost) return; o.lost = true; if (o.due < best) { best = o.due; from = p; by = f; } };
    for (const B of bolts) off(B, B.p, B.by);
    for (const f of foes) if (!f.gone && f.blow) off(f.blow, f.p, f);
    if (G.boss && G.boss.flock) for (const W of G.boss.flock) if (W.out === 3) off(W, W.p, G.boss);
    if (blast.on && !blast.met && blast.hard) { const t = blastDue(); if (t < best) { best = t; from = blast.c; by = G.boss; } }
    if (from) evade(from, best < G.sharp, by);
  }
  // (by: whose that was. Just in time, his shield is there again the sooner for it)
  function evade(from, sharp, by = null) {
    if (G.clock - G.slid < 0.7) return;
    G.slid = G.clock;
    G.keen = sharp ? 2.4 : Math.max(G.keen, 1.0);
    if (sharp) { G.flow = Math.min(5, G.flow + 1); G.shield = Math.max(0, G.shield - 4); }
    if (sharp && G.life < G.max) gain(4); // (and it has some of its own back for that)
    say('evade', from, sharp, by && !by.gone ? by : null);
  }
  const blastDue = () => { a.subVectors(S.p, blast.c); const l = Math.max(1, a.length()); return (l - blast.R) / Math.max(70, SHELL - a.dot(S.v) / l); };
  // What is on its way to him, one for each that sent it, the soonest of what it sent.
  function watch() {
    const L = G.threats;
    L.length = 0;
    const add = (by, due, T, p) => { if (due < -0.02 || due > 1.35) return; const o = L.find((q) => q.by === by); if (!o) L.push({ by, due, T, p }); else if (due < o.due) { o.due = due; o.T = T; o.p = p; } };
    if (G.on && G.state !== 'lost' && G.state !== 'won') {
      for (const B of bolts) if (B.let !== undefined && !B.lost && (!B.off || B.off.lengthSq() < 9)) add(B.by, B.due, B.T, B.p);
      for (const f of foes) if (!f.gone && f.blow && !f.blow.lost) add(f, f.blow.due, f.blow.T, f.p);
      if (G.boss && G.boss.flock) for (const W of G.boss.flock) if (W.out === 3 && !W.met && !W.lost) add(W, W.due, W.T, W.p);
      if (blast.on && !blast.met && blast.hard) add(blast, blastDue(), 1.3, blast.c);
    }
    // (told once for each; what comes right on its heels is the same)
    for (const o of L) if (o.due < G.cue && o.due > 0.1 && !S.slip && G.clock - G.cued > 0.42) { G.cued = G.clock; say('now', o); break; }
  }
  const HEARTR = ARENA.core * 0.82, KEEP = ARENA.core * 2.92; // (the heart itself, once its plates are off it; and how far out all that turns about it goes)
  const ax = new V3(), nx = new V3(), lx = new V3(), qx = new THREE.Quaternion();
  // Out of all that is solid in there: p, so large. → what it was against, or nothing; n: which way
  // out that was.  (apart: kept off everything that turns about the middle)
  function solid(p, r, n, apart = false, hot = 0) {
    let W1 = null, deep = 0;
    const out = (c1, least, W) => {
      ax.subVectors(p, c1);
      const q = ax.length();
      if (q >= least) return;
      if (q < 1e-3) ax.set(0, 1, 0); else ax.divideScalar(q);
      p.addScaledVector(ax, least - q);
      if (least - q > deep) { deep = least - q; W1 = W; n.copy(ax); }
    };
    const l = p.distanceTo(C);
    if (apart) out(C, KEEP + r, walls[0]);
    for (const W of walls) if (!(W.plate && open < 0.05)) out(W.c, (W.core && open > 0.05 ? HEARTR + hot : W.r) + r, W);
    if (l < KEEP + 60 + r && !apart) for (const m of cage) {
      // (the nearest of the hoop to it, in the hoop's own frame)
      const k = m.scale.x, D = m.userData;
      nx.subVectors(p, C).applyQuaternion(qx.copy(m.quaternion).invert());
      const flat1 = Math.hypot(nx.x, nx.y) || 1;
      lx.set((nx.x / flat1) * D.R * k, (nx.y / flat1) * D.R * k, 0).applyQuaternion(m.quaternion).add(C);
      out(lx, D.r * k + r, D);
    }
    if (l > RAD - 130 * GROWN - r) for (const B of bones) {
      nx.subVectors(B.b, B.a);
      const t = clamp01(lx.subVectors(p, B.a).dot(nx) / nx.lengthSq());
      out(lx.copy(B.a).addScaledVector(nx, t), B.r + r, B);
    }
    return W1;
  }
  // (a shot is short, from one moment to the next: whether it is in one of the hoops by now)
  function hooped(p) {
    if (p.distanceTo(C) > KEEP + 20) return false;
    return cage.some((m) => { nx.subVectors(p, C).applyQuaternion(qx.copy(m.quaternion).invert()); return Math.hypot(Math.hypot(nx.x, nx.y) - m.userData.R * m.scale.x, nx.z) < m.userData.r * m.scale.x; });
  }
  // A way there that does not go through the middle: to is moved to beside it.
  function round(p, to, r) {
    if (to.distanceTo(C) < r) return;
    ax.subVectors(to, p);
    const l = ax.length();
    ax.divideScalar(l || 1);
    const along = nx.subVectors(C, p).dot(ax);
    if (along < 0 || along > l) return;
    nx.copy(p).addScaledVector(ax, along).sub(C);
    const q = nx.length();
    if (q > r) return;
    if (q < 1) nx.copy(S.Up); else nx.divideScalar(q);
    to.copy(C).addScaledVector(nx, r + 40);
  }
  const wallAt = (p, way, far, pad = 0) => { // the first of what is solid that a line comes to
    let t = far, W = null;
    for (const o of walls) {
      if (o.plate && open < 0.05) continue;
      const r = (o.core && open > 0.05 ? HEARTR : o.r) + pad;
      d.subVectors(o.c, p);
      const along = d.dot(way), off2 = d.lengthSq() - along * along;
      if (along < -r || off2 > r * r) continue;
      const x = along - Math.sqrt(r * r - off2);
      if (x > -2 && x < t) { t = Math.max(0, x); W = o; }
    }
    return W ? { o: W, t } : null;
  };
  const sees = (p, q) => { u.subVectors(q, p); const l = u.length(); return !wallAt(p, u.divideScalar(l), l - 3, 1); };

  // ---------- the fight ----------
  const on = { tell: null, shot: null, hit: null, kill: null, hurt: null, near: null, wave: null, clear: null, boss: null, gain: null, guard: null, won: null, lost: null, start: null, beam: null, core: null };
  const say = (what, ...x) => { if (on[what]) on[what](...x); };
  const GUARD = 9; // (how long his shield is away once it has held one, s: a dodge just in time brings it back by almost half of that)
  const G = { on: false, state: 'none', t: 0, clock: 0, life: LIFE, max: LIFE, tough: 1, bite: 1, more: 0, wave: -1, waves: WAVES(low), left: 0, safe: 0, shield: 0, sharp: 0.45, cue: 0.62, keen: 0, next: [], also: 0, gap: 0, held: false, fired: 0, struck: 0, kills: 0, boss: null, back: 0, phase: 0, turn: 0, slid: -9, cued: -9, flow: 0, threats: [] };
  const S = { p: new V3(), v: new V3(), F: new V3(0, 0, -1), Rt: new V3(1, 0, 0), Up: new V3(0, 1, 0), aim: new V3(0, 0, -1), was: new V3(), guard: false, armour: false, soft: false, dash: false, slip: false };
  // n: how much of what there is to be found he has come with. They have learnt from that: it is
  // still worth having, but it is no walk
  // falls: how often they have had him already: each time they let him off with a little more
  function begin(n = 0, falls = 0) {
    clear();
    const ease = Math.min(3, falls);
    // (each of those he has counts for more than the one before it: with all of them it is he who has the reach)
    G.tough = (1 + 0.11 * n + 0.0235 * n * n) * (1 - 0.06 * ease);
    G.head = 1 + 0.01 * n + 0.0056 * n * n; // (and the last of them most of all)
    G.bite = (1.55 + 0.04 * n + 0.0228 * n * n) * (1 - 0.10 * ease);
    G.held = false;
    // (none of it: he has come straight here, and is no match for them. What he fires hardly marks
    // them, what they fire goes right through him, nobody lets him off, and there are ever more of
    // them: there is no getting past that, and that is what he is to find out)
    G.none = n === 0;
    if (G.none) { G.tough = 5; G.bite = 2.9; G.held = true; }
    Object.assign(G, { turn: 0, slid: -9, cued: -9, flow: 0 });
    G.keen = 0;
    for (const o of pods) o.rest = G.none ? 1e9 : 0; // (nor is there a dock that works)
    G.more = n >= 6 ? 1 : 0;
    G.next = [];
    G.also = clamp01((n - 2) / 6); // (and to who comes with all of it, as many again)
    Object.assign(G, { on: true, state: 'open', t: 0, clock: 0, life: LIFE, wave: -1, left: 0, safe: 0, shield: 0, kills: 0, boss: null, back: 2, phase: 0, link: 0 });
    calm.value = 0;
    calmTo = 0;
    openTo = 0;
    say('start');
  }
  function clear() {
    for (const f of foes) { f.busy = false; f.gone = 1; f.g.visible = false; }
    foes.length = bolts.length = 0;
    for (const L of cells) { L.on = false; L.m.visible = false; }
    for (const B of beams) Object.assign(B, { on: 0, k: 0 });
    blast.on = false;
    blast.m.visible = false;
    for (const o of bits) { o.m.visible = false; o.m.parent.remove(o.m); }
    bits.length = 0;
    for (const o of shards.list) o.t = 9;
    if (pool.boss[0]) whole(pool.boss[0]);
  }
  function end(state = 'none') {
    G.on = false;
    G.state = state;
    G.boss = null;
    clear();
    openTo = 0;
    if (state === 'none') calmTo = 0;
  }
  let calmTo = 0;
  // Somewhere ahead of the guide, in there and clear of what is solid.
  function spot(far, k, n, o = new V3()) {
    for (let i = 0; i < 14; i++) {
      const t = (n > 1 ? (k / (n - 1) - 0.5) * 1.5 : 0) + (R() - 0.5) * 0.35 + i * 0.25 * (i % 2 ? 1 : -1);
      o.copy(S.p).addScaledVector(S.F, far * Math.cos(t)).addScaledVector(S.Rt, far * Math.sin(t)).addScaledVector(S.Up, (R() - 0.4) * 130);
      // (from by the edge, ahead is back in)
      a.subVectors(o, C);
      if (a.length() > RAD - 90) o.copy(C).addScaledVector(a, (RAD - 90) / a.length());
      if (o.distanceTo(S.p) > 190 && !walls.some((W) => W.c.distanceTo(o) < W.r + 22)) return o;
    }
    return o;
  }
  function wave(i) {
    G.wave = i;
    const who = G.none ? PACK : G.waves[i];
    G.state = who[0] === 'boss' ? 'boss' : 'fight';
    G.t = 0;
    if (G.state === 'boss') {
      openTo = 1;
      G.boss = call('boss', nest(a.set(0, 0, 0).clone()));
      if (G.boss) Object.assign(G.boss, { mode: 'rise', cool: 1.5, act: '', n: 0, hold: 'link', locks: 0, lost: 0, shield: 0 });
      say('boss', G.boss);
    } else {
      who.forEach((k, j) => { const f = call(k, spot(330 + 60 * R(), j, who.length)); if (f) f.t = -0.22 * j; });
      G.next = who.slice().reverse().slice(0, Math.round(who.length * G.also));
      G.gap = 0;
      say('wave', i, who.length + G.next.length);
    }
    G.left = foes.length + (G.state === 'fight' ? G.next.length : 0);
  }
  // As one of them goes, the next comes: never more of them at once than the wave began with.
  function relieve(dt) {
    if (G.none && G.state === 'fight') {
      if ((G.gap -= dt) > 0) return;
      const kind = ['hunter', 'guard', 'scout'].find((k) => pool[k].some((o) => !o.busy));
      if (kind) call(kind, spot(310 + 70 * R(), 0, 1));
      G.gap = 5;
      return;
    }
    if (G.state !== 'fight' || !G.next.length || (G.gap -= dt) > 0) return;
    if (foes.reduce((q, f) => q + (f.gone ? 0 : 1), 0) >= G.waves[G.wave].length) return;
    const i = G.next.findIndex((k) => pool[k].some((o) => !o.busy));
    if (i < 0) return;
    call(G.next.splice(i, 1)[0], spot(320 + 70 * R(), 0, 1));
    G.gap = 0.55;
  }
  // What the guide takes.  from: where that came from
  function hurt(hard, from, kind) {
    if (!G.on || G.state === 'lost' || G.state === 'won' || G.safe > 0) return false;
    // (out from under it, just as it came)
    if (S.slip && kind !== 'wall') { if (kind !== 'ram') evade(from, true); return false; }
    if (S.guard && G.shield <= 0 && kind !== 'beam') { G.shield = GUARD; G.safe = 0.3; say('guard', from); return false; }
    let n = hard * (kind === 'wall' ? 1 : G.none ? G.bite * (1 + G.clock / 60) : G.bite) * (S.armour ? 0.72 : 1) * (S.soft ? 0.86 : 1);
    // (the less there is left of him the less each takes: near the end it is long, not sudden)
    if (kind !== 'wall' && !G.none) n *= mix(0.5, 1, clamp01(G.life / 45));
    // (once, what would have been the end of him leaves him a chance)
    if (n >= G.life && !G.held) { G.held = true; G.life = 10; G.safe = 2; say('hurt', 6, from, kind); say('held'); return true; }
    G.life = Math.max(0, G.life - n);
    G.safe = kind === 'beam' ? 0.22 : kind === 'ram' || kind === 'blow' ? 0.8 : 0.5;
    // (hit, he is given a moment before the next of them)
    if (kind !== 'wall') G.flow = 0;
    if (kind !== 'wall') G.turn = Math.max(G.turn, G.none ? 0.35 : S.soft ? 1.4 : 1.2);
    say('hurt', n, from, kind);
    if (G.life <= 0) { G.state = 'lost'; G.t = 0; for (const B of beams) B.on = 0; say('lost'); }
    return true;
  }
  // What one of them takes.
  // (→ whether something of it stopped that)
  function wound(f, n, p, way, kind = '') {
    if (f.blade) return chip(f, n, way);
    if (f.gone || f.mode === 'rise' || (f.mode === 'in' && f.t < 0.35)) return false;
    if (G.keen > 0 && kind === 'shot') n *= 1.5;
    if (S.spec === f && kind === 'shot') n *= 1.35; // (held in his sight till it is known: flight.js, seek)
    if (f.mode === 'spent') n *= 1.7;
    let kept = G.none && kind === 'shot'; // (it glances off)
    if (f.kind === 'boss' && G.link > 0) { f.shield = 1; f.wards = f.wards || []; ward(f, p); say('hit', f, p, 0, 'wall'); return true; }
    if (f.kind === 'boss') n *= f.bare > 0 ? 1 : 0.8;
    if (f.kind === 'guard' && kind === 'shot' && f.mode !== 'fire' && f.open < 0.3 && way.dot(f.f) < -0.35) { n *= G.left < 2 ? 0.6 : 0.3; f.wall = 1; kept = true; say('hit', f, p, n, 'wall'); } else {
      if (f.kind === 'boss' && f.bare > 0) n *= 2;
      say('hit', f, p, n, kept ? 'wall' : f.bare > 0 || G.keen > 0 || f.mode === 'spent' ? 'bare' : '');
    }
    f.hp -= n;
    f.hurt = 1;
    jolt(f, p, way, n);
    f.look = 1;
    if (f.kind !== 'relay') f.v.addScaledVector(way, (n * 26) / f.K.tall);
    if (kind === 'shot') scar(f, p);
    if (f.kind !== 'boss' && n >= 30) f.stun = Math.max(f.stun, 0.5);
    if (f.hp <= 0) kill(f, way);
    return kept;
  }
  // (thrown round by it, by where on it that was: a shoulder goes back, a head goes over)
  function jolt(f, p, way, n) {
    if (!f.jv || f.kind === 'relay') return;
    const heavy = f.kind === 'boss' ? 0.16 : f.kind === 'guard' ? 0.6 : 1;
    v0.subVectors(p, f.p).divideScalar(f.K.tall).cross(way);
    const l = v0.length();
    if (l < 0.05) v0.set(way.z, 0, -way.x); else v0.multiplyScalar(Math.min(1, l * 2.6) / l);
    f.jv.addScaledVector(v0, clamp(2.2 + n * 0.22, 0, 10) * heavy);
  }
  const v0 = new V3(), q0 = new THREE.Quaternion();
  function struck(hit, way, hard) { G.struck++; return wound(hit.o, hard > 4 ? 34 : hard > 1 ? 9 * hard : 10 * hard, hit.p, way, 'shot'); }
  const sized = (o) => (o.blade ? 1.3 : { scout: 1.2, hunter: 1.35, guard: 1.7, boss: 2.8, relay: 1.9 }[o.kind] || 1);
  // Where on it that was: burnt there, and that goes with the piece of it that was hit.
  function scar(f, p) {
    const M = f.marks[(f.mark = (f.mark + 1) % f.marks.length)];
    M.m = near1.m && near1.f === f ? near1.m : f.P.torso;
    M.l.copy(p);
    M.m.worldToLocal(M.l);
    M.t = time.value;
    if (R() < 0.8) shed1(p, a.subVectors(p, f.p).normalize(), f.v, low ? 1 : 2, f.K.tall * (f.kind === 'boss' ? 0.024 : 0.034));
  }
  function kill(f, way) {
    f.gone = 1;
    f.hp = 0;
    f.blow = null;
    f.mode = 'die';
    f.t = 0;
    f.load = 0;
    G.kills++;
    const T1 = f.K.tall;
    if (f.wings) { for (const B of beams) B.on = 0; blast.on = false; for (const n in f.P) { const m = f.P[n]; if (!m.userData.lost) f.g.attach(m); } for (const W of f.wings) W.out = 0; }
    for (const n in f.P) {
      const m = f.P[n], D = m.userData;
      D.v.copy(m.position).multiplyScalar(2.2).add(a.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(1.6));
      D.w.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(9);
    }
    f.v.addScaledVector(way, 30);
    shots.burst(f.p, a.copy(f.v).multiplyScalar(0.5), T1 * (f.kind === 'boss' || f.kind === 'relay' ? 0.36 : 0.42), f.kind === 'boss' ? 2 : 1);
    for (let i = 0; i < (low ? 5 : f.kind === 'boss' ? 40 : 13); i++) shed1(f.p, null, f.v, 1, T1 * (0.03 + 0.04 * R()));
    if (f.kind === 'relay') { G.link--; if (G.link <= 0) unlink(); }
    if (f.K.cells) drop(f.p, f.v, Math.floor(f.K.cells + R()) + (G.life < 45 ? 1 : 0));
    say('kill', f, G.state === 'fight' && !G.next.length && !foes.some((o) => o !== f && !o.gone && o.mode !== 'die')); // (the last of them: that is told otherwise)
    if (f.kind !== 'boss') return;
    G.state = 'won';
    G.t = 0;
    bolts.length = 0;
    for (const o of foes) if (o !== f && !o.gone) kill(o, UP);
    say('won');
  }
  function cast(p, way, far, pad) {
    let t = far, H = null;
    for (const f of foes) {
      if (f.gone || f.mode === 'rise') continue;
      if (f.wings) for (const W1 of f.wings) if (W1.out && W1.out < 4) {
        const x = lineTo(p, way, W1.p, 11 + pad);
        if (x > -9 && x < t) { t = Math.max(0, x); H = W1; }
      }
      const r = (f.kind === 'boss' && G.link > 0 ? SHIELD : f.r) + pad;
      a.subVectors(f.p, p);
      const along = a.dot(way), off2 = a.lengthSq() - along * along;
      if (along < 0 || off2 > r * r) continue;
      const x = along - Math.sqrt(r * r - off2);
      if (x > -2 * r && x < t) { t = Math.max(0, x); H = f; }
    }
    const W = wallAt(p, way, t, 0);
    if (W) { const q = p.clone().addScaledVector(way, W.t); return { o: { wall: true, p: W.o.c, r: W.o.r, v: null }, t: W.t, p: q, l: q, n: new V3().subVectors(q, W.o.c).normalize() }; }
    if (hooped(d.copy(p).addScaledVector(way, Math.min(far, t) * 0.5)) || hooped(d.copy(p).addScaledVector(way, Math.min(far, t)))) { const q = d.clone(); return { o: { wall: true, p: C, r: 1, v: null }, t: q.distanceTo(p), p: q, l: q, n: way.clone().negate() }; }
    if (!H) return null;
    if (H.blade) { const q = p.clone().addScaledVector(way, t + 5); return { o: H, t: t + 5, p: q, l: q, n: way.clone().negate() }; }
    if (H.kind === 'boss' && G.link > 0) { const q = p.clone().addScaledVector(way, t); return { o: H, t, p: q, l: q, n: new V3().subVectors(q, H.p).normalize() }; }
    // (it is on its body that it lands, not on the ball round that: on the very plate that is there)
    const q = p.clone(), n = new V3();
    skin(H, p, way, q, n);
    return { o: H, t: t + H.r * 0.45, p: q, l: q, n };
  }
  const lineTo = (p, way, c1, r) => { d.subVectors(c1, p); const along = d.dot(way), off2 = d.lengthSq() - along * along; return along < 0 || off2 > r * r ? 1e9 : along - Math.sqrt(r * r - off2); };
  const ray = new THREE.Raycaster(), found = [], near1 = { f: null, m: null };
  function skin(f, p, way, q, n) {
    near1.f = f;
    near1.m = null;
    for (let i = 0; i < 3; i++) {
      // (no two of them on the same plate: a little off to a side; and gone by it, inside the ball,
      // that is as much as to say at the nearest there is of it, its chest)
      ray.ray.origin.copy(p).addScaledVector(way, -f.r);
      if (!i) { const wide = f.r * (f.kind === 'boss' ? (f.bare > 0 ? 0.16 : 0.62) : 0.75); d.set(R() - 0.5, R() - 0.5, R() - 0.5); ray.ray.origin.addScaledVector(d.addScaledVector(way, -d.dot(way)), wide); }
      if (i > 1) { d.set(0, 0, 0); f.P.torso.localToWorld(d); ray.ray.direction.subVectors(d, ray.ray.origin).normalize(); } else ray.ray.direction.copy(way);
      ray.far = 1e4;
      found.length = 0;
      ray.intersectObject(f.g, true, found);
      if (!found.length) continue;
      const h = found[0];
      near1.m = h.object;
      q.copy(h.point);
      n.copy(h.face.normal).transformDirection(h.object.matrixWorld);
      if (n.dot(ray.ray.direction) > 0) n.negate();
      return;
    }
    q.copy(f.p).addScaledVector(way, -f.r * 0.4);
    n.copy(way).negate();
  }

  // ---------- what they do ----------
  const want = new V3(), way = new V3(), fore = new V3(), mz = new V3(), lead = new V3(), beams = [0, 1, 2].map(() => ({ on: 0, k: 0, dir: new V3(0, 0, 1), from: new V3(), to: new V3() })), beam = beams[0];
  // (where that one's gun ends: side 1 its left)
  function muzzle(f, side, o) {
    const m = side > 0 ? f.P.armL : f.P.armR;
    if (f.kind === 'boss') return palm(f, side, o);
    return o.set(0, -0.30, 0.06).applyQuaternion(m.quaternion).add(m.position).applyQuaternion(f.q).multiplyScalar(f.K.tall).add(f.p);
  }
  // (how long before the next of them may take aim, by wave)
  const GAPS = [2.0, 1.75, 1.55, 1.45];
  GAPS.soft = [2.4, 2.0, 1.8, 1.7];
  const seen = (f) => a.subVectors(f.p, S.p).normalize().dot(S.F) > (S.soft ? 0.80 : 0.72);
  let alone = 0, nextOut = null; // (how long he has had nobody before him; and who comes out for that)
  function think(f, dt, n) {
    const K = f.K, far = a.subVectors(S.p, f.p).length(), t = time.value + f.seed;
    f.t += dt;
    f.cool -= dt;
    if (f.mode !== 'fire') f.blow = null;
    f.dodge -= dt;
    f.stun = Math.max(0, f.stun - dt);
    // where it would be: before the guide, where it can be seen to be; the hunters behind it too
    // (and that far off it stays, however fast he comes on: he sees who it is and what it is about to
    // do; out by the net it is over to the side that way is longest, so that he comes round after it)
    const wide = f.kind === 'guard' ? 46 : 92, ahead = f.kind === 'guard' ? 205 : f.kind === 'hunter' ? 165 : 180;
    fore.copy(S.F);
    b.copy(S.p).addScaledVector(S.F, 420).sub(C);
    const rim = ramp(b.length(), RAD - 620, RAD - 60);
    if (rim > 0) { b.addScaledVector(S.F, -b.dot(S.F)); const l0 = b.length(); if (l0 > 1) fore.addScaledVector(b, (-0.62 * rim) / l0).normalize(); }
    // (not seen for a while, or the last of them: it comes out where he can get at it)
    f.out = far < 560 && seen(f) ? 0 : (f.out || 0) + dt;
    const last = G.left < 2, shows = f.out > (last ? 1.0 : alone > 1.6 && f === nextOut ? 0 : 4.5);
    if (shows || last) f.chase = false;
    if (shows) want.copy(S.p).addScaledVector(fore, 150).addScaledVector(S.Rt, f.side * 32).addScaledVector(S.Up, 9);
    else if (f.kind === 'hunter' && f.chase) want.copy(S.p).addScaledVector(S.F, -84).addScaledVector(S.Rt, f.side * (58 + 22 * Math.sin(t * 0.9))).addScaledVector(S.Up, 26 + 18 * Math.sin(t * 1.3));
    else want.copy(S.p).addScaledVector(fore, ahead + 36 * Math.sin(t * 0.7)).addScaledVector(S.Rt, f.side * wide * (0.55 + 0.45 * Math.sin(t * 0.8 + 1))).addScaledVector(S.Up, f.high * 38 + 20 * Math.sin(t * 1.1));
    if (f.mode === 'off' && !shows) want.copy(S.p).addScaledVector(S.Rt, f.side * 200).addScaledVector(fore, 120).addScaledVector(S.Up, f.high * 95);
    // (never out of there, nor all in one place)
    b.subVectors(want, C);
    if (b.length() > RAD - 45) want.copy(C).addScaledVector(b, (RAD - 45) / b.length());
    round(f.p, want, KEEP * 0.65);
    way.subVectors(want, f.p);
    const l = way.length(), top = (K.pace + Math.min(S.v.length(), 330) * (f.kind === 'guard' ? 0.8 : 0.95)) * (shows ? 1.35 : last ? 0.85 : 1);
    way.multiplyScalar((l * 2.2) / Math.max(l, 1)).addScaledVector(S.v, f.kind === 'guard' ? 0.75 : 0.9).clampLength(0, top);
    for (const o of foes) if (o !== f && !o.gone) { b.subVectors(f.p, o.p); const q = b.length(), least = (o.r + f.r) * 2.6; if (q < least) way.addScaledVector(b, ((least - q) / q) * 5); }
    shy(f, 26, 9);
    b.subVectors(f.p, S.p);
    if (far < 78 + f.r) way.addScaledVector(b, ((78 + f.r - far) / Math.max(far, 1)) * 9);
    if (f.stun > 0) way.multiplyScalar(0.2);
    // aimed at for a while, it slips out from under that
    const on1 = b.divideScalar(Math.max(far, 1)).dot(S.aim) > 0.996 && far < 620;
    f.seen = on1 ? f.seen + dt : Math.max(0, f.seen - dt * 2);
    if (f.kind !== 'guard' && f.seen > 0.75 && f.dodge < 0 && f.stun <= 0 && f.mode !== 'fire') {
      f.dodge = 2.6 + 1.8 * R();
      f.seen = 0;
      f.side *= -1;
      f.spin = f.side * TAU;
      f.v.addScaledVector(S.Rt, f.side * 165).addScaledVector(S.Up, (R() - 0.5) * 95);
      say('dodge', f);
    }
    // (gone by him, it has to pull itself round before him: with nothing up, all that while)
    if (f.mode === 'spent') {
      f.load = 0;
      want.copy(S.p).addScaledVector(fore, 132).addScaledVector(S.Rt, f.side * 28).addScaledVector(S.Up, 9);
      way.subVectors(want, f.p);
      const l1 = way.length();
      way.multiplyScalar(Math.min(430, l1 * 3.4) / Math.max(l1, 1)).add(S.v);
      shy(f, 20, 7);
      if (f.t > 2.1) { f.mode = 'off'; f.t = 0; f.cool = K.rest * 0.8; }
      steer(f, dt, way, 640, 820);
      return;
    }
    // (at him itself, fists first)
    if (f.mode === 'fire' && f.blow) {
      const B = f.blow;
      close1(B, dt, 0.22, 1.7);
      f.v.copy(B.v);
      f.load = 1;
      steer(f, dt, d.copy(f.v), 2e3, 1);
      if (f.met > 60 || B.due < -0.42 || f.stun > 0) {
        const by = B.due < 0 && !B.hit;
        f.blow = null;
        f.v.copy(S.v).addScaledVector(b.copy(B.rel).normalize(), 70);
        f.mode = by || f.met > 60 ? 'spent' : 'off';
        f.t = 0;
        f.cool = K.rest;
        f.side = R() < 0.5 ? -1 : 1;
        if (f.mode === 'spent') { f.spin = f.side * TAU; f.dodge = 3; say('spent', f); }
      }
      return;
    }
    // what it is about
    if (f.mode === 'in') { if (f.t > 1.1) f.mode = 'roam'; } else if (f.mode === 'roam') {
      const front = seen(f);
      if (f.kind === 'hunter' && !last && f.t > 6 + (f.seed % 4)) { f.chase = !f.chase; f.t = 0; f.side = R() < 0.5 ? -1 : 1; }
      if (f.cool < 0 && G.turn <= 0 && f.stun <= 0 && far < K.far && n.hot < n.most && (front || (f.kind === 'hunter' && G.back <= 0)) && sees(f.p, S.p)) {
        f.mode = 'aim';
        f.act = f.kind === 'hunter' && (!front || (f.n = (f.n || 0) + 1) % 2) ? 'dive' : 'shot';
        // (one at a time: as far apart as he can be over to a side again)
        G.turn = (S.soft ? GAPS.soft : GAPS)[Math.min(3, Math.max(0, G.wave))] * (1 - 0.07 * G.flow) + (G.life < 35 ? 0.4 : 0); // (and the better he is at it, the sooner)
        f.t = 0;
        f.front = front;
        if (!front) G.back = 7;
        n.hot++;
        say('tell', f);
      }
    } else if (f.mode === 'aim') {
      f.load = clamp01(f.t / K.tell);
      if (f.stun > 0) { f.mode = 'off'; f.t = 0; f.cool = 1.2; } else if (f.t > K.tell + (f.act === 'dive' ? 0.12 : 0)) {
        f.mode = 'fire';
        f.t = 0;
        f.shots = 0;
        if (f.act === 'dive') { const T = K.dive * (S.soft ? 1.12 : 1) * mix(0.9, 1.15, clamp01(far / 340)); f.blow = { p: f.p, v: new V3(), rel: new V3(), T, due: T, let: false, hit: false }; say('dive', f); }
      }
    } else if (f.mode === 'fire') {
      f.load = 1;
      while (f.shots < K.burst && f.t >= f.shots * K.every) {
        const side = f.shots % 2 ? 1 : -1, [due, hard] = K.shot;
        muzzle(f, f.kind === 'guard' ? -1 : side, mz);
        const T = due * (S.soft ? 1.12 : 1) * mix(0.9, 1.2, clamp01(far / 420));
        if (f.kind === 'guard') throwAt(f, mz, T, hard, 1.9, null, { last: 0.13, long: 6 });
        else throwAt(f, mz, T, hard, 1.0, new V3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(1.3));
        f.kick = 1;
        f.shots++;
        say('shot', f);
      }
      if (f.t > K.burst * K.every + 0.12) { f.mode = 'off'; f.t = 0; f.load = 0; f.cool = K.rest * (0.75 + 0.5 * R()) * (S.soft ? 1.25 : 1); f.side = R() < 0.5 ? -1 : 1; f.high = (R() - 0.5) * 2; }
    } else if (f.mode === 'off') { f.load = 0; if (f.t > 1.3) { f.mode = 'roam'; f.t = 0; } }
    steer(f, dt, way, top, K.pull);
  }
  function steer(f, dt, to, top, pull) {
    f.acc.subVectors(to, f.v);
    const l = f.acc.length(), most = pull * dt * (1 + 1.2 * Math.min(1, S.v.length() / 200));
    if (l > most) f.acc.multiplyScalar(most / l);
    f.v.add(f.acc);
    f.acc.divideScalar(Math.max(dt, 1e-3));
    const v = f.v.length();
    if (v > top * 1.35) f.v.multiplyScalar(mix(1, (top * 1.35) / v, damp(3, dt)));
    f.p.addScaledVector(f.v, dt);
    const boss = f.kind === 'boss', body = boss ? 30 * SIZE : f.r;
    b.subVectors(f.p, C);
    const q = b.length(), most1 = RAD - 26 - body;
    const net = q > most1 ? Math.max(0, f.v.dot(b)) / q : 0;
    if (q > most1) { f.p.copy(C).addScaledVector(b, most1 / q); f.v.addScaledVector(b, -net / q); }
    // (nobody goes through anything in there: it stops them, and it is seen to)
    const W = solid(f.p, body, n1, boss), into = W ? -f.v.dot(n1) : 0;
    f.met = boss ? net : 0;
    if (boss && net > 130) rippleNet(f.p);
    if (into > 0) {
      f.v.addScaledVector(n1, into * 1.35);
      f.met = into;
      if (into > 70 && f.k) {
        c.copy(f.p).addScaledVector(n1, -body);
        shots.contact(c, n1, a.copy(n1).negate(), f.v, boss ? 5 : 2, 1);
        for (let i = 0; i < (boss ? 12 : 3); i++) shed1(c, n1, f.v, 1, f.K.tall * 0.03);
        say('bump', f, into);
      }
    }
  }
  const n1 = new V3();
  // (and they see it coming)
  function shy(f, room, hard) {
    for (const W of walls) { if (W.plate && open < 0.05) continue; b.subVectors(f.p, W.c); const q = b.length(), least = (W.core && open > 0.05 ? HEARTR : W.r) + f.r + room; if (q < least) way.addScaledVector(b, ((least - q) / q) * hard); }
  }
  // ---------- the one they answer to ----------
  // It takes its time, says what it is about to do, and is open after: its chest stands apart, and
  // what is in there takes the most. Three times it changes: whole; fed by what stands round it, and
  // shut to all till that is gone; and at the end stripped of its plates, with all it has.
  const ACTS = [['fan', 'blades', 'beam'], ['ram', 'ring', 'blades', 'shock', 'fan', 'beam'], ['cross', 'blades', 'ram', 'shock', 'ring', 'beam']];
  const TELL = { fan: 0.75, beam: 1.15, ring: 1.0, ram: 1.05, blades: 1.0, shock: 1.15, cross: 1.15 }, SIZE = KINDS.boss.tall / 52, SHIELD = 44 * SIZE; // (SIZE: as large as it was first drawn, and grown to this)
  const order = ['torso', 'boost', 'armL', 'armR', 'halo', 'doorL', 'doorR', 'guardL', 'guardR', 'wing0', 'wing1', 'wing2', 'wing3', 'wing4', 'wing5', 'wing6', 'wing7', 'head'];
  // (where it puts itself together: where he looks, or as near to that as is clear of the middle, of
  // what drifts there and of the net)
  function nest(o) {
    let best = 1e9;
    for (const l of [330, 270, 210]) for (let i = 0; i < 33; i++) {
      const t = Math.ceil(i / 8) * 0.24, q = (i % 8) * (Math.PI / 4), k = t + (330 - l) * 0.0018 + 0.06 * Math.abs(Math.sin(q)) * t;
      if (k >= best) continue;
      a.copy(S.p).addScaledVector(S.F, l * Math.cos(t)).addScaledVector(S.Rt, l * Math.sin(t) * Math.cos(q)).addScaledVector(S.Up, l * Math.sin(t) * Math.sin(q) + 10);
      const c1 = a.distanceTo(C);
      if (c1 < KEEP + 60 || c1 > RAD - 210 || walls.some((W) => !W.core && !W.plate && W.c.distanceTo(a) < W.r + 55)) continue;
      best = k;
      o.copy(a);
    }
    if (best < 1e9) return o;
    a.subVectors(S.p, C);
    const l = a.length() || 1;
    return o.copy(C).addScaledVector(a, clamp(l, KEEP + 80, RAD - 240) / l);
  }
  // (all of its pieces back where they hang)
  function whole(f) {
    for (const n in f.P) {
      const m = f.P[n], D = m.userData;
      if (m.parent !== D.on) D.on.add(m);
      D.lost = false;
      m.position.copy(D.home);
      m.quaternion.identity();
      m.scale.setScalar(1);
      m.visible = true;
    }
    for (const W of f.wings) Object.assign(W, { out: 0, home: 1, hp: 1, hot: 0, gone: 0 });
  }
  // (and some of them off it, for good)
  const bits = [];
  function strip(f, names) {
    for (const n of names) {
      const m = f.P[n], D = m.userData;
      if (D.lost) continue;
      D.lost = true;
      m.updateWorldMatrix(true, false);
      scene.attach(m);
      const o = { m, t: 0, s: m.scale.x, v: new V3().subVectors(m.position, f.p).normalize().multiplyScalar(26 + 30 * R()).addScaledVector(f.v, 0.5), w: new V3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(5) };
      bits.push(o);
      shots.burst(m.position, a.copy(o.v).multiplyScalar(0.4), 6, 1);
      for (let i = 0; i < 8; i++) shed1(m.position, null, f.v, 1, 1.4 + R());
    }
  }
  function stepBits(dt) {
    for (let i = bits.length - 1; i >= 0; i--) {
      const o = bits[i];
      o.t += dt;
      o.m.position.addScaledVector(o.v, dt);
      o.m.quaternion.premultiply(qa.setFromAxisAngle(a.copy(o.w).normalize(), o.w.length() * dt));
      o.m.scale.setScalar(o.s * (1 - ramp(o.t, 2.6, 3.4)));
      if (o.t > 3.4) { o.m.visible = false; scene.remove(o.m); bits.splice(i, 1); }
    }
    shards.step(dt);
  }
  // Splinters of metal: thrown off by a shot, or by one that goes to pieces.
  const shards = (() => {
    const N1 = low ? 40 : 120, mat = kit.hull(6, {}, { RIVAL: 1 }), list = Array.from({ length: N1 }, () => ({ p: new V3(), v: new V3(), w: new V3(), q: new THREE.Quaternion(), t: 9, T: 1, s: 1 }));
    const m = new THREE.InstancedMesh(thin([[slab(1, 0.62, 0.16, 0.3, 0.2), 14, 6, null], [slab(0.7, 0.10, 0.20, 0.3), 2, 5, place3(0, 0.18, 0)]], 0.01), mat, N1);
    m.frustumCulled = m.visible = false;
    scene.add(m);
    let at1 = 0;
    return {
      list,
      add(p, out, v, s) {
        const o = list[(at1 = (at1 + 1) % N1)];
        o.p.copy(p);
        o.v.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
        if (out) o.v.addScaledVector(out, 0.8).normalize();
        o.v.multiplyScalar(16 + 44 * R()).addScaledVector(v, 0.6);
        o.w.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(22);
        o.q.set(R() - 0.5, R() - 0.5, R() - 0.5, R() - 0.5).normalize();
        Object.assign(o, { t: 0, T: 0.8 + 0.9 * R(), s: s * (0.6 + 0.8 * R()) });
      },
      step(dt) {
        let any = false;
        for (let i = 0; i < N1; i++) {
          const o = list[i];
          if (o.t < o.T) {
            o.t += dt;
            any = true;
            o.p.addScaledVector(o.v, dt);
            o.v.multiplyScalar(1 - damp(0.5, dt));
            o.q.premultiply(qa.setFromAxisAngle(a.copy(o.w).normalize(), o.w.length() * dt));
          }
          m.setMatrixAt(i, m1.compose(o.p, o.q, s1.setScalar(o.t < o.T ? o.s * (1 - Math.pow(o.t / o.T, 4)) : 0)));
        }
        s1.setScalar(1);
        m.visible = any;
        if (any) m.instanceMatrix.needsUpdate = true;
      },
    };
  })();
  function shed1(p, out, v, n, s) { for (let i = 0; i < n; i++) shards.add(p, out, v, s); }

  // What feeds it: a few of them round it, each with a line of light to it; and shut in that, it is
  // not to be hurt. Each that goes leaves him something.
  function relayG() {
    const l = [[new THREE.SphereGeometry(0.115, 24, 16), 15, 0, null], [new THREE.TorusGeometry(0.20, 0.018, 10, 44), 8, 8, place3(0, 0, 0, Math.PI / 2)], [new THREE.CylinderGeometry(0.030, 0.045, 0.34, 16), 2, 6, place3(0, 0.27, 0)], [new THREE.CylinderGeometry(0.045, 0.030, 0.34, 16), 2, 6, place3(0, -0.27, 0)], [new THREE.CylinderGeometry(0.085, 0.060, 0.07, 6), 14, 13, place3(0, 0.20, 0)], [new THREE.CylinderGeometry(0.060, 0.085, 0.07, 6), 14, 13, place3(0, -0.20, 0)]];
    for (let i = 0; i < 3; i++) {
      const M = place3(0, 0, 0, 0, (i / 3) * TAU, 0), put = (g, mat, dice, x, y, z, rx = 0, ry = 0, rz = 0) => l.push([g, mat, dice, M.clone().multiply(place3(x, y, z, rx, ry, rz))]);
      put(slab(0.10, 0.46, 0.055, 0.42), 14, 6, 0.235, 0, 0);
      put(slab(0.07, 0.34, 0.075, 0.42), 14, 14, 0.250, 0, 0);
      put(slab(0.075, 0.24, 0.085, 0.42), 15, 0, 0.252, 0, 0, 0, 0, 0);
      put(slab(0.060, 0.30, 0.095, 0.42), 1, 8, 0.262, 0, 0);
      for (const s of [-1, 1]) { put(slab(0.044, 0.15, 0.030, 0.4), 2, 7, 0.262, 0.275 * s, 0, 0, 0, -s * 0.34); put(slab(0.020, 0.09, 0.038, 0.3), 14, 13, 0.266, 0.278 * s, 0, 0, 0, -s * 0.34); }
      put(new THREE.CylinderGeometry(0.016, 0.016, 0.14, 10), 2, 6, 0.15, 0, 0, 0, 0, Math.PI / 2);
    }
    return thin(l, low ? 0.012 : 0.006);
  }
  function link(f) {
    const n = pool.relay.length;
    c.subVectors(S.p, f.p).normalize();
    a.crossVectors(UP, c).normalize();
    b.crossVectors(c, a).normalize();
    let made = 0;
    for (let i = 0; i < n; i++) {
      const p = new V3();
      for (let j = 0; j < 10; j++) {
        const t = Math.PI / 2 + (i / n) * TAU + j * 0.35 * (j % 2 ? 1 : -1), r = (105 + 8 * j) * SIZE;
        p.copy(f.p).addScaledVector(a, Math.cos(t) * r).addScaledVector(b, Math.sin(t) * r * 0.72).addScaledVector(c, 26);
        if (p.distanceTo(C) > KEEP + 20 && p.distanceTo(C) < RAD - 70 && !walls.some((W) => W.c.distanceTo(p) < W.r + 26)) break;
      }
      const o = call('relay', p);
      if (o) { made++; o.spin = i; }
    }
    G.link = made;
    if (made) say('link', made);
  }
  // (they go round it, as it goes; and out of the way of what is solid)
  function tend(f, dt) {
    f.t += dt;
    f.load = 0;
    if (f.mode === 'in' && f.t > 0.9) f.mode = 'on';
    const B = G.boss;
    if (!B || B.gone) return;
    c.subVectors(S.p, B.p).normalize();
    a.crossVectors(UP, c).normalize();
    b.crossVectors(c, a).normalize();
    const t = Math.PI / 2 + (f.spin / pool.relay.length) * TAU + 0.30 * time.value, r = 92 * SIZE;
    want.copy(B.p).addScaledVector(a, Math.cos(t) * r).addScaledVector(b, Math.sin(t) * r * 0.62).addScaledVector(c, 30);
    f.v.subVectors(want, f.p).multiplyScalar(2.2).addScaledVector(B.v, 0.7);
    const l = f.v.length();
    if (l > 420) f.v.multiplyScalar(420 / l);
    f.p.addScaledVector(f.v, dt);
    solid(f.p, 18, n1);
    a.subVectors(f.p, C);
    if (a.length() > RAD - 50) f.p.copy(C).addScaledVector(a, (RAD - 50) / a.length());
  }
  function unlink() {
    const f = G.boss;
    G.link = 0;
    if (!f || f.gone) return;
    shots.puff(2, f.p, f.v, 30, 150, 0.8);
    shots.shower(f.p, null, low ? 20 : 60, 130, 0.16, f.v);
    stun(f, 4.2);
    f.n = 0; // (and the first it does then is to run at him: see ACTS)
    say('unlink', f);
  }
  function stun(f, t) { Object.assign(f, { mode: 'rest', act: 'stun', t: 0, bare: t, load: 0 }); for (const B of beams) B.on = 0; }

  // Its shield, where it is struck.
  const dome = (() => {
    const at2 = Array.from({ length: 5 }, () => new THREE.Vector4(0, 1, 0, -99)), U2 = { uTime: time, uK: { value: 0 }, uHits: { value: at2 } };
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, low ? 7 : 11), new THREE.ShaderMaterial({
      vertexShader: 'attribute vec3 aB; varying vec3 vB, vO, vW; void main() { vB = aB; vO = normalize(position); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `precision highp float;
        uniform float uTime, uK; uniform vec4 uHits[5]; varying vec3 vB, vO, vW;
        void main() {
          float nv = abs(dot(vO, normalize(cameraPosition - vW))), rim = pow(1.0 - nv, 3.0), e = min(vB.x, min(vB.y, vB.z)), px = fwidth(e), line = 1.0 - smoothstep(0.02, 0.02 + px * 1.5, e), wave = 0.0, spot = 0.0;
          for (int i = 0; i < 5; i++) {
            float t = uTime - uHits[i].w; if (t < 0.0 || t > 0.9) continue;
            float a = acos(clamp(dot(vO, uHits[i].xyz), -1.0, 1.0)), w = (a - t * 1.9) * 8.0;
            wave += exp(-w * w) * (1.0 - t / 0.9); spot += exp(-a * a * 16.0) * exp(-t * 6.0);
          }
          float run = 0.5 + 0.5 * sin(vO.y * 16.0 - uTime * 5.0);
          float k = rim * (0.55 + 0.25 * run) + line * (0.05 + 0.22 * rim + 0.9 * wave + 1.8 * spot) + spot * 0.5 + wave * 0.10;
          gl_FragColor = vec4((vec3(1.0, 0.05, 0.10) * k + vec3(1.0, 0.7, 0.66) * spot * line * 1.5) * uK * 1.5, 1.0);
        }`, uniforms: U2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    const n = m.geometry.attributes.position.count, B = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) B[i * 3 + (i % 3)] = 1;
    m.geometry.setAttribute('aB', new THREE.BufferAttribute(B, 3));
    m.visible = m.frustumCulled = false;
    m.renderOrder = 12;
    scene.add(m);
    return { m, U: U2, at: at2, i: 0, k: 0 };
  })();
  function ward(f, p) { a.subVectors(p, f.p).normalize(); dome.at[(dome.i = (dome.i + 1) % 5)].set(a.x, a.y, a.z, time.value); }

  // The shock it lets go of: a shell of it, going out; there is a way through, and that is a dodge.
  const blast = (() => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, low ? 9 : 15), new THREE.ShaderMaterial({
      vertexShader: 'attribute vec3 aB; varying vec3 vB, vO, vW; void main() { vB = aB; vO = normalize(position); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `precision highp float;
        uniform float uTime, uK; varying vec3 vB, vO, vW;
        void main() {
          vec3 V = cameraPosition - vW; float far = length(V), nv = abs(dot(vO, V / far)), rim = pow(1.0 - nv, 2.4), e = min(vB.x, min(vB.y, vB.z)), px = fwidth(e), line = 1.0 - smoothstep(0.03, 0.03 + px * 1.6, e);
          float n = 0.6 + 0.4 * sin(vO.x * 23.0 + uTime * 9.0) * sin(vO.y * 19.0 - uTime * 7.0) * sin(vO.z * 21.0);
          float k = rim * 1.1 * n + line * (0.16 + 0.55 * rim) + 0.02;
          gl_FragColor = vec4((vec3(1.0, 0.05, 0.09) * k * 2.2 + vec3(1.0, 0.72, 0.62) * rim * rim * rim * 1.6 * n) * uK * smoothstep(6.0, 110.0, far), 1.0);
        }`, uniforms: { uTime: time, uK: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    const n = m.geometry.attributes.position.count, B = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) B[i * 3 + (i % 3)] = 1;
    m.geometry.setAttribute('aB', new THREE.BufferAttribute(B, 3));
    m.visible = m.frustumCulled = false;
    m.renderOrder = 12;
    scene.add(m);
    return { m, on: false, R: 0, c: new V3(), far: 460, hard: 13, met: false };
  })();
  const SHELL = 300; // (how fast it goes out)
  function shock(p, hard, far = 460) { Object.assign(blast, { on: true, R: 14, far, hard, met: !hard }); blast.c.copy(p); }
  function stepBlast(dt) {
    if (!blast.on) { blast.m.visible = false; return; }
    const was = blast.R;
    blast.R += SHELL * dt;
    if (blast.R > blast.far) { blast.on = false; blast.m.visible = false; return; }
    blast.m.visible = true;
    blast.m.position.copy(blast.c);
    blast.m.scale.setScalar(blast.R);
    blast.m.material.uniforms.uK.value = 1 - ramp(blast.R / blast.far, 0.45, 1);
    const l = S.p.distanceTo(blast.c);
    if (!blast.met && l < blast.R + 5 && l > was - 34) {
      // (it is as thick as a dodge is long: he only has to be on his way as it comes)
      if (S.slip) { blast.met = true; hurt(blast.hard, blast.c, 'wave'); } else if (l < blast.R - 9) { blast.met = true; if (hurt(blast.hard, blast.c, 'wave')) say('knock', G.boss, a.subVectors(S.p, blast.c).normalize()); }
    }
  }

  // Its blades, let go of: out to a ring about it, turned on him, and at him one by one; shot at,
  // they break; and what is left of them goes home.
  const bq = new THREE.Quaternion(), bx = new V3();
  function loose(f, n) {
    f.thrown = 0;
    f.flock = [];
    for (const W of f.wings) {
      if (f.flock.length >= n || W.out || W.home < 0.9 || W.m.userData.lost) continue;
      W.m.updateWorldMatrix(true, false);
      scene.attach(W.m);
      Object.assign(W, { out: 1, t: 0, hp: 24 * G.tough, hot: 0, near: 1e9 });
      W.p.copy(W.m.position);
      W.from = W.p.clone();
      W.v.set(0, 0, 0);
      f.flock.push(W);
    }
    f.flock.forEach((W, i) => { W.n = i; W.of = f.flock.length; });
  }
  function chip(W, n, way) {
    if (W.out > 3 || !W.out) return false;
    W.hp -= n;
    W.hot = 1;
    say('hit', G.boss, W.p, n, '');
    if (W.hp > 0) return false;
    shots.burst(W.p, a.copy(W.v).multiplyScalar(0.2), 5, 1);
    for (let i = 0; i < 6; i++) shed1(W.p, way, W.v, 1, 1.6);
    if (G.life < 55 && R() < 0.5) drop(W.p, W.v, 1);
    Object.assign(W, { out: 5, t: 0 });
    W.v.multiplyScalar(0.15).addScaledVector(way, 40);
    say('blade', W);
    return false;
  }
  function stepBlades(dt) {
    const f = pool.boss[0];
    if (!f || !f.busy) return;
    for (const W of f.wings) {
      if (!W.out) { if (W.home < 1 && !f.gone) W.home = Math.min(1, W.home + dt * (W.wait > 0 ? 0 : 1.6)); W.wait = Math.max(0, (W.wait || 0) - dt); continue; }
      const m = W.m;
      W.t += dt;
      W.hot *= 1 - damp(8, dt);
      let aim1 = null;
      if (f.gone && W.out < 5) { W.out = 5; W.t = 0; }
      if (W.out === 1 || W.out === 2) {
        const t = (W.n / W.of) * TAU + 0.35 * time.value, k = smooth(W.t / 0.85);
        a.crossVectors(f.f, UP).normalize();
        b.crossVectors(a, f.f);
        bx.copy(f.p).addScaledVector(f.f, 26 * SIZE).addScaledVector(a, Math.cos(t) * 50 * SIZE).addScaledVector(b, Math.sin(t) * 44 * SIZE);
        if (W.out === 1) { W.p.lerpVectors(W.from, bx, k).addScaledVector(f.f, 16 * Math.sin(Math.PI * k)); if (k >= 1) { W.out = 2; W.t = 0; } } else W.p.lerp(bx, damp(9, dt));
        aim1 = a.subVectors(S.p, W.p).normalize();
      } else if (W.out === 3) {
        close1(W, dt, LET, 1.25);
        c.copy(W.p);
        const go = W.v.length() * dt;
        way.copy(W.v).normalize();
        d.copy(W.rel).normalize();
        const hit = wallAt(c, way, go + 6);
        W.p.addScaledVector(W.v, dt);
        if (hit || hooped(W.p)) {
          shots.contact(W.p, u.copy(way).negate(), way, undefined, 3, 1);
          for (let i = 0; i < 4; i++) shed1(W.p, u, W.v.multiplyScalar(0), 1, 1.2);
          Object.assign(W, { out: 4, t: -0.5 });
          say('bump', f, 90);
          continue;
        }
        // (its whole length goes by him)
        const near = lineNear(S.p, a.copy(c).add(S.p).sub(S.was), W.p);
        way.copy(d); // (as he sees it come)
        if (near < 4.6 && !W.met) { W.met = true; if (hurt(11, c, 'blade')) shots.contact(a.copy(S.p).addScaledVector(way, -1.2), u.copy(way).negate(), way, S.v, 1.1, 1);
          // (and it glances off him: up, to a side, and back)
          if (!S.slip) {
            bx.crossVectors(way, UP).normalize().multiplyScalar(W.i % 2 ? 0.8 : -0.8).addScaledVector(UP, 0.7).addScaledVector(way, -0.5);
            W.p.addScaledVector(way, Math.min(0, a.subVectors(S.p, W.p).dot(way)) - 2);
            W.v.copy(bx).setLength(W.pace * 0.7);
            Object.assign(W, { out: 4, t: 0 });
          }
        } else if (near < 16 && !W.told) { W.told = true; say('near', { p: W.p }); }
        aim1 = way;
        glow.put(1, a.copy(W.p).addScaledVector(way, -44), b.copy(W.p).addScaledVector(way, 20), 1.7, 0.75 * ramp(W.p.distanceTo(eye1), 18, 90));
        if (W.due < -0.7 || W.p.distanceTo(C) > RAD - 24) { if (W.p.distanceTo(C) > RAD - 24) rippleNet(W.p); Object.assign(W, { out: 4, t: 0 }); }
      } else if (W.out === 4) {
        if (W.t < 0) continue;
        a.set(...HANGH).applyQuaternion(f.q).multiplyScalar(f.K.tall).add(f.p).sub(W.p);
        const l = a.length();
        W.v.lerp(a.multiplyScalar((220 + 280 * Math.min(1, W.t)) / Math.max(l, 1)), damp(6, dt));
        W.p.addScaledVector(W.v, dt);
        aim1 = bx.copy(W.v).normalize();
        if (l < 14 + W.v.length() * dt) { W.out = 0; W.home = 0.35; f.g.add(m); m.quaternion.identity(); m.position.copy(m.userData.home); continue; }
      } else {
        // (broken: it turns over and goes out; and it is a while before there is another)
        W.p.addScaledVector(W.v, dt);
        m.quaternion.premultiply(bq.setFromAxisAngle(a.set(W.i % 3 - 1, 1, 0.3).normalize(), 9 * dt));
        m.position.copy(W.p);
        m.scale.setScalar(Math.max(1e-3, f.K.tall * W.long * (1 - ramp(W.t, 0.25, 0.9))));
        if (W.t > 0.9) { W.out = 0; W.home = 0; W.wait = 7; f.g.add(m); m.quaternion.identity(); }
        continue;
      }
      if (aim1) { bq.setFromUnitVectors(bx.set(W.side, 0, 0), aim1); if (W.out === 3) bq.multiply(qa.setFromAxisAngle(bx.set(1, 0, 0), W.t * 22 * W.side)); m.quaternion.slerp(bq, W.out === 3 ? 1 : damp(7, dt)); }
      // (right before the eye it would be all there is to see)
      const size1 = f.K.tall * W.long * mix(0.12, 1, ramp(W.p.distanceTo(eye1), 9, 34));
      m.position.copy(W.p).addScaledVector(bx.set(W.side, 0, 0).applyQuaternion(m.quaternion), W.out < 4 ? -0.45 * size1 : 0);
      m.scale.setScalar(size1);
      if (W.out < 3) { const hot = W.out === 2 ? 0.4 + 0.6 * clamp01(W.heat || 0) : 0.25; glow.put(4, W.p, W.p, 5 + 4 * hot, 0.5 * hot + W.hot); if (W.heat > 0.05) glow.put(2, W.p, a.copy(W.p).addScaledVector(aim1, 500 * W.heat), 0.4, 0.6 * W.heat); }
    }
  }
  const HANGH = [0, 0.05, -0.255];
  const lineNear = (p, x, y) => { u.subVectors(y, x); const l2 = u.lengthSq(), k = l2 > 0 ? clamp01(nx.subVectors(p, x).dot(u) / l2) : 0; return nx.copy(x).addScaledVector(u, k).distanceTo(p); };

  function rule(f, dt) {
    const K = f.K, left = f.hp / f.max, ph = left > 0.66 ? 0 : left > 0.33 ? 1 : 2, haste = 1 + 0.18 * ph, t = time.value;
    f.t += dt;
    f.bare = Math.max(0, f.bare - dt);
    f.shield += ((G.link > 0 ? 1 : 0) - f.shield) * damp(G.link > 0 ? 4 : 14, dt);
    if (f.mode === 'rise') {
      // (piece by piece, out of what the middle is made of: see poseZero)
      // (going on, he takes it along: it is before him that it comes together)
      if (f.t < 4.6) { nest(want); f.v.subVectors(want, f.p).multiplyScalar(1.5); const v1 = f.v.length(), v2 = 460 * (1 - ramp(f.t, 3.4, 4.6)); if (v1 > v2) f.v.multiplyScalar(v2 / v1); } else f.v.multiplyScalar(1 - damp(4, dt));
      f.p.addScaledVector(f.v, dt);
      solid(f.p, 30 * SIZE, n1, true);
      f.hold = f.t > 4.0 ? 'burst' : 'link';
      if (f.t > 4.0 && !f.up1) { f.up1 = true; shock(f.p, 0, 400); say('roar', f); }
      if (f.t > 5.2) { f.up1 = false; f.mode = 'roam'; f.t = 0; f.cool = 0.5; f.hold = 'idle'; }
      return;
    }
    if (ph > G.phase) {
      G.phase = ph;
      for (const B of beams) B.on = 0;
      Object.assign(f, { bare: 0, mode: 'roam', act: '', t: 0, cool: 1.5, n: 0, hold: 'burst' });
      shock(f.p, 0, 380);
      say('phase', ph);
      if (ph === 1) link(f); else {
        // (its plates go, and its face)
        strip(f, ['guardL', 'guardR', 'mask', 'petal1', 'petal4']);
        for (let i = 0; i < (low ? 1 : 2); i++) call('scout', spot(310, i, 2));
      }
    }
    if (f.hold === 'burst' && f.mode === 'roam' && f.t > 0.8) f.hold = 'idle';
    // where it would be: it keeps its distance, wherever he goes, and lets him come round to it; it
    // is not to be chased in circles. Fed, it stays where it is
    a.subVectors(f.p, S.p).normalize();
    const AWAY = 300, off1 = Math.acos(clamp(a.dot(S.F), -1, 1)), over = (f.over = off1 > (S.soft ? 0.42 : 0.7) ? (f.over || 0) + dt : 0); // (a phone, upright, shows less to either side)
    if (over > 0.7) a.lerp(S.F, 0.88).normalize(); // (he does not find it: it comes to where he looks)
    {
      want.copy(S.p).addScaledVector(a, AWAY).addScaledVector(S.Rt, 60 * Math.sin(t * 0.41)).addScaledVector(UP, 34 * Math.sin(t * 0.47));
      b.subVectors(want, C);
      // (never with its back to the net: from there it comes round to the middle's side of him)
      if (b.length() > RAD - 340) { c.copy(b).multiplyScalar(-1 / b.length()); want.copy(S.p).addScaledVector(a.lerp(c, 0.8).normalize(), AWAY); b.subVectors(want, C); if (b.length() > RAD - 240) want.copy(C).addScaledVector(b, (RAD - 240) / b.length()); }
      if (want.distanceTo(C) < KEEP + 40) { b.subVectors(want, C); want.copy(C).addScaledVector(b, (KEEP + 60) / Math.max(1, b.length())); }
      round(f.p, want, KEEP + 34);
    }
    way.subVectors(want, f.p);
    const l = way.length(), top = K.pace + Math.min(S.v.length(), 340);
    way.multiplyScalar(Math.min(top, l * 1.5) / Math.max(l, 1));
    if (G.link > 0) way.multiplyScalar(0.8);
    way.addScaledVector(S.v, 0.85 * clamp01(l / 60 - 0.1) * (a.subVectors(want, f.p).dot(S.v) > 0 ? 1 : 0));
    shy(f, 34, 6);
    b.subVectors(f.p, S.p);
    const far = b.length();
    let pull = K.pull;
    f.load = 0;
    if (f.mode !== 'fire' || f.act !== 'ram') f.blow = null;
    if (f.mode === 'roam') {
      // (nothing of it comes from where he cannot see it: out of his sight it waits, and comes round
      // to it; kept waiting for long, it only shoots)
      const unseen = off1 > (S.soft ? 0.40 : 0.62);
      if (f.t > f.cool && far < K.far && (!unseen || f.t > f.cool + 4.5)) {
        const L = G.link > 0 ? ['fan', 'blades'] : ACTS[ph];
        f.act = unseen ? 'fan' : L[f.n++ % L.length];
        // (too near to it, for too long: that is what the shock is for)
        if (ph > 0 && !(G.link > 0) && !unseen && far < 160 && f.act !== 'shock' && f.last !== 'shock') { f.act = 'shock'; f.n--; }
        f.last = f.act;
        f.mode = 'aim';
        f.t = 0;
        f.tell = TELL[f.act] / (0.92 + 0.08 * haste);
        f.hold = { ring: 'ring', ram: 'ram', shock: 'curl' }[f.act] || f.act;
        beam.dir.subVectors(S.p, f.p).normalize();
        if (f.act === 'blades') loose(f, G.link > 0 ? 2 : low ? 3 : [3, 4, 6][ph]);
        say('tell', f);
      }
    } else if (f.mode === 'aim') {
      f.load = clamp01(f.t / f.tell);
      way.multiplyScalar(f.act === 'fan' ? 0.7 : 0.35);
      if (f.act === 'beam' || f.act === 'ram' || f.act === 'cross') beam.dir.lerp(a.subVectors(S.p, f.p).normalize(), damp(f.t < f.tell - 0.28 ? 7 : 0.6, dt)).normalize();
      if (f.t > f.tell) {
        f.mode = 'fire';
        f.t = 0;
        f.shots = 0;
        if (f.act === 'beam') { beam.on = 1; say('beam', f); }
        if (f.act === 'cross') { beams[1].on = beams[2].on = 1; f.tip = R() * TAU; say('beam', f); }
        if (f.act === 'ram') { const T = 1.05 * (S.soft ? 1.1 : 1); f.blow = { p: f.p, v: new V3(), rel: new V3(), T, due: T, let: false, hit: false }; say('ram', f); }
        if (f.act === 'shock') { f.hold = 'burst'; shock(f.p, 13); f.kick = 1; say('shock', f); }
      }
    } else if (f.mode === 'fire') {
      f.load = 1;
      let done = false, open1 = 2.4;
      if (f.act === 'fan') {
        // (a row of them, across him, or up and down, or aslant: each one opens as it comes)
        const n = 2 + ph, every = 0.82, m = low ? 5 : 7;
        while (f.shots < n && f.t >= f.shots * every) {
          const q = [0, Math.PI / 2, 0.7, -0.7][(f.shots + f.n) % 4];
          a.copy(S.Rt).multiplyScalar(Math.cos(q)).addScaledVector(S.Up, Math.sin(q));
          for (let i = 0; i < m; i++) { const k = i - (m - 1) / 2; muzzle(f, k < 0 ? -1 : k > 0 ? 1 : f.shots % 2 ? 1 : -1, mz); throwAt(f, mz, K.shot[0] / (0.9 + 0.1 * haste) * (S.soft ? 1.12 : 1), K.shot[1], k ? 0.95 : 1.4, k ? a.clone().multiplyScalar(k * 11) : null); }
          f.shots++;
          f.kick = 1;
          say('shot', f);
        }
        done = f.t > n * every + 0.1;
        open1 = 2.0;
      } else if (f.act === 'ring') {
        const n = 2 + (ph > 1 ? 1 : 0), every = 0.95;
        way.multiplyScalar(0.2);
        while (f.shots < n && f.t >= f.shots * every) {
          // (off the ring behind it: that is where they come from)
          // (it closes round him as it comes, and there is one in the middle of it)
          const m = low ? 12 : 18, T = 1.15 / (0.9 + 0.1 * haste) * (S.soft ? 1.1 : 1);
          lead.subVectors(S.p, f.p).normalize();
          a.crossVectors(lead, UP).normalize();
          c.crossVectors(a, lead);
          for (let i = 0; i < m; i++) { const q = ((i + 0.5 * (f.shots % 2)) / m) * TAU; v0.copy(a).multiplyScalar(Math.cos(q)).addScaledVector(c, Math.sin(q)); throwAt(f, mz.copy(f.p).addScaledVector(v0, 34 * SIZE), T, 9, 1.0, v0.clone().multiplyScalar(13)); }
          throwAt(f, mz.copy(f.p).addScaledVector(f.f, 12), T, 11, 1.9);
          f.shots++;
          f.kick = 1;
          say('shot', f);
        }
        done = f.t > n * every;
      } else if (f.act === 'blades') {
        way.multiplyScalar(0.4);
        const every = 0.80 / (0.8 + 0.2 * haste), two = ph > 1 && !low ? 2 : 1, L = f.flock, turns = Math.ceil(L.length / two);
        f.hold = f.t % every < every * 0.55 && f.shots ? 'throw' : 'blades';
        L.forEach((W, i) => { W.heat = W.out === 2 ? clamp01(1 - ((Math.floor(i / two) + 0.6) * every - f.t) / 0.5) : 0; });
        while (f.shots < turns && f.t >= (f.shots + 0.6) * every) {
          for (let j = 0; j < two; j++) {
            const W = L[f.shots * two + j];
            if (!W || W.out > 2) continue;
            const T = 0.86 / (0.9 + 0.1 * haste) * (S.soft ? 1.12 : 1);
            W.pace = Math.max(200, W.p.distanceTo(S.p) / T);
            Object.assign(W, { out: 3, t: 0, met: false, told: false, heat: 0, T, due: T, let: false, lost: false, rel: W.rel || new V3() });
            f.hand = W.side;
            say('throw', W);
          }
          f.shots++;
        }
        done = f.t > (turns + 0.6) * every + 0.45;
        open1 = 2.4;
      } else if (f.act === 'shock') {
        way.multiplyScalar(0.1);
        done = f.t > 0.9;
        open1 = 2.4;
      } else if (f.act === 'beam') {
        way.multiplyScalar(0.15);
        // (it follows him, no faster than he can get out from under it)
        const turn = (0.21 + 0.06 * ph) * (S.soft ? 0.75 : 1), to = a.subVectors(S.p, f.p).normalize(), off = Math.acos(clamp(beam.dir.dot(to), -1, 1));
        if (off > 1e-4) beam.dir.lerp(to, Math.min(1, (turn * dt) / off)).normalize();
        done = f.t > 1.7;
        if (done) beam.on = 0;
        open1 = 2.8;
      } else if (f.act === 'cross') {
        // (two of them, out of its hands: they close on him like shears, and once more)
        way.multiplyScalar(0.12);
        const to = a.subVectors(S.p, f.p).normalize(), off = Math.acos(clamp(beam.dir.dot(to), -1, 1)), T1 = 3.0;
        if (off > 1e-4) beam.dir.lerp(to, Math.min(1, (0.26 * (S.soft ? 0.7 : 1) * dt) / off)).normalize();
        const q = f.t / T1, wide = 0.40 * Math.pow(Math.abs(Math.cos(q * TAU * 0.75)), 1.2) + 0.012;
        f.tip += 0.45 * dt;
        a.crossVectors(beam.dir, UP).normalize();
        c.crossVectors(a, beam.dir);
        for (const side of [1, -1]) {
          const B = beams[side > 0 ? 1 : 2];
          palm(f, side, B.from);
          B.to.copy(f.p).addScaledVector(beam.dir, 200).addScaledVector(a, Math.cos(f.tip) * wide * 200 * side).addScaledVector(c, Math.sin(f.tip) * wide * 200 * side);
          B.dir.subVectors(B.to, B.from).normalize();
        }
        done = f.t > T1;
        if (done) beams[1].on = beams[2].on = 0;
        open1 = 3.0;
      } else {
        const B = f.blow;
        close1(B, dt, 0.28, 1.7);
        if (B.let && !B.gone) { B.gone = true; B.v.setLength(Math.max(420, B.v.length())); }
        f.v.copy(B.v);
        // (gone by, it ran itself into something: that is the best there is)
        steer(f, dt, d.copy(f.v), 2e3, 1);
        if (f.met > 130) { f.blow = null; stun(f, 4.4); shots.puff(2, f.p, f.v, 20, 110, 0.7); say('slam', f); steer(f, dt, way.set(0, 0, 0), top, 300); return; }
        open1 = 1.8;
        if (B.due > -0.55) return;
        done = true;
        f.blow = null;
        f.v.setLength(Math.min(f.v.length(), 400));
      }
      if (done) { f.mode = 'rest'; f.t = 0; f.bare = G.link > 0 ? 0.01 : open1 / (0.9 + 0.1 * haste); if (!(G.link > 0)) say('bare', f); }
    } else if (f.mode === 'rest') {
      f.hold = G.link > 0 ? 'link' : 'rest';
      way.multiplyScalar(f.act === 'stun' ? 0.05 : 0.3);
      if (f.bare <= 0) { f.mode = 'roam'; f.act = ''; f.t = 0; f.hold = G.link > 0 ? 'link' : 'idle'; f.cool = (G.link > 0 ? 1.5 : K.rest / haste) * (1 - 0.08 * G.flow); }
    }
    if (G.link > 0 && f.mode === 'roam' && f.hold === 'idle') f.hold = 'link';
    // (whatever it is at, it does not let him run into it: it gives way, and keeps him before its guns)
    if (far < 185 && f.act !== 'ram') { way.addScaledVector(b, ((185 - far) / Math.max(far, 1)) * 6); pull = Math.max(pull, 620); }
    steer(f, dt, way, f.act === 'ram' && f.mode === 'fire' ? 480 : Math.max(top, 210 + S.v.length()), pull);
  }
  // (where its cannon ends)
  const palm = (f, side, o) => (side > 0 ? f.P.foreL : f.P.foreR).localToWorld(o.set(...MOUTH));
  // Which side of him there is less coming: 1 his right, -1 his left.
  function clearer(Rt) {
    let k = 0;
    for (const o of G.threats) { b.subVectors(o.p, S.p); k -= (b.dot(Rt) / Math.max(1, b.length())) * (1.4 - o.due); }
    return Math.abs(k) < 0.04 ? (R() < 0.5 ? -1 : 1) : Math.sign(k);
  }

  // ---------- how they look doing it ----------
  const loc = new V3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), x3 = new V3(), y3 = new V3(), z3 = new V3(), DOWN = new V3(0, -1, 0);
  function pose(f, dt, eye) {
    const P = f.P, K = f.K, T1 = K.tall, t = time.value + f.seed, F4 = f.U.uFoe.value;
    f.hurt *= 1 - damp(9, dt);
    f.kick = (f.kick || 0) * (1 - damp(11, dt));
    F4.set(calm.value, f.hurt * (f.kind === 'boss' ? 0.08 : 0.24), f.load * (0.6 + 0.4 * Math.sin(t * 50)) + (f.bare > 0 ? 0.25 + 0.15 * Math.sin(t * 9) : 0), F4.w);
    if (f.kind === 'relay' && f.mode !== 'die') { poseRelay(f, dt); wear(f, dt); return; }
    if (f.mode === 'die') {
      // (it comes apart, and what is left of it goes out)
      f.t += dt;
      f.p.addScaledVector(f.v, dt);
      f.v.multiplyScalar(1 - damp(0.7, dt));
      F4.w = ramp(f.t, 0.1, 0.9);
      f.U.uGhost.value = ramp(f.t, 1.1, 2.2);
      for (const n in P) {
        const m = P[n], D = m.userData;
        if (D.lost) continue;
        m.position.addScaledVector(D.v, dt);
        m.quaternion.premultiply(qa.setFromAxisAngle(a.copy(D.w).normalize(), D.w.length() * dt));
      }
      f.g.position.copy(f.p);
      wear(f, dt);
      if (f.kind === 'boss') { dome.m.visible = false; dome.k = 0; }
      return;
    }
    f.U.uGhost.value = f.mode === 'in' ? 1 - ramp(f.t, 0.0, 0.85) : 0;
    // its body lies along the way it goes, as far as it is going; its face to him
    const v = f.v.length(), k = clamp(v / 210, 0, 1.25);
    y3.copy(UP).addScaledVector(f.v, (k * (f.kind === 'boss' ? 0.55 : 1.05)) / Math.max(v, 1)).addScaledVector(f.acc, f.kind === 'boss' ? 0.0004 : 0.0011).normalize();
    f.up.lerp(y3, damp(7, dt)).normalize();
    z3.subVectors(S.p, f.p).normalize();
    f.f.lerp(z3, damp(f.kind === 'boss' ? 3.4 : 8, dt)).normalize();
    z3.copy(f.f).addScaledVector(f.up, -f.f.dot(f.up));
    if (z3.lengthSq() < 1e-3) z3.copy(S.F).negate();
    z3.normalize();
    x3.crossVectors(f.up, z3);
    f.q.setFromRotationMatrix(m1.makeBasis(x3, f.up, z3));
    f.spin = (f.spin || 0) * (1 - damp(4.2, dt));
    if (Math.abs(f.spin) > 0.01) f.q.multiply(qa.setFromAxisAngle(UP, f.spin));
    f.g.position.copy(f.p);
    // (what the shots do to it: thrown round, and back, on a spring)
    f.jv.addScaledVector(f.ja, -190 * dt).multiplyScalar(1 - damp(11, dt));
    f.ja.addScaledVector(f.jv, dt).clampLength(0, 0.62);
    const j1 = f.ja.length();
    f.g.quaternion.copy(f.q);
    if (j1 > 0.002) f.g.quaternion.premultiply(q0.setFromAxisAngle(v0.copy(f.ja).divideScalar(j1), j1));
    f.g.scale.setScalar(T1 * (f.mode === 'in' ? mix(0.7, 1, ramp(f.t, 0, 0.8)) : f.mode === 'rise' ? 1 : 1));
    if (f.kind === 'boss') { poseZero(f, dt, k, eye); wear(f, dt); return; }
    qb.copy(f.q).invert();
    // the head keeps to him
    loc.subVectors(S.p, f.p).normalize().applyQuaternion(qb);
    e1.set(clamp(-Math.asin(clamp(loc.y, -1, 1)), -0.75, 0.6), clamp(Math.atan2(loc.x, loc.z), -0.9, 0.9), 0.05 * Math.sin(t * 1.7) + 0.5 * f.hurt * f.side, 'YXZ');
    P.head.quaternion.slerp(qa.setFromEuler(e1), damp(12, dt));
    P.head.position.copy(P.head.userData.home).addScaledVector(DOWN, 0.02 * f.hurt);
    // the arms: swept back in flight; up, and at him, to fire
    const armed = f.mode === 'aim' || f.mode === 'fire' ? 1 : 0; // (at him itself: both of them out ahead, all the way)
    f.arms += (armed - f.arms) * damp(armed ? 13 : 5, dt);
    for (const [m, side] of [[P.armL, 1], [P.armR, -1]]) {
      const sway = 0.06 * Math.sin(t * 2.1 + side);
      qa.setFromEuler(e1.set(0.30 + 0.75 * clamp01(k) + sway, 0, side * (0.30 + 0.16 * clamp01(k) + sway), 'XYZ'));
      if (f.arms > 0.01) {
        const one = f.kind === 'guard' && side > 0 ? 0.25 : 1; // (its wall stays up)
        loc.copy(m.userData.home).applyQuaternion(f.q).multiplyScalar(T1).add(f.p);
        y3.subVectors(S.p, loc).normalize().applyQuaternion(qb);
        y3.x += side * 0.10;
        qa.slerp(qb.setFromUnitVectors(DOWN, y3.normalize()), smooth(f.arms) * one);
        qb.copy(f.q).invert();
      }
      m.quaternion.slerp(qa, damp(18, dt));
      m.position.copy(m.userData.home);
      if (f.arms > 0.3) m.position.z -= 0.03 * f.kick;
    }
    // the legs trail after
    loc.copy(f.acc).applyQuaternion(qb).multiplyScalar(f.kind === 'boss' ? 0.0010 : 0.0014);
    for (const [m, side] of [[P.legL, 1], [P.legR, -1]]) {
      e1.set(clamp(loc.z, -0.5, 0.5) + 0.10 + 0.07 * Math.sin(t * 1.5 + side), 0, clamp(-loc.x, -0.35, 0.35) + side * (0.07 + 0.03 * Math.sin(t * 1.1)), 'XYZ');
      m.quaternion.slerp(qa.setFromEuler(e1), damp(7, dt));
    }
    // its boots, alight
    f.thrust += (clamp(0.5 + f.acc.length() / f.K.pull * 0.8, 0.4, 1.6) - f.thrust) * damp(8, dt);
    if (f.U.uGhost.value < 0.5) for (const m of [P.legL, P.legR]) {
      loc.set(0, -0.302, 0.0).applyQuaternion(m.quaternion).add(m.position);
      y3.copy(loc).applyQuaternion(f.q).multiplyScalar(f.g.scale.x).add(f.p);
      z3.set(0, -1, -0.12).applyQuaternion(m.quaternion).applyQuaternion(f.q).multiplyScalar(T1 * (0.42 + 0.55 * f.thrust) * (0.92 + 0.08 * Math.sin(t * 61))).add(y3);
      glow.put(0, y3, z3, T1 * 0.075, 0.9 + 0.4 * f.thrust);
    }
    const far = f.p.distanceTo(eye);
    if (f.load > 0.02 && f.kind !== 'boss') for (const side of f.kind === 'guard' ? [-1] : [-1, 1]) { muzzle(f, side, mz); glow.put(4, mz, mz, T1 * (0.12 + 0.24 * f.load) * (0.85 + 0.15 * Math.sin(t * 70)), 0.4 + 0.9 * f.load); }
    // (and along where: thin at first, and hard as it is about to)
    if (f.mode === 'aim' && f.arms > 0.4) { muzzle(f, f.kind === 'guard' || f.act !== 'dive' ? -1 : 1, mz); if (f.act === 'dive') mz.copy(f.p); y3.subVectors(S.p, mz); glow.put(2, mz, z3.copy(mz).addScaledVector(y3, 1 - Math.min(0.5, 9 / Math.max(1, y3.length()))), 0.16 + 0.34 * f.load * f.load, 0.15 + 0.75 * f.load * f.load); }
    // (its eyes, from afar; and what of it is seen: fewer corners, the farther)
    P.head.getWorldPosition(y3);
    if (far > 60 && f.U.uGhost.value < 0.4) { y3.set(0, 0.165, 0.24).applyQuaternion(P.head.quaternion).add(P.head.position).applyQuaternion(f.q).multiplyScalar(T1).add(f.p); const facing = clamp01(a.subVectors(eye, f.p).normalize().dot(f.f) * 1.6); glow.put(4, y3, y3, T1 * 0.16, 0.34 * facing); }
    const near = far < T1 * (f.near ? 15 : 13);
    if (near !== f.near) { f.near = near; for (const n in P) P[n].geometry = P[n].userData[near ? 'near' : 'far']; }
    f.g.updateMatrixWorld(true);
    wear(f, dt);
  }

  // The one they answer to: how it is put together, piece by piece, and how it holds itself.
  const p3 = new V3(), begun = {}, eyes2 = { 1: new V3(), '-1': new V3() };
  function poseZero(f, dt, k, eye) {
    const P = f.P, K = f.K, T1 = K.tall, t = time.value;
    loc.subVectors(S.p, f.p).normalize().applyQuaternion(qb.copy(f.q).invert());
    const look1 = p3.copy(loc);
    loc.copy(f.acc).applyQuaternion(qb).multiplyScalar(0.0010);
    const hot = f.mode === 'aim' || f.mode === 'fire';
    // (its cannons look at him as they load, and along what comes out of them)
    let point = null;
    if (hot && (f.act === 'fan' || (f.act === 'cross' && f.mode === 'fire'))) {
      point = eyes2;
      for (const side of [-1, 1]) {
        if (f.act === 'cross') point[side].copy(beams[side > 0 ? 1 : 2].dir).applyQuaternion(qb); else point[side].subVectors(S.p, f.p).applyQuaternion(qb).divideScalar(T1).sub(a.set(side * 0.46, -0.05, 0.05));
      }
    }
    carry(f, dt, { point, hold: f.hold || 'idle', look: look1, k: clamp01(k) * (f.act === 'ram' ? 1 : 0.6), push: loc, t: t + f.seed, spin: 0.35 + (hot ? 4.5 * f.load : 0) + (G.link > 0 ? 1.6 : 0) + 0.5 * G.phase, shiver: f.mode === 'fire' && (f.act === 'beam' || f.act === 'cross') ? 0.05 : 0.10 * f.hurt, haste: f.act === 'ram' ? 1.5 : 1 });
    f.g.scale.setScalar(T1);
    if (f.mode === 'rise') {
      // (each from where it was, among the plates of the middle, to where it hangs)
      f.g.updateMatrixWorld(true);
      order.forEach((n, i) => {
        const m = P[n], D = m.userData, t0 = 0.35 + 0.165 * i, e = clamp01((f.t - t0) / 0.95);
        m.visible = e > 0;
        if (n === 'head') P.mask.visible = e > 0;
        if (e >= 1) { if (f.locks <= i) { f.locks = i + 1; m.getWorldPosition(p3); shots.puff(0, p3, w.set(0, 0, 0), 3, 13, 0.16); shots.shower(p3, null, low ? 5 : 14, 60, 0.11); say('lock', f, i, p3); } return; }
        if (!e) { begun[n] = null; return; }
        if (!begun[n]) {
          a.subVectors(f.p, C).normalize();
          begun[n] = { p: new V3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(1.3).add(a).normalize().multiplyScalar(ARENA.core * 1.5).add(C), q: new THREE.Quaternion(R() - 0.5, R() - 0.5, R() - 0.5, R() - 0.5).normalize(), side: (R() - 0.5) * 90 };
        }
        const B = begun[n], go = e * e * (3 - 2 * e);
        p3.copy(B.p);
        f.g.worldToLocal(p3);
        p3.lerp(m.position, go).addScaledVector(a.set(0, 1, 0.3), (B.side / T1) * Math.sin(Math.PI * go));
        m.position.copy(p3);
        m.quaternion.slerp(B.q, 1 - go);
        m.getWorldPosition(a);
        f.g.localToWorld(p3);
        glow.put(1, p3.clone().lerp(B.p, 0.10 * Math.sin(Math.PI * go)), p3, 2.6, 0.9 * Math.sin(Math.PI * go));
      });
      // (and what runs from the middle to it meanwhile)
      if (f.t < 4.0) for (let i = 0; i < 3; i++) arc(p3.subVectors(f.p, C).normalize().multiplyScalar(HEARTR).add(C), f.p, 26, 0.5 + 0.6 * R());
    }
    f.g.updateMatrixWorld(true);
    // its engine
    f.thrust += (clamp(0.55 + f.acc.length() / K.pull * 0.8, 0.45, 1.7) - f.thrust) * damp(8, dt);
    if (f.mode !== 'rise' || f.t > 3.6) {
      const flick = 0.92 + 0.08 * Math.sin(t * 61);
      // (one engine, and that a great one: a wide flame, a white one down the middle of that, and
      // the knots in it, nearer each other the less it pushes; and what it throws off)
      const E = P.boost, push1 = f.thrust * (f.act === 'ram' && f.mode === 'fire' ? 1.7 : 1), long = (0.62 + 0.72 * push1) * flick, hiss = 0.94 + 0.06 * Math.sin(t * 83);
      const along = (l, o) => E.localToWorld(o.set(FIRE[0], FIRE[1] - l, FIRE[2]));
      // (each of them starts as far before its beginning as it is wide)
      along(0.21, y3); along(long, z3); glow.put(0, y3, z3, T1 * 0.30 * hiss, 0.60 + 0.25 * push1);
      along(0.065, y3); along(long * 0.80, z3); glow.put(0, y3, z3, T1 * 0.155, 1.0 + 0.5 * push1);
      along(-0.02, y3); along(long * 0.55, z3); glow.put(0, y3, z3, T1 * 0.070, 1.6);
      for (let i = 0; i < 4; i++) { along(0.10 + (0.115 + 0.055 * push1) * i, y3); glow.put(4, y3, y3, T1 * (0.115 - 0.019 * i) * hiss, (0.75 - 0.15 * i) * Math.min(1.2, push1)); }
      for (let i = 0; i < 6; i++) { const q = i * 1.047 + t * 2.1, u1 = (t * 1.9 + i * 0.37) % 1, r = 0.10 + 0.16 * u1; E.localToWorld(y3.set(Math.cos(q) * r, FIRE[1] - long * (0.15 + 0.75 * u1), Math.sin(q) * r)); E.localToWorld(z3.set(Math.cos(q) * (r + 0.03), FIRE[1] - long * (0.27 + 0.75 * u1), Math.sin(q) * (r + 0.03))); glow.put(1, z3, y3, T1 * 0.016, 1.4 * (1 - u1)); }
      // its eyes
      P.head.localToWorld(y3.set(0, 0.092, 0.165));
      const facing = clamp01(a.subVectors(eye, f.p).normalize().dot(f.f) * 1.6);
      glow.put(4, y3, y3, T1 * 0.13, (0.30 + 0.35 * (P.mask.userData.lost ? 1 : 0)) * facing);
      // its cannons, its heart: whichever it is loading
      const s = T1 * (0.08 + 0.16 * f.load) * (0.9 + 0.1 * Math.sin(t * 70));
      if (hot && (f.act === 'fan' || f.act === 'cross')) for (const side of [-1, 1]) {
        muzzle(f, side, mz);
        glow.put(4, mz, mz, s * 1.05, 0.35 + 0.75 * f.load);
        // (what it draws in from round it, before)
        if (f.mode === 'aim') for (let i = 0; i < 7; i++) { const q = i * 2.399 + side, u1 = (t * 2.3 + i / 7) % 1, r = T1 * 0.42 * (1 - u1); y3.set(Math.cos(q) * Math.sin(i * 1.7 + 1), Math.sin(q), Math.cos(q) * Math.cos(i * 1.7 + 1)); z3.copy(mz).addScaledVector(y3, r * 1.28); y3.multiplyScalar(r).add(mz); glow.put(1, z3, y3, T1 * 0.020, 1.3 * f.load * u1); }
      }
      if (hot && (f.act === 'ring' || f.act === 'blades')) for (const side of [-1, 1]) { palm(f, side, y3); glow.put(4, y3, y3, s * 0.9, 0.4 + 0.7 * f.load); }
      if (hot && f.act === 'ring') for (let i = 0; i < 6; i++) { P.halo.localToWorld(y3.set(Math.cos((i / 6) * TAU) * 0.55, Math.sin((i / 6) * TAU) * 0.55, 0.09)); glow.put(4, y3, y3, s * 0.8, 0.3 + f.load); }
      if (hot && f.act === 'shock') { glow.put(4, f.p, f.p, s * 2.2, 0.7 * f.load); for (let i = 0; i < 2; i++) arc(f.p, p3.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(T1 * 0.9).add(f.p), 7, f.load); }
      if (f.doors > 0.25 && !f.gone) { f.g.localToWorld(y3.set(...HEART)); glow.put(4, y3, y3, T1 * (0.20 + 0.04 * Math.sin(t * 17)) * f.doors, (f.bare > 0 ? 0.9 : 0.5) * f.doors); if (f.act === 'stun' && R() < 0.5) arc(y3, p3.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(T1).add(f.p), 6, 0.9); }
      // (hurt as it is, it burns)
      if (G.phase > 1 && R() < 9 * dt) { f.g.localToWorld(y3.set((R() < 0.5 ? -1 : 1) * 0.27, 0.10, 0)); shots.shower(y3, null, 4, 40, 0.10, f.v); shots.puff(1, y3, a.copy(f.v).multiplyScalar(0.4), 3, 9, 1.1); }
    }
    // its shield, and what feeds that
    dome.k += ((G.link > 0 && !f.gone ? 1 : 0) - dome.k) * damp(G.link > 0 ? 3 : 12, dt);
    dome.m.visible = dome.k > 0.01;
    dome.m.position.copy(f.p);
    dome.m.scale.setScalar(SHIELD * (0.7 + 0.3 * dome.k));
    dome.U.uK.value = dome.k;
    if (G.link > 0) for (const o of foes) if (o.kind === 'relay' && !o.gone && o.mode === 'on') { a.subVectors(f.p, o.p).normalize(); p3.copy(f.p).addScaledVector(a, -SHIELD); glow.put(3, o.p, p3, 1.0 + 0.3 * Math.sin(t * 31 + o.seed), 0.55); arc(o.p, p3, 6, 0.7); }
  }
  // a crooked line of light from here to there, another each time it is asked for
  const a1 = new V3(), a2 = new V3(), a3 = new V3();
  function arc(p, q, wide, k) {
    const n = low ? 4 : 7;
    a1.copy(p);
    a3.subVectors(q, p);
    for (let i = 1; i <= n; i++) {
      a2.copy(p).addScaledVector(a3, i / n);
      if (i < n) a2.x += (R() - 0.5) * wide, a2.y += (R() - 0.5) * wide, a2.z += (R() - 0.5) * wide;
      glow.put(3, a1, a2, 0.55, k * 0.6);
      a1.copy(a2);
    }
  }
  function poseRelay(f, dt) {
    const t = time.value;
    f.U.uGhost.value = f.mode === 'in' ? 1 - ramp(f.t, 0, 0.8) : 0;
    f.g.position.copy(f.p);
    f.g.quaternion.setFromEuler(e1.set(0.25 * Math.sin(t * 0.7 + f.seed), t * 1.6 + f.seed, 0.25 * Math.cos(t * 0.6 + f.seed)));
    f.g.scale.setScalar(f.K.tall);
    glow.put(4, f.p, f.p, 13 + 2 * Math.sin(t * 8 + f.seed), 0.6);
  }
  // The places it was hit in, wherever they are by now; and, badly hurt, the smoke it trails.
  function wear(f, dt) {
    const U1 = f.U.uMark.value;
    f.marks.forEach((M, i) => { const age = time.value - M.t; if (age > 2.4 || !M.m) { U1[i].w = -1; return; } a.copy(M.l); M.m.localToWorld(a); U1[i].set(a.x, a.y, a.z, age); });
    if (f.gone || f.kind === 'boss' || f.kind === 'relay' || f.hp > f.max * 0.45) return;
    if ((f.smoke = (f.smoke || 0) - dt) > 0) return;
    f.smoke = low ? 0.16 : 0.09;
    b.set((R() - 0.5) * 0.2, 0.1 * R(), -0.12).applyQuaternion(f.q).multiplyScalar(f.K.tall).add(f.p);
    shots.puff(1, b, a.copy(f.v).multiplyScalar(0.35), f.K.tall * 0.05, f.K.tall * 0.24, 0.8);
    if (R() < 0.35) shots.shower(b, null, 3, 26, 0.06, f.v);
  }

  // ---------- a moment ----------
  // I: { on: flown by hand and about, p, v, F, R, U, aim, eye, aspect, h, guard, armour, soft, dash, nova }
  let k1 = 0;
  function step(dt, I) {
    const far = I.p.distanceTo(C), about = I.on && far < RAD + 5500;
    k1 += ((about ? 1 : 0) - k1) * damp(3, dt);
    show.value = k1;
    root.visible = k1 > 0.01;
    him3.value.copy(I.p);
    U.uAspect.value = I.aspect;
    U.uPxH.value = 1.6 / I.h;
    S.was.copy(S.p);
    S.p.copy(I.p); S.v.copy(I.v); S.F.copy(I.F); S.Rt.copy(I.R); S.Up.copy(I.U); S.aim.copy(I.aim);
    if (dt > 1e-4) { v1.subVectors(S.v, sWas).divideScalar(dt).clampLength(0, 320); turned.lerp(v1, damp(9, dt)); sWas.copy(S.v); }
    Object.assign(S, { guard: I.guard, armour: I.armour, soft: I.soft, dash: I.dash, slip: I.slip, spec: I.spec });
    G.sharp = I.learn ? LEARNT[0] : SHARP;
    G.cue = I.learn ? LEARNT[1] : CUE;
    if (S.was.distanceTo(S.p) > 400) S.was.copy(S.p);
    if (I.leap !== S.leap) { if (S.leap !== undefined && G.on) leapt(); S.leap = I.leap; }
    eye1.copy(I.eye);
    glow.start();
    if (!root.visible) { glow.done(); if (foes.length) clear(); return; }
    calm.value += (calmTo - calm.value) * damp(0.9, dt);
    net.material.uniforms.uWarn.value = G.on ? 1 : 0;
    if (Math.abs(openTo - open) > 1e-3) { open += clamp(openTo - open, -0.5 * dt, 0.45 * dt); setPlates(); }
    heart.material.uniforms.uOpen.value = open;
    heart.material.uniforms.uK.value = k1 * (openTo > 0.5 && !G.boss && G.state !== 'won' ? 0.6 : 1);
    cage.forEach((m, i) => { m.rotation.set(time.value * (i ? -0.13 : 0.10) + i, time.value * (i ? 0.07 : -0.09), 0); m.scale.setScalar(Q * (1 + 0.75 * smooth(open))); });
    for (const X of hulls) {
      X.uFoe.value.x = calm.value;
      X.uLit.value = k1;
      X.uHot.value = 0.35 + 0.35 * Math.sin(time.value * 1.6) + (G.state === 'boss' ? 0.5 : 0);
      X.uLampP.value[0].set(C.x, C.y, C.z, RAD * 0.53);
      X.uLampC.value[0].set(mix(2.6, 0.2, calm.value), mix(0.16, 2.0, calm.value), mix(0.24, 1.7, calm.value)).multiplyScalar(k1);
    }
    if (G.on) fight(dt, I);
    for (let i = foes.length - 1; i >= 0; i--) {
      const f = foes[i];
      pose(f, dt, I.eye);
      f.k = f.mode === 'rise' || (f.mode === 'in' && f.t < 0.35) ? 0 : 1;
      f.U.uLampP.value[0].set(C.x, C.y, C.z, RAD * 0.68);
      f.U.uLampC.value[0].set(2.2, 0.14, 0.2);
      if (f.mode === 'die' && f.t > 2.3) { f.g.visible = false; f.busy = false; foes.splice(i, 1); }
    }
    stepBolts(dt);
    stepBeam(dt);
    stepBlades(dt);
    stepBlast(dt);
    stepBits(dt);
    stepCells(dt);
    stepPods(dt);
    watch();
    glow.done();
  }
  function fight(dt, I) {
    G.t += dt;
    if (G.state === 'fight' || G.state === 'boss') G.clock += dt;
    G.safe = Math.max(0, G.safe - dt);
    G.shield = Math.max(0, G.shield - dt);
    G.back -= dt;
    G.turn -= dt;
    G.keen = Math.max(0, G.keen - dt);
    // (the guide's core, let go of: all of them get it, the nearer the sooner; as hard as they have
    // learnt to be, what is in the air and what feeds the last of them included)
    const N = I.nova;
    if (N && N.busy) for (const f of foes) if (!f.gone && f.waved !== N.T.c.x && f.p.distanceTo(N.T.c) < N.T.R + f.r) { f.waved = N.T.c.x; wound(f, (f.kind === 'boss' ? 170 : 130) * G.tough, f.p, a.subVectors(f.p, N.T.c).normalize().clone(), 'nova'); f.v.addScaledVector(a.subVectors(f.p, N.T.c).normalize(), 90); f.stun = 1.2; }
    if (N && N.busy) for (const B of bolts) if (B.p.distanceTo(N.T.c) < N.T.R) B.t = 1e9;
    if (N && N.busy && G.boss && !G.boss.gone && G.boss.flock) for (const W of G.boss.flock) if (W.out && W.out <= 3 && W.p.distanceTo(N.T.c) < N.T.R) chip(W, 9, a.subVectors(W.p, N.T.c).normalize().clone());
    const n = { hot: 0, most: (low ? [1, 2, 2, 1] : [2, 2, 3, 3, 2])[Math.max(0, G.wave)] + G.more || 1 };
    if (G.none) n.most = 3 + Math.floor(G.clock / 7); else if (G.life < 35 && n.most > 1) n.most--; // (and they come at him one fewer at a time)
    for (const f of foes) if (!f.gone && (f.mode === 'aim' || f.mode === 'fire') && f.kind !== 'boss') n.hot++; if (G.state === 'boss' && G.boss && !G.boss.gone && (G.boss.mode === 'aim' || G.boss.mode === 'fire')) n.most = 1;
    const over = G.state === 'lost' || G.state === 'won';
    if (foes.some((f) => !f.gone && f.kind !== 'boss' && f.kind !== 'relay' && f.p.distanceTo(S.p) < 560 && seen(f))) alone = 0; else {
      alone += dt;
      if (!nextOut || nextOut.gone || alone < 1.7) { nextOut = null; let q = 1e9; for (const f of foes) if (!f.gone && f.kind !== 'boss' && f.kind !== 'relay') { const l = f.p.distanceTo(S.p) * (f.kind === 'guard' ? 1.5 : 1); if (l < q) { q = l; nextOut = f; } } }
    }
    for (const f of foes.slice()) {
      if (f.gone) continue;
      if (over && f.kind === 'relay') continue;
      if (over) { f.t += dt; f.load = 0; f.hold = 'link'; f.mode = f.mode === 'in' ? 'in' : 'off'; steer(f, dt, way.subVectors(f.p, S.p).setLength(40), 60, 60); continue; }
      if (f.kind === 'relay') tend(f, dt); else if (f.kind === 'boss') rule(f, dt); else think(f, dt, n);
      if (f.gone) continue;
      // run into
      const least = (f.kind === 'boss' ? (f.act === 'ram' && f.mode === 'fire' ? 25 : 19) * SIZE : f.r * 0.85) + 2.2;
      if (f.mode !== 'rise' && f.mode !== 'in' && f.p.distanceTo(S.p) < least) {
        a.subVectors(S.p, f.p).normalize();
        if (S.slip && !S.dash) continue; // (they go by each other)
        if (S.dash) wound(f, 60, f.p, b.copy(a).negate(), 'ram');
        else if (f.kind === 'relay' || (f.kind === 'boss' && f.bare > 0)) { if (S.v.dot(a) < -60) shots.contact(b.copy(f.p).addScaledVector(a, least - 2), a, c.copy(a).negate(), f.v, 1, 1); } // (open as it is, it only stops him)
        else {
          const at = f.blow && f.mode === 'fire';
          if (hurt(at ? (f.kind === 'boss' ? 20 : 12) : f.kind === 'boss' ? 7 : 11, f.p, at ? 'blow' : 'ram')) f.v.addScaledVector(a, -60);
          if (at) { f.blow.hit = true; if (f.kind !== 'boss') f.blow.due = -9; }
        }
        say('knock', f, a);
        if (f.kind === 'boss') f.v.addScaledVector(a, -90);
      }
    }
    relieve(dt);
    G.left = foes.reduce((q, f) => q + (f.gone || f.kind === 'relay' ? 0 : 1), 0) + (G.state === 'fight' ? G.next.length : 0);
    if (G.state === 'open' && G.t > 4.4 && stock) wave(0);
    else if (G.state === 'fight' && !G.left && G.t > 1) { G.state = 'rest'; G.t = 0; gain(10); say('clear', G.wave); } else if (G.state === 'rest' && G.t > 3.2) wave(G.wave + 1);
  }
  function gain(n) { const was = G.life; G.life = Math.min(LIFE, G.life + n); say('gain', G.life - was); }
  function stepBolts(dt) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const B = bolts[i];
      B.t += dt;
      if (B.t > B.life) { bolts.splice(i, 1); continue; }
      close1(B, dt, B.last || LET);
      const pace = Math.max(1, B.v.length());
      b.copy(B.p);
      // (what it has gone by him at, as he goes too)
      c.subVectors(b, S.was);
      B.p.addScaledVector(B.v, dt);
      d.subVectors(B.p, S.p).sub(c);
      const l2 = d.lengthSq(), k = l2 > 0 ? clamp01(-c.dot(d) / l2) : 0, off = c.addScaledVector(d, k).length();
      way.copy(B.v).divideScalar(pace);
      const W = wallAt(b, way, pace * dt + 1);
      if (W) { a.copy(b).addScaledVector(way, W.t); shots.contact(a, u.subVectors(a, W.o.c).normalize(), way, undefined, 1.3 + B.wide * 0.4, 1); bolts.splice(i, 1); continue; }
      if (hooped(B.p)) { shots.contact(B.p, u.copy(way).negate(), way, undefined, 1.3 + B.wide * 0.4, 1); bolts.splice(i, 1); continue; }
      way.copy(B.rel).normalize(); // (as he sees it come)
      if (off < 1.75 + B.wide * 0.7 && G.on && !S.slip) {
        if (hurt(B.hard, b, 'shot')) shots.contact(a.copy(S.p).addScaledVector(way, -1.2), u.copy(way).negate(), way, S.v, 0.55 + B.wide * 0.3, 1);
        bolts.splice(i, 1);
        continue;
      }
      if (off < 9 && !B.told && k > 0 && k < 1) { B.told = true; say('near', B); }
      if (B.p.distanceTo(C) > RAD) { rippleNet(B.p); bolts.splice(i, 1); continue; }
      const long = Math.min(B.long, B.t * B.rel.length());
      const seen1 = Math.min(1, (B.life - B.t) * 4) * (B.due < -0.1 ? 0.6 : 1);
      glow.put(1, a.copy(B.p).addScaledVector(way, -long), B.p, B.wide, seen1);
      // (the one that is meant for him, to be made out from afar)
      if ((!B.off || B.off.lengthSq() < 9) && B.due > 0) { const w1 = Math.max(B.wide * 2.4, B.p.distanceTo(eye1) * 0.026); glow.put(4, B.p, B.p, w1, 0.75 * seen1); }
    }
  }
  function stepBeam(dt) {
    const f = G.boss;
    if (!f || f.gone) { for (const B of beams) B.on = B.k = 0; return; }
    f.g.localToWorld(beam.from.set(HEART[0], HEART[1], HEART[2] + 0.04));
    if (f.mode === 'aim' && f.act === 'beam') glow.put(4, beam.from, beam.from, f.K.tall * (0.10 + 0.24 * f.load), 0.5 + f.load);
    beams.forEach((B, i) => {
      B.k += (B.on - B.k) * damp(B.on ? 16 : 12, dt);
      const aims = !i && f.mode === 'aim' && (f.act === 'beam' || f.act === 'ram' || f.act === 'cross');
      if (B.k < 0.01 && !aims) return;
      const W = wallAt(B.from, B.dir, 1500), L = W ? W.t : 1500;
      B.to.copy(B.from).addScaledVector(B.dir, L);
      if (aims) glow.put(2, B.from, B.to, 0.5 + 0.5 * f.load, 0.35 + 0.8 * f.load);
      if (B.k < 0.01) return;
      const wide = i ? 3.8 : 5.2;
      glow.put(3, B.from, B.to, wide * B.k * (0.92 + 0.08 * Math.sin(time.value * 90 + i)), B.k);
      if (W && R() < 0.6) { shots.contact(B.to, u.copy(B.dir).negate(), B.dir, undefined, 3, 1); }
      a.subVectors(S.p, B.from);
      const along = a.dot(B.dir);
      if (B.on && along > 0 && along < L && a.addScaledVector(B.dir, -along).length() < wide - 0.2 && hurt(6, B.from, 'beam')) shots.contact(a.copy(S.p).addScaledVector(B.dir, -1.2), u.copy(B.dir).negate(), B.dir, S.v, 0.9, 1);
    });
  }
  function stepCells(dt) {
    for (const L of cells) {
      if (!L.on) { L.m.visible = false; continue; }
      L.t += dt;
      a.subVectors(S.p, L.p);
      const far = a.length();
      // (it drifts for a moment, and then comes to him by itself)
      if (L.t > 0.7) { const pace = S.v.length() + 60 + 260 * ramp(L.t, 0.7, 2.2); L.v.lerp(a.multiplyScalar(pace / Math.max(far, 1)), damp(5, dt)); } else L.v.multiplyScalar(1 - damp(1.5, dt));
      L.p.addScaledVector(L.v, dt);
      L.m.visible = true;
      L.m.position.copy(L.p);
      L.m.rotation.set(L.t * 1.7, L.t * 2.6, 0);
      L.m.scale.setScalar(1.5 * ramp(L.t, 0, 0.3));
      glow.put(4, L.p, L.p, 4.2, 0.55, TEAL);
      if (far < 5 && L.t > 0.7) { L.on = false; L.m.visible = false; if (G.on && G.state !== 'lost') gain(S.soft ? 11 : 8); }
      if (L.t > 14) L.on = false;
    }
  }

  return {
    root, foes, bolts, walls, pods, G, on, KINDS, prepare, begin, end, step, cast, struck, sized, solid, clearer, wound, hurt, rippleNet, beam, sees,
    settle() { calmTo = 1; },
    set calm(v) { calmTo = calm.value = v ? 1 : 0; },
    get ready() { return !!stock; },
    get asked() { return asked; },
    get about() { return root.visible; },
    dbg: { RAD, S, bolts, cells, pool, wave, call, kill, calm, walls, bones, cage, beams, blast, bits, near1, HEARTR, KEEP, solid, hooped, get open() { return open; }, hulls },
  };
}
