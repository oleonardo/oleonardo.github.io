// The ship's panel, along the top of the page: a line for the route, a cut stone for each
// sector and the guide's helmet going along it, his mark and the bars of the sound, things
// all of them (built with the rest: tools/objetos, bits), with nothing round them: the sky
// is what is behind. The words and the links on it stay the page's own, in front.
//
// It has to be over the page, and the space is behind it: so it is drawn first, on the top
// of the space's canvas, taken from there to a small canvas of its own in the bar, and the
// space drawn over it. Only when something on it changes. One unit here is one px.
import * as THREE from 'three';
import { DECK_TONE } from './flight-kit.js';
import { GLASS_VS } from './flight-objects.js';
import { coreGeometry } from './flight-nova.js';

const V3 = THREE.Vector3;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const FAR = 1250; // how far off it is looked at from

// The route: a hairline, lit as far as it has been flown; dots, where it is a jump.
const WAY_FS = `
uniform vec2 uHalf, uJ;
uniform float uTime, uB;
varying vec2 vQ;
varying vec3 vW, vL;
void main() {
  float x = vQ.x / uHalf.x * 0.5 + 0.5, L = uHalf.x * 2.0, y = abs(vQ.y), py = fwidth(vQ.y), px = fwidth(x) + 1e-5;
  float dot1 = x > uJ.x && x < uJ.y ? smoothstep(0.42, 0.52, abs(fract(x * L / 7.0) - 0.5) * 2.0) : 1.0;
  float gone = smoothstep(uB + px, uB - px, x), head = exp(-abs(uB - x) * L / 26.0);
  float to = (1.0 - smoothstep(0.5, 0.5 + py, y)) * dot1 * 0.42 * (1.0 - gone);
  float lit = (1.0 - smoothstep(0.8, 0.8 + py, y)) * dot1 * gone;
  float glow = exp(-y * 0.75) * (0.10 + 0.42 * head) * gone * (0.9 + 0.1 * sin(x * L / 13.0 - uTime * 2.6));
  vec3 c = vec3(0.66, 0.73, 0.83) * to + mix(vec3(1.0, 0.70, 0.36), vec3(1.0, 0.88, 0.70), head) * lit + vec3(1.0, 0.52, 0.18) * glow;
  gl_FragColor = vec4(c, clamp(to + lit + glow * 0.4, 0.0, 1.0));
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
  const nav = bar.querySelector('.hud-route'), links = [...nav.querySelectorAll('.nav-link')], dots = links.map((a) => a.querySelector('.nav-node'));
  const sound = bar.querySelector('.sound-toggle');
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
  const sized = (m, w, h, u) => { const U = m.userData.U; U.uUnit.value = u; U.uHalf.value.set(w / 2, h / 2); };
  const LAID = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  function sheet(fs, uniforms, order) {
    const m = new THREE.Mesh(pane, new THREE.ShaderMaterial({ vertexShader: GLASS_VS, fragmentShader: `precision highp float;\n${DECK_TONE}\n${fs}`, uniforms: { uHalf: { value: new THREE.Vector2(1, 1) }, uUnit: { value: 1 }, uTime: clock, uEnv: kit.env, uDeck: kit.deck, ...uniforms }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -16, ...LAID }));
    m.frustumCulled = false;
    m.renderOrder = order;
    m.userData.U = m.material.uniforms;
    scene.add(m);
    return m;
  }

  const pods = ['.hud-left', '.hud-route', '.hud-right'].map((sel) => ({ el: bar.querySelector(sel), box: null }));
  const P = {}; // the rest of its pieces
  let node = null;
  const made = kit.load('bits').then((B) => {
    node = (n) => B.nodes.find((x) => x.name === n).geo;
    P.line = sheet(WAY_FS, { uB: { value: 0 }, uJ: { value: new THREE.Vector2(2, 2) } }, 2);
    P.studs = links.map(() => ({ gem: piece(node('gem'), [0.5, 0.5], B.k), lit: 0, hot: 0, want: 0, turn: 0, next: 0 }));
    P.helm = piece(node('helm'), [0.5, 0.5], B.k);
    // his mark, and how loud it is
    P.mark = piece(node('mark'), [1.05, 0.5], B.k);
    P.bars = bars.map(() => piece(node('sbar'), [0.5, 2], B.k));
    P.jet = sheet(JET_FS, { uK: { value: 0 } }, 3);
    P.key = { hot: 0, want: 0 };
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
    hear(sound, 'pointerleave', set('want', 0));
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
    for (const p of pods) p.box = { x: p.el.offsetLeft, y: p.el.offsetTop, w: p.el.offsetWidth, h: p.el.offsetHeight };
    const R = pods[1].box, seen = links.findIndex((a) => a.offsetWidth), n0 = links[seen], d0 = dots[seen];
    way.first = way.xs[seen] || 0;
    way.y = R.y + n0.offsetTop + d0.offsetTop + d0.offsetHeight / 2;
    const L = way.to - way.from;
    P.line.position.set(X(R.x + (way.from + way.to) / 2), Y(way.y), 0);
    P.line.userData.U.uHalf.value.set(L / 2, 7);
    way.x0 = way.from;
    way.L = L;
    P.line.userData.U.uJ.value.set((way.a - way.x0) / L, (way.b - way.x0) / L);
    P.studs.forEach((S, i) => {
      const on = links[i].offsetWidth > 0;
      S.gem.visible = on;
      S.x = X(R.x + way.xs[i]);
      S.y = Y(way.y);
    });
    way.top = way.y - (small ? 13.5 : 15.5);
    const inPod = (n, k = 'offsetLeft') => { let x = 0; while (n && n !== pods[2].el) { x += n[k]; n = n.offsetParent; } return x; };
    { const q = logo.getBoundingClientRect(), o = pods[0].el.getBoundingClientRect(); him.x = X(pods[0].box.x + q.left - o.left + q.width / 2); him.y = Y(pods[0].box.y + q.top - o.top + q.height / 2); him.h = q.height; }
    if (sound) {
      const box = pods[2].box;
      P.key.on = sound.offsetWidth > 0;
      const o = sound.getBoundingClientRect();
      P.key.bars = bars.map((n) => { const q = n.parentElement.getBoundingClientRect(); return { x: X(box.x + inPod(sound) + q.left - o.left + n.offsetLeft - n.parentElement.offsetLeft + n.offsetWidth / 2), foot: Y(box.y + sound.offsetTop + q.bottom - o.top), w: n.offsetWidth, h: q.height }; });
    }
    dirty = 3;
  }

  // ---------- a moment of it ----------
  let lampT = 0, callT = 0;
  function step(dt) {
    if (!ready || !size.w) return;
    let move = 0, lampMove = 0, calls = false;
    const go = (o, k, to, sp) => { const d = to - o[k]; if (Math.abs(d) < 1e-3) { o[k] = to; return; } o[k] += d * damp(sp, dt); move = 1; };
    P.studs.forEach((S, i) => {
      const a = links[i], here = a.getAttribute('aria-current') === 'true';
      go(S, 'lit', here ? 1 : a.classList.contains('is-past') ? 0.62 : 0, 6);
      go(S, 'hot', here ? 1 : S.want, 9);
      go(S, 'turn', S.want ? 1 : 0, 7);
      // (the story goes on in that one: it breathes)
      go(S, 'next', !here && a.hasAttribute('data-next') ? 1 : 0, 4);
      calls = calls || S.next > 0.01;
    });
    if (calls && (callT += dt) > 0.05) { callT = 0; dirty = Math.max(dirty, 1); }
    const on = doc.dataset.sound === 'on';
    if (P.key) {
      go(P.key, 'hot', Math.max(on ? 0.9 : 0, P.key.want * 0.8), 9);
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
    if (Math.abs(lamp.to - lamp.x) > 0.004 || Math.abs(lamp.want - lamp.k) > 0.01) {
      lamp.x += (lamp.to - lamp.x) * damp(5, dt);
      lamp.k += (lamp.want - lamp.k) * damp(5, dt);
      lampMove = 1;
    }
    if (move) { dirty = 2; lampT = 0; }
    else if (lampMove && (lampT += dt) > 0.022) { dirty = Math.max(dirty, 1); lampT = 0; }
  }

  const beat = { how: '' };
  const loud = (i, t) => (beat.how === 'on' ? 0.65 - 0.35 * Math.cos((Math.PI * (t + i * 0.31)) / (1.1 + i * 0.17)) : beat.how === 'loading' ? 0.52 - 0.28 * Math.cos((Math.PI * 2 * (t - i * 0.12)) / 0.9) : beat.how === 'armed' ? 0.5 : 0.25);
  function pose() {
    const lit = P.line.userData.U;
    lit.uB.value = clamp01((ship.x - way.x0) / way.L);
    const R = pods[1].box, t = clock.value;
    P.studs.forEach((S) => {
      const call = S.next * (0.5 + 0.5 * Math.sin(t * 2.6)), u = (small ? 11 : 12) * (1 + 0.20 * call + 0.34 * (S.hot > S.lit ? 0.5 * S.hot : S.lit > 0.62 ? (S.lit - 0.62) / 0.38 : 0));
      S.gem.position.set(S.x, S.y, 0.3);
      S.gem.rotation.set(0, 0, (S.turn * Math.PI) / 2);
      whole(S.gem, u);
      const G = S.gem.userData.U;
      G.uLit.value = 0.035 + 0.62 * S.lit + 0.30 * S.hot + 0.70 * call;
      G.uHot.value = 0.5 * S.hot * S.lit + 0.35 * call;
    });
    // (a sector with no stop of its own here: just before the first there is)
    const first = way.first || 0, hx = X(R.x + Math.max(ship.x, first - 11)), hy = Y(way.top);
    P.helm.position.set(hx, hy, 13);
    P.helm.rotation.set(0.10, ship.yaw, (-ship.lean * Math.PI) / 180);
    whole(P.helm, small ? 15.5 : 18);
    P.helm.userData.U.uLit.value = 1;
    P.helm.userData.U.uHot.value = 0.4;
    const f = ship.yaw < 0 ? -1 : 1, len = (small ? 20 : 32) * (0.10 + 0.90 * ship.level);
    P.jet.visible = ship.level > 0.02;
    P.jet.position.set(hx - f * (len / 2 + (small ? 8 : 10)), hy, 8);
    P.jet.rotation.set(0, 0, f < 0 ? Math.PI : 0);
    P.jet.userData.U.uHalf.value.set(len / 2, small ? 3.4 : 4.4);
    P.jet.userData.U.uK.value = clamp01(ship.level * 3);
    const k = P.key, show = !!sound && !sound.hidden && k.on;
    P.bars.forEach((m, i) => {
      const q = show && k.bars && k.bars[i];
      m.visible = !!q && q.w > 0;
      if (!m.visible) return;
      const h = Math.max(q.w * 1.05, q.h * loud(i, t)), lit = beat.how === 'on' || beat.how === 'loading' ? 1 : beat.how === 'armed' ? 0.8 : 0.30;
      m.position.set(q.x, q.foot + q.h / 2, 5); // (out from the middle, in line with the word beside them)
      sized(m, q.w, h, q.w);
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

// The stick under a thumb: a ring where it came down, and a lamp that goes with it. The lamp
// is drawn once, as those over the videos are, and the page moves it from there.
export function createThumb({ space, root }) {
  const { kit, renderer } = space, SIDE = 58;
  const el = document.createElement('div'), cv = document.createElement('canvas');
  el.className = 'thumb';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<i class="thumb-ring"></i><i class="thumb-knob"></i>';
  const [ring, knob] = el.children;
  root.append(el);
  let bits = null, done = false, on = false;
  kit.load('bits').then((B) => { bits = B; }).catch((e) => console.warn('[space] thumb', e));
  return {
    paint() {
      if (done || !bits) return;
      done = true;
      const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(10, 1, 10, 3000), n = Math.round(SIDE * Math.min(3, window.devicePixelRatio || 1));
      cam.fov = (Math.atan(SIDE / 2 / 220) * 360) / Math.PI;
      cam.position.set(0, 0, 220);
      cam.updateProjectionMatrix();
      const m = new THREE.Mesh(bits.nodes.find((x) => x.name === 'bulb').geo, kit.hull(bits.k, { uHalf: { value: new THREE.Vector2(24, 24) }, uBase: { value: new THREE.Vector2(0.5, 0.5) }, uUnit: { value: 48 } }, { SLATE: 1 }));
      m.scale.setScalar(bits.k);
      m.frustumCulled = false;
      m.rotation.set(-0.3, 0.3, 0);
      scene.add(m);
      const U = m.material.uniforms;
      U.uLampP.value[0].set(-50, 60, 100, 220);
      U.uLampC.value[0].set(1.5, 1.32, 1.12).multiplyScalar(1.8);
      U.uLit.value = 0.8;
      U.uHot.value = 0.3;
      space.strip(scene, cam, n, n);
      cv.width = cv.height = n;
      cv.getContext('2d').drawImage(renderer.domElement, 0, 0, n, n, 0, 0, n, n);
      knob.append(cv);
      m.material.dispose();
    },
    // H: the finger, and where the ring is { x0, y0 }; r: how large that is (px); x, y: the
    // stick, -1..1
    at(H, r, x, y) {
      if (!!H !== on) { on = !!H; el.classList.toggle('is-on', on); }
      if (!H) return;
      ring.style.width = ring.style.height = `${2 * r}px`;
      ring.style.transform = `translate3d(${H.x0.toFixed(1)}px, ${H.y0.toFixed(1)}px, 0) translate(-50%, -50%) perspective(420px) rotateX(${(y * 26).toFixed(1)}deg) rotateY(${(x * 26).toFixed(1)}deg)`;
      knob.style.transform = `translate3d(${(H.x0 + H.dx).toFixed(1)}px, ${(H.y0 + H.dy).toFixed(1)}px, 0)`;
    },
  };
}

// The key it fires with, where there is no other: a lens in a round housing, by the thumb
// that does not steer. Drawn as the one over the videos is, and only as it changes. (The one
// it thrusts with is another of them, a cap with that sign on it in place of the lens: thrust;
// and the one it loads its core with, that core itself, small: nova)
export function createFire({ space, button, thrust = false, nova = false }) {
  const { kit, renderer } = space, SIDE = thrust ? 76 : nova ? 84 : 92; // px
  const cv = document.createElement('canvas'), g2 = cv.getContext('2d');
  cv.setAttribute('aria-hidden', 'true');
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(10, 1, 100, 3000), top = new THREE.Group();
  cam.fov = (Math.atan(SIDE / 2 / 330) * 360) / Math.PI;
  cam.position.set(0, 0, 330);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  scene.add(top);
  const K = { down: 0, hot: 0, was: -1, turn: 0, lit: 1 };
  let base = null, lens = null, shown = false;
  Promise.all([kit.load('bits'), thrust && kit.load('relic')]).then(([bits, relic]) => {
    const piece = (name, w, B = bits) => {
      const m = new THREE.Mesh(B.nodes.find((x) => x.name === name).geo, kit.hull(B.k, { uHalf: { value: new THREE.Vector2(w / 2, w / 2) }, uBase: { value: new THREE.Vector2(0.5, 0.5) }, uUnit: { value: w } }, { SLATE: 1 }));
      m.scale.setScalar(B.k);
      m.frustumCulled = false;
      m.userData.U = m.material.uniforms;
      top.add(m);
      return m;
    };
    base = piece('playb', thrust ? 58 : nova ? 66 : 70);
    if (nova) {
      lens = new THREE.Mesh(coreGeometry(true), kit.hull(1, {}, { DECKED: 1 }));
      lens.scale.setScalar(21);
      lens.frustumCulled = false;
      lens.userData.U = lens.material.uniforms;
      top.add(lens);
    } else lens = thrust ? piece('dashc', 40, relic) : piece('bulb', 34);
  }).catch((e) => console.warn('[space] fire', e));
  return {
    // down: 0..1, a finger on it; hot: 0..1, it is firing (turn: how fast it goes round, rad/s;
    // lit: how much light there is in it, 0..1)
    step(dt, down, hot, turn = 0, lit = 1) {
      K.lit += (lit - K.lit) * damp(lit > K.lit + 0.3 ? 5 : 12, dt);
      K.turn = (K.turn + turn * dt) % 6.2831853;
      K.down += (down - K.down) * damp(28, dt);
      K.hot += (hot - K.hot) * damp(hot ? 26 : 5, dt);
    },
    paint() {
      const now = Math.round(K.down * 60) + 100 * Math.round(K.hot * 60) + 1e4 * Math.round(K.turn * 40) + 1e7 * Math.round(K.lit * 60);
      if (!lens || (now === K.was && shown)) return;
      K.was = now;
      top.rotation.set(-0.30 + 0.10 * K.down, 0.30 - 0.10 * K.down, 0);
      lens.position.z = (thrust ? 5 : nova ? 9 : 7) - (thrust ? 4 : 6) * K.down;
      if (nova) lens.rotation.z = K.turn;
      [base, lens].forEach((m, i) => {
        const U = m.userData.U;
        U.uLit.value = (i ? 0.62 + 0.38 * K.hot : 0.30 + 0.5 * K.hot) * K.lit;
        U.uHot.value = i ? 0.25 + 1.1 * K.hot : 0.15 + 0.5 * K.hot;
        U.uLampP.value[0].set(-70, 80, 120, 260);
        U.uLampC.value[0].set(1.5, 1.32, 1.12).multiplyScalar(1.7 * (i ? 0.25 + 0.75 * K.lit : 1));
        U.uLampP.value[1].set(90, -30, 160, 300);
        U.uLampC.value[1].set(0.55, 0.78, 1.0).multiplyScalar(0.8 * (i ? 0.25 + 0.75 * K.lit : 1));
      });
      const n = Math.min(space.size.h, space.size.w, Math.round(SIDE * Math.min(2, window.devicePixelRatio || 1)));
      if (cv.width !== n) cv.width = cv.height = n;
      space.strip(scene, cam, n, n);
      g2.clearRect(0, 0, n, n);
      g2.drawImage(renderer.domElement, 0, 0, n, n, 0, 0, n, n);
      if (!shown) { shown = true; button.append(cv); button.classList.add('is-thing'); }
    },
    drop() { button.classList.remove('is-thing'); cv.remove(); },
  };
}
