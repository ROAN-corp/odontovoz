/* Prueba del sello de integridad de la historia clínica: las notas de días anteriores se sellan y, si cambian, se marcan.
   Uso: node tests/ui/hcsello.js    Necesita: npm i --no-save playwright */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), pg = await b.newPage({ viewport: { width: 1280, height: 860 } }), errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.dismiss().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S; A.CFG.demo = false; const pid = A.PATS[2].id, pd = A.pd(pid), o = {};
    const ayer = A.add(A.today(), -1);
    pd.notes = []; pd.notes.push({ id: 'n-ayer', date: ayer, text: 'Control. Sin novedades.', pro: A.PAT(pid).pro, who: 'Dra. Prueba' }, { id: 'n-hoy', date: A.today(), text: 'Nota de hoy', pro: A.PAT(pid).pro, who: 'Dra. Prueba' });
    const sellos = await A.hcSeal(pid); o.sellos = sellos; o.ayer = !!pd.notes.filter(n => n.id === 'n-ayer')[0].seal; o.hoy = !!pd.notes.filter(n => n.id === 'n-hoy')[0].seal;
    let v = await A.hcVerify(pid); o.v1 = v;
    pd.notes.filter(n => n.id === 'n-ayer')[0].text = 'Control. Se cambió el texto.'; v = await A.hcVerify(pid); o.v2 = v;
    pd.notes.filter(n => n.id === 'n-ayer')[0].text = 'Control. Sin novedades.'; pd.notes.filter(n => n.id === 'n-ayer')[0].void = { date: A.today(), why: 'prueba' }; v = await A.hcVerify(pid); o.v3 = v;
    return o;
  });
  ok('se sella la nota de un día anterior y no la de hoy', r.sellos === 1 && r.ayer && !r.hoy, JSON.stringify(r));
  ok('con la nota intacta la verificación da todo bien', r.v1.total === 1 && r.v1.ok === 1 && r.v1.bad.length === 0, JSON.stringify(r.v1));
  ok('si alguien cambia el texto sellado, se detecta', r.v2.bad.length === 1 && r.v2.bad[0] === 'n-ayer', JSON.stringify(r.v2));
  ok('anular una nota no cuenta como modificarla', r.v3.bad.length === 0, JSON.stringify(r.v3));
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? '\nFALLÓ' : '\ntodo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
