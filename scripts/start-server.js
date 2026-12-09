'use strict';
const path = require('node:path');
const lib = require('./lib');

(async () => {
  if (!lib.hasServerDeps()) {
    console.log('Faltan dependencias; ejecutando la instalacion inicial...');
    const code = await lib.run(process.execPath, [path.join(__dirname, 'setup.js')]);
    if (code !== 0) process.exit(code);
  }
  process.exit(await lib.run(process.execPath, ['server.js'], { cwd: lib.SERVER }));
})();
