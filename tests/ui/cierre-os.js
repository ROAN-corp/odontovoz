/* Cierre de la obra social: se sube lo que liquidó y se compara con lo presentado.   Uso: node tests/ui/cierre-os.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S, t = A.today(), w = ms => new Promise(r => setTimeout(r, ms)), o = {};
    A.PATS.forEach(q => { (A.pd(q.id).tx || []).forEach(x => { delete x.os; if (x.doneDate) x.doneDate = '2020-01-01'; }); });
    const osd = A.osList().filter(x => /OSDE/.test(x.sigla))[0], p0 = A.PATS[0], p1 = A.PATS[1];
    p0.cov = osd.sigla; p0.dni = '30111222'; p0.afil = 'A-123'; p1.cov = osd.sigla; p1.dni = '28555444'; p1.afil = 'A-999';
    const tx = (p, code, cov, label) => { const pd = A.pd(p.id); pd.tx = (pd.tx || []).concat([{ id: A.uid(), label, tooth: 16, faces: 'o', status: 'hecho', doneDate: t, os: Object.assign({ id: osd.id, cov, cos: 0 }, code ? { code } : {}) }]); };
    tx(p0, '01.01', 1000, 'Consulta'); tx(p0, '02.02', 2000, 'Restauración'); tx(p1, '', 500, 'Cosa rara sin código zzz');
    A.acts.presOpen(); await w(150); A.acts.presDet({ getAttribute: () => osd.id }); await w(100);
    o.boton = !!document.querySelector('[data-act="ocOpen"]'); A.acts.ocOpen(); await w(100);
    o.sinCod = /sin código/.test(document.querySelector('#modalHost').textContent);
    const csv = 'Liquidación OSDE;;;;;;\nAfiliado;DNI;Paciente;Fecha;Código;Importe liquidado;Observaciones\nA-123;30111222;' + p0.last + ' ' + p0.first + ';' + A.fmtDMY(t) + ';01.01;1.000,00;\nA-123;30111222;' + p0.last + ' ' + p0.first + ';' + A.fmtDMY(t) + ';02.02;1.500,00;Débito por radiografía\n;99999999;Perez Juan;' + A.fmtDMY(t) + ';05.05;300,00;\n';
    await A.chg.ocFile({ files: [new File([csv], 'liq.csv')] }); await w(200);
    o.step = S.modal.step; o.map = JSON.stringify(S.modal.map);
    A.acts.ocRun(); await w(100); const m = S.modal; o.res = m.res ? { ok: m.res.ok.length, dif: m.res.dif.length, falta: m.res.falta.length, extra: m.res.extra.length, exp: m.res.exp, got: m.res.got, diff: (m.res.dif[0] || {}).diff } : null;
    o.txt = document.querySelector('#modalHost').textContent.replace(/\s+/g, ' ').slice(0, 260);
    return o;
  });
  const good = r.boton && r.sinCod && r.step === 'map' && r.res && r.res.ok === 1 && r.res.dif === 1 && r.res.falta === 1 && r.res.extra === 1 && r.res.exp === 3500 && r.res.got === 2800 && r.res.diff === -500 && !errs.length;
  console.log((good ? '  ok  ' : ' MAL  ') + 'cierre de la obra social', JSON.stringify(r), errs.slice(0, 3).join(' | ')); await b.close(); process.exit(good ? 0 : 1);
})();
