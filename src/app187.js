/* ===== 1.101.1: restauración filtrada, apertura / pulpectomía y protección pulpar como prácticas aparte en la evolución + «Cobrar una práctica» a mano ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S;
  if (!A || !A.pracParse) return;
  const norm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const TOOTH = /\b(?:[1-4][1-8]|[5-8][1-5])\b/g;
  const L_AP = 'Apertura / pulpectomía (urgencia)', L_PP = 'Protección pulpar (hidróxido de calcio)';
  const EXTRA = [[L_AP, 'Endodoncia', 60000], [L_PP, 'Restauraciones', 15000]];
  /* se suman una sola vez a la lista de aranceles de cada consultorio (después cada uno les pone su precio o las borra) */
  const ensureCat = () => {
    if (!A.CAT || !A.CFG || A.CFG.cat187) return;
    EXTRA.forEach(x => { if (!A.CAT.some(c => c.label === x[0])) A.CAT.push({ k: A.uid(), label: x[0], price: x[2], cat: x[1] }); });
    A.CFG.cat187 = 1; if (A.save) A.save();
  };
  const segsOf = t => String(t || '').split(/[.;\n,]/).map(x => x.trim()).filter(Boolean);
  const FIL = /\b(filtrad[oa]s?|filtracion(?:es)?|infiltrad[oa]s?|desfiltrad[oa]s?)\b/;
  const AP = /\b(apertura(?: cameral| de conductos?| endodontica)?|pulpectom\w*|biopulpectom\w*|necropulpectom\w*|pulpotom\w*|trepanacion)\b/;
  const ENDO = /endodoncia|tratamiento de conducto|conductometr|obturacion de conducto|retratamiento|instrumentacion|tcr\b/;
  const PP = /protecci\w*\s+pulpar\w*|recubrimiento\s+pulpar|hidroxido\s+de\s+calcio|capping/;
  const teethOf = t => (t.match(TOOTH) || []).map(Number);
  /* arma el ítem completo (obra social, coseguro…) con el mismo camino que «+ Agregar otra práctica» */
  const build = (label, pid) => {
    const c = (A.CAT || []).filter(x => x.label === label)[0]; if (!c) return null;
    const sm = S.modal, sr = A.renderModal; let it = null;
    try { S.modal = { type: 'pracOk', pid, items: [] }; A.renderModal = () => {}; A.chg.poAdd({ value: c.k }); it = S.modal.items[0] || null; }
    catch (e) { it = null; } finally { S.modal = sm; A.renderModal = sr; }
    return it;
  };
  /* «control de la extracción del 45»: es un control de algo ya hecho, no se cobra esa práctica */
  const CTRL = /\b(?:control(?:es)?|revisi[oó]n|seguimiento|chequeo|revis[eé]|control[eé]|veo|vi|post[\s-]?(?:operatorio|op)?)\s+(?:de\s+|del\s+)?(?:la\s+|el\s+|las\s+|los\s+)?(?:extracci[oó]n(?:es)?|exodoncia|endodoncia|conductos?|coronas?|implantes?|obturaci[oó]n(?:es)?|restauraci[oó]n(?:es)?|composites?|selladores?|pernos?|arreglos?|empastes?|cirug[ií]a|pr[oó]tesis|puntos?)\b/gi;
  const prev = A.pracParse;
  A.pracParse = function (text, pid) {
    ensureCat();
    const raw = String(text || ''), n = norm(raw);
    const a1 = [].slice.call(arguments); a1[0] = raw.replace(/\b(filtrad[oa]s?|filtraci[oó]n(?:es)?|infiltrad[oa]s?|desfiltrad[oa]s?)\b/gi, ' ').replace(CTRL, ' control ');
    const out = prev.apply(this, a1) || [];
    try {
      const segs = segsOf(n);
      /* restauración filtrada: se cobra como restauración y se aclara que reemplaza la que tenía filtración */
      const fil = {}; segs.forEach(sg => { if (FIL.test(sg)) teethOf(sg).forEach(t => { fil[t] = 1; }); });
      out.forEach(it => { const t = it.a && it.a.teeth && it.a.teeth[0]; if (it.kind === 'odon' && t && fil[t] && /obturacion|composite|amalgama|ionomero/.test(it.a.cond) && !it.fil) { it.fil = true; it.label = it.label + ' (reemplaza una filtrada)'; } });
      let last = [];
      segs.forEach(sg => {
        const ts = teethOf(sg), here = ts.length ? ts : last;
        if (ts.length) last = ts;
        if (AP.test(sg) && !ENDO.test(sg)) {
          const tt = ts.length ? ts : (here.length ? here : [0]);
          tt.forEach(t => {
            for (let i = out.length - 1; i >= 0; i--) if (out[i].a && out[i].a.cond === 'endodoncia' && t && out[i].a.teeth[0] === t) out.splice(i, 1);
            const it = build(L_AP, pid); if (!it) return;
            it.key = 'ap' + t; if (t) it.label = L_AP + ' · pieza ' + t;
            if (!out.some(x => x.key === it.key)) out.push(it);
          });
        }
        if (PP.test(sg)) {
          (here.length ? here : [0]).forEach(t => {
            const it = build(L_PP, pid); if (!it) return;
            it.key = 'pp' + t; if (t) it.label = L_PP + ' · pieza ' + t;
            if (!out.some(x => x.key === it.key)) out.push(it);
          });
        }
      });
    } catch (e) { /* nada */ }
    return out;
  };
  /* la nota escrita en la evolución se borra del cuadro recién cuando se guardó (antes se borraba al abrir la ventana de prácticas y, si la cerraban, se perdía) */
  ['poGo', 'pwGo'].forEach(k => {
    const goPrev = A.acts[k]; if (!goPrev) return;
    A.acts[k] = function (el) {
      const m = S.modal, txt = m && m.type === 'pracOk' ? String(m.txt || '').trim() : '';
      const r = goPrev.apply(this, arguments);
      if (txt) setTimeout(() => { const ta = document.querySelector('#noteTxt'); if (ta && ta.value.trim() === txt && !(S.modal && S.modal.type === 'pracOk')) ta.value = ''; }, 500);
      return r;
    };
  });

  /* ---------- anular una nota deshace lo que esa nota cargó: el cobro que le llegó a la secretaría, la práctica «realizada» y la marca del odontograma ---------- */
  const undoTx = (pd, t) => {
    const paid = [];
    (pd.ledger || []).forEach(e => { if (e.txId !== t.id || e.voided || e.type !== 'cargo') return; if (e.cobOk) { paid.push(e); return; } e.voided = true; e.voidedAt = A.today(); e.voidWhy = 'Nota anulada'; });
    if (paid.length) return false;                                   /* ya se cobró: eso se anula a mano desde la cuenta del paciente */
    pd.notes = (pd.notes || []).filter(n => !(n.auto && n.text === 'Se realizó: ' + t.label + '.' && n.date === t.doneDate));
    const d = t.tooth && pd.odon && pd.odon[t.tooth];
    if (d) {
      const c = t.cond === 'extraido' ? 'extraccion' : t.cond;
      Object.keys(d.faces || {}).forEach(f => { const x = d.faces[f]; if (x && x.cond === t.cond && x.status === 'realizado' && (t.faces || '').indexOf(f) >= 0) { if (t.nidNew) delete d.faces[f]; else x.status = 'planificado'; } });
      if (t.cond === 'extraido') { d.whole = (d.whole || []).filter(w => !(w.cond === 'extraido' && t.nidNew)); if (!t.nidNew) { d.whole = d.whole.filter(w => w.cond !== 'extraido'); d.whole.push({ cond: 'extraccion', status: 'planificado' }); } }
      else (d.whole || []).forEach(w => { if (w.cond === c && w.status === 'realizado' && !t.nidNew) w.status = 'planificado'; });
      if (t.nidNew && t.cond !== 'extraido') d.whole = (d.whole || []).filter(w => !(w.cond === c && w.status === 'realizado'));
    }
    if (t.nidNew) t.status = 'anulado'; else { t.status = 'plan'; t.doneDate = null; }
    delete t.nid; delete t.nidNew;
    return true;
  };
  const voidGo = A.acts.evVoidGo;
  if (voidGo) A.acts.evVoidGo = function (el) {
    const id = el.getAttribute('data-id'), pid = S.fichaPid, pd = A.pd(pid);
    const r = voidGo.apply(this, arguments);
    try {
      const n = (pd.notes || []).filter(x => x.id === id)[0];
      if (n && n.void) {
        const L = (pd.tx || []).filter(t => t.nid === id && t.status === 'hecho'); let ok = 0, paid = 0;
        L.forEach(t => { if (undoTx(pd, t)) ok++; else paid++; });
        if (ok || paid) { A.touchPd(pid); A.refresh(); A.toast('Nota anulada.' + (ok ? ' También se deshicieron ' + ok + ' práctica' + (ok > 1 ? 's' : '') + ' y su cobro.' : '') + (paid ? ' ' + paid + ' ya tenía' + (paid > 1 ? 'n' : '') + ' un cobro: anulalo desde la cuenta del paciente.' : '')); }
      }
    } catch (e) { /* la nota ya quedó anulada */ }
    return r;
  };

  /* «Cobrar una práctica» a mano: además de cobrar ahora, se puede mandar a la secretaría (antes ese camino no aparecía) */
  A.modalAfter = A.modalAfter || {};
  const afPrev = A.modalAfter.pracOk;
  A.modalAfter.pracOk = function (m) {
    if (afPrev) try { afPrev.apply(this, arguments); } catch (e) { /* nada */ }
    try {
      if (!m || !m.only || m.who || m.step === 'who' || (A.isSolo && A.isSolo()) || S.role === 'recepcion' || (A.mbRole && ['recepcion', 'asistente'].indexOf(A.mbRole()) >= 0)) return;
      const foot = document.querySelector('#modalHost .m-foot') || document.querySelector('#modalHost footer'); if (!foot || foot.querySelector('[data-k="rcp"]')) return;
      if (!m.items.some(i => i.on)) return;
      foot.insertAdjacentHTML('beforeend', '<button class="btn primary" data-act="poGo" data-k="rcp">Mandar a secretaría →</button>');
      const primary = foot.querySelectorAll('.btn.primary'); if (primary.length > 1) primary[0].classList.remove('primary');
    } catch (e) { /* nada */ }
  };

  /* 1.102.5: si el paciente ya había dejado plata a favor (por ejemplo un cobro previo), la ventana «Cobrar» lo avisa y deja descontarlo */
  const money = n => A.money(n);
  const favOf = m => { try { const sal = A.saldo(m.pid); return sal < m.tot ? Math.min(m.tot, m.tot - sal) : 0; } catch (e) { return 0; } };
  const MFpc = A.modalFns && A.modalFns.pcPay;
  if (MFpc) A.modalFns.pcPay = function (m) {
    const h = MFpc.apply(this, arguments); let fav = 0;
    try { fav = m.fav ? 0 : favOf(m); } catch (e) { /* nada */ }
    if (m.fav) return h.replace('<div class="po-tot">', '<div class="hint" style="margin:6px 0">Se descontaron ' + money(m.fav) + ' que ya había dejado a favor.</div><div class="po-tot">');
    if (!fav) return h;
    const full = fav >= m.tot;
    const box = '<div class="hint warn" style="margin:6px 0;padding:8px 10px;border-radius:10px">Este paciente tiene <b>' + money(fav) + '</b> a favor en su cuenta (un pago sin cargo). ' + (full ? 'Si era un adelanto, ya cubre todo lo de hoy.' : 'Descontalo <b>solo si era un adelanto</b> de estas prácticas; si era otra cosa (por ejemplo la consulta), no.') + (full ? '' : ' <button class="btn small" data-act="ppFav">Descontar ' + money(fav) + '</button>') + '</div>';
    return h.replace('<div class="po-tot">', box + '<div class="po-tot">');
  };
  A.acts.ppFav = () => {
    const m = S.modal; if (!m || m.type !== 'pcPay') return; const fav = favOf(m); if (!fav || fav >= m.tot) return;
    m.fav = fav; const k = m.split ? 'a2' : 'a1', v = Math.max(0, m[k] - fav); m[k] = v; A.renderModal(); m[k] = v; const i = document.querySelector('[data-in="ppAmt"][data-k="' + k + '"]'); if (i) i.value = v;
  };
  const insPrev = A.ins.ppAmt;
  A.ins.ppAmt = function (el) {
    if (insPrev) insPrev.apply(this, arguments);
    try {
      const m = S.modal; if (!m || !m.fav || m.type !== 'pcPay' || (m.adj && m.adj.k && m.adj.k !== 'none')) return;
      const want = m.tot + (m.addPrev ? m.prev : 0) - m.fav, got = (m.a1 || 0) + (m.split ? m.a2 || 0 : 0), o = document.querySelector('#ppMsg'); if (!o) return;
      o.className = 'hint' + (got < want ? ' warn' : ''); o.textContent = got < want ? 'Faltan ' + money(want - got) + ': queda como deuda en su cuenta.' : got > want ? 'Paga ' + money(got - want) + ' de más: queda a favor.' : '';
    } catch (e) { /* nada */ }
  };

  /* 1.102.6: «Registrar cobro» pregunta qué es: si es la consulta (u otro servicio) se carga también el cargo y la cuenta queda en cero */
  const MFcb = A.modalFns && A.modalFns.cobro;
  if (MFcb) A.modalFns.cobro = function (m) {
    const h = MFcb.apply(this, arguments);
    const sel = '<div class="field"><label for="mvKind">¿Qué es este cobro?</label><select id="mvKind"><option value="">Pago de lo que debe (ya está cargado)</option><option value="consulta">Consulta (se carga y se cobra)</option><option value="otro">Otro servicio ya hecho (se carga y se cobra)</option><option value="adelanto">Adelanto de un tratamiento</option></select></div>';
    return h.replace(/<label class="chk"><input type="checkbox" id="mvSign">/, sel + '$&');
  };
  const cbPrev = A.acts.cobroSave;
  A.acts.cobroSave = function (el, ev) {
    try {
      const k = document.querySelector('#mvKind'), kind = k ? k.value : '', m = S.modal;
      if (m && m.type === 'cobro' && (kind === 'consulta' || kind === 'otro')) {
        const amt = A.parseMoney(document.querySelector('#mvAmt').value);
        if (amt > 0) {
          const note = document.querySelector('#mvNote'), pd = A.pd(m.pid), d = (document.querySelector('#mvDate') || {}).value || A.today();
          const desc = kind === 'consulta' ? 'Consulta' : (note && note.value && note.value !== 'Cobro' ? note.value : 'Servicio');
          pd.ledger.push({ id: A.uid(), date: d, type: 'cargo', amount: amt, desc, pro: A.PAT(m.pid).pro });
          if (note && (!note.value || note.value === 'Cobro')) note.value = 'Cobro de ' + desc.toLowerCase();
        }
      }
    } catch (e) { /* sigue como siempre */ }
    return cbPrev.apply(this, arguments);
  };
})();
