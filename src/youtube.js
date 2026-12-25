// On YouTube: the Til button, clickable subtitles, their translation and the dictionary.
(async () => {
  const { h, fill, t, language, normalize } = Til;
  const AHEAD = 180;       // seconds translated in advance when the translation is always shown
  const BATCH = 14;

  let settings = await Til.readSettings();
  let cards = (await chrome.storage.local.get({ cards: [] })).cards;
  await Til.loadStrings(Til.uiLanguage(settings));

  const ui = {};           // elements on the page
  let videoId = null;
  let hidden = false;      // the button was closed on this video
  let run = null;          // subtitles being shown: { lines, current, revealed, … }
  let status = null;       // { loading } or { error }
  let tip = null;          // open dictionary: { el, word, resume }

  const player = () => document.getElementById('movie_player') || document.querySelector('.html5-video-player');
  const video = () => player()?.querySelector('video');
  const errorText = (failure) => Til.errorText(failure, settings);
  const button = (label, onclick, cls = '', title = '') => h('button', { type: 'button', class: `til-btn ${cls}`, title, onclick }, label);
  const known = () => new Set(cards.filter((c) => c.lang === settings.target).flatMap(Til.formsOf));

  chrome.storage.onChanged.addListener(async (changes) => {
    if (changes.cards) { cards = changes.cards.newValue || []; markKnown(); tip?.refresh?.(); }
    if (changes.settings) {
      const before = settings;
      settings = Til.completeSettings(changes.settings.newValue);
      if (Til.uiLanguage(before) !== Til.uiLanguage(settings)) await Til.loadStrings(Til.uiLanguage(settings));
      if (before.target !== settings.target || before.native !== settings.native) stop();
      drawWidget();
      drawTranslation();
    }
  });

  // ------------------------------------------------------------ life cycle: YouTube changes video without reloading
  function checkPage() {
    const url = new URL(location.href);
    const id = url.pathname === '/watch' ? url.searchParams.get('v') : url.pathname.match(/^\/live\/([\w-]{11})/)?.[1] || null;
    if (id !== videoId) { stop(); ui.widget?.remove(); videoId = id; hidden = false; }
    if (!id || hidden || !player() || ui.widget?.isConnected) return;
    ui.widget = h('div', { id: 'til-widget', dir: 'auto' });
    keepClicks(ui.widget);
    player().append(ui.widget);
    drawWidget();
  }
  // Clicks on our elements must not pause the video or switch to full screen.
  const keepClicks = (el) => ['click', 'dblclick'].forEach((type) => el.addEventListener(type, (e) => e.stopPropagation()));

  function drawWidget() {
    if (!ui.widget) return;
    const notebook = button(t('open_notebook'), () => Til.ask({ type: 'openNotebook' }), 'til-main');
    if (status?.loading) fill(ui.widget, h('span', { class: 'til-pill til-wait' }, t('loading')), button(t('stop'), stop));
    else if (status?.error) {
      fill(ui.widget, h('div', { class: 'til-panel' }, h('p', {}, errorText(status)),
        status.error === 'setup' ? notebook : button(t('retry'), start, 'til-main'),
        ['no_captions', 'captions_blocked'].includes(status.error) && button(t('import_subs'), chooseFile), button(t('close'), stop)));
    } else if (run) {
      fill(ui.widget,
        h('span', { class: `til-pill ${run.waiting ? 'til-wait' : ''}`, title: run.automatic ? t('automatic') : null }, run.waiting ? t('translating') : language(settings.target).name),
        button('⏮', () => jump(-1), 'til-square', t('previous')),
        button('↺', () => jump(0), 'til-square', t('repeat')),
        button('⏭', () => jump(1), 'til-square', t('next_line')),
        button(settings.native.toUpperCase(), toggleTranslation, settings.show === 'hover' ? 'til-off' : '', t('toggle_translation')),
        button(t('stop'), stop),
        button('⚙', () => Til.ask({ type: 'openNotebook' }), 'til-square', t('open_notebook')),
        run.error && h('p', { class: 'til-error' }, errorText(run.error)));
    } else {
      fill(ui.widget, button([h('b', { class: 'til-logo' }, 'ã'), t('start')], start, 'til-main til-start'),
        button('✕', () => { hidden = true; ui.widget.remove(); }, 'til-square', t('close')));
    }
  }

  const toggleTranslation = () => chrome.storage.local.set({ settings: { ...settings, show: settings.show === 'hover' ? 'always' : 'hover' } });

  /** Plays the previous (-1), current (0) or next (1) sentence. */
  function jump(step) {
    const line = run.lines[Math.max(0, (run.current >= 0 ? run.current : run.last) + step)];
    if (line) { closeTip(false); run.video.currentTime = Math.max(0, line.start - (step > 0 ? 0 : 0.1)); play(); }
  }

  // ------------------------------------------------------------ start / stop
  function askPage(codes) {
    return new Promise((resolve) => {
      const id = Til.newId();
      const finish = (answer) => { window.removeEventListener('message', listen); clearTimeout(timer); resolve(answer); };
      const listen = ({ source, data }) => { if (source === window && data?.til === 'captions' && data.id === id) finish(data); };
      const timer = setTimeout(() => finish({ error: 'captions_blocked' }), 45000);
      window.addEventListener('message', listen);
      window.postMessage({ til: 'get-captions', id, videoId, codes }, location.origin);
    });
  }

  /** No subtitles, or YouTube changed something: the user can bring a file. */
  function chooseFile() {
    h('input', { type: 'file', accept: '.srt,.vtt', onchange: async (e) => {
      const lines = Til.parseSubtitles(await e.target.files[0].text());
      if (lines.length) start(null, lines);
    } }).click();
  }

  async function start(_event, ownLines = null) {
    if (!settings.target || !settings.native) { status = { error: 'setup' }; drawWidget(); return; }
    if (!Til.hasAI(settings)) Til.localTranslator(settings.target, settings.native).catch(() => {}); // here because Chrome wants a click
    const mine = status = { loading: true };
    drawWidget();

    const store = `subs:${videoId}:${settings.target}:${settings.native}`;
    let data = ownLines ? { lines: ownLines } : (await chrome.storage.local.get(store))[store];
    if (!data) {
      const lang = language(settings.target);
      const answer = await askPage([lang.speech, lang.code, ...(lang.captions || [])]);
      if (status !== mine) return;
      if (answer.error) { status = answer; drawWidget(); return; }
      const lines = answer.lines.map((l) => ({ ...l, text: Til.cleanLine(l.text) })).filter((l) => l.text);
      lines.forEach((l, i) => { if (lines[i + 1]) l.end = Math.min(l.end, lines[i + 1].start); });
      data = { lines, automatic: answer.automatic };
    }
    if (status !== mine) return;
    status = null;
    run = { ...data, store, current: -1, last: -1, revealed: -1, waiting: false, pending: new Set(), error: null };

    ui.pt = h('div', { class: 'til-line', dir: 'auto', lang: settings.target, onmouseover: (e) => hoverWord(e.target), onmouseout: () => clearTimeout(run?.hoverTimer) });
    ui.tr = h('div', { class: 'til-translation', dir: 'auto', onmouseenter: reveal, onclick: reveal, onmouseleave: () => { if (run?.pausedForTranslation) { run.pausedForTranslation = false; play(); } } });
    ui.subtitles = h('div', { id: 'til-subtitles' }, h('div', { class: 'til-box' }, ui.pt, ui.tr));
    keepClicks(ui.subtitles);
    player().append(ui.subtitles);
    player().classList.add('til-on');
    run.video = video();
    run.video.addEventListener('pause', onPause);
    run.timer = setInterval(sync, 120);
    drawWidget();
    sync();
  }

  function stop() {
    status = null;
    closeTip(false);
    if (run) {
      clearInterval(run.timer);
      run.video.removeEventListener('pause', onPause);
      save();
      run = null;
    }
    ui.subtitles?.remove();
    player()?.classList.remove('til-on');
    drawWidget();
  }

  /** Keeps the translations of the last 40 videos, so nothing is paid twice. */
  async function save() {
    const { store, lines, automatic } = run;
    if (!lines.some((l) => l.tr)) return;
    const { subsIndex = [] } = await chrome.storage.local.get('subsIndex');
    const index = [store, ...subsIndex.filter((k) => k !== store)];
    await chrome.storage.local.set({ [store]: { lines, automatic }, subsIndex: index.slice(0, 40) });
    await chrome.storage.local.remove(index.slice(40));
  }

  // ------------------------------------------------------------ in step with the video
  const pause = () => { run.ownPause = true; run.video.pause(); };
  const play = () => run?.video.play().catch(() => {});

  function sync() {
    const now = run.video.currentTime;
    let i = run.lines.findIndex((l) => l.start <= now && now < l.end + 0.6);
    while (i >= 0 && run.lines[i + 1]?.start <= now) i++;
    if (i !== run.current && !tip) {
      run.current = i;
      if (i >= 0) run.last = i;
      run.revealed = -1;
      ui.subtitles.classList.toggle('til-visible', i >= 0);
      if (i >= 0) {
        fill(ui.pt, Til.tokenize(run.lines[i].text, settings.target).map((p) => (p.word ? h('span', { class: 'til-word', 'data-word': p.word }, p.text) : p.text)));
        markKnown();
        drawTranslation();
      }
    }
    if (settings.show === 'always') translateAhead(now);
  }

  function markKnown() {
    const words = known();
    ui.pt?.querySelectorAll('.til-word').forEach((el) => el.classList.toggle('til-known', words.has(normalize(el.dataset.word))));
  }

  // ------------------------------------------------------------ translation
  function drawTranslation() {
    const line = run?.lines[run.current];
    if (!line) return;
    const shown = settings.show === 'always' || run.revealed === run.current;
    ui.tr.className = `til-translation ${shown ? '' : 'til-veil'} ${shown && line.nonsense ? 'til-nonsense' : ''}`;
    ui.pt.classList.toggle('til-nonsense', Boolean(line.nonsense));
    ui.tr.textContent = !shown ? settings.native.toUpperCase()
      : line.nonsense ? t('nonsense', { lang: language(settings.target).name })
        : line.tr || (run.error ? errorText(run.error) : '…');
  }

  /** Shows the translation of the current line; asks for it if needed. */
  function reveal(event) {
    if (!run || run.current < 0 || settings.show === 'always') return;
    if (event && !run.video.paused) { pause(); run.pausedForTranslation = true; }
    run.revealed = run.current;
    drawTranslation();
    translateLines([run.current]);
  }

  function onPause() {
    if (!run.ownPause) reveal(); // the user paused: probably did not understand
    run.ownPause = false;
  }

  function translateAhead(now) {
    if (run.pending.size || run.retryAt > Date.now()) return;
    const todo = run.lines.map((l, i) => i).filter((i) => {
      const l = run.lines[i];
      return l.end > now && l.start < now + AHEAD && !l.tr && (l.tries || 0) < 4;
    });
    if (!todo.length) return;
    const urgent = run.lines[todo[0]].start < now + 10;
    translateLines(todo.slice(0, urgent ? 6 : BATCH));
    if (run.lines[todo[0]].start <= now && !run.video.paused && !run.lines[todo[0]].tries) { pause(); run.waiting = true; drawWidget(); }
  }

  async function translateLines(indexes) {
    const mine = run;
    const todo = indexes.filter((i) => !mine.lines[i].tr && !mine.pending.has(i));
    if (!todo.length) return;
    todo.forEach((i) => mine.pending.add(i));
    const around = (from, to) => mine.lines.slice(Math.max(0, from), Math.max(0, to)).map((l) => l.text);
    const answer = await Til.translate(todo.map((i) => mine.lines[i].text), { before: around(todo[0] - 2, todo[0]), after: around(todo.at(-1) + 1, todo.at(-1) + 3) });
    todo.forEach((i, n) => {
      const line = mine.lines[i];
      mine.pending.delete(i);
      if (answer.lines?.[n]) { line.tr = answer.lines[n]; if (answer.nonsense.includes(n)) line.nonsense = true; } else if (answer.error !== 'downloading') line.tries = (line.tries || 0) + 1;
    });
    if (run !== mine) return;
    run.error = answer.error ? answer : null;
    run.retryAt = answer.error ? Date.now() + 5000 : 0;
    if (run.waiting) { run.waiting = false; play(); }
    drawWidget();
    drawTranslation();
  }

  // ------------------------------------------------------------ dictionary
  function hoverWord(el) {
    clearTimeout(run?.hoverTimer);
    if (el.classList.contains('til-word') && el !== tip?.word) run.hoverTimer = setTimeout(() => openTip(el), 300);
  }

  async function openTip(el) {
    const resume = tip ? tip.resume : !run.video.paused;
    closeTip(false);
    if (resume) pause();
    const box = h('div', { id: 'til-tip', dir: 'auto' });
    keepClicks(box);
    player().append(box);
    el.classList.add('til-hovered');
    const mine = tip = { el: box, word: el, resume };
    const line = run.lines[run.current];
    const twins = [...ui.pt.querySelectorAll('.til-word')].filter((w) => Til.sameWord(w.dataset.word, el.dataset.word));
    const seen = el.dataset.word;
    const context = { seen, sentence: Til.sentenceAround(run.lines, run.current, seen, settings.target, twins.indexOf(el)), line, videoId, time: line.start };
    drawTip(h('p', { class: 'til-quiet' }, `${seen}…`));

    const entry = await Til.lookup(seen, context.sentence);
    if (tip !== mine) return;
    if (entry.error) { drawTip(h('p', {}, errorText(entry))); return; }
    mine.refresh = () => drawEntry(entry, context);
    mine.refresh();
  }

  function drawTip(...content) {
    fill(tip.el, content);
    // Above the word, inside the player.
    const frame = player().getBoundingClientRect();
    const word = tip.word.getBoundingClientRect();
    tip.el.style.maxHeight = `${Math.max(120, word.top - frame.top - 16)}px`;
    const left = word.left + word.width / 2 - frame.left - tip.el.offsetWidth / 2;
    tip.el.style.left = `${Math.max(8, Math.min(left, frame.width - tip.el.offsetWidth - 8))}px`;
    tip.el.style.bottom = `${frame.bottom - word.top + 6}px`;
  }

  function drawEntry(e, context, error = '') {
    const inTarget = (text) => h('span', { class: 'til-serif', lang: settings.target, dir: 'auto' }, text);
    if (!e.exists) { drawTip(inTarget(context.seen), h('p', { class: 'til-note' }, t('not_a_word', { lang: language(settings.target).name }))); return; }
    const card = Til.findCard(cards.filter((c) => c.lang === settings.target), { lemma: e.lemma, seen: context.seen, pos: e.pos });
    drawTip(
      h('header', {},
        h('span', { class: 'til-lemma', lang: settings.target }, e.lemma),
        button('🔊', () => Til.speak(e.lemma, settings.target), 'til-square til-plain', t('listen')),
        card ? button(t('remove'), () => Til.ask({ type: 'removeCards', ids: [card.id] }), 'til-small') : button(t('save'), () => saveWord(e, context), 'til-main til-small')),
      error && h('p', { class: 'til-note' }, error),
      e.corrected && h('p', { class: 'til-note' }, t('corrected', { seen: context.seen, word: e.corrected })),
      h('p', { class: 'til-meaning' }, h('b', {}, e.meaningInSentence), !Til.sameWord(e.meaning, e.meaningInSentence) && h('small', {}, ` (${e.lemma}: ${e.meaning})`)),
      e.basic && h('p', { class: 'til-quiet' }, e.why.error === 'no_key' ? t('free_mode') : `${errorText(e.why)} ${t('simple_instead')}`),
      e.pronunciation && h('p', { class: 'til-quiet' }, `${t('pronounced')} `, h('b', {}, e.pronunciation)),
      e.falseFriend && h('p', { class: 'til-trap' }, t('false_friend', e.falseFriend)),
      e.grammar && h('p', { class: 'til-quiet' }, e.grammar),
      e.definition && inTarget(e.definition),
      e.otherMeanings?.length > 0 && h('p', { class: 'til-quiet' }, `${t('other_meanings')} ${e.otherMeanings.join(', ')}`),
      e.synonyms?.length > 0 && h('p', { class: 'til-quiet' }, `${t('synonyms')} `, inTarget(e.synonyms.join(', '))),
      e.frequency != null && h('p', { class: 'til-quiet' }, `${t('frequency')} ${e.frequency} %`, h('span', { class: 'til-bar' }, h('i', { style: `width:${e.frequency}%` }))),
      e.examples?.length > 0 && h('ul', {}, e.examples.map((x) => h('li', {}, inTarget(x.text), h('small', {}, x.translation)))));
  }

  async function saveWord(e, context) {
    const { sentence, line } = context;
    const translation = (sentence === line.text && line.tr) || (await Til.translate([sentence])).lines?.[0] || '';
    const answer = await Til.ask({ type: 'saveCard', card: Til.makeCard(e, { ...context, lang: settings.target, translation }) });
    if (answer.error && tip) drawEntry(e, context, errorText(answer));
  }

  function closeTip(resume = true) {
    if (!tip) return;
    tip.el.remove();
    tip.word.classList.remove('til-hovered');
    const play_ = resume && tip.resume;
    tip = null;
    if (play_) play();
  }

  // Closes the dictionary when the mouse leaves both the word and the box.
  let closing = null;
  document.addEventListener('mousemove', (e) => {
    if (!tip) return;
    const inside = tip.el.contains(e.target) || tip.word.contains(e.target);
    if (inside) { clearTimeout(closing); closing = null; } else closing ??= setTimeout(() => { closing = null; closeTip(); }, 350);
  });

  document.addEventListener('yt-navigate-finish', checkPage);
  const watch = setInterval(() => {
    if (chrome.runtime?.id) checkPage();
    else { clearInterval(watch); stop(); ui.widget?.remove(); } // the extension was reloaded: leave the page clean
  }, 1500);
  checkPage();
})();
