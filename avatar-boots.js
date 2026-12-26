// What the guide flies on: its own boots. Stood or held still they are boots, heavy and shut,
// with one small light in the middle of the sole that is just enough to hold it up. To fly they
// come apart: the sole draws back into its rim, the walls open like a flower, each pushed by a
// rod of its own, and out of the middle comes an engine; and then it burns. (There is nothing on
// its back but its back: what is there, once it has them, is its wings: avatar-evo.js.)
//
// Built with what built the suit (B: avatar-scene.js, "The armor"), of the same metals. Both
// boots are one mesh a look, with a bone a piece: whatever they are made of, they cost six
// things to draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2, DEG = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = (x) => clamp(x, 0, 1);
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const mix = (a, b, k) => a + (b - a) * k;
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const spring = (o, k, v, to, w, z, dt) => { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { o[v] += (w * w * (to - o[k]) - 2 * z * w * o[v]) * h; o[k] += o[v] * h; } };

// How it goes, by how far open they are (0..1):
const GO = {
  time: [0.5, 0.62], // there, and back (s)
  sole: [0, 0.34], // the sole, into its rim
  wall: [0.14, 0.52, 0.045], // the walls, and each so much after the one before it
  bell: [0.26, 0.78], // the engine, out
  burn: [0.42, 0.92], // and the fire, from the light it stands on to all of it
  flare: 27 * DEG, // how far the walls open
  tip: [0.30, 0.42], // how far a boot turns on its ankle to push the right way, held still and flying (rad)
};

// B: { T (its height), plate, turned, look(name), root, burn: [the fire, the hot middle of it],
//    halo (makes a soft light's look), low,
//    legs: [{ foot (a group at each ankle's foot, stood upright on the ground), L (the shin's
//    length), rs, rf (its radius, and the bell's), side }] }
export function makeBoots(B) {
  const { T, plate, turned, look, root, low } = B;
  const bones = [], sets = new Map(), parts = [], feet = [], N = 6, HALF = TAU / N / 2;
  const mats = {};
  const matOf = (name) => mats[name] || (mats[name] = look(name));
  // (hot metal, inside the engine: white at its throat, going out toward its mouth)
  const hot = matOf('Jet');
  hot.emissiveMap = (() => {
    const cv = document.createElement('canvas');
    cv.width = 4; cv.height = 128;
    const x = cv.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128);
    [[0, '#fff3dc'], [0.22, '#ffd9a0'], [0.5, '#c8641c'], [0.8, '#4a1c08'], [1, '#1c0a04']].forEach(([at, c]) => g.addColorStop(at, c));
    x.fillStyle = g;
    x.fillRect(0, 0, 4, 128);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  hot.emissive.setHex(0xffffff);
  const bone = (up, x = 0, y = 0, z = 0) => { const b = new THREE.Object3D(); b.position.set(x, y, z); up.add(b); b.userData.i = bones.length; bones.push(b); return b; };
  const lay = (b, geo, name) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), n = g.attributes.position.count, uv = name === 'Jet';
    for (const k of Object.keys(g.attributes)) if (!(k === 'position' || k === 'normal' || k === 'aWear' || (uv && k === 'uv'))) g.deleteAttribute(k);
    if (!g.attributes.aWear) g.setAttribute('aWear', new THREE.BufferAttribute(new Float32Array(n), 1));
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let k = 0; k < n; k++) { si[k * 4] = b.userData.i; sw[k * 4] = 1; }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    if (!sets.has(name)) sets.set(name, []);
    sets.get(name).push(g);
    parts.push({ geometry: g, material: { name }, bone: b });
  };

  // ---------------------------------------------------------------------------
  // Its pieces: each made once, about the place it moves on
  // ---------------------------------------------------------------------------
  const { L, rs, rf } = B.legs[0], EDGE = 0.0045 * T, t = 0.007 * T;
  // (the wall of the bell: its radius by how high; its hinge, at the top of it)
  const yLo = 0.02 * L, yHi = 0.325 * L, R = (y) => (y < 0.07 * L ? mix(0.97, 1, (y - yLo) / (0.05 * L)) : mix(1, 0.93, (y - 0.07 * L) / (0.255 * L))) * rf;
  const H = { y: yHi, r: 0.93 * rf - t }, half = HALF - 0.016;
  const wall = (u, v, o) => { const f = (u * 2 - 1) * half, y = mix(yLo, yHi, v), r = R(y) - t; return o.set(r * Math.sin(f), y - H.y, r * Math.cos(f) - H.r); };
  const in1 = (p, o) => o.set(0, p.y, -H.r), out1 = (p, o) => o.set(2 * p.x, p.y, 2 * (p.z + H.r) - H.r);
  const NU = low ? 6 : 10, NV = low ? 4 : 6;
  const petal = {
    Suit: [plate(NU, NV, wall, t, EDGE, null, { inside: in1 }).geometry],
    // (its inner side, dark, and a rib of gold down it, that the rod pushes at)
    Under: [plate(NU, NV, wall, 0.004 * T, EDGE * 0.6, null, { inside: out1 }).geometry],
    Gold: [plate(3, NV, (u, v, o) => wall(0.40 + 0.20 * u, 0.10 + 0.80 * v, o), 0.004 * T, EDGE * 0.5, null, { inside: out1, base: 0.004 * T }).geometry],
  };
  // (its share of the sole, from the rim in to the light in the middle: drawn back, it is only
  // a lip on the wall's edge)
  const RIM = 0.93 * rf, HOLE = 0.40 * rf, ySole = 0.034 * L;
  const flat = (u, v, o) => { const f = (u * 2 - 1) * half, r = mix(HOLE, RIM, v); return o.set(r * Math.sin(f), 0, r * Math.cos(f) - RIM); };
  const over = (p, o) => o.set(p.x, p.y + 1, p.z);
  const sole = [plate(NU, 5, flat, ySole, EDGE, null, { inside: over }).geometry];
  // (the engine, its mouth at 0: a bell with a wall, ribbed, a gold lip on it; hot metal inside,
  // and in the middle of that a spike)
  const bellOut = [[0.34, 0.066], [0.37, 0.048], [0.455, 0.024], [0.535, 0.008], [0.56, 0]].map(([r, y]) => [r * rf, y * T]);
  const curve = (pts, n) => new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(n).map((q) => [Math.max(1e-4, q.x), q.y]);
  const engine = {
    Steel: [turned(curve(bellOut, low ? 10 : 16), null, low ? 28 : 40).geometry, turned([[0.0001, 0.050], [0.10, 0.044], [0.075, 0.026], [0.0001, 0.004]].map(([r, y]) => [r * rf, y * T]), null, 18).geometry],
    Gold: [turned([[0.525, 0.002], [0.545, -0.0025], [0.590, -0.0015], [0.598, 0.004], [0.582, 0.009], [0.550, 0.010]].map(([r, y]) => [r * rf, y * T]), null, low ? 28 : 40).geometry],
    Jet: [new THREE.LatheGeometry(curve([[0.0001, 0.052], [0.22, 0.052], [0.31, 0.046], [0.40, 0.024], [0.49, 0.008], [0.535, 0.0005]].map(([r, y]) => [r * rf, y * T]), low ? 10 : 16).map(([r, y]) => new THREE.Vector2(r, y)), low ? 28 : 40)],
  };
  {
    // (the hot metal's light, by how far down it is)
    const P = engine.Jet[0].attributes.position, uv = engine.Jet[0].attributes.uv;
    for (let i = 0; i < P.count; i++) uv.setXY(i, 0.5, clamp01(P.getY(i) / (0.052 * T)));
    // (the ribs down it, and three vanes across its throat)
    for (let i = 0; i < 8; i++) {
      const g = new THREE.BoxGeometry(0.0055 * T, 0.034 * T, 0.010 * T), k = i / 8 * TAU;
      engine.Steel.push(g.rotateX(0.30).translate(0, 0.028 * T, 0.475 * rf).rotateY(k));
    }
    for (let i = 0; i < 3; i++) engine.Steel.push(new THREE.BoxGeometry(0.62 * rf, 0.007 * T, 0.0028 * T).translate(0, 0.037 * T, 0).rotateY(i / 3 * Math.PI));
  }
  // (what they all sit in: the shelf the walls hang from, which is the boot's as it ever was; the
  // dark sleeve the engine runs in, hooped; and round that a line of light, that shows once the
  // walls are open)
  const seat = {
    Suit: [turned([[0.93 * rf - 0.004 * T, yHi - 0.002 * T], [0.93 * rf - 0.0005 * T, yHi + 0.0025 * T], [0.93 * rf - 0.007 * T, yHi + 0.008 * T], [rs - 0.002 * T, L * 0.375]], null).geometry],
    Under: [turned([[0.62 * rf, 0.32 * L], [0.62 * rf, 0.055 * L], [0.67 * rf, 0.055 * L], [0.71 * rf, 0.11 * L], [0.71 * rf, 0.33 * L]], null).geometry],
    Steel: [0.10, 0.285].map((y) => turned([[0.70 * rf, (y - 0.018) * L], [0.735 * rf, (y - 0.014) * L], [0.735 * rf, (y + 0.014) * L], [0.70 * rf, (y + 0.018) * L]], null).geometry),
    Line: [turned([[0.708 * rf, 0.185 * L], [0.728 * rf, 0.190 * L], [0.728 * rf, 0.205 * L], [0.708 * rf, 0.210 * L]], null).geometry],
  };
  const rod = { Steel: [turned([[0.0001, 0], [0.0042, 0], [0.0042, 1 / T], [0.0001, 1 / T]].map(([r, y]) => [r * T, y * T]), null, 10).geometry] }; // (one unit long)
  const put = (b, set) => { for (const [name, list] of Object.entries(set)) for (const g of list) lay(b, g, name); };

  for (const F of B.legs) {
    const A = 0.36 * L, gim = new THREE.Object3D(), house = new THREE.Object3D(); // (turned about the ankle: gim)
    gim.position.y = A;
    house.position.y = -A;
    gim.add(house);
    F.foot.add(gim);
    const O = { F, gim, turn: new THREE.Vector3(), walls: [], y: 0, yv: 0, mouth: null, flames: [], halo: null };
    put(bone(house), seat);
    for (let i = 0; i < N; i++) {
      const round = new THREE.Object3D(); // (stood at its place round the boot, one of them in front)
      round.rotation.y = i / N * TAU;
      house.add(round);
      const w = bone(round, 0, H.y, H.r), s = bone(w, 0, yLo + 0.001 * T - H.y + ySole * 0.4, RIM - H.r), r = bone(round, 0, 0.285 * L, 0.70 * rf);
      put(w, petal);
      for (const g of sole) lay(s, g, 'Steel');
      put(r, rod);
      O.walls.push({ w, s, r, a: 0, v: 0, n: [0, 3, 1, 4, 2, 5][i] });
    }
    O.bell = bone(house, 0, 0.012 * T, 0);
    put(O.bell, engine);
    // (where the fire leaves it, down its axis, and how long it is at most)
    const mouth = O.mouth = new THREE.Object3D();
    mouth.position.y = 0.010 * T;
    O.bell.add(mouth);
    [[0.058 * T, 0.44 * T], [0.029 * T, 0.25 * T]].forEach(([rad, ln], k) => {
      const out = new THREE.SplineCurve([[0.0001, -1], [0.26, -0.8], [0.62, -0.5], [0.95, -0.22], [1, -0.1], [0.66, 0]].map(([x, y]) => new THREE.Vector2(x * rad, y * ln))).getPoints(20);
      const f = new THREE.Mesh(new THREE.LatheGeometry(out.map((q) => new THREE.Vector2(Math.max(1e-6, q.x), q.y)), 24), B.burn[k]);
      f.renderOrder = 1;
      f.frustumCulled = f.visible = false;
      mouth.add(f);
      O.flames.push(f);
    });
    // (and the glare of it, which always faces us: from behind, that is what there is to see)
    O.halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), B.halo());
    O.halo.renderOrder = 2;
    O.halo.frustumCulled = O.halo.visible = false;
    mouth.add(O.halo);
    feet.push(O);
  }
  const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), meshes = [];
  for (const [name, geos] of sets) {
    const o = new THREE.SkinnedMesh(mergeGeometries(geos), matOf(name));
    o.bind(skeleton, new THREE.Matrix4());
    o.frustumCulled = false;
    o.receiveShadow = /^(Suit|Gold|Steel|Under)$/.test(name);
    o.castShadow = name === 'Suit';
    o.renderOrder = -1;
    root.add(o);
    meshes.push(o);
  }

  // ---------------------------------------------------------------------------
  // S: { on (it flies: 0, 1), heat (how hard they push, 0 to 1 and a little over), flick (how
  //      unevenly just now), dash, aim (the way the fire is to go, in the world: nothing, and it
  //      goes where the boot does), hard (how much of that is flying), time, eye (the way we look) }
  // ---------------------------------------------------------------------------
  const st = { k: 0, open: 0, burn: 0, shut: true };
  const n0 = new THREE.Vector3(), ax = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), m0 = new THREE.Matrix4();
  function step(dt, S) {
    st.k = clamp01(st.k + (S.on ? dt / GO.time[0] : -dt / GO.time[1]));
    const k = st.k, T1 = S.heat;
    st.open = ramp(k, GO.wall[0], GO.bell[1]);
    st.burn = ramp(k, ...GO.burn);
    const inn = ramp(k, ...GO.sole);
    feet.forEach((O, side) => {
      // (turned on its ankle, as far as that goes, so that it pushes the way it is to go)
      const F = O.F.foot, lim = mix(GO.tip[0], GO.tip[1], S.hard) * (S.aim ? 1 : 0);
      ax.set(0, 0, 0);
      if (lim > 0) {
        F.updateWorldMatrix(true, false);
        F.getWorldQuaternion(q0);
        n0.set(0, -1, 0).applyQuaternion(q0);
        ax.crossVectors(n0, S.aim);
        const s = ax.length(), a = Math.atan2(s, n0.dot(S.aim));
        if (s > 1e-5) ax.multiplyScalar(Math.min(a, lim) / s).applyQuaternion(q0.invert()); else ax.set(0, 0, 0);
        // (and never quite still, each in its own time)
        const hunt = 0.035 * (1 - 0.6 * S.hard) * Math.min(1, T1 * 2);
        ax.x += hunt * Math.sin(S.time * 2.7 + side * 2.1);
        ax.z += hunt * Math.sin(S.time * 2.1 + side * 1.3 + 0.7);
      }
      O.turn.lerp(ax, damp(S.hard > 0.5 ? 14 : 9, dt));
      const a = O.turn.length();
      if (a > 1e-5) O.gim.quaternion.setFromAxisAngle(ax.copy(O.turn).divideScalar(a), a); else O.gim.quaternion.identity();

      for (const W of O.walls) {
        const d = GO.wall[2] * W.n, to = ramp(k, GO.wall[0] + d, GO.wall[1] + d);
        spring(W, 'a', 'v', to * (GO.flare * (1 + 0.30 * S.dash) + 0.018 * T1 * Math.sin(S.time * 47 + W.n * 2.3)), 30, 0.52, dt);
        W.w.rotation.x = -Math.max(-0.01, W.a);
        W.s.scale.set(1, 1, mix(1, 0.20, inn));
        // (its rod, from the sleeve to the back of it)
        const c = Math.cos(W.a), s = Math.sin(W.a), py = -0.62 * (yHi - yLo), pz = -0.010 * T;
        p1.set(0, H.y + py * c - pz * -s, H.r + pz * c - py * s).sub(W.r.position);
        const len = Math.max(1e-4, p1.length());
        W.r.quaternion.setFromUnitVectors(n0.set(0, 1, 0), p1.divideScalar(len));
        W.r.scale.set(1, len, 1);
      }
      spring(O, 'y', 'yv', ramp(k, ...GO.bell) * (1 + 0.16 * S.dash), 26, 0.6, dt);
      O.bell.position.y = mix(0.012, -0.030, O.y) * T;

      // The fire. Held still, a small light out of the hole in the sole; flying, all of it.
      const on = T1 > 0.03, w = mix(0.54, 1, st.burn), l = mix(0.74, 1, st.burn); // (shut, a narrow one, but long enough to be seen to hold it up)
      O.flames.forEach((f, i) => {
        f.visible = on;
        if (on) f.scale.set(w * (0.72 + 0.28 * T1 + 0.25 * S.dash), l * (0.24 + 0.76 * T1 + 0.9 * S.dash) * S.flick * ((i + side) & 1 ? 1.07 : 0.95), w * (0.72 + 0.28 * T1 + 0.25 * S.dash));
      });
      const glare = clamp01(T1 * 1.3) * mix(0.55, 1, st.burn);
      O.halo.visible = on;
      if (on) {
        O.mouth.updateWorldMatrix(true, false);
        O.mouth.getWorldQuaternion(q1);
        O.halo.quaternion.copy(q1.invert()).multiply(S.eye);
        O.halo.scale.setScalar(mix(0.15, 0.36, st.burn) * T * (0.8 + 0.3 * T1 + 0.4 * S.dash) * (0.94 + 0.06 * S.flick));
        O.halo.material.opacity = 0.62 * glare * S.flick;
      }
    });
    hot.emissiveIntensity = T1 * 2.6 * S.flick * mix(0.8, 1.15, st.burn);
    mats.Line.emissiveIntensity = 1.5 * (0.6 + 1.6 * st.open * T1 + S.dash);
    st.shut = k <= 0;
  }
  return {
    step, st, hot, meshes, bones, feet, mouths: feet.map((O) => O.mouth), flames: feet.map((O) => O.flames),
    // (what is solid of them, where it is now: for what is made of the shape of the whole body)
    solid() { return parts.filter((p) => p.material.name !== 'Jet').map((p) => { p.bone.updateWorldMatrix(true, false); return { geometry: p.geometry, material: p.material, matrixWorld: p.bone.matrixWorld }; }); },
  };
}
