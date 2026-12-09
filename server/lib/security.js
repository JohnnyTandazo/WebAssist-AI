'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { HttpError } = require('./http');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PROVIDERS = ['gemini', 'openai'];

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function newCode() {
  let out = '';
  for (let i = 0; i < 8; i++) out += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return out;
}

function writePrivate(file, content) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, content, { mode: 0o600 });
  fs.renameSync(tmp, file);
  try {
    fs.chmodSync(file, 0o600);
  } catch {
    /* Windows: sin chmod real */
  }
}

function originAllowed(origin) {
  if (!origin) return true;
  return /^(moz-extension|chrome-extension):\/\/[a-zA-Z0-9-]+$/.test(origin);
}

function createSecurity(config) {
  fs.mkdirSync(config.dataDir, { recursive: true, mode: 0o700 });
  const tokenFile = path.join(config.dataDir, 'token');
  const secretsFile = path.join(config.dataDir, 'secrets.json');

  let token = '';
  try {
    token = fs.readFileSync(tokenFile, 'utf8').trim();
  } catch {
    /* se crea abajo */
  }
  if (token.length < 32) {
    token = crypto.randomBytes(32).toString('hex');
    writePrivate(tokenFile, token);
  }

  let pairingCode = newCode();
  const fails = { count: 0, resetAt: 0 };

  function readSecrets() {
    try {
      const data = JSON.parse(fs.readFileSync(secretsFile, 'utf8'));
      return data && typeof data === 'object' ? data : {};
    } catch {
      return {};
    }
  }

  return {
    get pairingCode() {
      return pairingCode;
    },
    rotateCode() {
      pairingCode = newCode();
      return pairingCode;
    },
    originAllowed,

    /** Canjea el codigo de pareo por el token. */
    pair(code) {
      const now = Date.now();
      if (now > fails.resetAt) {
        fails.count = 0;
        fails.resetAt = now + 60_000;
      }
      if (fails.count >= 5) {
        throw new HttpError(429, 'too_many_attempts', 'Demasiados intentos. Espera un minuto.');
      }
      const clean = String(code || '').trim().toUpperCase();
      if (!clean || !safeEqual(clean, pairingCode)) {
        fails.count++;
        throw new HttpError(401, 'bad_code', 'Codigo de pareo incorrecto.');
      }
      fails.count = 0;
      return token;
    },

    verifyToken(value) {
      return typeof value === 'string' && value.length > 0 && safeEqual(value, token);
    },

    getKey(provider) {
      if (!PROVIDERS.includes(provider)) return '';
      return readSecrets()[provider] || config.envKeys[provider] || '';
    },

    hasKey(provider) {
      return Boolean(this.getKey(provider));
    },

    setKey(provider, key) {
      if (!PROVIDERS.includes(provider)) throw new HttpError(400, 'bad_provider', 'Proveedor no valido.');
      const secrets = readSecrets();
      if (key === null || key === '') {
        delete secrets[provider];
      } else {
        if (typeof key !== 'string' || key.length < 8 || key.length > 512 || /[\s\x00-\x1f]/.test(key)) {
          throw new HttpError(400, 'bad_key', 'La clave API no tiene un formato valido.');
        }
        secrets[provider] = key;
      }
      writePrivate(secretsFile, JSON.stringify(secrets));
    }
  };
}

module.exports = { createSecurity, originAllowed, safeEqual, PROVIDERS };
