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
    const rows = A.planillaRows(d, d).filter(x => x.pid === p1.id || x.pid === p2.id);  o.n = rows.length; o.ef = rows.reduce((s, x) => s + x.cob[0], 0); o.tr = rows.reduce((s, x) => s + x.cob[1], 0);
    const p3 = A.addPatient({ first: 'Carla', last: 'Tres', dni: '' }), os0 = A.osList()[0], pd3 = A.pd(p3.id); pd3.tx = [{ id: 't3', label: 'Zzz inexistente', status: 'hecho', doneDate: d, pro, os: { id: os0.id, sigla: os0.sigla, code: '', cov: 0, cos: 0 } }, { id: 't4', label: 'Control', status: 'hecho', doneDate: d, pro, os: { id: os0.id, sigla: os0.sigla, code: '0101', cov: 4000, cos: 0 } }]; pd3.ledger = pd3.ledger || [];
    S.tab = 'caja'; S.caja = S.caja || {}; S.caja.sub = 'libro'; A.refresh(); await w(300); o.boton = [...document.querySelectorAll('#view-caja .cj-nav button')].some(x => /Libro diario/.test(x.textContent));
    o.modal = !!document.querySelector('#view-caja table.tbl') && /Ana Uno|Uno Ana/.test(document.body.innerText) && /Total/.test(document.body.innerText);
    A.acts.lbpMode({ getAttribute: () => 'mes' }); await w(200); o.mes = /Totales por profesional/.test(document.body.innerText); o.cmp = /Comparar con Liquidaciones/.test(document.querySelector('#view-caja').textContent);
    A.acts.lbpTab({ getAttribute: () => 'os' }); await w(200); o.os = /Por obra social/.test(document.body.innerText); const tc = document.querySelector('#view-caja').textContent; o.osFila = /0101/.test(tc) && /Carla Tres/.test(tc) && /Total a presentar/.test(tc);
    o.intacto = JSON.stringify(A.S.pd[p1.id]) === antes;
    A.acts.lbpTab({ getAttribute: () => 'av' }); await w(200); const tv = document.querySelector('#view-caja').textContent; const V = A.avisosFacturacion(d.slice(0, 7)); o.avD = [V.sinCod.length, V.sinAfil.length, V.sinCod.some(x => x.pid === p3.id), V.sinAfil.some(x => x.pid === p3.id), /sin código/.test(tv)]; o.av = /Lo que puede hacer que se facture de menos/.test(tv) && V.sinCod.some(x => x.pid === p3.id) && V.sinAfil.some(x => x.pid === p3.id) && V.sinVal.length >= 0 && /sin código/.test(tv);
    A.acts.lbpTab({ getAttribute: () => 'plan' }); await w(100);
    A.acts.lbpHide(); await w(200); o.oculta = ![...document.querySelectorAll('#view-caja .cj-nav button')].some(x => /Libro diario/.test(x.textContent)) && /Mostrar «Libro diario»/.test(document.querySelector('#view-caja').textContent);
    A.acts.lbpShow(); await w(200); o.vuelve = [...document.querySelectorAll('#view-caja .cj-nav button')].some(x => /Libro diario/.test(x.textContent));
    return o;
  });
  const good = r.n === 2 && r.boton && r.ef === 20000 && r.tr === 50000 && r.modal && r.mes && r.cmp && r.os && r.osFila && r.av && r.intacto && r.oculta && r.vuelve && !errs.length;
  console.log((good ? '  ok  ' : ' MAL  ') + 'libro diario en planilla', JSON.stringify(r), errs.slice(0, 3).join(' | ')); await b.close(); process.exit(good ? 0 : 1);
})();
