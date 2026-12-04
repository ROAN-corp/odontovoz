/* ===== 1.80: «Modificar turno»: corregir un turno ya dado (paciente, motivo, día, hora, duración, profesional) en una sola ventana, desde el turno y desde su menú ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc, MF = A.modalFns, $ = q => document.querySelector(q);

  A.acts.apEditOpen = el => {
    const a = A.apptById(el.getAttribute('data-id') || (S.modal && S.modal.id)); if (!a || a.type === 'block') return;
    S.modal = { type: 'apEdit', id: a.id, f: { pid: a.pid, q: '', pro: a.pro, date: a.date, start: a.start, dur: a.dur, what: a.what, sobre: !!a.sobre } };
    A.renderModal();
  };
  function read() {
    const f = S.modal.f; if (!$('#aePro')) return f;
    f.pro = $('#aePro').value; f.date = $('#aeDate').value || f.date; f.start = A.toMin($('#aeTime').value || A.mm(f.start));
    f.dur = parseInt($('#aeDur').value, 10) || f.dur; f.what = $('#aeWhat').value; f.sobre = $('#aeSobre').checked; return f;
  }
  MF.apEdit = m => {
    const f = m.f, a = A.apptById(m.id); if (!a) return '';
    const pat = f.pid ? A.PAT(f.pid) : null, pros = A.visPros();
    const kinds = Object.keys(A.TYPES).map(k => A.TYPES[k][0]); if (f.what && kinds.indexOf(f.what) < 0) kinds.unshift(f.what);
    const durs = [15, 20, 30, 40, 45, 60, 75, 90, 120]; if (durs.indexOf(f.dur) < 0) { durs.push(f.dur); durs.sort((x, y) => x - y); }
    let b = '<div class="field"><label for="aeQ">Paciente</label>';
    if (pat) b += '<div class="block" style="flex-direction:row;justify-content:space-between;align-items:center"><div><b>' + esc(pat.name) + '</b><div class="hint">DNI ' + esc(pat.dni) + '</div></div><button class="btn small" data-act="aeClear">Cambiar</button></div>';
    else b += '<input id="aeQ" data-in="aeSearch" autocomplete="off" placeholder="Nombre, apellido o DNI" value="' + esc(f.q) + '"><div id="aeRes"></div>';
    b += '</div><div class="row2"><div class="field"><label for="aePro">Profesional</label><select id="aePro">' + pros.map(p => '<option value="' + esc(p.id) + '"' + (p.id === f.pro ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="aeWhat">Motivo</label><select id="aeWhat">' + kinds.map(k => '<option' + (k === f.what ? ' selected' : '') + '>' + esc(k) + '</option>').join('') + '</select></div></div>' +
      '<div class="row3"><div class="field"><label for="aeDate">Día</label><input type="date" id="aeDate" value="' + f.date + '"></div><div class="field"><label for="aeTime">Hora</label><input type="time" id="aeTime" step="300" value="' + A.mm(f.start) + '"></div>' +
      '<div class="field"><label for="aeDur">Duración</label><select id="aeDur">' + durs.map(d => '<option value="' + d + '"' + (d === f.dur ? ' selected' : '') + '>' + d + ' min</option>').join('') + '</select></div></div>' +
      '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="aeSobre"' + (f.sobre ? ' checked' : '') + '> Sobreturno</label><div id="aeMsg" class="hint"></div>';
    return A.modalShell('Modificar turno', b, '<button class="btn" data-act="closeModal">Cancelar</button><button class="btn primary" data-act="apEditSave">Guardar cambios</button>');
  };
  A.ins.aeSearch = el => {
    S.modal.f.q = el.value; const q = A.norm(el.value), host = $('#aeRes'); if (!host) return;
    if (q.length < 2) { host.innerHTML = ''; return; }
    host.innerHTML = '<div class="mini-list">' + A.searchPats(q, 6).map(p => '<button data-act="aePick" data-pid="' + p.id + '"><b>' + esc(p.name) + '</b> · DNI ' + esc(p.dni) + '</button>').join('') + '</div>';
  };
  A.acts.aePick = el => { read(); S.modal.f.pid = el.getAttribute('data-pid'); A.renderModal(); };
  A.acts.aeClear = () => { read(); S.modal.f.pid = null; A.renderModal(); };

  A.acts.apEditSave = () => {
    const m = S.modal, a = A.apptById(m.id), f = read(), msg = $('#aeMsg'); if (!a) return;
    const bad = t => { msg.className = 'hint bad'; msg.innerHTML = t; };
    if (!f.pid) return bad('Elegí un paciente.');
    if (!f.date || f.start == null || isNaN(f.start)) return bad('Completá el día y la hora.');
    const t = { id: a.id, pid: f.pid, pro: f.pro, date: f.date, start: f.start, dur: f.dur, sobre: f.sobre || undefined };
    const cf = A.conflicts(t, a.id);
    if (cf.length) return bad('Ese horario se superpone con ' + cf.map(c => esc((A.PAT(c.pid) || {}).name || c.label || 'otro turno') + ' (' + A.mm(c.start) + ')').join(', ') + '. Tildá «Sobreturno» para agendarlo igual o elegí otra hora.');
    const moved = f.date !== a.date || f.pro !== a.pro || f.start !== a.start || f.dur !== a.dur, was = A.PAT(a.pid).name;
    const same = f.pid === a.pid && f.what === a.what && !!f.sobre === !!a.sobre;
    if (same && !moved) { S.modal = null; A.renderModal(); return; }
    S.modal = null; A.renderModal();
    if (!same) A.mutate([a.date], () => { a.pid = f.pid; a.what = f.what; a.sobre = f.sobre || undefined; }, 'Turno modificado' + (f.pid !== a.pid ? '' : ': ' + was));
    if (moved) A.tryMove(a.id, { date: f.date, start: f.start, pro: f.pro, dur: f.dur });
    if (S.tab === 'agenda' && f.date) S.date = f.date;
    A.refresh();
  };

  /* también en el menú que se abre al tocar el estado del turno */
  const stPrev = MF.stMenu;
  if (stPrev) MF.stMenu = function (m) {
    let h = stPrev.apply(this, arguments);
    return h.replace('<button class="btn" data-act="stResched">', '<button class="btn primary" data-act="apEditOpen" data-id="' + esc(m.id) + '">✎ Modificar turno</button><button class="btn" data-act="stResched">');
  };
})();
