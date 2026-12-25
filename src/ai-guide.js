// "Choose your AI": cards, a step by step guide to get a key, and a real check as soon as it is pasted.
// Used by the first screens and by the settings.
(() => {
  const { h, fill, t } = Til;
  const { AIS, find, whose } = globalThis.TilAIs;
  let open = null;         // AI whose guide is open
  let results = {};        // last check of each AI: { testing } | { model, seconds } | { error }

  /** nb: { state, button, saveSettings, errorText, redraw } */
  function guide(nb) {
    const { settings } = nb.state;
    const box = h('div', { class: 'guide' });
    const draw = () => fill(box, cards(), open && steps(find(open)));

    const tag = (ai) => h('small', { class: `tag ${ai.free}` }, t(`free_${ai.free}`));
    const cards = () => h('div', { class: 'ais' }, AIS.map((ai) => h('button', {
      type: 'button', class: `ai ${open === ai.id ? 'open' : ''} ${settings.provider === ai.id ? 'used' : ''}`, 'aria-expanded': String(open === ai.id),
      onclick: () => { open = open === ai.id ? null : ai.id; draw(); },
    }, h('b', {}, ai.name), tag(ai), settings.keys[ai.id] && h('span', { class: 'check' }, settings.provider === ai.id ? `✓ ${t('in_use')}` : '✓'))));

    function steps(ai) {
      const saved = settings.keys[ai.id];
      const status = h('div', { class: 'status', 'aria-live': 'polite' });
      let timer;
      const input = h('input', { type: 'password', name: `key-${ai.id}`, autocomplete: 'off', spellcheck: 'false', placeholder: t('paste_key'), value: saved,
        oninput: () => { clearTimeout(timer); timer = setTimeout(check, 500); } });
      const eye = nb.button('👁', () => { input.type = input.type === 'password' ? 'text' : 'password'; }, 'round', { title: t('show_key'), 'aria-label': t('show_key') });

      function show() {
        const r = results[ai.id];
        fill(status, !r ? null : r.testing ? h('p', { class: 'busy' }, t('testing'))
          : r.error ? h('p', { class: 'error' }, nb.errorText({ ...r, ai: ai.name }))
            : h('p', { class: 'fine' }, t('key_ok', r)));
      }
      async function check() {
        const key = input.value.trim();
        if (!key) return;
        const other = whose(key);
        if (other && other !== ai) { // pasted in the wrong place
          fill(status, h('p', { class: 'row' }, t('key_of', { ai: other.name }), nb.button(t('use_ai', { ai: other.name }), () => {
            open = other.id; draw();
            const field = box.querySelector(`[name="key-${other.id}"]`);
            field.value = key; field.dispatchEvent(new Event('input'));
          }, 'mini')));
          return;
        }
        if (key.length < 15) return;
        results[ai.id] = { testing: true };
        show();
        const result = await Til.ask({ type: 'testKey', provider: ai.id, key });
        if (input.value.trim() !== key) return; // changed meanwhile
        results[ai.id] = result;
        show();
        if (result.error) globalThis.Quokka.feel('think'); else globalThis.Quokka.feel('cheer', t('q_key'));
        // A key without credit is still the right key: it is kept.
        if (!result.error || ['quota', 'busy'].includes(result.error)) await nb.saveSettings({ provider: ai.id, keys: { ...nb.state.settings.keys, [ai.id]: key } });
      }
      show();
      const link = h('a', { class: 'main', href: ai.keys, target: '_blank', rel: 'noopener' }, t('open_site', { ai: ai.name }));
      return h('div', { class: 'steps' },
        h('ol', {},
          h('li', {}, h('p', {}, t('guide_open')), h('p', { class: 'row' }, link, h('a', { class: 'small', target: '_blank', rel: 'noopener', href: `https://www.google.com/search?q=${encodeURIComponent(`${ai.name} create API key`)}` }, t('link_broken')))),
          ai.free === 'no' && h('li', {}, h('p', {}, t('guide_credit'))),
          h('li', {}, h('p', {}, t('guide_create'))),
          h('li', {}, h('p', {}, t('guide_paste')), h('p', { class: 'row nowrap' }, input, eye), status)),
        h('p', { class: 'small' }, t('key_private'), ' ', ai.free !== 'no' && t('free_data')),
        saved && h('p', { class: 'row' },
          settings.provider !== ai.id && nb.button(t('use_ai', { ai: ai.name }), () => nb.saveSettings({ provider: ai.id }), 'plain'),
          nb.button(t('test_again'), check, 'plain'),
          nb.button(t('remove_key'), () => {
            const { [ai.id]: _gone, ...keys } = settings.keys;
            delete results[ai.id];
            nb.saveSettings({ keys, provider: settings.provider === ai.id ? Object.keys(keys)[0] || '' : settings.provider });
          }, 'link')));
    }
    draw();
    return box;
  }

  globalThis.AIGuide = { guide };
})();
