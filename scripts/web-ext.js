'use strict';
// node scripts/web-ext.js lint | build  (usa el web-ext instalado en server/node_modules)
const fs = require('node:fs');
const path = require('node:path');
const lib = require('./lib');

(async () => {
  const cmd = process.argv[2];
  const bin = path.join(lib.SERVER, 'node_modules', 'web-ext', 'bin', 'web-ext.js');
  if (!fs.existsSync(bin)) {
    console.error('web-ext no esta instalado. Ejecuta "npm run setup:dev" primero.');
    process.exit(1);
  }
  const ext = path.join(lib.ROOT, 'extension');
  const dist = path.join(lib.ROOT, 'dist');
  const args =
    cmd === 'lint'
      ? ['lint', '--source-dir', ext]
      : cmd === 'build'
        ? ['build', '--source-dir', ext, '--artifacts-dir', dist, '--overwrite-dest']
        : null;
  if (!args) {
    console.error('Uso: node scripts/web-ext.js lint | build');
    process.exit(1);
  }
  process.exit(await lib.run(process.execPath, [bin, ...args]));
})();
