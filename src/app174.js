/* ===== 1.89.2: al tocar un botón (anular, guardar, borrar, agregar…) la pantalla se queda donde estaba en vez de irse al final ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S;
  const SKIP = /^(tab|navBack|navFwd|goHome|home|ficha|open|view|search|topRes|drawer|gear|agGoDay|agPrev|agNext|agToday|agView|scroll|goTo|jump)/i;
  const scroller = () => document.scrollingElement || document.documentElement;
  function keep(e) {
    const el = e.target && e.target.closest && e.target.closest('[data-act],[data-chg],[data-sub]'); if (!el) return;
    const k = el.getAttribute('data-act') || el.getAttribute('data-chg') || el.getAttribute('data-sub') || ''; if (SKIP.test(k)) return;
    const sc = scroller(), y0 = sc.scrollTop, st = [S.tab, S.fichaPid, S.fichaTab, S.date].join('|');
    if (y0 < 40) return;
    const back = () => { if ([S.tab, S.fichaPid, S.fichaTab, S.date].join('|') !== st) return; if (Math.abs(sc.scrollTop - y0) > 4) sc.scrollTop = y0; };
    /* corre después de que la acción redibuja */
    setTimeout(back, 0); requestAnimationFrame(() => { back(); setTimeout(back, 100); setTimeout(back, 300); });
  }
  document.addEventListener('click', keep, false);
  document.addEventListener('change', keep, false);
})();
