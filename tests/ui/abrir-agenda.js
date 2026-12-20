/* Abrir agenda por excepción: mantener presionado fuera de horario y arrastrar.   Uso: node tests/ui/abrir-agenda.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const info = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S, w = ms => new Promise(r => setTimeout(r, ms));
    localStorage.setItem('odontovoz.holdMs', '300');
    let d = A.add(A.today(), 1); while (A.dow(d) !== 6) d = A.add(d, 1);   /* un sábado sin atención */
    A.CFG.days = [1, 2, 3, 4, 5, 6]; const p = A.PROS[0]; p.sched = { 1: [[540, 780]], 2: [[540, 780]], 3: [[540, 780]], 4: [[540, 780]], 5: [[540, 780]] }; p.extra = []; p.vac = [];
    S.modal = null; A.S.days[d] = []; A.renderModal && A.renderModal(); S.proSel = [p.id]; S.date = d; S.view = 'dia'; S.tab = 'agenda'; A.refresh(); await w(500);
    const gb = document.querySelector('#gridWrap .gb[data-pro="' + p.id + '"]'); const r = gb.getBoundingClientRect();
    let yy = r.top + 20; while (yy < r.bottom - 150 && !document.elementFromPoint(r.left + r.width / 2, yy + 100).classList.contains('gb')) yy += 14;
    return { d, pid: p.id, x: r.left + r.width / 2, y: yy, y2: yy + 28 * 5, hrs: A.hoursFor(p, d).length };
  });
  await pg.mouse.move(info.x, info.y); await pg.mouse.down(); await pg.waitForTimeout(500); await pg.mouse.move(info.x, info.y + 60, { steps: 4 }); await pg.mouse.move(info.x, info.y2, { steps: 6 });
  await pg.mouse.up(); await pg.waitForTimeout(200);
  const bar = await pg.evaluate(() => !!document.querySelector('#opnBar') && !document.querySelector('#blkBar'));
  await pg.click('[data-act="opnGo"]'); await pg.waitForTimeout(400);
  const r = await pg.evaluate(i => { const A = window.App, p = A.PRO(i.pid), h = A.hoursFor(p, i.d); return { h, ex: (p.extra || []).length, cols: !!document.querySelector('#gridWrap .gb') }; }, info);
  const good = info.hrs === 0 && bar && r.ex === 1 && r.h.length === 1 && r.h[0][1] - r.h[0][0] >= 60 && !errs.length;
  /* deshacer */
  await pg.evaluate(() => { const t = document.querySelector('.toast button, #toast button'); if (t) t.click(); }); await pg.waitForTimeout(300);
  const und = await pg.evaluate(i => A_ = window.App.hoursFor(window.App.PRO(i.pid), i.d).length, info);
  console.log((good ? '  ok  ' : ' MAL  ') + 'abrir agenda arrastrando fuera de horario', JSON.stringify({ info: info.hrs, bar, r, deshacer: und }), errs.slice(0, 3).join(' | ')); await b.close(); process.exit(good ? 0 : 1);
})();
