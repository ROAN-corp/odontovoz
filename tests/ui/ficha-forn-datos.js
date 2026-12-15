const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), pg = await b.newPage(); let ok = 0, bad = 0; const t = (c, m) => { c ? ok++ : (bad++, console.log('FALLA', m)); };
  await pg.goto('file://' + process.cwd() + '/index.html'); await pg.addScriptTag({ path: 'node_modules/jspdf/dist/jspdf.umd.min.js' }); await pg.waitForTimeout(1500);
  const r = await pg.evaluate(() => { const A = App; const v = A.frnOverData({ pid: (A.PATS[0] || {}).id, pro: (A.PROS[0] || {}).id }); const d = A.frnOverPdf(Object.assign({}, v, { afil: '240215600', dia: '04', mes: '07', anio: '98' })); return { keys: Object.keys(v).length, pages: d.getNumberOfPages(), w: d.internal.pageSize.getWidth(), h: d.internal.pageSize.getHeight(), fn: typeof A.salaFichaForn, act: typeof A.acts.salaFichaForn }; });
  t(r.keys >= 14, 'datos'); t(r.pages === 1, 'una hoja'); t(Math.round(r.w) === 297 && Math.round(r.h) === 210, 'A4 apaisado'); t(r.fn === 'function' && r.act === 'function', 'funciones');
  console.log(bad ? bad + ' FALLAS' : 'ok ' + ok); await b.close(); process.exit(bad ? 1 : 0);
})();
