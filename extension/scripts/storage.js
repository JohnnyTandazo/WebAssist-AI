'use strict';
(function () {
  const ext = globalThis.browser || globalThis.chrome;
  const DEFAULTS = { provider: 'ollama', model: '', maxTokens: 500, externalConsent: false, token: '' };
  const HISTORY_MAX = 30;

  async function getSettings() {
    const { settings } = await ext.storage.local.get('settings');
    return { ...DEFAULTS, ...(settings || {}) };
  }

  async function saveSettings(patch) {
    const next = { ...(await getSettings()), ...patch };
    await ext.storage.local.set({ settings: next });
    return next;
  }

  async function getHistory() {
    const { history } = await ext.storage.local.get('history');
    return Array.isArray(history) ? history : [];
  }

  async function addHistory(entry) {
    const list = await getHistory();
    list.unshift({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, date: Date.now(), ...entry });
    await ext.storage.local.set({ history: list.slice(0, HISTORY_MAX) });
  }

  async function deleteHistory(id) {
    const list = (await getHistory()).filter((h) => h.id !== id);
    await ext.storage.local.set({ history: list });
  }

  async function clearHistory() {
    await ext.storage.local.set({ history: [] });
  }

  async function clearAll() {
    await ext.storage.local.clear();
  }

  globalThis.WA = Object.assign(globalThis.WA || {}, {
    ext,
    storage: { getSettings, saveSettings, getHistory, addHistory, deleteHistory, clearHistory, clearAll }
  });
})();
