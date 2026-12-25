/* ==========================================================================
 * conjugaison.js — le parcours de conjugaison (onglet « Verbos »).
 *
 * Toutes les formes sont calculées ici, sans IA : un débutant doit pouvoir se fier
 * à 100 % à la réponse attendue. Le portugais du Brésil n'en demande que quatre par
 * temps : eu / você-ele-ela-a gente / nós / vocês-eles-elas (« tu » et « vós » sont
 * quasi absents à l'oral).
 *
 * Pédagogie (pour un hispanophone qui part de zéro) :
 *   - une leçon courte et explicite par temps, comparée à l'espagnol (le transfert
 *     fait l'essentiel du travail : falou = habló) ;
 *   - un temps à la fois, d'abord avec le modèle des terminaisons sous les yeux, puis sans ;
 *   - la leçon suivante s'ouvre quand la précédente est maîtrisée ;
 *   - les temps maîtrisés reviennent ensuite mélangés (révision mixte), et le défi
 *     « en contexte » (deviner le temps d'après la phrase) n'utilise qu'eux.
 * ========================================================================== */
(function (racine) {
  'use strict';

  // ------------------------------------------------------------------
  // Personnes
  // ------------------------------------------------------------------
  /** Les 4 formes, dans cet ordre partout : eu, ele (você, a gente…), nós, eles (vocês…). */
  const PERSONNES = ['eu', 'ele', 'nos', 'eles'];
  const SUJETS = [
    { sujet: 'eu', personne: 0, poids: 3 },
    { sujet: 'você', personne: 1, poids: 2 },
    { sujet: 'ele', personne: 1, poids: 1 },
    { sujet: 'ela', personne: 1, poids: 1 },
    { sujet: 'a gente', personne: 1, poids: 2 },
    { sujet: 'nós', personne: 2, poids: 1 },
    { sujet: 'vocês', personne: 3, poids: 1 },
    { sujet: 'eles', personne: 3, poids: 1 },
    { sujet: 'elas', personne: 3, poids: 1 },
  ];
  const LIBELLES_PERSONNES = ['eu', 'você / ele / ela / a gente', 'nós', 'vocês / eles / elas'];

  // ------------------------------------------------------------------
  // Les irréguliers de tous les jours (formes vérifiées une à une)
  // ------------------------------------------------------------------
  // pres / perf / imp : formes données ; subj : subjonctif présent quand il ne se déduit pas de « eu » ;
  // fort : passé « fort » (estive, fiz…) -> « nós » de l'imparfait du subjonctif en -éssemos.
  const IRREGULIERS = {
    ser: { es: 'ser', pres: ['sou', 'é', 'somos', 'são'], perf: ['fui', 'foi', 'fomos', 'foram'], imp: ['era', 'era', 'éramos', 'eram'], subj: ['seja', 'seja', 'sejamos', 'sejam'] },
    estar: { es: 'estar', pres: ['estou', 'está', 'estamos', 'estão'], perf: ['estive', 'esteve', 'estivemos', 'estiveram'], subj: ['esteja', 'esteja', 'estejamos', 'estejam'], fort: true },
    ter: { es: 'tener', pres: ['tenho', 'tem', 'temos', 'têm'], perf: ['tive', 'teve', 'tivemos', 'tiveram'], imp: ['tinha', 'tinha', 'tínhamos', 'tinham'], fort: true },
    ir: { es: 'ir', pres: ['vou', 'vai', 'vamos', 'vão'], perf: ['fui', 'foi', 'fomos', 'foram'], subj: ['vá', 'vá', 'vamos', 'vão'] },
    vir: { es: 'venir', pres: ['venho', 'vem', 'vimos', 'vêm'], perf: ['vim', 'veio', 'viemos', 'vieram'], imp: ['vinha', 'vinha', 'vínhamos', 'vinham'], fort: true },
    fazer: { es: 'hacer', pres: ['faço', 'faz', 'fazemos', 'fazem'], perf: ['fiz', 'fez', 'fizemos', 'fizeram'], cond: 'far', fort: true },
    poder: { es: 'poder', pres: ['posso', 'pode', 'podemos', 'podem'], perf: ['pude', 'pôde', 'pudemos', 'puderam'], fort: true },
    querer: { es: 'querer', pres: ['quero', 'quer', 'queremos', 'querem'], perf: ['quis', 'quis', 'quisemos', 'quiseram'], subj: ['queira', 'queira', 'queiramos', 'queiram'], fort: true },
    dizer: { es: 'decir', pres: ['digo', 'diz', 'dizemos', 'dizem'], perf: ['disse', 'disse', 'dissemos', 'disseram'], cond: 'dir', fort: true },
    ver: { es: 'ver', pres: ['vejo', 'vê', 'vemos', 'veem'], perf: ['vi', 'viu', 'vimos', 'viram'] },
    dar: { es: 'dar', pres: ['dou', 'dá', 'damos', 'dão'], perf: ['dei', 'deu', 'demos', 'deram'], subj: ['dê', 'dê', 'demos', 'deem'], fort: true },
    saber: { es: 'saber', pres: ['sei', 'sabe', 'sabemos', 'sabem'], perf: ['soube', 'soube', 'soubemos', 'souberam'], subj: ['saiba', 'saiba', 'saibamos', 'saibam'], fort: true },
    trazer: { es: 'traer', pres: ['trago', 'traz', 'trazemos', 'trazem'], perf: ['trouxe', 'trouxe', 'trouxemos', 'trouxeram'], cond: 'trar', fort: true },
    'pôr': { es: 'poner', pres: ['ponho', 'põe', 'pomos', 'põem'], perf: ['pus', 'pôs', 'pusemos', 'puseram'], imp: ['punha', 'punha', 'púnhamos', 'punham'], cond: 'por', gerondif: 'pondo', fort: true },
    ler: { es: 'leer', pres: ['leio', 'lê', 'lemos', 'leem'] },
    ouvir: { es: 'oír', pres: ['ouço', 'ouve', 'ouvimos', 'ouvem'] },
    pedir: { es: 'pedir', pres: ['peço', 'pede', 'pedimos', 'pedem'] },
    dormir: { es: 'dormir', pres: ['durmo', 'dorme', 'dormimos', 'dormem'] },
    perder: { es: 'perder', pres: ['perco', 'perde', 'perdemos', 'perdem'] },
    sair: { es: 'salir', pres: ['saio', 'sai', 'saímos', 'saem'], perf: ['saí', 'saiu', 'saímos', 'saíram'], imp: ['saía', 'saía', 'saíamos', 'saíam'] },
  };

  /** Verbes réguliers fréquents, sûrs pour les exercices (aucune irrégularité cachée). */
  const REGULIERS = {
    falar: 'hablar', comer: 'comer', abrir: 'abrir', trabalhar: 'trabajar', morar: 'vivir (residir)', chegar: 'llegar',
    ficar: 'quedarse', 'começar': 'empezar', estudar: 'estudiar', comprar: 'comprar', ajudar: 'ayudar', andar: 'caminar',
    beber: 'beber', vender: 'vender', aprender: 'aprender', correr: 'correr', viver: 'vivir', partir: 'partir',
    assistir: 'ver (la tele), asistir', decidir: 'decidir', conhecer: 'conocer', esquecer: 'olvidar', escrever: 'escribir',
    receber: 'recibir', entender: 'entender', responder: 'responder', precisar: 'necesitar', pensar: 'pensar',
    olhar: 'mirar', chamar: 'llamar', jogar: 'jugar', tomar: 'tomar', deixar: 'dejar', lembrar: 'recordar',
    usar: 'usar', levar: 'llevar', pagar: 'pagar', ganhar: 'ganar', perguntar: 'preguntar', voltar: 'volver',
    encontrar: 'encontrar', mudar: 'cambiar', acabar: 'terminar', 'dançar': 'bailar', cantar: 'cantar',
    nadar: 'nadar', limpar: 'limpiar', cozinhar: 'cocinar', descansar: 'descansar', esperar: 'esperar',
  };

  // Verbes connus pour avoir une irrégularité que le moteur ne sait pas faire (radical qui change,
  // accents…) : jamais proposés en exercice, même s'ils sont dans le carnet.
  const NON_GERES = /(uir|air|ear|oiar)$|^(sentir|seguir|conseguir|preferir|vestir|servir|repetir|mentir|divertir|subir|fugir|sumir|tossir|cobrir|descobrir|engolir|dormir|odiar|mediar|ansiar|remediar|incendiar|caber|valer|haver|crer|requerer|prover|medir|polir|progredir|agredir|construir|destruir|atrair|cair|trair|passear|frear|compor|propor|supor|dispor|expor|impor|repor|convir|intervir|provir|manter|conter|deter|obter|reter|ater|desfazer|refazer|satisfazer|prever|rever|predizer|maldizer|bendizer|contradizer|perseguir|prosseguir|advertir|aderir|competir|conferir|digerir|ferir|ingerir|inserir|investir|refletir|sugerir|transferir|despir|frigir)$/;

  const OU = ['vou', 'vai', 'vamos', 'vão'];
  const ESTAR = ['estou', 'está', 'estamos', 'estão'];

  // ------------------------------------------------------------------
  // Le moteur
  // ------------------------------------------------------------------
  const nettoyer = (verbe) => String(verbe ?? '').trim().toLowerCase();
  const groupe = (inf) => (inf === 'pôr' ? 'er' : inf.slice(-2));
  const radical = (inf) => inf.slice(0, -2);

  /**
   * Radical + terminaison, avec les changements d'orthographe qui gardent le son :
   *   -ar devant e : c -> qu (fiquei), g -> gu (cheguei), ç -> c (comecei) ;
   *   -er/-ir devant a/o : c -> ç (conheço), g -> j (protejo), gu -> g (distingo).
   */
  function joindre(inf, rad, terminaison) {
    const g = groupe(inf);
    if (g === 'ar' && /^[eéê]/.test(terminaison)) {
      if (rad.endsWith('c')) return `${rad.slice(0, -1)}qu${terminaison}`;
      if (rad.endsWith('g')) return `${rad.slice(0, -1)}gu${terminaison}`;
      if (rad.endsWith('ç')) return `${rad.slice(0, -1)}c${terminaison}`;
    }
    if (g !== 'ar' && /^[aáoó]/.test(terminaison)) {
      if (rad.endsWith('gu')) return `${rad.slice(0, -2)}g${terminaison}`;
      if (rad.endsWith('c')) return `${rad.slice(0, -1)}ç${terminaison}`;
      if (rad.endsWith('g')) return `${rad.slice(0, -1)}j${terminaison}`;
    }
    return rad + terminaison;
  }

  const TERMINAISONS = {
    pres: { ar: ['o', 'a', 'amos', 'am'], er: ['o', 'e', 'emos', 'em'], ir: ['o', 'e', 'imos', 'em'] },
    perf: { ar: ['ei', 'ou', 'amos', 'aram'], er: ['i', 'eu', 'emos', 'eram'], ir: ['i', 'iu', 'imos', 'iram'] },
    imp: { ar: ['ava', 'ava', 'ávamos', 'avam'], er: ['ia', 'ia', 'íamos', 'iam'], ir: ['ia', 'ia', 'íamos', 'iam'] },
  };

  // Avec `regulier`, la table des irréguliers est ignorée : sert à savoir si un verbe est régulier à un temps.
  let ignorerIrreguliers = false;
  const irregulier = (inf) => (ignorerIrreguliers ? undefined : IRREGULIERS[inf]);

  function formesSimples(inf, temps) {
    const irr = irregulier(inf);
    if (irr?.[temps]) return [...irr[temps]];
    return TERMINAISONS[temps][groupe(inf)].map((t) => joindre(inf, radical(inf), t));
  }

  function gerondif(inf) {
    if (irregulier(inf)?.gerondif) return irregulier(inf).gerondif;
    return radical(inf) + { ar: 'ando', er: 'endo', ir: 'indo' }[groupe(inf)];
  }

  /** Base des subjonctifs imparfait et futur : la 3e personne du pluriel du passé, sans « -ram ». */
  const baseDuPasse = (inf) => formesSimples(inf, 'perf')[3].replace(/ram$/, '');

  function subjonctifPresent(inf) {
    const irr = irregulier(inf);
    if (irr?.subj) return [...irr.subj];
    // Se forme sur « eu » au présent : falo -> fale, faço -> faça, tenho -> tenha.
    const rad = formesSimples(inf, 'pres')[0].replace(/o$/, '');
    if (groupe(inf) === 'ar') return ['e', 'e', 'emos', 'em'].map((t) => joindre(inf, rad, t));
    return ['a', 'a', 'amos', 'am'].map((t) => rad + t);
  }

  function subjonctifImparfait(inf) {
    const base = baseDuPasse(inf);
    // « nós » porte l'accent : falássemos, comêssemos, abríssemos, fizéssemos, fôssemos.
    const accent = { a: 'á', i: 'í', o: 'ô', e: irregulier(inf)?.fort ? 'é' : 'ê' };
    const derniere = base.slice(-1);
    const nos = accent[derniere] ? base.slice(0, -1) + accent[derniere] : base;
    return [`${base}sse`, `${base}sse`, `${nos}ssemos`, `${base}ssem`];
  }

  function subjonctifFutur(inf) {
    const base = baseDuPasse(inf);
    // saí- : sair, sairmos, mais saírem.
    const sansAccent = /[aeiou]í$/.test(base) ? `${base.slice(0, -1)}i` : base;
    return [`${sansAccent}r`, `${sansAccent}r`, `${sansAccent}rmos`, `${base}rem`];
  }

  function conditionnel(inf) {
    const base = irregulier(inf)?.cond || inf;
    return ['ia', 'ia', 'íamos', 'iam'].map((t) => base + t);
  }

  /** Les 4 formes d'un verbe à un temps. */
  function conjuguer(verbe, temps, { regulier = false } = {}) {
    if (regulier) {
      ignorerIrreguliers = true;
      try { return conjuguer(verbe, temps); } finally { ignorerIrreguliers = false; }
    }
    const inf = nettoyer(verbe);
    if (inf === 'pôr' && ignorerIrreguliers) return ['', '', '', '']; // aucun modèle régulier pour « pôr »
    switch (temps) {
      case 'pres': case 'perf': case 'imp': return formesSimples(inf, temps);
      case 'fut': return OU.map((ir) => `${ir} ${inf}`);
      case 'ger': return ESTAR.map((estar) => `${estar} ${gerondif(inf)}`);
      case 'cond': return conditionnel(inf);
      case 'subj': return subjonctifPresent(inf);
      case 'subjImp': return subjonctifImparfait(inf);
      case 'subjFut': return subjonctifFutur(inf);
      default: throw new Error(`temps inconnu : ${temps}`);
    }
  }

  /** Le verbe suit-il le modèle régulier à ce temps ? (era, fiz, faça, faria : non) */
  function estRegulierA(verbe, temps) {
    const formes = conjuguer(verbe, temps);
    return conjuguer(verbe, temps, { regulier: true }).every((forme, i) => forme === formes[i]);
  }

  /** Terminaisons du groupe du verbe à ce temps, pour l'aide des premières questions. */
  function modeleDesTerminaisons(verbe, temps) {
    const inf = nettoyer(verbe);
    const g = groupe(inf);
    const liste = (t) => t.map((x) => `-${x}`).join(' · ');
    if (TERMINAISONS[temps]) return `-${g}: ${liste(TERMINAISONS[temps][g])}`;
    if (temps === 'subj') return g === 'ar' ? '-ar: -e · -e · -emos · -em (desde «eu»: falo → fale)' : `-${g}: -a · -a · -amos · -am (desde «eu»: como → coma)`;
    if (temps === 'cond') return 'infinitivo + -ia · -ia · -íamos · -iam';
    return '';
  }

  // ------------------------------------------------------------------
  // Quels verbes peut-on proposer en exercice ?
  // ------------------------------------------------------------------
  const estIrregulierConnu = (inf) => Object.prototype.hasOwnProperty.call(IRREGULIERS, nettoyer(inf));
  const estRegulierSur = (inf) => Object.prototype.hasOwnProperty.call(REGULIERS, nettoyer(inf));

  /**
   * Un verbe du carnet est accepté s'il est connu, ou si toutes les formes calculées par le
   * moteur figurent dans les formes que le dictionnaire lui a trouvées (« falou », « falava »…).
   * Sinon il a une irrégularité que le moteur ignore : on ne risque pas une fausse « bonne réponse ».
   */
  function verbeFiable(inf, formesConnues) {
    const v = nettoyer(inf);
    if (estIrregulierConnu(v) || estRegulierSur(v)) return true;
    if (!/^[a-zçãõáéíóúâêô]+(ar|er|ir)$/.test(v) || NON_GERES.test(v)) return false;
    const connues = new Set((formesConnues || []).map(nettoyer));
    if (connues.size < 10) return false;
    return ['pres', 'perf', 'imp'].every((temps) => conjuguer(v, temps).every((forme) => connues.has(forme)));
  }

  // ------------------------------------------------------------------
  // Les leçons (le contenu est en espagnol : c'est la langue de l'interface)
  // ------------------------------------------------------------------
  // Dans les tableaux, « | » sépare le radical de la terminaison à mettre en valeur.
  const LECONS = [
    {
      id: 'pres-reg', temps: 'pres', niveau: 1, verbes: 'reguliers',
      titre: 'Presente: verbos regulares',
      resume: 'Para hábitos y verdades generales, como en español.',
      regles: [
        'En Brasil casi nadie usa «tu» ni «vós». «Você», «ele», «ela» y «a gente» llevan la MISMA forma; «vocês», «eles» y «elas», otra. Con 4 formas te basta.',
        'Las terminaciones son casi las del español. La gran diferencia: «ellos / ustedes» termina en -m, no en -n (falam = hablan).',
        '«A gente» quiere decir «nosotros», pero se conjuga como «ele»: a gente fala = nosotros hablamos. Es lo más común al hablar.',
      ],
      pistas: 'todo dia, sempre, geralmente, nunca',
      tableaux: [
        { verbe: 'falar', es: 'hablar', pt: ['fal|o', 'fal|a', 'fal|amos', 'fal|am'], esFormes: ['habl|o', 'habl|a', 'habl|amos', 'habl|an'] },
        { verbe: 'comer', es: 'comer', pt: ['com|o', 'com|e', 'com|emos', 'com|em'], esFormes: ['com|o', 'com|e', 'com|emos', 'com|en'] },
        { verbe: 'abrir', es: 'abrir', pt: ['abr|o', 'abr|e', 'abr|imos', 'abr|em'], esFormes: ['abr|o', 'abr|e', 'abr|imos', 'abr|en'] },
      ],
      modele: '-o · -a/-e · -amos/-emos/-imos · -am/-em',
      cadre: { pt: (s) => `${s} ____ todo dia.`, es: 'todos los días' },
    },
    {
      id: 'pres-irr', temps: 'pres', niveau: 1, verbes: 'irreguliers',
      titre: 'Presente: los irregulares de todos los días',
      resume: 'Pocos verbos, pero salen en cada frase.',
      regles: [
        'ser, estar, ter, ir, fazer, poder, querer, dizer, ver, dar, saber, vir… Vale la pena saberlos de memoria.',
        'Muchos se parecen al español: sou / soy, vou / voy, dou / doy, faço / hago, digo / digo, posso / puedo.',
        '«Ter» es «tener» y también «haber»: tem muita gente aqui = hay mucha gente aquí.',
        'Las formas con tilde nasal suenan por la nariz: são (son), estão (están), vão (van), têm (tienen), vêm (vienen).',
      ],
      pistas: 'todo dia, sempre, geralmente, nunca',
      tableaux: [
        { verbe: 'ser', es: 'ser', pt: ['sou', 'é', 'somos', 'são'], esFormes: ['soy', 'es', 'somos', 'son'] },
        { verbe: 'estar', es: 'estar', pt: ['estou', 'está', 'estamos', 'estão'], esFormes: ['estoy', 'está', 'estamos', 'están'] },
        { verbe: 'ter', es: 'tener', pt: ['tenho', 'tem', 'temos', 'têm'], esFormes: ['tengo', 'tiene', 'tenemos', 'tienen'] },
        { verbe: 'ir', es: 'ir', pt: ['vou', 'vai', 'vamos', 'vão'], esFormes: ['voy', 'va', 'vamos', 'van'] },
        { verbe: 'fazer', es: 'hacer', pt: ['faço', 'faz', 'fazemos', 'fazem'], esFormes: ['hago', 'hace', 'hacemos', 'hacen'] },
        { verbe: 'poder', es: 'poder', pt: ['posso', 'pode', 'podemos', 'podem'], esFormes: ['puedo', 'puede', 'podemos', 'pueden'] },
      ],
      cadre: { pt: (s) => `${s} ____ todo dia.`, es: 'todos los días' },
    },
    {
      id: 'fut', temps: 'fut', niveau: 1, verbes: 'tous',
      exclus: ['ir'], // « vou ir » se dit, mais n'est pas correct : on dit « eu vou amanhã »
      titre: 'Futuro: ir + infinitivo',
      resume: 'La forma normal de hablar del futuro en Brasil.',
      regles: [
        '«Vou falar» = «voy a hablar». Solo conjugas «ir» (vou, vai, vamos, vão); el otro verbo queda en infinitivo.',
        'Sin «a»: vou comer, nunca «vou a comer».',
        'El futuro simple (falarei) existe, pero suena formal o escrito.',
      ],
      pistas: 'amanhã, semana que vem, no ano que vem, daqui a pouco',
      tableaux: [
        { verbe: 'falar', es: 'hablar', pt: ['vou| falar', 'vai| falar', 'vamos| falar', 'vão| falar'], esFormes: ['voy a| hablar', 'va a| hablar', 'vamos a| hablar', 'van a| hablar'] },
      ],
      modele: 'vou · vai · vamos · vão + infinitivo',
      cadre: { pt: (s) => `Amanhã ${s} ____.`, es: 'mañana' },
    },
    {
      id: 'perf-reg', temps: 'perf', niveau: 1, verbes: 'reguliers',
      titre: 'Pasado: pretérito perfeito (regulares)',
      resume: 'El pretérito del español (hablé, comí): una acción terminada.',
      regles: [
        '-ou corresponde a -ó (falou = habló); -eu / -iu, a -ió (comeu = comió, abriu = abrió).',
        '«Ellos» termina en -ram: falaram, comeram, abriram.',
        '«Nós» es igual que en presente (falamos): el contexto decide, como en español.',
        'Cambios de letra para conservar el sonido: ficar → fiquei, chegar → cheguei, começar → comecei.',
        'También sirve donde en España dirían «he hablado»: Hoje eu comi muito = Hoy comí mucho.',
      ],
      pistas: 'ontem, anteontem, semana passada, no ano passado, há dois dias',
      tableaux: [
        { verbe: 'falar', es: 'hablar', pt: ['fal|ei', 'fal|ou', 'fal|amos', 'fal|aram'], esFormes: ['habl|é', 'habl|ó', 'habl|amos', 'habl|aron'] },
        { verbe: 'comer', es: 'comer', pt: ['com|i', 'com|eu', 'com|emos', 'com|eram'], esFormes: ['com|í', 'com|ió', 'com|imos', 'com|ieron'] },
        { verbe: 'abrir', es: 'abrir', pt: ['abr|i', 'abr|iu', 'abr|imos', 'abr|iram'], esFormes: ['abr|í', 'abr|ió', 'abr|imos', 'abr|ieron'] },
      ],
      modele: '-ar: -ei · -ou · -amos · -aram   —   -er/-ir: -i · -eu/-iu · -emos/-imos · -eram/-iram',
      cadre: { pt: (s) => `Ontem ${s} ____.`, es: 'ayer' },
    },
    {
      id: 'perf-irr', temps: 'perf', niveau: 1, verbes: 'irreguliers',
      titre: 'Pasado: los irregulares',
      resume: 'Casi los mismos que en español, con la misma lógica.',
      regles: [
        '«Ser» e «ir» comparten el pasado, como en español: fui, foi, fomos, foram (fui, fue, fuimos, fueron).',
        'Raíz especial, igual que en español: tive (tuve), estive (estuve), pude (pude), fiz (hice), disse (dije), quis (quise), soube (supe), trouxe (traje), pus (puse), vim (vine).',
        '«Eu» y «ele» cambian de vocal: tive / teve, estive / esteve, fiz / fez, pude / pôde.',
        'dar: dei, deu (di, dio) — ver: vi, viu (vi, vio).',
      ],
      pistas: 'ontem, anteontem, semana passada, no ano passado, há dois dias',
      tableaux: [
        { verbe: 'ter', es: 'tener', pt: ['tive', 'teve', 'tivemos', 'tiveram'], esFormes: ['tuve', 'tuvo', 'tuvimos', 'tuvieron'] },
        { verbe: 'fazer', es: 'hacer', pt: ['fiz', 'fez', 'fizemos', 'fizeram'], esFormes: ['hice', 'hizo', 'hicimos', 'hicieron'] },
        { verbe: 'ser / ir', es: 'ser / ir', pt: ['fui', 'foi', 'fomos', 'foram'], esFormes: ['fui', 'fue', 'fuimos', 'fueron'] },
        { verbe: 'estar', es: 'estar', pt: ['estive', 'esteve', 'estivemos', 'estiveram'], esFormes: ['estuve', 'estuvo', 'estuvimos', 'estuvieron'] },
        { verbe: 'poder', es: 'poder', pt: ['pude', 'pôde', 'pudemos', 'puderam'], esFormes: ['pude', 'pudo', 'pudimos', 'pudieron'] },
        { verbe: 'dizer', es: 'decir', pt: ['disse', 'disse', 'dissemos', 'disseram'], esFormes: ['dije', 'dijo', 'dijimos', 'dijeron'] },
      ],
      cadre: { pt: (s) => `Ontem ${s} ____.`, es: 'ayer' },
    },
    {
      id: 'imp', temps: 'imp', niveau: 1, verbes: 'tous',
      titre: 'Pasado: pretérito imperfeito',
      resume: 'El imperfecto del español (hablaba, comía): hábitos y descripciones.',
      regles: [
        '-ava para -ar (falava = hablaba); -ia para -er / -ir (comia = comía, abria = abría).',
        '«Eu» y «ele» tienen la misma forma, como en español.',
        'Solo cuatro irregulares: era (ser), tinha (ter), vinha (vir), punha (pôr). Y «ir» hace ia, ia, íamos, iam (iba).',
      ],
      pistas: 'antigamente, quando eu era criança, naquela época, na minha infância',
      tableaux: [
        { verbe: 'falar', es: 'hablar', pt: ['fal|ava', 'fal|ava', 'fal|ávamos', 'fal|avam'], esFormes: ['habl|aba', 'habl|aba', 'habl|ábamos', 'habl|aban'] },
        { verbe: 'comer', es: 'comer', pt: ['com|ia', 'com|ia', 'com|íamos', 'com|iam'], esFormes: ['com|ía', 'com|ía', 'com|íamos', 'com|ían'] },
        { verbe: 'ser', es: 'ser', pt: ['era', 'era', 'éramos', 'eram'], esFormes: ['era', 'era', 'éramos', 'eran'] },
        { verbe: 'ter', es: 'tener', pt: ['tinha', 'tinha', 'tínhamos', 'tinham'], esFormes: ['tenía', 'tenía', 'teníamos', 'tenían'] },
      ],
      modele: '-ar: -ava · -ava · -ávamos · -avam   —   -er/-ir: -ia · -ia · -íamos · -iam',
      cadre: { pt: (s) => `Antigamente ${s} ____.`, es: 'antes, antiguamente' },
    },
    {
      id: 'ger', temps: 'ger', niveau: 1, verbes: 'tous',
      exclus: ['ser', 'estar', 'poder', 'saber'], // « estou estando » n'existe pas ; les autres sonnent faux seuls
      titre: 'Ahora mismo: estar + gerúndio',
      resume: 'Exactamente como «estoy hablando».',
      regles: [
        'estou falando = estoy hablando. Solo conjugas «estar».',
        'Gerúndio: -ando, -endo, -indo (falando, comendo, abrindo). Irregular: pôr → pondo.',
        'En Brasil se usa todavía más que en español. (En Portugal dicen «estou a falar»: no lo copies.)',
      ],
      pistas: 'agora, neste momento, agora mesmo',
      tableaux: [
        { verbe: 'falar', es: 'hablar', pt: ['estou fal|ando', 'está fal|ando', 'estamos fal|ando', 'estão fal|ando'], esFormes: ['estoy habl|ando', 'está habl|ando', 'estamos habl|ando', 'están habl|ando'] },
        { verbe: 'comer', es: 'comer', pt: ['estou com|endo', 'está com|endo', 'estamos com|endo', 'estão com|endo'], esFormes: ['estoy com|iendo', 'está com|iendo', 'estamos com|iendo', 'están com|iendo'] },
      ],
      modele: 'estou · está · estamos · estão + -ando / -endo / -indo',
      cadre: { pt: (s) => `Agora ${s} ____.`, es: 'ahora' },
    },
    {
      id: 'cond', temps: 'cond', niveau: 2, verbes: 'tous',
      titre: 'Condicional: futuro do pretérito',
      resume: 'Como «hablaría»: lo que pasaría.',
      regles: [
        'Infinitivo + -ia, como en español: falaria = hablaría, comeria = comería.',
        'Irregulares: faria (haría), diria (diría), traria (traería).',
        'Al hablar, muchos brasileños usan el imperfecto en su lugar: eu ia adorar = me encantaría.',
      ],
      pistas: 'com mais tempo…, no seu lugar…, se eu pudesse…',
      tableaux: [
        { verbe: 'falar', es: 'hablar', pt: ['falar|ia', 'falar|ia', 'falar|íamos', 'falar|iam'], esFormes: ['hablar|ía', 'hablar|ía', 'hablar|íamos', 'hablar|ían'] },
        { verbe: 'fazer', es: 'hacer', pt: ['far|ia', 'far|ia', 'far|íamos', 'far|iam'], esFormes: ['har|ía', 'har|ía', 'har|íamos', 'har|ían'] },
      ],
      modele: 'infinitivo + -ia · -ia · -íamos · -iam',
      cadre: { pt: (s) => `Com mais tempo, ${s} ____.`, es: 'con más tiempo' },
    },
    {
      id: 'subj', temps: 'subj', niveau: 2, verbes: 'tous',
      titre: 'Subjuntivo presente',
      resume: 'Casi como en español: Espero que você goste = Espero que te guste.',
      regles: [
        'Se forma desde «eu» del presente: falo → fale, como → coma, faço → faça, tenho → tenha (como hablo → hable, hago → haga).',
        '-ar toma -e; -er / -ir toman -a: al revés que en presente, igual que en español.',
        'Irregulares: seja (sea), esteja (esté), vá (vaya), dê (dé), saiba (sepa), queira (quiera).',
      ],
      pistas: 'tomara que, espero que, é importante que, talvez',
      tableaux: [
        { verbe: 'falar', es: 'hablar', pt: ['fal|e', 'fal|e', 'fal|emos', 'fal|em'], esFormes: ['habl|e', 'habl|e', 'habl|emos', 'habl|en'] },
        { verbe: 'comer', es: 'comer', pt: ['com|a', 'com|a', 'com|amos', 'com|am'], esFormes: ['com|a', 'com|a', 'com|amos', 'com|an'] },
        { verbe: 'ser', es: 'ser', pt: ['seja', 'seja', 'sejamos', 'sejam'], esFormes: ['sea', 'sea', 'seamos', 'sean'] },
      ],
      modele: '-ar: -e · -e · -emos · -em   —   -er/-ir: -a · -a · -amos · -am (desde «eu»)',
      cadre: { pt: (s) => `Tomara que ${s} ____.`, es: 'ojalá que' },
    },
    {
      id: 'subjFut', temps: 'subjFut', niveau: 2, verbes: 'tous',
      titre: 'Futuro de subjuntivo (no existe en español)',
      resume: 'La trampa número uno para un hispanohablante.',
      regles: [
        'Después de «quando», «se», «assim que», «enquanto»… hablando del futuro: Quando você chegar, me liga = Cuando llegues, llámame.',
        'Donde el español pone «cuando llegues» o «si llegas», el portugués pone «quando você chegar», «se você chegar».',
        'En los regulares se parece al infinitivo: falar, comer, abrir (+ -mos, -em).',
        'En los irregulares sale del pasado: fizeram → fizer, tiveram → tiver, foram → for, puderam → puder. Se eu puder, eu vou = Si puedo, voy.',
        'Lo oirás todo el tiempo: se Deus quiser, quando der, se você quiser.',
      ],
      pistas: 'quando, se, assim que, enquanto (hablando del futuro)',
      tableaux: [
        { verbe: 'falar', es: 'hablar', pt: ['falar', 'falar', 'falar|mos', 'falar|em'], esFormes: ['(cuando) hable', 'hable', 'hablemos', 'hablen'] },
        { verbe: 'fazer', es: 'hacer', pt: ['fizer', 'fizer', 'fizer|mos', 'fizer|em'], esFormes: ['(cuando) haga', 'haga', 'hagamos', 'hagan'] },
        { verbe: 'ser / ir', es: 'ser / ir', pt: ['for', 'for', 'for|mos', 'for|em'], esFormes: ['(cuando) sea / vaya', 'sea / vaya', 'seamos / vayamos', 'sean / vayan'] },
      ],
      modele: 'pasado en -ram sin -ram + -r · -r · -rmos · -rem (fizeram → fizer)',
      cadre: { pt: (s) => `Quando ${s} ____, me avisa.`, es: 'cuando…, avísame' },
    },
    {
      id: 'subjImp', temps: 'subjImp', niveau: 2, verbes: 'tous',
      titre: 'Subjuntivo imperfecto',
      resume: 'Como «si hablara / hablase».',
      regles: [
        'Se eu falasse = Si yo hablara. Se forma desde el pasado en -ram: falaram → falasse, fizeram → fizesse, foram → fosse.',
        'Va con el condicional: Se eu tivesse tempo, eu viajaria = Si tuviera tiempo, viajaría.',
        '«Nós» lleva tilde: falássemos, comêssemos, fizéssemos, fôssemos.',
      ],
      pistas: 'se (hipótesis), como se, caso',
      tableaux: [
        { verbe: 'falar', es: 'hablar', pt: ['fal|asse', 'fal|asse', 'fal|ássemos', 'fal|assem'], esFormes: ['habl|ara', 'habl|ara', 'habl|áramos', 'habl|aran'] },
        { verbe: 'ter', es: 'tener', pt: ['tiv|esse', 'tiv|esse', 'tiv|éssemos', 'tiv|essem'], esFormes: ['tuv|iera', 'tuv|iera', 'tuv|iéramos', 'tuv|ieran'] },
      ],
      modele: 'pasado en -ram sin -ram + -sse · -sse · -ssemos · -ssem',
      cadre: { pt: (s) => `Se ${s} ____, seria ótimo.`, es: 'si…, sería genial' },
    },
  ];

  /** Temps du défi « en contexte » (background.js, TEMPS) et leçons qui les enseignent. */
  const TEMPS_DU_DEFI = { pres: ['pres-reg', 'pres-irr'], perf: ['perf-reg', 'perf-irr'], imp: ['imp'], fut: ['fut'] };

  // ------------------------------------------------------------------
  // Progression
  // ------------------------------------------------------------------
  const MIN_JUSTES = 12;          // bonnes réponses avant de pouvoir maîtriser une leçon
  const FENETRE = 10;             // dernières réponses regardées
  const MIN_DANS_FENETRE = 8;     // dont au moins 8 justes
  const ETAPES_GUIDEES = 4;       // premières questions d'une leçon : le modèle reste affiché

  const progresVide = () => ({ lecons: {}, erreurs: {}, connus: {} });
  const etatLecon = (progres, id) => progres?.lecons?.[id] || { vues: 0, justes: 0, recentes: [], maitrise: false };

  function estMaitrisee(progres, id) {
    return Boolean(etatLecon(progres, id).maitrise);
  }

  /** Une leçon s'ouvre quand toutes les précédentes sont maîtrisées. */
  function estOuverte(progres, id) {
    const i = LECONS.findIndex((l) => l.id === id);
    return i >= 0 && LECONS.slice(0, i).every((l) => estMaitrisee(progres, l.id));
  }

  const leconEnCours = (progres) => LECONS.find((l) => !estMaitrisee(progres, l.id)) || null;

  /** Note une réponse. Retourne le nouvel état de la progression (copie). */
  function noter(progres, { lecon, verbe, personne }, juste, maintenant = Date.now()) {
    const p = JSON.parse(JSON.stringify(progres && typeof progres === 'object' ? progres : progresVide()));
    p.lecons ||= {};
    p.erreurs ||= {};
    p.connus ||= {};
    const e = { ...etatLecon(p, lecon) };
    e.vues += 1;
    if (juste) e.justes += 1;
    e.recentes = [...(e.recentes || []), juste ? 1 : 0].slice(-FENETRE);
    e.derniere = maintenant;
    const dansFenetre = e.recentes.reduce((a, b) => a + b, 0);
    if (!e.maitrise && e.justes >= MIN_JUSTES && e.recentes.length >= FENETRE && dansFenetre >= MIN_DANS_FENETRE) {
      e.maitrise = true;
      e.dateMaitrise = maintenant;
    }
    p.lecons[lecon] = e;
    // Verbes déjà trouvés au moins une fois dans cette leçon (l'aide des irréguliers s'efface pour eux).
    if (juste && !(p.connus[lecon] || []).includes(verbe)) p.connus[lecon] = [...(p.connus[lecon] || []), verbe];
    const cle = `${lecon}|${verbe}|${personne}`;
    if (juste) {
      if (p.erreurs[cle]) p.erreurs[cle] -= 1;
      if (!p.erreurs[cle]) delete p.erreurs[cle];
    } else {
      p.erreurs[cle] = (p.erreurs[cle] || 0) + 1;
    }
    return p;
  }

  /** Avancement d'une leçon, de 0 à 5 (les barres « Dominio »). */
  function avancement(progres, id) {
    const e = etatLecon(progres, id);
    if (e.maitrise) return 5;
    return Math.min(4, Math.floor((e.justes / MIN_JUSTES) * 5));
  }

  /** Temps utilisables par le défi en contexte : ceux dont toutes les leçons sont maîtrisées. */
  function tempsDuDefi(progres) {
    return Object.entries(TEMPS_DU_DEFI).filter(([, ids]) => ids.every((id) => estMaitrisee(progres, id))).map(([t]) => t);
  }

  // ------------------------------------------------------------------
  // Exercices
  // ------------------------------------------------------------------
  const auHasard = (liste, alea = Math.random) => liste[Math.floor(alea() * liste.length)];
  function auHasardPondere(liste, poids, alea = Math.random) {
    const total = liste.reduce((s, x) => s + poids(x), 0);
    let r = alea() * total;
    for (const x of liste) { r -= poids(x); if (r < 0) return x; }
    return liste[liste.length - 1];
  }
  const majuscule = (texte) => texte.charAt(0).toUpperCase() + texte.slice(1);

  /**
   * Verbes d'une leçon.
   *   verbesCarnet : [{ motPT, traductionES, formes }] — les verbes de l'utilisateur, prioritaires.
   */
  function verbesDeLaLecon(lecon, verbesCarnet = []) {
    const siens = verbesCarnet
      .filter((v) => verbeFiable(v.motPT, v.formes))
      .map((v) => ({ inf: nettoyer(v.motPT), es: v.traductionES || REGULIERS[nettoyer(v.motPT)] || IRREGULIERS[nettoyer(v.motPT)]?.es || '', sien: true }));
    const irreguliers = Object.entries(IRREGULIERS).map(([inf, d]) => ({ inf, es: d.es }));
    const reguliers = Object.entries(REGULIERS).map(([inf, es]) => ({ inf, es }));
    let liste;
    if (lecon.verbes === 'reguliers') liste = [...siens.filter((v) => !estIrregulierConnu(v.inf)), ...reguliers];
    else if (lecon.verbes === 'irreguliers') {
      // Passé irrégulier : seulement ceux dont le passé l'est vraiment.
      const passeIrregulier = lecon.temps === 'perf' ? (inf) => Boolean(IRREGULIERS[inf].perf) : () => true;
      liste = [...siens.filter((v) => estIrregulierConnu(v.inf)), ...irreguliers].filter((v) => passeIrregulier(v.inf));
    } else liste = [...siens, ...irreguliers, ...reguliers];
    const vus = new Set(lecon.exclus || []);
    return liste.filter((v) => !vus.has(v.inf) && vus.add(v.inf));
  }

  /**
   * Fabrique une question. Retourne
   *   { lecon, verbe, es, sujet, personne, reponse, phrase, cadreES, guide, modele, tableau }
   *   phrase : la phrase avec la forme attendue (le carnet la remplace par un trou).
   */
  function fabriquerQuestion(lecon, { verbesCarnet = [], progres = null, alea = Math.random, guide = false } = {}) {
    const verbes = verbesDeLaLecon(lecon, verbesCarnet);
    const erreurs = progres?.erreurs || {};
    const sujetChoisi = auHasardPondere(SUJETS, (s) => s.poids, alea);
    // Les verbes du carnet et ceux déjà ratés reviennent plus souvent.
    const verbe = auHasardPondere(verbes, (v) => 1 + (v.sien ? 2 : 0)
      + 3 * (erreurs[`${lecon.id}|${v.inf}|${sujetChoisi.personne}`] || 0), alea);
    const formes = conjuguer(verbe.inf, lecon.temps);
    const reponse = formes[sujetChoisi.personne];
    // Aide (« exemple guidé ») : un verbe irrégulier à ce temps jamais encore trouvé montre ses
    // trois autres formes ; sinon, en début de leçon, les terminaisons de son groupe.
    const irregulierIci = !estRegulierA(verbe.inf, lecon.temps);
    const dejaTrouve = (progres?.connus?.[lecon.id] || []).includes(verbe.inf);
    let aide = '';
    if (irregulierIci && !dejaTrouve) {
      aide = `${verbe.inf}: ${formes.map((forme, i) => (i === sujetChoisi.personne ? '____' : forme)).join(' · ')}`;
    } else if (guide) {
      aide = modeleDesTerminaisons(verbe.inf, lecon.temps) || lecon.modele || '';
    }
    const debut = lecon.cadre.pt('__S__').startsWith('__S__');
    const sujet = debut ? majuscule(sujetChoisi.sujet) : sujetChoisi.sujet;
    const phrase = lecon.cadre.pt(sujet).replace('____', reponse);
    return {
      lecon: lecon.id,
      temps: lecon.temps,
      titre: lecon.titre,
      verbe: verbe.inf,
      es: verbe.es,
      sujet: sujetChoisi.sujet,
      personne: sujetChoisi.personne,
      reponse,
      phrase,
      cadreES: lecon.cadre.es,
      guide: Boolean(aide),
      aide,
      modele: lecon.modele || '',
      tableau: formes.map((forme, i) => ({ personne: LIBELLES_PERSONNES[i], forme, cible: i === sujetChoisi.personne })),
    };
  }

  /** Questions d'une séance d'apprentissage : les premières sont guidées tant que la leçon est neuve. */
  function seanceLecon(leconId, progres, { verbesCarnet = [], nombre = 10, alea = Math.random } = {}) {
    const lecon = LECONS.find((l) => l.id === leconId);
    if (!lecon) return [];
    const dejaVues = etatLecon(progres, leconId).vues;
    return Array.from({ length: nombre }, (_, i) => fabriquerQuestion(lecon, {
      verbesCarnet, progres, alea, guide: dejaVues + i < ETAPES_GUIDEES,
    }));
  }

  /** Révision mixte : les leçons maîtrisées, mélangées (on apprend à choisir entre elles). */
  function seanceMixte(progres, { verbesCarnet = [], nombre = 10, alea = Math.random, maintenant = Date.now() } = {}) {
    const maitrisees = LECONS.filter((l) => estMaitrisee(progres, l.id));
    if (!maitrisees.length) return [];
    // Une leçon pas revue depuis longtemps revient plus souvent.
    const poids = (l) => 1 + Math.min(10, (maintenant - (etatLecon(progres, l.id).derniere || 0)) / 86400000);
    return Array.from({ length: nombre }, () => fabriquerQuestion(auHasardPondere(maitrisees, poids, alea), { verbesCarnet, progres, alea }));
  }

  const API = {
    PERSONNES, SUJETS, LIBELLES_PERSONNES, IRREGULIERS, REGULIERS, LECONS, TEMPS_DU_DEFI,
    MIN_JUSTES, FENETRE, MIN_DANS_FENETRE, ETAPES_GUIDEES,
    conjuguer, gerondif, verbeFiable, estRegulierA, modeleDesTerminaisons, verbesDeLaLecon, fabriquerQuestion, seanceLecon, seanceMixte,
    progresVide, etatLecon, estMaitrisee, estOuverte, leconEnCours, noter, avancement, tempsDuDefi,
    auHasard,
  };
  racine.Conjugaison = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
