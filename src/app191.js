/* ===== 1.103: Centro odontológico · cobros a rendir (la secretaría cobra por cuenta de un odontólogo y después se lo entrega) ===== */
(function () {
  'use strict';
  const A = window.App, CL = A.cloud, esc = A.esc, $ = q => document.querySelector(q);
  if (!CL || !CL.api) return;
  const api = (fn, body) => CL.api('/rest/v1/rpc/' + fn, { method: 'POST', body: body || {} });
  const real = () => !!(CL.session && CL.conf && CL.conf() && !A.DEMO && !CL.readonly);
  const C = { role: null, rows: [], dentists: [], mes: '', msg: '', busy: false, sent: false };
  const MET = [['efectivo', 'Efectivo'], ['transferencia', 'Transferencia'], ['tarjeta', 'Tarjeta'], ['otro', 'Otro']];
  const metTxt = m => (MET.filter(x => x[0] === m)[0] || [0, m || ''])[1];
  const sum = (rows, f) => rows.filter(f).reduce((t, r) => t + (+r.amount || 0), 0);
  const paint = () => { if (A.S.tab === 'ctrpan' && A.render.ctrpan) A.render.ctrpan(); };
  A.ccobLoad = async () => {
    if (!real()) return;
    try { const r = await api('ov_ccob_list'); C.role = (r && r.role) || null; C.rows = (r && r.rows) || []; C.dentists = (r && r.dentists) || []; } catch (e) { C.msg = 'No se pudieron traer los cobros.'; }
    paint();
  };
  A.ccobTab = () => {
    if (!C.role) return '';
    const pend = C.role === 'centro' ? C.rows.filter(r => r.status === 'arendir').length : C.rows.filter(r => r.status === 'entregado' && !r.recv).length;
    return (C.role === 'centro' ? 'Cobros a rendir' : 'Cobros de la secretaría') + (pend ? ' (' + pend + ')' : '');
  };
  const mesNow = () => C.mes || (C.mes = A.today().slice(0, 7));
  const badge = r => r.status === 'anulado' ? '<span class="ccb bad">Anulado</span>' : r.status === 'entregado' ? '<span class="ccb ok">Entregado' + (r.dlv_day ? ' el ' + esc(A.fmtDMY ? A.fmtDMY(r.dlv_day) : r.dlv_day) : '') + (r.dlv_method ? ' · ' + esc(metTxt(r.dlv_method)) : '') + (r.recv ? ' · recibido ✔' : '') + '</span>' : '<span class="ccb warn">A rendir</span>';
  const line = (r, who) => '<li><div class="ccb-t"><b>' + esc(A.fmtDMY ? A.fmtDMY(r.day) : r.day) + '</b> · ' + esc(r.pat || 'Paciente') + ' · ' + esc(r.what || 'Práctica') + '<small>' + esc(metTxt(r.method)) + (r.note ? ' · ' + esc(r.note) : '') + '</small></div><b class="ccb-m">$ ' + A.money(r.amount) + '</b>' + badge(r) +
    (who === 'centro' ? (r.status === 'arendir' ? '<button class="btn small" data-act="ccobDlv" data-id="' + esc(r.id) + '">Entregado</button><button class="btn small" data-act="ccobDel" data-id="' + esc(r.id) + '">Anular</button>' : '') :
      ((r.booked ? '<span class="ccb">En mi cuenta ✔</span>' : '<button class="btn small" data-act="ccobBook" data-id="' + esc(r.id) + '">Ya lo anoté en la cuenta</button>') + (r.status === 'entregado' && !r.recv ? '<button class="btn small primary" data-act="ccobRecv" data-id="' + esc(r.id) + '">Recibí la plata</button>' : ''))) + '</li>';
  const vis = r => r.status === 'arendir' || (r.day || '').slice(0, 7) === mesNow();
  const mesBar = () => '<label class="ccb-mes">Mes <input type="month" id="ccMes" value="' + esc(mesNow()) + '" data-chg="ccobMes"></label>';
  A.ccobHTML = () => {
    if (!C.role) return '<p class="small-note">' + (C.busy ? 'Trayendo…' : 'No hay cobros para mostrar.') + '</p>';
    if (C.role === 'odon') {
      const rows = C.rows.filter(vis), pend = sum(rows, r => r.status === 'arendir'), ent = sum(rows, r => r.status === 'entregado');
      return '<div class="cag-sec"><h2>Cobros que hizo la secretaría por vos</h2><p class="small-note">Cuando la secretaría del centro cobra una práctica tuya, aparece acá. Anotalo en la cuenta de tu paciente (así tu caja queda al día) y cuando te entreguen la plata, tocá «Recibí la plata».</p>' + mesBar() +
        '<div class="ccb-sum"><span>Falta que te entreguen<b>$ ' + A.money(pend) + '</b></span><span>Ya entregado<b>$ ' + A.money(ent) + '</b></span></div>' +
        (rows.length ? '<ul class="cag-ul ccb-ul">' + rows.map(r => line(r, 'odon')).join('') + '</ul>' : '<p class="small-note">Todavía no hay cobros a tu nombre este mes.</p>') + '</div>';
    }
    const q = (C.dentists || []);
    let b = '<div class="cag-sec"><h2>Anotar un cobro por cuenta de un odontólogo</h2><p class="small-note">Para cuando la secretaría cobra una práctica de un odontólogo vinculado. Queda «A rendir» hasta que se la entreguen. No toca la cuenta ni la caja del odontólogo.</p>' +
      '<div class="ccb-f"><label>Odontólogo<select id="ccD">' + q.map(d => '<option value="' + esc(d.m) + '">' + esc(d.name || 'Odontólogo') + '</option>').join('') + '</select></label>' +
      '<label>Paciente<input id="ccP" type="text" placeholder="Nombre y apellido"></label><label>Práctica<input id="ccW" type="text" placeholder="Ej. Restauración 36"></label>' +
      '<label>Importe $<input id="ccA" type="text" inputmode="decimal" placeholder="0"></label><label>Medio<select id="ccM">' + MET.map(m => '<option value="' + m[0] + '">' + m[1] + '</option>').join('') + '</select></label>' +
      '<label>Nota (opcional)<input id="ccN" type="text"></label></div><div class="row-btns"><button class="btn primary" data-act="ccobAdd"' + (q.length ? '' : ' disabled') + '>Anotar el cobro</button></div>' + (C.msg ? '<p class="m-msg">' + esc(C.msg) + '</p>' : '') + '</div>';
    b += '<div class="cag-sec"><h2>Rendiciones por odontólogo</h2>' + mesBar() + '<label class="ccb-mes">Entrego por <select id="ccDM">' + MET.map(m => '<option value="' + m[0] + '">' + m[1] + '</option>').join('') + '</select></label>';
    const by = {}; C.rows.filter(vis).forEach(r => { (by[r.member] = by[r.member] || { n: r.dname, r: [] }).r.push(r); });
    const ks = Object.keys(by);
    b += ks.length ? ks.map(k => { const g = by[k], pend = sum(g.r, r => r.status === 'arendir'), ent = sum(g.r, r => r.status === 'entregado');
      return '<div class="ccb-g"><h3 class="sl-h">' + esc(g.n || 'Odontólogo') + '</h3><div class="ccb-sum"><span>A rendir<b>$ ' + A.money(pend) + '</b></span><span>Entregado<b>$ ' + A.money(ent) + '</b></span></div>' +
        '<div class="row-btns">' + (pend ? '<button class="btn small primary" data-act="ccobDlvAll" data-m="' + esc(k) + '">Entregar todo lo pendiente</button>' : '') + '<button class="btn small" data-act="ccobPdf" data-m="' + esc(k) + '">Rendición en PDF</button></div>' +
        '<ul class="cag-ul ccb-ul">' + g.r.map(r => line(r, 'centro')).join('') + '</ul></div>'; }).join('') : '<p class="small-note">Todavía no anotaste cobros este mes.</p>';
    return b + '</div>';
  };
  const act = async (id, a, m) => { try { await api('ov_ccob_set', { p_id: id, p_act: a, p_method: m || null }); } catch (e) { C.msg = 'No se pudo guardar. Revisá la conexión.'; } await A.ccobLoad(); };
  A.acts.ccobAdd = async () => {
    const v = id => (($('#' + id) || {}).value || '').trim(), amount = A.parseMoney ? A.parseMoney(v('ccA')) : +v('ccA');
    if (!v('ccD') || !v('ccP') || !(amount > 0)) { C.msg = 'Completá odontólogo, paciente e importe.'; paint(); return; }
    try { await api('ov_ccob_add', { p_h: v('ccD'), p_day: A.today(), p_pat: v('ccP'), p_what: v('ccW'), p_amount: amount, p_method: v('ccM'), p_note: v('ccN') }); C.msg = ''; A.toast('Cobro anotado: queda a rendir.'); } catch (e) { C.msg = 'No se pudo anotar el cobro.'; }
    await A.ccobLoad();
  };
  A.acts.ccobDlv = el => act(el.getAttribute('data-id'), 'entregar', ($('#ccDM') || {}).value);
  A.acts.ccobDel = el => { if (!confirm('¿Anular este cobro? Solo se puede si todavía no se entregó.')) return; return act(el.getAttribute('data-id'), 'anular'); };
  A.acts.ccobRecv = el => act(el.getAttribute('data-id'), 'recibi');
  A.acts.ccobBook = el => act(el.getAttribute('data-id'), 'cargado');
  A.acts.ccobDlvAll = async el => { const m = el.getAttribute('data-m'), dm = ($('#ccDM') || {}).value; for (const r of C.rows.filter(r => r.member === m && r.status === 'arendir')) { try { await api('ov_ccob_set', { p_id: r.id, p_act: 'entregar', p_method: dm || null }); } catch (e) { /* sigue */ } } A.toast('Marcado como entregado.'); await A.ccobLoad(); };
  A.chg.ccobMes = el => { if (/^\d{4}-\d\d$/.test(el.value)) { C.mes = el.value; paint(); } };
  A.acts.ccobPdf = el => {
    const m = el.getAttribute('data-m'), rows = C.rows.filter(r => r.member === m && r.status !== 'anulado' && ((r.day || '').slice(0, 7) === mesNow() || r.status === 'arendir'));
    const o = A.pdfDoc_ && A.pdfDoc_('Rendición de cobros'); if (!o || !rows.length) { A.toast(rows.length ? 'No se pudo armar el PDF.' : 'No hay cobros para rendir.'); return; }
    const nm = rows[0].dname || 'Odontólogo', f = d => (A.fmtDMY ? A.fmtDMY(d) : d);
    o.head('Rendición de cobros · ' + nm, 'Cobros hechos por la secretaría del centro por cuenta del odontólogo. Mes ' + mesNow() + ' y lo pendiente de meses anteriores.', null, '');
    o.h('Detalle'); o.rows(rows.map(r => [f(r.day) + ' · ' + (r.pat || 'Paciente') + ' · ' + (r.what || 'Práctica') + ' (' + metTxt(r.method) + ')' + (r.status === 'entregado' ? ' · entregado ' + (r.dlv_day ? f(r.dlv_day) : '') : ' · a rendir'), '$ ' + A.money(r.amount)]));
    o.h('Resumen'); o.rows([['Total cobrado', '$ ' + A.money(sum(rows, () => true))], ['Ya entregado', '$ ' + A.money(sum(rows, r => r.status === 'entregado'))], ['Pendiente de entregar', '$ ' + A.money(sum(rows, r => r.status === 'arendir'))]]);
    o.finish('rendicion-' + String(nm).toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + mesNow() + '.pdf');
  };
  const css = document.createElement('style'); css.id = 'ccbStyle';
  css.textContent = '.ccb-f{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin:8px 0}.ccb-f label,.ccb-mes{display:flex;flex-direction:column;gap:3px;font-size:13px;color:var(--ink-2)}.ccb-f input,.ccb-f select,.ccb-mes input,.ccb-mes select{border:1px solid var(--line);border-radius:8px;padding:8px;background:var(--surface);color:var(--ink);font:inherit}.ccb-mes{max-width:220px;margin:6px 0}.ccb-sum{display:flex;gap:10px;flex-wrap:wrap;margin:6px 0}.ccb-sum span{flex:1;min-width:140px;border:1px solid var(--line);border-radius:10px;padding:8px 10px;font-size:13px;color:var(--ink-2);display:flex;flex-direction:column}.ccb-sum b{font-size:18px;color:var(--ink)}.ccb-g{margin:10px 0 0}.ccb-ul li{flex-wrap:wrap}.ccb-t{flex:1;min-width:200px}.ccb-t small{display:block;color:var(--ink-2)}.ccb-m{white-space:nowrap}.ccb{font-size:12px;border:1px solid var(--line);border-radius:999px;padding:2px 8px}.ccb.ok{border-color:var(--ok)}.ccb.warn{border-color:var(--warn)}.ccb.bad{border-color:var(--red)}';
  document.head.appendChild(css);
})();
