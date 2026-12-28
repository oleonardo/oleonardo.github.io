// The wave that leaves the reactor in its chest (flight.js, stepCall), as it is seen over the guide
// itself: a breath drawn in to it, and then ring after ring out of it, each a shell that grows past
// us, with finer ones in its wake and a thread of current running in it. Out there it goes on as
// flight-surge.js has it. No blast: its core let go of is avatar-nova.js's.
import * as THREE from 'three';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));

const VS = 'varying vec2 vU; void main() { vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// (all of it in heights of its body, from the middle of the reactor)
const FS = `
uniform float uS, uT, uGlow, uCore, uPx;
uniform vec2 uBar; // (from where up to where the picture is, between the bars: px)
uniform vec3 uR, uA;
uniform vec2 uIn;
varying vec2 vU;
float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() {
  if (gl_FragCoord.y < uBar.x || gl_FragCoord.y > uBar.y) discard;
  vec2 p = vU * uS;
  float r = length(p), k = 0.0, hot = 0.0;
  vec2 d = p / max(r, 1e-4);
  for (int i = 0; i < 3; i++) {
    float R = i == 0 ? uR.x : i == 1 ? uR.y : uR.z, A = i == 0 ? uA.x : i == 1 ? uA.y : uA.z;
    if (A < 0.004 || r > R * 1.25 + 0.05) continue;
    float o = r - R, w = max(0.007 + 0.016 * R, 1.6 * uPx), s = float(i) * 5.0;
    // (its wake)
    float gap = 0.030 + 0.062 * R, x = min(o, 0.0), wake = step(o, 0.0) * exp(x / (0.05 + 0.20 * R)) * pow(0.5 + 0.5 * cos(x / gap * 6.2831853), 3.0);
    k += A * wake * 0.36;
    if (o < -0.10 * (0.4 + R) || o > 0.05 * (0.4 + R)) continue;
    // (its edge: hard ahead, soft behind; and the current in it. Only where they are: they are
    // the dear part of it)
    float live = 0.72 + 0.56 * n3(vec3(d * 3.4, uT * 1.6 + s)), e = o > 0.0 ? exp(-o * o / (w * w * 0.10)) : exp(o / w);
    float off = (n3(vec3(d * 7.0, uT * 5.0 + s)) - 0.5) * 0.055 * (0.25 + R) + (n3(vec3(d * 26.0, uT * 9.0 + s)) - 0.5) * 0.018 * (0.25 + R);
    float c = abs(o + 0.022 * (0.4 + R) - off) / (w * 0.32), run = smoothstep(0.42, 0.72, n3(vec3(d * 2.6, uT * 2.6 + s + 40.0)));
    k += A * (e * live + exp(-c * c) * run * 0.9);
    hot += A * (e * e * e * live * 0.75 + exp(-c * c * 2.0) * run * 0.8);
  }
  if (uIn.y > 0.004) { float o = r - uIn.x; k += uIn.y * (o < 0.0 ? exp(-o * o * 9000.0) : exp(-o * 16.0)); }
  // (the reactor itself)
  k += uGlow * (exp(-r * 15.0) * 1.1 + exp(-r * 4.6) * 0.20);
  hot += uGlow * exp(-r * r / (uCore * uCore)) * 1.5;
  gl_FragColor = vec4(vec3(0.09, 0.84, 0.71) * k + vec3(0.80, 1.0, 0.96) * hot, 0.0);
}`;

// How far a ring has got so long after it left (s), in heights of its body, for who stands so many
// of them off (D): it grows about the reactor, faster and faster, and is by us.
const D = 2.5, SPEED = 1.7, BY = 0.94;
const gone = (t) => (SPEED * t) / D;
const size = (t) => { const s = Math.min(BY, gone(t)); return (D * s) / Math.sqrt(1 - s * s); };

export function makePulse() {
  const U = { uS: { value: 1 }, uT: { value: 0 }, uGlow: { value: 0 }, uCore: { value: 0.03 }, uPx: { value: 0.003 }, uBar: { value: new THREE.Vector2(0, 1e5) }, uR: { value: new THREE.Vector3() }, uA: { value: new THREE.Vector3() }, uIn: { value: new THREE.Vector2() } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: `precision highp float;\n${FS}`, uniforms: U, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true }));
  mesh.frustumCulled = mesh.visible = false;
  mesh.renderOrder = 12;
  // W: { k: how far it is drawn in (0..1); t: since the first ring left (s); lag: when each leaves;
  //    px: how far each has got, for who asks (px); bar: how tall the bars are, over
  //    and under the picture (px) }; at: where the reactor is; H: how tall it is
  //    there; full: how far off the farthest corner is; h: how tall it is on the screen (px);
  // tall: how tall that is (px), dpr: and how fine
  // Gives back how bright its reactor is.
  let glow = 0;
  function step(dt, W, at, H, full, h, time, tall, dpr) {
    let far = 0, want = 0.85 * W.k * W.k;
    W.lag.forEach((late, i) => {
      const t = W.t - late, on = t > 0 && gone(t) < BY, R = on ? 0.035 + size(t) : 0;
      U.uR.value.setComponent(i, R);
      U.uA.value.setComponent(i, on ? (1 - 0.12 * i) * ramp(t, 0, 0.05) * (1 - ramp(gone(t), 0.52, BY)) : 0);
      W.px[i] = on ? R * h : 0;
      far = Math.max(far, R);
      if (t > 0) want = Math.max(want, 1.25 * Math.exp(-t * 4.2));
    });
    glow += (want - glow) * (1 - Math.exp(-(want > glow ? 26 : 7) * dt));
    // (drawn in, twice, the second time from nearer)
    const q = (W.k * 2) % 1, b = W.k >= 1 ? 0 : W.k;
    U.uIn.value.set(0.04 + (W.k < 0.5 ? 0.62 : 0.44) * (1 - q) * (1 - q), b > 0 ? 0.42 * Math.sin(Math.PI * q) : 0);
    mesh.visible = glow > 0.006 || far > 0;
    if (!mesh.visible) return 0;
    const s = Math.min(full / H, Math.max(0.95, far * 1.26 + 0.06));
    U.uS.value = s;
    U.uT.value = time % 600;
    U.uBar.value.set(W.bar * dpr, (tall - W.bar) * dpr);
    U.uGlow.value = glow;
    U.uCore.value = 0.020 + 0.020 * glow;
    U.uPx.value = 1 / Math.max(h, 1);
    mesh.position.copy(at);
    mesh.scale.setScalar(s * H);
    return glow;
  }
  return { mesh, step };
}
