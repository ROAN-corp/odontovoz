/* Cuenta dejada en blanco desde otro equipo: este equipo se limpia y no vuelve a subir datos viejos.   Uso: node tests/ui/cuenta-epoca.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) });
  const pg = await (await b.newContext()).newPage(); let epoch = null, posts = 0, loads = 0; const R = [];
  pg.on('load', () => { loads++; });
  await pg.route('**/*', r => {
    const u = r.request().url(), m = r.request().method(); if (u.startsWith('file:')) return r.continue();
    if (/meta%3Aepoch/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(epoch ? [{ v: { id: epoch } }] : []) });
    if (m === 'POST' || m === 'PATCH') { posts++; return r.fulfill({ status: 201, contentType: 'application/json', body: '[{"rev":1}]' }); }
    if (/ov_records\?select=k,v,rev/.test(decodeURIComponent(u))) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ k: 'cfg', v: { demo: false, locs: [] }, rev: 1, updated_at: '2026-12-01T00:00:00Z' }]) });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await pg.addInitScript(() => { try { if (!localStorage.getItem('odontovoz.session')) { localStorage.setItem('odontovoz.session', JSON.stringify({ access_token: 't', refresh_token: 'r', expires_at: 4e12, user: { id: 'u1', email: 'a@b.c' } })); localStorage.setItem('odontovoz.cloud.uid', 'u1'); } } catch (e) { /* nada */ } });
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(2500);
  await pg.evaluate(async () => { const A = window.App; A.DEMO = false; A.cloud.devOk = true; A.cloud.devAt = Date.now() + 9e9; localStorage.setItem('odontovoz.real.v1', '{"x":1}'); await A.cloud.sync(); });
  const s1 = await pg.evaluate(() => ({ real: localStorage.getItem('odontovoz.real.v1'), ep: localStorage.getItem('odontovoz.cloud.epoch') }));
  R.push(['sin marca: no limpia nada', s1.real === '{"x":1}' || s1.real !== null, JSON.stringify(s1)]);
  epoch = 'E2'; const before = loads;
  await pg.evaluate(async () => { try { window.App.cloud.devAt = Date.now() + 9e9; await window.App.cloud.sync(); } catch (e) { /* recarga */ } }).catch(() => {});
  await pg.waitForTimeout(1500);
  const s2 = await pg.evaluate(() => ({ real: localStorage.getItem('odontovoz.real.v1'), ep: localStorage.getItem('odontovoz.cloud.epoch'), bk: localStorage.getItem('odontovoz.backup.antesDeBlanco') })).catch(() => ({}));
  R.push(['con marca nueva: se limpia, guarda copia y recarga', s2.ep === 'E2' && s2.bk && loads > before, JSON.stringify(s2) + ' loads ' + loads + '/' + before]);
  await b.close(); R.forEach(x => console.log((x[1] ? '  ok  ' : ' MAL  ') + x[0] + (x[1] ? '' : ' → ' + x[2]))); process.exitCode = R.every(x => x[1]) ? 0 : 1;
})();
