/* ===== 1.144: Planilla de facturación del mes · junta lo anotado en «Facturado a obras sociales» de cada ficha y lo baja en PDF para el Colegio o la Federación ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc, MF = A.modalFns, $ = q => document.querySelector(q);
  if (!MF) return;
  /* Solo lee lo que ya está anotado en las fichas (pd.factNotes, app106): no calcula ni inventa nada. El texto sale tal como se escribió. */
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const mesTxt = m => { const p = String(m || '').split('-'); return p.length === 2 ? A.cap(MESES[(+p[1] || 1) - 1]) + ' ' + p[0] : ''; };
  const thisMonth = () => A.today().slice(0, 7);
  const addMon = (m, k) => { let [y, mm] = m.split('-').map(Number); mm += k; while (mm < 1) { mm += 12; y--; } while (mm > 12) { mm -= 12; y++; } return y + '-' + String(mm).padStart(2, '0'); };
  const one = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const key = s => A.norm(one(s));
  const isPart = c => !c || /^particular$/i.test(one(c));
  const nombre = p => (p.last ? one(p.last) + (p.first ? ', ' + one(p.first) : '') : one(p.name || p.first)) || 'Sin nombre';
  const edad = (p, d) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(p.birth || '')) { const t = /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d : A.today(); let a = +t.slice(0, 4) - +p.birth.slice(0, 4); if (t.slice(5) < p.birth.slice(5)) a--; return a >= 0 ? String(a) : ''; }
    /* sin fecha de nacimiento la app guarda 30 como relleno: ese número no se manda a la Federación */
    return +p.age > 0 && !(p.custom && +p.age === 30) ? String(p.age) : '';
  };
  const cmp = (a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' });
  const cfg = () => A.CFG.cierre || (A.CFG.cierre = {});

  /* ---------- datos ---------- */
  function allNotes() {
    const out = [];
    A.PATS.forEach(p => {
      if (p.deleted) return; const pd = S.pd && S.pd[p.id]; if (!pd || pd.deleted) return;
      (pd.factNotes || []).forEach(n => { if (n && n.mes) out.push({ p, n, mes: n.mes, fecha: n.d || n.at || '', os: one(n.os) || (isPart(p.cov) ? '' : one(p.cov)), by: one(n.by) }); });
    });
    return out;
  }
  const rowsOf = (mes, f) => allNotes().filter(r => r.mes === mes && (!f || ((!f.os || key(r.os) === f.os) && (!f.by || r.by === f.by))))
    .sort((a, b) => cmp(a.os || '\uffff', b.os || '\uffff') || cmp(nombre(a.p), nombre(b.p)) || (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
  const distinct = (L, fn) => { const m = new Map(); L.forEach(r => { const v = fn(r), k = key(v); if (!m.has(k)) m.set(k, v); }); return Array.from(m.entries()).sort((a, b) => cmp(a[1], b[1])); };
  A.cierreRows = rowsOf; /* para pruebas */

  /* quién presenta: el elegido; si no, el que anotó; si no, el profesional de esta cuenta */
  const byName = n => (A.PROS || []).filter(p => key(p.name) === key(n))[0] || null;
  function proFor(m, L) {
    const P = A.PROS || [];
    if (m.pro === 'none') return null;
    if (m.pro) return P.filter(p => p.id === m.pro)[0] || null;
    const au = distinct(L, r => r.by).map(x => x[1]).filter(Boolean);
    if (au.length === 1 && byName(au[0])) return byName(au[0]);
    if (au.length > 1) return null;
    const me = A.myProId && A.myProId();
    return P.filter(p => p.id === me)[0] || P.filter(p => p.id === cfg().pro)[0] || (P.length === 1 ? P[0] : null);
  }
  const matTxt = mat => (!mat ? '' : /^\d/.test(one(mat)) ? 'Matrícula ' + one(mat) : one(mat));

  /* ---------- PDF ---------- */
  function build(m) {
    const L = rowsOf(m.m, m); if (!L.length) { A.toast('No hay nada anotado en ' + mesTxt(m.m) + '.'); return null; }
    const o = A.pdfDoc_ && A.pdfDoc_('Planilla de facturación ' + mesTxt(m.m)); if (!o) return null;
    const pro = proFor(m, L), C = cfg(), np = new Set(L.map(r => r.p.id)).size;
    const osSel = m.os ? (L[0].os || 'Sin obra social') : '';
    const authors = distinct(L, r => r.by), showBy = authors.length > 1;
    const sub = [pro ? 'Profesional: ' + one(pro.name) + (pro.mat ? ' · ' + matTxt(pro.mat) : '') : '', osSel ? 'Obra social: ' + osSel : ''].filter(Boolean).join('     ');
    o.head('Planilla de facturación · ' + mesTxt(m.m), sub, null, np + (np === 1 ? ' paciente' : ' pacientes') + ' · ' + L.length + (L.length === 1 ? ' anotación' : ' anotaciones') + ' · Emitida el ' + A.fmtDMY(A.today()));
    const cols = [{ h: 'N°', w: 8 }, { h: 'Fecha', w: 19 }, { h: 'Paciente', w: 44 }, { h: 'Edad', w: 11 }, { h: 'Obra social', w: 28 }, { h: 'Prácticas facturadas', w: showBy ? 50 : 68 }];
    if (showBy) cols.push({ h: 'Anotó', w: 18 });
    const rows = L.map((r, i) => {
      let pac = nombre(r.p);
      if (C.ids) { const x = [r.p.dni ? 'DNI ' + r.p.dni : '', r.p.afil ? 'Afil. ' + r.p.afil : ''].filter(Boolean).join(' · '); if (x) pac += '\n' + x; }
      const c = [String(i + 1), r.fecha ? A.fmtDMY(r.fecha) : '-', pac, edad(r.p, r.fecha) || '-', r.os || '-', String(r.n.txt || '').trim()];
      if (showBy) c.push(r.by || '-');
      return c;
    });
    o.table(cols, rows, 9);
    /* firma: un recuadro a la derecha; la imagen de la firma y el sello solo si se tildó */
    o.need(44); const d = o.d, bw = 84, x = o.W - o.M - bw, y0 = o.y + 4;
    if (C.firma && pro && A.proStamp) {
      const st = A.proStamp(pro.id) || {};
      const put = (data, px, pw) => { try { const pr = d.getImageProperties(data), k = Math.min(pw / pr.width, 22 / pr.height), iw = pr.width * k, ih = pr.height * k; d.addImage(data, /jpe?g/i.test(String(data).slice(0, 30)) ? 'JPEG' : 'PNG', px + (pw - iw) / 2, y0 + 2 + (22 - ih), iw, ih, undefined, 'FAST'); } catch (e) { /* imagen dañada: queda el renglón para firmar */ } };
      if (st.img) put(st.img, x, st.stamp ? bw / 2 - 2 : bw);
      if (st.stamp) put(st.stamp, st.img ? x + bw / 2 + 2 : x, st.img ? bw / 2 - 2 : bw);
    }
    d.setDrawColor(20, 35, 42); d.setLineWidth(0.25); d.line(x, y0 + 26, x + bw, y0 + 26);
    d.setFont('helvetica', 'normal'); d.setFontSize(9); o.setC([96, 116, 124]);
    o.text('Firma y sello del profesional', x + bw / 2, y0 + 30.5, { align: 'center' });
    if (pro) { o.setC([20, 35, 42]); o.text(one(pro.name) + (pro.mat ? ' · ' + matTxt(pro.mat) : ''), x + bw / 2, y0 + 35, { align: 'center' }); }
    o.y = y0 + 38;
    return { o, name: 'planilla-facturacion-' + m.m + (osSel ? '-' + A.norm(osSel).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : '') + '.pdf' };
  }
  /* el PDF como archivo sin descargarlo (para compartir) */
  function blobOf(r) {
    const prev = A.saveFile; let out = null;
    A.saveFile = (name, blob) => { out = { name, blob }; return Promise.resolve(true); };
    try { r.o.finish(r.name); } finally { A.saveFile = prev; }
    return out;
  }

  /* ---------- ventana ---------- */
  const open = mes => { if (A.hideDrawer) A.hideDrawer(); S.modal = { type: 'cierreMes', m: /^\d{4}-\d{2}$/.test(mes || '') ? mes : thisMonth(), os: '', by: '', pro: '' }; A.renderModal(); };
  A.acts.viewCierreOpen = el => open(el && el.getAttribute && el.getAttribute('data-m'));
  A.acts.viewCierreMes = el => { const m = S.modal; m.m = el.getAttribute('data-m') || addMon(m.m, parseInt(el.getAttribute('data-n'), 10) || 0); m.os = ''; m.by = ''; A.renderModal(); };
  A.acts.viewCierreFicha = el => { const pid = el.getAttribute('data-pid'); S.modal = null; A.renderModal(); setTimeout(() => A.openFicha(pid, 'datos'), 0); };
  A.chg.cierreF = el => { const k = el.getAttribute('data-k'); if (k === 'ids' || k === 'firma') { cfg()[k] = !!el.checked; A.save(); } else { S.modal[k] = el.value; if (k === 'pro') { cfg().pro = el.value; A.save(); } } A.renderModal(); };
  A.acts.pdfCierreMes = () => { const r = build(S.modal); if (r) r.o.finish(r.name); };
  A.acts.pdfCierreShare = async () => {
    const r = build(S.modal); if (!r) return; const mes = mesTxt(S.modal.m), f = blobOf(r); if (!f) return;
    const file = typeof File === 'function' ? new File([f.blob], f.name, { type: 'application/pdf' }) : null;
    if (!window.OV_NATIVE && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: f.name, text: 'Planilla de facturación ' + mes }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    await A.saveFile(f.name, f.blob); /* en la app instalada abre el menú para mandarlo por WhatsApp, mail o Drive */
    if (!window.OV_NATIVE) A.toast('Se descargó ' + f.name + '. Adjuntalo en WhatsApp o en el mail.');
  };

  MF.cierreMes = m => {
    const all = rowsOf(m.m), L = rowsOf(m.m, m), np = new Set(L.map(r => r.p.id)).size, C = cfg();
    let b = '<div class="os-head"><button class="btn small" data-act="viewCierreMes" data-n="-1" aria-label="Mes anterior">‹</button><b>' + esc(mesTxt(m.m)) + '</b><button class="btn small" data-act="viewCierreMes" data-n="1" aria-label="Mes siguiente">›</button></div>';
    /* lo escrito en este mes pero marcado como otro mes facturado: que no se pierda sin querer */
    const other = {}; allNotes().forEach(r => { if (r.mes !== m.m && String(r.n.at || '').slice(0, 7) === m.m) other[r.mes] = (other[r.mes] || 0) + 1; });
    const warn = Object.keys(other).sort().map(k => '<div class="cie-warn">' + (other[k] === 1 ? 'Hay 1 anotación escrita' : 'Hay ' + other[k] + ' anotaciones escritas') + ' en ' + esc(mesTxt(m.m).toLowerCase()) + ' con mes facturado <b>' + esc(mesTxt(k).toLowerCase()) + '</b>. <button class="lnk" data-act="viewCierreMes" data-m="' + esc(k) + '">Ver ' + esc(mesTxt(k).toLowerCase()) + '</button></div>').join('');
    if (!all.length) {
      return A.modalShell('Planilla de facturación', b + warn + '<div class="empty">No hay nada anotado en ' + esc(mesTxt(m.m).toLowerCase()) + '. Lo que anotes en la ficha de cada paciente, en «Facturado a obras sociales», aparece solo acá.</div>', '<button class="btn primary" data-act="closeModal">Listo</button>', true);
    }
    const oss = distinct(all, r => r.os), bys = distinct(all, r => r.by), P = A.PROS || [], pro = proFor(m, L);
    const sel = (lab, k, cur, opts) => '<label class="field"><span>' + lab + '</span><select class="inp" data-chg="cierreF" data-k="' + k + '">' + opts.map(o => '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select></label>';
    let fl = '';
    if (oss.length > 1) fl += sel('Obra social', 'os', m.os, [['', 'Todas']].concat(oss.map(x => [x[0], x[1] || 'Sin obra social']).filter(x => x[0] !== '')));
    if (bys.length > 1) fl += sel('Anotado por', 'by', m.by, [['', 'Todos']].concat(bys.map(x => [x[1], x[1]]).filter(x => x[0])));
    if (P.length > 1) fl += sel('Profesional que presenta', 'pro', m.pro || (pro ? pro.id : 'none'), P.map(p => [p.id, p.name]).concat([['none', 'Sin nombre']]));
    if (fl) b += '<div class="cie-fil">' + fl + '</div>';
    b += '<div class="stats"><div class="stat"><b>' + np + '</b>' + (np === 1 ? 'paciente' : 'pacientes') + '</div><div class="stat"><b>' + L.length + '</b>' + (L.length === 1 ? 'anotación' : 'anotaciones') + '</div></div>' + warn;
    const noBirth = new Set(L.filter(r => !edad(r.p, r.fecha)).map(r => r.p.id)).size, noOs = new Set(L.filter(r => !r.os).map(r => r.p.id)).size;
    if (noBirth || noOs) b += '<div class="cie-warn">' + [noBirth ? (noBirth === 1 ? '1 paciente sin fecha de nacimiento (sale sin edad)' : noBirth + ' pacientes sin fecha de nacimiento (salen sin edad)') : '', noOs ? (noOs === 1 ? '1 sin obra social' : noOs + ' sin obra social') : ''].filter(Boolean).join(' · ') + '. Tocá el nombre para completarlo.</div>';
    b += '<ol class="cie-list">' + L.map(r => '<li class="cie-it"><div class="cie-top"><button class="lnk cie-n" data-act="viewCierreFicha" data-pid="' + esc(r.p.id) + '">' + esc(nombre(r.p)) + '</button><span class="cie-meta">' + [edad(r.p, r.fecha) ? edad(r.p, r.fecha) + ' años' : 'sin edad', r.os || 'sin obra social', r.fecha ? A.fmtDMY(r.fecha) : ''].filter(Boolean).map(esc).join(' · ') + '</span></div><div class="cie-txt">' + esc(String(r.n.txt || '').trim()).replace(/\n/g, '<br>') + '</div></li>').join('') + '</ol>';
    b += '<label class="chk"><input type="checkbox" data-chg="cierreF" data-k="ids"' + (C.ids ? ' checked' : '') + '> Agregar DNI y N° de afiliado</label>';
    const st = pro && A.proStamp ? A.proStamp(pro.id) : null;
    if (st && (st.img || st.stamp)) b += '<label class="chk"><input type="checkbox" data-chg="cierreF" data-k="firma"' + (C.firma ? ' checked' : '') + '> Poner mi firma y sello cargados</label>';
    return A.modalShell('Planilla de facturación', b, '<button class="btn" data-act="closeModal">Cerrar</button><button class="btn" data-act="pdfCierreShare">Enviar</button><button class="btn primary" data-act="pdfCierreMes">Descargar PDF</button>', true);
  };

  /* ---------- menú ---------- */
  function menu() {
    if ($('#drCierre')) return;
    const nav = $('#gearMenu .dr-nav'); if (!nav) return;
    const html = '<button class="dnav" id="drCierre" data-act="viewCierreOpen"><span class="t">Planilla de facturación del mes</span></button>';
    const ref = $('#drPres') || $('#drFornMes') || $('#jrBtn');
    if (ref && ref.parentNode === nav) ref.insertAdjacentHTML('beforebegin', html); else nav.insertAdjacentHTML('beforeend', html);
  }
  const arPrev = A.afterRefresh;
  A.afterRefresh = function () { if (arPrev) arPrev.apply(this, arguments); try { menu(); } catch (e) { /* nada */ } };

  /* ---------- voz: «planilla de facturación», «planilla de diciembre», «cierre de la federación» ---------- */
  if (A.cmd && A.cmd.exec) {
    const execPrev = A.cmd.exec;
    A.cmd.exec = function (text) {
      const t = A.norm(String(text || '')).replace(/[.!?¿¡]+/g, ' ').trim();
      const m = /^(?:(?:abri|abrir|abrime|mostra|mostrar|mostrame|arma|armar|armame|quiero|quiero ver|ver|hace|haceme|bajar|bajame)\s+)?(?:la\s+|el\s+)?(planilla|cierre)(?:\s+(?:de|del|para)\s+(?:la\s+|el\s+)?(facturacion|federacion|colegio|circulo|mes|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre))(?:\s+(?:de\s+)?(?:facturacion|de la federacion|del colegio))?$/.exec(t);
      if (m && !(m[1] === 'cierre' && m[2] === 'mes')) {
        let mes = thisMonth(); const i = MESES.indexOf(m[2] === 'setiembre' ? 'septiembre' : m[2]);
        if (i >= 0) { const y = +mes.slice(0, 4) - (i + 1 > +mes.slice(5) ? 1 : 0); mes = y + '-' + String(i + 1).padStart(2, '0'); }
        open(mes); return { ok: true, msg: 'Planilla de facturación de ' + mesTxt(mes).toLowerCase() + '.' };
      }
      return execPrev.apply(this, arguments);
    };
  }

  const css = document.createElement('style'); css.id = 'ovApp204';
  css.textContent = [
    '.cie-fil { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px; margin-bottom: 8px; }',
    '.cie-warn { margin: 8px 0; padding: 8px 10px; border: 1px solid var(--warn); border-radius: 10px; font-size: 13px; }',
    '.cie-list { list-style: none; margin: 10px 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }',
    '.cie-it { border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; background: var(--surface); }',
    '.cie-top { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; }',
    '.cie-n { font-weight: 700; font-size: 14.5px; text-align: left; }',
    '.cie-meta { font-size: 12.5px; color: var(--ink-2); }',
    '.cie-txt { margin-top: 3px; font-size: 14px; line-height: 1.45; overflow-wrap: anywhere; }'
  ].join('\n');
  document.body.appendChild(css);
})();
