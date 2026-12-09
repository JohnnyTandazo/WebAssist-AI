'use strict';
// Copia los datos de idioma (spa, eng) desde node_modules a .data/tessdata.
const fs = require('node:fs');
const path = require('node:path');
const { loadConfig } = require('../lib/env');

const config = loadConfig();
const dest = path.join(config.dataDir, 'tessdata');
fs.mkdirSync(dest, { recursive: true });

function findFile(dir, name) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findFile(p, name);
      if (found) return found;
    } else if (entry.name === name) {
      return p;
    }
  }
  return null;
}

let failed = false;
for (const lang of ['spa', 'eng']) {
  const pkgDir = path.join(config.root, 'node_modules', '@tesseract.js-data', lang);
  const src = findFile(pkgDir, `${lang}.traineddata.gz`);
  if (!src) {
    console.error(`No se encontro ${lang}.traineddata.gz. Ejecuta "npm install" primero.`);
    failed = true;
    continue;
  }
  fs.copyFileSync(src, path.join(dest, `${lang}.traineddata.gz`));
  console.log(`OCR: ${lang} listo.`);
}
process.exit(failed ? 1 : 0);
