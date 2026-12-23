/* 1.155: avisar el cambio de turno y cambiar los mensajes; y los botones que se pisaban (indicaciones, caja).
   Uso: node tests/ui/aviso-mover.js  (SHOT=carpeta) */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), SHOT = process.env.SHOT || '';
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (c, t, x) => { if (!c) bad++; console.log((c ? '  ok  ' : ' MAL  ') + t + (c ? '' : ' ' + JSON.stringify(x === undefined ? '' : x))); };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1300, height: 850 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.evaluate(() => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); window.__wa = []; window.App.waOpen = u => window.__wa.push(decodeURIComponent(u)); });
  const close = () => pg.evaluate(() => { App.S.modal = null; App.renderModal(); });

  /* 1) indicaciones con medicamento: se quitan, se agregan y se guardan */
  await pg.evaluate(() => { const A = App; A.openFicha(A.PATS[0].id, 'rx'); A.acts.rxNew(); });
  await pg.selectOption('#rxTpl', '0'); await pg.selectOption('#rxTpl', '1'); await pg.click('.rx-item [data-act="rxDel"][data-i="1"]');
  ok(await pg.evaluate(() => App.S.modal && App.S.modal.type === 'rx' && App.S.modal.items.length === 1), 'indicaciones: se puede quitar un medicamento sin que se cierre');
  await pg.click('[data-act="rxSave"]'); await pg.waitForTimeout(300);
  const rx = await pg.evaluate(() => ({ modal: App.S.modal && App.S.modal.type, n: App.pd(App.PATS[0].id).rx.filter(r => r.items.length === 1).length }));
  ok(/^rx(View|Pad)$/.test(rx.modal) && rx.n >= 1, 'indicaciones: se guardan', rx);
  await close();
  await pg.evaluate(() => App.acts.rxCfg({ getAttribute: () => App.PROS[0].id }));
  await pg.click('[data-act="rxcSave"]');
  ok(await pg.evaluate(() => !!(App.PRO(App.PROS[0].id).rx || {}).url), 'receta electrónica: la configuración sigue guardando');
  await close();

  /* 2) gasto en caja */
  const n0 = await pg.evaluate(() => { App.acts.mvNew({ getAttribute: k => (k === 'data-type' ? 'egreso' : '') }); return App.S.cash.moves.length; });
  await pg.fill('#mvAmt', '1500'); await pg.click('[data-act="mvSave"]'); await pg.waitForTimeout(300);
  ok((await pg.evaluate(() => App.S.cash.moves.length)) === n0 + 1, 'caja: el gasto se guarda');

  /* 3) mover un turno propio */
  const t = await pg.evaluate(async () => { const A = App, w = ms => new Promise(r => setTimeout(r, ms)), d = A.add(A.today(), 2), d2 = A.add(A.today(), 3), p = A.PATS[0];
    A.S.days[d] = []; A.S.days[d2] = []; p.phone = '2994123456';
    A.day(d).push({ id: 'mv1', pid: p.id, pro: A.PROS[0].id, date: d, start: 600, dur: 30, what: 'Control', status: 'pendiente' });
    A.tryMove('mv1', { date: d2, start: 690 }); await w(200); return { d, d2, name: p.name, card: (document.getElementById('movAv') || {}).textContent || '', mov: A.apptById('mv1').mov }; });
  ok(t.card.includes('Cambiaste el turno de ' + t.name) && /10:00 → .*11:30/.test(t.card) && t.mov && t.mov.s === 600, 'mover: aparece el cartel con la hora vieja y la nueva', t);
  if (SHOT) await pg.screenshot({ path: path.join(SHOT, 'mover.png') });
  await pg.click('#movAv [data-act="movWa"]'); await pg.waitForTimeout(200);
  const s = await pg.evaluate(() => ({ wa: window.__wa.slice(), a: App.apptById('mv1'), card: !!document.getElementById('movAv') }));
  ok(s.wa.length === 1 && /wa\.me\/5492994123456/.test(s.wa[0]) && /10:00/.test(s.wa[0]) && /11:30/.test(s.wa[0]) && /cambiamos tu turno/.test(s.wa[0]), 'mover: abre WhatsApp con el aviso', s.wa);
  ok(!s.a.mov && s.a.rem === 'enviado' && !s.card, 'mover: queda como avisado y el cartel se va', s.a);
  const back = await pg.evaluate(async () => { const A = App, w = ms => new Promise(r => setTimeout(r, ms)), a = A.apptById('mv1');
    A.tryMove('mv1', { start: 720 }); await w(100); const one = !!document.getElementById('movAv');
    A.tryMove('mv1', { start: 690 }); await w(100); return { one, two: !!document.getElementById('movAv'), mov: a.mov || null }; });
  ok(back.one && !back.two && !back.mov, 'mover: si vuelve a su horario no hay nada que avisar', back);
  const quiet = await pg.evaluate(async () => { const A = App, w = ms => new Promise(r => setTimeout(r, ms)); A.regAs = 'El centro'; A.tryMove('mv1', { start: 750 }); A.regAs = ''; await w(100); const q = !!document.getElementById('movAv'); A.tryMove('mv1', { start: 690 }); await w(100); return q; });
  ok(!quiet, 'mover: un pedido del centro que se aplica solo no muestra el cartel');

  /* 4) la ventanita del turno y el texto editable */
  await pg.evaluate(async () => { const A = App; A.tryMove('mv1', { start: 780 }); A.acts.movNo(); A.S.tab = 'agenda'; A.S.view = 'dia'; A.S.date = A.apptById('mv1').date; A.refresh(); });
  const clear = () => pg.evaluate(() => { App.S.modal = null; App.renderModal(); const t = document.getElementById('toastHost'); if (t) t.innerHTML = ''; });
  await pg.waitForTimeout(400); await clear(); await pg.click('[data-appt="mv1"]', { position: { x: 8, y: 6 } }); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => !!document.querySelector('#tpop [data-act="movWaAppt"]')), 'turno movido: la ventanita ofrece avisar el cambio');
  await pg.click('#tpop [data-act="waTplOpen"]'); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => App.S.modal && App.S.modal.type === 'waTpl' && document.querySelectorAll('.wt-box').length === 1 && !!document.querySelector('#wt_mov')), 'desde el turno se abre solo ese mensaje');
  await pg.fill('#wt_mov', 'Hola {nombre}: ahora venís a las {hora} (antes {horaAnterior}).'); await pg.click('[data-act="wtDone"]');
  await clear(); await pg.click('[data-appt="mv1"]', { position: { x: 8, y: 6 } }); await pg.waitForTimeout(300); await pg.click('#tpop [data-act="movWaAppt"]'); await pg.waitForTimeout(200);
  const ed = await pg.evaluate(() => ({ wa: window.__wa[window.__wa.length - 1], key: Object.keys(localStorage).filter(k => k.indexOf('odontovoz.watpl.') === 0).length, extra: App.cloudExtraKeys().indexOf('watpl') >= 0 }));
  ok(/ahora venís a las 13:00 \(antes 12:30\)\./.test(ed.wa) && ed.key === 1 && ed.extra, 'usa el texto editado y se comparte entre equipos', ed);

  const side = await pg.evaluate(async () => { const A = App, w = ms => new Promise(r => setTimeout(r, ms)); A.tryMove('mv1', { start: 840 }); A.acts.movNo(); A.acts.openAppt({ getAttribute: () => 'mv1' }); await w(300);
    return { avisar: !!document.querySelector('#panelHost [data-act="movWaAppt"]'), editar: document.querySelectorAll('#panelHost [data-act="waTplOpen"]').length }; });
  ok(side.avisar && side.editar === 2, 'ficha lateral del turno: avisar el cambio y cambiar los mensajes', side);
  await pg.evaluate(() => { App.S.panel = null; App.renderPanel(); });

  /* 5) la secretaría puede cambiarlo; una asistente no; lo cambiado antes de 1.155 sigue valiendo */
  const r = await pg.evaluate(() => { const A = App; A.isMember = () => true; A.mbRole = () => 'recepcion'; const sec = A.waTplCan(); A.mbRole = () => 'asistente'; const as = A.waTplCan(); A.isMember = () => false;
    A.CFG.waTpl = { rem: 'Viejo {hora}' }; const old = A.waTplText('rem'); A.acts.wtRestore({ getAttribute: () => 'rem' }); return { sec, as, old, after: A.waTplText('rem') }; });
  ok(r.sec && !r.as, 'la secretaría puede editar los mensajes; la asistente no', r);
  ok(r.old === 'Viejo {hora}' && /te recordamos tu turno/.test(r.after), 'el texto cambiado antes se conserva y se puede volver al original', r);

  ok(!errs.length, 'sin errores de la página', errs);
  await b.close(); process.exit(bad ? 1 : 0);
})();
