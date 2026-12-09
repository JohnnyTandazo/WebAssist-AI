'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadConfig } = require('../lib/env');
const { createApp } = require('../server');

const ORIGIN = 'moz-extension://11111111-2222-3333-4444-555555555555';
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

function listen(server) {
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
}

/** Ollama falso: registra la ultima peticion y responde despues de `delay` ms. */
function mockServer(handler) {
  const state = { last: null, delay: 0 };
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      state.last = { url: req.url, headers: req.headers, body: body ? JSON.parse(body) : null };
      setTimeout(() => handler(req, res, state), state.delay);
    });
  });
  return { server, state };
}

let app, base, mock, extMock, token, port;

test.before(async () => {
  mock = mockServer((req, res, state) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/api/tags') return res.end(JSON.stringify({ models: [{ name: 'qwen2.5:3b' }] }));
    if (req.url === '/api/version') return res.end(JSON.stringify({ version: '0.0.0-test' }));
    if (req.url === '/api/chat') {
      return res.end(JSON.stringify({ message: { content: 'respuesta local' }, prompt_eval_count: 5, eval_count: 7 }));
    }
    res.end('{}');
  });
  extMock = mockServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url.startsWith('/v1beta/models/') && req.method === 'POST') {
      return res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'respuesta gemini' }] } }] }));
    }
    if (req.url === '/v1/chat/completions') {
      return res.end(JSON.stringify({ choices: [{ message: { content: 'respuesta openai' } }] }));
    }
    res.statusCode = 404;
    res.end('{}');
  });
  const mockPort = await listen(mock.server);
  const extPort = await listen(extMock.server);

  const config = loadConfig({
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'wa-int-')),
    OLLAMA_URL: `http://127.0.0.1:${mockPort}`,
    GEMINI_BASE_URL: `http://127.0.0.1:${extPort}`,
    OPENAI_BASE_URL: `http://127.0.0.1:${extPort}`,
    MAX_IMAGE_MB: '1',
    AI_TIMEOUT_MS: '5000'
  });
  app = createApp(config);
  port = await listen(app.server);
  base = `http://127.0.0.1:${port}`;
  token = app.security.pair(app.security.pairingCode);
});

test.after(() => {
  app.server.close();
  mock.server.close();
  extMock.server.close();
  app.server.closeAllConnections?.();
});

async function call(method, route, { body, auth = true, origin = ORIGIN, headers = {} } = {}) {
  const h = { 'Content-Type': 'application/json', ...headers };
  if (auth) h['X-WebAssist-Token'] = token;
  if (origin) h.Origin = origin;
  const res = await fetch(base + route, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, headers: res.headers, json: await res.json().catch(() => null) };
}

test('health no requiere token', async () => {
  const r = await call('GET', '/api/health', { auth: false });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
});

test('CORS: refleja origen de extension y rechaza otros', async () => {
  const ok = await call('GET', '/api/health', { auth: false });
  assert.equal(ok.headers.get('access-control-allow-origin'), ORIGIN);
  const bad = await call('GET', '/api/health', { auth: false, origin: 'https://evil.com' });
  assert.equal(bad.status, 403);
  assert.equal(bad.headers.get('access-control-allow-origin'), null);
});

test('rechaza Host no loopback (DNS rebinding)', async () => {
  const r = await new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port, path: '/api/health', headers: { Host: 'evil.example.com' } }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    });
    req.end();
  });
  assert.equal(r, 403);
});

test('preflight OPTIONS responde 204', async () => {
  const res = await fetch(base + '/api/analyze', { method: 'OPTIONS', headers: { Origin: ORIGIN } });
  assert.equal(res.status, 204);
});

test('sin token -> 401; token incorrecto -> 401', async () => {
  assert.equal((await call('GET', '/api/status', { auth: false })).status, 401);
  const r = await call('GET', '/api/status', { auth: false, headers: { 'X-WebAssist-Token': 'nope' } });
  assert.equal(r.status, 401);
});

test('pareo con codigo incorrecto -> 401', async () => {
  const r = await call('POST', '/api/pair', { auth: false, body: { code: 'ZZZZZZZZ' } });
  assert.equal(r.status, 401);
});

test('status: Ollama, proveedores, limites y RAM', async () => {
  const r = await call('GET', '/api/status');
  assert.equal(r.status, 200);
  assert.equal(r.json.ollama.up, true);
  assert.deepEqual(r.json.ollama.models, ['qwen2.5:3b']);
  assert.equal(r.json.providers.gemini.configured, false);
  assert.ok(r.json.ram.totalMb > 0);
  assert.equal(r.json.limits.maxImageMb, 1);
});

test('analyze local: devuelve respuesta y envia opciones a Ollama', async () => {
  const r = await call('POST', '/api/analyze', { body: { text: 'Hola mundo', question: 'Que dice?', maxTokens: 99999 } });
  assert.equal(r.status, 200);
  assert.equal(r.json.text, 'respuesta local');
  const sent = mock.state.last.body;
  assert.equal(sent.stream, false);
  assert.equal(sent.options.num_predict, 700);
  assert.equal(sent.messages[0].role, 'system');
  assert.ok(sent.messages.at(-1).content.includes('Hola mundo'));
});

test('analyze: peticion vacia -> 400; proveedor invalido -> 400; modelo invalido -> 400', async () => {
  assert.equal((await call('POST', '/api/analyze', { body: {} })).status, 400);
  assert.equal((await call('POST', '/api/analyze', { body: { text: 'x', provider: 'zzz' } })).status, 400);
  assert.equal((await call('POST', '/api/analyze', { body: { text: 'x', model: '../../etc' } })).status, 400);
});

test('analyze: imagen valida llega a Ollama como base64', async () => {
  const r = await call('POST', '/api/analyze', { body: { image: PNG, question: 'describe' } });
  assert.equal(r.status, 200);
  assert.equal(mock.state.last.body.messages.at(-1).images.length, 1);
});

test('analyze: imagen demasiado grande -> 413; formato invalido -> 400', async () => {
  const big = `data:image/png;base64,${'A'.repeat(1.5 * 1024 * 1024)}`;
  assert.equal((await call('POST', '/api/analyze', { body: { image: big } })).status, 413);
  assert.equal((await call('POST', '/api/analyze', { body: { image: 'data:text/html;base64,AAAA' } })).status, 400);
});

test('externos: sin consentimiento -> 403; sin clave -> 400', async () => {
  const a = await call('POST', '/api/analyze', { body: { text: 'x', provider: 'gemini' } });
  assert.equal(a.status, 403);
  assert.equal(a.json.error.code, 'consent_required');
  const b = await call('POST', '/api/analyze', { body: { text: 'x', provider: 'gemini', externalConsent: true } });
  assert.equal(b.status, 400);
  assert.equal(b.json.error.code, 'missing_key');
});

test('claves: se guardan en el servidor y nunca se devuelven', async () => {
  const set = await call('POST', '/api/settings/keys', { body: { provider: 'gemini', key: 'gemini-key-secreta-1234' } });
  assert.equal(set.json.configured, true);
  assert.ok(!JSON.stringify(set.json).includes('secreta'));
  await call('POST', '/api/settings/keys', { body: { provider: 'openai', key: 'openai-key-secreta-5678' } });
  const st = await call('GET', '/api/status');
  assert.ok(!JSON.stringify(st.json).includes('secreta'));
  assert.equal(st.json.providers.openai.configured, true);
  const file = fs.readFileSync(path.join(app.config.dataDir, 'secrets.json'), 'utf8');
  assert.ok(file.includes('gemini-key-secreta-1234'));
});

test('analyze con Gemini y OpenAI (simulados) usa la clave del servidor', async () => {
  const g = await call('POST', '/api/analyze', { body: { text: 'x', provider: 'gemini', externalConsent: true } });
  assert.equal(g.json.text, 'respuesta gemini');
  assert.equal(extMock.state.last.headers['x-goog-api-key'], 'gemini-key-secreta-1234');
  const o = await call('POST', '/api/analyze', { body: { text: 'x', provider: 'openai', externalConsent: true } });
  assert.equal(o.json.text, 'respuesta openai');
  assert.equal(extMock.state.last.headers.authorization, 'Bearer openai-key-secreta-5678');
});

test('compare: ejecuta ambos y resume diferencias; exige consentimiento', async () => {
  assert.equal((await call('POST', '/api/compare', { body: { text: 'x' } })).status, 403);
  const r = await call('POST', '/api/compare', { body: { text: 'x', externalConsent: true } });
  assert.equal(r.status, 200);
  assert.equal(r.json.results.gemini.text, 'respuesta gemini');
  assert.equal(r.json.results.openai.text, 'respuesta openai');
  assert.ok(r.json.summary.text.includes('Vocabulario'));
});

test('una tarea pesada a la vez: la segunda recibe 429', async () => {
  mock.state.delay = 400;
  const first = call('POST', '/api/analyze', { body: { text: 'lenta' } });
  await new Promise((r) => setTimeout(r, 100));
  const second = await call('POST', '/api/analyze', { body: { text: 'otra' } });
  assert.equal(second.status, 429);
  assert.equal((await first).status, 200);
  mock.state.delay = 0;
});

test('ocr: imagen ausente -> 400; sin datos instalados -> 503 o resultado', async () => {
  assert.equal((await call('POST', '/api/ocr', { body: {} })).status, 400);
  const r = await call('POST', '/api/ocr', { body: { image: PNG } });
  assert.ok([200, 503].includes(r.status));
});

test('ruta inexistente -> 404; cuerpo gigante -> 413', async () => {
  assert.equal((await call('GET', '/api/nada')).status, 404);
  const huge = 'x'.repeat(app.config.maxImageBytes * 2 + app.config.maxTextChars * 5);
  assert.equal((await call('POST', '/api/analyze', { body: { text: huge } })).status, 413);
});

test('status?local=0 no consulta Ollama', async () => {
  mock.state.last = null;
  const r = await call('GET', '/api/status?local=0');
  assert.equal(r.status, 200);
  assert.equal(r.json.ollama.up, false);
  assert.equal(mock.state.last, null);
  assert.ok(r.json.externalQuota.used >= 1);
});

test('unload libera modelo en Ollama', async () => {
  const r = await call('POST', '/api/ollama/unload', { body: { model: 'qwen2.5:3b' } });
  assert.equal(r.status, 200);
  assert.equal(mock.state.last.body.keep_alive, 0);
});
