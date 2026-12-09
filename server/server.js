'use strict';
const http = require('node:http');
const os = require('node:os');
const { loadConfig } = require('./lib/env');
const { HttpError, readJson, sendJson } = require('./lib/http');
const { createSecurity } = require('./lib/security');
const { Limiter, DailyQuota } = require('./lib/limits');
const { cleanText, buildMessages } = require('./lib/context');
const { summarizeDifferences } = require('./lib/compare');
const { createOcr } = require('./ocr/ocr');
const ollama = require('./providers/ollama');
const gemini = require('./providers/gemini');
const openai = require('./providers/openai');

const VERSION = '2.0.0';
const PROVIDERS = { ollama, gemini, openai };
const EXTERNAL = new Set(['gemini', 'openai']);
const MODEL_PATTERN = /^[\w.:\-/]{1,100}$/;
const MODEL_RE = { test: (v) => MODEL_PATTERN.test(v) && !v.includes('..') && !v.startsWith('/') };
const DATA_URL_RE = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/;

function parseImage(value, maxBytes) {
  if (value === undefined || value === null || value === '') return null;
  const m = typeof value === 'string' ? DATA_URL_RE.exec(value) : null;
  if (!m) throw new HttpError(400, 'bad_image', 'La imagen debe ser un data URL base64 (png, jpeg, webp o gif).');
  const b64 = m[2];
  const bytes = Math.floor((b64.length * 3) / 4) - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0);
  if (bytes > maxBytes) {
    throw new HttpError(413, 'image_too_large', `La imagen supera el maximo de ${Math.round(maxBytes / 1048576)} MB.`);
  }
  return { mime: m[1], base64: b64, bytes };
}

function parseHistory(value) {
  if (!Array.isArray(value)) return [];
  return value
    .slice(-10)
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
}

function parseAnalyze(body, config, { requireProvider = true } = {}) {
  const provider = body.provider ?? 'ollama';
  if (requireProvider && !PROVIDERS[provider]) throw new HttpError(400, 'bad_provider', 'Proveedor no valido.');
  const model = body.model ? String(body.model) : '';
  if (model && !MODEL_RE.test(model)) throw new HttpError(400, 'bad_model', 'Nombre de modelo no valido.');
  const question = typeof body.question === 'string' ? body.question.slice(0, 4000) : '';
  const cleaned = cleanText(body.text, config.maxTextChars);
  const image = parseImage(body.image, config.maxImageBytes);
  if (!cleaned.text && !image && !question.trim()) {
    throw new HttpError(400, 'empty_request', 'Envia texto, una imagen o una pregunta.');
  }
  const asked = Number.parseInt(body.maxTokens, 10);
  const maxTokens = Number.isFinite(asked) ? Math.min(Math.max(asked, 16), config.maxOutputTokens) : config.maxOutputTokens;
  return {
    provider,
    model,
    question,
    text: cleaned.text,
    truncated: cleaned.truncated,
    image,
    history: parseHistory(body.history),
    maxTokens,
    consent: body.externalConsent === true
  };
}

function createApp(config, { log = () => {} } = {}) {
  const security = createSecurity(config);
  const limiter = new Limiter(1);
  const quota = new DailyQuota(config.externalDailyLimit);
  const ocr = createOcr(config);
  const bodyLimit = Math.ceil(config.maxImageBytes * 1.4) + config.maxTextChars * 4 + 200_000;

  function requireExternal(provider, consent) {
    if (!consent) {
      throw new HttpError(403, 'consent_required', 'Proveedor externo: activa el consentimiento en Configuracion.');
    }
    const apiKey = security.getKey(provider);
    if (!apiKey) throw new HttpError(400, 'missing_key', `Falta la clave API de ${provider}.`);
    return apiKey;
  }

  async function callProvider(req, signal) {
    const apiKey = EXTERNAL.has(req.provider) ? security.getKey(req.provider) : undefined;
    const model = req.model || config.defaultModels[req.provider];
    const { system, messages } = buildMessages({
      question: req.question,
      text: req.text,
      hasImage: Boolean(req.image),
      history: req.history,
      truncated: req.truncated
    });
    const started = Date.now();
    const out = await PROVIDERS[req.provider].chat({
      config,
      apiKey,
      model,
      system,
      messages,
      image: req.image,
      maxTokens: req.maxTokens,
      signal
    });
    return { text: out.text, usage: out.usage, provider: req.provider, model, ms: Date.now() - started };
  }

  const routes = {
    'GET /api/health': {
      auth: false,
      handler: async () => ({ ok: true, name: 'webassist-ai', version: VERSION })
    },

    'POST /api/pair': {
      auth: false,
      handler: async (ctx) => {
        const token = security.pair(ctx.body.code);
        const next = security.rotateCode();
        log(`Pareo correcto. Nuevo codigo de pareo: ${next}`);
        return { token };
      }
    },

    'GET /api/status': {
      handler: async (ctx) => {
        const signal = AbortSignal.timeout(2500);
        const probeLocal = ctx.url.searchParams.get('local') !== '0'; // local=0: no tocar Ollama
        let models = [];
        let up = false;
        if (probeLocal) {
          try {
            models = await ollama.listModels({ config, signal });
            up = true;
          } catch {
            /* ollama apagado */
          }
        }
        const ver = up ? await ollama.version({ config, signal: AbortSignal.timeout(2500) }) : null;
        return {
          ok: true,
          version: VERSION,
          busy: limiter.busy,
          ollama: { up, version: ver, models, defaultModel: config.ollamaModel },
          providers: {
            ollama: { available: up },
            gemini: { configured: security.hasKey('gemini') },
            openai: { configured: security.hasKey('openai') }
          },
          ocr: { available: ocr.available() },
          externalQuota: quota.usage,
          limits: {
            maxOutputTokens: config.maxOutputTokens,
            maxImageMb: config.maxImageBytes / 1048576,
            maxTextChars: config.maxTextChars,
            numCtx: config.numCtx
          },
          ram: { totalMb: Math.round(os.totalmem() / 1048576), freeMb: Math.round(os.freemem() / 1048576) }
        };
      }
    },

    'GET /api/providers/models': {
      handler: async (ctx) => {
        const provider = ctx.url.searchParams.get('provider') || 'ollama';
        if (!PROVIDERS[provider]) throw new HttpError(400, 'bad_provider', 'Proveedor no valido.');
        const apiKey = EXTERNAL.has(provider)
          ? requireExternal(provider, ctx.url.searchParams.get('consent') === '1')
          : undefined;
        const models = await PROVIDERS[provider].listModels({ config, apiKey, signal: AbortSignal.timeout(15000) });
        return { provider, models, defaultModel: config.defaultModels[provider] };
      }
    },

    'POST /api/analyze': {
      handler: async (ctx) => {
        const req = parseAnalyze(ctx.body, config);
        if (EXTERNAL.has(req.provider)) {
          requireExternal(req.provider, req.consent);
          quota.take(1);
        }
        return limiter.run((signal) => callProvider(req, signal), { timeoutMs: config.aiTimeoutMs, signal: ctx.signal });
      }
    },

    'POST /api/compare': {
      handler: async (ctx) => {
        const req = parseAnalyze(ctx.body, config, { requireProvider: false });
        requireExternal('gemini', req.consent);
        requireExternal('openai', req.consent);
        const models = ctx.body.models && typeof ctx.body.models === 'object' ? ctx.body.models : {};
        for (const m of [models.gemini, models.openai]) {
          if (m && !MODEL_RE.test(String(m))) throw new HttpError(400, 'bad_model', 'Nombre de modelo no valido.');
        }
        quota.take(2);
        return limiter.run(
          async (signal) => {
            const run = async (provider) => {
              try {
                const r = await callProvider({ ...req, provider, model: models[provider] || '' }, signal);
                return { ok: true, ...r };
              } catch (err) {
                if (signal?.aborted) throw err;
                return { ok: false, provider, error: err.message, code: err.code || 'error' };
              }
            };
            const [g, o] = await Promise.all([run('gemini'), run('openai')]);
            const out = { results: { gemini: g, openai: o }, summary: null };
            if (g.ok && o.ok) out.summary = summarizeDifferences(g.text, o.text);
            return out;
          },
          { timeoutMs: config.aiTimeoutMs, signal: ctx.signal }
        );
      }
    },

    'POST /api/ocr': {
      handler: async (ctx) => {
        const image = parseImage(ctx.body.image, config.maxImageBytes);
        if (!image) throw new HttpError(400, 'empty_request', 'Falta la imagen.');
        const started = Date.now();
        const out = await limiter.run((signal) => ocr.recognize(Buffer.from(image.base64, 'base64'), signal), {
          timeoutMs: config.ocrTimeoutMs,
          signal: ctx.signal
        });
        return { ...out, ms: Date.now() - started };
      }
    },

    'POST /api/settings/keys': {
      handler: async (ctx) => {
        const { provider, key } = ctx.body;
        security.setKey(provider, ctx.body.delete === true ? null : key);
        return { ok: true, provider, configured: security.hasKey(provider) };
      }
    },

    'POST /api/ollama/unload': {
      handler: async (ctx) => {
        const model = ctx.body.model ? String(ctx.body.model) : config.ollamaModel;
        if (!MODEL_RE.test(model)) throw new HttpError(400, 'bad_model', 'Nombre de modelo no valido.');
        await ollama.unload({ config, model, signal: AbortSignal.timeout(15000) });
        return { ok: true, model };
      }
    }
  };

  const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    try {
      if (origin && !security.originAllowed(origin)) {
        throw new HttpError(403, 'origin_not_allowed', 'Origen no permitido.');
      }
      const port = req.socket.localPort;
      const allowedHosts = [`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`];
      if (!allowedHosts.includes(String(req.headers.host || '').toLowerCase())) {
        throw new HttpError(403, 'host_not_allowed', 'Host no permitido.');
      }
      const cors = origin
        ? {
            'Access-Control-Allow-Origin': origin,
            'Access-Control-Allow-Headers': 'Content-Type, X-WebAssist-Token',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Max-Age': '600',
            Vary: 'Origin'
          }
        : {};
      res.setHeader('Vary', 'Origin');
      for (const [k, v] of Object.entries(cors)) res.setHeader(k, v);

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        return res.end();
      }

      const url = new URL(req.url, `http://127.0.0.1:${port}`);
      const route = routes[`${req.method} ${url.pathname}`];
      if (!route) throw new HttpError(404, 'not_found', 'Ruta no encontrada.');

      if (route.auth !== false && !security.verifyToken(req.headers['x-webassist-token'])) {
        throw new HttpError(401, 'unauthorized', 'Token ausente o invalido. Empareja la extension.');
      }

      const ctrl = new AbortController();
      res.on('close', () => {
        if (!res.writableEnded) ctrl.abort();
      });
      const body = req.method === 'POST' ? await readJson(req, bodyLimit) : {};
      const result = await route.handler({ req, url, body, signal: ctrl.signal });
      sendJson(res, 200, result);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : 500;
      if (status >= 500 && !(err instanceof HttpError)) log(`Error interno: ${err.stack || err.message}`);
      sendJson(res, status, {
        ok: false,
        error: { code: err.code || 'internal_error', message: err instanceof HttpError ? err.message : 'Error interno del servidor.' }
      });
    }
  });

  return { server, security, limiter, ocr, config };
}

function main() {
  const config = loadConfig();
  const app = createApp(config, { log: (m) => console.log(m) });
  app.server.listen(config.port, config.host, () => {
    const { port } = app.server.address();
    console.log(`WebAssist AI ${VERSION} escuchando en http://${config.host}:${port}`);
    console.log(`Ollama: ${config.ollamaUrl}  Modelo: ${config.ollamaModel}`);
    console.log(`OCR: ${app.ocr.available() ? 'listo' : 'sin datos (ejecuta npm run setup-ocr)'}`);
    console.log('');
    console.log(`  CODIGO DE PAREO: ${app.security.pairingCode}`);
    console.log('');
  });
  const stop = () => {
    app.ocr.terminate().finally(() => process.exit(0));
    app.server.close();
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

if (require.main === module) main();

module.exports = { createApp };
