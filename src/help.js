// Two pages of the notebook: the tour of the buttons shown on YouTube, and advice to learn better.
(() => {
  const { h, fill, t, language } = Til;

  // ------------------------------------------------------------ tour: a small copy of the player, with working buttons
  const STEPS = ['start', 'language', 'jump', 'native', 'translation', 'word', 'green', 'stop', 'gear', 'notebook'];

  /** nb: { state, button } ; end: buttons shown after the last step */
  function tour(nb, end = null) {
    const { settings } = nb.state;
    const target = language(settings.target);
    const words = Til.tokenize(target.sample, target.code);
    const places = words.map((w, i) => (w.word ? i : -1)).filter((i) => i >= 0);
    const saved = new Set([places.at(-1)]);            // one word is already saved
    let picked = places[Math.min(2, places.length - 2)]; // the word to try
    let step = 0;
    let on = false;          // subtitles started
    let always = false;      // translation always visible
    let shown = false;       // translation shown for now
    let open = false;        // small dictionary

    const box = h('div', { class: 'tour' });
    const go = (name) => { step = STEPS.indexOf(name); if (!['start'].includes(name)) on = true; draw(); };
    const spot = (name, el) => { el.classList.add('spot'); if (STEPS[step] === name) el.classList.add('here'); return el; };
    const key = (name, label, action, cls = '') => spot(name, h('button', { type: 'button', class: `tv-btn ${cls}`, 'data-step': name, onclick: () => { action?.(); go(name); } }, label));

    function draw() {
      const name = STEPS[step];
      const isShown = always || shown || name === 'translation';
      const player = h('div', { class: 'tv', 'aria-label': t('tour_title') },
        h('div', { class: 'tv-sky' }), h('div', { class: 'tv-hill' }),
        h('div', { class: 'tv-bar' }, !on
          ? key('start', [h('b', { class: 'tv-logo' }, 'ã'), t('start')], () => { on = true; setTimeout(() => go('language')); }, 'yellow')
          : [key('language', [h('i', { class: 'tv-dot' }), target.name]), key('jump', '⏮'), key('jump', '↺'), key('jump', '⏭'),
            key('native', settings.native.toUpperCase(), () => { always = !always; }, always ? '' : 'off'),
            key('stop', t('stop')), key('gear', '⚙')]),
        on && h('div', { class: 'tv-sub' },
          open && h('div', { class: 'tv-tip' }, h('b', { class: 'learned' }, words[picked].word),
            nb.button(t(saved.has(picked) ? 'remove' : 'save'), () => {
              if (saved.delete(picked)) { go('word'); return; }
              saved.add(picked); globalThis.Quokka.feel('eat', t('q_saved')); go('green');
            }, 'mini')),
          h('p', { dir: 'auto', lang: target.code }, words.map((w, i) => {
            if (!w.word) return w.text;
            const kind = saved.has(i) ? 'green' : 'word';
            const el = h('button', { type: 'button', class: `tv-word ${kind === 'green' ? 'known' : ''}`, 'data-step': kind, onclick: () => { open = i !== picked || !open; picked = i; go(kind); } }, w.text);
            return kind === 'green' || i === picked ? spot(kind, el) : el;
          })),
          spot('translation', h('button', { type: 'button', class: `tv-tr ${isShown ? '' : 'veil'}`, 'data-step': 'translation', dir: 'auto', onclick: () => { shown = !shown; go('translation'); } },
            isShown ? language(settings.native).sample : settings.native.toUpperCase()))),
        h('div', { class: 'tv-time' }, h('i', { style: `width:${(step + 1) * 10}%` })));

      fill(box, player,
        h('div', { class: 'tour-text', 'aria-live': 'polite' },
          h('b', { class: 'num' }, step + 1),
          h('p', {}, t(`tour_${name}`))),
        h('p', { class: 'row' },
          step > 0 && nb.button(t('back_step'), () => { step--; if (!step) on = false; open = false; draw(); }, 'plain'),
          step < STEPS.length - 1 ? nb.button(t('next'), () => { open = STEPS[step + 1] === 'word'; go(STEPS[step + 1]); }) : end,
          h('span', { class: 'quiet small' }, `${step + 1} / ${STEPS.length}`)));
    }
    draw();
    return box;
  }

  const tourPage = (nb) => h('main', { class: 'card wide-page' }, h('h1', {}, t('tour_title')), h('p', { class: 'lead' }, t('tour_text')),
    tour(nb, h('a', { class: 'main', href: 'https://www.youtube.com', target: '_blank' }, t('open_youtube'))));

  // ------------------------------------------------------------ advice
  // study: where the advice comes from. do: a button that applies it at once.
  const TIPS = [
    { icon: '🙈', study: ['Vocabulary Acquisition through Captioned Video (2022)', 'https://www.mdpi.com/2079-8954/10/5/133'],
      do: (nb) => nb.state.settings.show === 'always' && nb.button(t('tip_hide'), () => { nb.saveSettings({ show: 'hover' }); globalThis.Quokka.feel('cheer'); }, 'mini') },
    { icon: '🎬', study: ['Audiovisual input meta-analysis, Cambridge', 'https://www.cambridge.org/core/product/9B61BAEF14F110F01148E398D171634A'] },
    { icon: '🎒' },
    { icon: '📅', study: ['Cepeda et al. (2006)', 'https://pubmed.ncbi.nlm.nih.gov/16719566/'],
      do: (nb) => nb.state.cards.some((c) => Til.isDue(c)) && nb.button(t('review'), nb.review, 'mini') },
    { icon: '✍️', study: ['Roediger & Karpicke (2006)', 'https://pubmed.ncbi.nlm.nih.gov/16507066/'] },
    { icon: '🗣️', study: ['Shadowing for pronunciation, Oxford (2024)', 'https://ora.ox.ac.uk/objects/uuid:3104cae1-3a6b-400a-b173-de44384238d2/files/r1z40kv86w'] },
    { icon: '🔁' },
    { icon: '💬', study: ['Interaction meta-analysis, Cambridge', 'https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/abs/synchronous-computermediated-communication-and-interaction/F05E29E42457059532258158B93167D7'] },
  ];
  const DAY_PLAN = [['day_video', 15, 'blue'], ['day_review', 10, 'yellow'], ['day_speak', 5, 'green']];

  function tipsPage(nb) {
    const { habits } = nb.state;
    return h('main', { class: 'card wide-page' },
      h('h1', {}, t('tips_title')), h('p', { class: 'lead' }, t('tips_text')),
      h('div', { class: 'plan' }, h('h2', {}, t('day_title')),
        h('div', { class: 'plan-bar' }, DAY_PLAN.map(([key, minutes, color]) => h('div', { style: `flex:${minutes};background:var(--${color})` }, h('b', {}, minutes), h('span', {}, t(key)))))),
      h('div', { class: 'tips' }, TIPS.map((tip, i) => {
        const n = i + 1;
        const done = Boolean(habits[n]);
        return h('article', { class: `tip ${done ? 'done' : ''}` },
          h('h3', {}, h('span', { 'aria-hidden': 'true' }, tip.icon), t(`tip${n}`)),
          h('p', {}, t(`tip${n}_text`)),
          tip.do?.(nb),
          h('p', { class: 'row between' },
            h('label', { class: 'tick' }, h('input', { type: 'checkbox', name: `habit${n}`, checked: done, onchange: (e) => {
              chrome.storage.local.set({ habits: { ...habits, [n]: e.target.checked } });
              if (e.target.checked) globalThis.Quokka.feel(Object.values({ ...habits, [n]: true }).filter(Boolean).length === TIPS.length ? 'dance' : 'happy');
            } }), t('tip_done')),
            tip.study && h('a', { class: 'small', href: tip.study[1], target: '_blank', rel: 'noopener' }, tip.study[0])));
      })));
  }

  globalThis.Help = { STEPS, TIPS, tour, tourPage, tipsPage };
})();
