/**
 * Leonardo de Oliveira · Abissal
 * avatar-scene.js: the guide. A small 3D character that lives in the particle sea,
 * follows the visitor with its eyes, reacts to scroll and clicks, and moves between
 * the sections in plain sight on the engines in its boots: it flies in and lands at the hero on
 * them, then flies from section to section and sets down on its feet. Through the
 * timeline every card is a time tunnel: it flies in at one end, behind the card, and
 * out of the portal at the other.
 *
 * Proof of concept: the model is a CC0 placeholder (RobotExpressive by Tomás Laulhé)
 * that will be swapped for Léo's own avatar. Everything that depends on the model
 * lives in MODEL and CLIPS below.
 *
 * Started by avatar.js as soon as the page is parsed: it is always on the page.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeHolo, makeCinema } from './avatar-holo.js';
import { makeRepulse } from './avatar-repulse.js';
import { makeEvolution } from './avatar-evo.js';
import { makeBoots } from './avatar-boots.js';
import { makeNova } from './avatar-nova.js';
import { makePulse } from './avatar-pulse.js';
import { makeHit, makeSwirl } from './avatar-hit.js';
import { makeGain, WHEN, PLACES } from './avatar-gain.js';

const MODEL = {
  url: 'assets/avatar/placeholder-robot.glb',
  // Two faces that meet at less than this (rad) are one curved surface, shaded smooth;
  // sharper than that is an edge of the armor, and stays one.
  crease: 0.9,
  // The suit's build, in body heights (see "The armor"). A chibi: half of it is helmet,
  // an egg taller than it is wide, its chin down on the chest; under that a small slim
  // body, a chest that narrows to the waist, thin arms that end in heavy gauntlets,
  // legs that end in boots (the lower leg is the boot: no foot on the end of it).
  //   head   the helmet: how wide and how deep it is, and how high off the ground its
  //          chin is (its crown is the old head's)
  //   body   how wide and how deep the body is (slimmer than the model's torso), and
  //          how much of that torso's height it keeps, from the hips up (it ends at a
  //          collar, a neck's length under the helmet: the helmet does not sit down
  //          over it); chest: how far its front stands out past that depth
  //   core   the core in the chest: how high up the body, and its radius in the body's width
  //   thigh  the thigh under its plates, at the knee and at the hip
  //   boot   the boot's radius at the knee, down the shin, and at the bell of its foot
  //   arm    the upper arm's sleeve; fore: the forearm under its plates, at the elbow
  //          and at the wrist; pad: a pauldron's reach
  //   reach  the model's forearms are as long as its legs: the suit's are this much of
  //          them; hand: and its hands, which shrink with them, this much bigger again
  suit: { head: { w: 0.46, d: 0.47, chin: 0.548 }, body: [0.22, 0.2, 0.78], chest: 0.06, core: [0.71, 0.15], thigh: [0.04, 0.046], boot: [0.047, 0.056, 0.08], arm: 0.037, fore: [0.031, 0.049], pad: 0.068, reach: 0.6, hand: 1.62 },
  // Abissal palette: trench-blue shell, steel-blue joints, softly glowing teal eyes.
  palette: {
    // (what is left of the model's own shell, its hands, and what was built to match it,
    // the plate on its back, the sockets of its cores: the suit's metals, see below)
    Main: { color: 0x0e6f80, metal: 0.92, rough: 0.3, rim: 0.2 },
    Grey: { color: 0x8296ab, metal: 0.95, rough: 0.32, rim: 0.15 },
    Black: { color: 0x050810, emissive: 0x63e6d2, glow: 0.6 },
    Jet: { color: 0x0a0f18, emissive: 0xffb35c, glow: 0 }, // the hot metal in its boots' engines (glow set by the thrust)
    Pad: { color: 0x0a0f18, metal: 0.15, rough: 0.75 }, // the headphones' cushions
    Beat: { color: 0x050810, emissive: 0x63e6d2, glow: 0 }, // the ring on each cup (glow set by the music)
    // The suit (see "The armor"): painted metal under a clear coat. Its shell is the
    // site's teal, deep; its faceplate and trim the site's amber, as a pale gold.
    // (rim: how much of the body's teal edge-glow a look takes: metal shows its own light)
    // (wear: the bare metal its edges show where the paint has gone, and how much of it)
    // (neu: how much of the light it is given by the storm runs along its edges, or in it: see
    // avatar-evo.js)
    Suit: { color: 0x0e7486, metal: 0.92, rough: 0.3, rim: 0.16, wear: [0xc4d6e2, 0.62], neu: 0.7 },
    Gold: { color: 0xdca75a, metal: 0.97, rough: 0.24, rim: 0.08, wear: [0xffe9c2, 0.5], neu: 0.35 },
    Steel: { color: 0x8296ab, metal: 0.95, rough: 0.32, rim: 0.12, wear: [0xdfe8f0, 0.4], neu: 0.4 }, // soles
    Under: { color: 0x070b12, metal: 0.1, rough: 0.78, rim: 0, env: 0.35, neu: 2 }, // the under-suit: the dark between the plates, the joints
    Eye: { color: 0x050810, emissive: 0x63e6d2, glow: 1.15 }, // the eyes in it (brightness set by the face)
    Case: { color: 0xd6dde2, metal: 0.25, rough: 0.34, rim: 0.10 }, // (what it finds comes in: the ship's white shell, and its lamps: avatar-gain.js)
    Lamp: { color: 0x120a04, emissive: 0xffab4a, glow: 1.6, rim: 0 },
    Line: { color: 0x050810, emissive: 0x63e6d2, glow: 1.5, rim: 0 }, // the hairlines of light let into it: ankles, cuffs, temples
  },
  // Headphones: a cup on each side of the helmet, cut to it and built of the suit's own
  // plates (see the helmet's cup). Measured in the head's own box so another head needs
  // no new numbers: up in heights from its underside; sizes in half-widths.
  phones: {
    ear: 0.46, // the cups' height: where the head is widest (a band would follow the head's outline up from there, and over)
    cup: [0.3, 0.33, 2.6], // a cup's outline: half of it fore and aft, half its height, and how square its corners are (2: an oval)
    pad: [1.1, 0.07], // its cushion: so much wider than the cup, and so thick, off the helmet
    shell: 0.11, // the cup's shell, on that: its thickness (slim: the right arm swings close by in Wave and Dance)
    ring: [0.5, 0.68], // the glowing ring on its outer face: from so far out of the cup's outline to so far
    hub: 0.38, // the boss in the middle of the ring: so far out of the outline
    seat: 1.24, // the temple's plate a cup sits on, there on the helmet with them or without: a cup's own outline, so much wider
    band: null, // no band over the head: a cup on each side of it, and that is all (a band: [its radius, how much wider than thick it is], e.g. [0.053, 2.2])
    // where they take shape and where they come apart: at the sides of the head, each
    // cup level with its own place and a little way out from it (open: so much wider
    // than the head), to close in on to it; lift: and so far above it (in heights), none
    hover: { lift: 0, open: 1.24 },
    motes: 320, // the particles they are made of, coming and going
  },
  headBone: 'Head',
  neckBone: 'Neck',
  face: { mesh: 'Head', surprised: 'Surprised', sad: 'Sad' },
  // Arm chains (upper arm, forearm, hand) used to hold the contact card
  arms: [['UpperArm.L', 'LowerArm.L', 'Palm2.L'], ['UpperArm.R', 'LowerArm.R', 'Palm2.R']],
  // Meshes of the left arm: while holding the card, that hand reaches behind it
  behindCard: ['Hand.L', 'Arm.L'],
  // Meshes of the right arm: sat on an open case, that arm goes down behind the X
  behindX: ['Hand.R', 'Arm.R'],
  // ...and only its fingers come over the X's rim: each from the wrist out (the bone to
  // its knuckle, then the finger's two)
  grip: [['Palm1.R', 'Index.R', 'Index2.R'], ['Palm2.R', 'Middle1.R', 'Middle2.R'], ['Palm3.R', 'Ring1.R', 'Ring2.R']],
  // The palms, where the port it fires from opens: for each hand, its wrist bone and
  // the middle finger's two (the palm lies along the first, and faces the way the finger curls)
  palms: [['Palm2.L', 'Middle1.L', 'Middle2.L'], ['Palm2.R', 'Middle1.R', 'Middle2.R']],
  // ...and the hand opened flat round it: for each hand (by its wrist bone), its fingers,
  // each from the wrist out (the bone to its knuckle, then the finger's two), and its
  // thumb's two
  hands: [
    { wrist: 'Palm2.L', fingers: [['Palm1.L', 'Index.L', 'Index2.L'], ['Palm2.L', 'Middle1.L', 'Middle2.L'], ['Palm3.L', 'Ring1.L', 'Ring2.L']], thumb: ['Thumb.L', 'Thumb2.L'] },
    { wrist: 'Palm2.R', fingers: [['Palm1.R', 'Index.R', 'Index2.R'], ['Palm2.R', 'Middle1.R', 'Middle2.R'], ['Palm3.R', 'Ring1.R', 'Ring2.R']], thumb: ['Thumb.R', 'Thumb2.R'] },
  ],
};

const CLIPS = {
  idle: 'Idle',
  run: 'Running',
  wave: 'Wave',
  yes: 'Yes',
  no: 'No',
  thumbs: 'ThumbsUp',
  jump: 'Jump',
  dance: 'Dance',
};

// What the guide does in each section of the page. (hover: at rest there it hovers on
// its jets, out in space, this high over its spot in body heights: see stepHover)
const SECTIONS = {
  inicio: { base: 'idle', greet: 'wave', float: false, hover: 0.08 }, // (it lands on the hero's floor, then the jets lift it just off it)
  historia: { base: 'idle', greet: 'yes', float: true, hover: 0 }, // (by each of its stations, on its jets; where there is no such space it flies through the cards)
  projetos: { base: 'idle', greet: null, float: true, hover: 0 }, // (flying from world to world: see stepPilot)
  'ai-governada': { base: 'idle', greet: 'wave', float: true, hover: 0 }, // (in orbit: see orbitSpot)
  contato: { base: 'idle', greet: 'wave', float: true, hover: 0 }, // (holding the contact card, on its jets)
};

const TEAL = new THREE.Color(0x63e6d2);
const AMBER = new THREE.Color(0xffb35c);

const N_TRANSIT = 720;
const N_POOL = 260; // mist pool: click puffs, wake trail, evaporation
const N_MOTE = 36;
const N_ALL = N_TRANSIT + N_POOL + N_MOTE;

const N_OCC = 13; // the balls its shade is worked out from
const CAM_Z = 20;
const RIM_STRENGTH = '0.5'; // teal fresnel rim (GLSL literal)
const FOV = 30;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const clamp01 = (v) => clamp(v, 0, 1);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (x) => x * x * (3 - 2 * x);
const TAU = Math.PI * 2;
const wrapPi = (a) => a - TAU * Math.round(a / TAU);
const damp = (k, dt) => 1 - Math.exp(-k * dt);

export async function start({ reduced = false } = {}) {
  const doc = document.documentElement;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const mqDock = matchMedia('(max-width: 1024px)');

  // ---------------------------------------------------------------------------
  // DOM: one transparent canvas (never takes clicks) + one button over the body
  // ---------------------------------------------------------------------------
  const canvas = document.createElement('canvas');
  canvas.className = 'avatar-stage';
  canvas.setAttribute('aria-hidden', 'true');
  const hit = document.createElement('button');
  hit.type = 'button';
  hit.className = 'avatar-hit';
  hit.setAttribute('aria-label', 'Interagir com o guia do site');
  document.body.append(canvas, hit);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true, // (its plates are all fine edges: without it they crawl, on any screen)
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: true,
    });
  } catch (err) {
    canvas.remove();
    hit.remove();
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Drawn at the screen's own sharpness for as long as the machine keeps up: a run of
  // slow frames and it goes down a step, for good (see frame).
  const quality = { dpr: (navigator.deviceMemory || 8) > 4 ? 2 : 1.5, slow: 0, n: 0, ease: 0, cast: 0 };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 60);
  camera.position.set(0, 0, CAM_Z);

  // Space light: a dim blue fill, a pale key from over the reader's shoulder, which
  // throws the suit's own shadows on it (the helmet's on the chest, an arm's on the
  // side), and a strong teal rim from behind.
  scene.add(new THREE.HemisphereLight(0x2d8da4, 0x050810, 0.9));
  const key = new THREE.DirectionalLight(0xe6eef8, 2.6);
  const KEY = new THREE.Vector3(3.4, 5.6, 7.2).normalize();
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  scene.add(key, key.target);
  const rimLight = new THREE.DirectionalLight(0x63e6d2, 3.4);
  rimLight.position.set(-4, 3, -6);
  scene.add(rimLight);

  // What its armor reflects: there is nothing round it to mirror, so two places are
  // made, as a photographer would light them, each a sky drawn round the origin and
  // filtered once into an environment for every metal in the scene.
  //   deep   the dark with the site's own lights hung in it: a broad pale window above
  //          and in front, tall strips to run down the metal, teal behind, an amber glow
  //          low at one side, a blue lift from under
  //   orbit  over the planet: the dark below, the line of its horizon alight, the
  //          sun coming up on it behind and to the right, and the same window in front
  const envs = {};
  {
    const pm = new THREE.PMREMGenerator(renderer);
    const sky = (body) => {
      const room = new THREE.Scene();
      const m = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `
          varying vec3 vDir;
          // a light with soft edges, square to where it hangs: half its width and height, and how soft
          float lamp(vec3 d, vec3 at, vec2 half_, float soft) {
            vec3 c = normalize(at);
            float z = dot(d, c);
            if (z <= 0.0) return 0.0;
            vec3 u = normalize(cross(vec3(0.0, 1.0, 0.0), c));
            vec2 q = abs(vec2(dot(d, u), dot(d, cross(c, u))) / z);
            vec2 k = 1.0 - smoothstep(half_ - soft, half_ + soft, q);
            return k.x * k.y;
          }
          void main() {
            vec3 d = normalize(vDir);
            vec3 c = vec3(0.0);
            ${body}
            gl_FragColor = vec4(c, 1.0);
          }`,
      });
      const ball = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 32), m);
      room.add(ball);
      const t = pm.fromScene(room, 0.012).texture;
      ball.geometry.dispose();
      m.dispose();
      return t;
    };
    // (the window: brighter at its top, as a big soft box is)
    const WINDOW = `
            float w1 = lamp(d, vec3(0.42, 1.0, 0.85), vec2(0.62, 0.34), 0.10);
            c += vec3(0.80, 0.88, 0.97) * w1 * (1.7 + 1.5 * d.y);`;
    envs.deep = sky(`
            c += mix(vec3(0.012, 0.030, 0.050), vec3(0.020, 0.036, 0.060), d.y * 0.5 + 0.5);
            ${WINDOW}
            c += vec3(1.0) * lamp(d, vec3(-0.92, 0.32, 0.74), vec2(0.10, 0.95), 0.07) * 2.7;
            c += vec3(0.92, 0.96, 1.0) * lamp(d, vec3(1.0, 0.18, 0.62), vec2(0.07, 0.8), 0.06) * 2.0;
            c += vec3(0.125, 0.79, 0.65) * lamp(d, vec3(-1.0, 0.2, -0.55), vec2(0.42, 0.95), 0.25) * 3.0;
            c += vec3(0.02, 0.27, 0.37) * lamp(d, vec3(0.05, -1.0, 0.18), vec2(1.3, 0.5), 0.4) * 1.5;
            c += vec3(1.0, 0.45, 0.11) * lamp(d, vec3(1.0, -0.42, 0.40), vec2(0.30, 0.20), 0.16) * 1.5;`);
    envs.orbit = sky(`
            vec2 az = normalize(d.xz + vec2(1e-5));
            float sun = max(0.0, dot(az, normalize(vec2(0.86, -0.5))));
            float e = d.y + 0.17;                       // height over the horizon
            float lit = 0.16 + 0.84 * pow(sun, 2.2);
            c += vec3(0.010, 0.018, 0.034);
            c += vec3(1.0, 0.46, 0.15) * lit * exp(-max(e, 0.0) * 11.0) * step(0.0, e) * 1.5;  // the air, burning
            c += vec3(1.0, 0.64, 0.30) * lit * exp(-pow(e * 46.0, 2.0)) * 3.4;                 // the line of it
            c += vec3(0.35, 0.16, 0.07) * lit * exp(min(e, 0.0) * 5.0) * step(e, 0.0) * 0.6;   // on the clouds under it
            c += vec3(1.0, 0.68, 0.34) * smoothstep(0.985, 0.996, dot(d, normalize(vec3(0.86, -0.13, -0.5)))) * 9.0;
            ${WINDOW}
            c += vec3(0.92, 0.97, 1.0) * lamp(d, vec3(-0.92, 0.32, 0.74), vec2(0.07, 0.9), 0.06) * 2.0;
            c += vec3(1.0, 0.74, 0.46) * lamp(d, vec3(1.0, 0.16, 0.24), vec2(0.06, 0.7), 0.06) * 1.5;
            c += vec3(0.125, 0.79, 0.65) * lamp(d, vec3(-1.0, 0.1, -0.4), vec2(0.4, 0.8), 0.25) * 2.0;`);
    pm.dispose();
    scene.environment = envs.deep;
  }
  // Out of one place and into the other: the one runs over into the other in its mirrors, and
  // they never go dark. (Both are filtered into pictures laid out alike: what is between the
  // two is drawn from them, as long as it lasts.)
  //   k  how far over: 0 the deep, 1 the orbit
  const sky = { k: 0, to: null, quad: null };
  function mixSky(k) {
    if (!sky.to) {
      const A = envs.deep, t = new THREE.WebGLRenderTarget(A.image.width, A.image.height, { type: A.type, format: A.format, colorSpace: A.colorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false });
      t.texture.mapping = A.mapping;
      const m = new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false, uniforms: { uA: { value: envs.deep }, uB: { value: envs.orbit }, uK: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D uA, uB; uniform float uK; varying vec2 vUv; void main() { gl_FragColor = mix(texture2D(uA, vUv), texture2D(uB, vUv), uK); }',
      });
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
      q.frustumCulled = false;
      sky.quad = { m, scene: new THREE.Scene().add(q), cam: new THREE.Camera() };
      sky.to = t;
    }
    sky.quad.m.uniforms.uK.value = k;
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(sky.to);
    renderer.render(sky.quad.scene, sky.quad.cam);
    renderer.setRenderTarget(was);
    return sky.to.texture;
  }
  function stepSky(dt) {
    const want = (section === 'ai-governada' && !(jr.on && warpS.q >= 0 && warpS.q < 0.56)) || pilot.lit > 0.5 ? envs.orbit : envs.deep; // (out there, the sunrise is what the armour mirrors)
    const to = want === envs.orbit ? 1 : 0;
    if (sky.k === to) { scene.environment = want; return; }
    sky.k = reduced ? to : to ? Math.min(1, sky.k + dt * 1.7) : Math.max(0, sky.k - dt * 1.7);
    scene.environment = sky.k === to ? want : mixSky(smooth(sky.k));
  }

  // ---------------------------------------------------------------------------
  // Model
  // ---------------------------------------------------------------------------
  const gltf = await new GLTFLoader().loadAsync(MODEL.url);
  const model = gltf.scene;
  const root = new THREE.Group(); // feet at the origin, scaled to pixels
  const pivot = new THREE.Group(); // float, lean and turn
  const tilt = new THREE.Group(); // flying level: pitched about the middle of the body, in its own frame
  tilt.add(model);
  pivot.add(tilt);
  root.add(pivot);
  scene.add(root);

  // Amber lantern at the guide's feet: the human light in the sea of agents.
  const lantern = new THREE.PointLight(0xffb35c, 0, 0, 1.4);
  root.add(lantern);

  const shared = {
    uDissolve: { value: 1 },
    uTime: { value: 0 },
    uNoiseScale: { value: 1 },
    uHeight: { value: 1 },
    uInvRoot: { value: new THREE.Matrix4() },
    uRim: { value: TEAL.clone() },
    uEdge: { value: new THREE.Color(0x9ff3e6) }, // soft sea-glow on the dissolving edge
    uNeu: { value: new THREE.Vector4(0, 2, 0, 0) }, // the net of light in it (avatar-evo.js): how much; how far up it has got; how hard it is driven; and light from outside, all over its edges
    uBlow: { value: Array.from({ length: 3 }, () => new THREE.Vector4(0, 0, 0, -1)) }, // where it was shot last (avatar-hit.js), in its own frame, and how long ago (s; before: never)
    uHurt: { value: new THREE.Vector4(0, 0, 1, 0) }, // and the light of that on it: from where (as it is seen), how much
    uGain: { value: new THREE.Vector4(0, 0, 0, 9) }, // what has just been put on it (avatar-gain.js): from where, in its own frame, and how far out over it the light of that has got (body heights)
    uGainK: { value: 0 }, // ...and how much of it
    uStrip: { value: new THREE.Vector2(0, 2) }, // the ring of light that takes off it what it has found (aboard the ship): how much, how far up
    uCardRect: { value: new THREE.Vector4() }, // the contact card (or a story card), in drawing-buffer pixels
    uCardOn: { value: 0 },
    uCardHook: { value: 0 }, // 1 = holding the contact card: the thumb of the hand behind it comes round onto its face (drawn over it)
    uClipAll: { value: 0 }, // 1 = the whole body passes behind a card (a time tunnel, the case it fell into, the last case)...
    uAllRect: { value: new THREE.Vector4() }, // ...this one (its own rect: the contact card's arm clip stays as it is)
    uDisc: { value: new THREE.Vector3() }, // the X of an open case, a disc (middle and radius, drawing-buffer pixels; no radius: none): the right arm passes behind it...
    uOcc: { value: Array.from({ length: N_OCC }, () => new THREE.Vector4(0, -1e3, 0, 1e-3)) }, // the body as a handful of balls, in its own frame: what shades the rest of it (see stepShade)
    uGrip: { value: new THREE.Vector3() }, // ...and behind this spot on its rim (and this far round it), where the hand is: all of that arm but its fingers
  };
  const meshes = [];
  let faceMesh = null;
  let headBone = null;
  let neckBone = null;
  const bare = (n) => n.replace(/[.\s]/g, '');
  const bonesByName = {};
  model.traverse((o) => {
    if (o.isBone && !bonesByName[bare(o.name)]) bonesByName[bare(o.name)] = o;
  });
  const arms = MODEL.arms.map((chain) => chain.map((n) => bonesByName[bare(n)])).filter((c) => c.every(Boolean));
  // (the fingers that grip the X: wrist bone, the two of the finger, and its tip)
  const fingers = MODEL.grip.map((chain) => chain.map((n) => bonesByName[bare(n)])).filter((c) => c.every(Boolean)).map((c) => [...c, c[2].children[0] || null]);
  // (each arm's hand, to open flat: its fingers the same way, and its thumb's two and tip)
  const hands = arms.map((arm) => {
    const H = MODEL.hands.find((h) => bonesByName[bare(h.wrist)] === arm[2]);
    if (!H) return null;
    const chains = [...H.fingers, H.thumb].map((c) => c.map((n) => bonesByName[bare(n)]));
    if (!chains.every((c) => c.every(Boolean))) return null;
    const thumb = chains.pop();
    return { fingers: chains.map((c) => [...c, c[2].children[0] || null]), thumb: [...thumb, thumb[1].children[0] || null] };
  });
  model.traverse((o) => {
    if (o.isBone && o.name === MODEL.headBone && !headBone) headBone = o;
    if (o.isBone && o.name === MODEL.neckBone && !neckBone) neckBone = o;
    if (!o.isMesh) return;
    o.frustumCulled = false;
    // (the model is cut in flat facets: its curves are shaded round, its real edges kept)
    // (the model is cut at a hundredth of its size, finer than that pass can tell two
    // corners apart: it is done at a thousand times that, and put back)
    if (!o.morphTargetDictionary) o.geometry = toCreasedNormals(o.geometry.clone().scale(1e3, 1e3, 1e3), MODEL.crease).scale(1e-3, 1e-3, 1e-3);
    o.material = abyssalize(o.material, shared);
    meshes.push(o);
    if (o.name === MODEL.face.mesh && o.morphTargetDictionary) faceMesh = o;
  });

  const behind = new Set(MODEL.behindCard.map(bare)), behindX = new Set(MODEL.behindX.map(bare));
  model.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || !o.material.userData.uClip) return;
    for (let n = o; n; n = n.parent) {
      if (behind.has(bare(n.name).replace(/_\d+$/, ''))) {
        o.material.userData.uClip.value = 1;
        // (which of its skeleton's bones are that hand's thumb: it comes round the card's edge, see gripCard)
        const H = o.isSkinnedMesh ? hands.find((h) => h && o.skeleton.bones.includes(h.thumb[0])) : null;
        if (H) H.thumb.slice(0, 2).forEach((b, i) => { o.material.userData.uFing.value[i] = o.skeleton.bones.indexOf(b); });
        break;
      }
      if (behindX.has(bare(n.name).replace(/_\d+$/, ''))) {
        o.material.userData.uArm.value = 1;
        // (which of its skeleton's bones are those fingers: told apart in the shader)
        if (o.isSkinnedMesh) fingers.flatMap((c) => [c[1], c[2]]).forEach((b, i) => { o.material.userData.uFing.value[i] = o.skeleton.bones.indexOf(b); });
        break;
      }
    }
  });


  // The soles: the vertices of the rigid foot meshes riding on the foot bones
  // (the ankle bone itself sits well above the toes).
  const soles = [];
  for (const [foot, n] of ['Foot.L', 'Foot.R'].entries()) {
    const bone = bonesByName[bare(n)];
    if (!bone) continue;
    bone.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh) return;
      const a = o.geometry.attributes.position;
      const step = Math.max(1, Math.ceil(a.count / 160));
      const pts = [];
      for (let i = 0; i < a.count; i += step) pts.push(new THREE.Vector3().fromBufferAttribute(a, i));
      soles.push({ mesh: o, pts, foot });
    });
  }
  const vSole = new THREE.Vector3();
  function soleY() {
    let low = Infinity;
    for (const s of soles) for (const p of s.pts) low = Math.min(low, model.worldToLocal(vSole.copy(p).applyMatrix4(s.mesh.matrixWorld)).y);
    return low;
  }


  // Measure the model once to map "pixels tall" to a scale.
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const modelH = size.y || 1;
  model.position.y = -box.min.y;
  shared.uNoiseScale.value = 7 / modelH;
  // how high the soles sit when standing (model space): the run is pinned to it
  const footRest = soles.length ? soleY() : 0;
  shared.uHeight.value = modelH;
  // Flying level, the body turns about its middle (as a fraction of its height), so a
  // pitch doesn't swing it round its feet.
  const BODY_C = 0.46;
  // (spin: about its own long axis, head to feet, applied first; bank: sideways. Both 0
  // outside the case launch.)
  const vTilt = new THREE.Vector3();
  function setTilt(a, spin = 0, bank = 0) {
    tilt.rotation.set(a, spin, bank);
    vTilt.set(0, BODY_C * modelH, 0).applyEuler(tilt.rotation);
    tilt.position.set(-vTilt.x, BODY_C * modelH - vTilt.y, -vTilt.z);
  }

  // Rig for the poses the clips don't have: the take-off, the fall, hovering and flying
  // through the time tunnels, landing on its backside and getting up. A pose is a set
  // of aims in model space (forward +z, up +y, x mirrored per side), so it doesn't
  // depend on the bones' own axes. The feet are free IK targets in this rig; in these poses they ride on the
  // shins instead, the way they hang in the bind pose.
  const nodeByBare = {};
  model.traverse((o) => {
    const k = bare(o.name);
    if (!nodeByBare[k] || (o.isBone && !nodeByBare[k].isBone)) nodeByBare[k] = o;
  });
  model.updateMatrixWorld(true);
  const sideOf = (o) => Math.sign(model.worldToLocal(o.getWorldPosition(new THREE.Vector3())).x) || 1;
  const rigBody = bonesByName.Body || null;
  const rigHips = bonesByName.Hips || null;
  const legs = [['UpperLeg.L', 'LowerLeg.L', 'LowerLeg.L_end', 'Foot.L'], ['UpperLeg.R', 'LowerLeg.R', 'LowerLeg.R_end', 'Foot.R']]
    .map((c) => c.map((n) => nodeByBare[bare(n)]))
    .filter((c) => c.every(Boolean))
    .map(([upper, lower, end, foot]) => ({
      upper, lower, end, foot,
      side: sideOf(upper),
      rel: new THREE.Matrix4().copy(lower.matrixWorld).invert().multiply(foot.matrixWorld), // foot on the shin
      flatQ: model.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(foot.getWorldQuaternion(new THREE.Quaternion())), // flat, in model space
    }));
  const armSide = arms.map((a) => sideOf(a[0]));
  const rigOK = !!(rigBody && rigHips && legs.length === 2 && arms.length === 2);
  const rigBones = rigOK ? [...new Set([rigBody, rigHips, ...legs.flatMap((l) => [l.upper, l.lower, l.foot]), ...arms.flat()])] : [];
  // A sparse cloud of points on the rigid parts: whatever is lowest touches the floor.
  const floorPts = [];
  for (const o of meshes) {
    if (o.isSkinnedMesh || bare(o.name) === bare(MODEL.face.mesh)) continue;
    const a = o.geometry.attributes.position;
    const step = Math.max(1, Math.ceil(a.count / 90));
    for (let i = 0; i < a.count; i += step) floorPts.push([o, new THREE.Vector3().fromBufferAttribute(a, i)]);
  }

  // Its jets. They are in its boots (avatar-boots.js: made with the legs, see "The armor"): what
  // is here is how hard they burn, the fire itself, and its back: a plate with a spine down it,
  // strapped to the torso so it follows every pose, that its wings come out of once it has them
  // (group). Built in model space from the torso's own size (back is -z), then handed to the
  // torso bone. Its parts take the same Abissal look, dissolve and card masks as the body.
  //   nozzles  where the fire leaves each boot, down its own axis
  //   open     it flies on them (the boots come apart: 1) or only stands on them (shut: 0)
  const jet = { group: null, boots: null, burn: null, halo: null, nozzles: [], pips: [], dash: 0, thrust: 0, boost: 0, idle: 0, lit: false, out: false, cough: 0, kick: 0, open: 0, wait: 0, aim: new THREE.Vector3(0, -1, 0) };
  // (the core in its chest, built with its back below: its ring, its middle, the
  // light it throws; flare: how hard it is driven just now, by what the palm fires)
  const chest = { group: null, ring: null, mid: null, halo: null, light: null, flare: 0 };
  // (soft light, for what glows past its own edge: white in the middle, thinning out to
  // nothing. Drawn once, for the core's glow and for what the rockets do)
  const glowTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    [[0, 1], [0.12, 0.8], [0.3, 0.36], [0.6, 0.09], [1, 0]].forEach(([at, a]) => g.addColorStop(at, `rgba(255,255,255,${a})`));
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  // (the suit's body is slimmer than the model's: what is built on the torso, its
  // back, the core and the suit's own plates, is built to this: the model's torso
  // box, made so wide and so deep about its own middle)
  const slim = (b) => {
    if (!b) return b;
    const [bw, bd] = MODEL.suit.body.map((k) => k * modelH),  cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
    b.min.x = cx - bw / 2;
    b.max.x = cx + bw / 2;
    b.min.z = cz - bd / 2;
    b.max.z = cz + bd / 2;
    b.max.y = b.min.y + (b.max.y - b.min.y) * MODEL.suit.body[2];
    return b;
  };
  {
    let torsoBone = null, torsoMesh = null;
    model.traverse((o) => { if (!torsoBone && o.isBone && /^Torso(_\d+)?$/.test(bare(o.name))) torsoBone = o; });
    torsoBone = torsoBone || rigBody;
    model.traverse((o) => { if (!torsoMesh && !o.isBone && bare(o.name) === 'Torso') torsoMesh = o; }); // (a mesh, or the group of its parts)
    if (torsoBone && torsoMesh) {
      model.updateMatrixWorld(true);
      const tb = new THREE.Box3().setFromObject(torsoMesh);
      const inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
      slim(tb.applyMatrix4(inv));
      const tw = tb.max.x - tb.min.x, th = tb.max.y - tb.min.y;
      const look = (name) => abyssalize(new THREE.MeshStandardMaterial({ name }), shared);
      const coat = (name) => abyssalize(new THREE.MeshPhysicalMaterial({ name, clearcoat: 1, clearcoatRoughness: 0.07 }), shared);
      const shell = coat('Suit'), metal = coat('Steel'), trim = coat('Gold');
      const flame = (color, opacity) => {
        const m = abyssalize(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), shared);
        m.customProgramCacheKey = () => 'abyssal-flame';
        return m;
      };
      // The burn: a body of light with no edge to it, not a cone: densest where it is
      // looked through longest, white-hot out of the nozzle with the shocks standing in it,
      // cooling to amber, and torn to teal wisps at its end. (uHot: 1 the core of it)
      const burn = (hot) => {
        const m = flame(0xffffff, 1), base = m.onBeforeCompile;
        m.onBeforeCompile = (sh, r) => {
          base(sh, r);
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPl; varying vec3 vPn; varying vec3 vPv;')
            .replace('#include <project_vertex>', '#include <project_vertex>\nvPl = uv; vPn = normalize(normalMatrix * normal); vPv = normalize(-mvPosition.xyz);');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPl; varying vec3 vPn; varying vec3 vPv;')
            .replace('#include <opaque_fragment>', `
              float y = 1.0 - vPl.y; // 0 at the mouth, 1 at its end
              float thick = pow(abs(dot(normalize(vPn), normalize(vPv))), ${hot ? '2.6' : '2.9'});
              float a = vPl.x * 6.2831853;
              float lick = aNoise(vec3(cos(a) * 1.6, sin(a) * 1.6, y * 5.0 - uTime * 11.0) + 9.0);
              float body = pow(1.0 - smoothstep(0.08 + 0.42 * lick, 0.98, y), 1.5) * (0.72 + 0.5 * lick);
              float shock = ${hot ? '0.55 + 0.75 * pow(0.5 + 0.5 * cos(y * 25.0), 3.0) * (1.0 - y)' : '1.0'};
              vec3 c = mix(vec3(1.0, 0.88, 0.70), vec3(1.0, 0.47, 0.13), smoothstep(0.0, ${hot ? '0.7' : '0.22'}, y));
              c = mix(c, vec3(0.30, 0.78, 0.72), smoothstep(0.62, 1.0, y) * ${hot ? '0.0' : '0.6'});
              outgoingLight = c * ${hot ? '1.9' : '1.15'};
              diffuseColor.a *= clamp(thick * body * shock * ${hot ? '1.0' : '0.62'}, 0.0, 1.0) * smoothstep(0.0, 0.05, y);
              #include <opaque_fragment>`);
        };
        m.customProgramCacheKey = () => 'abyssal-burn-' + (hot ? 1 : 0);
        return m;
      };
      jet.burn = [burn(false), burn(true)];
      // (and the glare of it: soft light, no edge)
      jet.halo = () => { const m = flame(0xffb060, 0); m.map = glowTex; return m; };
      const g = new THREE.Group();
      const r = tw * 0.19, len = th * 0.62;
      const mw = tw * 0.29, mh = len * 0.46, mr = r * 0.6, ms = new THREE.Shape();
      ms.moveTo(-mw + mr, -mh).lineTo(mw - mr, -mh).quadraticCurveTo(mw, -mh, mw, -mh + mr).lineTo(mw * 0.82, mh - mr).quadraticCurveTo(mw * 0.8, mh, mw * 0.8 - mr, mh).lineTo(-mw * 0.8 + mr, mh).quadraticCurveTo(-mw * 0.8, mh, -mw * 0.82, mh - mr).lineTo(-mw, -mh + mr).quadraticCurveTo(-mw, -mh, -mw + mr, -mh);
      const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(ms, { depth: r * 0.4, bevelEnabled: true, bevelThickness: r * 0.12, bevelSize: r * 0.12, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -r * 0.2), shell);
      g.add(plate);
      // (over it, on either side, a blade of the same metal with a line of gold let in beside it;
      // and between them the spine, in steel, that carries a lamp for each thing it has found out
      // there: none is seen till then. See flight-relics.js)
      for (const sx of [-1, 1]) {
        const s2 = new THREE.Shape(), w0 = mw * 0.30, w1 = mw * 0.88, c = r * 0.16;
        s2.moveTo(sx * (w0 + c), -mh * 0.80).lineTo(sx * (w1 - c), -mh * 0.80).lineTo(sx * w1, -mh * 0.80 + c).lineTo(sx * w1 * 0.86, mh * 0.80 - c).lineTo(sx * (w1 * 0.86 - c), mh * 0.80).lineTo(sx * (w0 + c), mh * 0.80).lineTo(sx * w0, mh * 0.80 - c).lineTo(sx * w0, -mh * 0.80 + c);
        g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s2, { depth: r * 0.16, bevelEnabled: true, bevelThickness: r * 0.09, bevelSize: r * 0.09, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -r * 0.58), shell));
        g.add(new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.05, mh * 1.16, 4, 10).translate(sx * mw * 0.60, 0, -r * 0.67).applyMatrix4(new THREE.Matrix4().makeShear(0, 0, -sx * 0.05, 0, 0, 0)), trim));
      }
      const pip = new THREE.CapsuleGeometry(r * 0.17, r * 0.74, 6, 16).rotateZ(Math.PI / 2);
      g.add(new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.62, len * 0.56, 8, 24).scale(1, 1, 0.46), metal).translateZ(-r * 0.40));
      for (let i = 0; i < 5; i++) {
        const m = new THREE.Mesh(pip, look('Black'));
        m.position.set(0, len * (0.28 - 0.14 * i), -r * 0.68);
        m.visible = false;
        g.add(m);
        jet.pips.push({ m, k: 0 });
      }
      g.position.set((tb.min.x + tb.max.x) / 2, tb.min.y + th * 0.52, tb.min.z + r * 0.30);
      g.rotation.x = -0.05;
      model.add(g);
      torsoBone.attach(g);
      g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
      jet.group = g;
      // (and the light of the fire, on its legs and boots: put between those every frame, stepJet)
      jet.light = new THREE.PointLight(0xffdcb8, 0, 1, 1.8); // (pale: amber on teal goes green)
      g.add(jet.light);
      // The core in its chest: what all of it runs on, and what the port in its palm
      // draws from. Not a drawing of one: a thing with depth, down in a well of the
      // breastplate (the suit sinks the well, sets this on its floor and shuts a bezel
      // round it, see "The armor"). On the dark floor, a ring of light; over it a rotor
      // of five vanes, that turns and cuts it; over that a funnel of ten gold coils,
      // each bound round its middle, with a gap between each that the light comes up through; in
      // the middle a stepped steel collar and in it the emitter, a low dome of light
      // with an iris in it, held by three claws; over all of it a lens of glass, domed,
      // which shows only as what it reflects;
      // a soft glow past the housing, and a light of its own, teal, that falls on the
      // chin over it and the plates round it. It breathes slowly, burns up with the
      // jets and flares when the palm fires (see stepChest). Built in model space from
      // the body's own size (front is +z) and handed to the torso bone, like its
      // back; same looks, dissolve and card masks as the body.
      const R = tw * MODEL.suit.core[1];
      const c = new THREE.Group();
      const ringM = look('Black'), midM = look('Black');
      midM.emissive.setHex(0xeafffb);
      const put = (mesh, z = 0) => { mesh.position.z = z; c.add(mesh); return mesh; };
      put(new THREE.Mesh(new THREE.CircleGeometry(R * 0.89, 40), look('Pad')));
      put(new THREE.Mesh(new THREE.RingGeometry(R * 0.44, R * 0.87, 48), ringM), R * 0.006);
      const arcOf = (r0, r1, half1, seg = 5) => { const s = new THREE.Shape(); s.absarc(0, 0, R * r1, -half1, half1, false); s.absarc(0, 0, R * r0, half1, -half1, true); return { s, seg }; };
      const block = ({ s, seg }, depth, bevel = 0) => new THREE.ExtrudeGeometry(s, { depth: R * depth, bevelEnabled: bevel > 0, bevelThickness: R * bevel, bevelSize: R * bevel * 0.85, bevelSegments: 2, curveSegments: seg });
      const round = (g1, n) => mergeGeometries(Array.from({ length: n }, (_, i) => g1.clone().rotateZ((i / n) * TAU)));
      // (its floor rises outward, as a funnel does)
      const funnel = (g1, lift) => { const p = g1.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.max(0, Math.hypot(p.getX(i), p.getY(i)) - R * 0.5) * lift); return toCreasedNormals(g1.scale(1e3, 1e3, 1e3), 0.6).scale(1e-3, 1e-3, 1e-3); };
      const rotor = put(new THREE.Mesh(round(block(arcOf(0.45, 0.88, (TAU / 5) * 0.23, 8), 0.012), 5), look('Under')), R * 0.016);
      const COILS = 10, half = (TAU / COILS) * 0.34;
      put(new THREE.Mesh(round(funnel(block(arcOf(0.51, 0.85, half), 0.07, 0.035), 0.55), COILS), look('Gold')), R * 0.05);
      put(new THREE.Mesh(round(funnel(block(arcOf(0.655, 0.700, half * 1.10), 0.125), 0.55), COILS), look('Under')), R * 0.05);
      put(new THREE.Mesh(new THREE.LatheGeometry([[0.29, 0], [0.46, 0], [0.46, 0.07], [0.43, 0.10], [0.40, 0.10], [0.40, 0.19], [0.37, 0.22], [0.32, 0.22], [0.29, 0.17]].map(([r, y]) => new THREE.Vector2(r * R, y * R)), 36).rotateX(Math.PI / 2), look('Steel')), R * 0.012);
      // (the emitter: white in the middle of it, then the blades of its iris, and a rim of light)
      const iris = document.createElement('canvas'), ix = iris.getContext('2d');
      iris.width = 192; iris.height = 64;
      const ig = ix.createLinearGradient(0, 0, 0, 64);
      for (const [q, col] of [[0, '#ffffff'], [0.26, '#ffffff'], [0.36, '#7df5e4'], [0.44, '#1c8f80'], [0.70, '#0f5f55'], [0.78, '#49e0cb'], [0.86, '#c9fff6'], [0.94, '#2aa796'], [1, '#04201c']]) ig.addColorStop(q, col);
      ix.fillStyle = ig;
      ix.fillRect(0, 0, 192, 64);
      ix.strokeStyle = '#021512';
      ix.lineWidth = 5;
      for (let i = -1; i < 7; i++) { ix.beginPath(); ix.moveTo(i * 32, 50); ix.lineTo(i * 32 + 30, 25); ix.stroke(); }
      midM.emissiveMap = new THREE.CanvasTexture(iris);
      midM.emissiveMap.colorSpace = THREE.SRGBColorSpace;
      midM.emissiveMap.anisotropy = 4;
      const eye = put(new THREE.Mesh(new THREE.SphereGeometry(R * 0.31, 36, 12, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.62), midM), R * 0.05);
      const claw = new THREE.CapsuleGeometry(R * 0.034, R * 0.17, 4, 10).rotateZ(Math.PI / 2).rotateY(0.42).translate(R * 0.31, 0, R * 0.245);
      put(new THREE.Mesh(round(claw, 3).rotateZ(Math.PI / 2), look('Gold')));
      // (the lens: black glass, added to what is behind it, so that all there is of it
      // is the room and the lights it mirrors. Its rim at this group's z: the suit sets
      // it on the seat of the well)
      const lensM = abyssalize(new THREE.MeshPhysicalMaterial({ name: 'Lens', color: 0x000000, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.7, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), shared);
      lensM.userData.uRimK.value = 0.3;
      lensM.userData.uEnvK.value = 1.2;
      const sag = R * 0.12, wide = R * 0.92, rho = (wide * wide + sag * sag) / (2 * sag);
      const lens = put(new THREE.Mesh(new THREE.SphereGeometry(rho, 36, 6, 0, TAU, 0, Math.asin(wide / rho)).rotateX(Math.PI / 2).translate(0, 0, sag - rho), lensM), R * 0.2);
      lens.renderOrder = 1;
      const haloM = flame(0x63e6d2, 0);
      haloM.map = glowTex;
      const halo = put(new THREE.Mesh(new THREE.PlaneGeometry(R * 5.2, R * 5.2), haloM), R * 0.3);
      halo.renderOrder = 2;
      const light = new THREE.PointLight(0x63e6d2, 0, 1, 2);
      light.position.z = R * 2.5; // (far enough out to leave the gold of its own coils gold)
      c.add(light);
      Object.assign(c.userData, { halo, lens });
      c.position.set((tb.min.x + tb.max.x) / 2, tb.min.y + th * MODEL.suit.core[0], tb.max.z + (tb.max.z - tb.min.z) * MODEL.suit.chest);
      model.add(c);
      torsoBone.attach(c);
      c.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
      Object.assign(chest, { group: c, ring: ringM, mid: midM, halo: haloM, light, rotor, eye, z0: R * 2.5, zFar: R * 1.8 });
    }
  }

  // The armor. The model is a toy robot cut in flat facets, a box of a head on a stick
  // body: the guide wears a suit over it. Every rigid part of the model is hidden (it
  // stays where it is: everything that measures the body, its floor, its soles, the
  // motes it dissolves into, still reads the old shape) and in its place, on the same
  // bones, is a smooth shell built here from the model's own measures and MODEL.suit: a
  // helmet with a faceplate and two eyes of light, a slim breastplate, pauldrons, arms
  // with heavy cuffs and legs that end in boots: a chibi, nearly half of it helmet. Its
  // hands are the model's own, out of the suit's cuffs. The suit is painted metal under a clear coat (teal,
  // with a pale gold faceplate and steel joints): no pattern on it, only the room's
  // lights running over its curves. Same dissolve and card masks as the body.
  const visor = { hands: [[], []], eyes: [], mat: null, glow: null, shell: null, y0: 0, blink: 2 + Math.random() * 3 };
  {
    // (the head as every clip holds it at rest, not as the file leaves it, turned, in
    // the middle of a glance: the helmet is built square to the body, and must be so
    // with the head at rest, or it rides turned for good)
    const still = headBone && ((THREE.AnimationClip.findByName(gltf.animations, CLIPS.idle) || {}).tracks || []).find((t) => t.name === `${headBone.name}.quaternion`);
    if (still) headBone.quaternion.fromArray(still.values);
    model.updateMatrixWorld(true);
    const S = MODEL.suit;
    const inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
    const V = (o) => model.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
    const look = (name) => Object.assign(abyssalize(new THREE.MeshPhysicalMaterial({ name, clearcoat: name === 'Under' ? 0 : 1, clearcoatRoughness: 0.07 }), shared), { side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }); // (the under-suit is matte: no coat on it)
    // (an original part's box, in model space: by its name, or its group's)
    const boxOf = (name) => {
      const b = new THREE.Box3();
      for (const o of meshes) {
        let own = false;
        for (let n = o; n && !n.isBone; n = n.parent) if (bare(n.name).replace(/_\d+$/, '') === bare(name)) own = true;
        if (own) b.union(new THREE.Box3().setFromObject(o));
      }
      return b.isEmpty() ? null : b.applyMatrix4(inv);
    };
    const hang = (bone, obj) => {
      model.add(obj);
      bone.attach(obj);
      obj.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
      return obj;
    };
    // (an outline as a function: the radius at a height, both 0..1, through a smooth curve)
    const radius = (outline) => {
      const pts = new THREE.SplineCurve(outline.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(720);
      return (y) => {
        let lo = 1, i = pts.length - 1;
        while (lo < i) { const m = (lo + i) >> 1; if (pts[m].y < y) lo = m + 1; else i = m; }
        const a = pts[i - 1], b = pts[i], k = clamp01((y - a.y) / Math.max(1e-6, b.y - a.y));
        return a.x + (b.x - a.x) * k;
      };
    };
    // (where a surface meets itself, or closes to a point, it is one surface: its normals
    // there are made one, or the seam shows as a break in what it mirrors)
    const knit = (g, W, H, wrap) => {
      const P = g.attributes.position, N = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
      const same = (i, j) => a.fromBufferAttribute(P, i).distanceToSquared(b.fromBufferAttribute(P, j)) < 1e-10 * modelH * modelH;
      const join = (ids) => {
        n.set(0, 0, 0);
        for (const i of ids) n.add(a.fromBufferAttribute(N, i));
        if (n.lengthSq() < 1e-12) return;
        n.normalize();
        for (const i of ids) N.setXYZ(i, n.x, n.y, n.z);
      };
      if (wrap) for (let j = 0; j < H; j++) if (same(j * W, j * W + W - 1)) join([j * W, j * W + W - 1]);
      for (const j of [0, H - 1]) if (same(j * W, j * W + (W >> 1)) && same(j * W, j * W + (W >> 2))) join(Array.from({ length: W }, (_, i) => j * W + i));
      return g;
    };
    // A patch of shell, cut to any outline: u across and v up it, each 0..1, put where
    // `at(u, v, out)` says, and shaded smooth.
    const patch = (nu, nv, at) => {
      const pos = new Float32Array((nu + 1) * (nv + 1) * 3), idx = [];
      const P = new THREE.Vector3();
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const k = j * (nu + 1) + i;
        at(i / nu, j / nv, P).toArray(pos, k * 3);
        if (i < nu && j < nv) idx.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return knit(g, nu + 1, nv + 1, true);
    };
    const frames = { dome: null, pads: [], fores: [], hips: null, boots: [] }; // (where its plates are, for what the weather adds to them: evolve)
    const suit = look('Suit'), gold = look('Gold'), steel = look('Steel'), under = look('Under'), line = look('Line'), dark = look('Under');
    dark.userData.uNeuK.value = 0; // (behind its eyes there is only the dark: no net of light over its face)
    const T = modelH, UP = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3(); // (T: lengths below are in body heights)
    // (what is turned, or built corner by corner, keeps its edges: two faces that meet
    // at more than this are an edge, not a curve. Done at a thousand times the size, as
    // for the model. Plates need none of it: see plate)
    const crisp = (g) => toCreasedNormals(g.scale(1e3, 1e3, 1e3), 0.5).scale(1e-3, 1e-3, 1e-3);
    // (which way is out of a surface, at a place on it. inside: a point within it, or
    // what gives one for a place: out is away from that)
    const q0 = new THREE.Vector3(), q1 = new THREE.Vector3(), q2 = new THREE.Vector3(), q3 = new THREE.Vector3(), q4 = new THREE.Vector3();
    const outOf = (at, u, v, inside, n) => {
      const e = 1e-3;
      at(Math.min(1, u + e), v, q0).sub(at(Math.max(0, u - e), v, q1));
      at(u, Math.min(1, v + e), q2).sub(at(u, Math.max(0, v - e), q1));
      n.crossVectors(q0, q2);
      at(u, v, q3);
      q3.sub(typeof inside === 'function' ? inside(q3, q4) : inside);
      if (!(n.length() > 1e-3 * q0.length() * q2.length())) n.copy(q3); // (where the surface closes to a point: straight out)
      n.normalize();
      return n.dot(q3) < 0 ? n.negate() : n;
    };
    // A plate of armor: a piece of shell with a thickness, laid on a surface. at(u, v,
    // out) is the surface under it, u across and v up, each 0..1 (any outline: by where
    // it puts them); the plate stands t off that, and its rim is cut in two: a chamfer
    // `edge` wide down most of its thickness, which is what catches the light, then a
    // short wall down into what it lies on (lengths). What makes the suit armor is
    // these: plate over plate, each rim a line of light, the dark between them.
    //   base    it lies on another plate: that one's thickness
    //   keep    sides whose rim is left square (l r b t): where it closes to a point
    //   wrap    it goes all the way round in u (a band: no rim that way)
    //   swell   (u, v) => how much of t, there
    //   solid   (u, v) => no rim there (where two of its sides meet each other)
    //   gap     under it, this much wider all round, a strip of the dark it is laid on
    //   dark    that strip's look (the under-suit's, if not given)
    const plate = (nu, nv, at, t, edge, mat, opt = {}) => {
      const { base = 0, keep = '', wrap = false, inside = O, swell = null, solid = null, gap = 0 } = opt;
      const run = (f) => {
        let L = 0;
        f(0, q0);
        for (let i = 1; i <= 8; i++) { L += q0.distanceTo(f(i / 8, q1)); q0.copy(q1); }
        return Math.max(L, 1e-9);
      };
      // (how far it is across, and up: through its middle, or, where that is too short
      // to carry a rim, a plate that closes to a point there, through its quarters)
      const len = (f) => { const L = run((k, o) => f(k, 0.5, o)); return L * 0.3 > edge ? L : Math.max(L, run((k, o) => f(k, 0.25, o)), run((k, o) => f(k, 0.75, o))); };
      const lenU = len((k, c, o) => at(k, c, o)), lenV = len((k, c, o) => at(c, k, o));
      const rims = { l: !wrap && !keep.includes('l'), r: !wrap && !keep.includes('r'), b: !keep.includes('b'), t: !keep.includes('t') };
      // (the cuts across it. At a rim: the wall's foot and its top, the chamfer's foot and
      // its top, then the face: wall, chamfer and face each have corners of their own, one
      // over the other where they meet, so each is shaded as itself and the line between
      // two of them is an edge)
      const cuts = (n, b, lo, hi) => {
        const a = lo ? b : 0, z = hi ? 1 - b : 1, c = [];
        if (lo) c.push(0, 0, 0, a);
        for (let i = 0; i <= n; i++) c.push(a + (z - a) * (i / n));
        if (hi) c.push(z, 1, 1, 1);
        return c;
      };
      const us = cuts(nu, Math.min(0.3, edge / lenU), rims.l, rims.r), vs = cuts(nv, Math.min(0.3, edge / lenV), rims.b, rims.t);
      const W = us.length, H = vs.length, pos = new Float32Array(W * H * 3), worn = new Float32Array(W * H), idx = [], n = new THREE.Vector3(), p = new THREE.Vector3();
      const lvl = (d) => (d > 2 ? 2 : d > 0 ? 1 : 0); // (so far in from a rim: 0 the wall's foot, 1 the chamfer's, 2 the face)
      const twin = (c, i) => i > 0 && i < c.length - 2 && c[i] === c[i + 1]; // (two cuts in one place: nothing is drawn between them)
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const u = us[i], v = vs[j], k = j * W + i;
        const m = solid && solid(u, v) ? 2 : Math.min(rims.l ? lvl(i) : 2, rims.r ? lvl(W - 1 - i) : 2, rims.b ? lvl(j) : 2, rims.t ? lvl(H - 1 - j) : 2), sw = swell ? swell(u, v) : 1;
        // (its chamfer is where the paint wears through first: see abyssalize)
        const rim = solid && solid(u, v) ? 9 : Math.min(rims.l ? i : 9, rims.r ? W - 1 - i : 9, rims.b ? j : 9, rims.t ? H - 1 - j : 9);
        worn[k] = rim === 2 || rim === 3 ? 1 : 0;
        outOf(at, u, v, inside, n);
        at(u, v, p).addScaledVector(n, base + (m === 0 ? -0.3 * t : t * sw * (m === 1 && sw > 0 ? 0.4 : 1))).toArray(pos, k * 3);
        if (i < W - 1 && j < H - 1 && !twin(us, i) && !twin(vs, j)) {
          const k1 = wrap && i === W - 2 ? j * W : k + 1; // (a band's last strip closes on its first)
          idx.push(k, k1, k + W, k1, k1 + W, k + W);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aWear', new THREE.BufferAttribute(worn, 1));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      knit(geo, W, H, false);
      const mesh = new THREE.Mesh(geo, mat);
      if (!gap) return mesh;
      const mu = wrap ? 0 : (2 * gap) / lenU, mv = (2 * gap) / lenV, g = new THREE.Group();
      const strip = plate(nu, nv, (u, v, o) => at(0.5 + (u - 0.5) * (1 + mu), 0.5 + (v - 0.5) * (1 + mv), o), t * 0.3, edge * 0.5, opt.dark || under, { base, keep, wrap, inside, solid, swell });
      strip.userData.gap = true;
      g.add(mesh, strip);
      return g;
    };
    // (a piece turned round an axis, from its outline: [radius, height] up it)
    const turned = (pts, mat, seg = 40) => new THREE.Mesh(crisp(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg)), mat);
    // (a part's pieces as they were built, before they are made one, for what is made of the
    // same ones at half the size: without the strips of dark between the plates)
    const stock = (root) => {
      const list = [];
      root.updateMatrixWorld(true);
      const back = new THREE.Matrix4().copy(root.matrixWorld).invert();
      root.traverse((o) => { if (o.isMesh && !o.userData.gap && (!o.userData.own || o === visor.shell)) list.push([o.geometry, o.material.name, new THREE.Matrix4().multiplyMatrices(back, o.matrixWorld)]); });
      return list;
    };
    // (a part's pieces made one mesh a look: fewer things to draw. Not those that must
    // stay themselves: the eyes, which blink; the helmet's shell, which is measured)
    const fuse = (root) => {
      root.updateMatrixWorld(true);
      const back = new THREE.Matrix4().copy(root.matrixWorld).invert(), by = new Map(), gone = [];
      root.traverse((o) => {
        if (!o.isMesh || o.userData.own) return;
        const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'aWear') geo.deleteAttribute(k);
        if (!geo.attributes.aWear) geo.setAttribute('aWear', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count), 1));
        geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, o.matrixWorld));
        if (!by.has(o.material)) by.set(o.material, []);
        by.get(o.material).push(geo);
        gone.push(o);
      });
      for (const o of gone) o.removeFromParent();
      for (const [mat, geos] of by) root.add(new THREE.Mesh(mergeGeometries(geos), mat));
      return root;
    };
    // A limb's own frame: its foot on the joint `lo`, +y up it to the joint `hi` (L
    // long). round: a place on it, so far round (0: its front) and so high (0..1), its
    // radius by height; axis: its middle, there; toward: how far round it a direction
    // of the model's lies.
    const stand = (lo, hi) => {
      const A = V(lo), B = V(hi), g = new THREE.Group();
      g.position.copy(A);
      g.quaternion.setFromUnitVectors(UP, B.clone().sub(A).normalize());
      const back = g.quaternion.clone().invert();
      return { g, L: A.distanceTo(B), toward: (x, y, z) => { const d = new THREE.Vector3(x, y, z).applyQuaternion(back); return Math.atan2(d.x, d.z); } };
    };
    const round = (L, rf) => (phi, y, o) => { const r = rf(y); return o.set(r * Math.sin(phi), y * L, r * Math.cos(phi)); };
    const axis = (p, o) => o.set(0, p.y, 0);
    const EDGE = 0.008 * T;
    // (a band right round a limb, from one height to another; a plate on one side of
    // it; the under-suit of it; a ball of a joint)
    const band = (S0, y0, y1, t, mat, opt) => plate(36, Math.max(2, Math.round((y1 - y0) * 14)), (u, v, o) => S0(u * TAU, y0 + (y1 - y0) * v, o), t * T, EDGE, mat, { wrap: true, inside: axis, ...opt });
    const shield = (S0, phi0, half, y0, y1, t, mat, opt) => plate(16, Math.max(4, Math.round((y1 - y0) * 20)), (u, v, o) => S0(phi0 + (u * 2 - 1) * half(v), y0 + (y1 - y0) * v, o), t * T, EDGE, mat, { inside: axis, ...opt });
    const tube = (S0, mat) => new THREE.Mesh(patch(28, 10, (u, v, o) => S0(u * TAU, v, o)), mat);
    const ball = (r, mat, x = 0, y = 0, z = 0) => new THREE.Mesh(new THREE.SphereGeometry(r * T, 28, 18).translate(x, y, z), mat);

    // The helmet. Not a ball: a helmet's shape, a jaw that runs out to the cheek, sides
    // that stand upright, a crown that turns over quickly, and squarer than round seen
    // from above (the headphones are cut to it, below). Its shell is the suit's teal,
    // closed underneath, a steel ring where the neck goes in. Its face is a friendly
    // one: a wide visor of dark glass, round-cornered, set back in a frame of pale gold
    // that stands proud of the shell; behind the glass two eyes of light, tall and
    // round, soft at the edges (what they do is the face's: see the visor, below), and
    // the glow they throw on the dark round them; the glass itself only as what it
    // mirrors, so the eyes are seen to lie behind it. No brow, no mouth: nothing to
    // frown with. On the shell, plate over plate: a ridge over the crown, a band round
    // the jaw, one round the nape, a plate at each temple. No ears: the headphones sit
    // on its sides.
    const hb = headBone ? boxOf('Head') : null;
    if (hb) {
      // (the old head was a wide flat box: this is narrower than that, its crown where
      // the old one was, its chin clear of the collar, a neck's length over it)
      const y0 = S.head.chin * T, w = S.head.w * T, h = hb.max.y - y0, d = S.head.d * T;
      // (its outline, up it: shut underneath, a chin, a jaw that runs out to the cheek,
      // sides that stand upright from there to the temple, a crown that turns over quickly)
      const R = radius([[0.001, 0], [0.34, 0.006], [0.52, 0.03], [0.8, 0.13], [0.95, 0.26], [1, 0.38], [1, 0.56], [0.985, 0.7], [0.92, 0.82], [0.76, 0.915], [0.5, 0.972], [0.001, 1]]);
      // (and its plan, seen from above: squarer than a circle, a flat face and flat
      // sides with round corners between)
      const SQ = 0.7, sq = (x) => Math.sign(x) * Math.pow(Math.abs(x), SQ);
      // (a place on it: so far round from the front, so high)
      const skin = (phi, y, out) => {
        const r = R(y), jaw = 0.88 + 0.12 * smooth(clamp01(y / 0.3)), c = Math.cos(phi);
        return out.set(r * sq(Math.sin(phi)) * (w / 2) * jaw, y * h, r * sq(c) * (d / 2) * (c > 0 ? 0.94 : 1));
      };
      // (which way it faces at a place on it, or just off it: worked out from its shape, so
      // what runs down the glass runs straight, whatever it is cut into)
      const skinN = (x, y, z, out) => {
        const e = 0.004, v = clamp(y / h, 0.01, 0.99), pw = 2 / SQ;
        const A = (q) => R(q) * (w / 2) * (0.88 + 0.12 * smooth(clamp01(q / 0.3))), B = (q) => R(q) * (d / 2) * (z > 0 ? 0.94 : 1);
        const a = A(v), b = B(v), qx = Math.abs(x / a), qz = Math.abs(z / b), k = Math.pow(Math.pow(qx, pw) + Math.pow(qz, pw), -1 / pw);
        const X = qx * k, Z = qz * k, da = (A(v + e) - A(v - e)) / (2 * e * h) / a, db = (B(v + e) - B(v - e)) / (2 * e * h) / b;
        return out.set(Math.sign(x) * Math.pow(X, pw - 1) / a, -(Math.pow(X, pw) * da + Math.pow(Z, pw) * db), Math.sign(z) * Math.pow(Z, pw - 1) / b).normalize();
      };
      const trueN = (geo) => {
        const P = geo.attributes.position, N = geo.attributes.normal, o = new THREE.Vector3();
        for (let i = 0; i < P.count; i++) { skinN(P.getX(i), P.getY(i), P.getZ(i), o); N.setXYZ(i, o.x, o.y, o.z); }
        return geo;
      };
      const g = new THREE.Group(), mid = new THREE.Vector3(0, h * 0.5, 0), n = new THREE.Vector3();
      g.position.set((hb.min.x + hb.max.x) / 2, y0, (hb.min.z + hb.max.z) / 2);
      visor.shell = new THREE.Mesh(patch(72, 48, (u, v, o) => skin((u * 2 - 1) * Math.PI, v, o)), suit); // (what the headphones are cut to)
      visor.shell.userData.own = true;
      g.add(visor.shell);
      g.add(new THREE.Mesh(new THREE.TorusGeometry(0.062 * T, 0.011 * T, 10, 40).rotateX(Math.PI / 2).translate(0, 0.004 * T, 0), steel)); // (the ring round the neck)
      const P = (nu, nv, at, t, mat, opt) => plate(nu, nv, at, t * T, 0.011 * T, mat, { inside: mid, gap: 0.006 * T, ...opt });
      // (a piece of it stood so far off the shell, with its own u and v where something is drawn on it)
      const off = (nu, nv, at, lift, uvOf) => {
        const geo = patch(nu, nv, (u, v, o) => { outOf(at, u, v, mid, n); return at(u, v, o).addScaledVector(n, lift * T); });
        if (uvOf) {
          const uv = new Float32Array((nu + 1) * (nv + 1) * 2);
          for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) uv.set(uvOf(i / nu, j / nv), (j * (nu + 1) + i) * 2);
          geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        }
        return geo;
      };
      // The face. Outlines on the helmet about the middle of the face: so far across
      // (round it, rad) and so far up (of its height), with corners so round (2: an
      // oval; more: squarer). ring: how far out the outline is, that way round.
      const FY = 0.46, ring = (A, B, sqr, a) => 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)) / A, sqr) + Math.pow(Math.abs(Math.sin(a)) / B, sqr), 1 / sqr);
      const disc = (A, B, sqr, cx = 0) => (u, v, o) => { const a = u * TAU, r = ring(A, B, sqr, a) * v; return skin(cx + r * Math.cos(a), FY + r * Math.sin(a), o); };
      const round2 = (u, v) => [0.5 + 0.5 * v * Math.cos(u * TAU), 0.5 + 0.5 * v * Math.sin(u * TAU)];
      const VIS = [0.88, 0.19, 4], RIM = [1.06, 0.262, 4];
      // (the frame: a band of gold from the visor's outline out to its own, a rim inside and out)
      g.add(P(96, 5, (u, v, o) => { const a = u * TAU, r = ring(...VIS, a) + (ring(...RIM, a) - ring(...VIS, a)) * v; return skin(r * Math.cos(a), FY + r * Math.sin(a), o); }, 0.015, gold, { wrap: true }));
      g.add(new THREE.Mesh(off(64, 6, disc(VIS[0] * 1.05, VIS[1] * 1.08, 4), 0.002), dark)); // (the dark behind the glass)
      const glass = abyssalize(new THREE.MeshPhysicalMaterial({ name: 'Lens', color: 0x000000, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.7, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), shared);
      glass.userData.uRimK.value = 0.25;
      glass.userData.uEnvK.value = 0.34; // (seen through, not looked at: the eyes come first)
      glass.userData.uEnvTop.value = 0.06;
      const pane = new THREE.Mesh(trueN(off(96, 18, disc(VIS[0] * 1.03, VIS[1] * 1.05, 4), 0.0095)), glass);
      pane.userData.own = true;
      pane.renderOrder = 2;
      g.add(pane);
      // (the eyes: tall, round, apart; brightest in the middle, ruled across with fine
      // lines, like a lamp behind a grille; and each one's glow on the dark round it)
      const eyeM = look('Eye');
      eyeM.emissiveMap = (() => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 64;
        const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 4, 32, 32, 32);
        [[0, 1], [0.55, 0.86], [0.85, 0.55], [1, 0.2]].forEach(([at, k]) => gr.addColorStop(at, `rgb(${255 * k},${255 * k},${255 * k})`));
        x.fillStyle = gr;
        x.fillRect(0, 0, 64, 64);
        x.fillStyle = 'rgba(0,0,0,0.22)';
        for (let i = 3; i < 64; i += 5) x.fillRect(0, i, 64, 1.5);
        const t = new THREE.CanvasTexture(cv);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      })();
      const glowM = abyssalize(new THREE.MeshBasicMaterial({ name: 'EyeGlow', color: 0x63e6d2, map: glowTex, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), shared);
      const EYE = [0.1, 0.112, 2.4], APART = 0.215;
      for (const side of [-1, 1]) {
        const glow = new THREE.Mesh(off(24, 4, disc(EYE[0] * 2.3, EYE[1] * 1.7, 2, side * APART), 0.0032, round2), glowM);
        const eye = new THREE.Mesh(off(32, 5, disc(...EYE, side * APART), 0.0042, round2), eyeM);
        glow.userData.own = eye.userData.own = true;
        glow.renderOrder = 1;
        g.add(glow, eye);
        visor.eyes.push(eye);
      }
      visor.glow = glowM;
      // (over the eyes: the glass itself, a lens while it throws his video into the air. Its
      // look is avatar-holo.js's, given to it with that: see cine)
      const beamer = new THREE.Mesh(off(48, 12, disc(VIS[0] * 1.03, VIS[1] * 1.05, 4), 0.0065), new THREE.MeshBasicMaterial({ name: 'Lens' }));
      beamer.userData.own = true;
      beamer.renderOrder = 1;
      beamer.visible = false;
      g.add(beamer);
      visor.beamer = beamer;
      visor.pane = { x: 0.833 * w * 0.5, y: VIS[1] * h, mid: FY * h, z: d * 0.44 };
      // (the ridge over the crown: from over the frame, widening over the top and down
      // the back. So wide, whatever the helmet is there: at the very top, all of it)
      const xw = (v) => w * (0.1 + 0.07 * smooth(clamp01(v / 0.3))) * (1 - 0.25 * smooth(clamp01((v - 0.75) / 0.25)));
      const cy = (v) => Math.min(v > 0.5 ? 1 - (v - 0.5) * 1.3 : 0.75 + v * 0.5, 0.9995);
      const ca = (v) => Math.asin(Math.pow(Math.min(1, xw(v) / Math.max(1e-9, R(cy(v)) * (w / 2))), 1 / SQ));
      g.add(P(10, 48, (u, v, o) => skin(v > 0.5 ? Math.PI - (u * 2 - 1) * ca(v) : (u * 2 - 1) * ca(v), cy(v), o), 0.012, suit, { gap: 0, solid: (u, v) => ca(v) > 1.45 }));
      g.add(P(56, 6, (u, v, o) => skin((u * 2 - 1) * 1.94, 0.04 + 0.15 * v, o), 0.011, suit)); // (the band round the jaw)
      g.add(P(24, 6, (u, v, o) => skin(Math.PI + (u * 2 - 1) * 1.14, 0.04 + 0.17 * v, o), 0.009, suit)); // (the nape's)
      // (the helmet's side as a plate lies on it, about where an ear would be: by how
      // far fore or aft of its widest, and how high. And the outline of a cup of the
      // headphones there, MODEL.phones': how far out it is, that way round)
      const EAR = MODEL.phones, hw = w / 2;
      const flank = (side, z, y, o) => {
        const v = clamp01(y / h), s = clamp(z / (R(v) * (d / 2) * (z > 0 ? 0.94 : 1)), -1, 1);
        return skin(side * Math.acos(Math.sign(s) * Math.pow(Math.abs(s), 1 / SQ)), v, o);
      };
      const cupR = (a) => ring(EAR.cup[0] * hw, EAR.cup[1] * hw, EAR.cup[2], a);
      // (a temple's plate: the seat of a cup, cut to the cup's own outline and a little
      // wider, so that a cup on it has a rim of it all round, and without one the helmet
      // has there the shape of what it wears)
      for (const side of [-1, 1]) g.add(P(56, 8, (u, v, o) => { const a = u * TAU, r = cupR(a) * EAR.seat * v; return flank(side, r * Math.cos(a), EAR.ear * h + r * Math.sin(a), o); }, 0.008, suit, { wrap: true, keep: 'b' }));
      // (and on it, where a cup would close over them: a ring of gold let into it, and in
      // the middle a point of light, the suit's own)
      for (const side of [-1, 1]) {
        const at = (r0, r1) => (u, v, o) => { const a = u * TAU, r = cupR(a) * (r0 + (r1 - r0) * v); return flank(side, r * Math.cos(a), EAR.ear * h + r * Math.sin(a), o); };
        g.add(P(48, 3, at(0.66, 0.8), 0.0035, gold, { wrap: true, base: 0.008 * T, gap: 0 }));
        g.add(P(40, 3, at(0.26, 0.4), 0.0035, steel, { wrap: true, base: 0.008 * T, gap: 0 }));
        g.add(P(32, 3, at(0, 0.22), 0.002, line, { wrap: true, keep: 'b', base: 0.008 * T, gap: 0 }));
      }
      // (the jaw's vents: three slots a side, the dark showing through)
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) g.add(P(6, 4, (u, v, o) => skin(side * (1.32 + i * 0.13 + 0.055 * u + 0.05 * v), 0.085 + 0.06 * v, o), 0.0012, under, { base: 0.0112 * T, gap: 0 }));
      // A cup of the headphones (what they do, and their looks, are theirs: see "The
      // headphones"). Made here because it is made of the helmet: cut to its side, where
      // an ear would be, on the temple's plate, which has its outline, and built the way the suit is, plate
      // on plate: a cushion, dark and matte, lying on the helmet; on that the cup's
      // shell, a plate of the suit's own metal, its rim chamfered; on its face the ring
      // that glows with the music, and in the middle of that a boss of the faceplate's gold.
      // C: MODEL.phones; M: their looks; at0: the cup's own frame, in the helmet's (its
      // middle: how high, how far fore or aft).
      visor.cup = (side, C, M, at0) => {
        const in0 = mid.clone().sub(at0), c = new THREE.Group();
        // (a layer of it: from so far out of the cup's outline to so far, 0 its middle;
        // so thick, its rim so wide, standing so far off the helmet)
        const lay = (r0, r1, t, edge, base, mat) => plate(56, r0 ? 3 : 8, (u, v, o) => {
          const a = u * TAU, r = cupR(a) * (r0 + (r1 - r0) * v);
          return flank(side, at0.z + r * Math.cos(a), at0.y + r * Math.sin(a), o).sub(at0);
        }, t * hw, edge * hw, mat, { wrap: true, inside: in0, base: base * hw, keep: r0 ? '' : 'b' });
        const top = C.pad[1] + C.shell;
        c.add(lay(0, C.pad[0], C.pad[1], 0.03, 0, M.pad));
        c.add(lay(0, 1, C.shell, 0.06, C.pad[1], M.shell));
        c.add(lay(C.ring[0], C.ring[1], 0.012, 0.01, top, M.glow));
        c.add(lay(0, C.hub, 0.022, 0.02, top, M.trim));
        return fuse(c);
      };
      Object.assign(visor, { mat: eyeM, y0: h * FY, helm: g, stock: [stock(g)] });
      // (for what grows on it, see evolve: whether a place is in it)
      frames.dome = { g, h, has: (x, y, z) => {
        const v = y / h;
        if (v <= 0 || v >= 1) return false;
        const r = R(v), A = r * (w / 2) * (0.88 + 0.12 * smooth(clamp01(v / 0.3))), B = r * (d / 2) * (z > 0 ? 0.94 : 1);
        return Math.pow(Math.abs(x) / A, 2 / SQ) + Math.pow(Math.abs(z) / B, 2 / SQ) < 1;
      } };
      hang(headBone, fuse(g));
    }

    // The body: small and slim (slimmer than the model's: see slim), broadest at the
    // chest and drawn in to the waist. Under all of it the dark under-suit; on that, a
    // plate on each side of the chest and between them, over their edges, the sternum
    // plate, the thickest, and in the middle of that the core: in a well countersunk in
    // the plate (so the core is in the armor, not on it); a back plate (its spine is
    // on that); under the chest two lames round the waist, the upper over the lower, a
    // gold plate on each flank; then the under-suit, bare, and a plate round the hips;
    // a collar under the helmet's chin.
    const tb = slim(boxOf('Torso')), body = bonesByName.Torso_1 || bonesByName.Torso || rigBody;
    if (tb && body) {
      const w = tb.max.x - tb.min.x, h = tb.max.y - tb.min.y, d0 = tb.max.z - tb.min.z, d = d0 * (1 + S.chest);
      const TR = radius([[0.001, 0], [0.6, 0.015], [0.8, 0.08], [0.72, 0.24], [0.78, 0.36], [0.96, 0.52], [1, 0.66], [0.99, 0.82], [0.8, 0.95], [0.45, 1]]);
      const K = 0.92, STERN = 0.019; // (the under-suit, to the body's size; the sternum plate's thickness: the core is sunk in that)
      const skin = (phi, v, o) => { const r = TR(v) * K; return o.set(r * Math.sin(phi) * (w / 2), v * h, r * Math.cos(phi) * (d / 2)); };
      const g = new THREE.Group();
      g.position.set((tb.min.x + tb.max.x) / 2, tb.min.y, (tb.min.z + tb.max.z) / 2 + (d0 * S.chest) / 2);
      g.add(new THREE.Mesh(patch(64, 36, (u, v, o) => skin((u * 2 - 1) * Math.PI, v, o)), under));
      const P = (nu, nv, at, t, mat, opt) => plate(nu, nv, at, t * T, EDGE, mat, { inside: axis, gap: 0.005 * T, ...opt });
      const dip = (phi) => 0.04 * (1 - smooth(clamp01(Math.abs(phi) / 1.3))); // (a chevron: lowest in the middle)
      [[0.32, 0.43, 0.0095], [0.24, 0.34, 0.0075]].forEach(([a, b, t]) =>
        g.add(P(48, 5, (u, v, o) => { const phi = (u * 2 - 1) * Math.PI; return skin(phi, a + (b - a) * v - dip(phi), o); }, t, suit, { wrap: true }))); // (the lames)
      g.add(P(48, 5, (u, v, o) => skin((u * 2 - 1) * Math.PI, 0.03 + 0.12 * v, o), 0.009, suit, { wrap: true })); // (the plate round the hips: between it and the lames, the under-suit, bare)
      for (const side of [-1, 1]) g.add(P(12, 6, (u, v, o) => skin(side * (1.05 + 0.7 * u), 0.33 + 0.14 * v, o), 0.004, gold, { base: 0.0095 * T, gap: 0 })); // (a flank's)
      const low = (phi) => 0.42 + 0.08 * smooth(clamp01(Math.abs(phi) / 1.25));
      for (const side of [-1, 1]) g.add(P(24, 16, (u, v, o) => { const phi = side * (0.34 + 0.94 * u), lo = low(phi); return skin(phi, lo + (0.965 - lo) * v, o); }, 0.01, suit)); // (a side of the chest)
      // (the core's place on the chest: the sternum plate's face there, its middle, and
      // which way it faces: it is not flat, and it leans back toward the waist)
      const yc = S.core[0] * h, Rc = S.core[1] * w, OUT = 1.4, bp = new THREE.Vector3(), bn = new THREE.Vector3(), top = new THREE.Vector3();
      const face = (x, y, o) => { const v = y / h, r = TR(v) * K * (w / 2); return skin(Math.asin(clamp(x / r, -1, 1)), v, o).setZ(o.z + STERN * T); };
      const mid = face(0, yc, new THREE.Vector3()), nrm = new THREE.Vector3(), rim = [];
      for (let i = 0; i < 48; i++) rim.push(face(Rc * Math.cos((i / 48) * TAU), yc + Rc * Math.sin((i / 48) * TAU), new THREE.Vector3()).sub(mid));
      for (let i = 0; i < 48; i++) nrm.add(top.crossVectors(rim[i], rim[(i + 1) % 48]));
      nrm.normalize();
      if (nrm.z < 0) nrm.negate();
      // (the sternum plate: a keystone, widest at the top, wide enough at the core to
      // carry its well. Sunk to nothing where the well is cut in it: by how far its own
      // face is from the well's axis, so that it is whole again where the well's rim lands)
      const stern = (u, v, o) => skin((u * 2 - 1) * (0.52 + 0.2 * v), 0.34 + 0.625 * v, o);
      const sternP = P(64, 68, stern, STERN, suit, { swell: (u, v) => {
        outOf(stern, u, v, axis, bn);
        stern(u, v, bp).addScaledVector(bn, STERN * T).sub(mid);
        return -0.2 + 1.2 * smooth(clamp01((bp.addScaledVector(nrm, -bp.dot(nrm)).length() / Rc - 1) / (OUT - 1)));
      } });
      g.add(sternP);
      g.add(P(40, 14, (u, v, o) => skin(Math.PI + (u * 2 - 1) * 1.8, 0.42 + 0.545 * v, o), 0.01, suit)); // (the back plate)
      g.add(P(48, 3, (u, v, o) => skin(u * TAU, 0.9 + 0.1 * v, o), 0.014, suit, { wrap: true, gap: 0 })); // (the collar)
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.048 * T, 0.054 * T, 0.075 * T, 28).translate(0, h + 0.022 * T, 0), under)); // (the neck: from in the collar up into the helmet, the under-suit, bare)
      // The core's housing. The core is IN the sternum plate: a well countersunk in it,
      // nothing standing above the plate and no other metal round it. From the plate's
      // face a chamfer down and in to the well's mouth, a flat seat round the mouth, and
      // a short wall down to the floor, just over the under-suit: the core lies on that.
      // The plate is not flat, and it leans back toward the waist: the well is sunk
      // square to the plate where the core is (its mouth one flat ring, under the
      // plate's face all round), and the core lies square to that.
      if (chest.group) {
        const c = chest.group, ray = new THREE.Raycaster();
        // (how far out of the plate's face, along that: the floor, and the seat over it)
        const floor = (0.003 - STERN) * T, seat = Math.max(floor + 0.002 * T, Math.min(...rim.map((q) => q.dot(nrm))) - 0.004 * T);
        const e1 = new THREE.Vector3(1, 0, 0).addScaledVector(nrm, -nrm.x).normalize(), e2 = new THREE.Vector3().crossVectors(nrm, e1);
        // (its rings, from the foot of the wall out: how far out, in the core's radius,
        // and how far out of the face; the last, on the plate itself)
        const rings = [[0.9, floor], [0.94, seat], [1, seat], [OUT, null]], N = 96, pos = [], idx = [];
        rings.forEach(([rho, hgt], j) => {
          for (let i = 0; i <= N; i++) {
            const a = (i / N) * TAU;
            top.copy(mid).addScaledVector(e1, Rc * rho * Math.cos(a)).addScaledVector(e2, Rc * rho * Math.sin(a));
            if (hgt === null) { // (dropped on to the plate itself, as it was built)
              ray.set(top.addScaledVector(nrm, 0.05 * T), bn.copy(nrm).negate());
              const hit = ray.intersectObject(sternP.children[0], false)[0];
              (hit ? top.copy(hit.point) : face(top.x, top.y, top)).addScaledVector(nrm, 0.0014 * T);
            } else top.addScaledVector(nrm, hgt);
            pos.push(top.x, top.y, top.z);
            if (i < N && j < rings.length - 1) { const q = j * (N + 1) + i; idx.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); }
          }
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
        geo.setIndex(idx);
        g.add(new THREE.Mesh(crisp(geo), suit));
        // (and the core itself, down in it: its face on the well's floor)
        model.attach(c);
        c.position.copy(g.position).add(mid).addScaledVector(nrm, floor);
        c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm);
        c.userData.lens.position.z = seat - floor;
        c.userData.halo.position.z = 0.003 * T - floor;
        c.userData.face = -floor; // (how far over its floor the plate is: avatar-nova.js)
        // Its bezel: a stepped wall of steel down in the well, a lip of steel over the edge of
        // it with a line of gold let in, and a shoulder of the suit's own from there down on to
        // the plate; three clamps that hold it, a bolt through each; and between them three
        // arcs of light. (What it finds for its chest later on is set over this, and hides it.)
        const bz = new THREE.Group(), z1 = -floor / Rc, small = matchMedia('(pointer: coarse)').matches, arcs = look('Line');
        const hoop = (pts, mat) => { const m = turned(pts.map(([r, y]) => [r * Rc, y * Rc]), mat, small ? 44 : 80); m.rotation.x = Math.PI / 2; bz.add(m); };
        const sector = (r0, r1, half, depth, bevel, mat, at, z) => { const s = new THREE.Shape(); s.absarc(0, 0, Rc * r1, -half, half, false); s.absarc(0, 0, Rc * r0, half, -half, true); const m = new THREE.Mesh(crisp(new THREE.ExtrudeGeometry(s, { depth: depth * Rc, bevelEnabled: true, bevelThickness: bevel * Rc, bevelSize: bevel * Rc, bevelSegments: 2, curveSegments: small ? 6 : 14 })), mat); m.rotation.z = at; m.position.z = z * Rc; bz.add(m); };
        const steel = look('Steel'), dark = look('Under'), gold1 = look('Gold');
        hoop([[0.90, 0.02], [0.90, z1 - 0.16], [0.93, z1 - 0.13], [0.97, z1 - 0.13], [0.97, z1 - 0.03], [1.00, z1], [1.03, z1]], dark);
        hoop([[1.02, z1 - 0.10], [1.02, z1 + 0.07], [1.06, z1 + 0.12], [1.14, z1 + 0.12], [1.17, z1 + 0.09], [1.17, z1 - 0.2]], steel);
        hoop([[1.17, z1 - 0.2], [1.17, z1 + 0.105], [1.225, z1 + 0.105], [1.225, z1 - 0.2]], gold1);
        hoop([[1.225, z1 - 0.2], [1.225, z1 + 0.02], [1.40, z1 + 0.02], [1.40, z1 + 0.07], [1.43, z1 + 0.10], [1.50, z1 + 0.08], [1.60, z1 - 0.03], [1.63, z1 - 0.7]], suit);
        for (let i = 0; i < 3; i++) {
          const a1 = Math.PI / 2 + (i / 3) * TAU;
          sector(1.13, 1.54, 0.17, 0.12, 0.035, suit, a1, z1 - 0.01);
          sector(1.18, 1.27, 0.12, 0.02, 0.012, gold1, a1, z1 + 0.145);
          const nut = new THREE.Mesh(crisp(new THREE.CylinderGeometry(0.062 * Rc, 0.070 * Rc, 0.06 * Rc, 6).rotateX(Math.PI / 2)), steel);
          nut.position.set(1.40 * Rc * Math.cos(a1), 1.40 * Rc * Math.sin(a1), (z1 + 0.165) * Rc);
          bz.add(nut);
          sector(1.275, 1.355, 0.68, 0.035, 0.012, arcs, a1 + Math.PI / 3, z1 + 0.012);
        }
        for (let i = 0; i < 20; i++) sector(0.88, 0.955, 0.055, 0.02, 0.01, steel, (i / 20) * TAU, z1 - 0.13); // (the teeth in its throat)
        c.add(fuse(bz));
        bz.traverse((o) => { o.frustumCulled = false; });
        Object.assign(chest, { bezel: bz, arcs, over: 0 });
        body.attach(c);
      }
      if (visor.stock) visor.stock.push(stock(g));
      visor.trunk = hang(body, fuse(g));
      frames.hips = { g, skin };
    }

    // The legs. A thigh: plates of the suit's teal over the under-suit, a strip of gold
    // down its outer side, a cap over the hip. A dark knee, a cop over the front of it. And a boot,
    // which is the whole lower leg, from the knee to the ground, in tiers: a slim shin,
    // a guard down the front of it and a plate down the calf, a gold band round the
    // ankle, and under that the bell of the boot, standing well out from the shin on a
    // flat shelf and wider still to the ground, on a flat steel sole: that is what it flies
    // on, and comes apart to do it (avatar-boots.js). There is no foot on the end of it
    // (the old foot is hidden with the rest: the boot stands where its sole stood).
    const bells = [];
    legs.forEach((leg) => {
      const F = stand(leg.lower, leg.upper), g = F.g;
      const TH = round(F.L, (y) => (S.thigh[0] + (S.thigh[1] - S.thigh[0]) * y) * T);
      g.add(tube(TH, under), ball(S.thigh[1] * 0.96, under, 0, F.L, 0));
      // (in plates, the under-suit in the seams between: one round the front, from the
      // inside of the leg to its outer side; one behind; and down the outer side between
      // them a strip of gold, lower than they are)
      const ot = F.toward(leg.side, 0, 0);
      g.add(shield(TH, ot - leg.side * 1.7, () => 1.15, 0.1, 0.97, 0.009, suit));
      g.add(shield(TH, ot + leg.side * 1.5, () => 0.95, 0.12, 0.95, 0.009, suit));
      g.add(shield(TH, ot, (v) => 0.44 - 0.06 * v, 0.14, 0.9, 0.0055, gold));
      // (and over the hip, a cap: a piece of a ball, tipped out)
      const hip = new THREE.Group(), hr = S.thigh[1] * 1.0 * T, ho = new THREE.Vector3(leg.side, 0, 0).applyQuaternion(g.quaternion.clone().invert());
      hip.position.set(0, F.L, 0);
      hip.quaternion.setFromUnitVectors(UP, UP.clone().addScaledVector(ho, 0.9).normalize());
      hip.add(plate(28, 8, (u, v, o) => o.set(hr * Math.sin(1.25 * v) * Math.cos(u * TAU), hr * Math.cos(1.25 * v), hr * Math.sin(1.25 * v) * Math.sin(u * TAU)), 0.009 * T, EDGE, suit, { wrap: true, keep: 'b' }));
      g.add(hip);
      hang(leg.upper, fuse(g));
      const B = stand(leg.end, leg.lower), b = B.g, L = B.L, [rk, rs, rf] = S.boot.map((r) => r * T), SK = 0.0075;
      const SH = round(L, (y) => rs - SK * T - (rs - rk) * smooth(clamp01((y - 0.55) / 0.45))); // (the shin, under its plates)
      b.add(new THREE.Mesh(patch(28, 10, (u, v, o) => SH(u * TAU, 0.25 + 0.75 * v, o)), under), ball(S.thigh[0] * 0.98, under, 0, L, 0)); // (and the knee)
      b.add(band(SH, 0.3, 0.93, SK, suit));
      b.add(band(SH, 0.36, 0.5, 0.0075, suit, { base: SK * T })); // (the ankle's collar: the tier between the shin and the bell)
      b.add(band(SH, 0.505, 0.522, 0.0045, line, { base: SK * T })); // (a hairline of light over the ankle's collar)
      b.add(shield(SH, 0, (v) => 0.95 - 0.3 * v, 0.53, 0.94, 0.01, suit, { base: SK * T, gap: 0.004 * T }));
      b.add(shield(SH, Math.PI, (v) => 0.8 - 0.1 * v, 0.5, 0.9, 0.007, suit, { base: SK * T }));
      // (the cop over the knee: a piece of a ball round it, in front)
      const kc = new THREE.Vector3(0, L, 0), rc = S.thigh[0] * 1.12 * T;
      b.add(plate(14, 10, (u, v, o) => { const e = -0.6 + 1.35 * v, a = (u * 2 - 1) * (1 - 0.3 * v); return o.set(rc * Math.cos(e) * Math.sin(a), L + rc * 1.15 * Math.sin(e), rc * Math.cos(e) * Math.cos(a)); }, 0.012 * T, EDGE, suit, { inside: kc }));
      // (the bell and the sole stand level, whichever way the shin leans over them, and
      // it leans: they are turned back upright about where the shin meets the shelf, and
      // set down on the floor the old sole stood on)
      const up = UP.clone().applyQuaternion(b.quaternion.clone().invert()), hS = L * 0.375, ground = soles.length ? soleY() : V(leg.end).y, foot = new THREE.Group();
      foot.quaternion.copy(b.quaternion).invert();
      foot.position.set(0, (hS - (V(leg.end).y - ground)) / up.y, 0).addScaledVector(up, -hS);
      b.add(foot);
      hang(leg.lower, fuse(b));
      frames.boots.push({ g: b, L, R: SH, bell: rf, side: leg.side, out: B.toward(leg.side, 0, 0), back: B.toward(0, 0, -1) });
      bells.push({ foot, L, rs, rf, side: leg.side });
    });
    if (jet.burn && bells.length) {
      jet.boots = makeBoots({ T, plate, turned, look, root, low: mqDock.matches, burn: jet.burn, halo: jet.halo, legs: bells });
      jet.nozzles = jet.boots.mouths;
    }
    // The arms. A pauldron over each shoulder, in two layers: a cap, and under its edge
    // a second lame (they ride on the upper arm: its top is always capped). The upper
    // arm a sleeve of gold. A dark elbow. And a gauntlet, which is the forearm: heavy,
    // and heavier toward the wrist; a thick cuff at the end of it, a gold band above
    // that, a long plate down its back from over the elbow; the hand out of its end.
    arms.forEach((arm, i) => {
      // (the left arm goes behind the contact card, the right behind a case's X: so do their shells)
      const side = armSide[i], mine = (name) => { const m = look(name); m.userData[side > 0 ? 'uClip' : 'uArm'].value = 1; return m; };
      const mSuit = mine('Suit'), mGold = mine('Gold'), mUnder = mine('Under');
      const U = stand(arm[1], arm[0]), g = U.g;
      const UA = round(U.L, (y) => (S.arm - 0.008 + 0.003 * y) * T);
      g.add(tube(UA, mUnder), ball(S.arm - 0.003, mUnder));
      g.add(band(UA, 0.14, 0.88, 0.008, mGold));
      // (the pauldron: on the shoulder, set a little out from it and tipped out; flatter than a ball)
      const pg = new THREE.Group(), out = new THREE.Vector3(side, 0, 0).applyQuaternion(g.quaternion.clone().invert());
      pg.position.set(0, U.L - 0.006 * T, 0).addScaledVector(out, 0.014 * T);
      pg.quaternion.setFromUnitVectors(UP, UP.clone().addScaledVector(out, 0.47).normalize());
      const ell = (rx, ry, rz) => (th, az, o) => o.set(rx * T * Math.sin(th) * Math.cos(az), ry * T * Math.cos(th), rz * T * Math.sin(th) * Math.sin(az));
      const E1 = ell(S.pad * 0.92, S.pad * 0.66, S.pad), E2 = ell(S.pad * 0.84, S.pad * 0.7, S.pad * 0.92);
      pg.add(ball(S.pad * 0.5, under));
      pg.add(plate(36, 8, (u, v, o) => E2(1.0 + 0.95 * v, u * TAU, o), 0.008 * T, EDGE, suit, { wrap: true }));
      pg.add(plate(36, 12, (u, v, o) => E1(1.4 * v, u * TAU, o), 0.012 * T, 0.01 * T, suit, { wrap: true, keep: 'b' }));
      g.add(pg);
      hang(arm[0], fuse(g));
      frames.pads.push({ g: pg, arm: side, side, r: [S.pad * 0.92 * T, S.pad * 0.66 * T, S.pad * T], out: out.clone().applyQuaternion(pg.quaternion.clone().invert()) });
      // (the gauntlet is built at the model's forearm, which is then shortened, and it
      // with it: its sizes here are made up for that)
      const F = stand(arm[2], arm[1]), f = F.g, s = 1 / S.reach;
      const FA = round(F.L, (y) => (S.fore[0] + (S.fore[1] - S.fore[0]) * Math.pow(Math.max(0, 1 - y), 1.3)) * T * s);
      f.add(tube(FA, mUnder));
      f.add(band(FA, 0.14, 0.97, 0.009 * s, mSuit));
      f.add(band(FA, 0.14, 0.42, 0.009 * s, mSuit, { base: 0.009 * s * T }));
      f.add(band(FA, 0.4, 0.475, 0.006 * s, mGold, { base: 0.009 * s * T }));
      f.add(band(FA, 0.265, 0.285, 0.0025 * s, mine('Line'), { base: 0.018 * s * T })); // (a hairline of light round the cuff)
      f.add(shield(FA, F.toward(side, 0.35, -0.2), (v) => 1.0 - 0.4 * v, 0.46, 1.05, 0.011 * s, mSuit, { base: 0.009 * s * T, gap: 0.004 * s * T, dark: mUnder }));
      f.add(new THREE.Mesh(new THREE.CircleGeometry(FA(0, 0.15, new THREE.Vector3()).z, 28).rotateX(Math.PI / 2).translate(0, F.L * 0.15, 0), mUnder)); // (the dark in the cuff's mouth, round the wrist)
      hang(arm[1], fuse(f));
      frames.fores.push({ g: f, i, arm: side, side, L: F.L, R: FA, s, out: F.toward(side, 0.35, -0.2) });
    });
    for (const o of meshes) if (!o.isSkinnedMesh) o.visible = false;
    // Its arms. The model's forearms are great faceted gauntlets as long as its legs:
    // those are not drawn (the suit's cuffs are there instead: only the hands show, out
    // of their ends), and the forearm bones are shortened, hands and cuffs with them,
    // the hands then made up again, so that the arms are a chibi's: down to the hip.
    for (const o of meshes) if (o.isSkinnedMesh) o.material.userData.uSkip.value.set(...arms.map((arm) => o.skeleton.bones.indexOf(arm[1])), -1, -1);
    for (const o of meshes) if (o.isSkinnedMesh) o.material.color.setHex(MODEL.palette.Suit.color); // (gloves: the fingers in the suit's teal, like the gauntlet they come out of)
    for (const arm of arms) {
      arm[1].scale.multiplyScalar(S.reach);
      const wrist = arm[2].position.clone();
      for (const b of arm[1].children) if (b.isBone) {
        b.scale.multiplyScalar(S.hand);
        b.position.sub(wrist).multiplyScalar(S.hand).add(wrist); // (and what is not at the wrist, the thumb's root, as far from it as the bigger hand puts it)
      }
    }
    model.updateMatrixWorld(true);
    // The hands. The model's were cut in a dozen flat facets: these are the suit's, on
    // the same bones, so every grip and gesture it had is theirs. A palm like a pebble,
    // plated on the back; three fingers and a thumb, each two segments of armor over a
    // dark joint, the last one rounded off; a cap over each knuckle.
    // (same rules for what passes behind the card and the X as the old ones: see uFing)
    arms.forEach((arm, i) => {
      const Hd = hands[i];
      if (!Hd) return;
      const left = armSide[i] > 0;
      const mine = (name, finger) => { const m = look(name); m.userData[left ? 'uClip' : 'uArm'].value = 1; m.userData.uAsF.value = finger ? 1 : 0; visor.hands[i].push(m); return m; };
      const set = (finger) => ({ suit: mine('Suit', finger), under: mine('Under', finger) });
      const palmM = set(false), fingM = set(!left), thumbM = set(left);
      const knuckles = Hd.fingers.map((c) => V(c[1])), W = V(arm[2]);
      const mid = knuckles[1], along = mid.clone().sub(W), Lp = along.length();
      along.normalize();
      const across = knuckles[knuckles.length - 1].clone().sub(knuckles[0]), span = across.length();
      across.addScaledVector(along, -across.dot(along)).normalize();
      const face = new THREE.Vector3().crossVectors(across, along).normalize();
      // (the way the palm faces: the way a finger curls)
      const curl = V(Hd.fingers[1][2]).sub(mid);
      if (face.dot(curl.addScaledVector(along, -curl.dot(along))) < 0) face.negate();
      const rf = Math.min(0.5 * span / Math.max(1, knuckles.length - 1), 0.02 * T) * 0.97;
      const segment = (from, to, tipped, M, r) => {
        const A = V(from), B = to.isVector3 ? to : V(to), g = new THREE.Group(), L = A.distanceTo(B);
        g.position.copy(A);
        g.quaternion.setFromUnitVectors(UP, B.clone().sub(A).normalize());
        g.add(ball((r * 0.86) / T, M.under));
        const e = Math.min(r * 0.5, L * 0.2);
        const out = tipped
          ? [[r * 0.8, L * 0.1], [r * 0.98, L * 0.1 + e * 0.55], [r, L * 0.42], [r * 0.95, L * 0.68], [r * 0.8, L * 0.88], [r * 0.52, L * 1.02], [r * 0.24, L * 1.08], [0.0001, L * 1.1]]
          : [[r * 0.72, L * 0.1], [r * 0.94, L * 0.1 + e * 0.5], [r * 1.02, L * 0.5], [r * 0.98, L * 0.9 - e * 0.5], [r * 0.74, L * 0.92], [0.0001, L * 0.92]];
        const curve = new THREE.SplineCurve(out.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(22).map((q) => [Math.max(0.0001, q.x), q.y]);
        g.add(turned(curve, M.suit, 22));
        return g;
      };
      for (const [wrist, f1, f2, tip] of Hd.fingers) {
        const end = tip || V(f2).multiplyScalar(2).sub(V(f1));
        const g1 = segment(f1, f2, false, fingM, rf);
        // (the knuckle's cap, on the back of the hand)
        const cap = new THREE.Mesh(new THREE.SphereGeometry(rf * 0.98, 20, 10, 0, TAU, 0, 1.1), fingM.suit);
        cap.quaternion.copy(g1.quaternion).invert().multiply(new THREE.Quaternion().setFromUnitVectors(UP, face.clone().multiplyScalar(-1).addScaledVector(along, 0.35).normalize()));
        g1.add(cap);
        hang(f1, fuse(g1));
        hang(f2, fuse(segment(f2, end, true, fingM, rf * 0.94)));
      }
      {
        const [t1, t2, tip] = Hd.thumb;
        const end = tip || V(t2).multiplyScalar(2).sub(V(t1));
        hang(t1, fuse(segment(t1, t2, false, thumbM, rf * 1.08)));
        hang(t2, fuse(segment(t2, end, true, thumbM, rf * 1.0)));
      }
      // (the palm: a squared pebble from the wrist to the knuckles, and its back plate)
      const g = new THREE.Group();
      g.position.copy(W).lerp(mid, 0.46);
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, along, new THREE.Vector3().crossVectors(across, along)));
      const back = Math.sign(new THREE.Vector3().crossVectors(across, along).dot(face)) * -1 || 1;
      const ax = span * 0.5 + rf * 1.05, ay = Lp * 0.56 + rf * 0.2, az = rf * 1.12;
      const pw = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e);
      const pebble = (th, ph, k, o) => { const c = Math.cos(th); return o.set(ax * k * pw(c, 0.55) * pw(Math.cos(ph), 0.6) * (1 - 0.14 * (0.5 - 0.5 * pw(Math.sin(ph), 0.6))), ay * k * pw(c, 0.55) * pw(Math.sin(ph), 0.6), az * k * pw(Math.sin(th), 0.8)); };
      g.add(new THREE.Mesh(patch(40, 24, (u, v, o) => pebble((v - 0.5) * Math.PI, u * TAU, 1, o)), palmM.suit));
      g.add(plate(36, 8, (u, v, o) => { const r = 0.001 + 0.74 * v, a = u * TAU, x = ax * r * pw(Math.cos(a), 0.6), y = ay * r * pw(Math.sin(a), 0.6) - ay * 0.06, k = Math.min(1, Math.hypot(x / ax, y / ay)); return o.set(x, y, back * az * (1.0 - 0.32 * k * k * k)); }, 0.006 * T, 0.005 * T, palmM.suit, { wrap: true, keep: 'b', gap: 0.003 * T, dark: palmM.under, inside: O }));
      hang(arm[2], fuse(g));
    });
    for (const o of meshes) if (o.isSkinnedMesh) o.visible = false;
    model.updateMatrixWorld(true);
    // Its two agents (flight-relics.js; how they are flown: stepMates). Not things of
    // another make: they are made of it. Its own helmet with its face, its breastplate and
    // the core in it, its back, all of them the very same pieces; a pauldron and a
    // gauntlet at each side; and no legs, for they never land: under the hips they are drawn
    // in to a tail, turned like its boots, with the fire they fly on out of the end of it. One mesh a look, for both of them the same.
    // (mine: what those looks go by, but for a dissolve of their own)
    const parts = [visor.helm, visor.trunk, jet.group, chest.group].filter(Boolean).map((o) => [o, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)]);
    const shoulder = arms.length ? V(arms[0][0]) : null;
    if (parts.length === 4 && shoulder && tb && jet.boots) visor.mates = (mine) => {
      const looks = new Map(), m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4();
      const own = (name) => {
        if (!looks.has(name)) looks.set(name, Object.assign(abyssalize(new THREE.MeshPhysicalMaterial({ name, clearcoat: name === 'Under' ? 0 : 1, clearcoatRoughness: 0.07 }), mine), { side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }));
        return looks.get(name);
      };
      const as = { Black: 'Line', Pad: 'Under' }, solid = /^(Suit|Gold|Steel|Under|Line|Black|Pad|Jet)$/, by = new Map();
      const all = new THREE.Group(), body = new THREE.Group();
      const lay = (geo, name, M) => {
        if (!solid.test(name)) return;
        const g = new THREE.BufferGeometry(), n = geo.attributes.position.count, k = as[name] || name;
        g.setAttribute('position', geo.attributes.position.clone());
        g.setAttribute('normal', geo.attributes.normal.clone());
        g.setAttribute('aWear', geo.attributes.aWear ? geo.attributes.aWear.clone() : new THREE.BufferAttribute(new Float32Array(n), 1));
        g.setIndex(geo.index ? Array.from(geo.index.array) : Array.from({ length: n }, (_, i) => i));
        if (!by.has(k)) by.set(k, []);
        by.get(k).push(g.applyMatrix4(M));
      };
      parts.forEach(([o, M], i) => {
        if (i < 2) { for (const [geo, name, A] of visor.stock[i]) lay(geo, name, m1.multiplyMatrices(M, A)); return; }
        m0.copy(o.matrixWorld).invert();
        o.traverse((q) => { if (q.isMesh && !jet.pips.some((p) => p.m === q)) lay(q.geometry, q.material.name, m1.multiplyMatrices(m0, q.matrixWorld).premultiply(M)); });
      });
      const cx = (tb.min.x + tb.max.x) / 2, cz = (tb.min.z + tb.max.z) / 2, tail = new THREE.Group();
      const lathe = (pts, name) => turned(pts.map(([r, y]) => [r * T, y * T]), own(name), 32);
      tail.position.set(cx, tb.min.y, cz);
      tail.add(lathe([[0.001, -0.098], [0.026, -0.098], [0.033, -0.09], [0.05, -0.066], [0.071, -0.03], [0.08, 0.004], [0.077, 0.014], [0.001, 0.014]], 'Suit'));
      tail.add(lathe([[0.066, -0.047], [0.0705, -0.045], [0.0765, -0.031], [0.073, -0.027]], 'Gold'), lathe([[0.054, -0.068], [0.0565, -0.067], [0.0585, -0.063], [0.0565, -0.061]], 'Line'));
      tail.add(lathe([[0.001, -0.12], [0.02, -0.12], [0.026, -0.112], [0.028, -0.094], [0.001, -0.094]], 'Steel'));
      tail.updateMatrix();
      for (const o of tail.children) lay(o.geometry, o.material.name, tail.matrix);
      // (an arm, hanging from its shoulder; the same for either side)
      const arm = new THREE.Group(), pad = (rx, ry, rz) => (th, az, o) => o.set(rx * T * Math.sin(th) * Math.cos(az), ry * T * Math.cos(th), rz * T * Math.sin(th) * Math.sin(az)), P1 = pad(0.066, 0.05, 0.07);
      arm.add(plate(28, 8, (u, v, o) => P1(1.45 * v, u * TAU, o), 0.012 * T, 0.01 * T, own('Suit'), { wrap: true, keep: 'b' }));
      arm.add(lathe([[0.001, -0.075], [0.03, -0.075], [0.03, 0.01], [0.001, 0.01]], 'Gold'), ball(0.033, own('Under'), 0, -0.08, 0));
      arm.add(lathe([[0.04, -0.198], [0.054, -0.198], [0.06, -0.191], [0.06, -0.168], [0.054, -0.161], [0.048, -0.12], [0.039, -0.086], [0.03, -0.08]], 'Suit'));
      arm.add(lathe([[0.054, -0.161], [0.0585, -0.158], [0.0575, -0.146], [0.052, -0.143]], 'Gold'), lathe([[0.0595, -0.183], [0.0615, -0.182], [0.0615, -0.178], [0.0595, -0.177]], 'Line'));
      arm.add(ball(0.041, own('Suit'), 0, -0.216, 0), ball(0.046, own('Under'), 0, -0.186, 0));
      for (const [name, list] of by) body.add(new THREE.Mesh(mergeGeometries(list), own(name)));
      fuse(arm);
      const bare2 = (g) => { for (const k of Object.keys(g.attributes)) if (!/^(position|normal|uv)$/.test(k)) g.deleteAttribute(k); return g; };
      const melt = (list) => mergeGeometries(list.map(([g, M]) => { const c = bare2(g.index ? g.toNonIndexed() : g.clone()); return M ? c.applyMatrix4(M) : c; }));
      // the face: it does what the guide's own does
      const face = new THREE.Group(), eyeM = Object.assign(own('Eye'), { emissiveMap: visor.mat.emissiveMap });
      face.applyMatrix4(parts[0][1]);
      const eyes = new THREE.Mesh(melt(visor.eyes.map((e) => [e.geometry])), eyeM);
      const glow = new THREE.Mesh(melt(visor.helm.children.filter((o) => o.material === visor.glow).map((o) => [o.geometry])), visor.glow);
      glow.renderOrder = 1;
      face.add(glow, eyes);
      // the jet: the guide's own fire, out of the end of its tail
      const fire = new THREE.Group();
      fire.position.set(cx, tb.min.y - 0.117 * T, cz);
      for (let k = 0; k < 2; k++) {
        const f = new THREE.Mesh(bare2(jet.boots.flames[0][k].geometry.clone().scale(0.72, 0.86, 0.72)), jet.burn[k]);
        f.renderOrder = 1;
        fire.add(f);
      }
      // (its middle at the origin)
      const mid = new THREE.Group();
      mid.position.set(-cx, -0.57 * T, -cz);
      mid.add(body, face, fire);
      for (const side of [-1, 1]) {
        const a = arm.clone();
        a.position.set(cx + side * Math.abs(shoulder.x - cx) * 1.02, shoulder.y, shoulder.z);
        mid.add(a);
      }
      all.add(mid);
      all.rotation.order = 'ZYX';
      const flash = new THREE.SpriteMaterial({ map: glowTex, color: 0x8ff5e4, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
      return [all, all.clone()].map((g) => {
        const [body1, face1, fire1, armL, armR] = g.children[0].children, spark = new THREE.Sprite(flash.clone());
        spark.visible = false;
        g.add(spark);
        g.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; if (/^(Suit|Gold|Steel|Under)$/.test(o.material.name)) o.receiveShadow = true; } });
        return { g, body: body1, glow: face1.children[0], eyes: face1.children[1], fire: fire1, arms: [armL, armR], spark, looks, turn: 0, turnV: 0, up: 0, next: 0, till: 0, T };
      });
    };
    // And those that are after it (flight-arena.js), out in the space itself: of its own make too,
    // whole, boots and all. Told as plain shapes, in its own heights: { body: [[shape, look]..],
    // arm: the same, hanging from its shoulder (which is where), eyes: its face }
    if (parts.length === 4 && shoulder && tb && jet.boots && legs.length === 2) {
      const limbs = legs.flatMap((leg) => { const l = []; leg.upper.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) l.push([o.geometry, o.material.name, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)]); }); return l; });
      for (const o of jet.boots.solid()) limbs.push([o.geometry, o.material.name, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)]);
      visor.rival = () => {
        const solid = /^(Suit|Gold|Steel|Under|Line|Black|Pad)$/, m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4(), body = [], seen = new Set();
        const cx = (tb.min.x + tb.max.x) / 2, cz = (tb.min.z + tb.max.z) / 2, home = new THREE.Matrix4().makeScale(1 / T, 1 / T, 1 / T).multiply(new THREE.Matrix4().makeTranslation(-cx, -0.57 * T, -cz));
        const lay = (to, geo, name, M, at = home) => {
          if (!solid.test(name)) return;
          const g = geo.index ? geo.toNonIndexed() : geo.clone();
          for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
          to.push([g.applyMatrix4(m1.multiplyMatrices(at, M)), name]);
        };
        parts.forEach(([o, M], i) => {
          if (i < 2) { for (const [geo, name, A] of visor.stock[i]) lay(body, geo, name, new THREE.Matrix4().multiplyMatrices(M, A)); return; }
          m0.copy(o.matrixWorld).invert();
          o.traverse((q) => { if (q.isMesh && !jet.pips.some((p) => p.m === q)) lay(body, q.geometry, q.material.name, new THREE.Matrix4().multiplyMatrices(m0, q.matrixWorld).premultiply(M)); });
        });
        for (const [geo, name, M] of limbs) if (!seen.has(geo.uuid + M.elements[12])) { seen.add(geo.uuid + M.elements[12]); lay(body, geo, name, M); }
        const eyes = visor.eyes.map((e) => { const g = e.geometry.index ? e.geometry.toNonIndexed() : e.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g.applyMatrix4(m1.multiplyMatrices(home, parts[0][1])); });
        return { body, eyes, shoulder: [(Math.abs(shoulder.x - cx) * 1.02) / T, shoulder.y / T - 0.57, (shoulder.z - cz) / T], y0: tb.min.y / T - 0.57 };
      };
    }
    // What the weather makes of it (avatar-evo.js), built of the same as all this.
    if (jet.group) visor.evolve = () => makeEvolution({
      T, plate, ball, turned, fuse, frames, back: jet.group, root, occ: shared.uOcc.value, low: view.dock,
      look: (name, dis, arm) => { const m = Object.assign(abyssalize(new THREE.MeshPhysicalMaterial({ name, clearcoat: name === 'Under' ? 0 : 1, clearcoatRoughness: 0.07 }), { ...shared, uDissolve: dis }), { side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }); if (arm) m.userData[arm > 0 ? 'uClip' : 'uArm'].value = 1; return m; },
    });
    // What it is given out there, step by step (avatar-gain.js).
    visor.gain = () => makeGain({
      T, plate, look: (name, dis, arm) => { const m = Object.assign(abyssalize(new THREE.MeshPhysicalMaterial({ name, clearcoat: name === 'Under' ? 0 : 1, clearcoatRoughness: 0.07 }), { ...shared, uDissolve: dis }), { side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }); if (arm) m.userData[arm > 0 ? 'uClip' : 'uArm'].value = 1; return m; },
      lamp: (name, dis) => Object.assign(abyssalize(new THREE.MeshPhysicalMaterial({ name, clearcoat: name === 'Under' ? 0 : 1, clearcoatRoughness: 0.07 }), { ...shared, uDissolve: dis }), { side: THREE.DoubleSide }),
      frames, root, low: view.dock,
    });
    // And the core it finds for its chest (avatar-nova.js).
    if (jet.group && chest.group && visor.trunk) visor.nova = () => makeNova({
      R: (tb.max.x - tb.min.x) * MODEL.suit.core[1], T, tw: tb.max.x - tb.min.x, core: chest.group, face: chest.group.userData.face, back: jet.group, trunk: visor.trunk, plate, turned, fuse, low: view.dock,
      look: (name, dis) => Object.assign(abyssalize(new THREE.MeshPhysicalMaterial({ name, clearcoat: 1, clearcoatRoughness: 0.07 }), { ...shared, uDissolve: dis }), { side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }),
    });
    // (QA: the old parts' boxes and the joints, in body heights)
    const nb = (b) => (b ? [b.min, b.max].map((v) => v.toArray().map((x) => +(x / modelH).toFixed(3))) : null);
    visor.dbg = { T: modelH, skins: meshes.filter((o) => o.isSkinnedMesh).map((o) => [o.name, o.material.name, '#' + o.material.color.getHexString()]), head: nb(hb), torso: nb(tb), foot: nb(boxOf('Foot.L')), hand: nb(boxOf('Hand.L')), joints: Object.fromEntries([['hip', legs[0]?.upper], ['knee', legs[0]?.lower], ['ankle', legs[0]?.end], ['shoulder', arms[0]?.[0]], ['elbow', arms[0]?.[1]], ['wrist', arms[0]?.[2]]].filter(([, o]) => o).map(([k, o]) => [k, V(o).toArray().map((x) => +(x / modelH).toFixed(3))])) };
  }

  // The body as balls, for its shade (see aShade): the helmet, the chest, the hips, and
  // down each limb. Each rides on a bone; o: its middle there, r: its radius in the
  // body's own frame.
  const shade = [];
  {
    model.updateMatrixWorld(true);
    const V = (o) => model.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
    const put = (bone, at, r) => { if (bone && shade.length < N_OCC) shade.push({ bone, o: bone.worldToLocal(model.localToWorld(at.clone())), r: r * modelH }); };
    const mid = (a, b, k) => V(a).lerp(V(b), k);
    if (visor.shell) put(headBone, model.worldToLocal(visor.shell.parent.localToWorld(new THREE.Vector3(0, visor.y0 * 1.12, 0))), 0.212);
    const body = bonesByName.Torso_1 || bonesByName.Torso || rigBody;
    if (body && chest.group) {
      const c = V(chest.group);
      put(body, c.clone().add(new THREE.Vector3(0, 0.012 * modelH, -0.085 * modelH)), 0.094);
      put(body, c.clone().add(new THREE.Vector3(0, -0.11 * modelH, -0.085 * modelH)), 0.08);
    }
    legs.forEach((leg) => {
      put(leg.upper, mid(leg.upper, leg.lower, 0.45), 0.05);
      put(leg.lower, mid(leg.lower, leg.end, 0.8), 0.072);
    });
    arms.forEach((arm, i) => {
      put(arm[0], V(arm[0]).add(new THREE.Vector3(armSide[i] * 0.014 * modelH, 0, 0)), 0.058);
      put(arm[1], mid(arm[1], arm[2], 0.55), 0.044);
      put(arm[2], V(arm[2]).add(V(hands[i] ? hands[i].fingers[1][1] : arm[2])).multiplyScalar(0.5), 0.04);
    });
  }
  const oV = new THREE.Vector3();
  function stepShade() {
    shade.forEach(({ bone, o, r }, i) => {
      root.worldToLocal(bone.localToWorld(oV.copy(o)));
      shared.uOcc.value[i].set(oV.x, oV.y, oV.z, r);
    });
  }

  // The headphones: there while the sound is on, and only then. Switched on, they take
  // shape out of a swirl of motes, hovering open over its ears, and clamp down on to
  // them; switched off, they lift off and come apart into motes that the current takes
  // away. Built in the helmet's own frame from its box, the way its back is from the
  // torso's, so they follow every turn of the head; each cup made on the helmet's side
  // and of the suit's plates (see the helmet's cup), so they are of a piece with it. The
  // suit's looks and card masks, but a dissolve of their own, and a ring on each cup
  // that glows with the music.
  const phones = { group: null, rig: null, band: null, cups: [], spots: [], glow: null, dis: null, reach: 0, y0: 0, lift: 0, want: 'gone', k: 0, kv: 0, vis: 0, visT: 0, hold: 0, lvl: 0, flash: 0, landed: true, fx: null };
  if (headBone && MODEL.phones && visor.cup) {
    const C = MODEL.phones;
    model.updateMatrixWorld(true);
    const frame = visor.shell.parent; // (the helmet's own frame: square to it, whichever way the bone under it is turned)
    const inv = new THREE.Matrix4().copy(frame.matrixWorld).invert();
    const hb = new THREE.Box3(), hv = new THREE.Vector3(), hm = new THREE.Matrix4(), pts = [];
    headBone.traverse((o) => {
      if (o !== visor.shell) return; // (the helmet: not the old head under it)
      hm.multiplyMatrices(inv, o.matrixWorld);
      const a = o.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        hb.expandByPoint(hv.fromBufferAttribute(a, i).applyMatrix4(hm));
        pts.push(hv.x, hv.y, hv.z);
      }
    });
    if (hb.isEmpty()) console.warn('[avatar] no headphones: no mesh rides on the head bone to measure them from');
    else {
      const hw = (hb.max.x - hb.min.x) / 2, hh = hb.max.y - hb.min.y;
      const mine = { ...shared, uDissolve: { value: 1 } };
      // (the suit's own metals, under the same clear coat; the cushion matte; all of them
      // seen from either side, as the suit's plates are)
      const look = (name, coat) => Object.assign(abyssalize(coat ? new THREE.MeshPhysicalMaterial({ name, clearcoat: 1, clearcoatRoughness: 0.07 }) : new THREE.MeshStandardMaterial({ name }), mine), { side: THREE.DoubleSide });
      const shell = look('Suit', true), trim = look('Gold', true), pad = look('Pad'), glow = look('Beat');
      const g = new THREE.Group();
      // (the head's own axis: across where it is widest, not the middle of its box, which
      // a face flatter than the back of the head puts behind it. And its outline there,
      // seen from in front: how far out it is, by height)
      const cx = (hb.min.x + hb.max.x) / 2, earY = hb.min.y + C.ear * hh, slab = (hb.max.z - hb.min.z) * 0.06;
      let zc = 0, far = -1;
      for (let i = 0; i < pts.length; i += 3) if (Math.abs(pts[i] - cx) > far) { far = Math.abs(pts[i] - cx); zc = pts[i + 2]; }
      const BINS = 18, wide = new Array(BINS + 1).fill(0);
      for (let i = 0; i < pts.length; i += 3) {
        if (Math.abs(pts[i + 2] - zc) > slab || pts[i + 1] < earY) continue;
        const k = Math.round(((pts[i + 1] - earY) / Math.max(1e-9, hb.max.y - earY)) * BINS);
        wide[k] = Math.max(wide[k], Math.abs(pts[i] - cx));
      }
      const rig = new THREE.Group(); // its origin on the line through the ears
      rig.position.set(cx, earY, zc);
      g.add(rig);
      // the band, where they have one: from ear to ear over the top of the head, the
      // head's own outline stood off it by what the cups stand off its sides
      // (a cup's middle: out from the head's, half its own depth off the helmet's side)
      const deep = (C.pad[1] + C.shell) * hw, reach = (wide[0] || hw) + deep / 2;
      let band = null, over = null;
      if (C.band) {
        const clear = Math.max(0, reach - (wide[0] || hw)), half = [];
        for (let k = 0; k <= BINS; k++) if (k === 0 || k === BINS || wide[k] > 0) half.push(new THREE.Vector2(k === BINS ? 0 : wide[k], ((hb.max.y - earY) * k) / BINS));
        const arch = half.map((q, i) => {
          const a = half[Math.max(0, i - 1)], b = half[Math.min(half.length - 1, i + 1)], tx = b.x - a.x, ty = b.y - a.y, tl = Math.hypot(tx, ty) || 1;
          return i === half.length - 1 ? new THREE.Vector3(0, q.y + clear, 0) : new THREE.Vector3(q.x + (ty / tl) * clear, q.y - (tx / tl) * clear, 0);
        });
        arch[0].set(reach, 0, 0);
        for (let i = arch.length - 2; i >= 0; i--) arch.push(new THREE.Vector3(-arch[i].x, arch[i].y, 0));
        over = new THREE.CatmullRomCurve3(arch);
        band = new THREE.Mesh(new THREE.TubeGeometry(over, 64, C.band[0] * hw, 8, false), shell);
        band.scale.z = C.band[1];
        rig.add(band);
      }
      for (const side of [-1, 1]) {
        const cup = visor.cup(side, C, { shell, trim, pad, glow }, new THREE.Vector3(cx + side * reach, earY, zc));
        cup.position.x = side * reach;
        rig.add(cup);
        phones.cups.push({ group: cup, side });
      }
      // Where their motes belong: places all over the band, if there is one, and the
      // cups, in the rig's frame (part: 0 on the band, else the side of the cup it is on).
      const spots = [];
      for (let i = 0; i < C.motes; i++) {
        if (over && i % 2 === 0) {
          const q = over.getPoint(Math.random()), j = C.band[0] * hw * 1.6;
          spots.push({ part: 0, x: q.x + (Math.random() - 0.5) * j, y: q.y + (Math.random() - 0.5) * j, z: (Math.random() - 0.5) * j * C.band[1] });
        } else {
          const side = (over ? i % 4 === 1 : i % 2 === 1) ? -1 : 1, a = Math.random() * TAU, r = hw * (0.5 + 0.55 * Math.random());
          spots.push({ part: side, x: side * (Math.random() - 0.4) * deep, y: Math.sin(a) * r * C.cup[1], z: Math.cos(a) * r * C.cup[0] });
        }
      }
      g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
      frame.add(g);
      Object.assign(phones, { group: g, rig, band, spots, glow, dis: mine.uDissolve, reach, y0: rig.position.y, lift: C.hover.lift * hh });
    }
  }
  // What it does can be heard (sound.js): an effect, by its id. Nothing happens while the
  // sound is off, where the page has none, or for an id that has no file yet.
  function sfx(id, opt) {
    const a = window.abissalAudio;
    if (!a || !a.play) return;
    // (nothing of the guide's while the page hides it: docked with a form field in
    // focus, or under an open scene. The transmission is the page's own event.)
    if (id !== 'transmit' && ((view.dock && formFocused()) || (sceneOpen() && !stage.over))) return;
    a.play(id, opt);
  }
  // Where the sound stands (sound.js: off, armed, loading, on): on, or about to be,
  // and they are on it; anything else and it has none.
  function soundState(s, quiet) {
    const P = phones;
    if (!P.group) return;
    const next = s === 'on' || s === 'loading' ? 'on' : 'gone';
    if (quiet) { // (as the guide is set up: they are simply where they belong)
      P.want = next;
      P.k = P.vis = P.visT = next === 'on' ? 1 : 0;
      return;
    }
    if (next === P.want) return;
    P.want = next;
    P.landed = next === 'on' ? false : P.k < 0.5; // (nothing to lift off if they never got on)
    dirty = true; // (with reduced motion the loop sleeps between inputs: draw them now)
    markInput();
  }
  // One of their motes' places, in the world, as the headphones are right now.
  const pv = new THREE.Vector3();
  function spotWorld(s, across, out) {
    return out.set(s.part ? s.part * phones.reach * across + s.x : s.x * across, s.y, s.z).applyMatrix4(phones.rig.matrixWorld);
  }
  // Motes in: a cup's, from out at its own side of the head, level with it, in to
  // their places with a little turn (a band's, from round and above the head, swirling
  // in). Motes out: from their places they are thrown clear, a cup's out to its side,
  // and left to the current.
  const pLat = new THREE.Vector3();
  function phonesFx(mode, across) {
    const P = phones;
    if (!hPts || reduced || gameOn()) return; // (in the space the cups just close in on its head)
    const H = Math.max(at.h * view.wpp, 1e-3) * (view.dock ? 0.4 : 1); // (docked: a small cloud, inside its small frame)
    P.rig.updateWorldMatrix(true, false);
    pLat.setFromMatrixColumn(P.rig.matrixWorld, 0).normalize(); // (out to the head's side, the way it is turned)
    for (let i = 0; i < hN; i++) {
      const th = Math.random() * TAU, ph = Math.acos(2 * Math.random() - 1), side = P.spots[i].part;
      const dx = Math.sin(ph) * Math.cos(th), dy = side ? Math.cos(ph) : Math.abs(Math.cos(ph)), dz = Math.sin(ph) * Math.sin(th);
      if (mode === 'in') {
        // (here: how far off it starts)
        if (side) {
          const r = H * (0.14 + 0.32 * Math.random()) * side, j = H * 0.09 * Math.random();
          hVel[i * 3] = pLat.x * r + dx * j; hVel[i * 3 + 1] = pLat.y * r + dy * j; hVel[i * 3 + 2] = pLat.z * r + dz * j;
          hSwirl[i] = 0.2 + Math.random() * 0.5;
        } else {
          const r = H * (0.2 + 0.5 * Math.random());
          hVel[i * 3] = dx * r; hVel[i * 3 + 1] = dy * r * 0.8 + H * 0.05; hVel[i * 3 + 2] = dz * r;
          hSwirl[i] = 1.3 + Math.random() * 1.7;
        }
        hDelay[i] = Math.random() * 0.28;
        hLife[i] = 0.42 + Math.random() * 0.24;
      } else {
        spotWorld(P.spots[i], across, pv);
        hPos[i * 3] = pv.x; hPos[i * 3 + 1] = pv.y; hPos[i * 3 + 2] = pv.z;
        const sp = H * (0.18 + Math.random() * 0.7), out = side * sp * 0.7;
        hVel[i * 3] = dx * sp * (side ? 0.5 : 1) + pLat.x * out; hVel[i * 3 + 1] = dy * sp * (side ? 0.5 : 0.7) + (side ? H * 0.03 : H * 0.12) + pLat.y * out; hVel[i * 3 + 2] = dz * sp * (side ? 0.5 : 0.6) + pLat.z * out;
        hDelay[i] = Math.random() * 0.14;
        hLife[i] = 0.9 + Math.random() * 1.0;
      }
      hA0[i] = 0.6 + Math.random() * 0.4;
      hAlpha[i] = 0;
    }
    P.fx = { mode, t: 0 };
    hPts.visible = true;
  }
  function stepPhonesFx(dt, across) {
    const P = phones, F = P.fx;
    if (!F) return;
    F.t += dt;
    const H = Math.max(at.h * view.wpp, 1e-3);
    let alive = 0;
    if (F.mode === 'in') {
      P.rig.updateWorldMatrix(true, false);
      for (let i = 0; i < hN; i++) {
        const u = (F.t - hDelay[i]) / hLife[i];
        if (u >= 1) { hAlpha[i] = 0; continue; }
        alive++;
        if (u <= 0) continue;
        // (fast at first, easing in to its place, turning round the head as it comes)
        const far = Math.pow(1 - u, 3), a = hSwirl[i] * far, ca = Math.cos(a), sa = Math.sin(a);
        const ox = hVel[i * 3], oy = hVel[i * 3 + 1], oz = hVel[i * 3 + 2];
        spotWorld(P.spots[i], across, pv);
        hPos[i * 3] = pv.x + (ox * ca + oz * sa) * far;
        hPos[i * 3 + 1] = pv.y + oy * far;
        hPos[i * 3 + 2] = pv.z + (oz * ca - ox * sa) * far;
        hAlpha[i] = hA0[i] * smooth(clamp01(u / 0.25)) * (1 - smooth(clamp01((u - 0.8) / 0.2)));
      }
    } else {
      const drag = Math.exp(-2.2 * dt);
      for (let i = 0; i < hN; i++) {
        const age = F.t - hDelay[i];
        if (age >= hLife[i]) { hAlpha[i] = 0; continue; }
        alive++;
        if (age <= 0) continue;
        const f = flow(hPos[i * 3] / H, hPos[i * 3 + 1] / H, hPos[i * 3 + 2] / H + i, time);
        for (let c = 0; c < 3; c++) {
          hVel[i * 3 + c] = hVel[i * 3 + c] * drag + f[c] * H * 0.16 * dt;
          hPos[i * 3 + c] += hVel[i * 3 + c] * dt;
        }
        hAlpha[i] = hA0[i] * Math.min(1, age / 0.06) * Math.pow(1 - age / hLife[i], 1.5);
      }
    }
    hPts.geometry.attributes.position.needsUpdate = true;
    hPts.geometry.attributes.aAlpha.needsUpdate = true;
    if (!alive) {
      P.fx = null;
      hPts.visible = false;
    }
  }
  function stepPhones(dt) {
    const P = phones;
    if (!P.group) return;
    const want = dbg.phones || P.want; // (QA: pin them 'on', 'up' (hovering) or 'gone')
    const V = MODEL.phones.hover;
    const there = want !== 'gone';
    // (taking shape, they are a little wider than the head; then they close in on it)
    let across = 1 + (V.open - 1) * (view.dock ? 0 : 1 - P.k);
    if (reduced) {
      P.vis = P.visT = there ? 1 : 0;
      P.k = want === 'on' ? 1 : 0;
      P.kv = P.hold = 0;
    } else {
      // The order of things. Coming: the motes first, the headphones taking shape in
      // them a moment later, and only once they are there do they close on the head.
      // Going: off the head first, then to motes.
      const visT = there || P.k > 0.3 ? 1 : 0;
      if (visT !== P.visT) {
        P.visT = visT;
        P.hold = visT ? 0.3 * (1 - P.vis) : 0.04;
        // (no motes for headphones nobody can see: behind a card, the body in mist, or
        // gone again before they had taken shape)
        if (maskHides || tun.hidden || shared.uDissolve.value > 0.5 || (!visT && P.vis < 0.3)) {
          P.fx = null;
          if (hPts) hPts.visible = false;
        } else {
          phonesFx(visT ? 'in' : 'out', across);
          sfx(visT ? 'phones-gather' : 'phones-away');
        }
      }
      P.hold = Math.max(0, P.hold - dt);
      if (!P.hold) {
        P.vis += (visT - P.vis) * damp(visT ? 7 : 10, dt);
        if (Math.abs(visT - P.vis) < 0.004) P.vis = visT;
      }
      // a spring that runs a little past: they clamp on to the ears, and spring up off them
      const onT = want === 'on' && P.vis > 0.7 ? 1 : 0;
      P.kv += ((onT - P.k) * 170 - P.kv * 19) * dt;
      P.k += P.kv * dt;
    }
    // (the body's own dissolve takes them with it; theirs is on top of that)
    P.dis.value = Math.max(shared.uDissolve.value, 1 - P.vis);
    P.group.visible = P.dis.value < 0.999;
    const k = P.k, kc = clamp01(k);
    const hov = view.dock ? 0 : 1 - k; // (no room to hover in the dock's small frame: there they take shape on the ears)
    across = 1 + (V.open - 1) * hov;
    P.rig.position.y = P.y0 + P.lift * hov;
    if (P.band) P.band.scale.set(across, 1, MODEL.phones.band[1]);
    for (const c of P.cups) c.group.position.x = c.side * P.reach * across;
    stepPhonesFx(dt, across);
    // the moment they are on: its head gives a little as they close on it (they come
    // from the sides now, not down on to it: a start, not a dip), and the rings flare
    if (!P.landed && (want === 'on' ? k > 0.9 : k < 0.1)) {
      P.landed = true;
      if (want === 'on' && !reduced) {
        P.flash = 1;
        if (P.dis.value < 0.5 && !maskHides && !tun.hidden) sfx('phones-clamp');
      }
      if (!reduced) nod.v += (want === 'on' ? 3 : -1.6) * (MODEL.phones.hover.lift ? 1 : 0.4);
    }
    P.flash = Math.max(0, P.flash - dt * 2.2);
    // the rings glow with the music
    const audio = window.abissalAudio;
    const lv = !reduced && want === 'on' && audio ? audio.level() : 0; // (a steady ring where nothing may move)
    P.lvl += (lv - P.lvl) * damp(lv > P.lvl ? 18 : 5, dt);
    P.glow.emissiveIntensity = (0.3 + (0.25 + 2.6 * P.lvl) * kc + 2.4 * P.flash * P.flash) * P.vis;
  }

  // (its solid parts throw shadows on one another: not its lights, its glass or its flames)
  model.traverse((o) => {
    if (!o.isMesh || !o.visible || o.isSkinnedMesh || !o.material || o.material.transparent) return;
    if (/^(Line|Eye|Beat|Jet|Black)$/.test(o.material.name)) return;
    o.receiveShadow = true;
    o.castShadow = o.material.name !== 'Under' || !o.userData.own;
  });

  // Bones posed on top of the clips: reset to the clean clip pose before every update
  // (bones a clip doesn't animate would otherwise keep last frame's offsets).
  const restPose = [...new Set([headBone, neckBone, ...arms.flat(), ...fingers.flatMap((c) => c.slice(0, 3)), ...hands.flatMap((h) => (h ? [...h.fingers.flatMap((c) => c.slice(0, 3)), ...h.thumb.slice(0, 2)] : [])), ...rigBones])]
    .filter(Boolean).map((bone) => ({ bone, q: bone.quaternion.clone(), p: bone.position.clone() }));

  // Animation
  const mixer = new THREE.AnimationMixer(model);
  mixer.timeScale = 0.82; // everything moves a little slower under water
  const actions = {};
  for (const [k, name] of Object.entries(CLIPS)) {
    const clip = THREE.AnimationClip.findByName(gltf.animations, name);
    if (clip) actions[k] = mixer.clipAction(clip);
  }
  let current = null;
  let baseName = 'idle';
  let oneShot = false;

  function fadeTo(name, dur, once) {
    const next = actions[name];
    if (!next) return;
    if (next === current && !once) return;
    next.reset();
    next.enabled = true;
    next.setEffectiveTimeScale(1);
    next.setEffectiveWeight(1);
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = !!once;
    // A clip's first play saves the bones' current pose as their "original": make
    // sure that is the clean animated pose, not the arms bent around the card.
    for (const r of restPose) { r.bone.quaternion.copy(r.q); r.bone.position.copy(r.p); }
    next.play();
    if (current && current !== next) current.crossFadeTo(next, dur, false);
    current = next;
    oneShot = !!once;
  }
  function setBase(name) {
    baseName = name;
    if (!oneShot) fadeTo(name, 0.8);
  }
  function react(name) {
    if (reduced || !actions[name] || (trans && (trans.kind === 'case' || trans.kind === 'pop'))) return;
    fadeTo(name, 0.45, true);
    sfx('chirp-' + name); // (its voice: a phrase for each)
  }
  // The hello on reaching a section. At the contact card with a field already in
  // focus it skips the wave and takes hold of the card straight away; with the card
  // still to fetch and its place in view, bringing it in is the hello.
  function greet(id, name) {
    if (id === 'contato' && (formFocused() || delivSoon())) return;
    react(name);
  }
  function formFocused() {
    const f = document.getElementById('terminal-form');
    return !!(f && f.contains(document.activeElement));
  }
  mixer.addEventListener('finished', (e) => {
    if (oneShot && e.action === current) {
      oneShot = false;
      fadeTo(baseName, 0.7);
    }
  });

  // Facial morphs (decay back to neutral)
  const face = { surprised: 0, sad: 0 };
  function setFace(k, v) {
    if (reduced) return; // (the loop sleeps between inputs there: no look is begun that it would be left with)
    face[k] = Math.max(face[k], v);
  }

  // ---------------------------------------------------------------------------
  // Particles: transit motes, click bursts and the lantern's orbiting motes
  // ---------------------------------------------------------------------------
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(N_ALL * 3);
  const pAlpha = new Float32Array(N_ALL);
  const pSize = new Float32Array(N_ALL);
  const pTone = new Float32Array(N_ALL);
  for (let i = 0; i < N_ALL; i++) {
    // mist is mostly teal sea-light with amber flecks (the human light)
    pTone[i] = Math.random() < 0.3 ? 1 : 0;
    pSize[i] = i < N_TRANSIT ? 5 + Math.random() * 7 : i < N_TRANSIT + N_POOL ? 3 + Math.random() * 5 : 3 + Math.random() * 3;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pAlpha, 1).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
  pGeo.setAttribute('aTone', new THREE.BufferAttribute(pTone, 1));
  const pMat = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 1 }, uScale: { value: 1 }, uAmber: { value: AMBER }, uTeal: { value: TEAL } },
    vertexShader: /* glsl */ `
      attribute float aAlpha; attribute float aSize; attribute float aTone;
      uniform float uPx; uniform float uScale;
      varying float vAlpha; varying float vTone;
      void main() {
        vAlpha = aAlpha; vTone = aTone;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aAlpha > 0.002 ? aSize * uScale * uPx : 0.0;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uAmber; uniform vec3 uTeal;
      varying float vAlpha; varying float vTone;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        a = a * a * vAlpha;
        if (a < 0.004) discard;
        vec3 c = mix(uTeal, uAmber, vTone) * (1.0 + smoothstep(0.18, 0.0, d));
        gl_FragColor = vec4(min(c, vec3(1.0)) * a, a);
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(pGeo, pMat);
  points.frustumCulled = false;
  points.renderOrder = 2;
  points.visible = false; // (none of them out in the space, where what it does is seen in its own lights: see frame)
  scene.add(points);

  // The headphones' own motes (see stepPhones): the same sea-light, drawn the same way.
  const hN = phones.spots.length;
  const hPos = new Float32Array(hN * 3), hVel = new Float32Array(hN * 3), hAlpha = new Float32Array(hN);
  const hDelay = new Float32Array(hN), hLife = new Float32Array(hN), hSwirl = new Float32Array(hN), hA0 = new Float32Array(hN);
  let hPts = null;
  if (hN) {
    const hGeo = new THREE.BufferGeometry();
    const hSize = new Float32Array(hN), hTone = new Float32Array(hN);
    for (let n = 0; n < hN; n++) {
      hSize[n] = 3.5 + Math.random() * 6;
      hTone[n] = Math.random() < 0.18 ? 1 : 0;
    }
    hGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3).setUsage(THREE.DynamicDrawUsage));
    hGeo.setAttribute('aAlpha', new THREE.BufferAttribute(hAlpha, 1).setUsage(THREE.DynamicDrawUsage));
    hGeo.setAttribute('aSize', new THREE.BufferAttribute(hSize, 1));
    hGeo.setAttribute('aTone', new THREE.BufferAttribute(hTone, 1));
    hPts = new THREE.Points(hGeo, pMat);
    hPts.frustumCulled = false;
    hPts.renderOrder = 2;
    hPts.visible = false;
    scene.add(hPts);
  }

  // Jet exhaust: its own small pool, drawn after the body and hidden by it (depth-tested),
  // white-hot at the nozzle, cooling to amber and dying out as teal sea-light. A puff
  // born while the body is behind a card stays behind that card.
  const N_JET = 360;
  const jGeo = new THREE.BufferGeometry();
  const jPos = new Float32Array(N_JET * 3);
  const jAlpha = new Float32Array(N_JET);
  const jSize = new Float32Array(N_JET);
  const jHeat = new Float32Array(N_JET);
  const jClip = new Float32Array(N_JET);
  jGeo.setAttribute('position', new THREE.BufferAttribute(jPos, 3).setUsage(THREE.DynamicDrawUsage));
  jGeo.setAttribute('aAlpha', new THREE.BufferAttribute(jAlpha, 1).setUsage(THREE.DynamicDrawUsage));
  jGeo.setAttribute('aSize', new THREE.BufferAttribute(jSize, 1).setUsage(THREE.DynamicDrawUsage));
  jGeo.setAttribute('aHeat', new THREE.BufferAttribute(jHeat, 1).setUsage(THREE.DynamicDrawUsage));
  jGeo.setAttribute('aClip', new THREE.BufferAttribute(jClip, 1).setUsage(THREE.DynamicDrawUsage));
  const jMat = new THREE.ShaderMaterial({
    uniforms: { uPx: pMat.uniforms.uPx, uScale: pMat.uniforms.uScale, uRect: { value: new THREE.Vector4() }, uAmber: { value: AMBER }, uTeal: { value: TEAL } },
    vertexShader: /* glsl */ `
      attribute float aAlpha; attribute float aSize; attribute float aHeat; attribute float aClip;
      uniform float uPx; uniform float uScale;
      varying float vAlpha; varying float vHeat; varying float vClip;
      void main() {
        vAlpha = aAlpha; vHeat = aHeat; vClip = aClip;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aAlpha > 0.002 ? aSize * uScale * uPx : 0.0;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uAmber; uniform vec3 uTeal; uniform vec4 uRect;
      varying float vAlpha; varying float vHeat; varying float vClip;
      void main() {
        if (vClip > 0.5 && gl_FragCoord.x > uRect.x && gl_FragCoord.x < uRect.z
            && gl_FragCoord.y > uRect.y && gl_FragCoord.y < uRect.w) discard;
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        a = a * a * vAlpha;
        if (a < 0.004) discard;
        vec3 hot = mix(uAmber, vec3(1.0, 0.95, 0.85), smoothstep(0.75, 1.0, vHeat));
        vec3 c = mix(uTeal, hot, smoothstep(0.1, 0.55, vHeat)) * (1.0 + smoothstep(0.2, 0.0, d) * vHeat);
        gl_FragColor = vec4(min(c, vec3(1.0)), a); // (additive: the colour times a, once)
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
  });
  const jetPoints = new THREE.Points(jGeo, jMat);
  jetPoints.frustumCulled = false;
  jetPoints.renderOrder = 1;
  scene.add(jetPoints);
  const jp = { vel: new Float32Array(N_JET * 3), life: new Float32Array(N_JET), age: new Float32Array(N_JET).fill(1e9), a0: new Float32Array(N_JET), s0: new Float32Array(N_JET), h0: new Float32Array(N_JET).fill(1), next: 0, live: 0, carry: 0, puff: 0, palm: 0 };
  // (one of them, let go of at p, the way d and a little to any side of it: how fast, how much
  // to the sides, how long it lasts, how bright, how large, how hot: 0 is teal)
  function jetSpark(p, d, speed, wide, life, alpha, size, heat, masked) {
    const i = jp.next, o = () => (Math.random() - 0.5) * wide;
    jp.next = (jp.next + 1) % N_JET;
    jPos[i * 3] = p.x; jPos[i * 3 + 1] = p.y; jPos[i * 3 + 2] = p.z;
    jp.vel[i * 3] = d.x * speed + o(); jp.vel[i * 3 + 1] = d.y * speed + o(); jp.vel[i * 3 + 2] = d.z * speed + o();
    jp.life[i] = life;
    jp.age[i] = 0;
    jp.a0[i] = alpha;
    jp.s0[i] = size;
    jp.h0[i] = heat;
    jClip[i] = masked ? 1 : 0;
    jp.live = N_JET;
  }

  // Dust: the jets' blast on the hero's floor. Where the exhaust meets the ground it
  // spreads out flat every way at once, a ring of dust and spent heat rolling outward,
  // slowing and billowing up a little as it slows, hot near the jets and cooling to the
  // sea-light as it goes. It lives in the scene's own perspective (the near side lower
  // and bigger, the far side behind the body), and a glow on the floor marks where the
  // blast hits. (The floor is the plane under the hero's spot, at its distance.)
  const N_DUST = 640;
  const dGeo = new THREE.BufferGeometry();
  const dPos = new Float32Array(N_DUST * 3);
  const dAlpha = new Float32Array(N_DUST);
  const dSize = new Float32Array(N_DUST);
  const dHeat = new Float32Array(N_DUST);
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3).setUsage(THREE.DynamicDrawUsage));
  dGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dAlpha, 1).setUsage(THREE.DynamicDrawUsage));
  dGeo.setAttribute('aSize', new THREE.BufferAttribute(dSize, 1).setUsage(THREE.DynamicDrawUsage));
  dGeo.setAttribute('aHeat', new THREE.BufferAttribute(dHeat, 1).setUsage(THREE.DynamicDrawUsage));
  const dMat = new THREE.ShaderMaterial({
    uniforms: { uPx: pMat.uniforms.uPx, uCam: { value: CAM_Z }, uAmber: { value: AMBER }, uTeal: { value: TEAL } },
    vertexShader: /* glsl */ `
      attribute float aAlpha; attribute float aSize; attribute float aHeat;
      uniform float uPx; uniform float uCam;
      varying float vAlpha; varying float vHeat;
      void main() {
        vAlpha = aAlpha; vHeat = aHeat;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aAlpha > 0.002 ? aSize * uPx * uCam / max(1.0, -mv.z) : 0.0; // (nearer, bigger)
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uAmber; uniform vec3 uTeal;
      varying float vAlpha; varying float vHeat;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.04, d);
        a = a * a * vAlpha;
        if (a < 0.003) discard;
        vec3 hot = mix(uAmber, vec3(1.0, 0.93, 0.8), smoothstep(0.75, 1.0, vHeat));
        vec3 c = mix(uTeal * 0.85, hot, smoothstep(0.08, 0.6, vHeat));
        gl_FragColor = vec4(c, a);
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dGeo, dMat);
  dustPoints.frustumCulled = false;
  dustPoints.renderOrder = 1;
  scene.add(dustPoints);
  const glowMat = new THREE.ShaderMaterial({
    uniforms: { uI: { value: 0 }, uAmber: { value: AMBER } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uI; uniform vec3 uAmber;
      varying vec2 vUv;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float a = pow(max(0.0, 1.0 - r), 2.4) * uI;
        if (a < 0.003) discard;
        gl_FragColor = vec4(mix(uAmber, vec3(1.0, 0.95, 0.86), smoothstep(0.6, 1.0, 1.0 - r)), a);
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
  });
  const glowDisk = new THREE.Mesh(new THREE.CircleGeometry(1, 48), glowMat);
  glowDisk.rotation.x = -Math.PI / 2; // lying on the floor
  glowDisk.renderOrder = 1;
  glowDisk.frustumCulled = false;
  glowDisk.visible = false;
  scene.add(glowDisk);
  const dust = {
    vel: new Float32Array(N_DUST * 3), life: new Float32Array(N_DUST), age: new Float32Array(N_DUST).fill(1e9),
    a0: new Float32Array(N_DUST), s0: new Float32Array(N_DUST), h0: new Float32Array(N_DUST),
    next: 0, live: 0, carry: 0, on: false, k: 0, floor: 0, H: 1, glow: 0, light: 0, // (k: how much the floor is there)
    hit: new THREE.Vector3(), push: new THREE.Vector3(), gp: new THREE.Vector3(), gs: new THREE.Vector3(), // (gp: where the glow is, gs: where it was last lit in full)
  };

  // Transit state (sampled from the skinned surface, so motes leave from the body)
  const tStart = new Float32Array(N_TRANSIT * 3);
  const tRel = new Float32Array(N_TRANSIT * 3); // position relative to the root, in model units
  const tCtrl = new Float32Array(N_TRANSIT * 3);
  const tDelay = new Float32Array(N_TRANSIT);
  const pool = {
    vel: new Float32Array(N_POOL * 3),
    life: new Float32Array(N_POOL),
    age: new Float32Array(N_POOL).fill(1e9),
    a0: new Float32Array(N_POOL),
    next: 0,
    live: 0,
  };
  const phase = new Float32Array(N_TRANSIT * 3);
  for (let i = 0; i < phase.length; i++) phase[i] = Math.random() * Math.PI * 2;
  const motePhase = new Float32Array(N_MOTE * 3);
  for (let i = 0; i < N_MOTE; i++) {
    motePhase[i * 3] = Math.random() * Math.PI * 2;
    motePhase[i * 3 + 1] = 0.25 + Math.random() * 0.6; // speed
    motePhase[i * 3 + 2] = Math.random(); // height
  }

  const dbg = { noLook: false, timeScale: 1, yaw: null, pose: null, tunG: null, head: null, jet: null, phones: null };
  const v3 = new THREE.Vector3();
  function sampleSurface(intoWorld, intoRel) {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    for (let i = 0; i < N_TRANSIT; i++) {
      const m = meshes[(Math.random() * meshes.length) | 0];
      const count = m.geometry.attributes.position.count;
      m.getVertexPosition((Math.random() * count) | 0, v3);
      m.localToWorld(v3);
      if (intoWorld) {
        intoWorld[i * 3] = v3.x;
        intoWorld[i * 3 + 1] = v3.y;
        intoWorld[i * 3 + 2] = v3.z;
      }
      v3.applyMatrix4(inv);
      intoRel[i * 3] = v3.x;
      intoRel[i * 3 + 1] = v3.y;
      intoRel[i * 3 + 2] = v3.z;
    }
  }

  // ---------------------------------------------------------------------------
  // Layout: where the guide stands in each section (CSS px, feet point)
  // ---------------------------------------------------------------------------
  const view = { w: 1, h: 1, dpr: 1, wpp: 1, dock: mqDock.matches, full: false, spot: { l: 0, t: 0, w: 1, h: 1 }, turn: 0 }; // (turn: how far round to its side it is, over the hero's floor)
  const nodes = {
    rail: $('#story-rail'),
    terminal: $('#terminal'),
    projectCards: $$('.project-card'),
    projects: $$('.project'),
    deck: $('#deck'),
    workStage: $('.work-stage'),
    storySec: $('#historia'),
    storyStage: $('.story-stage'),
    tlItems: $$('.tl-item'),
  };

  // The row of cards (the projects with no flight: app.js, noFlight): it stands on the
  // second of them, clear of the section's title.
  let barBottom = 68;
  function rowCard() {
    const seen = nodes.projectCards.map((c) => c.getBoundingClientRect()).filter((r) => r.right > 60 && r.left < view.w - 60);
    return seen[1] && seen[1].left + seen[1].width / 2 < view.w ? seen[1] : seen[0] || null;
  }

  // The timeline: every card is a time tunnel, with a portal at each end. It follows the
  // scroll straight through: at the left portal of the card in front, it dives in, glides
  // behind the card, shoots out of the right portal and across the screen, and comes
  // flying back in from the left to the next card's portal, in one unbroken flight (its
  // pace eases from leg to leg, never jumping). Stopped anywhere, it stays right there.
  // Out of the last one it falls onto the video cases instead (see tunnelExit).
  // Positions come from the cards' live rects: app.js turns them on a ring around the
  // spine, and their vertical edges stay vertical on screen, so the box is exact where it
  // matters, at the ends.
  const CARD_K = 0.82; // (the cards are laid out this much larger than they stand on the ring: app.js, the same)
  let storyPersp = 2000, storyCardH = 0;
  // (where the page is flown through there are no tunnels, but the road itself: the guide
  // flies down it from station to station: see stepPilot)
  const tunnelMode = () => !reduced && !view.dock && !!nodes.storyStage && tunnels.length > 1 && !roadMode();
  const roadMode = () => !reduced && !view.dock && doc.classList.contains('has-flight');
  const tunnelOn = () => section === 'historia' && tunnelMode();
  const tunnels = nodes.storyStage && nodes.tlItems.length > 1 ? nodes.tlItems.map((li) => {
    const mk = (cls, rings) => {
      const el = document.createElement('span');
      el.className = cls;
      el.setAttribute('aria-hidden', 'true');
      for (let n = 0; n < rings; n++) el.appendChild(document.createElement('i'));
      li.appendChild(el);
      return el;
    };
    return { li, card: li.querySelector('.tl-card') || li, pin: mk('tl-portal is-in', 4), pout: mk('tl-portal is-out', 4), wake: mk('tl-wake', 0), near: [false, false], wo: -1, wx: -1 };
  }) : [];
  // (the legs of a pass, as the fraction of a card's scroll where each one ends: into the
  // left portal, through the card, off the right edge of the screen, and in from the left
  // to the next card's portal; out of the last card it only clears its right portal, by last.
  // far: how far ahead of it the cards may be, in cards, for it to catch up along the pass;
  // fast: the pace, in cards a second, from which the page is leaping past them)
  const TUN = { dive: 0.15, inside: 0.46, off: 0.73, last: 0.6, far: 0.33, fast: 4 };
  const TILT = { hover: 0.22, fly: 1.32 }; // forward lean, at the portal and flying level
  const YAW = { hover: 0.9, fly: 1.25 }; // facing right, toward the way it flies
  let PORTAL = 0.033; // half a portal's width, in card widths (read from .tl-portal's --pw on resize)
  // Flying, it faces the way it goes. The passes (and the leg out of the last tunnel)
  // are laid out facing right, the way the page reads; scrolled back up they run
  // backward, so it turns round to face left instead of flying backward. m: 0 as laid
  // out, 1 turned round (see stepHeading).
  const head = { m: 0, to: 0, x: NaN, vx: 0, g: 0, pg: NaN, gw: 1, wasTun: false, along: NaN, lo: 0, hi: 1, face: NaN, mode: 0 };
  // Which arm reaches out ahead in flight: the one on the visitor's side (the right
  // arm flying right, the left one turned round), so the big head doesn't hide it.
  const leadOf = (s) => (s < 0 ? 1 - head.m : head.m);
  function storyPos() {
    const sec = nodes.storySec;
    if (!sec) return 0;
    const r = sec.getBoundingClientRect();
    return clamp01(-r.top / Math.max(1, r.height - window.innerHeight)) * (tunnels.length - 1);
  }
  // How fast the page is taking the cards on, in cards a second: by this frame's step and
  // by the scroll's pace over the last moments, whichever says more (see scrollPace).
  function storyPace(dt) {
    const sec = nodes.storySec;
    if (!sec) return 0;
    const v = Math.max(Math.abs(scrollD) / Math.max(dt, 1e-3), Math.abs(pace.v));
    return (v * (tunnels.length - 1)) / Math.max(1, sec.getBoundingClientRect().height - window.innerHeight);
  }
  // Where the cards are drawn: app.js eases its progress and writes it on the year rail.
  function storyF() {
    const v = nodes.rail ? parseFloat(nodes.rail.style.getPropertyValue('--p')) : NaN;
    return Number.isFinite(v) ? clamp01(v) * (tunnels.length - 1) : storyPos();
  }
  const tunH = () => clamp(storyCardH * 0.36, view.h * 0.12, 170);
  function cardBox(k) {
    const r = tunnels[k].card.getBoundingClientRect();
    return { l: r.left, r: r.right, t: r.top, b: r.bottom, cy: (r.top + r.bottom) / 2, w: r.width, h: r.height };
  }
  const hoverX = (c, h) => c.l - c.w * PORTAL - h * 0.36;
  // a card it can park at: its portal still clear of the screen's left edge (the
  // card in front always is; one turning away round the ring soon isn't)
  function hoverOK(k) {
    const rail = nodes.rail ? nodes.rail.getBoundingClientRect().left : 0;
    return hoverX(cardBox(k), tunH()) >= rail + tunH() * 0.25;
  }
  // The spot at the first portal (any card's, at the front of the ring): where it flies to
  // into the timeline, rising with the stage until it pins (as the hover on the card
  // there does) and riding up with it once the section scrolls away.
  function tunnelFront() {
    const r = nodes.storyStage.getBoundingClientRect();
    if (r.height < 10 || !storyCardH) return null;
    // (with the stage pinned and the page at rest, between two cards: the portal it
    // will park at; while the page still scrolls there, the front, which holds still.
    // The front too while it is still flying in from the hero: the pass takes it on from
    // there, where a spot that moved under the flight would be a jump)
    if (r.top <= 0 && r.bottom >= view.h - 1 && performance.now() - scrub.scrolledAt > 450 && !scrub.mid) {
      const st = tunnelAt(restCard(storyF()));
      return { x: st.x, y: st.cy + st.h * BODY_C, h: st.h, yaw: st.yaw, tun: true };
    }
    const top = r.top;
    const s = storyPersp / Math.max(1, storyPersp - 360);
    const w = tunnels[0].li.offsetWidth * CARD_K * s;
    const h = tunH();
    const x = hoverX({ l: r.left + r.width / 2 - w / 2, w }, h);
    return { x, y: top + r.height / 2 + h * BODY_C, h, yaw: YAW.hover, tun: true };
  }
  // How far the first card's portal has gone from the front, with the page already on
  // into the timeline (the ring turns its card away, up and to the left): the flight in
  // from the hero ends at the portal, not in front of the card. Up to a quarter of the
  // way to the next card, that is, and back at the front by half way: from there on the
  // front holds still. (No further than the portal can go and stay in view, nor than a
  // third of the way back to the edge: the flight in never turns back.)
  function frontDrift(v, room) {
    const w = 1 - smooth(clamp01((storyF() - 0.25) / 0.25));
    if (w <= 0) return { x: 0, y: 0 };
    const c = cardBox(0);
    const rail = nodes.rail ? nodes.rail.getBoundingClientRect().left : 0;
    return { x: Math.max((Math.max(hoverX(c, v.h), rail + v.h * 0.25) - v.x) * w, -room / 3), y: (c.cy + v.h * BODY_C - v.y) * w };
  }
  // The pass at g (card index + how far through it): the middle of the body, its size,
  // facing and lean, and whether it is behind the card.
  function tunnelAt(g, exiting) {
    const n = tunnels.length;
    const k = Math.min(Math.floor(g), n - 1);
    const ph = g - k;
    const h = tunH();
    const c = cardBox(k);
    const xIn = c.l + h * 0.55; // just inside: the feet past the left edge
    const xOut = c.r - h * 0.65; // the head at the right edge, still hidden
    const glide = (xOut - xIn) / (TUN.inside - TUN.dive); // its pace through the card
    let x, y = c.cy;
    if (ph < TUN.dive) {
      // from rest at the portal, speeding up into it until it reaches the glide's pace
      const u = ph / TUN.dive, D = xIn - hoverX(c, h), v = glide * TUN.dive;
      x = hoverX(c, h) + (3 * D - v) * u * u + (v - 2 * D) * u * u * u;
    } else if (ph < TUN.inside) {
      x = xIn + glide * (ph - TUN.dive);
    } else if (exiting) {
      // out of the last card: clear of the portal, where the fall takes over
      x = xOut + (c.r + c.w * PORTAL + h * 0.5 - xOut) * clamp01((ph - TUN.inside) / (TUN.last - TUN.inside));
    } else {
      // Across the screen: out of the right portal speeding up to a cruise, off the right
      // edge, and in from the left edge at that same cruise, braking at the next portal.
      // Each leg is a cubic matched in pace at its ends, so the flight never lurches.
      const L1 = TUN.off - TUN.inside, L2 = 1 - TUN.off;
      const c2 = cardBox(k + 1);
      const xEnd = view.w + h * 0.9, x0 = -h * 0.9, x1 = hoverX(c2, h);
      const D1 = Math.max(1, xEnd - xOut), D2 = Math.max(1, x1 - x0);
      const cruise = Math.min(1.6 * D2 / L2, 2.4 * D1 / L1); // px per unit of the card's scroll
      const herm = (p0, v0, p1, v1, u) => {
        const u2 = u * u, u3 = u2 * u;
        return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * v0 + (3 * u2 - 2 * u3) * p1 + (u3 - u2) * v1;
      };
      if (ph < TUN.off) {
        x = herm(xOut, glide * L1, xEnd, cruise * L1, (ph - TUN.inside) / L1);
      } else {
        x = herm(x0, cruise * L2, x1, 0, (ph - TUN.off) / L2);
        y = c2.cy;
      }
    }
    const fly = smooth(clamp01(ph / 0.07)) * (exiting ? 1 : 1 - smooth(clamp01((ph - 0.86) / 0.14)));
    const inLeg = ph < TUN.off || exiting;
    // how far it reaches ahead (the head, the fist under its chin) and behind (the
    // feet), upright or flying level; to the right and left (front, back) as it faces
    const ahead = h * (0.3 + 0.28 * fly), behind = h * (0.3 + 0.22 * fly);
    const front = ahead + (behind - ahead) * head.m, back = behind + (ahead - behind) * head.m;
    // behind the card (any part of it, or all of it)
    const over = inLeg && x + front > c.l && x - back < c.r;
    const hidden = inLeg && x - back > c.l && x + front < c.r;
    return { k, ph, x, cy: y, h, c, fly, front, back, tilt: TILT.hover + (TILT.fly - TILT.hover) * fly, yaw: YAW.hover + (YAW.fly - YAW.hover) * fly, over, hidden, inside: inLeg ? clamp01((x - c.l) / Math.max(1, c.r - c.l)) : -1 };
  }

  // Out in orbit (the orbit area, app.js: ORBIT) it has a spot in each beat, and moves
  // from one to the next with it: before the dawn; in the middle of the AI-DLC's loop;
  // by the platform, going up with the layer in focus; along the road of maturity, a step up
  // at each level; and at the table, for the talk. Its feet, as shares of the view.
  const roadUp = (t) => smooth(clamp01((t - 0.19) / 0.12)) + smooth(clamp01((t - 0.44) / 0.12)) + smooth(clamp01((t - 0.69) / 0.12)); // (engine.js: roadY)
  const orbitNow = () => window.abissalOrbit || { b: 0, sub: 0, warp: 0, phase: 0, layer: 0, road: 0 };
  function orbitSpot(i, sub) {
    switch (i) {
      case 0: return { x: 0.745, y: 0.8, h: Math.min(0.42, 400 / view.h), yaw: -0.4 };
      // (in the middle of the loop, turned to the gate of the phase in focus)
      case 1: return { x: 0.74, y: 0.505, h: 0.235, yaw: [-0.75, -0.4, 0.6][orbitNow().phase] };
      case 2: return { x: 0.925, y: 0.8 - 0.36 * clamp01((sub - 0.06) / 0.86), h: 0.21, yaw: -0.75 };
      case 3: {
        // (over each level it holds, turned to the visitor; between them it flies on)
        const t = sub <= 0 ? 0.125 : sub >= 1 ? 0.875 : orbitNow().road;
        // (they stand as one group in the middle of a wide window: style.css, .beat-road)
        const wide = Math.min(1, (1480 + 2 * 48) / view.w);
        return { x: 0.5 + (t - 0.5) * wide, y: 0.6 - 0.09 * roadUp(t), h: 0.18, yaw: 0.18 };
      }
      default: return { x: 0.74, y: 0.8, h: Math.min(0.42, 400 / view.h), yaw: -0.35 };
    }
  }
  // Going from one of those to the next, or along the road, it flies: it turns the way
  // it goes, leans into it, its legs and arms trailing, and flares back upright to stop,
  // facing the visitor again (see stepCruise). Speeds in body heights a second.
  //   k: how much it is flying; dir: which way (1 right); lean: of its axis toward +x
  //   (rad), and what that is as a tilt and a bank, the way it faces; up: climbing
  const cruise = { k: 0, dir: 1, vx: 0, vy: 0, ax: 0, lean: 0, tilt: 0, bank: 0, up: 0, x: NaN, y: 0, show: 0, sx: 0, sy: 0, arm: 0 };

  // Docked, at the contact: it gets on the top edge of the console as that comes up under
  // its corner, and goes up with it. Nothing there is ever behind it.
  // (off from there it leaves from where it was, whatever becomes of the console. With that scrolled
  // up out of sight, and it with it, it does not come down from over the top of the screen: it is
  // in its corner, there little by little)
  //   to: how far up it is; away: flying; lost: it was out of sight; seen: how much of it is there
  const ride = { k: 0, px: 0, out: 0, was: '', to: 0, away: false, lost: false, seen: 1 };
  function stepRide(dt) {
    const on = view.dock && section === 'contato' && !!nodes.terminal;
    ride.k += ((on ? 1 : 0) - ride.k) * damp(9, dt);
    if (ride.k < 0.002) ride.k = 0;
    if (ride.k > 0.998) ride.k = 1;
    const away = roaming();
    if (away !== ride.away) { ride.away = away; ride.lost = away && ride.out * ride.k > 0.5; ride.seen = ride.lost ? 0 : 1; }
    ride.seen = Math.min(1, ride.seen + dt / 0.28);
    let to = 0;
    if (away) to = ride.lost ? 0 : ride.to;
    else if (ride.k && nodes.terminal) {
      const T = nodes.terminal.getBoundingClientRect(), foot = window.innerHeight - 12;
      to = Math.max(0, foot - (T.top - 9));
      // (up at the bar it is out of sight)
      ride.out = smooth(clamp01((barBottom + 26 - (T.top - 9 - view.spot.h)) / 34));
    } else ride.out = 0;
    ride.to = to;
    ride.px = to * ride.k;
    const up1 = view.dock && !view.full && ride.px > 0.2 ? `0px ${(-ride.px).toFixed(1)}px` : '';
    if (up1 !== ride.was) { ride.was = up1; canvas.style.translate = up1; }
    const o = !view.dock ? '' : away ? (ride.seen < 1 ? smooth(ride.seen).toFixed(2) : '') : ride.out * ride.k > 0.01 ? (1 - ride.out * ride.k).toFixed(2) : ''; // (out flying, it is not up there on the console)
    if (canvas.style.opacity !== o) canvas.style.opacity = o;
  }

  function anchorFor(id, live) {
    const W = view.w, H = view.h;
    if (view.dock) { const D = view.spot; return { x: D.l + D.w / 2, y: D.t + D.h * 0.98 - (view.full ? ride.px : 0), h: D.h * 0.9, yaw: -0.25 }; } // (in its spot, the air round it left free)
    switch (id) {
      case 'historia': {
        const F = roadMode() && window.abissalFlight, G = F && F.guide;
        if (G && G.on) return { x: G.spot.x, y: G.spot.y + G.spot.h * BODY_C, h: G.spot.h, yaw: G.spot.yaw };
        const v = tunnelMode() && tunnelFront();
        if (v) return v;
        const r = nodes.rail ? nodes.rail.getBoundingClientRect() : null;
        const h = Math.min(H * 0.3, 270);
        return { x: Math.max(r ? r.left + 64 : 0, h * 0.4), y: H * 0.94, h, yaw: 0.55 };
      }
      case 'projetos': {
        if (gameOn()) {
          // where the flight has it, or will have it
          const F = window.abissalFlight, G = F && F.guide;
          if (G && G.on) return { x: G.spot.x, y: G.spot.y + G.spot.h * BODY_C, h: G.spot.h, yaw: G.spot.yaw };
          const h = H * 0.165;
          return { x: W * 0.5, y: H * 0.55 + h * BODY_C, h, yaw: Math.PI };
        }
        const h = Math.min(H * 0.18, 170), r = rowCard();
        if (r) return { x: r.left + r.width / 2, y: r.top + 1, h, yaw: -0.1 };
        return { x: W * 0.5, y: H * 0.3, h, yaw: -0.1 };
      }
      case 'ai-governada': {
        const O = orbitNow(), i = Math.floor(O.b), k = smooth(clamp01(O.b - i));
        const a = orbitSpot(i, k > 0 ? 1 : O.sub), b = k > 0 ? orbitSpot(i + 1, 0) : a;
        const mix = (key) => a[key] + (b[key] - a[key]) * k;
        return { x: mix('x') * W, y: mix('y') * H, h: mix('h') * H, yaw: mix('yaw') * (1 - cruise.k) + cruise.dir * 1.22 * cruise.k };
      }
      case 'contato': {
        // (the card's own place, even while it is still out of sight or on its way in:
        // see stepDeliver)
        const r = nodes.terminal ? homeRect() : null;
        const h = Math.min(H * 0.24, 220);
        // tucked against the card's lower-left corner, both hands on its edge
        if (r) {
          const x = r.left - h * 0.2, y = Math.min(r.bottom + h * 0.16, H * 0.96);
          // (clear: nothing over the spot; grip: and the card in its place, to hold)
          return { x, y, h, yaw: 0.6, clear: true, grip: deliv.st === 'home' };
        }
        return { x: W * 0.5, y: H * 0.85, h, yaw: 0.4 };
      }
      default: {
        // (off its pad, where there is one: it stands on that, wherever the view takes it)
        const h = Math.min(H * 0.46, 420), F = window.abissalFlight, P = live && F && F.pad && F.pad();
        // (it goes up with the view, the pad left behind below)
        const w = P && P.z > 6 ? 1 - smooth(clamp01((F.at - 0.02) / 0.05)) : 0;
        if (w > 0) { const k = 1 + (clamp(P.d / P.z, 0.6, 1.4) - 1) * w; return { x: W * 0.74 + (P.x - W * 0.74) * w, y: H * 0.84 + (P.y - H * 0.84) * w, h: h * k, yaw: -0.4 + view.turn }; }
        return { x: W * 0.74, y: H * 0.84, h, yaw: -0.4 + view.turn };
      }
    }
  }

  // How fine it is drawn. (Where the space has had to be made easier for the machine, so is the
  // guide, and its shadows are not cast anew at every frame: flight.js, watch.)
  function fineness() {
    view.dpr = Math.min(window.devicePixelRatio || 1, view.dock ? 2 : quality.dpr, view.dock ? 2 : Math.sqrt(4.5e6 / Math.max(1, view.w * view.h)), view.dock ? 2 : [2, 1.25, 1, 0.8][quality.ease]);
    // (a canvas given a size is emptied, be it the size it has: the bar of a phone's browser
    // coming and going is no reason to)
    if (canvas.width !== Math.floor(view.w * view.dpr) || canvas.height !== Math.floor(view.h * view.dpr) || renderer.getPixelRatio() !== view.dpr) {
      renderer.setPixelRatio(view.dpr);
      renderer.setSize(view.w, view.h, false);
    }
    pMat.uniforms.uPx.value = view.dpr;
  }

  function resize() {
    scrubReset();
    if (nodes.storyStage) storyPersp = parseFloat(getComputedStyle(nodes.storyStage).perspective) || 2000;
    storyCardH = Math.max(0, ...nodes.tlItems.map((n) => n.offsetHeight)) * (mqDock.matches ? 1 : CARD_K);
    const bar = $('.topbar');
    if (bar) barBottom = bar.getBoundingClientRect().bottom;
    view.dock = mqDock.matches;
    doc.classList.toggle('has-tunnels', tunnelMode());
    if (tunnels.length && tunnels[0].pin.offsetWidth) PORTAL = tunnels[0].pin.offsetWidth / 2 / Math.max(1, tunnels[0].li.offsetWidth);
    canvas.classList.toggle('is-dock', view.dock);
    hit.classList.toggle('is-dock', view.dock);
    if (!view.dock) view.full = false;
    canvas.classList.remove('is-full');
    canvas.style.translate = ride.was = '';
    const home = canvas.getBoundingClientRect(); // (the dock's own box)
    canvas.classList.toggle('is-full', view.full);
    const r = view.full ? canvas.getBoundingClientRect() : home;
    view.w = Math.max(1, r.width);
    view.h = Math.max(1, r.height);
    if (view.dock) {
      // the spot it stands in, inside the docked canvas (style.css: --dock-*)
      const cs = getComputedStyle(canvas), px = (k, d) => parseFloat(cs.getPropertyValue(k)) || d;
      view.spot = { l: px('--dock-l', 0) + home.left - r.left, t: px('--dock-t', 0) + home.top - r.top, w: px('--dock-w', view.w), h: px('--dock-h', view.h) };
    }
    fineness();
    camera.aspect = view.w / view.h;
    camera.updateProjectionMatrix();
    view.wpp = (2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2))) / view.h;
    goal = anchorFor(section);
    clearDust(); // (laid out for the old screen)
    if (view.dock && trans && trans.kind === 'hop') trans = null;
    if (view.dock) endCase();
    // (sat on an open case, or on its way there: the room over the card is another now)
    if (trans && trans.kind === 'case' && trans.perch.st !== 'wait') {
      sceneEl.style.paddingTop = '';
      const g = perchSpot();
      if (g) trans.perch.hp = perchRoom(g);
    }
    if (!trans && !pilot.on) snapTo(goal); // (in the air it is where it is flown)
    dirty = true;
  }

  // px (canvas space) -> world on the plane z
  function toWorld(px, py, z, out) {
    const k = (CAM_Z - z) / CAM_Z;
    out.set((px - view.w / 2) * view.wpp * k, (view.h / 2 - py) * view.wpp * k, z);
    return out;
  }
  function clientToCanvas(cx, cy) {
    if (!view.dock) return [cx, cy];
    const r = canvas.getBoundingClientRect();
    return [cx - r.left, cy - r.top];
  }

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  let section = 'inicio';
  let goal = null; // anchor we're heading to
  const at = { x: 0, y: 0, h: 1, yaw: 0 }; // eased, what is drawn
  const vel = { x: 0, y: 0 }; // px/s, the drift carries momentum like something adrift
  let trans = null; // { phase, t, toId, fromScale }
  let dirty = true;
  let time = 0;
  let lastInput = performance.now();
  const pointer = { x: -1, y: -1, has: false, at: 0 };
  const glance = { x: 0, y: 0, until: 0 };
  let focusTarget = null; // element the guide looks at when the visitor is still
  const look = { yaw: 0, pitch: 0 };
  const nod = { x: 0, v: 0 }; // keystroke nods: a damped spring on the head pitch
  let shakeT = 9; // seconds since a "no" head shake started
  const grip = { w: 0, box: { x: 0, y: 0, w: 0, h: 0 } }; // how firmly it holds the contact card (0..1), and where that card was from it, last held
  const tug = { x: 0, v: 0 }; // a jolt on the card when the focus moves: a springy wobble
  let tugAsked = 0; // when a pull was asked for before the hands were on the card
  let cardStyled = false;
  let cardTr = '', cardRo = ''; // (what was last written to it, so a still card isn't rewritten every frame)
  let cardDX = 0; // how far off its place the card is drawn right now (deliv.x as last written)
  // The contact card's entrance (see stepDeliver). st: 'home' (in its place), 'parked'
  // (out of sight off the left edge), 'fetch', 'push', 'tuck' (the guide bringing it in),
  // 'slide' (let go midway, it slides on into place by itself); x: how far the card is
  // from its place (px, never right of it); t: time into a leg; X0: where the push set
  // off; from: where the fetch set off
  const deliv = { st: 'home', x: 0, t: 0, X0: 0, from: null };
  // The card's own place: where it is drawn, less how far off it it is drawn (what is on
  // the page, not deliv.x, which may be a frame ahead of it)
  function homeRect() {
    const r = nodes.terminal.getBoundingClientRect();
    return { left: r.left - cardDX, right: r.right - cardDX, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
  }
  let scrollY = window.scrollY, scrollD = 0, scrollV = 0, lean = 0; // (scrollD: how far the page went in this frame)
  // The scroll's pace right now (px a second), quicker to tell than scrollV, which is
  // smoothed for the lean: the way it went after the earliest step of the last moments,
  // over the time since that step. So a wheel's notches count as what they are (a notch
  // on its own says nothing of a pace), and a steady scroll reads true from its second
  // frame.
  const pace = { t: new Float64Array(48), d: new Float64Array(48), i: 0, v: 0 }; // (48 frames: the last moments at any refresh rate)
  function scrollPace(now, d) {
    const n = pace.t.length;
    pace.i = (pace.i + 1) % n;
    pace.t[pace.i] = now;
    pace.d[pace.i] = d;
    let acc = 0, dir = 0, v = 0;
    for (let k = 0; k < n; k++) {
      const j = (pace.i - k + n) % n, dj = pace.d[j];
      if (now - pace.t[j] > 140) break;
      if (dj) {
        if (!dir) dir = Math.sign(dj);
        else if (Math.sign(dj) !== dir) break; // (it turned round: another go)
        if (k) v = (acc * 1000) / (now - pace.t[j]);
      }
      acc += dj;
    }
    pace.v = v;
  }

  function snapTo(a) {
    at.x = a.x; at.y = a.y; at.h = a.h; at.yaw = a.yaw;
    vel.x = vel.y = 0;
  }
  function placeRoot() {
    const s = (at.h * view.wpp) / modelH;
    toWorld(at.x, at.y, 0, root.position);
    root.scale.setScalar(s);
    lantern.position.set(0, modelH * 0.1, modelH * 0.35);
    lantern.intensity = (7 + 26 * dust.light) * s * s * (1 - shared.uDissolve.value * 0.8); // (and the blast on the floor lights it from below)
    // (the key hangs over it wherever it goes, its shadows drawn at the body's own scale)
    const span = at.h * view.wpp;
    key.target.position.copy(root.position).y += span * 0.5;
    key.position.copy(key.target.position).addScaledVector(pilot.lit > 0.001 ? pilot.key : KEY, span * 2);
    key.target.updateMatrixWorld();
    const sc = key.shadow.camera;
    if (Math.abs(sc.right - span * 0.82) > span * 0.02) {
      sc.right = sc.top = span * 0.82;
      sc.left = sc.bottom = -span * 0.82;
      sc.near = span * 0.6;
      sc.far = span * 3.4;
      sc.updateProjectionMatrix();
      key.shadow.normalBias = span * 0.0035;
    }
    // while it travels as mist the motes keep the body's size, even into a small stop
    pMat.uniforms.uScale.value = clamp((trans && trans.kind === 'send' ? trans.fromH : at.h) / 260, 0.55, 1.4);
    root.updateMatrixWorld(true);
    shared.uInvRoot.value.copy(root.matrixWorld).invert();
  }

  // ---------------------------------------------------------------------------
  // Transitions between sections
  // ---------------------------------------------------------------------------
  const OUT = 0.85, TRAVEL = 1.5, IN = 1.0, SPREAD = 0.5;

  // A cheap, smooth flow field: the "current" every mote drifts in.
  // Coordinates are in body heights, so it looks the same at any size.
  const flowV = [0, 0, 0];
  function flow(x, y, z, t) {
    flowV[0] = Math.sin(y * 1.7 + t * 0.6) + 0.5 * Math.sin(z * 2.3 + t * 0.37);
    flowV[1] = 0.45 + 0.6 * Math.sin(z * 1.9 + t * 0.5) + 0.4 * Math.sin(x * 2.1 - t * 0.43);
    flowV[2] = 0.5 * Math.sin(x * 1.3 + t * 0.31);
    return flowV;
  }

  function travelTo(id) {
    endCase();
    const prev = section;
    section = id;
    goal = anchorFor(id);
    const cfg = SECTIONS[id] || SECTIONS.inicio;
    if (reduced || view.dock) {
      // No journey: a puff in place (dock) or a plain cut (reduced motion).
      if (trans && trans.kind === 'hop') trans = null;
      snapTo(goal);
      setBase(cfg.base);
      if (!reduced && prev !== id) { if (dockWarp.t < 0) puff(); greet(id, cfg.greet); }
      dirty = true;
      wake(); // (with reduced motion the loop sleeps between inputs: draw the new spot now)
      return;
    }
    if (trans && trans.kind !== 'hop' && trans.phase !== 'in') {
      // a send, still in mist: bend it toward the new spot
      if (id !== 'contato') abandonSend();
      trans.toId = id;
      return;
    }
    placeRoot();
    hopTo(id, prev);
  }

  // A timed journey (menu links, leaps, a retarget): the same jump, fall and landing
  // as the scrolled ones, run by the clock from wherever the guide is right now.
  function hopTo(id, prev, skForce) {
    // (flying through a tunnel, or off its spot on a scrolled flight, it sets off from
    // there, still in the air)
    // (bringing the contact card in, it is on the jets wherever it is)
    const airborne = delivBusy() || (trans && trans.kind === 'hop' ? jr.air > 0.5 : scrub.mid && (jr.air > 0.5 || jr.fly > 0 || (jr.on && jr.pin < 0.5)));
    if (trans && trans.kind === 'send') settleSend(null);
    const sk = skForce || (tun.active || (prev === 'projetos' && gameOn()) ? 'hover' : airborne ? 'fall' : 'stand');
    const ek = endKind(id);
    // (turned round on a flight laid out the other way, it sets off facing the way it is)
    if (head.m > 0) { at.yaw = wrapPi(at.yaw * (1 - 2 * head.m)); head.m = head.to = 0; }
    const A = { x: at.x, y: at.y, h: at.h, yaw: at.yaw, tilt: wrapPi(tilt.rotation.x) }; // (the tilt unwound, so it always rights itself the short way)
    const B = anchorFor(id, true);
    const dist = Math.hypot(B.x - A.x, clamp(B.y, 0, view.h) - A.y);
    const tk = sk === 'stand' ? 0.32 : 0;
    const tf = 0.75 + Math.min(dist / 2200, 0.55);
    const ts = ek === 'butt' ? 0.45 : 0;
    const tg = ek === 'butt' ? 1.0 : ek === 'feet' ? 0.45 : 0;
    const dur = tk + tf + ts + tg;
    // Whose spot is it on? Still crouching, or only just sprung off (it crouches again
    // only while low over that spot): the one it was leaving. In mid-air: none, so it
    // keeps the snapshot. Nearly or fully down: the one it was heading to.
    const pq = trans && trans.kind === 'hop' ? trans.t / trans.dur : -1;
    const from = delivBusy() ? null
      : pq < 0 ? prev
      : pq < trans.ph.T0 ? trans.from
      : sk === 'fall' ? null
      : pq < (trans.ph.T0 + trans.ph.L) / 2 ? trans.from
      : prev;
    snapRig();
    trans = { kind: 'hop', phase: 'travel', t: 0, dur, toId: id, from, A, sk, ek, ph: { T0: tk / dur, L: (tk + tf) / dur, S: (tk + tf + ts) / dur } };
    jr.lastP = -1;
    scrub.mid = false;
    scrub.on = false;
    pAlpha.fill(0, 0, N_TRANSIT);
    shared.uDissolve.value = 0;
    dirty = true;
  }

  // What its jets have to work with here: how it hangs in the air is flown for real (see
  // HOVER). Units: body heights and seconds.
  const FLIGHT = {
    G: 4.4, // gravity (a body this size, at the site's pace)
    drag: 0.08, // air drag, quadratic, per body height
    tMax: 2.4, tMin: 0.25, // the thrust's range, in g
    spool: 0.07, // how fast the thrust follows the throttle (s)
    step: 1 / 240, // the physics step (s)
  };

  // Hovering where it rests out in space (SECTIONS' hover): just off the hero's floor
  // after the landing, and holding the contact card. It is a rigid body on its boots' jets
  // (gravity, drag, a thrust along its own long axis that spools up and down, that axis
  // turned with inertia), its flight computer holding it over its spot. The thrust never burns quite even (it breathes, and kicks a little off its
  // axis) and the computer can't know it ahead: it is always catching the body, so it
  // bobs, leans into a correction and rights itself, the flame flaring as it pushes. Its
  // hands on the card, the card's jolts pull it about too. Its legs hang easy, a little
  // straighter as the thrust pushes, swinging behind the body as it leans. On the hero it
  // sets off from its feet on the floor: the thrust takes its weight and it rises to its
  // height, the blast still raising the dust under it.
  // Units: body heights and seconds, from its spot (y up from where its
  // feet rest, z toward the camera), p its middle. Drawn as an offset of the body from
  // its spot (the resting spring keeps the spot) and its axis as the tilt.
  const HOVER = {
    kp: 5, kd: 3.2, // holding its spot: softer than the flight's, so it hunts a little
    wn: 7, zeta: 0.7, wMax: 3, // turning its axis: natural frequency, damping, top rate (rad/s)
    cone: 0.3, // the most it leans to correct (rad)
    breathe: 0.08, // how unevenly the thrust burns (share of it)
    kick: 0.3, // the flame's kick off its axis (body heights/s²)
    rise: 1.1, // off its feet: the time its height takes to come up (s)
    arm: 1.2, // its hands on the card: how much of the card's give they pass on to the body
    idle: 0.3, // the jets' flame wherever it rests in space, under all the rest (see stepJet)
  };
  const hov = { on: false, lift: 0, s: 0, p: [0, BODY_C, 0], v: [0, 0, 0], u: [0, 1, 0], om: [0, 0, 0], T: 0, Tn: 1, t: 0, acc: 0, tilt: 0, bank: 0, lag: 0, heavy: 0, card: { n: 0, x: 0, y: 0, vx: 0, vy: 0 } };
  const hUc = [0, 1, 0];
  function hoverStart(lift) {
    const floor = lift > 0; // (on the hero: from its feet)
    hov.on = true;
    hov.lift = lift;
    hov.s = floor ? 0 : 1;
    hov.p[0] = hov.p[2] = 0; hov.p[1] = BODY_C;
    hov.v.fill(0); // (every way in hands it over still: on its feet, or held at the card)
    hov.u[0] = hov.u[2] = 0; hov.u[1] = 1;
    hov.om.fill(0);
    hov.T = FLIGHT.G * (floor ? 0.9 : 1);
    hov.Tn = hov.T / FLIGHT.G;
    hov.acc = 0;
    hov.card.n = 0;
    hov.tilt = hov.bank = hov.lag = hov.heavy = 0;
    if (floor && gather.pin > 0.3) hov.s = -0.5; // (just down: a moment on its feet, and then up)
    hov.t = Math.random() * 100; // (its own unevenness each time)
  }
  function hoverStep(dt) {
    const F = FLIGHT, H = HOVER, p = hov.p, v = hov.v, u = hov.u, om = hov.om, uc = hUc, t = (hov.t += dt);
    // where it holds: over its spot, its height eased up off its feet
    hov.s = Math.min(1, hov.s + dt / H.rise);
    const ty = BODY_C + hov.lift * smooth(clamp01(hov.s));
    // the computer: back to the spot and still there, against gravity and drag
    const sp = Math.hypot(v[0], v[1], v[2]);
    const c0 = -H.kp * p[0] - H.kd * v[0] + F.drag * sp * v[0];
    const c1 = H.kp * (ty - p[1]) - H.kd * v[1] + F.G + F.drag * sp * v[1];
    const c2 = -H.kp * p[2] - H.kd * v[2] + F.drag * sp * v[2];
    let m = Math.hypot(c0, c1, c2);
    if (m < 1e-6) { uc[0] = 0; uc[1] = 1; uc[2] = 0; m = 0; } else { uc[0] = c0 / m; uc[1] = c1 / m; uc[2] = c2 / m; }
    const cc = Math.cos(H.cone);
    if (uc[1] < cc) {
      const hz = Math.hypot(uc[0], uc[2]) || 1, sn = Math.sin(H.cone);
      uc[0] = (uc[0] / hz) * sn; uc[2] = (uc[2] / hz) * sn; uc[1] = cc;
      m = Math.max(0, c0 * uc[0] + c1 * uc[1] + c2 * uc[2]);
    }
    const Tc = clamp(m, F.tMin * F.G, F.tMax * F.G);
    // turning its axis toward the command: a damped spring with a top rate (as flightStep)
    const dot = clamp(u[0] * uc[0] + u[1] * uc[1] + u[2] * uc[2], -1, 1);
    let ax = u[1] * uc[2] - u[2] * uc[1], ay = u[2] * uc[0] - u[0] * uc[2], az = u[0] * uc[1] - u[1] * uc[0];
    const sn = Math.hypot(ax, ay, az), ang = Math.acos(dot);
    if (sn > 1e-9) { ax /= sn; ay /= sn; az /= sn; } else ax = ay = az = 0;
    const k2 = H.wn * H.wn, c2d = 2 * H.zeta * H.wn;
    om[0] += (k2 * ang * ax - c2d * om[0]) * dt;
    om[1] += (k2 * ang * ay - c2d * om[1]) * dt;
    om[2] += (k2 * ang * az - c2d * om[2]) * dt;
    const ou = om[0] * u[0] + om[1] * u[1] + om[2] * u[2];
    om[0] -= ou * u[0]; om[1] -= ou * u[1]; om[2] -= ou * u[2];
    const wm = Math.hypot(om[0], om[1], om[2]);
    if (wm > H.wMax) { om[0] *= H.wMax / wm; om[1] *= H.wMax / wm; om[2] *= H.wMax / wm; }
    const nx = u[0] + (om[1] * u[2] - om[2] * u[1]) * dt, ny = u[1] + (om[2] * u[0] - om[0] * u[2]) * dt, nz = u[2] + (om[0] * u[1] - om[1] * u[0]) * dt;
    const nl = Math.hypot(nx, ny, nz);
    u[0] = nx / nl; u[1] = ny / nl; u[2] = nz / nl;
    // the thrust, lagging the throttle; and burning unevenly: it breathes, it kicks
    const align = clamp01((u[0] * uc[0] + u[1] * uc[1] + u[2] * uc[2] - 0.3) / 0.65);
    hov.T += (Math.max(F.tMin * F.G, Tc * smooth(align)) - hov.T) * (1 - Math.exp(-dt / F.spool));
    const T = hov.T * (1 + H.breathe * (0.55 * Math.sin(t * 1.9) + 0.3 * Math.sin(t * 4.7 + 1.3) + 0.15 * Math.sin(t * 11.3 + 0.4)));
    hov.Tn = T / F.G;
    const kx = H.kick * (0.7 * Math.sin(t * 0.83 + 0.5) + 0.3 * Math.sin(t * 2.9 + 2.1)), kz = H.kick * 0.5 * Math.sin(t * 0.61 + 1.7);
    // and Newton
    v[0] += (T * u[0] - F.drag * sp * v[0] + kx) * dt;
    v[1] += (T * u[1] - F.G - F.drag * sp * v[1]) * dt;
    v[2] += (T * u[2] - F.drag * sp * v[2] + kz) * dt;
    p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
    // (on the hero the floor is under it: its feet don't go through, and don't slide on it)
    if (hov.lift > 0 && p[1] < BODY_C * u[1]) {
      p[1] = BODY_C * u[1];
      if (v[1] < 0) v[1] = 0;
      const fr = Math.exp(-20 * dt);
      v[0] *= fr; v[2] *= fr;
    }
  }
  // At rest in a section it hovers in, the body is the physics' (a journey, the case
  // launch has it otherwise; a journey taking over or handing back
  // blends the body from its last frame: see snapRig).
  function stepHover(dt) {
    const cfg = SECTIONS[section];
    const want = !!cfg && cfg.hover != null && rigOK && !reduced && !view.dock && !jr.on && !(trans && (trans.kind === 'hop' || trans.kind === 'case'));
    // (out of it, or into a new one, with no journey taking the frame, as when a send's
    // mist is sent on elsewhere: the body eases over from its last frame, not in one)
    if (!want) {
      if (hov.on && !jr.on) snapRig();
      hov.on = false;
      return;
    }
    if (!hov.on || hov.lift !== cfg.hover) {
      if (hov.on && !jr.on) snapRig();
      hoverStart(cfg.hover);
    }
    // Its hands on the card: the card's give carries the body along, each change in the
    // card's speed passed on to it as it comes. So a jolt moves it with the card, about
    // as far, and leaves nothing behind once the card is still again. (gripCard writes
    // the card's give: -16 tug.x px across, 4 tug.x px down; here in body heights, y up.)
    const C = hov.card, ch = Math.max(at.h, 1), cx = (-tug.x * 16) / ch, cy = (-tug.x * 4) / ch;
    if (dt > 0 && C.n > 0) {
      const vx = (cx - C.x) / dt, vy = (cy - C.y) / dt;
      if (C.n > 1) {
        const k = section === 'contato' ? HOVER.arm * grip.w : 0;
        hov.v[0] += (vx - C.vx) * k;
        hov.v[1] += (vy - C.vy) * k;
      }
      C.vx = vx; C.vy = vy;
    }
    C.x = cx; C.y = cy;
    C.n = Math.min(C.n + 1, 2);
    if (dt > 0) {
      const n = Math.max(1, Math.ceil(dt / FLIGHT.step)), h = dt / n;
      for (let i = 0; i < n; i++) hoverStep(h);
    }
    // drawn: its axis as a lean and a bank against the way it faces, and
    // the legs swinging behind the lean
    const u = hov.u, yaw = at.yaw + look.yaw * 0.35;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const tl = Math.atan2(u[0] * fx + u[2] * fz, u[1]);
    if (dt > 0) hov.lag += (clamp((hov.tilt - tl) / dt * 0.25, -1, 1) - hov.lag) * damp(5, dt);
    // (they are heavy: they follow what the thrust does in the long run, not its every breath)
    if (dt > 0) hov.heavy += (clamp((hov.Tn - 1) * 3, -1, 1) - hov.heavy) * damp(2, dt);
    hov.tilt = tl;
    hov.bank = -Math.asin(clamp(u[0] * fz - u[2] * fx, -1, 1));
  }
  // Flying from beat to beat in the orbit area. Its place is the scroll's (see orbitSpot);
  // this is how its body goes there: what a craft on two jets does. To go anywhere it has
  // to lean that way, by what it takes to speed up and to push through the drag; to stop
  // it leans back. Turned the way it goes that is a forward lean and a flare; before it
  // has turned, a bank into the move, never away from it.
  const CRUISE = { g: 6.5, drag: 2.1, push: 0.8, max: 0.92, from: 0.22, full: 1.25 };
  function stepCruise(dt) {
    const C = cruise, on = hov.on && section === 'ai-governada';
    if (!on) {
      C.x = NaN;
      C.k = C.lean = C.tilt = C.bank = C.up = C.vx = C.vy = C.ax = C.show = 0;
      return;
    }
    if (dt <= 0) return;
    const h = Math.max(at.h, 1), dx = Number.isFinite(C.x) ? at.x - C.x : 0, dy = Number.isFinite(C.x) ? C.y - at.y : 0;
    C.x = at.x; C.y = at.y;
    const far = Math.abs(dx) > view.w * 0.3; // (the page jumped: that is no flight)
    const was = C.vx;
    C.vx += ((far ? 0 : dx / dt / h) - C.vx) * damp(11, dt);
    C.vy += ((far ? 0 : dy / dt / h) - C.vy) * damp(8, dt);
    C.ax += (clamp((C.vx - was) / dt, -14, 14) - C.ax) * damp(7, dt);
    const sp = Math.abs(C.vx);
    if (sp > CRUISE.from) C.dir = Math.sign(C.vx);
    const kT = smooth(clamp01((sp - CRUISE.from) / (CRUISE.full - CRUISE.from)));
    C.k += (kT - C.k) * damp(kT > C.k ? 6 : 3.4, dt);
    if (C.k < 1e-3 && kT === 0) C.k = 0;
    const climb = clamp01(C.vy / (sp + 0.6)); // (climbing, it stands up into it)
    const L = clamp(Math.atan2(CRUISE.push * C.ax + CRUISE.drag * C.vx, CRUISE.g), -CRUISE.max, CRUISE.max) * (1 - 0.4 * climb);
    C.lean += (L - C.lean) * damp(9, dt);
    const yaw = at.yaw + look.yaw * 0.35;
    C.tilt = C.lean * Math.sin(yaw);
    C.bank = -C.lean * Math.cos(yaw);
    C.up += (clamp(C.vy * 0.28, -0.22, 0.5) - C.up) * damp(6, dt);
    // Showing: an arm out to what the beat is about, the gate of the phase in focus or the
    // platform's layer; down again to fly on. (where those are on the screen: engine.js)
    const O = orbitNow(), b = Math.round(O.b), near = Math.abs(O.b - b) < 0.12;
    const want = near && (b === 1 || b === 2) && C.k < 0.25 && !oneShot ? 1 : 0;
    if (b === 1) [C.sx, C.sy, C.arm] = [[0.59, 0.46, armR], [0.615, 0.41, armR], [0.91, 0.42, armL]][O.phase];
    else if (b === 2) [C.sx, C.sy, C.arm] = [0.7, 0.71 - 0.098 * O.layer, armR];
    C.show += (want - C.show) * damp(want ? 3.4 : 6, dt);
  }
  // the arm it shows with: from its shoulder straight at the place, a touch toward the
  // visitor, not quite at full stretch, its hand open
  const shS = new THREE.Vector3(), shT = new THREE.Vector3(), shE = new THREE.Vector3();
  function applyShow() {
    const w = smooth(clamp01(cruise.show));
    if (w < 0.01 || !arms[cruise.arm]) return;
    const arm = arms[cruise.arm], s = armSide[cruise.arm];
    arm[0].getWorldPosition(shS);
    const len = shS.distanceTo(arm[1].getWorldPosition(shE)) + shE.distanceTo(arm[2].getWorldPosition(shT));
    toWorld(cruise.sx * view.w, cruise.sy * view.h, shS.z, shT);
    shT.sub(shS).normalize();
    shT.z += 0.42;
    shT.normalize().multiplyScalar(len * 0.93).add(shS);
    reach(arm, shT, w, shE.set(s * 0.5, -1, -0.3).normalize().transformDirection(model.matrixWorld));
    openHand(cruise.arm, w * 0.85);
  }

  // its legs, hanging easy under it: a little straighter as the thrust pushes (heavier),
  // swinging back as it leans forward and on as it leans back
  const hovP = newPose();
  function hoverPose() {
    mixPose(hovP, POSE.drift, POSE.drift, 0);
    const heavy = hov.heavy;
    hovP.thigh[2] += -0.07 * heavy + 0.35 * hov.lag;
    hovP.shin[2] += 0.05 * heavy + 0.25 * hov.lag;
    // (flying on: legs together and trailing, arms swept back; fast, one fist out ahead)
    if (cruise.k > 0) {
      mixPose(hovP, hovP, POSE.skim, cruise.k);
      const fast = smooth(clamp01((Math.abs(cruise.vx) - 2.4) / 2));
      if (fast > 0) mixPose(hovP, hovP, POSE.fly, fast * cruise.k);
    }
    return hovP;
  }

  // Where the current journey is heading: the section's spot, or a stop on the way.
  function transAnchor() {
    return anchorFor(trans.toId);
  }

  // Sending a message, in beats driven by the terminal:
  //   beginSend()  the guide turns to mist (the form waits for this)
  //   fire()       the transmission bursts out of the cloud churning in its place,
  //                and the mist gathers back into the body
  //   result(ok)   once re-formed: a dance, or a shaken head
  const SEND_TRAVEL = 1.1, SEND_SPREAD = 0.35;
  let sendDone = null; // resolves beginSend()'s promise
  // the centre of the cloud (anchor + half a body up), in world space
  function stopCentre(a, h, out) {
    return toWorld(a.x, a.y - h * 0.45, 0, out);
  }
  function settleSend(v) {
    if (sendDone) { const f = sendDone; sendDone = null; f(v); }
  }
  function cloudRect() {
    if (!trans || !trans.c) return null;
    const [x, y] = toCanvas(trans.c);
    const off = view.dock ? canvas.getBoundingClientRect() : { left: 0, top: 0 };
    return { left: off.left + x - 1, top: off.top + y - 1, width: 2, height: 2 };
  }
  function beginSend() {
    if (reduced || gameOn() || view.dock || trans || section !== 'contato' || !nodes.terminal || shared.uDissolve.value > 0.01) {
      return Promise.resolve(null);
    }
    settleSend(null);
    placeRoot();
    sampleSurface(tStart, tRel);
    trans = { kind: 'send', phase: 'out', t: 0, toId: 'contato', fromH: at.h, c: new THREE.Vector3() };
    sfx('dissolve');
    for (let i = 0; i < N_TRANSIT; i++) tDelay[i] = Math.random() * SPREAD;
    markInput(); // full frame rate for the show, even after a quiet spell
    return new Promise((res) => { sendDone = res; });
  }
  function sending() {
    return trans && trans.kind === 'send';
  }
  // A send that can't finish here (the visitor scrolled away): carry on as a normal journey.
  function abandonSend() {
    if (!sending()) return;
    settleSend(null);
    trans.kind = null;
    if (trans.phase === 'hold') {
      trans.phase = 'travel';
      trans.t = 0;
      for (let i = 0; i < N_TRANSIT * 3; i++) tStart[i] = pPos[i];
      for (let i = 0; i < N_TRANSIT; i++) tDelay[i] = Math.random() * SPREAD;
      seedCtrl();
    }
  }
  const guide = {
    caseIn,
    // (where it is drawn, for the space: flight.js)
    get at() { return at; },
    // (where it stands in that area, for whoever flies it there: px, its middle; none where it
    // has a way of its own to get there)
    seat(id) {
      if (reduced || (view.dock && !view.full)) return null;
      const A = anchorFor(id);
      return { x: A.x, y: A.y - A.h * BODY_C, h: A.h, yaw: A.yaw };
    },
    // (his whole video, thrown into the air by its visor: see cine)
    cinema: { can: () => cine.can(), open: (video, frame) => cine.open(video, frame), close: (gone, done) => cine.close(gone, done), get k() { return cine.k; }, get on() { return cine.on; } },
    // (where the palm it fires from is while it is out: px, or none)
    palm: () => (aimed.k > 0.3 ? aimed.at : null),
    // (and where the core in its chest is)
    heart: () => (nova.fx || (pulse.fx && pulse.fx.mesh.visible) ? toCanvas(nova.at) : null),
    // (in the middle of something it cannot be flown out of: a message going out, a case)
    tied: () => !!trans && trans.kind !== 'hop',
    away: () => gameOn() && !view.dock && section !== 'projetos' || !!trans || scrub.mid, // (not out there yet)
    // (what those that hunt it are made of: flight-arena.js)
    rival: () => (visor.rival ? visor.rival() : null),
    perchPoke,
    // (the show goes on to the open case: its video is the guide's to start, see perchBlast)
    perching: () => !!(trans && trans.kind === 'case'),
    beginSend,
    fire() {
      sfx('transmit');
      if (sending() && trans.phase !== 'in') {
        trans.fire = true;
        return cloudRect();
      }
      if (!reduced) { react('jump'); puff(); }
      return null;
    },
    result(ok) {
      if (sending()) {
        trans.fire = true;
        trans.result = !!ok;
        trans.greet = ok ? 'dance' : 'no';
        return;
      }
      outcome(ok ? 'dance' : 'no');
    },
    tick(now) {
      if (!begun || document.hidden) return false;
      if (running) { running = false; cancelAnimationFrame(raf); raf = 0; }
      driven = now;
      if (reduced && !trans && !dirty) return false;
      stepFrame(now);
      return !reduced || !!trans || dirty;
    },
  };
  function outcome(name) {
    if (name === 'no') { if (!reduced) shakeT = 0; setFace('sad', 1); }
    if (name === 'dance') setFace('surprised', 0.6);
    react(name);
  }
  window.avatarGuide = guide;

  function seedCtrl() {
    const a = transAnchor();
    const from = new THREE.Vector3(root.position.x, root.position.y, 0);
    const to = toWorld(a.x, a.y, 0, new THREE.Vector3());
    const dist = from.distanceTo(to);
    const lift = Math.max(dist * 0.35, a.h * view.wpp * 0.6);
    for (let i = 0; i < N_TRANSIT; i++) {
      tCtrl[i * 3] = (tStart[i * 3] + to.x) / 2 + (Math.random() - 0.5) * dist * 0.12;
      tCtrl[i * 3 + 1] = (tStart[i * 3 + 1] + to.y) / 2 + lift * (0.75 + Math.random() * 0.4);
      tCtrl[i * 3 + 2] = (Math.random() - 0.3) * dist * 0.15;
    }
  }

  function stepTransit(dt) {
    if (!trans) return;
    trans.t += dt;
    if (trans.kind === 'case') { stepPerch(trans, dt, sceneOpen()); return; }
    if (trans.kind === 'hop') {
      const p = clamp01(trans.t / trans.dur);
      const B = anchorFor(trans.toId, true);
      // while the page is still scrolling there, aim for the part of it on screen
      if (p < trans.ph.L) B.y = clamp(B.y, B.h * 0.9, view.h * 0.97);
      goal = B;
      // crouching for the take-off it stays on its spot, which may already be moving
      if (p < trans.ph.T0 && trans.from && trans.from !== trans.toId) {
        const S = anchorFor(trans.from, true);
        trans.A.x = S.x;
        trans.A.y = clamp(S.y, S.h * 0.9, view.h * 0.97);
      }
      if (trans.phase === 'travel' && p >= trans.ph.L) {
        trans.phase = 'in';
        setBase((SECTIONS[trans.toId] || SECTIONS.inicio).base);
      }
      if (trans.warp) warpFlight(p, trans.A, B, dt);
      else journeyAt(trans.A, B, p, trans.sk, trans.ek, trans.ph);
      if (p >= 1) {
        const toId = trans.toId;
        trans = null;
        if (toId === 'historia') setBase((SECTIONS[toId] || SECTIONS.inicio).base);
        greet(toId, (SECTIONS[toId] || SECTIONS.inicio).greet);
      }
      return;
    }
    const H = (trans.kind === 'send' ? trans.fromH : at.h) * view.wpp; // one body height in world units
    // A send happens beside the form: motes fade out at the card's left edge, as if
    // they slipped behind it, so none drift over the fields.
    let fence = null;
    if (trans.kind === 'send' && nodes.terminal && !view.dock) {
      const [ex] = clientToCanvas(nodes.terminal.getBoundingClientRect().left, 0);
      fence = (ex - view.w / 2) * view.wpp;
    }
    const fenced = (i, a) => {
      if (fence === null) return a;
      const lim = (fence * (CAM_Z - pPos[i * 3 + 2])) / CAM_Z - H * 0.02;
      return a * clamp01((lim - pPos[i * 3]) / (H * 0.06));
    };
    if (trans.phase === 'out') {
      // the body evaporates from the feet up; motes lift off and start to drift
      const k = clamp01(trans.t / OUT);
      shared.uDissolve.value = ease(k);
      for (let i = 0; i < N_TRANSIT; i++) {
        const own = clamp01((k - tDelay[i] * 0.8) / 0.6);
        const sx = tStart[i * 3], sy = tStart[i * 3 + 1], sz = tStart[i * 3 + 2];
        const f = flow(sx / H, sy / H, sz / H + phase[i * 3], time);
        const d = own * own * H * 0.18;
        pPos[i * 3] = sx + f[0] * d;
        pPos[i * 3 + 1] = sy + f[1] * d + own * H * 0.06;
        pPos[i * 3 + 2] = sz + f[2] * d;
        pAlpha[i] = fenced(i, own * 0.7);
      }
      if (k >= 1) {
        trans.phase = trans.kind === 'send' ? 'hold' : 'travel';
        trans.t = 0;
        for (let i = 0; i < N_TRANSIT * 3; i++) tStart[i] = pPos[i];
        if (trans.kind === 'send') {
          stopCentre(anchorFor('contato'), trans.fromH, trans.c);
          settleSend(cloudRect());
        }
      }
      return;
    }
    if (trans.phase === 'hold') {
      // a churning cloud where it stood (nudged away from the form), while the
      // terminal compiles the message
      stopCentre(anchorFor('contato'), trans.fromH, trans.c);
      trans.c.x -= H * 0.18;
      const c = trans.c;
      const R = H * 0.3;
      const blend = ease(clamp01(trans.t / 0.6));
      const breathe = 1 + 0.12 * Math.sin(time * 3.1);
      for (let i = 0; i < N_TRANSIT; i++) {
        const p0 = phase[i * 3], p1 = phase[i * 3 + 1], p2 = phase[i * 3 + 2];
        const sp = 1.5 * (0.7 + 0.6 * (p1 / (Math.PI * 2)));
        const a = p0 + time * sp;
        const rr = R * breathe * (0.3 + 0.7 * (p2 / (Math.PI * 2)));
        const sx = c.x + Math.cos(a) * rr;
        const sy = c.y + Math.sin(a * 0.8 + p1) * rr * 0.7 + Math.sin(time * 1.3 + p2) * R * 0.08;
        const sz = c.z + Math.sin(a) * rr * 0.6;
        pPos[i * 3] = tStart[i * 3] + (sx - tStart[i * 3]) * blend;
        pPos[i * 3 + 1] = tStart[i * 3 + 1] + (sy - tStart[i * 3 + 1]) * blend;
        pPos[i * 3 + 2] = tStart[i * 3 + 2] + (sz - tStart[i * 3 + 2]) * blend;
        pAlpha[i] = fenced(i, 0.72);
      }
      shared.uDissolve.value = 1;
      // fired (or a lost signal: never strand the guide): the mist is thrown outward
      // with the transmission, then gathers back into the body
      if (trans.fire || trans.t > 5) {
        trans.phase = 'travel';
        trans.t = 0;
        for (let i = 0; i < N_TRANSIT * 3; i++) {
          tStart[i] = pPos[i];
          const d = pPos[i] - (i % 3 === 0 ? c.x : i % 3 === 1 ? c.y : c.z);
          // outward, but only ever away from the form on x
          tCtrl[i] = pPos[i] + (i % 3 === 0 ? -Math.abs(d) : d) * 1.4;
        }
        for (let i = 0; i < N_TRANSIT; i++) tDelay[i] = Math.random() * SEND_SPREAD;
      }
      return;
    }
    // Destination is live, so a moving anchor (the project deck) or a retarget is followed.
    goal = transAnchor();
    snapTo(goal);
    placeRoot();
    root.updateMatrixWorld(true);
    const m = root.matrixWorld.elements;
    if (trans.phase === 'travel') {
      // a loose cloud carried by the current: it billows mid-way and gathers at the end
      const TR = trans.kind === 'send' ? SEND_TRAVEL : TRAVEL;
      const total = TR + (trans.kind === 'send' ? SEND_SPREAD : SPREAD);
      for (let i = 0; i < N_TRANSIT; i++) {
        const raw = clamp01((trans.t - tDelay[i]) / TR);
        const k = ease(raw);
        const rx = tRel[i * 3], ry = tRel[i * 3 + 1], rz = tRel[i * 3 + 2];
        const ex = m[0] * rx + m[4] * ry + m[8] * rz + m[12];
        const ey = m[1] * rx + m[5] * ry + m[9] * rz + m[13];
        const ez = m[2] * rx + m[6] * ry + m[10] * rz + m[14];
        const u = 1 - k;
        const billow = Math.sin(Math.PI * raw) * H * 0.3;
        const p0 = phase[i * 3], p1 = phase[i * 3 + 1], p2 = phase[i * 3 + 2];
        const ox = billow * Math.sin(raw * 4.2 + p0 + time * 0.7);
        const oy = billow * 0.7 * Math.sin(raw * 3.4 + p1 + time * 0.55);
        const oz = billow * 0.6 * Math.sin(raw * 2.7 + p2);
        pPos[i * 3] = u * u * tStart[i * 3] + 2 * u * k * tCtrl[i * 3] + k * k * ex + ox;
        pPos[i * 3 + 1] = u * u * tStart[i * 3 + 1] + 2 * u * k * tCtrl[i * 3 + 1] + k * k * ey + oy;
        pPos[i * 3 + 2] = u * u * tStart[i * 3 + 2] + 2 * u * k * tCtrl[i * 3 + 2] + k * k * ez + oz;
        pAlpha[i] = fenced(i, 0.6 + 0.25 * Math.sin(Math.PI * raw));
      }
      shared.uDissolve.value = 1;
      if (trans.t >= total) {
        trans.phase = 'in';
        trans.t = 0;
        const cfg = SECTIONS[trans.toId] || SECTIONS.inicio;
        setBase(cfg.base);
        sfx('reform');
      }
      return;
    }
    // 'in': the mist condenses into the body, swirling inward as it fades
    const k = clamp01(trans.t / IN);
    shared.uDissolve.value = 1 - ease(k);
    const swirl = (1 - k) * (1 - k) * H * 0.1;
    for (let i = 0; i < N_TRANSIT; i++) {
      const rx = tRel[i * 3], ry = tRel[i * 3 + 1], rz = tRel[i * 3 + 2];
      const a = phase[i * 3] + k * 3;
      pPos[i * 3] = m[0] * rx + m[4] * ry + m[8] * rz + m[12] + Math.cos(a) * swirl;
      pPos[i * 3 + 1] = m[1] * rx + m[5] * ry + m[9] * rz + m[13] + swirl * 0.5;
      pPos[i * 3 + 2] = m[2] * rx + m[6] * ry + m[10] * rz + m[14] + Math.sin(a) * swirl;
      pAlpha[i] = fenced(i, Math.pow(1 - k, 1.6) * 0.8);
    }
    if (k >= 1) {
      const cfg = SECTIONS[trans.toId] || SECTIONS.inicio;
      const wasSend = trans.kind === 'send';
      const hello = trans.greet || (wasSend ? null : cfg.greet);
      const toId = trans.toId;
      trans = null;
      pAlpha.fill(0, 0, N_TRANSIT);
      shared.uDissolve.value = 0;
      if (wasSend) { if (hello) outcome(hello); }
      else greet(toId, hello);
    }
  }

  // ---------------------------------------------------------------------------
  // Journeys scrubbed by the scroll
  // ---------------------------------------------------------------------------
  // Between two sections the journey is a pure function of the scroll position:
  // scroll down and the guide jumps (or falls) to the next spot and lands there;
  // scroll back and it all plays in reverse. u is a continuous section index:
  // whole numbers are plateaus (solid at that section), fractions are partway.
  // Time-based journeys (menu jumps, the send) take over while
  // they run and hand back here when they're done.
  const ORDER = $$('main > section').map((el) => el.id).filter((id) => SECTIONS[id]);
  const ZONE = 0.3; // half-length of a journey, in viewport heights
  const FOLLOW = 7; // how closely a journey follows the scroll (per second)
  // (t: where the scroll itself is; span: the first zone's length in px)
  const scrub = { on: false, u: 0, t: 0, span: 1, mid: false, zone: -1, leap: false, greeted: null, tops: null, topsAt: 0, scrolledAt: 0, dir: 0, lastY: 0 };
  // section tops are cached: drop them whenever the layout changes
  if ('ResizeObserver' in window && document.querySelector('main')) {
    new ResizeObserver(() => { scrub.tops = null; }).observe(document.querySelector('main'));
  }
  let jumping = false;
  // Flown by hand (flight.js), from any section into any other: the page follows out of sight,
  // and no journey between sections is its own. It only knows by which of them it is, so that
  // it is in its place there when it lands.
  const roaming = () => { const F = gameOn() && window.abissalFlight; return !!(F && F.abroad); };
  function stepRoam(now) {
    if (trans && trans.kind === 'hop') { trans = null; snapRig(); }
    if (trans) return;
    jumping = scrub.leap = scrub.mid = scrub.on = false;
    const id = ORDER[Math.round(scrubTarget(now))];
    if (!id || id === section) return;
    section = id;
    focusKey = null;
    goal = anchorFor(section);
    setBase((SECTIONS[section] || SECTIONS.inicio).base);
  }
  function scrubReset() { scrub.tops = null; }
  function scrubbing() {
    return !reduced && !view.dock && !trans && !jumping && !roaming() && ORDER.length > 1;
  }
  function scrubTarget(now) {
    const vh = window.innerHeight, sy = window.scrollY;
    if (!scrub.tops || now - scrub.topsAt > 1500) {
      scrub.tops = ORDER.map((id) => document.getElementById(id).getBoundingClientRect().top + sy);
      scrub.topsAt = now;
    }
    const tops = scrub.tops;
    const end = document.documentElement.scrollHeight;
    const maxS = end - vh;
    for (let i = 0; i < ORDER.length - 1; i++) {
      const next = i + 2 < tops.length ? tops[i + 2] : end;
      let z = Math.min(vh * ZONE, (tops[i + 1] - tops[i]) * 0.45, (next - tops[i + 1]) * 0.45);
      // the section line the menu uses: 45% down the viewport. Off the projects it sets
      // off as soon as their stage starts to scroll away.
      let b = tops[i + 1] - vh * 0.45;
      if (ORDER[i] === 'projetos') b = Math.min(b, tops[i + 1] - vh + z);
      // Into the timeline it reaches the first portal just as the stage pins (before
      // that the card is still rising into place). Out of it, it flies through the last
      // card as soon as the stage lets go, while that card is still in view.
      if (ORDER[i + 1] === 'historia' && tunnelMode()) b = Math.max(b, tops[i + 1] - z);
      if (ORDER[i] === 'historia' && tunnelMode()) b = tops[i + 1] - vh + z;
      // (off its pad as soon as the view sets off, and with it on the road well before the
      // first station)
      if (ORDER[i + 1] === 'historia' && roadMode()) { z = 0.33 * vh; b = tops[i + 1] - vh * 0.65; }
      // Into the orbit area: the whole screenful between the two stages, which is the jump
      // (app.js: placeWarp).
      if (warpNext(i)) { z = 0.5 * vh; b = tops[i + 1] - z; }
      z = Math.max(24, Math.min(z, maxS - b));
      if (!i) scrub.span = 2 * z;
      if (sy <= b - z) return i;
      if (sy < b + z) return i + (sy - (b - z)) / (2 * z);
    }
    return ORDER.length - 1;
  }
  function stepScrub(dt, now) {
    if (roaming()) { stepRoam(now); return; }
    if (jumping && now - scrub.scrolledAt > 320 && !trans) { jumping = false; scrub.leap = false; }
    // a leap (keyboard, scrollbar) keeps steering toward the section under the scroll
    if (jumping && scrub.leap && trans && trans.phase !== 'in') {
      const id = ORDER[Math.round(scrubTarget(now))];
      if (id && id !== trans.toId) travelTo(id);
    }
    if (!scrubbing()) {
      if (scrub.on) {
        scrub.on = false;
        scrub.mid = false;
      }
      return;
    }
    const t = scrub.t = scrubTarget(now);
    if (!scrub.on) {
      // hand-over: start solid where the last journey left it
      scrub.on = true;
      scrub.u = Math.max(0, ORDER.indexOf(section));
      scrub.greeted = section;
    }
    // A leap the scroll can't show (keyboard, find-in-page, scrollbar): travel directly.
    if (Math.abs(t - scrub.u) > 1.25) {
      const id = ORDER[Math.round(t)];
      jumping = true;
      scrub.leap = true;
      scrub.scrolledAt = now;
      travelTo(id);
      scrub.on = false;
      return;
    }
    // (Out of the timeline again with the pass still inside the last card, where it was
    // handed it on the way back up: the way out goes on from there, not from the portal.)
    const hi = ORDER.indexOf('historia');
    if (hi >= 0 && scrub.u === hi && t > hi && tunnelMode() && tun.active && tun.g > tunnels.length - 1) {
      scrub.u = hi + EXIT_PASS * (tun.g - (tunnels.length - 1)) / TUN.last;
    }
    // Left halfway: settle softly at the nearer section. Otherwise follow the scroll
    // closely, smoothing out the steps of a mouse wheel. (Leaving the projects, their
    // stage is already scrolling away: it goes on instead of back.)
    const f = t - Math.floor(t);
    const idle = now - scrub.scrolledAt > 450 && f > 0 && f < 1;
    const onward = ORDER[Math.floor(t)] === 'projetos' && nodes.workStage && nodes.workStage.getBoundingClientRect().top < -40;
    const pi = ORDER.indexOf('projetos');
    const warping = warpNext(pi); // (the jump is the scroll's all the way, there and back: see warpFlight)
    // (in the jump, stopped halfway, it flies on among the streaks, where the page is)
    const held = warping && Math.floor(t) === pi;
    let target = idle && !held ? (onward ? Math.ceil(t) : Math.round(t)) : t;
    // Once it has settled ahead, scrolling on the same way doesn't pull it back into
    // the air: it waits there for the scroll to catch up. (With the page outside the
    // zone there is nothing to wait for: it comes to rest on that end. A nudge the
    // other way as it arrived would otherwise leave it short of it, half crouched.)
    if (!idle && f > 0 && scrub.dir > 0 && t < scrub.u && scrub.u <= Math.floor(t) + 1) target = scrub.u;
    if (!idle && f > 0 && scrub.dir < 0 && t > scrub.u && scrub.u >= Math.ceil(t) - 1) target = scrub.u;
    scrub.u += (target - scrub.u) * damp(idle ? 2.4 : FOLLOW, dt);
    if (Math.abs(target - scrub.u) < 2e-4) scrub.u = target;
    // (Into the timeline it has arrived once it is all but at the first portal, with
    // the page at the pin or past it: the pass takes it on from there. The last of the
    // brake is a long while, and the card would be turning away under it meanwhile.)
    if (t >= 1 && scrub.u < 1 && scrub.u > 1 - CROSS.DONE && ORDER[1] === 'historia' && tunnelMode()) scrub.u = 1;

    const N = ORDER.length;
    let i = Math.min(Math.floor(scrub.u), N - 2);
    let p = clamp01(scrub.u - i);
    const side = p < 0.5 ? ORDER[i] : ORDER[i + 1];
    if (side !== section) {
      // halfway there it belongs to the next section (its clips, what it looks at)
      section = side;
      focusKey = null;
      goal = anchorFor(section);
      setBase((SECTIONS[section] || SECTIONS.inicio).base);
    }
    if (p < 1e-3 || p > 1 - 1e-3) {
      scrub.mid = false;
      if (scrub.greeted !== section) {
        scrub.greeted = section;
        greet(section, (SECTIONS[section] || SECTIONS.inicio).greet);
      }
      return;
    }
    // In between, the body travels in plain sight, as a pure function of the scroll.
    // (Straight from one zone's flight into the next one's, a leap of the page with no
    // rest between them, is a new journey as well: from wherever it is.)
    // (From the road on into the projects it is one flight: the pilot's all the way.)
    if (ORDER[i] === 'historia' && ORDER[i + 1] === 'projetos' && roadMode()) { scrub.mid = false; return; }
    if (!scrub.mid || scrub.zone !== i) {
      scrub.mid = true;
      scrub.zone = i;
      jr.lastP = -1;
      snapRig();
    }
    const idA = ORDER[i], idB = ORDER[i + 1];
    if (idA === 'inicio' && idB === 'historia' && tunnelMode()) { heroCross(p, idB, dt); return; }
    if (idA === 'historia' && tunnelMode()) {
      // Back up into the timeline, it is the pass's again as soon as the page is there and
      // it is in the last card, no further behind the cards than the pass can make up
      // calmly (TUN.far): the pass goes on from where it is, with the cards. (The zone's
      // own way back to the portal is a long while: the cards would have turned away
      // meanwhile, and the pass be left to catch up with them in a streak.) With the cards
      // already well ahead (a fling, a leap of the page) it comes out of the last card
      // first, and goes to them from its portal (tun.leap: see stepTunnel). So too while
      // the page is still leaping (TUN.fast): the pass would be flung along with it, round
      // the screen and back, and the page may be past the timeline before it is anywhere.
      const g0 = head.g; // (where it is along the pass, as of the last frame)
      const gap = g0 - storyF();
      const out = TUN.last * (p / EXIT_PASS) < 0.02; // all but back at the portal
      const calm = storyPace(dt) < TUN.fast;
      if (t <= i && tun.active && g0 < tunnels.length - 1 + TUN.inside && ((calm && gap <= TUN.far) || out)) {
        tun.g = g0;
        tun.wait = false;
        tun.ease = 1;
        tun.leap = gap > TUN.far;
        scrub.u = i;
        scrub.mid = false;
        return;
      }
      tunnelExit(p, idB);
      return;
    }
    if (warpNext(i)) { warpFlight(p, anchorFor(idA, true), anchorFor(idB, true), dt); return; }
    const sk = idA === 'ai-governada' ? 'hover' : 'stand', ek = endKind(idB); // (in orbit it is on its jets already)
    const ph = scrubPhases(sk, ek);
    if (idB === 'historia' && roadMode()) ph.T0 = 0.055; // (off with the view, not after it)
    journeyAt(anchorFor(idA, true), anchorFor(idB, true), p, sk, ek, ph);
  }

  // Into the timeline (scrubbed by the scroll, like the pass itself): off its spot on the
  // jets and flat out to the left, straight off the left edge of the screen; out of sight
  // it brakes hard and turns round, and comes back in by that same edge, flying right to
  // the first card's portal and braking to hover there, facing it (the pass takes over
  // from that hover). Out it speeds up evenly and in it brakes evenly, at one pace at the
  // edge both ways (the legs share the zone by their lengths), so the flight never
  // lurches. Scrolled back, it is the same way in reverse.
  // (T0: the lift-off's share of the zone; LT: the turn's out of sight, of the rest; V: the
  // fastest it flies out to the edge, in its own heights a second, and BRAKE: the fastest
  // it can still stop from; DONE: the last of the zone, where it is as good as arrived)
  const CROSS = { T0: 0.1, LT: 0.07, V: 50, BRAKE: 15, DONE: 0.025 };
  // Into the zone from wherever it was. The flight is kept as laid out, the turn out of
  // sight included: only how far off that end's spot it was is carried along, fading out
  // as the rig's blend does and as the flight nears the turn (measured from the spot, not
  // from the flight, so a first frame that is already well on its way doesn't drag the
  // turn back on screen). Two things are not flown that way (skip): from far off the
  // hero's spot, or with the first frame already past the turn, it glides onto the flight
  // as any journey taking over does. And taken back up from the timeline faster than it
  // could fly out to the edge and round (heroCross: rush), it doesn't follow the flight
  // out at all, which would be a streak across the screen and back, or a loop in
  // mid-screen. It brakes and waits where it is (hold), turning to fly on to its spot,
  // and is taken along when the flight comes past (rush 1). With its spot on its way, or
  // all but, it goes straight there instead, facing the way it flies (rush 2). Either
  // way its facing is its own from there, not the flight's (see heroCross).
  const crossOff = { x: 0, y: 0, h: 0, yaw: 0, p: -1, far: false, x0: 0, hold: NaN, soft: 0, rush: 0, v: 0 }; // (p: the last frame's, to tell a new entry; v: its pace, px a second)
  function crossPlace(x, y, h, yaw, E, paged, skip, xTurn, to, again) {
    if (!again && (jr.lastP < 0 || jr.lastP !== crossOff.p)) {
      const k = snap.k < 1 ? 1 : 0;
      let dy = snap.at.y - E.y;
      // (the portal's end moves with the page: what the page went by in this frame is
      // not how far off it was, so at the portal it stays with it)
      if (paged) dy += clamp(-dy, Math.min(0, -scrollD), Math.max(0, -scrollD));
      crossOff.x = (snap.at.x - E.x) * k;
      crossOff.y = dy * k;
      crossOff.h = (snap.at.h - E.h) * k;
      crossOff.yaw = wrapPi(snap.at.yaw - E.yaw) * k;
      crossOff.x0 = x;
      crossOff.far = skip || (!to && Math.abs(crossOff.x) > E.h * 0.5);
      crossOff.hold = NaN;
      crossOff.rush = 0;
      if (crossOff.far && k && to) {
        // (it brakes within half its height, and in view; it starts off again as the
        // flight nears)
        crossOff.hold = Math.min(Math.max(snap.at.x - snap.at.h * 0.5, Math.min(snap.at.x, snap.at.h * 0.45)), to.x);
        crossOff.soft = Math.min(to.h * 0.6, to.x - crossOff.hold);
        crossOff.rush = 1;
        if (crossOff.soft < to.h * 0.25) { crossOff.hold = to.x; crossOff.soft = 0; crossOff.rush = 2; }
        // From here its facing is read as on the leg it will fly, the one from the edge
        // to its spot: the mirror image of the other leg's, turned round, is the same
        // facing, so nothing shows.
        head.m = 1 - head.m;
        head.to = 1 - head.to;
        head.vx = 0;
        snap.at.yaw = -snap.at.yaw;
        snap.hm = 1 - snap.hm;
      }
    }
    if (crossOff.far) {
      if (Number.isFinite(crossOff.hold)) {
        const b = crossOff.hold, s = crossOff.soft, u = x - b;
        if (u >= s) crossOff.hold = NaN; // (the flight has come past: with it from here)
        else x = b + (u <= -s ? 0 : ((u + s) * (u + s)) / (4 * s));
      }
      Object.assign(at, { x, y, h, yaw });
      snapAt();
      return;
    }
    const r = (1 - Math.min(1, snap.k)) * clamp01((x - xTurn) / Math.max(1, crossOff.x0 - xTurn));
    at.x = x + crossOff.x * r;
    at.y = y + crossOff.y * r;
    at.h = h + crossOff.h * r;
    at.yaw = yaw + crossOff.yaw * r;
  }
  function heroCross(p, idB, dt) {
    const A = anchorFor('inicio', true), B = anchorFor(idB, true);
    // (the flight is laid out to the front, which holds still; its end goes with the
    // first card's portal: see frontDrift)
    const bx = B.x, by = B.y;
    if (B.tun) { const d = frontDrift(B, B.x + B.h * 0.9); B.x += d.x; B.y += d.y; }
    const P = jr.pose || (jr.pose = newPose());
    jr.on = true;
    vel.x = vel.y = 0;
    jr.pitch = jr.squash = jr.hop = 0;
    jr.w = 1;
    if (p < CROSS.T0) { // lifting off: a crouch, the jets lighting
      const u = p / CROSS.T0;
      crossPlace(A.x, A.y, A.h, A.yaw, A, false, false, -A.h * 0.9, null, false);
      mixPose(P, POSE.crouch, POSE.crouch, 0);
      jr.w = smooth(clamp01(u / 0.7));
      jr.pin = 1;
      jr.air = jr.tilt = jr.fly = 0;
      jr.pitch = 0.16 * Math.sin(Math.PI * u);
      jr.squash = 0.07 * Math.sin(Math.PI * u);
      jr.jet = 0.4 * smooth(u);
      jr.lastP = crossOff.p = p;
      crossOff.v = 0;
      head.along = 0;
      return;
    }
    const q = (p - CROSS.T0) / (1 - CROSS.T0);
    // the legs: out to just past the left edge, and back in from there to the portal
    const D1 = Math.max(1, A.x + A.h * 0.9), D2 = Math.max(1, bx + B.h * 0.9);
    const LT = CROSS.LT, L1 = ((1 - LT) * D1) / (D1 + D2), L2 = 1 - LT - L1, back = L1 + LT;
    const cruise = (2 * (D1 + D2)) / (1 - LT); // px per unit of the zone, at the edge
    const h = A.h + (B.h - A.h) * smooth(clamp01(q / 0.9));
    const xOff = -h * 0.9; // clear of the edge
    const herm = (p0, v0, p1, v1, u) => {
      const u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * v0 + (3 * u2 - 2 * u3) * p1 + (u3 - u2) * v1;
    };
    let x;
    if (q < L1) x = herm(A.x, 0, xOff, -cruise * L1, q / L1);
    else if (q < back) x = herm(xOff, -cruise * LT, xOff, cruise * LT, (q - L1) / LT); // (out of sight: a hard brake and back)
    else x = herm(xOff, cruise * L2, B.x, 0, (q - back) / L2);
    // its height: up off the spot to fly level with the portal (as the stage rises
    // into place), and onto the portal at the end
    const yL = Math.min(A.y - A.h * 0.15, Math.max(by, barBottom + h * 0.7));
    let y = A.y + (yL - A.y) * smooth(clamp01(q / (L1 * 0.5)));
    y += (B.y - y) * smooth(clamp01((q - back) / L2));
    // flat out in between: head first to the left, the jets burning hard; turned round
    // out of sight; head first back in, righting itself to the hover at the portal
    const up = smooth(clamp01(q / 0.15)), turn = smooth(clamp01((q - L1) / LT));
    const endK = smooth(clamp01((q - (1 - L2 * 0.52)) / (L2 * 0.52)));
    const fly = up * (1 - endK);
    let yaw = A.yaw + wrapPi(-YAW.fly - A.yaw) * up;
    yaw += (YAW.fly - yaw) * turn;
    yaw += (B.yaw - yaw) * endK;
    const way = jr.lastP < 0 ? (scrub.dir < 0 ? -1 : 1) : Math.sign(p - jr.lastP); // (on to the timeline, back, or held)
    const qWas = jr.lastP < 0 ? (way < 0 ? 1 : 0) : (jr.lastP - CROSS.T0) / (1 - CROSS.T0); // (where it was a frame ago)
    const ox = at.x, oy = at.y, oh = at.h;
    // Taken back up faster than it could fly out to the edge and round, going by the
    // scroll's pace and by how far ahead the page already is (the time the flight has
    // to the turn, against the way there at about its own length a frame): then it is
    // not flown at all (see crossPlace). So too when the first frame is past the turn,
    // or the page is already so far past it that the flight, following it, would go by
    // the edge faster than that (it is slowest at the portal, so the time it has says
    // too little of a single leap).
    const dp = p - (CROSS.T0 + (1 - CROSS.T0) * back), gap = scrub.u - scrub.t;
    const tTurn = Math.min(gap > dp ? -Math.log(1 - dp / gap) / FOLLOW : Infinity, (dp * scrub.span) / Math.max(1, -Math.min(scrollV, pace.v)));
    const hEdge = A.h + (B.h - A.h) * smooth(clamp01(L1 / 0.9));
    const fresh = jr.lastP < 0;
    const rush = dp <= 0 || Math.abs(snap.at.x - B.x) + x - xOff > CROSS.V * hEdge * tTurn
      || (cruise / (1 - CROSS.T0)) * FOLLOW * (gap - dp) > CROSS.V * hEdge;
    // The scroll may only pick up once it is on its way (a wheel spun from rest at the
    // portal, whose first notch says little): then too, as a new entry from where it
    // is, while it is still slow enough to brake and has the room to do it in view.
    const flown = !crossOff.far || (!crossOff.rush && !Number.isFinite(crossOff.hold) && snap.k >= 1);
    const late = !fresh && way < 0 && dp > 0 && flown && ox >= at.h * 0.45
      && Math.abs(crossOff.v) <= CROSS.BRAKE * at.h && ox - xOff > CROSS.V * hEdge * tTurn;
    if (late) { snapRig(); crossOff.p = -1; }
    crossPlace(x, y, h, yaw, p < 0.5 ? A : B, p >= 0.5, late || (fresh && (way < 0 ? rush : q >= back)), xOff, way < 0 ? A : null, false);
    // Round the turn, out of sight (in this frame, or between the last one and this):
    // whatever was still blending in is done with, and it is turned the way it goes
    // by the time it comes back into view.
    if (!crossOff.far && Math.min(q, qWas) < back && Math.max(q, qWas) >= L1) {
      if (snap.k < 1) { snap.t = snap.k = 1; crossPlace(x, y, h, yaw, p < 0.5 ? A : B, p >= 0.5, false, xOff, null, true); }
      if (way) head.m = head.to = way < 0 ? 1 : 0;
      head.vx = 0;
    }
    // Not flown as laid out (rush): its facing is its own. Waiting for the flight it
    // turns to fly on to its spot, on the clock; going straight there it stays as it
    // flies (that leg's facing all the way, the other leg's and the turn's mirrored).
    // Should the scroll turn back, it is onto the flight again from where it is, as any
    // journey taking over (read as on the leg the flight is then on; from where it was a
    // frame ago, that is: the flight's own step in this one is not its).
    if (crossOff.rush) {
      crossPlace(x, y, h, q >= back ? -yaw : q >= L1 ? -YAW.fly : yaw, p < 0.5 ? A : B, p >= 0.5, false, xOff, null, true);
      if (way > 0) {
        if (q >= back) { at.yaw = -at.yaw; head.m = 1 - head.m; head.to = 1 - head.to; }
        else head.to = 0; // (it turns to fly on before it has any pace to tell by)
        crossOff.rush = 0;
        crossOff.hold = NaN;
        head.vx = 0;
        at.x = ox; at.y = oy; at.h = oh;
        snapRig();
      }
    }
    head.along = crossOff.rush ? 0 : Math.hypot(at.x - ox, at.y - oy) * way; // (see stepHeading)
    // How far round it has to be, as part of the flight (see stepHeading). Scrolled back
    // out of the hover at the portal: turned to fly off, by a third of the way to the edge.
    // And taken back in from just off the edge, before the turn (the scroll changed its
    // mind): the way it now goes by the time it shows, not tail first.
    const show = smooth(clamp01((at.x + at.h * 0.9) / (at.h * 0.3)));
    if (crossOff.rush) head.face = crossOff.rush === 1 && up > 0.25 ? 1 : 0;
    else if (way < 0 && q >= back) head.lo = smooth(clamp01((1 - (q - back) / L2) / 0.35));
    else if (way < 0 && q < L1 && show < 1) head.lo = show;
    else if (way > 0 && q >= back && show < 1) head.hi = 1 - show;
    else if (way > 0 && q < L1 && at.x > at.h * 0.45) head.hi = smooth(clamp01((at.x - at.h * 0.45) / (at.h * 1.5)));
    const lift = smooth(clamp01(q / 0.2)); // (up out of the crouch, the feet letting go of the floor)
    jr.pin = 1 - lift;
    jr.air = 0.45 * fly;
    jr.tilt = up * (TILT.fly + (TILT.hover - TILT.fly) * endK);
    jr.fly = fly;
    jr.jet = 0.4 + 0.6 * fly + 0.4 * smooth(clamp01((q - 0.1) / 0.1)) * (1 - turn);
    mixPose(P, POSE.crouch, POSE.hover, lift);
    if (fly > 0) mixPose(P, P, POSE.fly, fly);
    const dir = fly > 0.5 && q < L1 + LT / 2 ? -1 : 1; // (it looks the way it flies, then at the portal)
    [glance.x, glance.y] = [x + h * 2 * dir, y - h * 0.6];
    glance.until = performance.now() + 150;
    if (jr.lastP >= 0 && jr.lastP < CROSS.T0) sfx('takeoff'); // (off the floor, this frame)
    jr.lastP = crossOff.p = p;
    crossOff.v = (at.x - ox) / Math.max(dt, 1e-3);
  }

  // Out of the timeline: through the last card's tunnel, then out of its right portal
  // it drops onto the next section's card.
  const EXIT_PASS = 0.37; // the share of the zone spent inside the last tunnel
  function tunnelExit(p, idB) {
    const last = tunnels.length - 1;
    if (p < EXIT_PASS) {
      jr.lastP = 0; // (so the bump still counts if the fall starts on the next frame)
      tun.g = last; // (back up on the timeline, the plateau carries on from the last portal)
      applyTunnel(tunnelAt(last + TUN.last * (p / EXIT_PASS), true));
      return;
    }
    const o = tunnelAt(last + TUN.last, true); // the way out, riding up with the stage
    const ek = endKind(idB);
    journeyAt({ x: o.x, y: o.cy + o.h * BODY_C, h: o.h, yaw: o.yaw, tilt: o.tilt }, anchorFor(idB, true),
      (p - EXIT_PASS) / (1 - EXIT_PASS), 'fly', ek, scrubPhases('fly', ek));
  }

  // a cubic Hermite: from a (heading off at va) to b (arriving at vb), at u in 0..1
  const hermite = (a, va, b, vb, u) => {
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * va + (3 * u2 - 2 * u3) * b + (u3 - u2) * vb;
  };
  // The jump to orbit. Off the end of the last case it springs up, comes round to the
  // middle of the screen turning its back on the visitor, and flies away into the depth
  // flat out while the page goes to streaks round it (engine.js: warp); then it brakes,
  // turns to the visitor and settles at its spot over the planet. A pure function of
  // where it is in it (q, 0..1), so the scroll takes it there and back; from a menu link
  // it is the same flight on the clock (time, the same as app.js: JUMP), from wherever
  // the guide was.
  //   in, out  the stretch in the streaks
  const WARP = { in: 0.44, out: 0.7, time: 2.1 };
  const warpS = { q: -1, back: false };
  const warpNext = (i) => !reduced && !view.dock && ORDER[i] === 'projetos' && ORDER[i + 1] === 'ai-governada';
  function warpFlight(q, A, B, dt) {
    const was = warpS.q, way = was < 0 ? 0 : Math.sign(q - was);
    if (way) warpS.back = way < 0;
    warpS.q = q;
    const W = view.w, H = view.h;
    const u = clamp01(q / WARP.in), m = clamp01((q - WARP.in) / (WARP.out - WARP.in)), v = clamp01((q - WARP.out) / (1 - WARP.out));
    // where: round to the middle, then away (smaller), then out of it to its spot
    const c0 = { x: W * 0.5, y: H * 0.66, h: H * 0.34 }, c1 = { x: W * 0.5, y: H * 0.6, h: H * 0.2 };
    if (q < WARP.in) {
      at.x = hermite(A.x, W * 0.3, c0.x, 0, u);
      at.y = hermite(A.y, -H * 0.55, c0.y, 0, u);
      at.h = A.h + (c0.h - A.h) * smooth(u);
    } else if (q < WARP.out) {
      const k = smooth(m);
      at.x = c0.x + (c1.x - c0.x) * k;
      at.y = c0.y + (c1.y - c0.y) * k;
      at.h = c0.h + (c1.h - c0.h) * k;
    } else {
      const k = smooth(v);
      at.x = c1.x + (B.x - c1.x) * k;
      at.y = c1.y + (B.y - c1.y) * k - H * 0.05 * Math.sin(Math.PI * k);
      at.h = c1.h + (B.h - c1.h) * k;
    }
    // facing: off the card, round to its back, and on round to the visitor at the end
    const turn = smooth(clamp01((q - 0.1) / (WARP.in - 0.12))), face = smooth(clamp01((v - 0.1) / 0.8));
    at.yaw = wrapPi(A.yaw + (Math.PI - A.yaw) * turn + wrapPi(B.yaw - Math.PI) * face);
    snapAt();
    // laid out into the flight and back up out of it, shaking a little in the streaks
    const lay = smooth(clamp01((q - 0.14) / (WARP.in - 0.12))) * (1 - smooth(clamp01((v - 0.05) / 0.75)));
    const off = smooth(clamp01(q / 0.07));
    const inside = smooth(clamp01((q - WARP.in + 0.1) / 0.12)) * (1 - smooth(clamp01((q - WARP.out + 0.02) / 0.1)));
    const P = jr.pose || (jr.pose = newPose());
    jr.on = true;
    vel.x = vel.y = 0;
    mixPose(P, POSE.drift, POSE.hover, off);
    if (lay > 0) mixPose(P, P, POSE.fly, lay);
    if (v > 0.6) mixPose(P, P, POSE.drift, smooth((v - 0.6) / 0.4));
    jr.w = smooth(clamp01(q / 0.05));
    jr.pin = 0;
    jr.fly = lay;
    jr.air = 0.25 * off * (1 - v) + 0.5 * inside;
    jr.tilt = (A.tilt || 0) * (1 - off) + TILT.hover * off * (1 - smooth(clamp01((v - 0.6) / 0.4))) + (TILT.fly * 0.84 - TILT.hover) * lay;
    jr.bank = 0.42 * Math.sin(Math.PI * clamp01(q / WARP.in)) * off - 0.3 * Math.sin(Math.PI * v);
    jr.pitch = jr.squash = jr.hop = 0;
    jr.jet = 0.45 + 0.35 * off + 0.5 * inside + 0.35 * Math.sin(Math.PI * v);
    head.face = 0; // (its facing is laid out here)
    // it looks into the depth, then at the visitor
    [glance.x, glance.y] = v > 0.5 ? [W / 2, H / 2] : [at.x + W * 0.1 * (1 - u), at.y - at.h];
    glance.until = performance.now() + 150;
    if (baseName !== 'idle') { baseName = 'idle'; if (!oneShot) fadeTo('idle', 0.12); }
    // heard: the spring off, the burn into the streaks and the way out of them, either way
    const passed = (x) => was >= 0 && (was < x) !== (q < x);
    if (way > 0 && was <= 0.02 && q > 0.02) sfx('takeoff');
    if (passed(WARP.in)) { sfx(way > 0 ? 'jet-burst' : 'portal-out'); if (way > 0) sfx('portal-in'); }
    if (passed(WARP.out)) sfx(way > 0 ? 'portal-out' : 'portal-in');
    jr.lastP = q;
  }

  // Docked, the same jump in small: its frame is all it is drawn in, so the frame flies.
  // Out of the corner to the middle of the screen, back turned, away into the streaks,
  // and home to the corner facing the visitor.
  const dockWarp = { t: -1, x: 0, y: 0 };
  function startDockWarp() {
    const r = canvas.getBoundingClientRect();
    dockWarp.t = 0;
    dockWarp.x = window.innerWidth / 2 - r.left - view.spot.l - view.spot.w / 2;
    dockWarp.y = window.innerHeight * 0.52 - r.top - view.spot.t - view.spot.h / 2;
    canvas.style.transformOrigin = `${view.spot.l + view.spot.w / 2}px ${view.spot.t + view.spot.h / 2}px`;
    canvas.classList.add('is-warping');
    sfx('takeoff');
  }
  function stepDockWarp(dt) {
    const was = dockWarp.t / WARP.time;
    dockWarp.t += Math.min(dt, 0.05);
    const q = clamp01(dockWarp.t / WARP.time);
    if (q >= 1 || !view.dock) {
      dockWarp.t = -1;
      canvas.style.transform = canvas.style.transformOrigin = '';
      canvas.classList.remove('is-warping');
      return;
    }
    const out = smooth(clamp01(q / WARP.in)), away = smooth(clamp01((q - WARP.in * 0.7) / (WARP.out - WARP.in * 0.7))), home = smooth(clamp01((q - WARP.out) / (1 - WARP.out)));
    const k = out * (1 - home);
    const size = (1 + 0.7 * out - 1.05 * away) * (1 - home) + home;
    canvas.style.transform = `translate(${(dockWarp.x * k).toFixed(1)}px, ${(dockWarp.y * k - 70 * Math.sin(Math.PI * out)).toFixed(1)}px) scale(${size.toFixed(3)})`;
    const y0 = anchorFor('ai-governada').yaw;
    at.yaw = wrapPi(y0 + (Math.PI - y0) * smooth(clamp01((q - 0.06) / (WARP.in - 0.08))) + wrapPi(y0 - Math.PI) * smooth(clamp01((home - 0.1) / 0.8)));
    if (was < WARP.in && q >= WARP.in) sfx('jet-burst');
    if (was < WARP.out && q >= WARP.out) sfx('portal-out');
  }

  // ---------------------------------------------------------------------------
  // Journeys in plain sight
  // ---------------------------------------------------------------------------
  // From spot A to spot B at progress p (0..1), the same whether the scroll scrubs it
  // or a clock runs it:
  //   take-off  (off a floor) a crouch and a spring
  //   flight    an arc from A to B (setting off in the air, it drops from there; out
  //             of a portal it keeps flying on a moment first)
  //   landing   at a portal it stays in the air, leaning in; anywhere else the jets
  //             brake it and it sets down on its feet (the backside landing below is
  //             kept for a body without the jets)
  // sk (start): 'stand' | 'fall' | 'hover' | 'fly'      ek (end): 'hover' | 'feet' | 'butt'
  // (with its jets it never drops onto its backside any more: it flies down and lands on
  // its feet, the jets braking it)
  const endKind = (id) => (id === 'ai-governada' || (id === 'projetos' && gameOn()) || (id === 'historia' && (tunnelMode() || roadMode())) ? 'hover' : 'feet');
  function scrubPhases(sk, ek) {
    const T0 = sk === 'stand' ? 0.14 : 0;
    const L = ek === 'hover' ? 1 : ek === 'feet' ? 0.8 : 0.58;
    return { T0, L, S: ek === 'butt' ? L + 0.12 : L };
  }
  // what a journey asks of the frame: pose (and its weight over the clips), floor
  // pinning, airborne-ness, body lean, flying tilt, squash, a little bounce, the card it
  // sits on (tun: the tunnel drives it, so it may float and look around)
  const jr = { on: false, tun: false, w: 0, pin: 0, air: 0, pitch: 0, tilt: 0, spin: 0, bank: 0, fly: 0, squash: 0, hop: 0, jet: 0, pose: null, lastP: -1 };
  function journeyAt(A, B, p, sk, ek, ph) {
    const { T0, L, S } = ph;
    jr.on = true;
    vel.x = vel.y = 0;
    const q = clamp01((p - T0) / Math.max(1e-4, L - T0)); // flight progress
    const kq = smooth(q);
    const airEnd = ek === 'hover';
    const aloft = sk !== 'stand';

    // where: still at A for the take-off, an arc in flight, then B
    if (p < T0) { at.x = A.x; at.y = A.y; }
    else if (p < L || airEnd) {
      // (A.lag: it drops straight down at first and only then drifts over)
      const kx = A.lag ? smooth(clamp01((q - A.lag) / (1 - A.lag))) : kq;
      at.x = A.x + (B.x - A.x) * kx + (sk === 'fly' ? A.h * 1.5 * Math.sin(Math.PI * q) * (1 - q) : 0);
      // (the jets carry it: no free fall, an even flight that eases in and out)
      const ky = aloft || airEnd ? kq : q;
      const apex = sk === 'stand' ? Math.max(A.h, B.h) * 0.32 + Math.max(0, A.y - B.y) * 0.25 : 0;
      at.y = A.y + (B.y - A.y) * ky - apex * Math.sin(Math.PI * q);
    } else { at.x = B.x; at.y = B.y; }
    at.h = p < T0 ? A.h : A.h + (B.h - A.h) * kq;
    // it lands three-quarters on (so the sit reads), then turns to its spot
    const landYaw = ek === 'butt' ? 0.62 : B.yaw;
    at.yaw = p < L || airEnd
      ? A.yaw + wrapPi(landYaw - A.yaw) * kq
      : landYaw + wrapPi(B.yaw - landYaw) * smooth(clamp01((p - S) / Math.max(1e-4, 1 - S)));
    snapAt();

    // how: airborne in flight, pinned to the floor at both ends, leaning back into
    // the landing, squashed by the bump; flying level, it rights itself as it drops,
    // and arriving at a portal it leans in
    jr.air = (aloft ? (sk === 'fly' ? 0.45 + 0.55 * smooth(clamp01(q / 0.25)) : 1) : smooth(clamp01(q / 0.12))) * (1 - (airEnd ? smooth(clamp01((q - 0.7) / 0.3)) : smooth(clamp01((q - 0.82) / 0.18))));
    jr.pin = Math.max(sk === 'stand' ? 1 - smooth(clamp01(q / 0.25)) : 0, airEnd ? 0 : smooth(clamp01((q - 0.55) / 0.45)));
    jr.tilt = (A.tilt || 0) * (1 - smooth(clamp01(q / 0.45))) + (airEnd ? TILT.hover * smooth(clamp01((q - 0.55) / 0.45)) : 0);
    jr.fly = 0;
    jr.pitch = 0;
    if (sk === 'stand' && p < T0) jr.pitch += 0.16 * Math.sin(Math.PI * p / T0);
    if (ek === 'butt') jr.pitch -= 0.45 * smooth(clamp01((q - 0.5) / 0.5)) * (1 - smooth(clamp01((p - L) / Math.max(1e-4, (S - L) * 0.6))));
    jr.squash = 0;
    jr.hop = 0;
    if (sk === 'stand' && p < T0) jr.squash = 0.07 * Math.sin(Math.PI * p / T0);
    if (!airEnd && p >= L) {
      const e = clamp01((p - L) / Math.max(1e-4, (ek === 'butt' ? S : 1) - L));
      jr.squash = (ek === 'butt' ? 0.2 : 0.1) * Math.sin(Math.PI * Math.min(1, e * 2.4)) * (1 - e);
      if (ek === 'butt' && e > 0.42) jr.hop = modelH * 0.045 * Math.sin(Math.PI * clamp01((e - 0.42) / 0.4));
    }

    // the pose, over the clips
    const P = jr.pose || (jr.pose = newPose());
    let w = 1;
    if (p < T0) {
      mixPose(P, POSE.crouch, POSE.crouch, 0);
      w = smooth(clamp01(p / Math.max(1e-4, T0 * 0.7)));
    } else if (p < L || airEnd) {
      // springing off (or setting off in the air), arms up in flight
      // (on the jets: upright, legs hanging easy and arms out to steer, never a flail)
      if (sk === 'fall') mixPose(P, A.hang ? POSE.hang : POSE.hover, POSE.hover, A.hang ? smooth(clamp01(q / 0.25)) : 1);
      else if (aloft) mixPose(P, sk === 'fly' ? POSE.fly : POSE.hover, POSE.hover, smooth(clamp01(q / 0.35)));
      else mixPose(P, POSE.crouch, POSE.hover, smooth(clamp01(q / 0.2)));
      // and ready for what's coming: the portal, the feet, or the backside
      const ready = smooth(clamp01((q - 0.62) / 0.38));
      if (ready > 0) mixPose(P, P, airEnd ? POSE.hover : ek === 'feet' ? POSE.crouch : POSE.seat, ready);
    } else if (ek === 'butt') {
      const g = clamp01((p - S) / Math.max(1e-4, 1 - S)); // getting up
      if (g < 0.4) mixPose(P, POSE.seat, POSE.push, smooth(g / 0.4));
      else mixPose(P, POSE.push, POSE.crouch, smooth(clamp01((g - 0.4) / 0.35)));
      w = 1 - smooth(clamp01((g - 0.72) / 0.28));
    } else {
      mixPose(P, POSE.crouch, POSE.crouch, 0);
      w = 1 - smooth(clamp01((p - L) / Math.max(1e-4, 1 - L)));
    }
    jr.w = w;
    // (the card under it: the one it takes off from, then the one it lands on)
    // the jets: lit in the crouch, a hard burn lifting off, easing to a cruise and burning
    // hard again to brake for the landing; off once it is down (at a portal it hovers on;
    // where it rests on its jets, they idle on: see stepJet)
    jr.jet = p < T0 ? 0.35 * smooth(p / Math.max(1e-4, T0))
      : p < L || airEnd ? Math.max(1 - 0.45 * smooth(clamp01(q / 0.35)), airEnd ? 0.35 + 0.4 * (1 - smooth(clamp01((q - 0.75) / 0.25))) : smooth(clamp01((q - 0.55) / 0.4)))
      : 0;
    // the bump: once, on the way down (and, as heard, the spring off the floor before it)
    if (!airEnd && jr.lastP >= 0 && jr.lastP < L && p >= L) {
      touchdown(ek);
      sfx('land');
    }
    if (sk === 'stand' && jr.lastP >= 0 && jr.lastP < T0 && p >= T0) sfx('takeoff');
    jr.lastP = p;
  }
  // Facing the way it flies (see head): flying (laid out level) and moving the other
  // way it turns round, through the front and rising out of the level flight while it
  // turns. Slowed to a stop in mid-air it keeps its heading; hovering at a portal,
  // standing or landing, the journey's own facing holds.
  function stepHeading(dt) {
    const flyW = jr.on ? clamp01((jr.tilt - TILT.hover) / (TILT.fly - TILT.hover)) : 0;
    // which way it goes: through the tunnels, along the pass (the cards slide round the
    // ring under it, and it wraps round the screen's edges); anywhere else, on screen
    let v = 0;
    const along = Number.isFinite(head.along);
    if (tun.drove) {
      if (head.wasTun && Number.isFinite(head.pg)) v = (head.g - head.pg) * head.gw;
      head.pg = head.g;
    } else if (along) {
      // (into the timeline: how far it went along the flight as laid out, back if negative;
      // the flight turns round by itself out of sight, so on screen it never runs backward)
      v = head.along;
    } else {
      const dx = Number.isFinite(head.x) ? at.x - head.x : 0;
      v = Math.abs(dx) < view.w * 0.3 ? dx : 0;
    }
    head.wasTun = tun.drove;
    head.x = at.x;
    // (along a flight and across the screen are not the same measure: one taking over
    // from the other starts from none)
    const mode = tun.drove ? 0 : along ? 1 : 2;
    if (mode + head.mode === 3) head.vx = 0;
    head.mode = mode;
    head.vx += ((dt > 0 ? v / dt : 0) - head.vx) * damp(9, dt);
    // (a timed journey rights itself as it sets off, facing the way it was: no turn-round
    // would be done before it is upright, only begun and taken back)
    if (Number.isFinite(head.face)) head.to = head.face; // (the flight's own call: see heroCross)
    else if (flyW < 0.25 || reduced || view.dock || trans) head.to = 0;
    else if (Math.abs(head.vx) > at.h * 0.5) head.to = along ? (head.vx > 0 ? 0 : 1) : (head.vx > 0) === (Math.sin(at.yaw) >= 0) ? 0 : 1;
    head.m += (head.to - head.m) * damp(6, dt);
    if (Math.abs(head.to - head.m) < 1e-3) head.m = head.to;
    // Where the turn is part of the flight as laid out (heroCross), it is not left to the
    // clock: scrolled back out of the hover at the first portal at a wheel's pace, it was
    // off the screen, tail first, before it had turned.
    if (head.m < head.lo) { head.to = 1; head.m = Math.min(head.lo, head.m + dt * 12); }
    else if (head.m > head.hi) { head.to = 0; head.m = Math.max(head.hi, head.m - dt * 12); }
    if (dbg.head != null) head.m = head.to = dbg.head; // (QA: pin the heading)
  }
  // (a journey taking over mid-way starts from where the body was: see snapRig)
  function snapAt() {
    if (snap.k >= 1) return;
    at.x = snap.at.x + (at.x - snap.at.x) * snap.k;
    at.y = snap.at.y + (at.y - snap.at.y) * snap.k;
    at.h = snap.at.h + (at.h - snap.at.h) * snap.k;
    at.yaw = snap.at.yaw + wrapPi(at.yaw - snap.at.yaw) * snap.k;
  }
  function touchdown(ek) {
    if (section === 'inicio') dustBurst(0.6);
    setFace('surprised', 1);
    if (ek === 'butt') shakeT = 0.25; // a dazed little head shake
    // dust off the card around it
    root.updateMatrixWorld(true);
    const c = new THREE.Vector3(0, 0, 0).applyMatrix4(root.matrixWorld);
    const H = at.h * view.wpp;
    for (let n = 0; n < 34; n++) {
      const a = Math.random() * TAU, sp = H * (0.35 + Math.random() * 0.45);
      spawn(c.x + Math.cos(a) * H * 0.12, c.y + H * 0.02, c.z + Math.sin(a) * H * 0.08,
        Math.cos(a) * sp, H * (0.05 + Math.random() * 0.12), Math.sin(a) * sp * 0.4, 0.5 + Math.random() * 0.5, 0.5);
    }
  }

  // ---------------------------------------------------------------------------
  // Time tunnels: the timeline's plateau
  // ---------------------------------------------------------------------------
  // On the timeline the pass follows the cards (g: card index + how far through it),
  // straight from the scroll: stopped mid-way, it stays where it is (inside a card too)
  // instead of flying off to a portal on its own.
  const tun = { g: 0, active: false, drove: false, mask: null, maskK: -1, carry: null, hidden: false, wake: -1, edge: null, wait: false, ease: 1, leap: false };
  // (the portal it parks at when it arrives from elsewhere with the page at rest)
  function restCard(f) {
    const last = tunnels.length - 1;
    const lo = Math.min(Math.floor(f), last), hi = Math.min(lo + 1, last);
    return (f - lo < 0.5 && (f - lo < 0.15 || hoverOK(lo))) || hi === lo ? lo : hi;
  }
  function stepTunnel(dt, now) {
    const f = storyF();
    const idle = now - scrub.scrolledAt > 450;
    // taking over (from a journey, a jump): with the page still moving, straight onto
    // the pass under the scroll; at rest, from the nearer portal, gliding on to it.
    // Where the pass is behind a card, by that card's portal as well: put there from in
    // front of the card, it would be gone in one frame. And a portal it is not at yet
    // (off the flight in from the hero, which ends where the first card's stood before
    // the page went on) it reaches first, in the open: the pass waits there for it,
    // and sets off gently. So too with the pass left far behind the page (taken back up
    // through the last card while the page went on to the first ones): flown through
    // them all at once it would be a streak from one side of the screen to the other,
    // so it goes to the nearer portal from where it is.
    const far = tun.active && dbg.tunG == null && (tun.leap || Math.abs(f - tun.g) > 1.25);
    tun.leap = false;
    if (!tun.active || far) {
      const st = tunnelAt(f);
      tun.g = idle || far ? restCard(f) : st.over && hoverOK(st.k) ? st.k : f;
      tun.edge = null;
      const s0 = tun.g === f ? st : tunnelAt(tun.g);
      tun.wait = tun.g !== f && Math.hypot(at.x - s0.x, at.y - s0.cy - s0.h * BODY_C) > s0.h * 0.2;
      tun.ease = tun.wait || (tun.g !== f && !idle) ? 0 : 1;
      if (far) { head.pg = NaN; head.vx = 0; } // (no pace along the pass from a leap of its own)
      snapRig();
    }
    if (snap.k >= 1) tun.wait = false;
    if (!tun.wait) {
      tun.ease = Math.min(1, tun.ease + dt / 0.35);
      tun.g += (f - tun.g) * damp(idle ? 3 : 10, dt) * smooth(tun.ease);
    }
    if (Math.abs(f - tun.g) < 2e-4) tun.g = f;
    // (QA: pin the pass. Past the last portal it is only as it comes back up through the
    // last card: see stepScrub)
    tun.g = clamp(dbg.tunG != null ? dbg.tunG : tun.g, 0, tunnels.length - 1 + TUN.inside - 1e-3);
    applyTunnel(tunnelAt(tun.g));
  }
  function applyTunnel(st) {
    jr.on = true;
    jr.tun = true;
    vel.x = vel.y = 0;
    at.x = st.x;
    at.y = st.cy + st.h * BODY_C;
    at.h = st.h;
    at.yaw = st.yaw;
    if (snap.k < 1) {
      at.x = snap.at.x + (at.x - snap.at.x) * snap.k;
      at.y = snap.at.y + (at.y - snap.at.y) * snap.k;
      at.h = snap.at.h + (at.h - snap.at.h) * snap.k;
      at.yaw = snap.at.yaw + wrapPi(at.yaw - snap.at.yaw) * snap.k;
    }
    goal = { x: at.x, y: at.y, h: at.h, yaw: at.yaw, tun: true };
    head.g = st.k + st.ph; // (where along the pass, for the heading)
    head.gw = st.c.w;
    jr.tilt = st.tilt;
    jr.fly = st.fly;
    jr.air = 0.45 * st.fly; // a little buffeting in flight
    jet.boost = st.ph > TUN.inside && st.ph < TUN.off + 0.15 ? 1 : 0; // (burning hard across the screen)
    jr.pin = jr.pitch = jr.squash = jr.hop = 0;
    jr.w = 1;
    mixPose(jr.pose || (jr.pose = newPose()), POSE.hover, POSE.fly, st.fly);
    tun.mask = st.over ? st.c : null;
    tun.maskK = st.k;
    tun.carry = null;
    tun.hidden = st.hidden;
    tun.drove = true;
    portalFx(st);
  }
  // The portals light up as it nears them, a wake of light runs through the card while
  // it is inside, and motes swirl into the way in and burst out of the way out.
  function portalFx(st) {
    tunnels.forEach((T, j) => {
      const nearIn = (j === st.k && st.ph > 0.005 && st.ph < TUN.dive + 0.05) || (j === st.k + 1 && st.ph > 0.84);
      const nearOut = j === st.k && st.ph > TUN.inside - 0.08 && st.ph < TUN.inside + 0.12;
      if (nearIn !== T.near[0]) { T.near[0] = nearIn; T.pin.classList.toggle('is-near', nearIn); }
      if (nearOut !== T.near[1]) { T.near[1] = nearOut; T.pout.classList.toggle('is-near', nearOut); }
    });
    const wo = st.inside >= 0 ? smooth(clamp01((st.x - st.c.l) / (st.h * 0.6))) * smooth(clamp01((st.c.r - st.x) / (st.h * 0.6))) : 0;
    setWake(wo > 0.01 ? st.k : -1, wo, st.inside);
    // the head going in at the left edge, the feet clearing the right edge
    const edge = st.inside < 0 ? 2 : st.x + st.front < st.c.l ? 0 : st.x - st.back > st.c.r ? 2 : 1;
    if (tun.edge && tun.edge.k === st.k && tun.edge.e !== edge) {
      // (in at the left and out at the right; scrolled back, in at the right and out at
      // the left, the motes going its way)
      const fwd = edge > tun.edge.e;
      if ((tun.edge.e === 0) !== (edge === 0)) portalBurst(st.c.l, st.c, st.h, fwd, fwd ? 1 : -1);
      if ((tun.edge.e === 2) !== (edge === 2)) portalBurst(st.c.r, st.c, st.h, !fwd, fwd ? 1 : -1);
    }
    tun.edge = { k: st.k, e: edge };
  }
  function setWake(k, wo, frac) {
    if (tun.wake >= 0 && tun.wake !== k) {
      const T = tunnels[tun.wake];
      T.wake.style.setProperty('--wo', '0');
      T.wake.classList.remove('is-on');
      T.wo = 0;
    }
    if (k >= 0 && tun.wake !== k) tunnels[k].wake.classList.add('is-on');
    tun.wake = k;
    if (k < 0) return;
    const T = tunnels[k];
    const wx = Math.round(frac * T.li.offsetWidth);
    if (Math.abs(wo - T.wo) > 0.02 || wx !== T.wx) {
      T.wo = wo;
      T.wx = wx;
      T.wake.style.setProperty('--wo', wo.toFixed(2));
      T.wake.style.setProperty('--wx', `${wx}px`);
    }
  }
  function portalBurst(x, c, h, inward, dir) {
    setFace('surprised', 0.6);
    sfx(inward ? 'portal-in' : 'portal-out');
    const H = h * view.wpp;
    const o = toWorld(x, c.cy, 0, new THREE.Vector3());
    const R = c.h * 0.32 * view.wpp; // half the portal's height
    for (let n = 0; n < 30; n++) {
      const a = (Math.random() * 2 - 1) * Math.PI * 0.5;
      const y = Math.sin(a) * R, xx = Math.cos(a) * H * 0.2;
      // in: drawn off the rim toward the heart and into the card; out: thrown clear
      const sp = H * (0.4 + Math.random() * 0.6);
      spawn(o.x - xx * (inward ? 1 : -1) * dir, o.y + y, o.z,
        (inward ? sp * 0.7 : sp) * dir, inward ? -y * 1.6 : y * 0.5 + H * 0.05, (Math.random() - 0.5) * H * 0.2,
        inward ? 0.35 + Math.random() * 0.25 : 0.6 + Math.random() * 0.5, 0.6);
    }
  }
  // Off the tunnel (a jump away, a resize to the dock): portals and wake back at rest.
  // Leaving from behind a card, it stays behind that card until it is clear of it.
  function leaveTunnel() {
    tun.carry = tun.mask && !view.dock ? { k: tun.maskK, until: time + 1.6 } : null;
    tunnels.forEach((T) => {
      if (T.near[0]) { T.near[0] = false; T.pin.classList.remove('is-near'); }
      if (T.near[1]) { T.near[1] = false; T.pout.classList.remove('is-near'); }
    });
    setWake(-1, 0, 0);
    tun.mask = null;
    tun.hidden = false;
    tun.edge = null;
  }
  // Behind a card: the whole body is masked by its box (a rect of its own: gripCard's
  // contact card clip for the left arm is untouched). A body behind a card it left keeps
  // being masked by it until it is clear of it, so nothing pops out in front.
  let maskHides = false; // the body's middle is behind the mask (no clicking it there)
  function maskTunnel() {
    const cy = at.y - at.h * BODY_C, rad = at.h * 0.7;
    const overlaps = (b) => !(at.x + rad < b.l || at.x - rad > b.l + b.w || cy + rad < b.t || cy - rad > b.t + b.h);
    let c = tun.mask;
    if (!c && tun.carry) {
      const box = cardBox(tun.carry.k);
      if (!overlaps(box) || time > tun.carry.until || view.dock) tun.carry = null;
      else c = box;
    }
    shared.uClipAll.value = c ? 1 : 0;
    maskHides = !!c && at.x > c.l && at.x < c.l + c.w && cy > c.t && cy < c.t + c.h;
    if (!c) return;
    const [ox, oy] = clientToCanvas(c.l, c.t);
    const pr = renderer.getPixelRatio();
    shared.uAllRect.value.set(ox * pr, (view.h - oy - c.h) * pr, (ox + c.w) * pr, (view.h - oy) * pr);
  }

  // A pose change that can't be continuous (a journey taking over mid-way, a new
  // target): blend from where everything was over a quarter of a second.
  const snap = { t: 1, k: 1, at: { x: 0, y: 0, h: 1, yaw: 0 }, hm: 0, tilt: 0, spin: 0, bank: 0, pp: new THREE.Vector3(), pr: new THREE.Vector3(), ps: new THREE.Vector3(1, 1, 1), q: rigBones.map(() => new THREE.Quaternion()), p: rigBones.map(() => new THREE.Vector3()) };
  function snapRig() {
    snap.t = 0;
    snap.k = 0;
    Object.assign(snap.at, { x: at.x, y: at.y, h: at.h, yaw: at.yaw });
    snap.hm = head.m;
    snap.tilt = tilt.rotation.x;
    snap.spin = tilt.rotation.y;
    snap.bank = tilt.rotation.z;
    snap.pp.copy(pivot.position);
    snap.pr.set(pivot.rotation.x, pivot.rotation.y, pivot.rotation.z);
    snap.ps.copy(pivot.scale);
    rigBones.forEach((b, i) => { snap.q[i].copy(b.quaternion); snap.p[i].copy(b.position); });
  }
  const qSnap = new THREE.Quaternion();
  function blendSnap() {
    if (snap.k >= 1) return;
    const k = snap.k;
    // (turning round has a pace of its own, not held back by the blend: what blends is
    // the facing it turns from, and the rest of the yaw, the look and the sway)
    const turn = 1 - 2 * head.m;
    const more = pivot.rotation.y - at.yaw * turn, more0 = snap.pr.y - snap.at.yaw * (1 - 2 * snap.hm);
    pivot.position.lerpVectors(snap.pp, pivot.position, k);
    pivot.rotation.set(
      snap.pr.x + (pivot.rotation.x - snap.pr.x) * k,
      (at.yaw - wrapPi(at.yaw - snap.at.yaw) * (1 - k)) * turn + more0 + wrapPi(more - more0) * k,
      snap.pr.z + (pivot.rotation.z - snap.pr.z) * k);
    pivot.scale.lerpVectors(snap.ps, pivot.scale, k);
    setTilt(snap.tilt + (tilt.rotation.x - snap.tilt) * k, snap.spin + (tilt.rotation.y - snap.spin) * k, snap.bank + (tilt.rotation.z - snap.bank) * k);
    rigBones.forEach((b, i) => {
      b.quaternion.copy(qSnap.copy(snap.q[i]).slerp(b.quaternion, k));
      b.position.lerpVectors(snap.p[i], b.position, k);
    });
    pivot.updateMatrixWorld(true);
  }

  // Mist pool: one ring buffer for click puffs, the wake trail and anything that sheds.
  function spawn(x, y, z, vx, vy, vz, life, alpha) {
    const i = pool.next;
    pool.next = (pool.next + 1) % N_POOL;
    const j = N_TRANSIT + i;
    pPos[j * 3] = x; pPos[j * 3 + 1] = y; pPos[j * 3 + 2] = z;
    pool.vel[i * 3] = vx; pool.vel[i * 3 + 1] = vy; pool.vel[i * 3 + 2] = vz;
    pool.life[i] = life;
    pool.age[i] = 0;
    pool.a0[i] = alpha;
    pool.live = N_POOL;
  }

  const sv = new THREE.Vector3();
  function sampleOne(out) {
    const m = meshes[(Math.random() * meshes.length) | 0];
    m.getVertexPosition((Math.random() * m.geometry.attributes.position.count) | 0, out);
    return m.localToWorld(out);
  }

  // Click: a soft cloud breathes out of the chest (silent: the voice that comes
  // with it is what is heard)
  function puff() {
    if (reduced) return;
    if (gameOn()) { chest.flare = Math.max(chest.flare, 1.5); jet.kick = 1; return; } // (out in the space: its core flares, and its jets kick)
    root.updateMatrixWorld(true);
    const c = new THREE.Vector3(0, modelH * 0.62, modelH * 0.1).applyMatrix4(root.matrixWorld);
    const H = at.h * view.wpp;
    for (let n = 0; n < 90; n++) {
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
      const sp = H * (0.25 + Math.random() * 0.5);
      spawn(c.x, c.y, c.z,
        Math.sin(ph) * Math.cos(th) * sp, Math.abs(Math.cos(ph)) * sp * 0.6, Math.sin(ph) * Math.sin(th) * sp * 0.5,
        1.2 + Math.random() * 1.2, 0.55);
    }
  }

  // The jets in its boots fire through the time tunnels: a low flame hovering at a portal, full
  // flight level through the cards, and a hard burn across the screen to the next portal.
  // And out in space it never cuts them where it rests on its own (on the hero after the
  // landing, holding the contact card: SECTIONS' hover): there the flame follows the
  // thrust that holds it up (see stepHover), never below an idle flame that eases in as
  // it gets there and out as it leaves, so a landing settles onto it instead of going
  // out and lighting again.
  // Held up by them it stands on shut boots, on a small light; to fly, they come apart (open:
  // avatar-boots.js), and with the engines out it is a fire. Which of the two it is does not
  // follow every breath of the throttle: it is flying, or it is not, and for a while.
  const JET = { fly: [0.34, 0.12], push: [0.72, 0.60], hold: 0.35 }; // (opens over, shuts under: how level it flies, how hard it pushes; and only after so long, s)
  const jv = new THREE.Vector3(), jd = new THREE.Vector3(), je = new THREE.Quaternion();
  function stepJet(dt) {
    if (!jet.group) return;
    const vis = clamp01(1 - shared.uDissolve.value * 2.5);
    const cfg = SECTIONS[section];
    const parked = view.dock && pilot.k <= 0;
    const idle = reduced || parked || !cfg || cfg.hover == null ? 0 : HOVER.idle;
    jet.idle += (idle - jet.idle) * damp(idle > jet.idle ? 3 : 1.5, dt);
    const fly = jr.on ? (jr.tun ? Math.max(0.35 + 0.65 * jr.fly, jet.boost) : jr.jet) : 0;
    // (hovering: about as much flame as the idle on 1 g, flaring as it pushes harder)
    const hover = hov.on ? clamp(0.42 * hov.Tn + 0.5 * (hov.Tn - 1) + 0.38 * cruise.k + cruise.up, 0.2, 1) : 0;
    const lands = pilot.on ? pilot.stand || 0 : 0; // (down on the ship's deck)
    let want = reduced || parked ? 0 : Math.max(fly, jet.idle * (1 - lands), hover) * vis;
    // (its hands stopping it, these go out, at once and with a last cough; and catch again
    // with a kick as they are given back the flying: see brakeArms)
    const B = pilot.on && window.abissalFlight ? window.abissalFlight.guide.brake : null, out = !!(B && B.on && B.k > 0.02);
    if (out !== jet.out) {
      jet.out = out;
      if (out) jet.cough = Math.min(1, jet.thrust); else if (want > 0.6) jet.kick = 1;
    }
    jet.cough *= Math.exp(-9 * dt);
    jet.kick *= Math.exp(-5 * dt);
    if (out) want = 0;
    if (dbg.jet != null) want = dbg.jet; // (QA: pin the thrust)
    jet.thrust += (want - jet.thrust) * damp(want > jet.thrust ? 8 : out ? 20 : 4, dt);
    // (thrown forward, all it has: flight.js, dash; and what it has found, lit on its back)
    const F2 = pilot.on && window.abissalFlight ? window.abissalFlight.guide : null, own = window.abissalFlight ? window.abissalFlight.guide.gifts || 0 : 0;
    jet.dash += ((F2 && !out ? F2.dash || 0 : 0) - jet.dash) * damp(F2 && F2.dash > jet.dash ? 30 : 6, dt);
    if (F2 && F2.gift) chest.flare = Math.max(chest.flare, 1.5 * F2.gift);
    jet.pips.forEach((P, i) => {
      P.k += ((i < own ? 1 : 0) - P.k) * damp(5, dt);
      P.m.visible = P.k > 0.01;
      P.m.scale.setScalar(P.k);
      P.m.material.emissiveIntensity = 0.62 + 0.14 * Math.sin(time * 2.6 - i * 0.7) + 2 * (F2 ? F2.gift || 0 : 0);
    });
    // (its boots: apart to fly, shut to stand)
    const level1 = jr.on ? jr.fly || 0 : cruise.k, push1 = Math.max(want, jet.dash), n1 = jet.open ? 1 : 0;
    const flies = !out && !parked && !reduced && lands < 0.5 && (dbg.boots != null ? dbg.boots : level1 > JET.fly[n1] || push1 > JET.push[n1]);
    jet.wait = flies === !!jet.open ? 0 : jet.wait + dt;
    if (jet.wait > (jet.open ? JET.hold : 0) || (out && jet.open)) {
      jet.open = flies ? 1 : 0;
      jet.wait = 0;
      if (vis > 0.99) sfx('boots', { rate: jet.open ? 1 : 0.8, gain: jet.open ? 1 : 0.7 });
    }
    const T = jet.thrust + 0.5 * jet.dash + 0.5 * jet.kick * jet.thrust;
    // heard: a loop as loud as the thrust, a cough as the jets light and a sigh as they die
    const snd = window.abissalAudio;
    if (snd && snd.on && snd.jet) {
      snd.jet(T);
      // (the body turning to mist or out of it, the loop just fades: the dissolve and the
      // re-form have cues of their own)
      if (!jet.lit && T > 0.12) { jet.lit = true; if (vis > 0.99) sfx('jet-ignite'); }
      else if (jet.lit && T < 0.05) { jet.lit = false; if (vis > 0.99) sfx('jet-off'); }
    } else jet.lit = T > 0.12; // (switched on in mid-flight, the jets are simply lit already)
    const flick = (1 + 0.18 * Math.sin(time * 41) * Math.sin(time * 27 + 1)) * (out && Math.sin(time * 97) > 0.1 ? 0.35 : 1);
    const js = root.scale.x, boots = jet.boots;
    if (boots) {
      // (the fire goes down its own length: that is the way it pushes itself; turning, the
      // boots lean out of the turn)
      const lit1 = boots.st.burn, G1 = pilot.on && window.abissalFlight ? window.abissalFlight.guide : null;
      jet.aim.set(G1 ? 0.30 * (G1.turn || 0) * lit1 : 0, -1, 0).normalize().transformDirection(model.matrixWorld);
      boots.step(dt, { on: jet.open, heat: T, flick, dash: jet.dash, aim: T > 0.02 ? jet.aim : null, hard: boots.st.open, time, eye: camera.getWorldQuaternion(je) });
      if (boots.st.burn > 0.6 && !jet.full) { jet.full = true; if (!out) jet.kick = 1; } else if (boots.st.burn < 0.3) jet.full = false; // (there: it catches, all at once)
      // (the light of it, between the two of them and a little under)
      if (!repel.lent) {
        jv.set(0, 0, 0);
        for (const m of jet.nozzles) jv.add(m.getWorldPosition(jd));
        jv.divideScalar(jet.nozzles.length).addScaledVector(jet.aim, 0.05 * modelH * js);
        jet.light.position.copy(jet.group.worldToLocal(jv));
        jet.light.distance = 1.5 * modelH * js;
        jet.light.intensity = (0.7 + 0.9 * lit1) * T * flick * js * js;
      }
    }
    // (where a puff born behind a card is hidden: that card, wherever it has moved to)
    const masked = shared.uClipAll.value > 0.5;
    if (masked) jMat.uniforms.uRect.value.copy(shared.uAllRect.value);
    else if (tun.active && tun.maskK >= 0 && jp.live) {
      const c = cardBox(tun.maskK);
      const [ox, oy] = clientToCanvas(c.l, c.t);
      const pr = renderer.getPixelRatio();
      jMat.uniforms.uRect.value.set(ox * pr, (view.h - oy - c.h) * pr, (ox + c.w) * pr, (view.h - oy) * pr);
    }
    const H = Math.max(at.h * view.wpp, 1e-3);
    // (what was still in them, let go of: slow, and no longer burning)
    if (out && jet.cough > 0.06 && jet.nozzles.length) {
      jp.puff += jet.cough * 150 * dt;
      for (; jp.puff >= 1; jp.puff -= 1) {
        const m = jet.nozzles[(Math.random() * jet.nozzles.length) | 0];
        m.getWorldPosition(jv);
        jd.setFromMatrixColumn(m.matrixWorld, 1).normalize().negate();
        jetSpark(jv, jd, H * (0.15 + 0.55 * Math.random()), H * 0.34, 0.45 + 0.5 * Math.random(), 0.34, 13 + 12 * Math.random(), 0.45, masked);
      }
    }
    if (T > 0.04) {
      const wide1 = boots ? 0.3 + 0.7 * boots.st.burn : 1; // (standing, it is only a light: a spark now and then)
      jp.carry += T * 140 * wide1 * wide1 * dt * jet.nozzles.length;
      while (jp.carry >= 1) {
        jp.carry -= 1;
        const m = jet.nozzles[(Math.random() * jet.nozzles.length) | 0];
        m.getWorldPosition(jv);
        jd.setFromMatrixColumn(m.matrixWorld, 1).normalize().negate(); // out of the mouth
        const i = jp.next;
        jp.next = (jp.next + 1) % N_JET;
        const sp = H * (1.3 + Math.random() * 1.0) * (0.45 + 0.55 * T) * (0.45 + 0.55 * wide1);
        const sx = (Math.random() - 0.5) * H * 0.22, sy = (Math.random() - 0.5) * H * 0.22, sz = (Math.random() - 0.5) * H * 0.22;
        const back = Math.random() * dt; // (spread along the frame, not in clumps)
        jPos[i * 3] = jv.x + jd.x * sp * back; jPos[i * 3 + 1] = jv.y + jd.y * sp * back; jPos[i * 3 + 2] = jv.z + jd.z * sp * back;
        jp.vel[i * 3] = jd.x * sp + sx; jp.vel[i * 3 + 1] = jd.y * sp + sy; jp.vel[i * 3 + 2] = jd.z * sp + sz;
        jp.life[i] = (0.35 + Math.random() * 0.4) * (0.6 + 0.4 * T) * (0.6 + 0.4 * wide1);
        jp.age[i] = 0;
        jp.a0[i] = (0.7 + Math.random() * 0.3) * Math.min(1, T * 1.6);
        jp.h0[i] = 1;
        jp.s0[i] = 8 + Math.random() * 9;
        jClip[i] = masked ? 1 : 0;
        jp.live = N_JET;
      }
    }
    if (!jp.live) return;
    const slow = Math.exp(-3.2 * dt), F1 = pilot.on && window.abissalFlight ? window.abissalFlight.guide : null, wx = F1 ? F1.wx * view.wpp * dt : 0, wy = F1 ? F1.wy * view.wpp * dt : 0;
    // (out in the space nothing rises, and what it burns goes out as an ember)
    const out1 = gameOn(), up1 = out1 ? 0 : H * 0.5 * dt, cools = out1 ? 0.5 : 1;
    let alive = 0;
    for (let i = 0; i < N_JET; i++) {
      jp.age[i] += dt;
      const k = jp.age[i] / jp.life[i];
      if (k >= 1) { jAlpha[i] = 0; continue; }
      alive++;
      jp.vel[i * 3] *= slow; jp.vel[i * 3 + 1] = jp.vel[i * 3 + 1] * slow + up1;
      jp.vel[i * 3 + 2] *= slow;
      const y0 = jPos[i * 3 + 1];
      jPos[i * 3] += jp.vel[i * 3] * dt + wx * k; jPos[i * 3 + 1] += jp.vel[i * 3 + 1] * dt + wy * k; jPos[i * 3 + 2] += jp.vel[i * 3 + 2] * dt;
      if (dust.on && y0 >= dust.floor && jPos[i * 3 + 1] < dust.floor) {
        // (exhaust reaching the hero's floor splashes out flat along it)
        const vy = -jp.vel[i * 3 + 1], hx = jp.vel[i * 3], hz = jp.vel[i * 3 + 2], hl = Math.hypot(hx, hz);
        const a = hl > vy * 0.15 ? Math.atan2(hz, hx) + (Math.random() - 0.5) * 1.6 : Math.random() * TAU;
        jPos[i * 3 + 1] = dust.floor;
        jp.vel[i * 3] = hx * 0.5 + Math.cos(a) * vy * 0.8;
        jp.vel[i * 3 + 2] = hz * 0.5 + Math.sin(a) * vy * 0.8;
        jp.vel[i * 3 + 1] = vy * 0.08;
      }
      jHeat[i] = jp.h0[i] * (1 - cools * k);
      jSize[i] = jp.s0[i] * (0.55 + 1.3 * k);
      jAlpha[i] = jp.a0[i] * Math.min(1, jp.age[i] / 0.04) * Math.pow(1 - k, 1.3);
    }
    jp.live = alive;
    jGeo.attributes.position.needsUpdate = true;
    jGeo.attributes.aAlpha.needsUpdate = true;
    jGeo.attributes.aSize.needsUpdate = true;
    jGeo.attributes.aHeat.needsUpdate = true;
    jGeo.attributes.aClip.needsUpdate = true;
  }

  // Where the blast meets the hero's floor: along each boot's axis from its mouth. Within
  // reach it raises dust, more the nearer and the harder the jets push, and lights the
  // floor there (and, a little, the body from below).
  const dV = new THREE.Vector3(), dD = new THREE.Vector3(), dHit = new THREE.Vector3();
  function dustSpawn(x, y, z, vx, vy, vz, life, alpha, size, heat) {
    const i = dust.next;
    dust.next = (dust.next + 1) % N_DUST;
    dPos[i * 3] = x; dPos[i * 3 + 1] = y; dPos[i * 3 + 2] = z;
    dust.vel[i * 3] = vx; dust.vel[i * 3 + 1] = vy; dust.vel[i * 3 + 2] = vz;
    dust.life[i] = life;
    dust.age[i] = 0;
    dust.a0[i] = alpha;
    dust.s0[i] = size;
    dust.h0[i] = heat;
    dust.live = N_DUST;
  }
  // the touchdown: a ring blown out from under its feet all at once
  function dustBurst(k) {
    if (!dust.on || reduced || gameOn()) return; // (a pad out in the space: there is no dust on it)
    root.updateMatrixWorld(true);
    const c = dV.set(0, 0, 0).applyMatrix4(root.matrixWorld);
    if (0.9 * k > dust.glow) { dust.glow = 0.9 * k; dust.gs.copy(c); } // (the flash, under its feet)
    const H = dust.H;
    for (let n = 0; n < 110 * k; n++) {
      const a = Math.random() * TAU, sp = H * (1.4 + Math.random() * 1.6) * k;
      const r = H * (0.08 + Math.random() * 0.1);
      dustSpawn(c.x + Math.cos(a) * r, dust.floor + H * 0.01, c.z + Math.sin(a) * r, Math.cos(a) * sp, H * (0.04 + Math.random() * 0.1), Math.sin(a) * sp,
        1.0 + Math.random() * 1.1, 0.3 + Math.random() * 0.2, 18 + Math.random() * 22, 0.5 + 0.45 * Math.random());
    }
  }
  function clearDust() {
    dust.age.fill(1e9);
    dAlpha.fill(0);
    dGeo.attributes.aAlpha.needsUpdate = true;
    dust.live = dust.carry = dust.glow = dust.light = 0;
    glowDisk.visible = false;
  }
  function stepDust(dt) {
    // The floor is the hero's, under its spot: there while the hero is the guide's place.
    // On a timed journey (a link, a leap) the page scrolls by on its own, so there the
    // floor comes and goes with the hero itself, whichever way the guide is heading: in
    // full once the hero's lower edge is under its line, gone with that edge halfway up
    // the screen.
    const hop = trans && trans.kind === 'hop';
    const F = window.abissalFlight, far = gameOn() && !pilot.on && ((F && F.arriving) || document.documentElement.classList.contains('is-coming')); // (not here yet)
    const B = !far && !reduced && !view.dock && rigOK && (hop ? !!nodes.storySec : section === 'inicio') ? anchorFor('inicio') : null;
    let there = B ? 1 : 0;
    if (B && hop) {
      const mid = view.h * 0.5;
      there = smooth(clamp01((nodes.storySec.getBoundingClientRect().top - mid) / Math.max(1, B.y - mid)));
    }
    // (it comes and goes softly, and what dust was left on it goes with it)
    dust.k += (there - dust.k) * (1 - Math.exp(-dt / 0.08));
    if (!there && dust.k < 0.02 && (dust.live || dust.glow > 0)) clearDust();
    // It takes a blast only from over it (not across the legs of a guide setting off
    // from lower down).
    const on = there > 0 && at.y <= B.y + at.h * 0.02;
    dust.on = on;
    let I = 0;
    if (on) {
      dust.floor = (view.h / 2 - B.y) * view.wpp;
      dust.H = Math.max(at.h * view.wpp, 1e-3);
      if (jet.group && jet.thrust > 0.04 && shared.uDissolve.value < 0.5) {
        let n = 0, w = 0, reach = 0;
        dHit.set(0, 0, 0);
        dust.push.set(0, 0, 0);
        for (const m of jet.nozzles) {
          m.getWorldPosition(dV);
          if (dV.y < dust.floor) continue; // (not over it)
          n++;
          dD.setFromMatrixColumn(m.matrixWorld, 1).normalize().negate(); // out of the mouth
          // a blast that only grazes the floor spreads thin along it: all of it counts
          // steeper than about 50 degrees, none of it under about 17
          const g = smooth(clamp01((-dD.y - 0.3) / 0.5));
          if (g <= 0) continue;
          const s = (dust.floor - dV.y) / dD.y; // how far down its axis the floor is
          dHit.addScaledVector(dD, s * g).addScaledVector(dV, g);
          dust.push.x += dD.x * g; dust.push.z += dD.z * g;
          reach += s * g;
          w += g;
        }
        if (w > 0) {
          dust.hit.copy(dHit).divideScalar(w);
          dust.push.divideScalar(w);
          reach /= w;
          const R = 1.9 * dust.H; // the blast's reach
          I = Math.pow(clamp01(1 - reach / R), 2.4) * Math.min(1.5, jet.thrust * 1.35) * (w / n);
        }
      }
    }
    // The floor's glow follows the blast (and a flash on the touchdown fades out). Lit by
    // the blast, it is where the blast hits. Once the jets lift or swing away it stays
    // where it was last lit in full, fading there, drawn toward the hit only as far as
    // the blast still feeds it.
    const stale = dust.glow * Math.exp(-dt / 0.35);
    if (I > 0 && I * 0.8 >= stale) { dust.glow = I * 0.8; dust.gs.copy(dust.hit); }
    else dust.glow = stale;
    if (I > 0) dust.gp.lerpVectors(dust.gs, dust.hit, (I * 0.8) / dust.glow);
    else dust.gp.copy(dust.gs);
    dust.light = dust.glow * dust.k;
    glowDisk.visible = dust.light > 0.01;
    if (glowDisk.visible) {
      glowDisk.position.set(dust.gp.x, dust.floor + dust.H * 0.002, dust.gp.z);
      glowDisk.scale.setScalar(dust.H * (0.4 + 0.45 * Math.min(1, dust.glow)));
      glowMat.uniforms.uI.value = Math.min(1, dust.glow) * 0.9 * dust.k;
    }
    if (I > 0.03) {
      dust.carry += 460 * Math.min(1.2, I) * dt;
      const H = dust.H;
      while (dust.carry >= 1) {
        dust.carry -= 1;
        const a = Math.random() * TAU;
        const sp = H * (0.9 + Math.random() * 1.7) * (0.45 + 0.55 * Math.min(1, I));
        // flat out along the floor every way, more of it the way the jets lean
        const vx = Math.cos(a) * sp + dust.push.x * sp * 0.9, vz = Math.sin(a) * sp + dust.push.z * sp * 0.9;
        const r = H * 0.06 * Math.random();
        const spark = Math.random() < 0.14;
        if (gameOn() && !(spark && Math.random() < 0.4)) continue; // (out in the space there is only metal under it: sparks, a few, and the light)
        if (spark) {
          // grit: a hot spark skipping out fast and low
          dustSpawn(dust.hit.x, dust.floor + H * 0.01, dust.hit.z, vx * 1.9, H * (0.05 + 0.25 * Math.random()), vz * 1.9,
            0.35 + Math.random() * 0.35, 0.7, 4 + Math.random() * 3, 0.95);
          continue;
        }
        dustSpawn(dust.hit.x + Math.cos(a) * r, dust.floor + H * 0.01, dust.hit.z + Math.sin(a) * r, vx, H * (0.02 + 0.1 * Math.random()), vz,
          0.8 + Math.random() * 1.0, (0.24 + 0.2 * Math.random()) * (0.55 + 0.45 * Math.min(1, I)), 16 + Math.random() * 20, 0.4 + 0.6 * Math.random() * Math.min(1, I));
      }
    } else dust.carry = 0;
    if (!dust.live) return;
    const drag = Math.exp(-2.6 * dt);
    let alive = 0;
    for (let i = 0; i < N_DUST; i++) {
      dust.age[i] += dt;
      const k = dust.age[i] / dust.life[i];
      if (k >= 1) { dAlpha[i] = 0; continue; }
      alive++;
      const H = dust.H;
      dust.vel[i * 3] *= drag;
      dust.vel[i * 3 + 2] *= drag;
      // slowing down, it billows up a little
      dust.vel[i * 3 + 1] = dust.vel[i * 3 + 1] * drag + H * 0.3 * dt * smooth(k);
      dPos[i * 3] += dust.vel[i * 3] * dt;
      dPos[i * 3 + 1] = Math.max(dust.floor, dPos[i * 3 + 1] + dust.vel[i * 3 + 1] * dt);
      dPos[i * 3 + 2] += dust.vel[i * 3 + 2] * dt;
      dHeat[i] = dust.h0[i] * (1 - k) * (1 - k);
      dSize[i] = dust.s0[i] * (0.6 + 2.4 * k);
      dAlpha[i] = dust.a0[i] * Math.min(1, dust.age[i] / 0.05) * Math.pow(1 - k, 1.4) * dust.k;
    }
    dust.live = alive;
    dGeo.attributes.position.needsUpdate = true;
    dGeo.attributes.aAlpha.needsUpdate = true;
    dGeo.attributes.aSize.needsUpdate = true;
    dGeo.attributes.aHeat.needsUpdate = true;
  }

  // Moving within a section: the body sheds a faint wake that the current takes away
  let shedCarry = 0;
  function shed(dt) {
    if (reduced || !points.visible || trans || shared.uDissolve.value > 0.4) return;
    const speed = Math.hypot(vel.x, vel.y);
    shedCarry += Math.max(0, speed - 25) * dt * 0.09;
    const H = at.h * view.wpp;
    while (shedCarry >= 1) {
      shedCarry -= 1;
      sampleOne(sv);
      spawn(sv.x, sv.y, sv.z,
        -vel.x * view.wpp * 0.15 + (Math.random() - 0.5) * H * 0.05,
        vel.y * view.wpp * 0.15 + H * 0.04,
        (Math.random() - 0.5) * H * 0.05,
        1.0 + Math.random() * 0.9, 0.35);
    }
  }

  function stepPool(dt) {
    if (!pool.live || !points.visible) return;
    const H = Math.max(at.h * view.wpp, 1e-3);
    const drag = Math.exp(-1.6 * dt);
    let alive = 0;
    for (let i = 0; i < N_POOL; i++) {
      const j = N_TRANSIT + i;
      pool.age[i] += dt;
      const k = pool.age[i] / pool.life[i];
      if (k >= 1) { pAlpha[j] = 0; continue; }
      alive++;
      const f = flow(pPos[j * 3] / H, pPos[j * 3 + 1] / H, pPos[j * 3 + 2] / H + i, time);
      pool.vel[i * 3] = pool.vel[i * 3] * drag + f[0] * H * 0.12 * dt;
      pool.vel[i * 3 + 1] = pool.vel[i * 3 + 1] * drag + f[1] * H * 0.12 * dt;
      pool.vel[i * 3 + 2] = pool.vel[i * 3 + 2] * drag + f[2] * H * 0.12 * dt;
      pPos[j * 3] += pool.vel[i * 3] * dt;
      pPos[j * 3 + 1] += pool.vel[i * 3 + 1] * dt;
      pPos[j * 3 + 2] += pool.vel[i * 3 + 2] * dt;
      const fadeIn = Math.min(1, pool.age[i] / 0.15);
      pAlpha[j] = pool.a0[i] * fadeIn * Math.pow(1 - k, 1.5);
    }
    pool.live = alive;
  }

  // Lantern motes: a slow orbit around the feet and knees. Falling, they become the
  // wind: streaming up past the body, faster while the scroll moves. Flying level
  // through the tunnels, the wind comes from ahead and streams back along it.
  let windW = 0, windT = 0, windA = Math.PI / 2;
  function stepMotes(dt, air, level) {
    if (!points.visible) return;
    const vis = 1 - shared.uDissolve.value;
    const s = root.scale.x;
    windW += (air - windW) * damp(4, dt);
    windT += dt * (0.5 + Math.min(1.4, Math.abs(scrollV) / 1100));
    // (which way the wind streams: up, or back along a body facing right)
    windA += (Math.PI / 2 + (Math.PI / 2) * level - windA) * damp(5, dt);
    const dx = Math.cos(windA), dy = Math.sin(windA);
    for (let i = 0; i < N_MOTE; i++) {
      const j = N_TRANSIT + N_POOL + i;
      const a = motePhase[i * 3] + time * motePhase[i * 3 + 1] * 0.55;
      const r = modelH * (0.3 + 0.12 * Math.sin(time * 0.7 + i)) * s;
      const y = modelH * (0.05 + 0.5 * motePhase[i * 3 + 2] + 0.04 * Math.sin(time * 1.3 + i * 2.1)) * s;
      let x = Math.cos(a) * r, yy = y, z = Math.sin(a) * r * 0.6;
      let alpha = (0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2 + i))) * (Math.sin(a) > -0.2 ? 1 : 0.35);
      if (windW > 0.01) {
        const f = (motePhase[i * 3 + 2] + windT * (0.8 + motePhase[i * 3 + 1])) % 1;
        const wr = modelH * (0.28 + 0.4 * ((i * 0.618) % 1)) * s;
        // along the wind from below the body to beyond it, spread across it, round the
        // middle of the body
        const a = (f * 1.7 - 0.85) * modelH * s, c = Math.cos(motePhase[i * 3]) * wr;
        x += (a * dx + c * dy - x) * windW;
        yy += (BODY_C * modelH * s + a * dy - c * dx - yy) * windW;
        z += (Math.sin(motePhase[i * 3]) * wr * 0.6 - z) * windW;
        alpha += (0.55 * Math.sin(Math.PI * f) - alpha) * windW;
      }
      pPos[j * 3] = root.position.x + x;
      pPos[j * 3 + 1] = root.position.y + yy;
      pPos[j * 3 + 2] = root.position.z + z;
      pAlpha[j] = vis * alpha;
    }
  }

  // ---------------------------------------------------------------------------
  // Look-at: head and neck turn toward the pointer (or what matters in the section)
  // ---------------------------------------------------------------------------
  const qTmp = new THREE.Quaternion();
  const qRoot = new THREE.Quaternion();
  const qParent = new THREE.Quaternion();
  const qOff = new THREE.Quaternion();
  const eTmp = new THREE.Euler();
  const headW = new THREE.Vector3();
  const tgtW = new THREE.Vector3();

  function lookTarget(now) {
    if (cine.k > 0.02) return [cine.x, cine.y];
    if (holo.want && holo.since < 1.5) return [holo.x, holo.y - holo.S * 0.5]; // (what it is showing us; and then us)
    if (now < glance.until) return [glance.x, glance.y];
    const idle = !pointer.has || now - pointer.at > 1800;
    if (idle && focusTarget && focusTarget.isConnected) {
      // (the contact card out of its place: where it belongs, not off the screen's edge)
      const r = focusTarget === nodes.terminal ? homeRect() : focusTarget.getBoundingClientRect();
      return clientToCanvas(r.left + r.width / 2, r.top + r.height / 2);
    }
    if (pointer.has) return clientToCanvas(pointer.x, pointer.y);
    return null;
  }

  
  function aimHead(dt, now, level) {
    if (!headBone) return;
    const t = dbg.noLook ? null : lookTarget(now);
    let yaw = 0, pitch = 0;
    if (t) {
      headBone.getWorldPosition(headW);
      toWorld(t[0], t[1], 6, tgtW);
      if (fetch1.see > 0.01) tgtW.lerp(fetch1.eye, fetch1.see); // (what it has in its hand, and then where that has gone)
      tgtW.sub(headW);
      // into the root's turned frame
      pivot.getWorldQuaternion(qRoot);
      tgtW.applyQuaternion(qTmp.copy(qRoot).invert());
      const a = Math.atan2(tgtW.x, tgtW.z);
      yaw = Math.abs(a) <= 1.05 ? a : Math.sign(a) * 1.05 * (1 - smooth(clamp01((Math.abs(a) - 1.05) / (Math.PI - 1.05))));
      pitch = clamp(-Math.atan2(tgtW.y, Math.hypot(tgtW.x, tgtW.z)), -0.5, 0.6);
    }
    // running in or flying, it watches where it goes
    const runW = level;
    yaw *= 1 - runW * 0.85;
    pitch *= 1 - runW * 0.6;
    // laid out level, chin up: it looks ahead, the way it flies
    if (jr.on) pitch -= 0.8 * clamp01((tilt.rotation.x - TILT.hover) / (TILT.fly - TILT.hover));
    else pitch -= 0.75 * cruise.tilt; // (its eyes on where it goes, whatever its body leans)
    // (stopped out there, it looks round after the mouse: flight.js, stepGaze. Its shoulders come
    // with it, a third as far: see update; and its head is held level, whatever its body leans)
    const Z = pilot.on ? pilot.gaze : null, zk = Z ? smooth(Z.k) : 0;
    if (fetch1.see > 0.01) pitch += 0.8 * clamp01((tilt.rotation.x - TILT.hover) / (TILT.fly - TILT.hover)) * fetch1.see;
    if (zk > 0) {
      yaw += (-Z.yaw / 1.35 - yaw) * zk;
      pitch += (-Z.pitch - 0.85 * tilt.rotation.x - pitch) * zk;
    }
    const k = reduced ? 1 : damp(3.2 + 13 * zk + 6 * fetch1.see, dt);
    drag.look += ((drag.k ? -0.5 * drag.turn : 0) - drag.look) * damp(7, dt);
    look.yaw += (yaw - look.yaw) * k;
    look.pitch += (pitch - look.pitch) * k;
    nod.v += (-nod.x * 110 - nod.v * 11) * dt;
    nod.x += nod.v * dt;
    shakeT += dt;
    const shake = shakeT < 1.4 ? 0.5 * Math.sin(shakeT * 14) * (1 - shakeT / 1.4) : 0;
    const parts = neckBone ? [[neckBone, 0.35], [headBone, 0.65]] : [[headBone, 1]];
    for (const [bone, w] of parts) {
      bone.parent.updateWorldMatrix(true, false);
      bone.parent.getWorldQuaternion(qParent);
      pivot.getWorldQuaternion(qRoot);
      qOff.setFromEuler(eTmp.set((look.pitch + nod.x) * w, (look.yaw + shake) * w, 0, 'YXZ'));
      if (Math.abs(drag.look) > 1e-3) qOff.premultiply(qSw.setFromAxisAngle(vA.set(0, 1, 0).applyQuaternion(qTmp.copy(qRoot).invert()), drag.look * w));
      // offset expressed in the root frame -> bone's parent frame
      qOff.premultiply(qRoot).multiply(qTmp.copy(qRoot).invert());
      qOff.premultiply(qTmp.copy(qParent).invert()).multiply(qParent);
      bone.quaternion.premultiply(qOff);
      bone.updateMatrixWorld(true);
    }
  }

  // Swing a bone so the direction to its child turns toward a target (weighted).
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const qSw = new THREE.Quaternion();
  const qId = new THREE.Quaternion();
  function swing(bone, child, target, w) {
    bone.getWorldPosition(vA);
    child.getWorldPosition(vB);
    vB.sub(vA).normalize();
    vA.subVectors(target, vA).normalize();
    qSw.setFromUnitVectors(vB, vA);
    qSw.copy(qId.identity().slerp(qSw, w));
    bone.parent.updateWorldMatrix(true, false);
    bone.parent.getWorldQuaternion(qParent);
    qSw.premultiply(qTmp.copy(qParent).invert()).multiply(qParent);
    bone.quaternion.premultiply(qSw);
    bone.updateMatrixWorld(true);
  }

  // Two-bone reach: place the elbow (bent down and back, away from the card),
  // then lay the forearm onto the target.
  const kS = new THREE.Vector3(), kE = new THREE.Vector3(), kH = new THREE.Vector3();
  const kDir = new THREE.Vector3(), kPole = new THREE.Vector3(), kTo = new THREE.Vector3();
  function reach(arm, target, w, pole) {
    const [upper, lower, hand] = arm;
    upper.getWorldPosition(kS);
    lower.getWorldPosition(kE);
    hand.getWorldPosition(kH);
    const a = kS.distanceTo(kE), b = kE.distanceTo(kH);
    kDir.subVectors(target, kS);
    const full = kDir.length() || 1e-6;
    kDir.divideScalar(full);
    const d = clamp(full, Math.abs(a - b) + 1e-5, (a + b) * 0.995);
    const alpha = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
    if (pole) kPole.copy(pole);
    else kPole.set(-0.35, -1, -0.45);
    kPole.addScaledVector(kDir, -kPole.dot(kDir)).normalize();
    kTo.copy(kS).addScaledVector(kDir, a * Math.cos(alpha)).addScaledVector(kPole, a * Math.sin(alpha));
    swing(upper, lower, kTo, w);
    kTo.copy(kS).addScaledVector(kDir, d);
    swing(lower, hand, kTo, w);
  }

  // ---------------------------------------------------------------------------
  // Rig poses: aims in model space, applied over whatever the clips did
  // ---------------------------------------------------------------------------
  //   pitch   upper body lean (+ forward)
  //   thigh   where the knee points from the hip; shin: where the ankle points
  //   kick    legs pedalling in the air;  flat: feet kept flat (else on the shins)
  //   up / back / scull / seat / push: where the hands go (weights; none = the clip's arms)
  //     up    raised and flailing, in the air
  //     back  swept back along the body: flying level, head first like a dart
  //     lead  of the arms swept back, one reaches out ahead instead (flying; see leadOf)
  //     scull out in front, paddling slowly, to hold itself at a portal
  //     seat  on the card beside the hips;  push: on the card in front, to get up
  // The time tunnels: hover (at a portal, legs paddling) and fly (level, legs trailing);
  // the lean that lays it level is the tilt (see setTilt), not part of the pose.
  const POSE = {
    air: { pitch: -0.1, thigh: [0.4, -0.62, 0.62], shin: [0.2, -0.6, -0.75], kick: 1, flat: 0, up: 1, back: 0, scull: 0, seat: 0, push: 0 },
    // caught in mid-air: arms up, the legs just dangling
    hang: { pitch: -0.1, thigh: [0.4, -0.62, 0.62], shin: [0.2, -0.6, -0.75], kick: 0.2, flat: 0, up: 1, back: 0, scull: 0, seat: 0, push: 0 },
    hover: { pitch: 0.05, thigh: [0.15, -0.94, 0.24], shin: [0.08, -0.98, -0.12], kick: 0, loose: 1, flat: 0, up: 0, back: 0, scull: 1, seat: 0, push: 0 },
    fly: { pitch: -0.12, thigh: [0.055, -1, -0.05], shin: [0.025, -1, -0.10], kick: 0, loose: 0.8, flat: 0, up: 0, back: 1, lead: 1, scull: 0, seat: 0, push: 0 },
    seat: { pitch: -0.14, thigh: [0.17, -0.06, 1], shin: [0.13, -0.16, 1], kick: 0, flat: 0, up: 0, back: 0, scull: 0, seat: 1, push: 0 },
    crouch: { pitch: 0.32, thigh: [0.2, -0.5, 0.85], shin: [0.06, -0.92, -0.38], kick: 0, flat: 1, up: 0, back: 0, scull: 0, seat: 0.5, push: 0 },
    push: { pitch: 0.45, thigh: [0.22, -0.32, 0.92], shin: [0.06, -0.96, -0.28], kick: 0, flat: 1, up: 0, back: 0, scull: 0, seat: 0, push: 1 },
    stand: { pitch: 0, thigh: [0.06, -1, 0.04], shin: [0.03, -1, -0.04], kick: 0, flat: 1, up: 0, back: 0, scull: 0, seat: 0, push: 0 },
    wind: { pitch: 0.45, thigh: [0.22, -0.4, 0.9], shin: [0.06, -0.94, -0.34], kick: 0, flat: 1, up: 0, back: 1, scull: 0, seat: 0, push: 0 },
    // On an open case (see stepPerch): sat on the top edge of its card, the thighs out
    // over the edge and the shins hanging from the knees, free to swing (dangle: how much
    // of the shins is the swing's: see stepLegs). Its right hand has the X (perchHold).
    perch: { pitch: -0.08, thigh: [0.15, -0.1, 1], shin: [0.08, -1, 0.1], kick: 0, flat: 0, up: 0, back: 0, scull: 0, seat: 0, push: 0, dangle: 1 },
    // The X in its hand and the jets at full (see stepPerch): stretched out on the burn, the
    // legs together and trailing, its free arm swept back along the body.
    haul: { pitch: -0.1, thigh: [0.1, -1, -0.12], shin: [0.07, -1, -0.22], kick: 0, flat: 0, up: 0, back: 1, scull: 0, seat: 0, push: 0 },
    // (and run out of climb, at the top: its knees up as for a tuck, that arm still back,
    // not thrown up over its head with the other)
    hoist: { pitch: 0.12, thigh: [0.2, -0.3, 0.95], shin: [0.08, -0.95, -0.3], kick: 0, flat: 1, up: 0, back: 1, scull: 0, seat: 0, push: 0 },
    // Hovering at rest on the jets (see stepHover): the legs hanging easy, knees a little
    // bent, the feet riding on the shins; the arms left to the clips (and the card).
    // (its soles down, where they burn: with the shins drawn back it was a stride, not a hover)
    drift: { pitch: 0.03, thigh: [0.14, -0.95, 0.19], shin: [0.07, -0.98, -0.10], kick: 0, loose: 1, flat: 0, up: 0, back: 0, scull: 0, seat: 0, push: 0 },
    // Flying upright from beat to beat (see stepCruise): one knee a little ahead of the
    // other, the shins trailing, the arms swept back and out.
    skim: { pitch: 0.05, thigh: [0.09, -0.97, 0.08], shin: [0.05, -0.86, -0.5], kick: 0, loose: 1, flat: 0, up: 0, back: 0.92, scull: 0, seat: 0, push: 0 },
    // Stopping itself with its hands (see brakeArms): sat back into it, the legs thrown out
    // ahead, one knee higher than the other; and held still on them, hanging easy.
    brace: { pitch: 0.16, thigh: [0.24, -0.60, 0.80], shin: [0.15, -0.92, 0.10], kick: 0, flat: 0, up: 0, back: 0, scull: 0, seat: 0, push: 0 },
    // Taking in what it has flown into the middle of the weather for: hung there, its chest up
    // to it and its arms wide (openArms).
    awe: { pitch: -0.20, thigh: [0.13, -0.97, 0.10], shin: [0.08, -0.93, -0.26], kick: 0, loose: 0.6, flat: 0, up: 0, back: 0, scull: 0, seat: 0, push: 0 },
    // Loading its core (novaArms): drawn in round it, knees up; and as it goes off, thrown open.
    load: { pitch: -0.06, thigh: [0.22, -0.74, 0.55], shin: [0.13, -0.80, -0.56], kick: 0, flat: 0, up: 0, back: 0, scull: 0, seat: 0, push: 0 },
    burst: { pitch: -0.30, thigh: [0.34, -0.92, -0.16], shin: [0.26, -0.90, -0.34], kick: 0, flat: 0, up: 0, back: 0, scull: 0, seat: 0, push: 0 },
    // (thrown by that, its arms and legs left behind, to where it was; then its boots swung in
    // behind it, to stop it with)
    thrown: { pitch: -0.10, thigh: [0.30, -0.56, 0.78], shin: [0.22, -0.66, 0.72], kick: 0, flat: 0, up: 0, back: 0, scull: 0, seat: 0, push: 0 },
    caught: { pitch: 0.10, thigh: [0.24, -0.93, -0.12], shin: [0.15, -0.70, -0.70], kick: 0, flat: 0, up: 0, back: 0, scull: 0, seat: 0, push: 0 },
    aloft: { pitch: 0.02, thigh: [0.17, -0.94, 0.20], shin: [0.10, -0.97, -0.13], kick: 0, loose: 1, flat: 0, up: 0, back: 0, scull: 0, seat: 0, push: 0 },
    // Down on its feet (stepGather): the knees take the weight, over soles flat on the floor. And
    // the same in the air, for a knock or before it springs off: the knees drawn up under it.
    land: { pitch: 0.30, thigh: [0.27, -0.50, 0.84], shin: [0.13, -0.90, -0.42], kick: 0, flat: 1, up: 0, back: 0.55, scull: 0, seat: 0, push: 0 },
    // (its knees up, for what goes on its boots: gainArms)
    fetch: { pitch: 0.16, thigh: [0.24, -0.42, 0.86], shin: [0.12, -0.95, -0.22], kick: 0, flat: 0, up: 0, back: 0, scull: 0, seat: 0, push: 0 },
    tuck: { pitch: 0.12, thigh: [0.20, -0.62, 0.72], shin: [0.10, -0.84, -0.52], kick: 0, flat: 0, up: 0, back: 0, scull: 0, seat: 0, push: 0 },
  };
  const POSE_KEYS = ['pitch', 'kick', 'loose', 'flat', 'up', 'back', 'lead', 'scull', 'seat', 'push', 'dangle'];
  function newPose() { return { pitch: 0, thigh: [0, -1, 0], shin: [0, -1, 0], kick: 0, loose: 0, flat: 0, up: 0, back: 0, lead: 0, scull: 0, seat: 0, push: 0, dangle: 0 }; }
  function mixPose(out, a, b, k) {
    for (const key of POSE_KEYS) { const x = a[key] || 0; out[key] = x + ((b[key] || 0) - x) * k; }
    for (let j = 0; j < 3; j++) {
      out.thigh[j] = a.thigh[j] + (b.thigh[j] - a.thigh[j]) * k;
      out.shin[j] = a.shin[j] + (b.shin[j] - a.shin[j]) * k;
    }
    return out;
  }
  const vD = new THREE.Vector3(), vT = new THREE.Vector3(), vS = new THREE.Vector3(), vHip = new THREE.Vector3(), vPo = new THREE.Vector3();
  const mFoot = new THREE.Matrix4(), mInv = new THREE.Matrix4(), pF = new THREE.Vector3(), qF = new THREE.Quaternion(), sF = new THREE.Vector3(), qFlat = new THREE.Quaternion();
  function modelDir(x, y, z, out) { return out.set(x, y, z).normalize().transformDirection(model.matrixWorld); }
  // turn a bone about a world axis
  function turnBone(bone, axis, angle) {
    qSw.setFromAxisAngle(axis, angle);
    bone.parent.updateWorldMatrix(true, false);
    bone.parent.getWorldQuaternion(qParent);
    qSw.premultiply(qTmp.copy(qParent).invert()).multiply(qParent);
    bone.quaternion.premultiply(qSw);
    bone.updateMatrixWorld(true);
  }
  // the feet ride on the shins (and are kept flat on a floor), weighted
  function plantFeet(w, flat) {
    for (const leg of legs) {
      leg.lower.updateWorldMatrix(true, false);
      leg.foot.parent.updateWorldMatrix(true, false);
      mFoot.multiplyMatrices(leg.lower.matrixWorld, leg.rel).premultiply(mInv.copy(leg.foot.parent.matrixWorld).invert());
      mFoot.decompose(pF, qF, sF);
      if (flat > 0) {
        model.getWorldQuaternion(qFlat).multiply(leg.flatQ);
        leg.foot.parent.getWorldQuaternion(qTmp);
        qF.slerp(qFlat.premultiply(qTmp.invert()), flat);
      }
      leg.foot.position.lerp(pF, w);
      leg.foot.quaternion.slerp(qF, w);
      leg.foot.updateMatrixWorld(true);
    }
  }
  // In flight (stepPilot) the limbs trail behind what the body does: how far to the side and
  // back the legs swing out, the shins after them, how hard it turns (turn, -1..1); look: how
  // far round its head is already.
  const drag = { k: 0, leg: 0, legZ: 0, shin: 0, shinZ: 0, turn: 0, look: 0 };
  // On its jets it never hangs quite still: it rocks, slowly, and its legs (loose) come after
  // that, both of them, the shins last, as anything does that hangs. (One forward as the
  // other goes back is walking.) t: when.
  const rock = (t) => 0.62 * Math.sin(t * 1.25) + 0.38 * Math.sin(t * 0.77 + 1.9), roll1 = (t) => 0.6 * Math.sin(t * 0.93 + 0.7) + 0.4 * Math.sin(t * 0.58 + 2.6);
  function applyPose(P, w) {
    if (w < 0.001) return;
    model.updateMatrixWorld(true);
    // the upper body leans (the legs are re-aimed below, so they don't lean with it)
    if (P.pitch) turnBone(rigBody, modelDir(1, 0, 0, vD), P.pitch * w);
    const dangle = P.dangle || 0;
    legs.forEach((leg, i) => {
      const s = leg.side;
      const kick = P.kick * Math.sin(time * 4.4 + (s > 0 ? 0 : Math.PI));
      const tuck = drag.k * clamp01(-s * drag.turn); // (the knee on the inside of the turn comes up)
      const L1 = P.loose || 0, late = s > 0 ? 0 : 0.16, lz = 0.030 * L1 * rock(time - 0.35 - late), lx = 0.014 * L1 * roll1(time - 0.35), sz1 = 0.044 * L1 * rock(time - 0.75 - late), sx1 = 0.022 * L1 * roll1(time - 0.75);
      leg.upper.getWorldPosition(vT).add(modelDir(P.thigh[0] * s + lx + drag.k * drag.leg, P.thigh[1], P.thigh[2] + lz + 0.22 * kick + drag.k * drag.legZ + 0.34 * tuck, vD));
      swing(leg.upper, leg.lower, vT, w);
      // (sat on an edge, the shin hangs from the knee at the angle its swing has it,
      // a touch forward of straight down at rest)
      const a = perch.legs[i].a + PERCH.rest;
      const sx = P.shin[0] * s + sx1 + drag.k * drag.shin, sy = P.shin[1], sz = P.shin[2] + sz1 + 0.3 * kick + drag.k * drag.shinZ - 0.42 * tuck;
      leg.lower.getWorldPosition(vT).add(modelDir(sx, sy + (-Math.cos(a) - sy) * dangle, sz + (Math.sin(a) - sz) * dangle, vD));
      swing(leg.lower, leg.end, vT, w);
    });
    plantFeet(w, P.flat);
    // (and the foot trails the shin: toes down as it swings forward, up on the way back)
    if (dangle > 0) legs.forEach((leg, i) => turnBone(leg.foot, modelDir(1, 0, 0, vD), clamp(perch.legs[i].v * 0.07, -0.45, 0.45) * dangle * w));
    // hands
    const sum = P.up + P.back + P.scull + P.seat + P.push;
    if (sum < 1e-3) return;
    const Hm = modelH;
    rigHips.getWorldPosition(vHip);
    model.worldToLocal(vHip);
    arms.forEach((arm, i) => {
      const s = armSide[i];
      arm[0].getWorldPosition(vS);
      model.worldToLocal(vS);
      vT.set(0, 0, 0);
      vPo.set(0, 0, 0);
      const fl = Math.sin(time * 5.2 + i * 2.4);
      const add = (k, x, y, z, px, py, pz) => { vT.x += k * x; vT.y += k * y; vT.z += k * z; vPo.x += k * px; vPo.y += k * py; vPo.z += k * pz; };
      if (P.up) add(P.up, vS.x + s * 0.16 * Hm, vS.y + (0.3 + 0.06 * fl) * Hm, vS.z + 0.06 * Hm, s, 0.15, -0.5);
      if (P.back) {
        // flying, one of them reaches out ahead instead: up past the shoulder in model
        // space, which laid level is the way it flies, and a little forward (down, laid
        // level) to clear the big head, the fist out in front under its chin
        const ld = P.lead ? P.lead * leadOf(s) : 0;
        // (turning, the one behind goes out like a wing, the other points the way)
        const wing = drag.k * Math.abs(drag.turn), sweep = drag.k * drag.leg;
        if (ld < 1) add(P.back * (1 - ld), vS.x + (s * (0.1 + 0.15 * wing + 0.01 * fl) + 0.12 * sweep) * Hm, vS.y - (0.34 - 0.13 * wing) * Hm, vS.z - 0.14 * Hm, s, 0.2, 1);
        if (ld > 0) add(P.back * ld, vS.x + (s * 0.08 - 0.15 * drag.k * drag.turn) * Hm, vS.y + 0.55 * Hm, vS.z + (0.25 + 0.015 * fl) * Hm, s, 0, -1);
      }
      if (P.scull) {
        const sc = Math.sin(time * 1.6 + i * 0.5); // (both of them, to steady it)
        add(P.scull, vS.x + s * (0.18 + 0.05 * sc) * Hm, vS.y - (0.07 - 0.06 * sc) * Hm, vS.z + (0.2 + 0.04 * sc) * Hm, s, -0.6, -0.4);
      }
      if (P.seat) add(P.seat, vHip.x + s * 0.32 * Hm, vHip.y + 0.03 * Hm, vHip.z - 0.12 * Hm, s * 0.5, 0.1, -1);
      if (P.push) add(P.push, vHip.x + s * 0.24 * Hm, vHip.y - 0.14 * Hm, vHip.z + 0.2 * Hm, s, 0.1, -0.6);
      vT.divideScalar(sum);
      model.localToWorld(vT);
      reach(arm, vT, Math.min(1, sum) * w, vPo.lengthSq() > 1e-6 ? vPo.normalize().transformDirection(model.matrixWorld) : null);
    });
  }
  // Flown by hand and firing (flight.js: guide.aim): it turns to what it shoots at and puts the
  // arm on that side straight out ahead, its palm to it; every shot thrusts the hand forward to
  // the arm's full reach, and the other arm goes back and down against it. (We are right behind
  // it: an arm straight ahead would be hidden by its own body. So it is held out to where the
  // sights are on the screen as much as into it, and the body comes round with it.) What
  // leaves the palm is the space's (flight-shots.js), which asks where it is (palm).
  //   turn, lean  how far round the body comes, and into it (rad)   rest, reach  how far out the hand is held, and
  //   goes with a shot (arm lengths)   push  the shoulder going out after it, held and with a
  //   shot (arm lengths)   side  which arm, on the screen (-1 left, 1 right)
  const AIM = { turn: 0.62, lean: 0.24, rest: 0.80, reach: 1, push: [0.08, 0.46] };
  const aimed = { k: 0, lead: [0, 0], at: null, side: 1, s: 1, thrust: 0, t: 0, to: new THREE.Vector3(), dir: new THREE.Vector3(), out: new THREE.Vector3() };
  function aimArms() {
    const A = window.abissalFlight && window.abissalFlight.guide.aim, k = A && pilot.on ? A.k : 0;
    const dt = clamp(time - aimed.t, 0, 0.05);
    aimed.t = time;
    if (k < 1e-3) { aimed.k = aimed.thrust = 0; aimed.lead.fill(0); aimed.at = null; return; }
    // (the arm on the side of the sights; it keeps to it while they are about in the middle)
    rigBody.getWorldPosition(vT);
    const off = (A.x - toCanvas(vT)[0]) / at.h;
    if (Math.abs(off) > 0.12 || !aimed.k) aimed.side = off < -0.04 ? -1 : 1;
    if (!aimed.k) aimed.s = aimed.side;
    aimed.s += (aimed.side - aimed.s) * (1 - Math.exp(-11 * dt));
    aimed.thrust += (A.kick - aimed.thrust) * (1 - Math.exp(-(A.kick > aimed.thrust ? 60 : 16) * dt));
    aimed.k = k;
    const w = k * k * (3 - 2 * k);
    turnBone(rigBody, modelDir(0, 1, 0, vD), AIM.turn * aimed.s * modelDir(0, 0, 1, vS).z * w);
    turnBone(rigBody, vD.set(-1, 0, 0), AIM.lean * w);
    let best = -1;
    arms.forEach((arm, i) => {
      const o = modelDir(armSide[i], 0, 0, aimed.out).x >= 0 ? 1 : -1, lead = clamp01(0.5 + 0.5 * o * aimed.s);
      arm[0].getWorldPosition(vT);
      arm[1].getWorldPosition(vS);
      const len = vT.distanceTo(vS) + vS.distanceTo(arm[2].getWorldPosition(vD));
      // out ahead: over to the sights and into the screen, level with the shoulder (any higher
      // and its big head is in front of the hand)
      toWorld(A.x, A.y, vT.z, aimed.to).sub(vT);
      const x = Math.max(aimed.to.x * o, 0.6 * len), y = clamp(aimed.to.y, -0.5 * x, -0.22 * x), far = Math.hypot(x, y);
      const l = clamp(far / (2 * len), 0.44, 0.54); // (the most of it is ahead)
      aimed.dir.set((x / far) * l * o, (y / far) * l, -Math.sqrt(1 - l * l));
      const go = (AIM.rest + (AIM.reach - AIM.rest) * aimed.thrust) * len;
      // (it reaches from the shoulder)
      vS.copy(aimed.dir).multiplyScalar((AIM.push[0] + (AIM.push[1] - AIM.push[0]) * aimed.thrust) * len * lead * w);
      vT.add(vS);
      arm[0].position.copy(arm[0].parent.worldToLocal(vPo.copy(vT)));
      arm[0].updateMatrixWorld(true);
      // and the other: down and back, further with every shot
      vD.set(0.42 * o, -0.62, 0.38 + 0.16 * aimed.thrust).multiplyScalar(len).lerp(vS.copy(aimed.dir).multiplyScalar(go), lead);
      vT.add(vD);
      vPo.set(0.35 * o, -1 + 0.9 * (1 - lead), 0.25 + 0.75 * (1 - lead));
      // (stopping meanwhile, that other hand goes on with it: see brakeArms)
      reach(arm, vT, w * (1 - (1 - lead) * repel.k), vPo);
      aimed.lead[i] = w * lead;
      if (lead > 0.5) { palmUp(i, aimed.dir, w * (2 * lead - 1)); openHand(i, w * (2 * lead - 1)); best = i; }
    });
    const P = best < 0 ? null : blast.ports[best] || arms[best][2];
    if (P) { P.updateWorldMatrix(true, false); aimed.at = toCanvas(P.getWorldPosition(vS)); }
    chest.flare = Math.max(chest.flare, 0.7 * k * A.kick);
  }
  // Stopping itself (flight.js: stepBrake): both arms thrown out ahead, wide enough that they
  // are seen past it, the hands bent back and their palms square to the way it flies, the
  // elbows giving to what they push at; then, held still, out to its sides and down, the palms
  // under it. What comes out of them is stepRepel's.
  const repel = { k: 0, jet: 0, n: 0, port: false, fx: null, warm: 0, hands: [0, 1].map(() => ({ at: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), p: 0 })) };
  const rD = new THREE.Vector3(), rS = new THREE.Vector3(), rTo = new THREE.Vector3(), rUp = new THREE.Vector3();
  function brakeArms() {
    const B = pilot.on && window.abissalFlight ? window.abissalFlight.guide.brake : null, k = B ? clamp01(B.k) * jr.w : 0;
    repel.k = k;
    repel.jet = B ? B.jet * jr.w : 0;
    if (k < 1e-3) {
      if (repel.port) { repel.port = false; blastOff(); }
      return;
    }
    const w = smooth(clamp01(k * 1.12)), L = B.load, over = Math.max(0, B.k - 1);
    rD.set(B.x, B.y, B.z);
    arms.forEach((arm, i) => {
      modelDir(armSide[i], 0, 0, rS);
      arm[0].getWorldPosition(vT);
      const len = vT.distanceTo(arm[1].getWorldPosition(vS)) + vS.distanceTo(arm[2].getWorldPosition(vD));
      const jolt = 0.014 * repel.jet * Math.sin(time * 57 + i * 2.1), sway = 0.035 * (1 - L) * Math.sin(time * 2.3 + i * 1.9);
      vT.addScaledVector(rD, (0.10 + (0.62 - 0.10 * repel.jet + 0.5 * over) * L + jolt) * len)
        .addScaledVector(rS, (0.62 - 0.14 * L) * len);
      vT.y += (-0.56 + 0.40 * L + jolt + sway) * len;
      vPo.copy(rS).multiplyScalar(0.9).addScaledVector(rD, -0.5);
      vPo.y -= 0.75;
      reach(arm, vT, w, vPo);
      rTo.copy(rD).multiplyScalar(0.08 + 0.92 * L).addScaledVector(rS, 0.26 - 0.10 * L);
      rTo.y -= 1 - 0.74 * L;
      rUp.copy(rS).multiplyScalar(0.9 - 0.65 * L).addScaledVector(rD, 0.6 * (1 - L));
      rUp.y += L;
      squarePalm(i, rTo.normalize(), w, rUp);
      openHand(i, w);
    });
    const open = smooth(clamp01((k - 0.3) / 0.45)), lit = open * Math.min(1, 0.25 + 0.85 * repel.jet) * (0.92 + 0.08 * Math.sin(time * 31));
    blast.drawIris(open);
    lightPort(lit);
    // (drawn over whatever is before them: only while it is the palm itself we see)
    for (const P of blast.ports) if (P) { P.updateWorldMatrix(true, false); P.visible = open > 0.01 && rTo.set(0, 0, 1).transformDirection(P.matrixWorld).z > 0.2; }
    chest.flare = Math.max(chest.flare, 0.85 * repel.jet);
    repel.port = true;
  }
  // Its arms wide, palms up and out, for what comes to it (flight-weather.js).
  function openArms() {
    const E = pilot.on && window.abissalFlight ? window.abissalFlight.guide.evo : null, G = E ? window.abissalFlight.guide.gain : null, k = E ? clamp01(E.k) * jr.w * (G && G.on ? smooth(clamp01((E.t - E.HIT + 0.05) / 0.16)) : 1) : 0;
    if (k < 1e-3) return;
    const taut = smooth(clamp01((E.t - E.HIT + 0.12) / 0.2)) * (1 - smooth(clamp01((E.t - E.HIT - 0.3) / 1.1)));
    arms.forEach((arm, i) => {
      modelDir(armSide[i], 0, 0, rS);
      modelDir(0, 0, 1, rD);
      arm[0].getWorldPosition(vT);
      const len = vT.distanceTo(arm[1].getWorldPosition(vS)) + vS.distanceTo(arm[2].getWorldPosition(vD));
      vT.addScaledVector(rS, (0.78 + 0.16 * taut) * len).addScaledVector(rD, (0.30 - 0.42 * taut) * len);
      vT.y += (-0.34 + 0.22 * taut + 0.03 * Math.sin(time * 2.1 + i) + 0.02 * taut * Math.sin(time * 61 + i * 2)) * len;
      vPo.copy(rS).multiplyScalar(0.5).addScaledVector(rD, -0.7);
      vPo.y -= 0.6;
      reach(arm, vT, k, vPo);
      openHand(i, k);
    });
    chest.flare = Math.max(chest.flare, k * smooth(clamp01(E.t / E.HIT)) * 0.9 + 1.4 * taut);
  }
  // The core in its chest, loaded (flight.js, stepNova): its hands come in on either side of what
  // it gathers there, the nearer the more there is of it, and shake with holding it; let go of,
  // they are thrown wide.
  const nova = { fx: null, wait: 0, at: new THREE.Vector3(), out: new THREE.Vector3(0, 0, 1), k: 0, flash: 0 };
  function novaArms() {
    const C = pilot.on && window.abissalFlight ? window.abissalFlight.guide.core : null, k = C ? clamp01(C.face) * jr.w : 0;
    if (k < 1e-3 || !chest.group) return;
    chest.group.getWorldPosition(nova.at);
    modelDir(0, 0, 1, rD);
    arms.forEach((arm, i) => {
      modelDir(armSide[i], 0, 0, rS);
      arm[0].getWorldPosition(vT);
      const len = vT.distanceTo(arm[1].getWorldPosition(vS)) + vS.distanceTo(arm[2].getWorldPosition(vD)), w = clamp01(C.wide), L = C.k, z = clamp01(C.back), q = clamp01(C.hold) * (1 - z);
      const shake = (0.006 + 0.022 * L * L) * Math.sin(time * 71 + i * 2.3) * (1 - w);
      // (holding it)
      vS.copy(nova.at).addScaledVector(rD, (0.50 + 0.16 * L) * len).addScaledVector(rS, (0.98 - 0.42 * L + shake) * len);
      vS.y += (-0.16 + 0.10 * L + 0.02 * Math.sin(time * 3.1 + i * 2)) * len + shake * len;
      // (letting go)
      vT.addScaledVector(rS, 0.86 * len).addScaledVector(rD, -0.34 * len);
      vT.y += (0.30 + 0.03 * Math.sin(time * 47 + i)) * len;
      vT.lerpVectors(vS, vT, w);
      // (thrown: they are left hanging out to where it was; and spread low, as it catches itself)
      if (z + q > 1e-3) {
        arm[0].getWorldPosition(vD);
        vS.copy(vD).addScaledVector(rS, 0.60 * len).addScaledVector(rD, 0.66 * len);
        vS.y += (0.16 + 0.10 * i) * len;
        vT.lerp(vS, z);
        vS.copy(vD).addScaledVector(rS, 0.80 * len).addScaledVector(rD, 0.16 * len);
        vS.y -= 0.40 * len;
        vT.lerp(vS, q);
      }
      vPo.copy(rS).multiplyScalar(0.9).addScaledVector(rD, -0.5 - 0.3 * w);
      vPo.y -= 0.55 - 0.3 * w;
      reach(arm, vT, k, vPo);
      rTo.copy(rS).multiplyScalar(-1).addScaledVector(rD, -0.25).lerp(rUp.copy(rD).addScaledVector(rS, 0.55), w);
      rUp.set(0, 0.5 + 0.5 * w, 0).addScaledVector(rD, 0.85 * (1 - w)).addScaledVector(rS, 0.5 * w);
      squarePalm(i, rTo.normalize(), k, rUp);
      openHand(i, k);
    });
  }
  // What it has come to, taken (flight.js, stepFetch; what is seen of it: avatar-gain.js): an arm out for
  // it, palm up; it gives as that lands in it, and brings it in before its chest, where the case opens;
  // its fingers shut; off to where it belongs, a little back first and then all at once; and pressed home.
  // Then what that has made of it, tried: the arm it is on held up to be seen.
  //   at, up    the middle of what holds it, and which way is off the palm    two  each hand, its own
  //   place     where it goes, in the world    eye, see  what its eyes are on, and how much
  const pt = () => ({ p: new THREE.Vector3(), n: new THREE.Vector3(0, 1, 0) });
  const fetch1 = { fx: null, wait: 0, asked: false, at: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), two: [pt(), pt()], place: new THREE.Vector3(), places: [], eye: new THREE.Vector3(), see: 0, wave: { t: 9, at: new THREE.Vector3() }, had: 0, lent: false, from: new THREE.Vector3(), size: 0.01, dash: 0, fire: 0 };
  const fA = new THREE.Vector3(), fB = new THREE.Vector3(), fC = new THREE.Vector3(), fP = new THREE.Vector3(), fN = new THREE.Vector3(), fU = new THREE.Vector3(), fO = new THREE.Vector3(), fS = new THREE.Vector3(), fF = new THREE.Vector3();
  const ease1 = (x, a, b) => smooth(clamp01((x - a) / (b - a)));
  // (the fingers of a hand shut over what is in it, so far: 0 flat, 1 a fist)
  function gripHand(i, w, c) {
    const Hd = hands[i], P = blast.ports[i];
    if (!Hd || !P || w < 0.001) return;
    openHand(i, w);
    if (c < 0.01) return;
    P.updateWorldMatrix(true, false);
    oN.set(0, 0, 1).transformDirection(P.matrixWorld);
    for (const [wrist, f1, f2, tip] of Hd.fingers) {
      fA.subVectors(f1.getWorldPosition(oA), wrist.getWorldPosition(oB)).normalize();
      fB.crossVectors(fA, oN).normalize();
      turnBone(f1, fB, 0.95 * c * w);
      if (tip) turnBone(f2, fB, 1.05 * c * w);
    }
    const [t1, t2] = Hd.thumb, mid = Hd.fingers[1];
    fA.subVectors(mid[1].getWorldPosition(oA), mid[0].getWorldPosition(oB)).normalize();
    turnBone(t1, fA, (armSide[i] > 0 ? 1 : -1) * 0.35 * c * w);
    if (t2) turnBone(t2, fA, (armSide[i] > 0 ? 1 : -1) * 0.35 * c * w);
  }
  const palmAt = (i, o) => { const P = blast.ports[i]; if (!P) return; P.updateWorldMatrix(true, false); P.getWorldPosition(o.p); o.n.set(0, 0, 1).transformDirection(P.matrixWorld); };
  // (where one of its places is now, and which way is out from there)
  const spot = (Q, p, n) => { Q.g.updateWorldMatrix(true, false); Q.g.localToWorld(p.copy(Q.p)); n.copy(Q.n).transformDirection(Q.g.matrixWorld); };
  function gainArms() {
    const G = pilot.on && window.abissalFlight ? window.abissalFlight.guide.gain : null, E = G && G.k > 1e-3 && (G.on || G.k > 0.01) ? G : null, X = fetch1.fx, k = E ? clamp01(E.k) * jr.w : 0, armR = 1 - armL;
    fetch1.see = 0;
    if (k < 1e-3 || !X || !chest.group || !PLACES[E.key]) return;
    const how = PLACES[E.key], t = E.t, W = WHEN, HIT = E.HIT, H = at.h * view.wpp, both = how.hand === 0, carrier = how.hand > 0 ? armL : armR, S1 = 0.088 * H;
    modelDir(0, 0, 1, fF);
    chest.group.getWorldPosition(fC);
    const mix1 = (a, b, q) => a + (b - a) * q, out = ease1(t, 0.04, 0.50), give = t > W.catch ? Math.exp(-(t - W.catch) * 8) * Math.sin(Math.min(Math.PI, (t - W.catch) * 13)) : 0, hold = ease1(t, W.catch - 0.02, W.open + 0.26);
    const back = ease1(t, W.shut + 0.04, W.go) * (1 - ease1(t, W.go, W.go + 0.12)), go = clamp01((t - W.go) / (HIT - W.go)), into = Math.pow(go, 2.4), after = t - HIT, press = after > 0 ? Math.exp(-after * 9) : 0, leave = ease1(after, 0.16, 0.62), show = ease1(after, 0.18, 0.55) * (1 - ease1(t, E.END - 0.95, E.END - 0.35));
    // the arm it is put on: brought across before it, its outer side to us; and then held up
    if (how.on === 'arm') {
      const i = 1 - carrier, arm = arms[i], w = k * ease1(t, 0.95, 1.36) * (1 - ease1(t, E.END - 0.9, E.END - 0.15));
      modelDir(armSide[i], 0, 0, fS);
      arm[0].getWorldPosition(fA);
      const len = fA.distanceTo(arm[1].getWorldPosition(vS)) + vS.distanceTo(arm[2].getWorldPosition(vD));
      const guard1 = E.key === 'guard';
      fP.copy(fA).addScaledVector(fS, -0.30 * len).addScaledVector(fF, (0.66 - 0.10 * press) * len);
      fP.y += (-0.10 - 0.16 * press) * len;
      fB.copy(fA).addScaledVector(fS, (guard1 ? 0.30 : -0.16) * len).addScaledVector(fF, ((guard1 ? 0.60 : 0.74) + 0.05 * Math.sin(after * 3)) * len);
      fB.y += (guard1 ? 0.24 : -0.10) * len; // (its shield, stood up before it)
      fP.lerp(fB, show);
      vPo.copy(fS).multiplyScalar(0.9).addScaledVector(fF, 0.1);
      vPo.y -= 0.35 + (guard1 ? 1.1 : -0.2) * show;
      reach(arm, fP, w, vPo);
      // (palm to its chest, so that what is on the back of that arm is to us)
      rTo.copy(fF).multiplyScalar(-1).addScaledVector(fS, -0.15);
      rUp.subVectors(arm[2].getWorldPosition(vS), arm[1].getWorldPosition(vD)).normalize();
      squarePalm(i, rTo.normalize(), w, rUp);
      gripHand(i, w, 1.2);
    }
    // where it goes
    const list = X.places[E.key];
    let Q = null;
    fetch1.places.length = 0;
    if (how.on === 'chest' || !list) { fO.set(0, 0, 1).transformDirection(chest.group.matrixWorld); fetch1.place.copy(fC).addScaledVector(fO, 0.01 * H); } else {
      Q = how.on === 'pad' ? list.find((q) => q.side > 0) || list[0] : list[0];
      spot(Q, fetch1.place, fO);
    }
    if (how.on === 'boots') for (const s of [armSide[0], armSide[1]]) { const q = list.find((o) => o.side * s > 0) || list[0], p = new THREE.Vector3(); spot(q, p, fN); fetch1.places.push(p); }
    // and what brings it there
    arms.forEach((arm, i) => {
      if (!both && i !== carrier) return;
      modelDir(armSide[i], 0, 0, fS);
      arm[0].getWorldPosition(fA);
      const len = fA.distanceTo(arm[1].getWorldPosition(vS)) + vS.distanceTo(arm[2].getWorldPosition(vD)), w = k * out * (1 - leave * (both ? (how.on === 'chest' ? 1 : 0.9) : 1));
      // out, to where that comes from
      fB.subVectors(fetch1.from, fA).normalize();
      fP.copy(fA).addScaledVector(fF, 0.60 * len).addScaledVector(fS, (both ? 0.02 : 0.24) * len).addScaledVector(fB, 0.16 * len);
      fP.y += (0.12 - 0.26 * give) * len;
      if (both) {
        // (cradled between the two of them, before its chest)
        fB.copy(fC).addScaledVector(fF, (0.66 + 0.06 * give) * len).addScaledVector(fS, (0.34 - 0.04 * ease1(t, W.shut, W.go)) * len);
        fB.y += (0.04 - 0.22 * give) * len;
        fP.lerp(fB, Math.max(out * 0.75, hold));
      } else {
        fB.copy(fC).addScaledVector(fF, 0.80 * len).addScaledVector(fS, 0.26 * len);
        fB.y += (0.10 - 0.10 * give) * len;
        fP.lerp(fB, hold);
      }
      let grip = 0.12 + 0.18 * hold + 0.42 * ease1(t, W.shut, W.shut + 0.2);
      rTo.copy(UP1).addScaledVector(fF, 0.10).addScaledVector(fS, both ? -0.55 : -0.12);
      rUp.copy(fF).multiplyScalar(0.8).addScaledVector(fS, both ? 0.3 : 0.35);
      if (how.on === 'boots') {
        // (one in each hand: down at its sides, and pushed off from there)
        const split = ease1(t, W.shut - 0.12, W.go - 0.02);
        fB.copy(fA).addScaledVector(fF, 0.52 * len).addScaledVector(fS, 0.34 * len);
        fB.y += (-0.30 + 0.12 * back - 0.55 * into + 0.10 * press) * len;
        fP.lerp(fB, split);
        rTo.lerp(fB.copy(UP1).multiplyScalar(-1).addScaledVector(fF, 0.35), split);
        rUp.lerp(fB.copy(fF).addScaledVector(fS, 0.35), split);
        grip *= 1 - split;
      } else if (go > 0 || back > 0) {
        if (how.on === 'chest') {
          fB.copy(fC).addScaledVector(fF, (0.36 - 0.10 * press) * len).addScaledVector(fS, (0.50 - 0.10 * press) * len);
          fB.y -= 0.16 * len; // (either side of it: seen to go in)
          fP.addScaledVector(fF, 0.10 * back * len);
          rTo.lerp(vS.copy(fF).multiplyScalar(-0.45).addScaledVector(fS, -1), into);
          rUp.lerp(vS.copy(fF).addScaledVector(UP1, 0.45), into);
        } else {
          // (its palm to the place, a hand's depth off it; pressed)
          fB.copy(fetch1.place).addScaledVector(fO, (0.040 - 0.012 * press) * H);
          vS.subVectors(arm[2].getWorldPosition(vT), blast.ports[i] ? blast.ports[i].getWorldPosition(vD) : vT);
          fB.add(vS.multiplyScalar(0.9));
          fP.addScaledVector(fO, 0.16 * back * len);
          fP.y += 0.12 * back * len;
          rTo.lerp(vS.copy(fO).multiplyScalar(-1), Math.min(1, go * 1.4));
          rUp.lerp(vS.copy(how.on === 'head' ? UP1 : fF).addScaledVector(fS, how.on === 'head' ? 0 : -1).addScaledVector(UP1, 0.5), Math.min(1, go * 1.4));
        }
        fP.lerp(fB, into);
        grip += (0.18 - grip) * into;
      }
      vPo.copy(fS).multiplyScalar(0.75).addScaledVector(fF, -0.25);
      vPo.y -= 0.8;
      reach(arm, fP, w, vPo);
      squarePalm(i, rTo.normalize(), w, rUp);
      gripHand(i, w, grip);
    });
    // where that leaves it
    arms.forEach((arm, i) => palmAt(i, fetch1.two[i]));
    if (both) {
      fetch1.at.addVectors(fetch1.two[0].p, fetch1.two[1].p).multiplyScalar(0.5);
      fetch1.at.y += (how.on === 'chest' ? mix1(-0.35, 0.42, hold) : -0.35) * S1;
      fetch1.up.copy(UP1);
    } else { fetch1.at.copy(fetch1.two[carrier].p); fetch1.up.copy(fetch1.two[carrier].n); }
    // (its eyes on it; then, a moment, on where that has gone; and up, to us)
    const see1 = ease1(t, 0, 0.25) * (1 - ease1(after, 0.55, 0.9));
    fetch1.see = k * see1;
    if (after < 0 || !fetch1.near) fetch1.eye.copy(t < W.catch ? fetch1.mid : fetch1.at); else if (how.on === 'head') fetch1.eye.copy(fC).addScaledVector(modelDir(armSide[armL], 0, 0, fA), 0.85 * H).addScaledVector(fF, 0.75 * H); else fetch1.eye.copy(fetch1.place);
  }
  const UP1 = new THREE.Vector3(0, 1, 0);
  Object.assign(fetch1, { mid: new THREE.Vector3(), near: true });
  // (what is seen of it, once the body is where it is to be this frame)
  function stepGain(dt) {
    const G = gameOn() && window.abissalFlight ? window.abissalFlight.guide : null, E = G && G.gain, X1 = fetch1;
    if (!E) return;
    const any = E.has.guard || E.has.thrust || E.has.chain || E.has.search || E.has.agents;
    if (!X1.fx) {
      // (made while nothing happens: see stepEvo)
      if (reduced || !rigOK || !visor.gain || !blast.ports.some(Boolean) || !(any || roaming())) return;
      if ((X1.wait += dt) < (any ? 0.3 : 1.0)) return;
      const t0 = Date.now();
      X1.fx = visor.gain();
      scene.add(X1.fx.cargo);
      X1.cost = Date.now() - t0;
      E.ask().then((p) => { X1.proto = p; }).catch((e) => console.warn('[avatar] gain', e));
      return;
    }
    const X = X1.fx;
    if (!X.fitted) {
      if (!X1.proto) return;
      const t0 = Date.now();
      X.fit(X1.proto);
      X.heartOf('guard');
      const all = X.all(), was = all.map((o) => o.visible);
      for (const o of all) o.visible = true;
      renderer.compile(scene, camera);
      all.forEach((o, i) => { o.visible = was[i]; });
      X1.cost += Date.now() - t0;
      E.ready = true;
    }
    const H = at.h * view.wpp, out = !tun.hidden && shared.uDissolve.value < 0.98, live = pilot.on && E.live ? 1 : 0;
    X1.dash += (Math.max(jet.dash, G.dash || 0) - X1.dash) * damp(9, dt);
    X1.fire = Math.max(X1.fire * (1 - damp(6, dt)), G.mates && G.mates.some((m) => m.kick > 0.5) ? 1 : 0);
    X.stepMods(dt, { on: E.on, key: E.key, has: E.has, live, time, melt: shared.uDissolve.value, seen: out, held: E.held, ward: E.ward, spec: E.spec, load: E.load, two: E.two, dash: X1.dash, fire: X1.fire });
    // where it hung, in this picture: as far off as it is, by its own measure
    const t = E.t;
    if (E.on) {
      const z = Math.max(-34, CAM_Z * (1 - Math.max(0.12, E.d))), q = (CAM_Z - z) / CAM_Z;
      toWorld(E.x, E.y, z, X1.from);
      X1.size = E.r * view.wpp * q;
      if (X1.n !== E.n) { X1.n = E.n; X1.mid.copy(X1.from); X1.caught = X1.home = false; X.heartOf(E.key); }
    }
    const C = X.stepCargo(dt, { on: E.on && pilot.on, n: E.n, seen: out, t, HIT: E.HIT, key: E.key, H, from: X1.from, fromS: X1.size, hand: X1.at, up: X1.up, two: X1.two, place: X1.place, places: X1.places });
    if (E.on) X1.mid.copy(C.at);
    // caught: a knock, a few sparks off its palm
    if (E.on && !X1.caught && t >= WHEN.catch) { X1.caught = true; sfx('gain-catch'); for (let i = 0; i < (view.dock ? 6 : 14); i++) jetSpark(X1.at, X1.up, H * (0.3 + 0.7 * Math.random()), H * 1.1, 0.25 + 0.3 * Math.random(), 0.9, 3 + 4 * Math.random(), 0.05, false); }
    if (E.on && !X1.opened && t >= WHEN.open) { X1.opened = true; sfx('gain-open'); }
    if (t < WHEN.open) X1.opened = false;
    // home: all of it feels that
    if (E.on && !X1.home && t >= E.HIT) {
      X1.home = true;
      X1.wave.t = 0;
      nod.v += 2.2;
      sfx('gain-home');
      const spots = X1.places.length ? X1.places : [X1.place];
      for (const p of spots) for (let i = 0; i < (view.dock ? 10 : 24) / spots.length; i++) { fA.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() * 0.9).normalize(); jetSpark(p, fA, H * (0.7 + 1.6 * Math.random()), H * 0.5, 0.25 + 0.45 * Math.random(), 1, 3 + 6 * Math.random(), 0.05 + 0.10 * Math.random(), false); }
      (X1.spots = X1.spots || [new THREE.Vector3(), new THREE.Vector3()]).forEach((v, i) => v.copy(spots[i] || spots[0]));
    }
    const V = X1.wave;
    if (V.t < 1.6) {
      V.t += dt;
      // (carried along with it: from where that is on it now)
      fA.copy(X1.places.length ? fB.addVectors(X1.places[0], X1.places[1]).multiplyScalar(0.5) : X1.place).applyMatrix4(shared.uInvRoot.value);
      shared.uGain.value.set(fA.x, fA.y, fA.z, 1.25 * (1 - Math.pow(1 - clamp01(V.t / 1.15), 1.8)));
      shared.uGainK.value = 1.7 * smooth(V.t / 0.05) * (1 - smooth((V.t - 0.55) / 1.0));
    } else shared.uGainK.value = 0;
    // (what it has in its hand lights it: the lamp of its chest, lent for that)
    if (E.on && C.glow > 0.01 && chest.light) {
      const s = root.scale.x;
      chest.light.position.copy(chest.group.worldToLocal(fA.copy(C.at).addScaledVector(fF, 0.02 * H).addScaledVector(UP1, 0.03 * H)));
      chest.light.distance = 1.5 * modelH * s;
      chest.light.intensity = Math.max(chest.light.intensity * (1 - C.glow), 1.35 * C.glow * s * s);
      X1.lent = true;
    } else if (X1.lent) { X1.lent = false; chest.light.position.set(0, 0, chest.z0); }
  }
  // (the wave its reactor sends out, on its way from the contact: flight.js, stepCall)
  const pulse = { fx: null };
  function stepPulse(dt) {
    const W = gameOn() && window.abissalFlight ? window.abissalFlight.guide.wave : null;
    if (!W || !chest.group) return;
    if (!pulse.fx) {
      // (made while nothing happens: see stepEvo)
      if (reduced || !rigOK || !W.call) return;
      pulse.fx = makePulse();
      scene.add(pulse.fx.mesh);
      pulse.fx.mesh.visible = true;
      renderer.compile(scene, camera);
      pulse.fx.mesh.visible = false;
    }
    if (!(pilot.on && (W.k > 0 || W.t < 4)) && !pulse.fx.mesh.visible) return;
    chest.group.updateWorldMatrix(true, false);
    chest.group.getWorldPosition(nova.at);
    const s = root.scale.x, K = pulse.fx.step(dt, W, nova.at, at.h * view.wpp, 1.2 * Math.hypot(view.w, view.h) * view.wpp, at.h, time, view.h, view.dpr) * (1 - shared.uDissolve.value);
    chest.ring.emissiveIntensity *= 1 + 2.4 * K;
    chest.mid.emissiveIntensity *= 1 + 3.2 * K;
    chest.halo.opacity = Math.min(1, chest.halo.opacity + 0.8 * K);
    chest.light.position.z = chest.z0 + (chest.zFar || 0) * clamp01(K);
    chest.light.distance = (2.2 + 2.4 * clamp01(K)) * modelH * s;
    chest.light.intensity += 2.6 * K * s * s;
    chest.flare = Math.max(chest.flare, 0.5 * K);
  }
  // (what that is built of, and its light: once the body is where it is to be this frame)
  function stepNova(dt) {
    const C = gameOn() && window.abissalFlight ? window.abissalFlight.guide.core : null;
    if (!C || !chest.group) return;
    if (!nova.fx) {
      // (made while nothing happens: see stepEvo)
      if (reduced || !rigOK || !visor.nova || !(C.has || (roaming() && evo.parts))) return;
      if (!C.k && !(C.has && pilot.on) && (nova.wait += dt) < 1.2) return;
      const t0 = Date.now();
      nova.fx = visor.nova();
      scene.add(nova.fx.group);
      const was = nova.fx.meshes.map((o) => o.visible);
      for (const o of [nova.fx.group, ...nova.fx.meshes]) o.visible = true;
      renderer.compile(scene, camera);
      nova.fx.meshes.forEach((o, i) => { o.visible = was[i]; });
      nova.cost = Date.now() - t0;
    }
    const there = !tun.hidden && shared.uDissolve.value < 0.98, on = C.has && there, live = pilot.on && there && C.has;
    // (over the bezel it had)
    chest.over += ((C.has ? 1 : 0) - chest.over) * damp(C.has ? 1.6 : 6, dt);
    if (chest.bezel) chest.bezel.visible = chest.over < 0.85;
    chest.group.updateWorldMatrix(true, false);
    chest.group.getWorldPosition(nova.at);
    nova.out.set(0, 0, 1).transformDirection(chest.group.matrixWorld);
    nova.k = live ? C.k : 0;
    nova.go = live ? C.go : 99;
    nova.flash = nova.go < 1.2 ? Math.exp(-nova.go * 5.5) : 0;
    nova.fx.step(dt, { on, melt: shared.uDissolve.value, k: nova.k, full: live ? C.full : 0, go: nova.go, rest: C.has ? C.rest : 0, ready: C.ready, no: live ? C.no : 0, at: nova.at, out: nova.out, H: at.h * view.wpp, time });
    // (its own lamp: next to nothing just after, and then it comes back)
    const s = root.scale.x, low1 = 0.18 + 0.82 * (C.has ? C.rest : 1), K = 1 + 2.6 * nova.k + 7 * nova.flash;
    chest.ring.emissiveIntensity *= low1 * K;
    chest.mid.emissiveIntensity *= low1 * K;
    chest.halo.opacity = Math.min(1, chest.halo.opacity * low1 + 0.7 * nova.k + 1.2 * C.ready);
    // (and on all of it, from there)
    chest.light.position.z = chest.z0 + (chest.zFar || 0) * smooth(nova.k);
    chest.light.distance = (2.2 + 3.4 * Math.max(nova.k, nova.flash)) * modelH * s;
    chest.light.intensity = chest.light.intensity * low1 + (3.0 * nova.k * nova.k * (0.9 + 0.1 * Math.sin(time * 53)) + 2.6 * nova.flash) * s * s * (1 - shared.uDissolve.value);
  }
  // (what the palms throw, once the body is where it is to be this frame)
  function stepRepel(dt) {
    const R = repel, B = window.abissalFlight ? window.abissalFlight.guide.brake : null, snd = window.abissalAudio;
    if (snd && snd.on && snd.palms) snd.palms(0.9 * R.jet);
    if (!R.fx) {
      // (made while nothing moves, after the holograms, and shown to the renderer: no hitch
      // the first time; or, asked for before that, there and then)
      if (reduced || !rigOK || !((B && B.on) || (cine.warm && (R.warm += dt) > 1))) return;
      R.fx = makeRepulse({ low: view.dock });
      scene.add(R.fx.group);
      R.fx.group.visible = true;
      renderer.compile(scene, camera);
      R.fx.group.visible = false;
    }
    if (R.jet < 0.004 && !R.fx.group.visible) { R.n = B ? B.n : 0; return; }
    const H = at.h * view.wpp, lit = B && B.n !== R.n && R.jet > 0.05 ? 0.35 + 0.65 * B.load : 0;
    if (lit) R.n = B.n;
    // (held still: now one of them a little more, now the other)
    const calm = B ? 1 - B.load : 1;
    R.hands.forEach((h, i) => {
      const P = blast.ports[i];
      h.p = P && R.port ? R.jet * (1 - aimed.lead[i]) * (1 + 0.16 * calm * Math.sin(time * 1.25 + i * Math.PI)) * smooth(clamp01((R.k - 0.3) / 0.4)) : 0;
      if (h.p < 0.004) return;
      P.updateWorldMatrix(true, false);
      P.getWorldPosition(h.at);
      h.dir.set(0, 0, 1).transformDirection(P.matrixWorld);
      jp.palm += h.p * h.p * (view.dock ? 70 : 130) * dt;
      for (; jp.palm >= 1; jp.palm -= 1) jetSpark(h.at, h.dir, H * (1.2 + 2.2 * Math.random()) * (0.4 + 0.6 * h.p), H * 0.7, 0.22 + 0.3 * Math.random(), 0.85, 4 + 6 * Math.random(), 0.06, false);
    });
    R.fx.step(dt, time, H, R.hands, B ? B.load : 0, lit);
    // (the light of the jets in its boots is theirs meanwhile: on its arms and its chest)
    if (jet.light && R.jet > jet.thrust) {
      jet.light.position.copy(jet.group.worldToLocal(vT.addVectors(R.hands[0].at, R.hands[1].at).multiplyScalar(0.5).addScaledVector(R.hands[0].dir, H * 0.04)));
      jet.light.color.set(0x9ff3e6);
      jet.light.intensity = 2.6 * R.jet * root.scale.x * root.scale.x;
      jet.light.distance = 1.5 * modelH * root.scale.x;
      R.lent = true;
    } else if (R.lent) {
      R.lent = false;
      jet.light.color.set(0xffdcb8);
    }
  }
  // the lowest point of the body down onto the floor (the anchor), weighted
  const vPin = new THREE.Vector3();
  // Down on the floor (flight.js: guide.touch, how many times by now). Its boots stay where they
  // came down and all of it above sinks between its knees, its head after that, and comes up
  // again: nothing of it is ever pressed flat.
  //   x, v  how far down, a spring   pin  its soles on the floor   t  since then
  const gather = { x: 0, v: 0, pin: 0, t: 9, n: -1 };
  function stepGather(dt) {
    const G = gather, F = gameOn() ? window.abissalFlight : null, n = F ? F.guide.touch || 0 : 0;
    if (G.n >= 0 && n > G.n) { G.t = 0; G.v += 20; nod.v += 3; }
    G.n = n;
    if (G.t > 3) { G.x = G.v = G.pin = 0; return; }
    G.t += dt;
    for (let k = dt; k > 1e-6; k -= 1 / 120) { const h = Math.min(k, 1 / 120); G.v += (-G.x * 90 - G.v * 14) * h; G.x += G.v * h; }
    const on = pilot.on || hov.on ? 1 : 0; // (off again already)
    G.pin += ((G.t < 0.62 ? on : 0) - G.pin) * damp(G.t < 0.62 ? 34 : 4.5, dt);
  }
  function applyGather() {
    const G = gather;
    if (G.t > 3) return;
    if (G.x > 1e-3) applyPose(POSE.land, Math.min(1, G.x));
    pinToFloor(G.pin);
  }
  function pinToFloor(w) {
    if (w < 0.001 || !floorPts.length) return;
    root.updateMatrixWorld(true);
    let low = Infinity;
    for (const [o, pt] of floorPts) low = Math.min(low, root.worldToLocal(vPin.copy(pt).applyMatrix4(o.matrixWorld)).y);
    pivot.position.y -= low * w;
    pivot.updateMatrixWorld(true);
  }
  // sat on an edge: what it sits on (just under the hip joints) down onto it, weighted
  function pinSeat(w) {
    if (w < 0.001) return;
    root.updateMatrixWorld(true);
    let y = 0;
    for (const leg of legs) y += root.worldToLocal(leg.upper.getWorldPosition(vPin)).y / legs.length;
    pivot.position.y -= (y - PERCH.pad * modelH) * w;
    pivot.updateMatrixWorld(true);
  }
  function applyRig() {
    // (in its corner of a small screen it is the clips' alone; flying there, it has its poses)
    if (!rigOK || reduced || (view.dock && !(view.full && pilot.on))) { if (rigOK && !reduced) presentHand(); return; }
    if (dbg.pose && POSE[dbg.pose]) { applyPose(POSE[dbg.pose], 1); if (dbg.pose !== 'fly' && dbg.pose !== 'hover' && dbg.pose !== 'drift') pinToFloor(1); return; } // QA
    if (jr.on && jr.pose) {
      applyPose(jr.pose, jr.w);
      pinToFloor(jr.pin);
      pinSeat(perch.seat);
      applyGather();
      if (jr.hop) { pivot.position.y += jr.hop; pivot.updateMatrixWorld(true); }
      brakeArms();
      openArms();
      novaArms();
      gainArms();
      aimArms();
    } else if (hov.on) { // (hovering at rest: its legs hang)
      applyPose(hoverPose(), 1);
      applyGather();
      applyShow();
    }
    presentHand();
    blendSnap();
  }

  // world -> canvas px (inverse of toWorld)
  function toCanvas(v) {
    const k = (CAM_Z - v.z) / CAM_Z;
    return [v.x / (view.wpp * k) + view.w / 2, view.h / 2 - v.y / (view.wpp * k)];
  }

  // Contact: the guide brings the card in. Out of sight, the card waits off the left
  // edge of the screen (parked whenever its place is out of view, so it is never seen
  // going). Once the guide is at Conexão with that place in view, it flies off to the
  // left to fetch it (fetch), comes back pushing it across to its place with both
  // hands on its left edge (push), and turns into the hold, its far arm going round
  // behind the card (tuck). Taken away midway (a jump, the scroll back up), it leaves
  // the card to glide on into place by itself, or still parked if none of it shows.
  //   fetch, push, tuck  the legs (s)   gap  hands to feet, across (body heights)
  //   lean  into the push (tilt, rad)   yaw  facing the card as it pushes
  //   show  the place in view enough to bring it in: its top above this share of the screen
  // (show: low enough that its shoulders, kept above the screen's bottom, come level
  // with the card's side rather than its top corner)
  const DELIV = { fetch: 0.62, push: 1.6, tuck: 0.7, gap: 0.37, lean: 0.62, yaw: 1.2, show: 0.6 };
  // pushing on the jets: legs trailing and paddling, the body leaning into the card
  const POSE_PUSH = { pitch: 0.18, thigh: [0.12, -0.95, -0.2], shin: [0.07, -0.98, -0.18], kick: 0.55, flat: 0, up: 0, back: 0, lead: 0, scull: 0, seat: 0, push: 1 };
  // (the projects are a flight here, not a row of cards: see stepPilot)
  const gameOn = () => !reduced && doc.classList.contains('has-flight');
  const delivBusy = () => deliv.st === 'fetch' || deliv.st === 'push' || deliv.st === 'tuck';
  const delivOn = () => !!nodes.terminal && !reduced && !view.dock;
  const holdH = () => Math.min(view.h * 0.24, 220); // (its size at the card: see anchorFor)
  // parked: far enough off the left edge for the guide behind it to be out of sight too
  const parkX = (home, h) => -(home.right + (DELIV.gap + 0.9) * h);
  // about to be fetched, with its place already in view (see greet)
  function delivSoon() {
    return delivOn() && deliv.st === 'parked' && homeRect().top < window.innerHeight * DELIV.show;
  }
  // a leg cut short with the guide away from its spot (off the left edge, or out
  // pushing): it flies back to it on the jets, not drifting there upright
  function delivReturn() {
    const B = anchorFor('contato');
    if (section === 'contato' && !trans && Math.hypot(B.x - at.x, B.y - at.y) > holdH() * 0.6) hopTo('contato', 'contato', 'fall');
  }
  // a field focused while it is out of sight (the keyboard can't scroll sideways to it):
  // the card straight to its place. (Clicked, or already in view on the card sliding in,
  // the push goes on: the card doesn't jump from under the pointer.)
  function deliverNow(field, byPointer) {
    if (deliv.st === 'home') return;
    if (deliv.st !== 'parked' && deliv.st !== 'fetch') {
      const f = field && field.getBoundingClientRect();
      if (byPointer || (f && f.left >= 0)) return;
    }
    const was = delivBusy();
    deliv.st = 'home';
    deliv.x = 0;
    if (was) delivReturn();
  }
  function stepDeliver(dt) {
    if (!delivOn()) { deliv.st = 'home'; deliv.x = 0; return; }
    const home = homeRect(), vh = window.innerHeight, h = holdH();
    // taken away midway: on into place by itself (at the pace it had), or still parked
    // if none of it shows
    if (delivBusy() && (trans || jr.on || section !== 'contato')) deliv.st = home.right + deliv.x <= 0 ? 'parked' : deliv.st === 'push' ? 'slide' : 'home';
    // its place scrolled back out of view before it got there: parked again (none of it
    // shows; with a field in it focused, on into place instead), and the guide back to
    // its spot to wait
    if ((deliv.st === 'fetch' || deliv.st === 'push' || deliv.st === 'slide') && home.top >= vh) {
      const busy = delivBusy();
      deliv.st = !formFocused() ? 'parked' : deliv.st === 'fetch' ? 'home' : 'slide';
      if (busy) delivReturn();
    }
    if (deliv.st === 'slide') {
      deliv.t += dt;
      const u = clamp01(deliv.t / DELIV.push);
      deliv.x = Math.min(0, hermite(deliv.X0, -deliv.X0 * 1.2, 0, 0, u));
      if (u < 1) return;
      deliv.st = 'home';
      deliv.x = 0;
    }
    if (deliv.st === 'home') {
      if (deliv.x !== 0) {
        deliv.x *= 1 - damp(5, dt);
        if (deliv.x > -0.5) deliv.x = 0;
      }
      // its place out of view: parked off the left edge, ready to be brought in (and
      // its one-shot reveal spent now, so it never plays in the middle of the push)
      if ((home.top >= vh || home.bottom <= 0) && !formFocused()) {
        deliv.st = 'parked';
        nodes.terminal.classList.add('is-in');
      } else return;
    }
    if (deliv.st === 'parked') {
      deliv.x = parkX(home, h);
      const near = goal && Math.hypot(goal.x - at.x, goal.y - at.y) < h * 0.6;
      if (section !== 'contato' || trans || jr.on || scrub.mid || !goal || !goal.clear || !near || home.top >= vh * DELIV.show) return;
      // (a hello still going when the place comes into view: cut short, off it goes)
      if (oneShot) { oneShot = false; fadeTo(baseName, 0.3); }
      deliv.st = 'fetch';
      deliv.t = 0;
      deliv.from = { x: at.x, y: at.y, yaw: at.yaw };
      snapRig(); // (out of the float, the drift and the lean, blended, not in one frame)
    }
    // a leg: it has the frame (no resting spring), on the clock
    deliv.t += dt;
    const holdY = Math.min(home.bottom + h * 0.16, view.h * 0.96);
    const P = jr.pose || (jr.pose = newPose());
    jr.on = true;
    vel.x = vel.y = 0;
    jr.pin = jr.spin = jr.bank = jr.hop = jr.squash = jr.pitch = 0;
    head.face = 0; // (its facing is laid out here: no turning round on its own)
    at.h = h;
    if (deliv.st === 'fetch') {
      // off to the left from a standstill, turning to face that way and laying itself
      // out level, out past the edge
      const u = clamp01(deliv.t / DELIV.fetch), A = deliv.from, xOut = -h * 1.1;
      at.x = hermite(A.x, 0, xOut, (xOut - A.x) * 1.8, u);
      at.y = A.y + (holdY - A.y) * smooth(u) - h * 0.1 * Math.sin(Math.PI * u);
      at.yaw = A.yaw + wrapPi(-YAW.fly - A.yaw) * smooth(clamp01(u / 0.3));
      const lvl = smooth(clamp01((u - 0.12) / 0.45));
      mixPose(P, POSE.hover, POSE.fly, lvl);
      jr.w = smooth(clamp01(u / 0.15));
      jr.tilt = TILT.hover + (TILT.fly * 0.85 - TILT.hover) * lvl;
      jr.fly = lvl;
      jr.air = 0.3 * lvl;
      jr.jet = 0.55 + 0.45 * smooth(clamp01(u / 0.3));
      [glance.x, glance.y] = [at.x - h * 3, at.y - h * 0.6];
      glance.until = performance.now() + 150;
      if (u < 1) return;
      // (out of sight: round behind the card, facing back the way it came, the card
      // brought up to just off the edge so it shows at once)
      deliv.st = 'push';
      deliv.t = 0;
      deliv.X0 = -(home.right + 0.2 * h);
    }
    if (deliv.st === 'push') {
      // the card: in briskly from just off the left edge, slowing all the way into its
      // place; the guide behind it, hands on its edge, leaning in on the jets and easing
      // off (the start's pace no more than 3x the way's, or it would overshoot)
      const u = clamp01(deliv.t / DELIV.push);
      deliv.x = Math.min(0, hermite(deliv.X0, -deliv.X0 * 1.2, 0, 0, u));
      const ease = smooth(clamp01((u - 0.5) / 0.5)); // (braking into its place)
      at.x = home.left + deliv.x - DELIV.gap * h;
      at.y = holdY;
      at.yaw = DELIV.yaw;
      mixPose(P, POSE_PUSH, POSE_PUSH, 0);
      jr.w = 1;
      jr.tilt = DELIV.lean * (1 - 0.4 * ease);
      jr.fly = 0;
      jr.air = 0.12;
      jr.jet = 0.95 - 0.5 * ease;
      [glance.x, glance.y] = [home.left + deliv.x + h, at.y - h * 0.55];
      glance.until = performance.now() + 150;
      if (u < 1) return;
      // in its place: a last shove carries it a touch on, and it springs back
      deliv.x = 0;
      tug.v -= 3.4;
      sfx('card-tug');
      deliv.st = 'tuck';
      deliv.t = 0;
    }
    // tuck: into the hold, its far arm round behind the card (see gripCard)
    const u = clamp01(deliv.t / DELIV.tuck), k = smooth(u);
    const B = anchorFor('contato');
    at.x = home.left - DELIV.gap * h + (B.x - (home.left - DELIV.gap * h)) * k;
    at.y = holdY;
    at.yaw = DELIV.yaw + wrapPi(B.yaw - DELIV.yaw) * k;
    mixPose(P, POSE_PUSH, POSE_PUSH, 0);
    jr.w = 1 - k;
    jr.tilt = DELIV.lean * 0.6 * (1 - k);
    jr.fly = 0;
    jr.air = 0.12 * (1 - k);
    jr.jet = 0.45 * (1 - smooth(clamp01(u / 0.7)));
    if (u < 1) return;
    // holding it: the rest is gripCard's, as on any arrival (hands already on it)
    deliv.st = 'home';
    goal = anchorFor('contato');
    snapTo(goal);
    grip.w = 1;
  }

  // Contact: it holds the terminal card by its left edge. When the focus moves to
  // another field it gives the card a jolt, as if it had moved the cursor itself.
  const gripTo = new THREE.Vector3(), gripPole = new THREE.Vector3();
  const GRIP_FWD = 0.2; // (how far forward of its shoulder the near hand holds the edge, in body heights)
  function gripCard(dt) {
    tug.v += (-tug.x * 60 - tug.v * 4.2) * dt;
    tug.x += tug.v * dt;
    const card = nodes.terminal;
    const here = section === 'contato' && !view.dock && card;
    shared.uCardHook.value = 0; // (on again below, while it holds the card)
    // the card wobbles with the jolt, and stands off its place while it is brought in
    // (individual transform properties compose with the card's own transform and
    // transitions; this is the one place that writes them)
    const wobble = here && !reduced && (Math.abs(tug.x) > 0.002 || Math.abs(tug.v) > 0.02);
    if (card && (wobble || deliv.x !== 0)) {
      const tx = deliv.x - (wobble ? tug.x * 16 : 0), ty = wobble ? tug.x * 4 : 0;
      const tr = `${tx.toFixed(2)}px ${ty.toFixed(2)}px`, ro = wobble ? `${(-tug.x * 2.6).toFixed(3)}deg` : '';
      if (tr !== cardTr) { card.style.translate = tr; cardTr = tr; } // (parked, it is the same every frame)
      if (ro !== cardRo) { card.style.rotate = ro; cardRo = ro; }
      cardDX = deliv.x;
      cardStyled = true;
    } else if (cardStyled) {
      card.style.translate = '';
      card.style.rotate = '';
      cardTr = cardRo = '';
      cardDX = 0;
      cardStyled = false;
    }
    if (card) {
      const wc = deliv.st === 'push' || deliv.st === 'slide' ? 'translate' : ''; // (a layer of its own only while it slides)
      if (card.style.willChange !== wc) card.style.willChange = wc;
    }
    // (off flying by hand, there is no card at its side any more: the page's cards are out in
    // the space, turning, and their box on the screen can be all of it)
    const flying = pilot.on && !view.dock;
    const near = goal && Math.hypot(goal.x - at.x, goal.y - at.y) < at.h * 0.25;
    const on = !!(here && !flying && goal.grip && near && !trans && !scrub.mid && !oneShot && arms.length);
    // a pull asked for while it was arriving or waving: take hold quickly, then pull
    // (asked from afar, it pulls on arrival, as long as the field still has focus)
    if (tugAsked && (performance.now() - tugAsked > 6000 || !formFocused())) tugAsked = 0;
    grip.w += ((on ? 1 : 0) - grip.w) * (reduced ? 1 : damp(flying ? 15 : tugAsked && on ? 9 : 3.5, dt)); // (taking off, it lets go at once)
    if (tugAsked && on && grip.w > 0.3) { tug.v += 4.6; tugAsked = 0; sfx('card-tug'); }
    // The left arm is behind the card whenever the guide stands at it (holding it,
    // waving, dancing, or dissolving on the way out), never flipping sides mid-view:
    // whatever of that arm overlaps the card is hidden.
    // (not while it flies in or away: then the whole arm stays in view)
    const hopFlying = trans && trans.kind === 'hop' && trans.phase === 'travel';
    // (pushing the card in, both hands stay in view on its edge; the far one goes round
    // behind it as it turns into the hold)
    const pushing = here && (deliv.st === 'push' || deliv.st === 'tuck');
    const tk = deliv.st === 'tuck' ? smooth(clamp01(deliv.t / DELIV.tuck)) : 0;
    const atCard = card && !view.dock && !flying && (here
      ? (deliv.st === 'tuck' && tk > 0.15) || (goal && goal.grip && !hopFlying && (!jr.on || jr.air < 0.3))
      : trans && trans.from === 'contato' && (trans.phase === 'out' || (hopFlying && jr.air < 0.3)));
    shared.uCardOn.value = atCard ? 1 : 0;
    if (!card || view.dock || (!atCard && !pushing && grip.w < 0.01)) return;
    // (parked as the hands let go, scrolling away, or off to fetch it: they let go of
    // where it was, not reach after it off the left edge)
    // (and taking off, of where it had it: by its side, not wherever that card flies to)
    const G = grip.box;
    if (flying && !G.w) return;
    const r = flying ? { left: G.x + at.x, top: G.y + at.y, width: G.w, height: G.h }
      : deliv.st === 'parked' || deliv.st === 'fetch' ? homeRect() : card.getBoundingClientRect();
    if (!flying) { G.x = r.left - at.x; G.y = r.top - at.y; G.w = r.width; G.h = r.height; }
    const [ox, oy] = clientToCanvas(r.left, r.top);
    const pr = renderer.getPixelRatio();
    shared.uCardRect.value.set(ox * pr, (view.h - oy - r.height) * pr, (ox + r.width) * pr, (view.h - oy) * pr);
    if (pushing && arms.length) {
      // both hands flat on the card's left edge at shoulder height (the far one just
      // short of it, so none of it is cut off yet), then (tuck) on to where they hold
      // it: the far one round behind the edge, slipping out of sight as it goes (the
      // clip comes on just as it reaches the edge, see atCard), the near one lower, in front
      const k = tk;
      arms.forEach((arm, i) => {
        arm[0].getWorldPosition(kS);
        const [, sy] = toCanvas(kS);
        const yP = sy + at.h * (i === 0 ? -0.01 : 0.05), yH = sy + at.h * (i === 0 ? 0.02 : 0.12);
        const xP = ox + (i === 0 ? -at.h * 0.03 : 3), xH = i === 0 ? ox + at.h * 0.1 : ox + 7;
        toWorld(xP + (xH - xP) * k, clamp(yP + (yH - yP) * k, oy + 18, oy + r.height - 18), kS.z, gripTo);
        reach(arm, gripTo, 1);
        // (and from there into the very grip it keeps, weighing in as it turns, so the
        // hold takes over where the tuck leaves off, with nothing left to jump)
        if (k > 0) holdArm(arm, i, k, ox, oy, r);
      });
      shared.uCardHook.value = atCard && k > 0.5 ? 1 : 0;
      return;
    }
    // keep reaching while the weight fades (leaving the section), so the arms ease off
    if (grip.w < 0.01 || !arms.length) return;
    const w = grip.w * grip.w * (3 - 2 * grip.w);
    shared.uCardHook.value = w > 0.5 ? 1 : 0;
    arms.forEach((arm, i) => holdArm(arm, i, w, ox, oy, r));
  }
  // (one arm in the hold, at weight w: r, the card's rect; ox, oy, its corner on the canvas)
  function holdArm(arm, i, w, ox, oy, r) {
    arm[0].getWorldPosition(kS);
    const [, sy] = toCanvas(kS);
    const z0 = kS.z, Hd = hands[i], wpp = (view.wpp * (CAM_Z - z0)) / CAM_Z;
    const palm = Hd ? Hd.fingers[1][0].getWorldPosition(hA).distanceTo(Hd.fingers[1][1].getWorldPosition(hB)) / wpp : at.h * 0.05;
    // the far hand (left) high, behind the edge; the near one (right) lower, in front of it
    const back = armSide[i] > 0;
    const y = clamp(sy + at.h * (back ? 0.02 : 0.12) + tug.x * at.h * 0.03, oy + 18, oy + r.height - 18);
    if (!back || !Hd) {
      // in front: the wrist just off the edge, so the palm straddles it and the
      // fingers lie over the card's face, curled in against it; the thumb up the edge
      // (it reaches across the body: the hand comes forward, where the screen still
      // has it on the edge, and the elbow out in front, so the arm passes before the chest)
      toWorld(ox - palm * 0.15, y, z0 + at.h * wpp * GRIP_FWD, gripTo);
      reach(arm, gripTo, w, gripPole.set(0.15, -1, 0.9).normalize());
      if (!Hd) return;
      Hd.fingers.forEach(([, f1, f2, tip], j) => {
        const up = 0.2 - j * 0.12; // (fanned a little: the index highest)
        layTo(f1, f2, hIn.set(1, up, -0.05), w);
        layTo(f2, tip, hIn.set(0.8, up * 0.5, -0.55), w);
      });
      layTo(Hd.thumb[0], Hd.thumb[1], hIn.set(0.15, 1, 0.25), w);
      layTo(Hd.thumb[1], Hd.thumb[2], hIn.set(0.35, 1, 0), w);
      return;
    }
    // behind: the palm flat on the card's back, the fingers along it, out of sight;
    // the hand set so the root of its thumb is at the edge, and the thumb comes round
    // it toward us and lies back over the face: a pinch on the edge
    toWorld(ox + palm * 0.9, y, z0, gripTo);
    reach(arm, gripTo, w);
    const [tx, ty] = toCanvas(Hd.thumb[0].getWorldPosition(hA));
    toWorld(ox + palm * 0.9 + (ox - 1 - tx) * w, y, z0, gripTo);
    reach(arm, gripTo, w);
    Hd.fingers.forEach(([, f1, f2, tip]) => {
      layTo(f1, f2, hIn.set(1, 0, -0.2), w);
      layTo(f2, tip, hIn.set(1, -0.1, -0.35), w);
    });
    // (round the edge toward us, then back over the face)
    layTo(Hd.thumb[0], Hd.thumb[1], hIn.set(0.7, 0.12, 0.7), w);
    layTo(Hd.thumb[1], Hd.thumb[2], hIn.set(1, 0.08, 0.15), w);
  }
  // (a bone laid along a direction in the world, toward its child: weighted)
  const layA = new THREE.Vector3(), layB = new THREE.Vector3();
  function layTo(bone, next, dir, w) {
    if (!bone || !next) return;
    const l = bone.getWorldPosition(layA).distanceTo(next.getWorldPosition(layB));
    swing(bone, next, layB.copy(layA).addScaledVector(dir.normalize(), l), w);
  }

  // ---------------------------------------------------------------------------
  // The flight over the projects (flight.js)
  // ---------------------------------------------------------------------------
  // There it is wherever its pilot has it: flight.js says where on the screen its middle is
  // and how big, which way it faces, leans and banks, how hard the jets push. Stopped at a
  // world it is let go of, to hover there on its own physics like anywhere else out here.
  // Docked, it leaves its corner to fly (the stage takes the whole screen for it), and
  // goes back there when the flight is over.
  const pilot = { on: false, dk: 0, dx: 0, dy: 0, dh: 0, k: 0, lit: 0, busy: false, left: false, look: 0, key: new THREE.Vector3(), rim: new THREE.Vector3(), l: new THREE.Vector3() };
  const braced = newPose();
  function setFull(on) {
    if (view.full === on) return;
    view.full = on;
    resize();
  }
  function stepPilot(dt) {
    const F = gameOn() ? window.abissalFlight : null;
    // (docked, it is off home as soon as the page jumps on to the next area)
    // (and on a phone with the page's cards out in the space, from its first year to its last beat)
    const held = view.dock && F && F.tall;
    const free = roaming(), flown = section === 'projetos' || (section === 'historia' && roadMode()) || held || free;
    const G = F && F.guide.on && flown && !trans && !scrub.mid && !(view.dock && F.leaving && !held && !free) ? F.guide : null;
    // the sun of that sky on it: its key light from that side, but never from behind it (it
    // has a face to be seen by); the light on its edges is from the sun itself
    const lit = F && F.guide.on && flown ? 1 : 0;
    pilot.lit += (lit - pilot.lit) * damp(2.4, dt);
    if (pilot.lit > 0.001 && F) {
      const L = F.guide.light;
      pilot.l.set(L.x * 1.1, L.y + 0.35, Math.max(L.z, 0.2) + 0.35).normalize();
      pilot.key.copy(KEY).lerp(pilot.l, 0.7 * pilot.lit).normalize();
      pilot.rim.set(L.x * 7, L.y * 5 + 1.5, -5);
    }
    pilot.busy = !!G && (free || G.rest < 0.9);
    const was = pilot.on, first = !!(F && F.arriving);
    // (come in out of the deep, and there: it says hello)
    // (and where the card is to be brought in, it is there already)
    if (first) { pilot.first = true; if (section === 'contato') { deliv.st = 'home'; deliv.x = 0; } }
    else if (pilot.first && (!was || (G && G.rest > 0.9))) { pilot.first = false; if (!was) greet(section, (SECTIONS[section] || SECTIONS.inicio).greet); }
    if (view.dock) {
      if (cine.want || cine.k > 0) { setFull(true); pilot.on = false; pilot.k = 0; return; } // (its light goes all over the screen)
      const want = G ? 1 : 0;
      if (want && !view.full) setFull(true);
      if (!view.full) { pilot.on = false; pilot.k = 0; return; }
      pilot.k = want && first ? 1 : clamp01(pilot.k + (want ? dt / 1.1 : -dt / 0.95));
      if (pilot.k <= 0) { pilot.on = false; setFull(false); pilot.left = true; return; } // (its canvas is the corner's again, and it stands in that)
      pilot.on = true;
    } else {
      pilot.k = 0;
      pilot.on = !!G && (free || G.rest < (pilot.on ? 0.97 : 0.92));
    }
    if (G && G.rest > 0.5 && G.look) {
      // (there: a good look at the world, then it is the visitor's again)
      pilot.look += dt;
      if (pilot.look < 2.6) {
        [glance.x, glance.y] = [G.look.x, G.look.y];
        glance.until = performance.now() + 150;
      }
    } else pilot.look = 0;
    if (!pilot.on) return;
    if (!was) { snapRig(); pilot.dk = first ? 0 : 1; }
    const S = G || pilot.last || F.guide;
    if (G) pilot.last = Object.assign(pilot.last || {}, { x: G.x, y: G.y, h: G.h, yaw: G.yaw, tilt: G.tilt, roll: G.roll, fly: G.fly, thrust: G.thrust, rest: G.rest });
    const P = jr.pose || (jr.pose = newPose());
    let x = S.x, y = S.y + S.h * BODY_C, h = S.h, yaw = S.yaw, tiltA = S.tilt, roll = S.roll, fly = S.fly, thrust = S.thrust, rest = S.rest;
    if (view.dock && pilot.k < 1) {
      // out of its corner and up to where it flies, or back down there
      const D = anchorFor(section === 'projetos' || held ? 'inicio' : section), k = smooth(pilot.k), go = Math.sin(Math.PI * k) * clamp01(Math.hypot(x - D.x, y - D.y) / (view.w * 0.3)); // (set down there already, there is no way to go)
      x = D.x + (x - D.x) * k - view.w * 0.1 * go;
      y = D.y + (y - D.y) * k;
      h = D.h + (h - D.h) * k;
      yaw = D.yaw + wrapPi(yaw - D.yaw) * k;
      tiltA = tiltA * k + 0.35 * go;
      roll = roll * k + 0.3 * go;
      fly = fly * k + 0.4 * go;
      thrust = Math.max(thrust * k, 0.5 + 0.6 * go);
      rest *= k;
    }
    // (taken over in the middle of something: off with the flight at once, and what there is
    // between the two dies away on the way)
    if (!was) { pilot.dx = at.x - x; pilot.dy = at.y - y; pilot.dh = at.h - h; }
    at.x = x + pilot.dx * pilot.dk;
    at.y = y + pilot.dy * pilot.dk;
    at.h = h + pilot.dh * pilot.dk;
    at.yaw = snap.k < 1 ? snap.at.yaw + wrapPi(yaw - snap.at.yaw) * snap.k : yaw;
    pilot.dk = pilot.dk > 1e-3 ? pilot.dk * (1 - damp(7, dt)) : 0;
    vel.x = vel.y = 0;
    mixPose(P, POSE.hover, POSE.fly, fly);
    if (rest > 0) mixPose(P, P, POSE.drift, rest);
    // (a knock, or about to spring off: its knees give; and out straight as the jets push)
    if (S.give) mixPose(P, P, POSE.tuck, clamp(S.give * 3.4, -0.16, 0.62));
    const stop = G && G.brake.k > 1e-3 ? G.brake : null;
    if (G && G.evo && G.evo.k > 1e-3) mixPose(P, P, POSE.awe, clamp01(G.evo.k));
    if (G && G.gain && G.gain.k > 1e-3) {
      const E1 = G.gain, legs1 = E1.key === 'thrust' ? smooth(clamp01((E1.t - 0.7) / 0.6)) * (1 - smooth(clamp01((E1.t - E1.HIT - 0.12) / 0.35))) : 0;
      mixPose(P, P, legs1 > 1e-3 ? mixPose(braced, POSE.awe, POSE.fetch, legs1) : POSE.awe, clamp01(E1.k));
    }
    if (stop) mixPose(P, P, mixPose(braced, POSE.aloft, POSE.brace, stop.load), Math.min(1, stop.k));
    if (G && G.core && G.core.face > 1e-3) { mixPose(braced, POSE.load, POSE.burst, clamp01(G.core.wide)); mixPose(braced, braced, POSE.thrown, clamp01(G.core.back)); mixPose(P, P, mixPose(braced, braced, POSE.caught, clamp01(G.core.hold)), clamp01(G.core.face)); }
    jr.on = true;
    jr.w = view.dock ? smooth(clamp01(pilot.k * 4)) : 1;
    jr.pin = jr.hop = jr.pitch = 0;
    jr.fly = fly;
    jr.air = 0.22 + 0.2 * fly;
    // (rolled about the way it flies: a roll about its length lying flat, a lean upright)
    jr.tilt = tiltA + (view.dock ? 0.03 * Math.sin(time * 0.9) * rest : 0);
    jr.spin = roll * Math.sin(tiltA) + (G ? G.spin : 0);
    jr.bank = roll * Math.cos(tiltA) + (view.dock ? 0.05 * Math.sin(time * 0.7) * rest : 0);
    // (aboard the ship: on its feet, as it is anywhere there is a floor; its boots shut)
    const stand = G ? smooth(clamp01(G.stand || 0)) : 0, up1 = 1 - stand;
    pilot.stand = stand;
    jr.w *= up1;
    jr.air *= up1;
    jr.tilt *= up1;
    jr.bank *= up1;
    at.y += 0.022 * h * stand; // (looked down on a little: its soles, not its ankles, on the floor)
    jr.squash = 0;
    // (standing still out there it rocks a little, and its legs after it: see rock)
    const still = G ? (1 - fly) * (1 - fly) * (1 - rest) * up1 * (1 - clamp01(G.brake.k)) * (1 - clamp01(G.core ? G.core.face : 0)) : 0;
    jr.tilt += 0.024 * rock(time) * still;
    jr.bank += 0.026 * roll1(time) * still;
    at.y += 0.011 * h * Math.sin(time * 1.4 + 0.6) * still;
    if (G && G.sway) {
      const W = G.sway;
      drag.k = jr.w * (1 - rest);
      drag.leg = W.leg;
      drag.legZ = W.legZ;
      drag.shin = W.shin;
      drag.shinZ = W.shinZ;
      drag.turn += (G.turn - drag.turn) * damp(9, dt);
    }
    jr.jet = thrust * up1;
    head.face = 0; // (its facing is the pilot's)
    if (S.bump > 0.9) setFace('surprised', 1);
    pilot.gaze = G && G.gaze && G.gaze.k > 1e-3 ? G.gaze : null;
    // it looks where it goes: into the depth, and to the side it turns to
    if (rest < 0.5) {
      [glance.x, glance.y] = [at.x + roll * -view.w * 0.25, at.y - at.h * 1.1];
      glance.until = performance.now() + 150;
    }
    if (baseName !== 'idle') { baseName = 'idle'; if (!oneShot) fadeTo('idle', 0.2); }
  }

  // Heard (sound.js): where it is across the page (and whether behind a card), and the rush
  // of a fast level flight going by.
  const heard = { x: NaN, y: 0, v: 0, fast: false };
  function stepHeard(dt, left) {
    const snd = window.abissalAudio;
    const on = !!(snd && snd.on && snd.place);
    if (on) snd.place(((left + at.x) / Math.max(1, window.innerWidth)) * 2 - 1, tun.hidden || maskHides);
    // its pace across the screen, in body heights a second (a cut from one place to
    // another is no flight)
    const d = Number.isNaN(heard.x) ? 0 : Math.hypot(at.x - heard.x, at.y - heard.y) / Math.max(at.h, 1);
    heard.x = at.x;
    heard.y = at.y;
    const v = d / Math.max(dt, 1e-3);
    heard.v += ((v > 30 ? 0 : v) - heard.v) * damp(9, dt);
    const level = jr.on && jr.fly > 0.5 && shared.uDissolve.value < 0.5;
    if (!heard.fast && level && heard.v > 2.4) {
      heard.fast = true;
      sfx('fly-by');
    } else if (heard.fast && (!level || heard.v < 1.2)) heard.fast = false;
  }

  // ---------------------------------------------------------------------------
  // Opening a case: it has flown into the case's world (flight.js) and the scene opens in
  // that same beat (caseIn). From there on it stays with the case, in plain sight over the
  // open scene (see stageOver): it flies over to the case's card, takes the X off it in its
  // right hand and shoots straight up with it, on the jets and then on its own way: it
  // slows, lets the X go at the top (it drops onto the card's top edge and stands there)
  // and falls back down to sit on the edge beside it, at the corner where the X was, its
  // right arm down behind the X and only its fingers showing over the rim, its legs
  // swinging (stepPerch). The X is still the way to close the case. The case's video waits
  // for all of that: sat, the guide brings up its left hand, a ring of light opens in its
  // palm, and it fires three quick bolts out of it into the video's play button; the video
  // starts on the last hit (perchBlast).
  // ---------------------------------------------------------------------------
  // The card's give, on its own translate (it composes with the card's own transform): a
  // stiff, bouncy spring, dented by what lands on it.
  const sink = { card: null, px: 0, v: 0, target: 0 };
  function holdCard(card) {
    if (sink.card && sink.card !== card) sink.card.style.translate = '';
    if (sink.card !== card) { sink.card = card; sink.px = sink.v = 0; }
  }
  function stepSink(dt) {
    if (!sink.card) return;
    const h = Math.min(dt, 1 / 60);
    for (let n = dt; n > 1e-6; n -= h) {
      const st = Math.min(h, n);
      sink.v += ((sink.target - sink.px) * 900 - sink.v * 21) * st;
      sink.px += sink.v * st;
    }
    const rest = sink.target === 0 && Math.abs(sink.px) < 0.1 && Math.abs(sink.v) < 2;
    sink.card.style.translate = rest ? '' : `0 ${sink.px.toFixed(2)}px`;
    if (rest) { sink.card = null; sink.px = sink.v = 0; }
  }
  // The show is over: the case closed, or it gives way to a journey or to the dock.
  function endCase() {
    if (!trans || trans.kind !== 'case') return;
    at.yaw = -0.12 + wrapPi(at.yaw + 0.12); // (it flies off facing ±π: unwound, or the springs after it settle a whole turn off)
    snapRig(); // (cut short in mid-air, it is not left to jump from there)
    trans = null;
    perchEnd();
    sink.target = 0;
  }
  // (a case is open until its scene is gone, not only closing)
  function sceneOpen() {
    return doc.classList.contains('is-detail') || !!document.querySelector('dialog.scene[open]');
  }
  // It has flown into a world (flight.js) and the case is opening on the way in: from there
  // on it is with the case, over the open scene. False where the stage could not stay up
  // over it: the case opens without it.
  function caseIn(node) {
    if (reduced || view.dock || !rigOK || !canPerch || trans || scrub.mid || section !== 'projetos') return false;
    if (oneShot) { oneShot = false; fadeTo(baseName, 0.2); }
    snapRig();
    trans = { kind: 'case', t: 0, node };
    stageOver(true);
    beginPerch(trans);
    markInput();
    return true;
  }

  // ---------------------------------------------------------------------------
  // On the open case: sat on its card, holding the X
  // ---------------------------------------------------------------------------
  // The stage over an open case. A scene is a modal dialog, in the top layer, over
  // everything else on the page: for the show the stage stays up (is-over: its own layer
  // in the scene's View Transition too) and goes into the top layer itself, as a popover
  // shown after the dialog, so it is drawn over it. It takes no clicks there either.
  const canPerch = typeof canvas.showPopover === 'function';
  const stage = { over: false, top: false };
  function stageLift(on) {
    if (stage.top === on) return;
    stage.top = on;
    try {
      if (on) {
        canvas.setAttribute('popover', 'manual');
        canvas.showPopover();
      } else canvas.removeAttribute('popover'); // (which takes it out of the top layer)
    } catch (e) {
      canvas.removeAttribute('popover');
      stage.top = false;
    }
  }
  function stageOver(on) {
    stage.over = on;
    canvas.classList.toggle('is-over', on);
    if (!on) stageLift(false);
  }
  //   h      its size sat there (px): as big as the room over the card lets it be
  //   top    sat, how far its crown stands above the edge (body heights)
  //   pad    from its hip joints down to what it sits on (body heights)
  //   off    it sits this far to the right of where the X was (body heights; no further
  //          than the card goes)
  //   yaw    sat, turned this far out over the corner: its right arm is the near one, its
  //          legs hang past the card's end and their swing shows from the side
  //   arm    how far out from its shoulder it carries the X, by its rim (body heights)
  //   side   the X stands this far from its middle, against its side (body heights)
  //   lean   how far the X leans toward it, stood on the edge (rad)
  //   rest   where the shins hang at rest, forward of straight down (rad)
  //   recoil thrown back off the poster this long before it sets off (s)
  //   fly    the flight over to the X (s: the least and the most, by how far it is)
  //   grav   what pulls it back down, once it has the X and has shot up with it (px/s²)
  //   drop   how far up that climb it lets the X go (of the time to its top)
  //   wait   how long it waits for the case to open before it goes back down (s)
  //   heft   the X's weight stops it as it takes it: this long, its arm drawn out to it (s)
  //   burn   the burn that gets it going with the X, from a standstill (s)
  //   sag    how far below level its arm is dragged, the X in tow, on the burn (rad);
  //          loft: and how far above level it has swung it by the top
  //   droop  the X hangs this much lower than the arm's own line on the burn; flick: and
  //          floats this much above it at the top (rad)
  //   sway   the X on its rim in that hand: how hard the wrist brings it round, and what
  //          slows it (1/s², 1/s)
  //   list   it tips this far toward the load, taking it up (rad)
  //   give   the body gives as the weight comes on, and stretches off the burn (kicks to
  //          the bump's spring)
  //   letgo  its arm eases out of the carry this long after it lets go (s)
  const PERCH = { h: [84, 124], top: 0.73, pad: 0.045, off: 0.3, yaw: 0.42, arm: 0.3, side: 0.19, lean: 0.12, rest: 0.14, recoil: 0.16, fly: [0.8, 1.2], grav: 950, drop: 0.92, wait: 0.8, heft: 0.1, burn: 0.18, sag: 0.8, loft: -0.4, droop: 0.45, flick: 0.25, sway: [170, 14], list: 0.16, give: [1.5, 2.2], letgo: 0.45 };
  // (seat: how much of its weight is on the edge; legs: each shin's swing, angle and
  // rate; clock: the swing's own time)
  const perch = { seat: 0, legs: [{ a: 0, v: 0 }, { a: 0, v: 0 }], clock: 0 };
  const sceneEl = document.getElementById('project-dialog');
  const infoEl = sceneEl ? sceneEl.querySelector('.detail-info') : null;
  const closeEl = infoEl ? infoEl.querySelector('.close-btn') : null;
  const playEl = sceneEl ? sceneEl.querySelector('.scene-play') : null;
  // Where the X belongs on the case's card (its middle, wherever the guide has it now),
  // the card's top edge and its right end, on the canvas. Null until the scene is laid out.
  function perchSpot() {
    if (!closeEl || !sceneEl.open) return null;
    const r = infoEl.getBoundingClientRect();
    if (r.width < 1) return null;
    const half = closeEl.offsetWidth / 2;
    const [x, y] = clientToCanvas(r.left + infoEl.clientLeft + closeEl.offsetLeft + half, r.top + infoEl.clientTop + closeEl.offsetTop + closeEl.offsetHeight / 2);
    const [right, top] = clientToCanvas(r.right, r.top);
    return { x, y, top, right, half };
  }
  // Room for it over the card: its size there, by how far the card's top is from the
  // screen's. Where even the smallest would not fit (a short window), the scene makes
  // room: its top padding grows until the card is far enough down (the scene scrolls,
  // should that be more than the window has).
  function perchRoom(G) {
    const need = PERCH.top * PERCH.h[0] + 14;
    let top = G.top;
    if (top < need - 0.5) {
      // (centred, the card comes down by half of what is added; once the scene overflows,
      // by all of it: a few goes get it there without ever overshooting)
      let pad = parseFloat(getComputedStyle(sceneEl).paddingTop) || 0;
      for (let n = 0; n < 6 && top < need - 0.5; n++) {
        pad += need - top;
        sceneEl.style.paddingTop = `${pad.toFixed(1)}px`;
        const g = perchSpot();
        if (!g) break;
        top = g.top;
      }
    }
    return clamp((top - 14) / PERCH.top, PERCH.h[0], PERCH.h[1]);
  }
  function beginPerch(S) {
    // (X: the case's X once it has it: where it is, how fast it goes, how far it leans
    // and turns; s, sv: carried, how far round below level it hangs from the hand, and
    // how fast it swings; free: let go of; down: it has hit the edge)
    // (vin: the pace it takes the X at; ta: how long the X's weight holds it; lit: the
    // burn has gone off; aim: where its arm carries the X, below level; hang: where the X
    // would hang; let: how long since it let go; bk, bkv: its tip toward the load)
    S.perch = { st: 'wait', t: 0, u: 0, A: null, hp: at.h, dur: 1, v0: 0, up: 1, bx: 0, rk: null, fired: false, vx: 0, vy: 0, px: at.x, pv: 0, ax: 0, reach: 0, got: false, take: 0, set: 0, sq: 0, sqv: 0, sat: 0, vin: 0, ta: PERCH.heft, lit: false, aim: PERCH.sag, hang: 0, let: 0, bk: 0, bkv: 0, X: { x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, s: 0, sv: 0, free: false, down: false } };
    for (const L of perch.legs) L.a = L.v = 0;
  }
  // (the scene as it was: the X back where it belongs, no room made over the card)
  function perchEnd() {
    perch.seat = 0;
    shared.uDisc.value.z = 0;
    blastOff();
    // (off before it fired, the case still open: the video starts all the same)
    playRelease();
    if (closeEl) closeEl.style.translate = closeEl.style.rotate = '';
    if (sceneEl) sceneEl.style.paddingTop = '';
  }
  // The case shut again (or it never opened): back down onto the deck, on the jets, a
  // journey like any other.
  function leavePerch() {
    const back = section === 'projetos' && !view.dock && !reduced;
    endCase();
    if (back) hopTo('projetos', 'projetos', 'hover');
  }
  // A click on it, sat on the case (the stage takes none: the page asks, so that one on
  // the guide is not one beside the case, which would close it): it starts, and its legs
  // with it. True if the click was on it.
  function perchPoke(x, y) {
    const Q = trans && trans.kind === 'case' ? trans.perch : null;
    if (!Q || Q.st === 'wait') return false;
    const [cx, cy] = clientToCanvas(x, y);
    if (Math.abs(cx - at.x) > at.h * 0.36 || cy < at.y - at.h * 0.82 || cy > at.y + at.h * 0.32) return false;
    if (Q.st === 'sit') {
      Q.sqv += 1.3;
      perch.legs.forEach((L, i) => { L.v += i ? -2 : 2.4; });
      setFace('surprised', 0.8);
    }
    return true;
  }
  // The legs, sat on the edge: each shin is a pendulum hung from its knee. Gravity brings
  // it back down, the joint slows it, the seat's own motion throws it (acc: the seat's
  // pace changing, along the way the guide faces, over the shin's length), and the guide
  // kicks them idly (kick: how much it does), one a little after the other and never
  // quite in step, harder and softer by turns: pushed near the pace gravity gives them,
  // so they swing wide on little, and die down by themselves when it lets them be.
  // (g: gravity over the shin's length, 1/s²: a swing a second; drag: what slows it, 1/s;
  // push: its kick, rad/s²; stop: as far as the knee lets it go, rad, a soft stop there)
  const LEGS = { g: 38, drag: 1.5, push: 4.4, stop: 0.85 };
  function stepLegs(dt, acc, kick) {
    for (let n = dt; n > 1e-6; n -= 1 / 240) {
      const h = Math.min(n, 1 / 240);
      perch.clock += h;
      perch.legs.forEach((L, i) => {
        const push = kick * LEGS.push * (0.7 + 0.3 * Math.sin(perch.clock * 0.37 + i * 2.1)) * Math.sin(perch.clock * (5.85 + 0.25 * i) + i * Math.PI);
        const over = Math.max(0, Math.abs(L.a) - LEGS.stop) * Math.sign(L.a);
        L.v += (-LEGS.g * Math.sin(L.a) - LEGS.drag * L.v - acc * Math.cos(L.a) + push - over * 400 - (over ? L.v * 12 : 0)) * h;
        L.a += L.v * h;
      });
    }
  }
  function stepPerch(S, dt, open) {
    const Q = S.perch;
    Q.t += dt;
    if (open) S.seen = true;
    if (S.seen ? !open : Q.t > PERCH.wait) { leavePerch(); return; }
    let G = perchSpot();
    const P = jr.pose || (jr.pose = newPose());
    let thrust = 0.8, lean = 0, air = 0.5, seat = 0, bank = 0;
    if (Q.st === 'wait') {
      // the scene not laid out yet: it hangs on its jets where the poster threw it,
      // drifting to a stop
      const k = Math.exp(-4 * dt);
      at.x += Q.vx * dt;
      at.y += Q.vy * dt;
      Q.vx *= k;
      Q.vy *= k;
      mixPose(P, POSE.hover, POSE.hover, 0);
      if (G) {
        stageLift(false); // (over the scene, which has only just gone up itself)
        stageLift(true);
        Q.hp = perchRoom(G);
        G = perchSpot();
        if (G) {
          Q.A = { x: at.x, y: at.y, h: at.h, yaw: at.yaw, vx: Q.vx, vy: Q.vy };
          Q.dur = clamp(PERCH.fly[0] + Math.hypot(G.x - at.x, G.y - at.y) / 1500, PERCH.fly[0], PERCH.fly[1]);
          Q.st = 'fly';
        }
      }
    }
    if (Q.st !== 'wait' && !G) { leavePerch(); return; } // (the scene gone from under it)
    if (Q.st !== 'wait') {
      const hp = Q.hp;
      // Beside the X and a little under it, on its right, where its right hand comes to
      // its rim, rising past it. Then the X's weight stops it, its hand on the rim and
      // its arm drawn out to it; a burn from that standstill rips the X off its place and
      // throws them both up on that line, the X hung from that hand; thrown, it slows as
      // it climbs, swings the X up beside its head and lets it go, all but at the top (as
      // high as there is room for over the card); and falls back, onto the card's top
      // edge at the corner: to the right of where the X was (it eases over to that on
      // the way down).
      const gx = Math.min(G.x + hp * 0.38, view.w - hp * 0.35), gy = G.y + hp * 0.5; // (all but over where it will sit)
      const bx = Q.bx = Math.min(G.x + Math.max(G.half + 12, hp * PERCH.off), G.right - hp * 0.1), by = G.top;
      const rise = clamp(by - hp - 8, hp * 0.3, hp * 0.8); // (its head stays on the screen, where it can)
      const v0 = Math.sqrt(2 * PERCH.grav * (gy - by + rise)); // (thrown up at this, it tops out that far over the edge)
      const yawG = 0.15;
      const vin = 0.6 * v0; // (the pace it comes up past the X at; and that the X's weight stops)
      if (Q.st === 'fly') {
        Q.u = Math.min(1, Q.u + dt / Q.dur);
        const u = Q.u, D = Q.dur, A = Q.A;
        at.x = hermite(A.x, A.vx * D, gx, 0, u);
        at.y = hermite(A.y, A.vy * D, gy, -vin * D, u); // (already on its way up as it takes it)
        at.h = A.h + (hp - A.h) * smooth(u);
        at.yaw = A.yaw + wrapPi(yawG - A.yaw) * smooth(clamp01(u / 0.8));
        Q.reach = smooth(clamp01((u - 0.5) / 0.45)); // (its right hand out to it as it comes up)
        mixPose(P, POSE.hover, POSE.wind, 0.3 * Q.reach); // (gathering itself as its hand goes out)
        lean = 0.3 * Math.sin(Math.PI * u);
        if (u >= 1) { // (it has it)
          const g = PERCH.grav, tb = PERCH.burn;
          Q.st = 'lift';
          Q.u = 0;
          Q.got = true;
          Q.vin = vin;
          Q.ta = Math.min(PERCH.heft, (0.4 * hp) / vin); // (stopped within its arm's reach of the rim)
          // (what the burn must leave it with, to top out where it did)
          const left = Math.max(hp * 0.2, gy - by + rise - 0.5 * vin * Q.ta);
          Q.v0 = g * (Math.sqrt((tb * tb) / 4 + (2 * left) / g) - tb / 2);
          Q.up = Q.ta + tb + Q.v0 / g; // (the time to the top; and on down to the edge)
          Q.dur = Q.up + Math.sqrt((2 * rise) / g);
          Q.sqv += PERCH.give[0]; // (the weight of it)
          sfx('card-tug');
        }
      } else if (Q.st === 'lift') {
        Q.u = Math.min(1, Q.u + dt / Q.dur);
        const g = PERCH.grav, tb = PERCH.burn, ta = Q.ta, tB = ta + tb;
        const u = Q.u, t = u * Q.dur, top = clamp01(t / Q.up);
        const fall = clamp01((t - Q.up) / Math.max(1e-3, Q.dur - Q.up));
        const c = clamp01((t - tB) / Math.max(1e-3, Q.up - tB)); // (how far through the coast to the top)
        // (how far up from where it took it, as it was set off: checked by the X, off on
        // the burn, thrown; the card under it may have moved a little since)
        const s = clamp(t - ta, 0, tb), k = Math.max(0, t - tB);
        const up = t < ta ? Q.vin * t * (1 - t / (2 * ta)) : 0.5 * Q.vin * ta + (0.5 * Q.v0 * s * s) / tb + Q.v0 * k - 0.5 * g * k * k;
        at.x = gx + (bx - gx) * smooth(fall);
        at.y = u < 1 ? Math.min(gy - up, gy) : by;
        at.h = hp;
        at.yaw = yawG + (PERCH.yaw - yawG) * smooth(clamp01((u - 0.3) / 0.6));
        seat = smooth(clamp01(fall / 0.9));
        // its limbs: gathered over the X, out straight on the burn, the knees up as it
        // runs out of climb
        const kA = smooth(clamp01(t / ta)), kB = smooth(clamp01((t - ta) / 0.1)), kC = smooth(clamp01((c - 0.1) / 0.6));
        const hv = smooth(clamp01((c - 0.1) / 0.5)); // (the heave: the X swung up from its side, and still there well before it lets go)
        mixPose(P, POSE.hover, POSE.wind, 0.3 + 0.45 * kA);
        mixPose(P, P, POSE.haul, kB);
        mixPose(P, P, POSE.hoist, 0.85 * kC);
        mixPose(P, P, POSE.perch, seat);
        if (!Q.lit && t >= ta) { // (off it comes: stretched by the burn, its head left behind)
          Q.lit = true;
          Q.sqv -= PERCH.give[1];
          nod.v += 3;
          sfx('jet-burst', { gain: 0.6 });
        }
        Q.take = smooth(clamp01((t - ta) / 0.16)); // (the X off its place, into the hand: once the burn has it)
        Q.aim = PERCH.sag + (PERCH.loft - PERCH.sag) * hv; // (the arm: dragged low, then swung up beside its head)
        Q.hang = t < ta ? 0 : Q.aim + PERCH.droop * (1 - hv) - PERCH.flick * hv; // (the X: under the arm's line, then over it)
        bank = PERCH.list * (t < ta ? 0.6 * kA : 1 - smooth(clamp01(c / 0.3))); // (the loaded shoulder pulled down)
        if (top >= PERCH.drop && !Q.X.free) { // (let go of, all but at the top: it drops onto the edge)
          Q.X.free = true;
          // (not tossed so high that it is still coming down when the guide sits: it is
          // on the edge a moment before; and never off the top of the screen)
          const T = Math.max(0.05, Q.dur - t - 0.1);
          Q.X.vy = Math.max(Q.X.vy, Math.min(0, (G.top - G.half + 1 - Q.X.y - 0.5 * XFALL.g * T * T) / T));
          Q.X.vy = Math.max(Q.X.vy, -Math.sqrt(2 * XFALL.g * Math.max(0, Q.X.y - G.half - 4)));
        }
        Q.set = smooth(fall); // (and the hand comes down behind it, onto its rim)
        // (the jets: opened up against the X, flat out on the burn, cut before it ends:
        // the flame trails its throttle, see stepJet; nothing but its weight after)
        thrust = t < ta ? 0.8 + 0.7 * kA : t < ta + 0.6 * tb ? 1.5 : 0;
        air = 0.5 * (1 - seat) * (1 - 0.7 * kB * (1 - kC)); // (rigid on the burn, loose again at the top)
        if (u >= 1) {
          // down on the edge: the body gives, the card under it too, and its legs are
          // carried on forward
          Q.st = 'sit';
          sfx('land');
          setFace('surprised', 0.5);
          Q.sqv = 2.4;
          holdCard(infoEl);
          sink.target = 0;
          sink.v += 230;
          perch.legs.forEach((L, i) => { L.v += 2 - 1.3 * i; }); // (one more than the other: out of step from the start)
        }
      } else {
        Q.sat += dt;
        at.x = bx;
        at.y = by;
        at.h = hp;
        at.yaw = PERCH.yaw;
        seat = 1;
        mixPose(P, POSE.perch, POSE.perch, 0);
        Q.take = Q.set = 1;
        Q.X.free = true;
        thrust = 0;
        air = 0;
      }
    }
    // the bump of sitting down, a stiff spring (the X's weight and the burn kick it too);
    // and its tip toward the load, righting itself
    for (let n = dt; n > 1e-6; n -= 1 / 120) {
      const h = Math.min(n, 1 / 120);
      Q.sqv += (-Q.sq * 240 - Q.sqv * 15) * h;
      Q.sq += Q.sqv * h;
      Q.bkv += ((bank - Q.bk) * 200 - Q.bkv * 16) * h;
      Q.bk += Q.bkv * h;
    }
    // its legs: thrown by the seat's motion, kicked idly once it has settled; and the
    // body rocks back a little against them
    const pv = dt > 1e-4 ? (at.x - Q.px) / dt : Q.pv;
    Q.ax += ((dt > 1e-4 ? (pv - Q.pv) / dt : 0) - Q.ax) * damp(18, dt);
    Q.px = at.x;
    Q.pv = pv;
    // (in flight they are the pose's, not the swing's: only what is on the edge is thrown)
    stepLegs(dt, seat * clamp((Q.ax * Math.sin(at.yaw)) / (0.2 * Q.hp), -40, 40), smooth(clamp01((Q.sat - 0.5) / 1.6)));
    P.pitch -= 0.035 * seat * (perch.legs[0].a + perch.legs[1].a);
    perch.seat = seat;
    stepSink(dt);
    vel.x = vel.y = 0;
    jr.on = true;
    jr.w = 1;
    jr.pin = 0;
    jr.air = air;
    jr.tilt = lean;
    jr.spin = 0;
    jr.bank = Q.bk * (1 - seat); // (none of it left once sat)
    jr.fly = 0;
    jr.pitch = 0;
    jr.squash = Q.sq;
    jr.hop = 0;
    jr.jet = thrust;
    // it has eyes for the X until it is down on the edge; sat, for the visitor (or their pointer)
    if (G && (!Q.got || !Q.X.down)) {
      [glance.x, glance.y] = Q.got && Q.take > 0.05 ? [Q.X.x, Q.X.y] : [G.x, G.y];
      glance.until = performance.now() + 150;
    }
  }
  // What starts the case's video. Sat on the case, the guide brings its left hand up at
  // its side, clear of its head, and turns its palm out, between us and the video. In
  // the middle of the palm a port opens, set in the hand itself: a small iris, six
  // blades of the hand's own steel that turn as they draw back, a dark hole behind them
  // and a core in it that comes up white as it charges. Then three bolts out of it, one
  // after the other, straight off the palm and quick, each a streak with a trail of
  // motes, into the video's play button; the hand kicks with each. The last hit is a
  // click on that button: the page starts the video (app.js: holdVideo). Then the iris
  // shuts and the hand comes down: closed, nothing of it shows. Not fired at all if the
  // video is already running (the visitor started it); a click on the button meanwhile
  // is as good as the hit, and what is in the air fizzles out.
  //   wait   sat this long before the hand comes up (s);  open: the iris opening (s)
  //   charge the core coming up, before the first bolt (s);  gap: between bolts (s)
  //   pace   px a second;  len: a bolt's length; r: the port's radius (body heights: a
  //          hole in the palm, a good deal smaller than the hand);  at: where it is in
  //          the palm, from the wrist to the middle knuckle
  //   arc    how far each bolt goes over the straight line (a share of the distance)
  const BLAST = { wait: 0.5, open: 0.5, charge: 0.2, gap: 0.12, pace: 2300, len: 0.22, r: 0.036, at: 0.3, arc: [0.07, -0.03, 0.12], shut: 0.3 };
  const blast = (() => {
    const lit = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
    // (drawn over the hand it is set in, back to front in this order)
    const over = (m) => Object.assign(m, { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    const WHITE = 0xeafffb;
    // The port, one unit across its rim, facing +z: a hatch in the middle of the palm,
    // in the hand's own plating, and behind it an energy core, the way a repulsor is.
    // From the back: the bottom of a shallow round well sunk into the hand; the core in
    // it (a wide soft glow, a bright ring, a white-hot middle); the well's wall (seen
    // from inside, so the far side shows as the hand turns); the iris that covers it
    // (six blades of the same shell as the hand, a hair's gap between them, redrawn as
    // they draw back); a raised round rim of the joints' steel; and the light the core
    // throws out past it. The shell and steel are the body's own looks (same light, same
    // glow on the edges, same dissolve). One in each palm, set there at the bones' own
    // measure and handed to the wrist bone, so it is part of the hand in every pose
    // (they share their looks: only one is ever open).
    const plate = (name, side) => Object.assign(abyssalize(new THREE.MeshStandardMaterial({ name }), shared), { transparent: true, depthTest: false, depthWrite: false, side });
    const holeM = over(new THREE.MeshBasicMaterial({ color: 0x02040a }));
    const glowM = lit(TEAL, 0), ringM = lit(0xa6f5ea, 0), coreM = lit(WHITE, 0), haloM = lit(TEAL, 0);
    const wallM = plate('Grey', THREE.BackSide), irisM = plate('Main', THREE.DoubleSide), rimM = plate('Grey', THREE.DoubleSide);
    rimM.emissive.copy(TEAL);
    rimM.emissiveIntensity = 0;
    const irisGeo = new THREE.BufferGeometry();
    irisGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(54), 3));
    irisGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(54).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    const DEEP = 0.5; // (how deep the well is, in its own radius)
    const parts = [
      [new THREE.CircleGeometry(0.82, 28).translate(0, 0, -DEEP), holeM],
      [new THREE.CircleGeometry(0.8, 28).translate(0, 0, -DEEP * 0.96), glowM],
      [new THREE.RingGeometry(0.44, 0.6, 36).translate(0, 0, -DEEP * 0.92), ringM],
      [new THREE.CircleGeometry(0.33, 24).translate(0, 0, -DEEP * 0.88), coreM],
      [new THREE.CylinderGeometry(0.88, 0.82, DEEP, 28, 1, true).rotateX(Math.PI / 2).translate(0, 0, -DEEP / 2), wallM],
      [irisGeo, irisM],
      [new THREE.TorusGeometry(0.94, 0.09, 8, 36), rimM],
      [new THREE.CircleGeometry(1.45, 28).translate(0, 0, 0.02), haloM],
    ];
    model.updateMatrixWorld(true);
    // (for each arm: the port in its palm, or none where the hand's bones are not found)
    const ports = arms.map((arm) => {
      const chain = (MODEL.palms.find((c) => bonesByName[bare(c[0])] === arm[2]) || []).map((n) => bonesByName[bare(n)]);
      if (chain.length < 3 || !chain.every(Boolean)) return null;
      const [wrist, k1, k2] = chain;
      const port = new THREE.Group();
      parts.forEach(([geo, mat], i) => {
        const o = new THREE.Mesh(geo, mat);
        o.renderOrder = 3 + i;
        o.frustumCulled = false;
        port.add(o);
      });
      port.visible = false;
      const W = model.worldToLocal(wrist.getWorldPosition(new THREE.Vector3()));
      const along = model.worldToLocal(k1.getWorldPosition(new THREE.Vector3())).sub(W);
      const face = model.worldToLocal(k2.getWorldPosition(new THREE.Vector3())).sub(W).sub(along);
      const L = along.length() || 1;
      along.divideScalar(L);
      face.addScaledVector(along, -face.dot(along));
      if (face.lengthSq() < 1e-10) face.set(-Math.sign(W.x) || -1, 0, 0); // (a palm faces the body)
      face.normalize();
      port.position.copy(W).addScaledVector(along, L * BLAST.at).addScaledVector(face, modelH * 0.012);
      port.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), face);
      port.scale.setScalar(modelH * BLAST.r);
      model.add(port);
      wrist.attach(port);
      return port;
    });
    // a bolt: one unit long, along +y: a white core in a teal sheath
    const bolts = BLAST.arc.map(() => {
      const g = new THREE.Group();
      const sheath = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), lit(TEAL, 0.5));
      sheath.scale.set(0.26, 1, 0.26);
      const hot = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 6), lit(WHITE, 1));
      hot.scale.set(0.11, 0.82, 0.11);
      g.add(sheath, hot);
      g.traverse((o) => { o.frustumCulled = false; o.renderOrder = 9; });
      g.visible = false;
      scene.add(g);
      return g;
    });
    // (the iris at k, 0 shut to 1 open: each blade from its two corners on the rim to a
    // tip that turns out from the middle to the rim between them, leaving a six-sided hole)
    const drawIris = (k) => {
      const a = irisGeo.attributes.position, r = 0.866 * k, GAP = 0.06; // (the seam between two blades)
      for (let i = 0; i < 6; i++) {
        const a0 = (i / 6) * TAU, a1 = ((i + 1) / 6) * TAU, at = a0 + TAU / 12 + (1 - k) * 1.1;
        const xs = [Math.cos(a0), Math.cos(a1), Math.cos(at) * r], ys = [Math.sin(a0), Math.sin(a1), Math.sin(at) * r];
        const mx = (xs[0] + xs[1] + xs[2]) / 3, my = (ys[0] + ys[1] + ys[2]) / 3;
        for (let v = 0; v < 3; v++) a.setXYZ(i * 3 + v, xs[v] + (mx - xs[v]) * GAP, ys[v] + (my - ys[v]) * GAP, 0);
      }
      a.needsUpdate = true;
    };
    drawIris(0);
    return { ports, glow: glowM, ring: ringM, core: coreM, rim: rimM, halo: haloM, bolts, drawIris };
  })();
  function blastOff() {
    for (const P of blast.ports) if (P) P.visible = false;
    for (const g of blast.bolts) g.visible = false;
    if (fx) for (const K of fx.rockets) K.g.visible = false;
  }
  // A hand opened flat (weighted): each finger laid straight out along its own bone of
  // the palm, bent back a touch (off the way the palm faces), and the thumb out to its
  // side. The palm's facing is the port's.
  const oD = new THREE.Vector3(), oN = new THREE.Vector3(), oA = new THREE.Vector3(), oB = new THREE.Vector3();
  function openHand(i, w) {
    const Hd = hands[i], P = blast.ports[i];
    if (!Hd || w < 0.001) return;
    P.updateWorldMatrix(true, false);
    oN.set(0, 0, 1).transformDirection(P.matrixWorld);
    const lay = (bone, next, dir) => {
      if (!next) return;
      const l = bone.getWorldPosition(oA).distanceTo(next.getWorldPosition(oB));
      swing(bone, next, oB.copy(oA).addScaledVector(dir, l), w);
    };
    for (const [wrist, f1, f2, tip] of Hd.fingers) {
      oD.subVectors(f1.getWorldPosition(oA), wrist.getWorldPosition(oB)).normalize().addScaledVector(oN, -0.14).normalize();
      lay(f1, f2, oD);
      lay(f2, tip, oD);
    }
    // (the thumb: out the way it already leaves the palm, square to the fingers, and a little along them)
    const [t1, t2, tip] = Hd.thumb, mid = Hd.fingers[1];
    oD.subVectors(mid[1].getWorldPosition(oA), mid[0].getWorldPosition(oB)).normalize(); // (along the palm)
    hTo.subVectors(t2.getWorldPosition(oA), t1.getWorldPosition(oB));
    hTo.addScaledVector(oD, -hTo.dot(oD)).addScaledVector(oN, -hTo.dot(oN));
    if (hTo.lengthSq() < 1e-10) return;
    oD.multiplyScalar(0.45).add(hTo.normalize()).addScaledVector(oN, -0.1).normalize();
    lay(t1, t2, oD);
    lay(t2, tip, oD);
  }
  // The hand set square (weighted): turned at the wrist until its palm faces the way
  // `to` and its fingers point up, the way a hand is held up to say stop.
  const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qI = new THREE.Quaternion();
  // (up: which way they point, where that is not up)
  function palmUp(i, to, w, up) {
    const Hd = hands[i], P = blast.ports[i];
    if (!Hd || w < 0.001) return;
    const mid = Hd.fingers[1];
    P.updateWorldMatrix(true, false);
    oN.set(0, 0, 1).transformDirection(P.matrixWorld); // (the way it faces now, and its fingers lie)
    oD.subVectors(mid[1].getWorldPosition(oA), mid[0].getWorldPosition(oB));
    oD.addScaledVector(oN, -oD.dot(oN)).normalize();
    mA.makeBasis(oD, oN, oA.crossVectors(oD, oN));
    oB.copy(to).normalize(); // (wanted: facing that way, and up, square to it)
    if (up) hTo.copy(up); else hTo.set(0, 1, 0);
    hTo.addScaledVector(oB, -hTo.dot(oB));
    if (hTo.lengthSq() < 1e-6) return;
    hTo.normalize();
    mB.makeBasis(hTo, oB, oA.crossVectors(hTo, oB));
    qB.setFromRotationMatrix(mB).multiply(qA.setFromRotationMatrix(mA).invert());
    qB.copy(qI.identity().slerp(qB, w));
    for (const [wrist] of Hd.fingers) { // (the palm's bones all turn about the wrist)
      wrist.parent.updateWorldMatrix(true, false);
      wrist.parent.getWorldQuaternion(qParent);
      wrist.quaternion.premultiply(qSw.copy(qB).premultiply(qTmp.copy(qParent).invert()).multiply(qParent));
      wrist.updateMatrixWorld(true);
    }
    // (the thumb hangs off the forearm, beside the palm's bones, not off them: it is
    // carried round the wrist with them, the same turn)
    const t1 = Hd.thumb[0], piv = mid[0];
    if (t1.parent === piv.parent) {
      t1.parent.getWorldQuaternion(qParent);
      qSw.copy(qB).premultiply(qTmp.copy(qParent).invert()).multiply(qParent);
      t1.quaternion.premultiply(qSw);
      t1.position.sub(piv.position).applyQuaternion(qSw).add(piv.position);
      t1.updateMatrixWorld(true);
    }
  }
  // The palm to the way `to`, its fingers `up`: the forearm rolled about its own length as far
  // as that goes, the wrist the rest (weighted).
  function squarePalm(i, to, w, up) {
    const arm = arms[i], P = blast.ports[i];
    if (!P || w < 0.001) return;
    P.updateWorldMatrix(true, false);
    bN.set(0, 0, 1).transformDirection(P.matrixWorld);
    hA.subVectors(arm[2].getWorldPosition(bP), arm[1].getWorldPosition(bQ)).normalize();
    bN.addScaledVector(hA, -bN.dot(hA));
    hB.copy(to).addScaledVector(hA, -to.dot(hA));
    if (bN.lengthSq() > 1e-8 && hB.lengthSq() > 1e-8) turnBone(arm[1], hA, Math.atan2(hA.dot(bQ.crossVectors(bN, hB)), bN.dot(hB)) * w);
    palmUp(i, to, w, up);
  }
  // (the core in the palm, this bright)
  function lightPort(lit) {
    blast.glow.opacity = 0.5 * lit;
    blast.ring.opacity = lit;
    blast.core.opacity = Math.min(1, 1.2 * lit);
    blast.halo.opacity = 0.35 * lit;
    blast.rim.emissiveIntensity = 0.9 * lit;
  }
  // A hand up and its palm out: arm i raised at its side, a little forward, clear of the
  // head, the elbow under it so that the forearm stands up, by as much as the port is
  // open; the forearm rolled about its own length, and the hand turned at the wrist,
  // until the palm faces the way `to` (in the world) with its fingers up; the hand
  // opened flat; and the port drawn in the palm, its iris so far open and its core as
  // bright as the charge. Each bolt kicks the hand back. Returns where the port is, in
  // the world.
  function palmOut(i, open, kick, to, charge) {
    const arm = arms[i], s = armSide[i], P = blast.ports[i];
    model.worldToLocal(arm[0].getWorldPosition(hTo));
    // (out to the side, up and forward, by the arm's own length: within its reach, so that the elbow bends under the hand)
    const len = hTo.distanceTo(model.worldToLocal(arm[1].getWorldPosition(bP))) + bP.distanceTo(model.worldToLocal(arm[2].getWorldPosition(bQ)));
    hTo.set(hTo.x + s * (0.68 + 0.1 * kick) * len, hTo.y + (0.42 - 0.19 * kick) * len, hTo.z + (0.32 - 0.16 * kick) * len);
    reach(arm, model.localToWorld(hTo), open, hPole.set(s * 0.6, -1, -0.15).normalize().transformDirection(model.matrixWorld));
    P.updateWorldMatrix(true, false);
    bN.set(0, 0, 1).transformDirection(P.matrixWorld);
    arm[2].getWorldPosition(bP);
    hA.subVectors(bP, arm[1].getWorldPosition(bQ)).normalize(); // (along the forearm)
    hB.copy(to);
    bN.addScaledVector(hA, -bN.dot(hA));
    hB.addScaledVector(hA, -hB.dot(hA));
    if (bN.lengthSq() > 1e-8 && hB.lengthSq() > 1e-8) turnBone(arm[1], hA, Math.atan2(hA.dot(bQ.crossVectors(bN, hB)), bN.dot(hB)) * open);
    // the hand comes square and opens first, flat, fingers up and thumb out; then the
    // hatch in its palm
    palmUp(i, to, open);
    openHand(i, smooth(clamp01(open / 0.55)));
    const iris = smooth(clamp01((open - 0.35) / 0.65));
    blast.drawIris(iris);
    chest.flare = Math.max(chest.flare, charge); // (what the palm draws, the chest gives)
    // (the core: alight as it charges, breathing a little, flaring with each bolt)
    const beat = 0.86 + 0.14 * Math.sin(time * 9);
    blast.glow.opacity = 0.5 * charge;
    blast.ring.opacity = Math.min(1, charge * 1.1) * beat;
    blast.core.opacity = Math.min(1, charge * 1.25);
    blast.halo.opacity = 0.3 * charge * beat;
    blast.rim.emissiveIntensity = 0.9 * charge;
    for (const O of blast.ports) if (O) O.visible = O === P && iris > 0.01;
    P.updateWorldMatrix(true, false);
    return P.getWorldPosition(bP);
  }
  const armL = armSide.indexOf(Math.max(...armSide)); // (the model's own left)

  // ---------------------------------------------------------------------------
  // Him, of light (avatar-holo.js): on the hero, with a pointer on the way in to who he is, it
  // holds a hand out to its side, palm up, the port in it opens, and he is thrown up into the
  // air over it, talking.
  //   hand   the arm out, 0..1     on   how much of him is drawn, 0..1
  //   x, y   the middle of his foot (px), S  the clip's side (px)     o  which side of it (1 right)
  // ---------------------------------------------------------------------------
  const holo = {
    hand: 0, on: 0, want: false, over: false, until: 0, since: 0, clip: null, H: null, slip: 0, next: 5, warm: 0, again: 0, port: false,
    x: 0, y: 0, S: 1, o: 1, z: 0, was: false,
    // (only at home, standing there to be seen)
    can: () => rigOK && !reduced && section === 'inicio' && !trans && !roaming() && at.h > 40 && !(view.dock && view.full) && !cine.want && !cine.k,
    ready: () => !!holo.clip && holo.clip.readyState >= 2,
    fetch() {
      if (holo.clip || reduced) return;
      const v = document.createElement('video');
      Object.assign(v, { muted: true, defaultMuted: true, loop: true, playsInline: true, preload: 'auto' });
      v.setAttribute('playsinline', '');
      v.src = 'assets/whoiam-face.mp4';
      const t = new THREE.VideoTexture(v);
      t.colorSpace = THREE.NoColorSpace; // (read as it is, and written as it is)
      holo.H = makeHolo({ low: view.dock });
      holo.H.U.uFace.value = t;
      scene.add(holo.H.group);
      holo.clip = v;
    },
    play() { const p = holo.clip && holo.clip.paused && holo.clip.play(); if (p && p.catch) p.catch(() => {}); },
  };
  // ---------------------------------------------------------------------------
  // His whole video, thrown into the air by its visor (avatar-holo.js: makeCinema). The scene
  // is the page's own (app.js: openWelcome): a dialog, with the video in it unseen and its
  // place where the picture is to stand; the stage goes up over it, as with an open case.
  //   k    the visor's light, 0..1: the eyes shut, the lens lights, the beam goes out
  //   on   how much of the picture is there, 0..1     x, y  its middle (px)
  // ---------------------------------------------------------------------------
  const cine = {
    want: false, k: 0, on: 0, x: 0, y: 0, C: null, video: null, frame: null, gone: null, done: null, shut: -1e4, slip: 0, next: 5, warm: false,
    can: () => rigOK && !reduced && canPerch && !!visor.beamer && section === 'inicio' && !trans && !roaming() && at.h > 40,
    make() {
      if (cine.C) return;
      const C = (cine.C = makeCinema({ low: view.dock })), W = visor.pane;
      scene.add(C.sheet, C.beam);
      visor.beamer.material = C.lens;
      visor.beamer.castShadow = visor.beamer.receiveShadow = false;
      C.U.uHalf.value.set(W.x, W.y);
      C.U.uMid.value = W.mid;
    },
    open(video, frame) {
      if (!cine.can()) return false;
      cine.make();
      if (cine.video !== video) {
        const t = new THREE.VideoTexture(video);
        t.colorSpace = THREE.NoColorSpace;
        cine.C.U.uFace.value = t;
      }
      Object.assign(cine, { video, frame, want: true, played: false, gone: null, done: null });
      stageOver(true);
      stageLift(false); // (over the scene, which has only just gone up itself)
      stageLift(true);
      sfx('jet-ignite', { gain: 0.35 });
      return true;
    },
    // (gone: the picture is; done: and the light it was made of)
    close(gone, done) {
      Object.assign(cine, { want: false, gone, done });
      if (cine.on > 0.5) sfx('dissolve', { gain: 0.6 });
    },
  };
  const ciA = new THREE.Vector3(), ciB = new THREE.Vector3();
  function stepCine(dt, now) {
    const Q = cine, C = Q.C;
    // (its looks made ready in a quiet moment, after the other's)
    if (!Q.warm && holo.warm >= 1 && !reduced && !trans && (holo.warm += dt) > 2.2) { Q.warm = true; Q.make(); visor.beamer.visible = true; renderer.compile(scene, camera); visor.beamer.visible = false; }
    if (!Q.want && !Q.k) { view.turn = 0; return; }
    const v = Q.video, there = v.readyState >= 2;
    // (away from here by some other way: the light is out at once, and the video is the page's)
    Q.k = clamp01(Q.k + (Q.want ? dt / 0.55 : Q.on < 0.45 ? -dt / 0.4 : 0));
    const on0 = Q.on;
    Q.on = clamp01(Q.on + (Q.want ? (there && Q.k > 0.6 ? dt / 1.1 : 0) : -dt / 0.55));
    if (!on0 && Q.on) sfx('reform', { gain: 0.8 });
    // (he speaks once he is there)
    if (Q.want && !Q.played && Q.on > 0.55) { Q.played = true; const p = v.play(); if (p) p.catch(() => {}); }
    view.turn = (view.dock ? -0.1 : -0.34) * smooth(Q.k);
    C.sheet.visible = Q.on > 0;
    C.beam.visible = visor.beamer.visible = Q.k > 0;
    // where the page has it
    const r = Q.frame.getBoundingClientRect(), c = canvas.getBoundingClientRect(), kx = view.w / Math.max(1, c.width);
    if (Q.want && r.width > 10) { Q.x = (r.left + r.width / 2 - c.left) * kx; Q.y = (r.top + r.height / 2 - c.top) * kx; Q.w = r.width * kx; }
    Q.next -= dt;
    if (Q.next < 0) { Q.next = 4 + Math.random() * 5; Q.slip = 0.22; }
    Q.slip *= 1 - damp(9, dt);
    const U = C.U, S = C.sheet, W = Q.w * view.wpp;
    toWorld(Q.x, Q.y + 2.5 * Math.sin(time * 0.9), 0, S.position);
    S.scale.setScalar(W);
    const px = pointer.has ? clamp((pointer.x - Q.x) / view.w, -1, 1) : 0, py = pointer.has ? clamp((pointer.y - Q.y) / view.h, -1, 1) : 0, d = damp(2.6, dt);
    S.rotation.y += ((view.dock ? 0 : 0.13) + 0.035 * Math.sin(time * 0.5) + 0.20 * px - S.rotation.y) * d;
    S.rotation.x += (0.015 * Math.sin(time * 0.7) + 0.10 * py - S.rotation.x) * d;
    S.updateMatrixWorld(true);
    // from the glass to the picture, corner to corner
    const P = visor.pane, B = visor.beamer;
    B.updateWorldMatrix(true, false);
    [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([sx, sy], i) => {
      U.uVis.value[i].set(sx * P.x * 0.62, P.mid + sy * P.y * 0.62, P.z * 1.04).applyMatrix4(B.matrixWorld);
      U.uRect.value[i].set(sx * 0.488, sy * 0.488 * C.H, 0.008).applyMatrix4(S.matrixWorld);
    });
    ciA.set(0, P.mid, P.z * 1.08).applyMatrix4(B.matrixWorld);
    C.flare.position.copy(ciA);
    C.flare.scale.setScalar(ciB.set(P.x, P.mid, P.z).applyMatrix4(B.matrixWorld).distanceTo(ciA) * 3.4);
    U.uTime.value = time % 600;
    U.uPx.value = Q.w * view.dpr;
    U.uK.value = smooth(Q.k);
    U.uOn.value = Q.on;
    U.uSlip.value = Math.max(Q.slip, (1 - Q.on) * 0.8);
    U.uAt.value = v.duration ? v.currentTime / v.duration : 0;
    if (!Q.want && Q.on < 0.12 && Q.gone) { const f = Q.gone; Q.gone = null; f(); }
    if (!Q.want && !Q.k) {
      C.sheet.visible = C.beam.visible = visor.beamer.visible = false;
      stageOver(false);
      Q.shut = now;
      const f = Q.done;
      Q.done = null;
      if (f) f();
    }
  }
  // (over the open air at its side; in its corner of a small screen, over its head)
  function placeHolo() {
    const h = at.h;
    if (view.dock) {
      holo.o = -1;
      holo.S = Math.min(h * 0.96, view.w * 0.68);
      holo.x = at.x + h * 0.02;
      holo.y = at.y - h * 1.12;
    } else {
      const x0 = at.x + h * 0.27; // (the helmet's side)
      holo.o = 1;
      holo.S = clamp((view.w - x0 - 10) / 0.8, 120, h * 0.72);
      holo.x = Math.min(x0 + holo.S * 0.33 + 8, view.w - holo.S * 0.42);
      holo.y = at.y - h * 0.52;
    }
  }
  const hoU = new THREE.Vector3(), hoT = new THREE.Vector3();
  function presentHand() {
    const w = smooth(holo.hand);
    if (w < 0.001) {
      if (holo.port) { holo.port = false; blastOff(); }
      return;
    }
    const o = holo.o, i = arms.findIndex((_, n) => modelDir(armSide[n], 0, 0, vD).x * o > 0), arm = arms[i], P = blast.ports[i];
    if (!arm || !P) return;
    arm[0].getWorldPosition(vT);
    const len = vT.distanceTo(arm[1].getWorldPosition(vS)) + vS.distanceTo(arm[2].getWorldPosition(vD));
    // out to the side and a little to us, the elbow under it, the hand level with the waist
    const bob = 0.02 * Math.sin(time * 1.7);
    vT.addScaledVector(vD.set(o * 0.78, (view.dock ? 0.02 : -0.46) + bob, 0.46), 0.9 * len);
    reach(arm, vT, w, vPo.set(o * 0.25, -1, -0.35));
    // (the palm up, a little to us, the fingers out)
    squarePalm(i, hoT.set(o * 0.10, 1, 0.42).normalize(), w, hoU.set(o, -0.05, 0.35));
    openHand(i, w);
    const open = smooth(clamp01((holo.hand - 0.45) / 0.55)), lit = open * (0.75 + 0.25 * Math.sin(time * 9));
    blast.drawIris(open);
    lightPort(lit);
    for (const Q of blast.ports) if (Q) Q.visible = Q === P && open > 0.01;
    chest.flare = Math.max(chest.flare, 0.5 * lit);
    holo.port = true;
    P.updateWorldMatrix(true, false);
    P.getWorldPosition(holo.palm || (holo.palm = new THREE.Vector3()));
  }
  function stepHolo(dt) {
    const Q = holo;
    // (fetched, and its looks made ready, in a quiet moment, not as it is asked for)
    if (Q.warm < 1 && section === 'inicio' && !reduced && !trans && (Q.warm += dt * 0.35) >= 1) {
      Q.fetch();
      renderer.compile(Q.H.group, camera, scene);
    }
    Q.want = (Q.over || performance.now() < Q.until) && Q.can();
    if (Q.want) Q.fetch();
    if (!Q.want && !Q.hand) { if (Q.was) { Q.was = false; Q.H.group.visible = false; Q.clip.pause(); } Q.since = Q.again = 0; return; }
    Q.was = true;
    Q.since = Q.want ? Q.since + dt : 0;
    const go = Q.want && Q.ready();
    if (go && Q.clip.paused && (Q.again -= dt) < 0) { Q.again = 0.5; Q.play(); }
    // the hand out, and then him; he goes first, and then the hand
    const on0 = Q.on;
    if (!Q.can()) { Q.on = Math.max(0, Q.on - dt / 0.2); Q.hand = Math.max(0, Q.hand - dt / 0.25); }
    else {
      Q.hand = clamp01(Q.hand + (Q.want ? dt / 0.42 : Q.on < 0.3 ? -dt / 0.5 : 0));
      Q.on = clamp01(Q.on + (go && Q.hand > 0.7 ? dt / 0.85 : Q.want ? 0 : -dt / 0.5));
    }
    if (!on0 && Q.on) sfx('reform', { gain: 0.55 });
    else if (on0 === 1 && Q.on < 1) sfx('dissolve', { gain: 0.45 });
    Q.next -= dt;
    if (Q.next < 0) { Q.next = 3 + Math.random() * 4; Q.slip = 0.3; }
    Q.slip *= 1 - damp(9, dt);
    placeHolo();
    const H = Q.H, U = H.U, up = 3 * Math.sin(time * 1.1) * (view.dock ? 0.5 : 1);
    if (Q.palm) Q.z = Q.palm.z;
    const k = (CAM_Z - Q.z) / CAM_Z, unit = Q.S * view.wpp * k;
    toWorld(Q.x, Q.y + up, Q.z, H.group.position);
    H.group.scale.setScalar(unit);
    H.group.visible = Q.hand > 0.4;
    if (Q.palm) U.uA.value.copy(Q.palm).sub(H.group.position).divideScalar(unit);
    // (he sways, and turns a little to wherever the pointer is)
    const px = pointer.has ? clamp((pointer.x - Q.x) / view.w, -1, 1) : 0;
    H.bust.rotation.y += (0.13 * Math.sin(time * 0.7) + 0.34 * px - H.bust.rotation.y) * damp(3, dt);
    H.bust.rotation.x = 0.03 * Math.sin(time * 0.9 + 1);
    U.uTime.value = time % 600;
    U.uPx.value = Q.S * view.dpr;
    U.uBeam.value = smooth(clamp01((Q.hand - 0.45) / 0.55)) * (0.55 + 0.45 * smooth(clamp01(Q.on * 3)));
    U.uOn.value = Q.on;
    U.uSlip.value = Math.max(Q.slip, (1 - Q.on) * 0.8);
  }
  // (waiting: the button up and not yet lit, the case open and not on its way out)
  const playWaits = () => !!playEl && !playEl.hidden && !playEl.classList.contains('is-lit') && doc.classList.contains('is-detail');
  // the video's play button while the video waits on it (its middle, on the canvas)
  function playSpot() {
    if (!playWaits() || !sceneEl.open) return null;
    const r = playEl.getBoundingClientRect();
    return r.width > 0 ? clientToCanvas(r.left + r.width / 2, r.top + r.height / 2) : null;
  }
  // The held video let go without a shot (the guide off before it fired). Should the
  // scene not be up yet, the page starts it itself as it opens (app.js: openProject).
  function playRelease() {
    if (playWaits()) playEl.click();
  }
  const bP = new THREE.Vector3(), bQ = new THREE.Vector3(), bN = new THREE.Vector3(), bT = new THREE.Vector3(), bY = new THREE.Vector3(0, 1, 0);
  function sparks(x, y, n, speed, H) {
    const o = toWorld(x, y, 0.6, bQ);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.4, sp = H * speed * (0.5 + Math.random());
      spawn(o.x, o.y, o.z, Math.cos(a) * sp, Math.sin(a) * sp, (Math.random() - 0.4) * H * 0.3, 0.3 + Math.random() * 0.4, 0.8);
    }
  }
  function perchBlast(Q, dt) {
    const T = playSpot();
    let R = Q.rk;
    if (!R) {
      if (Q.st !== 'sit' || Q.fired || Q.sat < BLAST.wait || !T || armL < 0 || !blast.ports[armL] || salvo.st) return;
      R = Q.rk = { st: 'open', t: 0, to: T, shots: [], next: 0, last: -9 };
    }
    R.t += dt;
    const hp = Q.hp, H = hp * view.wpp, arm = arms[armL];
    // The visitor started the video meanwhile, or the case is closing: no need of it.
    // What is in the air fizzles out where it is, and the iris shuts (from as far open
    // and as bright as it had got).
    if (!T && R.st !== 'shut') {
      for (const S of R.shots) if (!S.hit) { S.hit = true; sparks(S.x, S.y, 6, 0.3, H); }
      Q.fired = true;
      R.w = R.st === 'open' ? smooth(clamp01(R.t / BLAST.open)) : 1;
      R.c = R.st === 'open' ? 0 : R.st === 'charge' ? smooth(clamp01(R.t / BLAST.charge)) : 0.5;
      R.st = 'shut';
      R.t = 0;
    }
    if (T) R.to = T;
    // how far open the iris is (the hand up with it), how bright its core, and the palm
    // turned between us and the button
    const fade = R.st === 'shut' ? 1 - smooth(clamp01(R.t / BLAST.shut)) : 1;
    const open = R.st === 'open' ? smooth(clamp01(R.t / BLAST.open)) : R.st === 'shut' ? (R.w ?? 1) * fade : 1;
    const kick = Math.exp(-(R.t - R.last) / 0.07) * (R.st === 'fire' ? 1 : 0);
    const charge = R.st === 'open' ? 0 : R.st === 'charge' ? smooth(clamp01(R.t / BLAST.charge)) : R.st === 'fire' ? 0.6 + 0.4 * kick : (R.c ?? 0.5) * fade;
    const [qx, qy] = toCanvas(arm[0].getWorldPosition(bP));
    const qd = Math.hypot(R.to[0] - qx, R.to[1] - qy) || 1;
    const [px, py] = toCanvas(palmOut(armL, open, kick, bT.set(((R.to[0] - qx) / qd) * 0.7, (-(R.to[1] - qy) / qd) * 0.7, 0.75).normalize(), charge)); // (where the bolts come out)
    const d = Math.hypot(R.to[0] - px, R.to[1] - py) || 1;
    if (R.st !== 'shut') {
      [glance.x, glance.y] = R.to;
      glance.until = performance.now() + 150;
    }
    if (R.st === 'open' && R.t >= BLAST.open) { R.st = 'charge'; R.t = 0; sfx('jet-ignite', { gain: 0.5 }); }
    else if (R.st === 'charge' && R.t >= BLAST.charge) { R.st = 'fire'; R.t = 0; R.next = 0; }
    else if (R.st === 'shut' && R.t >= BLAST.shut) {
      blastOff();
      Q.rk = null;
      return;
    }
    if (R.st === 'fire') {
      // the next bolt off the hand
      if (R.shots.length < blast.bolts.length && R.t >= R.next) {
        R.shots.push({ t: 0, x: px, y: py, from: [px, py], arc: BLAST.arc[R.shots.length], dur: clamp(d / BLAST.pace, 0.22, 0.42), hit: false });
        R.next = R.t + BLAST.gap;
        R.last = R.t;
        if (R.shots.length === 1) sfx('jet-burst', { gain: 0.5 });
        sparks(px, py, 5, 0.35, H);
        Q.sqv += 0.45; // (it rocks back with each)
        perch.legs.forEach((L) => { L.v -= 0.8; });
      }
    }
    // the bolts in the air: a shallow arc from where each left the hand to the button
    let flying = 0;
    R.shots.forEach((S, i) => {
      const g = blast.bolts[i];
      if (S.hit) { g.visible = false; return; }
      S.t += dt;
      const u = clamp01(S.t / S.dur), q = 1 - u;
      const [x0, y0] = S.from, [x1, y1] = R.to;
      const far = Math.hypot(x1 - x0, y1 - y0);
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 - far * S.arc;
      const tx = 2 * q * (cx - x0) + 2 * u * (x1 - cx), ty = 2 * q * (cy - y0) + 2 * u * (y1 - cy), tl = Math.hypot(tx, ty) || 1;
      S.x = q * q * x0 + 2 * q * u * cx + u * u * x1;
      S.y = q * q * y0 + 2 * q * u * cy + u * u * y1;
      const len = hp * BLAST.len * (0.5 + 0.5 * smooth(clamp01(u / 0.2))); // (it draws out as it leaves)
      toWorld(S.x - (tx / tl) * len * 0.4, S.y - (ty / tl) * len * 0.4, 0.6, g.position);
      g.scale.setScalar(len * view.wpp);
      g.rotation.set(0, 0, Math.atan2(-ty, tx) - Math.PI / 2);
      g.visible = true;
      const tail = toWorld(S.x - (tx / tl) * len, S.y - (ty / tl) * len, 0.6, bQ);
      for (let n = 2; n > 0; n--) spawn(tail.x, tail.y, tail.z, (Math.random() - 0.5) * 0.25 * H, (Math.random() - 0.5) * 0.25 * H, 0, 0.25 + Math.random() * 0.3, 0.85);
      if (u < 1) { flying++; return; }
      // the hit: sparks off the button; on the last one, the video starts
      S.hit = true;
      g.visible = false;
      const last = i === blast.bolts.length - 1;
      sparks(x1, y1, last ? 44 : 12, last ? 1.1 : 0.6, H);
      if (!last) return;
      sfx('stunt-impact', { gain: 0.6 });
      Q.fired = true;
      playEl.click();
      // (and the guide is pleased with itself)
      setFace('surprised', 0.7);
      Q.sqv += 1.1;
      perch.legs.forEach((L, k) => { L.v += k ? 2.6 : -2.2; });
    });
    if (R.st === 'fire' && R.shots.length === blast.bolts.length && !flying) { R.st = 'shut'; R.t = 0; }
  }

  // What the salvo is made of (see stepSalvo), all of it in the scene, in depth, between
  // the guide and the camera. Rockets: small, of metal the room shows in, a gold nose,
  // fins, a band of light, a flame out of the nozzle. The smoke they leave, puff after
  // puff. And what each does to the glass: a flash; a ball of fire, which is a ball of
  // cloud that boils, white-hot in its hollows and going dark from the outside in, till
  // it is smoke, and rises; a ring of pressure running out; sparks thrown off, that
  // fall; more smoke after; and for that moment the light of it on the guide itself.
  let fx = null; // (made by the first salvo: where there can be none, the dock, reduced motion, it never is)
  const makeFx = () => {
    // (smoke: a soft uneven puff, drawn once)
    const smokeTex = (() => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 128;
      const x = cv.getContext('2d');
      for (let i = 0; i < 28; i++) {
        const a = Math.random() * TAU, d = Math.random() * 22, r = 14 + Math.random() * 26, px = 64 + Math.cos(a) * d, py = 64 + Math.sin(a) * d;
        const g = x.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, 'rgba(255,255,255,0.2)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g;
        x.fillRect(0, 0, 128, 128);
      }
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    // (the ring of pressure: a soft band of light, sharpest at its outer edge)
    const ringTex = (() => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 256;
      const x = cv.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
      [[0, 0], [0.62, 0], [0.86, 0.16], [0.955, 0.75], [0.985, 0.3], [1, 0]].forEach(([at, a]) => g.addColorStop(at, `rgba(255,255,255,${a})`));
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 256);
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const metal = (color, rough = 0.32) => new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness: rough });
    const add = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const glowing = (color, opacity) => new THREE.SpriteMaterial({ map: glowTex, color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const V2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
    // a rocket: one unit long, along +y, its nose at the top
    const finG = new THREE.ExtrudeGeometry(new THREE.Shape(V2([[0, 0.04], [0.11, -0.05], [0.11, -0.17], [0, -0.13]])), { depth: 0.012, bevelEnabled: false }).translate(0.07, -0.26, -0.006);
    const parts = [
      [new THREE.CylinderGeometry(0.075, 0.075, 0.56, 24).translate(0, -0.03, 0), metal(0x22323c)],
      [new THREE.LatheGeometry(V2([[0.075, 0], [0.071, 0.07], [0.054, 0.15], [0.028, 0.21], [0.001, 0.25]]), 24).translate(0, 0.25, 0), metal(0xd9a55c, 0.26)],
      [mergeGeometries([0, 1, 2, 3].map((i) => finG.clone().rotateY((i / 4) * TAU + 0.4))), metal(0x0e6f80)],
      [new THREE.CylinderGeometry(0.079, 0.079, 0.03, 24).translate(0, 0.15, 0), new THREE.MeshStandardMaterial({ color: 0x050810, emissive: 0x63e6d2, emissiveIntensity: 2.2 })],
      [new THREE.CylinderGeometry(0.079, 0.079, 0.02, 24).translate(0, -0.12, 0), metal(0xd9a55c, 0.26)],
      [new THREE.CylinderGeometry(0.05, 0.07, 0.07, 20, 1, true).translate(0, -0.345, 0), Object.assign(metal(0x8296ab), { side: THREE.DoubleSide })],
      [new THREE.CircleGeometry(0.05, 20).rotateX(Math.PI / 2).translate(0, -0.36, 0), new THREE.MeshBasicMaterial({ color: 0xfff0d8 })],
    ];
    const flameG = (r, len) => new THREE.ConeGeometry(r, len, 14, 1, true).rotateX(Math.PI).translate(0, -0.38 - len / 2, 0); // (out of the nozzle, down its axis)
    const flames = [[flameG(0.058, 0.55), add(0xffb35c, 0.55)], [flameG(0.03, 0.34), add(0xfff0d8, 0.9)]];
    const rockets = [0, 1, 2].map(() => {
      const g = new THREE.Group(), flame = new THREE.Group();
      for (const [geo, mat] of parts) g.add(new THREE.Mesh(geo, mat));
      for (const [geo, mat] of flames) flame.add(new THREE.Mesh(geo, mat));
      const glow = new THREE.Sprite(glowing(0xffc98a, 1));
      glow.position.y = -0.44;
      glow.scale.setScalar(0.6);
      g.add(flame, glow);
      g.traverse((o) => { o.frustumCulled = false; });
      g.visible = false;
      scene.add(g);
      return { g, flame };
    });
    // the smoke: a ring of puffs, each its own while it lasts
    const puffs = Array.from({ length: 288 }, () => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0, depthWrite: false }));
      sp.visible = false;
      sp.frustumCulled = false;
      scene.add(sp);
      return { sp, t: 1, life: 1, v: new THREE.Vector3(), r0: 0, r1: 0, a: 0, turn: 0 };
    });
    let np = 0;
    // (a puff: there, drifting so, from so big to so big (across), for so long, so dense, of this shade)
    const puff = (at, vx, vy, vz, r0, r1, life, a, color) => {
      const q = puffs[np];
      np = (np + 1) % puffs.length;
      q.sp.position.copy(at);
      q.v.set(vx, vy, vz);
      Object.assign(q, { t: 0, life, r0, r1, a, turn: (Math.random() - 0.5) * 1.6 });
      q.sp.material.color.setHex(color);
      q.sp.material.rotation = Math.random() * TAU;
      q.sp.material.opacity = 0;
      q.sp.scale.setScalar(r0);
      q.sp.visible = true;
    };
    // the sparks: lines, each from where a spark is back along the way it came
    const NS = 132, sPos = new Float32Array(NS * 6), sCol = new Float32Array(NS * 6), sP = new Float32Array(NS * 3), sV = new Float32Array(NS * 3), sAge = new Float32Array(NS).fill(1), sLife = new Float32Array(NS).fill(1);
    const sparkG = new THREE.BufferGeometry();
    sparkG.setAttribute('position', new THREE.BufferAttribute(sPos, 3).setUsage(THREE.DynamicDrawUsage));
    sparkG.setAttribute('color', new THREE.BufferAttribute(sCol, 3).setUsage(THREE.DynamicDrawUsage));
    // (added to what is there, colour only: the canvas's own alpha is left alone, so a spark that has gone out is nothing, not a black hair over the page)
    const sparks = new THREE.LineSegments(sparkG, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, depthTest: false }));
    sparks.frustumCulled = false;
    sparks.visible = false;
    sparks.renderOrder = 11;
    scene.add(sparks);
    let ns = 0, sparkG9 = 1;
    const spark = (at, vx, vy, vz, life) => {
      const i = ns;
      ns = (ns + 1) % NS;
      sP[i * 3] = at.x; sP[i * 3 + 1] = at.y; sP[i * 3 + 2] = at.z;
      sV[i * 3] = vx; sV[i * 3 + 1] = vy; sV[i * 3 + 2] = vz;
      sAge[i] = 0;
      sLife[i] = life;
      sparks.visible = true;
    };
    // the fire: a ball whose skin is pushed out by a cloud that drifts through it, and
    // coloured by how far out each bit of it stands and how old it all is
    const NOISE = `
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 x) {
        vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      float fbm(vec3 p) { float a = 0.5; float s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + vec3(17.1, 3.7, 9.2); a *= 0.5; } return s / 0.9375; }`;
    const FIRE_V = `
      uniform float uT; uniform float uSeed;
      varying float vOut; varying float vFace;
      ${NOISE}
      void main() {
        vec3 p = normalize(position);
        float big = fbm(p * 1.9 + vec3(uSeed, -uT * 0.55, uSeed * 1.7));
        float fine = fbm(p * 5.2 + vec3(uT * 1.3, uSeed, -uT * 0.8));
        vOut = big * 0.72 + fine * 0.28;
        vec4 mv = modelViewMatrix * vec4(p * (0.5 + 0.95 * vOut), 1.0);
        vFace = abs(dot(normalize(normalMatrix * p), normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`;
    const FIRE_F = `
      uniform float uAge;
      varying float vOut; varying float vFace;
      vec3 ramp(float t) {
        vec3 c = mix(vec3(0.025, 0.027, 0.032), vec3(0.5, 0.05, 0.008), smoothstep(0.0, 0.22, t));
        c = mix(c, vec3(1.5, 0.4, 0.03), smoothstep(0.18, 0.46, t));
        c = mix(c, vec3(2.3, 1.25, 0.28), smoothstep(0.42, 0.74, t));
        return mix(c, vec3(3.4, 3.0, 2.3), smoothstep(0.74, 1.0, t));
      }
      void main() {
        float heat = 1.18 - vOut * 1.3 - uAge * 1.4 + 0.25 * (1.0 - vFace) * (1.0 - uAge);
        vec3 col = ramp(clamp(heat, 0.0, 1.0));
        col = mix(col, vec3(1.4, 3.6, 3.3), 0.55 * (1.0 - smoothstep(0.0, 0.09, uAge)));
        float alpha = (1.0 - smoothstep(0.55, 1.0, uAge)) * smoothstep(0.0, 0.3, vFace) * (0.62 + 0.38 * smoothstep(0.0, 0.5, heat + 0.2));
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`;
    const fireG = new THREE.IcosahedronGeometry(1, 18);
    fireG.deleteAttribute('normal');
    fireG.deleteAttribute('uv');
    { // (its faces, far side first: it is see-through, never turned, and looked at down -z, so the nearer must be drawn after)
      const A = fireG.attributes.position.array, src = A.slice(), n = A.length / 9, far = (t) => src[t * 9 + 2] + src[t * 9 + 5] + src[t * 9 + 8];
      Array.from({ length: n }, (_, i) => i).sort((a, b) => far(a) - far(b)).forEach((t, i) => A.set(src.subarray(t * 9, t * 9 + 9), i * 9));
    }
    const blasts = [0, 1, 2].map(() => {
      const g = new THREE.Group();
      const fire = new THREE.Mesh(fireG, new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uAge: { value: 0 }, uSeed: { value: 0 } }, vertexShader: FIRE_V, fragmentShader: FIRE_F, transparent: true, depthWrite: false }));
      const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), add(0xffd9a0, 0));
      ring.material.map = ringTex;
      ring.material.depthTest = false;
      const flash = new THREE.Sprite(glowing(0xdffcf6, 0));
      flash.material.depthTest = false;
      fire.renderOrder = 9;
      ring.renderOrder = 10;
      flash.renderOrder = 12;
      g.add(fire, ring, flash);
      g.traverse((o) => { o.frustumCulled = false; });
      g.visible = false;
      scene.add(g);
      return { g, fire, ring, flash, t: -1, R: 1, smoke: 0 };
    });
    // (the flash at the palm as one leaves it)
    const muzzle = new THREE.Sprite(glowing(0xffe2b8, 0));
    muzzle.material.depthTest = false;
    muzzle.renderOrder = 12;
    muzzle.visible = false;
    muzzle.userData.t = 1;
    scene.add(muzzle);
    // (and the light of a burst, on everything: no nearer, no further, as bright)
    const light = new THREE.PointLight(0xffc98a, 0, 0, 0);
    scene.add(light);
    const pv = new THREE.Vector3();
    // (a rocket's burst: this one, there, so big)
    const boom = (i, at, R) => {
      const B = blasts[i];
      Object.assign(B, { t: 0, R, smoke: 0 });
      B.g.position.copy(at);
      B.g.visible = true;
      // (as it is at its first instant: the frame it is first drawn in comes before step sees it)
      B.fire.scale.setScalar(R * 0.4);
      B.fire.position.y = 0;
      B.fire.material.uniforms.uT.value = 0;
      B.fire.material.uniforms.uAge.value = 0;
      B.flash.visible = B.ring.visible = true;
      B.flash.scale.setScalar(R * 3);
      B.flash.material.opacity = 1;
      B.ring.scale.setScalar(R * 0.5);
      B.ring.material.opacity = 0.42;
      B.fire.material.uniforms.uSeed.value = Math.random() * 40;
      sparkG9 = R * 11;
      for (let m = 0; m < 44; m++) {
        const a = Math.random() * TAU, e = (Math.random() - 0.35) * 1.4, sp = R * (2.5 + Math.random() * 7.5);
        spark(at, Math.cos(a) * Math.cos(e) * sp, Math.sin(a) * Math.cos(e) * sp + R * 1.5, Math.sin(e) * sp * 0.5, 0.35 + Math.random() * 0.6);
      }
    };
    const fire = (at, size) => {
      muzzle.position.copy(at);
      muzzle.scale.setScalar(size);
      muzzle.userData.t = 0;
      muzzle.visible = true;
    };
    // every frame: whatever of it is live
    const step = (dt, life) => {
      let lit = 0;
      for (const B of blasts) {
        if (B.t < 0) continue;
        B.t += dt;
        const a = B.t / life, R = B.R;
        if (a >= 1) { B.t = -1; B.g.visible = false; continue; }
        B.fire.scale.setScalar(R * (0.4 + 1.25 * (1 - Math.pow(1 - a, 3))));
        B.fire.position.y = R * 0.6 * a * a; // (it rises as it cools)
        B.fire.material.uniforms.uT.value = B.t;
        B.fire.material.uniforms.uAge.value = a;
        const f = clamp01(B.t / 0.14), r = clamp01(B.t / 0.42);
        B.flash.scale.setScalar(R * (3 + 6 * f));
        B.flash.material.opacity = (1 - f) * (1 - f);
        B.flash.visible = f < 1; // (done, they are not drawn: each is a screen of nothing otherwise)
        B.ring.scale.setScalar(R * (0.5 + 3.4 * (1 - (1 - r) * (1 - r))));
        B.ring.material.opacity = 0.42 * Math.pow(1 - r, 1.6);
        B.ring.visible = r < 1;
        while (B.smoke < 7 && B.t > 0.12 + B.smoke * 0.07) { // (the smoke it leaves: dark, slow, going up)
          B.smoke++;
          const a2 = Math.random() * TAU, d = R * (0.2 + Math.random() * 0.7);
          pv.set(Math.cos(a2) * d, Math.sin(a2) * d * 0.7 + R * 0.2, -R * 0.3 * Math.random()).add(B.g.position);
          puff(pv, Math.cos(a2) * R * 0.5, R * (0.35 + Math.random() * 0.5), 0, R * 1.0, R * (2.0 + Math.random() * 0.7), 0.7 + Math.random() * 0.45, 0.34, 0x232a31);
        }
        lit += 8 * Math.exp(-B.t / 0.08) + 1.6 * (1 - a) * (1 - a);
        light.position.copy(B.g.position);
      }
      light.intensity = lit;
      if (muzzle.visible) {
        const k = (muzzle.userData.t += dt) / 0.09;
        muzzle.visible = k < 1;
        muzzle.material.opacity = (1 - k) * (1 - k);
      }
      for (const q of puffs) {
        if (!q.sp.visible) continue;
        q.t += dt;
        const k = q.t / q.life;
        if (k >= 1) { q.sp.visible = false; continue; }
        q.v.multiplyScalar(Math.exp(-1.8 * dt));
        q.sp.position.addScaledVector(q.v, dt);
        q.sp.scale.setScalar(q.r0 + (q.r1 - q.r0) * (1 - (1 - k) * (1 - k)));
        q.sp.material.opacity = q.a * Math.min(1, k / 0.08) * Math.pow(1 - k, 1.5);
        q.sp.material.rotation += q.turn * dt;
      }
      if (sparks.visible) {
        let any = false;
        const drag = Math.exp(-1.6 * dt);
        for (let i = 0; i < NS; i++) {
          const j = i * 3, o = i * 6;
          if (sAge[i] >= sLife[i]) { sCol.fill(0, o, o + 6); continue; }
          any = true;
          sAge[i] += dt;
          sV[j] *= drag; sV[j + 1] = sV[j + 1] * drag - sparkG9 * dt; sV[j + 2] *= drag;
          sP[j] += sV[j] * dt; sP[j + 1] += sV[j + 1] * dt; sP[j + 2] += sV[j + 2] * dt;
          const k = Math.max(0, 1 - sAge[i] / sLife[i]);
          sPos[o] = sP[j]; sPos[o + 1] = sP[j + 1]; sPos[o + 2] = sP[j + 2];
          sPos[o + 3] = sP[j] - sV[j] * 0.03; sPos[o + 4] = sP[j + 1] - sV[j + 1] * 0.03; sPos[o + 5] = sP[j + 2] - sV[j + 2] * 0.03;
          sCol[o] = 3.2 * k; sCol[o + 1] = 2.3 * k; sCol[o + 2] = 1.2 * k;
          sCol[o + 3] = 1.3 * k; sCol[o + 4] = 0.45 * k; sCol[o + 5] = 0.06 * k;
        }
        sparkG.attributes.position.needsUpdate = true;
        sparkG.attributes.color.needsUpdate = true;
        sparks.visible = any;
      }
    };
    return { rockets, puff, spark, boom, fire, step };
  };

  // Clicked four times running, it has had enough of being poked: up comes the hand on
  // the near side, palm to the visitor, the port opens, and it lets fly at the screen.
  // Three rockets, one after the other, straight at us: each leaves the palm small and
  // far off, with a flash and a puff, and comes on at the glass, turning, a flame behind
  // it and a line of smoke, growing all the way (they are flown in depth, toward the
  // camera, so it is the lens that makes them big), and bursts on it (see fx): fire,
  // smoke, sparks, its light on the guide, and the stage itself shaken. Then the port
  // shuts, the hand comes down, and a thumbs-up, no hard feelings. (Where it cannot be
  // done, a journey under way, the dock, a scene open, it dances as it always did.)
  //   open, charge, gap, shut  as for the case's (s);  fly: a rocket's way to the glass (s)
  //   near   how far short of the camera it bursts (world: the closer, the bigger)
  //   len    a rocket's length where it leaves the hand (px, at most);  r: the burst's
  //          size (screen heights);  boom: how long its fire lasts (s)
  const SALVO = { open: 0.5, charge: 0.18, gap: 0.22, fly: 0.62, near: 3, len: 52, r: 0.15, boom: 1.25, shut: 0.4 };
  const salvo = { st: null, t: 0, arm: 0, shots: [], next: 0, last: -9, w: 1, c: 0.5, shake: 0 };
  function startSalvo() {
    // (nor through the time tunnels, where it flies behind the cards)
    if (salvo.st || reduced || view.dock || !rigOK || trans || scrub.mid || delivBusy() || sceneOpen() || tun.active || maskHides || shared.uClipAll.value > 0.5 || shared.uDissolve.value > 0.01) return false; // (all that stepSalvo would stop it for at once)
    const i = pivot.rotation.y > 0.15 ? armR : armL; // (the hand on our side of it)
    if (i < 0 || !blast.ports[i]) return false;
    if (oneShot) { oneShot = false; fadeTo(baseName, 0.25); } // (whatever it was doing about the last click)
    if (!fx) { // (the port takes its time to open: what the rockets are drawn with is made ready meanwhile)
      fx = makeFx();
      renderer.compileAsync(scene, camera);
    }
    Object.assign(salvo, { st: 'open', t: 0, arm: i, shots: [], next: 0, last: -9, w: 1, c: 0.5 });
    markInput();
    return true;
  }
  // The core in its chest, every frame: a slow breath, brighter with the jets' thrust and
  // with whatever the palm is firing.
  function stepChest(dt) {
    if (!chest.ring) return;
    chest.flare = Math.max(0, chest.flare - dt * 2.5);
    const beat = 0.85 + 0.15 * Math.sin(time * 2.6), k = beat + 1.6 * chest.flare + 0.5 * Math.min(1, jet.thrust);
    const s = root.scale.x;
    chest.ring.emissiveIntensity = 1.35 * k;
    chest.mid.emissiveIntensity = 1.9 * k;
    chest.halo.opacity = 0.12 * beat + 0.5 * chest.flare;
    if (chest.arcs) chest.arcs.emissiveIntensity = 1.0 + 0.45 * Math.sin(time * 2.6) + 2.2 * chest.flare + 0.7 * Math.min(1, jet.thrust);
    // (it turns, faster the more is asked of it; its iris a little the other way)
    chest.rotor.rotation.z = (chest.rotor.rotation.z - dt * (0.55 + 3.2 * Math.min(1, jet.thrust) + 7 * chest.flare)) % TAU;
    chest.eye.rotation.z = (chest.eye.rotation.z + dt * (0.16 + 1.8 * chest.flare)) % TAU;
    // (its light on the plates round it: as far as the body is big, gone with the body)
    chest.light.distance = 2.2 * modelH * s;
    chest.light.intensity = 0.6 * k * s * s * (1 - shared.uDissolve.value);
  }
  const easeOut = (x) => 1 - (1 - x) * (1 - x);
  function stepSalvo(dt) {
    const Z = salvo;
    // what is in the air and what has burst, each on its own clock, and the shake a
    // burst gives the stage
    const R0 = SALVO.r * view.h * view.wpp * (SALVO.near / CAM_Z);
    if (fx) fx.step(dt, SALVO.boom);
    if (Z.shake > 0 || (canvas.style.translate && !ride.px)) {
      Z.shake = Math.max(0, Z.shake - dt);
      const k = Z.shake / 0.3, amp = 10 * k * k;
      canvas.style.translate = Z.shake > 0 ? `${(Math.sin(time * 91) * amp).toFixed(1)}px ${(Math.cos(time * 77) * amp).toFixed(1)}px` : '';
      ride.was = '';
    }
    if (!Z.st) return;
    Z.t += dt;
    const H = at.h * view.wpp;
    // Off on a journey (timed or scrolled), into a tunnel, to fetch the contact card, to
    // the dock, or a scene up over it: no more of it. What is in the air goes out, and
    // the port shuts from as far open as it had got.
    const hidden = tun.hidden || maskHides || shared.uClipAll.value > 0.5 || shared.uDissolve.value > 0.01;
    const off = !!trans || view.dock || sceneOpen() || scrub.mid || delivBusy() || tun.active || hidden;
    if (off && Z.st !== 'shut') {
      Z.shots.forEach((S, i) => { if (!S.hit) { S.hit = true; fx.rockets[i].g.visible = false; } });
      Z.w = Z.st === 'open' ? smooth(clamp01(Z.t / SALVO.open)) : 1;
      Z.c = Z.st === 'open' ? 0 : Z.st === 'charge' ? smooth(clamp01(Z.t / SALVO.charge)) : 0.5;
      Z.st = 'shut';
      Z.t = 0;
    }
    const fade = Z.st === 'shut' ? 1 - smooth(clamp01(Z.t / SALVO.shut)) : 1;
    const open = Z.st === 'open' ? smooth(clamp01(Z.t / SALVO.open)) : Z.st === 'shut' ? Z.w * fade : 1;
    const kick = Math.exp(-(Z.t - Z.last) / 0.07) * (Z.st === 'fire' ? 1 : 0);
    const charge = Z.st === 'open' ? 0 : Z.st === 'charge' ? smooth(clamp01(Z.t / SALVO.charge)) : Z.st === 'fire' ? 0.6 + 0.4 * kick : Z.c * fade;
    const P = palmOut(Z.arm, open, kick, bT.set(0, 0.05, 1).normalize(), charge); // (the palm to us)
    const px = P.x, py = P.y, pz = P.z;
    if (hidden) blast.ports[Z.arm].visible = false; // (its lights are not the body's to hide behind a card: gone with it)
    if (Z.st === 'open' && Z.t >= SALVO.open) { Z.st = 'charge'; Z.t = 0; sfx('jet-ignite', { gain: 0.5 }); }
    else if (Z.st === 'charge' && Z.t >= SALVO.charge) { Z.st = 'fire'; Z.t = 0; Z.next = 0; Z.w = 1; Z.c = 0.5; }
    else if (Z.st === 'shut' && Z.t >= SALVO.shut) {
      blastOff();
      Z.st = null;
      if (!off) react('thumbs');
      return;
    }
    if (Z.st === 'fire' && Z.shots.length < fx.rockets.length && Z.t >= Z.next) {
      // the next rocket: from the palm to a place on the glass, spread across it
      const n = Z.shots.length;
      const to = toWorld(view.w * (0.5 + (n - 1) * 0.23 + (Math.random() - 0.5) * 0.1), view.h * (0.36 + Math.random() * 0.26), CAM_Z - SALVO.near, new THREE.Vector3());
      Z.shots.push({ t: 0, from: new THREE.Vector3(px, py, pz), at: new THREE.Vector3(px, py, pz), to, hit: false, ph: Math.random() * TAU });
      Z.next = Z.t + SALVO.gap;
      Z.last = Z.t;
      if (!n) sfx('jet-burst', { gain: 0.5 });
      // (as it leaves: a flash at the palm, a puff of smoke, a few sparks)
      fx.fire(P, H * 0.5);
      fx.puff(P, (Math.random() - 0.5) * H * 0.2, H * 0.12, H * 0.2, H * 0.1, H * 0.34, 0.5, 0.3, 0xa9bccb);
      for (let i = 0; i < 6; i++) fx.spark(P, (Math.random() - 0.5) * H * 1.6, (Math.random() - 0.5) * H * 1.6, H * (0.4 + Math.random()), 0.15 + Math.random() * 0.2);
    }
    let flying = 0;
    Z.shots.forEach((S, i) => {
      const K = fx.rockets[i], g = K.g;
      if (S.hit) return;
      S.t += dt;
      // (how far along: so that its distance from the camera falls by the same share
      // every instant. Flown evenly it would hang small and far for most of its way and
      // be on the glass in a frame: this way it grows the whole way in)
      const u = clamp01(S.t / SALVO.fly), d0 = CAM_Z - S.from.z, d1 = CAM_Z - S.to.z, k = d0 - d1 > 1e-6 ? (d0 - d0 * Math.pow(d1 / d0, Math.pow(u, 1.15))) / (d0 - d1) : u;
      // (its way: straight for its place on the glass, with a turn of a screw to it that
      // dies out as it gets there; it points the way it is going)
      zN.subVectors(S.to, S.from).normalize();
      zA.crossVectors(zN, bY).normalize();
      zB.crossVectors(zN, zA);
      const L = Math.min(SALVO.len, at.h * 0.22) * view.wpp, wob = L * 0.55 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - u), ph = S.ph + S.t * 9;
      zP.copy(S.from).lerp(S.to, k).addScaledVector(zA, Math.cos(ph) * wob).addScaledVector(zB, Math.sin(ph) * wob);
      zD.subVectors(zP, S.at);
      const went = zD.length();
      if (went < 1e-6) zD.copy(zN);
      zD.normalize();
      const sc = L * (0.35 + 0.65 * smooth(clamp01(u / 0.18)));
      g.position.copy(zP);
      g.quaternion.setFromUnitVectors(bY, zD).multiply(zQ.setFromAxisAngle(bY, S.t * 11));
      g.scale.setScalar(sc);
      g.visible = true;
      const lick = 0.75 + 0.5 * Math.random(); // (the flame, never the same length twice)
      K.flame.scale.set(1, lick, 1);
      K.flame.position.y = -0.38 * (1 - lick);
      // (and its smoke, left where its tail has been since the last frame: a puff every
      // so far along its way, each over the last, so that it is a line and not a string of beads)
      const every = sc * 0.5, n = Math.min(4, Math.ceil(went / every));
      for (let j = 1; j <= n; j++) {
        zS.copy(S.at).lerp(zP, j / n).addScaledVector(zD, -0.55 * sc);
        fx.puff(zS, (Math.random() - 0.5) * sc * 0.4, (Math.random() - 0.3) * sc * 0.4, (Math.random() - 0.5) * sc * 0.4, sc * 0.5, sc * (0.9 + Math.random() * 0.45), 0.4 + Math.random() * 0.3, 0.17, 0xa9bccb);
      }
      S.at.copy(zP);
      if (u < 1) { flying++; return; }
      // on the glass: the burst, and the shake
      S.hit = true;
      g.visible = false;
      fx.boom(i, S.to, R0);
      Z.shake = 0.3;
      sfx(i ? 'salvo-burst' : 'stunt-impact', { gain: 0.7, rate: i ? 0.7 : 1 });
      setFace('surprised', 0.6);
    });
    if (Z.st === 'fire' && Z.shots.length === fx.rockets.length && !flying) { Z.st = 'shut'; Z.t = 0; }
  }
  const zN = new THREE.Vector3(), zA = new THREE.Vector3(), zB = new THREE.Vector3(), zP = new THREE.Vector3(), zD = new THREE.Vector3(), zS = new THREE.Vector3(), zQ = new THREE.Quaternion();

  // Its right hand, after the poses, and the X with it. The hand goes out to the X's rim
  // where it belongs on the card, as it comes up beside it; then the X goes where that
  // hand goes, held by its rim out at its side. Let go of up there, the X is a thing of
  // its own: it falls (drawn over to where it is to stand as it does), hits the card's
  // top edge, bounces, rocks and settles, stood on the edge against the guide's side,
  // leaning its way. The guide comes down beside it with that arm behind it, as far round
  // it from the far side as the arm is long: the arm is not drawn where the X is (uDisc)
  // nor the hand at its rim (uGrip), only the three fingers, posed one by one, hooked
  // over the rim onto the X's face. The X is the page's own button all along, moved,
  // never drawn here.
  const hTo = new THREE.Vector3(), hA = new THREE.Vector3(), hB = new THREE.Vector3(), hIn = new THREE.Vector3(), hPole = new THREE.Vector3();
  const armR = armSide.indexOf(Math.min(...armSide)); // (the model's own right)
  const XFALL = { g: 2600, pull: 50, drag: 11, bounce: 0.38, rock: 130, calm: 9 }; // px/s²; toward its spot (1/s², 1/s); kept of a bounce; its rocking (1/s², 1/s)
  // While that hand has the X it loses its shine (its colour kept): no metal glint, no
  // edge-glow, matte, as the metal lights up pale against the dark button; back once
  // it lets go.
  const MATTE = { metal: 0.1, rough: 0.9, rim: 0 };
  const matteX = { k: 0, mats: null };
  function perchHold(dt) {
    const Q = trans && trans.kind === 'case' ? trans.perch : null;
    perchGrip(Q, dt);
    const want = Q && Q.got ? 1 : 0;
    if (want === matteX.k) return;
    matteX.k = reduced ? want : matteX.k + (want - matteX.k) * damp(5, dt);
    if (Math.abs(want - matteX.k) < 0.002) matteX.k = want;
    // (that hand's skins, and what each had, to go back to)
    if (!matteX.mats) matteX.mats = [...meshes.filter((o) => o.isSkinnedMesh && o.material.userData.uArm.value === 1).map((o) => o.material), ...(visor.hands[armR] || [])].map((m) => ({ m, metal: m.metalness, rough: m.roughness, rim: m.userData.uRimK.value, coat: m.clearcoat, env: m.userData.uEnvK.value }));
    const k = matteX.k;
    for (const { m, metal, rough, rim, coat, env } of matteX.mats) {
      if (coat) m.clearcoat = coat * (1 - 0.94 * k);
      m.userData.uEnvK.value = env * (1 - 0.35 * k);
      m.metalness = metal + (MATTE.metal - metal) * k;
      m.roughness = rough + (MATTE.rough - rough) * k;
      m.userData.uRimK.value = rim + (MATTE.rim - rim) * k;
    }
  }
  function perchGrip(Q, dt) {
    if (Q) perchBlast(Q, dt);
    const G = Q && armR >= 0 && (Q.got || Q.reach >= 0.01) ? perchSpot() : null;
    if (!G) { shared.uDisc.value.z = 0; return; }
    const half = G.half, hp = Q.hp, arm = arms[armR], X = Q.X;
    const GRIP = 1.12; // (carrying it, its palm is just off the rim, the fingers on it)
    arm[0].getWorldPosition(kS);
    const [sx, sy] = toCanvas(kS);
    let masked = false;
    if (!Q.got) {
      toWorld(G.x + half * GRIP, G.y, kS.z, hTo);
      reach(arm, hTo, Q.reach);
      return;
    }
    // (a pixel at its shoulder's distance; that arm's length on the screen; and where it
    // carries the X: out at its side, as far below level as the climb has it, never so
    // high that the X leaves the screen)
    const wpp = (view.wpp * (CAM_Z - kS.z)) / CAM_Z, z0 = kS.z;
    const armLen = (arm[0].getWorldPosition(hA).distanceTo(arm[1].getWorldPosition(hB)) + hB.distanceTo(arm[2].getWorldPosition(hA))) / wpp;
    const rim = half * GRIP, R = Math.min(hp * PERCH.arm, armLen * 0.97);
    const cx = sx - R * Math.cos(Q.aim), cy = Math.max(sy + R * Math.sin(Q.aim), 2 * half + 6);
    if (!X.free) {
      // carried: hung from that hand by its rim. It hangs, and swings, behind what the
      // arm does (s: how far round below level; the page's X turns with it)
      for (let n = dt; n > 1e-6; n -= 1 / 240) {
        const h = Math.min(n, 1 / 240);
        X.sv += ((Q.hang - X.s) * PERCH.sway[0] - X.sv * PERCH.sway[1]) * h;
        X.s += X.sv * h;
      }
      // (the hand: from the rim in its place, to where the arm carries it)
      toWorld(G.x + rim + (cx - G.x - rim) * Q.take, G.y + (cy - G.y) * Q.take, z0, hTo);
      reach(arm, hTo, 1);
      const [px, py] = toCanvas(arm[2].getWorldPosition(hTo)); // (by where the hand really is)
      // (the hand near the top of the screen, a short window: the X hangs no higher from
      // it than keeps it all in view)
      const sMin = Math.asin(clamp((half + 4 - py) / rim, -1, 1));
      if (X.s < sMin) { X.s = sMin; X.sv = Math.max(0, X.sv); }
      const nx = G.x + (px - rim * Math.cos(X.s) - G.x) * Q.take, ny = G.y + (py + rim * Math.sin(X.s) - G.y) * Q.take;
      if (dt > 1e-4 && Q.take > 0.05) { // (how fast it goes: let go of, it goes on at that)
        X.vx += (clamp((nx - X.x) / dt, -900, 900) - X.vx) * damp(20, dt);
        X.vy += (clamp((ny - X.y) / dt, -900, 900) - X.vy) * damp(20, dt);
      }
      X.x = nx;
      X.y = ny;
      X.a = -X.s; // (held by its rim, it turns as it hangs)
      X.va = clamp(-X.sv, -14, 14); // (and let go of, goes on turning at that)
    } else {
      // on its own: down onto the edge, where it stands
      Q.let = Math.min(1, Q.let + dt / PERCH.letgo);
      const xf = Q.bx - hp * PERCH.side - half, yf = G.top - half + 1;
      if (!X.down && X.va === 0) X.va = -5; // (it tumbles a little as it goes)
      for (let n = dt; n > 1e-6; n -= 1 / 240) {
        const h = Math.min(n, 1 / 240);
        X.vy += XFALL.g * h;
        X.vx += ((xf - X.x) * XFALL.pull - X.vx * XFALL.drag) * h;
        X.x += X.vx * h;
        X.y += X.vy * h;
        if (X.y >= yf) {
          X.y = yf;
          if (X.vy > 70) {
            if (!X.down) sfx('card-tug', { gain: 0.6 });
            X.va += 0.012 * X.vy; // (it rocks with the knock)
            X.vy *= -XFALL.bounce;
          } else X.vy = 0;
          X.down = true;
        }
        X.va += ((PERCH.lean - X.a) * XFALL.rock - X.va * XFALL.calm) * h;
        X.a += X.va * h;
      }
      // The hand: behind it, at its rim, and the fingers over the rim. Where on the rim:
      // from the far side round toward the near one, the first place its arm is long
      // enough for (o: out from the X's middle there, on the screen).
      const palm = fingers.length ? fingers[Math.min(1, fingers.length - 1)][0].getWorldPosition(hA).distanceTo(fingers[Math.min(1, fingers.length - 1)][1].getWorldPosition(hB)) / wpp : half * 0.4;
      const L = armLen * 0.92; // (as far as it reaches, less a little)
      let ox = -1, oy = 0;
      for (let deg = 180; deg >= 30; deg -= 10) {
        ox = Math.cos((deg * Math.PI) / 180);
        oy = -Math.sin((deg * Math.PI) / 180);
        if (Math.hypot(X.x + (half - palm) * ox - sx, X.y + (half - palm) * oy - sy) <= L) break;
      }
      const rx = X.x + half * ox, ry = X.y + half * oy;
      // (its arm does not drop the carry at once: it eases out of it, on down to the X)
      if (Q.let < 1) {
        toWorld(cx, cy, z0, hTo);
        reach(arm, hTo, 1 - smooth(Q.let));
      }
      // (the wrist a palm's length in from the rim, behind the X; the elbow back, out of sight)
      toWorld(rx - (palm - 2) * ox, ry - (palm - 2) * oy, z0, hTo);
      reach(arm, hTo, Q.set, hPole.set(0, 0.15, -1).normalize());
      // The fingers: side by side along the rim, their knuckles at it; each comes
      // round the edge toward us and lies back over the X's face.
      hIn.set(-ox, oy, 0); // (in toward the X's middle, in the world: up is up there)
      fingers.forEach(([wrist, f1, f2, tip], i) => {
        const along = (i - (fingers.length - 1) / 2) * hp * 0.036;
        toWorld(rx + ox - along * oy, ry + oy + along * ox, z0, hTo);
        swing(wrist, f1, hTo, Q.set);
        const l1 = f1.getWorldPosition(hA).distanceTo(f2.getWorldPosition(hB));
        hTo.copy(hA).addScaledVector(hIn, l1 * 0.85).z += l1 * 0.55;
        swing(f1, f2, hTo, Q.set);
        if (!tip) return;
        const l2 = f2.getWorldPosition(hA).distanceTo(tip.getWorldPosition(hB));
        hTo.copy(hA).addScaledVector(hIn, l2).z += l2 * 0.1;
        swing(f2, tip, hTo, Q.set);
      });
      const pr = renderer.getPixelRatio(), m = smooth(clamp01(Q.set / 0.35)); // (the arm goes behind it as it comes down to it, not at once)
      shared.uDisc.value.set(X.x * pr, (view.h - X.y) * pr, half * pr * m);
      shared.uGrip.value.set(rx * pr, (view.h - ry) * pr, half * 0.8 * pr * m);
      masked = m > 0;
    }
    if (!masked) shared.uDisc.value.z = 0;
    const tr = `${(X.x - G.x).toFixed(1)}px ${(X.y - G.y).toFixed(1)}px`, ro = `${X.a.toFixed(3)}rad`;
    if (closeEl.style.translate !== tr) closeEl.style.translate = tr;
    if (closeEl.style.rotate !== ro) closeEl.style.rotate = ro;
  }

  // ---------------------------------------------------------------------------
  // Section awareness
  // ---------------------------------------------------------------------------
  let focusKey = null, focusItem = null;
  let pollAt = 0;
  function pollSection(now) {
    if (now < pollAt) return;
    pollAt = now + 250;
    if (section === 'historia') {
      const item = $('.tl-item.is-focus .tl-card') || $('.tl-item.is-focus');
      if (item && item !== focusKey) {
        // a new card in front: a nod (flying through the tunnels, the flight says it all)
        if (focusKey && !scrub.mid && !tunnelOn()) react('yes');
        focusKey = item;
      }
      focusTarget = item;
    } else if (section === 'projetos') {
      focusTarget = null;
    } else if (section === 'ai-governada') {
      // with each beat, what it shows there: it looks at the phase, the layer or the
      // level in focus, and gives each decision its nod (a thumbs-up at the table)
      const i = Math.round(orbitNow().b), beat = $$('.beat')[i];
      const item = i === 1 ? $('.phase.is-now') : i === 2 ? $('.layer.is-on') : i === 3 ? $('.level.is-now') : i === 4 ? $('#seat-ask') : null;
      const free = !scrub.mid && !trans && !view.dock;
      if (beat && beat !== focusKey) {
        if (focusKey && free) { if (i === 0 || i === 4) react(i ? 'thumbs' : 'wave'); }
        focusKey = beat;
      } else if (item && item !== focusItem && free && !reduced && (i === 1 || i === 3)) nod.v += 3.2;
      focusItem = item;
      focusTarget = item;
    } else if (section === 'contato') {
      focusTarget = document.activeElement && document.activeElement.closest && document.activeElement.closest('.terminal-form')
        ? document.activeElement
        : nodes.terminal;
    } else {
      focusTarget = $('#hero-title');
    }
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          if (SECTIONS[id] && id !== section && !scrubbing() && !jumping && !roaming()) {
            focusKey = null;
            travelTo(id);
          }
        });
      },
      { rootMargin: '-45% 0px -55% 0px' }
    );
    $$('main > section').forEach((sec) => io.observe(sec));
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------
  const markInput = () => { lastInput = performance.now(); wake(); };

  // The sound switch (sound.js): the headphones follow it. Where the page has no sound
  // to offer (html without .snd) there is no switch, and so no headphones.
  const soundNow = () => (doc.classList.contains('snd') && window.abissalAudio ? window.abissalAudio.state : null);
  document.addEventListener('abissal:sound', () => soundState(soundNow()));

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.has = true; pointer.at = performance.now();
    markInput();
  }, { passive: true });

  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (y !== scrub.lastY) scrub.dir = y > scrub.lastY ? 1 : -1;
    scrub.lastY = y;
    scrub.scrolledAt = performance.now();
    markInput();
  }, { passive: true });
  // Menu links smooth-scroll across sections: one direct journey to the destination
  // instead of passing through every section on the way.
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    const id = a ? a.getAttribute('href').slice(1) : '';
    // (any menu link stops a case show, without opening it: even the one to this section)
    if (a) endCase();
    // (a link to the section it is in scrolls within reach: the scrub handles that)
    if (view.dock && !view.full && !roaming() && !(window.abissalFlight && window.abissalFlight.tall) && id === 'ai-governada' && id !== section && !reduced && !doc.classList.contains('no-webgl')) startDockWarp();
    if (!SECTIONS[id] || reduced || view.dock || id === section || roaming()) return;
    jumping = true;
    scrub.leap = false;
    scrub.scrolledAt = performance.now();
    travelTo(id);
    scrub.on = false;
    // (to the orbit area the page jumps: it flies the jump, on the same clock)
    if (id === 'ai-governada' && trans && trans.kind === 'hop' && !doc.classList.contains('no-webgl')) {
      trans.warp = true;
      trans.dur = WARP.time;
      trans.ph = { T0: 0, L: 1, S: 1 };
      warpS.q = -1;
    }
  }, true);

  // Another seat picked at the table: it turns to the question, and nods to it.
  document.addEventListener('click', (e) => {
    if (section !== 'ai-governada' || view.dock || reduced || !(e.target.closest && e.target.closest('.seat'))) return;
    focusTarget = $('#seat-ask');
    glance.until = 0;
    pointer.at = -1e9; // (the pointer is on the seat: what it looks at is the question)
    react('yes');
  });

  // A click anywhere: a quick glance at it.
  window.addEventListener('pointerdown', (e) => {
    if (e.target === hit) return;
    const [x, y] = clientToCanvas(e.clientX, e.clientY);
    glance.x = x; glance.y = y; glance.until = performance.now() + 1400;
    markInput();
  }, { passive: true });

  // Clicking the guide itself: a reaction, rotating so it never feels canned.
  const REACTIONS = ['jump', 'wave', 'yes', 'thumbs'];
  let reactIdx = 0;
  const clicks = [];
  hit.addEventListener('click', () => {
    if (delivBusy()) return; // (busy bringing the contact card in)
    if (salvo.st) return; // (its hand is up: see stepSalvo)
    const now = performance.now();
    clicks.push(now);
    while (clicks.length && now - clicks[0] > 2500) clicks.shift();
    setFace('surprised', 1);
    puff();
    if (clicks.length >= 4) {
      // (poked four times running: it fires back at the screen, or dances where it can't)
      clicks.length = 0;
      if (!startSalvo()) react('dance');
    } else {
      react(REACTIONS[reactIdx++ % REACTIONS.length]);
    }
    markInput();
  });

  // Hero CTA and contact terminal hooks
  function pullCard() {
    if (grip.w > 0.3) { tug.v += 4.6; sfx('card-tug'); return; }
    // not holding it yet: still arriving, or waving hello. Cut the wave short so the
    // hands go to the card now, and pull as soon as they are on it.
    tugAsked = performance.now();
    if (section === 'contato' && oneShot && !sending()) { oneShot = false; fadeTo(baseName, 0.3); }
  }

  const welcomeBtn = $('#hero-welcome-btn');
  if (welcomeBtn) {
    welcomeBtn.addEventListener('click', () => { if (!cine.can()) react('thumbs'); });
    // (who he is, already, with the pointer on the way in to it)
    const over = (on) => () => { holo.over = on; };
    welcomeBtn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') over(true)(); });
    welcomeBtn.addEventListener('pointerleave', over(false));
    // (with the keyboard on it, a while: it may be left there)
    welcomeBtn.addEventListener('focus', () => { if (welcomeBtn.matches(':focus-visible') && !holo.want && performance.now() - cine.shut > 600) holo.until = performance.now() + 7000; });
    welcomeBtn.addEventListener('blur', () => { holo.until = 0; });
  }
  const out = $('#terminal-output');
  const form = $('#terminal-form');
  if (out && 'MutationObserver' in window) {
    new MutationObserver((records) => {
      // several lines can land in one go (status + hint), so read every added line
      let txt = '';
      for (const r of records) for (const n of r.addedNodes) txt += ' ' + n.textContent;
      // a form error: shake the head "no" (a failed send is told by result() instead)
      if (/ERROR/i.test(txt) && !sending()) {
        if (!reduced) shakeT = 0;
        setFace('sad', 1);
      }
      markInput();
    }).observe(out, { childList: true, subtree: true });
  }
  if (form) {
    // entering a field, the first one included: it pulls the card it holds, as if
    // it moved the cursor there itself
    let lastField = null;
    let pressed = -1e9; // (a field reached with the pointer, not the keyboard)
    form.addEventListener('pointerdown', () => { pressed = performance.now(); }, { passive: true });
    form.addEventListener('focusin', (e) => {
      // (the card not in its place yet: there now, where the field can be seen)
      deliverNow(e.target, performance.now() - pressed < 600);
      const field = e.target.matches('input, textarea') ? e.target : null;
      if (!reduced && field && field !== lastField) pullCard();
      if (field) lastField = field;
      markInput();
    });
    form.addEventListener('focusout', () => markInput());
    // every few keystrokes, a small nod: it is reading along
    let keys = 0;
    form.addEventListener('input', () => {
      if (reduced) return;
      if (++keys % 3 === 0) nod.v += 2.4;
      markInput();
    });
  }

  mqDock.addEventListener('change', () => { resize(); travelTo(section); });
  // (not while a phone's keyboard is up: app.js, setTyping, has it done after)
  window.addEventListener('resize', () => { if (!document.documentElement.classList.contains('is-typing')) resize(); });
  document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : wake()));

  // ---------------------------------------------------------------------------
  // Loop
  // ---------------------------------------------------------------------------
  // Its agents, once it has them (flight-relics.js says where each one is, and what at):
  // half its size, about it, leaning as it does; the jets as its own; an arm out, the outer
  // one, at what they shoot. With nothing to do, now and then one of them looks round at us.
  const mates = { list: null, asked: false, wait: 0, dis: { value: 1 }, e: new THREE.Euler(), q: new THREE.Quaternion(), p: new THREE.Vector3(), down: new THREE.Vector3(0, -1, 0) };
  const MATE = 0.52;
  function callMates() {
    if (mates.asked || !visor.mates) return;
    mates.asked = true;
    const t0 = Date.now();
    mates.list = visor.mates({ ...shared, uDissolve: mates.dis });
    for (const m of mates.list) { m.g.visible = false; m.g.scale.setScalar(MATE); root.add(m.g); }
    mates.cost = Date.now() - t0;
  }
  function stepMates(dt) {
    const G = gameOn() && window.abissalFlight ? window.abissalFlight.guide : null, L = G && G.mates;
    if (!L) return;
    const any = Math.max(L[0].k, L[1].k), seen = any > 0.02 && shared.uDissolve.value < 0.5 && !tun.hidden;
    if (seen) callMates(); else if (!mates.asked && roaming() && (mates.wait += dt) > 3) { if (window.requestIdleCallback) requestIdleCallback(callMates, { timeout: 4000 }); else callMates(); mates.wait = -1e9; } // (made ahead of time, in a quiet moment of the flight)
    if (!mates.list) return;
    mates.dis.value = 1 - smooth(clamp01(any * 1.25));
    const fly = clamp01(jr.tilt / TILT.fly), tiltA = jr.on ? jr.tilt * 0.62 : 0, dash = jet.dash, flick = 1 + 0.16 * Math.sin(time * 39) * Math.sin(time * 23 + 2);
    mates.list.forEach((m, i) => {
      const S = L[i], g = m.g;
      g.visible = seen;
      if (!seen) { m.next = time + 0.2 + 5 * i; m.till = 0; m.turn = 0; return; }
      // (a look at us: as it comes, and then every so often, on its own side)
      if (time > m.next) { m.till = time + 1.5; m.next = time + 9 + 6 * Math.random(); }
      const glad = time < m.till && !S.hot && dash < 0.1, want = glad ? -S.side * (Math.PI - 0.5) : S.hot ? -S.face : 0;
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
      for (let k = 0; k < n; k++) { m.turnV += (want - m.turn) * 58 * h; m.turnV *= 1 - 13 * h; m.turn += m.turnV * h; }
      const away = 0.5 + 0.5 * Math.cos(m.turn); // (its back to us: 1)
      const room = 1 + (G.gain && G.gain.on && G.gain.key !== 'agents' ? 1.2 * smooth(G.gain.k) : 0); // (room for what it is taking)
      g.position.set(S.x * room * modelH, (BODY_C + S.y) * modelH, S.z * modelH);
      g.rotation.set(tiltA * away - 0.12 * (1 - away) + 0.05 * Math.sin(time * 1.9 + i * 2.4), pivot.rotation.y + m.turn, -0.7 * (G.roll || 0) - clamp(S.vx * 0.16, -0.5, 0.5) + 0.05 * Math.sin(time * 1.3 + i * 1.7));
      g.scale.setScalar(MATE * (0.55 + 0.45 * smooth(clamp01(S.k))));
      if (visor.eyes[0]) { m.eyes.scale.y = visor.eyes[0].scale.y; m.eyes.position.y = visor.eyes[0].position.y; }
      m.glow.visible = m.eyes.visible = away < 0.8;
      // (the arms: hung, swept back as it goes; the outer one straight out at what it shoots at)
      m.up += ((S.hot ? 1 : 0) - m.up) * damp(S.hot ? 15 : 6, dt);
      m.arms.forEach((a, k) => {
        const side = k ? 1 : -1, mine = side === -S.arm; // (seen from behind: its left is on our left's other side)
        const up = mine ? smooth(clamp01(m.up)) : 0, sway = 0.07 * Math.sin(time * 2.1 + k * 1.9 + i);
        a.quaternion.setFromEuler(mates.e.set(0.28 + 0.55 * fly + 0.4 * dash + sway, 0, side * (0.34 + 0.12 * fly + sway)));
        if (up > 0) {
          // (ahead, whichever way the body leans, and out to its side, clear of it: thrown up by each shot)
          const lift = 0.62 + 0.5 * S.kick, t = g.rotation.x;
          mates.p.set(side * 1.15, lift * Math.cos(t) + 0.8 * Math.sin(t), 0.8 * Math.cos(t) - lift * Math.sin(t)).normalize();
          a.quaternion.slerp(mates.q.setFromUnitVectors(mates.down, mates.p), up);
        }
        if (mine) {
          m.spark.visible = S.kick > 0.04;
          if (m.spark.visible) m.spark.position.set(0, -0.25 * m.T, 0).applyQuaternion(a.quaternion).add(a.position).add(g.children[0].position);
        }
      });
      m.spark.material.opacity = 0.9 * S.kick;
      m.spark.scale.setScalar(m.T * (0.25 + 0.4 * S.kick));
      const J = clamp01(jet.thrust) * 0.95 + 0.4 + 0.9 * dash;
      m.fire.scale.set(1, J * flick * smooth(clamp01(S.k)), 1);
    });
    const K = mates.list[0].looks;
    if (K.has('Jet')) K.get('Jet').emissiveIntensity = jet.boots.hot.emissiveIntensity;
    K.get('Eye').emissiveIntensity = visor.mat.emissiveIntensity;
    K.get('Line').emissiveIntensity = 1.6 + 0.5 * Math.sin(time * 2.4) + 2 * Math.max(L[0].kick, L[1].kick);
  }

  // What the weather has made of it: the net of light in its armour, its wings, the armour it has
  // grown. Open while it flies; on the page it is all shut, and the light in its seams faint.
  const evo = { parts: null, wait: 0, age: [99, 99, 99], had: [false, false, false], net: 0, up: 2, zap: 0, flash: 0, scan: 0 };
  function stepEvo(dt) {
    const F = gameOn() && window.abissalFlight ? window.abissalFlight : null, G = F && F.guide.evo ? F.guide : null, E = G && G.evo;
    if (!E) return;
    const out = pilot.on && E.out && !tun.hidden && shared.uDissolve.value < 0.5, any = E.has[0] || E.has[1] || E.has[2];
    if (!evo.parts) {
      // (made while nothing happens, and shown to the renderer: no hitch when it is wanted)
      if (reduced || !rigOK || !visor.evolve || !(any || roaming())) return;
      if (E.i < 0 && !(any && out) && (evo.wait += dt) < 1.6) return;
      const t0 = Date.now();
      evo.parts = visor.evolve();
      const X = evo.parts, all = [X.wings.g, ...X.suit.meshes, X.arcs.m];
      for (const g of all) g.visible = true;
      renderer.compile(scene, camera);
      for (const g of all) g.visible = false;
      evo.cost = Date.now() - t0;
    }
    const now1 = E.i >= 0 ? E.t : -1;
    for (let i = 0; i < 3; i++) {
      // (how long it has had it: from the moment it was given; had from an earlier page, long since)
      if (E.has[i] && !evo.had[i]) evo.age[i] = E.i === i ? 0 : 99;
      evo.had[i] = E.has[i];
      if (E.has[i]) evo.age[i] += dt;
    }
    // the light going up it: with whatever it is given; of the storm, it stays
    const scan = now1 > E.HIT ? clamp01((now1 - E.HIT) / 1.5) : -1;
    evo.scan += ((scan >= 0 && scan < 1 ? 1 : 0) - evo.scan) * damp(scan >= 0 && scan < 1 ? 16 : 2.4, dt);
    evo.net += ((E.has[0] ? (pilot.on ? 1 : 0.34) : 0) - evo.net) * damp(E.off ? 60 : E.i === 0 ? 14 : 3, dt);
    evo.zap = Math.max(evo.zap * (1 - damp(4.5, dt)), G.zap || 0, E.i === 0 && now1 > E.HIT ? 1 - ramp1(now1 - E.HIT, 0.6, 2.2) : 0, now1 > 0.4 && now1 < E.HIT ? 0.55 * E.k : 0);
    evo.flash = Math.max(evo.flash * (1 - damp(10, dt)), pilot.on ? Math.min(1.2, G.sky || 0) : 0);
    const N = shared.uNeu.value;
    N.x = Math.max(evo.net, evo.scan);
    N.y = scan >= 0 && scan < 1 ? -0.08 + 1.4 * scan : 2;
    N.z = Math.max(evo.zap * 0.7, evo.scan * 0.4) + 0.25 * jet.dash;
    // (and with its core being loaded, whatever it has: all of it on its way there)
    if (nova.k > 0.01 || nova.flash > 0.02) { N.x = Math.max(N.x, 0.9 * smooth(nova.k * 1.5), nova.flash); N.z = Math.max(N.z, 0.7 * nova.k * nova.k, 0.8 * nova.flash); }
    N.w = 0.55 * evo.flash;
    rimLight.intensity += 7 * evo.flash;
    if (evo.flash > 0.02) rimLight.color.lerp(evo.pale, Math.min(0.8, evo.flash));
    // (and from each ring of the way through the gate, as it goes by: flight-gate.js)
    const glow = pilot.on ? G.glow || 0 : 0;
    if (glow > 0.02) { rimLight.intensity += 6 * glow; rimLight.color.lerp(evo.warm, Math.min(0.85, glow)); }
    if (nova.k + nova.flash > 0.02) { const q = Math.max(0.5 * nova.k, nova.flash); rimLight.intensity += 7 * q; rimLight.color.lerp(sun.teal, Math.min(0.9, 2 * q)); }
    stepStrip(dt, out ? G.strip : -1);
    const X = evo.parts, kick = G.aim ? G.aim.kick * (G.aim.k > 0.5 ? 1 : 0) : 0;
    const S = { G, time, dash: jet.dash, kick, fast: clamp01((G.thrust - 1.05) / 0.3) * clamp01(G.fly), H: modelH, off: !!E.off, zap: evo.zap, net: out ? Math.max(E.has[0] ? 1 : 0, now1 > 0.4 && now1 < E.HIT + 0.3 ? 0.8 : 0) : 0, on: 0, born: 0 };
    X.stepWings(dt, Object.assign(S, { on: E.has[1] && !tun.hidden && shared.uDissolve.value < 0.5 ? 1 : 0, born: evo.age[1], rest: out ? 0 : 1 }));
    X.stepSuit(dt, Object.assign(S, { on: E.has[2] && !tun.hidden && shared.uDissolve.value < 0.98 ? 1 : 0, born: evo.age[2], melt: shared.uDissolve.value, boots: jet.boots ? jet.boots.st.open : 0, lead: aimed.lead, thrust: aimed.thrust }));
    X.stepArcs(dt, S);
  }
  const ramp1 = (x, a, b) => smooth(clamp01((x - a) / (b - a)));
  // The ring that goes up it aboard the ship (flight.js, stepBay): in front of it and behind it,
  // and the sheet of light inside it, that shows where it is cut.
  const strip = { m: null, k: 0, at: 0 };
  function stepStrip(dt, go) {
    const on = go != null && go >= 0;
    strip.k += ((on ? 1 : 0) - strip.k) * damp(on ? 9 : 6, dt);
    if (on) strip.at = go;
    shared.uStrip.value.set(strip.k > 0.004 ? strip.k : 0, -0.03 + 1.10 * strip.at);
    if (strip.k < 0.004 && !strip.m) return;
    if (!strip.m) {
      const m = strip.m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `precision highp float;
          varying vec2 vP;
          uniform float uK, uT;
          void main() {
            float r = length(vP) * 1.12, a = atan(vP.y, vP.x), px = fwidth(r);
            if (r > 1.12) discard;
            float w = 0.010 + px, rim = exp(-pow((r - 0.92) / w, 2.0)), in1 = exp(-pow((r - 0.80) / (0.006 + px), 2.0)) * step(0.35, fract(a * 3.8197 + uT * 0.55));
            float glow = exp(-abs(r - 0.92) * 15.0), sheet = smoothstep(0.92, 0.30, r) * 0.10 + 0.10 * pow(0.5 + 0.5 * sin(r * 46.0 + uT * 11.0), 6.0) * smoothstep(0.9, 0.6, r);
            float run = 0.75 + 0.25 * sin(a * 2.0 - uT * 7.0);
            vec3 c = vec3(1.0, 0.84, 0.58) * rim * 1.9 * run + vec3(1.0, 0.50, 0.14) * (in1 * 0.8 + glow * 0.42 + sheet);
            gl_FragColor = vec4(c * uK, 0.0);
          }`,
        uniforms: { uK: { value: 0 }, uT: shared.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, premultipliedAlpha: true,
      }));
      m.frustumCulled = false;
      m.renderOrder = 4;
      tilt.add(m);
    }
    const o = strip.m, k = strip.k;
    o.visible = k > 0.004;
    // (opened as it lights, shut over its head)
    o.scale.setScalar(modelH * 0.56 * (0.55 + 0.45 * smooth(k)));
    o.position.set(0, shared.uStrip.value.y * modelH, 0);
    o.material.uniforms.uK.value = k;
  }
  evo.pale = new THREE.Color(0xbcd4ff);
  evo.warm = new THREE.Color(0xffa24a);

  // Shot at, in the last fight (flight.js says so: guide.blow), and what that does to it.
  const shot1 = { parts: null, n: 0, k: 0, dir: new THREE.Vector3(), back: new THREE.Vector3(), q: new THREE.Quaternion() };
  function stepHit(dt) {
    const F = gameOn() && window.abissalFlight ? window.abissalFlight : null, B = F && F.guide.blow;
    if (!B || (!B.on && !shot1.parts)) return;
    if (!shot1.parts) {
      // (made as the fight opens, and shown to the renderer: no hitch at the first shot)
      shot1.parts = makeHit({ root, H: modelH, occ: shared.uOcc.value, mark: shared.uBlow.value, low: view.dock });
      shot1.swirl = makeSwirl({ scene, low: view.dock });
      shot1.from = MODEL.palms.map((c) => bonesByName[bare(c[1])]).filter(Boolean);
      shot1.at = Array.from({ length: 4 }, () => new THREE.Vector3());
      shot1.run = new THREE.Vector3();
      shot1.parts.m.visible = shot1.swirl.m.visible = true;
      renderer.compile(scene, camera);
      shot1.parts.m.visible = shot1.swirl.m.visible = false;
      shot1.n = B.n;
    }
    shot1.q.copy(root.getWorldQuaternion(shot1.q)).invert();
    shot1.back.set(0, 0, 1).applyQuaternion(camera.quaternion).applyQuaternion(shot1.q);
    if (B.n !== shot1.n) {
      shot1.n = B.n;
      shot1.k = 1.1 + 0.5 * B.k;
      shared.uHurt.value.set(B.x, B.y, Math.max(B.z, 0.25), 0);
      shot1.dir.set(B.x, B.y, B.z).applyQuaternion(camera.quaternion).applyQuaternion(shot1.q);
      shot1.parts.blow(shot1.dir, shot1.back, B.k);
    }
    shot1.k = Math.max(0, shot1.k - dt / 0.42);
    // (while a mark of it is still hot the shader has it to do; after, nothing)
    shared.uHurt.value.w = Math.max(Math.min(1.2, shot1.k), shared.uBlow.value.some((M) => M.w >= 0) ? 0.02 : 0);
    shot1.parts.step(dt, B.on ? B.worn : 0, shot1.back);
    // (rolling over: what its hands and boots leave in the air)
    const w1 = Math.abs(F.guide.whirl || 0);
    if (w1 > 0.02 || shot1.swirl.m.visible) {
      const from = [...shot1.from, ...jet.nozzles];
      shot1.at.forEach((p, i) => { const o = from[i % from.length]; if (o) o.getWorldPosition(p); });
      tilt.getWorldQuaternion(shot1.q);
      const tall = modelH * root.getWorldScale(shot1.run).y;
      shot1.swirl.step(dt, w1, shot1.at, shot1.run.set(0, -4.6 * tall, 0).applyQuaternion(shot1.q), tall * 0.046);
    }
  }

  let raf = 0, running = false, last = 0, tick = 0, driven = -1e9;
  let begun = false; // (nothing is drawn before the guide comes in: see Go)
  function wake() {
    if (!begun || running || document.hidden || performance.now() - driven < 60) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(frame);
  }
  function sleep() {
    running = false;
    cancelAnimationFrame(raf);
  }

  function stepFrame(now) {
    const raw = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    if (raw > 0.002 && raw < 0.0105) {
      quality.hi = (quality.hi || 0) + 1;
      if (quality.hi > 16) quality.hzDt = Math.min(quality.hzDt || 0.0167, Math.max(0.004, raw));
    }
    // (held still with all the rest of it for the blow its core strikes: flight.js, burst)
    const slow = gameOn() && window.abissalFlight ? window.abissalFlight.guide.slow : 1, dt = Math.min(raw, 0.05) * dbg.timeScale * (slow || 1);

    if (quality.less) { quality.less = false; quality.dpr = quality.dpr > 1.5 ? 1.5 : 1.25; resize(); } // (before it is drawn, not after: that would leave it empty)
    const ease = gameOn() && window.abissalFlight && window.abissalFlight.ease || 0;
    if (ease !== quality.ease) { quality.ease = ease; fineness(); }
    update(dt, now);
    if (ease) { renderer.shadowMap.autoUpdate = false; if (++quality.cast > ease) { quality.cast = 0; renderer.shadowMap.needsUpdate = true; } } else renderer.shadowMap.autoUpdate = true;
    renderer.render(scene, camera);
    dirty = false;
    // (on a high-Hz monitor, step supersampling down sooner so VSync stays locked at 120–165+ fps)
    const slowDt = (quality.hzDt ? Math.max(0.011, quality.hzDt * 1.55) : 0.0235) * dbg.timeScale;
    if (!view.dock && quality.dpr > 1.25 && dt < 0.049 * dbg.timeScale) {
      quality.n++;
      if (dt > slowDt) quality.slow++;
      if (quality.n >= (quality.hzDt ? 140 : 90)) {
        if (quality.slow > (quality.hzDt ? 85 : 60)) quality.less = true;
        quality.n = quality.slow = 0;
      }
    }
  }

  function frame(now) {
    if (now - driven < 60) { running = false; raf = 0; return; }
    // After 20 s without input: half rate, like the sea (only when there is no space flight).
    if (!reduced && last && !gameOn() && !pilot.on && !roaming() && now - lastInput > 20000 && (tick++ & 1)) {
      raf = requestAnimationFrame(frame);
      return;
    }
    stepFrame(now);
    if (!reduced || trans || dirty) {
      raf = requestAnimationFrame(frame);
    } else {
      running = false;
    }
  }

  let floatW = 1;
  const sun = { k: 0, teal: new THREE.Color(0x63e6d2), gold: new THREE.Color(0xffa24a) };
  function update(dt, now) {
    time += dt;
    shared.uTime.value = time;
    const wasOn = jr.on;
    jr.on = false; // a journey (or the tunnels) claims the frame again below
    drag.k = 0;
    jr.jet = 0;
    jr.spin = jr.bank = 0;
    jr.tun = false;
    tun.drove = false;
    head.along = NaN;
    head.lo = 0;
    head.hi = 1;
    head.face = NaN;
    if (snap.t < 1) { snap.t = Math.min(1, snap.t + dt / 0.28); snap.k = smooth(snap.t); }

    // scroll velocity -> lean (the guide is dragged by the current)
    const sy = window.scrollY;
    const v = (sy - scrollY) / Math.max(dt, 1e-3);
    scrollD = sy - scrollY;
    scrollY = sy;
    scrollV += (v - scrollV) * damp(4, dt);
    scrollPace(now, scrollD);
    const leanT = reduced ? 0 : clamp(scrollV / 2600, -1, 1);
    lean += (leanT - lean) * damp(2.4, dt);

    pollSection(now);
    stepScrub(dt, now);
    stepRide(dt);
    stepPilot(dt);
    stepDeliver(dt); // (bringing the contact card in, it has the frame: no resting spring)

    if (!trans && !jr.on && tunnelOn()) stepTunnel(dt, now);
    if (!trans && !jr.on) {
      goal = anchorFor(section);
      if (reduced) {
        snapTo(goal);
      } else {
        // A soft spring with a little overshoot: it drifts to its spot and settles,
        // instead of sliding on rails.
        const stiff = 11, dampC = 2 * Math.sqrt(stiff) * 0.72;
        const h = Math.min(dt, 1 / 30);
        // At the contact card it goes no further than the spot where it holds the card.
        // A fast scroll carries the card up while the spring trails it, and on a tall
        // screen that left it well below the card (then overshooting on the way back).
        // So it never sinks below that spot (the card's corner takes it along) and,
        // reaching it from anywhere, it stops there instead of sailing past.
        const noPass = section === 'contato';
        for (let n = dt; n > 1e-6; n -= h) {
          const st = Math.min(h, n);
          const dx = goal.x - at.x, dy = goal.y - at.y;
          vel.x += (dx * stiff - vel.x * dampC) * st;
          vel.y += (dy * stiff - vel.y * dampC) * st;
          at.x += vel.x * st;
          at.y += vel.y * st;
          if (noPass) {
            if (dx * (goal.x - at.x) <= 0) { at.x = goal.x; vel.x = 0; }
            if (dy * (goal.y - at.y) <= 0 || at.y > goal.y) { at.y = goal.y; vel.y = 0; }
          }
        }
        const k = damp(2.6, dt);
        at.h += (goal.h - at.h) * k;
        at.yaw += wrapPi(goal.yaw - at.yaw) * (section === 'ai-governada' ? damp(5.5, dt) : k); // (it turns to go before it goes far)
      }
    }
    if (dockWarp.t >= 0) stepDockWarp(dt);
    stepTransit(dt);
    // (the stage is over a scene for the show alone: with any other scene open it is out
    // of the way again at once; with none, once the scene's way out has run, which it is
    // a layer of)
    if (stage.over && !(trans && trans.kind === 'case') && !cine.want && !cine.k && (sceneOpen() || !doc.classList.contains('vt'))) stageOver(false);
    if (!(trans && trans.kind === 'case')) stepSink(dt); // (the card it dented springs back)
    // (off the tunnels: portals and wake at rest, nothing behind the cards)
    if (tun.active && !tun.drove) leaveTunnel();
    tun.active = tun.drove;
    // A journey just handed back (lean, drift and the float return, the pin lets go):
    // blend from its last frame instead of jumping.
    if (wasOn && !jr.on && !reduced && (!view.dock || pilot.left)) snapRig();
    pilot.left = false;
    placeRoot();
    stepHeading(dt);
    stepHover(dt); // (at rest where it hovers: after the journeys have had the frame)
    stepCruise(dt); // (and flying from beat to beat out there)

    stepSky(dt);
    // in orbit the light behind it is the sun coming up, warmer as the scroll goes on
    const sunT = section === 'ai-governada' && !(jr.on && warpS.q >= 0 && warpS.q < WARP.out) ? 0.45 + 0.4 * clamp01(orbitNow().b / 4) : pilot.lit > 0.5 ? 0.85 : 0;
    sun.k += (sunT - sun.k) * (reduced ? 1 : damp(1.8, dt));
    rimLight.color.lerpColors(sun.teal, sun.gold, sun.k);
    rimLight.position.set(-4 + 8 * sun.k, 3, -6);
    if (pilot.lit > 0.001) rimLight.position.lerp(pilot.rim, pilot.lit); // (in the flight, the light is that sky's sun)
    rimLight.intensity = 3.4 + 1.8 * sun.k;

    // float, lean, turn toward what it looks at
    const cfg = SECTIONS[section] || SECTIONS.inicio;
    const floating = !reduced && (cfg.float || (section === 'inicio' && (view.dock || !rigOK))); // (the hero's stand is for the landing)
    // (the float eases out for a journey and back in after it; at a portal it bobs,
    // flying level it doesn't; hovering on its jets, the physics moves it instead)
    const floatT = floating && !hov.on && (!jr.on || jr.tun) && !(trans && trans.kind === 'hop') ? (jr.tun ? 1 - jr.fly : 1) : 0;
    floatW += (floatT - floatW) * (reduced ? 1 : damp(2.2, dt));
    // the scroll drives a journey, so no lean or drift into it
    // (nor out in orbit: there it leans to fly, see stepCruise, and is not dragged along)
    const calm = jr.on || (section === 'ai-governada' && hov.on) ? 0 : 1;
    // airborne: buffeted by the fall (and a little, flying through the tunnels)
    const air = jr.on ? jr.air : 0;
    // flying level: how much (the wind of it streams back past the body)
    const level = jr.on ? clamp01(jr.tilt / TILT.fly) : 0;
    // Adrift: layered slow sines (never quite repeating), a body that trails its own
    // motion like something pushed through water, and the scroll current on top.
    const hpx = Math.max(at.h, 1);
    const driftX = clamp(vel.x / (hpx * 3.2), -0.32, 0.32);
    const driftY = clamp(vel.y / (hpx * 4.5), -0.25, 0.25);
    const fw = floatW;
    pivot.position.set(
      fw * modelH * (0.035 * Math.sin(time * 0.37) + 0.018 * Math.sin(time * 0.83 + 1.3)) + air * modelH * 0.03 * Math.sin(time * 1.9),
      fw * (modelH * (0.04 + 0.028 * Math.sin(time * 1.05) + 0.016 * Math.sin(time * 0.47 + 2.1)) - lean * modelH * 0.06) + air * modelH * 0.025 * Math.sin(time * 2.7 + 1),
      fw * modelH * 0.03 * Math.sin(time * 0.29 + 0.7));
    // hovering: the body where the physics has it (see stepHover)
    if (hov.on) {
      pivot.position.x += hov.p[0] * modelH;
      pivot.position.y += (hov.p[1] - BODY_C) * modelH;
      pivot.position.z += hov.p[2] * modelH;
    }
    pivot.rotation.z = fw * (0.045 * Math.sin(time * 0.61) + 0.025 * Math.sin(time * 1.13 + 0.4))
      + calm * (floating ? driftX : driftX * 0.5)
      + air * (0.07 * Math.sin(time * 2.3) + 0.03 * Math.sin(time * 5.1 + 0.6))
      + tug.x * 0.25 * grip.w; // leans back with the jolt on the card
    pivot.rotation.x = calm * (lean * 0.3 + driftY) + fw * 0.03 * Math.sin(time * 0.53 + 1.7)
      + air * (0.05 + 0.04 * Math.sin(time * 1.6)) + (jr.on ? jr.pitch : 0);
    pivot.rotation.y = at.yaw * (1 - 2 * head.m) + look.yaw * 0.35 + fw * 0.06 * Math.sin(time * 0.31);
    if (dbg.yaw != null) pivot.rotation.y = dbg.yaw;
    const sq = jr.on ? jr.squash : 0;
    pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
    // (turning round in flight, it rises out of the level flight and lies down again)
    // (hovering, its axis where the physics has it)
    setTilt(jr.on ? jr.tilt - Math.max(0, jr.tilt - TILT.hover) * 0.85 * Math.sin(Math.PI * head.m) : hov.on ? hov.tilt + cruise.tilt : 0, jr.on ? jr.spin : 0, jr.on ? jr.bank : hov.on ? hov.bank + cruise.bank : 0);

    // Bones the current clip doesn't animate keep last frame's offsets: undo them first.
    for (const r of restPose) { r.bone.quaternion.copy(r.q); r.bone.position.copy(r.p); }
    if (!reduced) mixer.update(dt);
    else if (!mixer.time) mixer.update(0.5);
    for (const r of restPose) { r.q.copy(r.bone.quaternion); r.p.copy(r.bone.position); }
    model.updateMatrixWorld(true);
    stepGather(dt);
    applyRig();
    // (whatever the rest of it gives, its helmet is hard: it keeps its shape)
    if (headBone) { headBone.scale.set(1 / pivot.scale.x, 1 / pivot.scale.y, 1 / pivot.scale.z); headBone.updateMatrixWorld(true); }
    // The Running clip bounds high: keep most of each stride down on the card.
    const wRun = actions.run && actions.run.isRunning() ? actions.run.getEffectiveWeight() : 0;
    const stride = !jr.on && wRun > 0.01 && soles.length > 0;
    if (stride) {
      pivot.position.y -= (soleY() - footRest) * 0.75 * wRun;
      pivot.updateMatrixWorld(true);
    }
    aimHead(dt, now, Math.max(level, 0.85 * cruise.k));
    stepHolo(dt);
    stepCine(dt, now);
    stepRepel(dt);
    gripCard(dt);
    perchHold(dt);
    stepSalvo(dt);
    stepChest(dt);
    stepNova(dt);
    stepPulse(dt);
    maskTunnel();
    stepPhones(dt);
    stepShade();

    // face
    face.surprised = Math.max(0, face.surprised - dt * 1.2);
    face.sad = Math.max(0, face.sad - dt * 0.5);
    if (faceMesh) {
      const d = faceMesh.morphTargetDictionary;
      const inf = faceMesh.morphTargetInfluences;
      if (d[MODEL.face.surprised] !== undefined) inf[d[MODEL.face.surprised]] = face.surprised;
      if (d[MODEL.face.sad] !== undefined) inf[d[MODEL.face.sad]] = face.sad;
    }
    // (the same face on the helmet: its eyes open tall when startled, narrow and dim
    // when sad, and blink now and then)
    if (visor.mat) {
      // (no blink with reduced motion: the loop sleeps there, and would sleep on shut eyes)
      if (!reduced) {
        visor.blink -= dt;
        if (visor.blink < -0.13) visor.blink = 2.5 + Math.random() * 4;
      }
      const shut = !reduced && visor.blink < 0 ? Math.sin((-visor.blink / 0.13) * Math.PI) : 0;
      const k = clamp(1 + 0.45 * face.surprised - 0.5 * face.sad, 0.35, 1.5) * (1 - 0.92 * shut); // (wide with surprise, low when sad, shut in a blink: never taller than the visor)
      const own = 1 - smooth(clamp01(cine.k * 2.5)); // (shut, while the glass is a lens)
      for (const eye of visor.eyes) { eye.scale.y = Math.max(1e-3, k * own); eye.position.y = visor.y0 * (1 - k * own); eye.visible = own > 0.01; }
      visor.mat.emissiveIntensity = (1.7 + 1.2 * face.surprised) * (1 - 0.5 * face.sad);
      if (visor.glow) visor.glow.opacity = 0.26 * (0.8 + 0.5 * face.surprised) * (1 - 0.5 * face.sad) * (1 - 0.9 * shut) * own; // (its glow on the mask, out with the light)
    }

    shed(dt);
    stepPool(dt);
    stepJet(dt);
    stepMates(dt);
    stepEvo(dt);
    stepGain(dt);
    stepHit(dt);
    stepDust(dt);
    stepMotes(dt, Math.max(air, level), level);
    points.visible = !gameOn();
    if (points.visible) pGeo.attributes.position.needsUpdate = pGeo.attributes.aAlpha.needsUpdate = true;

    // the clickable area follows the body (lying along it, flying level; none while it
    // is behind a card)
    const visible = shared.uDissolve.value < 0.6 && !tun.hidden && !maskHides && !pilot.busy && ride.out * ride.k < 0.5; // (nor flying: the hand on the mouse is steering it)
    const w = at.h * (0.5 + 0.45 * level), hh = at.h * (0.95 - 0.55 * level);
    const off = view.dock ? canvas.getBoundingClientRect() : { left: 0, top: 0 };
    hit.style.transform = `translate(${(off.left + at.x - w / 2).toFixed(1)}px, ${(off.top + at.y - at.h * BODY_C - hh / 2).toFixed(1)}px)`;
    hit.style.width = `${w.toFixed(0)}px`;
    hit.style.height = `${hh.toFixed(0)}px`;
    hit.style.visibility = visible ? 'visible' : 'hidden';
    stepHeard(dt, off.left);
  }

  // ---------------------------------------------------------------------------
  // Go
  // ---------------------------------------------------------------------------
  // The sound gate first (sound.js): the guide comes in once the visitor has said with
  // sound or without, so its entrance is already heard (or already quiet), headphones on.
  if (window.abissalGate) await window.abissalGate;
  begun = true;
  const visibleSection = $$('main > section').find((s) => {
    const r = s.getBoundingClientRect();
    return r.top <= window.innerHeight * 0.45 && r.bottom > window.innerHeight * 0.45;
  });
  section = visibleSection && SECTIONS[visibleSection.id] ? visibleSection.id : 'inicio';
  resize();
  setBase((SECTIONS[section] || SECTIONS.inicio).base);
  soundState(soundNow(), true);
  doc.classList.add('has-avatar');
  shared.uDissolve.value = 0;
  goal = anchorFor(section);
  snapTo(goal);
  // Where the page flies, it comes in out of the deep, flown there like anywhere else
  // (flight.js: come), once it has been drawn: no first frame of it is waited for on the way.
  if (gameOn() && doc.classList.contains('is-coming')) requestAnimationFrame(() => requestAnimationFrame(() => { guide.ready = true; }));
  else if (!reduced) react((SECTIONS[section] || SECTIONS.inicio).greet);
  wake();

  // Debug/QA handle (harmless in production)
  window.__avatar = { dbg, renderer, mates, quality, get cruise() { return cruise; }, react, travelTo, get phones() { return { want: phones.want, k: phones.k, vis: phones.vis, shown: !!(phones.group && phones.group.visible), glow: phones.glow ? phones.glow.emissiveIntensity : 0, fx: phones.fx ? phones.fx.mode : null }; }, get section() { return section; }, get warp() { return { q: +warpS.q.toFixed(3), back: warpS.back }; }, get trans() { return trans; }, get grip() { return { w: grip.w, tug: tug.x }; }, get deliv() { return { st: deliv.st, x: Math.round(deliv.x), t: +deliv.t.toFixed(3) }; }, get scrub() { return { on: scrub.on, u: +scrub.u.toFixed(3), mid: scrub.mid, jumping, d: +shared.uDissolve.value.toFixed(2) }; }, get jr() { return { on: jr.on, p: +jr.lastP.toFixed(3), w: +jr.w.toFixed(2), pin: +jr.pin.toFixed(2), air: +jr.air.toFixed(2), hop: trans && trans.kind === 'hop' ? +(trans.t / trans.dur).toFixed(3) : null, at: [Math.round(at.x), Math.round(at.y), Math.round(at.h), +at.yaw.toFixed(2)] }; }, get head() { return { m: +head.m.toFixed(3), to: head.to, vx: Math.round(head.vx), yaw: +pivot.rotation.y.toFixed(2), tilt: +tilt.rotation.x.toFixed(2) }; }, get tun() { return { on: tun.active, g: +tun.g.toFixed(3), f: +storyF().toFixed(3), mask: !!tun.mask, carry: !!tun.carry, clip: shared.uClipAll.value, hidden: tun.hidden, tilt: +jr.tilt.toFixed(2), fly: +jr.fly.toFixed(2) }; }, get suit() { return visor.dbg; }, get hover() { return { on: hov.on, p: hov.p.map((x) => +x.toFixed(4)), v: hov.v.map((x) => +x.toFixed(3)), Tn: +hov.Tn.toFixed(3), tilt: +hov.tilt.toFixed(3), bank: +hov.bank.toFixed(3), lag: +hov.lag.toFixed(3), thrust: +jet.thrust.toFixed(3) }; }, get perch() { const Q = trans && trans.kind === 'case' ? trans.perch : null; return { st: Q ? Q.st : null, u: Q ? +Q.u.toFixed(2) : 0, hp: Q ? Math.round(Q.hp) : 0, seat: +perch.seat.toFixed(2), legs: perch.legs.map((L) => +L.a.toFixed(3)), over: stage.over, top: stage.top }; }, get heard() { return { v: +heard.v.toFixed(2), fast: heard.fast, lit: jet.lit }; } };
  return window.__avatar;
}

// -----------------------------------------------------------------------------
// Material: palette, teal fresnel rim, and the particle dissolve
// -----------------------------------------------------------------------------
function abyssalize(source, shared) {
  const m = source.clone();
  const look = MODEL.palette[source.name];
  if (look && m.color) {
    m.color.setHex(look.color);
    if (m.emissive) {
      m.emissive.setHex(look.emissive || 0x000000);
      m.emissiveIntensity = look.glow || 1;
    }
    if ('metalness' in m) { m.metalness = look.metal ?? 0.2; m.roughness = look.rough ?? 0.5; }
  }
  m.userData.uClip = { value: 0 }; // 1 = this part can pass behind the contact card
  m.userData.uArm = { value: 0 }; // 1 = this part can pass behind an open case's X...
  m.userData.uFing = { value: [-1, -1, -1, -1, -1, -1] }; // ...all but what these bones of its skeleton move: the fingers
  m.userData.uRimK = { value: look && look.rim != null ? look.rim : 1 }; // how much of the teal edge-glow this look takes
  m.userData.uEnvK = { value: (look && look.env) || 1 }; // how much of the place round it this look mirrors
  m.userData.uEnvTop = { value: 1e3 }; // ...and the most of it that ever shows
  m.userData.uNeuK = { value: (look && look.neu) || 0 }; // how much of the net of light is in this look (2: all through it, not only along its edges)
  m.userData.uAsF = { value: 0 }; // 1 = all of this part is a finger (see uFing)
  const wear = (look && look.wear) || [0xffffff, 0];
  m.userData.uWear = { value: new THREE.Color(wear[0]) }; // the bare metal under its paint...
  m.userData.uWearK = { value: wear[1] }; // ...and how much of it shows on its edges
  m.userData.uSkip = { value: new THREE.Vector2(-1, -1) }; // two bones of its skeleton whose part of the mesh is not drawn (none: -1)
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.uniforms.uClip = m.userData.uClip;
    sh.uniforms.uArm = m.userData.uArm;
    sh.uniforms.uFing = m.userData.uFing;
    sh.uniforms.uRimK = m.userData.uRimK;
    sh.uniforms.uSkip = m.userData.uSkip;
    for (const k of ['uEnvK', 'uEnvTop', 'uAsF', 'uWear', 'uWearK', 'uNeuK']) sh.uniforms[k] = m.userData[k];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aWear;\nvarying float vWear;\nvarying vec3 vObj;\nvarying vec3 vDPos;\nvarying float vFing;\nvarying float vSkip;\nuniform mat4 uInvRoot;\nuniform float uFing[6];\nuniform vec2 uSkip;\nuniform float uAsF;')
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
        vDPos = (uInvRoot * modelMatrix * vec4(transformed, 1.0)).xyz;
        vFing = uAsF;
        vSkip = 0.0;
        vWear = aWear;
        vObj = position;
        #ifdef USE_SKINNING
        for (int i = 0; i < 6; i++) vFing += dot(skinWeight, vec4(lessThan(abs(skinIndex - uFing[i]), vec4(0.5))));
        vSkip = dot(skinWeight, vec4(lessThan(abs(skinIndex - uSkip.x), vec4(0.5)))) + dot(skinWeight, vec4(lessThan(abs(skinIndex - uSkip.y), vec4(0.5))));
        #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vDPos;
        varying float vFing;
        varying float vSkip;
        varying float vWear;
        varying vec3 vObj;
        uniform float uEnvK; uniform float uEnvTop; uniform vec3 uWear; uniform float uWearK;
        uniform vec4 uNeu; uniform float uNeuK; uniform vec2 uStrip; uniform vec4 uGain; uniform float uGainK; uniform vec4 uBlow[3]; uniform vec4 uHurt;
        uniform vec4 uOcc[${N_OCC}];
        uniform float uDissolve; uniform float uTime; uniform float uNoiseScale; uniform float uHeight;
        uniform vec3 uRim; uniform vec3 uEdge; uniform float uRimK;
        uniform float uClip; uniform float uClipAll; uniform float uCardOn; uniform float uCardHook; uniform vec4 uCardRect; uniform vec4 uAllRect;
        uniform float uArm; uniform vec3 uDisc; uniform vec3 uGrip;
        float aHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float aNoise(vec3 x) {
          vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(aHash(i), aHash(i + vec3(1,0,0)), f.x), mix(aHash(i + vec3(0,1,0)), aHash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(aHash(i + vec3(0,0,1)), aHash(i + vec3(1,0,1)), f.x), mix(aHash(i + vec3(0,1,1)), aHash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float aEdge = 0.0;
        // The body's own shade. Out here all its light is what it mirrors, and that light
        // would reach in under the chin and between the legs as if nothing were in the way:
        // so the body is also a handful of balls, and each place on it asks of each ball how
        // much of its sky it takes up (x), and whether it stands in the way of what that
        // place mirrors (y).
        vec2 aShade(vec3 p, vec3 n, vec3 r, float rough) {
          float open = 1.0;
          float clear = 1.0;
          for (int i = 0; i < ${N_OCC}; i++) {
            vec3 d = uOcc[i].xyz - p;
            float R = uOcc[i].w;
            float l = length(d);
            float h = max(l / R, 1.0);
            float nl = dot(n, d) / l;
            // (a place on the ball itself faces away from its middle: not shaded by it)
            float up = clamp(nl * 0.75 + 0.25, 0.0, 1.0);
            open *= 1.0 - min(0.92, up / (h * h));
            float t = dot(d, r);
            float miss = sqrt(max(0.0, l * l - t * t)) / R;
            float soft = 0.16 + rough * 0.7;
            clear *= 1.0 - (1.0 - smoothstep(1.0 - soft, 1.0 + soft, miss)) * smoothstep(0.0, 0.35, t / l) * smoothstep(-0.35, 0.05, nl);
          }
          return vec2(open, clear);
        }`
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        if (vSkip > 0.5) discard;
        if (uClip * uCardOn > 0.5 && !(uCardHook > 0.5 && vFing > 0.5) && gl_FragCoord.x > uCardRect.x && gl_FragCoord.x < uCardRect.z
            && gl_FragCoord.y > uCardRect.y && gl_FragCoord.y < uCardRect.w) discard;
        if (uArm > 0.5 && uDisc.z > 0.0 && vFing < 0.5
            && (distance(gl_FragCoord.xy, uDisc.xy) < uDisc.z || distance(gl_FragCoord.xy, uGrip.xy) < uGrip.z)) discard;
        if (uClipAll > 0.5) {
          bool aIn = gl_FragCoord.x > uAllRect.x && gl_FragCoord.x < uAllRect.z && gl_FragCoord.y > uAllRect.y && gl_FragCoord.y < uAllRect.w;
          if (aIn) discard;
        }
        if (uDissolve > 0.001) {
          vec3 q = vDPos * uNoiseScale;
          float n = 0.65 * (aNoise(q) * 0.65 + aNoise(q * 2.3 + 7.1) * 0.35) + 0.35 * clamp(vDPos.y / uHeight, 0.0, 1.0);
          float cut = uDissolve * 1.12 - 0.06;
          if (n < cut) discard;
          aEdge = 1.0 - smoothstep(0.0, 0.07, n - cut);
        }`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        #ifdef STANDARD
        {
          // Handled metal: its polish is not even (faint, broad), there is a grain in it,
          // and along its edges the paint has worn to the metal, in places.
          vec3 q = vObj * uNoiseScale;
          float far = clamp(fwidth(q.x) + fwidth(q.y) + fwidth(q.z), 0.0, 1.0);
          float hand = aNoise(q * 1.7) * 0.6 + aNoise(q * 4.3 + 3.7) * 0.4;
          float grain = (aNoise(q * 34.0) - 0.5) * (1.0 - smoothstep(0.02, 0.07, far));
          roughnessFactor = clamp(roughnessFactor * (0.94 + 0.12 * hand) + grain * 0.03, 0.05, 1.0);
          float chip = smoothstep(0.34, 0.72, aNoise(q * 6.1 + 1.3) * 0.62 + aNoise(q * 17.0) * 0.38);
          float worn = vWear * uWearK * (0.30 + 0.70 * chip);
          diffuseColor.rgb = mix(diffuseColor.rgb, uWear, worn);
          roughnessFactor = mix(roughnessFactor, 0.24, worn);
        }
        #endif`
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        #ifdef STANDARD
        {
          vec3 R = reflect(-geometryViewDir, geometryNormal);
          vec2 sh = aShade(vDPos, geometryNormal, R, roughnessFactor);
          float dim = mix(sh.x, 1.0, 0.12);
          reflectedLight.indirectDiffuse *= dim;
          reflectedLight.directDiffuse *= mix(dim, 1.0, 0.45);
          // (what stands in the way is the suit itself: its own dark teal is mirrored there)
          float spec = mix(0.16, 1.0, sh.y) * mix(dim, 1.0, 0.35);
          reflectedLight.indirectSpecular = min(reflectedLight.indirectSpecular * spec * uEnvK, vec3(uEnvTop));
          #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect = min(clearcoatSpecularIndirect * spec * uEnvK, vec3(uEnvTop));
          #endif
          if (uHurt.w > 0.05) {
            // (lit red, it mirrors less of its own light: teal and red together would only be grey)
            float off = 1.0 - 0.80 * min(uHurt.w, 1.0) * min(uHurt.w, 1.0);
            reflectedLight.indirectSpecular *= vec3(1.0, off, off);
            reflectedLight.directSpecular *= vec3(1.0, off, off);
            #ifdef USE_CLEARCOAT
            clearcoatSpecularIndirect *= vec3(1.0, off, off);
            clearcoatSpecularDirect *= vec3(1.0, off, off);
            #endif
          }
        }
        #endif`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        #define RIM_STRENGTH ${RIM_STRENGTH}
        float aRim = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.6);
        totalEmissiveRadiance += uRim * aRim * RIM_STRENGTH * uRimK + uEdge * aEdge * 1.6;
        #ifdef STANDARD
        if (uHurt.w > 0.003) {
          // Shot at: its edges, on that side, are lit by it; and where it landed the plate is burnt
          // through, bright at first, a crack or two running out from there, and cools down slowly.
          float lit = saturate(dot(normalize(normal), uHurt.xyz));
          float flash1 = min(uHurt.w, 1.0) * min(uHurt.w, 1.0);
          totalEmissiveRadiance += vec3(1.0, 0.09, 0.07) * flash1 * (0.16 * lit * lit + 1.1 * aRim * (0.35 + 0.65 * lit));
          for (int i = 0; i < 3; i++) {
            float t = uBlow[i].w;
            if (t < 0.0) continue;
            float d = distance(vDPos, uBlow[i].xyz) / uHeight;
            if (d > 0.34) continue;
            float n = aNoise(vDPos * uNoiseScale * 5.0), cool = exp(-t * 1.7);
            float e = d + (n - 0.5) * 0.030;
            float crack = 1.0 - smoothstep(0.006, 0.030, abs(aNoise(vDPos * uNoiseScale * 2.6 + 3.0) - 0.5));
            float hole = smoothstep(0.050, 0.018, e), lip = exp(-pow((e - 0.040) * 70.0, 2.0)), run = exp(-pow((d - t * 1.1) * 26.0, 2.0)) * exp(-t * 5.0);
            totalEmissiveRadiance *= 1.0 - 0.85 * hole * smoothstep(0.0, 0.5, t);
            diffuseColor.rgb *= 1.0 - 0.75 * smoothstep(0.095, 0.035, e) * smoothstep(3.0, 2.0, t);
            totalEmissiveRadiance += (mix(vec3(1.0, 0.14, 0.03), vec3(1.0, 0.72, 0.40), cool) * (lip * 2.6 + hole * 2.2 * exp(-t * 3.2) + crack * smoothstep(0.14, 0.03, d) * 1.3) * cool + vec3(1.0, 0.30, 0.16) * run * 0.9) * smoothstep(3.0, 2.2, t);
          }
        }
        if (uGainK > 0.003) {
          // Something new on it, and all of it knows: a wave from there, out over every plate, along
          // their edges first; behind it the paths it took cool down.
          float d = distance(vDPos, uGain.xyz) / uHeight, w = d - uGain.w;
          float front = exp(-pow(w * 24.0, 2.0)), wake = smoothstep(0.02, -0.02, w) * exp(w * 5.5);
          vec3 q = vDPos * uNoiseScale * 0.9;
          float path = smoothstep(0.075, 0.0, abs(aNoise(q * 1.15 + 5.0) - 0.5));
          totalEmissiveRadiance += uGainK * (vec3(0.62, 1.0, 0.93) * front * (0.30 + 1.5 * vWear + 0.8 * aRim) + vec3(0.12, 0.90, 0.74) * wake * (0.95 * vWear + 0.55 * path + 0.30 * aRim));
        }
        if (uStrip.x > 0.003) {
          // (lit by it all round as it goes by; under it, the seams cool down again)
          float gone = uStrip.y - vDPos.y / uHeight;
          float line = exp(-gone * gone * 5200.0), wash = exp(-gone * gone * 130.0), cool = step(0.0, gone) * exp(-gone * 6.5);
          totalEmissiveRadiance += (vec3(1.0, 0.80, 0.50) * 3.4 * line + vec3(1.0, 0.46, 0.12) * (0.34 * wash + cool * (0.03 + 0.9 * vWear))) * uStrip.x;
        }
        if (uNeuK > 0.0 && uNeu.x + uNeu.w > 0.003) {
          // The net of light in it: along the edges of its plates, and all through the dark
          // between them as the threads of a nerve; on both, thoughts on their way up it.
          float ny = vDPos.y / uHeight;
          vec3 nq = vDPos * uNoiseScale;
          float up = 1.0 - smoothstep(uNeu.y - 0.05, uNeu.y, ny + 0.05 * (aNoise(nq * 1.4) - 0.5));
          float front = exp(-pow((ny - uNeu.y) * 15.0, 2.0)) * step(uNeu.y, 1.2);
          float path = 0.6 * aNoise(nq * 0.9 + 4.0);
          float think = pow(0.5 + 0.5 * sin((ny + path) * 21.0 - uTime * 5.2), 9.0) + 0.7 * pow(0.5 + 0.5 * sin((ny - path) * 13.0 + uTime * 3.4), 12.0);
          float a1 = abs(aNoise(vObj * uNoiseScale * 1.9 + 2.0) - 0.5), a2 = abs(aNoise(vObj * uNoiseScale * 2.6 + 9.0) - 0.5);
          float thread = 1.0 - smoothstep(0.012, 0.075, min(a1, a2));
          // (under the metal itself, only where a thought is passing: fine as a hair)
          float hair = 1.0 - smoothstep(0.004, 0.020, min(a1, a2));
          float where = uNeuK > 1.5 ? 0.05 + 0.80 * thread : vWear * uNeuK + hair * uNeuK * 0.75 * smoothstep(0.10, 0.75, think);
          vec3 glow1 = mix(vec3(0.10, 0.80, 0.66), vec3(0.72, 1.0, 0.95), clamp(think, 0.0, 1.0));
          totalEmissiveRadiance += glow1 * where * (up * (0.20 + 1.9 * think + 1.4 * uNeu.z) + 3.0 * front) * uNeu.x;
          totalEmissiveRadiance += vec3(0.55, 0.72, 1.0) * uNeu.w * (0.06 + 0.8 * vWear + 0.9 * aRim) * min(uNeuK, 1.0);
        }
        #endif`
      );
  };
  m.customProgramCacheKey = () => 'abyssal-avatar';
  return m;
}
