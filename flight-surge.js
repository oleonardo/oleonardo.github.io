// The story told, and off it goes from the contact: the reactor in its chest sends out a wave, as a
// bell does, in so many rings one after another. (As it leaves the chest, over the guide itself:
// avatar-pulse.js.) From there each goes out over the whole of the galaxy, and whatever signal it
// comes to answers it, with a ring of its own. This is what is seen of that out there. It is no
// blast: nothing is torn, thrown or lit up by it (that is flight-nova.js's).
// (When that is, and what is said of it, is flight.js's to say; how it is looked at, flight-tour.js's)
import * as THREE from 'three';

const V3 = THREE.Vector3;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));

// How long after the first each ring of it leaves (s). And how far one has got: slowly off, and
// then from one end of the map to the other.
export const RINGS = [0, 0.46, 0.92];
export const SURGE = { T: 5.3, far: 27000, bend: 2.15 };
export const reach = (t) => (t <= 0 ? 0 : 130 * Math.min(t, 1) + SURGE.far * Math.pow(Math.min(1, t / SURGE.T), SURGE.bend));

const FACE_VS = 'varying vec2 vU; void main() { vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// Over the plane everything lies in. Each ring: a fine edge, as wide on the screen wherever it is,
// and what follows it, finer rings that die away. uF: how far each has got (the first: 1)
const FRONT_FS = `
uniform float uQ, uW, uT;
uniform vec3 uF, uA;
varying vec2 vU;
float h2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float r = length(vU) * 1.04, fw = max(fwidth(r), 1e-5) * uW, k = 0.0, air = 0.0;
  if (r > 1.04) discard;
  vec2 d = vU / max(length(vU), 1e-4);
  float live = 0.70 + 0.60 * n2(d * 9.0 + uT * 0.8);
  for (int i = 0; i < 3; i++) {
    float F = i == 0 ? uF.x : i == 1 ? uF.y : uF.z, A = i == 0 ? uA.x : i == 1 ? uA.y : uA.z;
    if (F < 0.004) continue;
    float o = r - F, l = o / fw, x = min(o, 0.0) / F;
    k += A * (exp(-l * l * 0.22) * 1.25 + exp(-abs(l) * 0.16) * 0.22) * live;
    // (those that follow, as long as there is room to tell them apart)
    float n = x * 34.0, room = 1.0 - smoothstep(0.08, 0.28, 34.0 * fw / F);
    k += A * step(o, 0.0) * exp(x * 15.0) * pow(0.5 + 0.5 * cos(n * 6.2831853), 5.0) * 0.26 * room;
    air += A * step(o, 0.0) * exp(x * 7.0);
  }
  gl_FragColor = vec4((vec3(0.10, 0.84, 0.72) * k + vec3(0.62, 0.74, 0.72) * k * k * 0.42 + vec3(0.007, 0.062, 0.054) * air) * uQ, 1.0);
}
`;
// A signal's answer: a ring off it for each that came by. uT: since each of them (s; below 0: none)
const ECHO_FS = `
uniform vec3 uT;
varying vec2 vU;
void main() {
  float r = length(vU), k = 0.0;
  if (r > 1.0) discard;
  for (int i = 0; i < 3; i++) {
    float t = i == 0 ? uT.x : i == 1 ? uT.y : uT.z;
    if (t < 0.0 || t > 1.5) continue;
    float R = 0.10 + 0.84 * (1.0 - exp(-t * 2.0)), o = r - R, a = 1.0 - t / 1.5;
    k += (exp(-o * o * 2600.0) + 0.30 * step(o, 0.0) * exp(o * 14.0)) * a * a;
  }
  gl_FragColor = vec4(vec3(0.12, 0.90, 0.77) * k + vec3(0.66, 0.80, 0.78) * k * k * 0.45, 1.0);
}
`;

// many: how many signals there are to answer
export function createSurge({ scene, time, many }) {
  const make = (fs, uniforms, order, deep) => {
    const m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ vertexShader: FACE_VS, fragmentShader: `precision highp float;\n${fs}`, uniforms, transparent: true, depthWrite: false, depthTest: deep, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    m.frustumCulled = m.visible = false;
    m.renderOrder = order;
    scene.add(m);
    return m;
  };
  const quad = new THREE.PlaneGeometry(2, 2), U = { uQ: { value: 0 }, uW: { value: 1 }, uT: { value: 0 }, uF: { value: new V3() }, uA: { value: new V3() } };
  const front = make(FRONT_FS, U, 13, true);
  const echoes = Array.from({ length: many }, () => { const uT = { value: new V3(-1, -1, -1) }; return { m: make(ECHO_FS, { uT }, 14, false), t: uT.value, p: new V3(), n: 0 }; });
  // t: since the first ring left (s); c: from where; R: how far each has got
  const S = { t: 99, c: new V3(), R: RINGS.map(() => 0), warm: 0, get on() { return S.t < SURGE.T + RINGS[RINGS.length - 1] + 0.4; } };
  const a = new V3(), n = new V3(), Z = new V3(0, 0, 1);
  // (from there; up: across the plane it goes out over)
  function fire(c, up) {
    S.t = 0;
    S.c.copy(c);
    front.quaternion.setFromUnitVectors(Z, up);
    for (const E of echoes) { E.n = 0; E.t.set(-1, -1, -1); }
  }
  // (signal i, there: one of them has come by)
  function answer(i, p) {
    const E = echoes[i];
    if (!E) return;
    E.p.copy(p);
    E.t.setComponent(E.n++ % 3, 0);
  }
  function step(dt, camera, h) {
    if (S.t < 99) S.t += dt;
    // (seen by no one, the first time, while nothing goes on: or it is made as it goes off)
    if (S.warm === 1) { S.warm = 2; U.uQ.value = 0; front.visible = echoes[0].m.visible = true; front.scale.setScalar(1); return; }
    const on = S.on;
    if (!on && !front.visible) return;
    front.visible = on;
    U.uT.value = time.value % 600;
    U.uW.value = Math.max(0.8, h / 900);
    RINGS.forEach((late, i) => {
      const t = S.t - late;
      S.R[i] = on ? reach(t) : 0;
      U.uF.value.setComponent(i, S.R[i] / Math.max(S.R[0], 1));
      U.uA.value.setComponent(i, (1 - 0.16 * i) * ramp(S.R[i], 500, 2600) * (1 - ramp(t, SURGE.T - 1.1, SURGE.T)));
    });
    front.position.copy(S.c);
    front.scale.setScalar(Math.max(1, S.R[0] * 1.04));
    // (not by who has it right at the level of his eyes: it would be but a line across. Nor while
    // it is still about the guide: there it is the shells that are seen, avatar-pulse.js)
    n.copy(Z).applyQuaternion(front.quaternion);
    U.uQ.value = ramp(Math.abs(a.subVectors(camera.position, S.c).dot(n)) / Math.max(S.R[0], 1), 0.02, 0.11);
    // (the answers, as large to the eye wherever they are)
    const px = (2 * Math.tan((camera.fov * Math.PI) / 360)) / h;
    for (const E of echoes) {
      let live = false;
      for (let i = 0; i < 3; i++) { const t = E.t.getComponent(i); if (t >= 0) { E.t.setComponent(i, t > 1.5 ? -1 : t + dt); live = true; } }
      E.m.visible = on && live;
      if (!E.m.visible) continue;
      E.m.position.copy(E.p);
      E.m.quaternion.copy(camera.quaternion);
      E.m.scale.setScalar(E.p.distanceTo(camera.position) * px * 0.085 * h);
    }
  }
  return { S, fire, answer, step, dbg: { front, echoes } };
}
