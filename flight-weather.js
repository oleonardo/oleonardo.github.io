// The weather out there: three regions of the galaxy with a sky of their own, each with a core
// in the still of its middle that makes the guide into something else (what of it changes is
// avatar-evo.js's; what it can do from then on, flight.js's).
//
//   neural  a storm of ions: a great wheel of dark cloud turning round an eye, lightning in it
//   wings   the solar wind: curtains of light, and a stream that carries along whoever is in it
//   gen     a fog of noise: grain and nothing else, till near its middle the noise falls into
//           place, and is him, as tall as a tower
//
// The clouds are looked through a step at a time (a volume, not a picture of one), smaller than
// the screen, and laid back into the scene at the depth they are at (see draw, and lay).
import * as THREE from 'three';
import { TRACK } from './flight-map.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const mix = (a, b, k) => a + (b - a) * k;

// key: what it gives; where: what the place is called; say: what it does, in the card's words.
// c, r: where, how far out; up: the way it stands (the storm's axle; the wind's is where it
// blows to); eye: the still of its middle, of r
// (none of them is on the way from one place to the next: each is a turn off it, seen from there
// and flown to on purpose, twice as far from the road as it is wide)
export const SKIES = [
  { key: 'neural', where: 'Tempestade de íons', name: 'Rede neural', say: 'Os raios viram sinapses: ele sente as rochas por perto e reage sozinho.', c: new V3(2300, 430, -2150), r: 760, up: new V3(-0.10, 0.87, 0.48).normalize(), eye: 0.2 },
  { key: 'wings', where: 'Vento solar', name: 'Aprendizado por reforço', say: 'Cada rajada ensinou algo: nascem asas, mais rápidas e firmes nas curvas.', c: new V3(2250, 400, -5050), r: 720, up: new V3(-0.62, 0.10, 0.78).normalize(), eye: 0.16 },
  { key: 'gen', where: 'Névoa de ruído', name: 'IA generativa', say: 'Do ruído nasce a forma: cada disparo gera mais dois.', c: new V3(1950, 400, 2000), r: 640, up: new V3(0, 1, 0), eye: 0.24 },
];
export const ALL_THREE = { name: 'Inteligência integrada', say: 'Percebe, aprende e cria: três climas, um robô novo. Quem decide é você.' };

// ---------------------------------------------------------------------------
// What clouds are made of: a block of noise that goes on for ever, read in all three ways.
// r: billows; g: large cells, b: small ones (what eats at their edges); a: soft, plain noise
// ---------------------------------------------------------------------------
export const BLOCK_FS = `
varying vec2 vP;
uniform float uZ;
vec3 hh(vec3 p, float n) {
  p = mod(p, n);
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453123);
}
float gr(vec3 p, float n) {
  vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
#define G(o) dot(hh(i + o, n) * 2.0 - 1.0, f - o)
  return mix(mix(mix(G(vec3(0, 0, 0)), G(vec3(1, 0, 0)), u.x), mix(G(vec3(0, 1, 0)), G(vec3(1, 1, 0)), u.x), u.y),
             mix(mix(G(vec3(0, 0, 1)), G(vec3(1, 0, 1)), u.x), mix(G(vec3(0, 1, 1)), G(vec3(1, 1, 1)), u.x), u.y), u.z);
}
float wo(vec3 p, float n) {
  vec3 i = floor(p), f = fract(p);
  float d = 1.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z)), r = g + hh(i + g, n) - f;
    d = min(d, dot(r, r));
  }
  return 1.0 - sqrt(d);
}
void main() {
  vec3 p = vec3(vP * 0.5 + 0.5, uZ);
  float a = gr(p * 4.0, 4.0) * 0.55 + gr(p * 8.0, 8.0) * 0.28 + gr(p * 16.0, 16.0) * 0.14;
  float w4 = wo(p * 4.0, 4.0), w8 = wo(p * 8.0, 8.0), w16 = wo(p * 16.0, 16.0);
  float g = w4 * 0.62 + w8 * 0.26 + w16 * 0.12, b = w8 * 0.58 + w16 * 0.42;
  float soft = clamp(a * 0.95 + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(clamp((soft - (g - 1.0) * 0.55) * 0.72, 0.0, 1.0), g, b, soft);
}
`;

// ---------------------------------------------------------------------------
// The clouds themselves
// ---------------------------------------------------------------------------
const VOL_VS = `
uniform vec3 uC;
uniform float uR;
varying vec3 vDir;
void main() {
  vec3 w = uC + position * uR * 1.12;
  vDir = w - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;
const VOL_FS = `
precision highp float;
precision highp sampler3D;
layout(location = 0) out vec4 oC;
layout(location = 1) out vec4 oD;
varying vec3 vDir;
uniform sampler3D uN;
uniform vec3 uC;
uniform mat3 uM;      // the world, as the region stands
uniform float uR, uK, uTime, uTurn, uGone;
uniform float uFine;  // (the wind: how many of its curtains there are, to what there were of so much sky)
uniform float uGlow;  // (the fog: how much light he gives, in there)
uniform vec3 uSunL;   // the sun, there
uniform vec4 uF[4];   // what flashes in it: where (there), how bright
uniform vec3 uFC;     // of what colour
float gNear;          // how near what is looked at is: what is right by us has more to it
// (the smallest of it, that only who flies through it sees)
float close1(vec3 p) { vec4 h = texture(uN, p); return gNear * ((1.0 - h.g) * 0.7 + (1.0 - h.b) * 0.6 - 0.52); }
#if KIND == 0
// A wheel: high round the eye, low and torn at its rim, its arms wound round it. What it is
// made of goes round with it.
float body(vec3 q, bool fine) {
  float r = length(q.xz), tall = mix(0.42, 0.15, smoothstep(0.18, 0.92, r));
  float y = abs(q.y - 0.10 * smoothstep(0.55, 0.15, r)) / tall;
  if (r > 1.0 || y > 1.0) return 0.0;
  float a = uTurn + 2.7 * log(r + 0.10), c = cos(a), s = sin(a);
  vec3 p = vec3(c * q.x - s * q.z, q.y, s * q.x + c * q.z);
  float arm = 0.5 + 0.5 * (p.x * p.x - p.z * p.z) / (r * r + 1e-4);
  // (torn along its under side, and round the eye: no straight edge to it anywhere)
  float torn = texture(uN, p * vec3(1.9, 0.9, 1.9) + 0.31).a - 0.5;
  y = max(0.0, y + 0.75 * torn);
  float wall = smoothstep(EYE * 0.92, EYE * 1.55, r + 0.05 * (1.0 - y) + 0.17 * torn), rim = 1.0 - smoothstep(0.42, 1.0, r);
  float env = wall * rim * (1.0 - smoothstep(0.45, 1.0, y));
  if (env < 0.01) return 0.0;
  // (how much of the sky there it fills: all of it by the eye, its arms farther out; and what
  // is left of that, once the billows are taken out of it, and the small ones out of those)
  float cov = env * mix(0.98, mix(0.42, 1.0, smoothstep(0.22, 0.80, arm)), smoothstep(0.22, 0.42, r));
  float n = smoothstep(0.30, 0.70, texture(uN, p * vec3(1.15, 1.5, 1.15) + vec3(0.0, uTime * 0.006, 0.0)).r);
  float d = (n - 1.0 + cov) / max(cov, 0.1);
  if (d <= 0.0) return 0.0;
  if (fine) {
    vec4 m = texture(uN, p * vec3(3.3, 4.1, 3.3) - vec3(uTime * 0.012, 0.0, uTime * 0.009));
    float e = (1.0 - m.g) * 0.75 + (1.0 - m.b) * 0.35;
    if (gNear > 0.0) e = clamp(e + 0.9 * close1(p * vec3(9.7, 11.0, 9.7) + 0.2), 0.0, 1.3);
    d = (d - e * 0.55) / (1.0 - e * 0.55);
  }
  return clamp(d * 1.7, 0.0, 1.0);
}
#elif KIND == 1
// Curtains: sheets of light that stand on their lower edge and fade upward, folded by the
// stream that goes along them.
vec4 sheet(vec3 q) {
  float t = uTime * 0.035;
  // (it wears out toward its ends, not all of it at one distance)
  float out1 = length(q * vec3(0.95, 1.15, 0.80)) + 0.55 * (texture(uN, vec3(q.x * 0.8, 0.7, q.z * 0.7 - t)).a - 0.5);
  float env = 1.0 - smoothstep(0.30, 0.94, out1);
  if (env <= 0.0) return vec4(0.0);
  vec4 n = texture(uN, vec3(q.x * 0.34 + 0.3, q.y * 0.10, q.z * 0.50 - t));
  vec4 m = texture(uN, vec3(q.x * 0.9, q.y * 0.14 + 0.4, q.z * 1.55 - t * 2.4));
  float s = q.x * 1.55 * uFine + (n.a - 0.5) * 2.3 + (m.a - 0.5) * 0.42, k = floor(s + 0.5), f = abs(s - k);
  float thin = exp(-f * f * 210.0) + 0.13 * exp(-f * f * 18.0);
  float foot = -0.34 + 0.22 * sin(k * 2.7 + q.z * 1.7) + (m.a - 0.5) * 0.36, y = q.y - foot;
  // (rays up it, and a bright hem)
  float ray = texture(uN, vec3(q.x * 2.2 + k * 0.37, 0.13, q.z * 3.4 * uFine - t * 3.0)).g;
  float up = smoothstep(-0.03, 0.03, y) * exp(-max(0.0, y) * mix(5.2, 1.7, ray));
  float hem = exp(-pow(y * 24.0, 2.0)) * 0.55 * (0.4 + ray);
  float still = smoothstep(EYE * 0.55, EYE * 1.5, length(q));
  float g = thin * (up * (0.12 + 1.5 * ray * ray * ray) + hem) * env * still;
  vec3 c = mix(vec3(1.0, 0.56, 0.17), vec3(0.94, 0.26, 0.17), smoothstep(0.0, 0.26, y));
  c = mix(c, vec3(0.34, 0.13, 0.42), smoothstep(0.18, 0.62, y));
  c = mix(vec3(1.0, 0.70, 0.32), c, smoothstep(0.0, 0.05, abs(y)));
  return vec4(c * g, g);
}
#else
// A fog with no shape at all: only thicker and thinner.
float body(vec3 q, bool fine) {
  float r = length(q);
  if (r > 1.0) return 0.0;
  // (drawn out into tongues, thin in places: a bank of it, and no ball)
  vec4 n = texture(uN, q * vec3(0.9, 1.25, 0.9) + vec3(uTime * 0.008, 0.0, uTime * 0.005));
  float lies = length(q * vec3(1.0, 1.35, 1.0)) + 1.25 * (texture(uN, q * 0.36 + 0.21).a - 0.5) + 0.4 * (n.a - 0.5);
  float env = (1.0 - smoothstep(0.20, 0.95, lies)) * (1.0 - smoothstep(0.80, 1.0, r)) * smoothstep(EYE * 0.7, EYE * 2.0, r);
  if (env < 0.01) return 0.0;
  float d = (smoothstep(0.30, 0.70, n.r) - 1.0 + env) / max(env, 0.1);
  if (d <= 0.0) return 0.0;
  if (fine) { vec4 m = texture(uN, q * 2.9 - vec3(0.0, uTime * 0.016, 0.0)); float e = (1.0 - m.g) * 0.5 + (1.0 - m.b) * 0.5; if (gNear > 0.0) e = clamp(e + close1(q * 8.3), 0.0, 1.3); d = (d - e * 0.5) / (1.0 - e * 0.5); }
  return clamp(d * 1.4, 0.0, 1.0);
}
#endif
void main() {
  vec3 rd = normalize(vDir), o = uM * (cameraPosition - uC) / uR, d = uM * rd;
  float b = dot(o, d), c0 = dot(o, o) - 1.0, h = b * b - c0;
  if (h <= 0.0) discard;
  h = sqrt(h);
  float t0 = max(0.0, -b - h), t1 = -b + h;
#if KIND == 0
  // (a wheel is flat: only what there is between its two sides)
  float ya = (-0.42 - o.y) / d.y, yb = (0.52 - o.y) / d.y;
  t0 = max(t0, min(ya, yb));
  t1 = min(t1, max(ya, yb));
#endif
  if (t1 <= t0) discard;
  float in1 = 1.0 - smoothstep(0.0, 0.12, t0), L = t1 - t0;
  // (each pixel of four by four starts at a step of its own; what comes of the sixteen is one: EVEN_FS)
  ivec2 g = ivec2(gl_FragCoord.xy) & 3, g1 = g & 1, g2 = g >> 1;
  float j = (float(((g1.x ^ g1.y) * 2 + g1.y) * 4 + (g2.x ^ g2.y) * 2 + g2.y) + 0.5) / 16.0;
  vec3 acc = vec3(0.0);
  float tr = 1.0, far = 0.0, sum = 0.0;
  float mu = dot(d, uSunL);
  float ph = 0.55 + 1.5 * pow(max(0.0, mu), 6.0) + 0.25 * mu * mu;
  // (slate, but toward the sun: there every edge of it burns)
  vec3 sunC = mix(vec3(0.115, 0.132, 0.190), vec3(1.5, 0.70, 0.28), smoothstep(-0.25, 1.0, mu) * smoothstep(-0.25, 1.0, mu));
  for (int i = 0; i < STEPS; i++) {
    float u0 = (float(i) + j) / float(STEPS), u = mix(u0, u0 * u0, in1 * 0.85);
    float dt = L * mix(1.0, 2.0 * u0, in1 * 0.85) / float(STEPS), t = t0 + L * u;
    vec3 q = o + d * t;
    gNear = 1.0 - smoothstep(120.0, 460.0, t * uR);
    // (none of it right before our eyes: that is where he flies)
#if KIND == 0
    // (and in the storm there is a hollow of it round him, the walls of it as torn as the rest)
    float near = smoothstep(26.0, 250.0, t * uR + 190.0 * (texture(uN, q * 1.7 + 0.13).a - 0.5));
#else
    float near = smoothstep(6.0, 58.0, t * uR);
#endif
#if KIND == 1
    vec4 s = sheet(q) * near;
    acc += tr * s.rgb * dt * 7.5;
    float al = 1.0 - exp(-s.a * dt * 1.8);
    far += tr * al * t;
    sum += tr * al;
    tr *= 1.0 - al;
#else
    float den = body(q, true) * near;
    if (den > 0.004) {
#if KIND == 0
      float sh = body(q + uSunL * 0.045, false) * 0.55 + body(q + uSunL * 0.13, false) * 0.9;
      float lit = exp(-sh * 4.6) * (1.0 - 0.7 * exp(-den * 4.0));
      // (warm where the sun gets to it, ink where it does not; a little sky from above)
      vec3 col = sunC * lit + mix(vec3(0.004, 0.007, 0.016), vec3(0.018, 0.032, 0.058), clamp(q.y * 2.6 + 0.45, 0.0, 1.0)) * (1.15 - 0.75 * den);
      // (charged, it glows by itself, here and there: from inside there is no sun to see it by)
      vec4 w0 = texture(uN, q * vec3(1.3, 2.0, 1.3) + vec3(uTime * 0.010, 0.4, -uTime * 0.007));
      col += mix(vec3(0.020, 0.050, 0.130), vec3(0.075, 0.050, 0.150), w0.g) * smoothstep(0.50, 0.78, w0.a) * (1.2 - den) * 0.85;
      // (its edges, all round him, by the light there is in it: cold from over them, a last of the sun)
      col += in1 * exp(-den * 3.2) * (mix(vec3(0.030, 0.048, 0.092), vec3(0.090, 0.125, 0.205), clamp(d.y * 0.9 + 0.5, 0.0, 1.0)) + vec3(0.34, 0.15, 0.055) * smoothstep(-0.1, 0.9, mu));
      col *= mix(1.0, 0.55 + 0.75 * exp(-den * 2.0), in1);
      float al = 1.0 - exp(-den * dt * mix(25.0, 17.0, in1));
#else
      float lit = exp(-(body(q + uSunL * 0.07, false) * 0.6 + body(q + uSunL * 0.2, false)) * 2.6);
      vec3 col = mix(vec3(0.008, 0.012, 0.018), vec3(0.026, 0.033, 0.042), clamp(q.y * 0.7 + 0.5, 0.0, 1.0)) + mix(vec3(0.058, 0.068, 0.082), vec3(0.27, 0.19, 0.14), smoothstep(-0.1, 1.0, mu)) * lit;
      // (he is the light in it)
      col += vec3(0.012, 0.135, 0.118) * uGlow * exp(-dot(q, q) * 6.5) * (0.35 + 0.65 * lit);
      float al = 1.0 - exp(-den * dt * 15.0);
#endif
      for (int k = 0; k < 4; k++) { vec3 w = q - uF[k].xyz; float r2 = dot(w, w) * uFine * uFine * 2.0; col += uFC * uF[k].w * (0.030 / (0.012 + r2 * 3.4)) * exp(-r2 * 7.0) * (0.25 + 0.75 * den) * 0.8; }
      acc += tr * al * col;
      far += tr * al * t;
      sum += tr * al;
      tr *= 1.0 - al;
      if (tr < 0.015) break;
    }
#endif
  }
  float al = 1.0 - tr;
  if (al < 0.002 && acc.r + acc.b < 0.002) discard;
  oC = vec4(acc * uK, al * uK);
  oD = vec4(far / max(sum, 1e-4) * uR * al * uK, 0.0, 0.0, al * uK);
}
`;

// Each four by four of it, evened out.
const EVEN_FS = `
precision highp float;
layout(location = 0) out vec4 oC;
layout(location = 1) out vec4 oD;
uniform sampler2D uA, uB;
uniform vec2 uPx;
void main() {
  vec2 u = gl_FragCoord.xy * uPx;
  oC = oD = vec4(0.0);
  for (int i = 0; i < 4; i++) { vec2 q = u + uPx * (vec2(i & 1, i >> 1) * 2.0 - 1.5); oC += 0.25 * texture(uA, q); oD += 0.25 * texture(uB, q); }
}
`;

// Laid into the scene: over what is behind them, under what is before.
const LAY_VS = `
varying vec2 vU;
varying vec3 vR;
uniform vec3 uTan;
void main() { vU = position.xy * 0.5 + 0.5; vR = vec3(position.xy * uTan.xy, -1.0); gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const LAY_FS = `
precision highp float;
layout(location = 0) out vec4 oC;
varying vec2 vU;
varying vec3 vR;
uniform sampler2D uA, uB;
uniform vec2 uP; // the two of the projection that depth goes by
void main() {
  vec2 u = vU + 1.0 / vec2(textureSize(uA, 0)); // (evened out twice, each time half a texel off)
  vec4 c = texture(uA, u);
  if (c.a < 0.002 && c.r + c.g + c.b < 0.002) discard;
  vec4 d = texture(uB, u);
  float z = max(1.0, d.a > 0.001 ? d.r / d.a / length(vR) : 1e4);
  gl_FragDepth = clamp((uP.y / z - uP.x) * 0.5 + 0.5, 0.0, 0.99999);
  oC = c;
}
`;

// ---------------------------------------------------------------------------
// Lightning: from joint to joint, each a capsule of light that faces us
// ---------------------------------------------------------------------------
const BOLT_VS = `
attribute vec4 aA; // from; how wide
attribute vec4 aB; // to; which bolt it is of
attribute float aE; // how far along that
#ifdef LOCAL
uniform mat4 uW;
uniform float uJig;
#else
uniform vec4 uS[SLOTS]; // of each: how bright, how far it has got, of whom (0 the storm, 1 his), its dice
#endif
uniform float uTime, uLeast; // (uLeast: a pixel, at a distance of 1)
varying vec4 vB; // across, along; half its length; which end
varying vec3 vK;
varying float vZ;
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#ifdef LOCAL
  vec4 S = vec4(uJig, 1.0, 1.0, 0.0);
  vec3 a0 = (uW * vec4(aA.xyz, 1.0)).xyz, b0 = (uW * vec4(aB.xyz, 1.0)).xyz;
  float k = S.x * (0.45 + 1.6 * pow(0.5 + 0.5 * sin(uTime * 5.0 - aE * 6.283), 6.0));
#else
  vec4 S = uS[int(aB.w + 0.5)];
  vec3 a0 = aA.xyz, b0 = aB.xyz;
  float k = S.x;
  if (aE > S.y) return;
#endif
  if (k < 0.004 || aA.w <= 0.0) return;
  vec3 a = (viewMatrix * vec4(a0, 1.0)).xyz, b = (viewMatrix * vec4(b0, 1.0)).xyz;
  if (a.z > -1.0 && b.z > -1.0) return;
  if (a.z > -1.0) a = mix(b, a, (-1.0 - b.z) / (a.z - b.z));
  if (b.z > -1.0) b = mix(a, b, (-1.0 - a.z) / (b.z - a.z));
  vec3 m = position.y < 0.0 ? a : b;
  // (H: half its length by its width, one for both ends of it, however much nearer one is)
  float w = clamp(aA.w, -m.z * uLeast * 1.1, -m.z * uLeast * 4.2), W = w * 7.0, zm = -0.5 * (a.z + b.z);
  vec2 dir = b.xy / -b.z - a.xy / -a.z;
  float l = length(dir);
  dir = l > 1e-6 ? dir / l : vec2(1.0, 0.0);
  vec3 p = m;
  p.xy += vec2(-dir.y, dir.x) * position.x * W + dir * position.y * W;
  float H = length(b - a) * 0.5 / clamp(aA.w, zm * uLeast * 1.1, zm * uLeast * 4.2);
  vB = vec4(position.x * 7.0, position.y * (H + 7.0), H, 0.0);
  vK = vec3(k * min(1.0, aA.w / w * 1.6), S.z, aE);
  vZ = -p.z;
  gl_Position = projectionMatrix * vec4(p, 1.0);
}
`;
const BOLT_FS = `
precision highp float;
varying vec4 vB;
varying vec3 vK;
varying float vZ;
#ifndef LOCAL
uniform sampler2D uA, uB;
uniform vec2 uRes;
#endif
void main() {
  float r = length(vec2(vB.x, max(0.0, abs(vB.y) - vB.z)));
  if (r > 7.0) discard;
  vec3 tint = mix(vec3(0.34, 0.52, 1.0), vec3(0.10, 0.86, 0.70), vK.y);
#ifdef LOCAL
  vec3 c = mix(tint, vec3(0.75, 1.0, 0.95), 0.35) * exp(-r * r * 1.1) * 1.5 + tint * exp(-r * 0.9) * 0.30;
#else
  vec3 c = vec3(0.92, 0.97, 1.0) * exp(-r * r * 1.1) * 7.0 + tint * (exp(-r * 0.85) * 1.5 + exp(-r * r * 0.10) * 0.22);
#endif
  c *= smoothstep(7.0, 3.5, r) * vK.x;
#ifndef LOCAL
  // (how much of the cloud there is before it)
  vec2 u = gl_FragCoord.xy * uRes;
  vec4 d = texture2D(uB, u);
  float f = d.a > 0.01 ? d.r / d.a : 1e5;
  c *= 1.0 - 0.88 * texture2D(uA, u).a * smoothstep(f * 0.55, f * 1.7, vZ) * (1.0 - vK.y);
#endif
  gl_FragColor = vec4(c, 1.0);
}
`;

// ---------------------------------------------------------------------------
// What is in the air there: driven grains, each drawn out the way it goes by; in the fog, only
// a grain that is never twice in one place
// ---------------------------------------------------------------------------
const GRIT_VS = `
attribute vec4 aP;
uniform vec3 uEye, uGo, uBlown; // the eye; how far a grain goes by it in a blink; how far they have been blown
uniform float uBox, uThin, uAspect, uTick, uK;
varying vec2 vA;
varying float vL;
vec3 h3(float n) { return fract(sin(vec3(n, n + 1.7, n + 5.3)) * 43758.5453); }
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vec3 at = uTick > 0.0 ? h3(aP.w * 91.7 + floor(uTick + aP.x * 7.0) * 0.731) : aP.xyz;
  vec3 p = (fract(at + (uBlown - uEye) / uBox + 0.5) - 0.5) * uBox + uEye;
  vec4 a = projectionMatrix * viewMatrix * vec4(p, 1.0), b = projectionMatrix * viewMatrix * vec4(p + uGo, 1.0);
  if (a.w < 0.6 || b.w < 0.6) return;
  vec2 d = (b.xy / b.w - a.xy / a.w) * vec2(uAspect, 1.0);
  float l = length(d);
  vec2 dir = l > 1e-5 ? d / l : vec2(1.0, 0.0);
  vec4 o = position.y < 0.0 ? a : b;
  float w = uThin * (0.7 + min(1.9, 22.0 / a.w)) * (0.6 + 0.9 * fract(aP.w * 13.0));
  o.xy += (vec2(-dir.y / uAspect, dir.x) * position.x + vec2(dir.x / uAspect, dir.y) * position.y) * w * o.w;
  gl_Position = o;
  float far = length(p - uEye) / (uBox * 0.5);
  vA = vec2(uK * smoothstep(1.0, 0.4, far) * smoothstep(4.0, 16.0, a.w) / (1.0 + l * 3.0), aP.w);
  vL = position.y;
}
`;
const GRIT_FS = `
varying vec2 vA;
varying float vL;
uniform vec3 uT0, uT1;
void main() { gl_FragColor = vec4(mix(uT0, uT1, step(0.72, vA.y)) * vA.x * (0.35 + 0.65 * fract(vA.y * 9.0)) * (0.55 + 0.45 * vL), 1.0); }
`;

// Him, out of the noise: where each point of him is, and how near it is to being there.
const FORM_VS = `
attribute vec4 aD; // dice
attribute float aL; // whether it is of its light
uniform vec3 uC;
uniform float uTall, uSize, uSpread, uForm, uTime, uPx, uK, uYaw, uFall;
uniform vec3 uTo; // (what he falls into)
varying vec3 vC;
vec3 h3(float n) { return fract(sin(vec3(n, n + 1.7, n + 5.3)) * 43758.5453) * 2.0 - 1.0; }
void main() {
  // (a step of it at a time, as such a thing is made: the noise is thrown again at each, less
  // of it every time)
  float my = smoothstep(0.0, 1.0, clamp(uForm * 1.7 - aD.x * 0.7, 0.0, 1.0));
  float tick = floor(uTime * 11.0 + aD.y * 11.0);
  vec3 far = h3(aD.z * 77.0 + tick * 0.0137 * (1.0 - my));
  far = far * uSpread * (0.35 + 0.65 * aD.w);
  float c = cos(uYaw), s = sin(uYaw);
  vec3 t = vec3(c * position.x + s * position.z, position.y, -s * position.x + c * position.z) * uTall;
  vec3 jit = h3(aD.y * 31.0 + tick) * uSpread * 0.10 * (1.0 - my) * (1.0 - my) + h3(aD.y * 17.0 + tick) * uTall * 0.0035;
  vec3 p = uC + mix(far, t, my * my) + jit;
  // (and at the end all of it down into him, who has come for it)
  float g = clamp(uFall * 1.8 - aD.w * 0.8, 0.0, 1.0);
  g = g * g;
  float a = g * (3.0 + 5.0 * aD.x);
  vec3 r = p - uTo;
  r.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * r.xz;
  p = uTo + r * (1.0 - g);
  vec4 v = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * v;
  float d = max(1.0, -v.z);
  gl_PointSize = clamp(uPx * (0.34 + 0.30 * aD.y) * (1.0 + 0.8 * my) * uSize / d, 1.3, 7.0) * (d < 1.5 ? 0.0 : 1.0);
  vec3 cold = vec3(0.52, 0.60, 0.68) * (0.35 + 0.65 * aD.y), his = mix(vec3(0.10, 0.70, 0.60), vec3(0.62, 1.0, 0.94), aD.x * aD.x);
  his = mix(his, vec3(1.5, 2.2, 2.1), aL);
  vC = mix(cold * 0.75, his * 1.55, my) * uK * smoothstep(3.0, 22.0, d) * (1.0 - 0.7 * g);
}
`;
const FORM_FS = `
varying vec3 vC;
void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0) discard; gl_FragColor = vec4(vC * (1.0 - r) * (1.0 - r), 1.0); }
`;

// ---------------------------------------------------------------------------
// noise: the block (a 3D texture, being baked); kit, relics, shots: what else there is to draw
// with; tri: a triangle over all of the screen
export function createWeather({ scene, time, sun, low, kit, relics, noise, tri, dice }) {
  const rnd = dice(4051);
  const STEPS = low ? [26, 24, 14] : [58, 56, 34], SMALL = low ? 0.42 : 0.5;
  const quad = new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3);

  // ---------- the regions ----------
  const sphere = new THREE.IcosahedronGeometry(1, 3), sky = new THREE.Scene();
  const zones = SKIES.map((K, i) => {
    // (as it stands: y its axle; the wind's z the way it blows)
    const y = i === 1 ? new V3(0, 1, 0).addScaledVector(K.up, -K.up.y).normalize() : K.up.clone();
    const z = i === 1 ? K.up.clone() : new V3(0, 0, 1).addScaledVector(y, -y.z).normalize(), x = new V3().crossVectors(y, z).normalize();
    const M = new THREE.Matrix3().set(x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z);
    const flashes = Array.from({ length: 4 }, () => new THREE.Vector4());
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VOL_VS, fragmentShader: VOL_FS, defines: { KIND: i, STEPS: STEPS[i], EYE: K.eye.toFixed(3) },
      uniforms: { uN: { value: noise }, uC: { value: K.c }, uM: { value: M }, uR: { value: K.r }, uFine: { value: Math.pow(K.r / [300, 270, 215][i], 0.62) }, uGlow: { value: 0 }, uK: { value: 0 }, uTime: time, uTurn: { value: 0 }, uGone: { value: 0 }, uSunL: { value: sun.value.clone().applyMatrix3(M) }, uF: { value: flashes }, uFC: { value: new V3(0.50, 0.66, 1.0) } },
      transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, side: THREE.BackSide,
    });
    const m = new THREE.Mesh(sphere, mat);
    m.frustumCulled = false;
    m.visible = false;
    sky.add(m);
    return { ...K, i, x, y, z, M, m, U: mat.uniforms, k: 0, in: 0, eyeK: 0, d: 1e9, got: false, on: 0, next: 1, flick: flashes.map(() => ({ t: 9, k: 0 })), calm: 0 };
  });

  // ---------- drawn small, and laid back in ----------
  let rt = null, even = null;
  const size = { w: 0, h: 0 };
  const E1 = { uA: { value: null }, uB: { value: null }, uPx: { value: new THREE.Vector2() } }, evenScene = new THREE.Scene();
  const evener = new THREE.Mesh(tri, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: EVEN_FS, uniforms: E1, depthTest: false, depthWrite: false }));
  evener.frustumCulled = false;
  evenScene.add(evener);
  const L = { uA: { value: null }, uB: { value: null }, uP: { value: new THREE.Vector2() }, uTan: { value: new V3() } };
  const sheet = new THREE.Mesh(tri, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: LAY_VS, fragmentShader: LAY_FS, uniforms: L, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: true }));
  sheet.frustumCulled = false;
  sheet.visible = false;
  sheet.renderOrder = 12; // (over the airs of the worlds, under what shines)
  scene.add(sheet);
  function resize(w, h) {
    const W = Math.max(2, Math.round(w * SMALL)), H = Math.max(2, Math.round(h * SMALL));
    if (W === size.w && H === size.h) return;
    size.w = W;
    size.h = H;
    if (rt) { rt.dispose(); even.dispose(); }
    rt = null;
  }
  const seen = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere();
  // the clouds of this moment, before the scene is drawn that they are laid into
  function draw(renderer, camera) {
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    seen.setFromProjectionMatrix(pv);
    let any = false;
    for (const Z of zones) {
      ball.center.copy(Z.c);
      ball.radius = Z.r;
      Z.m.visible = Z.k > 0.004 && seen.intersectsSphere(ball);
      Z.m.renderOrder = -Z.c.distanceTo(camera.position);
      any = any || Z.m.visible;
    }
    sheet.visible = any;
    if (!any) { BU.uA.value = BU.uB.value = none; return; }
    if (!rt) {
      const own = () => new THREE.WebGLRenderTarget(size.w, size.h, { count: 2, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false });
      rt = own();
      even = own();
      E1.uPx.value.set(1 / size.w, 1 / size.h);
    }
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(sky, camera);
    // (twice: once leaves a trace of the four by four wherever the cloud thickens fast)
    for (const [from, to] of [[rt, even], [even, rt]]) {
      [E1.uA.value, E1.uB.value] = from.textures;
      renderer.setRenderTarget(to);
      renderer.render(evenScene, camera);
    }
    renderer.setClearColor(0x000000, 1);
    renderer.setRenderTarget(null);
    L.uA.value = BU.uA.value = rt.textures[0];
    L.uB.value = BU.uB.value = rt.textures[1];
    const e = camera.projectionMatrix.elements, th = Math.tan((camera.fov * Math.PI) / 360);
    L.uP.value.set(e[10], e[14]);
    L.uTan.value.set(th * camera.aspect, th, 1);
  }

  // ---------- lightning ----------
  const SLOTS = 8, SEG = low ? 44 : 84, none = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  none.needsUpdate = true;
  const BU = { uS: { value: Array.from({ length: SLOTS }, () => new THREE.Vector4()) }, uTime: time, uLeast: { value: 0.001 }, uA: { value: none }, uB: { value: none }, uRes: { value: new THREE.Vector2(1, 1) } };
  function lines(n, uniforms, defines, order) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', quad);
    g.setIndex([0, 1, 2, 1, 3, 2]);
    const at = (k) => new THREE.InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage), A = at(4), B = at(4), E = at(1);
    g.setAttribute('aA', A);
    g.setAttribute('aB', B);
    g.setAttribute('aE', E);
    g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: BOLT_VS, fragmentShader: BOLT_FS, uniforms, defines, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }));
    m.frustumCulled = m.visible = false;
    m.renderOrder = order;
    scene.add(m);
    return { m, A, B, E };
  }
  const bolts = lines(SLOTS * SEG, BU, { SLOTS }, 13), slots = Array.from({ length: SLOTS }, () => ({ t: 9, T: 1, k: 0, his: 0, tie: null, dice: 0 }));
  const a = new V3(), b = new V3(), c = new V3(), e1 = new V3(), e2 = new V3(), P = Array.from({ length: 33 }, () => new V3());
  const any1 = (o) => { const z = Math.random() * 2 - 1, q = Math.random() * TAU, r = Math.sqrt(1 - z * z); return o.set(r * Math.cos(q), z, r * Math.sin(q)); };
  // (a line from joint to joint, each half thrown off its middle, and each half of those less)
  function jag(from, to, n, rough) {
    P[0].copy(from);
    P[n].copy(to);
    const far = from.distanceTo(to);
    a.subVectors(to, from).normalize();
    e1.crossVectors(a, Math.abs(a.y) < 0.9 ? c.set(0, 1, 0) : c.set(1, 0, 0)).normalize();
    e2.crossVectors(a, e1);
    for (let s = n; s > 1; s >>= 1) {
      const off = far * rough * (s / n);
      for (let i = 0; i < n; i += s) {
        const q = Math.random() * TAU, r = off * (0.35 + 0.65 * Math.random());
        P[i + (s >> 1)].addVectors(P[i], P[i + s]).multiplyScalar(0.5).addScaledVector(e1, r * Math.cos(q)).addScaledVector(e2, r * Math.sin(q));
      }
    }
  }
  // One of them, all there at once. his: of his own making (his colour, nothing before it);
  // ends: more places it goes to, from somewhere along it; tie: it leaves from there, whichever
  // way that goes on
  function bolt(from, to, { wide = 1.1, rough = 0.17, his = 0, life = 0.42, k = 1, ends = null, tie = null, forks = 4 } = {}) {
    let s = 0;
    for (let i = 1; i < SLOTS; i++) if (slots[i].t / slots[i].T > slots[s].t / slots[s].T) s = i;
    const S = slots[s], base = s * SEG;
    Object.assign(S, { t: 0, T: life, k, his, dice: Math.random() * 9, tie: tie ? { p: tie, was: tie.clone() } : null });
    let n = 0;
    const put = (p, q, w, e) => { if (n >= SEG) return; const i = base + n++; bolts.A.setXYZW(i, p.x, p.y, p.z, w); bolts.B.setXYZW(i, q.x, q.y, q.z, s); bolts.E.setX(i, e); };
    const N = low ? 16 : 32, far = from.distanceTo(to), roots = [];
    jag(from, to, N, rough);
    for (let i = 0; i < N; i++) put(P[i], P[i + 1], wide * (1.15 - 0.5 * (i / N)), i / N);
    for (let f = 0; f < forks; f++) { const i = 2 + Math.floor(Math.random() * (N - 5)); roots.push([P[i].clone(), i / N, P[i + 1].clone().sub(P[i - 1]).normalize()]); }
    const go = ends ? ends.map((q) => { const i = Math.floor(N * (0.05 + 0.3 * Math.random())); return [P[i].clone(), i / N, q]; }) : [];
    for (const [p, e, q] of go) { jag(p, q, 8, rough * 0.9); for (let i = 0; i < 8; i++) put(P[i], P[i + 1], wide * 0.7, e + 0.4 * (i / 8)); }
    for (const [p, e, dir] of roots) {
      const reach = far * (0.12 + 0.22 * Math.random());
      b.copy(p).addScaledVector(dir, reach * 0.75).addScaledVector(any1(c), reach * 0.7);
      jag(p, b, 8, rough);
      for (let i = 0; i < 8; i++) put(P[i], P[i + 1], wide * 0.5 * (1 - i / 9), e + 0.3 * (i / 8));
    }
    for (let i = n; i < SEG; i++) bolts.A.setW(base + i, 0);
    bolts.A.needsUpdate = bolts.B.needsUpdate = bolts.E.needsUpdate = true;
    return S;
  }
  function stepBolts(dt, ship) {
    let any = false;
    slots.forEach((S, i) => {
      const u = BU.uS.value[i];
      if (S.t >= S.T) { u.x = 0; return; }
      S.t += dt;
      // (struck, and struck again down the same way, twice, and gone)
      const t = S.t / S.T, again = Math.max(Math.exp(-t * 9), 0.85 * Math.exp(-Math.abs(t - 0.24) * 16) * (t > 0.2 ? 1 : 0), 0.55 * Math.exp(-Math.abs(t - 0.46) * 11) * (t > 0.42 ? 1 : 0));
      u.set(S.k * again * (1 - ramp(t, 0.7, 1)) * (0.86 + 0.14 * Math.sin(S.t * 190 + S.dice)), 0.12 + S.t * 26, S.his, S.dice);
      any = true;
      if (S.tie) {
        a.subVectors(ship.p, S.tie.was);
        S.tie.was.copy(ship.p);
        for (let j = 0; j < SEG; j++) { const q = i * SEG + j, w = Math.pow(1 - Math.min(1, bolts.E.getX(q)), 2), v = Math.pow(1 - Math.min(1, bolts.E.getX(q) + 1 / 32), 2); bolts.A.setXYZ(q, bolts.A.getX(q) + a.x * w, bolts.A.getY(q) + a.y * w, bolts.A.getZ(q) + a.z * w); bolts.B.setXYZ(q, bolts.B.getX(q) + a.x * v, bolts.B.getY(q) + a.y * v, bolts.B.getZ(q) + a.z * v); }
        bolts.A.needsUpdate = bolts.B.needsUpdate = true;
      }
    });
    bolts.m.visible = any;
  }

  // ---------- in the air ----------
  const NG = low ? 380 : 1200;
  const GU = { uEye: { value: new V3() }, uGo: { value: new V3() }, uBlown: { value: new V3() }, uBox: { value: 120 }, uThin: { value: 0.001 }, uAspect: { value: 1 }, uTick: { value: 0 }, uK: { value: 0 }, uT0: { value: new V3() }, uT1: { value: new V3() } };
  const grit = (() => {
    const g = new THREE.InstancedBufferGeometry(), p = new Float32Array(NG * 4);
    g.setAttribute('position', quad);
    g.setIndex([0, 1, 2, 1, 3, 2]);
    for (let i = 0; i < p.length; i++) p[i] = rnd();
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(p, 4));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: GRIT_VS, fragmentShader: `precision highp float;\n${GRIT_FS}`, uniforms: GU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    m.frustumCulled = m.visible = false;
    m.renderOrder = 21;
    scene.add(m);
    return m;
  })();
  const GRIT = [[[0.44, 0.60, 1.0], [0.95, 0.97, 1.0], 1.3], [[1.0, 0.55, 0.18], [1.0, 0.86, 0.60], 1.25], [[0.52, 0.56, 0.60], [0.80, 0.84, 0.88], 0.75]];

  // ---------- him, out of the noise ----------
  // (as tall as a mountain: he is what one steers by, from the far end of the road)
  const NF = low ? 7000 : 26000, FZ = zones[2], TALL = 400, SIZE = 2.6;
  const FU = { uC: { value: FZ.c }, uTall: { value: TALL }, uSize: { value: SIZE }, uSpread: { value: FZ.r * 0.42 }, uForm: { value: 0 }, uTime: time, uPx: { value: 800 }, uK: { value: 0 }, uYaw: { value: 0 }, uFall: { value: 0 }, uTo: { value: new V3() } };
  const form = (() => {
    const g = new THREE.BufferGeometry(), d = new Float32Array(NF * 4), p = new Float32Array(NF * 3);
    for (let i = 0; i < d.length; i++) d[i] = rnd();
    // (till it is known what he looks like: a ball)
    for (let i = 0; i < NF; i++) { any1(a).multiplyScalar(0.3).toArray(p, i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aD', new THREE.BufferAttribute(d, 4));
    g.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(NF), 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: FORM_VS, fragmentShader: `precision highp float;\n${FORM_FS}`, uniforms: FU, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    m.frustumCulled = m.visible = false;
    m.renderOrder = 14; // (through the fog, that is: it is lit from in there)
    scene.add(m);
    return m;
  })();
  let known = false, yawK = 0;
  // (his shape, as points, each in his own heights from his middle: avatar-scene.js has it)
  function shape() {
    const him = window.avatarGuide, P1 = him && him.cast ? him.cast(NF) : null;
    if (!P1) return;
    form.geometry.attributes.position.array.set(P1.p);
    form.geometry.attributes.aL.array.set(P1.lit);
    form.geometry.attributes.position.needsUpdate = form.geometry.attributes.aL.needsUpdate = true;
    known = true;
  }

  // ---------- the cores ----------
  // The case is the others' own (flight-relics.js), larger; what is in it is drawn in light: a
  // net, a pair of wings, a figure that never quite settles.
  const BIG = 5.6, HEART = 96;
  const HU = { uW: { value: new THREE.Matrix4() }, uJig: { value: 0 }, uTime: time, uLeast: BU.uLeast };
  const heart = lines(HEART, HU, { LOCAL: 1, SLOTS: 1 }, 15);
  const hearts = (() => {
    const out = [], P1 = new THREE.IcosahedronGeometry(1, 0).attributes.position, dots = [];
    for (let i = 0; i < P1.count; i++) { const v = new V3().fromBufferAttribute(P1, i); if (!dots.some((q) => q.distanceTo(v) < 0.1)) dots.push(v); }
    const net = [];
    dots.forEach((p, i) => { net.push([p, p, 0.075, i / 12]); dots.forEach((q, j) => { if (j > i && p.distanceTo(q) < 1.2) net.push([p, q, 0.016, (i + j) / 24]); }); });
    dots.slice(0, 12).forEach((p, i) => net.push([p, new V3(), 0.011, 0.5 + i / 24]));
    net.push([new V3(), new V3(), 0.13, 0.4]);
    out.push(net);
    const wings = [];
    for (const s of [-1, 1]) for (let f = 0; f < 5; f++) {
      const ang = 0.95 - 0.44 * f, len = 1.25 - 0.13 * f - (f === 0 ? 0.12 : 0), at = (k) => new V3(s * (0.10 + len * k * Math.cos(ang) + 0.10 * Math.sin(k * 3)), len * k * Math.sin(ang) + 0.12 - 0.20 * k * k, -0.22 * k * k);
      for (let i = 0; i < 6; i++) wings.push([at(i / 6), at((i + 1) / 6), 0.032 * (1.2 - i / 6), 0.1 * f + i / 9]);
    }
    out.push(wings);
    const orb = [];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 24; i++) { const at = (q) => { const t = (q / 24) * TAU; return r === 0 ? new V3(Math.cos(t), Math.sin(t), 0) : r === 1 ? new V3(Math.cos(t), 0, Math.sin(t)) : new V3(0, Math.cos(t), Math.sin(t)); }; if (i % 4 !== 3) orb.push([at(i), at(i + 1), 0.022, i / 24 + r / 3]); }
    orb.push([new V3(), new V3(), 0.16, 0]);
    out.push(orb);
    return out;
  })();
  let heartOf = -1;
  function wear(i) {
    heartOf = i;
    const S = hearts[i];
    for (let k = 0; k < HEART; k++) { const q = S[k]; if (q) { heart.A.setXYZW(k, q[0].x, q[0].y, q[0].z, q[2] * 2.6); heart.B.setXYZW(k, q[1].x, q[1].y, q[1].z, 0); heart.E.setX(k, q[3]); } else heart.A.setW(k, 0); }
    heart.A.needsUpdate = heart.B.needsUpdate = heart.E.needsUpdate = true;
  }
  let rig = null, asked = false;
  async function bring() {
    asked = true;
    try {
      const o = kit.make(await kit.load('relic'), { own: true });
      for (const n of Object.values(o.nodes)) n.position.set(0, 0, 0);
      o.nodes.dashc.visible = false;
      for (let k = 0; k < 5; k++) o.nodes[`h${k}`].visible = false;
      o.group.visible = false;
      scene.add(o.group);
      rig = o;
    } catch (e) { console.warn('[space] core', e); }
  }
  const ghost = (names, k) => { for (const n of names) { const N = rig.nodes[n]; N.visible = k < 0.99; N.userData.U.uGhost.value = k; } };
  const TINT = [new V3(0.30, 0.56, 1.0), new V3(1.0, 0.56, 0.20), new V3(0.62, 0.72, 0.78)], TEAL = new V3(0.10, 0.80, 0.66);
  const light = (at, S, reach, k, tint) => { a.copy(S.eye).addScaledVector(S.U, reach * 2).addScaledVector(S.R, -reach * 2); for (const V of rig.all) { V.uLampP.value[0].set(at.x, at.y, at.z, reach * 2.6); V.uLampC.value[0].copy(tint).multiplyScalar(3 * k); V.uLampP.value[1].set(a.x, a.y, a.z, 60 + reach * 4); V.uLampC.value[1].set(1.0, 0.9, 0.78); V.uLit.value = 1; } };
  const mat = new THREE.Matrix4(), qa = new THREE.Quaternion(), sc = new V3(), eu = new THREE.Euler();

  // The one that has been come to: how far it has got. (flight.js flies him, and us round him;
  // avatar-evo.js builds what he becomes: both by T.t)
  //   0..HIT   the core over before him, opening; what it has goes into him
  //   HIT      into him, all of it: the sky is swept back
  //   ..END    he is what he has become, and is seen to be
  const HIT = 1.55, END = 4.8;
  const T = { i: -1, t: 0, told: false, rel: new V3(), at: new V3(), arc: 0 };
  const on = { got: null, thunder: null, hit: null };
  function take(i, ship) {
    Object.assign(T, { i, t: 0, told: false, arc: 0 });
    T.rel.subVectors(zones[i].c, ship.p);
  }

  // ---------- a moment of it ----------
  const AIR = [[0.007, 0.011, 0.021], [0.052, 0.020, 0.013], [0.022, 0.025, 0.028]], air = new THREE.Vector4();
  const blown = new V3(), feel = { i: -1, k: 0, eye: 0, rough: 0, wind: new V3(), flash: 0, zone: null };
  const flash = (Z, p, k) => { let n = 0; for (let i = 1; i < 4; i++) if (Z.flick[i].k * Math.exp(-Z.flick[i].t * 9) < Z.flick[n].k * Math.exp(-Z.flick[n].t * 9)) n = i; Z.flick[n].t = 0; Z.flick[n].k = k; const u = Z.U.uF.value[n]; a.subVectors(p, Z.c).applyMatrix3(Z.M).divideScalar(Z.r); u.set(a.x, a.y, a.z, 0); };
  const inWheel = (Z, r, y, q, o) => o.copy(Z.c).addScaledVector(Z.x, Z.r * r * Math.cos(q)).addScaledVector(Z.z, Z.r * r * Math.sin(q)).addScaledVector(Z.y, Z.r * y);
  // S: { on: flown by hand (0..1 how much of all this there is, seen), by: it can be come to,
  //    ship: { p, v }, F, R, U: the way it flies, its right and up as seen, eye, aspect, h,
  //    vel: the camera's, own: a set of what he has }
  function step(dt, S) {
    const t = time.value, ship = S.ship;
    BU.uLeast.value = (2 * Math.tan((S.fov * Math.PI) / 360)) / S.h;
    BU.uRes.value.set(1 / S.w, 1 / S.h);
    feel.k = 0;
    feel.i = -1;
    feel.zone = null;
    feel.wind.set(0, 0, 0);
    feel.rough = feel.eye = 0;
    feel.flash *= 1 - damp(9, dt);
    let near = null;
    for (const Z of zones) {
      Z.k += (S.on - Z.k) * damp(S.on > Z.k ? 1.3 : 3, dt);
      if (Z.k < 2e-3) Z.k = 0;
      Z.d = Z.c.distanceTo(ship.p);
      Z.calm += ((T.i === Z.i && T.t > HIT ? 1 : 0) - Z.calm) * damp(T.i === Z.i ? 5 : 0.35, dt);
      Z.U.uK.value = Z.k * (1 - 0.72 * Z.calm);
      // where he is in it
      a.subVectors(ship.p, Z.c).applyMatrix3(Z.M).divideScalar(Z.r);
      const r = Z.i === 0 ? Math.hypot(a.x, a.z) : a.length(), high = Z.i === 0 ? 1 - ramp(Math.abs(a.y), 0.28, 0.62) : 1;
      Z.eyeK = 1 - ramp(Z.i === 0 ? Math.max(r, Math.abs(a.y) * 0.7) : r, Z.eye * 0.9, Z.eye * 1.7);
      Z.in = Z.k * (1 - ramp(r, 0.74, 1.02)) * high;
      if (Z.in > feel.k) Object.assign(feel, { k: Z.in, i: Z.i, eye: Z.eyeK, zone: Z });
      if (!Z.got && (!near || Z.c.distanceTo(S.eye) < near.c.distanceTo(S.eye))) near = Z;
      Z.on += ((S.by && !Z.got && T.i !== Z.i ? 1 : 0) - Z.on) * damp(2.4, dt);
      Z.flick.forEach((f, i) => { f.t += dt; Z.U.uF.value[i].w = f.k * Math.max(Math.exp(-f.t * 10), 0.7 * Math.exp(-Math.abs(f.t - 0.13) * 14) * (f.t > 0.1 ? 1 : 0)); });
    }
    const W = feel.zone, still = W ? 1 - W.eyeK : 0;

    // the storm: it turns; it flashes, near and far, and strikes
    const N = zones[0];
    N.U.uTurn.value = -t * 0.055;
    if (N.k > 0.05 && (N.next -= dt) < 0) {
      const about = N.in > 0.12, him = S.own.has('neural');
      N.next = about ? mix(0.3, 1.2, Math.random()) : mix(0.25, 1.3, Math.random() * Math.random());
      const q = Math.random() * TAU, r = mix(0.24, 0.72, Math.random());
      if (about && T.i < 0) {
        // (by him, never through him: ahead for the most part, out where it is seen)
        const side = Math.random() < 0.5 ? -1 : 1;
        b.copy(ship.p).addScaledVector(S.F, 70 + 120 * Math.random()).addScaledVector(S.R, side * (34 + 90 * Math.random())).addScaledVector(S.U, 46 + 46 * Math.random());
        c.copy(b).addScaledVector(S.U, -120 - 60 * Math.random()).addScaledVector(S.R, side * (10 + 60 * Math.random())).addScaledVector(S.F, 60 * (Math.random() - 0.5));
        const from = b.clone(), to = c.clone(), his = him && Math.random() < 0.34;
        if (his) to.copy(ship.p);
        const far = from.distanceTo(ship.p);
        bolt(from, to, { wide: 0.62, k: 1.15, life: 0.5, forks: low ? 2 : 5, tie: null });
        flash(N, from, 2.6);
        flash(N, to, 1.8);
        feel.flash = Math.max(feel.flash, his ? 1 : 0.75);
        if (on.thunder) on.thunder(far, his);
      } else {
        const from = inWheel(N, r, 0.10 * Math.random(), q, new V3());
        flash(N, from, 1.2 + 1.6 * Math.random());
        if (Math.random() < 0.6) { const up = Math.random() < 0.5 ? 1 : -1; from.addScaledVector(N.y, N.r * 0.10 * up); const to = inWheel(N, clamp01(r + 0.7 * (Math.random() - 0.45)), up * (0.06 + 0.2 * Math.random()), q + (Math.random() < 0.5 ? -1 : 1) * (0.6 + 0.9 * Math.random()), new V3()); bolt(from, to, { wide: 1.3, rough: 0.13, k: 0.9, forks: 5, life: 0.46 }); flash(N, to, 1.2); }
      }
    }

    // the wind: round with the storm, along with the sun's; rough where it is thick
    if (W) {
      if (W.i === 0) {
        a.subVectors(ship.p, W.c);
        b.crossVectors(W.y, a).normalize();
        feel.wind.copy(b).multiplyScalar(46 * W.in * still);
        feel.rough = W.in * still;
      } else if (W.i === 1) {
        feel.wind.copy(W.z).multiplyScalar(60 * W.in * (0.75 + 0.25 * Math.sin(t * 1.3)) * (0.25 + 0.75 * still));
        feel.rough = 0.4 * W.in * still;
      }
    }

    // the air of it: over everything, and lit up with each flash
    const k1 = W ? W.in * mix(0.30, 1, still) * (1 - 0.7 * W.calm) : 0, A1 = W ? AIR[W.i] : null, h1 = damp(2.2, dt), lit = 1 + 1.4 * feel.flash * (W && W.i === 0 ? 1 : 0);
    air.w += (k1 - air.w) * h1;
    if (A1) { const q = air.w < 0.02 ? 1 : damp(6, dt); air.x += (A1[0] * lit - air.x) * q; air.y += (A1[1] * lit - air.y) * q; air.z += (A1[2] * lit - air.z) * q; }

    // what is driven by it
    const g = W && W.k > 0 ? W.in * mix(0.25, 1, still) * (1 - 0.8 * W.calm) : 0;
    GU.uK.value += ((g > 0.02 ? g * GRIT[W.i][2] : 0) - GU.uK.value) * damp(4, dt);
    grit.visible = GU.uK.value > 0.01;
    if (grit.visible) {
      if (W) { GU.uT0.value.set(...GRIT[W.i][0]); GU.uT1.value.set(...GRIT[W.i][1]); GU.uTick.value = W.i === 2 ? t * 16 : 0; }
      c.copy(feel.wind).multiplyScalar(W && W.i === 0 ? 4.2 : 3.4);
      if (W && W.i === 0) c.addScaledVector(W.y, -50);
      blown.addScaledVector(c, dt);
      GU.uBlown.value.copy(blown);
      GU.uGo.value.copy(c).sub(S.vel).multiplyScalar(W && W.i === 2 ? 0.0 : 0.020);
      GU.uEye.value.copy(S.eye);
      GU.uThin.value = 1.0 / S.h;
      GU.uAspect.value = S.aspect;
    }

    // him, out of the noise, the nearer he himself is to him; and turned to him
    const F = zones[2], came = T.i === 2 ? 1 : 0;
    FU.uK.value = F.k * (F.got && !came ? 0 : 1) * (came ? 1 - ramp(T.t, HIT + 0.1, HIT + 0.5) : 1) * ramp(S.on, 0.55, 0.95) * (1 - ramp(F.d, 4200, 5600)) * ramp(S.eye.distanceTo(TRACK.end.p), 420, 760); // (he is drawn over everything: not where the cradle of the training track stands before him)
    form.visible = FU.uK.value > 0.01;
    F.U.uGlow.value = FU.uK.value * FU.uForm.value;
    if (form.visible) {
      if (!known) shape();
      // (from afar he keeps coming out of the noise and going back into it; from the edge of the
      // fog on he is there)
      const want = came ? 1 : 1 - 0.42 * Math.exp(-(((t % 6.5) - 1) ** 2) * 5) * ramp(F.d, F.r * 0.8, F.r * 1.3);
      FU.uForm.value += (want - FU.uForm.value) * damp(came ? 6 : 3.2, dt);
      const yaw = Math.atan2(S.eye.x - F.c.x, S.eye.z - F.c.z), dy = Math.atan2(Math.sin(yaw - yawK), Math.cos(yaw - yawK));
      yawK += dy * damp(1.6, dt);
      FU.uYaw.value = yawK;
      FU.uFall.value = came ? ramp(T.t, 0.35, HIT + 0.1) : 0;
      FU.uTo.value.copy(ship.p);
      const f = (FU.uPx.value = S.h / (2 * Math.tan((S.fov * Math.PI) / 360))), d = Math.max(60, F.c.distanceTo(S.eye) - TALL * 0.2);
      // (so many points on so little of the screen: each the dimmer, for him to be as bright from
      // anywhere)
      const wide = (TALL * f) / d, dot1 = Math.min(7, Math.max(1.3, (f * 0.9 * SIZE) / d));
      FU.uK.value *= Math.min(1, (0.95 * wide * wide) / (NF * dot1 * dot1 * 0.5));
    }

    // the core that hangs in it
    if (S.on > 0.5 && !asked && near) bring();
    if (rig) { if (T.i >= 0) opening(dt, S); else hang(near, S, t); } else if (T.i >= 0) opening(dt, S);
    stepBolts(dt, ship);
  }
  const caseAt = (p, size, S, tint, k) => { rig.group.visible = true; rig.group.position.copy(p); rig.group.scale.setScalar(size); light(p, S, size, k, tint); };
  const heartAt = (p, size, k, t) => {
    heart.m.visible = k > 0.01;
    if (!heart.m.visible) return;
    HU.uJig.value = k;
    HU.uW.value.copy(mat.compose(p, qa.setFromEuler(eu.set(0.25 * Math.sin(t * 0.7), heartOf === 1 ? 0.5 * Math.sin(t * 0.6) + yawH : t * 0.8, 0.1 * Math.sin(t * 0.9))), sc.setScalar(size * (heartOf === 2 ? 0.9 + 0.1 * Math.sin(t * 9) * Math.sin(t * 5.3) : 1))));
  };
  let yawH = 0;
  // hanging there, half open, in the still of its middle
  function hang(Z, S, t) {
    const vis = !!Z && Z.on > 0.01 && Z.c.distanceTo(S.eye) < 2200, n = rig.nodes;
    rig.group.visible = vis;
    if (!vis) { heart.m.visible = false; return; }
    if (heartOf !== Z.i) wear(Z.i);
    const near = 1 - ramp(Z.d, 40, 240);
    T.at.copy(Z.c);
    T.at.y += 1.4 * Math.sin(t * 0.8);
    yawH = Math.atan2(S.eye.x - Z.c.x, S.eye.z - Z.c.z);
    caseAt(T.at, BIG, S, TINT[Z.i], (0.7 + 0.3 * Math.sin(t * 2.2)) * (1 + 0.6 * near));
    rig.group.rotation.set(0.12 * Math.sin(t * 0.4), t * 0.2, 0.10);
    for (const [k, s] of [['capa', 1], ['capb', -1]]) { n[k].position.set(0, s * (0.62 + 0.30 * near + 0.04 * Math.sin(t * 1.9)), 0); n[k].rotation.set(0, 0, 0); }
    n.ringa.rotation.set(t * (0.5 + 0.8 * near), 0, 0.5);
    n.ringb.rotation.set(0.6, 0, t * (0.35 + 0.8 * near));
    n.ringa.scale.setScalar(1.25 + 0.2 * near);
    n.ringb.scale.setScalar(1.40 + 0.25 * near);
    ghost(['capa', 'capb', 'ringa', 'ringb'], 1 - Z.on);
    heartAt(T.at, BIG * 0.62, Z.on * (0.9 + 0.5 * near), t);
  }
  function opening(dt, S) {
    const ship = S.ship, i = T.i, Z = zones[i], was = T.t, t = (T.t += dt), hit = was < HIT && t >= HIT;
    if (heartOf !== i) wear(i);
    T.rel.addScaledVector(ship.v, -dt * (1 - ramp(t, 0, 0.3)));
    a.copy(S.F).multiplyScalar(7.5).addScaledVector(S.U, 3.6);
    T.rel.lerp(a, damp(mix(2.5, 9, ramp(t, 0, 0.6)), dt));
    const go = ramp(t, 0.85, HIT);
    if (rig) {
      const n = rig.nodes, open = ramp(t, 0.45, 0.9), out = ramp(t, 1.05, 1.7), size = mix(BIG, 1.5, ramp(t, 0, 0.6));
      T.at.copy(ship.p).add(T.rel);
      caseAt(T.at, size, S, TINT[i], 1 + 1.6 * open);
      rig.group.visible = t < 1.8;
      rig.group.rotation.y += dt * (1.2 + 8 * open);
      for (const [k, s] of [['capa', 1], ['capb', -1]]) { n[k].position.set(0, s * (0.75 + 0.7 * open + 1.1 * out), 0); n[k].rotation.set(0.35 * s * out, 0, 0.5 * s * out); }
      n.ringa.rotation.x += dt * (2 + 14 * open);
      n.ringb.rotation.z += dt * (2 + 12 * open);
      n.ringa.scale.setScalar(1.3 + 0.4 * open + 0.7 * out);
      n.ringb.scale.setScalar(1.5 + 0.5 * open + 0.9 * out);
      ghost(['capa', 'capb', 'ringa', 'ringb'], out);
      // (its heart, round and into him)
      b.copy(T.rel).multiplyScalar(1 - go).addScaledVector(S.R, 2.2 * Math.sin(Math.PI * go) * Math.cos(go * 5)).addScaledVector(S.U, 1.7 * Math.sin(Math.PI * go) * Math.sin(go * 5)).add(ship.p);
      yawH = Math.atan2(S.eye.x - b.x, S.eye.z - b.z);
      heartAt(b, size * 0.62 * (1 + 0.35 * open) * (1 - 0.8 * go), (1 + 1.4 * go) * (t < HIT ? 1 : 0), time.value);
    }
    // (tied to him by its light, more and more of it; the storm's own comes down for it too)
    if (t < HIT && t > 0.35 && (T.arc -= dt) < 0) {
      T.arc = mix(0.16, 0.055, ramp(t, 0.4, HIT));
      b.copy(ship.p).add(T.rel);
      any1(c).multiplyScalar(0.8).add(ship.p);
      bolt(b, c.clone(), { wide: 0.05, rough: 0.24, his: 1, life: 0.2, k: 0.9, forks: 2 });
      if (i === 0 && Math.random() < 0.4) { any1(c).multiplyScalar(110).add(ship.p); c.addScaledVector(S.U, 50); const from = c.clone(); bolt(from, ship.p.clone(), { wide: 0.5, k: 1.1, life: 0.34, forks: 4 }); flash(Z, from, 2.4); feel.flash = 1; if (on.thunder) on.thunder(60, true); }
    }
    if (hit) {
      Z.got = true;
      relics.ring(ship.p, S.F, ship.v, 0.6, 11, 0.8);
      relics.ring(ship.p, S.U, ship.v, 0.8, 34, 1.1);
      relics.ring(ship.p, S.R, ship.v, 0.5, 15, 0.95, TINT[i]);
      flash(Z, ship.p, i === 2 ? 1.1 : 5); // (the fog is all round him: it would be a white screen)
      feel.flash = 1.3;
      if (i === 0) for (let k = 0; k < (low ? 3 : 5); k++) { any1(c).multiplyScalar(150).add(ship.p); bolt(ship.p.clone(), c.clone(), { wide: 0.5, his: 1, k: 1, life: 0.55, forks: 4 }); }
      if (on.hit) on.hit(i);
    }
    if (!T.told && t > HIT + 0.7) { T.told = true; // (its name, as he turns to us with it)
      if (on.got) on.got(i); }
    if (t > END) { T.i = -1; heart.m.visible = false; if (rig) rig.group.visible = false; }
  }

  return {
    zones, feel, air, take, step, draw, resize, bolt, on, HIT, END,
    get taking() { return T.i >= 0; }, get t() { return T.i >= 0 ? T.t : 0; }, get which() { return T.i; },
    dbg: { T, FU, GU, BU, slots, sheet, form, bolts, heart, sky, evenScene, get rig() { return rig; }, get rt() { return rt; } },
  };
}
