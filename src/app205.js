/* ===== 1.146.0: la cuenta del paciente cierra bien: la seña se descuenta sola al cobrar, los movimientos se corrigen con registro, anular no deja plata fantasma y las ventanas no saltan arriba ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns;
  if (!A || !MF || !A.saldo) return;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const money = n => A.money(n || 0);
  const r2 = n => Math.round((+n || 0) * 100) / 100;
  const who = () => { try { return (A.actor && A.actor().who) || ''; } catch (e) { return ''; } };
  const pnum = pid => String(pid).replace(/\D/g, '') || '0';
  const ledgerOf = pid => { const pd = A.pd(pid); return pd && pd.ledger ? pd.ledger : []; };
  const signed = e => (e.type === 'pago' ? -e.amount : +e.amount || 0);
  const linked = (led, id) => led.filter(x => x.type === 'ajuste' && x.adjFor === id && !x.voided && !x.anula);
  const sortLed = pd => pd.ledger.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const balTxt = v => { v = r2(v); return v > 0 ? 'queda debiendo <b>' + money(v) + '</b>' : v < 0 ? 'queda a favor del paciente <b>' + money(-v) + '</b>' : 'queda <b>al día</b>'; };

  /* =====================================================================
     1. AJUSTES HUÉRFANOS: si se anula una práctica, lo que colgaba de ella (cubierto, bonificado, recargo) también
     ===================================================================== */
  const heal = pid => {
    const pd = A.S.pd && A.S.pd[pid]; if (!pd || !Array.isArray(pd.ledger)) return 0;
    const dead = {}, gone = {}; let n = 0;
    pd.ledger.forEach(e => { if (e.corr && !e.anula) gone[e.corr] = 1; });
    /* lo que ya fue reemplazado por una corrección nunca cuenta dos veces (aunque el servidor lo devuelva como estaba) */
    pd.ledger.forEach(e => { if (gone[e.id] && !e.voided) { e.voided = true; e.voidedAt = A.today(); e.voidWhy = e.voidWhy || 'Corregido'; n++; } if (e.voided && e.type === 'cargo' && !e.anula) dead[e.id] = 1; });
    pd.ledger.forEach(e => {
      if (e.type !== 'ajuste' || e.voided || e.anula) return;
      if (e.adjFor ? !dead[e.adjFor] : !(e.adj && e.pcIds && e.pcIds.length && e.pcIds.every(i => dead[i]))) return;
      e.voided = true; e.voidedAt = A.today(); e.voidWhy = 'Se anuló la práctica de la que dependía'; n++;
    });
    return n;
  };
  const tp = A.touchPd;
  A.touchPd = function (pid) { try { heal(pid); } catch (e) { /* nada */ } return tp.apply(this, arguments); };
  /* lo que ya quedó mal de antes se arregla solo */
  let swept = 0;
  const sweep = () => { if (Date.now() - swept < 60000) return; swept = Date.now(); try { (A.PATS || []).forEach(p => { if (heal(p.id)) A.touchPd(p.id); }); } catch (e) { /* nada */ } };
  const ar = A.afterRefresh;
  A.afterRefresh = function () { const r = ar ? ar.apply(this, arguments) : undefined; sweep(); return r; };
  setTimeout(sweep, 4000);
  A.healLedger = heal;

  /* =====================================================================
     2. AL COBRAR, LO QUE YA HABÍA PAGADO (seña, adelanto) SE DESCUENTA SOLO
     ===================================================================== */
  /* saldo de la cuenta sin contar las prácticas que se están cobrando (negativo = tiene plata a favor) */
  const otherBal = (pid, ids) => {
    const set = {}; ids.forEach(i => { set[i] = 1; });
    return r2(ledgerOf(pid).reduce((s, e) => (e.voided || set[e.id] || (e.adjFor && set[e.adjFor]) ? s : s + signed(e)), 0));
  };
  const itemsNow = m => {
    const led = ledgerOf(m.pid);
    let t = (m.add || []).reduce((s, a) => s + (a.amt || 0), 0);
    (m.ids || []).forEach(id => {
      const e = led.filter(x => x.id === id)[0]; if (!e || e.voided) return;
      const x = (m.ed || {})[id];
      t += (x ? (x.off ? 0 : x.amt) : e.amount) + linked(led, id).reduce((s, a) => s + a.amount, 0);
    });
    return r2(Math.max(0, t));
  };
  const pcPrev = MF.pcPay;
  if (pcPrev) MF.pcPay = function (m) {
    if ((m.ids || []).length) {
      heal(m.pid);
      const gross = itemsNow(m), other = otherBal(m.pid, m.ids), have = Math.max(0, r2(-other));
      const fav = m.noFav ? 0 : Math.min(gross, have), net = r2(gross - fav);
      m.prev = Math.max(0, other);
      if (m.tot !== net) {
        m.tot = net; const want = r2(net + (m.addPrev ? m.prev : 0));
        if (m.split) { m.a2 = Math.min(m.a2, want); m.a1 = r2(want - m.a2); } else m.a1 = want;
      }
      m.gross = gross; m.favHave = have; m.favUse = fav;
    }
    let h = pcPrev.apply(this, arguments);
    if (!m.favHave || !(m.ids || []).length) return h;
    const fav = m.favUse || 0, rest = r2(m.favHave - fav), full = fav > 0 && !(m.tot > 0);
    const box = '<div class="cf-fav">' + (fav ? '<div class="cf-r"><span>Prácticas</span><b>' + money(m.gross) + '</b></div><div class="cf-r"><span>Ya había pagado (seña o a favor)</span><b>−' + money(fav) + '</b></div>' : '<div class="cf-r"><span>Tiene a favor</span><b>' + money(m.favHave) + '</b></div>') +
      '<label class="chk"><input type="checkbox" data-chg="cfFav"' + (m.noFav ? '' : ' checked') + '> <span>Descontar lo que ya pagó</span></label>' + (fav && rest > 0 ? '<small>Después le quedan ' + money(rest) + ' a favor.</small>' : '') + '</div>';
    h = h.replace('<div class="po-tot">', box + '<div class="po-tot">');
    if (full) h = h.replace('Hoy no paga nada. Tocá «Listo» y queda registrado.', 'Se paga con lo que ya había dejado. Tocá «Listo».').replace('Listo, no paga nada<', 'Listo, usar lo que dejó<');
    return h;
  };
  A.chg.cfFav = el => { const m = S.modal; if (!m || m.type !== 'pcPay') return; A.$$('[data-in="ppAmt"]').forEach(i => { m[i.getAttribute('data-k')] = A.parseMoney(String(i.value)) || 0; }); m.noFav = !el.checked; A.renderModal(); };
  const goPrev = A.acts.ppGo;
  if (goPrev) A.acts.ppGo = function () {
    const m = S.modal;
    if (!m || m.type !== 'pcPay' || !(m.favUse > 0)) return goPrev.apply(this, arguments);
    const pid = m.pid, pd = A.pd(pid), ids = (m.ids || []).slice(), fav = m.favUse, full = !(r2(m.tot + (m.addPrev ? m.prev : 0)) > 0), before = {};
    pd.ledger.forEach(e => { before[e.id] = 1; });
    if (full) m.pl = null;   /* sin plata que entre: no hay medios de pago que controlar */
    const r = goPrev.apply(this, arguments);
    if (S.modal && S.modal.type === 'pcPay') return r;   /* faltaba algo (motivo de una corrección, importe) */
    const nm = (A.PAT(pid) || {}).name || '';
    if (full) pd.ledger.forEach(e => {
      if (ids.indexOf(e.id) >= 0 && (e.cobOk === 'os' || e.cobOk === 'bonif') && r2(e.amount + linked(pd.ledger, e.id).reduce((s, a) => s + a.amount, 0)) > 0) e.cobOk = 'pagado';
    });
    else pd.ledger.forEach(e => { if (!before[e.id] && e.type === 'pago') e.desc += ' · se descontaron ' + money(fav) + ' que ya había pagado'; });
    A.touchPd(pid); A.save();
    if (A.alog) try { A.alog(pid, 'ajuste', 'Se usaron ' + money(fav) + ' que tenía a favor'); } catch (e) { /* nada */ }
    if (full) { if (A.empAudit) A.empAudit(who() + ' saldó las prácticas de ' + nm + ' con ' + money(fav) + ' que tenía a favor.'); A.toast('Listo: se pagó con ' + money(fav) + ' que ya había dejado.'); }
    A.refresh(); if (A.renderPanel) A.renderPanel();
    return r;
  };
  /* «cobrar antes de atender»: que la secretaría vea que ya tiene plata dejada */
  const preCob = MF.preCob;
  if (preCob) MF.preCob = function (m) {
    let h = preCob.apply(this, arguments); const sal = A.saldo(m.pid);
    if (sal < 0) h = h.replace(/(<div class="m-body">)/, '$1<div class="hint warn cf-hint">Ojo: ya tiene <b>' + money(-sal) + '</b> a favor. Descontalo antes de volver a cobrarle.</div>');
    return h;
  };

  /* =====================================================================
     3. «REGISTRAR COBRO» Y «AGREGAR CARGO»: se ve cómo va a quedar la cuenta antes de guardar
     ===================================================================== */
  const paintPrev = () => {
    const m = S.modal, o = $('#cfPrev'); if (!m || !o) return;
    const amt = A.parseMoney(($('#mvAmt') || {}).value) || 0, sal = A.saldo(m.pid), k = ($('#mvKind') || {}).value || '';
    if (!(amt > 0)) { o.innerHTML = ''; return; }
    if (m.type === 'cargo') { o.innerHTML = 'La cuenta ' + balTxt(sal + amt) + (sal < 0 ? ' (usa ' + money(Math.min(amt, -sal)) + ' de lo que tenía a favor)' : '') + '.'; return; }
    if (k === 'consulta' || k === 'otro') { o.innerHTML = 'Se carga y se cobra en el momento: la cuenta ' + balTxt(sal) + '.' + (sal < 0 ? ' <b>Si se paga con lo que tenía a favor, no lo cobres acá</b>: usá «Agregar cargo».' : ''); return; }
    o.innerHTML = 'La cuenta ' + balTxt(sal - amt) + '.';
  };
  ['cobro', 'cargo'].forEach(t => {
    const f = MF[t]; if (!f) return;
    MF[t] = function () { const h = f.apply(this, arguments); return typeof h === 'string' ? h.replace('<div id="mvMsg"', '<div id="cfPrev" class="hint cf-prev"></div><div id="mvMsg"') : h; };
    A.modalAfter = A.modalAfter || {};
    const af = A.modalAfter[t];
    A.modalAfter[t] = function () { if (af) af.apply(this, arguments); paintPrev(); };
  });
  ['input', 'change'].forEach(ev => document.addEventListener(ev, e => { const id = e.target && e.target.id; if (id === 'mvAmt' || id === 'mvKind') setTimeout(paintPrev, 0); }, true));

  /* =====================================================================
     4. CORREGIR UN MOVIMIENTO (lo viejo queda tachado, lo nuevo dice quién, cuándo y por qué)
     ===================================================================== */
  const canFix = () => !(A.isMember && A.isMember() && A.mbRole && A.mbRole() === 'asistente');
  const METH = () => (A.METHODS || ['Efectivo', 'Transferencia', 'Débito', 'Crédito', 'Mercado Pago']).filter(x => !/obra social/i.test(x));
  const MODES = { cos: 'Coseguro', dif: 'Diferencial', none: 'Cubierto 100% por la obra social', part: 'Todo particular', free: 'No se le cobra', '': 'Se cobra' };
  const hasOs = e => !!(e.os || e.osWas || e.cop);
  const effOf = (led, e) => r2(e.amount + linked(led, e.id).reduce((s, a) => s + a.amount, 0));
  const modeOf = (led, e) => {
    const L = linked(led, e.id), last = L.filter(a => a.cop != null || a.free).pop();
    if (last) return last.free ? 'free' : last.cop;
    if (e.free) return 'free';
    if (!effOf(led, e)) return hasOs(e) ? 'none' : 'free';
    return e.cop || (e.os ? 'cos' : '');
  };
  A.acts.lfOpen = el => {
    if (!canFix()) return A.toast('Tu usuario no puede corregir cobros.');
    const pid = S.fichaPid, led = ledgerOf(pid); let e = led.filter(x => x.id === el.getAttribute('data-id'))[0]; if (!e || e.voided) return;
    if (e.type === 'ajuste' && e.adjFor) { const c = led.filter(x => x.id === e.adjFor && !x.voided)[0]; if (c) e = c; }
    const amt = e.type === 'cargo' ? effOf(led, e) : Math.abs(e.amount);
    S.modal = { type: 'ledFix', pid, id: e.id, kind: e.type, amt: A.moneyIn(amt), desc: e.desc || '', meth: e.method || 'Efectivo', date: e.date, mode: e.type === 'cargo' ? modeOf(led, e) : '', sign: e.amount < 0 ? -1 : 1, why: '', paid: false, payMeth: 'Efectivo' };
    S.modal.mode0 = S.modal.mode; S.modal.amt0 = S.modal.amt; A.renderModal();
  };
  const entry = m => ledgerOf(m.pid).filter(x => x.id === m.id)[0];
  const afterBal = m => {
    const e = entry(m), v = A.parseMoney(m.amt) || 0, sal = A.saldo(m.pid);
    if (m.kind === 'pago') return sal + e.amount - v;
    if (m.kind === 'ajuste') return sal - e.amount + m.sign * v;
    return sal - effOf(ledgerOf(m.pid), e) + v - (m.paid ? v : 0);
  };
  const paintFix = () => {
    const m = S.modal; if (!m || m.type !== 'ledFix') return;
    const o = $('#lfPrev'); if (o) o.innerHTML = 'Con este cambio la cuenta ' + balTxt(afterBal(m)) + '.';
    const p = $('#lfPaidAmt'); if (p) p.textContent = money(A.parseMoney(m.amt) || 0);
  };
  const methSel = (k, v, label) => '<div class="field"><label for="lf_' + k + '">' + label + '</label><select id="lf_' + k + '" data-chg="lfF" data-k="' + k + '">' + (METH().indexOf(v) < 0 && v ? '<option selected>' + esc(v) + '</option>' : '') + METH().map(x => '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></div>';
  const field = (k, v, label, extra) => '<div class="field"><label for="lf_' + k + '">' + label + '</label><input id="lf_' + k + '" data-in="lfF" data-k="' + k + '" value="' + esc(v) + '"' + (extra || '') + '></div>';
  MF.ledFix = m => {
    const e = entry(m); if (!e) return '';
    const nm = (A.PAT(m.pid) || {}).name || '', what = m.kind === 'pago' ? 'cobro' : m.kind === 'cargo' ? 'práctica' : 'ajuste';
    let b = '<p class="po-who"><b>' + esc(nm) + '</b> · ' + A.fmtDMY(e.date) + '</p>';
    if (m.kind === 'cargo') {
      const opts = hasOs(e) ? ['cos', 'dif', 'none', 'part', 'free'] : ['', 'free'];
      b += '<div class="field"><label for="lf_mode">¿Cómo se cobra?</label><select id="lf_mode" data-chg="lfMode">' + opts.map(k => '<option value="' + k + '"' + (k === m.mode ? ' selected' : '') + '>' + MODES[k] + '</option>').join('') + '</select></div>';
    }
    b += field('amt', m.amt, m.kind === 'cargo' ? 'Lo que paga el paciente ($)' : 'Importe ($)', ' inputmode="decimal"');
    if (m.kind === 'pago') b += '<div class="row2">' + methSel('meth', m.meth, 'Medio de pago') + '<div class="field"><label for="lf_date">Fecha</label><input id="lf_date" type="date" data-chg="lfF" data-k="date" value="' + esc(m.date) + '"></div></div>';
    b += field('desc', m.desc, 'Concepto');
    if (m.kind === 'cargo') b += '<label class="chk"><input type="checkbox" data-chg="lfPaid"' + (m.paid ? ' checked' : '') + '> <span>Ya lo pagó y no quedó anotado: anotar el cobro de <b id="lfPaidAmt">' + money(A.parseMoney(m.amt) || 0) + '</b></span></label>' + (m.paid ? methSel('payMeth', m.payMeth, '¿Con qué pagó?') : '');
    b += field('why', m.why, '¿Por qué lo corregís? (queda anotado)', ' placeholder="Ej.: se marcó cubierto y pagó coseguro"');
    b += '<div class="hint" id="lfPrev">Con este cambio la cuenta ' + balTxt(afterBal(m)) + '.</div><div class="hint bad" id="lfMsg"></div>';
    return A.modalShell('Corregir ' + what, b, '<button class="btn ghost" data-act="lfVoid">Anular este movimiento</button><button class="btn" data-act="closeModal">Cancelar</button><button class="btn primary" data-act="lfSave">Guardar corrección</button>');
  };
  A.ins.lfF = el => { const m = S.modal; if (!m || m.type !== 'ledFix') return; m[el.getAttribute('data-k')] = el.value; paintFix(); };
  A.chg.lfF = A.ins.lfF;
  A.chg.lfMode = el => {
    const m = S.modal; if (!m || m.type !== 'ledFix') return; const e = entry(m); m.mode = el.value;
    let v = m.mode === m.mode0 ? A.parseMoney(m.amt0) || 0 : null;
    if (v == null) { if (m.mode === 'none' || m.mode === 'free') v = 0; else if (A.rcpAutoAmt) v = A.rcpAutoAmt(Object.assign({}, e, e.osWas || {}), m.mode); }
    if (v == null || (!v && m.mode !== 'none' && m.mode !== 'free')) v = e.amount || +e.price || 0;
    m.amt = A.moneyIn(v) || '0'; A.renderModal();
  };
  A.chg.lfPaid = el => { const m = S.modal; if (!m || m.type !== 'ledFix') return; m.paid = el.checked; A.renderModal(); };
  A.acts.lfVoid = () => { const m = S.modal; if (!m || m.type !== 'ledFix') return; const id = m.id; S.fichaPid = m.pid; S.modal = null; A.renderModal(); A.acts.ledVoid({ getAttribute: k => (k === 'data-id' ? id : null), dataset: { id } }); };

  A.acts.lfSave = () => {
    const m = S.modal; if (!m || m.type !== 'ledFix') return;
    const err = t => { const o = $('#lfMsg'); if (o) o.textContent = t; };
    const pid = m.pid, pd = A.pd(pid), old = entry(m); if (!old || old.voided) return err('Ese movimiento ya cambió: cerrá y volvé a abrir la cuenta.');
    const amt = A.parseMoney(m.amt), why = String(m.why || '').trim(), desc = String(m.desc || '').trim() || old.desc;
    const zero = m.kind === 'cargo' && (m.mode === 'none' || m.mode === 'free');
    if (!(amt >= 0) || (!(amt > 0) && !zero)) return err(m.kind === 'cargo' ? 'Poné lo que paga, o elegí que no se le cobra.' : 'Ingresá un importe mayor a cero.');
    if (!why) return err('Contá por qué lo corregís.');
    const at = new Date().toISOString(), by = who(), date = m.kind === 'pago' ? (m.date || old.date) : old.date;
    const same = desc === old.desc && date === old.date && (m.kind !== 'pago' || m.meth === (old.method || 'Efectivo')) && m.mode === m.mode0 && r2(amt) === r2(A.parseMoney(m.amt0) || 0);
    if (same && !m.paid) return err('No cambiaste nada.');
    const n = Object.assign({}, old, { id: A.uid(), desc, corr: old.id, why, by, at });
    const mark = x => { x.voided = true; x.voidedAt = A.today(); x.voidWhy = 'Corregido: ' + why; x.voidBy = by; x.voidAt = at; };
    if (m.kind === 'pago') {
      Object.assign(n, { amount: r2(amt), method: m.meth, date, rcp: 'R-' + pnum(pid) + '-' + (++pd.rcpSeq) });
      delete n.docId;
      if (n.method !== old.method) { delete n.cuotas; delete n.rec; delete n.recPct; }
    } else if (m.kind === 'ajuste') n.amount = r2(m.sign * amt);
    else {
      n.amount = r2(amt);
      if (hasOs(old)) {
        n.cop = m.mode || undefined;
        if (m.mode === 'part' && old.os) { n.osWas = { os: old.os, osCov: old.osCov, osCos: old.osCos }; delete n.os; delete n.osCov; delete n.osCos; }
        else if (m.mode !== 'part' && !old.os && old.osWas) { Object.assign(n, old.osWas); delete n.osWas; }
      }
      if (m.mode === 'free') { n.free = 1; n.freeWhy = why; } else { delete n.free; delete n.freeWhy; }
      if (n.cob && (n.cobOk === 'os' || n.cobOk === 'bonif' || n.cobOk === 'quitado') && n.amount > 0) n.cobOk = 'corregido';
      linked(pd.ledger, old.id).forEach(mark);
    }
    mark(old); pd.ledger.push(n);
    /* lo que apuntaba al movimiento viejo pasa al nuevo */
    const swap = L => { const i = L ? L.indexOf(old.id) : -1; if (i >= 0) L[i] = n.id; };
    pd.ledger.forEach(x => { if (x.voided) return; if (x.pagoId === old.id) x.pagoId = n.id; if (x.pcIds) { x.pcIds = x.pcIds.slice(); swap(x.pcIds); } });
    (pd.pre || []).forEach(x => swap(x.payIds));
    if (m.kind === 'pago') {
      (pd.budgets || []).forEach(x => { if (x.sena && x.sena.ledgerId === old.id) Object.assign(x.sena, { ledgerId: n.id, amount: n.amount, date: n.date }); });
      const a = old.apptId && A.apptById ? A.apptById(old.apptId) : null;
      if (a && a.sena && a.sena.ledgerId === old.id && A.mutate) A.mutate([a.date], () => { Object.assign(a.sena, { ledgerId: n.id, amt: n.amount, method: n.method }); });
    }
    if (m.kind === 'cargo' && m.paid && n.amount > 0) {
      pd.ledger.push({ id: A.uid(), date, type: 'pago', amount: n.amount, desc: 'Cobro de ' + desc.split(' · ').slice(0, 2).join(' · '), method: m.payMeth, pro: n.pro, rcp: 'R-' + pnum(pid) + '-' + (++pd.rcpSeq), by, at, why: 'Anotado al corregir: ' + why, pcIds: [n.id] });
      if (n.cob) { n.cobOk = 'pagado'; n.cobDone = at; n.cobDoneBy = by; }
    }
    sortLed(pd); A.touchPd(pid);
    const nm = (A.PAT(pid) || {}).name || '', log = 'Corrigió la cuenta de ' + nm + ': «' + String(old.desc || '').split(' · ').slice(0, 2).join(' · ') + '» ' + money(Math.abs(old.amount)) + ' → ' + money(Math.abs(n.amount)) + ' · ' + why;
    if (A.cjLog) try { A.cjLog('correccion', log); if (A.cjClosed && (A.cjClosed(old.date) || A.cjClosed(date))) A.cjLog('tarde', 'Cambio en un día ya cerrado (' + A.fmtDMY(old.date) + ')'); } catch (e) { /* nada */ }
    if (A.alog) try { A.alog(pid, 'ajuste', log); } catch (e) { /* nada */ }
    if (A.empAudit) A.empAudit(by + ' · ' + log);
    S.modal = null; A.renderModal(); A.save(); A.refresh(); if (A.renderPanel) A.renderPanel();
    A.toast('Corregido. Quedó anotado quién lo cambió y por qué.');
  };

  const ctPrev = A.render.cuentaTab;
  if (ctPrev) A.render.cuentaTab = function (pid) {
    try { if (heal(pid)) setTimeout(() => A.touchPd(pid), 0); } catch (e) { /* nada */ }
    const h = ctPrev.apply(this, arguments);
    try {
      const t = document.createElement('template'); t.innerHTML = h;
      const tbl = t.content.querySelector('table.tbl'), trs = tbl ? tbl.querySelectorAll('tbody tr') : [], rows = A.pd(pid).ledger.slice().reverse();
      if (!rows.length || trs.length !== rows.length) return h;
      const fix = canFix();
      trs.forEach((tr, i) => {
        const e = rows[i], td = tr.children; if (td.length < 6) return;
        if (e.type === 'ajuste' && !e.amount) td[2].textContent = '';
        let note = '';
        if (e.corr && e.why) note = 'Corregido' + (e.by ? ' por ' + e.by : '') + (e.at ? ' el ' + new Date(e.at).toLocaleDateString('es-AR') : '') + ': ' + e.why;
        else if (e.voided && !e.anula && e.voidWhy) note = (/^Corregido/.test(e.voidWhy) ? 'Reemplazado · ' : 'Anulado') + (e.voidBy ? ' por ' + e.voidBy : '') + ': ' + e.voidWhy.replace(/^Corregido: /, '');
        if (note) td[1].insertAdjacentHTML('beforeend', '<small class="cf-reg">' + esc(note) + '</small>');
        if (fix && !e.voided && !e.anula) td[5].insertAdjacentHTML('beforeend', ' <button class="btn small ghost" data-act="lfOpen" data-id="' + esc(e.id) + '">Corregir</button>');
      });
      return t.innerHTML;
    } catch (e) { return h; }
  };

  /* =====================================================================
     5. LAS VENTANAS NO VUELVEN ARRIBA CUANDO SE CAMBIA UNA OPCIÓN
     ===================================================================== */
  const SC = ['.m-body', '.modal', '.modal-scrim'];
  const keyOf = m => (m ? [m.type, m.pid, m.step, m.tab, m.sub, m.sel, m.id, m.d].join('|') : '');
  const rm = A.renderModal;
  A.renderModal = function () {
    const host = $('#modalHost'), same = host && S.modal && host.getAttribute('data-ovk') === keyOf(S.modal);
    const keep = same ? SC.map(s => { const n = host.querySelector(s); return n ? n.scrollTop : 0; }) : null;
    const r = rm.apply(this, arguments);
    if (host) {
      host.setAttribute('data-ovk', keyOf(S.modal));
      if (keep) SC.forEach((s, i) => { const n = host.querySelector(s); if (n && keep[i]) n.scrollTop = keep[i]; });
    }
    return r;
  };

  const css = document.createElement('style');
  css.textContent = '.cf-fav{border:1px solid var(--line);border-radius:12px;padding:8px 12px;background:var(--accent-soft)}.cf-r{display:flex;justify-content:space-between;gap:10px}.cf-r b{font-variant-numeric:tabular-nums;white-space:nowrap}.cf-fav .chk{margin:6px 0 0}.cf-fav small{display:block;color:var(--ink-2)}' +
    '.cf-reg{display:block;color:var(--ink-2);font-size:.8rem;margin-top:2px}.cf-prev:empty{display:none}';
  document.body.appendChild(css);
})();
