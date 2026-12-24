// The ship's panel, along the top of the page: its three modules, the rail the route runs
// in, a cut stone for each sector and the guide's helmet going along it, all of them things
// (built with the rest: tools/objetos, bits). The words, the links and the readings on it
// stay the page's own, in front.
//
// It has to be over the page, and the space is behind it: so it is drawn first, on the top
// of the space's canvas, taken from there to a small canvas of its own in the bar, and the
// space drawn over it. Only when something on it changes. One unit here is one px.
import * as THREE from 'three';
import { DECK_TONE } from './flight-kit.js';
import { GLASS_VS, FACE_FS, LINE_FS, CUTS } from './flight-objects.js';

const V3 = THREE.Vector3;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const FAR = 1250; // how far off it is looked at from

// The glass of a module: whatever its outline is, by the lines its sides are on.
const PANE_FS = `
uniform vec2 uHalf;
uniform float uTime, uIn;
uniform vec3 uE[6];
uniform samplerCube uEnv;
varying vec2 vQ;
varying vec3 vW, vL;
void main() {
  float near = 1e5;
  for (int i = 0; i < 6; i++) near = min(near, dot(uE[i].xy, vQ) + uE[i].z);
  near -= uIn;
  if (near < 0.0) discard;
  float y = vQ.y / uHalf.y * 0.5 + 0.5, px = max(fwidth(vQ.x), 1e-3);
  vec3 amber = vec3(1.0, 0.42, 0.10);
  vec3 c = mix(vec3(0.0100, 0.0135, 0.0200), vec3(0.0040, 0.0055, 0.0090), y);
  c *= 0.86 + 0.14 * smoothstep(0.35, 0.65, abs(fract(vQ.y / 3.0) - 0.5) * 2.0);
  // a mesh behind it, and the light of its own frame coming in at the sides
  vec2 deep = vQ - vL.xy / max(vL.z, 1.0) * 9.0;
  float mesh = 1.0 - smoothstep(0.0, 0.5 + px, abs(fract((deep.x + deep.y) / 11.0) - 0.5) * 11.0);
  c += amber * 0.0035 * mesh;
  c += amber * (0.075 * exp(-near * 0.30) + 0.012 * exp(-near * 0.06));
  vec3 V = normalize(-vW), R = reflect(-V, vec3(0.0, 0.0, 1.0)), r = textureLod(uEnv, R, 2.0).rgb;
  c += r * r * 4.0 * 0.03;
  gl_FragColor = vec4(toScreen(c), 1.0);
}
`;
// the helmet's jet
const JET_FS = `
uniform float uK, uTime;
varying vec2 vQ;
uniform vec2 uHalf;
varying vec3 vW, vL;
void main() {
  vec2 q = vQ / uHalf;
  float x = q.x * 0.5 + 0.5, w = mix(0.25, 1.0, x);
  float a = pow(x, 1.7) * exp(-pow(q.y / w * 1.7, 2.0)) * (0.85 + 0.15 * sin(uTime * 41.0 + x * 9.0)) * uK;
  gl_FragColor = vec4(mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.92, 0.78), smoothstep(0.55, 1.0, x)) * a, a * 0.6);
}
`;

export function createPanel({ space, bar }) {
  const { kit, clock, renderer } = space;
  // (it stops listening when the flight is let go of: flight.js, drop)
  const hear = (n, what, f, o) => n.addEventListener(what, f, { ...o, signal: space.signal });
  const doc = document.documentElement;
  const nav = bar.querySelector('.hud-route'), links = [...nav.querySelectorAll('.nav-link')], dots = links.map((a) => a.querySelector('.nav-node')), names = links.map((a) => a.querySelector('.nav-name'));
  const sound = bar.querySelector('.sound-toggle'), gauge = bar.querySelector('.hud-vel');
  const brand = bar.querySelector('.brand'), logo = bar.querySelector('.brand-mark'), bars = sound ? [...sound.querySelectorAll('.sound-bars i')] : [];
  const him = { want: 0, turn: 0 };
  let beatT = 0;
  const cv = document.createElement('canvas'), g2 = cv.getContext('2d');
  cv.className = 'hud-3d';
  cv.setAttribute('aria-hidden', 'true');
  bar.prepend(cv);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(10, 1, 100, 3000);
  const pane = new THREE.PlaneGeometry(2, 2);
  const size = { w: 0, h: 0 };
  // where the pointer is, a lamp over the panel
  const lamp = { x: 0.32, to: 0.32, k: 0.6, want: 0.6 };
  let ready = false, up = false, dirty = 3, small = false;
  let way = { xs: [], from: 0, to: 1, a: 0, b: 0 };
  const now = { x: 0, level: 0, face: 1, lean: 0 };
  const grip = { x: NaN, w: 0, on: 0, y: 0, h: 18, at: -1 };
  const ship = { x: NaN, yaw: 0.35, level: 0, lean: 0 };

  const mats = [];
  function piece(geo, base, k) {
    const U = { uHalf: { value: new THREE.Vector2(1, 1) }, uBase: { value: new THREE.Vector2(...base) }, uUnit: { value: 1 } };
    const m = new THREE.Mesh(geo, kit.hull(k, U, { SLATE: 1 }));
    m.scale.setScalar(k);
    m.frustumCulled = false;
    m.userData.U = m.material.uniforms;
    mats.push(m.material.uniforms);
    scene.add(m);
    return m;
  }
  // (as large as it was built, its unit so many px)
  const whole = (m, u) => { const U = m.userData.U; U.uUnit.value = u; U.uHalf.value.copy(U.uBase.value).multiplyScalar(u); };
  const drawn = (m, w, h, u) => { const U = m.userData.U; U.uUnit.value = u; U.uHalf.value.set(w / 2, h / 2); };
  const LAID = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  function sheet(fs, uniforms, order) {
    const m = new THREE.Mesh(pane, new THREE.ShaderMaterial({ vertexShader: GLASS_VS, fragmentShader: `precision highp float;\n${DECK_TONE}\n${fs}`, uniforms: { uHalf: { value: new THREE.Vector2(1, 1) }, uUnit: { value: 1 }, uTime: clock, uEnv: kit.env, uDeck: kit.deck, ...uniforms }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -16, ...LAID }));
    m.frustumCulled = false;
    m.renderOrder = order;
    m.userData.U = m.material.uniforms;
    scene.add(m);
    return m;
  }

  const pods = [['.hud-left', 'podl'], ['.hud-route', 'podc'], ['.hud-right', 'podr']].map(([sel, name]) => ({ el: bar.querySelector(sel), name }));
  const P = {}; // the rest of its pieces
  let node = null;
  const made = Promise.all([kit.load('bits'), kit.load('key')]).then(([B, K]) => {
    node = (n) => B.nodes.find((x) => x.name === n).geo;
    for (const p of pods) {
      p.m = piece(node(p.name), [2, 0.5], B.k);
      p.glass = sheet(PANE_FS, { uE: { value: Array.from({ length: 6 }, () => new V3(0, 0, 1e4)) }, uIn: { value: 2 } }, 1);
    }
    P.beam = piece(node('beam'), [2, 0.1], B.k);
    P.line = sheet(LINE_FS, { uA: { value: 0 }, uB: { value: 0 }, uOn: { value: 1 }, uSeg: { value: 0 }, uJ: { value: new THREE.Vector2(2, 2) } }, 2);
    P.studs = links.map(() => ({ sock: piece(node('stud'), [0.5, 0.5], B.k), gem: piece(node('gem'), [0.5, 0.5], B.k), lit: 0, hot: 0, want: 0, turn: 0 }));
    P.helm = piece(node('helm'), [0.5, 0.5], B.k);
    // what closes on the name of where one is, or is about to go
    P.hold = [1, -1].map(() => piece(node('brk'), [0.14, 0.5], B.k));
    // his mark, and how loud it is
    P.mark = piece(node('mark'), [1.05, 0.5], B.k);
    P.bars = bars.map(() => piece(node('sbar'), [0.5, 2], B.k));
    // how fast it goes: a gauge
    P.vel = piece(node('beam'), [2, 0.1], B.k);
    P.cells = sheet(LINE_FS, { uA: { value: 0 }, uB: { value: 0 }, uOn: { value: 1 }, uSeg: { value: 1 }, uJ: { value: new THREE.Vector2(2, 2) } }, 2);
    P.jet = sheet(JET_FS, { uK: { value: 0 } }, 3);
    const k = (n) => K.nodes.find((x) => x.name === n).geo;
    P.base = piece(k('base'), [2, 0.5], K.k);
    P.cap = piece(k('cap'), [2, 0.5], K.k);
    P.face = sheet(FACE_FS, { uCut: { value: new THREE.Vector2(...CUTS.key) }, uOn: { value: 1 }, uFill: { value: 0 }, uHot: { value: 0 }, uSeed: { value: 0.4 } }, 4);
    P.key = { hot: 0, want: 0, down: 0, press: 0 };
    ready = true;
    measure();
  }).catch((e) => console.warn('[space] panel', e));

  // what answers the pointer
  links.forEach((a, i) => {
    const set = (k) => () => { if (P.studs) P.studs[i].want = k; dirty = 2; };
    hear(a, 'pointerenter', (e) => { if (e.pointerType !== 'touch') set(1)(); });
    hear(a, 'pointerleave', set(0));
    hear(a, 'focus', () => { if (a.matches(':focus-visible')) set(1)(); });
    hear(a, 'blur', set(0));
  });
  if (sound) {
    const set = (k, v) => () => { if (P.key) P.key[k] = v; dirty = 2; };
    hear(sound, 'pointerenter', (e) => { if (e.pointerType !== 'touch') set('want', 1)(); });
    hear(sound, 'pointerleave', () => { set('want', 0)(); set('press', 0)(); });
    hear(sound, 'pointerdown', set('press', 1));
    for (const n of ['pointerup', 'pointercancel']) hear(sound, n, set('press', 0));
  }
  for (const [n, k] of [['pointerenter', 1], ['pointerleave', 0], ['focus', 1], ['blur', 0]]) hear(brand, n, (e) => { if (e.pointerType !== 'touch') { him.want = k; dirty = 2; } });
  hear(window, 'pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const by = clamp01(1 - (e.clientY - 60) / 260);
    lamp.to = by > 0 ? e.clientX / Math.max(1, size.w) : 0.32;
    lamp.want = 0.6 + 0.6 * by;
  }, { passive: true });

  // ---------- where everything is ----------
  const X = (x) => x - size.w / 2, Y = (y) => size.h / 2 - y;
  // the lines a module's sides are on, from its corners (px of its own, y up, counterclockwise)
  function sides(p, pts) {
    const E = p.glass.userData.U.uE.value;
    for (let i = 0; i < 6; i++) {
      if (i >= pts.length - 1) { E[i].set(0, 0, 1e4); continue; }
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d, ny = (x1 - x0) / d;
      E[i].set(nx, ny, -(nx * x0 + ny * y0));
    }
  }
  function measure() {
    if (!ready || !space.size.w) return;
    size.w = bar.clientWidth;
    size.h = bar.offsetHeight + 16;
    if (!size.w) return;
    small = matchMedia('(max-width: 640px)').matches;
    cam.fov = (Math.atan(size.h / 2 / FAR) * 360) / Math.PI;
    cam.aspect = size.w / size.h;
    cam.position.set(0, 0, FAR);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    for (const p of pods) {
      const x = p.el.offsetLeft, y = p.el.offsetTop, w = p.el.offsetWidth, h = p.el.offsetHeight;
      p.box = { x, y, w, h };
      p.m.geometry = node(p.name + (small ? 's' : ''));
      p.m.position.set(X(x + w / 2), Y(y + h / 2), 0);
      drawn(p.m, w, h, h);
      p.glass.position.copy(p.m.position).setZ(0.4);
      const U = p.glass.userData.U, a = w / 2, b = h / 2;
      // (up past the top of the screen)
      U.uHalf.value.set(a + 40, b + 30);
      U.uIn.value = 0.030 * h;
      if (p.name === 'podc') {
        const [i, j, k] = (small ? [7, 7, 16] : [20, 11, 38]).map((v) => (v * h) / (small ? 60 : 68)), t = (i / (h - j)) * 60;
        sides(p, [[-a - t, b + 60], [-a + i, -b + j], [-a + k, -b], [a - k, -b], [a - i, -b + j], [a + t, b + 60]]);
      } else {
        const k = ((small ? 12 : 24) * h) / (small ? 52 : 56), t = (k / h) * 60, s = p.name === 'podl' ? 1 : -1;
        const pts = [[-a - 60, -b], [a - k, -b], [a + t, b + 60]];
        sides(p, s > 0 ? pts : pts.map(([x, y]) => [-x, y]).reverse());
      }
    }
    const R = pods[1].box, seen = links.findIndex((a) => a.offsetWidth), n0 = links[seen], d0 = dots[seen];
    way.y = R.y + n0.offsetTop + d0.offsetTop + d0.offsetHeight / 2;
    const L = way.to - way.from + (small ? 12 : 26), u = small ? 24 : 30;
    P.beam.position.set(X(R.x + (way.from + way.to) / 2), Y(way.y), 0.4);
    drawn(P.beam, L, 0.2 * u, u);
    P.line.position.copy(P.beam.position).setZ(0.6);
    P.line.userData.U.uHalf.value.set(L / 2 - 1, 0.060 * u);
    way.x0 = (way.from + way.to) / 2 - L / 2;
    way.L = L;
    P.line.userData.U.uJ.value.set((way.a - way.x0) / L, (way.b - way.x0) / L);
    P.studs.forEach((S, i) => {
      const on = links[i].offsetWidth > 0;
      S.sock.visible = S.gem.visible = on;
      S.x = X(R.x + way.xs[i]);
      S.y = Y(way.y);
    });
    way.top = R.y + (small ? 11.5 : 14.5);
    way.names = links.map((a, i) => { const n = names[i]; return { x: R.x + a.offsetLeft + n.offsetLeft + n.offsetWidth / 2, w: n.offsetWidth, y: R.y + a.offsetTop + n.offsetTop + n.offsetHeight / 2, h: n.offsetHeight - 1, on: a.offsetWidth > 0 }; });
    // (no room for them beside the names, on the narrowest)
    grip.room = !!names[seen] && getComputedStyle(names[seen], '::before').display !== 'none';
    grip.x = NaN;
    const inPod = (n, k = 'offsetLeft') => { let x = 0; while (n && n !== pods[2].el) { x += n[k]; n = n.offsetParent; } return x; };
    P.vel.visible = P.cells.visible = !!gauge && gauge.offsetWidth > 0;
    if (P.vel.visible) {
      const w = gauge.offsetWidth + 4, u1 = 34, box = pods[2].box;
      P.vel.position.set(X(box.x + inPod(gauge) + gauge.offsetWidth / 2), Y(box.y + inPod(gauge, 'offsetTop') + gauge.offsetHeight / 2), 0.4);
      drawn(P.vel, w, 0.2 * u1, u1);
      P.cells.position.copy(P.vel.position).setZ(0.6);
      P.cells.userData.U.uHalf.value.set(w / 2 - 1, 0.060 * u1);
    }
    { const q = logo.getBoundingClientRect(), o = pods[0].el.getBoundingClientRect(); him.x = X(pods[0].box.x + q.left - o.left + q.width / 2); him.y = Y(pods[0].box.y + q.top - o.top + q.height / 2); him.h = q.height; }
    if (sound) {
      // (round what shows in it: on a phone, the bars alone)
      const in1 = [...sound.children].filter((n) => n.offsetWidth), l = Math.min(...in1.map((n) => inPod(n))), r = Math.max(...in1.map((n) => inPod(n) + n.offsetWidth));
      const px = small ? 7 : 11, h = small ? 26 : 30, box = pods[2].box;
      P.key.w = r - l + px * 2;
      P.key.h = h;
      P.key.x = X(box.x + (l + r) / 2);
      P.key.y = Y(box.y + sound.offsetTop + sound.offsetHeight / 2);
      P.key.on = in1.length > 0;
      const o = sound.getBoundingClientRect();
      P.key.bars = bars.map((n) => { const q = n.parentElement.getBoundingClientRect(); return { x: X(box.x + inPod(sound) + q.left - o.left + n.offsetLeft - n.parentElement.offsetLeft + n.offsetWidth / 2), foot: Y(box.y + sound.offsetTop + q.bottom - o.top), w: n.offsetWidth, h: q.height }; });
    }
    dirty = 3;
  }

  // ---------- a moment of it ----------
  function step(dt) {
    if (!ready || !size.w) return;
    let move = 0;
    const go = (o, k, to, sp) => { const d = to - o[k]; if (Math.abs(d) < 1e-3) { o[k] = to; return; } o[k] += d * damp(sp, dt); move = 1; };
    P.studs.forEach((S, i) => {
      const a = links[i], here = a.getAttribute('aria-current') === 'true';
      go(S, 'lit', here ? 1 : a.classList.contains('is-past') ? 0.62 : 0, 6);
      go(S, 'hot', here ? 1 : S.want, 9);
      go(S, 'turn', S.want ? 1 : 0, 7);
    });
    // (aimed at another, they go to it, and come back)
    const aimed = P.studs.findIndex((S) => S.want), at = aimed >= 0 ? aimed : links.findIndex((a) => a.getAttribute('aria-current') === 'true'), N = grip.room && way.names && way.names[at];
    if (N && N.on) {
      if (!(grip.x === grip.x)) { grip.x = N.x; grip.w = N.w; }
      grip.y = N.y;
      grip.h = N.h;
      if (Math.abs(N.x - grip.x) > 0.2 || Math.abs(N.w - grip.w) > 0.2) { grip.x += (N.x - grip.x) * damp(13, dt); grip.w += (N.w - grip.w) * damp(13, dt); move = 1; } else { grip.x = N.x; grip.w = N.w; }
    }
    go(grip, 'on', N && N.on ? 1 : 0, 10);
    const on = doc.dataset.sound === 'on';
    if (P.key) {
      go(P.key, 'hot', Math.max(on ? 0.9 : 0, P.key.want * 0.8), 9);
      go(P.key, 'down', P.key.press ? 1 : on ? 0.4 : 0, P.key.press ? 30 : 13);
    }
    go(him, 'turn', him.want, 6);
    // (the bars are drawn again as often as they need, no more)
    const how = doc.dataset.sound;
    if (how !== beat.how || ((how === 'on' || how === 'loading') && (beatT += dt) > 0.04)) { beat.how = how; beatT = 0; dirty = Math.max(dirty, 1); }
    if (!(ship.x === ship.x)) ship.x = now.x;
    if (Math.abs(ship.x - now.x) > 0.02) move = 1;
    ship.x = now.x;
    go(ship, 'level', now.level, 18);
    go(ship, 'lean', now.lean, 12);
    // (it looks the way it goes, and out at you when it is there)
    go(ship, 'yaw', now.level > 0.015 ? now.face * 1.05 : 0.30, 7);
    if (Math.abs(lamp.to - lamp.x) > 0.004 || Math.abs(lamp.want - lamp.k) > 0.01) { go(lamp, 'x', lamp.to, 5); go(lamp, 'k', lamp.want, 5); }
    if (move) dirty = 2;
  }

  const beat = { how: '' };
  const loud = (i, t) => (beat.how === 'on' ? 0.65 - 0.35 * Math.cos((Math.PI * (t + i * 0.31)) / (1.1 + i * 0.17)) : beat.how === 'loading' ? 0.52 - 0.28 * Math.cos((Math.PI * 2 * (t - i * 0.12)) / 0.9) : beat.how === 'armed' ? 0.5 : 0.25);
  function pose() {
    const lit = P.line.userData.U;
    lit.uB.value = clamp01((ship.x - way.x0) / way.L);
    const R = pods[1].box, t = clock.value;
    P.studs.forEach((S) => {
      const u = (small ? 13 : 15) * (1 + 0.22 * (S.hot > S.lit ? 0.4 * S.hot : S.lit > 0.62 ? (S.lit - 0.62) / 0.38 : 0));
      S.sock.position.set(S.x, S.y, 0);
      whole(S.sock, u);
      S.gem.position.set(S.x, S.y, 0.3);
      S.gem.rotation.set(0, 0, (S.turn * Math.PI) / 2);
      whole(S.gem, u * 1.04);
      const G = S.gem.userData.U;
      G.uLit.value = 0.035 + 0.62 * S.lit + 0.30 * S.hot;
      G.uHot.value = 0.5 * S.hot * S.lit;
      S.sock.userData.U.uHot.value = S.hot;
    });
    P.hold.forEach((m, i) => {
      const f = i ? -1 : 1, off = small ? 3 : 2;
      m.visible = grip.on > 0.02 && grip.x === grip.x;
      if (!m.visible) return;
      m.position.set(X(grip.x) - f * (grip.w / 2 - off + (small ? 6 : 0) + 10 * (1 - grip.on)), Y(grip.y), 4);
      m.rotation.set(0, 0, i ? Math.PI : 0);
      whole(m, grip.h);
      m.userData.U.uGhost.value = 1 - grip.on;
      m.userData.U.uLit.value = 0.9;
      m.userData.U.uHot.value = 0.3;
    });
    // (a sector with no stop of its own here: just before the first there is)
    const first = way.xs[links.findIndex((a) => a.offsetWidth)] || 0, hx = X(R.x + Math.max(ship.x, first - 11)), hy = Y(way.top);
    P.helm.position.set(hx, hy, 13);
    P.helm.rotation.set(0.10, ship.yaw, (-ship.lean * Math.PI) / 180);
    whole(P.helm, small ? 16.5 : 19);
    P.helm.userData.U.uLit.value = 1;
    P.helm.userData.U.uHot.value = 0.4;
    const f = ship.yaw < 0 ? -1 : 1, len = (small ? 20 : 32) * (0.10 + 0.90 * ship.level);
    P.jet.visible = ship.level > 0.02;
    P.jet.position.set(hx - f * (len / 2 + (small ? 8 : 10)), hy, 8);
    P.jet.rotation.set(0, 0, f < 0 ? Math.PI : 0);
    P.jet.userData.U.uHalf.value.set(len / 2, small ? 3.4 : 4.4);
    P.jet.userData.U.uK.value = clamp01(ship.level * 3);
    P.cells.userData.U.uB.value = 0.07 + 0.93 * ship.level;
    const k = P.key, show = !!sound && !sound.hidden && k.on;
    P.base.visible = P.cap.visible = P.face.visible = show;
    if (show) {
      for (const m of [P.base, P.cap]) { m.position.set(k.x, k.y, 5); drawn(m, k.w, k.h, k.h); m.userData.U.uHot.value = 0.8 * k.hot; m.userData.U.uLit.value = 0.25 + 0.75 * k.hot; }
      P.cap.position.z -= 0.115 * k.down * k.h;
      const F = P.face.userData.U;
      P.face.position.set(k.x, k.y, 5 + (0.128 - 0.115 * k.down) * k.h);
      F.uHalf.value.set(k.w / 2 - 0.056 * k.h, k.h / 2 - 0.056 * k.h);
      F.uUnit.value = k.h;
      F.uHot.value = k.hot;
    }
    P.bars.forEach((m, i) => {
      const q = show && k.bars && k.bars[i];
      m.visible = !!q && q.w > 0;
      if (!m.visible) return;
      const h = Math.max(q.w * 1.05, q.h * loud(i, t)), lit = beat.how === 'on' || beat.how === 'loading' ? 1 : beat.how === 'armed' ? 0.8 : 0.30;
      m.position.set(q.x, q.foot + h / 2, P.face.position.z + 0.6);
      drawn(m, q.w, h, q.w);
      m.userData.U.uLit.value = Math.max(lit, 0.8 * k.hot);
      m.userData.U.uHot.value = 0.4 * k.hot;
    });
    // (it looks where the pointer is; aimed at, it swings round to it)
    // (clear of the glass behind it, however it is turned)
    P.mark.position.set(him.x, him.y, 13);
    P.mark.rotation.set(-0.10 - 0.08 * him.turn, 0.20 - 0.44 * him.turn + 0.10 * clamp01(lamp.x), 0);
    whole(P.mark, him.h * (1 + 0.08 * him.turn));
    P.mark.userData.U.uLit.value = 0.75 + 0.25 * him.turn;
    P.mark.userData.U.uHot.value = 0.2 + 0.5 * him.turn;
    // one lamp over all of it, one that goes with the pointer
    for (const U of mats) {
      U.uLampP.value[0].set((lamp.x - 0.5) * size.w, 26, 150, Math.max(420, size.w * 0.42));
      U.uLampC.value[0].set(1.5, 1.32, 1.12).multiplyScalar(1.5 * lamp.k);
      U.uLampP.value[1].set(-size.w * 0.1, size.h * 2.2, 420, size.w * 1.1);
      U.uLampC.value[1].set(0.62, 0.78, 1.0).multiplyScalar(0.9);
    }
    for (const p of pods) { p.m.userData.U.uLit.value = 0.62; p.m.userData.U.uHot.value = 0; }
    return t;
  }

  // Before the space is drawn: if anything on it has changed, it is drawn on the canvas,
  // and taken to its own.
  function paint() {
    if (!ready || !size.w || !dirty) return;
    dirty--;
    pose();
    const h = Math.min(space.size.h, Math.round(size.h * (space.size.w / size.w)));
    if (cv.width !== space.size.w || cv.height !== h) { cv.width = space.size.w; cv.height = h; cv.style.height = `${size.h}px`; }
    space.strip(scene, cam, h);
    g2.clearRect(0, 0, cv.width, h);
    g2.drawImage(renderer.domElement, 0, 0, cv.width, h, 0, 0, cv.width, h);
    if (!up) { up = true; requestAnimationFrame(() => doc.classList.add('has-panel')); }
  }

  return {
    made, step, paint,
    // where the sectors are along it: { xs, from, to, a, b: from where to where it is a jump }
    measure(w) { way = { ...way, ...w }; measure(); },
    // the guide on its way: { x, level: how fast, 0..1, face, lean }
    at(s) { Object.assign(now, s); },
    drop() { doc.classList.remove('has-panel'); cv.remove(); },
  };
}

// What starts a video that waits for the guide's shot: a round key over it, drawn the way
// the panel is, on a small canvas of its own inside the page's button.
export function createPlay({ space, button }) {
  if (!button) return { step() {}, paint() {}, drop() {} };
  const { kit, clock, renderer } = space, SIDE = 132; // px
  const hear = (what, f) => button.addEventListener(what, f, { signal: space.signal });
  const cv = document.createElement('canvas'), g2 = cv.getContext('2d');
  cv.setAttribute('aria-hidden', 'true');
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(10, 1, 100, 3000), top = new THREE.Group();
  cam.fov = (Math.atan(SIDE / 2 / 420) * 360) / Math.PI; // (looked at from nearer: it is round)
  cam.position.set(0, 0, 420);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  scene.add(top);
  const K = { hot: 0, want: 0, down: 0, press: 0, since: 0 };
  let base = null, cap = null, shown = false;
  kit.load('bits').then((B) => {
    const piece = (name) => {
      const m = new THREE.Mesh(B.nodes.find((x) => x.name === name).geo, kit.hull(B.k, { uHalf: { value: new THREE.Vector2(36, 36) }, uBase: { value: new THREE.Vector2(0.5, 0.5) }, uUnit: { value: 72 } }, { SLATE: 1 }));
      m.scale.setScalar(B.k);
      m.frustumCulled = false;
      m.userData.U = m.material.uniforms;
      top.add(m);
      return m;
    };
    base = piece('playb');
    cap = piece('playc');
  }).catch((e) => console.warn('[space] play', e));
  hear('pointerenter', (e) => { if (e.pointerType !== 'touch') K.want = 1; });
  hear('pointerleave', () => { K.want = K.press = 0; });
  hear('pointerdown', () => { K.press = 1; });
  for (const n of ['pointerup', 'pointercancel']) hear(n, () => { K.press = 0; });
  const up = () => cap && !button.hidden && button.offsetWidth > 0;

  function step(dt) {
    if (!up()) { K.since = 0; return; }
    const lit = button.classList.contains('is-lit') ? 1 : 0;
    K.since += dt;
    K.hot += (Math.max(K.want, lit) - K.hot) * damp(lit ? 30 : 9, dt);
    K.down += (Math.max(K.press, lit) - K.down) * damp(30, dt);
    const t = clock.value, beat = 0.5 + 0.5 * Math.sin(K.since * 4.2 - 1.2);
    // (it comes round to us as it turns up, and is never quite still)
    const turn = Math.exp(-K.since * 3.2);
    top.rotation.set(-0.20 + 0.07 * Math.sin(t * 0.9) - 0.5 * turn, 0.24 * Math.sin(t * 0.7) - 1.1 * turn, 0);
    cap.position.z = -0.085 * 72 * K.down;
    for (const m of [base, cap]) {
      const U = m.userData.U;
      U.uLit.value = 0.40 + 0.30 * beat + 0.45 * K.hot;
      U.uHot.value = 0.25 + 1.2 * K.hot;
      U.uLampP.value[0].set(-70, 80, 120, 260);
      U.uLampC.value[0].set(1.5, 1.32, 1.12).multiplyScalar(1.7);
      U.uLampP.value[1].set(90, -30, 160, 300);
      U.uLampC.value[1].set(0.55, 0.78, 1.0).multiplyScalar(0.8);
    }
  }
  function paint() {
    if (!up()) return;
    const n = Math.min(space.size.h, space.size.w, Math.round(SIDE * Math.min(2, window.devicePixelRatio || 1)));
    if (cv.width !== n) cv.width = cv.height = n;
    space.strip(scene, cam, n, n);
    g2.clearRect(0, 0, n, n);
    g2.drawImage(renderer.domElement, 0, 0, n, n, 0, 0, n, n);
    if (!shown) { shown = true; button.append(cv); button.classList.add('is-thing'); }
  }
  return { step, paint, drop() { button.classList.remove('is-thing'); cv.remove(); } };
}

// The lamp that says a video is running: over the video, where the space cannot reach, so
// it is drawn once, dark and lit, and the page lets the one through the other (style.css).
export function createRec({ space, spots }) {
  const { kit, renderer } = space, SIDE = 16, made = [];
  let ready = null, done = false;
  kit.load('bits').then((B) => { ready = B; }).catch((e) => console.warn('[space] rec', e));
  function paint() {
    if (done || !ready) return;
    done = true;
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(10, 1, 10, 3000), n = Math.round(SIDE * Math.min(3, window.devicePixelRatio || 1));
    cam.fov = (Math.atan(SIDE / 2 / 90) * 360) / Math.PI;
    cam.position.set(0, 0, 90);
    cam.updateProjectionMatrix();
    const m = new THREE.Mesh(ready.nodes.find((x) => x.name === 'bulb').geo, kit.hull(ready.k, { uHalf: { value: new THREE.Vector2(6.5, 6.5) }, uBase: { value: new THREE.Vector2(0.5, 0.5) }, uUnit: { value: 13 } }, { SLATE: 1 }));
    m.scale.setScalar(ready.k);
    m.frustumCulled = false;
    m.rotation.set(-0.35, 0.45, 0);
    scene.add(m);
    const U = m.material.uniforms;
    U.uLampP.value[0].set(-14, 18, 30, 60);
    U.uLampC.value[0].set(1.5, 1.32, 1.12).multiplyScalar(1.8);
    for (const lit of [0.05, 1]) {
      U.uLit.value = lit;
      U.uHot.value = 0.4 * lit;
      space.strip(scene, cam, n, n);
      for (const el of spots) {
        const cv = document.createElement('canvas');
        cv.width = cv.height = n;
        cv.getContext('2d').drawImage(renderer.domElement, 0, 0, n, n, 0, 0, n, n);
        el.append(cv);
        made.push(cv);
      }
    }
    for (const el of spots) el.classList.add('is-thing');
    m.material.dispose();
  }
  return { paint, drop() { for (const el of spots) el.classList.remove('is-thing'); for (const c of made) c.remove(); } };
}
