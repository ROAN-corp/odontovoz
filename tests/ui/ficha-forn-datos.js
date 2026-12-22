const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), pg = await b.newPage(); let ok = 0, bad = 0; const t = (c, m) => { c ? ok++ : (bad++, console.log('FALLA', m)); };
  await pg.goto('file://' + process.cwd() + '/index.html'); await pg.addScriptTag({ path: 'node_modules/jspdf/dist/jspdf.umd.min.js' }); await pg.waitForTimeout(1500);
  const r = await pg.evaluate(() => { const A = App; const v = A.frnOverData({ pid: (A.PATS[0] || {}).id, pro: (A.PROS[0] || {}).id }); const d = A.frnOverPdf(Object.assign({}, v, { afil: '240215600', dia: '04', mes: '07', anio: '98' })); return { keys: Object.keys(v).length, pages: d.getNumberOfPages(), w: d.internal.pageSize.getWidth(), h: d.internal.pageSize.getHeight(), fn: typeof A.salaFichaForn, act: typeof A.acts.salaFichaForn }; });
  t(r.keys >= 14, 'datos'); t(r.pages === 1, 'una hoja'); t(Math.round(r.w) === 297 && Math.round(r.h) === 210, 'A4 apaisado'); t(r.fn === 'function' && r.act === 'function', 'funciones');
  /* dónde cae cada dato: se anota en una hoja de mentira */
  const pos = await pg.evaluate(() => { const A = App, run = () => { const L = [], d = { addPage() {}, setTextColor() {}, setFont() {}, setFontSize(s) { this.s = s; }, getTextWidth(x) { return x.length * this.s * 0.2; }, text(x, a, b) { L.push([x, a, b]); } }; A.frnOverPdf({ nombre: 'NOMBRE', tel: '123', afil: '7' }, { doc: d }); return L; };
    const c = (A.CFG.sala = A.CFG.sala || {}); c.frnOff = { x: 25, y: 25 }; const a4 = run(); c.frnAdj = { x: 1, y: 2 }; const adj = run(); delete c.frnAdj; c.frnPaper = 'card'; const card = run(); const real = A.frnOverPdf({ nombre: 'NOMBRE' }); c.frnPaper = ''; return { a4, adj, card, w: real.internal.pageSize.getWidth(), h: real.internal.pageSize.getHeight() }; });
  const near = (e, x, y) => e && Math.abs(e[1] - x) < 0.02 && Math.abs(e[2] - y) < 0.02, el = (L, s) => L.filter(e => e[0] === s)[0];
  t(near(el(pos.a4, 'NOMBRE'), 108 + 59.5 * 0.944, 36 + 32.2 * 0.944) && near(el(pos.a4, '123'), 108 + 171.5 * 0.944, 36 + 37.3 * 0.944), 'posiciones sobre el cartón (impresora en A4); los ajustes viejos no cuentan');
  t(near(el(pos.adj, 'NOMBRE'), 109 + 59.5 * 0.944, 38 + 32.2 * 0.944), 'ajuste fino');
  t(near(el(pos.card, 'NOMBRE'), 59.5 * 0.944, 32.2 * 0.944) && Math.round(pos.w) === 200 && Math.round(pos.h) === 140, 'papel del tamaño de la ficha');
  console.log(bad ? bad + ' FALLAS' : 'ok ' + ok); await b.close(); process.exit(bad ? 1 : 0);
})();
