/* ===== 1.159: lo escrito no se pierde al redibujar el centro, la ventana no arrastra la pantalla de atrás y «Bienvenido» espera a que bajen los datos ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, CL = A.cloud, $ = q => document.querySelector(q);

  /* ---------- 1. el centro se actualiza solo: lo que la persona está escribiendo se conserva ---------- */
  const typed = {};
  const isField = el => !!el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !!el.id && el.type !== 'file';
  const centerModal = () => !!(S.modal && /^(ctr|cag)/.test(S.modal.type || ''));
  const scopeOf = el => (el.closest('#view-ctrpan') ? 'p' : el.closest('#modalHost') && centerModal() ? 'm:' + S.modal.type : '');
  const note = e => { const el = e.target; if (!isField(el)) return; const k = scopeOf(el); if (k) (typed[k] || (typed[k] = {}))[el.id] = el.type === 'checkbox' || el.type === 'radio' ? { c: el.checked } : { v: el.value }; };
  document.addEventListener('input', note, true);
  document.addEventListener('change', note, true);
  /* tocó un botón: lo escrito ya se usó (o se descartó a propósito) */
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button[data-act]'); if (!b) return; const k = scopeOf(b); if (k) delete typed[k]; }, true);
  function keep(boxSel, scope, draw) {
    const a = document.activeElement, box = $(boxSel);
    const f = box && isField(a) && box.contains(a) ? { id: a.id, s: null, e: null } : null;
    if (f) { try { f.s = a.selectionStart; f.e = a.selectionEnd; } catch (x) { /* nada */ } }
    const r = draw();
    const now = $(boxSel), k = scope(); if (!now || !k) return r;
    const d = typed[k] || {};
    Object.keys(d).forEach(id => { const el = document.getElementById(id); if (!el || !now.contains(el)) return; if ('c' in d[id]) el.checked = d[id].c; else if (el.value !== d[id].v) el.value = d[id].v; });
    if (f) { const el = document.getElementById(f.id); if (el && now.contains(el) && document.activeElement !== el) { try { el.focus({ preventScroll: true }); if (f.s != null) el.setSelectionRange(f.s, f.e); } catch (x) { /* nada */ } } }
    return r;
  }
  const panPrev = A.render.ctrpan;
  if (panPrev) A.render.ctrpan = function () { const t = this, a = arguments; return keep('#view-ctrpan', () => 'p', () => panPrev.apply(t, a)); };
  const rmPrev = A.renderModal;
  A.renderModal = function () {
    const t = this, a = arguments;
    if (!S.modal) Object.keys(typed).forEach(k => { if (k.charAt(0) === 'm') delete typed[k]; });
    return keep('#modalHost', () => (centerModal() ? 'm:' + S.modal.type : ''), () => rmPrev.apply(t, a));
  };

  /* ---------- 2. con una ventana abierta, la pantalla de atrás no se mueve ---------- */
  const css = document.createElement('style'); css.id = 'ovApp214';
  css.textContent = 'html:has(#modalHost .modal-scrim),html:has(#modalHost .modal-scrim) body{overflow:hidden!important;overscroll-behavior:none}.modal-scrim,.modal .m-body{overscroll-behavior:contain}';
  document.body.appendChild(css);

  /* ---------- 3. «Bienvenido»: con la cuenta abierta, primero se bajan los datos. Antes, un equipo sin datos pedía configurar de nuevo y creaba otra agenda encima ---------- */
  if (!CL) return;
  const waiting = () => !!(CL.session && !A.DEMO && !S.setup && !CL.pulled);
  const setupPrev = MF.setup;
  const stKey = () => waiting() + '|' + (CL.state === 'offline' || CL.state === 'err');
  let shown = false, drawn = '';
  MF.setup = m => {
    shown = waiting(); drawn = stKey();
    if (!shown) return setupPrev(m);
    const bad = CL.state === 'offline' || CL.state === 'err';
    return A.modalShell('Bajando tus datos', '<p>Estamos trayendo tu consultorio desde la nube. No hace falta configurar nada de nuevo.</p>' + (bad ? '<p class="m-msg">No se pudieron bajar todavía. Revisá la conexión a internet.</p>' : '<p class="hint">Tarda unos segundos.</p>'),
      '<button class="btn" data-act="acctOut">Cerrar sesión</button><button class="btn primary" data-act="setupRetry">Reintentar</button>');
  };
  A.acts.setupRetry = () => { if (CL.sync) CL.sync(); };
  const goPrev = A.acts.setupGo;
  A.acts.setupGo = function (el, ev) { if (waiting()) { A.renderModal(); return; } return goPrev.call(this, el, ev); };
  const watch = () => {
    if (!S.modal || S.modal.type !== 'setup') return;
    if (S.setup && shown) { S.modal = null; A.renderModal(); A.refresh(); return; }
    if (stKey() !== drawn && (waiting() || shown)) A.renderModal();
  };
  setInterval(watch, 700);
  if (S.modal && S.modal.type === 'setup') A.renderModal();
})();
