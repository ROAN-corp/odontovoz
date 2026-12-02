/* ===== 1.72: Presentaciones del mes · lo que se atendió en el mes por obra social, listo para cargar en cada portal o presentar (ficha FORN / resumen) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc, MF = A.modalFns, $ = q => document.querySelector(q);
  if (!A.osMonth || !MF) return;
  const N = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const monthNow = () => A.today().slice(0, 7);
  const addMon = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5) - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const monLabel = m => A.cap(new Date(+m.slice(0, 4), +m.slice(5) - 1, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }));
  const VIA = { portal: 'Se carga en un portal de la obra social', ficha: 'Ficha de papel a la Federación', resumen: 'Resumen mensual' };
  const store = () => { const c = A.CFG; return c.pres || (c.pres = { prof: {}, st: {} }); };
  /* sugerencia de cómo se presenta cada una (se puede cambiar; no inventamos direcciones web: las pega cada uno) */
  const guess = o => {
    const t = N(o.sigla + ' ' + o.name);
    if (/osde/.test(t)) return { via: 'portal', portal: 'Apigen' };
    if (/ospepri/.test(t)) return { via: 'portal', portal: 'Validador de OSPEPRI' };
    if (/ospe\b|petrol/.test(t)) return { via: 'portal', portal: 'Frontini' };
    if (/sancor/.test(t)) return { via: 'portal', portal: 'OdontoQ' };
    if (/avalian|aca salud/.test(t)) return { via: 'ficha', portal: '' };
    return { via: 'resumen', portal: '' };
  };
  const prof = o => { const p = store().prof[o.id]; return p ? Object.assign({ via: 'resumen', portal: '', url: '' }, p) : Object.assign({ url: '' }, guess(o)); };
  const stOf = (m, id) => store().st[m + '|' + id] || {};
  const okUrl = u => /^https?:\/\/[^\s"'<>]+$/i.test(u || '');
  const SV = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/></svg>';

  const group = m => {
    const by = {};
    A.osMonth(m).forEach(r => { const b = by[r.os] || (by[r.os] = { id: r.os, n: 0, cov: 0, pats: {} }); b.n++; b.cov += r.cov || 0; b.pats[r.pid] = 1; });
    return Object.values(by).map(b => { b.o = A.osById(b.id); b.np = Object.keys(b.pats).length; return b; }).filter(b => b.o).sort((a, b) => b.n - a.n);
  };
  const estado = (m, id) => { const s = stOf(m, id); return s.cobrado ? ['Cobrado', 'ok'] : s.presentado ? ['Presentado', 'ok'] : s.cargado ? ['Cargado, falta presentar', 'warn'] : ['Falta cargar', 'todo']; };

  A.acts.presOpen = () => { if (A.hideDrawer) A.hideDrawer(); S.modal = { type: 'presMes', m: monthNow() }; A.renderModal(); };
  A.acts.presMon = el => { S.modal.m = addMon(S.modal.m, parseInt(el.getAttribute('data-n'), 10)); A.renderModal(); };
  A.acts.presBack = () => { S.modal = { type: 'presMes', m: S.modal.m }; A.renderModal(); };
  A.acts.presDet = el => { S.modal = { type: 'presDet', id: el.getAttribute('data-id'), m: S.modal.m }; A.renderModal(); };

  MF.presMes = m => {
    const gs = group(m.m), tot = gs.reduce((s, b) => s + b.cov, 0), pend = gs.filter(b => !stOf(m.m, b.id).presentado && !stOf(m.m, b.id).cobrado).length;
    let b = '<div class="os-head"><button class="btn small" data-act="presMon" data-n="-1" aria-label="Mes anterior">‹</button><b>' + esc(monLabel(m.m)) + '</b><button class="btn small" data-act="presMon" data-n="1" aria-label="Mes siguiente">›</button></div>';
    if (!gs.length) return A.modalShell('Presentaciones del mes', b + '<div class="empty">Este mes todavía no hay prácticas hechas a pacientes con obra social. A medida que atendés, se van sumando solas acá.</div>', '<button class="btn primary" data-act="closeModal">Listo</button>', true);
    b += '<div class="stats"><div class="stat"><b>' + gs.length + '</b>obras sociales este mes</div><div class="stat"><b>' + pend + '</b>sin presentar</div><div class="stat"><b>' + A.money(tot) + '</b>a cobrar en total</div></div>';
    b += '<div class="pres-list">' + gs.map(g => {
      const e = estado(m.m, g.id), p = prof(g.o);
      return '<button class="pres-big pres-' + e[1] + '" data-act="presDet" data-id="' + esc(g.id) + '"><span class="pres-n"><b>' + esc(g.o.sigla) + '</b><small>' + esc(p.via === 'portal' ? 'Portal' + (p.portal ? ': ' + p.portal : '') : p.via === 'ficha' ? 'Fichas a la Federación' : 'Resumen mensual') + '</small></span><span class="pres-c"><b>' + g.n + '</b> prácticas · ' + g.np + ' pacientes<small>' + A.money(g.cov) + '</small></span><span class="pres-e">' + esc(e[0]) + '</span></button>';
    }).join('') + '</div>';
    return A.modalShell('Presentaciones del mes', b, '<button class="btn primary" data-act="closeModal">Listo</button>', true);
  };

  const line = r => [r.pat.last + ' ' + r.pat.first, 'DNI ' + (r.pat.dni || '-'), 'Afiliado ' + (r.pat.afil || '-'), 'Código ' + (r.code || '-'), r.t.label + (r.t.tooth ? ' · pieza ' + r.t.tooth : '') + (r.t.faces ? ' ' + String(r.t.faces).toUpperCase() : ''), A.fmtDMY(r.t.doneDate)].join(' · ');
  const cp = (v, lab) => v ? '<button class="pres-cp" data-act="presCp" data-v="' + esc(v) + '" title="Copiar ' + esc(lab) + '">' + esc(v) + '</button>' : '<span class="pres-no">—</span>';

  MF.presDet = m => {
    const o = A.osById(m.id); if (!o) return '';
    const rows = A.osMonth(m.m, o.id), p = prof(o), s = stOf(m.m, o.id), url = okUrl(p.url);
    let b = '<div class="os-head"><button class="btn small" data-act="presBack">‹ Todas</button><b>' + esc(o.sigla) + ' · ' + esc(monLabel(m.m)) + '</b></div>';
    b += '<div class="stats"><div class="stat"><b>' + rows.length + '</b>prácticas</div><div class="stat"><b>' + A.money(rows.reduce((t, r) => t + (r.cov || 0), 0)) + '</b>paga la obra social</div></div>';
    b += '<div class="block"><h3>Cómo se presenta</h3><div class="field"><label for="pr_via">Forma de presentación</label><select id="pr_via" data-chg="presProf" data-k="via">' + Object.keys(VIA).map(k => '<option value="' + k + '"' + (p.via === k ? ' selected' : '') + '>' + VIA[k] + '</option>').join('') + '</select></div>';
    if (p.via === 'portal') b += '<div class="row2"><div class="field"><label for="pr_po">Nombre del portal</label><input id="pr_po" data-chg="presProf" data-k="portal" value="' + esc(p.portal) + '" placeholder="Ej.: Apigen, Frontini, OdontoQ"></div><div class="field"><label for="pr_url">Dirección web del portal</label><input id="pr_url" data-chg="presProf" data-k="url" value="' + esc(p.url) + '" placeholder="Pegá acá el link (https://…)"></div></div><div class="hint" style="margin:0">Por seguridad no guardamos usuarios ni contraseñas: entrás vos con las tuyas.</div>';
    b += '</div>';
    b += '<div class="pres-act">';
    if (p.via === 'portal') b += url ? '<a class="btn primary" href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer">Abrir ' + esc(p.portal || 'el portal') + '</a>' : '<button class="btn" disabled>Pegá la dirección del portal para abrirlo</button>';
    if (p.via === 'ficha') b += '<button class="btn primary" data-act="presFicha">Armar las fichas de la Federación</button>';
    b += '<button class="btn" data-act="presCpAll">Copiar resumen</button><button class="btn" data-act="osCsv">Bajar planilla (CSV)</button></div>';
    b += '<div class="block"><h3>Estado del mes</h3>' + [['cargado', p.via === 'portal' ? 'Ya cargué todo en el portal' : 'Ya lo tengo armado'], ['presentado', 'Presentado'], ['cobrado', 'Cobrado']].map(x => '<label class="chk"><input type="checkbox" data-chg="presSt" data-k="' + x[0] + '"' + (s[x[0]] ? ' checked' : '') + '> ' + x[1] + '</label>').join('') + '</div>';
    b += '<div class="block"><h3>Prácticas a cargar</h3><div class="hint" style="margin:0 0 6px">Tocá un dato para copiarlo y pegarlo en el portal.</div>';
    b += rows.length ? '<div class="pres-tbl">' + rows.map(r => '<div class="pres-r"><div class="pres-r1"><b>' + esc(r.pat.last + ' ' + r.pat.first) + '</b><small>' + esc(A.fmtDMY(r.t.doneDate)) + '</small><button class="pres-cp pres-line" data-act="presCp" data-v="' + esc(line(r)) + '" title="Copiar toda la línea">Copiar línea</button></div><div class="pres-r2"><span>DNI ' + cp(r.pat.dni, 'DNI') + '</span><span>Afiliado ' + cp(r.pat.afil, 'N.º de afiliado') + '</span><span>Código ' + cp(r.code, 'código') + '</span><span>' + esc(r.t.label || '') + (r.t.tooth ? ' · pieza ' + esc(r.t.tooth) : '') + (r.t.faces ? ' ' + esc(String(r.t.faces).toUpperCase()) : '') + '</span></div></div>').join('') + '</div>' : '<div class="empty">No hay prácticas este mes.</div>';
    b += '</div>';
    return A.modalShell('Presentación · ' + o.sigla, b, '<button class="btn primary" data-act="presBack">Volver</button>', true);
  };

  const redraw = () => A.renderModal();
  A.chg.presProf = el => { const o = A.osById(S.modal.id); if (!o) return; const k = el.getAttribute('data-k'), cur = prof(o); cur[k] = el.value.trim(); store().prof[o.id] = { via: cur.via, portal: cur.portal || '', url: cur.url || '' }; A.save(); redraw(); };
  A.chg.presSt = el => { const m = S.modal, key = m.m + '|' + m.id, st = store().st, cur = Object.assign({}, st[key] || {}); cur[el.getAttribute('data-k')] = !!el.checked; if (cur.cobrado) { cur.presentado = true; cur.cargado = true; } else if (cur.presentado) cur.cargado = true; st[key] = cur; A.save(); redraw(); };
  const copy = (t, ok) => { try { navigator.clipboard.writeText(t).then(() => A.toast(ok), () => A.toast(t)); } catch (e) { A.toast(t); } };
  A.acts.presCp = el => copy(el.getAttribute('data-v'), 'Copiado.');
  A.acts.presCpAll = () => { const m = S.modal, o = A.osById(m.id), rows = A.osMonth(m.m, o.id); copy(o.sigla + ' · ' + monLabel(m.m) + ' · ' + rows.length + ' prácticas\n' + rows.map(line).join('\n'), 'Resumen copiado.'); };
  A.acts.presFicha = () => { const mes = S.modal.m; if (A.acts.frnOpen) { A.acts.frnOpen(); if (S.modal && S.modal.type === 'frnMes') { S.modal.mes = mes; A.renderModal(); } } };

  /* ---------- menú ---------- */
  function menu() {
    if ($('#drPres')) return;
    const nav = $('#gearMenu .dr-nav'); if (!nav) return;
    const html = '<button class="dnav" id="drPres" data-act="presOpen"><span class="t">Presentaciones del mes</span></button>';
    const ref = $('#drFornMes') || $('#jrBtn');
    if (ref && ref.parentNode === nav) ref.insertAdjacentHTML('beforebegin', html); else nav.insertAdjacentHTML('beforeend', html);
  }
  const arPrev = A.afterRefresh;
  A.afterRefresh = function () { if (arPrev) arPrev.apply(this, arguments); try { menu(); } catch (e) { /* nada */ } };
  const css = document.createElement('style'); css.id = 'ovApp160';
  css.textContent = [
    '.pres-list { display: grid; gap: 10px; margin-top: 8px; }',
    '.pres-big { display: grid; grid-template-columns: 1fr auto; gap: 4px 12px; align-items: center; text-align: left; width: 100%; padding: 16px; border: 2px solid var(--line); border-radius: 14px; background: var(--surface); color: var(--ink); cursor: pointer; font: inherit; }',
    '.pres-big b { font-size: 18px; } .pres-big small { display: block; color: var(--ink-2); font-size: 12.5px; }',
    '.pres-c { text-align: right; } .pres-e { grid-column: 1 / -1; font-weight: 700; font-size: 13px; }',
    '.pres-ok { border-color: var(--ok); } .pres-ok .pres-e { color: var(--ok); } .pres-warn { border-color: var(--warn); } .pres-warn .pres-e { color: var(--warn); } .pres-todo .pres-e { color: var(--red); }',
    '.pres-act { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0; } .pres-act a.btn { text-decoration: none; display: inline-flex; align-items: center; }',
    '.pres-r { padding: 10px 0; border-bottom: 1px solid var(--line); } .pres-r1 { display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; } .pres-r1 small { color: var(--ink-2); }',
    '.pres-r2 { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-top: 4px; font-size: 13.5px; color: var(--ink-2); }',
    '.pres-cp { border: 1px dashed var(--accent); background: var(--accent-soft); color: var(--accent-ink); border-radius: 8px; padding: 2px 8px; font: inherit; font-size: 13px; cursor: pointer; }',
    '.pres-line { margin-left: auto; }'
  ].join('\n');
  document.body.appendChild(css);
})();
