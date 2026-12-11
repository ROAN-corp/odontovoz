/* ===== 1.97: Derivaciones: solapa nueva en la ficha para derivar al paciente a cualquier especialidad (odontológica o médica), con PDF y WhatsApp; la evolución «derivo…» ofrece cargarla; aviso si cobrás algo de otra especialidad ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, esc = A.esc, $ = q => document.querySelector(q);
  if (!A.render || !A.pdfDoc_) return;
  const dmy = d => (A.fmtDMY && d ? A.fmtDMY(d) : d || '');
  /* [clave, nombre, palabras que la reconocen en la evolución, tipo] */
  const SPECS = [
    ['endo', 'Endodoncia', /endo|conducto/, 'od'], ['orto', 'Ortodoncia / ortopedia', /ortod|ortop|bracket|aparatolog|alineador/, 'od'], ['impl', 'Implantología', /implant/, 'od'],
    ['perio', 'Periodoncia', /periodon|encia|gingiv/, 'od'], ['cir', 'Cirugía bucomaxilofacial', /cirug|cordal|muela de juicio|quiste|biopsia|bucomax/, 'od'], ['pedi', 'Odontopediatría', /odontopedia|pediatr|\bnino/, 'od'],
    ['prot', 'Prótesis / rehabilitación', /protesis|rehabilit|corona|puente/, 'od'], ['oper', 'Operatoria / odontología general', /operatoria|odontolog\w* general/, 'od'], ['rx', 'Diagnóstico por imágenes (tomografía, radiografía)', /tomograf|panoramic|imagen|\brx\b|radiograf/, 'od'],
    ['atm', 'ATM / trastornos temporomandibulares', /\batm\b|temporomand|bruxismo/, 'od'], ['pat', 'Patología bucal / medicina oral', /patolog|medicina oral|lesion/, 'od'],
    ['cardio', 'Cardiología', /cardiolog|cardiaco|corazon/, 'med'], ['endoc', 'Endocrinología / diabetes', /endocrin|diabet/, 'med'], ['hema', 'Hematología', /hematolog|coagul/, 'med'], ['clin', 'Clínica médica', /clinic\w* medic|medico clinico|clinico/, 'med'],
    ['orl', 'Otorrinolaringología', /otorrino|\borl\b|sinus/, 'med'], ['onco', 'Oncología', /oncolog/, 'med'], ['nutri', 'Nutrición', /nutri/, 'med'], ['fono', 'Fonoaudiología', /fonoaud/, 'med'], ['kine', 'Kinesiología', /kinesio/, 'med'],
    ['psi', 'Psicología / psiquiatría', /psicolog|psiquiat/, 'med'], ['gine', 'Ginecología / obstetricia', /ginecolog|obstetr|embaraz/, 'med'], ['otra', 'Otra especialidad', /$^/, 'med']
  ];
  const KINDS = ['Interconsulta / evaluación', 'Tratamiento', 'Estudio complementario', 'Autorización o riesgo quirúrgico', 'Segunda opinión', 'Contrarreferencia (devolución al colega)'];
  const STATES = ['Planificada', 'Pendiente', 'Enviada', 'Atendida', 'Cerrada'];
  const URG = ['Normal', 'Preferente', 'Urgente'];
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const specName = k => (SPECS.filter(s => s[0] === k)[0] || SPECS[SPECS.length - 1])[1];
  const guess = txt => { const t = norm(txt); const h = SPECS.filter(s => s[0] !== 'otra' && s[2].test(t))[0]; return h ? h[0] : 'otra'; };
  const D = pid => { const pd = A.pd(pid); return pd.derivs || (pd.derivs = []); };
  const proOf = pid => A.PRO((A.PAT(pid) || {}).pro) || {};
  const opts = (L, v) => L.map(x => '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>').join('');
  const specOpts = v => ['od', 'med'].map(t => '<optgroup label="' + (t === 'od' ? 'Odontología' : 'Medicina') + '">' + SPECS.filter(s => s[3] === t).map(s => '<option value="' + s[0] + '"' + (s[0] === v ? ' selected' : '') + '>' + esc(s[1]) + '</option>').join('') + '</optgroup>').join('');

  /* ---- solapa ---- */
  A.render.derivTab = pid => {
    const L = D(pid).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    return '<div class="dv-wrap"><section class="card"><h2>Derivaciones <span class="count">' + L.length + '</span></h2><p class="hint">Derivá al paciente a otro profesional (odontólogo o médico) con un informe en PDF para que sepa qué tiene que hacer: endodoncia, ortodoncia, implantes, interconsulta con el cardiólogo, lo que necesites. Lo que derivás <b>no se cobra</b> y queda anotado en la historia clínica.</p>' +
      '<div class="row-btns"><button class="btn primary" data-act="dvNew">+ Nueva derivación</button></div>' +
      (L.length ? '<ul class="dv-list">' + L.map(x => '<li class="dv-it dv-' + esc(x.state || 'Pendiente') + '"><div class="dv-top"><b>' + esc(specName(x.spec)) + '</b><span class="dv-badge">' + esc(x.state || 'Pendiente') + '</span>' + (x.urg && x.urg !== 'Normal' ? '<span class="dv-urg">' + esc(x.urg) + '</span>' : '') + '</div>' +
        '<div class="dv-meta">' + dmy(x.date) + ' · ' + esc(x.kind || '') + (x.to ? ' · Para: ' + esc(x.to) : '') + (x.tooth ? ' · Pieza ' + esc(x.tooth) : '') + '</div>' +
        '<div class="dv-why">' + esc(x.why || '') + '</div>' + (x.ask ? '<div class="dv-ask"><b>Se solicita:</b> ' + esc(x.ask) + '</div>' : '') + (x.resp ? '<div class="dv-ask"><b>Respuesta:</b> ' + esc(x.resp) + '</div>' : '') +
        '<div class="row-btns dv-btns"><button class="btn small" data-act="dvPdf" data-id="' + esc(x.id) + '">📄 PDF</button><button class="btn small" data-act="dvWa" data-id="' + esc(x.id) + '">WhatsApp</button><button class="btn small" data-act="dvEdit" data-id="' + esc(x.id) + '">Editar / respuesta</button>' +
        '<select class="dv-st" data-chg="dvState" data-id="' + esc(x.id) + '" aria-label="Estado de la derivación">' + opts(STATES, x.state || 'Pendiente') + '</select></div></li>').join('') + '</ul>' : '<div class="empty">Todavía no derivaste a este paciente. Tocá «+ Nueva derivación» o escribí «derivo…» en la evolución y la app te ofrece armarla.</div>') + '</section></div>';
  };

  /* ---- ventana ---- */
  const blank = (pid, o) => Object.assign({ id: A.uid(), date: A.today(), spec: 'endo', kind: KINDS[1], to: '', tooth: '', why: '', ask: '', urg: 'Normal', state: 'Pendiente', anam: true, sign: true, resp: '', fromPro: (proOf(pid) || {}).id }, o || {});
  A.acts.dvNew = () => { S.modal = { type: 'dv', pid: S.fichaPid, d: blank(S.fichaPid), isNew: true }; A.renderModal(); };
  A.acts.dvEdit = el => { const pid = S.fichaPid, x = D(pid).filter(i => i.id === el.getAttribute('data-id'))[0]; if (!x) return; S.modal = { type: 'dv', pid, d: JSON.parse(JSON.stringify(x)), isNew: false }; A.renderModal(); };
  MF.dv = m => {
    const d = m.d, cr = (A.credPick ? A.credPick(proOf(m.pid)) : proOf(m.pid).cred) || {};
    const f = (k, l, ph, rows) => '<div class="field"><label for="dv_' + k + '">' + l + '</label>' + (rows ? '<textarea id="dv_' + k + '" rows="' + rows + '" data-in="dvField" data-k="' + k + '" placeholder="' + esc(ph || '') + '">' + esc(d[k] || '') + '</textarea>' : '<input id="dv_' + k + '" data-in="dvField" data-k="' + k + '" value="' + esc(d[k] || '') + '" placeholder="' + esc(ph || '') + '">') + '</div>';
    const body = '<p class="m-lead">Armá la derivación: queda anotada en la historia clínica, <b>no se cobra</b> y podés mandarla en PDF o por WhatsApp.</p>' +
      '<div class="row2"><div class="field"><label for="dv_spec">Especialidad a la que derivás</label><select id="dv_spec" data-chg="dvField" data-k="spec">' + specOpts(d.spec) + '</select></div><div class="field"><label for="dv_kind">Tipo</label><select id="dv_kind" data-chg="dvField" data-k="kind">' + opts(KINDS, d.kind) + '</select></div></div>' +
      '<div class="row2">' + f('to', 'Para (profesional o institución)', 'Ej.: Dr. Gómez · Clínica del Sur') + f('tooth', 'Piezas (si corresponde)', 'Ej.: 36, 46') + '</div>' +
      f('why', 'Motivo / diagnóstico presuntivo', 'Ej.: Pulpitis irreversible en pieza 36, dolor espontáneo y a la percusión.', 3) +
      f('ask', 'Qué se solicita', 'Ej.: Evaluación y tratamiento de conducto. Devolver con informe y radiografía final.', 3) +
      '<div class="row2"><div class="field"><label for="dv_urg">Urgencia</label><select id="dv_urg" data-chg="dvField" data-k="urg">' + opts(URG, d.urg) + '</select></div><div class="field"><label for="dv_state">Estado</label><select id="dv_state" data-chg="dvField" data-k="state">' + opts(STATES, d.state) + '</select></div></div>' +
      (m.isNew ? '' : f('resp', 'Respuesta / contrarreferencia del colega', 'Lo que te informó el profesional al que derivaste', 3)) +
      '<label class="chk"><input type="checkbox" data-chg="dvFlag" data-k="anam"' + (d.anam ? ' checked' : '') + '> Incluir alertas, medicación y antecedentes importantes del paciente</label>' +
      '<label class="chk"><input type="checkbox" data-chg="dvFlag" data-k="sign"' + (d.sign ? ' checked' : '') + '> Poner mi sello y mi firma' + (cr.sello || cr.firma ? '' : ' <span class="muted">(todavía no los cargaste: Menú › Profesionales)</span>') + '</label><div id="dvMsg" class="m-msg"></div>';
    return A.modalShell(m.isNew ? 'Nueva derivación' : 'Derivación', body, '<button class="btn" data-act="closeModal">Cancelar</button>' + (m.isNew ? '' : '<button class="btn" data-act="dvDel">Anular</button>') + '<button class="btn" data-act="dvSave" data-k="wa">Guardar y WhatsApp</button><button class="btn" data-act="dvSave" data-k="pdf">Guardar y PDF</button><button class="btn primary" data-act="dvSave" data-k="">Guardar</button>');
  };
  A.ins.dvField = el => { if (S.modal && S.modal.type === 'dv') S.modal.d[el.getAttribute('data-k')] = el.value; };
  A.chg.dvField = A.ins.dvField;
  A.chg.dvFlag = el => { if (S.modal && S.modal.type === 'dv') S.modal.d[el.getAttribute('data-k')] = !!el.checked; };
  A.chg.dvState = el => { const x = D(S.fichaPid).filter(i => i.id === el.getAttribute('data-id'))[0]; if (!x) return; x.state = el.value; A.touchPd(S.fichaPid); A.refresh(); };

  /* ---- guardar: queda en la historia clínica como nota automática (no se cobra) ---- */
  A.acts.dvSave = el => {
    const m = S.modal; if (!m || m.type !== 'dv') return; const d = m.d, k = el && el.getAttribute ? el.getAttribute('data-k') : '';
    if (!String(d.why || '').trim() && !String(d.ask || '').trim()) { const o = $('#dvMsg'); if (o) o.textContent = 'Escribí el motivo o lo que se solicita.'; return; }
    const pid = m.pid, pd = A.pd(pid), L = D(pid), i = L.findIndex(x => x.id === d.id);
    if (i >= 0) L[i] = d; else { L.unshift(d); pd.notes.unshift({ id: A.uid(), date: d.date, pro: d.fromPro || (A.PAT(pid) || {}).pro, auto: true, text: 'Derivación a ' + specName(d.spec) + (d.to ? ' (' + d.to + ')' : '') + (d.tooth ? ' · pieza ' + d.tooth : '') + ': ' + (d.why || d.ask) + '. (No se cobra.)' }); }
    A.touchPd(pid); S.modal = null; A.renderModal(); S.fichaTab = 'deriv'; A.refresh(); A.toast('Derivación guardada en la historia clínica.');
    if (k === 'pdf') A.acts.dvPdf({ getAttribute: () => d.id }); else if (k === 'wa') A.acts.dvWa({ getAttribute: () => d.id });
  };
  A.acts.dvDel = () => { const m = S.modal; if (!m || m.type !== 'dv') return; const pd = A.pd(m.pid); pd.derivs = D(m.pid).filter(x => x.id !== m.d.id); A.touchPd(m.pid); S.modal = null; A.renderModal(); A.refresh(); A.toast('Derivación anulada.'); };

  /* ---- PDF ---- */
  function build(pid, d) {
    const pat = A.PAT(pid), pd = A.pd(pid), pro = A.PRO(d.fromPro) || proOf(pid), o = A.pdfDoc_('Derivación'); if (!o) return null; const dd = o.d;
    o.head('Derivación' + (d.urg && d.urg !== 'Normal' ? ' · ' + d.urg.toUpperCase() : ''), 'A: ' + specName(d.spec) + (d.to ? ' · ' + d.to : ''), pat, 'Fecha: ' + dmy(d.date));
    o.rows([].concat([['Tipo', d.kind || '']], d.tooth ? [['Piezas', d.tooth]] : []));
    if (d.why) { o.h('Motivo / diagnóstico presuntivo'); o.p(d.why); }
    if (d.ask) { o.h('Se solicita'); o.p(d.ask); }
    if (d.anam) {
      const hc = pd.hc || {}, al = A.alertsOf ? A.alertsOf(pid) : [], rows = [].concat(al.length ? [['Alertas', al.join(' · ')]] : [], hc.meds ? [['Medicación actual', hc.meds]] : [], hc.ant ? [['Antecedentes', hc.ant]] : []);
      if (rows.length) { o.h('Antecedentes importantes'); o.rows(rows); }
    }
    if (d.resp) { o.h('Respuesta / contrarreferencia'); o.p(d.resp); }
    o.need(50); o.y += 6; const cr = (A.credPick ? A.credPick(pro) : pro.cred) || {}, y0 = o.y, fit = (data, x, y, w, h) => { try { const pr = dd.getImageProperties(data), r = Math.min(w / pr.width, h / pr.height), iw = pr.width * r, ih = pr.height * r; dd.addImage(data, 'PNG', x + (w - iw) / 2, y + (h - ih) / 2, iw, ih, undefined, 'FAST'); } catch (e) { /* nada */ } };
    if (d.sign) { if (cr.firma) fit(cr.firma, o.M, y0, 60, 22); if (cr.sello) fit(cr.sello, o.M + 80, y0 - 2, 62, 26); }
    dd.setDrawColor(60, 70, 75); dd.setLineWidth(0.25); dd.line(o.M, y0 + 26, o.M + 70, y0 + 26);
    dd.setFont('helvetica', 'bold'); dd.setFontSize(9.5); dd.setTextColor(30, 40, 45); dd.text(String(pro.name || ''), o.M, y0 + 31);
    dd.setFont('helvetica', 'normal'); dd.setFontSize(8.5); dd.setTextColor(110, 120, 125); dd.text(String([pro.spec || pro.esp, A.matRN ? A.matRN(pro) : pro.mat].filter(Boolean).join(' · ')), o.M, y0 + 35.5); dd.text('Firma electrónica registrada · ' + dmy(d.date), o.M, y0 + 40);
    o.y = y0 + 44;
    return { o, name: 'derivacion-' + norm(pat.last || pat.name || '').replace(/[^a-z0-9]+/g, '-') + '-' + d.date + '.pdf' };
  }
  const find = el => D(S.fichaPid).filter(i => i.id === el.getAttribute('data-id'))[0];
  A.acts.dvPdf = async el => {
    const d = find(el); if (!d) return; if (!window.jspdf) { A.toast('Falta conexión para armar el PDF. Probá de nuevo con internet.'); return; }
    try { const r = build(S.fichaPid, d); if (r) await r.o.finish(r.name); } catch (e) { A.toast('No se pudo armar el PDF: ' + ((e && e.message) || 'error')); }
  };
  A.acts.dvWa = async el => {
    const d = find(el); if (!d) return; const pat = A.PAT(S.fichaPid), pro = proOf(S.fichaPid);
    const t = 'Hola' + (d.to ? ' ' + d.to : '') + ', te derivo a ' + pat.name + ' (' + A.CLINIC + ') para ' + specName(d.spec) + (d.urg && d.urg !== 'Normal' ? ' [' + d.urg + ']' : '') + '.\n\nMotivo: ' + (d.why || '-') + (d.ask ? '\nSe solicita: ' + d.ask : '') + (d.tooth ? '\nPiezas: ' + d.tooth : '') + '\n\n' + (pro.name || '') + '. Te adjunto el PDF con el informe.';
    if (window.jspdf) { try { const r = build(S.fichaPid, d); if (r) await r.o.finish(r.name); } catch (e) { /* sigue con el texto */ } }
    const url = 'https://wa.me/?text=' + encodeURIComponent(t); if (A.waOpen) A.waOpen(url); else window.open(url, '_blank', 'noopener');
    if (d.state === 'Pendiente') { d.state = 'Enviada'; A.touchPd(S.fichaPid); A.refresh(); }
  };

  /* ---- si en la evolución escribís «derivo…», la app ofrece armar la derivación ---- */
  const DERIV = /\b(deriv(?:o|a|as|amos|an|ar|ado|ada|aci[oó]n|e|ando)|remit(?:o|e|imos|ir|ido|ida)|interconsultas?|env[ií]o a|mando a)(?![a-záéíóúñ])/i;
  const addPrev = A.acts.addNote;
  A.acts.addNote = function (el) {
    const ta = $('#noteTxt'), txt = ((ta || {}).value || '').trim(), pid = S.fichaPid, was = !!S.modal;
    const r = addPrev.apply(this, arguments);
    try { if (txt && pid && DERIV.test(txt) && !was && !S.modal) {
      const fl = txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      /* «no derivé», «sin derivar», «descarto derivar»: no hay nada que armar */
      if (/\b(no|sin|nunca|descarto|evito|ya no)\s+(?:se\s+|lo\s+|la\s+|hace falta\s+|es necesario\s+|corresponde\s+)*(deriv|remit|interconsult)/.test(fl)) return r;
      const fut = /\b(voy a|vamos a|vamos|planeo|pienso|en\s+(?:un|una|\d+|dos|tres|unos|unas)\s*(?:par de\s+)?(?:dias?|semanas?|meses|mes|semana)|proxim[oa]s?|mas adelante|a futuro|habria que|hay que|conviene|evaluar|si no mejora|queda pendiente|cuando termine|despues de)\b/.test(fl);
      const specG = guess(txt);
      /* ya hay una derivación de esa especialidad cargada hace poco: no se duplica */
      const lim = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
      if (D(pid).some(i => i.spec === specG && String(i.date || '') >= lim && i.state !== 'Cerrada')) return r;
      const ex = A.abbrevExpand ? A.abbrevExpand(txt) : txt, th = (ex.match(/\b[1-8][1-8]\b/g) || []).filter((v, i, a) => a.indexOf(v) === i).join(', ');
      S.modal = { type: 'dvAsk', pid, txt, spec: specG, tooth: th, fut }; A.renderModal();
    } } catch (e) { /* nada */ }
    return r;
  };
  MF.dvAsk = m => A.modalShell(m.fut ? '¿Dejar la derivación planificada?' : '¿Cargar la derivación?', (m.fut ? '<p class="m-lead">Anotaste que más adelante vas a derivar al paciente (<b>' + esc(specName(m.spec)) + '</b>). La dejo como <b>Planificada</b> en la solapa Derivaciones, sin armar el informe todavía. No se cobra.</p>' : '<p class="m-lead">Escribiste que derivás al paciente (<b>' + esc(specName(m.spec)) + '</b>). Eso <b>no se cobra</b>. ¿Querés armar la derivación para mandarle un informe al colega?</p>') + '<div class="small-note">Queda con lo que escribiste: «' + esc(m.txt.slice(0, 160)) + (m.txt.length > 160 ? '…' : '') + '»</div>',
    '<button class="btn" data-act="closeModal">No, solo la nota</button><button class="btn primary" data-act="dvAskGo">' + (m.fut ? 'Sí, dejarla planificada' : 'Sí, armar la derivación') + '</button>');
  A.acts.dvAskGo = () => { const m = S.modal; if (!m || m.type !== 'dvAsk') return; S.modal = { type: 'dv', pid: m.pid, isNew: true, d: blank(m.pid, { spec: m.spec, tooth: m.tooth, why: m.txt, state: m.fut ? 'Planificada' : 'Pendiente', kind: ['cardio', 'endoc', 'hema', 'clin', 'orl', 'onco', 'gine'].indexOf(m.spec) >= 0 ? KINDS[0] : KINDS[1] }) }; A.renderModal(); };

  /* ---- aviso: cobrar algo de otra especialidad ---- */
  const FAM = [['endo', /endodon|conducto/], ['orto', /ortodon|bracket|aparatolog|alineador|retenedor/], ['impl', /implant/], ['perio', /periodon|raspaje|curetaje/], ['cir', /cirug|cordal|injerto|apicect/]];
  const famOf = s => { const t = norm(s); const h = FAM.filter(f => f[1].test(t))[0]; return h ? h[0] : null; };
  const specFam = pro => { const t = norm(pro && (pro.spec || pro.esp)); const h = FAM.filter(f => f[1].test(t))[0]; return h ? h[0] : null; };
  const poPrev = MF.pracOk;
  MF.pracOk = function (m) {
    const h = poPrev.apply(this, arguments);
    try { if (typeof h === 'string' && h.indexOf('class="pw-list') >= 0 && m && m.items) {
      const sf = specFam(A.PRO(m.pro)); if (!sf) return h;
      const bad = m.items.filter(i => i.on && famOf(i.label) && famOf(i.label) !== sf);
      if (bad.length) return h.replace(/(<ul class="pw-list)/, '<div class="hint bad dv-warn"><b>¿Seguro?</b> ' + esc(bad.map(i => i.label).join(' · ')) + ' no es de tu especialidad (' + esc((A.PRO(m.pro) || {}).spec || '') + '). Si la derivaste a otro profesional, tocá <b>✕ Sacar</b> y cargala en <b>Derivaciones</b>: no se cobra.</div>$1');
    } } catch (e) { /* nada */ }
    return h;
  };
  A.dvSpecs = SPECS;

  const css = document.createElement('style'); css.id = 'ovApp178';
  css.textContent = '.dv-list{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:10px}.dv-it{border:1px solid var(--line);border-radius:12px;padding:12px;background:var(--surface)}.dv-top{display:flex;gap:8px;align-items:center;flex-wrap:wrap}' +
    '.dv-badge{font-size:12px;padding:2px 8px;border-radius:99px;background:var(--accent-soft);color:var(--accent-ink)}.dv-urg{font-size:12px;padding:2px 8px;border-radius:99px;background:var(--surface-2);color:var(--red);font-weight:700}.dv-meta{color:var(--ink-2);font-size:13px;margin:4px 0}.dv-why{margin:4px 0}.dv-ask{font-size:14px;margin:2px 0}' +
    '.dv-btns{margin-top:8px;align-items:center}.dv-st{max-width:140px}.dv-warn{margin:8px 0;padding:8px 10px;border-radius:10px;background:var(--surface-2);color:var(--red)}';
  document.head.appendChild(css);
})();
