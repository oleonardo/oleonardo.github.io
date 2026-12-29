// The objects of the page, each a thing in the space the voyage goes by (flight-map.js):
// the pad the guide sets off from; a station for each stage of the timeline; the gates, the
// platform, the levels and the table of AI Governada; the dish of the contact. And the
// slates: the screens with the page's text on them. The text stays the page's own, laid
// over its screen exactly as the screen is seen (see Slate), so it can be read out,
// selected and clicked like any other.
//
// Built by tools/objetos, read and drawn by flight-kit.js.
import * as THREE from 'three';
import { DECK_TONE } from './flight-kit.js';
import { createVessel } from './flight-ship.js';
import { coreGeometry, pieces } from './flight-nova.js';
import { heartGeometry } from './flight-hearts.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = (x) => clamp(x, 0, 1);
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const mix = (a, b, k) => a + (b - a) * k;
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const AMBER = new V3(1, 0.46, 0.13), TEAL = new V3(0.1, 0.85, 0.72), WORK = new V3(1.5, 1.32, 1.12);

// Where each station stands from its stop, on [wide, tall] screens: how far, where across
// the screen its middle is (-1..1), how big, how it is turned (x, y, z). (Where and how big
// is what it starts from: it is made to fit the room its card and the guide leave it.)
const STATIONS = [
  { name: 'wheel', d: [124, 150], at: [[0.60, 0.04], [0.05, 0.42]], size: [5.1, 4.2], turn: [1.12, 0.0, 0.42], r: 15 },
  { name: 'forge', d: [104, 128], at: [[0.62, 0.05], [0.0, 0.42]], size: [6.4, 5.2], turn: [0.22, -0.55, 0.10], r: 11 },
  { name: 'comb', d: [128, 150], at: [[0.64, 0.02], [0.0, 0.44]], size: [6.0, 4.6], turn: [0.62, 0.3, -0.12], r: 13 },
  { name: 'mind', d: [120, 146], at: [[0.60, 0.10], [0.0, 0.46]], size: [5.6, 4.4], turn: [Math.PI / 2 - 0.05, 0.0, -0.32], r: 13 },
];

// ---------------------------------------------------------------------------
// Slates
// ---------------------------------------------------------------------------
export const GLASS_VS = `
uniform vec2 uHalf;
uniform float uUnit;
varying vec2 vQ;
varying vec3 vW, vL;
void main() {
  vQ = position.xy * uHalf;
  vec4 e = modelViewMatrix * vec4(vQ, 0.0, 1.0);
  vW = transpose(mat3(viewMatrix)) * e.xyz; // (from the eye, along the world's axes)
  vL = transpose(mat3(modelMatrix)) * -vW; // (the way to the eye, in its own frame)
  gl_Position = projectionMatrix * e;
}
`;
const GLASS_FS = `
uniform vec2 uHalf;
uniform float uUnit, uTime, uOn, uText, uHot, uSeed;
uniform samplerCube uEnv;
uniform vec3 uTint;
varying vec2 vQ;
varying vec3 vW, vL;
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
void main() {
  vec2 q = vQ / uUnit, h = uHalf / uUnit;
  vec2 e = h - abs(q);
  if (e.x + e.y < 0.26) discard; // (its corners are cut)
  float px = max(length(fwidth(q)), 1e-4);
  vec3 L = normalize(vL);
  float near = min(min(e.x, e.y), (e.x + e.y - 0.26) * 0.707);
  // thick, dark glass: a grid well behind the pane, and motes further in still
  vec2 deep = q - L.xy / max(L.z, 0.25) * 0.42;
  vec2 g = abs(fract(deep * 2.4 - 0.5) - 0.5) / 2.4;
  float line = (1.0 - smoothstep(0.0, 0.004 + px, min(g.x, g.y))) * clamp(0.012 / px, 0.0, 1.0);
  vec2 far = (q - L.xy / max(L.z, 0.25) * 1.3) * 3.1;
  vec2 id = floor(far);
  float mote = smoothstep(0.09, 0.0, length(fract(far) - 0.25 - 0.5 * vec2(hash(id + uSeed), hash(id + 7.0 + uSeed)))) * step(0.62, hash(id + 3.0 + uSeed));
  vec3 c = mix(vec3(0.0062, 0.0085, 0.0135), vec3(0.0125, 0.0125, 0.016), clamp(q.y / h.y * 0.5 + 0.5, 0.0, 1.0));
  c += uTint * (0.013 * line + 0.07 * mote * (0.6 + 0.4 * sin(uTime * 1.3 + hash(id) * 40.0)));
  // the light of its own frame, and a rise of it along the foot
  c += uTint * (0.055 * exp(-near * 7.0) + 0.085 * exp(-(q.y + h.y) * 2.6) * (0.55 + 0.45 * smoothstep(-h.x, h.x, q.x))) * (0.6 + 1.1 * uHot);
  float bright = (1.0 - smoothstep(0.012, 0.012 + px, abs(near - 0.17))) * clamp(0.02 / px, 0.0, 1.0);
  c += uTint * 0.22 * bright * (0.35 + 0.65 * uHot);
  float scan = fract(uTime * 0.09 + uSeed) * 2.6 - 0.8;
  c += uTint * 0.018 * exp(-pow((q.y / h.y + scan) * 9.0, 2.0));
  // seen from afar, before its text can be read: lines of a signal coming in
  if (uText < 0.99) {
    vec2 s = q + vec2(h.x - 0.32, h.y - 0.42);
    float row = floor(s.y / 0.19), in1 = step(0.0, s.x) * step(s.x, h.x * 2.0 - 0.64) * step(0.0, s.y) * step(s.y, h.y * 2.0 - 0.84);
    float len = (h.x * 2.0 - 0.64) * (0.35 + 0.65 * hash(vec2(row, uSeed)));
    float bit = step(0.30, hash(vec2(floor(s.x / 0.17 - floor(uTime * (0.8 + hash(vec2(row, 9.0)) * 2.0))), row)));
    float bar = step(0.42, fract(s.y / 0.19)) * step(s.x, len);
    c += uTint * bar * in1 * (0.10 + 0.16 * bit) * (1.0 - uText);
  }
  // the sky on it
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW))), V = normalize(-vW);
  if (dot(N, V) < 0.0) N = -N;
  vec3 R = reflect(-V, N), r = textureLod(uEnv, R, 3.5).rgb;
  c += r * r * 4.0 * (0.035 + 0.5 * pow(1.0 - max(dot(N, V), 0.0), 5.0));
  float a = 0.986;
  gl_FragColor = vec4(toScreen(c) * a, a) * uOn;
}
`;

// ---------- the face of a key: a block of light, or dark glass lit from its edges ----------
export const FACE_FS = `
uniform vec2 uHalf, uCut; // (its corners: the top left and bottom right ones, the others; or 0, and how round they are: a cap)
uniform float uUnit, uTime, uOn, uFill, uHot, uSeed;
uniform samplerCube uEnv;
varying vec2 vQ;
varying vec3 vW, vL;
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
void main() {
  vec2 q = vQ / uUnit, h = uHalf / uUnit, e = h - abs(q);
  float cut = q.x * q.y < 0.0 ? uCut.x : uCut.y, near = min(min(e.x, e.y), (e.x + e.y - cut) * 0.707);
  bool cap = uCut.x == 0.0;
  vec2 k = max(uCut.y - e, 0.0), dir = e.x < e.y ? vec2(sign(q.x), 0.0) : vec2(0.0, sign(q.y));
  if (cap) {
    near = min(e.x, e.y);
    if (k.x > 0.0 && k.y > 0.0) { near = uCut.y - length(k); dir = k / length(k) * sign(q); }
  }
  if (near < 0.0) discard;
  float px = max(length(fwidth(q)), 1e-4);
  vec3 L = normalize(vL);
  vec2 deep = q - L.xy / max(L.z, 0.25) * 0.16;
  // dark: a fine mesh behind it, and the light that comes in at its sides
  float mesh = (1.0 - smoothstep(0.0, 0.006 + px, abs(fract((deep.x + deep.y) * 5.0) - 0.5) / 5.0)) * clamp(0.02 / px, 0.0, 1.0);
  vec3 amber = vec3(1.0, 0.42, 0.10);
  vec3 c = mix(vec3(0.0065, 0.009, 0.0145), vec3(0.015, 0.0155, 0.020), clamp(q.y / h.y * 0.5 + 0.5, 0.0, 1.0));
  c += amber * (0.016 * mesh + 0.10 * exp(-near * 15.0)) * (0.55 + 1.5 * uHot);
  c += amber * 0.055 * uHot * (0.6 + 0.4 * smoothstep(-h.y, h.y, -q.y));
  // a cap: steel of the night's blue, polished, the sky in its upper half and a thread of silver
  // round it, brightest where the light comes from; of what is chosen or pointed at, a lit one
  float up1 = q.y / h.y * 0.5 + 0.5, round1 = exp(-near * near * 130.0);
  if (cap) {
    float grain = hash(vec2(floor(q.y / max(px, 0.011)), 3.0)) - 0.5, over = dir.y * 0.5 + 0.5;
    float rim = 1.0 - smoothstep(0.012, 0.012 + px * 1.6, abs(near - 0.022));
    c = mix(vec3(0.0085, 0.0125, 0.0235), vec3(0.030, 0.043, 0.074), smoothstep(0.05, 1.0, up1)) * (1.0 + 0.05 * grain);
    c += vec3(0.022, 0.032, 0.052) * smoothstep(0.50, 0.55, up1 + 0.03 * q.x / h.x) * (0.45 + 0.55 * up1); // (the sky, down to its horizon)
    c *= 1.0 + 0.55 * uHot;
    c = mix(c, mix(vec3(0.62, 0.74, 0.92) * mix(0.16, 1.05, over * over), vec3(1.15, 0.50, 0.13), uHot), rim);
  }
  // lit: thick, with the lamps behind it, brighter over each
  float lamp = 0.5 + 0.5 * cos(deep.x * 8.0), at = exp(-pow(deep.y / h.y * 1.1, 2.0));
  vec3 lit1 = vec3(1.13, 0.335, 0.082) * (0.80 + 0.16 * at + 0.05 * lamp * at + 0.20 * uHot) * (cap ? 1.0 : 1.0 - 0.10 * mesh);
  lit1 *= cap ? 1.0 + round1 * (dir.y > 0.0 ? 0.26 * dir.y : 0.44 * dir.y) : mix(0.62, 1.0, smoothstep(0.0, 0.075, near));
  float sweep = fract(uTime * 0.11 + uSeed) * 3.4 - 1.2;
  lit1 += vec3(0.35, 0.20, 0.09) * exp(-pow((q.x / h.x - q.y * 0.25 / h.y - sweep) * 5.0, 2.0)) * 0.55;
  if (cap) c = c * pow(1.0 - uFill, 3.0) + lit1 * uFill; // (its lamps, turned down: no grey in them)
  else c = mix(c, lit1, uFill);
  // the sky on it, and the light along its upper edge
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW))), V = normalize(-vW);
  if (dot(N, V) < 0.0) N = -N;
  vec3 R = reflect(-V, N), r = textureLod(uEnv, R, 3.5).rgb;
  c += r * r * 4.0 * ((cap ? 0.14 : 0.05) + 0.5 * pow(1.0 - max(dot(N, V), 0.0), 5.0));
  if (!cap) c += vec3(0.10, 0.11, 0.13) * (1.0 - smoothstep(0.012, 0.012 + px * 1.5, abs(h.y - q.y - 0.02))) * (0.4 + 1.6 * uFill);
  gl_FragColor = vec4(toScreen(c), 1.0) * uOn;
}
`;

// ---------- the light in a rail's groove: lit from uA to uB, the rest still to come ----------
export const LINE_FS = `
uniform vec2 uHalf, uJ; // (uJ: where it is a jump)
uniform float uTime, uA, uB, uOn, uUnit, uSeg; // (uSeg: 1, a gauge: its light is in cells)
varying vec2 vQ;
varying vec3 vW, vL;
void main() {
  float x = vQ.x / uHalf.x * 0.5 + 0.5, L = uHalf.x * 2.0 / uUnit, px = fwidth(x) + 1e-5;
  vec3 c = vec3(0.040, 0.050, 0.064) * step(0.45, fract(x * L / 7.0));
  float in1 = smoothstep(uA - px, uA + px, x) * smoothstep(uB + px, uB - px, x) * step(1e-4, uB - uA);
  vec3 lit = vec3(1.15, 0.36, 0.085) * (0.62 + 0.14 * sin(x * L / 13.0 - uTime * 2.6) + 0.75 * exp(-max(uB - x, 0.0) * L / 13.0));
  c = mix(c, lit, in1 * mix(1.0, step(0.40, fract(x * L / 7.0 - vQ.y / uUnit / 16.0)), uSeg));
  if (x > uJ.x && x < uJ.y) {
    float s = smoothstep(0.42, 0.50, abs(fract((x * L + vQ.y / uUnit) / 10.0) - 0.5) * 2.0);
    c = mix(vec3(0.010), vec3(1.10, 0.36, 0.085) * (0.45 + 0.55 * in1), s);
  }
  gl_FragColor = vec4(toScreen(c), 1.0) * uOn;
}
`;

// the light a key throws about it
const HALO_FS = `
uniform vec2 uHalf, uIn;
uniform float uUnit, uK;
varying vec2 vQ;
varying vec3 vW, vL;
void main() {
  vec2 d = max(abs(vQ) - uIn, 0.0) / uUnit;
  float r = length(d), end = smoothstep(1.3, 0.5, r);
  gl_FragColor = vec4(vec3(1.0, 0.60, 0.26) * (0.42 * exp(-r * 4.2)) * end * uK, 0.0);
}
`;

export const CUTS = { key: [0, 0.31], well: [0.09, 0.09] };
const GLOW_VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

// ---------- motes that go along a way: the agents' work, and the road of the levels ----------
const FLOW_VS = `
attribute vec4 aP; // where along it, its dice
uniform vec3 uPath[SEG + 1];
uniform float uTime, uPx, uK, uSpeed, uWide, uTo, uTurns;
uniform vec3 uFrom, uInto;
varying vec3 vC;
void main() {
  float u = fract(aP.x + uTime * uSpeed * (0.8 + 0.4 * aP.y)), f = u * float(SEG);
  int i = int(min(f, float(SEG) - 1.0));
  float t = f - float(i);
  vec3 a = uPath[max(i - 1, 0)], b = uPath[i], c = uPath[i + 1], d = uPath[min(i + 2, SEG)];
#ifdef LOOP
  if (i == 0) a = uPath[SEG - 1];
  if (i == SEG - 1) d = uPath[1];
#endif
  vec3 p = 0.5 * ((2.0 * b) + (c - a) * t + (2.0 * a - 5.0 * b + 4.0 * c - d) * t * t + (3.0 * b - a - 3.0 * c + d) * t * t * t);
  vec3 w = normalize(c - b), x = normalize(cross(w, vec3(0.13, 1.0, 0.07))), y = cross(x, w);
  float s = aP.z * 6.2831853 + u * uTurns * 6.2831853, r = uWide * (0.25 + 0.75 * aP.w * aP.w);
  p += (x * cos(s) + y * sin(s)) * r;
  vec4 v = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * v;
  float size = (0.5 + aP.y * aP.y) * uPx / max(-v.z, 1.0);
  gl_PointSize = clamp(size, 1.2, 9.0);
  float ends = 1.0;
#ifndef LOOP
  ends = smoothstep(0.0, 0.04, u) * smoothstep(1.0, 0.96, u);
#endif
  float lead = smoothstep(uTo + 0.01, uTo - 0.03, u);
  vC = mix(uFrom, uInto, u) * uK * ends * (0.12 + 0.88 * lead) * min(1.0, size / 1.2) * (0.5 + 0.5 * sin(uTime * (1.0 + aP.w * 3.0) + aP.z * 40.0) * 0.6 + 0.2);
}
`;
const FLOW_FS = `
varying vec3 vC;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = dot(q, q);
  if (d > 1.0) discard;
  gl_FragColor = vec4(vC * (1.0 - d) * (1.0 - d), 1.0);
}
`;

// a cone or a sheet of light
const BEAM_FS = `
varying vec2 vUv;
uniform vec3 uC;
uniform float uK, uTime;
void main() {
  float up = vUv.y, side = 1.0;
  float a = pow(1.0 - up, 1.6) * smoothstep(0.0, 0.03, up);
  a *= 0.7 + 0.3 * sin(up * 46.0 - uTime * 3.0);
  gl_FragColor = vec4(uC * a * uK, 1.0);
}
`;

// ---------------------------------------------------------------------------
export function createObjects({ space, voyage, view, low }) {
  const { kit, scene, sun, clock } = space;
  // (it stops listening when the flight is let go of: flight.js, drop)
  const hear = (n, what, f, o) => n.addEventListener(what, f, { ...o, signal: space.signal });
  const th = (fov = view.fov) => Math.tan((fov * Math.PI) / 360);
  const eul = new THREE.Euler(), qa = new THREE.Quaternion(), va = new V3(), vb = new V3(), M = new THREE.Matrix4();
  const wide = (pair) => pair[view.tall ? 1 : 0];
  const spot = () => ({ p: new V3(), q: new THREE.Quaternion(), fov: view.fov });
  // Where an element is, from the corner of the canvas: what is drawn for it goes there. (On
  // an iPhone what is fixed on the screen comes apart from the page while it is magnified or
  // its keyboard is up.)
  const org = { x: 0, y: 0 };
  const boxOf = (el) => { const r = el.getBoundingClientRect(); return org.x || org.y ? new DOMRect(r.left - org.x, r.top - org.y, r.width, r.height) : r; };
  function origin() {
    const r = space.renderer.domElement.getBoundingClientRect();
    org.x = Math.abs(r.left) < 0.5 ? 0 : r.left;
    org.y = Math.abs(r.top) < 0.5 ? 0 : r.top;
  }
  // (typed in, on a phone: the console and what is on it are the page's own meanwhile, see
  // app.js, setTyping)
  let typing = false;
  // the point seen at (x, y) on the screen from P, d ahead of it
  const seen = (P, x, y, d, out = new V3()) => out.set(x * th() * (view.w / view.h) * d, y * th() * d, -d).applyQuaternion(P.q).add(P.p);
  // On a tall screen what a place shows stands in the room its text leaves free: `y` its
  // middle (-1..1), `h` how high it is (px), `top`, `foot` of it (px). See measure.
  const room = {};
  const fits = (i, px, a = 0.55, b = 1.15) => (room[i] ? clamp(room[i].h / px, a, b) : 1);
  const things = []; // { name, o, from, to: when along the voyage it is there; c, r: the ball it is in; tick }
  const lampOf = (U, i, p, c, r) => { U.uLampP.value[i].set(p.x, p.y, p.z, r); U.uLampC.value[i].copy(c); };

  // An object: read when its turn comes near, put where `lay` says, let come up out of its
  // own lines, and gone again.
  function thing(name, span, lay, tick, opt = {}) {
    const T = { name, span, lay, tick, opt, o: null, on: 0, asked: false, c: new V3(), r: 1, casts: opt.casts !== false, still: !!opt.still, cast: false };
    things.push(T);
    return T;
  }
  async function bring(T) {
    if (T.asked) return;
    T.asked = true;
    try {
      const [proto, more] = await Promise.all([kit.load(T.name), T.opt.and && T.opt.and() ? kit.load(T.opt.and()) : null]);
      const o = kit.make(proto, { many: T.opt.many || 0, own: !!T.opt.own });
      o.group.visible = false;
      scene.add(o.group);
      if (T.opt.made) T.opt.made(o, T, more);
      T.o = o;
      T.lay(o, T);
      T.cast = false;
    } catch (e) {
      T.asked = false;
      T.fails = (T.fails || 0) + 1;
      if (T.fails > 2) { T.asked = true; console.warn('[space]', T.name, e); }
    }
  }
  const ball = (o, T, k = 1) => {
    T.r = 0;
    for (const n of Object.values(o.nodes)) { const b = n.userData.box; T.r = Math.max(T.r, Math.max(b.min.length(), b.max.length()) + n.userData.home.length()); }
    T.r *= o.group.scale.x * k;
    T.c.copy(o.group.position);
  };

  // The room one has on the screen, and what it takes of it: all that turns or comes and goes
  // of it too (its tick is run through a while of its own). → [x0, x1, y0, y1], -1..1 of P's view
  const pt = new V3(), qi = new THREE.Quaternion();
  function extent(o, T, P) {
    const e = [9, -9, 9, -9], ta = th() * (view.w / view.h);
    qi.copy(P.q).invert();
    for (let k = 0; k < 7; k++) {
      if (T.tick) T.tick(o, k * 9.3 + 1, 0.016, T);
      o.group.updateMatrixWorld(true);
      for (const n of Object.values(o.nodes)) {
        const m = n.userData.mesh, a = m.geometry.attributes.position, step = Math.max(1, Math.floor(a.count / 260));
        for (let i = 0; i < a.count; i += step) {
          pt.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).sub(P.p).applyQuaternion(qi);
          const x = pt.x / -pt.z / ta, y = pt.y / -pt.z / th();
          if (x < e[0]) { e[0] = x; e[4] = -pt.z; }
          if (x > e[1]) e[1] = x;
          if (y < e[2]) e[2] = y;
          if (y > e[3]) e[3] = y;
        }
      }
    }
    return e;
  }
  // As large as that room takes, in the middle of it (box: as above; d: how far off it is).
  function fill(o, T, P, box, d) {
    let x = (box[0] + box[1]) / 2, y = (box[2] + box[3]) / 2;
    const cx = x, cy = y;
    for (let n = 0; n < 5; n++) {
      seen(P, x, y, d, o.group.position);
      ball(o, T);
      const e = extent(o, T, P);
      o.group.scale.multiplyScalar(clamp(Math.min((box[1] - box[0]) / (e[1] - e[0]), (box[3] - box[2]) / (e[3] - e[2])), 0.4, 2.5));
      x += cx - (e[0] + e[1]) / 2;
      y += cy - (e[2] + e[3]) / 2;
    }
    seen(P, x, y, d, o.group.position);
    ball(o, T);
    return extent(o, T, P);
  }
  // (from px of the screen)
  const boxed = (l, r, t, f) => [(l / view.w) * 2 - 1, (r / view.w) * 2 - 1, 1 - (f / view.h) * 2, 1 - (t / view.h) * 2];

  // ---------- 1 to 4 · the timeline's stations ----------
  const P0 = spot();
  STATIONS.forEach((S, i) => {
    // (the next one only once we are off to it)
    thing(S.name, [i ? i + 0.14 : 0.2, i + 1.98], (o, T) => {
      voyage.pose(i + 1, P0);
      const R = room[`y${i}`];
      seen(P0, ...wide(S.at), wide(S.d), o.group.position);
      o.group.quaternion.copy(P0.q).multiply(qa.setFromEuler(eul.set(...S.turn, 'YXZ')));
      o.group.scale.setScalar(wide(S.size));
      if (R) {
        const d0 = wide(S.d), e = fill(o, T, P0, boxed(...R.thing), d0);
        if (R.cardEdge !== undefined) {
          R.guide.x = (R.cardEdge + ((e[0] + 1) * 0.5) * view.w) / 2;
          seen(P0, e[0], (e[2] + e[3]) / 2, e[4] || d0, R.thingP);
        }
      } else ball(o, T);
    }, (o, t, dt, T) => {
      const n = o.nodes;
      if (i === 0) n.rim.rotation.y = t * 0.05;
      if (i === 1) {
        n.ship.position.y = n.ship.userData.home.y + 0.05 * Math.sin(t * 0.6);
        n.arm0.rotation.y = 0.35 * Math.sin(t * 0.7);
        n.arm1.rotation.y = 0.3 * Math.sin(t * 0.55 + 2);
      }
      if (i === 2) {
        // its modules come off, each on its own, and dock again
        ['m0', 'm1', 'm2', 'm3'].forEach((k, j) => {
          const h = n[k].userData.home, w = (t * 0.045 + j * 0.27) % 1, out = ramp(w, 0.05, 0.38) * (1 - ramp(w, 0.62, 0.95));
          va.copy(h).setY(0).normalize();
          n[k].position.copy(h).addScaledVector(va, out * 2.6);
          n[k].position.y += out * (j % 2 ? 1.6 : -1.1);
          n[k].rotation.y = out * (j % 2 ? 0.5 : -0.5);
        });
      }
      if (i === 3) {
        n.core.rotation.set(0.2 * Math.sin(t * 0.2), 0.10 * t, 0);
        n.ring0.rotation.set(t * 0.21, 0, 0.5);
        n.ring1.rotation.set(0.4 * Math.sin(t * 0.13), 0.3, t * 0.12);
        n.ring2.rotation.set(0.25 + 0.2 * Math.sin(t * 0.11), 0, 0.2 * Math.sin(t * 0.09));
        lampOf(o.U, 1, T.c, TEAL.clone().multiplyScalar(2.4), T.r * 0.62);
      }
    }, { made: (o) => { o.U.uLampP.value[2].w = 0; } });
  });

  // ---------- the agents: a swarm for each place that has one ----------
  const SWARM = low ? 14 : 22;
  const drones = thing('drone', [2.7, 10.4], (o, T) => { T.r = 1; }, null, { many: SWARM, casts: false });
  const D = Array.from({ length: SWARM }, () => ({ p: new V3(), v: new V3(), s: 0, q: new THREE.Quaternion() }));
  const up = new V3(0, 1, 0), mS = new V3();
  function putDrones(dt) {
    const o = drones.o, m = o.nodes.body.userData.mesh;
    D.forEach((d, j) => {
      // (it looks where it goes, and leans into it)
      if (d.v.lengthSq() > 1e-6) { va.copy(d.v).normalize(); M.lookAt(va, vb.set(0, 0, 0), up); qa.setFromRotationMatrix(M); d.q.slerp(qa, damp(5, dt)); }
      m.setMatrixAt(j, M.compose(d.p, d.q, mS.setScalar(d.s * o.k)));
    });
    m.instanceMatrix.needsUpdate = true;
  }
  const fly = (d, p, s, dt) => { if (dt > 1e-4) { va.subVectors(p, d.p).divideScalar(dt); if (va.lengthSq() < 4e4) d.v.lerp(va, damp(8, dt)); } d.p.copy(p); d.s = s; };

  // ---------- motes along a way ----------
  const SEG = 32, px = { value: 1 };
  function flow(n, loop, { from = TEAL, into = TEAL, wide: w = 0.5, speed = 0.03, turns = 6 } = {}) {
    const g = new THREE.BufferGeometry(), a = new Float32Array(n * 4);
    for (let i = 0; i < a.length; i++) a[i] = (Math.sin(i * 127.1 + n) * 43758.5453) % 1;
    for (let i = 0; i < a.length; i++) a[i] = Math.abs(a[i]);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aP', new THREE.BufferAttribute(a, 4));
    const U = { uPath: { value: Array.from({ length: SEG + 1 }, () => new V3()) }, uTime: clock, uPx: px, uK: { value: 0 }, uSpeed: { value: speed }, uWide: { value: w }, uTo: { value: 2 }, uTurns: { value: turns }, uFrom: { value: from }, uInto: { value: into } };
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: FLOW_VS, fragmentShader: `precision highp float;\n${FLOW_FS}`, uniforms: U, defines: { SEG, ...(loop ? { LOOP: 1 } : {}) }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.frustumCulled = false;
    m.renderOrder = 16;
    m.visible = false;
    scene.add(m);
    return { m, U, path: (f) => { for (let i = 0; i <= SEG; i++) f(i / SEG, U.uPath.value[i]); } };
  }

  // ---------- slates ----------
  const slates = [];
  const pane = new THREE.PlaneGeometry(2, 2);
  // el: the page's own card; opt: { s: [from, to] along the voyage; at(): where it stands }
  function slate(el, opt) {
    const S = { el, unit: 96, ...opt, p: new V3(), q: new THREE.Quaternion(), px: 1, w: 1, h: 1, ox: 0, oy: 0, on: 0, text: 0, hot: 0, want: 0, group: new THREE.Group(), frame: null, live: false, seed: slates.length * 0.37 + 0.11, last: '' };
    S.U = { uHalf: { value: new THREE.Vector2(1, 1) }, uUnit: { value: 1 }, uTime: clock, uOn: { value: 0 }, uText: { value: 0 }, uHot: { value: 0 }, uSeed: { value: S.seed }, uEnv: kit.env, uDeck: kit.deck, uTint: { value: new V3(1, 0.60, 0.28) } };
    const g = new THREE.Mesh(pane, new THREE.ShaderMaterial({ vertexShader: GLASS_VS, fragmentShader: `precision highp float;\n${DECK_TONE}\n${GLASS_FS}`, uniforms: S.U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    g.frustumCulled = false;
    g.renderOrder = 13;
    S.glass = g;
    S.group.add(g);
    S.group.visible = false;
    space.deck.add(S.group);
    slates.push(S);
    if (bezel) frameUp(S);
    return S;
  }
  // its frame, once that is read
  let bezel = null;
  function frameUp(S) {
    const n = bezel.nodes[0], mat = kit.hull(bezel.k, { uHalf: S.U.uHalf, uBase: { value: new THREE.Vector2(2, 1.5) }, uUnit: S.U.uUnit }, { SLATE: 1 });
    const m = new THREE.Mesh(n.geo, mat);
    m.scale.setScalar(bezel.k);
    m.frustumCulled = false;
    S.frame = mat.uniforms;
    S.group.add(m);
  }
  kit.load('slate').then((proto) => { bezel = proto; slates.forEach(frameUp); }).catch((e) => console.warn('[space] slate', e));
  // Put it so that, seen from P, its middle is at (cx, cy) on the screen (px) and it is w
  // by h there, d away, turned by yaw and pitch.
  function stand(S, P, cx, cy, w, h, d, yaw = 0, pitch = 0, k = 1) {
    S.w = w;
    S.h = h;
    S.px = ((2 * d * th()) / view.h) * k; // (k: seen that much smaller than the page has it)
    seen(P, (cx / view.w) * 2 - 1, 1 - (cy / view.h) * 2, d, S.p);
    S.q.copy(P.q).multiply(qa.setFromEuler(eul.set(pitch, yaw, 0, 'YXZ')));
    S.U.uUnit.value = S.unit * S.px; // (unit: px of the page to one of the frame's own)
    S.U.uHalf.value.set((w / 2) * S.px, (h / 2) * S.px);
  }
  // The page's own card laid over it: from its own px to the screen's, through the lens.
  const MV = new THREE.Matrix4(), PR = new THREE.Matrix4(), W1 = new THREE.Matrix4(), one = new V3(1, 1, 1);
  const N6 = (x) => +x.toFixed(6);
  function overlay(S, lens) {
    const t = Math.tan((lens.fov * Math.PI) / 360), asp = view.w / view.h;
    MV.compose(lens.p, lens.q, one).invert();
    W1.compose(S.group.position, S.group.quaternion, one);
    const e = PR.multiplyMatrices(MV, W1).elements;
    // (what one px along x, one along y and the corner are, in the eye's frame)
    const u = S.px, hx = -S.w / 2, hy = S.h / 2;
    const col = [[e[0] * u, e[1] * u, e[2] * u], [-e[4] * u, -e[5] * u, -e[6] * u], [e[0] * u * hx + e[4] * u * hy + e[12], e[1] * u * hx + e[5] * u * hy + e[13], e[2] * u * hx + e[6] * u * hy + e[14]]];
    if (col[2][2] > -0.5) return false; // (its corner is behind us)
    const oy = S.oy + (S.beat !== undefined ? ctx.shift || 0 : 0);
    const out = col.map(([x, y, z]) => { const w = -z; return [view.w / 2 * (x / (t * asp) + w) - S.ox * w, view.h / 2 * (w - y / t) - oy * w, w]; });
    const k = 1 / out[2][2];
    const m = `matrix3d(${N6(out[0][0] * k)},${N6(out[0][1] * k)},0,${N6(out[0][2] * k)},${N6(out[1][0] * k)},${N6(out[1][1] * k)},0,${N6(out[1][2] * k)},0,0,1,0,${N6(out[2][0] * k)},${N6(out[2][1] * k)},0,1)`;
    if (m !== S.last) { S.last = m; S.el.style.transform = m; }
    return true;
  }

  // what is drawn last of all (flight-scene.js, showDeck)
  const deck = { shades: [], any: false }, scenes = [];

  // ---------- keys ----------
  // What is pressed on the page, a key of the ship's; and what is typed in, a well in the
  // console. They stand behind the page's own buttons and fields, wherever it has them:
  // the word on it, the focus and the click stay the page's.
  const keys = [];
  let keyed = null;
  // el: the button or field; there(C): 0..1, whether what it is part of is there; over: how
  // much nearer than a slate it stands
  function key(el, kind, there, opt = {}) {
    const K = { el, kind, there, d: 29.2, ...opt, on: 0, hot: 0, down: 0, want: 0, press: 0, tx: 0, ty: 0, yaw: 0, pitch: 0, group: new THREE.Group(), q: new THREE.Quaternion(), base: null };
    const amber = kind === 'key' && !!opt.lit;
    K.U = { uHalf: { value: new THREE.Vector2(1, 1) }, uCut: { value: new THREE.Vector2(...CUTS[kind]) }, uUnit: { value: 1 }, uTime: clock, uOn: { value: 0 }, uFill: { value: amber ? 1 : 0 }, uHot: { value: 0 }, uSeed: { value: keys.length * 0.31 }, uEnv: kit.env, uDeck: kit.deck };
    K.face = new THREE.Mesh(pane, new THREE.ShaderMaterial({ vertexShader: GLASS_VS, fragmentShader: `precision highp float;\n${DECK_TONE}\n${FACE_FS}`, uniforms: K.U, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -16, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    K.face.frustumCulled = false;
    K.face.renderOrder = 14;
    K.half = { value: new THREE.Vector2(1, 1) };
    K.group.add(K.face);
    // (and the light it throws about it)
    K.halo = new THREE.Mesh(pane, new THREE.ShaderMaterial({ vertexShader: GLASS_VS, fragmentShader: `precision highp float;\n${HALO_FS}`, uniforms: { uHalf: { value: new THREE.Vector2(1, 1) }, uIn: K.half, uUnit: K.U.uUnit, uK: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    K.halo.frustumCulled = false;
    K.halo.renderOrder = 13.5;
    K.group.add(K.halo);
    K.group.visible = false;
    space.deck.add(K.group);
    // (whatever answers the pointer: a card's key is pressed by the whole card)
    const hand = opt.hand || el;
    const point = (e) => { const r = el.getBoundingClientRect(); K.tx = clamp(((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1, -1, 1); K.ty = clamp(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1, -1, 1); };
    hear(hand, 'pointerenter', (e) => { if (e.pointerType !== 'touch') { K.want = 1; point(e); } });
    hear(hand, 'pointermove', (e) => { if (K.want) point(e); }, { passive: true });
    hear(hand, 'pointerleave', () => { K.want = K.press = K.tx = K.ty = 0; });
    hear(hand, 'pointerdown', (e) => { K.press = 1; K.held = 0.12; point(e); });
    for (const n of ['pointerup', 'pointercancel']) hear(hand, n, () => { K.press = 0; });
    hear(hand, 'keydown', (e) => { if (kind === 'key' && (e.key === 'Enter' || e.key === ' ')) K.held = 0.16; });
    keys.push(K);
    if (keyed) keyUp(K);
    return K;
  }
  function drop(K) {
    space.deck.remove(K.group);
    K.group.traverse((m) => { if (m.material) m.material.dispose(); });
    keys.splice(keys.indexOf(K), 1);
  }
  // The keyboard's own keys, where the page names them: they go down with the real ones.
  let letters = [], asked = [];
  const CODES = { W: 'KeyW', A: 'KeyA', S: 'KeyS', D: 'KeyD', E: 'KeyE', Q: 'KeyQ', Shift: 'Shift', '↑': 'ArrowUp', '↓': 'ArrowDown', 'Espaço': 'Space' };
  function hints(els) {
    asked = els;
    if (!held) return;
    letters.forEach(drop);
    letters = els.map((el) => key(el, 'key', spots.help, { unit: 23, code: CODES[el.textContent.trim()], own: true }));
  }
  const tap = (k) => (e) => { for (const K of keys) if (K.code && e.code.startsWith(K.code)) K.press = k; };
  hear(window, 'keydown', tap(1));
  hear(window, 'keyup', tap(0));
  hear(window, 'blur', () => { for (const K of keys) if (K.code) K.press = 0; });

  function keyUp(K) {
    const piece = (name) => {
      const n = keyed.nodes.find((x) => x.name === name), mat = kit.hull(keyed.k, { uHalf: K.half, uBase: { value: new THREE.Vector2(2, name === 'well' ? 0.5 : 1) }, uUnit: K.U.uUnit }, { SLATE: 1 });
      const m = new THREE.Mesh(n.geo, mat);
      m.scale.setScalar(keyed.k);
      m.frustumCulled = false;
      K.group.add(m);
      return m;
    };
    K.base = piece(K.kind === 'well' ? 'well' : 'base');
    if (K.kind === 'key') K.cap = piece('cap');
    signUp(K);
  }
  // What a key has on it besides words: a sign, raised from its face; the sound's bars.
  // They are where the page draws them ([selector, piece, how large to its box, its base]).
  const SIGNS = [['.btn-icon', (K) => (K.lit ? 'sgplay' : 'sgdart'), [0.5, 0.5]], [':scope.close-btn > svg', () => 'sgx', [0.5, 0.5]], ['.sound-bars i', (K) => (K.lit ? 'sbard' : 'sbar'), [0.5, 2]]];
  function signUp(K) {
    if (!K.cap || !bits || K.signs) return;
    K.signs = [];
    for (const [sel, name, base] of SIGNS) K.el.querySelectorAll(sel).forEach((el) => { const m = bit(name(K), base); m.visible = false; K.group.add(m); K.signs.push({ el, m, bar: base[1] > 1 }); });
  }
  // (as loud as the page's own bars say, at this moment)
  const loud = (i, t) => {
    const how = document.documentElement.dataset.sound;
    if (how === 'on') return 0.65 - 0.35 * Math.cos((Math.PI * (t + i * 0.31)) / (1.1 + i * 0.17));
    if (how === 'loading') return 0.52 - 0.28 * Math.cos((TAU * (t - i * 0.12)) / 0.9);
    return how === 'armed' ? 0.5 : 0.25;
  };
  kit.load('key').then((proto) => { keyed = proto; keys.forEach(keyUp); }).catch((e) => console.warn('[space] key', e));
  // Where something of a slate's page is on the slate itself, `lift` (px) out from its glass:
  // drawn in toward the eye by that, so that it is seen just where the page has it.
  // → how large a px of the page is there
  const eyeAt = new V3(), onOut = new V3();
  function setOn(S, b, lift, lens, out) {
    onOut.set((b.x + b.w / 2 - S.w / 2) * S.px, (S.h / 2 - b.y - b.h / 2) * S.px, 0).applyQuaternion(S.q).add(S.p);
    eyeAt.subVectors(lens.p, onOut);
    const away = Math.max(eyeAt.dot(va.set(0, 0, 1).applyQuaternion(S.q)), 0.3 * eyeAt.length()), f = Math.min(0.2, (lift * S.px) / away);
    out.copy(onOut).addScaledVector(eyeAt, f);
    return S.px * (1 - f);
  }
  const hostOf = (K) => (!going && K.host && K.host.home ? K.host : null);
  function stepKey(K, dt, C) {
    const H = hostOf(K);
    const near = K.base && !(asks && !door.keys.includes(K)) ? (H ? Math.min(H.on, H.text) : K.there(C) * (asks ? 1 : K.own ? C.fade : C.page)) : 0;
    let on = near, r = null;
    if (typing && K.there === spots.contact) K.on = 0;
    if (near > 0.004 || K.on > 0.004) {
      r = boxOf(K.el);
      if (!H && (!r.width || r.right < -60 || r.left > view.w + 60 || r.top > view.h + 60 || r.bottom < -60)) on = 0;
    }
    K.on += (on - K.on) * damp(H ? 40 : 14, dt);
    if (Math.abs(on - K.on) < 2e-3) K.on = on;
    const vis = K.on > 0.004 && !!r && r.width > 0;
    K.group.visible = vis;
    const mark = K.kind === 'well' ? 'is-well' : 'is-key';
    if (vis !== K.marked) { K.marked = vis; K.el.classList.toggle(mark, vis); }
    if (!vis) return;
    const el = K.kind === 'well' ? K.el : K.hand || K.el;
    const picked = el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-pressed') === 'true', focused = document.activeElement === el;
    K.held = Math.max(0, (K.held || 0) - dt);
    // (and the one the story goes on with comes and goes)
    const call = K.here && el.hasAttribute('data-next') ? 0.45 + 0.45 * Math.sin(clock.value * 2.6) : 0;
    K.hot += ((picked ? 1 : K.want || focused ? 0.8 : call) - K.hot) * damp(9, dt);
    // (a chosen one stays half way down)
    K.down += ((K.press || K.held > 0 ? 1 : picked ? 0.42 : 0) - K.down) * damp(K.press || K.held > 0 ? 30 : 13, dt);
    // (a well is set in the console: it lights up, and does not turn, or as wide as it is its far end would go into the card)
    const give = K.kind === 'well' ? 0 : K.want;
    K.yaw += (give * K.tx * 0.13 - K.yaw) * damp(9, dt);
    K.pitch += (give * K.ty * 0.16 - K.pitch) * damp(9, dt);
    const P = C.lens, unit = K.unit || (slim() ? 36 : 46), rx = r.left + r.width / 2, ry = r.top + r.height / 2;
    let u = (2 * K.d * th(P.fov)) / view.h, full = 1;
    if (H) {
      // (on its slate, turned as that is; as large as it is laid out, not as it is seen)
      const b = placeOf(K.el, H.el);
      u = setOn(H, b, 15, P, K.group.position);
      full = b.w / Math.max(1, r.width);
      r = { left: 0, top: 0, width: b.w, height: b.h };
      K.group.quaternion.copy(H.q);
      K.eye = (K.eye || new V3()).subVectors(P.p, K.group.position).applyQuaternion(qa.copy(H.q).invert());
    } else {
      const keep = view.fov;
      view.fov = P.fov;
      seen(P, (rx / view.w) * 2 - 1, 1 - (ry / view.h) * 2, K.d, K.group.position);
      view.fov = keep;
      K.group.quaternion.copy(P.q);
    }
    K.group.quaternion.multiply(qa.setFromEuler(eul.set(K.pitch, K.yaw, 0, 'YXZ')));
    const U = K.U, un = unit * u;
    U.uUnit.value = un;
    K.half.value.set((r.width / 2) * u, (r.height / 2) * u);
    const well = K.kind === 'well', inset = well ? 0.045 : 0.052;
    U.uHalf.value.copy(K.half.value).addScalar(-inset * un);
    U.uOn.value = K.on;
    U.uHot.value = K.hot;
    if (K.dim) U.uFill.value += ((el.disabled ? 0.35 : 1) - U.uFill.value) * damp(6, dt);
    if (K.here) U.uFill.value += ((el.hasAttribute('aria-current') ? 1 : 0) - U.uFill.value) * damp(6, dt);
    const z = well ? -0.05 : 0.186 - 0.15 * K.down; // (clear of the cap: this far out in the space a hair's breadth is lost)
    K.halo.material.uniforms.uHalf.value.copy(K.half.value).addScalar(1.3 * un);
    K.halo.material.uniforms.uK.value = K.on * (well ? 0.35 * K.hot : 0.55 * U.uFill.value + 0.55 * K.hot);
    K.halo.position.z = -0.34 * un;
    K.face.position.z = z * un;
    if (K.cap) K.cap.position.z = -0.15 * K.down * un;
    if (K.signs && K.signs.length) {
      if (!K.signed) { K.signed = true; K.el.classList.add('is-signed'); }
      let bar = 0;
      for (const G of K.signs) {
        const q = boxOf(G.el.closest('.sound-bars') ? G.el.parentElement : G.el), V = G.m.userData.U;
        G.m.visible = q.width > 0;
        if (!G.m.visible) continue;
        let x = q.left + q.width / 2, y = q.top + q.height / 2;
        if (G.bar) {
          const w = G.el.offsetWidth, i = bar++, idle = K.lit && !document.documentElement.dataset.sound.match(/on|loading/), h = Math.max(w * 1.05, q.height * (idle ? [0.5, 0.95, 0.66, 0.8][i] + 0.10 * Math.sin(clock.value * 2.2 + i * 1.7) : loud(i, clock.value)));
          x = q.left + G.el.offsetLeft - G.el.parentElement.offsetLeft + w / 2;
          y = q.bottom - h / 2;
          sized(G.m, w * u, h * u, w * u);
        } else sized(G.m, q.height * u, q.height * u, q.height * u);
        // (nearer than the words beside it: drawn in to the middle by as much as that puts it out)
        const up = z * un + 0.4 * u, near = up / (H ? Math.max(K.eye.z, 1) : K.d);
        if (H) G.m.position.set(mix((x - rx) * full * u, K.eye.x, near), mix((ry - y) * full * u, K.eye.y, near), up);
        else G.m.position.set((x - rx - (x - view.w / 2) * near) * u, (ry - y - (view.h / 2 - y) * near) * u, up);
        V.uGhost.value = 1 - K.on;
        V.uLit.value = K.lit ? 0.4 : 0.55 + 0.45 * K.hot;
        V.uHot.value = 0.5 * K.hot;
        va.set(-0.35 * r.width * u, 2.2 * un, 2.6 * un).applyQuaternion(P.q).add(K.group.position);
        lampOf(V, 1, va, vb.copy(WORK).multiplyScalar(1.5), Math.max(5 * un, r.width * u * 0.7));
      }
    }
    // (a lamp of the deck over it, so that its edges are seen)
    va.set(-0.35 * r.width * u, 2.2 * un, 2.6 * un).applyQuaternion(P.q).add(K.group.position);
    for (const m of [K.base, K.cap]) {
      if (!m) continue;
      const V = m.material.uniforms;
      V.uGhost.value = 1 - K.on;
      V.uHot.value = 0.9 * K.hot;
      V.uLit.value = 0.30 + 0.70 * Math.max(K.hot, U.uFill.value * 0.55);
      lampOf(V, 1, va, vb.copy(WORK).multiplyScalar(1.5), Math.max(5 * un, r.width * u * 0.7));
    }
  }

  // ---------- rails, and the plates of the tags ----------
  // The years and the parts of an area are stops along a rail: a beam with light in its
  // groove as far as one has come, and a cut stone for each. They are where the page has
  // its buttons; a click is the button's.
  let bits = null;
  const rails = [];
  const bit = (name, base) => {
    const n = bits.nodes.find((x) => x.name === name), m = new THREE.Mesh(n.geo, kit.hull(bits.k, { uHalf: { value: new THREE.Vector2(1, 1) }, uBase: { value: new THREE.Vector2(...base) }, uUnit: { value: 1 } }, { SLATE: 1 }));
    m.scale.setScalar(bits.k);
    m.frustumCulled = false;
    m.userData.U = m.material.uniforms;
    return m;
  };
  const sized = (m, w, h, u) => { const U = m.userData.U; U.uUnit.value = u; U.uHalf.value.set(w / 2, h / 2); };
  const groove = () => {
    const m = new THREE.Mesh(pane, new THREE.ShaderMaterial({ vertexShader: GLASS_VS, fragmentShader: `precision highp float;\n${DECK_TONE}\n${LINE_FS}`, uniforms: { uHalf: { value: new THREE.Vector2(1, 1) }, uUnit: { value: 1 }, uTime: clock, uA: { value: 0 }, uB: { value: 0 }, uJ: { value: new THREE.Vector2(2, 2) }, uOn: { value: 1 }, uSeg: { value: 0 }, uDeck: kit.deck }, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -16, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    m.frustumCulled = false;
    m.renderOrder = 14;
    m.userData.U = m.material.uniforms;
    return m;
  };
  function rail(box, at) {
    const R = { box, at, on: 0, fill: 0, was: false, stops: [...box.querySelectorAll(at === 'years' ? '.tl-item' : 'button')].map((el) => ({ el, want: 0, hot: 0, lit: 0, turn: 0 })), group: new THREE.Group() };
    for (const S of R.stops) {
      hear(S.el, 'pointerenter', (e) => { if (e.pointerType !== 'touch') S.want = 1; });
      hear(S.el, 'pointerleave', () => { S.want = 0; });
    }
    R.group.visible = false;
    space.deck.add(R.group);
    rails.push(R);
    if (bits) railUp(R);
  }
  function railUp(R) {
    R.beam = bit('beam', [2, 0.1]);
    R.line = groove();
    R.group.add(R.beam, R.line);
    for (const S of R.stops) { S.sock = bit('stud', [0.5, 0.5]); S.gem = bit('gem', [0.5, 0.5]); R.group.add(S.sock, S.gem); }
  }
  kit.load('bits').then((proto) => { bits = proto; rails.forEach(railUp); trims.forEach(trimUp); markUp(); keys.forEach(signUp); }).catch((e) => console.warn('[space] bits', e));
  function stepRail(R, dt, C) {
    const to = R.beam && !asks ? spots[R.at](C) * (C.page === undefined ? 1 : C.page) : 0;
    let r = to > 0.004 || R.on > 0.004 ? boxOf(R.box) : null;
    // (the years on a page that runs on: down the side of its cards, a stone by each)
    const years = R.at === 'years';
    if (years && r) r = { left: r.left + 6.5, top: r.top + 24, bottom: r.bottom - 10, width: 1, height: r.height - 34 };
    const seen1 = r && r.width > 0 && r.top < view.h + 30 && r.bottom > -30;
    R.on += ((seen1 ? to : 0) - R.on) * damp(12, dt);
    const vis = R.on > 0.004 && !!seen1;
    R.group.visible = vis;
    if (vis !== R.was) { R.was = vis; R.box.classList.toggle('is-beam', vis); }
    if (!vis) return;
    const P = C.lens, d = 29.3, u = (2 * d * th(P.fov)) / view.h, down = years || (R.at === 'story' && !view.tall);
    const L = down ? r.height : r.width, cx = down ? r.left : r.left + r.width / 2, cy = down ? r.top + r.height / 2 : r.top;
    const keep = view.fov;
    view.fov = P.fov;
    seen(P, (cx / view.w) * 2 - 1, 1 - (cy / view.h) * 2, d, R.group.position);
    view.fov = keep;
    R.group.quaternion.copy(P.q);
    // (along it, from its middle: to the right, or down)
    const put = (m, x, z) => { m.position.set(down ? 0 : x * u, down ? -x * u : 0, z * u); m.rotation.set(0, 0, down ? -Math.PI / 2 : 0); };
    const unit = view.tall ? 24 : 28;
    put(R.beam, 0, 0);
    sized(R.beam, (L + 8) * u, 0.2 * unit * u, unit * u);
    put(R.line, 0, 0.2);
    const G = R.line.userData.U;
    G.uHalf.value.set((L / 2 + 3) * u, 0.060 * unit * u);
    G.uUnit.value = u;
    G.uOn.value = R.on;
    let at = 0;
    const lay = [];
    R.stops.forEach((S, i) => {
      const q = boxOf(S.el);
      lay[i] = years ? q.top + 36 - cy : down ? q.top + q.height / 2 - cy : q.left + q.width / 2 - cx;
      if (years ? q.top + 36 < view.h * 0.62 : S.el.classList.contains('is-active')) at = i;
    });
    const end = ((years ? clamp(view.h * 0.62 - cy, lay[0], L / 2) : lay[at]) + L / 2 + 3) / (L + 6);
    R.fill += (end - R.fill) * damp(years ? 14 : 5, dt);
    G.uB.value = R.fill;
    R.stops.forEach((S, i) => {
      // (the next one there is to see: it breathes)
      const here = i === at, next = !here && S.el.hasAttribute('data-next') ? 0.5 + 0.5 * Math.sin(clock.value * 2.6) : -1;
      S.lit += ((here ? 1 : next >= 0 ? 0.14 + 0.62 * next : i < at ? 0.6 : 0) - S.lit) * damp(6, dt);
      S.hot += ((here ? 1 : S.want) - S.hot) * damp(9, dt);
      S.turn += (S.want - S.turn) * damp(7, dt);
      const w = (view.tall ? 12.5 : 14) * (1 + 0.2 * S.hot * (here ? 1 : 0.5));
      put(S.sock, lay[i], 0);
      put(S.gem, lay[i], 0.3);
      S.gem.rotation.z += (S.turn * Math.PI) / 2;
      sized(S.sock, w * u, w * u, w * u);
      sized(S.gem, w * 1.04 * u, w * 1.04 * u, w * 1.04 * u);
      const U = S.gem.userData.U;
      U.uLit.value = 0.035 + 0.62 * S.lit + 0.30 * S.hot;
      U.uHot.value = 0.5 * S.hot * S.lit;
      S.sock.userData.U.uHot.value = S.hot;
    });
    va.set(down ? 90 * u : -0.2 * L * u, (years ? cy - view.h / 2 + 60 : 60) * u, 110 * u).applyQuaternion(P.q).add(R.group.position);
    vb.copy(WORK).multiplyScalar(1.4);
    for (const m of [R.beam, ...R.stops.flatMap((S) => [S.sock, S.gem])]) { lampOf(m.userData.U, 1, va, vb, (years ? 420 : Math.max(200, L * 0.8)) * u); m.userData.U.uGhost.value = 1 - R.on; }
  }

  // The same, of what is on no slate: the lamps of the key to the colours, the bar by a word
  // of his own, the line that says to scroll, a light running down it.
  const BASE = { lamp: [2, 0.1], lampt: [2, 0.1], seam: [2, 0.035], cell: [0.5, 0.5], bulb: [0.5, 0.5], bulbt: [0.5, 0.5], beam: [2, 0.1] };
  const trims = [];
  function trim(el, name, at) {
    const T = { el, name, at, on: 0, was: false, m: null, group: new THREE.Group() };
    T.group.visible = false;
    space.deck.add(T.group);
    trims.push(T);
    if (bits) trimUp(T);
  }
  function trimUp(T) {
    T.m = bit(T.name, BASE[T.name]);
    T.group.add(T.m);
    if (T.name === 'beam') T.group.add((T.line = groove()));
  }
  function stepTrim(T, dt, C) {
    const to = T.m && !asks ? spots[T.at](C) * (C.page === undefined ? 1 : C.page) : 0;
    const r = to > 0.004 || T.on > 0.004 ? boxOf(T.el) : null, there = r && r.height > 0 && r.top < view.h + 30 && r.bottom > -30;
    T.on += ((there ? to : 0) - T.on) * damp(12, dt);
    const vis = T.on > 0.004 && !!there;
    T.group.visible = vis;
    if (vis !== T.was) { T.was = vis; T.el.classList.toggle('is-trim', vis); }
    if (!vis) return;
    const P = C.lens, d = 29.3, u = (2 * d * th(P.fov)) / view.h, bulb = /^bulb/.test(T.name);
    // (the bar is down the near side of its words; the line is as long as it is laid out,
    // however far its own light has got)
    const h = T.line ? T.el.offsetHeight : r.height, cx = bulb ? r.left + r.width / 2 : r.left + 0.5, cy = r.top + h / 2, keep = view.fov;
    view.fov = P.fov;
    seen(P, (cx / view.w) * 2 - 1, 1 - (cy / view.h) * 2, d, T.group.position);
    view.fov = keep;
    T.group.quaternion.copy(P.q);
    T.m.rotation.z = bulb ? 0 : -Math.PI / 2;
    if (bulb) sized(T.m, 13 * u, 13 * u, 13 * u);
    else sized(T.m, h * u, 0.2 * 21 * u, 21 * u);
    const U = T.m.userData.U;
    U.uGhost.value = 1 - T.on;
    U.uLit.value = T.on * (bulb ? 0.85 + 0.15 * Math.sin(clock.value * 2.1 + (T.name === 'bulb' ? 2 : 0)) : 0.8);
    va.set(-60 * u, 50 * u, 110 * u).applyQuaternion(P.q).add(T.group.position);
    lampOf(U, 1, va, vb.copy(WORK).multiplyScalar(1.4), 220 * u);
    if (T.line) {
      const G = T.line.userData.U, t = (clock.value % 2.4) / 2.4;
      T.line.rotation.z = -Math.PI / 2;
      T.line.position.z = 0.2 * u;
      G.uHalf.value.set((h / 2 - 1) * u, 0.060 * 21 * u);
      G.uUnit.value = u;
      G.uOn.value = T.on;
      G.uB.value = smooth(clamp01(t / 0.6));
      G.uA.value = smooth(clamp01((t - 0.45) / 0.55));
    }
  }

  // The worlds' marks: a frame that closes on each, or, for one out of sight, a pointer at the
  // edge of the screen; and the sight of who flies by hand. Where they are is the flight's
  // to say (flight.js, hud): { mx, my, s: px, out, ang, is, hide, i }.
  let sights = null; // { marked, sight, root, list: [{ o, frame, dart, on, k }], aims }
  function mark(what) { sights = what; if (bits) markUp(); }
  function markUp() {
    if (!sights || sights.list) return;
    const add = (name, base) => { const m = bit(name, base); m.visible = false; space.deck.add(m); return m; };
    const vee = chevron(), dart = () => {
      const m = new THREE.Mesh(vee, kit.hull(1, { uHalf: { value: new THREE.Vector2(0.5, 0.5) }, uBase: { value: new THREE.Vector2(0.5, 0.5) }, uUnit: { value: 1 } }, { SLATE: 1 }));
      m.frustumCulled = m.visible = false;
      m.userData.U = m.material.uniforms;
      space.deck.add(m);
      return m;
    };
    sights.list = sights.marked.map((o) => ({ o, frame: add('ret', [2, 2]), dart: dart(), on: 0, k: 0, out: 0 }));
    // (the way to where the story goes on: three of them, that light up one after the other)
    sights.next = [0, 1, 2].map(dart);
    sights.aims = [{ m: add('aimi', [0.5, 0.5]), on: 0 }];
  }
  // What points to something out of sight: a chevron of graphite in a rim of bare metal, with a
  // line of light let into it. (1 high, to the right; built lying down, as the others are)
  function chevron() {
    const { add, whole } = pieces(() => 240), vee = (h, w, thick) => {
      const s = new THREE.Shape(), x = -0.20;
      [[x, h], [x + w, h], [x + w + thick, 0], [x + w, -h], [x, -h], [x + thick, 0]].forEach(([p, q], i) => (i ? s.lineTo(p, q) : s.moveTo(p, q)));
      s.closePath();
      return s;
    };
    const solid = (s, deep, z, b) => new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2 }).translate(0, 0, z).rotateX(-Math.PI / 2);
    add(solid(vee(0.44, 0.17, 0.32), 0.06, -0.10, 0.045), 2, 7);
    add(solid(vee(0.41, 0.145, 0.30), 0.05, 0.02, 0.030), 1, 4);
    add(solid(vee(0.335, 0.045, 0.245), 0.02, 0.095, 0.010).translate(0.055, 0, 0), 4, 6);
    return whole();
  }
  function stepMarks(dt, C) {
    if (!sights || !sights.list) return false;
    const live = C.marks, P = C.lens, d = 29.2, u = (2 * d * th(P.fov)) / view.h, t = clock.value;
    sights.root.classList.toggle('is-thing', true);
    const at = live ? boxOf(sights.root) : null, keep = view.fov;
    let any = false;
    const stand1 = (m, x, y, turn, on, lit, hot, foe = false) => {
      view.fov = P.fov;
      seen(P, ((at.left + x) / view.w) * 2 - 1, 1 - ((at.top + y) / view.h) * 2, d, m.position);
      view.fov = keep;
      m.quaternion.copy(P.q).multiply(qa.setFromEuler(eul.set(0.10 * Math.sin(t * 0.8 + x), 0.12 * Math.sin(t * 0.6 + y), turn, 'XYZ')));
      const U = m.userData.U;
      U.uGhost.value = 1 - on;
      U.uLit.value = lit;
      U.uHot.value = hot;
      U.uFoe.value.x = foe ? 1 : 0;
      va.set(-90 * u, 110 * u, 160 * u).applyQuaternion(P.q).add(m.position);
      lampOf(U, 1, va, vb.copy(WORK).multiplyScalar(1.5), 420 * u);
      any = true;
    };
    const call1 = 0.5 + 0.5 * Math.sin(t * 2.1); // (where the story goes on: it breathes)
    let led = false;
    for (const M of sights.list) {
      const o = M.o, show = live && !o.hide && !(o.out && o.crowd) && o.mx !== undefined;
      M.on += ((show ? 1 : 0) - M.on) * damp(show ? 9 : 16, dt);
      // (it closes on the world it has come to)
      M.k += ((o.is ? 1 : 0) - M.k) * damp(6, dt);
      const vis = show && M.on > 0.01;
      M.frame.visible = vis && !o.out;
      M.dart.visible = vis && !!o.out;
      if (!vis) continue;
      const lit = 0.16 + 0.84 * M.k;
      if (o.out) {
        const quiet = o.aside || o.dim, w = quiet ? 21 : 27;
        if (o.next) {
          led = true;
          M.dart.visible = false;
          const run = (t * 0.85) % 1;
          sights.next.forEach((m, i) => {
            // (each lights as the run of it comes by, and cools)
            const p = (run - i * 0.17 + 1) % 1, beat = Math.exp(-p * 4.2) * clamp01(p * 14), off = (i - 1) * 15 + 2.6 * beat, w1 = 29 + 1.5 * i;
            m.visible = true;
            stand1(m, o.mx + Math.cos(o.ang) * off, o.my + Math.sin(o.ang) * off, -o.ang, M.on, 0.50 + 0.85 * beat, 0.30 * beat);
            sized(m, w1 * u, w1 * u, w1 * u);
          });
          continue;
        }
        stand1(M.dart, o.mx, o.my, -o.ang, M.on * (quiet ? 0.75 : 1), quiet ? 0.16 : 0.60, o.foe ? 0.3 : 0, o.foe);
        sized(M.dart, w * u, w * u, w * u);
        continue;
      }
      const gate = o.i === -1, open = 1 + 0.45 * (1 - M.on) + 0.10 * Math.sin(Math.PI * M.k), s = o.s * open * (gate ? 0.80 : 1);
      stand1(M.frame, o.mx, o.my, (gate ? Math.PI / 4 : 0) + 0.5 * (1 - M.on), M.on * (o.aside ? 0.5 : 0.80 + 0.20 * M.k), o.next ? 0.62 + 0.30 * call1 : o.aside ? 0.06 : gate || o.foe ? 0.7 : lit, o.next ? 0.10 : 0.5 * M.k, o.foe);
      const unit = Math.min(s * 0.48, o.next ? 28 : o.aside ? 13 : mix(17, 34, M.k));
      sized(M.frame, s * u, s * u, unit * u);
    }
    if (!led) for (const m of sights.next) m.visible = false;
    sights.aims.forEach((A) => {
      const p = sights.sight.at, show = live && sights.sight.k && p;
      A.on += ((show ? 1 : 0) - A.on) * damp(8, dt);
      A.m.visible = !!show && A.on > 0.01;
      if (!A.m.visible) return;
      // (on what is about to be shot at it is as large as that, and lit)
      const fit = sights.sight.fit || 0, lock = clamp01(fit / 30);
      const my = sights.sight.mine || 0, w = Math.max(19 + 9 * my, fit) * (1 + 0.6 * (1 - A.on));
      stand1(A.m, p[0], p[1], 0.5 * t * lock, A.on, 0.9 + 0.1 * my, Math.max(0.3 + 0.9 * lock, 0.75 * my));
      sized(A.m, w * u, w * u, w * u);
    });
    return any;
  }

  // The lines, lamps and gauges of a slate's page, each where that has it: a seam between
  // two parts of it, a lamp by a layer, a cell for each level reached, a bulb.
  // → [{ name, x, y, w, h (px, from its corner), u: its unit, up: upright, lit: () => 0..1 }]
  function inlays(S, host) {
    const out = [], all = (sel) => [...S.el.querySelectorAll(sel)].filter((n) => n.offsetWidth);
    const seam = (b, y, lit) => out.push({ name: 'seam', x: b.x, y, w: b.w, h: 2.3, u: 33, lit: () => lit });
    const bulb = (x, y, d, lit, name = 'bulb') => out.push({ name, x: x - d / 2, y: y - d / 2, w: d, h: d, u: d, lit });
    const by = (sel, d, lit) => all(sel).forEach((n, i) => { const b = placeOf(n, host); bulb(b.x + b.w / 2, b.y + b.h / 2, d, () => lit(i)); });
    if (S.kind === 'year') all('.tl-span').forEach((n) => { const b = placeOf(n, host); seam(b, b.y + b.h - 0.5, 0.10); });
    if (S.kind === 'phase') all('.phase-row.is-human').forEach((n) => { const b = placeOf(n, host); seam(b, b.y + 0.5, 0.30); });
    if (S.kind === 'level') {
      all('.level-gate').forEach((n) => { const b = placeOf(n, host); seam(b, b.y + 0.5, 0.30); });
      all('.level-cells').forEach((n) => {
        const b = placeOf(n, host), w = b.w / 4;
        for (let i = 0; i < 4; i++) out.push({ name: 'cell', x: b.x + w * i + 1.4, y: b.y, w: w - 2.8, h: b.h, u: b.h, lit: () => (i <= S.i ? 0.62 + 0.38 * S.hot : 0.03) });
      });
    }
    if (S.kind === 'layers') all('.layers').forEach((n) => { const b = placeOf(n, host), v = placeOf(S.el.querySelector('.beat-title'), host); seam({ x: b.x, w: b.w }, (v.y + v.h + b.y) / 2, 0.30); });
    if (S.kind === 'layers') all('.layer').forEach((n, i) => {
      const b = placeOf(n, host), v = getComputedStyle(n, '::before'), a = parseFloat(v.top) || 14, z = parseFloat(v.bottom) || 14;
      const L = { k: 0 };
      out.push({ name: n.classList.contains('is-human') ? 'lamp' : 'lampt', x: b.x - 0.5, y: b.y + a, w: 4, h: b.h - a - z, u: 21, up: true, lit: (dt) => { L.k += ((n.classList.contains('is-on') ? 1 : 0) - L.k) * damp(8, dt); return 0.13 + 0.87 * L.k; } });
      if (i) seam({ x: b.x, w: b.w }, b.y + 0.5, 0.05);
    });
    if (S.kind === 'hero') {
      all('.legend-dot').forEach((n) => { const b = placeOf(n, host), teal = n.classList.contains('is-teal'); bulb(b.x + b.w / 2, b.y + b.h / 2, 13, () => 0.85 + 0.15 * Math.sin(clock.value * 2.1 + (teal ? 0 : 2)), teal ? 'bulbt' : 'bulb'); });
      all('.hero-actions').forEach((n) => { const b = placeOf(n, host), v = placeOf(S.el.querySelector('.hero-copy'), host); seam({ x: b.x, w: host.offsetWidth - b.x * 2 }, (v.y + v.h + b.y - 7) / 2, 0.16); }); // (the ring of a key is that much over it)
    }
    if (S.kind === 'vision') all('.beat-copy').forEach((n) => { const b = placeOf(n, host), v = placeOf(S.el.querySelector('.beat-lead'), host); seam({ x: b.x, w: host.offsetWidth - b.x * 2 }, (v.y + v.h + b.y) / 2, 0.16); });
    if (S.kind === 'head') all('.help').forEach((n) => { const b = placeOf(n, host); out.push({ name: 'lamp', x: b.x - 1.5, y: b.y + 1, w: 4, h: b.h - 2, u: 21, up: true, lit: () => 0.8 }); });
    if (S.kind === 'seat') all('.seat-panel').forEach((n) => { const b = placeOf(n, host), v = placeOf(S.el.querySelector('.seats'), host); seam({ x: b.x, w: host.offsetWidth - b.x * 2 }, (v.y + v.h + b.y) / 2 + 3, 0.16); });
    if (S.kind === 'info') all('.contact-copy').forEach((n) => { const b = placeOf(n, host), v = placeOf(S.el.querySelector('.contact-title'), host); seam({ x: b.x, w: host.offsetWidth - b.x * 2 }, (v.y + v.h + b.y) / 2, 0.16); });
    if (S.kind === 'form') {
      all('.terminal-bar').forEach((n) => { const b = placeOf(n, host); seam({ x: b.x + 14, w: b.w - 28 }, b.y + b.h - 0.5, 0.10); });
      by('.terminal-dots i', 11, (i) => (i ? 0.05 : 0.55));
      by('.terminal-link i', 11, () => 0.75 + 0.25 * Math.sin(clock.value * 2.6));
    }
    if (S.kind === 'sheet') all('.detail-metrics li').forEach((n) => { const b = placeOf(n, host), v = getComputedStyle(n, '::before'); bulb(b.x + 3.5, b.y + (parseFloat(v.top) || 9) + 3.5, 11, () => 0.8); });
    return out;
  }

  // What is set into a slate: a plate under each tag, the years of a stage as a groove, and
  // its inlays. They go with it, turned as it is.
  function setIn(S, dt) {
    if (!bits || S.kind === 'case' || S.kind === 'gift' || S.kind === 'dock' || S.kind === 'proof' || S.kind === 'film') return;
    const host = going && S.card ? S.card : S.el;
    S.set = S.set || { chips: [], sign: '', bar: null, w: 0, h: 0 };
    const Q = S.set, u = S.px;
    if (Q.sign && S.w > 1 && S.h > 1 && (Math.abs(S.w - Q.w) > 1.5 || Math.abs(S.h - Q.h) > 1.5)) Q.sign = '';
    if (!Q.sign) {
      const els = [...S.el.querySelectorAll('.tags li')];
      Q.w = host.offsetWidth;
      Q.h = host.offsetHeight;
      if (!Q.w) return;
      Q.sign = `${Q.w} ${Q.h} ${els.length}`;
      Q.at = els.map((el) => placeOf(el, host));
      while (Q.chips.length < els.length) { const m = bit('chip', [2, 0.5]); S.group.add(m); Q.chips.push(m); }
      const track = S.el.querySelector('.tl-span-track');
      if (track) {
        Q.track = placeOf(track, host);
        const card = track.closest('.tl-card') || S.el, v = getComputedStyle(card), n = (k) => parseFloat(v.getPropertyValue(k)) / 13;
        Q.span = [n('--from'), n('--to')];
        if (!Q.bar) { Q.bar = bit('beam', [2, 0.1]); Q.line = groove(); S.group.add(Q.bar, Q.line); }
      }
      // (another of its lines may be in the place of one that has gone)
      const want = inlays(S, host), had = Q.inlays || [];
      Q.inlays = want.map((o) => { const j = had.findIndex((q) => q && q.name === o.name), m = j < 0 ? bit(o.name, BASE[o.name]) : had[j].m; if (j < 0) S.group.add(m); else had[j] = null; return { ...o, m }; });
      had.forEach((q) => { if (q) { S.group.remove(q.m); q.m.material.dispose(); } });
      S.el.classList.add('is-set');
    }
    const k = S.on * S.text, W = Q.w, H = Q.h;
    const put = (m, b, z) => m.position.set((b.x + b.w / 2 - W / 2) * u, (H / 2 - b.y - b.h / 2) * u, z * u);
    va.set(-0.3 * W * u, 0.1 * H * u, 150 * u).applyQuaternion(S.q).add(S.p);
    vb.copy(WORK).multiplyScalar(1.1);
    const light = (m) => { const U = m.userData.U; lampOf(U, 1, va, vb, W * 0.9 * u); U.uGhost.value = 1 - k; U.uLit.value = 0.35 + 0.5 * S.hot; };
    Q.chips.forEach((m, i) => {
      const b = Q.at[i];
      m.visible = !!b && k > 0.02;
      if (!m.visible) return;
      put(m, b, 0.7);
      sized(m, (b.w - 2) * u, (b.h - 2) * u, 24 * u);
      light(m);
    });
    for (const q of Q.inlays) {
      q.m.visible = k > 0.02;
      if (!q.m.visible) continue;
      put(q.m, q, 0.7);
      q.m.rotation.z = q.up ? -Math.PI / 2 : 0;
      sized(q.m, (q.up ? q.h : q.w) * u, (q.up ? q.w : q.h) * u, q.u * u);
      light(q.m);
      q.m.userData.U.uLit.value = q.lit(dt) * k;
      q.m.userData.U.uHot.value = 0.35 * S.hot;
    }
    if (Q.bar) {
      Q.bar.visible = Q.line.visible = k > 0.02;
      if (Q.bar.visible) {
        const g = 24;
        put(Q.bar, Q.track, 0.7);
        put(Q.line, Q.track, 1.0);
        sized(Q.bar, Q.track.w * u, 0.2 * g * u, g * u);
        light(Q.bar);
        const U = Q.line.userData.U;
        U.uHalf.value.set((Q.track.w / 2 - 3) * u, 0.060 * g * u);
        U.uUnit.value = u;
        U.uOn.value = k;
        // (lit along its own years as its card comes)
        U.uA.value = Q.span[0];
        U.uB.value = mix(Q.span[0], Q.span[1], smooth(S.hot));
      }
    }
  }

  // ---------- small models ----------
  // Over each of the three things he brings, a small model of it, standing on its panel's
  // edge: the three gates, the five decks, the agents about their work.
  const minis = [null, null, null];
  const MINI = ['gate', 'decks', 'drone'];
  async function bringMini(i) {
    minis[i] = { group: new THREE.Group(), parts: [], on: 0 };
    try {
      const m = minis[i], proto = await kit.load(MINI[i]);
      const U = kit.hull(proto.k, {}, { DECKED: 1 }), piece = (n, at, k = 1) => {
        const g = new THREE.Group(), q = new THREE.Mesh(n.geo, U);
        q.scale.setScalar(proto.k);
        g.add(q);
        g.position.copy(at);
        g.scale.setScalar(k);
        m.group.add(g);
        m.parts.push(g);
        return g;
      };
      m.U = U.uniforms;
      if (i === 0) for (let k = 0; k < 3; k++) {
        const g = new THREE.Group();
        for (const n of proto.nodes) if (!/^leaf/.test(n.name)) { const q = new THREE.Mesh(n.geo, U); q.scale.setScalar(proto.k); q.position.copy(n.at); g.add(q); }
        g.position.set((k - 1) * 1.18, 0, 0);
        g.scale.setScalar(0.20);
        m.group.add(g);
        m.parts.push(g);
      }
      if (i === 1) for (let k = 0; k < 5; k++) piece(proto.nodes.find((n) => n.name === `d${k}`), new V3(0, (k - 2) * 0.36, 0), 0.17);
      if (i === 2) for (let k = 0; k < 5; k++) piece(proto.nodes[0], new V3(), [1.15, 0.70, 0.62, 0.70, 0.58][k]);
      m.group.visible = false;
      space.deck.add(m.group);
      m.ready = true;
    } catch (e) { console.warn('[space] mini', e); }
  }
  function stepMini(S, dt) {
    if (S.on > 0.004 && !minis[S.i]) bringMini(S.i);
    const m = minis[S.i];
    if (!m || !m.ready) return;
    m.group.visible = S.group.visible;
    if (!m.group.visible) return;
    const t = clock.value, tall = slim(), u = S.px, size = (tall ? 17 : 29) * u; // (half its height)
    // (over the right end of its panel's upper edge)
    m.group.position.set((S.w / 2 - (tall ? [40, 22, 36] : [74, 42, 66])[S.i]) * u, (S.h / 2 + (tall ? 14 : 22)) * u, 1.1 * size).applyQuaternion(S.q).add(S.p);
    m.group.quaternion.copy(S.q).multiply(qa.setFromEuler(eul.set(S.i === 1 ? 0.42 : 0.22, S.i === 0 ? -0.5 : 0.25 * Math.sin(t * 0.3), 0, 'XYZ')));
    m.group.scale.setScalar(size);
    m.parts.forEach((g, k) => {
      if (S.i === 0) { g.rotation.set(Math.PI / 2, 0, 0); g.rotateY(t * 0.25 * (k % 2 ? -1 : 1)); g.position.y = 0.05 * Math.sin(t * 0.9 + k * 1.3); }
      if (S.i === 1) { g.rotation.y = t * 0.18; g.position.y = (k - 2) * (0.36 + 0.05 * Math.sin(t * 0.7)); }
      if (S.i === 2) {
        const a = t * (0.5 + 0.09 * k) + k * 1.9, r = k ? 1.25 : 0;
        g.position.set(Math.cos(a) * r, 0.45 * Math.sin(a * 1.0 + k) * (k ? 1 : 0.25), Math.sin(a) * r * 0.6);
        g.rotation.set(0.1 * Math.sin(t + k), k ? -a : 0.5 * Math.sin(t * 0.4), 0);
      }
    });
    m.U.uGhost.value = 1 - S.on;
    m.U.uHot.value = 0.5;
    va.set(-1.6, 2.2, 2.6).multiplyScalar(size).applyQuaternion(S.q).add(m.group.position);
    lampOf(m.U, 1, va, vb.copy(WORK).multiplyScalar(2.2), 5 * size);
  }

  // What the guide has just been given (flight-relics.js), turning in the hollow of its card.
  let gifts = null;
  function stepGift(S, C) {
    if (!gifts) {
      if (S.on < 0.004) return;
      gifts = { all: [], core: [], was: 0 };
      kit.load('relic').then((proto) => {
        gifts.all = [0, 1, 2, 3, 4].map((i) => {
          const m = new THREE.Mesh(proto.nodes.find((n) => n.name === `h${i}`).geo, kit.hull(proto.k, {}, { DECKED: 1 }));
          m.frustumCulled = m.visible = false;
          m.userData.k = proto.k;
          space.deck.add(m);
          return m;
        });
        // (and what the weather had in its middle: flight-hearts.js)
        gifts.core = ['neural', 'wings', 'gen'].map((n) => {
          const m = new THREE.Mesh(heartGeometry(n, low), kit.hull(1, {}, { DECKED: 1 }));
          m.frustumCulled = m.visible = false;
          m.userData.k = 1;
          space.deck.add(m);
          return m;
        });
        // (and the core of its chest: flight-nova.js)
        const m = new THREE.Mesh(coreGeometry(low), kit.hull(1, {}, { DECKED: 1 }));
        m.frustumCulled = m.visible = false;
        space.deck.add(m);
        gifts.heart = m;
      }).catch((e) => console.warn('[space] gift', e));
    }
    // (all nine of them, in their order: one after the other)
    if (C.gift >= 0) gifts.was = C.gift === 4.5 ? [4, 0, 3, 7, 6, 1, 2, 5, 10][Math.floor(clock.value / 0.8) % 9] : C.gift;
    gifts.all.forEach((m, i) => {
      m.visible = i === gifts.was && S.group.visible;
      if (!m.visible) return;
      const u = S.px, t = clock.value, size = 27 * u, U = m.material.uniforms;
      m.position.set((-S.w / 2 + (view.tall ? 49 : 58)) * u, 0, 0.55 * size).applyQuaternion(S.q).add(S.p);
      m.quaternion.copy(S.q).multiply(qa.setFromEuler(eul.set(0.18, 0.5 * Math.sin(t * 1.1) + 1.1 * (1 - S.on), 0, 'XYZ')));
      m.scale.setScalar(size * 1.7 * m.userData.k * (0.6 + 0.4 * S.on));
      U.uGhost.value = 1 - S.on;
      U.uHot.value = 0.12 + 0.12 * Math.sin(t * 2.4);
      va.set(-1.6, 2.2, 2.6).multiplyScalar(size).applyQuaternion(S.q).add(m.position);
      lampOf(U, 1, va, vb.copy(WORK).multiplyScalar(2.0), 6 * size);
    });
    gifts.core.forEach((m, i) => {
      m.visible = gifts.was === 5 + i && S.group.visible;
      if (!m.visible) return;
      const u = S.px, t = clock.value, size = 21 * u, U = m.material.uniforms;
      m.position.set((-S.w / 2 + (view.tall ? 49 : 58)) * u, 0, 0.55 * size).applyQuaternion(S.q).add(S.p);
      m.quaternion.copy(S.q).multiply(qa.setFromEuler(i === 1 ? eul.set(0.18, 0.6 * Math.sin(t * 1.1) + 1.1 * (1 - S.on), 0, 'XYZ') : eul.set(0.42, t * 0.7, 0.12, 'XYZ')));
      m.scale.setScalar(size * (i === 1 ? 1.12 : i === 2 ? 1.0 : 1.02) * (0.6 + 0.4 * S.on));
      U.uGhost.value = 1 - S.on;
      U.uHot.value = 0.12 + 0.12 * Math.sin(t * 2.4);
      va.set(-1.6, 2.2, 2.6).multiplyScalar(size).applyQuaternion(S.q).add(m.position);
      lampOf(U, 1, va, vb.copy(WORK).multiplyScalar(2.0), 6 * size);
    });
    const H = gifts.heart;
    if (H) {
      H.visible = gifts.was === 10 && S.group.visible;
      if (!H.visible) return;
      const u = S.px, t = clock.value, size = 27 * u, U = H.material.uniforms;
      H.position.set((-S.w / 2 + (view.tall ? 49 : 58)) * u, 0, 0.55 * size).applyQuaternion(S.q).add(S.p);
      H.quaternion.copy(S.q).multiply(qa.setFromEuler(eul.set(0.22, 0.55 * Math.sin(t * 0.9) + 1.1 * (1 - S.on), t * 0.4, 'XYZ')));
      H.scale.setScalar(size * 0.98 * (0.6 + 0.4 * S.on));
      U.uGhost.value = 1 - S.on;
      U.uHot.value = 0.35 + 0.25 * Math.sin(t * 2.4);
      va.set(-1.6, 2.2, 2.6).multiplyScalar(size).applyQuaternion(S.q).add(H.position);
      lampOf(U, 1, va, vb.copy(WORK).multiplyScalar(2.0), 6 * size);
    }
  }

  // ---------------------------------------------------------------------------
  // 0 · the pad it sets off from
  // ---------------------------------------------------------------------------
  // (its own up is the planet's: `tip` of it is seen from above)
  const TIP = 0.40; // (the pad's own)
  const lie = (o, P, tip, spin = 0) => o.group.quaternion.copy(P.q).multiply(qa.setFromEuler(eul.set(tip, spin, 0, 'XYZ')));
  thing('pad', [-1, 0.95], (o, T) => {
    voyage.pose(0, P0);
    // (on a phone, in the corner where the guide stands)
    // (and on one on its side too: clear of the words)
    padAt(P0, o.group.position);
    lie(o, P0, TIP, 0.7);
    o.group.scale.setScalar(view.tall ? 0.72 : going ? 1.35 : 2.0);
    ball(o, T);
    T.top = o.group.position.clone();
    T.d = 24;
    raise(o, T);
  }, (o, t, dt, T) => {
    const W = T.tower;
    if (W && W.group.visible) {
      const gone = clamp01((W.gone || 0) + (ctx.aside ? dt : -dt) / 1.5);
      if (gone !== (W.gone || 0)) {
        W.gone = gone;
        goRound(o, T);
        T.ball.c.copy(W.foot).addScaledVector(mast.up, mast.k * (W.top + 2) * 0.4).lerp(T.c, 0.42);
        T.cast = shadowT < 0.032;
      }
      // its lift: up, a while there, down again
      const w = (t / 34) % 1, u = ramp(w, 0.06, 0.40) - ramp(w, 0.56, 0.90);
      W.nodes.lift.position.set(0, mix(TOWER.foot + 0.48, W.top, u), TOWER.w + 0.32);
      va.set(-1.5, W.top * 0.72, 5.2).multiplyScalar(mast.k).applyQuaternion(W.q).add(W.foot);
      lampOf(W.U, 1, va, vb.copy(WORK).multiplyScalar(1.25), 11 * mast.k);
      lampOf(W.U, 2, T.c, vb.set(1.0, 0.55, 0.22).multiplyScalar(1.5), T.r * 0.8);
      W.U.uHot.value = 0.25;
    }
    // (lit by the jets over it)
    va.set(0, 1, 0).applyQuaternion(o.group.quaternion).multiplyScalar(1.6).add(T.c);
    lampOf(o.U, 1, va, vb.set(1.0, 0.55, 0.22).multiplyScalar(2.2 + 0.5 * Math.sin(t * 23) * Math.sin(t * 7.3)), T.r * 0.7);
  }, { still: true, and: () => (view.tall || going ? '' : 'torre'), made: (o, T, more) => {
    if (!more) return;
    T.tower = kit.make(more);
    T.tower.bays = [];
    o.group.add(T.tower.group);
    o.all.push(...T.tower.all);
  } });

  // ---------------------------------------------------------------------------
  // 6 to 10 · AI Governada
  // ---------------------------------------------------------------------------
  const B = Array.from({ length: 5 }, spot); // the camera at each of its beats
  // A gate's leaves, each swung open about the edge it hangs from.
  const HINGE = 2.44, axis = new V3(), piv = new V3();
  function leaves(o, open) {
    for (let k = 0; k < 6; k++) {
      const n = o.nodes[`leaf${k}`], a = (TAU * k) / 6;
      axis.set(Math.sin(a), 0, Math.cos(a));
      piv.set(Math.cos(a) * HINGE, 0, -Math.sin(a) * HINGE);
      n.quaternion.setFromAxisAngle(axis, 1.72 * smooth(open));
      n.position.copy(piv).applyQuaternion(n.quaternion).negate().add(piv);
    }
  }
  const Y = new V3(0, 1, 0);
  // the first beat: the great gate behind the guide, and the agents coming and going by it
  const G0 = { c: new V3(), n: new V3(), r: 1 };
  thing('gate', [5.45, 6.75], (o, T) => {
    const P = B[0];
    // (on a phone a little to the left: the key that takes off is up at the right)
    seen(P, view.tall ? -0.11 : 0.48, view.tall ? roomY(0, 0.34) + 0.03 : 0.02, 46, o.group.position);
    o.group.scale.setScalar(view.tall ? 2.72 * fits(0, 330, 0.5, 1.05) : 4.5 * clamp(view.w / view.h / 1.5, 0.8, 1)); // (clear of the screen beside it)
    o.group.quaternion.copy(P.q).multiply(qa.setFromEuler(eul.set(Math.PI / 2 - 0.12, 0, 0.30, 'YXZ')));
    ball(o, T);
    G0.c.copy(T.c);
    G0.n.copy(Y).applyQuaternion(o.group.quaternion);
    G0.r = o.group.scale.x;
  }, (o, t, dt, T) => {
    leaves(o, 1);
    o.group.rotateY(dt * 0.02);
    o.U.uHot.value = 0.35;
    T.cast = false;
  });

  // the second: the three gates on the agents' round, one for each phase
  const loop = { c: new V3(), x: new V3(), z: new V3(), r: 1, at: [], k: 1 };
  const TURN = [192, 88, -12].map((d) => (d * Math.PI) / 180); // (where each stands on it)
  const angleAt = (u) => { // (going round: from the first to the second to the third, and back to the first)
    const w = ((u % 1) + 1) % 1 * 3, i = Math.floor(w), a = TURN[i], b = i < 2 ? TURN[i + 1] : TURN[0] - TAU;
    return mix(a, b, w - i);
  };
  const onLoop = (u, out) => { const a = angleAt(u); return out.copy(loop.c).addScaledVector(loop.x, Math.cos(a) * loop.r).addScaledVector(loop.z, -Math.sin(a) * loop.r); };
  function layLoop() {
    const P = B[1];
    loop.k = view.tall ? fits(1, 250, 0.6, 1.25) : 1;
    seen(P, view.tall ? 0 : 0.47, view.tall ? roomY(1, 0.44) : 0.22, 40, loop.c);
    loop.r = view.tall ? 6.1 * loop.k : 10.4;
    loop.x.set(1, 0, 0).applyQuaternion(P.q);
    loop.z.set(0, -Math.sin(0.42), Math.cos(0.42)).applyQuaternion(P.q);
  }
  const gates = [0, 1, 2].map((i) => thing('gate', [6.4, 7.75], (o, T) => {
    onLoop(i / 3, o.group.position);
    onLoop(i / 3 + 0.004, va);
    va.sub(o.group.position).normalize();
    o.group.quaternion.setFromUnitVectors(Y, va);
    o.group.scale.setScalar(view.tall ? 0.78 * loop.k : 1.12);
    T.open = 0;
    T.yes = 0;
    ball(o, T);
  }, (o, t, dt, T) => {
    // an agent comes up, someone says yes, and it goes through
    let open = 0, yes = 0;
    for (let j = 0; j < 6; j++) {
      const w = (((work * 3 + j * 0.5) % 1) + 1.5) % 1 - 0.5; // (-0.5..0.5 of a leg: 0 at the gate)
      open = Math.max(open, ramp(w, -0.10, -0.03) * (1 - ramp(w, 0.12, 0.26)));
      yes = Math.max(yes, ramp(w, -0.20, -0.12) * (1 - ramp(w, 0.10, 0.3)));
    }
    T.open += (open - T.open) * damp(9, dt);
    T.yes += (yes - T.yes) * damp(7, dt);
    leaves(o, T.open);
    const now = ctx.phase === i ? 1 : 0;
    o.U.uHot.value += ((0.15 + 0.35 * T.yes + 0.75 * now) - o.U.uHot.value) * damp(4, dt);
    o.U.uLit.value = mix(0.35, 1, Math.max(now, ctx.phase > i ? 0.8 : 0.25));
  }));
  let work = 0; // how far round they are

  // the third: the platform's decks, one over the other, the one in focus drawn out
  const decks = { y: [], c: new V3(), size: 1, out: [0, 0, 0, 0, 0], x: new V3(), up: new V3(), z: new V3() };
  thing('decks', [7.4, 8.75], (o, T) => {
    const P = B[2], T1 = view.tall ? 0.5 : 0.34;
    o.group.position.set(0, 0, 0);
    decks.size = view.tall ? 1.18 * fits(2, 300, 0.4, 1.35) : 1.62;
    decks.q = P.q.clone().multiply(qa.setFromEuler(eul.set(T1, 0.42, 0, 'XYZ')));
    seen(P, view.tall ? 0.0 : 0.44, view.tall ? roomY(2, 0.40) : -0.02, 46, decks.c);
    decks.up.copy(Y).applyQuaternion(P.q);
    decks.x.set(1, 0, 0).applyQuaternion(P.q);
    decks.z.set(0, 0, 1).applyQuaternion(P.q);
    T.c.copy(decks.c);
    T.r = decks.size * 12;
    const gap = view.tall ? 2.3 * decks.size : 3.72;
    for (let i = 0; i < 5; i++) { const n = o.nodes[`d${i}`]; n.quaternion.copy(decks.q); n.scale.setScalar(decks.size); decks.y[i] = (i - 2) * gap; }
    if (!T.posts) { T.posts = [0, 1, 2, 3].map((i) => { if (!i) return o.nodes.spine; const g = new THREE.Group(), m = o.nodes.spine.userData.mesh; g.add(new THREE.Mesh(m.geometry, m.material)); g.children[0].scale.copy(m.scale); o.group.add(g); return g; }); }
    T.posts.forEach((g, i) => { g.quaternion.copy(decks.q); g.scale.set(decks.size, decks.size * (view.tall ? 1.28 : 1.6), decks.size); });
  }, (o, t, dt, T) => {
    for (let i = 0; i < 5; i++) {
      const n = o.nodes[`d${i}`], on = clamp01(1 - Math.abs(ctx.layer - i) * 1.25) * (Math.abs(ctx.b - 2) < 0.6 ? 1 : 0);
      decks.out[i] += (on - decks.out[i]) * damp(4, dt);
      const k = smooth(decks.out[i]);
      n.position.copy(decks.c).addScaledVector(decks.up, decks.y[i] + 0.12 * Math.sin(t * 0.7 + i)).addScaledVector(decks.x, -2.6 * k).addScaledVector(decks.z, 3.4 * k);
      n.userData.U.uHot.value = 1.1 * k;
      n.userData.U.uLit.value = 0.55 + 0.45 * k;
    }
    // (with the sun behind it, a work light on our side of it, high on the left)
    va.copy(decks.c).addScaledVector(decks.x, -9 * decks.size).addScaledVector(decks.up, 7 * decks.size).addScaledVector(decks.z, 13 * decks.size);
    for (const U of o.all) lampOf(U, 1, va, WORK, 26 * decks.size);
    T.posts.forEach((g, i) => { g.position.copy(decks.c).addScaledVector(decks.up, (decks.y[i] + decks.y[i + 1]) / 2); });
  }, { own: true });

  // the fourth: four places to stand, each higher up the road
  const isles = { at: [0, 1, 2, 3].map(() => new V3()), c: new V3(), step: new V3() };
  // (on a tall screen there is room for one: they come by, a step up each, with its card)
  const isleAt = (i, out) => out.copy(isles.at[i]).addScaledVector(isles.step, i - deal[3]);
  const R3 = 1.5; // (about how large they are)
  const deal = { 1: 0, 3: 0 }; // (which card of the beat is in front there, and on the way to the next)
  thing('levels', [8.4, 9.75], (o, T) => {
    const P = B[3];
    o.group.position.set(0, 0, 0);
    T.c.set(0, 0, 0);
    for (let i = 0; i < 4; i++) {
      const n = o.nodes[`l${i}`], R = levelSpot(i);
      n.scale.setScalar(R.size);
      seen(P, R.x, R.y, R.d, isles.at[i]);
      n.quaternion.copy(P.q).multiply(qa.setFromEuler(eul.set(0.20, (1.5 - i) * -0.10, 0, 'XYZ')));
      isles.at[i].addScaledVector(va.set(0, 1, 0).applyQuaternion(n.quaternion), 1.15 * R.size);
      T.c.addScaledVector(isles.at[i], 0.25);
    }
    isles.step.set(view.tall ? 1.24 * 44 * th() * (view.w / view.h) : 0, view.tall ? 2.4 : 0, view.tall ? -2 : 0).applyQuaternion(P.q);
    T.r = isles.at[0].distanceTo(isles.at[3]) * 0.5 + 9;
  }, (o, t, dt) => {
    for (let i = 0; i < 4; i++) {
      const n = o.nodes[`l${i}`], on = clamp01((ctx.road - ((i + 0.5) / 4 - 0.12)) / 0.1), now = clamp01(1 - Math.abs(ctx.road - (i + 0.5) / 4) / 0.12);
      n.position.copy(isleAt(i, va)).addScaledVector(vb.set(0, 1, 0).applyQuaternion(B[3].q), 0.10 * Math.sin(t * 0.6 + i * 1.7));
      const U = n.userData.U;
      U.uLit.value += ((0.22 + 0.78 * on) - U.uLit.value) * damp(3, dt);
      U.uHot.value += (0.9 * now - U.uHot.value) * damp(4, dt);
      va.set(-3, 7, 9).multiplyScalar(R3 * 0.8).applyQuaternion(B[3].q).add(n.position);
      lampOf(U, 1, va, vb.copy(WORK).multiplyScalar((1.2 + 1.0 * on) * (view.tall ? 1.3 : [2.6, 1.8, 1.2, 0.9][i])), 24 * R3); // (more of it where the text's shade is)
    }
  }, { own: true });

  // the fifth: the table, a chair for whoever asks
  let chair = 0;
  thing('table', [9.4, 10.9], (o, T) => {
    const P = B[4];
    seen(P, view.tall ? 0.0 : 0.48, view.tall ? roomY(4, 0.2) - 0.31 * roomH(4, 0.4) : -0.72, 30, o.group.position);
    lie(o, P, view.tall ? 0.42 : 0.36, 0.36);
    o.group.scale.setScalar(view.tall ? 0.84 * fits(4, 300, 0.6, 1.2) : 1.5);
    ball(o, T);
  }, (o, t, dt, T) => {
    for (let i = 0; i < 4; i++) {
      const n = o.nodes[`seat${i}`], U = n.userData.U, on = i === chair ? 1 : 0;
      U.uLit.value += ((on ? 1 : 0.12) - U.uLit.value) * damp(5, dt);
      U.uHot.value += (on * 1.5 - U.uHot.value) * damp(5, dt);
      n.userData.k = (n.userData.k || 0) + (on - (n.userData.k || 0)) * damp(4, dt);
      const h = n.userData.home; // (the one asked for is drawn out from it, for you)
      va.copy(h).setY(0).normalize();
      n.position.copy(h).addScaledVector(va, 0.42 * n.userData.k);
    }
    va.set(0, 2.2 * o.group.scale.x, 0).applyQuaternion(o.group.quaternion).add(T.c);
    for (const U of o.all) lampOf(U, 1, va, vb.set(1.0, 0.55, 0.22).multiplyScalar(1.7), T.r * 0.7);
  }, { own: true });

  // ---------------------------------------------------------------------------
  // 11 · the contact: the dish that sends what is written
  // ---------------------------------------------------------------------------
  let sent = 9; // seconds since something was
  const FAR = 6.5; // (as far off as it is large: the camera drifts by a planet's measure there)
  thing('dish', [10.25, 12], (o, T) => {
    voyage.pose(11, P0);
    // (between the last thing on that side and the foot of the page, as large as there is
    // room for, with the page all the way down; on a phone under the screen with the words, by
    // the ways to reach him)
    let y = 0.1, k = 0.5;
    if (view.tall) {
      if (held && groups.info) y = 1 - (2 * (groups.info[0].el.getBoundingClientRect().bottom - groups.info[0].el.closest('section').getBoundingClientRect().top + 25 + 0.137 * k * view.h)) / view.h;
    } else {
      const down = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      const end = held && groups.last ? groups.last.getBoundingClientRect().bottom - down + 38 : view.h;
      const foot = held && groups.foot ? groups.foot.getBoundingClientRect().top - down - 6 : view.h;
      k = Math.min(0.84, (foot - end) / (view.h * 0.324)); // (it is .137 h over where it stands, and .187 under)
      y = 1 - 2 * (end / view.h + 0.137 * k);
      if (k < 0.5) k = 1e-4;
    }
    seen(P0, view.tall ? 0.28 : -0.58, y, 60 * FAR, o.group.position);
    o.group.scale.setScalar(k * FAR);
    lie(o, P0, 0.12, 0.5);
    ball(o, T);
  }, (o, t, dt) => {
    sent += dt;
    const k = sent < 6 ? ramp(sent, 0, 0.9) * (1 - ramp(sent, 4.6, 6)) : 0;
    o.nodes.yoke.rotation.y = mix(0.35 * Math.sin(t * 0.11), -0.2, k);
    o.nodes.bowl.rotation.set(0, 0, 0);
    o.nodes.bowl.rotation.order = 'YXZ';
    o.nodes.bowl.rotation.y = o.nodes.yoke.rotation.y;
    o.nodes.bowl.rotation.x = 0.80 + 0.10 * Math.sin(t * 0.17) - 0.15 * k;
    o.U.uHot.value = 1.6 * k;
  });
  // what it sends: rings of light, going off along where it looks
  const wave = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: GLOW_VS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    fragmentShader: 'precision highp float; varying vec2 vUv; uniform float uK; uniform vec3 uC; void main() { float r = length(vUv * 2.0 - 1.0); float a = smoothstep(0.80, 0.90, r) * smoothstep(1.0, 0.92, r); gl_FragColor = vec4(uC * a * uK, 1.0); }',
    uniforms: { uK: { value: 0 }, uC: { value: AMBER.clone().multiplyScalar(2.2) } },
  }));
  const waves = [0, 1, 2, 3, 4].map(() => { const m = wave.clone(); m.material = wave.material.clone(); m.visible = false; m.renderOrder = 15; scene.add(m); return m; });
  function stepWaves() {
    const T = things.find((q) => q.name === 'dish'), o = T.o;
    waves.forEach((m, i) => {
      const w = (sent - 0.8 - i * 0.42) / 2.4;
      m.visible = !!o && T.on > 0 && w > 0 && w < 1;
      if (!m.visible) return;
      const n = o.nodes.bowl;
      n.getWorldQuaternion(m.quaternion).multiply(qa.setFromEuler(eul.set(Math.PI / 2, 0, 0)));
      va.set(0, 1, 0).applyQuaternion(n.getWorldQuaternion(qa));
      n.getWorldPosition(m.position).addScaledVector(va, (6 + 150 * w * w) * FAR);
      m.scale.setScalar(o.group.scale.x * (2 + 9 * w));
      m.material.uniforms.uK.value = Math.sin(Math.PI * w);
    });
  }

  // ---------------------------------------------------------------------------
  // Off the road, of no part of the page: the ship to come down on (flight-ship.js)
  // ---------------------------------------------------------------------------
  const vessel = createVessel({ thing, ball, lampOf, clock });

  // ---------- light that goes along ----------
  const rounds = flow(low ? 260 : 620, true, { wide: 0.75, speed: 0.045, turns: 9 });
  const climb = flow(low ? 240 : 560, false, { from: TEAL, into: AMBER, wide: 0.55, speed: 0.05, turns: 7 });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.55, 1, 48, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({ vertexShader: GLOW_VS, fragmentShader: `precision highp float;\n${BEAM_FS}`, uniforms: { uC: { value: AMBER.clone().multiplyScalar(0.16) }, uK: { value: 0 }, uTime: clock }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beam.visible = false;
  beam.renderOrder = 15;
  scene.add(beam);

  // ---------------------------------------------------------------------------
  // Where the page's cards stand
  // ---------------------------------------------------------------------------
  // each card's own place in its (pinned) stage, whatever turns it now
  function placeOf(el, stage) {
    let x = 0, y = 0, n = el;
    while (n && n !== stage) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  }
  // over which screen spot each level's place is: on the head of its card
  function levelSpot(i) {
    const S = levelSlates[i];
    if (view.tall || going || !S || !S.box) return { x: 0, y: view.tall ? roomY(3, 0.2) - 0.36 * roomH(3, 0.4) : 0, d: 44, size: view.tall ? 1.75 * fits(3, 230, 0.6, 1.2) : 1.5 };
    const b = S.box;
    return { x: ((b.x + b.w / 2) / view.w) * 2 - 1, y: 1 - ((b.y - 6) / view.h) * 2, d: 44, size: Math.min(1.75, ((b.w * 0.92) * ((2 * 44 * th()) / view.h)) / 6.4) };
  }
  let levelSlates = [];
  const groups = {}, spots = {};
  const roomY = (i, or) => (room[i] ? room[i].y : or), roomH = (i, or) => (room[i] ? (room[i].h / view.h) * 2 : or); // (that one in half heights)
  let held = false; // the page's cards are screens here
  // dom: { years, phases, levels, seat, form, cases, stage }: the page's cards
  // flow: the page runs on as it is, and what is of a card stands behind it wherever that is
  let going = false;
  const slim = () => view.tall || going;
  const inTurn = (S) => S.kind === 'phase' || S.kind === 'level'; // (on a tall screen they come one at a time)
  function furnish(dom) {
    held = true;
    going = !!dom.flow;
    for (const S of slates) if (S.set) S.set.sign = '';
    if (groups.years) return;
    groups.layers = [slate(dom.layers, { kind: 'layers', i: 0, beat: 2, unit: 70 })];
    groups.beats = dom.beats;
    groups.bar = dom.bar;
    groups.head = dom.head;
    groups.hero = [slate(dom.hero, { kind: 'hero', i: 0, unit: 92 })];
    groups.vision = [slate(dom.vision, { kind: 'vision', i: 0, beat: 0, unit: 78 })];
    groups.info = [slate(dom.info, { kind: 'info', i: 0, unit: 78 })];
    groups.years = dom.years.map((el, i) => slate(el, { kind: 'year', i, card: el.querySelector('.tl-card') }));
    groups.phases = dom.phases.map((el, i) => slate(el, { kind: 'phase', i, beat: 1, unit: 62 }));
    groups.levels = levelSlates = dom.levels.map((el, i) => slate(el, { kind: 'level', i, beat: 3, unit: 58 }));
    groups.seat = [slate(dom.seat, { kind: 'seat', i: 0, beat: 4, unit: 74 })];
    // (what a part of the area is called, where its cards are screens of their own)
    groups.heads = dom.heads.flatMap((el, beat) => (el ? [slate(el, { kind: 'head', i: 0, beat, unit: 66 })] : []));
    groups.form = [slate(dom.form, { kind: 'form', i: 0, unit: 84 })];
    groups.cases = dom.cases.map((el, i) => slate(el, { kind: 'case', i, unit: 76 }));
    if (dom.gift) groups.gift = slate(dom.gift, { kind: 'gift', i: 0, unit: 66, d: 28.6 });
    if (dom.dock) groups.dock = slate(dom.dock, { kind: 'dock', i: 0, unit: 72, d: 28.6 });
    groups.proof = dom.proof.map((el, i) => slate(el, { kind: 'proof', i, unit: 40 }));
    // the scenes: a video in its frame, what there is to read by it, and the key that shuts it
    for (const d of dom.scenes) {
      const D = { el: d, since: 0, open: () => d.open && !d.classList.contains('is-closing') };
      scenes.push(D);
      d.querySelectorAll('.video-frame').forEach((el) => slate(el, { kind: 'film', i: 0, unit: 84, D, d: 26 }));
      d.querySelectorAll('.detail-info').forEach((el) => slate(el, { kind: 'sheet', i: 0, unit: 80, D, d: 26 }));
      d.querySelectorAll('.close-btn').forEach((el) => key(el, 'key', () => (D.since > 0.35 ? 1 : 0), { d: 24.4, unit: 40 }));
      deck.shades.push({ el: d, kinds: [7, 7], when: D.open, kind: 7, k: 0, box: new THREE.Vector4() });
    }
    // the question on the way in, with sound or without: a console before the empty pad
    if (dom.gate && !dom.gate.hidden) {
      const el = dom.gate, D = { el, since: 0, open: () => !el.hidden && !el.classList.contains('is-leaving') && ((door && door.up) || !document.documentElement.classList.contains('gate-ready')) }; // (waited for too long, it is the page's own to the end: sound.js)
      scenes.push(D);
      door = { el, D, S: slate(el.querySelector('.gate-panel'), { kind: 'door', i: 0, unit: 84, D, d: 27 }) };
      door.keys = [...el.querySelectorAll('.btn')].map((b) => key(b, 'key', () => (D.since > 0.2 ? 1 : 0), { d: 25.6, lit: b.classList.contains('btn-amber') }));
      deck.shades.push((door.shade = { el, kinds: [7, 7], when: D.open, kind: 7, k: 0, box: new THREE.Vector4() }));
    }
    groups.stage = dom.stage;
    groups.rail = dom.rail;
    groups.last = dom.last;
    groups.foot = dom.foot;
    deck.shades.push(...dom.shades.map(([el, kinds, when]) => ({ el, kinds, when, kind: 0, k: 0, box: new THREE.Vector4() })));
    // the keys, each there with what it is part of
    // (the last beat goes up with the page, as it is)
    const beat = (i) => (C) => (going || C.s > 5.5 && C.s < 11.2 ? (going ? 1 : 1 - ramp(Math.abs(C.b - i), 0.1, 0.6)) : 0);
    Object.assign(spots, { hero: (C) => ((going || C.s < 0.97) && !C.aside && !(door && door.D.open()) ? 1 : 0), vision: beat(0), seat: beat(4), contact: (C) => (!typing && (going || C.s > 10.05) ? 1 : 0), story: (C) => (C.s > 0.02 && C.s < 4.9 ? 1 : 0), years: (C) => (going && !C.aside ? 1 : 0), orbit: (C) => (C.s > 5.55 && C.s < 11.2 ? 1 : 0) });
    spots.work = (C) => (!C.tour && C.s > 4.6 && C.s < 5.36 && groups.work.matches('.is-live.is-pinned:not(.is-away)') && !(C.free && (view.tall || view.w <= 1024)) ? 1 - ramp(C.s - 5, 0.02, 0.34) : 0); // (in a narrow window their row is the help's, in the air: see style.css, .is-flying .flight-bar)
    groups.work = dom.work;
    // (and the ship's own: to fly it, to come down; they go with no part of the page)
    Object.assign(spots, { ship: (C) => C.keys, help: (C) => C.help, offer: (C) => C.offer, dock: (C) => ramp(C.dock, 0.5, 1) });
    for (const [el, at, opt] of dom.keys) key(el, 'key', spots[at], { ...opt, host: [groups.hero[0], groups.vision[0], groups.seat[0]].find((S) => S.el.contains(el)) || null, own: at === 'ship' || at === 'offer' || at === 'dock' || at === 'work' });
    // (the worlds' numbers, small ones: the lit one is where the ship is)
    for (const el of dom.stops) key(el.querySelector('.route-n'), 'key', spots.work, { hand: el, here: true, unit: 28, own: true });
    dom.letters.forEach((el) => { const i = dom.cases.findIndex((c) => c.contains(el)); key(el, 'key', (C) => (C.near === i ? 1 : 0), { unit: 23, code: 'KeyE', d: 28.8, own: true }); });
    hints(asked);
    for (const [el, at] of dom.ways) rail(el, at);
    for (let i = 0; i < 5; i++) spots[`beat${i}`] = beat(i);
    for (const [el, name, at] of dom.trims) trim(el, name, at);
    for (const el of dom.wells) key(el, 'well', spots.contact, { d: 29.6 });
    dom.cases.forEach((el, i) => { const cta = el.querySelector('.cta'); if (cta) key(cta, 'key', (C) => (C.near === i ? 1 : 0), { lit: true, hand: el, own: true }); });
  }

  const YEAR_AT = { d: [40, 40], x: [0.355, 0.5], y: [0.535, 0.70], yaw: [0.17, 0] };
  // (a phone's frames are slighter)
  const UNIT = { hero: [84, 56], vision: [78, 54], info: [80, 56], year: [96, 62], phase: [62, 54], level: [58, 54], layers: [70, 54], seat: [74, 56], head: [66, 52], form: [84, 60], case: [76, 58], gift: [66, 54], dock: [72, 56], proof: [40, 30], film: [84, 46], sheet: [80, 56], door: [84, 58] };
  function measure() {
    for (const k of Object.keys(room)) delete room[k];
    origin();
    if (!held) return;
    if (!view.tall) return;
    const free = (key, top, foot) => { const h = Math.max(60, foot - top), c = (top + foot) / 2; room[key] = { y: 1 - (c / view.h) * 2, h, top, foot }; };
    const bar = Math.max(0, boxOf(groups.bar).bottom);
    const box = (sel, i) => { const n = groups.beats[i].querySelector(sel); return n ? placeOf(n, groups.stage) : null; };
    const v = box('.vision-screen', 0), c0 = box('.beat-head', 1), p1 = groups.phases[0], c3 = box('.beat-head', 3), v2 = box('.platform-screen', 2), v4 = box('.seat-screen', 4);
    free(0, bar, v.y - 12);
    free(1, c0.y + c0.h + 8, placeOf(p1.el, groups.stage).y - 12);
    free(2, bar, v2.y - 12);
    free(3, c3.y + c3.h + 8, placeOf(levelSlates[0].el, groups.stage).y - 12);
    free(4, bar, v4.y - 8);
  }
  function lay() {
    measure();
    for (let i = 0; i < 5; i++) voyage.pose(6 + i, B[i]);
    for (const S of slates) {
      S.last = '';
      if (S.set) S.set.sign = '';
      S.unit = UNIT[S.kind][slim() ? 1 : 0];
      if (!view.tall && inTurn(S) && S.wasO) { S.wasO = ''; S.el.style.opacity = S.el.style.visibility = S.el.style.pointerEvents = ''; }
    }
    if (groups.years && held && !going) {
      for (const S of groups.years) {
        voyage.pose(S.i + 1, P0);
        const w = S.el.offsetWidth, h = S.el.offsetHeight;
        // (clear of the rail of years, on a narrow window)
        if (view.tall) {
          // at the foot of the stage; its station above, and the guide centered between the two
          const H = groups.stage.clientHeight, foot = H - 84, top0 = placeOf(groups.head, groups.head.offsetParent).y + groups.head.offsetHeight;
          const k = clamp((H * 0.60) / h, 0.8, 1), cy = foot - (h * k) / 2, top = foot - h * k - 12;
          const free = Math.max(80, top - top0), pad = Math.max(16, view.w * 0.045);
          if (free >= 200) {
            const gh = clamp(free * 0.34, 58, 118);
            room[`y${S.i}`] = { thing: [pad, view.w - pad, top0 + 6, top - gh - 10], guide: { x: view.w / 2, y: top - 2, h: gh } };
          } else {
            const gh = clamp(free * 0.5, 58, 126);
            room[`y${S.i}`] = { thing: [pad, view.w - pad - gh * 0.68 - 14, top0 + 6, top - 8], guide: { x: view.w - pad - gh * 0.34, y: top, h: gh } };
          }
          stand(S, P0, view.w / 2, cy, w, h, YEAR_AT.d[1], 0, -0.04, k);
          S.ox = S.oy = 0;
          S.home = S.p.clone();
          S.side = va.set(1, 0, 0).applyQuaternion(P0.q).clone();
          S.q0 = S.q.clone();
          continue;
        }
        // centered across the stage: the card on the left, the station on the right, and the guide between them
        const bar = Math.max(0, boxOf(groups.bar).bottom), cy = YEAR_AT.y[0] * view.h;
        const leftMin = (groups.rail ? boxOf(groups.rail).right : 0) + clamp(view.w * 0.04, 40, 76);
        const rightMax = view.w - Math.max(36, view.w * 0.04), avail = Math.max(640, rightMax - leftMin);
        const cw = w + 0.56 * S.unit, rest = Math.max(240, avail - cw);
        const gh = Math.min(clamp(view.h * 0.215, 124, 260), rest * 0.35);
        const lane = Math.min(clamp(gh * 1.24, 152, 270), rest * 0.38);
        const topPad = bar + Math.max(28, view.h * 0.055), botPad = view.h - Math.max(76, view.h * 0.095);
        const th1 = clamp(botPad - topPad, 260, Math.max(420, view.h * 0.64)), midY = (topPad + botPad) / 2;
        const tw = clamp(Math.min(rest - lane, th1 * 1.05), 210, Math.max(460, view.h * 0.70));
        const total = cw + lane + tw, startX = clamp((view.w - total) / 2, leftMin, Math.max(leftMin, rightMax - total));
        const cx = startX + cw / 2, cardEdge = startX + cw, thingL = cardEdge + lane, thingR = thingL + tw;
        stand(S, P0, cx, cy, w, h, YEAR_AT.d[0], YEAR_AT.yaw[0], 0);
        const cardP = new V3((cw / 2) * S.px, 0, 0).applyQuaternion(S.q).add(S.p);
        const thingP = seen(P0, (thingL / view.w) * 2 - 1, 1 - (midY / view.h) * 2, wide(STATIONS[S.i].d), new V3());
        room[`y${S.i}`] = { cardEdge, cardP, thingP, thing: [thingL, thingR, midY - th1 / 2, midY + th1 / 2], guide: { x: cardEdge + lane / 2, y: cy + gh * 0.56, h: gh } };
        const px2 = (l, r, t, f) => boxed(l, r, t, f);
        S.view = { p: P0.p.clone(), q: P0.q.clone(), th: th(), asp: view.w / view.h, boxes: [px2(cx - cw * 0.54, cx + cw * 0.54, cy - h * 0.58, cy + h * 0.56), px2(0, 330, 0, 190), px2(cardEdge, thingR + 24, bar, view.h)] };
        // (the line of the years too: where it is in the stage that holds it, wherever the page is)
        if (groups.rail) { const R = boxOf(groups.rail), y = R.top - boxOf(groups.rail.offsetParent || groups.rail).top; S.view.boxes.push(px2(R.left - 20, R.right + 20, y - 16, y + R.height + 16)); }
        S.ox = S.oy = 0;
        S.home = S.p.clone();
        S.side = va.set(1, 0, 0).applyQuaternion(P0.q).clone();
        S.q0 = S.q.clone();
      }
      layHero();
      layInfo();
      for (const S of [...groups.vision, ...groups.phases, ...groups.layers, ...groups.levels, ...groups.seat, ...groups.heads]) {
        const b = S.box = placeOf(S.el, groups.stage), pad = S.kind === 'seat' ? 0 : 0;
        S.ox = b.x;
        S.oy = b.y;
        const n = S.kind === 'phase' ? 1 : 1.5, side = view.tall ? 0 : S.beat === 0 || S.kind === 'head' ? 0.07 : S.beat === 4 || S.beat === 2 ? 0.05 : (n - S.i) * (S.kind === 'phase' ? 0.10 : 0.07);
        stand(S, B[S.beat], b.x + b.w / 2, b.y + b.h / 2, b.w + pad, b.h + pad, S.kind === 'level' ? 38 : 32, side, S.kind === 'seat' || S.kind === 'vision' || S.kind === 'head' ? 0 : -0.03);
        S.home = S.p.clone();
        S.q0 = S.q.clone();
        S.px0 = S.px;
      }
    }
    layLoop();
    for (const T of things) if (T.o) { T.lay(T.o, T); T.cast = false; }
    if (groups.years && groups.years[0].view && !view.tall) space.clearView(groups.years.map((S) => S.view), 'years');
    rounds.path((u, p) => onLoop(u, p));
    if (levelSlates.length) {
      for (let i = 0; i < 4; i++) { const R = levelSpot(i); seen(B[3], R.x, R.y, R.d, isles.at[i]); }
      climb.path((u, p) => {
        // in from the left, along the four of them, out to the right
        const x = u * 5 - 1, i = clamp(Math.floor(x), 0, 2), k = x - i, upv = va.set(0, 1, 0).applyQuaternion(B[3].q);
        const e = k < 0 || k > 1 ? k : ramp(k, 0.22, 0.78);
        p.copy(isles.at[i]).lerp(isles.at[i + 1], clamp01(k));
        const a = isles.at[i], b = isles.at[i + 1];
        p.set(mix(a.x, b.x, k), mix(a.y, b.y, k), mix(a.z, b.z, k));
        // (flat over each, a step up between them)
        vb.subVectors(b, a);
        const rise = vb.dot(upv);
        p.addScaledVector(upv, (clamp01(e) - clamp(k, 0, 1)) * rise + (k < 0 || k > 1 ? -(k - clamp01(k)) * rise : 0) + 1.6);
      });
    }
  }

  // The start's own: held up over the pad by the tower that stands on its rim. It is as far
  // off as has the tower's foot just there (the pad is seen from above: farther off is higher
  // up on the screen); on a tall screen, with no tower, over the pad.
  const TOWER = { w: 0.56, bay: 1.5, foot: 1.0, arm: 1.3, reach: 0.95, boom: 0.52 };
  const mast = { on: false, k: 1, n: 0, high: 1.5, arm: 0, c: new V3(), q: new THREE.Quaternion(), foot: new V3(), up: new V3(), x: new V3(), z: new V3() };
  const padAt = (P, out) => { const at = view.tall ? [1 - 128 / view.w, -0.965] : going ? [1 - 128 / view.w, -1.06] : [0.48, -0.80]; return seen(P, at[0], at[1], 24, out); };
  function layHero() {
    const S = groups.hero[0], P = voyage.pose(0, P1), el = S.el, w = el.offsetWidth, h = el.offsetHeight, x = el.offsetLeft, y = el.offsetTop;
    const px = (p) => { va.copy(p).sub(P.p).applyQuaternion(qa.copy(P.q).invert()); return view.w / 2 * (1 + va.x / -va.z / (th() * (view.w / view.h))); };
    const at = (d) => {
      // (turned, its near side is seen farther out: that is what is to be at x)
      let cx = x + w / 2;
      for (let i = 0; i < 3; i++) {
        stand(S, P, cx, y + h / 2, w, h, d, view.tall ? 0 : 0.10, view.tall ? -0.03 : 0.05);
        if (!view.tall) cx += x - px(vb.set(-S.w / 2 * S.px, -S.h / 2 * S.px, 0).applyQuaternion(S.q).add(S.p));
      }
    };
    mast.on = !view.tall;
    if (view.tall) at(30); else {
      const base = padAt(P, new V3()), e = new V3(), rim = 3.8 * 2;
      mast.up.set(0, 1, 0).applyQuaternion(P.q.clone().multiply(qa.setFromEuler(eul.set(TIP, 0, 0, 'XYZ'))));
      // (as large as the lane between the screen and the guide has room for)
      const lane = 0.74 * view.w - 0.31 * Math.min(view.h * 0.46, 420) - (x + w), k1 = clamp(lane / 2.95, 34, 62);
      for (let d = 25; d <= 38; d += 0.25) {
        at(d);
        const k = (mast.k = k1 * S.px);
        mast.x.set(1, 0, 0).applyQuaternion(S.q);
        mast.x.addScaledVector(mast.up, -mast.x.dot(mast.up)).normalize();
        e.set((w / 2) * S.px, 0, 0).applyQuaternion(S.q).add(S.p);
        mast.c.copy(e).addScaledVector(mast.x, (TOWER.w + 0.06 + TOWER.reach * TOWER.arm) * k);
        mast.arm = va.subVectors(mast.c, base).dot(mast.up);
        mast.foot.copy(mast.c).addScaledVector(mast.up, -mast.arm);
        if (mast.foot.distanceTo(base) > rim + 0.75 * k && va.subVectors(mast.foot, base).dot(vb.set(0, 0, 1).applyQuaternion(P.q)) < 0) break;
      }
      mast.z.crossVectors(mast.x, mast.up);
      mast.q.setFromRotationMatrix(M.makeBasis(mast.x, mast.up, mast.z));
      // (and as high as has its boom clear of the screen's upper edge)
      const k = mast.k, ta = th(), py = (p) => { va.copy(p).sub(P.p).applyQuaternion(qa.copy(P.q).invert()); return va.y / -va.z / ta; };
      const top = py(e.set(0.18 * w * S.px, (h / 2 + 16) * S.px, 0).applyQuaternion(S.q).add(S.p)) + (0.30 * k1 * 2) / view.h;
      let a = 2 * k, b = 30 * k;
      for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (py(e.copy(mast.foot).addScaledVector(mast.up, m + TOWER.boom * k).addScaledVector(mast.x, -2.4 * k)) < top) a = m; else b = m; }
      // (all of it under the names of the menu: where there is no room, its boom is behind the screen)
      const roof = 1 - 128 / view.h;
      let c = 2 * k, d1 = 30 * k;
      for (let i = 0; i < 24; i++) { const m = (c + d1) / 2; if (py(e.copy(mast.foot).addScaledVector(mast.up, m + 1.67 * k)) < roof) c = m; else d1 = m; }
      const tall1 = Math.min(a, c) - TOWER.foot * k;
      mast.n = Math.max(1, Math.round(tall1 / (TOWER.bay * k)));
      mast.high = tall1 / (mast.n * k);
    }
    S.ox = x;
    S.oy = y;
    S.home = S.p.clone();
    S.q0 = S.q.clone();
  }
  // The tower, once it is read, on its rim: in the pad's own frame, that has it cast its shadow
  // on that.
  function raise(o, T) {
    const W = T.tower;
    if (!W) return;
    W.group.visible = mast.on;
    T.ball = null;
    if (!mast.on) return;
    o.group.updateMatrixWorld(true);
    goRound(o, T);
    const N = W.nodes, sy = mast.high / TOWER.bay;
    for (const g of W.bays) g.visible = false;
    for (let i = 0; i < mast.n; i++) {
      let g = W.bays[i];
      if (!g) { const m = N[i % 3 === 1 ? 'bay1' : 'bay0'].userData.mesh; g = W.bays[i] = new THREE.Group(); g.add(new THREE.Mesh(m.geometry, m.material)); g.children[0].scale.copy(m.scale); W.group.add(g); }
      g.visible = true;
      g.position.set(0, TOWER.foot + i * mast.high, 0);
      g.scale.set(1, sy, 1);
      g.rotation.y = 0;
    }
    N.bay0.visible = N.bay1.visible = false;
    N.head.position.set(0, TOWER.foot + mast.n * mast.high, 0);
    // (its arm is on a joint: it holds the screen as that is turned)
    N.arm.position.set(-(TOWER.w + 0.06), mast.arm / mast.k, 0);
    N.arm.quaternion.copy(mast.q).invert().multiply(groups.hero[0].q0);
    N.arm.scale.setScalar(TOWER.arm);
    W.top = TOWER.foot + mast.n * mast.high - 0.5;
    const half = (mast.k * (W.top + 2)) / 2;
    T.ball = { c: W.foot.clone().addScaledVector(mast.up, half * 0.8).lerp(T.c, 0.42), r: half + T.r * 0.62 };
  }
  // It is on a rail round the pad: where the screen is, it holds that; while the guide throws
  // his film there, it has gone round behind, clear of it.
  function goRound(o, T) {
    const W = T.tower;
    W.foot = W.foot || new V3();
    W.q = W.q || new THREE.Quaternion();
    qa.setFromAxisAngle(mast.up, -1.72 * smooth(W.gone || 0));
    W.foot.copy(mast.foot).sub(o.group.position).applyQuaternion(qa).add(o.group.position);
    W.q.copy(mast.q).premultiply(qa);
    M.compose(W.foot, W.q, mS1.setScalar(mast.k)).premultiply(W1a.copy(o.group.matrixWorld).invert()).decompose(W.group.position, W.group.quaternion, W.group.scale);
  }
  const P1 = spot(), mS1 = new V3(), W1a = new THREE.Matrix4();

  // The contact's two, where they hang for who comes by in flight: as they are at the end of
  // the page. (On the page itself they are where that has them.)
  function layInfo() {
    voyage.pose(11, P1);
    const sec = groups.info[0].el.closest('section'), y0 = Math.min(sec.offsetTop, document.documentElement.scrollHeight - view.h);
    for (const S of [groups.info[0], groups.form[0]]) {
      const b = placeOf(S.el, null), was = [S.p.clone(), S.q.clone(), S.px, S.w, S.h];
      stand(S, P1, b.x + b.w / 2, b.y - y0 + b.h / 2, b.w, b.h, 30, view.tall ? 0 : S.kind === 'info' ? 0.10 : -0.10, 0);
      S.hung = { y0, p: S.p.clone(), q: S.q.clone(), px: S.px, w: b.w, h: b.h, x: b.x, y: b.y, x1: new V3(1, 0, 0).applyQuaternion(P1.q), y1: new V3(0, 1, 0).applyQuaternion(P1.q) };
      [S.px, S.w, S.h] = [was[2], was[3], was[4]];
      S.p.copy(was[0]);
      S.q.copy(was[1]);
    }
  }

  // ---------------------------------------------------------------------------
  // A moment of it
  // ---------------------------------------------------------------------------
  // C: { s, b (the beat), phase, layer, road, seat, near (the case in front), lens, guide
  //    (where it is, in the space), shift: how far the stage of AI Governada has gone up;
  //    page: how much of the page there is, fade: of all of it, the ship's own things too;
  //    free: flown by hand; keys, help, offer, marks: which of the ship's things are up }
  let ctx = { phase: 0, layer: 0, road: 0, b: 0 };
  let main = null, frameN = 0, shadowT = 0, stirred = -9, asking = null;
  function step(dt, C) {
    ctx = C;
    frameN++;
    origin();
    const t = clock.value, s = C.s, lens = C.lens;
    px.value = (view.h * view.dpr) / (2 * Math.tan((lens.fov * Math.PI) / 360)) * 0.17;
    chair = C.seat;
    if (Math.abs(C.b - 1) < 0.8) {
      const f = work * 3;
      // (quick from gate to gate, all but still before each of them)
      work = (work + dt * 0.055 * (1 + 0.86 * -Math.cos(TAU * 2 * f))) % 1;
    }

    if (view.tall) {
      deal[1] += (clamp(C.phase, 0, 2) - deal[1]) * damp(5, dt);
      deal[3] = clamp((C.road - 0.125) / 0.25, 0, 3);
    } else deal[1] = deal[3] = 0;

    // which of them are there
    let best = null;
    // (hers first, for whoever is off to fly: nothing of the page waits for her)
    if (C.free && !vessel.T.asked && !(asking && asking.asked && !asking.o)) { asking = vessel.T; bring(vessel.T); }
    for (const T of things) {
      // (flown by hand, all of them are where they are: one more fetched every few moments, and
      // seen from as far as there is something of it to see)
      const near = (s > T.span[0] - 0.9 && s < T.span[1] + 0.6) || (C.free && frameN % 12 === 0 && !(asking && asking.asked && !asking.o));
      if (near && !T.asked) { if (C.free) asking = T; bring(T); }
      if (!T.o) continue;
      // (where the page runs on as it is, its text would go over those of AI Governada: only the
      // sky behind it there)
      const under = going && s > 5.3 && T.span[0] < 10.2;
      const there = (s > T.span[0] && s < T.span[1] && !under) || (C.free && T !== drones && lens.p.distanceTo(T.c) < 260 + T.r * 34);
      T.on += ((there ? 1 : 0) - T.on) * (there ? damp(3.4, dt) : damp(5, dt));
      if (T.on > 0.985 && there) T.on = 1;
      T.o.group.visible = T.on > 0.02;
      if (!T.o.group.visible) continue;
      for (const U of T.o.all) {
        U.uGhost.value = 1 - T.on;
        lampOf(U, 0, C.guide, vb.set(1.0, 0.62, 0.34).multiplyScalar(0.9), 15);
      }
      if (T.tick) T.tick(T.o, t, dt, T);
      if (T.casts) { const d = lens.p.distanceTo(T.c) / T.r; if (d < 9 && (!best || d < best.d)) best = { T, d }; }
    }
    // its shadow: of the nearest one, as it moves (at ~30 Hz rather than every 2nd frame, so 165 Hz
    // monitors don't pay 3x the 2048x2048 shadow passes)
    shadowT += dt;
    if (best) {
      const T = best.T, fresh = main !== T, due = !T.opt.still && shadowT >= (low ? 0.066 : 0.032);
      if (fresh || due || !T.cast) {
        shadowT = 0;
        if (fresh && main && main.o) for (const U of main.o.all) U.uShadowK.value.x = 0;
        main = T;
        T.cast = true;
        T.o.group.updateMatrixWorld(true);
        const K1 = T.ball || T;
        kit.cast(T.o.group, K1.c, K1.r);
        for (const U of T.o.all) { U.uShadowK.value.x = 1; U.uShadowK.value.z = (K1.r * 2 / U.uShadowK.value.w) * 1.6; }
      }
    }

    // the agents, wherever they are at work
    if (drones.o && drones.on > 0.02) {
      const st = things[4], mindT = things.find((q) => q.name === 'mind');
      D.forEach((d, j) => {
        let size = 0;
        va.set(0, 0, 0);
        const p = mS2.copy(d.p);
        if (s < 4.98 && mindT.o) {
          // round the mind, each on its own way
          const a = t * (0.16 + 0.02 * (j % 5)) * (j % 2 ? 1 : -1) + (j * TAU) / SWARM * 3, r = mindT.r * (0.40 + 0.06 * ((j * 7) % 4)), in1 = ((j * 37) % 11) / 11 - 0.5;
          p.set(Math.cos(a) * r, Math.sin(a * 1.0 + j) * r * 0.30 + in1 * r * 0.4, Math.sin(a) * r).applyQuaternion(P4.q).add(mindT.c);
          size = 1.9;
        } else if (C.b < 0.6 && s > 5.3) {
          // in and out of the great gate
          const n = 12;
          if (j < n) {
            const a = t * 0.24 * (j % 2 ? 1 : -1) + (j * TAU) / n, r = G0.r * (3.9 + 0.9 * ((j * 5) % 3));
            p.set(Math.cos(a) * r, Math.sin(a) * r * 0.62 + 0.8 * Math.sin(t * 0.7 + j), Math.sin(a * 1.0 + j) * 9 - 5).applyQuaternion(B[0].q).add(G0.c);
            size = 1.5;
          }
        } else if (C.b >= 0.6 && C.b < 1.6) {
          if (j < 6) { onLoop(work + j / 6, p); size = view.tall ? 0.95 * loop.k : 1.35; }
        } else if (C.b >= 1.6 && C.b < 2.6) {
          // (each at its own place on the agents' deck, some out on an errand)
          if (j < 7) {
            const T = things.find((q) => q.name === 'decks'), n = T.o && T.o.nodes.d3;
            if (n) {
              const a = (TAU * j) / 6, out = j < 6 ? 0.5 + 0.5 * Math.sin(t * 0.5 + j * 1.9) : 0;
              va.set(j === 6 ? 0 : 2.35 * Math.cos(a), 0.8 + 0.12 * Math.sin(t * 1.5 + j) + 0.5 * smooth(out * 2 - 1), j === 6 ? 0 : -2.35 * Math.sin(a));
              if (j < 6) va.multiplyScalar(1 + 0.45 * smooth(out * 2 - 1));
              p.copy(va).multiplyScalar(decks.size).applyQuaternion(decks.q).add(n.position);
              size = decks.size * 1.0;
            }
          }
        } else if (C.b >= 2.6 && C.b < 3.6) {
          // the more of them the higher the level: one, two, three, five
          const lv = [0, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3][j];
          if (lv !== undefined) {
            const a = t * (0.5 + 0.06 * j) + j * 2.1, k = levelSpot(lv).size;
            p.set(Math.cos(a) * 3.1 * k, (1.3 + 0.5 * (j % 3)) * k + 0.25 * Math.sin(t + j), Math.sin(a) * 1.9 * k).applyQuaternion(B[3].q).add(isleAt(lv, vb));
            size = C.road > (lv + 0.5) / 4 - 0.12 ? 0.95 : 0;
          }
        }
        const to = d.s + (size - d.s) * damp(4, dt);
        // (somewhere else altogether: it is not flown there, it goes out and comes up)
        if (p.distanceToSquared(d.p) > 900 && d.s > 0.05 && size > 0) { d.s *= 1 - damp(12, dt); } else fly(d, p, to, d.s < 0.06 ? 0 : dt);
      });
      putDrones(dt);
      drones.o.group.visible = true;
    }

    // the light that goes along
    const onB = (i) => 1 - ramp(Math.abs(C.b - i), 0.12, 0.62);
    const in6 = s > 5.4 && s < 10.6 ? 1 : 0;
    rounds.U.uK.value = going && !C.free ? 0 : 0.85 * onB(1) * in6;
    rounds.m.visible = rounds.U.uK.value > 0.01;
    climb.U.uK.value = going && !C.free ? 0 : 0.85 * onB(3) * in6;
    climb.U.uTo.value = 0.2 + 0.6 * clamp01((C.road - 0.125) / 0.75);
    climb.m.visible = climb.U.uK.value > 0.01;
    climb.m.position.copy(isles.step).multiplyScalar(-deal[3]);
    const tb = things.find((q) => q.name === 'table');
    beam.visible = !!tb.o && tb.on > 0.1 && !view.tall;
    if (beam.visible) {
      beam.position.copy(tb.c).addScaledVector(va.set(0, 1, 0).applyQuaternion(tb.o.group.quaternion), 0.88 * tb.o.group.scale.x);
      beam.quaternion.copy(tb.o.group.quaternion);
      beam.scale.set(2.6, 9, 2.6);
      beam.material.uniforms.uK.value = tb.on * onB(4);
    }
    stepWaves();
    deck.any = false;
    if (held) {
      for (const h of deck.shades) {
        const r = boxOf(h.el);
        h.kind = going && h.el !== groups.work && !h.el.matches('.hero') && !scenes.some((D) => D.el === h.el) ? -1 : wide(h.kinds);
        const k = h.kind >= 0 && (!h.when || h.when()) && r.bottom > 0 && r.top < view.h ? (door && h === door.shade ? 1 : h.el === groups.work ? C.fade : C.page) : 0;
        h.k += (k - h.k) * (h.when ? damp(5, dt) : 1);
        // (on its way out it goes where it was: through the gate the page is suddenly elsewhere,
        // and the foot of the shade would be seen coming down over the way)
        if (k > 0 || h.k < 0.01) h.box.set(r.left / view.w, r.top / view.h, r.right / view.w, r.bottom / view.h);
      }
      asks = !!door && door.D.open();
      for (const D of scenes) D.since = D.open() ? D.since + dt : 0;
      for (const K of keys) stepKey(K, dt, C);
      for (const R of rails) stepRail(R, dt, C);
      for (const T of trims) stepTrim(T, dt, C);
      for (const S of slates) stepSlate(S, dt, C);
      if (door) stepDoor();
      const aimed = stepMarks(dt, C);
      deck.any = aimed || keys.some((K) => K.group.visible) || rails.some((R) => R.group.visible) || trims.some((T) => T.group.visible) || slates.some((S) => S.group.visible);
    } else for (const h of deck.shades) h.k = 0;
  }
  const mS2 = new V3(), P4 = spot();

  // (it takes over from the page's own once it is all there; answered, it is let go of)
  // (while it asks, nothing else of the page's stands there: a visit may begin anywhere on it)
  let door = null, asks = false;
  function stepDoor() {
    const { el, D, S } = door;
    if (D.open()) {
      if (!door.up && S.frame && S.on > 0.5 && door.keys.every((K) => K.marked)) { door.up = true; el.classList.add('is-thing'); document.documentElement.classList.add('gate-3d'); document.dispatchEvent(new CustomEvent('abissal:door')); }
      return;
    }
    if (S.on > 0.004 || door.keys.some((K) => K.on > 0.004) || door.shade.k > 0.01) return;
    door.keys.forEach(drop);
    space.deck.remove(S.group);
    S.group.traverse((m) => { if (m.material) m.material.dispose(); });
    slates.splice(slates.indexOf(S), 1);
    scenes.splice(scenes.indexOf(D), 1);
    deck.shades.splice(deck.shades.indexOf(door.shade), 1);
    document.documentElement.classList.remove('gate-3d');
    door = null;
  }

  function stepSlate(S, dt, C) {
    const s = C.s;
    let on = 0, text = 0, hot = 0;
    const byPage = going || S.kind === 'form' || S.kind === 'info' || S.kind === 'case' || S.kind === 'gift' || S.kind === 'dock' || S.kind === 'proof' || !!S.D;
    if (byPage) { /* see below */ } else if (S.kind === 'year') {
      const e = s - (S.i + 1);
      on = ramp(e, S.i ? -0.72 : -0.55, S.i ? -0.45 : -0.32) * (1 - ramp(e, 0.16, 0.34));
      text = view.tall ? ramp(e, -0.34, -0.2) * (1 - ramp(e, 0.12, 0.22)) : ramp(e, -0.30, -0.14) * (1 - ramp(e, 0.05, 0.16));
      hot = 1 - clamp01(Math.abs(e) * 4);
      // passed, it swings out of the way like a door
      const f = ramp(e, 0.03, 0.24) * (C.free ? 0 : 1);
      S.p.copy(S.home).addScaledVector(S.side, view.tall ? 0 : -15 * f);
      if (view.tall) S.p.addScaledVector(va.set(0, 1, 0).applyQuaternion(S.q0), -22 * f);
      S.q.copy(S.q0).multiply(qa.setFromEuler(eul.set(view.tall ? -0.9 * f : 0, view.tall ? 0 : 1.05 * f, 0)));
    } else if (S.kind === 'hero') {
      // (left behind with its pad: its words go first)
      const up1 = C.aside || (door && door.D.open()) ? 0 : C.free ? 1 : C.page === undefined ? 1 : C.page;
      on = (1 - ramp(s, 0.42, 0.62)) * up1;
      text = (1 - ramp(s, 0.10, 0.26)) * up1;
      hot = 0.45;
    } else if (S.beat !== undefined) {
      const off = Math.abs(C.b - S.beat), in6 = s > 5.5 && s < 11.2 ? 1 : 0, up1 = S.beat === 4 && s > 10 ? C.shift || 0 : 0;
      on = (1 - ramp(off, 0.1, 0.6)) * in6 * (S.box && S.box.y + S.box.h + up1 < -40 ? 0 : 1);
      if (S.beat === 4 && S.box) {
        // (and gone up with the page, once that goes on)
        if (s > 10) {
          const keep = view.fov, b = S.box;
          view.fov = C.lens.fov;
          stand(S, C.lens, b.x + b.w / 2, b.y + b.h / 2 + up1, b.w, b.h, 32, view.tall ? 0 : 0.05, 0);
          view.fov = keep;
          const k = ramp(s - 10, 0, 0.05);
          if (k < 1) { S.p.lerpVectors(va.copy(S.home), vb.copy(S.p), k); S.q.copy(qa.copy(S.q0).slerp(S.q, k)); }
          stirred = clock.value;
        } else {
          S.p.copy(S.home);
          S.q.copy(S.q0);
          // (and its own size again: the lens it was last seen by may have been wider)
          if (S.px !== S.px0) { S.px = S.px0; S.U.uUnit.value = S.unit * S.px; S.U.uHalf.value.set((S.w / 2) * S.px, (S.h / 2) * S.px); }
        }
      }
      text = on;
      if (S.kind === 'phase') hot = C.phase === S.i ? 1 : C.phase > S.i ? 0.3 : 0;
      else if (S.kind === 'level') hot = clamp01(1 - Math.abs(C.road - (S.i + 0.5) / 4) / 0.12);
      else hot = 0.35;
      if (view.tall && inTurn(S)) {
        // dealt one at a time, the others waiting at the sides
        const o = S.i - deal[S.beat], a = Math.abs(o);
        S.p.copy(S.home).addScaledVector(va.set(1, 0, 0).applyQuaternion(S.q0), Math.sign(o) * S.w * S.px * (1.06 * a - 0.03 * a * a)).addScaledVector(va.set(0, 0, 1).applyQuaternion(S.q0), -7 * a);
        S.q.copy(S.q0).multiply(qa.setFromEuler(eul.set(0, -0.62 * clamp(o, -1, 1), 0)));
        text *= 1 - ramp(a, 0.35, 0.8);
        if (a > 1.6) on = 0;
      }
    }
    if (C.free && S.home && !byPage) {
      // Flown by hand: it hangs where it is, for whoever comes by to read, from its side and
      // near enough. (Its page is there to be laid over it when the page is at that place.)
      const d = va.subVectors(C.lens.p, S.home).length(), side = va.dot(vb.set(0, 0, 1).applyQuaternion(S.q0)) / Math.max(d, 1e-3);
      const mine = S.kind === 'hero' ? s < 0.2 : S.kind === 'year' ? Math.abs(s - S.i - 1) < 0.2 : s > 5.9 && s < 10.1 && Math.abs(C.b - S.beat) < 0.1;
      const k = 1 - ramp(d, 300, 420), dealt = view.tall && inTurn(S) ? on : 1;
      on = Math.max(mine && S.beat !== undefined ? on : 0, k * (dealt || (mine ? 0 : 1)));
      text = mine ? Math.min(view.tall && S.beat !== undefined ? text : 1, ramp(side, 0.25, 0.5) * (1 - ramp(d, 95, 150))) : 0;
      hot = Math.max(hot * 0.6, 0.35 * k);
    }
    if (byPage) {
      // (moved about by the page: it stands behind wherever that has it)
      const there = (S.kind === 'form' && typing) || (S.kind === 'film' && S.D.el.classList.contains('is-holo')) ? false : S.D ? S.D.since > (S.kind === 'film' ? (S.D.el.classList.contains('is-air') ? 0.78 : 0.30) : S.D.el.classList.contains('is-air') ? 0.24 : 0.05) : S.kind === 'case' ? C.near === S.i : S.kind === 'gift' ? C.gift >= 0 : S.kind === 'dock' ? C.dock > 0 : C.free ? false : going ? !C.aside : S.kind === 'form' || S.kind === 'info' ? s > 10.05 : s > 5.5 && C.b < 0.5;
      on = text = there ? (S.kind === 'proof' && !going ? (1 - ramp(C.b, 0.1, 0.5)) * (C.page === undefined ? 1 : C.page) : 1) : 0;
      if (S.kind === 'form' && typing) S.on = 0;
      hot = S.kind === 'form' || S.kind === 'info' ? 0.4 : S.kind === 'proof' ? (S.i === 2 ? 0.75 : 0.15) : S.kind === 'film' ? 0.8 : 0.6;
      if (there || S.on > 0.01) {
        const r = boxOf(going && S.card ? S.card : S.el);
        if (going && S.kind !== 'case' && S.kind !== 'gift' && S.kind !== 'dock' && !S.D) hot = clamp01(1.2 - 1.7 * Math.abs((r.top + r.height / 2) / view.h - 0.55));
        if (!r.width || r.right < -80 || r.left > view.w + 80 || r.top > view.h + 80 || r.bottom < -80) on = 0; else {
          S.box = r;
          const P = C.lens, keep = view.fov;
          view.fov = P.fov;
          stand(S, P, r.left + r.width / 2, r.top + r.height / 2, r.width, r.height, S.d || 30, 0, 0);
          if (S.wasY !== r.top) { S.wasY = r.top; stirred = clock.value; }
          view.fov = keep;
        }
      }
    }
    const hangs = !!S.hung && C.free;
    // (taken off from, on a phone or with the page anywhere but at its top, they are not where they
    // hang: put there, they came down the screen again as if it scrolled. They go out where they
    // were, and are there again once that is behind us)
    if (!hangs) S.gone = null;
    else if (!S.freed && s > 10.5 && (view.tall || Math.abs(window.scrollY - S.hung.y0) > 8)) S.gone = { x: S.box ? S.box.left : 0, y: S.box ? S.box.top + window.scrollY : 0 };
    if (hangs && S.gone) {
      const d = va.subVectors(S.hung.p, C.lens.p).length();
      on = text = 0;
      S.ox = S.gone.x;
      S.oy = S.gone.y - window.scrollY;
      if (S.on < 0.01 && (d > 300 || va.dot(vb.set(0, 0, -1).applyQuaternion(C.lens.q)) < -4)) S.gone = null;
    } else if (hangs) {
      // (the contact's, for who comes by in flight: where they are at the end of the page)
      const H = S.hung, d = va.subVectors(C.lens.p, H.p).length(), side = va.dot(vb.set(0, 0, 1).applyQuaternion(H.q)) / Math.max(d, 1e-3);
      on = 1 - ramp(d, 300, 420);
      text = s > 10.8 ? ramp(side, 0.25, 0.5) * (1 - ramp(d, 95, 150)) : 0;
      hot = 0.35 * on;
      S.p.copy(H.p);
      // (the end of the page is seen with its head turned from how it is flown: each of them has
      // turned about its own middle to be read level, and comes round again as one lands there.
      // What the eye leans in a bend does not count)
      const lean = (up) => Math.atan2(-up.dot(H.x1), up.dot(H.y1)), level = lean(vb.set(0, 1, 0)), wrap = (r) => r - TAU * Math.round(r / TAU);
      const off = wrap(lean(vb.set(0, 1, 0).applyQuaternion(C.lens.q)) - level), dead = 0.6;
      const roll = Math.abs(level) < dead + 0.2 ? 0 : level + Math.sign(off) * Math.max(0, Math.abs(off) - dead) * (Math.abs(level) / (Math.abs(level) - dead));
      S.q.copy(H.q).premultiply(qa.setFromAxisAngle(vb.copy(H.x1).cross(H.y1), clamp(roll, -Math.PI, Math.PI)));
      Object.assign(S, { px: H.px, w: H.w, h: H.h, ox: H.x, oy: H.y - window.scrollY });
      S.U.uUnit.value = S.unit * S.px;
      S.U.uHalf.value.set((S.w / 2) * S.px, (S.h / 2) * S.px);
    }
    if (asks && S !== door.S) on = text = 0;
    S.on += (on - S.on) * damp(S.kind === 'case' || S.kind === 'gift' || S.kind === 'dock' ? 9 : 14, dt);
    if (Math.abs(on - S.on) < 2e-3) S.on = on;
    S.text += (text - S.text) * damp(16, dt);
    S.hot += (hot - S.hot) * damp(5, dt);
    const vis = S.on > 0.004;
    S.group.visible = vis;
    if (vis) {
      S.group.position.copy(S.p);
      S.group.quaternion.copy(S.q);
      S.group.updateMatrixWorld();
      S.U.uOn.value = S.on;
      S.glass.material.depthWrite = S.on > 0.6; // (what shines behind it does not shine through)
      S.U.uText.value = S.text;
      S.U.uHot.value = S.hot;
      if (S.frame) { S.frame.uGhost.value = 1 - S.on; S.frame.uHot.value = 0.8 * S.hot; S.frame.uLit.value = 0.35 + 0.65 * S.hot; }
    }
    if (vis) setIn(S, dt);
    if (S.kind === 'proof') stepMini(S, dt);
    if (S.kind === 'gift') stepGift(S, C);
    if (S.hung && C.free !== S.freed) {
      S.freed = C.free;
      S.el.inert = C.free;
      S.last = S.wasO = '';
      Object.assign(S.el.style, C.free ? { transformOrigin: '0 0', transition: 'none' } : { transformOrigin: '', transition: '', transform: '', opacity: '', visibility: '', pointerEvents: '' });
    }
    if (byPage && !hangs) return;
    // and its text
    const st = S.el.style, show = vis && S.text > 0.01 && overlay(S, C.lens);
    // (flown by hand it was hidden from here; back on the page it is the page's own to show
    // again, on any screen: left out on a tall one, the seat's words never came back)
    if (S.beat !== undefined && C.free !== S.freed) { S.freed = C.free; S.wasO = ''; if (!C.free) st.opacity = st.visibility = st.pointerEvents = ''; }
    if (S.kind === 'year' || S.kind === 'hero' || C.free || (view.tall && inTurn(S))) {
      const o = show ? S.text.toFixed(3) : '0';
      if (o !== S.wasO) { S.wasO = o; st.opacity = o; st.visibility = show ? 'visible' : 'hidden'; st.pointerEvents = S.text > 0.6 && !C.free ? 'auto' : 'none'; }
    }
  }
  // (the text goes over them the moment they are laid out: the lens is known by then)
  // where the guide keeps itself: between a year's card and its station, or on a tall screen by
  // what a beat shows ({ x, y its feet, h: px })
  const pCard = new V3(), pThing = new V3(), qPost = new THREE.Quaternion(), postOut = { x: 0, y: 0, h: 0 };
  function post(kind, i, P) {
    const R = room[kind === 'year' ? `y${i}` : i];
    if (!R) return null;
    if (kind === 'year') {
      if (P && R.cardP && R.thingP) {
        qPost.copy(P.q).invert();
        const tv = Math.tan(((P.fov || view.fov) * Math.PI) / 360), ta = tv * (view.w / view.h);
        pCard.copy(R.cardP).sub(P.p).applyQuaternion(qPost);
        pThing.copy(R.thingP).sub(P.p).applyQuaternion(qPost);
        if (pCard.z < -1 && pThing.z < -1) {
          const cR = ((pCard.x / -pCard.z / ta) * 0.5 + 0.5) * view.w;
          const tL = ((pThing.x / -pThing.z / ta) * 0.5 + 0.5) * view.w;
          const cY = (0.5 - (pCard.y / -pCard.z / tv) * 0.5) * view.h;
          const gh = R.guide.h, minX = cR + gh * 0.38 + 20, maxX = tL - gh * 0.32 - 12, midX = (cR + tL) / 2;
          postOut.x = minX <= maxX ? clamp(midX, minX, maxX) : Math.max(cR + gh * 0.35 + 16, midX);
          postOut.y = cY + gh * 0.56;
          postOut.h = gh;
          return postOut;
        }
      }
      return R.guide;
    }
    if (!view.tall) return null;
    const h = clamp(R.h * [0.62, 0.52, 0.36, 0.42, 0.58][i], 56, 210);
    return { x: view.w * [0.445, 0.5, 0.86, 0.5, 0.5][i], y: [R.foot - R.h * 0.12, (R.top + R.foot) / 2 + h * 0.5, R.foot - R.h * 0.1, R.foot - R.h * 0.42, R.foot - R.h * 0.25][i], h };
  }
  function free() { held = deck.any = false; if (sights && sights.list) { sights.root.classList.remove('is-thing'); for (const M of sights.list) M.frame.visible = M.dart.visible = false; for (const m of sights.next) m.visible = false; for (const A of sights.aims) A.m.visible = false; } for (const R of rails) { R.group.visible = R.was = false; R.on = 0; R.box.classList.remove('is-beam'); } for (const T of trims) { T.group.visible = T.was = false; T.on = 0; T.el.classList.remove('is-trim'); } for (const h of deck.shades) h.k = 0; for (const K of keys) { K.group.visible = K.marked = K.signed = false; K.on = 0; K.el.classList.remove('is-key', 'is-well', 'is-signed'); } if (door) { door.el.classList.remove('is-thing'); document.documentElement.classList.remove('gate-3d'); } for (const m of minis) if (m) m.group.visible = false; for (const S of slates) { S.group.visible = false; S.on = S.text = 0; S.el.classList.remove('is-set'); if (S.set) S.set.sign = ''; S.el.style.transform = S.el.style.opacity = S.el.style.visibility = S.el.style.pointerEvents = ''; S.last = S.wasO = ''; } }

  return {
    set typing(v) { typing = v; }, get typing() { return typing; },
    furnish, hints, mark, post, vessel, lay: () => { voyage.pose(4, P4); lay(); }, step, free, things, slates, keys, deck, groups,
    // (something the page moves about has just moved: every frame counts)
    get stirred() { return held && clock.value - stirred < 0.25; },
    send() { sent = 0; },
    // what is worth reading before the page is up: the first two
    first: () => Promise.all([bring(things.find((T) => T.name === 'pad'))]),
  };
}
