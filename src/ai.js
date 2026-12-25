// Everything asked to the AI. Answers are always JSON, and always checked before use.
(() => {
  const { normalize, noAccents, sameWord, tokenize, findWord, difference, language } = globalThis.Til;
  const { AIError } = globalThis.TilAIs;
  const text = (v) => (v == null ? '' : String(v).trim());
  const list = (v) => [...new Set((Array.isArray(v) ? v : text(v).split(/[,;]/)).map(text).filter(Boolean))];
  const no = (v) => v === false || v === 'false';
  const call = (settings, instructions, data, temperature = 0.3) => globalThis.TilAIs.ask(settings,
    [{ role: 'system', content: instructions }, { role: 'user', content: JSON.stringify(data) }], temperature);

  const names = (s) => ({ T: language(s.target).english, N: language(s.native).english });

  /** Lines are numbered, so one missing or merged line never shifts the others. */
  async function translate(settings, lines, before, after) {
    const { T, N } = names(settings);
    const r = await call(settings, `You translate subtitles from ${T} to ${N}.
The user sends {"before": [...], "lines": {"1": "...", "2": "..."}, "after": [...]}. "lines" are consecutive fragments, often automatic, without punctuation and cut mid-sentence. "before" and "after" are only context.
Translate each line separately, naturally, in the same spoken register. Never merge, split or skip a line. Keep sound notes such as [Music], translated.
If a line has no meaning at all in ${T} (a speech recognition error or a noise), even after guessing what was meant, repeat it as is and put its number in "nonsense". Names, interjections and misspelled but recognizable words do have a meaning.
Answer in JSON: {"translations": {"1": "...", "2": "..."}, "nonsense": []}`,
    { before, lines: Object.fromEntries(lines.map((l, i) => [i + 1, l])), after }, 0.2);
    const out = lines.map((_, i) => text(r.translations?.[i + 1]) || null);
    if (!out.some(Boolean)) throw new AIError('ai');
    return { lines: out, nonsense: list(r.nonsense).map((n) => Number(n) - 1).filter((i) => out[i]) };
  }

  /** "traseros de monos" for "macacos" in "traseiros de macacos": the translation swallowed a neighbour. */
  function spillsOver(translation, word, sentence, settings) {
    const words = (s, lang) => tokenize(s, lang).map((x) => noAccents(x.word)).filter((w) => w.length >= 4);
    const translated = words(translation, settings.native);
    if (tokenize(translation, settings.native).filter((x) => x.word).length < 2) return false;
    const twin = (a, b) => difference(a, b) <= 0.25;
    const neighbours = words(sentence, settings.target).filter((w) => !words(word, settings.target).includes(w));
    return translated.some((w) => !twin(w, noAccents(word)) && neighbours.some((n) => twin(w, n)));
  }

  /** A spelling fix must look like the word, and not just be another form of it (singular, base form…). */
  function plausibleFix(word, fixed) {
    const [a, b] = [noAccents(word), noAccents(fixed)];
    if (!b || b === 'null' || sameWord(word, fixed)) return false;
    if (a === b) return true;
    let common = 0;
    while (common < Math.min(a.length, b.length) && a[common] === b[common]) common++;
    return common < Math.min(a.length, b.length) - 1 && difference(a, b) <= 0.5;
  }

  async function lookup(settings, word, sentence) {
    const { T, N } = names(settings);
    const r = await call(settings, `You are a ${T} teacher. Your student speaks ${N}. Write every explanation in ${N}, except the fields marked in ${T}.
The user sends {"word", "sentence"}: explain THAT word as used in THAT sentence. The sentence comes from subtitles, often automatic: the word may be misheard or misspelled.
Answer in JSON:
{
  "exists": true,
  "corrected": null,
  "lemma": "dictionary form in ${T}, correctly spelled (never turn a noun into a verb)",
  "meaning": "translation of the lemma, WITH THE SENSE IT HAS HERE, 1 to 3 words",
  "meaning_in_sentence": "translation of that single word as it appears here (same number, tense, person), 1 to 3 words",
  "other_meanings": ["up to 2 other common and DIFFERENT senses, 1 to 3 words each"],
  "pos": "noun, verb, adjective, adverb or other",
  "grammar": "very short grammatical analysis of the word as it appears here",
  "definition": "very simple definition (beginner level), IN ${T}",
  "pronunciation": "${settings.target === 'ja' ? 'reading of the lemma in hiragana' : settings.target === 'zh' ? 'pinyin of the lemma, with tone marks' : `approximate pronunciation of the lemma for a ${N} speaker, syllables separated by hyphens, stressed syllable in CAPITALS`}",
  "false_friend": null,
  "synonyms": ["up to 3 common synonyms, IN ${T}"],
  "examples": [{"text": "short sentence IN ${T}", "translation": "..."}, {"text": "...", "translation": "..."}],
  "frequency": 85
}
"exists" is false only if the word does not exist in ${T} and you cannot guess what was meant.
"corrected" is null unless the word is misheard or misspelled: then give it correctly spelled, in the same form. An inflected form is not a mistake.
"false_friend": only if a ${N} word looks almost the same but means something else: {"word": "that ${N} word", "means": "what it means in ${N}"}. Otherwise null.
"meaning" and "meaning_in_sentence" give the same sense, the one of this sentence, even if it is slang; the literal sense goes in "other_meanings". Never translate the neighbouring words.
"frequency": 0 to 100, how common the lemma is in everyday spoken ${T}.`, { word, sentence });

    const fixed = plausibleFix(word, text(r.corrected)) ? text(r.corrected) : '';
    if (no(r.exists) && !fixed) return { exists: false };
    const lemma = text(r.lemma) || fixed || word;
    const meaning = text(r.meaning) || text(r.meaning_in_sentence);
    if (!meaning) throw new AIError('ai');
    let inSentence = text(r.meaning_in_sentence) || meaning;
    if (spillsOver(inSentence, fixed || word, sentence, settings)) inSentence = meaning;

    // The AI sees false friends everywhere: keep one only if the two words really look alike and differ in meaning.
    const f = r.false_friend;
    const trap = f && text(f.word) && text(f.means) && difference(noAccents(f.word), noAccents(lemma)) <= 0.34
      && !noAccents(`${meaning} ${inSentence}`).split(/[\s,;/]+/).includes(noAccents(f.word));
    const frequency = Number(r.frequency ?? NaN);
    return {
      exists: true, corrected: fixed, lemma, meaning, meaningInSentence: inSentence,
      otherMeanings: list(r.other_meanings).filter((m) => !sameWord(m, meaning) && !sameWord(m, inSentence)).slice(0, 2),
      pos: normalize(r.pos) || 'other', grammar: text(r.grammar), definition: text(r.definition), pronunciation: text(r.pronunciation),
      falseFriend: trap ? { word: text(f.word), means: text(f.means) } : null,
      synonyms: list(r.synonyms).filter((s) => !sameWord(s, lemma) && !sameWord(s, meaning)).slice(0, 3),
      examples: (Array.isArray(r.examples) ? r.examples : []).map((e) => ({ text: text(e?.text), translation: text(e?.translation) })).filter((e) => e.text).slice(0, 2),
      ...(Number.isFinite(frequency) ? { frequency: Math.min(100, Math.max(0, Math.round(frequency))) } : {}),
    };
  }

  /** A new sentence for a review. A second call, which did not write it, checks that the word really means that. */
  async function sentence(settings, word, meaning) {
    const { T, N } = names(settings);
    let rejected = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await call(settings, `You write exercises for beginners in ${T} who speak ${N}.
The user sends {"word", "meaning"} and sometimes "rejected". Write ONE short everyday sentence in ${T} (8 words at most, beginner vocabulary, as people really speak) that contains the word EXACTLY as given and where it truly has that meaning for a native speaker. If the meaning only exists in a given construction, use that construction. "rejected" is an earlier attempt without that meaning.
Answer in JSON: {"sentence": "...", "translation": "in ${N}"}`, { word, meaning, ...(rejected ? { rejected: rejected.sentence } : {}) }, 0.8);
      const target = findWord(text(r.sentence), word, settings.target);
      if (!target) continue;
      const exercise = { sentence: text(r.sentence), translation: text(r.translation), answer: target.text, meaning };
      const check = await call(settings, `You proofread ${T} exercises for ${N} speakers. The user sends {"word", "expected", "sentence", "translation"}. Read the sentence as a native would, without trusting the translation.
Answer in JSON: {"meaning": "what the word really means there, 1 to 3 words in ${N}", "matches": true or false (is it "expected" or a synonym?), "translation": "faithful translation of the sentence in ${N}"}`,
      { word, expected: meaning, sentence: exercise.sentence, translation: exercise.translation }, 0).catch(() => ({}));
      if (!no(check.matches)) return exercise;
      rejected = { ...exercise, meaning: text(check.meaning) || meaning, translation: text(check.translation) || exercise.translation };
    }
    if (rejected) return rejected; // a correct sentence with another meaning, shown with its real meaning
    throw new AIError('ai');
  }

  /** Every form of a word (plural, feminine, conjugations…), so that all of them are recognized in subtitles. */
  async function forms(settings, lemma, pos) {
    const { T } = names(settings);
    const r = await call(settings, `The user sends {"lemma", "pos"} in ${T}. List all its one-word inflected forms used today (plural, gender, cases, common diminutives; for a verb, every conjugated form, participle and gerund). No other words of the same family. If ${T} does not inflect it, only the lemma.
Answer in JSON: {"forms": ["..."]}`, { lemma, pos }, 0);
    return list(r.forms).filter((f) => f.length <= 30 && !/\s/.test(f)).slice(0, 120);
  }

  globalThis.TilAI = { translate, lookup, sentence, forms, plausibleFix, spillsOver };
  if (typeof module !== 'undefined') module.exports = globalThis.TilAI;
})();
