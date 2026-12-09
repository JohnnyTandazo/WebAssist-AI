'use strict';
const { HttpError } = require('../lib/http');
const { providerError, safeFetch } = require('./common');

async function chat({ config, model, system, messages, image, maxTokens, signal }) {
  const msgs = [{ role: 'system', content: system }, ...messages.map((m) => ({ ...m }))];
  if (image) msgs[msgs.length - 1].images = [image.base64];
  const res = await safeFetch('ollama', `${config.ollamaUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: msgs,
      stream: false,
      keep_alive: '5m',
      options: { num_ctx: config.numCtx, num_thread: config.numThreads, num_predict: maxTokens, temperature: 0.3 }
    }),
    signal
  });
  if (!res.ok) {
    const err = await providerError('Ollama', res);
    if (res.status === 404) err.message += ` (descarga el modelo con: ollama pull ${model})`;
    throw err;
  }
  const data = await res.json();
  return {
    text: data.message?.content ?? '',
    usage: { input: data.prompt_eval_count, output: data.eval_count }
  };
}

async function listModels({ config, signal }) {
  const res = await safeFetch('ollama', `${config.ollamaUrl}/api/tags`, { signal });
  if (!res.ok) throw await providerError('Ollama', res);
  const data = await res.json();
  return (data.models || []).map((m) => m.name).filter(Boolean);
}

async function version({ config, signal }) {
  try {
    const res = await fetch(`${config.ollamaUrl}/api/version`, { signal });
    return res.ok ? (await res.json()).version || null : null;
  } catch {
    return null;
  }
}

async function unload({ config, model, signal }) {
  const res = await safeFetch('ollama', `${config.ollamaUrl}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, keep_alive: 0 }),
    signal
  });
  if (!res.ok) throw await providerError('Ollama', res);
}

module.exports = { chat, listModels, version, unload, HttpError };
