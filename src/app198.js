/* ===== 1.130: Libro diario en formato planilla (opcional, solo lectura): una fila por paciente y día, con medios de pago, códigos y profesional ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc, MF = A.modalFns;
  if (!A.cajaControlHTML || !MF) return;
  const money = v => (A.money ? A.money(v) : '$' + Math.round(v || 0));
  const proName = id => { const p = id && A.PRO ? A.PRO(id) : null; return p ? (p.name || '') : ''; };
  const MCOLS = ['Efectivo', 'Transferencia', 'Débito', 'Crédito', 'Mercado Pago', 'Otro'];
  const mcol = m => { const s = String(m || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return /efectivo|cash/.test(s) ? 0 : /transf/.test(s) ? 1 : /debito/.test(s) ? 2 : /credito|tarjeta/.test(s) ? 3 : /mercado|\bmp\b/.test(s) ? 4 : 5; };
  const addMon = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5) - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const monLabel = m => { const d = new Date(+m.slice(0, 4), +m.slice(5) - 1, 1); return A.cap ? A.cap(d.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })) : m; };

  /* arma las filas (no cambia ningún dato): desde = hasta para un día */
  A.planillaRows = (from, to) => {
    const by = {};
    const row = (pid, date, pro) => { const k = date + '|' + pid + '|' + (pro || ''); return by[k] || (by[k] = { date, pid, pat: A.PAT(pid), pro: pro || '', cob: [0, 0, 0, 0, 0, 0], arancel: 0, os: '', cods: [], cargo: 0 }); };
    Object.keys(A.S.pd).forEach(pid => {
      const pd = A.S.pd[pid], pat = A.PAT(pid); if (!pd || !pat || pat.deleted) return;
      (pd.tx || []).forEach(t => {
        if (t.status !== 'hecho' || !t.doneDate || t.doneDate < from || t.doneDate > to) return;
        const cg = (pd.ledger || []).filter(e => e.txId === t.id && e.type === 'cargo' && !e.voided)[0];
        const r = row(pid, t.doneDate, (cg && cg.pro) || t.pro || pat.pro || '');
        const osId = t.os ? t.os.id : (A.osOf ? (A.osOf(pat) || {}).id : null), os = osId && A.osList ? A.osList().filter(o => o.id === osId)[0] : null;
        if (os) r.os = os.sigla;
        const code = (t.os && t.os.code) || (A.codeFor ? A.codeFor(t) : ''); if (code) r.cods.push(code); else r.cods.push(t.label || '');
        if (t.os && t.os.cov) r.arancel += t.os.cov;
        if (cg) r.cargo += cg.amount || 0;
      });
      (pd.ledger || []).forEach(e => {
        if (e.voided || e.type !== 'pago' || !e.date || e.date < from || e.date > to) return;
        const r = row(pid, e.date, e.pro || pat.pro || ''); r.cob[mcol(e.method)] += e.amount || 0;
      });
    });
    /* un paciente con pago y práctica el mismo día, con el mismo profesional, ya queda en una sola fila; si el pago quedó con otro profesional, se une a la fila de la práctica */
    const rows = Object.keys(by).map(k => by[k]);
    const merged = {};
    rows.forEach(r => { const k = r.date + '|' + r.pid; const o = merged[k]; if (!o) { merged[k] = r; return; } const a = o.cods.length ? o : r, b = a === o ? r : o; if (b.cods.length && a.cods.length) { merged[k + '|' + r.pro] = r; return; } b.cob.forEach((v, i) => { a.cob[i] += v; }); merged[k] = a; });
    return Object.keys(merged).map(k => merged[k]).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.pat ? a.pat.name : '').localeCompare(b.pat ? b.pat.name : '', 'es')));
  };
  const total = rows => { const t = { cob: [0, 0, 0, 0, 0, 0], arancel: 0, all: 0 }; rows.forEach(r => { r.cob.forEach((v, i) => { t.cob[i] += v; t.all += v; }); t.arancel += r.arancel; }); return t; };
  const fmtD = d => d.slice(8) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4);

  const hidden = () => !!(A.CFG && A.CFG.planillaOff);
  const prev = A.cajaControlHTML;
  A.cajaControlHTML = () => prev() + (hidden() ? '<p style="margin:10px 0 0"><button class="btn small" data-act="lbpShow" style="opacity:.7">Mostrar libro diario en planilla</button></p>' : '<p style="margin:10px 0 0"><button class="btn small" data-act="lbpOpen">Libro diario en planilla</button></p>');

  A.acts.lbpOpen = () => { S.modal = { type: 'planilla', mode: 'dia', d: S.caja && S.caja.ctl || A.today(), m: (S.caja && S.caja.ctl || A.today()).slice(0, 7), pro: '' }; A.renderModal(); };
  A.acts.lbpMode = el => { S.modal.mode = el.getAttribute('data-mode'); A.renderModal(); };
  A.acts.lbpStep = el => { const m = S.modal, n = +el.getAttribute('data-n'); if (m.mode === 'dia') { m.d = A.add(m.d, n); } else m.m = addMon(m.m, n); A.renderModal(); };
  A.chg.lbpDate = el => { if (el.value) { S.modal.d = el.value; A.renderModal(); } };
  A.chg.lbpPro = el => { S.modal.pro = el.value; A.renderModal(); };
  A.acts.lbpHide = () => { A.CFG.planillaOff = true; A.save(); A.closeModal ? A.closeModal() : (S.modal = null, A.renderModal()); A.toast('Listo. En Caja › Control del día queda un enlace chico para volver a mostrarlo.'); A.refresh(); };
  A.acts.lbpShow = () => { A.CFG.planillaOff = false; A.save(); A.refresh(); };

  const range = m => m.mode === 'dia' ? [m.d, m.d] : [m.m + '-01', m.m + '-31'];
  MF.planilla = m => {
    const rg = range(m); let rows = A.planillaRows(rg[0], rg[1]);
    const pros = {}; rows.forEach(r => { if (r.pro) pros[r.pro] = 1; });
    if (m.pro) rows = rows.filter(r => r.pro === m.pro);
    const T = total(rows);
    let b = '<div class="ctl-top"><button class="btn small ' + (m.mode === 'dia' ? 'primary' : '') + '" data-act="lbpMode" data-mode="dia">Día</button><button class="btn small ' + (m.mode === 'mes' ? 'primary' : '') + '" data-act="lbpMode" data-mode="mes">Mes</button>' +
      '<button class="btn small" data-act="lbpStep" data-n="-1" aria-label="Anterior">‹</button>' + (m.mode === 'dia' ? '<input type="date" value="' + m.d + '" data-chg="lbpDate" aria-label="Día">' : '<b>' + esc(monLabel(m.m)) + '</b>') + '<button class="btn small" data-act="lbpStep" data-n="1" aria-label="Siguiente">›</button>' +
      '<select data-chg="lbpPro" aria-label="Profesional"><option value="">Todos los profesionales</option>' + Object.keys(pros).map(id => '<option value="' + esc(id) + '"' + (m.pro === id ? ' selected' : '') + '>' + esc(proName(id) || id) + '</option>').join('') + '</select></div>';
    b += '<p class="hint" style="margin:0 0 8px">Solo muestra lo que ya está cargado: no cambia nada. «Valor OS» es lo que paga la obra social por las prácticas.</p>';
    if (!rows.length) return A.modalShell('Libro diario', b + '<p class="hint">No hay atenciones ni cobros en este período.</p>', '<button class="btn primary" data-act="closeModal">Listo</button>', true);
    b += '<div style="overflow:auto"><table class="tbl"><thead><tr><th>Fecha</th><th>Paciente</th><th>Cobertura</th>' + MCOLS.slice(0, 5).map(c => '<th class="num">' + c + '</th>').join('') + '<th class="num">Valor OS</th><th>Códigos</th><th>Profesional</th></tr></thead><tbody>' +
      rows.map(r => '<tr><td>' + fmtD(r.date) + '</td><td>' + esc(r.pat ? r.pat.name : 'Paciente sin ficha') + '</td><td>' + esc(r.os || 'PART') + '</td>' + r.cob.slice(0, 5).map((v, i) => '<td class="num">' + (v + (i === 4 ? r.cob[5] : 0) ? money(v + (i === 4 ? r.cob[5] : 0)) : '') + '</td>').join('') + '<td class="num">' + (r.arancel ? money(r.arancel) : '') + '</td><td>' + esc(r.cods.join(', ')) + '</td><td>' + esc(proName(r.pro)) + '</td></tr>').join('') +
      '<tr class="tot"><td colspan="3"><b>Total</b></td>' + T.cob.slice(0, 5).map((v, i) => '<td class="num"><b>' + money(v + (i === 4 ? T.cob[5] : 0)) + '</b></td>').join('') + '<td class="num"><b>' + money(T.arancel) + '</b></td><td colspan="2"></td></tr></tbody></table></div>';
    b += '<p style="margin:8px 0 0"><b>Cobrado en total: ' + money(T.all) + '</b> · ' + rows.length + ' filas</p>';
    /* por profesional y por obra social */
    const pp = {}, oo = {}; rows.forEach(r => { const p = pp[r.pro] || (pp[r.pro] = { n: 0, c: 0, a: 0 }); p.n++; p.c += r.cob.reduce((s, v) => s + v, 0); p.a += r.arancel; const o = oo[r.os || 'PART'] || (oo[r.os || 'PART'] = { n: 0, c: 0, a: 0 }); o.n++; o.c += r.cob.reduce((s, v) => s + v, 0); o.a += r.arancel; });
    const tb = (t, o) => '<table class="tbl"><thead><tr><th>' + t + '</th><th class="num">Filas</th><th class="num">Cobrado</th><th class="num">Valor OS</th></tr></thead><tbody>' + Object.keys(o).sort().map(k => '<tr><td>' + esc(t === 'Profesional' ? (proName(k) || '—') : k) + '</td><td class="num">' + o[k].n + '</td><td class="num">' + money(o[k].c) + '</td><td class="num">' + (o[k].a ? money(o[k].a) : '') + '</td></tr>').join('') + '</tbody></table>';
    b += '<details class="card" style="margin-top:8px"><summary><b>Totales por profesional</b></summary>' + tb('Profesional', pp) + '</details><details class="card" style="margin-top:8px"><summary><b>Totales por obra social</b></summary>' + tb('Cobertura', oo) + '</details>';
    b += '<p style="margin:10px 0 0"><button class="btn small" data-act="lbpHide">No mostrar más este botón en Caja</button></p>';
    return A.modalShell('Libro diario', b, '<button class="btn" data-act="lbpCsv">Bajar Excel (CSV)</button><button class="btn primary" data-act="closeModal">Listo</button>', true);
  };
  A.acts.lbpCsv = () => {
    const m = S.modal, rg = range(m); let rows = A.planillaRows(rg[0], rg[1]); if (m.pro) rows = rows.filter(r => r.pro === m.pro);
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"', T = total(rows);
    const head = ['Fecha', 'Paciente', 'Cobertura', 'N° afiliado', 'Efectivo', 'Transferencia', 'Débito', 'Crédito', 'Mercado Pago', 'Otro', 'Valor OS', 'Códigos', 'Profesional'];
    const lines = [head].concat(rows.map(r => [fmtD(r.date), r.pat ? r.pat.name : 'Paciente sin ficha', r.os || 'PART', (r.pat && r.pat.afil) || ''].concat(r.cob.map(v => v || '')).concat([r.arancel || '', r.cods.join(', '), proName(r.pro)])));
    lines.push(['TOTAL', '', '', ''].concat(T.cob).concat([T.arancel, '', '']));
    const csv = '﻿' + lines.map(r => r.map(q).join(';')).join('\r\n'), blob = new Blob([csv], { type: 'text/csv;charset=utf-8' }), name = 'libro-diario-' + (m.mode === 'dia' ? m.d : m.m) + '.csv';
    if (A.saveFile) A.saveFile(name, blob); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); }
  };
})();
