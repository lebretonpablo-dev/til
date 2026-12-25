// The notebook: welcome screen, word list, reviews and settings.
// Each screen is a function that draws itself into #app.
(async () => {
  const { h, fill, t, language, GRADE } = Til;
  const Quokka = globalThis.Quokka;
  const app = document.getElementById('app');
  const SESSION = 20;      // words per session

  let state = {};          // { settings, cards (of the language being learned), days, verbs, spent }
  let session = null;      // review in progress
  let tab = 'words';
  let search = '';
  let message = '';
  let setup = 0;           // first screens: 1 languages, 2 AI, 3 try it, 4 the buttons of YouTube
  let opened = null;       // word whose details are shown

  async function load() {
    const data = await chrome.storage.local.get({ cards: [], days: {}, verbs: null, spent: null, notice: null, engines: {}, habits: {} });
    const settings = await Til.readSettings();
    await Til.loadStrings(Til.uiLanguage(settings));
    state = { ...data, settings, cards: data.cards.filter((c) => c.lang === settings.target) };
    document.documentElement.lang = Til.uiLanguage(settings);
    document.documentElement.dir = language(Til.uiLanguage(settings)).rtl ? 'rtl' : 'ltr';
  }
  /** The quokka is on the page, or not, as chosen in the settings. */
  async function placeQuokka() {
    if (!state.settings.quokka) { Quokka.stop(); return; }
    const { quokkaPlace } = await chrome.storage.local.get('quokkaPlace');
    Quokka.start({ name: state.settings.quokkaName, position: quokkaPlace, moved: (place) => chrome.storage.local.set({ quokkaPlace: place }) });
  }
  const saveSettings = (change) => chrome.storage.local.set({ settings: { ...state.settings, ...change } });
  const redraw = () => { if (setup) welcome(); else if (!session) home(); };
  chrome.storage.onChanged.addListener(async (changes) => {
    const changed = (...keys) => keys.some((k) => changes[k]);
    if (!changed('cards', 'settings', 'days', 'verbs', 'notice', 'habits', 'spent', 'engines')) return;
    await load();
    if (changed('settings')) placeQuokka();
    if (changed('cards', 'settings', 'days', 'verbs', 'notice', 'habits')) redraw();
  });

  /** A short message at the bottom, with a button to undo. */
  function toast(text, label, action) {
    document.querySelector('.toast')?.remove();
    const el = h('div', { class: 'toast', role: 'status' }, text, label && button(label, () => { el.remove(); action(); }, 'mini'));
    document.body.append(el);
    setTimeout(() => el.remove(), 8000);
  }
  function removeCard(card) {
    Til.ask({ type: 'removeCards', ids: [card.id] });
    Quokka.feel('wave', t('q_deleted'));
    toast(t('deleted', { word: card.word }), t('undo'), () => { Quokka.feel('happy'); Til.ask({ type: 'importCards', cards: [card] }); });
  }

  const button = (label, onclick, cls = 'main', props = {}) => h('button', { type: 'button', class: cls, onclick, ...props }, label);
  const inTarget = (text, cls = '') => h('span', { class: `learned ${cls}`, lang: state.settings.target, dir: 'auto' }, text);
  const listenButton = (text) => button('🔊', () => Til.speak(text, state.settings.target), 'round', { title: t('listen'), 'aria-label': t('listen') });
  const bars = (level) => h('span', { class: 'bars', role: 'img', 'aria-label': `${Math.min(level, 5)}/5` }, [1, 2, 3, 4, 5].map((n) => h('i', { class: n <= level ? 'on' : null })));
  const errorText = (failure) => Til.errorText(failure, state.settings);
  const date = () => Til.uiLanguage(state.settings);
  const canListen = () => speechSynthesis.getVoices().some((v) => v.lang.startsWith(language(state.settings.target).speech.slice(0, 2)));

  // ------------------------------------------------------------ first screen
  function languageSelect(value, onchange, name) {
    return h('select', { name, onchange: (e) => onchange?.(e.target.value) },
      !value && h('option', { value: '' }, '—'),
      Til.LANGUAGES.map((l) => h('option', { value: l.code, selected: l.code === value }, l.name)));
  }

  const uiSelect = () => h('select', { name: 'ui', onchange: (e) => saveSettings({ ui: e.target.value }) },
    h('option', { value: '' }, t('same_as_mine')),
    Til.LANGUAGES.filter((l) => l.ui).map((l) => h('option', { value: l.code, selected: l.code === state.settings.ui }, l.name)));
  const aiGuide = () => globalThis.AIGuide.guide({ state, button, saveSettings, errorText });

  function welcome() {
    const s = state.settings;
    const go = (step) => () => { setup = step; redraw(); };
    const ready = s.target && s.native && s.target !== s.native;
    const screens = {
      1: () => [
        h('p', { class: 'lead' }, t('welcome')),
        h('label', {}, t('my_language'), languageSelect(s.native, (native) => saveSettings({ native }), 'native')),
        h('div', { class: 'wide' }, h('b', {}, t('learning')), h('div', { class: 'chips' }, Til.LANGUAGES.filter((l) => l.code !== s.native).map((l) =>
          button(l.name, () => saveSettings({ target: l.code }), `chip ${l.code === s.target ? 'on' : ''}`, { 'aria-pressed': String(l.code === s.target), lang: l.code })))),
        h('label', {}, t('ui_language'), uiSelect()),
        button(t('next'), go(2), 'main', { disabled: !ready }),
      ],
      2: () => [
        h('h2', {}, t('ai_title')), h('p', { class: 'lead' }, t('ai_text')), compareAI(), aiGuide(),
        h('p', { class: 'row' }, button(t(Til.hasAI(s) ? 'next' : 'without_ai'), () => {
          if (!Til.hasAI(s)) Til.localTranslator(s.target, s.native).catch(() => {});
          go(3)();
        }, Til.hasAI(s) ? 'main' : 'plain'), button(t('back_step'), go(1), 'link')),
      ],
      3: () => [
        h('h2', {}, t('demo_title')), h('p', { class: 'lead' }, t('demo_text')),
        clickableSentence(language(s.target).sample, { save: true }),
        h('p', { class: 'row' }, button(t('next'), go(4)), button(t('back_step'), go(2), 'link')),
      ],
      4: () => [
        h('h2', {}, t('tour_title')), h('p', { class: 'lead' }, t('tour_text')),
        globalThis.Help.tour({ state, button }, h('a', { class: 'main', href: 'https://www.youtube.com', target: '_blank', onclick: () => { setup = 0; setTimeout(home); } }, t('open_youtube'))),
        button(t('back'), () => { setup = 0; home(); }, 'link'),
      ],
    };
    fill(app, h('main', { class: 'card welcome' },
      h('h1', {}, h('span', { class: 'logo' }, 'ã'), 'Til'),
      h('ol', { class: 'dots', 'aria-label': `${setup} / 4` }, [1, 2, 3, 4].map((n) => h('li', { class: n <= setup ? 'on' : null }))),
      screens[setup]()));
  }

  /** What Til does without an AI and with one. */
  const compareAI = () => {
    const column = (title, kind, keys) => h('div', { class: kind }, h('b', {}, t(title)), h('ul', {}, keys.map((k) => h('li', {}, t(k)))));
    return h('div', { class: 'compare' },
      column('cmp_without', 'without', [Til.needsAI ? 'need_ai' : 'cmp_basic', 'cmp_same']),
      column('cmp_with', 'with', ['cmp_meaning', 'cmp_details', 'cmp_subtitles', 'cmp_new']),
      h('p', { class: 'small' }, t('cmp_cost')));
  };

  /** A sentence whose words can be clicked to see their meaning, here with the user's own AI. */
  let lastSentence = {}; // kept when the page is redrawn, so an explanation does not vanish while it is being read
  function clickableSentence(sentence, { save = false, except = '' } = {}) {
    const { target } = state.settings;
    const key = [sentence, target, state.settings.native, date(), save, except].join('|');
    if (lastSentence.key === key) return lastSentence.el;
    const answer = h('div', { class: 'meaning', 'aria-live': 'polite' }, h('p', { class: 'small' }, t('click_words')));
    const explain = async (word, el) => {
      line.querySelectorAll('.on').forEach((x) => x.classList.remove('on'));
      el.classList.add('on');
      fill(answer, h('p', { class: 'busy' }, `${word}…`));
      const entry = await Til.lookup(word, sentence);
      if (!el.classList.contains('on')) return;
      const known = !entry.error && Til.findCard(state.cards, { lemma: entry.lemma, seen: word, pos: entry.pos });
      fill(answer, entry.error ? h('p', { class: 'error' }, errorText(entry)) : !entry.exists ? h('p', {}, t('not_a_word', { lang: language(target).name })) : [
        h('p', { class: 'row' }, inTarget(entry.lemma, 'strong'), h('b', { class: 'yellow' }, entry.meaningInSentence), listenButton(word),
          save && !known && button(t('save'), async (e) => {
            e.target.disabled = true;
            const translation = (await Til.translate([sentence])).lines?.[0] || '';
            await Til.ask({ type: 'saveCard', card: Til.makeCard(entry, { lang: target, seen: word, sentence, translation }) });
            toast(t('saved', { word: entry.lemma }));
            Quokka.feel('eat', t('q_saved'));
          }, 'mini')),
        entry.grammar && h('p', { class: 'small' }, entry.grammar),
        entry.definition && h('p', {}, inTarget(entry.definition)),
        entry.basic && h('p', { class: 'small' }, entry.why.error === 'no_key' ? t('free_mode') : `${errorText(entry.why)} ${t('simple_instead')}`)]);
    };
    const line = h('p', { class: 'sentence learned', lang: target, dir: 'auto' }, Til.tokenize(sentence, target).map((p) => (p.word
      ? h('button', { type: 'button', class: `touch ${Til.sameWord(p.word, except) ? 'answered' : ''}`, onclick: (e) => explain(p.word, e.currentTarget) }, p.text) : p.text)));
    lastSentence = { key, el: h('div', { class: 'wide' }, line, answer) };
    return lastSentence.el;
  }

  // ------------------------------------------------------------ home
  function home() {
    session = null;
    Quokka.calm(false);
    if (!state.settings.target || !state.settings.native) {
      setup = 1;
      if (!state.settings.native) state.settings.native = Til.LANGUAGES.find((l) => l.code === navigator.language.slice(0, 2))?.code || 'en';
      welcome();
      return;
    }
    const course = globalThis.VerbCourse.available(state.settings);
    if (!course && tab === 'verbs') tab = 'words';
    const pages = {
      words: () => h('main', { class: 'book' }, today(), wordList()),
      ...(course ? { verbs: () => globalThis.VerbCourse.home(context()) } : {}),
      tour: () => globalThis.Help.tourPage({ state, button }),
      tips: () => globalThis.Help.tipsPage({ state, button, saveSettings, review: () => startReview(state.cards.filter((c) => Til.isDue(c))) }),
    };
    const settingsOpen = app.querySelector('.settings')?.open;
    const focused = document.activeElement?.name;
    fill(app,
      h('header', {},
        h('span', { class: 'logo' }, 'ã'), h('b', { class: 'brand' }, 'Til'),
        h('nav', {}, Object.keys(pages).map((name) => button(t(name), () => { tab = name; home(); }, name === tab ? 'tab on' : 'tab'))),
        h('p', { class: 'stats' },
          h('span', {}, h('b', {}, Til.streak(state.days)), ` ${t('streak')}`),
          h('span', {}, h('b', {}, state.cards.filter(Til.isMastered).length), ` ${t('known_words')}`))),
      notices(),
      pages[tab](),
      settingsPanel(settingsOpen));
    if (focused) app.querySelector(`[name="${focused}"]`)?.focus();
  }

  /** News that need attention: a retired model, a new version of Til. */
  function notices() {
    const { notice } = state;
    return [
      notice && h('p', { class: 'news' }, t(notice.key, notice), button('✕', () => chrome.storage.local.remove('notice'), 'mini', { 'aria-label': t('close') })),
      update && h('p', { class: 'news' }, t('new_version', { v: update.version }), h('a', { href: update.url, target: '_blank' }, t('see_it'))),
    ];
  }

  /** If manifest.json has a GitHub address ("homepage_url"), looks there for a newer version, once per opening. */
  let update = null;
  async function checkUpdate() {
    const { homepage_url: url = '', version } = chrome.runtime.getManifest();
    const repo = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+?)\/?$/.exec(url)?.[1];
    if (!repo) return 'no_address';
    try {
      const latest = (await (await fetch(`https://raw.githubusercontent.com/${repo}/HEAD/manifest.json`, { cache: 'no-store', signal: AbortSignal.timeout(8000) })).json()).version;
      if (latest.localeCompare(version, 'en', { numeric: true }) > 0) { update = { version: latest, url }; redraw(); return 'old'; }
      return 'latest';
    } catch { return 'unknown'; }
  }

  function today() {
    const due = state.cards.filter((c) => Til.isDue(c));
    const done = state.days[Til.isoDay()] || 0;
    const { goal } = state.settings;
    const week = Array.from({ length: 7 }, (_, i) => Date.now() - (6 - i) * Til.DAY);
    return h('section', { class: 'page' },
      h('h1', {}, !state.cards.length ? t('empty_title') : due.length ? t('due_title', { n: due.length }) : t('done_title')),
      h('p', { class: 'lead' }, !state.cards.length ? t('empty_text') : due.length ? t('due_text') : t('done_text')),
      h('p', { class: 'row' },
        due.length > 0 && button(t('review'), () => startReview(due)),
        !due.length && state.cards.length > 0 && button(t('practice'), () => startReview(state.cards, true), 'plain'),
        state.cards.length > 3 && button(t('match'), startMatch, 'plain'),
        !state.cards.length && h('a', { class: 'main', href: 'https://www.youtube.com', target: '_blank' }, t('open_youtube'))),
      h('div', { class: 'goal' },
        h('p', { class: 'row between' }, h('b', {}, t('goal')), h('span', { class: 'quiet' }, `${done} / ${goal}`)),
        h('div', { class: 'meter' }, h('i', { style: `width:${Math.min(100, done / goal * 100)}%` })),
        h('ol', { class: 'week' }, week.map((time) => {
          const n = state.days[Til.isoDay(time)] || 0;
          return h('li', { class: n >= goal ? 'full' : n ? 'some' : null, title: String(n) }, new Date(time).toLocaleDateString(date(), { weekday: 'narrow' }), h('i'));
        }))));
  }

  // ------------------------------------------------------------ word list
  function wordList() {
    const list = h('div', { class: 'scroll' });
    const draw = () => fill(list, search ? null : rareWords(), groups());
    const page = h('section', { class: 'page' },
      h('div', { class: 'row between' }, h('h2', {}, t('my_words')),
        h('input', { type: 'search', name: 'search', placeholder: t('search'), value: search, oninput: (e) => { search = e.target.value; draw(); } })),
      list);
    draw();
    return page;
  }

  function groups() {
    const query = Til.noAccents(search);
    const cards = state.cards.filter((c) => Til.noAccents(`${c.word} ${c.meaning}`).includes(query));
    if (!cards.length) return h('p', { class: 'quiet' }, t(search ? 'no_result' : 'no_words'));
    const kinds = [
      ['group_due', cards.filter((c) => Til.isDue(c))],
      ['group_learning', cards.filter((c) => !Til.isDue(c) && !Til.isMastered(c))],
      ['group_known', cards.filter((c) => !Til.isDue(c) && Til.isMastered(c))],
    ];
    return kinds.filter(([, some]) => some.length).map(([name, some]) => [
      h('h3', {}, `${t(name)} · ${some.length}`),
      h('ul', {}, some.sort((a, b) => a.word.localeCompare(b.word, state.settings.target)).map(wordRow))]);
  }

  const inDays = (card) => {
    const days = Math.max(1, Math.round((card.due - Date.now()) / Til.DAY));
    return new Intl.RelativeTimeFormat(date(), { numeric: 'auto', style: 'short' }).format(days > 45 ? Math.round(days / 30) : days, days > 45 ? 'month' : 'day');
  };
  function wordRow(card) {
    const isOpen = opened === card.id;
    return h('li', { class: 'word' },
      h('button', { type: 'button', class: 'word-text', 'aria-expanded': String(isOpen), onclick: () => { opened = isOpen ? null : card.id; home(); } }, inTarget(card.word), h('span', { class: 'quiet', dir: 'auto' }, card.meaning)),
      h('span', { class: 'quiet small' }, bars(card.level || 0), Til.isDue(card) ? null : ` ${inDays(card)}`),
      button('✕', () => removeCard(card), 'delete', { title: t('delete'), 'aria-label': `${t('delete')}: ${card.word}` }),
      isOpen && h('div', { class: 'details' },
        card.sentence && clickableSentence(card.sentence, { except: card.seen }), card.translation && h('p', { class: 'quiet', dir: 'auto' }, card.translation),
        h('p', { class: 'row' }, listenButton(card.sentence || card.word), card.pronunciation && h('span', { class: 'quiet' }, card.pronunciation), videoLink(card)),
        card.definition && h('p', {}, inTarget(card.definition)),
        card.otherMeanings?.length > 0 && h('p', { class: 'quiet' }, `${t('other_meanings')} ${card.otherMeanings.join(', ')}`)));
  }
  const videoLink = (card) => card.videoId && h('a', { href: `https://www.youtube.com/watch?v=${encodeURIComponent(card.videoId)}&t=${Math.max(0, Math.floor(card.time || 0) - 2)}s`, target: '_blank' }, t('see_video'));

  function rareWords() {
    const rare = Til.rareWords(state.cards);
    if (!rare.length) return null;
    return h('details', { class: 'rare' },
      h('summary', {}, t('rare_title', { n: rare.length })),
      h('p', { class: 'quiet small' }, t('rare_text')),
      h('ul', {}, rare.map((card) => h('li', { class: 'word' },
        h('span', { class: 'word-text' }, inTarget(card.word), h('span', { class: 'quiet' }, card.meaning)),
        button(t('keep'), () => Til.ask({ type: 'patchCard', id: card.id, patch: { keep: true } }), 'mini'),
        button(t('delete'), () => removeCard(card), 'mini')))));
  }

  // ------------------------------------------------------------ settings
  function settingsPanel(open) {
    const s = state.settings;
    const spent = state.spent?.month === Til.isoDay().slice(0, 7) ? state.spent : { dollars: 0, requests: 0 };
    const file = h('input', { type: 'file', accept: '.json', hidden: true, onchange: (e) => importFile(e.target) });
    const models = state.engines[s.provider]?.models || [];
    const chosen = s.models[s.provider] || '';
    return h('details', { class: 'card settings', open },
      h('summary', {}, t('settings')),
      h('h2', {}, t('languages')),
      h('div', { class: 'grid' },
        h('label', {}, t('learning'), languageSelect(s.target, (target) => target !== s.native && saveSettings({ target }), 'target')),
        h('label', {}, t('my_language'), languageSelect(s.native, (native) => native !== s.target && saveSettings({ native }), 'native')),
        h('label', {}, t('ui_language'), uiSelect()),
        h('label', {}, t('translation_mode'), h('select', { name: 'show', onchange: (e) => saveSettings({ show: e.target.value }) },
          ['hover', 'always'].map((mode) => h('option', { value: mode, selected: mode === s.show }, t(`mode_${mode}`))))),
        h('label', {}, t('goal'), h('input', { type: 'number', name: 'goal', min: 5, max: 200, value: s.goal, onchange: (e) => saveSettings({ goal: Math.min(200, Math.max(5, Math.round(e.target.value) || 20)) }) }))),
      h('h2', {}, t('ai_title')), h('p', { class: 'quiet' }, t('ai_text')), !Til.hasAI(s) && compareAI(), aiGuide(),
      Til.hasAI(s) && h('div', { class: 'grid' },
        h('label', {}, t('model'), h('select', { name: 'model', onchange: (e) => saveSettings({ models: { ...s.models, [s.provider]: e.target.value } }) },
          h('option', { value: '' }, `${t('automatic_model')} · ${state.engines[s.provider]?.model || '…'}`),
          [...new Set([chosen, ...models])].filter(Boolean).map((m) => h('option', { value: m, selected: m === chosen }, m))), h('small', {}, t('automatic_text'))),
        h('div', {}, h('b', {}, t('spent')), h('p', {}, t('requests', { n: spent.requests || 0 }), spent.dollars > 0 && ` · ≈ ${new Intl.NumberFormat(date(), { style: 'currency', currency: 'USD', maximumFractionDigits: 3 }).format(spent.dollars)}`),
          spent.unknown && h('small', {}, t('price_unknown'))),
        h('label', { class: 'tick' }, h('input', { type: 'checkbox', name: 'backup', checked: s.backup, onchange: (e) => saveSettings({ backup: e.target.checked }) }), t('backup_ai'))),
      h('h2', {}, s.quokkaName),
      h('div', { class: 'grid' },
        h('label', { class: 'tick' }, h('input', { type: 'checkbox', name: 'quokka', checked: s.quokka, onchange: (e) => saveSettings({ quokka: e.target.checked }) }), t('q_show')),
        s.quokka && h('label', {}, t('q_name'), h('input', { name: 'quokkaName', maxlength: 20, value: s.quokkaName, onchange: (e) => saveSettings({ quokkaName: e.target.value.trim() || Til.DEFAULTS.quokkaName }) })),
        s.quokka && h('div', {}, h('b', {}, t('q_animations')), h('p', { class: 'moods' }, Object.entries(Quokka.MOODS).map(([mood, { emoji }]) => button(emoji, () => Quokka.feel(mood), 'mini', { 'data-show': mood, 'aria-label': mood }))))),
      h('h2', {}, t('check_title')), checkUp(),
      h('h2', {}, t('my_data')),
      h('p', { class: 'row last' }, button(t('export'), exportFile, 'plain'), button(t('import'), () => file.click(), 'plain'), file, h('span', { class: 'quiet' }, message)));
  }

  /** Tests everything Til depends on, for real, and says what to do. */
  function checkUp() {
    const list = h('ul', { class: 'checks' });
    const run = async () => {
      const s = state.settings;
      const ai = globalThis.TilAIs.find(s.provider);
      const pair = { sourceLanguage: s.target, targetLanguage: s.native };
      const local = async () => (globalThis.Translator ? Translator.availability(pair) : 'unavailable');
      const tests = [
        [t('chk_ai'), async () => {
          if (!Til.hasAI(s)) return [false, t('free_mode')];
          const r = await Til.ask({ type: 'testKey', provider: s.provider, key: s.keys[s.provider] });
          return r.error ? [false, errorText({ ...r, ai: ai.name })] : [true, t('key_ok', r)];
        }],
        [t('chk_translator'), async () => { const a = await local().catch(() => 'unavailable'); return a === 'unavailable' ? [false, t('err_no_translator')] : [true, 'OK']; }],
        [t('chk_voice'), async () => (canListen() ? [true, 'OK'] : [false, t('no_voice', { lang: language(s.target).name })])],
        [t('chk_version'), async () => { const r = await checkUpdate(); return [r !== 'old', `${chrome.runtime.getManifest().version} · ${r === 'old' ? t('new_version', { v: update.version }) : t(r === 'latest' ? 'latest' : 'version_unknown')}`]; }],
      ];
      fill(list, tests.map(([name, action]) => {
        const row = h('li', { class: 'busy' }, h('b', {}, name));
        action().then(([ok, text]) => { row.className = ok ? 'ok' : 'warn'; row.append(h('span', {}, text)); });
        return row;
      }));
    };
    return h('div', {}, button(t('check_run'), run, 'plain'), list);
  }

  async function exportFile() {
    const { cards, days, verbs } = await chrome.storage.local.get(['cards', 'days', 'verbs']); // never the API key
    const url = URL.createObjectURL(new Blob([JSON.stringify({ til: 6, cards, days, verbs }, null, 1)], { type: 'application/json' }));
    h('a', { href: url, download: `til-${Til.isoDay()}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** Adds the words of a backup to the ones already here. Also reads the backups of versions 1 to 5. */
  async function importFile(input) {
    try {
      const data = JSON.parse(await input.files[0].text());
      const old = [data.vocabulaire, data.verbes].flatMap((l) => (Array.isArray(l) ? l : []));
      const cards = (Array.isArray(data.cards) ? data.cards.filter((c) => c?.word && c.lang && c.id) : Til.convertOldCards(old));
      if (!cards.length) throw new Error('empty');
      message = t('imported', { n: cards.length });
      const days = { ...(data.days || data.historique), ...state.days };
      await chrome.storage.local.set({ days, ...(state.verbs ? {} : { verbs: data.verbs || data.conjugaison || null }) });
      await Til.ask({ type: 'importCards', cards });
    } catch { message = t('import_failed'); }
    home();
  }

  // ------------------------------------------------------------ review
  /** What the verb course needs from the notebook. */
  const context = () => ({ state, fill: (...x) => fill(app, ...x), home, button, bars, inTarget, startSession });

  function startReview(cards, practice = false) {
    const chosen = [...cards].sort((a, b) => (practice ? (a.level || 0) - (b.level || 0) : (a.due || Infinity) - (b.due || Infinity))).slice(0, SESSION);
    startSession(chosen.map((card) => ({ card, prepare: () => prepare(card), grade: (result) => gradeCard(card, result) })));
  }

  /**
   * items: [{ prepare: async () => exercise, grade: (result) => level, after: (exercise) => elements }]
   * exercise: { title, sentence, word: { start, end }, answer, accepted, clue, clueLang, help, fresh, listen, strict, translation }
   */
  function startSession(items) {
    session = { queue: [...items], position: 0, right: 0, wrong: 0, row: 0, misses: 0, ready: new Map() };
    next();
  }
  /** Exercises are prepared one ahead, so there is no wait between two words. */
  function prepared(item) {
    if (item && !session.ready.has(item)) session.ready.set(item, item.prepare());
    return session.ready.get(item);
  }

  async function prepare(card) {
    const level = card.level || 0;
    let ex = null;
    let note = '';
    if (level > 0 && Til.hasAI(state.settings)) {
      const made = await Til.ask({ type: 'sentence', word: card.word, meaning: card.meaning });
      if (made.error) note = errorText(made);
      else ex = { sentence: made.sentence, translation: made.translation, answer: made.answer, clue: made.meaning };
    }
    ex ||= { sentence: card.sentence, translation: card.translation, answer: card.seen || card.word, clue: card.meaningInSentence || card.meaning };
    ex.word = Til.findWord(ex.sentence, ex.answer, card.lang);
    if (!ex.word) Object.assign(ex, { sentence: card.word, answer: card.word, word: { start: 0, end: card.word.length }, translation: '', clue: card.meaning });
    const sameForm = Til.sameWord(ex.answer, card.word);
    // For Chinese and Japanese, the pronunciation (pinyin, hiragana) and the base form are right answers too.
    const reading = ['zh', 'ja'].includes(card.lang) ? [card.word, (sameForm || card.lang === 'zh') && card.pronunciation, card.pronunciation?.replace(/[\s-]/g, '')] : [];
    const listen = level >= Til.MASTERED && canListen();
    const definition = level >= 3 && !listen && card.definition;
    return {
      ...ex, note, fresh: level === 0, listen, accepted: reading.filter(Boolean),
      title: t(level === 0 ? 'new_word' : listen ? 'listen_write' : 'write_missing'),
      ...(definition ? { clue: definition, clueLang: card.lang } : {}),
      otherForms: Til.formsOf(card).filter((f) => !Til.sameWord(f, ex.answer)),
    };
  }

  function gradeCard(card, { right, hints, answer, fresh, verdict }) {
    const step = hints < 2 ? 1 : hints > answer.length / 2 ? -1 : 0; // several hints: the level does not go up
    const grade = !right ? GRADE.AGAIN : (hints || verdict === 'typo') && !fresh ? GRADE.HARD : GRADE.GOOD;
    const patch = Til.review(card, grade, { firstTime: fresh, step });
    Object.assign(card, patch);
    Til.ask({ type: 'patchCard', id: card.id, patch });
    return patch.level;
  }

  async function next() {
    const mine = session;
    const item = mine.queue[mine.position];
    if (!item) { finished(); return; }
    let ex = null;
    const waiting = setTimeout(() => session === mine && drawReview(h('p', { class: 'quiet' }, t('preparing'))), 150);
    ex = await prepared(item);
    clearTimeout(waiting);
    mine.ready.delete(item);
    if (session !== mine) return;
    if (ex.fresh) present(item, ex); else question(item, ex);
    prepared(mine.queue[mine.position + 1]);
  }

  function drawReview(left, right) {
    const total = session.queue.length;
    fill(app, h('header', {},
      button(t('quit'), home, 'link'),
      h('div', { class: 'meter grow' }, h('i', { style: `width:${session.position / total * 100}%` })),
      h('span', { class: 'quiet' }, `${session.position + 1} / ${total}`)),
    h('main', { class: 'book' }, h('section', { class: 'page' }, left), h('section', { class: 'page answer' }, right)));
  }
  const sentenceLine = (ex, middle) => h('p', { class: 'sentence learned', lang: state.settings.target, dir: 'auto' }, ex.sentence.slice(0, ex.word.start), middle, ex.sentence.slice(ex.word.end));

  /** First meeting with a word: read it in its sentence, then write it. */
  function present(item, ex) {
    const go = button(t('ready'), () => question(item, ex));
    drawReview([h('p', { class: 'quiet' }, ex.title), sentenceLine(ex, h('mark', {}, ex.answer)), h('p', { class: 'clue', dir: 'auto' }, ex.clue), h('p', { class: 'row' }, go, listenButton(ex.sentence))],
      ex.translation && h('p', { class: 'lead', dir: 'auto' }, ex.translation));
    go.focus();
  }

  function question(item, ex) {
    let hints = 0;
    Quokka.calm(true); // no distraction while thinking
    const notice = h('p', { class: 'notice', 'aria-live': 'polite' });
    const input = h('input', { class: 'typed learned', lang: state.settings.target, dir: 'auto', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: t('type_here'),
      onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); check(); } } });
    const hint = button(t('hint'), () => {
      hints = Math.min(hints + 1, Math.max(1, ex.answer.length - 1)); // the last letter is never given
      input.value = ex.answer.slice(0, hints);
      hint.textContent = `${t('hint')} (${hints})`;
      hint.disabled = hints >= ex.answer.length - 1;
      if (hints === 1) Quokka.feel('think', t('q_hint'));
      input.focus();
    }, 'plain', { disabled: ex.answer.length < 2 });

    function check() {
      const verdicts = [ex.answer, ...(ex.accepted || [])].map((word) => Til.checkAnswer(input.value, word, ex));
      const verdict = ['exact', 'accents', 'typo'].find((v) => verdicts.includes(v)) || verdicts[0];
      const otherForm = ex.otherForms?.some((f) => Til.sameWord(f, input.value));
      if (verdict === 'empty' || (otherForm && verdict !== 'exact') || verdict === 'wrong') {
        notice.textContent = verdict === 'empty' ? '' : t(otherForm ? 'other_form' : 'try_again');
        input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake');
        return;
      }
      result(item, ex, { right: true, hints, verdict });
    }
    drawReview([
      h('p', { class: 'quiet' }, ex.title),
      ex.listen && h('p', { class: 'row' }, listenButton(ex.sentence)),
      sentenceLine(ex, h('span', { class: 'gap', 'aria-label': '…' })),
      !ex.listen && h('p', { class: 'clue', lang: ex.clueLang, dir: 'auto' }, ex.clue, ex.clueSub && h('small', {}, ex.clueSub)),
      ex.help && h('p', { class: 'help' }, ex.help),
      input, ex.keys && h('p', { class: 'keys' }, ex.keys.map((letter) => button(letter, () => { input.setRangeText(letter, input.selectionStart, input.selectionEnd, 'end'); input.focus(); }, 'key'))),
      notice,
      h('p', { class: 'row' }, button(t('check'), check), hint, button(t('forgot'), () => result(item, ex, { right: false, hints }), 'link')),
      ex.note && h('p', { class: 'quiet small' }, ex.note),
    ], h('ul', { class: 'rules' }, [t('rule_enter'), t('rule_hint'), t('rule_forgot')].map((r) => h('li', {}, r))));
    input.focus();
    if (ex.listen) Til.speak(ex.sentence, state.settings.target);
  }

  function result(item, ex, { right, hints, verdict }) {
    const level = item.grade({ right, hints, verdict, answer: ex.answer, fresh: ex.fresh });
    const day = Til.isoDay();
    state.days[day] = (state.days[day] || 0) + 1;
    chrome.storage.local.set({ days: state.days });
    react(right);
    if (right) session.right++;
    else {
      session.wrong++;
      if (session.queue.filter((x) => x === item).length < 3) session.queue.push(item); // comes back at the end
    }
    const kind = !right ? 'bad' : verdict === 'exact' ? 'good' : 'almost';
    const title = !right ? t('res_wrong') : verdict === 'typo' ? t('res_typo') : hints > 1 ? t('res_hints', { n: hints }) : verdict === 'accents' ? t('res_accents') : t('res_right');
    const go = button(t('continue'), () => { session.position++; next(); });
    const { card } = item;
    drawReview([h('p', { class: 'quiet' }, ex.title), clickableSentence(ex.sentence, { save: Boolean(card), except: ex.answer }), ex.translation && h('p', { class: 'lead', dir: 'auto' }, ex.translation)], [
      h('p', { class: `verdict ${kind}` }, title),
      h('p', { class: 'row' }, inTarget(ex.answer, 'big'), listenButton(ex.sentence)),
      item.after?.(ex) || [
        !Til.sameWord(card.word, ex.answer) && h('p', {}, inTarget(card.word), ' ', h('span', { class: 'quiet' }, card.meaning)),
        card.pronunciation && h('p', { class: 'quiet' }, card.pronunciation),
        card.definition && h('p', {}, inTarget(card.definition)),
        card.otherMeanings?.length > 0 && h('p', { class: 'quiet' }, `${t('other_meanings')} ${card.otherMeanings.join(', ')}`),
        videoLink(card),
      ],
      h('p', { class: 'row quiet' }, t('level'), bars(level)), go]);
    Til.speak(ex.sentence, state.settings.target);
    go.focus();
  }

  /** The quokka is happy with you, and never blames you. */
  function react(right) {
    session.row = right ? session.row + 1 : 0;
    session.misses = right ? 0 : session.misses + 1;
    const any = (...list) => list[Math.floor(Math.random() * list.length)];
    if (!right) Quokka.feel(session.misses > 2 ? 'cry' : 'sad', t(session.misses > 2 ? 'q_hard' : 'q_wrong'));
    else if (session.row > 2 && session.row % 3 === 0) Quokka.feel(any('dance', 'jump'), t('q_row', { n: session.row }));
    else Quokka.feel(any('happy', 'cheer', 'laugh'), t(any('q_right1', 'q_right2', 'q_right3')));
  }

  function finished() {
    const { right, wrong } = session;
    Quokka.calm(false);
    if (wrong) Quokka.feel('cheer', t('q_done')); else Quokka.feel('dance', t('q_perfect'));
    session = { over: true }; // storage changes must not close this screen
    fill(app, !wrong && party(), h('main', { class: 'card welcome' },
      h('h1', {}, t('finished')),
      h('p', { class: 'lead' }, t('finished_text', { right, wrong })),
      h('p', { class: 'quiet' }, t('finished_tip')),
      button(t('back'), home)));
  }

  const party = () => h('div', { class: 'party', 'aria-hidden': 'true' }, Array.from({ length: 28 }, () =>
    h('i', { style: `left:${Math.random() * 100}%;animation-delay:${Math.random() * 0.6}s;background:var(--${['yellow', 'green', 'blue', 'coral'][Math.floor(Math.random() * 4)]})` })));

  // ------------------------------------------------------------ matching game (for fun: the levels do not change)
  const shuffle = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  function startMatch() {
    const distinct = shuffle(state.cards).filter((c, i, all) => all.findIndex((o) => Til.sameWord(o.meaning, c.meaning)) === i);
    const cards = distinct.slice(0, 6);
    const start = Date.now();
    const mine = session = { game: true };
    Quokka.calm(true);
    let picked = null;
    let left = cards.length;
    let mistakes = 0;
    const tile = (card, side) => {
      const el = button(side === 'word' ? inTarget(card.word) : card.meaning, () => {
        if (side === 'word') Til.speak(card.word, state.settings.target);
        if (!picked || picked.side === side) { picked?.el.classList.remove('on'); picked = { card, side, el }; el.classList.add('on'); return; }
        const pair = [el, picked.el];
        picked.el.classList.remove('on');
        const right = picked.card === card;
        picked = null;
        if (right) {
          pair.forEach((x) => { x.classList.add('matched'); x.disabled = true; });
          Quokka.feel('happy');
          if (!--left) setTimeout(over, 500);
        } else {
          mistakes++;
          Quokka.feel('surprised');
          pair.forEach((x) => { x.classList.remove('shake'); void x.offsetWidth; x.classList.add('shake'); });
        }
      }, 'tile', { dir: 'auto' });
      return el;
    };
    const over = () => session === mine && (Quokka.calm(false), Quokka.feel(mistakes ? 'cheer' : 'dance', t(mistakes ? 'q_done' : 'q_perfect')), true) && fill(app, !mistakes && party(), h('main', { class: 'card welcome' },
      h('h1', {}, t('finished')), h('p', { class: 'lead' }, t('match_done', { s: Math.round((Date.now() - start) / 1000), n: mistakes })),
      h('p', { class: 'row' }, button(t('play_again'), startMatch), button(t('back'), home, 'plain'))));
    fill(app, h('header', {}, button(t('quit'), home, 'link'), h('p', { class: 'quiet' }, t('match_text'))),
      h('main', { class: 'match' }, h('div', {}, shuffle(cards).map((c) => tile(c, 'word'))), h('div', {}, shuffle(cards).map((c) => tile(c, 'meaning')))));
  }

  speechSynthesis.getVoices(); // starts loading the voices
  await load();
  home();
  checkUpdate();

  await placeQuokka();
  const due = state.cards.filter((c) => Til.isDue(c)).length;
  Quokka.feel('wave', t('q_hello', { name: state.settings.quokkaName }));
  setTimeout(() => {
    if (setup || session) return;
    const hour = new Date().getHours();
    if (!navigator.onLine) Quokka.feel('look', t('q_offline'));
    else if (hour >= 23 || hour < 5) Quokka.feel('tired', t('q_night'));
    else if (state.cards.length) Quokka.feel(due ? 'happy' : 'play', t(due ? 'q_ready' : 'q_free'));
  }, 4500);
  addEventListener('offline', () => Quokka.feel('surprised', t('q_offline')));
})();
