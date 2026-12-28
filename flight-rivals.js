// Those it meets at the end of the map: agents nobody governs. They are of the guide's own make
// (avatar-scene.js, rival: its very helmet, trunk, limbs and boots), gone dark, and grown what
// nobody asked for: turbines, blades, claws, shields (flight-ranks.js). Here is what they are like
// and how they are put together; what they do is flight-arena.js.
//
// One unit here is the height of one. It looks along +z, its left is +x.
import * as THREE from 'three';
import { LOOK, grow, occlude } from './flight-ranks.js';

const V3 = THREE.Vector3;
const M4 = THREE.Matrix4;
const TAU = Math.PI * 2;

// the four of them. tall: units; r: what of it can be hit; hp: how much it takes; pace: how fast
// it is by itself; pull: how hard it can turn that; far: from where it shoots; tell: how long it
// is seen to take aim (s); burst, every: so many shots, that far apart; rest: till it does so
// again; shot: how long it takes to arrive, how hard; dive: how long that takes
export const KINDS = {
  scout: { name: 'Batedor', tall: 16, r: 7.8, hp: 98, pace: 170, pull: 400, far: 430, tell: 0.70, burst: 3, every: 0.12, rest: 2.1, shot: [0.86, 8], cells: 0.4 },
  hunter: { name: 'Caçador', tall: 20, r: 9.6, hp: 176, pace: 215, pull: 490, far: 460, tell: 0.62, burst: 4, every: 0.10, rest: 2.4, shot: [0.78, 8], dive: 0.92, cells: 0.8 },
  guard: { name: 'Blindado', tall: 25, r: 12, hp: 245, pace: 120, pull: 260, far: 480, tell: 0.85, burst: 1, every: 0.3, rest: 2.8, shot: [1.08, 16], cells: 1.5 },
  boss: { name: 'Agente Zero', tall: 64, r: 33, hp: 3050, pace: 150, pull: 400, far: 760, tell: 0.8, burst: 0, every: 0, rest: 1.1, shot: [0.96, 9], cells: 0 },
  // (what feeds that one while its shield is up: it stands where it is, and turns)
  relay: { name: 'Retransmissor', tall: 32, r: 17, hp: 90, pace: 0, pull: 0, far: 0, tell: 1, burst: 0, every: 0, rest: 9, shot: [0, 0], cells: 1 },
};

// ---------- their own pieces ----------
// a blade: from its root along +x, len long, wide at the root, bent back by sweep
export function blade(len, wide, thick, sweep = 0, tip = 0.12) {
  const s = new THREE.Shape();
  s.moveTo(0, -wide * 0.5);
  s.quadraticCurveTo(len * 0.45, -wide * 0.52 - sweep * 0.12, len, -sweep - wide * tip * 0.5);
  s.lineTo(len * 0.985, -sweep + wide * tip * 0.5);
  s.quadraticCurveTo(len * 0.5, wide * 0.46 - sweep * 0.30, len * 0.12, wide * 0.5);
  s.lineTo(0, wide * 0.38);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: thick * 0.4, bevelEnabled: true, bevelThickness: thick * 0.5, bevelSize: Math.min(thick * 0.9, wide * 0.16), bevelSegments: 2, curveSegments: 8 });
  return g.translate(0, 0, -thick * 0.2);
}
// a plate with its corners cut: w by h, d deep
export function slab(w, h, d, cut = 0.2, soft = 0.12) {
  const c = Math.min(w, h) * cut, x = w / 2, y = h / 2, s = new THREE.Shape(), b = Math.min(w, h, d) * soft;
  s.moveTo(-x + c, -y); s.lineTo(x - c, -y); s.lineTo(x, -y + c); s.lineTo(x, y - c); s.lineTo(x - c, y); s.lineTo(-x + c, y); s.lineTo(-x, y - c); s.lineTo(-x, -y + c); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-4, d - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2 });
  return g.translate(0, 0, -d / 2 + b);
}
const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZYX')), typeof s === 'number' ? new V3(s, s, s) : s);
const both = (list, g, mat, dice, m) => { // (and the other side's)
  list.push([g, mat, dice, m]);
  const f = g.clone().applyMatrix4(m).applyMatrix4(new M4().makeScale(-1, 1, 1)), p = f.attributes.position, n = f.attributes.normal;
  // (turned inside out by that: the corners the other way round again)
  const q = f.index ? f.toNonIndexed() : f, P = q.attributes.position, N = q.attributes.normal, t = new V3(), u = new V3();
  for (let i = 0; i < P.count; i += 3) for (const A of [P, N]) { t.fromBufferAttribute(A, i + 1); u.fromBufferAttribute(A, i + 2); A.setXYZ(i + 1, u.x, u.y, u.z); A.setXYZ(i + 2, t.x, t.y, t.z); }
  void p; void n;
  list.push([q, mat, dice, null]);
};

const LIGHT = 15, DARK = 1;
const PARTS = ['head', 'torso', 'legL', 'legR', 'armL', 'armR'];

// ---------- fewer corners ----------
// All of a list's shapes in one, with the corners that fall into the same small cell of it made
// one: as many as can be told apart from where it is seen (up to 4096 cells from its middle; past
// that two far corners would pass for one).  list: [shape, material, dice, where]
export function thin(list, cell, marks) { // (marks: where in it each of them begins)
  const ids = new Map(), P = [], N = [], X = [], C = [], idx = [], p = new V3(), n = new V3(), m3 = new THREE.Matrix3(), tri = [0, 0, 0];
  for (const [g, mat, dice, M] of list) {
    if (marks) marks.push(idx.length);
    const pos = g.attributes.position, nor = g.attributes.normal, ix = g.index, count = ix ? ix.count : pos.count, key = (dice * 16 + mat) & 255;
    const own = new Int32Array(pos.count).fill(-1);
    if (M) m3.getNormalMatrix(M);
    for (let k = 0; k < count; k++) {
      const i = ix ? ix.getX(k) : k;
      if (own[i] < 0) {
        p.fromBufferAttribute(pos, i);
        n.fromBufferAttribute(nor, i);
        if (M) { p.applyMatrix4(M); n.applyMatrix3(m3).normalize(); }
        const q = (x) => Math.round(x / cell) + 4096, d = (x) => (x > 0.38 ? 2 : x < -0.38 ? 0 : 1);
        const id = ((q(p.x) * 8192 + q(p.y)) * 8192 + q(p.z)) * 27 * 256 + (d(n.x) * 9 + d(n.y) * 3 + d(n.z)) * 256 + key;
        let j = ids.get(id);
        if (j === undefined) { j = C.length; ids.set(id, j); P.push(0, 0, 0); N.push(0, 0, 0); X.push(key); C.push(0); }
        P[j * 3] += p.x; P[j * 3 + 1] += p.y; P[j * 3 + 2] += p.z;
        N[j * 3] += n.x; N[j * 3 + 1] += n.y; N[j * 3 + 2] += n.z;
        C[j]++;
        own[i] = j;
      }
      tri[k % 3] = own[i];
      if (k % 3 === 2 && tri[0] !== tri[1] && tri[1] !== tri[2] && tri[0] !== tri[2]) idx.push(tri[0], tri[1], tri[2]);
    }
  }
  const c = C.length, A = new Float32Array(c * 3), B = new Float32Array(c * 2), D = new Uint8Array(c * 2);
  for (let j = 0; j < c; j++) {
    for (let k = 0; k < 3; k++) A[j * 3 + k] = P[j * 3 + k] / C[j];
    n.set(N[j * 3], N[j * 3 + 1], N[j * 3 + 2]).normalize();
    const l = Math.abs(n.x) + Math.abs(n.y) + Math.abs(n.z) || 1;
    let x = n.x / l, y = n.y / l;
    if (n.z < 0) [x, y] = [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)];
    B[j * 2] = x;
    B[j * 2 + 1] = y;
    const mat = X[j] & 15;
    D[j * 2] = mat === DARK ? 150 : 232;
    D[j * 2 + 1] = X[j];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(A, 3));
  g.setAttribute('aN', new THREE.BufferAttribute(B, 2));
  g.setAttribute('aX', new THREE.BufferAttribute(D, 2, false));
  g.setIndex(c < 65536 ? new THREE.BufferAttribute(new Uint16Array(idx), 1) : new THREE.BufferAttribute(new Uint32Array(idx), 1));
  g.computeBoundingSphere();
  return g;
}

// ---------- made, a little at a time ----------
// him: what the guide says it is made of; rest: a promise of the next quiet moment.
// → { kind: { near: { head, torso, legL, legR, armL, armR }, far: the same, sh: where its shoulder is, neck, hip } }
export async function makeRivals(him, low, rest) {
  const box = new THREE.Box3(), mid = new V3(), sorted = { head: [], torso: [], legL: [], legR: [] };
  for (const [g, look] of him.body) {
    box.setFromBufferAttribute(g.attributes.position).getCenter(mid);
    (mid.y > 0.035 && mid.z > -0.13 ? sorted.head : mid.y < -0.285 ? (mid.x > 0 ? sorted.legL : sorted.legR) : sorted.torso).push([g, look]);
  }
  const sh = him.shoulder, all = {}, neck = new V3(0, 0.02, 0), hip = new V3(0.07, -0.27, 0);
  const cells = low ? [0.0105, 0.021] : [0.0054, 0.0125];
  let glass = null;
  {
    const P = [], N = [], frame = [-0.212, 0.191, 0.079, 0.289], cx = (frame[0] + frame[1]) / 2, cy = (frame[2] + frame[3]) / 2, hx = (frame[1] - frame[0]) / 2, hy = (frame[3] - frame[2]) / 2;
    for (const [g, name] of him.body) {
      if (name !== 'Suit' || !g.boundingBox) { if (name !== 'Suit') continue; g.computeBoundingBox(); }
      const b = g.boundingBox;
      if (b.min.y > 0.05 || b.max.y < 0.3) continue;
      const p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i += 3) {
        const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
        // (a rounded frame; and not what it has at its back. What hangs over the frame is drawn in to that)
        const out = (k) => Math.pow(Math.pow(Math.abs((p.getX(k) - cx) / hx), 5) + Math.pow(Math.abs((p.getY(k) - cy) / hy), 5), 0.2), q = [out(i), out(i + 1), out(i + 2)];
        if (z < 0.09 || Math.min(...q) > 1) continue;
        for (let k = i; k < i + 3; k++) { const w = 1 / Math.max(1, q[k - i]); P.push(cx + (p.getX(k) - cx) * w + n.getX(k) * 0.0035, cy + (p.getY(k) - cy) * w + n.getY(k) * 0.0035, p.getZ(k) + n.getZ(k) * 0.0035); N.push(n.getX(k), n.getY(k), n.getZ(k)); }
      }
    }
    if (P.length) { glass = new THREE.BufferGeometry(); glass.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); glass.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); }
  }
  // (its helmet: the largest of all it is made of)
  const cap = sorted.head.filter(([, n]) => n === 'Suit').sort(([p], [q]) => q.attributes.position.count - p.attributes.position.count)[0][0];
  for (const kind of ['scout', 'hunter', 'guard']) {
    const L = { head: [], torso: [], legL: [], legR: [] }, look = LOOK[kind];
    for (const k of ['head', 'torso', 'legL', 'legR']) for (const [g, name] of sorted[k]) { const [mat, dice] = look[name] || look.Suit; L[k].push([g, mat, dice, null]); }
    // (a face as black as glass, inside the frame of its visor: that much of the helmet, a little proud of it)
    if (glass) L.head.push([glass, 11, 3, null]);
    // (its eyes, narrowed: the hunter's; the others see in ways of their own)
    if (kind === 'hunter') him.eyes.forEach((g) => {
      g.computeBoundingBox();
      const c = g.boundingBox.getCenter(new V3()), side = Math.sign(c.x + 0.0105), o = new THREE.Shape(), wide = 1;
      [[-0.034, -0.012], [0.024, -0.026], [0.043, 0.031], [-0.037, 0.001]].forEach(([x, y], i) => o[i ? 'lineTo' : 'moveTo'](x * side * wide, y * wide));
      o.closePath();
      L.head.push([new THREE.ExtrudeGeometry(o, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0045, bevelSegments: 2, curveSegments: 4 }), LIGHT, 0, new M4().makeTranslation(-0.0105 + side * 0.079, c.y - 0.002, 0.2335).multiply(at(0, 0, 0, -0.05, side * 0.10, 0))]);
    });
    // (an arm, hanging: the sleeve, the elbow, the gauntlet and its fist)
    const turned = (pts, seg = 22) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), S = look.Suit, G = look.Gold, U = look.Under;
    const sleeve = [
      [new THREE.SphereGeometry(1, 26, 12, 0, TAU, 0, 1.45), S[0], S[1], at(0, 0, 0, 0, 0, 0, new V3(0.070, 0.056, 0.074))],
      [turned([[0.001, -0.078], [0.031, -0.075], [0.032, 0.01], [0.001, 0.012]]), G[0], G[1], null],
      [new THREE.SphereGeometry(0.034, 16, 10), U[0], U[1], at(0, -0.082, 0)],
      [turned([[0.040, -0.200], [0.055, -0.198], [0.061, -0.191], [0.061, -0.168], [0.054, -0.160], [0.048, -0.12], [0.039, -0.088], [0.030, -0.08]]), S[0], S[1], null],
      [turned([[0.054, -0.161], [0.0595, -0.157], [0.0585, -0.145], [0.052, -0.142]]), G[0], G[1], null],
      [turned([[0.0605, -0.185], [0.0635, -0.183], [0.0635, -0.176], [0.0605, -0.174]]), LIGHT, 0, null],
      [new THREE.SphereGeometry(0.042, 16, 12), S[0], S[1], at(0, -0.218, 0)]];
    const own = grow(kind, L, cap, sh);
    await rest();
    for (const k of ['armL', 'armR']) L[k] = [...sleeve, ...own[k]];
    const O = (all[kind] = { near: {}, far: {}, sh: new V3(...sh), neck, hip });
    for (const k of PARTS) {
      const off = k === 'head' ? neck : k === 'legL' ? hip : k === 'legR' ? new V3(-hip.x, hip.y, hip.z) : null;
      const set = off ? L[k].map(([g, m, d, M]) => [g, m, d, M ? new M4().makeTranslation(-off.x, -off.y, -off.z).multiply(M) : new M4().makeTranslation(-off.x, -off.y, -off.z)]) : L[k];
      O.near[k] = thin(set, cells[0]);
      O.far[k] = thin(set, cells[1]);
      await rest();
    }
    // (what is in the shade of what: its trunk, its head and its legs as they hang; an arm by itself)
    const none = new V3(), hipR = new V3(-hip.x, hip.y, hip.z);
    for (const D of [O.near, O.far]) {
      occlude([[D.torso, none], [D.head, neck], [D.legL, hip], [D.legR, hipR]]);
      await rest();
      for (const k of ['armL', 'armR']) occlude([[D[k], none]]);
      await rest();
    }
  }
  // (and what the one they answer to has kept of him: flight-zero.js)
  all.raw = { sorted, eyes: him.eyes, glass };
  return all;
}
export { at as place3, both, PARTS };
