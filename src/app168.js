/* ===== 1.81: inicio ordenado: primero el saludo con el nombre, después los accesos directos (del tamaño de siempre) y debajo todo lo demás (para cobrar, turnos online, hoy, novedades) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, $ = q => document.querySelector(q);
  const RANK = [['.demo-banner', 0], ['.home-hi', 1], ['.hk-head', 2], ['.home-actions', 3]];
  const rank = el => { for (const r of RANK) if (el.matches(r[0])) return r[1]; return el.classList.contains('pc-card') || el.classList.contains('card') && !el.className.match(/ps-card|nw-card|hd-card/) ? 4 : 20; };  /* lo demás conserva su orden de siempre, debajo */
  let busy = false, raf = 0;
  function nameOf() {
    try {
      const id = A.myProId && A.myProId(); let p = id && A.PRO && A.PRO(id); if (!p && A.isSolo && A.isSolo()) p = (A.PROS || [])[0]; if (!p || !p.name || p.blank) return '';
      const w = String(p.name).replace(/^\s*(?:dra?\.?|lic\.?|od\.?)\s+/i, '').trim().split(/\s+/)[0] || '';
      return w;
    } catch (e) { return ''; }
  }
  function tidy() {
    raf = 0; const v = $('#view-inicio'), host = v && v.querySelector('.home'); if (!host || busy) return;
    busy = true;
    try {
      /* lo que se dibuja fuera de «.home» (la tarjeta «Para cobrar») entra debajo de los accesos */
      Array.prototype.slice.call(v.children).forEach(el => { if (el !== host && el.matches('.card, section')) host.appendChild(el); });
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

  sched();
})();
