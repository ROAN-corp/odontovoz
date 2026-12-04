/* Prueba de «Presentaciones del mes»: agrupa por obra social, abre el detalle, copia, guarda estados y portal.   Uso: node tests/ui/presentaciones.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S, t = A.today();
    A.PATS.forEach(q => { (A.pd(q.id).tx || []).forEach(t => { delete t.os; if (t.doneDate) t.doneDate = '2020-01-01'; }); });   // parte de datos limpios (la demo trae obras sociales según el día)
    const osd = A.osList().filter(o => /OSDE/.test(o.sigla))[0], ava = A.osList().filter(o => /Avalian/.test(o.sigla))[0], p0 = A.PATS[0], p1 = A.PATS[1];
    p0.cov = osd.sigla; p0.afil = 'A-123'; p0.dni = '30111222'; p1.cov = ava.sigla; p1.afil = 'V-9';
    [[p0, osd], [p1, ava]].forEach(x => { const pd = A.pd(x[0].id); pd.tx = (pd.tx || []).concat([{ id: A.uid(), label: 'Restauración <b>x</b>', tooth: 16, faces: 'o', status: 'hecho', doneDate: t, os: { id: x[1].id, sigla: x[1].sigla, code: '02.01', cov: 1000, cos: 100 } }]); });
    A.acts.presOpen(); await new Promise(z => setTimeout(z, 200));
    const o = { big: document.querySelectorAll('.pres-big').length, menu: !!document.querySelector('#drPres') };
    o.txt = document.querySelector('.pres-list').textContent;
    A.acts.presDet({ getAttribute: () => osd.id }); await new Promise(z => setTimeout(z, 100));
    o.det = document.querySelector('#modalHost').textContent; o.noXss = !document.querySelector('#modalHost .pres-r b b') && document.querySelectorAll('#modalHost .pres-r2 span')[3].textContent.indexOf('<b>') >= 0;
    o.btnNoUrl = !!document.querySelector('#modalHost .pres-act button[disabled]');
    S.modal.id = osd.id; A.chg.presProf({ getAttribute: () => 'url', value: 'https://ejemplo.test/portal' }); o.link = (document.querySelector('#modalHost .pres-act a') || {}).href;
    A.chg.presProf({ getAttribute: () => 'url', value: 'javascript:alert(1)' }); o.bad = !document.querySelector('#modalHost .pres-act a');
    A.chg.presSt({ getAttribute: () => 'presentado', checked: true }); o.st = JSON.stringify(A.CFG.pres.st);
    A.acts.presBack(); o.est = document.querySelector('.pres-ok .pres-e') && document.querySelector('.pres-ok .pres-e').textContent;
    A.acts.presDet({ getAttribute: () => ava.id }); o.ficha = !!document.querySelector('[data-act="presFicha"]'); A.acts.presFicha(); o.frn = S.modal && S.modal.type;
    return o;
  });
  ok('el menú tiene «Presentaciones del mes»', r.menu); ok('un botón grande por obra social del mes', r.big === 2, r.big);
  ok('muestra OSDE con su portal Apigen', /OSDE/.test(r.txt) && /Apigen/.test(r.txt), r.txt); ok('Avalian va por fichas', /Fichas a la Federación/.test(r.txt));
  ok('el detalle trae DNI, afiliado y código', /30111222/.test(r.det) && /A-123/.test(r.det) && /02\.01/.test(r.det)); ok('no se cuela HTML', r.noXss);
  ok('sin dirección, el botón del portal está apagado', r.btnNoUrl); ok('con dirección https abre el portal', r.link === 'https://ejemplo.test/portal', r.link); ok('una dirección javascript: se rechaza', r.bad);
  ok('el estado queda guardado y marca «Presentado»', /presentado":true/.test(r.st) && /Presentado/.test(r.est), r.st + ' ' + r.est); ok('Avalian: fichas FORN muestran «Próximamente» con el link', r.ficha && r.frn === 'frnProx', r.frn);
  ok('sin errores de JS', !errs.length, errs.join('|'));
  await b.close(); R.forEach(x => console.log((x[1] ? 'OK  ' : 'MAL ') + x[0] + (x[1] ? '' : '  → ' + x[2]))); process.exit(R.every(x => x[1]) ? 0 : 1);
})();
