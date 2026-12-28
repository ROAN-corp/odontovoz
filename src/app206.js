/* ===== 1.147: registro de cada turno (quién lo dio, movió o canceló y quién mandó el recordatorio), en la agenda de siempre y en Centro en red ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, CL = A.cloud, esc = A.esc, $ = q => document.querySelector(q);
  if (!A.mutate || !A.renderPanel) return;
  const pad = n => (n < 10 ? '0' : '') + n;
  const when = iso => { const d = new Date(iso || ''); return !iso || isNaN(d) ? '' : pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ', ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const dm = k => String(k || '').slice(8, 10) + '/' + String(k || '').slice(5, 7);
  const who = () => {
    let w = ''; try { w = (A.actor && A.actor().who) || ''; } catch (e) { /* nada */ }
    if (!w || w.indexOf('@') >= 0) w = A.PROS && A.PROS.length === 1 && A.PROS[0].name && !A.PROS[0].blank ? A.PROS[0].name : 'Administración';
    return w;
  };

  /* ---------- 1) agenda de siempre: cada cambio se anota en el propio turno (viaja con la nube) ---------- */
  const MAX = 12;
  const add = (a, e) => { const r = Array.isArray(a.reg) ? a.reg.slice() : []; r.push(e); while (r.length > MAX) r.splice(r[0].act === 'dado' ? 1 : 0, 1); a.reg = r; };
  function stamp(a, k, b) {
    if (!a || !a.id || a.type === 'block') return;
    const at = new Date().toISOString(), d = a.date || k;
    if (!b) {
      if (a.imp || a.regId === a.id) return;            /* lo importado no se «carga» hoy; lo que ya trae registro lo conserva */
      a.reg = [{ at, who: who(), act: 'dado' }]; a.regId = a.id; return;
    }
    const me = A.regAs || who();
    if (b.d !== d || b.s !== a.start || b.p !== a.pro) add(a, { at, who: me, act: 'mover', from: dm(b.d) + ' ' + A.mm(b.s), to: dm(d) + ' ' + A.mm(a.start) });
    if (a.status !== b.st && a.status === 'cancelado') add(a, { at, who: me, act: 'cancelar' });
    if (a.rem !== b.rem && a.rem === 'enviado') add(a, { at, who: me, act: 'recordatorio' });
  }
  const mutPrev = A.mutate;
  A.mutate = function (keys, fn, msg) {
    if (msg === 'perm-revert') return mutPrev.apply(this, arguments);
    const ks = Array.from(new Set(keys || [])), before = new Map();   /* sin repetir: mover en el mismo día manda la fecha dos veces */
    try { ks.forEach(k => (A.day(k) || []).forEach(a => { if (a && a.id) before.set(a.id, { d: a.date || k, s: a.start, p: a.pro, st: a.status, rem: a.rem }); })); } catch (e) { /* nada */ }
    return mutPrev.call(this, keys, function () {
      const r = fn.apply(this, arguments);
      try { ks.forEach(k => (A.day(k) || []).forEach(a => { if (a) stamp(a, k, before.get(a.id)); })); } catch (e) { /* el turno se guarda igual */ }
      return r;
    }, msg);
  };

  /* ---------- 2) cómo se muestra (abajo del turno) ---------- */
  const ST = { llego: 'Llegó', confirmado: 'Confirmado', ausente: 'No vino', pendiente: 'Pendiente' };
  const line = e => {
    const w = when(e.at), by = e.who ? ' por ' + e.who : '';
    if (e.act === 'dado') return 'Cargado el ' + w + by;
    if (e.act === 'mover') return 'Movido el ' + w + by + (e.to ? ': ' + (e.from ? e.from + ' → ' : 'a ') + e.to : '');
    if (e.act === 'cancelar') return 'Cancelado el ' + w + by;
    if (e.act === 'motivo') return 'Motivo cambiado el ' + w + by;
    if (e.act === 'estado') return 'Marcado «' + (ST[e.st] || e.st || '') + '» el ' + w + by;
    if (e.act === 'rechazado') return 'No se pudo aplicar un cambio' + (e.note ? ' (' + e.note + ')' : '') + ' · ' + w;
    return '';
  };
  const regHTML = (list, sent) => {
    const evs = list.filter(e => e.act !== 'recordatorio'), first = evs.filter(e => e.act === 'dado')[0];
    let rest = evs.filter(e => e !== first); const more = rest.length - 4; if (more > 0) rest = rest.slice(-4);
    const r = list.filter(e => e.act === 'recordatorio').slice(-1)[0];
    return '<div class="ap-reg">' + (first ? '<p>' + esc(line(first)) + '</p>' : '') + (more > 0 ? '<p>… y ' + more + (more === 1 ? ' cambio' : ' cambios') + ' antes</p>' : '') + rest.map(e => '<p>' + esc(line(e)) + '</p>').join('') +
      '<p>Recordatorio por WhatsApp: ' + (r ? '<b>✓ enviado</b>' + (r.who ? ' · ' + esc(r.who) : '') + (r.at ? ', ' + when(r.at) : '') : sent ? '<b>✓ enviado</b>' : 'no enviado') + '</p></div>';
  };
  function paintPanel() {
    const p = S.panel, host = $('#panelHost'); if (!p || p.type !== 'appt' || !host) return;
    const a = A.apptById(p.id), box = host.querySelector('.panel-body') || host.querySelector('.panel'); if (!box) return;
    const old = host.querySelector('.ap-reg');
    if (!a || a.type === 'block') { if (old) old.remove(); return; }
    let list = Array.isArray(a.reg) && a.regId === a.id ? a.reg : [];
    if (!list.some(e => e.act === 'dado') && a.online && a.onlineAt) list = [{ at: a.onlineAt, who: a.centro ? 'Secretaría del centro' : 'El paciente (turnero online)', act: 'dado' }].concat(list);
    const html = regHTML(list, a.rem === 'enviado' || a.rem === 'confirmo');
    if (old && old.parentNode === box && box.lastElementChild === old && old.outerHTML === html) return;
    if (old) old.remove(); box.insertAdjacentHTML('beforeend', html);
  }
  const rpPrev = A.renderPanel;
  A.renderPanel = function () { const r = rpPrev.apply(this, arguments); try { paintPanel(); requestAnimationFrame(paintPanel); } catch (e) { /* nada */ } return r; };

  /* ---------- 3) Centro en red: el registro de los turnos de los odontólogos vinculados (lo guarda el servidor) ---------- */
  const api = (fn, body) => CL.api('/rest/v1/rpc/' + fn, { method: 'POST', body: body || {} });
  const missing = e => e && (e.status === 404 || /could not find the function|schema cache/i.test(String(e.message || '')));
  const low = s => String(s || '').trim().toLowerCase();
  let rem = [], remAt = 0, remBusy = false, noSql = false;
  A.cagRemSent = (t, day) => {
    if (!t || !t.h) return null;
    for (let i = rem.length - 1; i >= 0; i--) { const x = rem[i]; if (x.m === t.h && x.date === day && ((t.i && x.appt === String(t.i)) || (t.k && x.appt === t.k) || (t.n && low(x.n) === low(t.n)))) return x; }
    return null;
  };
  A.cagRemRefresh = async force => {
    if (!CL || !A.cagApi || noSql || remBusy || (!force && Date.now() - remAt < 20000)) return;
    remBusy = true; remAt = Date.now();
    try {
      const l = (await api('ov_cag_rem_list')) || [], changed = JSON.stringify(l) !== JSON.stringify(rem); rem = l;
      if (changed && S.tab === 'ctrpan' && !S.modal && A.render.ctrpan) A.render.ctrpan();
      if (changed && S.modal && S.modal.type === 'cagRem') A.renderModal();
    } catch (e) { if (missing(e)) noSql = true; } finally { remBusy = false; }
  };
  A.cagRemMark = (t, day) => {
    rem.push({ m: t.h, appt: String(t.i || ''), date: day, n: t.n, who: who(), at: new Date().toISOString() });
    api('ov_cag_log_add', { p_h: t.h, p_appt: String(t.i || ''), p_act: 'recordatorio', p_data: { date: day, start: String(t.s), n: t.n } }).catch(e => { if (missing(e)) noSql = true; });
  };
  setInterval(() => { if (!document.hidden && S.tab === 'ctrpan' && CL && CL.session && !A.DEMO) A.cagRemRefresh(); }, 5000);

  A.cagRegLoad = async m => {
    if (!m || m.type !== 'cagAppt' || !CL) return;
    try { m.reg = (await api('ov_cag_log_list', { p_h: m.h, p_appt: String(m.i), p_code: m.r.k || null, p_day: m.d, p_name: m.r.n || '' })) || []; }
    catch (e) { m.reg = null; m.regErr = missing(e) ? 'sql' : 'net'; }
    if (S.modal === m) { const box = $('#cagReg'); if (box) box.outerHTML = A.cagRegHTML(m); }
  };
  A.cagRegHTML = m => {
    const wrap = h => '<div id="cagReg">' + h + '</div>';
    if (m.regErr === 'sql') return wrap('<div class="ap-reg"><p>El registro de quién dio y movió cada turno se activa al correr el SQL nuevo (centro-registro) en Supabase.</p></div>');
    if (m.regErr) return wrap('<div class="ap-reg"><p>No se pudo traer el registro. Revisá la conexión.</p></div>');
    if (!m.reg) return wrap('<div class="ap-reg"><p>Buscando el registro…</p></div>');
    let list = m.reg.map(e => { const d = e.data || {}; return { at: e.at, who: e.who, act: e.act, to: e.act === 'mover' && d.date ? dm(d.date) + ' ' + A.mm(+d.start) + (A.cagDuOf && A.cagDuOf(d.what) ? ' · ' + A.cagDuOf(d.what) + ' min' : '') : '', st: d.st, note: d.note }; });
    if (!list.some(e => e.act === 'dado')) {
      const g = m.r.g;
      list = [g && g.w ? { at: g.a, who: g.w + ' (en su consultorio)', act: 'dado' } : { act: 'nada' }].concat(list);
    }
    const sent = A.cagRemSent({ h: m.h, i: m.i, k: m.r.k, n: m.r.n }, m.d);
    if (sent && !list.some(e => e.act === 'recordatorio')) list.push({ act: 'recordatorio', who: sent.who, at: sent.at });
    const html = regHTML(list, false);
    return wrap(list[0].act === 'nada' ? html.replace('<div class="ap-reg">', '<div class="ap-reg"><p>Sin registro de quién lo cargó (es anterior o lo cargó el odontólogo).</p>') : html);
  };

  const css = document.createElement('style'); css.id = 'ovApp206';
  css.textContent = '.ap-reg{margin:16px 0 4px;padding-top:10px;border-top:1px solid var(--line);font-size:12.5px;line-height:1.45;color:var(--ink-2);text-align:right}.ap-reg p{margin:2px 0}.ap-reg b{color:var(--ok);font-weight:700}#panelHost .ap-reg{padding-bottom:92px}';   /* abajo queda el micrófono flotante */
  document.body.appendChild(css);
})();
