# Privacidad y seguridad

## Qué sale de tu equipo
- **Con Ollama (por defecto): nada.** Texto, capturas y OCR se procesan en `127.0.0.1`.
- **Con Gemini/OpenAI**: el texto de la página, tu pregunta, el historial reciente y la imagen (si la adjuntas) se envían a ese proveedor, solo si activas el consentimiento y has guardado su clave. Aplican las políticas de ese proveedor.
- No hay telemetría ni servicios del proyecto.

## Qué se guarda y dónde
| Dato | Lugar |
|---|---|
| Token de pareo, ajustes, historial (30) | `browser.storage.local` de la extensión |
| Token del servidor | `server/.data/token` |
| API keys | `server/.data/secrets.json` (nunca se envían al navegador) |
| Datos de OCR | `server/.data/tessdata` |

En Linux/macOS los archivos sensibles se crean con permisos `600`. En Windows ese modo no aplica: la protección es la de tu cuenta de usuario.

## Controles
- Escucha solo en loopback; valida cabecera `Host` y `Origin` (solo extensiones).
- Código de pareo de un solo uso, 5 intentos por minuto.
- Una tarea pesada a la vez, límites de texto/imagen/salida, timeout y cancelación.
- El contenido de la página va delimitado como no confiable. Esto **reduce** pero no garantiza eliminar la inyección de prompts: no uses el asistente para tomar acciones sensibles a ciegas.
- Aviso: el historial guarda respuestas y títulos/URL de páginas; bórralo si trabajas con contenido sensible.

## Borrado
Configuración → *Borrar todos los datos* (extensión). Borra `server/.data` para eliminar token, claves y datos de OCR.
