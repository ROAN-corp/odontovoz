/* ===== 1.67: la app no se achica ni se agranda al pellizcar ni con doble toque (sí en el visor de fotos y radiografías, que tiene su propio zoom) ===== */
(function () {
  'use strict';
  const A = window.App;
  const m = document.querySelector('meta[name="viewport"]');
  if (m && !/user-scalable=no/.test(m.content)) m.content = 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
  const css = document.createElement('style'); css.id = 'ovApp155';
  /* pan-x pan-y: se puede desplazar, pero no hacer zoom con los dedos; el visor de fotos usa touch-action:none y maneja su propio zoom */
  css.textContent = 'html,body{touch-action:pan-x pan-y}';
  document.head.appendChild(css);
  /* iPhone/iPad: el pellizco llega como «gesture»; se frena salvo dentro del visor de imágenes */
  const stop = e => { const t = e.target; if (t && t.closest && t.closest('#ovLbx')) return; if (e.cancelable) e.preventDefault(); };
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(k => document.addEventListener(k, stop, { passive: false }));
})();
