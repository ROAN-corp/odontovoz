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
    const d = new J({ unit: 'mm', format: 'a4', orientation: 'landscape' }), o = off(); d.setTextColor(0, 0, 0); d.setFont('helvetica', 'normal');
    const put = (k, t) => { const f = F[k]; t = clean(t); if (!t) return; let s = 10; d.setFontSize(s); if (f.w) { while (s > 6 && d.getTextWidth(t) > f.w) { s -= 0.5; d.setFontSize(s); } } d.text(t, f.x + o.x, f.y + o.y, f.a === 'c' ? { align: 'center' } : undefined); };
    Object.keys(F).forEach(k => put(k, v[k]));
    d.setFontSize(10); String(v.afil || '').slice(0, BOX.n).split('').forEach((c, i) => d.text(c, BOX.x + i * BOX.w + BOX.w / 2 + o.x, BOX.y + o.y, { align: 'center' }));
    if (opt && opt.test) { d.setDrawColor(200, 0, 0); d.setLineWidth(0.1); d.setFontSize(5); d.setTextColor(200, 0, 0); for (let x = 0; x <= 297; x += 10) { d.line(x, 0, x, 210); d.text(String(x), x + 0.5, 3); } for (let y = 0; y <= 210; y += 10) { d.line(0, y, 297, y); d.text(String(y), 0.5, y - 0.5); } }
    return d;
  };
  const printD = (d, name) => {
    if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) { d.save(name); return; }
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
        '<label class="chk"><input type="checkbox" data-chg="frnOver" data-k="totem"' + (c.frnTotem ? ' checked' : '') + '> Botón «Imprimir mi ficha de hoy» en el tótem</label>' +
        '<p class="small-note">El paciente pone su documento y sale su ficha FORN (solo los datos, sobre la hoja de papel que esté en la impresora del tótem). Quien sepa el DNI de otro paciente con turno hoy también podría imprimirla.</p>';
      const ap = m.querySelector('[data-k="autoPrint"]'); const l = ap && ap.closest('label'); if (l) l.after(h); else m.appendChild(h);
    }
    document.querySelectorAll('#salaList button[data-act="salaFicha"]').forEach(b => { if (b.nextElementSibling && b.nextElementSibling.getAttribute('data-act') === 'salaFichaForn') return; const x = document.createElement('button'); x.className = 'btn small'; x.setAttribute('data-act', 'salaFichaForn'); x.setAttribute('data-id', b.getAttribute('data-id')); x.textContent = 'Datos en ficha FORN'; b.after(x); });
  };
  new MutationObserver(() => { try { injected(); } catch (e) { /* nada */ } }).observe(document.body, { childList: true, subtree: true });
})();
