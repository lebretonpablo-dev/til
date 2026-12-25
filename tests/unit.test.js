// node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
globalThis.TIL_LANGUAGES = require('../src/languages.js');
const Til = require('../src/core.js');
globalThis.Til = Til;
const AIs = require('../src/providers.js');
const { plausibleFix, spillsOver } = require('../src/ai.js');

test('words are cut in every kind of script, and nothing is lost', () => {
  const cases = [
    ['pt', 'O guarda-chuva, né?', ['O', 'guarda-chuva', 'né']],
    ['fr', "J'ai l'idée !", ["J'ai", "l'idée"]],
    ['ar', 'مرحبا، كيف حالك؟', ['مرحبا', 'كيف', 'حالك']],
    ['hi', 'मुझे हिन्दी पसंद है।', ['मुझे', 'हिन्दी', 'पसंद', 'है']],
    ['ko', '저는 학생입니다.', ['저는', '학생입니다']],
    ['zh', '我喜欢学习中文。', ['我', '喜欢', '学习', '中文']],
    ['th', 'ผมชอบกาแฟ', ['ผม', 'ชอบ', 'กาแฟ']],
  ];
  for (const [lang, sentence, words] of cases) {
    const pieces = Til.tokenize(sentence, lang);
    assert.equal(pieces.map((p) => p.text).join(''), sentence);
    assert.deepEqual(pieces.map((p) => p.word).filter(Boolean), words, lang);
  }
});

test('a word is found whole, not inside another one', () => {
  assert.equal(Til.findWord('A casado casa', 'casa', 'pt').start, 9);
  assert.equal(Til.findWord('casado', 'casa', 'pt'), null);
  assert.equal(Til.findWord('我喜欢中文', '喜欢', 'zh').start, 1);
  assert.equal(Til.findWord('ko ko', 'ko', 'pl', 1).start, 3);
});

test('the whole sentence is rebuilt from cut subtitles', () => {
  const lines = ['Oi. Eu comprei um', 'bolo de cenoura', 'ontem. Foi bom.'].map((text, i) => ({ text, start: i * 2, end: i * 2 + 2 }));
  assert.equal(Til.sentenceAround(lines, 1, 'bolo', 'pt'), 'Eu comprei um bolo de cenoura ontem.');
  const zh = ['你好。我喜欢', '学习中文。再见'].map((text, i) => ({ text, start: i, end: i + 1 }));
  assert.equal(Til.sentenceAround(zh, 1, '中文', 'zh'), '我喜欢学习中文。');
});

test('answers: accents and one typo are accepted, another word is not', () => {
  assert.equal(Til.checkAnswer('Você', 'você'), 'exact');
  assert.equal(Til.checkAnswer('voce', 'você'), 'accents');
  assert.equal(Til.checkAnswer('ni hao', 'nǐ hǎo'), 'accents');
  assert.equal(Til.checkAnswer('cenora', 'cenoura'), 'typo');
  assert.equal(Til.checkAnswer('cenora', 'cenoura', { strict: true }), 'wrong');
  assert.equal(Til.checkAnswer('gato', 'pato'), 'wrong');
  assert.equal(Til.checkAnswer('', 'pato'), 'empty');
});

test('spaced repetition: delays grow, hints cost levels, one level a day', () => {
  const now = Date.UTC(2026, 0, 10, 12);
  let card = { level: 0 };
  card = { ...card, ...Til.review(card, 3, { now, firstTime: true }) };
  assert.equal(card.level, 1);
  assert.equal(Math.round((card.due - now) / Til.DAY), 1);
  const second = Til.review(card, 3, { now: card.due });
  assert.equal(second.level, 2);
  assert.ok(second.due - card.due > 2 * Til.DAY);
  assert.equal(Til.review(card, 3, { now: now + 1000 }).level, 1, 'same day');
  assert.equal(Til.review({ ...card, level: 4 }, 2, { now: card.due, step: 0 }).level, 4);
  assert.equal(Til.review({ ...card, level: 4 }, 2, { now: card.due, step: -1 }).level, 3);
  const forgotten = Til.review({ ...card, level: 4 }, 1, { now: card.due });
  assert.equal(forgotten.level, 2);
  assert.equal(forgotten.due, card.due);
});

test('a homograph of another kind is not taken for the saved word', () => {
  const cards = [{ word: 'casar', pos: 'verb', forms: ['casa', 'casou'] }];
  assert.equal(Til.findCard(cards, { lemma: 'casa', seen: 'casa', pos: 'noun' }), null);
  assert.equal(Til.findCard(cards, { lemma: 'casar', seen: 'casou', pos: 'verb' }), cards[0]);
});

test('AI answers: spelling fixes and spill-overs are checked', () => {
  assert.equal(plausibleFix('cueio', 'coelho'), true);
  assert.equal(plausibleFix('casas', 'casa'), false);
  assert.equal(plausibleFix('irada', 'null'), false);
  const settings = { target: 'pt', native: 'es' };
  assert.equal(spillsOver('traseros de monos', 'macacos', 'traseiros de macacos', settings), true);
  assert.equal(spillsOver('a veces', 'às vezes', 'Às vezes chove', settings), false);
});

test('backups of version 5 can be read', () => {
  const [card, ...rest] = Til.convertOldCards([
    { id: 1, motPT: 'fazer', motOriginal: 'fez', traductionES: 'hacer', traductionContexteES: 'hizo', categorie: 'verbo', variations: ['fez'], phraseContexte: 'Ele fez.', niveau: 3, stability: 8, prochaineRevision: 99 },
    { id: 2, motPT: 'Fazer' }, null, { nonsense: true }]);
  assert.equal(rest.length, 0);
  assert.deepEqual([card.lang, card.word, card.seen, card.meaning, card.pos, card.level, card.due], ['pt', 'fazer', 'fez', 'hacer', 'verb', 3, 99]);
});

test('settings of an older version are completed', () => {
  const s = Til.completeSettings({ target: 'pt', native: 'es', apiKey: 'sk-old', show: 'always' });
  assert.deepEqual([s.provider, s.keys, s.show, s.backup, 'apiKey' in s], ['openai', { openai: 'sk-old' }, 'always', true, false]);
  assert.equal(Til.hasAI(s), true);
  assert.equal(Til.hasAI(Til.completeSettings()), false);
});

test('subtitle files', () => {
  const srt = '1\r\n00:00:01,500 --> 00:00:03,000\r\n<i>Oi,</i>\r\npessoal\r\n\r\n2\r\n01:00:04,000 --> 01:00:05,000\r\nTudo bem?\r\n';
  assert.deepEqual(Til.parseSubtitles(srt), [{ start: 1.5, end: 3, text: 'Oi, pessoal' }, { start: 3604, end: 3605, text: 'Tudo bem?' }]);
  assert.deepEqual(Til.parseSubtitles('WEBVTT\n\n00:01.000 --> 00:02.000 align:start\nOlá'), [{ start: 1, end: 2, text: 'Olá' }]);
  assert.deepEqual(Til.parseSubtitles('anything'), []);
});

test('the model: newest cheap one that exists, never an expensive one', () => {
  const pick = (id, models) => AIs.chooseModel(AIs.find(id), models);
  assert.equal(pick('gemini', ['gemini-4-argon', 'gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.5-flash-lite-image', 'gemini-3.8-flash']), 'gemini-3.5-flash-lite');
  assert.equal(pick('openai', ['gpt-6', 'gpt-6-luna', 'gpt-4o-mini', 'gpt-realtime-mini']), 'gpt-6-luna');
  assert.equal(pick('openai', ['gpt-7', 'gpt-7-luna', 'gpt-6-luna']), 'gpt-7-luna');
  assert.equal(pick('openai', ['gpt-8', 'gpt-8-lite']), 'gpt-8-lite');
  assert.equal(pick('openai', ['gpt-9-ultra', 'text-embedding-9-small']), null);
  assert.equal(pick('claude', ['claude-opus-5-6', 'claude-haiku-4-5-20251001', 'claude-haiku-5-5']), 'claude-haiku-5-5');
  assert.equal(pick('groq', ['whisper-large-v3-turbo', 'openai/gpt-oss-20b', 'openai/gpt-oss-120b']), 'openai/gpt-oss-120b');
  for (const ai of AIs.AIS) assert.equal(AIs.chooseModel(ai, [ai.model]), ai.model, ai.id);
});

test('errors mean the same thing for every AI', () => {
  const cases = [
    [401, { error: { message: 'Incorrect API key provided' } }, 'bad_key'],
    [400, [{ error: { code: 400, message: 'API key not valid. Please pass a valid API key.' } }], 'bad_key'],
    [400, { error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the API' } }, 'quota'],
    [402, { error: { message: 'Insufficient Balance' } }, 'quota'],
    [429, { error: { code: 'insufficient_quota' } }, 'quota'],
    [429, { error: { message: 'Rate limit reached' } }, 'busy'],
    [503, null, 'busy'],
    [404, { error: { message: 'The model `gpt-4o-mini` does not exist' } }, 'model_gone'],
    [400, { error: { code: 'model_decommissioned', message: 'The model has been decommissioned' } }, 'model_gone'],
    [400, { error: { message: "Unsupported parameter: 'temperature' is not supported with this model." } }, 'option'],
    [400, { error: { message: 'reasoning_effort: none is not available for this model' } }, 'option'],
    [403, { error: { message: 'Country, region, or territory not supported' } }, 'refused'],
  ];
  for (const [status, body, expected] of cases) assert.equal(AIs.meaning(status, body), expected, JSON.stringify(body));
});

test('answers are read even when wrapped, and keys are recognized', () => {
  assert.deepEqual(AIs.readJSON('<think>{no}</think>```json\n{"a": {"b": 1}}\n```'), { a: { b: 1 } });
  assert.equal(AIs.readJSON('sorry'), null);
  assert.equal(AIs.readJSON(null), null);
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.json'), 'utf8'));
  for (const [key, id] of [['AIzaSy1', 'gemini'], ['gsk_1', 'groq'], ['sk-or-v1-1', 'openrouter'], ['sk-ant-api03', 'claude'], ['sk-proj-1', 'openai'], ['xai-1', 'grok']]) assert.equal(AIs.whose(key).id, id);
  for (const ai of AIs.AIS) assert.ok(manifest.host_permissions.includes(`${new URL(ai.url).origin}/*`), ai.id);
});

test('languages and interface files are complete', () => {
  const read = (code) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'locales', `${code}.json`), 'utf8'));
  const english = read('en');
  const values = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const l of Til.LANGUAGES) {
    assert.ok(l.code && l.name && l.english && l.speech, l.code);
    assert.ok(Til.tokenize(l.sample, l.code).filter((x) => x.word).length >= 4, l.code);
    assert.doesNotThrow(() => new Intl.Segmenter(l.code));
    if (!l.ui) continue;
    const strings = read(l.code);
    assert.deepEqual(Object.keys(strings), Object.keys(english), l.code);
    for (const key in english) assert.equal(values(strings[key]), values(english[key]), `${l.code} ${key}`);
  }
  const help = fs.readFileSync(path.join(__dirname, '..', 'src', 'help.js'), 'utf8');
  for (const [, step] of /STEPS = \[(.*?)\]/.exec(help)[1].matchAll(/'(\w+)'/g)) assert.ok(english[`tour_${step}`], step);
  for (let i = 1; i <= (help.match(/icon:/g) || []).length; i++) assert.ok(english[`tip${i}`] && english[`tip${i}_text`], `tip${i}`);
  const code = ['core', 'youtube', 'notebook', 'ai-guide', 'quokka', 'help'].map((f) => fs.readFileSync(path.join(__dirname, '..', 'src', `${f}.js`), 'utf8')).join();
  for (const [, key] of code.matchAll(/\bt\('([a-z0-9_]+)'/g)) assert.ok(english[key], `missing text: ${key}`);
});
