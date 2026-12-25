// The AIs Til can use. They all speak the same "chat completions" language, so adding one is adding an entry.
//   keys    : page where the user creates a key          looks   : what its keys look like
//   free    : 'yes' (free offer), 'few' (a few requests a day), 'no' (paid)
//   prefer  : cheap models, best first. The newest one that matches AND still exists is used,
//             so a retired model is replaced without updating Til
//   model   : used only if the list of models cannot be read
//   price   : dollars per million tokens [input, output], for the estimate shown in the settings
(() => {
  const AIS = [
    { id: 'gemini', name: 'Google Gemini', url: 'https://generativelanguage.googleapis.com/v1beta/openai', keys: 'https://aistudio.google.com/apikey', looks: /^(AIza|AQ\.)/, free: 'yes',
      prefer: [/^gemini-[\d.]+-flash-lite$/, /^gemini-.*flash-lite/, /^gemini-[\d.]+-flash$/], model: 'gemini-3.5-flash-lite' },
    { id: 'groq', name: 'Groq', url: 'https://api.groq.com/openai/v1', keys: 'https://console.groq.com/keys', looks: /^gsk_/, free: 'yes',
      prefer: [/^openai\/gpt-oss-120b$/, /gpt-oss/, /llama.*70b/, /qwen|llama/], model: 'openai/gpt-oss-120b' },
    { id: 'openrouter', name: 'OpenRouter', url: 'https://openrouter.ai/api/v1', keys: 'https://openrouter.ai/keys', looks: /^sk-or-/, free: 'few',
      prefer: [/^openrouter\/free$/, /:free$/], model: 'openrouter/free' },
    { id: 'openai', name: 'OpenAI', url: 'https://api.openai.com/v1', keys: 'https://platform.openai.com/api-keys', looks: /^sk-(proj|svcacct|None)-/, free: 'no',
      prefer: [/^gpt-[\d.]+-luna$/, /^gpt-[\d.]+-nano$/, /^gpt-[\d.]+-mini$/], model: 'gpt-6-luna', price: { 'gpt-6-luna': [0.10, 0.50] } },
    { id: 'claude', name: 'Claude', url: 'https://api.anthropic.com/v1', keys: 'https://platform.claude.com/settings/keys', looks: /^sk-ant-/, free: 'no',
      prefer: [/^claude-haiku/, /^claude-.*haiku/], model: 'claude-haiku-5-5',
      headers: { 'anthropic-dangerous-direct-browser-access': 'true' }, listHeaders: (key) => ({ 'x-api-key': key, 'anthropic-version': '2023-06-01' }) },
    { id: 'mistral', name: 'Mistral', url: 'https://api.mistral.ai/v1', keys: 'https://console.mistral.ai/api-keys', free: 'no',
      prefer: [/^mistral-small-latest$/, /^mistral-small/, /^ministral/], model: 'mistral-small-latest', price: { 'mistral-small-latest': [0.10, 0.30] } },
    { id: 'deepseek', name: 'DeepSeek', url: 'https://api.deepseek.com', keys: 'https://platform.deepseek.com/api_keys', free: 'no',
      prefer: [/^deepseek-flash$/, /^deepseek-.*flash$/, /^deepseek-chat$/], model: 'deepseek-flash', price: { 'deepseek-flash': [0.30, 1.20] }, noThinking: { thinking: { type: 'disabled' } } },
    { id: 'grok', name: 'Grok (xAI)', url: 'https://api.x.ai/v1', keys: 'https://console.x.ai', looks: /^xai-/, free: 'no',
      prefer: [/^grok-.*fast.*non-reasoning/, /^grok-[\d.]+-fast/, /^grok-4\.3$/, /^grok-[\d.]+$/], model: 'grok-4.3', price: { 'grok-4.3': [1.25, 2.50] } },
  ];
  const find = (id) => AIS.find((a) => a.id === id);
  const whose = (key) => AIS.find((a) => a.looks?.test(key));

  const NOT_TEXT = /audio|image|tts|embed|live|realtime|transcri|whisper|guard|moderation|ocr|codex|search|vision|video|imagine|robot|speech|computer/i;
  const CHEAP = /lite|mini|nano|small|flash|luna|haiku|fast|free/i;
  const newest = (a, b) => { // gemini-3.5 before gemini-3.1
    const [x, y] = [a, b].map((s) => (s.match(/\d+/g) || []).map(Number));
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (y[i] ?? 0) - (x[i] ?? 0);
    return a.length - b.length;
  };
  /** The model to use among those that exist now. Never an expensive one by surprise: null if nothing cheap is found. */
  function chooseModel(ai, models) {
    const usable = models.filter((m) => !NOT_TEXT.test(m)).sort(newest);
    for (const wanted of [...ai.prefer, CHEAP]) { const m = usable.find((id) => wanted.test(id)); if (m) return m; }
    return null;
  }

  class AIError extends Error { constructor(code, ai) { super(code); this.code = code; this.ai = ai?.name; } }

  /** What an error answer means, whatever the AI (each has its own way of saying it). */
  function meaning(status, body) {
    const error = Array.isArray(body) ? body[0]?.error : body?.error;
    const words = `${error?.code ?? ''} ${error?.type ?? ''} ${error?.message ?? (typeof error === 'string' ? error : '')} ${body?.message ?? ''} ${body?.detail ?? ''}`;
    if (status === 402 || /insufficient[_ ](quota|balance|credit)|credit balance|billing[_ ](hard|not)|out of credit/i.test(words)) return 'quota';
    if (status === 401 || (status < 404 && /(invalid|incorrect|not valid|missing).{0,20}api.?key|api.?key.{0,20}(invalid|incorrect|not valid|not found|expired)/i.test(words))) return 'bad_key';
    if (status === 429) return 'busy';
    if (status >= 500) return 'busy';
    const aboutOption = /temperature|reasoning|response_format|json|thinking|parameter|unsupported_value/i.test(words);
    if (status === 404 || status === 410 || (/model/i.test(words) && !aboutOption && /not[_ ]found|not exist|decommission|deprecat|retired|no longer|not available|invalid model|unknown model|not a valid model/i.test(words))) return 'model_gone';
    if (status === 403) return 'refused';
    return 'option';
  }

  const send = async (ai, url, init, seconds) => {
    try {
      const response = await fetch(ai.url + url, { ...init, signal: AbortSignal.timeout(seconds * 1000) });
      return { status: response.status, body: await response.json().catch(() => null) };
    } catch { throw new AIError('network', ai); }
  };

  async function listModels(ai, key) {
    const { status, body } = await send(ai, '/models', { headers: ai.listHeaders?.(key) || { Authorization: `Bearer ${key}` } }, 15);
    if (status !== 200) { const code = meaning(status, body); if (code === 'bad_key') throw new AIError(code, ai); return []; }
    return (body?.data || []).map((m) => String(m.id || '').replace(/^models\//, '')).filter(Boolean);
  }

  // What worked last time with each AI: { model, level, checked, models }
  const memory = async () => (await chrome.storage.local.get({ engines: {} })).engines;
  async function remember(ai, change) {
    const engines = await memory();
    engines[ai.id] = { ...engines[ai.id], ...change };
    await chrome.storage.local.set({ engines });
    return engines[ai.id];
  }
  async function findModel(ai, key, without = '') {
    const models = (await listModels(ai, key)).filter((m) => m !== without);
    const model = models.length ? chooseModel(ai, models) : ai.model !== without && ai.model;
    if (!model) throw new AIError('no_model', ai);
    return remember(ai, { model, models: models.filter((m) => !NOT_TEXT.test(m)).sort(), level: 0, checked: Date.now() });
  }

  /** Options are not accepted by every model: from the best settings to none at all. */
  const optionLevels = (ai, temperature) => {
    const json = { response_format: { type: 'json_object' } };
    return [{ temperature, ...(ai.noThinking || { reasoning_effort: 'none' }), ...json }, { reasoning_effort: 'low', ...json }, json, {}];
  };

  /** One question to one AI. `chosen` is the model picked by the user, if any. Returns { answer, model, tokens }. */
  async function askOne(ai, key, messages, temperature, chosen = '') {
    let engine = (await memory())[ai.id];
    if (!engine?.model) engine = await findModel(ai, key);
    let model = chosen || engine.model;
    let level = engine.levels?.[model] ?? 0;
    let retried = false;
    let replaced = false;
    for (;;) {
      const { status, body } = await send(ai, '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, ...ai.headers },
        body: JSON.stringify({ model, messages, ...optionLevels(ai, temperature)[level] }),
      }, 40);
      if (status === 200) {
        const answer = readJSON(body?.choices?.[0]?.message?.content);
        if (answer) {
          if (engine.levels?.[model] !== level) await remember(ai, { levels: { ...engine.levels, [model]: level } });
          return { answer, model, tokens: [body.usage?.prompt_tokens || 0, body.usage?.completion_tokens || 0] };
        }
        if (retried) throw new AIError('ai', ai);
        retried = true;
        continue;
      }
      const code = meaning(status, body);
      console.warn('[Til]', ai.name, model, status, code);
      if (code === 'model_gone') {
        if (replaced) throw new AIError('no_model', ai);
        replaced = true;
        const old = model;
        engine = await findModel(ai, key, old);
        model = engine.model;
        level = 0;
        await chrome.storage.local.set({ notice: { key: 'ai_changed', old, model } });
      } else if (code === 'option' && level < 3) level++;
      else if (code === 'busy' && !retried) { retried = true; await new Promise((r) => setTimeout(r, 1500)); }
      else throw new AIError(code === 'option' ? 'ai' : code, ai);
    }
  }

  function readJSON(content) {
    const text = (Array.isArray(content) ? content.map((c) => c.text || '').join('') : String(content ?? '')).replace(/<think>[\s\S]*?<\/think>/g, '');
    try { const o = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); return o && typeof o === 'object' ? o : null; } catch { return null; }
  }

  /** Asks the AI in use, then the user's other keys if it fails (and if the user agreed to it). */
  async function ask(settings, messages, temperature) {
    const ids = [settings.provider, ...(settings.backup ? Object.keys(settings.keys) : [])].filter((id, i, all) => find(id) && settings.keys[id] && all.indexOf(id) === i);
    if (!ids.length) throw new AIError('no_key');
    let first = null;
    for (const id of ids) {
      const ai = find(id);
      try {
        const result = await askOne(ai, settings.keys[id], messages, temperature, settings.models?.[id]);
        const price = ai.price?.[result.model];
        settings.onUsage?.({ dollars: price ? (result.tokens[0] * price[0] + result.tokens[1] * price[1]) / 1e6 : 0, unknown: !price && ai.free === 'no' });
        return result.answer;
      } catch (error) { if (!error.code) throw error; first ??= error; }
    }
    throw first;
  }

  /** Checks a key for real: finds a model and asks it something. */
  async function test(id, key) {
    const ai = find(id);
    const start = Date.now();
    await findModel(ai, key);
    const { model } = await askOne(ai, key, [{ role: 'system', content: 'Answer in JSON: {"ok": true}' }, { role: 'user', content: '{"test": true}' }], 0);
    return { model, seconds: ((Date.now() - start) / 1000).toFixed(1) };
  }

  /** Once a week: is the model still there? If not, it is replaced before it fails. */
  async function weeklyCheck(settings) {
    const ai = find(settings.provider);
    const engine = (await memory())[settings.provider];
    if (!ai || !settings.keys[ai.id] || !engine || Date.now() - engine.checked < 7 * 864e5) return;
    const models = await listModels(ai, settings.keys[ai.id]).catch(() => []);
    if (!models.length || models.includes(engine.model)) { await remember(ai, { checked: Date.now(), ...(models.length ? { models: models.filter((m) => !NOT_TEXT.test(m)).sort() } : {}) }); return; }
    const { model } = await findModel(ai, settings.keys[ai.id]);
    await chrome.storage.local.set({ notice: { key: 'ai_changed', old: engine.model, model } });
  }

  globalThis.TilAIs = { AIS, find, whose, chooseModel, meaning, readJSON, ask, test, weeklyCheck, AIError };
  if (typeof module !== 'undefined') module.exports = globalThis.TilAIs;
})();
