'use strict';
const { HttpError } = require('../lib/http');

async function providerError(name, res) {
  let msg = '';
  try {
    const raw = await res.text();
    try {
      const j = JSON.parse(raw);
      msg = j.error?.message || j.error || j.message || raw;
    } catch {
      msg = raw;
    }
  } catch {
    /* sin cuerpo */
  }
  msg = String(typeof msg === 'string' ? msg : JSON.stringify(msg)).slice(0, 300);
  const status = res.status === 401 || res.status === 403 ? 401 : res.status === 429 ? 429 : 502;
  return new HttpError(status, 'provider_error', `${name} respondio ${res.status}: ${msg}`);
}

/** fetch que traduce fallos de red a HttpError sin filtrar detalles sensibles. */
async function safeFetch(name, url, init) {
  try {
    return await fetch(url, init);
  } catch (err) {
    if (init?.signal?.aborted) throw err;
    throw new HttpError(503, `${name}_unavailable`, `No se pudo conectar con ${name}.`);
  }
}

module.exports = { providerError, safeFetch };
