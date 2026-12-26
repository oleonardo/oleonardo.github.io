// What the guide becomes of the weather it has flown into (flight-weather.js): three changes to
// its body, each of them for good.
//
//   neural  a net of light in all the seams of its armour, with thoughts running along it, and
//           sparks that jump from one part of it to another (the light itself is in the
//           armour's own shader: avatar-scene.js, uNeu)
//   wings   wings: blades of its own plates that open like a fan off its jetpack, and fly:
//           swept back at speed, thrown open to brake, the inner one drawn in for a turn
//   gen     a ring of plates that hangs round it: they come apart into noise and out of it
//           again one by one, and with every shot one of them is thrown out and drawn back
//
// All of it is built with what built the suit (B: avatar-scene.js, "The armor"), of the same
// metals: more of the same machine, not something it wears.
import * as THREE from 'three';

const TAU = Math.PI * 2, DEG = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = (x) => clamp(x, 0, 1);
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const mix = (a, b, k) => a + (b - a) * k;
const damp = (k, dt) => 1 - Math.exp(-k * dt);

const ARC_VS = /* glsl */ `
attribute vec4 aA; // from; how bright
attribute vec4 aB; // to; how wide
varying vec3 vA;
varying float vK;
void main() {
  vec4 a = modelViewMatrix * vec4(aA.xyz, 1.0), b = modelViewMatrix * vec4(aB.xyz, 1.0);
  vec2 d = b.xy - a.xy;
  float l = length(d), w = aB.w * 6.0;
  d = l > 1e-6 ? d / l : vec2(1.0, 0.0);
  vec4 p = position.y < 0.0 ? a : b;
  p.xy += vec2(-d.y, d.x) * position.x * w + d * position.y * w;
  p.z += aB.w * 4.0;
  vA = vec3(position.x * 6.0, position.y * (l * 0.5 / aB.w + 6.0), l * 0.5 / aB.w);
  gl_Position = aA.w > 0.003 ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0);
  vK = aA.w;
}`;
const ARC_FS = /* glsl */ `
varying vec3 vA;
varying float vK;
void main() {
  float r = length(vec2(vA.x, max(0.0, abs(vA.y) - vA.z)));
  vec3 c = vec3(0.86, 1.0, 0.97) * exp(-r * r * 1.3) + vec3(0.16, 0.86, 0.72) * exp(-r * 0.95) * 0.55;
  gl_FragColor = vec4(c * smoothstep(6.0, 3.0, r) * vK, 0.0); // (only light: nothing behind it is hidden)
}`;

// B: { T (its height), plate, ball, turned, fuse, look(name, dissolve), back (the group its
//    jetpack is in), root, occ (the balls its body is: uOcc), low }
export function makeEvolution(B) {
  const { T, plate, ball, turned, fuse, look, back, root, occ, low } = B;
  const EDGE = 0.006 * T;
  const lathe = (pts, mat, seg = 26) => turned(pts.map(([r, y]) => [r * T, y * T]), mat, seg);
  // (a group that goes wherever its jetpack does)
  const ride = () => { const g = new THREE.Group(); back.parent.add(g); g.position.copy(back.position); g.quaternion.copy(back.quaternion); g.scale.copy(back.scale); g.visible = false; return g; };
  const loose = (g) => { g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; }); return g; };

  // ---------------------------------------------------------------------------
  // The wings
  // ---------------------------------------------------------------------------
  const flat = (z) => (p, o) => o.set(p.x, p.y, p.z + z);
  // A blade: a long plate along +x, as wide at its end as at its root, that end cut off at a
  // slant; a shell on either side of it, so that it is as good to look at from in front; a
  // line of light down it, and a cap of gold at its root.
  function blade(M, L, W, full) {
    const g = new THREE.Group(), t = 0.0065 * T;
    const at = (side) => (u, v, o) => {
      const c = 1 - Math.pow(Math.abs(2 * v - 1), 2.4), k = smooth(u * 5), w1 = W * mix(0.62, 1, k) * (1 - 0.16 * u);
      return o.set(L * u - W * 0.75 * (1 - v) * Math.pow(u, 3) + W * 0.10 * v * Math.pow(u, 3), (v - 0.5) * w1, side * W * 0.075 * c * (1 - 0.35 * u) - 0.07 * L * u * u);
    };
    const NU = low ? 7 : 10;
    g.add(plate(NU, 4, at(-1), t, EDGE, M.suit, { inside: flat(1) }), plate(NU, 4, at(1), t, EDGE, M.suit, { inside: flat(-1) }));
    for (const side of [-1, 1]) {
      const A = at(side), in1 = flat(-side);
      g.add(plate(NU, 1, (u, v, o) => A((full ? 0.24 : 0.30) + 0.60 * u, 0.20 + 0.055 * v, o), t * 0.35, EDGE * 0.2, M.line, { inside: in1, base: t }));
      if (full) g.add(plate(4, 3, (u, v, o) => A(0.80 + 0.10 * u, 0.12 + 0.76 * v, o), t * 0.6, EDGE * 0.7, M.gold, { inside: in1, base: t }));
    }
    return loose(fuse(g));
  }
  // The arm, in two: up and out from the jetpack, and on from its elbow. (how far up each
  // points, open, swept back at speed, thrown open to brake, shut; from level, deg)
  const ARM = [{ l: 0.165, a: [46, 24, 60, -66] }, { l: 0.215, a: [12, -34, 34, -84] }];
  // The blades hang from it, all of them down and back from its leading edge, one over the next
  // (of: which part of the arm, how far along it; how long, how wide; and where they point)
  const BLADES = [
    { of: 1, on: 1.00, l: 0.44, w: 0.098, a: [-8, -52, 14, -88], z: 0 },
    { of: 1, on: 0.74, l: 0.43, w: 0.102, a: [-25, -59, -6, -89], z: -0.009 },
    { of: 1, on: 0.46, l: 0.39, w: 0.104, a: [-41, -66, -26, -90], z: -0.018 },
    { of: 1, on: 0.18, l: 0.34, w: 0.104, a: [-55, -73, -45, -91], z: -0.027 },
    { of: 0, on: 0.92, l: 0.29, w: 0.100, a: [-67, -79, -61, -92], z: -0.036 },
    { of: 0, on: 0.52, l: 0.23, w: 0.094, a: [-78, -85, -75, -93], z: -0.045 },
    // (and over their roots, short ones)
    { of: 1, on: 0.90, l: 0.17, w: 0.084, a: [-12, -52, 10, -88], z: -0.030, small: true },
    { of: 1, on: 0.58, l: 0.17, w: 0.088, a: [-30, -60, -12, -89], z: -0.038, small: true },
    { of: 1, on: 0.26, l: 0.16, w: 0.088, a: [-47, -68, -34, -90], z: -0.046, small: true },
    { of: 0, on: 0.90, l: 0.14, w: 0.086, a: [-63, -77, -56, -92], z: -0.054, small: true },
  ];
  const wings = { g: null, dis: { value: 1 }, sides: [], k: 0, rest: 1, flap: 0, flapV: 0, beat: 0 };
  function buildWings() {
    const M = { suit: look('Suit', wings.dis), gold: look('Gold', wings.dis), steel: look('Steel', wings.dis), line: look('Line', wings.dis) };
    wings.line = M.line;
    // (a part of the arm: a boot's shape, turned, with a cuff, and the joint it turns in)
    const bone = (L, r) => {
      const g = new THREE.Group(), s = new THREE.Group();
      s.add(lathe([[0.001, -0.6], [0.95, -0.6], [1.15, 0.2], [1, 0.30 * L / r], [0.80, 0.74 * L / r], [0.95, 0.88 * L / r], [0.95, L / r], [0.6, L / r + 0.4], [0.001, L / r + 0.4]].map(([a, b]) => [a * r, b * r]), M.suit));
      s.add(lathe([[1.10, 0.18 * L / r], [1.22, 0.20 * L / r], [1.18, 0.27 * L / r], [1.02, 0.29 * L / r]].map(([a, b]) => [a * r, b * r]), M.gold));
      s.add(lathe([[0.88, 0.60 * L / r], [0.98, 0.61 * L / r], [0.96, 0.645 * L / r], [0.84, 0.655 * L / r]].map(([a, b]) => [a * r, b * r]), M.line));
      s.rotation.z = -Math.PI / 2;
      g.add(s, ball(r * 1.32, M.steel));
      return loose(fuse(g));
    };
    const parts = [bone(ARM[0].l, 0.0215), bone(ARM[1].l, 0.0165)], made = BLADES.map((b) => blade(M, b.l * T, b.w * T, !b.small));
    wings.g = ride();
    for (const s of [1, -1]) {
      // (sweep: about its upright; then each part of the arm; then each blade on it)
      const sweep = new THREE.Group(), arm = parts.map((p) => p.clone());
      sweep.position.set(s * 0.064 * T, 0.045 * T, -0.050 * T);
      sweep.scale.x = s;
      sweep.add(...arm);
      const blades = BLADES.map((b, i) => { const m = made[i].clone(); sweep.add(m); return { m, b, a: b.a[3] * DEG, v: 0, k: 0 }; });
      wings.g.add(sweep);
      wings.sides.push({ s, sweep, arm, blades, bones: ARM.map((q) => ({ a: q.a[3] * DEG, v: 0 })), back: 0.1, backV: 0 });
    }
    loose(wings.g);
  }
  const spring = (o, k, v, to, w, z, dt) => { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { o[v] += (w * w * (to - o[k]) - 2 * z * w * o[v]) * h; o[k] += o[v] * h; } };
  // S: { on (0..1: there, and out), born (since they were made: s, or a lot), G: flight.js's
  //    guide, time, fast, dash }
  function stepWings(dt, S) {
    const W = wings, on = S.on;
    W.k += ((on ? 1 : 0) - W.k) * damp(on ? 5 : 7, dt);
    const seen = on || W.k > 0.02;
    W.dis.value = on ? 1 - ramp(S.born, 0, 0.55) : 1 - ramp(W.k, 0.02, 0.5);
    W.g.visible = seen && W.dis.value < 0.99;
    if (!seen) return;
    const G = S.G, t = S.time, brake = G.brake ? clamp01(G.brake.k) : 0, turn = clamp(G.turn || 0, -1, 1), fast = S.fast, still = 1 - ramp(G.fly || 0, 0.1, 0.8);
    // (it beats them: slowly, held where it is; hard, once, as it is thrown forward)
    W.beat += dt * mix(2.2, 5.0, still);
    spring(W, 'flap', 'flapV', S.dash > 0.35 ? -0.9 * S.dash : 0, 13, 0.42, dt);
    // (at a stop of the page they are all but shut behind its back, clear of what is written)
    W.rest += ((S.rest ? 1 : 0) - W.rest) * damp(S.rest ? 3 : 5.5, dt);
    const spread = mix(1, 0.13, smooth(W.rest)), live = mix(1, 0.4, W.rest);
    const open = on ? ramp(S.born, 0.10, 0.85) * spread : 0, beats = on ? ramp(S.born, 0.10, 0.85) * live : 0;
    for (const Q of W.sides) {
      const inner = Math.max(0, -turn * Q.s), outer = Math.max(0, turn * Q.s);
      const swept = clamp01(fast * 0.95 + 0.45 * inner) * (1 - brake), flare = brake;
      const at = (a, k) => mix(a[3], mix(mix(a[0], a[1], swept), a[2], flare), k) * DEG;
      const backTo = mix(0.10, mix(mix(0.24, 0.60, swept), -0.30, flare), open) - 0.35 * W.flap * open;
      spring(Q, 'back', 'backV', backTo, 9, 0.7, dt);
      Q.sweep.rotation.y = Q.s * Q.back;
      // (the arm beats, its outer part after its inner one)
      Q.bones.forEach((J, i) => {
        const beat1 = Math.sin(W.beat - 0.7 * i) * mix(0.05, 0.16, still) * (1 - 0.7 * fast);
        spring(J, 'a', 'v', at(ARM[i].a, open) + (beat1 * (1 + 0.5 * i) + 0.6 * W.flap - 0.22 * inner + 0.16 * outer) * beats, 10 - 1.5 * i, 0.62, dt);
        Q.arm[i].rotation.z = J.a;
        if (i) Q.arm[1].position.set(Math.cos(Q.bones[0].a) * ARM[0].l * T, Math.sin(Q.bones[0].a) * ARM[0].l * T, 0);
      });
      Q.blades.forEach((P, i) => {
        // (one after the other, from the tip of the arm in: each a little behind the one before it)
        const b = P.b, n = i % 6, J = Q.bones[b.of], o1 = on ? ramp(S.born, 0.16 + 0.07 * n, 0.70 + 0.07 * n) * spread : 0, L = b.on * ARM[b.of].l * T;
        spring(P, 'a', 'v', at(b.a, o1) + ((J.a - at(ARM[b.of].a, open)) * 0.85 - 0.10 * inner) * o1, 13.5 - 0.7 * n, 0.5, dt);
        const root1 = b.of ? Q.arm[1].position : null;
        P.m.position.set((root1 ? root1.x : 0) + Math.cos(J.a) * L, (root1 ? root1.y : 0) + Math.sin(J.a) * L, b.z * T);
        P.m.rotation.z = P.a;
        P.m.rotation.x = 0.16 + 0.010 * P.v + 0.20 * flare; // (each over the edge of the next)
        P.k += ((on ? ramp(S.born, 0.05 + 0.05 * i, 0.4 + 0.05 * i) : 1) - P.k) * damp(16, dt);
        P.m.scale.setScalar(Math.max(0.05, P.k * mix(1, 0.7, smooth(W.rest)))); // (shut, they are drawn in too)
      });
    }
    W.line.emissiveIntensity = 1.3 + 1.6 * fast + 2.4 * S.dash + 4 * (1 - ramp(S.born, 0.4, 1.6)) + 0.25 * Math.sin(t * 2.1);
  }

  // ---------------------------------------------------------------------------
  // The ring
  // ---------------------------------------------------------------------------
  const RING = { n: low ? 7 : 9, r: 0.52, y: 0.105, z: -0.23 };
  const ring = { g: null, plates: [], turn: 0, next: 1.5, last: 0, k: 0, shot: 0 };
  function buildRing() {
    ring.g = ride();
    const hub = new THREE.Group();
    hub.position.set(0, RING.y * T, RING.z * T);
    ring.g.add(hub);
    ring.hub = hub;
    const span = (TAU / RING.n) * 0.74, wide = 0.066 * T, R = RING.r * T, t = 0.009 * T;
    // (a piece of the ring, its middle at the origin, out along +y)
    const at = (side) => (u, v, o) => {
      const a = (u - 0.5) * span * (1 - 0.16 * v), r = R + (v - 0.5) * wide, c = 1 - (2 * v - 1) * (2 * v - 1);
      return o.set(r * Math.sin(a), r * Math.cos(a) - R, side * wide * 0.13 * c);
    };
    const shape = (M) => {
      const g = new THREE.Group(), NU = low ? 8 : 12;
      for (const side of [-1, 1]) {
        const A = at(side), inside = flat(-side);
        g.add(plate(NU, 4, A, t, 0.007 * T, M.suit, { inside }));
        g.add(plate(NU, 1, (u, v, o) => A(0.14 + 0.72 * u, 0.40 + 0.075 * v, o), t * 0.4, EDGE * 0.2, M.line, { inside, base: t }));
        g.add(plate(5, 2, (u, v, o) => A(0.36 + 0.28 * u + 0.05 * (u - 0.5) * v, 0.66 + 0.24 * v, o), t * 0.7, EDGE * 0.6, M.gold, { inside, base: t }));
      }
      return fuse(g);
    };
    let first = null;
    for (let i = 0; i < RING.n; i++) {
      const dis = { value: 1 }, M = { suit: look('Suit', dis), gold: look('Gold', dis), line: look('Line', dis) };
      let m;
      if (!first) m = first = shape(M); else { m = first.clone(); m.children.forEach((o) => { o.material = o.material.name === 'Suit' ? M.suit : o.material.name === 'Gold' ? M.gold : M.line; }); }
      hub.add(m);
      ring.plates.push({ m, dis, M, i, out: 0, outV: 0, hot: 0, gone: 9, spin: 0, spinV: 0 });
    }
    loose(ring.g);
  }
  function stepRing(dt, S) {
    const Q = ring, on = S.on, G = S.G, t = S.time;
    Q.k += ((on ? 1 : 0) - Q.k) * damp(on ? 4 : 7, dt);
    const seen = on || Q.k > 0.02;
    Q.g.visible = seen;
    if (!seen) return;
    const brake = G.brake ? clamp01(G.brake.k) : 0;
    Q.turn += dt * (0.32 + 1.0 * S.fast + 3.2 * S.dash + 0.9 * Q.shot);
    Q.shot *= 1 - damp(4, dt);
    // (one of them, thrown out by each shot; and one after another, made again out of noise)
    if (S.kick > 0.7 && S.kick > Q.was + 0.2) { const P = Q.plates[(Q.last = (Q.last + 4) % RING.n)]; P.outV += 2.4; P.spinV += 7; P.hot = 1; Q.shot = 1; }
    Q.was = S.kick;
    if (S.born > 2.5 && (Q.next -= dt) < 0) { Q.next = 1.1 + 0.9 * Math.random(); Q.plates[Math.floor(Math.random() * RING.n)].gone = 0; }
    const pinch = 1 - 0.10 * S.fast + 0.09 * brake;
    Q.hub.rotation.x = 0.16 * Math.sin(t * 0.7) * (1 - S.fast);
    Q.hub.rotation.y = 0.16 * Math.sin(t * 0.53 + 1) * (1 - S.fast) - 0.25 * clamp(G.turn || 0, -1, 1);
    Q.plates.forEach((P, i) => {
      const a = (i / RING.n) * TAU - Q.turn, come = on ? ramp(S.born, 0.05 + 0.11 * i, 0.75 + 0.11 * i) : 1;
      P.gone += dt;
      const cycle = P.gone < 1.5 ? Math.sin(Math.PI * clamp01(P.gone / 1.5)) : 0;
      spring(P, 'out', 'outV', 0, 11, 0.34, dt);
      spring(P, 'spin', 'spinV', 0, 9, 0.3, dt);
      P.hot *= 1 - damp(5, dt);
      const r = RING.r * T * pinch * (1 + 0.55 * (1 - come)) + P.out * 0.55 * T + 0.045 * T * cycle + 0.006 * T * Math.sin(t * 1.7 + i * 2.2);
      P.m.position.set(r * Math.sin(a), r * Math.cos(a), 0.012 * T * Math.sin(t * 1.3 + i * 1.7));
      P.m.rotation.set(P.spin + 2.6 * (1 - come), 0, -a);
      P.dis.value = Math.max(on ? 1 - come : 1 - Q.k, 0.62 * smooth(cycle * 1.25));
      P.m.visible = P.dis.value < 0.985;
      P.M.line.emissiveIntensity = 1.2 + 4.5 * P.hot + 1.6 * cycle + 3 * (1 - ramp(S.born, 0.8, 2.2));
    });
  }

  // ---------------------------------------------------------------------------
  // The sparks: from one of the balls its body is to another
  // ---------------------------------------------------------------------------
  const ARCS = low ? 4 : 7, JOINTS = 9;
  const arcs = { m: null, list: [] };
  function buildArcs() {
    const g = new THREE.InstancedBufferGeometry(), n = ARCS * JOINTS;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    const at = () => new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    arcs.A = at();
    arcs.B = at();
    g.setAttribute('aA', arcs.A);
    g.setAttribute('aB', arcs.B);
    g.instanceCount = n;
    arcs.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: ARC_VS, fragmentShader: ARC_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, premultipliedAlpha: true }));
    arcs.m.frustumCulled = arcs.m.visible = false;
    arcs.m.renderOrder = 3;
    root.add(arcs.m);
    arcs.list = Array.from({ length: ARCS }, (_, i) => ({ t: 9, T: 0.1, wait: 0.2 * i, k: 0 }));
  }
  const PAIRS = [[0, 1], [0, 7], [0, 10], [1, 7], [1, 10], [1, 2], [2, 3], [2, 5], [7, 8], [8, 9], [10, 11], [11, 12], [3, 4], [5, 6], [4, 6], [9, 2], [12, 2]];
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), P = Array.from({ length: JOINTS + 1 }, () => new THREE.Vector3());
  const skin = (i, o) => { const S = occ[i]; u.set(Math.random() - 0.5, Math.random() - 0.5, (Math.random() - 0.5) * 1.3).normalize(); return o.set(S.x, S.y, S.z).addScaledVector(u, S.w * 1.12); };
  function stepArcs(dt, S) {
    const k = S.net, hot = S.zap;
    let any = false;
    arcs.list.forEach((A, i) => {
      A.t += dt;
      if (A.t > A.T) {
        for (let j = 0; j < JOINTS; j++) arcs.A.setW(i * JOINTS + j, 0);
        if ((A.wait -= dt * (1 + 7 * hot)) > 0 || k < 0.05) return;
        A.wait = 0.10 + 0.9 * Math.random();
        A.t = 0;
        A.T = 0.09 + 0.13 * Math.random();
        const q = PAIRS[Math.floor(Math.random() * PAIRS.length)];
        if (q[0] >= occ.length || q[1] >= occ.length) return;
        skin(q[0], p0);
        skin(q[1], p1);
        const far = p0.distanceTo(p1);
        w.addVectors(p0, p1).multiplyScalar(0.5).sub(v.set(occ[1].x, occ[1].y, occ[1].z)).normalize(); // (bowed out, off the body)
        for (let j = 0; j <= JOINTS; j++) {
          const s = j / JOINTS, bow = Math.sin(Math.PI * s);
          P[j].lerpVectors(p0, p1, s).addScaledVector(w, far * 0.24 * bow);
          if (j && j < JOINTS) P[j].add(u.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(far * 0.20));
        }
        for (let j = 0; j < JOINTS; j++) { const n = i * JOINTS + j; arcs.A.setXYZ(n, P[j].x, P[j].y, P[j].z); arcs.B.setXYZW(n, P[j + 1].x, P[j + 1].y, P[j + 1].z, (0.0030 + 0.0022 * hot) * S.H * (1.1 - 0.4 * Math.abs(j / JOINTS - 0.5))); }
      }
      any = true;
      const f = k * (1 - A.t / A.T) * (0.7 + 0.3 * Math.sin(A.t * 260)) * (1 + 0.8 * hot);
      for (let j = 0; j < JOINTS; j++) arcs.A.setW(i * JOINTS + j, f);
    });
    arcs.m.visible = any;
    if (any) arcs.A.needsUpdate = arcs.B.needsUpdate = true;
  }

  buildWings();
  buildRing();
  buildArcs();
  return { wings, ring, arcs, stepWings, stepRing, stepArcs };
}

// So many places on the skin of what is shown of it, each in its own heights from its middle,
// and which of them are its light (its eyes, its core): what the noise falls into. (list: its
// meshes; back: from the world to its own frame)
export function castOf(list, back, T, n) {
  const p = new Float32Array(n * 3), lit = new Float32Array(n), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), M = new THREE.Matrix4();
  const tris = list.map((o) => {
    const g = o.geometry, P = g.attributes.position, I = g.index, m = (I ? I.count : P.count) / 3, sum = new Float32Array(m), at = (k) => (I ? I.getX(k) : k);
    M.multiplyMatrices(back, o.matrixWorld);
    const E = M.clone(), name = o.material.name, eye = /^(Eye|Line)$/.test(name), k = { Eye: 26, Line: 5, Black: 0.06, Under: 0.25 }[name] || 1;
    let s = 0;
    for (let i = 0; i < m; i++) {
      a.fromBufferAttribute(P, at(i * 3)).applyMatrix4(E);
      b.fromBufferAttribute(P, at(i * 3 + 1)).applyMatrix4(E).sub(a);
      c.fromBufferAttribute(P, at(i * 3 + 2)).applyMatrix4(E).sub(a);
      sum[i] = s += b.cross(c).length() * k;
    }
    return { P, at, sum, E, s, m, eye };
  }).filter((q) => q.s > 0);
  const all = tris.reduce((s, q) => s + q.s, 0);
  for (let i = 0; i < n && tris.length; i++) {
    let r = Math.random() * all, k = 0;
    while (k < tris.length - 1 && r > tris[k].s) r -= tris[k++].s;
    const Q = tris[k];
    let lo = 0, hi = Q.m - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (Q.sum[m] < r) lo = m + 1; else hi = m; }
    let x = Math.random(), y = Math.random();
    if (x + y > 1) { x = 1 - x; y = 1 - y; }
    a.fromBufferAttribute(Q.P, Q.at(lo * 3));
    b.fromBufferAttribute(Q.P, Q.at(lo * 3 + 1)).sub(a).multiplyScalar(x);
    c.fromBufferAttribute(Q.P, Q.at(lo * 3 + 2)).sub(a).multiplyScalar(y);
    a.add(b).add(c).applyMatrix4(Q.E);
    p[i * 3] = a.x / T;
    p[i * 3 + 1] = a.y / T - 0.5;
    p[i * 3 + 2] = a.z / T;
    lit[i] = Q.eye ? 1 : 0;
  }
  return { p, lit };
}
