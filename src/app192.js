/* ===== 1.107: SalaVoz · imprimir solo los datos sobre la ficha FORN preimpresa (la ficha de papel va en la impresora) ===== */
(function () {
  'use strict';
  const A = window.App; if (!A || !A.salaFicha) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clean = s => String(s == null ? '' : s).replace(/[−–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...');
  const CF = () => { const c = ((A.CFG = A.CFG || {}).sala = (A.CFG.sala || {})); return c; };
  const save = () => { try { A.saveNow ? A.saveNow() : A.save && A.save(); } catch (e) { /* nada */ } };
  /* campos: x, y (mm, línea base) en A4 apaisado; a = alineación */
  const F = {
    nombre: { x: 91, y: 44.6, w: 84 }, domicilio: { x: 34, y: 52.8, w: 110 }, localidad: { x: 183, y: 52.8, w: 60 }, tel: { x: 251, y: 52.8, w: 40 },
    dni: { x: 31, y: 61.4, w: 40 }, dia: { x: 141, y: 61.4, a: 'c' }, mes: { x: 149.4, y: 61.4, a: 'c' }, anio: { x: 157.5, y: 61.4, a: 'c' }, edad: { x: 177, y: 61.4, w: 14 }, os: { x: 221, y: 61.4, w: 70 },
    odon: { x: 207, y: 75.5, w: 80 }, mat: { x: 254, y: 87.4, w: 32 }, lugar: { x: 239, y: 98.6, w: 48 }
  };
  const BOX = { x: 198.6, y: 43.8, n: 15, w: 6.1 };
  const off = () => { const o = CF().frnOff || {}; return { x: +o.x || 0, y: +o.y || 0 }; };
  const ageOf = b => { if (!/^\d{4}-\d{2}-\d{2}$/.test(b || '')) return ''; const t = A.today(); let a = +t.slice(0, 4) - +b.slice(0, 4); if (t.slice(5) < b.slice(5)) a--; return a >= 0 ? a : ''; };
  A.frnOverData = (a) => {
    const p = A.PAT(a.pid) || {}, pr = (A.PRO && A.PRO(a.pro)) || {}, b = /^\d{4}-\d{2}-\d{2}$/.test(p.birth || '') ? p.birth : '';
    return {
      nombre: ((p.last || '') + (p.first ? ', ' + p.first : '')).toUpperCase() || String(p.name || '').toUpperCase(), domicilio: p.addr || '', localidad: p.loc || '', tel: p.phone || '', dni: p.dni || '',
      dia: b ? b.slice(8) : '', mes: b ? b.slice(5, 7) : '', anio: b ? b.slice(2, 4) : '', edad: String(ageOf(b) !== '' ? ageOf(b) : (p.age && +p.age !== 30 ? p.age : '')),   /* 30 es el relleno cuando no se cargó */
      os: (/part/i.test(p.cov || '') ? '' : (p.cov || '')),
      afil: String(p.afil || p.afiliado || '').replace(/\s+/g, ''), odon: String(pr.name || '').toUpperCase(), mat: (A.matRN ? A.matRN(pr) : pr.mat) || '', lugar: String((A.CFG && A.CFG.addr) || '').split(',').pop().trim().toUpperCase()
    };
  };
  A.frnOverPdf = (v, opt) => {
    const J = window.jspdf && window.jspdf.jsPDF; if (!J) return null;
    const more = opt && opt.doc, d = more || new J({ unit: 'mm', format: 'a4', orientation: 'landscape' }), o = off(); if (more) d.addPage('a4', 'landscape'); d.setTextColor(0, 0, 0); d.setFont('helvetica', 'normal');
    const put = (k, t) => { const f = F[k]; t = clean(t); if (!t) return; let s = 10; d.setFontSize(s); if (f.w) { while (s > 6 && d.getTextWidth(t) > f.w) { s -= 0.5; d.setFontSize(s); } } d.text(t, f.x + o.x, f.y + o.y, f.a === 'c' ? { align: 'center' } : undefined); };
    Object.keys(F).forEach(k => put(k, v[k]));
    d.setFontSize(10); String(v.afil || '').slice(0, BOX.n).split('').forEach((c, i) => d.text(c, BOX.x + i * BOX.w + BOX.w / 2 + o.x, BOX.y + o.y, { align: 'center' }));
    if (opt && opt.test) { d.setDrawColor(200, 0, 0); d.setLineWidth(0.1); d.setFontSize(5); d.setTextColor(200, 0, 0); for (let x = 0; x <= 297; x += 10) { d.line(x, 0, x, 210); d.text(String(x), x + 0.5, 3); } for (let y = 0; y <= 210; y += 10) { d.line(0, y, 297, y); d.text(String(y), 0.5, y - 0.5); } }
    return d;
  };
  const printD = (d, name) => {
    /* en la app, el celular y la tablet no se puede imprimir desde un marco escondido: se abre el menú para compartir o el PDF se descarga */
    if ((window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) || /Android|iPhone|iPad/i.test(navigator.userAgent || '')) {
      Promise.resolve(A.saveFile(name, d.output('blob'))).then(ok => { if (ok && A.toast) A.toast('Para imprimir: elegí la impresora en el menú, o abrí el PDF y tocá «Imprimir».'); });
      return;
    }
    try {
      const url = URL.createObjectURL(d.output('blob')), f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0'; f.src = url; document.body.appendChild(f);
      f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { window.open(url, '_blank'); } setTimeout(() => { try { f.remove(); URL.revokeObjectURL(url); } catch (e) { /* nada */ } }, 60000); };
    } catch (e) { d.save(name); }
  };
  A.salaFichaForn = (id, opt) => {
    const a = A.apptById(id); if (!a || !A.PAT(a.pid)) return null;
    const d = A.frnOverPdf(A.frnOverData(a)); if (!d) { A.toast && A.toast('No se pudo preparar la ficha (falta cargar el generador de PDF).'); return null; }
    if (opt && opt.print) printD(d, 'datos-ficha-forn.pdf'); else d.save('datos-ficha-forn.pdf'); return d;
  };
  A.acts.salaFichaForn = el => { A.salaFichaForn(el.getAttribute('data-id'), { print: true }); };
  A.acts.frnOverTest = () => { const d = A.frnOverPdf(A.frnOverData({ pid: ((A.PATS || [])[0] || {}).id, pro: (((A.PROS || [])[0]) || {}).id }), { test: true }); if (d) printD(d, 'prueba-ficha-forn.pdf'); };
  A.chg.frnOver = el => {
    const k = el.getAttribute('data-k'), c = CF();
    if (k === 'mode') c.frnMode = el.value === 'datos' ? 'datos' : '';
    else if (k === 'totem') c.frnTotem = !!el.checked;
    else { c.frnOff = c.frnOff || {}; c.frnOff[k] = Math.max(-30, Math.min(30, parseFloat(String(el.value).replace(',', '.')) || 0)); }
    save(); if (A.salaShare) A.salaShare(); if (A.salaSync) A.salaSync(true);   /* el tótem toma el cambio solo */
    if (k === 'totem' && A.toast) A.toast(c.frnTotem ? 'El tótem va a mostrar «Imprimir mi ficha de hoy» en un par de minutos.' : 'Se saca el botón de la ficha del tótem.');
  };
  /* ---------- 1.152: fichas del día. La recepción del centro no tiene esos turnos en su agenda: los arma el servidor. ---------- */
  A.frnFromServer = v => {
    const b = /^\d{4}-\d{2}-\d{2}$/.test(v.birth || '') ? v.birth : '', last = String(v.last || ''), first = String(v.first || '');
    return {
      nombre: (last + (first ? ', ' + first : '')).toUpperCase() || String(v.name || '').toUpperCase(), domicilio: v.addr || '', localidad: v.loc || '', tel: v.tel || '', dni: v.dni || '',
      dia: b ? b.slice(8) : '', mes: b ? b.slice(5, 7) : '', anio: b ? b.slice(2, 4) : '', edad: String(ageOf(b) !== '' ? ageOf(b) : (v.age && +v.age !== 30 ? v.age : '')),
      os: (/part/i.test(v.cov || '') ? '' : (v.cov || '')), afil: String(v.afil || '').replace(/\s+/g, ''), odon: String(v.odon || '').toUpperCase(), mat: v.mat || '', lugar: String(v.lugar || '').split(',').pop().trim().toUpperCase()
    };
  };
  let day = null;                                           /* null = lista cerrada */
  const mm = n => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
  const local = () => { const me = !(A.isBoss && A.isBoss()) && A.myProId && A.myProId(); return (A.day(A.today()) || []).filter(a => a && a.type !== 'block' && ['pendiente', 'confirmado', 'llego', 'en-atencion'].indexOf(a.status) >= 0 && (!me || a.pro === me) && A.PAT(a.pid))
    .map(a => ({ k: a.id, start: a.start, pro: ((A.PRO && A.PRO(a.pro)) || {}).name || '', v: A.frnOverData(a) })); };
  const allToday = async () => {
    let msg = '', srv = [];
    try { const r = await A.cloud.api('/rest/v1/rpc/ov_sala_fichas', { method: 'POST', body: {} }); if (r && r.ok) srv = r.items || []; }
    catch (e) { msg = e && e.status === 404 ? 'Falta correr el SQL nuevo (sala-fichas) para ver los turnos de los odontólogos.' : 'No hay conexión: solo aparecen los turnos de este equipo.'; }
    const list = local();
    srv.forEach(x => { const v = A.frnFromServer(x.v || {}); if (!list.some(o => o.start === x.start && v.dni && o.v.dni === v.dni)) list.push({ k: x.k, start: x.start, pro: x.pro || '', v }); });
    return { list: list.sort((a, b) => a.start - b.start), msg };
  };
  const printList = (l, name) => {
    let d = null; for (const x of l) { d = A.frnOverPdf(x.v, d ? { doc: d } : undefined); if (!d) break; }
    if (!d) { A.toast('No se pudo preparar la ficha (falta cargar el generador de PDF).'); return null; }
    printD(d, name); return d;
  };
  A.salaFichasHTML = () => {
    if (!day) return '';
    if (day.busy) return '<p class="small-note">Buscando los turnos de hoy…</p>';
    const rows = day.list.map(x => {
      const v = x.v, miss = [!v.dni && 'DNI', v.os && !v.afil && 'N° de afiliado', !v.dia && 'nacimiento'].filter(Boolean);
      return '<li class="sl-row"><div class="sl-who"><b>' + esc(v.nombre || 'Paciente') + '</b><span>Turno ' + mm(x.start || 0) + ' · ' + esc(x.pro) + (v.os ? ' · ' + esc(v.os) : '') + (miss.length ? ' · falta ' + esc(miss.join(', ')) : '') + '</span></div><div class="sl-b"><button class="btn small" data-act="salaFichaK" data-k="' + esc(x.k) + '">Imprimir</button></div></li>';
    }).join('');
    return '<p class="sl-lbl">Fichas FORN de hoy (' + day.list.length + ')</p>' + (day.msg ? '<p class="m-msg">' + esc(day.msg) + '</p>' : '') +
      (rows ? '<ul class="sl-ul">' + rows + '</ul><div class="row-btns"><button class="btn small primary" data-act="salaFichaTodas">Imprimir todas</button><button class="btn small" data-act="salaFichaCerrar">Cerrar lista</button></div>' : '<p class="small-note">No hay turnos para hoy en el centro.</p>');
  };
  const paint = () => { const h = document.getElementById('salaFichas'); if (h) h.innerHTML = A.salaFichasHTML(); };
  A.salaFichasLoad = async () => { day = { list: [], busy: true }; paint(); const r = await allToday(); if (day) { day = r; paint(); } return r; };
  A.acts.salaFichaK = async el => {
    const k = el.getAttribute('data-k'); let x = day && !day.busy && day.list.find(o => o.k === k);
    if (!x) x = (await allToday()).list.find(o => o.k === k);
    if (!x) { A.toast('No encontré los datos de ese turno. Probá desde «Fichas FORN de hoy».'); return; }
    printList([x], 'datos-ficha-forn.pdf');
  };
  A.acts.salaFichaTodas = () => { if (day && day.list.length) printList(day.list, 'fichas-forn-hoy.pdf'); };
  A.acts.salaFichaCerrar = () => { day = null; paint(); };
  const prevHoy = A.acts.salaFichasHoy, prevOpen = A.acts.salaOpen;
  A.acts.salaOpen = el => { day = null; return prevOpen && prevOpen(el); };
  A.acts.salaFichasHoy = el => {
    if (A.salaDesk && A.salaDesk()) return A.salaFichasLoad();
    if (CF().frnMode === 'datos') { const l = local(); if (!l.length) { A.toast('No hay turnos para imprimir.'); return; } printList(l, 'fichas-forn-hoy.pdf'); return; }
    return prevHoy(el);
  };
  /* al llegar: si está elegido, imprime los datos sobre la ficha FORN en lugar de la ficha de atención */
  const prev = A.salaFicha;
  A.salaFicha = function (id, opt) { if (opt && opt.print && CF().autoPrint && CF().frnMode === 'datos' && opt.auto !== false && !opt.manual) { return A.salaFichaForn(id, { print: true }); } return prev.apply(this, arguments); };
  A.acts.salaFicha = el => { A.salaFicha(el.getAttribute('data-id'), { print: true, manual: true }); };
  /* ajustes en la ventana de SalaVoz y botón por paciente */
  const injected = () => {
    const m = document.querySelector('.sl-cfg'); if (m && !m.querySelector('#frnOverBox')) {
      const o = off(), c = CF(), n = (k, l) => '<label>' + l + ' <input type="number" step="0.5" style="width:5.5em" data-chg="frnOver" data-k="' + k + '" value="' + o[k] + '"></label>';
      const h = document.createElement('div'); h.id = 'frnOverBox'; h.className = 'field';
      h.innerHTML = '<label for="frnMode">Qué se imprime al llegar el paciente</label><select id="frnMode" data-chg="frnOver" data-k="mode"><option value=""' + (c.frnMode === 'datos' ? '' : ' selected') + '>Ficha de atención completa</option><option value="datos"' + (c.frnMode === 'datos' ? ' selected' : '') + '>Solo los datos sobre la ficha FORN de papel (poné la ficha en la impresora)</option></select>' +
        '<p class="small-note">Ajuste fino (mm): ' + n('x', '→ derecha') + ' ' + n('y', '↓ abajo') + ' <button type="button" class="btn small" data-act="frnOverTest">Imprimir prueba</button></p>' +
        '<label class="chk"><input type="checkbox" data-chg="frnOver" data-k="totem"' + (c.frnTotem !== false ? ' checked' : '') + '> Botón «Imprimir mi ficha de hoy» en el tótem</label>' +
        '<p class="small-note">El paciente pone su documento y sale su ficha FORN (solo los datos, sobre la hoja de papel que esté en la impresora del tótem). Quien sepa el DNI de otro paciente con turno hoy también podría imprimirla.</p>';
      const ap = m.querySelector('[data-k="autoPrint"]'); const l = ap && ap.closest('label'); if (l) l.after(h); else m.appendChild(h);
    }
    document.querySelectorAll('#salaList button[data-act="salaFicha"]').forEach(b => { if (b.nextElementSibling && b.nextElementSibling.getAttribute('data-act') === 'salaFichaForn') return; const x = document.createElement('button'); x.className = 'btn small'; x.setAttribute('data-act', 'salaFichaForn'); x.setAttribute('data-id', b.getAttribute('data-id')); x.textContent = 'Datos en ficha FORN'; b.after(x); });
  };
  new MutationObserver(() => { try { injected(); } catch (e) { /* nada */ } }).observe(document.body, { childList: true, subtree: true });
})();
