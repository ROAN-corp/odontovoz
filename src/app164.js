/* ===== 1.76: ficha en el celular: todas las secciones a la vista como íconos (con su nombre abajo) y una línea que dice dónde estás ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, $ = q => document.querySelector(q), esc = A.esc;
  const SHORT = { datos: 'Historia', odon: 'Odonto', perio: 'Perio', plan: 'Plan', hecho: 'Hecho', lab: 'Lab', rx: 'Recetas', img: 'Fotos', orto: 'Orto', implantes: 'Implantes', endo: 'Endo', scan: '3D', docs: 'Firmas', cuenta: 'Cuenta' };
  const DESC = { datos: 'Datos personales, anamnesis y evolución clínica', odon: 'Estado de cada diente', perio: 'Encías y sondaje', plan: 'Tratamientos y presupuestos', hecho: 'Lo ya realizado', lab: 'Trabajos de laboratorio', rx: 'Recetas e indicaciones', img: 'Fotos y radiografías del paciente', orto: 'Controles y fotos de ortodoncia', implantes: 'Cirugía, prótesis y controles', endo: 'Conductos y radiografías periapicales', scan: 'Escaneos y diseños en 3D', docs: 'Consentimientos y firmas', cuenta: 'Pagos y saldo' };
  let last = '';
  function build() {
    const v = document.getElementById('view-ficha'); if (!v || v.hidden) return;
    const bar = v.querySelector(':scope > .ftabs'); if (!bar || !bar.querySelector('.ftab svg')) return;   // espera a que el menú de siempre ponga los íconos
    let changed = false;
    bar.querySelectorAll('.ftab').forEach(b => { if (!b.querySelector('.ft-s')) { const k = b.getAttribute('data-tab'); b.insertAdjacentHTML('beforeend', '<small class="ft-s">' + esc(SHORT[k] || k) + '</small>'); b.setAttribute('title', (Array.prototype.filter.call(b.childNodes, x => x.nodeType === 3).map(x => x.textContent).join('').trim()) + (DESC[k] ? ' · ' + DESC[k] : '')); changed = true; } });
    const cur = bar.querySelector('.ftab[aria-selected="true"]'); if (!cur) return;
    const k = cur.getAttribute('data-tab'), name = Array.prototype.filter.call(cur.childNodes, x => x.nodeType === 3).map(x => x.textContent).join('').trim().replace(/\s*\(\d+\)$/, '');
    let now = v.querySelector(':scope > .ft-now');
    const html = '<b>' + esc(name) + '</b>' + (DESC[k] ? ' · ' + esc(DESC[k]) : '');
    if (!now) { now = document.createElement('div'); now.className = 'ft-now'; bar.after(now); }
    if (now.innerHTML !== html) now.innerHTML = html;
    if (last !== (S.fichaPid || '') + '|' + k || changed) { last = (S.fichaPid || '') + '|' + k; bar.scrollLeft = Math.max(0, cur.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2); }
  }
  const arPrev = A.afterRefresh;
  A.afterRefresh = function () { const r = arPrev ? arPrev.apply(this, arguments) : undefined; try { build(); } catch (e) { /* nada */ } return r; };
  let busy = false;
  try { const el = document.getElementById('view-ficha'); if (el) new MutationObserver(() => { if (busy) return; busy = true; requestAnimationFrame(() => { busy = false; try { build(); } catch (e) { /* nada */ } }); }).observe(el, { childList: true, subtree: true }); } catch (e) { /* nada */ }

  const css = document.createElement('style');
  css.textContent = [
    '#view-ficha > .ft-now { display: none; }',
    '@media (max-width: 699px) {',
    '  #view-ficha > .fsel { display: none !important; }',
    '  #view-ficha > .ftabs.ft-pro, #view-ficha > .ftabs.ft-pro.ft-open { display: flex !important; flex-wrap: nowrap; overflow-x: auto; overflow-y: hidden; gap: 4px; padding: 6px; margin: 0 0 4px; position: sticky; top: var(--appbar-h, 52px); z-index: 21; scrollbar-width: none; -webkit-overflow-scrolling: touch; scroll-snap-type: x proximity; }',
    '  #view-ficha > .ftabs.ft-pro::-webkit-scrollbar { display: none; }',
    '  #view-ficha > .ftabs.ft-pro .ftab, #view-ficha > .ftabs.ft-pro.ft-open .ftab { flex: 0 0 auto; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; width: 58px; min-height: 54px; padding: 6px 2px; border-radius: 14px; border: 1px solid transparent; background: transparent; font-size: 0; scroll-snap-align: center; }',
    '  #view-ficha > .ftabs.ft-pro .ftab svg, #view-ficha > .ftabs.ft-pro.ft-open .ftab svg { width: 26px; height: 26px; padding: 0; background: none; color: var(--accent); }',
    '  #view-ficha > .ftabs.ft-pro .ftab .ft-s { display: block; font-size: 10.5px; font-weight: 600; line-height: 1.1; color: var(--ink-2); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
    '  #view-ficha > .ftabs.ft-pro .ftab[aria-selected="true"] { background: var(--accent); border-color: var(--accent); } #view-ficha > .ftabs.ft-pro .ftab[aria-selected="true"] svg, #view-ficha > .ftabs.ft-pro .ftab[aria-selected="true"] .ft-s { color: var(--accent-ink); }',
    '  #view-ficha > .ft-now { display: block; margin: 0 0 10px; padding: 0 4px; font-size: 12.5px; color: var(--ink-2); } #view-ficha > .ft-now b { color: var(--ink); font-size: 14px; }',
    '}'
  ].join('\n');
  document.head.appendChild(css);
})();
