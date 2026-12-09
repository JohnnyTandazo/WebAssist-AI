'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LOOPBACK = new Set(['127.0.0.1', '::1', '[::1]', 'localhost']);

function parseEnvFile(file) {
  const out = {};
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch {
    return out;
  }
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}

function intVal(value, def, min, max) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}

function autoThreads() {
  const cores = require('node:os').cpus().length || 2;
  return Math.max(1, Math.min(4, cores - 2));
}

function isLoopbackHost(host) {
  return LOOPBACK.has(String(host).toLowerCase());
}

function loadConfig(overrides = {}) {
  const file = parseEnvFile(path.join(ROOT, '.env'));
  const get = (k, d = '') => {
    if (overrides[k] !== undefined) return String(overrides[k]);
    if (process.env[k] !== undefined && process.env[k] !== '') return process.env[k];
    if (file[k] !== undefined && file[k] !== '') return file[k];
    return d;
  };

  const host = get('HOST', '127.0.0.1');
  if (!isLoopbackHost(host)) {
    throw new Error(`HOST "${host}" no permitido: el servidor solo puede escuchar en loopback.`);
  }
  const ollamaUrl = get('OLLAMA_URL', 'http://127.0.0.1:11434').replace(/\/+$/, '');
  let ollamaHost;
  try {
    ollamaHost = new URL(ollamaUrl).hostname;
  } catch {
    throw new Error(`OLLAMA_URL invalida: ${ollamaUrl}`);
  }
  if (!isLoopbackHost(ollamaHost)) {
    throw new Error(`OLLAMA_URL "${ollamaUrl}" debe apuntar a loopback.`);
  }

  return {
    root: ROOT,
    host,
    port: intVal(get('PORT', '8787'), 8787, 0, 65535),
    ollamaUrl,
    ollamaModel: get('OLLAMA_MODEL', 'qwen2.5:3b'),
    // Por defecto se adapta al equipo: deja 2 nucleos libres, entre 1 y 4.
    numThreads: intVal(get('OLLAMA_NUM_THREADS', String(autoThreads())), autoThreads(), 1, 64),
    numCtx: intVal(get('NUM_CTX', '4096'), 4096, 512, 131072),
    maxOutputTokens: intVal(get('MAX_OUTPUT_TOKENS', '700'), 700, 16, 8192),
    maxImageBytes: intVal(get('MAX_IMAGE_MB', '6'), 6, 1, 50) * 1024 * 1024,
    maxTextChars: intVal(get('MAX_TEXT_CHARS', '60000'), 60000, 1000, 1000000),
    externalDailyLimit: intVal(get('EXTERNAL_DAILY_LIMIT', '100'), 100, 0, 100000),
    aiTimeoutMs: intVal(get('AI_TIMEOUT_MS', '120000'), 120000, 1000, 1800000),
    ocrTimeoutMs: intVal(get('OCR_TIMEOUT_MS', '120000'), 120000, 1000, 1800000),
    dataDir: path.resolve(get('DATA_DIR', path.join(ROOT, '.data'))),
    geminiBaseUrl: get('GEMINI_BASE_URL', 'https://generativelanguage.googleapis.com').replace(/\/+$/, ''),
    openaiBaseUrl: get('OPENAI_BASE_URL', 'https://api.openai.com').replace(/\/+$/, ''),
    envKeys: { gemini: get('GEMINI_API_KEY'), openai: get('OPENAI_API_KEY') },
    defaultModels: { ollama: get('OLLAMA_MODEL', 'qwen2.5:3b'), gemini: 'gemini-2.5-flash', openai: 'gpt-4o-mini' }
  };
}

module.exports = { loadConfig, isLoopbackHost, parseEnvFile };
