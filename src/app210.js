/* ===== 1.155: avisar por WhatsApp cuando se mueve un turno, y cambiar los mensajes desde donde se usan ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, esc = A.esc;
  if (!MF || !A.waTplReg) return;
  const $ = q => document.querySelector(q);

  A.waTplReg('mov', {
    name: 'Aviso de cambio de turno', hint: 'Se ofrece cuando movés un turno, en la agenda o en Centro en red.',
    def: 'Hola {nombre}, te avisamos que cambiamos tu turno: era el {fechaAnterior} a las {horaAnterior} y pasa al {fecha} a las {hora} con {profesional} en {centro}.\nRespondé 1 para confirmar o 2 si no podés.',
    vars: [['nombre', 'nombre del paciente'], ['fechaAnterior', 'día que tenía'], ['horaAnterior', 'hora que tenía'], ['fecha', 'día nuevo'], ['hora', 'hora nueva'], ['profesional', 'profesional'], ['centro', 'nombre del consultorio']],
    sample: { nombre: 'Lucía', fechaAnterior: 'jueves 12 de noviembre', horaAnterior: '17:00', fecha: 'viernes 13 de noviembre', hora: '10:30', profesional: 'Dra. Vega', centro: 'Tu consultorio' }
  });
  const first = n => String(n || '').trim().split(/\s+/)[0] || '';
  const msgOf = x => A.waTpl('mov', { nombre: x.first || first(x.name), fechaAnterior: A.fmtLong(x.from.d), horaAnterior: A.mm(x.from.s), fecha: A.fmtLong(x.to.d), hora: A.mm(x.to.s), profesional: x.pro || '', centro: x.center || A.CLINIC || '' });
  const open = url => { if (A.waOpen) A.waOpen(url); else window.open(url, '_blank', 'noopener'); };

  /* ---------- turnos propios ---------- */
  const own = id => {
    const a = A.apptById(id); if (!a || !a.pid || !a.mov || a.status === 'cancelado') return null;
    if (a.mov.d === a.date && a.mov.s === a.start) return null;
    const p = A.PAT(a.pid) || {};
    return { own: a.id, name: p.name || 'Paciente', first: first(p.first || p.name), phone: p.phone || '', from: { d: a.mov.d, s: a.mov.s }, to: { d: a.date, s: a.start }, pro: (A.PRO(a.pro) || {}).name || '' };
  };

  /* ---------- el cartel después de mover ---------- */
  let cur = null, tm = 0, lastY = 0, up = false;
  /* si el turno se soltó en la mitad de abajo, el cartel va arriba: no tiene que taparlo (se suele acomodar dos veces) */
  document.addEventListener('pointerup', e => { if (!(e.target.closest && e.target.closest('#movAv'))) lastY = e.clientY; }, true);
  const hide = () => { cur = null; clearTimeout(tm); const e = $('#movAv'); if (e) e.remove(); };
  const paint = () => {
    let e = $('#movAv'); if (!cur) { if (e) e.remove(); return; }
    if (!e) { e = document.createElement('div'); e.id = 'movAv'; e.setAttribute('role', 'status'); document.body.appendChild(e); }
    const tel = !!A.waLink(cur.phone, 'x'), same = cur.from.d === cur.to.d;
    e.classList.toggle('up', up);
    e.innerHTML = '<div class="mva-t"><b>Cambiaste el turno de ' + esc(cur.name) + '</b><span>' + esc((same ? '' : A.fmtShort(cur.from.d) + ' ') + A.mm(cur.from.s)) + ' → ' + esc(A.fmtShort(cur.to.d) + ' ' + A.mm(cur.to.s)) + (tel ? '' : ' · sin celular cargado') + '</span></div>' +
      '<button class="x" data-act="movNo" aria-label="Cerrar sin avisar">✕</button><div class="mva-b">' + (tel ? '<button class="btn small primary" data-act="movWa">Avisar por WhatsApp</button>' : '') +
      (A.waTplCan && A.waTplCan() ? '<button class="btn small ghost" data-act="waTplOpen" data-k="mov">✎ Cambiar el mensaje</button>' : '') + '</div>';
  };
  A.movOffer = x => { if (!x || !x.to || x.to.d < A.today()) return; cur = x; up = lastY > window.innerHeight / 2; paint(); clearTimeout(tm); tm = setTimeout(hide, 90000); };
  const send = x => {
    const url = A.waLink(x.phone, msgOf(x));
    if (!url) { A.toast(x.name + ' no tiene un celular cargado. Cargalo en su ficha (con código de área).', null, 5000); return; }
    open(url);
    if (x.own) { const a = A.apptById(x.own); if (a) A.mutate([a.date], () => { delete a.mov; if (a.rem !== 'confirmo') a.rem = 'enviado'; }, 'Aviso de cambio enviado a ' + x.name + '.'); if (A.refresh) A.refresh(); }
  };
  A.acts.movNo = () => hide();
  A.acts.movWa = () => {
    let x = cur; if (!x) return;
    if (x.own) { x = own(x.own); if (!x) { hide(); A.toast('El turno volvió a su horario: no hace falta avisar.'); return; } }
    hide(); send(x);
  };
  /* desde la ventanita del turno, mientras no se haya avisado */
  A.acts.movWaAppt = el => { const x = own(el.getAttribute('data-id')); const p = $('#tpop'), sc = $('#tpopScrim'); if (p) p.remove(); if (sc) sc.remove(); if (x) { if (cur && cur.own === x.own) hide(); send(x); } };

  /* todo cambio de horario de un turno propio pasa por A.mutate (arrastrar, reprogramar, modificar, cortar y pegar, por voz) */
  const mutPrev = A.mutate;
  A.mutate = (keys, fn, msg) => {
    const before = {}, days = (keys || []).filter((k, i) => keys.indexOf(k) === i);   /* al mover en el mismo día llega repetido */
    days.forEach(k => (A.day(k) || []).forEach(a => { if (a.pid && a.type !== 'block') before[a.id] = { d: a.date, s: a.start, pid: a.pid }; }));
    const r = mutPrev(keys, fn, msg);
    try {
      if (A.regAs) return r;   /* lo está aplicando el pedido del centro: avisa quien lo movió */
      let id = null;
      days.forEach(k => (A.day(k) || []).forEach(a => {
        const b = before[a.id]; if (!b || b.pid !== a.pid || (a.date === b.d && a.start === b.s)) return;
        if (!a.mov) a.mov = { d: b.d, s: b.s };
        if (a.mov.d === a.date && a.mov.s === a.start) delete a.mov; else id = a.id;
        A.S.dirtyDays[k] = 1;
      }));
      if (Object.keys(before).length) { if (id) { A.save(); const x = own(id); if (x) A.movOffer(x); } else if (cur && cur.own && !own(cur.own)) hide(); }
    } catch (e) { /* el turno ya quedó movido */ }
    return r;
  };
  /* si se deshace el cambio, el cartel se va */
  const arPrev = A.afterRefresh;
  A.afterRefresh = function () { const r = arPrev ? arPrev.apply(this, arguments) : undefined; try { if (cur && cur.own) { const x = own(cur.own); if (!x) hide(); else if (x.to.d !== cur.to.d || x.to.s !== cur.to.s) { cur = x; paint(); } } } catch (e) { /* nada */ } return r; };

  /* la ventanita del turno: avisar el cambio pendiente y cambiar el texto */
  const fixPop = () => {
    const p = $('#tpop'); if (!p || p.querySelector('.tp-mov')) return;
    const b = p.querySelector('[data-act="tpEdit"]'), id = b && b.getAttribute('data-id'), row = p.querySelector('.tp-row'); if (!id || !row) return;
    const x = own(id), can = A.waTplCan && A.waTplCan(), tel = !!p.querySelector('.tp-tel[data-act="apRem"]');
    if (!x && !(can && tel)) return;
    const d = document.createElement('div'); d.className = 'tp-mov';
    d.innerHTML = (x ? '<button class="btn small primary" data-act="movWaAppt" data-id="' + esc(id) + '">Avisar el cambio de turno</button>' : '') + (can ? '<button class="lnk" data-act="waTplOpen" data-k="' + (x ? 'mov' : 'rem') + '">✎ Cambiar el mensaje</button>' : '');
    row.insertAdjacentElement('afterend', d);
  };
  new MutationObserver(muts => { if (muts.some(m => m.addedNodes.length)) fixPop(); }).observe(document.body, { childList: true });
  const tplPrev = A.acts.waTplOpen;
  A.acts.waTplOpen = el => { const p = $('#tpop'), sc = $('#tpopScrim'); if (p) p.remove(); if (sc) sc.remove(); return tplPrev(el); };

  /* la ficha lateral del turno (se abre tocando el nombre): los mismos dos botones en su bloque de WhatsApp */
  const fixPanel = () => {
    const p = S.panel; if (!p || p.type !== 'appt') return;
    const pv = $('#panelHost .wa-preview'), blk = pv && pv.parentNode, row = blk && blk.querySelector('.row-btns'); if (!row || blk.querySelector('[data-act="waTplOpen"]')) return;
    const x = own(p.id), can = A.waTplCan && A.waTplCan();
    if (can) row.insertAdjacentHTML('beforeend', '<button class="btn small ghost" data-act="waTplOpen" data-k="rem">✎ Cambiar el mensaje</button>');
    if (x) blk.insertAdjacentHTML('beforebegin', '<div class="block tp-mov-blk"><h3>Cambiaste el horario</h3><div class="row-btns"><button class="btn small primary" data-act="movWaAppt" data-id="' + esc(p.id) + '">Avisar el cambio de turno</button>' + (can ? '<button class="btn small ghost" data-act="waTplOpen" data-k="mov">✎ Cambiar el mensaje</button>' : '') + '</div></div>');
  };
  const rpPrev = A.renderPanel;
  A.renderPanel = function () { const r = rpPrev.apply(this, arguments); const go = () => { try { fixPanel(); } catch (e) { /* nada */ } }; go(); requestAnimationFrame(go); return r; };
  const donePrev = A.acts.wtDone;
  A.acts.wtDone = el => { donePrev(el); if (S.panel) A.renderPanel(); };

  /* Centro en red: en «Recordatorios por WhatsApp», cambiar el texto ahí mismo */
  const remPrev = MF.cagRem;
  if (remPrev) MF.cagRem = function () {
    const h = remPrev.apply(this, arguments); if (typeof h !== 'string' || !(A.waTplCan && A.waTplCan())) return h;
    return h.replace('<button class="btn" data-act="cagRemCopy">', '<button class="btn ghost" data-act="waTplOpen" data-k="rem">✎ Cambiar el mensaje</button><button class="btn" data-act="cagRemCopy">');
  };

  const css = document.createElement('style'); css.id = 'ovApp210';
  css.textContent = '#movAv{position:fixed;left:50%;translate:-50% 0;bottom:calc(84px + env(safe-area-inset-bottom));z-index:78;display:grid;grid-template-columns:1fr auto;gap:6px 10px;width:min(430px,calc(100vw - 20px));padding:12px 14px;background:var(--surface);color:var(--ink);border:1px solid var(--accent);border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.28)}' +
    '#movAv.up{bottom:auto;top:calc(72px + env(safe-area-inset-top))}@media (max-width:700px){#movAv.up{top:calc(150px + env(safe-area-inset-top))}}' +
    '#movAv .mva-t{display:flex;flex-direction:column;gap:2px;min-width:0}#movAv .mva-t span{font-size:.88rem;color:var(--ink-2)}#movAv .x{align-self:start;background:none;border:0;color:var(--ink-2);font:inherit;cursor:pointer;padding:2px 6px}#movAv .mva-b{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px}' +
    '.tp-mov{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.tp-mov .lnk{font-size:.86rem}';
  document.head.appendChild(css);
})();
