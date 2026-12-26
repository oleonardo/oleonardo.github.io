// What the space's objects are made of: reading them (assets/objects, built by
// tools/objetos), the one material all of them share, their shadows, and the slates, the
// screens the page's text stands on. What there is and where: flight-objects.js.
import * as THREE from 'three';

const V3 = THREE.Vector3;

// ---------- reading ----------
// The bytes come apart, low and high, and as differences: put back together here.
async function unpack(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const buf = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const b = new Uint8Array(buf);
  let at = 4 + n;
  const nodes = head.nodes.map((h) => {
    const { v, i } = h, pos = new Int16Array(v * 3), nrm = new Int8Array(v * 2), aux = new Uint8Array(v * 2);
    for (let c = 0; c < 3; c++) {
      let x = 0;
      for (let k = 0, lo = at + c * v, hi = at + (3 + c) * v; k < v; k++) {
        const z = b[lo + k] | (b[hi + k] << 8);
        x = (x + ((z >>> 1) ^ -(z & 1))) << 16 >> 16;
        pos[k * 3 + c] = x;
      }
    }
    at += v * 6;
    for (let c = 0; c < 2; c++) for (let k = 0, x = 0; k < v; k++) { x = (x + b[at + c * v + k]) << 24 >> 24; nrm[k * 2 + c] = x; }
    at += v * 2;
    for (let k = 0, x = 0; k < v; k++) { x = (x + b[at + k]) & 255; aux[k * 2] = x; aux[k * 2 + 1] = b[at + v + k]; }
    at += v * 2;
    const idx = v < 65536 ? new Uint16Array(i) : new Uint32Array(i);
    let top = 0;
    for (let k = 0; k < i; k++) { const x = top - (b[at + k] | (b[at + i + k] << 8)); idx[k] = x; if (x === top) top++; }
    at += i * 2;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3, true));
    g.setAttribute('aN', new THREE.BufferAttribute(nrm, 2, true));
    g.setAttribute('aX', new THREE.BufferAttribute(aux, 2, false));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const lo = new V3(...h.b.slice(0, 3)).divideScalar(head.k), hi = new V3(...h.b.slice(3)).divideScalar(head.k);
    g.boundingBox = new THREE.Box3(lo, hi);
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    return { name: h.n, geo: g, at: new V3(...h.o), box: new THREE.Box3(new V3(...h.b.slice(0, 3)), new V3(...h.b.slice(3))) };
  });
  return { k: head.k, nodes };
}

// What is read and pressed is drawn last, over all of the sky's light and nearer than any of
// it (flight-scene.js, showDeck): it makes its own way to the screen's colours.
export const DECK_TONE = `
uniform float uDeck;
vec3 toScreen(vec3 x) {
  x *= 1.02 * uDeck;
  return pow(clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0), vec3(1.0 / 2.2));
}
`;

// ---------- what they stand in: a small, soft picture of the sky, to be reflected ----------
const ENV_BAKE = `
uniform vec3 uSun;
void main() {
  vec3 d = faceDir();
  float day = dot(d, uSun);
  vec3 q = vec3(fbm3(d * 1.6 + 1.7), fbm3(d * 1.6 + 8.3), fbm3(d * 1.6 + 14.9));
  float f = smoothstep(-0.15, 0.45, fbm3(d * 1.9 + q * 1.8));
  // the cold sky, brighter in one long band; warm where the sun is; and a soft light from
  // the far side, low, so that no edge is ever lost in the dark
  float band = exp(-pow(dot(d, normalize(vec3(0.30, 0.86, 0.36))) * 2.2, 2.0));
  vec3 c = vec3(0.010, 0.020, 0.034) + vec3(0.030, 0.150, 0.180) * f * (0.25 + 0.75 * band);
  c += vec3(0.42, 0.20, 0.08) * pow(max(day, 0.0), 4.0) + vec3(2.6, 1.7, 1.0) * pow(max(day, 0.0), 40.0);
  c += vec3(0.16, 0.24, 0.32) * smoothstep(0.45, 0.95, dot(d, normalize(vec3(-0.70, 0.42, 0.58))));
  c += vec3(0.05, 0.09, 0.13) * smoothstep(0.2, 0.9, d.y);
  c *= 0.55 + 0.45 * smoothstep(-0.8, 0.2, d.y);
  gl_FragColor = vec4(sqrt(min(c, vec3(4.0)) * 0.25), 1.0);
}
`;

const HULL_VS = `
attribute vec2 aN;
attribute vec2 aX;
uniform float uK;
varying vec3 vP, vN, vW, vO;
varying float vA;
flat varying float vM;
flat varying float vD;
#ifdef SLATE
uniform vec2 uHalf; // half its size
uniform vec2 uBase; // half the size it was built at
uniform float uUnit; // what one of its own units is
#endif
void main() {
  vec3 n = vec3(aN, 1.0 - abs(aN.x) - abs(aN.y));
  if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
  vO = normalize(n);
  vec3 p = position;
  vP = p * uK;
#ifdef SLATE
  // (built lying down: stood up)
  vP = vec3(vP.x, -vP.z, vP.y);
  vO = vec3(vO.x, -vO.z, vO.y);
  // (its corners go out to where they belong; what is in the middle of a side stays there)
  vec2 out2 = smoothstep(uBase * 0.30, uBase * 0.55, abs(vP.xy)) * sign(vP.xy);
  vec3 q = vP * uUnit;
  q.xy += out2 * (uHalf - uBase * uUnit);
  p = q / uK;
  vP = q / uUnit;
#endif
  // (to the eye in one go: thousands of units out, a stop in the world on the way there
  // costs the last hair's breadths, and what lies close together would flicker)
  mat4 M = modelMatrix, E = modelViewMatrix;
#ifdef USE_INSTANCING
  M = modelMatrix * instanceMatrix;
  E = modelViewMatrix * instanceMatrix;
#endif
  vN = normalize(mat3(M) * vO);
  vec4 w = M * vec4(p, 1.0);
  vW = w.xyz;
  vA = aX.x / 255.0;
  float m = aX.y;
  vD = floor(m / 16.0 + 0.001);
  vM = m - vD * 16.0;
  gl_Position = projectionMatrix * (E * vec4(p, 1.0));
}
`;
const HULL_FS = `
varying vec3 vP, vN, vW, vO;
varying float vA;
flat varying float vM;
flat varying float vD;
uniform samplerCube uEnv;
uniform float uTime;
uniform float uLit;    // its own lights, 0..1
uniform float uHot;    // the one in focus: brighter
uniform vec3 uTurn;    // what changes its colour (material 13): how far round it has, from where (rad), and how bright the edge of that is
uniform float uGhost;  // how far it is from being there (built up out of light)
uniform vec4 uLampP[3]; // lamps by it: where, and how far they reach
uniform vec3 uLampC[3];
uniform highp sampler2D uShadow;
uniform mat4 uShadowM;
uniform vec4 uShadowK; // on, a texel, how far off the face it is looked up, its size
vec3 envAt(vec3 d, float lod) { vec3 c = textureLod(uEnv, d, lod).rgb; return c * c * 4.0; }
float grid(vec2 u, float w, float px) { // lines at whole numbers
  vec2 g = abs(fract(u - 0.5) - 0.5);
  return 1.0 - smoothstep(w, w + px, min(g.x, g.y));
}
float shadow(vec3 w, vec3 N) {
  if (uShadowK.x < 0.5) return 1.0;
  vec4 s = uShadowM * vec4(w + N * uShadowK.z, 1.0);
  vec3 c = s.xyz * 0.5 + 0.5;
  vec2 e = smoothstep(0.0, 0.04, c.xy) * smoothstep(1.0, 0.96, c.xy);
  float in1 = e.x * e.y;
  if (in1 <= 0.0 || c.z > 1.0) return 1.0;
  float a = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float r = uShadowK.y * 1.6, l = 0.0;
  for (int i = 0; i < 6; i++) {
    float t = a + float(i) * 2.399963;
    vec2 o = vec2(cos(t), sin(t)) * r * sqrt((float(i) + 0.5) / 6.0);
    l += step(c.z - 0.0012, texture2D(uShadow, c.xy + o).r);
  }
  return mix(1.0, l / 6.0, in1);
}
void main() {
  vec3 N = normalize(vN), n = normalize(vO), V = normalize(cameraPosition - vW);
  float px = max(length(fwidth(vP)), 1e-5); // (what a pixel covers, in its own units)
  vec3 an = abs(n);
  vec2 uv = an.x > an.y && an.x > an.z ? vP.zy : an.y > an.z ? vP.xz : vP.xy;
  int m = int(vM + 0.5);
  float dice = vD / 15.0, d2 = fract(vD * 0.6180), ao = vA * vA * (3.0 - 2.0 * vA) * 0.5 + vA * 0.5;
  float fine = smoothstep(0.035, 0.008, px), mid = smoothstep(0.16, 0.05, px);
  vec3 glow = vec3(0.0);
  float edge = 0.0;
  if (fine > 0.0) edge = smoothstep(9.0, 30.0, length(fwidth(N)) / px) * fine * smoothstep(0.35, 0.8, vA);

  vec3 alb = vec3(0.5);
  float rough = 0.5, metal = 0.0;
  if (m == 0) { // ceramic
    alb = mix(vec3(0.50, 0.485, 0.455), vec3(0.66, 0.645, 0.61), dice);
    if (vD > 13.5) alb = vec3(0.28, 0.29, 0.30);
    rough = 0.46 + 0.16 * d2;
    if (mid > 0.0) {
      float g = gn(vec3(uv * vec2(1.3, 5.0), dice * 40.0)), g2 = gn(vec3(uv * 9.0, dice * 17.0));
      alb *= 1.0 + mid * (0.20 * g + 0.14 * g2);
      rough += mid * 0.20 * g2;
      vec2 c = uv * mix(1.6, 2.7, d2) + dice * 7.0;
      float line = grid(c, 0.010, px * 2.4) * step(0.3, dice) * mix(0.35, 1.0, fine);
      vec2 cid = floor(c + 0.5);
      alb *= 1.0 - mid * 0.55 * line;
      alb *= 1.0 - mid * 0.12 * step(0.72, hash(cid + dice * 31.0));
      // (rivets at the corners of its panels)
      vec2 rv = abs(fract(c - 0.5) - 0.5) - 0.07;
      alb *= 1.0 - fine * 0.5 * smoothstep(0.022, 0.012, length(rv)) * step(0.3, dice);
    }
    alb = mix(alb, vec3(0.34, 0.33, 0.32), edge * 0.75);
    alb *= mix(vec3(0.50, 0.44, 0.38), vec3(1.0), smoothstep(0.1, 0.75, vA));
  } else if (m == 1) { // graphite
    alb = mix(vec3(0.030, 0.033, 0.040), vec3(0.075, 0.078, 0.088), dice);
    rough = 0.36 + 0.2 * d2;
    metal = 0.35;
    if (mid > 0.0) {
      float g = gn(vec3(uv * 6.0, dice * 23.0));
      rough += mid * 0.22 * g;
      alb *= 1.0 - mid * 0.40 * mix(0.4, 1.0, fine) * grid(uv * 2.1 + dice * 5.0, 0.012, px * 2.4);
    }
    alb = mix(alb, vec3(0.30, 0.30, 0.31), edge * 0.8);
    metal = mix(metal, 0.9, edge);
  } else if (m == 2 || m == 8) { // bare metal; copper
    alb = m == 2 ? mix(vec3(0.36, 0.36, 0.37), vec3(0.56, 0.55, 0.53), dice) : vec3(0.80, 0.42, 0.24);
    rough = 0.30 + 0.12 * d2;
    metal = 1.0;
    if (mid > 0.0) rough += mid * 0.14 * gn(vec3(uv * vec2(3.0, 34.0), dice * 9.0)) + mid * 0.10 * gn(vec3(uv * 4.0, 3.0));
    alb = mix(alb, vec3(0.75), edge * 0.5);
  } else if (m == 3) { // gold foil, crumpled
    vec3 c = cell(vP * 5.5 + dice * 9.0);
    vec3 t = vec3(gn(vP * 4.0 + 3.0), gn(vP * 4.0 + 13.0), gn(vP * 4.0 + 27.0));
    N = normalize(N + mid * (0.55 * t + 0.35 * (vec3(c.z, fract(c.z * 7.0), fract(c.z * 13.0)) - 0.5)));
    alb = vec3(0.98, 0.62, 0.26);
    rough = 0.26;
    metal = 1.0;
  } else if (m == 4) { // its lamps: a line of light, a brighter beat running along it
    float run = 0.72 + 0.28 * sin(uTime * 1.7 + dot(vP, vec3(0.7, 0.5, 0.9)));
    glow = vec3(1.0, 0.42, 0.085) * (1.7 + 2.2 * uHot) * run * uLit;
    alb = vec3(0.10, 0.06, 0.03);
  } else if (m == 5) { // the agents'
    float run = 0.75 + 0.25 * sin(uTime * 2.6 + dot(vP, vec3(1.3, 0.8, 1.1)));
    glow = vec3(0.10, 0.92, 0.76) * (1.25 + 1.5 * uHot) * run * uLit;
    alb = vec3(0.02, 0.06, 0.06);
  } else if (m == 6) { // solar cells
    float g = grid(uv * vec2(3.65, 11.0), 0.03, px * 12.0) * mid;
    alb = mix(vec3(0.010, 0.016, 0.050), vec3(0.018, 0.030, 0.085), dice);
    alb = mix(alb, vec3(0.32, 0.33, 0.36), g * 0.5);
    rough = 0.16 + 0.1 * dice;
    metal = 0.55;
    glow = vec3(0.05, 0.13, 0.42) * pow(1.0 - max(dot(N, V), 0.0), 2.0) * 0.06;
  } else if (m == 7) { // windows, someone in most of them
    float w = fract(dice * 7.3 + 0.2);
    vec2 c = fract(uv * 9.0);
    vec3 in1 = mix(vec3(1.0, 0.56, 0.24), vec3(1.0, 0.80, 0.58), w);
    float blind = mix(1.0, smoothstep(0.35, 0.45, c.y) * 0.8 + 0.2, step(0.55, w) * mid);
    float room = hash(floor(uv * vec2(3.4, 4.6) + dice * 9.0)); // (a large pane is many rooms)
    glow = in1 * (0.45 + 1.0 * w) * blind * (0.18 + 1.05 * room * room) * uLit;
    alb = vec3(0.02);
    rough = 0.12;
  } else if (m == 9) { // a screen of its own: lines of a signal
    vec2 u = uv * 5.0;
    float row = floor(u.y * 2.0), on = step(0.35, hash(vec2(floor(u.x * 1.5 + uTime * (0.4 + hash(vec2(row, 3.0)))), row)));
    glow = vec3(1.0, 0.50, 0.16) * on * step(0.3, fract(u.y * 2.0)) * 0.55 * uLit;
    alb = vec3(0.012);
    rough = 0.12;
  } else if (m == 10) { // working light, white
    glow = vec3(0.86, 0.94, 1.0) * 1.9 * uLit;
    alb = vec3(0.2);
  } else if (m == 13) { // a strip that changes: amber, till it is flown through; and the agents' from there on, both ways round from where that was
    float a = abs(mod(atan(vP.y, vP.x) - uTurn.y + 9.42477796, 6.28318531) - 3.14159265) / 3.14159265;
    float on = uTurn.x * 1.3, k = smoothstep(a, a + 0.10, on), w = (on - a - 0.05) * 12.0, run = 0.80 + 0.20 * sin(uTime * 2.2 + dot(vP, vec3(0.7, 0.5, 0.9)));
    glow = (mix(vec3(1.0, 0.42, 0.085) * (0.8 + 1.5 * uHot), vec3(0.10, 0.92, 0.76) * (0.8 + 1.0 * uHot), k) * run + vec3(0.75, 1.0, 0.95) * 6.0 * uTurn.z * exp(-w * w) * smoothstep(0.0, 0.04, uTurn.x)) * uLit;
    alb = mix(vec3(0.10, 0.06, 0.03), vec3(0.02, 0.06, 0.06), k);
  } else if (m == 12) { // enamel: the guide's own colour
    alb = vec3(0.010, 0.190, 0.205);
    rough = 0.24;
    metal = 0.45;
  } else { alb = vec3(0.008, 0.009, 0.011); rough = 0.35; }

  float sh = dot(N, uSun) > 0.0 ? shadow(vW, normalize(vN)) : 0.0;
  vec3 col = lit(alb, N, V, clamp(rough, 0.12, 1.0), metal, sh * mix(0.45, 1.0, ao));
  // the sky on it
  float nv = max(dot(N, V), 0.0), r1 = clamp(rough, 0.08, 1.0);
  vec3 F0 = mix(vec3(0.04), alb, metal), F = F0 + (max(vec3(1.0 - r1), F0) - F0) * pow(1.0 - nv, 5.0);
  vec3 R = reflect(-V, N);
  float so = clamp(pow(nv + ao, 1.0 + r1 * 3.0) - 1.0 + ao, 0.0, 1.0);
  col += envAt(N, 5.0) * alb * (1.0 - metal) * ao * 1.25 + envAt(R, r1 * 5.5) * F * so * 1.7;
  // and the lamps by it
  for (int i = 0; i < 3; i++) {
    if (uLampP[i].w <= 0.0) continue;
    vec3 l = uLampP[i].xyz - vW;
    float d = length(l), k = d / uLampP[i].w;
    l /= d;
    float fall = 1.0 / (1.0 + 6.0 * k * k) * smoothstep(1.6, 0.6, k);
    vec3 H = normalize(l + V);
    col += uLampC[i] * fall * (alb * (1.0 - metal) * (0.25 + 0.75 * max(dot(N, l), 0.0)) + F0 * min(ggx(max(dot(N, H), 0.0), max(r1, 0.25)), 6.0) * max(dot(N, l), 0.0) * 0.35) * mix(0.35, 1.0, ao);
  }
  col += glow;
  if (uGhost > 0.001) {
    // not all there yet: it comes up out of its own lines, a slice at a time
    float at = hash(floor(uv * 3.0) + floor(vP.xy)) * 0.5 + 0.5 * fract(vP.y * 0.13 + vP.x * 0.07);
    float k = smoothstep(uGhost * 1.2 - 0.2, uGhost * 1.2, at);
    if (k <= 0.0 && uGhost > 0.02) discard;
    col = mix(vec3(1.0, 0.45, 0.12) * 0.8, col, k);
  }
#if defined(SLATE) || defined(DECKED)
  gl_FragColor = vec4(toScreen(col), 1.0);
#else
  gl_FragColor = vec4(min(col, vec3(30.0)), 1.0);
#endif
}
`;
const DEPTH_VS = `
void main() {
  mat4 M = modelMatrix;
#ifdef USE_INSTANCING
  M = modelMatrix * instanceMatrix;
#endif
  gl_Position = projectionMatrix * viewMatrix * M * vec4(position, 1.0);
}
`;

// ---------------------------------------------------------------------------
// T: { renderer, bake, parts: { NOISE, LIGHT }, time, sun, low }
export function createKit(T) {
  const { renderer, parts, time, sun, low } = T;
  const env = T.bake(ENV_BAKE, 64);
  const protos = new Map();
  const load = (name) => {
    if (!protos.has(name)) protos.set(name, unpack(new URL(`./assets/objects/${name}.bin`, import.meta.url).href));
    return protos.get(name);
  };

  // ---------- the shadow the sun casts in the object at hand ----------
  const SIZE = low ? 1024 : 2048;
  const shade = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: true, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  shade.depthTexture = new THREE.DepthTexture(SIZE, SIZE, THREE.UnsignedIntType);
  const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const depthMat = new THREE.ShaderMaterial({ vertexShader: DEPTH_VS, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }', side: THREE.DoubleSide });
  const SH = { map: { value: shade.depthTexture }, m: { value: new THREE.Matrix4() } };
  const holder = new THREE.Scene(), box = new THREE.Vector3();
  holder.matrixWorldAutoUpdate = false;
  // group: what casts it (its matrices are up to date); c, r: the ball it is all in
  function cast(group, c, r) {
    eye.left = eye.bottom = -r;
    eye.right = eye.top = r;
    eye.near = 0;
    eye.far = r * 2;
    eye.position.copy(c).addScaledVector(sun.value, r);
    eye.up.set(0, 1, 0);
    eye.lookAt(c);
    eye.updateMatrixWorld();
    eye.updateProjectionMatrix();
    SH.m.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
    const parent = group.parent, was = renderer.getRenderTarget();
    // (drawn alone: in a scene of its own for as long as that takes)
    holder.children = [group];
    holder.overrideMaterial = depthMat;
    renderer.setRenderTarget(shade);
    renderer.clear(true, true, false);
    renderer.render(holder, eye);
    renderer.setRenderTarget(was);
    holder.children = [];
    group.parent = parent;
  }

  const FS = `precision highp float;\n${parts.NOISE}\n${parts.LIGHT}\n${DECK_TONE}\n${HULL_FS}`, deck = { value: 1 };
  // the material: one program for all of them, the state of each its own
  function hull(k, extra = {}, defines = {}) {
    const U = {
      uSun: sun, uTime: time, uEnv: { value: env }, uK: { value: k }, uLit: { value: 1 }, uHot: { value: 0 }, uTurn: { value: new V3() }, uGhost: { value: 0 },
      uLampP: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uLampC: { value: [0, 1, 2].map(() => new V3()) },
      uShadow: SH.map, uShadowM: SH.m, uShadowK: { value: new THREE.Vector4(0, 1 / SIZE, 0, SIZE) }, uDeck: deck, ...extra,
    };
    return new THREE.ShaderMaterial({ vertexShader: HULL_VS, fragmentShader: FS, uniforms: U, defines });
  }

  // An object, out of what was read: { group, nodes: { name: Object3D }, U: its uniforms }.
  // many: how many of it, drawn at once; own: each piece with lights of its own.
  function make(proto, { scale = 1, many = 0, own = false } = {}) {
    const group = new THREE.Group(), nodes = {}, mat = hull(proto.k), all = [mat.uniforms];
    group.scale.setScalar(scale);
    for (const n of proto.nodes) {
      const g = new THREE.Group();
      g.position.copy(n.at);
      let mt = mat;
      if (own) { mt = hull(proto.k); all.push(mt.uniforms); }
      const m = many ? new THREE.InstancedMesh(n.geo, mt, many) : new THREE.Mesh(n.geo, mt);
      if (!many) m.scale.setScalar(proto.k); else m.frustumCulled = false;
      g.add(m);
      g.userData.mesh = m;
      g.userData.U = mt.uniforms;
      g.userData.home = n.at.clone();
      g.userData.box = n.box;
      group.add(g);
      nodes[n.name] = g;
    }
    return { group, nodes, U: mat.uniforms, all, k: proto.k };
  }
  return { load, make, hull, cast, deck, env: { value: env }, box };
}
