/* ===== 1.158: agenda con el dedo: un turno solo se mueve o se estira si lo mantenés apretado; Centro en red sin recuadro y sin volver arriba al actualizarse ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S;
  if (!A || !S) return;

  /* ---------- 1. con el dedo, el asa ⠿ y el borde para estirar piden mantener apretado; si el dedo se mueve antes, la pantalla se desplaza ---------- */
  const HOLD = 450, SEL = '.grip[data-grip], .cag-gw .cag-grip, .blk .rz';
  let press = null, armed = null, replay = false;
  const drop = () => { if (press) { clearTimeout(press.t); press = null; } };
  const disarm = () => { if (armed) { armed.el.classList.remove('hold-on'); armed = null; } };
  window.addEventListener('pointerdown', e => {
    if (replay || e.pointerType !== 'touch') return;
    const el = e.target && e.target.closest && e.target.closest(SEL); if (!el) return;
    e.stopImmediatePropagation(); drop(); disarm();
    const o = { bubbles: true, cancelable: true, composed: true, pointerId: e.pointerId, pointerType: 'touch', isPrimary: e.isPrimary, clientX: e.clientX, clientY: e.clientY, button: 0, buttons: 1 };
    press = { el, id: e.pointerId, x: e.clientX, y: e.clientY, t: setTimeout(() => {
      press = null; if (!el.isConnected) return;
      armed = { el, id: o.pointerId }; el.classList.add('hold-on'); try { if (navigator.vibrate) navigator.vibrate(30); } catch (er) { /* nada */ }
      replay = true; try { el.dispatchEvent(new PointerEvent('pointerdown', o)); } finally { replay = false; }
    }, HOLD) };
  }, true);
  window.addEventListener('pointermove', e => { if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) drop(); }, true);
  ['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, () => { drop(); disarm(); }, true));
  /* ya apretado: el dedo mueve el turno y no la pantalla */
  document.addEventListener('touchmove', e => { if (armed && e.cancelable) e.preventDefault(); }, { passive: false, capture: true });
  document.addEventListener('contextmenu', e => { if (e.target && e.target.closest && e.target.closest(SEL)) e.preventDefault(); }, true);

  /* ---------- 2. Centro en red: la agenda se recorre con la página (como la de siempre) y al actualizarse queda donde estaba ---------- */
  const prev = A.render.ctrpan;
  if (prev) {
    let last = '';
    const where = () => { const h = document.querySelector('#view-ctrpan'); if (!h) return ''; const tabs = h.querySelectorAll('.cag [aria-pressed="true"], .cag [aria-selected="true"]'); return Array.prototype.map.call(tabs, x => x.textContent).join('|') + '|' + (A.cagDayNow ? A.cagDayNow() : ''); };
    A.render.ctrpan = function () {
      const gw = document.querySelector('#view-ctrpan .cag-gw'), strip = document.getElementById('cagStrip');
      const keep = { l: gw ? gw.scrollLeft : null, s: strip ? strip.scrollLeft : null, y: window.scrollY, was: last || where() };
      const r = prev.apply(this, arguments);
      last = where();
      if (keep.was === last && S.tab === 'ctrpan') {
        const g2 = document.querySelector('#view-ctrpan .cag-gw'), s2 = document.getElementById('cagStrip');
        if (g2 && keep.l !== null) g2.scrollLeft = keep.l;
        if (s2 && keep.s !== null) { s2.style.scrollBehavior = 'auto'; s2.scrollLeft = keep.s; s2.style.scrollBehavior = ''; }
        if (Math.abs(window.scrollY - keep.y) > 2) window.scrollTo(window.scrollX, keep.y);
      }
      return r;
    };
  }

  const css = document.createElement('style'); css.id = 'ovApp213';
  css.textContent = '#view-ctrpan .grid-wrap{max-height:none!important;min-height:0!important}' +
    '@media (pointer:coarse){.blk .grip[data-grip],.cag-gw .blk .cag-grip,.blk .rz{touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}}' +
    '.blk .hold-on{background:var(--accent)!important;color:var(--accent-ink)!important;border-radius:8px}';
  document.body.appendChild(css);
})();
