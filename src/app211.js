/* ===== 1.156: turnos online que no quedaron en la agenda: se avisan y se recuperan ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, CL = A.cloud, esc = A.esc, MF = A.modalFns;
  if (!CL) return;
  const $ = s => document.querySelector(s);
  const BACK = 30, WAIT = 10 * 60000;          /* cuántos días para atrás se revisa; cuánto se espera a un pedido recién hecho */
  const SETTLE = 3 * 60000, AUTO = 48 * 3600e3;  /* lo que se le da al equipo que lo tomó para guardarlo; hasta cuándo se anota solo */
  const real = () => !!(CL.session && CL.conf && CL.conf() && !A.DEMO && !CL.readonly);
  /* avisar y anotar a mano solo pide el permiso: si la sincronización falla, igual hay que ver qué falta */
  const can = () => !(A.perm && !A.perm('agedit')) && CL.devOk !== false;

  /* «ya está resuelto»: vale en todos los equipos de la cuenta (registro «tnok») */
  const WKEY = () => 'odontovoz.tnok.' + ((A.ownerId && A.ownerId()) || 'local');
  let W = null, wk = '';
  const store = () => { const k = WKEY(); if (!W || wk !== k) { wk = k; try { W = JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { W = {}; } } return W; };
  const keep = () => { try { localStorage.setItem(WKEY(), JSON.stringify(W)); } catch (e) { /* nada */ } };
  const xPrev = A.cloudExtra, kPrev = A.cloudExtraKeys;
  A.cloudExtra = k => (k === 'tnok' ? { get: () => (Object.keys(store()).length ? store() : null), set: v => { if (v && typeof v === 'object') { store(); W = v; keep(); } } } : (xPrev ? xPrev(k) : null));
  A.cloudExtraKeys = () => ['tnok'].concat(kPrev ? kPrev() : []);
  const done = id => { store()[id] = A.today(); keep(); A.saveNow(); };

  /* ¿está en la agenda? El mismo pedido (aunque lo hayan movido) o el mismo paciente ese día */
  const dg = s => String(s || '').replace(/\D/g, '');
  const nm = s => (A.norm ? A.norm(String(s || '')) : String(s || '').toLowerCase()).replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();
  const who = d => ((d.first || '') + ' ' + (d.last || '')).trim() || 'Paciente';
  function sameP(pid, d) {
    const p = pid && A.PAT(pid); if (!p) return false;
    const n = dg(d.dni); if (n && dg(p.dni)) return dg(p.dni) === n;
    const a = nm((d.first || '') + ' ' + (d.last || '')), b = nm((d.last || '') + ' ' + (d.first || ''));
    return [nm(p.name), nm((p.first || '') + ' ' + (p.last || '')), nm((p.last || '') + ' ' + (p.first || ''))].some(x => x && (x === a || x === b));
  }
  function inAgenda(r) {
    const d = r.data || {};
    for (const k in S.days) if ((S.days[k] || []).some(a => (a.onlineAt && a.onlineAt === r.created_at) || (r.code && a.code === r.code && (k === d.date || sameP(a.pid, d))))) return true;
    return (A.day(d.date) || []).some(a => a.pid && sameP(a.pid, d));
  }
  /* quién ocupa esa hora con el mismo profesional */
  function clash(r) {
    const d = r.data, p = A.tnPickPro(d), t = +d.start, du = +d.dur || 30;
    return (A.day(d.date) || []).filter(a => a.pro === p && a.status !== 'cancelado' && a.start < t + du && t < a.start + a.dur)[0] || null;
  }
  const clashName = a => (a.pid && A.PAT(a.pid) ? A.PAT(a.pid).name : a.label || 'un bloqueo');

  let list = [], at = 0, run = null;
  async function look() {
    if (!real() || !can()) { list = []; return; }
    if (CL.sync) await CL.sync();
    if (!CL.pulled) return;          /* sin haber bajado la agenda no se puede saber qué falta */
    const from = A.add(A.today(), -BACK);
    const rows = await CL.api('/rest/v1/ov_booking_req?select=id,code,status,created_at,data&status=in.(nuevo,cargado)&data->>date=gte.' + from + '&or=(data->>src.is.null,data->>src.neq.mudanza)&order=created_at.desc&limit=1000') || [];
    const me = A.myProOnly && A.myProOnly(), ok = store();
    list = rows.filter(r => {
      const d = r.data || {};
      if (d.src === 'mudanza' || /^PRUEBA de la Autogesti/.test(d.note || '') || !/^\d{4}-\d\d-\d\d$/.test(d.date || '') || d.start == null || d.date < from || ok[r.id]) return false;
      if (Date.now() - Date.parse(r.created_at) < (r.status === 'nuevo' ? WAIT : SETTLE)) return false;
      if (me && A.tnPickPro(d) !== me) return false;
      return !inAgenda(r);
    }).sort((a, b) => a.data.date.localeCompare(b.data.date) || a.data.start - b.data.start);
    at = Date.now();
  }
  /* 1.156.4: lo recién pedido que nunca llegó a guardarse se anota solo (por ejemplo, si lo tomó otro equipo y no lo guardó). Si alguna
     vez estuvo en la agenda de la nube y ya no está, alguien lo sacó: queda en el aviso para decidir a mano */
  async function neverSaved(r) {
    if (!r.code) return false;
    const q = '?select=k&limit=1&k=eq.day:' + r.data.date + '&v=cs.' + encodeURIComponent(JSON.stringify([{ code: r.code }]));
    for (const t of ['ov_records', 'ov_history']) { const x = await CL.api('/rest/v1/' + t + q); if (!Array.isArray(x) || x.length) return false; }
    return true;
  }
  async function auto() {
    if (!CL.pulled || !(A.tnMayWrite && A.tnMayWrite())) return;
    const today = A.today(), ids = [];
    for (const r of list) if (r.data.date >= today && Date.now() - Date.parse(r.created_at) < AUTO && await neverSaved(r)) ids.push(r.id);
    if (ids.length) await add(ids, true);
  }
  const check = () => run || (run = look().then(auto).catch(e => { if (A.logError && !e.offline) A.logError('turnero', e); }).then(() => { run = null; paint(); return list.slice(); }));
  A.tnLostCheck = check;

  function paint() {
    let b = $('#tnLost'); const n = list.length;
    if (!n || !real()) { if (b) b.hidden = true; return; }
    if (!b) { b = document.createElement('button'); b.id = 'tnLost'; b.type = 'button'; b.setAttribute('data-act', 'tnLostOpen'); document.body.appendChild(b); }
    b.hidden = false; b.textContent = '⚠ ' + n + (n === 1 ? ' turno online sin anotar' : ' turnos online sin anotar') + ' · Ver';
  }

  const rowHTML = r => {
    const d = r.data, c = clash(r), p = A.PROS.length > 1 && A.PRO(A.tnPickPro(d)), id = ' data-id="' + esc(r.id) + '"';
    const t = new Date(r.created_at), asked = isNaN(t) ? '' : '<span>Lo pidió el ' + esc(A.fmtShort(A.key(t))) + ' a las ' + A.mm(t.getHours() * 60 + t.getMinutes()) + ' hs</span>';
    return '<li><b>' + esc(who(d)) + '</b><span>' + esc(A.fmtLong(d.date)) + ' · ' + A.mm(+d.start) + ' hs' + (p ? ' · ' + esc(p.name) : '') + '</span>' + asked +
      '<span>' + (d.phone ? 'Tel. ' + esc(d.phone) : 'Sin teléfono') + (d.dni ? ' · DNI ' + esc(d.dni) : '') + '</span>' +
      (c ? '<span class="tnl-x">⚠ A esa hora está ' + esc(clashName(c)) + '</span>' : '') +
      '<div class="row-btns"><button class="btn small primary" data-act="tnLostAdd"' + id + '>Poner en la agenda</button>' +
      (d.phone ? '<button class="btn small" data-act="tnLostWa"' + id + '>WhatsApp</button>' : '') +
      '<button class="btn small ghost" data-act="tnLostOk"' + id + '>Ya está resuelto</button></div></li>';
  };
  MF.tnLost = () => {
    const today = A.today(), fut = list.filter(r => r.data.date >= today), old = list.filter(r => r.data.date < today);
    const body = !list.length ? '<p>Están todos en la agenda.</p>' :
      '<p>Estos pacientes sacaron turno online y <b>no figuran en tu agenda</b>. Los turnos nuevos se anotan solos; si a alguno lo sacaste de la agenda, tocá «Ya está resuelto».</p>' +
      (fut.length ? '<ul class="tnl">' + fut.map(rowHTML).join('') + '</ul>' : '') +
      (old.length ? '<h3 class="tnl-h">Ya pasaron</h3><ul class="tnl">' + old.map(rowHTML).join('') + '</ul>' : '');
    return A.modalShell('Turnos online sin anotar', body, '<button class="btn" data-act="closeModal">Cerrar</button>' +
      (old.length ? '<button class="btn ghost" data-act="tnLostOld">No avisar más de los que ya pasaron</button>' : '') +
      (fut.length ? '<button class="btn primary" data-act="tnLostAll">Poner todos en la agenda</button>' : ''));
  };
  const redraw = () => { paint(); if (S.modal && S.modal.type === 'tnLost') { if (list.length) A.renderModal(); else A.closeModal(); } };
  const find = el => list.filter(r => String(r.id) === el.getAttribute('data-id'))[0];

  let adding = false;
  async function add(ids, alone) {
    if (adding) return; adding = true;
    let n = 0, over = 0, failed = 0; const names = [];
    try {
      if (CL.sync) await CL.sync();          /* por si otro equipo ya lo anotó */
      for (const id of ids) {
        const r = list.filter(x => x.id === id)[0]; if (!r || inAgenda(r)) continue;
        try {
          if (r.status === 'nuevo') {          /* se marca antes, para que no entre dos veces */
            const got = await CL.api('/rest/v1/ov_booking_req?id=eq.' + r.id + '&status=eq.nuevo', { method: 'PATCH', body: { status: 'cargado' }, headers: { Prefer: 'return=representation' } });
            if (!got || !got.length) continue;
            r.status = 'cargado';
          }
          const c = clash(r); if (A.tnAdd(r, c ? { sobre: true } : null)) { n++; if (c) over++; names.push(who(r.data) + ', ' + A.fmtShort(r.data.date) + ' ' + A.mm(+r.data.start)); }
        } catch (e) { failed++; if (A.logError) A.logError('turnero', e); }
      }
      A.saveNow(); A.refresh(); if (A.tnPublish) A.tnPublish(true); if (CL.sync) CL.sync();
      list = list.filter(r => !inAgenda(r)); redraw();
      if (n) A.toast((alone ? 'Turno pedido online: ' + names.slice(0, 3).join(' · ') + (n > 3 ? ' y ' + (n - 3) + ' más' : '') + '. Confirmalo por WhatsApp.' : n === 1 ? 'Anoté 1 turno.' : 'Anoté ' + n + ' turnos.') + (over ? ' ' + (over === 1 ? '1 quedó' : over + ' quedaron') + ' como sobreturno porque esa hora estaba ocupada: avisale para cambiarlo.' : ''), null, alone ? 8000 : undefined);
      if (failed) A.toast('No pude anotar ' + failed + '. Probá de nuevo con internet.');
    } finally { adding = false; }
  }

  A.acts.tnLostOpen = () => { S.modal = { type: 'tnLost' }; A.renderModal(); check().then(redraw); };
  A.acts.tnLostAdd = el => { const r = find(el); if (r) add([r.id]); };
  A.acts.tnLostAll = () => { add(list.filter(r => r.data.date >= A.today()).map(r => r.id)); };
  A.acts.tnLostOk = el => { const r = find(el); if (!r) return; done(r.id); list = list.filter(x => x !== r); redraw(); };
  A.acts.tnLostOld = () => { const today = A.today(); list.filter(r => r.data.date < today).forEach(r => done(r.id)); list = list.filter(r => r.data.date >= today); redraw(); };
  A.acts.tnLostWa = el => {
    const r = find(el); if (!r) return; const d = r.data, c = clash(r);
    const u = A.waLink(d.phone, 'Hola ' + (d.first || '') + ', te escribimos de ' + (A.CLINIC || 'el consultorio') + ' por el turno que pediste online para el ' + A.fmtLong(d.date) + ' a las ' + A.mm(+d.start) + ' hs. ' +
      (c ? 'A esa hora se nos superpuso otro turno. ¿Podemos cambiarlo? Decinos qué horario te queda bien.' : '¿Nos confirmás que venís?'));
    if (!u) return A.toast('Ese pedido no tiene un teléfono válido.');
    A.waOpen(u);
  };

  const first = () => check().then(() => { if (!CL.pulled && real()) setTimeout(first, 15000); });
  setTimeout(first, 20000);
  setInterval(() => { if (!document.hidden) check(); }, 3 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - at > 120000) setTimeout(check, 4000); });

  const css = document.createElement('style');
  css.textContent = '#tnLost{position:fixed;left:12px;bottom:calc(92px + env(safe-area-inset-bottom));z-index:60;max-width:calc(100vw - 24px);border:2px solid var(--warn);background:var(--surface);color:var(--ink);border-radius:999px;padding:10px 16px;font:inherit;font-weight:700;box-shadow:0 6px 20px rgba(0,0,0,.2);cursor:pointer}' +
    '#tnLost[hidden],body:has(.modal-scrim) #tnLost{display:none}ul.tnl{list-style:none;margin:0 0 10px;padding:0;display:flex;flex-direction:column;gap:8px}' +
    'ul.tnl li{border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--surface-2)}ul.tnl li span{display:block;font-size:.9em;color:var(--ink-2)}' +
    'ul.tnl li span.tnl-x{color:var(--warn);font-weight:700}ul.tnl .row-btns{margin-top:8px;flex-wrap:wrap;gap:6px}h3.tnl-h{margin:12px 0 8px}';
  document.body.appendChild(css);
})();
