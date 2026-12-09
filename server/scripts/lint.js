'use strict';
// Comprobacion de sintaxis (node --check) de servidor y extension.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const roots = [path.resolve(__dirname, '..'), path.resolve(__dirname, '..', '..', 'extension')];
const skip = new Set(['node_modules', '.data']);
let bad = 0;
let count = 0;

function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) {
      count++;
      const r = spawnSync(process.execPath, ['--check', p], { encoding: 'utf8' });
      if (r.status !== 0) {
        bad++;
        console.error(`ERROR en ${p}\n${r.stderr}`);
      }
    }
  }
}

for (const r of roots) if (fs.existsSync(r)) walk(r);
console.log(`${count} archivos revisados, ${bad} con errores.`);
process.exit(bad ? 1 : 0);
