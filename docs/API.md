# API local

Base: `http://127.0.0.1:8787`. Todas las rutas salvo `health` y `pair` requieren la cabecera `X-WebAssist-Token`. Solo se aceptan orígenes `moz-extension://` / `chrome-extension://` (o sin origen, p. ej. `curl`).

Errores: `{ "ok": false, "error": { "code": "...", "message": "..." } }`

| Código HTTP | Significado |
|---|---|
| 400 | Petición inválida (`bad_json`, `bad_provider`, `bad_model`, `bad_image`, `empty_request`, `missing_key`) |
| 401 | Token ausente/ inválido o código de pareo incorrecto |
| 403 | Origen/host no permitido, o `consent_required` |
| 413 | Cuerpo o imagen demasiado grandes |
| 429 | Tarea en curso (`busy`) o demasiados intentos de pareo |
| 499 | Cancelada por el cliente |
| 502/503 | Fallo del proveedor / Ollama u OCR no disponibles |
| 504 | Timeout |

## GET /api/health
`{ ok, name, version }`

## POST /api/pair
Cuerpo `{ code }` → `{ token }`. El código rota tras un pareo correcto.

## GET /api/status
`{ ok, version, busy, ollama:{up,version,models,defaultModel}, providers:{ollama,gemini,openai}, ocr:{available}, limits, ram }`

## GET /api/providers/models?provider=ollama|gemini|openai[&consent=1]
`{ provider, models[], defaultModel }`. Gemini/OpenAI requieren `consent=1` y clave.

## POST /api/analyze
```json
{ "provider": "ollama", "model": "qwen2.5:3b", "question": "...", "text": "...",
  "image": "data:image/jpeg;base64,...", "history": [{"role":"user","content":"..."}],
  "maxTokens": 500, "externalConsent": false }
```
→ `{ text, usage, provider, model, ms }`. Al menos uno de `question`, `text`, `image`. `externalConsent: true` obligatorio para Gemini/OpenAI.

## POST /api/compare
Igual que analyze, sin `provider`; opcional `models: { gemini, openai }`. → `{ results: { gemini, openai }, summary: { overlap, text } | null }`. Cada resultado: `{ ok, text, model, ms }` o `{ ok:false, error }`.

## POST /api/ocr
`{ image }` → `{ text, confidence, ms }`.

## POST /api/settings/keys
`{ provider: "gemini"|"openai", key }` guarda; `{ provider, delete: true }` borra. → `{ ok, provider, configured }`.

## POST /api/ollama/unload
`{ model? }` → `{ ok, model }`.
