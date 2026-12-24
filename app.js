/**
 * Leonardo de Oliveira · Abissal
 * app.js: one requestAnimationFrame loop drives everything that moves.
 *
 * - The loop runs only while the tab is visible, and in reduced-motion mode only
 *   while something is still settling.
 * - Scroll and pointer handlers just store numbers; all DOM writes happen in the loop.
 * - Quality adapts: if frames get slow, the sea drops resolution and density.
 */
(function () {
  'use strict';

  const doc = document.documentElement;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mqDesktop = matchMedia('(min-width: 1025px)');
  const reduced = mqReduce.matches;

  const store = {
    get(key) {
      try { return localStorage.getItem(key); } catch (e) { return null; }
    },
    set(key, value) {
      try { localStorage.setItem(key, value); } catch (e) { /* private mode */ }
    },
  };

  // -------------------------------------------------------------------------
  // Content for the project scenes
  // -------------------------------------------------------------------------
  const PROJECTS = {
    'ai-dlc': {
      title: 'Adoção AI-DLC',
      tag: 'AI-DLC // FRAMEWORK',
      desc: 'Condução da iniciativa de adoção do AI Development Life Cycle na CWI, estruturando agentes de IA sob human oversight, spec-driven development e ciclos de entrega que aceleram o time de desenvolvimento sem remover a decisão e o senso crítico humano.',
      tech: ['AI Agents', 'Spec-Driven Dev', 'ADRs', 'LLMs', 'Mentoring'],
      metrics: [
        'Aumento de até 40% na velocidade de especificação e desenvolvimento',
        'Criação de esteiras e pipelines com validação semiautônoma',
        'Adoção de padrões de documentação contínua baseados em spec',
      ],
      video: 'assets/ai-dlc.mp4',
      poster: 'assets/posters/ai-dlc-960.webp',
    },
    'banco-abc': {
      title: 'Modularização Banco ABC',
      tag: 'MICROFRONTENDS // ANGULAR',
      desc: 'Liderança técnica na transição da plataforma corporativa de Internet Banking para uma arquitetura baseada em Microfrontends com Angular. Foco em modularização, independência de deploy e alta performance.',
      tech: ['Angular', 'Webpack Module Federation', 'Microfrontends', 'RxJS', 'TypeScript'],
      metrics: [
        'Independência completa de deploy para mais de 8 sub-times',
        'Redução do tempo de carregamento inicial (LCP) em 35%',
        'Implementação de Design System unificado e automatizado',
      ],
      video: 'assets/abc.mp4',
      poster: 'assets/posters/abc-960.webp',
    },
    ciee: {
      title: 'Cobrança CIEE',
      tag: 'FINANCIAL ENGINES // SPRING',
      desc: 'Desenvolvimento e projeto de uma engine financeira de alta resiliência e processamento em lote para conciliação bancária, faturamento e emissão de cobranças automáticas para o CIEE.',
      tech: ['Java', 'Spring Boot', 'Spring Batch', 'React', 'Docker'],
      metrics: [
        'Processamento resiliente de mais de 500 mil registros diários',
        'Redução de falhas de integração com bancos para menos de 0.01%',
        'Interface de administração em tempo real desenvolvida em React',
      ],
      video: 'assets/ciee.mp4',
      poster: 'assets/posters/ciee-960.webp',
    },
    'app-ouze': {
      title: 'Reescrita App Ouze',
      tag: 'MOBILE ARCHITECTURE // FLUTTER',
      desc: 'Reengenharia completa do aplicativo de serviços financeiros Ouze utilizando Flutter, substituindo a versão legada e entregando uma interface fluida com animações premium e arquitetura modular de alta testabilidade.',
      tech: ['Flutter', 'Dart', 'Clean Architecture', 'CI/CD Mobile'],
      metrics: [
        'Aumento da nota do aplicativo nas lojas (App Store e Play Store)',
        'Base de código unificada reduzindo custos de manutenção em 45%',
        'Implementação de criptografia local ponta a ponta',
      ],
      video: 'assets/ouze.mp4',
      poster: 'assets/posters/ouze-960.webp',
    },
  };

  // The question each seat at the table asks, and how he helps with it (AI Governada,
  // last beat). as: how the visitor is introduced in the message left ready in the form.
  const SEATS = {
    ceo: {
      as: 'CEO',
      ask: '“Quando isso vira resultado?”',
      answer: 'O piloto nasce com um ponto de partida medido. Ajudo a escolher por onde começar e a ler o número com honestidade antes de qualquer decisão de escalar.',
    },
    cio: {
      as: 'CIO / CTO',
      ask: '“Como escalar sem criar outro legado?”',
      answer: 'Com arquitetura de referência, decisões registradas em ADRs e uma plataforma só. Ajudo a desenhar esse trilho para que cada time entre nele com o core protegido por APIs.',
    },
    cro: {
      as: 'líder de Riscos',
      ask: '“Quem responde pelo que o agente fez?”',
      answer: 'Uma pessoa com nome. Ajudo a definir a identidade e o limite de cada agente, e a guardar quem aprovou, quando e com base em qual especificação.',
    },
    cfo: {
      as: 'CFO',
      ask: '“Quanto custa, e quem controla?”',
      answer: 'O custo aparece por agente e por entrega, com teto definido antes de rodar. Ajudo a montar essa visão e a rever, a cada nível, o que vale manter.',
    },
  };

  // -------------------------------------------------------------------------
  // Elements and layout cache (measured on resize only, never per frame)
  // -------------------------------------------------------------------------
  const el = {
    canvas: $('#abyss'),
    story: $('#historia'),
    work: $('#projetos'),
    orbit: $('#ai-governada'),
    orbitStage: $('.orbit-stage'),
    workStage: $('.work-stage'),
    beats: $$('.beat'),
    stops: $$('.orbit-stop'),
    orbitRail: $('#orbit-rail'),
    phases: $$('.phase'),
    layers: $$('.layer'),
    levels: $$('.level'),
    ring: $('.story-orbit'),
    heroInner: $('.hero-inner'),
    contact: $('#contato'),
    items: $$('.tl-item'),
    cards: $$('.tl-card'),
    rail: $$('.rail-year'),
    railBox: $('#story-rail'),
    bar: $('.topbar'),
    deck: $('#deck'),
    projects: $$('.project'),
    projectCards: $$('.project-card'),
    deckIndex: $('#deck-index'),
    deckName: $('#deck-name'),
    deckFill: $('#deck-fill'),
    navLinks: $$('.nav-link'),
    welcome: $('#welcome-dialog'),
    welcomeVideo: $('#welcome-video'),
    detail: $('#project-dialog'),
    detailVideo: $('#detail-video'),
    detailPlay: $('#detail-play'),
    detailRec: $('#detail-rec'),
  };
  // The years each stage of the timeline covers, as its card has them (counted from the first).
  const spans = el.cards.map((c) => ['--from', '--to'].map((v) => parseFloat(c.style.getPropertyValue(v)) || 0));
  const CARD_RISE = 220; // px from one card of the timeline down to the next
  const CARD_K = 0.82; // the cards are laid out at the size they have in front, 1 / this larger than they stand on the ring (avatar-scene.js, the same)
  const WAY_TURN = Math.PI; // how far the strands round the cards turn, a stage
  const projectNames = el.projects.map((p) => $('.project-title', p).textContent.trim());

  const layout = { vw: 0, vh: 0, desktop: true, story: { top: 0, h: 1 }, work: { top: 0, h: 1 }, orbit: { top: 0, h: 1 }, contact: { top: 0, h: 1 } };
  // With the guide on a desktop the deck reaches its last card early and holds it while
  // the stage is still pinned: the guide runs off the end of it (avatar-scene.js,
  // DECK_DWELL, the same share of the viewport).
  const DECK_DWELL = 0.4;
  const deckHold = () => (layout.desktop && doc.classList.contains('has-ledge') ? DECK_DWELL * layout.vh : 0);

  function measure() {
    const sy = window.scrollY;
    const box = (node) => {
      const r = node.getBoundingClientRect();
      return { top: r.top + sy, h: r.height };
    };
    layout.vw = window.innerWidth;
    layout.vh = window.innerHeight;
    layout.desktop = mqDesktop.matches;
    layout.story = box(el.story);
    layout.work = box(el.work);
    layout.orbit = box(el.orbit);
    layout.contact = box(el.contact);
    painted.story = painted.deck = painted.year = painted.orbit = painted.warp = -1;
    panel.measure();
    if (!layout.desktop) clearInlineStyles();
    // (where each card's middle is on the page, and along the deck: stacked, they turn by it)
    if (!layout.desktop) plates.forEach((P) => {
      const r = P.node.getBoundingClientRect();
      P.midY = r.top + sy + r.height / 2;
      P.midX = r.left + r.width / 2 + (P.kind === 'deck' ? el.deck.scrollLeft : 0);
    });
    look.wasX = 9; // (laid out afresh)
    wake();
  }

  function clearInlineStyles() {
    el.heroInner.style.translate = el.deck.style.perspectiveOrigin = '';
    el.items.concat(el.projects, el.beats, el.levels, [el.workStage, el.orbitStage, el.ring]).forEach((node) => {
      node.style.transform = '';
      node.style.opacity = '';
      node.style.visibility = '';
      node.style.pointerEvents = '';
      node.style.zIndex = '';
    });
    markActiveProject();
  }

  // -------------------------------------------------------------------------
  // The ship's panel (the menu). The five sections are sectors on a route, and the
  // guide's helmet flies along it: over a sector's mark as its section begins, on toward
  // the next as it is read through. It chases the scroll the way the guide does, leaning
  // and burning by how fast it goes; the readings beside it say the same in words. It
  // runs only while something moves.
  // -------------------------------------------------------------------------
  const panel = (() => {
    const route = $('#hud-route'), ship = $('.route-ship'), flame = $('.ship-flame'), gone = $('.route-gone');
    if (!el.bar || !route || !ship) return { measure() {}, wake() {} };
    const vel = $('#hud-vel'), km = $('#hud-km'), word = $('#hud-state'), box = $('.route');
    const FAR = 6000; // (the whole way, km)
    const P = { xs: [], ys: [], max: 1, from: 0, to: 1, x: NaN, y: 0, v: 0, face: 1, raf: 0, last: 0 };
    const shown = { km: -1, word: '', past: -1 };
    const tags = el.navLinks.map((a, i) => {
      a.style.setProperty('--i', i);
      const t = document.createElement('span');
      t.className = 'nav-tag';
      t.setAttribute('aria-hidden', 'true');
      a.append(t);
      const aim = () => {
        const off = Math.round((Math.abs(P.ys[i] - window.scrollY) / P.max) * FAR);
        t.textContent = `Setor ${i + 1} · ${a.hasAttribute('aria-current') ? 'você está aqui' : `a ${off.toLocaleString('pt-BR')} km`}`;
      };
      a.addEventListener('pointerenter', aim);
      a.addEventListener('focus', aim);
      return t;
    });
    const place = (y) => {
      const { xs, ys } = P;
      let i = ys.length - 1;
      while (i > 0 && y < ys[i]) i--;
      if (i === ys.length - 1) return xs[i];
      return xs[i] + (xs[i + 1] - xs[i]) * clamp01((y - ys[i]) / Math.max(1, ys[i + 1] - ys[i]));
    };
    function draw(level) {
      const lean = reduced ? 0 : Math.max(-16, Math.min(16, P.v * 0.006));
      ship.style.transform = `translate3d(${P.x.toFixed(2)}px,0,0) rotate(${lean.toFixed(1)}deg) scaleX(${P.face})`;
      flame.style.transform = `scaleX(${(0.12 + 0.88 * level).toFixed(3)})`;
      gone.style.transform = `scaleX(${clamp01((P.x - P.from) / Math.max(1, P.to - P.from)).toFixed(4)})`;
      vel.style.clipPath = `inset(0 ${(93 - 93 * level).toFixed(1)}% 0 0)`;
      const at = Math.round((clamp01(P.y / P.max)) * FAR);
      if (at !== shown.km) km.textContent = (shown.km = at).toLocaleString('pt-BR');
      const warp = orbitState.rush > 0.12;
      const say = warp ? 'Hiperespaço' : level > 0.04 ? 'Em voo' : 'Pairando';
      if (say !== shown.word) word.textContent = shown.word = say;
      const past = P.xs.filter((x) => x <= P.x + 1).length;
      if (past !== shown.past) {
        shown.past = past;
        el.navLinks.forEach((a, i) => a.classList.toggle('is-past', i < past));
      }
    }
    function frame(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - P.last) / 1000));
      P.last = now;
      const y = window.scrollY, raw = (y - P.y) / dt;
      P.y = y;
      P.v += (raw - P.v) * (1 - Math.exp(-dt * 9));
      const goal = place(y);
      P.x += (goal - P.x) * (reduced ? 1 : 1 - Math.exp(-dt * 11));
      if (Math.abs(P.v) > 60) P.face = P.v < 0 ? -1 : 1;
      const rest = Math.abs(P.v) < 4 && Math.abs(goal - P.x) < 0.15 && orbitState.rush < 0.01;
      if (rest) { P.x = goal; P.v = 0; P.face = 1; }
      draw(rest || reduced ? 0 : Math.max(orbitState.rush, 1 - Math.exp(-Math.abs(P.v) / (layout.vh * 1.7))));
      P.raf = rest ? 0 : requestAnimationFrame(frame);
    }
    return {
      measure() {
        const L = layout;
        P.max = Math.max(1, doc.scrollHeight - L.vh);
        P.ys = [0, L.story.top, L.work.top, L.orbit.top, L.contact.top].map((y) => Math.min(y, P.max));
        const edge = parseFloat(getComputedStyle(route).paddingLeft) || 0;
        P.xs = el.navLinks.map((a) => (a.offsetWidth ? a.offsetLeft + a.offsetWidth / 2 : edge));
        [P.from, P.to] = [P.xs[0], P.xs[P.xs.length - 1]];
        const set = (k, v) => box.style.setProperty(k, `${v.toFixed(1)}px`);
        set('--from', P.from);
        set('--to', P.to);
        set('--jump-a', P.xs[2] + 13);
        set('--jump-b', P.xs[3] - 13);
        P.y = window.scrollY;
        P.x = place(P.y);
        shown.past = -1;
        draw(0);
        tags.forEach((t) => { t.textContent = ''; });
      },
      wake() {
        if (P.raf || !P.xs.length) return;
        P.last = performance.now();
        P.raf = requestAnimationFrame(frame);
      },
    };
  })();

  // -------------------------------------------------------------------------
  // State
  // -------------------------------------------------------------------------
  const s = {
    scrollY: window.scrollY,
    storyP: 0,
    workP: 0,
    orbitP: 0,
    warpP: 0,
    jump: null,
    morph: 0,
    detail: false,
    welcome: false,
    hover: null,
    lastInput: performance.now(),
  };
  // Where the visitor looks from: the pointer, eased (-1..1, up is +). See stepDepth.
  const look = { x: 0, y: 0, toX: 0, toY: 0, wasX: 9, wasY: 9 };
  const painted = { story: -1, gate: -1, deck: -1, year: -1, orbit: -1, warp: -1, stop: -1, phase: -1, layer: -1 };

  // -------------------------------------------------------------------------
  // The sea
  // -------------------------------------------------------------------------
  let engine = null;
  let ladder = [];
  let level = 0;

  function startEngine() {
    if (!window.Abyss || !el.canvas) return;
    const dprMax = window.devicePixelRatio || 1;
    const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
    const weak = (navigator.hardwareConcurrency || 8) < 4 || (navigator.deviceMemory || 8) < 4;
    let base = phone ? { count: 3600, dpr: Math.min(dprMax, 1.5) } : weak ? { count: 4200, dpr: Math.min(dprMax, 1.25) } : { count: 6000, dpr: Math.min(dprMax, 1.5) };

    try {
      engine = window.Abyss.create(el.canvas, { reducedMotion: reduced, count: base.count, dpr: base.dpr, stages: spans.length, years: spans[spans.length - 1][1] });
    } catch (err) {
      console.error(err);
      engine = null;
    }
    if (!engine) {
      doc.classList.add('no-webgl');
      el.canvas.hidden = true;
      return;
    }

    // Software renderers (no GPU) start at the bottom of the ladder.
    try {
      const info = engine.gl.getExtension('WEBGL_debug_renderer_info');
      const name = info ? String(engine.gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
      if (/swiftshader|llvmpipe|softpipe|basic render/i.test(name)) base = { count: 3000, dpr: Math.min(dprMax, 0.75) };
    } catch (e) { /* ignore */ }

    ladder = [
      base,
      { count: base.count, dpr: Math.min(base.dpr, 1.25) },
      { count: Math.round(base.count * 0.8), dpr: Math.min(base.dpr, 1) },
      { count: Math.round(base.count * 0.65), dpr: Math.min(base.dpr, 0.85) },
      { count: Math.round(base.count * 0.5), dpr: Math.min(base.dpr, 0.75) },
    ];
    level = 0;
    engine.setQuality(ladder[0]);
    sizeCanvas();
    if ('ResizeObserver' in window) new ResizeObserver(sizeCanvas).observe(el.canvas);
    doc.classList.add('has-webgl');
    wake();
  }

  function sizeCanvas() {
    if (!engine) return;
    engine.resize(el.canvas.clientWidth || window.innerWidth, el.canvas.clientHeight || window.innerHeight);
    wake();
  }

  // Frame-time watchdog: step down one rung when frames average slower than ~42 fps.
  const perf = { sum: 0, n: 0, since: 0, cooldown: 0 };
  function watchQuality(ms, now) {
    if (!engine || level >= ladder.length - 1) return;
    if (ms > 120 || now < perf.cooldown) { perf.sum = perf.n = 0; perf.since = now; return; }
    perf.sum += ms;
    perf.n++;
    if (now - perf.since < 1500) return;
    const avg = perf.sum / perf.n;
    perf.sum = perf.n = 0;
    perf.since = now;
    if (avg > 24) {
      level++;
      engine.setQuality(ladder[level]);
      perf.cooldown = now + 2000;
    }
  }

  // -------------------------------------------------------------------------
  // The loop
  // -------------------------------------------------------------------------
  let raf = 0;
  let running = false;
  let last = 0;
  let carry = 0;
  let tick = 0;

  function wake() {
    if (running || document.hidden) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  function sleep() {
    running = false;
    cancelAnimationFrame(raf);
  }

  function frame(now) {
    const ms = last ? now - last : 16.7;
    last = now;
    let dt = ms / 1000 + carry;
    carry = 0;

    // After 20 s without any input the sea drifts at half the frame rate.
    if (!reduced && now - s.lastInput > 20000 && (tick++ & 1)) {
      carry = dt;
      raf = requestAnimationFrame(frame);
      return;
    }

    const settling = update(dt) | stepDepth(dt);
    if (engine) {
      engine.render(dt);
      watchQuality(ms, now);
    }

    const keepGoing = engine ? !reduced || engine.busy || settling : settling;
    if (keepGoing && !document.hidden) {
      raf = requestAnimationFrame(frame);
    } else {
      running = false;
    }
  }

  // Everything scroll-driven, computed from cached layout numbers.
  function update(dt) {
    const L = layout;
    const y = s.scrollY;
    const vh = L.vh;

    const storyIn = clamp01((y + vh - L.story.top) / vh);
    const workIn = clamp01((y + vh - L.work.top) / (vh * 0.5));
    const contactIn = clamp01((y + vh - L.contact.top) / (vh * 0.5));
    s.morph = storyIn * (1 - workIn);

    const storyT = clamp01((y - L.story.top) / Math.max(1, L.story.h - vh));
    const workT = clamp01((y - L.work.top) / Math.max(1, L.work.h - vh - deckHold()));
    // Into the orbit area: the screenful of scroll between the two stages is the jump.
    const warpT = clamp01((y + vh - L.orbit.top) / vh);
    const orbitT = clamp01((y - L.orbit.top) / Math.max(1, L.orbit.h - vh));
    const k1 = reduced ? 1 : 1 - Math.exp(-dt * 7);
    const k2 = reduced ? 1 : 1 - Math.exp(-dt * 16);
    s.storyP += (storyT - s.storyP) * k1;
    s.workP += (workT - s.workP) * k2;
    if (Math.abs(storyT - s.storyP) < 1e-4) s.storyP = storyT;
    if (Math.abs(workT - s.workP) < 1e-4) s.workP = workT;
    s.orbitP += (orbitT - s.orbitP) * k1;
    s.warpP += (warpT - s.warpP) * k2;
    if (Math.abs(orbitT - s.orbitP) < 1e-4) s.orbitP = orbitT;
    if (Math.abs(warpT - s.warpP) < 1e-4) s.warpP = warpT;
    stepJump(dt);
    const away = ramp(s.warpP, 0.08, 0.4); // (the projects' code rain, gone)
    const there = ramp(s.warpP, 0.5, 0.78); // (the orbit area, come up behind the streaks)
    const rush = Math.max(ramp(s.warpP, 0.1, 0.42) * (1 - ramp(s.warpP, 0.6, 0.94)), jumpRush());
    const O = orbitAt(s.orbitP);
    orbitState.b = O.b;
    orbitState.sub = O.sub;
    orbitState.warp = s.warpP;
    orbitState.rush = reduced ? 0 : rush;
    if (orbitState.rush > 0.01) panel.wake();
    orbitState.phase = phaseAt(O);
    orbitState.layer = layerAt(O);
    orbitState.road = roadAt(O);
    const matrix = workIn * (1 - away);

    if (engine) {
      const t = engine.target;
      t.morph = s.morph;
      t.matrix = s.detail ? 0 : matrix;
      t.neural = contactIn;
      t.orbit = s.detail ? 0 : there * (1 - contactIn);
      t.warp = reduced ? 0 : rush;
      t.beat = O.b;
      t.phase = orbitState.phase;
      t.layer = orbitState.layer;
      t.road = orbitState.road;
      t.dawn = clamp01(O.b / 4);
      t.sink = O.b < 0.5 ? 0 : O.b > 3.5 ? 0.35 : 1;
      // the sky they all hang in: over the hero the planet lies under it by night and is
      // left behind as the page climbs; the galaxy dims behind the projects' code
      const aside = s.detail || s.welcome;
      const open = 1 - 0.8 * workIn;
      t.home = aside ? 0 : 1 - ramp(storyIn, 0.55, 1);
      t.leave = storyIn;
      t.sky = (aside ? 0.4 : 1) * (open + (0.62 - open) * there) * (1 - 0.35 * contactIn);
      t.climb = (y / vh) * 0.17;
      const tall = L.vw / vh;
      if (L.desktop) engine.setChart(tall * 0.484, 0.02, Math.min(0.88, (tall * 0.484 - 0.03) / 0.95), 1); // (behind the guide: anchorFor in avatar-scene.js)
      else engine.setChart(0, 0.4, Math.min(0.62, tall * 0.98), 0.55);
      engine.setStage(L.desktop ? 0.48 : 0, L.desktop ? 1 : 0.2); // (stacked, they stand behind the text: faint)
      t.grid = s.detail ? 1 : 0;
      t.welcome = s.welcome ? 1 : 0;
      // the Way winds round the cards, in the space placeStory lays them out in; stacked, it
      // only passes behind them
      const f = s.storyP * (N - 1), i0 = Math.min(N - 2, Math.floor(f)), i1 = f - i0;
      const span = (k) => spans[i0][k] + (spans[i0 + 1][k] - spans[i0][k]) * i1;
      engine.setWay({
        f, turn: WAY_TURN, from: span(0), to: span(1),
        r: L.desktop ? Math.min(560, Math.max(430, L.vw * 0.33)) : L.vw * 0.44,
        rise: L.desktop ? CARD_RISE : vh * 0.3,
        y: L.desktop ? Math.max(0, L.story.top - y) + Math.min(0, L.story.top + L.story.h - vh - y) : 0,
        k: L.desktop ? 1 : 0.5,
        yaw: L.desktop && !reduced ? (-look.x * TURN.yaw * Math.PI) / 180 : 0,
        pitch: L.desktop && !reduced ? (-look.y * TURN.pitch * Math.PI) / 180 : 0,
      });
      engine.setCamera(s.detail ? 14 : 0, s.detail ? 8 : 13);
    }

    if (L.desktop) {
      // With the guide's time tunnels the cards hold on a moment as the stage lets go:
      // it flies out through the last one while that is still in view.
      const hold = doc.classList.contains('has-tunnels') ? vh * 0.3 : 0;
      placeStory(s.storyP, hold ? storyIn * (1 - clamp01((y + vh - L.work.top - hold) / (vh * 0.5))) : s.morph);
      placeDeck(s.workP);
      placeWarp(s.warpP, y);
      placeOrbit(s.orbitP, O);
    }
    return s.storyP !== storyT || s.workP !== workT || s.orbitP !== orbitT || s.warpP !== warpT || !!s.jump;
  }

  // -------------------------------------------------------------------------
  // AI Governada: in orbit
  // -------------------------------------------------------------------------
  // Five beats on one pinned stage. Each holds for a while and then hands over to the
  // next; the phases, the platform and the levels hold longest, because the scroll walks
  // through their parts. (hold, cross: in screenfuls; the section's height in style.css shares
  // them out.) What the guide needs to fly along with it is in window.abissalOrbit.
  const ORBIT = { hold: [0.35, 0.9, 1.05, 1.5, 0.45], cross: 0.38 };
  const ORBIT_LEN = ORBIT.hold.reduce((a, b) => a + b, 0) + ORBIT.cross * (ORBIT.hold.length - 1);
  const ramp = (v, a, b) => { const k = clamp01((v - a) / (b - a)); return k * k * (3 - 2 * k); };
  const orbitState = (window.abissalOrbit = { b: 0, sub: 0, warp: 0, phase: 0, layer: 0, road: 0 });
  // progress through the section -> b: the beat (whole while it holds, a fraction while
  // it hands over); sub: how far through the hold it is
  function orbitAt(p) {
    let x = p * ORBIT_LEN;
    for (let i = 0; i < ORBIT.hold.length; i++) {
      if (x <= ORBIT.hold[i] || i === ORBIT.hold.length - 1) return { b: i, sub: clamp01(x / ORBIT.hold[i]) };
      x -= ORBIT.hold[i];
      if (x < ORBIT.cross) return { b: i + ramp(x, 0, ORBIT.cross) * 0.9999, sub: 1 };
      x -= ORBIT.cross;
    }
    return { b: 0, sub: 0 };
  }
  // the scroll that lands on a beat, a little way into its hold
  function orbitTop(i) {
    let x = 0;
    for (let k = 0; k < i; k++) x += ORBIT.hold[k] + ORBIT.cross;
    if (i) x += 0.04;
    return layout.orbit.top + (x / ORBIT_LEN) * (layout.orbit.h - layout.vh);
  }
  // the platform's layer in focus, from the foundation (0) up to the experience (4)
  const layerAt = (O) => (O.b < 2 ? 0 : O.b > 2 ? 4 : clamp01((O.sub - 0.06) / 0.86) * 4);
  // the AI-DLC's phase in focus: 0, 1, 2
  const phaseAt = (O) => (O.b < 1 ? 0 : O.b > 1 ? 2 : Math.min(2, Math.floor(O.sub * 3)));
  // How far up the levels the road is lit, which is where the guide is on it: it stops
  // over each level, for its decision, and flies on to the next.
  const STOP = 0.145, LEG = (1 - 4 * STOP) / 3;
  const roadAt = (O) => {
    if (O.b < 3) return 0.125 * clamp01(O.b - 2);
    if (O.b > 3) return 0.875 + 0.125 * clamp01((O.b - 3) * 2);
    const i = Math.min(3, Math.floor(O.sub / (STOP + LEG)));
    return 0.125 + 0.25 * (i + (i < 3 ? ramp(O.sub - i * (STOP + LEG), STOP, STOP + LEG) : 0));
  };

  // The jump: the projects' stage, still where it was, flies past the camera; then the
  // new one comes up out of the distance, already in its place.
  function placeWarp(p, y) {
    if (p === painted.warp && (p === 0 || p === 1)) return;
    painted.warp = p;
    const L = layout;
    const out = ramp(p, 0.02, 0.36), come = ramp(p, 0.68, 0.98);
    const W = el.workStage.style, S = el.orbitStage.style;
    if (p <= 0) {
      W.transform = W.opacity = W.visibility = '';
    } else {
      // (held still in the view for the jump's own screenful, no further: rushed past, it
      // must not end up, unseen, over what comes after)
      const d = p >= 1 ? 0 : Math.max(0, Math.min(L.vh, y - (L.orbit.top - L.vh)));
      W.transform = `translate3d(0, ${d.toFixed(1)}px, 0) scale(${(reduced ? 1 : 1 + out * out * 1.5).toFixed(4)})`;
      W.opacity = (1 - out).toFixed(3);
      W.visibility = out >= 1 ? 'hidden' : '';
    }
    if (p >= 1) {
      S.transform = S.opacity = S.visibility = '';
    } else {
      const d = p <= 0 ? 0 : Math.max(-L.vh, Math.min(0, y - L.orbit.top));
      S.transform = `translate3d(0, ${d.toFixed(1)}px, 0) scale(${(reduced ? 1 : 0.8 + 0.2 * come).toFixed(4)})`;
      S.opacity = come.toFixed(3);
      S.visibility = come <= 0 ? 'hidden' : '';
    }
  }

  function placeOrbit(p, O) {
    if (Math.abs(p - painted.orbit) < 1e-5) return;
    painted.orbit = p;
    el.beats.forEach((node, i) => {
      // (the one leaving is gone by halfway, the one arriving starts there)
      const off = O.b - i, k = ramp(Math.abs(off), 0.05, 0.5), on = k < 1;
      node.style.opacity = on ? (1 - k).toFixed(3) : '0';
      node.style.visibility = on ? '' : 'hidden';
      node.style.transform = `translate3d(0, ${(-Math.sign(off) * k * 46).toFixed(1)}px, 0)`;
      node.classList.toggle('is-on', k < 0.5);
    });
    const stop = Math.round(O.b);
    if (el.orbitRail) el.orbitRail.style.setProperty('--p', p.toFixed(4));
    if (stop !== painted.stop) {
      painted.stop = stop;
      el.stops.forEach((btn, i) => {
        btn.classList.toggle('is-active', i === stop);
        if (i === stop) btn.setAttribute('aria-current', 'step');
        else btn.removeAttribute('aria-current');
      });
    }
    const phase = phaseAt(O);
    if (phase !== painted.phase) {
      painted.phase = phase;
      el.phases.forEach((node, i) => { node.classList.toggle('is-on', i <= phase); node.classList.toggle('is-now', i === phase); });
    }
    const layer = el.layers.length - 1 - Math.round(layerAt(O)); // (the list reads from the top down)
    if (layer !== painted.layer) {
      painted.layer = layer;
      el.layers.forEach((node, i) => node.classList.toggle('is-on', i === layer));
    }
    const road = roadAt(O), n = el.levels.length;
    el.levels.forEach((node, i) => {
      const at = (i + 0.5) / n;
      node.classList.toggle('is-on', road >= at - 0.09);
      node.classList.toggle('is-now', road >= at - 0.09 && (road < at + 0.09 || i === n - 1));
    });
  }

  function scrollToBeat(i) {
    if (!layout.desktop) {
      el.beats[i].scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      return;
    }
    window.scrollTo({ top: Math.round(orbitTop(i)), behavior: reduced ? 'auto' : 'smooth' });
  }
  el.stops.forEach((btn, i) => btn.addEventListener('click', () => scrollToBeat(i)));
  $$('[data-beat-to]').forEach((btn) => btn.addEventListener('click', () => scrollToBeat(+btn.dataset.beatTo)));

  // Straight there from a link (the menu, the hero's line for companies): the page goes
  // dark, the jump runs on the clock and the new area comes up behind it, instead of the
  // whole page rushing by. The guide flies it too (avatar-scene.js: WARP.time, the same).
  const JUMP = 2.1;
  function stepJump(dt) {
    const J = s.jump;
    if (!J) return;
    J.t += Math.min(dt, 0.05) / JUMP;
    if (!J.moved && J.t >= 0.45) {
      J.moved = true;
      window.scrollTo({ top: Math.round(layout.orbit.top), behavior: 'instant' });
      s.scrollY = window.scrollY;
      s.warpP = 1;
      s.orbitP = 0;
      s.storyP = s.workP = 1;
      el.orbit.focus({ preventScroll: true });
    }
    const main = el.orbit.parentElement.style;
    main.transition = 'none';
    main.opacity = (J.t < 0.45 ? 1 - ramp(J.t, 0, 0.2) : ramp(J.t, 0.68, 0.94)).toFixed(3);
    if (J.t >= 1) {
      s.jump = null;
      main.opacity = main.transition = '';
    }
  }
  const jumpRush = () => (s.jump ? ramp(s.jump.t, 0.03, 0.26) * (1 - ramp(s.jump.t, 0.6, 0.9)) : 0);
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href="#ai-governada"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (reduced || !engine) return; // (a plain link then)
    e.preventDefault();
    if (s.jump) return;
    const y = window.scrollY, L = layout;
    if (location.hash !== '#ai-governada') history.pushState(null, '', '#ai-governada');
    // (already there: just back to its start)
    if (y > L.orbit.top - L.vh * 0.5 && y < L.contact.top - L.vh * 0.5) {
      window.scrollTo({ top: Math.round(L.orbit.top), behavior: 'smooth' });
      return;
    }
    s.jump = { t: 0, moved: false };
    markInput();
    wake();
  });

  // The seat at the table: each one's own question. A tab list, arrows and all.
  const seats = $$('.seat');
  let seatPicked = '';
  function pickSeat(btn, focus) {
    const data = SEATS[btn.dataset.seat];
    seatPicked = data.as;
    seats.forEach((b) => {
      const on = b === btn;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    const panel = $('#seat-panel');
    panel.setAttribute('aria-labelledby', btn.id);
    $('#seat-ask').textContent = data.ask;
    $('#seat-answer').textContent = data.answer;
    if (!reduced && panel.animate) panel.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    if (focus) btn.focus({ preventScroll: true });
  }
  seats.forEach((btn, i) => {
    btn.addEventListener('click', () => pickSeat(btn));
    btn.addEventListener('keydown', (e) => {
      const n = seats.length;
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      pickSeat(seats[(to + n) % n], true);
    });
  });
  // The way out of the area: the contact form with the subject already written (never
  // over something the visitor wrote).
  let drafted = '';
  $$('[data-exec]').forEach((a) => {
    a.addEventListener('click', () => {
      const field = $('#form-message');
      if (field.value.trim() && field.value !== drafted) return;
      drafted = `Quero trocar uma ideia sobre AI Governada.${seatPicked ? ` Falo como ${seatPicked}.` : ''}`;
      field.value = drafted;
    });
  });

  // Story cards ride a ring around the spine and descend one by one.
  const N = el.items.length;
  const STEP = 360 / N;
  function placeStory(p, morph) {
    const gate = clamp01((morph - 0.6) / 0.4);
    if (Math.abs(p - painted.story) < 1e-5 && Math.abs(gate - painted.gate) < 1e-4) return;
    painted.story = p;
    painted.gate = gate;

    const spin = -p * (N - 1) * STEP;
    let front = 0;
    let frontDepth = -1;
    for (let i = 0; i < N; i++) {
      const node = el.items[i];
      const deg = i * STEP + spin;
      const rad = (deg * Math.PI) / 180;
      const x = Math.sin(rad) * 360;
      const z = Math.cos(rad) * 360;
      const depth = (z / 360 + 1) / 2;
      const y = (i - p * (N - 1)) * CARD_RISE;
      let dn = deg % 360;
      if (dn > 180) dn -= 360;
      if (dn < -180) dn += 360;
      const near = clamp01(2.8 - Math.abs(i - p * (N - 1)) * 1.2);
      const opacity = (0.22 + depth * 0.78) * gate * near;
      node.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${(dn * 0.3).toFixed(1)}deg) scale(${CARD_K})`;
      const P = plateOf.get(el.cards[i]);
      P.yaw = dn * 0.3;
      P.px = x / (2000 - z);
      P.py = y / (2000 - z);
      node.style.opacity = opacity.toFixed(3);
      node.style.visibility = opacity < 0.01 ? 'hidden' : '';
      node.classList.toggle('is-gone', opacity < 0.01);
      // (the card in front and its visible neighbours take the pointer: a click on a neighbour travels to it)
      node.style.pointerEvents = gate > 0.5 && (depth > 0.9 || opacity > 0.12) ? 'auto' : 'none';
      if (depth > frontDepth) {
        frontDepth = depth;
        front = i;
      }
    }
    for (let i = 0; i < N; i++) {
      const on = gate > 0.5 && i === front && frontDepth > 0.92;
      el.items[i].classList.toggle('is-focus', on);
      if (!on && s.hover === el.cards[i]) setHover(null);
    }
    if (el.railBox) el.railBox.style.setProperty('--p', p.toFixed(4));
    const year = Math.round(p * (N - 1));
    if (year !== painted.year) {
      painted.year = year;
      el.rail.forEach((r, i) => {
        r.classList.toggle('is-active', i === year);
        if (i === year) r.setAttribute('aria-current', 'step');
        else r.removeAttribute('aria-current');
      });
    }
  }

  // Projects coverflow: the card nearest the centre is the active one.
  const M = el.projects.length;
  let activeProject = 0;
  function placeDeck(p) {
    if (Math.abs(p - painted.deck) < 1e-5) return;
    painted.deck = p;
    const f = p * (M - 1);
    for (let i = 0; i < M; i++) {
      const node = el.projects[i];
      const rel = i - f;
      const abs = Math.abs(rel);
      const sign = rel < 0 ? -1 : rel > 0 ? 1 : 0;
      const x = sign * Math.min(abs, 2.4) * 280;
      const z = -Math.min(abs, 3) * 250;
      const ry = -sign * Math.min(abs, 1.5) * 22;
      const scale = Math.max(0.48, 1 - Math.min(abs, 2.5) * 0.17);
      node.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, 0, ${z.toFixed(1)}px) rotateY(${ry.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
      const P = plateOf.get(el.projectCards[i]);
      P.yaw = ry;
      P.px = x / (1600 - z);
      node.style.opacity = Math.max(0, 1 - abs * 0.3).toFixed(3);
      node.style.zIndex = String(1000 - Math.round(abs * 100));
      node.classList.toggle('is-active', abs < 0.5);
    }
    setDeckHud(Math.round(f), p);
  }

  function setDeckHud(index, progress) {
    if (index !== activeProject || progress === 0) {
      activeProject = index;
      el.deckIndex.textContent = String(index + 1).padStart(2, '0');
      el.deckName.textContent = projectNames[index] || '';
      if (!layout.desktop) markActiveProject();
    }
    el.deckFill.style.transform = `scaleX(${progress.toFixed(4)})`;
  }

  // Phones and tablets: the channel in the middle of the deck is on air.
  function markActiveProject() {
    el.projects.forEach((node, i) => node.classList.toggle('is-active', i === activeProject));
  }

  // -------------------------------------------------------------------------
  // Input
  // -------------------------------------------------------------------------
  function markInput() {
    s.lastInput = performance.now();
  }

  window.addEventListener(
    'scroll',
    () => {
      s.scrollY = window.scrollY;
      markInput();
      wake();
      panel.wake();
    },
    { passive: true }
  );

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      markInput();
      look.toX = (e.clientX / layout.vw) * 2 - 1;
      look.toY = 1 - (e.clientY / layout.vh) * 2;
      if (engine) engine.setPointer(look.toX, look.toY);
      wake();
    },
    { passive: true }
  );

  window.addEventListener('keydown', markInput, { passive: true });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sleep();
    else {
      markInput();
      wake();
    }
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(measure, 120);
  });
  if ('ResizeObserver' in window) new ResizeObserver(() => measure()).observe($('main'));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  // Active section in the nav (no scroll math needed for this one).
  const LOOP_HOSTS = '.scroll-cue, .tl-card.is-now, .project-card, .terminal';
  const REVEALS =
    '.story-head .kicker, .work-head .kicker, .contact-info .kicker, .story-title, .work-title, .contact-title, .tl-item, .beat, .terminal, .social li';
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          el.navLinks.forEach((a) => {
            if (a.dataset.nav === id) a.setAttribute('aria-current', 'true');
            else a.removeAttribute('aria-current');
          });
        });
      },
      { rootMargin: '-45% 0px -55% 0px' }
    );
    $$('main > section').forEach((sec) => io.observe(sec));

    // Hosts of decorative loops in view: the CSS rests the loops everywhere else.
    const onscreen = new IntersectionObserver((entries) => {
      entries.forEach((entry) => entry.target.classList.toggle('is-onscreen', entry.isIntersecting));
    });
    $$(LOOP_HOSTS).forEach((node) => onscreen.observe(node));

    // One-shot entrances: an element gets .is-in the first time it shows up
    // and its CSS transition plays once. What is already in view (or above it,
    // after a reload mid-page) starts arrived, so nothing flickers.
    if (!reduced) {
      const revealer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-in');
            revealer.unobserve(entry.target);
          });
        },
        { rootMargin: '0px 0px -12% 0px' }
      );
      const vh = window.innerHeight;
      $$(REVEALS).forEach((node) => {
        if (node.getBoundingClientRect().top < vh * 0.88) node.classList.add('is-in');
        else revealer.observe(node);
      });
      doc.classList.add('reveals');
    }
  } else {
    $$(LOOP_HOSTS).forEach((node) => node.classList.add('is-onscreen'));
  }

  // Hover tide: motes leave the spine and halo the focused story card.
  function setHover(card) {
    if (s.hover === card) return;
    s.hover = card;
    if (engine) engine.setHalo(card);
    wake();
  }
  el.cards.forEach((card) => {
    card.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse' && layout.desktop && card.parentElement.classList.contains('is-focus')) setHover(card);
    });
    card.addEventListener('pointerleave', () => {
      if (s.hover === card) setHover(null);
    });
  });

  // Plates: every card is a pane built in depth (style.css: capsule). This makes its layers
  // and, frame by frame, says how far each card is turned from the visitor: --tx, --ty, the
  // sines its layers move by. What turns a card: its place on the ring or in the deck, the
  // pointer (the visitor's head moves with it, over the whole page) and, more, the pointer on
  // the card itself; on phones and tablets, the scroll, each one coming over a horizon.
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const TURN = { yaw: 4, pitch: 2.5, own: 7, roll: 13, most: 0.3 }; // (degrees; most: a sine)
  const rad = Math.PI / 180;
  const plates = $$('.capsule').map((node) => {
    const cap = document.createElement('span');
    cap.className = 'cap';
    cap.setAttribute('aria-hidden', 'true');
    cap.innerHTML = '<i class="cap-slab"></i><i class="cap-face"><i class="cap-stars"></i><i class="cap-dawn"></i><i class="cap-sheen"></i></i>';
    node.prepend(cap);
    node.classList.add('has-depth');
    const kind = node.matches('.tl-card') ? 'ring' : node.matches('.project-card') ? 'deck' : node.matches('.phase, .level') ? 'step' : 'fixed';
    // gx, gy: where the pointer is on it (-1..1); hx, hy: eased; yaw, pitch, px, py: from its place
    const P = { node, kind, on: false, gx: 0, gy: 0, hx: 0, hy: 0, yaw: 0, pitch: 0, px: 0, py: 0, midX: 0, midY: 0, seen: [9, 9, 9, 9] };
    node.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse' && finePointer.matches) node.classList.add('is-lit');
    });
    node.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !finePointer.matches) return;
      const r = node.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const x = clamp01((e.clientX - r.left) / r.width), y = clamp01((e.clientY - r.top) / r.height);
      node.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      node.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      P.gx = x * 2 - 1;
      P.gy = y * 2 - 1;
    }, { passive: true });
    node.addEventListener('pointerleave', () => {
      node.classList.remove('is-lit');
      P.gx = P.gy = 0;
    });
    return P;
  });
  // The sun comes up as the page goes on: over the years, over the phases, over the levels.
  [el.cards, el.phases, el.levels].forEach((set) => set.forEach((node, i) => node.style.setProperty('--dawn', (i / Math.max(1, set.length - 1)).toFixed(2))));
  const plateOf = new Map(plates.map((P) => [P.node, P]));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const P = plateOf.get(entry.target);
        P.on = entry.isIntersecting;
        P.node.classList.toggle('is-live', P.on && !reduced);
      });
      wake();
    }, { rootMargin: '10% 10%' });
    plates.forEach((P) => io.observe(P.node));
  } else plates.forEach((P) => { P.on = true; });

  function stepDepth(dt) {
    if (reduced) return false;
    const k = 1 - Math.exp(-dt * 5);
    let moving = false;
    const ease = (from, to) => {
      const d = to - from;
      if (Math.abs(d) < 5e-4) return to;
      moving = true;
      return from + d * k;
    };
    look.x = ease(look.x, look.toX);
    look.y = ease(look.y, look.toY);
    const L = layout, yaw = -look.x * TURN.yaw, pitch = -look.y * TURN.pitch;
    if (Math.abs(look.x - look.wasX) + Math.abs(look.y - look.wasY) > 1e-3) {
      look.wasX = look.x;
      look.wasY = look.y;
      // the hero's text, nearer than the sky behind it; the ring, about the card in front;
      // the deck, seen from a little to the side (its front card holds still: the guide
      // stands on it)
      if (L.desktop) {
        el.heroInner.style.translate = `${(-look.x * 9).toFixed(2)}px ${(look.y * 6).toFixed(2)}px`;
        el.ring.style.transform = `rotateX(${pitch.toFixed(3)}deg) rotateY(${yaw.toFixed(3)}deg)`;
        el.deck.style.perspectiveOrigin = `calc(50% + ${(look.x * 190).toFixed(1)}px) calc(50% - ${(look.y * 26).toFixed(1)}px)`;
      }
    }
    for (const P of plates) {
      if (!P.on) continue;
      P.hx = ease(P.hx, P.gx);
      P.hy = ease(P.hy, P.gy);
      // (rx, ry: what it turns by itself; the ring turns its cards, the deck's place theirs)
      let rx = P.hy * TURN.own * 0.7, ry = -P.hx * TURN.own, px = 0, py = 0;
      if (!L.desktop) {
        px = P.kind === 'deck' ? (P.midX - el.deck.scrollLeft) / L.vw - 0.5 : 0;
        py = P.kind === 'deck' || P.kind === 'fixed' ? 0 : (P.midY - s.scrollY) / L.vh - 0.5;
        px = Math.max(-1, Math.min(1, px));
        py = Math.max(-1, Math.min(1, py));
        ry += px * TURN.roll;
        rx -= py * TURN.roll;
      } else if (P.kind === 'step') {
        ry += yaw * 1.5;
        rx += pitch * 1.5;
      }
      const seen = P.kind === 'ring' || P.kind === 'deck' ? 1 : P.kind === 'fixed' ? 1.5 : 0;
      const turnY = ry + (L.desktop ? P.yaw + yaw * seen : 0), turnX = rx + (L.desktop ? P.pitch + pitch * seen : 0);
      const most = (v) => Math.max(-TURN.most, Math.min(TURN.most, v));
      const now = [most(Math.sin(turnY * rad) + (L.desktop ? P.px : px * 0.1)), most(-Math.sin(turnX * rad) + (L.desktop ? P.py : py * 0.1)), rx, ry];
      const was = P.seen, st = P.node.style;
      if (Math.abs(now[0] - was[0]) > 4e-4) st.setProperty('--tx', (was[0] = now[0]).toFixed(4));
      if (Math.abs(now[1] - was[1]) > 4e-4) st.setProperty('--ty', (was[1] = now[1]).toFixed(4));
      if (P.kind === 'fixed') continue; // (the terminal and the case's panel: the guide handles them)
      if (Math.abs(now[2] - was[2]) > 0.01) st.setProperty('--rx', (was[2] = now[2]).toFixed(2) + 'deg');
      if (Math.abs(now[3] - was[3]) > 0.01) st.setProperty('--ry', (was[3] = now[3]).toFixed(2) + 'deg');
    }
    return moving;
  }

  // Year rail: travel straight to a year of the story.
  function scrollToStory(i) {
    const L = layout;
    const n = el.items.length;
    const top = L.story.top + (n > 1 ? i / (n - 1) : 0) * (L.story.h - L.vh);
    window.scrollTo({ top: Math.round(top), behavior: reduced ? 'auto' : 'smooth' });
  }
  el.rail.forEach((btn, i) => btn.addEventListener('click', () => scrollToStory(i)));
  // Desktop ring: a click on the card above or below brings that year to the front.
  el.items.forEach((node, i) => {
    node.addEventListener('click', () => {
      if (!layout.desktop || node.classList.contains('is-focus')) return;
      if (String(getSelection()).length) return;
      scrollToStory(i);
    });
  });

  // Projects: centre a side card first, open the active one. On desktop the deck is
  // driven by the page scroll; on phones and tablets it is its own horizontal scroller.
  // (phones and tablets: the scroll that centres card i, as far as the deck allows)
  function deckLeftFor(i) {
    const deck = el.deck.getBoundingClientRect();
    const card = el.projects[i].getBoundingClientRect();
    const left = el.deck.scrollLeft + card.left + card.width / 2 - (deck.left + deck.width / 2);
    return Math.round(Math.max(0, Math.min(el.deck.scrollWidth - el.deck.clientWidth, left)));
  }
  function isCentred(i) {
    if (layout.desktop) return i === activeProject;
    return Math.abs(deckLeftFor(i) - el.deck.scrollLeft) < 8;
  }
  function scrollToProject(i) {
    const L = layout;
    if (!L.desktop) {
      el.deck.scrollTo({ left: deckLeftFor(i), behavior: reduced ? 'auto' : 'smooth' });
      return;
    }
    const top = L.work.top + (M > 1 ? i / (M - 1) : 0) * (L.work.h - L.vh - deckHold());
    window.scrollTo({ top: Math.round(top), behavior: reduced ? 'auto' : 'smooth' });
  }

  // The guide makes a show of opening a case: a few hops on the card, one big jump,
  // and the card gives way under it; the case opens from there. Without the guide on
  // that card (phones, reduced motion, mid-journey) it opens straight away, and a second
  // click opens it at once.
  let caseShow = null;
  function openCase(node) {
    const guide = window.avatarGuide;
    if (caseShow) {
      if (guide && guide.caseNow) guide.caseNow();
      return;
    }
    const show = guide && guide.caseJump ? guide.caseJump(node) : null;
    if (!show) {
      openProject(node.dataset.project, node);
      return;
    }
    caseShow = node;
    show.then((go) => {
      caseShow = null;
      // (the guide goes on to the case and starts the video itself, once it is sat there)
      if (go) openProject(node.dataset.project, node, !!(guide.perching && guide.perching()));
    });
  }
  // (off to another case meanwhile: the show stops and nothing opens)
  function stopCaseShow(node) {
    const guide = window.avatarGuide;
    if (caseShow && caseShow !== node && guide && guide.caseStop) guide.caseStop();
  }

  el.projects.forEach((node, i) => {
    const btn = $('.project-open', node);
    // A click on a side card brings it to the centre (forward or back); only the
    // card in focus opens its case.
    btn.addEventListener('click', () => {
      stopCaseShow(node);
      if (!isCentred(i)) {
        scrollToProject(i);
        return;
      }
      openCase(node);
    });
    btn.addEventListener('focus', () => {
      if (layout.desktop && !node.classList.contains('is-active')) {
        stopCaseShow(node);
        scrollToProject(i);
      }
    });
  });

  // Desktop deck: arrow keys move between channels.
  el.deck.addEventListener('keydown', (e) => {
    if (!layout.desktop || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
    const next = Math.max(0, Math.min(M - 1, activeProject + (e.key === 'ArrowRight' ? 1 : -1)));
    if (next === activeProject) return;
    e.preventDefault();
    stopCaseShow(el.projects[next]);
    scrollToProject(next);
    $('.project-open', el.projects[next]).focus({ preventScroll: true });
  });

  // Phones: the deck is a native horizontal scroller; keep the HUD in sync.
  let deckRaf = 0;
  el.deck.addEventListener(
    'scroll',
    () => {
      if (layout.desktop || deckRaf) return;
      deckRaf = requestAnimationFrame(() => {
        deckRaf = 0;
        const max = el.deck.scrollWidth - el.deck.clientWidth;
        const p = max > 0 ? clamp01(el.deck.scrollLeft / max) : 0;
        setDeckHud(Math.round(p * (M - 1)), p);
      });
    },
    { passive: true }
  );

  // -------------------------------------------------------------------------
  // Video scenes
  // The clicked poster (or the hero button) grows into the video frame through
  // a View Transition, and shrinks back into place on close. Without View
  // Transitions, or with reduced motion, the panel simply fades in and out.
  // -------------------------------------------------------------------------
  const canPortal = typeof document.startViewTransition === 'function' && !reduced;
  let portalBusy = false;
  let openNode = null;

  function portal(from, to, change, closing) {
    if (!canPortal || portalBusy || !from || !to || !from.getClientRects().length) return false;
    portalBusy = true;
    doc.classList.add('vt');
    doc.classList.toggle('vt-close', !!closing);
    from.style.viewTransitionName = 'portal';
    const cleanup = () => {
      from.style.viewTransitionName = '';
      to.style.viewTransitionName = '';
      doc.classList.remove('vt', 'vt-close');
      portalBusy = false;
      wake();
    };
    let t;
    try {
      t = document.startViewTransition(() => {
        from.style.viewTransitionName = '';
        change();
        to.style.viewTransitionName = 'portal';
      });
    } catch (err) {
      cleanup();
      return false;
    }
    t.ready.catch(() => {});
    t.finished.catch(() => {}).then(cleanup);
    return true;
  }

  function openScene(dialog) {
    if (dialog.open) return;
    dialog.classList.remove('is-closing');
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    doc.classList.add('is-locked');
    wake();
  }

  function sceneTarget(dialog) {
    if (dialog === el.welcome) return $('#hero-welcome-btn');
    return openNode ? $('.project-media', openNode) : null;
  }

  const closing = new Set();
  function closeScene(dialog) {
    if (!dialog.open || closing.has(dialog)) return;
    closing.add(dialog);
    const video = $('video', dialog);
    if (video) video.pause();
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      closing.delete(dialog);
      dialog.classList.remove('is-closing', 'via-portal');
      if (!dialog.open) return;
      if (typeof dialog.close === 'function') dialog.close();
      else {
        dialog.removeAttribute('open');
        sceneClosed(dialog);
      }
    };
    const viaPortal = portal(
      $('.video-frame', dialog),
      sceneTarget(dialog),
      () => {
        sceneClosed(dialog);
        finish();
      },
      true
    );
    if (viaPortal) return;
    sceneClosed(dialog);
    if (reduced) return finish();
    dialog.classList.remove('via-portal');
    dialog.classList.add('is-closing');
    $('.scene-panel', dialog).addEventListener('animationend', finish, { once: true });
    setTimeout(finish, 450);
  }

  // State follows the dialog, whichever way it was closed.
  function sceneClosed(dialog) {
    if (dialog === el.welcome) s.welcome = false;
    if (dialog === el.detail) {
      s.detail = false;
      doc.classList.remove('is-detail');
    }
    const other = dialog === el.welcome ? el.detail : el.welcome;
    if (!other.open) doc.classList.remove('is-locked');
    wake();
  }

  [el.welcome, el.detail].forEach((dialog) => {
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeScene(dialog);
    });
    dialog.addEventListener('close', () => {
      const video = $('video', dialog);
      if (video) video.pause();
      sceneClosed(dialog);
      if (dialog === el.detail) {
        holdVideo(false);
        el.detailVideo.removeAttribute('src');
        el.detailVideo.load();
      }
    });
    dialog.addEventListener('click', (e) => {
      // (the guide sat on the case's card is not beside the case: a click on it is its own)
      const guide = window.avatarGuide;
      if (e.target === dialog && guide && guide.perchPoke && guide.perchPoke(e.clientX, e.clientY)) return;
      if (e.target === dialog || e.target.closest('[data-close]')) closeScene(dialog);
    });
    // Scroll up (or pull down on touch) to go back, as before.
    dialog.addEventListener(
      'wheel',
      (e) => {
        if (e.deltaY < -5 && dialog.scrollTop <= 0) closeScene(dialog);
      },
      { passive: true }
    );
    let startY = 0;
    let startTop = 0;
    dialog.addEventListener(
      'touchstart',
      (e) => {
        startY = e.touches[0].clientY;
        startTop = dialog.scrollTop;
      },
      { passive: true }
    );
    dialog.addEventListener(
      'touchmove',
      (e) => {
        if (startTop <= 0 && dialog.scrollTop <= 0 && e.touches[0].clientY - startY > 70) closeScene(dialog);
      },
      { passive: true }
    );
  });

  function openWelcome() {
    const v = el.welcomeVideo;
    if (!v.getAttribute('poster')) v.poster = v.dataset.poster; // fetched on first open, not at page load
    try { v.currentTime = 0; } catch (e) { /* not loaded yet */ }
    const show = () => {
      s.welcome = true;
      openScene(el.welcome);
    };
    if (portal($('#hero-welcome-btn'), $('.video-frame', el.welcome), show)) el.welcome.classList.add('via-portal');
    else show();
    const p = v.play();
    if (p && p.catch) p.catch(() => {});
  }

  $('#hero-welcome-btn').addEventListener('click', openWelcome);
  el.welcomeVideo.addEventListener('ended', () => closeScene(el.welcome));

  // The case's video, held: opened by the guide's show, it waits (its play button up,
  // the HUD on standby) until the guide, sat on the case, fires into that
  // button. A click on the button, or on the player's own, starts it just the same.
  let heldTimer = 0;
  function holdVideo(on) {
    clearTimeout(heldTimer);
    el.detail.classList.toggle('is-held', on);
    if (el.detailPlay) {
      el.detailPlay.classList.remove('is-lit');
      el.detailPlay.hidden = !on;
    }
    if (el.detailRec) el.detailRec.textContent = on ? 'STANDBY [IGNIÇÃO]' : 'REC [PLAYING]';
  }
  if (el.detailPlay) {
    el.detailPlay.addEventListener('click', (e) => {
      const v = el.detailVideo;
      const p = v.play();
      if (!p || !p.catch) return;
      // The guide's shot is no visitor's click: where a video with sound may only be
      // started by one (Safari), it starts without sound instead, and the player's own
      // controls bring the sound back. Refused even so, the button stays up to be clicked.
      p.catch((err) => {
        if (e.isTrusted || !err || err.name !== 'NotAllowedError' || !el.detail.classList.contains('is-held')) return;
        v.muted = true;
        const q = v.play();
        if (q && q.catch) q.catch(() => { v.muted = false; });
      });
    });
    // (started, however it was: the button flares and goes)
    el.detailVideo.addEventListener('play', () => {
      if (!el.detail.classList.contains('is-held')) return;
      el.detail.classList.remove('is-held');
      el.detailPlay.classList.add('is-lit');
      if (el.detailRec) el.detailRec.textContent = 'REC [PLAYING]';
      heldTimer = setTimeout(() => holdVideo(false), 500);
    });
  }

  function openProject(key, node, hold) {
    const data = PROJECTS[key];
    if (!data) return;
    $('#detail-tags').textContent = data.tag;
    $('#detail-title').textContent = data.title;
    $('#detail-desc').textContent = data.desc;
    const tech = $('#detail-tech');
    tech.replaceChildren(...data.tech.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
    const metrics = $('#detail-metrics');
    metrics.replaceChildren(...data.metrics.map((m) => Object.assign(document.createElement('li'), { textContent: m })));

    const v = el.detailVideo;
    v.poster = data.poster;
    v.src = data.video;
    v.muted = false; // (see the play button: a start without sound is for that once)
    openNode = node || null;
    const show = () => {
      s.detail = true;
      doc.classList.add('is-detail');
      openScene(el.detail);
      // (held for a guide that has given up meanwhile, the scene only now up: it starts)
      const guide = window.avatarGuide;
      if (el.detail.classList.contains('is-held') && !(guide && guide.perching && guide.perching())) el.detailPlay.click();
    };
    holdVideo(!!hold && !!el.detailPlay);
    if (portal(node ? $('.project-media', node) : null, $('.video-frame', el.detail), show)) el.detail.classList.add('via-portal');
    else show();
    if (hold && el.detailPlay) return;
    const p = v.play();
    if (p && p.catch) p.catch(() => {});
  }

  // -------------------------------------------------------------------------
  // Contact terminal
  // -------------------------------------------------------------------------
  const form = $('#terminal-form');
  const out = $('#terminal-output');
  const submit = $('#terminal-submit-btn');
  const submitLabel = $('span', submit);
  const COOLDOWN = 60 * 1000;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));

  function line(text, tone, append) {
    const p = document.createElement('p');
    p.className = tone ? 'out-' + tone : '';
    p.textContent = text;
    if (append) out.append(p);
    else out.replaceChildren(p);
  }

  function invalid(field, bad) {
    if (bad) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    return bad;
  }

  form.addEventListener('input', (e) => {
    if (e.target.hasAttribute('aria-invalid')) invalid(e.target, !e.target.checkValidity());
  });

  let sending = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending) return;
    const name = $('#form-name');
    const email = $('#form-email');
    const message = $('#form-message');
    const honey = $('#form-honey');

    const bad = [name, email, message].filter((f) => invalid(f, !f.value.trim() || !f.checkValidity()));
    if (bad.length) {
      line('SYSTEM ERROR: PARÂMETROS INCOMPLETOS.', 'error');
      line(bad[0] === email && email.value.trim() ? 'Confira o formato do email de contato.' : 'Preencha nome, email e mensagem para transmitir.', 'muted', true);
      bad[0].focus();
      return;
    }

    const lastSent = parseInt(store.get('quantum_transmission_cooldown') || '0', 10);
    if (lastSent && Date.now() - lastSent < COOLDOWN) {
      const secs = Math.ceil((COOLDOWN - (Date.now() - lastSent)) / 1000);
      line('SYSTEM ERROR: TRANSCEPTOR NEURAL SUPERAQUECIDO!', 'error');
      line(`Aguarde o resfriamento dos servidores quânticos (${secs}s) para evitar sobrecarga de coordenadas.`, 'muted', true);
      return;
    }

    const who = name.value.trim();
    sending = true;

    // The 3D guide (if it's around) turns to mist first; the transmission then
    // comes out of it. Never wait on it for long.
    const guide = window.avatarGuide;
    if (guide) await Promise.race([guide.beginSend(), wait(1800)]);

    submit.disabled = true;
    submitLabel.textContent = 'Transmitindo dados...';

    line('SYSTEM: COMPILANDO PACOTE DE TRANSMISSÃO...', 'amber');
    await wait(700);
    line('SYSTEM: APLICANDO CRIPTOGRAFIA NEURAL QUANTICA...', 'muted', true);
    await wait(700);
    line('SYSTEM: DISPARANDO PACOTE DE DADOS PARA LEONARDO DE OLIVEIRA!', 'key', true);
    const origin = guide ? guide.fire() : null;

    const done = (ok) => {
      if (ok) {
        line('TRANSMISSÃO CONCLUÍDA COM SUCESSO!', 'key');
        line(`Obrigado, ${who}. Sua mensagem foi enviada ao terminal do Léo.`, 'muted', true);
        form.reset();
      } else {
        line('FALHA NA TRANSMISSÃO QUANTICA!', 'error');
        line('Erro ao rotear pacote de dados. Por favor, verifique sua conexão e tente novamente.', 'muted', true);
      }
      submit.disabled = false;
      submitLabel.textContent = 'Executar transmissão';
      sending = false;
      if (guide) guide.result(ok);
    };

    // Bots fill the invisible field: pretend it worked, send nothing.
    if (honey.value) {
      await wait(900);
      done(true);
      return;
    }

    if (engine) {
      engine.transmit(origin || $('#terminal').getBoundingClientRect());
      wake();
    }

    try {
      const res = await fetch('https://formsubmit.co/ajax/leonardooliveira.sl@gmail.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ Nome: who, Email: email.value.trim(), Mensagem: message.value, _captcha: 'false', _honey: '' }),
      });
      if (!res.ok) throw new Error('FormSubmit ' + res.status);
      await res.json();
      store.set('quantum_transmission_cooldown', String(Date.now()));
      await wait(600);
      done(true);
    } catch (err) {
      console.error('Erro no envio:', err);
      await wait(600);
      done(false);
    }
  });

  // -------------------------------------------------------------------------
  // Boot: paint first, then light the sea.
  // -------------------------------------------------------------------------
  measure();
  const boot = () => setTimeout(startEngine, 0);
  if (document.readyState === 'complete') requestAnimationFrame(boot);
  else requestAnimationFrame(() => requestAnimationFrame(boot));
})();
