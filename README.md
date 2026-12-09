# WebAssist AI

**English** · [Español](README.es.md)

A browser extension (Firefox and Chromium: Chrome, Edge, Brave, Opera, Opera GX) that helps you work with the page you are viewing: extract its text, copy text from pages that block selection, capture the screen, run OCR, and ask an AI about the content.

You choose how the AI part works, including options with **no API and no extra cost**:

| Mode | Cost | Needs |
|---|---|---|
| **Web chat** (ChatGPT / Gemini) | Free with your existing plan, no API | Only the extension |
| **Local AI** (Ollama) | Free, fully private | Node.js + Ollama + local server |
| **API** (Gemini / OpenAI) | Gemini has a free tier; OpenAI is pay-per-use | Node.js + local server + your API key |

> **Status:** server tested with automated tests (simulated Ollama/Gemini/OpenAI); extension manually verified in Opera GX (text extraction, copy prompt and open Gemini, copy image). Not yet tested against a real Ollama install or in Firefox.

## Features

- **Extract text** from the active tab (or just your selection), including iframes and open shadow DOM. Works even when a page disables selection.
- **Allow copy**: removes selection/copy/right-click blocks on the current page until you reload it.
- **Capture screen** and **copy the image** to the clipboard (paste with Ctrl+V into ChatGPT, Gemini, etc.). Nothing is saved to disk.
- **Local OCR** (Tesseract.js, Spanish + English) with image preprocessing.
- **Chat** about the page with conversation history (local or API modes).
- **Compare** Gemini vs OpenAI side by side.
- **History** of the last 30 analyses, stored only in your browser, deletable.
- **Safety by design**: local server listens on loopback only, pairing token, restricted CORS, API keys stored only on the server, daily cap on external calls, one heavy task at a time, timeouts and cancel.

## Quick start

### Option A: Web chat only (no install, no server)

1. Install the extension (see [Install the extension](#install-the-extension)).
2. Open the popup → **Settings** → choose **ChatGPT web** or **Gemini web**.
3. On any page: **Extract text** → write a question → **Copy and open chat** → paste with Ctrl+V.

### Option B: Local AI with Ollama (Windows, macOS, Linux)

Requirements: [Node.js](https://nodejs.org) 18.17+ and [Ollama](https://ollama.com/download).

```bash
git clone https://github.com/JohnnyTandazo/WebAssist-AI.git
cd WebAssist-AI
npm run setup     # installs dependencies + OCR data (~15 s, ~60 MB)
npm run ollama    # starts Ollama with CPU-friendly settings (leave open)
npm run pull      # downloads the model qwen2.5:3b (~1.9 GB, first time only)
npm start         # starts the local server and prints a PAIRING CODE
```

Then in the extension popup → **Settings** → paste the pairing code → **Pair**.

Linux example (AlmaLinux/RHEL): install Node with `sudo dnf module install nodejs:20` (or nvm) and Ollama with `curl -fsSL https://ollama.com/install.sh | sh`, then run the commands above.

### Option C: Gemini / OpenAI API

Run `npm run setup` and `npm start`, pair the extension, then in **Settings** enable external-provider consent and save your key. See [docs/COSTS.md](docs/COSTS.md) (Spanish) to avoid charges: Gemini's free tier works without enabling billing; OpenAI's API is billed separately from ChatGPT Plus.

## Install the extension

**Chromium browsers (Opera GX, Chrome, Edge, Brave):**

```bash
npm run build:chromium
```

Open `opera://extensions` (or `chrome://extensions`), enable **Developer mode**, click **Load unpacked**, and select `dist/chromium`.

**Firefox 115+ (incl. ESR on AlmaLinux/RHEL):** the icon lives under the puzzle (Extensions) button; pin it from there. "Copy image" needs Firefox 127+. Open `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** → select `extension/manifest.json`. Temporary add-ons disappear on restart. For a permanent install on Firefox **ESR** (the one in AlmaLinux/RHEL): set `xpinstall.signatures.required` to `false` in `about:config`, run `npm run setup:dev && npm run package`, rename the generated `.zip` to `.xpi` and use *Install Add-on From File* in `about:addons`. On regular Firefox the package must be signed (submit it to addons.mozilla.org as unlisted). Details: [docs/INSTALL.md](docs/INSTALL.md) (Spanish).

## Commands

| Command | What it does |
|---|---|
| `npm run setup` | Install server dependencies and OCR data |
| `npm run setup:dev` | Same, plus `web-ext` (needed for `lint:ext` and `package`) |
| `npm run ollama` / `npm run pull` | Start Ollama / download the model |
| `npm start` | Start the local server |
| `npm test` | Run the automated tests |
| `npm run lint` / `npm run lint:ext` | Syntax check / `web-ext lint` |
| `npm run build:chromium` | Build `dist/chromium/` |
| `npm run package` | Build the Firefox `.zip` in `dist/` |

## Server configuration

Copy `server/.env.example` to `server/.env` only if you need to change something. Main variables: `PORT` (8787), `OLLAMA_MODEL` (`qwen2.5:3b`), `OLLAMA_NUM_THREADS` (auto), `MAX_OUTPUT_TOKENS` (700), `MAX_IMAGE_MB` (6), `EXTERNAL_DAILY_LIMIT` (100 calls/day to Gemini/OpenAI, 0 = unlimited). If you change `PORT`, also edit `extension/scripts/api.js` and `host_permissions` in the manifest.

## Security and privacy

- The server listens only on `127.0.0.1` and validates `Host` and `Origin` (extensions only).
- One-time pairing code (rotates after use, 5 attempts/minute) → 256-bit token.
- API keys live only in `server/.data/secrets.json` (mode 600 on Linux/macOS; on Windows rely on your user account permissions) and are never sent back to the browser.
- Page content is delimited as **untrusted data** in prompts. This reduces, but does not eliminate, prompt injection.
- No telemetry. With Ollama nothing leaves your machine. With Gemini/OpenAI or web chat, the content you send goes to that provider.

See [docs/PRIVACY.md](docs/PRIVACY.md) (Spanish).

## Known limitations

- OCR is weaker with photos, tables, formulas, tiny text or noisy backgrounds. Use **Copy image** and paste it into ChatGPT/Gemini instead.
- "Allow copy" covers common blocks (CSS, `oncopy`, `preventDefault`). It can fail with property handlers that `return false`, transparent overlays, or text drawn on `<canvas>` (use OCR).
- `qwen2.5:3b` is text-only; for images with Ollama you need a vision model (e.g. `qwen2.5vl`, `llava`, `gemma3`).
- It only works on normal web pages: not on browser-internal pages (`about:`, `chrome://`).
- On slow CPUs, Ollama can be very slow with Flash Attention enabled; `npm run ollama` disables it.

## Responsible use

Use WebAssist AI on your own devices or where you are authorized. It is **not** designed to bypass exam proctoring, kiosk browsers, or restrictions set by an administrator or institution, and it will not work in such environments. Respect the terms of the sites and AI services you use and any rules that apply to you (school, work, exams).

## Documentation

Docs are currently in Spanish: [Install](docs/INSTALL.md) · [User guide](docs/USER_GUIDE.md) · [Troubleshooting](docs/TROUBLESHOOTING.md) · [Privacy](docs/PRIVACY.md) · [Costs](docs/COSTS.md) · [Local API](docs/API.md)

## License

[MIT](LICENSE)
