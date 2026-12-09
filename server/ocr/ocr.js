'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { HttpError } = require('../lib/http');

/** OCR local con Tesseract.js (spa+eng). El worker se crea bajo demanda y se reutiliza. */
function createOcr(config) {
  const langPath = path.join(config.dataDir, 'tessdata');
  let worker = null;
  let starting = null;

  function available() {
    return (
      fs.existsSync(path.join(langPath, 'spa.traineddata.gz')) && fs.existsSync(path.join(langPath, 'eng.traineddata.gz'))
    );
  }

  async function getWorker() {
    if (worker) return worker;
    if (!available()) {
      throw new HttpError(503, 'ocr_unavailable', 'Datos de OCR no instalados. Ejecuta: npm run setup-ocr (carpeta server).');
    }
    if (!starting) {
      starting = (async () => {
        let createWorker;
        try {
          ({ createWorker } = require('tesseract.js'));
        } catch {
          throw new HttpError(503, 'ocr_unavailable', 'tesseract.js no esta instalado. Ejecuta npm install.');
        }
        worker = await createWorker('spa+eng', 1, { langPath, gzip: true, cacheMethod: 'none' });
        return worker;
      })().finally(() => {
        starting = null;
      });
    }
    return starting;
  }

  async function terminate() {
    const w = worker;
    worker = null;
    if (w) {
      try {
        await w.terminate();
      } catch {
        /* ya cerrado */
      }
    }
  }

  async function recognize(buffer, signal) {
    const w = await getWorker();
    let onAbort;
    const aborted = new Promise((_, reject) => {
      onAbort = () => {
        terminate();
        reject(signal.reason || new Error('aborted'));
      };
      if (signal?.aborted) onAbort();
      else signal?.addEventListener('abort', onAbort, { once: true });
    });
    try {
      const { data } = await Promise.race([w.recognize(buffer), aborted]);
      return { text: (data.text || '').trim(), confidence: Math.round(data.confidence || 0) };
    } finally {
      signal?.removeEventListener('abort', onAbort);
    }
  }

  return { available, recognize, terminate };
}

module.exports = { createOcr };
