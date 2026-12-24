/**
 * Leonardo de Oliveira · Abissal
 * engine.js: the particle sea behind the page, in plain WebGL (no libraries).
 *
 * One point cloud morphs between every scene of the site, entirely on the GPU:
 *   field (hero) -> the Way (story) -> code rain (projects) -> orbit (AI
 *   Governada) -> neural net (contact), plus the detail grid (project video), the
 *   welcome vortex (intro video) and the intro burst. Into the orbit there is a jump:
 *   streaks of light (warp), and past it a planet with the sun coming up behind it.
 *
 * All of it hangs in one sky, the same from the first screen to the last: a galaxy and
 * its clouds (painted once into a texture), stars by their own colours, and two
 * constellations. Over the hero, the Conductor: a person holding up an amber star, the
 * decision, with the agents' stars joined to it; the planet is under it by night, with
 * an aurora on its edge. Over the timeline, the Way: two strands winding round the cards,
 * an amber star for each stage, and a dial of the years lived in it. The CPU only sends a handful of uniforms per frame: time, eased scene
 * weights, the camera and the pointer. Nothing is uploaded per particle.
 *
 * Where the page flies through its own 3D space (flight.js), that is the sky, and the
 * planets in it are real ones: this draws only its figures of light (particles, the Way,
 * the constellation, the jump's streaks), over that picture and in its context (opts.gl).
 *
 * Colour language: teal light = agents, amber = human decisions.
 */
(function () {
  'use strict';

  const TAU = Math.PI * 2;

  // ---------------------------------------------------------------------------
  // Shaders
  // ---------------------------------------------------------------------------
  // The Way: the timeline as one figure. Two strands wind down through the years, round the
  // cards and in the very space the page lays them out in (CSS pixels: x right, y down, z to
  // the viewer, a perspective of 2000px: .story-stage and placeStory in app.js), so it turns
  // and climbs with them as one thing. It comes out of a point before the first stage, and
  // opens past the last one, toward what has not been lived yet.
  const HELIX = `
uniform vec4 uStory; // stage in front (0.., between two while it turns), radius, rise a stage, turn a stage
uniform vec4 uYears; // years lived in the stage in front: from, to; how bright; the last stage
uniform vec3 uSee;   // the view, in CSS pixels; how far the stage has slid down it
uniform vec2 uLook;  // how far it is turned, about the card in front: yaw, pitch (app.js: stepDepth)
const float LEAD = 1.02;   // each stage's star stands this far round from its card: out on its right
const float LIFT = 64.0;   // and this much above its middle
const float RUNGS = 9.0;   // rungs a stage

float ends(float u) { return smoothstep(-2.25, -1.5, u) * smoothstep(uYears.w + 2.6, uYears.w + 1.2, u); }
float ahead(float u) { return smoothstep(0.02, 0.35, u - uStory.x); }
float front(vec3 p) { return clamp(p.z / uStory.y * 0.5 + 0.5, 0.0, 1.0); }
float rungLen(float id) { return 0.10 + 0.30 * fract(id * 0.618034); }
vec3 strand(float u, float side) {
  float w = u - uStory.x;
  float a = w * uStory.w + LEAD + side * 3.14159265;
  float r = uStory.y * (1.0 + 0.07 * sin(u * 6.2831853));
  r *= smoothstep(-2.6, -0.4, u) * (1.0 + 0.45 * smoothstep(uYears.w + 0.2, uYears.w + 2.4, u));
  return vec3(sin(a) * r, w * uStory.z - LIFT, cos(a) * r);
}
vec2 onto(vec3 p) {
  p.z -= 360.0;
  vec2 c = cos(uLook), s = sin(uLook);
  p.xz = vec2(p.x * c.x + p.z * s.x, p.z * c.x - p.x * s.x);
  p.yz = vec2(p.y * c.y - p.z * s.y, p.y * s.y + p.z * c.y);
  p.z += 360.0;
  return p.xy * (2000.0 / (2000.0 - p.z)) + vec2(0.0, uSee.z);
}
`;

  const PARTICLE_VS = `
precision highp float;
${HELIX}
attribute vec3 aField;    // hero field position (also drives rain columns and grid lines)
attribute vec3 aNode;     // neural net: start of the synapse (or the node itself)
attribute vec3 aNodeEnd;  // neural net: end of the synapse
attribute vec4 aData;     // x rand, y type (0..1 strands, 2..5 ribs, 6 vertebrae), z node phase, w core (0 dust, .5 synapse, 1 node)

uniform mat4 uProj;
uniform mat4 uView;
uniform float uTime;
uniform float uMorph;
uniform mediump float uMatrix; // shared with the fragment shader, so same precision
uniform float uNeural;
uniform float uGrid;
uniform float uWelcome;
uniform float uLoader;
uniform float uLoad;
uniform float uPulse;
uniform vec3 uPulseOrigin;
uniform vec2 uCursor;
uniform float uPx;
uniform float uTide;
uniform vec4 uHalo;       // xy centre, zw half extents (world units)
uniform float uHaloZ;
uniform vec3 uHaloCursor;
uniform float uOrbit;     // weight of the orbit formations
uniform float uBeat;      // which of them (0..4, fractions are partway between two)
uniform float uPhase;     // AI-DLC: the phase in focus (0 conception .. 2 operation)
uniform float uLayer;     // platform: the layer in focus (0 foundation .. 4 experience)
uniform float uRoad;      // maturity: how far up its road (0..1)
uniform float uDust;      // over the hero they are dust in front of the stars: finer, fainter
uniform vec3 uStage;      // half width of the view at z = 0, where the formations stand (x), how bright

varying vec3 vColor;
varying float vAlpha;
varying float vWord;

const float FIELD_H = 17.0;
const float PI = 3.14159265;
const float TAU = 6.2831853;

const vec3 TEAL  = vec3(0.388, 0.902, 0.824);
const vec3 SEA   = vec3(0.176, 0.553, 0.643);
const vec3 DEEP  = vec3(0.030, 0.090, 0.180);
const vec3 AMBER = vec3(1.000, 0.702, 0.361);
const vec3 FOAM  = vec3(0.914, 0.945, 0.969);
const vec3 MIST  = vec3(0.576, 0.631, 0.710);

vec3 rotY(vec3 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
}

vec3 rotX(vec3 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
}

// Maturity as a road: the height of its path, a step up at each level (app.js and
// avatar-scene.js lay the cards and the guide along the same line).
float roadY(float t) {
  return -1.95 + 1.35 * (smoothstep(0.19, 0.31, t) + smoothstep(0.44, 0.56, t) + smoothstep(0.69, 0.81, t));
}

// The five formations of the orbit area. id: which; out: where a particle goes, its
// colour, its brightness and its size.
void orbitShape(float id, float r, out vec3 p, out vec3 c, out float a, out float s) {
  float u = aField.x / 30.0 + 0.5;
  float q1 = fract(r * 57.31);
  float q2 = fract(r * 113.7);
  float q3 = fract(r * 311.9);
  float cx = uStage.x * uStage.y;
  float tw = 0.6 + 0.4 * sin(uTime * (0.8 + q3 * 1.6) + r * 80.0);
  c = mix(TEAL, SEA * 1.4, q2);
  s = 1.0;
  a = 0.8;
  if (id < 0.5) {
    // agents in orbit: three tilted rings round the guide, and far traffic
    float ring = floor(q1 * 4.0);
    float ang = u * TAU + uTime * (0.10 + 0.05 * ring) * (mod(ring, 2.0) < 0.5 ? 1.0 : -1.0);
    float rad = 4.3 + ring * 1.15 + (q2 - 0.5) * 0.22;
    p = rotX(vec3(cos(ang) * rad, (q3 - 0.5) * 0.12, sin(ang) * rad), 0.30 + ring * 0.13);
    float tl = 0.32 - ring * 0.25;
    p.xy = vec2(p.x * cos(tl) - p.y * sin(tl), p.x * sin(tl) + p.y * cos(tl));
    p += vec3(cx, -0.2, -1.0);
    // (bunches running along the ring: work going round)
    float bunch = pow(0.5 + 0.5 * sin(ang * 3.0 + ring * 2.0 - uTime * 0.7), 6.0);
    a = 0.22 + 0.75 * bunch;
    s = 0.75 + bunch * 0.9;
    if (ring > 2.5) {
      p = vec3((u - 0.5) * 46.0, (q2 - 0.35) * 24.0, -9.0 - q3 * 14.0);
      a = 0.35 * tw;
      s = 0.8;
    }
  } else if (id < 1.5) {
    // the AI-DLC: work flowing round a loop, through three gates where people decide
    float ang = u * TAU + uTime * 0.16;
    if (q1 < 0.74) {
      float w = (q2 - 0.5);
      float rad = 4.5 + w * 0.9;
      p = vec3(cos(ang) * rad, w * w * 0.8 + (q3 - 0.5) * 0.08, sin(ang) * rad);
      float seg = fract(ang / TAU * 3.0);
      float run = pow(seg, 3.0);
      c = mix(SEA * 1.2, TEAL, run);
      a = 0.22 + 0.75 * run;
      s = 0.8 + 0.6 * run;
    } else {
      float g = floor(fract(q1 * 50.0) * 3.0);
      float ga = g * TAU / 3.0 + 0.52;
      float ph = q3 * TAU;
      float gr = 1.05 + (q2 - 0.5) * 0.10;
      vec3 e = vec3(cos(ga), 0.0, sin(ga));
      // (the gates in the order the work goes round: left, behind, right; the one of the
      // phase in focus open wider and bright, the others waiting)
      float on = clamp(1.0 - abs(mod(g + 2.0, 3.0) - uPhase), 0.0, 1.0);
      gr *= 1.0 + 0.16 * on;
      p = e * (4.5 + cos(ph) * gr) + vec3(0.0, sin(ph) * gr, 0.0);
      c = AMBER * (0.62 + 0.4 * tw + 0.35 * on);
      a = 0.42 + 0.55 * on;
      s = 0.85 + 0.35 * on;
    }
    p = rotX(rotY(p, 0.12 * sin(uTime * 0.2)), 0.42) + vec3(cx, 1.55, -1.5);
  } else if (id < 2.5) {
    // the platform: five decks stacked, data rising through them, one in focus
    float k = floor(q1 * 5.0);
    float on = clamp(1.0 - abs(k - uLayer), 0.0, 1.0);
    float side = floor(q2 * 4.0);
    float al = (u - 0.5) * 2.0;
    float half_ = 2.7 + 0.35 * on;
    vec2 g;
    if (q3 < 0.52) {
      g = side < 0.5 ? vec2(al, -1.0) : side < 1.5 ? vec2(al, 1.0) : side < 2.5 ? vec2(-1.0, al) : vec2(1.0, al);
    } else {
      float ln = (floor(fract(q3 * 37.0) * 5.0) + 1.0) / 3.0 - 1.0;
      g = side < 1.5 ? vec2(al, ln) : vec2(ln, al);
    }
    p = vec3(g.x * half_, (k - 2.0) * 1.62, g.y * half_);
    c = k > 0.5 && k < 1.5 ? AMBER : mix(TEAL, SEA * 1.4, 0.35);
    a = (q3 < 0.52 ? 0.42 : 0.15) + on * (q3 < 0.52 ? 0.6 : 0.42);
    s = 0.75 + on * 0.55;
    if (fract(r * 733.0) < 0.10) {
      float up = fract(q2 * 7.0 + uTime * 0.09);
      p = vec3(floor(q3 * 3.0) - 1.0, (up - 0.5) * 7.2, floor(fract(q3 * 9.0) * 3.0) - 1.0) * vec3(1.6, 1.0, 1.6);
      c = mix(TEAL, FOAM, 0.4);
      a = 0.75 * sin(up * PI);
      s = 1.0;
    }
    p = rotX(rotY(p, 0.785 + 0.10 * sin(uTime * 0.17)), 0.52) + vec3(cx * 0.98, 0.35, -2.2);
  } else if (id < 3.5) {
    // maturity: a road across its levels, lit as far as the guide has come
    float t = u;
    float lane = q1 < 0.5 ? (floor(q2 * 3.0) - 1.0) * 0.34 : (q2 - 0.5) * 1.1;
    float tt = fract(t + uTime * 0.012 * step(0.5, q1));
    p = vec3((tt - 0.5) * 2.0 * uStage.x * 1.04, roadY(tt) + lane * 0.16, lane * 2.4);
    float done = smoothstep(0.03, -0.03, tt - uRoad);
    float head = exp(-pow((tt - uRoad) * 26.0, 2.0));
    // (hundreds of points overlap along it: kept faint, so the sum stays coloured instead of clipping to white)
    c = mix(SEA, mix(TEAL, AMBER, smoothstep(0.35, 1.0, tt)), done) + FOAM * head * 0.25;
    a = 0.12 + done * 0.24 + head * 0.20;
    s = 0.75 + done * 0.12 + head * 0.35;
  } else {
    // the table: a round of light at the guide's feet, four seats at it
    float ring = floor(q1 * 5.0);
    float ang = u * TAU + uTime * 0.05 * (ring - 2.0);
    float rad = 1.6 + ring * 0.72 + (q2 - 0.5) * 0.08;
    a = 0.55 - ring * 0.05;
    s = 0.85;
    c = mix(TEAL, SEA * 1.3, ring / 5.0);
    if (q3 < 0.16) {
      ang = floor(q2 * 4.0) * TAU / 4.0 + 0.6 + (fract(q2 * 40.0) - 0.5) * 0.36;
      rad = 3.9 + (fract(q2 * 91.0) - 0.5) * 0.35;
      c = AMBER * (0.9 + 0.4 * tw);
      a = 0.95;
      s = 1.2;
    } else if (q3 > 0.86) {
      // light rising off it
      float up = fract(q2 * 5.0 + uTime * 0.07);
      p = vec3(cos(ang) * rad, up * 6.0, sin(ang) * rad);
      c = mix(AMBER, FOAM, 0.35);
      a = 0.5 * (1.0 - up);
      p = rotX(p, 0.30) + vec3(cx, -4.6, -0.6);
      return;
    }
    p = rotX(vec3(cos(ang) * rad, 0.0, sin(ang) * rad), 0.30) + vec3(cx, -4.6, -0.6);
  }
}

// The Way, in the particles: ribbons of fine light laid along its two strands, dust on its
// rungs, and a thin mist wound round it all. Given in world units, where the camera at rest
// shows it just where the cards' own perspective would.
void wayShape(float r, out vec3 pos, out vec3 c, out float a, out float s) {
  float q1 = fract(r * 57.31);
  float q2 = fract(r * 113.7);
  float q3 = aField.z / 12.0 + 0.5; // (drawn apart from r: from one number, the motes would fall into a grid)
  float q4 = fract(aField.z * 71.3);
  float f = uStory.x;
  // (they run down the strands, always about the stage in front)
  float room = uSee.y / uStory.z + 1.0; // (stages the view has room for, and one over)
  float w = mod(q1 * room + uTime * (0.016 + 0.022 * q4) - f, room) - room * 0.5;
  float u = f + w;
  float side = step(0.5, fract(q2 * 37.0));
  vec3 p;
  if (q2 < 0.82) {
    float lane = (floor(q3 * 9.0) - 4.0) / 4.0;
    lane *= 0.45 + 0.55 * abs(lane);
    float turn = u * 2.6 + uTime * 0.10 + side * 2.1;
    float wide = 12.0 + 40.0 * pow(0.5 + 0.5 * sin(u * 2.3 + side * 2.6 + uTime * 0.07), 1.5);
    lane = lane * wide + (q4 - 0.5) * 10.0;
    p = strand(u, side);
    p.xz *= 1.0 + lane * cos(turn) / uStory.y;
    p.y += lane * sin(turn);
    float run = pow(0.5 + 0.5 * sin(u * 8.0 - uTime * 0.8 + side * PI + q3 * 1.4), 3.0);
    float star = step(0.955, fract(r * 1931.0));
    c = mix(mix(TEAL, FOAM, 0.18), mix(SEA * 1.5, vec3(0.30, 0.62, 0.95), 0.45), side);
    a = 0.36 + 0.62 * run + 0.4 * star;
    s = 0.84 + 0.34 * run + 0.95 * star;
    float at = floor(u + 0.5);
    float warm = exp(-pow((u - at) * 8.0, 2.0)) * (1.0 - side) * step(-0.5, at) * step(at, uYears.w + 0.5);
    c = mix(c, AMBER, warm * 0.85);
    a += warm * 0.30;
  } else if (q2 < 0.89) {
    float id = floor(u * RUNGS + 0.5);
    float go = fract(q3 + uTime * 0.03);
    float from = mod(id, 2.0);
    p = mix(strand(id / RUNGS, from), strand(id / RUNGS, 1.0 - from), go * rungLen(id));
    p.y += (q4 - 0.5) * 5.0;
    u = id / RUNGS;
    c = mix(TEAL, SEA * 1.4, q4);
    a = 0.70 * sin(go * PI);
    s = 0.72;
  } else {
    float ang = q4 * TAU + w * uStory.w * 0.7 + uTime * 0.02;
    float rad = uStory.y * (0.45 + 1.35 * q3);
    p = vec3(sin(ang) * rad, w * uStory.z, cos(ang) * rad);
    c = mix(SEA, TEAL, q3) * 0.9;
    a = 0.26 + 0.34 * step(0.8, fract(r * 91.3));
    s = 0.9;
  }
  a *= ends(u) * mix(1.0, 0.42, ahead(u)) * mix(0.42, 1.15, front(p)) * uYears.z;
  vec2 at = onto(p);
  float per = 15.011 / uSee.y; // (world units a pixel, on the plane the camera looks at)
  float z = p.z * per * 0.35;
  pos = vec3(at.x * per * (13.0 - z) / 13.0, -at.y * per * (13.0 - z) / 13.0, z);
}

void main() {
  float r = aData.x;
  float type = aData.y;
  float human = step(0.985, fract(r * 91.7));            // ~1.5%: human decisions, in amber
  float beat = 0.55 + 0.45 * sin(uTime * 2.2 + r * 40.0);
  float m = smoothstep(0.0, 1.0, uMorph);

  vec3 pos;
  float glow = 0.0;
  float sizeMul = 1.0;
  float word = -1.0;

  // ---- hero field: a drifting sea that parts and lights up around the cursor ----
  vec3 hero = aField;
  if (m < 0.999) {
    hero.x += sin(uTime * 0.16 + aField.y * 0.35 + r * TAU) * 0.8;
    hero.y += cos(uTime * 0.12 + aField.x * 0.25 + r * TAU) * 0.6;
    hero.z += sin(uTime * 0.20 + aField.z * 0.30 + r * TAU) * 0.7;
    vec2 toCursor = hero.xy - vec2(uCursor.x * 13.0, uCursor.y * 7.5);
    float near = smoothstep(4.5, 0.0, length(toCursor)) * (1.0 - m);
    hero.xy += normalize(toCursor + 0.0001) * near * 2.8;
    glow = near;
  }

  // ---- the Way: the timeline's two strands, turned by the scroll with its cards ----
  vec3 spine = hero;
  vec3 spineCol = TEAL;
  float spineA = 0.0;
  float spineS = 1.0;
  if (m > 0.001) wayShape(r, spine, spineCol, spineA, spineS);

  if (m <= 0.001) {
    pos = hero;
  } else if (m >= 0.999) {
    pos = spine;
  } else {
    // a swirl that peaks halfway, so the sea pours into the helix
    vec3 b = mix(hero, spine, m);
    float rad = mix(length(hero.xz), length(spine.xz), m);
    float ang = atan(b.z, b.x) + sin(m * PI) * 2.2;
    pos = vec3(cos(ang) * rad, b.y, sin(ang) * rad);
  }

  float fy = clamp(aField.y / FIELD_H + 0.5, 0.0, 1.0);
  vec3 fieldCol = mix(DEEP, TEAL * 0.85, fy) + TEAL * 0.06 * sin(uTime * 0.4 + r * TAU);

  vec3 col = mix(fieldCol, spineCol, m);
  col = mix(col, AMBER * (0.75 + 0.6 * beat), human);

  float sizeF = 1.6;
  float alpha = 0.95;
  if (type < 1.5) { sizeF = 1.3; }
  else if (type < 5.5) { sizeF = 0.8; alpha = 0.75; }
  float dusty = uDust * (1.0 - m);
  sizeMul *= mix(1.0, 0.62 + 0.3 * human + 0.5 * glow, dusty);
  alpha *= mix(1.0, 0.16 + 0.42 * step(0.72, fract(r * 27.7)) + 0.4 * human + 0.6 * glow, dusty);
  sizeF = mix(sizeF, 1.0, m);
  sizeMul *= mix(1.0, spineS, m);
  alpha = mix(alpha, spineA * (1.0 + human), m);

  // ---- intro: a charging core that bursts into the field ----
  if (uLoader > 0.001) {
    vec3 dir = normalize(aField + vec3(0.0001));
    float startDist = 1.0 + fract(r * 7.1) * 4.2;
    float flowSpeed = 2.4 + fract(r * 13.3) * 2.8;
    float stream = mod(r * 97.0 - uTime * flowSpeed, startDist);
    vec3 lp;
    if (r < 0.35) {
      float core = 0.65 + 0.06 * sin(uTime * 8.0 + r * 12.0);
      lp = dir * core + vec3(sin(uTime * 2.0 + r * 5.0), cos(uTime * 1.8 + r * 7.0), sin(uTime * 2.2 + r * 3.0)) * 0.08;
    } else {
      vec3 swarm = vec3(sin(uTime * 3.0 + r * 15.0), cos(uTime * 2.7 + r * 18.0), sin(uTime * 3.3 + r * 12.0));
      lp = dir * max(stream, 0.5) + swarm * max(stream - 0.5, 0.0) * 0.28;
      alpha *= mix(1.0, smoothstep(1.0, 0.75, stream / startDist), uLoader);
    }
    float t = 1.0 - uLoader;
    float burst = sin(t * PI) * 5.8 * (1.0 - t);
    pos = mix(lp, pos + normalize(pos + vec3(0.0001, 0.0, 0.0)) * burst, t);
    if (fract(r * 43.13) > mix(1.0, uLoad * 0.5, uLoader)) alpha = 0.0;
    float energy = mix(0.12, 2.6, pow(uLoad, 1.5));
    vec3 charged = mix(mix(TEAL, FOAM, r * 0.6), AMBER, human) * energy;
    float k = r < 0.35 ? 1.0 : smoothstep(8.0, 0.5, length(lp));
    col = mix(col, charged, k * uLoader);
    sizeMul *= mix(1.0, mix(0.4, 1.65, uLoad) * (1.0 + 0.55 * sin(uTime * (5.0 + 8.0 * uLoad) + r * TAU)), uLoader);
  }

  // ---- code rain behind the projects ----
  if (uMatrix > 0.001) {
    float colW = 0.45;
    float ci = floor(aField.x / colW);
    float cx = ci * colW + colW * 0.5;
    float h1 = fract(sin(ci * 12.9898) * 43758.5453);
    float h2 = fract(sin(ci * 78.2330) * 12345.6789);
    float slot = floor(fy * 11.99);
    float secH = 26.0 / 12.0;
    float py = 13.0 - slot * secH + (fract(r * 13.9) - 0.5) * secH * 0.6;
    float isWord = step(fract(r * 73.9), 0.40);
    word = mix(13.0 + floor(fract(r * 31.7) * 12.0), floor(fract(r * 19.3) * 13.0), isWord);
    float cz = mix(h2 * 27.0 - 35.0, h2 * 19.5 - 8.0, isWord);
    float headY = 13.0 - mod(uTime * (1.6 + h1 * 3.6) + h1 * 26.0, 26.0);
    float above = py - headY;
    if (above < 0.0) above += 26.0;
    float trail = clamp(1.0 - above / (5.0 + h2 * 7.0), 0.0, 1.0);
    float head = smoothstep(1.4, 0.0, abs(above));
    float rain = pow(trail, 2.2) * 0.65 + head * 3.8;
    vec3 rc = mix(SEA * 0.55, TEAL, trail);
    rc = mix(rc, FOAM, smoothstep(0.3, 1.0, head));
    rc = mix(rc, AMBER, human);
    pos = mix(pos, vec3(cx, py, cz), uMatrix);
    col = mix(col, rc * (0.6 + rain), uMatrix);
    alpha = mix(alpha, clamp(rain, 0.0, 1.0), uMatrix);
    sizeMul *= mix(1.0, 3.2 * (0.8 + r * 0.4), uMatrix);
  }

  // ---- in orbit: rings, loop, platform, road, table ----
  if (uOrbit > 0.001) {
    vec3 op;
    vec3 oc;
    float oa;
    float os;
    float b0 = floor(uBeat);
    float bf = uBeat - b0;
    orbitShape(b0, r, op, oc, oa, os);
    if (bf > 0.001) {
      vec3 p2;
      vec3 c2;
      float a2;
      float s2;
      orbitShape(b0 + 1.0, r, p2, c2, a2, s2);
      // (each leaves in its own time, and swings out a little on the way over)
      float e = clamp(bf * 1.5 - fract(r * 19.7) * 0.5, 0.0, 1.0);
      e = e * e * (3.0 - 2.0 * e);
      op = mix(op, p2, e);
      op.z += sin(e * PI) * 1.6 * (fract(r * 5.3) - 0.3);
      op.y += sin(e * PI) * 0.8 * (fract(r * 8.9) - 0.5);
      oc = mix(oc, c2, e);
      oa = mix(oa, a2, e);
      os = mix(os, s2, e);
    }
    pos = mix(pos, op, uOrbit);
    col = mix(col, oc, uOrbit);
    alpha = mix(alpha, oa * uStage.z, uOrbit);
    sizeMul *= mix(1.0, os * (sizeF > 1.0 ? 0.8 : 1.35), uOrbit);
  }

  // ---- neural constellation behind the contact form ----
  if (uNeural > 0.001) {
    float core = aData.w;
    float ph = aData.z;
    float flow = fract(uTime * 0.12 + r);
    vec3 edge = mix(aNode, aNodeEnd, flow);
    vec3 nb = edge + 0.015 * vec3(sin(uTime * 1.3 + r * 20.0), cos(uTime * 1.1 + r * 17.0), sin(uTime * 1.5 + r * 23.0));
    pos = mix(pos, nb, uNeural);
    float idle = 0.55 + 0.45 * sin(uTime * (1.0 + ph * 2.0) + ph * TAU);
    float ring = exp(-pow((distance(edge, uPulseOrigin) - (1.0 - uPulse) * 28.0) * 0.25, 2.0)) * uPulse;
    float ng = idle + ring * 6.5;
    vec3 nc = mix(TEAL, SEA * 1.3, core > 0.25 && core < 0.75 ? flow : ph);
    nc = mix(nc, AMBER, human);
    nc += AMBER * ring * 3.5;                 // a sent message is a human decision: the wave is amber
    vec3 ncol;
    float na;
    float ns;
    if (core > 0.75) {
      ncol = nc * (0.5 + ng);
      na = clamp(0.22 + ng * 0.55, 0.0, 1.3);
      ns = 0.55 + ng * 0.6;
    } else if (core > 0.25) {
      float along = sin(flow * PI);
      ncol = nc * (0.7 + ng * 0.5);
      na = clamp(0.12 + along * 0.58 + ng * 0.4, 0.0, 1.1);
      ns = 0.40 + along * 0.35 + ring * 1.5;
    } else {
      ncol = DEEP * 1.4 + AMBER * ring;
      na = 0.04 + ring * 0.4;
      ns = 0.22 + ring * 0.8;
    }
    col = mix(col, ncol, uNeural);
    alpha = mix(alpha, na, uNeural);
    sizeMul *= mix(1.0, ns, uNeural);
  }

  // ---- holographic floor under an open project ----
  if (uGrid > 0.001) {
    float nx = aField.x / 30.0 + 0.5;
    float ny = aField.y / 17.0 + 0.5;
    float isX = step(nx, 0.5);
    float snap = floor(ny * 23.99) / 23.0;
    float gx = mix(14.0 + (snap - 0.5) * 36.0, 14.0 + (nx * 2.0 - 0.5) * 36.0, isX);
    float gz = mix(((nx - 0.5) * 2.0 - 0.5) * 24.0, (snap - 0.5) * 24.0, isX);
    float gy = -3.5 - gz * 0.12 + sin(uTime * 2.5 + (gx + gz) * 0.15) * 0.04;
    float pv = sin(mix(gz, gx, isX) * 0.25 - uTime * 4.8 + r * PI) * 0.5 + 0.5;
    float pg = pow(pv, 5.0) * 1.8;
    float radial = smoothstep(18.0, 6.0, distance(vec2(gx, gz), vec2(14.0, 0.0)));
    vec3 gc = mix(mix(TEAL, SEA * 1.2, fract(r * 17.3)), FOAM, pg * 0.4);
    gc = mix(gc, AMBER, human);
    pos = mix(pos, vec3(gx, gy, gz), uGrid);
    col = mix(col, gc, uGrid);
    alpha = mix(alpha, max(0.0, 0.28 + 0.38 * sin(uTime * 1.5 + r * TAU) + pg * 0.42) * radial, uGrid);
    sizeMul *= mix(1.0, 1.45 * (0.8 + r * 0.4) * (1.0 + pg * 0.65), uGrid);
  }

  // ---- vortex around the "who am I" video ----
  if (uWelcome > 0.001) {
    float wa = r * TAU + uTime * 0.28 + r * 0.5;
    float wr = 8.6 + 4.8 * fract(r * 7.3);
    vec3 wp = vec3(cos(wa) * wr, sin(wa) * wr * 0.52, -2.0 + sin(uTime * 1.5 + r * TAU) * 0.4);
    vec3 wc = mix(TEAL, SEA * 1.3, fract(r * 19.3)) * (1.0 + 0.35 * sin(uTime * 2.0 + r * TAU));
    wc = mix(wc, AMBER, human);
    pos = mix(pos, wp, uWelcome);
    col = mix(col, wc, uWelcome);
    alpha = mix(alpha, max(0.0, 0.28 + 0.48 * sin(uTime * 1.8 + r * TAU)), uWelcome);
    sizeMul *= mix(1.0, 1.35 * (0.8 + r * 0.4) * (1.0 + 0.35 * sin(uTime * 3.0 + r * TAU)), uWelcome);
  }

  // ---- tide: ~4% of the spine drifts off and haloes the hovered story card ----
  float tide = 0.0;
  if (uTide > 0.001 && fract(r * 53.17) < 0.04) {
    float seed = fract(r * 7.77) * TAU;
    float band = fract(r * 3.31) * 0.36 + step(0.82, fract(r * 5.93)) * 0.5;
    float freq = 0.6 + fract(r * 2.71) * 0.8;
    float ang = seed + uTime * (fract(r * 11.1) - 0.5) * 0.12;
    float reach = (1.0 + band) * (1.0 + 0.05 * sin(uTime * 0.9)) * (1.0 + 0.16 * sin(uTime * freq + seed));
    vec3 halo = vec3(uHalo.xy + vec2(cos(ang) * uHalo.z, sin(ang) * uHalo.w) * reach,
                     uHaloZ + 0.18 + sin(uTime * freq * 0.7 + seed) * 0.12);
    float lag = fract(r * 4.13) * 0.45;
    float e = clamp((uTide - lag) / (1.0 - lag), 0.0, 1.0);
    e = e * e * (3.0 - 2.0 * e);
    float swell = sin(e * PI);
    halo += vec3(sin(uTime * 0.6 + seed) * 0.55, cos(uTime * 0.5 + seed * 1.3) * 0.45, sin(uTime * 0.7 + seed * 0.7) * 0.4) * swell;
    vec3 away = halo - uHaloCursor;
    float d = length(away) + 0.0001;
    float lens = max(0.0, 1.0 - d / 2.4);
    halo += away / d * lens * lens * 1.7;
    pos = mix(pos, halo, e);
    tide = e;
    float sweep = 0.5 + 0.5 * sin(uTime * 0.5 + seed * 3.0);
    col = mix(col, mix(TEAL, FOAM, sweep * 0.6) * (0.85 + 0.15 * sin(uTime * 0.9 + seed)), e);
    alpha = mix(alpha, 0.85, e);
    sizeMul = mix(sizeMul, 0.42 + 0.3 * fract(r * 17.9), e); // (near the viewer: as fine there as on its strand)
  }

  vec4 mv = uView * vec4(pos, 1.0);
  gl_Position = uProj * mv;
  float dist = -mv.z;
  float fade = smoothstep(55.0, 10.0, dist) * smoothstep(1.5, 3.5, dist);

  float size = 0.5 * uPx * (280.0 / (dist + 2.0)) * (0.6 + r * 0.9) * sizeF * sizeMul;
  size *= 1.0 + human * beat * (1.0 - uMatrix) * 0.9;
  size += (glow * 1.6 + tide * 1.2) * uPx;
  gl_PointSize = clamp(size, 1.0, (40.0 + 16.0 * uMatrix * step(0.0, word)) * uPx);

  vColor = col + FOAM * glow * 0.55;
  vAlpha = alpha * fade;
  vWord = word;
}
`;

  const PARTICLE_FS = `
precision mediump float;
uniform sampler2D uAtlas;
uniform float uMatrix;
varying vec3 vColor;
varying float vAlpha;
varying float vWord;

void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = clamp(1.0 - d * 2.0, 0.0, 1.0);
  a *= a;
  a *= a;
  if (uMatrix > 0.001 && vWord >= 0.0) {
    float c = mod(vWord, 5.0);
    float row = floor(vWord / 5.0);
    vec2 uv = vec2((c + gl_PointCoord.x) / 5.0, (row + 1.0 - gl_PointCoord.y) / 5.0);
    a = mix(a, texture2D(uAtlas, uv).a, uMatrix);
  }
  gl_FragColor = vec4(vColor * (a * vAlpha * 0.95), 1.0);
}
`;

  // The sky's clouds, painted once into a texture: a galaxy lying across it from the lower
  // left to the upper right, lit from inside, with dark lanes of dust. Kept as square
  // roots, so eight bits are enough for such dark colours.
  const BAKE_FS = `
precision highp float;
varying vec2 vP;
vec2 h2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}
float gn(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(dot(h2(i), f), dot(h2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
             mix(dot(h2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)), dot(h2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 7; i++) {
    s += a * gn(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    a *= 0.5;
  }
  return s;
}
void main() {
  vec2 p = vP;
  vec2 q = vec2(fbm(p * 1.4 + 1.7), fbm(p * 1.4 + 8.3));
  vec2 r = vec2(fbm(p * 1.4 + q * 2.2 + 3.1), fbm(p * 1.4 + q * 2.2 + 5.9));
  float f = fbm(p * 1.6 + r * 2.4) + 0.5;
  vec2 n = normalize(vec2(-0.42, 1.0));
  float off = dot(p - vec2(0.0, 0.12), n) + q.x * 0.35;
  float band = exp(-off * off * 9.0);
  float cloud = smoothstep(0.34, 0.80, f);
  float lane = smoothstep(0.02, 0.24, fbm(p * 3.2 + r * 1.8 + 11.0)) * exp(-off * off * 24.0);
  vec3 col = mix(vec3(0.014, 0.060, 0.100), vec3(0.070, 0.310, 0.340), cloud) * cloud * (0.20 + 0.95 * band);
  col += vec3(0.040, 0.080, 0.185) * smoothstep(0.42, 0.80, fbm(p * 2.1 + q * 3.0 + 20.0) + 0.5) * (0.30 + 0.70 * band);
  float warm = smoothstep(0.52, 0.80, fbm(p * 1.9 + r * 1.4 + 31.0) + 0.5) * pow(band, 1.6);
  col = mix(col, vec3(0.400, 0.190, 0.075) * (0.25 + cloud), warm * 0.62); // (warm in its own places: over the teal it only made grey)
  col += vec3(0.180, 0.620, 0.640) * pow(band, 3.0) * smoothstep(0.52, 0.82, f) * 0.26;
  col *= 1.0 - 0.80 * lane;
  gl_FragColor = vec4(sqrt(max(col, 0.0)), 1.0);
}
`;

  // The sky itself: the clouds in two depths, one sliding over the other, and round the
  // Conductor the rings of an old star chart, ruled and turning very slowly.
  const SKY_FS = `
precision highp float;
varying vec2 vP;
uniform sampler2D uNeb;
uniform float uAspect;
uniform float uTime;
uniform float uK;
uniform float uClimb;
uniform float uChart;
uniform float uH;
uniform vec2 uPar;
uniform vec3 uAt;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}
float ring(float r, float at, float px) { return smoothstep(1.5 * px, 0.3 * px, abs(r - at)); }

void main() {
  vec2 p = vec2(vP.x * uAspect, vP.y);
  vec2 a = (p - uPar * 0.35) * 0.27 + vec2(0.5, 0.5 + uClimb * 0.0945);
  vec2 b = mat2(0.80, 0.60, -0.60, 0.80) * (p - uPar * 0.7) * 0.42 + vec2(0.17 + uTime * 0.0006, 0.71 + uClimb * 0.294);
  vec3 far = texture2D(uNeb, a).rgb;
  vec3 near = texture2D(uNeb, b).rgb;
  far *= far;
  near *= near;
  vec3 col = far * (0.70 + 3.4 * near.g) + near * 0.16;

  if (uChart > 0.001) {
    vec2 c = p - uAt.xy - uPar * 0.5;
    float r = length(c) / uAt.z;
    float px = 2.0 / (uH * uAt.z);
    float an = atan(c.y, c.x) / 6.2831853;
    float t1 = abs(fract((an + uTime * 0.0012) * 72.0) - 0.5) * 6.2831853 * r / 72.0;
    float t2 = abs(fract((an + uTime * 0.0012) * 12.0) - 0.5) * 6.2831853 * r / 12.0;
    float dash = step(0.38, fract((an - uTime * 0.0009) * 120.0));
    float chart = ring(r, 1.02, px) * 0.75;
    chart += ring(r, 1.13, px) * dash * 0.55;
    chart += smoothstep(1.4 * px, 0.4 * px, t1) * step(1.02, r) * step(r, 1.045) * 0.9;
    chart += smoothstep(1.6 * px, 0.5 * px, t2) * step(1.02, r) * step(r, 1.09) * 1.2;
    chart += ring(r, 0.62, px) * 0.28;
    col += vec3(0.150, 0.420, 0.420) * chart * uChart * 0.34;
  }
  col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.008;
  gl_FragColor = vec4(max(col, 0.0) * uK, 1.0);
}
`;

  // The stars: by magnitude and temperature, thicker along the galaxy. The nearest slide
  // most as the page goes by. The few bright ones burn with the cross of a lens.
  const STAR_VS = `
precision highp float;
attribute vec4 aPos;   // x, y (clip), depth 0..1, magnitude 0..1
attribute vec2 aTint;  // temperature, phase
uniform float uAspect;
uniform float uTime;
uniform float uClimb;
uniform float uPx;
uniform float uK;
uniform vec2 uPar;
varying vec3 vC;
varying float vBig;
void main() {
  float d = aPos.z;
  vec2 p = aPos.xy - uPar * d * vec2(1.0 / uAspect, 1.0);
  p.x = mod(p.x + uTime * 0.0007 * d + 1.15, 2.3) - 1.15;
  p.y = mod(p.y - uClimb * d + 1.15, 2.3) - 1.15;
  gl_Position = vec4(p, 0.0, 1.0);
  float m = aPos.w;
  vBig = smoothstep(0.80, 1.0, m);
  gl_PointSize = mix(1.25 + 1.9 * m, 30.0, vBig) * uPx;
  float tw = 1.0 - (0.18 + 0.30 * fract(aTint.y * 7.3)) * (0.5 + 0.5 * sin(uTime * (0.9 + aTint.y * 2.6) + aTint.y * 60.0));
  vec3 cool = mix(vec3(0.97, 0.98, 1.0), vec3(0.58, 0.80, 1.0), clamp(aTint.x * 2.0 - 1.0, 0.0, 1.0));
  vC = mix(vec3(1.0, 0.74, 0.46), cool, clamp(aTint.x * 2.4, 0.0, 1.0)) * (0.16 + 0.80 * m) * tw * uK;
}
`;

  const STAR_FS = `
precision mediump float;
varying vec3 vC;
varying float vBig;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * 2.0;
  float r2 = dot(q, q);
  float dot_ = exp(-r2 * 2.6);
  float spark = exp(-r2 * 150.0) * 1.6 + exp(-r2 * 16.0) * 0.26;
  spark += (exp(-abs(q.x) * 34.0) * exp(-abs(q.y) * 4.6) + exp(-abs(q.y) * 34.0) * exp(-abs(q.x) * 4.6)) * 0.55;
  spark *= smoothstep(1.0, 0.55, r2);
  gl_FragColor = vec4(vC * mix(dot_, spark, step(0.004, vBig)), 1.0);
}
`;

  // The constellations: threads of light from star to star, drawn in order, with a pulse
  // running along them, and the stars they join. Laid on the sky in half heights of the
  // view about a point of it (uAt: x, y, scale), each star at its own depth.
  const THREAD_VS = `
precision highp float;
attribute vec4 aSeg;    // from x, y; to x, y
attribute vec4 aEnd;    // depth of each end, order, tone (0 agents .. 1 a person's decision)
attribute vec2 aCorner; // side -1..1, end 0..1
uniform float uAspect;
uniform float uH;
uniform float uPx;
uniform float uDraw;
uniform vec2 uPar;
uniform vec3 uAt;
varying vec2 vS;
varying vec2 vI;
varying vec2 vAtP;
void main() {
  vec2 a = uAt.xy + aSeg.xy * uAt.z - uPar * aEnd.x;
  vec2 b = uAt.xy + aSeg.zw * uAt.z - uPar * aEnd.y;
  vec2 way = b - a;
  float len = length(way);
  way /= max(len, 1e-4);
  float gap = min(0.026 * uAt.z, len * 0.2); // (they stop short of the stars, as on a chart)
  a += way * gap;
  b -= way * gap;
  float k = clamp((uDraw - aEnd.z) * 7.0, 0.0, 1.0);
  b = mix(a, b, k * k * (3.0 - 2.0 * k));
  float wide = 9.0 * uPx * 2.0 / uH;
  vec2 p = mix(a, b, aCorner.y) + vec2(-way.y, way.x) * aCorner.x * wide;
  vS = vec2(aCorner.x * 9.0, aCorner.y * len * k);
  vI = vec2(aEnd.w, aEnd.z);
  vAtP = p;
  gl_Position = vec4(p.x / uAspect, p.y, 0.0, k > 0.0 ? 1.0 : 0.0);
}
`;

  const THREAD_FS = `
precision mediump float;
varying vec2 vS;
varying vec2 vI;
varying vec2 vAtP;
uniform float uTime;
uniform float uK;
uniform vec2 uCursor;
void main() {
  float d = abs(vS.x);
  float line = exp(-d * d * 1.5) * 0.62 + exp(-d * 0.62) * 0.13;
  float run = fract(vS.y * 0.9 - uTime * 0.13 + vI.y * 3.7);
  float pulse = exp(-pow((run - 0.5) * 11.0, 2.0));
  vec2 c = vAtP - uCursor;
  float near = exp(-dot(c, c) * 7.0);
  vec3 col = mix(vec3(0.388, 0.902, 0.824), vec3(1.0, 0.702, 0.361), vI.x);
  col = mix(col, vec3(1.0), pulse * 0.35);
  gl_FragColor = vec4(col * line * (0.62 + pulse * 1.5 + near * 0.9) * uK, 1.0);
}
`;

  // The Way's drawing: its strands and rungs, the dial of years round the card in front (a
  // tick for each, those of its stage lit) and the thread that ties the card to its star.
  const WAY_VS = `
precision highp float;
${HELIX}
attribute vec4 aSeg;    // where it starts and ends, kind, which
attribute vec2 aCorner; // side -1..1, end 0..1
varying vec2 vS;
varying vec4 vC;
varying float vDash;
const float YEAR = 0.418879; // a year, round the dial
const float TILT = 0.36;
vec3 dial(float year, float out_) {
  float a = LEAD + (year - uYears.x) * YEAR;
  float r = uStory.y * out_;
  float z = cos(a) * r;
  return vec3(sin(a) * r, (z - cos(LEAD) * uStory.y) * TILT - LIFT, z);
}
vec3 point(float t) {
  if (aSeg.z < 1.5) return strand(t, aSeg.z);
  if (aSeg.z < 2.5) return mix(strand(aSeg.w / RUNGS, mod(aSeg.w, 2.0)), strand(aSeg.w / RUNGS, 1.0 - mod(aSeg.w, 2.0)), t * rungLen(aSeg.w));
  if (aSeg.z < 3.5) return dial(t, 1.0);
  if (aSeg.z < 4.5) return dial(aSeg.w, mix(1.0, 1.045, t));
  // (from the star to the edge of its card, as placeStory turns it)
  float a = (aSeg.w - uStory.x) * 1.5707963;
  vec3 card = vec3(sin(a) * 360.0 + cos(a * 0.3) * 236.0, (aSeg.w - uStory.x) * uStory.z, cos(a) * 360.0 - sin(a * 0.3) * 236.0);
  return mix(strand(aSeg.w, 0.0), card, 0.10 + 0.86 * t);
}
void main() {
  float t = mix(aSeg.x, aSeg.y, aCorner.y);
  float e = aSeg.z < 1.5 || aSeg.z > 2.5 && aSeg.z < 3.5 ? 0.02 : 0.05;
  vec3 p = point(t);
  vec2 q = onto(p);
  vec2 way = normalize(onto(point(t + e)) - onto(point(t - e)) + 1e-4);
  q += vec2(-way.y, way.x) * aCorner.x * 9.0;
  gl_Position = vec4(q.x / uSee.x * 2.0, -q.y / uSee.y * 2.0, 0.0, 1.0);

  vec3 teal = vec3(0.388, 0.902, 0.824);
  vec3 amber = vec3(1.0, 0.702, 0.361);
  float lit = mix(0.30, 1.0, front(p));
  vS = vec2(aCorner.x * 9.0, t);
  vDash = 0.0;
  if (aSeg.z < 1.5) {
    float at = floor(t + 0.5);
    float warm = exp(-pow((t - at) * 6.0, 2.0)) * (1.0 - aSeg.z) * step(-0.5, at) * step(at, uYears.w + 0.5);
    vC = vec4(mix(mix(teal, vec3(0.36, 0.70, 0.95), aSeg.z), amber, warm), ends(t) * mix(0.95, 0.42, ahead(t)));
    vDash = ahead(t);
  } else if (aSeg.z < 2.5) {
    float u = aSeg.w / RUNGS;
    vC = vec4(mix(teal, vec3(0.45, 0.72, 0.95), mod(aSeg.w, 2.0)), ends(u) * mix(0.62, 0.22, ahead(u)) * (1.0 - 0.75 * t));
    vS.y = -9.0;
  } else if (aSeg.z < 4.5) {
    float y = aSeg.z < 3.5 ? t : aSeg.w;
    float on = smoothstep(uYears.x - 0.06, uYears.x, y) * smoothstep(uYears.y + 0.06, uYears.y, y);
    vC = vec4(mix(teal, vec3(0.9, 1.0, 0.98), on * 0.35), mix(0.20, 0.95, on));
    vS.y = -9.0;
  } else {
    float on = clamp(1.0 - abs(aSeg.w - uStory.x) * 3.0, 0.0, 1.0);
    vC = vec4(amber, on * 0.8);
    vS.y = -9.0;
    lit = 1.0;
  }
  vC.a *= lit * uYears.z;
}
`;

  const WAY_FS = `
precision mediump float;
varying vec2 vS;
varying vec4 vC;
varying float vDash;
uniform float uTime;
void main() {
  float d = abs(vS.x);
  float line = exp(-d * d * 1.5) * 0.62 + exp(-d * 0.62) * 0.13;
  float pulse = vS.y < -8.0 ? 0.0 : exp(-pow((fract(vS.y * 0.55 - uTime * 0.07) - 0.5) * 16.0, 2.0));
  float dash = mix(1.0, smoothstep(0.36, 0.44, abs(fract(vS.y * 15.0) - 0.5) * 2.0), vDash);
  gl_FragColor = vec4(mix(vC.rgb, vec3(1.0), pulse * 0.4) * line * dash * (0.85 + 1.3 * pulse) * vC.a, 1.0);
}
`;

  // Its stars: a small one wherever a rung meets a strand, a smaller one where it ends, and
  // the amber ones, a stage each, the one in front the brightest (BEACON_FS draws them).
  const WAYSTAR_VS = `
precision highp float;
${HELIX}
attribute vec4 aStar; // stage or rung, kind (0 on the strand, 1 at a rung's end, 2 a stage), size, phase
uniform float uTime;
uniform float uPx;
varying vec3 vC;
varying float vTone;
varying float vTurn;
void main() {
  float stage = step(1.5, aStar.y);
  float u = stage > 0.5 ? aStar.x : aStar.x / RUNGS;
  float from = mod(aStar.x, 2.0) * (1.0 - stage);
  vec3 p = strand(u, from);
  if (aStar.y > 0.5 && stage < 0.5) p = mix(p, strand(u, 1.0 - from), rungLen(aStar.x));
  vec2 q = onto(p);
  gl_Position = vec4(q.x / uSee.x * 2.0, -q.y / uSee.y * 2.0, 0.0, 1.0);
  float on = stage * clamp(1.0 - abs(u - uStory.x) * 1.6, 0.0, 1.0);
  float deep = mix(0.35, 1.0, front(p));
  gl_PointSize = max(2.0, (22.0 + 62.0 * aStar.z * mix(1.0, 0.62 + 0.62 * on, stage)) * mix(0.8, 1.15, front(p)) * uPx);
  vTone = stage;
  vTurn = uTime * 0.22;
  float beat = 0.80 + 0.20 * sin(uTime * 1.5 + aStar.w * 40.0);
  vC = mix(vec3(0.62, 0.96, 0.92), vec3(1.0, 0.72, 0.38), stage) * (0.40 + 0.8 * aStar.z + 0.35 * on) * beat * deep;
  vC *= ends(u) * mix(1.0, 0.5, ahead(u)) * uYears.z;
}
`;

  const BEACON_VS = `
precision highp float;
attribute vec4 aStar;  // x, y, depth, size
attribute vec2 aInfo;  // order, tone
uniform float uAspect;
uniform float uH;
uniform float uTime;
uniform float uDraw;
uniform float uK;
uniform vec2 uPar;
uniform vec3 uAt;
uniform vec2 uCursor;
varying vec3 vC;
varying float vTone;
varying float vTurn;
void main() {
  vec2 p = uAt.xy + aStar.xy * uAt.z - uPar * aStar.z;
  gl_Position = vec4(p.x / uAspect, p.y, 0.0, 1.0);
  float on = clamp((uDraw - aInfo.x + 0.03) * 9.0, 0.0, 1.0);
  float pop = on * (1.0 + 0.9 * sin(on * 3.14159265) * (1.0 - on));
  vec2 c = p - uCursor;
  float near = exp(-dot(c, c) * 7.0);
  gl_PointSize = max(2.0, (26.0 + 62.0 * aStar.w) * uH / 900.0 * mix(0.75, 1.0, uAt.z) * pop * (1.0 + 0.18 * near));
  float beat = 0.86 + 0.14 * sin(uTime * 1.3 + aStar.x * 9.0);
  vTone = aInfo.y;
  vTurn = uTime * 0.22;
  vC = mix(vec3(0.62, 0.96, 0.92), vec3(1.0, 0.72, 0.38), aInfo.y) * (0.55 + 0.6 * aStar.w) * beat * on * (1.0 + 0.5 * near) * uK;
}
`;

  const BEACON_FS = `
precision mediump float;
varying vec3 vC;
varying float vTone;
varying float vTurn;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * 2.0;
  float r2 = dot(q, q);
  float r = sqrt(r2);
  float g = exp(-r2 * 190.0) * 2.4 + exp(-r2 * 26.0) * 0.42 + exp(-r2 * 6.0) * 0.10;
  g += (exp(-abs(q.x) * 46.0) * exp(-abs(q.y) * 5.0) + exp(-abs(q.y) * 46.0) * exp(-abs(q.x) * 5.0)) * 0.75;
  // (a decision is a mark on the chart as well: a broken ring, turning about it)
  float dash = step(0.30, fract((atan(q.y, q.x) + vTurn) / 6.2831853 * 6.0));
  g += smoothstep(0.036, 0.012, abs(r - 0.60)) * dash * 0.55 * step(0.5, vTone);
  gl_FragColor = vec4(mix(vC, vec3(dot(vC, vec3(0.4))), exp(-r2 * 260.0)) * g * smoothstep(1.0, 0.72, r), 1.0);
}
`;

  // The planet the orbit area looks out over, and the sun coming up behind it: one quad
  // over the whole view, laid over the stars (it hides the ones behind it) and under
  // the particles. Its night side has cities on it, and light running between them.
  const DAWN_VS = `
attribute vec2 aPos;
varying vec2 vP;
void main() {
  vP = aPos;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

  const DAWN_FS = `
precision highp float;
varying vec2 vP;
uniform float uAspect;
uniform float uTime;
uniform float uK;     // how much of it is there
uniform float uDawn;  // the sun: 0 just under the edge, 1 up
uniform float uSink;  // how far the planet has sunk out of the way
uniform float uNight; // 1: as the hero sees it, hours before: the sun still far under, an aurora on the edge

const vec3 TEAL  = vec3(0.388, 0.902, 0.824);
const vec3 AMBER = vec3(1.000, 0.640, 0.280);
const vec3 FOAM  = vec3(1.000, 0.940, 0.850);

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  vec2 p = vec2(vP.x * uAspect, vP.y);
  float R = 3.4;
  vec2 c = vec2(uAspect * 0.30, -R - 0.52 - uSink * 0.34);
  vec2 q = p - c;
  float len = length(q);
  float d = len - R;
  vec2 n = q / len;

  // the sun, on the edge to the right
  float sa = mix(0.30, 0.20, uDawn);
  vec2 sd = vec2(sin(sa), cos(sa));
  vec2 sun = c + sd * (R + mix(-0.035, 0.075, uDawn));
  float ds = length(p - sun);
  float toSun = max(0.0, dot(n, sd));
  float lit = pow(toSun, mix(90.0, 26.0, uDawn));      // how near the sun this bit of the edge is
  float power = mix(mix(0.55, 1.0, uDawn), 0.42, uNight);

  vec3 col = vec3(0.0);
  float body = smoothstep(0.004, -0.004, d);

  // the air: a thin bright line on the edge, fading up into space
  vec3 air = mix(TEAL * 0.34, AMBER * 1.25, clamp(lit * 1.3, 0.0, 1.0));
  float up = max(d, 0.0);
  float reach = pow(toSun, 5.0);
  col += (1.0 - body) * air * (exp(-up * 46.0) * (0.55 + lit * 1.5) + exp(-up * 9.0) * 0.20 * (0.4 + lit * 2.2)) * reach * power * 1.3;

  // the night's own light: the air all along the edge, and over it the aurora, curtains
  // of it hung from the sky, slowly blown
  if (uNight > 0.001) {
    float top = max(0.0, dot(n, normalize(vec2(-0.06, 1.0))));
    float side = pow(top, 7.0) * uNight;
    col += (1.0 - body) * TEAL * (exp(-up * 60.0) * 0.62 + exp(-up * 11.0) * 0.12) * side;
    float along = atan(q.x, q.y) * R;
    float sway = noise(vec2(along * 1.3 + uTime * 0.020, uTime * 0.05)) - 0.5;
    float fold = noise(vec2(along * 3.1 + sway * 3.2 - uTime * 0.035, 4.7 + uTime * 0.03));
    float ray = 0.55 + 0.45 * noise(vec2(along * 42.0 + sway * 26.0, uTime * 0.22));
    ray *= 0.7 + 0.3 * noise(vec2(along * 120.0 + sway * 60.0, uTime * 0.4 + 9.0));
    float tall = 0.085 + 0.24 * fold * fold;
    float foot = 0.016 + 0.05 * (sway + 0.5);
    float veil = smoothstep(foot * 0.35, foot * 1.5, up) * exp(-max(up - foot, 0.0) / tall);
    veil *= smoothstep(0.30, 0.74, fold) * ray;
    vec3 green = mix(vec3(0.30, 0.98, 0.76), vec3(0.16, 0.42, 0.86), clamp((up - foot) / (tall * 1.7), 0.0, 1.0));
    col += (1.0 - body) * green * veil * pow(top, 11.0) * uNight * 0.85;
  }

  // the sun and its glow (cut by the planet)
  float cut = 1.0 - body;
  col += cut * FOAM * smoothstep(0.050, 0.030, ds) * 1.4 * uDawn;
  col += cut * (AMBER * exp(-ds * 5.5) * 0.70 + AMBER * vec3(1.0, 0.72, 0.5) * exp(-ds * 1.7) * 0.20) * power;
  // (a long flare along the edge)
  col += AMBER * exp(-abs(d) * 70.0) * exp(-ds * 2.2) * 0.8 * power;

  // the night side
  if (body > 0.0) {
    vec2 s = q / R;
    float z = sqrt(max(0.0, 1.0 - dot(s, s)));
    // (tipped toward us, turning slowly)
    float ca = cos(0.95), sna = sin(0.95);
    vec3 v = vec3(s.x, s.y * ca + z * sna * -1.0, s.y * sna + z * ca);
    float lon = atan(v.x, v.z) + uTime * 0.006;
    float lat = asin(clamp(v.y, -1.0, 1.0));
    vec2 g = vec2(lon * 1.2, lat) * 58.0;
    float land = smoothstep(0.46, 0.72, noise(g * 0.085 + 3.7) * 0.7 + noise(g * 0.24) * 0.3);
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    float h = hash(cell);
    vec2 jit = (vec2(hash(cell + 7.1), hash(cell + 3.3)) - 0.5) * 0.6;
    float city = step(0.55, h) * smoothstep(0.30, 0.0, length(f - jit)) * land;
    float tw = 0.75 + 0.25 * sin(uTime * (0.7 + h * 2.0) + h * 40.0);
    float show = smoothstep(0.02, 0.34, z);
    vec3 lights = mix(AMBER * 1.1, TEAL, step(0.86, h)) * city * tw * (0.35 + 0.9 * hash(cell + 1.7));
    float haze = land * 0.030;
    vec3 ground = vec3(0.010, 0.022, 0.040) + TEAL * haze * 0.4;
    ground += (TEAL * 0.10 + AMBER * lit * 1.1) * exp(d * 16.0) * reach * power; // the air, seen edge on
    ground += TEAL * exp(d * 20.0) * 0.16 * uNight * pow(max(0.0, n.y), 6.0); // (and the aurora's light on the clouds)
    col += body * (ground + lights * show * 0.85);
  }

  // (a grain against the banding of such long, dark fades)
  col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.010;
  gl_FragColor = vec4(max(col, 0.0) * uK, body * uK);
}
`;

  // The jump: streaks of light rushing past from the vanishing point, each a thin quad
  // laid along its own way.
  const WARP_VS = `
precision highp float;
attribute vec4 aSeed;   // angle, distance from the axis, phase, rand
attribute vec2 aCorner; // x side (-1, 1), y end (0 tail, 1 head)
uniform mat4 uProj;
uniform float uTime;
uniform float uK;
uniform float uAspect;
uniform float uThin;    // half a streak's width, in clip units
varying vec3 vC;
varying float vA;
void main() {
  float ang = aSeed.x * 6.2831853;
  float rad = 1.3 + aSeed.y * aSeed.y * 15.0;
  float run = 1.0 - fract(aSeed.z + uTime * (0.55 + aSeed.w * 0.5));
  float z = -2.0 - run * 62.0;
  float len = (0.6 + 13.0 * uK) * (0.6 + aSeed.w * 0.8);
  vec2 xy = vec2(cos(ang), sin(ang)) * rad;
  vec4 a = uProj * vec4(xy, z - len, 1.0);
  vec4 b = uProj * vec4(xy, min(z, -1.2), 1.0);
  vec4 o = aCorner.y < 0.5 ? a : b;
  vec2 dir = normalize((b.xy / b.w - a.xy / a.w) * vec2(uAspect, 1.0) + 1e-5);
  vec2 nrm = vec2(-dir.y / uAspect, dir.x);
  float w = uThin * (0.7 + 14.0 / o.w) * (aCorner.y < 0.5 ? 0.25 : 1.0);
  o.xy += nrm * aCorner.x * w * o.w;
  gl_Position = o;
  vec3 teal = vec3(0.388, 0.902, 0.824);
  vC = aSeed.w > 0.90 ? vec3(1.0, 0.70, 0.36) : mix(teal, vec3(0.90, 0.97, 1.0), aSeed.w);
  vA = aCorner.y * smoothstep(64.0, 34.0, -z) * uK;
}
`;

  const WARP_FS = `
precision mediump float;
varying vec3 vC;
varying float vA;
void main() {
  gl_FragColor = vec4(vC * vA * vA * 0.95, 1.0);
}
`;

  // Sparks fired when the contact form is sent: analytic flight, no CPU simulation.
  const SPARK_VS = `
precision highp float;
attribute vec4 aSeed;
uniform mat4 uProj;
uniform mat4 uView;
uniform float uT;
uniform vec3 uOrigin;
uniform float uScale;
uniform float uPx;
varying vec3 vC;
void main() {
  float ang = aSeed.x * 6.2831853;
  float th = aSeed.y * 0.4538;
  float speed = 12.0 + aSeed.z * 16.0;
  vec3 v0 = vec3(cos(ang) * sin(th), sin(ang) * sin(th), cos(th)) * speed + vec3(0.0, 1.2 + aSeed.w * 2.2, 4.0);
  float k = 3.08;
  float travel = (1.0 - exp(-k * uT)) / k;
  vec3 wobble = vec3(sin(uT * 10.0 + aSeed.x * 50.0), cos(uT * 8.0 + aSeed.y * 50.0), 0.0) * 0.3 * uT;
  vec3 p = uOrigin + vec3(aSeed.x - 0.5, aSeed.y - 0.5, 0.0) * 0.4 + v0 * travel + wobble;
  vec4 mv = uView * vec4(p, 1.0);
  gl_Position = uProj * mv;
  float dist = -mv.z;
  float life = clamp(1.0 - uT / (1.0 + aSeed.w * 0.6), 0.0, 1.0);
  gl_PointSize = clamp(0.88 * uScale / max(dist, 0.5), 1.0, 48.0 * uPx);
  vC = mix(vec3(0.914, 0.945, 0.969), vec3(1.0, 0.702, 0.361), clamp(uT * 1.6, 0.0, 1.0)) * life * smoothstep(0.8, 3.0, dist);
}
`;

  const SPARK_FS = `
precision mediump float;
varying vec3 vC;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float g = clamp(1.0 - d * 2.0, 0.0, 1.0);
  gl_FragColor = vec4(vC * g * g, 1.0);
}
`;

  // ---------------------------------------------------------------------------
  // Small helpers
  // ---------------------------------------------------------------------------
  function mulberry32(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  function perspective(out, fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2);
    const nf = 1 / (near - far);
    out.fill(0);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = 2 * far * near * nf;
    return out;
  }

  // Writes the view matrix and keeps the camera basis for unprojecting rays.
  function lookAt(out, basis, eye, target) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let len = Math.hypot(zx, zy, zz) || 1;
    zx /= len; zy /= len; zz /= len;
    // x = normalize(cross(up(0,1,0), z))
    let xx = zz, xy = 0, xz = -zx;
    len = Math.hypot(xx, xy, xz) || 1;
    xx /= len; xy /= len; xz /= len;
    // y = cross(z, x)
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;
    out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
    out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
    out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
    out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    out[15] = 1;
    basis.x[0] = xx; basis.x[1] = xy; basis.x[2] = xz;
    basis.y[0] = yx; basis.y[1] = yy; basis.y[2] = yz;
    basis.z[0] = zx; basis.z[1] = zy; basis.z[2] = zz;
    return out;
  }

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }

  function program(gl, vsSrc, fsSrc) {
    const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    return { p, vs, fs };
  }

  function checkProgram(gl, prog) {
    if (gl.getProgramParameter(prog.p, gl.LINK_STATUS)) return true;
    console.error('[abyss]', gl.getShaderInfoLog(prog.vs) || '', gl.getShaderInfoLog(prog.fs) || '', gl.getProgramInfoLog(prog.p) || '');
    return false;
  }

  function uniforms(gl, p, names) {
    const u = {};
    names.forEach((n) => { u[n] = gl.getUniformLocation(p, n); });
    return u;
  }

  // ---------------------------------------------------------------------------
  // Geometry: every target layout is baked once into one interleaved buffer.
  // The order is shuffled so that drawing the first N vertices is a fair sample,
  // which is how quality drops on slow devices without rebuilding anything.
  // ---------------------------------------------------------------------------
  const STRIDE = 13; // aField 3, aNode 3, aNodeEnd 3, aData 4

  function buildParticles(count, rnd) {
    const ROWS = 12;
    const COLS = Math.max(2, Math.round(count / ROWS));
    count = COLS * ROWS;
    const FIELD_W = 30, FIELD_H = 17;

    const field = new Float32Array(count * 3);
    const node = new Float32Array(count * 3);
    const nodeEnd = new Float32Array(count * 3);
    const data = new Float32Array(count * 4);

    let k = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        field[k * 3] = (c / (COLS - 1) - 0.5) * FIELD_W;
        field[k * 3 + 1] = (r / (ROWS - 1) - 0.5) * FIELD_H;
        field[k * 3 + 2] = (rnd() - 0.5) * 12;
        data[k * 4] = rnd();
        k++;
      }
    }

    // (what a mote is out in the field: most of them full, some small)
    for (let i = 0; i < count; i++) data[i * 4 + 1] = i % 8 < 6 ? 0 : i % 8 === 6 ? 6 : 2;

    // Neural net: nodes on a jittered grid, each linked to its 3-5 nearest neighbours.
    const NC = 16, NR = 6;
    const nodes = [];
    for (let r = 0; r < NR; r++) {
      for (let c = 0; c < NC; c++) {
        nodes.push([
          (c / (NC - 1) - 0.5) * 48 + (rnd() - 0.5) * 1.5,
          (r / (NR - 1) - 0.5) * 26 + (rnd() - 0.5) * 1.5,
          (rnd() - 0.5) * 16 - 0.5,
        ]);
      }
    }
    const edges = [];
    const seen = new Set();
    for (let i = 0; i < nodes.length; i++) {
      const d = [];
      for (let j = 0; j < nodes.length; j++) {
        if (i !== j) d.push([Math.hypot(nodes[i][0] - nodes[j][0], nodes[i][1] - nodes[j][1], nodes[i][2] - nodes[j][2]), j]);
      }
      d.sort((a, b) => a[0] - b[0]);
      const links = 3 + (rnd() < 0.5 ? 2 : 0);
      for (let q = 0; q < links; q++) {
        const j = d[q][1];
        const key = i < j ? i + '_' + j : j + '_' + i;
        if (!seen.has(key)) { seen.add(key); edges.push([i, j]); }
      }
    }
    const phase = nodes.map(() => rnd());
    let cores = 0;
    for (let i = 0; i < count; i++) {
      const pick = rnd();
      let a, b, ph, core;
      if (pick < 0.3) {
        const id = cores++ % nodes.length;
        const u = rnd() * 2 - 1, th = rnd() * TAU, s = Math.sqrt(Math.max(0, 1 - u * u));
        const rad = 0.006 + data[i * 4] * data[i * 4] * 0.03;
        const n = nodes[id];
        a = b = [n[0] + s * Math.cos(th) * rad, n[1] + u * rad, n[2] + s * Math.sin(th) * rad];
        ph = phase[id];
        core = 1;
      } else if (pick < 0.9) {
        const e = edges[i % edges.length];
        a = nodes[e[0]];
        b = nodes[e[1]];
        ph = phase[e[0]];
        core = 0.5;
      } else {
        a = b = [(rnd() - 0.5) * 52, (rnd() - 0.5) * 30, (rnd() - 0.5) * 20 - 2];
        ph = rnd();
        core = 0;
      }
      node.set(a, i * 3);
      nodeEnd.set(b, i * 3);
      data[i * 4 + 2] = ph;
      data[i * 4 + 3] = core;
    }

    // Interleave in a shuffled order.
    const order = new Uint32Array(count);
    for (let i = 0; i < count; i++) order[i] = i;
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }
    const out = new Float32Array(count * STRIDE);
    for (let n = 0; n < count; n++) {
      const i = order[n];
      const o = n * STRIDE;
      out[o] = field[i * 3]; out[o + 1] = field[i * 3 + 1]; out[o + 2] = field[i * 3 + 2];
      out[o + 3] = node[i * 3]; out[o + 4] = node[i * 3 + 1]; out[o + 5] = node[i * 3 + 2];
      out[o + 6] = nodeEnd[i * 3]; out[o + 7] = nodeEnd[i * 3 + 1]; out[o + 8] = nodeEnd[i * 3 + 2];
      out[o + 9] = data[i * 4]; out[o + 10] = data[i * 4 + 1]; out[o + 11] = data[i * 4 + 2]; out[o + 12] = data[i * 4 + 3];
    }
    return { data: out, count };
  }

  // The sky's stars: most of them faint, a few bright; near half lie along the galaxy.
  const N_STARS = 2600;
  function buildStars(rnd) {
    const out = new Float32Array(N_STARS * 6);
    for (let i = 0; i < N_STARS; i++) {
      let x = (rnd() - 0.5) * 2.3, y = (rnd() - 0.5) * 2.3, d = 0.12 + rnd() * rnd() * 0.88;
      if (i % 9 < 4) {
        // (the band of the painted galaxy, where the first screen has it, going by with it)
        const g = Math.sqrt(-2 * Math.log(1 - rnd() * 0.999)) * Math.cos(rnd() * TAU);
        y = 0.24 + x * 0.72 + g * 0.24;
        y = ((((y + 1.15) % 2.3) + 2.3) % 2.3) - 1.15;
        d = 0.35;
      }
      const mag = i < 26 ? 0.86 + rnd() * 0.14 : Math.pow(rnd(), 3.2) * 0.78;
      out.set([x, y, d, mag, rnd(), rnd()], i * 6);
    }
    return out;
  }

  // The constellations. Each star: x, y, size, tone (1: a person's decision); lines join
  // them by their places in the list. The order they light in is the lines' own.
  const FIGURES = {
    // the Conductor: someone standing, arms open, an amber star held up in one hand and
    // the agents' stars joined to it; another, for the heart
    conductor: {
      stars: [
        [0, 0.66, 0.42, 0], [0, 0.47, 0.2, 0], [-0.31, 0.37, 0.5, 0], [0.31, 0.4, 0.55, 0], [0, 0.27, 0.62, 1],
        [-0.15, -0.1, 0.3, 0], [0.15, -0.09, 0.34, 0], [-0.3, -0.36, 0.22, 0], [0.32, -0.34, 0.24, 0],
        [-0.42, -0.6, 0.4, 0], [0.44, -0.58, 0.4, 0], [0.53, 0.3, 0.3, 0], [0.63, 0.62, 1, 1],
        [0.42, 0.79, 0.3, 0], [0.57, 0.87, 0.24, 0], [0.76, 0.81, 0.34, 0], [0.8, 0.58, 0.26, 0],
        [-0.55, 0.17, 0.28, 0], [-0.73, 0.4, 0.6, 0], [-0.88, 0.55, 0.26, 0], [-0.93, 0.33, 0.3, 0], [-0.82, 0.13, 0.22, 0],
      ],
      lines: [[9, 7], [10, 8], [7, 5], [8, 6], [5, 6], [5, 4], [6, 4], [4, 1], [1, 2], [1, 3], [1, 0], [2, 17], [17, 18], [3, 11], [11, 12],
        [18, 19], [18, 20], [18, 21], [12, 13], [12, 14], [12, 15], [12, 16], [13, 14], [15, 16]],
    },
  };
  // The Way, for a timeline of so many stages and years (WAY_VS and WAYSTAR_VS place it).
  const RUNGS = 9;
  function buildWay(stages, years) {
    const seg = [], pts = [], corners = [-1, 0, 1, 0, -1, 1, -1, 1, 1, 0, 1, 1];
    const line = (a, b, kind, id) => { for (let c = 0; c < 6; c++) seg.push(a, b, kind, id, corners[c * 2], corners[c * 2 + 1]); };
    const from = -2.3, to = stages + 1.6, STEPS = 56;
    for (let side = 0; side < 2; side++) {
      for (let i = 0, n = Math.round((to - from) * STEPS); i < n; i++) line(from + i / STEPS, from + (i + 1) / STEPS, side, 0);
    }
    for (let id = Math.ceil(from * RUNGS); id <= to * RUNGS; id++) {
      if (((id % RUNGS) + RUNGS) % RUNGS === 0) continue; // (a stage's own star is there)
      line(0.03, 0.97, 2, id);
      pts.push(id, 0, 0.10 + 0.16 * ((id * 0.7548) % 1 + 1) % 0.26, Math.abs(id * 0.618) % 1, id, 1, 0.05, Math.abs(id * 0.37) % 1);
    }
    for (let i = 0, n = years * 14; i < n; i++) line(i / 14, (i + 1) / 14, 3, 0);
    for (let y = 0; y <= years; y++) line(0, 1, 4, y);
    for (let i = 0; i < stages; i++) { line(0, 1, 5, i); pts.push(i, 2, 1, i * 0.23); }
    return { seg: new Float32Array(seg), pts: new Float32Array(pts), nSeg: seg.length / 6, nPts: pts.length / 4 };
  }
  function buildFigure(f, rnd) {
    const depth = f.stars.map(() => 0.42 + rnd() * 0.5);
    const order = f.stars.map(() => -1), N = f.lines.length;
    const seg = new Float32Array(N * 6 * 10), corners = [-1, 0, 1, 0, -1, 1, -1, 1, 1, 0, 1, 1];
    f.lines.forEach(([a, b], i) => {
      const A = f.stars[a], B = f.stars[b], at = (i / N) * 0.86;
      if (order[a] < 0) order[a] = at;
      if (order[b] < 0) order[b] = at + 0.12;
      for (let c = 0; c < 6; c++) seg.set([A[0], A[1], B[0], B[1], depth[a], depth[b], at, Math.min(1, A[3] + B[3]) * 0.75, corners[c * 2], corners[c * 2 + 1]], (i * 6 + c) * 10);
    });
    const pts = new Float32Array(f.stars.length * 6);
    f.stars.forEach(([x, y, m, tone], i) => pts.set([x, y, depth[i], m, Math.max(0, order[i]), tone], i * 6));
    return { seg, pts, nSeg: N * 6, nPts: f.stars.length };
  }

  // Words for the code rain: 13 technologies, then 12 binary strings.
  const WORDS = [
    'ANGULAR', 'CSHARP', 'JAVA', 'REACT', 'PYTHON',
    'AMAZON', 'GOOGLE', 'AI', 'NODE', 'DOCKER',
    'TYPESCRIPT', 'KUBERNETES', 'NEXTJS',
    '10110', '01001', '11010', '00111', '10100',
    '11001', '01101', '10011', '00010', '11100',
    '01010', '10111',
  ];

  function drawAtlas() {
    const size = 1024;
    const cvs = document.createElement('canvas');
    cvs.width = size;
    cvs.height = size;
    const ctx = cvs.getContext('2d');
    const cell = size / 5;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    WORDS.forEach((w, i) => {
      const x = (i % 5) * cell + cell / 2;
      const y = Math.floor(i / 5) * cell + cell / 2;
      const n = w.length;
      const fs = n > 8 ? 20 : n > 5 ? 24 : 32;
      ctx.font = `500 ${fs}px "JetBrains Mono", ui-monospace, "Courier New", monospace`;
      const y0 = y - ((n - 1) * fs) / 2;
      for (let c = 0; c < n; c++) ctx.fillText(w[c], x, y0 + c * fs);
    });
    return cvs;
  }

  // ---------------------------------------------------------------------------
  // Engine
  // ---------------------------------------------------------------------------
  function create(canvas, opts) {
    opts = opts || {};
    // No GPU (software rendering) means a slow, hot page: those visitors get the static sea instead.
    const over = !!opts.gl; // (drawn over another picture: see render)
    const gl = opts.gl || canvas.getContext('webgl', {
      failIfMajorPerformanceCaveat: true,
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    if (!gl) return null;

    const reduced = !!opts.reducedMotion;
    const maxCount = opts.count || 6000;
    const parallel = gl.getExtension('KHR_parallel_shader_compile');

    // Scene weights ease toward their targets. Rates are per second.
    // (home: the planet by night, under the hero; leave: how far below it has been left;
    // sky: how bright the galaxy; climb: how far up the page has taken the view, in half
    // heights)
    const keys = ['morph', 'matrix', 'neural', 'grid', 'welcome', 'tide', 'orbit', 'warp', 'beat', 'phase', 'layer', 'road', 'dawn', 'sink', 'home', 'leave', 'sky', 'climb'];
    const value = { home: 0, leave: 0, sky: 0, climb: 0, morph: 0, matrix: 0, neural: 0, grid: 0, welcome: 0, tide: 0, orbit: 0, warp: 0, beat: 0, phase: 0, layer: 0, road: 0, dawn: 0, sink: 0 };
    const target = Object.assign({}, value);
    const rate = { morph: 12, matrix: 10, neural: 10, grid: 6, welcome: 5, tide: 2.4, orbit: 9, warp: 9, beat: 9, phase: 5, layer: 6, road: 9, dawn: 2, sink: 4, home: 6, leave: 10, sky: 3, climb: 9 };
    // the Way: the stage in front, its radius, rise and turn (CSS pixels, radians), the years
    // lived in that stage, how far the page has slid it down the view, how bright it is
    const way = { f: 0, r: 470, rise: 220, turn: Math.PI / 2, from: 0, to: 1, y: 0, k: 1, yaw: 0, pitch: 0 };
    const stages = opts.stages || 4, years = opts.years || 13;
    const chart = { x: 1, y: 0, s: 1, k: 1, draw: reduced ? 2 : 0 }; // where the Conductor stands (half heights), how bright, how much of it is drawn
    const stage = { x: 0.48, k: 1 }; // where the orbit formations stand (share of the half width) and how bright

    const cam = { x: 0, y: 0, z: 13 };          // eased camera position
    const rig = { x: 0, y: 0, z: 13 };          // camera target (detail view moves it)
    const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
    let lookX = 0;
    let time = reduced ? 7.0 : 0;
    let loader = reduced ? 0 : 1;
    let load = reduced ? 1 : 0;
    let introClock = 0;
    let pulse = 0;
    let shake = 0;
    let sparkT = -1, step = 0;
    const pulseOrigin = [0, 0, 0];
    const sparkOrigin = [0, 0, 0];
    let haloEl = null;
    const halo = [0, 0, 2, 1.2];
    const haloCursor = [0, 0, 100];
    const HALO_Z = 6;

    let cssW = 1, cssH = 1, dpr = 1, aspect = 1;
    let quality = { dpr: opts.dpr || 1, count: maxCount };
    const FOV = (60 * Math.PI) / 180;

    const proj = new Float32Array(16);
    const view = new Float32Array(16);
    const basis = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
    const eye = [0, 0, 13];
    const look = [0, 0, 0];

    if (opts.from) {
      // (it takes over from another, in mid-scene)
      const o = opts.from.state;
      Object.assign(value, o.value);
      Object.assign(target, o.target);
      Object.assign(way, o.way);
      Object.assign(chart, o.chart);
      Object.assign(stage, o.stage);
      Object.assign(pointer, o.pointer);
      time = o.time;
      loader = 0;
      load = 1;
    }

    let ready = false, lost = false;
    let P, S, K, D, W, B, Y, T, C, V, X, pBuf, sBuf, kBuf, dBuf, wBuf, figures, helix, nebula, atlas, atlasReady = false, count = 0;
    let uP, uS, uK, uD, uW, uY, uT, uC, uV, uX, aP, aS, aK, aD, aW, aB, aY, aT, aC, aV, aX;
    const N_WARP = 620;

    function init() {
      const rnd = mulberry32(20131015);
      P = program(gl, PARTICLE_VS, PARTICLE_FS);
      K = program(gl, SPARK_VS, SPARK_FS);
      W = program(gl, WARP_VS, WARP_FS);
      if (!over) {
        S = program(gl, STAR_VS, STAR_FS);
        D = program(gl, DAWN_VS, DAWN_FS);
        B = program(gl, DAWN_VS, BAKE_FS);
        Y = program(gl, DAWN_VS, SKY_FS);
      }
      T = program(gl, THREAD_VS, THREAD_FS);
      C = program(gl, BEACON_VS, BEACON_FS);
      V = program(gl, WAY_VS, WAY_FS);
      X = program(gl, WAYSTAR_VS, BEACON_FS);

      const built = buildParticles(maxCount, rnd);
      count = built.count;
      quality.count = Math.min(quality.count, count);
      pBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
      gl.bufferData(gl.ARRAY_BUFFER, built.data, gl.STATIC_DRAW);

      sBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, sBuf);
      gl.bufferData(gl.ARRAY_BUFFER, buildStars(mulberry32(2027)), gl.STATIC_DRAW);

      const put = (data) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
      const stock = (f) => ({ seg: put(f.seg), pts: put(f.pts), nSeg: f.nSeg, nPts: f.nPts });
      figures = {};
      for (const name of Object.keys(FIGURES)) figures[name] = stock(buildFigure(FIGURES[name], mulberry32(77)));
      helix = stock(buildWay(stages, years));

      const sparks = new Float32Array(320 * 4);
      for (let i = 0; i < sparks.length; i++) sparks[i] = rnd();
      kBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, kBuf);
      gl.bufferData(gl.ARRAY_BUFFER, sparks, gl.STATIC_DRAW);

      dBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, dBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // (one big triangle)

      const warp = new Float32Array(N_WARP * 6 * 6);
      const corners = [-1, 0, 1, 0, -1, 1, -1, 1, 1, 0, 1, 1];
      for (let i = 0; i < N_WARP; i++) {
        const seed = [rnd(), rnd(), rnd(), rnd()];
        for (let c = 0; c < 6; c++) warp.set([...seed, corners[c * 2], corners[c * 2 + 1]], (i * 6 + c) * 6);
      }
      wBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, wBuf);
      gl.bufferData(gl.ARRAY_BUFFER, warp, gl.STATIC_DRAW);

      // 1x1 placeholder until the word atlas is drawn (only needed by the projects rain).
      atlas = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, atlas);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.ALPHA, 1, 1, 0, gl.ALPHA, gl.UNSIGNED_BYTE, new Uint8Array([0]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      atlasReady = false;

      if (!over) {
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.clearColor(5 / 255, 8 / 255, 16 / 255, 1);
      }
      ready = false;
    }

    // Programs link in the background when the browser supports it, so the first
    // frames never stall the main thread; until then the canvas simply stays dark.
    function finishInit() {
      if (parallel && !gl.getProgramParameter(P.p, parallel.COMPLETION_STATUS_KHR)) return false;
      if (![P, K, W, T, C, V, X].concat(over ? [] : [S, D, B, Y]).every((prog) => checkProgram(gl, prog))) {
        lost = true;
        return false;
      }
      uP = uniforms(gl, P.p, ['uProj', 'uView', 'uTime', 'uMorph', 'uMatrix', 'uNeural', 'uGrid', 'uWelcome', 'uLoader', 'uLoad', 'uPulse', 'uPulseOrigin', 'uStory', 'uYears', 'uSee', 'uLook', 'uCursor', 'uPx', 'uTide', 'uHalo', 'uHaloZ', 'uHaloCursor', 'uAtlas', 'uOrbit', 'uBeat', 'uPhase', 'uLayer', 'uRoad', 'uDust', 'uStage']);
      uK = uniforms(gl, K.p, ['uProj', 'uView', 'uT', 'uOrigin', 'uScale', 'uPx']);
      aP = ['aField', 'aNode', 'aNodeEnd', 'aData'].map((n) => gl.getAttribLocation(P.p, n));
      uT = uniforms(gl, T.p, ['uAspect', 'uH', 'uPx', 'uDraw', 'uPar', 'uAt', 'uTime', 'uK', 'uCursor']);
      aT = ['aSeg', 'aEnd', 'aCorner'].map((n) => gl.getAttribLocation(T.p, n));
      uC = uniforms(gl, C.p, ['uAspect', 'uH', 'uDraw', 'uPar', 'uAt', 'uTime', 'uK', 'uCursor']);
      aC = ['aStar', 'aInfo'].map((n) => gl.getAttribLocation(C.p, n));
      uV = uniforms(gl, V.p, ['uStory', 'uYears', 'uSee', 'uLook', 'uTime']);
      aV = ['aSeg', 'aCorner'].map((n) => gl.getAttribLocation(V.p, n));
      uX = uniforms(gl, X.p, ['uStory', 'uYears', 'uSee', 'uLook', 'uTime', 'uPx']);
      aX = [gl.getAttribLocation(X.p, 'aStar')];
      aK = gl.getAttribLocation(K.p, 'aSeed');
      uW = uniforms(gl, W.p, ['uProj', 'uTime', 'uK', 'uAspect', 'uThin']);
      aW = ['aSeed', 'aCorner'].map((n) => gl.getAttribLocation(W.p, n));
      if (!over) {
        uS = uniforms(gl, S.p, ['uAspect', 'uTime', 'uClimb', 'uPx', 'uK', 'uPar']);
        aS = ['aPos', 'aTint'].map((n) => gl.getAttribLocation(S.p, n));
        uY = uniforms(gl, Y.p, ['uNeb', 'uAspect', 'uTime', 'uK', 'uClimb', 'uChart', 'uH', 'uPar', 'uAt']);
        aY = gl.getAttribLocation(Y.p, 'aPos');
        aB = gl.getAttribLocation(B.p, 'aPos');
        uD = uniforms(gl, D.p, ['uAspect', 'uTime', 'uK', 'uDawn', 'uSink', 'uNight']);
        aD = gl.getAttribLocation(D.p, 'aPos');
        paintNebula();
      }
      ready = true;
      return true;
    }

    // One big triangle over the view, for whatever is drawn on all of it.
    function fill(attr) {
      gl.bindBuffer(gl.ARRAY_BUFFER, dBuf);
      gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disableVertexAttribArray(attr);
    }

    // The clouds, painted once (it repeats mirrored, so the page can climb as far as it likes).
    function paintNebula() {
      const size = maxCount > 4000 ? 1024 : 512;
      nebula = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, nebula);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, nebula, 0);
      gl.viewport(0, 0, size, size);
      gl.disable(gl.BLEND);
      gl.useProgram(B.p);
      fill(aB);
      gl.enable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fb);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    function lay(attrs, sizes, stride) {
      let off = 0;
      attrs.forEach((a, i) => { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, sizes[i], gl.FLOAT, false, stride * 4, off * 4); off += sizes[i]; });
    }

    // Where the Way is now, for a shader that lays something on it.
    function setHelix(u, k) {
      gl.uniform4f(u.uStory, way.f, way.r, way.rise, way.turn);
      gl.uniform4f(u.uYears, way.from, way.to, k, stages - 1);
      gl.uniform3f(u.uSee, cssW, cssH, way.y);
      gl.uniform2f(u.uLook, way.yaw, way.pitch);
    }
    function drawWay(k) {
      gl.useProgram(V.p);
      setHelix(uV, k);
      gl.uniform1f(uV.uTime, time);
      gl.bindBuffer(gl.ARRAY_BUFFER, helix.seg);
      lay(aV, [4, 2], 6);
      gl.drawArrays(gl.TRIANGLES, 0, helix.nSeg);
      aV.forEach((a) => gl.disableVertexAttribArray(a));
      gl.useProgram(X.p);
      setHelix(uX, k);
      gl.uniform1f(uX.uTime, time);
      gl.uniform1f(uX.uPx, dpr);
      gl.bindBuffer(gl.ARRAY_BUFFER, helix.pts);
      lay(aX, [4], 4);
      gl.drawArrays(gl.POINTS, 0, helix.nPts);
      aX.forEach((a) => gl.disableVertexAttribArray(a));
    }

    // A constellation: its threads, then its stars.
    const par = [0, 0], at = [0, 0, 1];
    function drawFigure(f, draw, k) {
      const H = cssH * dpr, cx = pointer.sx * aspect, cy = pointer.sy;
      const common = (u) => {
        gl.uniform1f(u.uAspect, aspect);
        gl.uniform1f(u.uH, H);
        gl.uniform1f(u.uTime, time);
        gl.uniform1f(u.uDraw, draw);
        gl.uniform1f(u.uK, k);
        gl.uniform2fv(u.uPar, par);
        gl.uniform3fv(u.uAt, at);
        gl.uniform2f(u.uCursor, cx, cy);
      };
      gl.useProgram(T.p);
      common(uT);
      gl.uniform1f(uT.uPx, dpr);
      gl.bindBuffer(gl.ARRAY_BUFFER, f.seg);
      lay(aT, [4, 4, 2], 10);
      gl.drawArrays(gl.TRIANGLES, 0, f.nSeg);
      aT.forEach((a) => gl.disableVertexAttribArray(a));
      gl.useProgram(C.p);
      common(uC);
      gl.bindBuffer(gl.ARRAY_BUFFER, f.pts);
      lay(aC, [4, 2], 6);
      gl.drawArrays(gl.POINTS, 0, f.nPts);
      aC.forEach((a) => gl.disableVertexAttribArray(a));
    }

    function ensureAtlas() {
      if (atlasReady) return;
      atlasReady = true;
      const paint = () => {
        if (lost) return;
        gl.bindTexture(gl.TEXTURE_2D, atlas);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.ALPHA, gl.ALPHA, gl.UNSIGNED_BYTE, drawAtlas());
      };
      if (document.fonts && document.fonts.load) {
        document.fonts.load('500 32px "JetBrains Mono"').then(paint, paint);
      } else {
        paint();
      }
    }

    function applySize() {
      dpr = quality.dpr;
      aspect = cssW / cssH;
      perspective(proj, FOV, aspect, 0.1, 100);
      if (over) return; // (the canvas is another's)
      const w = Math.max(1, Math.round(cssW * dpr));
      const h = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
    }

    function resize(w, h) {
      cssW = Math.max(1, w);
      cssH = Math.max(1, h);
      applySize();
    }

    // Screen point (CSS px) -> world point on the plane z = planeZ.
    function unproject(px, py, planeZ, out) {
      const nx = (px / cssW) * 2 - 1;
      const ny = 1 - (py / cssH) * 2;
      const tan = Math.tan(FOV / 2);
      const dx = -basis.z[0] + basis.x[0] * nx * tan * aspect + basis.y[0] * ny * tan;
      const dy = -basis.z[1] + basis.x[1] * nx * tan * aspect + basis.y[1] * ny * tan;
      const dz = -basis.z[2] + basis.x[2] * nx * tan * aspect + basis.y[2] * ny * tan;
      const t = Math.abs(dz) < 1e-5 ? 0 : (planeZ - eye[2]) / dz;
      out[0] = eye[0] + dx * t;
      out[1] = eye[1] + dy * t;
      out[2] = eye[2] + dz * t;
      return out;
    }

    function updateHalo() {
      if (!haloEl) return;
      const r = haloEl.getBoundingClientRect();
      const c = unproject(r.left + r.width / 2, r.top + r.height / 2, HALO_Z, [0, 0, 0]);
      const depth = Math.abs(eye[2] - HALO_Z);
      const worldPerPx = (2 * Math.tan(FOV / 2) * depth) / cssH;
      halo[0] = c[0];
      halo[1] = c[1];
      halo[2] = (r.width / 2) * worldPerPx;
      halo[3] = (r.height / 2) * worldPerPx;
      unproject(((pointer.x + 1) / 2) * cssW, ((1 - pointer.y) / 2) * cssH, HALO_Z, haloCursor);
    }

    // k: over another picture, how much of the figures shows (the jump's streaks always do)
    function render(dt, k = 1) {
      if (lost) return;
      if (!ready && !finishInit()) return;
      if (over) {
        // (light added to what is there: the one factor dims them all)
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.CULL_FACE);
        gl.disable(gl.SCISSOR_TEST);
        gl.enable(gl.BLEND);
        gl.blendColor(0, 0, 0, k);
        gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE);
      }
      dt = step = Math.min(Math.max(dt, 0), 0.05);
      if (!reduced) time += dt;

      // intro: charge for 0.55 s, then burst into the field
      if (loader > 0) {
        introClock += dt;
        load = clamp01(introClock / 0.55);
        if (introClock > 0.55) {
          const t = clamp01((introClock - 0.55) / 0.9);
          loader = Math.pow(1 - t, 3);
          if (t >= 1) loader = 0;
        }
      }

      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        const a = reduced ? 1 : 1 - Math.exp(-rate[k] * dt);
        value[k] += (target[k] - value[k]) * a;
        if (Math.abs(target[k] - value[k]) < 1e-4) value[k] = target[k];
      }
      if (value.matrix > 0.001) ensureAtlas();

      const follow = reduced ? 1 : 1 - Math.exp(-8 * dt);
      pointer.sx += (pointer.x - pointer.sx) * follow;
      pointer.sy += (pointer.y - pointer.sy) * follow;
      pulse = Math.max(0, pulse - dt * 0.7);

      const parallax = (1 - value.morph) * (reduced ? 0 : 1);
      const camK = reduced ? 1 : 1 - Math.exp(-5 * dt);
      cam.x += (rig.x + pointer.sx * 0.6 * parallax - cam.x) * camK;
      cam.y += (rig.y + pointer.sy * 0.4 * parallax - cam.y) * camK;
      cam.z += (rig.z - cam.z) * camK;
      eye[0] = cam.x; eye[1] = cam.y; eye[2] = cam.z;
      if (shake > 0.01) {
        eye[0] += (Math.random() - 0.5) * shake;
        eye[1] += (Math.random() - 0.5) * shake;
        eye[2] += (Math.random() - 0.5) * shake * 0.5;
        shake *= Math.exp(-6.3 * dt);
      }
      lookX += (rig.x * 0.5 - lookX) * camK;
      look[0] = lookX;
      lookAt(view, basis, eye, look);
      if (value.tide > 0.001) updateHalo();

      if (!over) gl.clear(gl.COLOR_BUFFER_BIT);

      // the sky: the galaxy's clouds, then the stars
      par[0] = cam.x * 0.075;
      par[1] = cam.y * 0.075;
      const climb = value.climb, H = cssH * dpr;
      const seen = value.home * (1 - clamp01(value.leave * 1.5)) * chart.k; // (the Conductor: there with the hero)
      if (loader === 0 && value.home > 0.4 && chart.draw < 2) chart.draw += dt / 2.8;
      if (!over) drawSky(climb, H, seen);

      // the constellations
      if (k > 0.004) {
        if (seen > 0.004 && chart.draw > 0) {
          at[0] = chart.x; at[1] = chart.y - climb * 0.5; at[2] = chart.s;
          drawFigure(figures.conductor, chart.draw, seen);
        }
        const drawn = clamp01(value.morph * 2 - 1) * (1 - value.matrix) * (1 - value.grid) * way.k;
        if (drawn > 0.004) drawWay(drawn);
      }
      if (!over) drawPlanet();
      if (k > 0.004) drawSea();
      drawJump();
    }

    function drawSky(climb, H, seen) {
      gl.useProgram(Y.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, nebula);
      gl.uniform1i(uY.uNeb, 0);
      gl.uniform1f(uY.uAspect, aspect);
      gl.uniform1f(uY.uTime, time);
      gl.uniform1f(uY.uK, value.sky);
      gl.uniform1f(uY.uClimb, climb);
      gl.uniform1f(uY.uChart, seen * clamp01(chart.draw * 1.4 - 0.2));
      gl.uniform1f(uY.uH, H);
      gl.uniform2fv(uY.uPar, par);
      gl.uniform3f(uY.uAt, chart.x, chart.y + 0.12 * chart.s - climb * 0.5, chart.s);
      fill(aY);

      gl.useProgram(S.p);
      gl.uniform1f(uS.uAspect, aspect);
      gl.uniform1f(uS.uTime, time);
      gl.uniform1f(uS.uClimb, climb);
      gl.uniform1f(uS.uPx, dpr);
      gl.uniform1f(uS.uK, 0.3 + 0.7 * value.sky);
      gl.uniform2fv(uS.uPar, par);
      gl.bindBuffer(gl.ARRAY_BUFFER, sBuf);
      gl.enableVertexAttribArray(aS[0]);
      gl.vertexAttribPointer(aS[0], 4, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(aS[1]);
      gl.vertexAttribPointer(aS[1], 2, gl.FLOAT, false, 24, 16);
      gl.drawArrays(gl.POINTS, 0, N_STARS);
      gl.disableVertexAttribArray(aS[0]);
      gl.disableVertexAttribArray(aS[1]);

    }

    function drawPlanet() {
      // the planet, over the stars: by night under the hero, at dawn in the orbit area
      const ground = Math.max(value.orbit, value.home);
      if (ground > 0.001) {
        const night = value.home / (value.home + value.orbit);
        gl.useProgram(D.p);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1f(uD.uAspect, aspect);
        gl.uniform1f(uD.uTime, time);
        gl.uniform1f(uD.uK, ground);
        gl.uniform1f(uD.uDawn, value.dawn * (1 - night));
        gl.uniform1f(uD.uSink, value.sink + (value.leave * 4.4 - value.sink) * night);
        gl.uniform1f(uD.uNight, night);
        fill(aD);
        gl.blendFunc(gl.ONE, gl.ONE);
      }
    }

    function drawSea() {
      gl.useProgram(P.p);
      gl.uniformMatrix4fv(uP.uProj, false, proj);
      gl.uniformMatrix4fv(uP.uView, false, view);
      gl.uniform1f(uP.uTime, time);
      gl.uniform1f(uP.uMorph, value.morph);
      gl.uniform1f(uP.uMatrix, value.matrix);
      gl.uniform1f(uP.uNeural, value.neural);
      gl.uniform1f(uP.uGrid, value.grid);
      gl.uniform1f(uP.uWelcome, value.welcome);
      gl.uniform1f(uP.uLoader, loader);
      gl.uniform1f(uP.uLoad, load);
      gl.uniform1f(uP.uPulse, pulse);
      gl.uniform3fv(uP.uPulseOrigin, pulseOrigin);
      setHelix(uP, way.k);
      gl.uniform2f(uP.uCursor, pointer.sx, pointer.sy);
      gl.uniform1f(uP.uPx, dpr);
      gl.uniform1f(uP.uTide, value.tide);
      gl.uniform4fv(uP.uHalo, halo);
      gl.uniform1f(uP.uHaloZ, HALO_Z);
      gl.uniform3fv(uP.uHaloCursor, haloCursor);
      gl.uniform1f(uP.uOrbit, value.orbit);
      gl.uniform1f(uP.uBeat, value.beat);
      gl.uniform1f(uP.uPhase, value.phase);
      gl.uniform1f(uP.uLayer, value.layer);
      gl.uniform1f(uP.uRoad, value.road);
      gl.uniform1f(uP.uDust, value.home);
      gl.uniform3f(uP.uStage, Math.tan(FOV / 2) * 13 * aspect, stage.x, stage.k);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlas);
      gl.uniform1i(uP.uAtlas, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
      const sizes = [3, 3, 3, 4];
      let off = 0;
      for (let i = 0; i < 4; i++) {
        if (aP[i] >= 0) {
          gl.enableVertexAttribArray(aP[i]);
          gl.vertexAttribPointer(aP[i], sizes[i], gl.FLOAT, false, STRIDE * 4, off * 4);
        }
        off += sizes[i];
      }
      gl.drawArrays(gl.POINTS, 0, Math.min(quality.count, count));
      for (let i = 0; i < 4; i++) if (aP[i] >= 0) gl.disableVertexAttribArray(aP[i]);

    }

    function drawJump() {
      // the jump's streaks
      if (value.warp > 0.004) {
        if (over) gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(W.p);
        gl.uniformMatrix4fv(uW.uProj, false, proj);
        gl.uniform1f(uW.uTime, time);
        gl.uniform1f(uW.uK, value.warp);
        gl.uniform1f(uW.uAspect, aspect);
        gl.uniform1f(uW.uThin, 1.5 / cssH);
        gl.bindBuffer(gl.ARRAY_BUFFER, wBuf);
        gl.enableVertexAttribArray(aW[0]);
        gl.vertexAttribPointer(aW[0], 4, gl.FLOAT, false, 24, 0);
        gl.enableVertexAttribArray(aW[1]);
        gl.vertexAttribPointer(aW[1], 2, gl.FLOAT, false, 24, 16);
        gl.drawArrays(gl.TRIANGLES, 0, N_WARP * 6);
        gl.disableVertexAttribArray(aW[0]);
        gl.disableVertexAttribArray(aW[1]);
      }

      // sparks of a sent message
      if (sparkT >= 0) {
        sparkT += step;
        if (sparkT > 1.8) {
          sparkT = -1;
        } else {
          gl.useProgram(K.p);
          gl.uniformMatrix4fv(uK.uProj, false, proj);
          gl.uniformMatrix4fv(uK.uView, false, view);
          gl.uniform1f(uK.uT, sparkT);
          gl.uniform3fv(uK.uOrigin, sparkOrigin);
          gl.uniform1f(uK.uScale, cssH * 0.5 * dpr);
          gl.uniform1f(uK.uPx, dpr);
          gl.bindBuffer(gl.ARRAY_BUFFER, kBuf);
          gl.enableVertexAttribArray(aK);
          gl.vertexAttribPointer(aK, 4, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.POINTS, 0, 320);
          gl.disableVertexAttribArray(aK);
        }
      }
    }

    if (!over) canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      lost = true;
      ready = false;
    });
    if (!over) canvas.addEventListener('webglcontextrestored', () => {
      lost = false;
      init();
      applySize();
    });

    init();

    return {
      gl,
      target,
      value,
      get busy() {
        // true while anything is still moving toward its target (used by reduced motion)
        if (!ready || loader > 0 || pulse > 0 || sparkT >= 0 || shake > 0.01) return true;
        for (let i = 0; i < keys.length; i++) if (value[keys[i]] !== target[keys[i]]) return true;
        return Math.abs(cam.x - rig.x) > 1e-3 || Math.abs(cam.z - rig.z) > 1e-3 || Math.abs(lookX - rig.x * 0.5) > 1e-3;
      },
      get quality() { return quality; },
      get state() { return { value, target, way, chart, stage, pointer, time }; },
      most: maxCount,
      setQuality(q) {
        quality = { dpr: q.dpr, count: Math.min(q.count, count || q.count) };
        applySize();
      },
      resize,
      render,
      setWay(w) { Object.assign(way, w); },
      setStage(x, k) { stage.x = x; stage.k = k; },
      setChart(x, y, s, k) { chart.x = x; chart.y = y; chart.s = s; chart.k = k; },
      setPointer(nx, ny) { pointer.x = nx; pointer.y = ny; },
      setCamera(x, z) { rig.x = x; rig.z = z; },
      setHalo(el) {
        haloEl = el || null;
        target.tide = el ? 1 : 0;
        if (el) updateHalo();
      },
      transmit(rect) {
        if (!ready) return;
        const o = rect
          ? unproject(rect.left + rect.width / 2, rect.top + rect.height / 2, 0, [0, 0, 0])
          : [6, -1, 0];
        pulseOrigin[0] = sparkOrigin[0] = o[0];
        pulseOrigin[1] = sparkOrigin[1] = o[1];
        pulseOrigin[2] = sparkOrigin[2] = o[2];
        if (reduced) return;
        pulse = 1;
        shake = 1.8;
        sparkT = 0;
      },
    };
  }

  window.Abyss = { create };
})();
