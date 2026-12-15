/* ===== 1.102.8: las cosas anuladas (movimientos de la cuenta y notas de la evolución) se ocultan de entrada; botón para mostrarlas ===== */
(function () {
  'use strict';
  const A = window.App;
  if (!A) return;
  const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* nada */ } } };
  let show = LS.get('odontovoz.showVoid') === '1';
  const css = document.createElement('style');
  css.textContent = 'body:not(.show-void) .tbl tr[style*="line-through"], body:not(.show-void) li.ev-n.void{display:none}.voidtg{margin-left:10px;border:0;background:none;color:var(--accent);font:inherit;font-size:.78rem;font-weight:600;text-decoration:underline;cursor:pointer;padding:2px 4px}';
  document.head.appendChild(css);
  const apply = () => document.body.classList.toggle('show-void', show);
  apply();
  const sync = () => {
    document.querySelectorAll('section.card > h2, .card > h2').forEach(h => {
      if (h.closest('#modalHost')) return;
      if (!/^(Movimientos|Evoluci[oó]n cl[ií]nica)/i.test(h.textContent.trim())) return;
      const card = h.closest('.card'), n = card ? card.querySelectorAll('tr[style*="line-through"], li.ev-n.void').length : 0, b = h.querySelector('.voidtg');
      if (!n) { if (b) b.remove(); return; }
      const txt = (show ? 'Ocultar' : 'Mostrar') + ' anuladas (' + n + ')';
      if (!b) h.insertAdjacentHTML('beforeend', '<button class="voidtg" data-act="voidShow">' + txt + '</button>'); else if (b.textContent !== txt) b.textContent = txt;
    });
  };
  A.acts.voidShow = () => { show = !show; LS.set('odontovoz.showVoid', show ? '1' : '0'); apply(); sync(); };
  let q = 0;
  const later = () => { if (q) return; q = requestAnimationFrame(() => { q = 0; try { sync(); } catch (e) { /* nada */ } }); };
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
  later();
})();
