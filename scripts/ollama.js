'use strict';
// node scripts/ollama.js serve | pull [modelo]
const lib = require('./lib');

(async () => {
  const cmd = process.argv[2];
  const exe = lib.findOllama();
  if (!exe) {
    console.error(`No se encontro Ollama. ${lib.OLLAMA_HELP}`);
    process.exit(1);
  }

  if (cmd === 'serve') {
    if (await lib.ollamaUp()) {
      console.log('Ollama ya esta en ejecucion en 127.0.0.1:11434.');
      console.log('Si va muy lento en CPU, detenlo (cierra la app o el proceso) y usa este comando para aplicar Flash Attention desactivado.');
      process.exit(0);
    }
    console.log('Iniciando Ollama (Flash Attention desactivado, recomendado para CPU)...');
    const code = await lib.run(exe, ['serve'], {
      env: { ...process.env, OLLAMA_FLASH_ATTENTION: '0', OLLAMA_HOST: '127.0.0.1:11434' }
    });
    process.exit(code);
  } else if (cmd === 'pull') {
    const model = process.argv[3] || lib.readEnvModel();
    if (!(await lib.ollamaUp())) {
      console.error('Ollama no esta en ejecucion. Ejecuta primero "npm run ollama" en otra terminal.');
      process.exit(1);
    }
    console.log(`Descargando ${model}...`);
    process.exit(await lib.run(exe, ['pull', model]));
  } else {
    console.error('Uso: node scripts/ollama.js serve | pull [modelo]');
    process.exit(1);
  }
})();
