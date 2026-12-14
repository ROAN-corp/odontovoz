/* ===== 1.100.7: «Mi producción» · pantalla de solo lectura con lo que atendió cada odontólogo en el mes (para llevar su contabilidad) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc, $ = q => document.querySelector(q), money = v => A.money(v);
  const st = S.mp = S.mp || { m: '' };
  const me = () => (A.myProId && A.myProId()) || '';
  const cur = () => st.m || A.today().slice(0, 7);
  const shift = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const mname = m => A.MON[parseInt(m.slice(5), 10) - 1] + ' ' + m.slice(0, 4);
  function lines(pro, m) {
    const out = [];
    A.PATS.forEach(p => {
      const pd = A.S.pd[p.id]; if (!pd || !pd.ledger) return;
      pd.ledger.forEach(e => { if (e.type !== 'cargo' || e.voided || e.anula || String(e.date).slice(0, 7) !== m || (e.pro || 'pr1') !== pro) return; out.push({ date: e.date, patient: p.name, pid: p.id, desc: String(e.desc || '').split(' · ').join(' · '), amount: +e.amount || 0, free: !!e.free }); });
    });
    return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.patient < b.patient ? -1 : 1));
  }
  A.render.miprod = () => {
    const host = $('#view-miprod'); if (!host) return;
    const pro = me(), m = cur();
    if (!pro) { host.innerHTML = '<div class="mp"><div class="empty">Esta sección es para odontólogos con su propio usuario.</div></div>'; return; }
    const L = lines(pro, m), tot = L.reduce((s, x) => s + x.amount, 0), pats = {}; L.forEach(x => { pats[x.pid] = 1; });
    const cat = {}; L.forEach(x => { const k = (x.desc.split(' · ')[0] || 'Otros').replace(/\s*\(.*$/, ''); const c = cat[k] || (cat[k] = { n: 0, a: 0 }); c.n++; c.a += x.amount; });
    const days = {}; L.forEach(x => { days[x.date] = 1; });
    let h = '<div class="ag-bar"><h1 class="ag-title">Mi producción<small>' + esc((A.PRO(pro) || {}).name || '') + ' · ' + mname(m) + ' · solo lectura</small></h1><div class="ag-actions"><button class="btn" data-act="mpPrev" aria-label="Mes anterior">‹</button><button class="btn" data-act="mpNext" aria-label="Mes siguiente"' + (m >= A.today().slice(0, 7) ? ' disabled' : '') + '>›</button><button class="btn" data-act="mpCsv">Descargar CSV</button></div></div>';
    h += '<div class="mp-ks"><div class="mp-k"><b>' + L.length + '</b><span>prácticas hechas</span></div><div class="mp-k"><b>' + Object.keys(pats).length + '</b><span>pacientes atendidos</span></div><div class="mp-k"><b>' + Object.keys(days).length + '</b><span>días de atención</span></div><div class="mp-k acc"><b>' + money(tot) + '</b><span>producido en el mes</span></div></div>';
    h += '<p class="hint">Esto es lo que cargaste como hecho en tus atenciones. Es solo para que lleves tu cuenta: no se puede modificar y no muestra lo que cobra el consultorio ni lo de otros profesionales.</p>';
    const ks = Object.keys(cat).sort((a, b) => cat[b].a - cat[a].a);
    h += '<section class="card"><h2>Por tipo de práctica <span class="count">' + ks.length + '</span></h2>' + (ks.length ? ks.map(k => '<div class="mp-r"><span>' + esc(k) + ' <small>× ' + cat[k].n + '</small></span><b>' + money(cat[k].a) + '</b></div>').join('') : '<div class="empty">Sin prácticas en este mes.</div>') + '</section>';
    h += '<section class="card"><h2>Detalle de lo que hiciste <span class="count">' + L.length + '</span></h2>' + (L.length ? '<div class="tbl-scroll"><table class="tbl"><thead><tr><th>Fecha</th><th>Paciente</th><th>Práctica</th><th class="num">Importe</th></tr></thead><tbody>' + L.map(x => '<tr><td>' + A.fmtDMY(x.date).slice(0, 5) + '</td><td>' + esc(x.patient) + '</td><td>' + esc(x.desc) + (x.free ? ' <i class="chip">sin cargo</i>' : '') + '</td><td class="num mono">' + money(x.amount) + '</td></tr>').join('') + '</tbody><tfoot><tr><th colspan="3">Total</th><th class="num mono">' + money(tot) + '</th></tr></tfoot></table></div>' : '<div class="empty">Todavía no hay prácticas cargadas en este mes.</div>') + '</section>';
    host.innerHTML = '<div class="mp">' + h + '</div>';
  };
  A.acts.mpOpen = () => { if (A.hideDrawer) A.hideDrawer(); S.tab = 'miprod'; S.panel = null; A.refresh(); window.scrollTo(0, 0); };
  A.acts.mpPrev = () => { st.m = shift(cur(), -1); A.render.miprod(); };
  A.acts.mpNext = () => { const n = shift(cur(), 1); if (n <= A.today().slice(0, 7)) { st.m = n; A.render.miprod(); } };
  A.acts.mpCsv = () => {
    const pro = me(), m = cur(), L = lines(pro, m), q = v => '"' + String(v).replace(/"/g, '""') + '"';
    const rows = ['Fecha;Paciente;Práctica;Importe'].concat(L.map(x => [A.fmtDMY(x.date), q(x.patient), q(x.desc), String(x.amount).replace('.', ',')].join(';')));
    A.saveFile('Mi producción ' + m + '.csv', new Blob(['﻿' + rows.join('\r\n')], { type: 'text/csv' }));
  };
  /* botón en el menú: solo para quien atiende con su usuario */
  const nav = $('#gearMenu .dr-nav');
  if (nav) nav.insertAdjacentHTML('beforeend', '<button class="dnav" id="mpNav" data-act="mpOpen" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg><span class="t">Mi producción del mes</span></button>');
  const arPrev = A.afterRefresh;
  A.afterRefresh = function () { if (arPrev) arPrev.apply(this, arguments); const b = $('#mpNav'); if (b) b.hidden = !me(); };
  document.head.insertAdjacentHTML('beforeend', '<style id="ovApp185">.mp{display:flex;flex-direction:column;gap:12px;padding-bottom:40px}.mp-ks{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.mp-k{border:1px solid var(--line);border-radius:14px;padding:12px;background:var(--surface);display:flex;flex-direction:column;gap:2px}.mp-k b{font-size:1.4rem}.mp-k span{color:var(--ink-2);font-size:.85rem}.mp-k.acc b{color:var(--accent)}.mp-r{display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--line)}.mp-r small{color:var(--ink-2)}</style>');
})();
