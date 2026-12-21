/* ===== 1.140: agenda del centro: arrastrar un turno desde el asa ⠿ a otra hora, y guía de la hora exacta al pasar por un espacio libre ===== */
(function () {
  'use strict';
  const A = window.App, SH = 28, $ = q => document.querySelector(q);
  if (!A.cagMove) return;
  let d = null, hov = null;
  const hideHov = () => { if (hov) { hov.remove(); hov = null; } };
  /* hora exacta bajo el mouse (el turno se da en el cuarto de hora que se ve marcado) */
  document.addEventListener('pointermove', e => {
    if (d || e.pointerType === 'touch') return;
    const gb = e.target && e.target.closest && e.target.closest('.cag-gw .gb');
    if (!gb || e.target.closest('.blk,button,a')) { hideHov(); return; }
    const r = gb.getBoundingClientRect(), a = +gb.getAttribute('data-a'), k = Math.max(0, Math.floor((e.clientY - r.top) / SH)), t = a + k * 15;
    if (!hov || hov.parentNode !== gb) { hideHov(); hov = document.createElement('div'); hov.className = 'cag-hov'; hov.style.height = SH + 'px'; hov.appendChild(document.createElement('span')); gb.appendChild(hov); }
    hov.style.top = (k * SH) + 'px'; hov.firstChild.textContent = A.mm(t);
  });
  document.addEventListener('pointerleave', hideHov, true);
  document.addEventListener('pointerdown', e => {
    const g = e.target && e.target.closest && e.target.closest('.cag-gw .cag-grip'); if (!g || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const blk = g.closest('.blk'), gb = blk && blk.closest('.gb'); if (!gb) return;
    hideHov(); e.preventDefault();
    d = { g, blk, gb, a: +gb.getAttribute('data-a'), y0: e.clientY, s0: +g.getAttribute('data-s'), du: +g.getAttribute('data-du'), top0: parseFloat(blk.style.top) || 0, moved: false, to: +g.getAttribute('data-s'), id: e.pointerId };
    try { g.setPointerCapture(e.pointerId); } catch (er) { /* nada */ }
  }, true);
  document.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return;
    const dy = e.clientY - d.y0; if (!d.moved && Math.abs(dy) < 5) return;
    if (!d.moved) { d.moved = true; d.blk.classList.add('cag-dragging'); d.tip = document.createElement('div'); d.tip.className = 'cag-tip'; d.gb.appendChild(d.tip); }
    const maxT = Math.max(0, d.gb.clientHeight - d.du / 15 * SH), top = Math.max(0, Math.min(maxT, Math.round((d.top0 + dy) / SH) * SH)), to = d.a + top / SH * 15;
    d.to = to; d.blk.style.top = top + 'px'; d.tip.style.top = Math.max(0, top - 22) + 'px'; d.tip.textContent = A.mm(to) + ' – ' + A.mm(to + d.du);
    const H = window.innerHeight; if (e.clientY < 90) window.scrollBy(0, -12); else if (e.clientY > H - 70) window.scrollBy(0, 12);
  }, true);
  const end = async cancel => {
    if (!d) return; const x = d; d = null; try { x.g.releasePointerCapture(x.id); } catch (er) { /* nada */ }
    if (x.tip) x.tip.remove(); x.blk.classList.remove('cag-dragging');
    if (!x.moved) return;
    x.blk.addEventListener('click', ev => { ev.stopPropagation(); ev.preventDefault(); }, { capture: true, once: true });
    if (cancel || x.to === x.s0) { x.blk.style.top = x.top0 + 'px'; return; }
    const ok = await A.cagMove({ id: x.g.getAttribute('data-id'), h: x.g.getAttribute('data-h'), i: x.g.getAttribute('data-i'), day: x.g.getAttribute('data-day'), to: x.to });
    if (!ok && x.blk.isConnected) x.blk.style.top = x.top0 + 'px';
  };
  document.addEventListener('pointerup', () => end(false), true);
  document.addEventListener('pointercancel', () => end(true), true);
})();
