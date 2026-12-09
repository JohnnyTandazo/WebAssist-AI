# WebAssist AI

[English](README.md) · **Español**

Extensión de navegador (Firefox y Chromium: Chrome, Edge, Brave, Opera, Opera GX) que te ayuda a trabajar con la página que estás viendo: extraer su texto, copiar texto de páginas que bloquean la selección, capturar la pantalla, hacer OCR y preguntarle a una IA sobre el contenido.

Tú eliges cómo funciona la parte de IA, incluidas opciones **sin API y sin cargos extra**:

| Modo | Coste | Necesita |
|---|---|---|
| **Chat web** (ChatGPT / Gemini) | Gratis con tu plan actual, sin API | Solo la extensión |
| **IA local** (Ollama) | Gratis y totalmente privado | Node.js + Ollama + servidor local |
| **API** (Gemini / OpenAI) | Gemini tiene nivel gratuito; OpenAI se paga por uso | Node.js + servidor local + tu API key |

> **Estado:** servidor probado con pruebas automáticas (Ollama, Gemini y OpenAI simulados); extensión verificada a mano en Opera GX (extraer texto, copiar prompt y abrir Gemini, copiar imagen). Aún no probada con un Ollama real ni en Firefox.

## Características

- **Extraer texto** de la pestaña activa (o solo tu selección), incluidos iframes y shadow DOM abiertos. Funciona aunque la página desactive la selección.
- **Permitir copiar**: quita bloqueos de selección, copia y clic derecho de la página actual hasta que la recargues.
- **Capturar pantalla** y **copiar la imagen** al portapapeles (pégala con Ctrl+V en ChatGPT, Gemini, etc.). No se guarda nada en disco.
- **OCR local** (Tesseract.js, español e inglés) con preprocesado de imagen.
- **Chat** sobre la página con historial de conversación (modos local y API).
- **Comparar** Gemini y OpenAI lado a lado.
- **Historial** de los últimos 30 análisis, solo en tu navegador y borrable.
- **Seguridad por diseño**: el servidor solo escucha en loopback, token de pareo, CORS restringido, claves API solo en el servidor, tope diario de llamadas externas, una tarea pesada a la vez, timeouts y cancelación.

## Inicio rápido

### Opción A: solo chat web (sin instalar, sin servidor)

1. Instala la extensión (ver [Instalar la extensión](#instalar-la-extensión)).
2. Abre el popup → **Configuración** → elige **ChatGPT web** o **Gemini web**.
3. En cualquier página: **Extraer texto** → escribe una pregunta → **Copiar y abrir chat** → pega con Ctrl+V.

### Opción B: IA local con Ollama (Windows, macOS, Linux)

Requisitos: [Node.js](https://nodejs.org) 18.17+ y [Ollama](https://ollama.com/download).

```bash
git clone https://github.com/JohnnyTandazo/WebAssist-AI.git
cd WebAssist-AI
npm run setup     # instala dependencias y datos de OCR (~15 s, ~60 MB)
npm run ollama    # inicia Ollama con ajustes para CPU (déjalo abierto)
npm run pull      # descarga el modelo qwen2.5:3b (~1,9 GB, solo la primera vez)
npm start         # inicia el servidor local y muestra el CÓDIGO DE PAREO
```

Después, en el popup → **Configuración** → pega el código → **Emparejar**.

Ejemplo en Linux (AlmaLinux/RHEL): instala Node con `sudo dnf module install nodejs:20` (o nvm) y Ollama con `curl -fsSL https://ollama.com/install.sh | sh`, y ejecuta los comandos anteriores.

### Opción C: API de Gemini / OpenAI

Ejecuta `npm run setup` y `npm start`, empareja la extensión y, en **Configuración**, activa el consentimiento externo y guarda tu clave. Mira [docs/COSTS.md](docs/COSTS.md) para evitar cargos: el nivel gratuito de Gemini funciona sin activar facturación; la API de OpenAI se factura aparte de ChatGPT Plus.

## Instalar la extensión

**Navegadores Chromium (Opera GX, Chrome, Edge, Brave):**

```bash
npm run build:chromium
```

Abre `opera://extensions` (o `chrome://extensions`), activa **Modo desarrollador**, pulsa **Cargar descomprimida** y elige `dist/chromium`.

**Firefox 115+ (incluido ESR en AlmaLinux/RHEL):** el icono queda bajo el botón de extensiones (el puzzle); ánclalo desde ahí. "Copiar imagen" necesita Firefox 127+. Abre `about:debugging#/runtime/this-firefox` → **Cargar complemento temporal** → elige `extension/manifest.json`. Los complementos temporales desaparecen al reiniciar. Para uso permanente en Firefox **ESR** (el de AlmaLinux/RHEL): pon `xpinstall.signatures.required` en `false` en `about:config`, ejecuta `npm run setup:dev && npm run package`, renombra el `.zip` generado a `.xpi` y usa *Instalar complemento desde archivo* en `about:addons`. En el Firefox normal hay que firmar el paquete (súbelo a addons.mozilla.org como no listado). Detalles: [docs/INSTALL.md](docs/INSTALL.md).

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run setup` | Instala dependencias del servidor y datos de OCR |
| `npm run setup:dev` | Igual, más `web-ext` (necesario para `lint:ext` y `package`) |
| `npm run ollama` / `npm run pull` | Inicia Ollama / descarga el modelo |
| `npm start` | Inicia el servidor local |
| `npm test` | Ejecuta las pruebas automáticas |
| `npm run lint` / `npm run lint:ext` | Comprobación de sintaxis / `web-ext lint` |
| `npm run build:chromium` | Genera `dist/chromium/` |
| `npm run package` | Genera el `.zip` de Firefox en `dist/` |

## Configuración del servidor

Copia `server/.env.example` a `server/.env` solo si necesitas cambiar algo. Variables principales: `PORT` (8787), `OLLAMA_MODEL` (`qwen2.5:3b`), `OLLAMA_NUM_THREADS` (automático), `MAX_OUTPUT_TOKENS` (700), `MAX_IMAGE_MB` (6), `EXTERNAL_DAILY_LIMIT` (100 llamadas/día a Gemini/OpenAI, 0 = sin límite). Si cambias `PORT`, edita también `extension/scripts/api.js` y `host_permissions` en el manifest.

## Seguridad y privacidad

- El servidor escucha solo en `127.0.0.1` y valida `Host` y `Origin` (solo extensiones).
- Código de pareo de un solo uso (rota tras usarse, 5 intentos por minuto) → token de 256 bits.
- Las claves API viven solo en `server/.data/secrets.json` (permisos 600 en Linux/macOS; en Windows depende de los permisos de tu usuario) y nunca se devuelven al navegador.
- El contenido de la página se delimita como **dato no confiable** en los prompts. Esto reduce, pero no elimina, la inyección de prompts.
- Sin telemetría. Con Ollama nada sale de tu equipo. Con Gemini/OpenAI o chat web, el contenido que envías va a ese proveedor.

Ver [docs/PRIVACY.md](docs/PRIVACY.md).

## Limitaciones conocidas

- El OCR falla más con fotos, tablas, fórmulas, letra muy pequeña o fondos con ruido. Usa **Copiar imagen** y pégala en ChatGPT/Gemini.
- "Permitir copiar" cubre los bloqueos habituales (CSS, `oncopy`, `preventDefault`). Puede fallar con manejadores por propiedad que devuelven `false`, capas transparentes o texto dibujado en `<canvas>` (para eso usa OCR).
- `qwen2.5:3b` es solo texto; para imágenes con Ollama necesitas un modelo con visión (`qwen2.5vl`, `llava`, `gemma3`).
- Solo funciona en páginas web normales: no en páginas internas del navegador (`about:`, `chrome://`).
- En CPUs lentas, Ollama puede ir muy lento con Flash Attention; `npm run ollama` lo desactiva.

## Uso responsable

Usa WebAssist AI en tus propios equipos o donde estés autorizado. **No** está pensada para saltarse la supervisión de exámenes, navegadores de kiosco ni restricciones puestas por un administrador o institución, y no funcionará en esos entornos. Respeta las condiciones de los sitios y servicios de IA que uses y las normas que te apliquen (colegio, trabajo, exámenes).

## Documentación

[Instalación](docs/INSTALL.md) · [Guía de usuario](docs/USER_GUIDE.md) · [Solución de problemas](docs/TROUBLESHOOTING.md) · [Privacidad](docs/PRIVACY.md) · [Costes](docs/COSTS.md) · [API local](docs/API.md)

## Licencia

[MIT](LICENSE)
