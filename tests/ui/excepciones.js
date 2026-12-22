/* Prueba: la excepción de porcentaje se guarda con la rama elegida, también después de pasar por Liquidaciones.
   Uso: node tests/ui/excepciones.js    Necesita: npm i --no-save playwright */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), pg = await b.newPage({ viewport: { width: 1280, height: 860 } }), errs = [];
  pg.on('pageerror', e => errs.push(e.message.split('\n')[0])); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + (process.env.INDEX || path.join(ROOT, 'index.html'))); await pg.waitForTimeout(1800);
  const out = [], ok = (n, c, d) => out.push([n, !!c, d === undefined ? '' : String(d)]);
  const pid = await pg.evaluate(() => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App; A.S.modal = null; A.renderModal(); const p = A.PROS[1].id; A.liqCfg(p).rules = []; return p; });
  /* elige la rama y el porcentaje en el formulario que se ve y toca «+ Excepción» */
  const poner = async (scope, cat, pct) => {
    await pg.evaluate(([scope, cat, pct]) => { const box = document.querySelector(scope + ' .dl-add'), s = box.querySelectorAll('select'); s[0].value = cat; s[0].dispatchEvent(new Event('change', { bubbles: true })); s[1].value = pct; s[1].dispatchEvent(new Event('change', { bubbles: true })); box.querySelector('[data-act="dlRuleAdd"]').click(); }, [scope, cat, pct]);
    await pg.waitForTimeout(400);
    return pg.evaluate(p => window.App.liqCfg(p).rules.map(r => r.key + ' ' + r.pct), pid);
  };
  const ajustes = () => pg.evaluate(p => { const A = window.App; A.S.modal = { type: 'cfg', tab: 'pros', sel: p }; A.renderModal(); }, pid);
  const liquid = () => pg.evaluate(p => { const A = window.App; A.S.modal = null; A.renderModal(); A.S.liq = A.S.liq || {}; A.S.liq.pro = p; A.S.tab = 'liq'; A.refresh(); }, pid);

  await ajustes(); await pg.waitForTimeout(500);
  let r = await poner('#modalHost', 'Ortodoncia', '60');
  ok('en Ajustes guarda Ortodoncia 60%', r.join() === 'Ortodoncia 60', r.join());
  await liquid(); await pg.waitForTimeout(500);
  ok('Liquidaciones muestra el mismo formulario', await pg.evaluate(() => !!document.querySelector('#view-liq .dl-add')));
  const cats = await pg.evaluate(() => window.App.catCats()); const prot = cats.filter(x => /^Pr/.test(x))[0];
  await ajustes(); await pg.waitForTimeout(500);
  r = await poner('#modalHost', 'Endodoncia', '50');
  ok('después de pasar por Liquidaciones guarda Endodoncia 50%', r.indexOf('Endodoncia 50') >= 0 && !r.some(x => /^Diagn/.test(x)), r.join());
  await liquid(); await pg.waitForTimeout(500);
  r = await poner('#view-liq', prot, '45');
  ok('en Liquidaciones guarda ' + prot + ' 45%', r.indexOf(prot + ' 45') >= 0 && !r.some(x => /^Diagn/.test(x)), r.join());
  await b.close();
  let mal = 0; out.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? '\nFALLÓ: ' + mal + ' controles' : '\ntodo bien (' + out.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
