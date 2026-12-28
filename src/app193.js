/* ===== 1.109: Centro en red · la administración del centro da de alta, corrige y da de baja pacientes del directorio ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, CL = A.cloud, esc = A.esc, $ = q => document.querySelector(q);
  if (!CL || !CL.api || !A.ctrExtra) return;
  const api = (fn, body) => CL.api('/rest/v1/rpc/' + fn, { method: 'POST', body: body || {} });
  const digits = s => String(s || '').replace(/\D/g, '');
  const boss = () => !!(A.centroInfo && A.centroInfo() && A.centroInfo().center);
  let list = [], q = '', qT = null, msg = '';
  const nm = p => ((p.first || '') + ' ' + (p.last || '')).trim() || 'Paciente';
  const resHTML = () => list.length ? '<ul class="sl-ul">' + list.map((p, i) => '<li class="sl-row"><div class="sl-who"><b>' + esc(nm(p)) + '</b><span>DNI ' + esc(p.dni) + (p.cov ? ' · ' + esc(p.cov) : '') + (p.afil ? ' · Afiliado ' + esc(p.afil) : '') + (p.phone ? ' · ' + esc(p.phone) : '') + '</span></div><div class="sl-b">' + ((A.canHC && A.canHC()) ? '<button class="btn small primary" data-act="cpHc" data-i="' + i + '">📋 Historia clínica</button>' : '') + (A.cagNewFor ? '<button class="btn small primary" data-act="cpTurno" data-i="' + i + '">📅 Dar turno</button>' : '') + '<button class="btn small" data-act="cpAdm" data-i="' + i + '">Editar</button><button class="btn small ghost" data-act="cpBaja" data-i="' + i + '">Dar de baja</button></div></li>').join('') + '</ul>' : (q.length >= 2 ? '<p class="small-note">No hay pacientes con ese nombre o DNI.</p>' : '');
  A.ctrExtra.unshift(() => !boss() ? '' : '<div class="cag-sec"><h3 class="sl-h">Administrar pacientes del centro</h3><p class="small-note">Buscá un paciente para ver su historia clínica o darle un turno. También podés darlo de alta, corregir sus datos o darlo de baja del directorio.</p>' +
    '<div class="row-btns"><button class="btn primary" data-act="cpAdm" data-i="-1">+ Alta de paciente</button><button class="btn" data-act="cpPubAll">Pasar todos los pacientes de esta cuenta al centro</button></div><p class="small-note">Con «Pasar todos…» los pacientes que ya tenés cargados (por ejemplo, los de la mudanza) quedan en el directorio y les llegan solos a todos los odontólogos del centro.</p>' +
    '<div class="field"><label for="cpQ">Buscar paciente</label><input id="cpQ" data-in="cpFind" autocomplete="off" value="' + esc(q) + '" placeholder="Nombre o DNI"></div><div id="cpRes">' + resHTML() + '</div>' + (msg ? '<p class="m-msg">' + esc(msg) + '</p>' : '') + '</div>');
  const refind = async () => { if (q.length < 2) { list = []; } else { try { list = (await api('ov_cpat_search', { p_q: q })) || []; } catch (e) { list = []; } } const h = $('#cpRes'); if (h) h.innerHTML = resHTML(); };
  A.ins.cpFind = el => { clearTimeout(qT); q = el.value.trim(); qT = setTimeout(refind, 300); };
  A.acts.cpAdm = el => { const i = +el.getAttribute('data-i'), p = i >= 0 ? list[i] : {}; S.modal = { type: 'cpAdm', p: Object.assign({}, p), edit: i >= 0, err: '' }; A.renderModal(); };
  const F = [['first', 'Nombre', 'text'], ['last', 'Apellido', 'text'], ['dni', 'DNI', 'tel'], ['phone', 'Celular', 'tel'], ['email', 'Correo (opcional)', 'email']];
  MF.cpAdm = m => A.modalShell(m.edit ? 'Corregir paciente' : 'Alta de paciente del centro',
    '<div class="cpf">' + F.map(f => '<div class="field"><label for="cp_' + f[0] + '">' + f[1] + '</label><input id="cp_' + f[0] + '" type="' + f[2] + '" value="' + esc(m.p[f[0]] || '') + '"' + (f[0] === 'dni' && m.edit ? ' readonly' : '') + ' autocomplete="off"></div>').join('') + (A.covPickHTML ? A.covPickHTML('cp_', m.p.cov, m.p.afil) : '') + '</div><p class="m-msg" id="cpErr">' + esc(m.err || '') + '</p>',
    '<button class="btn" data-act="closeModal">Cancelar</button><button class="btn primary" data-act="cpSave">Guardar</button>');
  A.acts.cpSave = async () => {
    const m = S.modal; if (!m || m.type !== 'cpAdm') return; const v = {}; F.forEach(f => { v[f[0]] = (($('#cp_' + f[0]) || {}).value || '').trim(); });
    const os = A.covPickRead ? A.covPickRead('cp_') : null; v.cov = os ? os.cov : ''; v.afil = os ? os.afil : undefined;
    const err = t => { const e = $('#cpErr'); if (e) e.textContent = t; };
    if (v.first.length < 2 || v.last.length < 2) { err('Poné nombre y apellido.'); return; }
    if (digits(v.dni).length < 6 || digits(v.dni).length > 9) { err('El DNI tiene que tener entre 6 y 9 números.'); return; }
    if (v.phone && digits(v.phone).length < 8) { err('Revisá el celular.'); return; }
    try { const n = await api('ov_cpat_put', { p_list: [{ dni: digits(v.dni), first: v.first, last: v.last, phone: digits(v.phone), email: v.email, cov: v.cov, afil: v.afil }] }); if (!n) { err('No se pudo guardar. Revisá que el centro esté activo.'); return; } }
    catch (e) { err('No se pudo guardar. Revisá la conexión.'); return; }
    S.modal = null; A.renderModal(); A.toast(m.edit ? 'Datos corregidos.' : 'Paciente dado de alta en el centro.'); q = digits(v.dni); const i = $('#cpQ'); if (i) i.value = q; await refind();
  };
  A.acts.cpPubAll = async () => {
    const L = (A.PATS || []).filter(p => digits(p.dni).length >= 6 && digits(p.dni).length <= 9 && !p.seedDemo && p.custom !== false);
    if (!L.length) { A.toast('No hay pacientes con DNI cargado para pasar.'); return; }
    if (!window.confirm('¿Pasar ' + L.length + ' pacientes (nombre, DNI, teléfono, correo y obra social) al directorio del centro? Les van a llegar a todos los odontólogos del centro. No se pasa la historia clínica.')) return;
    let n = 0; A.toast('Pasando pacientes…');
    try { for (let i = 0; i < L.length; i += 200) { n += +(await api('ov_cpat_put', { p_list: L.slice(i, i + 200).map(p => ({ dni: digits(p.dni), first: p.first, last: p.last, phone: digits(p.phone), email: p.email || '', cov: p.cov || '', afil: p.afil || undefined, age: p.age || null })) })) || 0; } }
    catch (e) { A.toast('Se cortó la conexión: pasé ' + n + ' de ' + L.length + '. Probá de nuevo, no se duplican.'); return; }
    A.toast('Listo: ' + n + ' pacientes pasados al directorio del centro.');
  };
  A.acts.cpHc = el => {
    const p = list[+el.getAttribute('data-i')]; if (!p || !A.acts.cagHC) return;
    const at = { 'data-dni': digits(p.dni), 'data-name': nm(p), 'data-phone': p.phone || '', 'data-cov': p.cov || '' };
    A.acts.cagHC({ getAttribute: k => at[k] || '', classList: { contains: () => false } });
  };
  A.acts.cpTurno = el => { const p = list[+el.getAttribute('data-i')]; if (p && A.cagNewFor) A.cagNewFor(p); };
  A.acts.cpBaja = async el => {
    const p = list[+el.getAttribute('data-i')]; if (!p) return;
    if (!window.confirm('¿Dar de baja a ' + nm(p) + ' del directorio del centro? Su historia clínica compartida no se borra.')) return;
    try { const ok = await api('ov_cpat_del', { p_dni: p.dni }); msg = ok ? '' : 'No se pudo dar de baja (¿corriste el SQL nuevo en Supabase?).'; if (ok) A.toast('Paciente dado de baja del directorio.'); } catch (e) { msg = 'No se pudo dar de baja (¿corriste el SQL nuevo en Supabase?).'; }
    await refind(); if (S.tab === 'ctrpan' && A.render.ctrpan && msg) A.render.ctrpan();
  };
})();
