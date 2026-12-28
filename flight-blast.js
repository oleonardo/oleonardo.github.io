// Something as large as a ship going up, out where nothing slows any of it down. Two things:
//   the fire: a volume of it, gone through step by step along each line of sight, white at its heart,
//   folding over as it grows, then smoke with the last of the heat in its cracks, then nothing;
//   and what is thrown: sparks, that are white, and quick, and draw a line; embers, slow, that glow
//   for a long time; and flecks of bare metal, that turn, and catch the sun each time they do. None of
//   it falls anywhere: it goes on, out into space, till it is too small to be seen.
import * as THREE from 'three';
import { STREAK } from './flight-shots.js';

const V3 = THREE.Vector3;
const R = Math.random;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ramp = (x, a, b) => { x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// how hot that is, 0..1, as a colour
const HEAT = `
vec3 heat(float h) {
  h = max(h, 0.0);
  return vec3(1.0, 0.16, 0.02) * smoothstep(0.03, 0.34, h) * 0.55 + vec3(1.0, 0.44, 0.09) * smoothstep(0.26, 0.70, h) * 1.3 + vec3(1.0, 0.80, 0.46) * smoothstep(0.68, 1.35, h) * 4.0;
}
`;
const BIT_VS = `
attribute vec4 aFrom; // from where, and when
attribute vec4 aFly;  // how fast, each way; and how long it lasts
attribute vec4 aHow;  // what it is (0 a spark, 1 an ember, 2 a fleck of metal), how large, how soon it slows, its dice
uniform float uTime;
varying float vK, vKind, vDie, vT;
${STREAK}
vec3 at(float t) { return aFrom.xyz + aFly.xyz * (1.0 - exp(-aHow.z * t)) / aHow.z; }
void main() {
  float t = uTime - aFrom.w, k = t / max(aFly.w, 0.01);
  vK = k; vKind = aHow.x; vDie = aHow.w; vT = t;
  if (t < 0.0 || k > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 b = at(t), a = aHow.x < 0.5 ? at(max(0.0, t - 0.10 - 0.10 * aHow.w)) : b;
  // (never less than a point of light, however far off; and by us, it is let by)
  float d = distance(b, cameraPosition), near = smoothstep(6.0, 40.0, d);
  streak(a, b, aHow.y * (aHow.x < 0.5 ? 1.0 - 0.5 * k : 1.0) * mix(0.25, 1.0, near));
}
`;
const BIT_FS = `
uniform float uTime;
varying vec2 vU;
varying float vK, vKind, vDie, vT;
${HEAT}
void main() {
  float r2 = dot(vU, vU), end = 1.0 - smoothstep(0.70, 1.0, vK);
  vec3 c;
  if (vKind < 0.5) {
    float u = clamp(vU.y * 0.5 + 0.5, 0.0, 1.0), h = pow(1.0 - vK, 1.3) * (0.75 + 0.45 * vDie);
    c = heat(h) * exp(-vU.x * vU.x * 4.5) * smoothstep(1.0, 0.6, abs(vU.x)) * u * u * smoothstep(1.0, 0.86, u) * 1.5;
  } else if (vKind < 1.5) {
    // (it cools, and flares up again as what is in it catches)
    float h = 0.62 * exp(-vK * 2.0) + 0.16 + 0.10 * sin(vT * (3.0 + 9.0 * vDie) + vDie * 40.0);
    c = heat(h) * (exp(-r2 * 9.0) * 1.6 + exp(-r2 * 2.6) * 0.30) * smoothstep(1.0, 0.5, r2);
  } else {
    float s = pow(abs(sin(vT * (1.0 + 4.5 * vDie) + vDie * 60.0)), 22.0);
    c = vec3(1.0, 0.86, 0.66) * (0.10 + 3.6 * s) * exp(-r2 * 5.0) * smoothstep(1.0, 0.5, r2) * smoothstep(0.0, 0.04, vK);
  }
  gl_FragColor = vec4(c * end, 1.0);
}
`;
const FIRE_VS = `
uniform vec3 uC;
uniform float uR;
varying vec3 vW;
void main() {
  // (a pane that faces us, before most of it: what flies out ahead of it is seen before it)
  vec3 to = cameraPosition - uC;
  float d = length(to), on = min(uR * 0.55, d * 0.5);
  vec3 n = to / max(d, 1e-3), x = normalize(cross(vec3(0.0, 1.0, 0.0), n)), y = cross(n, x);
  vW = uC + n * on + (x * position.x + y * position.y) * uR * 1.45;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}
`;
const FIRE_FS = `
precision highp sampler3D;
uniform sampler3D uN;
uniform vec3 uC, uSun;
uniform mat3 uIn;    // from out there to where it is a ball, one unit in radius
uniform float uAge, uHot, uThin, uDie, uR;
varying vec3 vW;
${HEAT}
// how far inside of it that is (0: its skin; less: outside), and how much of a crack is there: it is
// made of lumps, that are made of lumps; what is between them is nearer to the fire
float deep(vec3 q, out float crack) {
  float r = length(q);
  vec3 p = q * (0.80 - 0.20 * uThin) + uDie - q / max(r, 1e-3) * uAge * 0.030;
  vec4 a = texture(uN, p);
  float big = smoothstep(0.42, 0.72, a.r), lump = smoothstep(0.30, 0.68, a.g);
  float f = 0.70 - r + 0.46 * (big - 0.5) + 0.30 * (lump - 0.5);
  crack = 1.0 - lump;
#ifdef FINE
  if (f > -0.22) {
    vec4 b = texture(uN, p * 2.7 + vec3(0.11, uAge * 0.035, 0.37));
    float l2 = smoothstep(0.30, 0.68, b.g), l3 = smoothstep(0.30, 0.70, b.b);
    f += 0.19 * (l2 - 0.5) + 0.085 * (l3 - 0.5);
    crack = crack * 0.42 + (1.0 - l2) * 0.36 + (1.0 - l3) * 0.22;
    if (abs(f) < 0.16) { vec4 e = texture(uN, p * 8.3 - vec3(uAge * 0.05, 0.2, 0.0)); float l4 = smoothstep(0.28, 0.72, e.g * 0.6 + e.b * 0.4); f += 0.065 * (l4 - 0.5); crack += 0.26 * (0.5 - l4); }
  }
#endif
  // (eaten through from within, the older it is)
  return f - uThin * (0.10 + 0.50 * crack);
}
void main() {
  vec3 rd = normalize(vW - cameraPosition), o = uIn * (cameraPosition - uC), d = uIn * rd;
  float A = dot(d, d), B = dot(o, d), C = dot(o, o) - 1.0, D = B * B - A * C;
  if (D <= 0.0) discard;
  D = sqrt(D);
  float t0 = max(0.0, (-B - D) / A), t1 = (-B + D) / A;
  if (t1 <= t0) discard;
  float s = (t1 - t0) / float(STEPS), t = t0 + s * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), one = sqrt(A);
  vec3 col = vec3(0.0), L = normalize(uIn * uSun);
  float left = 1.0, was = -1.0, gone = 0.0;
  for (int i = 0; i < STEPS; i++) {
    if (t > t1) break;
    vec3 q = o + d * t;
    float crack, f = deep(q, crack), step1 = s * 0.72;
#ifdef FINE
    // (its skin is looked for, and not gone past: or how each point is off by its own bit is seen)
    if (f > 0.0 && was < 0.0 && gone > 0.0) { t -= gone * f / (f - was); q = o + d * t; f = max(1e-3, deep(q, crack)); }
#endif
    was = f;
    if (f > 0.0) {
      float k = smoothstep(0.0, 0.07, f) * (1.0 - 0.75 * uThin), a = 1.0 - exp(-k * step1 * one * 20.0);
      // (its skin cools first; the cracks, and what is within, last)
      float h = uHot * (0.10 + 1.75 * pow(max(crack, 0.0), 2.6) + 0.55 * f);
      vec3 c = heat(h);
#ifdef FINE
      float m, sh = 1.0 - 0.80 * smoothstep(-0.02, 0.20, deep(q + L * 0.16, m));
#else
      float sh = 0.30 + 0.70 * clamp(dot(q, L) + 0.3, 0.0, 1.0);
#endif
      // (and soot, lit by the sun from without, and by the fire from below)
      c += (vec3(0.115, 0.088, 0.070) * sh * (1.0 - 0.6 * crack) + vec3(0.007, 0.008, 0.012) + vec3(0.16, 0.036, 0.006) * uHot * crack) * (1.0 - smoothstep(0.30, 0.9, h));
      col += left * a * c;
      left *= 1.0 - a;
      if (left < 0.02) break;
      t += step1;
    } else { gone = max(s, -f * 0.55 / one); t += gone; }
  }
  float all = (1.0 - left) * (1.0 - smoothstep(0.70, 1.0, uThin));
  // (right by us it is seen through: it never fills the whole of the view)
  float by = smoothstep(0.25, 1.1, distance(cameraPosition, uC) / uR);
  gl_FragColor = vec4(min(col, vec3(16.0)) * (1.0 - smoothstep(0.70, 1.0, uThin)), all) * mix(0.35, 1.0, by);
}
`;

export function createBlast({ scene, time, low, sun, noise }) {
  const MOST = low ? 1500 : 5600, U = { uTime: time, uAspect: { value: 1 }, uPxH: { value: 0.002 } };
  const g = new THREE.InstancedBufferGeometry(), A = {};
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  g.setIndex([0, 1, 2, 1, 3, 2]);
  for (const n of ['aFrom', 'aFly', 'aHow']) { A[n] = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4).fill(n === 'aFrom' ? -1e6 : 0.01), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, A[n]); }
  const bits = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: BIT_VS, fragmentShader: `precision highp float;\n${BIT_FS}`, uniforms: U, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  bits.frustumCulled = false;
  bits.renderOrder = 16;
  bits.visible = false;
  scene.add(bits);
  let at = 0, till = -1;

  // (a few of the fires at once: a new one is the oldest one's)
  const pane = new THREE.PlaneGeometry(2, 2), fires = Array.from({ length: low ? 4 : 6 }, () => {
    const u = { uN: { value: noise }, uSun: sun, uC: { value: new V3() }, uIn: { value: new THREE.Matrix3() }, uR: { value: 1 }, uAge: { value: 0 }, uHot: { value: 0 }, uThin: { value: 0 }, uDie: { value: 0 } };
    const m = new THREE.Mesh(pane, new THREE.ShaderMaterial({ vertexShader: FIRE_VS, fragmentShader: `precision highp float;\n${FIRE_FS}`, uniforms: u, defines: low ? { STEPS: 14 } : { STEPS: 40, FINE: 1 }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    m.frustumCulled = false;
    m.renderOrder = 15;
    m.visible = false;
    scene.add(m);
    return { m, u, p: new V3(), v: new V3(), axis: new V3(0, 0, 1), long: 1, r: 1, from: -1e9, life: 1 };
  });
  const y = new V3(), x = new V3();

  // Fire at p: as large as r, for so long (s), from late on; long: how much further it goes along axis
  function fire(p, v, r, life, late = 0, axis = null, long = 1) {
    const F = fires.reduce((q, o) => (o.from + o.life < q.from + q.life ? o : q));
    F.p.copy(p);
    F.v.copy(v);
    if (axis) F.axis.copy(axis);
    Object.assign(F, { r, life, long: axis ? long : 1, from: time.value + late });
    F.u.uDie.value = R() * 7;
  }
  // n of all that is thrown, from about p (wide: how far about; along: a line of it, that way); pace:
  // how fast the quickest of it goes
  function spray(p, v, n, pace, wide, late = 0, along = null) {
    for (let i = 0; i < n; i++) {
      const u = R(), kind = u < 0.42 ? 0 : u < 0.80 ? 1 : 2, j = at;
      at = (at + 1) % MOST;
      y.set(R() - 0.5, R() - 0.5, R() - 0.5);
      if (y.lengthSq() < 1e-4) y.set(0, 1, 0);
      y.normalize();
      x.copy(p).addScaledVector(y, wide * Math.cbrt(R()));
      if (along) x.addScaledVector(along, R() - 0.5);
      const s = pace * (kind === 0 ? 0.25 + 1.0 * R() * R() + 0.25 * R() : kind === 1 ? 0.05 + 0.42 * R() * R() + 0.1 * R() : 0.06 + 0.5 * R()), life = kind === 0 ? 1.4 + 5.5 * R() * R() + 1.5 * R() : kind === 1 ? 6 + 18 * R() : 14 + 26 * R();
      const slow = kind === 0 ? 0.18 + 0.25 * R() : kind === 1 ? 0.05 : 0.012, big = kind === 0 ? 1.3 + 2.4 * R() : kind === 1 ? 2.2 + 5.5 * R() * R() * R() + 1.5 * R() : 1.8 + 2.4 * R();
      A.aFrom.setXYZW(j, x.x, x.y, x.z, time.value + late + 0.05 * R());
      A.aFly.setXYZW(j, y.x * s + v.x, y.y * s + v.y, y.z * s + v.z, life);
      A.aHow.setXYZW(j, kind, big, slow, R());
      till = Math.max(till, time.value + late + life);
    }
    for (const k in A) A[k].needsUpdate = true;
  }
  const clear = () => { for (const F of fires) F.from = -1e9; till = -1; };
  // h: how many pixels high all of it is; k: how much of it there is, for whoever is that far off
  function step(dt, aspect, h, k) {
    U.uAspect.value = aspect;
    U.uPxH.value = (low ? 2.4 : 2.1) / h;
    bits.visible = till > time.value && k > 0.3;
    for (const F of fires) {
      const t = time.value - F.from, on = t >= 0 && t < F.life && k > 0.3;
      F.m.visible = on;
      if (!on) continue;
      F.p.addScaledVector(F.v, dt);
      const q = t / F.life, big = F.r * (0.16 + 0.70 * (1 - Math.exp(-t * 2.6 * (4 / F.life))) + 0.20 * q);
      F.u.uC.value.copy(F.p);
      F.u.uR.value = big * Math.max(1, F.long);
      F.u.uAge.value = t * (5 / F.life);
      F.u.uHot.value = 0.15 + 1.9 * Math.exp(-q * 7);
      F.u.uThin.value = ramp(q, 0.22, 1.05);
      // (longer one way than the others: undone, that is what makes it a ball)
      const e = F.axis, s = 1 / (big * F.long), c = 1 / big, w = s - c;
      F.u.uIn.value.set(c + w * e.x * e.x, w * e.x * e.y, w * e.x * e.z, w * e.y * e.x, c + w * e.y * e.y, w * e.y * e.z, w * e.z * e.x, w * e.z * e.y, c + w * e.z * e.z);
    }
  }
  return { fire, spray, step, clear, meshes: [bits, ...fires.map((F) => F.m)] };
}
