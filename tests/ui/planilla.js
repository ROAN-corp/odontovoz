/* Libro diario en planilla: filas por paciente, medios de pago, códigos, totales, CSV, ocultar. No cambia datos.   Uso: node tests/ui/planilla.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), d = A.today();
    const p1 = A.addPatient({ first: 'Ana', last: 'Uno', dni: '30111222' }), p2 = A.addPatient({ first: 'Beto', last: 'Dos', dni: '30111333' });
    const pro = A.PROS[0].id;
    [[p1, 'Efectivo', 20000, '0101'], [p2, 'Transferencia', 50000, '0210']].forEach(x => {
      const pd = A.pd(x[0].id); pd.tx = pd.tx || []; pd.ledger = pd.ledger || [];
      pd.tx.push({ id: 't' + x[3], label: 'Práctica ' + x[3], status: 'hecho', doneDate: d, pro });
      pd.ledger.push({ id: 'c' + x[3], date: d, type: 'cargo', amount: x[2], desc: 'Práctica', txId: 't' + x[3], pro });
      pd.ledger.push({ id: 'p' + x[3], date: d, type: 'pago', amount: x[2], method: x[1], pro });
    });
    const antes = JSON.stringify(A.S.pd[p1.id]);
    const rows = A.planillaRows(d, d).filter(x => x.pid === p1.id || x.pid === p2.id); o.boton = /lbpOpen/.test(A.cajaControlHTML()); o.n = rows.length; o.ef = rows.reduce((s, x) => s + x.cob[0], 0); o.tr = rows.reduce((s, x) => s + x.cob[1], 0);
    S.tab = 'caja'; S.caja = S.caja || {}; A.acts.lbpOpen(); await w(300);
    o.modal = !!document.querySelector('#modalHost table.tbl') && /Ana Uno|Uno Ana/.test(document.body.innerText) && /Total/.test(document.body.innerText);
    A.acts.lbpMode({ getAttribute: () => 'mes' }); await w(200); o.mes = /Totales por profesional/.test(document.body.innerText);
    o.intacto = JSON.stringify(A.S.pd[p1.id]) === antes;
    return o;
  });
  const good = r.n === 2 && r.boton && r.ef === 20000 && r.tr === 50000 && r.modal && r.mes && r.intacto && !errs.length;
  console.log((good ? '  ok  ' : ' MAL  ') + 'libro diario en planilla', JSON.stringify(r), errs.slice(0, 3).join(' | ')); await b.close(); process.exit(good ? 0 : 1);
})();
