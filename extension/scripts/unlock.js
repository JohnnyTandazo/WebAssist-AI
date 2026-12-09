'use strict';
// Se inyecta cuando el usuario pulsa "Permitir copiar".
// Quita los bloqueos habituales de seleccion, copia y menu contextual de la pagina actual.
// Dura hasta recargar la pagina. No afecta a otras pestanas ni al navegador.
//
// Funciona en dos modos:
//  - Mundo MAIN (Chromium y Firefox 128+): se parchea la pagina directamente.
//  - Mundo aislado (Firefox < 128, sin "world: MAIN"): se usa window.wrappedJSObject.
(() => {
  if (window.__waUnlocked) return;
  window.__waUnlocked = true;

  const EVENTS = ['copy', 'cut', 'contextmenu', 'selectstart', 'dragstart'];
  const BLOCKED = new Set(EVENTS);

  /* global exportFunction */
  const page =
    typeof exportFunction === 'function' && window.wrappedJSObject && typeof window.wrappedJSObject === 'object'
      ? window.wrappedJSObject
      : null;
  const W = page || window;

  // Las paginas bloquean llamando a preventDefault(): se ignora para estos eventos.
  const proto = W.Event.prototype;
  const origPrevent = proto.preventDefault;
  const patched = function () {
    if (BLOCKED.has(this.type)) return undefined;
    return origPrevent.apply(this, arguments);
  };
  proto.preventDefault = page ? exportFunction(patched, window) : patched;

  if (!page) {
    const rv = Object.getOwnPropertyDescriptor(Event.prototype, 'returnValue');
    if (rv && rv.set && rv.configurable) {
      Object.defineProperty(Event.prototype, 'returnValue', {
        configurable: true,
        enumerable: rv.enumerable,
        get: rv.get,
        set(v) {
          if (BLOCKED.has(this.type)) return;
          rv.set.call(this, v);
        }
      });
    }
  }

  // CSS: user-select y menu tactil.
  const style = document.createElement('style');
  style.textContent =
    '*,*::before,*::after{-webkit-user-select:text!important;user-select:text!important;-webkit-touch-callout:default!important}';
  (document.head || document.documentElement).appendChild(style);

  // Manejadores en linea (oncopy="return false", etc.).
  const attrs = EVENTS.map((e) => `on${e}`);
  const strip = () => {
    for (const attr of attrs) {
      for (const el of document.querySelectorAll(`[${attr}]`)) el.removeAttribute(attr);
      try {
        W.document[attr] = null;
        W[attr] = null;
        if (W.document.body) W.document.body[attr] = null;
      } catch {
        /* propiedad no escribible */
      }
    }
  };
  strip();
  new MutationObserver(strip).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: attrs
  });
})();
