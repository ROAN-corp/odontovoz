/* ===== 1.77: casillas de elegir (select) con lista propia que se abre y se cierra, y más motivos de turno (consulta de ortodoncia, periodontal…) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc;

  /* ---- más motivos para el turno (cada uno se cobra distinto). «Otro motivo» queda siempre al final. ---- */
  if (A.TYPES) {
    const MAS = { consulta_orto: ['Consulta de ortodoncia', 45], consulta_perio: ['Consulta periodontal', 45], consulta_implantes: ['Consulta de implantes', 45], consulta_cirugia: ['Consulta de cirugía', 30], consulta_endo: ['Consulta de endodoncia', 30], consulta_odontoped: ['Consulta odontopediátrica', 30], presupuesto: ['Presupuesto', 30], estudios: ['Radiografía / estudios', 15], retiro_puntos: ['Retiro de puntos', 15] };
    const otro = A.TYPES.otro_ag; delete A.TYPES.otro_ag;
    Object.keys(MAS).forEach(k => { if (!A.TYPES[k]) A.TYPES[k] = MAS[k]; });
    if (otro) A.TYPES.otro_ag = otro;
  }

  /* ---- lista propia para los select de los formularios ---- */
  let openOne = null;
  const CHEV = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const label = sel => { const o = sel.options[sel.selectedIndex]; return o ? (o.text || o.value || '') : ''; };
  function closeAll() { if (openOne) { const w = openOne; openOne = null; w.classList.remove('ps-open'); const l = w.querySelector('.ps-list'); if (l) l.remove(); const b = w.querySelector('.ps-btn'); if (b) b.setAttribute('aria-expanded', 'false'); } }
  function paintBtn(w) { const sel = w.querySelector('select'), b = w.querySelector('.ps-btn'); if (!sel || !b) return; const t = label(sel); b.querySelector('.ps-t').textContent = t || 'Elegir…'; b.classList.toggle('ps-empty', !t); b.disabled = !!sel.disabled; }
  function open(w) {
    closeAll(); const sel = w.querySelector('select'); if (!sel || sel.disabled) return;
    const l = document.createElement('div'); l.className = 'ps-list'; l.setAttribute('role', 'listbox');
    let h = '', grp = null;
    Array.prototype.forEach.call(sel.children, c => {
      const add = (o, i) => { if (o.hidden) return; h += '<button type="button" role="option" class="ps-it' + (o.selected ? ' ps-on' : '') + '" data-i="' + i + '"' + (o.disabled ? ' disabled' : '') + '><span>' + esc(o.text) + '</span>' + (o.selected ? '<i aria-hidden="true">✓</i>' : '') + '</button>'; };
      if (c.tagName === 'OPTGROUP') { h += '<div class="ps-g">' + esc(c.label) + '</div>'; Array.prototype.forEach.call(c.children, o => add(o, Array.prototype.indexOf.call(sel.options, o))); }
      else add(c, Array.prototype.indexOf.call(sel.options, c));
    });
    l.innerHTML = h; w.appendChild(l); w.classList.add('ps-open'); w.querySelector('.ps-btn').setAttribute('aria-expanded', 'true'); openOne = w;
    const on = l.querySelector('.ps-on'); if (on) { try { l.scrollTop = Math.max(0, on.offsetTop - 60); } catch (e) { /* nada */ } }
    setTimeout(() => { try { const r = l.getBoundingClientRect(); if (r.bottom > window.innerHeight - 8) l.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* nada */ } }, 30);
  }
  function choose(w, i) {
    const sel = w.querySelector('select'); if (!sel || !sel.options[i]) return;
    const same = sel.selectedIndex === i; sel.selectedIndex = i; closeAll(); paintBtn(w);
    if (!same) { try { sel.focus({ preventScroll: true }); } catch (e) { /* nada */ } ['input', 'change'].forEach(t => sel.dispatchEvent(new Event(t, { bubbles: true }))); }
  }
  function enhance(sel) {
    if (sel._ps || sel.multiple || sel.size > 1 || sel.hasAttribute('data-nopretty') || !sel.closest('.field') || sel.closest('.ps-w')) return;
    sel._ps = true;
    const w = document.createElement('div'); w.className = 'ps-w'; sel.parentNode.insertBefore(w, sel); w.appendChild(sel); sel.classList.add('ps-hid'); sel.tabIndex = -1;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ps-btn'; b.setAttribute('aria-haspopup', 'listbox'); b.setAttribute('aria-expanded', 'false');
    const lb = sel.id && document.querySelector('label[for="' + sel.id + '"]'); if (lb) { if (!lb.id) lb.id = 'psl_' + sel.id; b.setAttribute('aria-labelledby', lb.id); }
    b.innerHTML = '<span class="ps-t"></span>' + CHEV; w.appendChild(b); paintBtn(w);
    sel.addEventListener('change', () => paintBtn(w));
    new MutationObserver(() => paintBtn(w)).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'selected'] });
  }
  document.addEventListener('click', e => {
    const it = e.target.closest && e.target.closest('.ps-it');
    if (it) { e.preventDefault(); e.stopPropagation(); choose(it.closest('.ps-w'), +it.getAttribute('data-i')); return; }
    const b = e.target.closest && e.target.closest('.ps-btn');
    if (b) { e.preventDefault(); e.stopPropagation(); const w = b.closest('.ps-w'); if (w.classList.contains('ps-open')) closeAll(); else open(w); return; }
    if (openOne && !(e.target.closest && e.target.closest('.ps-list'))) closeAll();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && openOne) { const b = openOne.querySelector('.ps-btn'); closeAll(); if (b) b.focus(); } });
  /* si algo cambia el valor desde el programa, el botón lo refleja */
  document.addEventListener('change', e => { const w = e.target && e.target.closest && e.target.closest('.ps-w'); if (w) paintBtn(w); }, true);
  const scan = root => { if (root && root.querySelectorAll) root.querySelectorAll('select').forEach(enhance); };
  let q = false; const later = () => { if (q) return; q = true; requestAnimationFrame(() => { q = false; scan(document.body); }); };
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); scan(document.body);

  const css = document.createElement('style');
  css.textContent = [
    '.ps-w { position: relative; } .ps-hid { position: absolute !important; opacity: 0 !important; pointer-events: none !important; width: 1px !important; height: 1px !important; left: 0; bottom: 0; }',
    '.ps-btn { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-height: 46px; padding: 10px 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); color: var(--ink); font: inherit; text-align: left; cursor: pointer; }',
    '.ps-btn .ps-t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ps-btn.ps-empty .ps-t { color: var(--ink-2); } .ps-btn svg { flex: none; color: var(--accent); transition: rotate .18s ease; } .ps-open > .ps-btn svg { rotate: 180deg; }',
    '.ps-btn:focus-visible, .ps-open > .ps-btn { outline: 2px solid color-mix(in srgb, var(--accent) 55%, transparent); border-color: var(--accent); } .ps-btn:disabled { opacity: .55; cursor: default; }',
    '.ps-list { margin-top: 4px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); max-height: min(46vh, 320px); overflow: auto; -webkit-overflow-scrolling: touch; box-shadow: 0 6px 18px rgba(8, 20, 24, .12); animation: psIn .14s ease-out; }',
    '@keyframes psIn { from { opacity: 0; translate: 0 -4px; } to { opacity: 1; translate: 0 0; } }',
    '.ps-it { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-height: 46px; padding: 10px 14px; border: 0; border-bottom: 1px solid var(--line); background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer; } .ps-it:last-child { border-bottom: 0; }',
    '.ps-it:hover, .ps-it:focus-visible { background: var(--accent-soft); outline: 0; } .ps-it.ps-on { background: var(--accent-soft); color: var(--accent); font-weight: 700; } .ps-it i { font-style: normal; color: var(--accent); } .ps-it:disabled { opacity: .45; }',
    '.ps-g { padding: 8px 14px 4px; font-size: 11.5px; letter-spacing: .07em; text-transform: uppercase; color: var(--accent); background: var(--surface-2); }'
  ].join('\n');
  document.head.appendChild(css);
})();
