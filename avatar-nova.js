// The guide's own core, once it has found the one that is made for its chest (flight-nova.js):
// a collar round it with ten lamps, one for each second it takes to be ready again; over it
// five leaves of gold that shut like a flower and are thrown open to let it out; under them a
// rotor that comes up out of the well as it is loaded; and, on its back, for who flies behind
// it, the same ten lamps down either side of its spine. And the light of it: the ball it holds
// between its hands, what runs in to that, and what comes of it.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const mix = (a, b, k) => a + (b - a) * k;
const damp = (k, dt) => 1 - Math.exp(-k * dt);

const FACE_VS = 'varying vec2 vU; void main() { vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const NOISE = `
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
// The ball: threads of light turning on a sphere, one inside another, white where they are thick.
const BALL_FS = `
uniform float uT, uK, uFull;
varying vec2 vU;
${NOISE}
float web(vec3 p) {
  p += 0.8 * vec3(n3(p * 1.4 + uT * 0.7), n3(p * 1.4 + 9.0 - uT * 0.6), n3(p * 1.4 + 21.0));
  return pow(1.0 - clamp(abs(n3(p * 1.7) - 0.5) * 6.0, 0.0, 1.0), 4.0) + 0.6 * pow(1.0 - clamp(abs(n3(p * 3.6 + 4.0) - 0.5) * 6.0, 0.0, 1.0), 4.0);
}
void main() {
  float r = length(vU);
  if (r > 1.0) discard;
  float R = 0.62, k = 0.0, rim = 0.0;
  if (r < R) {
    float z = sqrt(R * R - r * r) / R;
    vec2 q = vU / R;
    float a = uT * (0.9 + 2.2 * uK), c = cos(a), s = sin(a);
    vec3 f = vec3(q, z), b = vec3(q, -z);
    f.xz = mat2(c, s, -s, c) * f.xz; b.xz = mat2(c, s, -s, c) * b.xz;
    k = web(f * 1.7 + 3.0) + 0.45 * web(b * 1.7 + 3.0) + 0.7 * web(f * 1.1 + vec3(0.0, uT * 2.2, 11.0));
    rim = pow(1.0 - z, 2.4);
  }
  float heart = exp(-r * r * mix(60.0, 15.0, uK * uK)), out1 = exp(-max(0.0, r - R * 0.92) * 9.0) * smoothstep(1.0, 0.55, r);
  float beat = 0.88 + 0.12 * sin(uT * mix(9.0, 46.0, uK));
  vec3 c = vec3(0.10, 0.86, 0.72) * (k * 0.85 + rim * 0.8 + out1 * 0.32) + vec3(0.78, 1.0, 0.95) * (heart * 1.25 + k * k * 0.42);
  gl_FragColor = vec4(c * beat * uK * (1.0 + 0.5 * uFull), 0.0);
}`;
// All round it: what is on its way in, on threads that turn; a ring drawn tight again and again;
// and the light it stands in.
const DRAW_FS = `
uniform float uT, uK, uFull, uNo;
varying vec2 vU;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() {
  float r = length(vU);
  if (r > 1.0) discard;
  float a = atan(vU.y, vU.x) / 6.2831853 + 0.5, k = 0.0, w = 0.0;
  for (int i = 0; i < 2; i++) {
    float n = i == 0 ? 41.0 : 73.0, q = fract(a + 0.05 * float(i) + 0.10 * log(r + 0.05) + uT * 0.03 * (i == 0 ? 1.0 : -1.4)) * n, id = floor(q), d = h1(id + 13.0 * float(i));
    float x = abs(fract(q) - 0.5) * 2.0, run = fract(d * 7.0 + uT * (0.5 + 0.7 * d) * (0.8 + 0.9 * uK)), at = 1.0 - run * run * 0.86;
    // (each a drop with a tail behind it, on its way in)
    float tail = smoothstep(at + 0.10 + 0.42 * run, at, r) * smoothstep(at - 0.014, at + 0.004, r);
    k += smoothstep(1.0, 0.1, x * (0.9 + 4.2 * r)) * tail * step(d, 0.25 + 0.75 * uK) * (0.35 + 0.65 * run);
  }
  float ring = fract(-uT * 0.9), at1 = 0.16 + 0.72 * ring * ring;
  w = exp(-pow((r - at1) * 34.0, 2.0)) * (1.0 - ring) * smoothstep(0.35, 0.8, uK);
  vec3 c = vec3(0.10, 0.80, 0.67) * (k * 1.15 + w * 0.38 + exp(-r * 5.2) * 0.42 * uK) + vec3(0.7, 1.0, 0.94) * k * k * 0.5;
  c += vec3(0.45, 1.0, 0.90) * uFull * (exp(-abs(vU.y) * 60.0) * exp(-abs(vU.x) * 3.2)) * 0.55;
  c = c * uK + vec3(0.12, 0.62, 0.54) * uNo * exp(-r * 9.0) * (0.5 + 0.5 * sin(uT * 70.0));
  gl_FragColor = vec4(c * smoothstep(1.0, 0.7, r), 0.0);
}`;
// Let go of: a star that eats the eye for a moment, and its rays.
const GONE_FS = `
uniform float uG, uSeed;
varying vec2 vU;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() {
  float r = length(vU);
  if (r > 1.0) discard;
  float q = exp(-uG * 5.0), a = (atan(vU.y, vU.x) / 6.2831853 + 0.5) * 31.0, id = floor(a), d = h1(id + uSeed), x = abs(fract(a) - 0.5) * 2.0;
  float ray = smoothstep(1.0, 0.0, x * (0.7 + 2.0 * r)) * smoothstep(0.25 + 0.75 * d * d, 0.0, r) * step(0.3, d);
  vec3 c = vec3(0.86, 1.0, 0.97) * exp(-r * r * mix(90.0, 26.0, q)) * 1.7 * q;
  c += vec3(0.16, 0.90, 0.76) * (ray * 1.1 * q + exp(-r * 5.6) * 0.42 * q);
  c += vec3(0.6, 1.0, 0.94) * exp(-abs(vU.y) * 46.0) * exp(-abs(vU.x) * 2.0) * 1.3 * q;
  gl_FragColor = vec4(c * smoothstep(1.0, 0.75, r), 0.0);
}`;

// B: { R: the core's radius; T: its height; core: the group the core is in, front +z, from the
//      floor of its well; face: how far over that the plate is; back: the group on its back;
//      trunk: all of its body's armour; plate, turned, fuse, look(name, dissolve); low }
export function makeNova(B) {
  const { R, T, core, face, back, trunk, plate, turned, fuse, look, low } = B;
  const dis = { value: 1 }, z0 = face / R, E = 0.0016 * T;
  const M = { suit: look('Suit', dis), gold: look('Gold', dis), steel: look('Steel', dis), black: look('Black', dis), line: look('Line', dis) };
  // (unlit, they are dark glass)
  const lamps = Array.from({ length: 10 }, () => { const m = look('Line', dis); m.color.setRGB(0.006, 0.045, 0.042); return m; });
  const g = new THREE.Group(), b = new THREE.Group();
  g.visible = b.visible = false;
  core.add(g);
  back.add(b);
  const ring = (pts, mat, seg = low ? 40 : 72) => { const m = turned(pts.map(([r, y]) => [r * R, y * R]), mat, seg); m.rotation.x = Math.PI / 2; return m; };

  // The collar: it stands on the chest, over the lip of the well, and goes down into the plates
  // at its sides, where they fall away from it.
  const collar = new THREE.Group();
  collar.add(ring([[1.36, z0 - 0.30], [1.36, z0 + 0.13], [1.41, z0 + 0.19], [1.70, z0 + 0.19], [1.84, z0 + 0.05], [1.88, z0 - 0.70]], M.suit));
  collar.add(ring([[1.20, z0 - 0.35], [1.20, z0 + 0.15], [1.25, z0 + 0.23], [1.33, z0 + 0.23], [1.37, z0 + 0.15], [1.37, z0 - 0.2]], M.gold));
  collar.add(ring([[1.87, z0 - 0.68], [1.87, z0 - 0.06], [1.94, z0 - 0.12], [1.95, z0 - 0.75]], M.steel));
  g.add(fuse(collar));
  // (its lamps, let into it: the first at the top, and on round as a clock goes)
  const arc = new THREE.Shape(), half = (TAU / 10) * 0.39;
  arc.absarc(0, 0, R * 1.655, -half, half, false);
  arc.absarc(0, 0, R * 1.485, half, -half, true);
  const arcG = new THREE.ExtrudeGeometry(arc, { depth: R * 0.05, bevelEnabled: true, bevelThickness: R * 0.02, bevelSize: R * 0.02, bevelSegments: 1, curveSegments: 6 });
  lamps.forEach((mat, i) => { const m = new THREE.Mesh(arcG, mat); m.rotation.z = Math.PI / 2 - ((i + 0.5) / 10) * TAU; m.position.z = R * (z0 + 0.17); g.add(m); });

  // The leaves, each hung from the edge of the collar.
  const LEAVES = 5, leaf = (() => {
    const at = (u, v, o) => {
      const r = mix(1.215, 0.40, v), a = (u - 0.5) * (TAU / LEAVES - 0.085 / r) * (1 - 0.10 * v);
      return o.set((r * Math.cos(a) - 1.215) * R, r * Math.sin(a) * R, (0.05 + 0.34 * Math.sin((v * Math.PI) / 2) - 0.05 * Math.pow(Math.abs(u - 0.5) * 2, 2)) * R);
    };
    const l = new THREE.Group(), under1 = (p, o) => o.set(p.x, p.y, p.z - 1);
    l.add(plate(low ? 5 : 8, low ? 5 : 8, at, 0.075 * R, E, M.gold, { inside: under1 }));
    l.add(plate(2, 4, (u, v, o) => at(0.42 + 0.16 * u, 0.16 + 0.60 * v, o), 0.03 * R, E * 0.4, M.line, { inside: under1, base: 0.075 * R }));
    return fuse(l);
  })();
  const leaves = Array.from({ length: LEAVES }, (_, i) => {
    const turn = new THREE.Group(), hinge = i ? leaf.clone() : leaf;
    turn.rotation.z = Math.PI / 2 + (i / LEAVES) * TAU;
    hinge.position.set(1.215 * R, 0, (z0 + 0.12) * R);
    turn.add(hinge);
    g.add(turn);
    return { hinge, a: 0, v: 0 };
  });
  // The rotor: three claws on a ring, down in the well till it is wanted.
  const rotor = new THREE.Group();
  {
    const r = new THREE.Group();
    r.add(ring([[0.50, 0], [0.64, 0], [0.70, 0.06], [0.66, 0.16], [0.52, 0.16], [0.50, 0]], M.steel, low ? 28 : 44));
    r.add(ring([[0.70, 0.04], [0.75, 0.05], [0.75, 0.10], [0.69, 0.11]], M.line, low ? 28 : 44));
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Group();
      c.rotation.z = (i / 3) * TAU;
      const claw = new THREE.Mesh(new THREE.CapsuleGeometry(0.075 * R, 0.46 * R, 4, 12), M.gold);
      claw.rotation.set(Math.PI / 2, 0, 0);
      claw.rotation.order = 'ZYX';
      claw.position.set(0.60 * R, 0, 0.34 * R);
      c.add(claw);
      r.add(c);
    }
    rotor.add(fuse(r));
    g.add(rotor);
  }
  // On its back: five lamps down either side of the spine, laid on the plate there as ribs are,
  // lit from the foot of it up, side and side about.
  {
    back.updateWorldMatrix(true, true);
    trunk.updateWorldMatrix(true, true);
    const ray = new THREE.Raycaster(), inv = new THREE.Matrix4().copy(back.matrixWorld).invert(), nm = new THREE.Matrix3(), p = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), box = new THREE.Box3();
    back.children.forEach((o) => { if (o.isMesh && o.geometry) { o.geometry.computeBoundingBox(); if (o === back.children[0] || o === back.children[1]) box.union(o.geometry.boundingBox); } });
    const wide = B.tw * 0.122, high = (box.max.y - box.min.y) * 0.33, len = B.tw * 0.092, r = B.tw * 0.0165, seat = new THREE.CapsuleGeometry(r * 1.75, len, 4, 12), lit = new THREE.CapsuleGeometry(r, len * 0.86, 4, 10), beds = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1, row = Math.floor(i / 2), y = high * (-1 + 0.5 * row), x = side * wide;
      p.set(x, y, -1.5 * T).applyMatrix4(back.matrixWorld);
      d.set(0, 0, 1).transformDirection(back.matrixWorld);
      ray.set(p, d);
      const hit = ray.intersectObjects([back, trunk], true).filter((q) => q.object.isMesh && !b.getObjectById(q.object.id))[0], o = new THREE.Group();
      if (hit) {
        o.position.copy(hit.point).applyMatrix4(inv);
        n.copy(hit.face.normal).applyMatrix3(nm.getNormalMatrix(hit.object.matrixWorld)).normalize().transformDirection(inv);
        if (n.z > 0) n.negate();
      } else { o.position.set(x, y, 0); n.set(0, 0, -1); }
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), n).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2 + side * 0.36));
      const bed = new THREE.Mesh(seat, M.black), m = new THREE.Mesh(lit, lamps[i]), q = new THREE.Group();
      bed.scale.set(1, 1, 0.55);
      m.position.z = -r * 1.0;
      q.position.copy(o.position);
      q.quaternion.copy(o.quaternion);
      q.add(bed);
      beds.add(q);
      o.add(m);
      b.add(o);
    }
    b.add(fuse(beds));
  }
  for (const o of [g, b]) o.traverse((m) => { if (m.isMesh) m.frustumCulled = false; });

  // ---------- its light ----------
  const quad = new THREE.PlaneGeometry(2, 2), group = new THREE.Group(), shared = { uT: { value: 0 }, uK: { value: 0 }, uFull: { value: 0 }, uNo: { value: 0 } };
  const lit = (fs, uniforms, order, deep) => {
    const m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ vertexShader: FACE_VS, fragmentShader: `precision highp float;\n${fs}`, uniforms, transparent: true, depthWrite: false, depthTest: deep, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, premultipliedAlpha: true }));
    m.frustumCulled = m.visible = false;
    m.renderOrder = order;
    group.add(m);
    return m;
  };
  const goneU = { uG: { value: 9 }, uSeed: { value: 0 } };
  const ball = lit(BALL_FS, shared, 5, true), draw = lit(DRAW_FS, shared, 6, true), gone = lit(GONE_FS, goneU, 11, false);

  // ---------- a moment of it ----------
  // S: { on: whether it has it, and is there to be seen; melt: how far it is dissolved; k: how
  //    far it is loaded, 0..1; full: all of it, and held; go: since it went off (s); rest: how
  //    far it is ready again, 0..1; ready, no: it just is; it was asked and is not (1, dying
  //    away); at: where its core is, out: the way that faces; H: how tall it is there; time }
  const V = { on: 0, open: 0, spin: 0, turn: 0, seed: 0, was: 99, heat: 0, up: 0 }, p1 = new THREE.Vector3();
  function step(dt, S) {
    V.on += ((S.on ? 1 : 0) - V.on) * damp(S.on ? 3.2 : 7, dt);
    const seen = V.on > 0.01 && S.melt < 0.98;
    g.visible = b.visible = seen;
    dis.value = 1 - smooth(V.on) * (1 - clamp01(S.melt));
    if (S.go < V.was) V.seed = Math.random() * 40;
    V.was = S.go;
    const out = S.go < 1.15, k = S.k;
    if (seen) {
      // (thrown open as it is loaded, wide as it goes off; shut again, hard, a while after)
      const want = out ? 1.12 : k > 0.01 ? 0.25 + 0.75 * smooth(k * 1.6) : 0.10 * S.ready;
      V.heat = out && S.go < 0.1 ? 1 : V.heat * (1 - damp(1.3, dt));
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
      leaves.forEach((L, i) => {
        for (let j = 0; j < n; j++) { L.v += (want - L.a) * (out ? 420 : k > 0.01 ? 150 : 210) * h; L.v *= 1 - (out ? 24 : 17) * h; L.a += L.v * h; if (L.a < 0) { L.a = 0; L.v *= -0.25; } }
        L.hinge.rotation.y = 1.95 * L.a + (k > 0.4 ? 0.035 * k * Math.sin(S.time * 63 + i * 1.7) : 0);
      });
      V.up += ((out ? 1 : smooth(k * 1.25)) - V.up) * damp(out ? 20 : 7, dt);
      V.spin += ((out ? 34 : 3 + 30 * k * k) * (V.up > 0.02 ? 1 : 0) - V.spin) * damp(5, dt);
      V.turn = (V.turn + V.spin * dt) % TAU;
      g.scale.setScalar(1 + 0.16 * smooth(k) + (out ? 0.16 * Math.exp(-S.go * 3) : 0)); // (it swells with it)
      rotor.visible = V.up > 0.02;
      rotor.position.z = R * mix(0.10, 0.95, V.up);
      rotor.rotation.z = V.turn;
      rotor.scale.setScalar(1 + 0.18 * k);
      // (lamp by lamp as it comes back, the one it is at the brightest; all of them, ready; as
      // it is loaded they are gone round faster and faster)
      const at = S.rest * 10, round = S.time * (2 + 16 * k);
      lamps.forEach((m, i) => {
        const x = clamp01(at - i), now = x > 0 && x < 1 ? 1 : 0, run = Math.pow(0.5 + 0.5 * Math.cos((i / 10) * TAU - round), 6);
        const calm = 0.95 + 0.14 * Math.sin(S.time * 2.6 - i * 0.6);
        m.emissiveIntensity = 1.8 * (S.rest >= 1 ? calm : x * 0.8 + now * (0.9 + 0.5 * Math.sin(S.time * 14))) + k * (0.8 + 3.2 * run + 1.6 * k) + 3 * S.ready + (out ? 4 * Math.exp(-S.go * 7) : 0) + 0.9 * S.no * (0.5 + 0.5 * Math.sin(S.time * 60 + i));
      });
      M.line.emissiveIntensity = 0.35 + 0.75 * S.rest + 3.2 * k + 2 * S.ready + 5 * V.heat;
    }
    // the light: a little ahead of its chest, between the hands it holds it in
    shared.uT.value = S.time % 600;
    shared.uK.value = k;
    shared.uFull.value = S.full;
    shared.uNo.value = S.no;
    p1.copy(S.at).addScaledVector(S.out, S.H * (0.05 + 0.055 * smooth(k)));
    ball.visible = k > 0.01;
    if (ball.visible) { ball.position.copy(p1); ball.scale.setScalar(S.H * (0.030 + 0.088 * smooth(k) + 0.006 * k * Math.sin(S.time * 51))); }
    draw.visible = k > 0.01 || S.no > 0.02;
    if (draw.visible) { draw.position.copy(p1); draw.scale.setScalar(S.H * mix(0.42, 0.86, smooth(k))); }
    gone.visible = S.go < 1.1;
    if (gone.visible) { goneU.uG.value = S.go; goneU.uSeed.value = V.seed; gone.position.copy(p1); gone.scale.setScalar(S.H * (0.9 + 1.6 * (1 - Math.exp(-S.go * 6)))); }
    group.visible = ball.visible || draw.visible || gone.visible;
  }
  return { group, g, b, step, V, meshes: [g, b, rotor, ball, draw, gone] };
}
