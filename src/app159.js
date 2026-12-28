/* ===== 1.70: centro odontológico · pacientes del centro (directorio de datos generales) y historia clínica compartida e inalterable (cada odontólogo publica sus asientos; los de otros se ven solo con el consentimiento del paciente) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, CL = A.cloud, esc = A.esc, $ = q => document.querySelector(q);
  if (!CL || !CL.api || !A.ctrExtra) return;
  const real = () => !!(CL.session && CL.conf && CL.conf() && !A.DEMO && !CL.readonly);
  const active = () => !!(real() && A.centroActive && A.centroActive());
  const digits = s => String(s || '').replace(/\D/g, '');
  const api = (fn, body) => CL.api('/rest/v1/rpc/' + fn, { method: 'POST', body: body || {} });
  const myRoom = () => { const l = A.centroLink && A.centroLink(); return (l && l.room) || ''; };

  /* los pacientes que se cargan mientras la cuenta está vinculada son pacientes del centro (el odontólogo puede además compartir otros a mano) */
  const addPrev = A.addPatient;
  A.addPatient = function () { const p = addPrev.apply(this, arguments); try { if (p && active() && (!A.ctrMulti() || (A.ctrRep() && p.pro === A.ctrRep().id))) { const pd = A.pd(p.id); pd.ctr = 1; A.touchPd(p.id); } } catch (e) { /* nada */ } return p; };

  /* ---------- publicar: datos generales y asientos de evolución ---------- */
  const sig = p => [p.first, p.last, p.phone, p.email, p.cov, p.age].concat(p.afil ? [p.afil] : []).join('|');
  /* quién la escribió: el nombre que traía el archivo de la mudanza; una importada sin nombre no se le atribuye a nadie */
  const authorOf = n => {
    const pr = A.PRO(n.pro) || {};
    if (n.autor) return { name: n.autor, mat: '' };
    if (n.imp && (!pr.name || /^profesional$/i.test(pr.name))) return { name: '', mat: '' };
    return { name: pr.name || n.who || '', mat: pr.mat || '' };
  };
  const entryOf = (n, pid, kind) => {
    const base = Object.assign({ id: String(n.id), date: n.date, room: myRoom() }, authorOf(n));
    return kind === 'void' ? Object.assign(base, { id: String(n.id) + '~v', kind: 'anulacion', ref: String(n.id), text: 'Anulada: ' + ((n.void && n.void.why) || 'sin motivo'), date: (n.void && n.void.date) || n.date })
      : Object.assign(base, { kind: n.auto ? 'practica' : 'nota', text: String(n.text || '').slice(0, 4000) });
  };
  /* un usuario del equipo (p. ej. socio/a del centro) no puede publicar: el servidor no lo recibe. Se deja para el equipo del titular, sin marcar nada */
  const canPub = () => active() && !(A.memberRaw && A.memberRaw() && !(A.centroLink && A.centroLink()));
  let busy = false;
  /* again = repasar todo lo ya marcado como enviado (el servidor no pisa ni repite nada); lo que se eligió no publicar (marca 2) se respeta */
  A.ctrPublish = async (force, again) => {
    if (busy || !canPub() || navigator.onLine === false) return false; busy = true;
    try {
      const today = A.today(), pats = [], jobs = []; let added = 0, noDni = 0, own = 0;
      /* 1.164: en cuentas con varios profesionales se publica solo lo del dueño */
      const multi = A.ctrMulti(), rep = multi ? A.ctrRep() : null;
      A.PATS.forEach(p => {
        const dni = digits(p.dni), pd = A.S.pd && A.S.pd[p.id]; if (!pd) return;
        if (multi && (!rep || (p.pro !== rep.id && !(pd.notes || []).some(n => n && n.pro === rep.id)))) return;
        if (again && (pd.notes || []).length) { if (dni.length < 6) noDni++; else if (!pd.ctr) own++; }
        if (dni.length < 6 || !pd.ctr) return;
        const sg = sig(p); if (force || pd.ctrSig !== sg) pats.push({ p, pd, sg, row: { dni, first: p.first, last: p.last, phone: digits(p.phone), email: p.email || '', cov: p.cov || '', afil: p.afil || undefined, age: p.age || null } });
        const ent = [], mark = [];
        (pd.notes || []).forEach(n => {
          if (!n || !n.id || !n.text || !n.date || n.ext || (multi && n.pro !== rep.id)) return;
          const ready = !n.auto || n.date < today;
          if ((again ? n.ctrPub !== 2 : !n.ctrPub) && ready) { ent.push(entryOf(n, p.id, 'note')); mark.push([n, 'ctrPub']); }
          if (n.void && (again ? n.ctrVoid !== 2 : !n.ctrVoid) && (n.ctrPub || ready)) { ent.push(entryOf(n, p.id, 'void')); mark.push([n, 'ctrVoid']); }
        });
        if (ent.length) jobs.push({ pid: p.id, dni, ent, mark });
      });
      for (let i = 0; i < pats.length; i += 50) { const part = pats.slice(i, i + 50); await api('ov_cpat_put', { p_list: part.map(x => x.row) }); part.forEach(x => { x.pd.ctrSig = x.sg; A.touchPd(x.p.id); }); }
      let k = 0;
      for (const j of jobs) {
        let changed = false;
        for (let i = 0; i < j.ent.length; i += 100) {             /* el servidor recibe de a 100 */
          added += +(await api('ov_chc_add', { p_dni: j.dni, p_list: j.ent.slice(i, i + 100) })) || 0;
          j.mark.slice(i, i + 100).forEach(m => { if (!m[0][m[1]]) { m[0][m[1]] = 1; changed = true; } });
        }
        if (changed) A.touchPd(j.pid);
        if (again && ++k % 200 === 0) A.toast('Revisando la historia: ' + k + ' de ' + jobs.length + ' pacientes…');
      }
      A.ctrLast = { added, pats: jobs.length, noDni, own };
      return true;
    } catch (e) { return false; } finally { busy = false; }
  };
  A.acts.ctrResend = async () => {
    if (busy) { A.toast('Se está enviando. Probá de nuevo en un rato.'); return; }
    A.toast('Revisando la historia compartida… dejá OdontoVoz abierto.');
    const ok = await A.ctrPublish(true, true), r = A.ctrLast || {}, box = $('#ctrResendMsg');
    const msg = !ok ? 'No se pudo terminar. Revisá la conexión y tocá de nuevo: no se repite nada.'
      : (r.added ? 'Listo: faltaban ' + r.added.toLocaleString('es-AR') + ' notas y ya se enviaron.' : 'Listo: no faltaba ninguna nota.') +
        (r.noDni ? ' ' + r.noDni.toLocaleString('es-AR') + ' pacientes con notas no tienen DNI: esas no se comparten.' : '') +
        (r.own ? ' ' + r.own.toLocaleString('es-AR') + ' pacientes con notas no están compartidos con el centro.' : '');
    if (box) box.textContent = msg; A.toast(msg);
  };
  A.ctrExtra.push(() => (A.centroInfo && A.centroInfo() && A.centroInfo().center && canPub()) ?
    '<div class="cag-sec"><h3 class="sl-h">Historia clínica compartida</h3><p class="small-note">La historia se envía sola. Si un odontólogo ve menos notas de las que hay, revisá que esté todo enviado. No modifica ni repite nada.</p><div class="row-btns"><button class="btn" data-act="ctrResend">Revisar que esté todo enviado</button></div><p class="small-note" id="ctrResendMsg"></p></div>' : '');
  setInterval(() => { if (active() && !document.hidden) A.ctrPublish(); }, 90000);
  setTimeout(() => { if (active()) A.ctrPublish(); }, 12000);

  /* ---------- «Pacientes del centro»: buscar y traer a mi consultorio ---------- */
  let found = [], qT = null;
  const soloAdmin = () => !!(A.centroInfo && A.centroInfo() && A.centroInfo().center && A.ownPros && !A.ownPros(A.PROS).length);
  A.ctrExtra.push(() => soloAdmin() ? '' : '<h3 class="sl-h">Pacientes del centro</h3><div class="field"><label for="ctrQ">Buscá por nombre o DNI</label><input id="ctrQ" data-in="ctrFind" autocomplete="off" placeholder="Ej.: Pérez o 30111222"></div><div id="ctrRes">' + resHTML() + '</div>' +
    '<p class="small-note">Del centro llegan solo datos generales (nombre, DNI, teléfono, obra social). Al abrirlo se crea su ficha en TU cuenta: tus notas y tus cobros son solo tuyos.</p>');
  const resHTML = () => (found.length ? '<ul class="sl-ul">' + found.map((p, i) => '<li class="sl-row"><div class="sl-who"><b>' + esc(((p.first || '') + ' ' + (p.last || '')).trim() || 'Paciente') + '</b><span>DNI ' + esc(p.dni) + (p.cov ? ' · ' + esc(p.cov) : '') + (p.cons ? ' · aceptó compartir su historia' : '') + '</span></div><div class="sl-b"><button class="btn small primary" data-act="ctrBring" data-i="' + i + '">📋 Historia clínica</button><button class="btn small primary" data-act="ctrTurno" data-i="' + i + '">📅 Dar turno</button></div></li>').join('') + '</ul>' : '');
  A.ins.ctrFind = el => {
    clearTimeout(qT); const q = el.value.trim();
    qT = setTimeout(async () => { if (q.length < 2) { found = []; } else { try { found = (await api('ov_cpat_search', { p_q: q })) || []; } catch (e) { found = []; } } const h = $('#ctrRes'); if (h) h.innerHTML = resHTML(); }, 300);
  };
  /* trae al paciente: si ya está en mi cuenta lo abre; si no, crea su ficha (en MI cuenta) con los datos generales */
  const bring = p => {
    const dni = digits(p.dni); let loc = A.PATS.filter(x => digits(x.dni) === dni)[0], nuevo = false;
    if (!loc) { loc = A.addPatient({ first: p.first || 'Paciente', last: p.last || '', age: p.age || 30, cov: p.cov || 'Particular', dni, phone: p.phone || '', email: p.email || '', pro: (A.ctrMulti() ? (A.ctrRep() || {}).id : A.myProId && A.myProId()) || undefined }); nuevo = true; if (!p.age) A.setProfile(loc.id, { age: 0 }); }
    if (p.afil && !loc.afil && (nuevo || String(loc.cov || '').toUpperCase() === String(p.cov || '').toUpperCase())) A.setProfile(loc.id, { afil: p.afil });
    const pd = A.pd(loc.id); if (!pd.ctr) { pd.ctr = 1; A.touchPd(loc.id); }
    return { loc, nuevo };
  };
  A.acts.ctrBring = el => {
    const p = found[+el.getAttribute('data-i')]; if (!p) return; const r = bring(p);
    A.toast(r.nuevo ? 'Paciente traído a tu consultorio.' : 'Ya lo tenías: abro su ficha.'); S.modal = null; A.renderModal(); A.openFicha(r.loc.id);
  };

  A.acts.ctrTurno = el => {
    const p = found[+el.getAttribute('data-i')]; if (!p) return; const r = bring(p);
    S.modal = null; A.renderModal(); if (A.openNewAppt) A.openNewAppt({ pid: r.loc.id });
  };

  /* ---------- el centro dentro de las búsquedas de siempre: sin pasos de más ---------- */
  let near = [], nT = null;
  const localHas = dni => A.PATS.some(x => digits(x.dni) === dni);
  function centerRows(host, inp, q, act) {
    clearTimeout(nT); if (!active() || q.length < 2) return;
    nT = setTimeout(async () => {
      let L; try { L = (await api('ov_cpat_search', { p_q: q })) || []; } catch (e) { return; }
      L = L.filter(p => !localHas(digits(p.dni))); const h = $(host), i = $(inp); if (!h || !L.length || !i || i.value.trim() !== q) return;
      near = L; const old = h.querySelector('.ctr-top'); if (old) old.remove();
      h.insertAdjacentHTML('beforeend', '<div class="ctr-top"><div class="ctr-top-h">Del centro · un toque y queda en tu consultorio</div>' + L.map((p, k) => '<button type="button" class="ctr-top-b" data-act="' + act + '" data-i="' + k + '"><b>' + esc(((p.first || '') + ' ' + (p.last || '')).trim() || 'Paciente') + '</b><span>DNI ' + esc(p.dni) + (p.cov ? ' · ' + esc(p.cov) : '') + '</span></button>').join('') + '</div>');
    }, 350);
  }
  const topPrev = A.ins.topSearch; if (topPrev) A.ins.topSearch = function (el) { const r = topPrev.apply(this, arguments); try { centerRows('#topRes', '#topQ', String(el.value || '').trim(), 'ctrBringTop'); } catch (e) { /* nada */ } return r; };
  const naPrev = A.ins.naSearch; if (naPrev) A.ins.naSearch = function (el) { const r = naPrev.apply(this, arguments); try { centerRows('#naRes', '#naQ', String(el.value || '').trim(), 'ctrBringNa'); } catch (e) { /* nada */ } return r; };
  A.acts.ctrBringTop = el => {
    const p = near[+el.getAttribute('data-i')]; if (!p) return; const r = bring(p), h = $('#topRes'), i = $('#topQ'); if (h) h.innerHTML = ''; if (i) i.value = '';
    A.toast(r.nuevo ? 'Paciente traído a tu consultorio.' : 'Ya lo tenías.'); A.openFicha(r.loc.id);
  };
  A.acts.ctrBringNa = el => {                                   /* en «Turno nuevo»: lo trae y lo elige para el turno */
    const p = near[+el.getAttribute('data-i')]; if (!p) return; const r = bring(p); A.acts.naPick({ getAttribute: k => (k === 'data-pid' ? r.loc.id : '') });
  };

  /* ---------- la historia del centro, en la ficha del paciente ---------- */
  const cache = {}, hcOpen = {};
  document.addEventListener('toggle', e => { const d = e.target; if (d && d.classList && d.classList.contains('ctr-hc') && d.getAttribute('data-pid')) hcOpen[d.getAttribute('data-pid')] = d.open; }, true);
  const dmy = d => (A.fmtDMY ? A.fmtDMY(String(d).slice(0, 10)) : d);
  /* paciente del centro (o que llegó de su directorio): se puede leer lo de los otros. El permiso lo decide el servidor (vínculo activo y consentimiento) */
  const shared = pid => { const p = pid && A.PAT(pid), pd = A.S.pd && A.S.pd[pid]; return !!(canPub() && p && digits(p.dni).length >= 6 && ((pd && pd.ctr) || p.ctrAuto)); };
  const keyOf = pid => ((CL.session && CL.session.user && CL.session.user.id) || '') + '|' + digits(A.PAT(pid).dni);
  const forget = pid => { if (A.PAT(pid)) delete cache[keyOf(pid)]; };
  const repaint = pid => { if (S.fichaPid !== pid) return; if (A.evCenterPaint) A.evCenterPaint(pid); paintCard(); };
  async function fetchHist(pid, c) {
    c.busy = true;
    try { c.data = (await api('ov_chc_list', { p_dni: digits(A.PAT(pid).dni) })) || { ok: false }; c.err = false; } catch (e) { c.err = true; }
    c.at = Date.now(); c.busy = false; repaint(pid);
  }
  A.ctrHistory = pid => {
    if (!shared(pid)) return null;
    const k = keyOf(pid), c = cache[k] || (cache[k] = { at: 0, data: null, err: false, busy: false });
    if (!c.busy && Date.now() - c.at > 60000) fetchHist(pid, c);
    return c;
  };
  /* 1.161: lo que otro odontólogo del centro trajo del sistema anterior y este paciente tiene a la vista: también se puede pasar al odontograma (solo lee lo ya bajado) */
  A.ctrImported = pid => {
    if (!shared(pid)) return [];
    const c = cache[keyOf(pid)], r = c && c.data, pd = A.S.pd && A.S.pd[pid]; if (!r || !r.ok || !pd) return [];
    const gone = {}; (r.entries || []).forEach(e => { if (e.kind === 'anulacion' && e.ref) gone[e.ref] = 1; });
    const done = pd.odonCtr || [], copied = {}; (pd.notes || []).forEach(n => { copied[n.id] = 1; });
    return (r.entries || []).filter(e => !e.mine && e.kind !== 'anulacion' && !gone[e.id] && /^\[(Sistema anterior|Historia en papel)/.test(e.text || '') && done.indexOf(String(e.id)) < 0 && !copied['ctr-' + e.id])
      .map(e => ({ id: 'ctr-' + e.id, ctrE: String(e.id), date: String(e.date).slice(0, 10), text: e.text }));
  };
  A.acts.ctrRetry = el => { const pid = el.getAttribute('data-pid'); forget(pid); repaint(pid); };
  function cardHTML(pid, r) {
    const others = (r.entries || []).filter(e => (!e.mine || /^rx-/.test(e.id)) && e.kind !== 'anulacion'), isCenter = !!(A.centroInfo && A.centroInfo() && A.centroInfo().center);
    const one = '<span class="ctr-one">' + (!r.cons ? 'Falta el consentimiento del paciente' : others.length ? others.length + ' nota' + (others.length === 1 ? '' : 's') + ' de otros odontólogos, en «Evolución clínica»' : 'Sin asientos de otros odontólogos') + '</span>';
    let h = '<details class="ctr-hc"' + (hcOpen[pid] ? ' open' : '') + ' data-pid="' + esc(pid) + '"><summary><b>Historia del centro</b> <span class="ctr-pill">inalterable</span> ' + one + '</summary>';
    h += '<p class="small-note">Lo que cargaron otros se ve en «Evolución clínica», solo lectura. Los asientos no se modifican ni se borran: las correcciones se agregan. Cada consulta de esta historia queda registrada.' + (isCenter ? ' <button class="btn small" data-act="ctrLog" data-pid="' + esc(pid) + '">¿Quién la consultó?</button>' : '') + '</p><div class="row-btns"><button class="btn small" data-act="ctrDetach" data-pid="' + esc(pid) + '">Ya no es paciente del centro (me lo llevo)</button></div><div id="ctrLogBox"></div></details>';
    { const pp = A.PAT(pid); if (pp && pp.ctrAuto) h += '<p class="small-note">Este paciente te llegó del directorio del centro. Si no lo vas a atender, <button class="btn small ghost" data-act="ctrHideMe" data-pid="' + esc(pid) + '">Sacarlo de mi lista</button></p>'; }
    return h;
  }
  function paintCard() {
    const pid = S.fichaPid, view = $('#view-ficha'); if (!pid || !view || view.hidden || !canPub()) return;   /* 1.147: al equipo de la cuenta del centro no se le muestra historia clínica */
    const p = A.PAT(pid), dni = p && digits(p.dni); if (!dni || dni.length < 6) return;
    const pd0 = A.S.pd && A.S.pd[pid];
    if ((!pd0 || !pd0.ctr) && !p.ctrAuto) {                  /* paciente solo mío: no se consulta ni se publica nada */
      const old = $('#ctrHc'); if (old) old.remove(); const w = document.createElement('section'); w.id = 'ctrHc'; w.className = 'card ctr-hc-card';
      w.innerHTML = '<details class="ctr-hc"><summary><b>Centro en red</b> <span class="ctr-pill">paciente solo tuyo</span></summary><p class="small-note">' + (pd0 && pd0.ctrOut ? 'Dejó de ser paciente del centro el ' + esc(dmy(String(pd0.ctrOut.at).slice(0, 10))) + '. Lo que hagas ahora queda solo en tu cuenta.' : 'Esta ficha no está compartida con el centro: lo que cargues queda solo en tu cuenta.') + '</p><div class="row-btns"><button class="btn small" data-act="ctrShare" data-pid="' + esc(pid) + '">Compartir con el centro</button></div></details>';
      view.insertAdjacentElement('afterbegin', w); return;
    }
    const c = A.ctrHistory(pid), old = $('#ctrHc');
    if (!c || !c.data || !c.data.ok) { if (old) old.remove(); return; }
    const sig2 = pid + '|' + c.at; if (old && old.getAttribute('data-sig') === sig2) return;
    if (old) old.remove(); const w = document.createElement('section'); w.id = 'ctrHc'; w.className = 'card ctr-hc-card'; w.setAttribute('data-sig', sig2); w.innerHTML = cardHTML(pid, c.data); view.insertAdjacentElement('afterbegin', w);
  }
  const arPrev = A.afterRefresh; A.afterRefresh = function () { const r = arPrev ? arPrev.apply(this, arguments) : undefined; setTimeout(paintCard, 120); return r; };
  A.acts.ctrCons = async el => {
    const pid = el.getAttribute('data-pid'), p = A.PAT(pid); if (!p) return;
    if (!window.confirm('¿Confirmás que el paciente aceptó que los odontólogos del centro vean su historia clínica?')) return;
    try { if ((await api('ov_cpat_consent', { p_dni: digits(p.dni), p_v: 'decl' })) === false) { A.toast('Tu usuario no puede registrar el consentimiento en el centro.'); return; } const pd = A.pd(pid); pd.ctrCons = { at: new Date().toISOString() }; pd.ctr = 1; A.touchPd(pid); forget(pid); A.toast('Quedó registrado el consentimiento.'); repaint(pid); } catch (e) { A.toast('No se pudo registrar. Revisá la conexión.'); }
  };
  /* el paciente decide seguir con el odontólogo fuera del centro: se queda con su historia completa (copia de lo del centro hasta hoy); el centro conserva lo ya publicado */
  A.acts.ctrDetach = async el => {
    const pid = el.getAttribute('data-pid'), p = A.PAT(pid); if (!p) return;
    if (!window.confirm('¿El paciente decidió seguir atendiéndose con vos fuera del centro?\n\nSe copia a tu ficha lo que hicieron los otros odontólogos hasta hoy (si el paciente aceptó compartirlo) y dejás de publicar lo nuevo. El centro conserva lo que ya estaba publicado.')) return;
    let r; try { r = await api('ov_chc_list', { p_dni: digits(p.dni) }); } catch (e) { r = null; }
    if (!r || !r.ok) { A.toast('No se pudo traer la historia del centro. Revisá la conexión y probá de nuevo.'); return; }
    const pd = A.pd(pid); pd.notes = pd.notes || []; let n = 0;
    const others = (r.entries || []).filter(e => !e.mine);
    others.filter(e => e.kind !== 'anulacion').forEach(e => {
      const id = 'ctr-' + e.id; if (pd.notes.some(x => x.id === id)) return;
      pd.notes.push({ id, date: String(e.date).slice(0, 10), text: e.text, who: e.name || 'Otro odontólogo', ext: { name: e.name || '', mat: e.mat || '', room: e.room || '', from: 'centro', at: e.at }, ctrPub: 1, ctrVoid: 1 }); n++;
    });
    others.filter(e => e.kind === 'anulacion' && e.ref).forEach(e => { const x = pd.notes.filter(q => q.id === 'ctr-' + e.ref)[0]; if (x && !x.void) x.void = { date: String(e.date).slice(0, 10), why: String(e.text).replace(/^Anulada: /, ''), who: e.name || '' }; });
    pd.ctr = 0; pd.ctrOut = { at: new Date().toISOString(), copied: n }; A.touchPd(pid); forget(pid);
    A.toast('Listo: el paciente es solo tuyo. Copié ' + n + ' asiento' + (n === 1 ? '' : 's') + ' del centro a su historia.'); A.refresh();
  };
  A.acts.ctrShare = el => {
    const pid = el.getAttribute('data-pid'), p = A.PAT(pid); if (!p || digits(p.dni).length < 6) { A.toast('Para compartirlo necesita tener DNI cargado.'); return; }
    if (!window.confirm('¿Compartir este paciente con el centro? Los otros odontólogos van a poder buscarlo, y vos vas a ver lo que ellos hayan hecho (si el paciente lo aceptó).')) return;
    const pd = A.pd(pid), con = window.confirm('¿Publicar también las notas que ya tenías de este paciente?\n\nAceptar: se publican todas.\nCancelar: solo se comparte lo que cargues desde ahora.');
    if (!con) (pd.notes || []).forEach(x => { if (!x.ctrPub) { x.ctrPub = 2; x.ctrVoid = 2; } });     /* 2 = no se publica */
    pd.ctr = 1; delete pd.ctrOut; A.touchPd(pid); forget(pid); A.ctrPublish(true); A.toast('Paciente compartido con el centro.'); A.refresh();
  };
  A.acts.ctrLog = async el => {
    const p = A.PAT(el.getAttribute('data-pid')); if (!p) return; const box = $('#ctrLogBox'); if (!box) return;
    try { const L = (await api('ov_chc_access_log', { p_dni: digits(p.dni) })) || []; box.innerHTML = L.length ? '<ul class="ctr-ul">' + L.map(x => '<li><div class="meta"><span>' + esc(String(x.at).slice(0, 16).replace('T', ' ')) + '</span><span>' + esc(x.who || '') + '</span></div></li>').join('') + '</ul>' : '<p class="small-note">Todavía nadie la consultó.</p>'; } catch (e) { box.textContent = 'No se pudo traer el registro.'; }
  };

  const css = document.createElement('style'); css.id = 'ovApp159';
  css.textContent = '.ctr-hc-card{margin:0 0 12px}.ctr-hc summary{cursor:pointer;display:flex;gap:8px;align-items:center}.ctr-pill{font-size:11.5px;border:1px solid var(--line);border-radius:999px;padding:0 8px;color:var(--ink-2)}' +
    '.ctr-warn{background:var(--surface-2);border-left:4px solid var(--warn);border-radius:8px;padding:8px 12px;margin:8px 0;font-size:14px}.ctr-ul{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:6px}' +
    '.ctr-ul li{border:1px solid var(--line);border-radius:10px;padding:8px 12px;background:var(--surface-2)}.ctr-ul .meta{display:flex;gap:10px;flex-wrap:wrap;font-size:12.5px;color:var(--ink-2)}.ctr-an{opacity:.65}.ctr-ext{font-size:11.5px;color:var(--accent);border:1px solid var(--line);border-radius:999px;padding:0 8px;margin-left:6px;white-space:nowrap}.ctr-top{border-top:1px solid var(--line);margin-top:6px;padding-top:6px}.ctr-top-h{font-size:12px;font-weight:700;color:var(--accent);padding:2px 10px;text-transform:uppercase;letter-spacing:.04em}.ctr-top-b{display:flex;flex-direction:column;align-items:flex-start;width:100%;border:0;background:transparent;color:var(--ink);font:inherit;text-align:left;padding:8px 10px;cursor:pointer;border-radius:8px}.ctr-top-b:hover{background:var(--surface-2)}.ctr-top-b span{font-size:12.5px;color:var(--ink-2)}';
  document.head.appendChild(css);
})();
