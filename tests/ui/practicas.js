/* Restauración filtrada, apertura/pulpectomía, protección pulpar y «Cobrar una práctica».   Uso: node tests/ui/practicas.js */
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
    const pid = A.PATS[0].id, lab = t => (A.pracParse(t, pid) || []).map(i => i.label);
    o.fil = lab('restauración filtrada oclusal 36'); o.ap = lab('apertura por dolor 46'); o.pul = lab('pulpectomía 25');
    o.pp = lab('restauración oclusal 36, con protección pulpar'); o.endo = lab('endodoncia 26 con apertura y conductometría');
    /* odontograma: cara roja con borde azul */
    const pd = A.pd(pid); pd.odon = pd.odon || {}; pd.odon[36] = { whole: [], faces: { O: { cond: 'filtrada', status: 'realizado' } } };
    A.openFicha(pid, 'odon', {}); await w(400);
    o.svg = !!document.querySelector('.odon .face.f-done.f-fil');
    /* cobro a mano */
    A.openFicha(pid, 'datos', {}); await w(400);
    const bt = document.querySelector('[data-act="pracFrom"]'); o.btn = !!bt; if (bt) { bt.click(); await w(300); }
    o.modal = A.S.modal && A.S.modal.type === 'pracOk' && !!document.querySelector('[data-chg="poAdd"]');
    return o; });
  ok('restauración filtrada se cobra como restauración y se aclara', r.fil.some(x => /filtrada/.test(x)), JSON.stringify(r.fil));
  ok('apertura sola es una práctica aparte', r.ap.some(x => /Apertura/.test(x)) && r.pul.some(x => /Apertura/.test(x)) && !r.ap.some(x => /Endodoncia/.test(x)), JSON.stringify([r.ap, r.pul]));
  ok('restauración con protección pulpar son 2 prácticas', r.pp.length >= 2 && r.pp.some(x => /Protección pulpar/.test(x)), JSON.stringify(r.pp));
  ok('endodoncia completa no se parte', !r.endo.some(x => /Apertura/.test(x)), JSON.stringify(r.endo));
  ok('la cara filtrada se ve roja con borde azul', r.svg, JSON.stringify(r));
  ok('botón «Cobrar una práctica» abre el cobro manual', r.btn && r.modal, JSON.stringify(r));
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
