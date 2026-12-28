// What there is to be found out there, by whoever flies: five steps of a career (flight-career.js),
// each sealed in a core that hangs in the open. Come near one and it comes to the guide by
// itself, into its hand, opens there, and what is in it is a part of its body from then on: it
// does something it could not do before. (What each does is flight.js's to say, and how it is
// taken avatar-gain.js's; here is what else is seen of it: the cores and their light, the two
// agents, the shield, the lance, the rings.)
//
// All of it is teal: that is the colour of the agents, and of the guide's own core. None of it is
// what one is there for: a signal lights up for who looks at it, from some way off (LOOKS), and is
// but a glimmer to who only passes by it (NEAR); what is seen from anywhere is where the story
// goes on (flight-lead.js). Once all of that has been seen, the nearest signal still to be found is alight
// from anywhere: that one, and as it is taken the next. (The core for its chest is one of them: as
// long as that is not out there yet, what is alight is the way to it, the next ring of its track.)
import * as THREE from 'three';
import { STREAK } from './flight-shots.js';
import { GATE, TRACK, out } from './flight-map.js';
import { CORE, coreGeometry } from './flight-nova.js';
import { stage } from './flight-career.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const mix = (a, b, k) => a + (b - a) * k;

// key: what it is called in flight.js; h: which of the model's hearts is in it
// How near one has to be for a signal to be seen at all, and for all of it to be there (units).
export const NEAR = [760, 430];
// And from how far off it lights up all the same, for the guide that looks straight at it.
export const LOOKS = [1700, 1150];
export const RELICS = [['guard', 4], ['thrust', 0], ['chain', 3], ['search', 1], ['agents', 2]].map(([key, h]) => ({ ...stage(key), h }));

// Where they are: one by each area, off its road, clear of the zones of the places. (By the
// voyage's own cameras: what is ahead of us at the start is not the same on a tall screen.)
export function relicSpots(voyage) {
  const o = { p: new V3(), q: new THREE.Quaternion(), fov: 50 };
  const by = (s, x, y, z) => { voyage.pose(s, o); return new V3(x, y, -z).applyQuaternion(o.q).add(o.p); };
  // (and the core for its chest: in the cradle at the end of the training track, once that is open)
  return [by(0, -22, 26, 330), new V3(24, 215, 3110), out(-20, 178, -1560), GATE.c.clone().add(new V3(250, 230, -1080)), by(10.5, -160, 150, -40), TRACK.end.p.clone()];
}

// ---------------------------------------------------------------------------
// Light, drawn
// ---------------------------------------------------------------------------
// A glow that faces us, never smaller than can be seen: a core's, with a ring that goes out from
// it now and then.
const GLOW_VS = `
attribute vec4 aAt;  // where, and how bright
attribute vec4 aHow; // its dice; how large (units); and at least (px); whether it calls (0..1)
uniform float uPx;
varying vec2 vU;
varying vec3 vK;
varying float vNear;
void main() {
  if (aAt.w < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 v = viewMatrix * vec4(aAt.xyz, 1.0);
  float d = max(1.0, -v.z), least = d * uPx / projectionMatrix[1][1] * aHow.z;
  // (near a core there is the core itself to be seen)
  vK = vec3(aAt.w, aHow.x, aHow.w);
  vNear = mix(0.0, 1.0 - smoothstep(18.0, 110.0, d), step(0.01, aHow.w));
  v.xy += position.xy * max(aHow.y, least);
  vU = position.xy;
  gl_Position = projectionMatrix * v;
}
`;
const GLOW_FS = `
uniform float uTime;
varying vec2 vU;
varying vec3 vK;
varying float vNear;
void main() {
  float r = length(vU);
  if (r > 1.0) discard;
  float beat = 0.75 + 0.25 * sin(uTime * 2.2 + vK.y * 6.28), t = fract(uTime * 0.42 + vK.y), w = (r - 0.06 - t * 0.9) * mix(20.0, 9.0, t);
  // (from near by its hard middle gives way to the core itself; the air about it stays alight)
  float hard = 1.0 - vNear;
  vec3 c = vec3(0.80, 1.0, 0.95) * exp(-r * r * 190.0) * 5.0 * hard * hard + vec3(0.10, 0.80, 0.66) * (exp(-r * r * 26.0) * mix(0.85, 0.30, vNear) + exp(-r * r * 7.0) * 0.26 * vNear + exp(-r * 5.0) * 0.16);
  c += vec3(0.42, 1.0, 0.90) * (exp(-abs(vU.x) * 90.0 - abs(vU.y) * 6.5) + exp(-abs(vU.y) * 90.0 - abs(vU.x) * 6.5)) * 0.8 * vK.z * hard;
  c = c * beat + vec3(0.16, 0.90, 0.76) * exp(-w * w) * (1.0 - t) * (1.0 - t) * 0.75 * vK.z;
  gl_FragColor = vec4(c * vK.x * smoothstep(1.0, 0.7, r), 1.0);
}
`;
// From one to the next: a lance, white in the middle, with a shiver along it.
const LINK_VS = `
attribute vec4 aA; // from; and when
attribute vec4 aB; // to; and how wide
uniform float uTime;
varying float vT;
${STREAK}
void main() { vT = (uTime - aA.w) / 0.46; if (vT < 0.0 || vT > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } streak(aA.xyz, aB.xyz, aB.w * (1.0 - 0.6 * vT)); }
`;
const LINK_FS = `
uniform float uTime;
varying vec2 vU;
varying float vT;
void main() {
  float q = 1.0 - vT, bend = 0.30 * sin(vU.y * 9.0 + uTime * 60.0) * sin(vU.y * 23.0 - uTime * 41.0) * (1.0 - vU.y * vU.y), x = vU.x - bend, x2 = vU.x * vU.x;
  vec3 c = vec3(0.86, 1.0, 0.97) * exp(-x * x * 60.0) * 9.0 * q + vec3(0.09, 0.85, 0.70) * exp(-x2 * 5.0) * 2.6;
  gl_FragColor = vec4(c * q * q * smoothstep(1.0, 0.55, x2) * smoothstep(1.0, 0.94, abs(vU.y)), 1.0);
}
`;
// A ring that goes out, across the way it flies.
const RING_VS = `varying vec2 vU; void main() { vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RING_FS = `
uniform float uT;
uniform vec3 uTint;
varying vec2 vU;
void main() {
  float r = length(vU), q = 1.0 - uT, a = atan(vU.y, vU.x);
  if (r > 1.0) discard;
  float w = (r - 0.90) * mix(16.0, 40.0, uT), torn = 0.80 + 0.20 * sin(a * 3.0 + uT * 5.0) * sin(a * 7.0 - uT * 9.0);
  float c = exp(-w * w) * 1.5 * torn + pow(smoothstep(0.30, 0.90, r), 3.0) * step(r, 0.90) * 0.20;
  gl_FragColor = vec4((uTint * c + vec3(0.9, 1.0, 1.0) * exp(-w * w * 5.0) * 0.5) * q * q, 1.0);
}
`;
// The shield: a ball of struts about it, seen where it is grazed and at its edge.
const SHIELD_VS = `
attribute vec3 aB;
varying vec3 vB, vN, vV, vO;
void main() {
  vB = aB;
  vO = position;
  vec4 v = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * position);
  vV = normalize(-v.xyz);
  gl_Position = projectionMatrix * v;
}
`;
const SHIELD_FS = `
uniform float uOn, uHit;
uniform vec3 uFrom;
varying vec3 vB, vN, vV, vO;
void main() {
  float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2), e = min(vB.x, min(vB.y, vB.z));
  float line = 1.0 - smoothstep(0.0, 0.028, e), at = max(0.0, dot(normalize(vO), uFrom)), near = pow(at, 5.0);
  // (a wave, from where it was hit)
  float w = (acos(clamp(dot(normalize(vO), uFrom), -1.0, 1.0)) - (1.0 - uHit) * 3.4) * 3.2, wave = exp(-w * w) * uHit;
  float k = rim * (0.045 * uOn + 0.50 * uHit) + line * (0.16 * uOn * rim + 1.5 * near * uHit + 1.2 * wave) + near * 0.35 * uHit;
  gl_FragColor = vec4((vec3(0.10, 0.82, 0.68) + vec3(0.5, 0.35, 0.4) * near * uHit) * k * 1.6, 1.0);
}
`;

// ---------------------------------------------------------------------------
export function createRelics({ scene, time, low, kit, shots }) {
  const TEAL = new V3(0.10, 0.80, 0.66), WORK = new V3(1.0, 0.90, 0.78), WARM = new V3(1.0, 0.50, 0.16);
  const ADD = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide };
  const quad = new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3);
  const U = { uTime: time, uPx: { value: 0.002 }, uAspect: { value: 1 }, uPxH: { value: 0.002 } };
  function lot(n, names, vs, fs, order) {
    const g = new THREE.InstancedBufferGeometry(), A = {};
    g.setAttribute('position', quad);
    g.setIndex([0, 1, 2, 1, 3, 2]);
    for (const [name, k] of Object.entries(names)) { A[name] = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, A[name]); }
    g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: `precision highp float;\n${fs}`, uniforms: U, ...ADD }));
    m.frustumCulled = m.visible = false;
    m.renderOrder = order;
    scene.add(m);
    return { m, A };
  }

  // (the last of them is the core for its chest: no signal, but found and taken the same way)
  const cores = [...RELICS, { ...CORE, ...stage('core'), h: 5 }].map((R, i) => ({ ...R, i, c: new V3(), got: false, hid: false, d: 1e9, on: 0, look: 0, call: 0, core: true })); // (hid: it is not there yet)
  function lay(list) { list.forEach((p, i) => cores[i].c.copy(p)); }

  // ---------- the cores ----------
  // (they are far apart: one of them is all there ever is to be seen from near, and it is
  // whichever is nearest)
  const BIG = 4.2, HUGE = 6.4;
  let rig = null, asked = false;
  async function bring() {
    asked = true;
    try {
      const proto = await kit.load('relic'), o = kit.make(proto, { own: true });
      for (const n of Object.values(o.nodes)) n.position.set(0, 0, 0);
      o.nodes.dashc.visible = false;
      const h = new THREE.Group(), mat = kit.hull(1), m = new THREE.Mesh(coreGeometry(low), mat);
      m.frustumCulled = false;
      h.add(m);
      h.userData.U = mat.uniforms;
      o.all.push(mat.uniforms);
      o.group.add(h);
      o.nodes.h5 = h;
      o.group.visible = false;
      scene.add(o.group);
      rig = o;
    } catch (e) { console.warn('[space] relic', e); }
  }
  const glows = lot(7, { aAt: 4, aHow: 4 }, GLOW_VS, GLOW_FS, 14); // (each of them; and what is on its way to the guide)
  const glow = (i, p, k, size, px, calls) => { glows.A.aAt.setXYZW(i, p.x, p.y, p.z, k); glows.A.aHow.setXYZW(i, 0.23 + i * 0.19, size, px, calls); };

  // One that is come to: it goes with the guide a moment, opens, and gives what it has.
  // (hand: into its hands, and from there onto its body: all of that is drawn with it, by
  // avatar-gain.js, and here is only where it was. HIT: when it is the guide's; END: and all of it over)
  const T = { i: -1, t: 0, hand: false, HIT: 1, END: 1.2, rel: new V3(), at: new V3(), heart: new V3(), from: new V3(), told: false };
  const on = { got: null };
  function take(i, ship, hand = false) {
    Object.assign(T, { i, hand, HIT: hand ? 2.02 : 1, END: hand ? 3.9 : 1.2 });
    T.t = 0;
    T.told = false;
    T.rel.subVectors(cores[i].c, ship.p);
  }

  // ---------- the two agents ----------
  // (They are the guide's own kind, made of its armour and drawn with it: avatar-scene.js,
  // stepMates. Here is only where they fly. seen: that, in body heights from its middle, as
  // it is looked at: to the right, up, toward us)
  const drones = [-1, 1].map((side) => ({ side, p: new V3(), rel: new V3(), v: new V3(), on: 0, kick: 0, hot: 0, face: 0, seen: { side, arm: side, x: 0, y: 0, z: 0, vx: 0, k: 0, kick: 0, hot: false, face: 0 } }));
  const mates = drones.map((D) => D.seen), round = { a: 0, k: 0 }, HIGH = 2;

  // ---------- the lance, the rings, the shield ----------
  const links = lot(8, { aA: 4, aB: 4 }, LINK_VS, LINK_FS, 17);
  for (let i = 0; i < 8; i++) links.A.aA.setW(i, -1e3);
  let linkAt = 0, linkTill = 0;
  const tied = { i: -1, till: 0, rel: new V3() };
  // (hand: it leaves from there, and goes on doing so as that flies on)
  function link(a, b, wide = 0.9, hand = null) {
    if (hand) { tied.i = linkAt; tied.till = time.value + 0.5; tied.rel.subVectors(a, hand); } else if (tied.i === linkAt) tied.i = -1;
    links.A.aA.setXYZW(linkAt, a.x, a.y, a.z, time.value);
    links.A.aB.setXYZW(linkAt, b.x, b.y, b.z, wide);
    links.A.aA.needsUpdate = links.A.aB.needsUpdate = true;
    linkAt = (linkAt + 1) % 8;
    linkTill = time.value + 0.5;
    links.m.visible = true;
  }
  const disc = new THREE.PlaneGeometry(2, 2), ahead = new V3(0, 0, 1);
  const rings = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(disc, new THREE.ShaderMaterial({ vertexShader: RING_VS, fragmentShader: `precision highp float;\n${RING_FS}`, uniforms: { uT: { value: 0 }, uTint: { value: TEAL.clone() } }, ...ADD }));
    m.frustumCulled = m.visible = false;
    m.renderOrder = 14;
    scene.add(m);
    return { m, U: m.material.uniforms, t: 1, T: 1, s0: 1, s1: 1, v: new V3() };
  });
  function ring(p, dir, v, s0, s1, life, tint = TEAL) {
    const r = rings.reduce((a, b) => (b.t / b.T > a.t / a.T ? b : a));
    Object.assign(r, { t: 0, T: life, s0, s1 });
    r.v.copy(v);
    r.m.position.copy(p);
    r.m.quaternion.setFromUnitVectors(ahead, dir);
    r.U.uTint.value.copy(tint);
    r.m.visible = true;
  }
  const shell = (() => {
    // (each face of it in small ones: it is round, and its struts are the faces')
    const f = new THREE.IcosahedronGeometry(1, 1).attributes.position, P = [], B = [], N = 6, A3 = [new V3(), new V3(), new V3()], v = new V3();
    const put = (i, j) => { const w = [1 - (i + j) / N, i / N, j / N]; v.set(0, 0, 0); w.forEach((k, q) => v.addScaledVector(A3[q], k)); v.normalize(); P.push(v.x, v.y, v.z); B.push(...w); };
    for (let q = 0; q < f.count; q += 3) {
      A3.forEach((o, k) => o.fromBufferAttribute(f, q + k));
      for (let i = 0; i < N; i++) for (let j = 0; i + j < N; j++) { put(i, j); put(i + 1, j); put(i, j + 1); if (i + j < N - 1) { put(i + 1, j); put(i + 1, j + 1); put(i, j + 1); } }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 3));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: SHIELD_VS, fragmentShader: `precision highp float;\n${SHIELD_FS}`, uniforms: { uOn: { value: 0 }, uHit: { value: 0 }, uFrom: { value: new V3(0, 0, 1) } }, ...ADD }));
    m.frustumCulled = m.visible = false;
    m.renderOrder = 14;
    m.scale.setScalar(1.62);
    scene.add(m);
    return { m, U: m.material.uniforms, on: 0, hit: 0 };
  })();
  // (touched from there)
  function guard(from) { shell.U.uFrom.value.copy(from); shell.hit = 1; }

  // Off, all at once: a ring left behind, what the jets throw, a light on whatever is by.
  function burst(p, dir, v) {
    a.copy(p).addScaledVector(dir, -1.2);
    ring(a, dir, b.copy(v).multiplyScalar(0.55), 0.8, 10, 0.55, WARM);
    a.addScaledVector(dir, -1.4);
    ring(a, dir, b.copy(v).multiplyScalar(0.35), 0.6, 6.5, 0.75);
    // (sparks, out with the ring)
    for (let i = low ? 12 : 26; i > 0; i--) {
      c.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
      c.addScaledVector(dir, -c.dot(dir)).normalize().addScaledVector(dir, -0.35).multiplyScalar(16 + 34 * Math.random()).addScaledVector(v, 0.7);
      shots.spark(a, c, 0.3 + 0.35 * Math.random(), 0.02 + 0.02 * Math.random(), 0.9, 1.8, 0.022);
    }
    shots.sent();
    shots.lamp(a, 1.7, 40, 5);
  }

  // ---------- a moment of it ----------
  const a = new V3(), b = new V3(), c = new V3(), qa = new THREE.Quaternion();
  const lampOf = (V, i, p, tint, k, r) => { V.uLampP.value[i].set(p.x, p.y, p.z, r); V.uLampC.value[i].copy(tint).multiplyScalar(k); };
  let lit = null; // (the signal that is alight from anywhere)
  // S: { eye, on: 0..1, flown by hand; calls: whether the nearest signal is alight from anywhere; way, off: where the
  //    core for its chest is gone for as long as it is not there, and how far that is; ship: { p, v }, F, R, U: the way it flies, and its
  //    right and up as they are seen; wide: how far round it the agents keep; agents: whether
  //    it has those; guard: how near the rocks are to its shield, 0..1; dash: how far it is
  //    thrown forward just now, 0..1; aspect, h }
  function step(dt, S) {
    const t = time.value, ship = S.ship;
    U.uPx.value = 2 / S.h;
    U.uPxH.value = 1.5 / S.h;
    U.uAspect.value = S.aspect;
    let near = null;
    // (it stays the same one till another is nearer by a good deal, or it would go from one to the
    // other and back halfway between the two)
    const left = (C) => !C.got && C.i !== T.i, far = (C) => (C.special && C.hid ? S.off : C.c.distanceTo(ship.p));
    if (!S.calls || (lit && !left(lit))) lit = null;
    if (S.calls && S.on) for (const C of cores) if (left(C) && (!lit || far(C) < 0.8 * far(lit))) lit = C;
    for (const C of cores) {
      C.d = C.c.distanceTo(ship.p);
      const taken = C.i === T.i;
      C.on += ((S.on && !C.got && !C.hid && !taken ? 1 : 0) - C.on) * damp(taken || C.got ? 14 : 2.4, dt);
      if (C.on < 3e-3) C.on = 0;
      if (!C.got && !C.hid && (!near || C.c.distanceTo(S.eye) < near.c.distanceTo(S.eye))) near = C;
      // (the core for its chest is what the track was flown for: that is seen from all of it)
      // (any other by where the guide looks: straight at it, it comes alight, and calls; turned from,
      // it goes back to a glimmer. How large it is out there is allowed for, or from close by no one
      // would ever look straight at it)
      const d = b.subVectors(C.c, S.view ? S.view.cam.p : ship.p).length(), off = Math.max(0, Math.acos(Math.min(1, Math.max(-1, b.dot(S.view ? S.view.F : S.F) / Math.max(d, 1e-3)))) - Math.atan(16 / Math.max(d, 1)));
      const eyed = (1 - ramp(off, 0.13, 0.40)) * (1 - ramp(d, LOOKS[1], LOOKS[0]));
      C.look += (eyed - C.look) * damp(eyed > C.look ? 5 : 1.8, dt);
      C.call += ((C === lit ? 1 : 0) - C.call) * damp(1.5, dt);
      if (C.call < 3e-3) C.call = 0;
      const B = C.blink || 0, K = C.special ? 1 : Math.max(C.look, C.call, Math.min(1, B)), seen = C.special ? 1 : Math.max(K, 0.34 * (1 - ramp(d, NEAR[1], NEAR[0])));
      glow(C.i, C.c, C.on * seen, C.special ? 44 : 20 + Math.max(12 * C.look, 8 * C.call), C.special ? 42 + 50 * B : 14 + Math.max(20 * C.look, 18 * C.call, 78 * B), C.special ? 1 : 0.25 + 0.75 * K);
      // (there is nothing to be taken at a ring: by the time one is there it is the ring that is seen)
      if (C.special && C.hid && Math.max(C.call, B)) glow(C.i, S.way, S.on ? Math.max(C.call, Math.min(1, B)) * ramp(S.way.distanceTo(S.view ? S.view.cam.p : ship.p), 110, 420) : 0, 28, 32 + 60 * B, 1);
    }
    if (S.on && !asked && near) bring();
    if (T.i >= 0 && T.hand) handed(dt, S); else if (rig) { if (T.i >= 0) opening(dt, S); else hang(near, S, t); } else if (T.i >= 0) { T.t += dt; if (T.t > 0.5) { const i = T.i; T.i = -1; cores[i].got = true; if (on.got) on.got(i); } }

    // the agents: out of its back, and round it, over its head behind and by its feet in
    // front, quicker as they cross than at its sides; with something to shoot at they are
    // abreast of it, one on each hand; thrown forward, it has them close at its heels
    const go = S.agents && S.on, hot = drones.some((D) => D.hot > 0), sa = Math.sin(round.a);
    if (hot) round.a += (Math.round(round.a / Math.PI) * Math.PI - round.a) * damp(8, dt); else round.a += dt * (0.34 + 0.85 * sa * sa);
    round.k += ((hot ? 1 : 0) - round.k) * damp(7, dt);
    c.crossVectors(S.R, S.U); // (toward us)
    let any = 0;
    for (const D of drones) {
      D.on += ((go ? 1 : 0) - D.on) * damp(go ? 2.2 : 6, dt);
      if (!go && D.on < 0.01) { D.on = 0; D.rel.set(0, 0, 0).addScaledVector(c, 0.4).addScaledVector(S.U, 0.3); D.v.set(0, 0, 0); }
      any = Math.max(any, D.on);
      const q = round.a + (D.side > 0 ? 0 : Math.PI), x = Math.cos(q), z = Math.sin(q), wide = mix(S.wide, 1.12, Math.max(Math.min(1, 2.4 * S.guard), 0.75 * S.dash)), out = 0.15 + 0.85 * smooth(D.on);
      a.set(0, 0, 0)
        .addScaledVector(S.R, wide * x * (1 + 0.05 * Math.sin(t * 0.9 + D.side)))
        .addScaledVector(S.U, 0.34 - (S.high || 0.74) * z * (1 - round.k) + 0.26 * round.k + 0.13 * Math.sin(t * 1.7 + 2 * D.side) - 0.5 * S.dash)
        .addScaledVector(c, wide * 0.62 * z - 0.5 * round.k + 0.9 * S.dash).multiplyScalar(out);
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
      for (let i = 0; i < n; i++) {
        D.v.addScaledVector(b.subVectors(a, D.rel), 42 * h).multiplyScalar(1 - 8.8 * h);
        D.rel.addScaledVector(D.v, h);
      }
      D.p.copy(ship.p).add(D.rel);
      D.kick *= 1 - damp(10, dt);
      D.hot = Math.max(0, D.hot - dt);
      const E = D.seen;
      E.x = D.rel.dot(S.R) / HIGH; E.y = D.rel.dot(S.U) / HIGH; E.z = D.rel.dot(c) / HIGH;
      E.vx = D.v.dot(S.R) / HIGH;
      E.k = D.on; E.kick = D.kick; E.hot = D.hot > 0; E.face = D.face;
      if (!E.hot) E.arm = E.x < 0 ? -1 : 1; // (the one on its outer side)
    }

    glows.A.aAt.needsUpdate = glows.A.aHow.needsUpdate = true;
    glows.m.visible = T.i >= 0 || cores.some((C) => C.on > 0);
    if (links.m.visible && linkTill < t) links.m.visible = false;
    if (tied.i >= 0) {
      if (tied.till < t) tied.i = -1; else { a.copy(ship.p).add(tied.rel); links.A.aA.setXYZ(tied.i, a.x, a.y, a.z); links.A.aA.needsUpdate = true; }
    }
    for (const r of rings) {
      if (!r.m.visible) continue;
      r.t += dt;
      const k = r.t / r.T;
      if (k >= 1) { r.m.visible = false; continue; }
      r.U.uT.value = k;
      r.m.position.addScaledVector(r.v, dt);
      r.m.scale.setScalar(mix(r.s0, r.s1, 1 - Math.pow(1 - k, 2.4)));
    }
    // (there is as much of it to be seen as there are rocks about to touch it)
    shell.on += ((S.on ? S.guard : 0) - shell.on) * damp(5, dt);
    shell.hit = Math.max(0, shell.hit - dt * 1.7);
    shell.m.visible = shell.on > 0.02 || shell.hit > 0;
    if (shell.m.visible) { shell.m.position.copy(ship.p); shell.m.rotation.y = t * 0.12; shell.U.uOn.value = shell.on * (0.8 + 0.2 * Math.sin(t * 1.7)); shell.U.uHit.value = shell.hit; }
  }
  const ghost = (names, k) => { for (const n of names) { const N = rig.nodes[n]; N.visible = k < 0.99; N.userData.U.uGhost.value = k; } };
  const light = (at, S, reach, k) => { a.copy(S.eye).addScaledVector(S.U, reach * 2).addScaledVector(S.R, -reach * 2); for (const V of rig.all) { lampOf(V, 0, at, TEAL, 2.6 * k, reach * 2.6); lampOf(V, 1, a, WORK, 0.9, 60 + reach * 4); V.uLit.value = 1; } };
  const only = (i) => { for (let k = 0; k < 6; k++) rig.nodes[`h${k}`].visible = k === i; };
  // hanging there, shut, its rings going round it
  function hang(C, S, t) {
    const vis = !!C && C.on > 0.01 && C.c.distanceTo(S.eye) < 1300, n = rig.nodes;
    rig.group.visible = vis;
    if (!vis) return;
    rig.group.position.copy(C.c);
    rig.group.position.y += 0.9 * Math.sin(t * 0.8);
    rig.group.scale.setScalar(C.special ? HUGE : BIG);
    rig.group.rotation.set(0.16 * Math.sin(t * 0.4), t * 0.22, 0.12);
    for (const [k, s] of [['capa', 1], ['capb', -1]]) { n[k].position.set(0, s * 0.035 * (1 + Math.sin(t * 1.9)), 0); n[k].rotation.set(0, 0, 0); }
    n.ringa.rotation.set(t * 0.55, 0, 0.5);
    n.ringb.rotation.set(0.6, 0, t * 0.38);
    n.ringa.scale.setScalar(1);
    n.ringb.scale.setScalar(1);
    only(C.h);
    const h = n[`h${C.h}`];
    h.position.set(0, 0, 0);
    h.scale.setScalar(0.95);
    h.rotation.set(0, t * 0.9, 0);
    ghost(['capa', 'capb', 'ringa', 'ringb', `h${C.h}`], 1 - C.on);
    // (it is in no case: its rings are what holds it, and it is seen from afar for what it is)
    if (C.special) { n.capa.visible = n.capb.visible = false; h.scale.setScalar(1.12); h.rotation.set(0.25 * Math.sin(t * 0.6), 0.9 * Math.sin(t * 0.5), t * 0.35); }
    const eyed = C.special ? 1 : 0.45 + 0.55 * Math.max(C.look, C.call);
    h.userData.U.uHot.value = (0.9 + 0.4 * Math.sin(t * 2.2)) * eyed + (C.special ? 0 : 0.7 * C.look);
    light(rig.group.position, S, C.special ? HUGE : BIG, (0.8 + 0.2 * Math.sin(t * 2.2)) * eyed);
  }
  function handed(dt, S) {
    const ship = S.ship, i = T.i, t = (T.t += dt);
    if (rig) rig.group.visible = false;
    T.rel.addScaledVector(ship.v, -dt * (1 - ramp(t, 0, 0.35)));
    T.at.copy(ship.p).add(T.rel);
    glow(6, T.at, 0.9 * (1 - ramp(t, 0.05, 0.4)), 14, 12, 0);
    if (!T.told && t >= T.HIT) given(S, i);
    if (t > T.END) { T.i = -1; glow(6, T.at, 0, 1, 1, 0); }
  }
  // it is the guide's: a ring out from it either way
  function given(S, i) {
    const ship = S.ship;
    T.told = true;
    cores[i].got = true;
    ring(ship.p, S.F, ship.v, 0.6, 7.5, 0.7);
    ring(ship.p, S.U, ship.v, 0.5, 5.5, 0.9);
    shots.lamp(ship.p, 1.2, 40, 3);
    if (on.got) on.got(i);
  }
  // come to: over its shoulder, shut; open; and in
  function opening(dt, S) {
    const n = rig.nodes, ship = S.ship, i = T.i, t = (T.t += dt);
    // (where it was, first; and then along with the guide)
    T.rel.addScaledVector(ship.v, -dt * (1 - ramp(t, 0, 0.22)));
    a.copy(S.F).multiplyScalar(6.5).addScaledVector(S.U, 3.1);
    T.rel.lerp(a, damp(mix(4, 13, ramp(t, 0, 0.3)), dt));
    T.at.copy(ship.p).add(T.rel);
    const big = !!cores[i].special, open = ramp(t, 0.36, 0.66), out = ramp(t, 0.62, 1.05), size = mix(big ? HUGE : BIG, big ? 1.6 : 1.25, ramp(t, 0, 0.34));
    rig.group.visible = true;
    rig.group.position.copy(T.at);
    rig.group.scale.setScalar(size);
    rig.group.rotation.y += dt * (1.2 + 7 * open);
    for (const [k, s] of [['capa', 1], ['capb', -1]]) { n[k].position.set(0, s * (0.85 * open + 0.9 * out), 0); n[k].rotation.set(0.35 * s * out, 0, 0.5 * s * out); }
    n.ringa.rotation.x += dt * (1 + 13 * open);
    n.ringb.rotation.z += dt * (1 + 11 * open);
    n.ringa.scale.setScalar(1 + 0.35 * open + 0.5 * out);
    n.ringb.scale.setScalar(1 + 0.45 * open + 0.7 * out);
    only(cores[i].h);
    ghost(['capa', 'capb'], out);
    if (big) n.capa.visible = n.capb.visible = false;
    ghost(['ringa', 'ringb'], ramp(t, 0.66, 1.15));
    // (what is in it, round and down to the guide)
    const go = ramp(t, 0.60, 1.0), h = n[`h${cores[i].h}`], turn = go * 4.2;
    b.copy(T.rel).multiplyScalar(1 - go).addScaledVector(S.R, 1.9 * Math.sin(Math.PI * go) * Math.cos(turn)).addScaledVector(S.U, 1.4 * Math.sin(Math.PI * go) * Math.sin(turn));
    T.heart.copy(ship.p).add(b);
    h.position.copy(b.subVectors(T.heart, T.at)).applyQuaternion(qa.copy(rig.group.quaternion).invert()).divideScalar(size);
    h.rotation.y += dt * (2 + 9 * go);
    h.scale.setScalar((big ? 1.12 : 0.95) * (1 + 0.25 * open) * (1 - (big ? 0.86 : 0.72) * go));
    h.visible = go < 0.995;
    h.userData.U.uGhost.value = 0;
    h.userData.U.uHot.value = 1.2 + 1.6 * go;
    light(T.heart, S, size, 1 + 1.4 * open);
    glow(6, T.heart, ramp(t, 0.3, 0.6) * (1 - ramp(t, 1.0, 1.2)), 2.2 + 1.5 * go, 6, 0);
    if (!T.told && t >= 1.0) given(S, i);
    if (t > 1.2) { T.i = -1; rig.group.visible = false; glow(6, T.heart, 0, 1, 1, 0); }
  }

  return { get proto() { return kit.load('relic'); }, cores, get lit() { return lit; }, lay, take, step, on, link, ring, guard, burst, drones, mates, get taking() { return T.i >= 0; }, get opened() { return T.t; }, get t() { return T.i >= 0 ? T.t : 0; }, get HIT() { return T.HIT; }, get END() { return T.END; }, get which() { return T.i; }, get at() { return T.at; }, get handed() { return T.hand; }, dbg: { T, shell, get rig() { return rig; }, round } };
}
