// What the screen turns into while the guide is among those out of control (flight-arena.js): the
// page's own menu, its marks and its lines of help go, and there is what is left of it, who is
// after it and from where, and nothing else. What is metal is metal: a housing with its helmet in
// a socket and ten cells of light, built as all the ship's things are and drawn over the space
// (flight-scene.js, inlay); what is light, drawn right on it. The words are the page's.
import * as THREE from 'three';
import { thin, slab, place3 } from './flight-rivals.js';
import { DECK_TONE } from './flight-kit.js';
import { GLASS_VS, FACE_FS, CUTS } from './flight-objects.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = (x) => clamp(x, 0, 1);
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const damp = (k, dt) => 1 - Math.exp(-k * dt);

// a plate leaning over to its right: w by h, d deep, over by lean
function skew(w, h, d, lean, soft = 1.2) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2, l = lean / 2;
  s.moveTo(-x - l, -y); s.lineTo(x - l, -y); s.lineTo(x + l, y); s.lineTo(-x + l, y); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.1, d - 2 * soft), bevelEnabled: true, bevelThickness: soft, bevelSize: soft, bevelOffset: -soft, bevelSegments: 3 });
  return g.translate(0, 0, -d / 2 + soft);
}

// A row of cells: thick glass with light in it, as many of them lit as there is left; what has
// just gone burns white, and falls.
const CELL_VS = `
attribute float aI;
varying vec3 vN, vP;
varying float vI;
void main() { vI = aI; vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }
`;
const CELL_FS = `
uniform float uFill, uTrail, uLow, uTime, uGain, uFlip;
uniform vec3 uTint;
uniform vec2 uHalf;
varying vec3 vN, vP;
varying float vI;
void main() {
  vec3 N = normalize(vN);
  float u = clamp(vP.x / uHalf.x * 0.5 + 0.5, 0.0, 1.0), v = clamp(vP.y / uHalf.y * 0.5 + 0.5, 0.0, 1.0);
  if (uFlip > 0.5) u = 1.0 - u;
  float at = vI + u, on = 1.0 - smoothstep(uFill - 0.03, uFill + 0.03, at), was = (1.0 - smoothstep(uTrail - 0.03, uTrail + 0.03, at)) * (1.0 - on);
  float top = max(N.y, 0.0), rim = pow(1.0 - abs(N.z), 2.0), core = exp(-pow((v - 0.5) * 3.2, 2.0));
  vec3 tint = mix(uTint, vec3(1.0, 0.16, 0.12), uLow * (0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 9.0))));
  vec3 c = vec3(0.030, 0.040, 0.050) + vec3(0.16, 0.19, 0.22) * (top * 0.9 + rim * 0.35);
  c += tint * on * (0.30 + 0.75 * core + 0.55 * rim) + vec3(1.0) * on * (0.20 * core * core + 0.35 * top);
  c += tint * on * exp(-pow((at - uFill) * 5.0, 2.0)) * 0.6;
  c += vec3(1.0, 0.93, 0.86) * was * (0.45 + 0.5 * core) + mix(tint, vec3(1.0), 0.5) * on * uGain * 0.6;
  gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 1.35)), 1.0);
}
`;
// Marks of light, in px of the screen: the corners round each of those, what is left of it, how
// near it is to firing; the way to those out of sight; where a blow came from; that one landed.
const SIGN_VS = `
attribute vec4 aP; // where (px), how far out it goes (px)
attribute vec4 aK; // what it is; and three of its own
attribute vec4 aC;
uniform vec2 uSize;
varying vec2 vU;
varying vec4 vK, vC;
void main() { vU = position.xy * aP.zw; vK = aK; vC = aC; gl_Position = vec4(((aP.xy + vU * vec2(1.0, 1.0)) / uSize * 2.0 - 1.0) * vec2(1.0, -1.0), 0.0, 1.0); }
`;
const SIGN_FS = `
varying vec2 vU;
varying vec4 vK, vC;
float box(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void main() {
  float d = 1e3, a = 0.0, under = 0.0;
  int k = int(vK.x + 0.5);
  if (k == 0) { // four corners: y how far out, z how long, w how thick
    vec2 q = abs(vU) - vK.y;
    d = max(max(q.x, q.y), max(-q.x, -q.y) > 0.0 && min(q.x, q.y) < -vK.z ? 1.0 : -1.0);
    float e = max(q.x, q.y);
    d = abs(e) - vK.w;
    if (min(q.x, q.y) < -vK.z) d = max(d, -min(q.x, q.y) - vK.z);
  } else if (k == 1) { // what is left: y how wide, z how much, w how much there was
    vec2 h = vec2(vK.y, 1.6);
    float f = vU.x / vK.y * 0.5 + 0.5;
    d = box(vU, h);
    under = 0.6 * smoothstep(1.6, 0.0, d - 1.0);
    vec3 c = f < vK.z ? vC.rgb : f < vK.w ? vec3(1.0, 0.92, 0.86) : vec3(0.10, 0.05, 0.06);
    float on = smoothstep(0.7, -0.3, d);
    float al = max(on, under) * vC.a;
    gl_FragColor = vec4(c * on * vC.a, al);
    return;
  } else if (k == 2) { // an arrow: y which way, z how near to firing
    vec2 q = rot(-vK.y) * vU;
    float s = 9.0 + 3.0 * vK.z;
    d = min(seg(q, vec2(s * 0.55, 0.0), vec2(-s * 0.45, s * 0.85)), seg(q, vec2(s * 0.55, 0.0), vec2(-s * 0.45, -s * 0.85))) - 1.5 - vK.z;
    float d2 = min(seg(q, vec2(s * 1.35, 0.0), vec2(s * 0.35, s * 0.85)), seg(q, vec2(s * 1.35, 0.0), vec2(s * 0.35, -s * 0.85))) - 1.5;
    if (vK.z > 0.02) d = min(d, d2);
    under = 0.45 * smoothstep(7.0, 0.0, d);
  } else if (k == 3) { // it landed: y how far out
    vec2 q = abs(rot(0.78539816) * vU);
    d = max(min(q.x, q.y) - 1.1, abs(max(q.x, q.y) - vK.y - 4.0) - 4.0);
  } else if (k == 7) { // it is down: y how long since (0 to 1), z how large it was, w the last of them
    float t = vK.y, o = 1.0 - pow(1.0 - t, 3.0), r = length(vU), R = vK.z * (0.55 + (0.95 + 0.5 * vK.w) * o);
    vec2 q = abs(rot(0.78539816) * vU);
    float x0 = vK.z * (0.30 + 0.75 * o), len = vK.z * 0.42 * (1.0 - 0.75 * t) + 5.0, x = max(min(q.x, q.y) - 2.3 * (1.0 - t) - 0.4, abs(max(q.x, q.y) - x0 - len * 0.5) - len * 0.5);
    float ring = abs(r - R) - 2.6 * (1.0 - t) * (1.0 - t);
    a = smoothstep(0.75, -0.35, x) + smoothstep(0.75, -0.35, ring) * (0.75 - 0.6 * t) + 0.28 * exp(-pow((r - R) / (vK.z * 0.12 + 2.0), 2.0)) * (1.0 - t);
    a = min(a, 1.4) * (1.0 - smoothstep(0.55, 1.0, t));
    gl_FragColor = vec4(mix(vec3(1.0, 0.97, 0.92), vC.rgb, smoothstep(0.0, 0.30, t)) * a * vC.a, min(1.0, a) * vC.a * 0.7);
    return;
  } else if (k == 4) { // from there: y which way, z how far out, w how wide (rad)
    float r = length(vU), t = abs(mod(atan(vU.y, vU.x) - vK.y + 9.42477796, 6.28318531) - 3.14159265);
    a = smoothstep(vK.w, vK.w * 0.25, t) * smoothstep(9.0, 0.0, abs(r - vK.z)) * (0.45 + 0.55 * smoothstep(2.4, 0.6, abs(r - vK.z)));
    gl_FragColor = vec4(vC.rgb * a * vC.a, a * vC.a * 0.6);
    return;
  } else if (k == 8) { // it comes, from there: y which way, z how far out, w how near it is (0 to 1)
    float r = length(vU), t = abs(mod(atan(vU.y, vU.x) - vK.y + 9.42477796, 6.28318531) - 3.14159265), wide = 0.62 - 0.22 * vK.w;
    vec2 q = rot(-vK.y) * vU;
    float s = 7.0 + 5.0 * vK.w, x1 = vK.z - 6.0 - q.x, tip1 = max(max(-x1, x1 - s), (abs(q.y) - (s - x1) * 0.95) * 0.72);
    d = min(max(abs(r - vK.z) - 1.3 - 1.7 * vK.w, (t - wide) * r), tip1);
    under = 0.35 * smoothstep(9.0, 0.0, d);
  } else if (k == 9) { // over to a side, now: y how far out, z how long since (0 to 1)
    vec2 q = vec2(abs(vU.x) - vK.y - 16.0 * vK.z, vU.y);
    d = 1e3;
    for (int i = 0; i < 2; i++) { float x = float(i) * 13.0; d = min(d, min(seg(q, vec2(x + 9.0, 0.0), vec2(x, 13.0)), seg(q, vec2(x + 9.0, 0.0), vec2(x, -13.0))) - 2.1); }
    under = 0.4 * smoothstep(8.0, 0.0, d);
  } else if (k == 6) { // what mends him: y how large, z how much it calls
    float s = vK.y, r = length(vU);
    d = min(box(vU, vec2(s * 0.46, s * 0.15)), box(vU, vec2(s * 0.15, s * 0.46))) - 0.8;
    d = min(d, abs(r - s) - 0.9 - 0.5 * vK.z);
    under = 0.5 * smoothstep(s + 3.0, s - 3.0, r);
  } else { // it takes aim: a ring closing on it: y how far out, z how much of it
    float r = length(vU), t = atan(vU.x, -vU.y) / 6.28318531 + 0.5;
    d = abs(r - vK.y) - 1.0;
    a = t < vK.z ? 1.0 : 0.22;
    float on = smoothstep(0.8, -0.3, d) * a;
    gl_FragColor = vec4(vC.rgb * on * vC.a, on * vC.a * 0.7);
    return;
  }
  a = smoothstep(0.75, -0.35, d);
  gl_FragColor = vec4(vC.rgb * a * vC.a, max(a, under) * vC.a);
}
`;
const RED = [1.0, 0.24, 0.27], HOT = [1.0, 0.70, 0.36], WHITE = [1.0, 0.97, 0.93], TEAL = [0.24, 0.95, 0.80];

// ---------------------------------------------------------------------------
// space; host: what its words go in; on: { exit, again, back }: what its keys do
export function createDuel({ space, host, hear, on }) {
  const { kit, clock } = space, el = document.createElement('section');
  el.className = 'duel';
  el.hidden = true;
  el.setAttribute('aria-label', 'Zona sem controle');
  el.innerHTML = `
    <div class="duel-dark"></div>
    <div class="duel-life"><span>Vida</span><b>100</b></div>
    <div class="duel-wave" aria-hidden="true"><b></b><small></small></div>
    <div class="duel-boss"><span>Agente Zero</span><i></i></div>
    <div class="duel-call" aria-hidden="true"><strong></strong><p></p></div>
    <p class="duel-tip" aria-hidden="true"></p>
    <div class="duel-sides" aria-hidden="true"><kbd>Q</kbd><kbd>E</kbd></div>
    <button type="button" class="duel-exit" tabindex="-1">Sair <kbd>Esc</kbd></button>
    <div class="duel-end"><strong></strong><p></p><dl></dl><div class="duel-keys"><button type="button" class="duel-key is-first" data-duel="back">Voltar ao contato</button><button type="button" class="duel-key" data-duel="again">Jogar de novo</button></div></div>`;
  host.append(el);
  const $ = (s) => el.querySelector(s), lifeEl = $('.duel-life'), num = $('.duel-life b'), waveB = $('.duel-wave b'), waveS = $('.duel-wave small'), bossEl = $('.duel-boss'), bossI = $('.duel-boss i'), callEl = $('.duel-call'), callB = $('.duel-call strong'), callP = $('.duel-call p'), endEl = $('.duel-end'), tipEl = $('.duel-tip');
  hear($('.duel-exit'), 'click', (e) => { if (e.detail) e.currentTarget.blur(); on.exit(); });
  hear($('[data-duel="back"]'), 'click', () => on.back());
  hear($('[data-duel="again"]'), 'click', () => on.again());

  // ---------- its things of metal ----------
  // (built at their full size; a small screen has the same, smaller. One unit: a px)
  const LIFE = [372, 78], BOSS = [600, 46], KEY = [240, 64], N = 10, M = 40;
  function panel([w, h]) {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(10, w / h, 100, 2000);
    cam.fov = (Math.atan(h / 2 / 900) * 360) / Math.PI;
    cam.position.set(0, 0, 900);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    return { scene, cam, x: 0, y: 0, w, h, fresh: true, rt: null };
  }
  const metal = (k, defs = {}) => {
    const m = kit.hull(k, {}, { DECKED: 1, ...defs }), U = m.uniforms;
    U.uLampP.value[0].set(-120, 160, 240, 520);
    U.uLampC.value[0].set(1.5, 1.4, 1.28).multiplyScalar(2.1);
    U.uLampP.value[1].set(220, -60, 220, 480);
    U.uLampC.value[1].set(0.5, 0.72, 0.9).multiplyScalar(0.9);
    return m;
  };
  const cellsOf = (P, n, [w, h, d], lean, at, tint) => {
    const g = skew(w, h, d, lean, 1.4);
    g.setAttribute('aI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i), 1));
    const U = { uFill: { value: n }, uTrail: { value: n }, uLow: { value: 0 }, uTime: clock, uGain: { value: 0 }, uFlip: { value: 0 }, uTint: { value: new V3(...tint) }, uHalf: { value: new THREE.Vector2(w / 2, h / 2) } };
    const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: CELL_VS, fragmentShader: CELL_FS, uniforms: U }), n), M4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) m.setMatrixAt(i, M4.makeTranslation(...at(i)));
    m.frustumCulled = false;
    P.scene.add(m);
    return U;
  };
  const life = panel(LIFE), boss = panel(BOSS);
  // (x from its left edge, y from its top)
  const lx = (x) => x - LIFE[0] / 2, ly = (y) => LIFE[1] / 2 - y, bx = (x) => x - BOSS[0] / 2, by = (y) => BOSS[1] / 2 - y;
  const lifeU = cellsOf(life, N, [25, 18, 8], 9, (i) => [lx(97 + i * 28), ly(50), 6], [0.10, 0.86, 0.72]);
  const bossU = cellsOf(boss, M, [11.4, 13, 6], 5, (i) => [bx(27 + i * 14), by(25), 5], [1.0, 0.07, 0.11]);
  {
    const list = [
      [skew(300, 28, 8, 13, 2), 1, 9, place3(lx(222), ly(50), -4)],
      [skew(304, 4, 11, 2, 1), 0, 9, place3(lx(229), ly(35.5), 1)], [skew(296, 4, 11, 2, 1), 2, 6, place3(lx(214), ly(64.5), 1)],
      [skew(9, 33, 13, 15, 1.6), 0, 7, place3(lx(368 - 7), ly(50), 1)], [skew(3, 24, 15, 11, 0.8), 5, 0, place3(lx(366 - 11.5), ly(50), 1)],
      [skew(96, 2.2, 13, 1, 0.6), 5, 0, place3(lx(128), ly(35.5), 1)],
      [new THREE.CylinderGeometry(33, 34, 9, 48), 1, 7, place3(lx(39), ly(40), -3, Math.PI / 2)],
      [new THREE.TorusGeometry(31.5, 4.2, 14, 56), 0, 10, place3(lx(39), ly(40), 1)],
      [new THREE.TorusGeometry(26.4, 1.3, 10, 56), 5, 0, place3(lx(39), ly(40), 3)],
    ];
    for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU + 0.52; list.push([slab(9, 6, 11, 0.3), 2, 6, place3(lx(39) + Math.cos(t) * 32, ly(40) + Math.sin(t) * 32, 1.5, 0, 0, t)]); }
    for (let i = 0; i <= N; i++) list.push([skew(2, 24, 9, 11, 0.5), 2, 4, place3(lx(83 + i * 28), ly(50), 0)]);
    const m = new THREE.Mesh(thin(list, 0.12), metal(0.05));
    m.frustumCulled = false;
    life.scene.add(m);
    life.U = m.material.uniforms;
  }
  {
    const list = [
      [skew(566, 22, 8, 8, 2), 14, 4, place3(bx(300), by(25), -4)],
      [skew(572, 3.4, 11, 1, 1), 14, 13, place3(bx(302), by(12.8), 1)], [skew(564, 3.4, 11, 1, 1), 14, 13, place3(bx(297), by(37.2), 1)],
      [skew(12, 34, 14, 12, 1.6), 14, 14, place3(bx(12), by(25), 1)], [skew(12, 34, 14, 12, 1.6), 14, 14, place3(bx(588), by(25), 1)],
      [skew(3, 25, 16, 9, 0.8), 15, 0, place3(bx(12), by(25), 1)], [skew(3, 25, 16, 9, 0.8), 15, 0, place3(bx(588), by(25), 1)],
    ];
    const m = new THREE.Mesh(thin(list, 0.14), metal(0.05, { RIVAL: 1 }));
    m.frustumCulled = false;
    boss.scene.add(m);
    boss.U = m.material.uniforms;
  }
  // (the two keys at the end of it, the ship's own: the one to go on with alight)
  const keys = [0, 1].map((i) => {
    const P = panel(KEY);
    P.el = el.querySelectorAll('.duel-key')[i];
    P.hot = P.k = P.down = 0;
    return P;
  });
  kit.load('key').then((B) => {
    keys.forEach((P, i) => {
      const un = 46, half = new THREE.Vector2(KEY[0] / 2 - 9, KEY[1] / 2 - 9), g = new THREE.Group();
      const [base, cap] = ['base', 'cap'].map((name) => {
        const mat = metal(B.k, { SLATE: 1 }), m = new THREE.Mesh(B.nodes.find((q) => q.name === name).geo, mat);
        Object.assign(mat.uniforms, { uHalf: { value: half }, uBase: { value: new THREE.Vector2(2, 1) }, uUnit: { value: un } });
        m.scale.setScalar(B.k);
        m.frustumCulled = false;
        g.add(m);
        return m;
      });
      const U = { uHalf: { value: half.clone().addScalar(-0.052 * un) }, uCut: { value: new THREE.Vector2(...CUTS.key) }, uUnit: { value: un }, uTime: clock, uOn: { value: 1 }, uFill: { value: i ? 0 : 1 }, uHot: { value: 0 }, uSeed: { value: i * 0.4 }, uEnv: kit.env, uDeck: kit.deck };
      const face = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: GLASS_VS, fragmentShader: `precision highp float;\n${DECK_TONE}\n${FACE_FS}`, uniforms: U }));
      face.frustumCulled = false;
      g.add(face);
      P.scene.add(g);
      P.set = () => {
        U.uHot.value = 0.8 * P.hot;
        base.material.uniforms.uHot.value = cap.material.uniforms.uHot.value = P.hot;
        cap.position.z = -0.15 * P.down * un;
        face.position.z = (0.186 - 0.15 * P.down) * un;
      };
    });
  }).catch(() => {});
  // (its helmet, in the socket: the very one that goes along the menu)
  let helm = null;
  kit.load('bits').then((B) => {
    const n = B.nodes.find((q) => q.name === 'helm');
    if (!n) return;
    const u = 29, m = metal(B.k, { SLATE: 1 }), U = m.uniforms, g = new THREE.Group();
    Object.assign(U, { uHalf: { value: new THREE.Vector2(0.5, 0.5).multiplyScalar(u) }, uBase: { value: new THREE.Vector2(0.5, 0.5) }, uUnit: { value: u } });
    U.uHot.value = 0.4;
    helm = new THREE.Mesh(n.geo, m);
    helm.scale.setScalar(B.k);
    helm.frustumCulled = false;
    g.position.set(lx(39), ly(40), 16);
    g.add(helm);
    life.scene.add(g);
    life.helm = g;
    life.fresh = true;
  }).catch(() => {});

  // ---------- its marks of light ----------
  const NS = 72, SU = { uSize: { value: new THREE.Vector2(1, 1) } }, A = {}, signs = new THREE.Scene(), cam0 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sg = new THREE.InstancedBufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  sg.setIndex([0, 1, 2, 1, 3, 2]);
  for (const n of ['aP', 'aK', 'aC']) { A[n] = new THREE.InstancedBufferAttribute(new Float32Array(NS * 4), 4).setUsage(THREE.DynamicDrawUsage); sg.setAttribute(n, A[n]); }
  const sm = new THREE.Mesh(sg, new THREE.ShaderMaterial({ vertexShader: SIGN_VS, fragmentShader: `precision highp float;\n${SIGN_FS}`, uniforms: SU, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  sm.frustumCulled = false;
  signs.add(sm);
  let ns = 0;
  const put = (kind, x, y, out, p, q, r, col, k) => {
    if (ns >= NS || k <= 0.01) return;
    A.aP.setXYZW(ns, x, y, out, out);
    A.aK.setXYZW(ns, kind, p, q, r);
    A.aC.setXYZW(ns, col[0], col[1], col[2], k);
    ns++;
  };

  // ---------- told ----------
  const H = { k: 0, life: 0, trail: 10, boss: 0, bossTrail: 40, bossK: 0, gain: 0, hit: 0, hitHot: 0, run: 0, tip: 0, blows: [], downs: [], call: 0, tag: new Map(), num: -1, wave: '', open: false, end: '', shake: 0 };
  // a word over all of it, for so long
  function call(title, sub = '', t = 2.4, kind = '') {
    callB.textContent = title;
    callP.textContent = sub;
    callEl.className = `duel-call is-on${kind ? ` is-${kind}` : ''}`;
    H.call = t;
  }
  function end(kind, title, sub, facts = []) {
    H.end = kind;
    if (!kind) { endEl.className = 'duel-end'; el.classList.remove('is-over'); return; }
    endEl.querySelector('strong').textContent = title;
    endEl.querySelector('p').textContent = sub;
    endEl.querySelector('dl').innerHTML = facts.map(([n, v]) => `<div><dt>${n}</dt><dd>${v}</dd></div>`).join('');
    endEl.className = `duel-end is-on is-${kind}`;
    el.classList.toggle('is-over', kind === 'won');
    box.t = 0;
    for (const b of endEl.querySelectorAll('button')) b.tabIndex = kind === 'won' ? 0 : -1;
    callEl.classList.remove('is-on');
    H.call = 0;
  }
  // (how it is fought, at the foot of it, for so long)
  function tip(html, t) { tipEl.innerHTML = html; tipEl.classList.add('is-on'); H.tip = t; H.run = 0; }
  // (all that was being said: it no longer matters)
  const busy = () => H.tip > 0 && !H.run;
  function hush() { callEl.classList.remove('is-on'); tipEl.classList.remove('is-on'); H.call = H.tip = 0; }
  const dark = (on1) => el.classList.toggle('is-dark', on1);
  const sidesEl = el.querySelector('.duel-sides'), sideKeys = [...sidesEl.children];
  // (from: which way on the screen, rad)
  function blow(from, n) { H.blows.push({ a: from, t: 0, k: clamp(0.55 + n / 22, 0.55, 1.2) }); if (H.blows.length > 4) H.blows.shift(); H.shake = 1; }
  // (one of them is down: marked where that was, and by the sight)
  function felled(p, tall, last) { H.downs.push({ p: p.clone(), tall, t: 0, T: last ? 0.85 : 0.5, last: last ? 1 : 0 }); if (H.downs.length > 6) H.downs.shift(); H.hit = 1.5; H.hitHot = 1; }
  // (and another, right after it)
  function streak(n) { if (H.tip > 0 && !H.run) return; tip(`<b>${n === 2 ? 'Dupla' : n === 3 ? 'Tripla' : `Sequência de ${n}`}</b>`, 1.3); H.run = 1; }
  const landed = (hard) => { H.hit = 1; H.hitHot = hard ? 1 : 0; };
  const gained = () => { H.gain = 1; };

  // I: { on, G: the fight, foes, w, h, dpr, project, eye: the head's own frame, sight: where that is, touch, guide }
  const p3 = new V3(), off3 = new V3(), box = { life: null, boss: null, t: 0 };
  function step(dt, I) {
    const G = I.G, want = I.on ? 1 : 0;
    H.k += (want - H.k) * damp(want ? 5 : 7, dt);
    if (H.k < 0.004 && !want) { H.k = 0; if (!el.hidden) { el.hidden = true; el.classList.remove('is-on'); } return; }
    if (el.hidden) { el.hidden = false; box.t = 0; void el.offsetWidth; Object.assign(H, { trail: N, life: N, bossTrail: M, bossK: 0, num: -1, wave: '' }); H.blows.length = H.downs.length = 0; }
    if (want !== +H.open) { H.open = !!want; el.classList.toggle('is-on', !!want); }
    // what is left of it: at once; and what has just gone, a moment later
    const left = (G.life / G.max) * N;
    H.life += (left - H.life) * damp(26, dt);
    H.trail = left > H.trail ? H.life : H.trail + (left - H.trail) * damp(H.trail - left > 0.02 ? 3.2 : 9, dt);
    H.gain *= 1 - damp(4, dt);
    H.shake *= 1 - damp(8, dt);
    H.hit *= 1 - damp(11, dt);
    const n1 = Math.ceil(G.life - 1e-6);
    if (n1 !== H.num) { H.num = n1; num.textContent = n1; }
    const low = G.life > 0 && G.life <= 30 ? 1 : 0;
    if (low !== H.low) { H.low = low; lifeEl.classList.toggle('is-low', !!low); }
    Object.assign(lifeU.uFill, { value: H.life });
    lifeU.uTrail.value = H.trail;
    lifeU.uLow.value = low;
    lifeU.uGain.value = H.gain;
    life.U.uHot.value = 0.3 + H.gain;
    if (life.helm) life.helm.rotation.set(-0.06 + 0.05 * Math.sin(clock.value * 1.1) + 0.25 * H.shake * Math.sin(clock.value * 60), 0.32 + 0.16 * Math.sin(clock.value * 0.8), 0.16 * H.shake * Math.sin(clock.value * 47));
    life.fresh = true;
    const w1 = G.title ? G.title[0] : G.state === 'won' ? '' : G.state === 'open' ? 'Prepare-se' : G.none && G.wave >= 0 ? 'Sem melhorias' : G.waves[G.wave] && G.waves[G.wave][0] === 'boss' ? 'Onda final' : G.state === 'rest' ? `Onda ${G.wave + 1} vencida` : G.wave >= 0 ? `Onda ${G.wave + 1} de ${G.waves.length}` : '', w2 = G.title ? '' : G.link > 0 ? `${G.link} ${G.link === 1 ? 'retransmissor' : 'retransmissores'}` : G.state === 'fight' || G.state === 'boss' ? `${G.left} ${G.left === 1 ? 'inimigo' : 'inimigos'}` : '';
    if (w1 + w2 !== H.wave) { H.wave = w1 + w2; waveB.textContent = w1; waveS.textContent = w2; }
    // the one they answer to
    const B = G.boss, up = B && B.mode !== 'rise' && G.state === 'boss' ? 1 : 0;
    H.bossK += (up - H.bossK) * damp(5, dt);
    bossEl.classList.toggle('is-on', !!up);
    if (B) {
      const l = (B.hp / B.max) * M;
      H.boss += (l - H.boss) * damp(22, dt);
      H.bossTrail = l > H.bossTrail ? l : H.bossTrail + (l - H.bossTrail) * damp(2.6, dt);
      const say = B.giant ? { bite: B.she ? 'Bote' : 'Mordida', beam: 'Raio', spit: 'Rajada' }[B.act] || 'Invulnerável' : B.bare > 0.05 ? 'Núcleo exposto: atire!' : B.load > 0.02 && B.act ? { fan: 'Rajada', beam: 'Raio', ring: 'Pulso', ram: 'Investida', blades: 'Lâminas', shock: 'Onda de choque', cross: 'Tesoura' }[B.act] : G.link > 0 ? I.touch || (box.boss && box.boss.width < 340) ? 'Protegido' : 'Protegido: destrua os retransmissores' : '';
      if (say !== H.act) { H.act = say; bossI.textContent = say; bossEl.classList.toggle('is-bare', B.bare > 0); }
    } else H.boss = H.bossTrail = M;
    bossU.uFill.value = H.boss;
    bossU.uTrail.value = H.bossTrail;
    bossU.uGain.value = B && B.bare > 0 ? 0.5 + 0.5 * Math.sin(clock.value * 12) : 0;
    boss.fresh = H.bossK > 0.01;
    const over = H.end === 'won' && I.on ? 1 : 0;
    for (const P of keys) {
      P.k += (over - P.k) * damp(over ? 4 : 9, dt);
      P.hot += ((P.el.matches(':hover, :focus-visible') ? 1 : 0) - P.hot) * damp(12, dt);
      P.down += ((P.el.matches(':active') ? 1 : 0) - P.down) * damp(26, dt);
      if (P.set) P.set();
      P.fresh = P.k > 0.01;
    }
    if (H.call > 0 && (H.call -= dt) <= 0) callEl.classList.remove('is-on');
    if (H.tip > 0 && (H.tip -= dt) <= 0) tipEl.classList.remove('is-on');
    // where its words are, and so its metal
    if ((box.t -= dt) <= 0) { box.t = 0.5; box.life = lifeEl.getBoundingClientRect(); box.boss = bossEl.getBoundingClientRect(); for (const P of keys) P.r = P.el.getBoundingClientRect(); box.pad = I.touch ? [...document.querySelectorAll('.fire-btn')].filter((b) => getComputedStyle(b).visibility !== 'hidden').map((b) => b.getBoundingClientRect()).filter((r) => r.width > 4) : []; }

    // who is where
    ns = 0;
    const cx = I.w / 2, cy = I.h / 2, pad = I.touch ? 26 : 44, top = I.touch ? 128 : 118, foot = I.touch ? 150 : 70, seenK = G.state === 'lost' ? 0 : H.k;
    // (the way to what is out of sight: by the edge, and never under what his thumb is on)
    const rim = (x, y) => {
      let dx = x - cx, dy = y - cy;
      if (p3.z < 1 && Math.abs(dy) < I.h * 0.2) dy = I.h * 0.35;
      const t = Math.atan2(dy, dx), q = Math.min((cx - pad) / Math.max(1e-3, Math.abs(Math.cos(t))), (dy < 0 ? cy - top : cy - foot) / Math.max(1e-3, Math.abs(Math.sin(t))));
      let ex = cx + Math.cos(t) * q;
      const ey = cy + Math.sin(t) * q;
      for (const r of box.pad || []) if (ey > r.top - 26 && ey < r.bottom + 26 && ex > r.left - 26) ex = r.left - 26;
      return [ex, ey, t];
    };
    for (const f of I.foes) {
      let T = H.tag.get(f);
      if (!T) H.tag.set(f, (T = { trail: 1, k: 0 }));
      if (f.gone) { H.tag.delete(f); continue; }
      const show = f.mode === 'rise' || (f.mode === 'in' && f.t < 0.3) ? 0 : 1, share = f.hp / f.max;
      T.k += (show - T.k) * damp(9, dt);
      T.trail += (share - T.trail) * damp(4, dt);
      I.project(f.p, p3);
      const x = (p3.x * 0.5 + 0.5) * I.w, y = (0.5 - p3.y * 0.5) * I.h, r = (f.K.tall * 0.62 * I.h * 0.5) / I.tan / Math.max(1, p3.z), k = T.k * seenK, load = f.load > 0.01 ? f.load : 0;
      if (p3.z > 1 && x > 8 && x < I.w - 8 && y > 30 && y < I.h - 8) {
        if (f.kind === 'boss') { const r9 = f.giant ? clamp(r, 40, cy * 0.5) : r; if (load > 0.01) put(5, x, y, r9 * 1.5 + 40, r9 * (1.35 - 0.35 * load), load, 0, RED, k * 0.9); continue; }
        const s = clamp(r, 15, 120), mine = f === I.lock, bare = f.mode === 'spent' ? 1 : 0;
        put(0, x, y, s + 4, s, Math.max(6, s * 0.34), mine || bare ? 1.0 : 0.75, bare ? HOT : RED, k * (mine || bare ? 1 : 0.72));
        // (the one he holds in his sight: a second frame closes in on it till it is known, and stays)
        if (mine && I.spec > 0.02) put(0, x, y, s * (2.1 - 0.88 * smooth(I.spec)) + 6, s * (2.1 - 0.88 * smooth(I.spec)), Math.max(4, s * (I.spec > 0.99 ? 0.62 : 0.24)), 1, TEAL, k * (I.spec > 0.99 ? 1 : 0.35 + 0.5 * I.spec));
        put(1, x, y + s + 9, Math.max(17, s * 0.7) + 4, Math.max(17, s * 0.7), share, T.trail, RED, k);
        if (load) put(5, x, y, s * 1.9 + 6, s * (1.55 - 0.4 * load), load, 0, RED, k * 0.8);
      } else {
        // (out of sight: at the edge, on the way there)
        if (G.threats && G.threats.some((o) => o.by === f)) continue; // (round him it already says so)
        const [ex, ey, t] = rim(x, y);
        put(2, ex, ey, 34, t, load, 0, load ? HOT : RED, k * (load ? 0.75 + 0.25 * Math.sin(clock.value * 22) : 0.85));
      }
    }
    // (what mends him: where it is to be seen; and, hurt, the way to the nearest there is)
    const live = G.state === 'fight' || G.state === 'boss' || G.state === 'rest', want1 = live ? clamp01((0.68 - G.life / G.max) / 0.12) : 0;
    let P1 = null, least = 1e9;
    for (const o of I.pods) if (o.rest <= 0) { const d = o.c.distanceTo(I.at); if (d < least) { least = d; P1 = o; } }
    H.mend = (H.mend || 0) + (want1 - (H.mend || 0)) * damp(5, dt);
    if (live) for (const o of I.pods) {
      if (o.rest > 0) continue;
      const first = o === P1 ? H.mend : 0, call1 = first * (0.8 + 0.2 * Math.sin(clock.value * 6));
      I.project(o.c, p3);
      const x = (p3.x * 0.5 + 0.5) * I.w, y = (0.5 - p3.y * 0.5) * I.h, r = (47 * I.h * 0.5) / I.tan / Math.max(1, p3.z);
      if (p3.z > 1 && x > pad && x < I.w - pad && y > top && y < I.h - foot) {
        if (r < 60) put(6, x, Math.max(top, y - Math.max(0, r - 14) - 4), 22, 9 + 3 * first, first, 0, TEAL, seenK * (0.30 + 0.70 * call1));
      } else if (first > 0.02) {
        const [ex, ey, t] = rim(x, y);
        put(2, ex, ey, 34, t, 0, 0, TEAL, seenK * call1);
        put(6, ex - Math.cos(t) * 30, ey - Math.sin(t) * 30, 22, 11, first, 0, TEAL, seenK * call1);
      }
    }
    for (let i = H.blows.length - 1; i >= 0; i--) {
      const B1 = H.blows[i];
      B1.t += dt;
      if (B1.t > 0.95) { H.blows.splice(i, 1); continue; }
      const q = Math.min(cx, cy) * 0.62;
      put(4, cx, cy, q + 14, B1.a, q, 0.42, RED, B1.k * (1 - smooth(B1.t / 0.95)) * H.k);
    }
    for (let i = H.downs.length - 1; i >= 0; i--) {
      const B1 = H.downs[i];
      if ((B1.t += dt) > B1.T) { H.downs.splice(i, 1); continue; }
      I.project(B1.p, p3);
      if (p3.z < 1) continue;
      const R1 = clamp((B1.tall * 0.62 * I.h * 0.5) / I.tan / p3.z, 22, I.touch ? 60 : 92);
      put(7, (p3.x * 0.5 + 0.5) * I.w, (0.5 - p3.y * 0.5) * I.h, R1 * 2.4 + 8, B1.t / B1.T, R1, B1.last, HOT, H.k);
    }
    // (what is on its way to him: from where, closing on him; and when to be gone)
    let now = 0;
    if (seenK > 0.01 && G.threats) {
      I.project(I.at, p3);
      const rx = (p3.x * 0.5 + 0.5) * I.w, ry = (0.5 - p3.y * 0.5) * I.h, base = clamp((3.4 * I.h * 0.5) / I.tan / Math.max(1, p3.z), I.touch ? 38 : 60, I.touch ? 44 : 84);
      now = 0;
      for (const o of G.threats) {
        I.project(o.p, p3);
        off3.subVectors(o.p, I.at);
        const q = off3.length() || 1, x = off3.dot(I.R) / q, y = off3.dot(I.U) / q, hid = p3.z < 1;
        const to = hid || Math.hypot(x, y) > 0.35 ? Math.atan2(-y + (hid ? 0.3 : 0), x) : Math.atan2((0.5 - p3.y * 0.5) * I.h - ry, (p3.x * 0.5 + 0.5) * I.w - rx);
        const u = 1 - clamp01(o.due / Math.min(1.2, o.T)), hot = o.due < G.cue ? 1 : 0, r = I.touch ? base * (2.75 - 0.5 * smooth(u)) : Math.max(base * 1.25 + 44, 168 + 30) + 58 * (1 - smooth(u)); // (outside of what says which way to go)
        put(8, rx, ry, r + 16, to, r, u, hot ? HOT : RED, seenK * clamp01(u * 5) * (hot ? 1 : 0.8));
        if (hot && o.due > 0) now = Math.max(now, 1 - o.due / G.cue);
      }
      if (now > 0) put(9, rx, ry, base * 1.25 + 60, base * 1.25, now, 0, HOT, seenK * (I.slip ? 0 : 1) * clamp01(now * 9) * (0.86 + 0.14 * Math.sin(clock.value * 40)));
    }
    // (and by which key, till he has it in his hand)
    const say9 = now > 0 && I.keys && !I.touch && !I.slip ? 1 : 0;
    if (say9 !== H.say9) { H.say9 = say9; sidesEl.classList.toggle('is-on', !!say9); }
    if (say9) { I.project(I.at, p3); const rx = (p3.x * 0.5 + 0.5) * I.w, ry = (0.5 - p3.y * 0.5) * I.h; sideKeys.forEach((k, i) => { k.style.transform = `translate(${(rx + (i ? 1 : -1) * 168).toFixed(1)}px, ${ry.toFixed(1)}px) translate(-50%, -50%)`; }); }
    if (H.hit > 0.03 && I.sight) put(3, I.sight[0], I.sight[1], 40, 9 + 9 * (1 - H.hit), 0, 0, H.hitHot ? HOT : WHITE, Math.min(1, H.hit * 1.6) * H.k);
    sg.instanceCount = Math.max(1, ns);
    sm.visible = ns > 0;
    for (const n of ['aP', 'aK', 'aC']) A[n].needsUpdate = true;
    SU.uSize.value.set(I.w, I.h);
  }
  function paint(dpr) {
    if (!H.k) return;
    if (sm.visible) space.overlay(signs, cam0);
    // (in from over the edge, as the menu goes)
    const slide = (1 - smooth(H.k)) * 130;
    for (const [P, r, k] of [[life, box.life, 1], [boss, box.boss, H.bossK]]) {
      if (!r || !r.width || k < 0.01) continue;
      P.w = r.width * dpr;
      P.h = r.height * dpr;
      const under = P === boss && r.top > 90 ? (1 - smooth(k)) * (r.width + 40) : 0; // (under what is left of him, on a narrow screen: it goes off by the side, not over that)
      P.x = (r.left + under + (P === life ? H.shake * 4 * Math.sin(clock.value * 71) : 0)) * dpr;
      P.y = (r.top - slide - (under ? 0 : (1 - smooth(k)) * 130)) * dpr;
      if (P.y + P.h > 0) space.inlay(P);
    }
    for (const P of keys) {
      if (!P.set || !P.r || !P.r.width || P.k < 0.01) continue;
      P.w = P.r.width * dpr;
      P.h = P.r.height * dpr;
      P.x = P.r.left * dpr;
      P.y = (P.r.top + (1 - smooth(P.k)) * 170) * dpr;
      space.inlay(P);
    }
  }
  // (whose place it is: the zone's, or nobody's at all)
  const names = [bossEl.querySelector('span'), $('.duel-exit')].map((n) => [n, n.innerHTML]);
  function as(wild) {
    el.setAttribute('aria-label', wild ? 'Fora do mapa' : 'Zona sem controle');
    names[0][0].innerHTML = wild || names[0][1];
    names[1][0].innerHTML = wild ? 'Voltar <kbd>Esc</kbd>' : names[1][1];
    box.t = 0;
  }
  return { el, as, step, paint, call, hush, tip, busy, streak, felled, dark, end, blow, landed, gained, get k() { return H.k; }, dbg: { H, life, boss, box } };
}
