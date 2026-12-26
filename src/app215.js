/* ===== 1.159: centro en red: obras sociales que atiende cada odontólogo (filtran el turnero) y reportes de pacientes para la secretaría ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, CL = A.cloud, esc = A.esc, $ = q => document.querySelector(q);
  if (!CL || !CL.api) return;
  const api = (fn, body) => CL.api('/rest/v1/rpc/' + fn, { method: 'POST', body: body || {} });
  const repaint = () => { if (S.tab === 'ctrpan' && A.render.ctrpan) A.render.ctrpan(); if (S.modal && S.modal.type === 'ctr') A.renderModal(); };

  /* ---------- 1. mis obras sociales en el turnero del centro ---------- */
  const siglas = () => Array.from(new Set((A.osList ? A.osList() : []).filter(o => o.on && o.kind !== 'particular').map(o => o.sigla).concat(Array.isArray(A.CFG.tnOs) ? A.CFG.tnOs : []))).sort((a, b) => a.localeCompare(b, 'es'));
  const osHTML = () => {
    const L = A.CFG.tnOs, set = Array.isArray(L) ? L : [], only = Array.isArray(L) && !L.length;
    return '<div class="cag-sec"><h2>Obras sociales que atendés en el centro</h2><p class="small-note">' + (!Array.isArray(L) ? 'Todavía no marcaste ninguna: el turnero te muestra a pacientes de <b>cualquier</b> obra social. Marcá las que atendés.' : only ? 'El turnero te muestra solo a pacientes <b>particulares</b>.' : 'El turnero te muestra a particulares y a quienes tengan alguna de las marcadas.') + '</p>' +
      '<div class="tnos">' + siglas().map(s => '<label class="chk"><input type="checkbox" data-chg="tnOsChk" data-s="' + esc(s) + '"' + (set.indexOf(s) >= 0 ? ' checked' : '') + '> ' + esc(s) + '</label>').join('') + '</div>' +
      '<label class="chk"><input type="checkbox" data-chg="tnOsOnly"' + (only ? ' checked' : '') + '> Solo atiendo particulares</label></div>';
  };
  const saveOs = () => { (A.saveNow || A.save)(); if (A.tnPublish) A.tnPublish(true); repaint(); };
  A.chg.tnOsChk = el => { const s = el.getAttribute('data-s'), L = (Array.isArray(A.CFG.tnOs) ? A.CFG.tnOs : []).filter(x => x !== s); if (el.checked) L.push(s); if (L.length) A.CFG.tnOs = L; else delete A.CFG.tnOs; saveOs(); };
  A.chg.tnOsOnly = el => { if (el.checked) A.CFG.tnOs = []; else delete A.CFG.tnOs; saveOs(); };
  const lkPrev = A.ctrLinkedHTML;
  if (lkPrev) A.ctrLinkedHTML = () => { const h = lkPrev(), l = A.centroLink && A.centroLink(); return h && l ? osHTML() + h : h; };

  /* ---------- 2. reportes: pacientes por obra social y de primera vez ---------- */
  const R = { from: '', to: '', busy: false, err: '', data: null, os: '' };
  const monthStart = () => A.today().slice(0, 8) + '01';
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const nameKey = s => norm(s).split(' ').sort().join(' ');
  const tel = s => { const d = String(s || '').replace(/\D/g, ''); return d.length >= 8 ? d.slice(-8) : ''; };
  async function cpats() {                                              /* sin el SQL nuevo el reporte sale igual, sin obra social */
    const all = []; let after = '';
    for (let i = 0; i < 40; i++) { const L = (await api('ov_cag_covs', { p_after: after, p_limit: 500 })) || []; all.push(...L); if (L.length < 500) break; after = L[L.length - 1].dni; }
    return all;
  }
  async function agenda(from, to) {                                  /* el servidor entrega de a 31 días */
    const out = [];
    for (let a = from, i = 0; a <= to && i < 48; i++) {
      const b = A.add(a, 30) < to ? A.add(a, 30) : to, d = await api('ov_cag_list', { p_from: a, p_to: b });
      Object.keys((d && d.days) || {}).forEach(day => (d.days[day] || []).forEach(r => { if (r.s !== 'horario' && r.s !== 'cancelado' && String(r.i || '').charAt(0) !== '~' && r.n) out.push(Object.assign({ day }, r)); }));
      a = A.add(b, 1);
    }
    return out;
  }
  /* pura (la usan las pruebas): quién es cada paciente, su primera vez, si volvió y su obra social */
  A.crepCalc = (rows, pats, from, to, today) => {
    const byName = {}, byTel = {};
    (pats || []).forEach(p => { const n = nameKey((p.first || '') + ' ' + (p.last || '')), t = tel(p.phone); if (n) (byName[n] || (byName[n] = [])).push(p); if (t) (byTel[t] || (byTel[t] = [])).push(p); });
    const who = r => {
      const n = nameKey(r.n), t = tel(r.p), N = byName[n] || [], T = (t && byTel[t]) || [];
      const p = N.filter(x => t && tel(x.phone) === t)[0] || T.filter(x => norm(r.n).split(' ').indexOf(norm(x.first).split(' ')[0]) >= 0)[0] || (N.length === 1 ? N[0] : null);
      return p ? { k: 'd' + p.dni, cov: p.cov || '' } : { k: 'n' + n, cov: '' };
    };
    const P = {};
    (rows || []).slice().sort((a, b) => (a.day + String(a.t).padStart(4, '0')).localeCompare(b.day + String(b.t).padStart(4, '0'))).forEach(r => {
      if (r.s === 'ausente' && r.day < today) return;
      const w = who(r), x = P[w.k] || (P[w.k] = { name: r.n, cov: w.cov, days: [] });
      if (x.days.indexOf(r.day) < 0) x.days.push(r.day);
    });
    const inR = d => d >= from && d <= to, list = Object.keys(P).map(k => P[k]).filter(x => x.days.some(inR));
    const os = {}, byDay = {};
    list.forEach(x => {
      const o = String(x.cov || '').trim(), key = !o ? 'Sin dato' : /^(particular|no|ninguna|no tiene)$/i.test(o) ? 'Particular' : o.toUpperCase();
      x.os = key; (os[key] || (os[key] = [])).push(x.name);
      const f = x.days[0]; if (inR(f)) { const d = byDay[f] || (byDay[f] = { n: 0, back: 0, names: [] }); d.n++; d.names.push(x.name); if (x.days.length > 1) d.back++; }
    });
    const firsts = Object.keys(byDay).reduce((s, d) => s + byDay[d].n, 0), back = Object.keys(byDay).reduce((s, d) => s + byDay[d].back, 0);
    return { total: list.length, firsts, back, os: Object.keys(os).map(k => ({ os: k, n: os[k].length, names: os[k].sort((a, b) => a.localeCompare(b, 'es')) })).sort((a, b) => b.n - a.n || a.os.localeCompare(b.os, 'es')), days: Object.keys(byDay).sort().reverse().map(d => Object.assign({ day: d }, byDay[d])) };
  };
  A.crepLoad = async () => {
    R.from = R.from || monthStart(); R.to = R.to || A.today(); R.busy = true; R.err = ''; repaint();
    try {
      /* para saber si es la primera vez hace falta lo anterior (hasta 2 años); para saber si volvió, lo posterior (2 meses adelante) */
      const start = A.add(R.from, -730), end = A.add(A.today(), 62) > R.to ? A.add(A.today(), 62) : R.to;
      const [pats, rows] = await Promise.all([cpats().catch(() => []), agenda(start, end)]);
      R.data = A.crepCalc(rows, pats, R.from, R.to, A.today());
    } catch (e) { R.data = null; R.err = 'No se pudo armar el reporte. Revisá la conexión y probá de nuevo.'; }
    R.busy = false; repaint();
  };
  const dmy = d => d.slice(8) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4);
  A.crepHTML = () => {
    const D = R.data;
    let h = '<div class="cag-sec"><h2>Reporte de pacientes</h2><div class="crep-range"><label>Desde <input type="date" id="crepFrom" data-chg="crepDate" value="' + esc(R.from || monthStart()) + '"></label><label>Hasta <input type="date" id="crepTo" data-chg="crepDate" value="' + esc(R.to || A.today()) + '"></label></div>' +
      (R.busy ? '<p class="small-note">Armando el reporte…</p>' : R.err ? '<p class="m-msg">' + esc(R.err) + '</p>' : '');
    if (D && !R.busy) {
      h += '<div class="stats"><div class="stat"><b>' + D.total + '</b>pacientes en el período</div><div class="stat"><b>' + D.firsts + '</b>por primera vez</div><div class="stat"><b>' + D.back + '</b>de ellos volvieron o tienen otro turno</div></div>' +
        '<h3 class="sl-h">Por obra social</h3>' + (D.os.length ? D.os.map(o => '<button class="crep-row" data-act="crepOs" data-s="' + esc(o.os) + '" aria-expanded="' + (R.os === o.os) + '"><span>' + esc(o.os) + '</span><b>' + o.n + '</b></button>' + (R.os === o.os ? '<p class="small-note crep-names">' + o.names.map(esc).join(' · ') + '</p>' : '')).join('') : '<p class="small-note">No hay turnos en esas fechas.</p>') +
        '<h3 class="sl-h">Primera vez, por día</h3>' + (D.days.length ? '<table class="crep-t"><thead><tr><th>Día</th><th>Nuevos</th><th>Siguen</th></tr></thead><tbody>' + D.days.map(d => '<tr><td>' + dmy(d.day) + '<small>' + d.names.map(esc).join(' · ') + '</small></td><td>' + d.n + '</td><td>' + d.back + '</td></tr>').join('') + '</tbody></table>' : '<p class="small-note">Nadie vino por primera vez en esas fechas.</p>') +
        '<div class="row-btns"><button class="btn primary" data-act="crepCsv">Descargar para Excel</button><button class="btn" data-act="crepGo">Actualizar</button></div>' +
        '<p class="small-note">Sale de la agenda del centro: «primera vez» es el primer turno de esa persona desde que el centro usa OdontoVoz. La obra social sale de la ficha del paciente; «Sin dato» es que no está cargada.</p>';
    }
    return h + '</div>';
  };
  A.acts.crepGo = () => A.crepLoad();
  A.acts.crepOs = el => { const s = el.getAttribute('data-s'); R.os = R.os === s ? '' : s; repaint(); };
  A.chg.crepDate = () => { const a = ($('#crepFrom') || {}).value, b = ($('#crepTo') || {}).value; if (!a || !b || b < a) return; R.from = a; R.to = b; A.crepLoad(); };
  A.acts.crepCsv = () => {
    const D = R.data; if (!D) return;
    const q = v => '"' + String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"', line = a => a.map(q).join(';');
    const t = ['﻿' + line(['Reporte de pacientes', dmy(R.from) + ' a ' + dmy(R.to)]), line(['Pacientes', D.total]), line(['Primera vez', D.firsts]), line(['Siguen', D.back]), '', line(['Obra social', 'Pacientes', 'Nombres'])]
      .concat(D.os.map(o => line([o.os, o.n, o.names.join(', ')])), '', line(['Día', 'Primera vez', 'Siguen', 'Nombres']), D.days.map(d => line([dmy(d.day), d.n, d.back, d.names.join(', ')]))).join('\r\n');
    A.saveFile('reporte-pacientes-' + R.from + '-a-' + R.to + '.csv', new Blob([t], { type: 'text/csv;charset=utf-8' }));
  };
  const css = document.createElement('style'); css.id = 'ovApp215';
  css.textContent = '.tnos{display:flex;flex-wrap:wrap;gap:6px 16px;margin:8px 0}.crep-range{display:flex;flex-wrap:wrap;gap:10px;margin:8px 0}.crep-range input{margin-left:6px}' +
    '.crep-row{display:flex;justify-content:space-between;width:100%;padding:10px 12px;margin:4px 0;border:1px solid var(--line);border-radius:10px;background:var(--surface-2);color:var(--ink);cursor:pointer;text-align:left}' +
    '.crep-names{margin:0 12px 8px}.crep-t{width:100%;border-collapse:collapse;font-size:14px}.crep-t th,.crep-t td{padding:8px 6px;border-bottom:1px solid var(--line);text-align:right;vertical-align:top}.crep-t th:first-child,.crep-t td:first-child{text-align:left}.crep-t small{display:block;color:var(--ink-2)}';
  document.head.appendChild(css);
})();
