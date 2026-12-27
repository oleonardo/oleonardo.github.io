// Agente Zero: the one all those out of control answer to (flight-arena.js says what it does).
// It began as the others did, with the guide's own helmet (flight-rivals.js); all that is below
// that it has built itself: a chest that shuts over what drives it, a cannon where each hand was,
// no legs but one great engine at its waist, a ring behind it like a gate, and eight blades that
// are its wings till it lets go of them.
// Here is what it is made of, piece by piece, and how it carries itself.
//
// One unit is its scale (KINDS.boss.tall); the middle is that of its chest. It looks along +z,
// its left is +x.
import * as THREE from 'three';
import { thin, slab, blade, place3 as at, both } from './flight-rivals.js';

const V3 = THREE.Vector3;
const M4 = THREE.Matrix4;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = (x) => clamp(x, 0, 1);
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const mix = (a, b, k) => a + (b - a) * k;
const damp = (k, dt) => 1 - Math.exp(-k * dt);

const LACQUER = 14, LIGHT = 15, STEEL = 2, DARK = 1, COPPER = 8;
const LOOK = { Suit: [LACQUER, 7], Gold: [LACQUER, 14], Steel: [COPPER, 6], Under: [DARK, 3], Pad: [DARK, 3], Black: [DARK, 1], Line: [LIGHT, 0] };
// where each of them hangs
export const HANG = {
  torso: [0, 0, 0], head: [0, 0.170, 0.025], doorL: [0.178, 0, 0.078], doorR: [-0.178, 0, 0.078],
  guardL: [0.285, 0.125, 0], guardR: [-0.285, 0.125, 0], armL: [0.275, 0.070, 0], armR: [-0.275, 0.070, 0], foreL: [0, -0.225, 0], foreR: [0, -0.225, 0],
  boost: [0, -0.345, -0.012], halo: [0, 0.05, -0.315], hub: [0, 0.05, -0.255],
};
// (where a cannon ends, from its elbow; where the fire of the engine begins, and its petals hang)
export const MOUTH = [0, -0.425, 0], FIRE = [0, -0.300, 0], PETALS = 8, RIM = [0.176, -0.132];
export const HEART = [0, -0.005, 0.12], WINGS = 8;
// (each of the four on a side: which way it stands, how long it is)
const FAN = [[1.12, 0.94], [0.56, 1.10], [0.03, 1.02], [-0.50, 0.80]];

const turned = (pts, seg = 26) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const tube = (r0, r1, h, seg = 20) => new THREE.CylinderGeometry(r0, r1, h, seg);
const HALF = Math.PI / 2;

function pieces(head, eyes, glass) {
  const L = { torso: [], head: [], mask: [], doorL: [], guardL: [], armL: [], foreL: [], boost: [], petal: [], halo: [], wing: [] };
  // ---------- its trunk ----------
  const T = L.torso;
  T.push(
    [slab(0.30, 0.31, 0.19, 0.2), DARK, 3, at(0, -0.005, -0.03)],
    // (what drives it, in its socket)
    [turned([[0.001, -0.02], [0.112, -0.02], [0.118, 0.0], [0.112, 0.028], [0.092, 0.034], [0.084, 0.016], [0.001, 0.010]], 40), DARK, 8, at(0, -0.005, 0.062, HALF)],
    [new THREE.TorusGeometry(0.094, 0.011, 12, 48), COPPER, 9, at(0, -0.005, 0.096)],
    [new THREE.TorusGeometry(0.072, 0.0065, 10, 44), STEEL, 6, at(0, -0.005, 0.100)],
    [new THREE.SphereGeometry(0.060, 28, 18), LIGHT, 0, at(0, -0.005, 0.078)],
    // (its yoke, its collar)
    [slab(0.47, 0.095, 0.15, 0.3), DARK, 6, at(0, 0.125, -0.115)],
    [slab(0.30, 0.05, 0.17, 0.3), LACQUER, 6, at(0, 0.172, -0.075, -0.25)],
    // (its back: what the blades and the ring turn on)
    [slab(0.23, 0.30, 0.13, 0.25), DARK, 5, at(0, 0.0, -0.175)],
    [tube(0.125, 0.140, 0.055, 40), STEEL, 5, at(0, 0.05, -0.255, HALF)],
    [new THREE.TorusGeometry(0.098, 0.009, 10, 44), LIGHT, 0, at(0, 0.05, -0.285)],
    [turned([[0.001, 0.0], [0.084, -0.004], [0.080, -0.024], [0.060, -0.036], [0.001, -0.040]], 40), LACQUER, 14, at(0, 0.05, -0.282, HALF)], [slab(0.030, 0.030, 0.020, 0.4), STEEL, 6, at(0, 0.05, -0.322, 0, 0, 0.785)],
    // (its waist)
    [turned([[0.02, -0.14], [0.118, -0.145], [0.124, -0.165], [0.108, -0.185], [0.108, -0.195], [0.128, -0.205], [0.128, -0.225], [0.104, -0.240], [0.104, -0.250], [0.122, -0.260], [0.120, -0.285], [0.095, -0.305], [0.02, -0.31]], 34), DARK, 4, at(0, 0, -0.012)],
    [new THREE.TorusGeometry(0.107, 0.0055, 8, 40), LIGHT, 0, at(0, -0.190, -0.012, HALF)], [new THREE.TorusGeometry(0.103, 0.0055, 8, 40), LIGHT, 0, at(0, -0.245, -0.012, HALF)],
    // (its belt, over the engine)
    [turned([[0.02, -0.296], [0.112, -0.298], [0.136, -0.312], [0.138, -0.336], [0.118, -0.350], [0.02, -0.352]], 40), STEEL, 5, at(0, 0, -0.012)],
    [slab(0.130, 0.082, 0.040, 0.4), LACQUER, 13, at(0, -0.318, 0.124, -0.10)], [slab(0.080, 0.050, 0.050, 0.4), DARK, 9, at(0, -0.318, 0.126, -0.10)], [slab(0.052, 0.010, 0.056, 0.2), LIGHT, 0, at(0, -0.318, 0.127, -0.10)],
    [slab(0.120, 0.074, 0.036, 0.4), LACQUER, 5, at(0, -0.318, -0.146, 0.10)],
  );
  for (let i = 0; i < 12; i++) { const t = (i / 12) * TAU; T.push([slab(0.020, 0.012, 0.030, 0.2), i % 2 ? STEEL : COPPER, 7, at(Math.cos(t) * 0.106, -0.005 + Math.sin(t) * 0.106, 0.084, 0, 0, t)]); }
  both(T, slab(0.15, 0.085, 0.17, 0.3), LACQUER, 14, at(0.115, 0.178, 0.020, 0.25, 0.25, 0.62));
  both(T, slab(0.12, 0.010, 0.175, 0.2), LIGHT, 0, at(0.128, 0.224, 0.020, 0.25, 0.25, 0.62));
  // (its ribs, one over another, open to the front)
  for (let i = 0; i < 4; i++) {
    both(T, slab(0.13 - 0.012 * i, 0.050, 0.235 - 0.022 * i, 0.3), i % 2 ? LACQUER : DARK, i % 2 ? 6 : 9, at(0.172 - 0.018 * i, 0.075 - 0.066 * i, -0.012, 0, 0, -0.18 - 0.05 * i));
    if (i < 3) both(T, slab(0.10, 0.007, 0.20 - 0.02 * i, 0.2), LIGHT, 0, at(0.176 - 0.018 * i, 0.041 - 0.066 * i, -0.004, 0, 0, -0.20 - 0.05 * i));
  }
  both(T, new THREE.SphereGeometry(0.066, 22, 16), DARK, 3, at(0.262, 0.075, 0));
  // (its back: plates and slits, and nothing that burns)
  both(T, slab(0.088, 0.200, 0.040, 0.34), LACQUER, 6, at(0.108, -0.085, -0.222, 0.10, 0.22, 0.10));
  both(T, slab(0.058, 0.130, 0.050, 0.36), LACQUER, 14, at(0.110, -0.080, -0.226, 0.10, 0.22, 0.10));
  for (let i = 0; i < 3; i++) both(T, slab(0.040, 0.007, 0.056, 0.2), LIGHT, 0, at(0.112, -0.046 - 0.034 * i, -0.229 + 0.003 * i, 0.10, 0.22, 0.10));
  both(T, tube(0.012, 0.012, 0.20, 12), STEEL, 7, at(0.112, -0.235, 0.050, -0.06, 0, -0.12));
  both(T, tube(0.019, 0.019, 0.08, 14), DARK, 9, at(0.105, -0.290, 0.054, -0.06, 0, -0.12));
  both(T, slab(0.090, 0.078, 0.036, 0.36), LACQUER, 14, at(0.122, -0.318, 0.056, 0.02, 1.02, 0.10));

  // ---------- its head ----------
  const K = 0.64, HM = new M4().makeScale(K, K, K).multiply(new M4().makeTranslation(0, -0.03, 0));
  for (const [g, name] of head) { const [mat, dice] = LOOK[name] || LOOK.Suit; L.head.push([g, mat, dice, HM]); }
  if (glass) L.head.push([glass, 11, 3, HM]);
  eyes.forEach((g) => {
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new V3()), side = Math.sign(c.x + 0.0105), o = new THREE.Shape();
    [[-0.052, -0.004], [0.020, -0.030], [0.056, 0.030], [-0.050, 0.013]].forEach(([x, y], i) => o[i ? 'lineTo' : 'moveTo'](x * side, y));
    o.closePath();
    L.head.push([new THREE.ExtrudeGeometry(o, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 2, curveSegments: 4 }), LIGHT, 0, HM.clone().multiply(new M4().makeTranslation(-0.0105 + side * 0.078, c.y - 0.006, 0.2345)).multiply(at(0, 0, 0, -0.05, side * 0.10, 0))]);
  });
  // (plates over its helmet, laid back one under another like scales, light between them)
  for (let i = 0; i < 4; i++) L.head.push([slab(0.092 - 0.010 * i, 0.022, 0.120, 0.35), i % 2 ? STEEL : LACQUER, i % 2 ? 2 : 14, at(0, 0.258 - 0.014 * i * i, 0.070 - 0.074 * i, -0.06 - 0.30 * i)], [slab(0.060 - 0.006 * i, 0.026, 0.008, 0.2), LIGHT, 0, at(0, 0.262 - 0.014 * i * i, 0.034 - 0.074 * i, -0.06 - 0.30 * i)]);
  both(L.head, slab(0.070, 0.024, 0.190, 0.35), LACQUER, 13, at(0.084, 0.232, 0.010, -0.10, 0.06, -0.42));
  both(L.head, slab(0.012, 0.028, 0.150, 0.3), LIGHT, 0, at(0.052, 0.249, 0.010, -0.10, 0.06, -0.42));
  both(L.head, slab(0.030, 0.090, 0.150, 0.38), STEEL, 2, at(0.140, 0.165, -0.050, 0.0, 0.05, 0.14));
  both(L.head, slab(0.034, 0.012, 0.120, 0.2), LIGHT, 0, at(0.143, 0.165, -0.050, 0.0, 0.05, 0.14));
  both(L.head, tube(0.036, 0.040, 0.024, 24), COPPER, 7, at(0.137, 0.085, 0.0, 0, 0, HALF));
  // (and what it wears over its face: that comes off)
  L.mask.push([slab(0.055, 0.115, 0.050, 0.4), LACQUER, 14, at(0, 0.175, 0.128, -0.38)], [slab(0.010, 0.085, 0.056, 0.3), LIGHT, 0, at(0, 0.178, 0.129, -0.38)], [slab(0.115, 0.045, 0.060, 0.4), DARK, 9, at(0, 0.008, 0.128, 0.20)], [slab(0.060, 0.008, 0.066, 0.2), LIGHT, 0, at(0, 0.012, 0.130, 0.20)]);
  both(L.mask, slab(0.130, 0.040, 0.055, 0.35), LACQUER, 14, at(0.073, 0.143, 0.130, -0.1, 0.42, 0.42));
  both(L.mask, slab(0.052, 0.120, 0.060, 0.4), LACQUER, 5, at(0.110, 0.062, 0.105, 0.05, 0.75, -0.20));
  for (let i = 0; i < 3; i++) both(L.mask, slab(0.050, 0.010, 0.062, 0.3), STEEL, 3, at(0.070, 0.030 + 0.020 * i, 0.128 + 0.003 * i, 0.10, 0.46, -0.16));

  // ---------- the doors over its heart: hung at its sides, each half of it ----------
  const door = (pts, d) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.007, bevelOffset: -0.007, bevelSegments: 3 }); };
  // (from its hinge inward, x less than nothing: to the middle of it)
  L.doorL.push(
    [door([[0.012, 0.105], [-0.060, 0.150], [-0.174, 0.118], [-0.174, 0.020], [-0.160, -0.005], [-0.174, -0.030], [-0.174, -0.128], [-0.090, -0.150], [0.004, -0.100]], 0.030), LACQUER, 6, at(0, 0, 0.044, 0.02, 0.10)],
    [door([[-0.020, 0.085], [-0.070, 0.120], [-0.158, 0.096], [-0.158, 0.034], [-0.090, 0.012], [-0.030, 0.030]], 0.020), LACQUER, 14, at(0, 0, 0.074, 0.02, 0.10)],
    [door([[-0.030, -0.030], [-0.090, -0.014], [-0.158, -0.040], [-0.158, -0.108], [-0.090, -0.126], [-0.026, -0.086]], 0.020), LACQUER, 14, at(0, 0, 0.074, 0.02, 0.10)],
    [slab(0.115, 0.008, 0.030, 0.2), LIGHT, 0, at(-0.094, 0.000, 0.078, 0.02, 0.10)],
    [slab(0.010, 0.070, 0.024, 0.2), LIGHT, 0, at(-0.120, 0.065, 0.092, 0.02, 0.10, 0.5)], [slab(0.010, 0.060, 0.024, 0.2), LIGHT, 0, at(-0.118, -0.074, 0.092, 0.02, 0.10, -0.5)],
    [tube(0.014, 0.014, 0.19, 14), STEEL, 6, at(0.004, 0.0, 0.040)], [slab(0.13, 0.20, 0.016, 0.25), DARK, 8, at(-0.095, 0, 0.030, 0.02, 0.10)],
  );

  // ---------- its shoulders: plate over plate ----------
  L.guardL.push(
    [slab(0.250, 0.052, 0.310, 0.32), LACQUER, 14, at(0.030, 0.072, 0, 0, 0, -0.22)], [slab(0.200, 0.040, 0.250, 0.32), LACQUER, 6, at(0.028, 0.104, 0, 0, 0, -0.22)],
    [slab(0.225, 0.048, 0.285, 0.32), LACQUER, 5, at(0.080, 0.018, 0, 0, 0, -0.62)], [slab(0.200, 0.044, 0.250, 0.32), DARK, 9, at(0.112, -0.050, 0, 0, 0, -1.0)],
    [slab(0.170, 0.009, 0.290, 0.2), LIGHT, 0, at(0.058, 0.046, 0, 0, 0, -0.42)], [slab(0.150, 0.009, 0.255, 0.2), LIGHT, 0, at(0.102, -0.018, 0, 0, 0, -0.82)],
    [slab(0.060, 0.030, 0.200, 0.35), STEEL, 2, at(0.112, 0.082, 0, 0, 0, -0.30)], [slab(0.050, 0.030, 0.150, 0.35), STEEL, 1, at(0.172, 0.002, 0, 0, 0, -0.80)],
    ...[-0.066, 0, 0.066].map((z) => [tube(0.013, 0.015, 0.014, 14), COPPER, 6, at(0.117, 0.098, z, 0, 0, -0.30)]),
    [slab(0.120, 0.030, 0.150, 0.34), DARK, 8, at(0.010, 0.128, 0, 0, 0, -0.22)], ...[-0.040, 0, 0.040].map((z) => [slab(0.080, 0.034, 0.012, 0.2), LIGHT, 0, at(0.012, 0.129, z, 0, 0, -0.22)]),
  );

  // ---------- its arms ----------
  L.armL.push(
    [new THREE.SphereGeometry(0.060, 22, 16), STEEL, 4, null], [turned([[0.001, 0.01], [0.050, 0.0], [0.047, -0.06], [0.040, -0.12], [0.044, -0.185], [0.001, -0.20]]), DARK, 3, null],
    [slab(0.075, 0.150, 0.110, 0.32), LACQUER, 6, at(0.030, -0.110, 0, 0, 0, 0.05)], [slab(0.080, 0.100, 0.070, 0.3), LACQUER, 14, at(0.036, -0.110, 0, 0, 0, 0.05)], [slab(0.086, 0.008, 0.112, 0.2), LIGHT, 0, at(0.032, -0.166, 0, 0, 0, 0.05)],
    [tube(0.010, 0.010, 0.15, 10), STEEL, 7, at(-0.026, -0.110, 0.036)], [tube(0.010, 0.010, 0.15, 10), STEEL, 7, at(-0.026, -0.110, -0.036)],
  );
  // ---------- its cannons: from the elbow on there is no more arm, only that ----------
  const round = (n, r, y, f) => { for (let i = 0; i < n; i++) { const t = (i / n) * TAU; f(Math.sin(t) * r, y, Math.cos(t) * r, t, i); } };
  L.foreL.push(
    [new THREE.SphereGeometry(0.056, 24, 16), STEEL, 6, null], [tube(0.036, 0.036, 0.128, 22), COPPER, 6, at(0, 0, 0, 0, 0, HALF)],
    [turned([[0.001, -0.018], [0.048, -0.022], [0.062, -0.044], [0.064, -0.082], [0.001, -0.084]], 36), DARK, 6, null],
    // (one round body, that swells to its mouth)
    [turned([[0.001, -0.062], [0.066, -0.064], [0.088, -0.080], [0.108, -0.115], [0.120, -0.165], [0.126, -0.225], [0.125, -0.285], [0.116, -0.325], [0.001, -0.330]], 52), LACQUER, 6, null],
    [turned([[0.1215, -0.176], [0.1265, -0.173], [0.1275, -0.160], [0.1205, -0.157]], 52), LIGHT, 0, null],
    [turned([[0.127, -0.300], [0.1315, -0.297], [0.1330, -0.284], [0.1270, -0.280]], 52), LIGHT, 0, null],
    [turned([[0.100, -0.312], [0.124, -0.314], [0.134, -0.326], [0.137, -0.350], [0.134, -0.392], [0.122, -0.412], [0.104, -0.420], [0.090, -0.414], [0.084, -0.398]], 52), STEEL, 5, null],
    [turned([[0.1365, -0.352], [0.1400, -0.350], [0.1400, -0.338], [0.1360, -0.336]], 52), COPPER, 7, null],
    // (down its mouth)
    [turned([[0.086, -0.402], [0.083, -0.360], [0.080, -0.318], [0.001, -0.314]], 44), DARK, 9, null],
    [new THREE.TorusGeometry(0.081, 0.0050, 8, 44), LIGHT, 0, at(0, -0.374, 0, HALF)], [new THREE.TorusGeometry(0.060, 0.0070, 8, 40), COPPER, 7, at(0, -0.332, 0, HALF)],
    [turned([[0.001, -0.312], [0.046, -0.316], [0.044, -0.334], [0.024, -0.346], [0.001, -0.349]], 32), LIGHT, 0, null],
    // (what it wears: a plate outward, slits behind, and in front how much there is in it)
    [slab(0.030, 0.170, 0.136, 0.36), LACQUER, 14, at(0.118, -0.215, 0, 0, 0, 0.07)], [slab(0.036, 0.118, 0.088, 0.36), DARK, 8, at(0.124, -0.215, 0, 0, 0, 0.07)], [slab(0.042, 0.086, 0.010, 0.2), LIGHT, 0, at(0.126, -0.215, 0.020, 0, 0, 0.07)], [slab(0.042, 0.086, 0.010, 0.2), LIGHT, 0, at(0.126, -0.215, -0.020, 0, 0, 0.07)],
    [slab(0.110, 0.140, 0.026, 0.36), LACQUER, 13, at(0, -0.215, -0.120, 0.05)], ...[0, 1, 2, 3].map((i) => [slab(0.070, 0.011, 0.034, 0.2), DARK, 9, at(0, -0.172 - 0.029 * i, -0.122, 0.05)]),
    [slab(0.062, 0.128, 0.022, 0.36), DARK, 8, at(0, -0.225, 0.121, -0.05)], ...[0, 1, 2].map((i) => [tube(0.0125, 0.0125, 0.014, 18), LIGHT, 0, at(0, -0.188 - 0.036 * i, 0.133, HALF)]),
  );
  round(8, 0.137, -0.373, (x, y, z, t, i) => L.foreL.push([slab(0.036, 0.034, 0.014, 0.36), i % 2 ? LACQUER : DARK, i % 2 ? 14 : 8, at(x, y, z, 0, t)]));
  round(6, 0.074, -0.352, (x, y, z, t) => L.foreL.push([slab(0.010, 0.062, 0.016, 0.2), STEEL, 7, at(x, y, z, 0, t)]));

  // ---------- its engine: hung at its waist by a ball, and turned whichever way it is to push ----------
  L.boost.push(
    [new THREE.SphereGeometry(0.082, 30, 18), DARK, 4, null],
    [turned([[0.001, -0.012], [0.086, -0.016], [0.112, -0.030], [0.150, -0.052], [0.172, -0.082], [0.178, -0.116], [0.172, -0.150], [0.146, -0.172], [0.001, -0.174]], 60), LACQUER, 6, null],
    [turned([[0.1775, -0.100], [0.1815, -0.097], [0.1810, -0.084], [0.1735, -0.081]], 60), LIGHT, 0, null],
    [turned([[0.092, -0.014], [0.110, -0.014], [0.112, -0.028], [0.094, -0.030]], 48), COPPER, 7, null],
    // (its bell, ribbed, and the fire in it)
    [turned([[0.144, -0.166], [0.120, -0.186], [0.114, -0.204], [0.124, -0.232], [0.150, -0.286], [0.168, -0.338], [0.174, -0.362], [0.167, -0.368], [0.158, -0.342], [0.138, -0.288], [0.110, -0.234], [0.096, -0.206], [0.001, -0.200]], 60), DARK, 8, null],
    ...[[0.140, -0.256], [0.158, -0.300], [0.172, -0.344]].map(([r, y]) => [new THREE.TorusGeometry(r, 0.0065, 10, 60), COPPER, 7, at(0, y, 0, HALF)]),
    [turned([[0.001, -0.202], [0.094, -0.206], [0.088, -0.222], [0.001, -0.232]], 44), LIGHT, 0, null],
    [turned([[0.001, -0.205], [0.044, -0.212], [0.040, -0.250], [0.022, -0.300], [0.001, -0.322]], 32), STEEL, 6, null],
  );
  // (its pumps, round it, each with its line in)
  round(8, 0.158, -0.052, (x, y, z, t, i) => L.boost.push([slab(0.046, 0.022, 0.058, 0.3), i % 2 ? DARK : LACQUER, i % 2 ? 8 : 14, at(x * 0.86, y + 0.012, z * 0.86, 0.62, t)]));
  round(8, 0.186, -0.112, (x, y, z, t0) => { const t = t0 + TAU / 16, u = Math.sin(t) * 0.186, w = Math.cos(t) * 0.186; L.boost.push([tube(0.017, 0.017, 0.070, 18), STEEL, 6, at(u, y, w)], [tube(0.0205, 0.0205, 0.014, 18), COPPER, 7, at(u, y + 0.026, w)], [tube(0.0205, 0.0205, 0.014, 18), COPPER, 7, at(u, y - 0.026, w)]); });
  // (and its petals, that open with it: from their hinge down, outward +z)
  L.petal.push(
    [slab(0.124, 0.216, 0.018, 0.30), DARK, 6, at(0, -0.108, -0.006)], [slab(0.116, 0.200, 0.024, 0.32), LACQUER, 14, at(0, -0.104, 0.006)], [slab(0.082, 0.130, 0.026, 0.34), LACQUER, 6, at(0, -0.112, 0.014)],
    [slab(0.010, 0.100, 0.030, 0.2), LIGHT, 0, at(0, -0.114, 0.016)], [slab(0.060, 0.016, 0.026, 0.3), STEEL, 6, at(0, -0.190, 0.014)], [tube(0.012, 0.012, 0.090, 16), COPPER, 7, at(0, 0, 0.004, 0, 0, HALF)], [tube(0.0155, 0.0155, 0.030, 16), STEEL, 6, at(0, 0, 0.004, 0, 0, HALF)],
  );

  // ---------- the ring behind it ----------
  const R1 = 0.60;
  L.halo.push([new THREE.TorusGeometry(R1, 0.013, 12, 120), STEEL, 5, null], [new THREE.TorusGeometry(R1 - 0.050, 0.0055, 8, 120), LIGHT, 0, at(0, 0, 0.010)]);
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * TAU, big = i % 2 === 0, c = Math.cos(t), s = Math.sin(t);
    L.halo.push([slab(big ? 0.105 : 0.070, 0.225, big ? 0.060 : 0.044, 0.36), LACQUER, big ? 14 : 6, at(c * (R1 + 0.012), s * (R1 + 0.012), 0, 0, 0, t)], [slab(0.012, 0.130, big ? 0.068 : 0.052, 0.3), LIGHT, 0, at(c * (R1 + 0.020), s * (R1 + 0.020), 0, 0, 0, t)]);
    if (big) L.halo.push([tube(0.020, 0.028, 0.080, 18), DARK, 8, at(c * (R1 - 0.050), s * (R1 - 0.050), 0.035, HALF)], [tube(0.024, 0.024, 0.016, 18), COPPER, 7, at(c * (R1 - 0.050), s * (R1 - 0.050), 0.072, HALF)], [tube(0.015, 0.015, 0.020, 16), LIGHT, 0, at(c * (R1 - 0.050), s * (R1 - 0.050), 0.075, HALF)], [slab(0.052, 0.150, 0.030, 0.42), DARK, 8, at(c * (R1 + 0.076), s * (R1 + 0.076), 0, 0, 0, t)], [slab(0.018, 0.092, 0.038, 0.4), STEEL, 6, at(c * (R1 + 0.094), s * (R1 + 0.094), 0, 0, 0, t)]);
  }
  for (let i = 0; i < 3; i++) { const t = (i / 3) * TAU + 0.52; L.halo.push([slab(R1 - 0.10, 0.030, 0.026, 0.3), DARK, 8, at(Math.cos(t) * (R1 * 0.54), Math.sin(t) * (R1 * 0.54), -0.004, 0, 0, t)], [slab(R1 - 0.28, 0.006, 0.032, 0.3), LIGHT, 0, at(Math.cos(t) * (R1 * 0.60), Math.sin(t) * (R1 * 0.60), -0.004, 0, 0, t)]); }

  // ---------- a blade: along +x, from what it turns on ----------
  L.wing.push(
    [blade(0.90, 0.165, 0.022, 0.13, 0.05), LACQUER, 6, at(0.05, 0, 0)], [blade(0.70, 0.105, 0.032, 0.085, 0.06), LACQUER, 14, at(0.05, 0.004, 0)], [blade(0.42, 0.070, 0.042, 0.035, 0.10), DARK, 9, at(0.03, 0.008, 0)],
    [slab(0.50, 0.0075, 0.036, 0.2), LIGHT, 0, at(0.42, -0.030, 0, 0, 0, -0.105)], [slab(0.16, 0.0075, 0.046, 0.2), LIGHT, 0, at(0.20, 0.018, 0, 0, 0, -0.03)],
    [tube(0.040, 0.040, 0.060, 22), STEEL, 6, at(0, 0, 0, HALF)], [tube(0.022, 0.022, 0.070, 18), COPPER, 7, at(0, 0, 0, HALF)], [slab(0.12, 0.050, 0.050, 0.3), DARK, 5, at(0.06, 0, 0)],
  );
  return L;
}

// (the other side's: the same, seen in a mirror)
const mirror = (list) => list.map(([g, mat, dice, M]) => { const out = []; both(out, g, mat, dice, M || new M4()); return out[1]; });

export async function makeZero(sorted, eyes, glass, low, rest) {
  const cell = low ? 0.0115 : 0.0054, L = pieces(sorted.head, eyes, glass), G = {};
  for (const k of ['torso', 'head', 'mask', 'doorL', 'guardL', 'armL', 'foreL', 'boost', 'petal', 'halo', 'wing']) {
    G[k] = thin(L[k], cell);
    await rest();
    const other = k === 'wing' ? 'wingR' : k.endsWith('L') ? `${k.slice(0, -1)}R` : null;
    if (other) { G[other] = thin(mirror(L[k]), cell); await rest(); }
  }
  return G;
}

// All of it hung together: { g, P: its parts, wings }
export function hang(G, mat, tall) {
  const g = new THREE.Group(), P = {}, add = (name, geo, home, on = g) => {
    const m = (P[name] = new THREE.Mesh(geo, mat));
    m.userData = { near: geo, far: geo, home: new V3(...home), v: new V3(), w: new V3(), on, q: new THREE.Quaternion() };
    m.position.copy(m.userData.home);
    m.frustumCulled = false;
    on.add(m);
    return m;
  };
  for (const n of ['torso', 'head', 'doorL', 'doorR', 'guardL', 'guardR', 'armL', 'armR', 'boost', 'halo']) add(n, G[n], HANG[n]);
  add('mask', G.mask, [0, 0, 0], P.head);
  add('foreL', G.foreL, HANG.foreL, P.armL);
  add('foreR', G.foreR, HANG.foreR, P.armR);
  for (let i = 0; i < PETALS; i++) { const t = (i / PETALS) * TAU; add(`petal${i}`, G.petal, [Math.sin(t) * RIM[0], RIM[1], Math.cos(t) * RIM[0]], P.boost).userData.round = t; }
  const wings = [];
  for (let i = 0; i < WINGS; i++) {
    const side = i % 2 ? -1 : 1, [turn, long] = FAN[i >> 1], m = add(`wing${i}`, side > 0 ? G.wing : G.wingR, HANG.hub);
    m.scale.setScalar(long);
    wings.push({ m, i, side, turn, long, out: 0, t: 0, p: new V3(), v: new V3(), q: new THREE.Quaternion(), hp: 1, hot: 0, home: 1, blade: true, foe: true, r: 5, gone: 0 });
  }
  g.scale.setScalar(tall);
  return { g, P, wings };
}

// (point: which way a cannon is to look, in its own frame, by side: before what the pose says)
// How it holds itself, by what it is about: which way an upper arm goes and which way the rest of it
// (its left; the right one is the same in a mirror), how far its blades are spread and how far
// swept back, how far its chest is open, how far it bends, how far back its engine points
const HOLD = {
  idle: { up: [0.72, -0.68, 0.05], fore: [0.18, -0.46, 0.87], spread: 1.0, sweep: 0.34, doors: 0, bend: 0.0, legs: 0.18 },
  fan: { up: [0.84, -0.50, 0.16], fore: [0.10, -0.04, 0.99], spread: 1.12, sweep: 0.10, doors: 0, bend: 0.12, legs: 0.10 },
  beam: { up: [0.86, -0.12, -0.50], fore: [0.70, 0.62, -0.35], spread: 0.80, sweep: -0.55, doors: 1, bend: -0.16, legs: 0.35 },
  ring: { up: [0.80, 0.58, 0.10], fore: [0.12, 0.98, 0.16], spread: 1.22, sweep: 0.0, doors: 0, bend: -0.10, legs: 0.05 },
  blades: { up: [0.94, 0.24, 0.12], fore: [0.52, 0.55, 0.66], spread: 1.0, sweep: 0.2, doors: 0, bend: -0.06, legs: 0.12 },
  throw: { up: [0.70, 0.10, 0.70], fore: [0.18, 0.05, 0.98], spread: 1.0, sweep: 0.2, doors: 0, bend: 0.14, legs: 0.2 },
  ram: { up: [0.52, -0.42, 0.72], fore: [-0.16, 0.14, 0.97], spread: 0.34, sweep: 1.22, doors: 0, bend: 0.30, legs: 0.85 },
  curl: { up: [0.62, -0.42, 0.66], fore: [-0.34, 0.50, 0.80], spread: 0.62, sweep: -1.15, doors: 0, bend: 0.42, legs: -0.30 },
  burst: { up: [0.96, 0.16, -0.20], fore: [0.96, 0.22, 0.10], spread: 1.25, sweep: 0.25, doors: 1, bend: -0.30, legs: 0.35 },
  cross: { up: [0.94, -0.10, 0.30], fore: [0.60, 0.02, 0.80], spread: 1.05, sweep: 0.30, doors: 0, bend: 0.0, legs: 0.15 },
  link: { up: [0.95, 0.16, 0.05], fore: [0.72, 0.66, 0.18], spread: 1.18, sweep: 0.05, doors: 0, bend: -0.12, legs: 0.05 },
  rest: { up: [0.34, -0.94, 0.02], fore: [0.10, -0.92, 0.36], spread: 0.72, sweep: 0.62, doors: 1, bend: 0.34, legs: 0.30, droop: 0.42 },
};
const DOWN = new V3(0, -1, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), e1 = new THREE.Euler(), a = new V3(), b = new V3();
const now = { spread: 1, sweep: 0.3, doors: 0, bend: 0, legs: 0.1, droop: 0 };
let was = null;
// f: that one; hold: which of those; eye: where the guide is, in its own frame; k: how fast it
// goes, 0..1; loc: what pushes it, in its own frame; t: the time
export function carry(f, dt, { hold, look, k, push, t, spin, shiver = 0, haste = 1, point = null }) {
  const H = HOLD[hold] || HOLD.idle, P = f.P, fast = damp((hold === 'burst' || hold === 'throw' ? 16 : 6.5) * haste, dt);
  if (was !== f) { was = f; Object.assign(now, { spread: 0.3, sweep: 1.2, doors: 0, bend: 0, legs: 0, droop: 0 }); f.turn = 0; }
  for (const n of ['spread', 'sweep', 'doors', 'bend', 'legs', 'droop']) now[n] += ((H[n] || 0) - now[n]) * (n === 'doors' ? damp(H.doors ? 9 : 5, dt) : fast);
  f.doors = now.doors;
  const breath = Math.sin(t * 1.35), sh = () => (Math.random() - 0.5) * shiver;
  // its trunk leans into it, and the head keeps to him
  // (every part of it back where it hangs, each time: putting itself together moves them from there)
  P.torso.position.set(0, 0.006 * breath, 0);
  P.torso.quaternion.identity();
  const lean = now.bend;
  e1.set(clamp(-Math.asin(clamp(look.y, -1, 1)), -0.7, 0.6) + 0.10 * lean + (hold === 'rest' ? 0.35 + 0.05 * Math.sin(t * 7) : 0), clamp(Math.atan2(look.x, look.z), -0.85, 0.85), 0.04 * Math.sin(t * 0.9) + 0.35 * f.hurt * (f.side || 1) * 0.3, 'YXZ');
  P.head.quaternion.slerp(qa.setFromEuler(e1), damp(9, dt));
  P.head.position.copy(P.head.userData.home).y += 0.006 * breath - 0.012 * f.hurt;
  // the doors: out and round, each on its hinge
  for (const [m, side] of [[P.doorL, 1], [P.doorR, -1]]) { m.quaternion.setFromEuler(e1.set(0, side * (1.95 * now.doors + 0.02 * breath), 0)); m.position.copy(m.userData.home).x += side * 0.012 * now.doors; }
  // its shoulders ride up with its arms
  for (const [m, side] of [[P.guardL, 1], [P.guardR, -1]]) if (!m.userData.lost) { m.quaternion.slerp(qa.setFromEuler(e1.set(-0.10 * lean, 0, side * (0.26 * Math.max(0, H.up[1]) + 0.015 * breath))), damp(9, dt)); m.position.copy(m.userData.home); m.position.z -= 0.03 * (f.kick || 0); m.position.y += 0.008 * breath; }
  // its arms: the upper one, and the rest of it from there
  for (const [m, w, side] of [[P.armL, P.foreL, 1], [P.armR, P.foreR, -1]]) {
    const sway = 0.05 * Math.sin(t * 1.7 + side), one = hold === 'throw' && side !== f.hand ? HOLD.blades : H;
    a.set(side * (one.up[0] + sway) + sh(), one.up[1] + sh(), one.up[2] - 0.45 * k + sh()).normalize();
    b.set(side * (one.fore[0] + sway) + sh(), one.fore[1] + sh(), one.fore[2] - 0.55 * k + sh()).normalize();
    if (point && point[side]) b.copy(point[side]).normalize();
    qa.setFromUnitVectors(DOWN, a);
    m.quaternion.slerp(qa, Math.min(1, fast * 1.5));
    qc.setFromUnitVectors(DOWN, b);
    qb.copy(m.quaternion).invert().multiply(qc);
    w.quaternion.slerp(qb, Math.min(1, fast * 1.7));
    // (and it is thrown back up it by what it lets go)
    w.position.copy(w.userData.home).add(b.set(0, 0.075 * (f.kick || 0), 0).applyQuaternion(w.quaternion));
    m.position.copy(m.userData.home).y += 0.008 * breath;
  }
  // its engine: turned away from where it is to go; its petals open as it pushes
  e1.set(clamp(now.legs + 0.55 * k + clamp(push.z, -0.4, 0.4) + 0.03 * Math.sin(t * 1.2), -0.45, 0.95), 0, clamp(-push.x, -0.35, 0.35) + 0.03 * Math.sin(t * 0.9), 'XYZ');
  P.boost.quaternion.slerp(qa.setFromEuler(e1), damp(6, dt));
  P.boost.position.copy(P.boost.userData.home).y += 0.004 * breath;
  f.flare = (f.flare || 0) + (clamp(0.10 + 0.30 * ((f.thrust || 0.5) - 0.45), 0.10, 0.50) - (f.flare || 0)) * damp(7, dt);
  for (let i = 0; i < PETALS; i++) {
    const m = P[`petal${i}`], D = m.userData;
    if (D.lost) continue;
    m.position.copy(D.home);
    m.quaternion.setFromEuler(e1.set(-0.06 - f.flare - 0.012 * Math.sin(t * 23 + i * 2.1), D.round, 0, 'YXZ'));
  }
  // the ring turns, faster the more there is in it
  f.turn += dt * spin;
  P.halo.quaternion.setFromEuler(e1.set(0.06 * Math.sin(t * 0.7), 0.06 * Math.cos(t * 0.6), f.turn));
  P.halo.position.copy(P.halo.userData.home);
  P.halo.scale.setScalar(1 + 0.05 * f.load);
  // its blades: spread from the hub, swept, each a little after the last
  for (const W of f.wings) {
    if (W.out) continue;
    const m = W.m, late = 0.05 * (W.i >> 1), flap = 0.045 * Math.sin(t * 1.5 - (W.i >> 1) * 0.6) + 0.10 * k * Math.sin(t * 5 - W.i);
    const turn = (W.turn * now.spread - now.droop * (1 - 0.12 * (W.i >> 1)) + flap) * W.side, sweep = (now.sweep + late * Math.sign(now.sweep) + 0.35 * k) * W.side;
    qa.setFromEuler(e1.set(0, sweep, turn, 'YXZ'));
    m.quaternion.slerp(qa, fast);
    a.set(W.side * 0.095, 0, 0).applyQuaternion(qa);
    m.position.copy(m.userData.home).add(a);
    m.scale.setScalar(W.long * smooth(W.home));
  }
}
