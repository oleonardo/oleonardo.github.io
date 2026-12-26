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
// The phone itself as the stick: leant to a side it turns, its top drawn nearer it climbs,
// from however it was held when it took off. Which way is up, as the phone feels it, is nearly
// all there is to know: a lean to the side and a turn of it like a wheel come to the same.
// (Held upright it feels no lean to the side: there it is which way it faces that tells.)
// ---------------------------------------------------------------------------
const damp = (k, dt) => 1 - Math.exp(-k * dt);
export function createTilt() {
  const RAD = Math.PI / 180, ROLL = 0.42, TIP = 0.34, DEAD = 0.09; // (all the way, in rad; and how much of that is nothing yet)
  const E = window.DeviceOrientationEvent;
  const raw = { roll: 0, tip: 0, face: 0, up: 0 }, at = { roll: 0, tip: 0, turn: 0 }, rest = { roll: 0, tip: 0, face: 0 }, last = { roll: 0, tip: 0 };
  let n = 0, heard = null, lock = null;
  const T = {
    can: !!E, on: false, flying: false,
    x: 0, y: 0, // where the stick is, -1..1
    still: 0, off: 0, // for how long it hasn't stirred, or is far from how it was held (s)
    get idle() { return T.still > 3 || T.off > 0.7; }, // (laid down, put away: nobody is flying)
    // Asked for, by a tap (an iPhone wants one to ask its owner): 'ok', 'no', or 'none', where
    // the phone doesn't tell.
    async start() {
      if (!T.can) return 'none';
      try { if (E.requestPermission && (await E.requestPermission()) !== 'granted') return 'no'; } catch (e) { return 'no'; }
      const told = new Promise((res) => { heard = res; setTimeout(() => res(false), 1500); });
      listen(true);
      const ok = await told;
      heard = null;
      T.on = ok;
      if (!ok) { T.can = false; listen(false); return 'none'; }
      T.fly(T.flying);
      return 'ok';
    },
    stop() { T.on = false; T.x = T.y = 0; listen(false); awake(false); },
    // off the ground, and back: how it is held at that moment is straight on
    fly(on) {
      T.flying = on;
      if (!T.on) return;
      T.zero();
      listen(on);
      awake(on);
    },
    zero() { n = 0; T.x = T.y = T.still = T.off = 0; },
    step(dt) {
      const k = damp(13, dt);
      at.roll += (raw.roll - at.roll) * k;
      at.tip += (raw.tip - at.tip) * k;
      const f = raw.face - rest.face, faced = Math.atan2(Math.sin(f), Math.cos(f));
      at.turn += (-0.8 * raw.up * raw.up * faced - at.turn) * k;
      if (Math.abs(raw.roll - last.roll) + Math.abs(raw.tip - last.tip) > 0.004) { Object.assign(last, raw); T.still = 0; } else T.still += dt;
      if (n < 6) { T.x = T.y = 0; return; }
      const r = at.roll - rest.roll, t = at.tip - rest.tip;
      T.off = Math.max(Math.abs(r), Math.abs(t)) > 0.75 ? T.off + dt : 0;
      T.x = bend((r + at.turn) / ROLL);
      T.y = bend(t / TIP);
      // (nobody holds it quite the same for long: what is straight on goes after them, slowly)
      rest.roll += clampTo(r, 0.2) * damp(0.03, dt);
      rest.tip += clampTo(t, 0.2) * damp(0.05, dt);
      rest.face += raw.up < 0.02 ? f : clampTo(faced, 0.4) * damp(0.1, dt); // (who turns round in their chair)
    },
  };
  const clampTo = (x, a) => Math.min(a, Math.max(-a, x));
  const bend = (d) => { const k = Math.min(1, Math.abs(d)); if (k < DEAD) return 0; const u = (k - DEAD) / (1 - DEAD); return Math.sign(d) * (0.5 * u + 0.5 * u * u * u); };
  function read(e) {
    if (e.beta === null || e.gamma === null || e.beta === undefined) return;
    const c = (e.alpha || 0) * RAD, b = e.beta * RAD, g = e.gamma * RAD, s = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * RAD;
    // (up, by the phone's own sides; and by the screen's, however that is turned on it)
    const x = -Math.cos(b) * Math.sin(g), y = Math.sin(b), z = Math.cos(b) * Math.cos(g);
    raw.roll = Math.asin(clampTo(y * Math.sin(s) - x * Math.cos(s), 1));
    raw.tip = Math.atan2(x * Math.sin(s) + y * Math.cos(s), z);
    raw.face = Math.atan2(Math.cos(c) * Math.sin(g) + Math.sin(c) * Math.sin(b) * Math.cos(g), Math.sin(c) * Math.sin(g) - Math.cos(c) * Math.sin(b) * Math.cos(g));
    raw.up = ramp(Math.sqrt(Math.max(0, 1 - z * z)), 0.5, 0.95);
    if (n < 6) {
      n++;
      rest.roll = n === 1 ? raw.roll : rest.roll + (raw.roll - rest.roll) / n;
      rest.tip = n === 1 ? raw.tip : rest.tip + (raw.tip - rest.tip) / n;
      rest.face = raw.face;
      Object.assign(at, { roll: rest.roll, tip: rest.tip, turn: 0 });
    }
    if (heard) heard(true);
  }
  function listen(on) {
    window.removeEventListener('deviceorientation', read);
    if (on) window.addEventListener('deviceorientation', read);
  }
  // (nobody touches it meanwhile: the screen is not to go out)
  async function awake(on) {
    try {
      if (!on) { if (lock) lock.release(); lock = null; return; }
      if (lock || !navigator.wakeLock) return;
      lock = await navigator.wakeLock.request('screen');
      if (!T.on || !T.flying) awake(false);
    } catch (e) { lock = null; }
  }
  return T;
}

// ---------------------------------------------------------------------------
// The controls
// ---------------------------------------------------------------------------
// What there is to do, in a line; the key that takes it off and lands it, where the page needs
// one; on a phone, the key that makes a stick of the phone itself; and the way into the place
// it has got to. They are over the page, out of the way of what is on it, the same wherever
// that is.
export function createControls({ hear, onKey, onNear, onTilt, onReset, onOff }) {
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
  const tilt = make('button', 'btn btn-ghost tilt-btn', '<span class="tilt-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><rect x="4.5" y="1.5" width="7" height="13" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M7 12.4h2" stroke="currentColor" stroke-width="1.2"/></svg></span><span class="tilt-word">Voar inclinando</span>', { type: 'button', 'aria-pressed': 'false', 'aria-label': 'Pilotar inclinando o celular' });
  const fire = make('button', 'fire-btn', '', { type: 'button', 'aria-label': 'Disparar' });
  // (and the one it thrusts with, once it has that: flight-relics.js)
  const dash = make('button', 'fire-btn dash-btn', '', { type: 'button', 'aria-label': 'Impulso' });
  // what it has just been given, on a card of its own for a moment
  const gift = make('div', 'gift', '<p class="gift-count mono"></p><p class="gift-name"></p><p class="gift-say"></p>', { 'aria-hidden': 'true' });
  // aboard the ship: the one place where it can be without any of it again (flight.js, stepBay),
  // and off again
  const dock = make('section', 'dock', '<p class="dock-count mono">Nave</p><p class="dock-name"></p><p class="dock-say"></p><div class="dock-ways"></div>', { 'aria-label': 'A bordo da nave' });
  const reset = make('button', 'btn btn-amber dock-btn', '<span>Zerar melhorias</span>', { type: 'button', tabindex: '-1' });
  const off = make('button', 'btn btn-ghost dock-btn', '<span>Decolar</span>', { type: 'button', tabindex: '-1' });
  dock.lastElementChild.append(reset, off);
  const near = make('button', 'btn btn-amber land-btn', '<span></span>', { type: 'button', tabindex: '-1' });
  const live = make('p', 'sr-only', '', { role: 'status' });
  bar.append(help, key, tilt);
  root.append(bar, fire, dash, gift, dock, near, live);
  document.body.append(root);
  hear(key, 'click', onKey);
  hear(near, 'click', onNear);
  hear(tilt, 'click', onTilt);
  hear(reset, 'click', onReset);
  hear(off, 'click', onOff);
  const [icon, word] = tilt.children;
  let was = '', at = null, backs = false, said = '';
  return {
    root, bar, help, key, near, live, tilt, fire, dash, gift, dock, reset, off,
    flying(on) {
      root.classList.toggle('is-out', on);
      key.setAttribute('aria-pressed', String(on));
      key.setAttribute('aria-label', on ? 'Pousar no lugar mais próximo' : 'Pilotar o guia pelo espaço');
      key.querySelector('span').textContent = on ? 'Pousar' : 'Pilotar';
    },
    // (html; true if it is another than it was)
    say(t) { if (t === was) return false; was = t; help.innerHTML = t; return true; },
    // whether there is something to fire with: not over a world's own card
    armed: false,
    arm(on) { if (on === this.armed) return; this.armed = on; root.classList.toggle('has-fire', on); },
    // and to thrust with
    dashes(on) { root.classList.toggle('has-dash', on); },
    // the card: { count, name, say }; and whether it is up
    give(o) { [gift.children[0].textContent, gift.children[1].textContent, gift.children[2].textContent] = [o.count, o.name, o.say]; },
    given: false,
    showGift(on) { if (on === this.given) return; this.given = on; gift.classList.toggle('is-on', on); },
    // the ship's card: what it says, and its two keys (key: the first one's words; has: whether
    // there is anything to give back; busy: at it)
    docked: '',
    berth(o) {
      dock.children[1].textContent = o.name;
      dock.children[2].textContent = o.say;
      reset.firstElementChild.textContent = o.key;
      dock.classList.toggle('is-bare', !o.has);
      dock.classList.toggle('is-busy', o.busy);
      reset.disabled = off.disabled = o.busy;
      this.docked = `${o.name}. ${o.say}`;
    },
    aboard(on) { dock.classList.toggle('is-on', on); reset.tabIndex = off.tabIndex = on ? 0 : -1; },
    // the place it is at: { name } or none (back: the one it set off from)
    offer(o, back = false) {
      if (o === at && (!o || back === backs)) return;
      at = o;
      backs = back;
      if (o) near.firstElementChild.textContent = `${back ? 'Voltar' : 'Pousar'} · ${o.name}`;
      near.classList.toggle('is-on', !!o);
      near.tabIndex = o ? 0 : -1;
    },
    get offered() { return at; },
    // whether there is a key to take off with (a game needs none: whatever is done does)
    keyed: true,
    keep(on) { if (on === this.keyed) return; this.keyed = on; root.classList.toggle('has-key', on); },
    // whether there is a phone here to fly with; whether it is flown with; and how it is held,
    // which its sign on the key shows
    leans: false,
    lean(on) { if (on === this.leans) return; this.leans = on; root.classList.toggle('has-tilt', on); },
    // (on the ground it is a way to take off; in the air, on or off)
    tilting(on, air) {
      const w = air ? `Inclinar: <b>${on ? 'ON' : 'OFF'}</b>` : 'Voar inclinando';
      if (w === said) return;
      said = w;
      word.innerHTML = w;
      tilt.setAttribute('aria-pressed', String(on && air));
      if (!on || !air) icon.style.transform = '';
    },
    held(x, y) { icon.style.transform = `perspective(48px) rotateX(${(-y * 48).toFixed(1)}deg) rotateZ(${(x * 42).toFixed(1)}deg)`; },
    drop() { root.remove(); },
  };
}
