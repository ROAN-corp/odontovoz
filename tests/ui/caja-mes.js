/* Caja reorganizada: «Este mes» (con obras sociales) y «Te deben» por mes.   Uso: node tests/ui/caja-mes.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms));
    const os = A.osList()[0], t = A.today(), pro = A.PROS[0].id, p1 = A.PATS[0], p2 = A.PATS[1], old = A.add(t, -40);
    A.pd(p1.id).ledger.push({ id: 'c1', type: 'cargo', date: t, pro, desc: 'Composite simple · pieza 16', amount: 2000, os: os.id, osCov: 8000 });
    A.pd(p2.id).ledger.push({ id: 'c2', type: 'cargo', date: t, pro, desc: 'Limpieza', amount: 12000 });
    A.pd(p2.id).ledger.push({ id: 'c3', type: 'cargo', date: old, pro, desc: 'Extracción', amount: 5000, os: os.id, osCov: 7000 });
    A.S.tab = 'caja'; A.S.caja = {}; A.refresh(); await w(400);
    const v = document.querySelector('#view-caja'); o.primero = /Este mes/.test(v.innerText) && document.querySelector('.cj-nav button[aria-pressed="true"]').innerText === 'Este mes';
    o.deben = /Lo que te deben de este mes/.test(v.innerText) && v.innerText.indexOf(os.sigla) > 0;
    o.tabla = /Lo que atendiste, por obra social y particular/.test(v.innerText) && /Pacientes \(particulares y coseguros\)/.test(v.innerText);
    document.querySelector('[data-act="cjPayer"][data-k="os:' + os.id + '"]').click(); await w(200); o.modal = /Paga la O\.S\./i.test(document.body.innerText) && /Composite/.test(document.querySelector('.modal').innerText); A.closeModal && A.closeModal(); A.S.modal = null; A.renderModal();
    A.S.caja.sub = 'deben'; A.refresh(); await w(300);
    const d = document.querySelector('#view-caja').innerText; o.meses = /mes por mes/.test(d) && /Total que te deben/.test(d) && d.indexOf(A.cap(['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][+old.slice(5,7)-1])) > 0;
    return o; });
  ok('la caja abre en «Este mes»', r.primero, JSON.stringify(r));
  ok('«Este mes» muestra primero lo que te deben, con las obras sociales aunque no hayan pagado', r.deben && r.tabla, JSON.stringify(r));
  ok('tocar una obra social muestra los pacientes y los importes', r.modal, JSON.stringify(r));
  ok('«Te deben» está ordenado por mes con el total', r.meses, JSON.stringify(r));
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
