/* Prueba: «Modificar turno» cambia paciente, motivo, día, hora y duración de un turno ya dado, y avisa si se pisa con otro.   Uso: node tests/ui/modificar-turno.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 420, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(() => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S;
    const pro = A.visPros()[0], pats = (A.PATS || Object.values(S.pats || {})).slice(0, 2), d = A.add(A.today(), 40);
    const a = { id: 'tmod1', pid: pats[0].id, pro: pro.id, date: d, start: 600, dur: 30, what: 'Control', status: 'pendiente', rem: 'porenviar' };
    A.mutate([d], () => { A.day(d).push(a); }, 't'); S.tab = 'agenda'; S.date = d; A.refresh();
    S.panel = { type: 'appt', id: a.id }; A.renderPanel();
    return { hasBtn: !!document.querySelector('[data-act="apEditOpen"]'), p2: pats[1].id, d, pro: pro.id };
  });
  ok('el turno tiene el botón «Modificar turno»', r.hasBtn);
  await pg.evaluate(() => { const e = document.querySelector('[data-act="apEditOpen"]'); window.App.acts.apEditOpen(e); }); await pg.waitForTimeout(300);
  ok('se abre la ventana con todo', await pg.locator('#aeWhat').count() === 1 && await pg.locator('#aeDate').count() === 1);
  const res = await pg.evaluate(r => {
    const A = window.App, S = A.S; A.acts.aeClear(); A.acts.aePick({ getAttribute: () => r.p2 });
    document.getElementById('aeWhat').value = 'Limpieza'; if (!document.getElementById('aeWhat').value) document.getElementById('aeWhat').selectedIndex = 1;
    document.getElementById('aeTime').value = '07:05'; document.getElementById('aeDur').value = '45'; document.getElementById('aeDate').value = A.add(r.d, 120);
    A.acts.apEditSave(); const a = A.apptById('tmod1');
    return { pid: a.pid, start: a.start, dur: a.dur, date: a.date, what: a.what, modal: !!S.modal, msg: (document.getElementById('aeMsg')||{}).textContent, f: JSON.stringify(S.modal && S.modal.f), oldGone: !A.day(r.d).some(x => x.id === 'tmod1') };
  }, r);
  ok('cambió el paciente', res.pid === r.p2, res.pid);
  ok('cambió día, hora y duración', res.date !== r.d && res.start === 425 && res.dur === 45, JSON.stringify(res));
  ok('salió del día viejo y no quedó duplicado', res.oldGone && (await pg.evaluate(() => Object.values(window.App.S.days).flat().filter(x => x.id === 'tmod1').length)) === 1);
  ok('el motivo cambió', res.what !== 'Control', res.what);
  /* superposición */
  const cf = await pg.evaluate(r => {
    const A = window.App, S = A.S, d = A.apptById('tmod1').date, pro = r.pro;
    const o = { id: 'tmod2', pid: r.p2, pro, date: d, start: 540, dur: 30, what: 'Control', status: 'pendiente', rem: 'porenviar' };
    A.mutate([d], () => { A.day(d).push(o); }, 't');
    A.acts.apEditOpen({ getAttribute: () => 'tmod2' }); document.getElementById('aeTime').value = '11:30'; A.acts.apEditSave();
    return { modal: !!S.modal && S.modal.type === 'apEdit', msg: (document.getElementById('aeMsg') || {}).textContent || '', start: A.apptById('tmod2').start };
  }, r);
  ok('si se pisa con otro turno, avisa y no guarda', cf.modal && /superpone/.test(cf.msg) && cf.start === 540, JSON.stringify(cf));
  ok('sin errores de JS', !errs.length, errs.join('|'));
  await b.close(); R.forEach(x => console.log((x[1] ? 'OK  ' : 'MAL ') + x[0] + (x[1] ? '' : '  → ' + x[2]))); process.exit(R.every(x => x[1]) ? 0 : 1);
})();
