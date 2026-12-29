// The flight. The whole page goes through one space (flight-map.js: where everything is):
// the scroll flies the camera along it, from the planet the guide sets off from, down the
// road of the years, through the projects and out by the gate, round the planet of AI
// Governada and back into its shadow at the end.
//
// Over the projects it is a flight in earnest: the guide goes from world to world, one for
// each case, and into them to open its video. It is drawn over the space by
// avatar-scene.js, which reads where it is on the screen from here (guide). app.js runs all
// this with the page: how far along the voyage the scroll is, which world it has got to.
//
// It is a game, and the visitor is who flies, always: from any area of the page whatever is
// done takes the guide off (WASD, the arrows, a finger held down), and there is
// the whole of the space to fly in (flight-free.js: its places). The page waits, and is there
// again where the flight lands: at a place come to. The wheel, a flick or the space bar say
// "on", or "back": the guide is flown to the next place along the road of the voyage (drive),
// till the visitor takes the stick. Flying into a world, or asking for it once there, is
// going in. (Where the page runs on, with nothing pinned, the scroll is the page's, and the
// key "Pilotar" takes off.)
//
// On a phone it is lighter in the hand: the stick is where the thumb comes down, it slows
// into its turns, its nose is drawn to the place ahead, and let go of it glides on there and
// lands.
import * as THREE from 'three';
import { createSpace } from './flight-scene.js';
import { createVoyage, WORLDS, GATE, SUN, START, HOME, GOV, MOON, TRACK, ARENA, WIDE } from './flight-map.js';
import { createChart, createControls, wholeRoad, ringsOf, upThere, behind, SOLID } from './flight-free.js';
import { createObjects } from './flight-objects.js';
import { createAid } from './flight-aid.js';
import { VESSEL, BULK, ROOM, hullAt } from './flight-ship.js';
import { relicSpots, NEAR } from './flight-relics.js';
import { CAREER, WHOLE, PHASES } from './flight-career.js';
import { HOOP } from './flight-gate.js';
import { createPanel, createPlay, createRec, createThumb, createFire } from './flight-hud.js';
import { createDuel } from './flight-duel.js';
import { createTour } from './flight-tour.js';
import { RINGS } from './flight-surge.js';
import { WILD } from './flight-wild.js';

const V3 = THREE.Vector3;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = (x) => clamp(x, 0, 1);
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const mix = (a, b, k) => a + (b - a) * k;
const TAU = Math.PI * 2;
// A spring: o[k], pulled to where it should be, at a pace of its own (rate[k]) that never
// changes all at once: that is what makes a movement smooth. w: how fast it answers (rad/s);
// z: how soon it is still (1: straight there; less, it runs a little past, and back).
function pull(o, k, rate, to, w, z, dt) {
  const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
  for (let i = 0; i < n; i++) {
    rate[k] += (w * w * (to - o[k]) - 2 * z * w * rate[k]) * h;
    o[k] += rate[k] * h;
  }
}

const BODY = 2; // the guide's height in the space's own units
const KM = 100; // and what one of them is on the panel
const FLY = {
  cruise: 130, boost: 320, // by hand (units/s)
  turn: 1.35, climb: 1.25, // (rad/s, the stick all the way)
  dive: 1.5, lift: 0.42, rise: 1.7, // into a world, down to its clouds; up into them again, and back out (s)
  near: 3.0, // from this many radii its card is up, whichever way it goes
  sees: [1.45, 1.15], // flown at, or in sight of it at a halt, from this many times where it is best seen from (wide, tall)
  touch: 1.45, // flown into, from this many
  drive: 225, // along the road, to the next place
  far: 5.4, // out in the open, that much faster than near anything
  room: [170, 1450], // and that open it is: with the nearest place this near, and this far off
  swift: 0.72, // (and that much of it at full boost, which is as good as flat out as it is)
  stop: [0.42, 0.62], // (it is as good as there so long before it is, s, by hand and at full boost: it comes in at a pace to stop at)
  wait: 0.55, // out of the timeline, before it sets off (s)
  // by thumb, or by the leaning of the phone (let: let go of, how long till it lands, s)
  soft: { cruise: 112, boost: 250, turn: 0.95, climb: 0.66, far: 5.4, let: 2.4 },
};
// The brake: its boots go out, it flies on for a moment with nothing (cut, s), and then it is
// its hands that stop it, as fast as they push (w, rad/s: from a cruise, from flat out).
const BRAKE = { cut: 0.15, w: [6.2, 4.2] };
const STICK = 78; // the thumb's: from its middle to the rim (px)
// (a little of it does little: it is steered finely, and turns hard only at the rim)
const bend = (k) => 0.36 * k + 0.64 * k * k * k;

// places: what the page has, by its areas: see flight-free.js, createChart
export async function start({ stage, canvas, places = [], low = false, reducedData = false }) {
  // (how much it had to be made easier a moment ago, in this very tab: if by a good deal, it is made light from the start)
  let eased = 0;
  try { eased = clamp(+sessionStorage.getItem('abissal_ease') || 0, 0, 3); } catch (e) { /* private mode */ }
  const space = createSpace(canvas, { low: low || eased > 1 });
  low = space.low; // (what it is drawn with may be too little for all of it)
  const worlds = space.worlds;
  // (whatever it listens to, and has put in the page, goes with it: see drop)
  const over1 = new AbortController();
  space.signal = over1.signal;
  const hear = (n, what, f, o) => n.addEventListener(what, f, { ...o, signal: over1.signal });
  const nodes = [...stage.querySelectorAll('.project')];
  const view = { w: 1, h: 1, tall: false, fov: 50, dpr: 1, own: 1 }; // (dpr: how fine the space is made; own: the screen's)
  // (at: how many steps down it is where one stands and reads, and where one flies; wait: how long
  // all has to go well before one more is tried)
  // ease: and from there on, what else is left out of it (flight-scene.js, ease): never as long
  // as there are pixels to spare; vain: how many steps down in a row have changed nothing, because
  // it is not the drawing that takes so long; spare: how much the guide is made easier for that;
  // slow: how many of the last frames were (0..1); work: how much of one is the page's own
  const quality = {
    step: 0, scale: low ? [1.4, 1.15, 0.95, 0.95, 0.8, 0.8, 0.65, 0.5] : [2, 1.7, 1.4, 1.2, 1, 1, 0.8, 0.8, 0.65, 0.5], ease: low ? [0, 0, 0, 1, 1, 2, 2, 3] : [0, 0, 0, 0, 0, 1, 1, 2, 2, 3],
    at: [0, 0], avg: 0.016, hold: -3, wait: 7, up: false, pin: 0, work: 0, was: 0, from: 0, vain: 0, spare: 0, rest: 0, slow: 0,
  };
  // (one that is known to have little to draw with begins with less, and is given more if it can;
  // and one that had to come down to that, just now, does not go through all of it again)
  if (space.grade) quality.step = [0, 0, 3, quality.scale.length - 1][space.grade];
  if (eased) quality.step = Math.max(quality.step, quality.ease.indexOf(1));
  quality.at[0] = quality.at[1] = quality.step;

  // ---------- state ----------
  const ship = { p: START.p.clone(), v: new V3(), yaw: START.yaw, pitch: START.pitch, yawV: 0, pitchV: 0, speed: 0, thrust: 0.4, rest: 0, push: 0, lean: 0 };
  // (how fast each of those is changing; push: how hard it is speeding up, lean: how hard the
  // stick is over, -1..1)
  const pace1 = { yawV: 0, pitchV: 0, speed: 0 };
  // the camera: behind the guide (D), which it holds at (sx, sy) on the screen
  const cam = { yaw: START.yaw, pitch: START.pitch, D: 13, sx: 0, sy: -0.1, roll: 0, fov: 50, p: new V3(), q: new THREE.Quaternion(), was: new V3(), v: new V3() };
  const swing = { yaw: 0, pitch: 0, roll: 0, D: 0, sx: 0, sy: 0, fov: 0 }; // (and how fast that is going)
  const still = () => { for (const k in swing) swing[k] = 0; for (const k in pace1) pace1[k] = 0; };
  // what is looked through in the end: that camera, or the voyage's own, before and after
  const lens = { p: new V3(), q: new THREE.Quaternion(), fov: 50, pos: null, quat: null };
  lens.pos = lens.p;
  lens.quat = lens.q;
  let mode = 'wait'; // wait | auto | hand | home (landing, from that) | dive | inside | rise
  let leg = null; // the autopilot's flight: { i, c0..c3, T, t, m0, s1 }
  let dest = 0; // the world it is at, or on its way to
  let near = -1; // the one whose card is up
  let waited = 0;
  let settled = 0; // how long at a world (its drift eases in)
  let boostT = 0, shake = 0, flash = 0, heat = 0, rush = 0, dim = 1;
  // The clouds of a world, gone through on the way in and out: whose, how thick they are about
  // us, how far they have parted ahead, how far of them has gone by. One lot of them from
  // above the ground to low over it: what is changed behind them is not seen to change.
  const cloud = { i: 0, k: 0, part: 0, run: 0 };
  let show = null; // going in or out: { i, t, ... }
  let warp = 0, s = 0, lastIndex = -1, shown = false;
  let born = 0; // the space itself, coming up out of the dark
  let clock = 0, half = false, awayMax = 0;
  const visited = new Set();
  // Where the story has got to: the places of the page that have been seen (by their order in it),
  // the last of them, and the one it goes on at, which is what is lit out there and in the
  // instruments: the next one after that not seen yet, or else the first that was passed over.
  // o, t: where one is now, and for how long
  const trail = { seen: new Set(), at: -1, told: false, next: null, o: null, t: 0, gate: false, door: null, step: { goal: null, k: 0 } };
  try { const [l, at] = (sessionStorage.getItem('abissal_trail') || '').split('|'); if (at) { l.split(',').forEach((k) => trail.seen.add(+k)); trail.at = +at; } } catch (e) { /* private mode */ }
  try { (sessionStorage.getItem('abissal_worlds') || '').split(',').filter(Boolean).forEach((k) => visited.add(k)); } catch (e) { /* private mode */ }

  // what avatar-scene.js draws the guide by (px on the screen, its feet at y)
  const guide = { on: false, x: 0, y: 0, h: 150, yaw: Math.PI, tilt: 0.3, roll: 0, spin: 0, fly: 0, thrust: 0.4, rest: 0, look: null, bump: 0, touch: 0, light: new V3(0, 1, 0), wind: 0, sway: null, give: 0, turn: 0, wx: 0, wy: 0, gaze: { k: 0, yaw: 0, pitch: 0 }, spot: { x: 0, y: 0, h: 150, yaw: Math.PI } };

  // (stopping itself with its hands: see stepBrake)
  guide.brake = { on: false, k: 0, jet: 0, load: 0, n: 0, x: 0, y: 0, z: -1 };

  const sfx = (id, o) => { if (window.abissalAudio) window.abissalAudio.play(id, o); };

  // ---------- geometry ----------
  const UP = new V3(0, 1, 0);
  // (headings are in a frame of their own: G, from the sky's to that. It is the sky's, but for
  // who flies low over a planet, where up is away from that: see reframe)
  const G = new THREE.Quaternion(), Gi = new THREE.Quaternion(), upG = UP.clone(), loc = new V3();
  let tipped = false;
  const aim = (yaw, pitch, out) => { out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)); return tipped ? out.applyQuaternion(G) : out; };
  const local = (d) => (tipped ? loc.copy(d).applyQuaternion(Gi) : d);
  const yawOf = (d) => { const v = local(d); return Math.atan2(v.x, -v.z); };
  const pitchOf = (d) => { const v = local(d); return Math.atan2(v.y, Math.hypot(v.x, v.z)); };
  const eul = new THREE.Euler(0, 0, 0, 'YXZ');
  const face = (yaw, pitch, roll, q) => { q.setFromEuler(eul.set(pitch, -yaw, roll)); return tipped ? q.premultiply(G) : q; };
  const F = new V3(), R = new V3(), U = new V3(), a = new V3(), b = new V3(), c = new V3();
  function basis(yaw, pitch) {
    aim(yaw, pitch, F);
    R.crossVectors(F, upG).normalize();
    U.crossVectors(R, F);
  }
  // Up is that way now: the ship and the camera go on looking where they did (what the
  // camera leans by it is its roll, which rights itself).
  const upN = new V3(), fN = new V3(), offN = new V3(), qN = new THREE.Quaternion();
  function reframe(up) {
    if (up.dot(upG) > 1 - 1e-10) return;
    aim(ship.yaw, ship.pitch, fN);
    face(cam.yaw, cam.pitch, cam.roll, qN);
    basis(cam.yaw, cam.pitch);
    const th = tanV(cam.fov), ta = th * (view.w / view.h);
    offN.copy(R).multiplyScalar(cam.sx * ta).addScaledVector(U, cam.sy * th);
    upG.copy(up);
    tipped = up.y < 1 - 1e-9;
    if (tipped) G.setFromUnitVectors(UP, up); else G.identity();
    Gi.copy(G).invert();
    ship.yaw = yawOf(fN);
    ship.pitch = pitchOf(fN);
    if (tipped) qN.premultiply(Gi);
    eul.setFromQuaternion(qN);
    cam.yaw = -eul.y;
    cam.pitch = eul.x;
    cam.roll = eul.z;
    // (and the guide where it was in the view)
    basis(cam.yaw, cam.pitch);
    cam.sx = offN.dot(R) / ta;
    cam.sy = offN.dot(U) / th;
  }
  const tanV = (fov = view.fov) => Math.tan((fov * Math.PI) / 360);
  // a world, looked at from its best side: the camera there, and where the guide hangs in it
  const cardTop = [], cardEnd = []; // (px; on a phone each world's card is under it, else at its left: resize)
  // Come to by hand, it is not taken round to that side: it hangs where it came to a stop (p),
  // or, come from afar, on the side it came from. { i, yaw, pitch, p }: see moor
  let berth = null;
  function slot(i, drift, out) {
    const W = WORLDS[i], k = view.tall ? 1 : 0, B = berth && berth.i === i ? berth : null;
    const yaw = (B ? B.yaw : W.az) + 0.05 * Math.sin(clock * 0.13 + i) * drift, pitch = (B ? B.pitch : W.el) + 0.025 * Math.sin(clock * 0.1 + i * 2) * drift;
    basis(yaw, pitch);
    const th = tanV(), ta = th * (view.w / view.h), d = W.d[k] * W.r;
    const S = out || {};
    S.yaw = yaw;
    S.pitch = pitch;
    S.D = view.tall ? 13 : 14;
    [S.sx, S.sy] = view.tall ? [0, -0.11] : [-0.19, -0.16];
    // (its feet clear of the card)
    // (at its left, clear of that: a little farther over, or over it where it goes on under the guide)
    const own = BODY / 2 / th / S.D, clear = cardEnd[i] ? (2 * (cardEnd[i] + 16 + 0.36 * own * view.h)) / view.w - 1 : -1;
    if (!view.tall && clear < -0.06) S.sx = Math.max(S.sx, clear);
    else if (cardTop[i]) S.sy = clamp(1 - (2 * (cardTop[i] - 14)) / view.h + own, S.sy, 0.2);
    // (as large as it is, on a narrow screen it goes farther over: beside the guide, not behind it)
    const across = view.tall ? W.at[k][0] : Math.max(W.at[k][0], S.sx + (Math.tan(Math.asin(1 / W.d[k])) + 0.045) / ta);
    S.aside = Math.atan(across * ta); // (so far off the middle of the view it is, once there)
    S.cam = (S.cam || new V3()).copy(W.c).addScaledVector(F, -d).addScaledVector(R, -across * ta * d).addScaledVector(U, -W.at[k][1] * th * d);
    S.p = (S.p || new V3()).copy(S.cam).addScaledVector(F, S.D).addScaledVector(R, S.sx * ta * S.D).addScaledVector(U, S.sy * th * S.D);
    if (B && B.p) {
      S.p.copy(B.p);
      S.cam.copy(B.p).addScaledVector(F, -S.D).addScaledVector(R, -S.sx * ta * S.D).addScaledVector(U, -S.sy * th * S.D);
    }
    return S;
  }
  // the camera, from where the guide is and where on the screen it holds it
  function frameCam() {
    basis(cam.yaw, cam.pitch);
    const th = tanV(cam.fov), ta = th * (view.w / view.h);
    cam.p.copy(ship.p).addScaledVector(F, -cam.D).addScaledVector(R, -cam.sx * ta * cam.D).addScaledVector(U, -cam.sy * th * cam.D);
    face(cam.yaw, cam.pitch, cam.roll, cam.q);
  }

  // ---------- the autopilot ----------
  const bez = (L, s, out) => {
    const u = 1 - s;
    return out.set(0, 0, 0).addScaledVector(L.c0, u * u * u).addScaledVector(L.c1, 3 * u * u * s).addScaledVector(L.c2, 3 * u * s * s).addScaledVector(L.c3, s * s * s);
  };
  // A curve from here to there that keeps clear of the worlds on the way.
  const round = [...worlds.map((W) => ({ c: W.c, keep: W.r * W.reach + 10 })), { c: HOME.c, keep: HOME.r * 1.12 }, { c: GOV.c, keep: GOV.r * 1.12 }];
  function curve(p0, d0, p1, d1) {
    const L = p0.distanceTo(p1);
    const C = { c0: p0.clone(), c1: p0.clone().addScaledVector(d0, L * 0.34), c2: p1.clone().addScaledVector(d1, -L * 0.34), c3: p1.clone(), L };
    for (let n = 0; n < 10; n++) {
      let ok = true;
      for (let k = 2; k < 23; k++) {
        const s = k / 24;
        bez(C, s, a);
        for (const W of round) {
          const keep = W.keep, d = b.subVectors(a, W.c).length();
          if (d >= keep) continue;
          ok = false;
          b.multiplyScalar(((keep - d) / d) * 0.9);
          C.c1.addScaledVector(b, 1 - s);
          C.c2.addScaledVector(b, s);
        }
      }
      if (ok) break;
    }
    return C;
  }
  function plan(i) {
    const S = slot(i, 0);
    aim(S.yaw, S.pitch, c);
    const way = new V3().subVectors(S.p, ship.p), L = way.length();
    way.normalize();
    // setting off: on the way it is already going, or, from rest, off to the side of the
    // world in front of it
    const d0 = new V3();
    if (ship.speed > 25) d0.copy(ship.v).normalize();
    else {
      d0.copy(way);
      for (const W of worlds) {
        a.subVectors(ship.p, W.c);
        const d = a.length();
        if (d < W.r * 6) d0.addScaledVector(a.normalize(), 0.5 * (1 - d / (W.r * 6)));
      }
      d0.normalize();
    }
    const C = curve(ship.p, d0, S.p, c.clone());
    C.i = i;
    C.t = 0;
    C.T = L < 40 ? 1.1 : clamp(1.7 + L / 690, 1.8, 6);
    // (at the pace it was going: come at fast, it is sooner there)
    const go = 3 * Math.max(1, C.c0.distanceTo(C.c1));
    if (ship.speed > 25) C.T = Math.max(0.85, Math.min(C.T, (2.6 * go) / ship.speed));
    C.m0 = clamp((ship.speed * C.T) / go, 0, 2.6);
    return C;
  }
  function goTo(i, quiet, from = null) {
    if (mode === 'dive' || mode === 'inside' || mode === 'rise') return;
    i = clamp(i, 0, worlds.length - 1);
    if (mode === 'auto' && dest === i) return;
    berth = from;
    reframe(UP);
    dest = i;
    leg = plan(i);
    mode = 'auto';
    settled = 0;
    hold = null;
    if (!quiet && leg.L > 60) sfx('jet-burst');
    // (from out of its own flight: the way there lit, as down to a place)
    leg.lit = !!from && leg.L > 120;
    if (leg.lit) { const l = leg; aid3.lay((u, o) => bez(l, clamp01(gone(l, u)), o), UP); }
    say();
  }
  // there already, with no flight (come at from below, or back from the other end)
  function place(i, kept) {
    if (!kept) berth = null;
    reframe(UP);
    dest = i;
    leg = null;
    mode = 'auto';
    const S = slot(i, 0);
    ship.p.copy(S.p);
    ship.v.set(0, 0, 0);
    ship.speed = 0;
    Object.assign(cam, { yaw: S.yaw, pitch: S.pitch, D: S.D, sx: S.sx, sy: S.sy, fov: view.fov, roll: 0 });
    still();
    ship.yaw = S.yaw;
    ship.pitch = S.pitch;
    ship.yawV = ship.pitchV = 0;
    ship.rest = 1;
    settled = 1;
    frameCam();
    cam.was.copy(cam.p);
    say();
  }
  function reset() {
    berth = null;
    reframe(UP);
    mode = 'wait';
    waited = 0;
    leg = null;
    dest = 0;
    ship.p.copy(START.p);
    ship.v.set(0, 0, 0);
    Object.assign(ship, { yaw: START.yaw, pitch: START.pitch, speed: 0, rest: 0, yawV: 0, pitchV: 0 });
    Object.assign(cam, { yaw: START.yaw, pitch: START.pitch, D: 13, sx: 0, sy: -0.1, fov: view.fov, roll: 0 });
    still();
    frameCam();
    cam.was.copy(cam.p);
    say();
  }

  // it looks where it goes: a turn toward (yaw, pitch) at this rate, remembered as a swing
  const turnV = { yaw: 0, pitch: 0 };
  function head(yaw, pitch, k, dt) {
    turnV.yaw = ship.yawV;
    turnV.pitch = ship.pitchV;
    pull(ship, 'yaw', turnV, ship.yaw + wrapPi(yaw - ship.yaw), 2 * k, 1, dt);
    pull(ship, 'pitch', turnV, pitch, 2 * k, 1, dt);
    ship.yawV = turnV.yaw;
    ship.pitchV = turnV.pitch;
  }
  // and the camera comes round after it
  function pan(yaw, pitch, k, dt) {
    pull(cam, 'yaw', swing, cam.yaw + wrapPi(yaw - cam.yaw), 2 * k, 1, dt);
    pull(cam, 'pitch', swing, pitch, 2 * k, 1, dt);
  }

  const S0 = {}, S1 = {};
  const gone = (l, u) => l.m0 * u * (u * (u - 2) + 1) + u * u * (3 - 2 * u); // (how far along it is at u)
  function stepAuto(dt) {
    const still = !leg;
    settled = still ? settled + dt : 0;
    const S = slot(dest, still ? smooth(settled / 4) : 0, S0);
    if (leg) {
      leg.t = Math.min(leg.T, leg.t + dt);
      const u = leg.t / leg.T, s = gone(leg, u);
      a.copy(ship.p);
      bez(leg, clamp01(s), ship.p);
      if (dt > 1e-4) ship.v.subVectors(ship.p, a).divideScalar(dt);
      ship.speed = ship.v.length();
      const go = smooth(ship.speed / 45), late = ramp(u, 0.62, 1);
      const yaw = go > 0.02 ? yawOf(ship.v) : S.yaw, pitch = go > 0.02 ? pitchOf(ship.v) : S.pitch;
      head(mixAngle(S.yaw, yaw, go * (1 - late)), mix(S.pitch, pitch, go * (1 - late)), 7, dt);
      // (the camera comes round after it, and is on the world as it gets there)
      const k = mix(3.4, 5.5, late);
      pan(mixAngle(yaw, S.yaw, Math.max(late, 1 - go)), mix(pitch, S.pitch, Math.max(late, 1 - go)), k, dt);
      const fast = clamp01(ship.speed / 340);
      ease(mix(12, 15, fast), late * S.sx, mix(-0.12, S.sy, late), 4, dt);
      pull(cam, 'fov', swing, view.fov + (leg.first ? 0 : 17 * fast), 8, 1, dt); // (coming in, the lens stays as it is: opening, it had the far worlds shrink and grow again)
      ship.thrust = 0.55 + 0.85 * fast;
      if (u >= 1) {
        const lit = leg.lit;
        leg = null;
        ship.v.set(0, 0, 0);
        if (lit) say();
      }
    } else if (berth && berth.p) {
      // (what it had of a way on, let run out: nothing is begun)
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, w = berth.w, W = WORLDS[dest];
      for (let i = 0; i < n; i++) {
        ship.v.addScaledVector(a.subVectors(S.p, ship.p), w * w * h).addScaledVector(ship.v, -2 * w * h);
        ship.p.addScaledVector(ship.v, h);
      }
      const d = a.subVectors(ship.p, W.c).length(), keep = W.r * 1.3;
      if (d < keep) {
        ship.p.copy(W.c).addScaledVector(a.divideScalar(d), keep);
        const into = ship.v.dot(a);
        if (into < 0) ship.v.addScaledVector(a, -into);
      }
      ship.speed = ship.v.length();
      head(S.yaw, S.pitch, 1.1, dt);
      pan(S.yaw, S.pitch, 1.1, dt);
      ease(S.D, S.sx, S.sy, 1.1, dt);
      pull(cam, 'fov', swing, view.fov, 2.2, 1, dt);
      ship.thrust += (0.42 - ship.thrust) * damp(2, dt);
    } else {
      const k = damp(5, dt);
      ship.p.lerp(S.p, Math.max(k, smooth(settled / 1.5)));
      ship.speed *= 1 - damp(4, dt);
      head(S.yaw, S.pitch, 3, dt);
      pan(S.yaw, S.pitch, 5, dt);
      ease(S.D, S.sx, S.sy, 5, dt);
      pull(cam, 'fov', swing, view.fov, 10, 1, dt);
      ship.thrust += (0.42 - ship.thrust) * damp(3, dt);
    }
  }
  const mixAngle = (x, y, k) => x + wrapPi(y - x) * k;
  // By a world, and nobody flying: it stays there. From within its zone it glides to a stop
  // with the pace it has, wherever that is, and the view comes round a little, if that is
  // all it takes to have the world in it (clear of its card). From farther off it flies on, straight there.
  const CALM = 1.7, LONG = 1.15; // (rad/s: how soon it is still; and at the longest)
  const best = (i) => WORLDS[i].d[view.tall ? 1 : 0]; // (its radii: where it is best seen from)
  const zone0 = (i) => Math.max(FLY.near, best(i) * 1.08), zone = (i) => Math.max(zone0(i), best(i) * FLY.sees[view.tall ? 1 : 0]);
  const IN_VIEW = [[0.08, 0.66, -0.25, 0.3], [-0.5, 0.5, 0.05, 0.5]]; // (x, y: where its middle may be, on a wide screen and a tall one)
  // (asked for: brought there by a course, it is to be looking at it)
  function moor(i, asked) {
    const W = WORLDS[i], d = ship.p.distanceTo(W.c);
    reframe(UP);
    // (so it is where it was flown at with the key down, and too slow to glide all the way)
    const short = bound.by && bound.by.world === W && d > best(i) * W.r * 1.3 && ship.v.length() < (d - best(i) * W.r) * 0.9;
    if (asked || short || d > zone(i) * W.r + 45) {
      // (straight on along the line it is on, and turned aside from the world only as far as it is
      // to be seen there: large as it is, to its side it would be a long way round)
      const aside = slot(i, 0).aside;
      a.subVectors(W.c, ship.p);
      goTo(i, false, { i, yaw: wrapPi(yawOf(a) - aside), pitch: clamp(pitchOf(a), -0.6, 0.6), p: null });
      return;
    }
    // (on along the way it has, as far as its pace takes it; the world ahead, up to where it is
    // best seen from, the harder on the brake the less room there is, or gliding on a little
    // longer; in there already, up to it and no farther, on this side of it)
    const pace = ship.v.length(), side = W.r * 1.95 + 6, from = best(i) * W.r;
    let way = pace / CALM;
    if (pace > 1) {
      b.copy(ship.v).divideScalar(pace);
      const m = a.subVectors(ship.p, W.c).dot(b), far = d > from, q = m * m - a.lengthSq() + (far ? from * from : side * side);
      if (m < 0 && q > 0) way = clamp(-m - Math.sqrt(q), pace / 4, far ? pace / LONG : way);
    }
    const B = { i, yaw: cam.yaw, pitch: clamp(cam.pitch, -0.7, 0.7), p: ship.p.clone().addScaledVector(ship.v, way / Math.max(pace, 1)), w: clamp(pace / Math.max(way, 1), LONG, 4) };
    // (nor nearer than it takes to see it)
    a.subVectors(B.p, W.c);
    const least = clamp(d, W.r * 1.5, side), off = a.length();
    if (off < least) B.p.addScaledVector(a.divideScalar(Math.max(off, 1e-3)), least - off);
    const [x0, x1, y0, y1] = IN_VIEW[view.tall ? 1 : 0], th = tanV(), hx = Math.atan(th * (view.w / view.h)), hy = Math.atan(th);
    for (let n = 0; n < 4; n++) {
      aim(B.yaw, B.pitch, F);
      a.copy(B.p).addScaledVector(F, view.tall ? -13 : -14);
      b.subVectors(W.c, a);
      // (beside the guide, not behind it: the nearer, the farther over)
      const dy = wrapPi(yawOf(b) - B.yaw), dp = pitchOf(b) - B.pitch, ta = Math.tan(hx);
      const lo = view.tall ? x0 * hx : Math.max(x0 * hx, Math.atan(Math.min(0.56 * ta, W.r / b.length() + 0.07 - 0.15 * ta)));
      B.yaw = wrapPi(B.yaw + dy - clamp(dy, lo, x1 * hx));
      B.pitch = clamp(B.pitch + dp - clamp(dp, y0 * hy, y1 * hy), -0.9, 0.9);
    }
    // (gone by it: the view is not taken round to it, its pointer says where it is)
    if (Math.hypot(wrapPi(B.yaw - cam.yaw), B.pitch - cam.pitch) > 0.9) { B.yaw = cam.yaw; B.pitch = clamp(cam.pitch, -0.7, 0.7); }
    berth = B;
    dest = i;
    leg = null;
    mode = 'auto';
    settled = 0;
    hold = null;
    say();
  }
  function ease(D, sx, sy, k, dt) {
    pull(cam, 'D', swing, D, 2 * k, 1, dt);
    pull(cam, 'sx', swing, sx, 2 * k, 1, dt);
    pull(cam, 'sy', swing, sy, 2 * k, 1, dt);
  }

  // ---------- the brake ----------
  // k: how far it is in it (sprung: its arms are thrown out, and settle); load: how much there
  // is to stop, which it braces itself for; jet: how hard they push, which held still is only as much as
  // keeps it there; side: the way it comes round, s that, eased; n: one more each time they light
  const brk = { on: false, k: 0, v: { k: 0 }, jet: 0, load: 0, side: 1, s: 1, t: 9, n: 0, from: 0, lit: false };
  function stepBrake(dt, on) {
    const B = brk;
    if (on && !B.on) {
      Object.assign(B, { t: 0, from: ship.speed, lit: false });
      // (round to the side it is turning to; or, straight on, to the other one than last time;
      // by a world, so that the world stays on the right: its title and card are on the left)
      B.side = near >= 0 ? -1 : Math.abs(ship.lean) > 0.2 ? Math.sign(ship.lean) : -B.side;
      if (B.k < 0.05) B.s = B.side;
    }
    B.on = on;
    B.t += dt;
    B.s += (B.side - B.s) * damp(7, dt);
    pull(B, 'k', B.v, on ? 1 : 0, on ? 13 : 8, on ? 0.7 : 1, dt);
    const burn = on && B.t > BRAKE.cut, load = on ? ramp(ship.speed, 2, 74) : 0;
    if (burn && !B.lit) {
      B.lit = true;
      B.n++;
      const hit = ramp(B.from, 20, 300);
      shake = Math.max(shake, 0.12 + 0.4 * hit);
      body.v.give += 1.6 * hit;
      sfx('palm-brake', { gain: 0.35 + 0.65 * hit });
    }
    // (nothing pushes it any more, and then its hands do, back: its feet fly on ahead)
    if (on && B.t < 0.32) body.v.tilt -= ramp(B.from, 20, 200) * (B.t < BRAKE.cut ? 24 : 15) * dt;
    B.load += (load - B.load) * damp(load > B.load ? 28 : 7, dt);
    const jet = burn ? 0.38 + 0.62 * B.load : 0;
    B.jet += (jet - B.jet) * damp(jet > B.jet ? 28 : 11, dt);
    if (burn && B.load > 0.02) shake = Math.max(shake, 0.09 * B.load);
  }

  // ---------- looking round ----------
  // Stopped out there with nobody at the stick, it looks where the mouse is: its head goes round
  // to that, as far as a neck turns (and the shoulders a little with it), and the camera comes
  // after it, part of the way: what it looks at is seen from another side, and so is it. Off
  // again, the body turns into that view, and flies on toward what is in the middle of it.
  //   yaw, up, down: how far a neck goes (rad); share, lift: how much of that the camera goes
  //   round, and up or down; z: how far off, from the camera, what is pointed at is held to be
  const GAZE = { yaw: 1.2, up: 0.62, down: 0.5, share: 0.4, lift: 0.3, z: 40 };
  // (has: there is a mouse, at x, y; live: moved since it stopped; k: how far it is in it; yaw,
  // pitch: how far its head is round; cy, cp: and the camera; to: what the body turns to, off)
  const gaze = { has: false, live: false, x: 0, y: 0, k: 0, yaw: 0, pitch: 0, cy: 0, cp: 0, v: { k: 0, yaw: 0, pitch: 0, cy: 0, cp: 0 }, to: null };
  // (as far as it goes, and not into it as if there were a wall)
  const bent = (x, most) => { const l = most * 0.72, d = Math.abs(x); return d <= l ? x : Math.sign(x) * (l + (most - l) * Math.tanh((d - l) / (most - l))); };
  const seenAt = (e) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    if (gaze.has && Math.hypot(e.clientX - gaze.x, e.clientY - gaze.y) < 3) return;
    gaze.has = gaze.live = true;
    gaze.x = e.clientX;
    gaze.y = e.clientY;
  };
  // calm: there is nothing else for it to do; go: it is off
  function stepGaze(dt, calm, go) {
    const Z = gaze, V = Z.v;
    if (go) {
      // (not only the way it was looking: to that very thing)
      if (Z.live && Math.hypot(Z.cy, Z.cp) > 0.03) {
        into(Z.x, Z.y, 700, u1).sub(ship.p);
        Z.to = { yaw: ship.yaw + clamp(wrapPi(yawOf(u1) - ship.yaw), -1.1, 1.1), pitch: clamp(pitchOf(u1), -0.7, 0.7), t: 0 };
        yoke.free = true;
      }
      Z.live = false;
    }
    const on = calm && Z.live && Z.has;
    let yaw = 0, pitch = 0, cy = 0, cp = 0;
    if (on) {
      const th = tanV(cam.fov), ta = th * (view.w / view.h), z = GAZE.z - cam.D;
      const x = clamp((Z.x / view.w) * 2 - 1, -1, 1) * ta * GAZE.z - cam.sx * ta * cam.D, y = clamp(1 - (Z.y / view.h) * 2, -1, 1) * th * GAZE.z - cam.sy * th * cam.D - BODY * 0.3;
      const rx = Math.atan2(x, z), ry = Math.atan2(y, Math.hypot(x, z));
      // (from where the camera has got to by now: it stays on that, while the view goes round)
      yaw = bent(wrapPi(cam.yaw - ship.yaw) + rx, GAZE.yaw);
      pitch = cam.pitch - ship.pitch + ry;
      pitch = bent(pitch, pitch > 0 ? GAZE.up : GAZE.down);
      cy = bent(rx / (1 - GAZE.share), GAZE.yaw) * GAZE.share;
      cp = bent(ry / (1 - GAZE.lift), ry > 0 ? GAZE.up : GAZE.down) * GAZE.lift;
    }
    // (the head first, and what it sees after that)
    pull(Z, 'k', V, on ? 1 : 0, on ? 6 : 9, 1, dt);
    pull(Z, 'yaw', V, yaw, 9, 0.9, dt);
    pull(Z, 'pitch', V, pitch, 9, 0.9, dt);
    if (Z.to) {
      const T = Z.to, dy = wrapPi(T.yaw - ship.yaw), dp = T.pitch - ship.pitch;
      T.t += dt;
      // (the view stays as it is while the body comes round into it)
      Z.cy = dy;
      Z.cp = dp;
      V.cy = V.cp = 0;
      if (T.t > 1.6 || Math.hypot(dy, dp) < 0.012 || !go) Z.to = null;
    } else {
      pull(Z, 'cy', V, cy, 2.9, 1, dt);
      pull(Z, 'cp', V, cp, 2.9, 1, dt);
    }
  }

  // ---------- by hand ----------
  const key = { left: 0, right: 0, up: 0, down: 0, go: 0, brake: 0, boost: 0 };
  // The mouse, moved in the air, is the stick, with nothing held down: where it points is where it
  // goes (and W, that it goes). One that only lies there, at the edge of the screen say, steers
  // nothing: not till it is moved; and no more once the keys do it, or it has lain there for long.
  //   on, k: whether it has the stick, and how far; far: how far it was moved, of late (px);
  //   still: since then (s); over: on something of the page's; free: as high or low as it was
  //   pointed it stays; level: since the keys last said up or down (s); rx, ry, tx, ty: which
  //   way the keys are held, and for how long; carve: how long it has been hard over
  // And there is no cursor out there (style.css, is-flying): the sight goes where that would be.
  //   live, a: whether the mouse has the sight, and how far; went: how far it was moved, for that;
  //   at: when it last was, anywhere
  const yoke = { has: false, x: 0, y: 0, on: false, k: 0, live: false, a: 0, went: 0, at: -9, far: 0, still: 9, over: false, free: false, level: 9, rx: 0, ry: 0, tx: 0, ty: 0, carve: 0, used: 0, told: 0, lost: 0, off: 0, against: 0, dir: new V3() };
  let hold = null; // the finger held down: { x, y, id, touch, x0, y0: where its stick is }
  let soft = false; // flown by touch
  const stick = { x: 0, y: 0 };
  // (game: it is one, here; long: the place the page is at is longer than the screen, and
  // has its own scroll)
  let game = false, long = false;
  let course = null; // to the next place, by itself: { to, dir, pts, k: the one it heads for, t }
  let road = [START.p, ...WORLDS.map((w) => w.c), GATE.c];
  // (k, page: how far it is the flight's, and the page gone; here: the place the page is at;
  // near: the one it has come to; start: the one it set off from, till it has left that; face:
  // the world it set off in front of)
  const out = { k: 0, page: 0, t: 0, d: 0, side: 0, idle: 0, moved: false, here: null, near: null, start: null, dock: 0, sync: 0, pulled: false, from: 0, calm: 0, face: -1, away: 0, low: 1, hand: 0, seen: 0, lapse: 0, set: null, p0: new V3() };
  const abroad = () => mode === 'hand' || mode === 'home';
  const roams = () => mode === 'hand' || (mode === 'home' && !landing.late);
  // What it has found out there (flight-relics.js), by its key: has; how long ago it last
  // thrust (dash) and till it can again (rest); how full the lance is (charge) and where that
  // has got to (hop); the nearest of those still to be found, and till that is next heard (near,
  // ping); what its card says, and for how long yet (card: { i, k }); told: what there is to
  // look for has been said
  const relics = space.relics, gifts = { has: new Set(), dash: 9, rest: 0, charge: 0, hop: null, near: null, ping: 0, card: null, told: 0, guard: 9, two: 0, whole: false };
  try { (sessionStorage.getItem('abissal_relics') || '').split(',').forEach((k) => { const C = relics.cores.find((o) => o.key === k && !o.special); if (C) { C.got = true; gifts.has.add(k); } }); } catch (e) { /* private mode */ }
  // The core for its chest (flight-nova.js; none of the five): has; by: who is holding it, held:
  // for how long (s); k: how far it is loaded, 0..1, full: for how long it has been all of it;
  // go: since it went off, rest: till it can again; stop: held still, for the blow; face, near,
  // wide: how far round to us it is, how near we are, how far its arms are thrown open
  // off: how far it has been pushed from us by that (loading it, and as it goes off), off0: as the
  // camera last had it, u: how fast it is being thrown; back, hold: how much of its pose is
  // that, and then its catching itself on its boots
  const nova = { off: 0, off0: 0, u: 0, back: 0, hold: 0, has: false, by: new Set(), held: 0, k: 0, full: 0, go: 99, rest: 0, stop: 0, face: 0, near: 0, wide: 0, v: { face: 0, near: 0, wide: 0, back: 0, hold: 0 }, side: 1, phase: -1, no: 0, ready: 0, asked: false, still: false, let: -9, ear: 0, seen: 0, c: new V3(), x: 0, y: 0 };
  try { nova.has = sessionStorage.getItem('abissal_core') === '1'; } catch (e) { /* private mode */ }
  // (and that is not out there to be found till all the rings of the training track have been
  // flown through: flight-track.js. As far as that has been got with is kept, for the visit)
  const BLOOM = 2.5, line2 = new V3(), u2 = new V3(); // (how long the cradle takes, till the core is there to be taken)
  const track = space.track, core1 = relics.cores.find((C) => C.special), trained = { said: false };
  core1.got = nova.has;
  try { track.set(nova.has, nova.has, (sessionStorage.getItem('abissal_track') || '').split(',').filter(Boolean).map(Number)); } catch (e) { track.set(nova.has, nova.has); }
  core1.hid = !track.all;
  if (gifts.has.size) gifts.told = 1;
  const got = (k) => (k === 'core' ? nova.has : gifts.has.has(k)), lure = { core: true, d: 0, c: new V3() };
  // The weather (flight-weather.js), and what it has made of the guide: has, by its key. arc: till
  // it next reaches out by itself; turn: how far round to its front the view has gone, to see
  // it change (side: which way; cut: sent back); wind: what it is carried along by; jolt: till
  // it is next shaken; booms: the thunder still on its way; said: the regions told of
  const weather = space.weather, evo = { has: new Set(), arc: 0, turn: 0, v: { turn: 0 }, side: 1, cut: false, wind: new V3(), jolt: 0, booms: [], said: new Set(), ping: 0, grain: 0 };
  try { (sessionStorage.getItem('abissal_evo') || '').split(',').forEach((k) => { const Z = weather.zones.find((o) => o.key === k); if (Z) { Z.got = true; evo.has.add(k); evo.said.add(k); } }); } catch (e) { /* private mode */ }
  const grown = (k) => evo.has.has(k);
  // What it has come to, on its way into its hands and onto its body: of all nine the same way, and
  // drawn with it (avatar-gain.js); here it is flown, and looked at from in front, meanwhile.
  //   sees: whether that can be drawn; it: the one there is under way, or nothing
  const VIEW = { guard: 1, thrust: 1, chain: -1, search: -1, agents: 1, gen: 1, wings: 1, neural: -1, core: 1 }; // (from which side)
  const fetch1 = { get it() { return relics.taking ? relics : weather.taking ? weather : null; }, get busy() { const o = this.it; return !!o && o.t < o.HIT; } };
  // Off, from wherever the page is: the view as it is, and the guide where it stands in it.
  function takeOff() {
    if (mode === 'hand') return true;
    if (!free() || (mode === 'home' && landing.come)) return false;
    const with1 = shown && own <= 0; // (over the projects, and on its way down, it is flying already)
    const off = aboard();
    if (off) {
      // (up off her ring, and away over her side)
      ship.yaw = cam.yaw;
      ship.pitch = 0;
      ship.speed = 0;
      still();
    } else if (mode === 'home') {
      // (taken over: on with the pace it has, the way it is looked at)
      if (landing.back || ship.rest > 0.3 || Math.abs(wrapPi(ship.yaw - cam.yaw)) > 1.2) { ship.yaw = cam.yaw; ship.pitch = clamp(cam.pitch, -0.6, 0.6); }
      ship.speed = Math.min(ship.speed, FLY.boost);
      still();
    }
    if (!with1) {
      reframe(UP);
      const p = guideSeen(new V3());
      eul.setFromQuaternion(lens.q);
      Object.assign(cam, { yaw: -eul.y, pitch: eul.x, roll: eul.z, fov: lens.fov });
      a.subVectors(p, lens.p);
      basis(cam.yaw, cam.pitch);
      const th = tanV(cam.fov);
      cam.D = Math.max(2, a.dot(F));
      cam.sx = a.dot(R) / (th * (view.w / view.h) * cam.D);
      cam.sy = a.dot(U) / (th * cam.D);
      ship.p.copy(p);
      ship.v.set(0, 0, 0);
      Object.assign(ship, { yaw: cam.yaw, pitch: cam.pitch, yawV: 0, pitchV: 0, speed: escorts ? Math.min(E.v, FLY.cruise) : 0, rest: guide.on ? guide.rest : 1 });
      still();
      frameCam();
    }
    mode = 'hand';
    bound.no = bound.by;
    bound.by = null;
    berth = null;
    leg = null;
    landing = null;
    course = null;
    Object.assign(gaze, { live: false, to: null, k: 0, yaw: 0, pitch: 0, cy: 0, cp: 0 });
    for (const k in gaze.v) gaze.v[k] = 0;
    Object.assign(yoke, { on: false, k: 0, live: false, a: 0, went: 0, far: 0, free: false, level: 9, tx: 0, ty: 0, carve: 0 });
    Object.assign(out, { t: 0, idle: 0, moved: false, pulled: false, sync: 0, side: 0, here: null, from: with1 ? 1 : 0, seen: 0, rise: 0, deck: false });
    out.p0.copy(ship.p);
    chart.settle();
    out.start = chart.nearest(ship.p);
    out.set = with1 && near >= 0 ? chart.world(near) : out.start;
    left(with1 ? near : -1);
    out.dock = chart.places.indexOf(out.start);
    // (home: where it set off from. That does not draw it back: hung about by, stopped by or gone past,
    // it is only gone down to again if asked for; till it has been a good way off, or elsewhere)
    out.home = off || out.start.world ? null : out.start;
    out.push = 0;
    if (off) {
      VESSEL.left = out.deck = true;
      Object.assign(aid, { o: null, back: false, t: 0 });
      choose(out.start);
      out.start = VESSEL;
      out.set = null;
      out.rise = 1;
      out.sync = 2.4; // (the page goes along once it is up and away)
    }
    soft = coarse.matches;
    if (soft) stickOut(true);
    if (!with1 || off) { sfx('takeoff', { gain: 0.6 }); body.crouch = 0.17; } // (it gathers itself, and springs off)
    controls.flying(true);
    if (api.onFree) api.onFree(true);
    say();
    return true;
  }
  // And down again: at that place (or, from there on, wherever the scroll is), the page as it
  // is there. Over the projects it is the autopilot that takes it on, to the world.
  let landing = null;
  function land(o, near1) {
    if (mode !== 'hand' || fight.on) return; // (nor is there anywhere to, in a fight)
    // (in the gate there is nowhere to: there, once it is out)
    if (pass) { pass.then = () => land(o, near1); return; }
    // (to a world, from another area: it is on its way there while the page gets to it, and
    // only then is it the projects' own flight)
    if (o && o.world && Math.abs(o.s - s) > 0.4 && !(course && course.late)) {
      hold = null;
      sync(o);
      course = { to: o, dir: Math.sign(o.s - s), pts: hither(o.i, []), k: 0, t: 0, late: true };
      say();
      return;
    }
    hold = null;
    ship.v.add(evo.wind);
    evo.wind.set(0, 0, 0);
    const asked = !!course;
    course = null;
    if (pilot) stickOut(false);
    if (o && !o.ship && !o.line) sync(o);
    if (o ? o.world : near1) {
      const i = o ? o.i : near1.i;
      lastIndex = i;
      moor(i, asked);
      landed();
      return;
    }
    reframe(UP);
    landing = descent(o);
    if (o && !o.ship && !o.line && api.onDown) api.onDown();
    // (to the line: no place of the page either. It is held to where that is now, and hangs there)
    if (o && o.line) note = null;
    if (o && o.line) Object.assign(landing, { s: null, line: { c: o.c.clone(), dir: o.dir.clone(), n: track.count, zone: !!o.zone }, going: o.going, yaw: 0 });
    if (o && o.ship) Object.assign(landing, { s: null, deck: true, yaw: 0.46 });
    mode = 'home';
    controls.offer(null);
    if (o) controls.live.textContent = o.line ? o.going : `Pousando: ${o.name}`;
    say();
  }
  const descent = (o) => ({ t: 0, T: 0, C: null, wait: 0, s: o ? o.s : null, name: o ? o.name : '', turn: null, yaw: 0.72, kept: false, back: false, turns: false, palms: false, down: false, late: false, come: false, deck: false, on: false, still: 0 });
  // (deck: it is the ship it comes down on, and no place of the page; on: it stands there)
  const aboard = () => mode === 'home' && !!landing && landing.on;
  function landed() {
    out.near = out.here = null;
    out.calm = 0.3; // (the page is on its way there)
    if (pilot) stickOut(false);
    controls.flying(false);
    controls.offer(null);
    choose(null); // (each marked by its own name again)
    if (api.onFree) api.onFree(false);
  }
  // The way to a world, ending on the side of it that is come from, and not round at its front.
  function hither(i, pts) {
    const W = WORLDS[i], far = W.d[view.tall ? 1 : 0] * W.r, way = pts.slice(0, -1).filter((p) => p.distanceTo(W.c) > far * 1.5);
    const end = new V3().subVectors(way.length ? way[way.length - 1] : ship.p, W.c), flat = Math.hypot(end.x, end.z);
    end.y = clamp(end.y, -0.6 * flat, 0.6 * flat);
    way.push(end.setLength(far).add(W.c));
    return way;
  }
  // On, or back, to the next place along the voyage: the wheel, a flick, the space bar. at: the
  // place the page is at. More of it on the way is a push. (true: that is taken care of)
  let ways = []; // from each place to the next one, the points of the way
  function drive(dir, at) {
    if (aboard()) { if (bay.t < 0) takeOff(); return true; }
    if (fight.on || fight.dark || shownRound()) return true;
    if (mode === 'dive' || mode === 'inside' || mode === 'rise' || (mode === 'home' && !landing.late)) return true;
    const air = mode === 'hand', all = chart.places;
    if (air && course && course.dir === dir) { boostT = Math.max(boostT, 0.9); return true; }
    let to = at + dir;
    if (air) {
      const i = all.indexOf(out.here || chart.nearest(ship.p));
      to = (i - out.dock) * dir > 0 ? i : i + dir;
    }
    if (to < 0 || to >= all.length) return true;
    if (!air) { if (!takeOff()) return false; out.dock = at; }
    const W = ways[dir > 0 ? to - 1 : to], pts = dir > 0 ? W.pts : W.back;
    let k = 0, best = 1e9;
    pts.forEach((p, i) => { const d = p.distanceTo(ship.p); if (d < best) { best = d; k = i; } });
    k = Math.min(k + 1, pts.length - 1);
    course = all[to].world ? { to: all[to], dir, pts: hither(all[to].i, pts.slice(k)), k: 0, t: 0 } : { to: all[to], dir, pts, k, t: 0 };
    say();
    return true;
  }
  // there from wherever it is, by itself: a place's mark, a link of the menu
  function visit(o) {
    if (!o || fight.on) return;
    if (o.world && near === o.i && mode === 'hand') { enter(o.i); return; }
    // (asked for on its way down somewhere else: there, then, from where it is)
    if (mode === 'home') { if (landing.s === o.s) return; takeOff(); }
    land(o);
  }
  // the stick is in the visitor's hands: all of the screen is it (on a touch screen, which
  // does not scroll meanwhile)
  let pilot = false;
  function stickOut(on) {
    pilot = on;
    document.documentElement.classList.toggle('is-pilot', on);
    if (!on) hold = null;
  }
  // the page, taken to where that is on it
  function sync(o) {
    if (out.here === o) return;
    out.here = o;
    if (api.onPlace) api.onPlace(o);
    if (o.world) lastIndex = o.i;
  }
  // The way down. It is flown, all of it, from the pace it has and the way it is going: out of
  // that in a bend, along an approach laid out for it (flight-aid.js), stopped by its hands,
  // and round to us as it stands. The view is behind it, as ever, and comes round it into the
  // one the page has from there, so that it is there as it is.
  //   seat3: where in that view it is to stand (x, y, how far off; yaw: how it faces us)
  //   end3: where that is out there      kept: that is its own place, and it is flown right to it
  const seat3 = new V3(), end3 = new V3(), up3 = new V3(), foot3 = new V3(), q3 = new THREE.Quaternion();
  const aid3 = createAid({ scene: space.scene, time: space.clock, low });
  function seatIn(x, o) {
    o.yaw = 0.72;
    if (home3(x, o)) return true;
    // (on a phone that is its corner of the screen; the contact's card it is off to bring in,
    // unless it comes in there: then it has it)
    const G = window.avatarGuide, small = O_stacked || O_tall;
    const id = x < 0.3 ? 'inicio' : x > 10.4 ? (small || (landing && landing.first) ? 'contato' : '') : x > 5.9 || (O_stacked && x < 4.6) ? 'ai-governada' : '';
    const A = id && G && G.seat ? G.seat(id) : null;
    if (!A || !(A.h > 1)) { o.set(-0.06, -0.1, 12); return false; }
    o.set((A.x / view.w) * 2 - 1, 1 - (A.y / view.h) * 2, clamp((BODY * view.h) / 2 / tanV(V.fov) / A.h, 3, 40));
    o.yaw = A.yaw;
    return true;
  }
  // (how far along it is at u: from rest to rest; and how far what it had of a way on takes it)
  const along = (u) => u * u * u * (10 + u * (6 * u - 15)), coast = (u) => u * (1 + u * u * (u * (8 - 3 * u) - 6));
  function approach(H, yaw1) {
    const from = ship.p.clone(), way = new V3().subVectors(end3, from), L = way.length(), v0 = ship.v.clone(), m = v0.length(), fw = new V3(0, 0, -1).applyQuaternion(V.q);
    way.divideScalar(Math.max(L, 1e-3));
    basis(ship.yaw, ship.pitch);
    const off = m > 20 ? -v0.dot(way) / m : 0; // (1: it is on its way away from there)
    // (just past where it is to stand, and looking on: it is pushed back there by its hands)
    H.back = L < 170 && way.dot(fw) < -0.1 && F.dot(fw) > 0.1;
    // in the way the view looks, where that is not a long way round, and down on to it
    const d1 = way.clone();
    if (!H.back) d1.lerp(fw, 0.8 * ramp(way.dot(fw), -0.55, 0.35)).addScaledVector(up3, -0.28).normalize();
    const C = { c0: from, c1: from.clone().addScaledVector(way, L * 0.3).addScaledVector(up3, m < 20 ? Math.min(6, L * 0.12) : 0), c2: end3.clone().addScaledVector(d1, -Math.min(L * 0.34, 230)), c3: end3.clone() };
    if (!H.back && off > -0.2) C.c1.addScaledVector(R, (Math.abs(ship.lean) > 0.2 ? Math.sign(ship.lean) : Math.sign(way.dot(R)) || 1) * ramp(off, -0.2, 0.7) * clamp(L * 0.35, 10, 140));
    const turn = Math.abs(wrapPi(yaw1 - cam.yaw));
    H.T = Math.max(clamp(1.5 + Math.min(L, 1100) / 430 + Math.max(0, L - 1100) / 1000 + m / 900 + 0.8 * Math.max(0, off), 1.7, 7), 1.4 + 0.68 * turn);
    H.lead = mix(0.42, 0.2, clamp01(turn / 2.4));
    H.turns = !H.back && off > 0.4 && m > 60;
    H.path = (u, o) => bez(C, along(u), o).addScaledVector(v0, H.T * coast(u));
    // (a short way: we need not turn after it, only round to where we are to look)
    H.calm = H.back ? 1 : (1 - ramp(L, 160, 420)) * (1 - ramp(turn, 0.6, 1.4));
    // round whatever stands in the way (what it is in the middle of, only once it is out of it)
    const stand = [...round, { c: MOON.c, keep: MOON.r * 1.35 }, { c: GATE.c, keep: GATE.r * 1.4 }, ...chart.places.filter((o) => !o.world).map((o) => ({ c: o.c, keep: Math.min(o.r * 0.95 + (H.back ? 12 : 5), o.c.distanceTo(end3) - 2) })), ...(H.line ? [...TRACK.rings.map((o) => ({ c: o.p, keep: o.r * 1.35 })), { c: TRACK.end.p, keep: TRACK.end.r * 1.6 }] : []), ...(H.deck ? BULK.map((o) => ({ c: o.c, keep: Math.min(o.keep, o.c.distanceTo(end3) - 2.5) })) : [])].filter((o) => o.keep > 4 && o.c.distanceTo(end3) > o.keep + 1);
    for (const W of stand) W.in = W.c.distanceTo(from) < W.keep + 1;
    for (let n = 0; n < 14; n++) {
      let ok = true;
      for (const W of stand) {
        let left = !W.in, near1 = W.keep, at1 = 0;
        for (let k = 2; k < 31; k++) {
          const d = H.path(k / 32, a).distanceTo(W.c);
          if (d >= W.keep) left = true; else if (left && d < near1) { near1 = d; at1 = k; }
        }
        if (!at1) continue;
        ok = false;
        // (off to the side it goes by on; right through the middle of it, over it)
        H.path((at1 + 1) / 32, b).sub(H.path((at1 - 1) / 32, a)).normalize();
        H.path(at1 / 32, a).sub(W.c).addScaledVector(b, -a.dot(b));
        if (a.length() < W.keep * 0.2) a.copy(up3).addScaledVector(b, -up3.dot(b));
        const e = along(at1 / 32), m1 = (W.keep - near1) * 1.5;
        a.normalize();
        C.c1.addScaledVector(a, m1 * (1 - e));
        C.c2.addScaledVector(a, m1 * e);
      }
      if (ok) break;
    }
    H.C = C;
    H.cam = { yaw: cam.yaw, pitch: cam.pitch, roll: cam.roll, D: cam.D, sx: cam.sx, sy: cam.sy, fov: cam.fov };
    H.rate = { ...swing };
    aid3.lay(H.back ? null : H.path, up3);
    if (L > 120 && !H.back) sfx('jet-burst', { gain: 0.35 });
  }
  // ---------- coming in ----------
  // The page opened, at whatever place that is: it is come to out of the deep. The view waits
  // out there (behind the question on the way in, or till the guide is here). Then the guide
  // glides by it from behind, lights its jets, and is followed in and set down like any other
  // time (stepHome; at a world, goTo).
  //   far: how far out [wide, tall]; back: how far behind us it starts; pace: how fast it goes by;
  //   glide: for how long, before it is off; by: how far ahead of us it comes into the view
  const COME = { far: [620, 560], back: 5.5, pace: 15, glide: 0.95, by: 2.3 };
  // (t: since it has set off, -1 till then; i: the world, or none; p, yaw, pitch: the view)
  let coming = null, fleet = 0; // (fleet: how much of its flying it has before it has the pace for that)
  const AHEAD = { x: 0, y: 0 }, from3 = new V3(), near3 = new V3();
  function hold3() {
    reframe(UP);
    still();
    coming = { t: -1, go: false, key: '', i: -1, side: 1, p: new V3(), yaw: 0, pitch: 0 };
    landing = descent(null);
    landing.come = landing.first = true;
    leg = berth = course = null;
    mode = 'home';
    out.k = out.page = 1;
    fleet = 0.88;
    fresh = true;
    say();
  }
  // Where from: along the way the place is looked at, a little off to a side of that, and from
  // where there is nothing between.
  function layIn() {
    const K = coming;
    if (K.i >= 0) {
      const S = slot(K.i, 0);
      end3.copy(S.p);
      aim(S.yaw, S.pitch, near3);
    } else {
      const tv = tanV(V.fov);
      voyageAt(s, AHEAD);
      seatIn(s, seat3);
      end3.set(seat3.x * tv * (view.w / view.h) * seat3.z, seat3.y * tv * seat3.z, -seat3.z).applyQuaternion(V.q).add(V.p);
      near3.set(0, 0, -1).applyQuaternion(V.q);
    }
    const far = COME.far[view.tall ? 1 : 0], yaw0 = yawOf(near3);
    const stand = [...round, { c: MOON.c, keep: MOON.r * 1.35 }, { c: GATE.c, keep: GATE.r * 1.4 }, ...chart.places.filter((o) => !o.world).map((o) => ({ c: o.c, keep: o.r }))].filter((o) => o.c.distanceTo(end3) > o.keep + 1);
    let best = -1e9;
    for (const dy of [0.4, -0.4, 0.2, -0.2, 0.7, -0.7, 0, 1.1, -1.1, 1.6, -1.6, 2.3, -2.3]) for (const dp of [-0.13, 0.04, -0.34, 0.22]) {
      aim(yaw0 + dy, dp, c);
      from3.copy(end3).addScaledVector(c, -far);
      let clear = 90;
      for (const o of stand) {
        const u = clamp(a.subVectors(o.c, from3).dot(c), 0, far);
        clear = Math.min(clear, a.copy(from3).addScaledVector(c, u).distanceTo(o.c) - o.keep);
      }
      const k = clear / 90 - 0.35 * Math.abs(dy) - 0.5 * Math.abs(dp + 0.13);
      if (k <= best) continue;
      best = k;
      K.p.copy(from3);
      K.yaw = yaw0 + dy;
      K.pitch = dp;
      K.side = dy < 0 ? -1 : 1;
    }
  }
  function stepCome(dt) {
    const K = coming, key = `${s.toFixed(1)} ${K.i} ${view.w} ${view.h}`;
    if (K.t < 0 && key !== K.key) { K.key = key; layIn(); fresh = true; }
    if (K.t >= 0) K.t += dt; else if (K.go && born > 0.4) K.t = 0;
    const z = Math.max(0, K.t) * COME.pace - COME.back, th = tanV(), ta = th * (view.w / view.h), x = 1.3 * ta * COME.by * K.side, y = -0.34 * th * 4;
    Object.assign(cam, { yaw: K.yaw + 0.012 * Math.sin(clock * 0.31), pitch: K.pitch + 0.008 * Math.sin(clock * 0.23 + 1), roll: 0, fov: view.fov });
    basis(cam.yaw, cam.pitch);
    cam.p.copy(K.p);
    face(cam.yaw, cam.pitch, 0, cam.q);
    ship.p.copy(K.p).addScaledVector(F, z).addScaledVector(R, x).addScaledVector(U, y);
    ship.v.copy(F).multiplyScalar(COME.pace);
    Object.assign(ship, { yaw: cam.yaw, pitch: cam.pitch, yawV: 0, pitchV: 0, speed: COME.pace, thrust: 0.62, rest: 0, push: 0, lean: 0 });
    if (K.t < COME.glide) return;
    // off: the view, still where it was, is drawn along after it
    still();
    Object.assign(cam, { D: z, sx: x / (ta * z), sy: y / (th * z) });
    Object.assign(swing, { D: COME.pace, sx: (-cam.sx * COME.pace) / z, sy: (-cam.sy * COME.pace) / z });
    landing.come = false;
    if (K.i < 0) return;
    landing = null;
    lastIndex = K.i;
    goTo(K.i);
    if (leg) leg.first = true;
    landed();
  }

  // (on the pad at the start there is ground to set down on: out by the stations of the years,
  // and by the contact's card, it hovers in the dark)
  const floor = (x) => x < 0.3 || (x > 5.5 && x < 10.4);
  function stepHome(dt) {
    const H = landing;
    if (H.come) { stepCome(dt); return; }
    // (the page may not have got there yet, the first moment)
    if (!H.C && H.s !== null && Math.abs(s - H.s) > 0.05 && (H.wait += dt) < 0.6) {
      ship.p.addScaledVector(ship.v, dt);
      frameCam();
      return;
    }
    const at1 = H.C || H.s === null ? s : H.s, wide = view.w / view.h;
    if (H.deck) {
      if (H.on) H.still += dt;
      objects.vessel.berth(V, seat3, view, BODY * 0.46, H.still);
      H.kept = true;
    } else if (H.line) {
      // (the view it is flown with, at rest, right behind it as it stands there)
      const q = H.line, D = 12, y = view.tall ? -0.06 : -0.12, yaw = yawOf(q.dir), pitch = pitchOf(q.dir);
      V.fov = view.fov + (soft && view.tall ? 8 : 0);
      basis(yaw, pitch);
      V.p.copy(q.c).addScaledVector(F, -D).addScaledVector(U, -y * tanV(V.fov) * D);
      face(yaw, pitch, 0, V.q);
      seat3.set(0, y, D);
      seat3.yaw = 0;
    } else {
      voyageAt(at1, look1);
      H.kept = seatIn(at1, seat3);
    }
    H.yaw = seat3.yaw;
    const tv = tanV(V.fov);
    end3.set(seat3.x * tv * wide * seat3.z, seat3.y * tv * seat3.z, -seat3.z).applyQuaternion(V.q).add(V.p);
    if (!H.C) reframe(H.deck ? up3.copy(UP) : upThere(end3, up3));
    // the view to be, told as this one is: from the guide
    q3.copy(V.q);
    if (tipped) q3.premultiply(Gi);
    eul.setFromQuaternion(q3);
    const yaw1 = -eul.y, pitch1 = eul.x, roll1 = eul.z;
    if (!H.C) approach(H, yaw1);
    H.t = Math.min(H.T, H.t + dt);
    const u = H.t / H.T;
    a.copy(ship.p);
    H.path(u, ship.p).addScaledVector(b.subVectors(end3, H.C.c3), along(u));
    if (dt > 1e-4) ship.v.subVectors(ship.p, a).divideScalar(dt);
    ship.speed = ship.v.length();
    // it looks where it goes, till it is about there
    const go = ramp(ship.speed, 8, 40) * (1 - ramp(u, 0.6, 0.9));
    if (H.back) head(yaw1, 0, 2.5, dt); else if (H.line) head(mixAngle(yaw1, yawOf(ship.v), go), mix(pitch1, pitchOf(ship.v), go), mix(3.4, 6, go), dt); else head(go > 0.02 ? mixAngle(ship.yaw, yawOf(ship.v), go) : ship.yaw, pitchOf(ship.v) * go, mix(3, 6, go), dt);
    // the view: behind it, and from there round into the page's own
    const K = H.cam, v = H.rate, k = clamp01(ship.speed / FLY.boost);
    pull(K, 'yaw', v, K.yaw + wrapPi(mixAngle(ship.yaw, yaw1, H.calm) - K.yaw), H.turns ? 4 : mix(5.6, 2.6, H.calm), 1, dt);
    pull(K, 'pitch', v, mix(ship.pitch * 0.8, pitch1, H.calm), mix(5.6, 2.6, H.calm), 1, dt);
    pull(K, 'roll', v, clamp(-ship.yawV * 0.12, -0.19, 0.19), 2.6, 1, dt);
    pull(K, 'D', v, mix(11.5, 15.5, k), 5, 1, dt);
    pull(K, 'sx', v, 0, 5, 1, dt);
    pull(K, 'sy', v, -0.12, 5, 1, dt);
    pull(K, 'fov', v, view.fov + (H.first ? 0 : 16 * k), 5, 1, dt); // (coming in, the lens stays as it is: leg.first)
    basis(yaw1, pitch1);
    a.subVectors(end3, V.p);
    const D1 = a.dot(F), w = ramp(u, H.lead, 0.96), t = wrapPi(yaw1 - K.yaw);
    H.turn = H.turn === null ? t : H.turn + wrapPi(t - H.turn);
    cam.D = mix(K.D, D1, w);
    cam.sx = mix(K.sx, a.dot(R) / (tv * wide * D1), w);
    cam.sy = mix(K.sy, a.dot(U) / (tv * D1), w);
    cam.yaw = K.yaw + H.turn * w;
    cam.pitch = mix(K.pitch, pitch1, w);
    cam.roll = mixAngle(K.roll, roll1, w);
    cam.fov = mix(K.fov, V.fov, w);
    frameCam();
    // its hands stop it: before it turns back, and before it stands
    H.palms = H.back ? u < 0.72 : (H.turns && u < 0.24) || (u > 0.5 && u < 0.88 && H.T > 1.75);
    ship.rest = H.line ? 0 : ramp(u, 0.74, 1);
    ship.thrust += ((H.palms ? 0 : u < 0.5 ? 1.05 : 0.5) - ship.thrust) * damp(H.palms ? 16 : 6, dt);
    if (!H.down && u > 0.93) {
      H.down = true;
      if (H.kept && (H.deck || floor(at1))) {
        aid3.touch();
        guide.touch += 1; // (it gives at the knees: avatar-scene.js, stepGather)
        sfx('land', { gain: 0.4 });
      }
    }
    // (the page comes back as it gets there; where the guide has a way of its own to its place,
    // it goes down to that by itself)
    if (!H.late && !H.deck && !H.line && u > (H.first ? (O_tall || O_stacked ? 0.84 : 0.72) : 0.62)) { H.late = true; landed(); }
    if (u >= 1 && H.deck) H.on = true; else if (u >= 1 && H.line) lined(H.line);
    else if (u >= 1) {
      landing = null;
      if (at1 > 5.5) { place(worlds.length - 1); lastIndex = worlds.length - 1; } else { reset(); lastIndex = -1; }
    }
  }
  // The stop with the light over it, flown at: it is not left to shoot past. Its landing begins a
  // good while before, the faster it comes the sooner, with the key still down.
  //   by: what it is landing at of itself, at: since when; no: taken back from that by hand: that
  //   one is let be, till it has been well away from it; t: for how long it has been heading there
  //   push: since when the forward key is down again on that way (tapped along, it goes on landing;
  //   held, it is taken back)
  const bound = { by: null, at: -9, no: null, t: 0, push: -1, stood: 0, lit: null };
  function bind(o) { bound.by = o; bound.at = clock; bound.t = 0; bound.push = -1; land(o); }
  // (on its way there, still)
  const lands = () => mode === 'home' || (mode === 'auto' && (!!leg || ship.speed > 14));
  // Every frame, wherever it is: down, the key is its own again, and one pressed as it came down,
  // and still held, counts. (only a tap in that very moment does not have it off again)
  function stepPush(dt) {
    const way = lands();
    bound.stood = way ? 0 : bound.stood + dt;
    if (mode === 'hand' || mode === 'dive' || mode === 'inside' || mode === 'rise') { bound.by = null; bound.push = -1; return; }
    if (bound.push >= 0) { if (clock - bound.push > (way ? 0.6 : 0.2) && takeOff()) { key.go = 1; bound.push = -1; } } else if (bound.stood > 0.5) bound.by = null;
  }
  function stepBound(dt, go, busy, mx, my) {
    // (the light may go on to the next one while it is still coming in to this: this one, then,
    // till it is out of its reach)
    const g = bound;
    if (!g.lit || g.lit !== out.near) g.lit = trail.next;
    const o = g.lit;
    if (g.no && g.no.c.distanceTo(ship.p) > (g.no.world ? zone(g.no.i) * g.no.r + 200 : 1100)) g.no = null;
    if (!o || !go || busy || course || fight.on || beyond.off > WILD.back || o === g.no || o === out.start || o === out.home || out.t < 1.2 || byGate() || weather.taking || relics.taking || (track.count && track.near < 430)) { g.t = 0; return false; }
    const d = a.subVectors(o.c, ship.p).length(), on = a.dot(F) / Math.max(d, 1e-3), miss = d * Math.sqrt(Math.max(0, 1 - on * on));
    // (right at it, or coming round to it: nobody holds the nose on it all the way)
    const to = on > 0.88 && miss < o.r * 1.2 + 30 + 0.16 * d ? 1 : on > 0.5 && Math.hypot(mx, my) > 0.2 && mx * wrapPi(yawOf(a) - ship.yaw) + my * (pitchOf(a) - ship.pitch) > 0 ? 0.7 : -1;
    g.t = clamp(g.t + to * dt, 0, 0.6);
    // (how far: to it, or to where it stands in front of it, whichever is come to first)
    // (and no later than it would pass for seen, and the light go on to the next one: stepTrail)
    const soon = Math.max(clamp(ship.speed * 1.35, 190, 900), o.reach * 0.9);
    if (g.t < 0.3 || (o.world ? d > zone(o.i) * o.r : d - o.r > Math.max(soon, o.p.distanceTo(o.c)) && o.p.distanceTo(ship.p) > soon) || behind(ship.p, o.c)) return false;
    bind(o);
    return true;
  }
  // What E takes it to: the place it is at; the one ahead; or, with none there, the nearest,
  // which is as a rule the one it has come from (back).
  const aid = { o: null, back: false, t: 0 };
  // As long as the training track has not been flown there is one more: the line before its first
  // ring; halfway round, before the next one of them; and with them all flown through, before the
  // cradle. It hangs there, looking right at that, and is the visitor's again.
  //   gap: how far before it; at: it is there already (so E is for the others)
  const line1 = { line: true, name: track.name, c: new V3(), dir: new V3(), d: 1e9, open: false, at: false, gap: [130, 150], ask: '', going: '', key: '' };
  function stepLine() {
    const L = line1, o = track.next, q = o ? TRACK.rings[o.i] : TRACK.end;
    L.c.copy(q.p).addScaledVector(L.dir.copy(q.dir), -L.gap[o ? 0 : 1]);
    L.d = ship.p.distanceTo(L.c);
    L.name = !o ? 'Núcleo central' : track.count ? `Argola ${o.i + 1}` : track.name;
    L.key = !o ? 'vai ao núcleo' : track.count ? 'vai à argola' : 'vai à largada';
    L.ask = !o ? 'Ir ao núcleo' : track.count ? `Ir à argola ${o.i + 1}` : 'Ir à largada';
    L.going = !o ? 'Indo ao núcleo' : track.count ? `Indo à argola ${o.i + 1}` : 'Indo à largada do circuito';
    L.at = L.d < 30 && a.copy(L.dir).dot(aim(ship.yaw, ship.pitch, b)) > 0.8;
    L.open = !nova.has && !core1.got && !relics.taking && !weather.taking && (track.near < 3200 * WIDE || gifts.has.size >= 5);
  }
  // (there: from rest)
  function lined(q) {
    takeOff();
    out.set = null; // (a touch of the stick here is no way back to anywhere)
    if (q.zone) { note = { t: fight.warn(), till: clock + 7 }; return; }
    if (track.count || q.n) return;
    trained.said = true;
    note = { t: `Passe pelas ${track.n} argolas`, till: clock + 4 };
  }
  // And the place at the end of the map: to before it, looking in. In, it goes by hand.
  const zone1 = { line: true, zone: true, name: ARENA.name, c: new V3(), dir: new V3(), d: 1e9, open: true, at: false, ask: 'Ir à zona sem controle', going: 'Indo à zona sem controle', key: 'vai à zona' };
  function stepZone() {
    const Z = zone1;
    Z.dir.subVectors(ARENA.c, ship.p);
    Z.dir.y *= 0.45;
    Z.dir.normalize();
    Z.c.copy(ARENA.c).addScaledVector(Z.dir, -(ARENA.r + 340)); // (it glides on a while from there)
    Z.d = ship.p.distanceTo(Z.c);
    Z.at = Z.d < 45 || ship.p.distanceTo(ARENA.c) < ARENA.r + 380;
  }
  function pick(dt) {
    if (fight.on) { aid.o = null; return; }
    if ((aid.t -= dt) > 0) return;
    aid.t = 0.12;
    let o = near >= 0 ? chart.world(near) : out.near, back = false;
    stepLine();
    stepZone();
    const L = line1, lined1 = L.open && !L.at;
    aim(ship.yaw, ship.pitch, F);
    if (!o) {
      let best = 1e9;
      for (const q of around) {
        if (q.left) continue;
        const d = a.subVectors(q.c, ship.p).length(), ang = Math.acos(clamp(a.dot(F) / Math.max(d, 1e-3), -1, 1)), k = ang / 0.6 + d / (2600 * WIDE) - (q === aid.o ? 0.25 : 0) - (q === trail.next ? 0.4 : 0); // (where the story goes on, before what is by the way)
        if (ang > 0.6 || d > 4600 * WIDE || k >= best || behind(ship.p, q.c)) continue;
        best = k;
        o = q;
      }
      // (looked at, more or less, it comes before what is behind it; and right by it, whichever way it looks)
      if (lined1) {
        const d = a.subVectors(L.c, ship.p).length(), ang = Math.min(Math.acos(clamp(a.dot(F) / Math.max(d, 1e-3), -1, 1)), Math.acos(clamp(b.subVectors(track.point, ship.p).normalize().dot(F), -1, 1)));
        if ((ang < 0.7 && ang / 0.6 + d / (2600 * WIDE) - (aid.o === L ? 0.75 : 0.5) < best && !behind(ship.p, L.c)) || (track.near < 1200 && d < 1.3 * out.d)) o = L;
      }
      if (!zone1.at) {
        // (as large as it is: to the side of it that is the nearer)
        const d = a.subVectors(ARENA.c, ship.p).length(), ang = Math.max(0, Math.acos(clamp(a.dot(F) / Math.max(d, 1e-3), -1, 1)) - 0.85 * Math.asin(Math.min(1, ARENA.r / d)));
        if (ang < 0.6 && d < 6000 * WIDE && ang / 0.6 + (d - ARENA.r) / (3400 * WIDE) - (aid.o === zone1 ? 0.25 : 0) < best && !behind(ship.p, ARENA.c)) o = zone1;
      }
    }
    // (just off the contact, its back to it, and looking right at the zone: that is where it means to go)
    if (o && near < 0 && o === out.near && !zone1.at && a.subVectors(o.c, ship.p).length() > 60 && a.normalize().dot(F) < 0.2) {
      const d = b.subVectors(ARENA.c, ship.p).length();
      if (d < 4600 * WIDE && Math.acos(clamp(b.dot(F) / Math.max(d, 1e-3), -1, 1)) < 0.75 * Math.asin(Math.min(1, ARENA.r / d)) && !behind(ship.p, ARENA.c)) o = zone1;
    }
    if (!o) { o = chart.nearest(ship.p, out.here); back = true; }
    back = back || o === out.start;
    if (o === aid.o && back === aid.back) return;
    aid.o = o;
    aid.back = back;
    if (out.here) choose(out.here);
  }
  // the world whose zone it is in, from any side, once that is in view (up to the zone's edge, and
  // a little past that once it is in); never the one it is leaving
  function worldBy() {
    let n = -1, best = 1;
    aim(ship.yaw, ship.pitch, F);
    for (const W of worlds) {
      // (gone by at a distance, on the way to something else, it is let be)
      const d = v1.subVectors(W.c, ship.p).length(), to = W.i === near || ship.speed < 14 || v1.dot(F) > d * 0.93;
      const k = d / W.r / (to ? zone(W.i) + (W.i === near ? 0.7 : 0) : zone0(W.i));
      if (k >= best || W.i === out.face || (W.i !== near && !inView(W))) continue;
      best = k;
      n = W.i;
    }
    return n;
  }
  const v1 = new V3();
  function inView(W) {
    v1.subVectors(W.c, cam.p);
    const th = tanV(cam.fov), r = 0.7 * Math.asin(Math.min(1, W.r / Math.max(v1.length(), 1)));
    return Math.abs(wrapPi(yawOf(v1) - cam.yaw)) < Math.atan(th * (view.w / view.h)) + r && Math.abs(pitchOf(v1) - cam.pitch) < Math.atan(th) + r;
  }
  // A world is left the moment it is flown away from: the stick taken in front of it, or gone
  // past it. Its card goes there and then, and is not back till the guide has been out of its
  // zone, has turned round for it, or has come to a halt in sight of it.
  //   away: for how long (s); low: how far off it the nose has been (1: right at it)
  function left(i) { out.face = i; out.away = 0; out.low = 1; out.hand = 0; out.lapse = 0; }
  function stepLeft(dt, go) {
    aim(ship.yaw, ship.pitch, F);
    if (out.face >= 0) {
      const W = worlds[out.face], d = v1.subVectors(W.c, ship.p).length(), on = v1.dot(F) / d;
      out.away += dt;
      out.low = Math.min(out.low, on);
      if (d > (zone(W.i) + 0.7) * W.r || (go && out.low < 0.5 && on > 0.9) || (!go && ship.speed < 14 && out.idle > 0.45 && inView(W))) left(-1);
    } else if (near >= 0) {
      const W = worlds[near], d = v1.subVectors(W.c, ship.p).length(), off = -v1.dot(ship.v) / d;
      out.lapse = (go && ship.speed > 40 && off > 0.3 * ship.speed) || !inView(W) ? out.lapse + dt : 0;
      if (out.lapse > 0.12) left(near);
    }
  }
  const look1 = { x: 0, y: 0 };
  // (where in the view the flight has it, at rest there: x, y, how far; none where it is not
  // the flight's to say)
  function home3(x, o) {
    if (x > 0.3 && x < 5) { yearSpot(x, AT0, V); return o.set(AT0.x, AT0.y, AT0.d); }
    if (O_tall && x >= 5.5 && x < 10.16) {
      const T = objects.post('beat', clamp(Math.round(x - 6), 0, 4));
      if (T) return o.set((T.x / view.w) * 2 - 1, 1 - ((T.y - T.h * 0.5) / view.h) * 2, (BODY * view.h) / 2 / tanV() / T.h);
    }
    return null;
  }
  // where it is seen, wherever it is drawn: in the space, by its size on the screen
  function guideSeen(o) {
    const th = tanV(lens.fov), ta = th * (view.w / view.h);
    let x = 0.5 * view.w, y = 0.56 * view.h, h = 0;
    const A = window.avatarGuide && window.avatarGuide.at;
    if (guide.on) { x = guide.x; y = guide.y; h = guide.h; } else if (A && A.h > 1 && !O_tall && !O_stacked) { x = A.x; y = A.y - A.h * 0.46; h = A.h; }
    const z = h > 1 ? clamp((BODY * view.h) / 2 / th / h, 3, 30) : 12;
    return o.set(((x / view.w) * 2 - 1) * ta * z, (1 - (y / view.h) * 2) * th * z, -z).applyQuaternion(lens.q).add(lens.p);
  }
  // The stick under a thumb: from where that came down, as far as there is room for it. Drawn
  // past its rim, it goes along, so that back is back at once.
  function thumb(H) {
    const dx = H.x - H.x0, dy = H.y - H.y0;
    let u = dx / clamp(dx > 0 ? view.w - 10 - H.x0 : H.x0 - 10, 40, STICK), v = dy / clamp(dy > 0 ? view.h - 10 - H.y0 : H.y0 - 10, 40, STICK);
    const L = Math.hypot(u, v), l = Math.min(1, L), k = l < 0.1 ? 0 : bend((l - 0.1) / 0.9) / L;
    if (L > 1) { H.x0 += dx * (1 - 1 / L); H.y0 += dy * (1 - 1 / L); }
    H.dx = H.x - H.x0;
    H.dy = H.y - H.y0;
    stick.x = u * k;
    stick.y = -v * k;
  }
  // Who has the stick, the mouse or the keys: see yoke.
  function stepYoke(dt, go) {
    const Y = yoke, rx = key.right - key.left, ry = key.up - key.down;
    // (a key only touched is a touch of the stick; held, it goes all the way over)
    Y.tx = rx && rx === Y.rx ? Y.tx + dt : 0;
    Y.ty = ry && ry === Y.ry ? Y.ty + dt : 0;
    Y.rx = rx;
    Y.ry = ry;
    Y.level = ry ? 0 : Y.level + dt;
    if (ry) { Y.free = false; Y.used += dt; }
    Y.still += dt;
    Y.far *= 1 - damp(1.2, dt);
    if (soft || !Y.has || !(go || ship.speed > 34)) { Y.on = false; Y.far = 0; } else if (!Y.on) Y.on = Y.far > 16; else if (Y.still > (rx || ry ? 0.5 : Y.off > 0.1 ? 4 : 1e9)) { Y.on = false; Y.far = 0; }
    if (Y.on && !ry) { Y.free = true; Y.used += dt; }
    const to = Y.on && !Y.over && !course && !weather.taking && !relics.taking && Math.abs(evo.turn) < 0.05 && nova.k < 0.02 ? (1 - clamp01(brk.k)) * (go ? 1 : ramp(ship.speed, 14, 60)) : 0;
    Y.k += (to - Y.k) * damp(to > Y.k ? 8 : 6, dt);
    if (Y.k < 1e-3) Y.k = 0;
    // (the sight is the mouse's from when that is moved, whether or not it steers: braking, or
    // stopped; and the nose's again once the keys fly and it only lies there)
    Y.went *= 1 - damp(1.2, dt);
    if (soft || !Y.has) Y.live = false; else if (Y.went > 10) Y.live = true; else if (go && !Y.on && Y.still > 0.5) Y.live = false;
    Y.a += ((Y.live && !Y.over && !hold) - Y.a) * damp(14, dt);
    if (Y.a < 1e-3) Y.a = 0;
  }
  function stepHand(dt) {
    out.t += dt;
    reframe(upThere(ship.p, upN));
    const Y = yoke;
    let go = key.go || key.boost || key.right !== key.left || key.up !== key.down || hold ? 1 : 0;
    stepYoke(dt, go);
    let mx = Y.rx * mix(0.42, 1, ramp(Y.tx, 0.04, 0.42)), my = Y.ry * mix(0.42, 1, ramp(Y.ty, 0.04, 0.42));
    if (hold && hold.touch) {
      thumb(hold);
      mx += stick.x;
      my += stick.y;
    } else if (Y.k > 0) {
      const x = Y.x, y = Y.y;
      if (pass) {
        mx += clamp((x / view.w) * 2.8 - 1.4, -1, 1) * Y.k;
        my -= clamp((y / view.h) * 2.8 - 1.4, -1, 1) * Y.k;
      } else {
        // (how far round that is from its nose; and a little of that is nothing)
        into(x, y, 700, u1).sub(ship.p);
        const dy = wrapPi(yawOf(u1) - ship.yaw), dp = pitchOf(u1) - ship.pitch, l = Math.hypot(dy, dp), w = Math.max(0, 1 - 0.045 / Math.max(l, 1e-4)) * Y.k;
        Y.off = l;
        Y.dir.copy(u1).normalize();
        // (out by the edge of the screen it is the stick all the way over, as with the keys)
        const ex = (x / view.w) * 2 - 1, ey = 1 - (y / view.h) * 2, tx = (dy * w * 5.2) / FLY.turn, ty = (dp * w * 5.2) / FLY.climb, rx = Math.sign(ex) * ramp(Math.abs(ex), 0.35, 0.9) * Y.k, ry = Math.sign(ey) * ramp(Math.abs(ey), 0.35, 0.85) * Y.k;
        mx += clamp(rx * tx > 0 && Math.abs(rx) > Math.abs(tx) ? rx : tx, -1, 1);
        my += clamp(ry * ty > 0 && Math.abs(ry) > Math.abs(ty) ? ry : ty, -1, 1);
      }
    }
    mx = clamp(mx, -1, 1);
    my = clamp(my, -1, 1);
    const inThere = fight.on, dA = ship.p.distanceTo(ARENA.c);
    if (fight.down) { mx = my = go = 0; course = null; boostT = 0; } // (nothing of it answers any more)
    // (the stick taken: it is the visitor's from there)
    if (course && (go || key.brake || nova.k > 0)) { course = null; say(); }
    if (course) { go = 1; course.t += dt; }
    const thrown = gifts.dash < 0.5; // (all it has, for that long)
    if (thrown && !key.brake) go = 1;
    boostT = Math.max(0, boostT - dt);
    const fast = key.boost || boostT > 0;
    // (by touch: how; let go of, it glides on a while; how hard it is turned)
    const G = soft && !course ? FLY.soft : FLY, glides = soft && !go && !course && !key.brake && near < 0 && out.moved && out.idle < G.let, hard = Math.min(1, Math.hypot(mx, my));
    if (go) { out.moved = true; out.idle = 0; out.push += dt; } else out.idle += dt;
    if (out.home && ((out.near && !out.near.ship && out.near !== out.home) || ship.p.distanceTo(out.home.c) > 1400)) out.home = null;
    if (pass) { stepPass(dt, mx, my); return; }
    // (held on the brake it stays where it is: it lands once that is let go of)
    // (nor while it is becoming something else)
    const loads = nova.k > 0.01 || nova.go < 1.3;
    if (key.brake || weather.taking) out.idle = 0; else if (loads) out.idle = soft ? 9 : 0; // (by touch: nor does it glide on from there)
    stepBrake(dt, !!key.brake && !loads);
    stepLeft(dt, go);
    // (by a world, whichever side of it: its card is up, and let go of it stops there)
    // (with somebody on the trigger it stays; off only to shoot, it goes back down after)
    // (and where its core went off it stays, till it is flown on: that was no landing)
    if (gun.still && (go || course)) gun.still = false;
    if (go || course) out.stay = false; else if (loads && !gun.still) out.stay = true;
    const busy1 = gun.idle < 1 || loads || nova.by.size > 0 || out.stay || shownRound(); // (shown round, it stays where it is)
    if (gun.still && !busy1) { gun.still = false; out.moved = true; out.idle = 9; }
    // (nor is a mere touch of the stick a take-off: it is back where it was. By a world, any that
    // stops this near to it)
    if (out.moved && !go && !course && !busy1 && out.idle > 0.4) {
      if (out.set && (out.set.world || (soft && out.push < 0.3)) && ship.p.distanceTo(out.p0) < (out.set.world ? 46 : 20)) { land(out.set); return; }
      if (near >= 0 && out.face !== near) { land(chart.world(near)); return; }
    }
    // (the farther from everything the faster: the way between the areas is a long one; and it is
    // what is ahead that slows it, not what it has left behind)
    // (and it knows it has to stop: at pace, what is ahead is that much nearer)
    let clear = 1e9;
    const [near0, open0] = FLY.room, BACK = open0 * 0.88, soon = Math.max(0, ship.speed - G.cruise) * FLY.stop[fast ? 1 : 0];
    for (const o of chart.places) clear = Math.min(clear, o.d + BACK * ramp(-a.subVectors(o.c, ship.p).normalize().dot(F), -0.45, 0.2) + (o.world && o.i === out.face && out.low < 0.9 ? 700 * ramp(out.away, 0.3, 1.6) : 0));
    for (const S of SOLID) { const d = a.subVectors(S.c, ship.p).length(); clear = Math.min(clear, d - S.r + BACK * ramp(-a.dot(F) / d, 0.1, 0.6)); }
    clear = Math.min(clear, VESSEL.d + BACK * ramp(-a.subVectors(VESSEL.c, ship.p).normalize().dot(F), -0.45, 0.2));
    // (nor so fast by what there is to be found that it is missed)
    if (!course) for (const C of relics.cores) if (!C.got && !C.hid) clear = Math.min(clear, C.d + 60);
    if (!course) clear = Math.min(clear, track.near * 0.8);
    // (the end of the map: come to at a pace to see it at; and in there, at one to fight at)
    if (!course) clear = Math.min(clear, Math.max(188, dA - ARENA.r - 30));
    // (and a course to the other side of the gate goes through it: ax, how far off its plane that is)
    const ax = course ? a.subVectors(ship.p, GATE.c).dot(GATE.n) : 0, thro = course && ax * b.subVectors(course.pts[course.pts.length - 1], GATE.c).dot(GATE.n) < 0;
    if (thro) clear = Math.min(clear, a.length() - 260);
    // (and through the weather at a pace to be in it)
    // (that is on the way in, to what it has in its middle. On the way out of it, that much freer; the
    // more so once there is nothing left to be found there)
    if (!course) for (const Z of weather.zones) {
      const off = ramp(a.subVectors(ship.p, Z.c).dot(F) / Math.max(Z.d, 1), 0.05, 0.6) * ramp(Z.d, 40, 260), go1 = Z.got ? 860 : 480;
      clear = Math.min(clear, Math.max(mix(Z.got ? 420 : soft ? 360 : Z.r * 0.42, go1, off), Z.d - Z.r * 0.95 + go1 * off));
    }
    // (out of the gate it opens up little by little)
    const open = mix(1, fast ? mix(1, G.far, FLY.swift) : G.far, ramp(clear - soon, near0, open0) * ramp(clock - passedAt, 0, 1.6)), swift = grown('wings') && !course ? (soft ? 1.18 : 1.3) : 1;
    let want = key.brake ? 0 : go || glides ? (fast ? G.boost : course ? FLY.drive : G.cruise) * open * swift : 0;
    // (there it comes, the last of them: it hangs back to see)
    if (inThere && G9.boss && G9.boss.mode === 'rise') want *= mix(1, 0.32, ramp(G9.boss.t, 0, 0.6) * (1 - ramp(G9.boss.t, 4.4, 5.2)));
    if (soft && !course) want *= mix(1, out.face >= 0 ? 0.9 : 0.5, hard) * (glides ? 0.8 : 1) * mix(0.75, 1, ramp(clear, 20, 180));
    // (thrown: less of it right by a place, that is not to be gone past, or into, unmeant)
    if (thrown && !key.brake) want = Math.max(want, mix(want, G.boost * (soft ? 1.9 : 1.75) * mix(1, 1.5, ramp(clear, 190, 620)), ramp(clear, 20, 150)));
    if (relics.taking) want *= relics.handed ? mix(1, 0.22, ramp(relics.t, 0, 0.3) * (1 - ramp(relics.t, relics.END - 0.9, relics.END - 0.2)) * (evo.cut ? 0 : 1)) : mix(1, 0.42, ramp(relics.opened, 0, 0.25)); // (time to see it)
    // (it has a weight: down it goes faster than up; hard over it loses some, and comes out of
    // a long turn with a push)
    if (!soft && !course) {
      want *= (1 - 0.13 * Math.sin(ship.pitch)) * (1 - 0.18 * ramp(hard, 0.55, 1));
      if (hard > 0.7 && go) Y.carve += dt; else if (hard < 0.35) { if (Y.carve > 0.75 && go) pace1.speed += 260 * Math.min(1, Y.carve / 1.6) * Math.min(1, ship.speed / FLY.cruise); Y.carve = 0; }
    }
    // (from ring to ring it gathers way; and as the cradle opens it comes on at
    // just the pace that has it there with that wide open, and the core out, however fast it was)
    if (!course && track.near < 300 && !fast) want *= 1 + 0.045 * Math.min(8, track.since < 4.5 ? track.run : 0);
    if (!course && !nova.has && track.end.t >= 0 && track.end.t < BLOOM + 0.4) {
      const t1 = track.end.t, d = line2.subVectors(TRACK.end.p, ship.p).length(), pace = Math.max((d - 68) / Math.max(BLOOM - t1, 0.3), 45);
      if (want > pace) want = mix(want, pace, ramp(t1, 0, 0.25) * (1 - ramp(t1, BLOOM, BLOOM + 0.4)) * ramp(line2.dot(aim(ship.yaw, ship.pitch, u2)) / Math.max(d, 1), 0.4, 0.75));
    }
    // (against the weather it is harder going: less so on wings)
    if (!course) want *= 1 - (swift > 1 ? 0.08 : 0.24) * weather.feel.rough;
    // (what it has come for is opening: it all but stops, unless it is flown on)
    if (weather.taking) want *= mix(1, 0.2, ramp(weather.t, 0, 0.3) * (1 - ramp(weather.t, weather.END - 1.2, weather.END - 0.3)) * (evo.cut ? 0 : 1));
    // (loading its core it hangs where it is; and a moment longer, once that has gone off)
    want *= (1 - ramp(nova.k, 0.02, 0.55)) * ramp(nova.go, 0.6, 1.5);
    if (fight.wild) want *= mix(1, 0.62, fight.k); // (thick with what is left of those before him)
    if (inThere) want *= (fight.wild ? 1.18 : 1.42) * (1 - 0.34 * ramp(hard, 0.6, 1) * (fast ? 0.6 : 1)); // (it is a large place, and they are quick)
    if (fight.down) want = 0;
    let yv = mx * G.turn * (soft ? mix(1, swift, 0.5) : swift), pv = my * G.climb * (soft ? 1 : swift);
    if (course) {
      const C = course, end = C.pts[C.pts.length - 1], rest = ship.p.distanceTo(end);
      // (one from another area: once the page is there, and it is not to come in faster than it can stop.
      // However long that takes: put down while the page is still far off, the view would be cut to there)
      if (C.late ? (Math.abs(s - C.to.s) < 0.05 && (rest < 60 + ship.speed * 0.5 || ship.speed < 480)) || C.t > 30 : rest < 34 + ship.speed * 0.4 || C.t > 22) { land(C.to); return; }
      while (C.k < C.pts.length - 1 && C.pts[C.k].distanceTo(ship.p) < 24 + ship.speed * 0.26) C.k++;
      // (it looks past the post it is coming to, over to the next)
      const reach = 24 + ship.speed * 0.26, k1 = Math.min(C.k + 1, C.pts.length - 1);
      a.lerpVectors(C.pts[C.k], C.pts[k1], 1 - ramp(C.pts[C.k].distanceTo(ship.p), reach, reach * 2.2)).sub(ship.p);
      // (in line with it well before, and right down the middle)
      if (thro) {
        // (as far ahead on that line as it takes to come round to it without swinging over)
        const d = b.subVectors(ship.p, GATE.c).length(), on = ax - Math.sign(ax) * (80 + ship.speed * 0.9);
        a.lerp(b.copy(GATE.c).addScaledVector(GATE.n, on).sub(ship.p), 1 - ramp(d, 1700, 2900));
      }
      const dy = wrapPi(yawOf(a) - ship.yaw), dp = pitchOf(a) - ship.pitch, firm = thro ? 5 : 3;
      yv = clamp(dy * firm, -2.4, 2.4);
      pv = clamp(dp * firm, -1.8, 1.8);
      // (at full tilt it takes a way to slow down: that much sooner)
      want = Math.min(want * mix(1, 1.6, ramp(rest, 420, 1100)), 70 + Math.max(0, rest - 0.9 * Math.max(0, ship.speed - 500)) * 1.3) * mix(1, 0.3, ramp(Math.hypot(dy, dp), 0.45, 1.5));
    }
    pull(ship, 'speed', pace1, want, want > ship.speed ? (thrown ? 11 : mix(fast ? 5.2 : 4.4, fast ? 3.4 : 2.9, ramp(want, 240, 700))) : key.brake ? mix(0.8, mix(BRAKE.w[0], BRAKE.w[1], ramp(brk.from, 220, 900)), brk.jet) : loads ? 3.4 : soft && !course ? 4.4 : 2.8, 1, dt);
    if (ship.speed < 0) ship.speed = pace1.speed = 0;
    ship.lean = mx;
    if (fast && !wasFast && !course && ship.speed > 40) whirl(3);
    wasFast = fast;

    // The nose: where the stick says; left alone, it levels on whatever it is heading for.
    aim(ship.yaw, ship.pitch, F);
    let to = null, best = 0.8, rank = 0.8;
    if (!course && !inThere) for (const o of heads) {
      if (o.world && o.i === out.face) continue;
      if (o === out.home || ((soft || o.ship) && o === out.start)) continue;
      const d = a.subVectors(o.c, ship.p).length(), k = a.divideScalar(d).dot(F), as = k > 0.8 ? Math.max(0.8, k - (soft ? 0.12 : 0.06) * Math.min(1, d / (5000 * WIDE))) : k; // (of two in line, the nearer)
      if (as > rank) { rank = as; best = soft ? as : k; to = o; }
    }
    // (and a core, near enough and about ahead, before any place that is behind it)
    if (!course) for (const o of relics.cores) {
      if (o.got || o.hid || o.d > 640) continue;
      const d = a.subVectors(o.c, ship.p).length();
      if (a.divideScalar(d).dot(F) < (soft ? 0.86 : 0.94) || (to && to.core && to.d < o.d)) continue;
      // (to a little under it: it is seen over the guide's head, not hidden by its back)
      best = Math.max(best, 0.975);
      lure.d = o.d;
      lure.c.copy(o.c).y -= Math.min(17, 0.14 * d);
      to = lure;
    }
    // (and what a region of weather has in its middle, from inside of that; from a way off, if it
    // is that which it is heading for, more than for any place)
    if (!course && !weather.taking) for (const Z of weather.zones) {
      if (Z.got || Z.d > Z.r * 3.4) continue;
      const d = a.subVectors(Z.c, ship.p).length();
      if (a.divideScalar(d).dot(F) < (Z.d > Z.r * 1.25 ? Math.max(0.95, best) : soft ? 0.84 : 0.93) || (to && to.core && to.d < Z.d)) continue;
      best = Math.max(best, 0.975);
      lure.d = Z.d;
      lure.c.copy(Z.c).y -= Math.min(9, 0.08 * d);
      to = lure;
    }
    // (and on the training track the next of its rings, before anything: in line with it first,
    // then through the middle. k1: how much of the help there is with that)
    const ringed = course || weather.taking || relics.taking ? 0 : toRing(best);
    if (ringed > 0) { to = lure; best = Math.max(best, 0.975); }
    // (in the fight the nose finds by itself the one it is all but on; and turned hard, it slows
    // and comes round shorter, so that nobody goes round and round one another)
    const prize = inThere && !fight.wild && !fight.free && !fight.down ? quarry() : null;
    if (inThere) { yv *= 1.18; pv *= 1.18; }
    if (prize) {
      a.copy(prize.p).addScaledVector(prize.v, prize.p.distanceTo(ship.p) / space.shots.SHOT.v).sub(ship.p);
      const dy = wrapPi(yawOf(a) - ship.yaw), dp = pitchOf(a) - ship.pitch, w = 1 - ramp(Math.hypot(dy, dp), 0.5, 0.85), sx = 1 - ramp(Math.abs(mx), 0.1, 0.6), sy = 1 - ramp(Math.abs(my), 0.1, 0.6), most = soft ? 0.75 : 0.6;
      // (over it the stick goes finer, so that it is not swung past; and let go of, on to it)
      const fine = mix(0.42, 1, ramp(Math.hypot(dy, dp), 0.05, 0.36));
      yv = yv * fine + clamp(dy * 2.4, -most, most) * w * sx;
      pv = pv * fine + clamp(dp * 2.4, -most, most) * w * sy;
    }
    if (soft && !course) {
      // (the less it is steered the more it is drawn to the place ahead)
      const w = mix(1 - ramp(hard, 0.12, 0.6), 1 - 0.65 * ramp(hard, 0.4, 1), ringed);
      if (to && (go || glides)) {
        a.subVectors(to.c, ship.p);
        yv += clamp(wrapPi(yawOf(a) - ship.yaw) * mix(1.6, 2.2, ringed), -mix(0.6, 0.42, ringed), mix(0.6, 0.42, ringed)) * w;
        pv += clamp((pitchOf(a) - ship.pitch) * mix(1.6, 2.2, ringed), -0.42, 0.42) * w;
      } else if (!prize && !called.aim) pv -= ship.pitch * 0.6 * w;
      // (let go of: on to what is right ahead, if that is near; or else it stops where it is, and
      // there is a key to be taken down with: see stepOffer)
      if (out.moved && !go && !glides && !busy1 && out.idle < G.let + 0.3 && to && !to.core && to !== GATE && best > 0.93 && to.d < 640) { land(to); return; }
    } else if (to && go) {
      a.subVectors(to.c, ship.p);
      const dy = wrapPi(yawOf(a) - ship.yaw), dp = pitchOf(a) - ship.pitch, l = Math.max(1, a.length());
      // (the help is never more than that: a hand that goes on the other way means it, and is let go)
      const from = Math.max(yv * dy < 0 && Math.abs(dy) > 0.1 ? Math.abs(mx) : 0, pv * dp < 0 && Math.abs(dp) > 0.1 ? Math.abs(my) : 0);
      Y.against = ringed ? clamp(Y.against + (from > 0.55 ? dt : -dt * 0.8), 0, 1.1) : 0;
      const help = ringed * (1 - ramp(Y.against, 0.4, 0.75)), goes1 = track.count > 0 && track.since < 3.5;
      // (the mouse about on the ring is that ring: through the middle of it. How far off it points,
      // as an angle, or, right before it, as a way)
      const wide1 = Y.k > 0 && help ? Math.acos(clamp(Y.dir.dot(a) / l, -1, 1)) : 9, snap = help * Y.k * (1 - Math.min(ramp(wide1, 0.2, 0.46), ramp(wide1 * l, 34, 80)));
      const by1 = Math.max((goes1 ? 0.95 : 0.75) * help, snap), run1 = goes1 ? 0.6 * help : 0;
      // (it is on top of what the hand does, and close to being in line that does less, so that it
      // is not swung over; nor, from ring to ring, does a hand that is late take it far off the next)
      yv *= (1 - 0.85 * snap) * (1 - Math.max(0.5 * help * (1 - ramp(Math.abs(dy), 0.04, 0.24)), yv * dy < 0 ? run1 : 0));
      pv *= (1 - 0.85 * snap) * (1 - Math.max(0.5 * help * (1 - ramp(Math.abs(dp), 0.04, 0.24)), pv * dp < 0 ? run1 : 0));
      // (sent up or down by hand, it is not brought back to a place at once)
      const lets = Math.max(help, ramp(best, 0.95, 0.985) * (ringed ? 0 : 1), Y.free ? 0 : ramp(Y.level, 0.7, 2)), mostP = mix(0.5, goes1 ? 1.25 : 0.95, help), mostY = mix(0.35, goes1 ? 0.95 : 0.55, help);
      if (!my || by1) pv += clamp(dp * mix(1.3, 2.6, help), -mostP, mostP) * (my ? by1 : lets);
      if (!mx || by1) yv += clamp(dy * mix(1.1, 2.2, help), -mostY, mostY) * Math.max(help, ramp(best, 0.93, 0.975)) * (mx ? by1 : 1);
    } else if (!my && !course && !Y.free && !called.aim) pv -= ship.pitch * 0.5 * ramp(Y.level, 0.9, 2.4);
    // (nothing brings it back from far off the road: what there is out there, it is up to him)
    beyond.off = astray(ship.p, beyond.on);
    // (in among those out of control nobody leaves by its edge: it is turned round into it again)
    const shut = inThere && !fight.free && !fight.wild ? ramp(dA, ARENA.r - 560, ARENA.r - 110) : 0;
    if (shut > 0) {
      a.subVectors(ARENA.c, ship.p);
      yv = mix(yv, clamp(wrapPi(yawOf(a) - ship.yaw) * 1.6, -1.5, 1.5), shut);
      pv = mix(pv, clamp((pitchOf(a) - ship.pitch) * 1.6, -1.2, 1.2), shut);
    }
    // (what it would only slide along, it goes round, well before; and off from in front of a
    // world, it comes round to the side of it, if the stick says nothing else)
    if (!course && go && out.face >= 0) {
      // (as long as it is in the way: headed clear of it, it goes where it is headed)
      const W = worlds[out.face], d = a.subVectors(W.c, ship.p).length(), on = a.divideScalar(d).dot(F), inWay = 1 - ramp((d * Math.sqrt(Math.max(0, 1 - on * on))) / W.r, 1.3, 1.75);
      basis(ship.yaw, ship.pitch);
      if (Math.abs(mx) > 0.2) out.hand = Math.sign(mx); else if (!out.hand) out.hand = Math.sign(a.subVectors(worlds[(out.face + 1) % worlds.length].c, ship.p).dot(R)) || 1;
      yv += out.hand * 1.15 * ramp(on, 0.35, 0.9) * inWay * (1 - 0.7 * Math.abs(mx)) * (1 - ramp(Math.abs(my), 0.4, 0.9)) * ramp(out.away, 0, 0.35);
    }
    if (!course) {
      // (the one it is leaving, a little wider: there is where it goes on to, round it)
      for (const W of worlds) { const by = W.i === out.face; skirt(W.c, W.r * (by ? 1.38 : 1.22), W.r * 0.8, by ? 0.75 : 0.5); }
      for (const S of SOLID) skirt(S.c, S.r * S.keep, 20 + ship.speed * 0.3, 1);
      yv += round1.yaw;
      pv += round1.pitch;
      round1.yaw = round1.pitch = 0;
    }
    // (stopped, it looks round; off again, it turns into what it was looking at, whatever the
    // stick adds to that)
    stepGaze(dt, !soft && !go && !key.brake && !course && !gun.still && !loads && !weather.taking && !relics.taking && brk.k < 0.35 && ship.speed < 34, go || course || key.brake || loads ? 1 : 0);
    if (gaze.to) {
      gaze.to.yaw += yv * dt;
      gaze.to.pitch += pv * dt;
      yv += clamp(gaze.cy * 4.2, -2.8, 2.8);
      pv += clamp(gaze.cp * 4.2, -1.6, 1.6);
    }
    pull(ship, 'yawV', pace1, yv, soft ? 14 : 12.5, 1, dt);
    pull(ship, 'pitchV', pace1, pv, soft ? 14 : 12.5, 1, dt);
    ship.yaw = wrapPi(ship.yaw + ship.yawV * dt);
    ship.pitch += ship.pitchV * dt;
    if (Math.abs(ship.pitch) > 1.1) ship.pitch += (Math.sign(ship.pitch) * 1.1 - ship.pitch) * damp(6, dt);
    basis(ship.yaw, ship.pitch);
    a.copy(F).multiplyScalar(ship.speed);
    // (it does not only turn: it goes over to that side, at once, and leans into it)
    if (!soft && !course) a.addScaledVector(R, 0.2 * mx * Math.min(ship.speed, 220)).addScaledVector(U, 0.17 * my * Math.min(ship.speed, 220));
    ship.v.lerp(a, damp(4.5, dt));
    ship.p.addScaledVector(ship.v, dt);
    // (carried along by what blows there; on wings, only where it is going anyway)
    a.copy(weather.feel.wind).multiplyScalar(course || weather.taking || key.brake ? 0 : soft ? 0.45 : 1);
    if (swift > 1) { const l = a.dot(F); a.addScaledVector(F, -l).multiplyScalar(0.35).addScaledVector(F, Math.max(0, l) * 1.7); }
    evo.wind.lerp(a, damp(1.8, dt));
    ship.p.addScaledVector(evo.wind, dt);
    // (pushed off by its core, away from us: we are where we were. Not into a place, right behind it)
    if (nova.u > 0.01) ship.p.addScaledVector(F, nova.u * dt * mix(0.15, 1, ramp(clear, 14, 60)));
    const rough = weather.taking ? 0 : weather.feel.rough;
    if (rough > 0.05 && (evo.jolt -= dt) < 0) {
      evo.jolt = 0.22 + 0.7 * Math.random();
      const j = rough * (0.4 + 0.6 * Math.random()) * (swift > 1 ? 0.6 : 1);
      body.v.roll += (Math.random() < 0.5 ? -1 : 1) * 3.4 * j;
      body.v.tilt += (Math.random() - 0.5) * 3 * j;
      body.v.give += 1.6 * j;
      shake = Math.max(shake, 0.26 * j * (soft ? 0.6 : 1));
    }

    if (!course) stepTrack(dt);
    stepEdge(dt);
    // (who has only W, A and D to go by is told of the rest, once, in the air; and once more by
    // a ring that is high over it, or far under)
    if (!soft && !course && go && !note && !inThere && Y.used < 0.3 && Y.told < 2) {
      const o = track.next, d = o && !track.all ? a.subVectors(o.p, ship.p).length() : 1e9, dp = d < 640 && a.dot(F) > 0.3 * d ? pitchOf(a) - ship.pitch : 0;
      Y.lost = Math.abs(dp) > 0.26 ? Y.lost + dt : 0;
      if (Y.lost > 0.7) { Y.told = 2; note = { t: [`Argola ${dp > 0 ? 'acima' : 'abaixo'}: aponte o <kbd>Mouse</kbd> para ela ou use <kbd>${dp > 0 ? '↑' : '↓'}</kbd>`, `Argola ${dp > 0 ? 'acima' : 'abaixo'}: <kbd>${dp > 0 ? '↑' : '↓'}</kbd>`], till: clock + 4 }; } else if (!Y.told && out.t > 1.3) { Y.told = 1; note = { t: ['<kbd>Mouse</kbd> aponta o caminho · <kbd>↑</kbd><kbd>↓</kbd> sobe e desce · <kbd>S</kbd> freia', '<kbd>Mouse</kbd> ou <kbd>↑</kbd><kbd>↓</kbd> sobe e desce'], till: clock + 5 }; }
    }
    // the worlds: flown at, it goes in; grazed, it slides round
    for (const W of worlds) {
      const d = a.subVectors(ship.p, W.c).length();
      a.divideScalar(d);
      // (by who is flying it: left to itself it does not go in; and right at it: on the way past
      // one as large as that, it is past it)
      const at1 = -a.dot(F);
      if (go && !course && gifts.dash > 0.8 && d < W.r * FLY.touch && ship.speed > 35 && at1 > 0.5 && d * Math.sqrt(Math.max(0, 1 - at1 * at1)) < W.r * 0.85) { enter(W.i); return; }
      const keep = W.r * 1.22;
      if (d < keep) {
        ship.p.copy(W.c).addScaledVector(a, keep);
        const into = ship.v.dot(a);
        if (into < 0) ship.v.addScaledVector(a, -into);
      }
    }
    // the planets, and the moon: round them, never through
    for (const S of SOLID) {
      const d = a.subVectors(ship.p, S.c).length(), keep = S.r * S.keep;
      if (d >= keep) continue;
      a.divideScalar(d);
      ship.p.copy(S.c).addScaledVector(a, keep);
      const into = ship.v.dot(a);
      if (into < 0) ship.v.addScaledVector(a, -into);
      if (!my) ship.pitch += (0.06 - ship.pitch) * damp(3, dt);
    }
    // the gate: flown through, a push on toward the next area
    a.subVectors(ship.p, GATE.c);
    const side = Math.sign(a.dot(GATE.n));
    // (by how far off its middle it goes through, however fast)
    if (out.side && side !== out.side && Math.sqrt(Math.max(0, a.lengthSq() - a.dot(GATE.n) ** 2)) < GATE.r && a.length() < GATE.r * 2) { passIn(out.side > 0 ? 1 : -1); return; }
    out.side = side;
    // the place it has got to: flown right at, or left to itself there, it lands
    // (the one it has just set off from is only flown round, till it has been elsewhere)
    if (stepBound(dt, go, loads || nova.by.size > 0 || shownRound(), mx, my)) return; // (shooting at what is in its way, it still means to go there)
    const o = out.near;
    if (out.start && o !== out.start) out.start = null;
    if (o && !o.world && out.moved && !busy1 && out.idle > (o.ship || o === out.home ? 1e9 : 1.5)) { land(o); return; } // (on the ship, only when that is asked for)
    if (o && !o.world && !course) {
      const d = a.subVectors(o.c, ship.p).length(), keep = o.r * 0.6;
      // (by touch it is asked too whether that is meant: a thumb that takes it elsewhere is
      // on its way to somewhere behind that)
      const meant = !soft || hard < 0.2 || d < o.r * 0.6 + 12 || mx * wrapPi(yawOf(a) - ship.yaw) + my * (pitchOf(a) - ship.pitch) > 0;
      if (o !== out.start && o !== out.home && out.t > 1.2 && meant && d < (soft ? o.r + 13 : o.r * 0.9 + 10) && ship.speed > 35 && a.dot(F) > 0.45 * d) { land(o); return; }
      // (and right at it, before it is that near: as soon as it takes to stop)
      if (go && o !== out.start && o !== out.home && o !== bound.no && !o.ship && !busy1 && out.t > 1.2 && meant && d < o.r + 0.8 * ship.speed && ship.speed > 90 && a.dot(F) > 0 && Math.sqrt(Math.max(0, d * d - a.dot(F) ** 2)) < o.r * 0.7) { bind(o); return; }
      if (d < keep && !o.ship) {
        a.divideScalar(-Math.max(d, 1e-3));
        ship.p.copy(o.c).addScaledVector(a, keep);
        const into = ship.v.dot(a);
        if (into < 0) ship.v.addScaledVector(a, -into);
      }
    }
    // the ship: along her hull, never through it (and up off her ring it is let go of gently)
    const deep = VESSEL.d < 60 && objects.vessel.T.on > 0.3 ? hullAt(ship.p, a) : 0;
    if (deep > 0) {
      ship.p.addScaledVector(a, out.rise ? Math.min(deep * 2.4, 24) * ramp(out.t, 0, 0.55) * dt : deep);
      const into = ship.v.dot(a);
      if (into < 0) ship.v.addScaledVector(a, -into);
    }
    if (deep < 1.5) out.rise = 0;
    gifts.brush = 1e3;
    for (const o of space.rocks) {
      if (o.gone || o.k < 0.5 || (course && o.roam)) continue;
      const d2 = a.subVectors(ship.p, o.p).lengthSq(), need = o.r + 1.6;
      if (o.r > 1 && d2 < (o.r + 60) * (o.r + 60)) gifts.brush = Math.min(gifts.brush, Math.sqrt(d2) - o.r);
      if (d2 > need * need) continue;
      // (a small one, flown into at full tilt, is the one to give; thrown forward, larger
      // ones do too)
      const held1 = got('guard');
      if ((o.r < 3.4 && ship.speed > 230 && !held1) || (o.r < 8.5 && gifts.dash < 0.7)) {
        space.shots.blow(o, F);
        shake = 0.5;
        if (held1) warded(o); else { ship.speed *= 0.93; body.v.give += 2.5; }
        continue;
      }
      a.normalize();
      // (its shield puts them out of its way)
      if (held1 && o.r < 9) {
        o.v = (o.v || new V3()).copy(ship.v).multiplyScalar(0.75).addScaledVector(a, -(26 + ship.speed * 0.32));
        o.p.copy(ship.p).addScaledVector(a, -need - 0.1);
        shake = Math.max(shake, 0.22);
        warded(o);
        continue;
      }
      // (and round the largest it only slides)
      if (held1) {
        ship.p.copy(o.p).addScaledVector(a, need + 0.1);
        ship.v.addScaledVector(a, -Math.min(0, ship.v.dot(a)));
        b.copy(F).addScaledVector(a, 0.25 - Math.min(0, F.dot(a)));
        ship.yaw += clamp(wrapPi(yawOf(b) - ship.yaw), -1, 1) * damp(7, dt);
        ship.pitch += clamp(pitchOf(b) - ship.pitch, -1, 1) * damp(7, dt);
        warded(o);
        continue;
      }
      ship.p.copy(o.p).addScaledVector(a, need + 0.2);
      ship.v.addScaledVector(a, -1.6 * Math.min(0, ship.v.dot(a)));
      ship.speed *= soft ? 0.8 : 0.6;
      pace1.speed = 0;
      shake = soft ? 0.3 : 0.6;
      guide.bump = 1;
      body.v.give += 4;
      body.v.roll += (a.dot(R.crossVectors(F, upG)) > 0 ? -1 : 1) * 5; // (knocked over to its other side)
      boostT = 0;
      sfx('land');
    }

    const k = clamp01(ship.speed / FLY.boost), e0 = out.from ? 3.5 : mix(1.5, 3.5, ramp(out.t, 0.2, 1.6));
    // (it goes first, and is seen to: over to the side it turns to, off ahead as it speeds
    // up; the camera takes a moment to be with it again)
    // (firing, it is looked at over its shoulder: what it shoots at is not behind it)
    const by1 = gun.idle < GUN.up ? 1 : 0;
    // (braking, from its side and nearer: its hands, and what they do, are ahead of it)
    const stop = clamp01(brk.k) * (1 - by1), round2 = brk.s * stop;
    // (changed by what it has found, it is seen from in front: steered on, it is left at that)
    const W = relics.taking && relics.handed ? relics : weather, wings1 = W === weather && W.which === 1;
    if (W.taking && W.t > W.HIT + 0.15 && (hard > 0.3 || key.brake || thrown || by1)) evo.cut = true;
    pull(evo, 'turn', evo.v, W.taking && !evo.cut ? evo.side * (wings1 ? 2.9 : 2.45) * (W.handed ? mix(ramp(W.t, 0, 0.72), 1, ramp(W.t, W.HIT, W.HIT + 0.5)) * (wings1 ? mix(0.84, 1, ramp(W.t, W.HIT, W.HIT + 0.6)) : 1) : ramp(W.t, W.HIT - 0.75, W.HIT + 0.55)) * (1 - ramp(W.t, W.END - 1.15, W.END - 0.1)) : 0, evo.cut ? 5.5 : W.handed && W.t < W.HIT ? 11 : 7.5, 1, dt);
    const face1 = clamp01(Math.abs(evo.turn) / 2.5), near1 = W.taking && !evo.cut ? ramp(W.t, 0.1, 0.8) * (1 - ramp(W.t, W.END - 1.15, W.END - 0.1)) : 0;
    pan(ship.yaw + round2 * mix(0.42, 0.82, brk.load) + evo.turn + gaze.cy * (1 - face1), mix(ship.pitch - 0.04 * stop + gaze.cp, -0.05, face1), mix(mix(3.3, 3.9, stop), 5, face1), dt);
    // (loading its core it is come a little nearer to, and then pushed off by what is in there; let
    // go of, it is thrown the whole way back from us, and we only come after it once it has caught
    // itself: how far off it is, is that, and no spring's)
    const in1 = nova.near, back1 = nova.go < 1.9 ? ramp(nova.go, 0, 0.10) * (1 - ramp(nova.go, 0.5, 1.9)) : 0;
    cam.D -= nova.off0;
    // (among those out of control it is looked at from farther back, and from higher up: who is
    // about, and what comes from them, is over its head and not behind it)
    const duel = inThere && !fight.wild ? 1 : 0, back2 = duel * (view.tall ? 3.8 : 5);
    ease(mix(mix(mix(mix(12, 15.5, k) + back2, 8.6 - 0.8 * brk.load, stop) - (relics.taking && !relics.handed ? 1.8 : 0) + clamp(ship.push * 0.011, -1.6, 2.6) * (1 - 0.7 * stop), mix(view.tall ? 9 : 8, view.tall ? 8.2 : wings1 || !W.handed ? 6.6 : mix(5.3, 6.4, W === weather ? ramp(W.t, W.HIT - 0.1, W.HIT + 0.7) : 0), face1), near1), view.tall ? 8.2 : 7.4, in1), (clamp(ship.yawV * 0.15, -0.22, 0.22) + (view.tall ? 0.10 : 0.13) * round2 - (view.tall ? 0.17 : 0.10) * by1) * (1 - face1) * (1 - in1), mix(mix((view.tall ? -0.06 : -0.12) - (duel ? (view.tall ? 0.20 : 0.28) * (0.6 + 0.4 * by1) : (view.tall ? 0.17 : 0.23) * by1) + clamp(ship.pitchV * 0.13, -0.14, 0.14), view.tall ? mix(0.04, -0.20, face1) : -0.02, near1), -0.03, in1), nova.go < 1.6 ? 2.2 : Math.max(e0 * (1 - in1), 3.4 * in1), dt); // (tall: under the card with its name)
    nova.off0 = nova.off;
    cam.D += nova.off;
    // (a narrow screen sees more to its sides then)
    pull(cam, 'fov', swing, view.fov + (soft && view.tall ? 8 : 0) + 18 * k + (thrown ? 9 : 0) - 4 * brk.load - (view.tall ? 3 : 4) * in1 + 7 * back1, nova.go < 1 ? 11 : 6, 1, dt);
    ship.thrust += ((key.brake ? 0 : go || glides ? (fast ? 1.4 : 0.95) : 0.4) - ship.thrust) * damp(key.brake ? 18 : 6, dt);
  }
  let wasFast = false;
  // ---------- through the gate ----------
  // It is no hole in the sky with the same sky behind it: there is a way in there, of its own
  // (flight-gate.js), and it is gone along. Taken by it at the pace it has, flat out from ring to
  // ring, rolling over once as it goes; then the far end comes up, the light it is closed by
  // clears, and the other sky is there in it, the guide on its way into that. The stick is its
  // own all the while, from one side of the tube to the other.
  //   T: how long (s); v: how fast at most (in the gate's radii, a second); last: how long before
  //   the end what is out there goes by again
  let passedAt = -9;
  const PASS = { T: 3.5, v: 21, up: 1.0, down: 1.5, last: 1.4 };
  let pass = null;
  // (from still to flat out: how much of the way that is)
  const gain = (x) => (x <= 0 ? 0 : x < 1 ? x * x * x - (x * x * x * x) / 2 : x - 0.5);
  const passed = (P, t) => P.v0 * t + (PASS.v - P.v0) * PASS.up * gain(t / PASS.up) - (PASS.v - P.v1) * PASS.down * gain((t - PASS.T + PASS.down) / PASS.down);
  const paceIn = (P, t) => P.v0 + (PASS.v - P.v0) * ramp(t, 0, PASS.up) - (PASS.v - P.v1) * ramp(t, PASS.T - PASS.down, PASS.T);
  // where it comes out: on the way there is from the gate, a good way off the first there is to
  // see, and headed for that (dir: 1 on to AI Governada, -1 back to the projects)
  function passOut(dir) {
    const o = { p: new V3(), q: new THREE.Quaternion(), fov: 50 }, p = new V3(), d = new V3();
    if (dir > 0) {
      const to = chart.at(6);
      for (let u = 0.2; u < 0.9; u += 0.02) { voyage.cross(mix(voyage.AT, 1, u), gate, o); p.copy(o.p); if (p.distanceTo(to.c) < 700 * WIDE) break; }
      d.subVectors(to.c, p).normalize();
    } else {
      for (let u = 0.96; u > 0.3; u -= 0.02) { gate(u, p); if (p.distanceTo(GATE.c) > 560 * WIDE) { gate(u - 0.05, d); break; } }
      d.sub(p).normalize();
    }
    return { p, d };
  }
  function passIn(dir) {
    pass = { dir, t: 0, in: false, ax: GATE.n.clone().multiplyScalar(-dir), x: 0, y: 0, z: 0, v: { x: 0, y: 0, yaw: 0, pitch: 0 }, bx: 0, by: 0, go: 0, end: 900, veil: 1, k: 0, n: 0, out: passOut(dir), then: null, v0: clamp(ship.speed / GATE.r, 2.5, 7), v1: 5.5, last: false, side: Math.abs(ship.lean) > 0.15 ? Math.sign(ship.lean) : 1 };
    out.side = 0;
    out.start = out.set = out.home = null;
    left(-1);
    gun.by.clear();
    boostT = 0;
    shake = Math.max(shake, 0.35);
    body.v.give += 2.5;
    sfx('portal-in');
    sfx('jet-burst', { gain: 0.5 });
    controls.live.textContent = dir > 0 ? 'Pelo portal, rumo à AI Governada' : 'Pelo portal, de volta aos projetos';
    whirl(0);
    stepPass(0, 0, 0);
  }
  function stepPass(dt, mx, my) {
    const P = pass, O = P.out, fast1 = soft ? FLY.soft.boost : FLY.boost;
    out.moved = true;
    out.idle = 0;
    P.k += (1 - P.k) * damp(3, dt);
    if (!P.in) {
      // (we are not in there yet, who come after it)
      head(yawOf(P.ax), pitchOf(P.ax), 3, dt);
      pull(ship, 'speed', pace1, Math.max(ship.speed, 260), 6, 1, dt);
      aim(ship.yaw, ship.pitch, F);
      ship.v.lerp(a.copy(F).multiplyScalar(ship.speed), damp(6, dt));
      ship.p.addScaledVector(ship.v, dt);
      pan(ship.yaw, ship.pitch, 3.3, dt);
      frameCam();
      space.passage.where(cam.p, P.dir, a);
      if (a.z < -0.03) return;
      // In: all of it goes on as it was, only that it is out there, by the far end, that it does
      const l = Math.min(1, 0.9 / Math.max(0.01, Math.hypot(a.x, a.y)));
      Object.assign(P, { in: true, x: a.x * l, y: a.y * l, z0: Math.max(0, a.z), yaw: yawOf(O.d), pitch: pitchOf(O.d) });
      P.all = passed(P, PASS.T) + 0.25;
      const dy = wrapPi(P.yaw - yawOf(P.ax)), dp = P.pitch - pitchOf(P.ax);
      ship.yaw = wrapPi(ship.yaw + dy);
      cam.yaw = wrapPi(cam.yaw + dy);
      ship.pitch += dp;
      cam.pitch += dp;
      P.ax.copy(O.d);
      ship.p.copy(O.p).addScaledVector(O.d, -fast1 * PASS.last);
      evo.wind.set(0, 0, 0);
      fresh = true;
    }
    const t = (P.t += dt), T = PASS.T, gone = passed(P, Math.min(t, T)), left1 = T - t;
    const env = ramp(t, 0.35, 1.2) * (1 - ramp(t, T - 1.5, T - 0.6));
    P.z = P.z0 + gone;
    P.end = P.all - gone;
    P.go = clamp01((paceIn(P, t) - 4) / (PASS.v - 4));
    P.veil = 1 - ramp(t, T - 1.05, T - 0.3);
    // (it winds; and to its sides there is room to be steered in)
    P.bx = 0.0085 * P.side * Math.sin(1.55 * t + 0.4) * env;
    P.by = 0.0060 * Math.sin(1.15 * t + 2.2) * env;
    pull(P, 'x', P.v, 0.34 * mx * (1 - ramp(t, T - 0.7, T)), 3.2, 1, dt);
    pull(P, 'y', P.v, 0.10 + 0.26 * my * (1 - ramp(t, T - 0.7, T)), 3.2, 1, dt);
    head(P.yaw + (0.20 * mx + 26 * P.bx) * env, P.pitch + (0.14 * my + 18 * P.by) * env, 3.4, dt);
    ship.lean = clamp(0.7 * mx + 60 * P.bx, -1, 1);
    // (from each ring of it a light, over the guide)
    const n1 = Math.floor(P.z / HOOP);
    if (n1 !== P.n) { P.n = n1; if (n1 > 0) guide.glow = 1; }
    // what is out there, by its far end: on into that, once it is about to be seen
    if (left1 < PASS.last) ship.p.copy(O.p).addScaledVector(O.d, -fast1 * Math.max(0, left1));
    ship.v.copy(O.d).multiplyScalar(fast1);
    ship.speed = mix(Math.max(ship.speed, 200), fast1, damp(4, dt));
    ship.thrust += (1.45 - ship.thrust) * damp(6, dt);
    if (!P.last && left1 < 0.75) { P.last = true; sfx('portal-out'); shake = Math.max(shake, 0.4); }
    const k = P.go;
    pan(P.yaw + (0.10 * mx + 15 * P.bx) * env, P.pitch + (0.06 * my + 10 * P.by) * env, 3.0, dt);
    ease(mix(12, 16.5, k), 0.10 * mx * env + 6 * P.bx * env, (view.tall ? -0.08 : -0.13) + 0.06 * my * env, 2.2, dt);
    pull(cam, 'fov', swing, view.fov + (soft && view.tall ? 8 : 0) + 18 * clamp01(ship.speed / FLY.boost) + 20 * k, 4.5, 1, dt);
    shake = Math.max(shake, 0.16 * k * (soft ? 0.6 : 1));
    if (left1 > 0) return;
    // Out: flying, as ever
    pass = null;
    pace1.speed = 0;
    out.side = Math.sign(a.subVectors(ship.p, GATE.c).dot(GATE.n));
    passedAt = clock;
    out.sync = 0;
    boostT = 0.35;
    sfx('fly-by');
    if (course) {
      let best = 1e9;
      course.pts.forEach((p, i) => { const d = p.distanceTo(ship.p); if (d < best) { best = d; course.k = i; } });
      course.k = Math.min(course.k + 1, course.pts.length - 1);
      course.t = Math.min(course.t, 4);
    }
    if (P.then) P.then();
  }
  // The same way, for who has the page's own scroll go through it: there it is where that has it
  // (and back again).
  const roll1 = { ax: new V3(), x: 0, y: 0.1, z: 0, bx: 0, by: 0, go: 0, end: 900, veil: 1, on: false };
  let thro1 = null; // (as the picture is drawn: see there)
  function through1() {
    if (pass) return pass.in ? pass : null;
    const w = s - 5, u = (w - voyage.AT) / 0.34;
    if (abroad() || own < 0.99 || u <= 0 || u >= 1 || cut.k > 0.5) return null;
    const R1 = roll1, L = 46, e = u * u * (3 - 2 * u), env = ramp(u, 0.05, 0.3) * (1 - ramp(u, 0.6, 0.85));
    R1.ax.copy(GATE.n).negate().lerp(a.set(0, 0, -1).applyQuaternion(lens.q), ramp(u, 0, 0.5)).normalize();
    Object.assign(R1, { z: mix(u, e, 0.7) * L, bx: 0.008 * Math.sin(5 * u) * env, by: 0.005 * Math.sin(4 * u + 2) * env, go: Math.sin(Math.PI * u), veil: 1 - ramp(u, 0.70, 0.94) });
    R1.end = L + 0.2 - R1.z;
    // (the page is read as it goes by: so much less light behind that)
    R1.shade = 0.6 * ramp(u, 0, 0.16) * (1 - ramp(u, 0.78, 1));
    return R1;
  }
  // In the way: how much to turn to go round it (c, no nearer than keep; from room before that;
  // most: flown at straighter than that it is where it is going).
  const round1 = { yaw: 0, pitch: 0 };

  // ---------- fire ----------
  // Its palm is out while there is somebody on the trigger, and a moment longer; what it
  // shoots at is the rock nearest to where the nose points (or, tapped or clicked at, the one
  // there), and the sights say which.
  //   every  from one shot to the next (s)   cone  how far off the nose is still meant (rad;
  //   [by hand, by touch])   far  as far as it sees one   up  how long the palm stays out (s)
  const GUN = { every: 0.13, cone: [0.075, 0.16], far: 880, up: 1.2 };
  const gun = { by: new Set(), owed: 0, next: 0, arm: 0, idle: 99, lock: null, spec: 0, point: null, off: { x: 0, y: 0 }, fit: 0, still: false, finger: null };
  guide.aim = { k: 0, x: 0, y: 0, kick: 0 };
  const aimed = new V3(), muzzle = new V3(), way1 = new V3(), u1 = new V3();
  // who: a key, the mouse, a finger, the key on the screen
  // (on its way down it fires as it goes, and is not kept from landing by it)
  const fires = () => (mode === 'hand' && !pass) || (mode === 'home' && !!landing.C && !landing.late && !landing.on);
  function trigger(who, n = 1, at = null) {
    if (pass) return false;
    if (mode === 'home' && !fires()) return false;
    if (!fires()) { if (!takeOff()) return false; gun.still = true; }
    if (who) gun.by.add(who);
    gun.idle = 0;
    gun.owed = Math.max(gun.owed, n);
    gun.point = at;
    return true;
  }
  const letOff = (who) => gun.by.delete(who);
  // (a place on the screen, that far into it)
  const into = (x, y, z, o) => { const t = tanV(lens.fov); return o.set(((x / view.w) * 2 - 1) * t * (view.w / view.h) * z, (1 - (y / view.h) * 2) * t * z, -z).applyQuaternion(lens.q).add(lens.p); };
  // (how far it is the mouse that says where)
  const pointed = () => Math.max(gaze.k, yoke.k, yoke.a);
  // (where it would fire: ahead of its nose; or, looking round, at what it looks at)
  const heading = (o) => { aim(ship.yaw, ship.pitch, o); const k = pointed(); return k > 1e-3 ? o.lerp(Math.max(yoke.k, yoke.a) >= gaze.k ? into(yoke.x, yoke.y, 700, u1).sub(ship.p).normalize() : into(gaze.x, gaze.y, 700, u1).sub(ship.p).normalize(), clamp01(k)).normalize() : o; };
  function seek(dt) {
    if (gun.point) into(gun.point.x, gun.point.y, 700, way1).sub(ship.p).normalize(); else heading(way1);
    // (the search: it knows what is meant from farther off)
    const found = got('search'), cone = fight.on ? (soft ? 0.27 : 0.19) * (found ? 1.35 : 1) : GUN.cone[soft ? 1 : 0] * (found ? 2.3 : 1), least = found || fight.on ? 0.82 : 0.94; // (in the fight its arm goes to whoever is about ahead)
    let best = 1e9, n = null;
    for (const o of prey()) {
      if (o.gone || o.k < 0.35) continue;
      const d = a.subVectors(o.p, ship.p).length(), along = a.dot(way1);
      if (d > GUN.far || d < o.r + 5 || along < d * least) continue;
      const off = Math.max(0, Math.acos(Math.min(1, along / d)) - (o.r / d) * 0.8), mine = o === gun.lock;
      if (off > cone * (mine ? 1.45 : 1)) continue;
      const k = off + d * 1.1e-4 - (mine ? 0.028 : 0) + (o.kind === 'boss' && G9.link > 0 ? 1 : 0); // (shut in its shield, it is not the one to shoot at)
      if (k >= best) continue;
      // (nor through a world)
      a.divideScalar(d);
      if (space.bodies.some((W) => { const t = b.subVectors(W.c, ship.p).dot(a); return t > 0 && t < d && b.lengthSq() - t * t < W.r * W.r; })) continue;
      if (o.foe && !den.sees(ship.p, o.p)) continue;
      best = k;
      n = o;
    }
    // (held in the sight for a moment, it is known: from then on what hits it is worth more)
    gun.spec = n && n === gun.lock && n.foe && got('search') ? Math.min(1, gun.spec + dt / 0.9) : 0;
    gun.lock = n;
    if (n) { aimed.copy(n.p); if (n.v) aimed.addScaledVector(n.v, n.p.distanceTo(ship.p) / space.shots.SHOT.v); } else aimed.copy(ship.p).addScaledVector(way1, 620);
  }
  function stepGun(dt) {
    const on = fires(), A = guide.aim;
    if (!on && mode !== 'home') { gun.by.clear(); gun.owed = 0; gun.lock = gun.point = null; gun.idle = 99; }
    // (its hands are taken)
    if (loading()) { gun.owed = 0; gun.idle = Math.max(gun.idle, GUN.up); }
    const wants = on && !loading() && !fetch1.busy && (gun.by.size > 0 || gun.owed > 0);
    gun.next -= dt;
    gun.idle = wants ? 0 : gun.idle + dt;
    A.kick *= 1 - damp(12, dt);
    const up1 = gun.idle < GUN.up;
    A.k += ((up1 ? 1 : 0) - A.k) * damp(up1 ? 19 : 4.5, dt);
    if (A.k < 2e-3) A.k = 0;
    if (!on) return;
    if (gun.point && gun.idle > 0.5) gun.point = null;
    seek(dt);
    project(aimed, a);
    if (a.z > 0) {
      const x = (a.x * 0.5 + 0.5) * view.w, y = (0.5 - a.y * 0.5) * view.h, k = A.k < 0.05 ? 1 : damp(20, dt);
      A.x += (x - A.x) * k;
      A.y += (y - A.y) * k;
    }
    if (wants && gun.next <= 0 && A.k > 0.8) shoot(); // (once the arm is out)
  }
  function shoot() {
    const i = (gun.arm ^= 1), him = window.avatarGuide, palm = him && him.palm ? him.palm() : null;
    project(ship.p, a);
    const z = Math.max(2, a.z) + 0.7;
    into(palm ? palm[0] : guide.x + 0.3 * guide.h, palm ? palm[1] : guide.y - 0.12 * guide.h, z, muzzle);
    // (it goes on with the speed of who fires it: held off that much, it still goes straight there)
    const v = space.shots.SHOT.v;
    u1.subVectors(aimed, muzzle).normalize();
    b.copy(ship.v).addScaledVector(u1, -ship.v.dot(u1));
    way1.copy(u1).multiplyScalar(Math.sqrt(Math.max(0.2, 1 - b.lengthSq() / (v * v)))).addScaledVector(b, -1 / v);
    if (got('chain') && gun.lock && gifts.charge > 1.5) lance(gun.lock); else {
      space.shots.fire(muzzle, way1, ship.v, { to: got('search') ? gun.lock : null });
      if (grown('gen')) variants();
    }
    guide.aim.kick = 1;
    body.v.give += 0.55;
    body.v.roll += i ? -0.14 : 0.14;
    shake = Math.max(shake, 0.09);
    gun.next = GUN.every;
    if (gun.owed > 0) gun.owed--;
    sfx('shot', { rate: 0.97 + 0.06 * i });
  }
  // Of one shot, two more: each of them off to something else there is to hit, or beside it.
  const said2 = new V3();
  function variants() {
    let o1 = null, own = 0;
    for (const side of [-1, 1]) {
      let n = null, best = 1e9;
      for (const o of prey()) {
        if (o.gone || o.k < 0.35 || o === gun.lock || o === o1) continue;
        const far = said2.subVectors(o.p, muzzle).length(), fore = said2.dot(way1), aside = Math.sqrt(Math.max(0, far * far - fore * fore));
        if (far > 620 || far < o.r + 8 || aside > fore * 0.5) continue;
        const k = far + aside * 1.2 + (said2.dot(R0.R) - way1.dot(R0.R) * fore) * side * -0.6;
        if (k < best) { best = k; n = o; }
      }
      o1 = n;
      if (n && n.foe) own++;
      if (n) said2.subVectors(n.p, muzzle).normalize().lerp(way1, 0.35); else said2.copy(way1).addScaledVector(R0.R, 0.055 * side).addScaledVector(R0.U, 0.018);
      space.shots.fire(muzzle, said2.normalize(), ship.v, { to: n, agent: true });
    }
    if (own > 1) credit('gen', '<b>Microfrontends</b> um tiro para cada alvo');
  }
  // ---------- what it can do for having found it ----------
  const dashes = () => got('thrust') || (fight.on && !fight.free);
  // Thrown forward, all its jets at once.
  function dash() {
    if (fight.on) { sidestep(0); return; }
    if (!dashes() || gifts.rest > 0 || pass || loading() || (mode !== 'hand' && !takeOff())) return;
    gifts.rest = 1.25;
    gifts.dash = 0;
    boostT = Math.max(boostT, 1.0);
    out.moved = true;
    out.idle = 0;
    pace1.speed = Math.max(pace1.speed, (soft ? FLY.soft : FLY).boost * 6);
    space.relics.burst(ship.p, aim(ship.yaw, ship.pitch, way1), ship.v);
    flash = Math.max(flash, 0.05);
    shake = Math.max(shake, 0.5);
    body.v.give += 3.5;
    guide.dash = 1;
    whirl(5);
    sfx('dash');
  }
  // In the fight, out from under a shot: over to its left (-1) or its right (1), once round
  // itself on the way; nobody is without that. (0: from the one key there is on a phone, to the side
  // it is leaning, or else away from what is coming.) The power found makes it a longer one, there
  // again sooner, and one that rams.
  // It rolls over once round its own length, laid out flat, and slides across as it turns: the one
  // follows from the other (rolled: how much of both is done, at u of the way), fast out of the first
  // instant and slower and slower into the last, so there is no edge to it anywhere.
  // T: how long that takes; d, far: how far over (with the power found)
  // rest, soon: till the next; and with the power found there are two of them, one right after the
  // other (next), and the second is there again two later
  const SLIP = { t: 0.50, rest: 0.95, soon: 0.72, next: 0.42, two: 1.9, T: 0.80, d: 62, far: 80, k: 3.0 };
  const rolled = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.pow(1 - u, SLIP.k) * (1 + SLIP.k * u));
  const vault = { t: 9, side: 1, spin: 0, k: 0, out: 0, spin0: 0, out0: 0 }; // (k: how much it is a roll, 0..1; out: how far off ahead of whoever looks)
  // (on every frame of a fight: over, by what of it is new)
  function stepSlide(dt) {
    if (vault.t > 2) { vault.k = vault.out = vault.spin = 0; return; }
    const u0 = vault.t / SLIP.T, u1 = (vault.t += dt) / SLIP.T, s = rolled(u1);
    ship.p.addScaledVector(fight.over, s - rolled(u0));
    const u2 = 1 - smooth(u1 / 0.5); // (what there was left of the one before it, still to be done)
    vault.spin = vault.side * TAU * rolled(u1 * 0.94) + vault.spin0 * u2;
    vault.k = smooth(u1 / 0.24) * (1 - smooth((u1 - 0.62) / 0.62));
    vault.out = s * (1 - smooth((u1 - 0.42) / 1.1)) + vault.out0 * u2;
  }
  function sidestep(side) {
    if (!fight.on || gifts.rest > 0 || pass || loading() || fight.down || (mode !== 'hand' && !takeOff())) return;
    if (!side) side = Math.abs(ship.lean) > 0.25 ? Math.sign(ship.lean) : den.clearer(R0.R);
    const more = got('thrust');
    fight.slip = SLIP.t;
    fight.side1 = side;
    fight.leapt = clock;
    fight.leaps++;
    fight.taught = 9;
    fight.over.copy(R0.R).multiplyScalar((more ? SLIP.far : SLIP.d) * side);
    const on = vault.t < 1.6;
    Object.assign(vault, { spin0: on ? vault.spin - Math.round(vault.spin / TAU) * TAU : 0, out0: on ? vault.out * vault.side * side : 0, t: 0, side });
    const pair = more && gifts.two <= 0;
    if (more && !pair && gifts.rest <= 0 && gifts.two > SLIP.two - 1) credit('thrust', '<b>Da ideia ao ar</b> duas esquivas seguidas');
    gifts.rest = pair ? SLIP.next : more ? SLIP.soon : SLIP.rest;
    if (pair) gifts.two = SLIP.two;
    if (grown('wings')) { fight.reap.t = 0; fight.reap.been.clear(); guide.slash = 1; }
    out.moved = true;
    out.idle = 0;
    guide.dash = 1;
    swing.roll -= side * 0.5;
    loop.last = clock;
    loop.t = 9;
    // (thrown off on the side it leaves)
    space.shots.jet(ship.p, u1.copy(R0.R).multiplyScalar(-side), ship.v);
    sfx('dash', { rate: 1.18 });
  }
  // Its shield, touched by that one.
  function warded(o) {
    relics.guard(u1.subVectors(o.p, ship.p).normalize());
    if (gifts.guard > 0.35) sfx('shield', { rate: 1.12 });
    gifts.guard = 0;
    guide.ward = 1;
  }
  // The lance: to that rock, and from there to the next, each a step from the last.
  function lance(o) {
    gifts.charge = 0;
    if (o.foe) credit('chain', '<b>Automação</b> o raio salta de alvo em alvo');
    gifts.hop = { from: muzzle.clone(), o, t: 0, left: soft ? 4 : 5, been: new Set() }; // (from: where it is to go on from)
    sfx('chain');
  }
  function stepHop(dt) {
    const H = gifts.hop;
    if (!H || (H.t -= dt) > 0) return;
    const o = H.o, d = u1.subVectors(o.p, H.from).length();
    H.t = 0.075;
    H.been.add(o);
    const hit = o.gone ? null : space.shots.cast(H.from, u1.divideScalar(d), d + 2, 1.6), to = hit ? hit.p.clone() : o.p.clone();
    if (H.been.size === 1) relics.link(muzzle, to, 0.8, ship.p); else relics.link(H.from, to, 1.5);
    if (hit) space.shots.strike(hit, u1, 5);
    H.from = o.p.clone();
    let n = null, best = fight.on ? 280 : 190;
    if (--H.left > 0) for (const q of prey()) {
      if (q.gone || q.k < 0.35 || H.been.has(q)) continue;
      const far = b.subVectors(q.p, o.p).length() - q.r;
      if (far < best && b.subVectors(q.p, ship.p).dot(F) > 20) { best = far; n = q; }
    }
    if (n) H.o = n; else gifts.hop = null;
  }
  // The agents: whatever the guide shoots at, each of them takes on one more by itself.
  const team = [{ next: 0, o: null, at: 0 }, { next: 0.2, o: null, at: 0 }];
  function stepTeam(dt, wants) {
    team.forEach((M, i) => {
      const D = relics.drones[i];
      M.next -= dt;
      D.face += ((M.o && D.hot > 0 ? M.at : 0) - D.face) * damp(9, dt);
      if (!wants || !got('agents') || D.on < 0.7) return;
      if (D.hot <= 0) M.next = Math.max(M.next, 0.14 + 0.07 * i); // (its arm comes up first, as the guide's does)
      D.hot = 0.6;
      if (M.next > 0) return;
      let best = 1e9, n = null;
      for (const o of prey()) {
        if (o.gone || o.k < 0.35 || o === team[1 - i].o || (o === gun.lock && o.r < 8)) continue;
        const far = a.subVectors(o.p, D.p).length(), k = far * (o === M.o ? 0.7 : 1) * (a.dot(R0.R) * D.seen.arm < 0 ? 2.5 : 1); // (each on its own side)
        if (far < 560 && far > o.r + 6 && k < best && a.dot(F) > far * 0.72) { best = k; n = o; }
      }
      M.o = n || gun.lock;
      M.next = n || gun.lock ? 0.30 + 0.08 * Math.random() : 0.15;
      if (!M.o) return;
      const far = a.subVectors(M.o.p, D.p).length();
      if (M.o.v) a.addScaledVector(M.o.v, far / space.shots.SHOT.v);
      M.at = clamp(Math.atan2(a.dot(R0.R), a.dot(F)), -0.8, 0.8);
      space.shots.fire(b.copy(D.p).addScaledVector(F, 0.5).addScaledVector(R0.R, 0.32 * D.seen.arm), a.normalize(), ship.v, { to: M.o, agent: true });
      D.kick = 1;
      if (M.o.foe) credit('agents', '<b>Supervisão humana</b> os agentes atiram com você');
      sfx('shot', { rate: 1.55, gain: 0.4 });
    });
  }
  // ---------- the core in its chest ----------
  // Held, it is loaded: the guide stops, turns its chest to us and gathers all there is about it
  // into that, between its hands, and we are drawn in to it; let go of once it is full, all of
  // that goes off at once, and out to the end of what there is to be seen every rock is broken as
  // it gets there (flight-nova.js). Let go of before, it only sinks back. And ten seconds till it
  // can again, which the lamps round it count.
  //   tap: shorter than that it was a click, and that is a shot; T: how long it takes to load;
  //   fit: from there on it is loaded; keep: how long it can be held then; gap: till it can
  //   again; stop: how long all of it stands still as it goes off (s)
  const NOVA = { tap: 0.17, T: 1.55, fit: 0.985, keep: 2.2, gap: 10, stop: 0.12 };
  const loading = () => nova.k > 0.01 || nova.stop > 0 || nova.go < 0.9;
  // who: the mouse, or the key on the screen (true: it is that it was pressed for)
  function prime(who) {
    if (!got('core') || pass || relics.taking || weather.taking || nova.stop > 0) return false;
    if (!nova.by.size) nova.held = 0;
    nova.asked = false;
    nova.by.add(who);
    return true;
  }
  function let1(who) {
    if (!nova.by.delete(who) || nova.by.size) return;
    nova.let = clock;
    if (nova.held <= NOVA.tap) { if (who === 'right' && mode === 'hand') trigger(null, 1); } else if (nova.k >= NOVA.fit) burst();
    nova.held = 0;
  }
  function burst() {
    nova.by.clear();
    nova.held = 0;
    nova.stop = NOVA.stop;
    nova.rest = NOVA.gap;
    guide.slow = 0.04; // (and not a sound: it is heard as it lands)
  }
  // (once it has stood still)
  function boom() {
    guide.slow = 1;
    sfx('nova');
    nova.k = nova.full = 0;
    nova.go = 0;
    nova.heard = 0;
    nova.ear = 0;
    space.nova.fire(nova.c, R0.R, R0.U, a.crossVectors(R0.R, R0.U));
    flash = Math.max(flash, 0.06);
    nova.flash = view.tall ? 0.26 : 0.3;
    shake = 1.9;
    body.v.give += 9;
    swing.fov += 120;
    // (and it is thrown back by it, off from us)
    nova.u = view.tall ? 33 : 43;
    if (snd2().thud) snd2().thud();
    controls.live.textContent = 'Super ataque disparado';
  }
  const snd2 = () => window.abissalAudio || {};
  function stepNova(dt, real) {
    const N = nova, C = guide.core, by = mode === 'hand' && !pass && !relics.taking && !weather.taking;
    N.go += dt;
    N.no *= 1 - damp(5, real);
    N.ready *= 1 - damp(2.4, real);
    N.flash = (N.flash || 0) * (1 - damp(13, dt));
    if (N.rest > 0 && N.stop <= 0) {
      const was = N.rest;
      N.rest = Math.max(0, N.rest - real);
      if (was > 0 && !N.rest) { N.ready = 1; if (roams()) { sfx('nova-ready'); chest1(); } }
    }
    if (N.by.size) {
      N.held += real;
      // (it is loaded in the air only: that is no way to take off)
      if (N.held > NOVA.tap && mode !== 'hand') { N.by.clear(); N.held = 0; }
    }
    const holds = N.by.size > 0 && N.held > NOVA.tap && by, on = holds && N.rest <= 0 && N.stop <= 0;
    if (holds && !on && N.stop <= 0 && !N.asked && N.go > 1) {
      N.asked = true;
      N.no = 1;
      sfx('nova-no');
      note = { t: `Núcleo recarregando: ${Math.ceil(N.rest)} s`, till: clock + 1.6 };
    }
    if (N.stop > 0) { /* (as it is) */ } else if (on) {
      if (N.k < 0.01) { N.side = Math.abs(ship.lean) > 0.1 ? Math.sign(ship.lean) : ship.yawV < 0 ? -1 : 1; gun.by.clear(); if (!N.seen) N.seen = 1; }
      // (hard at first, and harder the more there is in it already)
      N.k = Math.min(1, N.k + (dt / NOVA.T) * mix(1.25, 0.8, N.k));
      const i1 = Math.min(2, Math.floor(N.k * 3));
      if (i1 !== N.phase) { N.phase = i1; if (i1) sfx('signal', { rate: 0.8 + 0.22 * i1, gain: 0.7 }); if (fight.on) fight.duel.tip(`<b>${PHASES[i1]}</b> fase ${i1 + 1} de 3`, 1.6); }
      if (N.k >= 1) {
        if (!N.full && fight.on) fight.duel.tip('<b>Tudo pronto</b> solte quando decidir', 2.4);
        if (!N.full) { sfx('nova-full'); N.ready = Math.max(N.ready, 0.6); }
        N.full += dt;
        if (N.full > NOVA.keep) burst();
      }
      shake = Math.max(shake, (0.10 + 0.32 * N.k * N.k) * (soft ? 0.7 : 1));
    } else {
      if (N.k > 0.2 && N.full === 0 && !N.by.size && N.sunk !== true) { N.sunk = true; sfx('nova-no', { gain: 0.7 }); }
      N.k = Math.max(0, N.k - dt * 2.6);
      N.full = 0;
      N.phase = -1;
      if (!N.k) N.sunk = false;
    }
    if (mode !== 'hand' && N.stop <= 0) { N.k = N.full = 0; N.by.size && N.held > NOVA.tap && N.by.clear(); }
    // how it stands, and how near we are
    const turned1 = N.k > 0.01 || N.go < 1.12;
    pull(N, 'face', N.v, turned1 && mode === 'hand' ? 1 : 0, turned1 ? 9.5 : 5.2, 1, dt);
    pull(N, 'near', N.v, N.k > 0.01 && N.go > 1 ? smooth(clamp01(0.35 + N.k * 1.6)) : N.go < 0.7 ? 0.6 : 0, N.go < 2 ? 3.2 : 5.2, 1, dt);
    pull(N, 'wide', N.v, N.go < 0.8 ? 1 : 0, N.go < 0.8 ? 30 : 6, 1, dt);
    if (mode !== 'hand') { N.near = N.v.near = 0; }
    // What it does to it: the more there is in there the harder it is pushed off, beat by beat; and
    // as that goes off it is thrown, flies on, catches itself, and hangs there till we are with it.
    if (mode !== 'hand' || pass) N.off = N.off0 = N.u = 0; else if (N.stop <= 0) {
      if (N.go < 2.6) {
        N.off += N.u * dt;
        N.u *= Math.exp(-dt * mix(2.9, 6.5, ramp(N.go, 0.38, 0.8)));
        N.off *= 1 - damp(3.4 * ramp(N.go, 0.72, 1.9), dt);
      } else {
        const beat = Math.pow(0.5 + 0.5 * Math.sin(N.held * 8.4 - 1.2), 3), to = N.k * N.k * ((view.tall ? 3.6 : 4.8) + 0.5 * beat), was = N.off;
        N.off += (to - N.off) * damp(to > N.off ? 7 : 3.4, dt);
        N.u = N.k > 0.01 ? Math.max(0, (N.off - was) / Math.max(dt, 1e-4)) : 0;
      }
    }
    pull(N, 'back', N.v, N.go > 0.05 && N.go < 0.42 ? 1 : 0, N.go < 0.42 ? 19 : 9, 1, dt);
    pull(N, 'hold', N.v, N.go > 0.36 && N.go < 0.98 ? 1 : 0, N.go < 0.98 ? 10 : 6, 0.85, dt);
    // the rocks, heard to go: the near ones each for itself, and then so many at once that it is one long roll
    if (N.go < 2.2 && space.nova.T.all > N.heard && (N.ear -= dt) < 0) {
      N.heard = space.nova.T.all;
      N.ear = 0.13;
      const far = clamp01(space.nova.T.R / 1700);
      sfx('rock-break', { gain: mix(0.95, 0.22, far), rate: mix(0.78, 1.18, Math.random()) * mix(1, 0.8, far) });
    }
    if (N.go < 1.6) shake = Math.max(shake, 0.8 * Math.exp(-N.go * 3.2));
    if (snd2().core) snd2().core(N.stop > 0 ? 0 : N.k, N.full > 0 ? 1 : 0);
    Object.assign(C, { has: N.has, k: smooth(N.k), full: N.full > 0 || N.stop > 0 ? 1 : 0, face: clamp01(N.face), wide: clamp01(N.wide), back: clamp01(N.back), hold: clamp01(N.hold), go: N.go, rest: 1 - N.rest / NOVA.gap, ready: N.ready, no: N.no });
  }
  const chest1 = () => { guide.gift = Math.max(guide.gift || 0, 0.45); };
  // (what is drawn of it: where on the screen it is; how far the bend it puts in the picture has got)
  const NV = { k: 0, c: nova.c, x: 0, y: 0, r: 0, s: 0, pull: 0, dark: 0, flash: 0 };
  function blast1() {
    const N = nova, t = N.go, him = window.avatarGuide, q = him && him.heart ? him.heart() : null, x = q ? q[0] : guide.x, y = q ? q[1] : guide.y;
    if (t > 0.05) {
      N.x = (x / view.w) * 2 - 1;
      N.y = 1 - (y / view.h) * 2;
      project(ship.p, a);
      into(x, y, Math.max(2, a.z), N.c);
    }
    const hush = N.stop > 0 ? 1 - N.stop / NOVA.stop : 0;
    NV.k = mode === 'hand' ? smooth(N.k) : 0;
    NV.x = N.x;
    NV.y = N.y;
    NV.r = 0.05 + 3.3 * (1 - Math.exp(-t * 1.35));
    NV.calm = false;
    NV.s = t < 1.8 ? 0.20 * Math.exp(-t * 2.2) * (soft ? 0.75 : 1) : 0;
    NV.pull = NV.k * (0.050 * NV.k + 0.012 * Math.sin(clock * 41) * NV.k) + 0.20 * hush;
    NV.dark = Math.min(0.92, 0.70 * NV.k + 0.35 * hush + 0.75 * Math.exp(-t * 4.5) + 0.55 * called.dim);
    // (the wave its chest sends out bends what it goes by, a little: one ring of it at a time)
    if (called.t < 3 && t > 1.8) {
      const W = guide.wave, at = (i) => (2 * W.px[i]) / view.h, on = (r) => r > 0.01 && r < 2.3;
      if (!on(at(called.lens))) { called.bend = 0; called.lens = Math.max(0, W.px.findIndex((x, i) => on(at(i)))); }
      const r = at(called.lens);
      called.bend += (0.045 * ramp(r, 0.08, 0.4) * (1 - ramp(r, 1.3, 2.3)) - called.bend) * 0.4;
      NV.calm = true;
      NV.r = r;
      NV.s = called.bend * (soft ? 0.75 : 1);
    }
    NV.flash = N.flash || 0;
    return NV;
  }
  guide.slow = 1;
  guide.wave = { call: false, bar: 0, k: 0, t: 99, lag: RINGS, px: RINGS.map(() => 0) };
  guide.core = { has: nova.has, k: 0, full: 0, face: 0, wide: 0, back: 0, hold: 0, go: 99, rest: 1, ready: 0, no: 0 };
  // What is out there to be found: near enough it is the guide's, and says so.
  function stepGifts(dt) {
    const by = mode === 'hand' && !pass && !shownRound(), g = gifts;
    g.rest = Math.max(0, g.rest - dt);
    g.two = Math.max(0, g.two - dt);
    g.dash += dt;
    g.guard += dt;
    if (got('chain')) g.charge += dt;
    guide.dash = (guide.dash || 0) * (1 - damp(3, dt));
    guide.gift = (guide.gift || 0) * (1 - damp(1.7, dt));
    guide.gifts = g.has.size;
    g.near = null;
    for (const C of relics.cores) if (!C.got && !C.hid && (!g.near || C.d < g.near.d)) g.near = C;
    const N1 = g.near;
    if (by && N1 && !relics.taking && !weather.taking) {
      // (not with its core loaded, or going off: that comes first)
      if (N1.d < 66 + ship.speed * 0.05 && !(nova.k > 0.01 || nova.stop > 0 || nova.go < 1.6)) {
        relics.take(N1.i, ship, guide.gain.ready);
        evo.side = VIEW[N1.key];
        evo.cut = false;
        if (guide.gain.ready) note = null;
        sfx('relic');
        controls.live.textContent = `Melhoria encontrada: ${N1.name}`;
      } else if ((g.ping -= dt) < 0 && (N1.look > 0.45 || N1.d < (N1.call > 0.5 ? 900 : NEAR[1]))) {
        // (the nearer the sooner again; to who looks at it, and to who is right by it)
        const k = clamp01(N1.d / NEAR[0]);
        g.ping = mix(0.8, 3.4, k);
        sfx('signal', { gain: mix(0.8, 0.14, k), rate: mix(1.18, 0.96, k) });
      }
    }
    // (once in a visit, a moment after it is off)
    if (by && !g.told && !carried() && !fetch1.it && trail.next && out.t > 2.2 && !course) { g.told = 1; note = { t: coarse.matches ? 'Siga a corrente âmbar até a próxima parada' : ['O farol âmbar marca a próxima parada. As melhorias no caminho são opcionais', 'A luz âmbar mostra a próxima parada'], till: clock + 6, hunt: true }; }
    // (the story seen, the nearest of them is alight from anywhere: that it is, and where)
    const L1 = relics.lit;
    if (by && L1 && L1.call > 0.5 && !g.lit && !g.card && !note && !relics.taking && !weather.taking && !course && out.t > 2.2 && !out.near) { g.lit = 1; note = { t: coarse.matches ? 'O sinal de IA mais próximo está brilhando' : [`O sinal de IA mais próximo está brilhando ${L1.near}`, 'O sinal de IA mais próximo está brilhando'], till: clock + 6, hunt: true }; }
    if (g.card) {
      // (after the card of a world, never over it)
      g.clear = near >= 0 || g.way > 0 ? 0 : (g.clear || 0) + dt;
      const up = by && g.clear > 0.7 && !(relics.taking && relics.t < relics.HIT + 0.45) && !(weather.taking && weather.t < weather.HIT + 0.6);
      if (up && (g.card.k -= dt) < 0) g.card = stepOn(g.card.key);
      controls.showGift(up && !!g.card);
    } else controls.showGift(false);
    stage.classList.toggle('has-gift', controls.given);
    if (by) stepHop(dt); else g.hop = null;
    stepBay(dt);
  }
  // Its card: which step of the career it was, when and where; what that is, and what the guide can do
  // for it. (none: of all nine)
  function giftCard(C) {
    const o = C || WHOLE, t = o.say[coarse.matches ? 1 : 0] || o.say[0], when = o.at ? `${o.when} · ${o.at}` : o.when;
    controls.give({ count: `${when} · ${carried()} de ${CAREER.length}`, name: o.name, say: t });
    controls.live.textContent = `${o.name}, ${when}. ${t}`;
  }
  // Read, and gone: after the core, how that is let go of; after the last of them, the whole; and
  // else where the nearest of the rest is.
  function stepOn(key) {
    const n = CAREER.length - carried();
    if (!n && !gifts.whole) { gifts.whole = true; giftCard(null); return { i: 4.5, k: 7.5, key: 'whole' }; }
    if (key === 'core') { note = { t: coarse.matches ? 'Segure o botão do núcleo para carregar e solte' : 'Segure o botão direito para carregar e solte', till: clock + 6 }; return null; }
    if (!n || (note && !note.hunt)) return null;
    gifts.told = 1;
    const far = (o) => (o.special ? track.near : o.c.distanceTo(ship.p)), o1 = [...relics.cores, ...weather.zones].filter((o) => !o.got).reduce((p, o) => (far(o) < far(p) ? o : p));
    note = { t: coarse.matches ? (n > 1 ? `Faltam ${n} melhorias` : `Falta uma, ${o1.near}`) : n > 1 ? `Faltam ${n} melhorias. A mais próxima está ${o1.near}` : `Falta uma melhoria, ${o1.near}`, till: clock + 5.5, hunt: true };
    return null;
  }
  // ---------- into its hands ----------
  // gain: what avatar-gain.js is told. key, t, HIT, END: which of them, and how far that is; k: how much
  // of the guide is at it, 0..1; x, y, d, r: where it hung, as it is seen (px), how far off (in the
  // guide's own distance) and how large (px: one of its units); size: that, in units. has: those it wears;
  // and how each of them stands: two (dodges left), ward (the shield, how nearly there again; held:
  // it has just held one), spec (how well the one in its sight is known), load (the lance's)
  guide.gain = { ready: false, ask: () => relics.proto, on: false, key: '', n: 0, t: 0, HIT: 1.75, END: 3.5, k: 0, x: 0, y: 0, d: 1, r: 10, has: {}, two: 1, ward: 1, held: 0, spec: 0, load: 1, live: 0 };
  function stepFetch(dt) {
    const E = guide.gain, o = fetch1.it, on = !!o && o.handed;
    if (on && !E.on) E.n++;
    E.on = on;
    if (on) {
      E.key = (o === relics ? relics.cores : weather.zones)[o.which].key;
      E.t = o.t; E.HIT = o.HIT; E.END = o.END;
      project(o.at, a);
      if (a.z > 1.5) {
        project(ship.p, b);
        const f = view.h / 2 / tanV(lens.fov);
        E.x = (a.x * 0.5 + 0.5) * view.w; E.y = (0.5 - a.y * 0.5) * view.h;
        E.d = a.z / Math.max(1, b.z);
        E.r = ((o === relics ? (E.key === 'core' ? 6.4 : 4.2) : 5.6) * f) / a.z;
      }
    }
    const to = on && !(evo.cut && o.t > o.HIT) ? ramp(E.t, 0, 0.42) * (1 - ramp(E.t, E.END - 0.85, E.END - 0.1)) : 0;
    E.k += (to - E.k) * damp(on && !evo.cut ? 40 : 8, dt);
    if (E.k < 1e-3) E.k = 0;
    for (const C of relics.cores) E.has[C.key] = got(C.key);
    for (const Z of weather.zones) E.has[Z.key] = grown(Z.key);
    E.live = roams() ? 1 : 0;
    E.two = gifts.two > 0 ? 1 - gifts.two / SLIP.two : 1;
    E.ward = fight.on ? 1 - G9.shield / 9 : clamp01(gifts.guard / 0.6);
    E.held = Math.max(0, (E.held || 0) - dt * 1.9);
    if (guide.ward) { E.held = 1; guide.ward = 0; }
    E.spec = gun.spec;
    E.load = clamp01(gifts.charge / 1.5);
  }
  // ---------- the weather ----------
  // Into the middle of it, and what comes of that.
  function stepWeather(dt) {
    const by = mode === 'hand' && !course && !pass && !shownRound(), F1 = weather.feel;
    if (mode !== 'hand') evo.turn = evo.v.turn = 0;
    guide.sky = F1.flash;
    const E1 = guide.evo;
    E1.i = weather.taking ? weather.which : -1;
    E1.t = weather.t;
    for (const Z of weather.zones) E1.has[Z.i] = grown(Z.key);
    E1.out = roams() ? 1 : 0;
    E1.off = fight.dark && fight.back !== null;
    E1.k = weather.taking && !evo.cut ? ramp(weather.t, 0.15, 0.7) * (1 - ramp(weather.t, weather.END - 0.9, weather.END - 0.1)) : 0;
    stepFetch(dt);
    evo.grain += ((F1.i === 2 && mode === 'hand' ? 0.9 * F1.k * (1 - 0.55 * F1.eye) * (weather.taking ? 1 - ramp(weather.t, 0.6, weather.HIT) : 1) : 0) - evo.grain) * damp(3, dt);
    for (let i = evo.booms.length - 1; i >= 0; i--) if ((evo.booms[i].t -= dt) < 0) { const B = evo.booms.splice(i, 1)[0]; sfx('thunder', B); shake = Math.max(shake, 0.32 * B.gain); }
    // (heard from inside, and less of it in the middle, where it is still)
    const snd1 = window.abissalAudio;
    if (snd1 && snd1.on && snd1.sky) for (const Z of weather.zones) snd1.sky(Z.i, pass ? (Z.i === 1 ? 0.35 + 0.65 * pass.go : 0) : roams() ? Z.in * (1 - 0.45 * Z.eyeK) * (Z.got ? 0.75 : 1) : 0);
    if (!by) return;
    let N1 = null;
    for (const Z of weather.zones) {
      if (Z.d < Z.r * 1.3 && !evo.said.has(Z.key)) { evo.said.add(Z.key); note = { t: `${Z.where}: há algo no centro`, till: clock + 4.5 }; }
      if (!Z.got && (!N1 || Z.d < N1.d)) N1 = Z;
    }
    if (N1 && !weather.taking && !relics.taking) {
      if (N1.d < 50 + ship.speed * 0.1) {
        weather.take(N1.i, ship, guide.gain.ready);
        evo.side = guide.gain.ready ? VIEW[N1.key] : swing.yaw > 0 ? -1 : 1;
        evo.cut = false;
        note = null;
        sfx('relic', { rate: 0.8 });
        controls.live.textContent = `Melhoria encontrada: ${N1.name}`;
      } else if (N1.d < N1.r * 1.2 && (evo.ping -= dt) < 0) {
        const k = clamp01(N1.d / N1.r);
        evo.ping = mix(0.5, 2.2, k);
        sfx('signal', { gain: mix(0.9, 0.35, k), rate: mix(0.86, 0.7, k) });
      }
    }
    // What the storm left in him: whatever comes near, it feels, and strikes by itself.
    if (grown('neural') && !weather.taking && out.t > 0.8 && (evo.arc -= dt) < 0) {
      evo.arc = 0.14;
      let n = null, best = soft ? 95 : 118;
      for (const o of prey()) {
        if (o.gone || o.k < 0.5 || (o.r > 11 && !o.foe)) continue;
        const far = a.subVectors(o.p, ship.p).length() - o.r;
        if (far < best && a.dot(F) > 0.22 * far) { best = far; n = o; }
      }
      if (n) {
        const d = u1.subVectors(n.p, ship.p).length(), hit = space.shots.cast(ship.p, u1.divideScalar(d), d + 2, 1.6);
        evo.arc = 0.46;
        weather.bolt(ship.p, hit ? hit.p.clone() : n.p.clone(), { wide: 0.085, rough: 0.14, his: 1, life: 0.34, k: 0.95, forks: low ? 1 : 3, tie: ship.p });
        guide.zap = 1;
        if (hit) space.shots.strike(hit, u1, 3);
        sfx('zap', { rate: 0.94 + 0.14 * Math.random() });
      }
    }
    guide.zap = (guide.zap || 0) * (1 - damp(5, dt));
  }
  // ---------- aboard the ship ----------
  // Down on her ring (landing.deck): a card with what there is to be done there. It is the only
  // place where the guide is put back as it was made: her two arms go up it with a ring of light,
  // and what it had found comes off as that goes by, to be out there again, each where it was.
  // Asked for twice, with a few seconds for the second. Flown off in the middle of it, it is done.
  //   from, to: the ring on its way up (s); end: the arms back, and the card with it
  const BAY = { from: 0.9, to: 3.5, end: 4.5, sure: 5 };
  const bay = { on: false, sure: 0, t: -1, list: [], n: 0, done: false, here: 0 };
  const carried = () => gifts.has.size + evo.has.size + (nova.has ? 1 : 0);
  function bayCard() {
    const n = carried(), many = n > 1, sure = bay.sure > 0, busy = bay.t >= 0;
    const t = busy ? ['Voltando ao original', 'Os braços da nave retiram cada melhoria do robô.']
      : bay.done ? ['Robô original', 'As melhorias estão de volta na galáxia, cada uma no seu lugar.']
        : !n ? ['Robô original', 'Ainda não há nada para zerar. Encontre melhorias pela galáxia e volte aqui se quiser recomeçar.']
          : sure ? [many ? `Zerar as ${n} melhorias?` : 'Zerar a melhoria?', 'O robô volta ao original. Para ter tudo de novo, será preciso voar até cada uma.']
            : ['Voltar ao original', many ? `O robô leva ${n} das 9 etapas da carreira. Aqui ele pode devolver todas e recomeçar a busca.` : 'O robô leva 1 das 9 etapas da carreira. Aqui ele pode devolver e recomeçar a busca.'];
    controls.berth({ name: t[0], say: t[1], key: busy ? 'Zerando' : sure ? 'Confirmar' : 'Zerar melhorias', has: busy || n > 0, busy });
  }
  // one of them, off it
  function shed(key) {
    for (const o of [...relics.cores, ...weather.zones]) if (o.key === key) o.got = false;
    gifts.has.delete(key);
    evo.has.delete(key);
    evo.said.delete(key);
    if (key === 'thrust') controls.dashes(false);
    if (key === 'core') { nova.has = false; nova.rest = 0; controls.novas(false); track.set(false); core1.hid = true; trained.said = false; try { sessionStorage.removeItem('abissal_track'); } catch (e) { /* private mode */ } }
    guide.gift = Math.max(guide.gift || 0, 0.5);
    body.v.give += 1.1;
    if (!fight.hush) sfx('signal', { gain: 0.55, rate: 1.1 - 0.07 * bay.n });
  }
  function shedAll() {
    while (bay.n < bay.list.length) shed(bay.list[bay.n++]);
    bay.t = -1;
    bay.done = true;
    evo.arc = 0;
    Object.assign(gifts, { rest: 0, charge: 0, two: 0, hop: null, card: null, whole: false, told: 1 });
    try { sessionStorage.removeItem('abissal_relics'); sessionStorage.removeItem('abissal_evo'); sessionStorage.removeItem('abissal_core'); } catch (e) { /* private mode */ }
    controls.live.textContent = 'Melhorias zeradas. O robô voltou ao original.';
  }
  function askReset() {
    if (!aboard() || bay.t >= 0 || !carried()) return;
    if (!bay.sure) { bay.sure = clock + BAY.sure; controls.live.textContent = 'Zerar as melhorias? Acione de novo para confirmar.'; sfx('signal', { rate: 0.8 }); bayCard(); return; }
    bay.sure = 0;
    bay.t = 0;
    bay.n = 0;
    // (from its feet up, each as the ring gets to where on him it is: avatar-gain.js)
    const from = ['thrust', 'guard', 'chain', 'gen', 'core', 'wings', 'agents', 'neural', 'search'], at1 = (k) => { const i = from.indexOf(k); return i < 0 ? 3 : i; };
    bay.list = [...gifts.has, ...evo.has, ...(nova.has ? ['core'] : [])].sort((p, q) => at1(p) - at1(q));
    sfx('boots', { rate: 0.7, gain: 0.8 });
    bayCard();
  }
  const feet3 = new V3();
  function stepBay(dt) {
    const on = aboard(), W = objects.vessel, S = W.S;
    if (on !== bay.on) {
      bay.on = on;
      bay.sure = 0;
      bay.done = false;
      if (!on && bay.t >= 0) shedAll();
      if (on) { bayCard(); controls.live.textContent = `Na nave. ${controls.docked}`; }
      controls.aboard(on);
      document.documentElement.classList.toggle('is-aboard', on);
      say();
    }
    if (bay.sure && clock > bay.sure) { bay.sure = 0; bayCard(); }
    if (bay.t >= 0) {
      const was = bay.t;
      bay.t += dt;
      const u = clamp01((bay.t - BAY.from) / (BAY.to - BAY.from));
      while (bay.n < bay.list.length && u > (0.90 * (bay.n + 0.7)) / bay.list.length) shed(bay.list[bay.n++]);
      if (was < BAY.from && bay.t >= BAY.from) sfx('evolve', { rate: 0.62, gain: 0.6 });
      if (was < BAY.to && bay.t >= BAY.to) {
        guide.gift = 1;
        body.v.give += 2.4;
        relics.ring(ship.p, UP, ship.v, 0.6, 6.5, 0.8);
        sfx('boots', { rate: 0.62, gain: 0.7 });
      }
      if (bay.t >= BAY.end) { shedAll(); bayCard(); }
    }
    const go = bay.t >= 0 ? (bay.t - BAY.from) / (BAY.to - BAY.from) : -1, down = mode === 'home' && landing && landing.deck ? landing.t / Math.max(landing.T, 0.1) : 0;
    guide.strip = go >= 0 && go <= 1 ? go : -1;
    // (it stands there on its feet: nothing burns under it)
    guide.stand = down ? ramp(down, 0.84, 0.97) : Math.max(0, (guide.stand || 0) - dt * 5);
    if (!roams()) return;
    S.work = go;
    S.busy += ((bay.t >= 0 && bay.t < BAY.to + 0.15 ? 1 : 0) - S.busy) * damp(5, dt);
    S.aboard += ((on ? 1 : 0) - S.aboard) * damp(2.6, dt);
    S.call += (Math.max(ramp(down, 0.05, 0.5) * (1 - 0.65 * S.aboard), mode === 'hand' && aid.o === VESSEL ? 0.75 * (1 - ramp(VESSEL.d, 150, 520)) : 0) - S.call) * damp(3, dt);
    W.watch(feet3.copy(ship.p).addScaledVector(UP, -BODY * 0.46), lens.p);
  }
  guide.blow = { on: false, n: 0, x: 0, y: 0, z: 0, k: 0, worn: 0 }; // where it is hit, as it is seen, and how badly off it is
  guide.evo = { has: [false, false, false], i: -1, t: 0, k: 0, out: 0, HIT: weather.HIT, END: weather.END };
  Object.assign(weather.on, {
    // (him, in the fog: heard from as far as he is seen, the farther the less; the music aside for it)
    comes(on) { const k = 0.7 * (1 - 0.7 * ramp(weather.zones[2].d, 500, 2600)); sfx(on ? 'reform' : 'dissolve', { gain: k * 0.5, rate: on ? 0.82 : 0.9 }); },
    says(n, d, T1) { sfx(`him-${n + 1}`, { gain: mix(1, 0.34, ramp(d, 500, 2700)) }); const snd = window.abissalAudio; if (snd && snd.dip) snd.dip(0.45, T1); },
    hush() { const snd = window.abissalAudio; if (snd && snd.hush) snd.hush('him-'); },
    // (the farther the later, and the duller)
    thunder(far, his) { if (evo.booms.length < 3) evo.booms.push({ t: far / 420, gain: clamp(1.15 - far / 420, 0.25, 1), rate: his ? 1.12 : mix(1.05, 0.8, clamp01(far / 300)) }); if (his) { guide.zap = 1; sfx('zap'); } },
    hit(i) {
      flash = Math.max(flash, 0.05);
      shake = Math.max(shake, 0.75);
      body.v.give += 4;
      guide.gift = 1;
      evo.has.add(weather.zones[i].key);
      try { sessionStorage.setItem('abissal_evo', [...evo.has].join(',')); } catch (e) { /* private mode */ }
      sfx('evolve');
      if (i === 1) sfx('wings');
    },
    got(i) {
      const Z = weather.zones[i];
      gifts.card = { i: 5 + i, k: 9, key: Z.key };
      gifts.clear = 1; // (at once)
      giftCard(Z);
    },
  });
  guide.mates = relics.mates; // (its agents are drawn with it: avatar-scene.js)
  relics.on.got = (i) => {
    const C = relics.cores[i];
    if (C.special) {
      nova.has = true;
      nova.rest = 0;
      nova.ready = 1;
      try { sessionStorage.setItem('abissal_core', '1'); } catch (e) { /* private mode */ }
      controls.novas(true);
      track.taken = true;
      sfx('evolve', { rate: 0.8 });
      if (note && /Treino/.test(String(note.t))) note = null;
    } else gifts.has.add(C.key);
    try { sessionStorage.setItem('abissal_relics', [...gifts.has].join(',')); } catch (e) { /* private mode */ }
    gifts.card = { i: C.special ? 10 : C.h, k: C.special ? 8.5 : 7.5, key: C.key };
    gifts.charge = 2;
    gifts.two = 0;
    if (note && note.hunt) note = null;
    giftCard(C);
    controls.dashes(got('thrust'));
    guide.gift = 1;
    flash = Math.max(flash, 0.10);
    shake = Math.max(shake, 0.3);
    body.v.give += 3;
    buzz([16, 30, 34]);
    if (!relics.handed) whirl(0);
  };

  // (heard as far off as it is)
  const from1 = (id, p, k = 1, rate = 1) => sfx(id, { gain: k * clamp(1.12 - p.distanceTo(ship.p) / (fight.on ? 1000 : 640), 0.10, 1), rate });
  Object.assign(space.shots.on, {
    hit(o, p) { from1('rock-hit', p, 0.9, 1.15 - Math.min(0.3, o.r * 0.02)); },
    broke(o, p) { shake = Math.max(shake, clamp((1.5 * o.r) / (10 + p.distanceTo(ship.p) * 0.16), 0, 0.85)); from1('rock-break', p, 1, clamp(1.28 - o.r * 0.028, 0.72, 1.25)); },
    held(W, p) { from1('shield', p); },
    hoop(h) { const i = hoops.indexOf(h); if (i >= 0) space.lightHoop(i); },
  });

  function skirt(c, keep, room, most) {
    const d = a.subVectors(ship.p, c).length();
    if (d > keep + room) return;
    a.divideScalar(d);
    const into = -a.dot(F);
    if (into <= 0 || into > most) return;
    b.copy(F).addScaledVector(a, into + 0.12);
    if (b.lengthSq() < 0.04) b.copy(upG);
    const k = ramp((keep + room - d) / room, 0, 0.8) * ramp(into, 0, 0.25);
    round1.yaw += clamp(wrapPi(yawOf(b) - ship.yaw) * 3, -1.4, 1.4) * k;
    round1.pitch += clamp((pitchOf(b) - ship.pitch) * 3, -1.2, 1.2) * k;
  }

  // ---------- the training track ----------
  // The next ring, as something to fly for (lure): → how much of the help with it there is.
  function toRing(best) {
    const o = track.next;
    if (!o && track.all && !nova.has && !core1.got) {
      // (all of them flown through: on to the cradle)
      const d = a.subVectors(TRACK.end.p, ship.p).length();
      if (d > 1500 || a.dot(F) < (d < 500 ? 0.3 : 0.85) * d) return 0;
      lure.d = d;
      lure.c.copy(TRACK.end.p);
      return 1;
    }
    if (!o || (track.taken && !track.lap)) return 0;
    const d = a.subVectors(o.p, ship.p).length(), on = a.dot(F) / Math.max(d, 1);
    // (just through the one before it, it is helped round to it from wherever that has left it)
    if (d < 760 ? on < (soft ? 0.3 : o.i === track.last + 1 && track.since < 3.5 ? -0.6 : 0.5) : d > 2600 || on < Math.max(0.93, best)) return 0;
    // (come at from in front: to a point before it, till it is close)
    const into = a.dot(o.dir) > 0 ? mix(-0.32 * d, 24, 1 - ramp(d, 50, 190)) : 0;
    lure.d = d;
    lure.c.copy(o.p).addScaledVector(o.dir, Math.max(-80, into));
    return Math.max(0.01, 1 - ramp(d, 430, 800));
  }
  // Flown through; or all but: right by the rim it is drawn in to where it is clear of it.
  function stepTrack(dt) {
    for (const o of track.rings) {
      const side = a.subVectors(ship.p, o.p).dot(o.dir);
      if (Math.abs(side) > 90) { o.side = side; continue; }
      a.addScaledVector(o.dir, -side);
      const l = a.length(), keep = 0.72 * o.r, wide = o.r * (soft ? 2.1 : 1.9);
      if (l > keep && l < wide && side * ship.v.dot(o.dir) < 0) ship.p.addScaledVector(a, -((l - keep) / l) * damp(soft ? 5.5 : 7.5, dt) * (1 - ramp(Math.abs(side), 25, 90)));
      // (on its way through, for sure: it lights up)
      const pace = -Math.sign(side) * ship.v.dot(o.dir), in1 = Math.abs(side) / Math.max(pace, 1);
      if (!o.done && pace > 30 && in1 < 0.42) {
        c.copy(ship.v).addScaledVector(o.dir, -ship.v.dot(o.dir)).multiplyScalar(in1).add(a);
        if (c.length() < o.r * 1.1) track.near1(o, c.add(o.p));
      }
      if (o.side * side < 0 && Math.abs(o.side) < 60 && l < o.r * 1.02) track.through(o, c.copy(ship.p), ship);
      o.side = side;
    }
    if (!trained.said && !track.all && !nova.has && track.near < 900) { trained.said = true; note = { t: coarse.matches || !line1.open ? `${track.name}: passe pelas ${track.n} argolas` : [`${track.name}: passe pelas ${track.n} argolas · <kbd>E</kbd> ${line1.key}`, `${track.name} · <kbd>E</kbd> ${line1.key}`], till: clock + 5 }; }
  }
  // (five notes, and the same an octave up: from ring to ring it rises)
  const NOTES = [0, 2, 4, 7, 9];
  track.on.through = (o, again) => {
    const i = Math.max(0, track.count - 1), free1 = again && !track.lap;
    sfx('ring', { rate: 0.72 * Math.pow(2, (NOTES[i % 5] + 12 * Math.floor(i / 5)) / 12), gain: free1 ? 0.5 : 1 });
    pace1.speed = Math.max(pace1.speed, 0);
    ship.speed = Math.max(ship.speed, (soft ? 128 : 150) + 7 * track.run);
    body.v.give += 1.6;
    guide.gift = Math.max(guide.gift || 0, 0.5);
    relics.ring(o.p, o.dir, W1.v0, o.r * 0.9, o.r * 1.9, 0.6);
    whirl(3.4);
    choose(out.near || chart.nearest(ship.p));
    if (free1) return;
    controls.live.textContent = `Argola ${track.count} de ${track.n}`;
    note = { t: `Argola ${track.count} de ${track.n}`, till: clock + 2 };
    if (!nova.has) try { sessionStorage.setItem('abissal_track', track.rings.filter((q) => q.done).map((q) => q.i).join(',')); } catch (e) { /* private mode */ }
    if (!track.all) return;
    shake = Math.max(shake, 0.25);
    if (nova.has) { note = { t: 'Volta completa', till: clock + 3.5 }; sfx('nova-ready'); return; }
    note = { t: 'Treino completo: pegue o núcleo', till: clock + 4.5 };
    controls.live.textContent = note.t;
  };
  track.on.opening = () => { sfx('cradle'); };
  track.on.there = () => {
    core1.hid = false;
    relics.ring(TRACK.end.p, TRACK.end.dir, W1.v0, 6, 95, 1.1);
    flash = Math.max(flash, 0.05);
    shake = Math.max(shake, 0.35);
    choose(out.near || chart.nearest(ship.p));
  };

  // ---------- the hoops ----------
  let hoops = [], rings = [];
  function layRoad() {
    hoops = [];
    rings = ringsOf(voyage);
    road = wholeRoad(voyage);
    // (where one turns off it to each region of weather: the nearest it comes to that)
    for (const Z of weather.zones) {
      let least = 1e9;
      Z.from = Z.from || new V3();
      for (let i = 0; i < road.length - 1; i++) {
        b.subVectors(road[i + 1], road[i]);
        c.copy(road[i]).addScaledVector(b, clamp01(a.subVectors(Z.c, road[i]).dot(b) / b.lengthSq()));
        const d = c.distanceTo(Z.c);
        if (d < least) { least = d; Z.from.copy(c); }
      }
    }
    if (chart) chart.lay();
    const at = { p: START.p.clone(), v: new V3() };
    const keep = { p: ship.p.clone(), v: ship.v.clone(), speed: ship.speed };
    const all = [], legs = [];
    for (let i = 0; i <= worlds.length; i++) {
      let C;
      ship.p.copy(at.p);
      ship.speed = 0;
      if (i < worlds.length) C = plan(i);
      else C = curve(ship.p, a.subVectors(GATE.c, ship.p).normalize().clone(), GATE.c, GATE.n.clone().negate());
      legs[i] = Array.from({ length: 41 }, (_, k) => bez(C, k / 40, new V3()));
      all.push(...legs[i]);
      const n = i < worlds.length ? 7 : 6;
      for (let k = 0; k < n; k++) {
        const s = mix(0.24, 0.8, k / (n - 1)), p = bez(C, s, new V3());
        hoops.push({ p, dir: bez(C, s + 0.01, new V3()).sub(p).normalize(), r: 9.5 + 1.5 * Math.sin(k * 1.7 + i), side: 0 });
      }
      at.p = C.c3.clone();
      if (i === worlds.length) api.exit = C;
    }
    ship.p.copy(keep.p);
    ship.v.copy(keep.v);
    ship.speed = keep.speed;
    layWays(legs);
    space.layHoops(hoops);
    space.layHoops(voyage.yearHoops(), 'years');
    relics.lay(relicSpots(voyage));
    space.clearRoad([...all, ...voyage.road(40), ...relics.cores.map((C) => C.c), ...weather.zones.map((Z) => Z.c), ...ROOM], 26);
    // (nor behind what is written over the projects, seen from where it hangs at each)
    const said = stage.querySelector('.work-head'), keys = stage.querySelector('.route-bar ol');
    if (!said || !said.offsetWidth) return;
    const sx = (v) => (v / view.w) * 2 - 1, sy = (v) => 1 - (v / view.h) * 2;
    const boxAt = (e, wide = 1) => {
      let x = 0, y = 0;
      for (let n = e; n && n !== stage; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
      return [sx(x - 20), sx(x + e.offsetWidth * wide + (wide < 1 ? 0 : 20)), sy(y + e.offsetHeight + 16), sy(y - 16)];
    };
    const boxes = [boxAt(said, 0.8)];
    if (keys && keys.offsetWidth) boxes.push(boxAt(keys));
    // (and how to fly, in its corner)
    if (!view.tall) boxes.push([sx(view.w - 480), 1, -1, sy(view.h - 74)]);
    space.clearView(worlds.map((_, i) => {
      const S = slot(i, 0);
      return { p: S.cam.clone(), q: face(S.yaw, S.pitch, 0, new THREE.Quaternion()).clone(), th: tanV(), asp: view.w / view.h, boxes };
    }), 'worlds');
  }
  // (as the voyage goes: down the road of the years, from world to world, out by the gate)
  function layWays(legs) {
    const o = { p: new V3(), q: new THREE.Quaternion(), fov: 50 }, all = chart.places;
    const line = (n, f) => Array.from({ length: n }, (_, k) => f((k + 1) / n).p.clone());
    const at = (i) => (all[i].world ? legs[all[i].i][40] : voyage.pose(all[i].s, o).p.clone());
    ways = all.slice(1).map((B, i) => {
      const A = all[i];
      const pts = A.world && B.world ? legs[B.i].slice(2)
        : B.world ? [...line(10, (u) => voyage.pose(A.s + 0.97 * u, o)), ...legs[0]]
          : A.world ? [...legs[worlds.length], ...line(16, (u) => voyage.cross(mix(voyage.AT, 1, u), gate, o))]
            : line(20, (u) => voyage.pose(mix(A.s, B.s, u), o));
      return { pts, back: [...pts.slice(0, -1).reverse(), at(i)] };
    });
  }
  // (flown through)
  function push() { boostT = 1.1; pace1.speed = Math.max(pace1.speed, (soft ? FLY.soft : FLY).boost * 1.7); whirl(6); sfx('jet-burst', { gain: 0.5 }); }
  function stepHoops() {
    hoops.forEach((h, i) => {
      a.subVectors(ship.p, h.p);
      const side = a.dot(h.dir);
      if (h.side * side < 0 && Math.abs(side) < 60 && a.addScaledVector(h.dir, -side).length() < h.r * 1.05) {
        space.lightHoop(i);
        if (mode === 'hand') push();
      }
      h.side = side;
    });
    // (and those of the years, which are only in the way of who flies by hand)
    if (mode !== 'hand') return;
    for (const h of rings) {
      a.subVectors(ship.p, h.p);
      const side = a.dot(h.dir);
      if (h.side * side < 0 && Math.abs(side) < 60 && a.addScaledVector(h.dir, -side).length() < h.r * 1.05) push();
      h.side = side;
    }
  }

  // ---------- into a world, and back out ----------
  const Q0 = new THREE.Quaternion(), M0 = new THREE.Matrix4();
  const lookAt = (from, to, q) => q.setFromRotationMatrix(M0.lookAt(from, to, UP));
  function enter(i) {
    if (mode === 'dive' || mode === 'inside' || mode === 'rise') return;
    if (abroad()) {
      sync(chart.world(i));
      landed();
      a.subVectors(WORLDS[i].c, cam.p);
      berth = { i, yaw: yawOf(a), pitch: clamp(pitchOf(a), -0.6, 0.6), p: null };
    }
    lastIndex = i;
    const W = worlds[i];
    dest = i;
    leg = null;
    hold = null;
    near = i;
    mode = 'dive';
    const n = new V3().subVectors(cam.p, W.c).normalize(), up = new V3().copy(UP).addScaledVector(n, -UP.dot(n)).normalize();
    // (v0: where it is on the screen, and how far from us; end: where the camera stops; up,
    // ahead: which way is up to the horizon, and what it looks at)
    show = { i, t: 0, v0: project(ship.p, new V3(), cam), c0: cam.p.clone(), q0: cam.q.clone(), f0: cam.fov, end: W.c.clone().addScaledVector(n, W.r * 1.34).addScaledVector(up, W.r * 0.1), up, ahead: W.c.clone(), lit: false };
    Object.assign(cloud, { i, k: 0, part: 0, run: 0 });
    sfx('takeoff');
    if (api.onEnter) api.onEnter(nodes[i]);
    say();
  }
  function stepDive(dt) {
    const S = show, W = worlds[S.i];
    S.t += dt;
    const u = clamp01(S.t / FLY.dive);
    const s2 = Math.pow(clamp01((u - 0.1) / 0.9), 2.2);
    cam.p.lerpVectors(S.c0, S.end, s2);
    // (it pulls out of the dive as the ground comes up: its eyes go up to the horizon)
    S.ahead.copy(W.c).addScaledVector(S.up, W.r * 0.95 * smooth((u - 0.45) / 0.55));
    lookAt(cam.p, S.ahead, Q0);
    cam.q.copy(S.q0).slerp(Q0, smooth(u / 0.6));
    cam.fov = S.f0 + 20 * u * u;
    // It gathers itself, coming a little nearer, and goes: a swoop out to its side and in
    // to the middle of the world ahead, rolling once about its way. Laid out in the
    // camera's own terms (from where on the screen it was, how far off), which is falling
    // in after it, so it is ahead of us, and on the screen, all the way down.
    project(S.ahead, b, cam);
    const k = smooth((u - 0.14) / 0.74), out = Math.sin(Math.PI * k), side = S.side || (S.side = S.v0.x <= b.x ? -1 : 1);
    const nx = mix(S.v0.x, b.x, k) + side * 0.16 * out, ny = mix(S.v0.y, b.y, k) - 0.2 * out * (1 - k);
    const z = S.v0.z * (1 - 0.16 * Math.sin(Math.PI * clamp01(u / 0.3))) + 17 * Math.pow(ramp(u, 0.2, 0.95), 1.3);
    const th = tanV(cam.fov), ta = th * (view.w / view.h);
    a.copy(ship.p);
    ship.p.set(nx * ta * z, ny * th * z, -z).applyQuaternion(cam.q).add(cam.p);
    S.x = nx;
    S.y = ny;
    S.z = z;
    if (dt > 1e-4) ship.v.subVectors(ship.p, a).divideScalar(dt);
    ship.speed = ship.v.length();
    if (!S.lit && u >= 0.2) { S.lit = true; sfx('jet-burst'); }
    b.subVectors(W.c, ship.p);
    head(yawOf(b), pitchOf(b), 7, dt);
    ship.lean = side * 1.4 * Math.sin(TAU * clamp01((u - 0.1) / 0.8)); // (banked out, and in)
    S.spin = side * TAU * smooth((u - 0.34) / 0.4);
    ship.thrust = 1 + 0.5 * u;
    ship.rest *= 1 - damp(9, dt);
    cloud.k = ramp(u, 0.6, 0.99);
    cloud.run += (0.6 + 4.6 * u) * dt;
    heat = 0.6 * ramp(u, 0.45, 0.8) * (1 - 0.7 * cloud.k);
    shake = Math.max(shake, 0.7 * heat);
    if (u >= 1) {
      // (in the thick of them: out of these it comes low over the ground, on the same way)
      mode = 'inside';
      S.t = 0;
      S.side = side;
      S.spin = 0;
      S.gone = -1;
      cloud.k = 1;
      sfx('fly-by');
      visited.add(WORLDS[S.i].key);
      try { sessionStorage.setItem('abissal_worlds', [...visited].join(',')); } catch (e) { /* private mode */ }
      paintRoute();
      say();
    }
  }
  // Inside: low over the ground, at the edge of its day, the sun just up. The page's
  // scene with the video stands in front of it. (go: come in out of the clouds, 1 to 0:
  // from back in its night, higher up, on toward the sun, that rises as it goes)
  function lowOver(i, t, out, go = 0) {
    const W = worlds[i], sun = guide.sun;
    a.crossVectors(sun, i === 2 ? W.pole : UP).normalize(); // (along the edge of the day)
    b.crossVectors(a, sun).normalize();
    const turn = t * 0.012 + 0.5 * i;
    const n = c.copy(b).multiplyScalar(Math.cos(0.35 + turn)).addScaledVector(a, Math.sin(0.35 + turn)).addScaledVector(sun, 0.10).normalize();
    const high = (i === 1 ? 1.42 : i === 2 ? 1.12 : 1.15) + 0.13 * go;
    if (go > 1e-4) {
      a.copy(sun).addScaledVector(n, -sun.dot(n)).normalize();
      n.multiplyScalar(Math.cos(0.9 * go)).addScaledVector(a, -Math.sin(0.9 * go));
    }
    out.p.copy(W.c).addScaledVector(n, W.r * high);
    // looking over the horizon, toward the sun
    const fw = new V3().copy(sun).addScaledVector(n, -sun.dot(n)).normalize();
    const dip = Math.acos(1 / high);
    const down = dip * (0.86 + 0.4 * go);
    const to = new V3().copy(out.p).addScaledVector(fw, Math.cos(down)).addScaledVector(n, -Math.sin(down));
    out.q.setFromRotationMatrix(M0.lookAt(out.p, to, n));
  }
  function stepInside(dt) {
    const S = show;
    S.t += dt;
    if (S.gone >= 0) S.gone += dt;
    // (the way it had, let run out; and, left again, back up the way it came)
    const t = S.t, off = clamp01(S.gone / FLY.lift), go = Math.exp(-t / 0.62) + 0.7 * off * off;
    lowOver(S.i, t, cam, go);
    cam.q.multiply(Q0.setFromAxisAngle(a.set(0, 0, 1), 0.2 * S.side * Math.exp(-t / 0.55)));
    cam.fov = view.fov + 6 + 14 * go;
    cloud.k = Math.max(1 - ramp(t, -0.12, 0.72), ramp(off, 0, 0.92));
    cloud.part = off > 0 ? 0 : 1;
    cloud.run += (off > 0 ? -(0.8 + 3.4 * off) : 0.35 + 4.8 * go) * dt;
    // The guide goes on ahead of us, toward the sun, and is with the video (avatar-scene.js,
    // caseIn) or gone out of sight there.
    // (and with the clouds about us again it is there in them, coming up with us: rise)
    const th = tanV(cam.fov), k = smooth(t / 0.8);
    const z = 1 / mix(1 / (S.z * (1 + 1.8 * t + 14 * t * t)), 1 / (worlds[S.i].r * 1.16), off * off);
    ship.p.set(mix(S.x, 0, k) * th * (view.w / view.h) * z, mix(S.y, 0.14, k) * (1 - off) * th * z, -z).applyQuaternion(cam.q).add(cam.p);
    a.set(0, 0, -1).applyQuaternion(cam.q);
    ship.yaw = yawOf(a);
    ship.pitch = pitchOf(a);
    ship.yawV = ship.pitchV = ship.lean = 0;
    ship.speed = 340 * Math.exp(-t / 0.5);
    ship.v.copy(a).multiplyScalar(ship.speed);
    ship.thrust = 1.4 * Math.exp(-t / 0.6) * (1 - ramp(t, 0.5, 0.8)) + 0.5 * off * off;
    ship.rest = 0;
    heat *= 1 - damp(6, dt);
    flash *= 1 - damp(7.5, dt);
    dim += (0.82 - dim) * damp(2, dt);
    if (!S.open && t > 0.28) { S.open = true; if (api.onOpen) api.onOpen(nodes[S.i]); }
    if (off >= 1) rise();
  }
  function leave() {
    if (mode !== 'inside' || show.gone >= 0) return;
    show.gone = 0;
    sfx('portal-out');
  }
  function rise() {
    const i = show.i, W = worlds[i], S = slot(i, 0);
    const n = new V3().subVectors(S.cam, W.c).normalize();
    show = { i, t: 0, n, S, hit: W.c.clone().addScaledVector(n, W.r * 0.2), end: W.c.clone().addScaledVector(n, W.r * 1.36), side: new V3().crossVectors(n, UP).normalize() };
    mode = 'rise';
    dest = i;
    cloud.k = 1;
    cloud.part = 0;
    heat = 0.4;
    say();
  }
  function stepRise(dt) {
    const S = show, W = worlds[S.i];
    S.t += dt;
    const u = clamp01(S.t / FLY.rise), out = 1 - Math.pow(1 - u, 2.6);
    a.copy(ship.p);
    const s = 1 - Math.pow(1 - u, 2.1);
    ship.p.lerpVectors(S.hit, S.S.p, s).addScaledVector(S.side, -W.r * (view.tall ? 0.06 : 0.2) * Math.sin(Math.PI * s)).addScaledVector(UP, W.r * 0.08 * Math.sin(Math.PI * s));
    // (from the second step on: before the first it was low over the ground)
    if (S.t > dt) { if (dt > 1e-4) ship.v.subVectors(ship.p, a).divideScalar(dt); } else ship.v.set(0, 0, 0);
    cam.p.lerpVectors(S.end, S.S.cam, out);
    lookAt(cam.p, W.c, Q0);
    face(S.S.yaw, S.S.pitch, 0, cam.q);
    cam.q.slerp(Q0, 1 - smooth(u / 0.9));
    cam.fov = view.fov + 18 * (1 - out);
    ship.speed = ship.v.length() * (1 - u);
    ship.yaw = wrapPi(yawOf(S.n));
    ship.pitch = 0;
    ship.yawV = ship.pitchV = 0;
    ship.thrust = 1.2 - 0.7 * u;
    ship.rest = smooth((u - 0.45) / 0.5);
    cloud.k = 1 - ramp(S.t, 0.02, 0.62);
    cloud.run -= 4.2 * (1 - 0.7 * u) * dt;
    flash *= 1 - damp(5, dt);
    heat *= 1 - damp(5, dt);
    dim += (1 - dim) * damp(5, dt);
    if (u >= 1) {
      const rest = ship.rest;
      place(S.i, true);
      ship.rest = rest;
      settled = 0;
      show = null;
      dim = 1;
      cloud.k = 0;
      if (api.onLeft) api.onLeft();
      if (visited.size === worlds.length && !allDone) { allDone = true; if (api.onAll) api.onAll(); }
      say();
    }
  }
  let allDone = visited.size === worlds.length;

  // ---------- the voyage: the scroll flies the rest of the page ----------
  const voyage = createVoyage(view);
  const objects = createObjects({ space, voyage, view, low });
  const panel = createPanel({ space, bar: document.querySelector('.topbar') });
  const playKey = createPlay({ space, button: document.querySelector('.scene-play') });
  const recLamp = createRec({ space, spots: [...document.querySelectorAll('.hud-rec i')] });
  const chart = createChart(places, { voyage, objects });
  const around = [...chart.places, VESSEL]; // (where E may take it down)
  const heads = [...around, GATE]; // (what the nose levels on, flown by hand)
  const V = { p: new V3(), q: new THREE.Quaternion(), fov: 50, step: new V3() };
  const gate = (u, o) => bez(api.exit, u, o);
  let own = 0; // how much of the view is the voyage's own (over the projects: none, the flight has it)
  // (V: the voyage's camera at x, with the visitor's head, L, moving it)
  function voyageAt(x, L, own1 = 1) {
    if (x > 5 && x < 6) voyage.cross(x - 5, gate, V); else voyage.pose(x, V);
    // a step aside, so that what is near slides over what is far; and a slow drift, never
    // quite the same. (Less of it at the start, whose screen is as wide as there is room for, and
    // past the gate: the cards there have keys under them, and the rail, that keep still)
    const e = own1 * (x > 5 && x < 6 ? smooth((x - 5.8) / 0.2) : 1), far = x > 10 ? smooth(x - 10) : 0;
    const start = 1 - smooth(x / 0.8), near0 = view.tall ? mix(0.9, 0.5, start) : x > 5 ? 1.1 : mix(3.2, 0.8, start), wide = mix(near0, 34, far), up = mix(x > 5 ? 0.6 : 1, 1, far);
    V.step.set((L.x + 0.30 * Math.sin(clock * 0.17)) * wide, (L.y * 0.7 + 0.24 * Math.sin(clock * 0.13 + 1)) * wide * up, 0).multiplyScalar(e).applyQuaternion(V.q);
    if (own1 === 1) V.p.add(V.step);
  }
  function stepVoyage(O) {
    lens.p.copy(cam.p);
    lens.q.copy(cam.q);
    lens.fov = cam.fov;
    look1.x = O.look.x;
    look1.y = O.look.y;
    if (abroad() || (out.calm > 0 && mode === 'auto')) { own = 0; return; }
    // (down the road the flight has not begun: it is all the voyage's, up to where it does)
    own = s < 5 ? smooth((5 - s) / (mode === 'wait' ? 0.05 : 0.55)) : s >= 6 ? 1 : smooth((s - 5) / 0.18);
    if (own <= 0) return;
    voyageAt(s, O.look, own);
    if (own < 1) V.p.add(V.step);
    lens.p.lerp(V.p, own);
    lens.q.slerp(V.q, own);
    lens.fov = mix(lens.fov, V.fov, own);
  }
  // Somewhere else all at once (a link, the End key, the scrollbar pulled): no camera could
  // follow that through all there is between. All of it is drawn out in the rush, with its
  // dust streaming by, and it comes out there.
  const cut = { on: false, k: 0 };
  let begun = false, fresh = true;
  function stepCut(dt, O) {
    if (!begun) { begun = true; s = O.s; return; }
    // (by hand the page only follows: it is no journey of the view's. A link is)
    if (abroad() && !O.jump && !cut.on) { cut.k = Math.max(0, cut.k - dt / 0.75); s = O.s; return; }
    if (!cut.on && (O.jump || Math.abs(O.goal - s) > 1.7)) cut.on = true;
    if (cut.on && cut.k >= 1 && abroad()) { landing = null; landed(); reset(); lastIndex = -1; }
    if (cut.on) {
      cut.k = Math.min(1, cut.k + dt / 0.32);
      if (cut.k >= 1 && !O.jump && Math.abs(O.goal - O.s) < 0.1) { cut.on = false; s = O.s; fresh = true; }
    } else {
      cut.k = Math.max(0, cut.k - dt / 0.75);
      s = O.s;
    }
  }

  // ---------- from one way of flying to the next ----------
  // Nothing starts over there: what was moving goes on as it was, and how far that is from where
  // the new way has it dies away in half a second or so. (view: what is looked through before
  // that, which is what the guide is seen by: it stays where it is on the screen)
  const carry = { key: '', seen: false, first: false, p: new V3(), v: new V3(), r: new V3(), w: new V3(), out: { p: new V3(), q: new THREE.Quaternion() }, raw: { p: new V3(), q: new THREE.Quaternion() }, vp: new V3(), vw: new V3(), view: { p: new V3(), q: new THREE.Quaternion(), fov: 50 }, fov: {}, x: {}, y: {}, h: {} };
  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), t1 = new V3();
  // (a rotation as how far about each axis, and back)
  const turnOf = (q, o) => { const m = q.w < 0 ? -1 : 1, l = Math.hypot(q.x, q.y, q.z); return o.set(q.x, q.y, q.z).multiplyScalar(l < 1e-7 ? 2 * m : (2 * m * Math.atan2(l, q.w * m)) / l); };
  const byTurn = (v, q) => { const l = v.length(); return l < 1e-7 ? q.identity() : q.setFromAxisAngle(t1.copy(v).divideScalar(l), l); };
  const none = (C) => { for (const k of ['x', 'y', 'z']) C[k] = 0; };
  // (how: 0 on as it was, 1 another way from here, 2 somewhere else altogether)
  function stepCarry(dt) {
    const C = carry, key = mode + (escorts ? 1 : 0);
    let how = key === C.key ? 0 : 1;
    if (!C.seen || fresh || cut.k > 0.98 || mode === 'inside' || C.key.startsWith('inside')) how = 2;
    if (dt < 1e-4) return 2;
    if (how === 1) {
      C.p.copy(C.out.p).addScaledVector(C.vp, dt).sub(lens.p);
      if (C.p.length() > 60) how = 2;
      else {
        turnOf(byTurn(t2.copy(C.vw).multiplyScalar(dt), q1).multiply(C.out.q).multiply(q2.copy(lens.q).invert()), C.r);
        none(C.v);
        none(C.w);
      }
    } else if (how === 0 && C.first) {
      C.v.subVectors(lens.p, C.raw.p).divideScalar(-dt).add(C.vp);
      C.w.copy(C.vw).sub(turnOf(q1.copy(lens.q).multiply(q2.copy(C.raw.q).invert()), t2).divideScalar(dt));
    }
    if (how === 2) for (const k of ['p', 'v', 'r', 'w']) none(C[k]);
    if (how === 0) for (const k of ['x', 'y', 'z']) { pull(C.p, k, C.v, 0, 6.5, 1, dt); pull(C.r, k, C.w, 0, 6.5, 1, dt); }
    C.first = how === 1;
    C.key = key;
    C.seen = true;
    C.raw.p.copy(lens.p);
    C.raw.q.copy(lens.q);
    C.view.p.copy(lens.p);
    C.view.q.copy(lens.q);
    lens.fov = C.view.fov = slide(C.fov, lens.fov, how, dt, 6.5);
    lens.p.add(C.p);
    lens.q.premultiply(byTurn(C.r, q1)).normalize();
    if (how === 2) { none(C.vp); none(C.vw); } else {
      C.vp.subVectors(lens.p, C.out.p).divideScalar(dt);
      turnOf(q1.copy(lens.q).multiply(q2.copy(C.out.q).invert()), C.vw).divideScalar(dt);
    }
    C.out.p.copy(lens.p);
    C.out.q.copy(lens.q);
    return how;
  }
  const t2 = new V3();
  // (the same for one number)
  function slide(o, raw, how, dt, w) {
    if (how === 2 || !o.rate) { o.rate = { off: 0 }; o.off = o.v = 0; o.first = false; o.x = o.raw = raw; return raw; }
    if (how === 1) { o.off = o.x + o.v * dt - raw; o.rate.off = 0; } else {
      if (o.first) o.rate.off = o.v - (raw - o.raw) / dt;
      pull(o, 'off', o.rate, 0, w, 1, dt);
    }
    o.first = how === 1;
    o.raw = raw;
    o.v = (raw + o.off - o.x) / dt;
    o.x = raw + o.off;
    return o.x;
  }

  // ---------- its body ----------
  // How it is seen to fly. It leans over as the stick does, before it has turned at all, and
  // runs a little past; its legs trail after that, the shins after them; it draws out as the
  // jets push, and gives at a knock. (leg, shin: to the side; legZ, shinZ: back and forth;
  // dip: down, in its own heights)
  const PARTS = ['yaw', 'tilt', 'roll', 'dip', 'give', 'leg', 'legZ', 'shin', 'shinZ'];
  const body = { on: false, crouch: 0, v: {} }; // (crouch: for how long yet, before it springs off)
  for (const k of PARTS) body[k] = body.v[k] = 0;
  guide.sway = body;
  const loop = { t: 9, T: 0.85, side: 1, last: -9 };
  // once round about its way, for the joy of it (not again before that many seconds)
  function whirl(rest) {
    if (clock - loop.last < rest) return;
    loop.last = clock;
    loop.t = 0;
    loop.T = 0.85;
    loop.side = Math.abs(ship.lean) > 0.15 ? -Math.sign(ship.lean) : -loop.side;
  }
  function stepBody(dt) {
    const B = body, v = B.v, q = 1 - guide.rest, hard = clamp(ship.push / 260, -1, 1) * q, turns = (mode === 'dive' ? ship.lean : ship.yawV) * q, dive = mode === 'dive' ? show.spin || 0 : 0;
    loop.t += dt;
    guide.spin = dive + vault.spin + (loop.t < loop.T ? loop.side * TAU * (1 - Math.pow(1 - smooth(loop.t / loop.T), 1.35)) : 0);
    if (!B.on || fresh) {
      for (const k of PARTS) if (!B.on || k === 'yaw' || k === 'tilt' || k === 'roll') { B[k] = guide[k] || 0; if (k !== 'dip' && k !== 'give') v[k] = 0; }
      B.give = B.dip = 0;
      B.on = true;
    }
    pull(B, 'yaw', v, B.yaw + wrapPi(guide.yaw - B.yaw), 15, 0.9, dt);
    pull(B, 'tilt', v, guide.tilt, 10, 0.68, dt);
    pull(B, 'roll', v, guide.roll, 11, 0.6, dt);
    const low = B.crouch > 0 ? 1 : 0;
    B.crouch -= dt;
    pull(B, 'dip', v, 0.13 * low, 11, 0.5, dt);
    pull(B, 'give', v, 0.16 * low - 0.06 * hard, 17, 0.32, dt);
    pull(B, 'leg', v, clamp(turns * 0.36, -0.6, 0.6), 7, 0.36, dt);
    pull(B, 'legZ', v, clamp(-ship.pitchV * 0.4 - hard * 0.3, -0.5, 0.5) * q, 6.5, 0.4, dt);
    pull(B, 'shin', v, B.leg * 1.35, 8.5, 0.36, dt);
    pull(B, 'shinZ', v, B.legZ * 1.3, 8.5, 0.4, dt);
    guide.yaw = B.yaw;
    guide.tilt = B.tilt;
    guide.roll = B.roll;
    guide.give = clamp(B.give, -0.12, 0.2);
    guide.y += B.dip * guide.h;
    guide.turn = clamp(ship.lean, -1, 1) * q;
    // (what it leaves behind stays there as the view turns away: px/s)
    const f = view.h / 2 / tanV(lens.fov);
    guide.wx = -swing.yaw * f * 0.5 * q;
    guide.wy = swing.pitch * f * 0.5 * q;
  }

  // ---------- a moment of it ----------
  const vel = new V3(), qi = new THREE.Quaternion();
  let moved = 2; // (how it got here: see stepCarry)
  const head2 = { x: 0, y: 0 };
  const jig = (t, k) => Math.sin(t * 31.7 + k) * 0.6 + Math.sin(t * 47.3 + k * 2.1) * 0.4;
  // O: { s, goal: how far along the voyage the scroll is (eased, and where it is bound; see
  //    flight-map.js); jump: a link is taking it elsewhere; look: { x, y } the visitor's
  //    head; aside: a scene is open over the page; chart: the constellation over the hero;
  //    k: how far the projects are in view; pinned; index: the scroll's world; away: the
  //    guide is not here yet }
  function frame(dt, O) {
    dt = Math.min(dt, 0.05);
    // (for the blow its core strikes all of it stands still a moment; and then it lands)
    const real = dt;
    if (nova.stop > 0) { nova.stop -= dt; if (nova.stop <= 0) { nova.stop = 0; boom(); } else dt *= 0.04; }
    // (and at the blow that ends a fight it goes on slowly)
    if (fight.slow > 0) { fight.slow -= real; if (fight.slow <= 0) guide.slow = 1; else { guide.slow = fight.rate; dt *= fight.rate; } }
    clock += dt;
    born = Math.min(1, born + dt / 1.3);
    canvas.style.opacity = smooth(born).toFixed(3);
    O_stacked = O.stacked;
    game = !!O.game;
    long = !!O.long;
    stepCut(dt, O);
    warp = clamp01(s - 5);
    if (bound.by) stepPush(dt);
    const busy = mode === 'dive' || mode === 'inside' || mode === 'rise', by = abroad();
    clear = born > 0.6 && !O.aside && !O.shut && !O.jump && !cut.on;
    const there = clear && !busy && !(O.under && !by);
    if (there !== controls.on) { controls.on = there; controls.root.classList.toggle('is-on', there); controls.key.tabIndex = there ? 0 : -1; }
    const on = (O.k > 0.001 && s > 4 && s < 6) || busy;
    if (coming && coming.t < 0) coming.i = O.pinned && s > 4.6 && s < 5.5 ? O.index : -1;
    // (the scroll taken up again: down, to wherever that is)
    if (out.pulled) {
      out.pulled = false;
      if (mode === 'hand') land(null, O.pinned && s > 4.6 && s < 5.5 ? { i: O.index } : null);
    }
    if (pass && mode !== 'hand') pass = null;
    if (mode === 'hand') {
      out.sync -= dt;
      const o = chart.nearest(ship.p, out.here);
      out.d = o.d;
      out.near = o.d < o.reach ? o : null;
      VESSEL.d = Math.max(0, ship.p.distanceTo(VESSEL.c) - VESSEL.r);
      // (just off it, nothing of it is in the way: till it is out of its reach, has turned back
      // to it, or has come to a halt)
      if (VESSEL.left && (VESSEL.d > VESSEL.reach || (VESSEL.d > 60 && ship.speed > 5 && a.subVectors(VESSEL.c, ship.p).normalize().dot(ship.v) > 0.6 * ship.speed) || (out.t > 5 && out.idle > 3))) VESSEL.left = false;
      if (!VESSEL.left && VESSEL.d < VESSEL.reach && (!out.near || VESSEL.d < out.near.d)) out.near = VESSEL;
      if (out.sync < 0 && !cut.on) { const w = worldBy(), at = w < 0 ? o : chart.world(w); out.sync = 0.3; chart.settle(); sync(at); choose(at); }
      pick(dt);
      // (on a phone there is no E: come to a halt, it is offered what that would take it to)
      const halt = soft && !course && near < 0 && out.moved && out.idle > 0.8 && ship.speed < 40 && !weather.taking && !relics.taking ? aid.o : null;
      const to = out.near && !out.near.world && (out.near !== out.start || out.t > 2.5) ? out.near : soft && aid.o === line1 && !course && !track.count && track.near < 900 && out.t > 1 && !weather.taking && !relics.taking ? line1 : halt;
      controls.offer(fight.on ? null : to, !!to && (to === out.start || to === out.set));
    }
    out.k += ((by ? 1 : 0) - out.k) * damp(5, dt);
    out.page += ((roams() ? 1 : 0) - out.page) * damp(mode === 'hand' ? 7 : 4, dt);
    if (out.k < 2e-3) out.k = 0;
    if (out.page < 2e-3) out.page = 0;
    // (down the road of the years it flies ahead of us too, stopping where we stop)
    escorts = !busy && !by && s > 0.3 && s < 5 && !(on && s > 4 && mode !== 'wait' && own <= 0);
    // (on a tall screen it is with us over all of AI Governada as well: its corner is only
    // for the page's two ends)
    O_tall = !!O.tall;
    const orbits = O_tall && !busy && !by && s >= 5 && s < 10.16;
    // (landing where it has a place of its own on the page, it is let go of on the way there)
    const own1 = mode === 'home' && landing.late && !landing.kept;
    guide.on = (by ? !own1 : on && O.k > 0.6) || (escorts && !O.stacked) || orbits;
    if (on !== live1) {
      live1 = on;
      stage.classList.toggle('is-live', on);
      if (on && mode !== 'inside' && !by) {
        if (O.index > 0 || warp > 0) { lastIndex = O.index; place(O.index); } else { lastIndex = -1; awayMax = clock + 4; reset(); }
      }
      if (!on && !by) freeHands();
    }
    shown = on || by;
    if (shown) fly(dt, O);
    if (coming && (mode === 'home' ? landing.late : mode !== 'auto' || !leg || leg.t / leg.T > 0.62)) coming = null;
    aid3.step(dt, mode === 'home' && landing.C ? landing.t / landing.T : mode === 'auto' && leg && leg.lit ? leg.t / leg.T : null, mode === 'home' && landing.kept && (landing.deck || floor(landing.s !== null ? landing.s : s)) ? foot3.copy(end3).addScaledVector(up3, -BODY * 0.5) : null, up3);
    if (busy && mode !== 'rise') { lens.p.copy(cam.p); lens.q.copy(cam.q); lens.fov = cam.fov; own = 0; } else stepVoyage(O);
    moved = stepCarry(dt);
    stepTour(dt, O);
    out.calm = Math.max(0, out.calm - dt);
    if (s < 4.4 && mode === 'auto' && out.calm <= 0) { reset(); lastIndex = -1; }
    if (s < 5 && !busy) lead(dt);
    stepRoad(dt);
    stepNova(dt, real);
    stepCall(dt);
    stepFight(dt, real);
    see(dt, O);
    if (orbits) tend(dt, O);
  }
  // Over AI Governada, on a tall screen: through the gate ahead of us, and by what each beat
  // shows (px of the screen, its feet: flight-objects.js, post).
  const N0 = { x: 0, y: 0, h: 0, yaw: 0.62, ok: false, v: 0, roll: 0, px: 0, road: 0 };
  let O_tall = false, live1 = false;
  function tend(dt, O) {
    if (s < 5.015 && shown) { Object.assign(N0, { x: guide.x, y: guide.y, h: guide.h, yaw: guide.yaw, ok: true }); return; }
    const b = clamp(s - 6, 0, 4), i = Math.min(3, Math.floor(b)), e = smooth(b - i), A = objects.post('beat', i), B = objects.post('beat', i + 1);
    if (!A || !B) return;
    let x = mix(A.x, B.x, e), h = mix(A.h, B.h, e), y = mix(A.y, B.y, e), fly = 0.55 * Math.sin(Math.PI * e), yaw = i === 2 || i === 1 ? mix(i === 1 ? 0.15 : -0.5, i === 1 ? -0.5 : 0.15, e) : 0.15;
    if (s < 6) {
      const w = smooth((s - 5.04) / 0.9), up = Math.sin(Math.PI * w);
      if (!N0.ok) Object.assign(N0, { x: view.w * 0.5, y: view.h * 0.55, h: view.h * 0.14, yaw: 0.62 });
      x = mix(N0.x, x, w);
      y = mix(N0.y, y - h / 2, w) + h / 2 + view.h * 0.04 * up;
      h = mix(N0.h, h, w) * (1 - 0.42 * up);
      fly = Math.pow(up, 0.6);
      yaw = mix(N0.yaw, 0.15, w) + (Math.PI - 0.4) * up;
    } else if (s > 9.9) {
      N0.ok = false;
      y += Math.min(0, O.shift || 0); // (and up with the page, as that goes on)
    }
    // (from level to level it leans into it)
    const v = dt > 1e-4 ? ((x - N0.px) / dt / view.w) + (Math.abs(b - 3) < 0.02 ? ((O.road - N0.road) / dt) * 3 : 0) : 0;
    N0.v += (clamp(v, -2.5, 2.5) - N0.v) * damp(5, dt);
    N0.px = x;
    N0.road = O.road;
    fly = Math.max(fly, 0.5 * smooth(Math.abs(N0.v) / 1.4));
    Object.assign(guide, { x, y: y - h * 0.5, h, yaw: yaw + 0.5 * clamp(N0.v, -1, 1) * (1 - fly * 0.4), tilt: 0.14 + 0.62 * fly, roll: clamp(N0.v * 0.3, -0.5, 0.5), fly, rest: 1 - fly, thrust: 0.45 + 0.5 * fly, wind: 0 });
    Object.assign(guide.spot, { x: guide.x, y: guide.y, h, yaw });
    guide.look = null;
    guide.bump = 0;
  }
  // What of the road there is to be seen: the ring of the next stop as we go to it, the hoops
  // of the years between. Stopped, none of it stands in
  // the way of what there is there; flown by hand, all of it is there.
  const roadK = { rings: [0, 0, 0, 0], years: 0, road: 1 };
  function stepRoad(dt) {
    const e = Math.abs(s - Math.round(s)), go = s > 0.05 && s < 5 ? ramp(e, 0.04, 0.2) : 0;
    const ease1 = (o, k, to, r = 7) => { o[k] += (to - o[k]) * damp(r, dt); if (Math.abs(to - o[k]) < 2e-3) o[k] = to; };
    const all = roams();
    for (let i = 0; i < 4; i++) ease1(roadK.rings, i, all ? 1 : s > i + 0.25 && s < i + 1.05 ? go : 0);
    ease1(roadK, 'years', all ? 1 : s > 1 && s < 4 ? go : 0);
    ease1(roadK, 'road', all ? 1 : ramp(s, 4.2, 4.6));
    space.showRoad(roadK);
  }
  // Down the road of the years the guide flies ahead of us, and stops by each of its stations
  // (E: where it is then, as it is drawn); and so on to where the projects begin.
  const E = { p: new V3(), was: new V3(), x: 0, y: 0, d: 13, v: 0, back: 0, rest: 0, dx: 0, roll: 0, on: false, at: -9 };
  // (at a station: where on the screen, how far off; [wide, tall])
  const POST = { x: [0.0, 0.0], y: [-0.09, -0.12], d: [9.8, 13] }; // (its fire under it, all of it seen)
  const AT0 = { d: 13, x: 0, y: -0.1, r: 0 };
  let escorts = false;
  const HOLD = { D: 13, sx: 0, sy: -0.1 }; // (between them: where the flight over the projects takes it up, see reset)
  function yearSpot(x, out, P = lens) {
    const th = tanV(P.fov), i = clamp(Math.round(x), 1, 4), e = x - i, k = view.tall ? 1 : 0;
    const r = 1 - (e < 0 ? ramp(-e, 0.05, 0.26) : ramp(e, 0.05, 0.22));
    // on its way it swings out, over to where the next one comes up
    const sway = Math.sin(Math.PI * (x - Math.floor(x))) * (Math.floor(x) % 2 ? 1 : -1) * (x > 1 && x < 4 ? 1 : 0);
    let ad = POST.d[k], ax = POST.x[k], ay = POST.y[k];
    const T = objects.post('year', i - 1, P);
    if (T) {
      ad = (BODY * view.h) / 2 / th / T.h;
      ax = (T.x / view.w) * 2 - 1;
      ay = 1 - ((T.y - T.h * 0.5) / view.h) * 2;
    }
    out.d = mix(HOLD.D, ad, r);
    out.x = mix(HOLD.sx + 0.16 * sway, ax, r);
    out.y = mix(HOLD.sy - 0.10 * Math.abs(sway), ay, r);
    out.r = r;
    return out;
  }
  function lead(dt) {
    const th = tanV(lens.fov);
    yearSpot(s, E, lens);
    const { x, y, d, r } = E;
    E.p.set(x * th * (view.w / view.h) * d, y * th * d, -d).applyQuaternion(lens.q).add(lens.p);
    if (clock - E.at > 0.2) { E.was.copy(E.p); E.v = 0; E.dx = x; }
    E.at = clock;
    if (abroad()) { E.v = 0; E.dx = x; E.was.copy(E.p); return; }
    const pace = dt > 1e-4 ? E.was.distanceTo(E.p) / dt : 0, away = a.subVectors(E.p, E.was).applyQuaternion(qi.copy(lens.q).invert()).z;
    E.was.copy(E.p);
    // (its pace is the scroll's: calm, flat out, or back the way it came)
    E.v += (clamp(fresh || pace > 4000 * WIDE ? 0 : pace, 0, 190) * smooth((5 - s) / 0.12) - E.v) * damp(5, dt);
    if (pace > 12) E.back += ((away > 0 ? 1 : 0) - E.back) * damp(6, dt); else E.back += (0 - E.back) * damp(3, dt);
    E.rest = r * (1 - 0.8 * smooth(E.v / 120));
    if (dt > 1e-4) E.roll += (clamp(((x - E.dx) / dt) * 0.9, -0.55, 0.55) - E.roll) * damp(5, dt);
    E.dx = x;
    if (mode !== 'wait') return;
    ship.p.copy(E.p);
    eul.setFromQuaternion(lens.q);
    ship.yaw = -eul.y;
    ship.pitch = eul.x;
    ship.speed = E.v;
    ship.thrust = 0.45 + 0.45 * smooth(E.v / 150);
  }
  // The flight over the projects: a moment of it.
  function fly(dt, O) {
    if (O.index !== lastIndex && O.pinned && !abroad() && out.calm <= 0) {
      if (mode === 'wait') { waited = O.away && clock < awayMax ? 0 : waited + dt; if (waited > FLY.wait || O.index > 0) { lastIndex = O.index; goTo(O.index); } } else {
        if (lastIndex >= 0) goTo(O.index);
        lastIndex = O.index;
      }
    }
    const was = ship.speed;
    if (mode === 'wait') {
      ship.p.copy(START.p).addScaledVector(UP, Math.sin(clock * 0.7) * 0.15);
      cam.yaw = START.yaw + 0.02 * Math.sin(clock * 0.2);
      ship.rest += (0 - ship.rest) * damp(4, dt);
      ship.thrust = 0.45;
    } else if (mode === 'auto') stepAuto(dt);
    else if (mode === 'hand') {
      stepHand(dt);
      // (whichever way it goes on from here, it is from this very frame: none is stood still)
      if (mode === 'hand' && course && course.late && !course.t) stepHand(dt);
      if (mode === 'auto') stepAuto(dt);
    }
    if (mode === 'home') { stepHome(dt); flash *= 1 - damp(6, dt); heat *= 1 - damp(6, dt); }
    if (fleet > 0 && !(landing && landing.come)) fleet = Math.max(0, fleet - dt * 0.55);
    // (landing, or stopping by a world it has been taken to, it is its hands that do it too)
    const palms = mode === 'home' ? !!landing && landing.palms : mode === 'auto' && !!leg && leg.T > 1.7 && leg.t / leg.T > 0.6 && leg.t / leg.T < 0.9;
    if (mode !== 'hand' && (palms || brk.on || brk.k > 1e-4 || brk.jet > 1e-4)) stepBrake(dt, palms);
    if (mode === 'wait' || mode === 'auto' || mode === 'hand') {
      // (off from over a planet, or leaning into its shadow, it rights itself slowly)
      pull(cam, 'roll', swing, clamp(-ship.yawV * 0.12, -0.19, 0.19) + 0.045 * brk.s * brk.load, mode === 'hand' ? mix(7, 2.6, ramp(Math.abs(cam.roll), 0.2, 0.55)) : 8, 1, dt);
      frameCam();
      stepHoops();
      // stopped at a world, it turns round to us and looks over at it
      ship.rest += ((mode === 'auto' && (!leg || leg.t / leg.T > 0.9) ? (berth && !leg ? 1 - ramp(ship.speed, 8, 45) : 1) : 0) - ship.rest) * damp(mode === 'auto' && !leg ? 3 : 6, dt);
      flash *= 1 - damp(6, dt);
      heat *= 1 - damp(6, dt);
      dim += (1 - dim) * damp(4, dt);
    } else if (mode === 'dive') stepDive(dt);
    else if (mode === 'rise') stepRise(dt);
    if (mode === 'inside') stepInside(dt);
    if (dt > 1e-4) ship.push += (clamp((ship.speed - was) / dt, -600, 600) - ship.push) * damp(9, dt);
    if (mode !== 'hand' && mode !== 'dive') ship.lean *= 1 - damp(6, dt);

    // whose card is up
    let n = -1;
    if (mode === 'auto') { if (!leg || leg.t / leg.T > 0.72 || (bound.by && bound.by.i === dest && bound.by.world)) n = dest; } else if (mode === 'hand') {
      n = worldBy();
    } else if (mode === 'rise') { if (show.t / FLY.rise > 0.7) n = dest; }
    if (warp > 0.02) n = -1;
    // (what it is turning into, and the name of that, before any world it happens by)
    if (mode === 'hand' && loading()) n = -1;
    if (mode === 'hand' && (weather.taking || (gifts.card && gifts.card.i >= 5 && gifts.card.i < 8 && gifts.card.k > 4.5))) n = -1;
    // (the card of what it has just been given goes first, and then this one comes)
    if (mode === 'hand' && n >= 0 && near < 0 && (controls.given || gifts.way > 0)) { gifts.way = gifts.way > 0 ? gifts.way - dt : 0.36; if (gifts.way > 0) n = near; } else gifts.way = 0;
    if (n !== near || first) setNear(n);

  }
  // What is seen: through that camera or the voyage's own, and what the guide is drawn by.
  let idle = 0;
  function see(dt, O) {
    // its shake: speed, a knock, the air of a world
    shake *= 1 - damp(4.5, dt);
    const sp = shown && mode !== 'home' ? clamp01(ship.speed / 340) * (1 - own) : 0, jog = (0.0005 * sp * sp + 0.011 * shake) * (mode === 'inside' ? 0 : 1);
    if (jog > 1e-5) lens.q.multiply(qi.setFromEuler(eul.set(jig(clock, 1) * jog, jig(clock, 5) * jog, jig(clock, 9) * jog)));

    vel.subVectors(lens.p, cam.was).divideScalar(Math.max(dt, 1e-3));
    if (fresh) { fresh = false; vel.set(0, 0, 0); cam.v.set(0, 0, 0); }
    if (vel.length() > 2500) vel.setLength(mode === 'inside' ? 0 : own > 0.5 || abroad() ? 2500 : 300);
    cam.was.copy(lens.p);
    cam.v.lerp(vel, damp(14, dt));
    const pace = cam.v.length();
    // (at an even pace there is a galaxy to be seen: it is smeared only at full tilt)
    const tilted = pass ? 0.05 + 0.13 * pass.go : mode === 'hand' ? 0.32 + 0.68 * (key.boost || boostT > 0 ? 1 : 0) : 0.75;
    const fast = mode === 'dive' ? clamp01(show.t / FLY.dive) : Math.pow(sp, 1.6) * 0.9 * tilted + 0.8 * (mode === 'home' ? 1 : own) * Math.pow(clamp01(pace / 1900), 1.4);
    // (nor where what there is to be seen is the size of worlds, and comes at him)
    const still1 = 1 - 0.72 * Math.max(fight.wild ? fight.k : 0, beyond.air / 0.42);
    const cross = smooth(warp / 0.4) * (1 - smooth((warp - 0.62) / 0.34));
    rush += (fast * still1 + 1.15 * tour.rush + 0.85 * cross + (cut.on ? 1.2 : 0.5) * cut.k - rush) * damp(8, dt);

    // where the guide is on the screen
    qi.copy(lens.q);
    eul.setFromQuaternion(tipped ? qi.premultiply(Gi) : qi);
    b.copy(guide.sun).applyQuaternion(qi.copy(lens.q).invert());
    if (pass) guide.light.lerp(b, damp(2.5, dt)).normalize(); else guide.light.copy(b);
    if (shown || escorts) {
      project(ship.p, a, mode === 'wait' || tour.on ? lens : carry.view);
      // (still behind us, or right beside: out of the picture, where it is to come into it)
      if (coming && a.z < 1.2) { const d = Math.max(Math.abs(a.z), 1e-3) / 1.2; a.set(a.x * d, a.y * d, 1.2); }
      const f = view.h / 2 / tanV(lens.fov);
      guide.h = clamp((BODY * f) / Math.max(1, a.z), 3, view.h * 0.6);
      guide.x = (a.x * 0.5 + 0.5) * view.w;
      guide.y = (0.5 - a.y * 0.5) * view.h;
      if (tour.on && (a.z < 1.5 || guide.h < 4)) guide.x = -9 * view.w; // (the camera is off without it)
      const rel = wrapPi(ship.yaw + eul.y), relP = ship.pitch - eul.x;
      const flat = mode === 'dive' ? 1 : mode === 'rise' ? 1 - ship.rest : Math.max(fleet, smooth(ship.speed / 190));
      const r = ship.rest;
      const turned = mode === 'home' ? Math.PI - clamp(rel, -2.9, 2.9) : Math.PI - clamp(rel, -1.5 - Math.abs(evo.turn), 1.5 + Math.abs(evo.turn));
      // (coming down it has turned to us before its boots are on the floor: they do not swivel on that)
      const r1 = mode === 'home' && landing.C ? Math.max(r, ramp(landing.t / landing.T, 0.62, 0.88)) : r;
      guide.yaw = mode === 'home' ? turned + wrapPi(landing.yaw - turned) * r1 : mix(turned, 0.62, r);
      if (mode === 'rise') guide.yaw = mix(0.1, 0.62, r); // (it comes out of there toward us)
      guide.tilt = mix(0.3 + 0.62 * flat - clamp(relP, -0.7, 0.7) * 0.8 + 0.2 * clamp(ship.push / 260, -1, 1), 0.16, r);
      guide.roll = clamp(mode === 'dive' ? -ship.lean * 0.42 : (-ship.yawV * 0.36 - ship.lean * 0.3) * (soft ? 1.15 : 1), -0.95, 0.95) * (1 - r);
      guide.fly = flat * (1 - r);
      guide.rest = r;
      guide.thrust = ship.thrust;
      guide.wind = pass ? mix(320, 1100, pass.go) : pace;
      guide.glow = (guide.glow || 0) * (1 - damp(7, dt));
      // looking round: how far its head is turned from its body (up and to its right, rad),
      // which stands up straighter for it
      const Z = guide.gaze, zk = mode === 'hand' && !pass ? clamp01(gaze.k) * (1 - r) : 0;
      Z.k = zk;
      Z.yaw = gaze.yaw;
      Z.pitch = gaze.pitch;
      guide.tilt -= 0.17 * zk;
      // braking: thrown back off what its hands push at, its feet ahead of it, and round to a
      // side; stopped, upright, and never quite still
      const B = guide.brake, bk = clamp(brk.k, 0, 1.1) * (1 - r), L = brk.load, calm = bk * (1 - L);
      Object.assign(B, { on: brk.on, k: bk, jet: brk.jet * (1 - r), load: L, n: brk.n, x: Math.sin(rel) * Math.cos(relP), y: Math.sin(relP), z: -Math.cos(rel) * Math.cos(relP) });
      if (bk > 1e-3) {
        guide.tilt = mix(guide.tilt, mix(0.03 + 0.03 * Math.sin(clock * 1.7), -0.56, L), bk);
        guide.fly *= 1 - clamp01(bk);
        guide.yaw += brk.s * bk * mix(0.20, 0.46, L);
        guide.roll = mix(guide.roll, guide.roll * 0.5 - 0.13 * brk.s * L, bk) + 0.05 * Math.sin(clock * 1.25) * calm;
        guide.y += guide.h * 0.014 * Math.sin(clock * 2.1) * calm;
      }
      // (what it has found goes into it upright, its arms open to that)
      const up1 = Math.max(guide.evo.k, guide.gain.k);
      if (up1 > 1e-3) {
        guide.tilt = mix(guide.tilt, -0.10 + 0.03 * Math.sin(clock * 1.9), up1);
        guide.fly *= 1 - up1;
        guide.roll *= 1 - up1;
      }
      // (loading its core: its chest to us, bent in over it, shaking with it; and off it goes, thrown
      // open and back)
      const C1 = guide.core, c1 = C1.face * (1 - r);
      if (c1 > 1e-3) {
        const q1 = nova.k * nova.k;
        guide.yaw = mix(guide.yaw, nova.side > 0 ? 0.26 : 2 * Math.PI - 0.26, c1);
        guide.tilt = mix(guide.tilt, mix(mix(0.05 - 0.10 * C1.k, -0.30, C1.wide), -0.40, C1.back) * (1 - C1.hold) + 0.26 * C1.hold + 0.012 * q1 * Math.sin(clock * 67), c1);
        guide.fly *= 1 - c1;
        guide.roll = mix(guide.roll, 0.018 * q1 * Math.sin(clock * 53 + 1) + nova.side * (0.15 * C1.back - 0.07 * C1.hold), c1);
        guide.x += guide.h * 0.006 * q1 * Math.sin(clock * 73) * c1;
        guide.y += guide.h * (0.02 * C1.k - 0.03 * C1.wide + 0.006 * q1 * Math.sin(clock * 61 + 2)) * c1;
        guide.thrust = mix(guide.thrust, mix(0.55 + 0.6 * C1.k + 0.3 * C1.wide, 0.35, C1.back) + 0.95 * C1.hold, c1);
      }
      // (a dodge: laid out flat, its arms along it, its head to where it goes, over once round its
      // own length (guide.spin); in the picture it is off ahead of whoever looks, and is caught up
      // with, up over a little and down again as anything does that rolls)
      const e1 = escorts || !fight.on ? 0 : vault.k * (1 - r), off1 = escorts || !fight.on ? 0 : vault.out * (1 - r);
      if (e1 > 1e-3 || off1 > 1e-3) {
        guide.roll = mix(guide.roll, 0, e1);
        guide.tilt = mix(guide.tilt, 1.12, e1);
        guide.yaw += vault.side * -0.52 * e1;
        guide.fly = mix(guide.fly, 1, e1);
        guide.x += vault.side * Math.min(view.h * 0.17, view.w * 0.18) * off1;
        guide.y -= view.h * 0.030 * Math.sin(Math.PI * clamp01(vault.t / SLIP.T)) * (1 - r);
        guide.thrust = mix(guide.thrust, 1.6, e1);
      }
      guide.whirl = e1 * vault.side;
      // (hit for the last time: its jets out, and over and over it goes)
      if (fight.down && !escorts) {
        const f1 = smooth(fight.t / 0.5);
        guide.thrust = 0;
        guide.fly *= 1 - f1;
        guide.tilt += 0.9 * f1;
        guide.roll += fight.side * 3.4 * fight.t;
        guide.yaw += fight.side * 1.6 * fight.t;
      }
      if (escorts) {
        // (with us on the road, all of it or in part: coming back from the first world)
        const w = mode === 'wait' ? 1 : own, f1 = smooth(E.v / 150) * (1 - E.rest);
        project(E.p, a);
        const at = (from, to) => mix(from, to, w);
        guide.h = at(guide.h, clamp((BODY * f) / Math.max(1, a.z), 3, view.h * 0.6));
        guide.x = at(guide.x, (a.x * 0.5 + 0.5) * view.w);
        guide.y = at(guide.y, (0.5 - a.y * 0.5) * view.h);
        guide.rest = at(guide.rest, E.rest);
        guide.fly = at(guide.fly, f1);
        guide.yaw = at(guide.yaw, mix(mix(Math.PI, 0.1, smooth(E.back)), 0.72, smooth(E.rest)));
        guide.tilt = at(guide.tilt, mix(0.3 + 0.62 * f1, 0.12, E.rest));
        guide.roll = at(guide.roll, -E.roll * (1 - E.rest));
        guide.thrust = 0.42 + 0.5 * smooth(E.v / 150);
      }
      const how = body.on ? moved : 2;
      guide.x = slide(carry.x, guide.x, how, dt, 7);
      guide.y = slide(carry.y, guide.y, how, dt, 7);
      guide.h = Math.max(3, slide(carry.h, guide.h, how, dt, 7));
      stepBody(dt);
      // (and where a journey of its own to here should end: with the flight in the air, or
      // the camera away from it, the place it comes to a stop at)
      const spot = guide.spot;
      if (mode === 'inside' || mode === 'rise' || warp > 5e-4 || (own > 5e-4 && mode === 'auto' && !escorts)) {
        const S = slot(dest, 0, S1);
        spot.x = (S.sx * 0.5 + 0.5) * view.w;
        spot.y = (0.5 - S.sy * 0.5) * view.h;
        spot.h = (BODY * view.h) / 2 / tanV() / S.D;
        spot.yaw = 0.62;
      } else { spot.x = guide.x; spot.y = guide.y; spot.h = guide.h; spot.yaw = guide.yaw; }
      // (stopped, it looks over at the world)
      if (r > 0.5 && !escorts && (mode === 'auto' || mode === 'rise')) {
        project(worlds[dest].c, b);
        guide.look = guide.look || { x: 0, y: 0 };
        guide.look.x = (b.x * 0.5 + 0.5) * view.w;
        guide.look.y = (0.5 - b.y * 0.5) * view.h;
      } else if (escorts && E.rest > 0.6) {
        // (or at the station it stops by)
        project(objects.things[clamp(Math.round(s), 1, 4) - 1].c, b);
        guide.look = guide.look || { x: 0, y: 0 };
        guide.look.x = (b.x * 0.5 + 0.5) * view.w;
        guide.look.y = (0.5 - b.y * 0.5) * view.h;
      } else guide.look = null;
      guide.bump *= 1 - damp(3, dt);
    } else if (body.on) { body.on = false; for (const k of PARTS) body[k] = body.v[k] = 0; guide.give = guide.turn = guide.spin = 0; }

    // what it heads for, on the screen: speed is smeared out from there
    if (own > 0.5 || mode === 'home' || tour.on) b.copy(cam.v).multiplyScalar(300 / Math.max(pace, 1)).add(lens.p);
    else if (mode === 'dive') b.copy(show.ahead);
    else aim(ship.yaw, ship.pitch, b).multiplyScalar(300).add(ship.p);
    project(b, b);
    const hk = damp(6, dt), ahead = b.z > 0 && mode !== 'inside' && (own <= 0.5 || pace > 30);
    head2.x += ((ahead ? clamp(b.x, -0.8, 0.8) : 0) - head2.x) * hk;
    head2.y += ((ahead ? clamp(b.y, -0.8, 0.8) : 0) - head2.y) * hk;

    stepTrail(dt, O);
    stepGifts(dt);
    stepWeather(dt);
    stepGun(dt);
    stepTeam(dt, mode === 'hand' && gun.idle < 0.2 && !loading());
    controls.arm(mode === 'hand' && !shownRound() && !(near >= 0 && api.pinned));
    if (fireKey) fireKey.step(dt, gun.by.has('key') ? 1 : 0, gun.idle < 0.25 ? 1 : 0);
    if (!dashKey && coarse.matches && dashes()) dashKey = createFire({ space, button: controls.dash, thrust: true });
    // (dark till it can again)
    if (dashKey) dashKey.step(dt, gifts.dash < 0.16 || fight.slip > 0.34 ? 1 : 0, gifts.dash < 0.4 || fight.slip > 0.1 ? 1 : gifts.rest > 0 ? 0 : fight.on && G9.threats.some((o) => o.due < G9.cue && o.due > 0) ? 0.9 + 0.5 * Math.sin(clock * 34) : 0.45);
    // (its own light says how much of it there is: gone dark, coming back, ready)
    if (!novaKey && coarse.matches && got('core')) novaKey = createFire({ space, button: controls.nova, nova: true });
    if (novaKey) novaKey.step(dt, nova.by.has('key') ? 1 : 0, nova.k > 0.01 ? 0.4 + 0.6 * nova.k : nova.rest > 0 ? 0 : 0.42 + 0.58 * nova.ready, nova.k > 0.01 ? 2 + 14 * nova.k : nova.rest > 0 ? 0 : 0.5, nova.rest > 0 ? 0.42 * (1 - nova.rest / NOVA.gap) : 1);
    say();
    if (shown) hud(dt, O);
    bareNow();
    showFight(dt);

    // Half the frames are plenty behind the open video; and on a phone, wherever the view
    // only drifts.
    half = !half;
    idle += dt;
    const drifting = low && !shown && pace < 14 && cut.k === 0 && born >= 1;
    if (half && !objects.stirred && ((mode === 'inside' && show.t > 2.6 && show.gone < 0) || drifting)) return;
    const looking = (s < 5 ? 1 - smooth(s / 0.85) : smooth((s - 5.5) / 0.42)) * (1 - out.k);
    // (stacked, the page's text runs over all of it: held down there)
    const under = abroad() ? 1 : O.stacked ? 1 - 0.42 * smooth((s - 5.6) / 0.4) - 0.12 * looking - (s > 10 && s < 11 ? 0.16 * Math.sin(Math.PI * (s - 10)) : 0) : O.tall ? 1 - 0.42 * smooth((s - 10.3) / 0.6) : 1;
    veil += ((O.aside ? 0.5 : 1) * under - veil) * damp(4, idle);
    objects.step(idle, { s, b: s > 10 ? 4 : clamp(s - 6, 0, 4), phase: O.phase, layer: O.layer, road: O.road, seat: O.seat, shift: O.shift, aside: O.aside, page: coming ? 0 : O.page * (1 - out.page), fade: coming ? 0 : O.page, free: roams(), tour: tour.on, keys: controls.on && controls.keyed && !tour.on ? 1 : 0, help: controls.on && helps && !tour.on ? 1 : 0, offer: controls.on && controls.offered && !tour.on ? 1 : 0, dock: controls.on && bay.on ? 1 : 0, gift: controls.given && gifts.card && !tour.on ? gifts.card.i : -1, marks: (mode === 'hand' && !(fight.wild && fight.duel.dbg.H.call > 0)) || (s > 4.5 && s < 5.4 && stage.matches('.is-live.is-pinned')), near: shown && stage.classList.contains('has-near') && warp < 0.02 && mode !== 'inside' && mode !== 'dive' ? near : -1, lens, guide: guideAt() });
    panel.step(idle);
    panel.paint();
    playKey.step(idle);
    playKey.paint();
    recLamp.paint();
    if (fireKey) fireKey.paint();
    if (dashKey && dashes()) dashKey.paint();
    if (novaKey && got('core')) novaKey.paint();
    if (thumbs) { thumbs.paint(); thumbs.at(mode === 'hand' && hold && hold.touch && hold.dx !== undefined ? hold : null, STICK, stick.x, stick.y); }
    // (a change of its size empties the picture: only ever right before it is drawn again)
    watch(dt);
    thro1 = through1();
    space.render({
      cam: lens, vel: cam.v, rush: Math.min(rush, 2.2), heat, flash, cloud, low: mode === 'inside', dim: dim * veil * (1 - (thro1 && thro1.shade || 0)) * (1 + 0.14 * Math.min(1, weather.feel.flash)) * Math.pow(1 - 0.66 * smooth(cut.k), 1.5), slip: 420 * smooth(cut.k), head: head2, warp: Math.max(cross * (thro1 ? 0.15 : 1), cut.k),
      open: (mode === 'dive' || mode === 'inside') && show.i === 1 ? 1 : near === 1 ? 0.25 : 0,
      lit: visited.size === worlds.length ? 1 : warp > 0 ? 1 : visited.size * 0.15,
      calm: looking,
      wild: wild(),
      relics: crew(),
      lead: trail.step,
      track: R0, // (the same: who flies, and which way)
      weather: sky1(),
      pass: thro1,
      grain: evo.grain,
      nova: blast1(),
      arena: arena1(),
    }, idle);
    drawOver(idle, O);
    space.showDeck({ ...objects.deck, dim: Math.pow(1 - 0.94 * smooth(cut.k), 1.5) });
    fight.duel.paint(view.own);
    space.seal();
    idle = 0;
  }
  let veil = 1;
  // What is out there besides the places: all of it where it is flown by hand, some of it
  // round the projects, next to nothing where there is something to be read.
  const W0 = { on: 0, sky: 0, roams: false, ship: null, keep: [] }, W1 = { p: ship.p, v: ship.v, aim: new V3(), roams: false, v0: new V3() };
  function wild() {
    const by = mode === 'hand';
    W0.on = roams() ? 1 : shown && mode !== 'inside' ? 0.5 : 0;
    W0.sky = shown ? 1 : 0;
    W0.roams = by;
    W0.aim = aim(cam.yaw, cam.pitch, W1.aim);
    W0.ship = by ? W1 : null;
    W1.roams = by && !course && !pass && out.t > 0.8 && ship.p.distanceTo(ARENA.c) > ARENA.r + 260;
    if (!W0.keep.length) W0.keep = [{ c: ARENA.c, r: ARENA.r + 40 }, ...chart.places, ...SOLID.map((S) => ({ c: S.c, r: S.r * S.keep })), { c: GATE.c, r: GATE.r }, ...track.rings.map((o) => ({ c: o.p, r: 60 })), { c: TRACK.rings[0].p.clone().addScaledVector(TRACK.rings[0].dir, -130), r: 60 }, { c: TRACK.end.p, r: 90 }];
    return W0;
  }

  const R0 = { on: false, ship, F: new V3(), R: new V3(), U: new V3(), wide: 2.35, agents: false, guard: 0, dash: 0 };
  function crew() {
    R0.on = roams();
    aim(ship.yaw, ship.pitch, R0.F);
    R0.R.set(1, 0, 0).applyQuaternion(lens.q);
    R0.U.set(0, 1, 0).applyQuaternion(lens.q);
    R0.wide = (view.tall ? 1.8 : 2.35) + (grown('wings') ? (view.tall ? 0.15 : 0.55) : 0); // (clear of its wings)
    R0.high = 0.74;
    R0.view = tour.on ? tour : null; // (who looks at them, while the guide is not who does)
    R0.dash = Math.min(1, guide.dash || 0);
    R0.agents = got('agents');
    R0.calls = ((trail.seen.size > 0 && !trail.next) || called.on) && !fight.on; // (all of the story has been seen)
    R0.way = track.point;
    R0.off = track.near;
    R0.guard = got('guard') && mode === 'hand' ? 1 - ramp(gifts.brush || 0, 10, 52) : 0;
    return R0;
  }

  // (the weather: all of it to who flies by hand; where there is something to be read, no more
  // than a sight of it far off)
  const S2 = { on: 0, by: false, ship, F: R0.F, R: R0.R, U: R0.U, own: evo.has };
  function sky1() {
    S2.on = mode === 'inside' || mode === 'dive' ? 0 : roams() ? 1 : low && !shown ? 0 : shown ? 0.55 : 0.4;
    S2.by = mode === 'hand' && !pass;
    return S2;
  }

  // ---------- light over it: the word in its sky (engine.js), drawn into the same picture ----------
  let over = null;
  const c0 = new V3(), q0 = new THREE.Quaternion();
  function drawOver(dt, O) {
    if (!over) return;
    // (the constellation is of this sky: it stays where it is in it as the view turns away)
    const C = O.chart, th = tanV();
    c0.set(C.x * th, C.y * th, -1).normalize().applyQuaternion(voyage.first.q).applyQuaternion(q0.copy(lens.q).invert());
    const z = -c0.z, tl = tanV(lens.fov);
    if (z > 0.15) over.setChart(c0.x / z / tl, c0.y / z / tl, C.s * (th / tl), C.k); else over.setChart(9, 9, C.s, 0);
    over.target.climb = over.value.climb = 0;
    // (its figures are for the hero and the end: between them there are the things themselves)
    const k = (s < 5 ? 1 - smooth((s - 0.2) / 0.5) : smooth((s - 10.2) / 0.6)) * (1 - smooth(out.k * 1.4)) * (1 - smooth(cut.k * 1.6)) * smooth(born * 2 - 1);
    space.renderer.resetState();
    over.render(dt, k);
    space.renderer.resetState();
  }
  // where the guide is, wherever it is drawn: from its place on the screen and its size there
  const gp = new V3();
  function guideAt() {
    if (shown || escorts) return ship.p;
    if (O_tall) {
      if (!guide.on) return gp.copy(lens.p);
      const t = tanV(lens.fov), z = (BODY * view.h) / 2 / t / Math.max(guide.h, 1);
      return gp.set(((guide.x / view.w) * 2 - 1) * t * (view.w / view.h) * z, (1 - (guide.y / view.h) * 2) * t * z, -z).applyQuaternion(lens.q).add(lens.p);
    }
    const G = window.avatarGuide && window.avatarGuide.at;
    if (!G || !(G.h > 1) || O_stacked) return gp.copy(lens.p);
    const th = tanV(lens.fov), d = (BODY * view.h) / 2 / th / G.h;
    return gp.set(((G.x / view.w) * 2 - 1) * th * (view.w / view.h) * d, (1 - ((G.y - G.h * 0.4) / view.h) * 2) * th * d, -d).applyQuaternion(lens.q).add(lens.p);
  }
  let O_stacked = false;
  // to the screen: x, y -1..1; z how far along the view (behind it: negative)
  function project(p, out, E = lens) {
    a.subVectors(p, E.p).applyQuaternion(qi.copy(E.q).invert());
    const z = -a.z, th = tanV(E.fov), d = Math.max(Math.abs(z), 1e-3);
    return out.set(a.x / d / (th * (view.w / view.h)), a.y / d / th, z);
  }

  // Slow for a while: fewer pixels to the space (the screens and keys keep all of theirs); and
  // more of them again once there is time for it. Where one reads, what counts is how sharp it
  // is: sixty a second will do. In the flight a screen that can show more gets more, down to
  // where it would begin to look coarse and no further.
  function watch(dt) {
    const Q = quality;
    if (dt > 0.002 && dt < 0.0105) {
      Q.hi = (Q.hi || 0) + 1;
      if (Q.hi > 16) Q.hzDt = Math.min(Q.hzDt || 0.0167, Math.max(0.004, dt));
    }
    Q.hold += dt;
    Q.avg += (dt - Q.avg) * 0.05;
    Q.work += (Math.min(0.1, api.work / 1000) - Q.work) * 0.05;
    if (Q.pin || document.hidden) return;
    const by = mode === 'hand' ? 1 : 0;
    const limit = !Q.hzDt ? 0.0225 : by && Q.scale[Q.step] > 1.45 ? Math.max(0.0095, Q.hzDt * 1.45) : 0.0185;
    Q.slow += ((dt > limit ? 1 : 0) - Q.slow) * 0.05;
    if (Q.at[by] !== Q.step && Q.hold > 0.6) { fine(Q.at[by]); return; }
    if (Q.hold < 2) return;
    if (Q.avg > limit) {
      if (Q.up) { Q.wait = Math.min(120, Q.wait * 3); Q.up = false; } // (it was one too many: not again for a while)
      // (most of a frame gone before there is anything to draw: the guide is made easier first;
      // and where fewer pixels have not made it any faster, it has them back)
      // (one long frame among good ones is no slow machine: that never leaves anything out)
      const busy = Q.work > 0.72 * Q.avg, always = Q.slow > 0.5;
      if (busy && always && Q.spare < 2) { Q.spare++; Q.hold = 0; return; }
      if ((Q.rest -= Q.hold) > 0) { Q.hold = 0; return; }
      if (Q.was) Q.vain = Q.avg > Q.was * 0.95 ? Q.vain + 1 : 0;
      if (Q.vain > 2 && busy) { Q.at[by] = Q.from; Q.vain = Q.was = 0; Q.rest = 60; fine(Q.at[by]); return; }
      if (!Q.vain) Q.from = Q.at[by];
      const n = Q.avg > 0.045 && Q.slow > 0.85 ? 2 : 1, was = Q.avg;
      for (let i = 0; i < n; i++) { const k = next(Q.at[by], 1); if (always || Q.ease[k] <= Q.ease[Q.at[by]]) Q.at[by] = k; }
      if (Q.at[by] !== Q.step) { fine(Q.at[by]); Q.was = was; }
    } else if (!by && Q.at[0] > 0 && Q.hold > Q.wait && Q.avg < (Q.hzDt || 0.0167) * 1.12) {
      Q.up = true;
      fine(Q.at[0] = next(Q.at[0], -1));
    } else if (Q.spare && Q.hold > Q.wait && Q.avg < (Q.hzDt || 0.0167) * 1.12 && Q.work < 0.45 * Q.avg) {
      Q.spare--;
      Q.hold = 0;
    } else if (!by && !Q.at[0] && Q.ease[Q.at[1]] && Q.hold > Q.wait) { // (nor does the flight go on without, once there is time for all of it again)
      Q.at[1] = next(Q.at[1], -1);
      Q.hold = 0;
    } else if (Q.hold > 6) { Q.up = false; Q.was = Q.vain = 0; }
  }
  // (the next step that is another picture: on a screen of few pixels the first ones are all the same)
  function next(k, dir) {
    const Q = quality, like = (i, j) => Q.ease[i] === Q.ease[j] && Math.abs(fineOf(i) - fineOf(j)) < 0.01, end = dir > 0 ? Q.scale.length - 1 : 0;
    let n = k;
    while (n !== end && like(n, k)) n += dir;
    if (dir < 0) while (n > 0 && like(n - 1, n)) n--;
    return n;
  }
  const most = (k, n) => Math.min(window.devicePixelRatio || 1, k, Math.sqrt(n / (view.w * view.h))); // (a very large screen: not all of it)
  const ownOf = (k) => most(2, Math.min(low ? (matchMedia('(pointer: coarse)').matches ? 1.8e6 : 2.4e6) : 8.6e6, [9e9, 9e9, 3.2e6, 2.1e6][quality.ease[k]])), fineOf = (k) => Math.min(ownOf(k), most(quality.scale[k], low ? (space.grade === 1 ? 2.1e6 : 1.3e6) : 5.2e6));
  function fine(step) {
    quality.step = step;
    quality.hold = 0;
    quality.avg = quality.hzDt || 0.016;
    try { sessionStorage.setItem('abissal_ease', quality.ease[step]); } catch (e) { /* private mode */ }
    resize(view.w, view.h);
  }
  const fitOver = () => { if (over) { over.setQuality({ dpr: view.own, count: Math.round(over.most * ramp(view.dpr, 0.3, 1.2)) }); over.resize(view.w, view.h); } };
  function resize(w, h) {
    const was = view.tall, fresh = view.w === 1;
    view.w = w;
    view.h = h;
    view.tall = w / h < 0.92;
    view.fov = view.tall ? 58 : 50;
    view.own = ownOf(quality.step);
    view.dpr = Math.min(view.own, quality.pin || fineOf(quality.step));
    space.ease(quality.pin ? 0 : quality.ease[quality.step]);
    nodes.forEach((n, i) => {
      cardTop[i] = n.offsetHeight ? n.parentElement.offsetTop + n.parentElement.offsetHeight - n.offsetHeight : 0;
      cardEnd[i] = n.offsetHeight ? n.parentElement.offsetLeft + n.offsetLeft + n.offsetWidth : 0;
    });
    space.resize(w, h, view.dpr, view.own);
    fitOver();
    if (fresh || was !== view.tall) {
      voyage.lay();
      space.places.moon.group.position.copy(space.places.moon.c);
      layRoad();
      if (!fresh && mode === 'auto') { leg = null; place(dest); }
    }
    objects.lay();
  }

  // ---------------------------------------------------------------------------
  // The panel
  // ---------------------------------------------------------------------------
  const make = (tag, cls, html = '', attrs = {}) => {
    const n = document.createElement(tag);
    n.className = cls;
    n.innerHTML = html;
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  const titles = nodes.map((n) => n.querySelector('.project-title').textContent.trim());
  const shorts = nodes.map((n, i) => n.dataset.short || titles[i]);
  const layer = make('div', 'flight-hud');
  // the worlds, marked where they are (the same as the route's buttons, for the eye)
  const marks = make('div', 'marks', '', { 'aria-hidden': 'true' });
  // (i: the world it is, -1 the gate; -2 a place of another area, which only who flies by hand
  // is shown)
  const AREAS = ['inicio', 'historia', 'projetos', 'ai-governada', 'contato'], AREA = { historia: 'Linha do tempo', projetos: 'Projetos', 'ai-governada': 'AI Governada' };
  const marked = [...WORLDS.map((w, i) => ({ c: w.c, r: w.r, i, n: String(i + 1).padStart(2, '0'), name: shorts[i], place: chart.world(i) })), { c: GATE.c, r: GATE.r * 1.1, i: -1, n: '', name: 'AI Governada', place: null }, ...relics.cores.map((C) => ({ c: C.special ? track.point : C.c, r: 5, i: -3, n: '', name: C.special ? track.name : `Melhoria · ${C.when.slice(0, 4)}`, place: null, relic: C })), ...weather.zones.map((Z) => ({ c: Z.c, r: 11, i: -3, n: '', name: Z.where, place: null, relic: Z, reach: 2700 })), { c: ARENA.c, r: ARENA.r, i: -3, n: '', name: ARENA.name, place: null, zone: true }, ...[...chart.places.filter((o) => !o.world), VESSEL].map((o) => ({ c: o.c, r: o.r, i: -2, n: '', name: o.name, place: o }))].map((o) => {
    o.el = make('button', `mark${o.i === -1 ? ' is-gate' : ''}`, `<i class="mark-box"></i><span class="mark-tag mono"><b>${o.n ? `<em>${o.n}</em> ` : ''}${o.name}</b><small></small><i class="mark-key">E</i></span><svg class="mark-arrow" viewBox="0 0 16 16"><path d="M4 2l8 6-8 6z"/></svg>`, { type: 'button', tabindex: '-1' });
    o.word = o.el.querySelector('b');
    o.off = o.i <= -2;
    o.far = o.el.querySelector('small');
    o.tag = o.el.querySelector('.mark-tag');
    hear(o.el, 'click', (e) => { const spent = held && e.detail > 0; if (fight.on) return; if (o.zone) { if (!spent && mode === 'hand') { stepZone(); land(zone1); } return; } if (!spent && o.relic && o.relic.special && mode === 'hand' && line1.open) { land(line1); return; } if (spent || o.relic) return; if (mode === 'hand') visit(o.place || chart.at(6)); else if (o.i === -1) { if (api.onGate) api.onGate(); } else if (o.i >= 0) ask(o.i); });
    marks.append(o.el);
    return o;
  });
  const NEXT = 'Próxima parada', call = (o, name, n = '') => { if (o.said === name + n) return; o.said = name + n; o.tw = 0; o.word.innerHTML = `${n ? `<em>${n}</em> ` : ''}${name}`; };
  // By hand: which of all the places are marked. Of the area it is in, each; of those before
  // and after it, one for all of it, till they are near. (Any other is a link of the menu
  // away.) Of those out of sight, the two nearest and those two areas.
  // (next: it is where the story goes on. aside: it is no part of that, and says so more quietly:
  // what there is to be found, the weather, the track, the ship, and the end of the map till one is there)
  const tone = (o, next, aside) => {
    if (next !== !!o.next) { o.next = next; o.tw = 0; o.el.classList.toggle('is-next', next); }
    if (aside !== !!o.aside) { o.aside = aside; o.tw = 0; o.el.classList.toggle('is-aside', aside); }
    o.dim = !!trail.next && !next && !(o.place && o.place === aid.o); // (the way to any other place of it, too, is told in less light)
  };
  function choose(here) {
    const at2 = mode === 'hand' && track.near < 430 && (!nova.has || track.lap) && track.count > 0; // (on the training track there is that, and where E goes)
    // (nowhere: it is on its way down, or into a world, though it was in the air till now)
    const by = !!here && mode === 'hand', best = {}, N1 = trail.next, gate = byGate();
    const leads = (o) => !!N1 && (gate ? o.i === -1 : o.place === N1);
    // (past the edge of the map: which way he came, and where the story goes on; nothing else)
    if (fight.wild && by) { for (const o of marked) { const back1 = !!o.place && o.place === beyond.from, on = leads(o) || back1; o.off = !on; o.points = on; tone(o, leads(o), false); if (on) call(o, gate && o.i === -1 ? 'Portal' : o.name, o.next ? NEXT : 'Volte para'); } return; }
    if (!by) { for (const o of marked) { o.off = o.i <= -2; tone(o, leads(o) && !o.off, false); call(o, o.name, o.next ? NEXT : o.n); } return; }
    for (const o of marked) if (o.place && (!best[o.place.id] || o.place.d < best[o.place.id].place.d)) best[o.place.id] = o;
    const at1 = AREAS.indexOf(here.id), sky2 = weather.zones.reduce((p, Z) => (Z.got || (p && p.d < Z.d) ? p : Z), null);
    for (const o of marked) {
      o.points = false;
      tone(o, leads(o) && (gate || out.near !== N1), !!N1 && !track.count && (o.i === -3 || (!!o.place && !!o.place.ship)) && !(o.zone ? at1 === 4 || aid.o === zone1 : o.place ? o.place === aid.o : o.relic.special && aid.o === line1));
      if (at2 && !(o.relic && o.relic.special) && !(o.place && o.place === aid.o)) { o.off = true; continue; }
      // (that one from anywhere, by its own name)
      if (o.next) { o.off = false; o.points = true; call(o, gate ? 'Portal' : o.name, NEXT); continue; }
      // (a core, once it is near enough to be seen; the next one from anywhere, to who can search)
      // (of the regions of weather all that are not far off; and, the story seen, the nearest of those
      // still to be found from wherever one is, and which way it is)
      // (the core of its chest: the way to the track; there, the next ring; and with all of them
      // flown through, the core itself)
      if (o.relic && o.relic.special) {
        // (nor over the cradle as that opens: there is that to look at)
        o.off = (o.relic.got && !track.lap) || (!nova.has && track.end.t >= 0 && track.end.t < BLOOM + 0.6) || relics.taking || weather.taking || (track.near > (N1 ? 2400 : 3200 * WIDE) && gifts.has.size < 5 && aid.o !== line1 && o.relic !== relics.lit);
        o.points = !o.off;
        o.r = track.next ? track.next.r * 1.25 : 9;
        call(o, !track.next ? 'Núcleo central' : track.count ? `Argola ${track.next.i + 1}` : track.name);
        continue;
      }
      if (o.relic) { const C = o.relic, sees = o.reach ? C === sky2 && (!N1 || C.d < o.reach) : (got('search') && C === gifts.near) || C === relics.lit; o.off = C.got || relics.taking || weather.taking || (C.d > (o.reach || (C.call > 0.5 ? 900 : NEAR[1])) && !(C.look > 0.45) && !sees); o.points = !o.off && (!o.reach || sees); continue; }
      // (the end of the map: from the page's own end, and from over AI Governada, and wherever it is near)
      if (o.zone) { const d = ship.p.distanceTo(ARENA.c); o.off = fight.on || d < ARENA.r + 170 || (d > 6200 * WIDE && at1 < 4) || weather.taking || relics.taking; o.points = !o.off; if (!o.foe !== fight.won) { o.foe = !fight.won; o.el.classList.toggle('is-foe', o.foe); } call(o, fight.won ? 'Zona sob controle' : o.name); continue; }
      if (!o.place) { o.off = Math.min(best.projetos.place.d, best['ai-governada'].place.d) > 2200 * WIDE; call(o, 'Portal'); continue; }
      // (the ship: seen from a good way off; by who has something to give back, pointed to)
      if (o.place.ship && o.place !== aid.o) { o.off = VESSEL.left || VESSEL.d > (carried() ? 3800 : 2400); o.points = !o.off && carried() > 0; continue; }
      // (the one E goes to is always marked, by its own name)
      if (o.place === aid.o) { o.off = false; o.points = true; call(o, o.name, o.n); continue; }
      const B = best[o.place.id], far = !!AREA[o.place.id] && B.place.d > 1100 * WIDE, by1 = Math.abs(AREAS.indexOf(o.place.id) - at1);
      // (an area far off is one mark; and none, where the story goes on in it: that one stands for it)
      o.off = by1 > 1 || (far && (B !== o || (!!N1 && !gate && N1.id === o.place.id)));
      call(o, far ? AREA[o.place.id] : o.name, far ? '' : o.n);
      if (!o.off && B === o && by1 === 1) o.points = true;
    }
    marked.filter((o) => o.place && !o.off && !o.points && o.place !== out.near).sort((p, q) => p.place.d - q.place.d).slice(0, view.tall || N1 ? 1 : 2).forEach((o) => { o.points = true; });
    // (of all that is no part of the story one at a time is pointed to, the nearest; the rest is
    // there to be seen)
    marked.filter((o) => o.aside && !o.off && o.points).sort((p, q) => p.d - q.d).slice(1).forEach((o) => { o.points = false; });
  }
  // ---------- where the story goes on ----------
  // To AI Governada it goes by the gate, from this side of that.
  const byGate = () => !!trail.next && trail.next.id === 'ai-governada' && trail.next.i === 0 && (abroad() ? a.subVectors(ship.p, GATE.c).dot(GATE.n) > 0 : s > 4.5 && s < 5.9);
  // It goes on, and never back for one that was gone past: with none ahead it is over, but for an
  // area nothing at all has been seen of (who came right to the contact by a link, say), and that no
  // more once he has been sent off to find the signals (told: stepCall). The hero is where it sets
  // off from, and no stop of it.
  function lead1() {
    const all = chart.places, left = (o, i) => !trail.seen.has(i), whole = (o, k) => k > 0 && !all.some((q, i) => q.id === o.id && trail.seen.has(i));
    trail.next = all.find((o, i) => i > trail.at && left(o, i)) || (trail.told ? null : all.find(whole)) || null;
    choose(mode === 'hand' ? out.here : null);
    paintRoute();
    if (api.onNext) api.onNext(trail.next);
  }
  function been(o) {
    const i = chart.places.indexOf(o);
    if (i < 0 || (i === trail.at && trail.seen.has(i))) return;
    trail.seen.add(i);
    trail.at = i;
    try { sessionStorage.setItem('abissal_trail', `${[...trail.seen].join(',')}|${i}`); } catch (e) { /* private mode */ }
    lead1();
  }
  // Seen is where one has stayed a moment: not what is flown past, nor what a link goes over. (A
  // world that was flown to is, as soon as its card is up: who goes on at once has been there too)
  function stepTrail(dt, O) {
    const by = mode === 'hand', S = trail.step;
    let o = null;
    if (by) o = near >= 0 ? chart.world(near) : out.near && !out.near.ship && !course ? out.near : null;
    else if (mode === 'home') o = landing && landing.late && landing.s !== null ? chart.at(landing.s) : null;
    else if (mode === 'inside') o = chart.world(show.i);
    else if (!coming && !O.jump && !O.shut) o = s > 4.6 && s < 5.4 ? (near >= 0 ? chart.world(near) : null) : chart.places.find((q) => !q.world && Math.abs(q.s - s) < 0.2) || null;
    if (o !== trail.o) { trail.o = o; trail.t = 0; } else if (o && (trail.t += dt) > (by ? 1.3 : o.world ? 0.25 : 0.8)) been(o);
    const N1 = trail.next, gate = byGate();
    if (gate !== trail.gate) { trail.gate = gate; if (!by || out.here) choose(by ? out.here : null); }
    S.goal = N1 ? (gate ? trail.door : N1) : null;
    Object.assign(S, { by: by && !course && (!fight.on || fight.wild), ship, F: R0.F, R: R0.R, U: R0.U });
    if (!S.goal) { S.k = 0; return; }
    if (!S.goal.up) S.goal.up = new V3();
    upThere(S.goal.c, S.goal.up);
    const d = S.goal.c.distanceTo(abroad() ? ship.p : lens.p) - S.goal.r, reach = gate ? 150 : N1.reach;
    // (all of it to who flies by hand; with a page to be read, a glimpse of where that goes on)
    S.k = (fight.on && (!fight.wild || fight.duel.dbg.H.call > 0)) || fight.down || fight.dark || pass || coming || cut.on || mode === 'dive' || mode === 'inside' || (weather.taking || relics.taking) ? 0 : (by ? 1 : 0.5) * Math.max(by ? 0.3 : 0, ramp(d, reach * 0.5, reach * 1.15)) * (track.count && track.near < 430 ? 0.35 : 1);
  }
  trail.door = { c: GATE.c, r: GATE.r, up: null };
  const sight = make('div', 'sight', '<i></i>', { 'aria-hidden': 'true' });
  // the route: every world, in order; the way in for a keyboard or a screen reader too
  const route = make('nav', 'route-bar mono', `<ol>${shorts.map((n, i) => `<li><button type="button" data-i="${i}"><span class="route-n">${String(i + 1).padStart(2, '0')}</span><span class="route-name">${n}</span></button></li>`).join('')}</ol>`, { 'aria-label': 'Rota pelos projetos' });
  const stops = [...route.querySelectorAll('button')];
  stops.forEach((n, i) => { n.setAttribute('aria-label', `Voar até ${titles[i]}`); hear(n, 'click', () => ask(i)); });
  const controls = createControls({
    hear,
    onKey() {
      if (mode === 'hand') { land(out.near || chart.nearest(ship.p, out.here)); return; }
      stickOut(true);
      if (!takeOff()) stickOut(false);
    },
    onNear() { if (controls.offered) land(controls.offered); },
    onReset(e) { if (e.detail) e.currentTarget.blur(); askReset(); },
    onOff(e) { if (e.detail) e.currentTarget.blur(); if (aboard()) takeOff(); },
  });
  let note = null; // (something else to say for a moment: { t, till })
  const { help, live } = controls;
  layer.append(marks, sight);
  objects.mark({ marked, sight, root: layer });
  stage.prepend(layer);
  const bar = make('div', 'flight-bar');
  bar.append(route);
  stage.append(bar);
  const deckEl = stage.querySelector('.deck'), keepOff = [stage.querySelector('.work-head'), deckEl, route, help, controls.key, controls.near, controls.fire, controls.dash, controls.nova, controls.gift, controls.dock];
  nodes.forEach((n, i) => {
    // (what the area is, on the screen of each: a title of its own over the sky went along with the flight)
    n.querySelector('.project-body').prepend(make('p', 'project-case mono', `<span>Caso em vídeo</span><span>${i + 1} de ${nodes.length}</span>`));
    const cta = n.querySelector('.cta');
    n.ctaWas = cta.textContent;
    cta.textContent = 'Entrar no mundo';
    cta.after(make('span', 'flight-hint', 'ou <kbd>E</kbd>', { 'aria-hidden': 'true' }));
  });
  const coarse = matchMedia('(hover: none), (pointer: coarse)'), thumbs = coarse.matches ? createThumb({ space, root: controls.root }) : null, fireKey = coarse.matches ? createFire({ space, button: controls.fire }) : null;
  let dashKey = null, novaKey = null; // (once there is a use for them)
  // What is shown but once, ever: kept by the browser itself, and not by the visit, so that who
  // comes back another day is not told it all again (where it may keep nothing: by the visit)
  const shown1 = {
    has(k) { try { if (localStorage.getItem(k)) return true; } catch (e) { /* private mode */ } try { return !!sessionStorage.getItem(k); } catch (e) { return false; } },
    keep(k) { for (const at of ['localStorage', 'sessionStorage']) try { window[at].setItem(k, '1'); } catch (e) { /* private mode */ } },
  };
  // The first time it is taken off by hand: shown round (flight-tour.js). The guide waits where it
  // is, and nobody has the stick, till the camera is on its way in behind it again
  const tour = createTour({
    M: { stops: chart.places.slice(1, 5), get next() { return trail.next; }, cores: space.relics.cores, track: TRACK, worlds: WORLDS, zones: weather.zones, gate: GATE, arena: ARENA, left: () => space.relics.cores.filter((C) => !C.got).sort((p, q) => p.c.distanceTo(ship.p) - q.c.distanceTo(ship.p)), get won() { return fight.won; }, get none() { return !carried(); }, get all() { return carried() >= space.relics.cores.length + weather.zones.length; }, get wild() { return giants.T.at || giants.T.next ? giants.D.p : null; } },
    ship, sfx, soft: coarse.matches, home(o) { o.p.copy(lens.p); o.q.copy(lens.q); o.fov = lens.fov; }, say(t) { live.textContent = t; },
    seen() { shown1.keep('abissal_tour'); },
  });
  // And the first time it sets off from the contact, the story told: the reactor in its chest sends
  // out a wave, by itself, ring after ring; the signals still to be found answer it, and it is sent
  // off to those, and then to the zone (flight-tour.js, lead). They go on answering a while after
  // that, and the nearest till it is found.
  //   k: how far that is drawn in; t: since its first ring left; sent: how many have; dim: how dark
  //   it gets about it; lens, bend: which of them bends the view, and how much; turned: it has been turned to where it
  //   is to go; rest: for how long yet they answer
  const surge = space.surge, called = { done: false, on: false, k: 0, wide: 0, face: 0, t: 99, sent: 9, dim: 0, lens: 0, bend: 0, turned: false, aim: false, rest: 0, n: 0 };
  // (told on this visit; and the scene itself, on whichever: from then on the wave goes out as it
  // flies on, and nothing stops for it)
  let led = shown1.has('abissal_lead');
  try { called.done = called.on = trail.told = !!sessionStorage.getItem('abissal_lead'); } catch (e) { /* private mode */ }
  const last1 = chart.places.find((o) => o.id === 'contato'), still2 = () => space.relics.cores.filter((C) => !C.got);
  const sends = () => !called.done && !!last1 && out.start === last1 && (still2().length > 0 || !fight.won);
  function stepCall(dt) {
    const Q = called, C = guide.core, W = guide.wave, on = tour.on && tour.kind === 'lead', by = on && tour.leaving < 0;
    // (what that is drawn with is made while one is at the contact, and nothing goes on)
    W.call = !Q.done && s > 10.2 && !fight.on || on;
    if (W.call && !surge.S.warm && born >= 1) surge.S.warm = 1;
    if (Q.t < 99) Q.t += dt;
    if (by && Q.t > 90) {
      const was = Q.k;
      Q.k = clamp01((tour.t - (tour.mark - 1.15)) / 1.15);
      if (Q.k > 0 && !was) sfx('wave-in');
      if (tour.t >= tour.mark) letGo();
    } else Q.k = Math.max(0, Q.k - dt * 5);
    // (each of its rings, as it leaves: heard, and felt a little)
    if (Q.sent < RINGS.length && Q.t >= RINGS[Q.sent]) {
      sfx('wave', { gain: 1 - 0.2 * Q.sent, rate: 1 - 0.05 * Q.sent });
      shake = Math.max(shake, 0.16);
      body.v.give += 1.6;
      Q.push = 1;
      Q.sent++;
    }
    Q.push = (Q.push || 0) * (1 - damp(5, dt));
    W.k = Q.k;
    W.t = Q.t;
    W.bar = tour.on ? tour.bar : 0;
    Q.dim += ((Q.k > 0.01 || Q.t < 1.3 ? 1 : 0) - Q.dim) * damp(Q.k > 0.01 ? 4 : 2.2, dt);
    // (its chest to us, and its arms away from it; a little wider with each)
    const show = (Q.k > 0.01 || Q.t < 1.9) && by;
    Q.face += ((show ? 1 : 0) - Q.face) * damp(show ? 7 : 4, dt);
    Q.wide += ((Q.t < 1.9 ? 0.46 + 0.16 * Q.push : 0.22) - Q.wide) * damp(Q.t < 1.9 ? 9 : 5, dt);
    if (Q.face > 1e-3) Object.assign(C, { face: Math.max(C.face, clamp01(Q.face)), wide: Math.max(C.wide, clamp01(Q.wide)) });
    // It is turned while nobody looks at it, so that what it is sent to is right ahead of it
    if (by && !Q.turned && tour.face && tour.t > tour.wide + 0.3) {
      Q.turned = Q.aim = true;
      Object.assign(ship, { yaw: tour.face.yaw, pitch: tour.face.pitch, yawV: 0, pitchV: 0, speed: 0 });
      ship.v.set(0, 0, 0);
      cam.yaw = ship.yaw;
      cam.pitch = ship.pitch;
      cam.roll = 0;
      still();
      frameCam();
    }
    // (and it goes on looking there, till a hand has it look elsewhere)
    if (Q.aim && !tour.on && (out.idle < 0.1 || yoke.on || course || mode !== 'hand')) Q.aim = false;
    // Whatever the wave has come to answers, each ring of it; and from then on by itself
    if (!Q.on) return;
    Q.rest = on ? 26 : Math.max(0, Q.rest - dt);
    for (const o of space.relics.cores) {
      if (o.got) { o.blink = 0; continue; }
      const p = o.special && o.hid ? track.point : o.c;
      if (surge.S.on && o.rung < RINGS.length && p.distanceTo(surge.S.c) < surge.S.R[o.rung]) {
        surge.answer(o.i, p);
        if (!o.rung++) { o.struck = clock; sfx('signal', { rate: 0.8 + 0.12 * Q.n++, gain: 1.1 }); }
      }
      const t = o.struck >= 0 ? clock - o.struck : -1;
      // (all of them at once: it is one call)
      o.blink = t < 0 ? 0 : 0.8 * Math.exp(-t * 3) + (0.36 + 0.64 * Math.pow(0.5 + 0.5 * Math.cos(Q.t * 7.4), 2)) * ramp(Q.rest, 0, 5);
    }
  }
  function letGo() {
    Object.assign(called, { t: 0, k: 0, sent: 0, lens: 0, bend: 0, rest: 26 });
    for (const o of space.relics.cores) { o.struck = -1; o.rung = 0; }
    // (across the plane they all lie in, more or less: from here to the other end of it)
    surge.fire(nova.c, a.set(0.05, 1, -0.045).normalize());
    controls.live.textContent = 'O reator no peito do robô soltou uma onda de energia';
  }
  let toured = shown1.has('abissal_tour');
  const shownRound = () => tour.on && tour.leaving < 0;
  function stepTour(dt, O) {
    if (!tour.on) {
      const leads = sends();
      if ((toured && !leads) || mode !== 'hand' || !out.moved || out.t < 1.1 || !clear || near >= 0 || course || pass || fight.on || fight.dark || weather.taking || relics.taking || weather.feel.k > 0.1 || gifts.card || (track.count && !leads) || nova.k > 0.02 || ship.p.distanceTo(ARENA.c) < ARENA.r + 900) return;
      if (leads && led) {
        Object.assign(called, { done: true, on: true, turned: true, n: 0 });
        trail.told = true;
        lead1();
        shown1.keep('abissal_lead');
        letGo();
        return;
      }
      toured = true;
      shown1.keep('abissal_tour');
      freeHands();
      gifts.told = 1; // (it is told all of that now)
      yoke.told = 2;
      note = null;
      if (!giants.asked) giants.prepare(space.renderer, space.camera);
      if (!giants.T.at) setWar();
      if (leads) { Object.assign(called, { done: true, on: true, turned: false, t: 99, k: 0, n: 0 }); trail.told = led = true; lead1(); shown1.keep('abissal_lead'); }
      tour.start(view.tall, leads ? 'lead' : 'tour');
    }
    if (mode !== 'hand' || fight.on || pass || cut.on || O.jump || O.aside || O.shut) { tour.drop(); return; }
    if (shownRound()) ship.speed *= 1 - damp(2.4, dt); // (and it waits there)
    tour.step(dt);
    if (!tour.on) return;
    lens.p.copy(tour.cam.p);
    lens.q.copy(tour.cam.q);
    lens.fov = tour.cam.fov;
  }
  controls.dashes(got('thrust'));
  controls.novas(got('core'));
  // a world asked for: there already, in; or on its way
  function ask(i) {
    if (mode === 'dive' || mode === 'inside' || mode === 'rise') return;
    if (near === i && api.pinned && ship.p.distanceTo(worlds[i].c) < worlds[i].r * 11) { enter(i); return; }
    if (mode === 'hand') { land(chart.world(i)); return; }
    lastIndex = i;
    if (api.onAsk) api.onAsk(i);
    if (mode === 'auto' && dest === i && !leg) return;
    goTo(i);
  }

  let first = true;
  function setNear(i) {
    first = false;
    near = i;
    nodes.forEach((n, j) => n.classList.toggle('is-active', j === i));
    stage.classList.toggle('has-near', i >= 0);
    if (i >= 0) {
      if (mode === 'auto' || mode === 'hand') live.textContent = `Chegando a ${titles[i]}`;
      if (api.onNear) api.onNear(i);
    }
    paintRoute();
  }
  function paintRoute() {
    stops.forEach((n, i) => {
      const here = mode !== 'hand' ? dest === i : near === i;
      n.classList.toggle('is-here', here);
      n.classList.toggle('is-seen', visited.has(WORLDS[i].key));
      n.toggleAttribute('data-next', !!trail.next && trail.next === chart.world(i) && !here);
      if (here) n.setAttribute('aria-current', 'step'); else n.removeAttribute('aria-current');
    });
    stage.classList.toggle('is-all', visited.size === worlds.length);
  }
  // the line of help, by who flies
  let helps = false, starts = false;
  // The line says as much as there is room for: over the projects their stops stand at its
  // left, and it is never on them. (list: what it may say, the fullest first)
  const gauge = make('p', controls.help.className, '', { 'aria-hidden': 'true', style: 'position: absolute; right: 0; left: auto; bottom: 0; width: max-content; white-space: nowrap; visibility: hidden' });
  controls.bar.append(gauge);
  let fitFor = '', fitAs = '';
  const foot1 = document.querySelector('.footer p') || document.querySelector('footer p'); // (and at the end of the page, what is written there)
  const rail1 = document.querySelector('.orbit-rail'); // (nor on the beats of AI Governada, all along its page)
  function fit(list) {
    const over = api.pinned && stage.classList.contains('is-live'), ends = !!foot1 && !abroad() && s > 10.3, beats = !!rail1 && !view.tall && !abroad() && s > 5.5 && s <= 10.3, as = `${view.w} ${over} ${ends} ${beats} ${document.fonts ? document.fonts.status : ''} ${list[0]}`;
    if (as === fitFor) return fitAs;
    const stops1 = over ? route.querySelector('ol').getBoundingClientRect() : null, edge = controls.bar.getBoundingClientRect().right;
    let foots = null;
    if (ends) { const words = document.createRange(); words.selectNodeContents(foot1); foots = words.getBoundingClientRect(); }
    const room = edge - (stops1 && stops1.width && getComputedStyle(route.parentNode).visibility !== 'hidden' ? stops1.right + 28 : foots && foots.width ? foots.right + 20 : beats ? rail1.getBoundingClientRect().right + 20 : view.w - edge);
    fitFor = as;
    for (fitAs of list) { gauge.innerHTML = fitAs; if (gauge.getBoundingClientRect().width <= room) break; }
    gauge.textContent = '';
    return fitAs;
  }
  function say() {
    const touch = coarse.matches, over2 = api.pinned && s > 4.5 && s < 5.04;
    const WASD = '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>';
    if (note && clock > note.till) note = null;
    // (what it is flown with, all of it: W alone goes neither up nor down)
    const mouse = '<kbd>Mouse</kbd>', upDown = '<kbd>↑</kbd><kbd>↓</kbd>', steer = `${WASD} + ${mouse} ou ${upDown}`, steer1 = `${WASD} + ${mouse}`;
    const how = [`${WASD} voa · ${mouse} ou ${upDown} sobe e desce`, `${steer1} para pilotar`, `${WASD} para pilotar`, WASD];
    const byHand = (last) => {
      const fire = '<kbd>Clique</kbd> atira', fire2 = '<kbd>Clique</kbd> ou <kbd>Espaço</kbd> atira', fast = '<kbd>Shift</kbd> turbo', down = `<kbd>E</kbd> ${aid.o && aid.o.line ? aid.o.key : 'pousa'}`, more = got('thrust') ? ['<kbd>Q</kbd> impulso'] : [];
      if (got('core')) {
        const core = 'segure <kbd>Botão direito</kbd> super ataque', core1 = '<kbd>Botão direito</kbd> super ataque';
        return [[steer, fire2, core, fast, ...more, down], [steer, fire, core, fast, ...more, down], [steer, fire, core1, fast, ...more, down], [steer, fire, core1, fast, down], [steer, fire, core1, down], [steer1, fire, core1, down], [steer1, fire, down], [steer1, down], [how[1]], [how[2]]].map((q) => q.join(' · '));
      }
      return [[steer, fire2, fast, ...more, down, last], [steer, fire, fast, ...more, down, last], [steer, fire, fast, ...more, down], [steer, fire, fast, down], [steer, fire, down], [steer1, fire, down], [steer1, down], [how[1]], [how[2]]].map((q) => q.join(' · '));
    };
    const line = fight.on || shownRound() ? '' : nova.k > 0.03 && mode === 'hand' ? (nova.full ? 'Tudo pronto: solte quando decidir' : `${PHASES[Math.max(0, nova.phase)]}: fase ${Math.max(0, nova.phase) + 1} de 3, continue segurando`) : note ? note.t : mode === 'hand'
      ? course ? `Rota: ${course.to.name} · ${touch ? 'arraste para pilotar' : 'role para acelerar'}`
          : touch ? (near >= 0 && !(out.face === near) ? 'Solte e ele para aqui' : 'Arraste para guiar · solte para parar') : byHand(`role ${game ? 'para a próxima parada' : 'a página para pousar'}`)
      : landing && landing.first ? ''
      : aboard() ? (touch ? '' : `${WASD} para decolar`)
      : mode === 'home' ? (landing.line ? (touch ? landing.going : [`${landing.going} · ${WASD} para assumir`, landing.going]) : !landing.name ? 'Voltando para a página' : touch || landing.late ? `Pousando: ${landing.name}` : [`Pousando: ${landing.name} · ${WASD} para assumir`, `Pousando: ${landing.name}`])
        : leg && leg.lit ? (touch ? `Indo até: ${chart.world(dest).name}` : [`Indo até: ${chart.world(dest).name} · ${WASD} para assumir`, `Indo até: ${chart.world(dest).name}`])
        : touch ? (game ? 'Segure a tela para pilotar' : 'Toque num mundo para voar até ele') : how;
    const t = Array.isArray(line) ? fit(line) : line;
    // (how it is done is said in full at the start, over the projects and to who is flying;
    // over an area with text of its own, in short)
    const h = mode === 'hand' || mode === 'home' || over2 || (touch ? game && s < 4.98 : game || (!O_stacked && s < 0.3));
    controls.keep(!game && !fight.on);
    if (h !== helps) { helps = h; controls.root.classList.toggle('has-help', h); }
    const first1 = s < 0.6 && !abroad();
    if (first1 !== starts) { starts = first1; controls.root.classList.toggle('at-start', first1); }
    if (!controls.say(t)) return;
    objects.hints([...help.querySelectorAll('kbd')]);
    paintRoute();
  }
  const sayMode = () => {
    stage.classList.toggle('is-pinned', api.pinned);
    stage.classList.toggle('is-hand', mode === 'hand');
    stage.classList.toggle('is-away', warp > 0.04 || mode === 'dive' || mode === 'inside' || (mode === 'rise' && show.t < FLY.rise * 0.6));
  };

  // Names never over one another, nor over what is written on the panel: the nearest first,
  // and what has no room shows none; nor does the world it is at, whose card has its name.
  const tagRects = [], headBox = [0, 0, 0, 0], deckBox = [0, 0, 0, 0], cardBox = [0, 0, 0, 0], titleBox = [0, 0, 0, 0];
  const titleEl = stage.querySelector('.work-title');
  // how far (x, y) is from it, to its side or over it
  const clearOf = (q, x, y) => Math.max(q[0] - x, x - q[2], q[1] - y, y - q[3]);
  function clearTags() {
    tagRects.length = 0;
    const hq = keepOff[0].getBoundingClientRect();
    headBox[0] = hq.left - 24; headBox[1] = hq.top - 24; headBox[2] = hq.right + 24; headBox[3] = hq.bottom + 30;
    const dq = deckEl.getBoundingClientRect();
    deckBox[0] = dq.left - 34; deckBox[1] = dq.top - 34; deckBox[2] = dq.right + 34; deckBox[3] = dq.bottom + 34;
    cardBox[0] = dq.left; cardBox[1] = near >= 0 ? dq.bottom - nodes[near].offsetHeight : dq.top; cardBox[2] = dq.right; cardBox[3] = dq.bottom;
    const tq = titleEl.getBoundingClientRect();
    titleBox[0] = tq.left; titleBox[1] = tq.top; titleBox[2] = tq.right; titleBox[3] = tq.bottom;
    for (const n of keepOff) {
      if ((n === deckEl && near < 0) || (n === controls.fire && !(fireKey && controls.armed)) || (n === controls.dash && !(dashKey && controls.armed && dashes())) || (n === controls.nova && !(novaKey && controls.armed && got('core'))) || (n === controls.gift && !controls.given) || (n === controls.dock && !n.classList.contains('is-on')) || (n === controls.near && !controls.offered)) continue;
      const q = n.getBoundingClientRect();
      if (q.width) tagRects.push([q.left - 10, q.top - 6, q.right + 10, q.bottom + 6]);
    }
    if (guide.on) {
      // (all of it: its wings, and the two that go round it)
      const h = guide.h, w = grown('wings') ? 0.68 : grown('gen') ? 0.36 : 0.3, up = 0.57;
      tagRects.push([guide.x - h * w, guide.y - h * up, guide.x + h * w, guide.y + h * 0.5]);
      if (relics) for (const E of relics.mates) if (E.k > 0.3) tagRects.push([guide.x + h * (E.x - 0.24), guide.y - h * (E.y + 0.28), guide.x + h * (E.x + 0.24), guide.y - h * (E.y - 0.3)]);
    }
    // (where the story goes on before any of them, and that seen the signal that is alight; what is
    // only there to be found, last)
    const rank = (o) => (o.next || (o.relic && o.relic === relics.lit) ? 3 : o.is ? 2 : o.i >= 0 && o.i === dest ? 1 : o.aside ? -1 : 0), order = marked.filter((o) => !o.hide && !o.off).sort((p, q) => rank(q) - rank(p) || p.d - q.d);
    const darts = [], discs = marked.filter((o) => o.i >= 0 && !o.hide && !o.off && !o.out && o.R > 70);
    const over = (b) => tagRects.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
    // (two pointers to one side: the nearer of them; and no name on a pointer)
    let tagKey = '';
    for (const o of order) {
      const crowd = o.out && darts.some((q) => Math.hypot((q[0] - o.mx) * 0.7, (q[1] - o.my) * 0.6) < 62);
      if (crowd !== o.crowd) { o.crowd = crowd; o.el.classList.toggle('is-crowd', crowd); }
      if (o.next && !o.out) darts.push([o.mx, o.my]); // (nor a pointer by the very place it goes on to)
      if (o.out && !crowd) { darts.push([o.mx, o.my]); tagRects.push([o.mx - 18, o.my - 18, o.mx + 18, o.my + 18]); }
    }
    tagKey = `${view.w > 640} ${view.tall}`;
    if (tagKey !== clearTags.key) { clearTags.key = tagKey; for (const o of marked) o.tw = 0; }
    for (const o of order) if (!o.crowd && !o.tw) { o.tw = o.tag.offsetWidth; o.th = o.tag.offsetHeight; }
    for (const o of order) {
      if (o.crowd) continue;
      if (o.is && o.i >= 0) { if (!o.mute) { o.mute = true; o.el.classList.add('is-mute'); } continue; }
      const w = o.tw, h = o.th;
      // (at the edge of the screen its name keeps inside it)
      // (nor over a nearer world: then to one side of its own)
      // (and one that fills the screen is named under the menu, not behind it)
      const l0 = o.mx - w / 2, t0 = o.out ? o.my + 26 : o.my - o.s / 2 - 8 - h, t1 = !o.out ? Math.round(Math.max(0, 84 - t0)) : 0;
      let low = t1, t = t0 + low;
      const fit = (x) => { const l = clamp(x, 10, Math.max(10, view.w - w - 10)); return [l - 6, t - 2, l + w + 6, t + h + 2]; };
      const hits = (b) => over(b) || !o.out && discs.some((q) => q !== o && q.d < o.d && Math.hypot(clamp(q.x, b[0], b[2]) - q.x, clamp(q.y, b[1], b[3]) - q.y) < q.R + 8);
      let box = fit(l0), mute = hits(box);
      if (mute && !o.out) { const other = fit(o.mx + o.s / 2 - w); if (!hits(other)) { box = other; mute = false; } }
      // (where the story goes on is always told by name: under its frame, for there is a light over
      // it; and with no room there over that, or over the guide, when it is right before it; or else on it, or by its side)
      if (o.next && (mute || !o.out)) {
        mute = true;
        for (const y of o.out ? [-56 - h] : [h + o.s + 16, 0, guide.on ? Math.min(0, guide.y - guide.h * 0.57 - h - 8 - t0) : 0, Math.round((h + o.s + 16) / 2), near >= 0 ? Math.round(headBox[3] - 18 - t0) : 0]) {
          low = y; t = t0 + low;
          const q = [fit(l0), fit(o.mx - o.s / 2), fit(o.mx + o.s / 2 - w), fit(o.mx + o.s / 2 + 14)].find((b) => !hits(b));
          if (q) { box = q; mute = false; break; }
        }
        if (mute) { low = t1; t = t0 + low; }
      }
      const dx = Math.round(box[0] + 6 - l0);
      if (dx !== o.dx) { o.dx = dx; o.el.style.setProperty('--dx', `${dx}px`); }
      if (low !== (o.dy || 0)) { o.dy = low; o.el.style.setProperty('--dy', `${low}px`); }
      if (mute !== o.mute) { o.mute = mute; o.el.classList.toggle('is-mute', mute); }
      if (!mute) tagRects.push(box);
    }
  }

  const km = (d) => { const n = Math.round((d * KM) / 1000); return n < 1 ? 'órbita' : `${n} mil km`; };
  // No cursor in the flight (style.css, is-bare): there is the sight, or, coming down, nothing to
  // point at. Over a key of the page's there is one, till it is flown on with the mouse left there.
  // Shown round, it is there for as long as it moves; into a world, and out of it, not at all.
  let bared = '';
  function bareNow() {
    if (coarse.matches) return;
    const by = mode === 'hand' && !tour.on && !(fight.on && fight.free), down = mode === 'home' && !!landing && !landing.late && !landing.on && !landing.line;
    const idle = clock - yoke.at > 1.6, now = mode === 'dive' || mode === 'rise' || (idle && (tour.on || (by && ship.speed > 34))) ? 'is-unseen' : by || down ? 'is-bare' : '';
    if (now === bared) return;
    const L = document.documentElement.classList;
    if (bared) L.remove(bared);
    if (now) L.add(now);
    bared = now;
  }
  let hudT = 0;
  function hud(dt) {
    hudT += dt;
    const text = hudT > 0.12;
    if (text) hudT = 0;
    say();
    sayMode();
    const by = mode === 'hand', host = by && !api.pinned ? controls.root : stage;
    if (layer.parentNode !== host) host.prepend(layer);
    const pad = view.tall ? 34 : 70, short = !view.tall && view.h < 560, top = (view.tall ? 150 : short ? 88 : 110) + (fight.wild ? 62 : 0), foot = view.tall ? (by && near < 0 ? view.h - 190 : view.h * 0.56) : view.h - (short ? 84 : by && controls.offered ? 215 : by ? 152 : 130); // (under the last of them there is a name, a distance and a key; and under that, how to fly)
    const f = view.h / 2 / tanV(lens.fov), flying = mode === 'auto' || mode === 'hand' || mode === 'wait';
    for (const o of marked) {
      if (o.i === -2) { o.r = o.place.mark || o.place.r; if (o.off) continue; }
      project(o.c, a);
      o.d = c.subVectors(o.c, ship.p).length();
      o.z = a.z;
      o.x = (a.x * 0.5 + 0.5) * view.w;
      o.y = (0.5 - a.y * 0.5) * view.h;
      o.R = (o.r * f) / Math.max(1, a.z);
    }
    const shown = by && (tour.on || (fight.on && (!fight.wild || fight.down)) || !!pass || nova.k > 0.08 || nova.stop > 0 || nova.go < 1.5 || (guide.evo && Math.max(guide.evo.k, guide.gain.k) > 0.2) || (out.deck && out.t < 1)); // (what he has just become is all there is to look at; and off the ship, not over her card as that goes)
    for (const o of marked) {
      if (o.off || (fight.wild && fight.t < 4.6 && o.place === beyond.from && !o.next)) { if (!o.hide) { o.hide = true; o.el.classList.add('is-hidden'); } continue; }
      let x = o.x, y = o.y, ang = 0, under = false;
      const out = o.z < 0 || x < pad || x > view.w - pad || y < top - 20 || y > view.h - 60;
      if (out) {
        // off the screen: at its edge, pointing the way
        const dx = x - view.w / 2;
        let dy = y - view.h / 2;
        if (o.z < 0 && Math.abs(dy) < 40) dy = 200;
        ang = Math.atan2(dy, dx);
        const k = Math.min((view.w / 2 - pad) / Math.max(1e-3, Math.abs(Math.cos(ang))), ((dy < 0 ? view.h / 2 - top : foot - view.h / 2)) / Math.max(1e-3, Math.abs(Math.sin(ang))));
        x = view.w / 2 + Math.cos(ang) * k;
        y = view.h / 2 + Math.sin(ang) * k;
        // (never on what is written of the stage: under it)
        if (x > headBox[0] && x < headBox[2] && y > headBox[1] && y < headBox[3]) y = headBox[3];
        // (nor on the card of the world it is at)
        under = near >= 0 && x > deckBox[0] && x < deckBox[2] && y > deckBox[1] && y < deckBox[3];
        // (nor on the guide: by its side)
        if (by && Math.abs(x - guide.x) < 0.5 * guide.h + 28 && Math.abs(y - guide.y) < 0.6 * guide.h + 22) x = guide.x + (x < guide.x ? -1 : 1) * (0.5 * guide.h + 28);
        // (its own world, gone by: over it, then)
        if (under && o.i === near) { y = deckBox[1] - 12; under = false; }
      }
      o.mx = x;
      o.my = y;
      const is = o.i >= 0 ? o.i === near : by && !!o.place && (o.place === out.near || o.place === aid.o), eyed = by && (o.place ? o.place === aid.o : o.zone ? aid.o === zone1 : aid.o === line1 && !!o.relic && !!o.relic.special) && !coarse.matches && !(o.i === near && near >= 0);
      if (eyed !== !!o.eyed) { o.eyed = eyed; o.tw = 0; o.el.classList.toggle('is-aid', eyed); }
      let s = clamp(o.R * 2.1, 26, Math.min(view.w, view.h) * 0.9);
      // (the frame of the one it is at keeps off its card, and off the title)
      if (is && o.i >= 0 && !out) s = Math.min(s, 2 * Math.min(clearOf(cardBox, x, y), clearOf(titleBox, x, y), y - (view.tall ? 82 : 92), view.h - y - 26) - 28);
      // (nor any other on the card, or the title)
      // (but where the story goes on is told wherever that is: with a frame that fits in there; and
      // right behind the one or the other, between the two)
      const room1 = !is && !out && near >= 0 ? Math.min(clearOf(cardBox, x, y), clearOf(titleBox, x, y)) : 1e9;
      if (room1 < s / 2 + 12) {
        const y0 = headBox[3] - 30, y1 = cardBox[1];
        if (!o.next || view.tall || (room1 < 27 && y1 - y0 < 96)) under = true;
        else if (room1 >= 27) s = Math.max(26, 2 * room1 - 28);
        else { s = 26; o.my = y = clamp(y, y0 + 28, y1 - 62); }
      }
      // (a planet between: it is only marked, as something that far off is)
      if (text) o.veiled = by && !out && behind(lens.p, o.c);
      // Marked: what there is to see from here; flying by hand, what is out of sight too.
      // Not what another world stands in front of, nor what is only a way off the road.
      let hide = !flying || under || shown || s < 26 || (by ? out && !o.points : warp > 0.02 || (out && !is && !(leg && o.i === dest) && !(o.next && !view.tall)) || (out && view.tall && o.i !== dest && o.i !== near));
      if (!hide && !out && !(o.next && by)) for (const w of marked) if (w !== o && w.i >= 0 && w.z > 0 && w.z < o.z && Math.hypot(w.x - o.x, w.y - o.y) < w.R * 0.96) { hide = true; break; }
      if (o.reach && o.relic.key === 'gen' && weather.speaks) hide = true; // (nor a name over his face)
      if (hide !== o.hide) { o.hide = hide; o.el.classList.toggle('is-hidden', hide); }
      if (out !== o.out) { o.out = out; o.tw = 0; o.el.classList.toggle('is-out', out); }
      if (is !== o.is) { o.is = is; o.tw = 0; o.el.classList.toggle('is-near', is); }
      if (hide) continue;
      o.s = out || o.veiled ? 26 : s;
      o.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      o.el.style.setProperty('--s', `${o.s.toFixed(1)}px`);
      o.ang = ang;
      if (out) o.el.style.setProperty('--a', `${ang.toFixed(3)}rad`);
      if (text) { const t = km(Math.max(0, o.d - o.r)); if (t !== o.t) { o.t = t; o.far.textContent = t; } }
    }
    if (text) clearTags();
    // the sight: what is about to be shot at, or, with nothing there, where it would go
    // (with the mouse it is where that points, and there is no other cursor: but over a key of the
    // page's, that has the cursor there, and there is no sight)
    const mine = pointed(), aimOn = mode === 'hand' && (fight.on ? !fight.down && !fight.free && !loading() : !shown) && !(yoke.over && mine > 0.5) ? 1 : 0;
    if (aimOn !== sight.k) { sight.k = aimOn; sight.classList.toggle('is-on', !!aimOn); }
    if (aimOn) {
      heading(F);
      // (so far off, for the mouse, that it is right where that is)
      project(b.copy(ship.p).addScaledVector(F, mix(90, 700, mine)), a);
      const q = [(a.x * 0.5 + 0.5) * view.w, (0.5 - a.y * 0.5) * view.h];
      // (it goes to the target, and closes on it)
      const L = gun.lock, k = damp(L || mine > 0.5 ? 17 : 9, dt);
      if (L) project(L.p, b);
      let near1 = L && b.z > 0, x = near1 ? (b.x * 0.5 + 0.5) * view.w - q[0] : 0, y = near1 ? (0.5 - b.y * 0.5) * view.h - q[1] : 0;
      // (with the mouse, only to one close to where that points: else nothing would say where that
      // is. One of a fight's, farther off, has its own frame lit)
      sight.on = !!near1 && (mine < 0.5 || Math.hypot(x, y) < (sight.on ? 0.125 : 0.095) * view.h);
      if (!sight.on) { near1 = false; x = y = 0; }
      gun.off.x += (x - gun.off.x) * k;
      gun.off.y += (y - gun.off.y) * k;
      gun.fit += ((near1 ? clamp(((L.r * view.h) / tanV(lens.fov) / b.z) * 1.1, 28, 54) : 0) - gun.fit) * k;
      q[0] += gun.off.x;
      q[1] += gun.off.y;
      sight.fit = gun.fit;
      sight.mine = mine;
      sight.at = q;
      sight.firstElementChild.style.transform = `translate3d(${q[0].toFixed(1)}px, ${q[1].toFixed(1)}px, 0)`;
    }
  }


  // ---------- the end of the map ----------
  // Off the contact, behind it, there is a place nobody governs (flight-arena.js). Over its edge
  // the page is left altogether: the screen is a fight's (flight-duel.js), the guide has a life
  // to lose, and those in there hunt it as it does them. All of them down, the place is under
  // control again; its own life gone, it is back where the page begins, as it was made, and has
  // everything still to find. Who has had enough goes, and keeps what he had.
  //   on: in there    down: hit for the last time    free: it is won, and he may go
  //   dark: on the way back to the start    left: just out of there: till he is clear of it
  const arena = space.arena, giants = space.giants;
  let den = arena, G9 = arena.G; // (whose place he is in: theirs, or that of the two past the edge of the map)
  const fight = {
    on: false, wild: false, down: false, free: false, dark: false, left: false, won: false, k: 0, t: 0, u: 0, side: 1, slow: 0, rate: 1, slip: 0, side1: 1, leapt: -9, leaps: 0, taught: 0, sharp: 0, over: new V3(), reap: { t: 9, been: new Set() }, cred: new Set(), falls: 0, run: 0, ran: -99, booms: [], hurt: new THREE.Vector4(), low: 0, beat: 0, best: 0, back: null, lost: 0,
    warn: () => { const n = carried(); return fight.won ? 'Entre para lutar de novo' : n ? [`Zona sem controle: se o robô cair, perde ${n > 1 ? `as ${n} melhorias` : 'a melhoria'}. Entre para lutar`, `Se cair lá dentro, perde ${n > 1 ? 'as melhorias' : 'a melhoria'}`] : ['Zona sem controle: sem nenhuma melhoria, o robô não aguenta lá dentro', 'Sem melhorias, o robô não aguenta lá dentro']; },
    duel: createDuel({ space, host: document.body, hear, on: { exit: () => quit(), back: () => quit(), again: () => { if (fight.free) enterFight(); } } }),
  };
  try { fight.best = +localStorage.getItem('abissal_arena') || 0; fight.won = sessionStorage.getItem('abissal_arena') === '1'; } catch (e) { /* private mode */ }
  if (fight.won) arena.calm = true;
  // (what there is to shoot at)
  const prey = () => (fight.on ? den.foes : space.rocks);
  const zoneFrom = () => { if (!zoneFrom.p) zoneFrom.p = chart.at(11); return zoneFrom.p.p; };
  const minutes = (t) => { const m = Math.floor(t / 60), q = Math.floor(t % 60); return m ? `${m}min ${String(q).padStart(2, '0')}s` : `${q}s`; };
  // (the one it is after: what it would shoot at, or whoever is the nearest to where it looks)
  function quarry() {
    if (gun.lock && gun.lock.foe && !gun.lock.gone) return gun.lock;
    let n = null, best = 0.85;
    aim(ship.yaw, ship.pitch, b);
    for (const f of den.foes) {
      if (f.gone || f.k < 0.5) continue;
      const d = c.subVectors(f.p, ship.p).length(), off = Math.acos(clamp(c.dot(b) / Math.max(d, 1), -1, 1)), k = off + d / 1700;
      if (d < 700 && off < 0.85 && k < best) { best = k; n = f; }
    }
    return n;
  }
  const slowly = (rate, t) => { fight.rate = rate; fight.slow = t; };
  // (a blow that lands: all of it stops for as long as an eye takes to see that; not over what is slow already)
  const halts = (t) => { if (!(fight.slow > 0) && !(nova.stop > 0)) slowly(0.05, t); };
  const buzz = (n) => { if (coarse.matches && navigator.vibrate) try { navigator.vibrate(n); } catch (e) { /* not here */ } };
  const dips = (k, t) => { const snd = window.abissalAudio; if (snd && snd.dip) snd.dip(k, t); };
  function enterFight() {
    den = arena;
    G9 = arena.G;
    Object.assign(D9, { G: G9, foes: den.foes, pods: den.pods });
    fight.duel.as(null);
    Object.assign(fight, { on: true, down: false, free: false, t: 0, low: 0, slip: 0 });
    fight.over.set(0, 0, 0);
    controls.dashes(true);
    fight.hurt.set(0, 0, 0, 0);
    document.documentElement.classList.add('is-duel');
    controls.offer(null);
    note = null;
    gun.lock = null;
    fight.duel.end('');
    arena.begin(carried(), fight.falls);
  }
  // (out of there: by itself, back to the contact)
  function leaveFight(home = true) {
    Object.assign(fight, { on: false, down: false, free: false, left: true });
    controls.dashes(got('thrust'));
    fight.duel.end('');
    document.documentElement.classList.remove('is-duel');
    arena.end(fight.won ? 'calm' : 'none');
    gun.lock = null;
    aid.t = 0;
    if (home && mode === 'hand') land(chart.at(11));
  }
  function quit() {
    if (!fight.on || fight.down) return;
    if (fight.wild) { leaveWild(); land(beyond.from || out.start); controls.live.textContent = 'De volta ao mapa.'; return; }
    const kept = !fight.free && carried() > 0;
    leaveFight();
    controls.live.textContent = kept ? 'Você saiu da zona. As melhorias continuam no robô.' : 'Você saiu da zona.';
  }
  // Over its edge, either way.
  function stepEdge(dt) {
    if (stepBeyond(dt)) return;
    const d = a.subVectors(ship.p, ARENA.c).length();
    if (!fight.on) {
      if (d > ARENA.r + 50) fight.left = false;
      // (come near by hand: told what it is, before it is in there)
      if (d > ARENA.r + 1500 * WIDE) fight.told = false; else if (!fight.told && !fight.left && !course && d < ARENA.r + 1000 && !note) { fight.told = true; const t = fight.warn(); note = { t, till: clock + 7 }; }
      if (d < ARENA.r - 8 && !fight.left && !course && !pass && !weather.taking && !relics.taking) { arena.rippleNet(ship.p); enterFight(); }
      return;
    }
    fight.slip = Math.max(0, fight.slip - dt);
    stepSlide(dt);
    if (fight.u > 0.1) { ship.p.addScaledVector(F, fight.u * dt).addScaledVector(U, -9 * fight.t * dt); fight.u *= 1 - damp(1.1, dt); }
    if (fight.free) { if (d > ARENA.r + 40) leaveFight(false); return; }
    // (as far as it goes)
    if (d > ARENA.r - 14) {
      a.divideScalar(d);
      ship.p.copy(ARENA.c).addScaledVector(a, ARENA.r - 14);
      const o = ship.v.dot(a);
      if (o > 0) ship.v.addScaledVector(a, -1.4 * o);
      if (o > 60) { arena.rippleNet(ship.p); shake = Math.max(shake, 0.3); sfx('shield', { rate: 0.8 }); }
    }
    // (what is solid in there: round it; and into it, at a price)
    const W = arena.solid(ship.p, 1.8, a, false, 46);
    if (W) {
      const o = ship.v.dot(a);
      if (o < 0) ship.v.addScaledVector(a, -1.25 * o);
      if (o < -70) { arena.hurt(5, c.copy(ship.p).addScaledVector(a, -3), 'wall'); ship.speed *= 0.6; pace1.speed = 0; body.v.give += 3; sfx('land'); }
    }
  }
  // ---------- past the edge of the map ----------
  // Off the road it goes as far as he likes. Well off it there are two at war (flight-wild.js),
  // and he is one more thing in their way: hunted from there on, till he is back where they do not
  // follow, or down; and then it is in the last place he was at that it goes on, with all it had.
  //   off: how far off the road it is, on: the nearest of that    from: the last place it was at
  const beyond = { off: 0, on: new V3(), from: null, told: false, told1: new Set(), air: 0, t: 0, near: 1e9 };
  // How far that is off all there is on the map: the road, and the turns off it.
  const st1 = new V3(), st2 = new V3(), st3 = new V3();
  function astray(p, o) {
    let off = 1e9;
    const along = (m, n) => {
      st1.subVectors(n, m);
      st3.copy(m).addScaledVector(st1, clamp01(st2.subVectors(p, m).dot(st1) / st1.lengthSq()));
      const d = st3.distanceTo(p);
      if (d < off) { off = d; if (o) o.copy(st3); }
    };
    for (let i = 0; i < road.length - 1; i++) along(road[i], road[i + 1]);
    for (const Z of weather.zones) along(Z.from, Z.c);
    along(START.p, TRACK.rings[0].p);
    for (let i = 0; i < TRACK.line.length - 8; i += 8) along(TRACK.line[i], TRACK.line[i + 8]);
    along(zoneFrom(), ARENA.c);
    // (that one is a place of its own size: it is from its edge that it is counted)
    const d1 = Math.max(0, p.distanceTo(ARENA.c) - ARENA.r + 1500);
    if (d1 < off) { off = d1; if (o) o.copy(ARENA.c); }
    return off;
  }
  // Where they are at it: ahead, or as good as, and a long way from everything.
  function setWar() {
    const o = new V3(), p = new V3(), at = new V3(), home = new V3();
    let best = 1e9;
    for (const dy of [0, 0.35, -0.35, 0.75, -0.75, 1.25, -1.25, 1.9, -1.9]) {
      aim(ship.yaw + dy, clamp(ship.pitch, -0.3, 0.3), b);
      for (let d = 4600; d < 17000; d += 400) {
        const k = d * (1 + 0.35 * Math.abs(dy));
        if (k >= best) break;
        if (astray(p.copy(ship.p).addScaledVector(b, d), o) < WILD.at) continue;
        best = k;
        at.copy(p);
        home.subVectors(o, p);
        break;
      }
    }
    if (best < 1e9) giants.place(at, home);
  }
  // (true: he is hunted, and there is nothing else to see to)
  function stepBeyond(dt) {
    const B = beyond, T = giants.T;
    if (!fight.on) {
      if (B.off < 1300) { const o = out.near && !out.near.ship ? out.near : chart.nearest(ship.p); if (o) B.from = o; }
      if (!giants.asked && born >= 1 && !tour.on && (B.off > 700 || out.t > 9)) giants.prepare(space.renderer, space.camera);
      if (giants.ready && (B.t -= dt) < 0 && !T.next) {
        B.t = 0.5;
        const d = T.at ? a.subVectors(T.at, ship.p).length() : 1e9, on = d < 1e9 ? a.dot(aim(ship.yaw, ship.pitch, b)) / d : -1;
        // (not where he is off to, and he does not see it from here: somewhere else, then)
        if (d > 11000 || (B.off > 1500 && d > 4600 && on < 0.35 && b.dot(c.subVectors(ship.p, B.on)) > 0)) setWar();
      }
      if (B.off < 1900) B.told = false; else if (!B.told && B.off > WILD.rim && !course) { B.told = true; note = { t: ['Você está saindo do mapa. Daqui em diante, por sua conta e risco', 'Saindo do mapa: por sua conta e risco'], till: clock + 6 }; sfx('foe-load', { gain: 0.8, rate: 0.8 }); }
      B.near = giants.ready && T.at && T.k > 0.4 ? giants.near(ship.p) : 1e9;
      if (T.at && giants.ready && !course && !pass && !weather.taking && !relics.taking && nova.k < 0.02 && giants.near(ship.p) < 7400 && (B.off > WILD.deep || (B.off > WILD.back + 250 && B.near < 1500))) { enterWild(); return true; }
      return false;
    }
    if (!fight.wild) return false;
    fight.slip = Math.max(0, fight.slip - dt);
    stepSlide(dt);
    if (fight.u > 0.1) { ship.p.addScaledVector(F, fight.u * dt).addScaledVector(U, -9 * fight.t * dt); fight.u *= 1 - damp(1.1, dt); }
    const W = giants.solid(ship.p, 2.2, a);
    if (W) {
      const o = ship.v.dot(a);
      if (o < 0) ship.v.addScaledVector(a, -1.25 * o);
      if (giants.hurt(9, c.copy(ship.p).addScaledVector(a, -3), 'wall')) { ship.v.addScaledVector(a, 90); ship.speed *= 0.7; pace1.speed = 0; body.v.give += 4; sfx('land', { rate: 0.8 }); }
    }
    if (!fight.down && B.off < WILD.back && !giants.striking) {
      leaveWild();
      note = { t: ['De volta ao mapa: aqui o robô está a salvo', 'De volta ao mapa'], till: clock + 5 };
      sfx('duel-clear');
      controls.live.textContent = 'De volta ao mapa.';
    }
    return true;
  }
  function enterWild() {
    den = giants;
    G9 = giants.G;
    Object.assign(D9, { G: G9, foes: den.foes, pods: den.pods });
    Object.assign(fight, { on: true, wild: true, down: false, free: false, t: 0, low: 0, slip: 0 });
    fight.over.set(0, 0, 0);
    fight.hurt.set(0, 0, 0, 0);
    controls.dashes(true);
    document.documentElement.classList.add('is-duel', 'is-wild');
    controls.offer(null);
    note = null;
    gun.lock = null;
    fight.duel.end('');
    giants.begin();
    fight.duel.as(G9.name);
    choose(out.here || beyond.from);
  }
  function leaveWild() {
    Object.assign(fight, { on: false, wild: false, down: false });
    controls.dashes(got('thrust'));
    document.documentElement.classList.remove('is-duel', 'is-wild');
    giants.end();
    gun.lock = null;
    aid.t = 0;
    choose(out.here || beyond.from);
  }
  const A1 = { on: false, p: ship.p, v: ship.v, F: R0.F, R: new V3(), U: new V3(), aim: way1, spec: null, learn: false, guard: false, armour: false, soft: false, dash: false, slip: false, leap: 0, nova: space.nova, air: 0, hurt: fight.hurt };
  function arena1() {
    A1.on = roams() || (s > 9.6 && !abroad());
    if (mode !== 'hand' || tour.on) A1.p = lens.p; else A1.p = ship.p;
    A1.R.copy(R0.R);
    A1.U.copy(R0.U);
    A1.guard = got('guard');
    A1.armour = grown('gen');
    A1.soft = soft;
    A1.dash = gifts.dash < 0.7 || (fight.slip > 0 && got('thrust'));
    A1.slip = fight.slip > 0;
    A1.spec = gun.spec >= 1 ? gun.lock : null;
    A1.learn = grown('neural');
    if (A1.spec && fight.on) credit('search', '<b>Especificação pronta</b> alvo definido, mais dano');
    A1.leap = fight.leaps;
    A1.air = Math.max(fight.k * (fight.wild ? 0.8 : 1), beyond.air);
    return A1;
  }
  function stepFight(dt, real) {
    const f = fight;
    // (made on the way there: by the end of the page, or anywhere near)
    if (!arena.asked && (s > 8 || (mode === 'hand' && ship.p.distanceTo(ARENA.c) < ARENA.r + 5000)) && born >= 1) arena.prepare(space.renderer, space.camera);
    f.k += ((f.on ? 1 : 0) - f.k) * damp(3, real);
    beyond.air += ((mode === 'hand' && !pass && !tour.on ? 0.42 * ramp(beyond.off, WILD.rim - 300, WILD.deep) : 0) - beyond.air) * damp(1.6, real);
    if (beyond.air < 1e-3) beyond.air = 0;
    if (f.k < 1e-3) f.k = 0;
    f.t += real;
    const H = f.hurt, low = f.on && !f.free && !f.down ? 1 - ramp(G9.life / G9.max, 0.12, 0.36) : 0;
    H.z *= 1 - damp(3.6, real);
    H.w += (low - H.w) * damp(4, real);
    if (low > 0.3 && (f.beat -= real) < 0) { f.beat = mix(1.05, 0.72, low); H.w = Math.min(1.35, H.w + 0.45); sfx('low-life', { gain: 0.5 + 0.5 * low }); }
    for (let i = f.booms.length - 1; i >= 0; i--) if ((f.booms[i].t -= dt) < 0) {
      const B = f.booms.splice(i, 1)[0];
      space.shots.burst(B.p, B.v, B.r, 1);
      from1('rock-break', B.p, 1, 0.75 + 0.3 * Math.random());
      shake = Math.max(shake, 0.6);
    }
    const snd = window.abissalAudio;
    if (snd && snd.grim) snd.grim(f.down ? 1 : 0.8 * low); // (near the end of him all else is heard from far off)
    if (snd && snd.fight) snd.fight(f.on && !f.down && !f.free ? (G9.state === 'boss' ? 1 : 0.7) : 0);
    // how it ends
    if (f.down) {
      if (!f.dark && f.t > 1.5) { f.dark = true; f.lost = f.wild ? 0 : carried(); f.duel.dark(true); if (f.wild) f.duel.end('lost', 'Robô abatido', `Fora do mapa ninguém aguenta muito tempo. O robô volta para a última parada, ${(beyond.from || chart.places[0]).name}${carried() ? ', com as melhorias que tinha' : ''}.`); else f.duel.end('lost', 'Robô abatido', f.lost ? `${f.lost > 1 ? `Você perdeu as ${f.lost} melhorias. Elas voltaram` : 'Você perdeu a melhoria. Ela voltou'} para a galáxia. O robô recomeça do início.` : 'Sem melhorias, não dá para passar. Junte os sinais de IA pela galáxia e volte mais forte.'); }
      if (f.dark && f.t > 2.7) toStart();
    } else if (f.dark && f.back !== null) {
      f.back += real;
      if (coming && coming.t < 0 && f.back > 3.2) coming.go = true;
      if (f.back > 3.4) { f.dark = false; f.back = null; f.duel.dark(false); f.duel.end(''); f.wild = false; document.documentElement.classList.remove('is-duel', 'is-wild'); }
    }
    if (f.on && G9.state === 'won' && !f.free) {
      if (f.t > 2.6 && !f.calmed) { f.calmed = true; arena.settle(); sfx('duel-win'); }
      if (f.t > 4.2) {
        f.free = f.won = true;
        const first1 = !f.best, best = first1 || G9.clock < f.best;
        if (best) f.best = G9.clock;
        try { sessionStorage.setItem('abissal_arena', '1'); localStorage.setItem('abissal_arena', f.best.toFixed(1)); } catch (e) { /* private mode */ }
        f.duel.end('won', 'Zona sob controle', 'O Agente Zero caiu e a estação voltou a responder.', [['Seu tempo', minutes(G9.clock)], [best && !first1 ? 'Novo recorde' : 'Melhor tempo', minutes(f.best)], ['Vida restante', `${Math.ceil(G9.life)}%`]]);
        controls.live.textContent = 'Zona sob controle. Você venceu o Agente Zero.';
      }
    }
  }
  // Back where the page begins, as it was made. (Or, brought down past the edge of the map, in the
  // last place it was at, as it was.)
  function toStart() {
    const n = fight.lost, H = document.documentElement.classList, wild = fight.wild, to = (wild && beyond.from) || chart.places[0];
    Object.assign(fight, { on: false, down: false, back: 0, left: false });
    if (wild) {
      // (out there it loses nothing but the way)
      controls.dashes(got('thrust'));
      giants.end();
    } else {
      fight.falls++;
      controls.dashes(false);
      arena.end(fight.won ? 'calm' : 'none');
      bay.list = [...gifts.has, ...evo.has, ...(nova.has ? ['core'] : [])];
      bay.n = 0;
      fight.hush = true;
      if (bay.list.length) shedAll();
      fight.hush = bay.done = false;
    }
    Object.assign(nova, { k: 0, full: 0, go: 99, off: 0, off0: 0, u: 0 });
    fight.hurt.set(0, 0, 0, 0);
    fight.k = beyond.air = beyond.off = 0;
    beyond.told = false;
    course = pass = null;
    fight.u = shake = 0;
    note = null;
    H.add('is-coming', 'is-nearing');
    out.here = null;
    sync(to);
    landed();
    hold3();
    controls.live.textContent = wild ? `O robô caiu e voltou para a última parada, ${to.name}, com o que já tinha.` : n ? 'O robô caiu, voltou ao início e perdeu as melhorias.' : 'O robô caiu e voltou ao início. Sem melhorias, não dá para passar pela zona sem controle.';
  }
  // On the screen: what the fight says of itself.
  const on4 = new V3();
  // What each step of the career does in there is said once a fight, as it does it for the first time
  // (but never over what he has to be told to stay alive).
  function credit(key, html) {
    if (!fight.on || fight.down || fight.cred.has(key) || (key !== 'guard' && (fight.duel.busy() || G9.threats.length))) return;
    fight.cred.add(key);
    fight.duel.tip(html, 2.6);
  }
  // What the storm taught: who sent the blow he has just got out of has it back.
  function answer(f) {
    if (!f || f.gone) return;
    const way = on4.subVectors(f.p, ship.p), far = way.length();
    if (far > 620) return;
    way.divideScalar(far || 1);
    weather.bolt(ship.p, f.p.clone(), { wide: 0.12, rough: 0.12, his: 1, life: 0.42, k: 1.2, forks: low ? 1 : 3, tie: ship.p });
    guide.zap = 1;
    sfx('zap', { rate: 0.82 });
    den.wound(f, 30 * Math.sqrt(G9.tough), f.p.clone(), way.clone(), 'arc');
    credit('neural', '<b>Mentoria</b> golpe lido, raio de volta');
  }
  // Its wings, thrown open as it rolls: a ring of them goes out from it, and whoever that
  // reaches is cut, once.
  const REAP = { T: 0.34, r: 215, hard: 30 };
  function stepReap(dt) {
    const Q = fight.reap;
    guide.slash = (guide.slash || 0) * (1 - damp(3.6, dt));
    if (Q.t > REAP.T) return;
    if (Q.t === 0) relics.ring(ship.p, aim(ship.yaw, ship.pitch, on4).clone(), ship.v, 5, REAP.r, 0.42);
    Q.t += dt;
    const R = REAP.r * (1 - Math.pow(1 - clamp01(Q.t / REAP.T), 2.4));
    for (const f of den.foes) {
      if (f.gone || Q.been.has(f) || (f.kind === 'boss' && G9.link > 0) || f.p.distanceTo(ship.p) > R + f.r) continue;
      Q.been.add(f);
      const way = on4.subVectors(f.p, ship.p).normalize().clone();
      if (den.wound(f, REAP.hard * Math.sqrt(G9.tough), f.p.clone().addScaledVector(way, -f.r * 0.6), way, 'cut') !== undefined) { sfx('foe-crit', { rate: 1.25 }); credit('wings', '<b>Reescrita em Flutter</b> as asas cortaram quem estava perto'); }
    }
  }
  const D9 = { on: false, G: G9, foes: arena.foes, pods: arena.pods, at: ship.p, R: A1.R, U: A1.U, w: 0, h: 0, tan: 1, project, lock: null, sight: null, touch: false };
  function showFight(dt) {
    guide.blow.on = fight.on && !fight.down;
    guide.blow.worn = guide.blow.on && !fight.free ? clamp01((30 - G9.life) / 25) : 0;
    Object.assign(D9, { on: fight.on || fight.dark, slip: fight.slip > 0, keys: fight.leaps < 6, w: view.w, h: view.h, tan: tanV(lens.fov), lock: gun.lock, spec: gun.spec, sight: sight.k ? sight.at : null, touch: coarse.matches });
    if (fight.on) stepReap(dt); else guide.slash = 0;
    fight.duel.step(dt, D9);
  }
  const tips = () => (coarse.matches ? ['Arraste para voar', 'botões para atirar e esquivar', ...(got('core') ? ['segure o núcleo'] : [])] : ['<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> voa', '<kbd>Clique</kbd> ou <kbd>Espaço</kbd> atira', '<kbd>Shift</kbd> turbo', '<kbd>Q</kbd><kbd>E</kbd> esquiva', ...(got('core') ? ['segure <kbd>Botão direito</kbd> super ataque'] : [])]).join(' · ');
  Object.assign(arena.on, {
    start() {
      const n = carried();
      fight.cred.clear();
      Object.assign(gifts, { two: 0, charge: 2 });
      fight.duel.call('Zona sem controle', fight.won ? 'Eles voltaram. Derrube todos de novo.' : `Agentes de IA que ninguém governa. ${n ? `Se o robô cair, perde ${n > 1 ? `as ${n} melhorias` : 'a melhoria'} e volta ao início.` : 'Sem melhorias, o robô está fraco demais para eles.'}`, 4.2, 'foe');
      fight.duel.tip(tips(), 13);
      sfx('duel-in');
      controls.live.textContent = 'Zona sem controle. Elimine os agentes fora de controle. Esc para sair.';
    },
    wave(i, n) { if (G9.none) fight.duel.call('Fraco demais', 'Seus tiros quase não marcam a armadura deles.', 2.6, 'foe'); else fight.duel.call(`Onda ${i + 1}`, `${n} agentes fora de controle`, 1.7); sfx('duel-wave'); },
    clear() { sfx('duel-clear'); },
    // (it puts itself together before him; and only then is it named)
    boss() { sfx('duel-boss', { gain: 0.6 }); shake = Math.max(shake, 0.4); },
    lock(f, i, p) { from1('duel-lock', p, 1, 0.8 + 0.022 * i); shake = Math.max(shake, 0.10 + 0.012 * i); },
    roar() { fight.duel.call('Agente Zero', 'É ele que comanda os outros. Atire quando o peito abrir.', 2.8, 'foe'); sfx('duel-boss'); shake = Math.max(shake, 1); slowly(0.5, 0.3); },
    phase(i) { sfx('duel-boss', { rate: 1.15 }); shake = Math.max(shake, 0.9); slowly(0.35, 0.45); if (i > 1) fight.duel.call('Sem armadura', 'Agora ele usa tudo o que tem.', 2, 'foe'); },
    link(n) { fight.duel.call('Escudo ligado', `Destrua os ${n} retransmissores que alimentam o Agente Zero.`, 2.2, 'foe'); },
    unlink(f) { from1('duel-bare', f.p, 1); sfx('foe-die'); shake = Math.max(shake, 0.8); slowly(0.4, 0.4); fight.duel.tip('<b>Escudo desligado</b> ataque agora', 2.6); },
    slam(f) { from1('foe-die', f.p, 1, 0.7); shake = Math.max(shake, 1); slowly(0.4, 0.4); fight.duel.tip('<b>Ele bateu</b> ataque agora', 2.6); },
    shock(f) { from1('foe-beam', f.p, 1, 0.8); shake = Math.max(shake, 0.7); },
    throw(W) { from1('dash', W.p, 0.9, 0.72); },
    blade(W) { from1('foe-die', W.p, 0.5, 1.5); },
    bump(f, n) { from1('land', f.p, clamp(n / 200, 0.3, 1), f.kind === 'boss' ? 0.6 : 1); shake = Math.max(shake, clamp((n / 260) * (60 / (60 + f.p.distanceTo(ship.p))), 0, 0.5)); },
    tell(f) { if (f.act === 'ram' && !fight.rams) { fight.rams = true; fight.duel.tip('<b>Investida</b> desvie e faça ele bater', 3.2); } from1(f.kind === 'boss' ? 'foe-load' : 'foe-tell', f.p, f.kind === 'boss' ? 1 : 0.8, f.kind === 'guard' ? 0.8 : 1); },
    shot(f) { from1('foe-shot', f.p, f.kind === 'boss' ? 1 : 0.75, f.kind === 'boss' ? 0.72 : f.kind === 'guard' ? 0.62 : f.kind === 'hunter' ? 0.9 : 1.06); },
    beam(f) { from1('foe-beam', f.p, 1); shake = Math.max(shake, 0.5); },
    ram(f) { from1('dash', f.p, 1, 0.7); },
    bare(f) { from1('duel-bare', f.p, 1); },
    dodge(f) { from1('dash', f.p, 0.35, 1.5); },
    // (the less there is left of it, the higher it rings)
    hit(f, p, n, how) { const full = how === 'bare' || n > 25; fight.duel.landed(full); from1(how === 'wall' ? 'shield' : full ? 'foe-crit' : 'foe-hit', p, 0.85, (f.kind === 'boss' ? 0.8 : 1) * (1 + 0.42 * (1 - clamp01(f.hp / (f.max || 1))))); },
    kill(f, last) {
      // (it stops, it is marked, and what is next to it is heard less; the last of them goes slowly)
      const small = f.kind !== 'boss';
      fight.duel.felled(f.p, f.K.tall, last || !small);
      if (last) { slowly(0.2, 0.75); swing.fov += 46; body.v.give += 4; } else if (small) halts(f.kind === 'scout' ? 0.055 : 0.085);
      dips(last ? 0.75 : 0.45, last ? 0.7 : 0.16);
      buzz(last ? [30, 40, 60] : 24);
      sfx('foe-down', { gain: last ? 1 : 0.8, rate: last ? 0.75 : 1 + 0.12 * Math.min(4, fight.run) });
      fight.run = clock - fight.ran < 5 ? fight.run + 1 : 0;
      fight.ran = clock;
      if (fight.run > 0 && small && !last) fight.duel.streak(fight.run + 1);
      shake = Math.max(shake, clamp(26 / (12 + f.p.distanceTo(ship.p) * 0.16), 0, 1));
      from1('foe-die', f.p, 1, f.kind === 'scout' ? 1.15 : f.kind === 'guard' ? 0.85 : 1);
      if (f.kind === 'boss') for (let i = 0; i < 9; i++) fight.booms.push({ t: 0.12 + i * 0.2, p: on4.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(34).add(f.p).clone(), v: f.v.clone().multiplyScalar(0.4), r: 4 + 5 * Math.random() });
    },
    hurt(n, from, kind) {
      const l = on4.subVectors(from, ship.p).normalize(), x = l.dot(R0.R), y = l.dot(R0.U), q = Math.hypot(x, y) || 1;
      fight.hurt.set(x / q, y / q, clamp(0.45 + n / 26, 0.45, 1.1), fight.hurt.w);
      fight.duel.blow(Math.atan2(-y, x), n);
      shake = Math.max(shake, clamp(0.35 + n / 28, 0, 1.1));
      Object.assign(guide.blow, { n: guide.blow.n + 1, x, y, z: -l.dot(aim(ship.yaw, ship.pitch, b)), k: clamp(n / 20, 0.2, 1) }); // (and on its own body: avatar-hit.js)
      guide.bump = 1;
      body.v.give += 3 + n * 0.12;
      body.v.roll += (x > 0 ? 1 : -1) * (3 + n * 0.16);
      fight.sharp = 0;
      if (kind === 'ram' || kind === 'blow') { boostT = 0; ship.speed *= 0.5; pace1.speed = 0; }
      if (n > 9) halts(n > 18 ? 0.09 : 0.05);
      dips(clamp(0.25 + n / 40, 0.3, 0.75), 0.18);
      buzz(clamp(Math.round(18 + n * 1.6), 20, 70));
      sfx('hurt', { gain: clamp(0.6 + n / 40, 0.6, 1), rate: 0.95 + 0.1 * Math.random() });
    },
    // (just in time: all of it slows for a moment, and what he fires then is worth more)
    // (and it can go again at once; before that, it only gets by, and is there again a little sooner)
    evade(from, sharp, by) {
      // (with nothing of what there is to be had he gets by, and that is all: his thruster needs its time)
      if (G9.none) { fight.sharp = 0; return; }
      if (!sharp) { fight.sharp = 0; gifts.rest = Math.min(gifts.rest, 0.62); return; }
      fight.sharp++;
      gifts.rest = Math.min(gifts.rest, 0.5);
      if (got('chain')) gifts.charge = 2; // (and what he has that has to load is loaded)
      if (grown('neural')) answer(by || den.foes.reduce((p, o) => (o.gone || o.kind === 'relay' || (p && p.p.distanceTo(from) < o.p.distanceTo(from)) ? p : o), null));
      slowly(0.36, 0.46);
      fight.duel.tip(fight.sharp > 1 ? `<b>Esquiva perfeita ×${fight.sharp}</b> tiros mais fortes` : '<b>Esquiva perfeita</b> tiros mais fortes', 1.5);
      sfx('duel-dodge', { rate: 0.7 * (1 + 0.06 * Math.min(6, fight.sharp - 1)) });
      buzz(16);
      guide.gift = Math.max(guide.gift || 0, 0.5);
    },
    // (it is time: heard, and seen round him; and the first few times, all of it waits for him)
    now(o) {
      sfx('duel-now');
      if (fight.taught > 2 || gifts.rest > 0.1) return;
      fight.taught++;
      slowly(0.2, 1.1);
      fight.duel.tip(coarse.matches ? '<b>Agora!</b> toque no botão de esquiva' : '<b>Agora!</b> <kbd>Q</kbd> ou <kbd>E</kbd> para esquivar', 2.2);
    },
    dive(f) { from1('dash', f.p, 1, 0.8); },
    spent(f) { from1('duel-bare', f.p, 0.8, 1.15); if (!fight.spents) { fight.spents = true; fight.duel.tip('<b>Ele passou direto</b> atire enquanto está aberto', 2.4); } },
    held() { slowly(0.35, 0.7); fight.duel.tip(coarse.matches ? '<b>Vida crítica</b> voe até uma doca de reparo' : '<b>Vida crítica</b> siga a marca verde até uma doca de reparo', 4.5); shake = 1.3; sfx('low-life'); },
    mend(o) { from1('duel-mend', o.c, 1); shake = Math.max(shake, 0.25); },
    guard(from) { relics.guard(on4.subVectors(from, ship.p).normalize()); sfx('shield', { rate: 1.12 }); gifts.guard = 0; guide.ward = 1; body.v.give += 2.6; credit('guard', '<b>Governança técnica</b> o escudo segurou o golpe'); },
    near(B) { from1('foe-by', B.p, 0.8, 0.9 + 0.25 * Math.random()); },
    knock(f, w) { ship.v.addScaledVector(w, f.kind === 'boss' ? 150 : 60); },
    gain(n) { if (n > 0) { fight.duel.gained(); guide.gift = Math.max(guide.gift || 0, 0.6); sfx('duel-life'); } },
    won() { fight.duel.hush(); fight.t = 0; fight.calmed = false; slowly(0.22, 1.7); flash = Math.max(flash, 0.12); shake = 1.6; sfx('nova', { rate: 0.8 }); },
    lost() {
      fight.duel.hush();
      Object.assign(fight, { down: true, t: 0, side: Math.random() < 0.5 ? -1 : 1, u: 34 });
      gun.by.clear();
      nova.by.clear();
      slowly(0.3, 1.5);
      shake = 1.5;
      sfx('duel-lose');
    },
  });

  // The two past the edge of the map: what a blow is to him is the same, whoever it is from.
  const its = (f) => `${f.she ? 'A' : 'O'} ${f.name}`;
  const from2 = (id, p, k = 1, rate = 1, far = 2600) => { const q = k * clamp(1.08 - p.distanceTo(ship.p) / far, 0, 1); if (q > 0.03) sfx(id, { gain: q, rate }); }, by2 = (p, k, far) => { shake = Math.max(shake, k * clamp01(1 - p.distanceTo(ship.p) / far)); };
  {
    const { hurt, evade, now, guard, near: by1, lost: down1, hit } = arena.on;
    Object.assign(giants.on, {
      hurt, evade, now, guard, hit, near: by1, lost: down1,
      start(f) {
        fight.cred.clear();
        Object.assign(gifts, { two: 0, charge: 2 });
        fight.duel.call('Fora do mapa', `${its(f)} viu o robô. Fuja.`, 3.4, 'foe');
        fight.duel.tip(coarse.matches ? 'Siga a marca para voltar ao mapa' : 'Siga a marca para voltar ao mapa · <kbd>Q</kbd><kbd>E</kbd> esquiva · <kbd>Shift</kbd> turbo', 11);
        sfx('duel-in');
        controls.live.textContent = `Fora do mapa. ${its(f)} está atrás do robô. Volte para a rota, ou Esc para voltar.`;
      },
      // (the ship: gone through; heard and felt as far as it is seen)
      fall(f, p) {
        from2('giant-fall', p, 1, 1, 9000);
        by2(p, 2.0, 6000);
        if (fight.wild && !fight.down && p.distanceTo(ship.p) < 4200) slowly(0.4, 0.55);
      },
      back(f) { fight.duel.call(f.name, 'Voltou do escuro, atrás do robô.', 2.4, 'foe'); controls.live.textContent = `${its(f)} voltou e está atrás do robô.`; },
      roar(f, reels) { from2('giant-roar', f.p, 1, (reels ? 1.15 : 1) * (f.she ? 1.5 : 1), 7000); by2(f.p, 1.1, 5000); if (reels) { slowly(0.4, 0.4); fight.duel.tip(`<b>${f.she ? 'Ela' : 'Ele'} recuou</b> aproveite para fugir`, 3); } },
      tell(f) {
        from2('giant-tell', f.p, 1, f.act === 'beam' ? 1.2 : 1, 4000);
        const how = { beam: '<b>Raio</b> saia da linha de luz', bite: f.she ? '<b>Bote</b> esquive quando ela saltar' : '<b>Mordida</b> esquive quando ele chegar perto', spit: '<b>Rajada</b> esquive antes dos tiros chegarem' }[f.act];
        if (how && !beyond.told1.has(f.act)) { beyond.told1.add(f.act); fight.duel.tip(how, 2.6); }
      },
      beam(f) { from2('foe-beam', f.p, 1, 0.7, 4000); shake = Math.max(shake, 0.7); },
      snap(f, p) { from2('giant-snap', p, 1, 1, 2600); by2(p, 1, 900); },
      shot(f, p) { from2('giant-gun', p, 0.9, 0.9 + 0.2 * Math.random(), 3200); },
      boom(p) { from2('foe-die', p, 0.9, 0.55, 3600); by2(p, 0.8, 1500); },
      knock(f, w) { ship.v.addScaledVector(w, 300); body.v.roll += 10 * fight.side1; body.v.give += 6; shake = Math.max(shake, 1.4); slowly(0.25, 0.35); },
    });
  }

  // ---------- hands ----------
  // (from any area of the page: but not with a scene open over it, a question to answer, or
  // the view on its way elsewhere)
  let clear = false;
  const tied = () => !!(window.avatarGuide && window.avatarGuide.tied && window.avatarGuide.tied());
  const free = () => clear && !shownRound() && !fight.dark && !tied() && (mode === 'auto' || mode === 'hand' || mode === 'wait' || mode === 'home');
  function freeHands() {
    for (const k of Object.keys(key)) key[k] = 0;
    gun.by.clear();
    nova.by.clear();
    grips.clear();
    bound.push = -1;
    hold = null;
    document.documentElement.classList.remove('is-held');
  }
  // The mouse's keys only shoot: what flies it is WASD (and the arrows), and never they. Held, they
  // go on; the right one, with a core to load, loads that. (which of them are down: as whom)
  const grips = new Map();
  const KEYS = { KeyW: 'go', KeyA: 'left', KeyD: 'right', KeyS: 'brake', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', ShiftLeft: 'boost', ShiftRight: 'boost' };
  const typing = (t) => t && t.closest && t.closest('input, textarea, select, [contenteditable]');
  hear(window, 'keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
    if (shownRound()) {
      // (none of them skips it, but on the button for that, come to by the keyboard)
      if (!KEYS[e.code] && !/^(Escape|Enter|Space|Key[EFQ])$/.test(e.code)) return;
      if (/^(Enter|Space)$/.test(e.code) && e.target === tour.skip) return;
      e.preventDefault();
      if (!e.repeat) tour.ask();
      return;
    }
    // (the space bar fires, wherever it is, and does nothing else: not even move the page.
    // A key of the page that has the focus is pressed by it, as ever, unless it is in the air)
    if (e.code === 'Space' && game && clear && (mode === 'hand' || !(e.target.closest && e.target.closest('a, button, summary, video, [role="tab"]')))) {
      e.preventDefault();
      if (!e.repeat && free()) trigger(e.code);
      return;
    }
    if (e.defaultPrevented || !free()) return;
    // (E: into the world it is at; down at the place there is ahead, or back at the one it has
    // come from; and on its way there, once more: not after all)
    if (e.code === 'KeyE') {
      if (fight.on) { e.preventDefault(); if (!e.repeat) sidestep(1); return; }
      if (e.repeat) return;
      if (near >= 0 && api.pinned) { e.preventDefault(); enter(near); } else if (mode === 'hand' && !course) { e.preventDefault(); aid.t = 0; pick(0); land(aid.o); } else if ((mode === 'home' && !landing.late) || (mode === 'hand' && course) || (mode === 'auto' && leg && leg.lit)) { e.preventDefault(); if (mode !== 'hand') takeOff(); else { course = null; say(); } }
      return;
    }
    if (e.code === 'Escape' && aboard()) { takeOff(); return; }
    if (e.code === 'Escape' && fight.on) { quit(); return; }
    if (e.code === 'Escape' && mode === 'hand') { land(out.near && !out.near.ship ? out.near : chart.nearest(ship.p, out.here)); return; }
    if (e.code === 'KeyF') { e.preventDefault(); if (!e.repeat) trigger(e.code); return; }
    if (e.code === 'KeyQ' && dashes()) { e.preventDefault(); if (!e.repeat) { if (fight.on) sidestep(-1); else dash(); } return; }
    const k = KEYS[e.code];
    if (!k) return;
    // (Shift alone is no reason to; and where the page has a scroll of its own, the arrows
    // are for that: over the projects, only those up and down)
    if (mode !== 'hand' && (k === 'boost' || ((!game || long) && (/^Arrow(Up|Down)/.test(e.code) || (/^Arrow/.test(e.code) && !api.pinned))))) return;
    e.preventDefault();
    // (a key still held from before it came down is nobody asking to be off again)
    if (e.repeat && mode !== 'hand') return;
    // (nor is one more push on the way there, as it lands of itself: see stepPush)
    if (k === 'go' && mode !== 'hand' && bound.by) { bound.push = clock; return; }
    if (takeOff()) key[k] = 1;
  });
  hear(window, 'keyup', (e) => { const k = KEYS[e.code]; if (k) key[k] = 0; if (k === 'go') bound.push = -1; letOff(e.code); });
  hear(window, 'blur', freeHands);
  let press = null, stuck = null, freed = -1e4, held = false; // (stuck: the finger on the stick, till it is off the screen; freed: when one that was no tap was)
  // (held: the press under way was a hold, no click)
  // (what has a use of its own, and, till it is in the air, whatever there is to read)
  const USES = 'a, button:not(.mark, .avatar-hit), .project-card, dialog, .sound-gate', FIELDS = `${USES}, input, textarea, select, label, .seat-panel, .topbar`, FORMS = `${FIELDS}, .terminal`, READS = `${USES}, .avatar-hit, input, textarea, select, label, form, .tl-card, .terminal, .seat-panel, .phase, .layer, .level, .proof, p, h1, h2, h3, h4, .topbar, .footer`;
  hear(document, 'pointerdown', (e) => {
    const touch = e.pointerType !== 'mouse';
    if (shownRound()) { if (e.button === 0 && !(e.target.closest && e.target.closest('.tour-skip'))) tour.ask(); return; }
    if (!touch) { held = false; return; } // (its keys: see grips)
    if (e.button !== 0 || !free() || (!pilot && !game)) return;
    // (on a world's marker too: held, it is the stick; tapped, it is that world)
    // (nor is the contact's console, half of a phone's screen, in the way: only its fields are)
    if (!e.target.closest || e.target.closest(mode === 'hand' ? USES : game ? (long ? FIELDS : FORMS) : READS)) return;
    // (the other thumb, with one on the stick)
    if (hold && e.pointerId !== hold.id && mode === 'hand') { gun.finger = e.pointerId; trigger('finger'); return; }
    held = false;
    press = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, id: e.pointerId, t: performance.now(), rest: !pilot, off: false, touch, far: 0 };
    // (a click is not a hold: it takes a moment, or a move. Nor is a flick, app.js: from rest
    // a finger has to stay)
    press.timer = setTimeout(grab, pilot ? 0 : 240);
  });
  function grab() {
    if (!press || !free()) return;
    clearTimeout(press.timer);
    hold = Object.assign(press, { x0: press.x, y0: press.y, took: mode !== 'hand' });
    held = true;
    press = null;
    if (!takeOff()) { hold = null; return; }
    if (hold && hold.touch) stuck = hold;
    document.documentElement.classList.add('is-held');
  }
  // (a hold on the page marks no text; nor does the mouse, drawn over the space: but in a field)
  hear(document, 'selectstart', (e) => {
    const n = e.target && (e.target.closest ? e.target : e.target.parentElement);
    if (press || hold || grips.size || (game && !coarse.matches && !(n && n.closest(FORMS)))) e.preventDefault();
  });
  if (!coarse.matches) {
    hear(window, 'pointermove', seenAt, { passive: true });
    hear(document.documentElement, 'mouseleave', () => { gaze.has = gaze.live = yoke.has = false; });
    hear(window, 'pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const Y = yoke, d = Y.has ? Math.hypot(e.clientX - Y.x, e.clientY - Y.y) : 0;
      Object.assign(Y, { has: true, x: e.clientX, y: e.clientY, over: !grips.size && !!(e.target.closest && e.target.closest(`${USES}, .topbar`)) });
      if (d >= 0.5) Y.at = clock;
      if (mode !== 'hand' || d < 0.5) return;
      Y.far += d;
      Y.went += d;
      Y.still = 0;
    }, { passive: true });
    // (and what comes up under it, or goes from there, with the mouse lying still)
    hear(document, 'pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      yoke.over = !grips.size && !!(e.target.closest && e.target.closest(`${USES}, .topbar`));
    }, { passive: true });
  }
  hear(window, 'pointermove', (e) => {
    if (hold && e.pointerId === hold.id) { hold.far = Math.max(hold.far, Math.hypot(e.clientX - hold.x0, e.clientY - hold.y0)); hold.x = e.clientX; hold.y = e.clientY; } else if (press && e.pointerId === press.id) {
      const far = Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6;
      press.x = e.clientX;
      press.y = e.clientY;
      // (a finger that sets off at once is on its way to a flick; if it doesn't let go, it
      // is the stick after all)
      // (where the page has a scroll of its own, it is that: as far as there is any of it left)
      if (far && press.rest && long && !pastEnd(e)) { clearTimeout(press.timer); press = null; } else if (far && press.rest) { if (!press.off) { press.off = true; clearTimeout(press.timer); press.timer = setTimeout(grab, 420); } } else if (far) grab();
    }
  }, { passive: true });
  // (up, from the very end of the page: there is nothing more of it to come, so that is no scroll)
  const atEnd = () => { const D = document.documentElement; return D.scrollHeight - window.scrollY - window.innerHeight < 4; };
  const pastEnd = (o) => !!press && press.sy - o.clientY > 1 && press.sy - o.clientY > Math.abs(o.clientX - press.sx) && atEnd();
  // (the finger that took the stick over a page that scrolls does not scroll it too)
  if (coarse.matches) hear(document, 'touchmove', (e) => { if (e.cancelable && (hold || (press && press.rest && long && e.touches.length === 1 && pastEnd(e.touches[0])))) e.preventDefault(); }, { passive: false });
  const drop = (e) => {
    if (stuck && e.pointerId === stuck.id) { if (performance.now() - stuck.t > 280) freed = performance.now(); stuck = null; }
    if (e.pointerId === gun.finger) { gun.finger = null; letOff('finger'); return; }
    // (one that only taps, in the air: that is what to shoot at)
    const shoots = (o) => { if (mode === 'hand' && !o.key && e.type === 'pointerup' && !(e.target.closest && e.target.closest('.mark'))) trigger(null, 3, { x: e.clientX, y: e.clientY }); };
    if (press && e.pointerId === press.id) { clearTimeout(press.timer); if (!press.off && performance.now() - press.t < 280) shoots(press); press = null; }
    // (a finger that only taps, in the air: on a place's mark, that is where it is to fly)
    if (hold && e.pointerId === hold.id) { const tap = !hold.took && hold.far < 10 && performance.now() - hold.t < 280; if (tap) held = false; if (tap) shoots(hold); hold = null; document.documentElement.classList.remove('is-held'); }
  };
  hear(window, 'pointerup', drop);
  hear(window, 'pointercancel', drop);
  // (come down with the finger still on the stick, there may be a key of the page's under it by
  // now: to let go of the one is not to press the other)
  hear(document, 'click', (e) => { if (e.detail > 0 && performance.now() - freed < 400) { freed = -1e4; e.preventDefault(); e.stopPropagation(); } }, { capture: true });
  // The mouse's keys (grips). On the page they are the page's.
  hear(document, 'mousedown', (e) => {
    // (with Ctrl it is the right one, as a Mac has it)
    const right = e.button === 2 || (e.button === 0 && e.ctrlKey);
    if ((e.button !== 0 && !right) || coarse.matches || !free() || !fires() || (e.target.closest && e.target.closest(USES))) return;
    const who = right ? 'right' : 'left';
    held = true; // (and it is no click on a place's mark, either)
    grips.set(e.button, who);
    document.documentElement.classList.add('is-held');
    // (clicked, with a core, it is a shot as ever: let1)
    if (!right || mode !== 'hand' || !prime(who)) trigger(who);
  });
  hear(window, 'mouseup', (e) => {
    const who = grips.get(e.button);
    if (!who) return;
    grips.delete(e.button);
    letOff(who);
    let1(who);
    if (!grips.size && !hold) document.documentElement.classList.remove('is-held');
  });
  hear(document, 'contextmenu', (e) => { if (roams() || grips.size || clock - nova.let < 0.4) e.preventDefault(); });
  // (the key on the screen: held, it goes on; asked for by a keyboard or a reader, a few)
  // (and slid from there it is the stick as well: one thumb is enough for both)
  const pressed = (n, f) => hear(n, 'pointerdown', (e) => {
    e.preventDefault();
    if (!free() || e.button !== 0) return;
    try { n.setPointerCapture(e.pointerId); } catch (x) { /* gone already */ }
    f();
    if (hold || press || e.pointerType === 'mouse') return;
    press = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now(), rest: false, off: false, touch: true, far: 0, key: true };
    grab();
  });
  pressed(controls.fire, () => trigger('key', 2));
  pressed(controls.dash, dash);
  pressed(controls.nova, () => prime('key'));
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) hear(controls.nova, n, () => let1('key'));
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) hear(controls.fire, n, () => letOff('key'));
  hear(controls.fire, 'click', (e) => { if (e.detail === 0) trigger(null, 3); });
  hear(controls.dash, 'click', (e) => { if (e.detail === 0) dash(); });
  // (by a reader or a keyboard: loaded and let go of by itself)
  hear(controls.nova, 'click', (e) => { if (e.detail === 0 && prime('key')) setTimeout(() => let1('key'), (NOVA.tap + NOVA.T * 1.25) * 1000); });

  // ---------- out ----------
  const api = {
    work: 0, // (how long the page's own part of a frame takes, ms: app.js, frame)
    get ease() { return quality.pin ? 0 : Math.max(quality.ease[quality.step], quality.spare); }, // (how much the guide is made easier: avatar-scene.js, stepFrame)
    guide, frame, resize, goTo, enter, leave, ask, panel,
    // the page opened: the view out in the deep, waiting; and there it comes (arriving: till the
    // page is to be seen, that is till it is about there)
    hold: hold3, come() { if (coming) coming.go = true; }, get arriving() { return !!coming; },
    onEnter: null, onOpen: null, onLeft: null, onGate: null, onAsk: null, onNear: null, onAll: null,
    // flown by hand: off, and down again (on: whether it is); the page to be at a place's own
    // part of it; and from the page: its scroll taken up again (whether that is meant: what is
    // left of one from before it set off is not), a link of it
    // onDown: it is on its way down to the place it was last told of; onNext: the place the story
    // goes on at is another now
    onFree: null, onPlace: null, onDown: null, onNext: null, get next() { return trail.next; }, get abroad() { return abroad(); }, get roams() { return roams(); },
    pull() { if (shownRound()) return false; if (mode === 'hand' && out.t > 0.6) out.pulled = true; return mode !== 'hand' || out.pulled; },
    drive,
    // (to that place, by its order in the page: from the air, or taking off for it)
    go(k) { if (shownRound()) return true; if (mode !== 'hand' && !(game && takeOff())) return false; land(chart.places[k]); return true; },
    visit(x) { if (abroad() && !shownRound()) visit(x === 5 ? chart.places.filter((o) => o.world).sort((p, q) => p.d - q.d)[0] : chart.at(x)); },
    pinned: false, exit: null, ready: space.ready,
    get mode() { return mode; }, get near() { return near; }, get dest() { return dest; }, get at() { return s; },
    // gone for good (its canvas lost, say): the page is as it was before it
    drop() {
      over1.abort();
      freeHands();
      panel.drop();
      fight.duel.el.remove();
      tour.drop();
      tour.el.remove();
      document.documentElement.classList.remove('is-duel', 'is-wild');
      playKey.drop();
      recLamp.drop();
      if (abroad() && api.onFree) api.onFree(false);
      document.documentElement.classList.remove('is-pilot', 'is-held', 'is-bare', 'is-unseen');
      controls.drop();
      for (const n of [layer, bar]) n.remove();
      for (const n of nodes) { n.classList.remove('is-active'); n.querySelector('.cta').textContent = n.ctaWas; for (const h of n.querySelectorAll('.flight-hint, .project-case')) h.remove(); }
      stage.classList.remove('is-live', 'is-ready', 'is-pinned', 'is-hand', 'is-away', 'has-near');
      space.dispose();
    },
    gl: space.renderer.getContext(),
    set over(o) { over = o; fitOver(); }, get over() { return over; },
    get leaving() { return warp > 0.02; }, get tall() { return O_tall; },
    get covers() { return born >= 1; },
    get seen() { return visited.size; },
    // the page's cards, to stand in the space (flight-objects.js); laid out again; let go of
    set typing(v) { objects.typing = v; },
    furnish(dom) { objects.furnish({ ...dom, gift: controls.gift, dock: controls.dock }); objects.lay(); }, relay: objects.lay, letGo: objects.free, send: objects.send,
    // the pad on the screen: { x, y } and how large it is to what it was at rest
    pad() { const T = objects.things.find((q) => q.name === 'pad'); if (!T.o) return null; project(T.top, a); return { x: (a.x * 0.5 + 0.5) * view.w, y: (0.5 - a.y * 0.5) * view.h, z: a.z, d: T.d }; },
    dbg: { quality, bound, pin(r) { quality.pin = r; resize(view.w, view.h); }, tour, called, surge, trail, fight, beyond, astray, setWar, zone1, yoke, track, core1, nova, prime, let1, stick, gaze, gun, trigger, letOff, gifts, relics, evo, weather, dash, sidestep, space, get hold() { return hold; }, aimAt(p) { a.subVectors(p, ship.p); ship.yaw = cam.yaw = yawOf(a); ship.pitch = cam.pitch = pitchOf(a); }, E, out, chart, marked, controls, takeOff, land, voyageAt, get landing() { return landing; }, get pass() { return pass; }, GATE, aid, aid3, objects, ship, cam, lens, cut, voyage, space, key, quality, view, slot, get leg() { return leg; }, get course() { return course; }, get ways() { return ways; }, get clock() { return clock; } },
  };
  guide.sun = SUN;
  resize(window.innerWidth, window.innerHeight);
  let up = false;
  hear(canvas, 'webglcontextlost', () => { if (!up) api.drop(); });
  await space.ready;
  up = true;
  space.resize(view.w, view.h, view.dpr, view.own);
  canvas.classList.add('is-on');
  lead1();
  return api;
}
