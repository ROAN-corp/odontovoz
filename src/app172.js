/* ===== 1.84: en la PC y la tablet, las secciones de la ficha se pueden ver «resumidas» (íconos con su nombre corto, como en el celular) o «con detalle» (como siempre); se acuerda tu elección ===== */
(function () {
  'use strict';
  const A = window.App, $ = q => document.querySelector(q);
  const K = 'odontovoz.fichaVista';
  const get = () => { try { return localStorage.getItem(K) === 'res' ? 'res' : 'det'; } catch (e) { return 'det'; } };
  const set = v => { try { localStorage.setItem(K, v); } catch (e) { /* nada */ } };
  function paint() {
    const v = document.getElementById('view-ficha'); if (!v) return;
    const res = get() === 'res'; v.classList.toggle('ft-res', res);
    const bar = v.querySelector(':scope > .ftabs'); if (!bar) return;
    let tg = v.querySelector(':scope > .ft-tg');
    const label = res ? 'Ver con detalle' : 'Ver resumido';
    if (!tg) { tg = document.createElement('div'); tg.className = 'ft-tg'; tg.innerHTML = '<button type="button" class="ft-tgb" data-act="fichaVista"></button>'; bar.after(tg); }
    const b = tg.firstChild; if (b.textContent !== label) { b.textContent = label; b.setAttribute('aria-pressed', String(res)); b.setAttribute('title', res ? 'Mostrar las secciones con su nombre completo' : 'Mostrar las secciones como íconos con su nombre corto'); }
  }
  A.acts.fichaVista = () => { set(get() === 'res' ? 'det' : 'res'); paint(); };
  const arPrev = A.afterRefresh;
  A.afterRefresh = function () { const r = arPrev ? arPrev.apply(this, arguments) : undefined; try { paint(); } catch (e) { /* nada */ } return r; };
  let busy = false;
  try { const el = document.getElementById('view-ficha'); if (el) new MutationObserver(() => { if (busy) return; busy = true; requestAnimationFrame(() => { busy = false; try { paint(); } catch (e) { /* nada */ } }); }).observe(el, { childList: true }); } catch (e) { /* nada */ }

  const css = document.createElement('style'); css.id = 'ovApp172';
  css.textContent = [
    '#view-ficha > .ft-tg { display: none; }',
    '@media (min-width: 700px) {',
    '  #view-ficha > .ft-tg { display: flex; justify-content: flex-end; margin: -2px 0 6px; }',
    '  #view-ficha .ft-tgb { border: 0; background: none; color: var(--accent); font: 600 12.5px inherit; cursor: pointer; padding: 4px 8px; border-radius: 8px; } #view-ficha .ft-tgb:hover { background: var(--accent-soft); }',
    '  #view-ficha:not(.ft-res) > .ftabs .ftab .ft-s { display: none; }',
    '  #view-ficha.ft-res > .ft-now { display: block; margin: 0 0 10px; padding: 0 4px; font-size: 13px; color: var(--ink-2); } #view-ficha.ft-res > .ft-now b { color: var(--ink); font-size: 15px; }',
    '  #view-ficha.ft-res > .ftabs.ft-pro { display: flex !important; flex-wrap: wrap; justify-content: center; gap: 4px; padding: 8px; }',
    '  #view-ficha.ft-res > .ftabs.ft-pro .ftab { flex: 0 0 auto; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; width: 68px; min-height: 62px; padding: 8px 2px; border-radius: 14px; border: 1px solid transparent; background: transparent; font-size: 0; }',
    '  #view-ficha.ft-res > .ftabs.ft-pro .ftab svg { width: 28px; height: 28px; padding: 0; background: none; color: var(--accent); }',
    '  #view-ficha.ft-res > .ftabs.ft-pro .ftab .ft-s { display: block; font-size: 11.5px; font-weight: 600; line-height: 1.1; color: var(--ink-2); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
    '  #view-ficha.ft-res > .ftabs.ft-pro .ftab:hover { background: var(--accent-soft); }',
    '  #view-ficha.ft-res > .ftabs.ft-pro .ftab[aria-selected="true"] { background: var(--accent); border-color: var(--accent); } #view-ficha.ft-res > .ftabs.ft-pro .ftab[aria-selected="true"] svg, #view-ficha.ft-res > .ftabs.ft-pro .ftab[aria-selected="true"] .ft-s { color: var(--accent-ink); }',
    '}'
  ].join('\n');
  document.body.appendChild(css); setTimeout(paint, 300);
})();
