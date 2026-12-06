/* Prueba: Indicaciones y recetas: indicaciones libres y pedido de estudios (se guardan, se ven con su texto y se mandan por WhatsApp).   Uso: node tests/ui/indicaciones.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 420, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.addScriptTag({ path: path.join(ROOT, 'node_modules', 'jspdf', 'dist', 'jspdf.umd.min.js') });
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove());
    const A = window.App, S = A.S, $ = q => document.querySelector(q), q = {}, pid = A.PATS[0].id;
    A.S.modal = null; A.renderModal(); A.openFicha(pid, 'rx'); await new Promise(r => setTimeout(r, 300));
    q.btn = !!document.querySelector('[data-act="rxChoose"]');
    A.acts.rxChoose(); q.choose = document.querySelectorAll('.rxk').length;
    /* indicaciones */
    A.acts.rxxOpen({ getAttribute: () => 'indic' }); A.acts.rxxTpl({ getAttribute: () => '0' });
    A.acts.rxxSave(); if (S.modal && S.modal.type === 'rxPad') { q.padAsk = true; A.acts.rxPadSkip(); } const pd = A.pd(pid); const a = pd.rx[0];
    q.indic = a && a.kind === 'indic' && /extracci/i.test(a.title) && a.notes.split('\n').length > 3;
    q.viewTxt = document.body.innerText.includes('Mordé la gasa');
    /* estudios */
    S.modal = null; A.renderModal(); A.acts.rxChoose(); A.acts.rxxOpen({ getAttribute: () => 'estudio' });
    A.acts.rxxSave(); if (S.modal && S.modal.type === 'rxPad') { q.padAsk = true; A.acts.rxPadSkip(); } q.vacio = /al menos un estudio/.test(($('#rxxMsg') || {}).textContent || '');
    document.querySelector('.rxx-st input[data-i="0"]').checked = true; $('#rxxZone').value = '36'; $('#rxxDx').value = 'implante';
    A.acts.rxxSave(); if (S.modal && S.modal.type === 'rxPad') { q.padAsk = true; A.acts.rxPadSkip(); } const e = pd.rx[0];
    q.est = e.kind === 'estudio' && e.items.length === 1 && /panor/i.test(e.items[0].name) && e.zone === '36';
    const body = A.rxBody(pid, e); q.body = /Pedido de estudios/.test(body.title) && body.sections.some(s => s.h === 'Estudios solicitados');
    q.wa = !!document.querySelector('[data-act="rxWa"]');
    A.acts.__pdfRx0 = A.acts.pdfRx; let sent = null; A.waSendFile = o => { sent = o; }; A.acts.pdfRx = () => { A.saveFile('x.pdf', new Blob(['x'])); };
    await A.acts.rxWa({ getAttribute: () => e.id }); q.sent = !!(sent && /pedido de estudios/.test(sent.text));
    /* firma y sello del profesional en el papel y en el PDF */
    const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const pro = A.PRO(e.pro); pro.cred = { firma: PNG, sello: PNG };
    S.modal = { type: 'rxView', pid, id: e.id }; A.renderModal();
    q.papel = !!document.querySelector('.docpaper img[alt="Firma del profesional"]') && !!document.querySelector('.docpaper img[alt="Sello del profesional"]');
    let blob = null; const sv = A.saveFile; A.saveFile = (n, b) => { blob = b; return Promise.resolve(true); };
    try { await A.acts.__pdfRx0({ getAttribute: () => e.id }); } catch (x) { q.pdfErr = String(x); } A.saveFile = sv; q.pdf = !!(blob && blob.size > 1500);
    delete pro.cred; S.modal = { type: 'rxView', pid, id: e.id }; A.renderModal(); q.aviso = /Todavía no hay firma ni sello/.test(document.body.innerText);
    /* pedido armado + vista previa */
    S.modal = null; A.renderModal(); A.acts.rxChoose(); A.acts.rxxOpen({ getAttribute: () => 'estudio' }); A.acts.rxxPre({ getAttribute: () => '1' });
    q.pre = $('#rxxDx').value === 'Diagnóstico de ortodoncia' && document.querySelectorAll('.rxx-st input:checked').length === 5 && /Telerradiografía de perfil/.test($('#rxxPrev').innerText) && /Diagnóstico de ortodoncia/.test($('#rxxPrev').innerText);
    q.grupos = document.querySelectorAll('.rxx-g').length === 4 && document.querySelectorAll('.rxx-it').length >= 20;
    $('#rxxZone').value = '36'; A.ins.rxxIn(); q.prevZone = /Zona o pieza:\s*36/.test($('#rxxPrev').innerText);
    A.acts.rxxSave(); if (S.modal && S.modal.type === 'rxPad') { q.padAsk = true; A.acts.rxPadSkip(); } q.preSaved = A.pd(pid).rx[0].items.length === 5 && A.pd(pid).rx[0].dx === 'Diagnóstico de ortodoncia';
    /* el flujo de medicamentos sigue */
    S.modal = null; A.renderModal(); A.acts.rxChoose(); A.acts.rxNew(); q.med = S.modal && S.modal.type === 'rx';
    return q;
  });
  ok('al guardar sin firma cargada pide firmar en pantalla', r.padAsk); ok('el botón nuevo está en la pestaña', r.btn); ok('hay 3 opciones', r.choose === 3, r.choose);
  ok('indicaciones libres se guardan', r.indic); ok('se ve el texto', r.viewTxt);
  ok('pedido de estudios pide al menos uno', r.vacio); ok('pedido de estudios se guarda', r.est); ok('el papel tiene su título y lista', r.body);
  ok('un pedido armado tilda los estudios, escribe el diagnóstico y arma la vista previa', r.pre); ok('estudios en 4 grupos', r.grupos); ok('la vista previa sigue lo que escribís', r.prevZone); ok('el pedido armado se guarda completo', r.preSaved);
  ok('el papel muestra la firma y el sello del profesional', r.papel); ok('el PDF con firma y sello se arma', r.pdf, r.pdfErr); ok('si falta la firma o el sello, avisa', r.aviso);
  ok('botón Enviar por WhatsApp', r.wa); ok('manda el PDF por WhatsApp', r.sent); ok('medicamentos sigue funcionando', r.med);
  ok('sin errores de JS', !errs.length, errs.join('|'));
  await b.close(); R.forEach(x => console.log((x[1] ? 'OK  ' : 'MAL ') + x[0] + (x[1] ? '' : '  → ' + x[2]))); process.exit(R.every(x => x[1]) ? 0 : 1);
})();
