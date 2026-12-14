/* ===== 1.102: Agenda del centro: quienes administran el centro y la secretaría ven las agendas de todos los odontólogos vinculados y dan turnos; cada odontólogo ve solo la suya ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, CL = A.cloud, esc = A.esc, $ = q => document.querySelector(q);
  if (!CL || !CL.api) return;
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* nada */ } } };
  const real = () => !!(CL.session && CL.conf && CL.conf() && !A.DEMO && !CL.readonly);
  const api = (fn, body) => CL.api('/rest/v1/rpc/' + fn, { method: 'POST', body: body || {} });
  const today = () => A.today();

  /* ---------- 1. el odontólogo vinculado publica sus turnos (hora, paciente, motivo y estado; nunca cobros) ---------- */
  let lastJ = '', busy = false, pt = null;
  const inCenter = () => !!(A.centroLink && A.centroLink()) && !A.centroOn();
  const collect = () => {
    const from = today(), cl = A.centroLocId ? A.centroLocId() : null, days = {};
    for (let i = 0; i < 31; i++) {
      const d = A.add(from, i), rows = [];
      (A.day(d) || []).forEach(a => {
        if (!a || a.type === 'block' || a.status === 'cancelado') return;
        if (cl && a.loc && a.loc !== cl) return;                       /* lo de otro consultorio propio no se publica */
        const p = A.PAT && A.PAT(a.pid);
        rows.push({ i: String(a.id || ''), t: +a.start || 0, d: +a.dur || 30, n: (p && p.name) || 'Paciente', w: String(a.what || ''), s: String(a.status || 'pendiente') });
      });
      if (rows.length) days[d] = rows;
    }
    return { from, days };
  };
  async function publish(force) {
    if (!real() || busy || !inCenter()) return;
    const c = collect(), js = JSON.stringify(c);
    if (!force && js === lastJ) return;
    busy = true;
    try { await api('ov_cag_put', { p_from: c.from, p_days: c.days }); lastJ = js; } catch (e) { /* se reintenta */ } finally { busy = false; }
  }
  A.cagPublish = publish;
  const sn = A.saveNow; A.saveNow = function () { const r = sn.apply(this, arguments); clearTimeout(pt); pt = setTimeout(() => publish(false), 5000); return r; };
  setInterval(() => publish(false), 5 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) publish(false); });
  setTimeout(() => publish(true), 9000);

  /* ---------- 2. quién la ve: lo decide el servidor ---------- */
  let can = ls.get('odontovoz.cagCan', '') === '1';
  async function who() {
    if (!real()) { can = false; menu(); return; }
    try { const r = await api('ov_cag_who'); can = !!r; ls.set('odontovoz.cagCan', can ? '1' : ''); } catch (e) { /* queda lo último que se supo */ }
    menu();
  }
  const ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M8 14h2M12 14h2M16 14h2M8 18h2M12 18h2"/></svg>';
  function menu() {
    const nav = $('#gearMenu .dr-nav'); if (!nav) return; const ex = $('#drCag');
    if (!(real() && can)) { if (ex) ex.remove(); return; }
    if (ex) return;
    nav.insertAdjacentHTML('afterbegin', '<button class="dnav" id="drCag" data-act="cagOpen">' + ICO + '<span class="t">Agenda del centro</span></button>');
  }
  const arPrev = A.afterRefresh; A.afterRefresh = function () { if (arPrev) arPrev.apply(this, arguments); try { menu(); } catch (e) { /* nada */ } };
  setTimeout(who, 5000); setInterval(() => { if (!document.hidden) who(); }, 10 * 60000);

  /* ---------- 3. la pantalla ---------- */
  const G = { day: today(), data: null, err: '', busy: false, q: '', only: '', book: null, tab: 'agenda', inv: null, msg: '' };
  const stCls = s => (s === 'atendido' ? 'ok' : s === 'confirmado' ? 'ok' : s === 'ausente' || s === 'cancelado' ? 'bad' : s === 'pedido' ? 'warn' : '');
  const stTxt = s => s === 'pedido' ? 'Pedido nuevo' : (A.STATUS_LABEL && A.STATUS_LABEL[s]) || s;
  async function load() {
    G.busy = true; G.err = ''; paint();
    try { G.data = await api('ov_cag_list', { p_from: G.day, p_to: G.day }); }
    catch (e) { G.err = 'No se pudo traer la agenda. Revisá la conexión.'; }
    G.busy = false; paint();
  }
  function paint() { if (S.tab === 'ctrpan' && A.render.ctrpan) A.render.ctrpan(); if (S.modal && S.modal.type === 'cag') A.renderModal(); }
  MF.cag = () => {
    const bk = G.book; if (!bk) return A.modalShell('Dar un turno', '<p class="small-note">Listo.</p>', '<button class="btn primary" data-act="closeModal">Cerrar</button>', true);
    return A.modalShell('Dar un turno', bookHTML(), '<button class="btn" data-act="cagBack">‹ Volver</button>' + (bk.step === 'form' ? '<button class="btn primary" data-act="cagSave">Dar el turno</button>' : ''), true);
  };
  /* la pantalla del centro: solapas «Agenda» y «Odontólogos» */
  function agendaHTML() {
    const D = G.data;
    let b = '<div class="cag-bar"><button class="btn" data-act="cagDay" data-n="-1" aria-label="Día anterior">‹</button><b class="cag-day">' + esc(A.fmtLong(G.day)) + (G.day === today() ? ' · hoy' : '') + '</b><button class="btn" data-act="cagDay" data-n="1" aria-label="Día siguiente">›</button>' +
      '<button class="btn" data-act="cagDay" data-n="0">Hoy</button><input type="date" class="cag-date" value="' + esc(G.day) + '" data-chg="cagDate" aria-label="Elegir día"><button class="btn primary" data-act="cagNew">+ Dar turno</button></div>';
    if (G.err) b += '<p class="m-msg">' + esc(G.err) + '</p>';
    if (!D) return b + '<p class="small-note">' + (G.busy ? 'Trayendo las agendas…' : '') + '</p>';
    const q = G.q.trim().toLowerCase(), list = (D.dentists || []).filter(x => !q || (x.name + ' ' + (x.room || '')).toLowerCase().indexOf(q) >= 0);
    const rows = (D.days || {})[G.day] || [], by = {}; rows.forEach(r => { (by[r.m] = by[r.m] || []).push(r); });
    b += '<div class="cag-f"><input type="search" id="cagQ" data-in="cagQ" value="' + esc(G.q) + '" placeholder="Buscar odontólogo o consultorio" aria-label="Buscar odontólogo"><span class="small-note">' + rows.length + ' turnos en ' + (D.dentists || []).length + ' consultorios' + (G.busy ? ' · actualizando…' : '') + '</span><button class="btn" data-act="cagReload">Actualizar</button></div>';
    b += list.length ? '<div class="cag-grid">' + list.map(x => {
      const r = by[x.m] || [];
      return '<section class="cag-col"><header><b>' + esc(x.name || 'Odontólogo') + '</b><span>Consultorio ' + esc(x.room || '—') + '</span></header>' +
        (r.length ? '<ul>' + r.map(t => '<li class="cag-t ' + stCls(t.s) + '"><b>' + A.mm(t.t) + '</b><span class="cag-n">' + esc(t.n || '') + '</span><small>' + esc(t.w || '') + (t.w ? ' · ' : '') + esc(stTxt(t.s)) + '</small></li>').join('') + '</ul>' : '<p class="cag-e">Sin turnos</p>') +
        '<button class="btn small" data-act="cagNew" data-h="' + esc(x.m) + '">+ Turno con este odontólogo</button></section>';
    }).join('') + '</div>' : '<p class="small-note">' + ((D.dentists || []).length ? 'No hay odontólogos con ese nombre.' : 'Todavía no hay odontólogos vinculados. Invitalos desde la solapa «Odontólogos».') + '</p>';
    return b + '<p class="small-note">Ves hora, paciente, motivo y estado. No ves cobros ni aranceles: eso es de cada odontólogo. Los turnos que das acá le llegan a su agenda en un minuto.</p>';
  }
  const boss = () => !!(A.centroInfo && A.centroInfo() && A.centroInfo().center);
  const PUB = 'https://odontovoz.com.ar/app/?centro=';
  function odonHTML() {
    const D = G.data, c = boss() ? A.centroInfo().center : null, dl = (D && D.dentists) || [];
    let b = '<div class="cag-sec"><h2>Odontólogos del centro <span class="count">' + dl.length + '</span></h2>' +
      (dl.length ? '<ul class="cag-ul">' + dl.map(x => '<li><b>' + esc(x.name || 'Odontólogo') + '</b><span>Consultorio ' + esc(x.room || '—') + '</span></li>').join('') + '</ul>' : '<p class="small-note">Todavía no hay nadie vinculado.</p>') + '</div>';
    if (!c) return b + '<p class="small-note">Los socios del centro son quienes invitan y aprueban odontólogos.</p>';
    const pend = (c.links || []).filter(l => l.status === 'pendiente');
    if (pend.length) b += '<div class="cag-sec"><h2>Esperan tu aprobación <span class="count">' + pend.length + '</span></h2><ul class="cag-ul">' + pend.map(l => '<li><b>' + esc(l.name || l.email || 'Odontólogo') + '</b><span>Consultorio ' + esc(l.room || '—') + '</span><button class="btn primary" data-act="cagApr" data-m="' + esc(l.member) + '">Aprobar</button></li>').join('') + '</ul></div>';
    b += '<div class="cag-sec"><h2>Invitar odontólogos</h2><p class="small-note">Escribí una línea por odontólogo: nombre, coma y número de consultorio. Después copiás los links y se los mandás por WhatsApp a cada uno.</p>' +
      '<textarea id="cagInv" rows="5" placeholder="Dra. Pérez, 5&#10;Dr. Ruiz, 7">' + esc(G.invTxt || '') + '</textarea><div class="row-btns"><button class="btn primary" data-act="cagInvite">Crear invitaciones</button>' + (G.inv && G.inv.length ? '<button class="btn" data-act="cagInvCopy">Copiar todos los links</button>' : '') + '</div>' +
      (G.inv && G.inv.length ? '<ul class="cag-ul">' + G.inv.map(i => '<li><b>' + esc(i.name) + '</b><span>Consultorio ' + esc(i.room || '—') + '</span><button class="btn small" data-act="cagCopy" data-t="' + esc(PUB + encodeURIComponent(c.code) + '&i=' + encodeURIComponent(i.token)) + '">Copiar link</button></li>').join('') + '</ul>' : '') + '</div>' +
      '<div class="cag-sec"><h2>Link general</h2><p class="small-note">Para que los pacientes pidan turno con cualquier odontólogo del centro.</p><div class="row-btns"><button class="btn" data-act="cagCopy" data-t="https://odontovoz.com.ar/centro.html?c=' + esc(c.code) + '">Copiar link del turnero</button></div></div>';
    return b + (G.msg ? '<p class="m-msg">' + esc(G.msg) + '</p>' : '');
  }
  A.render.ctrpan = () => {
    const host = $('#view-ctrpan'); if (!host) return;
    const np = boss() ? (A.centroInfo().center.links || []).filter(l => l.status === 'pendiente').length : 0;
    host.innerHTML = '<div class="cag"><div class="ag-bar"><h1 class="ag-title">Centro<small>' + esc((G.data && G.data.name) || 'odontológico') + '</small></h1></div>' +
      '<div class="cag-tabs"><button class="btn' + (G.tab === 'agenda' ? ' primary' : '') + '" data-act="cagTab" data-t="agenda">Agenda de todos</button><button class="btn' + (G.tab === 'odon' ? ' primary' : '') + '" data-act="cagTab" data-t="odon">Odontólogos' + (np ? ' (' + np + ' nuevos)' : '') + '</button></div>' +
      (G.tab === 'odon' ? odonHTML() : agendaHTML()) + '</div>';
  };
  A.acts.cagTab = el => { G.tab = el.getAttribute('data-t'); G.msg = ''; if (G.tab === 'odon' && A.centroLoad) A.centroLoad().then(() => A.render.ctrpan()); A.render.ctrpan(); };
  A.acts.cagApr = async el => { try { await api('ov_center_set', { p_member: el.getAttribute('data-m'), p_status: 'activo', p_room: null }); G.msg = ''; A.toast('Odontólogo aprobado.'); } catch (e) { G.msg = 'No se pudo aprobar.'; } if (A.centroLoad) await A.centroLoad(); await load(); };
  A.acts.cagInvite = async () => {
    const txt = (($('#cagInv') || {}).value || ''); G.invTxt = txt;
    const list = txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const p = l.split(/[,;\t]/); return { name: (p[0] || '').trim(), room: (p.slice(1).join(' ') || '').trim(), admin: false }; });
    if (!list.length) { G.msg = 'Escribí al menos un odontólogo.'; A.render.ctrpan(); return; }
    try { G.inv = await api('ov_center_invite', { p_list: list }); G.msg = ''; G.invTxt = ''; A.toast('Invitaciones creadas.'); } catch (e) { G.msg = 'No se pudieron crear las invitaciones.'; }
    A.render.ctrpan();
  };
  A.acts.cagInvCopy = () => { const c = boss() && A.centroInfo().center; if (!c || !G.inv) return; const t = G.inv.map(i => i.name + (i.room ? ' (consultorio ' + i.room + ')' : '') + ': ' + PUB + encodeURIComponent(c.code) + '&i=' + encodeURIComponent(i.token)).join('\n'); A.acts.cagCopy({ getAttribute: () => t }); };
  A.acts.cagCopy = el => { const t = el.getAttribute('data-t'); try { navigator.clipboard.writeText(t).then(() => A.toast('Copiado.'), () => A.toast('No se pudo copiar.')); } catch (e) { A.toast('No se pudo copiar.'); } };
  A.acts.cagOpen = () => { if (!real()) return; if (A.hideDrawer) A.hideDrawer(); G.day = today(); G.book = null; G.tab = 'agenda'; S.tab = 'ctrpan'; S.panel = null; A.refresh(); window.scrollTo(0, 0); if (A.centroLoad) A.centroLoad(); load(); };
  A.acts.cagDay = el => { const n = +el.getAttribute('data-n'); G.day = n === 0 ? today() : A.add(G.day, n); load(); };
  A.chg.cagDate = el => { if (/^\d{4}-\d\d-\d\d$/.test(el.value)) { G.day = el.value; load(); } };
  A.acts.cagReload = () => load();
  A.ins.cagQ = el => { G.q = el.value; const pos = el.selectionStart; A.render.ctrpan(); const i = $('#cagQ'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (e) { /* nada */ } } };

  /* ---------- 4. dar un turno (mismo camino que el turnero del centro: el horario tiene que estar libre y le llega al odontólogo) ---------- */
  const names = () => { const m = {}; ((G.data && G.data.dentists) || []).forEach(x => { m[x.m] = x.name || 'Odontólogo'; }); return m; };
  A.acts.cagNew = async el => {
    const h = el && el.getAttribute && el.getAttribute('data-h') || '';
    G.book = { step: 'k', h, k: '', motives: null, days: null, pick: null, msg: '', f: {} }; S.modal = { type: 'cag' }; A.renderModal();
    try { const r = await api('ov_cbook_get', { p_code: G.data.code }); G.book.motives = (r && r.motives) || []; if (!r || !r.ok) G.book.msg = (r && r.msg) || 'El turnero del centro no está disponible.'; }
    catch (e) { G.book.msg = 'No se pudo traer los motivos.'; }
    A.renderModal();
  };
  A.acts.cagBack = () => { G.book = null; S.modal = null; A.renderModal(); load(); };
  A.chg.cagK = async el => {
    const bk = G.book; bk.k = el.value; bk.days = null; bk.pick = null; bk.msg = ''; if (!bk.k) { A.renderModal(); return; }
    A.renderModal();
    try { const r = await api('ov_cbook_slots', { p_code: G.data.code, p_k: bk.k, p_h: bk.h || null }); bk.days = (r && r.days) || {}; }
    catch (e) { bk.msg = 'No se pudieron traer los horarios.'; }
    A.renderModal();
  };
  A.acts.cagPick = el => { const bk = G.book; bk.pick = { date: el.getAttribute('data-d'), t: +el.getAttribute('data-t'), du: +el.getAttribute('data-du'), h: el.getAttribute('data-h'), pro: el.getAttribute('data-pro') }; bk.step = 'form'; bk.msg = ''; A.renderModal(); };
  A.acts.cagEdit = () => { G.book.step = 'k'; A.renderModal(); };
  function bookHTML() {
    const bk = G.book, nm = names();
    if (bk.step === 'form' && bk.pick) {
      const p = bk.pick, f = bk.f;
      const F = (id, lab, ph, extra) => '<div class="field"><label for="cg_' + id + '">' + lab + '</label><input id="cg_' + id + '" value="' + esc(f[id] || '') + '" placeholder="' + (ph || '') + '" ' + (extra || '') + '></div>';
      return '<p class="m-lead"><b>' + esc(nm[p.h] || 'Odontólogo') + '</b> · ' + esc(A.fmtLong(p.date)) + ' · ' + A.mm(p.t) + ' <button class="btn small" data-act="cagEdit">Cambiar horario</button></p>' +
        '<div class="row2">' + F('first', 'Nombre', '', 'autocomplete="off"') + F('last', 'Apellido', '', 'autocomplete="off"') + '</div>' +
        '<div class="row2">' + F('dni', 'DNI', 'Sin puntos', 'inputmode="numeric"') + F('phone', 'Celular', 'Con característica', 'inputmode="tel"') + '</div>' +
        '<div class="row2">' + F('cov', 'Obra social (opcional)', '') + F('note', 'Nota (opcional)', '') + '</div>' + (bk.msg ? '<p class="m-msg">' + esc(bk.msg) + '</p>' : '');
    }
    const ms = bk.motives || [];
    let b = '<div class="field"><label for="cgK">Motivo de la consulta</label><select id="cgK" data-chg="cagK"><option value="">Elegí…</option>' + ms.map(m => '<option value="' + esc(m.k) + '"' + (m.k === bk.k ? ' selected' : '') + '>' + esc(m.label) + '</option>').join('') + '</select></div>';
    if (bk.h) b += '<p class="small-note">Solo con <b>' + esc(nm[bk.h] || 'ese odontólogo') + '</b>. <button class="btn small" data-act="cagAny">Ver todos</button></p>';
    if (bk.motives === null && !bk.msg) b += '<p class="small-note">Trayendo motivos…</p>';
    if (bk.days) {
      const ks = Object.keys(bk.days).sort();
      b += ks.length ? ks.slice(0, 14).map(d => '<h3 class="sl-h">' + esc(A.fmtLong(d)) + '</h3><div class="cag-sl">' + bk.days[d].map(s => '<button class="btn small" data-act="cagPick" data-d="' + d + '" data-t="' + s.t + '" data-du="' + (s.d || 30) + '" data-h="' + esc(s.h) + '" data-pro="' + esc(s.pro || '') + '">' + A.mm(s.t) + ' · ' + esc(nm[s.h] || '') + '</button>').join('') + '</div>').join('') : '<p class="small-note">No hay horarios libres para ese motivo. Los odontólogos cargan sus horarios del centro en su agenda.</p>';
    }
    return b + (bk.msg ? '<p class="m-msg">' + esc(bk.msg) + '</p>' : '');
  }
  A.acts.cagAny = () => { G.book.h = ''; if (G.book.k) A.chg.cagK({ value: G.book.k }); else A.renderModal(); };
  A.acts.cagSave = async () => {
    const bk = G.book, p = bk.pick, g = id => (($('#cg_' + id) || {}).value || '').trim();
    ['first', 'last', 'dni', 'phone', 'cov', 'note'].forEach(k => { bk.f[k] = g(k); });
    if (bk.f.first.length < 2 || bk.f.last.length < 2 || bk.f.dni.replace(/\D/g, '').length < 6 || bk.f.phone.replace(/\D/g, '').length < 8) { bk.msg = 'Revisá nombre, apellido, DNI y celular.'; A.renderModal(); return; }
    try {
      const r = await api('ov_cbook_request', { p_code: G.data.code, p_h: p.h, p_req: { type: bk.k, date: p.date, start: p.t, pro: p.pro, dur: p.du, first: bk.f.first, last: bk.f.last, dni: bk.f.dni, phone: bk.f.phone, cov: bk.f.cov, note: bk.f.note || 'Dado por la secretaría del centro' } });
      if (!r || !r.ok) { bk.msg = (r && r.msg) || 'No se pudo dar el turno.'; if (r && r.taken) { bk.step = 'k'; A.chg.cagK({ value: bk.k }); return; } A.renderModal(); return; }
      A.toast('Turno dado. Le llega al odontólogo en un minuto.'); G.day = p.date; G.book = null; S.modal = null; A.renderModal(); await load();
    } catch (e) { bk.msg = 'No se pudo dar el turno. Revisá la conexión.'; A.renderModal(); }
  };

  const css = document.createElement('style'); css.id = 'ovApp188';
  css.textContent = '.cag{max-width:1200px;margin:0 auto;padding:0 16px 40px}.cag-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}.cag-tabs .btn{font-size:16px;padding:12px 18px}.cag-sec{border:1px solid var(--line);border-radius:14px;background:var(--surface);padding:14px;margin:0 0 14px}.cag-sec h2{margin:0 0 8px;font-size:18px}.cag-sec textarea{width:100%;box-sizing:border-box;margin:6px 0}.cag-ul{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:6px}.cag-ul li{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 10px;border:1px solid var(--line);border-radius:10px}.cag-ul li b{flex:1;min-width:140px}.cag-ul li span{color:var(--ink-2);font-size:14px}.cag-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 10px}.cag-day{flex:1;min-width:150px;text-align:center;font-size:17px}.cag-date{border:1px solid var(--line);border-radius:8px;padding:6px;background:var(--surface);color:var(--ink)}' +
    '.cag-f{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 10px}.cag-f input{flex:1;min-width:180px}' +
    '.cag-grid{display:flex;gap:10px;overflow-x:auto;padding-bottom:8px;align-items:flex-start}.cag-col{flex:0 0 210px;border:1px solid var(--line);border-radius:12px;background:var(--surface-2);padding:8px;display:flex;flex-direction:column;gap:6px}' +
    '.cag-col header{display:flex;flex-direction:column}.cag-col header span{font-size:12px;color:var(--ink-2)}.cag-col ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}' +
    '.cag-t{display:grid;grid-template-columns:auto 1fr;gap:0 8px;border-left:3px solid var(--accent);background:var(--surface);border-radius:6px;padding:4px 6px}.cag-t b{grid-row:span 2;font-family:var(--f-mono);font-size:13px}.cag-t .cag-n{font-size:13px;font-weight:600}.cag-t small{color:var(--ink-2);font-size:11px}' +
    '.cag-t.ok{border-left-color:var(--ok)}.cag-t.bad{border-left-color:var(--red)}.cag-t.warn{border-left-color:var(--warn)}.cag-e{margin:0;font-size:12px;color:var(--ink-2)}.cag-sl{display:flex;gap:6px;flex-wrap:wrap}';
  document.head.appendChild(css);
})();
