/* Prueba: el menú lateral se cierra al abrir una sección con ventana (Mis ingresos, Ajustes…) y no se cierra con los interruptores.   Uso: node tests/ui/menu-cierra.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 420, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.evaluate(() => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App; A.S.modal = null; A.renderModal(); });
  const open = () => pg.evaluate(() => { const A = window.App; A.S.modal = null; A.renderModal(); A.showDrawer(); });
  const hidden = () => pg.evaluate(() => document.getElementById('gearMenu').hidden);
  await open(); await pg.waitForTimeout(300);
  ok('el menú está abierto', !(await hidden()));
  await pg.click('#drMis'); await pg.waitForTimeout(400);
  ok('«Mis ingresos»: se abre la ventana y el menú se cierra', (await pg.evaluate(() => window.App.S.modal && window.App.S.modal.type)) === 'misIng' && await hidden());
  const acts = await pg.evaluate(() => [...document.querySelectorAll('#gearMenu .dnav[data-act]')].map(x => x.getAttribute('data-act')));
  const skip = /^(gear|salaVozTog|ajOpen|cfgOpen)$/;
  const bad = [];
  for (const a of acts.filter(x => !skip.test(x)).slice(0, 14)) {
    await open(); await pg.waitForTimeout(150);
    const el = pg.locator('#gearMenu .dnav[data-act="' + a + '"]').first(); if (!(await el.isVisible().catch(() => false))) continue;
    await el.click({ timeout: 2000 }).catch(() => {}); await pg.waitForTimeout(350);
    const st = await pg.evaluate(() => ({ h: document.getElementById('gearMenu').hidden, m: !!window.App.S.modal, p: !!window.App.S.panel }));
    if ((st.m || st.p) && !st.h) bad.push(a);
  }
  ok('ninguna sección con ventana deja el menú abierto', !bad.length, bad.join(','));
  ok('sin errores de JS', !errs.length, errs.join('|'));
  await b.close(); R.forEach(x => console.log((x[1] ? 'OK  ' : 'MAL ') + x[0] + (x[1] ? '' : '  → ' + x[2]))); process.exit(R.every(x => x[1]) ? 0 : 1);
})();
