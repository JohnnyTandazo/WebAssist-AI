'use strict';
(function () {
  const ext = globalThis.browser || globalThis.chrome;

  /** Extrae titulo, URL y texto visible (o seleccionado) de la pestana activa. */
  async function activeTabId() {
    const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
    if (!tab || tab.id === undefined) throw new Error('No hay pestana activa.');
    return tab.id;
  }

  /**
   * Lee el texto renderizado (innerText: ignora user-select y los bloqueos de copia),
   * incluidos iframes accesibles y shadow DOM abiertos.
   */
  async function extractPageText() {
    const tabId = await activeTabId();
    let results;
    try {
      results = await ext.scripting.executeScript({
        target: { tabId, allFrames: true },
        func: () => {
          const sel = String(window.getSelection() || '').trim();
          const parts = [document.body ? document.body.innerText : ''];
          const walk = (root) => {
            for (const el of root.querySelectorAll('*')) {
              if (!el.shadowRoot) continue;
              for (const c of el.shadowRoot.children) {
                if (/^(STYLE|SCRIPT)$/.test(c.tagName)) continue;
                parts.push(c.innerText || c.textContent || '');
              }
              walk(el.shadowRoot);
            }
          };
          walk(document);
          return {
            title: document.title,
            url: location.href,
            top: window === window.top,
            selection: Boolean(sel),
            text: sel || parts.join('\n').trim()
          };
        }
      });
    } catch {
      throw new Error('No se pudo leer la pagina (las paginas internas del navegador estan bloqueadas).');
    }
    const frames = (results || []).map((r) => r.result).filter(Boolean);
    const top = frames.find((f) => f.top) || frames[0];
    if (!top) throw new Error('No se pudo leer la pagina (las paginas internas del navegador estan bloqueadas).');
    const selected = frames.filter((f) => f.selection);
    const seen = new Set();
    const text = (selected.length ? selected : frames.filter((f) => f.text.length >= 20))
      .filter((f) => !seen.has(f.text) && (seen.add(f.text), true))
      .map((f) => f.text)
      .join('\n\n');
    return { title: top.title, url: top.url, selection: selected.length > 0, text: text.slice(0, 200000), frames: frames.length };
  }

  /** Quita bloqueos de seleccion/copia de la pestana activa (hasta recargar). */
  async function unlockCopy() {
    const tabId = await activeTabId();
    const target = { tabId, allFrames: true };
    const files = ['scripts/unlock.js'];
    try {
      await ext.scripting.executeScript({ target, files, world: 'MAIN' });
    } catch {
      // Firefox < 128 no admite world: MAIN; unlock.js tiene un modo para el mundo aislado.
      try {
        await ext.scripting.executeScript({ target, files });
      } catch {
        throw new Error('No se pudo actuar sobre esta pagina (las paginas internas del navegador estan bloqueadas).');
      }
    }
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('No se pudo cargar la imagen.'));
      img.src = src;
    });
  }

  function dataUrlBytes(url) {
    const b64 = url.slice(url.indexOf(',') + 1);
    return Math.floor((b64.length * 3) / 4);
  }

  /** Reduce y comprime a JPEG hasta caber en maxBytes. */
  async function compressImage(dataUrl, maxBytes, startSide = 1600) {
    const img = await loadImage(dataUrl);
    let maxSide = startSide;
    let quality = 0.82;
    let out = dataUrl;
    for (let i = 0; i < 8; i++) {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      out = canvas.toDataURL('image/jpeg', quality);
      if (dataUrlBytes(out) <= maxBytes) return out;
      quality = Math.max(0.4, quality - 0.1);
      maxSide = Math.round(maxSide * 0.8);
    }
    throw new Error('No se pudo comprimir la captura por debajo del limite.');
  }

  /** Copia una imagen al portapapeles como PNG (para pegarla en ChatGPT/Gemini con Ctrl+V). */
  async function copyImage(dataUrl) {
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      throw new Error('Este navegador no permite copiar imagenes (en Firefox hace falta la version 127 o superior).');
    }
    const img = await loadImage(dataUrl);
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    canvas.getContext('2d').drawImage(img, 0, 0);
    const blob = await new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo convertir la imagen.'))), 'image/png')
    );
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  }

  /**
   * Prepara una imagen para OCR: Tesseract lee mejor texto grande y con contraste,
   * asi que se amplia (x2, max 4000 px), se pasa a grises y se sube el contraste.
   */
  async function prepareForOcr(dataUrl, maxBytes) {
    const img = await loadImage(dataUrl);
    const scale = Math.min(2, 4000 / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.filter = 'grayscale(1) contrast(1.3)';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (let q = 0.92; q >= 0.5; q -= 0.1) {
      const out = canvas.toDataURL('image/jpeg', q);
      if (dataUrlBytes(out) <= maxBytes) return out;
    }
    return dataUrl; // si no cabe, se usa la original
  }

  // Captura lo que se ve en pantalla, aunque la pagina bloquee clic derecho o guardado de imagenes.
  // Para OCR se conserva mas resolucion (startSide mayor).
  async function captureTab(maxBytes, startSide = 1600) {
    const raw = await ext.tabs.captureVisibleTab(null, { format: 'png' });
    return compressImage(raw, maxBytes, startSide);
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error('No se pudo leer el archivo.'));
      r.readAsDataURL(file);
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  function formatDate(ts) {
    return new Date(ts).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' });
  }

  globalThis.WA = Object.assign(globalThis.WA || {}, {
    utils: { extractPageText, unlockCopy, copyImage, prepareForOcr, captureTab, compressImage, readFileAsDataUrl, escapeHtml, formatDate }
  });
})();
