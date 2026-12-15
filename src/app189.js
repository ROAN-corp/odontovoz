/* ===== 1.102.7: pellizcar el odontograma para agrandarlo o achicarlo (dos dedos) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S;
  if (!A) return;
  const MIN = 320, MAX = 1800;
  let st = null;
  const css = document.createElement('style'); css.id = 'odwStyle'; document.head.appendChild(css);
  const apply = w => { css.textContent = '.odon-scroll.zoom .odon{min-width:' + Math.round(w) + 'px !important}.odon-scroll{touch-action:pan-x pan-y}'; };
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const hostOf = e => { const t = e.target && e.target.closest ? e.target.closest('#odonHost') : null; return t; };
  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 2) return; const h = hostOf(e); if (!h) return;
    const od = h.querySelector('.odon'); if (!od) return;
    st = { h, d0: dist(e.touches), w0: S.odW || od.getBoundingClientRect().width, sl0: h.scrollLeft, cx: ((e.touches[0].clientX + e.touches[1].clientX) / 2) - h.getBoundingClientRect().left, w: 0 };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!st || e.touches.length !== 2) return;
    e.preventDefault();
    const w = Math.max(MIN, Math.min(MAX, st.w0 * dist(e.touches) / st.d0));
    if (!S.odZoom) { S.odZoom = true; st.h.classList.add('zoom'); const b = document.querySelector('.od-zoom'); if (b) { b.setAttribute('aria-pressed', 'true'); b.textContent = '− Achicar'; } }
    S.odW = w; apply(w);
    st.h.scrollLeft = (st.sl0 + st.cx) * (w / st.w0) - st.cx;
  }, { passive: false });
  const end = e => { if (st && (!e.touches || e.touches.length < 2)) st = null; };
  document.addEventListener('touchend', end, { passive: true });
  document.addEventListener('touchcancel', end, { passive: true });
  /* el botón «+ Agrandar / − Achicar» vuelve al tamaño de siempre */
  const prevZoom = A.acts.odZoom;
  if (prevZoom) A.acts.odZoom = function () { S.odW = 0; apply(640); return prevZoom.apply(this, arguments); };
  apply(640);
})();
