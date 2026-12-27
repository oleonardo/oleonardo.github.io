// Past the edge of the map. Nothing turns the guide back out there; what there is, does. Two war
// machines nobody has governed for a long time (flight-giants.js) are at each other's throats: far
// off, from in the map, they are lights that come and go; nearer, what they are; and as far out as
// that, whoever comes is one more thing to be got rid of. They are not to be beaten. He can get out
// from under a blow, and he can go back; staying, he does not last. Here is where they are, what
// they do to each other, and to him; what that does to him is flight.js's.
import * as THREE from 'three';
import { GLOW_VS, GLOW_FS } from './flight-arena.js';
import { makeGiants, JAW, LINK, HULLS, GUNS, MUZZLE } from './flight-giants.js';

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
const RED = [1.0, 0.05, 0.09], ICE = [0.20, 0.50, 1.0], FIRE = [1.0, 0.34, 0.07];

// how far off the road: told of it (rim), hunted from there on (deep), and let go of again (back);
// where they are at it (at); and from how far off they are seen (first of it, all of it)
export const WILD = { rim: 2700, deep: 4300, back: 2950, at: 6400, seen: [6200, 5700] };
const SIZE = 46, HEAD = 60, SHIP = 15; // (how large they are: its body, its head, and one unit of the ship)

export function createWild({ scene, time, low, kit, shots }) {
  const N = low ? 28 : 46, GAP = SIZE * LINK;
  const a = new V3(), b = new V3(), c = new V3(), d = new V3(), w = new V3(), x3 = new V3(), y3 = new V3(), z3 = new V3(), s3 = new V3(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), qa = new THREE.Quaternion(), e4 = new THREE.Euler();
  const eye = new V3();
  const S = { p: new V3(), v: new V3(), was: new V3(), F: new V3(0, 0, -1), Rt: new V3(1, 0, 0), Up: new V3(0, 1, 0), guard: false, armour: false, soft: false, dash: false, slip: false };
  const on = { start: null, roar: null, tell: null, beam: null, shot: null, boom: null, hurt: null, evade: null, now: null, guard: null, near: null, knock: null, lost: null, hit: null, snap: null };
  const say = (what, ...x) => { if (on[what]) on[what](...x); };

  // ---------- what they are made of ----------
  const HAZE = new THREE.Vector4(0.010, 0.019, 0.027, 6400), mats = [];
  const hide = (k, plates, panes, dead = 0) => {
    const m = kit.hull(k, { uHaze: { value: HAZE }, uGone: { value: 1 }, uWorn: { value: dead }, uVast: { value: new THREE.Vector2(plates, panes) } }, { RIVAL: 1, VAST: 1 });
    mats.push(m.uniforms);
    return m;
  };
  const levM = hide(5.2, 0.42, 0), navM = hide(1.0, 0.36, 5.2), deadL = hide(5.2, 0.42, 0, 1), deadN = hide(1.0, 0.36, 0, 1);
  for (const m of [deadL, deadN]) m.uniforms.uLit.value = 0.0;
  const lit = [levM.uniforms, navM.uniforms];
  let made = null, asked = false;
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  const add = (o) => { o.frustumCulled = false; root.add(o); return o; };
  const head = new THREE.Group(), maws = [], jaws = [];
  let links = null, drives = null, tail = null, ship = null, guns = null, bones = null, skull2 = null, ship2 = null;
  root.add(head);
  const later = () => new Promise((r) => setTimeout(r, 20));
  function headOf(G, mat, into, list) {
    into.add(new THREE.Mesh(G.skull, mat));
    const mw = new THREE.Mesh(G.maw, mat);
    mw.position.z = 0.74;
    into.add(mw);
    maws.push(mw);
    for (let k = 0; k < JAW.n; k++) {
      const turn = new THREE.Group(), hinge = new THREE.Group();
      turn.rotation.z = ((k + 0.5) / JAW.n) * TAU;
      hinge.position.set(JAW.x, 0, JAW.z);
      hinge.add(new THREE.Mesh(G.jaw, mat));
      turn.add(hinge);
      into.add(turn);
      list.push(hinge);
    }
    into.traverse((o) => { o.frustumCulled = false; });
  }
  async function prepare(renderer, camera) {
    if (asked) return;
    asked = true;
    await later();
    const G = await makeGiants(low, later);
    headOf(G, levM, head, jaws);
    const each = [];
    for (let i = 0; i < N; i++) each.push(i % 5 === 3 ? 1 : 0);
    const many = (g, mat, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return add(m); };
    links = many(G.link, levM, each.filter((x) => !x).length);
    drives = many(G.drive, levM, each.filter((x) => x).length);
    tail = add(new THREE.Mesh(G.tail, levM));
    ship = add(new THREE.Mesh(G.ship, navM));
    guns = many(G.gun, navM, GUNS.length);
    // (and those that were here before: one of either kind, long dead)
    bones = many(G.link, deadL, low ? 9 : 15);
    skull2 = new THREE.Group();
    const j2 = [];
    headOf(G, deadL, skull2, j2);
    maws.pop();
    j2.forEach((h, i) => { h.rotation.y = [0.9, 0.62, 1.05, 0.2][i]; });
    root.add(skull2);
    ship2 = add(new THREE.Mesh(G.ship, deadN));
    root.visible = true;
    if (renderer) await renderer.compileAsync(scene, camera).catch(() => {});
    root.visible = false;
    made = G;
  }

  // ---------- light ----------
  const NL = low ? 90 : 230, U = { uTime: time, uAspect: { value: 1 }, uPxH: { value: 0.002 } };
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
  const flashes = [], flare = { p: new V3(), k: 0, c: FIRE };
  function flash(p, wide, col, life = 0.5) {
    if (flashes.length > 14) flashes.shift();
    flashes.push({ p: p.clone(), wide, col, life, t: 0 });
    if (flare.k < 0.5) { flare.p.copy(p); flare.k = 1; flare.c = col; }
  }

  // ---------- the two of them ----------
  // The Leviathan swims: it only ever goes the way it looks, its links come after it along where it
  // has been. After him, all of that goes along with him (fv), or it would be left behind.
  const L = {
    foe: true, wild: true, kind: 'boss', giant: true, K: { tall: 190 }, r: HEAD * 1.02, k: 1, gone: 0, hp: 1, max: 1, bare: 0, load: 0, act: '', mode: 'war',
    p: new V3(), v: new V3(), h: new V3(0, 0, 1), up: new V3(0, 1, 0), fv: new V3(), pace: 260, turn: 0.6, t: 0, open: 0, want: new V3(), n: 0, side: 1, seg: Array.from({ length: N + 1 }, () => ({ p: new V3(), f: new V3(0, 0, 1), u: new V3(0, 1, 0), s: 1 })), path: [], blow: null, met: false, roar: 0, due: 9, T: 1, dir: new V3(0, 0, 1), k2: 0,
  };
  const D = { foe: true, wild: true, kind: 'boss', giant: true, K: { tall: 420 }, r: 150, k: 1, gone: 0, hp: 1, max: 1, bare: 0, load: 0, act: '', mode: 'war', p: new V3(), v: new V3(), q: new THREE.Quaternion(), yaw: 0, balls: HULLS.map(() => new V3()), wounds: [], gun: GUNS.map(() => ({ to: new V3(0, 0, 1), p: new V3(), n: new V3(), kick: 0, t: R() * 3, i: 0 })), fire: 0, after: 2 };
  const foes = [L, D], corpse = { q: new THREE.Quaternion(), p: new V3(), balls: HULLS.map(() => new V3()), links: [] };
  const T = { at: null, k: 0, next: null, since: 99 };
  const wideAt = (i) => { const u = i / N; return (0.90 + 0.20 * ramp(u, 0, 0.2)) * (1 - 0.64 * Math.pow(ramp(u, 0.36, 1), 1.2)); };
  const downs = [];

  // Where they are at it: p; home: which way the map is from there.
  function stand(p, home) {
    T.at = p.clone();
    D.p.copy(p);
    a.copy(home).setY(0).normalize();
    // (across the way he comes: it is seen from its side)
    D.yaw = Math.atan2(a.x, a.z) + (R() < 0.5 ? 1 : -1) * (1.15 + 0.4 * R());
    D.q.setFromEuler(e4.set(0.05, D.yaw, 0.10, 'YXZ'));
    L.mode = 'war';
    L.t = 0;
    L.fv.set(0, 0, 0);
    b.crossVectors(UP, a).normalize();
    // (it is on its way round, already)
    L.path.length = 0;
    const far = 700, n = 440;
    for (let i = 0; i < n; i++) { const t = -i * (9 / far); L.path.push(new V3(Math.cos(t) * far, 90 * Math.sin(t * 2), Math.sin(t) * far).add(p)); }
    L.p.copy(L.path[0]);
    L.h.set(0, 0.1, 1).normalize();
    L.pace = 260;
    // those that are dead, this side of it: gone by on the way there
    corpse.p.copy(p).addScaledVector(a, 1250).addScaledVector(b, -640).addScaledVector(UP, -210);
    corpse.q.setFromEuler(e4.set(0.5, D.yaw + 2.1, 2.5, 'YXZ'));
    corpse.links.length = 0;
    if (!bones) return;
    c.copy(p).addScaledVector(a, 1500).addScaledVector(b, 420).addScaledVector(UP, 60);
    const n1 = bones.count;
    for (let i = 0; i < n1; i++) {
      const t = i * 0.155, loose = i > 5 ? (i - 5) * 9 : 0;
      d.copy(c).addScaledVector(b, 420 * Math.sin(t) + (R() - 0.5) * loose).addScaledVector(a, 420 * (1 - Math.cos(t)) + (R() - 0.5) * loose).addScaledVector(UP, i * 9 + (R() - 0.5) * loose);
      const f = new V3().copy(b).multiplyScalar(-Math.cos(t)).addScaledVector(a, -Math.sin(t)).add(w.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(loose * 0.012)).normalize();
      frame(f, UP, qa);
      const s = SIZE * wideAt(i);
      bones.setMatrixAt(i, m4.compose(d, qa.multiply(q4.setFromAxisAngle(z3.set(0, 0, 1), R() * 0.3)), s3.setScalar(s)));
      corpse.links.push({ p: d.clone(), r: s * 1.05 });
      if (!i) { skull2.position.copy(d).addScaledVector(f, SIZE * 1.6); skull2.quaternion.copy(qa); skull2.scale.setScalar(HEAD); corpse.links.push({ p: skull2.position.clone().addScaledVector(f, 30), r: HEAD * 1.3 }); }
    }
    bones.instanceMatrix.needsUpdate = true;
    ship2.position.copy(corpse.p);
    ship2.quaternion.copy(corpse.q);
    ship2.scale.setScalar(SHIP * 0.82);
    HULLS.forEach((H, i) => corpse.balls[i].set(0, H.y, H.z).multiplyScalar(SHIP * 0.82).applyQuaternion(corpse.q).add(corpse.p));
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
  const G = { on: false, state: 'none', wild: true, t: 0, clock: 0, life: 100, max: 100, tough: 1, bite: 1, wave: 0, waves: [['boss']], left: 0, safe: 0, shield: 0, sharp: 0.45, cue: 0.62, keen: 0, boss: null, link: 0, none: false, slid: -9, cued: -9, flow: 0, threats: [], title: ['Fora do mapa'], name: 'Leviatã', next: [] };
  const RAGE = () => clamp01(G.clock / 45); // (the longer he is there, the less they leave him)
  function begin() {
    Object.assign(G, { on: true, state: 'boss', t: 0, clock: 0, life: 100, safe: 0, shield: 0, keen: 0, slid: -9, cued: -9, flow: 0, boss: L });
    L.n = 0;
    if (L.mode === 'war' || L.mode === 'leave') { L.mode = 'come'; L.t = 0; L.about = false; }
    D.after = 3.4;
    say('start');
    say('roar', L);
  }
  // (off, or taken: it goes back to what it was at)
  function end() {
    if (!G.on && G.state === 'none') return;
    G.on = false;
    G.state = 'none';
    G.boss = null;
    G.threats.length = 0;
    for (let i = bolts.length - 1; i >= 0; i--) if (bolts[i].him) bolts.splice(i, 1);
    if (L.mode !== 'war') { L.mode = 'leave'; L.t = 0; L.act = ''; }
    L.load = L.k2 = 0;
    L.blow = null;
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
    if (L.blow && !L.blow.let && L.due > 0) { L.blow.let = true; best = L.due; from = L.p; }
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
    const B = { p: from.clone(), v: new V3().subVectors(to, from).normalize().multiplyScalar(pace), t: 0, life: 3, col, wide, long: clamp(pace * 0.055, 20, 90), him: false, let: false, due: 9, T: 1, rel: new V3(), off: null, hard: 0, mark: null, ...more };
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

  // ---------- the Leviathan ----------
  // round to where dir is, as hard as it can turn; and on, that way
  function swim(dt, dir, pace, turn) {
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
  function skirt(dir) {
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
  function think(dt) {
    L.t += dt;
    const rage = RAGE(), hunts = G.on && G.state !== 'lost';
    // (it goes along with who it is after)
    a.copy(hunts || (G.on && G.state === 'lost') ? S.v : w.set(0, 0, 0));
    L.fv.lerp(a, damp(hunts ? 3.2 : 0.9, dt));
    to.subVectors(S.p, L.p);
    const far = to.length();
    dirs.copy(to).divideScalar(Math.max(far, 1));
    const faces = L.h.dot(dirs);
    let open = 0, load = 0, load2 = 0;
    if (L.mode === 'war' || L.mode === 'leave') {
      // round the ship, and into it
      const M = L.war || (L.war = { t: 0, turn: 0, at: 0, go: 6, side: 1, bite: -1 });
      M.t += dt;
      if (M.bite < 0) {
        M.turn += dt * 0.42 * M.side;
        const r = 640 + 170 * Math.sin(M.t * 0.31);
        L.want.set(Math.cos(M.turn) * r, 190 * Math.sin(M.turn * 1.7 + 1), Math.sin(M.turn) * r).add(D.p);
        dirs.subVectors(L.want, L.p);
        const l = dirs.length();
        skirt(dirs.normalize());
        swim(dt, dirs, clamp(l * 0.9, 250, l > 1500 ? 1200 : 430), 0.95);
        if ((M.go -= dt) < 0 && l < 700) { M.bite = [0, 1, 2, 6, 7][Math.floor(R() * 5)]; M.t0 = 0; }
      } else {
        const o = D.balls[M.bite];
        M.t0 += dt;
        dirs.subVectors(o, L.p);
        const l = dirs.length();
        swim(dt, dirs.normalize(), l < 420 ? 640 : 480, 1.7);
        open = ramp(l, 620, 300) * (l > 150 ? 1 : 0);
        load2 = open;
        if (l < HULLS[M.bite].r * SHIP + 96 || M.t0 > 7) {
          if (M.t0 <= 7) {
            a.copy(L.p).addScaledVector(L.h, HEAD * 1.6);
            boom(a, 34);
            say('snap', L, a);
            for (let i = 0; i < 3; i++) D.wounds.push({ i: M.bite, l: new V3((R() - 0.5) * 9, 2 + R() * 3, HULLS[M.bite].z + (R() - 0.5) * 6), t: 0, life: 7 + 6 * R(), next: 0 });
            if (D.wounds.length > 9) D.wounds.splice(0, D.wounds.length - 9);
          }
          M.bite = -1;
          M.go = 7 + 6 * R();
          M.side *= R() < 0.5 ? -1 : 1;
          M.turn = Math.atan2(L.p.z + L.h.z * 700 - D.p.z, L.p.x + L.h.x * 700 - D.p.x);
        }
      }
      if (L.mode === 'leave' && L.t > 2) L.mode = 'war';
    } else if (L.mode === 'come') {
      // to him, from wherever that is
      swim(dt, dirs, far > 1500 ? 2300 : 900, 2.4);
      open = 0.5 * ramp(L.t, 0.1, 0.5) * (1 - ramp(L.t, 1.5, 2.2));
      if ((far < 1150 && L.t > 1.4) || L.t > 6) { L.mode = 'round'; L.t = 0; L.side = R() < 0.5 ? -1 : 1; }
    } else if (L.mode === 'round') {
      // off to where it can have a run at him (before him, wherever he turns: what comes at him he
      // is to see coming); there, about; and as soon as it has him before it, that is it
      const near1 = 820 - 200 * rage;
      if (!L.about) {
        L.want.copy(S.p).addScaledVector(S.F, near1).addScaledVector(S.Rt, L.side * near1 * 0.45).addScaledVector(UP, near1 * 0.22 * Math.sin(L.n * 2.3 + 1));
        b.subVectors(L.want, L.p);
        const l = b.length();
        swim(dt, skirt(b.normalize()), clamp(l * 1.6, 560, 1250), 2.0 + 0.6 * rage);
        if (l < 240 || L.t > 2.6) { L.about = true; L.t = 0; }
      } else {
        swim(dt, b.copy(dirs), 380, 2.7 + 0.6 * rage);
        const seen = -dirs.dot(S.F);
        if (hunts && faces > 0.84 && far > 340 && (seen > 0.35 || L.t > 2.4)) {
          // (its jaws, mostly; and every third time what is behind them)
          L.act = L.n % 3 === 2 ? 'beam' : 'bite';
          L.n++;
          L.t = 0;
          L.met = L.about = false;
          if (L.act === 'bite') { L.mode = 'strike'; L.T = L.due = mix(1.65, 1.15, rage) + clamp(far - 600, 0, 1500) / 2600; L.blow = { let: false }; } else { L.mode = 'aim'; L.T = L.due = mix(1.3, 0.9, rage); }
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
        swim(dt, a.normalize(), clamp(l / Math.max(0.12, L.due), 260, 1500), 3.4);
      } else swim(dt, L.h, Math.max(L.pace, 760), 0);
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
      swim(dt, L.h, 820, 0);
      if (L.t > mix(0.75, 0.35, rage)) { L.mode = 'round'; L.t = 0; L.side = Math.sign(b.crossVectors(UP, dirs).dot(L.h)) || 1; L.act = ''; }
    } else if (L.mode === 'aim') {
      // what burns in its throat: a line first, and then all of it down that line
      L.due -= dt;
      a.copy(to);
      swim(dt, a.normalize(), 240, 1.5);
      load = load2 = clamp01(1 - L.due / L.T);
      open = 0.75 * ramp(load, 0, 0.5) + 0.25;
      mouth(a);
      if (L.due > 0.16) L.dir.subVectors(S.p, a).addScaledVector(b.subVectors(S.v, L.fv), 0.1).normalize();
      if (L.due <= 0) { L.mode = 'beam'; L.t = 0; L.k2 = 1; say('beam', L); }
    } else if (L.mode === 'beam') {
      open = 1;
      load2 = 1;
      mouth(a);
      b.subVectors(S.p, a).normalize();
      const off = Math.acos(clamp(L.dir.dot(b), -1, 1));
      if (off > 1e-3) L.dir.lerp(b, Math.min(1, ((0.10 + 0.10 * rage) * dt) / off)).normalize();
      swim(dt, L.dir, 200, 0.8);
      a.subVectors(S.p, mouth(c));
      const along = a.dot(L.dir);
      if (along > 0 && along < 2600 && a.addScaledVector(L.dir, -along).length() < 11 && hurt(34, c, 'beam')) shots.contact(a.copy(S.p), b.copy(L.dir).negate(), L.dir, S.v, 2.4, 1);
      if (L.t > 0.95) { L.mode = 'round'; L.t = 0; L.k2 = 0; L.act = ''; L.side = R() < 0.5 ? -1 : 1; }
    } else if (L.mode === 'reel') {
      // (the guide's core, let go of: that much it does feel)
      open = 0.8;
      swim(dt, a.copy(dirs).negate(), 700, 1.4);
      if (L.t > 3.6) { L.mode = 'round'; L.t = 0; L.act = ''; }
    }
    if (G.state === 'lost' && G.on && L.mode !== 'past' && L.mode !== 'war') { L.mode = 'past'; L.t = 0; L.blow = null; L.k2 = 0; }
    L.open += (open - L.open) * damp(open > L.open ? 6 : 16, dt);
    L.load = load;
    L.glow = (L.glow || 0) + (load2 - (L.glow || 0)) * damp(7, dt);
  }
  const mouth = (o) => o.copy(L.p).addScaledVector(L.h, HEAD * 1.25);
  // Its links, along where it has been.
  function trail(dt) {
    const P = L.path;
    if (L.fv.lengthSq() > 1) for (const p of P) p.addScaledVector(L.fv, dt);
    if (!P.length || P[0].distanceTo(L.p) > 9) { const o = P.length > 440 ? P.pop() : new V3(); P.unshift(o.copy(L.p)); }
    let i = 0, gone = 0, x = L.p, y = P[0], l = x.distanceTo(y);
    const root1 = HEAD * 1.02 + GAP * 0.42;
    for (let k = 0; k <= N; k++) {
      const E = L.seg[k], at = root1 + (downs[k] ?? (downs[k] = k ? downs[k - 1] + GAP * 0.485 * (wideAt(k - 1) + wideAt(k)) : 0));
      while (gone + l < at && i < P.length - 1) { gone += l; x = P[i]; y = P[++i]; l = x.distanceTo(y); }
      E.p.copy(x).lerp(y, l > 1e-3 ? Math.min(1, (at - gone) / l) : 0);
      E.s = wideAt(k);
    }
    // (a wave goes down it, slowly; and each is turned as the one before it, a little righted)
    const u = z3.copy(L.up).clone();
    for (let k = 0; k <= N; k++) {
      const E = L.seg[k], q = k ? L.seg[k - 1].p : a.copy(L.p).addScaledVector(L.h, -HEAD * 0.5), r = L.seg[Math.min(N, k + 1)].p;
      E.f.subVectors(q, k === N ? E.p : r);
      if (E.f.lengthSq() < 1) E.f.copy(k ? L.seg[k - 1].f : L.h); else E.f.normalize();
      u.addScaledVector(UP, 0.03).addScaledVector(E.f, -u.dot(E.f)).normalize();
      E.u.copy(u);
    }
    for (let k = 1; k <= N; k++) { const E = L.seg[k], q = ramp(k, 0, 10) * 15; b.crossVectors(E.u, E.f); E.p.addScaledVector(b, q * Math.sin(time.value * 2.1 - k * 0.42)).addScaledVector(E.u, q * 0.5 * Math.sin(time.value * 1.3 - k * 0.31)); }
  }
  function draw(dt) {
    head.position.copy(L.p);
    head.quaternion.copy(frame(L.h, L.up, q4));
    head.scale.setScalar(HEAD);
    const chew = L.open * (1.02 + 0.03 * Math.sin(time.value * 31)) + 0.012 * Math.sin(time.value * 1.7);
    jaws.forEach((h, i) => { h.rotation.y = Math.max(-0.02, chew + 0.05 * L.open * Math.sin(time.value * 5 + i * 1.9)); });
    maws[0].rotation.z += dt * (0.8 + 14 * (L.glow || 0));
    let i0 = 0, i1 = 0;
    for (let k = 0; k < N; k++) {
      const E = L.seg[k];
      frame(E.f, E.u, qa).multiply(q4.setFromAxisAngle(z3.set(0, 0, 1), 0.10 * Math.sin(time.value * 1.1 - k * 0.3)));
      m4.compose(E.p, qa, s3.setScalar(SIZE * E.s));
      if (k % 5 === 3) drives.setMatrixAt(i1++, m4); else links.setMatrixAt(i0++, m4);
      // (what drives it)
      if (k % 5 === 3 && T.k > 0.05) for (let j = 0; j < 3; j++) {
        const t = -Math.PI / 2 + j * (TAU / 3), s = SIZE * E.s;
        a.set(Math.cos(t) * 1.10, Math.sin(t) * 1.10, -0.95).multiplyScalar(s).applyQuaternion(qa).add(E.p);
        b.copy(a).addScaledVector(E.f, -s * (0.9 + 1.6 * clamp01(L.pace / 1200)) * (0.9 + 0.2 * R()));
        glow.put(0, a, b, s * 0.17, 0.75 * T.k);
      }
    }
    links.instanceMatrix.needsUpdate = drives.instanceMatrix.needsUpdate = true;
    const E = L.seg[N];
    tail.position.copy(E.p);
    tail.quaternion.copy(frame(E.f, E.u, qa));
    tail.scale.setScalar(SIZE * E.s * 1.25);
    // what burns in its throat; and what comes out of it
    mouth(a);
    const g = L.glow || 0;
    if (g > 0.02) glow.put(4, a, a, HEAD * (0.6 + 1.5 * g), 0.42 * g * T.k);
    if (L.mode === 'aim') glow.put(2, a, b.copy(a).addScaledVector(L.dir, 2600), 1.6 + 1.6 * L.load, 0.4 + 0.9 * L.load);
    if (L.mode === 'beam') {
      const k = Math.min(1, L.t * 12) * (1 - ramp(L.t, 0.72, 0.95));
      b.copy(a).addScaledVector(L.dir, 2600);
      glow.put(3, a, b, 13 * k, k);
      glow.put(3, a, b, 30 * k, 0.35 * k);
      glow.put(4, a, a, 150, k);
    }
    const X = levM.uniforms;
    X.uLampP.value[0].set(a.x, a.y, a.z, 260);
    X.uLampC.value[0].set(3.4, 0.22, 0.24).multiplyScalar(0.12 + 1.5 * g);
    X.uHot.value = 0.25 + 0.25 * Math.sin(time.value * 2.2) + 0.9 * (G.on ? 0.5 : 0) + g;
    navM.uniforms.uLampP.value[0].copy(X.uLampP.value[0]);
    navM.uniforms.uLampC.value[0].copy(X.uLampC.value[0]);
  }

  // ---------- the Dreadnought ----------
  function boom(p, r) {
    flash(p, r * 6, FIRE, 0.7);
    if (T.k > 0.25) shots.burst(p, w.set(0, 0, 0), r, 1);
    say('boom', p, r);
  }
  const wants = new V3(), up1 = new V3();
  function broadside(dt) {
    // (on, slowly, as it has been for as long as anyone remembers)
    D.yaw += 0.006 * dt;
    D.q.setFromEuler(e4.set(0.05 + 0.02 * Math.sin(time.value * 0.2), D.yaw, 0.10 + 0.03 * Math.sin(time.value * 0.13), 'YXZ'));
    D.v.set(0, 0, 24).applyQuaternion(D.q);
    D.p.addScaledVector(D.v, dt);
    HULLS.forEach((H, i) => D.balls[i].set(0, H.y, H.z).multiplyScalar(SHIP).applyQuaternion(D.q).add(D.p));
    ship.position.copy(D.p);
    ship.quaternion.copy(D.q);
    ship.scale.setScalar(SHIP);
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
      const E = L.seg[Math.min(N, 4 + ((i * 5 + g.i * 3) % (N - 4)))];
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
      guns.setMatrixAt(i, m4.compose(a.copy(g.p).addScaledVector(z3, -g.kick * 9), qa, s3.setScalar(SHIP * 0.92)));
      if ((g.t -= dt) > 0 || g.him || !g.sees) return;
      g.t = 1.5 + 2.4 * R();
      g.i++;
      if (T.k < 0.04 && R() < 0.4) return;
      g.kick = 1;
      const s = g.i % 2 ? 1 : -1;
      a.set(s * MUZZLE[0], MUZZLE[1], MUZZLE[2]).multiplyScalar(SHIP * 0.92).applyQuaternion(qa).add(g.p);
      b.copy(E.p).addScaledVector(L.v, a.distanceTo(E.p) / 1500);
      shell(a, b, 1500, ICE, 5.5, { mark: { get p() { return E.p; }, r: SIZE * E.s * 1.15 }, life: 2.2 });
      flash(a, 46, ICE, 0.16);
      if (near1 < 3000) say('shot', D, a);
    });
    guns.instanceMatrix.needsUpdate = true;
    // and a salvo for him: one of it meant, the rest round that
    if (him && D.after < 0.55) D.load = 1 - Math.max(0, D.after) / 0.55;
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
    // where it is alight
    for (let i = D.wounds.length - 1; i >= 0; i--) {
      const O = D.wounds[i];
      if ((O.t += dt) > O.life) { D.wounds.splice(i, 1); continue; }
      a.copy(O.l).multiplyScalar(SHIP).applyQuaternion(D.q).add(D.p);
      const k = 1 - O.t / O.life;
      glow.put(4, a, a, (70 + 26 * Math.sin(time.value * 17 + i * 2)) * (0.5 + 0.5 * k), 0.55 * k * T.k, FIRE);
      if ((O.next -= dt) < 0 && T.k > 0.3) { O.next = low ? 0.5 : 0.24; shots.puff(R() < 0.6 ? 1 : 2, a, b.set(R() - 0.5, R() + 0.2, R() - 0.5).multiplyScalar(40), 16, 70, 1.8); if (R() < 0.4) shots.shower(a, b.normalize(), 4, 130, 0.8); }
    }
    // its engines
    if (T.k > 0.05) for (const [x, y] of [[0, 0], [3.0, 1.35], [-3.0, 1.35], [-3.0, -1.45]]) {
      a.set(x, y, -30.8).multiplyScalar(SHIP).applyQuaternion(D.q).add(D.p);
      b.set(x, y, -44 - 3 * R()).multiplyScalar(SHIP).applyQuaternion(D.q).add(D.p);
      glow.put(0, a, b, SHIP * 1.15, 0.7 * T.k, ICE);
    }
  }

  // ---------- what is solid ----------
  function balls(each) {
    for (let k = 0; k <= N; k++) { const E = L.seg[k]; each(E.p, SIZE * E.s * 1.06, L); }
    each(a.copy(L.p), HEAD * 1.0, L);
    D.balls.forEach((p, i) => each(p, HULLS[i].r * SHIP * 0.92, D));
    corpse.balls.forEach((p, i) => each(p, HULLS[i].r * SHIP * 0.75, corpse));
    for (const o of corpse.links) each(o.p, o.r, corpse);
  }
  // out of all of that: p, so large. → what it was against; n: which way out that was
  function solid(p, r, n) {
    let hit = null, deep = 0;
    if (!made || !T.at || T.k < 0.3) return null;
    balls((o, r1, who) => {
      if (who === L && (L.mode === 'strike' || L.mode === 'past') && o === a) return; // (its mouth is another matter)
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
    return { o: who === corpse ? { wall: true, wild: true, p: at, r: 1, v: null } : who, t, p: q, l: q, n: new V3().subVectors(q, at).normalize() };
  }

  // ---------- what is on its way to him ----------
  function watch() {
    const Q = G.threats;
    Q.length = 0;
    if (!G.on || G.state === 'lost') return;
    if ((L.mode === 'strike' && !L.met) && L.due > -0.02 && L.due < 1.5) Q.push({ by: L, due: Math.max(0.01, L.due), T: L.T, p: L.p });
    if (L.mode === 'aim') Q.push({ by: L, due: L.due, T: L.T, p: L.p });
    let B1 = null;
    for (const B of bolts) if (B.him && !B.off && !B.lost && B.due > -0.02 && B.due < 1.35 && (!B1 || B.due < B1.due)) B1 = B;
    if (B1) Q.push({ by: D, due: B1.due, T: B1.T, p: B1.p });
    for (const o of Q) if (o.due < G.cue && o.due > 0.1 && !S.slip && G.clock - G.cued > 0.42) { G.cued = G.clock; say('now', o); break; }
  }

  // ---------- a moment ----------
  // I: as the arena has it (flight-arena.js). It is shown by how far off it is from whoever looks
  function step(dt, I) {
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
    const live = made && T.at && I.on, far = T.at ? Math.min(D.p.distanceTo(eye), L.p.distanceTo(eye)) : 1e9;
    // (somewhere else: gone from there first)
    if (made && T.next && cut) { stand(T.next.p, T.next.home); T.next = null; }
    const seen = live && !T.next ? 1 - ramp(far, WILD.seen[1], WILD.seen[0]) : 0;
    T.k += cut ? seen - T.k : clamp(seen - T.k, -dt * 1.6, dt * (G.on ? 1.6 : 0.8));
    if (made && T.next && T.k < 0.004) { stand(T.next.p, T.next.home); T.next = null; }
    root.visible = !!made && T.k > 0.004;
    if (!live) { glow.done(); return; }
    for (const X of mats) X.uGone.value = 1 - T.k;
    if (G.on) {
      G.t += dt;
      if (G.state === 'boss') G.clock += dt;
      G.safe = Math.max(0, G.safe - dt);
      G.shield = Math.max(0, G.shield - dt);
      const V = I.nova;
      if (V && V.busy && L.waved !== V.T.c.x && L.p.distanceTo(V.T.c) < V.T.R + HEAD) { L.waved = V.T.c.x; Object.assign(L, { mode: 'reel', t: 0, blow: null, k2: 0, act: '' }); say('roar', L, true); }
      if (V && V.busy) for (const B of bolts) if (B.him && B.p.distanceTo(V.T.c) < V.T.R) B.t = 1e9;
    }
    think(dt);
    trail(dt);
    broadside(dt);
    if (root.visible) draw(dt);
    stepBolts(dt);
    // what has gone off, as far as that is to be seen
    flare.k *= 1 - damp(5, dt);
    for (const X of lit) { X.uLampP.value[1].set(flare.p.x, flare.p.y, flare.p.z, 420); X.uLampC.value[1].set(flare.c[0], flare.c[1], flare.c[2]).multiplyScalar(3.2 * flare.k); }
    for (let i = flashes.length - 1; i >= 0; i--) {
      const F = flashes[i];
      if ((F.t += dt) > F.life) { flashes.splice(i, 1); continue; }
      const l = F.p.distanceTo(eye), k = Math.pow(1 - F.t / F.life, 2);
      glow.put(4, F.p, F.p, Math.max(F.wide, l * 0.010) * (0.7 + 0.5 * (F.t / F.life)), k * (0.9 - 0.72 * ramp(l, 5400, 7600)) * (1 - ramp(l, 11000, 15000)), F.col); // (from in the map, hardly: there are other things to see there)
    }
    watch();
    glow.done();
  }

  return {
    root, G, foes, bolts, on, T, L, D, S, pods: [], prepare, begin, end, step, hurt, wound, clearer, solid, cast,
    struck: (hit) => wound(hit.o, 0, hit.p), sized: () => 2.6, sees: () => true,
    // there, from now on (or once what is there is out of sight)
    place(p, home) { T.since = 0; if (!T.at) D.p.copy(p); if (made && (!T.at || T.k < 0.004)) stand(p, home); else T.next = { p: p.clone(), home: home.clone() }; },
    get ready() { return !!made; }, get asked() { return asked; }, get about() { return root.visible && T.k > 0.3; }, get k() { return T.k; },
    dbg: { mats, HAZE, head, jaws, stand, glow, flashes, get ship() { return ship; }, wideAt },
  };
}
