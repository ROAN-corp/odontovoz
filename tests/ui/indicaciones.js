/* Prueba: Indicaciones y recetas: indicaciones libres y pedido de estudios (se guardan, se ven con su texto y se mandan por WhatsApp).   Uso: node tests/ui/indicaciones.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 420, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove());
    const A = window.App, S = A.S, $ = q => document.querySelector(q), q = {}, pid = A.PATS[0].id;
    A.S.modal = null; A.renderModal(); A.openFicha(pid, 'rx'); await new Promise(r => setTimeout(r, 300));
    q.btn = !!document.querySelector('[data-act="rxChoose"]');
    A.acts.rxChoose(); q.choose = document.querySelectorAll('.rxk').length;
    /* indicaciones */
    A.acts.rxxOpen({ getAttribute: () => 'indic' }); A.acts.rxxTpl({ getAttribute: () => '0' });
    A.acts.rxxSave(); const pd = A.pd(pid); const a = pd.rx[0];
    q.indic = a && a.kind === 'indic' && /extracci/i.test(a.title) && a.notes.split('\n').length > 3;
    q.viewTxt = document.body.innerText.includes('Mordé la gasa');
    /* estudios */
    S.modal = null; A.renderModal(); A.acts.rxChoose(); A.acts.rxxOpen({ getAttribute: () => 'estudio' });
    A.acts.rxxSave(); q.vacio = /al menos un estudio/.test(($('#rxxMsg') || {}).textContent || '');
    document.querySelector('.rxx-st input[data-i="0"]').checked = true; $('#rxxZone').value = '36'; $('#rxxDx').value = 'implante';
    A.acts.rxxSave(); const e = pd.rx[0];
    q.est = e.kind === 'estudio' && e.items.length === 1 && /panor/i.test(e.items[0].name) && e.zone === '36';
    const body = A.rxBody(pid, e); q.body = /Pedido de estudios/.test(body.title) && body.sections.some(s => s.h === 'Estudios solicitados');
    q.wa = !!document.querySelector('[data-act="rxWa"]');
    let sent = null; A.waSendFile = o => { sent = o; }; A.acts.pdfRx = () => { A.saveFile('x.pdf', new Blob(['x'])); };
    await A.acts.rxWa({ getAttribute: () => e.id }); q.sent = !!(sent && /pedido de estudios/.test(sent.text));
    /* el flujo de medicamentos sigue */
    S.modal = null; A.renderModal(); A.acts.rxChoose(); A.acts.rxNew(); q.med = S.modal && S.modal.type === 'rx';
    return q;
  });
  ok('el botón nuevo está en la pestaña', r.btn); ok('hay 3 opciones', r.choose === 3, r.choose);
  ok('indicaciones libres se guardan', r.indic); ok('se ve el texto', r.viewTxt);
  ok('pedido de estudios pide al menos uno', r.vacio); ok('pedido de estudios se guarda', r.est); ok('el papel tiene su título y lista', r.body);
  ok('botón Enviar por WhatsApp', r.wa); ok('manda el PDF por WhatsApp', r.sent); ok('medicamentos sigue funcionando', r.med);
  ok('sin errores de JS', !errs.length, errs.join('|'));
  await b.close(); R.forEach(x => console.log((x[1] ? 'OK  ' : 'MAL ') + x[0] + (x[1] ? '' : '  → ' + x[2]))); process.exit(R.every(x => x[1]) ? 0 : 1);
})();
