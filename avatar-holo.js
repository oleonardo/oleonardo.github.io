/*
 * avatar-holo.js: him, of light. Two things the guide throws up into the air. Off its open
 * palm, with a pointer on the way in to who he is, his head (makeHolo): a fan of light out of the port in the hand, a ring of marks
 * where it is caught, and over it his head and shoulders, talking, in relief.
 *
 * The clip (assets/whoiam-face.mp4) is his own video, cut out of its room: he is at the left
 * of it, at the right how much of each place is him; his eyes are always in one place. Here
 * it is given a head's depth, so that it has sides as it sways, and nothing of it is changed.
 *
 * All of it stands in a frame of its own: one unit is the clip's side, the middle of its foot
 * the origin, x right, y up, z to us. (Where that is, when, and the hand: avatar-scene.js.)
 *
 * And out of its visor, that way in taken, his whole video (makeCinema, below).
 */
import * as THREE from 'three';

const NOISE = `
  float h1(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`;
const TEAL = 'vec3(0.39, 0.90, 0.82)';

export function makeHolo({ low = false } = {}) {
  const U = {
    uFace: { value: null }, uTime: { value: 0 }, uPx: { value: 1 }, // (uPx: how many pixels a unit is)
    uBeam: { value: 0 }, // the light out of the hand, 0..1
    uOn: { value: 0 }, // how much of him has been drawn, from the foot up
    uSlip: { value: 0 }, // the picture tearing sideways
    uA: { value: new THREE.Vector3(0, -0.4, 0) }, // the palm, in this frame
  };
  // (light laid over what is behind it: a = how much of that it hides)
  const lit = (o) => new THREE.ShaderMaterial(Object.assign({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, o));
  const group = new THREE.Group();
  const add = (o, order) => { o.renderOrder = order; o.frustumCulled = false; group.add(o); return o; };

  // ---------- him ----------
  const bust = new THREE.Group();
  bust.position.z = -0.12;
  group.add(bust);
  const N = low ? 40 : 72;
  const him = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, N, N).translate(0, 0.5, 0), lit({
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      float bump(vec2 p, vec2 c, vec2 r) { vec2 q = (p - c) / r; return exp(-dot(q, q)); }
      // a head's depth, by where his is in the clip: the skull, brow, nose, chin; and the chest under it
      float deep(vec2 p) {
        vec2 h = (p - vec2(0.5, 0.56)) / vec2(0.265, 0.42);
        return 0.30 * exp(-dot(h, h) * 0.85) + 0.050 * bump(p, vec2(0.507, 0.475), vec2(0.040, 0.075)) + 0.014 * bump(p, vec2(0.5, 0.65), vec2(0.13, 0.035))
          - 0.016 * (bump(p, vec2(0.394, 0.575), vec2(0.045, 0.035)) + bump(p, vec2(0.612, 0.575), vec2(0.045, 0.035))) + 0.022 * bump(p, vec2(0.5, 0.19), vec2(0.09, 0.06))
          + 0.12 * bump(p, vec2(0.5, -0.06), vec2(0.42, 0.18));
      }
      void main() {
        vUv = uv;
        float e = 0.012, d = deep(uv);
        vec3 n = normalize(vec3(-(deep(uv + vec2(e, 0.0)) - d) / e, -(deep(uv + vec2(0.0, e)) - d) / e, 1.0));
        vec4 at = modelViewMatrix * vec4(position.xy, d, 1.0);
        vN = normalize(normalMatrix * n);
        vV = normalize(-at.xyz);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform sampler2D uFace; uniform float uTime; uniform float uOn; uniform float uSlip; uniform float uPx;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;${NOISE}
      float inn(vec2 p) { vec2 k = smoothstep(vec2(0.0), vec2(0.015), p) * smoothstep(vec2(0.0), vec2(0.015), 1.0 - p); return k.x * k.y; }
      vec3 skin(vec2 p) { return texture2D(uFace, vec2(clamp(p.x, 0.003, 0.997) * 0.5, p.y)).rgb; }
      float part(vec2 p) { return texture2D(uFace, vec2(0.5 + clamp(p.x, 0.003, 0.997) * 0.5, p.y)).g * inn(p); }
      void main() {
        const vec3 teal = ${TEAL};
        vec2 p = vUv;
        // (it tears in slices, as it comes and goes, and once in a while)
        float cut = floor(p.y * 26.0), beat = floor(uTime * 20.0);
        p.x += (h1(vec3(cut, beat, 3.0)) - 0.5) * step(0.62, h1(vec3(cut, beat, 9.0))) * uSlip * 0.22;
        float is = part(p);
        // drawn from the foot up in small squares, a net of him first and then himself
        vec2 sq = floor(p * 44.0);
        float jag = (h1(vec3(sq, 5.0)) - 0.5) * 0.12, up = uOn * 1.42 - 0.10 - (p.y + jag);
        float done = smoothstep(0.0, 0.05, up - 0.12), net = smoothstep(0.0, 0.02, up) * (1.0 - done), bar = exp(-pow((up - 0.10) * 15.0, 2.0)) * step(0.01, uOn) * (1.0 - smoothstep(0.94, 1.0, uOn));
        // the foot of it comes apart into the light it stands on
        float low = p.y - 0.015 + 0.05 * (h1(vec3(sq, floor(uTime * 9.0))) - 0.5), foot = smoothstep(0.0, 0.13, low) * smoothstep(0.47, 0.30, abs(p.x - 0.5));
        vec2 sp = vec2(0.0022 + 0.02 * uSlip, 0.0);
        vec3 c = vec3(skin(p + sp).r, skin(p).g, skin(p - sp).b);
        float lum = dot(c, vec3(0.30, 0.59, 0.11));
        float face = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0), rim = pow(1.0 - face, 2.0);
        float o = 0.011, near = part(p + vec2(o, 0.0)) + part(p - vec2(o, 0.0)) + part(p + vec2(0.0, o)) + part(p - vec2(0.0, o));
        float edge = is * clamp(1.0 - near * 0.25, 0.0, 1.0);
        // his own colours, in the light he is made of
        vec3 col = mix(c * 1.22, teal * (lum * 1.25 + 0.09), 0.31) * (0.80 + 0.28 * face) + teal * (rim * 0.55 + edge * 1.5);
        // ruled across, as finely as the screen can show; a brighter line going up it
        float lines = 105.0, thin = 1.0 - smoothstep(0.30, 0.55, lines / uPx);
        col *= 1.0 - 0.26 * thin * (0.5 + 0.5 * sin((vUv.y * lines - uTime * 3.0) * 6.2832));
        float roll = exp(-pow((fract(uTime * 0.17) * 1.6 - 0.3 - vUv.y) * 11.0, 2.0));
        col *= (1.0 + 0.30 * roll) * (0.965 + 0.035 * sin(uTime * 41.0) * sin(uTime * 13.7));
        vec2 w = abs(fract(vUv * 26.0) - 0.5);
        float wire = smoothstep(0.42, 0.49, max(w.x, w.y));
        float a = is * foot;
        vec3 rgb = col * a * done + teal * (wire * net * 0.75 + bar * (0.55 + 0.6 * h1(vec3(sq, beat)))) * a;
        gl_FragColor = vec4(rgb, a * (done * 0.80 + net * 0.25));
      }`,
  }));
  him.renderOrder = 14;
  him.frustumCulled = false;
  bust.add(him);

  // ---------- the light it is thrown in ----------
  // out of the palm, a fan of it; it goes on up behind him, fainter
  add(new THREE.Mesh(new THREE.PlaneGeometry(2, 1, 10, 16).translate(0, 0.5, 0), lit({
    vertexShader: `
      uniform vec3 uA; uniform float uBeam; varying vec2 vP;
      void main() {
        vP = vec2(position.x, position.y);
        float v = position.y * mix(0.25, 1.0, uBeam);
        vec3 to = vec3(0.0, 0.52, -0.13), at = mix(uA, to, v);
        vec2 side = normalize(vec2(to.y - uA.y, uA.x - to.x));
        at.xy += mix(side, vec2(1.0, 0.0), smoothstep(0.2, 0.75, v)) * position.x * mix(0.028, 0.47, pow(v, 0.8));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uBeam; varying vec2 vP;${NOISE}
      float ray(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(vec3(i, 2.0, 7.0)), h1(vec3(i + 1.0, 2.0, 7.0)), f); }
      void main() {
        float u = vP.x, v = vP.y, soft = pow(1.0 - u * u, 1.6);
        float rays = 0.45 + 0.85 * pow(ray(u * 9.0 + uTime * 0.5) * ray(u * 15.0 - uTime * 0.8 + 40.0), 0.8);
        float far = exp(-v * 2.3) * smoothstep(1.0, 0.45, v);
        float ring = 0.35 * pow(0.5 + 0.5 * sin((v * 7.0 - uTime * 1.6) * 6.2832), 6.0) * (1.0 - v);
        float k = (rays * 0.95 + ring) * soft * far + 1.1 * exp(-v * 13.0) * soft;
        gl_FragColor = vec4(${TEAL} * k * uBeam * (0.94 + 0.06 * sin(uTime * 37.0)), 0.0);
      }`,
  })), 11);

  // the ring he stands in: marks round it, some of them running
  const ring = add(new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.24), lit({
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime; uniform float uBeam; uniform float uOn; varying vec2 vP;
      float band(float r, float at, float w) { float f = fwidth(r); return 1.0 - smoothstep(w, w + max(f * 1.4, 0.004), abs(r - at)); }
      void main() {
        float r = length(vP) / mix(0.45, 1.0, uBeam), a = atan(vP.y, vP.x) / 6.28318 + 0.5;
        float tick = step(0.55, fract(a * 72.0)), arc = step(0.18, fract(a * 3.0 + uTime * 0.05)), run = smoothstep(0.72, 1.0, fract(a * 2.0 - uTime * 0.22));
        float k = band(r, 0.46, 0.003) * arc + band(r, 0.50, 0.012) * tick * (0.35 + 0.9 * run) + band(r, 0.555, 0.002) * step(0.5, fract(a * 4.0 - uTime * 0.03)) * 0.8;
        k += 0.13 * smoothstep(0.50, 0.1, r);
        gl_FragColor = vec4(${TEAL} * k * uBeam, 0.0);
      }`,
  })), 12);
  ring.position.set(0, 0.01, -0.02);
  ring.rotation.x = -1.22;
  ring.scale.setScalar(0.66);

  // the dust that shows the light: up from the hand, and round him
  const M = low ? 46 : 110, seed = new Float32Array(M * 3);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  add(new THREE.Points(geo, lit({
    vertexShader: `
      uniform float uTime; uniform float uBeam; uniform float uPx; uniform vec3 uA; varying float vK;
      void main() {
        float t = fract(position.x + uTime * (0.10 + 0.13 * position.y)), a = position.z * 6.2832 + uTime * 0.6 + t * 2.0, wide = mix(0.02, 0.50, smoothstep(0.0, 0.5, t));
        vec3 at = mix(uA, vec3(0.0, 1.02, 0.0), t) + vec3(cos(a), 0.0, sin(a) * 0.6) * wide * (0.55 + 0.45 * position.y);
        vK = smoothstep(0.0, 0.1, t) * smoothstep(1.0, 0.55, t) * (0.4 + 0.6 * position.y) * uBeam * (0.6 + 0.4 * sin(uTime * 9.0 + position.z * 60.0));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
        gl_PointSize = max(1.5, uPx * (0.007 + 0.010 * position.z));
      }`,
    fragmentShader: `varying float vK; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(${TEAL} * vK * pow(max(0.0, 1.0 - r), 1.5) * 1.5, 0.0); }`,
  })), 15);

  group.visible = false;
  return { group, bust, U };
}

/*
 * His video, whole, thrown up into the air by the guide's visor: the room of it a sheet of
 * light, curved a little round us, and he in relief before it. The file
 * (assets/whoiam-holo.mp4) is the video itself in its upper two thirds, and under it how much
 * of each place is him.
 *   sheet  a frame of its own: one unit is the picture's width, its middle the origin
 *   beam   in the world: from the visor's four corners to the picture's
 *   lens   the material of the visor's glass while it throws it
 */
export function makeCinema({ low = false } = {}) {
  const four = () => [0, 1, 2, 3].map(() => new THREE.Vector3());
  const U = {
    uFace: { value: null }, uTime: { value: 0 }, uPx: { value: 1 },
    uOn: { value: 0 }, // how much of the picture is there
    uK: { value: 0 }, // the visor's light
    uSlip: { value: 0 }, uAt: { value: 0 }, // (uAt: how far the video is, 0..1)
    uVis: { value: four() }, uRect: { value: four() }, // from top left, clockwise
    uHalf: { value: new THREE.Vector2(1, 1) }, uMid: { value: 0 }, // the visor's glass, in the helmet
  };
  const lit = (o) => new THREE.ShaderMaterial(Object.assign({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, o));
  const mesh = (geo, mat, order) => Object.assign(new THREE.Mesh(geo, mat), { renderOrder: order, frustumCulled: false });
  const H = 9 / 16;
  const FILM = `
    uniform sampler2D uFace;
    vec3 film(vec2 p) { return texture2D(uFace, vec2(clamp(p.x, 0.002, 0.998), 0.3355 + 0.6625 * clamp(p.y, 0.0, 1.0))).rgb; }
    float part(vec2 p) { return texture2D(uFace, vec2(clamp(p.x, 0.002, 0.998), 0.3315 * clamp(p.y, 0.005, 1.0))).g; }
    float far(vec2 p) { return length((p - vec2(0.503, 0.64)) * vec2(1.0, 0.64)) / 0.66; }`; // (from the middle of his face: 1 at the far corners)
  const sheet = new THREE.Group();
  const grid = (z) => new THREE.PlaneGeometry(1, H, low ? 48 : 96, low ? 28 : 54).translate(0, 0, z);

  // ---------- the room ----------
  sheet.add(mesh(grid(-0.050), lit({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; vec3 p = position; p.z += 0.34 * p.x * p.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: `
      uniform float uTime; uniform float uOn; uniform float uSlip; uniform float uPx; uniform float uAt; varying vec2 vUv;${NOISE}${FILM}
      float line(float d, float w) { float f = fwidth(d); return 1.0 - smoothstep(w, w + max(1.3 * f, 0.0006), abs(d)); }
      void main() {
        const vec3 teal = ${TEAL};
        vec2 p = vUv, q = p - 0.5, sq = floor(p * vec2(80.0, 45.0));
        float beat = floor(uTime * 20.0), cut = floor(p.y * 22.0);
        p.x += (h1(vec3(cut, beat, 3.0)) - 0.5) * step(0.62, h1(vec3(cut, beat, 9.0))) * uSlip * 0.10;
        // out from his face, in small squares, he a little ahead of the room; and in squares it ends, all round
        float jag = h1(vec3(sq, 5.0)) - 0.5, away = far(p), up = uOn * 1.55 - 0.26 - (away + 0.20 * jag);
        float done = smoothstep(0.0, 0.10, up - 0.10), net = smoothstep(0.0, 0.03, up) * (1.0 - done), bar = exp(-pow((up - 0.08) * 9.0, 2.0)) * step(0.01, uOn) * (1.0 - smoothstep(0.92, 1.0, uOn));
        float rim = min(min(p.x, 1.0 - p.x), min(p.y, 1.0 - p.y) * ${H.toFixed(4)}), live = h1(vec3(sq, floor(uTime * 5.0)));
        float hold = smoothstep(0.012, 0.075, rim + 0.045 * jag + 0.012 * (live - 0.5));
        float him = part(p);
        vec2 sp = vec2(0.0016 + 0.012 * uSlip, 0.0);
        vec3 c = vec3(film(p + sp).r, film(p).g, film(p - sp).b);
        float lum = dot(c, vec3(0.30, 0.59, 0.11));
        vec3 col = mix(c, teal * (lum * 1.05 + 0.02), 0.62) * 0.66;
        float lines = 190.0, thin = 1.0 - smoothstep(0.30, 0.55, lines / (uPx * ${H.toFixed(4)}));
        col *= 1.0 - 0.34 * thin * (0.5 + 0.5 * sin((vUv.y * lines - uTime * 3.0) * 6.2832));
        float roll = exp(-pow((fract(uTime * 0.13) * 1.6 - 0.3 - vUv.y) * 8.0, 2.0));
        col *= (1.0 + 0.40 * roll) * (0.97 + 0.03 * sin(uTime * 41.0) * sin(uTime * 13.7));
        vec2 w = abs(fract(vUv * vec2(40.0, 22.5)) - 0.5);
        float wire = smoothstep(0.43, 0.49, max(w.x, w.y)), a = done * hold * (1.0 - 0.80 * smoothstep(0.45, 0.95, him) * smoothstep(0.0, 0.1, uOn * 1.55 - 0.14 - away));
        vec3 rgb = col * a + teal * (wire * net * 0.32 + bar * wire * 0.5 + bar * 0.16) * hold;
        // its marks: the corners, and along the foot how far it is
        vec2 k = vec2(abs(q.x), abs(q.y) * ${H.toFixed(4)}), e = vec2(0.488, ${(0.488 * H).toFixed(4)});
        float mark = max(line(k.x - e.x, 0.0010) * step(e.y - 0.042, k.y) * step(k.y, e.y), line(k.y - e.y, 0.0010) * step(e.x - 0.042, k.x) * step(k.x, e.x));
        float foot = line((vUv.y - 0.030) * ${H.toFixed(4)}, 0.0008) * step(0.10, vUv.x) * step(vUv.x, 0.90), run = step((vUv.x - 0.10) / 0.80, uAt);
        rgb += teal * (mark * 0.95 + foot * mix(0.16, 0.95, run)) * smoothstep(0.75, 1.0, uOn);
        gl_FragColor = vec4(rgb, a * 0.62);
      }`,
  }), 11));

  // ---------- him ----------
  sheet.add(mesh(grid(0.012), lit({
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      float bump(vec2 p, vec2 c, vec2 r) { vec2 q = (p - c) / r; return exp(-dot(q, q)); }
      float deep(vec2 p) { return 0.095 * bump(p, vec2(0.503, 0.665), vec2(0.105, 0.30)) + 0.016 * bump(p, vec2(0.505, 0.62), vec2(0.018, 0.06)) + 0.055 * bump(p, vec2(0.5, 0.0), vec2(0.26, 0.34)); }
      void main() {
        vUv = uv;
        float e = 0.005, d = deep(uv);
        vec3 n = normalize(vec3(-(deep(uv + vec2(e, 0.0)) - d) / e, -(deep(uv + vec2(0.0, e * 1.78)) - d) / e, 1.0));
        vec4 at = modelViewMatrix * vec4(position.xy, position.z + d, 1.0);
        vN = normalize(normalMatrix * n);
        vV = normalize(-at.xyz);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uOn; uniform float uSlip; uniform float uPx; varying vec2 vUv; varying vec3 vN; varying vec3 vV;${NOISE}${FILM}
      void main() {
        const vec3 teal = ${TEAL};
        vec2 p = vUv, sq = floor(p * vec2(107.0, 60.0));
        float cut = floor(p.y * 26.0), beat = floor(uTime * 20.0);
        p.x += (h1(vec3(cut, beat, 3.0)) - 0.5) * step(0.62, h1(vec3(cut, beat, 9.0))) * uSlip * 0.08;
        float is = part(p), jag = (h1(vec3(sq, 5.0)) - 0.5) * 0.10, up = uOn * 1.55 - 0.06 - (far(p) + jag);
        float done = smoothstep(0.0, 0.05, up - 0.08), net = smoothstep(0.0, 0.02, up) * (1.0 - done), bar = exp(-pow((up - 0.07) * 17.0, 2.0)) * step(0.01, uOn) * (1.0 - smoothstep(0.94, 1.0, uOn));
        float foot = smoothstep(0.0, 0.12, p.y - 0.02 + 0.07 * (h1(vec3(sq, floor(uTime * 9.0))) - 0.5));
        vec2 sp = vec2(0.0009 + 0.010 * uSlip, 0.0);
        vec3 c = vec3(film(p + sp).r, film(p).g, film(p - sp).b);
        float lum = dot(c, vec3(0.30, 0.59, 0.11)), face = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0), rim = pow(1.0 - face, 2.0);
        vec2 o = vec2(0.0045, 0.008);
        float near = part(p + vec2(o.x, 0.0)) + part(p - vec2(o.x, 0.0)) + part(p + vec2(0.0, o.y)) + part(p - vec2(0.0, o.y));
        float edge = is * clamp(1.0 - near * 0.25, 0.0, 1.0);
        vec3 col = mix(c * 1.18, teal * (lum * 1.25 + 0.07), 0.25) * (0.82 + 0.24 * face) + teal * (rim * 0.40 + edge * 1.6);
        float lines = 190.0, thin = 1.0 - smoothstep(0.30, 0.55, lines / (uPx * ${H.toFixed(4)}));
        col *= 1.0 - 0.20 * thin * (0.5 + 0.5 * sin((vUv.y * lines - uTime * 3.0) * 6.2832));
        float roll = exp(-pow((fract(uTime * 0.13) * 1.6 - 0.3 - vUv.y) * 8.0, 2.0));
        col *= (1.0 + 0.22 * roll) * (0.975 + 0.025 * sin(uTime * 41.0) * sin(uTime * 13.7));
        vec2 w = abs(fract(vUv * vec2(64.0, 36.0)) - 0.5);
        float wire = smoothstep(0.42, 0.49, max(w.x, w.y)), a = is * foot;
        gl_FragColor = vec4(col * a * done + teal * (wire * net * 0.75 + bar * (0.5 + 0.6 * h1(vec3(sq, beat)))) * a, a * (done * 0.90 + net * 0.25));
      }`,
  }), 14));

  // ---------- the light, from the visor to the picture ----------
  const beam = new THREE.Group();
  const CORNER = `
    uniform vec3 uVis[4]; uniform vec3 uRect[4];
    vec3 along(vec3 a[4], float u) { int i = int(floor(u)); return mix(a[i % 4], a[(i + 1) % 4], fract(u)); }`;
  const N = 24, pts = [], idx = [];
  for (let j = 0; j <= 10; j++) for (let i = 0; i <= N * 4; i++) pts.push((i / N) % 4, j / 10, i / N);
  for (let j = 0; j < 10; j++) for (let i = 0; i < N * 4; i++) { const a = j * (N * 4 + 1) + i, b = a + N * 4 + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const cone = new THREE.BufferGeometry();
  cone.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); // (round the edge 0..4, along, round without the last being the first)
  cone.setIndex(idx);
  beam.add(mesh(cone, lit({
    vertexShader: `${CORNER} varying vec2 vP; varying vec2 vEnd;
      void main() {
        vP = position.zy;
        int i = int(floor(position.x));
        vec2 c[4] = vec2[4](vec2(0.03, 0.97), vec2(0.97, 0.97), vec2(0.97, 0.03), vec2(0.03, 0.03));
        vEnd = mix(c[i % 4], c[(i + 1) % 4], fract(position.x));
        gl_Position = projectionMatrix * viewMatrix * vec4(mix(along(uVis, position.x), along(uRect, position.x), position.y), 1.0);
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uK; uniform float uOn; varying vec2 vP; varying vec2 vEnd;${NOISE}${FILM}
      float ray(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(vec3(mod(i, 97.0), 2.0, 7.0)), h1(vec3(mod(i + 1.0, 97.0), 2.0, 7.0)), f); }
      void main() {
        float v = vP.y, u = vP.x, reach = smoothstep(0.0, 0.12, uK * 1.15 - v);
        float rays = pow(ray(u * 11.0 + uTime * 0.7) * ray(u * 23.0 - uTime * 1.1 + 30.0), 0.9), c = abs(fract(u + 0.5) - 0.5);
        // (its colour is what it carries: the picture's own, where it lands)
        vec3 tint = mix(${TEAL}, film(vEnd) * 1.6 + 0.10, 0.45 * uOn);
        float k = (0.055 + 0.34 * rays) * mix(1.0, 0.16, pow(v, 0.55)) + 0.16 * exp(-c * 60.0) * mix(1.0, 0.45, v);
        k *= smoothstep(1.0, 0.93, v) * reach * (0.93 + 0.07 * sin(uTime * 37.0));
        gl_FragColor = vec4(tint * k * uK, 0.0);
      }`,
  }), 9));
  const M = low ? 60 : 150, seed = new Float32Array(M * 3);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const dust = new THREE.BufferGeometry();
  dust.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  beam.add(Object.assign(new THREE.Points(dust, lit({
    vertexShader: `${CORNER} uniform float uTime; uniform float uK; uniform float uPx; varying float vK;
      void main() {
        float t = fract(position.z + uTime * (0.05 + 0.08 * position.x));
        vec2 q = vec2(position.x, fract(position.y * 7.31));
        vec3 a = mix(mix(uVis[0], uVis[1], q.x), mix(uVis[3], uVis[2], q.x), q.y), b = mix(mix(uRect[0], uRect[1], q.x), mix(uRect[3], uRect[2], q.x), q.y);
        vK = smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.75, t) * uK * (0.35 + 0.65 * sin(uTime * 3.0 + position.x * 50.0) * sin(uTime * 3.0 + position.x * 50.0));
        gl_Position = projectionMatrix * viewMatrix * vec4(mix(a, b, t), 1.0);
        gl_PointSize = max(1.5, uPx * (0.0022 + 0.0040 * position.y));
      }`,
    fragmentShader: `varying float vK; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(${TEAL} * vK * pow(max(0.0, 1.0 - r), 1.5) * 1.3, 0.0); }`,
  })), { renderOrder: 10, frustumCulled: false }));
  // (the flare where it leaves the glass, across it)
  const flare = mesh(new THREE.PlaneGeometry(2, 2), lit({
    depthTest: false,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime; uniform float uK; varying vec2 vP;
      void main() {
        float r = length(vP), wide = exp(-abs(vP.y) * 34.0) * pow(max(0.0, 1.0 - abs(vP.x)), 2.4);
        float k = 0.34 * pow(max(0.0, 1.0 - r), 3.0) + 0.75 * wide;
        gl_FragColor = vec4(mix(${TEAL}, vec3(0.95, 1.0, 1.0), wide * 0.6) * k * uK * (0.94 + 0.06 * sin(uTime * 37.0)), 0.0);
      }`,
  }), 15);
  beam.add(flare);

  // ---------- the visor, throwing it ----------
  // a round lens lit from behind, its rings turning, in a field ruled by what goes through it
  const lens = lit({
    vertexShader: 'uniform vec2 uHalf; uniform float uMid; varying vec2 vP; void main() { vP = vec2(position.x, position.y - uMid) / uHalf; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime; uniform float uK; uniform float uOn; uniform vec2 uHalf; varying vec2 vP;${NOISE}${FILM}
      float band(float r, float at, float w) { return 1.0 - smoothstep(w, w + max(1.4 * fwidth(r), 0.01), abs(r - at)); }
      void main() {
        const vec3 teal = ${TEAL};
        vec2 q = vec2(vP.x * uHalf.x / uHalf.y, vP.y);
        float r = length(q), a = atan(q.y, q.x) / 6.28318 + 0.5, open = smoothstep(0.0, 1.0, uK);
        vec3 seen = film(floor((vP * 0.5 + 0.5) * vec2(26.0, 12.0)) / vec2(26.0, 12.0));
        float sweep = 0.5 + 0.5 * sin(vP.y * 60.0 - uTime * 9.0);
        vec3 c = mix(teal * 0.34, seen * 0.85 + teal * 0.10, 0.6 * uOn) * (0.72 + 0.28 * sweep) * smoothstep(1.02, 0.7, max(abs(vP.x), abs(vP.y)));
        float core = exp(-r * r * 7.0), rings = band(r, 0.52, 0.018) + band(r, 0.68, 0.030) * step(0.45, fract(a * 30.0 + uTime * 0.25)) * 0.8 + band(r, 0.84, 0.010) * step(0.3, fract(a * 3.0 - uTime * 0.18)) * 0.8;
        c += mix(teal, vec3(1.0), smoothstep(0.35, 1.0, core)) * core * 1.5 + teal * rings * 0.85;
        // (it comes on from its middle line, the way an eye opens)
        float slit = smoothstep(0.0, 0.10, open * 1.1 - abs(vP.y));
        gl_FragColor = vec4(c * slit * smoothstep(0.0, 0.15, uK), 0.35 * slit * open);
      }`,
  });
  sheet.visible = beam.visible = false;
  return { sheet, beam, flare, lens, U, H };
}
