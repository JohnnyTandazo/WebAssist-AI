'use strict';
(function () {
  const BASE = 'http://127.0.0.1:8787';

  class ApiError extends Error {
    constructor(status, code, message) {
      super(message);
      this.status = status;
      this.code = code;
    }
  }

  async function request(method, path, { body, token, signal } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['X-WebAssist-Token'] = token;
    let res;
    try {
      res = await fetch(BASE + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal
      });
    } catch (err) {
      if (err.name === 'AbortError') throw err;
      throw new ApiError(0, 'offline', 'No se pudo conectar con el servidor local. Inicialo con "npm start".');
    }
    let data = null;
    try {
      data = await res.json();
    } catch {
      /* sin cuerpo JSON */
    }
    if (!res.ok) {
      const e = data?.error || {};
      throw new ApiError(res.status, e.code || 'error', e.message || `Error ${res.status}`);
    }
    return data;
  }

  async function client() {
    const { token } = await WA.storage.getSettings();
    return {
      health: () => request('GET', '/api/health'),
      pair: (code) => request('POST', '/api/pair', { body: { code } }),
      status: (local = true) => request('GET', `/api/status${local ? '' : '?local=0'}`, { token }),
      models: (provider, consent) =>
        request('GET', `/api/providers/models?provider=${encodeURIComponent(provider)}${consent ? '&consent=1' : ''}`, { token }),
      analyze: (body, signal) => request('POST', '/api/analyze', { body, token, signal }),
      compare: (body, signal) => request('POST', '/api/compare', { body, token, signal }),
      ocr: (image, signal) => request('POST', '/api/ocr', { body: { image }, token, signal }),
      setKey: (provider, key) => request('POST', '/api/settings/keys', { body: { provider, key }, token }),
      deleteKey: (provider) => request('POST', '/api/settings/keys', { body: { provider, delete: true }, token }),
      unload: (model) => request('POST', '/api/ollama/unload', { body: { model }, token })
    };
  }

  globalThis.WA = Object.assign(globalThis.WA || {}, { api: { client, ApiError } });
})();
