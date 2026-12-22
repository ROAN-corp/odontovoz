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
  A.addPatient = function () { const p = addPrev.apply(this, arguments); try { if (p && active()) { const pd = A.pd(p.id); pd.ctr = 1; A.touchPd(p.id); } } catch (e) { /* nada */ } return p; };

  /* ---------- publicar: datos generales y asientos de evolución ---------- */
  const sig = p => [p.first, p.last, p.phone, p.email, p.cov, p.age].join('|');
  const entryOf = (n, pid, kind) => {
    const pr = A.PRO(n.pro) || {}, base = { id: String(n.id), date: n.date, name: pr.name || n.who || '', mat: pr.mat || pr.cred || '', room: myRoom() };
    return kind === 'void' ? Object.assign(base, { id: String(n.id) + '~v', kind: 'anulacion', ref: String(n.id), text: 'Anulada: ' + ((n.void && n.void.why) || 'sin motivo'), date: (n.void && n.void.date) || n.date })
      : Object.assign(base, { kind: n.auto ? 'practica' : 'nota', text: String(n.text || '').slice(0, 4000) });
  };
  let busy = false;
  A.ctrPublish = async force => {
    if (busy || !active() || navigator.onLine === false) return false; busy = true;
    try {
      const today = A.today(), pats = [], jobs = [];
      A.PATS.forEach(p => {
        const dni = digits(p.dni); if (dni.length < 6) return; const pd = A.S.pd && A.S.pd[p.id]; if (!pd || !pd.ctr) return;
        const sg = sig(p); if (force || pd.ctrSig !== sg) pats.push({ p, pd, sg, row: { dni, first: p.first, last: p.last, phone: digits(p.phone), email: p.email || '', cov: p.cov || '', age: p.age || null } });
        const ent = [], mark = [];
        (pd.notes || []).forEach(n => {
          if (!n || !n.id || !n.text || !n.date) return;
          const ready = !n.auto || n.date < today;
          if (!n.ctrPub && ready) { ent.push(entryOf(n, p.id, 'note')); mark.push([n, 'ctrPub']); }
          if (n.void && !n.ctrVoid && (n.ctrPub || ready)) { ent.push(entryOf(n, p.id, 'void')); mark.push([n, 'ctrVoid']); }
        });
        if (ent.length) jobs.push({ pid: p.id, dni, ent: ent.slice(0, 100), mark: mark.slice(0, 100) });
      });
      for (let i = 0; i < pats.length; i += 50) { const part = pats.slice(i, i + 50); await api('ov_cpat_put', { p_list: part.map(x => x.row) }); part.forEach(x => { x.pd.ctrSig = x.sg; A.touchPd(x.p.id); }); }
      for (const j of jobs) { await api('ov_chc_add', { p_dni: j.dni, p_list: j.ent }); j.mark.forEach(m => { m[0][m[1]] = 1; }); A.touchPd(j.pid); }
      return true;
    } catch (e) { return false; } finally { busy = false; }
  };
  setInterval(() => { if (active() && !document.hidden) A.ctrPublish(); }, 90000);
  setTimeout(() => { if (active()) A.ctrPublish(); }, 12000);

  /* ---------- «Pacientes del centro»: buscar y traer a mi consultorio ---------- */
  let found = [], qT = null;
  A.ctrExtra.push(() => '<h3 class="sl-h">Pacientes del centro</h3><div class="field"><label for="ctrQ">Buscá por nombre o DNI y traelo a tu consultorio</label><input id="ctrQ" data-in="ctrFind" autocomplete="off" placeholder="Ej.: Pérez o 30111222"></div><div id="ctrRes">' + resHTML() + '</div>' +
    '<p class="small-note">Son solo datos generales (nombre, DNI, teléfono, obra social). Al traerlo, se crea su ficha en TU cuenta: tus notas y tus cobros son solo tuyos.</p>');
  const resHTML = () => (found.length ? '<ul class="sl-ul">' + found.map((p, i) => '<li class="sl-row"><div class="sl-who"><b>' + esc(((p.first || '') + ' ' + (p.last || '')).trim() || 'Paciente') + '</b><span>DNI ' + esc(p.dni) + (p.cov ? ' · ' + esc(p.cov) : '') + (p.cons ? ' · aceptó compartir su historia' : '') + '</span></div><div class="sl-b"><button class="btn small primary" data-act="ctrBring" data-i="' + i + '">Traer a mi consultorio</button></div></li>').join('') + '</ul>' : '');
  A.ins.ctrFind = el => {
    clearTimeout(qT); const q = el.value.trim();
    qT = setTimeout(async () => { if (q.length < 2) { found = []; } else { try { found = (await api('ov_cpat_search', { p_q: q })) || []; } catch (e) { found = []; } } const h = $('#ctrRes'); if (h) h.innerHTML = resHTML(); }, 300);
  };
  /* trae al paciente: si ya está en mi cuenta lo abre; si no, crea su ficha (en MI cuenta) con los datos generales */
  const bring = p => {
    const dni = digits(p.dni); let loc = A.PATS.filter(x => digits(x.dni) === dni)[0], nuevo = false;
    if (!loc) { loc = A.addPatient({ first: p.first || 'Paciente', last: p.last || '', age: p.age || 30, cov: p.cov || 'Particular', dni, phone: p.phone || '', email: p.email || '', pro: (A.myProId && A.myProId()) || undefined }); nuevo = true; if (!p.age) A.setProfile(loc.id, { age: 0 }); }
    const pd = A.pd(loc.id); if (!pd.ctr) { pd.ctr = 1; A.touchPd(loc.id); }
    return { loc, nuevo };
  };
  A.acts.ctrBring = el => {
    const p = found[+el.getAttribute('data-i')]; if (!p) return; const r = bring(p);
    A.toast(r.nuevo ? 'Paciente traído a tu consultorio.' : 'Ya lo tenías: abro su ficha.'); S.modal = null; A.renderModal(); A.openFicha(r.loc.id);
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
  { const st = document.createElement('style'); st.textContent = '.ctr-hc>summary{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center;cursor:pointer}.ctr-hc .ctr-one{flex:1 1 220px;min-width:0;font-size:13px;color:var(--ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'; document.head.appendChild(st); }
  const dmy = d => (A.fmtDMY ? A.fmtDMY(String(d).slice(0, 10)) : d);
  function cardHTML(pid, r) {
    const others = (r.entries || []).filter(e => !e.mine), isCenter = !!(A.centroInfo && A.centroInfo() && A.centroInfo().center);
    const last = others.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)))[0], cut = t => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > 60 ? t.slice(0, 59) + '…' : t; };
    const one = last ? '<span class="ctr-one">' + esc(dmy(last.date)) + ' · ' + esc(last.name || 'Odontólogo') + ': ' + esc(cut(last.text)) + '</span>' + (others.length > 1 ? ' <span class="ctr-pill">+' + (others.length - 1) + ' más</span>' : '') : '<span class="ctr-one">' + (r.cons ? 'Sin asientos de otros odontólogos' : 'Falta el consentimiento del paciente') + '</span>';
    let warn = '';
    if (!r.cons) warn = '<div class="ctr-warn">El paciente todavía no aceptó compartir su historia clínica con los otros odontólogos del centro: por ahora ves solo lo que cargaste vos. <button class="btn small" data-act="ctrCons" data-pid="' + esc(pid) + '">El paciente aceptó</button></div>';
    let h = '<details class="ctr-hc"' + (hcOpen[pid] ? ' open' : '') + ' data-pid="' + esc(pid) + '"><summary><b>Historia del centro</b> <span class="ctr-pill">inalterable</span> ' + one + '</summary>';
    h += others.length ? '<ul class="ctr-ul">' + others.map(e => '<li' + (e.kind === 'anulacion' ? ' class="ctr-an"' : '') + '><div class="meta"><span>' + esc(dmy(e.date)) + '</span><span>' + esc(e.name || 'Odontólogo') + (e.mat ? ' · ' + esc(e.mat) : '') + (e.room ? ' · Cons. ' + esc(e.room) : '') + '</span></div><div class="ev-txt">' + esc(e.text) + '</div></li>').join('') + '</ul>'
      : '<p class="small-note">' + (r.cons ? 'Ningún otro odontólogo cargó asientos de este paciente.' : '') + '</p>';
    h += '<p class="small-note">Solo lectura. Los asientos no se modifican ni se borran: las correcciones se agregan. Cada consulta de esta historia queda registrada.' + (isCenter ? ' <button class="btn small" data-act="ctrLog" data-pid="' + esc(pid) + '">¿Quién la consultó?</button>' : '') + '</p><div class="row-btns"><button class="btn small" data-act="ctrDetach" data-pid="' + esc(pid) + '">Ya no es paciente del centro (me lo llevo)</button></div><div id="ctrLogBox"></div></details>';
    { const pp = A.PAT(pid); if (pp && pp.ctrAuto) h += '<p class="small-note">Este paciente te llegó del directorio del centro. Si no lo vas a atender, <button class="btn small ghost" data-act="ctrHideMe" data-pid="' + esc(pid) + '">Sacarlo de mi lista</button></p>'; }
    return warn + h;
  }
  async function paintCard() {
    const pid = S.fichaPid, view = $('#view-ficha'); if (!pid || !view || view.hidden || !active()) return;
    const p = A.PAT(pid), dni = p && digits(p.dni); if (!dni || dni.length < 6) return;
    const pd0 = A.S.pd && A.S.pd[pid];
    if ((!pd0 || !pd0.ctr) && !p.ctrAuto) {                  /* paciente solo mío: no se consulta ni se publica nada */
      const old = $('#ctrHc'); if (old) old.remove(); const w = document.createElement('section'); w.id = 'ctrHc'; w.className = 'card ctr-hc-card';
      w.innerHTML = '<details class="ctr-hc"><summary><b>Centro en red</b> <span class="ctr-pill">paciente solo tuyo</span></summary><p class="small-note">' + (pd0 && pd0.ctrOut ? 'Dejó de ser paciente del centro el ' + esc(dmy(String(pd0.ctrOut.at).slice(0, 10))) + '. Lo que hagas ahora queda solo en tu cuenta.' : 'Esta ficha no está compartida con el centro: lo que cargues queda solo en tu cuenta.') + '</p><div class="row-btns"><button class="btn small" data-act="ctrShare" data-pid="' + esc(pid) + '">Compartir con el centro</button></div></details>';
      view.insertAdjacentElement('afterbegin', w); return;
    }
    let c = cache[pid]; const fresh = c && Date.now() - c.at < 60000;
    const put = () => { const old = $('#ctrHc'); if (old) old.remove(); const w = document.createElement('section'); w.id = 'ctrHc'; w.className = 'card ctr-hc-card'; w.innerHTML = cardHTML(pid, cache[pid].data); view.insertAdjacentElement('afterbegin', w); };
    if (fresh) { if (!$('#ctrHc')) put(); return; }
    try { const r = await api('ov_chc_list', { p_dni: dni }); if (r && r.ok) { cache[pid] = { at: Date.now(), data: r }; if (S.fichaPid === pid) put(); } } catch (e) { /* nada */ }
  }
  const arPrev = A.afterRefresh; A.afterRefresh = function () { const r = arPrev ? arPrev.apply(this, arguments) : undefined; setTimeout(paintCard, 120); return r; };
  A.acts.ctrCons = async el => {
    const pid = el.getAttribute('data-pid'), p = A.PAT(pid); if (!p) return;
    if (!window.confirm('¿Confirmás que el paciente aceptó que los odontólogos del centro vean su historia clínica?')) return;
    try { await api('ov_cpat_consent', { p_dni: digits(p.dni), p_v: 'decl' }); const pd = A.pd(pid); pd.ctrCons = { at: new Date().toISOString() }; pd.ctr = 1; A.touchPd(pid); delete cache[pid]; A.toast('Quedó registrado el consentimiento.'); paintCard(); } catch (e) { A.toast('No se pudo registrar. Revisá la conexión.'); }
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
    pd.ctr = 0; pd.ctrOut = { at: new Date().toISOString(), copied: n }; A.touchPd(pid); delete cache[pid];
    A.toast('Listo: el paciente es solo tuyo. Copié ' + n + ' asiento' + (n === 1 ? '' : 's') + ' del centro a su historia.'); A.refresh();
  };
  A.acts.ctrShare = el => {
    const pid = el.getAttribute('data-pid'), p = A.PAT(pid); if (!p || digits(p.dni).length < 6) { A.toast('Para compartirlo necesita tener DNI cargado.'); return; }
    if (!window.confirm('¿Compartir este paciente con el centro? Los otros odontólogos van a poder buscarlo, y vos vas a ver lo que ellos hayan hecho (si el paciente lo aceptó).')) return;
    const pd = A.pd(pid), con = window.confirm('¿Publicar también las notas que ya tenías de este paciente?\n\nAceptar: se publican todas.\nCancelar: solo se comparte lo que cargues desde ahora.');
    if (!con) (pd.notes || []).forEach(x => { if (!x.ctrPub) { x.ctrPub = 2; x.ctrVoid = 2; } });     /* 2 = no se publica */
    pd.ctr = 1; delete pd.ctrOut; A.touchPd(pid); delete cache[pid]; A.ctrPublish(true); A.toast('Paciente compartido con el centro.'); A.refresh();
  };
  /* en la lista de evolución: las notas copiadas del centro se distinguen */
  function chips() {
    const pid = S.fichaPid, pd = pid && A.S.pd && A.S.pd[pid]; if (!pd || !pd.notes) return;
    document.querySelectorAll('#view-ficha .ev-n').forEach(li => {
      if (li.querySelector('.ctr-ext')) return; const b = li.querySelector('[data-id]'); const n = b && pd.notes.filter(x => x.id === b.getAttribute('data-id'))[0]; if (!n || !n.ext) return;
      const meta = li.querySelector('.meta'); if (meta) meta.insertAdjacentHTML('beforeend', '<span class="ctr-ext" title="Copiada del centro odontológico">📋 del centro · ' + esc(n.ext.name || '') + (n.ext.mat ? ' · ' + esc(n.ext.mat) : '') + '</span>');
    });
  }
  const chPrev = A.afterRefresh; A.afterRefresh = function () { const r = chPrev ? chPrev.apply(this, arguments) : undefined; setTimeout(chips, 100); return r; };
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
