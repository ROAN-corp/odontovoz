/* 1.158: con el dedo, un turno solo se mueve si se lo mantiene apretado; Centro en red sin recuadro con desplazamiento propio.   Uso: node tests/ui/agenda-dedo.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const ctx = await b.newContext({ viewport: { width: 420, height: 860 }, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const cdp = await ctx.newCDPSession(pg);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const at = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove());
    const A = window.App, S = A.S; S.modal = null; A.renderModal(); S.tab = 'agenda'; S.view = 'dia';
    let k = A.today(); for (let i = 0; i < 40 && !(A.day(k) || []).some(a => a.type !== 'block' && ['pendiente', 'confirmado'].indexOf(a.status) >= 0); i++) k = A.add(k, 1);
    S.date = k; A.refresh(); await new Promise(r => setTimeout(r, 500));
    const g = document.querySelector('#gridWrap .blk .grip[data-grip]'); if (!g) return null;
    g.scrollIntoView({ block: 'center', inline: 'center' }); await new Promise(r => setTimeout(r, 300));
    const r = g.getBoundingClientRect(), id = g.getAttribute('data-grip'); return { x: r.left + r.width / 2, y: r.top + r.height / 2, id, start: A.apptById(id).start };
  });
  ok('hay un turno para probar', at);
  const startOf = () => pg.evaluate(id => App.apptById(id).start, at.id);
  const drag = async hold => { await touch('touchStart', at.x, at.y); await pg.waitForTimeout(hold); for (let i = 1; i <= 8; i++) { await touch('touchMove', at.x, at.y + i * 14); await pg.waitForTimeout(30); } await touch('touchEnd'); await pg.waitForTimeout(500); };
  await drag(40);
  ok('pasar el dedo por el asa no mueve el turno', await startOf() === at.start, await startOf());
  await pg.evaluate(async id => { App.S.modal = null; App.renderModal(); const g = document.querySelector('#gridWrap .grip[data-grip="' + id + '"]'); g.scrollIntoView({ block: 'center', inline: 'center' }); }, at.id); await pg.waitForTimeout(400);
  Object.assign(at, await pg.evaluate(id => { const r = document.querySelector('#gridWrap .grip[data-grip="' + id + '"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, at.id));
  await drag(700);
  ok('manteniéndolo apretado sí se mueve (o pregunta si cae sobre otro turno)', await startOf() !== at.start || await pg.evaluate(() => !!App.S.modal && App.S.modal.type === 'conflict'), await startOf());
  const css = await pg.evaluate(() => { const d = document.createElement('div'); d.id = 'view-ctrpan'; d.innerHTML = '<div class="grid-wrap cag-gw"></div>'; document.body.appendChild(d); const s = getComputedStyle(d.firstChild); const v = s.maxHeight + ' ' + s.minHeight; d.remove(); return v; });
  ok('Centro en red: la agenda no queda en un recuadro', /^none 0px$/.test(css), css);
  ok('sin errores de JS', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  R.forEach(([n, c, d]) => console.log((c ? 'OK  ' : 'MAL ') + n + (c ? '' : ' → ' + d)));
  process.exit(R.every(r => r[1]) ? 0 : 1);
})();
