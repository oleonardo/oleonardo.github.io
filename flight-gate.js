// What there is in the gate: a way of its own, from there to far beyond, that is gone along. It
// is seen into from outside, through the ring, deeper the nearer one is to it; gone into, it is
// all there is, till its far end comes up with the sky of the other side in it.
//
// It is a tube, looked for along each line of sight: where that meets the wall, and before it
// the rings it is held open by (each like the gate itself) and the light that runs along it.
// Whoever is outside looks in through the mouth (a disc, there in the scene); whoever is inside
// has it all round (a sheet over the picture). Both are the same tube, so that going in there is
// no moment when one is changed for the other. (How it is flown is flight.js's: stepPass.)
import * as THREE from 'three';

const V3 = THREE.Vector3;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ramp = (x, a, b) => { x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); };

export const HOOP = 6.5; // from one of its rings to the next, in its radii

const MOUTH_VS = `
varying vec3 vDir;
varying vec2 vUv;
void main() { vUv = uv * 2.0 - 1.0; vec4 w = modelMatrix * vec4(position, 1.0); vDir = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const SHEET_VS = `
varying vec3 vDir;
varying vec2 vUv;
uniform vec3 uTan;
uniform mat3 uCam;
void main() { vUv = vec2(0.0); vDir = uCam * vec3(position.xy * uTan.xy, -1.0); gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const TUBE_FS = (NOISE) => `
precision highp float;
precision highp sampler3D;
layout(location = 0) out vec4 oC;
varying vec3 vDir;
varying vec2 vUv;
uniform sampler3D uN;
uniform mat3 uM;      // the world, as the way lies: z along it
uniform vec3 uO;      // the eye there, in its radii (z: how far in)
uniform vec2 uBend;   // how it bends ahead of us
uniform float uTime, uPx, uLit;
uniform float uGo;    // how fast it goes by, 0..1
uniform float uEnd;   // how far ahead its far end is
uniform float uVeil;  // the light that end is still closed by
uniform float uOpen;  // (from outside: how far in one can see)
${NOISE}
const float TAU1 = 6.2831853;
const float HOOP = ${HOOP.toFixed(2)};
// how far along that line of sight is that far off the middle of it (from z on; c: how far that
// has bent there): a step at a time, each as far as it is sure not to be there yet
float hit(vec2 o, vec2 k, float R, float z, out vec2 c) {
  float B = length(uBend);
  for (int i = 0; i < 9; i++) {
    float g = R - length(o + k * z - uBend * z * z);
    if (g < 0.0) break;
    float m = length(k - 2.0 * uBend * z);
    z += 2.0 * g / max(m + sqrt(m * m + 4.0 * B * g), 1e-3);
  }
  z = min(z, 70.0);
  c = uBend * z * z;
  return z;
}
vec2 turned(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
float band(float x, float a, float b, float w) { return smoothstep(a - w, a + w, x) * (1.0 - smoothstep(b - w, b + w, x)); }
// the light of its far end, and of its mouth: arms of it going round
vec4 eye(vec2 p, float t) {
  float r = length(p), tw = atan(p.y, p.x) + 2.6 / (r + 0.25) - t * 0.35;
  float n = fbm3(vec3(cos(tw) * 1.6, sin(tw) * 1.6, r * 3.0 - t * 0.22)) + 0.5, arm = smoothstep(0.45, 0.85, n), deep = exp(-r * r * 5.0);
  vec3 c = mix(vec3(0.30, 0.11, 0.03), vec3(1.0, 0.62, 0.28), arm);
  return vec4(c * (0.16 + 0.75 * arm * smoothstep(0.05, 0.6, r)) + vec3(1.0, 0.88, 0.70) * deep * 1.5, 0.30 + 0.55 * arm + deep);
}
// (o: the eye, across; oz: how far in; k: the line of sight, across for each step along)
vec4 tube(vec2 o, float oz, vec2 k) {
  vec2 c;
  float z0 = max(0.0, -oz), z1 = hit(o, k, 1.0, z0, c), Z = oz + z1;
  vec2 n = normalize(o + k * z1 - c);
  float px = uPx * length(vec3(k, 1.0));
  // its wall: the night drawn out along it, rust and gold where that is thin
  vec2 m = turned(n, 0.085 * Z);
  float drift = uTime * 0.05;
  vec4 A = texture(uN, vec3(m * 0.40, Z * 0.030 - drift)), B = texture(uN, vec3(m * 0.95 + 0.3, Z * 0.055 + drift));
  vec4 D = texture(uN, vec3(turned(m, 0.05 * Z) * 1.9 + 0.6, Z * 0.036 - drift * 2.0));
  float bil = smoothstep(0.30, 0.72, A.r), thin = smoothstep(0.42, 0.74, B.r) * bil, vein = smoothstep(0.60, 0.86, D.g);
  vec3 col = mix(vec3(0.002, 0.005, 0.012), vec3(0.012, 0.036, 0.078), bil * (0.25 + 0.75 * B.g));
  col += vec3(0.30, 0.080, 0.014) * thin * thin * 0.85;
  col += vec3(1.0, 0.52, 0.17) * vein * vein * (0.10 + 1.05 * thin) * 1.5;
  // (lit by each of its rings, as that goes by)
  float at1 = abs(fract(Z / HOOP + 0.5) - 0.5) * HOOP;
  col += vec3(1.0, 0.47, 0.14) * exp(-at1 * 1.9) * smoothstep(0.5 * HOOP, 0.8 * HOOP, Z) * (0.05 + 0.26 * A.r);
  float deep = exp(-z1 * 0.040);
  col = mix(vec3(0.100, 0.044, 0.018), col, deep);
  float al = 1.0;
  // the far end: the other sky, and what light there still is before that
  if (uEnd < z1) {
    vec2 q = o + k * uEnd - uBend * uEnd * uEnd;
    float r = length(q);
    vec4 E = eye(q * 0.9, uTime);
    float gone = 1.0 - uVeil, film = gone <= 0.0 ? 1.0 : smoothstep(gone * 1.5 - 0.42, gone * 1.5, r * 0.75 + 0.35 * (E.a - 0.4)) * (1.0 - smoothstep(0.85, 1.0, gone));
    vec3 light = mix(vec3(1.0, 0.60, 0.26), vec3(1.0, 0.90, 0.74), exp(-r * r * 2.2)) * (0.55 + 0.75 * E.a);
    float rim = exp(-(1.0 - min(r, 1.0)) * 15.0);
    al = clamp(film + rim * 0.8, 0.0, 1.0);
    col = light * film * 1.25 + vec3(1.0, 0.50, 0.15) * rim * 1.5 + vec3(1.0, 0.62, 0.26) * 0.5 * film * (1.0 - film);
    z1 = uEnd;
  }
  // the light that runs along it, at three depths
  for (int j = 0; j < 3; j++) {
    float fj = float(j), R = 0.93 - 0.17 * fj, N = 96.0 - 26.0 * fj;
    vec2 cc;
    float z = hit(o, k, R, z0, cc);
    if (z > z1 || z > 60.0) continue;
    vec2 v = turned(o + k * z - cc, 0.06 * (oz + z));
    float an = atan(v.y, v.x) / TAU1 * N, id = mod(floor(an), N), h = h1(id + 31.7 * fj + 1.0);
    float q = (oz + z) / (9.0 + 7.0 * h) + h * 17.0, die = h1(floor(q) * 3.1 + id * 7.7 + fj);
    float len = 0.10 + 0.55 * uGo, f = fract(q), lies = smoothstep(0.0, 0.03, f) * smoothstep(len, len * 0.25, f) * step(0.66, die);
    float w = max(0.055, 1.3 * px * z / (R * TAU1 / N)), x = (fract(an) - 0.5) / w;
    col += mix(vec3(0.55, 0.72, 1.0), vec3(1.0, 0.70, 0.36), step(0.45, h)) * exp(-x * x) * lies * (0.055 / w) * exp(-z * 0.050) * smoothstep(0.1, 0.7, z) * (0.5 + 1.6 * uGo);
  }
  // its rings, the far ones first: plates of dark metal, a strip of light in each, and a finer one
  // within that
  float first = floor(oz / HOOP) + 1.0;
  first = max(first, 1.0);
  for (int i = 5; i >= 0; i--) {
    float nth = first + float(i), z = nth * HOOP - oz;
    if (z > z1 + 0.4 || z > uEnd - 1.0 || z < 0.04) continue;
    vec2 q = o + k * z - uBend * z * z;
    float r = length(q), w = max(0.0025, px * z * 0.8);
    if (r < 0.74 || r > 1.12) continue;
    float s = mod(nth, 2.0) * 2.0 - 1.0, an = atan(q.y, q.x) / TAU1, t = an * 24.0 + s * uTime * 0.5 + nth * 0.37, f = fract(t), wa = 24.0 * w / (TAU1 * r);
    float plate = band(r, 0.885, 1.06, w) * band(f, 0.07, 0.93, wa), strip = band(r, 0.928, 0.966, w) * band(f, 0.17, 0.83, wa);
    float edge = band(r, 0.885, 0.900, w) * band(f, 0.07, 0.93, wa), far = exp(-z * 0.030) * smoothstep(0.04, 0.5, z);
    vec3 metal = vec3(0.030, 0.027, 0.025) + vec3(0.22, 0.13, 0.06) * edge + 0.05 * A.rgb * vec3(1.0, 0.7, 0.45);
    float f2 = fract(an * 72.0 - s * uTime * 1.1), ticks = band(r, 0.800, 0.822, w) * band(f2, 0.28, 0.72, 3.0 * wa), line = band(r, 0.842, 0.849, w);
    float solid = plate * smoothstep(0.04, 0.5, z);
    col = mix(col, metal, solid);
    al = mix(al, 1.0, solid);
    col += vec3(1.0, 0.46, 0.115) * (strip * 2.5 + ticks * 0.8 + line * 1.2) * far;
  }
  // and where it all comes from
  vec2 g = (o + k * 30.0 - uBend * 900.0) / 30.0;
  float gr = dot(g, g);
  col += vec3(1.0, 0.68, 0.36) * (0.95 * exp(-gr * 260.0) + 0.16 * exp(-sqrt(gr) * 7.0)) * al * smoothstep(3.0, 14.0, uEnd);
  return vec4(col, al);
}
void main() {
  vec3 d = normalize(uM * vDir);
#ifdef MOUTH
  float r = length(vUv);
  if (r > 1.0) discard;
  vec4 E = eye(vUv, uTime);
  float edge = smoothstep(1.0, 0.86, r), al = E.a * edge * (0.45 + 0.55 * uLit);
  vec4 shut = vec4(E.rgb * al * (0.8 + 1.2 * uLit), al * 0.6);
  // (it clears from the middle out)
  float see = smoothstep(0.0, 0.55, uOpen * 1.55 - r * 0.72 - 0.30 * (E.a - 0.4)) * step(0.02, d.z);
  if (see > 0.002) {
    vec2 k = d.xy / max(d.z, 0.02);
    vec4 T = tube(uO.xy, uO.z, k);
    float rim = exp(-(1.0 - r) * 13.0);
    T.rgb += vec3(1.0, 0.50, 0.16) * rim * 1.1;
    shut = mix(shut, vec4(T.rgb, 1.0), see * smoothstep(1.0, 0.985, r)) + vec4(E.rgb, 0.0) * 0.55 * see * (1.0 - see);
  }
  oC = shut;
#else
  oC = tube(uO.xy, uO.z, d.xy / max(d.z, 0.02));
#endif
}
`;

// noise: the block of it the clouds are made of too (flight-weather.js); NOISE: what the shaders
// here have of their own; group: the gate's; R: its radius; at, n: where it is, and the way it faces
export function createPassage({ group, at, n, R, noise, NOISE, time, tri }) {
  const own = () => ({ uN: { value: noise }, uM: { value: new THREE.Matrix3() }, uO: { value: new V3(0, 0, -99) }, uBend: { value: new THREE.Vector2() }, uTime: time, uPx: { value: 0.001 }, uLit: { value: 0 }, uGo: { value: 0 }, uEnd: { value: 900 }, uVeil: { value: 1 }, uOpen: { value: 0 }, uTan: { value: new V3() }, uCam: { value: new THREE.Matrix3() } });
  const mat = (uniforms, vertexShader, defines, more) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader: TUBE_FS(NOISE), uniforms, defines, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...more });
  const MU = own(), SU = own();
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat(MU, MOUTH_VS, { MOUTH: 1 }, { side: THREE.DoubleSide }));
  mouth.scale.setScalar(R * 0.97);
  mouth.renderOrder = 14;
  group.add(mouth);
  const scene = new THREE.Scene(), sheet = new THREE.Mesh(tri, mat(SU, SHEET_VS, {}, { depthTest: false }));
  sheet.frustumCulled = false;
  scene.add(sheet);

  const x = new V3(), y = new V3(), z = new V3(), e = new V3(), UP = new V3(0, 1, 0);
  // (across it, up it, and along it that way)
  function lie(ax, M) {
    z.copy(ax).normalize();
    x.crossVectors(z, UP).normalize();
    y.crossVectors(x, z);
    M.set(x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z);
  }
  // where someone is, by the gate, in its own terms (dir: 1 on from the projects, -1 back to them)
  function where(p, dir, out) {
    lie(e.copy(n).multiplyScalar(-dir), MU.uM.value);
    e.subVectors(p, at).divideScalar(R);
    return out.set(e.dot(x), e.dot(y), e.dot(z));
  }
  // S: { ax: which way it goes, in the world; x, y, z: where the eye is in it; bx, by: how it
  //    bends; go; end; veil } or none, if one is not in there
  let on = false;
  function step(camera, S, h, lit) {
    const px = (2 * Math.tan((camera.fov * Math.PI) / 360)) / h, dir = e.subVectors(camera.position, at).dot(n) > 0 ? 1 : -1;
    MU.uPx.value = SU.uPx.value = px;
    MU.uLit.value = lit;
    where(camera.position, dir, MU.uO.value);
    // (from near its axis one looks in from farther off than from beside it)
    const O = MU.uO.value, far = O.length(), side = Math.abs(O.z) / Math.max(far, 1e-3);
    MU.uOpen.value = ramp(far, 21, 6) * ramp(side, 0.12, 0.5);
    on = !!S;
    if (!S) return;
    lie(S.ax, SU.uM.value);
    SU.uO.value.set(S.x, S.y, Math.max(0, S.z));
    SU.uBend.value.set(S.bx, S.by);
    SU.uGo.value = S.go;
    SU.uEnd.value = S.end;
    SU.uVeil.value = S.veil;
    const th = Math.tan((camera.fov * Math.PI) / 360);
    SU.uTan.value.set(th * camera.aspect, th, 1);
    SU.uCam.value.setFromMatrix4(camera.matrixWorld);
  }
  return {
    scene, step, where,
    get on() { return on && SU.uEnd.value > 0; },
    // (nothing else to be seen: what is out there need not be drawn)
    get all() { return on && SU.uEnd.value > 0 && SU.uVeil.value >= 1; },
    dbg: { MU, SU },
  };
}
