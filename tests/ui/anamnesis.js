/* Anamnesis «Sin particularidades (S/P)»: guardar sin nada marcado deja asentado que se hizo.   Uso: node tests/ui/anamnesis.js */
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
    const pid = A.PATS[0].id, hc = A.pd(pid).hc; hc.conds = {}; hc.meds = ''; hc.ant = ''; hc.alertExtra = ''; delete hc.saved; delete hc.none;
    A.openFicha(pid, 'datos'); await w(700);
    const sp = () => document.querySelector('#view-ficha .anam-sp input');
    o.hay = !!sp();
    document.querySelector('[data-act="secSave"][data-sec="anamnesis"]').click(); await w(700);
    o.sp = hc.none === true && /Sin particularidades \(S\/P\)/.test(document.querySelector('#view-ficha').innerText);
    document.querySelector('[data-act="roEdit"][data-k="anam"]').click(); await w(500);
    const c = document.querySelector('#view-ficha input[data-chg="hcCond"]'); c.checked = true; A.chg.hcCond(c); await w(100);
    o.quita = hc.none === false;
    A.chg.hcNone({ checked: true, closest: () => document }); await w(100);
    o.limpia = hc.none === true && !Object.keys(hc.conds).some(k => hc.conds[k]);
    return o; });
  ok('la ficha ofrece «Sin particularidades (S/P)»', r.hay, JSON.stringify(r));
  ok('guardar la anamnesis sin nada marcado queda asentado como S/P', r.sp, JSON.stringify(r));
  ok('marcar un antecedente saca el S/P y marcar S/P limpia los antecedentes', r.quita && r.limpia, JSON.stringify(r));
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
