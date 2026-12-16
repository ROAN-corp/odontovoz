/* Un turno cuyo paciente no existe (o un profesional de vacaciones) no tiene que trabar la agenda del día de «Todos».   Uso: node tests/ui/vac-dia.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S, o = {}, w = ms => new Promise(r => setTimeout(r, ms));
    S.setup = Object.assign({}, S.setup || {}, { type: 'centro' });
    const base = JSON.parse(JSON.stringify(A.PROS[0])); const mk = (id, name, vac, dow) => Object.assign(JSON.parse(JSON.stringify(base)), { id, name, vac: vac || [], sched: { [dow]: [[540, 780]] } });
    let d = A.today(); for (let i = 1; i < 8; i++) { d = A.add(A.today(), i); if (A.dow(d) >= 1 && A.dow(d) <= 5) break; }
    const dw = A.dow(d); A.CFG.days = [1, 2, 3, 4, 5];
    A.PROS.length = 0; A.PROS.push(mk('pa', 'Matías Sarabia', [{ from: d, to: d, why: 'Vacaciones' }], dw), mk('pb', 'Ana Gómez', [], dw), mk('pc', 'Beto Ruiz', [], dw));
    A.S.date = d; A.S.view = 'dia'; S.proSel = null; S.tab = 'agenda';
    const pt = A.addPatient({ first: 'Paco', last: 'Prueba', dni: '30111222' });
    A.S.days[d] = [{ id: 'x1', pid: pt.id, pro: 'pb', start: 600, dur: 30, status: 'pendiente', what: 'Control' }, { id: 'x2', pid: pt.id, pro: 'pa', start: 600, dur: 30, status: 'pendiente', what: 'Control' }, { id: 'x3', pid: 'noexiste', pro: 'pa', start: 660, dur: 30, status: 'pendiente', what: 'Control' }];
    try { A.refresh(); await w(500); o.cols = document.querySelectorAll('#gridWrap .gb[data-pro]').length; o.hayAna = /Ana Gómez/.test(document.body.innerText); o.err = ''; } catch (e) { o.err = String(e && e.stack).slice(0, 400); }
    return o;
  });
  const good = !r.err && r.hayAna && r.cols === 3 && !errs.length && /sin ficha/i.test(await pg.evaluate(() => document.body.innerText));
  console.log((good ? '  ok  ' : ' MAL  ') + 'la agenda del día se abre aunque un profesional esté de vacaciones', JSON.stringify(r), errs.slice(0, 3).join(' | ')); await b.close(); process.exit(good ? 0 : 1);
})();
