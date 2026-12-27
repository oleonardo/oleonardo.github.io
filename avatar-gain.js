// How the guide takes what it has found, and what of it stays on its body: for each step of the
// career (flight-career.js) a part of its own armour, on the bone it works from. The case is
// drawn here from the moment it is come to, in the same picture as its hands, so that they close
// over it; it opens in its palm, and it carries what was in it to its place and shuts it there.
//
//   guard   left forearm   a bracer, whose two leaves are thrown open by a blow it holds
//   chain   right forearm  a run of four links, lit one after the other as the lance loads
//   search  by its eye     a lens, that closes in as what is in its sight is known
//   agents  both shoulders the dock of one of them, each
//   thrust  both boots     two chevrons: the two dodges it has, lit while it has them
//   gen, wings, neural and the core go in at its chest: what they make of it is avatar-evo.js's
//   and avatar-nova.js's
//
// (what of it the arms do is with the rest of what they do: avatar-scene.js, gainArms)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heartGeometry } from './flight-hearts.js';
import { coreGeometry } from './flight-nova.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = (x) => clamp(x, 0, 1);
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const mix = (a, b, k) => a + (b - a) * k;
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const spring = (o, k, v, to, w, z, dt) => { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { o[v] += (w * w * (to - o[k]) - 2 * z * w * o[v]) * h; o[k] += o[v] * h; } };

// The moments of it (s, from when it is come to). HIT, where it is its own, is the flight's.
//   catch  in its palm    open  the case comes apart    shut  its fingers close    go  off to its place
export const WHEN = { catch: 0.98, open: 1.06, shut: 1.42, go: 1.66 };
// (which hand has it: 1 its left, -1 its right, 0 both; and where it goes)
export const PLACES = { guard: { hand: -1, on: 'arm' }, chain: { hand: 1, on: 'arm' }, search: { hand: -1, on: 'head' }, agents: { hand: -1, on: 'pad' }, thrust: { hand: 0, on: 'boots' }, gen: { hand: 0, on: 'chest' }, wings: { hand: 0, on: 'chest' }, neural: { hand: 0, on: 'chest' }, core: { hand: 0, on: 'chest' } };
const HEART = { thrust: 'h0', search: 'h1', agents: 'h2', chain: 'h3', guard: 'h4' };
// the ship's materials (flight-kit.js), in the guide's own metals
const LOOKS = ['Case', 'Under', 'Steel', 'Gold', 'Lamp', 'Line', 'Steel', 'Steel', 'Gold', 'Black', 'Line', 'Line', 'Suit', 'Suit', 'Steel', 'Steel'];

// B: as avatar-evo.js has it (T, plate, look, frames, root, low); lamp(name, dis): a look that is only
//    ever carried; spark(p, dir, speed, wide, life, bright, size, heat): one of its own sparks
export function makeGain(B) {
  const { T, plate, look, frames: X, root, low } = B, NU = low ? 5 : 8, NV = low ? 3 : 5;
  const v3 = (x, y, z) => new V3(x, y, z);

  // ---------------------------------------------------------------------------
  // What stays on it
  // ---------------------------------------------------------------------------
  // Each a few plates, hinged as the rest of its armour is, and each its own lamps; as in
  // avatar-evo.js, one mesh a look with a bone a piece. None stands out by more than what the fog
  // makes of its armour goes over.
  const dis = { value: 0 }, bones = [], sets = new Map(), mods = {}, meshes = [];
  const lampOf = {};
  const matOf = (key, arm, name) => {
    const id = name === 'Line' ? `${key}|${arm}|Line` : `${arm}|${name}`;
    if (!sets.has(id)) { const m = look(name, dis, arm); sets.set(id, { m, geos: [] }); if (name === 'Line') (lampOf[key] = lampOf[key] || []).push(m); }
    return sets.get(id);
  };
  const h0 = v3(), q = v3();
  // One piece. at(u, v, o): its surface in the frame G, v from its hinge out; mid(p, o): what is under
  // a place on it; faces: what lies on it: [look, from u, to u, from v, to v, how thick]
  function piece(key, kind, G, arm, name, t, at, mid, faces = [], o = {}) {
    const M = (mods[key] = mods[key] || { key, on: 0, born: 99, had: false, pieces: [] });
    const bone = new THREE.Object3D(), i = bones.length, H = o.at || at(0.5, 0, v3()).clone(), E = at(0.5, 1, v3()).clone();
    const out = E.clone().sub(mid(q.copy(E), h0)).normalize(), axis = o.axis || E.clone().sub(H).cross(out).normalize();
    const under = (p, w1) => mid(q.copy(p).add(H), w1).sub(H);
    const lay = (look1, nu, nv, f, t1, edge, opt) => {
      const g = plate(nu, nv, f, t1 * T, edge * T, null, opt).geometry, n = g.attributes.position.count, S = matOf(key, arm, look1);
      const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let k = 0; k < n; k++) { si[k * 4] = i; sw[k * 4] = 1; }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      S.geos.push(g);
    };
    const own = (u, v, w1) => at(u, v, w1).sub(H), opt = { inside: under, wrap: !!o.wrap, keep: o.keep || '' };
    lay(name, o.wrap ? (low ? 18 : 30) : NU, o.wrap ? 1 : NV, own, t, name === 'Line' ? 0.0012 : 0.0042, opt);
    if (o.both) lay(name, NU, NV, own, t * 0.5, 0.003, { inside: (p, w1) => { under(p, w1); return w1.multiplyScalar(-1).addScaledVector(p, 2); } });
    for (const [n1, u0, u1, a0, a1, t1] of faces) lay(n1, o.wrap ? (low ? 18 : 30) : n1 === 'Line' && a1 - a0 > u1 - u0 ? 1 : NU, n1 === 'Line' && a1 - a0 <= u1 - u0 ? 1 : 2, (u, v, w1) => own(mix(u0, u1, u), mix(a0, a1, v), w1), t1, 0.0016, { inside: under, base: t * T, wrap: !!o.wrap });
    G.add(bone);
    bones.push(bone);
    const P = { key, kind, bone, H, axis, out, a: 0, av: 0, k: 0, kv: 0, w: 0, wv: 0, order: 0, ...o };
    M.pieces.push(P);
    return P;
  }

  const places = {}; // (where each goes, in the frame of what it is on: { g, p, n })
  // (on a forearm: phi round it from its outer side, y along it from the wrist, so far off it)
  const c0 = v3();
  const onArm = (D, phi, y, lift, o) => { D.R(0, Math.min(1, Math.max(0, y)), c0); const r = c0.z + lift * T * D.s; return o.set(r * Math.sin(D.out + phi), y * D.L, r * Math.cos(D.out + phi)); };
  const axisOf = (p, o) => o.set(0, p.y, 0);
  const left = X.fores.find((D) => D.side > 0), right = X.fores.find((D) => D.side < 0);
  if (left) {
    // A shield, on the back of its forearm: flat, clear of the arm, its point to the elbow. Three
    // plates of it: the middle, and a leaf hinged on either side, that lies back along the arm till
    // it is flown.
    const D = left, s = D.s, w0 = 0.098 * T, y0 = 0.10, y1 = 1.04, X0 = 0.40;
    let r0 = 0;
    for (let i = 0; i <= 12; i++) { D.R(0, mix(0.22, 1, i / 12), c0); r0 = Math.max(r0, c0.z); }
    r0 += 0.021 * T * s; // (over the plate that is there)
    const n = v3(Math.sin(D.out), 0, Math.cos(D.out)), t1 = v3(Math.cos(D.out), 0, -Math.sin(D.out));
    const taper = (v) => (0.90 + 0.10 * Math.sin(Math.min(1, v * 2.2) * Math.PI)) * Math.sqrt(Math.max(0.010, 1 - Math.pow(v, 3.0)));
    const sheet = (x, v, lift, o, w = x * w0 * taper(v)) => { return o.copy(n).multiplyScalar(r0 + lift * T - 0.20 * w * w / w0).addScaledVector(t1, w).setY(mix(y0, y1, v) * D.L); };
    const deep = (p, o) => o.copy(p).addScaledVector(n, -0.04 * T), foot = sheet(0, 0.40, 0.004, v3());
    piece('guard', 'mount', D.g, D.arm, 'Under', 0.006, (u, v, o) => { const x = 2 * u - 1; return onArm(D, x * 0.50, 0.40 + 0.46 * v, 0.019, o); }, axisOf);
    piece('guard', 'core', D.g, D.arm, 'Gold', 0.0060, (u, v, o) => sheet((2 * u - 1) * X0, v, 0.006, o), deep,
      [['Suit', 0, 1, 0.055, 0.90, 0.0055]], { both: true, at: foot.clone(), axis: t1.clone() });
    piece('guard', 'lamp', D.g, D.arm, 'Line', 0.0145, (u, v, o) => sheet(0, 0.17 + 0.52 * v, 0.006, o, (2 * u - 1) * 0.42 * w0 * taper(v)), deep, [], { order: 2, at: foot.clone(), axis: t1.clone() });
    piece('guard', 'boss', D.g, D.arm, 'Suit', 0.0170, (u, v, o) => sheet(0, 0.24 + 0.34 * v, 0.006, o, (2 * u - 1) * 0.25 * w0 * taper(v)), deep, [], { order: 2.4, at: foot.clone(), axis: t1.clone() });
    for (const e of [-1, 1]) piece('guard', 'leaf', D.g, D.arm, 'Gold', 0.0060, (u, v, o) => sheet(e * mix(X0 + 0.02, 1, v), u, 0.006, o), deep,
      [['Suit', 0.055, 0.90, 0, 0.80, 0.0055], ['Line', 0.16, 0.72, 0.40, 0.52, 0.0085]], { order: 1, side: e, both: true, at: sheet(e * X0, 0.4, 0.006, v3()), axis: v3(0, e, 0) });
    places.guard = [{ g: D.g, p: sheet(0, 0.42, 0.014, v3()), n }];
  }
  if (right) {
    const D = right, s = D.s;
    piece('chain', 'rail', D.g, D.arm, 'Steel', 0.006 * s, (u, v, o) => { const x = 2 * u - 1; return onArm(D, x * 0.62 * (1 - 0.30 * v * v), 0.34 + 0.74 * v, 0.0195, o); }, axisOf, [['Under', 0.16, 0.84, 0.05, 0.94, 0.0014]]);
    for (let i = 0; i < 4; i++) {
      const y0 = 0.445 + 0.170 * i, shape = (k) => (u, v, o) => { const x = 2 * u - 1, y = 2 * v - 1; return onArm(D, x * 0.66 * k * (1 - 0.10 * i) * (1 - 0.80 * Math.pow(Math.abs(y), 1.25)), y0 + y * 0.094 * k, 0.0235, o); };
      piece('chain', 'link', D.g, D.arm, 'Gold', 0.0065 * s, shape(1), axisOf, [], { order: 0.6 + i * 0.7, i });
      piece('chain', 'lamp', D.g, D.arm, 'Line', 0.0105 * s, shape(0.58), axisOf, [], { order: 1 + i * 0.7, i, at: onArm(D, 0, y0, 0.022, v3()) });
    }
    places.chain = [{ g: D.g, p: onArm(D, 0, 0.72, 0.014, v3()), n: v3(Math.sin(D.out), 0, Math.cos(D.out)) }];
  }
  if (X.dome) {
    // By its right eye, low on the side of the helmet, where its hand gets to: a housing laid along
    // it and, at its fore end, the lens.
    const D = X.dome, M = v3(0, D.h * 0.5, 0), d0 = v3(-0.86, -0.02, 0.50).normalize(), up1 = v3(0, 1, 0).addScaledVector(d0, -d0.y).normalize(), fore = up1.clone().cross(d0).normalize(), dir = v3();
    if (fore.z < 0) fore.negate();
    const hull = (x, y, lift, o) => {
      dir.copy(d0).multiplyScalar(0.25 * T).addScaledVector(fore, x * T).addScaledVector(up1, y * T).normalize();
      let lo = 0, hi = 0.42 * T;
      for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (D.has(dir.x * m, M.y + dir.y * m, dir.z * m)) lo = m; else hi = m; }
      return o.copy(dir).multiplyScalar(lo + lift * T).add(M);
    };
    const mid = (p, o) => o.copy(M), L0 = 0.012, eyeAt = hull(L0, 0, 0.012, v3());
    piece('search', 'case', D.g, 0, 'Suit', 0.009, (u, v, o) => { const x = 2 * u - 1, y = 2 * v - 1, w = Math.pow(1 - Math.pow(Math.abs(x), 3.2), 0.5); return hull(-0.034 + x * 0.094, y * (0.020 + 0.020 * w), 0.004, o); }, mid, [['Gold', 0.04, 0.14, 0.10, 0.90, 0.003], ['Line', 0.18, 0.40, 0.46, 0.54, 0.0024]], { axis: up1.clone() });
    const ring = (r0, r1, lift) => (u, v, o) => { const a = u * TAU, r = mix(r1, r0, v); return hull(L0 + Math.cos(a) * r, Math.sin(a) * r, lift, o); };
    piece('search', 'ring', D.g, 0, 'Gold', 0.010, ring(0.034, 0.047, 0.012), mid, [], { wrap: true, order: 1, at: eyeAt.clone(), axis: eyeAt.clone().sub(M).normalize() });
    piece('search', 'glass', D.g, 0, 'Black', 0.004, ring(0.002, 0.036, 0.012), mid, [], { wrap: true, keep: 't', order: 1.3, at: eyeAt.clone(), axis: eyeAt.clone().sub(M).normalize() });
    piece('search', 'iris', D.g, 0, 'Line', 0.007, ring(0.020, 0.028, 0.014), mid, [], { wrap: true, order: 1.8, at: eyeAt.clone(), axis: eyeAt.clone().sub(M).normalize() });
    piece('search', 'dot', D.g, 0, 'Line', 0.008, ring(0.001, 0.010, 0.014), mid, [], { wrap: true, keep: 't', order: 2.0, at: eyeAt.clone(), axis: eyeAt.clone().sub(M).normalize() });
    places.search = [{ g: D.g, p: hull(0, 0, 0.02, v3()), n: eyeAt.clone().sub(M).normalize() }];
  }
  X.pads.forEach((D) => {
    const r = D.r, cap = (th0, th1, up) => (u, v, o) => { const a = u * TAU, th = mix(th1, th0, v), k = up * T; return o.set((r[0] + k) * Math.sin(th) * Math.cos(a), (r[1] + k) * Math.cos(th), (r[2] + k) * Math.sin(th) * Math.sin(a)); };
    const mid = (p, o) => o.set(0, 0, 0), top = v3(0, r[1] * 1.10, 0), side = { side: D.side, axis: v3(0, 1, 0), at: top.clone() };
    piece('agents', 'dock', D.g, D.arm, 'Suit', 0.008, cap(0.02, 0.98, 0.011), mid, [], { ...side, wrap: true, keep: 't' });
    piece('agents', 'ring', D.g, D.arm, 'Gold', 0.008, cap(0.86, 1.02, 0.014), mid, [], { ...side, wrap: true, order: 1 });
    piece('agents', 'lamp', D.g, D.arm, 'Line', 0.0075, cap(0.58, 0.72, 0.016), mid, [], { ...side, wrap: true, order: 1.6 });
    (places.agents = places.agents || []).push({ g: D.g, p: top.clone(), n: v3(0, 1, 0), side: D.side });
  });
  X.boots.forEach((D) => {
    const turn = Math.atan2(Math.sin(D.back - D.out), Math.cos(D.back - D.out)) > 0 ? 1 : -1, mid1 = D.out - turn * 0.62;
    const on = (phi, y, lift, o) => { D.R(0, y, c0); const r1 = c0.z + lift * T; return o.set(r1 * Math.sin(mid1 + phi), y * D.L, r1 * Math.cos(mid1 + phi)); };
    for (let i = 0; i < 2; i++) {
      const V = (k, lift) => (u, v, o) => { const x = 2 * u - 1, y = 0.545 + 0.165 * i + (0.105 * k) * (v - 0.5) + 0.075 * (1 - Math.sqrt(x * x + 0.03) * 1.05); return on(x * 0.66 * (k < 1 ? 0.90 : 1), y, lift, o); };
      piece('thrust', 'chevron', D.g, 0, 'Gold', 0.0075, V(1, 0.010), (p, o) => o.set(0, p.y, 0), [], { side: D.side, order: i * 1.2, i });
      piece('thrust', 'lamp', D.g, 0, 'Line', 0.0105, V(0.34, 0.010), (p, o) => o.set(0, p.y, 0), [], { side: D.side, order: 0.5 + i * 1.2, i, at: on(0, 0.60 + 0.165 * i, 0.010, v3()) });
    }
    (places.thrust = places.thrust || []).push({ g: D.g, p: on(0, 0.66, 0.02, v3()), n: v3(Math.sin(mid1), 0, Math.cos(mid1)), side: D.side });
  });

  const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  for (const [id, { m, geos }] of sets) {
    const o = new THREE.SkinnedMesh(mergeGeometries(geos), m);
    o.bind(skeleton, new THREE.Matrix4());
    o.frustumCulled = o.visible = false;
    o.receiveShadow = true;
    o.userData.of = id.endsWith('|Line') ? id.split('|')[0] : '';
    root.add(o);
    meshes.push(o);
  }

  // S: { on (it is there to be seen), melt, live (flown), has, dt..., and how each stands: see flight.js, stepFetch }
  function stepMods(dt, S) {
    let any = false;
    for (const key in mods) {
      const M = mods[key], has = !!S.has[key], mine = S.on && S.key === key;
      if (has && !M.had) M.born = mine ? 0 : 99;
      M.had = has;
      if (has) M.born += dt;
      M.on = has ? 1 : 0;
      const fresh = M.born < 3 ? ramp(M.born, 0, 0.08) * (1 - ramp(M.born, 0.7, 2.2)) : 0, tried = M.born < 2.4 ? ramp(M.born, 0.42, 0.62) * (1 - ramp(M.born, 1.15, 1.55)) : 0, live = S.live;
      let seen = 0;
      M.up = (M.up || 0) + ((S.has.gen && (key === 'guard' || key === 'chain') ? 0.030 : S.has.gen && key === 'thrust' ? 0.014 : 0) * live - (M.up || 0)) * damp(6, dt); // (clear of the plates weather has grown there)
      for (const P of M.pieces) {
        let k = has && M.born > 0.06 * P.order ? 1 : 0, a = 0, w = 0;
        if (key === 'guard') { if (P.kind === 'leaf') a = -0.95 * (1 - live) * (M.born < 3 ? 0 : 1) - 0.9 * (1 - ramp(M.born, 0.10, 0.34)) + 0.34 * Math.max(S.held, tried); } else if (key === 'chain') {
          if (P.kind === 'lamp') k *= live && M.born > 1.4 ? (S.load * 4.4 > P.i + 0.4 ? 1 : 0.02) : M.born > 0.35 + 0.13 * P.i ? 1 : 0.02;
          if (P.kind === 'link') a = 0.10 * Math.max(0, Math.sin((M.born - 0.35 - 0.13 * P.i) * 9)) * (M.born < 1.6 ? 1 : 0);
        } else if (key === 'search') {
          const s = Math.max(S.spec, tried);
          if (P.kind === 'ring' || P.kind === 'iris') w = (P.kind === 'ring' ? 1 : -1) * (1.6 * s + (M.born < 3 ? 5 * (1 - ramp(M.born, 0, 1.2)) : 0));
          if (P.kind === 'iris') k *= mix(1, 0.72, s);
          if (P.kind === 'dot') k *= mix(0.75, 1.5, s);
        } else if (key === 'agents') { if (S.has.gen) k = 0; if (P.kind === 'ring') w = M.born < 3 ? 4 * (1 - ramp(M.born, 0, 1.0)) : 0; } else if (key === 'thrust' && P.kind === 'lamp') k *= live && P.i === 1 && S.two < 1 ? 0.02 + 0.6 * S.two * S.two : 1;
        spring(P, 'k', 'kv', k, has ? 21 : 13, has ? 0.42 : 1, dt);
        spring(P, 'a', 'av', a, 24, 0.46, dt);
        spring(P, 'w', 'wv', w, 11, 0.8, dt);
        const sc = clamp(P.k, 0, 1.6), low1 = 1 - Math.min(1, sc);
        P.bone.position.copy(P.H).addScaledVector(P.out, T * (0.030 * (P.kv < 0 && has ? 0 : low1) + M.up));
        P.bone.quaternion.setFromAxisAngle(P.axis, P.wrap ? P.w : P.a);
        P.bone.scale.setScalar(Math.max(1e-3, sc));
        if (sc > 0.01) seen = 1;
      }
      M.seen = seen;
      if (seen) any = true;
      const calm = live ? 1.1 : 0.7;
      const lit = key === 'guard' ? (S.ward < 1 ? 0.12 + 0.55 * S.ward : calm) + 3.2 * S.held : key === 'search' ? calm + 1.6 * S.spec : key === 'thrust' ? calm + 2.6 * S.dash : key === 'agents' ? calm + 1.8 * S.fire : calm + (S.load < 0.2 ? 1.6 : 0);
      for (const m of lampOf[key] || []) m.emissiveIntensity = lit + 4.2 * fresh + 1.4 * tried;
    }
    dis.value = S.melt;
    for (const o of meshes) { const k = o.userData.of; o.visible = S.seen && S.melt < 0.98 && (k ? !!mods[k].seen : any); }
  }

  // ---------------------------------------------------------------------------
  // What it is brought in, and what is in that
  // ---------------------------------------------------------------------------
  // Of what the ship is made of, in the guide's own metals. In its own two groups, in the world.
  const caseDis = { value: 0 }, heartDis = { value: 0 }, mats = {};
  const matFor = (i, own) => { const n = LOOKS[i] || 'Steel', id = `${own}|${n}`; return (mats[id] = mats[id] || B.lamp(n, own === 'case' ? caseDis : heartDis)); };
  // (a model as the ship's shader reads it, its normals folded up in two numbers, as three.js does; by its materials; and,
  // where that is asked for, each of its separate bodies by itself)
  function solid(geo, k, own, only = null) {
    const p = geo.attributes.position, n = geo.attributes.aN, x = geo.attributes.aX, idx = geo.index, all = idx ? idx.count : p.count, by = new Map(), v = v3(), g1 = new THREE.Group();
    for (let i = 0; i < all; i += 3) {
      const a = [0, 1, 2].map((j) => (idx ? idx.getX(i + j) : i + j));
      if (only && !only(a)) continue;
      const m = Math.round(x.getY(a[0])) % 16;
      if (!by.has(m)) by.set(m, { P: [], N: [] });
      const Q = by.get(m);
      for (const j of a) {
        Q.P.push(p.getX(j) * k, p.getY(j) * k, p.getZ(j) * k);
        v.set(n.getX(j), n.getY(j), 0);
        v.z = 1 - Math.abs(v.x) - Math.abs(v.y);
        const f = Math.max(-v.z, 0);
        v.x += v.x >= 0 ? -f : f;
        v.y += v.y >= 0 ? -f : f;
        v.normalize();
        Q.N.push(v.x, v.y, v.z);
      }
    }
    for (const [m, Q] of by) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(Q.P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(Q.N, 3));
      g.setAttribute('aWear', new THREE.Float32BufferAttribute(new Float32Array(Q.P.length / 3), 1));
      const o = new THREE.Mesh(g, matFor(m, own));
      o.frustumCulled = false;
      g1.add(o);
    }
    return g1;
  }
  // (which of the separate bodies a corner is of)
  function apart(geo) {
    const p = geo.attributes.position, idx = geo.index, of = new Map(), up = Array.from({ length: p.count }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let i = 0; i < p.count; i++) { const id = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; if (of.has(id)) up[top(i)] = top(of.get(id)); else of.set(id, i); }
    for (let i = 0; i < idx.count; i += 3) { up[top(idx.getX(i + 1))] = top(idx.getX(i)); up[top(idx.getX(i + 2))] = top(idx.getX(i)); }
    return top;
  }
  const cargo = new THREE.Group(), shell = new THREE.Group(), hearts = {}, parts = {};
  cargo.visible = false;
  cargo.add(shell);
  let proto = null;
  function fit(p) {
    proto = p;
    for (const n of ['capa', 'capb', 'ringa', 'ringb']) { parts[n] = solid(p.nodes.find((o) => o.name === n).geo, p.k, 'case'); shell.add(parts[n]); }
  }
  function heartOf(key) {
    if (hearts[key]) return hearts[key];
    const g = new THREE.Group();
    if (HEART[key]) {
      const geo = proto.nodes.find((o) => o.name === HEART[key]).geo;
      if (key === 'thrust') {
        // (one for each hand)
        const top = apart(geo), p = geo.attributes.position, sum = new Map();
        for (let i = 0; i < geo.index.count; i++) { const j = geo.index.getX(i), r = top(j), s = sum.get(r) || [0, 0]; s[0] += p.getY(j); s[1]++; sum.set(r, s); }
        const high = (r) => sum.get(r)[0] / sum.get(r)[1], all = [...sum.keys()], half = all.reduce((a, r) => a + high(r), 0) / all.length;
        for (const s of [1, -1]) { const h = solid(geo, proto.k, 'heart', (a) => (high(top(a[0])) > half ? 1 : -1) === s); h.userData.y = 0; g.add(h); }
      } else g.add(solid(geo, proto.k, 'heart'));
    } else g.add(solid(key === 'core' ? coreGeometry(low) : heartGeometry(key, low), key === 'core' ? 0.52 : 0.46, 'heart'));
    g.visible = false;
    cargo.add(g);
    return (hearts[key] = g);
  }

  const at = v3(), a = v3(), b = v3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), eul = new THREE.Euler(), Y = v3(0, 1, 0);
  const box = new THREE.Box3(), st = { n: -1, spin: 0, glow: 0, at: v3(), sparks: 0, r: 0, halves: [v3(), v3()] };
  // S: { t, HIT, key, H (its height, world); from, fromS (where the case hung, and how large one of its
  //    units is there); hand (the middle of what holds it, world), up (away from the palm), two (each
  //    hand), place (world), places (each) }
  function stepCargo(dt, S) {
    const on = S.on && S.t < S.HIT + 0.5 && !!proto;
    cargo.visible = on && S.seen;
    st.glow = 0;
    if (!on) return st;
    const { t, HIT, key, H } = S, h = heartOf(key), W = WHEN;
    for (const k in hearts) hearts[k].visible = k === key;
    if (st.n !== S.n) { st.n = S.n; st.spin = 0; st.caught = false; }
    const come = clamp01((t - 0.04) / (W.catch - 0.04)), u = come * come * (3 - 2 * come), open = ramp(t, W.open, W.open + 0.30), close = ramp(t, W.shut, W.shut + 0.2), go = clamp01((t - W.go) / (HIT - W.go)), into = go * go * go, gone = ramp(t, HIT - 0.02, HIT + 0.16);
    const S0 = 0.088 * H, big = key === 'core' || !HEART[key];
    const size = Math.exp(mix(Math.log(Math.max(1e-4, S.fromS)), Math.log(S0), u));
    // (it comes in over the top of a curve, off to the side it hung on, and is held off its palm by as much as it is round)
    b.copy(S.hand).addScaledVector(S.up, mix(1.0, 0.86, open) * S0 * (1 - 0.25 * close) * (1 - into));
    a.subVectors(S.from, b);
    at.copy(b).addScaledVector(a, 1 - u);
    at.y += Math.sin(Math.PI * u) * 0.10 * H;
    if (into > 0) at.lerp(S.place, into);
    st.at.copy(at);
    st.spin += dt * (1.6 + 6.5 * Math.sin(Math.PI * clamp01(come)) + 9 * open * (1 - close));
    // the case
    const out = ramp(t, W.open + 0.10, W.open + 0.42);
    caseDis.value = clamp01(1.05 * ramp(t, W.open + 0.16, W.open + 0.52));
    shell.visible = caseDis.value < 0.99;
    shell.position.copy(at);
    shell.scale.setScalar(size * (1 + 0.12 * Math.sin(Math.PI * clamp01((t - W.catch) / 0.16)) * -1));
    qa.setFromUnitVectors(Y, S.up);
    shell.quaternion.identity().slerp(qa, u).multiply(qb.setFromAxisAngle(Y, st.spin * (1 - 0.8 * open)));
    parts.capa.visible = parts.capb.visible = key !== 'core';
    for (const [k, s] of [['capa', 1], ['capb', -1]]) { parts[k].position.set(0, s * (0.62 * open + 0.75 * out), 0); parts[k].rotation.set(0, s * 1.5 * open, 0); }
    parts.ringa.rotation.x += dt * (2 + 15 * open);
    parts.ringb.rotation.z += dt * (2 + 13 * open);
    parts.ringa.rotation.z = 0.5; parts.ringb.rotation.x = 0.6;
    parts.ringa.scale.setScalar(1 + 0.30 * open - 0.55 * out);
    parts.ringb.scale.setScalar(1 + 0.40 * open - 0.60 * out);
    // and what is in it: shown to us, and then carried
    const hs = (big ? 0.98 : 0.95) * mix(size, S0 * (big ? 2.05 : 1.55), open) * (1 - (big ? 0.06 : 0.22) * close) * (1 - (big ? 0.42 : 0.35) * into) * (1 - 0.5 * gone);
    heartDis.value = clamp01(1.05 * gone);
    h.visible = heartDis.value < 0.99;
    h.position.copy(at);
    h.scale.setScalar(hs);
    const face = ramp(t, W.open, W.shut), turnY = st.spin * (1 - face);
    h.quaternion.setFromEuler(eul.set(0.16 * Math.sin(t * 5) * (1 - into), (turnY % TAU) * (1 - face) + 0.35 * Math.sin(t * 4.2) * face * (1 - close), 0, 'XYZ'));
    if (key === 'thrust') {
      // (one to each hand, and from there down onto its boots)
      const split = ramp(t, W.shut - 0.12, W.go - 0.02);
      h.children.forEach((c, i) => {
        const X1 = S.two[i], P1 = S.places[i] || S.place, s = i ? -1 : 1;
        a.copy(X1.p).addScaledVector(X1.n, 0.42 * S0).lerp(P1, into);
        c.position.copy(a.sub(at)).applyQuaternion(qa.copy(h.quaternion).invert()).divideScalar(hs).multiplyScalar(split);
        c.position.y += s * 0.05 * open * (1 - split);
      });
    }
    // (its light: on its face as it opens, out as it goes in)
    st.glow = (0.25 * ramp(t, 0.3, W.catch) + 0.95 * open) * (1 - gone) + 1.6 * into * (1 - gone);
    st.r = hs;
    const hot = 1.3 + 1.5 * open + 2.6 * into;
    for (const id in mats) if (id.endsWith('Line')) mats[id].emissiveIntensity = hot;
    return st;
  }

  return { meshes, mods, places, cargo, fit, heartOf, stepMods, stepCargo, st, get fitted() { return !!proto; }, all: () => { const L = [...meshes]; cargo.traverse((o) => L.push(o)); return L; } };
}
