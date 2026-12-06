/* ===== 1.84: Indicaciones y recetas: además de medicamentos, indicaciones libres (cuidados, cómo tomar algo) y pedidos de estudios (panorámica, etc.); se firman, se sellan, se descargan en PDF y se mandan por WhatsApp ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc, MF = A.modalFns, $ = q => document.querySelector(q);
  const GROUPS = [
    ['Radiografías', ['Radiografía panorámica', 'Radiografía periapical', 'Radiografía bite-wing (aleta de mordida)', 'Radiografía oclusal', 'Serie periapical completa (status radiográfico)', 'Radiografía de mano y muñeca (edad ósea)']],
    ['Telerradiografía y ortodoncia', ['Telerradiografía de perfil', 'Telerradiografía frontal', 'Cefalometría de Ricketts', 'Cefalometría de Gianni Pistoni', 'Cefalometría de Steiner', 'Cefalometría de McNamara', 'Cefalometría de Jarabak', 'Cefalometría de Tweed', 'Cefalometría de Downs', 'Cefalometría computada (análisis a elección del profesional)', 'Fotos extraorales (frente, perfil y sonrisa)', 'Fotos intraorales (arcadas, oclusión y laterales)', 'Modelos de estudio o escaneo intraoral']],
    ['Tomografías', ['Tomografía computada Cone Beam (CBCT) maxilar superior', 'Tomografía computada Cone Beam (CBCT) maxilar inferior', 'Tomografía computada Cone Beam (CBCT) de ambos maxilares', 'Tomografía de ATM', 'Tomografía de senos paranasales']],
    ['Laboratorio y otros', ['Hemograma completo', 'Glucemia', 'Hemoglobina glicosilada (HbA1c)', 'Coagulograma (tiempo de protrombina y KPTT)', 'Serologías (HIV, hepatitis B y C)', 'Biopsia / anatomía patológica', 'Interconsulta médica (apto cardiológico)']]
  ];
  const STUDIES = [].concat.apply([], GROUPS.map(g => g[1]));
  const ix = n => STUDIES.indexOf(n);
  /* pedidos armados: tocás uno y se tildan los estudios y se escribe el diagnóstico */
  const PRE = [
    ['Implante', 'Planificación de implante dental', ['Radiografía panorámica', 'Tomografía computada Cone Beam (CBCT) maxilar superior']],
    ['Ortodoncia', 'Diagnóstico de ortodoncia', ['Radiografía panorámica', 'Telerradiografía de perfil', 'Cefalometría de Ricketts', 'Fotos extraorales (frente, perfil y sonrisa)', 'Fotos intraorales (arcadas, oclusión y laterales)']],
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
    if (A.proStamp && !A.proStamp(rx.pro).img) { S.modal = { type: 'rxPad', pid, id: rx.id, saveCred: false }; A.renderModal(); }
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
      return { title: 'Pedido de estudios ' + rx.num, lead: '', rxId: rx.id, sections: sec };
    }
    sec.push({ h: 'Indicaciones', list: String(rx.notes || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean) });
    return { title: (rx.title || 'Indicaciones para el paciente') + ' ' + rx.num, lead: '', rxId: rx.id, sections: sec };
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

  /* ---------- firma y sello del profesional ---------- */
  A.proStamp = id => { const p = A.PRO(id) || {}, cr = (A.credPick ? A.credPick(p) : p.cred) || {}; return { img: cr.firma || undefined, stamp: cr.sello || undefined }; };
  A.stampByName = sg => { if (!sg || !/profesional/i.test(sg.role || '')) return undefined; const p = (A.PROS || []).filter(x => x && x.name === sg.name)[0]; return p ? A.proStamp(p.id).stamp : undefined; };
  const rxOf = (pid, id) => ((A.pd(pid) || {}).rx || []).filter(x => x.id === id)[0];
  const strokesSvg = st => '<svg viewBox="0 0 600 170" aria-hidden="true" style="height:54px;max-width:48%">' + (st || []).map(s => '<path d="' + esc(s) + '" fill="none" stroke="#14232a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>').join('') + '</svg>';

  /* ---------- el papel como un recetario: paciente, lo que se solicita, diagnóstico, fecha y, a la derecha y chicos, firma y sello ---------- */
  function model(r, pid) {
    const pat = A.PAT(pid) || {}, pro = A.PRO(r.pro) || {}, kind = r.kind === 'estudio' || r.kind === 'indic' ? r.kind : 'med';
    let head, lines, obs = '';
    if (kind === 'estudio') { head = 'Se solicita:'; lines = r.items.map(i => i.name); if (r.zone) lines.push('Zona o pieza: ' + r.zone); obs = r.notes || ''; }
    else if (kind === 'indic') { head = r.title || 'Indicaciones'; lines = String(r.notes || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean); }
    else { head = 'Rp/'; lines = r.items.map(i => i.name + (i.pos ? ' — ' + i.pos : '') + (i.dur ? ' durante ' + i.dur : '') + (i.qty ? ' (' + i.qty + ')' : '')); obs = r.notes || ''; }
    const CF = A.CFG || {}, st = A.proStamp(r.pro);
    return { kind, head, lines, obs, dx: r.dx || '', date: A.fmtDMY(r.date), num: r.num, pat, pro, firma: r.padFirma || st.img, sello: st.stamp,
      spec: pro.spec || pro.esp || 'Odontología', mat: pro.mat || '', clinic: A.CLINIC || '', logo: CF.logo && CF.logo.src, info: [CF.addr, CF.phone ? 'Tel. ' + CF.phone : ''].filter(Boolean).join(' · '),
      nota: kind === 'med' ? 'No es una receta: no sirve para retirar medicamentos en farmacia.' : '' };
  }
  function paper(r, pid, sig) {
    const m = model(r, pid), f = (l, v) => '<div class="rxr-f"><span>' + l + '</span><b>' + esc(v || '') + '</b></div>';
    const firma = sig && sig.strokes ? strokesSvg(sig.strokes) : (m.firma ? '<img src="' + esc(m.firma) + '" alt="Firma del profesional">' : '');
    return '<div class="docpaper rxr">' +
      '<div class="rxr-top"><div><div class="rxr-name">' + esc(m.pro.name || '') + '</div><div class="rxr-spec">' + esc(m.spec) + '</div>' + (m.mat ? '<div class="rxr-mat">' + esc(m.mat) + '</div>' : '') + '</div>' +
      '<div class="rxr-clin">' + (m.logo ? '<img src="' + esc(m.logo) + '" alt="">' : '<b>' + esc(m.clinic) + '</b>') + '</div></div>' +
      '<div class="rxr-pat">' + f('Paciente:', m.pat.name) + '<div class="rxr-2">' + f('DNI:', m.pat.dni) + f('Edad:', m.pat.age ? m.pat.age + ' años' : '') + '</div></div>' +
      '<div class="rxr-main"><div class="rxr-head">' + esc(m.head) + '</div>' + (m.lines.length ? '<ul>' + m.lines.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') + (m.obs ? '<p class="rxr-obs">' + esc(m.obs) + '</p>' : '') + '</div>' +
      (m.dx ? '<div class="rxr-dx"><span>Diagnóstico:</span> ' + esc(m.dx) + '</div>' : '') +
      '<div class="rxr-date"><span>Fecha:</span> ' + esc(m.date) + '</div>' +
      '<div class="rxr-sign"><div class="rxr-imgs">' + firma + (m.sello ? '<img src="' + esc(m.sello) + '" alt="Sello del profesional">' : '') + '</div><div class="rxr-line"></div><small>Firma y sello</small></div>' +
      (m.nota ? '<p class="rxr-nota">' + esc(m.nota) + '</p>' : '') +
      (m.info ? '<div class="rxr-foot">' + esc(m.clinic) + ' · ' + esc(m.info) + '</div>' : '') + '</div>';
  }
  const paperPrev = A.docPaperHTML;
  A.docPaperHTML = function (body, pat, meta) {
    if (meta && meta.rx) { const pid = (S.modal && S.modal.pid) || (pat && pat.id); return paper(meta.rx, pid); }
    if (body && body.rxId) {    /* ya firmado con el dedo: se ve como el recetario, con esa firma */
      const pid = (S.modal && S.modal.pid) || (pat && pat.id), r = rxOf(pid, body.rxId), sg = ((meta && meta.sigs) || []).filter(x => /profesional/i.test(x.role || ''))[0];
      if (r) return paper(r, pid, sg && sg.strokes ? { strokes: sg.strokes } : null);
    }
    return paperPrev.apply(this, arguments);
  };

  /* el PDF con el mismo formato */
  function drawRx(r, pid, sig) {
    if (!A.pdfDoc_) return null; const o = A.pdfDoc_('Indicaciones ' + r.num); if (!o) return null;
    const d = o.d, W = o.W, M = o.M, H = 297, m = model(r, pid), ACC = [15, 111, 120], INK = [20, 35, 42], MUT = [96, 116, 124];
    const img = (data, x, y, w, h, right) => { try { const pr = d.getImageProperties(data), k = Math.min(w / pr.width, h / pr.height), iw = pr.width * k, ih = pr.height * k; d.addImage(data, /jpe?g/i.test(String(data).slice(0, 30)) ? 'JPEG' : 'PNG', right ? x + w - iw : x + (w - iw) / 2, y + (h - ih) / 2, iw, ih, undefined, 'FAST'); return true; } catch (e) { return false; } };
    d.setFont('helvetica', 'bold'); d.setFontSize(20); o.setC(ACC); o.text(m.pro.name || '', M, 24);
    d.setFont('helvetica', 'normal'); d.setFontSize(9); o.setC(INK); if (d.setCharSpace) d.setCharSpace(1.2); o.text(String(m.spec).toUpperCase(), M, 30); if (d.setCharSpace) d.setCharSpace(0);
    if (m.mat) { d.setFontSize(8.5); o.setC(MUT); o.text(m.mat, M, 35); }
    if (!(m.logo && img(m.logo, W - M - 48, 12, 48, 22, true))) { d.setFont('helvetica', 'bold'); d.setFontSize(12); o.setC(ACC); o.text(m.clinic, W - M, 22, { align: 'right' }); }
    d.setDrawColor(ACC[0], ACC[1], ACC[2]); d.setLineWidth(0.6); d.line(M, 41, W - M, 41);
    const field = (lbl, val, x, y, w) => { d.setFont('helvetica', 'normal'); d.setFontSize(9); o.setC(MUT); o.text(lbl, x, y); const lw = d.getTextWidth(lbl) + 2; d.setFont('helvetica', 'bold'); d.setFontSize(10.5); o.setC(INK); o.text(String(val || ''), x + lw, y); d.setDrawColor(190, 200, 204); d.setLineWidth(0.2); d.line(x + lw, y + 1.6, x + w, y + 1.6); };
    const half = (W - 2 * M - 8) / 2;
    field('Paciente:', m.pat.name, M, 52, W - 2 * M); field('DNI:', m.pat.dni, M, 61, half); field('Edad:', m.pat.age ? m.pat.age + ' años' : '', M + half + 8, 61, half);
    let y = 80; d.setFont('helvetica', 'bold'); d.setFontSize(m.kind === 'med' ? 26 : 13); o.setC(ACC); o.text(m.head, M, y + (m.kind === 'med' ? 3 : 0)); y += m.kind === 'med' ? 12 : 8;
    d.setFont('helvetica', 'normal'); d.setFontSize(11); o.setC(INK);
    m.lines.forEach(l => { const ls = d.splitTextToSize(String(l), W - 2 * M - 8); if (y + ls.length * 5.4 > H - 80) { d.addPage(); y = M + 6; } o.text(m.kind === 'indic' ? '•' : '-', M + 2, y); ls.forEach(x => { o.text(x, M + 8, y); y += 5.4; }); y += 1.5; });
    if (m.obs) { y += 2; d.setFontSize(10); o.setC(MUT); d.splitTextToSize(String(m.obs), W - 2 * M).forEach(x => { o.text(x, M, y); y += 5; }); }
    y += 8; if (y > H - 70) { d.addPage(); y = M + 6; }
    if (m.dx) { d.setFont('helvetica', 'bold'); d.setFontSize(10); o.setC(ACC); o.text('Diagnóstico:', M, y); d.setFont('helvetica', 'normal'); o.setC(INK); d.setFontSize(10.5); let yy = y; d.splitTextToSize(String(m.dx), W - 2 * M - 28).forEach(x => { o.text(x, M + 28, yy); yy += 5; }); y = yy + 2; }
    d.setFont('helvetica', 'bold'); d.setFontSize(10); o.setC(ACC); o.text('Fecha:', M, y + 3); d.setFont('helvetica', 'normal'); o.setC(INK); o.text(m.date, M + 14, y + 3);
    /* firma y sello: a la derecha, chicos, arriba de una línea */
    const lastY = y + 3; let y0 = Math.max(lastY + 18, H - 70); if (y0 > H - 40) { d.addPage(); y0 = M + 20; }
    const sx = W - M - 64;
    if (sig && sig.strokes) { d.setDrawColor(20, 35, 42); d.setLineWidth(0.4); d.setLineCap('round'); d.setLineJoin('round'); const kx = 30 / 600, ky = 14 / 170; sig.strokes.forEach(st => { const pts = st.replace(/[ML]/g, ' ').trim().split(/\s+/).map(Number), rel = []; for (let j = 2; j + 1 < pts.length; j += 2) rel.push([(pts[j] - pts[j - 2]) * kx, (pts[j + 1] - pts[j - 1]) * ky]); if (rel.length) d.lines(rel, sx + pts[0] * kx, y0 + pts[1] * ky, [1, 1], 'S', false); }); }
    else if (m.firma) img(m.firma, sx, y0, 30, 14);
    if (m.sello) img(m.sello, sx + 31, y0 - 3, 33, 18);
    d.setDrawColor(60, 70, 75); d.setLineWidth(0.25); d.line(sx, y0 + 17, W - M, y0 + 17);
    d.setFont('helvetica', 'normal'); d.setFontSize(7.5); o.setC(MUT); o.text('Firma y sello', sx + 32, y0 + 21, { align: 'center' });
    if (m.nota) { d.setFontSize(7.5); o.setC(MUT); o.text(m.nota, M, y0 + 17); }
    const pg = d.getNumberOfPages(); d.setPage(pg); d.setDrawColor(ACC[0], ACC[1], ACC[2]); d.setLineWidth(0.4); d.line(M, H - 20, W - M, H - 20);
    d.setFont('helvetica', 'normal'); d.setFontSize(8.5); o.setC(MUT); o.text([m.clinic, m.info].filter(Boolean).join(' · '), W / 2, H - 14.5, { align: 'center' });
    const slug = x => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return A.saveFile((m.kind === 'estudio' ? 'pedido-de-estudios-' : 'indicaciones-') + r.num.toLowerCase() + '-' + slug(m.pat.last || m.pat.name) + '.pdf', d.output('blob'));
  }
  const pdfPrev = A.acts.pdfRx;
  A.acts.pdfRx = function (el) {
    const pid = S.modal && S.modal.pid ? S.modal.pid : S.fichaPid, r = rxOf(pid, el.getAttribute('data-id'));
    if (!r || r.docId || !A.pdfDoc_) return pdfPrev.apply(this, arguments);
    return drawRx(r, pid, null);
  };
  const docPdfPrev = A.pdfOfDoc;   /* el ya firmado con el dedo */
  if (docPdfPrev) A.pdfOfDoc = function (pid, d) {
    if (d && d.kind === 'rx' && d.body && d.body.rxId && A.pdfDoc_) { const r = rxOf(pid, d.body.rxId), sg = (d.sigs || []).filter(x => /profesional/i.test(x.role || ''))[0]; if (r) return drawRx(r, pid, sg && sg.strokes ? { strokes: sg.strokes } : null); }
    return docPdfPrev.apply(this, arguments);
  };

  /* ---------- firmar en pantalla (solo el profesional): para este documento o, si se tilda, para todos ---------- */
  let used = false;
  A.acts.rxPadOpen = el => { used = false; S.modal = { type: 'rxPad', pid: (S.modal && S.modal.pid) || S.fichaPid, id: el.getAttribute('data-id'), saveCred: false }; A.renderModal(); };
  MF.rxPad = m => {
    const r = rxOf(m.pid, m.id); if (!r) return '';
    return A.modalShell('Firmá el documento', '<p class="hint" style="margin-top:0">Firmá con el dedo o el mouse, como ' + esc((A.PRO(r.pro) || {}).name || 'el profesional') + '. Es tu firma electrónica registrada en este documento.</p>' +
      '<canvas id="rxpCv" width="600" height="200" style="width:100%;height:auto;aspect-ratio:3/1;background:#fff;border:1px solid var(--line);border-radius:12px;touch-action:none"></canvas>' +
      '<div class="row-btns" style="margin-top:8px;justify-content:space-between"><button class="btn small" data-act="rxPadClear">Borrar y repetir</button><label class="chk"><input type="checkbox" id="rxpSave"> Guardar esta firma para los próximos documentos</label></div><div id="rxpMsg" class="hint"></div>',
      '<button class="btn" data-act="rxPadSkip">Más tarde</button><button class="btn primary" data-act="rxPadOk">Listo, firmar</button>');
  };
  function padInit() {
    const c = $('#rxpCv'); if (!c || c.getAttribute('data-i')) return; c.setAttribute('data-i', '1'); used = false;
    const x = c.getContext('2d'); x.lineWidth = 3.4; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#14232a'; let on = false;
    const pos = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) * c.width / b.width, (e.clientY - b.top) * c.height / b.height]; };
    c.addEventListener('pointerdown', e => { on = true; used = true; try { c.setPointerCapture(e.pointerId); } catch (z) { /* nada */ } const p = pos(e); x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] + 0.1, p[1] + 0.1); x.stroke(); e.preventDefault(); });
    c.addEventListener('pointermove', e => { if (!on) return; const p = pos(e); x.lineTo(p[0], p[1]); x.stroke(); x.beginPath(); x.moveTo(p[0], p[1]); e.preventDefault(); });
    const end = () => { on = false; }; c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  }
  let busy = false;
  new MutationObserver(() => { if (busy) return; busy = true; requestAnimationFrame(() => { busy = false; try { padInit(); } catch (e) { /* nada */ } }); }).observe(document.body, { childList: true, subtree: true });
  A.acts.rxPadClear = () => { const c = $('#rxpCv'); if (c) { c.getContext('2d').clearRect(0, 0, c.width, c.height); used = false; } };
  A.acts.rxPadSkip = () => { const m = S.modal; S.modal = { type: 'rxView', pid: m.pid, id: m.id }; A.renderModal(); };
  A.acts.rxPadOk = () => {
    const m = S.modal, c = $('#rxpCv'), r = rxOf(m.pid, m.id); if (!c || !r) return;
    const x = c.getContext('2d'), id = x.getImageData(0, 0, c.width, c.height), dd = id.data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let i = 3, p = 0; i < dd.length; i += 4, p++) if (dd[i] > 40) { const px = p % c.width, py = (p / c.width) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
    if (x1 - x0 < 20 || y1 - y0 < 10) { $('#rxpMsg').className = 'hint bad'; $('#rxpMsg').textContent = 'Falta tu firma: dibujala en el recuadro.'; return; }
    const pad = 6; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(c.width - 1, x1 + pad); y1 = Math.min(c.height - 1, y1 + pad);
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    const url = o.toDataURL('image/png'), keep = !!($('#rxpSave') || {}).checked;
    r.padFirma = url; r.padAt = new Date().toISOString();
    if (keep) { const p = A.PRO(r.pro); if (p) { p.cred = p.cred || {}; p.cred.firma = url; if (A.credStamp) A.credStamp(p); A.save(); } }
    A.touchPd(m.pid); S.modal = { type: 'rxView', pid: m.pid, id: r.id }; A.renderModal(); A.refresh(); A.renderModal(); A.toast('Documento firmado.');
  };
  /* al guardar, si el profesional no tiene firma cargada, se la pedimos en pantalla */
  const askPad = (pid, rx) => { if (rx && !A.proStamp(rx.pro).img) { S.modal = { type: 'rxPad', pid, id: rx.id, saveCred: false }; used = false; A.renderModal(); } };
  const saveMed = A.acts.rxSave;
  A.acts.rxSave = function () { const r = saveMed.apply(this, arguments); try { const pid = S.modal && S.modal.pid; if (S.modal && S.modal.type === 'rxView' && pid) askPad(pid, (A.pd(pid).rx || [])[0]); } catch (e) { /* nada */ } return r; };

  const view2 = MF.rxView;
  MF.rxView = function (m) {
    let h = view2.apply(this, arguments); if (typeof h !== 'string' || !h) return h;
    const r = rxOf(m.pid, m.id); if (!r) return h;
    const st = A.proStamp(r.pro);
    if (!r.docId) h = h.replace('<button class="btn primary" data-act="rxWa"', '<button class="btn" data-act="rxPadOpen" data-id="' + esc(r.id) + '">' + (r.padFirma || st.img ? 'Firmar de nuevo en pantalla' : 'Firmar en pantalla') + '</button><button class="btn primary" data-act="rxWa"');
    if (!r.padFirma && !st.img && !st.stamp) h = h.replace('<div class="docpaper rxr">', '<div class="hint warn">Todavía no hay firma ni sello. Firmalo en pantalla (botón de abajo) o cargá el sello en Ajustes › Profesionales.</div><div class="docpaper rxr">');
    return h;
  };

  /* 4) el botón de la pestaña */
  const tabPrev = A.render.rxTab;
  if (tabPrev) A.render.rxTab = pid => String(tabPrev(pid)).replace('data-act="rxNew">+ Nuevas indicaciones', 'data-act="rxChoose">+ Nueva indicación o pedido');

  const css = document.createElement('style'); css.id = 'ovApp171';
  css.textContent = '.rxk-list{display:grid;gap:10px}.rxk{display:block;text-align:left;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--surface);color:var(--ink);cursor:pointer}.rxk b{display:block;font-size:16px}.rxk small{display:block;color:var(--ink-2);margin-top:4px;font-size:13px}.rxk:hover{border-color:var(--accent)}' +
    '.rxx-g{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--ink-2);margin:12px 0 6px}.rxx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px}' +
    '.rxx-it{display:flex;align-items:center;justify-content:flex-start;gap:10px;margin:0;padding:9px 10px;border:1px solid var(--line);border-radius:10px;background:var(--surface);cursor:pointer;font-size:14px;line-height:1.25;color:var(--ink);text-align:left}' +
    '.rxx-it input{flex:0 0 20px;width:20px;height:20px;margin:0;accent-color:var(--accent)}.rxx-it span{flex:1;text-align:left}.rxx-it:has(input:checked){border-color:var(--accent);background:var(--accent-soft)}.rxr{position:relative;background:#fff;color:#14232a;border:1px solid #cfd8dc;border-radius:6px;padding:22px 22px 14px;font-family:Inter,Arial,sans-serif;font-size:13px;line-height:1.45;min-height:420px}' +
    '.rxr-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;border-bottom:2px solid #0f6f78;padding-bottom:10px}.rxr-name{font-size:19px;font-weight:700;color:#0f6f78}.rxr-spec{font-size:11px;letter-spacing:.14em;text-transform:uppercase}.rxr-mat{font-size:11px;color:#60747c}.rxr-clin img{max-height:46px;max-width:140px}.rxr-clin b{color:#0f6f78}' +
    '.rxr-pat{margin-top:12px}.rxr-2{display:grid;grid-template-columns:1fr 1fr;gap:14px}.rxr-f{display:flex;gap:6px;border-bottom:1px solid #c3ced2;padding:3px 0;margin-top:4px}.rxr-f span{color:#60747c}.rxr-f b{flex:1}' +
    '.rxr-main{margin-top:18px;min-height:110px}.rxr-head{font-size:17px;font-weight:700;color:#0f6f78;margin-bottom:6px}.rxr-main ul{margin:0;padding-left:20px}.rxr-main li{margin:2px 0}.rxr-obs{margin:8px 0 0;color:#60747c;font-size:12px}' +
    '.rxr-dx{margin-top:12px}.rxr-dx span,.rxr-date span{font-weight:700;color:#0f6f78}.rxr-date{margin-top:6px}' +
    '.rxr-sign{margin:14px 0 0 auto;width:210px;text-align:center}.rxr-imgs{display:flex;justify-content:flex-end;align-items:flex-end;gap:6px;min-height:46px}.rxr-imgs img{max-height:50px;max-width:48%;object-fit:contain;background:transparent}.rxr-line{border-top:1px solid #3c474b;margin-top:2px}.rxr-sign small{font-size:10px;color:#60747c}' +
    '.rxr-nota{font-size:10.5px;color:#60747c;margin:8px 0 0}.rxr-foot{margin-top:12px;border-top:1px solid #0f6f78;padding-top:6px;text-align:center;font-size:10.5px;color:#60747c}';
  document.body.appendChild(css);
})();
