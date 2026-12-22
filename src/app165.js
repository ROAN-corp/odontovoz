/* ===== 1.77: permisos con tilde para cada usuario del equipo (agenda, colegas, pacientes, caja grupal y personal) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, $ = q => document.querySelector(q), J = s => JSON.stringify(s);
  /* [clave, título, explicación] */
  A.permKeys = [
    ['agedit', 'Agregar, mover y cancelar turnos', 'Si lo destildás, ve su agenda pero no la puede cambiar.'],
    ['agall', 'Ver las agendas de los colegas', 'Si lo destildás, solo ve la agenda de su profesional.'],
    ['patedit', 'Agregar y sacar pacientes', 'Si lo destildás, puede abrir las fichas pero no crear ni borrar pacientes.'],
    ['cajaall', 'Ver la caja del consultorio (grupal)', 'Todo lo que se cobra y se paga en el consultorio.'],
    ['cajamine', 'Tener una caja personal', 'Ve la caja, pero solo lo que cobró él (si no tiene el tilde grupal).'],
    ['ctr', 'Centro en red: acceso total', 'Además de la agenda: odontólogos, invitaciones, pacientes y datos del centro.', () => !!(A.centroOn && A.centroOn())],
    ['hc', 'Centro en red: ver historias clínicas', 'Solo lectura: al tocar un paciente en la agenda del centro se abre su historia.', () => !!(A.centroOn && A.centroOn())],
    ['sala', 'SalaVoz: manejo completo', 'Crear y quitar el tótem y los televisores, y cambiar los ajustes de la sala.', () => !!(A.salaOn && A.salaOn())]
  ];
  const DEF = { agedit: () => true, agall: () => true, patedit: () => true, cajaall: r => r === 'admin' || r === 'recepcion', cajamine: () => false, ctr: r => r === 'admin' || r === 'recepcion', hc: r => r === 'admin' || r === 'recepcion', sala: r => r === 'admin' || r === 'recepcion' };
  A.permDefault = (role, k) => (DEF[k] ? DEF[k](role) : true);
  /* el dueño y los socios (memberNow() = null) pueden todo */
  A.perm = k => { const m = A.memberNow && A.memberNow(); if (!m) return true; const v = m.perms && m.perms[k]; return typeof v === 'boolean' ? v : A.permDefault(m.role, k); };
  const ownPro = () => { const m = A.memberNow && A.memberNow(); return m && m.pro && (A.PROS || []).some(p => p.id === m.pro) ? m.pro : ''; };
  const MSG = { agedit: 'El dueño no te dejó cambiar la agenda.', patedit: 'El dueño no te dejó agregar ni sacar pacientes.' };

  /* ---- clics: lo que no se puede, no se hace ---- */
  const NOAG = /^(newAppt|newApptFor|newSobre|newBlock|naSave|naAsSobre|apDelAsk|apDelGo|apDelBlock|apCancel|stResched|apEditOpen|apEditSave|apSaveBlock|apSobre|gbClick|tpSobre|cfSobre|ltMove|ltCancelGo|noteToBlock|vacCancelGo)$/;
  const NOPAT = /^(newPatient|npSave|pdGo|arOpen|arGo|mgOpen|mgGo|importOpen)$/;
  document.addEventListener('click', e => {
    const m = A.memberNow && A.memberNow(); if (!m) return;
    const el = e.target.closest && e.target.closest('[data-act]'); if (!el) return;
    const a = el.getAttribute('data-act') || '', no = (NOAG.test(a) && !A.perm('agedit') && 'agedit') || (NOPAT.test(a) && !A.perm('patedit') && 'patedit');
    if (no) { e.stopImmediatePropagation(); e.preventDefault(); A.toast(MSG[no]); }
  }, true);

  /* ---- agenda: lo que se cambia sin permiso se deshace (los cambios de estado —llegó, atendido— sí se dejan) ---- */
  const mutPrev = A.mutate;
  const moved = (b, a) => { const ids = {}; b.forEach(x => { ids[x.id] = x; }); if (a.length !== b.length) return true; return a.some(x => { const o = ids[x.id]; return !o || o.pro !== x.pro || o.start !== x.start || o.dur !== x.dur || o.pid !== x.pid || o.type !== x.type || o.date !== x.date; }); };
  A.mutate = (keys, fn, msg) => {
    if (A.perm('agedit') || msg === 'perm-revert') return mutPrev(keys, fn, msg);
    const ks = keys || [], before = ks.map(k => J(A.day(k)));
    const r = mutPrev(ks, fn, msg);
    try {
      const bad = ks.some((k, i) => moved(JSON.parse(before[i]), A.day(k)));
      if (bad) { mutPrev(ks, () => { ks.forEach((k, i) => { const l = A.day(k); l.length = 0; JSON.parse(before[i]).forEach(x => l.push(x)); }); }, 'perm-revert'); A.toast(MSG.agedit); if (A.refresh) A.refresh(); }
    } catch (e) { /* nada */ }
    return r;
  };

  /* ---- agendas de los colegas ---- */
  const vpPrev = A.visPros;
  A.visPros = function () { const l = vpPrev.apply(this, arguments), me = ownPro(); return !A.perm('agall') && me ? l.filter(p => p.id === me) : l; };
  function lockPros() {
    const me = ownPro(); document.body.classList.toggle('pm-noagall', !A.perm('agall') && !!me);
    if (!A.perm('agall') && me && (!S.proSel || S.proSel.length !== 1 || S.proSel[0] !== me)) { S.proSel = [me]; if (S.me !== me) S.me = me; }
    document.body.classList.toggle('pm-noagedit', !A.perm('agedit')); document.body.classList.toggle('pm-nopat', !A.perm('patedit'));
  }
  /* ---- caja personal: se oculta lo de los demás con lo mismo que usa «Mi caja» ---- */
  const pfPrev = A.privFrom;
  A.privFrom = pid => { const m = A.memberNow && A.memberNow(); if (m && !A.perm('cajaall') && A.perm('cajamine')) return pid !== (ownPro() || '\u0000'); return pfPrev ? pfPrev(pid) : false; };

  const arPrev = A.afterRefresh;
  A.afterRefresh = function () { const r = arPrev ? arPrev.apply(this, arguments) : undefined; try { lockPros(); } catch (e) { /* nada */ } return r; };
  const css = document.createElement('style');
  css.textContent = 'body.pm-noagedit [data-act="newAppt"],body.pm-noagedit [data-act="newSobre"],body.pm-noagedit [data-act="newBlock"],body.pm-noagedit [data-act="newApptFor"],body.pm-nopat [data-act="newPatient"]{display:none!important}' +
    'body.pm-noagall .pro-chips,body.pm-noagall .ag-pros,body.pm-noagall #proSel,body.pm-noagall .pro-sel{display:none!important}' +
    '.tp-list{display:grid;gap:8px}.tp-row{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--surface-2);cursor:pointer}.tp-row input{margin-top:3px;width:20px;height:20px;flex:none}.tp-row span{display:flex;flex-direction:column}.tp-row small{color:var(--ink-2);font-size:12.5px}';
  document.head.appendChild(css);
})();
