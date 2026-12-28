// Past the edge of the map. Nothing turns the guide back out there; what there is, does. War machines
// nobody has governed for a long time (flight-giants.js) are at each other's throats: far off, from
// in the map, they are lights that come and go; nearer, what they are; and as far out as that,
// whoever comes is one more thing to be got rid of. They are not to be beaten. He can get out from
// under a blow, and he can go back; staying, he does not last. Here is where they are, what they do
// to each other, and to him; what that does to him is flight.js's.
//   The Leviathan is at the ship: a bite, and another, and then right through it. The ship comes
//   apart, and what it was goes on out into space; and the Leviathan is off into the dark.
//   The Basilisk goes round all of that. Who of the two is after him is a matter of chance, each
//   time he comes, and again while he is there: now the one, now the other.
import * as THREE from 'three';
import { GLOW_VS, GLOW_FS } from './flight-arena.js';
import { createBlast } from './flight-blast.js';
import { makeGiants, JAW, JAW2, LINK, HULLS, GUNS, MUZZLE, PIECES } from './flight-giants.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const UP = new V3(0, 1, 0);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = (x) => clamp(x, 0, 1);
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const mix = (a, b, k) => a + (b - a) * k;
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const R = Math.random;
const RED = [1.0, 0.05, 0.09], VIOLET = [0.44, 0.13, 1.0], ICE = [0.20, 0.50, 1.0], FIRE = [1.0, 0.34, 0.07], HEART = [1.0, 0.62, 0.30];

// how far off the road: told of it (rim), hunted from there on (deep), and let go of again (back);
// where they are at it (at); and from how far off they are seen (first of it, all of it)
export const WILD = { rim: 2700, deep: 4300, back: 2950, at: 6400, seen: [6200, 5700] };
const SHIP = 15; // (how large one unit of the ship is)
const HALVES = 10; // (where along it, it is bitten through)
const GUN_ON = ['deck', 'bow', 'deck', 'r2', 'r0', 'l2', 'l0', 'keel']; // (which piece of it each of its guns stands on)
// when a piece of it is torn off, from when it is gone through (s); the others stay on
const TORN = { spine: 0, bowL: 0.30, r2: 0.42, l2: 0.70, tower: 1.15, r0: 1.45, keel: 1.80, l0: 2.15, engine: 2.70 };

export function createWild({ scene, time, low, kit, shots, sun, noise }) {
  const a = new V3(), b = new V3(), c = new V3(), d = new V3(), w = new V3(), x3 = new V3(), y3 = new V3(), z3 = new V3(), s3 = new V3(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), qa = new THREE.Quaternion(), e4 = new THREE.Euler();
  const eye = new V3();
  const S = { p: new V3(), v: new V3(), was: new V3(), F: new V3(0, 0, -1), Rt: new V3(1, 0, 0), Up: new V3(0, 1, 0), guard: false, armour: false, soft: false, dash: false, slip: false };
  const on = { start: null, roar: null, tell: null, beam: null, shot: null, boom: null, hurt: null, evade: null, now: null, guard: null, near: null, knock: null, lost: null, hit: null, snap: null, swap: null, fall: null, gone: null, back: null };
  const say = (what, ...x) => { if (on[what]) on[what](...x); };

  // ---------- what they are made of ----------
  const HAZE = new THREE.Vector4(0.010, 0.019, 0.027, 6400), mats = [];
  const hide = (k, plates, panes, kin = [1.0, 0.03, 0.045, 0]) => {
    const m = kit.hull(k, { uHaze: { value: HAZE }, uGone: { value: 1 }, uWorn: { value: 0 }, uKin: { value: new THREE.Vector4(...kin) }, uVast: { value: new THREE.Vector2(plates, panes) } }, { RIVAL: 1, VAST: 1 });
    mats.push(m.uniforms);
    return m;
  };
  const levM = hide(5.2, 0.42, 0), basM = hide(5.2, 0.42, 0, [0.36, 0.09, 1.0, 1]), navM = hide(1.0, 0.36, 5.2);
  let made = null, asked = false;
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  const add = (o) => { o.frustumCulled = false; root.add(o); return o; };
  let ship = null, guns = null, shards = null;
  const later = () => new Promise((r) => setTimeout(r, 20));
  // (skull, jaw: the shapes of it; n of those, hung at J)
  function headOf(L, mat, skull, jaw, maw, n, J) {
    const mw = new THREE.Mesh(maw, mat);
    mw.position.z = 0.74;
    L.head.add(new THREE.Mesh(skull, mat), mw);
    L.maw = mw;
    for (let k = 0; k < n; k++) {
      const turn = new THREE.Group(), hinge = new THREE.Group();
      turn.rotation.z = ((k + 0.5) / n) * TAU;
      hinge.position.set(J.x, 0, J.z);
      hinge.add(new THREE.Mesh(jaw, mat));
      turn.add(hinge);
      L.head.add(turn);
      L.jaws.push(hinge);
    }
    L.head.traverse((o) => { o.frustumCulled = false; });
    L.body.add(L.head);
  }
  async function prepare(renderer, camera) {
    if (asked) return;
    asked = true;
    await later();
    const G = await makeGiants(low, later);
    const many = (g, mat, n, into = root) => { const m = new THREE.InstancedMesh(g, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; into.add(m); return m; };
    for (const [L, mat, link, drive] of [[LEV, levM, G.link, G.drive], [BAS, basM, G.plate, G.wing]]) {
      const n = Math.floor((L.N + 1) / 5);
      L.mat = mat.uniforms;
      root.add(L.body);
      if (L === LEV) headOf(L, mat, G.skull, G.jaw, G.maw, JAW.n, JAW); else headOf(L, mat, G.crown, G.shovel, G.maw, 2, JAW2);
      L.links = many(link, mat, L.N - n, L.body);
      L.drives = many(drive, mat, n, L.body);
      L.tail = new THREE.Mesh(G.tail, mat);
      L.tail.frustumCulled = false;
      L.body.add(L.tail);
    }
    ship = add(new THREE.Mesh(G.ship, navM));
    guns = many(G.gun, navM, GUNS.length);
    // (and what it comes to: its pieces, and what is torn up between them)
    G.pieces.forEach((P, i) => {
      const m = add(new THREE.Mesh(P.g, navM));
      m.matrixAutoUpdate = false;
      bits.push({ ...P, i, m, host: i < 2 ? i : P.c.z < HALVES ? 0 : 1, o: new V3(), q: new THREE.Quaternion(), v: new V3(), v1: new V3(), axis: new V3(), spin: 0, off: 0 });
    });
    shards = many(G.shard, navM, SHARDS);
    root.visible = true;
    for (const m of blast.meshes) m.visible = true;
    if (renderer) await renderer.compileAsync(scene, camera).catch(() => {});
    root.visible = false;
    for (const m of blast.meshes) m.visible = false;
    made = G;
  }

  const blast = createBlast({ scene, time, low, sun, noise });

  // ---------- light ----------
  const NL = low ? 120 : 330, U = { uTime: time, uAspect: { value: 1 }, uPxH: { value: 0.002 } };
  const glow = (() => {
    const g = new THREE.InstancedBufferGeometry(), A = {};
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    for (const n of ['aA', 'aB', 'aC']) { A[n] = new THREE.InstancedBufferAttribute(new Float32Array(NL * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, A[n]); }
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: GLOW_VS, fragmentShader: `precision highp float;\n${GLOW_FS}`, uniforms: U, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    m.renderOrder = 17;
    m.visible = false;
    scene.add(m);
    let n = 0;
    return {
      start() { n = 0; },
      put(kind, p, q, wide, k, col = RED) {
        if (kind === 4) k *= ramp(p.distanceTo(eye), wide * 0.6 + 2, wide * 2.2 + 5);
        if (n >= NL || k <= 0.003) return;
        A.aA.setXYZW(n, p.x, p.y, p.z, kind);
        A.aB.setXYZW(n, q.x, q.y, q.z, wide);
        A.aC.setXYZW(n, col[0], col[1], col[2], k);
        n++;
      },
      done() { g.instanceCount = Math.max(n, 1); m.visible = n > 0; if (n) for (const k in A) A[k].needsUpdate = true; },
    };
  })();
  // (what has just gone off: seen for a moment; the last of them lights them both)
  const flashes = [], flare = { p: new V3(), k: 0, c: FIRE, r: 420, out: 5 };
  function flash(p, wide, col, life = 0.5, reach = 420) {
    if (flashes.length > 18) flashes.shift();
    flashes.push({ p: p.clone(), wide, col, life, t: 0 });
    if (flare.k < 0.5 || reach > flare.r) { flare.p.copy(p); flare.k = 1; flare.c = col; flare.r = reach; flare.out = reach > 420 ? 1.5 : 5; }
  }

  // ---------- all of them ----------
  // The two that swim: such a one only ever goes the way it looks, its links come after it along
  // where it has been. After him, all of that goes along with him (fv), or it would be left behind.
  //   vis: how much of it there is (out of the dark, or off into it); wave: how it lies in that
  const serpent = (o) => ({
    foe: true, wild: true, kind: 'boss', giant: true, K: { tall: 190 }, r: o.big * 1.02, k: 1, gone: 0, hp: 1, max: 1, bare: 0, load: 0, act: '', mode: 'war', vis: 1, lit: 1,
    p: new V3(), v: new V3(), h: new V3(0, 0, 1), up: new V3(0, 1, 0), fv: new V3(), pace: 260, t: 0, open: 0, want: new V3(), n: 0, side: 1, path: [], blow: null, met: false, due: 9, T: 1, dir: new V3(0, 0, 1), k2: 0, glow: 0, done: 0, quota: 3, spits: 3,
    seg: Array.from({ length: o.N + 1 }, () => ({ p: new V3(), f: new V3(0, 0, 1), u: new V3(0, 1, 0), s: 1 })), downs: [], body: new THREE.Group(), head: new THREE.Group(), jaws: [], ...o,
  });
  const LEV = serpent({ name: 'Leviatã', N: low ? 28 : 46, size: 46, big: 60, neck: 1.02, col: RED, gape: 1.02, wave: [15, 7.5, 0.10], jets: [0, 1, 2].map((j) => [Math.cos(j * TAU / 3 - Math.PI / 2) * 1.10, Math.sin(j * TAU / 3 - Math.PI / 2) * 1.10, 0.17]), acts: ['bite', 'bite', 'beam'] });
  const BAS = serpent({ name: 'Basilisco', N: low ? 22 : 40, size: 44, big: 56, neck: 1.42, col: VIOLET, gape: 0.80, wave: [7, 22, 0.30], jets: [[1.18, 0.30, 0.14], [-1.18, 0.30, 0.14], [1.18, -0.30, 0.14], [-1.18, -0.30, 0.14]], acts: ['spit', 'beam', 'spit', 'bite'] });
  const both = [LEV, BAS];
  const D = { foe: true, wild: true, kind: 'boss', giant: true, K: { tall: 420 }, r: 150, k: 1, gone: 0, hp: 1, max: 1, bare: 0, load: 0, act: '', mode: 'war', p: new V3(), v: new V3(), q: new THREE.Quaternion(), yaw: 0, list: 0, balls: HULLS.map(() => new V3()), wounds: [], gun: GUNS.map(() => ({ to: new V3(0, 0, 1), p: new V3(), n: new V3(), kick: 0, t: R() * 3, i: 0, m: new THREE.Matrix4(), rel: new THREE.Matrix4() })), fire: 0, after: 2 };
  const foes = [LEV, BAS, D], WRECK = {};
  // What the Leviathan makes of the ship. hits: how often it has bitten it, of need; kill: at the
  // last of it (1 off for a run at it, 2 on the way through); fall: how long ago that was
  const W = { hits: 0, need: 3, t: 0, turn: 0, side: 1, go: 3, bite: -1, t0: 0, kill: 0, wait: 0, back: 0, out: new V3(), fall: -1 };
  // (its pieces, and what is torn up between them)
  const SHARDS = low ? 70 : 240, bits = [], chips = Array.from({ length: SHARDS }, () => ({ p: new V3(), v: new V3(), axis: new V3(0, 1, 0), s: 0, a: 0, w: 0 }));
  let chip = 0;
  const T = { at: null, home: new V3(0, 0, 1), k: 0, next: null, since: 99 };
  const wideAt = (i, N) => { const u = i / N; return (0.90 + 0.20 * ramp(u, 0, 0.2)) * (1 - 0.64 * Math.pow(ramp(u, 0.36, 1), 1.2)); };

  // Where they are at it: p; home: which way the map is from there. All of it as it was, the ship too.
  function stand(p, home) {
    T.at = p.clone();
    T.home.copy(home);
    D.p.copy(p);
    a.copy(home).setY(0).normalize();
    // (across the way he comes: it is seen from its side)
    D.yaw = Math.atan2(a.x, a.z) + (R() < 0.5 ? 1 : -1) * (1.15 + 0.4 * R());
    D.q.setFromEuler(e4.set(0.05, D.yaw, 0.10, 'YXZ'));
    Object.assign(D, { gone: 0, hp: 1, list: 0, mode: 'war' });
    D.wounds.length = 0;
    Object.assign(W, { hits: 0, t: 0, turn: 0, side: 1, go: 2.4, bite: -1, kill: 0, wait: 0, back: 0, fall: -1 });
    for (const o of chips) o.s = 0;
    blast.clear();
    for (const L of both) {
      Object.assign(L, { mode: 'war', t: 0, gone: 0, vis: 1, lit: 1, act: '', load: 0, k2: 0, blow: null });
      L.fv.set(0, 0, 0);
    }
    // (they are on their way round, already: the one close about it, the other wide, and beyond it)
    lay(LEV, p, 700, 0, 0.13, 260);
    lay(BAS, p, 1250, Math.atan2(-a.z, -a.x) + 0.9, 0.30, 480);
    BAS.turn = Math.atan2(-a.z, -a.x) + 0.9;
    if (shards) { for (let i = 0; i < SHARDS; i++) shards.setMatrixAt(i, m4.makeScale(0, 0, 0)); shards.instanceMatrix.needsUpdate = true; }
  }
  function lay(L, p, far, t0, tilt, pace) {
    L.path.length = 0;
    for (let i = 0; i < 440; i++) { const t = t0 - i * (9 / far); L.path.push(new V3(Math.cos(t) * far, tilt * far * Math.sin(t * 2), Math.sin(t) * far).add(p)); }
    L.p.copy(L.path[0]);
    L.h.set(-Math.sin(t0), 0.1, Math.cos(t0)).normalize();
    L.up.copy(UP);
    L.pace = pace;
  }
  // (looking along f, u as far up as that leaves it)
  function frame(f, u, q) {
    z3.copy(f);
    x3.crossVectors(u, z3);
    if (x3.lengthSq() < 1e-6) x3.set(1, 0, 0);
    x3.normalize();
    y3.crossVectors(z3, x3);
    return q.setFromRotationMatrix(m4.makeBasis(x3, y3, z3));
  }

  // ---------- how it goes for him ----------
  const GUARD = 9;
  const G = { on: false, state: 'none', wild: true, t: 0, clock: 0, life: 100, max: 100, tough: 1, bite: 1, wave: 0, waves: [['boss']], left: 0, safe: 0, shield: 0, sharp: 0.45, cue: 0.62, keen: 0, boss: null, link: 0, none: false, slid: -9, cued: -9, flow: 0, threats: [], title: ['Fora do mapa'], name: LEV.name, next: [] };
  const RAGE = () => clamp01(G.clock / 45); // (the longer he is there, the less they leave him)
  let last = null; // (who it was, the last time)
  const other = (L) => (L === LEV ? BAS : LEV);
  function begin() {
    // (mostly not the one it was before; and never one that is at the last of the ship)
    W.back = 0;
    let L = last ? (R() < 0.72 ? other(last) : last) : R() < 0.5 ? LEV : BAS;
    if (L === LEV && (W.kill || (W.fall >= 0 && W.fall < 6))) L = BAS;
    Object.assign(G, { on: true, state: 'boss', t: 0, clock: 0, life: 100, safe: 0, shield: 0, keen: 0, slid: -9, cued: -9, flow: 0 });
    for (const X of both) X.n = Math.floor(R() * 3);
    // (the Leviathan, and there is a ship yet: through that first, and off; it is out of the dark
    // that it comes for him)
    if (L === LEV && W.fall < 0 && seen1()) { G.boss = last = L; G.name = L.name; L.mode = 'war'; W.hits = W.need; charge(); } else hunt(L);
    D.after = 3.4;
    say('start', L);
    say('roar', L);
  }
  // L is after him, from now on; from wherever it is, or out of the dark
  function hunt(L) {
    G.boss = last = L;
    G.name = L.name;
    // (the Leviathan has a ship to see to, while there is one)
    Object.assign(L, { done: 0, quota: 2 + (L === LEV && W.fall < 0 ? 0 : Math.floor(R() * 2)), t: 0, about: false, act: '', blow: null, k2: 0 });
    if (L.gone || L.mode === 'off') {
      const far = 1500;
      a.copy(S.p).addScaledVector(S.F, far).addScaledVector(S.Rt, (R() < 0.5 ? -1 : 1) * far * 0.6).addScaledVector(UP, far * 0.28);
      b.subVectors(S.p, a).normalize();
      L.path.length = 0;
      x3.crossVectors(UP, b).normalize();
      for (let i = 0; i < 440; i++) { const l = i * 9; L.path.push(new V3().copy(a).addScaledVector(b, -l).addScaledVector(x3, 260 * (1 - Math.cos(l / 520)))); }
      L.p.copy(a);
      L.h.copy(b);
      L.up.copy(UP);
      L.fv.copy(S.v);
      Object.assign(L, { gone: 0, vis: 0, lit: 1, pace: 900 });
    }
    L.mode = 'come';
  }
  // (whether he would see it: it is there on the screen, and not at the very edge of it; or he comes nearer)
  function seen1() {
    a.subVectors(D.p, S.p);
    const far = a.length();
    if (T.k < 0.6 || far > 5400) return false;
    if (far < 3600 && a.dot(S.v) > 70 * far && a.dot(S.F) > 0.45 * far) return true;
    if (!S.cam) return a.dot(S.F) > 0.80 * far;
    a.copy(D.p).project(S.cam);
    return a.z < 1 && Math.abs(a.x) < 0.86 && Math.abs(a.y) < 0.82;
  }
  // (off for a run at the ship)
  function charge() {
    Object.assign(W, { kill: 1, t0: 0, bite: -1 });
    W.out.set(1, 0, 0).applyQuaternion(D.q);
    if (W.out.dot(a.subVectors(LEV.p, D.p)) < 0) W.out.negate();
  }
  // It has had its turn: the other one's, then; or, now and again, it is not done yet.
  function turns(L) {
    if (!G.on || G.state === 'lost' || G.boss !== L || ++L.done < L.quota) return;
    const O = other(L);
    L.done = 0;
    L.quota = 2 + Math.floor(R() * 2);
    if (R() < 0.12 || (O === LEV && (W.kill || (W.hits > 1 && W.fall < 0) || (W.fall >= 0 && W.fall < 6)))) return;
    rest(L);
    hunt(O);
    say('swap', O, L);
    say('roar', O);
  }
  // (back to what it was at; and if there is no more of that, off into the dark)
  function rest(L) { Object.assign(L, { mode: L === LEV && W.fall >= 0 ? 'off' : 'leave', t: 0, act: '', load: 0, k2: 0, blow: null }); }
  // (off, or taken: they go back to what they were at)
  function end() {
    if (!G.on && G.state === 'none') return;
    G.on = false;
    G.state = 'none';
    G.boss = null;
    G.threats.length = 0;
    for (let i = bolts.length - 1; i >= 0; i--) if (bolts[i].him) bolts.splice(i, 1);
    for (const L of both) if (!L.gone && L.mode !== 'war' && L.mode !== 'off') rest(L);
  }
  function hurt(hard, from, kind) {
    if (!G.on || G.state === 'lost' || G.safe > 0) return false;
    if (S.slip && kind !== 'wall') { if (kind !== 'ram') evade(from, true); return false; }
    if (S.guard && G.shield <= 0 && kind !== 'beam') { G.shield = GUARD * 2; G.safe = 0.5; say('guard', from); return false; }
    const n = hard * (1 + G.clock / 45) * (S.armour ? 0.74 : 1) * (S.soft ? 0.88 : 1);
    G.life = Math.max(0, G.life - n);
    G.safe = kind === 'shot' ? 0.45 : 0.9;
    G.flow = 0;
    say('hurt', Math.min(n, 40), from, kind);
    if (G.life <= 0) { G.state = 'lost'; G.t = 0; say('lost'); }
    return true;
  }
  function evade(from, sharp, by = null) {
    if (G.clock - G.slid < 0.7) return;
    G.slid = G.clock;
    if (sharp) G.shield = Math.max(0, G.shield - 3);
    say('evade', from, sharp, by);
  }
  // (over to a side: what was after him goes on to where he was)
  function leapt() {
    let best = 9, from = null;
    const L = G.boss;
    if (L && L.blow && !L.blow.let && L.due > 0) { L.blow.let = true; best = L.due; from = L.p; }
    for (const B of bolts) if (B.him && B.due > -0.03 && !B.lost) { if (!B.let) { B.let = true; B.v.copy(S.v).add(B.rel); } B.lost = true; if (B.due < best) { best = B.due; from = B.p; } }
    if (from) evade(from, best < G.sharp);
  }
  const wound = (f, n, p) => { say('hit', f, p, 0, 'wall'); return true; }; // (it does not so much as notice)
  function clearer(Rt) {
    let k = 0;
    for (const o of G.threats) { b.subVectors(o.p, S.p); k -= (b.dot(Rt) / Math.max(1, b.length())) * (1.4 - o.due); }
    return Math.abs(k) < 0.04 ? (R() < 0.5 ? -1 : 1) : Math.sign(k);
  }

  // ---------- what flies ----------
  const bolts = [], MOST = low ? 26 : 60;
  function shell(from, to, pace, col, wide, more = {}) {
    if (bolts.length >= MOST) return null;
    const B = { p: from.clone(), v: new V3().subVectors(to, from).normalize().multiplyScalar(pace), t: 0, life: 3, col, wide, long: clamp(pace * 0.055, 20, 90), him: false, by: D, let: false, due: 9, T: 1, rel: new V3(), off: null, hard: 0, mark: null, ...more };
    bolts.push(B);
    return B;
  }
  function stepBolts(dt) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const B = bolts[i];
      B.t += dt;
      if (B.t > B.life) { bolts.splice(i, 1); continue; }
      if (B.him) {
        // (after him, wherever he turns, till right before it is there)
        if (!B.let && dt > 1e-6) {
          const q = clamp01((B.due - dt) / Math.max(1e-4, B.due));
          a.subVectors(B.p, S.was);
          if (B.off) a.sub(B.off);
          B.rel.copy(a).multiplyScalar((q - 1) / dt);
          B.due -= dt;
          if (B.due > 0.2) { b.copy(S.p).addScaledVector(a, q); if (B.off) b.add(B.off); B.v.subVectors(b, B.p).divideScalar(dt); } else { B.let = true; B.v.copy(S.v).add(B.rel); }
        } else B.due -= dt;
        c.subVectors(B.p, S.was);
        B.p.addScaledVector(B.v, dt);
        d.subVectors(B.p, S.p).sub(c);
        const l2 = d.lengthSq(), k = l2 > 0 ? clamp01(-c.dot(d) / l2) : 0, off = c.addScaledVector(d, k).length();
        if (off < 4.2 && G.on && !S.slip) {
          if (hurt(B.hard, B.p, 'shot')) shots.contact(a.copy(S.p), b.copy(B.rel).normalize().negate(), c.copy(B.rel).normalize(), S.v, 1.6, 1);
          bolts.splice(i, 1);
          continue;
        }
        if (off < 16 && !B.told && k > 0 && k < 1) { B.told = true; say('near', B); }
      } else {
        B.p.addScaledVector(B.v, dt);
        if (B.mark && B.p.distanceTo(B.mark.p) < B.mark.r) {
          a.subVectors(B.p, B.mark.p).normalize();
          if (T.k > 0.3) shots.contact(b.copy(B.mark.p).addScaledVector(a, B.mark.r), a, c.copy(B.v).normalize(), undefined, 7, B.col === ICE ? 0 : 1);
          flash(B.p, 58, B.col === ICE ? ICE : FIRE, 0.32);
          bolts.splice(i, 1);
          continue;
        }
      }
      w.copy(B.him ? B.rel : B.v).normalize();
      glow.put(1, a.copy(B.p).addScaledVector(w, -B.long * clamp01(B.t * 6)), B.p, B.wide, Math.min(1, (B.life - B.t) * 4) * (B.him ? (B.off ? ramp(B.p.distanceTo(eye), 14, 150) : mix(0.22, 1, ramp(B.p.distanceTo(eye), 14, 150))) : ramp(B.p.distanceTo(eye), 40, 260)), B.col);
      if (B.him && !B.off && B.due > 0) glow.put(4, B.p, B.p, Math.max(B.wide * 1.6, B.p.distanceTo(eye) * 0.022), 0.6, B.col);
    }
  }

  // ---------- the two that swim ----------
  // round to where dir is, as hard as it can turn; and on, that way
  function swim(L, dt, dir, pace, turn) {
    L.pace += clamp(pace - L.pace, -900 * dt, 1500 * dt);
    const off = Math.acos(clamp(L.h.dot(dir), -1, 1));
    if (off > 1e-4) {
      a.crossVectors(L.h, dir);
      if (a.lengthSq() < 1e-6) a.copy(L.up);
      a.normalize();
      const most = turn * dt, k = Math.min(off, most * Math.min(1, off * 3 + 0.15));
      L.h.applyAxisAngle(a, k).normalize();
      // (into the turn it lies over)
      b.crossVectors(a, L.h).multiplyScalar(clamp01(off * 1.6) * 0.9);
      d.copy(UP).multiplyScalar(0.55).add(b);
    } else d.copy(UP);
    d.addScaledVector(L.h, -d.dot(L.h)).normalize();
    L.up.lerp(d, damp(1.8, dt));
    L.up.addScaledVector(L.h, -L.up.dot(L.h)).normalize();
    L.v.copy(L.h).multiplyScalar(L.pace).add(L.fv);
    L.p.addScaledVector(L.v, dt);
  }
  // (round anything of the ship that is in the way, when it is not that it is after)
  function skirt(L, dir) {
    for (const o of D.balls) {
      a.subVectors(o, L.p);
      const l = a.length(), along = a.dot(dir);
      if (along < 0 || l > 520) continue;
      b.copy(dir).multiplyScalar(along).sub(a);
      const q = b.length(), least = 210;
      if (q < least) dir.addScaledVector(b.normalize(), (1 - q / least) * (1 - l / 620) * 0.8);
    }
    return dir.normalize();
  }
  const to = new V3(), dirs = new V3();
  function think(L, dt) {
    L.t += dt;
    const mine = G.on && G.boss === L, rage = RAGE(), hunts = mine && G.state !== 'lost', HEAD = L.big;
    // (it goes along with who it is after)
    a.copy(mine ? S.v : w.set(0, 0, 0));
    L.fv.lerp(a, damp(hunts ? 3.2 : 0.9, dt));
    to.subVectors(S.p, L.p);
    const far = to.length();
    dirs.copy(to).divideScalar(Math.max(far, 1));
    const faces = L.h.dot(dirs);
    let open = 0, load = 0, load2 = 0;
    if (L.mode === 'war' || L.mode === 'leave') {
      open = load2 = L === LEV ? siege(dt) : prowl(dt);
      if (L.mode === 'leave' && L.t > 2) L.mode = 'war';
    } else if (L.mode === 'off') {
      // off into the dark, away from whoever looks: its lights go out first
      if (L.t <= dt) L.want.subVectors(L.p, eye).normalize().multiplyScalar(0.9).addScaledVector(L.h, 0.8).addScaledVector(UP, 0.22).normalize();
      swim(L, dt, skirt(L, a.copy(L.want)), 1500, 1.1);
      const t = L.t * (mine ? 1.8 : 1); // (sooner, if it is coming back for him)
      L.lit = 1 - ramp(t, 0.9, 2.8);
      L.vis = Math.min(L.vis, 1 - ramp(t, 1.9, 4.4));
      if (L.vis <= 0) { L.gone = 1; say('gone', L); }
    } else if (L.mode === 'come') {
      // to him, from wherever that is
      swim(L, dt, dirs, far > 1500 ? 2300 : 900, 2.4);
      open = 0.5 * ramp(L.t, 0.1, 0.5) * (1 - ramp(L.t, 1.5, 2.2));
      L.vis = Math.min(1, L.vis + dt * 0.9);
      if ((far < 1150 && L.t > 1.4) || L.t > 6) { L.mode = 'round'; L.t = 0; L.side = R() < 0.5 ? -1 : 1; }
    } else if (L.mode === 'round') {
      // off to where it can have a run at him (before him, wherever he turns: what comes at him he
      // is to see coming); there, about; and as soon as it has him before it, that is it
      const near1 = 820 - 200 * rage;
      if (!L.about) {
        L.want.copy(S.p).addScaledVector(S.F, near1).addScaledVector(S.Rt, L.side * near1 * 0.45).addScaledVector(UP, near1 * 0.22 * Math.sin(L.n * 2.3 + 1));
        b.subVectors(L.want, L.p);
        const l = b.length();
        swim(L, dt, skirt(L, b.normalize()), clamp(l * 1.6, 560, 1250), 2.0 + 0.6 * rage);
        if (l < 240 || L.t > 2.6) { L.about = true; L.t = 0; }
      } else {
        swim(L, dt, b.copy(dirs), 380, 2.7 + 0.6 * rage);
        const seen = -dirs.dot(S.F);
        if (hunts && faces > 0.84 && far > 340 && (seen > 0.35 || L.t > 2.4)) {
          // (the Leviathan: its jaws, mostly, and every third time what is behind them. The Basilisk
          // would sooner keep its distance)
          L.act = L.acts[L.n++ % L.acts.length];
          L.t = 0;
          L.met = L.about = false;
          if (L.act === 'bite') { L.mode = 'strike'; L.T = L.due = mix(1.65, 1.15, rage) + clamp(far - 600, 0, 1500) / 2600; L.blow = { let: false }; } else { L.mode = L.act === 'beam' ? 'aim' : 'spit'; L.T = L.due = mix(1.3, 0.9, rage); L.out = 0; }
          say('tell', L);
        } else if (L.t > 3.2) { L.about = false; L.t = 0; L.side *= -1; }
      }
    } else if (L.mode === 'strike') {
      // on it comes, its jaws open: to be there when it said it would; the last of it, straight on
      L.due -= dt;
      if (!L.blow.let && L.due <= 0.22) L.blow.let = true;
      if (!L.blow.let) {
        a.subVectors(S.v, L.fv).multiplyScalar(Math.min(0.4, L.due)).add(to);
        const l = Math.max(0, a.length() - HEAD * 1.3);
        swim(L, dt, a.normalize(), clamp(l / Math.max(0.12, L.due), 260, 1500), 3.4);
      } else swim(L, dt, L.h, Math.max(L.pace, 760), 0);
      open = ramp(L.T - L.due, 0.1, 0.65) * (L.met ? 0 : 1);
      load2 = clamp01(1 - L.due / L.T);
      load = load2;
      // (whether he is between them)
      a.subVectors(S.p, L.p);
      const along = a.dot(L.h), off = b.copy(a).addScaledVector(L.h, -along).length();
      if (!L.met && along > -HEAD * 0.4 && along < HEAD * 2.5 && off < HEAD * 0.80) {
        if (S.slip) { if (!L.blow.told) { L.blow.told = true; evade(L.p, true); } } else {
          L.met = true;
          const f1 = b.copy(L.p).addScaledVector(L.h, HEAD * 1.4).clone();
          say('snap', L, f1);
          if (hurt(46, f1, 'blow')) { say('knock', L, L.h); shots.shower(S.p, L.h, low ? 14 : 40, 90, 0.12, S.v); }
        }
      }
      if (L.met && L.due < -0.12) { L.mode = 'past'; L.t = 0; L.blow = null; }
      if (L.blow && along < -HEAD * 0.4 && L.due < 0.15) { L.mode = 'past'; L.t = 0; L.blow = null; say('snap', L, L.p); }
      if (L.blow && L.due < -1.2) { L.mode = 'past'; L.t = 0; L.blow = null; }
    } else if (L.mode === 'past') {
      // (carried on by it: all the length of it goes by him)
      open = 0.3 * (1 - ramp(L.t, 0, 0.4));
      swim(L, dt, L.h, 820, 0);
      if (L.t > mix(0.75, 0.35, rage)) { L.mode = 'round'; L.t = 0; L.side = Math.sign(b.crossVectors(UP, dirs).dot(L.h)) || 1; L.act = ''; turns(L); }
    } else if (L.mode === 'aim') {
      // what burns in its throat: a line first, and then all of it down that line
      L.due -= dt;
      a.copy(to);
      swim(L, dt, a.normalize(), 240, 1.5);
      load = load2 = clamp01(1 - L.due / L.T);
      open = 0.75 * ramp(load, 0, 0.5) + 0.25;
      mouth(L, a);
      if (L.due > 0.16) L.dir.subVectors(S.p, a).addScaledVector(b.subVectors(S.v, L.fv), 0.1).normalize();
      if (L.due <= 0) { L.mode = 'beam'; L.t = 0; L.k2 = 1; say('beam', L); }
    } else if (L.mode === 'beam') {
      open = 1;
      load2 = 1;
      mouth(L, a);
      b.subVectors(S.p, a).normalize();
      const off = Math.acos(clamp(L.dir.dot(b), -1, 1));
      if (off > 1e-3) L.dir.lerp(b, Math.min(1, ((0.10 + 0.10 * rage) * dt) / off)).normalize();
      swim(L, dt, L.dir, 200, 0.8);
      a.subVectors(S.p, mouth(L, c));
      const along = a.dot(L.dir);
      if (along > 0 && along < 2600 && a.addScaledVector(L.dir, -along).length() < 11 && hurt(34, c, 'beam')) shots.contact(a.copy(S.p), b.copy(L.dir).negate(), L.dir, S.v, 2.4, 1);
      if (L.t > 0.95) { L.mode = 'round'; L.t = 0; L.k2 = 0; L.act = ''; L.side = R() < 0.5 ? -1 : 1; turns(L); }
    } else if (L.mode === 'spit') {
      // out of its throat, one after another: the first of them meant, and every second one after
      L.due -= dt;
      swim(L, dt, a.copy(to).normalize(), 260, 1.6);
      load = load2 = clamp01(1 - L.due / L.T);
      open = 0.25 + 0.6 * ramp(load, 0, 0.6);
      if (L.due <= 0) { const n = G.sharp > 0.5 || rage < 0.3 ? 4 : 5; if (-L.due > L.out * 0.15) spit(L, L.out++); if (L.out >= n) { L.mode = 'round'; L.t = 0; L.act = ''; L.side = R() < 0.5 ? -1 : 1; turns(L); } }
    } else if (L.mode === 'reel') {
      // (the guide's core, let go of: that much it does feel)
      open = 0.8;
      swim(L, dt, a.copy(dirs).negate(), 700, 1.4);
      if (L.t > 3.6) { if (mine) { L.mode = 'round'; L.t = 0; L.act = ''; } else rest(L); }
    }
    if (G.state === 'lost' && mine && L.mode !== 'past' && L.mode !== 'war' && L.mode !== 'off') { L.mode = 'past'; L.t = 0; L.blow = null; L.k2 = 0; }
    L.open += (open - L.open) * damp(open > L.open ? 6 : 16, dt);
    L.load = load;
    L.glow += (load2 - L.glow) * damp(7, dt);
  }
  const mouth = (L, o) => o.copy(L.p).addScaledVector(L.h, L.big * 1.25);
  // (one of them at him: k, which one; every second goes wide of him)
  function spit(L, k) {
    mouth(L, a);
    const far = a.distanceTo(S.p), due = 0.95 + far / 2600;
    shell(a, S.p, 900, L.col, 3.4, { him: true, by: L, due, T: due, life: due + 0.9, hard: 14, off: k % 2 ? new V3(R() - 0.5, R() - 0.5, R() - 0.5).setLength(14 + 14 * R()) : null, long: clamp((far / due) * 0.07, 16, 60) });
    flash(a, 90, L.col, 0.22);
    say('shot', L, a);
  }
  // The Leviathan, at the ship. How far open its jaws are is what comes of it.
  const heart = (o) => o.set(0, 0, HALVES).multiplyScalar(SHIP).applyQuaternion(D.q).add(D.p);
  function siege(dt) {
    const L = LEV, sees = T.k > 0.3;
    W.t += dt;
    if (W.fall >= 0) {
      // (on, clear of it all; one more roar; and off)
      swim(L, dt, a.copy(L.h).addScaledVector(UP, 0.12).normalize(), 1250, 0.7);
      if (W.fall > 0.9) { rest(L); say('roar', L); }
      return 0.5 * (1 - ramp(W.fall, 0.1, 0.8));
    }
    if (W.kill) {
      heart(c);
      if (W.kill === 1) {
        // off, square to the ship, as far as it needs for a run at it
        L.want.copy(c).addScaledVector(W.out, G.on ? 950 : 1250).addScaledVector(UP, 130);
        dirs.subVectors(L.want, L.p);
        const l = dirs.length();
        swim(L, dt, skirt(L, dirs.normalize()), clamp(l * 1.4, 520, 1300), 2.2);
        W.t0 += dt;
        W.wait = seen1() ? 0 : W.wait + dt;
        if (W.wait > 1.2) { Object.assign(W, { kill: 0, wait: 0, go: 0.5 }); if (G.on && G.boss === L) hunt(L); return 0; } // (he looks elsewhere: another time)
        if ((l < 260 || W.t0 > 5) && !W.wait) { W.kill = 2; W.t0 = 0; say('tell', L); }
        return 0;
      }
      W.t0 += dt;
      dirs.subVectors(c, L.p);
      const l = dirs.length(), on1 = L.h.dot(dirs.normalize());
      swim(L, dt, dirs, on1 > 0.9 ? 1500 : 420, 3.0);
      if (l < L.big * 1.9 || W.t0 > 6) fall();
      return ramp(l, 1000, 620);
    }
    if (W.bite < 0) {
      // round it, close
      W.turn += dt * 0.55 * W.side;
      const far = 600 + 150 * Math.sin(W.t * 0.31);
      L.want.set(Math.cos(W.turn) * far, 190 * Math.sin(W.turn * 1.7 + 1), Math.sin(W.turn) * far).add(D.p);
      dirs.subVectors(L.want, L.p);
      const l = dirs.length();
      swim(L, dt, skirt(L, dirs.normalize()), clamp(l * 0.9, 300, l > 1500 ? 1300 : 520), 1.15);
      if (sees && (W.go -= dt) < 0 && l < 800) {
        if (W.hits < W.need) { W.bite = [1, 7, 2, 6][(W.hits + (W.side > 0 ? 0 : 2)) % 4]; W.t0 = 0; } else {
          // (the last of it is for him to see: not till he has it before him, or is on his way to it)
          if (seen1()) charge();
        }
      }
      return 0;
    }
    // a bite out of it
    const o = D.balls[W.bite];
    W.t0 += dt;
    dirs.subVectors(o, L.p);
    const l = dirs.length(), open = ramp(l, 620, 300) * (l > 150 ? 1 : 0);
    swim(L, dt, dirs.normalize(), l < 420 ? 700 : 560, 1.9);
    if (l < HULLS[W.bite].r * SHIP + 96 || W.t0 > 7) {
      if (W.t0 <= 7) {
        a.copy(L.p).addScaledVector(L.h, L.big * 1.6);
        boom(a, 46);
        say('snap', L, a);
        W.hits++;
        D.hp = 1 - W.hits / (W.need + 1);
        for (let i = 0; i < 3; i++) D.wounds.push({ l: new V3((R() - 0.5) * 9, 2 + R() * 3, HULLS[W.bite].z + (R() - 0.5) * 6), t: 0, life: 40, next: 0, host: HULLS[W.bite].z < HALVES ? 0 : 1 });
        tear(a, low ? 5 : 16, D.v, 150);
        if (T.k > 0.2) { blast.fire(a, D.v, 105, 2.6); blast.spray(a, D.v, low ? 70 : 260, 420, 24); }
      }
      W.bite = -1;
      W.go = G.on ? 0.4 + 0.6 * R() : 1.0 + 1.2 * R();
      W.side *= R() < 0.5 ? -1 : 1;
      W.turn = Math.atan2(L.p.z + L.h.z * 700 - D.p.z, L.p.x + L.h.x * 700 - D.p.x);
    }
    return open;
  }
  // The Basilisk, till it is its turn: round all of it, wide, up and over and down again; and at him,
  // now and then, once there is no ship any more to do that.
  function prowl(dt) {
    const L = BAS;
    L.turn = (L.turn || 0) + dt * 0.34;
    const far = 1250 + 260 * Math.sin(L.turn * 0.7 + 2);
    L.want.set(Math.cos(L.turn) * far, 420 * Math.sin(L.turn * 1.6 + 0.5), Math.sin(L.turn) * far).add(D.p);
    dirs.subVectors(L.want, L.p);
    const l = dirs.length();
    swim(L, dt, skirt(L, dirs.normalize()), clamp(l * 1.1, 420, l > 1500 ? 1500 : 640), 1.0);
    return W.fall >= 0 && G.on ? ramp(L.spits, 0.9, 0.1) : 0;
  }
  // (what the ship had for him was its guns. Once it is gone, that is the Basilisk's to see to, over
  // and above whatever is after him)
  function pelt(dt) {
    const L = BAS, B = G.boss;
    if (!G.on || G.state !== 'boss' || W.fall < 1.5 || L.p.distanceTo(S.p) > 4200) { L.spits = Math.max(L.spits, 1.5); return; }
    if ((L.spits -= dt) > 0 || /aim|beam|spit|reel/.test(L.mode) || B.mode === 'aim' || B.mode === 'beam' || (B.blow && B.due < 0.9)) return;
    for (let k = 0; k < 3; k++) spit(L, k * 2 % 3);
    L.spits = mix(3.0, 1.7, RAGE());
  }
  // Its links, along where it has been.
  function trail(L, dt) {
    const P = L.path, N = L.N, GAP = L.size * LINK, downs = L.downs;
    if (L.fv.lengthSq() > 1) for (const p of P) p.addScaledVector(L.fv, dt);
    if (!P.length || P[0].distanceTo(L.p) > 9) { const o = P.length > 440 ? P.pop() : new V3(); P.unshift(o.copy(L.p)); }
    let i = 0, gone = 0, x = L.p, y = P[0], l = x.distanceTo(y);
    const root1 = L.big * L.neck + GAP * 0.42;
    for (let k = 0; k <= N; k++) {
      const E = L.seg[k], at = root1 + (downs[k] ?? (downs[k] = k ? downs[k - 1] + GAP * 0.485 * (wideAt(k - 1, N) + wideAt(k, N)) : 0));
      while (gone + l < at && i < P.length - 1) { gone += l; x = P[i]; y = P[++i]; l = x.distanceTo(y); }
      E.p.copy(x).lerp(y, l > 1e-3 ? Math.min(1, (at - gone) / l) : 0);
      E.s = wideAt(k, N);
    }
    // (a wave goes down it, slowly; and each is turned as the one before it, a little righted)
    const u = z3.copy(L.up).clone(), [side, high] = L.wave;
    for (let k = 0; k <= N; k++) {
      const E = L.seg[k], q = k ? L.seg[k - 1].p : a.copy(L.p).addScaledVector(L.h, -L.big * 0.5), r = L.seg[Math.min(N, k + 1)].p;
      E.f.subVectors(q, k === N ? E.p : r);
      if (E.f.lengthSq() < 1) E.f.copy(k ? L.seg[k - 1].f : L.h); else E.f.normalize();
      u.addScaledVector(UP, 0.03).addScaledVector(E.f, -u.dot(E.f)).normalize();
      E.u.copy(u);
    }
    for (let k = 1; k <= N; k++) { const E = L.seg[k], q = ramp(k, 0, 10); b.crossVectors(E.u, E.f); E.p.addScaledVector(b, q * side * Math.sin(time.value * 2.1 - k * 0.42)).addScaledVector(E.u, q * high * Math.sin(time.value * 1.3 - k * 0.31)); }
  }
  function draw(L, dt) {
    const { head, jaws, N, big, size, col } = L, seen = T.k * L.vis, X = L.mat;
    L.body.visible = !L.gone && seen > 0.004;
    X.uGone.value = 1 - seen;
    X.uLit.value = L.lit;
    if (!L.body.visible) return;
    const bright = seen * L.lit;
    head.position.copy(L.p);
    head.quaternion.copy(frame(L.h, L.up, q4));
    head.scale.setScalar(big);
    const chew = L.open * (L.gape + 0.03 * Math.sin(time.value * 31)) + 0.012 * Math.sin(time.value * 1.7);
    jaws.forEach((h, i) => { h.rotation.y = Math.max(-0.02, chew + 0.05 * L.open * Math.sin(time.value * 5 + i * 1.9)); });
    L.maw.rotation.z += dt * (0.8 + 14 * L.glow);
    let i0 = 0, i1 = 0;
    for (let k = 0; k < N; k++) {
      const E = L.seg[k], s = size * E.s;
      frame(E.f, E.u, qa).multiply(q4.setFromAxisAngle(z3.set(0, 0, 1), L.wave[2] * Math.sin(time.value * 1.1 - k * 0.3)));
      m4.compose(E.p, qa, s3.setScalar(s));
      if (k % 5 !== 3) { L.links.setMatrixAt(i0++, m4); continue; }
      L.drives.setMatrixAt(i1++, m4);
      // (what drives it)
      if (bright > 0.05) for (const [x, y, wide] of L.jets) {
        a.set(x, y, -0.95).multiplyScalar(s).applyQuaternion(qa).add(E.p);
        b.copy(a).addScaledVector(E.f, -s * (0.9 + 1.6 * clamp01(L.pace / 1200)) * (0.9 + 0.2 * R()));
        glow.put(0, a, b, s * wide, 0.75 * bright, col);
      }
    }
    L.links.instanceMatrix.needsUpdate = L.drives.instanceMatrix.needsUpdate = true;
    const E = L.seg[N];
    L.tail.position.copy(E.p);
    L.tail.quaternion.copy(frame(E.f, E.u, qa));
    L.tail.scale.setScalar(size * E.s * 1.25);
    // what burns in its throat; and what comes out of it
    mouth(L, a);
    const g = L.glow;
    if (g > 0.02) glow.put(4, a, a, big * (0.6 + 1.5 * g), 0.42 * g * bright, col);
    if (L.mode === 'aim') glow.put(2, a, b.copy(a).addScaledVector(L.dir, 2600), 1.6 + 1.6 * L.load, 0.4 + 0.9 * L.load, col);
    if (L.mode === 'beam') {
      const k = Math.min(1, L.t * 12) * (1 - ramp(L.t, 0.72, 0.95));
      b.copy(a).addScaledVector(L.dir, 2600);
      glow.put(3, a, b, 13 * k, k, col);
      glow.put(3, a, b, 30 * k, 0.35 * k, col);
      glow.put(4, a, a, 150, k, col);
    }
    X.uLampP.value[0].set(a.x, a.y, a.z, 260);
    X.uLampC.value[0].set(col[0], col[1], col[2]).multiplyScalar((L === LEV ? 3.4 : 4.4) * (0.12 + 1.5 * g) * L.lit);
    X.uHot.value = 0.25 + 0.25 * Math.sin(time.value * 2.2) + (G.boss === L ? 0.45 : 0) + g;
    if (L === LEV) { navM.uniforms.uLampP.value[0].copy(X.uLampP.value[0]); navM.uniforms.uLampC.value[0].copy(X.uLampC.value[0]); }
  }

  // ---------- the Dreadnought ----------
  function boom(p, r) {
    flash(p, r * 6, FIRE, 0.7);
    if (T.k > 0.25) shots.burst(p, w.set(0, 0, 0), r, 1);
    say('boom', p, r);
  }
  // What is torn up at p: n plates of it, thrown every way, as fast as that. Nothing holds them out
  // there: they go on.
  const y4 = new V3();
  function tear(p, n, v, pace, wide = 60) {
    for (let i = 0; i < n; i++) {
      const o = chips[chip = (chip + 1) % SHARDS];
      y4.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
      o.p.copy(p).addScaledVector(y4, wide * R());
      o.v.copy(v).addScaledVector(y4, pace * (0.25 + 1.1 * R() * R() + 0.25 * R()));
      o.axis.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
      o.s = 5 + 22 * R() * R() * R() + 5 * R();
      o.a = R() * TAU;
      o.w = (0.5 + 3 * R()) * (18 / (o.s + 8));
    }
  }
  // It is gone through: and all of it goes.
  function fall() {
    const L = LEV, side = z3.copy(L.h).clone();
    W.fall = 0;
    W.kill = 0;
    W.out.copy(side);
    Object.assign(D, { gone: 1, mode: 'wreck', load: 0 });
    a.set(0, 0, 1).applyQuaternion(D.q);
    for (const B of bits) {
      B.q.copy(D.q);
      B.o.copy(B.c).multiplyScalar(SHIP).applyQuaternion(D.q).add(D.p);
      B.off = 0;
      B.spin = 0;
      if (B.i > 1) continue;
      // (its two halves: thrown apart by it, and then as slow as anything of that size)
      const s = B.i ? 1 : -1;
      B.v.copy(a).multiplyScalar(s * (B.i ? 170 : 130)).addScaledVector(side, 46).add(D.v);
      B.v1.copy(a).multiplyScalar(s * (B.i ? 26 : 17)).addScaledVector(side, 9).addScaledVector(UP, s * 5).add(D.v);
      B.axis.crossVectors(a, side).multiplyScalar(s).addScaledVector(a, 0.55 * s).normalize();
      B.spin = B.i ? 0.13 : 0.075;
    }
    D.gun.forEach((g, i) => { const B = bits[PIECES.indexOf(GUN_ON[i])]; g.on = B; place3(B, m4); g.rel.copy(m4).invert().multiply(g.m); });
    heart(c);
    flash(c, 1500, HEART, 1.5, 3000);
    flash(c, 640, FIRE, 2.6);
    if (T.k > 0.2) {
      shots.burst(c, D.v, 95, 1);
a.set(0, 0, 1).applyQuaternion(D.q);
      blast.fire(c, D.v, 430, 8, 0, a, 1.25);
      blast.spray(c, D.v, low ? 420 : 1500, 760, 60);
      // (and all along it, as that runs from one end of it to the other)
      blast.spray(D.p, D.v, low ? 160 : 520, 330, 70, 0.35, b.copy(a).multiplyScalar(56 * SHIP));
      shots.puff(2, c, D.v, 90, 1500, 2.2);
    }
    tear(c, low ? 22 : 70, D.v, 330, 90);
    say('fall', D, c);
  }
  // (where a piece of it is, for one of its own units)
  const s15 = new V3(SHIP, SHIP, SHIP), m5 = new THREE.Matrix4();
  const place3 = (B, m) => m.compose(B.o, B.q, s15).multiply(m5.makeTranslation(-B.c.x, -B.c.y, -B.c.z));
  function wreck(dt) {
    const was = W.fall;
    W.fall += dt;
    D.v.multiplyScalar(1 - damp(0.05, dt));
    D.p.addScaledVector(D.v, dt);
    for (const B of bits) {
      const due = TORN[B.name] ?? 1e9;
      if (B.i > 1 && !B.off && W.fall < due) {
        // (still on, whichever way that goes)
        const H = bits[B.host];
        B.q.copy(H.q);
        B.o.subVectors(B.c, H.c).multiplyScalar(SHIP).applyQuaternion(H.q).add(H.o);
      } else {
        if (B.i > 1 && !B.off) {
          // off it comes: out from what it was on, for good
          const H = bits[B.host], last1 = B.name === 'engine';
          B.off = 1;
          a.set(0, 0, 1).applyQuaternion(H.q);
          b.subVectors(B.o, H.o);
          b.addScaledVector(a, -0.72 * b.dot(a));
          if (b.lengthSq() < 1) b.copy(UP);
          b.normalize().addScaledVector(d.set(R() - 0.5, R() - 0.5, R() - 0.5), 0.5).normalize();
          B.v.copy(H.v1).addScaledVector(b, (B.name === 'spine' ? 120 : last1 ? 70 : 62) + 64 * R());
          if (last1) B.v.addScaledVector(a, -105);
          B.v1.copy(B.v);
          B.axis.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
          B.spin = 0.25 + 0.75 * R();
          const k = last1 ? 1 : 0;
          flash(B.o, k ? 1050 : 330, k ? HEART : FIRE, k ? 1.2 : 0.75, k ? 2400 : 420);
          if (T.k > 0.2) {
            shots.burst(B.o, H.v1, k ? 78 : 40, 1);
blast.fire(B.o, H.v1, k ? 330 : 120 + 40 * R(), k ? 5.5 : 3.2, 0, k ? a : null, 1.2);
            blast.spray(B.o, H.v1, (low ? 60 : 230) * (k ? 3 : 1), k ? 620 : 380, B.r * SHIP * 0.45);
          }
          tear(B.o, Math.round((low ? 4 : 13) * (1 + 2.2 * k)), H.v1, k ? 300 : 210, B.r * SHIP * 0.4);
          say('boom', B.o, k ? 90 : 44);
        }
        if (B.i < 2) B.v.lerp(B.v1, damp(1.1, dt));
        B.o.addScaledVector(B.v, dt);
        B.q.premultiply(q4.setFromAxisAngle(B.axis, B.spin * dt));
      }
      place3(B, B.m.matrix);
      B.m.matrixWorldNeedsUpdate = true;
    }
    D.gun.forEach((g, i) => { place3(g.on, m4).multiply(g.rel); guns.setMatrixAt(i, m4); });
    guns.instanceMatrix.needsUpdate = true;
    HULLS.forEach((H, i) => { const B = bits[H.z < HALVES ? 0 : 1]; D.balls[i].set(0, H.y, H.z).sub(B.c).multiplyScalar(SHIP).applyQuaternion(B.q).add(B.o); });
    // (its lights: a few last tries; and then there are only its torn edges, and they cool)
    const X = navM.uniforms, t = W.fall;
    X.uFoe.value.w = t > 2.9 ? 1 : 0.55 + 0.45 * (Math.sin(t * 47) * Math.sin(t * 13.7) > 0.1 ? 1 : 0);
    X.uWorn.value = 0.72 * ramp(t, 1.5, 16);
    X.uHot.value = 0.18 + 1.5 * Math.exp(-t * 0.09) * (0.85 + 0.15 * Math.sin(t * 2.3));
    if (was < 0.5 && t >= 0.5) flash(heart(c), 900, FIRE, 1.4, 1800);
  }
  // (what is torn off, on its way)
  function drift(dt) {
    let any = false;
    for (let i = 0; i < SHARDS; i++) {
      const o = chips[i];
      if (!o.s) continue;
      any = true;
      o.p.addScaledVector(o.v, dt);
      o.a += o.w * dt;
      shards.setMatrixAt(i, m4.compose(o.p, q4.setFromAxisAngle(o.axis, o.a), s3.setScalar(o.s)));
    }
    shards.visible = any;
    if (any) shards.instanceMatrix.needsUpdate = true;
  }
  const wants = new V3(), up1 = new V3();
  function broadside(dt) {
    // (on, slowly, as it has been for as long as anyone remembers)
    D.yaw += 0.006 * dt;
    D.list += (0.085 * W.hits - D.list) * damp(0.35, dt);
    D.q.setFromEuler(e4.set(0.05 + 0.02 * Math.sin(time.value * 0.2) + 0.5 * D.list, D.yaw, 0.10 + 0.03 * Math.sin(time.value * 0.13) + D.list, 'YXZ'));
    D.v.set(0, 0, 24).applyQuaternion(D.q);
    D.p.addScaledVector(D.v, dt);
    HULLS.forEach((H, i) => D.balls[i].set(0, H.y, H.z).multiplyScalar(SHIP).applyQuaternion(D.q).add(D.p));
    ship.position.copy(D.p);
    ship.quaternion.copy(D.q);
    ship.scale.setScalar(SHIP);
    // (the more of it is bitten, the less of its light there is)
    const X = navM.uniforms, bad = W.hits / W.need;
    X.uFoe.value.w = bad * 0.75 * (Math.sin(time.value * 23) * Math.sin(time.value * 5.3 + 1) > 0.55 - 0.7 * bad ? 1 : 0.25);
    X.uWorn.value = 0;
    X.uHot.value = 0.5 * bad;
    const near1 = D.p.distanceTo(S.p), him = G.on && G.state !== 'lost' && near1 < 2700;
    D.load = 0;
    D.after -= dt;
    D.gun.forEach((g, i) => {
      const [x, y, z, turn] = GUNS[i];
      g.p.set(x, y, z).multiplyScalar(SHIP).applyQuaternion(D.q).add(D.p);
      up1.set(-Math.sin(turn), Math.cos(turn), 0).applyQuaternion(D.q);
      g.n.copy(up1);
      // (half of them on him, if there is a him; the others on what they were always on)
      g.him = him && i % 2 === 0;
      const L = !BAS.gone && i % 4 === 1 ? BAS : LEV, E = L.seg[Math.min(L.N, 4 + ((i * 5 + g.i * 3) % (L.N - 4)))];
      wants.subVectors(g.him ? S.p : E.p, g.p).normalize();
      const over = wants.dot(up1);
      g.sees = over > -0.12;
      if (!g.sees) wants.addScaledVector(up1, 0.05 - over).normalize();
      g.to.lerp(wants, damp(g.him ? 4 : 1.8, dt)).normalize();
      g.kick *= 1 - damp(7, dt);
      // it stands on that side of the hull, and looks along where it aims
      z3.copy(g.to).addScaledVector(up1, -g.to.dot(up1) * 0.45).normalize();
      x3.crossVectors(up1, z3).normalize();
      y3.crossVectors(z3, x3);
      qa.setFromRotationMatrix(m4.makeBasis(x3, y3, z3));
      guns.setMatrixAt(i, g.m.compose(a.copy(g.p).addScaledVector(z3, -g.kick * 9), qa, s3.setScalar(SHIP * 0.92)));
      // (and those that are bitten off it are still)
      g.dead = i >= GUNS.length - W.hits;
      if (g.dead) g.sees = false;
      if ((g.t -= dt) > 0 || g.him || !g.sees) return;
      g.t = 1.5 + 2.4 * R();
      g.i++;
      if (T.k < 0.04 && R() < 0.4) return;
      g.kick = 1;
      const s = g.i % 2 ? 1 : -1;
      a.set(s * MUZZLE[0], MUZZLE[1], MUZZLE[2]).multiplyScalar(SHIP * 0.92).applyQuaternion(qa).add(g.p);
      b.copy(E.p).addScaledVector(L.v, a.distanceTo(E.p) / 1500);
      shell(a, b, 1500, ICE, 5.5, { mark: { get p() { return E.p; }, r: L.size * E.s * 1.15 }, life: 2.2 });
      flash(a, 46, ICE, 0.16);
      if (near1 < 3000) say('shot', D, a);
    });
    guns.instanceMatrix.needsUpdate = true;
    // and a salvo for him: one of it meant, the rest round that
    if (him && D.after < 0.55) D.load = 1 - Math.max(0, D.after) / 0.55;
    const L = G.boss;
    if (him && D.after < 0 && !(L.blow && L.due < 0.9) && L.mode !== 'aim' && L.mode !== 'beam') {
      D.after = mix(3.1, 1.8, RAGE());
      let k = 0;
      for (const g of D.gun) {
        if (!g.him || !g.sees || k > 2) continue;
        a.copy(g.p).addScaledVector(g.n, SHIP).addScaledVector(g.to, SHIP * 5);
        const far = a.distanceTo(S.p), due = 1.0 + far / 3600 + k * 0.16;
        shell(a, S.p, 900, ICE, 2.8, { him: true, due, T: due, life: due + 0.9, hard: 15, off: k ? new V3(R() - 0.5, R() - 0.5, R() - 0.5).setLength(16 + 14 * R()) : null, long: clamp((far / due) * 0.07, 16, 60) });
        g.kick = 1;
        flash(a, 60, ICE, 0.2);
        k++;
      }
      if (k) say('shot', D, D.p);
    }
    // its engines
    if (T.k > 0.05) [[0, 0], [3.0, 1.35], [-3.0, 1.35], [-3.0, -1.45]].forEach(([x, y], i) => {
      if (i > 3 - W.hits || (i === 3 - W.hits && W.hits && R() < 0.5)) return; // (one of them less with every bite; and the next about to go)
      a.set(x, y, -30.8).multiplyScalar(SHIP).applyQuaternion(D.q).add(D.p);
      b.set(x, y, -44 - 3 * R()).multiplyScalar(SHIP).applyQuaternion(D.q).add(D.p);
      glow.put(0, a, b, SHIP * 1.15, 0.7 * T.k, ICE);
    });
  }
  // (where it is alight, whole or not)
  function burn(dt) {
    for (let i = D.wounds.length - 1; i >= 0; i--) {
      const O = D.wounds[i];
      if ((O.t += dt) > O.life) { D.wounds.splice(i, 1); continue; }
      if (W.fall < 0) a.copy(O.l).multiplyScalar(SHIP).applyQuaternion(D.q).add(D.p);
      else { const B = bits[O.host]; a.copy(O.l).sub(B.c).multiplyScalar(SHIP).applyQuaternion(B.q).add(B.o); }
      const k = 1 - O.t / O.life;
      glow.put(4, a, a, (70 + 26 * Math.sin(time.value * 17 + i * 2)) * (0.5 + 0.5 * k), 0.55 * k * T.k, FIRE);
      if ((O.next -= dt) < 0 && T.k > 0.3) { O.next = (low ? 0.9 : 0.42) * (1 + D.wounds.length * 0.12); shots.puff(R() < 0.75 ? 1 : 2, a, b.set(R() - 0.5, R() + 0.2, R() - 0.5).multiplyScalar(40), 16, 70, 1.8); if (R() < 0.4) shots.shower(a, b.normalize(), 4, 130, 0.8); }
    }
  }

  // ---------- what is solid ----------
  function balls(each) {
    for (const L of both) {
      if (L.gone || L.vis < 0.5) continue;
      for (let k = 0; k <= L.N; k++) { const E = L.seg[k]; each(E.p, L.size * E.s * 1.06, L); }
      each(L.p, L.big, L);
    }
    const whole = W.fall < 0;
    D.balls.forEach((p, i) => { if (whole || HULLS[i].z < 6 || HULLS[i].z > 14) each(p, HULLS[i].r * SHIP * (whole ? 0.92 : 0.75), whole ? D : WRECK); });
  }
  // out of all of that: p, so large. → what it was against; n: which way out that was
  function solid(p, r, n) {
    let hit = null, deep = 0;
    if (!made || !T.at || T.k < 0.3) return null;
    balls((o, r1, who) => {
      if (o === who.p && (who.mode === 'strike' || who.mode === 'past')) return; // (its mouth is another matter)
      c.subVectors(p, o);
      const l = c.length(), least = r1 + r;
      if (l >= least || l < 1e-3) return;
      c.divideScalar(l);
      p.addScaledVector(c, least - l);
      if (least - l > deep) { deep = least - l; hit = who; n.copy(c); }
    });
    return hit;
  }
  function cast(p, way, far, pad) {
    let t = far, who = null;
    const at = new V3();
    balls((o, r1, f) => {
      c.subVectors(o, p);
      const along = c.dot(way), r = r1 + pad, off2 = c.lengthSq() - along * along;
      if (along < 0 || off2 > r * r) return;
      const x = along - Math.sqrt(r * r - off2);
      if (x > -2 && x < t) { t = Math.max(0, x); who = f; at.copy(o); }
    });
    if (!who) return null;
    const q = p.clone().addScaledVector(way, t);
    return { o: who === WRECK ? { wall: true, wild: true, p: at, r: 1, v: null } : who, t, p: q, l: q, n: new V3().subVectors(q, at).normalize() };
  }

  // ---------- what is on its way to him ----------
  function watch() {
    const Q = G.threats;
    Q.length = 0;
    if (!G.on || G.state === 'lost') return;
    const L = G.boss;
    if ((L.mode === 'strike' && !L.met) && L.due > -0.02 && L.due < 1.5) Q.push({ by: L, due: Math.max(0.01, L.due), T: L.T, p: L.p });
    if (L.mode === 'aim') Q.push({ by: L, due: L.due, T: L.T, p: L.p });
    let B1 = null;
    for (const B of bolts) if (B.him && !B.off && !B.lost && B.due > -0.02 && B.due < 1.35 && (!B1 || B.due < B1.due)) B1 = B;
    if (B1) Q.push({ by: B1.by, due: B1.due, T: B1.T, p: B1.p });
    for (const o of Q) if (o.due < G.cue && o.due > 0.1 && !S.slip && G.clock - G.cued > 0.42) { G.cued = G.clock; say('now', o); break; }
  }

  // ---------- a moment ----------
  // I: as the arena has it (flight-arena.js). It is shown by how far off it is from whoever looks
  function step(dt, I) {
    S.cam = I.cam;
    S.was.copy(S.p);
    S.p.copy(I.p); S.v.copy(I.v); S.F.copy(I.F); S.Rt.copy(I.R); S.Up.copy(I.U);
    if (S.was.distanceTo(S.p) > 500) S.was.copy(S.p);
    Object.assign(S, { guard: I.guard, armour: I.armour, soft: I.soft, dash: I.dash, slip: I.slip });
    G.sharp = I.learn ? 0.60 : 0.45;
    G.cue = I.learn ? 0.80 : 0.62;
    if (I.leap !== S.leap) { if (S.leap !== undefined && G.on) leapt(); S.leap = I.leap; }
    const cut = eye.distanceTo(I.eye) > 60 + 3000 * dt; // (whoever looks is rushed there, faster than anyone flies: no time for it to come up)
    eye.copy(I.eye);
    U.uAspect.value = I.aspect;
    U.uPxH.value = 1.6 / I.h;
    glow.start();
    T.since += dt;
    const live = made && T.at && I.on, far = T.at ? Math.min(D.p.distanceTo(eye), G.on && G.boss && !G.boss.gone ? G.boss.p.distanceTo(eye) : 1e9) : 1e9;
    // (somewhere else: gone from there first)
    if (made && T.next && cut) { stand(T.next.p, T.next.home); T.next = null; }
    const seen = live && !T.next ? 1 - ramp(far, WILD.seen[1], WILD.seen[0]) : 0;
    T.k += cut ? seen - T.k : clamp(seen - T.k, -dt * 1.6, dt * (G.on ? 1.6 : 0.8));
    if (made && T.next && T.k < 0.004) { stand(T.next.p, T.next.home); T.next = null; }
    // (nobody there to see it, and the ship is gone: the next time there is one)
    if (made && T.at && T.k < 0.004 && !G.on && W.fall > 8) stand(T.at, T.home);
    root.visible = !!made && T.k > 0.004;
    blast.step(dt, I.aspect, I.h, live ? T.k : 0);
    if (!live) { glow.done(); return; }
    navM.uniforms.uGone.value = 1 - T.k;
    if (G.on) {
      G.t += dt;
      if (G.state === 'boss') G.clock += dt;
      G.safe = Math.max(0, G.safe - dt);
      G.shield = Math.max(0, G.shield - dt);
      const V = I.nova;
      for (const L of both) if (V && V.busy && !L.gone && L.mode !== 'off' && !(L === LEV && L.mode === 'war' && (W.kill || W.fall >= 0)) && L.waved !== V.T.c.x && L.p.distanceTo(V.T.c) < V.T.R + L.big) { L.waved = V.T.c.x; Object.assign(L, { mode: 'reel', t: 0, blow: null, k2: 0, act: '', load: 0 }); say('roar', L, true); }
      if (V && V.busy) for (const B of bolts) if (B.him && B.p.distanceTo(V.T.c) < V.T.R) B.t = 1e9;
    }
    // (it was him it was after: back it comes)
    if (G.on && G.state === 'boss' && G.boss.gone && (W.back += dt) > 0.7) { hunt(G.boss); say('back', G.boss); say('roar', G.boss); }
    for (const L of both) if (!L.gone) { think(L, dt); trail(L, dt); }
    pelt(dt);
    const whole = W.fall < 0;
    if (whole) broadside(dt); else wreck(dt);
    burn(dt);
    drift(dt);
    ship.visible = whole;
    for (const B of bits) B.m.visible = !whole;
    if (root.visible) for (const L of both) draw(L, dt);
    stepBolts(dt);
    // what has gone off, as far as that is to be seen
    flare.k *= 1 - damp(flare.out, dt);
    if (flare.k < 0.02) flare.r = 420;
    for (const X of mats) { X.uLampP.value[1].set(flare.p.x, flare.p.y, flare.p.z, flare.r); X.uLampC.value[1].set(flare.c[0], flare.c[1], flare.c[2]).multiplyScalar(3.2 * flare.k); }
    for (let i = flashes.length - 1; i >= 0; i--) {
      const F = flashes[i];
      if ((F.t += dt) > F.life) { flashes.splice(i, 1); continue; }
      const l = F.p.distanceTo(eye), k = Math.pow(1 - F.t / F.life, 2);
      glow.put(4, F.p, F.p, Math.max(F.wide, l * 0.010) * (0.7 + 0.5 * (F.t / F.life)), k * (0.9 - 0.72 * ramp(l, 5400, 7600)) * (1 - ramp(l, 11000, 15000)), F.col); // (from in the map, hardly: there are other things to see there)
    }
    watch();
    glow.done();
  }

  // (how far off the nearest of them is that is still about)
  const near = (p) => Math.min(LEV.gone ? 1e9 : LEV.p.distanceTo(p), BAS.p.distanceTo(p), D.gone ? 1e9 : D.p.distanceTo(p));
  return {
    seen1, root, G, foes, bolts, on, T, L: LEV, B: BAS, D, W, S, near, pods: [], get striking() { return !!G.boss && G.boss.mode === 'strike'; }, prepare, begin, end, step, hurt, wound, clearer, solid, cast,
    struck: (hit) => wound(hit.o, 0, hit.p), sized: () => 2.6, sees: () => true,
    // there, from now on (or once what is there is out of sight)
    place(p, home) { T.since = 0; if (!T.at) D.p.copy(p); if (made && (!T.at || T.k < 0.004)) stand(p, home); else T.next = { p: p.clone(), home: home.clone() }; },
    get ready() { return !!made; }, get asked() { return asked; }, get about() { return root.visible && T.k > 0.3; }, get k() { return T.k; },
    dbg: { blast, mats, HAZE, stand, hunt, glow, flashes, bits, chips, fall, get ship() { return ship; }, wideAt },
  };
}
