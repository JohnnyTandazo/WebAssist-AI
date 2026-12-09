'use strict';
const lib = require('./lib');

(async () => {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 18 || (major === 18 && minor < 17)) {
    console.error(`Se necesita Node.js 18.17 o superior (tienes ${process.versions.node}).`);
    process.exit(1);
  }
  console.log('1/3 Instalando dependencias del servidor...');
  // Sin herramientas de desarrollo (web-ext): ~14 s y ~60 MB. Para lint:ext/package usa "npm run setup:dev".
  const extra = process.argv.includes('--dev') ? [] : ['--omit=dev'];
  if ((await lib.npm(['install', ...extra, '--no-audit', '--no-fund'], lib.SERVER)) !== 0) process.exit(1);

  console.log('\n2/3 Preparando datos de OCR (espanol + ingles)...');
  if ((await lib.run(process.execPath, ['scripts/setup-ocr.js'], { cwd: lib.SERVER })) !== 0) process.exit(1);

  console.log('\n3/3 Comprobando Ollama...');
  const exe = lib.findOllama();
  if (!exe) {
    console.log(`Ollama no esta instalado. ${lib.OLLAMA_HELP}`);
    console.log('(Puedes usar Gemini/OpenAI sin Ollama, pero la IA local gratuita lo necesita.)');
  } else {
    console.log(`Ollama encontrado: ${exe}`);
  }
  console.log('\nListo. Siguientes pasos:');
  console.log('  npm run ollama   (en una terminal)');
  console.log('  npm run pull     (solo la primera vez, descarga el modelo)');
  console.log('  npm start        (en otra terminal, muestra el codigo de pareo)');
})();
