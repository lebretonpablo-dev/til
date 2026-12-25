// The Verbs tab: a conjugation course. For now it exists for Brazilian Portuguese explained in
// Spanish (the lessons are in conjugation-pt.js), so its texts are in Spanish.
// To add a course for another pair of languages, provide the same three things:
//   available(settings) : should the tab be shown?
//   home(notebook)      : the content of the tab
//   and exercises handed to notebook.startSession(...)
(() => {
  const { h } = Til;
  const K = globalThis.Conjugaison;
  const KEYS = [...'áâãàçéêíóôõú'];

  const available = ({ target, native }) => target === 'pt' && native === 'es';
  const progress = (nb) => nb.state.verbs || K.progresVide();
  const number = (lesson) => K.LECONS.indexOf(lesson) + 1;

  function home(nb) {
    const p = progress(nb);
    const current = K.leconEnCours(p);
    const mastered = K.LECONS.filter((l) => K.estMaitrisee(p, l.id)).length;
    return h('main', { class: 'book' },
      h('section', { class: 'page' },
        h('h1', {}, current ? `Lección ${number(current)}: ${current.titre}` : 'Ruta completa'),
        h('p', { class: 'lead' }, current ? current.resume : 'Dominas todas las lecciones.'),
        h('p', { class: 'row' },
          current && nb.button('Abrir la lección', () => lesson(nb, current)),
          mastered > 0 && nb.button('Repaso mixto', () => practice(nb, K.seanceMixte(p, { verbesCarnet: ownVerbs(nb) })), 'plain')),
        h('p', { class: 'quiet' }, `${mastered} de ${K.LECONS.length} lecciones dominadas. Cada lección se abre al dominar la anterior.`)),
      h('section', { class: 'page' }, h('ol', { class: 'lessons' }, K.LECONS.map((l) => h('li', { class: l === current ? 'current' : null },
        h('b', { class: 'num' }, K.estMaitrisee(p, l.id) ? '✓' : number(l)), h('span', {}, l.titre),
        K.estOuverte(p, l.id) ? nb.button('Ver', () => lesson(nb, l), 'mini') : h('span', { class: 'quiet small' }, 'cerrada'))))));
  }

  const ownVerbs = (nb) => nb.state.cards.filter((c) => c.pos === 'verb').map((c) => ({ motPT: c.word, traductionES: c.meaning, formes: c.forms || [] }));
  /** "fal|ei": the ending is highlighted. */
  const form = (text) => { const [stem, ending] = text.split('|'); return ending === undefined ? h('b', {}, stem) : [stem, h('b', {}, ending)]; };

  function lesson(nb, l) {
    const p = progress(nb);
    nb.fill(h('header', {}, nb.button('Volver', nb.home, 'link')), h('main', { class: 'book' },
      h('section', { class: 'page' },
        h('p', { class: 'quiet' }, `Lección ${number(l)} de ${K.LECONS.length}`), h('h1', {}, l.titre), h('p', { class: 'lead' }, l.resume),
        h('ul', { class: 'rules' }, l.regles.map((r) => h('li', {}, r))),
        h('p', {}, h('b', {}, 'Palabras pista: '), nb.inTarget(l.pistas)),
        h('p', { class: 'row' }, nb.button('Practicar 10 formas', () => practice(nb, K.seanceLecon(l.id, p, { verbesCarnet: ownVerbs(nb) })))),
        h('p', { class: 'quiet small' }, `Para dominarla: ${K.MIN_JUSTES} aciertos, con ${K.MIN_DANS_FENETRE} de tus ${K.FENETRE} últimas respuestas correctas. Llevas ${K.etatLecon(p, l.id).justes}.`)),
      h('section', { class: 'page' }, h('div', { class: 'tables' }, l.tableaux.map((table) => h('table', {},
        h('caption', {}, h('b', {}, table.verbe), ` · ${table.es}`),
        h('tbody', {}, table.pt.map((pt, i) => h('tr', {}, h('td', { class: 'learned', lang: 'pt' }, form(pt)), h('td', { class: 'quiet' }, form(table.esFormes[i])))))))),
      h('p', { class: 'quiet small' }, 'Filas: eu · você / ele / ela / a gente · nós · vocês / eles / elas'))));
  }

  function practice(nb, questions) {
    nb.startSession(questions.map((q) => ({
      prepare: async () => ({
        title: q.titre, sentence: q.phrase, word: Til.findWord(q.phrase, q.reponse, 'pt'), answer: q.reponse, strict: true,
        clue: q.verbe, clueLang: 'pt', clueSub: q.es, help: q.aide, keys: KEYS,
      }),
      grade: ({ right, hints }) => {
        nb.state.verbs = K.noter(progress(nb), q, right && hints < 2);
        chrome.storage.local.set({ verbs: nb.state.verbs });
        return K.avancement(nb.state.verbs, q.lecon);
      },
      after: () => h('table', {}, h('caption', {}, nb.inTarget(q.verbe), ` · ${q.es}`),
        h('tbody', {}, q.tableau.map((row) => h('tr', { class: row.cible ? 'target' : null }, h('td', { class: 'quiet' }, row.personne), h('td', { class: 'learned' }, row.forme))))),
    })));
  }

  globalThis.VerbCourse = { available, home };
})();
