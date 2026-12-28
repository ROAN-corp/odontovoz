/* ===== 1.107: SalaVoz · imprimir solo los datos sobre la ficha FORN preimpresa (la ficha de papel va en la impresora) ===== */
(function () {
  'use strict';
  const A = window.App; if (!A || !A.salaFicha) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clean = s => String(s == null ? '' : s).replace(/[−–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...');
  const CF = () => { const c = ((A.CFG = A.CFG || {}).sala = (A.CFG.sala || {})); return c; };
  const save = () => { try { A.saveNow ? A.saveNow() : A.save && A.save(); } catch (e) { /* nada */ } };
  /* campos: x, y (mm, línea base) sobre el cartón FORN, medidos sobre una foto del cartón preimpreso (referencia de 210 × 148); a = alineación.
     PAGE: cómo se arma la hoja (k = mm reales del cartón por mm de la referencia). a4 = la ficha va al medio de la bandeja y la impresora está en A4
     (es como salió impreso el primer cartón: de ahí el corrimiento x, y); card = la impresora tiene el papel en 20 × 14 cm. */
  const F = {
    nombre: { x: 59.5, y: 32.2, w: 55 }, domicilio: { x: 25, y: 37.4, w: 77 }, localidad: { x: 122, y: 37.4, w: 40 }, tel: { x: 171.5, y: 37.3, w: 30 },
    dni: { x: 22, y: 43.6, w: 38 }, dia: { x: 94.8, y: 44, a: 'c' }, mes: { x: 100.7, y: 44, a: 'c' }, anio: { x: 106.4, y: 44, a: 'c' }, edad: { x: 119, y: 44, w: 9 }, os: { x: 149, y: 44, w: 50 },
    odon: { x: 141, y: 52.9, w: 58 }, mat: { x: 172, y: 60.3, w: 27 }, lugar: { x: 160, y: 67.6, w: 40 }
  };
  const BOX = { x: 134.1, y: 30.5, n: 15, w: 4.055 };
  const PAGE = { a4: { W: 297, H: 210, k: 0.944, x: 108, y: 36 }, card: { W: 200, H: 140, k: 0.944, x: 0, y: 0 } };
  const paper = () => (CF().frnPaper === 'card' ? 'card' : 'a4');
  const off = () => { const o = CF().frnAdj || {}; return { x: +o.x || 0, y: +o.y || 0 }; };   /* 1.153: clave nueva, los ajustes viejos eran sobre las posiciones equivocadas */
  const ageOf = b => { if (!/^\d{4}-\d{2}-\d{2}$/.test(b || '')) return ''; const t = A.today(); let a = +t.slice(0, 4) - +b.slice(0, 4); if (t.slice(5) < b.slice(5)) a--; return a >= 0 ? a : ''; };
  /* «Calle Inventada 173, Cipolletti, Río Negro» → domicilio y localidad (la misma regla que ov_sala_split en el servidor) */
  const PROV = /^(r[ií]o negro|neuqu[eé]n|chubut|la pampa|buenos aires|mendoza|santa cruz|santa fe|c[oó]rdoba|san luis)$/i, NOCITY = /[0-9]|^(dpto|depto|dto|departamento|piso|pb|planta|local|casa|oficina|torre|monoblock|barrio)/i;
  A.addrSplit = (addr, loc) => {
    const p = String(addr || '').split(',').map(x => x.trim()).filter(Boolean); let l = String(loc || '').split(',')[0].trim();
    if (p.length >= 2 && /^argentina$/i.test(p[p.length - 1])) p.pop();
    if (p.length >= 3 && PROV.test(p[p.length - 1])) p.pop();
    const last = p[p.length - 1];
    if (p.length >= 2 && !NOCITY.test(last)) { if (!l) l = last; if (l.toLowerCase() === last.toLowerCase()) p.pop(); }
    return { addr: p.join(', '), loc: l };
  };
  /* la localidad de «Lugar y Fecha»: la escrita en SalaVoz, la de la dirección del consultorio o la más repetida entre los pacientes */
  A.frnPlace = () => {
    const own = String(CF().frnPlace || '').trim() || A.addrSplit((A.CFG && A.CFG.addr) || '').loc; if (own) return own;
    const n = {}; let best = '', max = 0;
    (A.PATS || []).forEach(x => { const l = A.addrSplit(x.addr, x.loc).loc; if (!l) return; const k = l.toLowerCase(); n[k] = (n[k] || 0) + 1; if (n[k] > max) { max = n[k]; best = l; } });
    return best;
  };
  A.frnOverData = (a) => {
    const p = A.PAT(a.pid) || {}, pr = (A.PRO && A.PRO(a.pro)) || {}, b = /^\d{4}-\d{2}-\d{2}$/.test(p.birth || '') ? p.birth : '', dl = A.addrSplit(p.addr, p.loc);
    return {
      nombre: ((p.last || '') + (p.first ? ', ' + p.first : '')).toUpperCase() || String(p.name || '').toUpperCase(), domicilio: dl.addr.toUpperCase(), localidad: dl.loc.toUpperCase(), tel: p.phone || '', dni: p.dni || '',
      dia: b ? b.slice(8) : '', mes: b ? b.slice(5, 7) : '', anio: b ? b.slice(2, 4) : '', edad: String(ageOf(b) !== '' ? ageOf(b) : (p.age && +p.age !== 30 ? p.age : '')),   /* 30 es el relleno cuando no se cargó */
      os: (/part/i.test(p.cov || '') ? '' : (p.cov || '')),
      afil: String(p.afil || p.afiliado || '').replace(/\s+/g, ''), odon: String(pr.name || '').toUpperCase(), mat: (A.matRN ? A.matRN(pr) : pr.mat) || '', lugar: A.frnPlace().toUpperCase()
    };
  };
  A.frnOverPdf = (v, opt) => {
    const J = window.jspdf && window.jspdf.jsPDF; if (!J) return null;
    const P = PAGE[paper()], size = P.W === 297 ? 'a4' : [P.H, P.W];
    const more = opt && opt.doc, d = more || new J({ unit: 'mm', format: size, orientation: 'landscape' }), o = off(); if (more) d.addPage(size, 'landscape'); d.setTextColor(0, 0, 0); d.setFont('helvetica', 'normal');
    const X = x => P.x + x * P.k + o.x, Y = y => P.y + y * P.k + o.y;
    const put = (k, t) => { const f = F[k]; t = clean(t); if (!t) return; let s = 10; d.setFontSize(s); if (f.w) { while (s > 6 && d.getTextWidth(t) > f.w * P.k) { s -= 0.5; d.setFontSize(s); } } d.text(t, X(f.x), Y(f.y), f.a === 'c' ? { align: 'center' } : undefined); };
    Object.keys(F).forEach(k => put(k, v[k]));
    d.setFontSize(10); const af = String(v.afil || '').slice(-BOX.n), a0 = BOX.n - af.length;
    af.split('').forEach((c, i) => d.text(c, X(BOX.x + (a0 + i) * BOX.w + BOX.w / 2), Y(BOX.y), { align: 'center' }));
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
  /* hoja de prueba: todos los campos llenos con datos de mentira, para ver dónde cae cada uno */
  const SAMPLE = { nombre: 'PRUEBA, FICHA', domicilio: 'Calle de prueba 123', localidad: 'Localidad', tel: '000 0000000', dni: '11222333', dia: '01', mes: '02', anio: '90', edad: '36', os: 'Obra social', afil: '123456789012345', odon: 'ODONTÓLOGO DE PRUEBA', mat: '0000', lugar: 'LUGAR Y FECHA DE PRUEBA' };
  A.salaFichaForn = (id, opt) => {
    const a = A.apptById(id); if (!a || !A.PAT(a.pid)) return null;
    const d = A.frnOverPdf(A.frnOverData(a)); if (!d) { A.toast && A.toast('No se pudo preparar la ficha (falta cargar el generador de PDF).'); return null; }
    if (opt && opt.print) printD(d, 'datos-ficha-forn.pdf'); else d.save('datos-ficha-forn.pdf'); return d;
  };
  A.acts.salaFichaForn = el => { A.salaFichaForn(el.getAttribute('data-id'), { print: true }); };
  A.acts.frnOverTest = () => { const d = A.frnOverPdf(SAMPLE); if (d) printD(d, 'prueba-ficha-forn.pdf'); };
  A.chg.frnOver = el => {
    const k = el.getAttribute('data-k'), c = CF();
    if (k === 'mode') c.frnMode = el.value === 'datos' ? 'datos' : '';
    else if (k === 'totem') c.frnTotem = !!el.checked;
    else if (k === 'paper') c.frnPaper = el.value === 'card' ? 'card' : '';
    else if (k === 'place') c.frnPlace = String(el.value || '').trim().slice(0, 40);
    else { c.frnAdj = c.frnAdj || {}; c.frnAdj[k] = Math.max(-120, Math.min(120, parseFloat(String(el.value).replace(',', '.')) || 0)); }
    save(); if (A.salaShare) A.salaShare(); if (A.salaSync) A.salaSync(true);   /* el tótem toma el cambio solo */
    if (k === 'totem' && A.toast) A.toast(c.frnTotem ? 'En un par de minutos el tótem imprime la ficha cuando el paciente confirma que llegó.' : 'El tótem deja de imprimir la ficha.');
  };
  /* ---------- 1.152: fichas del día. La recepción del centro no tiene esos turnos en su agenda: los arma el servidor. ---------- */
  A.frnFromServer = v => {
    const b = /^\d{4}-\d{2}-\d{2}$/.test(v.birth || '') ? v.birth : '', last = String(v.last || ''), first = String(v.first || '');
    return {
      nombre: (last + (first ? ', ' + first : '')).toUpperCase() || String(v.name || '').toUpperCase(), domicilio: String(v.addr || '').toUpperCase(), localidad: String(v.loc || '').toUpperCase(), tel: v.tel || '', dni: v.dni || '',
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
      h.innerHTML = '<label for="frnPaper">Cómo entra la ficha FORN en la impresora</label><select id="frnPaper" data-chg="frnOver" data-k="paper"><option value="">En A4, al medio de la bandeja</option><option value="card"' + (c.frnPaper === 'card' ? ' selected' : '') + '>Con papel de 20 × 14 cm</option></select>' +
        '<label for="frnPlace">Localidad que va en «Lugar y Fecha»</label><input id="frnPlace" data-chg="frnOver" data-k="place" maxlength="40" value="' + A.esc(c.frnPlace || '') + '" placeholder="' + A.esc(A.frnPlace() || 'Ej.: Cipolletti') + '">' +
        '<label for="frnMode">Qué se imprime al llegar el paciente</label><select id="frnMode" data-chg="frnOver" data-k="mode"><option value=""' + (c.frnMode === 'datos' ? '' : ' selected') + '>Ficha de atención completa</option><option value="datos"' + (c.frnMode === 'datos' ? ' selected' : '') + '>Solo los datos sobre la ficha FORN de papel (poné la ficha en la impresora)</option></select>' +
        '<p class="small-note">Ajuste fino (mm): ' + n('x', '→ derecha') + ' ' + n('y', '↓ abajo') + ' <button type="button" class="btn small" data-act="frnOverTest">Imprimir prueba</button></p>' +
        '<label class="chk"><input type="checkbox" style="width:18px;height:18px;min-height:0;padding:0" data-chg="frnOver" data-k="totem"' + (c.frnTotem !== false ? ' checked' : '') + '> El tótem imprime la ficha FORN cuando el paciente confirma que llegó</label>' +
        '<p class="small-note">Salen solo los datos, sobre la ficha de papel que esté en la impresora del tótem. ¿Aparece la ventana con el botón «Imprimir»? Es del navegador: para que salga sola, en la PC del tótem abrilo con el archivo de «🖨 Imprimir sin preguntar» (arriba, al lado del tótem; los pasos están más abajo). En una tablet no se puede.</p>';
      const ap = m.querySelector('[data-k="autoPrint"]'); const l = ap && ap.closest('label'); if (l) l.after(h); else m.appendChild(h);
    }
    document.querySelectorAll('#salaList button[data-act="salaFicha"]').forEach(b => { if (b.nextElementSibling && b.nextElementSibling.getAttribute('data-act') === 'salaFichaForn') return; const x = document.createElement('button'); x.className = 'btn small'; x.setAttribute('data-act', 'salaFichaForn'); x.setAttribute('data-id', b.getAttribute('data-id')); x.textContent = 'Datos en ficha FORN'; b.after(x); });
  };
  new MutationObserver(() => { try { injected(); } catch (e) { /* nada */ } }).observe(document.body, { childList: true, subtree: true });
})();
