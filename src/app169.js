/* ===== 1.82: «Mis ingresos» (personal): lo cobrado en OdontoVoz + lo que te pagan otros lugares (sueldo fijo, porcentaje, etc.), por día, semana y mes. Se guarda solo en este equipo ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc, MF = A.modalFns, $ = q => document.querySelector(q);
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const KINDS = ['Sueldo fijo', 'Porcentaje', 'Otro'];
  const KEY = () => 'odontovoz.mis.' + ((A.ownerId && A.ownerId()) || 'local');
  let D = null;
  const load = () => {
    if (D) return D;
    try { D = JSON.parse(localStorage.getItem(KEY()) || 'null'); } catch (e) { D = null; }
    if (!D || typeof D !== 'object') D = {};
    D.src = Array.isArray(D.src) ? D.src : []; D.ent = Array.isArray(D.ent) ? D.ent : []; if (typeof D.mine !== 'number') D.mine = 100; if (D.useOv == null) D.useOv = true;
    return D;
  };
  const save = () => { try { localStorage.setItem(KEY(), JSON.stringify(D)); } catch (e) { A.toast('No se pudo guardar en este equipo.'); } };
  const money = n => A.money(Math.round(n || 0));
  const dateOf = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const allowed = () => !(A.memberNow && A.memberNow());   // solo la dueña/el dueño o un socio

  /* lo cobrado en el consultorio ese día (mi parte) */
  const ovDay = k => { const d = load(); if (!d.useOv || !A.dayControl) return 0; try { return (A.dayControl(k, null).cob || 0) * (d.mine / 100); } catch (e) { return 0; } };
  const entDay = k => load().ent.filter(e => e.date === k);

  function calc(ym) {
    const d = load(), y = +ym.slice(0, 4), mo = +ym.slice(5, 7) - 1, last = new Date(y, mo + 1, 0).getDate(), days = [];
    for (let i = 1; i <= last; i++) { const k = ym + '-' + String(i).padStart(2, '0'); days.push({ k, ov: ovDay(k), ot: entDay(k).reduce((s, e) => s + e.amt, 0) }); }
    const weeks = []; let cur = null;
    days.forEach(x => { const wd = (new Date(x.k + 'T12:00').getDay() + 6) % 7; if (!cur || wd === 0) { cur = { from: x.k, to: x.k, ov: 0, ot: 0 }; weeks.push(cur); } cur.to = x.k; cur.ov += x.ov; cur.ot += x.ot; });
    const bySrc = {}; d.ent.filter(e => e.date.slice(0, 7) === ym).forEach(e => { bySrc[e.src] = (bySrc[e.src] || 0) + e.amt; });
    const ov = days.reduce((s, x) => s + x.ov, 0), ot = days.reduce((s, x) => s + x.ot, 0);
    return { days, weeks, bySrc, ov, ot, tot: ov + ot };
  }
  const short = k => +k.slice(8) + '/' + +k.slice(5, 7);

  A.acts.misOpen = () => { S.modal = { type: 'misIng', m: A.today().slice(0, 7), more: false }; A.renderModal(); };
  A.acts.misMonth = el => { const m = S.modal, y = +m.m.slice(0, 4), mo = +m.m.slice(5, 7) - 1 + parseInt(el.getAttribute('data-d'), 10), dt = new Date(y, mo, 1); m.m = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0'); A.renderModal(); };
  A.acts.misMore = () => { S.modal.more = !S.modal.more; A.renderModal(); };

  MF.misIng = m => {
    const d = load(), c = calc(m.m), t = A.today(), tm = t.slice(0, 7), y = +m.m.slice(0, 4), mo = +m.m.slice(5, 7) - 1;
    const hoy = ovDay(t) + entDay(t).reduce((s, e) => s + e.amt, 0);
    const wk = (() => { const wd = (new Date(t + 'T12:00').getDay() + 6) % 7; let s = 0; for (let i = 0; i <= wd; i++) { const k = A.add(t, -i); s += ovDay(k) + entDay(k).reduce((z, e) => z + e.amt, 0); } return s; })();
    let b = '<p class="hint">Solo lo ves vos y queda guardado <b>en este equipo</b> (no se sincroniza ni lo ve tu equipo de trabajo).</p>';
    b += '<div class="emp-kpis"><div><span>Hoy</span><b>' + money(hoy) + '</b></div><div><span>Esta semana</span><b>' + money(wk) + '</b></div><div><span>' + MES[+tm.slice(5, 7) - 1] + '</span><b>' + money(calc(tm).tot) + '</b></div></div>';
    b += '<div class="row-btns" style="justify-content:space-between;align-items:center;margin:10px 0 4px"><button class="btn small" data-act="misMonth" data-d="-1" aria-label="Mes anterior">‹</button><b>' + MES[mo] + ' ' + y + '</b><button class="btn small" data-act="misMonth" data-d="1" aria-label="Mes siguiente">›</button></div>';
    b += '<div class="block"><div class="hint">Ingreso total del mes</div><div style="font-size:28px;font-weight:800">' + money(c.tot) + '</div>' +
      '<div class="mis-row"><span>Consultorio en OdontoVoz' + (d.mine !== 100 ? ' (' + d.mine + '% mío)' : '') + '</span><b>' + (d.useOv ? money(c.ov) : 'no se cuenta') + '</b></div>' +
      Object.keys(c.bySrc).sort((a, z) => c.bySrc[z] - c.bySrc[a]).map(n => { const s = d.src.filter(x => x.name === n)[0]; return '<div class="mis-row"><span>' + esc(n) + (s ? ' <small class="muted">· ' + esc(s.kind) + '</small>' : '') + '</span><b>' + money(c.bySrc[n]) + '</b></div>'; }).join('') + '</div>';
    b += '<div class="block"><h3>Por semana</h3>' + c.weeks.map(w => '<div class="mis-row"><span>' + short(w.from) + ' al ' + short(w.to) + '</span><b>' + money(w.ov + w.ot) + '</b></div>').join('') + '</div>';
    /* cargar un ingreso de otro lugar */
    b += '<div class="block"><h3>Sumar un ingreso de otro lugar</h3><div class="row2"><div class="field"><label for="misSrc">¿Quién te pagó?</label><input id="misSrc" list="misSrcL" autocomplete="off" placeholder="Ej: Clínica White"><datalist id="misSrcL">' + d.src.map(s => '<option value="' + esc(s.name) + '">').join('') + '</datalist></div>' +
      '<div class="field"><label for="misKind">Tipo</label><select id="misKind">' + KINDS.map(k => '<option>' + k + '</option>').join('') + '</select></div></div>' +
      '<div class="row2"><div class="field"><label for="misAmt">Monto</label><input id="misAmt" inputmode="decimal" placeholder="0"></div><div class="field"><label for="misDate">Fecha</label><input type="date" id="misDate" value="' + (m.m === tm ? t : m.m + '-01') + '"></div></div>' +
      '<div class="field"><label for="misNote">Nota (opcional)</label><input id="misNote" placeholder="Ej: sueldo de diciembre"></div><div id="misMsg" class="hint"></div><button class="btn primary" data-act="misAdd">Sumar</button></div>';
    const list = d.ent.filter(e => e.date.slice(0, 7) === m.m).sort((a, z) => z.date.localeCompare(a.date));
    b += '<div class="block"><h3>Ingresos cargados este mes</h3>' + (list.length ? list.map(e => '<div class="mis-row"><span>' + short(e.date) + ' · ' + esc(e.src) + (e.note ? ' <small class="muted">· ' + esc(e.note) + '</small>' : '') + '</span><span><b>' + money(e.amt) + '</b> <button class="btn small ghost" data-act="misDel" data-id="' + esc(e.id) + '" aria-label="Borrar">✕</button></span></div>').join('') : '<div class="empty" style="padding:6px 0">Todavía no cargaste nada este mes.</div>') + '</div>';
    b += '<button class="btn small ghost" data-act="misMore">' + (m.more ? 'Ocultar opciones' : 'Opciones y copia de seguridad') + '</button>';
    if (m.more) b += '<div class="block"><label class="chk"><input type="checkbox" data-chg="misUseOv"' + (d.useOv ? ' checked' : '') + '> Sumar lo cobrado en el consultorio de OdontoVoz</label>' +
      '<div class="field"><label for="misMine">Mi parte de lo cobrado en OdontoVoz (%)</label><input id="misMine" data-chg="misMine" inputmode="numeric" value="' + d.mine + '"></div>' +
      '<div class="row-btns"><button class="btn small" data-act="misExport">Bajar copia</button><label class="btn small" style="cursor:pointer">Cargar copia<input type="file" accept=".json" data-chg="misImport" hidden></label></div>' +
      '<p class="hint">Como queda solo en este equipo, bajá una copia de vez en cuando. Para verlo en otro equipo, bajá la copia y cargala allá.</p></div>';
    return A.modalShell('Mis ingresos', b, '<button class="btn" data-act="closeModal">Cerrar</button>');
  };
  A.acts.misAdd = () => {
    const d = load(), name = ($('#misSrc').value || '').trim(), amt = A.parseMoney ? A.parseMoney($('#misAmt').value) : parseFloat(String($('#misAmt').value).replace(',', '.')), date = $('#misDate').value, msg = $('#misMsg');
    if (!name) { msg.className = 'hint bad'; msg.textContent = 'Poné quién te pagó.'; return; }
    if (!(amt > 0)) { msg.className = 'hint bad'; msg.textContent = 'Poné el monto.'; return; }
    if (!date) { msg.className = 'hint bad'; msg.textContent = 'Poné la fecha.'; return; }
    if (!d.src.some(s => s.name === name)) d.src.push({ name, kind: $('#misKind').value });
    d.ent.push({ id: A.uid(), date, src: name, amt, note: ($('#misNote').value || '').trim() });
    save(); S.modal.m = date.slice(0, 7); A.renderModal(); A.toast('Sumado: ' + name + ' · ' + money(amt));
  };
  A.acts.misDel = el => { const d = load(); d.ent = d.ent.filter(e => e.id !== el.getAttribute('data-id')); save(); A.renderModal(); };
  A.chg.misUseOv = el => { load().useOv = !!el.checked; save(); A.renderModal(); };
  A.chg.misMine = el => { const v = parseFloat(String(el.value).replace(',', '.')); load().mine = v >= 0 && v <= 100 ? v : 100; save(); A.renderModal(); };
  A.acts.misExport = () => {
    const blob = new Blob([JSON.stringify(load())], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'mis-ingresos-' + A.today() + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  A.chg.misImport = el => {
    const f = el.files && el.files[0]; if (!f) return;
    f.text().then(t => { const j = JSON.parse(t); if (!j || !Array.isArray(j.ent)) throw 0; D = null; try { localStorage.setItem(KEY(), JSON.stringify(j)); } catch (e) { /* nada */ } load(); A.renderModal(); A.toast('Copia cargada.'); }).catch(() => A.toast('Ese archivo no es una copia de «Mis ingresos».'));
  };

  /* entrada en el menú (solo dueño/socio) */
  function menu() {
    const nav = $('#gearMenu .dr-nav'); if (!nav) return; const ex = $('#drMis');
    if (!allowed()) { if (ex) ex.remove(); return; }
    if (!ex) nav.insertAdjacentHTML('afterbegin', '<button class="dnav" id="drMis" data-act="misOpen"><span class="t">Mis ingresos<small>Todo lo que ganás, en un solo lugar</small></span></button>');
  }
  const gearPrev = A.acts.gear;
  if (gearPrev) A.acts.gear = function () { const r = gearPrev.apply(this, arguments); try { menu(); } catch (e) { /* nada */ } return r; };
  const arPrev = A.afterRefresh; A.afterRefresh = function () { const r = arPrev ? arPrev.apply(this, arguments) : undefined; try { menu(); } catch (e) { /* nada */ } return r; };
  const css = document.createElement('style'); css.id = 'ovApp169';
  css.textContent = '.mis-row{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px solid var(--line)} .mis-row:first-of-type{border-top:0}';
  document.body.appendChild(css); setTimeout(menu, 1500);
})();
