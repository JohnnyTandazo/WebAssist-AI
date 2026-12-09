# Solución de problemas

| Síntoma | Causa / solución |
|---|---|
| "servidor apagado" | Ejecuta `npm start`. Comprueba que el puerto 8787 está libre. |
| "sin emparejar" / "empareja de nuevo" | Configuración → pega el código actual. El código rota tras cada pareo y cambia al reiniciar el servidor; míralo en la consola. |
| "Ollama apagado" | `npm run ollama` o abre la app de Ollama. Comprueba `http://127.0.0.1:11434`. |
| Error 404 del modelo | `npm run pull` (o `ollama pull <modelo>`). |
| Muy lento (<1 tok/s) | Ollama con Flash Attention o demasiados hilos. Cierra Ollama y usa `npm run ollama`. Baja `OLLAMA_NUM_THREADS`. Prueba un modelo más pequeño. |
| "Hay otra tarea en curso" (429) | Solo se admite una tarea pesada; espera o cancela. |
| "Datos de OCR no instalados" | `npm run setup`. |
| OCR devuelve vacío o errores | Imagen pequeña o poco nítida; captura con más zoom. |
| "No se pudo leer la pagina" | Las páginas internas (`about:`, addons.mozilla.org) están bloqueadas. |
| Error 413 | Imagen/texto demasiado grandes; sube `MAX_IMAGE_MB`/`MAX_TEXT_CHARS` o reduce el contenido. |
| 504 timeout | Sube `AI_TIMEOUT_MS` o usa un modelo más rápido. |
| 403 consent_required | Activa el consentimiento externo en Configuración. |
| No aparece el icono / "no sale la extensión" en Firefox | Mira en `about:debugging#/runtime/this-firefox` si hay un error al cargarla (p. ej. versión mínima). Necesitas Firefox 115+. En Firefox la extensión vive en el botón de extensiones (puzzle); ánclala desde allí. Si Firefox se reinició, hay que volver a cargarla (es temporal): ver INSTALL.md, sección 3d. |
| "No se pudo copiar la imagen: ... Firefox 127" | Tu Firefox es anterior a la 127 y no permite copiar imágenes al portapapeles. Actualiza o usa el texto. |
| El complemento desaparece | Es temporal; ver INSTALL.md para instalación permanente. |
| `npm run ollama` dice que no encuentra Ollama | Instálalo o añádelo al PATH. Reabre la terminal tras instalar. |
