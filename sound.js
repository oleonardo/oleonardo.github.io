/**
 * Leonardo de Oliveira · Abissal
 * sound.js: the site's sound. Off until the visitor asks for it: no audio file is
 * fetched and no AudioContext exists before the first switch-on, and nothing at all
 * happens on save-data connections (the switch stays hidden there). A visitor who left
 * it on finds it on again: by itself where the browser allows, else at their first click.
 *
 * All of it is Web Audio, with no media element. Left at that, an iPhone takes it for
 * ambient sound and says nothing of it while its ringer switch is on silent, till the first
 * video plays: the visitor who has asked for sound hears none. So, asked for, it is told to
 * be playback, as a video is (heard); let go of again once the sound is off.
 *
 *   music bed   one decoded buffer, looped by crossfading two sources over it
 *   effects     what the guide does, heard: one-shots (play), and the loop of its jets,
 *               which follows its thrust (jet); all from where it is on the page (place)
 *   buses       music, amb, ui -> duck -> tone -> master -> limiter -> out
 *               (guide joins at tone: its effects are not ducked)
 *   duck        steps aside while a case or welcome video plays with sound
 *   tone        a low-pass that opens as the sound comes on, like headphones going on
 *
 * The rest of the page talks to it through window.abissalAudio and hears about its
 * state in the "abissal:sound" event on document (detail: { state, on }).
 */
(function () {
  'use strict';

  const doc = document.documentElement;
  const btn = document.getElementById('sound-toggle');
  const AC = window.AudioContext || window.webkitAudioContext;
  // (the page's head decides whether there is a switch at all, and keeps its place in
  // the bar before this file runs: html.snd)
  const able = doc.classList.contains('snd');

  const SOUND = {
    // (gain: the file sits near -14 LUFS, and the bed belongs some 10 dB under that;
    // xfade: seconds of crossfade at the loop)
    bed: { src: 'assets/audio/bed.mp3', gain: 0.3, xfade: 4 },
    // Effects: one file each, <dir><id>.mp3, all levelled to the same peak, so gain is
    // its place in the mix.
    //   cool   the least time between two of it (s): a scroll held on an edge, or a quick
    //          hand on the guide, never makes a machine gun of one
    //   vary   how far its pitch and level stray each time (a share of each)
    //   voice  the guide's own voice: one phrase at a time, the next cuts the last short
    //   edge   heard as the sound itself comes on or goes off (the headphones), so it
    //          does not pass through the master fade
    //   file   another name for its file, when ids share one (the voice's phrases)
    // (an id the page asks for that is not listed here is simply not heard)
    dir: 'assets/audio/',
    fx: {
      'jet-ignite': { gain: 0.4, cool: 0.6 },
      'jet-burst': { gain: 0.4, cool: 0.9 },
      'fly-by': { gain: 0.38, cool: 1.5 },
      dissolve: { gain: 0.36, cool: 0.8 },
      reform: { gain: 0.36, cool: 0.8 },
      'portal-in': { gain: 0.38, cool: 0.3 },
      'stunt-impact': { gain: 0.52, cool: 1 },
      transmit: { gain: 0.42, cool: 1 },
      'card-tug': { gain: 0.3, cool: 0.2, vary: 0.05 },
      takeoff: { gain: 0.36, cool: 0.8 },
      land: { gain: 0.34, cool: 0.4 },
      'salvo-burst': { file: 'land', gain: 0.34, cool: 0.1 }, // the second and third rocket on the glass: the landing's thud, let through that close together
      'portal-out': { gain: 0.38, cool: 0.3 },
      // the shots (flight-shots.js): many, so each a little unlike the last
      shot: { gain: 0.22, cool: 0.08, vary: 0.05 },
      'rock-hit': { gain: 0.26, cool: 0.07, vary: 0.10 },
      'rock-break': { gain: 0.5, cool: 0.12, vary: 0.06 },
      shield: { gain: 0.34, cool: 0.1, vary: 0.05 },
      // what there is to find, and what that does (flight-relics.js)
      signal: { gain: 0.2, cool: 0.3 },
      relic: { gain: 0.46, cool: 1 },
      dash: { gain: 0.42, cool: 0.5, vary: 0.04 },
      chain: { gain: 0.34, cool: 0.4, vary: 0.04 },
      'jet-off': { gain: 0.4, cool: 0.6 },
      // the weather, and what it makes of the guide (flight-weather.js)
      thunder: { gain: 0.42, cool: 0.25, vary: 0.08 },
      zap: { gain: 0.2, cool: 0.1, vary: 0.08 },
      evolve: { gain: 0.5, cool: 1 },
      wings: { gain: 0.4, cool: 0.6 },
      boots: { file: 'wings', gain: 0.13, cool: 0.35, vary: 0.04 }, // its boots, coming apart to fly and shutting again (avatar-boots.js): the same blades, smaller
      // stopping itself with its hands (flight.js, stepBrake)
      'palm-brake': { gain: 0.5, cool: 0.3, vary: 0.04 },
      // the core in its chest (flight.js, stepNova): let go of; loaded; ready again; not yet.
      // (several at once, each at its own pitch, level and moment (s after): with)
      nova: { file: 'thunder', gain: 0.62, cool: 1, rate: 0.62, with: [
        { id: 'stunt-impact', gain: 0.75, rate: 0.55 }, { id: 'rock-break', gain: 0.6, rate: 0.5, late: 0.02 },
        { id: 'portal-out', gain: 0.45, rate: 0.6, late: 0.10 }, { id: 'thunder', gain: 0.34, rate: 0.42, late: 0.32 },
      ] },
      'nova-full': { file: 'shield', gain: 0.36, cool: 0.5, rate: 0.72, with: [{ id: 'zap', gain: 0.18, rate: 0.7 }] },
      // the wave that leaves it, from the contact on (flight.js, stepCall): drawn in; and each ring of it
      'wave-in': { file: 'portal-in', gain: 0.30, cool: 1, rate: 0.62, with: [{ id: 'signal', gain: 0.12, rate: 0.55, late: 0.25 }] },
      wave: { file: 'portal-out', gain: 0.40, cool: 0.2, rate: 0.66, with: [{ id: 'signal', gain: 0.26, rate: 0.5 }, { id: 'shield', gain: 0.20, rate: 0.55 }] },
      'nova-ready': { file: 'relic', gain: 0.2, cool: 1, rate: 1.25, with: [{ id: 'wings', gain: 0.16, rate: 1.2 }] },
      // the training track (flight-track.js): each ring a step up from the last; and the cradle, open
      // what it finds, taken (avatar-gain.js): into its palm; the case, apart; and home, on its own armour
      'gain-catch': { file: 'land', gain: 0.4, cool: 0.3, rate: 1.25, with: [{ id: 'rock-hit', gain: 0.10, rate: 1.7 }] },
      'gain-open': { file: 'wings', gain: 0.26, cool: 0.3, rate: 1.5, with: [{ id: 'signal', gain: 0.18, rate: 1.4, late: 0.08 }] },
      'gain-home': { file: 'shield', gain: 0.42, cool: 0.3, rate: 0.9, with: [{ id: 'stunt-impact', gain: 0.34, rate: 1.05 }, { id: 'land', gain: 0.3, rate: 0.8 }, { id: 'boots', gain: 0.5, rate: 1.15, late: 0.10 }, { id: 'relic', gain: 0.24, rate: 1.1, late: 0.16 }] },
      ring: { file: 'signal', gain: 0.34, cool: 0.15, with: [{ id: 'jet-burst', gain: 0.16, rate: 1.15 }, { id: 'relic', gain: 0.10, rate: 0.9, late: 0.03 }] },
      cradle: { file: 'evolve', gain: 0.42, cool: 1, rate: 0.72, with: [{ id: 'wings', gain: 0.34, rate: 0.55, late: 0.5 }, { id: 'portal-out', gain: 0.26, rate: 0.7, late: 0.62 }, { id: 'relic', gain: 0.3, rate: 0.75, late: 1.1 }] },
      'nova-no': { file: 'jet-off', gain: 0.26, cool: 0.4, rate: 0.8 },
      // the place out of control (flight-arena.js): in at it, who comes, what they do, and how
      // it ends. All of it made of what there is already, lower and rougher than the guide's own
      'duel-in': { file: 'portal-out', gain: 0.46, cool: 1, rate: 0.55, with: [{ id: 'thunder', gain: 0.3, rate: 0.6 }, { id: 'shield', gain: 0.28, rate: 0.5, late: 0.12 }] },
      'duel-wave': { file: 'transmit', gain: 0.32, cool: 1, rate: 0.68, with: [{ id: 'jet-burst', gain: 0.22, rate: 0.62 }] },
      'duel-clear': { file: 'relic', gain: 0.28, cool: 1, rate: 1.12, with: [{ id: 'signal', gain: 0.2, rate: 0.8 }] },
      'duel-boss': { file: 'thunder', gain: 0.54, cool: 0.6, rate: 0.5, with: [{ id: 'portal-out', gain: 0.46, rate: 0.42 }, { id: 'stunt-impact', gain: 0.5, rate: 0.46, late: 0.1 }, { id: 'shield', gain: 0.3, rate: 0.4, late: 0.3 }] },
      'duel-lock': { file: 'land', gain: 0.42, cool: 0.05, with: [{ id: 'rock-hit', gain: 0.18, rate: 0.6 }] }, // (a piece of it, home)
      'duel-bare': { file: 'shield', gain: 0.32, cool: 0.4, rate: 1.3, with: [{ id: 'signal', gain: 0.28, rate: 1.2, late: 0.05 }] },
      'duel-life': { file: 'signal', gain: 0.32, cool: 0.12, rate: 1.25, vary: 0.03, with: [{ id: 'relic', gain: 0.14, rate: 1.5 }] },
      'duel-mend': { file: 'evolve', gain: 0.32, cool: 1, rate: 1.5, with: [{ id: 'wings', gain: 0.24, rate: 1.3, late: 0.1 }, { id: 'relic', gain: 0.2, rate: 1.1, late: 0.2 }] },
      'duel-dodge': { file: 'dash', gain: 0.28, cool: 0.4, rate: 0.7, with: [{ id: 'signal', gain: 0.24, rate: 1.6, late: 0.04 }] },
      'duel-now': { file: 'signal', gain: 0.22, cool: 0.3, rate: 1.85, with: [{ id: 'land', gain: 0.16, rate: 1.5 }] }, // (over to a side, now)
      'duel-win': { file: 'relic', gain: 0.46, cool: 2, rate: 0.75, with: [{ id: 'evolve', gain: 0.38, rate: 0.9, late: 0.1 }, { id: 'wings', gain: 0.28, rate: 0.7, late: 0.5 }, { id: 'relic', gain: 0.32, rate: 1.12, late: 0.7 }, { id: 'relic', gain: 0.28, rate: 1.5, late: 1.2 }] },
      'duel-lose': { file: 'jet-off', gain: 0.5, cool: 2, rate: 0.5, with: [{ id: 'rock-break', gain: 0.5, rate: 0.6 }, { id: 'dissolve', gain: 0.4, rate: 0.5, late: 0.2 }, { id: 'thunder', gain: 0.3, rate: 0.4, late: 0.1 }] },
      'foe-load': { file: 'transmit', gain: 0.32, cool: 0.4, rate: 0.55, vary: 0.03 },
      'foe-tell': { file: 'signal', gain: 0.26, cool: 0.12, rate: 0.5, vary: 0.04, with: [{ id: 'zap', gain: 0.09, rate: 0.6 }] },
      'foe-shot': { file: 'shot', gain: 0.2, cool: 0.05, rate: 0.62, vary: 0.06, with: [{ id: 'zap', gain: 0.07, rate: 0.8 }] },
      'foe-beam': { file: 'palm-brake', gain: 0.5, cool: 0.8, rate: 0.6, with: [{ id: 'thunder', gain: 0.4, rate: 0.9 }, { id: 'zap', gain: 0.3, rate: 0.5 }] },
      'foe-hit': { file: 'rock-hit', gain: 0.22, cool: 0.06, rate: 1.35, vary: 0.10 },
      'foe-crit': { file: 'rock-hit', gain: 0.30, cool: 0.06, rate: 1.0, vary: 0.06, with: [{ id: 'shot', gain: 0.12, rate: 0.5 }, { id: 'zap', gain: 0.12, rate: 1.3 }] },
      'foe-down': { file: 'signal', gain: 0.24, cool: 0.05, rate: 1.0, with: [{ id: 'land', gain: 0.46, rate: 0.62 }, { id: 'relic', gain: 0.12, rate: 1.7, late: 0.03 }] }, // (one less: low, and a bright note on it)
      'foe-die': { file: 'rock-break', gain: 0.48, cool: 0.1, rate: 0.9, vary: 0.05, with: [{ id: 'zap', gain: 0.24, rate: 0.7 }, { id: 'jet-off', gain: 0.3, rate: 0.8, late: 0.05 }, { id: 'stunt-impact', gain: 0.24, rate: 0.9 }] },
      'foe-by': { file: 'fly-by', gain: 0.26, cool: 0.3, rate: 1.55, vary: 0.10 },
      // (the two past the edge of the map, flight-wild.js: as large as worlds, and heard from as far)
      'giant-roar': { file: 'thunder', gain: 0.62, cool: 1.5, rate: 0.36, with: [{ id: 'portal-out', gain: 0.5, rate: 0.3 }, { id: 'palm-brake', gain: 0.4, rate: 0.32, late: 0.08 }, { id: 'transmit', gain: 0.24, rate: 0.36, late: 0.2 }] },
      'giant-tell': { file: 'transmit', gain: 0.42, cool: 0.6, rate: 0.38, with: [{ id: 'palm-brake', gain: 0.34, rate: 0.42 }, { id: 'thunder', gain: 0.26, rate: 0.5, late: 0.15 }] },
      'giant-snap': { file: 'stunt-impact', gain: 0.6, cool: 0.3, rate: 0.5, with: [{ id: 'rock-break', gain: 0.4, rate: 0.5 }, { id: 'land', gain: 0.5, rate: 0.45, late: 0.03 }] },
      'giant-fall': { file: 'rock-break', gain: 0.72, cool: 2, rate: 0.34, with: [{ id: 'thunder', gain: 0.7, rate: 0.28 }, { id: 'stunt-impact', gain: 0.6, rate: 0.36, late: 0.04 }, { id: 'portal-out', gain: 0.5, rate: 0.3, late: 0.2 }, { id: 'dissolve', gain: 0.3, rate: 0.4, late: 0.7 }] }, // (the ship, gone through)
      'giant-gun': { file: 'thunder', gain: 0.3, cool: 0.09, rate: 1.25, vary: 0.08, with: [{ id: 'land', gain: 0.4, rate: 0.7 }] },
      hurt: { file: 'stunt-impact', gain: 0.46, cool: 0.12, rate: 1.2, vary: 0.06, with: [{ id: 'zap', gain: 0.26, rate: 0.8 }] },
      'low-life': { file: 'land', gain: 0.4, cool: 0.4, rate: 0.62, with: [{ id: 'land', gain: 0.28, rate: 0.56, late: 0.17 }] },
      'phones-gather': { gain: 0.3, cool: 0.5, edge: true },
      'phones-clamp': { gain: 0.3, cool: 0.5, edge: true },
      'phones-away': { gain: 0.3, cool: 0.5, edge: true },
      // The voice: halfway between a man's and a toy's, about 170 to 330 Hz, one clear note
      // with a light buzz in it, and no words. All six come from the calls of one take, so it
      // is the same robot in every mood: wave, two syllables going up; yes, one, short;
      // thumbs, a low one and a higher; no, sinking; jump, one that climbs; dance, four on a beat
      // him, in the fog (flight-weather.js): what he says in his own video, a phrase at a time
      'him-1': { gain: 0.5, cool: 0.4, voice: true },
      'him-2': { gain: 0.5, cool: 0.4, voice: true },
      'him-3': { gain: 0.5, cool: 0.4, voice: true },
      'chirp-wave': { file: 'voice-wave', gain: 0.42, cool: 0.4, voice: true },
      'chirp-yes': { file: 'voice-yes', gain: 0.42, cool: 0.4, voice: true },
      'chirp-thumbs': { file: 'voice-thumbs', gain: 0.42, cool: 0.4, voice: true },
      'chirp-no': { file: 'voice-no', gain: 0.42, cool: 0.4, voice: true },
      'chirp-jump': { file: 'voice-jump', gain: 0.4, cool: 0.4, voice: true },
      'chirp-dance': { file: 'voice-dance', gain: 0.4, cool: 0.4, voice: true },
    },
    // The jets in its boots: a loop under the one-shots, as loud and as bright as the thrust
    // (lo, hi: where its low-pass sits with the jets barely lit and at full burn).
    // And the jets in its palms, when it is them that hold it: brighter, and under those.
    jet: { id: 'jet-loop', gain: 0.34, xfade: 0.6, lo: 420, hi: 5200 },
    palms: { id: 'palm-loop', gain: 0.34, xfade: 0.6, lo: 1100, hi: 8000 },
    // And its core, being loaded: the roar of its palms and that of the storm, both climbing
    // with how much there is in it, opening up, beating faster and faster
    // (each: its loop, how loud, how fast it runs with nothing in it and with all of it)
    core: { gain: 0.36, beat: [5, 24], loops: [['palm-loop', 1, 0.42, 1.55], ['jet-loop', 0.8, 0.5, 1.2], ['sky-storm', 0.7, 0.55, 1.3]] },
    // And the fight: a beat under it, sixteen to the bar, while they are about; and more of it
    // for the one they answer to. (step: s; bed: what is left of the music meanwhile)
    fight: { gain: 0.42, step: 0.132, bed: 0.34 },
    // What each of the three skies sounds like from inside it, by how far in it is
    // (flight-weather.js: the storm, the solar wind, the fog).
    skies: [
      { id: 'sky-storm', gain: 0.34, xfade: 1.5, lo: 220, hi: 7000 },
      { id: 'sky-wind', gain: 0.38, xfade: 1.5, lo: 500, hi: 9000 },
      { id: 'sky-fog', gain: 0.36, xfade: 1.5, lo: 400, hi: 6000 },
    ],
  };
  const KEY = 'abissal_sound';
  const RATE = 44100; // the sample rate the audio files are made at
  const OPEN_HZ = 18000, SHUT_HZ = 320;
  const LABEL = { off: 'OFF', armed: 'CLIQUE', loading: '···', on: 'ON' };
  const HINT = { armed: 'O som volta no primeiro clique na página' }; // (the switch's tooltip)

  const store = {
    get(key) {
      try { return localStorage.getItem(key); } catch (e) { return null; }
    },
    set(key, value) {
      try { localStorage.setItem(key, value); } catch (e) { /* private mode */ }
    },
  };

  // off      nothing plays, nothing is loaded
  // armed    asked for on an earlier visit, and the browser will not let the page start
  //          it by itself (see autostart): it waits for the first click or tap
  // loading  switched on, the bed is on its way
  // on       audible
  let state = 'off';
  const label = btn ? btn.querySelector('.sound-state') : null;

  function setState(next) {
    if (next === state) return;
    state = next;
    doc.dataset.sound = next;
    if (btn) {
      btn.setAttribute('aria-pressed', next === 'on' || next === 'loading' ? 'true' : 'false');
      if (next === 'loading') btn.setAttribute('aria-busy', 'true');
      else btn.removeAttribute('aria-busy');
    }
    if (label) label.textContent = LABEL[next];
    if (btn) {
      if (HINT[next]) btn.title = HINT[next];
      else btn.removeAttribute('title');
    }
    document.dispatchEvent(new CustomEvent('abissal:sound', { detail: { state: next, on: next === 'on' } }));
  }

  // The page's way in. Safe to call whatever happens below: without Web Audio, or on a
  // save-data connection, it stays this inert shell.
  const api = {
    get state() { return state; },
    get on() { return state === 'on'; },
    toggle() {},
    enable() {},
    disable() {},
    level() { return 0; },
    play() { return false; }, // an effect by its id (see SOUND.fx)
    jet() {}, // the thrust of the jets in its boots, 0 to 1 and a little over: told every frame
    palms() {}, // and that of the jets in its palms
    core() {}, // how far its core is loaded, and whether it is held so
    fight() {}, // how much of a fight there is about it, 0 to 1: told every frame
    hush() {}, // what is being heard of those whose id begins so: let go of
    dip() {}, // music and beat aside for a blow: how far (0 to 1), how long (s)
    grim() {}, // and how far off they are, 0 to 1, when there is little left of it
    sky() {}, // and how far into which of the skies it is
    place() {}, // where the guide is across the page (-1 to 1), and whether behind a card
  };
  window.abissalAudio = api;
  doc.dataset.sound = state;

  // The gate (html.gate, set in the head once per visit, and once a day at most): with sound or without, asked
  // before anything moves. window.abissalGate settles once it has been answered and the
  // sound is as asked (on and its effects in, or off), so the guide waits on it and
  // comes in already as chosen. No gate: it is settled from the start.
  const gateEl = document.getElementById('sound-gate');
  let gateDone;
  window.abissalGate = new Promise((res) => { gateDone = res; });
  const gated = doc.classList.contains('gate') && !!gateEl;
  if (!gated || !AC || !btn || !able) {
    doc.classList.remove('gate');
    gateDone();
  }
  if (!AC || !btn || !able) return;

  // ---------------------------------------------------------------------------
  // The graph (built inside the first gesture, never before)
  // ---------------------------------------------------------------------------
  let ctx = null, master = null, tone = null, duck = null, aside = null, far = null, grim = 0, analyser = null, levelBuf = null, limiter = null;
  let fxIn = null, fxPan = null, fxTone = null, edge = null;
  const buses = {};

  function graph() {
    if (ctx) return;
    // At the files' own rate, whatever the output device runs at: the decoded bed is
    // then no bigger than it has to be (a 96 kHz device would double it in memory).
    try { ctx = new AC({ latencyHint: 'interactive', sampleRate: RATE }); } catch (e) { ctx = new AC(); }
    limiter = ctx.createDynamicsCompressor(); // a ceiling for effects piling up over the music
    limiter.threshold.value = -6;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.25;
    master = ctx.createGain();
    master.gain.value = 0;
    tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.7;
    tone.frequency.value = SHUT_HZ;
    duck = ctx.createGain();
    duck.gain.value = ducked ? 0 : 1;
    for (const name of ['music', 'amb', 'guide', 'ui']) {
      buses[name] = ctx.createGain();
      // (the guide's effects go round the duck: the hit that opens a case, and its flight
      // out, would be cut off by the very video they start. While a scene is open the
      // page asks for none of them: see sfx in avatar-scene.js)
      buses[name].connect(name === 'guide' ? tone : duck);
    }
    buses.music.gain.value = SOUND.bed.gain;
    // (and in a fight: aside for a blow, and far off when there is little left of the guide)
    aside = ctx.createGain();
    far = ctx.createBiquadFilter();
    far.type = 'lowpass';
    far.Q.value = 0.5;
    far.frequency.value = OPEN_HZ;
    duck.connect(aside);
    aside.connect(far);
    far.connect(tone);
    tone.connect(master);
    master.connect(limiter);
    limiter.connect(ctx.destination);
    analyser = ctx.createAnalyser(); // how loud the music is right now (see level)
    analyser.fftSize = 256;
    levelBuf = new Float32Array(analyser.fftSize);
    buses.music.connect(analyser);
    // The guide's effects: panned to where it is, dulled when it is behind a card. The
    // jets' loop joins them through a gain and a low-pass of its own.
    fxTone = ctx.createBiquadFilter();
    fxTone.type = 'lowpass';
    fxTone.Q.value = 0.5;
    fxTone.frequency.value = OPEN_HZ;
    fxTone.connect(buses.guide);
    fxPan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; // (none on an old Safari: straight ahead there)
    if (fxPan) fxPan.connect(fxTone);
    fxIn = fxPan || fxTone;
    jets.make();
    palms.make();
    for (const J of skies) J.make();
    edge = ctx.createGain(); // (round the master fade: see SOUND.fx)
    edge.connect(limiter);
    ctx.addEventListener('statechange', onCtxState);
  }

  // Every move of a gain or of the filter is an exponential approach from wherever it
  // is: it can be redirected halfway (a quick off and on again) without a jump.
  function approach(param, value, tau) {
    const t = ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setTargetAtTime(value, t, tau);
  }
  function open() {
    approach(master.gain, 1, 0.35);
    approach(tone.frequency, OPEN_HZ, 0.5);
  }
  function shut() {
    approach(tone.frequency, SHUT_HZ, 0.16);
    approach(master.gain, 0, 0.22);
  }

  // ---------------------------------------------------------------------------
  // A loop with no seam: two sources crossfading over one buffer. Each fades in over its
  // first seconds and out over its last (equal power), and the next one starts as the
  // fade-out begins. They chain off the audio clock ("ended"), not off timers.
  // ---------------------------------------------------------------------------
  const CURVE_N = 33;
  const FADE_IN = new Float32Array(CURVE_N), FADE_OUT = new Float32Array(CURVE_N);
  for (let i = 0; i < CURVE_N; i++) {
    const a = (i / (CURVE_N - 1)) * Math.PI * 0.5;
    FADE_IN[i] = Math.sin(a);
    FADE_OUT[i] = Math.cos(a);
  }

  // (out: the node it plays into, asked for when it starts: the graph is built late)
  function looper(out) {
    let list = [], run = 0; // (a stopped loop's "ended" events schedule nothing)
    function voice(buffer, X, at) {
      const D = buffer.duration;
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      src.buffer = buffer;
      g.gain.value = 0;
      g.gain.setValueCurveAtTime(FADE_IN, at, X);
      g.gain.setValueCurveAtTime(FADE_OUT, at + D - X, X);
      src.connect(g);
      g.connect(out());
      src.start(at);
      const v = { src, g }, mine = run;
      list.push(v);
      src.onended = () => {
        g.disconnect();
        list = list.filter((o) => o !== v);
        if (mine !== run) return;
        // (the one after it is already playing: line up the one after that. Told too late
        // for that, the page having stood still for longer than the lead: start afresh)
        const next = at + 2 * (D - X);
        if (next < ctx.currentTime + 0.02) {
          stop();
          start(buffer, X);
        } else voice(buffer, X, next);
      };
    }
    function start(buffer, xfade) {
      if (list.length) return; // (asked again before the last ones were let go)
      const X = Math.min(xfade, buffer.duration / 3);
      const t0 = ctx.currentTime + 0.06;
      voice(buffer, X, t0);
      voice(buffer, X, t0 + buffer.duration - X);
    }
    function stop() {
      run++;
      for (const v of list) {
        v.src.onended = null;
        try { v.src.stop(); } catch (e) { /* not started yet */ }
        v.g.disconnect();
      }
      list = [];
    }
    return { start, stop, get n() { return list.length; } };
  }

  // ---------------------------------------------------------------------------
  // The music bed
  // ---------------------------------------------------------------------------
  let bed = null; // the decoded buffer
  let bedBytes = null, bedLoad = null; // in flight: the file, and the file decoded
  const music = looper(() => buses.music);

  function fetchBed() {
    if (bed) return Promise.resolve(); // (already here and decoded: nothing to warm up)
    if (!bedBytes) {
      bedBytes = fetch(SOUND.bed.src).then((r) => {
        if (!r.ok) throw new Error('bed: HTTP ' + r.status);
        return r.arrayBuffer();
      });
      bedBytes.catch(() => { bedBytes = null; }); // (another try at the next switch-on)
    }
    return bedBytes;
  }
  function decode(bytes) {
    return new Promise((res, rej) => {
      const p = ctx.decodeAudioData(bytes, res, rej);
      if (p && p.catch) p.catch(rej);
    });
  }
  function loadBed() {
    if (bed) return Promise.resolve(bed);
    if (!bedLoad) {
      bedLoad = fetchBed().then(decode).then((buffer) => {
        bed = buffer;
        bedBytes = bedLoad = null;
        return buffer;
      });
      bedLoad.catch(() => { bedBytes = bedLoad = null; });
    }
    return bedLoad;
  }
  const startMusic = () => music.start(bed, SOUND.bed.xfade);
  const stopMusic = () => music.stop();

  // ---------------------------------------------------------------------------
  // Effects. Their files come once the sound is on (the headphones' own a little sooner,
  // with the bed: they are heard as it comes on); until one is here, asking for it does
  // nothing.
  // ---------------------------------------------------------------------------
  const fx = {}; // id -> its decoded buffer
  const fxLoad = {}; // id -> the load in flight (or done)
  const files = {}; // name -> the same, by its file
  const late = {}; // an edge effect asked for before its file was here: when (ms)
  const LATE_MS = 500; // (how long after the ask it is still worth playing)
  function loadFx(id) {
    if (!fxLoad[id]) {
      const def = SOUND.fx[id], name = (def && def.file) || id;
      // (one file, however many ids go by it)
      if (!files[name]) {
        files[name] = fetch(SOUND.dir + name + '.mp3')
          .then((r) => {
            if (!r.ok) throw new Error(id + ': HTTP ' + r.status);
            return r.arrayBuffer();
          })
          .then(decode);
        files[name].catch(() => { files[name] = null; });
      }
      fxLoad[id] = files[name]
        .then((buffer) => {
          fx[id] = buffer;
          replayLate();
        });
      fxLoad[id].catch((err) => {
        console.warn('[sound] effect not loaded:', err);
        fxLoad[id] = null; // (another try at the next switch-on)
      });
    }
    return fxLoad[id];
  }
  // What was asked for a moment too soon (its file on the way, or the context not
  // running yet) is heard now, if it is still worth it.
  function replayLate() {
    if (!ctx || ctx.state !== 'running') return;
    const now = performance.now();
    for (const id of Object.keys(late)) {
      if (!late[id] || !fx[id]) continue;
      const fresh = now - late[id] < LATE_MS;
      late[id] = 0;
      if (fresh) play(id);
    }
  }
  function forgetLate() {
    for (const id of Object.keys(late)) late[id] = 0;
  }
  function loadEffects(edgeOnly) {
    for (const id of Object.keys(SOUND.fx)) if (!edgeOnly || SOUND.fx[id].edge) loadFx(id);
    if (!edgeOnly) for (const J of [SOUND.jet, SOUND.palms, ...SOUND.skies]) loadFx(J.id);
  }

  const live = []; // the one-shots sounding now
  const lastAt = {}; // id (or 'voice') -> when it last started, on the audio clock
  const MAX_LIVE = 24;
  function letGo(one, t, slow = 0.015) { // early, and without a click
    one.g.gain.cancelScheduledValues(t);
    one.g.gain.setTargetAtTime(0, t, slow);
    try { one.src.stop(t + slow * 6); } catch (e) { /* already stopped */ }
  }
  // An effect, by its id. opt: { gain, rate } on top of its own. True if it was heard.
  function play(id, opt) {
    const def = SOUND.fx[id];
    if (!def || !ctx || document.hidden) return false;
    if (def.edge ? state === 'armed' : state !== 'on') return false;
    const buffer = fx[id];
    if (!buffer || ctx.state !== 'running') {
      // (the switch only just thrown: its file on the way, or the context not running
      // yet. Heard a moment late, if that comes in time: see replayLate)
      if (def.edge) {
        late[id] = performance.now();
        if (!buffer) loadFx(id);
      }
      return false;
    }
    const t = ctx.currentTime, key = def.voice ? 'voice' : id;
    if (lastAt[key] != null && t - lastAt[key] < (def.cool || 0.06)) return false;
    lastAt[key] = t;
    if (def.voice) for (const o of live) if (o.voice) letGo(o, t);
    if (live.length >= MAX_LIVE) letGo(live.shift(), t);
    const v = def.vary || 0;
    const say = (buffer, gain, rate, when) => {
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      src.buffer = buffer;
      src.playbackRate.value = rate * ((opt && opt.rate) || 1) * (1 + (Math.random() * 2 - 1) * v);
      g.gain.value = gain * (opt && opt.gain != null ? opt.gain : 1) * (1 - Math.random() * 2 * v);
      src.connect(g);
      g.connect(def.edge ? edge : fxIn);
      src.start(when);
      const one = { src, g, id, voice: !!def.voice };
      live.push(one);
      src.onended = () => {
        g.disconnect();
        const i = live.indexOf(one);
        if (i >= 0) live.splice(i, 1);
      };
    };
    say(buffer, def.gain, def.rate || 1, t);
    if (def.with) for (const o of def.with) if (fx[o.id]) say(fx[o.id], o.gain, o.rate || 1, t + (o.late || 0));
    return true;
  }

  // The jets: their loop runs while there is thrust, behind a gain and a low-pass that
  // follow it. Told every frame by the page; should the telling stop (the page asleep),
  // the loop dies away by itself.
  // (J: which of them, see SOUND.jet; each its own gain and filter, made with the graph)
  function burner(J) {
    let gain = null, tone = null, last = 0, at = -1;
    const loop = looper(() => tone);
    return {
      make() {
        gain = ctx.createGain();
        gain.gain.value = 0;
        tone = ctx.createBiquadFilter();
        tone.type = 'lowpass';
        tone.Q.value = 0.6;
        tone.frequency.value = J.lo;
        tone.connect(gain);
        gain.connect(fxIn);
      },
      set(v) {
        const buffer = fx[J.id];
        if (state !== 'on' || !ctx || !buffer) return;
        v = Math.max(0, Math.min(1.5, +v || 0));
        const t = ctx.currentTime;
        if (v < 0.02 && last < 0.02) { // (off, and said so already: the loop is let go after a while)
          if (loop.n && t - at > 1.5) loop.stop();
          return;
        }
        if (t - at < 0.04 || (Math.abs(v - last) < 0.02 && t - at < 0.12)) return;
        last = v;
        at = t;
        if (v >= 0.02 && !loop.n) loop.start(buffer, J.xfade);
        const k = Math.min(1, v);
        gain.gain.cancelScheduledValues(t);
        gain.gain.setTargetAtTime(J.gain * Math.pow(k, 1.3) * (1 + 0.3 * (v - k)), t, 0.07);
        gain.gain.setTargetAtTime(0, t + 0.5, 0.12);
        tone.frequency.cancelScheduledValues(t);
        tone.frequency.setTargetAtTime(J.lo + (J.hi - J.lo) * k * k, t, 0.09);
      },
      hush() {
        loop.stop();
        last = 0;
        if (gain) {
          gain.gain.cancelScheduledValues(0);
          gain.gain.value = 0;
        }
      },
      get now() { return { v: last, voices: loop.n }; },
    };
  }
  const jets = burner(SOUND.jet), palms = burner(SOUND.palms), skies = SOUND.skies.map(burner);

  // The core: its loops one over another, through a filter that opens, all of it beating. Made
  // when it is first loaded, and let go of a while after.
  const core = (() => {
    const J = SOUND.core, now = { v: 0 };
    let one = null, at = -1;
    function make() {
      const t = ctx.currentTime, out = ctx.createGain(), low = ctx.createBiquadFilter(), am = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain(), all = [lfo], runs = [];
      out.gain.value = 0;
      low.type = 'lowpass';
      low.Q.value = 2.5;
      low.frequency.value = 180;
      am.gain.value = 0.72;
      lfo.frequency.value = J.beat[0];
      depth.gain.value = 0.28;
      lfo.connect(depth);
      depth.connect(am.gain);
      for (const [id, g, a, b] of J.loops) {
        if (!fx[id]) continue;
        const s = ctx.createBufferSource(), v = ctx.createGain();
        s.buffer = fx[id];
        s.loop = true;
        s.playbackRate.value = a;
        v.gain.value = g;
        s.connect(v);
        v.connect(low);
        all.push(s);
        runs.push([s, a, b]);
      }
      low.connect(am);
      am.connect(out);
      out.connect(fxIn);
      for (const o of all) o.start(t);
      return { out, low, lfo, runs, all };
    }
    function drop() {
      if (!one) return;
      for (const o of one.all) { try { o.stop(); } catch (e) { /* already stopped */ } }
      one.out.disconnect();
      one = null;
    }
    return {
      // v: 0..1; held: all of it in there, and kept
      set(v, held) {
        if (state !== 'on' || !ctx || ctx.state !== 'running') return;
        const t = ctx.currentTime;
        if (v < 0.01) {
          if (one && now.v) { now.v = 0; at = t; one.out.gain.cancelScheduledValues(t); one.out.gain.setTargetAtTime(0, t, 0.03); } else if (one && t - at > 0.6) drop();
          return;
        }
        if (one && t - at < 0.03) return;
        if (!one) one = make();
        now.v = v;
        at = t;
        for (const [s, a, b] of one.runs) s.playbackRate.setTargetAtTime(a * Math.pow(b / a, v) * (held ? 1.05 : 1), t, 0.05);
        one.low.frequency.setTargetAtTime(180 + 4200 * v * v + (held ? 1600 : 0), t, 0.05);
        one.lfo.frequency.setTargetAtTime(J.beat[0] + (J.beat[1] - J.beat[0]) * v, t, 0.05);
        one.out.gain.cancelScheduledValues(t);
        one.out.gain.setTargetAtTime(J.gain * (0.25 + 0.75 * v), t, 0.06);
        one.out.gain.setTargetAtTime(0, t + 0.4, 0.1); // (should the telling stop: see burner)
      },
      hush() { drop(); now.v = 0; },
      get now() { return now.v; },
    };
  })();

  // The fight's beat: struck note by note, a little ahead of the clock, for as long as it is told
  // that there is one. A drum, a bass that keeps to one string, and at the end a line over it.
  const beat = (() => {
    const J = SOUND.fight, ROOT = [36.71, 36.71, 29.14, 32.70]; // (D, D, B flat, C: a bar each)
    let out = null, low = null, hiss = null, at = 0, n = 0, level = 0, told = -9;
    function make() {
      out = ctx.createGain();
      out.gain.value = 0;
      low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 900;
      low.Q.value = 0.8;
      low.connect(out);
      out.connect(buses.amb);
      hiss = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.2), ctx.sampleRate);
      const d = hiss.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    function tone1(type, hz, t, long, gain, to, slide = 0) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(hz, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + long * 0.6);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, t + long);
      o.connect(g);
      g.connect(to);
      o.start(t);
      o.stop(t + long + 0.02);
      o.onended = () => g.disconnect();
    }
    function tick(t, gain, hz) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = hiss;
      f.type = 'highpass';
      f.frequency.value = hz;
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.07);
      s.connect(f);
      f.connect(g);
      g.connect(out);
      s.start(t);
      s.stop(t + 0.09);
      s.onended = () => g.disconnect();
    }
    function strike(i, t) {
      const q = i % 16, bar = Math.floor(i / 16) % 4, hz = ROOT[bar], hard = level > 0.85;
      if (q % 8 === 0 || (hard && (q === 6 || q === 14))) tone1('sine', 120, t, 0.26, 0.9, out, 42);
      if (q % 8 === 4) { tick(t, 0.20, 1400); tone1('triangle', 190, t, 0.10, 0.18, out, 120); }
      if ([0, 3, 6, 8, 11, 14].includes(q) || (hard && q % 2 === 0)) { const up = q === 14 ? 1.5 : q === 6 ? 2 : 1; tone1('sawtooth', hz * 2 * up, t, 0.20, 0.34, low); tone1('sine', hz * up, t, 0.24, 0.42, out); }
      if (q % 2 === 1) tick(t, 0.05, 7000);
      if (hard && q % 2 === 1) tone1('square', hz * 8 * [1, 1.2, 1.5, 1.2, 1.78, 1.5, 1.2, 1][(q >> 1) % 8], t, 0.12, 0.045, low);
    }
    return {
      set(v) {
        if (state !== 'on' || !ctx || ctx.state !== 'running') return;
        const t = ctx.currentTime;
        if (v < 0.05 && !level) return;
        if (!out) make();
        if ((v > 0.05) !== (level > 0.05)) {
          approach(buses.music.gain, SOUND.bed.gain * (v > 0.05 ? J.bed : 1), v > 0.05 ? 0.5 : 1.4);
          if (v > 0.05) { at = t + 0.1; n = 0; }
        }
        if (v !== level) { approach(out.gain, v > 0.05 ? J.gain * v : 0, v > 0.05 ? 0.3 : 0.5); low.frequency.setTargetAtTime(500 + 900 * v, t, 0.4); }
        level = v > 0.05 ? v : 0;
        told = t;
        if (!level) return;
        if (at < t) at = t + 0.02; // (the page stood still a while)
        while (at < t + 0.16) { strike(n++, at); at += J.step; }
      },
      hush() { level = 0; if (out) { out.gain.cancelScheduledValues(0); out.gain.value = 0; } buses.music.gain.cancelScheduledValues(0); buses.music.gain.value = SOUND.bed.gain; },
      get now() { return { level, n, told }; },
    };
  })();

  // Where the guide is across the page (-1 left, 1 right) and whether it is behind a
  // card: its effects come from there, never hard to one side.
  let panNow = 0, hidNow = 0;
  function place(pan, hidden) {
    if (state !== 'on' || !ctx) return;
    pan = Math.max(-1, Math.min(1, +pan || 0)) * 0.6;
    const hid = hidden ? 1 : 0;
    if (Math.abs(pan - panNow) < 0.02 && hid === hidNow) return;
    panNow = pan;
    hidNow = hid;
    if (fxPan) approach(fxPan.pan, pan, 0.08);
    approach(fxTone.frequency, hid ? 900 : OPEN_HZ, 0.1);
  }

  // Everything of the guide's let go at once (the sound going to sleep: nothing is left
  // hanging to sound on when it wakes).
  function stopEffects() {
    jets.hush();
    palms.hush();
    core.hush();
    beat.hush();
    for (const J of skies) J.hush();
    for (const one of live.splice(0)) {
      one.src.onended = null;
      try { one.src.stop(); } catch (e) { /* already stopped */ }
      one.g.disconnect();
    }
  }

  // ---------------------------------------------------------------------------
  // On and off
  // ---------------------------------------------------------------------------
  // What kind of sound this is, told to the phone, from inside the visitor's own gesture. A
  // Safari with no way of being told (before 16.4) goes by whether there is a media element
  // playing: there it is given one, with nothing on it.
  let blank = null;
  function heard(on) {
    const S = navigator.audioSession;
    if (S) {
      try { S.type = on ? 'playback' : 'auto'; } catch (e) { /* (as it was, then) */ }
      return;
    }
    if (!/iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return;
    if (!on) { if (blank) blank.pause(); return; }
    if (!blank) {
      // (half a second of silence: 8 bits, 8 kHz, one channel)
      const n = 4000, b = new Uint8Array(44 + n).fill(128), d = new DataView(b.buffer);
      const word = (at, s) => { for (let i = 0; i < 4; i++) b[at + i] = s.charCodeAt(i); };
      word(0, 'RIFF'); d.setUint32(4, 36 + n, true); word(8, 'WAVE');
      word(12, 'fmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
      d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true);
      word(36, 'data'); d.setUint32(40, n, true);
      blank = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' })));
      blank.loop = true;
      blank.setAttribute('x-webkit-airplay', 'deny');
    }
    const p = blank.play();
    if (p && p.catch) p.catch(() => {});
  }

  let want = 0; // a switch-on overtaken by a switch-off (or by another on) gives up
  let restT = 0;
  const REST_MS = 1600; // (the fade, and the headphones' last sound round it)
  const within = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);

  function enable() {
    if (state === 'on' || state === 'loading') return;
    disarm();
    clearTimeout(restT);
    store.set(KEY, '1');
    heard(true); // (before there is anything to be heard: it starts as that)
    graph();
    // The context has to be asked to run right here, inside the click; the file can
    // come afterwards (a running context needs no further gesture). Asked whatever its
    // state reads: a suspend of ours still on its way is then followed by this.
    const running = ctx.resume();
    setState('loading');
    loadEffects(true);
    const mine = ++want;
    Promise.all([within(running, 3000), loadBed()]).then(() => {
      if (mine !== want || state !== 'loading') return;
      if (ctx.state !== 'running') {
        // not allowed to start from here (no gesture behind this call): the next click
        // will. Or only slow to start (an output still waking up): then as soon as it has.
        setState('armed');
        arm();
        running.then(() => { if (mine === want && state === 'armed') enable(); }, () => {});
        return;
      }
      startMusic();
      open();
      setState('on');
      loadEffects(false);
      if (document.hidden) hush();
    }).catch((err) => {
      console.warn('[sound] not started:', err);
      if (mine === want && state === 'loading') {
        setState('off');
        rest();
      }
    });
  }

  function disable() {
    want++;
    disarm();
    forgetLate();
    store.set(KEY, '0');
    if (state === 'off') return;
    const was = state;
    setState('off');
    if (!ctx) return;
    clearTimeout(restT);
    if (was === 'on') {
      shut();
      restT = setTimeout(rest, REST_MS); // (once the fade is through)
    } else rest();
  }
  // Off for good: the sources are let go and the context put to sleep.
  function rest() {
    if (state !== 'off' || !ctx) return;
    stopMusic();
    stopEffects();
    heard(false);
    // (asked for whatever its state: a resume still on its way from a switch-on taken
    // back at once is then followed by this, instead of leaving it running)
    ctx.suspend().catch(() => {});
  }

  function toggle() {
    if (state === 'on' || state === 'loading') disable();
    else enable();
  }

  // Armed: the first click or tap anywhere on the page starts it. Never a key press:
  // someone finding their way round with the keyboard (and a screen reader talking)
  // gets sound only from the switch itself.
  let armed = false;
  function arm() {
    if (armed) return;
    armed = true;
    document.addEventListener('click', onFirstClick, true);
    document.addEventListener('touchend', onFirstTouch, true);
  }
  function disarm() {
    if (!armed) return;
    armed = false;
    document.removeEventListener('click', onFirstClick, true);
    document.removeEventListener('touchend', onFirstTouch, true);
  }
  // (a thumb that has been flying it is no click when it lifts: but it is a gesture, where the
  // browser says that it counts as one)
  function onFirstTouch(e) {
    if (btn.contains(e.target) || !navigator.userActivation || !navigator.userActivation.isActive) return;
    enable();
  }
  function onFirstClick(e) {
    if (btn.contains(e.target)) return; // (the switch answers for its own clicks)
    // a click made with the keyboard, or by a script (each browser tells it its own way)
    if (e.detail === 0 || e.pointerType === '' || e.mozInputSource === 6 || e.mozInputSource === 0) return;
    enable();
  }

  // Left on at an earlier visit: the browser may let this page start it by itself (it
  // knows the visitor has been using the site: a reload, mostly). Asked quietly, the
  // switch still reading armed: a context that runs before any gesture is that leave, and
  // the sound simply comes back. One that only starts at a later gesture is put back to
  // sleep: a click starts the sound by its own road (onFirstClick), and a key press is
  // not to.
  function autostart() {
    if (state !== 'armed') return;
    graph();
    const t0 = performance.now();
    ctx.resume().then(() => {
      if (state !== 'armed' || ctx.state !== 'running') return;
      const ua = navigator.userActivation;
      if (ua ? !ua.hasBeenActive : performance.now() - t0 < 3000) enable();
      else ctx.suspend().catch(() => {});
    }, () => {});
  }

  // ---------------------------------------------------------------------------
  // Videos: the cases and the welcome have sound of their own. While one plays out
  // loud the music steps aside, and comes back a moment after it stops (a seek or a
  // quick pause doesn't pump it in and out). The guide's effects are not ducked: the
  // page asks for none while a scene is open.
  // ---------------------------------------------------------------------------
  const videos = Array.from(document.querySelectorAll('dialog.scene video'));
  let ducked = false, duckT = 0;
  const loud = (v) => !v.paused && !v.ended && !v.muted && v.volume > 0;
  function setDuck(v) {
    ducked = v;
    if (ctx) approach(duck.gain, v ? 0 : 1, v ? 0.07 : 0.5);
  }
  function reduck() {
    const playing = videos.some(loud);
    clearTimeout(duckT);
    if (playing) { if (!ducked) setDuck(true); }
    else if (ducked) duckT = setTimeout(() => setDuck(false), 600);
  }
  for (const v of videos) {
    for (const type of ['play', 'playing', 'pause', 'ended', 'emptied', 'volumechange']) v.addEventListener(type, reduck);
  }

  // ---------------------------------------------------------------------------
  // The tab going away and coming back, and the system taking the output from us
  // ---------------------------------------------------------------------------
  let hushT = 0;
  function hush() {
    if (!ctx || state !== 'on') return;
    approach(master.gain, 0, 0.03);
    clearTimeout(hushT);
    hushT = setTimeout(() => {
      if (!document.hidden || state !== 'on') return;
      stopEffects();
      if (ctx.state === 'running') ctx.suspend();
      if (blank) blank.pause();
    }, 160);
  }
  function unhush() {
    clearTimeout(hushT);
    if (!ctx || state !== 'on') return;
    const up = () => { if (state === 'on' && !document.hidden) approach(master.gain, 1, 0.25); };
    // (frozen by the system before the timer above could let them go, a phone taking the
    // output away: no tail of an old effect sounds on as it wakes)
    if (ctx.state !== 'running') stopEffects();
    heard(true);
    ctx.resume().then(up, () => {}); // (whatever its state reads: see enable)
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? hush() : unhush()));
  window.addEventListener('pagehide', hush);
  window.addEventListener('pageshow', (e) => { if (e.persisted && !document.hidden) unhush(); });

  // Interrupted (a call, another app) or put to sleep under us while the page is in
  // view: it comes back by itself, or else at the visitor's next click.
  function onCtxState() {
    replayLate();
    if (state !== 'on' || document.hidden) return;
    if (ctx.state === 'running') approach(master.gain, 1, 0.25);
    else for (const what of ['click', 'touchend']) document.addEventListener(what, revive, true);
  }
  function revive() {
    if (state === 'on' && ctx.state !== 'running') { heard(true); ctx.resume().catch(() => {}); }
    else for (const what of ['click', 'touchend']) document.removeEventListener(what, revive, true);
  }

  // How loud the music is right now, 0 to 1 (for whatever wants to move with it).
  function level() {
    if (!analyser || state !== 'on' || !analyser.getFloatTimeDomainData) return 0; // (no such reader on an old Safari)
    analyser.getFloatTimeDomainData(levelBuf);
    let sum = 0;
    for (let i = 0; i < levelBuf.length; i++) sum += levelBuf[i] * levelBuf[i];
    return Math.min(1, Math.sqrt(sum / levelBuf.length) * 4);
  }

  // ---------------------------------------------------------------------------
  // Go
  // ---------------------------------------------------------------------------
  api.toggle = toggle;
  api.enable = enable;
  api.disable = disable;
  api.level = level;
  api.play = play;
  api.jet = jets.set;
  api.palms = palms.set;
  api.core = core.set;
  api.fight = beat.set;
  // (k: how far aside; t: for how long, s)
  // (whatever of these there is, by how their ids begin: let go of, over a moment)
  api.hush = (id) => { if (ctx) for (const o of live) if (o.id.startsWith(id)) letGo(o, ctx.currentTime, 0.12); };
  api.dip = (k, t) => {
    if (!aside || state !== 'on' || ctx.state !== 'running') return;
    const g = aside.gain, now = ctx.currentTime;
    approach(g, 1 - k, 0.012);
    g.setTargetAtTime(1, now + t, 0.16);
  };
  api.grim = (v) => {
    v = Math.round(v * 20) / 20;
    if (!far || v === grim) return;
    grim = v;
    approach(far.frequency, OPEN_HZ * Math.pow(420 / OPEN_HZ, v), 0.25);
  };
  api.sky = (i, v) => { if (skies[i]) skies[i].set(v); };
  api.place = place;

  btn.hidden = false;
  btn.addEventListener('click', toggle);
  // (the pointer on the switch: the file sets off, so the click finds it on its way)
  btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') fetchBed().catch(() => {}); }, { once: true });

  // ---------------------------------------------------------------------------
  // The gate: the visitor's answer is the gesture the browser wants, so "with sound"
  // starts it right there, and the gate waits (a little, never long) for the bed and the
  // guide's effects, so its entrance is heard from the first ignition.
  // ---------------------------------------------------------------------------
  const GATE_KEY = 'abissal_gate';
  const GATE_WAIT_MS = 4000; // (a slow line: the gate lifts anyway, and the sound catches up)
  const GATE_COME_MS = 15000; // (as long as the space may take to be there)
  const GATE_OUT_MS = 700; // (its fade: see .sound-gate in style.css)
  function runGate() {
    const onBtn = gateEl.querySelector('[data-gate="on"]');
    const offBtn = gateEl.querySelector('[data-gate="off"]');
    const label = onBtn.querySelector('.gate-label');
    const behind = Array.from(document.querySelectorAll('body > header, body > main, body > .skip-link'));
    for (const el of behind) el.inert = true;
    gateEl.hidden = false;
    let answered = false;

    function lift() {
      try { sessionStorage.setItem(GATE_KEY, '1'); } catch (e) { /* private mode */ }
      store.set(GATE_KEY, String(Date.now())); // (see the head of index.html)
      for (const el of behind) el.inert = false;
      gateEl.classList.add('is-leaving');
      doc.classList.remove('gate', 'gate-ready'); // (the page's own entrance plays as the gate fades)
      document.removeEventListener('keydown', onKey);
      gateDone();
      setTimeout(() => { gateEl.hidden = true; }, GATE_OUT_MS);
    }
    // on, with the guide's effects in: or as far as it got in the time allowed
    function settled() {
      return new Promise((res) => {
        const t = setTimeout(res, GATE_WAIT_MS);
        const done = () => { clearTimeout(t); res(); };
        const check = () => {
          if (state === 'loading') return;
          document.removeEventListener('abissal:sound', check);
          if (state !== 'on') return done(); // (off, or armed: not to be had right now)
          loadEffects(false);
          Promise.all(Object.values(fxLoad).map((p) => p && p.catch(() => {}))).then(done);
        };
        document.addEventListener('abissal:sound', check);
        check();
      });
    }
    function answer(on) {
      if (answered) return;
      answered = true;
      onBtn.disabled = offBtn.disabled = true;
      if (!on) {
        disable();
        lift();
        return;
      }
      onBtn.setAttribute('aria-busy', 'true');
      label.textContent = 'Afinando…';
      enable(); // (inside the click: the browser lets it start)
      loadEffects(false);
      settled().then(lift);
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); answer(false); }
    }
    onBtn.addEventListener('click', () => answer(true));
    offBtn.addEventListener('click', () => answer(false));
    // Asked once, as it is to be: where the page flies through a space it is a console out
    // there (flight-objects.js: door), and a star on its way is all there is to see till
    // that has come (.sound-gate::after). Where there is no space, or it is too long about
    // it, the page's own; whichever it is, it stays that.
    function ask() {
      if (doc.classList.contains('gate-ready')) return;
      clearTimeout(late);
      doc.classList.add('gate-ready');
      document.addEventListener('keydown', onKey);
      (store.get(KEY) === '0' ? offBtn : onBtn).focus({ preventScroll: true });
    }
    const late = setTimeout(ask, GATE_COME_MS);
    document.addEventListener('abissal:door', ask, { once: true });
    if (!doc.classList.contains('has-flight')) ask();
    // (the bed sets off at once: most of it is here by the time the visitor has read)
    fetchBed().catch(() => {});
  }

  if (gated) runGate();
  else if (store.get(KEY) === '1') {
    setState('armed');
    arm();
    // (by itself, where it may: tried once the page is in view)
    if (!document.hidden) autostart();
    else {
      const shown = () => {
        if (document.hidden) return;
        document.removeEventListener('visibilitychange', shown);
        autostart();
      };
      document.addEventListener('visibilitychange', shown);
    }
    const warm = () => fetchBed().catch(() => {});
    if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 4000 });
    else setTimeout(warm, 1500);
  }

  // Debug/QA handle (harmless in production)
  window.__sound = {
    get ctx() { return ctx; },
    get master() { return master; },
    get tone() { return tone; },
    get duck() { return duck; },
    get aside() { return aside; },
    get far() { return far; },
    get limiter() { return limiter; },
    get voices() { return music.n; },
    get ducked() { return ducked; },
    get effects() { return { loaded: Object.keys(fx), live: live.length, jet: jets.now, palms: palms.now, pan: panNow, hidden: hidNow }; },
    buses,
    table: SOUND,
  };
})();
