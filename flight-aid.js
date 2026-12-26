// The way down (E, flight.js: land, stepHome): a lit approach, laid out from where the guide is
// to where it is to stand. Frames to fly through, their light running ahead to the place, each
// gone as it is flown through; and at the end of them a ring that closes under its feet.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const FRAMES = 22;

// A frame is its four corners only: { x, y -1..1 }, each of two short bars.
function cornersGeometry() {
  const box = new THREE.BoxGeometry(1, 1, 1), at = box.attributes.position, no = box.attributes.normal, pos = [], nor = [], idx = [];
  const bar = (x, y, w, h) => {
    const n = pos.length / 3;
    for (let i = 0; i < at.count; i++) { pos.push(at.getX(i) * w + x, at.getY(i) * h + y, at.getZ(i) * 0.05); nor.push(no.getX(i), no.getY(i), no.getZ(i)); }
    for (let i = 0; i < box.index.count; i++) idx.push(box.index.getX(i) + n);
  };
  const T = 0.026, L = 0.36;
  for (const x of [-1, 1]) for (const y of [-1, 1]) { bar(x * (1 - L / 2), y, L, T); bar(x, y * (1 - L / 2), T, L); }
  box.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

const FRAME_VS = `
attribute vec2 aAt; // which one it is, and how far along the way (0..1)
uniform float uAge, uU;
varying vec3 vN, vW;
varying vec2 vK;
void main() {
  float up = smoothstep(0.0, 1.0, (uAge - aAt.x * 0.035) / 0.28);
  float by = smoothstep(aAt.y - 0.012, aAt.y + 0.05, uU);
  vK = vec2(up * (1.0 - by), aAt.x);
  mat4 M = modelMatrix * instanceMatrix;
  vec4 w = M * vec4(position * vec3(vec2(mix(1.5, 1.0, up) * (1.0 + 0.7 * by)), 1.0), 1.0);
  vN = normalize(mat3(M) * normal);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const FRAME_FS = `
precision highp float;
varying vec3 vN, vW;
varying vec2 vK;
uniform float uTime, uLit;
void main() {
  vec3 V = normalize(cameraPosition - vW);
  float run = pow(fract(vK.y * 0.13 - uTime * 1.5), 5.0);
  float face = 0.55 + 0.45 * abs(dot(normalize(vN), V));
  vec3 c = vec3(1.0, 0.46, 0.11) * face * (0.55 + 2.6 * run) + vec3(1.0, 0.8, 0.5) * run * 0.5;
  float near1 = smoothstep(6.0, 19.0, length(cameraPosition - vW)); // (none of it in our face)
  float a = vK.x * uLit * near1;
  if (a < 0.004) discard;
  gl_FragColor = vec4(c, a);
}
`;
const RING_VS = `
varying vec2 vP;
void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
// (r: its own edge at 1; round it, four marks that come in with it)
const RING_FS = `
precision highp float;
varying vec2 vP;
uniform float uTime, uLit, uHit, uFar;
void main() {
  float r = length(vP), w = fwidth(r) + 0.012, a = atan(vP.y, vP.x);
  float line = smoothstep(w * 2.0, 0.0, abs(r - 0.62));
  float cut = smoothstep(0.10, 0.16, abs(fract(a / 6.2831853 * 4.0 + uTime * 0.06) - 0.5));
  float in1 = mix(0.62, 0.97, uFar);
  float tick = smoothstep(w * 2.6, 0.0, abs(r - in1)) * smoothstep(0.40, 0.44, abs(fract(a / 6.2831853 * 4.0) - 0.5));
  float wave = smoothstep(0.10, 0.0, abs(r - mix(0.62, 1.0, uHit))) * step(0.001, uHit) * (1.0 - uHit);
  float pool = exp(-r * r * 7.0) * (0.05 + 0.32 * (1.0 - uHit) * step(0.001, uHit));
  vec3 c = vec3(1.0, 0.46, 0.11) * (line * cut * 0.75 + tick * 1.2 + pool + wave * 1.6);
  gl_FragColor = vec4(c * uLit * smoothstep(1.0, 0.94, r), 1.0);
}
`;

export function createAid({ scene, time, low = false }) {
  const most = low ? 12 : FRAMES, at = new Float32Array(most * 2);
  const U = { uTime: time, uAge: { value: 0 }, uU: { value: 0 }, uLit: { value: 0 } }, R = { uTime: time, uLit: { value: 0 }, uHit: { value: 0 }, uFar: { value: 1 } };
  const geo = cornersGeometry();
  geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 2));
  const frames = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ vertexShader: FRAME_VS, fragmentShader: FRAME_FS, uniforms: U, transparent: true, depthWrite: false }), most);
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: RING_VS, fragmentShader: RING_FS, uniforms: R, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  for (const m of [frames, ring]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 14; scene.add(m); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), z = new V3(0, 0, 1), O = new V3(), p = new V3(), q = new V3(), one = new V3();
  let on = false, hit = -1;
  return {
    // path(u, out): where it is at u (0..1), or none to be lit; up: there
    lay(path, up) {
      U.uAge.value = U.uU.value = U.uLit.value = R.uLit.value = R.uHit.value = 0;
      on = true;
      hit = -1;
      frames.count = 0;
      if (!path) return;
      const N = 96, len = [0], P = [];
      for (let i = 0; i <= N; i++) { P.push(path(i / N, new V3())); if (i) len.push(len[i - 1] + P[i].distanceTo(P[i - 1])); }
      // (none where it already is, nor over the place itself)
      const from = 16, to = len[N] - 9, n = to - from < 18 ? 0 : Math.min(most, Math.max(3, Math.round((to - from) / 24)));
      let i = 1;
      for (let k = 0; k < n; k++) {
        const L = from + ((to - from) * k) / Math.max(1, n - 1);
        while (i < N && len[i] < L) i++;
        const e = (L - len[i - 1]) / Math.max(1e-4, len[i] - len[i - 1]), u = (i - 1 + e) / N;
        path(u, p);
        path(Math.min(1, u + 0.01), q).sub(p);
        Q.setFromRotationMatrix(M.lookAt(q.normalize(), O, up));
        frames.setMatrixAt(k, M.compose(p, Q, one.setScalar(4.6 + (2.1 - 4.6) * (k / Math.max(1, n - 1)))));
        at[k * 2] = k;
        at[k * 2 + 1] = u;
      }
      frames.count = n;
      frames.instanceMatrix.needsUpdate = true;
      geo.attributes.aAt.needsUpdate = true;
    },
    // u: how far it is; foot: where its feet are to be (or none), up: there
    step(dt, u, foot, up) {
      if (!on) return;
      const k = 1 - Math.exp(-9 * dt), live = u !== null;
      U.uAge.value += dt;
      U.uLit.value += ((live ? 1 : 0) - U.uLit.value) * k;
      if (live) U.uU.value = u;
      if (live && foot) {
        ring.position.copy(foot);
        ring.quaternion.setFromUnitVectors(z, up);
        ring.scale.setScalar(1.5);
        const c = Math.min(1, Math.max(0, (u - 0.5) / 0.44));
        R.uFar.value = 1 - c * c * (3 - 2 * c);
      }
      if (hit >= 0) { hit += dt; R.uHit.value = Math.min(1, hit / 0.55); }
      const lit = live && hit < 0 ? foot === null ? 0 : Math.min(1, Math.max(0, (u - 0.42) / 0.2)) : hit >= 0 ? Math.max(0, 1 - hit / 0.75) : 0;
      R.uLit.value += (lit - R.uLit.value) * k;
      frames.visible = frames.count > 0 && U.uLit.value > 0.004;
      ring.visible = R.uLit.value > 0.004;
      if (!live && !frames.visible && !ring.visible) on = false;
    },
    // down
    touch() { hit = 0; },
    get frames() { return frames.count; },
  };
}
