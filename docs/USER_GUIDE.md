# Guía de usuario

## Primer uso
1. Inicia Ollama y el servidor (`npm run ollama`, `npm start`).
2. Empareja la extensión (Configuración → código → Emparejar). El indicador del encabezado pasa a verde.

## Analizar una página
1. **Extraer texto**: carga el texto visible, o solo tu selección si hay una. Puedes editarlo.
2. Escribe una pregunta (vacío = resumir) y pulsa **Analizar** (`Ctrl+Enter`).
3. Sigue preguntando: la conversación se conserva hasta **Nueva conversación**.
4. **Cancelar** detiene la tarea. Solo se ejecuta una a la vez.

La respuesta separa *información encontrada* de *inferencias*. El popup se cierra si haces clic fuera; la tarea en curso se cancela.

## Páginas que no dejan copiar
- **Extraer texto** suele bastar: lee el texto mostrado aunque la página impida seleccionarlo.
- **Permitir copiar** desbloquea la selección, el clic derecho y Ctrl+C en esa pestaña hasta que recargues, por si quieres copiar a mano.
- **Copiar texto** envía al portapapeles lo que hay en el cuadro de contexto.
- Si el texto está dentro de una imagen o un `<canvas>`, usa **OCR**.

## Imágenes y OCR
- **Capturar pantalla** o **Imagen** (archivo) adjuntan una imagen.
- **OCR** extrae su texto en tu equipo y lo añade al contexto. Sin imagen adjunta, captura la pantalla visible por sí mismo. Es la vía recomendable con `qwen2.5:3b`, que no ve imágenes.
- Si el OCR sale mal, pulsa **Copiar imagen** y pégala (Ctrl+V) en ChatGPT o Gemini. En modo "chat web" con una imagen adjunta, **Copiar y abrir chat** copia la imagen y luego **Copiar prompt** copia el texto de la pregunta.
- Para enviar la imagen al modelo desde la extensión necesitas un modelo con visión (local o externo).

## Comparar
Configuración: activa el consentimiento y guarda las claves de Gemini y OpenAI. Luego, en **Comparar**, escribe la pregunta; se usa el contexto de la pestaña Analizar. El resumen de diferencias es un cálculo local (longitud, vocabulario común), no una opinión de IA.

## Historial
Guarda los últimos 30 análisis. Clic en la pregunta la recarga en el chat. Se puede borrar uno o todo.

## Configuración
- **Proveedor/Modelo**: `Actualizar` lista los modelos disponibles. **Liberar RAM** descarga el modelo de Ollama.
- **Tokens máximos**: el servidor aplica su propio tope (`MAX_OUTPUT_TOKENS`).
- **Borrar todos los datos**: elimina token, ajustes e historial de la extensión.
