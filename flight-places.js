// The places of the voyage outside the projects (flight-map.js says where): the planet the
// guide sets off from, hours before its dawn, with an aurora on its edge; the road of the
// years, a ring at each stop and a small hoop for every year between; the planet of AI
// Governada, with its cities, that the page goes round as its sun comes up. Built with the
// tools of flight-scene.js, which draws them with the rest.
import * as THREE from 'three';
import { SUN, HOME, GOV, MOON, RINGS, upAt } from './flight-map.js';

const V3 = THREE.Vector3;
const DEG = Math.PI / 180;

// The ground of a planet seen from low over it, by night: seas and land by what is left of
// the light, its weather over them, and cities. Teal: agents at work among the people.
const PLANET_FS = (parts) => `
uniform samplerCube uB;
uniform samplerCube uCl;
uniform vec3 uGlow;    // the light of the sky over it at night
uniform float uDrift;
${parts.NOISE}
${parts.GLOBE}
void main() {
  vec3 d = normalize(vD);
  vec3 V = normalize(cameraPosition - vW);
  float px = length(fwidth(d)); // (how much of the ground one pixel holds: too fine a grain is left out)
  vec4 a = textureCube(uB, d);
  vec3 alb = a.rgb * a.rgb;
  float sea = smoothstep(0.05, 0.02, a.a);
  vec3 n = normalize(mix(grd(uB, d, 0.0026, 0.012), d, sea));
  float cs = cos(uDrift), sn = sin(uDrift);
  vec3 dc = vec3(d.x * cs - d.z * sn, d.y, d.x * sn + d.z * cs);
  vec3 sunL = uSun * uTurn;
  vec4 cl = textureCube(uCl, dc);
  float fine = 1.0 - smoothstep(0.35, 1.0, px * 210.0);
  float g = fbm3(d * 60.0) + 0.6 * fine * fbm3(d * 210.0);
  // (its big weather, and small broken cloud among it)
  float broken = smoothstep(0.52, 0.90, cl.a + 0.55 * g + 0.25 * gn(d * 5.0)) * 0.55;
  float cloud = clamp(max(cl.r * (0.85 + g * 0.8), broken), 0.0, 1.0);
  float under = textureCube(uCl, normalize(dc + sunL * 0.018)).r;
  alb *= 1.0 + g * 0.9 * (1.0 - sea);
  vec3 N = normalize(uTurn * n), S = normalize(uTurn * d);
  float nl = dot(S, uSun);
  vec3 col = lit(alb, N, V, mix(0.80, 0.24, sea), 0.0, (1.0 - 0.75 * under) * smoothstep(-0.03, 0.10, nl)); // (no slope catches a sun that is down)
  float night = smoothstep(0.10, -0.12, nl);
  vec3 white = vec3(0.92, 0.94, 0.97) * SUN_C * smoothstep(-0.02, 0.9, nl) * 0.7;
  white *= mix(vec3(1.0, 0.46, 0.20), vec3(1.0), smoothstep(0.0, 0.34, nl));
  // (the last of the sun runs along the tops of the clouds, after the ground is dark)
  float graze = exp(-pow((nl + 0.01) * 15.0, 2.0));
  white += vec3(1.0, 0.36, 0.11) * graze * (0.05 + 0.40 * cl.a * cl.a) * 0.55;
  // the night's own light, on the clouds more than on the ground
  vec3 dim = uGlow * night;
  col += dim * (alb * 0.8 + vec3(0.006));
  col = mix(col, white + dim * (0.02 + 0.20 * cl.a * cl.a + 0.10 * max(g, 0.0)), cloud * 0.9);

  // cities: where people live, a grain of streets, thick at their hearts, and the roads between
  float where = smoothstep(0.06, 0.50, gn(d * 9.0 + 3.0) + 0.55 * gn(d * 27.0)) * (1.0 - sea);
  float core = smoothstep(0.12, 0.60, gn(d * 52.0 + 9.0) + 0.5 * gn(d * 131.0));
  float f0 = 1.0 - smoothstep(0.35, 1.1, px * 190.0), f1 = 1.0 - smoothstep(0.35, 1.0, px * 520.0), f2 = 1.0 - smoothstep(0.35, 1.0, px * 1300.0);
  float s0 = mix(0.16, 0.6 * pow(max(gn(d * 190.0), 0.0) * 1.9, 2.0), f0);
  float s1 = mix(0.14, 1.5 * pow(max(gn(d * 520.0), 0.0) * 1.9, 3.0), f1);
  float s2 = mix(0.14, 1.7 * pow(max(gn(d * 1300.0), 0.0) * 1.9, 3.0), f2);
  float w1 = max(0.010, px * 120.0), w2 = max(0.014, px * 280.0);
  float web = smoothstep(w1 * 2.2, 0.0, abs(gn(d * 84.0 + 5.0))) * min(1.0, 0.012 / w1) + 0.7 * smoothstep(w2 * 2.2, 0.0, abs(gn(d * 210.0))) * min(1.0, 0.016 / w2);
  float town = where * ((s0 + s1 + s2) * (0.10 + 2.3 * core) + web * (0.10 + 0.9 * core) * (0.4 + s1 * 2.0));
  town = min(town, 1.5);
  float agents = smoothstep(0.30, 0.44, gn(d * 13.0 + 21.0));
  vec3 lamp = mix(vec3(1.0, 0.47, 0.13), vec3(0.16, 0.92, 0.78), agents);
  col += lamp * town * 2.3 * night * (1.0 - 0.88 * cloud);
  col += lamp * where * core * cloud * 0.035 * night; // (and through the clouds over them)
  gl_FragColor = vec4(col, 1.0);
}
`;

// The aurora: curtains hung over the edge of the planet, rays in their folds, blown slowly.
const VEIL_VS = `
attribute vec4 aV; // along it (0..1), up it (0..1), its dice, how tall here
uniform float uTime;
uniform vec3 uN;   // the way up where it hangs
varying vec4 vV;
varying float vFace;
void main() {
  vV = aV;
  vec3 p = position;
  float a = aV.x * 9.0 + aV.z * 20.0;
  vec3 side = normalize(cross(normalize(p), uN));
  vec3 out2 = normalize(cross(side, normalize(p)));
  p += out2 * (0.016 * sin(a * 2.3 + uTime * 0.16) + 0.008 * sin(a * 6.1 - uTime * 0.23)) * (0.5 + 0.5 * aV.y);
  p += side * 0.010 * sin(a * 3.7 + uTime * 0.11) * aV.y;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vFace = 1.0;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const VEIL_FS = (parts) => `
varying vec4 vV;
uniform float uTime;
uniform float uK;
${parts.NOISE}
void main() {
  float x = vV.x * 26.0 + vV.z * 40.0;
  float fold = gn(vec3(x * 0.34 - uTime * 0.05, uTime * 0.07, vV.z * 9.0)) + 0.5;
  float ray = gn(vec3(x * 7.0 + 1.2 * gn(vec3(x * 1.1, uTime * 0.10, 3.0)), uTime * 0.30, vV.z * 7.0)) + 0.5;
  ray = 0.35 + 0.65 * smoothstep(0.25, 0.85, ray) + 0.35 * (gn(vec3(x * 24.0, uTime * 0.5, 1.0)));
  float up = vV.y;
  float tall = 0.22 + 0.55 * smoothstep(0.35, 0.8, fold);
  float a = smoothstep(0.0, 0.05, up) * exp(-up / tall * 1.7) * smoothstep(1.0, 0.7, up);
  a *= smoothstep(0.34, 0.72, fold) * ray;
  a *= smoothstep(0.0, 0.16, vV.x) * smoothstep(1.0, 0.80, vV.x);
  vec3 c = mix(vec3(0.10, 0.95, 0.55), vec3(0.06, 0.45, 0.80), smoothstep(0.05, 0.50, up));
  c = mix(c, vec3(0.42, 0.14, 0.62), smoothstep(0.42, 0.95, up) * 0.7);
  gl_FragColor = vec4(c * a * uK, 1.0);
}
`;

// T, the tools: { scene, bake, BAKE, parts, globe, addGlobe, addAir, ringMat, time, sun, low, rnd, shared }
export function addPlaces(T) {
  const { scene, parts, time, sun, low, rnd } = T;
  const bodies = [];
  function planet(P, spin, tilt, glow, air) {
    const g = new THREE.Group();
    g.position.copy(P.c);
    scene.add(g);
    const body = new THREE.Group();
    body.rotation.set(...tilt);
    g.add(body);
    const W = { key: P === HOME ? 'home' : 'gov', c: P.c, r: P.r, air: air.k, group: g, body, turn: { value: new THREE.Matrix3() }, close: { value: 0 }, spin: tilt[1], speed: spin, tick: null, far: true };
    const drift = { value: 0 };
    const mat = T.globeMat(W, PLANET_FS(parts), { uB: { value: T.shared.fresh }, uCl: { value: T.shared.cloud }, uGlow: { value: new THREE.Color(...glow) }, uDrift: drift }, false);
    W.mesh = T.addGlobe(W, mat, 1);
    T.addAir(W, air.tint, air.dusk, air.thick, air.haze, air.line);
    W.tick = (dt) => { drift.value += dt * 0.0011; };
    bodies.push(W);
    return W;
  }
  const home = planet(HOME, 0.0016, [0.5, 2.2, 0.3], [0.016, 0.050, 0.056], { k: 1.045, tint: [0.20, 0.52, 0.80], dusk: [1.0, 0.40, 0.13], thick: 2.6, haze: 1.5, line: [0.05, 0.34, 0.30] });
  const gov = planet(GOV, 0.0016, [-0.35, 0.4, -0.5], [0.014, 0.034, 0.050], { k: 1.045, tint: [0.24, 0.50, 0.86], dusk: [1.0, 0.42, 0.14], thick: 2.6, haze: 1.7, line: [0.03, 0.17, 0.20] });

  // ---------- the aurora over home ----------
  {
    const n = upAt(-3 * DEG, 0, new V3());
    const t = SUN.clone().addScaledVector(n, -SUN.dot(n)).normalize(), l = new V3().crossVectors(n, t);
    const pos = [], av = [], idx = [], f = new V3(), p = new V3();
    const SEG = low ? 90 : 180, ROWS = 6;
    // (each: from, to round the horizon, away from the sun; how far off; how tall)
    const veils = [[62, 8, 31.5, 0.115], [84, 30, 35.5, 0.15], [44, -6, 28.5, 0.075]].slice(0, low ? 2 : 3);
    for (const [from, to, off, tall] of veils) {
      const base = pos.length / 3, die = rnd();
      for (let i = 0; i <= SEG; i++) {
        const k = i / SEG, az = (from + (to - from) * k) * DEG;
        const far = (off + 2.2 * Math.sin(k * 7 + die * 9) + 0.9 * Math.sin(k * 17 + die * 20)) * DEG;
        f.copy(t).multiplyScalar(Math.cos(az)).addScaledVector(l, Math.sin(az));
        p.copy(n).multiplyScalar(Math.cos(far)).addScaledVector(f, Math.sin(far));
        for (let r = 0; r <= ROWS; r++) {
          const v = r / ROWS, R = 1.012 + tall * v;
          pos.push(p.x * R, p.y * R, p.z * R);
          av.push(k, v, die, tall);
          if (i < SEG && r < ROWS) { const q = base + i * (ROWS + 1) + r; idx.push(q, q + 1, q + ROWS + 1, q + 1, q + ROWS + 2, q + ROWS + 1); }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aV', new THREE.Float32BufferAttribute(av, 4));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VEIL_VS, fragmentShader: `precision highp float;\n${VEIL_FS(parts)}`, uniforms: { uTime: time, uN: { value: n }, uK: { value: 0.36 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.scale.setScalar(HOME.r);
    m.renderOrder = 12;
    m.frustumCulled = false;
    home.group.add(m);
    home.veil = m;
  }

  // ---------- the road of the years ----------
  const rings = RINGS.map((o, i) => {
    const g = new THREE.Group();
    g.position.copy(o.p);
    g.quaternion.setFromUnitVectors(new V3(0, 0, 1), o.dir);
    const mk = (r, tube, cut) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 4, 180), T.ringMat(cut));
      m.scale.setScalar(o.r);
      g.add(m);
      return m;
    };
    // (its marks are its place in the four: one lit part, two, three, four)
    const parts2 = [mk(1, 0.016, [12, 0.5, 1.5, 0.8]), mk(1.09, 0.009, [i + 1, 0.86, 1.9, -1.1]), mk(0.93, 0.006, [72, 0.36, 1.0, 1.6])];
    scene.add(g);
    return { g, parts: parts2 };
  });

  // a moon, by the first of it
  let moon = null;
  {
    const g = new THREE.Group();
    g.position.copy(MOON.c);
    scene.add(g);
    const body = new THREE.Group();
    body.rotation.set(0.3, 0, 0.2);
    g.add(body);
    const W = { key: 'moon', c: MOON.c, r: MOON.r, air: 1, group: g, body, turn: { value: new THREE.Matrix3() }, close: { value: 0 }, spin: 0.7, speed: 0.004, tick: null };
    T.addGlobe(W, T.globeMat(W, parts.MOON_FS, { uA: { value: T.shared.old } }));
    bodies.push(W);
    moon = W;
  }

  return {
    bodies, home, gov, rings, moon,
    tick(dt) { rings.forEach(({ parts: P }, i) => { P[1].rotation.z += dt * 0.05 * (i % 2 ? -1 : 1); P[2].rotation.z -= dt * 0.03; }); },
  };
}
