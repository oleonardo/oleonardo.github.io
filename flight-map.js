// The map of the voyage: one space for the whole page, and where everything in it is. The
// scroll goes along it, from the planet the guide sets off from to the eclipse the page
// ends at. Only places and the way between them: what they look like is flight-scene.js
// and flight-places.js, and the free flight over the projects is flight.js.
//
//   s   where                            the page
//   0   low over HOME, before its dawn   the hero
//   1   the first year of the road       the timeline: four stops, 1 to 4, as far from
//   4   the present                      one another as the years between them
//   5   START, the worlds ahead          the projects (flown by flight.js)
//   6   low over GOV, its dawn coming    AI Governada: five beats, 6 to 10, on round it
//   11  far behind GOV, in its shadow    the contact
import * as THREE from 'three';

const V3 = THREE.Vector3;
const DEG = Math.PI / 180;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const mix = (a, b, k) => a + (b - a) * k;

// toward the sun, the same from everywhere
export const SUN = new V3(0.88, 0.3, 0.13).normalize();

// Where the flight over the projects begins, and which way it looks there.
export const START = { p: new V3(-150, 92, 170), yaw: 0.05, pitch: -0.1 };

// How far apart it all is: what is beyond the start is laid out by eye, and then drawn away from
// there by this much. A good deal more down the road than across it: from each world to the next
// there is a flight of its own, and the way through all of them is one long slalom, with no
// corner in it to be stopped at.
const APART = new V3(1.9, 2.0, 2.9);
export const out = (x, y, z) => new V3(x, y, z).sub(START.p).multiply(APART).add(START.p);
// What is near and what is far out there, for whoever has to say so (what is marked, what is
// headed for, what E goes to): laid out when all of it was this much closer together.
export const WIDE = 1.5;

// The four worlds of the projects and how big (r), and how each is looked at once there:
// az, el the way the camera looks (0: down the road, -z; + to the right / up), d how far
// from it, in its radii, at where its middle comes on screen (-1..1; [wide, tall] screens).
export const WORLDS = [
  { key: 'ai-dlc', c: out(150, -14, -560), r: 300, air: 1.07, reach: 1.7, az: 0.3, el: -0.1, d: [2.5, 4.2], at: [[0.5, 0.02], [0, 0.34]] },
  { key: 'banco-abc', c: out(-430, 96, -1180), r: 300, air: 1.2, reach: 1.5, az: -0.42, el: 0.1, d: [2.55, 4.2], at: [[0.5, 0.02], [0, 0.34]] },
  { key: 'ciee', c: out(420, -96, -1900), r: 380, air: 1.035, reach: 2.5, az: 0.265, el: -0.2, d: [3.0, 5.1], at: [[0.5, 0.04], [0, 0.34]] },
  { key: 'app-ouze', c: out(-330, 40, -2660), r: 315, air: 1.055, reach: 1.45, az: -0.3, el: -0.06, d: [2.45, 4.1], at: [[0.5, 0.02], [0, 0.34]] },
];
export const GATE = { c: out(190, 74, -3420), r: 58, n: new V3(-0.36, -0.03, 0.93).normalize() };

// ---------------------------------------------------------------------------
// The training track
// ---------------------------------------------------------------------------
// Off to the left of it all, where there is nothing else: ten rings to be flown through, one
// after another, out from the road, round and back toward the sun; and at the end of them the
// cradle where the core for the guide's chest is made (flight-track.js).
// (its own size and shape, whatever the rest of it is drawn out by: only farther off)
const AWAY = new V3(-560, 60, -190);
const LINE = new THREE.CatmullRomCurve3([[-1180, 205, -190], [-1400, 214, -214], [-1622, 262, -322], [-1800, 330, -500], [-1972, 338, -692], [-2186, 270, -760], [-2392, 214, -642], [-2520, 240, -430], [-2540, 326, -204], [-2446, 398, 2], [-2142, 490, 330]].map((p) => new V3(...p).add(AWAY)), false, 'centripetal');
export const TRACK = (() => {
  // (s: how far along it, ring by ring. As far from each to the next; and from the last one, 9, to
  // the cradle, 10, twice that, straight on: it is seen through that ring, and there is the time
  // to see it open)
  const n = 10, STEP = 241, long = LINE.getLength(), far = (s) => s < n - 1 ? s * STEP : (n - 1) * STEP + (s - n + 1) * (long - (n - 1) * STEP);
  const at = (s, more = 0) => LINE.getPointAt(Math.min(1, (far(s) + more) / long)), way = (s) => LINE.getTangentAt(Math.min(1, far(s) / long));
  // (a little smaller each; and some of them do not keep still: sway, how far, along what, how fast)
  const SWAY = { 4: [15, 0, 0.95], 6: [14, 1, 1.05], 8: [15, 2, 1.0] };
  const rings = Array.from({ length: n }, (_, i) => ({ i, p: at(i), dir: way(i), r: 27 - 0.6 * i, sway: SWAY[i] || null }));
  return { n, rings, end: { p: at(n), dir: way(n), r: 34 }, line: Array.from({ length: 89 }, (_, k) => LINE.getPointAt(k / 88)), at, name: 'Circuito de treino' };
})();

// ---------------------------------------------------------------------------
// Low over a planet
// ---------------------------------------------------------------------------
// How high (in its radii), and how far under the level its edge is seen from there.
const HIGH = 1.183, DIP = Math.acos(1 / HIGH);
// Round toward the sun: the way up there is so far from it that the sun stands `up` over
// the planet's edge; phi goes on along that line, where it stays just as high.
const side0 = new V3(0, 1, 0).addScaledVector(SUN, -SUN.y).normalize();
function upAt(up, phi, out) {
  const a = Math.PI / 2 + DIP - up;
  const side = side0.clone().applyAxisAngle(SUN, phi);
  return out.copy(SUN).multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
}
const NIGHT = -3.0 * DEG; // (over HOME: the sun not up yet)
const N0 = upAt(NIGHT, 0, new V3());

// A planet laid under the point a camera is to have over it.
const under = (p, n, r) => p.clone().addScaledVector(n, -HIGH * r);
export const HOME = { r: 420, eye: new V3(-420, 60, 6500) };
HOME.c = under(HOME.eye, N0, HOME.r);
export const GOV = { r: 460, eye: GATE.c.clone().add(new V3(880, 150, -2620)) };
GOV.c = under(GOV.eye, N0, GOV.r);
// Where the map ends, out past the contact, off every road there is: what nobody governs (flight-arena.js).
// r: how far round its middle it goes; core: how large what stands there is.
export const ARENA = { id: 'arena', name: 'Zona sem controle', c: GOV.eye.clone().add(new V3(-4577, -1776, -5533)), r: 2400, core: 168 };
// (by the first year, in the sky its card and its station leave free: gone by, up there, on the
// way to the next. Where that is, is the screen's: see lay)
export const MOON = { c: new V3(-268, 233, 5220), r: 21 };

// The five beats over GOV: the sun over its edge (degrees), where across the screen the
// sun is and how high its edge (half heights), how far round it (phi). [wide, tall]: on a
// tall screen the page's text runs over all of it, so there the sun stays down.
// (from one to the next it is as far as one flies in a breath or two: any closer and what is
// come to is not the one that was flown to. Each beyond the last, for who comes from the gate)
const BEATS = [
  { up: [-2.4, -2.7], x: [1.48, 0.60], edge: [-0.55, -0.52], phi: 0 },
  { up: [-1.8, -2.4], x: [1.42, 0.58], edge: [-0.86, -0.74], phi: -0.62 },
  { up: [-1.2, -2.1], x: [1.34, 0.54], edge: [-0.88, -0.78], phi: -1.24 },
  { up: [-0.5, -1.8], x: [1.28, 0.50], edge: [-0.88, -0.78], phi: -1.86 },
  { up: [0.7, -1.3], x: [1.16, 0.42], edge: [-0.66, -0.56], phi: -2.46 },
];

// ---------------------------------------------------------------------------
// The road of the years
// ---------------------------------------------------------------------------
// About as far along as the years go: 2013, 2015, 2016 and 2025 (the page's own stages). Only
// about: a year is a long way, but the one between two stops is a little longer than the others,
// so that there is a flight in it too. And it winds, a little to each side.
export const YEARS = [0, 2, 3, 12, 13];
const STOPS = [
  { p: new V3(-300, 160, 5540), yaw: 0.16, pitch: -0.05 },
  { p: new V3(-176, 128, 4640), yaw: -0.10, pitch: -0.07 },
  { p: new V3(-292, 142, 3990), yaw: 0.10, pitch: -0.02 },
  { p: new V3(-96, 104, 890), yaw: -0.09, pitch: -0.06 },
];

const UP = new V3(0, 1, 0);
const aim = (yaw, pitch, out = new V3()) => out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
const eul = new THREE.Euler(0, 0, 0, 'YXZ');
const M = new THREE.Matrix4(), O = new V3();
const lookQ = (f, up, q) => q.setFromRotationMatrix(M.lookAt(O, f, up));

// The ring before each stop, flown through on the way in (stopped there, it is behind: what
// there is to see has the sky to itself); and one small hoop for each year of the road.
export const RINGS = STOPS.map((S) => { const f = aim(S.yaw, S.pitch); return { p: S.p.clone().addScaledVector(f, -62), dir: f, r: 47 }; });

// a cubic Hermite between two points, by which way it leaves and comes in
function herm(A, ta, B, tb, u, out) {
  const u2 = u * u, u3 = u2 * u;
  return out.set(0, 0, 0).addScaledVector(A, 2 * u3 - 3 * u2 + 1).addScaledVector(ta, u3 - 2 * u2 + u).addScaledVector(B, 3 * u2 - 2 * u3).addScaledVector(tb, u3 - u2);
}

// ---------------------------------------------------------------------------
// The way
// ---------------------------------------------------------------------------
// view: { w, h, tall, fov } (flight.js keeps it). exit: the last world to the gate, once
// flight.js has laid it: { at(u, out) }.
export function createVoyage(view) {
  const K = []; // the places it stops at: { s, p, q }
  let first = null, end = null;
  const th = () => Math.tan((view.fov * Math.PI) / 360);

  // Low over a planet, by what is to be seen from there.
  const n = new V3(), t = new V3(), l = new V3(), f = new V3(), u = new V3();
  function low(P, B, roll, out) {
    upAt(B.up * DEG, B.phi, n);
    out.p.copy(P.c).addScaledVector(n, HIGH * P.r);
    t.copy(SUN).addScaledVector(n, -SUN.dot(n)).normalize();
    l.crossVectors(n, t);
    const k = view.tall ? 1 : 0, off = Math.atan(B.x[k] * th());
    f.copy(t).multiplyScalar(Math.cos(off)).addScaledVector(l, Math.sin(off));
    const pitch = -DIP - Math.atan(B.edge[k] * th());
    f.multiplyScalar(Math.cos(pitch)).addScaledVector(n, Math.sin(pitch));
    u.copy(n).applyAxisAngle(f, roll);
    lookQ(f, u, out.q);
    return out;
  }
  const spot = () => ({ p: new V3(), q: new THREE.Quaternion() });
  const beat = (b, out) => {
    const i = Math.min(3, Math.floor(b)), e = b - i, A = BEATS[i], B = BEATS[i + 1];
    const m = (x, y) => mix(x, y, e);
    low(GOV, { up: m(A.up[view.tall ? 1 : 0], B.up[view.tall ? 1 : 0]), phi: m(A.phi, B.phi), x: [m(A.x[0], B.x[0]), m(A.x[1], B.x[1])], edge: [m(A.edge[0], B.edge[0]), m(A.edge[1], B.edge[1])] }, view.tall ? 0 : 0.14, out);
  };

  function lay() {
    K.length = 0;
    first = low(HOME, { up: -3.0, x: [1.48, 0.62], edge: [-0.55, -0.42], phi: 0 }, view.tall ? 0 : 0.14, spot());
    K.push(first);
    for (const S of STOPS) K.push({ p: S.p.clone(), q: new THREE.Quaternion().setFromEuler(eul.set(S.pitch, -S.yaw, 0)), f: aim(S.yaw, S.pitch) });
    const m = view.tall ? [0.74, 0.62, 400] : [-0.20, 0.66, 330];
    MOON.c.set(m[0] * th() * (view.w / view.h) * m[2], m[1] * th() * m[2], -m[2]).applyQuaternion(K[1].q).add(K[1].p);
    // (the flight's own camera at rest there: behind the guide)
    const sf = aim(START.yaw, START.pitch);
    K.push({ p: START.p.clone().addScaledVector(sf, -13).addScaledVector(UP, 0.1 * th() * 13), q: new THREE.Quaternion().setFromEuler(eul.set(START.pitch, -START.yaw, 0)), f: sf });
    // The end: back behind the planet, in its shadow, the sun just gone from one side of it.
    const B = BEATS[4];
    upAt(B.up[view.tall ? 1 : 0] * DEG, B.phi, n);
    const far = view.tall ? 5.2 : 3.5, R = Math.asin(1 / far);
    const axis = new V3().crossVectors(SUN, n).normalize();
    const dir = SUN.clone().applyAxisAngle(axis, Math.PI - R + 1.35 * DEG);
    end = spot();
    end.p.copy(GOV.c).addScaledVector(dir, far * GOV.r);
    f.copy(dir).negate();
    // (the sun's side of it turned to the upper right; and the whole of it held off the middle)
    u.copy(SUN).addScaledVector(f, -SUN.dot(f)).normalize().applyAxisAngle(f, view.tall ? -0.5 : -0.75);
    lookQ(f, u, end.q);
    const at = view.tall ? [0, 0.34] : [0.42, 0.0];
    end.q.multiply(new THREE.Quaternion().setFromEuler(eul.set(-Math.atan(at[1] * th()), Math.atan(at[0] * th()), 0)));
    end.up = u.clone();
  }

  const a = new V3(), b = new V3(), c = new V3(), qa = new THREE.Quaternion();
  const A6 = spot(), T = spot();
  // Where the camera is at s, before the projects (0..5) or after them (6..11).
  function pose(s, out) {
    if (s <= 5) {
      const i = Math.min(4, Math.max(0, Math.floor(s))), e = clamp01(s - i), A = K[i], B = K[i + 1];
      const L = A.p.distanceTo(B.p);
      if (i === 0) {
        // Off: up from the planet, and round to the road.
        upAt(NIGHT, 0, a).multiplyScalar(0.75).addScaledVector(c.set(0, 0, -1), 0.55).multiplyScalar(L * 0.9);
        const g = e * e * (1.7 - 0.7 * e); // (it gathers way)
        herm(A.p, a, B.p, b.copy(B.f).multiplyScalar(L * 0.9), g, out.p);
        out.q.copy(A.q).slerp(B.q, ramp(e, 0.14, 0.97)); // (looking back down at it for a while)
      } else {
        const g = mix(e, smooth(e), 0.75); // (a stop is a slowing down, not a halt)
        herm(A.p, a.copy(A.f).multiplyScalar(L), B.p, b.copy(B.f).multiplyScalar(L), g, out.p);
        out.q.copy(A.q).slerp(B.q, smooth(e));
        // (leaning into the bend)
        out.q.multiply(qa.setFromAxisAngle(c.set(0, 0, 1), 0.10 * Math.sin(Math.PI * e) * (B.f.x < A.f.x ? 1 : -1)));
      }
      out.fov = view.fov;
    } else if (s <= 10) {
      beat(clamp01((s - 6) / 4) * 4, out);
      out.fov = view.fov;
    } else {
      beat(4, A6);
      const e = clamp01(s - 10), k = smooth(e);
      // (out in a wide curve round the planet, not through it: by how far and which way)
      a.subVectors(A6.p, GOV.c);
      b.subVectors(end.p, GOV.c);
      const ra = a.length(), rb = b.length();
      a.divideScalar(ra);
      b.divideScalar(rb);
      const w = Math.acos(Math.min(1, a.dot(b))), sw = Math.sin(w);
      out.p.copy(GOV.c).addScaledVector(a, (Math.sin((1 - k) * w) / sw) * mix(ra, rb, k)).addScaledVector(b, (Math.sin(k * w) / sw) * mix(ra, rb, k));
      out.q.copy(A6.q).slerp(end.q, k);
      out.fov = view.fov;
    }
    return out;
  }
  // From the last world through the gate and on, out over GOV: w 0..1. gate(u, out): the
  // way there, laid by flight.js; it is through at w = AT.
  const AT = 0.46, through = GATE.n.clone().negate();
  function cross(w, gate, out) {
    beat(0, A6);
    const L = GATE.c.distanceTo(A6.p);
    if (w <= AT) {
      const e = w / AT, g = e * e * (1.45 - 0.45 * e);
      gate(g, out.p);
      gate(Math.min(1, g + 0.02), a);
      if (g > 0.97) a.copy(out.p).add(through);
      lookQ(a.sub(out.p).normalize(), UP, out.q);
    } else {
      const e = (w - AT) / (1 - AT), g = 1 - Math.pow(1 - e, 2.3);
      // (in along the line of the dawn, over the night side)
      a.copy(through).multiplyScalar(L * 1.1);
      b.set(0, 0, -1).applyQuaternion(A6.q).multiplyScalar(L * 0.22).addScaledVector(through, L * 0.5);
      herm(GATE.c, a, A6.p, b, g, out.p);
      lookQ(through, UP, T.q);
      out.q.copy(T.q).slerp(A6.q, ramp(e, 0.12, 0.94));
    }
    out.fov = view.fov + 34 * Math.sin(Math.PI * clamp01(w)) ** 1.5;
    return out;
  }
  // points of the road, for what must be kept off it, and the hoops of its years
  function road(each) {
    const o = spot(), pts = [];
    for (let i = 1; i <= 5 * each; i++) pts.push(pose(i / each, o).p.clone());
    return pts;
  }
  function yearHoops() {
    const o = spot(), o2 = spot(), list = [];
    for (let y = 1; y < 13; y++) {
      const i = y < 2 ? 0 : y < 3 ? 1 : y < 12 ? 2 : 3;
      if (YEARS.includes(y)) continue; // (its ring is there)
      const e = (y - YEARS[i]) / (YEARS[i + 1] - YEARS[i]), A = K[i + 1], B = K[i + 2], L = A.p.distanceTo(B.p);
      herm(A.p, a.copy(A.f).multiplyScalar(L), B.p, b.copy(B.f).multiplyScalar(L), e, o.p);
      herm(A.p, a, B.p, b, Math.min(1, e + 0.02), o2.p);
      list.push({ p: o.p.clone().addScaledVector(UP, -1.5), dir: o2.p.sub(o.p).normalize().clone(), r: 15 });
    }
    return list;
  }
  lay();
  return { lay, pose, cross, road, yearHoops, get first() { return first; }, get end() { return end; }, AT };
}
export { upAt };
