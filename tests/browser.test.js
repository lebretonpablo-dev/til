// The extension in a real Chromium, with a fake YouTube player and fake AIs.
// npm install playwright && npx playwright install chromium && node --test tests/browser.test.js
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { try { ({ chromium } = require(process.env.PLAYWRIGHT || '')); } catch { /* skipped */ } }
if (!chromium) { test('browser', { skip: 'playwright is not installed' }, () => {}); return; }

const VIDEO = fs.readFileSync(path.join(__dirname, 'video.webm'));
const SHOTS = process.env.SHOTS; // folder for screenshots
const CAPTIONS = {
  pt: ['Oi, pessoal. Ontem a gente fez um', 'bolo de cenoura muito bom.', 'O houndva saiu.', 'Vamos comer agora?'],
  ja: ['私は日本語を勉強しています。', '猫が好きです。'],
  ar: ['مرحبا يا أصدقاء', 'أنا أحب القهوة'],
};
const PAGE = `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#0f0f0f}#movie_player{position:relative;width:960px;height:540px;background:#1c2b22;overflow:hidden}video{width:100%;height:100%;opacity:.15}</style>
<div id="movie_player"><video src="/video.webm" muted></video></div><script>
  const id = new URL(location).searchParams.get('v'), lang = id.slice(0, 2), p = document.getElementById('movie_player');
  window.clicks = 0; p.addEventListener('click', () => clicks++);
  p.getPlayerResponse = () => ({ videoDetails: { videoId: id }, captions: id.includes('none') ? undefined : { playerCaptionsTracklistRenderer: { captionTracks: [
    { languageCode: 'en', baseUrl: '/api/timedtext?v=' + id + '&lang=en' }, { languageCode: lang, kind: 'asr', baseUrl: '/api/timedtext?v=' + id + '&lang=' + lang + '&kind=asr' }] } } });
  p.loadModule = () => {}; p.getOption = () => ({});
  p.setOption = (m, o, track) => { if (track.languageCode) fetch('/api/timedtext?v=' + id + '&lang=' + track.languageCode + '&kind=' + (track.kind || '') + '&pot=token&fmt=srv3'); else window.captionsOff = true; };
</script>`;

const asked = [];     // every question received by the fake AIs
const models = { openai: ['gpt-6', 'gpt-6-luna'], gemini: ['models/gemini-3.5-flash-lite', 'models/gemini-4-argon'] };
let refuse = null;
let strict = false;   // refuses the optional parameters, as some models do
function reply(d) {
  if (d.test) return { ok: true };
  if (d.lines) return { translations: Object.fromEntries(Object.entries(d.lines).map(([n, x]) => [n, `ES ${x}`])), nonsense: Object.entries(d.lines).filter(([, x]) => x.includes('houndva')).map(([n]) => n) };
  if (d.lemma) return { forms: [d.lemma, `${d.lemma}s`] };
  if (d.expected) return { meaning: d.expected, matches: true };
  if (d.meaning) return { sentence: `Eu quero ${d.word} agora.`, translation: `Quiero ${d.meaning} ahora.` };
  if (d.word === 'houndva') return { exists: false };
  if (d.word === 'fez') return { exists: true, corrected: 'null', lemma: 'fazer', meaning: 'hacer', meaning_in_sentence: 'hicimos', other_meanings: ['fabricar', 'hacer'], pos: 'verb', grammar: 'pretérito perfeito de «fazer»', definition: 'criar ou produzir algo', pronunciation: 'fa-ZER', false_friend: { word: 'hacer', means: 'nada' }, synonyms: ['produzir', 'criar'], examples: [{ text: 'Eu faço um bolo.', translation: 'Hago un pastel.' }], frequency: 97 };
  if (d.word === 'bolo') return { exists: true, lemma: 'bolo', meaning: 'pastel', meaning_in_sentence: 'pastel', pos: 'noun', definition: 'doce de forno', pronunciation: 'BO-lu', false_friend: { word: 'bola', means: 'objeto redondo' }, frequency: 12 };
  return { exists: true, lemma: d.word, meaning: `es-${d.word}`, meaning_in_sentence: `es-${d.word}`, pos: 'other', frequency: 60 };
}

let context, server, base, copy, profile, worker;
before(async () => {
  server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; }).on('end', () => {
      const send = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
      const [, ai, what] = req.url.split('/');
      const key = (req.headers.authorization || '').slice(7);
      if (key.includes('wrong')) return send(400, [{ error: { code: 400, message: 'API key not valid. Please pass a valid API key.' } }]);
      if (what === 'models') return send(200, { data: (models[ai] || []).map((id) => ({ id })) });
      if (refuse && refuse.ai === ai) return send(...refuse.answer);
      const request = JSON.parse(body);
      if (!models[ai].some((m) => m.endsWith(request.model))) return send(404, { error: { message: `The model ${request.model} does not exist` } });
      if (strict && request.temperature != null) return send(400, { error: { message: 'Unsupported parameter' } });
      const data = JSON.parse(request.messages[1].content);
      if (!data.test) asked.push({ ...request, ai, data });
      return send(200, { choices: [{ message: { content: JSON.stringify(reply(data)) } }], usage: { prompt_tokens: 1000, completion_tokens: 500 } });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const local = `http://127.0.0.1:${server.address().port}`;
  copy = fs.mkdtempSync(path.join(os.tmpdir(), 'til-'));
  for (const f of ['manifest.json', 'src', 'locales', 'icons', 'fonts']) fs.cpSync(path.join(__dirname, '..', f), path.join(copy, f), { recursive: true });
  const swap = (file, from, to) => { const f = path.join(copy, file); const s = fs.readFileSync(f, 'utf8'); assert.ok(s.includes(from)); fs.writeFileSync(f, s.replace(from, to)); };
  swap('src/providers.js', 'https://api.openai.com/v1', `${local}/openai`);
  swap('src/providers.js', 'https://generativelanguage.googleapis.com/v1beta/openai', `${local}/gemini`);
  swap('manifest.json', 'https://api.openai.com/*', 'http://127.0.0.1/*');
  profile = fs.mkdtempSync(path.join(os.tmpdir(), 'til-profile-'));
  context = await chromium.launchPersistentContext(profile, { channel: 'chromium', headless: true, locale: 'es-MX', viewport: { width: 1120, height: 860 },
    args: [`--disable-extensions-except=${copy}`, `--load-extension=${copy}`, '--autoplay-policy=no-user-gesture-required'] });
  await context.route('https://www.youtube.com/**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/video.webm') {
      const [, a, b] = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range || 'bytes=0-');
      const end = b ? Math.min(+b, VIDEO.length - 1) : VIDEO.length - 1;
      return route.fulfill({ status: 206, headers: { 'Content-Type': 'video/webm', 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${a}-${end}/${VIDEO.length}` }, body: VIDEO.subarray(+a, end + 1) });
    }
    if (url.pathname === '/api/timedtext') { // like the real one: empty answer without the player's token
      const lines = CAPTIONS[url.searchParams.get('lang')] || [];
      const events = lines.map((x, i) => ({ tStartMs: i * 4000, dDurationMs: 6000, segs: [{ utf8: x }] }));
      return route.fulfill({ status: 200, body: url.searchParams.get('pot') && url.searchParams.get('fmt') === 'json3' ? JSON.stringify({ events }) : '' });
    }
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE });
  });
  worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  base = `chrome-extension://${new URL(worker.url()).host}/src/notebook.html`;
});
after(async () => { await context?.close(); server?.close(); for (const d of [copy, profile]) if (d) fs.rmSync(d, { recursive: true, force: true }); });

const stored = (key) => worker.evaluate((k) => chrome.storage.local.get(k).then((r) => r[k]), key);
const setup = (settings) => worker.evaluate((s) => chrome.storage.local.set({ settings: s }), settings);
const shot = (page, name) => SHOTS && page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
const until = async (check, what) => { for (let i = 0; i < 60; i++) { if (await check()) return; await new Promise((r) => setTimeout(r, 100)); } throw new Error(`never happened: ${what}`); };
async function open(id) {
  const page = await context.newPage();
  page.on('pageerror', (e) => { page.problem = e; });
  await page.goto(`https://www.youtube.com/watch?v=${id}`);
  await page.click('.til-start');
  return page;
}

test('first start: languages, guide for the AI key, first try', async () => {
  const page = await context.newPage();
  page.on('pageerror', (e) => { page.problem = e; });
  await page.goto(base);
  await page.waitForSelector('text=Aprende un idioma'); // the browser is in Spanish
  assert.equal(await page.locator('.main').isDisabled(), true);
  await page.selectOption('[name=ui]', 'fr');           // interface in another language
  await page.waitForSelector('text=Apprends une langue');
  await page.selectOption('[name=ui]', '');
  await page.click('.chip >> text=Português');
  await shot(page, 'welcome');
  await page.click('text=Siguiente');
  await page.click('.ai >> text=OpenAI');
  assert.equal(await page.getAttribute('.steps a.main', 'href'), 'https://platform.openai.com/api-keys');
  await page.fill('[name=key-openai]', 'gsk_1234567890123456');
  await page.waitForSelector('text=Esta parece una clave de Groq');
  await page.fill('[name=key-openai]', 'sk-wrong-1234567890');
  await page.waitForSelector('text=OpenAI rechaza la clave');
  await page.fill('[name=key-openai]', 'sk-test-1234567890');
  await page.waitForSelector('text=¡Funciona! Modelo: gpt-6-luna');
  await shot(page, 'guide');
  await page.click('text=Siguiente');
  await page.click('.touch >> text=idiomas');
  await page.waitForSelector('text=es-idiomas');
  await shot(page, 'try');
  await page.click('.main >> text=Siguiente');
  await page.click('.tv-btn.yellow');                  // the tour: the buttons really work
  await page.waitForSelector('.here >> text=Português');
  await page.click('.tv-btn >> text=ES');
  await page.waitForSelector('.tv-tr >> text=Me gusta aprender');
  await page.click('.tv-word >> text=aprender');
  await shot(page, 'tour');
  await page.click('.tv-tip >> text=Guardar');
  await page.waitForSelector('.tv-word.known >> text=aprender');
  assert.equal(await stored('cards'), undefined, 'the tour saves nothing for real');
  for (let i = 0; i < 3; i++) await page.click('.tour .main');
  await page.waitForSelector('text=pieza de rompecabezas');
  await page.click('text=Volver al cuaderno');
  await page.waitForSelector('text=Tu cuaderno está vacío');
  const s = await stored('settings');
  assert.deepEqual([s.target, s.native, s.provider, s.keys], ['pt', 'es', 'openai', { openai: 'sk-test-1234567890' }]);
  assert.equal(page.problem, undefined);
  asked.length = 0;
  await page.close();
});

test('YouTube: subtitles, translation on hover, dictionary, save', async () => {
  const page = await open('pt-video-01');
  await page.waitForSelector('.til-word');
  assert.equal(await page.evaluate(() => window.captionsOff), true, 'YouTube subtitles are turned off again');
  assert.equal(asked.length, 0, 'nothing is paid before a translation is wanted');
  await page.evaluate(() => { const v = document.querySelector('video'); v.currentTime = 1; return v.play(); });
  await page.hover('.til-translation');
  await page.waitForSelector('text=ES Oi, pessoal');
  assert.equal(await page.evaluate(() => document.querySelector('video').paused), true);
  assert.equal(asked[0].model, 'gpt-6-luna');
  assert.equal(asked[0].reasoning_effort, 'none');

  await page.hover('.til-word >> text=fez');
  await page.waitForSelector('#til-tip >> text=hicimos');
  await shot(page, 'youtube');
  assert.equal(asked.find((a) => a.data.word === 'fez').data.sentence, 'Ontem a gente fez um bolo de cenoura muito bom.');
  const tip = await page.textContent('#til-tip');
  assert.ok(!tip.includes('Falso amigo') && !tip.includes('El subtítulo dice'), tip);
  await page.click('#til-tip >> text=Guardar');
  await page.waitForSelector('#til-tip >> text=Quitar');
  assert.equal(await page.evaluate(() => window.clicks), 0, 'the video does not receive our clicks');
  await until(async () => (await stored('cards'))[0].forms.includes('fazers'), 'the forms arrive');
  const [card] = await stored('cards');
  assert.deepEqual([card.lang, card.word, card.seen, card.meaning, card.translation], ['pt', 'fazer', 'fez', 'hacer', 'ES Ontem a gente fez um bolo de cenoura muito bom.']);
  assert.ok(await page.locator('.til-known >> text=fez').count());

  await page.mouse.move(5, 700);
  await page.waitForSelector('#til-tip', { state: 'detached' });
  await page.evaluate(() => { document.querySelector('video').currentTime = 5; });
  await page.hover('.til-word >> text=bolo');
  await page.click('#til-tip >> text=Guardar');
  await page.waitForSelector('#til-tip >> text=Falso amigo: «bola»');
  await page.mouse.move(5, 700);
  await page.waitForSelector('#til-tip', { state: 'detached' });

  await page.evaluate(() => { document.querySelector('video').currentTime = 9; });
  await page.waitForSelector('.til-word >> text=houndva');
  await page.evaluate(() => document.querySelector('video').play());
  await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('video').pause());
  await page.waitForSelector('text=no parece tener sentido');
  await page.hover('.til-word >> text=houndva');
  await page.waitForSelector('#til-tip >> text=no existe en');

  await page.mouse.move(5, 700);
  await page.waitForSelector('#til-tip', { state: 'detached' });
  await page.click('#til-widget >> text=ES');
  await until(async () => (await stored('settings')).show === 'always', 'mode');
  await page.evaluate(() => { document.querySelector('video').currentTime = 13; });
  await page.waitForSelector('text=ES Vamos comer agora?');
  await page.click('#til-widget >> text=ES');
  await page.click('#til-widget >> text=Detener');
  await page.waitForSelector('.til-start');
  assert.equal(await page.locator('#til-subtitles').count(), 0);
  const before = asked.length;
  await page.click('.til-start');
  await page.evaluate(() => { document.querySelector('video').currentTime = 1; });
  await page.waitForSelector('.til-word >> text=Oi');
  await page.hover('.til-translation');
  await page.waitForSelector('text=ES Oi, pessoal');
  assert.equal(asked.length, before, 'translations are kept');
  assert.equal(page.problem, undefined);
  await page.close();
});

test('errors are explained, and can be retried', async () => {
  const page = await open('pt-none-001');
  await page.waitForSelector('text=no tiene subtítulos en Português');
  // The user can bring a subtitle file.
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('text=Cargar un archivo de subtítulos')]);
  await chooser.setFiles({ name: 'x.srt', mimeType: 'text/plain', buffer: Buffer.from('1\n00:00:00,000 --> 00:00:09,000\nLegenda do arquivo\n') });
  await page.waitForSelector('.til-word >> text=arquivo');
  await page.goto('https://www.youtube.com/watch?v=pt-video-02');
  refuse = { ai: 'openai', answer: [401, { error: { message: 'no' } }] };
  await page.click('.til-start');
  await page.hover('.til-translation');
  await page.waitForSelector('text=OpenAI rechaza la clave');
  refuse = null;
  strict = true;
  await page.mouse.move(5, 700);
  await page.waitForTimeout(200);
  await page.hover('.til-translation');
  await page.waitForSelector('text=ES Oi, pessoal');
  strict = false;
  await page.close();
});

test('a retired model is replaced alone, and another key takes over when an AI fails', async () => {
  await worker.evaluate(async () => { const { settings } = await chrome.storage.local.get('settings'); settings.keys.gemini = 'AIza-test-123456789'; await chrome.storage.local.set({ settings }); });
  const translate = () => worker.evaluate(async () => { const s = await readSettings(); return TilAI.translate(s, ['Oi'], [], []).catch((e) => ({ error: e.code, ai: e.ai })); });
  models.openai = ['gpt-7', 'gpt-7-luna'];            // gpt-6-luna no longer exists
  assert.equal((await translate()).lines[0], 'ES Oi');
  assert.equal(asked.at(-1).model, 'gpt-7-luna');
  assert.deepEqual(await stored('notice'), { key: 'ai_changed', old: 'gpt-6-luna', model: 'gpt-7-luna' });
  refuse = { ai: 'openai', answer: [429, { error: { code: 'insufficient_quota' } }] };
  assert.equal((await translate()).lines[0], 'ES Oi');
  assert.deepEqual([asked.at(-1).ai, asked.at(-1).model], ['gemini', 'gemini-3.5-flash-lite']);
  await worker.evaluate(async () => { const { settings } = await chrome.storage.local.get('settings'); settings.backup = false; await chrome.storage.local.set({ settings }); });
  assert.deepEqual(await translate(), { error: 'quota', ai: 'OpenAI' });
  refuse = null;
  models.openai = ['gpt-7-ultra'];                    // only an expensive model is left: do not use it silently
  assert.deepEqual(await translate(), { error: 'no_model', ai: 'OpenAI' });
  models.openai = ['gpt-7-luna'];
  const page = await context.newPage();
  await page.goto(base);
  await page.waitForSelector('text=El modelo gpt-6-luna ya no existe');
  await page.click('.news button');
  await page.waitForSelector('.news', { state: 'detached' });
  await page.close();
});

test('review: new word, hints, forgotten word, end', async () => {
  const page = await context.newPage();
  page.on('pageerror', (e) => { page.problem = e; });
  await page.goto(base);
  await page.waitForSelector('text=Palabras por repasar: 2');
  await page.click('.rare summary');
  await shot(page, 'home');
  await page.click('.main >> text=Repasar');
  await page.click('text=Listo');                       // fazer, first time
  await page.fill('.typed', 'fazer');
  await page.press('.typed', 'Enter');
  await page.waitForSelector('text=va en otra forma');
  await page.click('text=Pista');
  assert.equal(await page.inputValue('.typed'), 'f');
  await shot(page, 'question');
  await page.fill('.typed', 'FEZ');
  await page.press('.typed', 'Enter');
  await page.waitForSelector('.verdict.good');
  await shot(page, 'answer');
  await page.keyboard.press('Enter');
  await page.click('text=Listo');                       // bolo, forgotten then found
  await page.click('text=No la sé');
  await page.waitForSelector('.verdict.bad');
  await page.keyboard.press('Enter');
  await page.click('text=Listo');
  await page.fill('.typed', 'bolo');
  await page.press('.typed', 'Enter');
  await page.keyboard.press('Enter');
  await page.waitForSelector('text=Correctas: 2. Por trabajar: 1.');
  await until(async () => (await stored('cards')).every((c) => c.level === 1 && c.due > Date.now()), 'cards are saved');
  await page.click('text=Volver al cuaderno');
  await page.waitForSelector('text=Todo listo por hoy');
  // Next time: a sentence made by the AI.
  await page.click('text=Practicar de todos modos');
  await page.waitForSelector('text=Eu quero');
  assert.ok(asked.some((a) => a.data.expected), 'the sentence is checked by a second call');
  await page.click('text=Salir');
  assert.equal(page.problem, undefined);
  await page.close();
});

test('verb course: only for Portuguese from Spanish', async () => {
  const page = await context.newPage();
  await page.goto(base);
  await page.click('.tab >> text=Verbos');
  await page.click('text=Abrir la lección');
  await shot(page, 'lesson');
  await page.click('text=Practicar 10 formas');
  await page.click('.keys >> text=ã');
  await page.click('text=No la sé');
  await page.waitForSelector('tr.target');
  await shot(page, 'verb');
  assert.ok((await stored('verbs')).lecons['pres-reg'].vues === 1);
  await page.close();
});

test('advice: habits are kept, buttons apply the advice', async () => {
  await worker.evaluate(async () => { const { settings } = await chrome.storage.local.get('settings'); await chrome.storage.local.set({ settings: { ...settings, show: 'always' } }); });
  const page = await context.newPage();
  await page.goto(base);
  await page.click('.tab >> text=Consejos');
  await page.check('[name=habit4]');
  await page.waitForSelector('.tip.done >> text=Repasa un poco');
  await shot(page, 'tips');
  await page.click('.tip >> text=Ocultar la traducción');
  await until(async () => (await stored('settings')).show === 'hover', 'applied');
  assert.deepEqual(await stored('habits'), { 4: true });
  await page.click('.tab >> text=Botones');
  await page.waitForSelector('.tv');
  await page.close();
});

test('settings, backup, word list', async () => {
  const page = await context.newPage();
  await page.goto(base);
  await page.click('.settings summary');
  await page.click('text=Iniciar la comprobación');
  await page.waitForSelector('.checks .ok >> text=gpt-7-luna');
  await until(async () => (await page.locator('.checks .busy').count()) === 0, 'all checks end');
  await shot(page, 'settings');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('text=Guardar respaldo')]);
  const backup = fs.readFileSync(await download.path(), 'utf8');
  assert.ok(!backup.includes('sk-test'), 'the key never leaves');
  await page.setInputFiles('input[type=file]', { name: 'v5.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ vocabulaire: [{ id: 7, motPT: 'ainda', traductionES: 'todavía', niveau: 2 }, { id: 8, motPT: 'bolo' }], historique: { '2026-01-01': 5 } })) });
  await page.waitForSelector('text=Palabras encontradas en el respaldo: 2');
  await page.waitForSelector('.word >> text=ainda');
  assert.equal((await stored('cards')).length, 3, 'a word already here is kept as it is');
  await page.fill('[name=search]', 'todavia');
  assert.equal(await page.locator('.word').count(), 1);
  await page.click('.word-text');
  await page.waitForSelector('.details');
  await page.click('.delete');
  await until(async () => (await stored('cards')).length === 2, 'deleted');
  await page.click('.toast >> text=Deshacer');
  await until(async () => (await stored('cards')).length === 3, 'restored');
  await page.selectOption('[name=target]', 'en');
  await page.waitForSelector('text=Tu cuaderno está vacío');
  assert.equal(await page.locator('.tab').count(), 3, 'no verb course');
  await page.close();
});

test('matching game', async () => {
  await setup({ target: 'pt', native: 'es', provider: 'openai', keys: { openai: 'sk-test' } });
  await worker.evaluate(() => chrome.storage.local.set({ cards: ['um', 'dois', 'tres', 'quatro', 'cinco'].map((word, i) => ({ id: `m${i}`, lang: 'pt', word, meaning: `sentido ${i}`, level: 1, due: Date.now() + 9e8 })) }));
  const page = await context.newPage();
  await page.goto(base);
  await page.click('text=Juego de parejas');
  await page.click('.tile >> text=um');
  await page.click('.tile >> text=sentido 1');
  await shot(page, 'match');
  for (const [i, word] of ['um', 'dois', 'tres', 'quatro', 'cinco'].entries()) { await page.click(`.tile >> text=${word}`); await page.click(`.tile >> text=sentido ${i}`); }
  await page.waitForSelector('text=Errores: 1');
  await page.close();
});

test('the quokka lives, reacts, moves and can be hidden', async () => {
  const page = await context.newPage();
  page.on('pageerror', (e) => { page.problem = e; });
  await page.clock.install();
  await page.goto(base);
  const mood = (name) => page.waitForSelector(`.quokka[data-mood="${name}"]`, { timeout: 5000 });
  await mood('wave');
  await page.waitForSelector('.q-bubble.shown >> text=soy Koki');
  await page.clock.runFor(5000);
  await mood('play');                                  // nothing to review: it wants to play
  const wait = async (name) => { for (let i = 0; i < 120; i++) { if (await page.getAttribute('.quokka', 'data-mood') === name) return; await page.clock.runFor(1000); } throw new Error(`never ${name}`); };
  await wait('tired');                                 // nobody there: it yawns, then sleeps
  await wait('sleep');
  await shot(page, 'asleep');
  await page.mouse.move(300, 300);
  await mood('surprised');
  await page.click('.quokka');
  await mood('laugh');
  await page.click('.settings summary');
  for (const name of await page.evaluate(() => Object.keys(Quokka.MOODS))) { await page.click(`[data-show="${name}"]`); await mood(name); }
  await page.evaluate(() => scrollTo(0, 0));
  const place = await page.locator('.quokka').boundingBox();
  await page.mouse.move(place.x + 60, place.y + 80);
  await page.mouse.down();
  await page.mouse.move(200, 500, { steps: 4 });
  await page.mouse.up();
  await until(async () => (await stored('quokkaPlace'))?.right > 700, 'its place is kept');
  await page.fill('[name=quokkaName]', 'Pipoca');
  await page.press('[name=quokkaName]', 'Tab');
  await page.waitForSelector('.quokka[aria-label=Pipoca]');
  await page.click('[name=quokka]');
  await page.waitForSelector('.quokka', { state: 'detached' });
  assert.equal(page.problem, undefined);
  await page.close();
});

test('without a key: Chrome translates; Japanese is cut into words', async () => {
  await setup({ target: 'ja', native: 'en' });
  const page = await open('ja-video-01');
  await page.waitForSelector('.til-word >> text=勉強');
  const words = await page.locator('.til-word').allTextContents();
  assert.ok(words.includes('私') && words.includes('日本語'), words.join('|'));
  // No translation model can be downloaded here: the message says what happens.
  await page.hover('.til-translation');
  await page.waitForSelector('text=/Chrome (cannot translate this pair|is downloading)/');
  // Content scripts live in their own world, so the simulated Translator goes into the notebook page, which shares the same code.
  const notebook = await context.newPage();
  await notebook.addInitScript(() => { globalThis.Translator = { availability: async () => 'available', create: async () => ({ translate: async (x) => `EN(${x})` }) }; });
  await notebook.goto(base);
  assert.deepEqual(await notebook.evaluate(() => Til.translate(['猫'])), { lines: ['EN(猫)'], nonsense: [] });
  await notebook.close();
  await page.close();
});

test('right-to-left languages', async () => {
  await setup({ target: 'en', native: 'ar', provider: 'openai', keys: { openai: 'sk-test' } });
  const page = await context.newPage();
  await page.goto(base);
  await page.waitForSelector('text=دفترك فارغ');
  assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
  await shot(page, 'arabic');
  await setup({ target: 'ar', native: 'fr', provider: 'openai', keys: { openai: 'sk-test' }, show: 'always' });
  const video = await open('ar-video-01');
  await video.waitForSelector('text=ES مرحبا');
  await shot(video, 'youtube-arabic');
  await video.close();
  await page.close();
});
