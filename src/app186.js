/* ===== 1.101.0: Caja reorganizada · «Este mes» primero (lo atendido, lo que te deben, por obra social y particulares) y «Te deben» por mes ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, esc = A.esc, money = v => A.money(v || 0);
  const MON = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const mname = mk => A.cap(MON[+mk.slice(5) - 1]) + ' ' + mk.slice(0, 4);
  const pl = (n, s, p) => n + ' ' + (n === 1 ? s : (p || s + 's'));
  const hide = pro => !!(A.privFrom && A.privFrom(pro));

  /* lo atendido en un mes: la parte del paciente (particular o coseguro) y la parte de la obra social */
  function monthData(mk) {
    const pats = [];
    (A.allPids ? A.allPids() : A.PATS.map(p => p.id)).forEach(id => {
      const pd = A.pd(id); if (!pd || !pd.ledger) return; const p = A.PAT(id); if (p && p.test) return;
      let ch = 0, n = 0; const descs = [];
      pd.ledger.forEach(e => {
        if (e.type !== 'cargo' || e.voided || e.anula || String(e.date).slice(0, 7) !== mk || hide(e.pro)) return;
        const a = Math.max(0, +e.amount || 0); ch += a; n++; descs.push({ d: String(e.desc || '').split(' · ').slice(0, 2).join(' · '), a, date: e.date, os: e.os || '' });
      });
      if (!n || !ch) return;
      const sal = Math.max(0, +A.saldo(id) || 0), pend = Math.min(sal, ch);
      pats.push({ pid: id, name: (p && p.name) || (pd.prof && pd.prof.name) || 'Paciente', ch, pend, paid: ch - pend, n, descs });
    });
    pats.sort((a, b) => b.pend - a.pend || b.ch - a.ch);
    const os = (A.osDue ? A.osDue() : []).filter(r => r.month === mk && !(r.items || []).every(i => hide(i.pro)));
    const sum = (L, f) => L.reduce((s, x) => s + f(x), 0);
    const pt = { ch: sum(pats, x => x.ch), pend: sum(pats, x => x.pend), n: pats.length, pr: sum(pats, x => x.n) };
    const ot = { amt: sum(os, r => r.amt), pend: sum(os, r => r.pay ? 0 : r.amt), n: sum(os, r => r.n), pac: 0 };
    return { pats, os, pt, ot, prod: pt.ch + ot.amt, owed: pt.pend + ot.pend };
  }

  /* ---------- arriba de «Este mes» ---------- */
  A.cjMesTop = (mk, n) => {
    const d = monthData(mk), gan = d.prod - n.salio, cob = d.prod - d.owed;
    let h = '<div class="cj-res ' + (gan >= 0 ? 'ok' : 'bad') + '"><small>' + (mk === A.today().slice(0, 7) ? 'Este mes llevás' : 'Ese mes quedó') + ' una ganancia de</small><b>' + money(gan) + '</b><span>Lo que atendiste (' + money(d.prod) + ', con lo que te deben las obras sociales y los pacientes) menos los gastos del mes (' + money(n.salio) + ').</span></div>';
    h += '<div class="cj-big3"><div class="cj-b acc"><small>Atendiste por</small><b>' + money(d.prod) + '</b><span>' + pl(d.pt.pr + d.ot.n, 'práctica') + ' · ' + pl(d.pats.length, 'paciente') + '</span></div>' +
      '<div class="cj-b"><small>Ya lo cobraste</small><b>' + money(cob) + '</b><span>de lo atendido este mes</span></div>' +
      '<div class="cj-b ' + (d.owed ? 'bad' : '') + '"><small>Te deben de este mes</small><b>' + money(d.owed) + '</b><span>obras sociales ' + money(d.ot.pend) + ' · pacientes ' + money(d.pt.pend) + '</span></div></div>';
    /* 1) lo que te deben, primero */
    const owedRows = [];
    d.os.filter(r => !r.pay).forEach(r => owedRows.push({ k: 'os:' + r.os, t: r.sigla, s: pl(r.n, 'práctica') + (r.miss ? ' · falta cargar importe en ' + r.miss : ''), a: r.amt }));
    if (d.pt.pend) owedRows.push({ k: 'pac:debe', t: 'Pacientes', s: pl(d.pats.filter(x => x.pend).length, 'paciente') + ' con saldo', a: d.pt.pend });
    h += '<section class="card cj-card cj-hl"><h2>Lo que te deben de este mes <span class="count">' + money(d.owed) + '</span></h2>' + (owedRows.length ? '<div class="cj-rows">' + owedRows.map(r => '<button class="cj-row cj-pay" data-act="cjPayer" data-k="' + esc(r.k) + '" data-m="' + mk + '"><span class="cj-who"><b>' + esc(r.t) + '</b><small>' + esc(r.s) + '</small></span><b class="cj-amt">' + money(r.a) + '</b><span aria-hidden="true">›</span></button>').join('') + '</div>' : '<div class="cj-empty">Nadie te debe nada de este mes. 👌</div>') + '</section>';
    /* 2) por pagador: obras sociales y particulares */
    const rows = d.os.map(r => ({ k: 'os:' + r.os, t: r.sigla, pac: new Set(r.items.map(i => i.pid)).size, n: r.n, prod: r.amt, falta: r.pay ? 0 : r.amt, note: r.pay ? 'pagó ' + money(r.paid) : '' }));
    rows.push({ k: 'pac:todos', t: 'Pacientes (particulares y coseguros)', pac: d.pats.length, n: d.pt.pr, prod: d.pt.ch, falta: d.pt.pend, note: '' });
    rows.sort((a, b) => b.prod - a.prod);
    h += '<section class="card cj-card"><h2>Lo que atendiste, por obra social y particular <span class="count">' + money(d.prod) + '</span></h2>' + (d.prod || rows.length > 1 ? '<div class="tbl-scroll"><table class="tbl cj-tp"><thead><tr><th>Quién paga</th><th class="num">Pacientes</th><th class="num">Prácticas</th><th class="num">Atendido</th><th class="num">Falta cobrar</th></tr></thead><tbody>' +
      rows.filter(r => r.prod || r.n).map(r => '<tr class="cj-trow" data-act="cjPayer" data-k="' + esc(r.k) + '" data-m="' + mk + '" tabindex="0" role="button"><td><b>' + esc(r.t) + '</b>' + (r.note ? '<small> · ' + esc(r.note) + '</small>' : '') + '</td><td class="num">' + r.pac + '</td><td class="num">' + r.n + '</td><td class="num mono">' + money(r.prod) + '</td><td class="num mono' + (r.falta ? ' neg' : '') + '">' + (r.falta ? money(r.falta) : '—') + '</td></tr>').join('') + '</tbody><tfoot><tr><th>Total</th><th></th><th></th><th class="num mono">' + money(d.prod) + '</th><th class="num mono">' + money(d.owed) + '</th></tr></tfoot></table></div><p class="small-note">Tocá una fila para ver los pacientes y los importes.</p>' : '<div class="cj-empty">Todavía no hay prácticas cargadas este mes.</div>') + '</section>';
    return h;
  };

  /* ---------- detalle de un pagador ---------- */
  A.acts.cjPayer = el => { S.modal = { type: 'cjPayer', k: el.getAttribute('data-k'), m: el.getAttribute('data-m') }; A.renderModal(); };
  MF.cjPayer = m => {
    const k = m.k || '', mk = m.m;
    if (/^os:/.test(k)) {
      const r = (A.osDue ? A.osDue() : []).filter(x => x.os === k.slice(3) && x.month === mk)[0];
      if (!r) return A.modalShell('Obra social', '<div class="empty">Sin prácticas.</div>', '<button class="btn" data-act="closeModal">Cerrar</button>');
      const b = '<p class="m-lead">' + (r.pay ? 'Pagó ' + money(r.paid) + ' el ' + esc(A.fmtDMY(r.pay.date)) + '.' : 'Todavía no pagó: te debe <b>' + money(r.amt) + '</b>.') + '</p><div class="tbl-scroll"><table class="tbl"><thead><tr><th>Fecha</th><th>Paciente</th><th>Práctica</th><th class="num">Paga la O.S.</th></tr></thead><tbody>' +
        r.items.slice().sort((x, y) => (x.date < y.date ? -1 : 1)).map(i => '<tr><td class="mono">' + esc(A.fmtShort ? A.fmtShort(i.date) : i.date) + '</td><td><button class="linklike" data-act="openFicha" data-pid="' + i.pid + '" data-tab="cuenta">' + esc(i.name) + '</button></td><td>' + esc(i.desc) + '</td><td class="num">' + money(i.amt) + '</td></tr>').join('') + '</tbody><tfoot><tr><td colspan="3"><b>Total</b></td><td class="num"><b>' + money(r.amt) + '</b></td></tr></tfoot></table></div>';
      return A.modalShell(esc(r.sigla) + ' · ' + mname(mk), b, (!r.pay && A.acts.osPayNew ? '<button class="btn primary" data-act="osPayNew" data-os="' + esc(r.os) + '" data-m="' + mk + '">Llegó el pago</button>' : '') + '<button class="btn" data-act="closeModal">Cerrar</button>', true);
    }
    const d = monthData(mk), only = k === 'pac:debe', L = d.pats.filter(x => !only || x.pend);
    const b = L.length ? '<div class="tbl-scroll"><table class="tbl"><thead><tr><th>Paciente</th><th>Qué se le hizo</th><th class="num">Atendido</th><th class="num">Debe</th></tr></thead><tbody>' + L.map(x => '<tr><td><button class="linklike" data-act="openFicha" data-pid="' + x.pid + '" data-tab="cuenta">' + esc(x.name) + '</button></td><td>' + esc(x.descs.slice(0, 3).map(y => y.d).join(' · ') + (x.descs.length > 3 ? ' y ' + (x.descs.length - 3) + ' más' : '')) + '</td><td class="num mono">' + money(x.ch) + '</td><td class="num mono' + (x.pend ? ' neg' : '') + '">' + (x.pend ? money(x.pend) : '—') + '</td></tr>').join('') + '</tbody></table></div>' : '<div class="empty">Sin pacientes.</div>';
    return A.modalShell((only ? 'Pacientes que deben · ' : 'Pacientes · ') + mname(mk), b, '<button class="btn" data-act="closeModal">Cerrar</button>', true);
  };

  /* ---------- «Te deben», mes por mes ---------- */
  A.cjDebenMeses = () => {
    const by = {}, M = mk => by[mk] || (by[mk] = { os: [], pac: [], tot: 0 });
    (A.osDue ? A.osDue() : []).filter(r => !r.pay && r.amt > 0).forEach(r => { const o = M(r.month); o.os.push(r); o.tot += r.amt; });
    (A.cjDebtors ? A.cjDebtors() : []).forEach(x => { const o = M(String(x.since).slice(0, 7)); o.pac.push(x); o.tot += x.sal; });
    const ms = Object.keys(by).sort().reverse(), gt = ms.reduce((s, k) => s + by[k].tot, 0);
    if (!ms.length) return '<section class="card cj-card"><h2>Lo que te deben, mes por mes</h2><div class="cj-empty">Nadie te debe nada. 👌</div></section>';
    return '<section class="card cj-card cj-hl"><h2>Lo que te deben, mes por mes <span class="count">' + money(gt) + '</span></h2><p class="small-note">Cada mes con lo que te debe cada obra social y los pacientes. Tocá una línea para ver el detalle.</p>' +
      ms.map(mk => { const o = by[mk]; return '<div class="cj-mes"><div class="cj-mes-h"><b>' + esc(mname(mk)) + '</b><b class="cj-amt">' + money(o.tot) + '</b></div>' +
        o.os.sort((a, b) => b.amt - a.amt).map(r => '<button class="cj-row cj-pay" data-act="cjPayer" data-k="os:' + esc(r.os) + '" data-m="' + mk + '"><span class="cj-who"><b>' + esc(r.sigla) + '</b><small>' + pl(r.n, 'práctica') + '</small></span><b class="cj-amt">' + money(r.amt) + '</b><span aria-hidden="true">›</span></button>').join('') +
        (o.pac.length ? '<button class="cj-row cj-pay" data-act="cjDebM" data-m="' + mk + '"><span class="cj-who"><b>Pacientes</b><small>' + pl(o.pac.length, 'paciente') + ' · deuda que empezó ese mes</small></span><b class="cj-amt">' + money(o.pac.reduce((s, x) => s + x.sal, 0)) + '</b><span aria-hidden="true">›</span></button>' : '') + '</div>'; }).join('') +
      '<div class="cj-mes-h cj-mes-t"><b>Total que te deben</b><b class="cj-amt">' + money(gt) + '</b></div></section>';
  };
  A.acts.cjDebM = el => { S.modal = { type: 'cjDebM', m: el.getAttribute('data-m') }; A.renderModal(); };
  MF.cjDebM = m => {
    const L = (A.cjDebtors ? A.cjDebtors() : []).filter(x => String(x.since).slice(0, 7) === m.m);
    const b = L.length ? '<div class="tbl-scroll"><table class="tbl"><thead><tr><th>Paciente</th><th>Debe desde</th><th class="num">Debe</th></tr></thead><tbody>' + L.map(x => '<tr><td><button class="linklike" data-act="openFicha" data-pid="' + x.pid + '" data-tab="cuenta">' + esc(x.name) + '</button></td><td class="mono">' + esc(A.fmtDMY(x.since)) + '</td><td class="num mono">' + money(x.sal) + '</td></tr>').join('') + '</tbody><tfoot><tr><td colspan="2"><b>Total</b></td><td class="num"><b>' + money(L.reduce((s, x) => s + x.sal, 0)) + '</b></td></tr></tfoot></table></div>' : '<div class="empty">Sin pacientes.</div>';
    return A.modalShell('Pacientes que deben · ' + mname(m.m), b, '<button class="btn" data-act="closeModal">Cerrar</button>', true);
  };

  document.head.insertAdjacentHTML('beforeend', '<style id="ovApp186">.cj-pay{width:100%;background:none;border:0;border-top:1px solid var(--line);color:inherit;font:inherit;text-align:left;cursor:pointer}.cj-mes{padding:8px 0}.cj-mes-h{display:flex;justify-content:space-between;gap:8px;padding:6px 0;font-size:1.02rem}.cj-mes-t{border-top:2px solid var(--line);margin-top:6px;padding-top:10px;font-size:1.1rem}.cj-trow{cursor:pointer}.cj-trow:hover{background:var(--accent-soft)}.cj-tp .neg{color:var(--red)}.linklike{background:none;border:0;padding:0;color:var(--accent);font:inherit;cursor:pointer;text-decoration:underline}</style>');
})();
