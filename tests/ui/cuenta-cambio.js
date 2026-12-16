/* Entrar con otra cuenta mientras se está sincronizando: lo de la cuenta anterior no se sube a la nueva.   Uso: node tests/ui/cuenta-cambio.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) });
  const pg = await (await b.newContext()).newPage(); const writes = []; let switched = false;
  await pg.route('**/*', async r => {
    const q = r.request(), u = q.url(), m = q.method(); if (u.startsWith('file:')) return r.continue();
    const au = q.headers()['authorization'] || '';
    if (/auth\/v1\/token/.test(u)) { switched = true; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: 't2', refresh_token: 'r2', expires_in: 3600, user: { id: 'u2', email: 'garritano@x.com' } }) }); }
    if (/ov_records/.test(u) && (m === 'POST' || m === 'PATCH')) { writes.push({ au, switched }); await new Promise(x => setTimeout(x, 120)); return r.fulfill({ status: 201, contentType: 'application/json', body: '[{"rev":1}]' }); }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await pg.addInitScript(() => { try { localStorage.setItem('odontovoz.session', JSON.stringify({ access_token: 't1', refresh_token: 'r1', expires_at: 4e12, user: { id: 'u1', email: 'angel@x.com' } })); localStorage.setItem('odontovoz.cloud.uid', 'u1'); } catch (e) { /* nada */ } });
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(2500);
  await pg.evaluate(() => { const A = window.App; A.DEMO = false; A.cloud.devOk = true; A.cloud.devAt = Date.now() + 9e9; for (let i = 1; i <= 25; i++) A.S.days['2099-01-' + String(i).padStart(2, '0')] = [{ id: 'a' + i, pid: 'x', pro: 'p', date: '2099-01-01', start: 540, dur: 30, what: 'Control', status: 'pendiente' }]; });
  const sync = pg.evaluate(() => window.App.cloud.sync()).catch(() => {});
  await pg.waitForTimeout(500);
  await pg.evaluate(() => window.App.cloud.signIn('garritano@x.com', 'x')).catch(() => {});
  await pg.waitForTimeout(2500); await sync;
  const antes = writes.filter(w => !w.switched).length, despues = writes.filter(w => w.switched).length, conNueva = writes.filter(w => w.switched && /t2/.test(w.au)).length;
  const ok = antes > 0 && conNueva === 0;
  console.log((ok ? '  ok  ' : ' MAL  ') + 'no se sube nada de la cuenta anterior con la llave de la nueva', JSON.stringify({ antes, despues, conNueva }));
  await b.close(); process.exitCode = ok ? 0 : 1;
})();
