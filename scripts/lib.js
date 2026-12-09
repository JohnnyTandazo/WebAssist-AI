'use strict';
// Utilidades multiplataforma (Windows, macOS, Linux) sin dependencias.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const SERVER = path.join(ROOT, 'server');
const IS_WIN = process.platform === 'win32';

/** Ejecuta un comando heredando la consola; resuelve con el codigo de salida. */
function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: 'inherit', shell: IS_WIN && /^(npm|npx)$/.test(cmd), ...opts });
    child.on('error', (e) => {
      console.error(`No se pudo ejecutar ${cmd}: ${e.message}`);
      resolve(1);
    });
    child.on('exit', (code) => resolve(code ?? 1));
  });
}

function npm(args, cwd) {
  return run('npm', args, { cwd });
}

function hasServerDeps() {
  return fs.existsSync(path.join(SERVER, 'node_modules', 'tesseract.js'));
}

/** Busca el ejecutable de Ollama en el PATH y en ubicaciones habituales. */
function findOllama() {
  const probe = spawnSync(IS_WIN ? 'where' : 'which', ['ollama'], { encoding: 'utf8' });
  if (probe.status === 0) {
    const first = probe.stdout.split(/\r?\n/).find(Boolean);
    if (first) return first.trim();
  }
  const home = os.homedir();
  const candidates = IS_WIN
    ? [
        path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Ollama', 'ollama.exe'),
        path.join(process.env.ProgramFiles || '', 'Ollama', 'ollama.exe')
      ]
    : [
        '/usr/local/bin/ollama',
        '/usr/bin/ollama',
        '/opt/homebrew/bin/ollama',
        path.join(home, '.local', 'bin', 'ollama'),
        '/Applications/Ollama.app/Contents/Resources/ollama'
      ];
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

async function ollamaUp(url = 'http://127.0.0.1:11434') {
  try {
    const res = await fetch(`${url}/api/version`, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

function readEnvModel() {
  if (process.env.OLLAMA_MODEL) return process.env.OLLAMA_MODEL;
  try {
    const raw = fs.readFileSync(path.join(SERVER, '.env'), 'utf8');
    const m = raw.match(/^\s*OLLAMA_MODEL\s*=\s*(\S+)/m);
    if (m) return m[1];
  } catch {
    /* sin .env */
  }
  return 'qwen2.5:3b';
}

const OLLAMA_HELP = IS_WIN
  ? 'Instala Ollama desde https://ollama.com/download y vuelve a ejecutar este comando.'
  : process.platform === 'darwin'
    ? 'Instala Ollama con "brew install ollama" o desde https://ollama.com/download.'
    : 'Instala Ollama con "curl -fsSL https://ollama.com/install.sh | sh" (https://ollama.com/download).';

module.exports = { ROOT, SERVER, IS_WIN, run, npm, hasServerDeps, findOllama, ollamaUp, readEnvModel, OLLAMA_HELP };
