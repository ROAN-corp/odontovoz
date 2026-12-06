/* ===== 1.89: Endodoncia en varias sesiones con honorarios: total del tratamiento dividido en sesiones, cobro de cada una (va a la caja y a la cuenta del paciente) y las sesiones se arman solas desde lo que escribís en la evolución ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, esc = A.esc, $ = q => document.querySelector(q);
  if (!A.render || !A.render.endoTab || !A.acts.enSesAdd) return;
  const money = n => A.money(n), dmy = d => (A.fmtDMY ? A.fmtDMY(d) : d), today = () => A.today();
  const list = pid => { const pd = A.pd(pid); return pd.endo || (pd.endo = []); };
  const byId = (pid, id) => list(pid).filter(x => x.id === id)[0];
  const pnum = pid => String(pid).replace(/\D/g, '') || '0';
  const who = () => { try { const m = A.memberNow && A.memberNow(); if (m && m.name) return m.name; } catch (e) { /* nada */ } return (A.CFG && A.CFG.ownerName) || (S.setup && S.setup.doctor) || ''; };
  const paid = x => (x.sessions || []).reduce((s, e) => s + (+e.amt || 0), 0);
  const METH = () => (A.METHODS || ['Efectivo', 'Transferencia']).filter(m => !/obra social/i.test(m));
  const sesNo = (x, s) => (x.sessions || []).slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).findIndex(e => e.id === s.id) + 1;

  /* ---------- el cobro de una sesión: queda como cargo + pago (caja y cuenta del paciente) ---------- */
  function charge(pid, x, s, amt, method) {
    const pd = A.pd(pid), pro = (A.PAT(pid) || {}).pro, tag = 'Endodoncia pieza ' + x.tooth + ' · sesión ' + sesNo(x, s) + (x.nses ? ' de ' + x.nses : '');
    const cg = { id: A.uid(), date: s.date, type: 'cargo', amount: amt, price: amt, desc: tag, pro, cob: 'rcp', cobOk: 'pagado', cobDone: new Date().toISOString(), cobDoneBy: who(), endoId: x.id, sesId: s.id };
    const pg = { id: A.uid(), date: s.date, type: 'pago', amount: amt, desc: 'Cobro · ' + tag, method: method || 'Efectivo', pro, rcp: 'R-' + pnum(pid) + '-' + (pd.rcpSeq = (pd.rcpSeq || 0) + 1), by: who(), pcIds: [cg.id], endoId: x.id, sesId: s.id };
    cg.pagoId = pg.id;
    try { const sede = A.empSede && A.empSede(); if (sede) { cg.loc = sede; pg.loc = sede; } } catch (e) { /* nada */ }
    pd.ledger.push(cg, pg); pd.ledger.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    s.amt = amt; s.meth = pg.method; s.cargo = cg.id; s.pago = pg.id; s.rcp = pg.rcp;
    if (A.empAudit) A.empAudit('Cobró ' + money(amt) + ' de endodoncia a ' + ((A.PAT(pid) || {}).name || '') + '.');
  }

  /* ---------- pantalla: honorarios arriba de las sesiones, importe en cada sesión ---------- */
  const tab0 = A.render.endoTab;
  A.render.endoTab = pid => {
    let h = tab0(pid);
    list(pid).forEach(x => {
      const id = esc(x.id), p = paid(x), fee = +x.fee || 0, n = +x.nses || 0, left = Math.max(0, fee - p);
      const box = '<div class="en-fee"><h4 class="im-sub">Honorarios del tratamiento</h4><div class="im-ctlform"><input id="efF_' + id + '" inputmode="decimal" placeholder="Total del tratamiento $" value="' + esc(A.moneyIn(fee)) + '" aria-label="Total del tratamiento"><input id="efN_' + id + '" inputmode="numeric" placeholder="En cuántas sesiones" value="' + (n || '') + '" aria-label="Cantidad de sesiones"><button class="btn small" data-act="enFeeSave" data-id="' + id + '">Guardar</button></div>' +
        (fee ? '<div class="en-bar"><div style="width:' + Math.min(100, Math.round(p * 100 / fee)) + '%"></div></div><div class="hint" style="margin:2px 0 6px">Cobrado <b>' + money(p) + '</b> de <b>' + money(fee) + '</b> · ' + (left ? 'falta <b>' + money(left) + '</b>' : 'cobrado completo') + (n ? ' · ' + (x.sessions || []).filter(s => s.amt).length + ' de ' + n + ' pagos' : '') + '</div>' : '<div class="hint" style="margin:2px 0 6px">Poné el total y en cuántas sesiones lo dividís: cada sesión se cobra por separado y queda en la caja.</div>') + '</div>';
      const a = h.indexOf('data-id="' + x.id + '"'); if (a < 0) return;
      const b = h.indexOf('<h4 class="im-sub">Sesiones', a); if (b < 0) return;
      h = h.slice(0, b) + box + h.slice(b);
      (x.sessions || []).forEach(s => {
        const k = '<button class="lnk" data-act="enSesDel" data-id="' + x.id + '" data-c="' + s.id + '">';
        const extra = s.amt ? ' · <b>cobrado ' + money(s.amt) + '</b> (' + esc(s.meth || '') + ')' : ' · <button class="lnk" data-act="enPayOpen" data-id="' + id + '" data-c="' + esc(s.id) + '">cobrar esta sesión</button>';
        const i = h.indexOf(k, a); if (i > 0) h = h.slice(0, i) + extra + h.slice(i);
      });
      const f = '<button class="btn small primary" data-act="enSesAdd" data-id="' + x.id + '">', j = h.indexOf(f, a);
      if (j > 0) h = h.slice(0, j) + '<input id="esM_' + id + '" inputmode="decimal" placeholder="Cobrado hoy $ (opcional)" aria-label="Cobrado en esta sesión"><select id="esP_' + id + '" aria-label="Medio de pago">' + METH().map(m => '<option>' + esc(m) + '</option>').join('') + '</select>' + h.slice(j);
    });
    return h;
  };

  A.acts.enFeeSave = el => {
    const pid = S.fichaPid, x = byId(pid, el.getAttribute('data-id')); if (!x) return;
    x.fee = A.parseMoney(($('#efF_' + x.id) || {}).value) || 0; x.nses = parseInt(($('#efN_' + x.id) || {}).value, 10) || 0;
    A.touchPd(pid); A.refresh(); A.toast('Honorarios guardados.');
  };
  const wasSes = A.acts.enSesAdd;
  A.acts.enSesAdd = function (el) {
    const pid = S.fichaPid, x = byId(pid, el.getAttribute('data-id')); if (!x) return wasSes.apply(this, arguments);
    const amt = A.parseMoney(($('#esM_' + x.id) || {}).value) || 0, meth = ($('#esP_' + x.id) || {}).value || 'Efectivo', before = (x.sessions || []).map(s => s.id);
    const r = wasSes.apply(this, arguments);
    const s = (x.sessions || []).filter(e => before.indexOf(e.id) < 0)[0];
    if (s && amt > 0) { charge(pid, x, s, amt, meth); A.touchPd(pid); A.refresh(); }
    return r;
  };
  const wasDel = A.acts.enSesDel;
  A.acts.enSesDel = function (el) {
    const x = byId(S.fichaPid, el.getAttribute('data-id')), s = x && (x.sessions || []).filter(e => e.id === el.getAttribute('data-c'))[0];
    if (s && s.amt) { A.toast('Esa sesión ya tiene un cobro. Anulalo desde la cuenta del paciente y después quitala.'); return; }
    return wasDel.apply(this, arguments);
  };

  /* cobrar una sesión que ya estaba cargada (por ejemplo la que se armó sola desde la evolución) */
  A.acts.enPayOpen = el => {
    const pid = S.fichaPid, x = byId(pid, el.getAttribute('data-id')); if (!x) return;
    const done = (x.sessions || []).filter(s => s.amt).length, n = +x.nses || 0, left = Math.max(0, (+x.fee || 0) - paid(x)), rest = n ? Math.max(1, n - done) : 1;
    S.modal = { type: 'enPay', pid, id: x.id, sid: el.getAttribute('data-c'), sug: left ? Math.round(left / rest) : 0 }; A.renderModal();
  };
  MF.enPay = m => {
    const x = byId(m.pid, m.id); if (!x) return '';
    return A.modalShell('Cobrar la sesión', '<p class="hint" style="margin-top:0">Endodoncia pieza ' + esc(x.tooth) + (x.fee ? ' · total ' + money(x.fee) + ', cobrado ' + money(paid(x)) : '') + '</p><div class="field"><label for="epA">Importe $</label><input id="epA" inputmode="decimal" value="' + esc(A.moneyIn(m.sug)) + '"></div><div class="field"><label for="epM">Medio de pago</label><select id="epM">' + METH().map(t => '<option>' + esc(t) + '</option>').join('') + '</select></div><div id="epMsg" class="hint bad"></div>',
      '<button class="btn" data-act="closeModal">Cancelar</button><button class="btn primary" data-act="enPayGo">Cobrar</button>');
  };
  A.acts.enPayGo = () => {
    const m = S.modal, x = byId(m.pid, m.id), s = x && (x.sessions || []).filter(e => e.id === m.sid)[0], amt = A.parseMoney(($('#epA') || {}).value) || 0;
    if (!s || s.amt) { S.modal = null; A.renderModal(); return; }
    if (amt <= 0) { $('#epMsg').textContent = 'Escribí cuánto pagó.'; return; }
    charge(m.pid, x, s, amt, ($('#epM') || {}).value); S.modal = null; A.renderModal(); A.touchPd(m.pid); A.refresh(); A.toast('Cobrado ' + money(amt) + '. Quedó en la caja.');
  };

  /* ---------- la evolución arma sola la sesión (y el tratamiento si no existe) ---------- */
  const KEY = /endodonc|tratamiento de conducto|conductometr|instrument|cono maestro|apertura cameral|pulpectom|biopulpectom|obtur|selle|sellé/i;
  const WHAT = [[/apertura/i, 'Apertura y exploración'], [/conductometr|longitud de trabajo/i, 'Conductometría'], [/instrument|preparaci[oó]n biomec/i, 'Instrumentación'], [/medicaci|hidr[oó]xido de calcio|pasta antibi/i, 'Medicación intraconducto'], [/obtur|sell[eé]\b|cono maestro/i, 'Obturación'], [/restaur|provisori/i, 'Restauración'], [/retratamiento/i, 'Retratamiento'], [/urgencia|dolor agudo/i, 'Urgencia (dolor)']];
  const NEXT = /(pr[oó]xima|siguiente)\s+(sesi[oó]n|turno|cita|vez)[^.\n;]*[.\n;]?/ig;
  const isOwn = t => /^(Endodoncia pieza|Control de endodoncia|Se inicia tratamiento de conducto)/i.test(t);
  function fromNote(pid, n) {
    const text = String(n.text || ''); if (!KEY.test(text) || isOwn(text)) return false;
    const done = text.replace(NEXT, ' '), teeth = (done.match(/\b[1-8][1-8]\b/g) || []).filter(t => A.P && A.P.validTooth && A.P.validTooth(parseInt(t, 10)));
    if (!teeth.length) return false;
    const L = list(pid), t = teeth[0]; let x = L.filter(e => e.tooth === t && e.status !== 'fin')[0], isNew = false;
    const starts = /(inicio|inici[eé]|comienzo|empiezo|empec[eé]|apertura)/i.test(done);
    if (!x) { if (!starts) return false; x = { id: A.uid(), tooth: t, start: n.date || today(), status: 'act', canals: [], sessions: [], ctls: [], auto: 1 }; L.push(x); isNew = true; }
    if ((x.sessions || []).some(s => s.noteId === n.id)) return false;
    const what = WHAT.filter(w => w[0].test(done)).map(w => w[1]); if (!what.length && !isNew) return false;
    const nx = (text.match(NEXT) || []).map(s => s.trim().replace(/[.;]$/, '')).join(' · ');
    const s = { id: A.uid(), date: n.date || today(), what, note: (nx ? 'Queda: ' + nx.replace(/^(pr[oó]xima|siguiente)\s+(sesi[oó]n|turno|cita|vez)\s*:?\s*/i, '') : ''), noteId: n.id, auto: 1 };
    (x.sessions = x.sessions || []).push(s); x.sessions.sort((a, b) => (a.date < b.date ? -1 : 1));
    if (what.indexOf('Obturación') >= 0 && !x.obtDate) { x.obtDate = s.date; }
    n.endoOk = x.id;
    if (A.toast) A.toast((isNew ? 'Se armó el tratamiento de conducto de la pieza ' + t + ' y ' : 'Quedó ') + 'la sesión ' + sesNo(x, s) + '. Cobrala desde la solapa Endodoncia.');
    return true;
  }
  const touch0 = A.touchPd; let busy = false;
  A.touchPd = function (pid) {
    if (!busy) { busy = true; try { const pd = A.pd(pid), lim = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10); (pd && pd.notes || []).filter(n => n && !n.endoOk && !n.mvd && !n.anula && !n.voided && n.date >= lim && n.text).forEach(n => { if (fromNote(pid, n)) { /* marcada */ } }); } catch (e) { /* nada */ } busy = false; }
    return touch0.apply(this, arguments);
  };


  /* ---------- que la pantalla se quede donde estaba al agregar o guardar algo en una tarjeta ---------- */
  const scroller = e => { for (let n = e; n && n !== document.body; n = n.parentElement) { const cs = getComputedStyle(n); if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 2) return n; } return document.scrollingElement || document.documentElement; };
  const keepPos = (name, idOf) => {
    const f = A.acts[name]; if (!f) return;
    A.acts[name] = function (el) {
      const id = idOf(el), card = () => document.querySelector('.im-card[data-id="' + id + '"]') || document.querySelector('[data-id="' + id + '"]');
      const c0 = card(), sc = scroller(c0 || el), top0 = c0 ? c0.getBoundingClientRect().top : null, y0 = sc.scrollTop;
      const r = f.apply(this, arguments);
      const back = () => { const c = card(), s2 = c ? scroller(c) : sc; if (c && top0 !== null) s2.scrollTop += c.getBoundingClientRect().top - top0; else s2.scrollTop = y0; };
      back(); requestAnimationFrame(() => { back(); setTimeout(back, 120); });
      return r;
    };
  };
  ['enSesAdd', 'enSesDel', 'enCanalAdd', 'enCanalDel', 'enCtlAdd', 'enCtlDel', 'enFeeSave'].forEach(n => keepPos(n, el => el.getAttribute('data-id')));
  keepPos('enPayGo', () => (S.modal && S.modal.id) || '');

  const css = document.createElement('style'); css.id = 'ovApp173';
  css.textContent = '.en-bar{height:8px;border-radius:6px;background:var(--surface-2);border:1px solid var(--line);overflow:hidden;margin:6px 0 2px}.en-bar>div{height:100%;background:var(--ok)}';
  document.head.appendChild(css);
})();
