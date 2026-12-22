/* ===== 1.135: editar las notas de la evolución clínica sin perder lo anterior (queda la versión original, quién y cuándo; la nota figura como «editada») ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc, MF = A.modalFns, $ = q => document.querySelector(q);
  const byId = id => ((A.pd(S.fichaPid) || {}).notes || []).filter(n => n.id === id)[0];
  const canEdit = n => !!(n && n.id && !n.void && !n.auto && !n.signed && !n.docId && !n.ext);
  const carga = () => !!(A.isCarga && A.isCarga());
  const meName = () => { const p = A.PRO ? A.PRO(S.me) : null; return (p && (p.short || p.name)) || ''; };

  A.acts.evEdit = el => {
    const n = byId(el.getAttribute('data-id')); if (!canEdit(n)) return;
    if (carga()) return A.toast((A.permWhy && A.permWhy(false)) || 'Tu usuario no puede editar la historia clínica.');
    S.modal = { type: 'evEdit', id: n.id }; A.renderModal();
  };
  MF.evEdit = m => {
    const n = byId(m.id); if (!n) return A.modalShell('Editar nota', '<p>La nota ya no está.</p>', '<button class="btn primary" data-act="closeModal">Listo</button>');
    return A.modalShell('Editar nota del ' + A.fmtDMY(n.date),
      '<div class="field"><label for="evEditTx">Texto de la nota</label><textarea id="evEditTx" rows="8" style="width:100%;min-height:150px">' + esc(n.text) + '</textarea></div><div class="hint" id="evEditMsg"></div>' +
      '<p class="hint">Lo que había escrito antes no se pierde: queda guardado con la fecha y quién lo cambió, y la nota se ve como «editada». Así la historia clínica mantiene su registro (Ley 26.529).</p>',
      '<button class="btn" data-act="closeModal">Cancelar</button><button class="btn primary" data-act="evEditGo" data-id="' + n.id + '">Guardar cambios</button>');
  };
  A.modalAfter = A.modalAfter || {};
  A.modalAfter.evEdit = () => { const t = $('#evEditTx'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } };
  A.acts.evEditGo = el => {
    const pid = S.fichaPid, n = byId(el.getAttribute('data-id')); if (!canEdit(n)) { A.closeModal(); return; }
    if (carga()) return A.toast((A.permWhy && A.permWhy(false)) || 'Tu usuario no puede editar la historia clínica.');
    const t = ($('#evEditTx') || {}).value, nt = String(t == null ? '' : t).replace(/\s+$/, '').replace(/^\s+/, ''), msg = $('#evEditMsg');
    if (!nt) { if (msg) msg.textContent = 'La nota no puede quedar vacía. Si hay que sacarla, usá «Anular».'; return; }
    if (nt === n.text) { A.closeModal(); return; }
    const old = { text: n.text, at: new Date().toISOString(), by: meName() };
    if (n.seal) old.seal = n.seal;
    n.ed = (n.ed || []).concat([old]); n.text = nt; n.editedAt = old.at; delete n.seal;   /* se vuelve a sellar sola con el texto nuevo; el sello anterior queda en la versión guardada */
    A.touchPd(pid); A.closeModal(); A.refresh(); A.toast('Nota editada. La versión anterior queda guardada.');
  };
  A.acts.evHist = el => { const n = byId(el.getAttribute('data-id')); if (!n || !(n.ed || []).length) return; S.modal = { type: 'evHist', id: n.id }; A.renderModal(); };
  MF.evHist = m => {
    const n = byId(m.id); if (!n) return A.modalShell('Versiones', '<p>La nota ya no está.</p>', '<button class="btn primary" data-act="closeModal">Listo</button>');
    const fmt = t => { const d = new Date(t); return isNaN(d) ? '' : A.fmtDMY(t.slice(0, 10)) + ' ' + d.toTimeString().slice(0, 5); };
    const vers = (n.ed || []).map((v, i) => '<div class="ev-ver"><b>Versión ' + (i + 1) + (i === 0 ? ' (original)' : '') + '</b><small> · reemplazada el ' + esc(fmt(v.at)) + (v.by ? ' por ' + esc(v.by) : '') + '</small><blockquote class="ev-q-box">' + esc(v.text) + '</blockquote></div>').join('');
    return A.modalShell('Versiones de la nota', vers + '<div class="ev-ver"><b>Versión actual</b><blockquote class="ev-q-box">' + esc(n.text) + '</blockquote></div>', '<button class="btn primary" data-act="closeModal">Cerrar</button>');
  };

  /* botones y etiqueta en cada nota de la lista (se agregan al dibujar la ficha) */
  function paint() {
    const pid = S.fichaPid; if (!pid || S.tab !== 'ficha' || !A.S.pd || !A.S.pd[pid]) return; const pd = A.S.pd[pid];
    document.querySelectorAll('#view-ficha .ev-n').forEach(li => {
      if (li.querySelector('.ev-edbtn,.ev-edtag')) return; const b = li.querySelector('.ev-acts [data-id]'); if (!b) return;
      const n = (pd.notes || []).filter(x => x.id === b.getAttribute('data-id'))[0]; if (!n) return;
      const meta = li.querySelector('.meta'), acts = li.querySelector('.ev-acts');
      if ((n.ed || []).length && meta) meta.insertAdjacentHTML('beforeend', '<span class="ev-tag ev-edtag">editada</span>');
      if (acts && (n.ed || []).length) acts.insertAdjacentHTML('afterbegin', '<button class="lnk ev-edbtn" data-act="evHist" data-id="' + esc(n.id) + '">Ver versiones</button>');
      if (acts && canEdit(n) && !carga()) acts.insertAdjacentHTML('afterbegin', '<button class="lnk ev-edbtn" data-act="evEdit" data-id="' + esc(n.id) + '">Editar</button>');
    });
  }
  const arPrev = A.afterRefresh; A.afterRefresh = function () { const r = arPrev ? arPrev.apply(this, arguments) : undefined; setTimeout(paint, 30); return r; };
  (A.evPainted = A.evPainted || []).push(paint);
  const host = $('#view-ficha'); if (host && window.MutationObserver) new MutationObserver(() => { clearTimeout(paint.t); paint.t = setTimeout(paint, 40); }).observe(host, { childList: true, subtree: true });

  /* en el PDF de la historia, las editadas llevan una marca */
  const pdfPrev = A.acts.pdfHC;
  if (pdfPrev) A.acts.pdfHC = function (el) {
    const pid = (el && el.getAttribute && el.getAttribute('data-pid')) || S.fichaPid, pd = A.pd(pid), orig = pd.notes;
    pd.notes = (orig || []).map(n => ((n.ed || []).length ? Object.assign({}, n, { text: n.text + ' [editada el ' + A.fmtDMY((n.editedAt || '').slice(0, 10)) + ']' }) : n));
    try { return pdfPrev.apply(this, arguments); } finally { pd.notes = orig; }
  };
  const css = document.createElement('style'); css.id = 'ovApp200';
  css.textContent = '.ev-edtag{background:var(--accent-soft);color:var(--accent-ink)}.ev-ver{margin:0 0 12px}.ev-ver small{color:var(--ink-2)}';
  document.head.appendChild(css);
})();
