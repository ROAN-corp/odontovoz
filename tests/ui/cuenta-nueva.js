/* Entrar con otra cuenta en un equipo con datos sin cuenta: no se mezclan a ciegas.   Uso: node tests/ui/cuenta-nueva.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), msgs = [];
  const pg = await (await b.newContext()).newPage(); pg.on('dialog', d => { msgs.push(d.message()); d.dismiss().catch(() => {}); });
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.evaluate(() => { const A = window.App; A.DEMO = false; A.S.newPats = [{ id: 'x1', first: 'A', last: 'B' }]; localStorage.setItem('odontovoz.real.v1', '{"x":1}'); A.cloud.session = { user: { id: 'u-garritano', email: 'lucas@ejemplo.com' } }; A.cloud.hideLogin = () => {}; setTimeout(() => A.cloud.afterLogin(), 0); });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(() => ({ bk: localStorage.getItem('odontovoz.backup.sinCuenta'), uid: localStorage.getItem('odontovoz.cloud.uid') })).catch(() => ({}));
  const okMsg = msgs.some(m => /no son de ninguna cuenta/.test(m)), okBk = r.bk === '{"x":1}';
  console.log((okMsg ? '  ok  ' : ' MAL  ') + 'pregunta antes de mezclar'); console.log((okBk ? '  ok  ' : ' MAL  ') + 'guarda los datos aparte y empieza de cero', JSON.stringify(r));
  await b.close(); process.exitCode = okMsg && okBk ? 0 : 1;
})();
/* dejar la cuenta en blanco */
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) });
  const pg = await (await b.newContext()).newPage(); const calls = [];
  await pg.route('**/*', r => { const u = r.request().url(); if (u.startsWith('file:')) return r.continue(); calls.push(u); pg.evaluate(x => { (window.__calls = window.__calls || []).push(x); }, u).catch(() => {}); return r.fulfill({ status: 200, contentType: 'application/json', body: 'null' }); });
  await pg.addInitScript(() => { try { localStorage.setItem('odontovoz.session', JSON.stringify({ access_token: 't', refresh_token: 'r', expires_at: 4e12, user: { id: 'u1', email: 'a@b.c' } })); localStorage.setItem('odontovoz.cloud.uid', 'u1'); } catch (e) { /* nada */ } });
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(async () => {
    const A = window.App, w = ms => new Promise(r => setTimeout(r, ms));
    A.DEMO = false; localStorage.setItem('odontovoz.real.v1', '{"x":1}'); const del = () => (window.__calls || []).filter(u => /ov_delete_my_data/.test(u)).length;
    const html0 = (A.modalFns.acct() || ''); const btn = /acctBlank/.test(html0);
    A.acts.acctBlank(); await w(100); document.querySelector('#blkOk').value = 'borrar'; window.__del = () => del; A.acts.acctBlankGo(); await w(300);
    return { btn, del: del(), real: localStorage.getItem('odontovoz.real.v1'), msg: (document.querySelector('#blkMsg') || {}).textContent, calls: window.__calls };
  }).catch(e => ({ err: String(e) }));
  const good = r.btn && r.del === 1 && r.real === null; console.log((good ? '  ok  ' : ' MAL  ') + 'dejar la cuenta en blanco borra nube y equipo', JSON.stringify(r)); await b.close(); if (!good) process.exitCode = 1;
})();
