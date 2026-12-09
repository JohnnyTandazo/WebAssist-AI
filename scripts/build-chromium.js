'use strict';
// Genera dist/chromium/ (Chrome, Edge, Brave, Opera, Opera GX...) a partir de extension/.
const fs = require('node:fs');
const path = require('node:path');
const lib = require('./lib');

const src = path.join(lib.ROOT, 'extension');
const out = path.join(lib.ROOT, 'dist', 'chromium');

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.cpSync(src, out, { recursive: true });

const file = path.join(out, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
delete manifest.browser_specific_settings; // claves solo de Firefox
manifest.minimum_chrome_version = '109';
fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n');

console.log(`Listo: ${out}`);
console.log('Opera GX: opera://extensions -> activa "Modo desarrollador" -> "Cargar descomprimida" -> elige esa carpeta.');
