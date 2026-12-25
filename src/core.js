// Shared helpers: text, spaced repetition, storage, translations of the interface, DOM.
// Loaded by the service worker, the YouTube script and the notebook, as the global `Til`.
(() => {
  const LANGUAGES = globalThis.TIL_LANGUAGES || require('./languages.js');
  const language = (code) => LANGUAGES.find((l) => l.code === code) || LANGUAGES[0];
  const DAY = 24 * 60 * 60 * 1000;
  const MASTERED = 5;      // level from which a word counts as known
  const RARE = 30;         // below this frequency (out of 100), we suggest dropping the word

  const DEFAULTS = {
    target: '', native: '',          // language being learned, own language
    ui: '',                          // language of the interface ('' = own language)
    provider: '', keys: {}, models: {}, // AI in use, one key per AI, model chosen by hand (otherwise automatic)
    backup: true,                    // when the AI fails, try the other keys
    show: 'hover', goal: 20,
    quokka: true, quokkaName: 'Koki',  // the character of the notebook
  };

  // ---------------------------------------------------------------- text
  const normalize = (s) => String(s ?? '').normalize('NFC').toLowerCase()
    .replace(/[‘’ʼ]/g, "'").replace(/[‐-―]/g, '-').replace(/\s+/g, ' ').trim();
  // Latin/Greek/Cyrillic accents, Arabic vowel signs, Hebrew points.
  const noAccents = (s) => normalize(s).normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0652\u0591-\u05c7]/g, '').normalize('NFC');
  const sameWord = (a, b) => normalize(a) === normalize(b);
  const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const cleanLine = (s) => String(s ?? '').replace(/>{2,}/g, ' ').replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim();

  /** Cuts a sentence into pieces that join back into it: { text, word } (word = '' for spaces and punctuation). */
  function tokenize(sentence, lang) {
    if (language(lang).noSpaces) {
      const segmenter = new Intl.Segmenter(lang, { granularity: 'word' });
      return [...segmenter.segment(String(sentence ?? ''))].map((s) => ({ text: s.segment, word: s.isWordLike ? s.segment : '' }));
    }
    return String(sentence ?? '').split(/(\s+)/).filter(Boolean)
      .map((text) => ({ text, word: text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}\p{M}]+$/gu, '') }));
  }

  /** Finds a whole word. Returns { start, end, text } or null. `nth`: 0 for the first occurrence. */
  function findWord(sentence, word, lang, nth = 0) {
    const w = String(word ?? '').trim();
    if (!sentence || !w) return null;
    const body = escapeRegex(w).replace(/\s+/g, '\\s+');
    const regex = language(lang).noSpaces
      ? new RegExp(body, 'giu')
      : new RegExp(`(?<![\\p{L}\\p{N}\\p{M}])${body}(?![\\p{L}\\p{N}\\p{M}])`, 'giu');
    const all = [...String(sentence).matchAll(regex)];
    const m = all[Math.min(nth, all.length - 1)];
    return m ? { start: m.index, end: m.index + m[0].length, text: m[0] } : null;
  }

  /**
   * Subtitles cut sentences anywhere. Rebuilds the whole sentence around a word from the
   * neighbouring lines, from one full stop to the next. Without punctuation, keeps the line.
   */
  function sentenceAround(lines, index, word, lang, nth = 0) {
    const line = lines[index]?.text || '';
    const target = findWord(line, word, lang, nth);
    if (!target) return line;
    const isSound = (s) => /^[[(♪（【]/.test(s) && /[\])♪）】]$/.test(s); // [Music]
    let first = index;
    let last = index;
    while (first > 0 && index - first < 2 && lines[first].start - lines[first - 1].end < 3 && !isSound(lines[first - 1].text)) first--;
    while (last < lines.length - 1 && last - index < 2 && lines[last + 1].start - lines[last].end < 3 && !isSound(lines[last + 1].text)) last++;

    const glue = language(lang).noSpaces ? '' : ' ';
    const before = lines.slice(first, index).map((l) => l.text + glue).join('');
    const all = before + lines.slice(index, last + 1).map((l) => l.text).join(glue);
    let start = before.length;
    let end = before.length + line.length;
    for (const m of all.matchAll(/[.!?…]+["»”')\]]*(?=\s|$)|[。！？؟।]+[」』”]*/g)) {
      if (m[0] === '.' && /(^|[\s(])(\p{L}|\p{L}{2,4}(?<=sr|dr|mr|ms|mrs|sra|etc|prof|st))$/iu.test(all.slice(0, m.index))) continue; // Dr. J.
      const edge = m.index + m[0].length;
      if (edge <= before.length + target.start) start = edge;
      else if (m.index >= before.length + target.end) { end = edge; break; }
    }
    const sentence = all.slice(start, end).trim();
    const tooLong = sentence.length > 170;
    const tooShort = tokenize(sentence, lang).filter((t) => t.word).length < 2;
    return tooLong || tooShort || !findWord(sentence, word, lang) ? line : sentence;
  }

  function distance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row = next;
    }
    return row[b.length];
  }
  const difference = (a, b) => distance(a, b) / Math.max(a.length, b.length, 1);

  /** 'exact' | 'accents' | 'typo' (one letter, long words only) | 'wrong' | 'empty' */
  function checkAnswer(typed, expected, { strict = false } = {}) {
    const a = normalize(typed);
    const b = normalize(expected);
    if (!a) return 'empty';
    if (a === b) return 'exact';
    if (noAccents(a) === noAccents(b)) return 'accents';
    if (!strict && b.length >= 6 && distance(noAccents(a), noAccents(b)) <= 1) return 'typo';
    return 'wrong';
  }

  // ---------------------------------------------------------------- cards
  const isDue = (card, now = Date.now()) => !card.due || card.due <= now;
  const isMastered = (card) => (card.level || 0) >= MASTERED;
  const rareWords = (cards) => cards.filter((c) => Number.isFinite(c.frequency) && c.frequency < RARE && !c.keep && !isMastered(c))
    .sort((a, b) => a.frequency - b.frequency);
  const formsOf = (card) => [card.word, card.seen, ...(card.forms || [])].filter(Boolean).map(normalize);

  /** The card for a word under the mouse: same base form first, then any of its forms (but not a homograph of another kind). */
  function findCard(cards, { lemma, seen, pos }) {
    return cards.find((c) => sameWord(c.word, lemma))
      || cards.find((c) => (!c.pos || !pos || c.pos === pos) && formsOf(c).some((f) => f === normalize(lemma) || f === normalize(seen)))
      || null;
  }

  // ---------------------------------------------------------------- spaced repetition (FSRS-4.5)
  const GRADE = { AGAIN: 1, HARD: 2, GOOD: 3 };
  const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  const firstDifficulty = (grade) => clamp(W[4] - (grade - 3) * W[5], 1, 10);
  const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

  /**
   * New scheduling fields of a card after a review (the card itself is not changed).
   *   firstTime : the word was visible a moment ago, so ask again tomorrow
   *   step      : 1 = level up, 0 = level unchanged (several hints), -1 = level down (most of the word was revealed)
   */
  function review(card, grade, { now = Date.now(), firstTime = false, step = 1 } = {}) {
    const passed = grade !== GRADE.AGAIN;
    const level = card.level || 0;
    let stability;
    let difficulty;
    if (!(card.stability > 0)) {
      stability = firstTime && passed ? W[1] : W[grade - 1];
      difficulty = firstDifficulty(firstTime && passed ? GRADE.GOOD : grade);
    } else {
      const s = card.stability;
      const d = clamp(Number(card.difficulty) || firstDifficulty(3), 1, 10);
      const days = Math.max(0, (now - (card.last || now)) / DAY);
      const recall = Math.pow(1 + (19 / 81) * days / s, -0.5);
      stability = passed
        ? s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - recall)) - 1) * (grade === GRADE.HARD ? W[15] : 1))
        : clamp(W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - recall)), 0.1, s);
      if (passed && step < 0) stability = Math.min(stability, s);
      difficulty = clamp(W[7] * firstDifficulty(3) + (1 - W[7]) * (d - W[6] * (grade - 3)), 1, 10);
    }
    const days = clamp(Math.round(stability), 1, 365);
    let next = level;
    if (!passed) next = level ? Math.max(1, level - 2) : 0;
    else if (step < 0) next = level ? Math.max(1, level - 1) : 0;
    else if (step > 0 && !(level && card.last && sameDay(card.last, now))) next = level + 1; // one level a day at most
    return { stability, difficulty, last: now, due: passed ? now + days * DAY : now, level: next };
  }

  const isoDay = (time = Date.now()) => {
    const d = new Date(time);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  /** Consecutive days with at least one review, counting back from today (or yesterday). */
  function streak(days, now = Date.now()) {
    const date = new Date(now);
    if (!days[isoDay(date)]) date.setDate(date.getDate() - 1);
    let n = 0;
    while (days[isoDay(date)]) { n++; date.setDate(date.getDate() - 1); }
    return n;
  }

  // ---------------------------------------------------------------- data of versions 1 to 5 (Portuguese for Spanish speakers)
  const OLD_POS = { verbo: 'verb', sustantivo: 'noun', adjetivo: 'adjective', adverbio: 'adverb' };
  function convertOldCards(list) {
    return list.filter((c, i) => c?.motPT && list.findIndex((o) => sameWord(o?.motPT, c.motPT)) === i).map((c) => ({
      id: String(c.id ?? newId()), lang: 'pt', word: c.motPT, seen: c.motOriginal || c.motPT,
      meaning: c.sensVerifie || !c.traductionContexteES || c.categorie === 'verbo' ? (c.traductionES || c.traductionContexteES || '') : c.traductionContexteES,
      meaningInSentence: c.traductionContexteES || c.traductionES || '', otherMeanings: c.autresSens || [],
      pos: OLD_POS[c.categorie] || 'other', grammar: c.sensVerifie ? c.grammaire || '' : '', definition: c.definitionPT || '',
      pronunciation: c.prononciation || '', forms: Array.isArray(c.variations) ? c.variations : [],
      ...(Number.isFinite(c.frequence) ? { frequency: c.frequence } : {}), ...(c.conserver ? { keep: true } : {}),
      sentence: c.phraseContexte || '', translation: c.phraseContexteES || '', videoId: c.videoId || '', time: c.tempsVideo || 0,
      level: c.niveau || 0, stability: Number(c.stability) || 0, difficulty: Number(c.difficulty) || 0,
      due: c.prochaineRevision || 0, last: c.derniereRevision || 0,
    }));
  }

  /** Reads an .srt or .vtt file. */
  function parseSubtitles(file) {
    const seconds = (x) => x.replace(',', '.').split(':').reduce((total, part) => total * 60 + Number(part), 0);
    return String(file).replace(/\r/g, '').split(/\n{2,}/).map((block) => {
      const m = /((?:\d+:)?\d+:\d+[.,]\d+)\s*-->\s*((?:\d+:)?\d+:\d+[.,]\d+)[^\n]*\n([\s\S]*)/.exec(block);
      return m && { start: seconds(m[1]), end: seconds(m[2]), text: cleanLine(m[3].replace(/<[^>]*>|\{\\[^}]*\}/g, '')) };
    }).filter((l) => l?.text).sort((a, b) => a.start - b.start);
  }

  /** The card of a word just looked up. */
  function makeCard(entry, { lang, seen, sentence, translation, videoId = '', time = 0 }) {
    const word = entry.corrected || seen;
    const found = entry.corrected && findWord(sentence, seen, lang);
    const { basic, why, exists, corrected, lemma, examples, synonyms, falseFriend, ...details } = entry;
    return {
      ...details, id: newId(), lang, word: lemma, seen: word, forms: [...new Set([lemma, word, seen])],
      sentence: found ? sentence.slice(0, found.start) + word + sentence.slice(found.end) : sentence,
      translation, videoId, time, level: 0, due: 0,
    };
  }

  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // ---------------------------------------------------------------- browser only below
  /** Settings saved by any version of Til, completed with what was added since. */
  function completeSettings({ apiKey, ...saved } = {}) {
    const s = { ...DEFAULTS, ...saved };
    if (apiKey && !s.keys.openai) Object.assign(s, { keys: { ...s.keys, openai: apiKey }, provider: s.provider || 'openai' });
    return s;
  }
  const readSettings = async () => completeSettings((await chrome.storage.local.get('settings')).settings);
  const hasAI = (s) => Boolean(s.keys[s.provider]);
  const uiLanguage = (s) => s.ui || s.native || LANGUAGES.find((l) => l.ui && l.code === navigator.language.slice(0, 2))?.code || 'en';

  /** Asks the service worker. Always resolves; failures come back as { error: code }. */
  function ask(message) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(message, (answer) => resolve(chrome.runtime.lastError ? { error: 'reload' } : answer ?? { error: 'reload' }));
      } catch { resolve({ error: 'reload' }); }
    });
  }

  // Free translation built into Chrome (and into some of its cousins), used when there is no AI key.
  let translator = null;
  let translatorPair = '';
  function localTranslator(from, to) {
    if (translatorPair !== `${from}>${to}`) {
      translatorPair = `${from}>${to}`;
      translator = (async () => {
        const pair = { sourceLanguage: from, targetLanguage: to };
        if (!globalThis.Translator || await Translator.availability(pair) === 'unavailable') throw new Error('unavailable');
        return Translator.create(pair); // the first time, Chrome downloads the language: needs a recent click
      })();
      translator.catch(() => { translatorPair = ''; });
    }
    return translator;
  }

  /** Translates lines with the AI, or with Chrome when there is no key or the AI fails. Returns { lines, nonsense } or { error }. */
  async function translate(lines, { before = [], after = [] } = {}) {
    const answer = await ask({ type: 'translate', lines, before, after });
    if (!answer.error || answer.error === 'reload') return answer;
    const failed = (code) => (answer.error === 'no_key' ? { error: code } : answer);
    const { target, native } = await readSettings();
    try {
      const t = await Promise.race([localTranslator(target, native), new Promise((r) => setTimeout(r, 4000))]);
      if (!t) return failed('downloading');
      const out = [];
      for (const line of lines) out.push(await t.translate(line));
      return { lines: out, nonsense: [] };
    } catch { return failed('no_translator'); }
  }

  /** Dictionary entry of a word in its sentence. Without AI, a simple translation (`why` says what failed). */
  async function lookup(word, sentence) {
    const entry = await ask({ type: 'lookup', word, sentence });
    if (!entry.error || entry.error === 'reload') return entry;
    const simple = await translate([word]);
    if (simple.error) return simple;
    return { basic: true, why: entry, exists: true, lemma: word, meaning: simple.lines[0], meaningInSentence: simple.lines[0] };
  }

  // Name of the browser, for the texts. Only Chrome is sure to have the free translator.
  const BROWSER = /Firefox\//.test(navigator.userAgent) ? 'Firefox' : /Edg\//.test(navigator.userAgent) ? 'Edge'
    : /OPR\//.test(navigator.userAgent) ? 'Opera' : navigator.brave ? 'Brave' : 'Chrome';
  const needsAI = BROWSER !== 'Chrome' && !globalThis.Translator;

  // Interface texts: locales/<code>.json, in English when a language has no file.
  let strings = {};
  let stringsOf = '';
  async function loadStrings(code) {
    if (code === stringsOf) return;
    const read = async (c) => (await fetch(chrome.runtime.getURL(`locales/${c}.json`))).json();
    const next = { ...await read('en'), ...(code !== 'en' && language(code).ui ? await read(code) : {}) };
    if (needsAI) next.err_no_translator = next.free_mode = next.need_ai;
    if (BROWSER !== 'Chrome') for (const key in next) next[key] = next[key].replaceAll('Chrome', BROWSER);
    strings = next; // all at once: never half translated
    stringsOf = code;
  }
  const t = (key, values = {}) => (strings[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');

  /** The sentence that explains a failure: { error, ai } */
  const errorText = (failure, settings) => t(`err_${failure.error}`, { lang: language(settings.target).name, ai: failure.ai || 'AI' });

  /** h('div', { class: 'x', onclick: fn }, 'text', child, null…) */
  function h(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...children.flat(9).filter((c) => c != null && c !== false));
    return el;
  }
  const fill = (el, ...children) => { el.replaceChildren(...children.flat(9).filter((c) => c != null && c !== false)); return el; };

  const VOICE_QUALITY = [/natural|neural/i, /google/i, /./];
  function speak(text, lang) {
    const code = language(lang).speech;
    const voices = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').startsWith(code.slice(0, 2)));
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = code;
    utterance.voice = VOICE_QUALITY.map((q) => voices.find((v) => q.test(v.name) && v.lang.replace('_', '-') === code)).find(Boolean) || voices[0] || null;
    utterance.rate = 0.95;
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  }

  const Til = {
    LANGUAGES, language, DAY, MASTERED, DEFAULTS, GRADE,
    normalize, noAccents, sameWord, cleanLine, tokenize, findWord, sentenceAround, difference, checkAnswer,
    completeSettings, hasAI, uiLanguage, parseSubtitles, makeCard, lookup,
    isDue, isMastered, rareWords, formsOf, findCard, review, isoDay, streak, convertOldCards, newId,
    readSettings, ask, needsAI, localTranslator, translate, loadStrings, t, errorText, h, fill, speak,
  };
  globalThis.Til = Til;
  if (typeof module !== 'undefined') module.exports = Til;
})();
