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

  window.abissalPage = true; // (here: see the page's head)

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
    space: $('#space'),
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

  // Where the page is, by its areas: laid out another way (a phone turned on its side), it
  // is still there.
  // (and from a page that runs on to one of pinned stages, or back, on the same card)
  const place = { id: '', f: 0, kept: false, mark: null, tops: [] };
  const AREAS = ['contact', 'orbit', 'work', 'story'];
  function whereAt(y) {
    const L = layout, id = AREAS.find((k) => y >= L[k].top - 4) || '';
    place.id = id;
    place.f = id ? clamp01((y - L[id].top) / Math.max(1, L[id].h - L.vh)) : y / Math.max(1, L.story.top);
    place.mark = null;
    if (id !== 'story' && id !== 'orbit') return;
    let near = Infinity;
    marks().forEach((m, i) => {
      if (m.id !== id) return;
      if (L.pins) {
        const d = Math.abs(m.y() - y);
        if (d < near) { near = d; place.mark = m; }
      } else if (place.tops[i] <= y + L.vh * 0.45) place.mark = m;
    });
  }
  // What there is to read along the two, in the page's order, and the scroll that has each up
  // on its stage.
  let marked = null;
  function marks() {
    if (marked) return marked;
    const at = (id, n, y) => ({ id, n, y });
    marked = el.items.map((n, i) => at('story', n, () => storyTop(i)));
    el.beats.forEach((n, i) => {
      marked.push(at('orbit', n, () => orbitTop(i)));
      if (i === 1) el.phases.forEach((q, k) => marked.push(at('orbit', q, () => orbitTop(1, (k + 0.5) / 3))));
      if (i === 2) el.layers.forEach((q, k) => marked.push(at('orbit', q, () => orbitTop(2, 0.06 + 0.86 * (1 - k / (el.layers.length - 1))))));
      if (i === 3) el.levels.forEach((q, k) => marked.push(at('orbit', q, () => orbitTop(3, k * (STOP + LEG) + STOP * 0.5))));
    });
    return marked;
  }
  function backThere(sy, other) {
    const L = layout, A = L[place.id], m = other && place.mark;
    const y = Math.round(m ? (L.pins ? m.y() : m.n.getBoundingClientRect().top + window.scrollY - el.bar.getBoundingClientRect().bottom - 28) : A ? A.top + place.f * Math.max(0, A.h - L.vh) : place.f * L.story.top);
    s.left = sy; // (none of this is the visitor's scroll, who may be out flying)
    if (Math.abs(y - sy) < 3) return;
    window.scrollTo({ top: y, behavior: 'instant' });
    s.scrollY = s.left = window.scrollY;
    s.snap = true;
  }

  let typing = false; // (a phone's keyboard is up: see setTyping)
  function measure() {
    if (typing) return;
    const sy = window.scrollY, vw = layout.vw, vh = layout.vh, was = layout.spaced, pinned = layout.pins;
    const areas = () => ['story', 'work', 'orbit', 'contact'].forEach((k) => { layout[k] = box(el[k]); });
    const box = (node) => {
      const r = node.getBoundingClientRect();
      return { top: r.top + sy, h: r.height };
    };
    // (as it is laid out now, whatever has changed since the last time: a font come in, a
    // page opened at one of its areas)
    if (vw && !place.kept) { areas(); whereAt(sy); }
    layout.vw = window.innerWidth;
    layout.vh = window.innerHeight;
    layout.desktop = mqDesktop.matches;
    dress();
    // (the page's areas are stages, pinned and run by the scroll: on a desktop, and wherever
    // the cards stand in the space)
    layout.spaced = spaced();
    layout.pins = layout.desktop || layout.spaced;
    areas();
    // (a window made higher or lower too: every area is as high as that. Not where it is a phone's
    // own bars that come and go)
    if (vw && (vw !== layout.vw || !!was !== layout.spaced || (vh !== layout.vh && !touches.matches))) backThere(sy, !!pinned !== layout.pins);
    place.kept = false;
    place.tops = layout.pins ? [] : marks().map((m) => m.n.getBoundingClientRect().top + window.scrollY);
    painted.story = painted.year = painted.orbit = painted.warp = -1;
    panel.measure();
    if (!layout.pins) clearInlineStyles();
    // (where each card's middle is on the page, and along the deck: stacked, they turn by it)
    if (!layout.desktop) plates.forEach((P) => {
      const r = P.node.getBoundingClientRect();
      P.midY = r.top + window.scrollY + r.height / 2;
      P.midX = r.left + r.width / 2 + (P.kind === 'deck' ? el.deck.scrollLeft : 0);
    });
    look.wasX = 9; // (laid out afresh)
    layout.word = wordAt();
    if (flight) flight.resize(el.space.clientWidth || layout.vw, el.space.clientHeight || layout.vh);
    wake();
  }

  // Where the constellation of the hero is written, a word: in the sky over the guide's head;
  // stacked, wherever the words of the page leave the most of it. Its middle and its height.
  const WIDE = 1.5; // (as wide as that to its height, with the glow of its stars)
  function wordAt() {
    const { vw: W, vh: H } = layout, bar = 60;
    if (layout.desktop) {
      // (the head: see anchorFor in avatar-scene.js)
      const x = W * 0.74, top = bar + H * 0.036, foot = H * 0.84 - Math.min(H * 0.46, 420) * 1.06 - H * 0.042, h = Math.min(foot - top, H * 0.32);
      return { x, y: foot - h / 2, h };
    }
    if (spaced()) {
      // (under the start's screen, by the guide)
      const b = el.heroInner, t = b.offsetTop + b.offsetHeight + 18, f = $('.scroll-cue').getBoundingClientRect().top + window.scrollY - 12, w = W - 132;
      // (and the ring round its first star, which is higher than it)
      const h = Math.max(1, Math.min((f - t) / 1.1, (w - 20) / WIDE, H * 0.26));
      return { x: 16 + (w - 16) / 2, y: (t + 0.1 * h + f) / 2, h };
    }
    if (worn) {
      // (a phone on its side: over the guide, beside that screen)
      const l = el.heroInner.getBoundingClientRect().right + 22, r = W - 14, t = bar + 62, f = H * 0.6, h = Math.max(1, Math.min(f - t, (r - l) / WIDE));
      return { x: (l + r) / 2, y: (t + f) / 2, h };
    }
    const at = (q) => { const r = el.heroInner.querySelector(q).getBoundingClientRect(), sy = window.scrollY; return { top: r.top + sy, bottom: r.bottom + sy, right: r.right }; };
    const head = at('.eyebrow').top - 20, ways = [...el.heroInner.querySelectorAll('.hero-actions .btn')].map((n) => n.getBoundingClientRect().right);
    let best = null;
    // (over them, under the flight's own key; beside that key; beside the two ways on)
    for (const [l, t, r, b] of [[20, 156, W - 20, head], [14, bar + 10, W * 0.46, head], [Math.max(...ways) + 16, at('.hero-copy').bottom + 16, W - 14, at('.hero-exec').top - 16]]) {
      const h = Math.min(b - t, (r - l) / WIDE, H * 0.3);
      if (!best || h > best.h * 1.15) best = { x: (l + r) / 2, y: (t + b) / 2, h };
    }
    return best;
  }

  // The page's cards out in the space, wherever there is a flight and the room for them: on
  // a desktop, and on a phone or a tablet held upright.
  let worn = ''; // '', 'stage' (its cards stand in the space, the page's stages pinned) or 'flow'
  function dress() {
    // (and on its side the screens and keys come along with the page, each behind what it is of)
    const L = layout, mode = !flight ? '' : L.desktop || (L.vh >= 560 && L.vw / L.vh < 0.92) ? 'stage' : 'flow';
    // (with the keyboard up the window is short for a while: that is no other layout)
    if (mode === worn || (!L.desktop && spaced() && document.activeElement && document.activeElement.closest && document.activeElement.closest('.terminal-form'))) return;
    clearInlineStyles();
    if (worn && flight) flight.letGo();
    worn = mode;
    doc.classList.toggle('in-space', !!mode);
    doc.classList.toggle('on-stage', mode === 'stage');
    if (mode) {
      flight.furnish({
        flow: mode === 'flow',
        hero: el.heroInner, vision: $('.vision-screen'), info: $('.contact-screen'),
        years: el.items, phases: el.phases, layers: $('.platform-screen'), heads: el.beats.map((n) => n.querySelector('.beat-head')), levels: el.levels, seat: $('.seat-screen'), form: $('#terminal'), cases: el.projectCards, proof: $$('.proof > div'),
        stage: el.orbitStage, beats: el.beats, bar: el.bar, head: $('.story-head'), rail: el.railBox, ways: [[el.railBox, 'story'], [el.orbitRail, 'orbit'], [el.ring, 'years']], last: $('.social'), foot: $('.footer'),
        trims: [[$('.scroll-cue-line'), 'beam', 'hero']],
        // what is pressed: where it is, and whether it is the lit one
        keys: [['.hero', 'hero'], ['.beat-vision', 'vision'], ['.beat-seat', 'seat'], ['.contact', 'contact'], ['.free-bar', 'ship']]
          .flatMap(([sel, at]) => $$(`${sel} :is(.btn, .seat, .social-link, .hero-exec-what)`).map((n) => [n, at, { hand: n.closest('a, button'), lit: n.classList.contains('btn-amber'), dim: n.id === 'terminal-submit-btn' }])).concat($$('.land-btn').map((n) => [n, 'offer', { lit: true }]), $$('.dock-btn').map((n) => [n, 'dock', { lit: n.classList.contains('btn-amber'), d: 27.4 }])),
        stops: $$('.route-bar button'),
        letters: $$('.flight-hint kbd'),
        wells: $$('.field :is(input, textarea)'),
        // the shade under the text (as the style sheet has it: [on a desktop, on a tall screen])
        shades: [[el.orbitStage, [2, 3]], [$('.story-stage'), [-1, 3]], [el.orbitRail, [-1, 8], () => !!flight && flight.at > 9.95],
          [el.workStage, [4, 5], () => el.workStage.matches('.is-live.is-pinned:not(.is-away)')]],
        work: el.workStage,
        scenes: [el.welcome, el.detail],
        gate: $('#sound-gate'),
      });
    }
  }

  function clearInlineStyles() {
    el.heroInner.style.translate = '';
    el.items.concat(el.beats, el.levels, [el.heroInner, $('.vision-screen'), $('.contact-screen'), $('.platform-screen'), $('.seat-screen'), ...$$('.beat-head'), el.workStage, el.orbitStage, el.ring]).forEach((node) => {
      node.style.transform = '';
      node.style.opacity = '';
      node.style.visibility = '';
      node.style.pointerEvents = '';
      node.style.zIndex = '';
    });
  }

  // -------------------------------------------------------------------------
  // The ship's panel (the menu). The five sections are sectors on a route, and the
  // guide's helmet flies along it: over a sector's mark as its section begins, on toward
  // the next as it is read through. It chases the scroll the way the guide does, leaning
  // and burning by how fast it goes. It runs only while something moves.
  // -------------------------------------------------------------------------
  const panel = (() => {
    const route = $('#hud-route'), ship = $('.route-ship'), flame = $('.ship-flame'), gone = $('.route-gone');
    if (!el.bar || !route || !ship) return { measure() {}, wake() {} };
    const box = $('.route');
    const FAR = 6000; // (the whole way, km)
    const P = { xs: [], ys: [], max: 1, from: 0, to: 1, x: NaN, y: 0, v: 0, face: 1, raf: 0, last: 0 };
    const shown = { past: -1 };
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
      if (flight) flight.panel.at({ x: P.x, level, face: P.face, lean });
      ship.style.transform = `translate3d(${P.x.toFixed(2)}px,0,0) rotate(${lean.toFixed(1)}deg) scaleX(${P.face})`;
      flame.style.transform = `scaleX(${(0.12 + 0.88 * level).toFixed(3)})`;
      gone.style.transform = `scaleX(${clamp01((P.x - P.from) / Math.max(1, P.to - P.from)).toFixed(4)})`;
      const past = P.xs.filter((x) => x <= P.x + 1).length;
      if (past !== shown.past) {
        shown.past = past;
        el.navLinks.forEach((a, i) => a.classList.toggle('is-past', i < past));
      }
    }
    function step(now) {
      if (!P.on || !P.xs.length) return 0;
      const dt = Math.min(0.05, Math.max(0.001, P.last ? (now - P.last) / 1000 : 1 / 60));
      P.last = now;
      const y = window.scrollY, raw = (y - P.y) / dt;
      P.y = y;
      P.v += (raw - P.v) * (1 - Math.exp(-dt * 9));
      const goal = place(y);
      P.x += (goal - P.x) * (reduced ? 1 : 1 - Math.exp(-dt * 11));
      if (Math.abs(P.v) > 60) P.face = P.v < 0 ? -1 : 1;
      const rest = Math.abs(P.v) < 4 && Math.abs(goal - P.x) < 0.15 && orbitState.rush < 0.01;
      if (rest) { P.x = goal; P.v = 0; P.face = 1; P.on = false; P.last = 0; }
      draw(rest || reduced ? 0 : Math.max(orbitState.rush, 1 - Math.exp(-Math.abs(P.v) / (layout.vh * 1.7))));
      return rest ? 0 : 1;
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
        if (flight) flight.panel.measure({ xs: P.xs.slice(), from: P.from, to: P.to, a: P.xs[2] + 13, b: P.xs[3] - 13 });
        draw(0);
        tags.forEach((t) => { t.textContent = ''; });
      },
      step,
      wake() {
        if (!P.xs.length) return;
        if (!P.on) { P.on = true; P.last = performance.now(); }
        wake();
      },
    };
  })();

  // -------------------------------------------------------------------------
  // State
  // -------------------------------------------------------------------------
  const s = {
    scrollY: window.scrollY,
    storyP: 0,
    orbitP: 0,
    warpP: 0,
    offP: 0, // off from the hero to the road of the timeline
    intoP: 0, // out of the timeline into the projects
    endP: 0, // and from the last beat to the contact
    snap: false, // (the next moment is there at once, not eased to)
    roam: false, // flown by hand: the page is out of sight, and follows (see startFlight)
    left: 0, // (and where it was left)
    off: -1e4, // (and when: performance.now())
    glide: null, // the page on its way from one of its stops to another: { from, to, T, t, i, dir }
    scrolled: 0, // when it last moved
    focusTo: null, // (the section a link goes to, for the keyboard: once it is there)
    jump: null,
    morph: 0,
    detail: false,
    welcome: false,
    hover: null,
    lastInput: performance.now(),
  };
  // Where the visitor looks from: the pointer, eased (-1..1, up is +). See stepDepth.
  const look = { x: 0, y: 0, toX: 0, toY: 0, wasX: 9, wasY: 9 };
  const painted = { story: -1, gate: -1, year: -1, orbit: -1, warp: -1, stop: -1, phase: -1, layer: -1 };

  // -------------------------------------------------------------------------
  // The sky: the space the page flies through (flight.js), or, where that cannot be, one of
  // its own (engine.js), which is not made otherwise. engine: whichever draws the figures of
  // light in it.
  // -------------------------------------------------------------------------
  let engine = null, sky = null;
  let ladder = [];
  let level = 0;

  function startEngine() {
    if (sky || !window.Abyss || !el.canvas) return;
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
    sky = engine;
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
    if (!sky) return;
    sky.resize(el.canvas.clientWidth || window.innerWidth, el.canvas.clientHeight || window.innerHeight);
    wake();
  }

  // Frame-time watchdog: step down one rung when frames average slower than ~42 fps.
  const perf = { sum: 0, n: 0, since: 0, cooldown: 0 };
  function watchQuality(ms, now) {
    if (!sky || level >= ladder.length - 1) return;
    if (ms > 120 || now < perf.cooldown) { perf.sum = perf.n = 0; perf.since = now; return; }
    perf.sum += ms;
    perf.n++;
    if (now - perf.since < 1500) return;
    const avg = perf.sum / perf.n;
    perf.sum = perf.n = 0;
    perf.since = now;
    if (avg > 24) {
      level++;
      sky.setQuality(ladder[level]);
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

  // (where there is no panel)
  if (!panel.step) panel.step = () => 0;

  function frame(now) {
    const began = performance.now(), ms = last ? now - last : 16.7;
    last = now;
    let dt = ms / 1000 + carry;
    carry = 0;

    // After 20 s without any input the sea drifts at half the frame rate (only without the 3D
    // flight, so high-refresh monitors keep locked 120–165+ Hz across the 3D world and guide).
    if (!reduced && !flight && !s.roam && now - s.lastInput > 20000 && (tick++ & 1)) {
      carry = dt;
      raf = requestAnimationFrame(frame);
      return;
    }

    const settling = update(dt) | stepDepth(dt) | panel.step(now);
    stepFlight(dt);
    const guideBusy = window.avatarGuide && window.avatarGuide.tick ? (window.avatarGuide.tick(now) ? 1 : 0) : 0;
    // (with the space over all of it there is nothing of this one to see)
    if (sky && !(flight && flight.covers)) {
      sky.render(dt);
      if (!flight) watchQuality(ms, now);
    }

    if (flight) flight.work = performance.now() - began;
    const keepGoing = engine || flight ? !reduced || !engine || engine.busy || settling || guideBusy : settling || guideBusy;
    if (keepGoing && !document.hidden) {
      raf = requestAnimationFrame(frame);
    } else {
      running = false;
    }
  }

  const chart = { x: 0, y: 0, s: 1, k: 1 };
  // Everything scroll-driven, computed from cached layout numbers.
  function update(dt) {
    stepJump(dt);
    stepGlide(dt);
    const L = layout;
    const y = s.scrollY;
    const vh = L.vh;

    const storyIn = clamp01((y + vh - L.story.top) / vh);
    const workIn = clamp01((y + vh - L.work.top) / (vh * 0.5));
    const contactIn = clamp01((y + vh - L.contact.top) / (vh * 0.5));
    s.morph = storyIn * (1 - workIn);

    const storyT = clamp01((y - L.story.top) / Math.max(1, L.story.h - vh));
    // Into the orbit area: the screenful of scroll between the two stages is the jump.
    const warpT = clamp01((y + vh - L.orbit.top) / vh);
    const orbitT = clamp01((y - L.orbit.top) / Math.max(1, L.orbit.h - vh));
    const intoT = clamp01((y + vh - L.work.top) / vh);
    const endT = clamp01((y + vh - L.contact.top) / Math.max(1, Math.min(vh, L.contact.h)));
    const at1 = reduced || s.snap;
    s.snap = false;
    const k1 = at1 ? 1 : 1 - Math.exp(-dt * 7);
    const k2 = at1 ? 1 : 1 - Math.exp(-dt * 16);
    s.storyP += (storyT - s.storyP) * k1;
    if (Math.abs(storyT - s.storyP) < 1e-4) s.storyP = storyT;
    s.orbitP += (orbitT - s.orbitP) * k1;
    s.warpP += (warpT - s.warpP) * k2;
    if (Math.abs(orbitT - s.orbitP) < 1e-4) s.orbitP = orbitT;
    if (Math.abs(warpT - s.warpP) < 1e-4) s.warpP = warpT;
    for (const [k, to] of [['offP', storyIn], ['intoP', intoT], ['endP', endT]]) {
      s[k] += (to - s[k]) * k1;
      if (Math.abs(to - s[k]) < 1e-4) s[k] = to;
    }
    // (through the gate on the clock, not the scroll: a link out of the projects)
    if (s.jump && s.jump.gate) s.warpP = Math.max(s.warpP, ramp(s.jump.t, 0, 0.96));
    // how far along the voyage that is (flight-map.js), and where the scroll is bound
    s.way = s.offP + yearsAt(s.storyP) + s.intoP + s.warpP + orbitAt(s.orbitP).b + s.endP;
    s.wayTo = storyIn + yearsAt(storyT) + intoT + (s.jump && s.jump.gate ? s.warpP : warpT) + orbitAt(orbitT).b + endT;
    const away = ramp(s.warpP, 0.08, 0.4); // (the projects, gone)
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
      t.morph = spaced() ? 0 : s.morph;
      t.matrix = s.detail || flies() ? 0 : matrix;
      t.neural = contactIn;
      t.orbit = s.detail || spaced() ? 0 : there * (1 - contactIn);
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
      const A = L.word;
      Object.assign(chart, { x: (2 * A.x - L.vw) / vh, y: 1 - (2 * A.y) / vh, s: Math.max(0.01, (2 * A.h) / vh), k: A.h > 48 ? 1 : 0 });
      if (!flight) engine.setChart(chart.x, chart.y, chart.s, chart.k); // (in the space it keeps its place in the sky: flight.js)
      engine.setStage(L.desktop ? 0.48 : 0, L.desktop ? 1 : 0.2); // (stacked, they stand behind the text: faint)
      t.grid = s.detail ? 1 : 0;
      t.welcome = s.welcome && !el.welcomeVideo.dataset.air ? 1 : 0; // (in the air, it is the picture that is looked at)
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

    if (L.pins) {
      // With the guide's time tunnels the cards hold on a moment as the stage lets go:
      // it flies out through the last one while that is still in view.
      const hold = doc.classList.contains('has-tunnels') ? vh * 0.3 : 0;
      if (spaced()) placeYears(yearsAt(s.storyP));
      else placeStory(s.storyP, hold ? storyIn * (1 - clamp01((y + vh - L.work.top - hold) / (vh * 0.5))) : s.morph);
      placeWarp(s.warpP, y);
      placeOrbit(s.orbitP, O);
    }
    return Math.abs(s.way - s.wayTo) > 1e-3 || !!s.jump;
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
  function orbitTop(i, sub) {
    let x = 0;
    for (let k = 0; k < i; k++) x += ORBIT.hold[k] + ORBIT.cross;
    if (sub) x += sub * ORBIT.hold[i];
    else if (i) x += 0.04;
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

  // The road of the years stops at each stage for a while (the text is read there) and goes
  // on to the next: hold, cross in screenfuls, as above.
  const YEARS = { hold: 0.5, cross: 0.9 }, YEARS_LEN = YEARS.hold * 4 + YEARS.cross * 3;
  const DRIFT = [0, 0.02, 0.036, 0.005, 0]; // (of the way to each stage: the longer that is the less)
  // progress through the timeline -> how far along its stages, 0..3 (still moving a little
  // while it holds, so that what is near keeps sliding over what is far)
  function yearsAt(p) {
    if (!flies()) return p * (N - 1);
    let x = p * YEARS_LEN;
    for (let i = 0; i < N; i++) {
      const a = i - DRIFT[i], b = i + DRIFT[i + 1];
      if (x <= YEARS.hold || i === N - 1) return a + (b - a) * clamp01(x / YEARS.hold);
      x -= YEARS.hold;
      if (x < YEARS.cross) return b + (i + 1 - DRIFT[i + 1] - b) * (x / YEARS.cross);
      x -= YEARS.cross;
    }
    return N - 1;
  }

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
      S.transform = `translate3d(0, ${d.toFixed(1)}px, 0) scale(${(reduced || spaced() ? 1 : 0.8 + 0.2 * come).toFixed(4)})`;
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
      node.style.transform = spaced() ? '' : `translate3d(0, ${(-Math.sign(off) * k * 46).toFixed(1)}px, 0)`; // (its cards stand in the space there)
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
    if (flyTo('ai-governada', i)) return;
    if (!layout.pins) {
      el.beats[i].scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      return;
    }
    window.scrollTo({ top: Math.round(orbitTop(i)), behavior: reduced ? 'auto' : 'smooth' });
  }
  el.stops.forEach((btn, i) => btn.addEventListener('click', () => scrollToBeat(i)));
  $$('[data-beat-to]').forEach((btn) => btn.addEventListener('click', () => scrollToBeat(+btn.dataset.beatTo)));

  // Straight there from a link (the menu, the hero's line for companies): the page goes
  // dark, the jump runs on the clock and the new area comes up behind it, instead of the
  // whole page rushing by. The guide flies it too (avatar-scene.js: WARP.time, the same,
  // for the one to AI Governada). Out of the projects, that one is flown through the gate.
  const JUMP = { orbit: 2.1, other: 1.5 };
  function stepJump(dt) {
    const J = s.jump;
    if (!J) return;
    J.t += Math.min(dt, 0.05) / J.time;
    if (!J.moved && J.t >= 0.45) {
      J.moved = true;
      window.scrollTo({ top: J.top(), behavior: 'instant' });
      s.scrollY = window.scrollY;
      s.snap = true;
      if (!J.to.hasAttribute('tabindex')) J.to.tabIndex = -1;
      J.to.focus({ preventScroll: true });
    }
    const main = el.orbit.parentElement.style;
    main.transition = 'none';
    main.opacity = (J.t < 0.45 ? 1 - ramp(J.t, 0, 0.2) : ramp(J.t, J.time > 2 ? 0.68 : 0.6, 0.94)).toFixed(3);
    if (J.t >= 1) {
      s.jump = null;
      main.opacity = main.transition = '';
    }
  }
  const jumpRush = () => (s.jump ? ramp(s.jump.t, 0.03, 0.26) * (1 - ramp(s.jump.t, 0.6, 0.9)) : 0);
  // where a section starts, along the voyage and in the page
  const PLACES = {
    inicio: { s: 0, top: () => 0 },
    historia: { s: 1, top: () => Math.round(layout.story.top) },
    projetos: { s: 5, top: () => Math.round(layout.work.top) },
    'ai-governada': { s: 6, top: () => Math.round(layout.orbit.top) },
    contato: { s: 11, top: () => Math.round(layout.contact.top) },
  };
  // All there is to fly to, by hand: each with the part of the page it is (flight-free.js).
  // (a page that runs on, with nothing pinned: where the card itself comes into view)
  const placed = (node, or) => (layout.pins ? or() : Math.round(node.getBoundingClientRect().top + window.scrollY - layout.vh * 0.24));
  const stations = () => [
    { id: 'inicio', i: 0, s: 0, name: 'Início', top: () => 0 },
    ...el.items.map((node, i) => ({ id: 'historia', i, s: 1 + i, name: el.rail[i].textContent.trim(), top: () => placed(node, () => Math.round(storyTop(i))) })),
    ...el.projects.map((node, i) => ({ id: 'projetos', i, s: 5, name: node.dataset.short, top: () => stopTop(i) })),
    ...el.beats.map((node, i) => ({ id: 'ai-governada', i, s: 6 + i, name: el.stops[i].textContent.trim(), top: () => placed(node, () => Math.round(orbitTop(i))) })),
    { id: 'contato', i: 0, s: 11, name: 'Contato', top: () => Math.round(layout.contact.top) },
  ];
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    const id = a ? a.getAttribute('href').slice(1) : '';
    if (!PLACES[id] || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (reduced || !engine) return; // (a plain link then)
    // (flown by hand, it is flown there, and lands)
    if (s.roam) {
      e.preventDefault();
      if (location.hash !== `#${id}`) history.pushState(null, '', `#${id}`);
      s.focusTo = $(`#${id}`);
      flight.visit(PLACES[id].s);
      return;
    }
    if (flyTo(id, 0)) {
      e.preventDefault();
      if (location.hash !== `#${id}`) history.pushState(null, '', `#${id}`);
      if (s.roam) s.focusTo = $(`#${id}`);
      return;
    }
    // (the next one along is flown to, by the scroll itself)
    if (id !== 'ai-governada' && !(flight && Math.abs(PLACES[id].s - s.way) > 1.6)) return;
    e.preventDefault();
    jumpTo(id);
  });
  function jumpTo(id) {
    if (s.jump) return;
    const y = window.scrollY, L = layout, P = PLACES[id];
    if (location.hash !== `#${id}`) history.pushState(null, '', `#${id}`);
    // (already there: just back to its start)
    if (id === 'ai-governada' && y > L.orbit.top - L.vh * 0.5 && y < L.contact.top - L.vh * 0.5) {
      window.scrollTo({ top: P.top(), behavior: 'smooth' });
      return;
    }
    const orbit = id === 'ai-governada';
    s.jump = { t: 0, moved: false, to: $(`#${id}`), top: P.top, time: orbit ? JUMP.orbit : JUMP.other, gate: orbit && !!flight && s.way > 4.6 && s.way < 6 && !s.roam };
    markInput();
    wake();
  }

  // -------------------------------------------------------------------------
  // The game: with the space up and the page's areas pinned, the page doesn't scroll by. It
  // is at one of its stops (its stations, and the parts of the longer ones), and what says
  // "on" or "back" (the wheel, a flick, the space bar) goes to the next: within a place, by
  // itself; to another, the guide flies there (flight.js: drive). What is longer than the
  // screen, the contact on a phone, keeps its own scroll.
  // -------------------------------------------------------------------------
  const games = () => !!flight && layout.pins;
  const busy = () => s.detail || s.welcome || doc.classList.contains('is-locked') || gateUp();
  const touches = matchMedia('(hover: none), (pointer: coarse)');
  let spots = null;
  // every stop, in order: { k: its station, y: the scroll that has it }
  function stops() {
    spots = spots || stations();
    const list = [];
    spots.forEach((o, k) => {
      list.push({ k, y: o.top() });
      if (o.id !== 'ai-governada') return;
      const part = { 1: [3, (j) => (j + 0.5) / 3], 2: [5, (j) => 0.06 + 0.215 * j], 3: [4, (j) => j * (STOP + LEG) + STOP * 0.5] }[o.i];
      if (part) for (let j = 1; j < part[0]; j++) list.push({ k, y: Math.round(orbitTop(o.i, part[1](j))) });
    });
    return list;
  }
  // (the scroll of the place it is at: from, to)
  function ends(y = window.scrollY) {
    const L = layout;
    if (y < L.story.top - L.vh * 0.5) return [0, Math.max(0, L.story.top - L.vh)];
    if (y > L.contact.top - L.vh * 0.5) return [L.contact.top, Math.max(L.contact.top, doc.scrollHeight - L.vh)];
    return [y, y];
  }
  const long = () => { const [a, b] = ends(); return b - a > 24; };
  // (a sliver of it is no scroll to be got through before one is off)
  const room = (dir) => { const y = window.scrollY, [a, b] = ends(y); return b - a > 24 && (dir > 0 ? b - y > 2 : y - a > 2); };
  function stopNow(list) {
    const y = window.scrollY, last = list.length - 1;
    if (y >= layout.contact.top - 4) return last;
    if (y <= ends(0)[1]) return 0;
    let best = 0;
    list.forEach((o, i) => { if (Math.abs(o.y - y) < Math.abs(list[best].y - y)) best = i; });
    return best;
  }
  function glide(y, T, i = -1, dir = 0) {
    s.glide = { from: window.scrollY, to: y, T, t: 0, i, dir };
    markInput();
    wake();
  }
  function stepGlide(dt) {
    const G = s.glide;
    if (!G) return;
    if (s.roam || s.jump) { s.glide = null; return; }
    G.t = Math.min(1, G.t + Math.min(dt, 0.05) / G.T);
    window.scrollTo({ top: G.from + (G.to - G.from) * G.t * G.t * (3 - 2 * G.t), behavior: 'instant' });
    s.scrollY = window.scrollY;
    if (G.t >= 1) s.glide = null;
  }
  function onward(dir) {
    if (s.jump) return;
    if (s.roam) { flight.drive(dir); return; }
    const list = stops(), at = s.glide && s.glide.i >= 0 ? s.glide.i : stopNow(list), next = list[at + dir];
    if (!next) return;
    if (next.k === list[at].k) glide(next.y, 0.5, at + dir, dir);
    // (it may not be free to: landing still, at the start. Then the page goes there by itself)
    else if (!flight.drive(dir, list[at].k)) glide(next.y, 2.4, at + dir, dir);
  }
  // to a place of an area, by its order there
  function flyTo(id, i) {
    if (!games() || s.roam || s.jump || busy()) return false;
    const list = stops(), k = spots.findIndex((o) => o.id === id && o.i === i);
    if (k < 0) return false;
    if (list[stopNow(list)].k === k) { glide(list.find((o) => o.k === k).y, 0.6); return true; }
    if (id === 'projetos' && flight.pinned) { flight.ask(i); return true; }
    return flight.go(k);
  }
  // A key of the menu pressed with the mouse does not keep the keyboard: that is the ship's.
  el.bar.addEventListener('click', (e) => {
    const n = e.detail && games() && e.target.closest('a, button');
    if (n && n === document.activeElement) n.blur();
  });
  // The wheel. What is left of a push on a trackpad runs down by itself: only a new push, or a
  // wheel that is kept turning, is another.
  const spin = { sum: 0, at: 0, dir: 0, low: 1e9, done: 0, held: false };
  window.addEventListener('wheel', (e) => {
    if (!games() || e.ctrlKey || e.defaultPrevented || busy()) return;
    const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? layout.vh : 1) : 0, dir = Math.sign(d), size = Math.abs(d);
    if (!s.roam && !s.glide && !s.jump && dir && room(dir)) return;
    e.preventDefault();
    if (!dir) return;
    const now = performance.now(), W = spin;
    if (now - W.at > 180 || dir !== W.dir) Object.assign(W, { sum: 0, low: 1e9, held: false, dir });
    W.at = now;
    W.sum += size;
    const again = (now - W.done > 420 && size > W.low * 1.7 + 6) || (now - W.done > 600 && size >= 60);
    W.low = Math.min(W.low, size);
    if (W.held ? !again : W.sum < 36) return;
    Object.assign(W, { held: true, done: now, low: size, sum: 0 });
    onward(dir);
  }, { passive: false });
  // A flick of a finger. (Held down, it is the stick: flight.js)
  let flick = null, fingers = 0;
  document.addEventListener('pointerdown', (e) => {
    flick = e.pointerType !== 'mouse' && e.isPrimary && games() && !s.roam && !busy() && !long() && !(e.target.closest && e.target.closest('input, textarea')) ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() } : null;
  }, { passive: true });
  document.addEventListener('pointerup', (e) => {
    const f = flick;
    flick = null;
    if (!f || f.id !== e.pointerId || s.roam || performance.now() - f.t > 700) return;
    const x = e.clientX - f.x, y = e.clientY - f.y, d = Math.abs(y) >= Math.abs(x) ? y : x;
    if (Math.abs(d) > 36) onward(d < 0 ? 1 : -1);
  }, { passive: true });
  document.addEventListener('pointercancel', () => { flick = null; }, { passive: true });
  for (const n of ['touchstart', 'touchend', 'touchcancel']) window.addEventListener(n, (e) => { fingers = e.touches.length; }, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (!games() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || busy() || e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      if (s.roam) flight.visit(e.key === 'Home' ? 0 : 11); else flyTo(e.key === 'Home' ? 'inicio' : 'contato', 0);
      return;
    }
    // (the space bar is the trigger, and never a way on: flight.js)
    if (e.key === ' ') { if (!e.target.closest('a, button, summary, video, [role="tab"]')) e.preventDefault(); return; }
    const dir = { PageDown: 1, PageUp: -1 }[e.key];
    if (!dir || (!s.roam && room(dir))) return;
    e.preventDefault();
    if (!e.repeat || s.roam) onward(dir);
  });
  // Left between two places (its own scroll gone past the end of the contact, the scrollbar):
  // on, the way it was going.
  let dock = 0;
  function settle() {
    if (s.roam || s.jump || s.glide || busy() || fingers) return;
    const list = stops(), y = window.scrollY;
    if (Math.abs(s.wayTo - Math.round(s.wayTo)) < 0.06) { dock = list[stopNow(list)].k; return; }
    if (performance.now() - s.scrolled < 380) return;
    const from = list.find((o) => o.k === dock), dir = Math.sign(y - from.y), to = list[stopNow(list)], [a, b] = ends(from.y);
    // (nudged only, or by a field that is being written in: back to it)
    const typing = document.activeElement && document.activeElement.matches('input, textarea');
    if (typing || (y > b ? y - b : a - y) < (touches.matches ? 40 : layout.vh * 0.25)) { glide(Math.max(a, Math.min(b, y)), 0.5); return; }
    if (Math.abs(to.k - dock) <= 1 && dir && spots[dock + dir] && flight.drive(dir, dock)) return;
    glide(to.y, 0.9);
  }

  // -------------------------------------------------------------------------
  // The space the whole page flies through, run by its scroll; over the projects, a flight
  // from world to world (flight.js). It is fetched as soon as the page is up, and till it is
  // there nothing of the page is (html.is-coming, from its head on): it is come to, wherever it
  // is opened, with the guide, out of the deep. Without WebGL 2, with reduced motion or a poor
  // connection, it has a sky of its own (engine.js) and the cases are a row of cards.
  // -------------------------------------------------------------------------
  let flight = null, flightAsked = false;
  const flies = () => doc.classList.contains('has-flight');
  // (and the page's cards are screens in it: from when it is up)
  const spaced = () => doc.classList.contains('on-stage');
  const M = el.projects.length;
  const FLIGHT_COMES = 15000; // (as long as it may take: the page is not kept waiting for more)
  const GUIDE_COMES = 6000; // (and the guide, once that is there)
  // Where the page was left, by its areas and their parts: opened again (reloaded, or come back
  // to) it is there again. The browser would only know of a scroll, and of another layout.
  const LEFT = 'abissal_place';
  let opening = null; // { id, f, m } or { to: the area a link asks for }
  if (flies()) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (nav && nav.type !== 'navigate') { try { opening = JSON.parse(sessionStorage.getItem(LEFT)); } catch (e) { /* private mode */ } }
    if (!opening && location.hash.length > 1) opening = { to: location.hash.slice(1) };
    const leave = () => {
      if (opening || doc.classList.contains('is-coming')) return; // (it is not even there yet)
      if (!place.kept) whereAt(window.scrollY);
      try { sessionStorage.setItem(LEFT, JSON.stringify({ id: place.id, f: place.f, m: marks().indexOf(place.mark) })); } catch (e) { /* private mode */ }
    };
    window.addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); });
  }
  function openThere() {
    const o = opening;
    opening = null;
    if (!o) return;
    if (o.to) {
      if (!PLACES[o.to]) return;
      window.scrollTo({ top: PLACES[o.to].top(), behavior: 'instant' });
      s.scrollY = window.scrollY;
      s.snap = true;
      return;
    }
    Object.assign(place, { id: AREAS.includes(o.id) ? o.id : '', f: clamp01(o.f || 0), mark: marks()[o.m] || null });
    backThere(window.scrollY, true);
  }
  // And come to: once the question on the way in is answered, and the guide is here.
  let waits = 0, asked = false;
  function comeIn(dt) {
    if (!doc.classList.contains('is-coming')) return;
    if (!asked) {
      const guide = window.avatarGuide;
      if (doc.classList.contains('gate')) return;
      waits += dt;
      if (!(guide && guide.ready) && waits < GUIDE_COMES / 1000) return;
      asked = true;
      markInput();
      flight.come();
      // (its stage is lit once it is drawn out there, not where it stood till now)
      requestAnimationFrame(() => requestAnimationFrame(() => { if (asked && doc.classList.contains('is-coming')) doc.classList.add('is-nearing'); }));
    } else if (!flight.arriving) doc.classList.remove('is-coming', 'is-nearing');
  }
  function noFlight(err, again) {
    if (err) console.warn('[flight] not started:', err);
    if (flight) { flight.letGo(); flight.drop(); }
    doc.classList.remove('in-space', 'on-stage', 'is-game', 'is-stick');
    s.glide = null;
    worn = '';
    flight = window.abissalFlight = null;
    engine = sky;
    el.space.classList.remove('is-on');
    el.workStage.classList.remove('is-live', 'is-ready');
    doc.classList.toggle('is-coming', !!again);
    doc.classList.remove('is-nearing');
    if (!again) {
      doc.classList.remove('has-flight');
      startEngine();
    }
    document.dispatchEvent(new CustomEvent('abissal:door')); // (nothing to wait for: see sound.js)
    sizeCanvas();
    setDeckHud(0, 0);
    measure();
    if (!again) openThere();
  }
  // The graphics card may take it all away (short of memory, back from sleep): it goes dark,
  // and a moment later the space is made again, on a canvas of its own, and come to again. The
  // second time a lighter one; after that the page stays without.
  let losses = 0, turn = 0;
  function lostFlight() {
    turn++;
    if (++losses > 2) { noFlight('context lost'); return; }
    noFlight('context lost', true);
    const fresh = el.space.cloneNode(false);
    el.space.replaceWith(fresh);
    el.space = fresh;
    const again = () => { if (document.hidden) { document.addEventListener('visibilitychange', again, { once: true }); return; } flightAsked = false; startFlight(); };
    setTimeout(again, 1600);
  }
  function startFlight() {
    if (flightAsked || !flies()) return;
    flightAsked = true;
    waits = 0;
    asked = false;
    const mine = ++turn;
    setTimeout(() => { if (mine === turn && !flight) { turn++; noFlight('too long about it'); } }, FLIGHT_COMES);
    el.space.addEventListener('webglcontextlost', lostFlight, { once: true }); // (it may be while it is still being made)
    const low = losses > 1 || matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 820 || (navigator.hardwareConcurrency || 8) < 4;
    import('./flight.js')
      .then((m) => m.start({ stage: el.workStage, canvas: el.space, low, places: stations() }))
      .then((f) => {
        if (mine !== turn) { f.drop(); return; }
        flight = window.abissalFlight = f;
        f.typing = typing;
        // (the word in its sky, drawn in there)
        const figures = window.Abyss && window.Abyss.create(el.space, { gl: f.gl });
        if (figures) f.over = engine = figures;
        f.onAsk = (i) => { if (stopAt(s.scrollY) !== i || !f.pinned) window.scrollTo({ top: stopTop(i), behavior: 'instant' }); };
        f.onGate = () => jumpTo('ai-governada');
        // By hand the page is out of sight (html.is-flying), and only follows: at each place
        // it comes to, it is at what that is on it, so that landing there is being there.
        // (just off, what was there to read is still going out, and it moves only once that is gone)
        const GONE = 300;
        let later = null, laterT = 0;
        f.onFree = (on) => {
          s.roam = on;
          s.left = window.scrollY;
          s.off = on ? performance.now() : -1e4;
          if (!on && later) later();
          doc.classList.toggle('is-flying', on);
          const at = document.activeElement;
          if (on && at && at !== document.body && at.closest('main, .topbar')) at.blur();
          if (!on && s.focusTo) {
            if (!s.focusTo.hasAttribute('tabindex')) s.focusTo.tabIndex = -1;
            s.focusTo.focus({ preventScroll: true });
          }
          if (!on || !s.focusTo) s.focusTo = null;
          markInput();
          wake();
          panel.wake();
        };
        // (where the story goes on: its area in the menu, and its stop on the rail of that)
        f.onNext = (o) => {
          el.navLinks.forEach((a) => a.toggleAttribute('data-next', !!o && a.dataset.nav === o.id));
          el.rail.forEach((n, i) => n.toggleAttribute('data-next', !!o && o.id === 'historia' && o.i === i));
          el.stops.forEach((n, i) => n.toggleAttribute('data-next', !!o && o.id === 'ai-governada' && o.i === i));
        };
        f.onNext(f.next);
        f.onPlace = (o) => {
          clearTimeout(laterT);
          later = () => {
            clearTimeout(laterT);
            later = null;
            const y = Math.min(o.top(), doc.scrollHeight - layout.vh);
            if (Math.abs(y - window.scrollY) > 1) window.scrollTo({ top: y, behavior: 'instant' });
            s.scrollY = s.left = window.scrollY;
            s.snap = true;
            panel.wake();
          };
          // (it is there already, farther down in what has a scroll of its own: off from the contact on a
          // phone. That is not scrolled back under who has just taken off: only as it comes down again)
          const [y0, y1] = ends(o.top());
          if (s.roam && y1 - y0 > 24 && window.scrollY > y0 && window.scrollY <= y1 + 2) return;
          const wait = s.roam ? GONE - (performance.now() - s.off) : 0;
          if (wait > 0) laterT = setTimeout(() => { if (later) later(); }, wait); else later();
        };
        f.onDown = () => { if (later) later(); };
        // (what is to stand in there is got ready on the way down)
        f.onEnter = (node) => fillProject(node.dataset.project);
        f.onOpen = (node) => {
          const guide = window.avatarGuide;
          openProject(node.dataset.project, node, !!(guide && guide.caseIn && guide.caseIn(node)), true);
        };
        f.onLeft = () => {
          // (the keyboard is back where it was: on the way into the world)
          const btn = openNode && $('.project-open', openNode);
          if (btn && (document.activeElement === document.body || !document.activeElement)) btn.focus({ preventScroll: true });
        };
        el.workStage.classList.add('is-ready');
        measure();
        openThere();
        f.hold();
      })
      .catch((err) => { if (mine === turn) noFlight(err); });
  }
  // the scroll's world, and the scroll that is in the middle of one's stretch
  const stopAt = (y) => Math.min(M - 1, Math.floor(clamp01((y - layout.work.top) / Math.max(1, layout.work.h - layout.vh)) * M));
  const stopTop = (i) => Math.round(layout.work.top + ((i ? i + 0.5 : 0.02) / M) * (layout.work.h - layout.vh));
  // (the question on the way in, still to be answered)
  // Whether a card, or a key of the page, goes by behind the ship's own controls (where the
  // page is longer than the screen): looked at now and then.
  let coverT = 0, cover = false;
  function covered() {
    const now = performance.now();
    if (now - coverT < 200) return cover;
    coverT = now;
    const key = $('.has-key .pilot-btn') || $(touches.matches ? '.has-help .free-bar' : '.free-hud:not(.at-start) .flight-help');
    if (!key || s.roam) return (cover = false);
    const r = key.getBoundingClientRect();
    if (!r.width) return (cover = false);
    // (all down its sides: a line of small text fits between its corners)
    const at = [];
    for (let k = 0; k <= 5; k++) for (const x of [r.left - 6, r.right + 4]) at.push([x, r.top - 6 + ((r.height + 12) * k) / 5]);
    return (cover = at.some(([x, y]) =>
      document.elementsFromPoint(x, y).some((n) => n.matches('.capsule, .btn:not(.pilot-btn), .social-link, .seat, input, textarea, .eyebrow, .hero-title, .hero-copy, .contact-info > *, .contact-screen > *') && !n.closest('.free-hud'))));
  }
  // What goes up behind the menu, where the page has a scroll of its own, goes out before it
  // gets there: the names of the menu have nothing written behind them.
  const fades = [$('.hero-inner'), $('.contact-screen'), $('.social'), $('#terminal')], flows = [...fades, ...$$('.story-head, .tl-card, .beat > *')];
  let fadeY = -1;
  function fadeUnder(on) {
    const flow = !layout.pins;
    if (on && flow && fadeY === s.scrollY) return;
    fadeY = on ? s.scrollY : -1;
    const bar = on ? el.bar.getBoundingClientRect().bottom - 6 : 0;
    for (const n of on && !flow ? fades : flows) {
      const r = on ? n.getBoundingClientRect() : null, cut = r && r.bottom > 0 ? bar - r.top : 0;
      n.classList.toggle('is-cut', cut > 0);
      if (cut > 0) n.style.setProperty('--cut', `${Math.round(cut)}px`);
    }
  }
  const gateEl = document.getElementById('sound-gate'), gateUp = () => !!gateEl && !gateEl.hidden;
  function stepFlight(dt) {
    if (!flies()) return;
    const L = layout, y = s.scrollY;
    if (!flight) return;
    const J = s.jump, game = games(), own = game && long();
    if (game) settle();
    doc.classList.toggle('is-game', game);
    const fade = own || !L.pins;
    if (fade || s.fades) fadeUnder((s.fades = fade));
    doc.classList.toggle('is-stick', game && !own && touches.matches);
    flight.pinned = y >= L.work.top - 2 && y <= L.work.top + L.work.h - L.vh + 2 && !J;
    // (coming up it takes the sky over; left by a link, it goes with the page)
    const k = ramp(clamp01((y + L.vh - L.work.top) / (L.vh * 0.62)), 0.1, 1) * (y > L.orbit.top && !(J && J.gate) ? 0 : 1);
    const guide = window.avatarGuide;
    flight.frame(dt, {
      s: s.way, goal: s.wayTo, jump: !!J && !J.moved && !J.gate, look, chart, aside: s.welcome, shut: s.detail || doc.classList.contains('is-locked') || gateUp(), under: covered(), game, long: own, stacked: !L.pins, tall: !L.desktop && L.pins, page: J && el.orbit.parentElement.style.opacity ? +el.orbit.parentElement.style.opacity : 1,
      phase: orbitState.phase, layer: orbitState.layer, road: orbitState.road, seat: seatAt,
      shift: Math.min(0, L.orbit.top + L.orbit.h - (el.orbitStage.offsetHeight || L.vh) - y),
      k, pinned: flight.pinned, away: !!(guide && guide.away && guide.away()), index: stopAt(y),
    });
    comeIn(dt);
  }

  // The seat at the table: each one's own question. A tab list, arrows and all.
  const seats = $$('.seat');
  let seatPicked = '', seatAt = 0;
  function pickSeat(btn, focus) {
    const data = SEATS[btn.dataset.seat];
    seatPicked = data.as;
    seatAt = seats.indexOf(btn);
    seats.forEach((b) => {
      const on = b === btn;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    const panel = $('#seat-panel');
    panel.setAttribute('aria-labelledby', btn.id);
    $('#seat-ask').textContent = data.ask;
    $('#seat-answer').textContent = data.answer;
    if (spaced()) flight.relay(); // (its screen is as tall as what is on it)
    if (!reduced && !spaced() && panel.animate) panel.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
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
    paintRail(p);
  }
  // In the space each stage is a station (flight-objects.js), and its text is on the screen
  // by it: here, only which one it is at.
  function placeYears(f) {
    if (Math.abs(f - painted.story) < 1e-5) return;
    painted.story = f;
    const at = Math.round(f);
    el.items.forEach((node, i) => node.classList.toggle('is-focus', i === at && Math.abs(f - at) < 0.2));
    paintRail(f / (N - 1));
  }
  function paintRail(p) {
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

  // The row of cards (no flight): the one in the middle is on air.
  let activeProject = 0;
  function setDeckHud(index, progress) {
    activeProject = index;
    el.deckIndex.textContent = String(index + 1).padStart(2, '0');
    el.deckName.textContent = projectNames[index] || '';
    el.deckFill.style.transform = `scaleX(${progress.toFixed(4)})`;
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
      // (scrolled on by the visitor: down, to wherever that is)
      // (in the game that is the scrollbar; what a finger left running is not meant, nor what a
      // window made smaller does by itself)
      s.scrolled = performance.now();
      if (s.roam && flight && !place.kept && Math.abs(s.scrollY - s.left) > 24 && ((games() && touches.matches) || !flight.pull())) s.left = s.scrollY;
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
    if (typing) return;
    if (!place.kept) { whereAt(s.scrollY); place.kept = true; }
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
      // the hero's text, nearer than the sky behind it; the ring, about the card in front
      if (L.desktop) {
        if (!spaced()) el.ring.style.transform = `rotateX(${pitch.toFixed(3)}deg) rotateY(${yaw.toFixed(3)}deg)`;
        if (!spaced()) el.heroInner.style.translate = `${(-look.x * 9).toFixed(2)}px ${(look.y * 6).toFixed(2)}px`;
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
  function storyTop(i) {
    const L = layout;
    const n = el.items.length;
    const at = flies() ? (i * (YEARS.hold + YEARS.cross) + YEARS.hold * (i ? 0.3 : 0)) / YEARS_LEN : n > 1 ? i / (n - 1) : 0;
    return L.story.top + at * (L.story.h - L.vh);
  }
  function scrollToStory(i) {
    if (flyTo('historia', i)) return;
    window.scrollTo({ top: Math.round(storyTop(i)), behavior: reduced ? 'auto' : 'smooth' });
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

  // Projects. In the flight a card is up when its world is in front, and its button goes
  // in; as a row, a side card comes to the middle first (el.deck scrolls sideways).
  function deckLeftFor(i) {
    const deck = el.deck.getBoundingClientRect();
    const card = el.projects[i].getBoundingClientRect();
    const left = el.deck.scrollLeft + card.left + card.width / 2 - (deck.left + deck.width / 2);
    return Math.round(Math.max(0, Math.min(el.deck.scrollWidth - el.deck.clientWidth, left)));
  }
  el.projects.forEach((node, i) => {
    $('.project-open', node).addEventListener('click', () => {
      if (flight) flight.ask(i);
      else if (Math.abs(deckLeftFor(i) - el.deck.scrollLeft) >= 8) el.deck.scrollTo({ left: deckLeftFor(i), behavior: reduced ? 'auto' : 'smooth' });
      else openProject(node.dataset.project, node);
    });
  });
  let deckRaf = 0;
  el.deck.addEventListener(
    'scroll',
    () => {
      if (flies() || deckRaf) return;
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
      dialog.classList.remove('is-closing', 'via-portal', 'is-holo');
      if (!dialog.open) return;
      if (typeof dialog.close === 'function') dialog.close();
      else {
        dialog.removeAttribute('open');
        sceneClosed(dialog);
      }
    };
    // (in the air, the light it is made of goes back into the guide's visor)
    if (dialog.classList.contains('is-holo')) {
      dialog.classList.add('is-closing');
      window.avatarGuide.cinema.close(() => sceneClosed(dialog), finish); // (the page back as the picture is gone, and then the light)
      setTimeout(finish, 1800);
      return;
    }
    // (over a world it neither came out of anything on the page nor goes back into it)
    const viaPortal = !dialog.classList.contains('is-air') && portal(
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
      if (s.detail && flight) flight.leave();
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
        filled = '';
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

  // Who he is. With the guide there, his video is thrown into the air by its visor
  // (avatar-scene.js: cine): the scene is the same, with nothing in it to be seen but the key
  // that shuts it, and the video in the picture's place, for a press on it to hold it or let
  // it go on. Without the guide, it opens out of the key, in a frame.
  const HOLO = 'assets/whoiam-holo.mp4';
  function forAir(on) {
    const v = el.welcomeVideo;
    if (!!v.dataset.air === on) return;
    if (on) { v.dataset.air = '1'; v.src = HOLO; } else { delete v.dataset.air; v.removeAttribute('src'); v.load(); }
    v.controls = !on;
    for (const [k, x] of [['tabindex', '0'], ['role', 'button'], ['aria-label', 'Pausar ou continuar o vídeo']]) { if (on) v.setAttribute(k, x); else v.removeAttribute(k); }
  }
  function openWelcome() {
    const v = el.welcomeVideo, cinema = window.avatarGuide && window.avatarGuide.cinema;
    if (s.welcome || el.welcome.open) return;
    const air = !reduced && !!cinema && cinema.can();
    forAir(air);
    if (!v.getAttribute('poster')) v.poster = v.dataset.poster; // fetched on first open, not at page load
    try { v.currentTime = 0; } catch (e) { /* not loaded yet */ }
    const show = () => {
      s.welcome = true;
      openScene(el.welcome);
    };
    const play = () => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
    el.welcome.classList.toggle('is-holo', air);
    if (air) {
      // (let play by this very press, and held till the picture is there: the guide's to start)
      play();
      v.pause();
      show();
      if (cinema.open(v, $('.video-frame', el.welcome))) return;
      el.welcome.classList.remove('is-holo');
      v.controls = true;
      play();
      return;
    }
    if (portal($('#hero-welcome-btn'), $('.video-frame', el.welcome), show)) el.welcome.classList.add('via-portal');
    else show();
    play();
  }

  $('#hero-welcome-btn').addEventListener('click', openWelcome);
  // (on its way there already with a pointer on the key)
  $('#hero-welcome-btn').addEventListener('pointerenter', () => {
    const g = window.avatarGuide;
    if (el.welcome.open || el.welcomeVideo.dataset.air || !g || !g.cinema || !g.cinema.can()) return;
    forAir(true);
    el.welcomeVideo.preload = 'auto';
  });
  const holdOrGo = () => { const v = el.welcomeVideo; if (v.dataset.air && s.welcome && !v.ended) { if (v.paused) v.play().catch(() => {}); else v.pause(); } };
  el.welcomeVideo.addEventListener('click', holdOrGo);
  el.welcomeVideo.addEventListener('keydown', (e) => { if (el.welcomeVideo.dataset.air && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); e.stopPropagation(); holdOrGo(); } });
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

  let filled = '';
  function fillProject(key) {
    const data = PROJECTS[key];
    if (!data || filled === key) return data;
    filled = key;
    $('#detail-tags').textContent = data.tag;
    $('#detail-title').textContent = data.title;
    $('#detail-desc').textContent = data.desc;
    const tech = $('#detail-tech');
    tech.replaceChildren(...data.tech.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
    const metrics = $('#detail-metrics');
    metrics.replaceChildren(...data.metrics.map((m) => Object.assign(document.createElement('li'), { textContent: m })));

    const v = el.detailVideo;
    v.poster = data.poster;
    v.preload = 'auto';
    v.src = data.video;
    v.muted = false; // (see the play button: a start without sound is for that once)
    v.load(); // (asked for by the visitor's own click, it may start by itself further on: Safari)
    return data;
  }
  // (air: come to over a world, flight.js)
  function openProject(key, node, hold, air) {
    if (!fillProject(key)) return;
    const v = el.detailVideo;
    openNode = node || null;
    el.detail.classList.toggle('is-air', !!air);
    const show = () => {
      s.detail = true;
      doc.classList.add('is-detail');
      openScene(el.detail);
      // (held for a guide that has given up meanwhile, the scene only now up: it starts)
      const guide = window.avatarGuide;
      if (el.detail.classList.contains('is-held') && !(guide && guide.perching && guide.perching())) el.detailPlay.click();
    };
    holdVideo(!!hold && !!el.detailPlay);
    if (!air && portal(sceneTarget(el.detail), $('.video-frame', el.detail), show)) el.detail.classList.add('via-portal');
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
  const mail = $('.social-link[href^="mailto:"]'), mailTo = mail.getAttribute('href');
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

  // Typed in, on a phone. With the keyboard up, and the page moved up by it, what is fixed on
  // the screen is no longer where the page takes it to be: nothing is measured meanwhile, and
  // the console is drawn by the page itself (html.is-typing) in place of the thing behind it.
  const byTouch = window.matchMedia('(hover: none) and (pointer: coarse)');
  let settling = 0;
  function setTyping(on) {
    clearTimeout(settling);
    if (on === typing) return;
    typing = on;
    document.documentElement.classList.toggle('is-typing', on);
    if (flight) flight.typing = on;
    if (!on) window.dispatchEvent(new Event('resize')); // (all of it as it is now)
  }
  // (over once the page is back in its place, or has had the time to be)
  function typed(left) {
    clearTimeout(settling);
    settling = setTimeout(() => {
      const V = window.visualViewport;
      if (left && V && (V.offsetTop > 1 || V.scale > 1.01)) typed(left - 1);
      else setTyping(false);
    }, 220);
  }
  form.addEventListener('focusin', (e) => { if (byTouch.matches && e.target.matches('input, textarea')) setTyping(true); });
  form.addEventListener('focusout', () => { if (typing) typed(5); });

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
      const typo = bad[0] === email && email.value.trim();
      line(typo ? 'Confira o email.' : bad.length > 1 ? 'Faltam alguns campos.' : 'Falta preencher um campo.', 'error');
      line(typo ? 'O endereço parece incompleto.' : 'Nome, email e mensagem são necessários para enviar.', 'muted', true);
      bad[0].focus();
      return;
    }

    const lastSent = parseInt(store.get('quantum_transmission_cooldown') || '0', 10);
    if (lastSent && Date.now() - lastSent < COOLDOWN) {
      const secs = Math.ceil((COOLDOWN - (Date.now() - lastSent)) / 1000);
      line('Sua mensagem anterior já foi enviada.', 'amber');
      line(`Para mandar outra, aguarde ${secs} s.`, 'muted', true);
      return;
    }

    const who = name.value.trim();
    sending = true;

    // The 3D guide (if it's around) turns to mist first; the transmission then
    // comes out of it. Never wait on it for long.
    const guide = window.avatarGuide;
    if (guide) await Promise.race([guide.beginSend(), wait(1800)]);

    submit.disabled = true;
    submitLabel.textContent = 'Enviando...';

    line('Preparando sua mensagem...', 'amber');
    await wait(700);
    line('Dados conferidos.', 'muted', true);
    await wait(700);
    line('Enviando para Leonardo.', 'key', true);
    const origin = guide ? guide.fire() : null;
    if (flight) flight.send(); // (the dish turns to it, and off it goes)

    const done = (ok) => {
      // (the other way out: his own mail, with what was written already in it)
      mail.href = ok ? mailTo : `${mailTo}?subject=${encodeURIComponent(`Contato pelo site: ${who}`)}&body=${encodeURIComponent(message.value)}`;
      if (ok) {
        line('Mensagem enviada.', 'key');
        line(`Obrigado, ${who}. Respondo pelo email que você deixou.`, 'muted', true);
        form.reset();
      } else {
        line('Não consegui enviar.', 'error');
        line('Seu texto continua aqui. O botão Email já abre com a sua mensagem pronta.', 'muted', true);
      }
      submit.disabled = false;
      submitLabel.textContent = 'Enviar mensagem';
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

    // (the service has hours in which it takes the call and never answers: it is given so long,
    // asked once more, and after that the visitor is told, not left waiting)
    const post = async () => {
      const stop = new AbortController(), late = setTimeout(() => stop.abort(), 15000);
      try {
        const res = await fetch('https://formsubmit.co/ajax/leonardooliveira.sl@gmail.com', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ Nome: who, Email: email.value.trim(), Mensagem: message.value, _captcha: 'false', _honey: '' }),
          signal: stop.signal,
        });
        if (!res.ok) throw new Error('FormSubmit ' + res.status);
        const said = await res.json(); // (it answers 200 to what it did not deliver, too)
        if (String(said.success) === 'false') throw Object.assign(new Error('FormSubmit: ' + said.message), { final: true });
      } finally {
        clearTimeout(late);
      }
    };
    try {
      await post().catch((err) => {
        if (err.final) throw err;
        line('O envio está demorando. Tentando de novo...', 'amber');
        return post();
      });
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
  // Boot: paint first, then light the sky.
  // -------------------------------------------------------------------------
  measure();
  if (!flies()) setDeckHud(0, 0);
  const boot = () => setTimeout(() => { if (flies()) startFlight(); else startEngine(); }, 0);
  if (document.readyState === 'complete') requestAnimationFrame(boot);
  else requestAnimationFrame(() => requestAnimationFrame(boot));
})();
