/* ===== 1.138: Centro en red: recordatorios de turno por WhatsApp para la secretaría (todos los odontólogos, un día a la vez) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, esc = A.esc;
  if (!A.cagApi || !MF) return;
  const KEY = 'odontovoz.cagRem';
  const sentMap = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  const markSent = k => { const m = sentMap(), ks = Object.keys(m); if (ks.length > 600) ks.sort().slice(0, 300).forEach(x => delete m[x]); m[k] = 1; try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) { /* nada */ } };
  const SKIP = { cancelado: 1, atendido: 1, ausente: 1, llego: 1, 'en-atencion': 1, pedido: 1 };
  const cname = () => { const I = A.centroInfo && A.centroInfo(); return (I && I.center && I.center.name) || (I && I.link && I.link.name) || A.CLINIC || ''; };
  const first = n => String(n || '').trim().split(/\s+/)[0] || '';
  const msg = (it, day) => {
    const a = it.own && A.apptById ? A.apptById(it.own) : null;
    if (a && A.reminderText) { try { return A.reminderText(a); } catch (e) { /* sigue */ } }
    /* 1.145: el mensaje editado en «Mensajes» vale también para los turnos de los vinculados */
    if (A.waTplText && A.waFill && cname()) { const t = A.waTplText('rem'); if (t) return A.waFill(t, { nombre: first(it.name), fecha: A.fmtLong(day), hora: A.mm(it.s), profesional: it.pro, centro: cname() }); }
    return 'Hola ' + first(it.name) + ', te recordamos tu turno del ' + A.fmtLong(day) + ' a las ' + A.mm(it.s) + ' con ' + it.pro + (cname() ? ' en ' + cname() : '') + '.\nRespondé 1 para confirmar o 2 para cancelar.';
  };
  /* ---------- 1.145: el botón de WhatsApp en cada turno de la agenda del centro (como en la agenda de siempre) ---------- */
  const SVG = (/<svg[\s\S]*?<\/svg>/.exec((A.waBtnHTML && A.waBtnHTML({ pid: 'x', status: 'pendiente', id: 'x' })) || '') || ['✆'])[0];
  const NO = { cancelado: 1, atendido: 1, ausente: 1 };
  const REG = {};
  const alt = (t, day) => day + '|' + t.h + '|@' + t.s + '|' + A.norm(t.n || '');   /* turno recién dado: todavía no tiene número */
  A.cagWaBtn = (t, day, pro, big) => {
    if (NO[t.st]) return '';
    const k = t.id ? day + '|o|' + t.id : t.i ? day + '|' + t.h + '|' + t.i : alt(t, day), a = t.id && A.apptById ? A.apptById(t.id) : null, sm = sentMap();
    REG[k] = { name: t.n || 'Paciente', phone: t.p || '', s: t.s, pro: pro || '', own: t.id || '', day, h: t.h || '', i: t.i || '' };
    const shared = !t.id && A.cagRemSent ? A.cagRemSent(t, day) : null;
    const tel = !!(A.waLink && A.waLink(t.p, 'x')), sent = !!(sm[k] || (!t.id && sm[alt(t, day)]) || shared || (a && (a.rem === 'enviado' || a.rem === 'confirmo')) || t.st === 'confirmado');
    const tip = !tel ? 'Sin celular cargado' : sent ? 'Ya avisado' + (shared && shared.who ? ' por ' + shared.who : '') + ': mandar de nuevo' : 'Recordatorio por WhatsApp';
    return '<button type="button" class="' + (big ? 'btn cag-wabig' : 'wab') + (!tel ? ' notel' : sent ? ' sent' : '') + '" data-act="cagWa" data-k="' + esc(k) + '" aria-label="' + esc(tip + ': ' + (t.n || 'Paciente')) + '" title="' + tip + '">' + SVG + (big ? '<span>' + tip + (tel ? ' · ' + esc(t.p) : '') + '</span>' : '') + '</button>';
  };
  const redraw = () => { if (S.tab === 'ctrpan' && A.render.ctrpan) A.render.ctrpan(); if (S.modal && (S.modal.type === 'cagRem' || S.modal.type === 'cagAppt')) A.renderModal(); };
  function send(it, k, day) {
    const url = A.waLink ? A.waLink(it.phone, msg(it, day)) : '';
    if (!url) { A.toast(it.name + ' no tiene un celular cargado. ' + (it.own ? 'Cargalo en su ficha (con código de área).' : 'Tiene que estar en la ficha del paciente del odontólogo.'), null, 5000); return; }
    if (A.waOpen) A.waOpen(url); else window.open(url, '_blank', 'noopener');
    markSent(k);
    if (!it.own && it.h && A.cagRemMark) A.cagRemMark({ h: it.h, i: it.i, n: it.name, s: it.s }, day);
    const a = it.own && A.apptById ? A.apptById(it.own) : null;
    if (a && a.rem !== 'confirmo') A.mutate([a.date], () => { a.rem = 'enviado'; }, 'Recordatorio enviado a ' + it.name + '.');
    setTimeout(redraw, 300);
  }
  A.acts.cagWa = (el, ev) => { if (ev && ev.stopPropagation) ev.stopPropagation(); const k = el.getAttribute('data-k'), it = REG[k]; if (it) send(it, k, it.day); };
  async function load(day) {
    const m = S.modal; if (!m || m.type !== 'cagRem') return; m.day = day; m.items = null; m.err = ''; A.renderModal();
    const items = [];
    try {
      if (A.PROS && !(A.isSolo && A.isSolo()) && !(A.CFG && A.CFG.ctrSoloAdm)) (A.visPros ? A.visPros() : A.PROS).forEach(p => {
        if (!p || (p.blank && p.name === 'Profesional')) return;
        ((A.day && A.day(day)) || []).filter(a => a && a.pro === p.id && a.type !== 'block' && !SKIP[a.status]).forEach(a => { const pt = A.PAT && A.PAT(a.pid); items.push({ s: a.start, name: (pt && pt.name) || 'Paciente', phone: (pt && pt.phone) || '', pro: p.name || 'Profesional', w: a.what || '', k: day + '|o|' + a.id, own: a.id }); });
      });
      const d = A.cagNorm(await A.cagApi('ov_cag_list', { p_from: day, p_to: day })), nm = {};
      (d.dentists || []).forEach(x => { nm[x.m] = x.name || 'Odontólogo'; });
      ((d.days || {})[day] || []).forEach(r => { if (SKIP[r.s] || r.s === 'horario') return; items.push({ s: r.t, name: r.n || 'Paciente', phone: r.p || '', pro: nm[r.m] || 'Odontólogo', w: r.w || '', k: day + '|' + r.m + '|' + r.i, h: r.m, i: r.i, kk: r.k || '' }); });
      items.sort((x, y) => x.s - y.s || (x.pro < y.pro ? -1 : 1));
    } catch (e) { if (S.modal === m) m.err = 'No se pudo traer la agenda. Revisá la conexión.'; }
    if (S.modal === m && m.day === day) { m.items = items; A.renderModal(); }
  }
  A.acts.cagRem = () => { const d = A.add(A.today(), 1); S.modal = { type: 'cagRem', day: d, items: null, err: '' }; A.renderModal(); load(d); };
  A.acts.cagRemDay = el => { const m = S.modal; if (!m) return; const n = +el.getAttribute('data-n'); load(n === 0 ? A.today() : n === 9 ? A.add(A.today(), 1) : A.add(m.day, n)); };
  A.acts.cagRemGo = el => {
    const m = S.modal; if (!m || !m.items) return; const it = m.items.filter(x => x.k === el.getAttribute('data-k'))[0]; if (it) send(it, it.k, m.day);
  };
  const css = document.createElement('style'); css.id = 'ovApp202';
  css.textContent = '.cag-gw .blk.narrow .t .wab{display:inline-grid}.cag-gw .blk.cag-g .t{padding-right:26px}.cag-gw .blk.sz-xs .wab{width:17px;height:17px;padding:1px;margin-left:auto}.cag-gw .blk.sz-xs.cag-g .n{padding-right:26px}' +
    '.wab.notel,.wab.notel:hover{background:var(--surface-2);color:var(--ink-2);border:1px solid var(--line)}.cag-t .wab{grid-column:1 / -1;justify-self:end}' +
    '.cag-wabig{display:inline-flex;align-items:center;gap:8px}.cag-wabig svg{width:20px;height:20px;color:#25d366}.cag-wabig.notel svg,.cag-wabig.sent svg{color:var(--ink-2)}';
  document.body.appendChild(css);
  A.acts.cagRemCopy = () => {
    const m = S.modal; if (!m || !m.items) return;
    const t = A.fmtLong(m.day) + '\n' + m.items.map(x => A.mm(x.s) + ' · ' + x.name + ' · ' + x.pro + (x.phone ? ' · ' + x.phone : '')).join('\n');
    try { navigator.clipboard.writeText(t).then(() => A.toast('Lista copiada.'), () => A.toast('No se pudo copiar.')); } catch (e) { A.toast('No se pudo copiar.'); }
  };
  MF.cagRem = m => {
    const sent = sentMap(), L = m.items, tom = A.add(A.today(), 1);
    let b = '<div class="ag-head"><button class="btn" data-act="cagRemDay" data-n="-1" aria-label="Día anterior">‹</button><h2 class="ag-title" aria-live="polite">' + esc(A.fmtLong(m.day)) + '</h2><button class="btn" data-act="cagRemDay" data-n="1" aria-label="Día siguiente">›</button></div>' +
      '<div class="row-btns"><button class="btn small" data-act="cagRemDay" data-n="0" aria-pressed="' + (m.day === A.today()) + '">Hoy</button><button class="btn small" data-act="cagRemDay" data-n="9" aria-pressed="' + (m.day === tom) + '">Mañana</button></div>';
    if (m.err) return A.modalShell('Recordatorios por WhatsApp', b + '<p class="m-msg">' + esc(m.err) + '</p>', '<button class="btn" data-act="closeModal">Cerrar</button>', true);
    if (!L) return A.modalShell('Recordatorios por WhatsApp', b + '<p class="small-note">Buscando los turnos…</p>', '<button class="btn" data-act="closeModal">Cerrar</button>', true);
    const was = x => sent[x.k] || (!x.own && A.cagRemSent ? A.cagRemSent({ h: x.h, i: x.i, k: x.kk, n: x.name }, m.day) : null);
    const n = L && L.filter(was).length;
    b += L.length ? '<p class="small-note"><b>' + L.length + '</b> turno' + (L.length === 1 ? '' : 's') + ' · avisados ' + n + ' de ' + L.length + '</p><ul class="do-list wa">' + L.map(x => '<li><span class="mono">' + A.mm(x.s) + '</span> <span class="nm">' + esc(x.name) + '</span> <small>con ' + esc(x.pro) + (x.w ? ' · ' + esc(x.w) : '') + '</small> ' +
      (A.waLink && A.waLink(x.phone, 'x') ? '<button class="btn small' + (was(x) ? ' ghost' : ' primary') + '" data-act="cagRemGo" data-k="' + esc(x.k) + '">' + (was(x) ? 'Avisado ✓' + (was(x).who ? ' · ' + esc(was(x).who) : '') : 'Avisar por WhatsApp') + '</button>' : '<span class="chip warn">sin teléfono</span>') + '</li>').join('') + '</ul>' +
      '<p class="small-note">Se abre el chat con el mensaje escrito: solo tocás enviar. «Sin teléfono» = falta cargarlo en la ficha del paciente (o el odontólogo todavía no actualizó OdontoVoz).</p>'
      : '<p class="small-note">No hay turnos para avisar ese día.</p>';
    return A.modalShell('Recordatorios por WhatsApp', b, '<button class="btn" data-act="cagRemCopy">Copiar la lista</button><button class="btn primary" data-act="closeModal">Listo</button>', true);
  };
})();
