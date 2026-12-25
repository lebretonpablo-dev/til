// Tests du moteur de conjugaison : node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const K = require(path.join(__dirname, '..', 'src', 'conjugation-pt.js'));

// Formes de référence (grammaire du portugais du Brésil), vérifiées une à une.
const REFERENCE = {
  falar: { pres: 'falo falam', perf: 'falei falou falamos falaram', imp: 'falava falávamos', cond: 'falaria falaríamos', subj: 'fale falemos falem', subjImp: 'falasse falássemos falassem', subjFut: 'falar falarmos falarem', ger: 'estou falando', fut: 'vou falar' },
  comer: { pres: 'como come comemos comem', perf: 'comi comeu comeram', imp: 'comia comíamos', subj: 'coma comamos', subjImp: 'comesse comêssemos', subjFut: 'comer comermos comerem' },
  abrir: { pres: 'abro abre abrimos abrem', perf: 'abri abriu abriram', imp: 'abria abríamos', subj: 'abra abram', subjImp: 'abrisse abríssemos' },
  ficar: { perf: 'fiquei ficou', subj: 'fique fiquemos' },
  chegar: { perf: 'cheguei chegou', subj: 'chegue cheguem' },
  'começar': { pres: 'começo começa', perf: 'comecei começou', subj: 'comece comecemos' },
  conhecer: { pres: 'conheço conhece', perf: 'conheci conheceu', subj: 'conheça conheçamos' },
  ser: { pres: 'sou é somos são', perf: 'fui foi fomos foram', imp: 'era éramos eram', subj: 'seja sejamos', subjImp: 'fosse fôssemos', subjFut: 'for formos forem', cond: 'seria' },
  estar: { pres: 'estou está estamos estão', perf: 'estive esteve estivemos estiveram', imp: 'estava', subj: 'esteja', subjImp: 'estivesse estivéssemos', subjFut: 'estiver' },
  ter: { pres: 'tenho tem temos têm', perf: 'tive teve tivemos tiveram', imp: 'tinha tínhamos', subj: 'tenha tenhamos', subjImp: 'tivesse tivéssemos', subjFut: 'tiver tiverem', cond: 'teria' },
  ir: { pres: 'vou vai vamos vão', perf: 'fui foi fomos foram', imp: 'ia íamos iam', subj: 'vá vamos vão', subjFut: 'for', ger: 'estou indo', cond: 'iria' },
  vir: { pres: 'venho vem vimos vêm', perf: 'vim veio viemos vieram', imp: 'vinha vínhamos', subj: 'venha', subjImp: 'viesse viéssemos', subjFut: 'vier viermos vierem', ger: 'estou vindo' },
  fazer: { pres: 'faço faz fazemos fazem', perf: 'fiz fez fizemos fizeram', imp: 'fazia', cond: 'faria faríamos', subj: 'faça façamos', subjImp: 'fizesse fizéssemos', subjFut: 'fizer fizermos fizerem' },
  poder: { pres: 'posso pode podemos podem', perf: 'pude pôde pudemos puderam', subj: 'possa', subjImp: 'pudesse pudéssemos', subjFut: 'puder' },
  querer: { pres: 'quero quer queremos querem', perf: 'quis quisemos quiseram', subj: 'queira queiramos', subjImp: 'quisesse quiséssemos', subjFut: 'quiser' },
  dizer: { pres: 'digo diz dizemos dizem', perf: 'disse dissemos disseram', cond: 'diria', subj: 'diga', subjImp: 'dissesse disséssemos', subjFut: 'disser' },
  ver: { pres: 'vejo vê vemos veem', perf: 'vi viu vimos viram', imp: 'via víamos', subj: 'veja', subjImp: 'visse víssemos', subjFut: 'vir virmos virem', ger: 'estou vendo' },
  dar: { pres: 'dou dá damos dão', perf: 'dei deu demos deram', imp: 'dava', subj: 'dê demos deem', subjImp: 'desse déssemos', subjFut: 'der derem' },
  saber: { pres: 'sei sabe sabemos sabem', perf: 'soube soubemos souberam', subj: 'saiba saibamos', subjImp: 'soubesse soubéssemos', subjFut: 'souber' },
  trazer: { pres: 'trago traz trazemos trazem', perf: 'trouxe trouxemos trouxeram', cond: 'traria', subj: 'traga', subjFut: 'trouxer' },
  'pôr': { pres: 'ponho põe pomos põem', perf: 'pus pôs pusemos puseram', imp: 'punha púnhamos', ger: 'estou pondo', cond: 'poria', subj: 'ponha', subjImp: 'pusesse puséssemos', subjFut: 'puser', fut: 'vou pôr' },
  ler: { pres: 'leio lê lemos leem', perf: 'li leu lemos leram', imp: 'lia', subj: 'leia leiamos', subjImp: 'lesse lêssemos', subjFut: 'ler' },
  ouvir: { pres: 'ouço ouve ouvimos ouvem', perf: 'ouvi ouviu', subj: 'ouça' },
  pedir: { pres: 'peço pede pedimos pedem', subj: 'peça' },
  dormir: { pres: 'durmo dorme dormimos dormem', subj: 'durma' },
  perder: { pres: 'perco perde', subj: 'perca percamos', perf: 'perdi perdeu' },
  sair: { pres: 'saio sai saímos saem', perf: 'saí saiu saímos saíram', imp: 'saía saíamos', subj: 'saia saiamos', subjImp: 'saísse saíssemos', subjFut: 'sair sairmos saírem', ger: 'estou saindo' },
};

test('conjugaison : chaque forme de référence est produite par le moteur', () => {
  for (const [verbe, temps] of Object.entries(REFERENCE)) {
    for (const [t, attendues] of Object.entries(temps)) {
      const formes = K.conjuguer(verbe, t);
      assert.equal(formes.length, 4, `${verbe} ${t}`);
      const liste = t === 'ger' || t === 'fut' ? [attendues] : attendues.split(' ');
      for (const forme of liste) assert.ok(formes.includes(forme), `${verbe} / ${t} : « ${forme} » absent de ${formes.join(', ')}`);
    }
  }
});

test('conjugaison : ordre des personnes (eu, ele/você/a gente, nós, eles/vocês)', () => {
  assert.deepEqual(K.conjuguer('falar', 'pres'), ['falo', 'fala', 'falamos', 'falam']);
  assert.deepEqual(K.conjuguer('fazer', 'perf'), ['fiz', 'fez', 'fizemos', 'fizeram']);
  assert.deepEqual(K.conjuguer('sair', 'subjFut'), ['sair', 'sair', 'sairmos', 'saírem']);
  assert.throws(() => K.conjuguer('falar', 'nimporte'));
});

test('conjugaison : un verbe du carnet n’est proposé que si ses formes confirment le moteur', () => {
  // Régulier : les formes trouvées par le dictionnaire contiennent toutes celles du moteur.
  const formesDe = (v) => ['pres', 'perf', 'imp'].flatMap((t) => K.conjuguer(v, t));
  assert.equal(K.verbeFiable('machucar', formesDe('machucar')), true);
  assert.equal(K.verbeFiable('machucar', []), false, 'formes inconnues : pas de risque');
  // « passear » : le moteur ferait « passeo », la vraie forme est « passeio ».
  assert.equal(K.verbeFiable('passear', ['passeio', 'passeia', 'passeamos', 'passeiam', 'passeei', 'passeou', 'passeava', 'passeavam', 'passeávamos', 'passearam']), false);
  // Radical qui change (sentir : sinto) : jamais, même avec des formes.
  assert.equal(K.verbeFiable('sentir', formesDe('sentir')), false);
  assert.equal(K.verbeFiable('fazer', []), true, 'irrégulier connu');
  assert.equal(K.verbeFiable('trabalhar', []), true, 'régulier sûr');
  assert.equal(K.verbeFiable('casa', ['casa']), false, 'pas un infinitif');
});

test('conjugaison : leçons — progression ouverte une par une, maîtrise à 12 justes dont 8 sur les 10 dernières', () => {
  let p = K.progresVide();
  assert.equal(K.leconEnCours(p).id, 'pres-reg');
  assert.equal(K.estOuverte(p, 'pres-reg'), true);
  assert.equal(K.estOuverte(p, 'pres-irr'), false);
  const q = { lecon: 'pres-reg', verbe: 'falar', personne: 0 };
  for (let i = 0; i < 11; i++) p = K.noter(p, q, true);
  assert.equal(K.estMaitrisee(p, 'pres-reg'), false, '11 justes : pas encore');
  assert.equal(K.avancement(p, 'pres-reg'), 4);
  p = K.noter(p, q, false);
  assert.equal(p.erreurs['pres-reg|falar|0'], 1);
  p = K.noter(p, q, true);
  assert.equal(K.estMaitrisee(p, 'pres-reg'), true, '12 justes, 9 sur les 10 dernières');
  assert.equal(p.erreurs['pres-reg|falar|0'], undefined, 'erreur effacée par une bonne réponse');
  assert.equal(K.avancement(p, 'pres-reg'), 5);
  assert.equal(K.estOuverte(p, 'pres-irr'), true);
  assert.equal(K.leconEnCours(p).id, 'pres-irr');
  // Trop d'erreurs récentes : pas de maîtrise même avec beaucoup de justes.
  let r = K.progresVide();
  for (let i = 0; i < 20; i++) r = K.noter(r, { lecon: 'fut', verbe: 'falar', personne: 1 }, i % 3 !== 0);
  assert.equal(K.estMaitrisee(r, 'fut'), false);
});

test('conjugaison : défi en contexte limité aux temps entièrement maîtrisés', () => {
  const maitrise = (ids) => ({ lecons: Object.fromEntries(ids.map((id) => [id, { vues: 20, justes: 20, recentes: [], maitrise: true }])), erreurs: {} });
  assert.deepEqual(K.tempsDuDefi(K.progresVide()), []);
  assert.deepEqual(K.tempsDuDefi(maitrise(['pres-reg'])), [], 'le présent irrégulier manque');
  assert.deepEqual(K.tempsDuDefi(maitrise(['pres-reg', 'pres-irr', 'fut'])), ['pres', 'fut']);
  assert.deepEqual(K.tempsDuDefi(maitrise(['pres-reg', 'pres-irr', 'fut', 'perf-reg', 'perf-irr', 'imp'])).sort(), ['fut', 'imp', 'perf', 'pres']);
});

test('conjugaison : questions — phrase, réponse, sujet et verbe cohérents ; modèle affiché au début seulement', () => {
  const lecon = K.LECONS.find((l) => l.id === 'perf-reg');
  for (let i = 0; i < 200; i++) {
    const q = K.fabriquerQuestion(lecon);
    assert.equal(q.reponse, K.conjuguer(q.verbe, 'perf')[q.personne]);
    assert.ok(q.phrase.includes(q.reponse) && q.phrase.startsWith('Ontem '), q.phrase);
    assert.ok(q.phrase.includes(` ${q.sujet} `), q.phrase);
    assert.ok(!K.IRREGULIERS[q.verbe], `pas d'irrégulier dans la leçon des réguliers : ${q.verbe}`);
    assert.equal(q.tableau.filter((l) => l.cible).length, 1);
  }
  // Le sujet en tête de phrase prend une majuscule.
  const pres = K.LECONS.find((l) => l.id === 'pres-reg');
  assert.match(K.fabriquerQuestion(pres, { alea: () => 0 }).phrase, /^Eu \S+ todo dia\.$/);
  // Leçon neuve : 4 questions guidées (terminaisons du groupe du verbe), puis plus rien.
  const seance = K.seanceLecon('perf-reg', K.progresVide());
  assert.deepEqual(seance.map((q) => q.guide), [true, true, true, true, false, false, false, false, false, false]);
  assert.match(seance[0].aide, /^-(ar|er|ir): -/);
  assert.equal(seance[5].aide, '');
  const avancee = { lecons: { 'perf-reg': { vues: 30, justes: 25, recentes: [], maitrise: false } }, erreurs: {} };
  assert.ok(K.seanceLecon('perf-reg', avancee).every((q) => !q.guide));
  assert.deepEqual(K.seanceLecon('inconnue', K.progresVide()), []);
});

test('conjugaison : les verbes du carnet passent en priorité ; les irréguliers ne vont que dans leurs leçons', () => {
  const formesDe = (v) => ['pres', 'perf', 'imp'].flatMap((t) => K.conjuguer(v, t));
  const carnet = [{ motPT: 'machucar', traductionES: 'lastimar', formes: formesDe('machucar') }, { motPT: 'sentir', traductionES: 'sentir', formes: formesDe('sentir') }];
  const reguliers = K.verbesDeLaLecon(K.LECONS.find((l) => l.id === 'pres-reg'), carnet);
  assert.equal(reguliers[0].inf, 'machucar');
  assert.ok(reguliers[0].sien);
  assert.ok(!reguliers.some((v) => v.inf === 'sentir'), '« sentir » (sinto) n\'est jamais proposé');
  const passeIrr = K.verbesDeLaLecon(K.LECONS.find((l) => l.id === 'perf-irr'));
  assert.ok(passeIrr.every((v) => K.IRREGULIERS[v.inf].perf), 'seulement les passés vraiment irréguliers');
  assert.ok(!passeIrr.some((v) => v.inf === 'ler'));
  assert.ok(!K.verbesDeLaLecon(K.LECONS.find((l) => l.id === 'fut')).some((v) => v.inf === 'ir'), 'pas de « vou ir »');
  assert.ok(!K.verbesDeLaLecon(K.LECONS.find((l) => l.id === 'ger')).some((v) => v.inf === 'estar'), 'pas de « estou estando »');
  // Sur beaucoup de tirages, le verbe du carnet sort nettement plus souvent qu'un verbe quelconque.
  const lecon = K.LECONS.find((l) => l.id === 'pres-reg');
  const sorties = Array.from({ length: 2000 }, () => K.fabriquerQuestion(lecon, { verbesCarnet: carnet }).verbe);
  assert.ok(sorties.filter((v) => v === 'machucar').length > sorties.filter((v) => v === 'falar').length * 2);
});

test('conjugaison : révision mixte — seulement les leçons maîtrisées, les plus anciennes plus souvent', () => {
  assert.deepEqual(K.seanceMixte(K.progresVide()), []);
  const maintenant = Date.now();
  const p = { lecons: {
    'pres-reg': { vues: 20, justes: 20, recentes: [], maitrise: true, derniere: maintenant - 9 * 86400000 },
    'pres-irr': { vues: 20, justes: 20, recentes: [], maitrise: true, derniere: maintenant },
    fut: { vues: 3, justes: 3, recentes: [], maitrise: false },
  }, erreurs: {} };
  const questions = Array.from({ length: 50 }, () => K.seanceMixte(p, { nombre: 10, maintenant })).flat();
  assert.ok(questions.every((q) => q.lecon === 'pres-reg' || q.lecon === 'pres-irr'));
  assert.ok(questions.filter((q) => q.lecon === 'pres-reg').length > questions.filter((q) => q.lecon === 'pres-irr').length * 2);
});

test('conjugaison : chaque leçon a son contenu, ses tableaux cohérents avec le moteur et un cadre de phrase', () => {
  const ids = new Set();
  for (const lecon of K.LECONS) {
    assert.ok(!ids.has(lecon.id)); ids.add(lecon.id);
    assert.ok(lecon.titre && lecon.resume && lecon.regles.length >= 3 && lecon.pistas, lecon.id);
    assert.ok(lecon.cadre.pt('eu').includes('____') && lecon.cadre.es, lecon.id);
    assert.ok(K.verbesDeLaLecon(lecon).length >= 10, `${lecon.id} : assez de verbes`);
    for (const tableau of lecon.tableaux) {
      assert.equal(tableau.pt.length, 4); assert.equal(tableau.esFormes.length, 4);
      // Les tableaux affichés disent la même chose que le moteur (pour les verbes simples).
      const verbe = tableau.verbe.split(' / ')[0];
      const formes = K.conjuguer(verbe, lecon.temps);
      assert.deepEqual(tableau.pt.map((f) => f.replace('|', '')), formes, `${lecon.id} / ${tableau.verbe}`);
    }
  }
});

test('conjugaison : aide des irréguliers — les trois autres formes tant que le verbe n’a jamais été trouvé', () => {
  assert.equal(K.estRegulierA('falar', 'perf'), true);
  assert.equal(K.estRegulierA('fazer', 'perf'), false);
  assert.equal(K.estRegulierA('fazer', 'imp'), true, 'fazia est régulier');
  assert.equal(K.estRegulierA('ser', 'imp'), false, 'era');
  assert.equal(K.estRegulierA('fazer', 'subjFut'), false, 'fizer vient du passé irrégulier');
  assert.equal(K.estRegulierA('pôr', 'pres'), false);
  assert.equal(K.modeleDesTerminaisons('assistir', 'pres'), '-ir: -o · -e · -imos · -em');
  assert.equal(K.modeleDesTerminaisons('falar', 'perf'), '-ar: -ei · -ou · -amos · -aram');
  const lecon = K.LECONS.find((l) => l.id === 'perf-irr');
  let p = { lecons: { 'perf-irr': { vues: 50, justes: 40, recentes: [], maitrise: false } }, erreurs: {}, connus: {} };
  const q = K.fabriquerQuestion(lecon, { progres: p });
  assert.ok(q.guide, 'verbe jamais trouvé : aide, même en fin de leçon');
  const formes = K.conjuguer(q.verbe, 'perf');
  assert.equal(q.aide, `${q.verbe}: ${formes.map((f, i) => (i === q.personne ? '____' : f)).join(' · ')}`);
  assert.ok(!q.aide.includes(q.reponse) || formes.filter((f) => f === q.reponse).length > 1, 'la réponse n\'est pas donnée');
  p = K.noter(p, q, true);
  assert.deepEqual(p.connus['perf-irr'], [q.verbe]);
  for (let i = 0; i < 100; i++) {
    const r = K.fabriquerQuestion(lecon, { progres: p });
    if (r.verbe === q.verbe) assert.equal(r.aide, '', 'déjà trouvé une fois : plus d\'aide');
  }
});
