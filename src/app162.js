/* ===== 1.74: Liquidaciones más claras · ranking del mes (quién facturó y trabajó más) y detalle por profesional separando lo particular de cada obra social, con los pacientes y sus prácticas ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc, $ = q => document.querySelector(q);
  if (!A.render || !A.render.liq || !A.liqCalc) return;
  const money = v => A.money(v || 0);
  const curM = () => (A.liqMonth ? A.liqMonth() : A.today().slice(0, 7));
  const dm = d => (d ? d.slice(8, 10) + '/' + d.slice(5, 7) : '');

  /* lo hecho en el mes, por profesional: particular y cada obra social */
  function data(m) {
    const out = {};
    Object.keys(S.pd || {}).forEach(pid => {
      const pd = S.pd[pid], pat = A.PAT(pid); if (!pd || !pat || pat.deleted) return;
      (pd.tx || []).forEach(t => {
        if (t.status !== 'hecho' || !t.doneDate || t.doneDate.slice(0, 7) !== m) return;
        const pro = t.pro || 'pr1', P = out[pro] || (out[pro] = { pro, n: 0, money: 0, pats: {}, g: {} });
        const os = t.os && t.os.sigla ? t.os.sigla : (t.os && t.os.id ? ((A.osById && A.osById(t.os.id)) || {}).sigla : '') || '';
        const key = os || 'Particular', val = t.os ? (+t.os.cov || 0) + (+t.os.cos || 0) || (+t.price || 0) : (+t.price || 0);
        const G = P.g[key] || (P.g[key] = { name: key, part: !os, n: 0, money: 0, pats: {} });
        const it = { date: t.doneDate, label: String(t.label || 'Práctica') + (t.tooth && !/pieza/i.test(t.label || '') ? ' · pieza ' + t.tooth : '') + (t.faces ? ' ' + String(t.faces).toUpperCase() : ''), val };
        (G.pats[pid] || (G.pats[pid] = { name: pat.name, items: [] })).items.push(it);
        G.n++; G.money += val; P.n++; P.money += val; P.pats[pid] = 1;
      });
    });
    return out;
  };
  const groups = P => Object.keys(P.g).map(k => P.g[k]).sort((a, b) => (b.part - a.part) || b.money - a.money);

  function rankHTML(m, D) {
    const by = S.lqRank || 'money', pros = (A.PROS || []).filter(p => !p.off && D[p.id]);
    if (!pros.length) return '';
    const val = p => by === 'n' ? D[p.id].n : by === 'pats' ? Object.keys(D[p.id].pats).length : D[p.id].money;
    pros.sort((a, b) => val(b) - val(a)); const mx = Math.max(1, val(pros[0]));
    const seg = [['money', 'Más facturó'], ['n', 'Más prácticas'], ['pats', 'Más pacientes']];
    let h = '<section class="card lq-rank"><h2>Quién trabajó más · ' + esc(A.liqMonthName ? A.liqMonthName(m) : m) + '</h2><div class="lqr-seg" role="group" aria-label="Ordenar por">' + seg.map(s => '<button class="' + (by === s[0] ? 'on-seg' : '') + '" data-act="lqRankBy" data-k="' + s[0] + '" aria-pressed="' + (by === s[0]) + '">' + s[1] + '</button>').join('') + '</div><ol class="lqr-list">';
    pros.forEach((p, i) => {
      const P = D[p.id], gs = groups(P), np = Object.keys(P.pats).length;
      h += '<li><span class="lqr-pos">' + (i + 1) + '</span><div class="lqr-main"><div class="lqr-top"><b>' + esc(p.name) + '</b><span>' + money(P.money) + '</span></div><div class="lqr-bar"><i style="width:' + Math.max(3, Math.round(val(p) / mx * 100)) + '%"></i></div><small>' + P.n + ' práctica' + (P.n === 1 ? '' : 's') + ' · ' + np + ' paciente' + (np === 1 ? '' : 's') + '</small><div class="lqr-chips">' + gs.map(g => '<span class="lqc' + (g.part ? ' lqc-p' : '') + '">' + esc(g.name) + ' ' + g.n + '</span>').join('') + '</div></div></li>';
    });
    return h + '</ol></section>';
  }

  function detailHTML(m, P, pro) {
    if (!P) return '<section class="card lq-os"><h2>Qué hizo ' + esc(pro ? pro.name : '') + ' este mes</h2><p class="small-note">No hay prácticas realizadas en este mes.</p></section>';
    const gs = groups(P), np = Object.keys(P.pats).length;
    let h = '<section class="card lq-os"><h2>Qué hizo ' + esc(pro ? pro.name : '') + ' · particular y obras sociales</h2><p class="small-note">' + P.n + ' prácticas a ' + np + ' paciente' + (np === 1 ? '' : 's') + ' · valor total ' + money(P.money) + '. Tocá cada grupo para ver paciente por paciente.</p>';
    gs.forEach(g => {
      const ps = Object.keys(g.pats).map(k => g.pats[k]).sort((a, b) => a.name.localeCompare(b.name, 'es')), npg = ps.length;
      h += '<details class="lqo-g' + (g.part ? ' lqo-part' : '') + '"><summary><span class="lqo-tag">' + (g.part ? 'Particular' : 'Obra social') + '</span><b>' + (g.part ? 'Pacientes particulares' : esc(g.name)) + '</b><span class="lqo-s">' + npg + ' paciente' + (npg === 1 ? '' : 's') + ' · ' + g.n + ' práctica' + (g.n === 1 ? '' : 's') + ' · <b>' + money(g.money) + '</b></span></summary><ul class="lqo-l">' +
        ps.map(p => '<li><b>' + esc(p.name) + '</b> <small>' + p.items.length + ' práctica' + (p.items.length === 1 ? '' : 's') + '</small><div>' + p.items.sort((a, b) => (a.date < b.date ? -1 : 1)).map(i => '<span class="lqo-i">' + esc(dm(i.date)) + ' ' + esc(i.label) + '</span>').join('') + '</div></li>').join('') + '</ul></details>';
    });
    return h + '</section>';
  }

  const prev = A.render.liq;
  A.render.liq = function () {
    const r = prev.apply(this, arguments);
    try {
      const host = $('#view-liq'); if (!host || host.querySelector('.lq-rank') || host.querySelector('.lq-os')) return r;
      const m = curM(), D = data(m), pid = S.liq && S.liq.pro && S.liq.pro !== 'all' ? S.liq.pro : null;
      const clear = host.querySelector('.lq-clear'), rk = rankHTML(m, D);
      if (rk) { if (clear) clear.insertAdjacentHTML('afterend', rk); else host.insertAdjacentHTML('afterbegin', rk); }
      if (pid) {
        const cards = [...host.querySelectorAll('section.card, .card')], det = cards.filter(c => /Detalle de prácticas/.test((c.querySelector('h2,h3') || {}).textContent || ''))[0], html = detailHTML(m, D[pid], A.PRO(pid));
        if (det) det.insertAdjacentHTML('beforebegin', html); else host.insertAdjacentHTML('beforeend', html);
      }
    } catch (e) { if (A.logError) A.logError('liq162', e); }
    return r;
  };
  A.acts.lqRankBy = el => { S.lqRank = el.getAttribute('data-k'); A.refresh(); };

  /* en el resumen para mandar por WhatsApp */
  const txtPrev = A.liqText;
  if (txtPrev) A.liqText = function (pid, m) {
    let t = txtPrev.apply(this, arguments);
    try {
      const P = data(m)[pid]; if (P) t += '\nDetalle por tipo de paciente:\n' + groups(P).map(g => '• ' + (g.part ? 'Particulares' : g.name) + ': ' + Object.keys(g.pats).length + ' paciente(s), ' + g.n + ' práctica(s), ' + A.money(g.money)).join('\n');
    } catch (e) { /* nada */ }
    return t;
  };

  const css = document.createElement('style'); css.id = 'ovApp162';
  css.textContent = [
    '.lq-rank, .lq-os { margin-top: 12px; } .lq-rank h2, .lq-os h2 { font-size: 17px; margin: 0 0 8px; }',
    '.lqr-seg { display: inline-flex; gap: 4px; background: var(--surface-2); padding: 3px; border-radius: 12px; margin-bottom: 8px; flex-wrap: wrap; }',
    '.lqr-seg button { border: 0; background: transparent; color: var(--ink-2); font: inherit; font-size: 13px; font-weight: 600; padding: 6px 12px; border-radius: 9px; cursor: pointer; } .lqr-seg button.on-seg { background: var(--surface); color: var(--accent); box-shadow: var(--shadow-sm, 0 1px 2px rgba(0,0,0,.12)); }',
    '.lqr-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }',
    '.lqr-list li { display: flex; gap: 10px; align-items: flex-start; } .lqr-pos { width: 26px; height: 26px; border-radius: 50%; background: var(--accent-soft); color: var(--accent); font-weight: 700; display: grid; place-items: center; flex: none; margin-top: 2px; }',
    '.lqr-main { flex: 1; min-width: 0; } .lqr-top { display: flex; justify-content: space-between; gap: 8px; } .lqr-top span { font-variant-numeric: tabular-nums; font-weight: 700; }',
    '.lqr-bar { height: 8px; background: var(--surface-2); border-radius: 6px; margin: 4px 0; overflow: hidden; } .lqr-bar i { display: block; height: 100%; background: var(--accent); border-radius: 6px; }',
    '.lqr-main small { color: var(--ink-2); } .lqr-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }',
    '.lqc { font-size: 12px; padding: 2px 8px; border-radius: 999px; background: var(--surface-2); border: 1px solid var(--line); color: var(--ink); } .lqc-p { background: var(--accent-soft); color: var(--accent); border-color: transparent; font-weight: 700; }',
    '.lqo-g { border: 1px solid var(--line); border-radius: 12px; margin-top: 8px; background: var(--surface); } .lqo-g > summary { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; padding: 10px 12px; cursor: pointer; list-style: none; }',
    '.lqo-g > summary::-webkit-details-marker { display: none; } .lqo-part { border-color: var(--accent); background: color-mix(in srgb, var(--accent-soft) 40%, var(--surface)); }',
    '.lqo-tag { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; padding: 2px 8px; border-radius: 999px; background: var(--surface-2); color: var(--ink-2); } .lqo-part .lqo-tag { background: var(--accent); color: var(--accent-ink); }',
    '.lqo-s { margin-left: auto; color: var(--ink-2); font-size: 13px; } .lqo-s b { color: var(--ink); }',
    '.lqo-l { list-style: none; margin: 0; padding: 0 12px 10px; } .lqo-l li { padding: 8px 0; border-top: 1px solid var(--line); } .lqo-l small { color: var(--ink-2); }',
    '.lqo-i { display: inline-block; margin: 3px 6px 0 0; padding: 2px 8px; border-radius: 8px; background: var(--surface-2); font-size: 12.5px; }'
  ].join('\n');
  document.body.appendChild(css);
})();
