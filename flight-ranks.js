// The common ones of those nobody governs (flight-arena.js): what each of them has made of the body
// they all began with (flight-rivals.js). Its helmet is only what they wear their own plates on:
// cut out of its very curve, a little proud of it, an edge to each and a gap between them; and the
// rest is bolted on over the frame it had.
//   the scout    all eye: one lens where two were, ears to hear with, a tail to turn on
//   the hunter   a mask to breathe through, a turbine at each ear, claws, four blades, and what
//                drives it held in a fist of steel
//   the guard    a wall on one arm and six barrels on the other, a slot to look out of
//
// One unit is the height of one. It looks along +z, its left is +x.
import * as THREE from 'three';
import { blade, slab, place3 as at, both } from './flight-rivals.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2, HALF = Math.PI / 2;
const LACQUER = 14, LIGHT = 15, STEEL = 2, DARK = 1, COPPER = 8;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const turned = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const tube = (r0, r1, h, seg = 20) => new THREE.CylinderGeometry(r0, r1, h, seg);
const ring = (r, w, seg = 36, arc = TAU) => new THREE.TorusGeometry(r, w, 10, seg, arc);
const ball = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
const bar = (from, to, r, seg = 10) => { // (a rod from there to there)
  const a = new V3(...from), b = new V3(...to), d = b.clone().sub(a), l = d.length();
  return tube(r, r, l, seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.divideScalar(l))).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
};
const hose = (pts, r, n = 18) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))), n, r, 8);

// ---------- a plate out of a curve ----------
// What of a shape is where f is less than nothing (f: how far out of it, there), h proud of it, its
// edge cut off b wide, and a wall down to what it lies on.
export function shell(src, f, h, b) {
  const p = src.attributes.position, n = src.attributes.normal, ix = src.index, P = [], N = [], count = ix ? ix.count : p.count;
  const e = 1e-3, g = new V3(), clip = (poly, c, less) => {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const A = poly[i], B = poly[(i + 1) % poly.length], a = less ? A.f - c : c - A.f, z = less ? B.f - c : c - B.f;
      if (a <= 0) out.push(A);
      if ((a < 0 && z > 0) || (a > 0 && z < 0)) { const t = a / (a - z); out.push({ p: A.p.clone().lerp(B.p, t), n: A.n.clone().lerp(B.n, t).normalize(), f: c }); }
    }
    return out;
  };
  const put = (v, m) => { P.push(v.x, v.y, v.z); N.push(m.x, m.y, m.z); };
  const away = (V) => { // (which way out of it, along what it lies on)
    const { x, y, z } = V.p;
    g.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e));
    return g.addScaledVector(V.n, -g.dot(V.n)).normalize().clone();
  };
  for (let i = 0; i < count; i += 3) {
    const T = [0, 1, 2].map((k) => { const j = ix ? ix.getX(i + k) : i + k, v = new V3().fromBufferAttribute(p, j); return { p: v, n: new V3().fromBufferAttribute(n, j), f: f(v.x, v.y, v.z) }; });
    if (T[0].f >= 0 && T[1].f >= 0 && T[2].f >= 0) continue;
    const top = clip(T, -b, true), rim = clip(clip(T, 0, true), -b, false);
    for (let k = 1; k + 1 < top.length; k++) for (const V of [top[0], top[k], top[k + 1]]) put(V.p.clone().addScaledVector(V.n, h), V.n);
    if (rim.length < 3) continue;
    const R = rim.map((V) => { const o = away(V); return { v: V.p.clone().addScaledVector(V.n, h * (0.3 + 0.7 * clamp01(-V.f / b))), n: V.n.clone().multiplyScalar(b).addScaledVector(o, h * 0.7).normalize(), o, V }; });
    for (let k = 1; k + 1 < R.length; k++) for (const q of [R[0], R[k], R[k + 1]]) put(q.v, q.n);
    for (let k = 0; k < R.length; k++) {
      const A = R[k], B = R[(k + 1) % R.length];
      if (Math.abs(A.V.f) > 1e-7 || Math.abs(B.V.f) > 1e-7) continue;
      const a0 = A.V.p.clone().addScaledVector(A.V.n, -0.004), b0 = B.V.p.clone().addScaledVector(B.V.n, -0.004);
      put(A.v, A.o); put(a0, A.o); put(b0, B.o); put(A.v, A.o); put(b0, B.o); put(B.v, B.o);
    }
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  return o;
}

// where things are on that helmet: x from its middle; how far out of its visor, and of its ears
const MX = -0.0105;
const visor = (x, y, z) => (z < 0.03 ? 9 : (Math.pow(Math.pow(Math.abs(x) / 0.2015, 5) + Math.pow(Math.abs(y - 0.184) / 0.105, 5), 0.2) - 1) * 0.12);
const ear = (y, z) => Math.hypot(y - 0.184, z - 0.0065);
const plate = (fn) => (px, y, z) => { const x = px - MX; return fn(Math.abs(x), y, z, visor(x, y, z), ear(y, z)); };

// ---------- how light gets between them ----------
// What stands close by takes the light from it: for every corner of some shapes that hang together
// (list: [shape, where it hangs]), how much of the sky it sees. A coarse picture of all of it in
// little boxes, and a few looks round in that.
const LOOKS = Array.from({ length: 22 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 22, a = i * 2.399963, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; });
const STEPS = [[1.6, 1], [2.8, 0.85], [4.4, 0.62], [6.6, 0.38], [9.5, 0.18]];
// (shade: the same, a little at a time, for what is made while he flies)
export function occlude(list, size) { for (const _ of shade(list, size)); }
export function* shade(list, size = 0.0125) {
  const lo = new V3(9, 9, 9), hi = new V3(-9, -9, -9), v = new V3(), a = new V3(), b = new V3(), c = new V3();
  for (const [g, o] of list) { if (!g.boundingBox) g.computeBoundingBox(); lo.min(v.copy(g.boundingBox.min).add(o)); hi.max(v.copy(g.boundingBox.max).add(o)); }
  lo.addScalar(-2 * size);
  const nx = Math.ceil((hi.x - lo.x) / size) + 3, ny = Math.ceil((hi.y - lo.y) / size) + 3, nz = Math.ceil((hi.z - lo.z) / size) + 3, full = new Uint8Array(nx * ny * nz);
  const cell = (x, y, z) => { const i = Math.floor((x - lo.x) / size), j = Math.floor((y - lo.y) / size), k = Math.floor((z - lo.z) / size); return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : (k * ny + j) * nx + i; };
  for (const [g, o, own = true] of list) {
    if (!own) continue;
    const p = g.attributes.position, ix = g.index;
    for (let i = 0; i < ix.count; i += 3) {
      if (i % 1536 === 1533) yield;
      a.fromBufferAttribute(p, ix.getX(i)).add(o); b.fromBufferAttribute(p, ix.getX(i + 1)).add(o); c.fromBufferAttribute(p, ix.getX(i + 2)).add(o);
      const n = Math.min(24, 1 + Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / size));
      for (let s = 0; s <= n; s++) for (let t = 0; t <= n - s; t++) { const u = s / n, w = t / n, q = 1 - u - w, j = cell(a.x * q + b.x * u + c.x * w, a.y * q + b.y * u + c.y * w, a.z * q + b.z * u + c.z * w); if (j >= 0) full[j] = 1; }
    }
  }
  for (const [g, o] of list) {
    const p = g.attributes.position, B = g.attributes.aN, X = g.attributes.aX;
    for (let i = 0; i < p.count; i++) {
      if (i % 512 === 511) yield;
      let nX = B.getX(i), nY = B.getY(i);
      const nZ = 1 - Math.abs(nX) - Math.abs(nY);
      if (nZ < 0) [nX, nY] = [(1 - Math.abs(nY)) * (nX >= 0 ? 1 : -1), (1 - Math.abs(nX)) * (nY >= 0 ? 1 : -1)];
      const l = Math.hypot(nX, nY, nZ) || 1, x = p.getX(i) + o.x + (nX / l) * size * 1.2, y = p.getY(i) + o.y + (nY / l) * size * 1.2, z = p.getZ(i) + o.z + (nZ / l) * size * 1.2;
      let sum = 0, dark = 0;
      for (const [dx, dy, dz] of LOOKS) {
        const w = (dx * nX + dy * nY + dz * nZ) / l;
        if (w < 0.08) continue;
        sum += w;
        for (const [s, k] of STEPS) { const j = cell(x + dx * s * size, y + dy * s * size, z + dz * s * size); if (j >= 0 && full[j]) { dark += w * k; break; } }
      }
      X.setX(i, Math.round(X.getX(i) * (1 - 0.88 * clamp01((dark / Math.max(sum, 1e-3)) * 1.25 - 0.06))));
    }
  }
}

// ---------- the frame, and what is on it in all three ----------
// what of the guide's body stays what it was
export const LOOK = {
  scout: { Suit: [DARK, 9], Gold: [LACQUER, 12], Steel: [STEEL, 5], Under: [DARK, 3], Pad: [DARK, 3], Black: [DARK, 1], Line: [LIGHT, 0] },
  hunter: { Suit: [DARK, 5], Gold: [STEEL, 2], Steel: [STEEL, 6], Under: [DARK, 2], Pad: [DARK, 3], Black: [DARK, 1], Line: [LIGHT, 0] },
  guard: { Suit: [DARK, 7], Gold: [COPPER, 4], Steel: [STEEL, 3], Under: [DARK, 2], Pad: [DARK, 2], Black: [DARK, 1], Line: [LIGHT, 0] },
};
const mirror = (list) => list.map(([g, mat, dice, M]) => { const o = []; both(o, g, mat, dice, M || new THREE.Matrix4()); return o[1]; });
const vents = (L, n, w, gap, d, M, mat = DARK, dice = 9) => { for (let i = 0; i < n; i++) L.push([slab(w, gap * 0.5, d, 0.25), mat, dice, M.clone().multiply(at(0, (i - (n - 1) / 2) * gap, 0, 0.5))]); };

// L: { head, torso, legL, legR }, what it has so far; cap: its helmet; sh: where its left shoulder is.
// → its arms, each hanging down from its shoulder
export function grow(kind, L, cap, sh) {
  const { head, torso } = L, leg = [], arm = [], right = [];
  const pl = (fn, h, b, mat, dice) => head.push([shell(cap, plate(fn), h, b), mat, dice, null]);
  const add = (l, ...list) => l.push(...list);
  const F = [MX, 0.184, 0.232]; // (the middle of its face)

  if (kind === 'scout') {
    // ---------- its helmet: a light one, drawn back ----------
    pl((x, y, z) => Math.max(x - 0.030, (z > -0.10 ? 0.325 : 0.04) - y), 0.020, 0.008, LACQUER, 13);
    pl((x, y, z, v) => Math.max(0.044 - x, 0.300 - y - 0.2 * Math.max(0, -z), 0.034 - v, -0.115 - z), 0.013, 0.007, STEEL, 2);
    pl((x, y, z, v, r) => Math.max(0.044 - x, z + 0.128, 0.165 - y, 0.100 - r), 0.013, 0.007, STEEL, 2);
    pl((x, y, z) => Math.max(0.044 - x, z + 0.075, y - 0.150, 0.030 - y), 0.012, 0.007, LACQUER, 5);
    pl((x, y, z, v, r) => Math.max(0.150 - x, y - 0.118, 0.012 - y, -0.062 - z, 0.040 - v, 0.092 - r), 0.013, 0.007, STEEL, 1);
    pl((x, y, z, v, r) => Math.max(0.19 - x, Math.abs(r - 0.086) - 0.010), 0.016, 0.004, LACQUER, 13);
    pl((x, y, z, v) => Math.max(0.026 - x, y - 0.066, 0.075 - z, 0.030 - v), 0.013, 0.007, LACQUER, 13);
    pl((x, y, z, v) => Math.max(x - 0.014, y - 0.066, 0.075 - z, 0.030 - v), 0.018, 0.006, STEEL, 2);
    // (one lens, in its hood, and three small ones by it)
    add(head,
      [turned([[0.001, 0], [0.104, 0], [0.110, 0.010], [0.105, 0.030], [0.090, 0.044], [0.080, 0.030], [0.001, 0.020]], 40), STEEL, 2, at(F[0], F[1], F[2] - 0.008, HALF)],
      [ring(0.084, 0.0085, 44), STEEL, 7, at(F[0], F[1], F[2] + 0.034)], [ring(0.066, 0.004, 40), LIGHT, 0, at(F[0], F[1], F[2] + 0.024)], [turned([[0.001, 0], [0.060, 0], [0.060, 0.022], [0.050, 0.030], [0.044, 0.018], [0.001, 0.016]], 36), DARK, 11, at(F[0], F[1], F[2] + 0.010, HALF)], [ring(0.050, 0.005, 36), COPPER, 7, at(F[0], F[1], F[2] + 0.040)],
      [ball(0.041, 26, 16), LIGHT, 0, at(F[0], F[1], F[2] + 0.018, 0, 0, 0, new V3(1, 1, 0.72))],
      [slab(0.250, 0.052, 0.090, 0.35), LACQUER, 13, at(F[0], F[1] + 0.112, F[2] + 0.004, 0.34)], [slab(0.170, 0.008, 0.094, 0.2), LIGHT, 0, at(F[0], F[1] + 0.100, F[2] + 0.010, 0.34)],
      [slab(0.150, 0.050, 0.070, 0.35), STEEL, 1, at(F[0], F[1] - 0.124, F[2] - 0.012, -0.35)], [slab(0.090, 0.008, 0.074, 0.2), LIGHT, 0, at(F[0], F[1] - 0.122, F[2] - 0.010, -0.35)]);
    both(head, slab(0.052, 0.150, 0.030, 0.4), STEEL, 1, at(0.150, F[1], F[2] - 0.018, 0, 0.42));
    for (let i = 0; i < 12; i++) { const t = (i / 12) * TAU; head.push([slab(0.012, 0.010, 0.012, 0.2), i % 3 ? STEEL : COPPER, 8, at(F[0] + Math.cos(t) * 0.098, F[1] + Math.sin(t) * 0.098, F[2] + 0.028, 0, 0, t)]); }
    [[0.142, 0.044, 0.015], [0.150, 0.004, 0.012], [0.144, -0.034, 0.010]].forEach(([x, y, r]) => add(head, [tube(r + 0.007, r + 0.009, 0.020, 18), STEEL, 4, at(F[0] - x, F[1] + y, F[2] + 0.004, HALF)], [tube(r, r, 0.024, 16), LIGHT, 0, at(F[0] - x, F[1] + y, F[2] + 0.004, HALF)]));
    [-1, 0, 1].forEach((i) => head.push([slab(0.044, 0.010, 0.016, 0.2), DARK, 13, at(F[0] + 0.150, F[1] + i * 0.022, F[2] + 0.002, 0, 0.42)]));
    // (its ears: laid back along its head)
    const ears = [];
    add(ears, [tube(0.034, 0.042, 0.034, 24), STEEL, 4, at(0.236, 0.184, 0.006, 0, 0, HALF)], [ring(0.030, 0.005, 26), LIGHT, 0, at(0.255, 0.184, 0.006, 0, HALF)],
      [blade(0.29, 0.074, 0.016, -0.01, 0.12), LACQUER, 13, at(0.252, 0.200, 0.010, 0, HALF, 0).multiply(at(0, 0, 0, 0.06, 0, 0.20))], [blade(0.20, 0.040, 0.026, -0.005, 0.12), STEEL, 3, at(0.252, 0.200, 0.010, 0, HALF, 0).multiply(at(0, 0, 0, 0.06, 0, 0.20))], [slab(0.028, 0.006, 0.130, 0.2), LIGHT, 0, at(0.254, 0.222, -0.110, 0.20)],
      [blade(0.20, 0.044, 0.016, 0.02, 0.12), DARK, 12, at(0.250, 0.160, 0.0, 0, HALF, 0).multiply(at(0, 0, 0, 0.06, 0, -0.14))]);
    add(head, ...ears, ...mirror(ears));
    // ---------- its trunk: what it needs, and no more ----------
    both(torso, slab(0.092, 0.078, 0.034, 0.4), LACQUER, 13, at(0.056, -0.082, 0.108, -0.32, 0.36, 0.30));
    both(torso, slab(0.060, 0.007, 0.040, 0.2), LIGHT, 0, at(0.064, -0.058, 0.116, -0.32, 0.36, 0.30));
    both(torso, slab(0.050, 0.100, 0.030, 0.4), STEEL, 2, at(0.088, -0.172, 0.072, 0.10, 0.85, 0.10));
    both(torso, slab(0.080, 0.036, 0.070, 0.35), DARK, 11, at(0.070, -0.042, 0.050, 0.2, 0.2, -0.30));
    vents(torso, 3, 0.060, 0.018, 0.020, at(0, -0.248, 0.096));
    both(torso, hose([[0.040, -0.215, 0.100], [0.092, -0.235, 0.075], [0.098, -0.275, 0.020], [0.060, -0.290, -0.050]], 0.0085), STEEL, 5, new THREE.Matrix4());
    // (its tail: an engine, two fins up and two down)
    add(torso, [turned([[0.001, 0.09], [0.030, 0.085], [0.044, 0.050], [0.050, 0.0], [0.046, -0.070], [0.038, -0.092], [0.030, -0.090], [0.028, -0.060], [0.001, -0.055]], 28), STEEL, 2, at(0, -0.150, -0.165, 0.42)], [ring(0.050, 0.006, 32), LIGHT, 0, at(0, -0.150, -0.165, 0.42 + HALF)], [ring(0.043, 0.008, 30), COPPER, 6, at(0, -0.212, -0.193, 0.42 + HALF)], [tube(0.028, 0.026, 0.014, 20), LIGHT, 0, at(0, -0.214, -0.194, 0.42)], [slab(0.090, 0.120, 0.050, 0.3), DARK, 8, at(0, -0.140, -0.118)]);
    for (const [len, wide, tilt, d, y] of [[0.42, 0.105, 0.66, 13, 0.0], [0.30, 0.080, -0.42, 5, -0.075]]) {
      both(torso, blade(len, wide, 0.018, 0.12), LACQUER, d, at(0.048, -0.105 + y, -0.170, 0, 0.55, tilt));
      both(torso, blade(len * 0.72, wide * 0.50, 0.028, 0.07, 0.1), STEEL, 3, at(0.048, -0.105 + y, -0.170, 0, 0.55, tilt));
      both(torso, slab(len * 0.58, 0.007, 0.032, 0.2), LIGHT, 0, at(0.048, -0.105 + y, -0.170, 0, 0.55, tilt).multiply(at(len * 0.42, -0.028, 0, 0, 0, -0.16)));
    }
    // ---------- arms: thin, two barrels under each ----------
    add(arm, [slab(0.052, 0.070, 0.110, 0.4), LACQUER, 13, at(0.036, 0.006, 0, 0, 0, -0.45)], [slab(0.060, 0.007, 0.112, 0.2), LIGHT, 0, at(0.050, -0.020, 0, 0, 0, -0.45)], [slab(0.030, 0.096, 0.076, 0.4), STEEL, 2, at(0.044, -0.140, 0, 0, 0, 0.10)], [slab(0.034, 0.060, 0.030, 0.3), LACQUER, 13, at(0.052, -0.138, 0, 0, 0, 0.10)],
      [blade(0.20, 0.050, 0.016, -0.02, 0.06), LACQUER, 13, at(0.020, -0.130, -0.036, 0, HALF, 0).multiply(at(0, 0, 0, 0, 0, 0.75))],
      [slab(0.052, 0.110, 0.046, 0.3), DARK, 9, at(0, -0.166, 0.058)], [slab(0.040, 0.050, 0.054, 0.3), STEEL, 3, at(0, -0.150, 0.060)]);
    for (const x of [-0.014, 0.014]) add(arm, [tube(0.0095, 0.0105, 0.130, 14), STEEL, 6, at(x, -0.238, 0.062)], [tube(0.0130, 0.0130, 0.016, 14), COPPER, 6, at(x, -0.262, 0.062)], [tube(0.0075, 0.0075, 0.010, 12), LIGHT, 0, at(x, -0.302, 0.062)]);
    // ---------- legs ----------
    add(leg, [slab(0.082, 0.056, 0.030, 0.4), LACQUER, 13, at(0.137, -0.372, 0.078, -0.12)], [slab(0.064, 0.090, 0.026, 0.4), STEEL, 2, at(0.137, -0.442, 0.094, 0.10)], [slab(0.009, 0.066, 0.032, 0.3), LIGHT, 0, at(0.137, -0.442, 0.096, 0.10)], [slab(0.024, 0.100, 0.076, 0.4), STEEL, 1, at(0.190, -0.300, 0.004, 0, 0, 0.06)],
      [blade(0.24, 0.070, 0.016, 0.05, 0.05), LACQUER, 13, at(0.137, -0.430, -0.050, 0, HALF, 0).multiply(at(0, 0, 0, 0, 0, 0.72))], [blade(0.15, 0.036, 0.026, 0.03, 0.05), STEEL, 6, at(0.137, -0.430, -0.050, 0, HALF, 0).multiply(at(0, 0, 0, 0, 0, 0.72))], [bar([0.112, -0.270, -0.052], [0.120, -0.440, -0.062], 0.008), STEEL, 7, null], [bar([0.160, -0.270, -0.050], [0.156, -0.440, -0.060], 0.008), STEEL, 7, null]);
  } else if (kind === 'hunter') {
    // ---------- its helmet: red, over black, pressed down on its eyes ----------
    pl((x, y, z) => Math.max(x - 0.026, (z > -0.10 ? 0.318 : 0.05) - y), 0.028, 0.010, STEEL, 2);
    pl((x, y, z, v) => Math.max(0.040 - x, 0.268 - y - 0.25 * Math.max(0, -z), 0.030 - v, -0.055 - z), 0.017, 0.008, LACQUER, 13);
    pl((x, y, z, v, r) => Math.max(0.040 - x, z + 0.068, 0.205 - y, 0.098 - r), 0.015, 0.008, LACQUER, 14);
    pl((x, y, z, v, r) => Math.max(0.040 - x, z + 0.068, y - 0.192, 0.102 - y, 0.098 - r), 0.013, 0.007, LACQUER, 5);
    pl((x, y, z) => Math.max(0.050 - x, z + 0.050, y - 0.090, 0.020 - y), 0.012, 0.007, STEEL, 2);
    pl((x, y, z, v, r) => Math.max(0.12 - x, y - 0.150, 0.005 - y, -0.036 - z, 0.032 - v, 0.092 - r), 0.018, 0.008, LACQUER, 13);
    pl((x, y, z, v, r) => Math.max(0.19 - x, r - 0.078), 0.014, 0.006, STEEL, 2);
    pl((x, y, z, v) => Math.max(0.030 - x, y - 0.060, 0.070 - z, 0.032 - v), 0.016, 0.008, LACQUER, 13);
    // (brows over its eyes; under them, what it breathes through: ribs over a light, a hose to each side)
    both(head, slab(0.128, 0.040, 0.052, 0.4), LACQUER, 14, at(0.066, 0.262, 0.226, 0.12, 0.22, 0.34));
    both(head, slab(0.090, 0.007, 0.056, 0.2), LIGHT, 0, at(0.070, 0.244, 0.232, 0.12, 0.22, 0.34));
    add(head, [slab(0.034, 0.090, 0.050, 0.4), STEEL, 4, at(F[0], 0.296, 0.216, -0.34)], [slab(0.178, 0.100, 0.070, 0.4), STEEL, 1, at(F[0], 0.072, 0.214, -0.16)], [slab(0.128, 0.066, 0.078, 0.35), LIGHT, 0, at(F[0], 0.076, 0.217, -0.16)], [slab(0.030, 0.108, 0.094, 0.4), LACQUER, 13, at(F[0], 0.072, 0.216, -0.16)], [slab(0.150, 0.030, 0.090, 0.4), LACQUER, 13, at(F[0], 0.024, 0.200, -0.40)]);
    for (let i = 0; i < 4; i++) both(head, slab(0.052, 0.0095, 0.088, 0.25), STEEL, 3, at(0.044, 0.047 + 0.019 * i, 0.214 + 0.003 * i, -0.16, 0.06, -0.10));
    both(head, slab(0.046, 0.090, 0.066, 0.4), LACQUER, 5, at(0.104, 0.066, 0.196, -0.12, 0.55, 0.06));
    both(head, tube(0.022, 0.024, 0.030, 18), COPPER, 6, at(0.124, 0.052, 0.198, HALF - 0.3, 0.55));
    both(head, hose([[0.128, 0.050, 0.212], [0.176, 0.030, 0.176], [0.204, 0.040, 0.110], [0.206, 0.070, 0.050]], 0.0125, 22), DARK, 12, new THREE.Matrix4());
    // (a turbine at each ear, lying along its head, and a low fin down the back of it)
    const pod = [], T0 = at(0.236, 0.196, -0.020, HALF - 0.10);
    add(pod, [turned([[0.001, 0.110], [0.030, 0.108], [0.044, 0.100], [0.050, 0.082], [0.052, 0.020], [0.050, -0.060], [0.040, -0.120], [0.028, -0.150], [0.022, -0.146], [0.001, -0.130]], 30), LACQUER, 13, T0], [turned([[0.0515, 0.060], [0.0565, 0.056], [0.0565, 0.036], [0.0515, 0.032]], 30), STEEL, 6, T0], [turned([[0.0500, -0.020], [0.0550, -0.024], [0.0545, -0.036], [0.0495, -0.040]], 30), LIGHT, 0, T0],
      [ring(0.037, 0.0075, 30), STEEL, 8, T0.clone().multiply(at(0, 0.108, 0, HALF))], [tube(0.030, 0.030, 0.006, 24), DARK, 1, T0.clone().multiply(at(0, 0.112, 0))], [ball(0.011, 14, 10), LIGHT, 0, T0.clone().multiply(at(0, 0.116, 0))], [tube(0.024, 0.026, 0.010, 20), LIGHT, 0, T0.clone().multiply(at(0, -0.150, 0))],
      [slab(0.036, 0.120, 0.050, 0.35), STEEL, 1, T0.clone().multiply(at(-0.034, 0.010, 0))], [blade(0.150, 0.056, 0.014, 0.03, 0.08), LACQUER, 14, T0.clone().multiply(at(0.040, -0.030, 0, 0, 0, -1.05))]);
    for (let i = 0; i < 7; i++) { const t = (i / 7) * TAU; pod.push([slab(0.007, 0.004, 0.022, 0.2), STEEL, 7, T0.clone().multiply(at(Math.sin(t) * 0.020, 0.114, Math.cos(t) * 0.020, 0, t))]); }
    add(head, ...pod, ...mirror(pod));
    add(head, [blade(0.300, 0.052, 0.022, 0.02, 0.08), LACQUER, 14, at(MX, 0.428, 0.060, 0, HALF, 0).multiply(at(0, 0, 0, 0, 0, -0.10))], [slab(0.028, 0.012, 0.150, 0.2), LIGHT, 0, at(MX, 0.442, -0.020, 0.10)]);
    // ---------- its trunk: what drives it, in a fist ----------
    for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU + 0.52; torso.push([blade(0.075, 0.026, 0.018, 0, 0.1), STEEL, 6, at(Math.cos(t) * 0.076, -0.156 + Math.sin(t) * 0.076, 0.126, 0, 0, t + Math.PI).multiply(at(0, 0, 0, 0, -0.55, 0))]); }
    add(torso, [ring(0.076, 0.009, 40), DARK, 12, at(0, -0.156, 0.118, -0.1)], [ball(0.026, 18, 12), LIGHT, 0, at(0, -0.156, 0.128)]);
    both(torso, slab(0.100, 0.074, 0.040, 0.4), LACQUER, 13, at(0.070, -0.072, 0.098, -0.45, 0.45, 0.42));
    both(torso, slab(0.074, 0.046, 0.050, 0.4), LACQUER, 5, at(0.074, -0.070, 0.102, -0.45, 0.45, 0.42));
    both(torso, slab(0.090, 0.040, 0.110, 0.4), STEEL, 2, at(0.080, -0.030, 0.020, 0, 0.2, 0.55));
    for (let i = 0; i < 3; i++) { both(torso, slab(0.086 - 0.012 * i, 0.026, 0.120 - 0.012 * i, 0.35), i % 2 ? STEEL : LACQUER, i % 2 ? 2 : 13, at(0.098 - 0.010 * i, -0.196 - 0.036 * i, 0.012, 0, 0, -0.30)); if (i < 2) both(torso, slab(0.050, 0.006, 0.112, 0.2), LIGHT, 0, at(0.102 - 0.010 * i, -0.214 - 0.036 * i, 0.014, 0, 0, -0.30)); }
    add(torso, [slab(0.070, 0.090, 0.024, 0.45), LACQUER, 13, at(0, -0.318, 0.076, 0.20)], [slab(0.010, 0.060, 0.030, 0.3), LIGHT, 0, at(0, -0.316, 0.080, 0.20)]);
    // (a spine that shows, and the hub its blades turn on)
    for (let i = 0; i < 5; i++) torso.push([blade(0.070, 0.032, 0.020, 0.012, 0.1), STEEL, 6, at(0, -0.060 - 0.046 * i, -0.120, 0, HALF, 0).multiply(at(0, 0, 0, 0, 0, 0.55))]);
    add(torso, [tube(0.066, 0.076, 0.046, 32), DARK, 9, at(0, -0.130, -0.150, HALF)], [ring(0.052, 0.007, 32), LIGHT, 0, at(0, -0.130, -0.176)], [tube(0.034, 0.040, 0.030, 24), COPPER, 6, at(0, -0.130, -0.178, HALF)]);
    for (const [len, wide, tilt, y] of [[0.66, 0.135, 0.70, 0.020], [0.52, 0.115, -0.16, -0.035]]) {
      const M = at(0.050, -0.120 + y, -0.160, 0, 0.45, tilt);
      both(torso, blade(len, wide, 0.018, 0.17, 0.05), LACQUER, 5, M);
      both(torso, blade(len * 0.80, wide * 0.66, 0.028, 0.11, 0.06), LACQUER, 14, M.clone().multiply(at(0, 0.006, 0)));
      both(torso, blade(len * 0.46, wide * 0.46, 0.040, 0.045, 0.1), STEEL, 2, M.clone().multiply(at(0, 0.008, 0)));
      both(torso, slab(len * 0.60, 0.008, 0.034, 0.2), LIGHT, 0, M.clone().multiply(at(len * 0.50, -0.052, 0, 0, 0, -0.15)));
      both(torso, blade(len * 0.24, 0.050, 0.016, 0.05, 0.05), STEEL, 7, M.clone().multiply(at(len * 0.66, -0.085, 0, 0, 0, -0.55)));
      both(torso, tube(0.020, 0.020, 0.050, 16), COPPER, 6, M.clone().multiply(at(0.028, 0, 0, HALF)));
    }
    // ---------- arms: plates like scales, and three claws ----------
    add(arm, [slab(0.094, 0.034, 0.140, 0.38), LACQUER, 13, at(0.026, 0.046, 0, 0, 0, -0.30)], [slab(0.082, 0.030, 0.124, 0.38), LACQUER, 5, at(0.052, 0.016, 0, 0, 0, -0.72)], [slab(0.066, 0.028, 0.106, 0.38), LACQUER, 14, at(0.064, -0.020, 0, 0, 0, -1.10)], [slab(0.066, 0.006, 0.128, 0.2), LIGHT, 0, at(0.042, 0.034, 0, 0, 0, -0.50)],
      [slab(0.052, 0.020, 0.100, 0.35), STEEL, 2, at(0.030, 0.064, 0, 0, 0, -0.30)], [slab(0.030, 0.024, 0.016, 0.3), COPPER, 6, at(0.034, 0.066, 0.036, 0, 0, -0.30)], [slab(0.030, 0.024, 0.016, 0.3), COPPER, 6, at(0.034, 0.066, -0.036, 0, 0, -0.30)],
      [slab(0.032, 0.110, 0.094, 0.4), LACQUER, 13, at(0.050, -0.146, 0, 0, 0, 0.12)], [slab(0.038, 0.076, 0.044, 0.4), STEEL, 2, at(0.056, -0.146, 0, 0, 0, 0.12)], [slab(0.042, 0.054, 0.008, 0.3), LIGHT, 0, at(0.058, -0.146, 0, 0, 0, 0.12)],
      [blade(0.21, 0.058, 0.018, 0.02, 0.05), STEEL, 7, at(0.010, -0.125, -0.040, 0, HALF, 0).multiply(at(0, 0, 0, 0, 0, 0.95))],
      [slab(0.040, 0.110, 0.044, 0.3), DARK, 10, at(0, -0.160, 0.060)], [tube(0.013, 0.016, 0.110, 14), STEEL, 6, at(0, -0.235, 0.064)], [tube(0.019, 0.019, 0.022, 16), COPPER, 6, at(0, -0.262, 0.064)], [tube(0.0105, 0.0105, 0.012, 14), LIGHT, 0, at(0, -0.293, 0.064)],
      [slab(0.090, 0.040, 0.062, 0.3), DARK, 8, at(0, -0.232, 0)]);
    for (let i = 0; i < 3; i++) arm.push([blade(0.135, 0.030, 0.018, 0.026, 0.05), STEEL, 9, at((i - 1) * 0.034, -0.246, -0.004, 0, -HALF, 0).multiply(at(0, 0, 0, 0, 0, -HALF + 0.12)).multiply(at(0, 0, 0, (i - 1) * 0.22, 0, 0))]);
    // ---------- legs ----------
    add(leg, [slab(0.026, 0.126, 0.096, 0.4), LACQUER, 13, at(0.190, -0.296, 0.004, 0, 0, 0.08)], [slab(0.032, 0.080, 0.040, 0.4), STEEL, 2, at(0.196, -0.292, 0.004, 0, 0, 0.08)], [slab(0.092, 0.064, 0.036, 0.42), STEEL, 2, at(0.137, -0.372, 0.078, -0.15)], [blade(0.12, 0.042, 0.022, -0.02, 0.05), STEEL, 8, at(0.137, -0.362, 0.090, 0, -HALF, 0).multiply(at(0, 0, 0, 0, 0, 1.05))],
      [slab(0.080, 0.112, 0.030, 0.42), LACQUER, 13, at(0.137, -0.448, 0.098, 0.10)], [slab(0.052, 0.076, 0.038, 0.42), LACQUER, 5, at(0.137, -0.448, 0.100, 0.10)], [slab(0.009, 0.084, 0.044, 0.3), LIGHT, 0, at(0.137, -0.448, 0.101, 0.10)],
      [blade(0.23, 0.074, 0.018, 0.05, 0.05), LACQUER, 14, at(0.137, -0.410, -0.052, 0, HALF, 0).multiply(at(0, 0, 0, 0, 0, 0.92))], [blade(0.16, 0.058, 0.018, 0.04, 0.05), STEEL, 7, at(0.137, -0.460, -0.056, 0, HALF, 0).multiply(at(0, 0, 0, 0, 0, 0.62))]);
  } else {
    // ---------- its helmet: thick, bolted, and one slot in it ----------
    pl((x, y, z) => Math.max(x - 0.058, (z > -0.10 ? 0.312 : 0.05) - y), 0.034, 0.011, COPPER, 3);
    pl((x, y, z, v) => Math.max(0.074 - x, 0.262 - y - 0.25 * Math.max(0, -z), 0.024 - v, -0.070 - z), 0.026, 0.010, STEEL, 1);
    pl((x, y, z, v, r) => Math.max(0.074 - x, z + 0.086, 0.180 - y, 0.112 - r), 0.026, 0.010, STEEL, 1);
    pl((x, y, z) => Math.max(0.074 - x, z + 0.060, y - 0.164, 0.012 - y), 0.028, 0.010, LACQUER, 7);
    pl((x, y, z, v, r) => Math.max(0.10 - x, y - 0.160, 0.000 - y, -0.044 - z, 0.024 - v, 0.112 - r), 0.026, 0.010, STEEL, 1);
    // (a plate over its face, cut in two by the slot; and the slot goes down)
    head.push([shell(cap, (px, y, z) => { const x = Math.abs(px - MX), v = visor(px - MX, y, z), slot = Math.max(Math.abs(y - 0.196 - 0.10 * x) - 0.019, x - 0.150), down = Math.max(x - 0.012, y - 0.196, 0.098 - y); return Math.max(v + 0.010, -Math.min(slot, down)); }, 0.034, 0.010), STEEL, 1, null]);
    add(head, [slab(0.300, 0.038, 0.010, 0.3), LIGHT, 0, at(MX, 0.200, 0.2345)], [slab(0.018, 0.100, 0.010, 0.3), LIGHT, 0, at(MX, 0.150, 0.2355)],
      [slab(0.270, 0.050, 0.090, 0.3), COPPER, 3, at(MX, 0.296, 0.232, 0.30)], [slab(0.160, 0.008, 0.094, 0.2), LIGHT, 0, at(MX, 0.285, 0.238, 0.30)], [slab(0.210, 0.070, 0.080, 0.3), STEEL, 1, at(MX, 0.030, 0.196, -0.35)]);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) head.push([slab(0.050, 0.009, 0.020, 0.2), DARK, 13, at(MX + s * 0.080, 0.138 - 0.019 * i, 0.262, 0.3, s * 0.08)]);
    for (const [x, y] of [[0.150, 0.254], [0.162, 0.120], [0.052, 0.250]]) both(head, tube(0.010, 0.011, 0.016, 12), COPPER, 9, at(x, y, 0.246 - 0.9 * x * x, HALF));
    // (its ears, bolted over; a lamp and a mast on top)
    const E1 = [];
    add(E1, [turned([[0.001, 0], [0.098, 0], [0.104, 0.010], [0.098, 0.030], [0.070, 0.036], [0.064, 0.026], [0.001, 0.022]], 8), STEEL, 2, at(0.222, 0.184, 0.006, 0, 0, -HALF)], [ring(0.052, 0.008, 30), COPPER, 6, at(0.250, 0.184, 0.006, 0, HALF)], [tube(0.028, 0.032, 0.020, 20), LIGHT, 0, at(0.250, 0.184, 0.006, 0, 0, HALF)]);
    for (let i = 0; i < 8; i++) { const t = ((i + 0.5) / 8) * TAU; E1.push([tube(0.008, 0.008, 0.010, 8), COPPER, 9, at(0.257, 0.184 + Math.sin(t) * 0.083, 0.006 + Math.cos(t) * 0.083, 0, 0, HALF)]); }
    add(head, ...E1, ...mirror(E1), [slab(0.060, 0.044, 0.110, 0.3), DARK, 9, at(-0.120, 0.420, 0.040, 0, 0, 0.35)], [tube(0.022, 0.024, 0.040, 20), STEEL, 6, at(-0.124, 0.434, 0.100, HALF)], [tube(0.017, 0.017, 0.044, 18), LIGHT, 0, at(-0.124, 0.434, 0.101, HALF)], [slab(0.074, 0.030, 0.096, 0.35), DARK, 9, at(0.112, 0.418, -0.060, -0.22, 0, -0.34)], [slab(0.050, 0.034, 0.012, 0.2), LIGHT, 0, at(0.113, 0.420, -0.040, -0.22, 0, -0.34)], [slab(0.050, 0.034, 0.012, 0.2), LIGHT, 0, at(0.112, 0.415, -0.076, -0.22, 0, -0.34)]);
    // ---------- its trunk: a block, with a grille before what drives it ----------
    add(torso, [slab(0.240, 0.150, 0.070, 0.28), STEEL, 1, at(0, -0.118, 0.110, -0.12)], [slab(0.180, 0.100, 0.082, 0.28), LACQUER, 7, at(0, -0.118, 0.112, -0.12)], [tube(0.044, 0.044, 0.088, 28), LIGHT, 0, at(0, -0.118, 0.110, HALF - 0.12)], [ring(0.048, 0.010, 32), COPPER, 6, at(0, -0.118, 0.152, -0.12)],
      [slab(0.190, 0.066, 0.076, 0.3), STEEL, 2, at(0, -0.226, 0.092, 0.20)], [slab(0.120, 0.010, 0.080, 0.2), LIGHT, 0, at(0, -0.226, 0.094, 0.20)], [slab(0.110, 0.100, 0.036, 0.4), COPPER, 3, at(0, -0.312, 0.084, 0.16)]);
    for (let i = -1; i <= 1; i++) torso.push([slab(0.010, 0.094, 0.018, 0.2), STEEL, 3, at(i * 0.024, -0.118, 0.158, -0.12)]);
    for (const [x, y] of [[0.098, -0.066], [0.098, -0.168]]) both(torso, tube(0.011, 0.012, 0.014, 12), COPPER, 9, at(x, y, 0.150, HALF - 0.12));
    both(torso, slab(0.070, 0.110, 0.120, 0.32), STEEL, 1, at(0.118, -0.236, 0.010, 0, 0, 0.12));
    both(torso, slab(0.074, 0.008, 0.124, 0.2), LIGHT, 0, at(0.120, -0.236, 0.010, 0, 0, 0.12));
    add(torso, [turned([[0.120, 0.0], [0.168, 0.004], [0.176, 0.020], [0.160, 0.040], [0.126, 0.044]], 30), STEEL, 2, at(0, -0.046, 0.0)], [ring(0.150, 0.007, 44), LIGHT, 0, at(0, -0.004, 0.0, HALF)]);
    // (on its back: what all that needs, and its two stacks)
    add(torso, [slab(0.230, 0.210, 0.110, 0.25), STEEL, 1, at(0, -0.130, -0.150)], [slab(0.170, 0.130, 0.124, 0.28), LACQUER, 7, at(0, -0.128, -0.152)], [slab(0.120, 0.012, 0.130, 0.2), LIGHT, 0, at(0, -0.092, -0.152)], [slab(0.120, 0.012, 0.130, 0.2), LIGHT, 0, at(0, -0.164, -0.152)]);
    both(torso, tube(0.034, 0.042, 0.200, 22), STEEL, 2, at(0.098, -0.010, -0.176, -0.30));
    both(torso, tube(0.042, 0.042, 0.030, 22), COPPER, 6, at(0.098, 0.060, -0.198, -0.30));
    both(torso, tube(0.028, 0.028, 0.010, 18), LIGHT, 0, at(0.098, 0.090, -0.207, -0.30));
    both(torso, hose([[0.100, -0.180, -0.150], [0.150, -0.230, -0.100], [0.140, -0.270, -0.020], [0.090, -0.290, 0.040]], 0.012), DARK, 12, new THREE.Matrix4());
    // ---------- arms: the shoulders of a wall ----------
    add(arm, [slab(0.130, 0.050, 0.190, 0.35), STEEL, 1, at(0.034, 0.058, 0, 0, 0, -0.22)], [slab(0.092, 0.036, 0.140, 0.35), COPPER, 3, at(0.036, 0.086, 0, 0, 0, -0.22)], [slab(0.120, 0.044, 0.172, 0.35), LACQUER, 7, at(0.074, 0.012, 0, 0, 0, -0.78)], [slab(0.100, 0.038, 0.150, 0.35), STEEL, 1, at(0.090, -0.040, 0, 0, 0, -1.18)], [slab(0.096, 0.008, 0.176, 0.2), LIGHT, 0, at(0.058, 0.036, 0, 0, 0, -0.52)],
      [turned([[0.040, -0.215], [0.068, -0.212], [0.076, -0.196], [0.076, -0.128], [0.064, -0.112], [0.040, -0.108]], 10), STEEL, 1, null], [turned([[0.0755, -0.172], [0.080, -0.169], [0.080, -0.157], [0.0755, -0.154]], 10), LIGHT, 0, null], [slab(0.090, 0.060, 0.080, 0.3), DARK, 8, at(0, -0.236, 0)]);
    const base = arm.slice();
    // (the left: a wall as high as its trunk, bent round it, plate on plate)
    add(arm, [slab(0.060, 0.080, 0.060, 0.3), DARK, 9, at(0.076, -0.165, 0.040)], [slab(0.028, 0.420, 0.200, 0.24), STEEL, 1, at(0.118, -0.165, 0.050)], [slab(0.030, 0.350, 0.110, 0.24), STEEL, 1, at(0.098, -0.165, 0.172, 0, 0.42)], [slab(0.030, 0.350, 0.110, 0.24), STEEL, 1, at(0.098, -0.165, -0.072, 0, -0.42)],
      [slab(0.034, 0.300, 0.130, 0.26), LACQUER, 14, at(0.130, -0.165, 0.050)], [slab(0.036, 0.120, 0.084, 0.35), COPPER, 4, at(0.140, -0.165, 0.050)], [slab(0.040, 0.060, 0.040, 0.45), LIGHT, 0, at(0.144, -0.165, 0.050)],
      [slab(0.036, 0.010, 0.186, 0.2), LIGHT, 0, at(0.122, 0.020, 0.050)], [slab(0.036, 0.010, 0.186, 0.2), LIGHT, 0, at(0.122, -0.350, 0.050)], [slab(0.036, 0.260, 0.008, 0.2), LIGHT, 0, at(0.102, -0.165, 0.218, 0, 0.42)], [slab(0.036, 0.260, 0.008, 0.2), LIGHT, 0, at(0.102, -0.165, -0.118, 0, -0.42)]);
    for (const y of [-0.005, -0.325]) for (const z of [-0.020, 0.120]) arm.push([tube(0.011, 0.012, 0.012, 10), COPPER, 9, at(0.136, y, z, 0, 0, HALF)]);
    // (the right: six barrels, and what feeds them)
    const gun = [];
    add(gun, [slab(0.110, 0.110, 0.096, 0.28), STEEL, 1, at(0, -0.176, 0.070)], [slab(0.060, 0.080, 0.110, 0.3), LACQUER, 14, at(0, -0.176, 0.074)], [tube(0.050, 0.054, 0.034, 26), DARK, 11, at(0, -0.240, 0.070)], [tube(0.046, 0.046, 0.016, 26), COPPER, 6, at(0, -0.306, 0.070)], [tube(0.012, 0.012, 0.12, 12), LIGHT, 0, at(0, -0.290, 0.070)], [tube(0.046, 0.046, 0.014, 26), STEEL, 5, at(0, -0.350, 0.070)],
      [tube(0.046, 0.046, 0.074, 24), COPPER, 4, at(-0.074, -0.168, 0.056, HALF)], [ring(0.036, 0.006, 26), LIGHT, 0, at(-0.074, -0.168, 0.095)], [hose([[-0.074, -0.200, 0.080], [-0.080, -0.240, 0.096], [-0.050, -0.250, 0.100]], 0.012, 12), DARK, 12, null]);
    for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU; add(gun, [tube(0.0105, 0.0105, 0.130, 12), STEEL, 6, at(Math.cos(t) * 0.031, -0.302, 0.070 + Math.sin(t) * 0.031)], [tube(0.0070, 0.0070, 0.006, 10), DARK, 1, at(Math.cos(t) * 0.031, -0.368, 0.070 + Math.sin(t) * 0.031)]); }
    right.push(...mirror(base), ...gun);
    // ---------- legs: as thick as they come ----------
    add(leg, [slab(0.040, 0.136, 0.126, 0.34), STEEL, 1, at(0.194, -0.296, 0.004, 0, 0, 0.06)], [slab(0.046, 0.090, 0.070, 0.34), LACQUER, 7, at(0.198, -0.292, 0.004, 0, 0, 0.06)], [slab(0.110, 0.080, 0.050, 0.36), COPPER, 3, at(0.137, -0.374, 0.082, -0.12)], [slab(0.080, 0.010, 0.056, 0.2), LIGHT, 0, at(0.137, -0.374, 0.084, -0.12)],
      [slab(0.116, 0.130, 0.044, 0.34), STEEL, 1, at(0.137, -0.458, 0.098, 0.10)], [slab(0.076, 0.086, 0.052, 0.34), LACQUER, 7, at(0.137, -0.458, 0.100, 0.10)], [slab(0.044, 0.130, 0.130, 0.34), STEEL, 1, at(0.206, -0.452, 0.004, 0, 0, 0.10)], [slab(0.110, 0.120, 0.044, 0.34), STEEL, 1, at(0.137, -0.446, -0.080, -0.10)], [tube(0.018, 0.018, 0.120, 14), COPPER, 6, at(0.137, -0.440, -0.106, -0.10)], [slab(0.050, 0.008, 0.134, 0.2), LIGHT, 0, at(0.208, -0.452, 0.004, 0, 0, 0.10)]);
  }
  L.legL.push(...leg);
  L.legR.push(...mirror(leg));
  return { armL: arm, armR: right.length ? right : mirror(arm) };
}
