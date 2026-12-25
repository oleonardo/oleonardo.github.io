// Flying free: everywhere the page goes is a place out there (flight-map.js), and the
// visitor can fly to any of them by hand, off the road of the scroll (flight.js: takeOff,
// stepHand, land). Here is what that needs to know of the space: its places, by what the
// page calls them; what is solid in it; which way is down; and the ship's own controls,
// the same key in every area of the page.
import * as THREE from 'three';
import { WORLDS, GATE, HOME, GOV, MOON, START, RINGS } from './flight-map.js';

const V3 = THREE.Vector3;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));

// What each place has to be seen (flight-objects.js), where that is from where it is looked
// at, till it is there; how large; and from how near one is at it.
const WHAT = [
  { of: ['pad'], ahead: 24, r: 15, reach: 95 },
  { of: ['wheel'], ahead: 124, r: 60, reach: 125 },
  { of: ['forge'], ahead: 104, r: 56, reach: 115 },
  { of: ['comb'], ahead: 128, r: 60, reach: 125 },
  { of: ['mind'], ahead: 120, r: 58, reach: 135 },
  null, // (the worlds have their own)
  { of: ['gate', 0], ahead: 46, r: 14, reach: 62 },
  { of: ['gate', 1, 2, 3], ahead: 40, r: 12, reach: 56 },
  { of: ['decks'], ahead: 46, r: 18, reach: 56 },
  { of: ['levels'], ahead: 44, r: 20, reach: 58 },
  { of: ['table'], ahead: 30, r: 8, reach: 62 },
  { of: ['dish'], ahead: 390, r: 40, reach: 330 },
];

// list (app.js): [{ id: its section, i: which one there, s: along the voyage, name, n, top() }]
export function createChart(list, { voyage, objects }) {
  const P = { p: new V3(), q: new THREE.Quaternion(), fov: 50 }, d = new V3();
  // c, r: what there is of it; p: where it is looked at from
  const places = list.map((L) => ({ ...L, world: L.id === 'projetos' ? WORLDS[L.i] : null, c: new V3(), p: new V3(), r: 1, reach: 1, d: 1e9 }));
  function lay() {
    for (const o of places) {
      if (o.world) { o.c.copy(o.world.c); o.p.copy(o.world.c); o.r = o.world.r; o.reach = o.world.r * 3.7; continue; }
      const W = WHAT[o.s];
      voyage.pose(o.s, P);
      o.p.copy(P.p);
      o.c.set(0, 0, -W.ahead).applyQuaternion(P.q).add(P.p);
      o.r = W.r;
      o.reach = W.reach;
    }
  }
  // (and once those things are there, where they are)
  function settle() {
    for (const o of places) {
      if (o.world) continue;
      const W = WHAT[o.s], all = objects.things.filter((T) => T.name === W.of[0]), T = W.of.length > 1 ? W.of.slice(1).map((k) => all[k]) : all;
      if (!T.length || T.some((t) => !t || !t.o)) continue;
      o.c.set(0, 0, 0);
      for (const t of T) o.c.addScaledVector(t.c, 1 / T.length);
      o.r = Math.max(6, Math.max(...T.map((t) => t.r + (T.length > 1 ? t.c.distanceTo(o.c) : 0))) * 0.8);
    }
  }
  // How far each is from there; the nearest of them. (kept: the one it is at, which is let go
  // of only for one a good deal nearer)
  function nearest(p, kept) {
    let best = null;
    for (const o of places) {
      o.d = Math.max(0, Math.min(d.subVectors(p, o.c).length() - o.r, o.world ? 1e9 : d.subVectors(p, o.p).length()));
      if (!best || o.d < best.d) best = o;
    }
    return kept && kept !== best && kept.d < best.d * 1.25 + 8 ? kept : best;
  }
  lay();
  return { places, lay, settle, nearest, at: (s) => places.find((o) => o.s === s && !o.world), world: (i) => places.find((o) => o.world && o.i === i) };
}

// What cannot be flown through: { c, r, keep: from its middle, in radii }.
export const SOLID = [{ c: HOME.c, r: HOME.r, keep: 1.075 }, { c: GOV.c, r: GOV.r, keep: 1.075 }, { c: MOON.c, r: MOON.r, keep: 1.35 }];
// (does one of them stand between those two points?)
const ab = new V3(), ac = new V3();
export function behind(from, to) {
  ab.subVectors(to, from);
  const L2 = ab.lengthSq();
  for (const S of SOLID) {
    const t = clamp01(ac.subVectors(S.c, from).dot(ab) / L2);
    if (t > 0 && t < 1 && ac.addScaledVector(ab, -t).lengthSq() < S.r * S.r * 0.94) return true;
  }
  return false;
}

// The way there is through all of it, for whoever strays from it; and the hoops there are to
// fly through besides the projects' own: { p, dir, r }.
export function wholeRoad(voyage) {
  const o = { p: new V3(), q: new THREE.Quaternion() }, at = (s) => voyage.pose(s, o).p.clone();
  return [at(0), at(0.5), at(1), at(2), at(3), at(4), START.p.clone(), ...WORLDS.map((w) => w.c), GATE.c, at(6), at(7), at(8), at(9), at(10), at(10.5), at(11)];
}
export const ringsOf = (voyage) => [...voyage.yearHoops(), ...RINGS].map((h) => ({ p: h.p, dir: h.dir, r: h.r, side: 0 }));

// Which way is up: the sky's own, out in the open; low over a planet, away from that.
const N = new V3();
export function upThere(p, out) {
  out.set(0, 1, 0);
  for (const P of [HOME, GOV]) {
    const d = N.subVectors(p, P.c).length(), w = 1 - ramp(d / P.r, 1.25, 1.85);
    if (w > 0) return out.lerp(N.divideScalar(d), w).normalize();
  }
  return out;
}

// ---------------------------------------------------------------------------
// The controls
// ---------------------------------------------------------------------------
// What there is to do, in a line; the key that takes it off and lands it, where the page needs
// one; and the way into the place it has got to. They are over the page, out of the way of
// what is on it, the same wherever that is.
export function createControls({ hear, onKey, onNear }) {
  const make = (tag, cls, html = '', attrs = {}) => {
    const n = document.createElement(tag);
    n.className = cls;
    n.innerHTML = html;
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  const root = make('div', 'free-hud has-key');
  const bar = make('div', 'free-bar');
  const help = make('p', 'flight-help mono', '', { 'aria-hidden': 'true' });
  const key = make('button', 'btn btn-ghost pilot-btn', '<svg class="btn-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 13.5 14 8 11 2.5 14z" fill="currentColor"/></svg><span>Pilotar</span>', { type: 'button', 'aria-pressed': 'false', 'aria-label': 'Pilotar o guia pelo espaço' });
  const near = make('button', 'btn btn-amber land-btn', '<span></span>', { type: 'button', tabindex: '-1' });
  const live = make('p', 'sr-only', '', { role: 'status' });
  bar.append(help, key);
  root.append(bar, near, live);
  document.body.append(root);
  hear(key, 'click', onKey);
  hear(near, 'click', onNear);
  let was = '', at = null;
  return {
    root, bar, help, key, near, live,
    flying(on) {
      root.classList.toggle('is-out', on);
      key.setAttribute('aria-pressed', String(on));
      key.setAttribute('aria-label', on ? 'Pousar no lugar mais próximo' : 'Pilotar o guia pelo espaço');
      key.querySelector('span').textContent = on ? 'Pousar' : 'Pilotar';
    },
    // (html; true if it is another than it was)
    say(t) { if (t === was) return false; was = t; help.innerHTML = t; return true; },
    // the place it is at: { name } or none
    offer(o) {
      if (o === at) return;
      at = o;
      if (o) near.firstElementChild.textContent = `Pousar · ${o.name}`;
      near.classList.toggle('is-on', !!o);
      near.tabIndex = o ? 0 : -1;
    },
    get offered() { return at; },
    // whether there is a key to take off with (a game needs none: whatever is done does)
    keyed: true,
    keep(on) { if (on === this.keyed) return; this.keyed = on; root.classList.toggle('has-key', on); },
    drop() { root.remove(); },
  };
}
