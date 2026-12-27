// What the guide becomes of the weather it has flown into (flight-weather.js): three changes to
// its body, each of them for good.
//
//   neural  a net of light in all the seams of its armour, with thoughts running along it, and
//           sparks that jump from one part of it to another (the light itself is in the
//           armour's own shader: avatar-scene.js, uNeu)
//   wings   wings: blades of its own plates that open like a fan off its back, and fly:
//           swept back at speed, thrown open to brake, the inner one drawn in for a turn
//   gen     more armour, that its own armour makes: lames over its helmet and its shoulders,
//           blades round its forearms, plates at its hips and its boots. They come out of noise
//           once, and are part of its body from then on: hinged where its plates end, they
//           breathe, shut at speed, open to brake; and to fire, the blades of that arm run
//           forward round the hand and are the mouth of a gun
//
// All of it is built with what built the suit (B: avatar-scene.js, "The armor"), of the same
// metals: more of the same machine, not something it wears.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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

// B: { T (its height), plate, ball, turned, fuse, look(name, dissolve, arm: 1, -1, one of its
//    arms: what passes behind a card), back (the group the plate on its back is in), root, frames (where
//    the plates it has are: dome, pads, fores, hips, boots), occ (the balls its body is: uOcc), low }
export function makeEvolution(B) {
  const { T, plate, ball, turned, fuse, look, back, root, occ, low } = B;
  const EDGE = 0.006 * T;
  const lathe = (pts, mat, seg = 26) => turned(pts.map(([r, y]) => [r * T, y * T]), mat, seg);
  // (a group that goes wherever its back does)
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
  // The arm, in two: up and out from its back, and on from its elbow. (how far up each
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
    if (S.off) W.k = 0; // (made anew: not a trace of it)
    const seen = on || W.k > 0.02;
    W.dis.value = on ? 1 - ramp(S.born, 0, 0.55) : 1 - ramp(W.k, 0.02, 0.5);
    W.g.visible = seen && W.dis.value < 0.99;
    if (!seen) return;
    const G = S.G, t = S.time, brake = Math.max(G.brake ? clamp01(G.brake.k) : 0, clamp01(1.3 * (G.slash || 0))), turn = clamp(G.turn || 0, -1, 1), fast = S.fast, // (thrown open: to brake, or to cut with)
      still = 1 - ramp(G.fly || 0, 0.1, 0.8);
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
  // The armour it makes for itself
  // ---------------------------------------------------------------------------
  // More of its own armour, on the same bones: every piece is hinged at the edge of a plate it
  // already had, and lies over it. (frames: where those are, and their surfaces: avatar-scene.js,
  // "The armor".) All of it is three meshes a side of the body, each with a bone a piece, so that
  // it costs next to nothing however many there are.
  const X = B.frames, NU = low ? 6 : 9, WAVE = 0.55;
  const suit2 = { on: null, k: 0, born: 0, dis: { value: 1 }, meshes: [], pieces: [], lines: [], kick: 0, open: { a: 0, v: 0 } };
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  function buildSuit() {
    const Q = suit2, bones = [], sets = new Map();
    const matOf = (arm, name) => {
      const id = `${arm}|${name}`;
      if (!sets.has(id)) { const m = look(name, Q.dis, arm); sets.set(id, { m, geos: [] }); if (name === 'Line') Q.lines.push(m); }
      return sets.get(id);
    };
    // One piece. G: the group it rides in; at(u, v, o): its surface there, u across and v from
    // its hinge to its free end; mid(p, o): what is under a place on it. faces: what lies on it,
    // [look, from u, to u, from v, to v, thickness (T)]. Its angle, a, opens it from there.
    const h0 = new THREE.Vector3(), e0 = new THREE.Vector3(), n0 = new THREE.Vector3(), q = new THREE.Vector3();
    function piece(kind, G, arm, t, at, mid, faces, o = {}) {
      const bone = new THREE.Object3D(), i = bones.length, H = at(0.5, 0, new THREE.Vector3()).clone(), E = at(0.5, 1, e0).clone();
      n0.copy(E).sub(mid(q.copy(E), h0)).normalize();
      const r = E.clone().sub(H), axis = r.clone().cross(n0).normalize(), out = n0.clone();
      const under1 = (p, w1) => mid(q.copy(p).add(H), w1).sub(H), over1 = (p, w1) => { under1(p, w1); return w1.multiplyScalar(-1).addScaledVector(p, 2); };
      const lay = (name, nu, nv, f, t1, edge, opt) => {
        const g = plate(nu, nv, f, t1 * T, edge * T, null, opt).geometry, n = g.attributes.position.count, S = matOf(arm, name);
        const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
        for (let k = 0; k < n; k++) { si[k * 4] = i; sw[k * 4] = 1; }
        g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
        g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
        S.geos.push(g);
      };
      const own = (u, v, w1) => at(u, v, w1).sub(H), s = o.s || 1, nv = low ? 4 : 6;
      lay('Suit', NU, nv, own, t * s, 0.0065 * s, { inside: under1 });
      if (!o.flat) lay('Suit', NU, nv, own, t * 0.5 * s, 0.005 * s, { inside: over1 }); // (as good from behind)
      for (const [name, u0, u1, v0, v1, t1] of faces) lay(name, name === 'Line' && v1 - v0 > u1 - u0 ? 1 : NU, name === 'Line' ? (v1 - v0 > u1 - u0 ? nv : 1) : 2, (u, v, w1) => own(mix(u0, u1, u), mix(v0, v1, v), w1), t1 * s, 0.002 * s, { inside: under1, base: t * s * T });
      G.add(bone);
      bones.push(bone);
      const P = { kind, bone, H, axis, out, i, a: 0, v: 0, k: 0, kv: 0, sl: 0, sv: 0, ...o };
      Q.pieces.push(P);
      return P;
    }

    // Over the helmet, from above the visor over the crown and down to the nape: five of them,
    // each from under the one before it, its free edge a blunt point.
    if (X.dome) {
      const D = X.dome, M = v3(0, D.h * 0.5, 0), N = 5, A0 = 50 * DEG, STEP = 29 * DEG;
      const hull = (x, th, lift, o) => {
        const c = Math.cos(th), s = Math.sin(th);
        let lo = 0, hi = 0.36 * T;
        for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (D.has(x, M.y + m * s, m * c)) lo = m; else hi = m; }
        return o.set(x, M.y + (lo + lift) * s, (lo + lift) * c);
      };
      const wide = [0.072, 0.092, 0.104, 0.098, 0.080];
      for (let i = 0; i < N; i++) piece('crest', D.g, 0, 0.011, (u, v, o) => {
        const x = 2 * u - 1, W = wide[i] * T * (0.80 + 0.20 * Math.sin(Math.PI * Math.min(1, 0.15 + v * 0.75)));
        return hull(x * W, A0 + STEP * (i + v * (1.30 + 0.24 * (1 - Math.pow(Math.abs(x), 1.6)))), (0.013 + 0.021 * v) * T, o);
      }, (p, o) => o.copy(M).setX(p.x * 0.6), [['Line', 0.485, 0.515, 0.26, 0.74, 0.0022], ['Gold', 0.24, 0.76, 0.84, 0.95, 0.004]], { flat: true, order: i, delay: 0.08 * i });
    }
    // Over each shoulder: three, one from under the other, turned out at their lower edges.
    X.pads.forEach((D) => {
      const az = Math.atan2(D.out.z, D.out.x), r = D.r;
      [[0.42, 0.78, 1.24, 0.14, 1.10], [0.86, 0.76, 1.31, 0.18, 1.16], [1.28, 0.74, 1.37, 0.24, 1.08]].forEach(([t0, span, k0, flare, half], i) => piece('pad', D.g, D.arm, 0.010, (u, v, o) => {
        const x = 2 * u - 1, th = t0 + span * v * (1 - 0.16 * Math.pow(Math.abs(x), 2)), k = k0 + flare * Math.pow(v, 1.7), a = az + x * half * (1 - 0.10 * v);
        return o.set(r[0] * k * Math.sin(th) * Math.cos(a), r[1] * k * Math.cos(th), r[2] * k * Math.sin(th) * Math.sin(a));
      }, (p, o) => o.set(0, 0, 0), i === 1 ? [['Line', 0.16, 0.84, 0.60, 0.66, 0.002]] : i === 2 ? [['Gold', 0.14, 0.86, 0.80, 0.93, 0.004]] : [], { side: D.side, order: 1.5 + i, delay: 0.25 + 0.10 * i }));
    });
    // Round each forearm: four blades, their roots at the cuff, their points back past the
    // elbow. To fire they run forward round the hand, and open: with a ring before it, that is
    // there only then.
    X.fores.forEach((D) => {
      const s = D.s, L = D.L, c = new THREE.Vector3();
      const axis = (p, o) => o.set(0, p.y, 0);
      [-1.26, -0.42, 0.42, 1.26].forEach((off, i) => piece('blade', D.g, D.arm, 0.009, (u, v, o) => {
        const x = 2 * u - 1, y = 0.06 + 1.42 * v * (1 - 0.13 * Math.pow(Math.abs(x), 1.4)), w1 = 0.36 * (1 - 0.62 * Math.pow(v, 2.2));
        D.R(0, Math.min(1, y), c);
        const r1 = c.z + (0.021 + 0.034 * Math.pow(v, 1.5)) * s * T, phi = D.out + off + x * w1;
        return o.set(r1 * Math.sin(phi), y * L, r1 * Math.cos(phi));
      }, axis, [['Line', 0.46, 0.54, 0.14, 0.62, 0.002], ['Gold', 0.12, 0.88, 0.78, 0.90, 0.004]], { s, side: D.side, i4: i, L, order: 3 + 0.4 * i, delay: 0.55 + 0.07 * i, limb: D.i }));
      const rr = 0.066 * s * T;
      piece('mouth', D.g, D.arm, 0.010, (u, v, o) => o.set((rr + 0.016 * s * T * v) * Math.sin(u * TAU), -0.62 * L - 0.03 * s * T * v, (rr + 0.016 * s * T * v) * Math.cos(u * TAU)), axis, [['Line', 0, 1, 0.36, 0.60, 0.003]], { s, side: D.side, L, order: 5, delay: 0.7, limb: D.i });
    });
    // Down from its hips: a plate on each flank, and one behind each leg.
    if (X.hips) {
      const D = X.hips, c = new THREE.Vector3();
      for (const side of [-1, 1]) [[1.30, 0.40, 0.135], [2.28, 0.42, 0.120]].forEach(([phi, half, len], i) => piece('skirt', D.g, 0, 0.009, (u, v, o) => {
        const x = 2 * u - 1, f = phi * side + x * half * (1 - 0.16 * v);
        D.skin(f, 0.11, c);
        const k = 1.16 + 0.62 * v;
        return o.set(c.x * k, c.y + 0.012 * T - len * T * v * (1 - 0.14 * x * x), c.z * k);
      }, (p, o) => o.set(0, p.y, 0), i ? [['Line', 0.46, 0.54, 0.24, 0.70, 0.002]] : [['Gold', 0.14, 0.86, 0.80, 0.92, 0.004]], { side, order: 3 + i, delay: 0.5 + 0.1 * i, way: i }));
    }
    // And round the back of each boot: three, from under the knee down over the bell.
    X.boots.forEach((D) => {
      const c = new THREE.Vector3(), turn = Math.atan2(Math.sin(D.back - D.out), Math.cos(D.back - D.out)) > 0 ? 1 : -1;
      [-0.42, 0.55, 1.50].forEach((off, i) => piece('flap', D.g, 0, 0.009, (u, v, o) => {
        const x = 2 * u - 1, y = 0.90 - 0.70 * v * (1 - 0.12 * x * x), phi = D.out + turn * off + x * 0.44;
        D.R(0, Math.max(0.3, y), c);
        const r1 = mix(c.z + 0.016 * T, D.bell + 0.020 * T, Math.pow(v, 1.25));
        return o.set(r1 * Math.sin(phi), y * D.L, r1 * Math.cos(phi));
      }, (p, o) => o.set(0, p.y, 0), i === 1 ? [['Line', 0.46, 0.54, 0.20, 0.68, 0.002], ['Gold', 0.12, 0.88, 0.80, 0.92, 0.004]] : [['Gold', 0.12, 0.88, 0.80, 0.92, 0.004]], { side: D.side, order: 6 + 0.5 * i, delay: 0.85 + 0.08 * i, i3: i }));
    });

    const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
    for (const { m, geos } of sets.values()) {
      const o = new THREE.SkinnedMesh(mergeGeometries(geos), m);
      o.bind(skeleton, new THREE.Matrix4());
      o.frustumCulled = o.visible = false;
      o.receiveShadow = true;
      root.add(o);
      Q.meshes.push(o);
    }
  }
  // S: as for the wings; lead: how far each arm is out to fire; thrust: how far with a shot;
  // melt: how far it is gone, all of it
  function stepSuit(dt, S) {
    const Q = suit2, on = S.on;
    Q.k += ((on ? 1 : 0) - Q.k) * damp(on ? 6 : 5, dt);
    if (S.off) Q.k = 0;
    const seen = on || Q.k > 0.02;
    // (out of noise, once: from then on it is there, as solid as the rest of it)
    Q.dis.value = Math.max(on ? 1 - ramp(S.born, 0.1, 1.7) : 1 - ramp(Q.k, 0.02, 0.6), S.melt || 0);
    for (const m of Q.meshes) m.visible = seen && Q.dis.value < 0.99;
    if (!seen) return;
    const G = S.G, t = S.time, brake = Math.max(G.brake ? clamp01(G.brake.k) : 0, clamp01(1.3 * (G.slash || 0))), turn = clamp(G.turn || 0, -1, 1), fast = S.fast, // (thrown open: to brake, or to cut with)
      rest = S.rest ? 1 : 0, still = (1 - ramp(G.fly || 0, 0.1, 0.8)) * (1 - rest);
    // (thrown forward: all of it open, and shut again)
    spring(Q.open, 'a', 'v', S.dash > 0.35 ? S.dash : 0, 12, 0.5, dt);
    const burst = Q.open.a, fire = Math.max(S.lead[0], S.lead[1]) * (S.thrust || 0);
    for (const P of Q.pieces) {
      // (each of them grows out from under the plate it is hinged to, one after the other)
      const born = on ? (S.born > P.delay + 0.25 ? 1 : 0) : 0;
      let a = 0, sl = 0, out = 0, k = born;
      // (a breath goes through it, from the crown down to the boots: held still, all of it is alive)
      const breath = Math.sin(t * 1.55 - P.order * WAVE), wave = (0.5 + 0.5 * breath) * mix(0.35, 1, still) * (1 - rest);
      const inner = P.side ? Math.max(0, turn * P.side) : 0;
      if (P.kind === 'crest') a = 0.07 * wave + 0.34 * brake + 0.30 * burst - 0.10 * fast - 0.05 * rest + 0.12 * fire;
      else if (P.kind === 'pad') a = 0.09 * wave + 0.36 * brake + 0.40 * burst - 0.16 * fast - 0.10 * rest + 0.20 * inner + 0.16 * fire;
      else if (P.kind === 'skirt') { a = 0.09 * wave + 0.50 * brake + 0.45 * burst - 0.16 * fast + 0.22 * inner; k *= 1 - rest; }
      else if (P.kind === 'flap') a = 0.08 * wave + 0.62 * brake + 0.50 * burst - 0.12 * fast - 0.05 * rest + 0.34 * inner + 0.36 * (S.boots || 0); // (out of the way of the walls of its boots, as those open)
      else {
        const f = S.lead[P.limb] || 0, shot = f * (S.thrust || 0);
        if (P.kind === 'mouth') { k *= f; sl = -0.55 * (1 - f) + 0.16 * shot; } else {
          a = mix(0.07 * wave + 0.40 * brake + 0.35 * burst - 0.07 * fast - 0.10 * rest, -0.20 - 0.26 * shot, f);
          sl = f * (0.92 - 0.30 * shot) + 0.10 * brake;
          out = f * (0.030 + 0.034 * shot) * P.s * T;
        }
      }
      spring(P, 'a', 'v', a, 13 - 0.5 * P.order, 0.55, dt);
      spring(P, 'sl', 'sv', sl, 17, 0.72, dt);
      spring(P, 'k', 'kv', k, P.kind === 'mouth' ? 20 : 12, P.kind === 'mouth' ? 0.8 : 0.58, dt);
      const sc = clamp(P.k, 0, 1.15);
      P.bone.position.copy(P.H).addScaledVector(P.out, out - 0.022 * T * (P.s || 1) * (1 - Math.min(1, sc)));
      if (P.L) P.bone.position.y -= P.sl * P.L;
      P.bone.quaternion.setFromAxisAngle(P.axis, P.a - 0.5 * (1 - Math.min(1, sc)));
      P.bone.scale.setScalar(Math.max(1e-3, sc));
    }
    for (const m of Q.lines) m.emissiveIntensity = 1.25 + 0.45 * Math.sin(t * 1.55) * still + 1.3 * fast + 2.2 * burst + 1.6 * brake + 3.2 * fire + 4.5 * (S.born < 4 ? ramp(S.born, 0.2, 0.9) * (1 - ramp(S.born, 1.2, 3)) : 0);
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
  buildSuit();
  buildArcs();
  return { wings, suit: suit2, arcs, stepWings, stepSuit, stepArcs };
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
