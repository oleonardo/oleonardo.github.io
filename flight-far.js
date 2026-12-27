// What there is out there between the places, only to be flown by: wisps of the nebula, near
// enough to go through; a comet on its way round the sun; now and then something small
// burning up. Nothing that is read stands on any of it: it is all but gone where the page is.
import * as THREE from 'three';
import { out, WIDE } from './flight-map.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const damp = (k, dt) => 1 - Math.exp(-k * dt);

// A wisp: a pane that faces us with a piece of the weather on it (the clouds of a world,
// flight-scene.js: BAKE.cloud), lit through by the sun the more it stands before it.
const MIST_VS = `
attribute vec4 aAt;  // where, and how large
attribute vec4 aHow; // its dice, twice; how warm; how it lies
uniform float uTime, uOn;
varying vec2 vU;
varying vec3 vDir;
varying vec4 vHow;
varying float vA;
void main() {
  vec4 v = viewMatrix * vec4(aAt.xyz, 1.0);
  float d = length(v.xyz);
  // (never a wall before us, never a wisp out of nowhere)
  vA = uOn * smoothstep(aAt.w * 0.28, aAt.w * 1.15, d) * smoothstep(5400.0, 3100.0, d);
  if (vA < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float t = aHow.w + uTime * 0.004 * (aHow.x - 0.5), c = cos(t), s = sin(t);
  vU = position.xy;
  v.xy += mat2(c, s, -s, c) * (position.xy * vec2(1.35, 0.85)) * aAt.w;
  vDir = normalize(transpose(mat3(viewMatrix)) * v.xyz);
  vHow = aHow;
  gl_Position = projectionMatrix * v;
}
`;
const MIST_FS = `
uniform samplerCube uCl;
uniform vec3 uSun;
uniform float uTime;
varying vec2 vU;
varying vec3 vDir;
varying vec4 vHow;
varying float vA;
void main() {
  float r2 = dot(vU, vU);
  if (r2 > 1.0) discard;
  float a = vHow.x * 6.2831853, c = cos(a), s = sin(a);
  vec3 d = normalize(vec3(vU * 0.46, 1.0));
  d = vec3(d.x * c - d.z * s, d.y, d.x * s + d.z * c);
  float b = vHow.y * 6.2831853, c1 = cos(b), s1 = sin(b);
  d = vec3(d.x, d.y * c1 - d.z * s1, d.y * s1 + d.z * c1);
  vec4 w = textureCube(uCl, d);
  // (its rim is where the weather ends, not where the pane does)
  float body = smoothstep(0.18, 0.95, w.a * 0.62 + w.r * 0.34 + (1.0 - r2) * 0.42 - 0.18) * pow(max(0.0, 1.0 - r2), 1.4);
  float toward = max(dot(normalize(vDir), uSun), 0.0);
  vec3 lit = mix(vec3(0.030, 0.085, 0.105), vec3(0.180, 0.082, 0.032), vHow.z);
  lit *= 0.55 + 0.9 * w.r;
  lit += vec3(1.0, 0.52, 0.22) * (0.075 * pow(toward, 3.0) + 0.34 * pow(toward, 18.0)) * (1.0 - 0.5 * body);
  float al = body * vA;
  gl_FragColor = vec4(lit * al, al * 0.34);
}
`;
// The comet: its head, in a cloud of its own; and the tails the sun blows off it, a broad one
// of dust that bends after it, and a thin straight one, blue.
const TAIL_VS = `
uniform vec3 uHead, uWay, uBend; // where its head is; away from the sun; how the dust falls behind
uniform float uLong;
varying vec2 vU;
void main() {
  float u = position.y;
  vec3 p = uHead + uWay * u * uLong + uBend * u * u;
  vec3 to = normalize(cameraPosition - p), side = normalize(cross(uWay * uLong + 2.0 * uBend * u, to));
  vU = vec2(position.x, u);
  p += side * position.x * mix(9.0, 130.0, pow(u, 0.8));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const TAIL_FS = `
uniform samplerCube uCl;
uniform float uTime, uOn;
varying vec2 vU;
void main() {
  float x = vU.x, u = clamp(vU.y, 0.0, 1.0);
  // (streaming: the same weather, drawn out along it)
  float n = textureCube(uCl, normalize(vec3(x * 0.55, u * 0.35 - uTime * 0.011, 1.0))).a;
  float n2 = textureCube(uCl, normalize(vec3(x * 1.7 + 3.0, 1.0, u * 0.8 - uTime * 0.028))).a;
  float fade = pow(1.0 - u, 1.9) * smoothstep(0.0, 0.012, u);
  float dust = exp(-x * x * 5.0) * (0.35 + 0.95 * n) * (1.0 - smoothstep(0.75, 1.0, abs(x)));
  float thin = x * 9.0 * (0.4 + u), ion = exp(-thin * thin) * (0.4 + 0.9 * n2);
  vec3 c = vec3(0.62, 0.42, 0.25) * dust * 0.42 + vec3(0.30, 0.52, 0.95) * ion * 0.55;
  c += vec3(1.0, 0.80, 0.56) * exp(-u * 34.0) * exp(-x * x * 9.0) * 0.6;
  gl_FragColor = vec4(c * fade * uOn, 1.0);
}
`;
const HEAD_VS = `
uniform vec3 uHead;
varying vec2 vU;
void main() {
  vec4 v = viewMatrix * vec4(uHead, 1.0);
  v.xy += position.xy * 64.0;
  vU = position.xy;
  gl_Position = projectionMatrix * v;
}
`;
const HEAD_FS = `
varying vec2 vU;
uniform float uOn;
void main() {
  float r = length(vU);
  vec3 c = vec3(1.0, 0.93, 0.80) * exp(-r * 60.0) * 6.0 + vec3(0.62, 0.72, 0.80) * exp(-r * 8.0) * 0.26 + vec3(1.0, 0.62, 0.30) * exp(-r * 20.0) * 0.5;
  gl_FragColor = vec4(c * smoothstep(1.0, 0.5, r) * uOn, 1.0);
}
`;

export function createFar({ scene, time, sun, low, dice, weather, worlds, shots }) {
  const rnd = dice(5113);
  const quad = new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3);
  const shared = { uTime: time, uSun: sun, uCl: { value: weather }, uOn: { value: 0 } };
  let mist = null;

  // ---------- the wisps ----------
  {
    const n = low ? 22 : 82, at = new Float32Array(n * 4), how = new Float32Array(n * 4), v = new V3();
    for (let i = 0; i < n; i++) {
      // most about the belt and the worlds' road, some by the road of the years
      do {
        if (i % 4 === 3) v.set(-200 + (rnd() < 0.5 ? -1 : 1) * (190 + rnd() * 700), 90 + (rnd() - 0.5) * 560, 500 + rnd() * 5150);
        else v.set((rnd() - 0.5) * 3300, (rnd() - 0.5) * 1300, 60 - rnd() * 9900);
      } while (worlds.some((w) => w.c.distanceTo(v) < w.r * 3.4));
      at.set([v.x, v.y, v.z, 210 + rnd() * 420], i * 4);
      how.set([rnd(), rnd(), rnd() < 0.42 ? 0.65 + 0.35 * rnd() : 0.25 * rnd(), rnd() * TAU], i * 4);
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', quad);
    g.setIndex([0, 1, 2, 1, 3, 2]);
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4));
    g.setAttribute('aHow', new THREE.InstancedBufferAttribute(how, 4));
    g.instanceCount = n;
    mist = new THREE.Mesh(g, new THREE.ShaderMaterial({
      vertexShader: MIST_VS, fragmentShader: `precision highp float;\n${MIST_FS}`, uniforms: shared,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    mist.frustumCulled = false;
    mist.renderOrder = 4; // (behind all the light there is)
    scene.add(mist);
  }

  // ---------- the comet ----------
  const ON = { value: 0 }, from = out(-140, 470, -1500), way = new V3().copy(sun.value).negate();
  const C = { uTime: time, uCl: shared.uCl, uOn: ON, uHead: { value: from.clone() }, uWay: { value: way }, uBend: { value: new V3(70, 260, 210).multiplyScalar(WIDE) }, uLong: { value: 1330 * WIDE } };
  const LIGHT = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };
  const comet = new THREE.Group(), tail = new THREE.PlaneGeometry(2, 1, 1, 24);
  tail.translate(0, 0.5, 0);
  for (const [geo, vs, fs] of [[tail, TAIL_VS, TAIL_FS], [new THREE.PlaneGeometry(2, 2), HEAD_VS, HEAD_FS]]) {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: `precision highp float;\n${fs}`, uniforms: C, ...LIGHT }));
    m.frustumCulled = false;
    m.renderOrder = 5;
    comet.add(m);
  }
  scene.add(comet);

  let next = 3;
  const p = new V3(), v = new V3(), side = new V3();
  // S: { on: how much of the open space there is, 0..1; eye, aim: where from and which way
  //    we look; roams: flown by hand }
  function step(dt, S) {
    shared.uOn.value += (0.16 + 0.84 * S.on - shared.uOn.value) * damp(1.4, dt);
    ON.value += ((S.on > 0.02 ? 1 : S.sky) - ON.value) * damp(1.2, dt);
    comet.visible = ON.value > 0.01;
    // (slowly, on its way; and round again)
    const t = (time.value * 5) % 900 * WIDE;
    C.uHead.value.set(from.x + t * 0.95, from.y - t * 0.17, from.z - t * 1.05);
    if (!S.roams) return;
    next -= dt;
    if (next > 0) return;
    next = 2.5 + Math.random() * 6;
    side.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
    side.addScaledVector(S.aim, -side.dot(S.aim)).normalize();
    p.copy(S.eye).addScaledVector(S.aim, 620 + Math.random() * 500).addScaledVector(side, 160 + Math.random() * 320);
    v.set(Math.random() - 0.5, -0.4 - Math.random() * 0.5, Math.random() - 0.5).normalize().multiplyScalar(260 + Math.random() * 260);
    shots.meteor(p, v, 0.7 + Math.random() * 0.8);
  }
  return { step, mist, comet };
}
