/* ===== 1.84: Indicaciones y recetas: además de medicamentos, indicaciones libres (cuidados, cómo tomar algo) y pedidos de estudios (panorámica, etc.); se firman, se sellan, se descargan en PDF y se mandan por WhatsApp ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc, MF = A.modalFns, $ = q => document.querySelector(q);
  const GROUPS = [
    ['Radiografías', ['Radiografía panorámica', 'Radiografía periapical', 'Radiografía bite-wing (aleta de mordida)', 'Radiografía oclusal', 'Serie periapical completa (status radiográfico)', 'Radiografía de mano y muñeca (edad ósea)']],
    ['Telerradiografía y ortodoncia', ['Telerradiografía de perfil', 'Telerradiografía frontal', 'Cefalometría (análisis)', 'Fotos clínicas', 'Modelos de estudio o escaneo intraoral']],
    ['Tomografías', ['Tomografía computada Cone Beam (CBCT) maxilar superior', 'Tomografía computada Cone Beam (CBCT) maxilar inferior', 'Tomografía computada Cone Beam (CBCT) de ambos maxilares', 'Tomografía de ATM', 'Tomografía de senos paranasales']],
    ['Laboratorio y otros', ['Hemograma completo', 'Glucemia', 'Hemoglobina glicosilada (HbA1c)', 'Coagulograma (tiempo de protrombina y KPTT)', 'Serologías (HIV, hepatitis B y C)', 'Biopsia / anatomía patológica', 'Interconsulta médica (apto cardiológico)']]
  ];
  const STUDIES = [].concat.apply([], GROUPS.map(g => g[1]));
  const ix = n => STUDIES.indexOf(n);
  /* pedidos armados: tocás uno y se tildan los estudios y se escribe el diagnóstico */
  const PRE = [
    ['Implante', 'Planificación de implante dental', ['Radiografía panorámica', 'Tomografía computada Cone Beam (CBCT) maxilar superior']],
    ['Ortodoncia', 'Diagnóstico de ortodoncia', ['Radiografía panorámica', 'Telerradiografía de perfil', 'Cefalometría (análisis)', 'Fotos clínicas']],
    ['Terceros molares', 'Evaluación de terceros molares (muelas del juicio)', ['Radiografía panorámica']],
    ['Endodoncia', 'Diagnóstico y control de tratamiento de conducto', ['Radiografía periapical']],
    ['Control periodontal', 'Evaluación periodontal', ['Serie periapical completa (status radiográfico)']],
    ['ATM', 'Evaluación de articulación temporomandibular (ATM)', ['Tomografía de ATM']],
    ['Cirugía', 'Estudios prequirúrgicos', ['Radiografía panorámica', 'Hemograma completo', 'Glucemia', 'Coagulograma (tiempo de protrombina y KPTT)']]
  ];
  const TPL = [
    ['Después de una extracción', 'Mordé la gasa 30 minutos sin cambiarla.\nNo te enjuagues ni escupas con fuerza durante las primeras 24 horas.\nNo tomes bebidas calientes ni hagas ejercicio hoy.\nComé blando y frío las primeras 24 horas.\nColocá hielo por fuera (10 minutos sí, 10 no) durante el primer día.\nNo fumes ni tomes alcohol durante 72 horas.\nSi sangra de forma abundante o tenés dolor que no cede, consultá.'],
    ['Después de una endodoncia', 'Es normal una molestia leve durante 2 o 3 días.\nEvitá masticar del lado tratado hasta que se haga la restauración definitiva.\nTomá la medicación solo como te indicó el profesional.\nSi aparece hinchazón, fiebre o dolor fuerte, consultá enseguida.'],
    ['Con ortodoncia (higiene)', 'Cepillate después de cada comida, incluyendo alrededor de los brackets.\nUsá cepillo interdental y enjuague indicado.\nEvitá alimentos duros, pegajosos y masticar hielo.\nSi se despega o molesta un bracket o alambre, llamá para que lo veamos.'],
    ['Después de un blanqueamiento', 'Durante 48 horas evitá café, té, vino tinto, gaseosas oscuras y tabaco.\nEs normal una sensibilidad pasajera.\nUsá la pasta desensibilizante que te indicamos.']
  ];
  const KIND = { indic: 'Indicaciones', estudio: 'Pedido de estudios' };

  /* 1) elegir qué hacer */
  A.acts.rxChoose = () => { S.modal = { type: 'rxKind', pid: S.fichaPid }; A.renderModal(); };
  MF.rxKind = m => A.modalShell('¿Qué querés hacer?',
    '<div class="rxk-list">' +
    '<button class="rxk" data-act="rxNew"><b>💊 Indicar medicamentos</b><small>Qué tomar, cada cuánto y por cuántos días. Con avisos según las alertas del paciente.</small></button>' +
    '<button class="rxk" data-act="rxxOpen" data-k="indic"><b>📝 Indicaciones para el paciente</b><small>Cuidados y recomendaciones por escrito (después de una extracción, cómo tomar algo, higiene…).</small></button>' +
    '<button class="rxk" data-act="rxxOpen" data-k="estudio"><b>🩻 Pedido de estudios</b><small>Radiografía panorámica, tomografía, laboratorio y otros.</small></button></div>' +
    '<p class="hint">Todo se puede firmar y sellar, bajar en PDF para imprimir y mandar por WhatsApp. Para retirar medicamentos en farmacia hace falta la receta electrónica (botón de arriba).</p>', '<button class="btn" data-act="closeModal">Cancelar</button>');

  A.acts.rxxOpen = el => { S.modal = { type: 'rxX', pid: (S.modal && S.modal.pid) || S.fichaPid, kind: el.getAttribute('data-k'), title: '', notes: '', dx: '', zone: '', other: '', sel: {} }; A.renderModal(); };
  function read() {
    const m = S.modal; if (!m || m.type !== 'rxX') return m;
    ['Title:title', 'Notes:notes', 'Dx:dx', 'Zone:zone', 'Other:other'].forEach(p => { const [id, k] = p.split(':'), e = $('#rxx' + id); if (e) m[k] = e.value; });
    document.querySelectorAll('.rxx-st input').forEach(c => { m.sel[c.getAttribute('data-i')] = c.checked; });
    return m;
  }
  function prevHTML(m) {
    const st = STUDIES.filter((n, i) => m.sel[i]).concat(m.other && m.other.trim() ? [m.other.trim()] : []);
    if (!st.length && !(m.dx || '').trim()) return '<span class="muted">Elegí los estudios y escribí el diagnóstico: el pedido se arma solo.</span>';
    return ((m.dx || '').trim() ? '<p><b>Diagnóstico / motivo:</b> ' + esc(m.dx.trim()) + '</p>' : '') + (st.length ? '<p><b>Se solicita:</b></p><ul class="plain">' + st.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul>' : '') + ((m.zone || '').trim() ? '<p><b>Zona o pieza:</b> ' + esc(m.zone.trim()) + '</p>' : '') + ((m.notes || '').trim() ? '<p><b>Observaciones:</b> ' + esc(m.notes.trim()) + '</p>' : '');
  }
  const upd = () => { const m = read(), e = $('#rxxPrev'); if (m && e && m.kind === 'estudio') e.innerHTML = prevHTML(m); };
  A.chg.rxxCh = upd; A.ins.rxxIn = upd;
  A.acts.rxxPre = el => { read(); const t = PRE[parseInt(el.getAttribute('data-i'), 10)], m = S.modal; m.sel = {}; t[2].forEach(n => { m.sel[ix(n)] = true; }); m.dx = t[1]; A.renderModal(); };
  MF.rxX = m => {
    const p = A.PAT(m.pid); let b = '';
    if (m.kind === 'indic') {
      b += '<div class="field"><label>Modelos para empezar (se pueden editar)</label><div class="row-btns" style="flex-wrap:wrap">' + TPL.map((t, i) => '<button class="btn small" data-act="rxxTpl" data-i="' + i + '">' + esc(t[0]) + '</button>').join('') + '</div></div>' +
        '<div class="field"><label for="rxxTitle">Título (opcional)</label><input id="rxxTitle" value="' + esc(m.title) + '" placeholder="Ej.: Cuidados después de la extracción"></div>' +
        '<div class="field"><label for="rxxNotes">Indicaciones</label><textarea id="rxxNotes" rows="9" placeholder="Escribí o dictá las indicaciones, una por renglón">' + esc(m.notes) + '</textarea></div>';
    } else {
      b += '<div class="field"><label>Pedidos armados (tocá uno y se completa solo)</label><div class="row-btns" style="flex-wrap:wrap">' + PRE.map((t, k) => '<button class="btn small" data-act="rxxPre" data-i="' + k + '">' + esc(t[0]) + '</button>').join('') + '</div></div>' +
        '<div class="field"><label for="rxxDx">Diagnóstico / motivo del pedido</label><input id="rxxDx" data-in="rxxIn" value="' + esc(m.dx) + '" placeholder="Ej.: planificación de implante en pieza 36"></div>' +
        '<div class="rxx-st">' + GROUPS.map(g => '<div class="rxx-g">' + esc(g[0]) + '</div><div class="rxx-grid">' + g[1].map(n => { const i = ix(n); return '<label class="rxx-it"><input type="checkbox" data-chg="rxxCh" data-i="' + i + '"' + (m.sel[i] ? ' checked' : '') + '><span>' + esc(n) + '</span></label>'; }).join('') + '</div>').join('') + '</div>' +
        '<div class="row2" style="margin-top:10px"><div class="field"><label for="rxxOther">Otro estudio (opcional)</label><input id="rxxOther" data-in="rxxIn" value="' + esc(m.other) + '"></div><div class="field"><label for="rxxZone">Zona o pieza (opcional)</label><input id="rxxZone" data-in="rxxIn" value="' + esc(m.zone) + '" placeholder="Ej.: 36, zona inferior derecha"></div></div>' +
        '<div class="field"><label for="rxxNotes">Observaciones (opcional)</label><textarea id="rxxNotes" data-in="rxxIn" rows="2" placeholder="Ej.: enviar el informe y las imágenes por mail">' + esc(m.notes) + '</textarea></div>' +
        '<div class="block"><h3>Así va a quedar el pedido</h3><div id="rxxPrev" class="rxx-prev">' + prevHTML(m) + '</div></div>';
    }
    b += '<div id="rxxMsg" class="hint"></div>';
    return A.modalShell((KIND[m.kind] || 'Nuevo') + ' · ' + p.name, b, '<button class="btn" data-act="rxChoose">‹ Volver</button><button class="btn primary" data-act="rxxSave">Guardar</button>', true);
  };
  A.acts.rxxTpl = el => { read(); const t = TPL[parseInt(el.getAttribute('data-i'), 10)]; S.modal.title = t[0]; S.modal.notes = t[1]; A.renderModal(); };

  A.acts.rxxSave = () => {
    const m = read(), msg = $('#rxxMsg'); if (!m) return;
    const bad = t => { msg.className = 'hint bad'; msg.textContent = t; };
    const pid = m.pid, pd = A.pd(pid), pro = A.PAT(pid).pro; let items = [], title = '';
    if (m.kind === 'indic') {
      if (!m.notes.trim()) return bad('Escribí las indicaciones.');
      title = m.title.trim() || 'Indicaciones para el paciente'; items = [{ name: title, pos: '', dur: '', qty: '' }];
    } else {
      items = STUDIES.filter((s, i) => m.sel[i]).concat(m.other.trim() ? [m.other.trim()] : []).map(n => ({ name: n, pos: '', dur: '', qty: '' }));
      if (!items.length) return bad('Elegí al menos un estudio.');
      title = 'Pedido de estudios';
    }
    const rx = { id: A.uid(), num: (m.kind === 'estudio' ? 'EST-' : 'IND-') + (pid.replace(/\D/g, '') || '0') + '-' + ((pd.rxSeq = (pd.rxSeq || 0) + 1)), date: A.today(), pro, kind: m.kind, title, dx: m.dx.trim(), zone: m.zone.trim(), notes: m.notes.trim(), items };
    pd.rx.unshift(rx);
    pd.notes.unshift({ id: A.uid(), date: rx.date, pro, text: (m.kind === 'estudio' ? 'Pedido de estudios ' : 'Indicaciones ') + rx.num + ': ' + (m.kind === 'estudio' ? items.map(i => i.name).join(', ') : title) + '.', auto: true });
    A.touchPd(pid); S.modal = { type: 'rxView', pid, id: rx.id }; A.renderModal(); A.refresh(); A.renderModal();
  };

  /* 2) el papel: cada tipo con su texto */
  const bodyPrev = A.rxBody;
  A.rxBody = (pid, rx) => {
    if (!rx || (rx.kind !== 'estudio' && rx.kind !== 'indic')) return bodyPrev(pid, rx);
    const pro = A.PRO(rx.pro) || {}, sec = [{ h: 'Fecha', p: A.fmtDMY(rx.date) + ' · ' + pro.name + (pro.mat ? ' · ' + pro.mat : '') }];
    if (rx.dx) sec.push({ h: 'Diagnóstico / motivo', p: rx.dx });
    if (rx.kind === 'estudio') {
      sec.push({ h: 'Estudios solicitados', list: rx.items.map(i => i.name) });
      if (rx.zone) sec.push({ h: 'Zona o pieza', p: rx.zone });
      if (rx.notes) sec.push({ h: 'Observaciones', p: rx.notes });
      sec.push({ h: 'Para presentar', p: 'Presentá esta orden en el centro de diagnóstico junto con tu documento y, si corresponde, tu credencial de obra social.' });
      return { title: 'Pedido de estudios ' + rx.num, lead: 'Solicitud de estudios complementarios indicada por el profesional.', sections: sec };
    }
    sec.push({ h: 'Indicaciones', list: String(rx.notes || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean) });
    return { title: (rx.title || 'Indicaciones para el paciente') + ' ' + rx.num, lead: 'Indicaciones del profesional para el cuidado del paciente.', sections: sec };
  };

  /* 3) ver: sumar «Enviar por WhatsApp» y el texto correcto al copiar */
  const viewPrev = MF.rxView;
  MF.rxView = function (m) {
    let h = viewPrev.apply(this, arguments); if (typeof h !== 'string' || !h) return h;
    const r = (A.pd(m.pid).rx || []).filter(x => x.id === m.id)[0]; if (!r) return h;
    if (r.kind === 'estudio' || r.kind === 'indic') {
      const pro = A.PRO(r.pro) || {}, txt = r.kind === 'estudio'
        ? 'Pedido de estudios ' + r.num + ' · ' + pro.name + '\n' + r.items.map(i => '• ' + i.name).join('\n') + (r.zone ? '\nZona: ' + r.zone : '') + (r.notes ? '\n' + r.notes : '')
        : (r.title || 'Indicaciones') + ' · ' + pro.name + '\n' + r.notes;
      h = h.replace(/data-act="copyText" data-text="[^"]*"/, 'data-act="copyText" data-text="' + esc(txt) + '"');
    }
    if (r.kind === 'estudio') h = h.replace(/Indicaciones (EST-)/, 'Pedido de estudios $1');
    return h.replace('<button class="btn" data-act="pdfRx"', '<button class="btn primary" data-act="rxWa" data-id="' + esc(r.id) + '">Enviar por WhatsApp</button><button class="btn" data-act="pdfRx"');
  };
  A.acts.rxWa = async el => {
    const pid = S.modal && S.modal.pid, r = (A.pd(pid).rx || []).filter(x => x.id === el.getAttribute('data-id'))[0], pat = A.PAT(pid); if (!r || !pat) return;
    let got = null; const sv = A.saveFile; A.saveFile = (n, b) => { got = { name: n, blob: b }; return Promise.resolve(true); };
    try { await A.acts.pdfRx({ getAttribute: () => r.id }); } finally { A.saveFile = sv; }
    if (!got) { A.toast('No se pudo armar el PDF.'); return; }
    const what = r.kind === 'estudio' ? 'el pedido de estudios' : 'las indicaciones';
    const o = { pid, blob: got.blob, name: got.name, title: r.title || 'Indicaciones', text: 'Hola ' + (pat.first || pat.name) + ', te envío ' + what + ' (PDF adjunto).\n' + (A.CLINIC || '') };
    if (A.waSendFile) A.waSendFile(o); else { await A.saveFile(got.name, got.blob); A.toast('Se descargó el PDF: mandalo por WhatsApp.'); }
  };

  /* la firma y el sello que cada profesional cargó en Ajustes › Profesionales salen en el papel y en el PDF */
  A.proStamp = id => { const p = A.PRO(id) || {}, cr = (A.credPick ? A.credPick(p) : p.cred) || {}; return { img: cr.firma || undefined, stamp: cr.sello || undefined }; };
  A.stampByName = sg => { if (!sg || !/profesional/i.test(sg.role || '')) return undefined; const p = (A.PROS || []).filter(x => x && x.name === sg.name)[0]; return p ? A.proStamp(p.id).stamp : undefined; };
  const view2 = MF.rxView;
  MF.rxView = function (m) {
    const h = view2.apply(this, arguments); if (typeof h !== 'string' || !h) return h;
    const r = (A.pd(m.pid).rx || []).filter(x => x.id === m.id)[0]; if (!r) return h;
    const st = A.proStamp(r.pro); if (st.img || st.stamp) return h;
    return h.replace('<div class="docpaper rxr">', '<div class="hint warn">Todavía no hay firma ni sello cargados para ' + esc((A.PRO(r.pro) || {}).name || 'el profesional') + '. Cargalos en Ajustes › Profesionales y van a salir solos en el papel y en el PDF.</div><div class="docpaper rxr">');
  };

  /* ---------- el papel como un recetario: datos del paciente, lo que se solicita, diagnóstico, fecha y, a la derecha, firma y sello ---------- */
  function model(r, pid) {
    const pat = A.PAT(pid) || {}, pro = A.PRO(r.pro) || {}, kind = r.kind === 'estudio' || r.kind === 'indic' ? r.kind : 'med';
    let head, lines, obs = '';
    if (kind === 'estudio') { head = 'Se solicita:'; lines = r.items.map(i => i.name); if (r.zone) lines.push('Zona o pieza: ' + r.zone); obs = r.notes || ''; }
    else if (kind === 'indic') { head = r.title || 'Indicaciones'; lines = String(r.notes || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean); }
    else { head = 'Rp/'; lines = r.items.map(i => i.name + (i.pos ? ' — ' + i.pos : '') + (i.dur ? ' durante ' + i.dur : '') + (i.qty ? ' (' + i.qty + ')' : '')); obs = r.notes || ''; }
    const CF = A.CFG || {}, st = A.proStamp(r.pro);
    return { kind, head, lines, obs, dx: r.dx || '', date: A.fmtDMY(r.date), num: r.num, pat, pro, firma: st.img, sello: st.stamp,
      spec: pro.spec || pro.esp || 'Odontología', mat: pro.mat || '', clinic: A.CLINIC || '', logo: CF.logo && CF.logo.src, info: [CF.addr, CF.phone ? 'Tel. ' + CF.phone : '', CF.mail].filter(Boolean).join(' · '),
      nota: kind === 'med' ? 'Este documento NO es una receta: no sirve para retirar medicamentos en farmacia. Para eso hace falta la receta electrónica.' : '' };
  }
  const paperPrev = A.docPaperHTML;
  A.docPaperHTML = function (body, pat, meta) {
    if (!meta || !meta.rx) return paperPrev.apply(this, arguments);
    const r = meta.rx, m = model(r, r.pid || (S.modal && S.modal.pid) || (pat && pat.id));
    const line = (l, v) => '<div class="rxr-f"><span>' + l + '</span><b>' + esc(v || '') + '</b></div>';
    return '<div class="docpaper rxr">' +
      '<div class="rxr-top"><div><div class="rxr-name">' + esc(m.pro.name || '') + '</div><div class="rxr-spec">' + esc(m.spec) + '</div>' + (m.mat ? '<div class="rxr-mat">' + esc(m.mat) + '</div>' : '') + '</div>' +
      '<div class="rxr-clin">' + (m.logo ? '<img src="' + esc(m.logo) + '" alt="">' : '<b>' + esc(m.clinic) + '</b>') + '</div></div>' +
      '<div class="rxr-pat">' + line('Paciente:', m.pat.name) + '<div class="rxr-2">' + line('DNI:', m.pat.dni) + line('Edad:', m.pat.age ? m.pat.age + ' años' : '') + '</div>' + (m.pat.cov ? line('Obra social:', m.pat.cov) : '') + '</div>' +
      '<div class="rxr-main"><div class="rxr-head">' + esc(m.head) + '</div>' + (m.lines.length ? '<ul>' + m.lines.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') + (m.obs ? '<p class="rxr-obs">' + esc(m.obs) + '</p>' : '') + '</div>' +
      (m.dx ? '<div class="rxr-dx"><span>Diagnóstico / motivo:</span> ' + esc(m.dx) + '</div>' : '') +
      '<div class="rxr-date"><span>Fecha:</span> ' + esc(m.date) + ' <small>· N.º ' + esc(m.num) + '</small></div>' +
      '<div class="rxr-sign"><div class="rxr-imgs">' + (m.firma ? '<img src="' + esc(m.firma) + '" alt="Firma del profesional">' : '') + (m.sello ? '<img src="' + esc(m.sello) + '" alt="Sello del profesional">' : '') + '</div><div class="rxr-line"></div><small><b>' + esc(m.pro.name || '') + '</b>' + (m.mat ? '<br>' + esc(m.mat) : '') + '<br>Firma electrónica registrada</small></div>' +
      (m.nota ? '<p class="rxr-nota">' + esc(m.nota) + '</p>' : '') +
      (m.info ? '<div class="rxr-foot">' + esc(m.clinic) + ' · ' + esc(m.info) + '</div>' : '') + '</div>';
  };

  /* el PDF con el mismo formato (si ya está firmado con el dedo, sale el documento firmado de siempre) */
  const pdfPrev = A.acts.pdfRx;
  A.acts.pdfRx = function (el) {
    const pid = S.modal && S.modal.pid ? S.modal.pid : S.fichaPid, r = (A.pd(pid).rx || []).filter(x => x.id === el.getAttribute('data-id'))[0];
    if (!r || r.docId || !A.pdfDoc_) return pdfPrev.apply(this, arguments);
    const o = A.pdfDoc_('Indicaciones ' + r.num); if (!o) return;
    const d = o.d, W = o.W, M = o.M, H = 297, m = model(r, pid), ACC = [15, 111, 120], INK = [20, 35, 42], MUT = [96, 116, 124];
    const img = (data, x, y, w, h, right) => { try { const pr = d.getImageProperties(data), k = Math.min(w / pr.width, h / pr.height), iw = pr.width * k, ih = pr.height * k; d.addImage(data, /jpe?g/i.test(String(data).slice(0, 30)) ? 'JPEG' : 'PNG', right ? x + w - iw : x + (w - iw) / 2, y + (h - ih) / 2, iw, ih, undefined, 'FAST'); return true; } catch (e) { return false; } };
    /* encabezado */
    d.setFont('helvetica', 'bold'); d.setFontSize(20); o.setC(ACC); o.text(m.pro.name || '', M, 24);
    d.setFont('helvetica', 'normal'); d.setFontSize(9); o.setC(INK); d.setCharSpace && d.setCharSpace(1.2); o.text(String(m.spec).toUpperCase(), M, 30); d.setCharSpace && d.setCharSpace(0);
    if (m.mat) { d.setFontSize(8.5); o.setC(MUT); o.text(m.mat, M, 35); }
    if (!(m.logo && img(m.logo, W - M - 48, 12, 48, 22, true))) { d.setFont('helvetica', 'bold'); d.setFontSize(12); o.setC(ACC); o.text(m.clinic, W - M, 22, { align: 'right' }); }
    d.setDrawColor(ACC[0], ACC[1], ACC[2]); d.setLineWidth(0.6); d.line(M, 41, W - M, 41);
    /* datos del paciente */
    const field = (lbl, val, x, y, w) => { d.setFont('helvetica', 'normal'); d.setFontSize(9); o.setC(MUT); o.text(lbl, x, y); const lw = d.getTextWidth(lbl) + 2; d.setFont('helvetica', 'bold'); d.setFontSize(10.5); o.setC(INK); o.text(String(val || ''), x + lw, y); d.setDrawColor(190, 200, 204); d.setLineWidth(0.2); d.line(x + lw, y + 1.6, x + w, y + 1.6); };
    const half = (W - 2 * M - 8) / 2;
    field('Paciente:', m.pat.name, M, 52, W - 2 * M); field('DNI:', m.pat.dni, M, 61, half); field('Edad:', m.pat.age ? m.pat.age + ' años' : '', M + half + 8, 61, half);
    let y = 70; if (m.pat.cov) { field('Obra social:', m.pat.cov, M, y, W - 2 * M); y += 9; }
    /* lo que se solicita */
    y += 8; d.setFont('helvetica', 'bold'); d.setFontSize(m.kind === 'med' ? 26 : 13); o.setC(ACC); o.text(m.head, M, y + (m.kind === 'med' ? 3 : 0)); y += m.kind === 'med' ? 12 : 8;
    d.setFont('helvetica', 'normal'); d.setFontSize(11); o.setC(INK);
    m.lines.forEach(l => { const ls = d.splitTextToSize(String(l), W - 2 * M - 8); if (y + ls.length * 5.4 > H - 80) { d.addPage(); y = M + 6; } o.text(m.kind === 'indic' ? '•' : '-', M + 2, y); ls.forEach(x => { o.text(x, M + 8, y); y += 5.4; }); y += 1.5; });
    if (m.obs) { y += 2; d.setFontSize(10); o.setC(MUT); d.splitTextToSize(String(m.obs), W - 2 * M).forEach(x => { o.text(x, M, y); y += 5; }); }
    /* diagnóstico y fecha */
    y += 8; if (y > H - 70) { d.addPage(); y = M + 6; }
    if (m.dx) { d.setFont('helvetica', 'bold'); d.setFontSize(10); o.setC(ACC); o.text('Diagnóstico / motivo:', M, y); d.setFont('helvetica', 'normal'); o.setC(INK); d.setFontSize(10.5); let yy = y; d.splitTextToSize(String(m.dx), W - 2 * M - 42).forEach(x => { o.text(x, M + 42, yy); yy += 5; }); y = yy + 2; }
    d.setFont('helvetica', 'bold'); d.setFontSize(10); o.setC(ACC); o.text('Fecha:', M, y + 3); d.setFont('helvetica', 'normal'); o.setC(INK); o.text(m.date + '   ·   N.º ' + m.num, M + 14, y + 3);
    /* firma y sello, a la derecha y chicos */
    const sy = Math.max(y + 16, H - 78), sx = W - M - 74;
    if (sy > H - 40) { d.addPage(); }
    const y0 = sy > H - 40 ? M + 20 : sy;
    if (m.firma) img(m.firma, sx, y0, 34, 16); if (m.sello) img(m.sello, sx + 36, y0 - 2, 38, 19);
    d.setDrawColor(60, 70, 75); d.setLineWidth(0.25); d.line(sx, y0 + 20, W - M, y0 + 20);
    d.setFont('helvetica', 'bold'); d.setFontSize(8.5); o.setC(INK); o.text(m.pro.name || '', sx, y0 + 24.5); d.setFont('helvetica', 'normal'); d.setFontSize(7.5); o.setC(MUT); o.text([m.mat, 'Firma electrónica registrada'].filter(Boolean).join(' · '), sx, y0 + 28.5);
    if (m.nota) { d.setFontSize(7.5); o.setC(MUT); d.splitTextToSize(m.nota, W - 2 * M - 80).forEach((x, i) => o.text(x, M, y0 + 8 + i * 3.6)); }
    /* pie */
    const pg = d.getNumberOfPages(); d.setPage(pg); d.setDrawColor(ACC[0], ACC[1], ACC[2]); d.setLineWidth(0.4); d.line(M, H - 20, W - M, H - 20);
    d.setFont('helvetica', 'normal'); d.setFontSize(8.5); o.setC(MUT); o.text([m.clinic, m.info].filter(Boolean).join(' · '), W / 2, H - 14.5, { align: 'center' });
    const slug = x => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    A.saveFile((m.kind === 'estudio' ? 'pedido-de-estudios-' : 'indicaciones-') + r.num.toLowerCase() + '-' + slug(m.pat.last || m.pat.name) + '.pdf', d.output('blob'));
  };

  /* 4) el botón de la pestaña */
  const tabPrev = A.render.rxTab;
  if (tabPrev) A.render.rxTab = pid => String(tabPrev(pid)).replace('data-act="rxNew">+ Nuevas indicaciones', 'data-act="rxChoose">+ Nueva indicación o pedido');

  const css = document.createElement('style'); css.id = 'ovApp171';
  css.textContent = '.rxk-list{display:grid;gap:10px}.rxk{display:block;text-align:left;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--surface);color:var(--ink);cursor:pointer}.rxk b{display:block;font-size:16px}.rxk small{display:block;color:var(--ink-2);margin-top:4px;font-size:13px}.rxk:hover{border-color:var(--accent)}' +
    '.rxx-g{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--ink-2);margin:12px 0 6px}.rxx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px}' +
    '.rxx-it{display:flex;align-items:center;justify-content:flex-start;gap:10px;margin:0;padding:9px 10px;border:1px solid var(--line);border-radius:10px;background:var(--surface);cursor:pointer;font-size:14px;line-height:1.25;color:var(--ink);text-align:left}' +
    '.rxx-it input{flex:0 0 20px;width:20px;height:20px;margin:0;accent-color:var(--accent)}.rxx-it span{flex:1;text-align:left}.rxx-it:has(input:checked){border-color:var(--accent);background:var(--accent-soft)}.rxr{position:relative;padding:22px 22px 14px;background:#fff;color:#14232a;font-size:14px;line-height:1.35}.rxr-top{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;padding-bottom:10px;border-bottom:2px solid #0f6f78}.rxr-name{font-size:21px;font-weight:800;color:#0f6f78}.rxr-spec{font-size:11px;letter-spacing:.14em;text-transform:uppercase;margin-top:2px}.rxr-mat{font-size:12px;color:#60747c;margin-top:2px}.rxr-clin{max-width:46%;text-align:right}.rxr-clin img{max-height:56px;max-width:100%;object-fit:contain}.rxr-pat{margin:14px 0 6px}.rxr-2{display:grid;grid-template-columns:1fr 1fr;gap:14px}.rxr-f{display:flex;gap:6px;align-items:baseline;border-bottom:1px solid #bec8cc;padding:4px 0;font-size:13px}.rxr-f span{color:#60747c;font-size:12px}.rxr-main{min-height:120px;margin:16px 0 10px}.rxr-head{font-size:15px;font-weight:800;color:#0f6f78}.rxr-main ul{margin:8px 0 0;padding-left:20px}.rxr-main li{margin:3px 0}.rxr-obs{color:#60747c;margin:8px 0 0}.rxr-dx,.rxr-date{margin:6px 0;font-size:13px}.rxr-dx span,.rxr-date span{font-weight:700;color:#0f6f78}.rxr-sign{width:62%;margin:14px 0 0 auto;text-align:left}.rxr-imgs{display:flex;gap:8px;align-items:flex-end;min-height:56px}.rxr-imgs img{max-height:56px;max-width:48%;object-fit:contain}.rxr-line{border-top:1px solid #3c464b;margin-top:2px}.rxr-sign small{display:block;font-size:11px;color:#60747c;margin-top:3px}.rxr-nota{font-size:11px;color:#60747c;margin:10px 0 0}.rxr-foot{margin-top:14px;padding-top:6px;border-top:2px solid #0f6f78;text-align:center;font-size:11px;color:#60747c}.rxx-prev p{margin:0 0 4px}.rxx-prev ul{margin:0 0 4px}';
  document.body.appendChild(css);
})();
