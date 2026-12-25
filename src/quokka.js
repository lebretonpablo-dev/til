// The quokka who lives in the notebook. An original character, drawn here in SVG, animated in quokka.css.
//   Quokka.start({ name, position })  shows it        Quokka.stop()  hides it
//   Quokka.feel('laugh', text)        plays an animation, with an optional bubble
//   Quokka.calm(true)                 stays quiet while the user is thinking
// To add an animation: one line in MOODS, and its movement in quokka.css.
(() => {
  const { t } = Til;

  // eyes: open wide down half closed happy sad dizzy | mouth: smile open sad round small chew | props: see SHAPES | time: seconds
  const MOODS = {
    calm: { emoji: '🙂', eyes: 'open', mouth: 'smile' },
    wave: { emoji: '👋', eyes: 'happy', mouth: 'open', time: 3 },
    happy: { emoji: '😊', eyes: 'happy', mouth: 'smile', time: 3 },
    cheer: { emoji: '🎉', eyes: 'happy', mouth: 'open', props: ['sparks'], time: 3 },
    laugh: { emoji: '😂', eyes: 'happy', mouth: 'open', props: ['joy'], time: 3.5 },
    dance: { emoji: '🕺', eyes: 'happy', mouth: 'open', props: ['notes'], time: 5 },
    love: { emoji: '🥰', eyes: 'happy', mouth: 'smile', props: ['hearts'], time: 3 },
    eat: { emoji: '🌿', eyes: 'open', mouth: 'chew', props: ['leaf'], time: 5 },
    play: { emoji: '⚽', eyes: 'open', mouth: 'open', props: ['ball'], time: 7 },
    read: { emoji: '📖', eyes: 'down', mouth: 'small', props: ['book'], time: 7 },
    jump: { emoji: '🦘', eyes: 'wide', mouth: 'open', time: 3 },
    look: { emoji: '👀', eyes: 'wide', mouth: 'small', time: 4 },
    think: { emoji: '🤔', eyes: 'open', mouth: 'small', props: ['dots'], time: 4 },
    surprised: { emoji: '😮', eyes: 'wide', mouth: 'round', time: 2 },
    sad: { emoji: '🥺', eyes: 'sad', mouth: 'sad', time: 3 },
    cry: { emoji: '😭', eyes: 'sad', mouth: 'sad', props: ['tears'], time: 4 },
    dizzy: { emoji: '😵‍💫', eyes: 'dizzy', mouth: 'round', props: ['stars'], time: 3.5 },
    tired: { emoji: '🥱', eyes: 'half', mouth: 'round', time: 5 },
    sleep: { emoji: '😴', eyes: 'closed', mouth: 'small', props: ['cap', 'zzz'] },
  };
  const PASTIMES = ['play', 'eat', 'read', 'dance', 'jump', 'look'];

  const FUR = '#b98658';
  const DARK = '#8f623b';
  const CREAM = '#ecd0a8';
  const INK = '#2a1c14';
  const line = (d, extra = '') => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  const heart = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 6C-12-4-6-14 0-7 6-14 12-4 0 6Z" fill="#ff7a66"/>`;
  const star = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-10 3-3 10 0 3 3 0 10-3 3-10 0-3-3Z" fill="#f6c445"/>`;

  const SHAPES = {
    // behind the body
    tail: `<path d="M136 190Q178 200 186 166" fill="none" stroke="${DARK}" stroke-width="9" stroke-linecap="round"/>`,
    // eyes, one group per expression
    eyes: {
      open: `<g class="q-look"><ellipse cx="78" cy="78" rx="7.5" ry="9" fill="${INK}"/><ellipse cx="122" cy="78" rx="7.5" ry="9" fill="${INK}"/><circle cx="81" cy="74.500" r="2.600" fill="#fff"/><circle cx="125" cy="74.500" r="2.600" fill="#fff"/></g>`,
      wide: `<g class="q-look"><circle cx="78" cy="77" r="11" fill="${INK}"/><circle cx="122" cy="77" r="11" fill="${INK}"/><circle cx="82" cy="72" r="4" fill="#fff"/><circle cx="126" cy="72" r="4" fill="#fff"/></g>`,
      down: `<ellipse cx="78" cy="82" rx="7.5" ry="7" fill="${INK}"/><ellipse cx="122" cy="82" rx="7.5" ry="7" fill="${INK}"/>${line('M69 76Q78 71 87 76M113 76Q122 71 131 76')}`,
      half: `<path d="M70 78a8 9 0 0 0 16 0ZM114 78a8 9 0 0 0 16 0Z" fill="${INK}"/>${line('M68 77H88M112 77H132')}`,
      closed: line('M69 78Q78 86 87 78M113 78Q122 86 131 78'),
      happy: line('M69 81Q78 69 87 81M113 81Q122 69 131 81'),
      sad: `<g class="q-look"><ellipse cx="78" cy="80" rx="8" ry="9" fill="${INK}"/><ellipse cx="122" cy="80" rx="8" ry="9" fill="${INK}"/><circle cx="81" cy="76" r="3.500" fill="#fff"/><circle cx="125" cy="76" r="3.500" fill="#fff"/><circle cx="75" cy="84" r="1.800" fill="#fff"/><circle cx="119" cy="84" r="1.800" fill="#fff"/></g>${line('M67 66 82 61M133 66 118 61', 'stroke-opacity=".7"')}`,
      dizzy: line('M71 71 85 85M85 71 71 85M115 71 129 85M129 71 115 85'),
    },
    mouth: {
      smile: line('M100 101V106M78 104Q89 117 100 106 111 117 122 104'),
      open: `<path d="M80 104Q100 111 120 104 118 129 100 129 82 129 80 104Z" fill="#7c2f2b" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/><path d="M89 122Q100 114 111 122 107 127.500 100 127.500 93 127.500 89 122Z" fill="#ff8f85"/><rect x="95" y="106.500" width="10" height="6" rx="1.500" fill="#fff"/>`,
      sad: line('M85 117Q100 104 115 117'),
      round: `<ellipse class="q-yawn" cx="100" cy="113" rx="9" ry="10" fill="#7c2f2b" stroke="${INK}" stroke-width="3.500"/>`,
      small: line('M100 101V105M92 107Q96 111 100 106 104 111 108 107'),
      chew: `<g class="q-chew">${line('M100 101V105M88 107Q100 117 112 107')}</g>`,
    },
    props: {
      cap: `<path d="M62 44Q92 2 150 26 160 33 158 48L150 47Q146 34 134 43Q98 32 62 44Z" fill="#7cc7ee"/><path d="M60 45Q99 27 136 45" fill="none" stroke="#f4efe1" stroke-width="9" stroke-linecap="round"/><circle cx="154" cy="52" r="8" fill="#f4efe1"/>`,
      zzz: ['1', '2', '3'].map((n, i) => `<text class="q-rise q-n${n}" x="${142 + i * 13}" y="${40 - i * 9}" font-size="${17 + i * 5}" font-weight="800" fill="#7cc7ee">z</text>`).join(''),
      hearts: `<g class="q-rise q-n1">${heart(38, 58, 1)}</g><g class="q-rise q-n2">${heart(164, 50, 1.300)}</g><g class="q-rise q-n3">${heart(150, 26, 0.800)}</g>`,
      sparks: [[26, 60, 1], [174, 52, 1.300], [44, 24, 0.900], [156, 18, 0.900]].map(([x, y, s], i) => `<g class="q-twinkle q-n${i % 3 + 1}">${star(x, y, s)}</g>`).join(''),
      stars: `<g class="q-orbit">${star(60, 26, 0.900)}${star(100, 14, 1.100)}${star(140, 26, 0.900)}</g>`,
      joy: `<g fill="#7cc7ee"><path class="q-drop q-n1" d="M62 82q-9 10-3 14 7 2 3-14Z"/><path class="q-drop q-n2" d="M138 82q9 10 3 14-7 2-3-14Z"/></g>`,
      tears: `<g fill="#7cc7ee">${[72, 128].map((x) => ['1', '2', '3'].map((n) => `<path class="q-tear q-n${n}" d="M${x} 90q-7 10 0 13 7-3 0-13Z"/>`).join('')).join('')}</g>`,
      notes: ['♪', '♫', '♪'].map((note, i) => `<text class="q-rise q-n${i + 1}" x="${[22, 164, 38][i]}" y="${[70, 62, 40][i]}" font-size="26" fill="${['#f6c445', '#4cc38a', '#7cc7ee'][i]}">${note}</text>`).join(''),
      dots: [0, 1, 2].map((i) => `<circle class="q-pop q-n${i + 1}" cx="${152 + i * 12}" cy="${46 - i * 13}" r="${3.500 + i * 1.800}" fill="#f4efe1"/>`).join(''),
      // held in front of the body
      ball: '<g class="q-ball"><circle cx="100" cy="148" r="17" fill="#ff7a66"/><path d="M84 143Q100 152 116 143M100 131V165" fill="none" stroke="#f4efe1" stroke-width="3.500"/></g>',
      leaf: '<g class="q-leaf"><path d="M100 150Q88 128 108 116 122 134 100 150Z" fill="#4cc38a"/><path d="M99 160Q99 140 108 122" fill="none" stroke="#2b7d57" stroke-width="3" stroke-linecap="round"/></g>',
      book: '<g><path d="M100 146Q82 136 62 142V176Q82 170 100 180 118 170 138 176V142Q118 136 100 146Z" fill="#f4efe1" stroke="#7cc7ee" stroke-width="5" stroke-linejoin="round"/><path d="M100 146V179M71 151Q82 149 91 154M71 160Q82 158 91 163M109 154Q118 149 129 151M109 163Q118 158 129 160" fill="none" stroke="#9db4bc" stroke-width="2.500"/></g>',
    },
  };
  const group = (kind) => Object.entries(SHAPES[kind]).map(([name, shape]) => `<g class="q-${kind} q-${kind}-${name}">${shape}</g>`).join('');
  const prop = (names) => names.map((name) => `<g class="q-props q-props-${name}">${SHAPES.props[name]}</g>`).join('');

  const DRAWING = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220">
    <ellipse class="q-shadow" cx="100" cy="210" rx="56" ry="7" fill="#000" opacity=".28"/>
    <g class="q-all">
      <g class="q-tail">${SHAPES.tail}</g>
      <g class="q-body"><path d="M100 104C140 104 150 150 148 176 146 202 126 206 100 206 74 206 54 202 52 176 50 150 60 104 100 104Z" fill="${FUR}"/><ellipse cx="100" cy="168" rx="31" ry="33" fill="${CREAM}"/></g>
      <g class="q-foot-l"><ellipse cx="73" cy="204" rx="22" ry="9" fill="${DARK}"/></g><g class="q-foot-r"><ellipse cx="127" cy="204" rx="22" ry="9" fill="${DARK}"/></g>
      <g class="q-head">
        <g class="q-ear-l"><circle cx="58" cy="38" r="18" fill="${FUR}"/><circle cx="59" cy="40" r="10" fill="#dc9c86"/></g>
        <g class="q-ear-r"><circle cx="142" cy="38" r="18" fill="${FUR}"/><circle cx="141" cy="40" r="10" fill="#dc9c86"/></g>
        <path d="M100 26C140 26 158 54 157 84 156 116 132 134 100 134 68 134 44 116 43 84 42 54 60 26 100 26Z" fill="${FUR}"/>
        <path d="M100 82C122 82 138 92 137 107 135 124 118 131 100 131 82 131 65 124 63 107 62 92 78 82 100 82Z" fill="${CREAM}"/>
        <path d="M88 30Q100 44 112 30" fill="${DARK}" opacity=".55"/>
        <ellipse cx="58" cy="98" rx="9" ry="6" fill="#ff7a66" opacity=".45"/><ellipse cx="142" cy="98" rx="9" ry="6" fill="#ff7a66" opacity=".45"/>
        <path d="M89 91Q100 85 111 91 109 101 100 102 91 101 89 91Z" fill="${INK}"/><ellipse cx="96" cy="92" rx="3" ry="1.700" fill="#fff" opacity=".5"/>
        ${group('eyes')}${group('mouth')}${prop(['cap', 'joy', 'tears'])}
      </g>
      ${prop(['ball', 'leaf', 'book'])}
      <g class="q-arm-l"><path d="M62 134Q50 150 60 166" fill="none" stroke="${DARK}" stroke-width="15" stroke-linecap="round"/></g>
      <g class="q-arm-r"><path d="M138 134Q150 150 140 166" fill="none" stroke="${DARK}" stroke-width="15" stroke-linecap="round"/></g>
    </g>
    ${prop(['zzz', 'hearts', 'sparks', 'stars', 'notes', 'dots'])}
  </svg>`;

  let el = null;           // { box, bubble }
  let name = '';
  let mood = 'calm';
  let until = 0;           // end of the current animation
  let active = Date.now(); // last sign of life of the user
  let nextPastime = 0;
  let quiet = false;
  let clock = null;
  let clicks = [];
  let strokes = 0;
  let talking = null;

  function wear(next) {
    mood = next;
    const { eyes, mouth, props = [] } = MOODS[next];
    el.box.dataset.mood = next;
    for (const g of el.box.querySelectorAll('.q-eyes, .q-mouth, .q-props')) {
      g.style.display = [`q-eyes-${eyes}`, `q-mouth-${mouth}`, ...props.map((p) => `q-props-${p}`)].some((c) => g.classList.contains(c)) ? '' : 'none';
    }
  }

  function say(text) {
    clearTimeout(talking);
    el.bubble.textContent = text || '';
    el.bubble.classList.toggle('shown', Boolean(text));
    if (text) talking = setTimeout(() => el?.bubble.classList.remove('shown'), 2200 + text.length * 45);
  }

  function feel(next, text) {
    if (!el || !MOODS[next]) return;
    wear(next);
    until = Date.now() + (MOODS[next].time || 0) * 1000;
    nextPastime = until + 9000;
    say(text);
  }
  /** Called by the notebook: something happened, so it is not bedtime. */
  function react(next, text) {
    active = Math.max(active, Date.now() - 20000);
    feel(next, text);
  }

  /** Every half second: what does a quokka do when nothing happens? */
  function live() {
    if (!el || document.hidden) return;
    const now = Date.now();
    const alone = now - active;
    if (mood === 'sleep' || now < until) return;
    if (alone > 75000) { wear('sleep'); say(''); return; }
    if (alone > 60000) { if (mood !== 'tired') feel('tired', t('q_tired')); else until = now + 5000; return; }
    if (mood !== 'calm') wear('calm');
    if (!quiet && alone > 6000 && now > nextPastime) feel(PASTIMES[Math.floor(Math.random() * PASTIMES.length)]);
  }

  function onActivity(event) {
    const asleep = mood === 'sleep';
    active = Date.now();
    if (!el) return;
    if (asleep) { feel('surprised', t('q_wake')); return; }
    if (event.type !== 'pointermove') return;
    const face = el.box.getBoundingClientRect(); // the eyes follow the mouse
    const dx = event.clientX - face.left - face.width / 2;
    const dy = event.clientY - face.top - face.height * 0.36;
    const far = Math.hypot(dx, dy) || 1;
    el.box.style.setProperty('--look-x', `${dx / far * Math.min(4, far / 20)}px`);
    el.box.style.setProperty('--look-y', `${dy / far * Math.min(4, far / 20)}px`);
  }

  function touched() {
    const now = Date.now();
    clicks = [...clicks.filter((x) => now - x < 2500), now];
    if (clicks.length >= 6) { clicks = []; feel('dizzy', t('q_dizzy')); } else feel(clicks.length % 2 ? 'laugh' : 'jump', clicks.length === 1 ? t('q_tickle') : '');
  }

  /** Can be moved anywhere; a press without movement is a tickle, a slow rub is a stroke. */
  function handle(box, position, moved) {
    const place = (right, bottom) => {
      const x = Math.min(Math.max(0, right), innerWidth - box.offsetWidth);
      const y = Math.min(Math.max(0, bottom), innerHeight - box.offsetHeight);
      box.style.right = `${x}px`;
      box.style.bottom = `${y}px`;
      box.classList.toggle('q-left', x > innerWidth / 2);
      return { right: x, bottom: y };
    };
    place(position?.right ?? 18, position?.bottom ?? 6);
    addEventListener('resize', () => box.isConnected && place(parseFloat(box.style.right), parseFloat(box.style.bottom)));
    let drag = null;
    box.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY, right: parseFloat(box.style.right), bottom: parseFloat(box.style.bottom), far: false };
      box.setPointerCapture(e.pointerId);
    });
    box.addEventListener('pointermove', (e) => {
      if (!drag) {
        strokes += Math.abs(e.movementX);
        if (strokes > 420 && Date.now() > until) { strokes = 0; feel('love', t('q_pet')); }
        return;
      }
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6 && !drag.far) { drag.far = true; wear('surprised'); until = Infinity; }
      if (drag.far) place(drag.right - e.clientX + drag.x, drag.bottom - e.clientY + drag.y);
    });
    const drop = () => {
      if (!drag) return;
      if (drag.far) { moved(place(parseFloat(box.style.right), parseFloat(box.style.bottom))); feel('happy'); } else touched();
      drag = null;
    };
    box.addEventListener('pointerup', drop);
    box.addEventListener('pointercancel', drop);
    box.addEventListener('pointerleave', () => { strokes = 0; });
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); touched(); } });
  }

  function start({ name: called, position, moved = () => {} }) {
    name = called;
    if (el) { el.box.setAttribute('aria-label', name); return; }
    const bubble = Til.h('p', { class: 'q-bubble', dir: 'auto' });
    const box = Til.h('div', { class: 'quokka', role: 'button', tabindex: '0', 'aria-label': name }, bubble);
    box.append(document.importNode(new DOMParser().parseFromString(DRAWING, 'image/svg+xml').documentElement, true));
    document.body.append(box);
    el = { box, bubble };
    handle(box, position, moved);
    wear('calm');
    nextPastime = Date.now() + 9000;
    clock = setInterval(live, 500);
  }
  function stop() {
    clearInterval(clock);
    el?.box.remove();
    el = null;
  }
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel']) document.addEventListener(type, onActivity, { passive: true });

  globalThis.Quokka = { MOODS, start, stop, feel: react, calm: (yes) => { quiet = yes; }, get name() { return name; } };
})();
