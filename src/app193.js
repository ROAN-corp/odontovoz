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
  const resHTML = () => list.length ? '<ul class="sl-ul">' + list.map((p, i) => '<li class="sl-row"><div class="sl-who"><b>' + esc(nm(p)) + '</b><span>DNI ' + esc(p.dni) + (p.cov ? ' · ' + esc(p.cov) : '') + (p.phone ? ' · ' + esc(p.phone) : '') + '</span></div><div class="sl-b"><button class="btn small" data-act="cpAdm" data-i="' + i + '">Editar</button><button class="btn small ghost" data-act="cpBaja" data-i="' + i + '">Dar de baja</button></div></li>').join('') + '</ul>' : (q.length >= 2 ? '<p class="small-note">No hay pacientes con ese nombre o DNI.</p>' : '');
  A.ctrExtra.unshift(() => !boss() ? '' : '<div class="cag-sec"><h3 class="sl-h">Administrar pacientes del centro</h3><p class="small-note">Los odontólogos del centro buscan a estos pacientes y los traen a su consultorio. Acá los das de alta, corregís sus datos o los das de baja del directorio.</p>' +
    '<div class="row-btns"><button class="btn primary" data-act="cpAdm" data-i="-1">+ Alta de paciente</button></div>' +
    '<div class="field"><label for="cpQ">Buscar para corregir o dar de baja</label><input id="cpQ" data-in="cpFind" autocomplete="off" value="' + esc(q) + '" placeholder="Nombre o DNI"></div><div id="cpRes">' + resHTML() + '</div>' + (msg ? '<p class="m-msg">' + esc(msg) + '</p>' : '') + '</div>');
  const refind = async () => { if (q.length < 2) { list = []; } else { try { list = (await api('ov_cpat_search', { p_q: q })) || []; } catch (e) { list = []; } } const h = $('#cpRes'); if (h) h.innerHTML = resHTML(); };
  A.ins.cpFind = el => { clearTimeout(qT); q = el.value.trim(); qT = setTimeout(refind, 300); };
  A.acts.cpAdm = el => { const i = +el.getAttribute('data-i'), p = i >= 0 ? list[i] : {}; S.modal = { type: 'cpAdm', p: Object.assign({}, p), edit: i >= 0, err: '' }; A.renderModal(); };
  const F = [['first', 'Nombre', 'text'], ['last', 'Apellido', 'text'], ['dni', 'DNI', 'tel'], ['phone', 'Celular', 'tel'], ['email', 'Correo (opcional)', 'email'], ['cov', 'Obra social (opcional)', 'text']];
  MF.cpAdm = m => A.modalShell(m.edit ? 'Corregir paciente' : 'Alta de paciente del centro',
    '<div class="cpf">' + F.map(f => '<div class="field"><label for="cp_' + f[0] + '">' + f[1] + '</label><input id="cp_' + f[0] + '" type="' + f[2] + '" value="' + esc(m.p[f[0]] || '') + '"' + (f[0] === 'dni' && m.edit ? ' readonly' : '') + ' autocomplete="off"></div>').join('') + '</div><p class="m-msg" id="cpErr">' + esc(m.err || '') + '</p>',
    '<button class="btn" data-act="closeModal">Cancelar</button><button class="btn primary" data-act="cpSave">Guardar</button>');
  A.acts.cpSave = async () => {
    const m = S.modal; if (!m || m.type !== 'cpAdm') return; const v = {}; F.forEach(f => { v[f[0]] = (($('#cp_' + f[0]) || {}).value || '').trim(); });
    const err = t => { const e = $('#cpErr'); if (e) e.textContent = t; };
    if (v.first.length < 2 || v.last.length < 2) { err('Poné nombre y apellido.'); return; }
    if (digits(v.dni).length < 6 || digits(v.dni).length > 9) { err('El DNI tiene que tener entre 6 y 9 números.'); return; }
    if (v.phone && digits(v.phone).length < 8) { err('Revisá el celular.'); return; }
    try { const n = await api('ov_cpat_put', { p_list: [{ dni: digits(v.dni), first: v.first, last: v.last, phone: digits(v.phone), email: v.email, cov: v.cov }] }); if (!n) { err('No se pudo guardar. Revisá que el centro esté activo.'); return; } }
    catch (e) { err('No se pudo guardar. Revisá la conexión.'); return; }
    S.modal = null; A.renderModal(); A.toast(m.edit ? 'Datos corregidos.' : 'Paciente dado de alta en el centro.'); q = digits(v.dni); const i = $('#cpQ'); if (i) i.value = q; await refind();
  };
  A.acts.cpBaja = async el => {
    const p = list[+el.getAttribute('data-i')]; if (!p) return;
    if (!window.confirm('¿Dar de baja a ' + nm(p) + ' del directorio del centro? Su historia clínica compartida no se borra.')) return;
    try { const ok = await api('ov_cpat_del', { p_dni: p.dni }); msg = ok ? '' : 'No se pudo dar de baja (¿corriste el SQL nuevo en Supabase?).'; if (ok) A.toast('Paciente dado de baja del directorio.'); } catch (e) { msg = 'No se pudo dar de baja (¿corriste el SQL nuevo en Supabase?).'; }
    await refind(); if (S.tab === 'ctrpan' && A.render.ctrpan && msg) A.render.ctrpan();
  };
})();
