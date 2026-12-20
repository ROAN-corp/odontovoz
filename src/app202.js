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
    return 'Hola ' + first(it.name) + ', te recordamos tu turno del ' + A.fmtLong(day) + ' a las ' + A.mm(it.s) + ' con ' + it.pro + (cname() ? ' en ' + cname() : '') + '.\nRespondé 1 para confirmar o 2 para cancelar.';
  };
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
      ((d.days || {})[day] || []).forEach(r => { if (SKIP[r.s] || r.s === 'horario') return; items.push({ s: r.t, name: r.n || 'Paciente', phone: r.p || '', pro: nm[r.m] || 'Odontólogo', w: r.w || '', k: day + '|' + r.m + '|' + r.i }); });
      items.sort((x, y) => x.s - y.s || (x.pro < y.pro ? -1 : 1));
    } catch (e) { if (S.modal === m) m.err = 'No se pudo traer la agenda. Revisá la conexión.'; }
    if (S.modal === m && m.day === day) { m.items = items; A.renderModal(); }
  }
  A.acts.cagRem = () => { const d = A.add(A.today(), 1); S.modal = { type: 'cagRem', day: d, items: null, err: '' }; A.renderModal(); load(d); };
  A.acts.cagRemDay = el => { const m = S.modal; if (!m) return; const n = +el.getAttribute('data-n'); load(n === 0 ? A.today() : n === 9 ? A.add(A.today(), 1) : A.add(m.day, n)); };
  A.acts.cagRemGo = el => {
    const m = S.modal; if (!m || !m.items) return; const it = m.items.filter(x => x.k === el.getAttribute('data-k'))[0]; if (!it) return;
    const url = A.waLink ? A.waLink(it.phone, msg(it, m.day)) : '';
    if (!url) { A.toast(it.name + ' no tiene un teléfono válido en su ficha.'); return; }
    if (A.waOpen) A.waOpen(url); else window.open(url, '_blank', 'noopener');
    markSent(it.k); setTimeout(() => { if (S.modal === m) A.renderModal(); }, 300);
  };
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
    const n = L.filter(x => sent[x.k]).length;
    b += L.length ? '<p class="small-note"><b>' + L.length + '</b> turno' + (L.length === 1 ? '' : 's') + ' · avisados ' + n + ' de ' + L.length + '</p><ul class="do-list wa">' + L.map(x => '<li><span class="mono">' + A.mm(x.s) + '</span> <span class="nm">' + esc(x.name) + '</span> <small>con ' + esc(x.pro) + (x.w ? ' · ' + esc(x.w) : '') + '</small> ' +
      (A.waLink && A.waLink(x.phone, 'x') ? '<button class="btn small' + (sent[x.k] ? ' ghost' : ' primary') + '" data-act="cagRemGo" data-k="' + esc(x.k) + '">' + (sent[x.k] ? 'Avisado ✓' : 'Avisar por WhatsApp') + '</button>' : '<span class="chip warn">sin teléfono</span>') + '</li>').join('') + '</ul>' +
      '<p class="small-note">Se abre el chat con el mensaje escrito: solo tocás enviar. «Sin teléfono» = falta cargarlo en la ficha del paciente (o el odontólogo todavía no actualizó OdontoVoz).</p>'
      : '<p class="small-note">No hay turnos para avisar ese día.</p>';
    return A.modalShell('Recordatorios por WhatsApp', b, '<button class="btn" data-act="cagRemCopy">Copiar la lista</button><button class="btn primary" data-act="closeModal">Listo</button>', true);
  };
})();
