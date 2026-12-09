# Instalación

Funciona igual en Windows, macOS y Linux.

## 1. Requisitos

| Software | Versión | Enlace |
|---|---|---|
| Node.js | 18.17+ | <https://nodejs.org> |
| Firefox | 128+ | <https://www.mozilla.org/firefox> |
| Ollama (IA local) | cualquiera reciente | <https://ollama.com/download> |

Comprueba: `node -v` y `ollama --version`.

## Cuánto tarda y cuánto pesa

| Parte | Tamaño | Tiempo |
|---|---|---|
| `npm run setup` (servidor + OCR) | ~60 MB + 19 MB de idiomas | **~15 s** (medido aquí; depende de tu conexión) |
| Ollama (instalador) | ~1 GB (varía por versión) | estimado, ver tabla |
| Modelo `qwen2.5:3b` | ~1,9 GB | estimado, ver tabla |
| Primera respuesta tras arrancar | — | ~10-30 s cargando el modelo en RAM |

Descarga estimada de Ollama + modelo (~3 GB) según tu conexión: 10 Mbps ≈ 40 min · 50 Mbps ≈ 8 min · 100 Mbps ≈ 4 min · 300 Mbps ≈ 1-2 min. Necesita unos 3 GB de RAM libres para el modelo. Son estimaciones, no mediciones.

Si no quieres instalar nada pesado, usa el modo **chat web** (sin servidor, sin Ollama, 0 MB). Para `npm run package`/`lint:ext` hace falta además `npm run setup:dev`.

## 2. Servidor

```bash
npm run setup     # dependencias + datos de OCR
npm run ollama    # déjalo abierto (o abre la app de Ollama)
npm run pull      # descarga qwen2.5:3b (~2 GB), solo una vez
npm start         # muestra el código de pareo
```

`npm run pull qwen2.5:3b` o `node scripts/ollama.js pull otro-modelo` descargan otro modelo.

Sin Ollama puedes usar solo Gemini/OpenAI: ejecuta `npm run setup` y `npm start`, y configura la clave en la extensión.

## 3. Extensión (temporal)

1. `about:debugging#/runtime/this-firefox`
2. **Cargar complemento temporal** → `extension/manifest.json`
3. Configuración → pega el código → **Emparejar**.

Se pierde al cerrar Firefox; repite el paso 2.

## 3b. Opera GX, Chrome, Edge, Brave

```bash
npm run build:chromium
```

1. Abre `opera://extensions` (Opera GX) o `chrome://extensions`.
2. Activa **Modo desarrollador**.
3. **Cargar descomprimida** → carpeta `dist/chromium`.
4. Empareja en Configuración como en Firefox.

No muevas ni borres `dist/chromium` mientras la uses. Tras cambiar el código vuelve a ejecutar `npm run build:chromium` y pulsa recargar en la página de extensiones.

## 3c. Sin servidor (chat web)

Si solo quieres usar tu ChatGPT/Gemini en el navegador, no necesitas Node, Ollama ni pareo: carga la extensión y elige "ChatGPT web" o "Gemini web" en Configuración. Ver [COSTS.md](COSTS.md).

## 3d. Firefox en Linux (AlmaLinux, RHEL, Fedora, Ubuntu)

1. Comprueba la versión: `firefox --version`. Hace falta **115 o superior** (la 127+ para "Copiar imagen"; en versiones anteriores todo lo demás funciona).
2. Carga la extensión: `about:debugging#/runtime/this-firefox` → **Cargar complemento temporal** → `extension/manifest.json`.
3. **El icono no aparece en la barra:** en Firefox queda dentro del botón de extensiones (el puzzle). Si ese botón no existe, la extensión no se cargó; revisa en `about:debugging` si hay un mensaje de error en rojo. Para fijarla: puzzle → engranaje junto a WebAssist AI → **Anclar a la barra de herramientas**.
4. Los complementos temporales **se pierden al cerrar Firefox**. Para que sea permanente, en las versiones **ESR** (las de AlmaLinux/RHEL) haz esto:
   1. `about:config` → busca `xpinstall.signatures.required` → ponlo en `false`.
   2. En la carpeta del proyecto: `npm run setup:dev` y luego `npm run package` (genera `dist/webassist_ai-2.0.0.zip`).
   3. Renombra el `.zip` a `.xpi`.
   4. `about:addons` → engranaje → **Instalar complemento desde archivo** → elige el `.xpi`.

   Ese ajuste solo se respeta en Firefox ESR, Developer Edition y Nightly; en el Firefox "release" normal no funciona y habría que firmar la extensión (ver más abajo).

## 4. Extensión permanente (Firefox)

Firefox release exige complementos firmados.

1. `npm run package` genera `dist/webassist_ai-2.0.0.zip`.
2. Súbelo para firma **no listada** en <https://addons.mozilla.org/developers/> (cuenta gratuita).
3. Instala el `.xpi` firmado.

Alternativa sin firmar: Firefox Developer Edition o Nightly con `xpinstall.signatures.required = false`.

## 5. Cambiar el puerto

Edita `PORT` en `server/.env`, el valor `BASE` en `extension/scripts/api.js` y `host_permissions` en `extension/manifest.json`.

## 6. Mover el proyecto a otro equipo

Copia la carpeta **sin** `node_modules` ni `server/.data` (contienen token y claves del equipo original) y ejecuta `npm run setup` en el destino.
