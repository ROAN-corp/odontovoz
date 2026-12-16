/* Horarios por consultorio: la ficha del profesional no mezcla los del centro.   Uso: node tests/ui/horarios-consultorios.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 390, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s);
    S.mode = 'consultorio'; S.setup = Object.assign({}, S.setup || {}, { type: 'solo' });
    A.CFG.locs = [{ id: 'cA', name: 'Consultorio odontológico', color: '#0b6b6f', kind: 'propio', pct: 100 }, { id: 'cB', name: 'Centro Sensa', color: '#c2571a', kind: 'institucion', pct: 100, notes: 'Centro odontológico' }];
    const p = A.PROS[0]; p.sched = { 1: [[480, 720, 'cB'], [840, 1200, 'cB']], 2: [[480, 1200, 'cB']] };
    S.modal = { type: 'cfg', tab: 'pros', sel: p.id }; A.renderModal(); await w(300);
    const blk = q('.ab-block'); o.cards = !!blk && /Consultorio odontológico/.test(blk.innerText) && /Centro Sensa/.test(blk.innerText) && /Sin horarios cargados/.test(blk.innerText);
    o.sinMezcla = !q('[data-act="sdAdd"]');
    const bt = [...document.querySelectorAll('[data-act="locsOpenFor"]')].filter(x => x.getAttribute('data-l') === 'cA')[0]; bt.click(); await w(300);
    o.filtroVacio = !/Centro Sensa\s*·|08:00–12:00/.test(q('.lc-wk').innerText);
    A.acts.slotAdd({ getAttribute: () => '1' }); await w(300);
    o.locPre = q('#slL').value === 'cA';
    q('#slF').value = '12:00'; q('#slT').value = '13:00'; A.acts.slotSave(); await w(300);
    o.guardo = (p.sched[1] || []).some(x => x[2] === 'cA' && x[0] === 720 && x[1] === 780);
    return o;
  });
  ok('la ficha muestra cada consultorio con sus horarios (sin mezclarlos)', r.cards && r.sinMezcla, JSON.stringify(r));
  ok('al elegir un consultorio se ven solo sus horarios y la franja nueva queda en él', r.filtroVacio && r.locPre && r.guardo, JSON.stringify(r));
  ok('sin errores de página', !errs.length, errs.join('|'));
  await b.close(); R.forEach(x => console.log((x[1] ? 'OK  ' : 'FALLA ') + x[0] + (x[1] ? '' : '  → ' + x[2]))); process.exit(R.every(x => x[1]) ? 0 : 1);
})();
