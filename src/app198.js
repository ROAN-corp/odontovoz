/* ===== 1.130: Libro diario en formato planilla (opcional, solo lectura): una fila por paciente y día, con medios de pago, códigos y profesional ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc, MF = A.modalFns;
  if (!MF) return;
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
  /* el estado vive en la solapa de Caja (S.caja.pl) */
  const st = () => { S.caja = S.caja || {}; return S.caja.pl || (S.caja.pl = { tab: 'plan', mode: 'dia', d: A.today(), m: A.today().slice(0, 7), pro: '' }); };
  const rr = () => A.refresh();
  A.acts.lbpMode = el => { st().mode = el.getAttribute('data-mode'); rr(); };
  A.acts.lbpStep = el => { const m = st(), n = +el.getAttribute('data-n'); if ((m.tab || 'plan') === 'plan' && m.mode === 'dia') { m.d = A.add(m.d, n); m.m = m.d.slice(0, 7); } else m.m = addMon(m.m, n); rr(); };
  A.chg.lbpDate = el => { if (el.value) { const m = st(); m.d = el.value; m.m = el.value.slice(0, 7); rr(); } };
  A.chg.lbpPro = el => { st().pro = el.value; rr(); };
  A.acts.lbpHide = () => { A.CFG.planillaOff = true; A.save(); S.caja.sub = 'mes'; A.toast('Listo. Para volver a mostrarla, tocá «Mostrar Libro diario» al final de Caja.'); rr(); };
  A.acts.lbpShow = () => { A.CFG.planillaOff = false; A.save(); S.caja.sub = 'libro'; rr(); };

  const range = m => m.mode === 'dia' ? [m.d, m.d] : [m.m + '-01', m.m + '-31'];
  /* compara lo del libro con lo que calcula Liquidaciones (solo mira; no cambia nada) */
  const cmpLiq = month => {
    if (!A.liqCalc) return '';
    const all = A.planillaRows(month + '-01', month + '-31'), by = {};
    all.forEach(r => { const p = by[r.pro] || (by[r.pro] = { cob: 0, cargo: 0 }); p.cob += r.cob.reduce((x, v) => x + v, 0); p.cargo += r.cargo; });
    const ids = Object.keys(by).filter(id => id && A.PRO(id)); if (!ids.length) return '';
    let trs = '', bad = 0;
    ids.sort().forEach(id => {
      let c = null; try { c = A.liqCalc(id, month); } catch (e) { c = null; }
      if (!c) return;
      const cob = c.base === 'cobrado', lib = cob ? by[id].cob : by[id].cargo, liq = c.prod || 0, dif = lib - liq; if (Math.abs(dif) > 1) bad++;
      trs += '<tr><td>' + esc(proName(id)) + '</td><td>' + (cob ? 'cobrado' : 'realizado') + '</td><td class="num">' + money(lib) + '</td><td class="num">' + money(liq) + '</td><td class="num">' + (Math.abs(dif) > 1 ? '<b style="color:var(--warn)">' + money(dif) + '</b>' : '✓') + '</td></tr>';
    });
    if (!trs) return '';
    let tl = 0, tq = 0; ids.forEach(id => { try { const c = A.liqCalc(id, month); if (c) { tq += c.prod || 0; tl += c.base === 'cobrado' ? by[id].cob : by[id].cargo; } } catch (e) { /* nada */ } });
    trs += '<tr class="tot"><td colspan="2"><b>Total</b></td><td class="num"><b>' + money(tl) + '</b></td><td class="num"><b>' + money(tq) + '</b></td><td class="num"><b>' + (Math.abs(tl - tq) > 1 ? money(tl - tq) : '✓') + '</b></td></tr>';
    return '<details class="card" style="margin-top:8px"' + '><summary><b>Comparar con Liquidaciones</b>' + (bad ? ' · ' + bad + ' con diferencia' : ' · todo coincide') + '</summary><p class="hint" style="margin:4px 0">El libro contra lo que calcula Liquidaciones en el mes, según cómo liquida cada profesional (sobre lo cobrado o sobre lo realizado). Una diferencia es normal cuando un pago cubre prácticas de otro profesional: Liquidaciones reparte cada pago entre quienes hicieron el trabajo, y el libro lo anota con el profesional del cobro. También puede ser un pago de obra social, una caja privada o un cobro de otro mes. El total de todos los profesionales es el que tiene que parecerse.</p><div style="overflow:auto"><table class="tbl"><thead><tr><th>Profesional</th><th>Liquida sobre</th><th class="num">Libro</th><th class="num">Liquidaciones</th><th class="num">Diferencia</th></tr></thead><tbody>' + trs + '</tbody></table></div></details>';
  };
  const planTab = m => {
    const rg = range(m); let rows = A.planillaRows(rg[0], rg[1]);
    const pros = {}; rows.forEach(r => { if (r.pro) pros[r.pro] = 1; });
    if (m.pro) rows = rows.filter(r => r.pro === m.pro);
    const T = total(rows);
    let b = '<div class="ctl-top"><button class="btn small ' + (m.mode === 'dia' ? 'primary' : '') + '" data-act="lbpMode" data-mode="dia">Día</button><button class="btn small ' + (m.mode === 'mes' ? 'primary' : '') + '" data-act="lbpMode" data-mode="mes">Mes</button>' +
      '<button class="btn small" data-act="lbpStep" data-n="-1" aria-label="Anterior">‹</button>' + (m.mode === 'dia' ? '<input type="date" value="' + m.d + '" data-chg="lbpDate" aria-label="Día">' : '<b>' + esc(monLabel(m.m)) + '</b>') + '<button class="btn small" data-act="lbpStep" data-n="1" aria-label="Siguiente">›</button>' +
      '<select data-chg="lbpPro" aria-label="Profesional"><option value="">Todos los profesionales</option>' + Object.keys(pros).map(id => '<option value="' + esc(id) + '"' + (m.pro === id ? ' selected' : '') + '>' + esc(proName(id) || id) + '</option>').join('') + '</select></div>';
    b += '<p class="hint" style="margin:0 0 8px">Solo muestra lo que ya está cargado: no cambia nada. «Valor OS» es lo que paga la obra social por las prácticas.</p>';
    if (!rows.length) return { body: b + '<p class="hint">No hay atenciones ni cobros en este período.</p>', csv: false };
    b += '<div style="overflow:auto"><table class="tbl"><thead><tr><th>Fecha</th><th>Paciente</th><th>Cobertura</th>' + MCOLS.slice(0, 5).map(c => '<th class="num">' + c + '</th>').join('') + '<th class="num">Valor OS</th><th>Códigos</th><th>Profesional</th></tr></thead><tbody>' +
      rows.map(r => '<tr><td>' + fmtD(r.date) + '</td><td>' + esc(r.pat ? r.pat.name : 'Paciente sin ficha') + '</td><td>' + esc(r.os || 'PART') + '</td>' + r.cob.slice(0, 5).map((v, i) => '<td class="num">' + (v + (i === 4 ? r.cob[5] : 0) ? money(v + (i === 4 ? r.cob[5] : 0)) : '') + '</td>').join('') + '<td class="num">' + (r.arancel ? money(r.arancel) : '') + '</td><td>' + esc(r.cods.join(', ')) + '</td><td>' + esc(proName(r.pro)) + '</td></tr>').join('') +
      '<tr class="tot"><td colspan="3"><b>Total</b></td>' + T.cob.slice(0, 5).map((v, i) => '<td class="num"><b>' + money(v + (i === 4 ? T.cob[5] : 0)) + '</b></td>').join('') + '<td class="num"><b>' + money(T.arancel) + '</b></td><td colspan="2"></td></tr></tbody></table></div>';
    b += '<p style="margin:8px 0 0"><b>Cobrado en total: ' + money(T.all) + '</b> · ' + rows.length + ' filas</p>';
    /* por profesional y por obra social */
    const pp = {}, oo = {}; rows.forEach(r => { const p = pp[r.pro] || (pp[r.pro] = { n: 0, c: 0, a: 0 }); p.n++; p.c += r.cob.reduce((s, v) => s + v, 0); p.a += r.arancel; const o = oo[r.os || 'PART'] || (oo[r.os || 'PART'] = { n: 0, c: 0, a: 0 }); o.n++; o.c += r.cob.reduce((s, v) => s + v, 0); o.a += r.arancel; });
    const tb = (t, o) => '<table class="tbl"><thead><tr><th>' + t + '</th><th class="num">Filas</th><th class="num">Cobrado</th><th class="num">Valor OS</th></tr></thead><tbody>' + Object.keys(o).sort().map(k => '<tr><td>' + esc(t === 'Profesional' ? (proName(k) || '—') : k) + '</td><td class="num">' + o[k].n + '</td><td class="num">' + money(o[k].c) + '</td><td class="num">' + (o[k].a ? money(o[k].a) : '') + '</td></tr>').join('') + '</tbody></table>';
    if (m.mode === 'mes') b += cmpLiq(m.m);
    b += '<details class="card" style="margin-top:8px"><summary><b>Totales por profesional</b></summary>' + tb('Profesional', pp) + '</details><details class="card" style="margin-top:8px"><summary><b>Totales por obra social</b></summary>' + tb('Cobertura', oo) + '</details>';
    b += '<p style="margin:10px 0 0"><button class="btn small" data-act="lbpHide">No mostrar más este botón en Caja</button></p>';
    return { body: b, csv: true };
  };
  /* ---- por obra social y profesional (lo que se presenta) ---- */
  const osRows = month => A.osMonth(month).map(r => {
    const pd = A.S.pd[r.pid], cg = pd && (pd.ledger || []).filter(e => e.txId === r.t.id && e.type === 'cargo' && !e.voided)[0];
    const os = A.osList().filter(o => o.id === r.os)[0];
    return { os: r.os, sigla: os ? os.sigla : '?', pid: r.pid, pat: r.pat, date: r.t.doneDate, code: r.code || '', cov: r.cov || 0, pro: (cg && cg.pro) || r.t.pro || r.pat.pro || '', label: r.t.label || '' };
  });
  const osTab = m => {
    let rows = osRows(m.m); const pros = {}; rows.forEach(r => { if (r.pro) pros[r.pro] = 1; }); if (m.pro) rows = rows.filter(r => r.pro === m.pro);
    let b = '<div class="ctl-top"><button class="btn small" data-act="lbpStep" data-n="-1" aria-label="Mes anterior">‹</button><b>' + esc(monLabel(m.m)) + '</b><button class="btn small" data-act="lbpStep" data-n="1" aria-label="Mes siguiente">›</button>' +
      '<select data-chg="lbpPro" aria-label="Profesional"><option value="">Todos los profesionales</option>' + Object.keys(pros).map(id => '<option value="' + esc(id) + '"' + (m.pro === id ? ' selected' : '') + '>' + esc(proName(id) || id) + '</option>').join('') + '</select></div>';
    b += '<p class="hint" style="margin:0 0 8px">Lo realizado en el mes con obra social, para presentar: por obra social y, adentro, por profesional. «Valor final» es lo que paga la obra social según los aranceles cargados.</p>';
    if (!rows.length) return { body: b + '<p class="hint">No hay prácticas con obra social en este mes.</p>', csv: false };
    const by = {}; rows.forEach(r => { (by[r.os] || (by[r.os] = { sigla: r.sigla, rows: [] })).rows.push(r); });
    let all = 0;
    Object.keys(by).sort((a, c) => by[a].sigla.localeCompare(by[c].sigla, 'es')).forEach(id => {
      const g = by[id], tot = g.rows.reduce((x, r) => x + r.cov, 0); all += tot; const pp = {}; g.rows.forEach(r => { (pp[r.pro] || (pp[r.pro] = [])).push(r); });
      b += '<details class="card" style="margin-top:8px"><summary><b>' + esc(g.sigla) + '</b> · ' + g.rows.length + ' prácticas · <b>' + money(tot) + '</b></summary>';
      Object.keys(pp).sort().forEach(pr => { const L = pp[pr], t = L.reduce((x, r) => x + r.cov, 0);
        b += '<div style="margin:8px 0 2px"><b>' + esc(proName(pr) || 'Sin profesional') + '</b> · ' + money(t) + '</div><div style="overflow:auto"><table class="tbl"><thead><tr><th>Fecha</th><th>Paciente</th><th>N° afiliado</th><th>DNI</th><th>Código</th><th class="num">Valor final</th></tr></thead><tbody>' +
          L.map(r => '<tr><td>' + fmtD(r.date) + '</td><td>' + esc(r.pat.name) + '</td><td>' + esc(r.pat.afil || '') + '</td><td>' + esc(r.pat.dni || '') + '</td><td>' + esc(r.code || r.label) + '</td><td class="num">' + (r.cov ? money(r.cov) : '—') + '</td></tr>').join('') + '</tbody></table></div>'; });
      b += '</details>';
    });
    b += '<p style="margin:8px 0 0"><b>Total a presentar: ' + money(all) + '</b></p>';
    return { body: b, csv: 'os' };
  };
  /* ---- avisos: lo que falta cargar y puede hacer facturar de menos ---- */
  const avisos = month => {
    const today = A.today(), out = { sinPrac: [], sinCod: [], sinVal: [], sinAfil: [], sinDni: [] };
    for (let i = 1; i <= 31; i++) { const d = month + '-' + String(i).padStart(2, '0'); if (d > today) break; try { A.dayControl(d, null).sinPrac.forEach(x => out.sinPrac.push({ date: d, pid: x.pid, name: x.name, pro: x.pro })); } catch (e) { /* nada */ } }
    const seen = {};
    osRows(month).forEach(r => {
      if (!r.code) out.sinCod.push(r); else if (!r.cov) out.sinVal.push(r);
      if (!seen[r.pid]) { seen[r.pid] = 1; if (!r.pat.afil) out.sinAfil.push(r); if (!r.pat.dni && /ospe/i.test(r.sigla)) out.sinDni.push(r); }
    });
    return out;
  };
  const avList = (title, hint, L, fn) => L.length ? '<section class="card ctl-warn" style="margin-top:8px"><h3 style="margin:0 0 4px">' + title + ' (' + L.length + ')</h3><p class="hint" style="margin:0 0 6px">' + hint + '</p><ul class="ctl-list">' + L.slice(0, 40).map(fn).join('') + (L.length > 40 ? '<li class="hint">… y ' + (L.length - 40) + ' más</li>' : '') + '</ul></section>' : '';
  const open = pid => pid ? '<button class="btn small" data-act="pmFicha" data-pid="' + pid + '">Abrir ficha</button>' : '';
  const avTab = m => {
    const v = avisos(m.m), n = v.sinPrac.length + v.sinCod.length + v.sinVal.length + v.sinAfil.length + v.sinDni.length;
    let b = '<div class="ctl-top"><button class="btn small" data-act="lbpStep" data-n="-1" aria-label="Mes anterior">‹</button><b>' + esc(monLabel(m.m)) + '</b><button class="btn small" data-act="lbpStep" data-n="1" aria-label="Siguiente mes">›</button></div>';
    b += '<p class="hint" style="margin:0 0 8px">Lo que puede hacer que se facture de menos. Revisalo durante el mes, no solo al cierre.</p>';
    if (!n) return { body: b + '<section class="card"><b>Todo en orden este mes.</b><p class="hint" style="margin:4px 0 0">No hay atenciones sin práctica, ni códigos, valores o datos de afiliado que falten.</p></section>', csv: false };
    b += avList('Atendidos sin práctica cargada', 'El turno figura atendido pero no hay ninguna práctica ese día.', v.sinPrac, x => '<li><span><b>' + esc(x.name) + '</b><small>' + fmtD(x.date) + (x.pro ? ' · ' + esc(proName(x.pro)) : '') + '</small></span>' + open(x.pid) + '</li>');
    b += avList('Prácticas con obra social sin código', 'Sin código no se puede presentar.', v.sinCod, x => '<li><span><b>' + esc(x.pat.name) + '</b><small>' + fmtD(x.date) + ' · ' + esc(x.sigla) + ' · ' + esc(x.label) + '</small></span>' + open(x.pid) + '</li>');
    b += avList('Prácticas sin valor cargado', 'Tienen código pero el arancel de la obra social está en cero o falta.', v.sinVal, x => '<li><span><b>' + esc(x.pat.name) + '</b><small>' + fmtD(x.date) + ' · ' + esc(x.sigla) + ' · código ' + esc(x.code) + '</small></span>' + open(x.pid) + '</li>');
    b += avList('Pacientes sin N° de afiliado', 'Hace falta para facturar.', v.sinAfil, x => '<li><span><b>' + esc(x.pat.name) + '</b><small>' + esc(x.sigla) + '</small></span>' + open(x.pid) + '</li>');
    b += avList('OSPe: pacientes sin DNI', 'OSPe lo pide además del afiliado.', v.sinDni, x => '<li><span><b>' + esc(x.pat.name) + '</b><small>' + esc(x.sigla) + '</small></span>' + open(x.pid) + '</li>');
    return { body: b, csv: false };
  };
  A.avisosFacturacion = avisos;
  A.acts.lbpTab = el => { st().tab = el.getAttribute('data-tab'); rr(); };
  /* solapa «Libro diario» de Caja */
  const libroHTML = () => {
    const m = st(), t = m.tab || 'plan', R = t === 'os' ? osTab(m) : t === 'av' ? avTab(m) : planTab(m);
    const nav = '<div class="ctl-top">' + [['plan', 'Libro diario'], ['os', 'Por obra social'], ['av', 'Avisos']].map(x => '<button class="btn small' + (t === x[0] ? ' primary' : '') + '" data-act="lbpTab" data-tab="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';
    return '<section class="card">' + nav + R.body + '<p style="margin:10px 0 0;display:flex;gap:8px;flex-wrap:wrap">' + (R.csv ? '<button class="btn primary" data-act="lbpCsv">Bajar Excel (CSV)</button>' : '') + '<button class="btn small" data-act="lbpHide">Ocultar esta solapa</button></p></section>';
  };
  A.cajaTabs = A.cajaTabs || [];
  A.cajaTabs.push({ k: 'libro', label: 'Libro diario', off: hidden, render: libroHTML, foot: () => '<p style="margin:14px 0 0;text-align:center"><button class="btn small" data-act="lbpShow" style="opacity:.75">Mostrar «Libro diario» en Caja</button></p>' });
  A.acts.lbpCsv = () => {
    const m = st();
    if (m.tab === 'os') { const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; let rows = osRows(m.m); if (m.pro) rows = rows.filter(r => r.pro === m.pro); rows.sort((a, b) => a.sigla.localeCompare(b.sigla, 'es') || proName(a.pro).localeCompare(proName(b.pro), 'es') || (a.date < b.date ? -1 : 1));
      const lines = [['Obra social', 'Profesional', 'Fecha', 'Paciente', 'N° afiliado', 'DNI', 'Código', 'Valor final']].concat(rows.map(r => [r.sigla, proName(r.pro), fmtD(r.date), r.pat.name, r.pat.afil || '', r.pat.dni || '', r.code, r.cov || ''])); lines.push(['TOTAL', '', '', '', '', '', '', rows.reduce((x, r) => x + r.cov, 0)]);
      const blob = new Blob(['\ufeff' + lines.map(r => r.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), name = 'por-obra-social-' + m.m + '.csv'; if (A.saveFile) A.saveFile(name, blob); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); } return; }
    const rg = range(m); let rows = A.planillaRows(rg[0], rg[1]); if (m.pro) rows = rows.filter(r => r.pro === m.pro);
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"', T = total(rows);
    const head = ['Fecha', 'Paciente', 'Cobertura', 'N° afiliado', 'Efectivo', 'Transferencia', 'Débito', 'Crédito', 'Mercado Pago', 'Otro', 'Valor OS', 'Códigos', 'Profesional'];
    const lines = [head].concat(rows.map(r => [fmtD(r.date), r.pat ? r.pat.name : 'Paciente sin ficha', r.os || 'PART', (r.pat && r.pat.afil) || ''].concat(r.cob.map(v => v || '')).concat([r.arancel || '', r.cods.join(', '), proName(r.pro)])));
    lines.push(['TOTAL', '', '', ''].concat(T.cob).concat([T.arancel, '', '']));
    const csv = '﻿' + lines.map(r => r.map(q).join(';')).join('\r\n'), blob = new Blob([csv], { type: 'text/csv;charset=utf-8' }), name = 'libro-diario-' + (m.mode === 'dia' ? m.d : m.m) + '.csv';
    if (A.saveFile) A.saveFile(name, blob); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); }
  };
})();
