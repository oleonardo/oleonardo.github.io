// The ship at anchor off the road (tools/objetos: nave): the one thing out there the guide sets
// foot on. She lies where the way to the projects begins, a landing ring forward, a hangar lit
// behind it; two arms by the ring, that take off the guide what it has found (flight.js, stepBay).
// Here is where she is, what there is to be seen of her besides her hull (her engines, her
// lamps, the shadow of who stands on her), and the view there is of the ring.
//
// Her own measures are the model's (its x to the bow, y up, z to starboard), K to one of them.
import * as THREE from 'three';
import { SUN } from './flight-map.js';

const V3 = THREE.Vector3;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = (x) => clamp(x, 0, 1);
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const mix = (a, b, k) => a + (b - a) * k;
const damp = (k, dt) => 1 - Math.exp(-k * dt);

// (turned so that the sun comes over her port bow, and her ring looks back the way one comes)
const K = 2.3, YAW = -1.0;
const PAD = new V3(5.6, 0.03, 0), RING = 3.3, ARM = [2.05, 1.95]; // (as built: objetos.py, NAVE)
const Q = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), YAW), Qi = Q.clone().invert();
const AT = new V3(-330, 168, -560);
const out = (x, y, z, o = new V3()) => o.set(x, y, z).multiplyScalar(K).applyQuaternion(Q).add(AT);

// what the flight has to know of her: her middle, how large, from how near one is at her; where
// the ring is; and what cannot be flown through (an egg, by its half axes)
export const VESSEL = { id: 'nave', name: 'Nave', n: '', ship: true, world: null, c: AT, p: AT, r: 40, mark: 30, reach: 150, d: 1e9, pad: out(PAD.x, PAD.y, PAD.z), HULL: new V3(20.5, 7.4, 12.4).multiplyScalar(K) };
// (round what the way down to her has to go: { c, keep })
export const BULK = [[-6.5, 3.2, 0, 7.4], [-14, 0, 0, 6], [-9.4, -1.5, 9.6, 5], [-9.4, -1.5, -9.6, 5], [0.5, -7.2, 0, 6.6], [7.6, -7.4, 0, 6.4]].map(([x, y, z, r]) => ({ c: out(x, y, z), keep: r * K }));
// (and clear of rocks: points all over her)
export const ROOM = [-24, -12, 0, 12, 24].flatMap((x) => [-12, 0, 12].map((z) => out(x, 0, z)));
// Out of her hull, along the shortest way: → how deep in it p was (0: clear of it); n: which way.
const inn = new V3();
export function hullAt(p, n) {
  inn.subVectors(p, AT).applyQuaternion(Qi);
  const H = VESSEL.HULL, k = Math.hypot(inn.x / H.x, inn.y / H.y, inn.z / H.z);
  if (k >= 1) return 0;
  n.set(inn.x / (H.x * H.x), inn.y / (H.y * H.y), inn.z / (H.z * H.z)).normalize().applyQuaternion(Q);
  return inn.length() * (1 / Math.max(k, 0.05) - 1);
}

const FIRE_VS = `
attribute vec4 aAt; // where its bell ends, how wide
attribute float aSeed;
varying vec3 vN, vE;
varying vec2 vP;
uniform float uBurn;
void main() {
  // (y down its length, 0 at the bell)
  float w = mix(0.86, 0.10, pow(clamp(position.y, 0.0, 1.0), 0.75)), l = 2.6 + 3.4 * uBurn;
  vec3 p = aAt.xyz + vec3(-position.y * aAt.w * l, position.x * aAt.w * w, position.z * aAt.w * w);
  vec4 e = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * vec3(0.25, position.x, position.z));
  vE = normalize(-e.xyz);
  vP = vec2(position.y, aSeed);
  gl_Position = projectionMatrix * e;
}
`;
const FIRE_FS = `
precision highp float;
varying vec3 vN, vE;
varying vec2 vP;
uniform float uTime, uBurn, uOn;
void main() {
  // (never a hair out of 0..1: a power of less than nothing is no number, and its glow is white)
  float face = clamp(abs(dot(normalize(vN), normalize(vE))), 0.0, 1.0), y = clamp(vP.x, 0.0, 1.0);
  float flick = 0.86 + 0.14 * sin(uTime * 31.0 + vP.y * 17.0) * sin(uTime * 19.0 + vP.y * 5.0 - y * 9.0);
  float core = pow(face, 3.0) * exp(-y * 3.4), body = pow(face, 1.4) * pow(1.0 - y, 1.8);
  // (the shocks in it, standing)
  float knots = 0.72 + 0.28 * cos(y * 26.0 - 0.6);
  vec3 c = vec3(1.0, 0.36, 0.07) * body * 0.62 * knots + vec3(1.0, 0.80, 0.52) * core * 2.1;
  gl_FragColor = vec4(c * flick * uOn * (0.55 + 0.75 * uBurn), 1.0);
}
`;
// Her small lights: { where, how large, what it does (0 leads in to the ring, 1 flashes, 2 burns) }
const GLOW_VS = `
attribute vec4 aAt;
attribute vec3 aHow; // which, when, how bright
varying vec2 vQ;
varying vec3 vC;
uniform float uTime, uCall, uBurn;
void main() {
  float k = aHow.z;
  vec3 c = vec3(1.0, 0.46, 0.12);
  if (aHow.x < 0.5) k *= 0.16 + (0.25 + 1.5 * uCall) * pow(fract(aHow.y - uTime * mix(0.35, 0.9, uCall)), 6.0);
  else if (aHow.x < 1.5) { float f = fract(uTime * 0.62 + aHow.y); k *= smoothstep(0.0, 0.02, f) * smoothstep(0.16, 0.03, f); c = vec3(1.0, 0.86, 0.68); }
  else { k *= 0.55 + 0.6 * uBurn + 0.05 * sin(uTime * 27.0 + aHow.y * 9.0); c = vec3(1.0, 0.42, 0.10); }
  vC = c * k;
  vQ = position.xy;
  vec4 e = modelViewMatrix * vec4(aAt.xyz, 1.0);
  // (a little nearer than what it is on; and never less than there is of it to see)
  e.xyz *= 1.0 - 0.6 * aAt.w / max(length(e.xyz), 1.0);
  e.xy += position.xy * aAt.w * ${K.toFixed(2)};
  gl_Position = projectionMatrix * e;
}
`;
const GLOW_FS = `
precision highp float;
varying vec2 vQ;
varying vec3 vC;
uniform float uOn;
void main() {
  float r = length(vQ);
  if (r > 1.0) discard;
  float a = max(1.0 - r, 0.0);
  gl_FragColor = vec4(vC * (0.22 * a * a + 1.5 * pow(a, 9.0)) * uOn, 1.0);
}
`;
// On the ring: the shadow of the guide as the sun throws it, the light about its feet, and the
// ring's own, that closes on it as it comes down.
const FLOOR_VS = `
varying vec2 vP;
void main() { vP = position.xy * 4.4; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const FLOOR_FS = `
precision highp float;
varying vec2 vP; // from the middle of the ring: to the bow, to starboard
uniform vec3 uMan, uSun; // its feet; the sun
uniform vec2 uSide;
uniform vec4 uTall; // how tall it is, how thick; how much of it is here; the ring's light
uniform float uOn, uTime, uWork;
void main() {
  vec3 p = vec3(vP.x, 0.0, vP.y), a = uMan + vec3(0.0, uTall.y, 0.0), ab = vec3(0.0, uTall.x - 2.0 * uTall.y, 0.0);
  // (how near the light on its way here goes by it)
  float t = 0.0, l = 0.0;
  vec3 w = p - a;
  float b = dot(uSun, ab), c = dot(ab, ab), d = dot(uSun, w), e = dot(ab, w), D = c - b * b;
  t = max((b * e - c * d) / max(D, 1e-4), 0.0);
  l = clamp((e + t * b) / c, 0.0, 1.0);
  t = max(dot(uSun, a + ab * l - p), 0.0);
  float near = length(p + uSun * t - a - ab * l), soft = 0.05 + 0.05 * t;
  float sh = (1.0 - smoothstep(uTall.y - soft, uTall.y + soft, near)) * step(0.001, t);
  // (and right under it, where no light gets to at all)
  float r = length(vP - uMan.xz), under = 0.75 * exp(-r * r / (0.06 + 0.5 * uMan.y * uMan.y)) / (1.0 + 3.0 * uMan.y);
  // (and closer still, under each of its feet: across is how it is turned)
  for (int i = 0; i < 2; i++) {
    vec2 o1 = vP - uMan.xz - uSide * (i == 0 ? 1.0 : -1.0);
    under = max(under, 0.97 * exp(-dot(o1, o1) / 0.0095) * exp(-uMan.y * 22.0));
  }
  float q = length(vP), dark = 1.0 - (1.0 - 0.80 * sh) * (1.0 - under);
  dark *= uTall.z * smoothstep(4.3, 3.6, q);
  // the ring: lit, and waves of it going in
  float px = fwidth(q) + 0.01, wave = pow(fract(q * 0.42 + uTime * 0.55), 9.0) * smoothstep(3.2, 2.4, q) * smoothstep(0.35, 0.9, q);
  float rim = exp(-pow((q - 3.27) / 0.16, 2.0)) * 0.55 + exp(-abs(q - 3.27) * 2.2) * 0.10;
  float foot = exp(-pow((q - 0.485) / 0.05, 2.0)) * 0.7 + exp(-q * q * 1.6) * 0.07;
  float scan = uWork * (exp(-pow((q - 1.47) / 0.07, 2.0)) * (0.8 + 0.4 * sin(uTime * 9.0)) + 0.22 * exp(-q * 1.1));
  vec3 lit = vec3(1.0, 0.46, 0.12) * (uTall.w * (rim + 0.36 * wave) + foot * max(uTall.w, 0.35) + scan);
  gl_FragColor = vec4(lit * (1.0 - 0.8 * dark), dark) * uOn;
}
`;
const BEAM_FS = `
precision highp float;
varying vec2 vUv;
uniform float uTime, uK;
void main() {
  float x = abs(vUv.x - 0.5) * 2.0, run = 0.65 + 0.35 * sin(vUv.y * 40.0 - uTime * 38.0);
  gl_FragColor = vec4(vec3(1.0, 0.58, 0.22) * pow(max(1.0 - x, 0.0), 2.5) * run * uK * (0.35 + 0.65 * vUv.y), 1.0);
}
`;

// thing, ball, lampOf: how an object is brought in and lit (flight-objects.js)
export function createVessel({ thing, ball, lampOf, clock }) {
  // call: how much of her attention there is for who is coming in; man: where the guide is over
  // the ring (from its middle, in her measures; its feet), and how much of it; aboard; work: how
  // far they are into taking off it what it has (0..1, or -1); eye: from where the arms are seen
  const S = { side: new THREE.Vector2(0.1, 0.07), call: 0, man: new V3(0, 9, 0), here: 0, aboard: 0, work: -1, busy: 0 };
  const sunIn = SUN.clone().applyQuaternion(Qi);
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const uOn = { value: 0 }, uTime = clock, uCall = { value: 0 }, uBurn = { value: 0.2 };
  let fx = null;
  function dress(o) {
    fx = new THREE.Group();
    // her engines: [x, y, z, how wide], as built
    const bells = [[-18.0, -1.15, 0, 1.25], [-17.45, -2.15, 1.85, 0.95], [-17.45, -2.15, -1.85, 0.95], [-15.75, -1.55, 9.6, 1.12], [-15.75, -1.55, -9.6, 1.12]];
    const cone = new THREE.CylinderGeometry(1, 1, 1, 28, 10, true).translate(0, 0.5, 0), fire = new THREE.InstancedBufferGeometry();
    fire.index = cone.index;
    fire.setAttribute('position', cone.attributes.position);
    fire.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(bells.flat()), 4));
    fire.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(bells.map((_, i) => i * 1.7)), 1));
    fire.instanceCount = bells.length;
    fx.add(new THREE.Mesh(fire, new THREE.ShaderMaterial({ vertexShader: FIRE_VS, fragmentShader: FIRE_FS, uniforms: { uTime, uBurn, uOn }, side: THREE.DoubleSide, ...add })));
    // her lamps
    const L = [], edge = [[-1.9, 5.15], [6.0, 5.15], [10.4, 4.75], [12.75, 3.55]];
    const wide = (x) => { for (let i = 0; i < 3; i++) if (x <= edge[i + 1][0]) return mix(edge[i][1], edge[i + 1][1], (x - edge[i][0]) / (edge[i + 1][0] - edge[i][0])); return 3.55; };
    for (let x = -1.2; x < 12.4; x += 1.42) for (const s of [1, -1]) L.push([x, 0.12, s * (wide(x) - 0.17), 0.42, 0, Math.abs(x - PAD.x) * 0.13, 1]);
    for (let i = 0; i < 3; i++) L.push([12.2 - i * 0.82, 0.08, 0, 0.7, 0, (6.6 - i * 0.82) * 0.13, 0.9]);
    for (const s of [1, -1]) L.push([18.1, -1.15, s * 2.52, 0.9, 1, s * 0.03, 1.1], [-11.35, 0.95, s * 9.6, 0.8, 1, 0.5 + s * 0.03, 1.1], [-13.7, 4.4, s * 3.55, 0.6, 1, 0.25, 0.8]);
    for (const [x, y, z, w] of bells) L.push([x + 0.2, y, z, w * 3.1, 2, x + z, 0.85]);
    for (const s of [1, -1]) L.push([-4.75, -1.55, s * 9.6, 2.6, 2, s, 0.34]);
    const quad = new THREE.InstancedBufferGeometry();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    quad.setIndex([0, 1, 2, 1, 3, 2]);
    quad.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap((l) => l.slice(0, 4))), 4));
    quad.setAttribute('aHow', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap((l) => l.slice(4))), 3));
    quad.instanceCount = L.length;
    fx.add(new THREE.Mesh(quad, new THREE.ShaderMaterial({ vertexShader: GLOW_VS, fragmentShader: GLOW_FS, uniforms: { uTime, uCall, uBurn, uOn }, ...add })));
    // the ring's light, and the shadow on it
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      vertexShader: FLOOR_VS, fragmentShader: FLOOR_FS, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uMan: { value: S.man }, uSun: { value: sunIn }, uSide: { value: S.side }, uTall: { value: new THREE.Vector4(1.98 / K, 0.19, 0, 0) }, uOn, uTime, uWork: { value: 0 } },
    }));
    floor.scale.setScalar(4.4);
    // (its x to the bow, its y to starboard: lying down)
    floor.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(1, 0, 0), new V3(0, 0, 1), new V3(0, -1, 0)));
    floor.material.side = THREE.DoubleSide;
    floor.position.copy(PAD).setY(0.052);
    fx.floor = floor;
    fx.add(floor);
    // and what goes from each hand to it
    fx.beams = [0, 1].map(() => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: BEAM_FS, uniforms: { uTime, uK: { value: 0 } }, side: THREE.DoubleSide, ...add }));
      m.visible = false;
      fx.add(m);
      return m;
    });
    for (const m of fx.children) { m.frustumCulled = false; m.renderOrder = 14; }
    floor.renderOrder = 13;
    o.group.add(fx);
  }

  // ---------- the arms ----------
  // Each two bones, shoulder to hand: where the hand is to be is gone after, the elbow is up.
  const arms = [0, 1].map((i) => ({ i, s: i ? 1 : -1, hand: new V3(), v: new V3(), to: new V3(), tip: new V3(), set: false }));
  const d = new V3(), f = new V3(), up = new V3(), side = new V3(), elbow = new V3(), m4 = new THREE.Matrix4(), va = new V3(), vb = new V3();
  const point = (n, dir) => { n.quaternion.setFromRotationMatrix(m4.makeBasis(va.crossVectors(dir, side).normalize(), dir, side)); };
  function stepArm(A, o, t, dt) {
    const U = o.nodes[`up${A.i}`], F = o.nodes[`fo${A.i}`], sh = U.userData.home, w = S.busy, in1 = -A.s, sway = A.i * 2.1;
    // at rest, folded by the rail; somebody there, up and turned to them; at work, right at it,
    // each at its own height, going over it
    const rest = va.set(sh.x - 1.25, sh.y + 0.75 + 0.03 * Math.sin(t * 0.7 + sway), sh.z + in1 * 0.55);
    const wake = vb.set(sh.x + 0.35, sh.y + 1.95 + 0.07 * Math.sin(t * 0.9 + sway), sh.z + in1 * (1.55 + 0.05 * Math.sin(t * 0.6 + sway)));
    A.to.lerpVectors(rest, wake, smooth(Math.max(S.aboard, S.call * 0.8)));
    const y = PAD.y + 0.12 + 0.72 * clamp01(S.work + (A.i ? 0.10 : -0.04)), a1 = 0.5 * Math.sin(t * 2.3 + sway);
    A.to.lerp(va.set(PAD.x - 0.30 + 0.34 * a1, y + 0.35 + 0.05 * Math.sin(t * 7.1 + sway), sh.z + in1 * (Math.abs(sh.z) - 1.18)), smooth(w));
    if (!A.set) { A.set = true; A.hand.copy(A.to); }
    // (a spring, a little under: they are machines, and quick)
    A.v.addScaledVector(d.subVectors(A.to, A.hand), 46 * dt).multiplyScalar(Math.exp(-9.5 * dt));
    A.hand.addScaledVector(A.v, dt);
    d.subVectors(A.hand, sh);
    const L = clamp(d.length(), 0.5, ARM[0] + ARM[1] - 0.02);
    d.normalize();
    side.set(0, 1, 0).cross(d);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0); else side.normalize();
    up.crossVectors(d, side);
    const x = (L * L + ARM[0] * ARM[0] - ARM[1] * ARM[1]) / (2 * L), h = Math.sqrt(Math.max(0, ARM[0] * ARM[0] - x * x));
    elbow.copy(d).multiplyScalar(x).addScaledVector(up, h);
    U.position.copy(sh);
    F.position.copy(sh).add(elbow);
    A.tip.copy(d).multiplyScalar(L).add(sh);
    f.subVectors(A.tip, F.position).normalize();
    point(U, elbow.normalize());
    point(F, f);
    A.tip.addScaledVector(f, 0.12);
    const B = fx.beams[A.i], on = ramp(w, 0.75, 1) * (S.work >= 0 && S.work < 1 ? 1 : 0);
    B.visible = on > 0.01;
    if (B.visible) {
      // (turned to who looks, about its own length)
      B.position.copy(A.tip);
      va.set(PAD.x, y, 0).sub(A.tip);
      const l = va.length();
      va.divideScalar(l);
      side.copy(S.eye).sub(A.tip).cross(va).normalize();
      B.quaternion.setFromRotationMatrix(m4.makeBasis(side, va, vb.crossVectors(side, va)));
      B.scale.set(0.11 + 0.05 * Math.sin(t * 43 + sway), l, 1);
      B.material.uniforms.uK.value = on * 2.2;
    }
  }
  S.eye = new V3(0, 20, 0);

  const WARM = new V3(1.5, 0.84, 0.36), BURNT = new V3(1.6, 0.9, 0.38), WHITE = new V3(1.5, 1.34, 1.14), at = [out(-3.6, 2.0, 0), out(-19, -1.6, 0), out(PAD.x + 2.4, 5.4, 3.4)];
  const T = thing('nave', [-9, -9], (o, T1) => {
    o.group.position.copy(AT);
    o.group.quaternion.copy(Q);
    o.group.scale.setScalar(K);
    ball(o, T1);
  }, (o, t, dt, T1) => {
    uOn.value = smooth((T1.on - 0.35) / 0.65);
    uCall.value += (S.call - uCall.value) * damp(4, dt);
    uBurn.value = 0.16 + 0.05 * Math.sin(t * 0.8);
    const N = o.nodes, floor = fx.floor.material.uniforms;
    for (const A of arms) stepArm(A, o, t, dt);
    floor.uTall.value.z = S.here;
    floor.uTall.value.w = Math.max(uCall.value, 0.6 * S.aboard) * (1 - 0.5 * S.busy);
    floor.uWork.value = S.busy;
    N.deck.userData.U.uHot.value = 0.10 + 0.5 * uCall.value + 0.3 * S.busy;
    N.tower.userData.U.uHot.value = 0.12 + 0.12 * uCall.value;
    N.hull.userData.U.uHot.value = N.drive.userData.U.uHot.value = 0.10;
    for (const n of ['up0', 'up1', 'fo0', 'fo1']) N[n].userData.U.uHot.value = 0.05 + 1.1 * S.busy;
    // the light out of the hangar, that of her engines, and the lamps over the ring, that come
    // on for who comes in
    for (const n of ['deck', 'tower']) lampOf(N[n].userData.U, 1, at[0], WARM, 8.5 * K);
    for (const n of ['hull', 'drive']) lampOf(N[n].userData.U, 1, at[1], BURNT, 7 * K);
    for (const n of ['deck', 'tower', 'up0', 'up1', 'fo0', 'fo1']) lampOf(N[n].userData.U, 2, at[2], va.copy(WHITE).multiplyScalar(0.10 + 0.22 * Math.max(uCall.value, S.aboard)), 11 * K);
  }, { own: true, made: dress });

  // How the ring is looked at (V: { p, q, fov }; o: where on the screen the guide stands: x, y, how
  // far; yaw: how it is turned to us). From her starboard bow, the hangar behind it; a little
  // to and fro, as whoever floats there would.
  const dir = new V3(), rt = new V3(), un = new V3(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), Y = new V3(0, 1, 0);
  function berth(V, o, view, half, t) {
    const tall = view.tall, side1 = tall ? 0.80 : 0.94;
    const y = Math.PI / 2 - side1 + YAW + 0.022 * Math.sin(t * 0.23), p = (tall ? -0.20 : -0.13) + 0.010 * Math.sin(t * 0.31);
    o.set(tall ? 0 : -0.27, tall ? 0.10 : -0.20, tall ? 11.5 : 8.6);
    o.yaw = tall ? 0.32 : 0.46;
    V.fov = view.fov;
    V.q.setFromEuler(eul.set(p, y, 0, 'YXZ'));
    const h = Math.tan((V.fov * Math.PI) / 360), w = h * (view.w / view.h);
    dir.set(0, 0, -1).applyQuaternion(V.q);
    rt.set(1, 0, 0).applyQuaternion(V.q);
    un.set(0, 1, 0).applyQuaternion(V.q);
    // (from one of its feet to the other, turned as it is)
    inn.copy(rt).multiplyScalar(Math.cos(o.yaw)).addScaledVector(dir, Math.sin(o.yaw)).setY(0).normalize().applyQuaternion(Qi);
    S.side.set(inn.x, inn.z).multiplyScalar(0.126);
    V.p.copy(VESSEL.pad).addScaledVector(Y, half).addScaledVector(dir, -o.z).addScaledVector(rt, -o.x * w * o.z).addScaledVector(un, -o.y * h * o.z);
  }
  // where the guide is over her, and where it is looked at from
  function watch(feet, eye) {
    S.man.subVectors(feet, VESSEL.pad).applyQuaternion(Qi).divideScalar(K);
    S.eye.subVectors(eye, AT).applyQuaternion(Qi).divideScalar(K);
    const off = Math.hypot(S.man.x, S.man.z);
    S.here = (1 - ramp(off, 3.0, 4.2)) * (1 - ramp(S.man.y, 3, 8)) * (S.man.y > -0.3 ? 1 : 0);
    S.man.y = Math.max(0, S.man.y);
  }
  return { S, T, berth, watch };
}
