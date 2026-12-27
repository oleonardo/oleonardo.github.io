// What there is to be found out there is what he has done: nine steps of one career, in the
// order they were taken, and only as the page itself tells them (index.html, the timeline and
// the projects). Each is a part of the guide's body from then on (avatar-gain.js), and does in
// the last fight what it did for the work (flight.js, flight-arena.js).
//
//   when, at   the years of it and where; say: what it was, and what the guide can do for it
//              ([with a keyboard, by touch] where that is not the same); near: where it hangs
export const CAREER = [
  { key: 'guard', name: 'Governança técnica', when: '2013 a 2015', at: 'Capemisa', near: 'perto do início',
    say: ['Regras claras para sistemas críticos. O escudo segura um golpe inteiro e volta sozinho.'] },
  { key: 'thrust', name: 'Da ideia ao ar', when: '2015 a 2016', at: 'Tatios', near: 'na linha do tempo',
    say: ['Empresa própria, da concepção à entrega. Aperte Q para disparar à frente. Na luta, são duas esquivas seguidas.', 'Empresa própria, da concepção à entrega. O botão novo dispara à frente. Na luta, são duas esquivas seguidas.'] },
  { key: 'chain', name: 'Automação de faturamento', when: '2016 a 2025', at: 'CIEE', near: 'entre os projetos',
    say: ['Cobrança e conciliação em um só fluxo. O raio salta de alvo em alvo, e a esquiva perfeita o recarrega.'] },
  { key: 'gen', name: 'Microfrontends', when: '2016 a 2025', at: 'Banco ABC', near: 'na Névoa de ruído',
    say: ['O sistema inteiro virou módulos com autonomia. São três tiros, um por alvo, e placas que reduzem o dano.'] },
  { key: 'wings', name: 'Reescrita em Flutter', when: '2016 a 2025', at: 'App Ouze', near: 'no Vento solar',
    say: ['Um app refeito de ponta a ponta, mais leve e fluido. As asas voam mais rápido e cortam quem está perto na esquiva.'] },
  { key: 'search', name: 'Spec-Driven Development', when: '2025 a hoje', at: 'CWI', near: 'antes do portal',
    say: ['Primeiro a especificação, depois a execução. Com o alvo definido, o tiro vai até ele e causa mais dano.'] },
  { key: 'agents', name: 'Agentes supervisionados', when: '2025 a hoje', at: 'CWI', near: 'na AI Governada',
    say: ['Agentes de IA com supervisão humana. Os dois só atiram quando você atira.'] },
  { key: 'neural', name: 'Mentoria e ADRs', when: '2025 a hoje', at: 'CWI', near: 'na Tempestade de íons',
    say: ['O que um aprende, todos passam a saber. O aviso de golpe chega antes, e a esquiva perfeita devolve um raio.'] },
  { key: 'core', name: 'AI-DLC', when: '2025 a hoje', at: 'CWI', near: 'no Circuito de treino',
    say: ['Concepção, construção e operação: três fases de carga. Segure o botão direito e solte. A decisão é sua.', 'Concepção, construção e operação: três fases de carga. Segure o botão do núcleo e solte. A decisão é sua.'] },
];
export const stage = (key) => CAREER.find((C) => C.key === key);
// (all nine of them: one more card, for the whole)
export const WHOLE = { name: 'Uma carreira, um robô', when: '2013 a hoje', at: '', say: ['Nove etapas trabalhando juntas. Quem decide é você.'] };
// The core, being loaded: the three phases of it, by how full it is.
export const PHASES = ['Concepção', 'Construção', 'Operação'];
