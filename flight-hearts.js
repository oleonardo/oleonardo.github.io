// What is in the middle of each of the three climates (flight-weather.js), as shapes: hung out
// there it is drawn as lines of light, and once the guide has it in its hands it is solid, and
// so is what turns in the hollow of its card (flight-objects.js).
//
//   neural  a net: twelve who know, and what they pass on to one another
//   wings   two wings, five feathers each
//   gen     one block, that was cut into eight which hold by themselves
import * as THREE from 'three';
import { pieces } from './flight-nova.js';

const V3 = THREE.Vector3;
const dots = (() => {
  const P1 = new THREE.IcosahedronGeometry(1, 0).attributes.position, out = [];
  for (let i = 0; i < P1.count; i++) { const v = new V3().fromBufferAttribute(P1, i); if (!out.some((q) => q.distanceTo(v) < 0.1)) out.push(v); }
  return out;
})();
const feather = (s, f, k) => {
  const ang = 0.95 - 0.44 * f, len = 1.25 - 0.13 * f - (f === 0 ? 0.12 : 0);
  return new V3(s * (0.10 + len * k * Math.cos(ang) + 0.10 * Math.sin(k * 3)), len * k * Math.sin(ang) + 0.12 - 0.20 * k * k, -0.22 * k * k);
};
const BLOCK = { at: 0.44, r: 0.33 }, corners = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => new V3(x, y, z))));

// Its lines: [from, to, how wide, dice], 96 at most.
export const LINES = 96;
export function heartLines(key) {
  const L = [];
  if (key === 'neural') {
    dots.forEach((p, i) => { L.push([p, p, 0.075, i / 12]); dots.forEach((q, j) => { if (j > i && p.distanceTo(q) < 1.2) L.push([p, q, 0.016, (i + j) / 24]); }); });
    dots.forEach((p, i) => L.push([p, new V3(), 0.011, 0.5 + i / 24]));
    L.push([new V3(), new V3(), 0.13, 0.4]);
  } else if (key === 'wings') {
    for (const s of [-1, 1]) for (let f = 0; f < 5; f++) for (let i = 0; i < 6; i++) L.push([feather(s, f, i / 6), feather(s, f, (i + 1) / 6), 0.032 * (1.2 - i / 6), 0.1 * f + i / 9]);
  } else {
    corners.forEach((c, n) => {
      const at = (q) => c.clone().multiplyScalar(BLOCK.at).addScaledVector(q, BLOCK.r);
      corners.forEach((p, i) => corners.forEach((q, j) => { if (j > i && p.distanceTo(q) < 2.1) L.push([at(p), at(q), 0.017, n / 8 + i / 40]); }));
    });
  }
  return L;
}

// And solid, in the ship's materials (flight-kit.js: 2 bare metal, 3 gold, 5 teal light, 12 enamel).
export function heartGeometry(key, low) {
  const { add, whole } = pieces(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), one = new V3(1, 1, 1), d = new V3();
  const seg = low ? 5 : 8;
  if (key === 'neural') {
    const bar = (a, b, r, mat, dice) => { const l = d.subVectors(b, a).length(); q.setFromUnitVectors(up, d.divideScalar(l)); add(new THREE.CylinderGeometry(r, r, l, seg, 1, true), mat, dice, m.compose(a.clone().add(b).multiplyScalar(0.5), q, one)); };
    dots.forEach((p, i) => {
      add(new THREE.IcosahedronGeometry(0.125, low ? 1 : 2), 3, i, m.makeTranslation(p.x, p.y, p.z));
      dots.forEach((o, j) => { if (j > i && p.distanceTo(o) < 1.2) bar(p, o, 0.026, 5, i); });
      bar(p, new V3(), 0.018, 2, i);
    });
    add(new THREE.IcosahedronGeometry(0.27, low ? 1 : 3), 5, 7);
    add(new THREE.TorusGeometry(0.35, 0.035, 8, low ? 20 : 36), 3, 8);
  } else if (key === 'wings') {
    for (const s of [-1, 1]) for (let f = 0; f < 5; f++) {
      // (each a blade: thick at its root and along its middle, its end cut off at a slant)
      const N = 7, W = 0.135 - 0.008 * f, P = [], I = [], n = new V3(), t = new V3();
      for (let i = 0; i <= N; i++) {
        const k = i / N, c = feather(s, f, k), w = W * (0.55 + 0.45 * Math.min(1, k * 4)) * (1 - 0.35 * k), th = 0.055 * (1 - 0.75 * k);
        t.subVectors(feather(s, f, Math.min(1, k + 0.01)), feather(s, f, Math.max(0, k - 0.01))).normalize();
        n.set(-t.y, t.x, 0).normalize();
        for (const [a, b] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) P.push(c.x + n.x * a * w + t.x * a * w * 0.7 * k, c.y + n.y * a * w + t.y * a * w * 0.7 * k, c.z + b * th - 0.035 * f);
        if (i < N) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + ((j + 1) % 4); I.push(a, b, a + 4, b, b + 4, a + 4); }
      }
      I.push(0, 2, 1, 0, 3, 2);
      const e = N * 4;
      I.push(e, e + 1, e + 2, e, e + 2, e + 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setIndex(I);
      const flat = g.toNonIndexed();
      flat.computeVertexNormals();
      add(flat, 12, f + (s > 0 ? 5 : 0));
      const r = feather(s, f, 0.12);
      add(new THREE.IcosahedronGeometry(0.06, 1), 3, f, m.makeTranslation(r.x, r.y, r.z - 0.035 * f));
      const c1 = feather(s, f, 0.3), c2 = feather(s, f, 0.78);
      d.subVectors(c2, c1);
      const l = d.length();
      q.setFromUnitVectors(up, d.divideScalar(l));
      for (const z of [-1, 1]) add(new THREE.CylinderGeometry(0.014, 0.014, l, 5, 1, true), 5, f, m.compose(c1.clone().add(c2).multiplyScalar(0.5).add(new V3(0, 0, z * 0.030 - 0.035 * f)), q, one));
    }
    add(new THREE.OctahedronGeometry(0.17, 0), 3, 3, m.makeTranslation(0, 0.02, 0));
  } else {
    const r = BLOCK.r - 0.05, s = new THREE.Shape([new THREE.Vector2(-r, -r), new THREE.Vector2(r, -r), new THREE.Vector2(r, r), new THREE.Vector2(-r, r)]);
    const box = new THREE.ExtrudeGeometry(s, { depth: 2 * r, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1 }).translate(0, 0, -r);
    corners.forEach((c, i) => {
      const at = c.clone().multiplyScalar(BLOCK.at), side = 0.13;
      add(box.clone(), i % 3 === 1 ? 3 : 12, i, m.makeTranslation(at.x, at.y, at.z));
      // (its own lamp, on the faces that look out)
      for (const k of ['x', 'y', 'z']) { const p = at.clone(); p[k] += c[k] * (BLOCK.r + 0.004); const e = [side, side, side]; e['xyz'.indexOf(k)] = 0.03; add(new THREE.BoxGeometry(...e), 5, i, m.makeTranslation(p.x, p.y, p.z)); }
    });
    add(new THREE.IcosahedronGeometry(0.16, low ? 1 : 2), 5, 9);
  }
  return whole();
}
