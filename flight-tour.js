// The first time it is flown by hand, what there is out there is shown first: the camera lets go of
// the guide, goes the length of the galaxy in one take, by each kind of place there is to be found,
// says of each in a line what it is for, and comes all the way back to over its shoulder. It is
// what is really there, as it stands. Once a visit; and out of it at any moment.
//
// Each place has a slow pass of the camera of its own (a to b, looking at la to lb), that goes on
// before and after it is looked at; from one to the next is all the way over from the one pass to
// the other. So nothing of it ever starts or stops: it is at rest nowhere.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = (x) => clamp(x, 0, 1);
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const mix = (a, b, k) => a + (b - a) * k;
// (from one pass to the next: no jolt at either end)
const over = (x) => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };

// M: what is where { stops: the years' places, next: where the story goes on, cores, track, worlds,
//    zones, gate, arena }; ship: { p, yaw }; home(out): the camera the flight has, { p, q, fov }
export function createTour({ M, ship, home, sfx, soft, say }) {
  const make = (tag, cls, html = '', attrs = {}) => { const n = document.createElement(tag); n.className = cls; n.innerHTML = html; for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
  const root = make('div', 'tour', '<i class="tour-bar"></i><i class="tour-bar is-low"></i><div class="tour-text"><p class="tour-name"></p><p class="tour-say"></p></div>');
  const skip = make('button', 'tour-skip', soft ? 'Pular' : 'Pular <kbd>Esc</kbd>', { type: 'button', 'aria-label': 'Pular a apresentação' });
  root.append(skip);
  root.hidden = true;
  document.body.append(root);
  const [name, line] = root.querySelector('.tour-text').children;

  // T: how long a place is looked at; X: how long to the next one (s)
  const T = 1.95, X = 1.15, OUT = 1.25;
  const tour = { on: false, t: 0, rush: 0, k: 0, cam: { p: new V3(), q: new THREE.Quaternion(), fov: 50 }, F: new V3(), core: null, shots: [], el: root, skip, leaving: -1, at: -1 };
  const a = new V3(), b = new V3(), c = new V3(), F = new V3(), R = new V3(), UP = new V3(0, 1, 0), m = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, 'YXZ');
  const from = { p: new V3(), q: new THREE.Quaternion(), fov: 50 }, to = { p: new V3(), q: new THREE.Quaternion(), fov: 50 };
  const v = (x, y, z) => new V3(x, y, z);
  let tall = false, was = 0, held = 0;

  // The passes. Offsets are from the middle of what is shown (o); all of them look on down the
  // galaxy, away from the sun: the way from one to the next is then a flight on, and the way home one
  // long way back.
  function lay() {
    const L = [], far = tall ? 1.34 : 1;
    // (on: how far over to what is on its right it looks, on a tall screen)
    const pass = (o, p0, p1, l0, l1, more) => { const S = { o, a: p0.clone().multiplyScalar(far), b: p1.clone().multiplyScalar(far), la: l0.clone(), lb: l1.clone(), T, fov: tall ? 60 : 48, side: 0.10, ...more }; if (tall && S.on) { S.la.x += S.on; S.lb.x += S.on; } L.push(S); };
    F.set(Math.sin(ship.yaw), 0, -Math.cos(ship.yaw));
    R.crossVectors(F, UP);
    const by = (f, u, r) => new V3().addScaledVector(F, f).addScaledVector(UP, u).addScaledVector(R, r);
    pass(ship.p, by(-15, 1.5, 3), by(-44, 4, 10), by(0, 1.6, 0.5), by(0, 5, 3), { T: 1.7, side: 0, name: 'Uma galáxia para explorar', say: 'Cada lugar conta uma parte da minha carreira.' });
    const lit = M.stops.includes(M.next), year = lit ? M.next : M.stops[0];
    pass(year.c, v(-40, 34, 148), v(-20, 34, 118), v(4, 30, 0), v(6, 33, 0), { name: 'Linha do tempo', say: lit ? 'O farol âmbar marca sempre a próxima parada.' : 'Quatro paradas, de 2013 até hoje.' });
    const C = M.cores.find((o) => !o.got && o.key === 'thrust') || M.cores.find((o) => !o.got && !o.hid && !o.special);
    if (C) pass(C.c, v(-15, 5, 37), v(-7, 3, 27), v(0, 0, 0), v(0, 0, 0), { core: C, name: 'Sinais de IA', say: 'Melhorias para o robô, escondidas pelo caminho.' });
    const r0 = M.track.rings[0], r1 = M.track.rings[1], r2 = M.track.rings[2];
    b.copy(r0.dir).normalize();
    c.crossVectors(b, UP).normalize();
    pass(r0.p, b.clone().multiplyScalar(-128).addScaledVector(UP, 17).addScaledVector(c, -26), b.clone().multiplyScalar(-24).addScaledVector(UP, 3).addScaledVector(c, -4), b.clone().multiplyScalar(60), r1.p.clone().sub(r0.p).lerp(r2.p.clone().sub(r0.p), 0.3), { side: 0.04, name: M.track.name, say: 'Passe pelas argolas e conquiste o super ataque.' });
    pass(M.worlds[0].c, v(-150, 46, 330), v(-128, 34, 262), v(-60, 4, 0), v(-70, 8, -40), { side: 0.02, on: 52, name: 'Mundos dos projetos', say: 'Pouse em cada um e veja o que construí.' });
    const Z = M.zones[0];
    pass(Z.c, v(-520, 60, 1290), v(-450, 40, 1130), v(0, 0, 0), v(30, 0, 0), { side: 0.06, on: 80, name: 'Regiões de clima', say: 'Atravesse uma delas e o robô evolui.' });
    b.copy(M.gate.n);
    c.crossVectors(UP, b).normalize();
    pass(M.gate.c, b.clone().multiplyScalar(250).addScaledVector(UP, 26).addScaledVector(c, -44), b.clone().multiplyScalar(186).addScaledVector(UP, 16).addScaledVector(c, -26), v(0, 0, 0), v(0, 4, 0), { name: 'Portal', say: 'Do outro lado, a área de AI Governada.' });
    const A = M.arena;
    pass(A.c, v(420, 330, A.r + 1850), v(340, 280, A.r + 1500), v(0, 0, 0), v(0, 0, 0), { T: 2.4, side: 0.15, name: A.name, say: 'O desafio final. Sem melhorias, o robô não aguenta.' });
    if (M.wild) pass(M.wild, v(-560, 330, 1500), v(-430, 250, 1230), v(0, 0, 0), v(60, 0, 0), { T: 2.6, side: 0.12, on: 150, name: 'Fora do mapa', say: 'Duas máquinas em guerra. Daqui em diante, por sua conta e risco.' });
    pass(ship.p, by(-31, 6, 6), by(-20, 3, 3), by(0, 1.6, 0.4), by(0, 1.6, 0.4), { T: 1.5, side: 0, name: 'Agora é com você', say: soft ? 'Arraste para guiar o robô.' : '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> voa, <kbd>Mouse</kbd> aponta o caminho.' });
    let t = X;
    for (const S of L) { S.t = t; t += S.T + X; }
    return L;
  }
  // that pass, t into the take
  function posed(S, t, out) {
    const u = (t - S.t) / S.T;
    // (o: where that is now: the guide may still be coming to a halt)
    out.p.copy(S.a).lerp(S.b, u).add(S.o);
    a.copy(S.la).lerp(S.lb, clamp(u, -0.4, 1.4)).add(S.o);
    m.lookAt(out.p, a, UP);
    out.q.setFromRotationMatrix(m);
    // (what is shown stands clear of its words: over them, or to their right)
    out.q.multiply(q2.setFromEuler(e1.set(tall ? -0.13 : -0.05, S.side * (tall ? 0.2 : 1), 0)));
    out.fov = S.fov;
    return out;
  }
  function blend(x, L, t) {
    const w = over(x), C = tour.cam, dash = Math.sin(Math.PI * clamp01(x)) ** 2 * ramp(L, 200, 2600);
    C.p.copy(from.p).lerp(to.p, w);
    C.q.copy(from.q).slerp(to.q, over(clamp01(x * 1.12)));
    C.fov = mix(from.fov, to.fov, w) + 24 * dash;
    tour.rush = dash;
  }
  function words(i) {
    if (i === tour.at) return;
    tour.at = i;
    const S = tour.shots[i];
    root.classList.toggle('is-told', !!S);
    if (!S) return;
    name.textContent = S.name;
    line.innerHTML = S.say;
    say(`${S.name}. ${line.textContent}`);
  }
  const shows = (on) => { document.documentElement.classList.toggle('is-tour', on); root.classList.toggle('is-on', on); };
  let gone = 0;
  Object.assign(tour, {
    start(isTall) {
      tall = isTall;
      clearTimeout(gone);
      Object.assign(tour, { on: true, t: 0, rush: 0, k: 1, leaving: -1, at: -1, shots: [] });
      tour.shots = lay();
      was = -1;
      held = 0;
      root.hidden = false;
      root.classList.remove('is-told', 'is-asked');
      void root.offsetWidth;
      shows(true);
    },
    // out of it, from wherever it has got to
    leave() {
      if (!tour.on || tour.leaving >= 0 || tour.t < 0.7) return;
      tour.leaving = 0;
      from.p.copy(tour.cam.p);
      from.q.copy(tour.cam.q);
      from.fov = tour.cam.fov;
      words(-1);
      shows(false);
      if (from.p.distanceTo(ship.p) > 300) sfx('fly-by', { gain: 0.3, rate: 1.15 });
    },
    // (gone at once: something else has the view)
    drop() {
      if (!tour.on) return;
      Object.assign(tour, { on: false, k: 0, rush: 0, core: null });
      words(-1);
      shows(false);
      gone = setTimeout(() => { if (!tour.on) root.hidden = true; }, 600);
    },
    // (someone wants something: shown how that is had. Held on to, it is had)
    ask() { root.classList.remove('is-asked'); void root.offsetWidth; root.classList.add('is-asked'); held = 1e-3; },
    rest() { held = 0; },
    step(dt) {
      const Q = tour.shots, C = tour.cam;
      tour.t += dt;
      if (held && (held += dt) > 0.55) { held = 0; tour.leave(); }
      home(to);
      const L0 = tour.leaving >= 0 ? from.p.distanceTo(to.p) : 0;
      if (tour.leaving >= 0) {
        // (come back to from over it, not through it)
        const T1 = L0 > 300 ? OUT : 0.8, x = (tour.leaving += dt) / T1;
        to.p.y += 16 * (1 - over(x)) * ramp(L0, 60, 600);
        blend(x, L0, tour.t);
        if (x >= 1) tour.drop();
      } else {
        let i = 0;
        while (i < Q.length - 1 && tour.t >= Q[i + 1].t - X) i++;
        const S = Q[i], end = S.t + S.T;
        if (tour.t < S.t) {
          // on the way to it
          const x = 1 - (S.t - tour.t) / X;
          if (i) posed(Q[i - 1], tour.t, from); else { from.p.copy(to.p); from.q.copy(to.q); from.fov = to.fov; }
          posed(S, tour.t, to);
          blend(x, from.p.distanceTo(to.p), tour.t);
          if (was !== i) { was = i; if (i) sfx('fly-by', { gain: 0.34, rate: 0.9 + 0.05 * (i % 4) }); }
          words(x > 0.62 ? i : -1);
          tour.core = x > 0.5 ? S.core || null : i && x < 0.5 ? Q[i - 1].core || null : null;
        } else if (tour.t < end || i < Q.length - 1) {
          posed(S, tour.t, C);
          tour.rush = 0;
          words(i);
          tour.core = S.core || null;
        } else {
          // and into the flight's own
          if (tour.leaving < 0) { posed(S, tour.t, C); tour.leave(); }
        }
      }
      tour.F.set(0, 0, -1).applyQuaternion(C.q);
    },
  });
  skip.addEventListener('click', () => tour.leave());
  return tour;
}
