// Background: talks to the AI, and is the only one to write the cards (so nothing gets overwritten).
// Chrome and its cousins run it as a service worker; Firefox loads the same files from the list in the manifest.
if (typeof importScripts === 'function') importScripts('languages.js', 'core.js', 'providers.js', 'ai.js');
const { readSettings, sameWord, isoDay, normalize } = Til;

let queue = Promise.resolve();
/** Reads the cards, changes them, saves them. One change at a time. */
function changeCards(change) {
  const job = queue.then(async () => {
    const { cards = [] } = await chrome.storage.local.get('cards');
    const next = change(cards) || cards;
    await chrome.storage.local.set({ cards: next });
  });
  queue = job.catch(() => {});
  return job;
}

let counting = Promise.resolve();
function onUsage({ dollars, unknown }) {
  counting = counting.then(async () => {
    const month = isoDay().slice(0, 7);
    let { spent } = await chrome.storage.local.get('spent');
    if (spent?.month !== month) spent = { month, dollars: 0, requests: 0 };
    await chrome.storage.local.set({ spent: { month, dollars: spent.dollars + dollars, requests: (spent.requests || 0) + 1, unknown: spent.unknown || unknown } });
  });
}
const aiSettings = async () => ({ ...await readSettings(), onUsage });

const lookups = new Map(); // same word in the same sentence: not paid twice

const ACTIONS = {
  testKey: ({ provider, key }) => TilAIs.test(provider, key),
  openNotebook: async () => { await openNotebook(); return {}; },

  translate: async (m) => TilAI.translate(await aiSettings(), m.lines, m.before, m.after),

  lookup: async (m) => {
    const settings = await aiSettings();
    const key = [settings.target, settings.native, normalize(m.word), m.sentence].join('|');
    if (!lookups.has(key)) {
      if (lookups.size > 300) lookups.delete(lookups.keys().next().value);
      lookups.set(key, TilAI.lookup(settings, m.word, m.sentence));
      lookups.get(key).catch(() => lookups.delete(key));
    }
    return lookups.get(key);
  },

  sentence: async (m) => TilAI.sentence(await aiSettings(), m.word, m.meaning),

  saveCard: async ({ card }) => {
    await changeCards((cards) => (cards.some((c) => c.lang === card.lang && sameWord(c.word, card.word)) ? cards : [...cards, card]));
    // The word is saved at once; its other forms arrive a few seconds later.
    TilAI.forms(await aiSettings(), card.word, card.pos)
      .then((forms) => changeCards((cards) => cards.map((c) => (c.id === card.id ? { ...c, forms } : c)))).catch(() => {});
    return {};
  },
  importCards: async ({ cards: added }) => {
    await changeCards((cards) => [...cards, ...added.filter((a) => !cards.some((c) => c.lang === a.lang && sameWord(c.word, a.word)))]);
    return {};
  },
  patchCard: async ({ id, patch }) => { await changeCards((cards) => cards.map((c) => (c.id === id ? { ...c, ...patch } : c))); return {}; },
  removeCards: async ({ ids }) => { await changeCards((cards) => cards.filter((c) => !ids.includes(c.id))); return {}; },
};

chrome.runtime.onMessage.addListener((message, _sender, answer) => {
  const action = ACTIONS[message?.type];
  if (!action) return false;
  action(message).then(answer, (error) => {
    if (!error.code) console.error('[Til]', error);
    answer({ error: error.code || 'ai', ai: error.ai });
  });
  return true; // the answer comes later
});

/** The tab where the notebook is already open, if there is one. */
async function findNotebook(url) {
  if (chrome.runtime.getContexts) return (await chrome.runtime.getContexts({ contextTypes: ['TAB'], documentUrls: [url] }))[0];
  const [tab] = await chrome.tabs.query({ url: `${url}*` }); // Firefox
  return tab && { tabId: tab.id, windowId: tab.windowId };
}
async function openNotebook() {
  const url = chrome.runtime.getURL('src/notebook.html');
  const open = await findNotebook(url).catch(() => null);
  if (open) {
    await chrome.tabs.update(open.tabId, { active: true });
    await chrome.windows.update(open.windowId, { focused: true }).catch(() => {}); // no windows on some systems
  } else await chrome.tabs.create({ url });
}
chrome.action.onClicked.addListener(openNotebook);

chrome.runtime.onInstalled.addListener(({ reason }) => { if (reason === 'install') openNotebook(); });

readSettings().then(TilAIs.weeklyCheck).catch(() => {});
