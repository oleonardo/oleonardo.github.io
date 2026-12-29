// The space the whole page flies through: the sky, the sun, the four worlds of the
// projects, the road of light between them, a belt of rocks, a gate to the next area; and
// the places before and after them (flight-places.js). Only what is seen lives here:
// flight-map.js says where it all is, flight.js flies through it; the guide itself is drawn
// over this by avatar-scene.js, on its own canvas.
//
//   0  ai-dlc     a dark world wrapped in a network of agents (teal), inside three rings
//                 of people's decisions (amber)
//   1  banco-abc  a world built of modules: plates that come off, fly and dock again over
//                 a burning core
//   2  ciee       a giant with rings, the charges running round them as light
//   3  app-ouze   a world being rewritten: a front of light goes over the old rock and
//                 leaves a living one behind it
//
// Everything is made here, by code: the textures are baked once on the GPU, a face at a
// time, so the page never stops for them.
import * as THREE from 'three';
import { SUN, WORLDS, GATE, HOME, GOV, MOON, TRACK } from './flight-map.js';
import { addPlaces } from './flight-places.js';
import { createKit } from './flight-kit.js';
import { createRocks } from './flight-rocks.js';
import { createShots } from './flight-shots.js';
import { createFar } from './flight-far.js';
import { createRelics } from './flight-relics.js';
import { createLead } from './flight-lead.js';
import { createWeather, BLOCK_FS } from './flight-weather.js';
import { createArena } from './flight-arena.js';
import { createWild } from './flight-wild.js';
import { createPassage } from './flight-gate.js';
import { createNova } from './flight-nova.js';
import { createSurge } from './flight-surge.js';
import { createTrack } from './flight-track.js';

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const V3 = THREE.Vector3;

// a dice that always falls the same way: the same space for everyone
function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Shader pieces
// ---------------------------------------------------------------------------
const NOISE = `
vec3 h3(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}
float h1(float n) { return fract(sin(n * 127.1) * 43758.5453123); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float gn(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(mix(dot(h3(i), f), dot(h3(i + vec3(1, 0, 0)), f - vec3(1, 0, 0)), u.x),
                 mix(dot(h3(i + vec3(0, 1, 0)), f - vec3(0, 1, 0)), dot(h3(i + vec3(1, 1, 0)), f - vec3(1, 1, 0)), u.x), u.y),
             mix(mix(dot(h3(i + vec3(0, 0, 1)), f - vec3(0, 0, 1)), dot(h3(i + vec3(1, 0, 1)), f - vec3(1, 0, 1)), u.x),
                 mix(dot(h3(i + vec3(0, 1, 1)), f - vec3(0, 1, 1)), dot(h3(i + vec3(1, 1, 1)), f - vec3(1, 1, 1)), u.x), u.y), u.z);
}
float fbm(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 7; i++) { s += a * gn(p); p = p * 2.03 + 17.3; a *= 0.5; }
  return s;
}
float fbm3(vec3 p) {
  return 0.5 * gn(p) + 0.25 * gn(p * 2.03 + 17.3) + 0.125 * gn(p * 4.12 + 41.7);
}
float ridge(vec3 p) {
  float a = 0.5, s = 0.0, w = 1.0;
  for (int i = 0; i < 7; i++) {
    float n = 1.0 - abs(gn(p)) * 2.0;
    n *= n * w;
    w = clamp(n * 1.6, 0.0, 1.0);
    s += a * n;
    p = p * 2.07 + 11.1;
    a *= 0.5;
  }
  return s;
}
// the nearest two points of a jittered grid: distances, and the nearest one's dice
vec3 cell(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  float a = 9.0, b = 9.0, id = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 o = h3(i + g) * 0.5 + 0.5;
    vec3 r = g + o - f;
    float d = dot(r, r);
    if (d < a) { b = a; a = d; id = o.x * 7.0 + o.y * 13.0 + o.z; } else if (d < b) b = d;
  }
  return vec3(sqrt(a), sqrt(b), fract(id * 3.7));
}
float craters(vec3 p) {
  vec3 c = cell(p);
  float r = 0.24 + 0.3 * c.z;
  float d = c.x / r;
  float bowl = smoothstep(0.0, 0.9, d) - 1.0;
  float rim = exp(-pow((d - 1.0) * 4.2, 2.0));
  return bowl * step(d, 1.0) * 0.8 + rim * 0.55;
}
`;

// Light: one warm sun, the cold sky for everything else.
const LIGHT = `
uniform vec3 uSun;
const vec3 SUN_C = vec3(1.0, 0.86, 0.69) * 3.1;
const vec3 SKY_C = vec3(0.012, 0.020, 0.032);
float ggx(float nh, float r) { float a = r * r; float d = nh * nh * (a * a - 1.0) + 1.0; return a * a / (3.14159 * d * d + 1e-5); }
vec3 lit(vec3 alb, vec3 N, vec3 V, float rough, float metal, float shade) {
  float nl = max(dot(N, uSun), 0.0);
  vec3 H = normalize(V + uSun);
  float nh = max(dot(N, H), 0.0), vh = max(dot(V, H), 0.0), nv = max(dot(N, V), 1e-3);
  vec3 F0 = mix(vec3(0.04), alb, metal);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - vh, 5.0);
  float k = (rough + 1.0) * (rough + 1.0) / 8.0;
  float vis = 1.0 / (4.0 * (nl * (1.0 - k) + k) * (nv * (1.0 - k) + k) + 1e-3);
  vec3 spec = F * min(ggx(nh, rough) * vis, 12.0);
  vec3 fr = F0 + (1.0 - F0) * pow(1.0 - nv, 4.0) * 0.5;
  vec3 amb = SKY_C * (alb * (1.0 - metal) + fr * 2.2) * (0.75 + 0.25 * N.y);
  return (alb * (1.0 - metal) / 3.14159 * 2.4 + spec) * SUN_C * nl * shade + amb;
}
`;

const FULL_VS = `
varying vec2 vP;
void main() { vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// the way out from the middle of a cube through this pixel of one of its faces
const FACE = `
varying vec2 vP;
uniform int uFace;
vec3 faceDir() {
  float s = vP.x, t = vP.y;
  if (uFace == 0) return normalize(vec3(1.0, -t, -s));
  if (uFace == 1) return normalize(vec3(-1.0, -t, s));
  if (uFace == 2) return normalize(vec3(s, 1.0, t));
  if (uFace == 3) return normalize(vec3(s, -1.0, -t));
  if (uFace == 4) return normalize(vec3(s, -t, 1.0));
  return normalize(vec3(-s, -t, -1.0));
}
`;

// ---------- the sky: the same clouds as the rest of the site, all the way round ----------
const SKY_BAKE = `
uniform vec3 uSun;
void main() {
  vec3 d = faceDir();
  vec3 p = d * 1.35;
  vec3 q = vec3(fbm(p * 1.5 + 1.7), fbm(p * 1.5 + 8.3), fbm(p * 1.5 + 14.9));
  vec3 r = vec3(fbm(p * 1.7 + q * 2.0 + 3.1), fbm(p * 1.7 + q * 2.0 + 5.9), fbm(p * 1.7 + q * 2.0 + 23.0));
  float f = fbm(p * 1.8 + r * 2.1) + 0.5;
  float off = dot(d, normalize(vec3(0.30, 0.86, 0.36))) + q.x * 0.34 - 0.05;
  float band = exp(-off * off * 8.5);
  float cloud = smoothstep(0.36, 0.82, f);
  float lane = smoothstep(0.03, 0.26, fbm(p * 4.2 + r * 1.7 + 11.0)) * exp(-off * off * 26.0);
  float day = 0.5 + 0.5 * dot(d, uSun); // (warmer toward the sun)
  vec3 col = vec3(0.0022, 0.0042, 0.0082) * (0.6 + 0.6 * band);
  col += mix(vec3(0.004, 0.021, 0.036), vec3(0.022, 0.108, 0.124), cloud) * cloud * (0.08 + 0.92 * band);
  col += vec3(0.012, 0.022, 0.054) * smoothstep(0.42, 0.82, fbm(p * 2.3 + q * 2.6 + 20.0) + 0.5) * (0.20 + 0.6 * band);
  float warm = smoothstep(0.50, 0.80, fbm(p * 2.0 + r * 1.5 + 31.0) + 0.5) * (0.35 + 0.65 * band) * smoothstep(0.25, 0.95, day);
  col = mix(col, vec3(0.270, 0.098, 0.028) * (0.14 + cloud), warm * 0.72);
  col += vec3(0.300, 0.150, 0.060) * pow(day, 22.0) * (0.30 + 0.9 * cloud);
  col += vec3(0.110, 0.300, 0.310) * pow(band, 3.0) * smoothstep(0.54, 0.84, f) * 0.34;
  // the finest grain of the galaxy: stars too small to tell apart
  col += vec3(0.60, 0.64, 0.70) * pow(max(0.0, gn(d * 210.0)), 3.0) * band * 0.22;
  col *= 1.0 - 0.84 * lane;
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) / 255.0;
  gl_FragColor = vec4(sqrt(max(col, 0.0)) + n - 0.5 / 255.0, 1.0);
}
`;

// ---------- the ground of each world: colour, and height in the alpha ----------
const BAKE = {
  // black rock and still seas of glass
  net: `
void main() {
  vec3 d = faceDir();
  vec3 w = vec3(fbm(d * 1.9 + 4.0), fbm(d * 1.9 + 9.0), fbm(d * 1.9 + 15.0));
  float c = fbm(d * 1.5 + w * 0.9 + 2.0);
  float land = smoothstep(-0.03, 0.06, c);
  float m = ridge(d * 3.6 + w * 0.7);
  float h = land * (0.30 + 0.55 * m) + 0.10 * land * fbm(d * 22.0);
  vec3 rock = mix(vec3(0.045, 0.050, 0.062), vec3(0.270, 0.245, 0.225), smoothstep(0.15, 0.80, m));
  rock = mix(rock, vec3(0.150, 0.088, 0.058), smoothstep(0.0, 0.35, fbm(d * 5.0 + 30.0)) * 0.6);
  vec3 sea = vec3(0.006, 0.013, 0.021);
  gl_FragColor = vec4(sqrt(mix(sea, rock, land)), 0.08 + h * 0.9);
}`,
  // a giant's weather: bands torn along each other, and the great storm
  gas: `
void main() {
  vec3 d = faceDir();
  // the great storm: the clouds are wound round it
  vec3 sc = normalize(vec3(-0.62, -0.34, 0.70));
  vec3 e = normalize(cross(vec3(0, 1, 0), sc)), nrt = cross(sc, e);
  vec2 sp = vec2(dot(d, e) / 0.30, dot(d, nrt) / 0.17) * step(0.0, dot(d, sc)) + 9.0 * step(dot(d, sc), 0.0);
  float sr = length(sp);
  float wind = 3.4 * exp(-sr * sr * 0.9);
  vec2 sq = mat2(cos(wind), -sin(wind), sin(wind), cos(wind)) * sp;
  vec3 ds = normalize(sc + e * sq.x * 0.30 + nrt * sq.y * 0.17);
  d = normalize(mix(d, ds, smoothstep(1.9, 0.9, sr)));
  float y = d.y;
  vec3 s = vec3(d.x * 2.6, y * 15.0, d.z * 2.6);
  float t1 = fbm(s * vec3(1.0, 0.7, 1.0) + 3.0);
  float t2 = fbm(vec3(d.x * 6.0, y * 34.0, d.z * 6.0) + t1 * 2.6);
  float l = y + t1 * 0.075 + t2 * 0.022;
  float b = 0.5 + 0.5 * sin(l * 21.0 + 1.3 * sin(l * 9.0 + 0.6));
  float b2 = 0.5 + 0.5 * sin(l * 47.0 + 2.0);
  vec3 cream = vec3(0.84, 0.69, 0.48), amber = vec3(0.70, 0.36, 0.12), rust = vec3(0.30, 0.115, 0.045), slate = vec3(0.12, 0.125, 0.15);
  vec3 col = mix(amber, cream, smoothstep(0.30, 0.85, b));
  col = mix(col, rust, smoothstep(0.55, 0.95, 1.0 - b) * 0.85);
  col = mix(col, col * vec3(1.18, 1.1, 0.98), b2 * 0.5);
  col *= 0.80 + 0.55 * (t2 + 0.35);
  col = mix(col, slate, smoothstep(0.62, 0.98, abs(y)) * 0.8);
  col = mix(col, vec3(0.92, 0.80, 0.62), smoothstep(0.30, 0.62, fbm(vec3(d.x * 9.0, y * 50.0, d.z * 9.0) + t1 * 4.0) + 0.18) * 0.35);
  col = mix(col, vec3(0.62, 0.20, 0.06), smoothstep(1.0, 0.25, sr) * 0.75);
  col = mix(col, vec3(0.95, 0.84, 0.66), exp(-pow((sr - 1.12) * 5.0, 2.0)) * 0.45);
  gl_FragColor = vec4(sqrt(clamp(col, 0.0, 1.0)), 0.5 + 0.5 * t2);
}`,
  // the old rock: hit, burnt and left behind
  old: `
void main() {
  vec3 d = faceDir();
  float m = fbm(d * 2.2 + 5.0);
  float cr = craters(d * 3.0) * 0.55 + craters(d * 7.0 + 3.0) * 0.32 + craters(d * 16.0 + 9.0) * 0.16;
  float h = clamp(0.5 + m * 0.35 + cr * 0.34 + fbm(d * 26.0) * 0.10, 0.0, 1.0);
  vec3 col = mix(vec3(0.070, 0.058, 0.052), vec3(0.235, 0.180, 0.142), smoothstep(0.25, 0.80, h));
  col = mix(col, vec3(0.110, 0.062, 0.042), smoothstep(0.0, 0.4, fbm(d * 4.0 + 12.0)) * 0.7);
  gl_FragColor = vec4(sqrt(col), h);
}`,
  // the new one: seas, green and dry land, ice at its poles (alpha: height, 0 is water)
  fresh: `
void main() {
  vec3 d = faceDir();
  vec3 w = vec3(fbm(d * 2.4 + 41.0), fbm(d * 2.4 + 47.0), fbm(d * 2.4 + 53.0));
  float c = fbm(d * 1.55 + w * 0.8 + 21.0) + 0.03;
  float land = smoothstep(0.0, 0.035, c);
  float m = ridge(d * 4.2 + w * 0.8);
  float h = land * clamp(0.18 + c * 1.1 + m * 0.42, 0.0, 1.0);
  float dry = smoothstep(-0.12, 0.30, fbm(d * 3.1 + 60.0) + 0.25 - abs(d.y) * 0.5);
  vec3 ground = mix(vec3(0.045, 0.082, 0.034), vec3(0.300, 0.210, 0.120), dry);
  ground = mix(ground, vec3(0.200, 0.170, 0.150), smoothstep(0.50, 0.85, h));
  vec3 sea = mix(vec3(0.004, 0.022, 0.060), vec3(0.012, 0.110, 0.150), smoothstep(-0.13, 0.0, c));
  vec3 col = mix(sea, ground, land);
  float ice = smoothstep(0.80, 0.90, abs(d.y) + fbm(d * 6.0) * 0.16);
  col = mix(col, vec3(0.78, 0.85, 0.90), max(ice, smoothstep(0.80, 0.95, h) * land));
  gl_FragColor = vec4(sqrt(col), max(h, ice * 0.35));
}`,
  // its weather
  cloud: `
void main() {
  vec3 d = faceDir();
  vec3 w = vec3(fbm(d * 1.8 + 1.0), fbm(d * vec3(1.8, 2.8, 1.8) + 6.0), fbm(d * 1.8 + 12.0));
  vec3 w2 = vec3(fbm(d * 3.0 + w * 2.2 + 2.0), fbm(d * 3.0 + w * 2.2 + 7.0), fbm(d * 3.0 + w * 2.2 + 13.0));
  float c = fbm(d * vec3(2.6, 4.4, 2.6) + w2 * 1.7) + 0.5;
  float cov = smoothstep(0.50, 0.80, c + 0.08 * w.y);
  gl_FragColor = vec4(vec3(cov), fbm(d * 14.0 + w2 * 2.0) + 0.5);
}`,
};

// The pane every sphere is drawn through: its own way out (in its own turning frame), and
// its place in the space.
const GLOBE_VS = `
varying vec3 vD;
varying vec3 vW;
void main() {
  vD = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const GLOBE = `
varying vec3 vD;
varying vec3 vW;
uniform mat3 uTurn;   // its own frame to the space's
uniform float uTime;
uniform float uClose; // how near the camera is, 0..1: the finest grain fades in
vec3 grd(samplerCube m, vec3 d, float e, float k) {
  vec3 t = normalize(cross(abs(d.y) < 0.95 ? vec3(0, 1, 0) : vec3(1, 0, 0), d));
  vec3 b = cross(d, t);
  float h = textureCube(m, d).a;
  float hx = textureCube(m, d + t * e).a - h, hy = textureCube(m, d + b * e).a - h;
  return normalize(d - (t * hx + b * hy) * (k / e));
}
`;

const NET_FS = `
uniform samplerCube uA;
${GLOBE}
void main() {
  vec3 d = normalize(vD);
  vec4 a = textureCube(uA, d);
  vec3 alb = a.rgb * a.rgb;
  float sea = smoothstep(0.14, 0.09, a.a);
  vec3 n = normalize(mix(grd(uA, d, 0.0028, 0.016), d, sea * 0.96));
  if (uClose > 0.01) {
    float g = fbm3(d * 90.0) + 0.5 * fbm3(d * 260.0);
    alb *= 1.0 + g * 1.1 * uClose * (1.0 - sea);
  }
  vec3 N = normalize(uTurn * n), V = normalize(cameraPosition - vW);
  vec3 col = lit(alb, N, V, mix(0.78, mix(0.24, 0.58, uClose), sea), 0.0, 1.0); // (low over it the sun is a sheen on the water, no second sun)
  // the network's light on the ground under it
  col += vec3(0.05, 0.42, 0.36) * a.a * 0.020;
  gl_FragColor = vec4(col, 1.0);
}
`;

const GAS_FS = `
uniform samplerCube uA;
uniform sampler2D uRing;
uniform vec3 uC;
uniform vec3 uPole;
uniform vec3 uBand; // the ring: from, to (in its radii); its radius
${GLOBE}
void main() {
  vec3 d = normalize(vD);
  // the bands slip past each other
  float sl = sin(d.y * 24.0) * 0.012 * sin(uTime * 0.05 + d.y * 6.0);
  vec3 dd = vec3(d.x * cos(sl) - d.z * sin(sl), d.y, d.x * sin(sl) + d.z * cos(sl));
  vec4 a = textureCube(uA, dd);
  vec3 alb = a.rgb * a.rgb;
  if (uClose > 0.01) alb *= 1.0 + fbm3(vec3(dd.x * 22.0, dd.y * 110.0, dd.z * 22.0)) * 0.7 * uClose;
  vec3 N = normalize(vW - uC), V = normalize(cameraPosition - vW);
  // the ring's shadow, lying on the clouds
  float k = dot(uSun, uPole), sh = 1.0;
  vec3 rel = vW - uC;
  float t = -dot(rel, uPole) / k;
  if (t > 0.0) {
    float rr = length(rel + uSun * t) / uBand.z;
    float u = (rr - uBand.x) / (uBand.y - uBand.x);
    if (u > 0.0 && u < 1.0) sh = 1.0 - 0.88 * texture2D(uRing, vec2(u, 0.5)).a;
  }
  float nl = dot(N, uSun);
  // soft at the edge of night: light goes round in all that gas
  vec3 col = alb * SUN_C * smoothstep(-0.12, 0.9, nl) * 0.66 * sh;
  col *= mix(vec3(1.0, 0.60, 0.34), vec3(1.0), smoothstep(-0.05, 0.42, nl));
  col += alb * SKY_C * 1.6;
  col += vec3(1.0, 0.62, 0.30) * pow(1.0 - max(dot(N, V), 0.0), 3.4) * smoothstep(-0.25, 0.5, nl) * 0.42;
  gl_FragColor = vec4(col, 1.0);
}
`;

const NEW_FS = `
uniform samplerCube uA;
uniform samplerCube uB;
uniform samplerCube uCl;
uniform vec3 uAxis;   // the way the front goes
uniform float uFront; // how far it is (-1..1 along it)
uniform float uDrift;
${NOISE}
${GLOBE}
void main() {
  vec3 d = normalize(vD);
  vec3 V = normalize(cameraPosition - vW);
  float edge = dot(d, uAxis) + fbm3(d * 3.0 + 2.0) * 0.16;
  float m = edge - uFront; // (behind the front, > 0: already rewritten)
  float on = 0.0, hot = 0.0, wire = 0.0;
  if (abs(m) < 0.30) {
    // it goes over cell by cell: each one lights up, then turns
    vec3 c = cell(d * 30.0);
    float at = m + (c.z - 0.5) * 0.15;
    on = smoothstep(-0.004, 0.004, at);
    float line = smoothstep(0.075, 0.015, c.y - c.x);
    float lip = exp(-pow(at * 24.0, 2.0));
    hot = lip * (0.16 + 1.9 * line);
    wire = line * smoothstep(0.24, 0.0, abs(at)) * 0.5;
  } else on = step(0.0, m);

  vec3 col;
  if (on > 0.5) {
    vec4 a = textureCube(uB, d);
    vec3 alb = a.rgb * a.rgb;
    float sea = smoothstep(0.05, 0.02, a.a);
    vec3 n = normalize(mix(grd(uB, d, 0.0026, 0.010), d, sea));
    float cs = cos(uDrift), sn = sin(uDrift);
    vec3 dc = vec3(d.x * cs - d.z * sn, d.y, d.x * sn + d.z * cs);
    float grow = smoothstep(0.02, 0.34, m); // (its weather comes in once the ground is there)
    vec3 sunL = uSun * uTurn; // (the sun, in its own frame)
    vec4 cl = textureCube(uCl, dc);
    float cloud = cl.r * grow;
    float under = textureCube(uCl, normalize(dc + sunL * 0.018)).r * grow;
    if (uClose > 0.01) { float g = fbm3(d * 120.0); alb *= 1.0 + g * 0.8 * uClose * (1.0 - sea); cloud *= 1.0 + g * 0.5 * uClose; }
    vec3 N = normalize(uTurn * n), S = normalize(uTurn * d);
    col = lit(alb, N, V, mix(0.80, mix(0.26, 0.58, uClose), sea), 0.0, 1.0 - 0.75 * under);
    float nl = dot(S, uSun);
    vec3 white = vec3(0.92, 0.94, 0.97) * SUN_C * (0.06 + smoothstep(-0.06, 0.9, nl) * (0.40 + 0.30 * cl.a)) * smoothstep(-0.12, 0.10, nl);
    white *= mix(vec3(1.0, 0.55, 0.30), vec3(1.0), smoothstep(0.0, 0.40, nl));
    col = mix(col, white, clamp(cloud, 0.0, 1.0) * 0.92);
    // and at night, its towns
    float where = smoothstep(0.02, 0.42, gn(d * 9.0) + 0.6 * gn(d * 21.0));
    float web = smoothstep(0.075, 0.0, abs(gn(d * 34.0))) * 0.55;
    float dots = smoothstep(0.30, 0.55, gn(d * 150.0)) + smoothstep(0.26, 0.55, gn(d * 320.0)) * 0.7;
    float town = where * (dots * (0.35 + web) + web * 0.22) * (1.0 - sea);
    col += vec3(1.0, 0.46, 0.12) * town * 1.9 * smoothstep(0.10, -0.10, nl) * (1.0 - 0.8 * cloud) * grow;
  } else {
    vec4 a = textureCube(uA, d);
    vec3 alb = a.rgb * a.rgb;
    if (uClose > 0.01) alb *= 1.0 + fbm3(d * 110.0) * 1.2 * uClose;
    vec3 N = normalize(uTurn * grd(uA, d, 0.0030, 0.026));
    col = lit(alb, N, V, 0.92, 0.0, 1.0);
  }
  col += vec3(1.0, 0.38, 0.07) * (hot * 2.4 + wire * 0.8);
  gl_FragColor = vec4(col, 1.0);
}
`;

// A moon: the old rock alone, bare under the sun.
const MOON_FS = `
uniform samplerCube uA;
${GLOBE}
void main() {
  vec3 d = normalize(vD);
  vec4 a = textureCube(uA, d);
  vec3 alb = a.rgb * a.rgb * vec3(1.5, 1.6, 1.75);
  if (uClose > 0.01) alb *= 1.0 + fbm3(d * 90.0) * 1.0 * uClose;
  vec3 N = normalize(uTurn * grd(uA, d, 0.0030, 0.030)), V = normalize(cameraPosition - vW);
  gl_FragColor = vec4(lit(alb, N, V, 0.94, 0.0, 1.0), 1.0);
}
`;

// The plates of the modular world, each its own piece: it lies in its place, breathes, or
// leaves for a while and comes back to dock.
const PLATE_VS = `
attribute vec3 aC;   // the middle of its plate, on the sphere
attribute vec4 aS;   // its dice; how far in from the edge (0..1); its face (0 top, 1 bevel, 2 side); its dice again
attribute vec2 aUv;
uniform float uTime;
uniform float uOpen; // how far apart they all stand
varying vec3 vN, vW, vC;
varying vec4 vS;
varying vec2 vUv2;
varying float vLift;
mat3 turn(vec3 a, float t) {
  float c = cos(t), s = sin(t), o = 1.0 - c;
  return mat3(o * a.x * a.x + c, o * a.x * a.y + a.z * s, o * a.z * a.x - a.y * s,
              o * a.x * a.y - a.z * s, o * a.y * a.y + c, o * a.y * a.z + a.x * s,
              o * a.z * a.x + a.y * s, o * a.y * a.z - a.x * s, o * a.z * a.z + c);
}
void main() {
  float away = 0.0;
  if (aS.x > 0.86) { // out and back, each in its own time
    float p = fract(uTime * 0.045 + aS.w * 7.0);
    away = smoothstep(0.06, 0.34, p) * (1.0 - smoothstep(0.62, 0.90, p));
  }
  float lift = 0.007 + uOpen * (0.02 + 0.07 * aS.x) + 0.006 * sin(uTime * 0.7 + aS.x * 40.0) + away * (0.07 + 0.15 * aS.w);
  mat3 R = turn(aC, away * (aS.w - 0.5) * 2.4);
  vec3 side = normalize(cross(aC, vec3(0.31, 0.9, 0.2)));
  mat3 T = turn(side, away * (aS.w - 0.35) * 0.6);
  vec3 mid = aC * 0.985;
  vec3 p = mid + T * (R * (position - mid)) + aC * lift;
  vN = normalize(mat3(modelMatrix) * (T * (R * normal)));
  vC = normalize(mat3(modelMatrix) * aC);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz;
  vS = aS;
  vUv2 = aUv;
  vLift = lift;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const PLATE_FS = `
varying vec3 vN, vW, vC;
varying vec4 vS;
varying vec2 vUv2;
varying float vLift;
uniform float uTime;
${NOISE}
${LIGHT}
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float id = vS.x * 91.0;
  // plating: panels cut into the face, the big ones cut again
  vec2 u = vUv2 * 9.0;
  vec2 g = floor(u);
  float big = hash(g + floor(id));
  vec2 f = fract(u);
  if (big > 0.45) { vec2 k = big > 0.75 ? vec2(3.0, 1.0) : vec2(2.0, 2.0); vec2 u2 = f * k; g += floor(u2) * 0.31 + 3.0; f = fract(u2); }
  float tone = hash(g * 1.7 + id);
  vec2 e = min(f, 1.0 - f);
  vec2 fw = fwidth(vUv2) * 9.0;
  float seam = (1.0 - smoothstep(0.0, 0.05 + max(fw.x, fw.y), min(e.x, e.y))) * (1.0 - smoothstep(0.15, 0.6, max(fw.x, fw.y)));
  float top = step(vS.z, 0.5);
  vec3 steel = mix(vec3(0.085, 0.100, 0.125), vec3(0.235, 0.250, 0.275), vS.x * 0.6 + tone * 0.4);
  if (vS.w > 0.80) steel = mix(vec3(0.30, 0.185, 0.090), vec3(0.42, 0.27, 0.13), tone); // (a few in bronze)
  vec3 alb = steel * (1.0 - 0.72 * seam * top);
  float rough = mix(0.34 + 0.30 * tone, 0.30, step(0.5, vS.z));
  vec3 col = lit(alb, N, V, rough, 0.55, 1.0);
  // the core shows on the sides, and in the gaps
  float side = step(1.5, vS.z);
  col += vec3(1.0, 0.30, 0.045) * side * (0.55 + 1.3 * vS.y) * (0.5 + 0.5 / (1.0 + vLift * 14.0));
  // a line of light just inside the rim, and lit windows
  float rim = smoothstep(0.030, 0.0, abs(vS.y - 0.16)) * top;
  float run = 0.45 + 0.55 * smoothstep(0.75, 1.0, sin(uTime * 0.9 + vS.x * 60.0));
  col += vec3(1.0, 0.42, 0.09) * rim * run * step(0.34, vS.w) * 1.5;
  float win = step(0.93, hash(g + id * 1.3)) * step(0.24, vS.y) * top * step(0.16, min(e.x, e.y));
  col += vec3(1.0, 0.50, 0.17) * win * (0.25 + 0.75 * hash(g + 4.0)) * 0.8 * (1.0 - 0.75 * max(dot(vC, uSun), 0.0));
  gl_FragColor = vec4(col, 1.0);
}
`;
const CORE_FS = `
${NOISE}
${GLOBE}
void main() {
  vec3 d = normalize(vD);
  float a = fbm3(d * 5.0 + vec3(0.0, uTime * 0.10, 0.0));
  float b = 1.0 - abs(fbm3(d * 9.0 + a * 2.0 - uTime * 0.06)) * 3.0;
  vec3 col = mix(vec3(0.42, 0.055, 0.004), vec3(1.0, 0.34, 0.055), smoothstep(-0.2, 0.9, b));
  col = mix(col, vec3(1.0, 0.62, 0.24), smoothstep(0.76, 1.0, b));
  gl_FragColor = vec4(col * (1.0 + 1.1 * smoothstep(0.5, 1.0, b)), 1.0);
}
`;

// A world's air: the light it holds along the way through it, thicker near the ground,
// red where the sun is going down.
const AIR_FS = `
varying vec3 vD;
varying vec3 vW;
uniform vec3 uSun;
uniform vec3 uC;
uniform vec4 uAir; // radius, outer radius, thickness, haze toward the sun
uniform vec3 uTint;
uniform vec3 uDusk;
#ifdef LINE
uniform vec3 uLine; // a thin layer of it that glows by itself, all night
#endif
vec2 hit(vec3 o, vec3 d, float r) {
  float b = dot(o, d), c = dot(o, o) - r * r, h = b * b - c;
  if (h < 0.0) return vec2(1e9, -1e9);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}
void main() {
  vec3 ro = cameraPosition - uC, rd = normalize(vW - cameraPosition);
  vec2 a = hit(ro, rd, uAir.y);
  if (a.y < 0.0) discard;
  float t0 = max(a.x, 0.0), t1 = a.y;
  vec2 g = hit(ro, rd, uAir.x);
  float veil = 1.0;
  if (g.y > 0.0 && g.x > 0.0) {
    t1 = min(t1, g.x);
    // (from inside it, looking down: the ground is to be seen, the haze keeps to the horizon)
    if (a.x < 0.0) veil = mix(1.0, 0.16, smoothstep(0.03, 0.34, -dot(normalize(ro + rd * g.x), rd)));
  }
  float st = (t1 - t0) / float(STEPS), od = 0.0;
  vec3 acc = vec3(0.0);
#ifdef LINE
  float line = 0.0;
#endif
  for (int i = 0; i < STEPS; i++) {
    vec3 p = ro + rd * (t0 + st * (float(i) + 0.5));
    float r = length(p);
    float h = clamp((r - uAir.x) / (uAir.y - uAir.x), 0.0, 1.0);
    float den = exp(-h * 5.2) * (1.0 - h) * st / uAir.x * uAir.z;
    float mu = dot(p / r, uSun);
    float day = smoothstep(-0.30, 0.30, mu);
    od += den;
    acc += mix(uDusk, uTint, smoothstep(-0.08, 0.42, mu)) * day * den * exp(-od * 0.7);
#ifdef LINE
    line += exp(-pow((h - 0.40) * 6.5, 2.0)) * st / uAir.x + den * 0.05;
#endif
  }
  float cs = dot(rd, uSun);
  float ph = 0.72 * (1.0 + cs * cs) + uAir.w * pow(max(cs, 0.0), 8.0) * 3.0;
  float al = 1.0 - exp(-od * 0.55);
  gl_FragColor = vec4(acc * ph * 2.3, al * 0.5) * veil;
#ifdef LINE
  gl_FragColor.rgb += uLine * line;
#endif
}
`;

// The rings of the giant: dust and ice, shaded by the world, lit through from behind; and
// the light that runs round them.
const RING_VS = `
varying vec3 vW;
varying vec3 vL;
void main() { vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const RING_FS = `
varying vec3 vW;
varying vec3 vL;
uniform sampler2D uRing;
uniform vec3 uC;
uniform vec3 uPole;
uniform vec3 uBand;
uniform float uTime;
${NOISE}
${LIGHT}
void main() {
  float r = length(vL.xy);
  float u = (r - uBand.x) / (uBand.y - uBand.x);
  if (u < 0.0 || u > 1.0) discard;
  vec4 t = texture2D(uRing, vec2(u, 0.5));
  float an = atan(vL.y, vL.x) / 6.2831853;
  vec3 V = cameraPosition - vW;
  float far = length(V);
  V /= far;
  // near, it is made of pieces
  float spin = uTime * 0.0045 / (r * sqrt(r));
  vec2 gp = vec2(r * 520.0, (an + spin) * 2400.0);
  vec2 gw = fwidth(vec2(r * 520.0, r * 2400.0));
  float seen = 1.0 - smoothstep(0.25, 0.9, gw.x);
  float grain = hash(floor(gp)) ;
  float den = t.a * mix(1.0, 0.30 + 1.5 * grain * grain, seen * 0.85);
  // the world's shadow across it
  vec3 rel = vW - uC;
  float along = dot(rel, uSun);
  float off = length(rel - uSun * along) / uBand.z;
  float sh = along > 0.0 ? 1.0 : smoothstep(0.975, 1.03, off);
  float thru = pow(max(dot(-V, uSun), 0.0), 5.0); // (looking toward the sun, it glows)
  float face = 0.30 + 0.70 * abs(dot(uPole, uSun));
  vec3 col = t.rgb * SUN_C * (0.34 * face + 1.25 * thru * (1.0 - t.a * 0.5)) * sh;
  col += t.rgb * SKY_C * 2.0;
  // the charges: beads of light, each on a track of its own
  float lane = floor(u * 26.0);
  float lk = h1(lane + 3.0);
  if (lk > 0.45) {
    float dir = 0.010 + 0.016 * h1(lane + 9.0);
    float n = 5.0 + floor(9.0 * h1(lane + 17.0));
    float ph = fract((an + uTime * dir) * n + lk * 7.0);
    float bead = pow(1.0 - ph, 26.0) + 0.55 * exp(-pow((ph - 0.004) * 260.0, 2.0));
    float w = exp(-pow((fract(u * 26.0) - 0.5) * 5.5, 2.0));
    col += vec3(1.0, 0.42, 0.10) * bead * w * 3.6 * (0.4 + 0.6 * t.a);
    den = max(den, bead * w * 0.7);
  }
  den *= smoothstep(0.0, 0.02, u) * smoothstep(1.0, 0.97, u) * smoothstep(uBand.z * 0.02, uBand.z * 0.16, far);
  gl_FragColor = vec4(col * den, den * 0.92);
}
`;

// A strip of light from one point to another over a world, always facing us; and a pulse
// going along it.
const ARC_VS = `
attribute vec3 aTan;
attribute vec4 aS; // side (-1, 1), how far along, dice, its hub (1: it ends where people decide)
uniform float uW;
varying vec4 vS;
varying float vFace;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec3 V = normalize(cameraPosition - w.xyz);
  vec3 T = normalize(mat3(modelMatrix) * aTan);
  vec3 N = normalize(mat3(modelMatrix) * position);
  float far = length(cameraPosition - w.xyz);
  w.xyz += normalize(cross(T, V)) * aS.x * uW * (1.0 + far * 0.0032);
  vS = aS;
  vFace = dot(N, V);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const ARC_FS = `
varying vec4 vS;
varying float vFace;
uniform float uTime;
float h1(float n) { return fract(sin(n * 127.1) * 43758.5453123); }
void main() {
  float x = exp(-vS.x * vS.x * 3.6);
  float p = fract(uTime * (0.10 + 0.14 * vS.z) + vS.z * 9.0) * 1.5 - 0.25;
  float d = p - vS.y;
  float pulse = exp(-pow(d * 26.0, 2.0)) + (d > 0.0 ? exp(-d * 9.0) * 0.32 : 0.0);
  vec3 teal = vec3(0.10, 0.80, 0.66), amber = vec3(1.0, 0.42, 0.09);
  vec3 c = mix(teal, amber, vS.w * smoothstep(0.62, 1.0, vS.y));
  float ends = smoothstep(0.0, 0.04, vS.y) * smoothstep(1.0, 0.96, vS.y);
  gl_FragColor = vec4(c * x * (0.34 + 3.6 * pulse) * (0.35 + 0.65 * ends) * smoothstep(-0.10, 0.22, vFace), 1.0);
}
`;
const NODE_VS = `
attribute vec2 aS; // dice, its kind (1: people)
uniform float uPx;
uniform float uTime;
varying vec2 vS;
varying float vF;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec4 v = viewMatrix * w;
  gl_Position = projectionMatrix * v;
  vec3 N = normalize(mat3(modelMatrix) * position);
  vF = smoothstep(-0.08, 0.25, dot(N, normalize(cameraPosition - w.xyz)));
  vS = aS;
  gl_PointSize = clamp(uPx * (1.3 + 1.9 * aS.x + 3.2 * aS.y) / -v.z, 1.5, 90.0);
}
`;
const NODE_FS = `
varying vec2 vS;
varying float vF;
uniform float uTime;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r = length(q);
  float g = exp(-r * r * 18.0) * 2.4 + exp(-r * r * 4.0) * 0.32;
  g += vS.y * smoothstep(0.07, 0.0, abs(r - 0.62)) * 0.9;
  vec3 c = mix(vec3(0.14, 0.85, 0.72), vec3(1.0, 0.45, 0.11), vS.y);
  float tw = 0.75 + 0.25 * sin(uTime * (1.0 + vS.x * 2.0) + vS.x * 50.0);
  gl_FragColor = vec4(c * g * tw * vF * smoothstep(1.0, 0.7, r), 1.0);
}
`;

// Built things: the rings of light on the road, the great rings round the first world, the
// gate. Dark metal with a strip of light let into it.
const HOOP_VS = `
varying vec3 vN, vW;
varying vec2 vU;
#ifdef USE_INSTANCING
attribute vec4 aHoop; // its dice, its place on the road, when it was flown through, a spare
varying vec4 vH;
#endif
uniform float uTime;
void main() {
  vU = uv;
  mat4 M = modelMatrix;
  vec3 p = position;
#ifdef USE_INSTANCING
  M = modelMatrix * instanceMatrix;
  vH = aHoop;
  float gone = clamp((uTime - aHoop.z) / 0.7, 0.0, 1.0) * step(0.0, aHoop.z);
  p *= 1.0 + 0.5 * gone * (1.0 - gone) * 2.0;
#endif
  vN = normalize(mat3(M) * normal);
  vec4 w = M * vec4(p, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const HOOP_FS = `
varying vec3 vN, vW;
varying vec2 vU;
#ifdef USE_INSTANCING
varying vec4 vH;
#endif
uniform float uTime;
uniform float uShow; // how much of it is there
uniform vec4 uCut; // segments round it, how much of each is lit, how bright, how fast the light runs
${NOISE}
${LIGHT}
void main() {
  vec3 V = normalize(cameraPosition - vW);
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
  float a = vU.x * uCut.x;
  float s = fract(a), id = floor(a);
  float gap = smoothstep(0.02, 0.05, s) * smoothstep(0.98, 0.95, s);
  vec3 alb = vec3(0.30, 0.29, 0.29) * (0.6 + 0.6 * h1(id));
  vec3 col = lit(alb * gap, N, V, 0.36, 0.7, 1.0);
  float strip = smoothstep(0.24, 0.16, abs(fract(vU.y * 4.0) - 0.5)); // (along the middle of each of its faces)
  float dash = smoothstep(0.5 - uCut.y * 0.5 - 0.02, 0.5 - uCut.y * 0.5, s) * smoothstep(0.5 + uCut.y * 0.5 + 0.02, 0.5 + uCut.y * 0.5, s);
  float run = 0.55 + 0.45 * smoothstep(0.55, 1.0, sin(vU.x * 6.2831853 * 3.0 - uTime * uCut.w));
  float k = uCut.z * run;
#ifdef USE_INSTANCING
  float gone = step(0.0, vH.z) * exp(-(uTime - vH.z) * 2.2);
  k = uCut.z * (0.55 + 0.45 * sin(uTime * 2.6 - vH.y * 0.9)) * (vH.z > 0.0 ? 0.35 : 1.0) + gone * 9.0;
  float close = smoothstep(5.0, 34.0, length(cameraPosition - vW)); // (going by our ears, it is not a wall of light)
  k *= close;
  col *= 0.25 + 0.75 * close;
#endif
  col += vec3(1.0, 0.42, 0.085) * strip * dash * k;
  gl_FragColor = vec4(col, uShow);
}
`;
const STAR_VS = `
attribute vec4 aS; // magnitude, temperature, phase, a spare
uniform float uPx;
uniform float uTime;
varying vec3 vC;
varying float vBig;
void main() {
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww;
  gl_Position.z = p.w * 0.99999;
  float m = aS.x;
  vBig = step(0.965, m);
  gl_PointSize = (vBig > 0.5 ? 13.0 + 22.0 * (m - 0.965) / 0.035 : 1.3 + 1.7 * m) * uPx;
  float tw = 1.0 - 0.35 * (0.5 + 0.5 * sin(uTime * (0.8 + aS.z * 2.4) + aS.z * 60.0));
  vec3 cool = mix(vec3(0.97, 0.98, 1.0), vec3(0.58, 0.80, 1.0), clamp(aS.y * 2.0 - 1.0, 0.0, 1.0));
  vC = mix(vec3(1.0, 0.72, 0.44), cool, clamp(aS.y * 2.4, 0.0, 1.0)) * (0.10 + 1.0 * m * m) * tw;
}
`;
const STAR_FS = `
varying vec3 vC;
varying float vBig;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * 2.0;
  float r2 = dot(q, q);
  float a = exp(-r2 * 2.6);
  if (vBig > 0.5) {
    a = exp(-r2 * 120.0) * 3.0 + exp(-r2 * 14.0) * 0.22;
    a += (exp(-abs(q.x) * 32.0) * exp(-abs(q.y) * 4.6) + exp(-abs(q.y) * 32.0) * exp(-abs(q.x) * 4.6)) * 0.5;
    a *= smoothstep(1.0, 0.5, r2);
  }
  gl_FragColor = vec4(vC * a, 1.0);
}
`;
const SKY_VS = `
varying vec3 vR;
uniform vec3 uTan; // half the view, across and up
uniform mat3 uCam;
void main() {
  vR = uCam * vec3(position.xy * uTan.xy, -1.0);
  gl_Position = vec4(position.xy, 0.99999, 1.0);
}
`;
const SKY_FS = `
varying vec3 vR;
uniform samplerCube uSky;
uniform vec3 uSun;
uniform float uCalm; // looking into the sun, behind a page of text: its side of the sky held down
void main() {
  vec3 r = normalize(vR), c = textureCube(uSky, r).rgb;
  float toward = smoothstep(-0.10, 0.90, dot(r, uSun));
  c = c * c * 1.12 * (1.0 - uCalm * (0.30 + 0.45 * toward));
  float warm = 1.0 - 0.55 * smoothstep(0.70, 1.0, dot(r, uSun));
  c *= mix(vec3(1.0), vec3(0.50, 0.74, 1.02), uCalm * warm);
  gl_FragColor = vec4(c, 1.0);
}
`;
const SUN_VS = `
varying vec2 vP;
uniform float uSize;
uniform vec3 uSun;
void main() {
  vP = position.xy;
  vec4 v = vec4(mat3(viewMatrix) * uSun, 1.0);
  v.xy += position.xy * uSize;
  vec4 p = projectionMatrix * v;
  gl_Position = vec4(p.xy, p.w * 0.99998, p.w);
}
`;
const SUN_FS = `
varying vec2 vP;
uniform float uTime;
uniform float uCalm;
void main() {
  float r = length(vP);
  if (r > 1.0) discard;
  float a = atan(vP.y, vP.x);
  float core = smoothstep(0.062, 0.052, r);
  float ray = 0.6 + 0.4 * sin(a * 7.0 + uTime * 0.05) * sin(a * 11.0 - uTime * 0.07);
  vec3 c = vec3(1.0, 0.93, 0.80) * core * 26.0;
  c += vec3(1.0, 0.72, 0.42) * exp(-r * 22.0) * 5.0;
  c += vec3(1.0, 0.52, 0.22) * exp(-r * 6.5) * 0.55 * (0.7 + 0.3 * ray);
  gl_FragColor = vec4(c * smoothstep(1.0, 0.55, r) * (1.0 - 0.74 * uCalm), 1.0);
}
`;

// Dust, seen only by how it goes past: a box of it round the camera, never ending.
const DUST_VS = `
attribute vec4 aP;     // its place in the box (0..1), its dice
uniform vec3 uEye;
uniform vec3 uSlip;    // how far the box itself has gone by (a jump: see flight.js, stepCut)
uniform vec3 uVel;     // how far the camera goes in the time the eye holds
uniform float uBox;
uniform float uThin;
uniform float uAspect;
varying float vA;
varying float vK;
void main() {
  vec3 p = (fract(aP.xyz - (uEye + uSlip) / uBox + 0.5) - 0.5) * uBox + uEye;
  vec4 a = projectionMatrix * viewMatrix * vec4(p, 1.0);
  vec4 b = projectionMatrix * viewMatrix * vec4(p + uVel, 1.0);
  if (a.w < 0.4 || b.w < 0.4) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 d = (b.xy / b.w - a.xy / a.w) * vec2(uAspect, 1.0);
  float l = length(d);
  vec2 dir = l > 1e-5 ? d / l : vec2(1.0, 0.0);
  vec4 o = position.y < 0.0 ? a : b;
  vec2 n = vec2(-dir.y / uAspect, dir.x);
  vec2 t = vec2(dir.x / uAspect, dir.y);
  float w = uThin * (0.6 + 26.0 / a.w);
  o.xy += (n * position.x + t * position.y * 0.9) * w * o.w;
  gl_Position = o;
  float far = length(p - uEye) / (uBox * 0.5);
  vA = smoothstep(1.0, 0.45, far) * smoothstep(0.4, 5.0, a.w) / (1.0 + l * 7.0);
  vK = aP.w;
}
`;
const DUST_FS = `
varying float vA;
varying float vK;
uniform float uGain;
void main() {
  vec3 c = vK > 0.82 ? vec3(1.0, 0.70, 0.38) : vec3(0.72, 0.84, 0.95);
  gl_FragColor = vec4(c * vA * uGain * (0.35 + 0.65 * fract(vK * 9.0)), 1.0);
}
`;

// ---------- the picture ----------
const DOWN_FS = `
varying vec2 vP;
uniform sampler2D uT;
uniform vec2 uPx;
uniform float uFirst;
vec3 s(vec2 o) {
  vec3 c = texture2D(uT, vP * 0.5 + 0.5 + o * uPx).rgb;
  return min(c, vec3(24.0));
}
void main() {
  vec3 a = s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1));
  vec3 b = s(vec2(-2, -2)) + s(vec2(2, -2)) + s(vec2(-2, 2)) + s(vec2(2, 2));
  vec3 c = s(vec2(0, -2)) + s(vec2(-2, 0)) + s(vec2(2, 0)) + s(vec2(0, 2));
  vec3 o = a * 0.125 + b * 0.03125 + c * 0.0625 + s(vec2(0)) * 0.125;
  if (uFirst > 0.5) {
    float l = max(o.r, max(o.g, o.b));
    float k = clamp(l - 0.55, 0.0, 0.9);
    o *= max(k * k * 0.45, l - 1.0) / max(l, 1e-4);
  }
  gl_FragColor = vec4(o, 1.0);
}
`;
const UP_FS = `
varying vec2 vP;
uniform sampler2D uT;
uniform vec2 uPx;
uniform float uK;
vec3 s(float x, float y) { return texture2D(uT, vP * 0.5 + 0.5 + vec2(x, y) * uPx).rgb; }
void main() {
  vec3 o = s(0.0, 0.0) * 4.0 + (s(-1.0, 0.0) + s(1.0, 0.0) + s(0.0, -1.0) + s(0.0, 1.0)) * 2.0
         + s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0);
  gl_FragColor = vec4(o / 16.0 * uK, 1.0);
}
`;
const FINAL_FS = `
varying vec2 vP;
uniform sampler2D uT;
uniform sampler2D uBloom;
uniform float uAspect;
uniform float uTime;
uniform float uRush;   // speed, smeared out from where it heads
uniform vec2 uHead;
uniform vec4 uFlare;   // the sun on screen, how much of it shows, how much of its rounds on the lens
uniform float uHeat;   // coming down through the air
uniform vec4 uFlash;
uniform vec4 uCloud;   // the clouds of a world, gone through: their light side, how thick about us
uniform vec4 uShade;   // their other side; how far they have parted ahead
uniform float uRun;    // how far of them has gone by
uniform float uGrain;  // in the fog: how much of the picture is noise
uniform vec4 uAir;     // the air of the weather one is in: its light, how much of it is before all else
uniform float uDim;
uniform vec4 uShock;   // the guide's core, let go of: where that is, how far out its front is, how hard it bends what is behind it
uniform float uCalm;   // it only bends it: no light of its own, and no colours apart (1; the wave from its chest: flight-surge.js)
uniform vec2 uWell;    // and while it is loaded: how much is drawn in to it; how dark it gets round that
uniform vec4 uHurt;    // the guide, hit: from which side of the screen, how hard; and how little is left of it
uniform float uFight;  // in among those out of control: how far into that
uniform vec3 uTx;      // a pixel of the picture it is made from; how much smaller that is than the screen (0: not)
vec3 tame(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
float lum(vec3 c) { return sqrt(dot(c, vec3(0.30, 0.59, 0.11))); }
// Where what shines meets the dark, the four looks a pixel takes at it are not enough: the light
// wins every one of them, and the edge is a stair. So it is evened once more, along the edge,
// as the eye will have it (and not as it is measured).
vec3 even(vec2 uv) {
  vec3 m = tame(max(texture2D(uT, uv).rgb, 0.0));
  vec3 a = tame(max(texture2D(uT, uv + vec2(-0.5, 0.5) * uTx.xy).rgb, 0.0)), b = tame(max(texture2D(uT, uv + vec2(0.5, 0.5) * uTx.xy).rgb, 0.0));
  vec3 d = tame(max(texture2D(uT, uv + vec2(-0.5, -0.5) * uTx.xy).rgb, 0.0)), e = tame(max(texture2D(uT, uv + vec2(0.5, -0.5) * uTx.xy).rgb, 0.0));
  float lm = lum(m), la = lum(a), lb = lum(b), ld = lum(d), le = lum(e);
  float lo = min(lm, min(min(la, lb), min(ld, le))), hi = max(lm, max(max(la, lb), max(ld, le)));
  if (hi - lo > max(0.035, hi * 0.10)) {
    vec2 dir = vec2(ld + le - la - lb, la + ld - lb - le);
    float least = 1.0 / (min(abs(dir.x), abs(dir.y)) + max((la + lb + ld + le) * 0.03, 0.008));
    dir = clamp(dir * least, -6.0, 6.0) * uTx.xy;
    vec3 p = 0.5 * (tame(max(texture2D(uT, uv - dir / 6.0).rgb, 0.0)) + tame(max(texture2D(uT, uv + dir / 6.0).rgb, 0.0)));
    vec3 q = p * 0.5 + 0.25 * (tame(max(texture2D(uT, uv - dir * 0.5).rgb, 0.0)) + tame(max(texture2D(uT, uv + dir * 0.5).rgb, 0.0)));
    float lq = lum(q);
    m = lq < lo || lq > hi ? p : q;
  } else if (uTx.z > 0.01) m = max(m + (m - 0.25 * (a + b + d + e)) * 1.5 * uTx.z, 0.0); // (drawn smaller: its finer things brought out again)
  return m / max(1.0 - max(m.r, max(m.g, m.b)), 0.004);
}
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float puff(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 ghost(vec2 p, vec2 at, float r, vec3 c) {
  float d = length((p - at) * vec2(uAspect, 1.0)) / r;
  return c * (smoothstep(1.0, 0.86, d) * 0.5 + smoothstep(0.10, 0.0, abs(d - 0.95)) * 0.5);
}
void main() {
  vec2 uv = vP * 0.5 + 0.5, bent = vec2(0.0);
  vec3 c, glow = vec3(0.0);
  float well = 0.0;
  if (uShock.w > 0.0005 || uWell.x + uWell.y > 0.0005) {
    vec2 q = (vP - uShock.xy) * vec2(uAspect, 1.0);
    float r = length(q), w = (r - uShock.z) / (0.09 + 0.20 * uShock.z), k = -uShock.w * exp(-w * w);
    // (drawn in to it: the more the nearer, and none of it where it is itself)
    k += uWell.x * smoothstep(0.0, 0.30, r) * exp(-r * 1.6);
    bent = q / max(r, 1e-4) / vec2(uAspect, 1.0) * k * 0.5;
    well = uWell.y * smoothstep(0.30, 1.55, r);
    uv += bent;
  }
  if (uRush > 0.004) {
    vec2 d = (vP - uHead) * 0.5;
    float l = length(d);
    vec2 st = d * uRush * l * 0.085;
    st *= 8.0 / float(TAPS);
    float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); // (even, not grainy)
    c = vec3(0.0);
    for (int i = 0; i < TAPS; i++) c += min(texture2D(uT, uv - st * (float(i) + j)).rgb, vec3(3.0)); // (a single spark is no snow)
    c /= float(TAPS);
  } else c = even(uv);
  if (uShock.w > 0.0005 && uCalm < 0.5) { // (it takes the colours apart, as thick glass does; and is alight itself, in threads)
    vec2 q = (vP - uShock.xy) * vec2(uAspect, 1.0);
    float r = length(q), a = atan(q.y, q.x), o = r - uShock.z, g = uShock.w * 5.0;
    vec2 d = q / max(r, 1e-4) * 7.0;
    float n = puff(vec3(d, uShock.z * 2.0)) * 0.6 + puff(vec3(d * 4.3, uShock.z * 3.0)) * 0.4, t = puff(vec3(d * 9.0, 3.0));
    float e = o + 0.10 * (n - 0.5) * (0.4 + uShock.z);
    glow = vec3(0.62, 1.0, 0.94) * exp(-e * e * 5200.0 / (1.0 + 9.0 * uShock.z)) * 0.85 * g * (0.35 + 1.3 * n);
    glow += vec3(0.05, 0.56, 0.47) * step(o, 0.05) * exp(min(0.0, e) * 5.0) * (0.12 + 1.1 * t * t) * g * 0.75;
    c.r = mix(c.r, texture2D(uT, uv + bent * 0.45).r, 0.8);
    c.b = mix(c.b, texture2D(uT, uv - bent * 0.35).b, 0.8);
  }
  vec3 b = texture2D(uBloom, uv).rgb;
  c += b * 0.6 + glow;
  if (uFlare.z > 0.002) {
    vec2 s = uFlare.xy;
    vec2 q = (vP - s) * vec2(uAspect, 1.0);
    float k = uFlare.z;
    c += vec3(1.0, 0.58, 0.28) * exp(-abs(q.y) * 95.0) * exp(-abs(q.x) * 1.5) * 0.55 * k; // the streak of a wide lens
    c += vec3(1.0, 0.70, 0.42) * exp(-dot(q, q) * 2.2) * 0.12 * k;
    k *= uFlare.w;
    c += ghost(vP, -s * 0.32, 0.075, vec3(0.045, 0.026, 0.012)) * k;
    c += ghost(vP, -s * 0.62, 0.15, vec3(0.012, 0.026, 0.026)) * k;
    c += ghost(vP, -s * 1.05, 0.05, vec3(0.05, 0.03, 0.014)) * k;
    c += ghost(vP, s * 0.38, 0.034, vec3(0.05, 0.034, 0.018)) * k;
  }
  if (uHeat > 0.003) {
    vec2 q = (vP - uHead) * vec2(uAspect, 1.0);
    float r = length(q), a = atan(q.y, q.x);
    float n = hash(vec2(floor(a * 46.0), 1.0));
    float run = fract(n * 7.0 + uTime * (1.6 + n * 1.8));
    float streak = smoothstep(0.30, 0.0, abs(r - run * 2.3)) * step(0.35, n) * smoothstep(0.5, 0.0, abs(fract(a * 46.0) - 0.5));
    c += vec3(1.0, 0.46, 0.14) * (streak * 0.9 * smoothstep(0.15, 0.7, r) + smoothstep(0.45, 2.2, r) * 0.55) * uHeat;
  }
  if (uCloud.a > 0.003) {
    // (laid out round where it heads, and by how many times nearer: so they come up out of
    // the middle and go by at the sides, and whatever is changed behind them, they run on)
    vec2 q = (vP - uHead) * vec2(uAspect, 1.0);
    float r = length(q);
    // (drawn out the way they go by, the more the finer)
    vec3 p = vec3(q / (r + 0.05) * 1.9, log2(r + 0.10) * 0.62 - uRun * 0.65);
    float big = puff(p * 1.3 + 7.0), mid = puff(p * vec3(2.9, 2.9, 2.2) + 19.0);
    float n = big * 0.46 + mid * 0.28 + puff(p * vec3(6.7, 6.7, 3.6) + 3.0) * 0.16;
#if TAPS > 9
    n += puff(p * vec3(15.0, 15.0, 6.0) + 11.0) * 0.10;
#else
    n += 0.05;
#endif
    float gone = uShade.a * (1.0 - smoothstep(0.0, 1.25, r)) * 0.75;
    float thick = smoothstep(0.0, 0.46, n + uCloud.a * 1.75 - 1.24 - gone * (1.6 - uCloud.a));
    // (lit from ahead, and a little from above: what of it has more behind it is in the shade)
    float lit = big - puff((p + vec3(0.0, 0.26, -0.22)) * 1.3 + 7.0);
    float sun = smoothstep(0.0, 1.05, 0.27 + lit * 0.75 + (n - 0.5) * 1.7) * 0.85 + 0.75 * exp(-r * 2.6);
    c = mix(c, mix(uShade.rgb, uCloud.rgb, sun), thick);
  }
  if (uAir.a > 0.003) {
    // (over what is dark, not over what shines; thicker to the sides of where it heads)
    vec2 q = (vP - uHead) * vec2(uAspect, 1.0);
    float r = length(q), n = puff(vec3(q / (r + 0.25) * 1.6, log2(r + 0.2) * 1.1 - uTime * 0.35)) * 0.6 + puff(vec3(q * 1.7 + 3.0, uTime * 0.12)) * 0.4;
    c = c * (1.0 - 0.42 * uAir.a) + uAir.rgb * uAir.a * (0.35 + 1.0 * n) * (0.55 + 0.45 * smoothstep(0.0, 1.1, r));
  }
  if (uHurt.z + uHurt.w + uFight > 0.003) {
    // (the colours come apart, the side it came from burns; low, all the edge of it beats)
    float r = length(vP * vec2(0.94, 1.0)), edge = pow(smoothstep(0.62, 1.55, r), 1.5);
    vec2 n = vP / max(length(vP), 1e-3);
    if (uHurt.z > 0.02) {
      // (only what is different a little to either side: all the light laid over it stays as it is)
      vec2 o = n * 0.007 * uHurt.z * uHurt.z;
      vec3 here = min(texture2D(uT, uv).rgb, 4.0);
      c.r = max(0.0, c.r + 0.7 * (min(texture2D(uT, uv + o).r, 4.0) - here.r));
      c.b = max(0.0, c.b + 0.7 * (min(texture2D(uT, uv - o).b, 4.0) - here.b));
    }
    c = mix(c, c * vec3(1.10, 0.84, 0.88), uFight);
    float side = 0.10 + 0.90 * pow(max(0.0, dot(n, uHurt.xy)), 2.0), beat = max(0.0, uHurt.w - 1.0) * 2.6 + 0.15;
    c = c * (1.0 - 0.7 * edge * (0.8 * uHurt.w + side * uHurt.z)) + vec3(1.0, 0.035, 0.07) * edge * (side * uHurt.z * 0.62 + uHurt.w * (0.10 + 0.26 * beat));
  }
  c *= 1.0 - well;
  c = mix(c, uFlash.rgb, uFlash.a);
  c *= uDim;
  float v = dot(vP, vP);
  c *= 1.0 - 0.20 * v * v * 0.5 - 0.10 * v;
  c = aces(c * 1.06);
  c = pow(c, vec3(1.0 / 2.2));
  c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * 0.014;
  if (uGrain > 0.004) {
    float beat = mod(floor(uTime * 24.0), 61.0);
    vec3 g = fract(vec3(floor(gl_FragCoord.xy * 0.5) + beat * vec2(37.0, 17.0), beat).xyx * 0.1031);
    g += dot(g, g.yzx + 33.33);
    float n = fract((g.x + g.y) * g.z);
    c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))), 0.35 * uGrain);
    c += (n - 0.5) * 0.11 * uGrain;
  }
  gl_FragColor = vec4(c, 1.0);
}
`;

// ---------------------------------------------------------------------------
// What the machine draws with, by the name it gives: 3 nothing at all (its processor does it by
// itself), 2 very little (what came in an office machine of some years ago), 1 what is built into
// a processor today, 0 all the rest, whatever does not say, and phones: those are made light as it is.
export function gradeOf(gl) {
  if (matchMedia('(pointer: coarse)').matches) return 0;
  let name = '';
  try { const i = gl.getExtension('WEBGL_debug_renderer_info'); name = String(gl.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch (e) { /* it does not say */ }
  if (window.__gpuName) name = window.__gpuName; // (as a test has it)
  if (/swiftshader|llvmpipe|softpipe|basic render/i.test(name)) return 3;
  if (/Intel.*\b(HD|UHD) Graphics|Intel.*\bGMA\b|Mali|PowerVR|GeForce (GT |MX|[2-9]\d\dM?X?\b)|Radeon(\(TM\))? (HD|R[2-7])\b/i.test(name)) return 2;
  if (/Intel.*\bIris|Intel\(R\) Graphics|Adreno|Radeon(\(TM\))? (Graphics|Vega \d+ |RX Vega \d+ |\d{3}M)/i.test(name)) return 1;
  return 0;
}

// The space
// ---------------------------------------------------------------------------
export function createSpace(canvas, { low = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2 || !renderer.extensions.has('EXT_color_buffer_float')) {
    renderer.dispose();
    throw new Error('flight: no float targets');
  }
  const grade = gradeOf(renderer.getContext());
  low = low || grade > 0;
  renderer.autoClear = false;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // (the last pass writes sRGB itself)
  renderer.debug.checkShaderErrors = !!window.__flightDebug;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 34000); // (from one end of the voyage to the planet at the other)
  const time = { value: 0 };
  const sun = { value: SUN };
  const rnd = dice(2027);
  const Q = low
    ? { cube: 384, sky: 512, stars: 1700, dust: 220, rocks: 90, steps: 8, plates: 5, globe: 64 }
    : { cube: 1024, sky: 1024, stars: 5200, dust: 520, rocks: 260, steps: 14, plates: 9, globe: 128 };

  // ---------- baking, a face at a time ----------
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const flat = new THREE.Mesh(tri);
  flat.frustumCulled = false;
  const flatScene = new THREE.Scene();
  flatScene.add(flat);
  const flatCam = new THREE.Camera();
  const jobs = [];
  function bake(fs, size, mip = true) {
    const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.UnsignedByteType, generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    const mat = new THREE.ShaderMaterial({ vertexShader: FULL_VS, fragmentShader: `precision highp float;\n${FACE}\n${NOISE}\n${fs}`, uniforms: { uFace: { value: 0 }, uSun: sun }, depthTest: false, depthWrite: false });
    for (let f = 0; f < 6; f++) {
      jobs.push(() => {
        mat.uniforms.uFace.value = f;
        flat.material = mat;
        // (the smaller copies are made once, when all six are there)
        rt.texture.generateMipmaps = mip && f === 5;
        renderer.setRenderTarget(rt, f);
        renderer.render(flatScene, flatCam);
        renderer.setRenderTarget(null);
        if (f === 5) mat.dispose();
      });
    }
    return rt.texture;
  }

  // ...and a flat one
  function sheet(fs, rt) {
    jobs.push(() => {
      const mat = new THREE.ShaderMaterial({ vertexShader: FULL_VS, fragmentShader: `precision highp float;\n${fs}`, depthTest: false, depthWrite: false });
      draw(mat, rt);
      renderer.setRenderTarget(null);
      mat.dispose();
    });
  }

  // ...and a block of noise, a few slices at a time: what the clouds of the weather are made of
  function block(fs, n) {
    const rt = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false }), T = rt.texture;
    T.minFilter = T.magFilter = THREE.LinearFilter;
    T.wrapS = T.wrapT = T.wrapR = THREE.RepeatWrapping;
    const mat = new THREE.ShaderMaterial({ vertexShader: FULL_VS, fragmentShader: `precision highp float;\n${fs}`, uniforms: { uZ: { value: 0 } }, depthTest: false, depthWrite: false });
    for (let z = 0; z < n; z += 8) {
      jobs.push(() => {
        flat.material = mat;
        for (let k = z; k < Math.min(n, z + 8); k++) {
          mat.uniforms.uZ.value = (k + 0.5) / n;
          renderer.setRenderTarget(rt, k);
          renderer.render(flatScene, flatCam);
        }
        renderer.setRenderTarget(null);
        if (z + 8 >= n) mat.dispose();
      });
    }
    return T;
  }

  // ---------- the sky ----------
  const skyTex = bake(SKY_BAKE, Q.sky, false);
  // (first what the page opens on: the sky, and the ground and weather of the planet under it)
  const shared = { fresh: bake(BAKE.fresh, Q.cube), cloud: bake(BAKE.cloud, Q.cube) };
  const opening = jobs.length;
  shared.old = bake(BAKE.old, Q.cube);
  const kit = createKit({ renderer, bake, draw: sheet, parts: { NOISE, LIGHT }, time, sun, low });
  const calm = { value: 0 };
  const skyU = { uSky: { value: skyTex }, uSun: sun, uCalm: calm, uTan: { value: new V3() }, uCam: { value: new THREE.Matrix3() } };
  const sky = new THREE.Mesh(tri, new THREE.ShaderMaterial({ vertexShader: SKY_VS, fragmentShader: SKY_FS, uniforms: skyU, depthWrite: false, depthTest: true }));
  sky.frustumCulled = false;
  sky.renderOrder = 1;
  scene.add(sky);

  const px = { value: 1 };
  {
    const n = Q.stars, pos = new Float32Array(n * 3), s = new Float32Array(n * 4);
    const pole = new V3(0.3, 0.86, 0.36).normalize(), v = new V3();
    for (let i = 0; i < n; i++) {
      do {
        const z = rnd() * 2 - 1, a = rnd() * TAU, r = Math.sqrt(1 - z * z);
        v.set(r * Math.cos(a), z, r * Math.sin(a));
      } while (rnd() > 0.3 + 0.7 * Math.exp(-Math.pow(v.dot(pole), 2) * 9));
      v.toArray(pos, i * 3);
      s[i * 4] = Math.pow(rnd(), 2.6);
      s[i * 4 + 1] = rnd();
      s[i * 4 + 2] = rnd();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(s, 4));
    const stars = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: STAR_VS, fragmentShader: STAR_FS, uniforms: { uPx: px, uTime: time }, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    stars.frustumCulled = false;
    stars.renderOrder = 2;
    scene.add(stars);
  }
  const sunMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: SUN_VS, fragmentShader: SUN_FS, uniforms: { uSize: { value: 0.62 }, uSun: sun, uTime: time, uCalm: calm }, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  sunMesh.frustumCulled = false;
  sunMesh.renderOrder = 3;
  scene.add(sunMesh);

  // ---------- the worlds ----------
  const globeGeo = new THREE.SphereGeometry(1, Q.globe, Q.globe / 2);
  const airGeo = new THREE.SphereGeometry(1, 48, 32);
  const worlds = WORLDS.map((w, i) => {
    const g = new THREE.Group();
    g.position.copy(w.c);
    scene.add(g);
    const body = new THREE.Group(); // (what turns)
    g.add(body);
    return { ...w, i, group: g, body, turn: { value: new THREE.Matrix3() }, close: { value: 0 }, spin: 0, tick: null };
  });
  const fineGeo = new THREE.SphereGeometry(1, low ? 160 : 288, low ? 80 : 144); // (seen from so near that its edge must be round)
  const globeMat = (W, fs, uniforms, noise = true) => new THREE.ShaderMaterial({
    vertexShader: GLOBE_VS,
    fragmentShader: `precision highp float;\n${noise ? NOISE : ''}\n${LIGHT}\n${fs}`,
    uniforms: { uSun: sun, uTime: time, uTurn: W.turn, uClose: W.close, uC: { value: W.c }, ...uniforms },
  });
  function addGlobe(W, mat, k = 1) {
    const m = new THREE.Mesh(W.far ? fineGeo : globeGeo, mat);
    m.scale.setScalar(W.r * k);
    W.body.add(m);
    return m;
  }
  function addAir(W, tint, dusk, thick, haze, line) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: GLOBE_VS, fragmentShader: `precision highp float;\n#define STEPS ${line ? Q.steps + 6 : Q.steps}\n${line ? '#define LINE\n' : ''}${AIR_FS}`,
      uniforms: { uSun: sun, uC: { value: W.c }, uAir: { value: new THREE.Vector4(W.r, W.r * W.air, thick, haze) }, uTint: { value: new THREE.Color(...tint) }, uDusk: { value: new THREE.Color(...dusk) }, ...(line ? { uLine: { value: new THREE.Color(...line) } } : {}) },
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const m = new THREE.Mesh(airGeo, mat);
    m.scale.setScalar(W.r * W.air * 1.004);
    m.renderOrder = 10;
    W.group.add(m);
    W.shell = m;
  }

  const ringMat = (cut) => new THREE.ShaderMaterial({ vertexShader: HOOP_VS, fragmentShader: `precision highp float;\n${HOOP_FS}`, uniforms: { uSun: sun, uTime: time, uShow: { value: 1 }, uCut: { value: new THREE.Vector4(...cut) } }, transparent: true });

  // 0 · the network
  {
    const W = worlds[0];
    W.speed = 0.022;
    W.body.rotation.z = 0.28;
    addGlobe(W, globeMat(W, NET_FS, { uA: { value: bake(BAKE.net, Q.cube) } }));
    addAir(W, [0.16, 0.52, 0.62], [0.95, 0.42, 0.18], 3.0, 0.5);
    // agents all over it, each joined to its nearest; every ninth is a person
    const n = low ? 420 : 1000, P = [];
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963 + rnd() * 0.5;
      P.push(new V3(r * Math.cos(a), y + (rnd() - 0.5) * 0.12, r * Math.sin(a)).normalize());
    }
    const kind = P.map((_, i) => (i % 9 === 4 ? 1 : 0));
    const seen = new Set(), pos = [], tan = [], s = [], idx = [];
    const SEG = 14, A = new V3(), B = new V3();
    P.forEach((p, i) => {
      const near = []; // its nearest, in order
      P.forEach((q, j) => {
        if (j === i) return;
        const d = p.distanceToSquared(q), most = kind[i] ? 6 : 3;
        if (near.length === most && d >= near[most - 1][0]) return;
        near.push([d, j]);
        near.sort((a, b) => a[0] - b[0]);
        if (near.length > most) near.pop();
      });
      for (const [d2, j] of near) {
        const [from, to] = kind[i] ? [j, i] : [i, j]; // (toward the people)
        const key = Math.min(i, j) * 1000 + Math.max(i, j);
        if (seen.has(key)) continue;
        seen.add(key);
        const hop = 0.003 + Math.sqrt(d2) * 0.06, seed = rnd(), base = pos.length / 3;
        const at = (u, out) => out.copy(P[from]).lerp(P[to], u).normalize().multiplyScalar(1.002 + hop * 4 * u * (1 - u));
        for (let k = 0; k <= SEG; k++) {
          const u = k / SEG;
          at(u, A);
          at(Math.min(1, u + 0.01), B);
          if (u === 1) { B.copy(A); at(0.99, A); B.sub(A); at(1, A); } else B.sub(A);
          B.normalize();
          for (const side of [-1, 1]) {
            pos.push(A.x, A.y, A.z);
            tan.push(B.x, B.y, B.z);
            s.push(side, u, seed, kind[to]);
          }
          if (k < SEG) { const q = base + k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
        }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aTan', new THREE.Float32BufferAttribute(tan, 3));
    g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 4));
    g.setIndex(idx);
    const add = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide };
    const arcs = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: ARC_VS, fragmentShader: ARC_FS, uniforms: { uTime: time, uW: { value: 0.15 } }, ...add }));
    arcs.scale.setScalar(W.r);
    arcs.renderOrder = 12;
    W.body.add(arcs);
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((p) => [p.x * 1.008, p.y * 1.008, p.z * 1.008]), 3));
    ng.setAttribute('aS', new THREE.Float32BufferAttribute(P.flatMap((_, i) => [rnd(), kind[i]]), 2));
    const nodes = new THREE.Points(ng, new THREE.ShaderMaterial({ vertexShader: NODE_VS, fragmentShader: NODE_FS, uniforms: { uTime: time, uPx: { value: 900 } }, ...add }));
    nodes.scale.setScalar(W.r);
    nodes.renderOrder = 13;
    W.body.add(nodes);
    W.nodes = nodes;
    // and the three rings of people's decisions round it all
    W.rings = [[1.34, 0.0042, 1.18, 0.35, 144], [1.47, 0.0032, 0.5, 1.2, 216], [1.6, 0.0048, 1.62, -0.75, 108]].map(([r, t, rx, rz, seg], k) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 4, 220), ringMat([seg, 0.62, 2.2 - k * 0.35, 1.2 + k * 0.4]));
      m.scale.setScalar(W.r);
      const h = new THREE.Group();
      h.rotation.set(rx, 0, rz);
      h.add(m);
      W.group.add(h);
      return { h, m, v: [0.09, -0.06, 0.045][k] };
    });
    W.tick = (dt) => { for (const r of W.rings) { r.m.rotation.z += r.v * dt; r.h.rotation.y += r.v * 0.32 * dt; } };
  }

  // 1 · the modules
  {
    const W = worlds[1];
    W.speed = 0.03;
    W.body.rotation.set(0.2, 0, -0.18);
    W.air = 1.16;
    addGlobe(W, globeMat(W, CORE_FS, {}, false), 0.955);
    const plates = new THREE.Mesh(plateGeometry(Q.plates, rnd), new THREE.ShaderMaterial({ vertexShader: PLATE_VS, fragmentShader: PLATE_FS, uniforms: { uSun: sun, uTime: time, uOpen: { value: 0 } } }));
    plates.scale.setScalar(W.r);
    plates.frustumCulled = false;
    W.body.add(plates);
    W.open = plates.material.uniforms.uOpen;
    addAir(W, [0.62, 0.30, 0.13], [0.95, 0.36, 0.10], 0.62, 0.4);
  }

  // 2 · the giant
  {
    const W = worlds[2];
    W.speed = 0.018;
    const lean = new THREE.Euler(0.36, 0, -0.42);
    W.group.rotation.copy(lean);
    W.pole = new V3(0, 1, 0).applyEuler(lean);
    const band = new V3(1.3, 2.42, W.r);
    const n = 2048, d = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const wave = (f, p) => 0.5 + 0.5 * Math.sin(u * f + p + 2.2 * Math.sin(u * f * 0.37 + p * 3));
      let a = 0.34 + 0.4 * wave(38, 1) + 0.26 * wave(131, 2) * wave(17, 5) + 0.22 * (wave(420, 1) - 0.5) + 0.12 * (rnd() - 0.5);
      if (u < 0.2) a *= 0.16 + 1.8 * u; // the thin inner veil
      const gap = (at, w) => { a *= 1 - 0.96 * Math.exp(-Math.pow((u - at) / w, 4)); };
      gap(0.61, 0.026);
      gap(0.845, 0.007);
      gap(0.34, 0.006);
      if (u > 0.87) a *= 0.55;
      const t = wave(23, 4) * 0.7 + 0.3 * wave(210, 3);
      d[i * 4] = 255 * Math.min(1, 0.62 + 0.3 * t);
      d[i * 4 + 1] = 255 * Math.min(1, 0.47 + 0.3 * t);
      d[i * 4 + 2] = 255 * Math.min(1, 0.33 + 0.3 * t);
      d[i * 4 + 3] = 255 * clamp01(a);
    }
    const tex = new THREE.DataTexture(d, n, 1);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    const U = { uRing: { value: tex }, uPole: { value: W.pole }, uBand: { value: band } };
    addGlobe(W, globeMat(W, GAS_FS, { uA: { value: bake(BAKE.gas, Q.cube) }, ...U }));
    addAir(W, [0.86, 0.60, 0.36], [1.0, 0.36, 0.12], 1.5, 0.8);
    const ring = new THREE.Mesh(new THREE.RingGeometry(band.x, band.y, 160, 1), new THREE.ShaderMaterial({
      vertexShader: RING_VS, fragmentShader: `precision highp float;\n${RING_FS}`, uniforms: { uSun: sun, uTime: time, uC: { value: W.c }, ...U },
      side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    ring.rotation.x = -Math.PI / 2;
    ring.scale.setScalar(W.r);
    ring.renderOrder = 11;
    W.group.add(ring);
    W.ring = ring;
  }

  // 3 · the one being rewritten
  {
    const W = worlds[3];
    W.speed = 0.02;
    W.body.rotation.z = -0.24;
    const U = { uA: { value: shared.old }, uB: { value: shared.fresh }, uCl: { value: shared.cloud }, uAxis: { value: new V3(0, 1, 0) }, uFront: { value: 0 }, uDrift: { value: 0 } };
    addGlobe(W, globeMat(W, NEW_FS, U, false));
    addAir(W, [0.24, 0.50, 0.95], [1.0, 0.40, 0.15], 2.9, 0.7);
    const ax = new V3(), inv = new THREE.Quaternion();
    W.tick = (dt, t) => {
      // (the front stands across the face we see: it is laid out in the space, not on the
      // turning ground)
      ax.set(0.80, 0.34, 0.42).normalize().applyQuaternion(inv.copy(W.body.quaternion).invert());
      U.uAxis.value.copy(ax);
      U.uFront.value = 0.12 + 0.2 * Math.sin(t * 0.12);
      U.uDrift.value += dt * 0.006;
    };
  }

  // ---------- the rocks ----------
  // (the shared dice go on from where they have always been: what is laid after this is laid by them)
  for (let i = 0; i < Q.rocks * 1.4; i++) for (let k = i >= Q.rocks || i < Q.rocks * 0.72 ? 12 : 11; k >= 0; k--) rnd();
  const field = createRocks({ scene, parts: { NOISE, LIGHT }, time, sun, low, dice, ground: shared.old, worlds, balls: [...worlds, HOME, GOV, MOON], track: TRACK });
  const { rocks, clearRoad, clearView } = field;

  // ---------- the hoops along the road ----------
  const HOOPS = 24;
  let hoops = null;
  const laid = {};
  function layHoops(list, set = 'road') { // [{ p, dir, r }]; road: the projects' (they light up, flown through); years
    const old = laid[set];
    if (old) { scene.remove(old.m); old.m.geometry.dispose(); old.m.material.dispose(); old.m.dispose(); }
    const geo = new THREE.TorusGeometry(1, 0.026, 4, 72);
    const s = new Float32Array(HOOPS * 4);
    const m = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ vertexShader: HOOP_VS, fragmentShader: `precision highp float;\n${HOOP_FS}`, uniforms: { uSun: sun, uTime: time, uShow: { value: 1 }, uCut: { value: new THREE.Vector4(12, 0.7, 2.6, 0) } }, transparent: true }), Math.min(HOOPS, list.length));
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), z = new V3(0, 0, 1), one = new V3();
    for (let i = 0; i < m.count; i++) {
      const h = list[i];
      m.setMatrixAt(i, M.compose(h.p, q.setFromUnitVectors(z, h.dir), one.setScalar(h.r)));
      s.set([rnd(), i, -1, 0], i * 4);
    }
    geo.setAttribute('aHoop', new THREE.InstancedBufferAttribute(s, 4));
    m.frustumCulled = false;
    scene.add(m);
    laid[set] = { m, s, list, attr: geo.attributes.aHoop };
    hoops = laid.road || null;
  }
  // What there is of the road: the ring before each stop, the hoops of the years and the
  // projects' (each 0..1). Stopped at a station, what is only on the way is not there to be
  // seen through it. (The worlds are always there, each at its own size: a planet that grew or
  // shrank by itself, as one came to a place or left it, was seen to.)
  function showRoad({ rings, years, road }) {
    places.rings.forEach(({ g, parts: P }, i) => { g.visible = rings[i] > 0.004; for (const m of P) m.material.uniforms.uShow.value = rings[i]; });
    for (const [set, k] of [['years', years], ['road', road]]) if (laid[set]) { laid[set].m.visible = k > 0.004; laid[set].m.material.uniforms.uShow.value = k; }
  }
  function lightHoop(i) {
    if (!hoops || i >= hoops.m.count) return;
    hoops.s[i * 4 + 2] = time.value;
    hoops.attr.needsUpdate = true;
  }

  // ---------- the gate ----------
  const gate = new THREE.Group();
  const gateLit = { value: 0 };
  {
    gate.position.copy(GATE.c);
    gate.quaternion.setFromUnitVectors(new V3(0, 0, 1), GATE.n);
    const mk = (r, t, cut) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 4, 200), ringMat(cut));
      m.scale.setScalar(GATE.r);
      gate.add(m);
      return m;
    };
    gate.userData.rings = [mk(1, 0.05, [24, 0.66, 2.4, 1.4]), mk(1.14, 0.022, [60, 0.4, 1.8, -2]), mk(1.25, 0.03, [12, 0.24, 2.6, 0.8])];
    scene.add(gate);
  }
  // (the block of noise that way is made of, and the weather)
  const billows = block(BLOCK_FS, low ? 48 : 64);
  const passage = createPassage({ group: gate, at: GATE.c, n: GATE.n, R: GATE.r, noise: billows, NOISE, time, tri });

  // ---------- the places before and after ----------
  const places = addPlaces({ scene, bake, BAKE, parts: { NOISE, GLOBE, LIGHT, MOON_FS }, globeMat, addGlobe, addAir, ringMat, time, sun, low, rnd, shared });
  const bodies = [...worlds, ...places.bodies];

  // ---------- fired at, and flown by ----------
  const shots = createShots({ scene, time, sun, low, field, bodies, hoops: () => (hoops && hoops.m.visible ? hoops.list : null) });
  const far = createFar({ scene, time, sun, low, dice, weather: shared.cloud, worlds, shots });
  const relics = createRelics({ scene, time, low, kit, shots });
  const lead = createLead({ scene, time, low, kit });
  const nova = createNova({ scene, time, low, field, shots, bodies });
  const track = createTrack({ scene, time, low, kit, relics });
  const weather = createWeather({ scene, time, sun, low, kit, relics, noise: billows, tri, dice });
  const surge = createSurge({ scene, time, many: relics.cores.length });
  const arena = createArena({ scene, time, low, kit, shots });
  const giants = createWild({ scene, time, low, kit, shots, sun, noise: billows });
  // (who shoots back: there, or past the edge of the map; never both)
  const whose = (o) => (o.wild ? giants : arena);
  shots.foes = {
    get about() { return arena.about || giants.about; },
    cast(p, way, far, pad) { const h = arena.about ? arena.cast(p, way, far, pad) : null; return (giants.about && giants.cast(p, way, h ? h.t : far, pad)) || h; },
    struck: (hit, way, hard) => whose(hit.o).struck(hit, way, hard),
    sized: (o) => whose(o).sized(o),
  };

  // ---------- dust ----------
  const dustU = { uEye: { value: new V3() }, uSlip: { value: new V3() }, uVel: { value: new V3() }, uBox: { value: 150 }, uThin: { value: 0.001 }, uAspect: { value: 1 }, uGain: { value: 0.6 } };
  {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    const p = new Float32Array(Q.dust * 4);
    for (let i = 0; i < p.length; i++) p[i] = rnd();
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(p, 4));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: DUST_VS, fragmentShader: DUST_FS, uniforms: dustU, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    m.renderOrder = 20;
    scene.add(m);
  }

  // ---------- the picture ----------
  const HDR = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
  let main = null, chain = [];
  // How much it is made easier for a machine that does not keep up, once there are few pixels
  // to it already (flight.js, watch). 0: nothing is left out, all of it is as it was meant.
  //   looks a pixel takes at an edge: of the space, of the screens and keys
  let eased = 0;
  const LOOKS = low ? [2, 0, 0, 0] : [4, 2, 0, 0], EDGES = [4, 4, 2, 2];
  function ease(k) {
    if (k === eased) return;
    eased = k;
    weather.ease(k);
    if (main && main.samples !== LOOKS[k]) { main.samples = LOOKS[k]; main.dispose(); }
    if (plate && plate.samples !== EDGES[k]) { plate.dispose(); plate = null; }
  }
  // the canvas is of the screen's own pixels, always, and so is all that is read and pressed;
  // the space behind it is made of as many as there is time for (inner)
  const size = { w: 0, h: 0 }, inner = { w: 0, h: 0 };
  const pass = (fs, uniforms, blend) => new THREE.ShaderMaterial({ vertexShader: FULL_VS, fragmentShader: `precision highp float;\n${fs}`, uniforms, depthTest: false, depthWrite: false, ...(blend ? { blending: THREE.AdditiveBlending, transparent: true } : { blending: THREE.NoBlending }) });
  const down = pass(DOWN_FS, { uT: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
  const up = pass(UP_FS, { uT: { value: null }, uPx: { value: new THREE.Vector2() }, uK: { value: 1 } }, true);
  const last = pass(`#define TAPS ${low ? 9 : 14}\n${FINAL_FS}`, {
    uT: { value: null }, uBloom: { value: null }, uAspect: { value: 1 }, uTime: time, uRush: { value: 0 }, uHead: { value: new THREE.Vector2() },
    uFlare: { value: new THREE.Vector4() }, uHeat: { value: 0 }, uFlash: { value: new THREE.Vector4(0.95, 0.56, 0.25, 0) }, uDim: { value: 1 },
    uCloud: { value: new THREE.Vector4() }, uShade: { value: new THREE.Vector4() }, uRun: { value: 0 }, uGrain: { value: 0 }, uAir: { value: new THREE.Vector4() },
    uShock: { value: new THREE.Vector4() }, uCalm: { value: 0 }, uWell: { value: new THREE.Vector2() }, uHurt: { value: new THREE.Vector4() }, uFight: { value: 0 }, uTx: { value: new V3(1, 1, 0) },
  });
  // what each world's are like: in the light, and in the shade
  const CLOUDS = [[[0.50, 0.44, 0.38], [0.010, 0.040, 0.062]], [[0.95, 0.44, 0.12], [0.075, 0.022, 0.008]], [[0.66, 0.43, 0.24], [0.045, 0.024, 0.018]], [[0.62, 0.55, 0.48], [0.018, 0.045, 0.085]]];
  // ---------- the deck ----------
  // The page's screens and keys, drawn last: over the light of the figures too, with edges of
  // their own, onto a plate that is laid over the picture. And under them the shade the
  // page's text is read on (what the style sheet has it be where there is no flight).
  const deck = new THREE.Scene();
  let plate = null;
  const LAID = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  const over = Object.assign(pass('varying vec2 vP; uniform sampler2D uT; void main() { gl_FragColor = texture2D(uT, vP * 0.5 + 0.5); }', { uT: { value: null } }), LAID);
  const shade = Object.assign(pass(`
    varying vec2 vP;
    uniform vec4 uBox; // where it is on the screen (0..1, y down): left, top, right, foot
    uniform float uK;
    uniform int uKind;
    float ways(float x, float a, float va, float b, float vb, float c, float vc) { return x < b ? mix(va, vb, clamp((x - a) / (b - a), 0.0, 1.0)) : mix(vb, vc, clamp((x - b) / (c - b), 0.0, 1.0)); }
    void main() {
      vec2 q = (vec2(vP.x, -vP.y) * 0.5 + 0.5 - uBox.xy) / (uBox.zw - uBox.xy);
      if (q.y < 0.0 || q.y > 1.0) discard;
      float a;
      if (uKind == 0) a = ways(q.x, 0.0, 0.78, 0.40, 0.50, 0.62, 0.0) * (1.0 - clamp((q.y - 0.62) / 0.38, 0.0, 1.0));
      else if (uKind == 1) a = ways(1.0 - q.y, 0.0, 0.72, 0.55, 0.60, 1.0, 0.15) * (1.0 - clamp((q.y - 0.62) / 0.38, 0.0, 1.0));
      else if (uKind == 2) a = ways(q.x, 0.0, 0.82, 0.42, 0.50, 0.66, 0.0);
      else if (uKind == 4) {
        // over the projects: the corner of the card, and the head
        float r = length(vec2(q.x / 0.62, (1.0 - q.y) / 0.74));
        a = 1.0 - (1.0 - 0.78 * (1.0 - clamp(r / 0.72, 0.0, 1.0))) * (1.0 - 0.62 * (1.0 - clamp(q.y / 0.24, 0.0, 1.0)));
      } else if (uKind == 5) a = 1.0 - (1.0 - 0.82 * (1.0 - clamp((1.0 - q.y) / 0.52, 0.0, 1.0))) * (1.0 - 0.66 * (1.0 - clamp(q.y / 0.22, 0.0, 1.0)));
      else if (uKind == 7) a = 0.6 * clamp((length((q - 0.5) / vec2(1.2, 0.9)) - 0.45) / 0.55, 0.0, 1.0); // (behind a scene that is open)
      else if (uKind == 8) a = 0.74 * smoothstep(0.0, 0.28, q.y) * smoothstep(1.0, 0.78, q.y) * smoothstep(0.0, 0.05, q.x) * smoothstep(1.0, 0.95, q.x); // (names over the sun coming up)
      else if (uKind == 6) a = 0.62 * smoothstep(0.0, 0.16, q.y) * smoothstep(1.0, 0.72, q.y);
      else {
        float up = ways(q.y, 0.0, 0.0, 0.09, 0.7, 0.26, 0.0), f = 1.0 - q.y, dn = f < 0.4 ? ways(f, 0.0, 0.0, 0.10, 0.8, 0.40, 0.4) : 0.4 * (1.0 - clamp((f - 0.4) / 0.2, 0.0, 1.0));
        a = 1.0 - (1.0 - up) * (1.0 - dn);
      }
      if (uKind == 2 || uKind == 3) {
        // (scrolled part of the way, it has no edge)
        a *= mix(1.0, smoothstep(1.0, 0.80, q.y), clamp((1.0 - uBox.w) * 14.0, 0.0, 1.0));
        a *= mix(1.0, smoothstep(0.0, 0.20, q.y), clamp(uBox.y * 14.0, 0.0, 1.0));
      }
      a *= uK;
      gl_FragColor = vec4(vec3(5.0, 8.0, 16.0) / 255.0 * a, a);
    }`, { uBox: { value: new THREE.Vector4() }, uK: { value: 1 }, uKind: { value: 0 } }), LAID);
  // The panel of the page's top (flight-hud.js), for a moment on the first h rows of the
  // canvas: it is taken from there before the space is drawn.
  const lift = pass('varying vec2 vP; uniform sampler2D uT; void main() { gl_FragColor = texture2D(uT, vP * 0.5 + 0.5); }', { uT: { value: null } });
  function strip(what, eye, h, w = size.w) {
    let band = what.userData.band;
    if (!band || band.width !== w || band.height !== h) {
      if (band) band.dispose();
      band = what.userData.band = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: true, samples: 4 });
    }
    kit.deck.value = 1;
    renderer.setRenderTarget(band);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.setClearColor(0x000000, 1);
    renderer.render(what, eye);
    lift.uniforms.uT.value = band.texture;
    renderer.setRenderTarget(null);
    renderer.setViewport(0, size.h - h, w, h);
    draw(lift, null);
    renderer.setViewport(0, 0, size.w, size.h);
  }
  // (the canvas can be seen through, for the panel's sake; the space cannot)
  function seal() {
    const gl = renderer.getContext();
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 1);
    gl.colorMask(false, false, false, true);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.colorMask(true, true, true, true);
  }
  // D: { shades: [{ kind, k, box }], any: something of the deck is there, dim }
  function showDeck(D) {
    for (const h of D.shades) {
      if (h.k < 0.01) continue;
      shade.uniforms.uBox.value.copy(h.box);
      shade.uniforms.uK.value = h.k;
      shade.uniforms.uKind.value = h.kind;
      draw(shade, null);
    }
    if (!D.any) return;
    if (!plate) plate = new THREE.WebGLRenderTarget(size.w, size.h, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: true, samples: EDGES[eased] });
    kit.deck.value = D.dim;
    renderer.setRenderTarget(plate);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.setClearColor(0x000000, 1);
    renderer.render(deck, camera);
    over.uniforms.uT.value = plate.texture;
    draw(over, null);
  }

  // The interface of a fight (flight-duel.js), over all of it: what is light on it as it is, and
  // its things of metal each on a sheet of its own, drawn again only when something on it is not
  // as it was.  I: { scene, cam, w, h (px of the canvas), x, y (from its top left), fresh, rt }
  function inlay(I) {
    const w = Math.max(2, Math.round(I.w)), h = Math.max(2, Math.round(I.h));
    if (!I.rt || I.rt.width !== w || I.rt.height !== h) {
      if (I.rt) I.rt.dispose();
      I.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: true, samples: 4 });
      I.fresh = true;
    }
    if (I.fresh) {
      I.fresh = false;
      kit.deck.value = 1;
      renderer.setRenderTarget(I.rt);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.setClearColor(0x000000, 1);
      renderer.render(I.scene, I.cam);
    }
    over.uniforms.uT.value = I.rt.texture;
    renderer.setRenderTarget(null);
    renderer.setViewport(Math.round(I.x), size.h - Math.round(I.y) - h, w, h);
    draw(over, null);
    renderer.setViewport(0, 0, size.w, size.h);
  }
  function overlay(what, eye) {
    renderer.setRenderTarget(null);
    renderer.render(what, eye);
  }
  function draw(mat, target) {
    flat.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(flatScene, flatCam);
  }
  // dpr: how fine the space is made; own: the canvas, and what lies over it
  function resize(w, h, dpr, own = dpr) {
    const W = Math.max(2, Math.round(w * own)), H = Math.max(2, Math.round(h * own));
    const iw = Math.max(2, Math.round(w * Math.min(dpr, own))), ih = Math.max(2, Math.round(h * Math.min(dpr, own)));
    camera.aspect = w / h;
    px.value = Math.max(1, dpr * Math.min(1.2, 0.7 + h / 2600));
    if (W !== size.w || H !== size.h) {
      size.w = W;
      size.h = H;
      renderer.setPixelRatio(1);
      renderer.setSize(W, H, false);
      if (plate) plate.dispose();
      plate = null;
    }
    if (iw === inner.w && ih === inner.h) return;
    inner.w = iw;
    inner.h = ih;
    weather.resize(iw, ih);
    if (main) main.dispose();
    chain.forEach((t) => t.dispose());
    main = new THREE.WebGLRenderTarget(iw, ih, { ...HDR, depthBuffer: true, samples: LOOKS[eased] });
    last.uniforms.uTx.value.set(1 / iw, 1 / ih, clamp01((W / iw - 1) * 1.2));
    chain = [];
    let cw = iw, ch = ih;
    for (let i = 0; i < (low ? 5 : 6); i++) {
      cw = Math.max(2, cw >> 1);
      ch = Math.max(2, ch >> 1);
      chain.push(new THREE.WebGLRenderTarget(cw, ch, HDR));
    }
  }

  const tmp = new V3(), tmp2 = new V3(), qInv = new THREE.Quaternion();
  let flareK = 0;
  // S: what flight.js says of this moment: { cam {pos, quat, fov}, vel (the camera's, per
  //    second), rush, heat, flash, dim, warp, open (the modules part), lit (the gate), wild:
  //    how much of what is out there is about, and who flies through it (flight-rocks.js) }
  function render(S, dt) {
    time.value += dt;
    const t = time.value;
    camera.position.copy(S.cam.pos);
    camera.quaternion.copy(S.cam.quat);
    camera.fov = S.cam.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    calm.value = S.calm || 0;
    const th = Math.tan((S.cam.fov * Math.PI) / 360);
    skyU.uTan.value.set(th * camera.aspect, th, 1);
    skyU.uCam.value.setFromMatrix4(camera.matrixWorld);

    for (const W of bodies) {
      W.spin += (W.speed || 0) * dt;
      W.body.rotation.y = W.spin;
      if (W.tick) W.tick(dt, t);
      W.group.updateMatrixWorld();
      W.turn.value.setFromMatrix4(W.body.matrixWorld);
      const d = tmp.subVectors(W.c, camera.position).length() / W.r;
      W.close.value = clamp01(((W.far ? 2.6 : 3.8) - d) / 1.4);
      // (inside its air, the far side of the shell is the one to draw)
      const inside = d < W.air * 1.03;
      if (W.shell && W.shell.material.side !== (inside ? THREE.BackSide : THREE.FrontSide)) {
        W.shell.material.side = inside ? THREE.BackSide : THREE.FrontSide;
        W.shell.material.depthTest = !inside;
      }
      // the far ones first, so a nearer one's air goes over them
      const back = Math.round(d * W.r);
      if (W.shell) W.shell.renderOrder = 10 - back * 1e-4;
      if (W.ring) W.ring.renderOrder = W.shell.renderOrder + 5e-5;
    }
    if (worlds[0].nodes) worlds[0].nodes.material.uniforms.uPx.value = inner.h / (2 * th);
    if (worlds[1].open) worlds[1].open.value += ((S.open || 0) - worlds[1].open.value) * (1 - Math.exp(-1.6 * dt));
    gateLit.value += ((S.lit || 0) - gateLit.value) * (1 - Math.exp(-1.2 * dt));
    gate.userData.rings.forEach((r, i) => { r.rotation.z += dt * [0.05, -0.11, 0.07][i] * (1 + 2 * gateLit.value); });

    passage.step(camera, S.pass || null, inner.h, gateLit.value);
    places.tick(dt);
    // (there first, and then shot at: a bolt never goes through what has only just moved)
    const W = S.wild;
    if (W) {
      W.eye = camera.position;
      field.step(dt, W);
      far.step(dt, W);
    }
    if (S.track) track.step(dt, Object.assign(S.track, { eye: camera.position, aspect: camera.aspect, h: inner.h }));
    if (S.relics) relics.step(dt, Object.assign(S.relics, { eye: camera.position, aspect: camera.aspect, h: inner.h }));
    if (S.lead) lead.step(dt, Object.assign(S.lead, { eye: camera.position, aspect: camera.aspect, h: inner.h }));
    if (S.nova) { nova.step(dt, S.nova, camera, inner.h); surge.step(dt, camera, inner.h); }
    if (S.arena) { arena.step(dt, Object.assign(S.arena, { cam: camera, eye: camera.position, aspect: camera.aspect, h: inner.h })); giants.step(dt, S.arena); }
    shots.step(dt, { aspect: camera.aspect, h: inner.h });

    dustU.uEye.value.copy(camera.position);
    const slip = S.slip || 0;
    tmp.set(0, 0, -slip).applyQuaternion(camera.quaternion);
    if (slip) dustU.uSlip.value.addScaledVector(tmp, dt);
    dustU.uVel.value.copy(S.vel).add(tmp).multiplyScalar(0.022 + 0.05 * (S.warp || 0));
    dustU.uAspect.value = camera.aspect;
    dustU.uThin.value = 1.05 / inner.h;
    dustU.uGain.value = 0.45 + Math.min(1, S.vel.length() / 260) * 0.9 + 1.4 * (S.warp || 0) + slip * 0.012;
    if (S.pass && S.pass.shade) dustU.uGain.value *= Math.max(0.05, 1 - 1.6 * S.pass.shade); // (none of it over what is read)

    // the sun on the lens: where, and how much of it the worlds leave showing
    tmp.copy(SUN).applyQuaternion(qInv.copy(camera.quaternion).invert());
    let k = 0;
    if (tmp.z < -0.05) {
      const fx = tmp.x / -tmp.z / (th * camera.aspect), fy = tmp.y / -tmp.z / th;
      last.uniforms.uFlare.value.x = fx;
      last.uniforms.uFlare.value.y = fy;
      k = clamp01((1.5 - Math.max(Math.abs(fx), Math.abs(fy))) / 0.5);
      for (const W of bodies) {
        if (!W.group.visible) continue;
        tmp2.subVectors(W.c, camera.position);
        const along = tmp2.dot(SUN);
        if (along <= 0) continue;
        const off = Math.sqrt(Math.max(0, tmp2.lengthSq() - along * along));
        k *= clamp01((off - W.r * 0.985) / (along * 0.035) + 0.5);
      }
    }
    flareK += (k - flareK) * (1 - Math.exp(-12 * dt));
    last.uniforms.uFlare.value.z = flareK * (1 - 0.6 * calm.value);
    last.uniforms.uFlare.value.w = S.low ? 0 : 1;

    // (the weather's clouds, on a sheet of their own; and then all of it)
    if (S.weather) { weather.step(dt, Object.assign(S.weather, { ahead: camera.getWorldDirection(tmp2), eye: camera.position, aspect: camera.aspect, fov: S.cam.fov, w: inner.w, h: inner.h, vel: S.vel })); if (!passage.all) weather.draw(renderer, camera); }
    renderer.setRenderTarget(main);
    renderer.clear();
    // (on the way through the gate, that is all there is)
    if (!passage.all) renderer.render(scene, camera);
    if (passage.on) renderer.render(passage.scene, camera);

    // the glow: down the sizes, and back up
    let src = main;
    chain.forEach((c, i) => {
      down.uniforms.uT.value = src.texture;
      down.uniforms.uPx.value.set(0.5 / c.width * 1.0, 0.5 / c.height * 1.0);
      down.uniforms.uFirst.value = i === 0 ? 1 : 0;
      draw(down, c);
      src = c;
    });
    for (let i = chain.length - 1; i > 0; i--) {
      up.uniforms.uT.value = chain[i].texture;
      up.uniforms.uPx.value.set(1 / chain[i].width, 1 / chain[i].height);
      up.uniforms.uK.value = 0.86;
      draw(up, chain[i - 1]);
    }
    const L = last.uniforms;
    L.uT.value = main.texture;
    L.uBloom.value = chain[0].texture;
    L.uAspect.value = camera.aspect;
    L.uRush.value = S.rush || 0;
    L.uHead.value.set(S.head ? S.head.x : 0, S.head ? S.head.y : 0);
    L.uHeat.value = S.heat || 0;
    L.uGrain.value = S.grain || 0;
    const air = weather.air;
    L.uAir.value.set(air.x, air.y, air.z, passage.all ? 0 : air.w);
    const Z = S.arena;
    L.uFight.value = Z ? Z.air : 0;
    if (Z) L.uHurt.value.copy(Z.hurt); else L.uHurt.value.set(0, 0, 0, 0);
    if (Z && Z.air > 0.004 && air.w < 0.01) L.uAir.value.set(0.075, 0.006, 0.012, 0.30 * Z.air);
    // (the flash of the guide's core is the colour of that: near white, a little teal)
    const V = S.nova, own = V && V.flash > (S.flash || 0);
    if (own) L.uFlash.value.set(0.70, 1.0, 0.95, V.flash); else L.uFlash.value.set(0.95, 0.56, 0.25, S.flash || 0);
    if (V) { L.uShock.value.set(V.x, V.y, V.r, V.s); L.uCalm.value = V.calm ? 1 : 0; L.uWell.value.set(V.pull, V.dark); } else { L.uShock.value.w = 0; L.uWell.value.set(0, 0); }
    const K = S.cloud;
    if (K && K.k > 0) { const [light, dark] = CLOUDS[K.i]; L.uCloud.value.set(...light, K.k); L.uShade.value.set(...dark, K.part); L.uRun.value = K.run; } else L.uCloud.value.w = 0;
    L.uDim.value = S.dim == null ? 1 : S.dim;
    draw(last, null);
  }

  // Everything baked, everything compiled, a little each frame. Ready is as soon as there is
  // what the page opens on; the rest goes on being made while that is looked at.
  let left = jobs.length;
  const rest = () => new Promise((r) => { const f = () => r(); document.hidden ? setTimeout(f, 30) : requestAnimationFrame(f); });
  async function make(until) {
    while (jobs.length > until) {
      const t = performance.now();
      do jobs.shift()(); while (jobs.length > until && performance.now() - t < 3 && low === false && jobs.length % 2);
      left = jobs.length;
      await rest();
    }
  }
  const later = jobs.length - opening;
  const ready = (async () => {
    for (const m of [down, up, last]) { flat.material = m; await renderer.compileAsync(flatScene, flatCam).catch(() => {}); }
    await renderer.compileAsync(scene, camera).catch(() => {});
    for (const S1 of [weather.dbg.sky, weather.dbg.evenScene, passage.scene]) await renderer.compileAsync(S1, camera).catch(() => {});
    await make(later);
  })();
  const whole = ready.then(() => make(0));

  return {
    renderer, scene, deck, showDeck, strip, seal, camera, worlds, bodies, places, kit, rocks, field, shots, far, relics, lead, nova, surge, track, weather, arena, giants, inlay, overlay, passage, ready, whole, resize, ease, low, grade, render, clearRoad, clearView, layHoops, lightHoop, showRoad,
    sun, clock: time,
    get time() { return time.value; },
    get left() { return left; },
    size, inner,
    dispose() { renderer.dispose(); },
  };
}

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------
// A ball of six-sided plates (and twelve five-sided): the corners of a finely split
// icosahedron are their middles. Each stands off its neighbours, with a bevel.
function plateGeometry(split, rnd) {
  const src = new THREE.IcosahedronGeometry(1, split).attributes.position;
  const verts = new Map(), faces = [];
  const id = (i) => {
    const v = new V3().fromBufferAttribute(src, i).normalize();
    const k = `${Math.round(v.x * 4e3)},${Math.round(v.y * 4e3)},${Math.round(v.z * 4e3)}`;
    if (!verts.has(k)) verts.set(k, { v, f: [] });
    return verts.get(k);
  };
  for (let i = 0; i < src.count; i += 3) {
    const t = [id(i), id(i + 1), id(i + 2)];
    const c = new V3().add(t[0].v).add(t[1].v).add(t[2].v).normalize();
    faces.push(c);
    t.forEach((q) => q.f.push(c));
  }
  const pos = [], nor = [], cen = [], s = [], uv = [];
  const e1 = new V3(), e2 = new V3(), n = new V3(), a = new V3(), b = new V3();
  for (const { v, f } of verts.values()) {
    const dieA = rnd(), dieB = rnd();
    e1.crossVectors(Math.abs(v.y) < 0.9 ? new V3(0, 1, 0) : new V3(1, 0, 0), v).normalize();
    e2.crossVectors(v, e1);
    const ring = f.map((c) => ({ c, a: Math.atan2(c.dot(e2), c.dot(e1)) })).sort((x, y) => x.a - y.a).map((o) => o.c);
    const wide = ring.reduce((m, c) => Math.max(m, c.distanceTo(v)), 0);
    const high = 1 + dieA * 0.007;
    // its corners: at the foot, at the rim, and in from the rim on its face
    const at = (c, k, r) => new V3().copy(v).lerp(c, k).normalize().multiplyScalar(r);
    const foot = ring.map((c) => at(c, 0.9, 0.96)), rim = ring.map((c) => at(c, 0.93, high - 0.007)), face = ring.map((c) => at(c, 0.86, high));
    const mid = new V3().copy(v).multiplyScalar(high);
    const put = (p, kind, inn) => {
      pos.push(p.x, p.y, p.z);
      nor.push(n.x, n.y, n.z);
      cen.push(v.x, v.y, v.z);
      s.push(dieA, inn, kind, dieB);
      uv.push(a.subVectors(p, mid).dot(e1) / wide, a.dot(e2) / wide);
    };
    const flat = (p, q, r, kind, ip, iq, ir) => {
      n.crossVectors(b.subVectors(q, p), a.subVectors(r, p)).normalize();
      put(p, kind, ip);
      put(q, kind, iq);
      put(r, kind, ir);
    };
    ring.forEach((_, i) => {
      const j = (i + 1) % ring.length;
      flat(mid, face[i], face[j], 0, 1, 0, 0);
      flat(face[i], rim[i], rim[j], 1, 0, 0, 0);
      flat(face[i], rim[j], face[j], 1, 0, 0, 0);
      flat(rim[i], foot[i], foot[j], 2, 0, 1, 1);
      flat(rim[i], foot[j], rim[j], 2, 0, 1, 0);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(cen, 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 4));
  g.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
