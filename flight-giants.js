// What there is where the map ends, and nobody has drawn any further: war machines, each the
// size of a world, that have long lost whoever sent them, and have been at each other ever since.
// Here is how they are made; what they do is flight-wild.js.
//   the Leviathan: a head all jaws, and forty links of armour behind it. One unit here is how far
//   it is round (its body's radius); it looks along +z.
//   the Basilisk: as long, and flat: a hood spread behind its head, two jaws, an eye on either
//   side of that hood; a body like a ray's. The same unit, and the same way round.
//   the Dreadnought: a warship, bitten half through, its guns still about. One unit: a fifteenth
//   of what it is out there; its bow is at +z. It is made in pieces: it is to come apart.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { thin, slab, blade, place3 as at } from './flight-rivals.js';
import { shade } from './flight-ranks.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2, HALF = Math.PI / 2, DEG = Math.PI / 180;
const mix = (a, b, k) => a + (b - a) * k;
const STEEL = 2, DARK = 1, HIDE = 14, LIT = 15, BONE = 0, WHITE = 10, EMBER = 4;

const solid = (P, crease = 0.5) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  return toCreasedNormals(g, crease);
};
// A plate bent round the axis it is worn on (z): from one angle to another, its outline along that
// axis a line of [z, r]; th thick, its edges cut off b wide. (back: seen from inside as well)
function wrap(prof, a0, a1, th, b = 0.03, n = 10, back = false) {
  const L = [0];
  for (let i = 1; i < prof.length; i++) L.push(L[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
  const long = L[L.length - 1], mid = prof.reduce((q, p) => q + p[1], 0) / prof.length, wide = (a1 - a0) * mid;
  const on = (l) => { let i = 1; while (i < L.length - 1 && l > L[i]) i++; const t = (l - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]); return [mix(prof[i - 1][0], prof[i][0], t), mix(prof[i - 1][1], prof[i][1], t)]; };
  const rows = [[0, -th], [0, -b], [b, 0]], cols = [[0, -th], [0, -b], [b / wide, 0]];
  for (let i = 1; i < prof.length - 1; i++) if (L[i] > b * 1.5 && L[i] < long - b * 1.5) rows.push([L[i], 0]);
  rows.push([long - b, 0], [long, -b], [long, -th]);
  for (let j = 1; j < n; j++) cols.push([mix(b / wide, 1 - b / wide, j / n), 0]);
  cols.push([1 - b / wide, 0], [1, -b], [1, -th]);
  const P = [], put = (i, j) => { const [z, r0] = on(rows[i][0]), h = Math.min(rows[i][1], cols[j][1]), t = mix(a0, a1, cols[j][0]), r = r0 + h; P.push(Math.cos(t) * r, Math.sin(t) * r, z); };
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < cols.length; j++) { put(i, j); put(i, j + 1); put(i + 1, j); put(i, j + 1); put(i + 1, j + 1); put(i + 1, j); }
  if (back) {
    const Z = prof.length - 1, q = (i, j) => { const t = mix(a0, a1, j / n), r = prof[i][1] - th; P.push(Math.cos(t) * r, Math.sin(t) * r, prof[i][0]); };
    for (let i = 0; i < Z; i++) for (let j = 0; j < n; j++) { q(i, j); q(i + 1, j); q(i, j + 1); q(i, j + 1); q(i + 1, j); q(i + 1, j + 1); }
  }
  return solid(P, 0.55);
}
// A body run through some outlines, one after another: [z, half its width, half its height, how much
// of its corners is cut off, how high it is there]
function loft(list, crease = 0.3) {
  const ring = ([z, w, h, c = 0.4, y = 0]) => { const k = Math.min(w, h) * c; return [[w, -h + k], [w, h - k], [w - k, h], [-w + k, h], [-w, h - k], [-w, -h + k], [-w + k, -h], [w - k, -h]].map(([x, v]) => [x, v + y, z]); };
  const R = list.map(ring), P = [], n = 8;
  for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < n; j++) { const a = R[i][j], b = R[i][(j + 1) % n], c = R[i + 1][j], d = R[i + 1][(j + 1) % n]; P.push(...a, ...b, ...c, ...b, ...d, ...c); }
  const cap = (r, turn) => { for (let j = 1; j + 1 < n; j++) P.push(...r[0], ...(turn ? r[j + 1] : r[j]), ...(turn ? r[j] : r[j + 1])); };
  cap(R[0], true);
  cap(R[R.length - 1], false);
  return solid(P, crease);
}
// (turned about z: [r, z])
const spun = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg).rotateX(HALF);
const rod = (r, l, seg = 12) => new THREE.CylinderGeometry(r, r, l, seg);
const dice = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

// ---------------------------------------------------------------------------
// The Leviathan
// ---------------------------------------------------------------------------
export const JAW = { x: 0.84, z: 1.02, n: 4 }; // (where one of its jaws hangs; and how many of them there are, round)
export const LINK = 1.42; // (from one of its links to the next)
function skull() {
  const l = [
    [spun([[0.05, -1.35], [0.60, -1.30], [0.72, -0.8], [0.80, 0.1], [0.74, 0.95], [0.60, 1.02], [0.56, 0.80], [0.52, 0.45]], 40), DARK, 5, null],
    [new THREE.TorusGeometry(0.70, 0.075, 10, 48), STEEL, 2, at(0, 0, 1.03)],
    [new THREE.TorusGeometry(0.615, 0.022, 8, 48), LIT, 0, at(0, 0, 1.075)],
    [new THREE.TorusGeometry(0.78, 0.05, 8, 40), STEEL, 1, at(0, 0, -1.18)],
  ];
  // the back of it: six plates, each over the next
  for (let k = 0; k < 6; k++) {
    const t = (k + 0.5) * (TAU / 6), w = 27 * DEG;
    l.push([wrap([[-1.28, 0.82], [-1.12, 0.97], [-0.55, 1.08], [-0.22, 1.02]], t - w, t + w, 0.11, 0.030), HIDE, 4 + (k % 3) * 2, null]);
    l.push([wrap([[-1.02, 1.045], [-0.60, 1.115], [-0.42, 1.09]], t - w * 0.42, t + w * 0.42, 0.05, 0.02), STEEL, 2, null]);
  }
  // the brow, and the chin: one great plate each, and one more laid on that
  for (const s of [1, -1]) {
    const t = s * HALF, wide = s > 0 ? 50 : 44;
    l.push([wrap([[-0.42, 0.98], [-0.18, 1.18], [0.45, 1.20], [0.95, 1.04], [1.20, 0.90]], t - wide * DEG, t + wide * DEG, 0.13, 0.035, 14), HIDE, s > 0 ? 8 : 4, null]);
    l.push([wrap([[-0.20, 1.21], [0.35, 1.275], [0.78, 1.17]], t - 19 * DEG, t + 19 * DEG, 0.07, 0.028), HIDE, 13, null]);
    l.push([wrap([[0.02, 1.265], [0.42, 1.30], [0.66, 1.24]], t - 1.6 * DEG, t + 1.6 * DEG, 0.03, 0.006, 2), LIT, 0, null]);
    for (const q of [-1, 1]) l.push([wrap([[-0.10, 1.20], [0.42, 1.225], [0.86, 1.09]], t + q * 33 * DEG - 6 * DEG, t + q * 33 * DEG + 6 * DEG, 0.05, 0.02, 4), STEEL, 2, null]);
  }
  // its eyes: a row of slits down either cheek, sunk between them
  for (const s of [0, 1]) {
    const t = s * Math.PI;
    l.push([wrap([[-0.40, 0.92], [0.1, 1.00], [0.80, 0.96], [1.10, 0.84]], t - 38 * DEG, t + 38 * DEG, 0.08, 0.02, 10), DARK, 3, null]);
    for (let i = 0; i < 4; i++) {
      const z = 0.78 - i * 0.255, h = 0.34 - i * 0.055, r = 1.0 - Math.abs(z - 0.25) * 0.05;
      l.push([slab(0.10, h + 0.10, 0.155, 0.35, 0.2), STEEL, 1, at(Math.cos(t) * r, 0.04, z, 0, 0, (s ? -1 : 1) * 0.16)]);
      l.push([slab(0.125, h, 0.066, 0.4, 0.2), LIT, 0, at(Math.cos(t) * r * 1.005, 0.04, z, 0, 0, (s ? -1 : 1) * 0.16)]);
    }
  }
  // gills, laid flat along it
  for (const q of [35, 145, 215, 325]) for (let i = 0; i < 3; i++) l.push([wrap([[-0.52 - i * 0.22, 1.13 - i * 0.02], [-0.42 - i * 0.22, 1.20 - i * 0.02], [-0.33 - i * 0.22, 1.12]], (q - 9) * DEG, (q + 9) * DEG, 0.05, 0.015, 4), DARK, 8, null]);
  // what works the jaws
  for (let k = 0; k < 4; k++) for (const q of [-19, 19]) {
    const t = (45 + 90 * k + q) * DEG, r = 0.93;
    l.push([rod(0.055, 0.62), STEEL, 5, at(Math.cos(t) * r, Math.sin(t) * r, 0.86, HALF, 0, 0)], [rod(0.085, 0.34), DARK, 6, at(Math.cos(t) * r, Math.sin(t) * r, 0.62, HALF, 0, 0)]);
  }
  return l;
}
// one of its jaws, shut; it hangs from the middle of its root and lies along +z, its outside to +x
function jaw() {
  const l = [], w = 41 * DEG, P = [[0, 0.90], [0.16, 1.03], [0.75, 1.06], [1.30, 0.86], [1.80, 0.52], [2.20, 0.13]], off = at(-JAW.x, 0, 0), less = (d, k = 1) => P.map(([z, r]) => [z * k, Math.max(0.03, r - d)]);
  l.push([wrap(P, -w, w, 0.10, 0.030, 12), HIDE, 6, off]);
  l.push([wrap(less(0.12, 0.97), -w * 0.94, w * 0.94, 0.05, 0.015, 8, true), DARK, 9, off]);
  // (what stiffens it, across and along: seen when it opens)
  for (let i = 0; i < 6; i++) { const z = 0.30 + i * 0.27, r = Math.max(0.1, P.reduce((q, p, k) => (k && z >= P[k - 1][0] && z <= p[0] ? mix(P[k - 1][1], p[1], (z - P[k - 1][0]) / (p[0] - P[k - 1][0])) : q), 0.3) - 0.17); l.push([wrap([[z - 0.035, r], [z + 0.035, r]], -w * 0.8, w * 0.8, 0.06, 0.012, 8, true), STEEL, 3 + (i % 3), off]); }
  l.push([wrap([[0.10, 1.05], [0.72, 1.125], [1.22, 0.955], [1.52, 0.74]], -14 * DEG, 14 * DEG, 0.07, 0.025, 6), HIDE, 13, off]);
  l.push([wrap([[0.22, 1.112], [0.72, 1.150], [1.20, 0.985], [1.40, 0.845]], -1.7 * DEG, 1.7 * DEG, 0.03, 0.006, 2), LIT, 0, off]);
  for (const s of [-1, 1]) l.push([wrap([[0.12, 1.035], [0.74, 1.085], [1.28, 0.895], [1.70, 0.60]], s * 30 * DEG - 5 * DEG, s * 30 * DEG + 5 * DEG, 0.05, 0.02, 3), STEEL, 2, off]);
  l.push([rod(0.10, 0.92, 16), STEEL, 4, at(0.02, 0, 0.03)]);
  // what it cuts with, both edges of it, leaning back in; and a row of larger ones down the middle: worn blunt
  const tooth = new THREE.CylinderGeometry(0.40, 1, 1, 6, 1).translate(0, 0.5, 0), foot = slab(0.17, 0.20, 0.07, 0.25);
  const on = (z) => { let i = 1; while (i < P.length - 1 && z > P[i][0]) i++; return mix(P[i - 1][1], P[i][1], (z - P[i - 1][0]) / (P[i][0] - P[i - 1][0])); };
  for (const s of [-1, 0, 1]) for (let i = 0; i < 9; i++) {
    const z = 0.34 + i * (s ? 0.195 : 0.185), r = on(z) - 0.11, t = s * w * 0.86, big = (s ? 0.30 : 0.36) * (1 - i * 0.055) * (i % 2 ? 0.78 : 1);
    if (r < 0.12) continue;
    // (up is in, to the axis; and a little back)
    const y = new V3(-Math.cos(t), -Math.sin(t), -0.55).normalize(), n = new V3(0, 0, 1).addScaledVector(y, 0.55 / Math.hypot(1, 0.55)).normalize(), M = new THREE.Matrix4().makeBasis(new V3().crossVectors(y, n), y, n), p0 = new V3(Math.cos(t) * r - JAW.x, Math.sin(t) * r, z);
    l.push([tooth, STEEL, 9, M.clone().setPosition(p0).multiply(new THREE.Matrix4().makeScale(0.042, Math.min(big, r * 0.75), 0.085))]);
    if (i % 2 === 0) l.push([foot, DARK, 5, M.clone().setPosition(p0).multiply(at(0, 0.03, 0, HALF))]);
  }
  return l;
}
// down its throat: what turns there
function maw() {
  const l = [[new THREE.CircleGeometry(0.30, 32), LIT, 0, at(0, 0, 0.0)], [spun([[0.20, 0.02], [0.17, 0.22], [0.02, 0.30]], 24), STEEL, 3, null], [new THREE.TorusGeometry(0.50, 0.05, 8, 40), DARK, 6, null]];
  for (let i = 0; i < 11; i++) l.push([slab(0.36, 0.17, 0.035, 0.3), STEEL, 2, at(Math.cos((i / 11) * TAU) * 0.33, Math.sin((i / 11) * TAU) * 0.33, 0.08, 0.72, 0, (i / 11) * TAU)]);
  return l;
}
// a link of its body: engines (true), or none
function link(drive) {
  const l = [
    [spun([[0.40, -0.80], [0.66, -0.74], [0.70, -0.50], [0.64, -0.44], [0.64, 0.42], [0.70, 0.48], [0.66, 0.70], [0.40, 0.76]], 32), DARK, 4, null],
    [new THREE.TorusGeometry(0.665, 0.045, 8, 40), STEEL, 1, at(0, 0, -0.62)], [new THREE.TorusGeometry(0.69, 0.030, 8, 40), LIT, 0, at(0, 0, 0.60)],
  ];
  for (let k = 0; k < 8; k++) l.push([rod(0.040, 0.34, 8), STEEL, 5, at(Math.cos((k + 0.5) * TAU / 8) * 0.72, Math.sin((k + 0.5) * TAU / 8) * 0.72, 0.62, HALF)]);
  // (six plates round it, open to the back, over the next link's front)
  for (let k = 0; k < 6; k++) {
    const t = HALF + k * (TAU / 6), top = k === 0, low1 = k === 3, w = (top || low1 ? 28 : 26.5) * DEG;
    l.push([wrap([[-0.86, 1.13], [-0.60, 1.10], [0.10, 1.02], [0.46, 0.90], [0.58, 0.78]], t - w, t + w, 0.09, 0.028, 8), HIDE, [8, 4, 6, 3, 6, 4][k], null]);
    l.push([wrap(k % 2 ? [[-0.72, 1.150], [-0.18, 1.105], [0.18, 1.045]] : [[-0.52, 1.140], [0.02, 1.090], [0.28, 1.015]], t - w * 0.55, t + w * 0.55, 0.06, 0.022, 5), k % 2 ? STEEL : HIDE, k % 2 ? 2 : 5, null]);
    if (!top && !low1) l.push([wrap([[-0.40, 1.165], [-0.06, 1.125]], t - 2.2 * DEG, t + 2.2 * DEG, 0.04, 0.008, 2), LIT, 0, null]);
  }
  if (drive) for (let k = 0; k < 3; k++) {
    // three engines, set into the joints of it
    const t = -HALF + k * (TAU / 3), x = Math.cos(t) * 1.10, y = Math.sin(t) * 1.10;
    l.push([loft([[-0.95, 0.20, 0.19, 0.6], [-0.70, 0.27, 0.25, 0.5], [0.10, 0.24, 0.22, 0.5], [0.50, 0.10, 0.08, 0.5]]), STEEL, 1, at(x, y, 0, 0, 0, t)], [new THREE.TorusGeometry(0.155, 0.035, 8, 24), DARK, 8, at(x, y, -0.96)], [new THREE.CircleGeometry(0.15, 20), LIT, 0, at(x, y, -0.95, 0, Math.PI)]);
  } else {
    // (a ridge down its back, low, all the length of it; and a keel either side below)
    l.push([slab(0.30, 0.26, 1.18, 0.30), HIDE, 5, at(0, 1.13, -0.16, -0.10)], [slab(0.13, 0.16, 0.92, 0.3), STEEL, 3, at(0, 1.29, -0.18, -0.10)], [slab(0.045, 0.10, 0.62, 0.3), LIT, 0, at(0, 1.375, -0.20, -0.10)]);
    for (const s of [-1, 1]) { const t = -HALF + s * 1.05; l.push([slab(0.20, 0.22, 1.05, 0.30), STEEL, 2, at(Math.cos(t) * 1.13, Math.sin(t) * 1.13, -0.14, 0, 0, t - HALF)]); }
  }
  return l;
}
function tail() {
  const l = [[spun([[0.62, 0.70], [0.68, 0.40], [0.52, -0.6], [0.30, -1.7], [0.10, -2.3], [0.01, -2.35]], 28), DARK, 4, null]];
  for (let k = 0; k < 4; k++) { const t = k * HALF + HALF; l.push([wrap([[-1.5, 0.52], [-0.6, 0.78], [0.35, 0.94], [0.60, 0.80]], t - 38 * DEG, t + 38 * DEG, 0.08, 0.025, 8), HIDE, 4 + k, null]); }
  for (let k = 0; k < 3; k++) l.push([blade(2.3, 1.05, 0.09, 1.0, 0.2), k ? STEEL : HIDE, k ? 2 : 6, new THREE.Matrix4().makeRotationZ(HALF + (k * TAU) / 3).multiply(at(0.25, 0, -1.2, -HALF, 0, 0))]);
  l.push([new THREE.TorusGeometry(0.45, 0.03, 8, 32), LIT, 0, at(0, 0, -1.0)]);
  return l;
}

// ---------------------------------------------------------------------------
// The Basilisk
// ---------------------------------------------------------------------------
export const JAW2 = { x: 0.60, z: 0.98 }; // (where a jaw of it hangs: one above, one below)
const flat = (sx, sy) => at(0, 0, 0, 0, 0, 0, new V3(sx, sy, 1));
function crown() {
  const l = [
    [spun([[0.05, -1.35], [0.60, -1.30], [0.74, -0.8], [0.84, 0.1], [0.78, 0.90], [0.62, 0.98], [0.56, 0.80], [0.52, 0.45]], 40), DARK, 5, flat(1.2, 0.9)],
    [new THREE.TorusGeometry(0.72, 0.075, 10, 48), STEEL, 2, at(0, 0, 0.98, 0, 0, 0, new V3(1.2, 0.86, 1))],
    [new THREE.TorusGeometry(0.62, 0.022, 8, 48), LIT, 0, at(0, 0, 1.03, 0, 0, 0, new V3(1.2, 0.86, 1))],
  ];
  // what is over it, and under: broad plates, one laid on the other
  for (const s of [1, -1]) {
    const t = s * HALF, up = s > 0;
    l.push([wrap([[-1.55, 0.78], [-1.20, 1.00], [-0.35, 1.13], [0.45, 1.08], [0.98, 0.90]], t - 62 * DEG, t + 62 * DEG, 0.13, 0.035, 18), HIDE, up ? 8 : 4, flat(1.42, 0.84)]);
    l.push([wrap([[-1.05, 1.06], [-0.30, 1.21], [0.40, 1.16], [0.82, 1.02]], t - 34 * DEG, t + 34 * DEG, 0.08, 0.03, 12), HIDE, up ? 13 : 6, flat(1.42, 0.84)]);
    l.push([wrap([[-0.80, 1.165], [-0.25, 1.265], [0.40, 1.205]], t - 12 * DEG, t + 12 * DEG, 0.06, 0.02, 6), STEEL, 2, flat(1.42, 0.84)]);
    for (const q of [-1, 1]) l.push([wrap([[-0.90, 1.135], [-0.25, 1.235], [0.55, 1.15]], t + q * 23 * DEG - 1.3 * DEG, t + q * 23 * DEG + 1.3 * DEG, 0.03, 0.006, 2), LIT, 0, flat(1.42, 0.84)]);
  }
  for (const s of [0, 1]) l.push([wrap([[-1.20, 0.96], [-0.30, 1.05], [0.80, 0.94]], s * Math.PI - 30 * DEG, s * Math.PI + 30 * DEG, 0.10, 0.03, 8), STEEL, 3, flat(1.30, 0.84)]);
  // the hood: ribs, and a broad plate on each, every one of them over the next, leaning forward like
  // a dish; and in the middle of either half of it, an eye
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const f = (i - 2) * 25 * DEG, long = [1.42, 1.72, 1.84, 1.72, 1.42][i], M = at(0, 0, -0.62 - 0.05 * Math.abs(i - 2), 0, 0, 0).multiply(new THREE.Matrix4().makeRotationZ((s > 0 ? 0 : Math.PI) + s * f)).multiply(at(0.92, 0, 0, 0, -0.30, 0));
      const put = (g, m, d, x, y, z, rz = 0) => l.push([g, m, d, M.clone().multiply(at(x, y, z, 0, 0, rz))]);
      put(slab(long, 1.26, 0.13, 0.36, 0.16), HIDE, [6, 8, 4, 8, 6][i], long * 0.5, 0, i % 2 ? 0.07 : 0);
      put(slab(long * 0.74, 0.70, 0.09, 0.42, 0.16), HIDE, i % 2 ? 5 : 13, long * 0.46, 0, (i % 2 ? 0.07 : 0) - 0.10);
      put(rod(0.075, long * 0.96, 10), STEEL, 3, long * 0.46, 0, (i % 2 ? 0.07 : 0) + 0.09, HALF);
      put(slab(0.05, 0.62, 0.17, 0.3), LIT, 0, long - 0.10, 0, i % 2 ? 0.07 : 0);
    }
    const E = at(s * 1.78, 0, -0.24, 0, -s * 0.30, 0);
    for (const [g, m, d, z] of [
      [new THREE.CylinderGeometry(0.50, 0.58, 0.20, 40).rotateX(HALF), DARK, 6, 0], [new THREE.TorusGeometry(0.50, 0.075, 10, 48), STEEL, 1, 0.10], [new THREE.TorusGeometry(0.385, 0.036, 8, 48), LIT, 0, 0.115],
      [new THREE.CylinderGeometry(0.17, 0.23, 0.10, 32).rotateX(HALF), STEEL, 4, 0.12], [new THREE.CircleGeometry(0.135, 28), LIT, 0, 0.176],
    ]) l.push([g, m, d, E.clone().multiply(at(0, 0, z))]);
    for (let k = 0; k < 8; k++) l.push([slab(0.16, 0.055, 0.05, 0.3), STEEL, 2, E.clone().multiply(new THREE.Matrix4().makeRotationZ((k + 0.5) * TAU / 8)).multiply(at(0.295, 0, 0.105))]);
  }
  // what works the jaws
  for (const s of [-1, 1]) for (const q of [-1, 1]) l.push([rod(0.065, 0.62), STEEL, 5, at(q * 0.62, s * 0.62, 0.80, HALF)], [rod(0.10, 0.34), DARK, 6, at(q * 0.62, s * 0.62, 0.56, HALF)]);
  return l;
}
// a jaw of it, shut: as the Leviathan's lies, but it is half the mouth, and long, and flat
function shovel() {
  const l = [], w = 76 * DEG, P = [[0, 0.80], [0.20, 0.92], [0.85, 0.95], [1.60, 0.84], [2.20, 0.60], [2.55, 0.28]], less = (d, k = 1) => P.map(([z, r]) => [z * k, Math.max(0.03, r - d)]), off = at(-JAW2.x, 0, 0, 0, 0, 0, new V3(0.80, 1.36, 1));
  l.push([wrap(P, -w, w, 0.10, 0.030, 20), HIDE, 6, off]);
  l.push([wrap(less(0.12, 0.97), -w * 0.95, w * 0.95, 0.05, 0.015, 14, true), DARK, 9, off]);
  l.push([wrap([[0.10, 0.95], [0.80, 1.015], [1.52, 0.915], [1.95, 0.75]], -26 * DEG, 26 * DEG, 0.07, 0.025, 10), HIDE, 13, off]);
  for (const s of [-1, 1]) l.push([wrap([[0.16, 0.945], [0.82, 0.985], [1.55, 0.875], [2.05, 0.68]], s * 52 * DEG - 9 * DEG, s * 52 * DEG + 9 * DEG, 0.05, 0.02, 4), STEEL, 2, off], [wrap([[0.25, 1.00], [0.80, 1.035], [1.40, 0.955]], s * 11 * DEG - 1.4 * DEG, s * 11 * DEG + 1.4 * DEG, 0.03, 0.006, 2), LIT, 0, off]);
  const on = (z) => { let i = 1; while (i < P.length - 1 && z > P[i][0]) i++; return mix(P[i - 1][1], P[i][1], (z - P[i - 1][0]) / (P[i][0] - P[i - 1][0])); };
  for (let i = 0; i < 7; i++) { const z = 0.28 + i * 0.30, r = Math.max(0.1, on(z) - 0.17); l.push([wrap([[z - 0.035, r], [z + 0.035, r]], -w * 0.9, w * 0.9, 0.06, 0.012, 10), STEEL, 4, off]); }
  l.push([rod(0.11, 1.75, 16), STEEL, 4, at(0.02, 0, 0.03)]);
  // (plates to grind with, both edges of it, and none of them a fang)
  for (const s of [-1, 1]) for (let i = 0; i < 13; i++) {
    const z = 0.32 + i * 0.165, r = on(z) - 0.10, t = s * w * 0.93, h = 0.20 * (1 - i * 0.035) * (i % 2 ? 0.82 : 1);
    if (r > 0.10) l.push([slab(h, 0.085, 0.135, 0.3), STEEL, 9, off.clone().multiply(at(Math.cos(t) * r - h * 0.42, Math.sin(t) * r, z))]);
  }
  return l;
}
// a link of it: engines at its sides (true), or none
function plate(drive) {
  const l = [[loft([[-0.82, 0.60, 0.40, 0.6], [-0.62, 0.86, 0.54, 0.6], [0.46, 0.86, 0.54, 0.6], [0.76, 0.60, 0.40, 0.6]]), DARK, 4, null], [loft([[0.50, 0.94, 0.60, 0.6], [0.58, 0.96, 0.62, 0.6], [0.64, 0.92, 0.58, 0.6]]), LIT, 0, null], [loft([[-0.70, 0.95, 0.60, 0.6], [-0.60, 0.98, 0.63, 0.6], [-0.54, 0.94, 0.60, 0.6]]), STEEL, 1, null]];
  // (over it and under it, plates; open to the back, over the next link's front)
  for (const s of [1, -1]) {
    const t = s * HALF;
    l.push([wrap([[-0.98, 1.10], [-0.62, 1.09], [0.12, 1.00], [0.50, 0.86], [0.62, 0.74]], t - 56 * DEG, t + 56 * DEG, 0.10, 0.03, 14), HIDE, s > 0 ? 8 : 4, flat(1.32, 0.76)]);
    l.push([wrap([[-0.74, 1.155], [-0.10, 1.105], [0.30, 1.00]], t - 26 * DEG, t + 26 * DEG, 0.07, 0.024, 8), HIDE, s > 0 ? 13 : 5, flat(1.32, 0.76)]);
    for (const q of [-1, 1]) l.push([wrap([[-0.55, 1.165], [0.05, 1.105]], t + q * 15 * DEG - 1.5 * DEG, t + q * 15 * DEG + 1.5 * DEG, 0.04, 0.008, 2), LIT, 0, flat(1.32, 0.76)], [wrap([[-0.62, 1.12], [0.16, 1.035]], t + q * 42 * DEG - 5 * DEG, t + q * 42 * DEG + 5 * DEG, 0.05, 0.02, 3), STEEL, 2, flat(1.32, 0.76)]);
  }
  // its edge, either side: broad, laid back, and blunt
  for (const s of [-1, 1]) {
    const M = at(s * 0.98, 0, -0.10, 0, s * 0.34, 0), put = (g, m, d, x, y, z, rx = -HALF) => l.push([g, m, d, M.clone().multiply(at(s * x, y, z, rx))]);
    put(slab(1.24, 1.02, 0.15, 0.40, 0.16), HIDE, 6, 0.52, 0, 0);
    for (const v of [1, -1]) put(slab(0.86, 0.62, 0.08, 0.40, 0.16), v > 0 ? HIDE : STEEL, v > 0 ? 13 : 3, 0.46, v * 0.10, 0.02);
    put(slab(0.055, 0.66, 0.19, 0.3), LIT, 0, 1.06, 0, 0);
    if (!drive) continue;
    for (const v of [1, -1]) l.push([loft([[-1.02, 0.17, 0.15, 0.6], [-0.74, 0.24, 0.20, 0.5], [0.10, 0.22, 0.18, 0.5], [0.46, 0.09, 0.07, 0.5]]), STEEL, 1, at(s * 1.18, v * 0.30, 0)], [new THREE.TorusGeometry(0.135, 0.032, 8, 24), DARK, 8, at(s * 1.18, v * 0.30, -1.03)], [new THREE.CircleGeometry(0.13, 20), LIT, 0, at(s * 1.18, v * 0.30, -1.0, 0, Math.PI)]);
  }
  return l;
}

// ---------------------------------------------------------------------------
// The Dreadnought
// ---------------------------------------------------------------------------
export const HULLS = [-27, -20, -13, -6, 1, 8, 15, 21.5, 27].map((z, i) => ({ z, r: [5, 6.4, 7.2, 7.2, 7.0, 5.6, 5.6, 4.4, 3.0][i], y: [0, 0, 1.4, 1.2, 0.4, 0, 0, 0, 0][i] })); // (what of it one flies into)
// where its guns stand: [x, y, z, which way is up from there (rad, round z)]
export const GUNS = [[0, 5.55, 2.6, 0], [0, 4.7, 17.5, 0], [0, 5.5, -21.6, 0], [6.55, 0.9, -1.5, -HALF], [6.55, 0.9, -14.5, -HALF], [-6.55, 0.9, -1.5, HALF], [-6.55, 0.9, -14.5, HALF], [0, -5.0, -6, Math.PI]];
function warship(many) {
  const l = [], R = dice(11), both = (g, m, d, x, y, z, rx = 0, ry = 0, rz = 0) => { l.push([g, m, d, at(x, y, z, rx, ry, rz)], [g, m, d, at(-x, y, z, rx, -ry, -rz)]); };
  // its two halves; and what still holds them together
  l.push([loft([[-25, 4.6, 3.3, 0.5], [-23, 5.5, 4.0, 0.45], [-6, 5.9, 4.3, 0.45], [4, 5.5, 4.0, 0.45], [7.2, 5.0, 3.7, 0.45]]), STEEL, 2, null]);
  l.push([loft([[12.6, 4.5, 3.4, 0.45], [15, 4.4, 3.3, 0.45], [22, 3.1, 2.6, 0.5], [30, 1.35, 1.5, 0.5], [34.5, 0.30, 0.75, 0.5]]), STEEL, 1, null]);
  l.push([rod(1.25, 8, 14), DARK, 7, at(0, 0, 10, HALF)], [rod(0.5, 8, 10), STEEL, 6, at(1.9, 1.3, 10, HALF)], [rod(0.5, 8, 10), STEEL, 4, at(-2.1, -1.1, 10, HALF)], [rod(0.34, 8, 8), STEEL, 7, at(2.4, -1.5, 10, HALF, 0.05)]);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 8; k++) {
    if ((i === 1 && k > 3) || (i === 2 && (k > 4 || !k)) || (i === 3 && k === 6)) continue; // (gone)
    const t = (k / 8) * TAU + 0.39, z = 8.1 + i * 1.25;
    l.push([slab(0.42, 3.5, 0.34, 0.2), DARK, 5, at(Math.cos(t) * 4.2, Math.sin(t) * 3.2, z, 0, (R() - 0.5) * 0.35, t + (R() - 0.5) * 0.2)]);
  }
  // (torn, and still hot along the edge of that)
  for (const [z, w, h, s] of [[7.3, 5.0, 3.7, 1], [12.5, 4.5, 3.4, -1]]) for (let i = 0; i < 26; i++) {
    const t = (i / 26) * TAU, k = 1 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))), x = Math.cos(t) * w * Math.min(k, 1.18) * 0.95, y = Math.sin(t) * h * Math.min(k, 1.18) * 0.95, len = 0.5 + 1.5 * R();
    l.push([blade(len, 0.95, 0.12, (R() - 0.5) * 0.6, 0.3), STEEL, 2, at(x, y, z, 0, -HALF * s + (R() - 0.5) * 0.7, 0)]);
    if (i % 2) l.push([slab(0.55 + R() * 0.7, 0.11, 0.16, 0.3), EMBER, 0, at(x * 0.93, y * 0.93, z + s * 0.10, 0, 0, t + HALF)]);
  }
  // what is under its armour: ribs, stringers, what runs between them; seen once that is torn off,
  // and hot where it was torn. (which half of it that goes with: a fifth place in the list)
  const S = dice(29), under = (h, g, m, d, x, y, z, rx = 0, ry = 0, rz = 0) => { for (const q of [-1, 1]) l.push([g, m, d, at(q * x, y, z, rx, q * ry, q * rz), h]); };
  const wide = (z) => (z < -6 ? mix(5.5, 5.9, (z + 23) / 17) : z < 4 ? mix(5.9, 5.5, (z + 6) / 10) : mix(5.5, 5.0, (z - 4) / 3.2));
  for (let i = 0; i < 13; i++) under(0, slab(0.24, 6.3, 0.34, 0.2), i % 3 ? STEEL : DARK, 3 + (i % 3), wide(-22.6 + i * 2.35) + 0.04, 0, -22.6 + i * 2.35, 0, HALF);
  for (const y of [-2.3, -0.2, 2.1]) under(0, rod(0.15, 28, 8), STEEL, 5, 5.72, y, -8.6, HALF);
  for (let i = 0; i < 15; i++) { const z = -21.4 + (i % 12) * 2.35, y = (S() - 0.5) * 4.6; under(0, slab(1.5, 0.7 + 1.3 * S(), 0.3 + 0.3 * S(), 0.15), DARK, 4 + (i % 5), wide(z) + 0.05, y, z, 0, HALF); }
  for (const [z, y, a1, b1] of [[-20.3, 1.0, 1.5, 0.16], [-15.4, -0.9, 1.2, 0.22], [-1.6, 1.4, 1.9, 0.2], [0.9, -0.9, 1.1, 0.34], [5.2, 0.6, 1.3, 0.24], [5.4, -0.8, 0.9, 0.14]]) under(0, slab(a1, b1, 0.12, 0.35), EMBER, 0, wide(z) + 0.12, y, z, 0, HALF, (S() - 0.5) * 1.2);
  for (let i = 0; i < 6; i++) { const z = 14 + i * 1.9, w = 4.4 - (z - 15) * 0.186; under(1, slab(0.2, 4.6 - i * 0.35, 0.28, 0.2), STEEL, 3, w + 0.06, 0, z, 0, HALF); if (i < 5) under(1, slab(1.2, 0.6 + S(), 0.3, 0.15), DARK, 5, w - 0.08, (S() - 0.5) * 2.6, z + 0.95, 0, HALF + 0.17); if (i % 2) under(1, slab(1.0, 0.18, 0.1, 0.35), EMBER, 0, w + 0.02, (S() - 0.5) * 2, z - 0.5, 0, HALF + 0.17); }
  // (and where its engines are held on: what ran from the one to the other, either end of it torn)
  for (const [h, z, s] of [[2, -24.6, 1], [0, -25, -1]]) {
    for (let i = 0; i < 20; i++) { const t = (i / 20) * TAU, x = Math.cos(t) * 4.1, y = Math.sin(t) * 2.9; l.push([blade(0.7 + 1.3 * S(), 0.8, 0.12, (S() - 0.5) * 0.6, 0.3), STEEL, 2, at(x, y, z, 0, -HALF * s + (S() - 0.5) * 0.7, 0), h]); if (i % 2) l.push([slab(0.5 + 0.6 * S(), 0.11, 0.16, 0.3), EMBER, 0, at(x * 0.95, y * 0.95, z + s * 0.08, 0, 0, t + HALF), h]); }
    for (let i = 0; i < 11; i++) { const n = 0.5 + 1.8 * S(); l.push([rod(0.12 + 0.26 * S(), n, 10), i % 3 ? STEEL : DARK, 4 + (i % 4), at((S() - 0.5) * 6.4, (S() - 0.5) * 4, z + s * n * 0.45, HALF + (S() - 0.5) * 0.3, 0, (S() - 0.5) * 0.3), h]); }
    for (let i = 0; i < 6; i++) l.push([slab(1 + 1.6 * S(), 0.7 + S(), 0.3 + 0.5 * S(), 0.15), i % 2 ? DARK : STEEL, 5 + (i % 3), at((S() - 0.5) * 5.4, (S() - 0.5) * 3.4, z + s * 0.1), h]);
  }
  // (what it carried went in and out there: open, and lit, and nobody in it)
  const bay = (z, w) => {
    both(slab(4.7, 0.62, 0.95, 0.12, 0.12), BONE, 14, w - 0.10, 1.85, z, 0, HALF); both(slab(4.7, 0.75, 1.15, 0.12, 0.12), BONE, 9, w, -1.55, z, 0, HALF);
    for (const q of [-1, 1]) both(slab(0.62, 2.9, 0.95, 0.12, 0.12), STEEL, 3, w - 0.10, 0.15, z + q * 2.1, 0, HALF);
    both(slab(3.7, 2.7, 0.2, 0.02), DARK, 3, w - 1.35, 0.15, z, 0, HALF);
    for (let k = 0; k < 4; k++) { both(slab(0.10, 2.5, 0.75, 0.2), STEEL, 5, w - 0.95, 0.15, z - 1.35 + k * 0.9, 0, HALF); both(slab(0.62, 0.07, 0.10, 0.2), WHITE, 0, w - 0.75, 1.42, z - 1.35 + k * 0.9 + 0.45, 0, HALF); both(slab(0.40, 0.45 + 0.3 * R(), 0.5, 0.1), DARK, 6, w - 0.75, -0.95, z - 1.2 + k * 0.8, 0, HALF); }
    both(slab(3.6, 0.09, 0.10, 0.2), WHITE, 0, w + 0.05, -1.14, z, 0, HALF);
  };
  // armour, laid on: along its flanks, its deck, its bow
  for (let i = 0; i < 6; i++) {
    const z = -21 + i * 5.2, w = [5.75, 5.95, 6.05, 6.0, 5.75, 5.45][i];
    if (i === 2) { bay(z, w); continue; }
    both(slab(4.9, 3.5, 0.55, 0.09, 0.12), BONE, [14, 9, 14, 6, 14, 11][i], w, 0.25, z, 0, HALF);
    both(slab(3.1, 1.15, 0.26, 0.12, 0.15), i % 2 ? BONE : STEEL, i % 2 ? 4 : 3, w + 0.33, -0.95, z - 0.5, 0, HALF);
    for (let k = 0; k < 9; k++) both(slab(0.20, 0.13, 0.08, 0.25), WHITE, 0, w + 0.30, 1.35, z - 1.9 + k * 0.42, 0, HALF);
    both(slab(4.6, 1.9, 0.5, 0.2, 0.2), i % 2 ? STEEL : BONE, i % 2 ? 1 : 14, w - 0.75, 3.05, z, -0.0, HALF, 0.82);
    both(slab(4.6, 1.9, 0.5, 0.2, 0.2), STEEL, i % 2 ? 0 : 2, w - 0.75, -3.0, z, 0, HALF, -0.82);
    both(slab(1.1, 0.24, 0.16, 0.3), i % 3 === 1 ? LIT : WHITE, 0, w + 0.32, 0.9, z + 0.9, 0, HALF);
    both(slab(2.2, 0.10, 0.16, 0.3), WHITE, 0, w + 0.32, -0.55, z - 0.7, 0, HALF);
  }
  for (const [z, w, y] of [[15, 4.4, 0.1], [19.4, 3.75, 0.1], [23.8, 2.85, 0.05]]) { both(slab(4.0, 2.7 - (z - 15) * 0.10, 0.5, 0.2, 0.2), BONE, 14, w, y, z, 0, HALF + 0.17); both(slab(0.8, 0.2, 0.14, 0.3), LIT, 0, w + 0.26, y + 0.6, z, 0, HALF + 0.17); }
  l.push([loft([[-24, 2.9, 0.8, 0.5, 4.3], [-20, 3.5, 1.0, 0.5, 4.5], [0, 3.3, 0.95, 0.5, 4.6], [6.4, 2.6, 0.6, 0.5, 4.1]]), BONE, 14, null], [loft([[13.2, 2.4, 0.6, 0.5, 3.6], [19, 2.2, 0.65, 0.5, 3.3], [27, 1.0, 0.4, 0.5, 2.3]]), BONE, 14, null]);
  // the tower it was run from: dark, all but a line of it
  l.push([loft([[-15.5, 1.9, 1.5, 0.35, 6.6], [-14.6, 2.3, 1.9, 0.35, 6.9], [-8.4, 2.1, 1.8, 0.35, 6.8], [-6.6, 1.3, 1.2, 0.35, 6.2]]), STEEL, 2, null], [loft([[-14.4, 1.5, 1.3, 0.35, 9.4], [-13.6, 1.8, 1.5, 0.35, 9.5], [-9.6, 1.5, 1.3, 0.35, 9.4], [-8.8, 1.0, 0.9, 0.35, 9.1]]), BONE, 14, null]);
  l.push([slab(5.4, 0.95, 2.5, 0.3, 0.2), STEEL, 3, at(0, 11.4, -11.6)], [slab(4.9, 0.16, 2.62, 0.2), WHITE, 0, at(0, 11.5, -11.6)], [slab(2.6, 0.7, 1.6, 0.3, 0.2), BONE, 14, at(0, 12.2, -11.8)]);
  l.push([rod(0.13, 4.6, 8), STEEL, 6, at(0.5, 14.6, -12.4)], [rod(0.08, 3.2, 8), STEEL, 6, at(-0.7, 13.9, -12.0)], [slab(2.0, 0.10, 0.4, 0.2), STEEL, 6, at(0.5, 15.2, -12.4)], [new THREE.SphereGeometry(0.13, 8, 6), LIT, 0, at(0.5, 17.0, -12.4)]);
  for (let i = 0; i < 4; i++) both(slab(2.0 - i * 0.2, 0.12, 0.1, 0.3), WHITE, 0, 2.12 - i * 0.02, 6.3 + i * 0.42, -11.6 + i * 0.3, 0, HALF);
  // under it: a keel, and its bays
  l.push([loft([[-20, 0.6, 0.9, 0.4, -4.6], [-16, 1.1, 1.6, 0.4, -5.2], [-1, 1.0, 1.4, 0.4, -5.0], [4, 0.4, 0.5, 0.4, -4.2]]), STEEL, 1, null]);
  // what drives it: five of them, and two are out
  l.push([loft([[-29.5, 4.7, 3.2, 0.4], [-28.6, 5.1, 3.6, 0.4], [-25.4, 5.0, 3.6, 0.4], [-24.6, 4.5, 3.2, 0.4]]), DARK, 7, null]);
  for (const [x, y, lit] of [[0, 0, 1], [3.0, 1.35, 1], [-3.0, 1.35, 1], [3.0, -1.45, 0], [-3.0, -1.45, 1]]) l.push([spun([[1.05, -29.2], [1.42, -30.6], [1.50, -31.6], [1.34, -31.65], [1.10, -30.2], [0.05, -29.9]], 28), STEEL, 4, at(x, y, 0)], [new THREE.CircleGeometry(1.0, 24), lit ? WHITE : DARK, 0, at(x, y, -30.25, 0, Math.PI)]);
  // and everything that was ever bolted on to it
  for (let i = 0; i < many; i++) {
    const z = R() < 0.72 ? -23 + R() * 29 : 13 + R() * 15, bow = z > 12, w = bow ? 4.4 - (z - 13) * 0.19 : 5.6, h = bow ? 3.5 - (z - 13) * 0.10 : 4.05, up = R(), s = R() < 0.5 ? -1 : 1, big = R() < 0.16, a = (big ? 0.7 : 0.18) + R() * (big ? 1.1 : 0.5), b = (big ? 0.6 : 0.16) + R() * (big ? 1.2 : 0.6), c = (big ? 0.35 : 0.12) + R() * (big ? 0.5 : 0.28), m = R() < 0.4 ? DARK : R() < 0.7 ? STEEL : BONE, d = m ? Math.floor(R() * 8) : 14, set = (v) => Math.round(v / 0.45) * 0.45;
    if (up < 0.45) l.push([slab(a, c, b, 0.12), m, d, at(set(s * R() * w * (bow ? 0.38 : 0.55)), (bow ? 4.05 - (z - 13) * 0.10 : 5.5) + c * 0.3, set(z))]);
    else if (up < 0.8) l.push([slab(b, a * 0.8, c, 0.12), m, d, at(s * (w + 0.22), set((R() - 0.4) * h * 0.9), set(z), 0, HALF)]);
    else l.push([slab(a, c, b, 0.18), m, d, at(s * R() * w * 0.62, -h - 0.05, z)]);
  }
  for (let i = 0; i < 9; i++) both(rod(0.10, 3 + R() * 5, 6), STEEL, 5, 1.0 + R() * 1.9, 5.5, -20 + i * 2.7, HALF);
  return l;
}
// one of its guns: it stands on y, and points along +z
function gun() {
  const l = [[rod(1.55, 0.7, 28), DARK, 6, at(0, 0.2, 0)], [new THREE.TorusGeometry(1.45, 0.10, 8, 36), STEEL, 4, at(0, 0.56, 0, HALF)], [loft([[-1.7, 0.9, 0.55, 0.4, 1.1], [-1.2, 1.25, 0.75, 0.4, 1.15], [0.7, 1.2, 0.70, 0.4, 1.15], [1.5, 0.75, 0.45, 0.4, 1.05]]), BONE, 14, null], [slab(1.3, 0.14, 0.10, 0.3), LIT, 0, at(0, 1.45, 1.22, -0.5)]];
  for (const s of [-1, 1]) l.push([rod(0.17, 4.2, 14), STEEL, 3, at(s * 0.48, 1.1, 3.0, HALF)], [rod(0.27, 1.3, 14), DARK, 7, at(s * 0.48, 1.1, 1.6, HALF)], [rod(0.24, 0.6, 14), STEEL, 1, at(s * 0.48, 1.1, 4.9, HALF)]);
  return l;
}
export const MUZZLE = [0.48, 1.1, 5.3];

// Which piece of it any of that goes with, when it goes: its two halves, and what is torn off them.
export const PIECES = ['aft', 'bow', 'engine', 'tower', 'spine', 'deck', 'keel', 'l0', 'l1', 'l2', 'r0', 'r1', 'r2', 'bowL', 'bowR'];
function piece([g, , , M, h], i) {
  if (h !== undefined || i < 2) return h ?? i;
  g.computeBoundingBox();
  const c = g.boundingBox.getCenter(new V3());
  if (M) c.applyMatrix4(M);
  const { x, y, z } = c, side = x < 0 ? 'l' : 'r';
  let n = 'deck';
  if (z < -24.4) n = 'engine';
  else if (z > 7.9 && z < 12.2) n = 'spine';
  else if (z >= 12.2) n = Math.abs(x) > 1.9 && z > 13 ? (x < 0 ? 'bowL' : 'bowR') : 'bow';
  else if (z > 6.9) n = 'aft';
  else if (y > 6.1 && z > -17 && z < -5) n = 'tower';
  else if (y < -4) n = 'keel';
  else if (Math.abs(x) > 4.2) n = side + (z < -13.5 ? 0 : z < -3 ? 1 : 2);
  return PIECES.indexOf(n);
}
// what is left of what goes between them
function shard() {
  return [[slab(1.25, 0.82, 0.13, 0.34), BONE, 14, at(0.1, 0, 0.05)], [blade(1.15, 0.9, 0.10, 0.45, 0.35), STEEL, 2, at(-0.75, -0.1, -0.05, 0.12, 0.10, 0.5)], [slab(0.75, 0.5, 0.20, 0.2), DARK, 5, at(0.15, 0.12, -0.12, 0, 0, 0.3)], [rod(0.05, 1.5, 6), STEEL, 6, at(0.2, -0.2, -0.16, 0, 0, 1.2)], [slab(0.34, 0.07, 0.07, 0.3), EMBER, 0, at(-0.5, 0.32, 0.06, 0, 0, 0.5)]];
}

// All of it, a little at a time. rest: a promise of the next quiet moment.
export async function makeGiants(low, rest) {
  const G = {}, none = new V3();
  const make = async (name, list, cell, look, parts) => {
    await rest();
    let l = list();
    await rest();
    // (one after another, each piece of it in one run: so it is one thing to draw while it is whole)
    if (parts) { const own = l.map((o, i) => [piece(o, i), o]).sort((p, q) => p[0] - q[0]); l = own.map((o) => o[1]); parts.of = own.map((o) => o[0]); parts.from = []; }
    G[name] = thin(l, cell, parts && parts.from);
    await rest();
    let t = performance.now();
    for (const _ of shade([[G[name], none]], look)) if (performance.now() - t > 6) { await rest(); t = performance.now(); }
  };
  await make('skull', skull, low ? 0.030 : 0.013, 0.045);
  await make('jaw', jaw, low ? 0.026 : 0.012, 0.045);
  await make('maw', maw, 0.012, 0.03);
  await make('link', () => link(false), low ? 0.05 : 0.022, 0.045);
  await make('drive', () => link(true), low ? 0.05 : 0.022, 0.045);
  await make('tail', tail, low ? 0.05 : 0.022, 0.06);
  await make('crown', crown, low ? 0.030 : 0.013, 0.045);
  await make('shovel', shovel, low ? 0.026 : 0.012, 0.045);
  await make('plate', () => plate(false), low ? 0.05 : 0.022, 0.045);
  await make('wing', () => plate(true), low ? 0.05 : 0.022, 0.045);
  await make('shard', shard, low ? 0.05 : 0.02, 0.05);
  const P = {};
  await make('ship', () => warship(low ? 240 : 760), low ? 0.10 : 0.032, 0.17, P);
  // (its pieces: the same corners, a run of them each)
  G.pieces = PIECES.map((name, i) => {
    const from = P.from[P.of.indexOf(i)], to = P.from[P.of.lastIndexOf(i) + 1] ?? G.ship.index.count, g = new THREE.BufferGeometry(), c = new V3(), v = new V3(), p = G.ship.attributes.position;
    for (const k in G.ship.attributes) g.setAttribute(k, G.ship.attributes[k]);
    g.setIndex(G.ship.index);
    g.setDrawRange(from, to - from);
    const lo = new V3(1e9, 1e9, 1e9), hi = new V3(-1e9, -1e9, -1e9);
    for (let k = from; k < to; k += 3) { v.fromBufferAttribute(p, G.ship.index.getX(k)); lo.min(v); hi.max(v); }
    c.addVectors(lo, hi).multiplyScalar(0.5);
    return { name, g, c, r: hi.distanceTo(lo) / 2, n: (to - from) / 3 };
  });
  await make('gun', gun, low ? 0.05 : 0.025, 0.06);
  return G;
}
