// The extension, unchanged, in a real Firefox, with a fake YouTube and a fake AI.
// FIREFOX=/path/to/firefox GECKODRIVER=/path/to/geckodriver node --test tests/firefox.test.js   (also needs openssl and zip)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { VIDEO, CAPTIONS, PAGE } = require('./fakes.js');
const { FIREFOX, GECKODRIVER, SHOTS } = process.env;
if (!FIREFOX || !GECKODRIVER) { test('firefox', { skip: 'set FIREFOX and GECKODRIVER' }, () => {}); return; }

const UUID = '11111111-2222-4333-8444-555555555555';
const NOTEBOOK = `moz-extension://${UUID}/src/notebook.html`;
const PORT = 4460;
let dir, driver, session, sites, proxy;
const asked = [];

function reply(d) {
  if (d.test) return { ok: true };
  if (d.lines) return { translations: Object.fromEntries(Object.entries(d.lines).map(([n, x]) => [n, `EN ${x}`])), nonsense: [] };
  if (d.lemma) return { forms: [d.lemma, `${d.lemma}s`] };
  if (d.meaning) return { sentence: `Eu quero ${d.word} agora.`, translation: `I want ${d.meaning} now.` };
  return { exists: true, lemma: d.word, meaning: `en-${d.word}`, meaning_in_sentence: `en-${d.word}`, pos: 'noun', frequency: 60 };
}
function site(req, res) {
  let body = '';
  req.on('data', (c) => { body += c; }).on('end', () => {
    const url = new URL(req.url, `https://${req.headers.host}`);
    const send = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (url.hostname === 'api.openai.com') { // no CORS header: only the extension's permission lets this through
      if (url.pathname.endsWith('/models')) return send({ data: [{ id: 'gpt-6-luna' }] });
      const data = JSON.parse(JSON.parse(body).messages[1].content);
      asked.push(data);
      return send({ choices: [{ message: { content: JSON.stringify(reply(data)) } }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
    }
    if (url.hostname !== 'www.youtube.com') { res.writeHead(404); return res.end(); }
    if (url.pathname === '/video.webm') { res.writeHead(200, { 'Content-Type': 'video/webm', 'Content-Length': VIDEO.length }); return res.end(VIDEO); }
    if (url.pathname === '/api/timedtext') {
      const events = (CAPTIONS[url.searchParams.get('lang')] || []).map((x, i) => ({ tStartMs: i * 4000, dDurationMs: 6000, segs: [{ utf8: x }] }));
      return res.end(url.searchParams.get('pot') && url.searchParams.get('fmt') === 'json3' ? JSON.stringify({ events }) : '');
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(PAGE);
  });
}

async function wd(method, url, body) {
  const r = await (await fetch(`http://127.0.0.1:${PORT}${session ? `/session/${session}` : ''}${url}`, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })).json();
  if (r.value?.error) throw Object.assign(new Error(`${url}: ${r.value.message}`), { code: r.value.error });
  return r.value;
}
const go = (url) => wd('POST', '/url', { url });
const js = (script, ...args) => wd('POST', '/execute/sync', { script, args });
const later = (script, ...args) => wd('POST', '/execute/async', { script, args });
const until = async (check, what) => { let last; for (let i = 0; i < 80; i++) { try { const r = await check(); if (r) return r; } catch (e) { last = e; } await new Promise((r) => setTimeout(r, 100)); } throw new Error(`never happened: ${what} ${last?.message || ''}`); };
const find = (css) => until(async () => { const el = Object.values(await wd('POST', '/element', { using: 'css selector', value: css }))[0]; return await wd('GET', `/element/${el}/displayed`) && el; }, css);
const click = (css) => until(async () => { await wd('POST', `/element/${await find(css)}/click`, {}); return true; }, `click ${css}`); // again if the page was just redrawn
const type = async (css, text) => wd('POST', `/element/${await find(css)}/value`, { text });
const hover = async (css) => wd('POST', '/actions', { actions: [{ type: 'pointer', id: 'm', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', duration: 60, x: 0, y: 0, origin: { 'element-6066-11e4-a52e-4f735466cecf': await find(css) } }] }] });
const text = (words) => until(() => js('return document.body.innerText.includes(arguments[0])', words), words);
const shot = async (name) => SHOTS && fs.writeFileSync(path.join(SHOTS, `firefox-${name}.png`), Buffer.from(await wd('GET', '/screenshot'), 'base64'));

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'til-ff-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'k.pem', '-out', 'c.pem', '-days', '2', '-subj', '/CN=www.youtube.com', '-addext', 'subjectAltName=DNS:www.youtube.com,DNS:api.openai.com'], { cwd: dir, stdio: 'ignore' });
  execFileSync('zip', ['-qr', path.join(dir, 'til.xpi'), 'manifest.json', 'src', 'locales', 'icons', 'fonts'], { cwd: path.join(__dirname, '..') });
  sites = https.createServer({ key: fs.readFileSync(path.join(dir, 'k.pem')), cert: fs.readFileSync(path.join(dir, 'c.pem')) }, site);
  await new Promise((r) => sites.listen(0, '127.0.0.1', r));
  proxy = http.createServer().on('connect', (_req, socket) => { // every address leads to the fake sites
    const to = net.connect(sites.address().port, '127.0.0.1', () => { socket.write('HTTP/1.1 200 OK\r\n\r\n'); to.pipe(socket).pipe(to); });
    to.on('error', () => socket.destroy()); socket.on('error', () => to.destroy());
  });
  await new Promise((r) => proxy.listen(0, '127.0.0.1', r));
  driver = spawn(GECKODRIVER, ['--port', String(PORT), '--allow-system-access'], { stdio: 'ignore', env: { ...process.env, LD_LIBRARY_PATH: path.dirname(FIREFOX) } });
  await until(async () => (await wd('GET', '/status')).ready, 'geckodriver');
  const created = await wd('POST', '/session', { capabilities: { alwaysMatch: {
    acceptInsecureCerts: true,
    proxy: { proxyType: 'manual', sslProxy: `127.0.0.1:${proxy.address().port}` },
    'moz:firefoxOptions': { binary: FIREFOX, args: ['-headless', '--width=1120', '--height=900'], prefs: {
      'extensions.webextensions.uuids': JSON.stringify({ 'til@lebretonpablo-dev.github.io': UUID }), 'intl.accept_languages': 'en-US', 'media.autoplay.default': 0 } },
  } } });
  session = created.sessionId;
  await wd('POST', '/moz/addon/install', { path: path.join(dir, 'til.xpi'), temporary: true });
});
after(async () => {
  await wd('DELETE', '').catch(() => {});
  driver?.kill(); proxy?.close(); sites?.close(); sites?.closeAllConnections();
  if (dir) fs.rmSync(dir, { recursive: true, force: true });
});

test('the notebook opens on install, and says that Firefox needs an AI', async () => {
  const tabs = await until(async () => { const all = await wd('GET', '/window/handles'); return all.length > 1 && all; }, 'tab of the notebook');
  await wd('POST', '/window', { handle: tabs.at(-1) });
  await until(async () => (await wd('GET', '/url')) === NOTEBOOK, NOTEBOOK);
  await text('Learn a language');
  await js(`[...document.querySelectorAll('.chip')].find((x) => x.textContent === 'Português (Brasil)').click()`);
  await click('.welcome > .main:not(:disabled)');
  await text('Firefox has no free translation built in');
  assert.equal(await js('return document.body.innerText.includes("Chrome")'), false);
  await shot('ai');
});

test('the AI key is checked for real', async () => {
  await js(`[...document.querySelectorAll('.ai')].find((x) => x.textContent.includes('OpenAI')).click()`);
  await type('[name=key-openai]', 'sk-test-1234567890');
  await find('.status .fine');
  assert.equal(await later('chrome.storage.local.get("settings").then((r) => arguments[0](r.settings.keys.openai))'), 'sk-test-1234567890');
});

test('on YouTube: subtitles, dictionary, saved word', async () => {
  await go('https://www.youtube.com/watch?v=pt-firefox-1');
  await click('.til-start');
  await find('.til-word');
  await js(`const v = document.querySelector('video'); v.pause(); v.currentTime = 5;`);
  await until(() => js(`return [...document.querySelectorAll('.til-word')].some((w) => w.textContent === 'cenoura')`), 'second line');
  await js(`[...document.querySelectorAll('.til-word')].find((w) => w.textContent === 'cenoura').id = 'the-word'`);
  await hover('#the-word');
  await until(() => js(`return document.querySelector('#til-tip')?.innerText.includes('en-cenoura')`), 'dictionary');
  await shot('youtube');
  await click('#til-tip .til-main');
  await hover('.til-translation');
  await until(() => js(`return document.querySelector('.til-translation').innerText.includes('EN bolo de cenoura muito bom.')`), 'translation');
  await until(() => asked.some((d) => d.lemma === 'cenoura' || d.word === 'cenoura'), 'question to the AI');
});

test('the word is in the notebook, and can be reviewed', async () => {
  await go(NOTEBOOK);
  await text('cenoura');
  assert.equal(await later('chrome.storage.local.get("cards").then((r) => arguments[0](r.cards.length))'), 1);
  await later('chrome.storage.local.get("cards").then(({ cards }) => chrome.storage.local.set({ cards: [{ ...cards[0], due: 1, stability: 3, difficulty: 5, level: 2, last: Date.now() - 3 * 864e5 }] })).then(arguments[0])');
  await go(NOTEBOOK);
  await click('.page .row .main');
  await type('.typed', 'cenoura\uE007');
  await find('.verdict.good');
  await shot('review');
});

test('the icon goes back to the open notebook instead of opening another', async () => {
  const before = (await wd('GET', '/window/handles')).length;
  await later('chrome.runtime.sendMessage({ type: "openNotebook" }).then(arguments[0])');
  assert.equal((await wd('GET', '/window/handles')).length, before);
});
