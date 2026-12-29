// The rocks out there: a belt across the road of the projects and others along the way, the
// pebbles between them, and what is left of one that is shot to pieces (flight-shots.js does
// the shooting). They are looked at from near and hit where they are hit, so each has a shape
// that can be asked for: how far out its ground is, any way from its middle.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const damp = (k, dt) => 1 - Math.exp(-k * dt);

// ---------------------------------------------------------------------------
// What they look like
// ---------------------------------------------------------------------------
export const LAMPS = 4;
// Bare rock under one sun: the ground is that of the old world (its craters, a cube of them
// turned another way for each rock), stood in relief, with the shadow its own edges throw and
// that of the planets over it. Where it is shot it glows, and cools.
const LAMP = `
uniform vec4 uLampP[${LAMPS}]; // what burns near it: where, and how far that reaches
uniform vec3 uLampC[${LAMPS}];
uniform vec4 uWave;  // the guide's core, let go of (flight-nova.js): from where, how far it has got
uniform vec2 uWaveK; // how bright that is where it is, and at its front
vec3 lamps(vec3 alb, vec3 N, vec3 w) {
  vec3 c = vec3(0.0);
  if (uWaveK.x + uWaveK.y > 0.002) {
    vec3 l = uWave.xyz - w;
    float d = length(l), at = (d - uWave.w) / (9.0 + 0.07 * uWave.w), f = 0.10 + max(dot(N, l / max(d, 1e-3)), 0.0);
    c += vec3(0.20, 1.0, 0.86) * f * (uWaveK.x * 5.0 / (1.0 + d * d * 0.0011) + uWaveK.y * exp(-at * at) * 14.0);
  }
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 l = uLampP[i].xyz - w;
    float d = length(l), k = d / max(uLampP[i].w, 1e-3);
    c += uLampC[i] * (0.12 + max(dot(N, l / max(d, 1e-3)), 0.0)) * pow(max(1.0 - k, 0.0), 2.0) / (0.06 + k);
  }
  return c * alb;
}
vec3 ember(float k) { return vec3(1.0, 0.27, 0.045) * k * 2.4 + vec3(1.0, 0.70, 0.34) * k * k * k * 7.0; }
`;
const ROCK_VS = (balls) => `
attribute vec4 aSpin; // the axis it turns on, and how fast
attribute vec4 aLook; // its dice, twice; what it is made of; how large it is
#ifdef CHUNK
attribute vec4 aFrom; // where it flies off from, and when
attribute vec4 aFly;  // how fast, and how long it is seen
#else
attribute vec4 aHot;  // where it was last hit (on it), and when
#endif
uniform float uTime;
uniform vec4 uBall[${balls}];
uniform vec3 uSun;
varying vec3 vP2, vNl, vW;
varying mat3 vM, vQ;
varying vec4 vLook, vHot;
varying float vSh;
mat3 turn(vec3 a, float t) {
  float c = cos(t), s = sin(t), k = 1.0 - c;
  return mat3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s,
              a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s,
              a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k);
}
void main() {
  vP2 = position;
  vNl = normal;
  vLook = aLook;
  vQ = turn(normalize(vec3(aLook.x - 0.5, aLook.y - 0.5, 0.31)), aLook.y * 40.0);
  vec3 ax = normalize(aSpin.xyz), w;
#ifdef CHUNK
  float age = uTime - aFrom.w, on = step(0.0, age) * (1.0 - smoothstep(0.70, 1.0, age / aFly.w));
  if (on <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vM = turn(ax, age * aSpin.w + aLook.x * 6.0);
  w = aFrom.xyz + aFly.xyz * (1.0 - exp(-0.45 * age)) / 0.45 + vM * position * aLook.w * on;
  vHot = vec4(0.0, 0.0, 0.0, aFrom.w);
#else
  vM = mat3(instanceMatrix) * turn(ax, uTime * aSpin.w + aSpin.x * 20.0);
  vec3 mid = instanceMatrix[3].xyz;
  w = mid + vM * position;
  // (from too far off it is not there yet: no cloud of dots behind what is near)
  w = mix(w, mid, smoothstep(1500.0, 2000.0, distance(cameraPosition, mid)));
  vHot = aHot;
#endif
  vW = w;
  vSh = 1.0;
  for (int i = 0; i < ${balls}; i++) {
    vec3 o = w - uBall[i].xyz;
    float along = dot(o, uSun);
    if (along < 0.0) vSh *= smoothstep(uBall[i].w * 0.95, uBall[i].w * 1.03, length(o - uSun * along));
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;
const ROCK_FS = `
uniform samplerCube uA;
uniform float uTime;
varying vec3 vP2, vNl, vW;
varying mat3 vM, vQ;
varying vec4 vLook, vHot;
varying float vSh;
void main() {
  vec3 d = normalize(vP2), n0 = normalize(vNl), V = normalize(cameraPosition - vW);
  vec3 t = normalize(cross(abs(n0.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0), n0)), b = cross(n0, t);
  vec4 a = textureCube(uA, vQ * d);
  const float e = 0.011;
  float hx = textureCube(uA, vQ * (d + t * e)).a - a.a, hy = textureCube(uA, vQ * (d + b * e)).a - a.a;
  // (its grain, as far as there are pixels to hold it)
  float px = length(fwidth(vP2)), f1 = 1.0 - smoothstep(0.25, 0.9, px * 9.0);
  vec3 g = f1 * vec3(gn(vP2 * 9.0), gn(vP2 * 9.0 + 9.0), gn(vP2 * 9.0 + 21.0));
#ifndef LOW
  float f2 = 1.0 - smoothstep(0.25, 0.9, px * 31.0);
  if (f2 > 0.0) g += f2 * 0.7 * vec3(gn(vP2 * 31.0), gn(vP2 * 31.0 + 9.0), gn(vP2 * 31.0 + 21.0));
#endif
  vec3 nl = normalize(n0 - (t * hx + b * hy) * 8.0 + g * 0.42);
  vec3 N = normalize(vM * nl);
  float grain = g.x + g.y;

  // what it is made of: stone; stone with ice in its hollows; iron; stone with ore in it
  float kind = vLook.z, hue = vLook.x;
  vec3 raw = a.rgb * a.rgb * (1.0 + 0.55 * grain);
  vec3 alb = raw * mix(vec3(1.45, 1.22, 1.05), vec3(1.05, 1.08, 1.16), hue);
  float rough = 0.90, metal = 0.0;
  float ice = step(0.5, kind) * step(kind, 1.5) * smoothstep(0.54, 0.40, a.a + 0.16 * grain);
  alb = mix(alb, vec3(0.36, 0.45, 0.52) * (1.0 + 0.5 * grain), ice);
  rough = mix(rough, 0.34, ice);
  float iron = step(1.5, kind) * step(kind, 2.5);
  alb = mix(alb, vec3(0.34, 0.32, 0.30) * (0.45 + 1.1 * a.a + 0.5 * grain), iron);
  rough = mix(rough, 0.46 + 0.3 * (1.0 - a.a), iron);
  metal = 0.85 * iron;
  float ore = step(2.5, kind);
  float vein = ore * smoothstep(0.075, 0.0, abs(gn(vP2 * 2.3 + hue * 30.0) + 0.10 * grain)) * smoothstep(-0.05, 0.25, gn(vP2 * 1.4 + 7.0));
  alb *= 0.50 + 0.62 * smoothstep(0.22, 0.60, a.a); // (the bottom of things sees less of the sky)

  // the shadow its own edges throw
  vec3 L = normalize(uSun * vM), lt = L - n0 * dot(L, n0);
  float up = max(dot(L, n0), 0.0);
  float edge = textureCube(uA, vQ * (d + lt * 0.030)).a - a.a - up * 0.05;
#ifndef LOW
  edge = max(edge, textureCube(uA, vQ * (d + lt * 0.085)).a - a.a - up * 0.14);
#endif
  float shade = vSh * (1.0 - 0.85 * smoothstep(0.0, 0.10, edge)) * smoothstep(-0.02, 0.10, dot(n0, L));

  vec3 col = lit(alb, N, V, rough, metal, shade);
  col += lamps(alb + 0.02, N, vW);
  // (against the sun its edge is alight)
  float back = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0) * max(dot(-V, uSun), 0.0);
  col += vec3(1.0, 0.62, 0.34) * back * 0.40 * vSh;
  col += vec3(1.0, 0.40, 0.075) * vein * (0.75 + 0.35 * sin(uTime * 1.3 + hue * 9.0));

  float age = uTime - vHot.w;
#ifdef CHUNK
  // (broken off just now: its inner side still glows)
  float raw2 = smoothstep(0.10, -0.32, gn(vP2 * 1.7 + vLook.xyx * 17.0));
  col += ember(raw2 * (0.75 + 0.9 * grain) * exp(-age * 1.05) * 1.25);
#else
  if (vHot.w > 0.0 && age < 30.0) {
    float r = distance(vP2, vHot.xyz);
    float crack = smoothstep(0.10, 0.0, abs(gn(vP2 * 5.0 + 3.0) + 0.3 * gn(vP2 * 13.0)));
    float scar = exp(-r * r * 26.0) + 0.75 * crack * exp(-r * r * 5.0);
    col = mix(col, col * 0.25, exp(-r * r * 12.0) * smoothstep(30.0, 14.0, age));
    col += ember(scar * exp(-age * 0.85) * 1.15);
  }
#endif
  gl_FragColor = vec4(col, 1.0);
}
`;
// The pebbles: a box of them round the camera, never ending (as the dust is), as many as
// there are rocks about.
const GRIT_VS = `
attribute vec4 aP;    // its place in the box (0..1), its dice
uniform vec3 uEye;
uniform float uBox, uThick, uTime;
varying vec3 vW;
varying float vDie, vFar;
void main() {
  vec3 p = (fract(aP.xyz - uEye / uBox + 0.5) - 0.5) * uBox + uEye;
  float die = fract(aP.w * 7.31), d = length(p - uEye), t = uTime * (0.3 + 1.6 * die) + aP.w * 60.0;
  // (none in our eyes, none coming up out of nowhere)
  float s = (0.07 + 0.62 * pow(die, 5.0)) * smoothstep(uBox * 0.5, uBox * 0.34, d) * smoothstep(5.0, 13.0, d) * step(fract(aP.w * 3.7), uThick);
  // (they are but grains: however near one goes by, it is never so large on the screen that it is
  // seen to be a bare lump. What is looked at is the rocks, which have a ground of their own)
  s = min(s, 0.0042 * d);
  if (s < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 a = normalize(aP.xyz - 0.5), q = position * vec3(1.0, 0.7, 0.85);
  q = q * cos(t) + cross(a, q) * sin(t) + a * dot(a, q) * (1.0 - cos(t));
  vW = p + q * s;
  vDie = die;
  vFar = d / uBox;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}
`;
const GRIT_FS = `
varying vec3 vW;
varying float vDie, vFar;
void main() {
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW))), V = normalize(cameraPosition - vW);
  vec3 alb = mix(vec3(0.17, 0.125, 0.095), vec3(0.15, 0.17, 0.19), fract(vDie * 5.0));
  vec3 col = lit(alb, N, V, 0.8, 0.0, 1.0) + lamps(alb, N, vW);
  col += vec3(1.0, 0.62, 0.34) * pow(max(dot(-V, uSun), 0.0), 3.0) * 0.12;
  gl_FragColor = vec4(col, 1.0);
}
`;

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------
// A rock's ground: how far out it is, that way (v, of length 1). A ball, wavy, sheared off
// flat on some sides, and hit a few times, long ago, by others.
function shapeOf(rnd, cuts, hits) {
  const way = () => new V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
  const flats = Array.from({ length: cuts }, () => ({ n: way(), d: 0.66 + rnd() * 0.26 }));
  const bowls = Array.from({ length: hits }, () => ({ c: way(), r: 0.30 + rnd() * 0.62, d: 0.10 + rnd() * 0.16 }));
  const w = Array.from({ length: 9 }, () => [rnd() * 3 + 1.2, rnd() * 3 + 1.2, rnd() * 3 + 1.2, rnd() * TAU, 0.03 + rnd() * 0.06]);
  return (v) => {
    let r = 1;
    for (const [x, y, z, a, k] of w) r += k * Math.sin(v.x * x * 2 + a) * Math.sin(v.y * y * 2 + a * 2) * Math.sin(v.z * z * 2 + a * 3);
    for (const f of flats) {
      const c = v.dot(f.n);
      if (c < 0.2) continue;
      const q = f.d / c, h = clamp01(0.5 + (r - q) / 0.12); // (the edge between the two worn round)
      r = r + (q - r) * h - 0.06 * h * (1 - h);
    }
    for (const b of bowls) {
      const x = v.distanceTo(b.c) / b.r;
      if (x < 1) r -= b.d * (1 - x * x);
      if (x < 1.8) r += 0.24 * b.d * Math.exp(-Math.pow((x - 1) * 4.5, 2));
    }
    return Math.max(0.35, r);
  };
}
function rockGeometry(split, shape) {
  const g = new THREE.IcosahedronGeometry(1, split);
  const p = g.attributes.position, v = new V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    v.multiplyScalar(shape(v));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  // (smooth over its corners: the copies of each share one normal)
  const sum = new Map(), key = (i) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
  const a = new V3(), b = new V3(), c = new V3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    c.fromBufferAttribute(p, i + 2).sub(a);
    b.cross(c);
    for (let k = 0; k < 3; k++) { const q = key(i + k); if (!sum.has(q)) sum.set(q, new V3()); sum.get(q).add(b); }
  }
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { a.copy(sum.get(key(i))).normalize(); n.setXYZ(i, a.x, a.y, a.z); }
  g.deleteAttribute('uv');
  return g;
}

// ---------------------------------------------------------------------------
// The field
// ---------------------------------------------------------------------------
// T: { scene, parts: { NOISE, LIGHT }, time, sun, low, dice, ground: the old world's cube,
//      worlds, balls: [{ c, r }] what stands in the sun's way }
// track: what the rings to be flown through are laid along (flight-map.js)
export function createRocks({ scene, parts, time, sun, low, dice, ground, worlds, balls, track }) {
  const Q = low ? { rocks: 124, big: 16, spare: 3, fine: 6, plain: 2, chunks: 72, grit: 110, roam: 5, track: 44 } : { rocks: 440, big: 60, spare: 6, fine: 10, plain: 4, chunks: 180, grit: 420, roam: 8, track: 150 };
  const rnd = dice(7741), rocks = [], shapes = [0, 1, 2].map((k) => shapeOf(dice(91 + k * 7), 5, 6));
  const lampP = Array.from({ length: LAMPS }, () => new THREE.Vector4(0, 0, 0, 1)), lampC = Array.from({ length: LAMPS }, () => new V3());
  const lampK = new Float32Array(LAMPS), lampFade = new Float32Array(LAMPS).fill(8);
  const shared = {
    uSun: sun, uTime: time, uA: { value: ground }, uLampP: { value: lampP }, uLampC: { value: lampC }, uWave: { value: new THREE.Vector4() }, uWaveK: { value: new THREE.Vector2() },
    uBall: { value: balls.map((b) => new THREE.Vector4(b.c.x, b.c.y, b.c.z, b.r)) },
  };
  const rockMat = (defines = '') => new THREE.ShaderMaterial({
    vertexShader: `${defines}\n${ROCK_VS(balls.length)}`,
    fragmentShader: `precision highp float;\n${defines}\n${low ? '#define LOW\n' : ''}${parts.NOISE}\n${parts.LIGHT}\n${LAMP}\n${ROCK_FS}`,
    uniforms: shared,
  });
  const mat = rockMat();

  // where they are
  const spots = [];
  {
    const a = worlds[0].c, b = worlds[1].c, dir = new V3().subVectors(b, a), up = new V3(0, 1, 0), side = new V3().crossVectors(dir, up).normalize();
    const inBelt = (o, thin = 1) => o.copy(a).addScaledVector(dir, 0.5 + (rnd() - 0.5) * 0.36 * thin).addScaledVector(side, (rnd() < 0.5 ? -1 : 1) * Math.pow(rnd(), 1.7) * 900).addScaledVector(up, (rnd() - 0.5) * 300 * (0.4 + rnd()));
    // (they keep together, in families, each about a few big ones)
    const hubs = Array.from({ length: Q.big }, (_, i) => {
      const v = new V3(), r = 7 + Math.pow(rnd(), 1.7) * 19;
      if (i % 3 < 2) inBelt(v); else v.set((rnd() - 0.5) * 2900, (rnd() - 0.5) * 900, -2300 - rnd() * 7300);
      spots.push({ p: v, r, big: true });
      return { p: v, r };
    });
    for (let i = 0; i < Q.rocks * 1.4; i++) {
      // most across the road from the first world to the second; some further on; and some,
      // thinly, by the road of the years
      const v = new V3();
      let r = 1.2 + Math.pow(rnd(), 5) * (i < Q.rocks ? 8 : 7);
      if (i >= Q.rocks) {
        const s = rnd() < 0.5 ? -1 : 1;
        v.set(-190 + s * (70 + Math.pow(rnd(), 1.6) * 620), 120 + (rnd() - 0.5) * 380, 330 + rnd() * 5350);
      } else if (rnd() < 0.62) {
        const h = hubs[Math.floor(rnd() * hubs.length)], away = h.r * (1.7 + Math.pow(rnd(), 1.5) * 5);
        v.set(rnd() - 0.5, (rnd() - 0.5) * 0.7, rnd() - 0.5).normalize().multiplyScalar(away).add(h.p);
        r = Math.min(r, h.r * 0.45);
      } else if (i < Q.rocks * 0.75) inBelt(v);
      else v.set((rnd() - 0.5) * 2900, (rnd() - 0.5) * 1000, -2200 - rnd() * 7500);
      spots.push({ p: v, r });
    }
    for (let i = 0; i < Q.roam; i++) spots.push({ p: new V3(0, -9e3, 0), r: 2.4 + rnd() * 4.6, roam: true });
    // (and a gorge of them round the training track, by dice of its own: the large ones farther out)
    const own = dice(5151), t = new V3(), n = new V3(), end = track.end.p;
    for (let i = 0; i < Q.track; i++) {
      const big = i % 6 === 0, r = big ? 11 + 17 * Math.pow(own(), 1.5) : 1.3 + 7 * Math.pow(own(), 3), v = new V3();
      for (let k = 0; k < 12; k++) {
        const u = 0.02 + 0.98 * own(), away = (big ? 82 : 52) + r * 1.4 + (big ? 130 : 105) * Math.pow(own(), 1.5);
        t.copy(track.at(track.n * Math.min(1, u + 0.004))).sub(track.at(track.n * Math.max(0, u - 0.004))).normalize();
        n.set(own() - 0.5, (own() - 0.5) * 0.9, own() - 0.5).cross(t).normalize();
        v.copy(track.at(track.n * u)).addScaledVector(n, away);
        if (v.distanceTo(end) > 105 + r && !track.line.some((p) => p.distanceTo(v) < 47 + r * 1.3)) break;
        v.set(0, -9e3, 0);
      }
      if (v.y > -8e3) spots.push({ p: v, r, big, dice: own });
    }
  }

  // (each shape twice: worked out finely for the big ones, plainly for the others)
  const M = new THREE.Matrix4(), e = new THREE.Euler(), none = new V3(), meshes = [];
  const s1 = new V3();
  const put = (o) => { o.mesh.setMatrixAt(o.i, M.compose(o.p, o.q, o.gone ? none : s1.copy(o.s).multiplyScalar(o.k))); o.mesh.instanceMatrix.needsUpdate = true; };
  for (const big of [true, false]) shapes.forEach((shape, k) => {
    const mine = spots.filter((o, i) => !!o.big === big && i % 3 === k), n = mine.length + (big ? 0 : Q.spare);
    if (!n) return;
    while (mine.length < n) mine.push({ p: new V3(0, -9e3, 0), r: 1, child: true });
    const geo = rockGeometry(big ? Q.fine : Q.plain, shape), m = new THREE.InstancedMesh(geo, mat, n);
    const spin = new Float32Array(n * 4), look = new Float32Array(n * 4), hot = new Float32Array(n * 4);
    mine.forEach((o, i) => {
      const rnd1 = o.dice || rnd, die = rnd1();
      Object.assign(o, {
        mesh: m, i, shape, k: 1, v: null, gone: !!(o.child || o.roam), back: Infinity, home: o.p.clone(),
        q: new THREE.Quaternion().setFromEuler(e.set(rnd1() * TAU, rnd1() * TAU, 0)),
        ax: new V3(rnd1() - 0.5, rnd1() - 0.5, rnd1() - 0.5), w: (rnd1() - 0.5) * (big ? 0.16 : 0.5), s: new V3(),
        kind: die < 0.56 ? 0 : die < 0.76 ? 1 : die < 0.90 ? 2 : 3, stretch: [0.8 + rnd1() * 0.4, 0.7 + rnd1() * 0.5], die: [rnd1(), rnd1()],
      });
      size(o, o.r);
      spin.set([o.ax.x, o.ax.y, o.ax.z, o.w], i * 4);
      look.set([o.die[0], o.die[1], o.kind, o.r], i * 4);
      hot[i * 4 + 3] = -1;
      rocks.push(o);
    });
    geo.setAttribute('aSpin', new THREE.InstancedBufferAttribute(spin, 4));
    geo.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 4));
    geo.setAttribute('aHot', new THREE.InstancedBufferAttribute(hot, 4).setUsage(THREE.DynamicDrawUsage));
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mine.forEach(put);
    scene.add(m);
    meshes.push(m);
  });
  function size(o, r) {
    o.r = r;
    o.s.set(r * o.stretch[0], r * o.stretch[1], r);
    o.hp = o.hp0 = Math.min(9, Math.max(1, Math.round(r / 2.1)));
  }
  const kids = rocks.filter((o) => o.child), roamers = rocks.filter((o) => o.roam);

  // ---------- kept off the road, and off what is read ----------
  const d = new V3(), qv = new THREE.Quaternion();
  // (the road: see flight.js, which knows it)
  function clearRoad(pts, room) {
    for (const o of rocks) {
      if (o.child || o.roam) continue;
      for (const p of pts) {
        d.subVectors(o.p, p);
        const need = room + o.r * 1.15;
        if (d.lengthSq() < need * need) { d.y += 0.01; o.p.copy(p).addScaledVector(d.normalize(), need * (1.05 + rnd() * 0.8)); }
      }
      for (const w of worlds) {
        d.subVectors(o.p, w.c);
        const need = w.r * w.reach + 24 + o.r;
        if (d.length() < need) o.p.copy(w.c).addScaledVector(d.normalize(), need + rnd() * 1.2 * w.r);
      }
      o.home.copy(o.p);
      put(o);
    }
  }
  // Nor in front of, behind, or across what there is to read at a stop: V, { p, q, th, asp, boxes:
  // [x0, x1, y0, y1] (-1..1, up) }.
  // (all the views there are, each time: out of one of them is not to be into another)
  const seenAt = {};
  function clearView(these, of) {
    seenAt[of] = these;
    const views = Object.values(seenAt).flat();
    for (const o of rocks) {
      if (o.child || o.roam) continue;
      let moved = false;
      for (let n = 0; n < 9; n++) {
        const V = views.find((v) => {
          d.subVectors(o.p, v.p).applyQuaternion(qv.copy(v.q).invert());
          if (d.z > -6 || d.z < -1300) return false;
          const z = -d.z, x = d.x / z / (v.th * v.asp), y = d.y / z / v.th, r = (o.r * 1.15) / z / v.th;
          return v.boxes.some((b) => x > b[0] - r / v.asp && x < b[1] + r / v.asp && y > b[2] - r && y < b[3] + r);
        });
        if (!V) break;
        // (down out of it, under the road)
        o.p.y -= 150 + rnd() * 170;
        moved = true;
      }
      if (!moved) continue;
      o.home.copy(o.p);
      put(o);
    }
  }

  // ---------- where one is hit ----------
  const q0 = new V3(), q1 = new V3(), lo = new V3(), dirL = new V3(), U = new V3();
  // (from the space to its own frame, as it has turned by now: what the shader does, undone)
  function toLocal(o, p, out) {
    out.subVectors(p, o.p).applyQuaternion(qv.copy(o.q).invert()).divide(U.copy(o.s).multiplyScalar(o.k));
    return out.applyAxisAngle(U.copy(o.ax).normalize(), -(time.value * o.w + o.ax.x * 20));
  }
  const hitAt = { o: null, t: 1, p: new V3(), l: new V3(), n: new V3() };
  // The first of them on the way from p to that far along dir: or one gone by so closely
  // (pad) that nobody would say it was missed.
  function cast(p, dir, far, pad = 0) {
    hitAt.o = null;
    let best = far;
    for (const o of rocks) {
      if (o.gone) continue;
      const R = o.r * 1.32 + pad;
      q0.subVectors(o.p, p);
      const along = q0.dot(dir), off2 = q0.lengthSq() - along * along;
      if (off2 > R * R || along < -R || along - R > best) continue;
      // (in through its ball, and on until it is under the ground there)
      const half = Math.sqrt(R * R - off2), from = Math.max(0, along - half), to = Math.min(best, along + half);
      if (to <= from) continue;
      const step = (to - from) / 14;
      let near = 1e9, nearT = 0;
      for (let i = 0; i <= 14; i++) {
        const t = from + step * i, l = toLocal(o, q1.copy(p).addScaledVector(dir, t), lo), L = l.length(), over = (L - o.shape(dirL.copy(l).divideScalar(L || 1))) * o.r;
        if (over < near) { near = over; nearT = t; }
        if (over < 0) break;
      }
      if (near < pad && nearT < best) {
        best = nearT;
        hitAt.o = o;
        hitAt.t = nearT;
        hitAt.p.copy(p).addScaledVector(dir, nearT);
        toLocal(o, hitAt.p, hitAt.l);
        hitAt.l.normalize();
        hitAt.l.multiplyScalar(o.shape(hitAt.l));
        hitAt.n.subVectors(hitAt.p, o.p).normalize();
      }
    }
    return hitAt.o ? hitAt : null;
  }
  // Hit there (H, from cast), from that way: it glows, is pushed, and at last breaks.
  // True if it did.
  function strike(H, dir, hard = 1) {
    const o = H.o;
    const attr = o.mesh.geometry.attributes.aHot;
    attr.setXYZW(o.i, H.l.x, H.l.y, H.l.z, time.value);
    attr.needsUpdate = true;
    o.v = o.v || new V3();
    o.v.addScaledVector(dir, (26 * hard) / (1 + o.r * o.r * 0.35));
    o.hp -= hard;
    return o.hp <= 0;
  }
  // In pieces: some of it goes on as smaller rocks, some as chunks that fly off and are lost
  // sight of. It is back where it was once nobody is there to see that. (whole: false, when
  // nothing is to be left of it; n: so many chips)
  function smash(o, dir, whole = true, n = -1) {
    o.gone = true;
    o.back = time.value + 26 + 20 * Math.random();
    put(o);
    const r = o.r, v = o.v || none;
    if (whole && r > 4.2) {
      const n = r > 9 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const c = kids.find((k) => k.gone);
        if (!c) break;
        d.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
        c.gone = false;
        c.k = 1;
        c.kind = o.kind;
        c.back = time.value + 30;
        size(c, Math.min(7, r * (0.34 + 0.16 * Math.random())));
        c.p.copy(o.p).addScaledVector(d, r * 0.55);
        c.v = new V3().copy(v).addScaledVector(d, 7 + Math.random() * 9 + r * 0.5).addScaledVector(dir, 5);
        c.w = (Math.random() - 0.5) * 2.4;
        const G = c.mesh.geometry.attributes;
        G.aSpin.setW(c.i, c.w);
        G.aLook.setXYZW(c.i, c.die[0], c.die[1], c.kind, c.r);
        // (its broken side to where the middle was, still hot)
        toLocal(c, o.p, lo).normalize();
        G.aHot.setXYZW(c.i, lo.x * 0.8, lo.y * 0.8, lo.z * 0.8, time.value);
        G.aSpin.needsUpdate = G.aLook.needsUpdate = G.aHot.needsUpdate = true;
        put(c);
      }
    }
    if (n) chips(o.p, n > 0 ? n : Math.round((low ? 7 : 13) + Math.min(12, r)), r * (n > 0 ? 0.36 : 0.30), v, (whole ? 9 : 26) + r * 1.5, r * 0.45, dir, o.kind);
  }

  // ---------- the pieces ----------
  // (thrown once, and left to the GPU: see ROCK_VS)
  let at = 0;
  const bitsMat = rockMat('#define CHUNK');
  const bits = [0, 1].map((k) => {
    const n = Q.chunks >> 1, geo = rockGeometry(low ? 1 : 2, shapeOf(dice(311 + k), 9, 1));
    const A = Object.fromEntries(['aFrom', 'aFly', 'aSpin', 'aLook'].map((name) => {
      const t = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, t);
      return [name, t];
    }));
    for (let i = 0; i < n; i++) A.aFrom.setW(i, 1e9);
    const g = new THREE.InstancedBufferGeometry();
    for (const name in geo.attributes) g.setAttribute(name, geo.attributes[name]);
    g.instanceCount = n;
    const m = new THREE.Mesh(g, bitsMat);
    m.frustumCulled = m.visible = false;
    scene.add(m);
    return { m, A, n, till: 0 };
  });
  // n of them from p, so big at most, on the way v and out from there at that speed
  function chips(p, n, r, v, speed, wide, dir, kind = 0) {
    const t = time.value;
    for (let i = 0; i < n; i++) {
      const B = bits[at % 2], j = (at >> 1) % B.n, R = Math.random;
      at++;
      d.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
      const s = speed * (0.35 + R() * 0.9), big = r * (0.22 + 0.78 * Math.pow(R(), 2.2));
      B.A.aFrom.setXYZW(j, p.x + d.x * wide, p.y + d.y * wide, p.z + d.z * wide, t);
      B.A.aFly.setXYZW(j, v.x + d.x * s + dir.x * speed * 0.35, v.y + d.y * s + dir.y * speed * 0.35, v.z + d.z * s + dir.z * speed * 0.35, 3.2 + R() * 4.5);
      B.A.aSpin.setXYZW(j, R() - 0.5, R() - 0.5, R() - 0.5, (R() - 0.5) * 9);
      B.A.aLook.setXYZW(j, R(), R(), kind, big);
      B.m.visible = true;
      B.till = t + 8;
      for (const name in B.A) B.A[name].needsUpdate = true;
    }
  }

  // ---------- the pebbles ----------
  const gritU = { ...shared, uEye: { value: new V3() }, uBox: { value: 170 }, uThick: { value: 0 } };
  const grit = (() => {
    const src = new THREE.IcosahedronGeometry(1, low ? 0 : 1), g = new THREE.InstancedBufferGeometry(), p = new Float32Array(Q.grit * 4), pos = src.attributes.position, v = new V3(), shape = shapeOf(dice(77), 5, 0);
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).normalize(); v.multiplyScalar(shape(v)); pos.setXYZ(i, v.x, v.y, v.z); }
    g.setAttribute('position', pos);
    for (let i = 0; i < p.length; i++) p[i] = rnd();
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(p, 4));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: GRIT_VS, fragmentShader: `precision highp float;\n${parts.LIGHT}\n${LAMP}\n${GRIT_FS}`, uniforms: gritU, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    m.visible = false;
    scene.add(m);
    return m;
  })();

  // ---------- lights ----------
  // Something burns there: how bright, how far that reaches, how fast it dies. (0 is the
  // shot under way's own: flight-shots.js)
  function lamp(p, bright, reach, fade = 5, i = -1) {
    if (i < 0) { i = 1; for (let k = 2; k < LAMPS; k++) if (lampK[k] < lampK[i]) i = k; if (lampK[i] > bright) return; }
    lampP[i].set(p.x, p.y, p.z, reach);
    lampK[i] = bright;
    lampFade[i] = fade;
  }

  // ---------- a moment of it ----------
  const F = new V3(), side = new V3();
  // S: { eye, on (0..1: how much of the open space there is, off the page), ship: { p, v,
  //    aim: the way it flies } or none, keep: [{ c, r }] where there is no place for a stray }
  function step(dt, S) {
    const t = time.value;
    let about = 0;
    for (const o of rocks) {
      if (o.gone) {
        if (o.back < t && !o.child && !o.roam && o.home.distanceTo(S.eye) > 620) {
          o.gone = false;
          o.p.copy(o.home);
          o.v = null;
          o.k = 0;
          size(o, o.r);
          o.mesh.geometry.attributes.aHot.setW(o.i, -1);
          o.mesh.geometry.attributes.aHot.needsUpdate = true;
          put(o);
        }
        continue;
      }
      if (o.p.distanceToSquared(S.eye) < 78400) about += 1 + o.r * 0.12;
      if (o.child) {
        // (the pieces of one shrink away in the end)
        if (o.back < t) { o.k -= dt * 0.5; if (o.k <= 0) o.gone = true; put(o); }
      } else if (o.k < 1 && !o.roam) { o.k = Math.min(1, o.k + dt * 0.4); put(o); }
      if (!o.v) continue;
      o.p.addScaledVector(o.v, dt);
      if (!o.roam) o.v.multiplyScalar(1 - damp(0.12, dt));
      put(o);
    }
    strays(dt, S);
    for (let i = 0; i < LAMPS; i++) {
      lampK[i] *= Math.exp(-lampFade[i] * dt);
      if (lampK[i] < 0.004) lampK[i] = 0;
      lampC[i].set(1, 0.50, 0.17).multiplyScalar(lampK[i]);
    }
    for (const B of bits) if (B.m.visible && B.till < t) B.m.visible = false;
    // (swept away with all the rest of it, for a while)
    const swept = api.calm > t, thick = swept ? 0 : S.on * Math.min(1, 0.16 + about * 0.07);
    gritU.uThick.value += (thick - gritU.uThick.value) * damp(swept ? 5 : 1.6, dt);
    grit.visible = gritU.uThick.value > 0.01;
    gritU.uEye.value.copy(S.eye);
  }
  // Wherever it is flown by hand there are some that come its way: ahead and to the side,
  // never on the way itself, never by a place.
  function strays(dt, S) {
    for (const o of roamers) {
      if (!S.ship) {
        if (o.gone) continue;
        o.k -= dt * 2.2;
        if (o.k <= 0) { o.gone = true; o.k = 0; }
        put(o);
        continue;
      }
      const P = S.ship;
      if (o.gone) {
        if (!P.roams || api.calm > time.value || Math.random() > dt * 1.6) continue;
        F.copy(P.aim);
        side.set(Math.random() - 0.5, (Math.random() - 0.5) * 0.7, Math.random() - 0.5).addScaledVector(F, -0.2);
        side.addScaledVector(F, -side.dot(F)).normalize();
        o.p.copy(P.p).addScaledVector(F, 420 + Math.random() * 460).addScaledVector(side, 46 + Math.random() * 190);
        if (S.keep.some((k) => k.c.distanceTo(o.p) < k.r + 40)) continue;
        o.gone = false;
        o.k = 0;
        size(o, 2.4 + Math.random() * 4.8);
        o.v = new V3().copy(side).multiplyScalar(-(2 + Math.random() * 6));
        o.mesh.geometry.attributes.aHot.setW(o.i, -1);
        o.mesh.geometry.attributes.aHot.needsUpdate = true;
        o.back = Infinity;
        continue;
      }
      if (o.k < 1) o.k = Math.min(1, o.k + dt * 0.9);
      d.subVectors(o.p, P.p);
      if (d.length() > 1100 || (d.dot(P.aim) < -120) || S.keep.some((k) => k.c.distanceTo(o.p) < k.r + 14)) { o.gone = true; o.k = 0; put(o); }
    }
  }

  // (calm: till then none comes along; wave: see LAMP)
  const api = { rocks, meshes, clearRoad, clearView, cast, strike, smash, chips, lamp, step, uniforms: shared, LAMP, calm: 0, wave: shared };
  return api;
}
