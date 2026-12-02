/* ===== 1.73: inicio más claro (mismo estilo): primero el saludo con el nombre y los accesos directos más grandes; lo demás (para cobrar, turnos online, hoy, novedades) queda debajo ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, $ = q => document.querySelector(q);
  const RANK = [['.demo-banner', 0], ['.home-hi', 1], ['.loc-today', 2], ['.hk-head', 3], ['.home-actions', 4], ['.hd-card', 10]];
  const rank = el => { for (const r of RANK) if (el.matches(r[0])) return r[1]; return 20; };
  let busy = false, raf = 0;
  function nameOf() {
    try {
      const id = A.myProId && A.myProId(), p = id && A.PRO && A.PRO(id); if (!p || !p.name || p.blank) return '';
      const w = String(p.name).replace(/^\s*(?:dra?\.?|lic\.?|od\.?)\s+/i, '').trim().split(/\s+/)[0] || '';
      return w;
    } catch (e) { return ''; }
  }
  function tidy() {
    raf = 0; const v = $('#view-inicio'), host = v && v.querySelector('.home'); if (!host || busy) return;
    busy = true;
    try {
      const kids = Array.prototype.slice.call(host.children), sorted = kids.map((el, i) => ({ el, i, r: rank(el) })).sort((a, b) => a.r - b.r || a.i - b.i).map(x => x.el);
      if (sorted.some((el, i) => el !== kids[i])) sorted.forEach(el => host.appendChild(el));
      /* saludo con el nombre de quien atiende (si todavía no lo trae) */
      const h1 = host.querySelector('.home-hi h1');
      if (h1 && !h1.getAttribute('data-nm') && !/,/.test(h1.textContent)) { const n = nameOf(); if (n) { h1.appendChild(document.createTextNode(', ' + n)); h1.setAttribute('data-nm', '1'); } }
    } catch (e) { /* nada */ }
    busy = false;
  }
  const sched = () => { if (!raf) raf = requestAnimationFrame(tidy); };
  const arPrev = A.afterRefresh;
  A.afterRefresh = function () { const r = arPrev ? arPrev.apply(this, arguments) : undefined; sched(); return r; };
  try { new MutationObserver(() => { if (!busy) sched(); }).observe($('#view-inicio') || document.body, { childList: true, subtree: true }); } catch (e) { /* nada */ }

  const css = document.createElement('style'); css.id = 'ovApp161';
  css.textContent = [
    /* accesos directos: más grandes y con letra clara (el mismo estilo de siempre) */
    '#view-inicio .home-actions.icons { gap: 10px; padding: 18px 10px 14px; }',
    '#view-inicio .home-actions.icons .ha { gap: 10px; padding: 8px 4px 6px; }',
    '#view-inicio .home-actions.icons .ha svg { width: 40px; height: 40px; padding: 20px; border-radius: 24px; }',
    '#view-inicio .home-actions.icons .ha span { font-size: 15px; font-weight: 700; color: var(--ink); line-height: 1.2; }',
    '@media (min-width: 760px) { #view-inicio .home-actions.icons { max-width: 760px; } #view-inicio .home-actions.icons .ha span { font-size: 17px; } #view-inicio .home-actions.icons .ha svg { width: 46px; height: 46px; padding: 22px; border-radius: 28px; } }',
    '@media (max-width: 420px) { #view-inicio .home-actions.icons .ha svg { width: 34px; height: 34px; padding: 17px; border-radius: 22px; } #view-inicio .home-actions.icons .ha span { font-size: 14px; } }',
    '#view-inicio .hk-head span { font-size: 13px; }',
    '#view-inicio .home-hi h1 { font-size: 30px; }',
    /* «Hoy» más compacto */
    '#view-inicio .hd-card { padding: 10px; gap: 4px; } #view-inicio .hd-row { padding: 6px 6px; } #view-inicio .hd-top b { font-size: 16px; }'
  ].join('\n');
  document.body.appendChild(css); sched();
})();
