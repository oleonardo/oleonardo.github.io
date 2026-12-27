// Where the story goes on: a thread of amber light that stands over the next place there is to
// see, from however far off that is, with a light climbing it. It is the one thing out there
// that asks to be come to (what is only there to be found is seen from near by, and not before:
// flight-relics.js), and once that place is come to it stands over the one after it. Which that
// is, flight.js knows.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const damp = (k, dt) => 1 - Math.exp(-k * dt);

// The thread turns about its own length to face us, and is never thinner than can be seen.
const THREAD_VS = `
uniform vec3 uFoot, uUp;
uniform float uHigh, uWide, uPx;
varying vec2 vP;
varying float vThin;
void main() {
  vec3 at = uFoot + uUp * uHigh * position.y, to = cameraPosition - at;
  float d = max(1.0, length(to)), least = d * uPx / projectionMatrix[1][1] * 15.0, wide = max(uWide, least);
  vThin = uWide / wide;
  vP = position.xy;
  gl_Position = projectionMatrix * viewMatrix * vec4(at + normalize(cross(uUp, to)) * position.x * wide, 1.0);
}
`;
const THREAD_FS = `
precision highp float;
uniform float uTime, uK;
varying vec2 vP;
varying float vThin;
void main() {
  float x = abs(vP.x), y = clamp(vP.y, 0.0, 1.0), t = fract(uTime * 0.34);
  // (gone before its end; and at its foot as thin as it is fine)
  float along = pow(1.0 - y, 1.7) * smoothstep(0.0, 0.02, y);
  float line = exp(-x * x * 130.0) * 2.6 + exp(-x * x * 12.0) * 0.30 + exp(-x * 4.5) * 0.10;
  float w = (y - t * 1.15) * 16.0, run = exp(-w * w) + 0.35 * exp(-max(0.0, -w) * 0.55) * step(w, 0.0);
  vec3 c = mix(vec3(1.0, 0.44, 0.10), vec3(1.0, 0.70, 0.34), exp(-x * x * 260.0));
  gl_FragColor = vec4(c * line * along * (0.70 + 2.0 * run) * uK * smoothstep(1.0, 0.75, x), 1.0);
}
`;
// and where it starts from: a spark, and a ring that goes out from it and lies flat
const RING_VS = `
varying vec2 vP;
void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const RING_FS = `
precision highp float;
uniform float uTime, uK;
varying vec2 vP;
void main() {
  float r = length(vP), t = fract(uTime * 0.34), w = (r - 0.05 - 0.85 * t) * mix(26.0, 12.0, t);
  float k = exp(-w * w) * (1.0 - t) * (1.0 - t) * 0.9 + exp(-r * r * 150.0) * 1.6;
  gl_FragColor = vec4(vec3(1.0, 0.60, 0.24) * k * uK * smoothstep(1.0, 0.8, r), 1.0);
}
`;

export function createLead({ scene, time }) {
  const U = { uTime: time, uFoot: { value: new V3() }, uUp: { value: new V3(0, 1, 0) }, uHigh: { value: 100 }, uWide: { value: 2 }, uPx: { value: 0.002 }, uK: { value: 0 } };
  const add = (geo, vs, fs, order) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: U, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.frustumCulled = m.visible = false;
    m.renderOrder = order;
    scene.add(m);
    return m;
  };
  const thread = add(new THREE.PlaneGeometry(2, 1, 1, 24).translate(0, 0.5, 0), THREAD_VS, THREAD_FS, 13);
  const ring = add(new THREE.PlaneGeometry(2, 2), RING_VS, RING_FS, 13);
  const Z = new V3(0, 0, 1);
  let at = null, k = 0;
  // S: { goal: { c, r, up } or none, k: how much of it there is to be, h }
  function step(dt, S) {
    const to = S.goal;
    // (it goes out over the one, and only then comes on over the other)
    if (at !== to && k < 0.01) { at = to; k = 0; }
    k += ((at && at === to ? S.k : 0) - k) * damp(at === to ? 1.8 : 6, dt);
    const on = !!at && k > 0.006;
    thread.visible = ring.visible = on;
    if (!on) return;
    U.uUp.value.copy(at.up);
    U.uFoot.value.copy(at.c).addScaledVector(at.up, at.r * 1.12 + 3);
    U.uHigh.value = Math.min(620, Math.max(120, at.r * 4.6));
    U.uWide.value = Math.min(11, Math.max(2.6, at.r * 0.075));
    U.uPx.value = 2 / S.h;
    U.uK.value = smooth(k);
    ring.position.copy(U.uFoot.value);
    ring.quaternion.setFromUnitVectors(Z, at.up);
    ring.scale.setScalar(Math.min(150, Math.max(12, at.r * 0.62)));
  }
  return { step, get k() { return k; }, get at() { return at; } };
}
