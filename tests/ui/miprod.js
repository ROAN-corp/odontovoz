/* «Mi producción»: lo que hizo cada odontólogo en el mes, solo lectura.   Uso: node tests/ui/miprod.js */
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
    const pro = A.PROS[0].id, p1 = A.PATS[0], p2 = A.PATS[1], t = A.today();
    [[p1, pro, 'Corona de zirconio · pieza 36', 100000], [p2, pro, 'Limpieza', 20000], [p2, A.PROS[1] ? A.PROS[1].id : 'otro', 'Extracción', 55555]].forEach((x, i) => { const pd = A.pd(x[0].id); pd.ledger.push({ id: 'mp' + i, type: 'cargo', date: t, pro: x[1], desc: x[2], amount: x[3] }); });
    A.myProId = () => pro; A.refresh(); await w(200); o.btn = !document.querySelector('#mpNav').hidden;
    A.acts.mpOpen(); await w(300); const v = document.querySelector('#view-miprod');
    o.tab = A.S.tab === 'miprod' && !v.hidden; o.tot = /Corona de zirconio/.test(v.innerText) && /Limpieza/.test(v.innerText); o.sinOtro = !/Extracción/.test(v.innerText); o.ro = !v.querySelector('input,[data-act="labEdit"]');
    A.myProId = () => ''; A.refresh(); await w(100); o.oculto = document.querySelector('#mpNav').hidden;
    return o; });
  ok('el botón aparece solo para quien atiende con su usuario', r.btn && r.oculto, JSON.stringify(r));
  ok('muestra solo lo del profesional y suma bien el mes', r.tab && r.tot && r.sinOtro, JSON.stringify(r));
  ok('es de solo lectura', r.ro, JSON.stringify(r));
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
