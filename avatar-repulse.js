// The jets in the guide's palms, when it stops itself with its hands (avatar-scene.js:
// brakeArms): out of each a jet of light, white in the hand and teal beyond, with the pulses
// it is made of running down it; a flare round the hand it comes out of; and rings of it
// thrown off ahead, a wide one as they light and small ones for as long as they push.
import * as THREE from 'three';

const TEAL = new THREE.Color(0x5eead4), PALE = new THREE.Color(0xe9fffb);

const NOISE = /* glsl */ `
  float h1(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float ns(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h1(i), h1(i + vec3(1, 0, 0)), f.x), mix(h1(i + vec3(0, 1, 0)), h1(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(h1(i + vec3(0, 0, 1)), h1(i + vec3(1, 0, 1)), f.x), mix(h1(i + vec3(0, 1, 1)), h1(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }`;

export function makeRepulse({ low = false } = {}) {
  const group = new THREE.Group();
  group.visible = false;
  const time = { value: 0 }, colours = { uTeal: { value: TEAL }, uPale: { value: PALE } };
  const lit = (uniforms, vertexShader, fragmentShader, deep = true) => new THREE.ShaderMaterial({
    uniforms: { uTime: time, ...colours, ...uniforms }, vertexShader, fragmentShader,
    transparent: true, depthWrite: false, depthTest: deep, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });

  // The jet: one unit long, along +y; a body of light with no edge to it, densest where it is
  // looked through longest. (hot: the white needle down the middle of it)
  const turned = (pts) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(22).map((q) => new THREE.Vector2(Math.max(1e-5, q.x), q.y)), low ? 18 : 28);
  const wide = turned([[0.050, 0], [0.085, 0.05], [0.115, 0.18], [0.150, 0.42], [0.195, 0.72], [0.235, 1]]);
  const thin = turned([[0.034, 0], [0.050, 0.04], [0.046, 0.18], [0.034, 0.45], [0.018, 0.75], [0.0001, 1]]);
  const VERT = /* glsl */ `
    varying vec2 vPl; varying vec3 vPn; varying vec3 vPv;
    void main() {
      vPl = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vPn = normalize(normalMatrix * normal); vPv = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }`;
  const jetOf = (hot) => lit({ uP: { value: 0 }, uSeed: { value: 0 } }, VERT, /* glsl */ `
    uniform float uTime, uP, uSeed; uniform vec3 uTeal, uPale;
    varying vec2 vPl; varying vec3 vPn; varying vec3 vPv;
    ${NOISE}
    void main() {
      float y = vPl.y, a = vPl.x * 6.2831853;
      float thick = pow(abs(dot(normalize(vPn), normalize(vPv))), ${hot ? '1.6' : '2.4'});
      float lick = ns(vec3(cos(a) * 2.2, sin(a) * 2.2, y * 4.0 - uTime * 15.0) + uSeed);
      float pulse = pow(0.5 + 0.5 * cos(y * 30.0 - uTime * 62.0 + uSeed), 4.0);
      ${hot ? `
      float body = pow(1.0 - y, 1.3) * (0.85 + 0.6 * pulse * (1.0 - y));
      vec3 c = mix(uPale, uTeal, smoothstep(0.25, 0.95, y)) * 1.7;` : `
      float body = pow(1.0 - smoothstep(0.05 + 0.35 * lick, 1.0, y), 1.8) * (0.55 + 0.75 * lick) * (0.7 + 0.8 * pulse * (1.0 - y));
      vec3 c = mix(uPale, uTeal, smoothstep(0.0, 0.16, y)) * 1.15;`}
      float o = clamp(thick * body * uP * ${hot ? '1.0' : '0.62'}, 0.0, 1.0) * smoothstep(0.0, 0.03, y);
      if (o < 0.003) discard;
      gl_FragColor = vec4(c, o);
    }`);

  // The flare: seen from wherever we are; the hand is in front of what it hides of it, and a
  // little of it comes over the hand all the same (veil: it is that much nearer to us).
  const quad = new THREE.PlaneGeometry(1, 1);
  const flareOf = (veil) => lit({ uP: { value: 0 } }, 'varying vec2 vU; void main() { vU = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', /* glsl */ `
    uniform float uTime, uP; uniform vec3 uTeal, uPale; varying vec2 vU;
    void main() {
      float d = length(vU) * 2.0, a = 1.0 - smoothstep(0.0, 1.0, d);
      ${veil ? 'float o = a * a * a * 0.40 * uP; vec3 c = uTeal;' : `
      float core = exp(-d * d * 60.0), star = exp(-abs(vU.y) * 90.0) * pow(max(0.0, 1.0 - abs(vU.x) * 2.0), 3.0) + 0.5 * exp(-abs(vU.x) * 120.0) * pow(max(0.0, 1.0 - abs(vU.y) * 2.6), 4.0);
      float o = clamp(core * 1.2 + a * a * a * 0.5 + star * 0.9, 0.0, 1.0) * uP; vec3 c = mix(uTeal, uPale, clamp(core * 1.6 + star, 0.0, 1.0)) * 1.4;`}
      if (o < 0.003) discard;
      gl_FragColor = vec4(c, o);
    }`);

  const palms = [0, 1].map((i) => {
    const g = new THREE.Group(), out = new THREE.Mesh(wide, jetOf(false)), hot = new THREE.Mesh(thin, jetOf(true)), flare = new THREE.Mesh(quad, flareOf(false)), veil = new THREE.Mesh(quad, flareOf(true));
    out.material.uniforms.uSeed.value = hot.material.uniforms.uSeed.value = i * 2.7;
    g.add(out, hot);
    group.add(g, flare, veil);
    [out, hot, flare, veil].forEach((o, n) => { o.frustumCulled = false; o.renderOrder = n < 2 ? 2 : n === 2 ? 3 : 10; });
    return { g, out, hot, flare, veil, next: 0 };
  });

  // The rings: each from one place, on along the way it was thrown, wider and fainter.
  const ringG = new THREE.PlaneGeometry(2, 2);
  const rings = Array.from({ length: low ? 8 : 14 }, () => {
    const m = new THREE.Mesh(ringG, lit({ uK: { value: 0 }, uA: { value: 0 } }, 'varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', /* glsl */ `
      uniform float uK, uA; uniform vec3 uTeal, uPale; varying vec2 vU;
      void main() {
        float d = length(vU), w = mix(0.09, 0.028, uK);
        float edge = exp(-pow((d - 0.86) / w, 2.0)), fill = smoothstep(0.1, 0.86, d) * step(d, 0.86) * 0.13;
        float o = (edge + fill) * uA * (1.0 - smoothstep(0.96, 1.0, d));
        if (o < 0.003) discard;
        gl_FragColor = vec4(mix(uTeal, uPale, edge * (1.0 - uK)) * 1.2, o);
      }`));
    m.visible = false;
    m.frustumCulled = false;
    m.renderOrder = 2;
    group.add(m);
    return { m, t: 1, T: 1, r0: 0, r1: 0, a: 0, far: 0, at: new THREE.Vector3(), dir: new THREE.Vector3() };
  });
  const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), mid = new THREE.Vector3(), way = new THREE.Vector3();
  function ring(at, dir, r0, r1, far, T, a) {
    const R = rings.reduce((x, y) => (y.t / y.T > x.t / x.T ? y : x));
    Object.assign(R, { t: 0, T, r0, r1, far, a });
    R.at.copy(at);
    R.dir.copy(dir);
    R.m.quaternion.setFromUnitVectors(Z, dir);
  }

  // hands: for each palm { at, dir (in the world), p: how hard it pushes, 0 to 1 }; H: how tall
  // the guide is there; load: how much it is stopping; lit: they light just now, that hard
  function step(dt, t, H, hands, load, lit) {
    time.value = t % 600;
    let live = false;
    const both = hands.length > 1 && hands[0].p > 0.05 && hands[1].p > 0.05;
    hands.forEach((h, i) => {
      const P = palms[i], on = h.p > 0.01;
      P.g.visible = P.flare.visible = P.veil.visible = on;
      if (!on) return;
      live = true;
      const flick = 1 + 0.10 * Math.sin(t * 71 + i * 2) * Math.sin(t * 43 + i), long = H * (0.22 + 1.25 * h.p * h.p) * flick;
      P.g.position.copy(h.at);
      P.g.quaternion.setFromUnitVectors(Y, h.dir);
      P.g.scale.set(H * (0.62 + 0.5 * h.p), long, H * (0.62 + 0.5 * h.p));
      P.out.material.uniforms.uP.value = Math.min(1, 0.35 + 0.8 * h.p) * flick;
      P.hot.material.uniforms.uP.value = Math.min(1, 0.45 + 0.7 * h.p) * flick;
      P.flare.position.copy(h.at).addScaledVector(h.dir, H * 0.012);
      P.flare.scale.setScalar(H * (0.24 + 0.52 * h.p) * flick);
      P.flare.material.uniforms.uP.value = Math.min(1, 0.4 + 0.7 * h.p);
      P.veil.position.copy(h.at).z += H * 0.10;
      P.veil.scale.setScalar(H * (0.30 + 0.62 * h.p));
      P.veil.material.uniforms.uP.value = 0.35 + 0.65 * h.p;
      if (lit > 0) ring(h.at, h.dir, H * 0.04, H * (0.18 + 0.20 * lit), H * 0.55, 0.34, 0.9);
      P.next -= dt;
      if (load > 0.12 && P.next <= 0) {
        P.next = low ? 0.13 : 0.085;
        ring(h.at, h.dir, H * 0.035, H * (0.07 + 0.09 * load), H * (0.5 + 0.5 * load), 0.30, 0.55 * load);
      }
    });
    if (lit > 0 && both) {
      // (the wide one: from between the hands, a little ahead of them)
      mid.addVectors(hands[0].at, hands[1].at).multiplyScalar(0.5);
      way.addVectors(hands[0].dir, hands[1].dir).normalize();
      mid.addScaledVector(way, H * 0.12);
      ring(mid, way, H * 0.10, H * (0.5 + 0.9 * lit), H * 0.7, 0.55, 0.30 + 0.45 * lit);
    }
    for (const R of rings) {
      R.m.visible = R.t < R.T;
      if (!R.m.visible) continue;
      live = true;
      R.t += dt;
      const k = Math.min(1, R.t / R.T), e = 1 - (1 - k) * (1 - k) * (1 - k);
      R.m.position.copy(R.at).addScaledVector(R.dir, R.far * e);
      R.m.scale.setScalar(R.r0 + (R.r1 - R.r0) * e);
      R.m.material.uniforms.uK.value = k;
      R.m.material.uniforms.uA.value = R.a * (1 - k) * (1 - k);
    }
    group.visible = live;
    return live;
  }
  return { group, step };
}
