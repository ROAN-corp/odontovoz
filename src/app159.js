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
    if (!loc) { loc = A.addPatient({ first: p.first || 'Paciente', last: p.last || '', age: p.age || 30, cov: p.cov || 'Particular', dni, phone: p.phone || '', email: p.email || '', pro: (A.myProId && A.myProId()) || undefined }); nuevo = true; }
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
  const cache = {};
  const dmy = d => (A.fmtDMY ? A.fmtDMY(String(d).slice(0, 10)) : d);
  function cardHTML(pid, r) {
    const others = (r.entries || []).filter(e => !e.mine), isCenter = !!(A.centroInfo && A.centroInfo() && A.centroInfo().center);
    let h = '<details class="ctr-hc" open><summary><b>Historia del centro</b> <span class="ctr-pill">inalterable</span></summary>';
    if (!r.cons) h += '<div class="ctr-warn">El paciente todavía no aceptó compartir su historia clínica con los otros odontólogos del centro: por ahora ves solo lo que cargaste vos. <button class="btn small" data-act="ctrCons" data-pid="' + esc(pid) + '">El paciente aceptó</button></div>';
    h += others.length ? '<ul class="ctr-ul">' + others.map(e => '<li' + (e.kind === 'anulacion' ? ' class="ctr-an"' : '') + '><div class="meta"><span>' + esc(dmy(e.date)) + '</span><span>' + esc(e.name || 'Odontólogo') + (e.mat ? ' · ' + esc(e.mat) : '') + (e.room ? ' · Cons. ' + esc(e.room) : '') + '</span></div><div class="ev-txt">' + esc(e.text) + '</div></li>').join('') + '</ul>'
      : '<p class="small-note">' + (r.cons ? 'Ningún otro odontólogo cargó asientos de este paciente.' : '') + '</p>';
    h += '<p class="small-note">Solo lectura. Los asientos no se modifican ni se borran: las correcciones se agregan. Cada consulta de esta historia queda registrada.' + (isCenter ? ' <button class="btn small" data-act="ctrLog" data-pid="' + esc(pid) + '">¿Quién la consultó?</button>' : '') + '</p><div id="ctrLogBox"></div></details>';
    return h;
  }
  async function paintCard() {
    const pid = S.fichaPid, view = $('#view-ficha'); if (!pid || !view || view.hidden || !active()) return;
    const p = A.PAT(pid), dni = p && digits(p.dni); if (!dni || dni.length < 6) return;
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
  A.acts.ctrLog = async el => {
    const p = A.PAT(el.getAttribute('data-pid')); if (!p) return; const box = $('#ctrLogBox'); if (!box) return;
    try { const L = (await api('ov_chc_access_log', { p_dni: digits(p.dni) })) || []; box.innerHTML = L.length ? '<ul class="ctr-ul">' + L.map(x => '<li><div class="meta"><span>' + esc(String(x.at).slice(0, 16).replace('T', ' ')) + '</span><span>' + esc(x.who || '') + '</span></div></li>').join('') + '</ul>' : '<p class="small-note">Todavía nadie la consultó.</p>'; } catch (e) { box.textContent = 'No se pudo traer el registro.'; }
  };

  const css = document.createElement('style'); css.id = 'ovApp159';
  css.textContent = '.ctr-hc-card{margin:0 0 12px}.ctr-hc summary{cursor:pointer;display:flex;gap:8px;align-items:center}.ctr-pill{font-size:11.5px;border:1px solid var(--line);border-radius:999px;padding:0 8px;color:var(--ink-2)}' +
    '.ctr-warn{background:var(--surface-2);border-left:4px solid var(--warn);border-radius:8px;padding:8px 12px;margin:8px 0;font-size:14px}.ctr-ul{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:6px}' +
    '.ctr-ul li{border:1px solid var(--line);border-radius:10px;padding:8px 12px;background:var(--surface-2)}.ctr-ul .meta{display:flex;gap:10px;flex-wrap:wrap;font-size:12.5px;color:var(--ink-2)}.ctr-an{opacity:.65}.ctr-top{border-top:1px solid var(--line);margin-top:6px;padding-top:6px}.ctr-top-h{font-size:12px;font-weight:700;color:var(--accent);padding:2px 10px;text-transform:uppercase;letter-spacing:.04em}.ctr-top-b{display:flex;flex-direction:column;align-items:flex-start;width:100%;border:0;background:transparent;color:var(--ink);font:inherit;text-align:left;padding:8px 10px;cursor:pointer;border-radius:8px}.ctr-top-b:hover{background:var(--surface-2)}.ctr-top-b span{font-size:12.5px;color:var(--ink-2)}';
  document.head.appendChild(css);
})();
