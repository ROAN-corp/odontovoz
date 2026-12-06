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
    return h.replace('<div class="docpaper">', '<div class="hint warn">Todavía no hay firma ni sello cargados para ' + esc((A.PRO(r.pro) || {}).name || 'el profesional') + '. Cargalos en Ajustes › Profesionales y van a salir solos en el papel y en el PDF.</div><div class="docpaper">');
  };

  /* 4) el botón de la pestaña */
  const tabPrev = A.render.rxTab;
  if (tabPrev) A.render.rxTab = pid => String(tabPrev(pid)).replace('data-act="rxNew">+ Nuevas indicaciones', 'data-act="rxChoose">+ Nueva indicación o pedido');

  const css = document.createElement('style'); css.id = 'ovApp171';
  css.textContent = '.rxk-list{display:grid;gap:10px}.rxk{display:block;text-align:left;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--surface);color:var(--ink);cursor:pointer}.rxk b{display:block;font-size:16px}.rxk small{display:block;color:var(--ink-2);margin-top:4px;font-size:13px}.rxk:hover{border-color:var(--accent)}' +
    '.rxx-g{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--ink-2);margin:12px 0 6px}.rxx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px}' +
    '.rxx-it{display:flex;align-items:center;justify-content:flex-start;gap:10px;margin:0;padding:9px 10px;border:1px solid var(--line);border-radius:10px;background:var(--surface);cursor:pointer;font-size:14px;line-height:1.25;color:var(--ink);text-align:left}' +
    '.rxx-it input{flex:0 0 20px;width:20px;height:20px;margin:0;accent-color:var(--accent)}.rxx-it span{flex:1;text-align:left}.rxx-it:has(input:checked){border-color:var(--accent);background:var(--accent-soft)}.rxx-prev p{margin:0 0 4px}.rxx-prev ul{margin:0 0 4px}';
  document.body.appendChild(css);
})();
