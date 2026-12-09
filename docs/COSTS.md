# Costes: cómo evitar cargos

## Lo importante
- **ChatGPT Plus/Pro y la API de OpenAI son productos distintos.** La suscripción no da créditos de API.
- **Gemini (app) y la API de Gemini** también son aparte, pero Google ofrece un **nivel gratuito** de la API.
- No existe una vía permitida para que una extensión use tu sesión de chatgpt.com o gemini.google.com como si fuera una API. Automatizar esas webs (scraping, cookies, tokens de sesión) incumple sus términos y se rompe con frecuencia, así que WebAssist no lo hace.

## Opciones sin cargos
1. **Ollama local**: gratis, privado.
2. **Chat web (ChatGPT / Gemini)**: la extensión copia un prompt con el contenido de la página y abre tu chat; tú pegas. Usa tu plan actual (incluido el gratuito), sin API ni servidor. Límite: 30.000 caracteres de página y sin imágenes.
3. **API de Gemini en nivel gratuito**: crea una clave en Google AI Studio y **no actives facturación** en el proyecto de Google Cloud; si superas los límites gratuitos, la petición falla en vez de cobrarte. Ojo: en el nivel gratuito Google puede usar tus datos para mejorar sus productos.

## Si usas la API de OpenAI
Se paga por uso con créditos prepagados. Compra poco saldo, desactiva la recarga automática y fija un límite de gasto en su panel. WebAssist añade un freno propio: `EXTERNAL_DAILY_LIMIT` (por defecto 100 llamadas/día; 0 = sin tope) y una sola petición a la vez. El contador reinicia al arrancar el servidor.
